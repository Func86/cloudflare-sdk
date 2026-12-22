/**
 * Checks on the real generated output, for the operations whose behaviour was
 * verified against the live API or that regressed before.
 * Run `npm run generate` first.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { DRY_RUNS } from '../generator/patches.ts';
import { createClient, type Operation, type PagedOperation } from '../src/client.ts';
import { missingScopes } from '../src/scopes.ts';

interface Entry {
	id: string;
	method: string;
	route: string;
	response: string;
	alternatives?: string[];
	body?: string;
	page?: {
		kind: string;
		items?: string;
		param?: string;
		next?: string;
		cursors?: { param: string; next: string; excludes?: string[] }[];
		offsetWins?: true | 'nonzero';
		counts?: false;
		excludes?: string[];
	};
	aliasOf?: string;
}

const manifest = JSON.parse(readFileSync('generated/_meta/operations.json', 'utf8')) as Entry[];
const byId = new Map(manifest.map((entry) => [entry.id, entry]));

function pageOf(id: string): Entry['page'] {
	const entry = byId.get(id);
	assert.ok(entry, `${id} is not generated`);
	return entry.page;
}

test('each paginated operation names the array the API really sends', () => {
	// The official SDK reads `result.items` for all of these but the last; the
	// first three were confirmed against the live API.
	assert.deepEqual(pageOf('workers.deployments.list'), { kind: 'page', items: 'deployments' });
	assert.deepEqual(pageOf('load-balancers.searches.list'), { kind: 'page', items: 'resources' });
	assert.deepEqual(pageOf('abuse-reports.list'), { kind: 'page', items: 'reports' });
	assert.deepEqual(pageOf('workers.legacy.scripts.versions.list'), { kind: 'page', items: 'items' });
});

test("a device profile's whole list, which the API sends without a page, is walked once", async () => {
	for (const profile of ['default', 'custom']) {
		for (const list of ['excludes', 'includes', 'fallback-domains']) {
			assert.deepEqual(pageOf(`zero-trust.devices.profiles.${profile}.${list}.get`), { kind: 'page' });
		}
	}
	const { get } = (await import('../generated/zero-trust/devices/profiles/custom/excludes/index.js')) as unknown as {
		get: PagedOperation<Record<string, unknown>, unknown, unknown>;
	};
	// As sent live: the page size is the list's own, though a page asked for by number has 30.
	const entries = Array.from({ length: 35 }, (_, index) => ({ address: `192.0.2.${index}/32` }));
	const { cf, urls } = client(() => Response.json({ success: true, errors: [], result: entries, result_info: { page: 1, per_page: 35, count: 35, total_count: 35 } }));
	const walked: unknown[] = [];
	for await (const entry of cf.paginate(get, { account_id: 'a', policy_id: 'p' })) {
		walked.push(entry);
	}
	assert.deepEqual(walked, entries);
	assert.equal(urls.length, 1);
});

test('an override names an array that is further down than the shape is read', () => {
	assert.deepEqual(pageOf('d1.insights.recommendations'), {
		kind: 'cursor',
		items: 'recommendations.items',
		param: 'cursor',
		next: 'next_cursor',
	});
});

test('an override names the one array that is paged beside others', () => {
	assert.deepEqual(pageOf('zero-trust.access.policies.usage.get'), { kind: 'page', items: 'apps' });
	assert.deepEqual(pageOf('pay-per-use.publisher.balance.get'), { kind: 'cursor', items: 'statements', param: 'cursor', next: 'cursor' });
});

test('an override says where the total does not count the list', () => {
	for (const id of [
		'zero-trust.devices.posture.logs.list',
		'email-security.bulk-actions.list',
		'email-security.bulk-actions.messages.list',
	]) {
		assert.deepEqual(pageOf(id), { kind: 'page', counts: false }, id);
	}
	// It takes a cursor too, beside a deprecated page number.
	assert.deepEqual(pageOf('email-security.investigate.list'), { kind: 'cursor', param: 'cursor', next: 'next' });
	assert.deepEqual(pageOf('zero-trust.devices.posture.checks.list'), { kind: 'page' });
});

test('deprecated names, parameters and types say so, and a referenced description is kept', () => {
	const read = (path: string): string => readFileSync(`generated/${path}.d.ts`, 'utf8');
	assert.match(read('analytics/sql/accounts/index'), / \* @deprecated Use `sql\.query` instead, which calls the same route\.\n \*\/\nexport declare const post:/);
	assert.match(read('sql/index'), /\t \* @deprecated\n\t \*\/\n\tinclude_custom_attributes\?:/);
	assert.match(read('_types/bot-management'), / \* @deprecated\n \*\/\nexport type AiBotsProtection =/);
	assert.match(read('network/routes/hostname/index'), /export type CreateRequest = \{[^}]*\t\/\*\* Whether the route matches only its hostname [^\n]*\n\t\tmatch_type\?:/);
});

test('a result that is the array itself has no items key', () => {
	assert.deepEqual(pageOf('accounts.list'), { kind: 'page' });
	assert.deepEqual(pageOf('zones.list'), { kind: 'page' });
});

test('page parameters alone do not make an operation paginated', () => {
	assert.equal(pageOf('turnstile.widgets.create'), undefined);
});

test('pagination in a union result and in a union envelope is found', () => {
	assert.deepEqual(pageOf('rules.lists.items.list'), { kind: 'cursor', param: 'cursor', next: 'cursors.after' });
	assert.deepEqual(pageOf('user.memberships.list'), { kind: 'page' });
});

test('DNS records page by number, and by the cursor a caller sends, as the API refuses both at once', () => {
	assert.deepEqual(pageOf('dns.records.list'), {
		kind: 'page',
		cursors: [
			{ param: 'cursor', next: 'cursor', excludes: ['page', 'prev_cursor'] },
			{ param: 'prev_cursor', next: 'prev_cursor', excludes: ['page', 'cursor'] },
		],
		excludes: ['cursor', 'prev_cursor'],
	});
});

test('paginate knows what the API refuses beside the page number or cursor it moves on', () => {
	assert.deepEqual(pageOf('zero-trust.dex.isps.list'), { kind: 'page', items: 'isps', excludes: ['cursor'] });
	assert.deepEqual(pageOf('workflows.instances.list'), { kind: 'cursor', param: 'cursor', next: 'cursor', excludes: ['page'] });
	// Variants that don't govern its page number change nothing.
	assert.deepEqual(pageOf('custom-hostnames.list'), { kind: 'page' });
});

test('an offset moves on only where the spec says it wins over the page number', () => {
	for (const id of [
		'ssl.mtls-certificates.list',
		'ssl.origin-tls-client-auth.hostname-certificates.list',
		'ssl.origin-tls-client-auth.zone-certificates.list',
		'zones.hostnames.settings.tls.get',
	]) {
		assert.deepEqual(pageOf(id), { kind: 'page', offsetWins: true }, id);
	}
	// Where only a nonzero one does, as the API showed for monitors.
	for (const id of [
		'load-balancers.account.list',
		'load-balancers.monitor-groups.list',
		'load-balancers.monitors.list',
		'load-balancers.pools.list',
		'user.load-balancers.monitors.list',
		'user.load-balancers.pools.list',
	]) {
		assert.deepEqual(pageOf(id), { kind: 'page', offsetWins: 'nonzero' }, id);
	}
	// "Offset the results." says nothing of the page number.
	assert.deepEqual(pageOf('ssl.client-certificates.list'), { kind: 'page' });
	assert.deepEqual(pageOf('acm.custom-trust-store.list'), { kind: 'page' });
});

test('a page token is read from where each result_info declares it', () => {
	for (const policy of ['default-deny', 'enforce-twofactor']) {
		for (const list of ['accounts', 'exclusions']) {
			const id = `organization-policies.${policy}.${list}.list`;
			assert.deepEqual(pageOf(id), { kind: 'cursor', items: 'accounts', param: 'page_token', next: 'cursor' }, id);
		}
	}
	assert.deepEqual(pageOf('organizations.list'), { kind: 'cursor', param: 'page_token', next: 'next_page_token' });
});

test('x-fern-pagination is read where the spec states it', () => {
	assert.deepEqual(pageOf('containers.applications.list'), {
		kind: 'cursor',
		param: 'page_token',
		next: 'next_page_token',
	});
});

test('operations the official SDK lacks or mishandles are generated', () => {
	for (const id of [
		'builds.versions.get',
		'builds.triggers.list',
		'accounts.entitlements.get',
		'zero-trust.access.service-tokens.create',
	]) {
		assert.ok(byId.has(id), `${id} is not generated`);
	}
	// Worker uploads are multipart, which Forge's built-in TypeScript target skips.
	assert.equal(byId.get('workers.legacy.scripts.update')?.body, 'form');
});

test('an operation marked x-fern-ignore is generated unless there is a reason not to', () => {
	const routes = new Set(manifest.map((entry) => `${entry.method} ${entry.route}`));
	// Libreflare creates stores with this one.
	assert.equal(byId.get('secrets-store.stores.create')?.method, 'POST');
	assert.ok(routes.has('GET /accounts/{account_id}/ai-gateway/billing/credit-balance'));
	// Legacy, but its description says it has no direct replacement.
	assert.ok(routes.has('POST /accounts/{account_id}/cloudforce-one/events/{event_id}/raw/{raw_id}'));
	// Deprecated.
	assert.equal(byId.has('images.v1.list'), false);
	// Replaced, as their descriptions or their v2 routes say.
	assert.equal(routes.has('GET /accounts/{account_id}/cloudforce-one/requests/quota'), false);
	assert.equal(routes.has('PUT /zones/{zone_id}/subscriptions'), false);
	// For Terraform alone.
	assert.equal(routes.has('POST /accounts/{account_id}/dlp/entries/predefined'), false);
});

test('a hidden operation is renamed when it would collide, and the visible one keeps its name', () => {
	assert.equal(
		byId.get('email-security.investigate.moveOne')?.route,
		'/accounts/{account_id}/email-security/investigate/{investigate_id}/move',
	);
	assert.equal(byId.get('email-security.investigate.move')?.route, '/accounts/{account_id}/email-security/investigate/move');
	assert.ok(byId.has('cloudforce-one.requests.types.list'));
	// The spec names this hidden v1 route as the v2 one that replaces it.
	assert.equal(byId.get('cloudforce-one.requests.legacy.get')?.route, '/accounts/{account_id}/cloudforce-one/requests/{request_id}');
	assert.equal(byId.get('cloudforce-one.requests.get')?.route, '/accounts/{account_id}/cloudforce-one/v2/requests/{project_type}/{request_id}');
	// And the v1 delete with them, which v2 doesn't have.
	assert.equal(byId.get('cloudforce-one.requests.legacy.delete')?.route, '/accounts/{account_id}/cloudforce-one/requests/{request_id}');
	assert.equal(byId.has('cloudforce-one.requests.delete'), false);
});

test('an operation that does not describe its response is left out, apart from a DELETE', () => {
	const routes = new Set(manifest.map((entry) => `${entry.method} ${entry.route}`));
	assert.equal(routes.has('GET /accounts/{account_id}/cloudforce-one/v2/priority-intelligence'), false);
	assert.equal(routes.has('GET /accounts/{account_id}/cni/interconnects/{icon}/loa'), false);
	const remove = manifest.find((entry) => entry.method === 'DELETE' && entry.route === '/accounts/{account_id}/stream/{identifier}');
	assert.equal(remove?.response, 'none');
});

test('an operation served from another host is left out, as its literal would go to the API', () => {
	// K2's data plane is at https://{stream_id}.k2.cloudflarestorage.com.
	assert.equal(manifest.some((entry) => entry.id.startsWith('k2.data.')), false);
	assert.ok(manifest.some((entry) => entry.id.startsWith('k2.')));
});

test('a method named with a reserved word is exported under that name alone', async () => {
	const group = (await import('../generated/workers/deployments/index.js')) as Record<string, unknown>;
	assert.ok('delete' in group);
	assert.equal('delete_' in group, false);
	const declarations = readFileSync('generated/workers/deployments/index.d.ts', 'utf8');
	assert.doesNotMatch(declarations, /export declare const delete_/);
});

test('JSON of another media type is asked for by that type', async () => {
	const { list } = (await import('../generated/scim/users/index.js')) as unknown as { list: Operation<Record<string, unknown>, unknown> };
	assert.equal(list.accept, 'application/scim+json');
	const { cf, accepts } = client(() => Response.json({ Resources: [] }, { headers: { 'content-type': 'application/scim+json' } }));
	assert.deepEqual(await cf.send(list, { account_id: 'a' }), { Resources: [] });
	assert.deepEqual(accepts, ['application/scim+json']);
});

test('a declared Accept or Content-Type is a field of the request', async () => {
	const { put } = (await import('../generated/r2/objects/index.js')) as unknown as { put: Operation<Record<string, unknown>, unknown> };
	const types: (string | null)[] = [];
	const cf = createClient({
		token: 't',
		fetch: (async (_: string, init: RequestInit) => {
			types.push(new Headers(init.headers).get('content-type'));
			return Response.json({ success: true, errors: [], result: {} });
		}) as typeof fetch,
	});
	const object = { account_id: 'a', bucket_name: 'b', object_key: 'index.html', body: new Blob(['<p>']) };
	await cf.send(put, { ...object, 'Content-Type': 'text/html' });
	await cf.send(put, object);
	assert.equal(types[0], 'text/html');
	assert.equal(types[1], put.contentType);
	const { export: exported } = (await import('../generated/cloudforce-one/stakeout/collections/index.js')) as unknown as {
		export: Operation<Record<string, unknown>, unknown>;
	};
	// Its literal asks for any format, and the request picks one.
	const ndjson = client(() => new Response('{"a":1}\n', { headers: { 'content-type': 'application/x-ndjson' } }));
	await ndjson.cf.send(exported, { account_id: 'a', collection_id: 'c', accept: 'application/x-ndjson' });
	assert.deepEqual(ndjson.accepts, ['application/x-ndjson']);
});

/** The doc comment of a generated operation. */
function docOf(module: string, name: string): string {
	const declarations = readFileSync(`generated/${module}/index.d.ts`, 'utf8');
	const declared = new RegExp(String.raw`(/\*\*(?:(?!\*/)[^])*\*/)\n(?:export )?declare const ${name}: `).exec(declarations);
	assert.ok(declared, `${module} ${name} has no declaration with a doc comment`);
	return declared[1]!;
}

test('an alias takes the place of the name it renames, as it does in cf', () => {
	assert.ok(byId.has('o11y.agents.traces.list'));
	assert.equal(byId.has('observability.agents.traces.list'), false);
	// With the token permissions and the availability of its own operation, which Forge gives only a
	// method of the operation's own name.
	for (const [module, name, permission, beta] of [
		['o11y/issues', 'list', 'Workers Observability Read', true],
		['o11y/issues', 'update', 'Workers Observability Write', true],
		['o11y/queries', 'list', 'Workers Observability Read', false],
		['o11y/tracing/rules', 'get', 'Zone Observability Read', true],
		['hyperdrive/integration/planetscale', 'signature', 'Hyperdrive PlanetScale Setup', true],
		['workflows/instances', 'pause', 'Individual Workers Editor', false],
	] as const) {
		const doc = docOf(module, name);
		assert.ok(doc.includes(permission), `${module} ${name}: ${permission}`);
		assert.equal(/^ \* @beta$/m.test(doc), beta, `${module} ${name}`);
	}
	// A write's own permissions, not those of the reads beside it.
	assert.doesNotMatch(docOf('o11y/issues', 'update'), /Observability Read/);
	assert.match(docOf('o11y/issues', 'update'), /^ \* OAuth scopes \(any one\): `workers-observability\.write`, /m);
});

test('an operation that takes the account or the zone has the OAuth scopes of its copies, and its comment says them', async () => {
	const { list } = (await import('../generated/logpush/jobs/index.js')) as unknown as { list: Operation };
	assert.deepEqual(missingScopes({ account: [list] }, ['account-logs.write']), []);
	assert.equal(missingScopes({ zone: [list] }, ['account-logs.write']).length, 1);
	const jobs = docOf('logpush/jobs', 'list');
	assert.match(jobs, /^ \* OAuth scopes on an account \(any one\): `account-logs\.write`, /m);
	assert.match(jobs, /^ \* OAuth scopes on a zone \(any one\): `logs\.write`, /m);
});

test('JSON with no schema is still unwrapped from the envelope', () => {
	const entry = manifest.find((candidate) => candidate.route === '/accounts/{account_id}/logs/retrieve');
	assert.equal(entry?.response, 'envelope');
});

test('every id is unique and every route starts at the root', () => {
	assert.equal(byId.size, manifest.length);
	for (const entry of manifest) {
		assert.match(entry.route, /^\//, entry.id);
	}
});

test('a generated script module imports nothing but its own subgroups', () => {
	const walk = (directory: string): string[] =>
		readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
			const path = join(directory, entry.name);
			return entry.isDirectory() ? walk(path) : entry.name === 'index.js' ? [path] : [];
		});
	const scripts = walk('generated');
	assert.ok(scripts.length > 1000);
	for (const script of scripts) {
		const source = readFileSync(script, 'utf8');
		assert.doesNotMatch(source, /^\s*import\b/m, script);
		for (const [, target] of source.matchAll(/^export \* as \S+ from "([^"]+)";$/gm)) {
			assert.match(target!, /^\.\/[^/]+\/index\.js$/, script);
		}
	}
});

test('an account-or-zone operation takes account_id or zone_id, and its declaration says so', async () => {
	const { list } = (await import('../generated/rulesets/index.js')) as unknown as { list: PagedOperation<Record<string, unknown>, unknown> };
	const { cf, urls } = client(() => Response.json({ success: true, errors: [], result: [] }));
	await cf.send(list, { zone_id: 'z', per_page: 5 });
	await cf.send(list, { account_id: 'a' });
	assert.deepEqual(urls, [
		'https://api.cloudflare.com/client/v4/zones/z/rulesets?per_page=5',
		'https://api.cloudflare.com/client/v4/accounts/a/rulesets',
	]);
	const rulesets = readFileSync('generated/rulesets/index.d.ts', 'utf8');
	assert.match(rulesets, /^export type ListRequest = AccountOrZone & \{$/m);
	assert.match(rulesets, /^ \* `GET \/accounts\/\{account_id\}\/rulesets` or `GET \/zones\/\{zone_id\}\/rulesets`$/m);
	assert.match(readFileSync('generated/accounts/entitlements/index.d.ts', 'utf8'), /^export type GetRequest = AccountOrZone;$/m);
	// Each operation on such a route is marked, and no request or doc keeps the selector it's written with.
	const files = readdirSync('generated', { recursive: true, withFileTypes: true }).filter((entry) => entry.name.startsWith('index.'));
	let marked = 0;
	for (const entry of files) {
		const path = join(entry.parentPath, entry.name);
		const source = readFileSync(path, 'utf8');
		if (entry.name === 'index.js') {
			for (const [literal] of source.matchAll(/^(?:export )?const \S+ = .*;$/gm)) {
				const paired = literal.includes('"route":"/{account_or_zone}/{account_or_zone_id}');
				assert.equal(literal.includes('"accountOrZone":true'), paired, literal);
				marked += paired ? 1 : 0;
			}
		} else {
			assert.doesNotMatch(source, /account_or_zone/, path);
		}
	}
	assert.equal(marked, manifest.filter((entry) => entry.route.startsWith('/{account_or_zone}/')).length);
	assert.ok(marked > 100);
});

test("tags run against an account or a zone, and an Access policy's tags send its application", async () => {
	const { get } = (await import('../generated/tags/resources/index.js')) as unknown as { get: Operation<Record<string, unknown>, unknown> };
	const { cf, urls } = client(() => Response.json({ success: true, errors: [], result: {} }));
	await cf.send(get, { zone_id: 'z', resource_type: 'access_application_policy', resource_id: 'p', access_application_id: 'app' });
	await cf.send(get, { account_id: 'a', resource_type: 'worker_version', resource_id: 'v', worker_id: 'w' });
	assert.deepEqual(urls, [
		'https://api.cloudflare.com/client/v4/zones/z/tags?resource_id=p&resource_type=access_application_policy&access_application_id=app',
		'https://api.cloudflare.com/client/v4/accounts/a/tags?resource_id=v&resource_type=worker_version&worker_id=w',
	]);
});

test('names the spec gets wrong are renamed, so every name passes the naming rules', () => {
	// The official SDK's names, for an `account-` group on routes that serve zones too.
	for (const id of ['logpush.jobs.list', 'logpush.validate.destination', 'logpush.validate.destinationExists', 'logpush.ownership.validate', 'waiting-rooms.list', 'custom-pages.list']) {
		assert.ok(byId.has(id), id);
	}
	const scoped = manifest.filter((entry) => entry.route.startsWith('/{account_or_zone}/') && /(^|\.)(account|zone)s?-/.test(entry.id));
	assert.deepEqual(scoped, []);
	// Every name passes the naming rules: a spec update that breaks one needs a rename, or a better rule.
	const report = JSON.parse(readFileSync('generated/_meta/report.json', 'utf8')) as { naming: Record<string, string[]> };
	assert.deepEqual(report.naming, {});
});

test('the operations DRY_RUNS lists say their dry run returns null, and a ruleset delete, which answers 204, does not', async () => {
	// Found by route, as DRY_RUNS lists them, so a rename needs no edit here.
	const aoz = '/{account_or_zone}/{account_or_zone_id}';
	const operationAt = async (key: string): Promise<Operation | undefined> => {
		const entry = manifest.find(({ method, route }) => `${method} ${route}` === key);
		assert.ok(entry, `${key} is not generated`);
		const dot = entry.id.lastIndexOf('.');
		const module = (await import(`../generated/${entry.id.slice(0, dot).replaceAll('.', '/')}/index.js`)) as Record<string, Operation>;
		return module[entry.id.slice(dot + 1)];
	};
	const marked = await Promise.all(DRY_RUNS.map(operationAt));
	assert.deepEqual(DRY_RUNS.filter((_, index) => marked[index]?.dryRun !== true), []);
	const remove = await operationAt(`DELETE ${aoz}/rulesets/{ruleset_id}`);
	assert.ok(remove);
	assert.equal(remove.dryRun, undefined);
	const create = await operationAt(`POST ${aoz}/rulesets`);
	assert.ok(create);
	const { cf } = client(() => Response.json({ success: true, errors: [], result: null }));
	assert.equal(await cf.send(create, { zone_id: 'z', dry_run: true, body: {} }), null);
});

test('a numeric path parameter is sent as given, and Builds lists are joined with commas', async () => {
	type Module = { get: Operation<Record<string, unknown>, unknown> };
	const jobs = (await import('../generated/logpush/jobs/index.js')) as unknown as Module;
	const builds = (await import('../generated/builds/versions/index.js')) as unknown as Module;
	const latest = (await import('../generated/builds/latest/index.js')) as unknown as Module;
	const { cf, urls } = client(() => Response.json({ success: true, errors: [], result: null }));
	await cf.send(jobs.get, { zone_id: 'z', job_id: 7 });
	await cf.send(jobs.get, { zone_id: 'z', job_id: '9007199254740993' });
	await cf.send(builds.get, { account_id: 'a', version_ids: ['v1', 'v2'] });
	await cf.send(latest.get, { account_id: 'a', external_script_ids: ['s1', 's2'] });
	assert.deepEqual(urls, [
		'https://api.cloudflare.com/client/v4/zones/z/logpush/jobs/7',
		'https://api.cloudflare.com/client/v4/zones/z/logpush/jobs/9007199254740993',
		'https://api.cloudflare.com/client/v4/accounts/a/builds/builds?version_ids=v1%2Cv2',
		'https://api.cloudflare.com/client/v4/accounts/a/builds/builds/latest?external_script_ids=s1%2Cs2',
	]);
});

test('Images metadata filters are sent as the parameters they name', async () => {
	const { list } = (await import('../generated/images/index.js')) as unknown as { list: Operation<Record<string, unknown>, unknown> };
	const { cf, urls } = client(() => Response.json({ success: true, errors: [], result: { images: [] } }));
	await cf.send(list, { account_id: 'a', 'meta.status[eq]': 'active', 'meta.priority[gte:number]': 1 });
	assert.equal(new URL(urls[0]!).search, '?meta.status%5Beq%5D=active&meta.priority%5Bgte%3Anumber%5D=1');
});

test('server-sent events are a stream, which a caller asks for', async () => {
	assert.deepEqual(byId.get('queues.metrics.get')?.alternatives, ['stream']);
	const { get } = (await import('../generated/queues/metrics/index.js')) as unknown as { get: Operation<Record<string, unknown>, unknown> };
	// JSON unless the call asks.
	assert.equal(get.accept, undefined);
	const { cf } = client(() => new Response('data: {}\n\n', { headers: { 'content-type': 'text/event-stream' } }));
	const stream = await cf.send(get, { account_id: 'a', queue_id: 'q' }, { headers: { accept: 'text/event-stream' } });
	assert.ok(stream instanceof ReadableStream);
});

test('an operation that also answers in another format says so, and one that serves files does not', () => {
	assert.deepEqual(byId.get('browser-run.quick-action.screenshot')?.alternatives, ['bytes', 'text']);
	assert.deepEqual(byId.get('workflows.instances.step.get')?.alternatives, ['bytes']);
	assert.deepEqual(byId.get('security-insights.partners.shadow-hosts.list')?.alternatives, ['text']);
	assert.equal(byId.get('zones.list')?.alternatives, undefined);
	// Its JSON and text media types are what a file can be, so it's always bytes.
	assert.equal(byId.get('artifacts.namespaces.repos.raw.get')?.response, 'bytes');
	assert.equal(byId.get('artifacts.namespaces.repos.raw.get')?.alternatives, undefined);
});

/** A client for a real operation, with the requests it sends. */
function client(respond: () => Response) {
	const urls: string[] = [];
	const accepts: (string | null)[] = [];
	return {
		urls,
		accepts,
		cf: createClient({
			token: 't',
			fetch: (async (input: string, init: RequestInit) => {
				urls.push(input);
				accepts.push(new Headers(init.headers).get('accept'));
				return respond();
			}) as typeof fetch,
		}),
	};
}

test('a screenshot comes back byte for byte', async () => {
	const { screenshot } = (await import('../generated/browser-run/quick-action/index.js')) as unknown as {
		screenshot: Operation<Record<string, unknown>, unknown>;
	};
	const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0xd8]);
	const { cf, accepts } = client(() => new Response(png, { headers: { 'content-type': 'image/png' } }));
	assert.deepEqual(await cf.send(screenshot, { account_id: 'a', body: { url: 'https://example.com' } }), png);
	assert.deepEqual(accepts, ['*/*']);
});

test('a crawl or batch record is parsed as JSON, or read as text or bytes, by its content type', async () => {
	// A batch's is read as a crawl's is.
	const batch = (await import('../generated/browser-run/batch/records/index.js')) as unknown as { get: Operation };
	const crawl = (await import('../generated/browser-run/crawl/records/index.js')) as unknown as { get: Operation<Record<string, unknown>, unknown> };
	assert.equal(batch.get.data, true);
	assert.deepEqual({ ...batch.get, route: crawl.get.route }, crawl.get);
	assert.deepEqual(byId.get('browser-run.crawl.records.get')?.alternatives, ['bytes', 'text']);
	const { get } = crawl;
	const request = { account_id: 'a', job_id: 'j', record_id: 1 };
	// A key named as the envelope's is still the page's own data.
	for (const page of [{ result: ['x'] }, { success: false, reason: 'Not a shop.' }]) {
		const json = client(() => Response.json(page));
		assert.deepEqual(await json.cf.send(get, { ...request, format: 'json' }), page);
	}
	const html = client(() => new Response('<p>x</p>', { headers: { 'content-type': 'text/html' } }));
	assert.equal(await html.cf.send(get, { ...request, format: 'html' }), '<p>x</p>');
	// An extraction that gives no object or array comes as text, even where it reads as JSON.
	const bare = client(() => new Response('1', { headers: { 'content-type': 'text/plain; charset=utf-8' } }));
	assert.equal(await bare.cf.send(get, { ...request, format: 'json' }), '1');
	const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0xff]);
	const binary = client(() => new Response(pdf, { headers: { 'content-type': 'application/pdf' } }));
	assert.deepEqual(await binary.cf.send(get, { ...request, format: 'pdf' }), pdf);
	assert.deepEqual(binary.accepts, ['*/*']);
});

test('a result beside other data is part of a bare response, and a lone result is still an envelope', async () => {
	assert.equal(byId.get('url-scanner.scans.create')?.response, 'json');
	assert.equal(byId.get('abuse-reports.create')?.response, 'json');
	assert.equal(byId.get('dns.records.delete')?.response, 'envelope');
	const { create } = (await import('../generated/url-scanner/scans/index.js')) as unknown as {
		create: Operation<Record<string, unknown>, unknown>;
	};
	const scan = { uuid: 'u', api: 'https://api/u', result: 'https://radar/u', url: 'https://example.com/', visibility: 'public', message: 'ok' };
	const { cf } = client(() => Response.json(scan));
	assert.deepEqual(await cf.send(create, { account_id: 'a', body: { url: 'https://example.com' } }), scan);
});

test('an operation with several formats and no JSON reads each response by its content type', async () => {
	const { getRaw } = (await import('../generated/cloudforce-one/threat-signals/feeds/index.js')) as unknown as {
		getRaw: Operation<Record<string, unknown>, unknown>;
	};
	assert.deepEqual(getRaw.response, ['bytes', 'text']);
	assert.equal(getRaw.accept, '*/*');
	const request = { account_id: 'a', feed_id: 1 };
	const text = client(() => new Response('1.2.3.4\n', { headers: { 'content-type': 'text/plain' } }));
	assert.equal(await text.cf.send(getRaw, request), '1.2.3.4\n');
	const xml = client(() => new Response('<feed/>', { headers: { 'content-type': 'application/xml' } }));
	assert.deepEqual(await xml.cf.send(getRaw, request), new TextEncoder().encode('<feed/>'));
	// With no content type, it's read as XML is, and not as JSON, which it never declares.
	const bare = client(() => new Response(new TextEncoder().encode('1.2.3.4\n')));
	assert.deepEqual(await bare.cf.send(getRaw, request), new TextEncoder().encode('1.2.3.4\n'));
});

test('a binary operation asks for any format, and JSON with a text alternative stays JSON', async () => {
	const accept = async (path: string, name: string): Promise<unknown> => {
		const group = (await import(`../generated/${path}/index.js`)) as Record<string, Operation>;
		return group[name]?.accept;
	};
	assert.equal(await accept('r2/objects', 'get'), '*/*');
	assert.equal(await accept('workers/legacy/scripts', 'get'), '*/*');
	assert.equal(await accept('security-insights/partners/shadow-hosts', 'list'), undefined);
	assert.equal(await accept('zones', 'list'), undefined);
});

test('an R2 key keeps its slashes, and a key that climbs out of its route never leaves', async () => {
	const objects = (await import('../generated/r2/objects/index.js')) as unknown as Record<string, Operation<Record<string, unknown>, unknown>>;
	for (const name of ['get', 'put', 'delete']) {
		assert.deepEqual(objects[name]?.slashes, ['object_key'], name);
	}
	const { cf, urls } = client(() => new Response(new Uint8Array([1])));
	const scope = { account_id: 'a', bucket_name: 'b' };
	await cf.send(objects['get']!, { ...scope, object_key: 'dir/my file.txt' });
	assert.equal(new URL(urls[0]!).pathname, '/client/v4/accounts/a/r2/buckets/b/objects/dir/my%20file.txt');
	await assert.rejects(cf.send(objects['delete']!, { ...scope, object_key: '../../../../workers/scripts/prod' }), TypeError);
	assert.equal(urls.length, 1);
});

test('a file path in an Artifacts repository keeps its slashes, and its ref does not', async () => {
	const { get } = (await import('../generated/artifacts/namespaces/repos/raw/index.js')) as unknown as { get: Operation };
	assert.deepEqual(get.slashes, ['path']);
});

test('intel.dns.list sends its date range as the parameters the API reads', async () => {
	const { list } = (await import('../generated/intel/dns/index.js')) as unknown as { list: Operation<Record<string, unknown>, unknown> };
	const { cf, urls } = client(() => Response.json({ success: true, errors: [], result: {} }));
	await cf.send(list, { account_id: 'a', start_end_params: { start: '2026-01-01', end: '2026-02-01' } });
	assert.equal(new URL(urls[0]!).search, '?start=2026-01-01&end=2026-02-01');
});

test('a watermark file goes up as a form, though the operation mainly takes JSON', async () => {
	const { create } = (await import('../generated/stream/watermarks/index.js')) as unknown as { create: Operation<Record<string, unknown>, unknown> };
	assert.equal(create.body, 'json');
	const bodies: unknown[] = [];
	const cf = createClient({
		token: 't',
		fetch: (async (_: string, init: RequestInit) => {
			bodies.push(init.body);
			return Response.json({ success: true, errors: [], result: {} });
		}) as typeof fetch,
	});
	const form = new FormData();
	form.append('file', new Blob(['png']), 'mark.png');
	await cf.send(create, { account_id: 'a', body: form });
	await cf.send(create, { account_id: 'a', body: { url: 'https://example.com/mark.png' } });
	assert.equal(bodies[0], form);
	assert.equal(bodies[1], '{"url":"https://example.com/mark.png"}');
});

test('ai.models.list in its other format is a result, and paginate says it is not a page', async () => {
	const { list } = (await import('../generated/ai/models/index.js')) as unknown as { list: PagedOperation<Record<string, unknown>, unknown, unknown> };
	// As the live API answers with format=openrouter, 2026-11-07.
	const bare = { data: [{ id: 'm1' }] };
	const { cf } = client(() => Response.json(bare));
	const request = { account_id: 'a', format: 'openrouter' };
	assert.deepEqual(await cf.send(list, request), bare);
	await assert.rejects(
		(async () => {
			for await (const _ of cf.paginate(list, request)) {
				// Nothing to read.
			}
		})(),
		{ name: 'TypeError', message: /isn't a page/ },
	);
	const wrapped = client(() => Response.json({ success: true, errors: [], result: [{ id: 'm2' }], result_info: { page: 1, total_pages: 1 } }));
	const items: unknown[] = [];
	for await (const item of wrapped.cf.paginate(list, { account_id: 'a' })) {
		items.push(item);
	}
	assert.deepEqual(items, [{ id: 'm2' }]);
});

test('a real operation paginates end to end, reproducing #2805 against its shape', async () => {
	const { list } = (await import('../generated/workers/deployments/index.js')) as unknown as {
		list: PagedOperation<Record<string, unknown>, unknown, { id: string }>;
	};
	const urls: string[] = [];
	const client = createClient({
		token: 't',
		fetch: (async (input: string) => {
			urls.push(input);
			const page = Number(new URL(input).searchParams.get('page') ?? 1);
			return new Response(
				JSON.stringify({
					success: true,
					errors: [],
					messages: [],
					result: { deployments: [{ id: `d${page}` }] },
					result_info: { page, per_page: 1, count: 1, total_count: 2, total_pages: 2 },
				}),
			);
		}) as typeof fetch,
	});
	const ids: string[] = [];
	for await (const deployment of client.paginate(list, { account_id: 'acc', script_name: 'w/x', per_page: 1 })) {
		ids.push(deployment.id);
	}
	assert.deepEqual(ids, ['d1', 'd2']);
	assert.equal(urls.length, 2);
	assert.equal(
		urls[0],
		'https://api.cloudflare.com/client/v4/accounts/acc/workers/scripts/w%2Fx/deployments?per_page=1',
	);
});
