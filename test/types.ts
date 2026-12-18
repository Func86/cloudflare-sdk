/**
 * Compile-time checks, run by `npm run check:type`. Each `@ts-expect-error` is a
 * mistake the types must reject: tsc fails if one of them stops being an error.
 */
import { createClient, missingScopes, type AccountOrZone, type ApiError, type Client, type Operation } from '@libreflare/cloudflare-sdk';
import { createMockClient, withResultInfo } from '@libreflare/cloudflare-sdk/testing';
import { get as getEntitlements } from '@libreflare/cloudflare-sdk/accounts/entitlements';
import { list as listModels } from '@libreflare/cloudflare-sdk/ai/models';
import type { ListRequest as AccountModelsRequest } from '@libreflare/cloudflare-sdk/ai-gateway/models';
import type { ListRequest as CatalogModelsRequest } from '@libreflare/cloudflare-sdk/ai-gateway/catalog/models';
import { create as createWatermark } from '@libreflare/cloudflare-sdk/stream/watermarks';
import { replace as replaceWebhook } from '@libreflare/cloudflare-sdk/stream/webhooks';
import type { CreateResult as ScriptResult, ExecuteResult as SessionScriptResult } from '@libreflare/cloudflare-sdk/browser-run/script';
import { get as getRawFile } from '@libreflare/cloudflare-sdk/artifacts/namespaces/repos/raw';
import { replace as replaceBrowserWatermark } from '@libreflare/cloudflare-sdk/browser/watermarks';
import { replace as replaceLegacyWatermark } from '@libreflare/cloudflare-sdk/browser/watermarks/legacy';
import { get as getBatchRecord } from '@libreflare/cloudflare-sdk/browser-run/batch/records';
import { get as getCrawlRecord } from '@libreflare/cloudflare-sdk/browser-run/crawl/records';
import * as customExcludes from '@libreflare/cloudflare-sdk/zero-trust/devices/profiles/custom/excludes';
import type * as customFallbackDomains from '@libreflare/cloudflare-sdk/zero-trust/devices/profiles/custom/fallback-domains';
import type * as customIncludes from '@libreflare/cloudflare-sdk/zero-trust/devices/profiles/custom/includes';
import type * as defaultExcludes from '@libreflare/cloudflare-sdk/zero-trust/devices/profiles/default/excludes';
import type * as defaultFallbackDomains from '@libreflare/cloudflare-sdk/zero-trust/devices/profiles/default/fallback-domains';
import type * as defaultIncludes from '@libreflare/cloudflare-sdk/zero-trust/devices/profiles/default/includes';
import type { UploadRequest as PartRequest } from '@libreflare/cloudflare-sdk/cloudforce-one/requests/assets/multipart';
import type { ExportRequest } from '@libreflare/cloudflare-sdk/durable-objects/namespaces';
import { create as createQueue } from '@libreflare/cloudflare-sdk/queues';
import type { CreateRequest as ProviderRequest, UpdateRequest as ProviderUpdateRequest } from '@libreflare/cloudflare-sdk/ai-gateway/gateways/providers';
import { screenshot } from '@libreflare/cloudflare-sdk/browser-run/quick-action';
import type { CrawlJsonValue } from '@libreflare/cloudflare-sdk/types/brapi';
import { recommendations } from '@libreflare/cloudflare-sdk/d1/insights';
import type { InsightsRecommendation } from '@libreflare/cloudflare-sdk/types/d1';
import { create as createImage, list as listImages } from '@libreflare/cloudflare-sdk/images';
import { get as getQueueMetrics } from '@libreflare/cloudflare-sdk/queues/metrics';
import { create as createScan } from '@libreflare/cloudflare-sdk/url-scanner/scans';
import { list as listListItems } from '@libreflare/cloudflare-sdk/rules/lists/items';
import type { Item as ListItem } from '@libreflare/cloudflare-sdk/types/lists';
import { put as putKey } from '@libreflare/cloudflare-sdk/kv/keys';
import { put as putObject } from '@libreflare/cloudflare-sdk/r2/objects';
import { create as createRuleset, get as getRuleset, type CreateResult as CreatedRuleset } from '@libreflare/cloudflare-sdk/rulesets';
import { list as listShadowHosts } from '@libreflare/cloudflare-sdk/security-insights/partners/shadow-hosts';
import { update as updateWorker } from '@libreflare/cloudflare-sdk/workers/legacy/scripts';
import * as buildTriggers from '@libreflare/cloudflare-sdk/builds/triggers';
import * as serviceTokens from '@libreflare/cloudflare-sdk/zero-trust/access/service-tokens';
import * as workers from '@libreflare/cloudflare-sdk/workers';
import * as deployments from '@libreflare/cloudflare-sdk/workers/deployments';
import { list as listAccounts } from '@libreflare/cloudflare-sdk/accounts';
import { get as getUser } from '@libreflare/cloudflare-sdk/user';
import type { PolicyWithId } from '@libreflare/cloudflare-sdk/types/client-side-security';
import type { DnsRecordBatchDelete } from '@libreflare/cloudflare-sdk/types/dns-records';
import type {
	HyperdriveConfigResponse,
	HyperdriveConfigInput,
	HyperdriveOriginFull,
	OverAccessOrigin,
} from '@libreflare/cloudflare-sdk/types/hyperdrive';
import type { GetResult as ZarazConfigs } from '@libreflare/cloudflare-sdk/zaraz/history/configs';
import type { Operation as ApiShieldOperation } from '@libreflare/cloudflare-sdk/types/api-shield';
import type { Project } from '@libreflare/cloudflare-sdk/types/pages';
import type {
	BindingKindFederatedCredentialGcp,
	Deployment,
	DeploymentInput,
	VersionInput,
	VersionPatchInput,
} from '@libreflare/cloudflare-sdk/types/workers';
import type { TempAccessCredsRequest } from '@libreflare/cloudflare-sdk/types/r2';
import type { SplitTunnel, SplitTunnelIncludeRequest, SplitTunnelRequest } from '@libreflare/cloudflare-sdk/types/teams-devices';
import type { CreateBuildRequest } from '@libreflare/cloudflare-sdk/types/builds';
import type { EmailBuilder } from '@libreflare/cloudflare-sdk/types/email-sending';
import type { AppConfigAddSingleRequest } from '@libreflare/cloudflare-sdk/types/magic';
import type { StorageConfig } from '@libreflare/cloudflare-sdk/types/realtimekit';
import type { DomainTransferCheckResult, PricingTransfer } from '@libreflare/cloudflare-sdk/types/registrar';
import type { ProfileRequest } from '@libreflare/cloudflare-sdk/workers/versions';
import type { ProfileRequest as PreviewProfileRequest } from '@libreflare/cloudflare-sdk/workers/previews/deployments';
import type { ListRequest as DnsRecordsRequest } from '@libreflare/cloudflare-sdk/dns/records';
import type {
	DeleteRequest as DeleteTagsRequest,
	GetRequest as GetTagsRequest,
	UpdateRequest as UpdateTagsRequest,
} from '@libreflare/cloudflare-sdk/tags/resources';
import type { BulkCreateRequest as TargetsRequest, CreateRequest as TargetRequest, UpdateRequest as TargetUpdate } from '@libreflare/cloudflare-sdk/zero-trust/access/targets';
import type { ListRequest as SuggestionsRequest } from '@libreflare/cloudflare-sdk/tags/suggestions';
import type { AccountResourceType } from '@libreflare/cloudflare-sdk/types/resource-tagging';
import { list as listAnnotations, type ListRequest as AnnotationsRequest } from '@libreflare/cloudflare-sdk/radar/annotations';
import type { ListRequest as CvesRequest } from '@libreflare/cloudflare-sdk/radar/cves';
import type { GetRequest as EpssRequest } from '@libreflare/cloudflare-sdk/radar/cves/epss';
import type { ListRequest as ApplicationsRequest } from '@libreflare/cloudflare-sdk/accounts/applications';
import type { ListRequest as CustomHostnamesRequest } from '@libreflare/cloudflare-sdk/custom-hostnames';
import type { ListRequest as ScimUsersRequest } from '@libreflare/cloudflare-sdk/zero-trust/identity-providers/scim/users';
import type { ListRequest as InstancesRequest } from '@libreflare/cloudflare-sdk/workflows/instances';
import * as logpushJobs from '@libreflare/cloudflare-sdk/logpush/jobs';
import { get as getLatestBuilds } from '@libreflare/cloudflare-sdk/builds/latest';
import { get as getBuilds } from '@libreflare/cloudflare-sdk/builds/versions';
import type { LogpushJob } from '@libreflare/cloudflare-sdk/types/logpush';
import type { RequestRule, RequestRuleInput, ResponseHeader, ResponseRule } from '@libreflare/cloudflare-sdk/types/rulesets';
import * as rules from '@libreflare/cloudflare-sdk/rulesets/rules';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
function assertType<_T extends true>(): void {}

const cf = createClient({ token: 't', headers: { 'api-version': '2026-11-07' } });
const scope = { account_id: 'a', script_name: 's' };
// Operations of any request, and a login's scopes as a list, or a set.
missingScopes({ account: [deployments.list, createImage], zone: [createRuleset] }, new Set(['zone.read']));
// @ts-expect-error Whether they're called on an account or a zone has to be said, as the scopes can differ.
missingScopes([createRuleset], ['zone.read']);
// @ts-expect-error A grant's text would be read letter by letter, so split it first.
missingScopes({ account: [deployments.list] }, 'zone.read logs.write');

export async function checks(): Promise<void> {
	// #2805: the list's result is what the API sends, and its items are deployments.
	const result = await cf.send(deployments.list, scope);
	const first: Deployment | undefined = result.deployments[0];
	void first;
	for await (const deployment of cf.paginate(deployments.list, scope)) {
		assertType<Equal<typeof deployment, Deployment>>();
	}
	// An override names an array further down than the result's own.
	for await (const recommendation of cf.paginate(recommendations, { account_id: 'a' })) {
		assertType<Equal<typeof recommendation, InsightsRecommendation>>();
	}
	const page = await cf.page(deployments.list, { ...scope, per_page: 1 });
	assertType<Equal<(typeof page.items)[number], Deployment>>();
	void page.resultInfo?.total_pages;

	// @ts-expect-error The items are `deployments`, not `items`.
	void result.items;

	// A nested group is reached from its parent, and it is the same operation.
	assertType<Equal<typeof workers.deployments.list, typeof deployments.list>>();

	// @ts-expect-error A required path parameter is missing.
	await cf.send(deployments.list, { account_id: 'a' });
	// @ts-expect-error The request as a whole is required.
	await cf.send(deployments.list);
	// @ts-expect-error A parameter the operation doesn't have.
	await cf.send(deployments.list, { account_id: 'a', script_name: 's', per_pages: 1 });
	// @ts-expect-error A parameter of the wrong type.
	await cf.send(deployments.list, { ...scope, per_page: '1' });
	// @ts-expect-error An operation that isn't paginated can't be paginated.
	cf.paginate(deployments.get, { ...scope, deployment_id: 'd' });

	// A request with nothing required can be left out, and a reserved word is still a name.
	await cf.send(listAccounts);
	await cf.send(getUser);
	await cf.send(deployments.delete, { ...scope, deployment_id: 'd' });

	// A declared Content-Type is a field of the request, as for an R2 object.
	const object = { account_id: 'a', bucket_name: 'b', object_key: 'index.html' };
	await cf.send(putObject, { ...object, 'Content-Type': 'text/html', body: new Blob(['<p>']) });

	// Fields only the server sets can't be required of a request.
	const input: DeploymentInput = {
		strategy: 'percentage',
		versions: [{ percentage: 100, version_id: 'v' }],
	};
	await cf.send(deployments.create, { ...scope, body: input });
	// @ts-expect-error A read deployment has the server's fields.
	const read: Deployment = input;
	void read;
	// A value read from the API can be sent back as it is.
	const back: DeploymentInput = result.deployments[0]!;
	void back;

	// Libreflare widens the official SDK's type by hand to send service token tags.
	await cf.send(serviceTokens.create, { account_id: 'a', body: { name: 'n', tags: { team: 'x' } } });

	// An operation for an account or a zone takes one of their IDs, and the scope of an account operation fits.
	await cf.send(serviceTokens.list, { zone_id: 'z' });
	await cf.send(serviceTokens.list, scope);
	const either = Math.random() > 0.5 ? { zone_id: 'z' } : { account_id: 'a' };
	await cf.send(serviceTokens.list, either);
	for await (const token of cf.paginate(serviceTokens.list, { zone_id: 'z' })) {
		void token.client_id;
	}
	// @ts-expect-error It needs an account or a zone.
	await cf.send(serviceTokens.create, { body: { name: 'n' } });
	// @ts-expect-error Even when it asks for nothing else.
	await cf.send(getEntitlements);
	// @ts-expect-error Not both.
	await cf.send(serviceTokens.list, { account_id: 'a', zone_id: 'z' });
	// @ts-expect-error The selector the route is written with isn't a field.
	await cf.send(serviceTokens.list, { zone_id: 'z', account_or_zone: 'zones' });
	// A helper's scope typed as `AccountOrZone` keeps the rule, unlike one made with `Omit`.
	const zone = (zone_id: string): AccountOrZone => ({ zone_id });
	await cf.send(serviceTokens.list, { ...zone('z'), name: 'n' });
	// @ts-expect-error Not both.
	const bothScopes: AccountOrZone = { account_id: 'a', zone_id: 'z' };
	void bothScopes;

	// Libreflare calls this with a hand-written envelope and result type.
	const triggers = await cf.send(buildTriggers.list, { account_id: 'a', external_script_id: 's' });
	void triggers;

	// A file can go in a multipart body as an object, whether the spec's field is inline or in a model.
	const file = new File(['x'], 'x.js');
	await cf.send(createImage, { account_id: 'a', body: { file } });
	await cf.send(updateWorker, { account_id: 'a', script_name: 's', body: { files: [file], metadata: {} } });
	const key = { account_id: 'a', namespace_id: 'n', key_name: 'k' };
	await cf.send(putKey, { ...key, body: { value: file } });
	await cf.send(putKey, { ...key, body: { value: 'text' } });
	// @ts-expect-error A number is neither a file nor text.
	await cf.send(createImage, { account_id: 'a', body: { file: 1 } });

	// An operation that can answer in several formats has to be narrowed.
	const shot = await cf.send(screenshot, { account_id: 'a', body: { url: 'https://example.com' } });
	// @ts-expect-error It may not be bytes.
	void shot.byteLength;
	if (shot instanceof Uint8Array) {
		void shot.byteLength;
	}
	// A spec patch gives a crawl record's JSON the types it's parsed to, beside its text and binary formats.
	const record = await cf.send(getCrawlRecord, { account_id: 'a', job_id: 'j', record_id: 1, format: 'json' });
	assertType<Equal<typeof record, { [key: string]: CrawlJsonValue } | CrawlJsonValue[] | Uint8Array | string>>();
	const batched = await cf.send(getBatchRecord, { account_id: 'a', job_id: 'j', record_id: 0, format: 'json' });
	assertType<Equal<typeof batched, typeof record>>();
	const raw = await cf.send(getRawFile, { account_id: 'a', namespace: 'n', name: 'r', ref: 'main', path: 'dir/file' });
	assertType<Equal<typeof raw, Uint8Array>>();
	// Its items are still those of its JSON, although it can also answer in CSV.
	for await (const host of cf.paginate(listShadowHosts, { zone_id: 'z', partner: 'riskrecon' })) {
		assertType<Equal<[typeof host] extends [never] ? true : false, false>>();
	}

	// A spec patch lets a device profile's list be `null`, as the API sends an empty one. Its items are still the array's.
	const excluded = await cf.send(customExcludes.get, { account_id: 'a', policy_id: 'p' });
	assertType<Equal<typeof excluded, SplitTunnel[] | null>>();
	for await (const entry of cf.paginate(customExcludes.get, { account_id: 'a', policy_id: 'p' })) {
		assertType<Equal<typeof entry, SplitTunnel>>();
	}

	// A form beside JSON is a FormData, and an operation with no form doesn't take one.
	await cf.send(createWatermark, { account_id: 'a', body: new FormData() });
	await cf.send(createWatermark, { account_id: 'a', body: { url: 'https://example.com/mark.png' } });
	// @ts-expect-error This operation only takes JSON.
	await cf.send(deployments.create, { ...scope, body: new FormData() });

	// A spec patch declares the webhook URL under the name SDKs send.
	await cf.send(replaceWebhook, { account_id: 'a', body: { notificationUrl: 'https://example.com/hook' } });
	// @ts-expect-error The spec hides `notification_url` from SDKs, so it's an unknown field even beside `notificationUrl`.
	await cf.send(replaceWebhook, { account_id: 'a', body: { notificationUrl: 'https://example.com/hook', notification_url: 'https://example.com/hook' } });

	// A bare branch of a union is part of the result, and doesn't change the items.
	const models = await cf.send(listModels, { account_id: 'a' });
	// @ts-expect-error It may be the bare `{ data }`, which isn't an array.
	void models.length;
	void (Array.isArray(models) ? models.length : models.data);
	for await (const model of cf.paginate(listModels, { account_id: 'a' })) {
		assertType<Equal<[typeof model] extends [never] ? true : false, false>>();
		void model.name;
	}

	// A result declared in several branches keeps each: the base's token, and the images.
	const images = await cf.send(listImages, { account_id: 'a', 'meta.status[eq]': 'active', 'meta.priority[gte:number]': '1' });
	void images.continuation_token;
	void images.images;
	// @ts-expect-error A metadata filter needs an operator.
	await cf.send(listImages, { account_id: 'a', 'meta.status': 'active' });
	// A concrete list isn't replaced by the base's generic one.
	for await (const item of cf.paginate(listListItems, { account_id: 'a', list_id: 'l' })) {
		assertType<Equal<typeof item, ListItem>>();
	}

	// Server-sent events are a stream, read as they arrive.
	const metrics = await cf.send(getQueueMetrics, { account_id: 'a', queue_id: 'q' });
	// @ts-expect-error It may be the stream.
	void metrics.backlog_count;
	if (metrics instanceof ReadableStream) {
		void metrics.getReader();
	} else {
		void metrics.backlog_count;
	}

	// A `result` beside other data is part of the response, which isn't unwrapped.
	const scan = await cf.send(createScan, { account_id: 'a', body: { url: 'https://example.com' } });
	assertType<Equal<typeof scan.uuid, string>>();
	assertType<Equal<typeof scan.result, string>>();

	// A declared 204 has no content.
	const entitlements = await cf.send(getEntitlements, { account_id: 'a' });
	// @ts-expect-error It may be undefined.
	void entitlements.length;
	void entitlements?.length;
}

// Forge drops what these rely on, so generator/prepare.ts moves it to where Forge reads it.

// A `required` beside an `allOf`, naming a property of the referenced model.
// @ts-expect-error `action` is required by the composed schema.
export const policyAction: Pick<PolicyWithId, 'action'> = {};
// @ts-expect-error `id` is required, although only a branch of the `allOf` declares it.
export const batchDelete: DnsRecordBatchDelete = {};
// The same, in a request body shared under `components.requestBodies`.
export async function rulesetCreate(): Promise<void> {
	// @ts-expect-error `name`, `kind` and `phase` are required.
	await cf.send(createRuleset, { zone_id: 'z', body: {} });
}

// A body with a required field is required, though the spec doesn't say so.
export async function requiredBodies(): Promise<void> {
	await cf.send(createQueue, { account_id: 'a', body: { queue_name: 'q' } });
	// @ts-expect-error A queue needs its name.
	await cf.send(createQueue, { account_id: 'a' });
	const watermark = { account_id: 'a', watermarkId: 'w', body: { metadata: { name: 'n', opacity: 10, rotation: 0 } } };
	await cf.send(replaceBrowserWatermark, { ...watermark, 'If-Match': 'etag' });
	// @ts-expect-error A spec patch requires the header the API asks for.
	await cf.send(replaceBrowserWatermark, watermark);
	// @ts-expect-error At the deprecated route too.
	await cf.send(replaceLegacyWatermark, watermark);
}

// A `nullable` in one `allOf` branch: a Pages project with no deployment has none.
assertType<Equal<null extends Project['latest_deployment'] ? true : false, true>>();
// The same in a map's values.
assertType<Equal<null extends ZarazConfigs[string] ? true : false, true>>();
// Except where a spec patch says the branch's `nullable` isn't about the whole.
assertType<Equal<null extends ApiShieldOperation ? true : false, false>>();

// Spec patches let a Browser Run script's result hold nested arrays, or be server-sent events from its `Response`.
assertType<Equal<number[][] extends ScriptResult & SessionScriptResult ? true : false, true>>();
assertType<Equal<ReadableStream<Uint8Array> extends ScriptResult & SessionScriptResult ? true : false, true>>();

// A method named with a reserved word is exported only under its name, as in index.js.
// @ts-expect-error The local `delete_` isn't exported.
export type LocalAlias = (typeof deployments)['delete_'];

// A field that is `readOnly` only through the schema it refers to.
// @ts-expect-error The API always sends `id`.
export const readConfig: Pick<HyperdriveConfigResponse, 'id'> = {};
export const writeConfig: Pick<HyperdriveConfigInput, 'id'> = {};

// A `writeOnly` field isn't promised in what the API sends.
export const origin: Pick<OverAccessOrigin, 'access_client_secret'> = {};
// Through an `allOf` of a schema whose own `allOf` declares the fields and a `required` beside it requires them:
// the full origin requires the database, but not its write-only password.
export const publicOrigin: HyperdriveOriginFull = { scheme: 'postgres', database: 'db', user: 'u', host: 'db.example.com', port: 5432 };
// @ts-expect-error `database` is required, though the full origin's own schema doesn't declare it.
export const noDatabase: HyperdriveOriginFull = { scheme: 'postgres', user: 'u', host: 'db.example.com', port: 5432 };

export function isForbidden(error: ApiError): boolean {
	return error.status === 403 && error.errors.some((entry) => entry.code === 10000);
}

// A validation error points at the field it's about, such as `/rules/0/action`.
export function pointerOf(error: ApiError): string | undefined {
	return error.errors[0]?.source?.pointer;
}

// An entry's message is only text the server sent, so it may have none.
export function messageOf(error: ApiError): string {
	const first = error.errors[0];
	// @ts-expect-error An entry such as `{ code, detail }` has no message.
	const said: string = first === undefined ? '' : first.message;
	return said;
}

export async function logpushAndBuilds(): Promise<void> {
	// A listed job isn't null, though a single job's result can be, and it has the filter the API sends.
	const jobs = await cf.send(logpushJobs.list, { zone_id: 'z' });
	assertType<Equal<typeof jobs, LogpushJob[]>>();
	// A numeric path parameter takes the number the API sends as the job's ID, or its text.
	const job = await cf.send(logpushJobs.get, { zone_id: 'z', job_id: jobs[0]?.id ?? 1 });
	void job?.filter;
	await cf.send(logpushJobs.get, { zone_id: 'z', job_id: '1' });
	// @ts-expect-error Neither a number nor text.
	await cf.send(logpushJobs.get, { zone_id: 'z', job_id: true });
	// Version IDs and script tags are lists, sent joined with commas.
	await cf.send(getBuilds, { account_id: 'a', version_ids: ['v1', 'v2'] });
	// @ts-expect-error Not joined by hand.
	await cf.send(getBuilds, { account_id: 'a', version_ids: 'v1,v2' });
	await cf.send(getLatestBuilds, { account_id: 'a', external_script_ids: ['s1', 's2'] });
	// @ts-expect-error Not joined by hand.
	await cf.send(getLatestBuilds, { account_id: 'a', external_script_ids: 's1,s2' });
}

// A ruleset rule names its action, which tells the variants apart.
assertType<Equal<undefined extends RequestRule['action'] ? true : false, false>>();
// @ts-expect-error A rule needs an action.
export const ruleWithoutAction: RequestRuleInput = { expression: 'true' };
export function redirectTarget(rule: RequestRule): string | undefined {
	return rule.action === 'redirect' ? rule.action_parameters?.from_value?.target_url?.value : undefined;
}
// A rule can be moved by its position alone, though otherwise an update is the whole rule.
export async function moveRule(): Promise<void> {
	const scope = { zone_id: 'z', ruleset_id: 'r' };
	await cf.send(rules.update, { ...scope, rule_id: 'x', body: { position: { index: 1 } } });
	await cf.send(rules.update, { ...scope, rule_id: 'x', body: { action: 'block', expression: 'true', position: { before: 'y' } } });
	// @ts-expect-error Not another field alone.
	await cf.send(rules.update, { ...scope, rule_id: 'x', body: { enabled: false } });
	// A position beside any field of a rule makes it a whole rule, whether the body is written in
	// the call or built before it.
	// @ts-expect-error A whole rule needs its action.
	await cf.send(rules.update, { ...scope, rule_id: 'x', body: { enabled: false, position: { index: 1 } } });
	const invalid = { action: 'invalid', position: { index: 1 } };
	// @ts-expect-error Not an action, and not a move only.
	await cf.send(rules.update, { ...scope, rule_id: 'x', body: invalid });
	const disabled = { enabled: false, position: { index: 1 } };
	// @ts-expect-error A whole rule needs its action.
	await cf.send(rules.update, { ...scope, rule_id: 'x', body: disabled });
	const moved = { action: 'block' as const, expression: 'true', enabled: false, position: { index: 1 } };
	await cf.send(rules.update, { ...scope, rule_id: 'x', body: moved });
	// @ts-expect-error A new rule needs its action.
	await cf.send(rules.create, { ...scope, body: { position: { index: 1 } } });
}

// A rule's action_parameters are its action's: the API refuses any other key, and an action that
// takes none, such as log, takes none.
// @ts-expect-error A block takes no redirect.
export const blockWithRedirect: RequestRuleInput = { action: 'block', expression: 'true', action_parameters: { from_value: {} } };
// @ts-expect-error A log takes no parameters.
export const logWithParameters: RequestRuleInput = { action: 'log', expression: 'true', action_parameters: { x: 1 } };
export const skipCurrent: RequestRuleInput = { action: 'skip', expression: 'true', action_parameters: { ruleset: 'current' } };
// Any rule's parameters can be read, as a rule whose action takes none has none.
export function parametersOf(rule: ResponseRule): unknown {
	return rule.action_parameters;
}
// One action's rule is picked from the union, with its own parameters.
type RewriteRule = Extract<ResponseRule, { action: 'rewrite' }>;
assertType<Equal<[RewriteRule] extends [never] ? true : false, false>>();
export function headersOf(rule: RewriteRule): unknown {
	return rule.action_parameters?.headers;
}
// @ts-expect-error A block rule isn't a rewrite.
export const notRewrite: RewriteRule = { id: 'i', ref: 'r', enabled: true, expression: 'true', action: 'block' };

// An empty ruleset leaves out its rules, and always has its version.
export async function ruleCount(ruleset_id: string): Promise<number> {
	const ruleset = await cf.send(getRuleset, { zone_id: 'z', ruleset_id });
	// @ts-expect-error `rules` may be absent.
	void ruleset.rules.length;
	void ruleset.version.length;
	return (ruleset.rules ?? []).length;
}

// A ruleset write returns what it changed, and a dry run, which only validates, returns null.
export async function dryRun(flag: boolean): Promise<void> {
	const body = { name: 'n', kind: 'zone' as const, phase: 'http_request_firewall_custom' as const };
	const created = await cf.send(createRuleset, { zone_id: 'z', body });
	assertType<Equal<typeof created, NonNullable<CreatedRuleset>>>();
	const kept = await cf.send(createRuleset, { zone_id: 'z', dry_run: false, body });
	assertType<Equal<typeof kept, NonNullable<CreatedRuleset>>>();
	const validated = await cf.send(createRuleset, { zone_id: 'z', dry_run: true, body });
	assertType<Equal<typeof validated, null>>();
	const either = await cf.send(createRuleset, { zone_id: 'z', dry_run: flag, body });
	assertType<Equal<typeof either, CreatedRuleset | null>>();
	// An optional true may be left out, which makes the change.
	const optional = await cf.send(createRuleset, { zone_id: 'z', body, ...(flag ? { dry_run: true as const } : {}) });
	assertType<Equal<typeof optional, CreatedRuleset>>();
	assertType<Equal<null extends typeof optional ? true : false, true>>();
	const deleted = await cf.send(rules.delete, { zone_id: 'z', ruleset_id: 'r', rule_id: 'x', dry_run: true });
	assertType<Equal<typeof deleted, null>>();
	// The result type keeps the dry run's null, so it holds where the operation is any operation.
	assertType<Equal<null extends CreatedRuleset ? true : false, true>>();
	const send = <Req, Res>(operation: Operation<Req, Res>, request: Req): Promise<Res> => cf.send(operation, request);
	const wrapped = await send(createRuleset, { zone_id: 'z', dry_run: true, body });
	assertType<Equal<typeof wrapped, CreatedRuleset>>();
	// The request is checked as before.
	// @ts-expect-error A misspelled parameter.
	await cf.send(createRuleset, { zone_id: 'z', dryrun: true, body });
	// @ts-expect-error Not a ruleset.
	await cf.send(createRuleset, { zone_id: 'z', dry_run: true, body: {} });
	// @ts-expect-error A whole rule needs its action, in a dry run too.
	await cf.send(rules.update, { zone_id: 'z', ruleset_id: 'r', rule_id: 'x', dry_run: true, body: { enabled: false, position: { index: 1 } } });
}

// A header of a block's response has a value or an expression, and the API refuses neither or both.
export const headerValue: ResponseHeader = { name: 'X-Error-Id', value: 'blocked' };
export const headerExpression: ResponseHeader = { name: 'X-Error-Id', expression: 'cf.ray_id' };
// @ts-expect-error Neither.
export const headerWithoutSource: ResponseHeader = { name: 'X-Error-Id' };
// @ts-expect-error Both.
export const headerWithBoth: ResponseHeader = { name: 'X-Error-Id', value: 'blocked', expression: 'cf.ray_id' };

// An AI Gateway provider has an IAM role or a key, and the API refuses both.
const bedrock = { alias: 'a', default_config: false, provider_slug: 'aws-bedrock' as const };
const aws_role = { role_arn: 'arn:aws:iam::123456789012:role/r', sts_region: 'us-east-1' };
export const providerByRole: ProviderRequest['body'] = { ...bedrock, aws_role };
export const providerByKey: ProviderRequest['body'] = { ...bedrock, secret: 'k' };
// @ts-expect-error Both.
export const providerByBoth: ProviderRequest['body'] = { ...bedrock, aws_role, secret: 'k' };
export const rotatedKey: ProviderUpdateRequest['body'] = { secret: 'k' };
export const trackedRole: ProviderUpdateRequest['body'] = { aws_role: { identity_tracking: false } };
// @ts-expect-error Neither.
export const noUpdate: ProviderUpdateRequest['body'] = {};
// @ts-expect-error Both.
export const bothUpdates: ProviderUpdateRequest['body'] = { secret: 'k', aws_role: { identity_tracking: false } };
// @ts-expect-error No body.
export const bodilessUpdate: ProviderUpdateRequest = { account_id: 'a', gateway_id: 'g', id: 'i' };

// A device profile's lists are `null` only from the operations the API sends it from, as DEVICE_LISTS in generator/patches.ts says.
type Nulls<Results> = { [Name in keyof Results]: null extends Results[Name] ? true : false };
type ExcludeNulls = { get: true; update: true; delete: false };
type IncludeNulls = { get: true; update: true };
type FallbackNulls = { get: true; update: false; delete: false };
assertType<Equal<Nulls<{ get: defaultExcludes.GetResult; update: defaultExcludes.UpdateResult; delete: defaultExcludes.DeleteResult }>, ExcludeNulls>>();
assertType<Equal<Nulls<{ get: customExcludes.GetResult; update: customExcludes.UpdateResult; delete: customExcludes.DeleteResult }>, ExcludeNulls>>();
assertType<Equal<Nulls<{ get: defaultIncludes.GetResult; update: defaultIncludes.UpdateResult }>, IncludeNulls>>();
assertType<Equal<Nulls<{ get: customIncludes.GetResult; update: customIncludes.UpdateResult }>, IncludeNulls>>();
assertType<
	Equal<Nulls<{ get: defaultFallbackDomains.GetResult; update: defaultFallbackDomains.UpdateResult; delete: defaultFallbackDomains.DeleteResult }>, FallbackNulls>
>();
assertType<
	Equal<Nulls<{ get: customFallbackDomains.GetResult; update: customFallbackDomains.UpdateResult; delete: customFallbackDomains.DeleteResult }>, FallbackNulls>
>();

// An export takes an object's ID, or its name and jurisdiction, and is as of a bookmark or a time. The API refuses a name
// alone, and both a bookmark and a time, but ignores a name or jurisdiction beside an ID.
const namespace = { account_id: 'a', id: 'n' };
const durableObject = { ...namespace, durable_object_id: 'o' };
const bookmark = '00000000-00000004-00005143-f4a0663fea563db3615b6557e0ae150e';
export const exportNow: ExportRequest = durableObject;
export const exportAtBookmark: ExportRequest = { ...durableObject, bookmark };
export const exportAtTime: ExportRequest = { ...durableObject, timestamp: '2026-12-16T00:00:00Z' };
// @ts-expect-error Both.
export const exportAtBoth: ExportRequest = { ...durableObject, bookmark, timestamp: '2026-12-16T00:00:00Z' };
export const exportByName: ExportRequest = { ...namespace, durable_object_name: 'o', jurisdiction: 'none', bookmark };
export const exportByIdAndName: ExportRequest = { ...durableObject, durable_object_name: 'o' };
// @ts-expect-error A name without its jurisdiction.
export const exportByNameAlone: ExportRequest = { ...namespace, durable_object_name: 'o' };
// @ts-expect-error No object.
export const exportOfNothing: ExportRequest = namespace;

// @ts-expect-error A part needs its bytes.
export const emptyPart: PartRequest = { account_id: 'a', project_type: 'demo', request_id: 'r', part_number: 1, key: 'k', upload_id: 'u' };

// Temporary R2 credentials take a permission or a list of actions, and the API refuses neither or both.
const credentials = { bucket: 'b', parentAccessKeyId: 'k', ttlSeconds: 60 };
export const byPermission: TempAccessCredsRequest = { ...credentials, permission: 'object-read-only' };
export const byActions: TempAccessCredsRequest = { ...credentials, actions: ['GetObject'] };
// @ts-expect-error Neither.
export const noSelector: TempAccessCredsRequest = credentials;
// @ts-expect-error Both.
export const bothSelectors: TempAccessCredsRequest = { ...credentials, permission: 'object-read-only', actions: ['GetObject'] };

// A Split Tunnel entry takes an address or a host, and the API refuses neither or both.
export const excludedAddress: SplitTunnelRequest = { address: '10.0.0.0/8', description: null };
export const includedHost: SplitTunnelIncludeRequest = { host: 'example.com' };
// @ts-expect-error Neither.
export const noTarget: SplitTunnelRequest = { description: 'none' };
// @ts-expect-error Both.
export const bothTargets: SplitTunnelIncludeRequest = { address: '10.0.0.0/8', host: 'example.com' };

// What a branch of a `oneOf` or `anyOf` requires of the schema it's in is required.
export const byBranch: CreateBuildRequest = { branch: 'main' };
export const byCommit: CreateBuildRequest = { commit_hash: 'c' };
// @ts-expect-error A build needs a branch or a commit.
export const noSource: CreateBuildRequest = {};
export const cloudflareStorage: StorageConfig = { type: 'cloudflare', bucket: 'b', account_id: 'a' };
// @ts-expect-error Cloudflare storage needs its account.
export const noAccount: StorageConfig = { type: 'cloudflare', bucket: 'b' };
export const sftp: StorageConfig = { type: 'sftp', bucket: 'b', region: 'r', auth_method: 'KEY', username: 'u', host: 'h', port: 22 };
// @ts-expect-error SFTP storage needs its host.
export const noHost: StorageConfig = { type: 'sftp', bucket: 'b', region: 'r', auth_method: 'KEY', username: 'u', port: 22 };
const email = { from: 'a@example.com', subject: 's' };
export const toWithText: EmailBuilder = { ...email, to: 'b@example.com', text: 't' };
export const ccWithHtml: EmailBuilder = { ...email, cc: ['b@example.com'], html: 'h' };
export const allGiven: EmailBuilder = { ...email, to: 'b@example.com', bcc: 'c@example.com', text: 't', html: 'h' };
// @ts-expect-error An email needs a recipient.
export const noRecipient: EmailBuilder = { ...email, text: 't' };
// @ts-expect-error And text or HTML.
export const noContent: EmailBuilder = { ...email, to: 'b@example.com' };
export const breakout: AppConfigAddSingleRequest = { managed_app_id: 'm', breakout: true };
export const prioritized: AppConfigAddSingleRequest = { account_app_id: 'a', priority: 1 };
// @ts-expect-error A traffic decision needs a breakout or a priority.
export const noDecision: AppConfigAddSingleRequest = { managed_app_id: 'm' };
export function transferPrice(check: DomainTransferCheckResult): PricingTransfer | undefined {
	return check.transferable ? (check.pricing satisfies PricingTransfer) : undefined;
}

// Profiling a Durable Object takes both its IDs, and the API refuses either alone.
export const byWorker: ProfileRequest['body'] = { duration_ms: 1000 };
export const byActor: ProfileRequest['body'] = { duration_ms: 1000, actor_id: 'o', namespace_id: 'n' };
// @ts-expect-error An actor without its namespace.
export const actorOnly: ProfileRequest['body'] = { duration_ms: 1000, actor_id: 'o' };
// @ts-expect-error A namespace without an actor.
export const namespaceOnly: PreviewProfileRequest['body'] = { duration_ms: 1000, namespace_id: 'n' };

// A patch of a Worker's latest version removes one binding with null, which a new version can't send.
export const removeBinding: VersionPatchInput = { env: { OLD: null, NEW: { type: 'plain_text', text: 'x' } } };
// @ts-expect-error Only a patch removes a binding.
export const newWithout: VersionInput = { env: { OLD: null } };

// A Google Cloud credential needs a service account and scopes only to act as a user.
const gcp = { type: 'federated_credential', provider: 'gcp', name: 'GCP', workload_identity_provider: 'projects/1/…' } as const;
const acting = { service_account: 'sa@p.iam.gserviceaccount.com', scopes: ['https://www.googleapis.com/auth/drive'] };
export const gcpPool: BindingKindFederatedCredentialGcp = gcp;
export const gcpImpersonating: BindingKindFederatedCredentialGcp = { ...gcp, service_account: acting.service_account };
export const gcpActing: BindingKindFederatedCredentialGcp = { ...gcp, ...acting, subject: 'user@example.com' };
export const gcpCloudRun: BindingKindFederatedCredentialGcp = { ...gcp, service_account: acting.service_account, target_url: 'https://s.run.app' };
// @ts-expect-error A user to act as, without the scopes.
export const gcpNoScopes: BindingKindFederatedCredentialGcp = { ...gcp, service_account: acting.service_account, subject: 'user@example.com' };
const cloudRun = { service_account: acting.service_account, target_url: 'https://s.run.app' };
// @ts-expect-error A Cloud Run service's token is for no user.
export const gcpRunSubject: BindingKindFederatedCredentialGcp = { ...gcp, ...cloudRun, subject: 'user@example.com' };
// @ts-expect-error Nor for any scopes.
export const gcpRunScopes: BindingKindFederatedCredentialGcp = { ...gcp, ...cloudRun, scopes: acting.scopes };

// An Access target has an `ip`, unless it's one by hostname, which has none.
const targetIp = { ipv4: { ip_addr: '192.0.2.1' } };
export const ipTarget: TargetRequest['body'] = { hostname: 'srv', ip: targetIp };
export const typedIpTarget: TargetUpdate['body'] = { hostname: 'srv', target_type: 'ip', ip: targetIp };
export const targets: TargetsRequest['body'] = [{ hostname: 'srv', ip: targetIp }, { hostname: 'srv.example.com', target_type: 'hostname' }];
// @ts-expect-error The default type is an IP target, which needs its `ip`.
export const noIpTarget: TargetRequest['body'] = { hostname: 'srv' };
// @ts-expect-error A hostname target has none.
export const hostnameWithIp: TargetUpdate['body'] = { hostname: 'srv.example.com', target_type: 'hostname', ip: targetIp };
// @ts-expect-error In a bulk create too.
export const noIpTargets: TargetsRequest['body'] = [{ hostname: 'srv' }];

// Query parameters that exclude each other take one of them, or none.
const zone = { zone_id: 'z' };
export const byPage: DnsRecordsRequest = { ...zone, page: 2, per_page: 10 };
export const byCursor: DnsRecordsRequest = { ...zone, cursor: '', per_page: 10 };
export const back: DnsRecordsRequest = { ...zone, prev_cursor: 'p' };
export const noPaging: DnsRecordsRequest = zone;
// @ts-expect-error The API refuses a page number beside a cursor.
export const pageAndCursor: DnsRecordsRequest = { ...zone, page: 1, cursor: '' };
// @ts-expect-error Or both cursors.
export const bothCursors: DnsRecordsRequest = { ...zone, cursor: 'c', prev_cursor: 'p' };
export const byInstanceCursor: InstancesRequest = { account_id: 'a', workflow_name: 'w', cursor: 'c' };
// @ts-expect-error A cursor list's deprecated page number, beside its cursor.
export const instances: InstancesRequest = { account_id: 'a', workflow_name: 'w', page: 1, cursor: 'c' };
export const oneFilter: CustomHostnamesRequest = { ...zone, 'hostname.contain': 'app' };
export const oneHostname: CustomHostnamesRequest = { ...zone, hostname: 'a.example.com' };
export const oneId: CustomHostnamesRequest = { ...zone, id: 'x' };
// @ts-expect-error One hostname filter at most, and not beside an ID.
export const twoFilters: CustomHostnamesRequest = { ...zone, hostname: 'a.example.com', id: 'x' };
const idp = { account_id: 'a', identity_provider_id: 'i' };
export const byNameAndEmail: ScimUsersRequest = { ...idp, name: 'n', email: 'e' };
export const byId: ScimUsersRequest = { ...idp, cf_resource_id: ['x'] };
// @ts-expect-error An ID lookup takes no other filter.
export const idAndName: ScimUsersRequest = { ...idp, cf_resource_id: ['x'], name: 'n' };

// A model list takes the modality or its legacy name, on an account or not.
export const byModality: CatalogModelsRequest = { modality: 'text-generation', per_page: 10 };
// @ts-expect-error Not both.
export const modalityAndTask: CatalogModelsRequest = { modality: 'text-generation', task: 'Text Generation' };
// @ts-expect-error Nor on an account.
export const accountModalityAndTask: AccountModelsRequest = { account_id: 'a', modality: 'text-generation', task: 'Text Generation' };

// Suggestions of a tag's values need its key, which those of keys don't take.
export const keySuggestions: SuggestionsRequest = { account_id: 'a', kind: 'key', q: 'en' };
export const valueSuggestions: SuggestionsRequest = { account_id: 'a', kind: 'value', key: 'env', q: 'pr' };
// @ts-expect-error Values of no key.
export const valuesWithoutKey: SuggestionsRequest = { account_id: 'a', kind: 'value', q: 'pr' };
// @ts-expect-error Keys of a key.
export const keysWithKey: SuggestionsRequest = { account_id: 'a', kind: 'key', key: 'env', q: 'en' };

// Radar's dateStart and dateEnd go together, and not beside dateRange.
export const relative: AnnotationsRequest = { dateRange: '7d' };
export const absolute: AnnotationsRequest = { dateStart: '2026-11-01T00:00:00Z', dateEnd: '2026-11-08T00:00:00Z' };
// @ts-expect-error Not beside dateRange.
export const rangeAndStart: AnnotationsRequest = { dateRange: '7d', dateStart: '2026-11-01T00:00:00Z', dateEnd: '2026-11-08T00:00:00Z' };
// @ts-expect-error Not one without the other.
export const startOnly: AnnotationsRequest = { dateStart: '2026-11-01T00:00:00Z' };
// A request of only optional fields is still optional.
export const annotations = cf.send(listAnnotations);
// Radar's CVE routes take either date alone, but neither beside dateRange.
export const cvesSince: CvesRequest = { dateStart: '2025-01-01T00:00:00Z' };
export const cvesBetween: CvesRequest = { dateStart: '2025-01-01T00:00:00Z', dateEnd: '2025-02-01T00:00:00Z' };
// @ts-expect-error Not beside dateRange.
export const cvesRangeAndEnd: CvesRequest = { dateRange: '7d', dateEnd: '2026-12-01T00:00:00Z' };
export const epssUntil: EpssRequest = { cve_id: 'CVE-2021-44228', dateEnd: '2025-01-31' };
export const epssBetween: EpssRequest = { cve_id: 'CVE-2021-44228', dateStart: '2025-01-01', dateEnd: '2025-01-31' };
// @ts-expect-error Not beside dateRange.
export const epssRangeAndStart: EpssRequest = { cve_id: 'CVE-2021-44228', dateRange: '7d', dateStart: '2025-01-01' };

// An application filter can be repeated, which a list sends as repeated parameters.
export const oneApplicationFilter: ApplicationsRequest = { account_id: 'a', filter: 'name:Dropbox' };
export const applicationFilters: ApplicationsRequest = { account_id: 'a', filter: ['name:Dropbox', 'supported:CASB'] };

// A worker version's tags need its worker_id, which no other resource takes.
const account = { account_id: 'a' };
export const versionTags: GetTagsRequest = { ...account, resource_type: 'worker_version', resource_id: 'v', worker_id: 'w' };
export const workerTags: DeleteTagsRequest = { ...account, resource_type: 'worker', resource_id: 'w' };
// @ts-expect-error A worker version without its worker_id.
export const versionWithout: GetTagsRequest = { ...account, resource_type: 'worker_version', resource_id: 'v' };
// @ts-expect-error A worker with one.
export const workerWith: DeleteTagsRequest = { ...account, resource_type: 'worker', resource_id: 'w', worker_id: 'w' };
// A type of the account's is narrowed first, to send a worker_id with a worker version only.
export function accountTags(resource_type: AccountResourceType, worker_id: string): GetTagsRequest {
	return resource_type === 'worker_version'
		? { ...account, resource_type, resource_id: 'r', worker_id }
		: { ...account, resource_type, resource_id: 'r' };
}

// A scope typed as AccountOrZone is narrowed first, as the account and the zone take their own types.
export function scopedTags(scope: AccountOrZone, resource_id: string): GetTagsRequest {
	return scope.zone_id === undefined
		? { ...scope, resource_type: 'worker', resource_id }
		: { ...scope, resource_type: 'zone', resource_id };
}
// @ts-expect-error A scope that can be the zone, with an account's type.
export const unnarrowed = (scope: AccountOrZone): GetTagsRequest => ({ ...scope, resource_type: 'worker', resource_id: 'r' });

// A zone's resources are tagged with its zone_id, and each route refuses the other's types.
export const recordTags: GetTagsRequest = { ...zone, resource_type: 'dns_record', resource_id: 'r' };
// @ts-expect-error An account's type on the zone.
export const workerOnZone: GetTagsRequest = { ...zone, resource_type: 'worker', resource_id: 'w' };
// @ts-expect-error A zone's type on the account.
export const recordOnAccount: GetTagsRequest = { ...account, resource_type: 'dns_record', resource_id: 'r' };
// @ts-expect-error A worker version on the zone.
export const versionOnZone: GetTagsRequest = { ...zone, resource_type: 'worker_version', resource_id: 'v', worker_id: 'w' };
// An Access policy's tags need its application's ID, which no other resource takes.
export const policyTags: DeleteTagsRequest = { ...zone, resource_type: 'access_application_policy', resource_id: 'p', access_application_id: 'app' };
// @ts-expect-error A policy without its application.
export const policyWithout: DeleteTagsRequest = { ...zone, resource_type: 'access_application_policy', resource_id: 'p' };
// @ts-expect-error A record with one.
export const recordWith: GetTagsRequest = { ...zone, resource_type: 'dns_record', resource_id: 'r', access_application_id: 'app' };
// Setting tags takes the account's body with account_id, and the zone's with zone_id.
export const setRecordTags: UpdateTagsRequest = { ...zone, body: { resource_type: 'dns_record', resource_id: 'r', tags: { env: 'prod' } } };
export const setWorkerTags: UpdateTagsRequest = { ...account, body: { resource_type: 'worker', resource_id: 'w', tags: { env: 'prod' } } };
// @ts-expect-error An account's body on the zone.
export const workerBodyOnZone: UpdateTagsRequest = { ...zone, body: { resource_type: 'worker', resource_id: 'w', tags: {} } };
// @ts-expect-error A zone's body on the account.
export const recordBodyOnAccount: UpdateTagsRequest = { ...account, body: { resource_type: 'dns_record', resource_id: 'r', tags: {} } };

// A mock client is keyed by the operation imported, and each handler is typed from it.
export const mocked = createMockClient()
	.on(deployments.list, (request) => {
		assertType<Equal<typeof request.script_name, string>>();
		return { deployments: [] };
	})
	.on(deployments.list, async () => withResultInfo({ deployments: [] }, { page: 1, total_pages: 2 }))
	.on(createRuleset, () => null);
// @ts-expect-error Not the operation's result.
mocked.on(deployments.list, () => ({ deployments: 1 }));
// @ts-expect-error Nor in a page.
mocked.on(deployments.list, () => withResultInfo({ deployments: 1 }, {}));
// @ts-expect-error A page is made by withResultInfo, not an object like it, which the mock would read as the result.
mocked.on(deployments.list, () => ({ result: { deployments: [] }, resultInfo: {} }));
// @ts-expect-error Nor a spread of one.
mocked.on(deployments.list, () => ({ ...withResultInfo({ deployments: [] }, {}) }));
mocked.on(deployments.list, (request) => {
	// @ts-expect-error The request has no such field.
	void request.nope;
	return { deployments: [] };
});
// A handler typed loosely, as a test framework's mock function is, fits any operation.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- such as vitest's `vi.fn()`.
declare const loose: (...args: any[]) => any;
mocked.on(deployments.list, loose);
// It's a client, with no cast.
export const asClient: Client = mocked;
