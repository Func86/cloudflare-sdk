/**
 * Prepares the document for Forge, as cf does: what a plugin can't decide, because
 * Forge has already dropped it or doesn't expose it by the time a plugin runs.
 */
import type { Pagination } from '../src/client.ts';
import {
	ALIASED_ROUTES,
	applyPatches,
	COMMA_LISTS,
	DRY_RUNS,
	EXCLUDED_IGNORED,
	OPERATION_RENAMES,
	type OperationRename,
	PAGINATION_OVERRIDES,
	REQUEST_VARIANTS,
	SPEC_PATCHES,
	type SpecPatch,
	UNNAMED_OPERATIONS,
} from './patches.ts';
import { ACCESS_LISTS, LITERAL_SLASHES, OPERATION_EXTENSIONS, type OpenApiDocument, pointerParts, type Schema, Spec } from './spec.ts';

const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options', 'trace'] as const;
const SDK_AUDIENCE = 'sdk';

export interface Prepared {
	/** The operations left out, by reason. */
	skipped: Record<string, number>;
	/** How many properties `normalizeFlags` changed, by flag. */
	flags: ReturnType<typeof normalizeFlags>;
	/** How many parameters `deprecateParameters` marked. */
	deprecatedParameters: number;
	/** How many properties `describeReferences` described. */
	described: number;
	/** How many operations `requireBodies` made require their body. */
	requiredBodies: number;
	/** How many `required` names `restateRequired` moved to where Forge reads them. */
	restatedRequired: number;
}

function isDeprecated(operation: Schema): boolean {
	return operation['deprecated'] === true || operation['x-fern-availability'] === 'deprecated';
}

/**
 * Whether an operation answers with a status that normally has a body, without
 * describing any. Nothing can be generated for it, and the runtime would discard
 * the body, so the only way to a real type is to capture a response.
 */
function lacksResponseSchema(spec: Spec, operation: Schema): boolean {
	const success = Object.entries<Schema>(operation['responses'] ?? {}).filter(([status]) => status.startsWith('2'));
	return (
		success.some(([status]) => status !== '204') &&
		success.every(([, response]) => Object.keys(spec.deref(response)['content'] ?? {}).length === 0)
	);
}

/**
 * Whether an operation is served from somewhere other than the document's servers, as
 * K2's data plane is. Its literal would send it to the API's base URL.
 */
function servedElsewhere(doc: OpenApiDocument, pathItem: Schema, operation: Schema): boolean {
	const servers: unknown = operation['servers'] ?? pathItem['servers'];
	const base = new Set(((doc['servers'] ?? []) as Schema[]).map((server) => server['url']));
	return Array.isArray(servers) && servers.length > 0 && !servers.some((server: Schema) => base.has(server['url']));
}

/**
 * Forge's own keys for what the Fern keys beside them say, which the document has carried
 * since November 2026. `forge normalize` keeps one over its Fern key, so it would undo a
 * rename or showing a hidden operation.
 */
const NATIVE_KEYS = {
	'x-forge-group-name': 'x-fern-sdk-group-name',
	'x-forge-method-name': 'x-fern-sdk-method-name',
	'x-forge-skip': 'x-fern-ignore',
	'x-forge-availability': 'x-fern-availability',
} as const;

/**
 * Moves Forge's own keys for an operation's name, hiding and availability onto the Fern
 * keys, which this module reads and writes, and Forge reads when they're alone. Stops
 * generation where the two say different things, as which one is meant needs a look.
 */
export function foldNativeKeys(doc: OpenApiDocument): void {
	const conflicts: string[] = [];
	for (const [route, pathItem] of Object.entries<Schema>(doc.paths)) {
		for (const verb of HTTP_METHODS) {
			const operation: Schema | undefined = pathItem[verb];
			if (!operation) {
				continue;
			}
			for (const [native, fern] of Object.entries(NATIVE_KEYS)) {
				if (!(native in operation)) {
					continue;
				}
				// `x-fern-ignore: false` and no `x-fern-ignore` say the same, as `a.b` and `['a', 'b']` do of a group.
				const same =
					!(fern in operation) ||
					(fern === 'x-fern-ignore'
						? (operation[native] === true) === (operation[fern] === true)
						: fern === 'x-fern-sdk-group-name'
							? JSON.stringify(groupSegments(operation[native])) === JSON.stringify(groupSegments(operation[fern]))
							: JSON.stringify(operation[native]) === JSON.stringify(operation[fern]));
				if (!same) {
					conflicts.push(`${verb.toUpperCase()} ${route} ${native}`);
					continue;
				}
				if (operation[native] !== false) {
					operation[fern] = operation[native];
				}
				delete operation[native];
			}
		}
	}
	if (conflicts.length > 0) {
		throw new Error(`These Forge keys say something else than their Fern keys, so check which one is meant: ${conflicts.join(', ')}`);
	}
}

/**
 * A group name's segments: `a.b` has two, as `['a', 'b']` does, but `['a.b']` has one, and
 * `''` has none, as `[]` and no name, or one that is neither, do.
 */
function groupSegments(group: unknown): string[] {
	if (Array.isArray(group)) {
		return group.map(String);
	}
	return typeof group === 'string' && group !== '' ? group.split('.') : [];
}

/** The route of an operation that takes the account or the zone, after its scope. */
const ACCOUNT_OR_ZONE = /^\/\{account_or_zone\}\/\{account_or_zone_id\}(?=\/|$)/;
/** The route of an operation on one account or one zone, after its scope. */
const ONE_SCOPE = /^\/(?:accounts|zones)\/\{[^}]+\}(?=\/|$)/;

/** An operation of the document, by its route and verb. */
type OperationAt = { route: string; verb: (typeof HTTP_METHODS)[number] };

/** `VERB /rest`, the route after its scope with the parameter names left out, which copies share. */
function afterScope(verb: string, route: string, scope: RegExp): string {
	return `${verb} ${route.replace(scope, '').replaceAll(/\{[^}]+\}/g, '{}')}`;
}

/**
 * The operations of the routes that take the account or the zone, by `VERB /rest` with
 * the parameter names left out, which their copies on one account or one zone share. One
 * on another host has no copies on the API's.
 */
function accountOrZoneOperations(doc: OpenApiDocument): Map<string, OperationAt> {
	const operations = new Map<string, OperationAt>();
	for (const [route, pathItem] of Object.entries<Schema>(doc.paths)) {
		if (ACCOUNT_OR_ZONE.test(route)) {
			for (const verb of HTTP_METHODS) {
				if (pathItem[verb] && !servedElsewhere(doc, pathItem, pathItem[verb])) {
					operations.set(afterScope(verb, route, ACCOUNT_OR_ZONE), { route, verb });
				}
			}
		}
	}
	return operations;
}

/** An operation's name as the spec spells it, `group.method`. */
function nameOf(operation: Schema): string {
	const group: unknown = operation['x-fern-sdk-group-name'];
	return `${(Array.isArray(group) ? group : [group]).join('.')}.${String(operation['x-fern-sdk-method-name'])}`;
}

/** A name as `group.method`, where the group can have several parts, as in `logpush.jobs.list`. */
const OPERATION_NAME = /^[^.\s]+(\.[^.\s]+)+$/;

/**
 * Decides which operations Forge sees. One marked `x-fern-ignore` is generated
 * unless it's deprecated, listed in `exclusions`, or a copy, on one account or one zone,
 * of an operation that takes either, which stops generation if that one isn't generated,
 * or under a route that `aliases` gives as another's, which stops it too if the operation
 * there isn't the same; one for other audiences isn't. A generated operation that takes
 * either lists its copies' token permissions and OAuth scopes, whether they're left out as
 * copies or as deprecated.
 * Nor is one served from another host, or one that doesn't describe its response,
 * until a spec patch or Cloudflare does, apart from a DELETE, whose caller doesn't
 * depend on the body, and a HEAD, which has none. One with no group or method name
 * stays out only when listed in `unnamed`, and otherwise stops generation, as Forge
 * would name it by its `operationId` outside any group, which has no import path.
 * Then `renames` apply to what is left, whether an operation is hidden or not. Forge
 * stops when two operations take one name, however either is spelled or through an
 * alias, so a rename can't take another operation's name. Returns how many were left
 * out, by reason.
 */
export function selectOperations(
	doc: OpenApiDocument,
	exclusions: Readonly<Record<string, string>> = EXCLUDED_IGNORED,
	renames: Readonly<Record<string, OperationRename>> = OPERATION_RENAMES,
	unnamed: Readonly<Record<string, string>> = UNNAMED_OPERATIONS,
	aliases: Readonly<Record<string, string>> = ALIASED_ROUTES,
): Record<string, number> {
	const malformed = Object.entries(renames).filter(([, { from, to }]) => !OPERATION_NAME.test(from) || !OPERATION_NAME.test(to));
	if (malformed.length > 0) {
		throw new Error(`These renames don't name a group and a method, as group.method: ${malformed.map(([key]) => key).join(', ')}`);
	}
	const skipped: Record<string, number> = {};
	const skip = (reason: string): void => {
		skipped[reason] = (skipped[reason] ?? 0) + 1;
	};
	const applied = new Set<string>();
	const renamed = new Set<string>();
	const leftUnnamed = new Set<string>();
	const unlisted: string[] = [];
	const copies: { key: string; either: OperationAt }[] = [];
	const aliased: { key: string; alias: string; at: OperationAt; original: OperationAt }[] = [];
	const spec = new Spec(doc);
	const accountOrZone = accountOrZoneOperations(doc);
	// Before any copy is left out.
	const copied = copiesOf(doc, accountOrZone);
	for (const [route, pathItem] of Object.entries<Schema>(doc.paths)) {
		for (const verb of HTTP_METHODS) {
			const operation: Schema | undefined = pathItem[verb];
			if (!operation) {
				continue;
			}
			const key = `${verb.toUpperCase()} ${route}`;
			const undescribed = verb !== 'delete' && verb !== 'head' && lacksResponseSchema(spec, operation);
			const audiences = operation['x-fern-audiences'];
			if (Array.isArray(audiences) && !audiences.includes(SDK_AUDIENCE)) {
				delete pathItem[verb];
				skip('other audience');
				continue;
			}
			if (operation['x-fern-ignore'] === true) {
				if (isDeprecated(operation)) {
					skip('deprecated');
					continue;
				}
				if (key in exclusions) {
					applied.add(key);
					skip('excluded');
					continue;
				}
				// One on another host is another route, which isn't a copy.
				const either =
					ONE_SCOPE.test(route) && !servedElsewhere(doc, pathItem, operation)
						? accountOrZone.get(afterScope(verb, route, ONE_SCOPE))
						: undefined;
				if (either) {
					copies.push({ key, either });
					skip('account or zone');
					continue;
				}
				const alias = Object.keys(aliases).find((start) => route === start || route.startsWith(`${start}/`));
				// One that doesn't describe its response, or is on another host, is left out for that below.
				if (alias !== undefined && !undescribed && !servedElsewhere(doc, pathItem, operation)) {
					aliased.push({ key, alias, at: { route, verb }, original: { route: aliases[alias]! + route.slice(alias.length), verb } });
					skip('aliased route');
					continue;
				}
				delete operation['x-fern-ignore'];
			}
			if (servedElsewhere(doc, pathItem, operation)) {
				delete pathItem[verb];
				skip('other server');
				continue;
			}
			if (undescribed) {
				delete pathItem[verb];
				skip('no response schema');
				continue;
			}
			if (groupSegments(operation['x-fern-sdk-group-name']).length === 0 || !operation['x-fern-sdk-method-name']) {
				if (key in unnamed) {
					leftUnnamed.add(key);
				} else {
					unlisted.push(key);
				}
				delete pathItem[verb];
				skip('no name');
				continue;
			}
			const rename = renames[key];
			if (rename) {
				const name = nameOf(operation);
				if (name !== rename.from) {
					throw new Error(
						`The spec now names ${key} ${name}, not ${rename.from}, so check whether its rename is still needed, and update or remove it.`,
					);
				}
				renamed.add(key);
				const dot = rename.to.lastIndexOf('.');
				operation['x-fern-sdk-group-name'] = rename.to.slice(0, dot);
				operation['x-fern-sdk-method-name'] = rename.to.slice(dot + 1);
			}
		}
	}
	const operationAt = ({ route, verb }: OperationAt): Schema | undefined => doc.paths[route]?.[verb];
	const leftOut = (operation: Schema | undefined): boolean => operation === undefined || operation['x-fern-ignore'] === true;
	const uncovered = copies.filter(({ either }) => leftOut(operationAt(either)));
	if (uncovered.length > 0) {
		throw new Error(
			`These copies, on one account or one zone, are left out for the operation that takes either, but that one isn't generated, so check whether each should be: ${uncovered.map(({ key }) => key).join(', ')}`,
		);
	}
	const unlike = aliased.filter(({ at, original }) => {
		const [operation, other] = [operationAt(at), operationAt(original)];
		// The spec lists the same permissions in any order.
		const access = (of: Schema | undefined): unknown => Object.values(ACCESS_LISTS).map(({ listed }) => [...((of?.[listed] ?? []) as string[])].sort());
		const call = (of: Schema | undefined): string => JSON.stringify([of?.['parameters'], of?.['requestBody'], of?.['responses'], access(of)]);
		return leftOut(other) || call(operation) !== call(other);
	});
	if (unlike.length > 0) {
		throw new Error(
			`These are left out for the operation at the same place under the route that ALIASED_ROUTES gives, but that one isn't generated, or takes, answers or needs something else, so check whether each should be: ${unlike.map(({ key }) => key).join(', ')}`,
		);
	}
	giveAccessOfCopies(doc, copied);
	if (unlisted.length > 0) {
		throw new Error(
			`These have no group or method name, so Forge would name them by their operationId outside any group. List each in UNNAMED_OPERATIONS with a reason: ${unlisted.join(', ')}`,
		);
	}
	throwIfUnmatched(
		unnamed,
		leftUnnamed,
		'These are no longer left out for having no name, as the spec names or removes them, or another rule leaves them out first.',
	);
	throwIfUnmatched(
		exclusions,
		applied,
		'These are no longer left out as hidden, as the spec shows or removes them, or another rule leaves them out first.',
	);
	throwIfUnmatched(aliases, new Set(aliased.map(({ alias }) => alias)), 'These aliased routes have no hidden operation left out.');
	throwIfUnmatched(renames, renamed, 'These renames no longer match a generated operation.');
	return skipped;
}

/** An operation that takes the account or the zone, and its copies on one account and on one zone. */
type Copied = { either: OperationAt; account: Schema[]; zone: Schema[] };

/**
 * The copies, on one account or one zone, of each operation that takes either. Every copy
 * counts, deprecated too, as the operation still reaches its route: both copies of the Access
 * application policies are. One served from another host is another route, so it doesn't.
 */
function copiesOf(doc: OpenApiDocument, accountOrZone: ReadonlyMap<string, OperationAt>): Copied[] {
	const copied = new Map<OperationAt, Copied>();
	for (const [route, pathItem] of Object.entries<Schema>(doc.paths)) {
		if (!ONE_SCOPE.test(route)) {
			continue;
		}
		for (const verb of HTTP_METHODS) {
			const copy: Schema | undefined = pathItem[verb];
			const either = accountOrZone.get(afterScope(verb, route, ONE_SCOPE));
			if (copy === undefined || either === undefined || servedElsewhere(doc, pathItem, copy)) {
				continue;
			}
			const copies = copied.get(either) ?? { either, account: [], zone: [] };
			copied.set(either, copies);
			copies[route.startsWith('/accounts/') ? 'account' : 'zone'].push(copy);
		}
	}
	return [...copied.values()];
}

/**
 * Gives each generated operation that takes the account or the zone its copies' token
 * permissions and OAuth scopes. The spec lists them for few of those that take either, and then
 * as its account copy's. They're kept apart where an account and a zone take different ones,
 * such as "Account Custom Pages Write" and "Custom Pages Write". One whose copies list none
 * keeps its own, and one whose own list names what no copy does stops generation, as which
 * scope that is for needs a look.
 */
function giveAccessOfCopies(doc: OpenApiDocument, copied: readonly Copied[]): void {
	const unlisted: string[] = [];
	for (const { either, ...copies } of copied) {
		const operation: Schema | undefined = doc.paths[either.route]?.[either.verb];
		if (operation === undefined || operation['x-fern-ignore'] === true) {
			continue;
		}
		for (const { listed, scoped } of Object.values(ACCESS_LISTS)) {
			const namesOf = (node: Schema): string[] => (Array.isArray(node[listed]) ? (node[listed] as string[]) : []);
			const account = new Set(copies.account.flatMap(namesOf));
			const zone = new Set(copies.zone.flatMap(namesOf));
			if (account.size === 0 && zone.size === 0) {
				continue;
			}
			const lacking = namesOf(operation).filter((name) => !account.has(name) && !zone.has(name));
			if (lacking.length > 0) {
				unlisted.push(`${either.verb.toUpperCase()} ${either.route} (${lacking.join(', ')})`);
			} else if (account.size === zone.size && [...account].every((name) => zone.has(name))) {
				operation[listed] = [...account];
			} else {
				delete operation[listed];
				operation[scoped] = {
					...(account.size > 0 ? { account: [...account] } : {}),
					...(zone.size > 0 ? { zone: [...zone] } : {}),
				};
			}
		}
	}
	if (unlisted.length > 0) {
		throw new Error(
			`These list token permissions or OAuth scopes that none of their copies on one account or one zone do, so check which scope each is for: ${unlisted.join(', ')}`,
		);
	}
}

/** Stops generation when a listed entry matched nothing, as what it was listed for has gone. */
function throwIfUnmatched(list: Readonly<Record<string, unknown>>, matched: ReadonlySet<string>, problem: string): void {
	const unmatched = Object.keys(list).filter((key) => !matched.has(key));
	if (unmatched.length > 0) {
		throw new Error(`${problem} Check them and remove them: ${unmatched.join(', ')}`);
	}
}

/**
 * Passes on which path parameters keep their slashes, because Forge's model has no
 * `allowReserved`. It's declared on values that are paths rather than one segment.
 */
export function markLiteralSlashes(doc: OpenApiDocument): void {
	const spec = new Spec(doc);
	for (const pathItem of Object.values<Schema>(doc.paths)) {
		for (const verb of HTTP_METHODS) {
			const operation: Schema | undefined = pathItem[verb];
			if (!operation) {
				continue;
			}
			const names = [...(pathItem['parameters'] ?? []), ...(operation['parameters'] ?? [])]
				.map((parameter: Schema) => spec.deref(parameter))
				.filter((parameter: Schema) => parameter['in'] === 'path' && parameter['allowReserved'] === true)
				.map((parameter: Schema) => parameter['name'] as string);
			if (names.length > 0) {
				operation[LITERAL_SLASHES] = names;
			}
		}
	}
}

/**
 * Marks a parameter deprecated where only its schema is, as AI Gateway's log filters are, because
 * Forge reads the flag from the parameter alone. Run it before `joinCommaLists`, which gives a
 * parameter a schema of its own. Returns how many parameters of the generated operations it marked.
 */
export function deprecateParameters(doc: OpenApiDocument): number {
	const spec = new Spec(doc);
	const marked = new Set<Schema>();
	for (const pathItem of Object.values<Schema>(doc.paths)) {
		for (const verb of HTTP_METHODS) {
			const operation: Schema | undefined = pathItem[verb];
			if (!operation || operation['x-fern-ignore'] === true) {
				continue;
			}
			for (const declared of [...(pathItem['parameters'] ?? []), ...(operation['parameters'] ?? [])] as Schema[]) {
				const parameter = spec.deref(declared);
				if (parameter['deprecated'] !== true && spec.deref(parameter['schema'])['deprecated'] === true) {
					parameter['deprecated'] = true;
					marked.add(parameter);
				}
			}
		}
	}
	return marked.size;
}

/**
 * Gives an operation's aliases the extensions of it that the plugin reads, such as its token
 * permissions, as Forge gives a method it makes from an alias only the alias's own. Run it
 * after what adds them. Returns how many aliases were given any.
 */
export function giveAliasesExtensions(doc: OpenApiDocument): number {
	let count = 0;
	for (const pathItem of Object.values<Schema>(doc.paths)) {
		for (const verb of HTTP_METHODS) {
			const operation: Schema | undefined = pathItem[verb];
			const aliases: unknown = operation?.['x-forge-aliases'];
			if (operation === undefined || !Array.isArray(aliases)) {
				continue;
			}
			for (const alias of aliases as Schema[]) {
				const missing = OPERATION_EXTENSIONS.filter((name) => Object.hasOwn(operation, name) && !Object.hasOwn(alias, name));
				for (const name of missing) {
					alias[name] = operation[name];
				}
				count += missing.length > 0 ? 1 : 0;
			}
		}
	}
	return count;
}

/** What holds schemas in an OpenAPI 3.0 document, and a schema itself. */
type Holder =
	| 'components'
	| 'document'
	| 'encoding'
	| 'header'
	| 'mediaType'
	| 'operation'
	| 'parameter'
	| 'pathItem'
	| 'requestBody'
	| 'response'
	| 'schema';
/** How a field holds others: one, a list, or a map by name, which is `extensible` where an `x-` name is an extension. */
type Form = 'one' | 'list' | 'map' | 'extensible';

/**
 * The fields of each that hold others. Anything else is data, which can look like a schema, such
 * as an example of one, an extension or the body of a link. The spec has no callbacks.
 */
const HOLDS: Readonly<Record<Holder, Readonly<Record<string, readonly [form: Form, held: Holder]>>>> = {
	document: { components: ['one', 'components'], paths: ['extensible', 'pathItem'] },
	components: {
		schemas: ['map', 'schema'],
		requestBodies: ['map', 'requestBody'],
		responses: ['map', 'response'],
		parameters: ['map', 'parameter'],
		headers: ['map', 'header'],
	},
	pathItem: {
		parameters: ['list', 'parameter'],
		...Object.fromEntries(HTTP_METHODS.map((verb) => [verb, ['one', 'operation'] as const])),
	},
	operation: { parameters: ['list', 'parameter'], requestBody: ['one', 'requestBody'], responses: ['extensible', 'response'] },
	parameter: { schema: ['one', 'schema'], content: ['map', 'mediaType'] },
	header: { schema: ['one', 'schema'], content: ['map', 'mediaType'] },
	requestBody: { content: ['map', 'mediaType'] },
	response: { headers: ['map', 'header'], content: ['map', 'mediaType'] },
	mediaType: { schema: ['one', 'schema'], encoding: ['map', 'encoding'] },
	encoding: { headers: ['map', 'header'] },
	schema: {
		allOf: ['list', 'schema'],
		oneOf: ['list', 'schema'],
		anyOf: ['list', 'schema'],
		not: ['one', 'schema'],
		items: ['one', 'schema'],
		properties: ['map', 'schema'],
		additionalProperties: ['one', 'schema'],
	},
};
/** The keywords of a schema that hold data. One that's in neither list stops generation, as it could hold schemas. */
const SCHEMA_DATA: ReadonlySet<string> = new Set([
	'default',
	'discriminator',
	'enum',
	'example',
	'externalDocs',
	'required',
	'xml',
]);

/**
 * Visits every schema of the document once, wherever it's declared. The visits of a schema's
 * `allOf`, `oneOf` and `anyOf` branches are given what its own returned.
 */
function walkSchemas<Shared>(doc: OpenApiDocument, visit: (schema: Schema, inherited: Shared | undefined) => Shared): void {
	// A property restated in two places is the same object in both.
	const walked = new WeakSet();
	const unknown = new Set<string>();
	const heldBy = (value: unknown, form: Form): unknown[] => {
		if (form === 'one') {
			return [value];
		}
		if (form === 'list') {
			return Array.isArray(value) ? value : [];
		}
		return Object.entries(value ?? {}).flatMap(([name, each]): unknown[] => (form === 'extensible' && name.startsWith('x-') ? [] : [each]));
	};
	const walk = (node: unknown, kind: Holder, inherited: Shared | undefined): void => {
		if (typeof node !== 'object' || node === null || Array.isArray(node) || walked.has(node)) {
			return;
		}
		walked.add(node);
		const shared = kind === 'schema' ? visit(node, inherited) : undefined;
		for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
			const holding = Object.hasOwn(HOLDS[kind], key) ? HOLDS[kind][key] : undefined;
			if (holding !== undefined) {
				const [form, held] = holding;
				for (const each of heldBy(value, form)) {
					walk(each, held, kind === 'schema' && form === 'list' ? shared : undefined);
				}
			} else if (kind === 'schema' && typeof value === 'object' && value !== null && !SCHEMA_DATA.has(key) && !key.startsWith('x-')) {
				unknown.add(key);
			}
		}
	};
	walk(doc, 'document', undefined);
	if (unknown.size > 0) {
		throw new Error(
			`These schema keywords could hold schemas, so check each and add it to HOLDS or SCHEMA_DATA: ${[...unknown].join(', ')}`,
		);
	}
}

/** Whether a schema is another, or has it somewhere inside it other than by reference or in one of `except`. */
function holds(node: unknown, schema: Schema, except?: WeakSet<Schema>): boolean {
	if (typeof node !== 'object' || node === null || except?.has(node) === true) {
		return false;
	}
	return node === schema || Object.values(node).some((value) => holds(value, schema, except));
}

/** Whether a schema allows `null`, itself or through an `allOf` branch. */
function isNullable(spec: Spec, schema: Schema | undefined, depth = 0): boolean {
	const resolved = spec.deref(schema);
	return (
		resolved['nullable'] === true ||
		(depth < 16 && Array.isArray(resolved['allOf']) && resolved['allOf'].some((branch: Schema) => isNullable(spec, branch, depth + 1)))
	);
}

/** Keys that give a schema a type, which a branch with only a description or a flag lacks. */
const TYPE_KEYS = ['type', 'properties', 'items', 'enum', 'allOf', 'oneOf', 'anyOf', 'additionalProperties'];

/**
 * Whether one branch of an `allOf` allows `null` and Forge's intersection of the branches
 * doesn't, because a branch with a type doesn't allow it. A branch with no type, such as
 * `{ nullable: true }`, is left out of the intersection.
 */
function losesNull(spec: Spec, branches: readonly Schema[]): boolean {
	const typed = branches.filter((branch) => TYPE_KEYS.some((key) => key in spec.deref(branch)));
	const nullable = (branch: Schema): boolean => isNullable(spec, branch);
	return branches.some(nullable) && !typed.every(nullable);
}

/**
 * Moves what Forge's model can't see onto the properties it reads.
 *
 * Forge reads `readOnly` and `deprecated` from a property itself, so one that gets `readOnly`
 * from the schema it refers to would stay required in a request, and one that gets `deprecated`
 * would lose its `@deprecated`, as a Logpush job's `frequency` did. The flags are copied onto the
 * property. So is a `deprecated` from a branch of the property's `allOf`, as on a Worker's
 * `placement_mode`.
 *
 * Forge's model has no `writeOnly`, so such a field can't be left out of what the API
 * sends, and a response type would promise a password or a secret that never arrives.
 * It stops being required, by its schema, by any `allOf`, `oneOf` or `anyOf` branch of it,
 * and by a schema whose `allOf` declares it, as Hyperdrive's full connection options do:
 * sending too little gets a clear error from the API, and a wrong response type doesn't.
 *
 * Forge drops `nullable` from an `allOf` branch, as in `allOf: [{ $ref }, { nullable: true }]`,
 * and intersects it away when only one branch allows `null`. OpenAPI 3.0 reads that the
 * same way, strictly, but the spec means the value can be `null`, as a Pages project with
 * no deployment has. The `allOf` is made nullable, wherever it is: a property, an item, a
 * map's values or an inline schema. A named schema that would become nullable as a whole
 * stops generation instead, because every use of it would change.
 */
export function normalizeFlags(doc: OpenApiDocument): { readOnly: number; writeOnly: number; nullable: number; deprecated: number } {
	const spec = new Spec(doc);
	const counts = { readOnly: 0, writeOnly: 0, nullable: 0, deprecated: 0 };
	const whole = Object.entries(doc.components.schemas)
		.filter(([, schema]) => Array.isArray(schema['allOf']) && schema['nullable'] !== true && losesNull(spec, schema['allOf']))
		.map(([name]) => name);
	if (whole.length > 0) {
		throw new Error(
			`These schemas would become nullable as a whole, and so would every use of them: ${whole.join(', ')}. Check each, and patch its branch as for api-shield_operation, or add a way to accept it if it really can be null.`,
		);
	}
	const isWriteOnly = (property: Schema | undefined): boolean =>
		property?.['writeOnly'] === true || spec.deref(property)['writeOnly'] === true;
	// `inherited` holds the `writeOnly` names of the schemas a branch is in, as Realtime's
	// storage configuration requires its `secret` in a branch that declares it again without the flag.
	const visit = (schema: Schema, inherited: ReadonlySet<string> = new Set()): ReadonlySet<string> => {
		if (Array.isArray(schema['allOf']) && schema['nullable'] !== true && losesNull(spec, schema['allOf'])) {
			schema['nullable'] = true;
			counts.nullable += 1;
		}
		const writeOnly = new Set(inherited);
		// Forge reads a `required` beside an `allOf` for what its branches declare.
		for (const branch of Array.isArray(schema['allOf']) ? (schema['allOf'] as Schema[]) : []) {
			for (const [name, property] of Object.entries(spec.flatProperties(branch))) {
				if (isWriteOnly(property)) {
					writeOnly.add(name);
				}
			}
		}
		const properties: Schema | undefined = schema['properties'];
		if (typeof properties === 'object' && properties !== null) {
			for (const [name, property] of Object.entries<Schema>(properties)) {
				if (isWriteOnly(property)) {
					writeOnly.add(name);
				}
				const target = spec.deref(property);
				const readOnly = target['readOnly'] === true;
				const deprecated = target['deprecated'] === true;
				if (property?.['$ref'] !== undefined && (readOnly || deprecated)) {
					// OpenAPI 3.0 ignores what sits beside a `$ref`, and so does Forge. The wrapper
					// is what Forge documents the field with, as it did the referenced schema.
					const { description } = target;
					properties[name] = {
						allOf: [property],
						...(readOnly ? { readOnly } : {}),
						...(description === undefined ? {} : { description }),
						...(deprecated ? { deprecated } : {}),
						// What later reads `writeOnly` reads it here, as the property no longer refers to its schema.
						...(target['writeOnly'] === true ? { writeOnly: true } : {}),
					};
					counts.readOnly += readOnly ? 1 : 0;
					counts.deprecated += deprecated ? 1 : 0;
				} else if (
					property?.['deprecated'] !== true &&
					Array.isArray(property?.['allOf']) &&
					(property['allOf'] as Schema[]).some((branch) => spec.deref(branch)['deprecated'] === true)
				) {
					property['deprecated'] = true;
					counts.deprecated += 1;
				}
			}
		}
		if (Array.isArray(schema['required'])) {
			schema['required'] = (schema['required'] as string[]).filter((name) => {
				if (writeOnly.has(name)) {
					counts.writeOnly += 1;
				}
				return !writeOnly.has(name);
			});
		}
		return writeOnly;
	};
	walkSchemas(doc, visit);
	return counts;
}

/**
 * Gives a property that is only a reference in an `allOf`, as one with a `default` beside it is, the
 * description of the schema it refers to. Forge documents a bare `$ref` with it, but not this. Run it
 * after `normalizeFlags`, which describes those it wraps. Returns how many properties it described.
 */
export function describeReferences(doc: OpenApiDocument): number {
	const spec = new Spec(doc);
	let count = 0;
	walkSchemas(doc, (schema) => {
		for (const property of Object.values<Schema>(schema['properties'] ?? {})) {
			const branches: unknown = property?.['allOf'];
			if (property?.['description'] !== undefined || !Array.isArray(branches) || branches.length !== 1) {
				continue;
			}
			const { description } = spec.deref(branches[0]);
			if (description !== undefined) {
				property['description'] = description;
				count += 1;
			}
		}
	});
	return count;
}

/**
 * Requires an operation's body where the spec doesn't say whether it's required, which makes it
 * optional, though a schema for each of its formats requires a field, so no request without a body
 * has what the schema asks for. A field that is `readOnly` isn't sent, so it doesn't count. Run it
 * after `selectOperations`, and before `normalizeFlags` stops requiring `writeOnly` fields.
 * Returns how many operations it changed.
 */
export function requireBodies(doc: OpenApiDocument): number {
	const spec = new Spec(doc);
	// `inherited` holds the properties of the schemas a branch is in, as a branch can require what only they declare.
	const requires = (schema: Schema | undefined, inherited: Readonly<Record<string, Schema>> = {}, depth = 0): boolean => {
		const target = spec.deref(schema);
		if (depth > 16 || target['nullable'] === true) {
			return false;
		}
		const properties = { ...inherited, ...spec.flatProperties(target) };
		const sent = (name: string): boolean => {
			const property = Object.hasOwn(properties, name) ? properties[name] : undefined;
			return property?.['readOnly'] !== true && spec.deref(property)['readOnly'] !== true;
		};
		const branch = (member: Schema): boolean => requires(member, properties, depth + 1);
		const alternatives = [target['oneOf'], target['anyOf']].filter((members): members is Schema[] => Array.isArray(members));
		return (
			((target['required'] ?? []) as string[]).some(sent) ||
			((target['allOf'] ?? []) as Schema[]).some(branch) ||
			alternatives.some((members) => members.length > 0 && members.every(branch))
		);
	};
	let count = 0;
	// Operations can share a body by reference, and each counts.
	const required = new Set<Schema>();
	for (const pathItem of Object.values<Schema>(doc.paths)) {
		for (const verb of HTTP_METHODS) {
			const operation: Schema | undefined = pathItem[verb];
			if (operation?.['requestBody'] === undefined || operation['x-fern-ignore'] === true) {
				continue;
			}
			const body = spec.deref(operation['requestBody'] as Schema);
			const contents = Object.values<Schema>(body['content'] ?? {});
			if (body['required'] === undefined && contents.length > 0 && contents.every((content) => requires(content['schema'] as Schema | undefined))) {
				body['required'] = true;
				required.add(body);
			}
			count += required.has(body) ? 1 : 0;
		}
	}
	return count;
}

/**
 * Restates `required` where Forge doesn't read it. Forge applies a `required` to the
 * properties beside it, and one beside an `allOf` to the properties its branches
 * declare, so `allOf: [{ $ref }, { required: [a] }]` leaves `a` optional, as does a
 * `required` beside the `allOf` for an `a` that only an `anyOf` in a branch declares.
 * A branch that declares those properties and requires them keeps the spec's meaning.
 * A `required` beside a `oneOf` or `anyOf` applies to each of its object branches, so
 * each gets such a branch. So does a branch that requires what only a schema it's in
 * declares, as `anyOf: [{ required: [a] }, { required: [b] }]` beside `properties` does,
 * or in an `allOf` beside them. Run it after `normalizeFlags`, so a copied property keeps
 * its flags.
 *
 * Stops generation where a property would be restated inside itself, as a tree's `children`
 * would whose items require `children`. The spec has none, and a patch can name its schema.
 */
export function restateRequired(doc: OpenApiDocument): number {
	const spec = new Spec(doc);
	let count = 0;
	const own = (properties: Record<string, Schema>, name: string): Schema | undefined =>
		Object.hasOwn(properties, name) ? properties[name] : undefined;
	const writable = (properties: Record<string, Schema>) => (name: string): boolean =>
		own(properties, name)?.['writeOnly'] !== true && spec.deref(own(properties, name))['writeOnly'] !== true;
	const recursive = new Set<string>();
	/** What restates a property, beside the schema that declares it. */
	const restatements = new WeakSet<Schema>();
	const requiring = (properties: Record<string, Schema>, names: string[], into: Schema): Schema => {
		const restated = Object.fromEntries(names.map((name) => [name, own(properties, name) ?? {}]));
		for (const name of names) {
			if (holds(restated[name], into)) {
				const owner = Object.entries(doc.components.schemas).find(([, schema]) => holds(schema, into, restatements))?.[0];
				recursive.add(`${name} in ${owner ?? 'an inline schema'}`);
				restated[name] = {};
			}
		}
		const schema = { type: 'object', properties: restated, required: names };
		restatements.add(schema);
		return schema;
	};
	/** What already restates everything its branch requires, so it isn't restated again as an `allOf`. */
	const whole = new WeakSet<Schema>();
	// `inherited` holds the properties of the schemas a branch is in, as Email Sending's `allOf`
	// holds the `anyOf` that requires `to`, `cc` or `bcc`.
	const visit = (schema: Schema, inherited: Readonly<Record<string, Schema>> = {}): Readonly<Record<string, Schema>> => {
		const composed = (['allOf', 'oneOf', 'anyOf'] as const).some((key) => Array.isArray(schema[key]));
		const shared = composed ? { ...inherited, ...spec.flatProperties(schema) } : inherited;
		for (const key of ['oneOf', 'anyOf'] as const) {
			if (!Array.isArray(schema[key])) {
				continue;
			}
			// A branch can require what only a schema it's in declares, as Builds' `{ required: [branch] }` does.
			schema[key] = (schema[key] as Schema[]).map((branch) => {
				const target = spec.deref(branch);
				if (target['type'] !== undefined && target['type'] !== 'object') {
					return branch;
				}
				const declared = spec.flatProperties(target);
				const restated = ((target['required'] ?? []) as string[])
					.filter((name) => !Object.hasOwn(declared, name) && Object.hasOwn(shared, name))
					.filter(writable(shared));
				if (restated.length === 0) {
					return branch;
				}
				count += restated.length;
				const restating = { allOf: [branch, requiring(shared, restated, schema)] };
				whole.add(restating);
				return restating;
			});
		}
		if (Array.isArray(schema['allOf']) && !whole.has(schema)) {
			const flat = spec.flatProperties(schema);
			// Forge makes required what a `required` beside the `allOf` names, unless no branch
			// declares it as a property, as when an `anyOf` in a branch does.
			const names = new Set<string>(((schema['required'] ?? []) as string[]).filter((name) => !Object.hasOwn(flat, name)));
			for (const branch of schema['allOf'] as Schema[]) {
				// A branch can require what only the schemas built on it declare, as a referenced
				// base or `{ required: [a] }` does.
				const target = spec.deref(branch);
				const declared = spec.flatProperties(target);
				for (const name of (target['required'] ?? []) as string[]) {
					if (!Object.hasOwn(declared, name)) {
						names.add(name);
					}
				}
			}
			const restated = [...names].filter(writable(flat));
			if (restated.length > 0) {
				count += restated.length;
				(schema['allOf'] as Schema[]).push(requiring(flat, restated, schema));
			}
		} else if (Array.isArray(schema['required'])) {
			const key = Array.isArray(schema['oneOf']) ? 'oneOf' : Array.isArray(schema['anyOf']) ? 'anyOf' : undefined;
			// Names beside their properties are already read.
			const names = (schema['required'] as string[]).filter((name) => !Object.hasOwn(schema['properties'] ?? {}, name));
			if (key !== undefined && names.length > 0) {
				schema[key] = (schema[key] as Schema[]).map((branch) => {
					const type = spec.deref(branch)['type'];
					if (type !== undefined && type !== 'object') {
						return branch;
					}
					const flat = spec.flatProperties(branch);
					const restated = names.filter(writable(flat));
					count += restated.length;
					return restated.length > 0 ? { allOf: [branch, requiring(flat, restated, schema)] } : branch;
				});
			}
		}
		return shared;
	};
	walkSchemas(doc, visit);
	if (recursive.size > 0) {
		throw new Error(
			`These properties are required where they would hold themselves, so patch each, as with a named schema for it: ${[...recursive].join(', ')}`,
		);
	}
	return count;
}

/**
 * Stops generation when a pagination override has gone stale, as a spec patch does: its
 * operation isn't generated, or it now states its own pagination, which should win. Run it
 * after `selectOperations`. The plugin checks that the result still holds the array the
 * override names, with the rule the types are generated by.
 */
export function checkPaginationOverrides(
	doc: OpenApiDocument,
	overrides: Readonly<Record<string, Pagination>> = PAGINATION_OVERRIDES,
): void {
	const stale: string[] = [];
	for (const key of Object.keys(overrides)) {
		const [method = '', route = ''] = key.split(' ');
		const operation: Schema | undefined = doc.paths[route]?.[method.toLowerCase()];
		if (!operation || operation['x-fern-ignore'] === true) {
			stale.push(`${key} isn't generated`);
		} else if (operation['x-fern-pagination'] !== undefined) {
			stale.push(`${key} states its own pagination`);
		}
	}
	if (stale.length > 0) {
		throw new Error(`These pagination overrides are stale, so check them and remove them: ${stale.join('; ')}`);
	}
}

/**
 * Stops generation when an operation `DRY_RUNS` lists isn't generated. Run it after
 * `selectOperations`. The plugin checks the rest: its `dry_run` and its `null` result.
 */
export function checkDryRuns(doc: OpenApiDocument, keys: readonly string[] = DRY_RUNS): void {
	const stale = ungenerated(doc, keys);
	if (stale.length > 0) {
		throw new Error(`These dry runs aren't generated, so check them and remove them from DRY_RUNS: ${stale.join(', ')}`);
	}
}

/**
 * Stops generation when an operation `REQUEST_VARIANTS` lists isn't generated. Run it after
 * `selectOperations`. The plugin checks the rest: the parameters and values each variant names.
 */
export function checkRequestVariants(doc: OpenApiDocument, keys: readonly string[] = Object.keys(REQUEST_VARIANTS)): void {
	const stale = ungenerated(doc, keys);
	if (stale.length > 0) {
		throw new Error(`These request variants aren't generated, so check them and remove them from REQUEST_VARIANTS: ${stale.join(', ')}`);
	}
}

/**
 * Stops generation when a patch is for an operation that isn't generated, or a component that no
 * generated one uses. When a route or a model is replaced, the old one can stay in the document
 * with its defect, so the patch still applies there, and the new one goes without it. A patch of a
 * path item, or of what its operations share, needs one of them generated. One whose pointer names
 * no component, as it adds or reads several, isn't checked. Run it after `selectOperations`.
 */
export function checkPatches(doc: OpenApiDocument, patches: readonly Pick<SpecPatch, 'id' | 'pointer'>[] = SPEC_PATCHES): void {
	const used = componentsUsed(doc);
	const stale = patches.filter(({ pointer }) => {
		const [root, first = '', second] = pointerParts(pointer);
		if (root === 'components') {
			return second !== undefined && !used.has(`${first}/${second}`);
		}
		// Any other key, such as the `parameters` they share, is the path item's.
		const own = HTTP_METHODS.find((verb) => verb === second);
		return (own === undefined ? HTTP_METHODS : [own]).every((verb) => !isGenerated(doc.paths[first]?.[verb]));
	});
	if (stale.length > 0) {
		throw new Error(
			`These spec patches are for operations that aren't generated, or components that no generated one uses, so check where the spec has each now, and move or remove it: ${stale.map(({ id, pointer }) => `${id} (${pointerParts(pointer).slice(1, 3).join(' ')})`).join(', ')}`,
		);
	}
}

/** The components that generated operations use, through others too, each as `schemas/Name`. */
function componentsUsed(doc: OpenApiDocument): ReadonlySet<string> {
	const used = new Set<string>();
	const queue: unknown[] = Object.values<Schema>(doc.paths).flatMap((pathItem) => {
		const generated = HTTP_METHODS.map((verb): unknown => pathItem[verb]).filter((operation) => isGenerated(operation as Schema | undefined));
		return generated.length > 0 ? [pathItem['parameters'], ...generated] : [];
	});
	const collect = (node: unknown): void => {
		// A `$ref`, or an entry of a discriminator's mapping.
		if (typeof node === 'string' && node.startsWith('#/components/')) {
			const [, kind = '', name = ''] = pointerParts(node);
			if (!used.has(`${kind}/${name}`)) {
				used.add(`${kind}/${name}`);
				queue.push(doc.components[kind]?.[name]);
			}
		} else if (typeof node === 'object' && node !== null) {
			Object.values(node).forEach(collect);
		}
	};
	// It grows as components are found.
	for (const node of queue) {
		collect(node);
	}
	return used;
}

/** Whether an operation is generated, once `selectOperations` has run. */
function isGenerated(operation: Schema | undefined): boolean {
	return operation !== undefined && operation['x-fern-ignore'] !== true;
}

/** The keys, as `METHOD /path`, of operations that aren't generated. */
function ungenerated(doc: OpenApiDocument, keys: readonly string[]): string[] {
	return keys.filter((key) => {
		const [method = '', route = ''] = key.split(' ');
		return !isGenerated(doc.paths[route]?.[method.toLowerCase()]);
	});
}

/** A description that says a string is a list joined with commas, in any of the spec's wordings. */
const COMMA_SEPARATED = /comma[- ]?(?:separated|delimited)|separated by commas?/i;

/**
 * Makes the query parameters `lists` names lists of strings, sent joined with commas, as
 * their descriptions say, whether the operation or its path item declares them. Stops
 * generation when one isn't a string described so, or its operation isn't generated. Run it
 * after `selectOperations`.
 */
export function joinCommaLists(doc: OpenApiDocument, lists: Readonly<Record<string, readonly string[]>> = COMMA_LISTS): void {
	const spec = new Spec(doc);
	const stale: string[] = [];
	for (const [key, names] of Object.entries(lists)) {
		const [method = '', route = ''] = key.split(' ');
		const pathItem: Schema | undefined = doc.paths[route];
		const operation: Schema | undefined = pathItem?.[method.toLowerCase()];
		const generated = operation !== undefined && operation['x-fern-ignore'] !== true;
		for (const name of names) {
			const named = (parameter: Schema): boolean => spec.deref(parameter)['name'] === name && spec.deref(parameter)['in'] === 'query';
			const own: Schema[] = generated ? (operation['parameters'] ?? []) : [];
			const index = own.findIndex(named);
			const declared = index === -1 ? ((generated ? (pathItem?.['parameters'] ?? []) : []) as Schema[]).find(named) : own[index];
			const parameter = declared === undefined ? undefined : spec.deref(declared);
			const schema = spec.deref(parameter?.['schema']);
			const descriptions = [parameter?.['description'], schema['description']].filter((text) => typeof text === 'string');
			if (
				parameter === undefined ||
				schema['type'] !== 'string' ||
				parameter['explode'] !== undefined ||
				!COMMA_SEPARATED.test(descriptions.join(' '))
			) {
				stale.push(`${key} ${name}`);
				continue;
			}
			const description = `${descriptions[0]!} The list is sent joined with commas.`;
			// A copy, as a referenced parameter can be shared, and the operation's own overrides
			// the path item's.
			const list = { ...parameter, schema: { type: 'array', items: { type: 'string' }, description }, explode: false };
			operation!['parameters'] = index === -1 ? [...own, list] : own.with(index, list);
		}
	}
	if (stale.length > 0) {
		throw new Error(
			`These aren't strings described as comma-separated lists, or their operations aren't generated: ${stale.join(', ')}. Check each, and remove one the spec now declares otherwise.`,
		);
	}
}

export function prepare(doc: OpenApiDocument): Prepared {
	foldNativeKeys(doc);
	applyPatches(doc);
	const skipped = selectOperations(doc);
	checkPatches(doc);
	checkPaginationOverrides(doc);
	checkDryRuns(doc);
	checkRequestVariants(doc);
	const deprecatedParameters = deprecateParameters(doc);
	joinCommaLists(doc);
	markLiteralSlashes(doc);
	giveAliasesExtensions(doc);
	const requiredBodies = requireBodies(doc);
	const flags = normalizeFlags(doc);
	const described = describeReferences(doc);
	return { skipped, flags, deprecatedParameters, described, requiredBodies, restatedRequired: restateRequired(doc) };
}
