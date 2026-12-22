/**
 * Moves the spec pin to a newer commit of cloudflare/api-schemas, the newest by default, and
 * regenerates. Then it reports what changed against the index, or a commit given as `--base`,
 * for the review a bump still needs by hand: the operations and schemas the document changed,
 * the OAuth scopes operations lose or gain, the operations the output changed, fields that turn
 * required or optional, new query parameter descriptions that say parameters exclude each other,
 * and the README counts it updates. An operation that loses a scope can stop working for a login
 * that has only that one, so it's worth a CHANGELOG entry.
 *
 *     npm run update-spec [-- <sha>] [--base <git ref>]
 *
 * Before moving the pin, it regenerates the old one beside the output and stops on any
 * difference, so the output's changes are the bump's alone. When the pin is already at the
 * commit, as after generation stopped on a patch that no longer applies, it regenerates and
 * reports again. `GITHUB_TOKEN`, when set, authorizes the lookup of the newest commit.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { loadDocument } from './document.ts';
import type { ManifestEntry } from './manifest.ts';
import { formatOfMediaType } from '../src/media.ts';
import { REQUEST_VARIANTS, UNNAMED_OPERATIONS } from './patches.ts';
import { type Prepared, prepare } from './prepare.ts';
import { reportScopeChanges } from './scope-changes.ts';
import { type OpenApiDocument, type Schema, Spec } from './spec.ts';

const GENERATE = 'generator/generate.ts';
const PIN = /^const OPENAPI_VERSION = '([0-9a-f]{40})';$/m;
const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options', 'trace'] as const;
const MANIFEST = 'generated/_meta/operations.json';
const REPORT = 'generated/_meta/report.json';
const README = 'README.md';

const short = (sha: string): string => sha.slice(0, 8);

function run(command: string, args: readonly string[]): boolean {
	return spawnSync(command, args, { stdio: 'inherit' }).status === 0;
}

const git = (...args: string[]): string =>
	execFileSync('git', args, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });

async function newestCommit(): Promise<string> {
	const url = 'https://api.github.com/repos/cloudflare/api-schemas/commits?path=openapi.json&per_page=1';
	const token = process.env['GITHUB_TOKEN'];
	const response = await fetch(url, {
		headers: {
			accept: 'application/vnd.github+json',
			'user-agent': 'update-spec',
			...(token ? { authorization: `Bearer ${token}` } : {}),
		},
	});
	if (!response.ok) {
		throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
	}
	const [commit] = (await response.json()) as { sha: string }[];
	if (commit === undefined) {
		throw new Error('cloudflare/api-schemas has no commit of openapi.json');
	}
	return commit.sha;
}

/** The files of two trees that differ, or that only one has, by their path in the tree. */
function differingFiles(left: string, right: string): string[] {
	const files = (root: string): Map<string, string> =>
		new Map(
			readdirSync(root, { recursive: true, withFileTypes: true })
				.filter((entry) => entry.isFile())
				.map((entry) => {
					const path = join(entry.parentPath, entry.name);
					return [relative(root, path), path];
				}),
		);
	const before = files(left);
	const after = files(right);
	const differing = [...after.keys()].filter((name) => !before.has(name));
	for (const [name, path] of before) {
		const other = after.get(name);
		if (other === undefined || !readFileSync(path).equals(readFileSync(other))) {
			differing.push(name);
		}
	}
	return differing.sort();
}

function operations(doc: OpenApiDocument): Map<string, Schema> {
	const found = new Map<string, Schema>();
	for (const [route, pathItem] of Object.entries(doc.paths)) {
		for (const verb of HTTP_METHODS) {
			const operation = pathItem[verb];
			if (operation) {
				found.set(`${verb.toUpperCase()} ${route}`, operation);
			}
		}
	}
	return found;
}

/** The spec's name of an operation, in Fern's keys or Forge's, which `prepare` folds into one. */
function nameOf(operation: Schema): string | undefined {
	const group: unknown = operation['x-fern-sdk-group-name'] ?? operation['x-forge-group-name'];
	const method: unknown = operation['x-fern-sdk-method-name'] ?? operation['x-forge-method-name'];
	const segments = Array.isArray(group) ? group.map(String) : typeof group === 'string' && group !== '' ? [group] : [];
	return segments.length > 0 && typeof method === 'string' && method !== '' ? `${segments.join('.')}.${method}` : undefined;
}

const isHidden = (operation: Schema): boolean => operation['x-fern-ignore'] === true || operation['x-forge-skip'] === true;

function describe(operation: Schema): string {
	return [nameOf(operation) ?? 'no name', ...(isHidden(operation) ? ['hidden'] : [])].join(', ');
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** What changed in an operation: its parameters by name, and its other keys. */
function operationChanges(spec: Spec, before: Schema, after: Schema): string[] {
	const parameters = (operation: Schema): Map<string, Schema> =>
		new Map(
			((operation['parameters'] ?? []) as Schema[]).map((parameter) => {
				const resolved = spec.deref(parameter);
				return [`${String(resolved['in'])} ${String(resolved['name'])}`, parameter];
			}),
		);
	const changes: string[] = [];
	const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
	for (const key of [...keys].sort()) {
		if (same(before[key], after[key])) {
			continue;
		}
		if (key !== 'parameters') {
			changes.push(key);
			continue;
		}
		const old = parameters(before);
		const now = parameters(after);
		for (const [name, parameter] of now) {
			if (!old.has(name)) {
				changes.push(`+${name}`);
			} else if (!same(old.get(name), parameter)) {
				changes.push(`~${name}`);
			}
		}
		changes.push(...[...old.keys()].filter((name) => !now.has(name)).map((name) => `-${name}`));
	}
	return changes;
}

function reportDocument(before: OpenApiDocument, after: OpenApiDocument): string[] {
	const spec = new Spec(after);
	const old = operations(before);
	const now = operations(after);
	const added = [...now].filter(([key]) => !old.has(key));
	const removed = [...old].filter(([key]) => !now.has(key));
	const changed = [...now].filter(([key, operation]) => old.has(key) && !same(old.get(key), operation));
	const lines = [
		`operations: ${added.length} added, ${removed.length} removed, ${changed.length} changed`,
		...added.map(([key, operation]) => `  + ${key} (${describe(operation)})`),
		...removed.map(([key, operation]) => `  - ${key} (${describe(operation)})`),
		...changed.map(([key, operation]) => `  ~ ${key}: ${operationChanges(spec, old.get(key) ?? {}, operation).join(', ')}`),
		...reportScopeChanges(old, now),
	];
	const sections = new Set([...Object.keys(before.components), ...Object.keys(after.components)]);
	for (const section of [...sections].sort()) {
		const oldNodes = before.components[section] ?? {};
		const newNodes = after.components[section] ?? {};
		const names = [...new Set([...Object.keys(oldNodes), ...Object.keys(newNodes)])].sort();
		const plus = names.filter((name) => !(name in oldNodes));
		const minus = names.filter((name) => !(name in newNodes));
		const tilde = names.filter((name) => name in oldNodes && name in newNodes && !same(oldNodes[name], newNodes[name]));
		if (plus.length + minus.length + tilde.length > 0) {
			lines.push(
				`components.${section}: ${plus.length} added, ${minus.length} removed, ${tilde.length} changed`,
				...(plus.length > 0 ? [`  + ${plus.join(', ')}`] : []),
				...(minus.length > 0 ? [`  - ${minus.join(', ')}`] : []),
				...(tilde.length > 0 ? [`  ~ ${tilde.join(', ')}`] : []),
			);
		}
	}
	return lines;
}

type Entry = ManifestEntry & Record<string, unknown>;

/** The output's operations by `METHOD route`, which catches a name that moves to another route. */
function reportManifest(before: readonly Entry[], after: readonly Entry[]): string[] {
	const byRoute = (entries: readonly Entry[]): Map<string, Entry[]> => {
		const routes = new Map<string, Entry[]>();
		for (const entry of entries) {
			const key = `${entry.method} ${entry.route}`;
			routes.set(key, [...(routes.get(key) ?? []), entry].sort((a, b) => a.id.localeCompare(b.id)));
		}
		return routes;
	};
	const old = byRoute(before);
	const now = byRoute(after);
	const ids = (entries: readonly Entry[]): string => entries.map((entry) => entry.id).join(', ');
	const lines: string[] = [];
	for (const [key, entries] of now) {
		const was = old.get(key);
		if (was === undefined) {
			lines.push(`  + ${key}: ${ids(entries)}`);
		} else if (!same(was, entries)) {
			const [one] = was;
			const [other] = entries;
			if (was.length === 1 && entries.length === 1 && one !== undefined && other !== undefined) {
				const fields = [...new Set([...Object.keys(one), ...Object.keys(other)])].filter((field) => !same(one[field], other[field]));
				const changes = fields.map((field) => `${field} ${JSON.stringify(one[field])} -> ${JSON.stringify(other[field])}`);
				lines.push(`  ~ ${key}: ${changes.join('; ')}`);
			} else {
				lines.push(`  ~ ${key}: ${JSON.stringify(was)} -> ${JSON.stringify(entries)}`);
			}
		}
	}
	for (const [key, entries] of old) {
		if (!now.has(key)) {
			lines.push(`  - ${key}: ${ids(entries)}`);
		}
	}
	return [`operations: ${before.length} -> ${after.length}, ${lines.length} routes changed`, ...lines];
}

/** A property line of a declaration, as `\treadonly 'a-b'?: string;`. */
const PROPERTY = /^(\s*)(?:readonly )?('[^']*'|"[^"]*"|[\w$]+)(\??): /;

/** Properties whose `?` a hunk of the output's diff takes away or adds. */
function reportRequired(diff: string): string[] {
	const required: string[] = [];
	const optional: string[] = [];
	let path = '';
	let removed = new Map<string, boolean>();
	let added = new Map<string, boolean>();
	const flush = (): void => {
		for (const [key, wasOptional] of removed) {
			const isOptional = added.get(key);
			if (isOptional !== undefined && isOptional !== wasOptional) {
				(wasOptional ? required : optional).push(`  ${path}: ${key.trim()}`);
			}
		}
		removed = new Map();
		added = new Map();
	};
	for (const line of diff.split('\n')) {
		if (line.startsWith('+++ ')) {
			flush();
			path = line.replace(/^\+\+\+ (b\/)?/, '');
		} else if (line.startsWith('@@')) {
			flush();
		} else if ((line.startsWith('-') && !line.startsWith('---')) || line.startsWith('+')) {
			const match = PROPERTY.exec(line.slice(1));
			if (match) {
				(line.startsWith('-') ? removed : added).set(`${match[1] ?? ''}${match[2] ?? ''}`, match[3] === '?');
			}
		}
	}
	flush();
	return [
		`properties that turn required, above all a concern in a request type: ${required.length}`,
		...required,
		`properties that turn optional: ${optional.length}`,
		...optional,
	];
}

const EXCLUDES = /mutually exclusive|(?:cannot|can't|not) be (?:used|combined)|do not (?:use|combine)\b.{0,12} with|must not be supplied|incompatible with|alongside|together|at most one of|no other .{0,40} (?:may|can) be used/i;

/** New or changed query parameter descriptions that may say parameters exclude or require each other. */
function reportExclusions(before: OpenApiDocument, after: OpenApiDocument): string[] {
	const descriptions = (doc: OpenApiDocument): Map<string, string> => {
		const spec = new Spec(doc);
		const found = new Map<string, string>();
		for (const [key, operation] of operations(doc)) {
			for (const reference of (operation['parameters'] ?? []) as Schema[]) {
				const parameter = spec.deref(reference);
				if (parameter['in'] === 'query') {
					const description = String(parameter['description'] ?? spec.deref(parameter['schema'])['description'] ?? '');
					found.set(`${key} ?${String(parameter['name'])}`, description);
				}
			}
		}
		return found;
	};
	const old = descriptions(before);
	const lines = [...descriptions(after)]
		.filter(([key, description]) => EXCLUDES.test(description) && old.get(key) !== description)
		.map(([key, description]) => `  ${key}: ${description.replaceAll(/\s+/g, ' ')}`);
	return [`new descriptions that may call for a REQUEST_VARIANTS entry: ${lines.length}`, ...lines];
}

/** An operation of the output, in the document `prepare` changed, with its parameters resolved. */
interface Generated {
	method: string;
	route: string;
	operation: Schema;
	parameters: Schema[];
}

/**
 * What a count reads: the raw document, and the output's `_meta`, and unless `prepare` failed on
 * another copy, its result and the operations of the output in that copy, by `METHOD route`.
 */
interface State {
	raw: OpenApiDocument;
	generator: Generator;
	prepared: { result: Prepared; spec: Spec; operations: Map<string, Generated> } | undefined;
	manifest: readonly Entry[];
	unpaginated: number;
}

const routeOf = (entry: ManifestEntry): string => `${entry.method} ${entry.route}`;

function generatedOperations(spec: Spec, manifest: readonly Entry[]): Map<string, Generated> {
	const found = new Map<string, Generated>();
	for (const entry of manifest) {
		const pathItem = spec.doc.paths[entry.route];
		const operation = pathItem?.[entry.method.toLowerCase()];
		if (pathItem && operation && !found.has(routeOf(entry))) {
			const declared = [...((pathItem['parameters'] ?? []) as Schema[]), ...((operation['parameters'] ?? []) as Schema[])];
			const parameters = declared.map((parameter) => spec.deref(parameter));
			found.set(routeOf(entry), { method: entry.method, route: entry.route, operation, parameters });
		}
	}
	return found;
}

/** The sum of `count` over the operations of the output, or `undefined` when `prepare` failed. */
function sumGenerated(state: State, count: (operation: Generated, spec: Spec) => number): number | undefined {
	const { prepared } = state;
	return prepared && [...prepared.operations.values()].reduce((sum, operation) => sum + count(operation, prepared.spec), 0);
}

const countGenerated = (state: State, test: (operation: Generated, spec: Spec) => boolean): number | undefined =>
	sumGenerated(state, (operation, spec) => (test(operation, spec) ? 1 : 0));

const successes = (operation: Schema): Schema[] =>
	Object.entries<Schema>(operation['responses'] ?? {})
		.filter(([status]) => status.startsWith('2'))
		.map(([, response]) => response);

/** The JSON contents of an operation's 2xx responses, in order. */
function jsonSuccesses(spec: Spec, operation: Schema): Schema[] {
	return successes(operation)
		.flatMap((response) => Object.entries<Schema>(spec.deref(response)['content'] ?? {}))
		.filter(([type]) => formatOfMediaType(type) === 'json')
		.map(([, content]) => content);
}

/** Whether the first JSON 2xx schema, over its `allOf`, declares `result` and doesn't require it. */
function declaresOptionalResult(spec: Spec, operation: Schema): boolean {
	const schema: Schema | undefined = jsonSuccesses(spec, operation)[0]?.['schema'];
	const requires = (node: Schema | undefined, depth = 0): boolean => {
		const resolved = spec.deref(node);
		return (
			(resolved['required'] ?? []).includes('result') ||
			(depth < 16 && (resolved['allOf'] ?? []).some((branch: Schema) => requires(branch, depth + 1)))
		);
	};
	return schema !== undefined && 'result' in spec.flatProperties(schema) && !requires(schema);
}

/** Whether an operation answers with a status that has a body, and describes none, as `prepare` reads it. */
function describesNoResponse(spec: Spec, operation: Schema): boolean {
	const statuses = Object.keys(operation['responses'] ?? {}).filter((status) => status.startsWith('2'));
	return (
		statuses.some((status) => status !== '204') &&
		successes(operation).every((response) => Object.keys(spec.deref(response)['content'] ?? {}).length === 0)
	);
}

const declares304 = ({ operation }: Generated): boolean => '304' in (operation['responses'] ?? {});
const takesEither = ({ route }: Generated): boolean => route.startsWith('/{account_or_zone}/');

function countOperations(doc: OpenApiDocument, test: (operation: Schema) => boolean): number {
	return [...operations(doc).values()].filter(test).length;
}

function countNodes(node: unknown, test: (node: Schema) => boolean): number {
	if (Array.isArray(node)) {
		return node.reduce((sum: number, item) => sum + countNodes(item, test), 0);
	}
	if (typeof node !== 'object' || node === null) {
		return 0;
	}
	return Object.values(node).reduce((sum: number, value) => sum + countNodes(value, test), test(node) ? 1 : 0);
}

const skipped = (state: State, reason: string): number | undefined => (state.prepared ? (state.prepared.result.skipped[reason] ?? 0) : undefined);

/**
 * The README counts this updates, each by the text around it, where `#` is the number. It
 * changes one only where the README has the base's count, so one it can't reproduce is left
 * for a look. `UNCOUNTED` lists the others.
 */
const COUNTS: readonly { at: string; count: (state: State) => number | undefined }[] = [
	{
		at: "don't say so. # of the",
		count: (state) => {
			const { prepared } = state;
			return (
				prepared &&
				state.manifest.filter((entry) => {
					const generated = prepared.operations.get(routeOf(entry));
					return entry.response === 'envelope' && generated !== undefined && declaresOptionalResult(prepared.spec, generated.operation);
				}).length
			);
		},
	},
	{ at: 'of the # success envelopes', count: (state) => state.manifest.filter((entry) => entry.response === 'envelope').length },
	{ at: 'Only # operations state it with `x-fern-pagination`', count: (state) => countOperations(state.raw, (operation) => 'x-fern-pagination' in operation) },
	{ at: '`generated/_meta/report.json` (# operations today)', count: (state) => state.unpaginated },
	{ at: 'The spec has # arrays with `minItems: 1`', count: (state) => countNodes(state.raw, (node) => node['minItems'] === 1) },
	{
		at: "Radar's other # generated operations",
		count: (state) => {
			const dated = countGenerated(state, ({ route, parameters }) => route.startsWith('/radar/') && parameters.some((parameter) => parameter['in'] === 'query' && parameter['name'] === 'dateRange'));
			return dated === undefined ? undefined : dated - Object.keys(state.generator.REQUEST_VARIANTS).filter((key) => key.startsWith('GET /radar/')).length;
		},
	},
	{
		at: 'and # operations choose a format with',
		count: (state) => countGenerated(state, ({ parameters }) => parameters.some((parameter) => parameter['in'] === 'header' && /^accept$/i.test(String(parameter['name'])))),
	},
	{ at: '# operations declare a 304', count: (state) => countGenerated(state, declares304) },
	{ at: 'declare a 304: # GETs', count: (state) => countGenerated(state, (generated) => generated.method === 'GET' && declares304(generated)) },
	{
		at: 'The spec writes # routes, used by',
		count: (state) => state.prepared && new Set([...state.prepared.operations.values()].filter(takesEither).map(({ route }) => route)).size,
	},
	{ at: 'used by # operations, as', count: (state) => countGenerated(state, takesEither) },
	{ at: 'which none of the # declares', count: (state) => state.manifest.filter((entry) => (entry['page'] as { kind?: unknown } | undefined)?.kind === 'offset').length },
	{
		at: '# operations that answer in JSON add',
		count: (state) => countGenerated(state, ({ operation }, spec) => '204' in (operation['responses'] ?? {}) && jsonSuccesses(spec, operation).length > 0),
	},
	{ at: "K2's # data-plane operations", count: (state) => skipped(state, 'other server') },
	{
		at: 'but the # declared as integers or numbers',
		count: (state) =>
			sumGenerated(state, ({ parameters }, spec) =>
				parameters.filter((parameter) => parameter['in'] === 'path' && ['integer', 'number'].includes(spec.deref(parameter['schema'])['type'])).length,
			),
	},
	{ at: 'name # of its', count: (state) => countOperations(state.raw, (operation) => nameOf(operation) !== undefined) },
	{ at: 'of its # operations, and cf uses them', count: (state) => countOperations(state.raw, () => true) },
	{ at: 'leaves out the other #:', count: (state) => Object.keys(state.generator.UNNAMED_OPERATIONS).length },
	{ at: 'Forge would name the other # by', count: (state) => countOperations(state.raw, (operation) => nameOf(operation) === undefined) },
	{
		at: '# are hidden copies',
		count: (state) => countOperations(state.raw, (operation) => nameOf(operation) === undefined) - Object.keys(state.generator.UNNAMED_OPERATIONS).length,
	},
	{ at: 'Requires the body (# operations)', count: (state) => state.prepared?.result.requiredBodies },
	{ at: 'Restates it in a branch that declares the property (# names)', count: (state) => state.prepared?.result.restatedRequired },
	{ at: "with the flag and the schema's description (# properties)", count: (state) => state.prepared?.result.flags.readOnly },
	{ at: 'or marks the property (# properties)', count: (state) => state.prepared?.result.flags.deprecated },
	{ at: 'Marks the parameter (#)', count: (state) => state.prepared?.result.deprecatedParameters },
	{ at: 'Gives the property that description (# properties)', count: (state) => state.prepared?.result.described },
	{ at: 'Stops requiring the field (#)', count: (state) => state.prepared?.result.flags.writeOnly },
	{ at: 'The spec marks # operations `x-fern-ignore`', count: (state) => countOperations(state.raw, isHidden) },
	{ at: '| Deprecated | # |', count: (state) => skipped(state, 'deprecated') },
	{ at: '| Copies, on one account or one zone, of an operation that takes either | # |', count: (state) => skipped(state, 'account or zone') },
	{ at: "| Stream's, under `/media` | # |", count: (state) => skipped(state, 'aliased route') },
	{ at: '| For Terraform alone | # |', count: (state) => skipped(state, 'other audience') },
	{ at: '# operations, hidden or not, answer', count: (state) => skipped(state, 'no response schema') },
	{ at: '`DELETE`s are the exception: #', count: (state) => countGenerated(state, ({ method, operation }, spec) => method === 'DELETE' && describesNoResponse(spec, operation)) },
];

/** README counts this doesn't update, to recount by hand where the spec may change them. */
const UNCOUNTED = [
	'operations with several formats, by kind, and the SCIM ones',
	'comma-separated query strings',
	"`prepare.ts`'s aliases given extensions, and schemas made nullable",
	'operations with no declared response under `cloudforce-one`',
	'the unnamed operations left out, by kind, in "Names come from the spec" and the Hidden operations table',
];

/** Matches a count's text, with any whitespace where it has a space, as the README wraps lines. */
function countPattern(at: string): RegExp {
	const escape = (text: string): string => text.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&').replaceAll(' ', '\\s+');
	return new RegExp(at.split('#').map(escape).join('([\\d,]+)'), 'dg');
}

function updateReadme(base: State, current: State): string[] {
	let readme = readFileSync(README, 'utf8');
	const lines: string[] = [];
	const edits: { start: number; end: number; text: string }[] = [];
	for (const { at, count } of COUNTS) {
		const matches = [...readme.matchAll(countPattern(at))];
		const [match] = matches;
		const span = match?.indices?.[1];
		if (matches.length !== 1 || match === undefined || span === undefined) {
			lines.push(`  "${at}": found ${matches.length} times, so recount by hand`);
			continue;
		}
		const written = Number((match[1] ?? '').replaceAll(',', ''));
		const [was, now] = [count(base), count(current)];
		const where = `line ${readme.slice(0, match.index).split('\n').length}, "${at}"`;
		if (was === undefined || now === undefined) {
			lines.push(`  ${where}: prepare failed, so recount by hand`);
		} else if (written === now) {
			if (was !== now) {
				lines.push(`  ${where}: ${now}, already updated`);
			}
		} else if (written === was) {
			edits.push({ start: span[0], end: span[1], text: now.toLocaleString('en-US') });
			lines.push(`  ${where}: ${was} -> ${now}`);
		} else {
			lines.push(`  ${where}: the README has ${written}, the base counts ${was} and the output ${now}, so recount by hand`);
		}
	}
	for (const { start, end, text } of edits.sort((a, b) => b.start - a.start)) {
		readme = readme.slice(0, start) + text + readme.slice(end);
	}
	if (edits.length > 0) {
		writeFileSync(README, readme);
	}
	return [
		`counts updated: ${edits.length}`,
		...lines,
		'Not counted here, so check these by hand, and rewrap a line that a longer number pushed past 120 characters:',
		...UNCOUNTED.map((item) => `  ${item}`),
	];
}

/** What a count needs of the generator: `prepare`, and the patches a count subtracts. */
interface Generator {
	prepare: (doc: OpenApiDocument) => Prepared;
	REQUEST_VARIANTS: Readonly<Record<string, unknown>>;
	UNNAMED_OPERATIONS: Readonly<Record<string, unknown>>;
}

const CURRENT: Generator = { prepare, REQUEST_VARIANTS, UNNAMED_OPERATIONS };

/**
 * The base's own generator, from its `generator/` and `src/` written into `scratch`, so its counts
 * are those its README was written with, even where this run's patches name operations that the
 * base's document doesn't have, which would stop its `prepare`.
 */
async function baseGenerator(base: string | undefined, scratch: string): Promise<Generator> {
	const listed = base === undefined ? git('ls-files', '--', 'generator', 'src') : git('ls-tree', '-r', '--name-only', base, '--', 'generator', 'src');
	for (const path of listed.split('\n').filter((name) => name.endsWith('.ts'))) {
		const target = join(scratch, path);
		mkdirSync(dirname(target), { recursive: true });
		writeFileSync(target, git('show', `${base ?? ''}:${path}`));
	}
	writeFileSync(join(scratch, 'package.json'), '{ "type": "module" }\n');
	const load = (path: string): Promise<unknown> => import(pathToFileURL(join(scratch, path)).href);
	const prepareModule = (await load('generator/prepare.ts')) as typeof import('./prepare.ts');
	const patchesModule = (await load('generator/patches.ts')) as typeof import('./patches.ts');
	return {
		prepare: prepareModule.prepare,
		REQUEST_VARIANTS: patchesModule.REQUEST_VARIANTS,
		UNNAMED_OPERATIONS: patchesModule.UNNAMED_OPERATIONS,
	};
}

function state(raw: OpenApiDocument, copy: OpenApiDocument, manifestText: string, report: string, generator: Generator): State {
	const manifest = JSON.parse(manifestText) as Entry[];
	let prepared: State['prepared'];
	try {
		const result = generator.prepare(copy);
		const spec = new Spec(copy);
		prepared = { result, spec, operations: generatedOperations(spec, manifest) };
	} catch (error) {
		console.log(`prepare failed, so the counts that need it are left out: ${String(error)}`);
	}
	const { pagination } = JSON.parse(report) as { pagination: Record<string, string[]> };
	return { raw, generator, prepared, manifest, unpaginated: Object.values(pagination).reduce((sum, keys) => sum + keys.length, 0) };
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { base: { type: 'string' } } });
const source = readFileSync(GENERATE, 'utf8');
const pinned = PIN.exec(source)?.[1];
if (pinned === undefined) {
	throw new Error(`${GENERATE} has no OPENAPI_VERSION line to move`);
}
const target = positionals[0] ?? (await newestCommit());
if (!/^[0-9a-f]{40}$/.test(target)) {
	throw new Error(`Name the commit by its full SHA, not ${target}`);
}
if (!run('npm', ['run', 'generate:plugin'])) {
	throw new Error('The plugin failed to build');
}
if (target === pinned) {
	console.log(`The pin is already ${short(target)}, so this regenerates and reports again, without checking for drift.`);
} else {
	const scratch = mkdtempSync(join(tmpdir(), 'update-spec-'));
	try {
		const out = join(scratch, 'generated');
		if (!run(process.execPath, [GENERATE, '--out', out])) {
			throw new Error(`The pin ${short(pinned)} no longer generates, so fix that first`);
		}
		const drift = differingFiles(out, 'generated');
		if (drift.length > 0) {
			const listed = drift.slice(0, 10).join(', ') + (drift.length > 10 ? ', …' : '');
			throw new Error(`The output differs from what the pin ${short(pinned)} generates, so regenerate and review that first: ${listed}`);
		}
	} finally {
		rmSync(scratch, { recursive: true, force: true });
	}
	// Fetched before the pin moves, so a commit without the document changes nothing.
	await loadDocument(target);
	writeFileSync(GENERATE, source.replace(PIN, `const OPENAPI_VERSION = '${target}';`));
	console.log(`The output matches the pin ${short(pinned)}. Pinned ${short(target)}.`);
}
if (!run(process.execPath, [GENERATE])) {
	console.log(
		`\nGeneration stopped. A patch or entry that no longer applies is usually an upstream fix: look at the new spec node, drop or adapt it, then run \`npm run update-spec -- ${target}\` again, which names the commit so that a newer one doesn't move the pin.`,
	);
	process.exitCode = 1;
} else {
	const baseName = values.base ?? 'the index';
	const show = (path: string): string => git('show', `${values.base ?? ''}:${path}`);
	const basePin = PIN.exec(show(GENERATE))?.[1];
	if (basePin === undefined) {
		throw new Error(`${GENERATE} has no OPENAPI_VERSION line in ${baseName}`);
	}
	// Each read twice, as `prepare` changes the copy it gets.
	const before = await loadDocument(basePin);
	const after = await loadDocument(target);
	const scratch = mkdtempSync(join(tmpdir(), 'update-spec-base-'));
	let base: State;
	try {
		base = state(before, await loadDocument(basePin), show(MANIFEST), show(REPORT), await baseGenerator(values.base, scratch));
	} finally {
		rmSync(scratch, { recursive: true, force: true });
	}
	const current = state(after, await loadDocument(target), readFileSync(MANIFEST, 'utf8'), readFileSync(REPORT, 'utf8'), CURRENT);
	const diff = git('diff', '-U0', ...(values.base === undefined ? [] : [values.base]), '--', 'generated');
	const sections: [string, string[]][] = [
		[`The document, ${short(basePin)} -> ${short(target)}`, reportDocument(before, after)],
		['The output', [...reportManifest(base.manifest, current.manifest), ...reportRequired(diff)]],
		['Query parameters', reportExclusions(before, after)],
		['README', updateReadme(base, current)],
	];
	console.log(`\nAgainst ${baseName}:`);
	for (const [title, lines] of sections) {
		console.log(`\n## ${title}\n${lines.join('\n')}`);
	}
	console.log(
		'\nNext, by hand: the CHANGELOG entry against the last release, with `npm run names -- <its commit>` for the names; the README notes and patches the changes touch; then `npm run check:type`, `npm run lint` and `npm test`.',
	);
}
