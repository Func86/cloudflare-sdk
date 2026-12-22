/**
 * Corrections to the spec, each with the evidence for it.
 *
 * A patch that no longer applies stops generation, so a fix upstream retires
 * the patch rather than leaving it to rot. Paths are JSON pointers.
 */
import type { Pagination } from '../src/client.ts';
import { EXCLUSIVE_BODY, type OpenApiDocument, operationPointer, pathPointer, pointerGet, type Schema, Spec } from './spec.ts';

export interface SpecPatch {
	id: string;
	/** What was observed, and when. */
	evidence: string;
	pointer: string;
	/** Whether the node still has the defect this patch fixes. The document resolves a `$ref` in it. */
	applies: (node: Schema, doc: OpenApiDocument) => boolean;
	apply: (node: Schema, doc: OpenApiDocument) => void;
}

/** The prefix of an account-or-zone route. */
const AOZ = '/{account_or_zone}/{account_or_zone_id}';
const ARTIFACTS_RAW = operationPointer('/accounts/{account_id}/artifacts/namespaces/{namespace}/repos/{name}/raw/{ref}/{path}', 'get');

/** What a Logpush job has that its model leaves out. */
const LOGPUSH_JOB_FIELDS: readonly [string, Schema][] = [
	['filter', { $ref: '#/components/schemas/logpush_filter' }],
	['logstream', { type: 'boolean' }],
	['time_created', { description: 'When the job was created.', type: 'string' }],
];

const LOGPUSH_JOB_NOT_NULL =
	"The model and the list's items are both nullable, so every job listed is `LogpushJob | null`, but the list captured on 2026-11-07 held only objects. The single job's response declares its own result nullable, which stays.";

const MOVE_RULE =
	"A dry run of PATCH /zones/{id}/rulesets/{id}/rules/{id} with only a position was refused for its index alone, 20011, \"the rule is already in that position\", and one with only `enabled` for its missing action, 20015, 2026-11-08: a position alone moves a rule without changing it. Creating a rule shares the body, and needs the rule's action, so the update gets a body of its own.";

const RULE_ACTION_PARAMETERS =
	'Dry runs of POST /zones/{id}/rulesets on 2026-11-08 refused an unknown key in action_parameters with "invalid JSON: unknown field", for block, skip and the six actions that declare no parameters (challenge, js_challenge, managed_challenge, log, force_connection_close, ddos_dynamic), before checking the phase or the plan. Those six took {} or none, and the managed rulesets read from the playground zone send none for them.';

const R2_ONE_SELECTOR =
	'Temporary R2 credentials asked for with neither `permission` nor `actions`, or with both, got 400, 10040, "The JSON you provided was not well formed", on the playground account, 2026-11-20. Either alone got past that, to 401 for a made-up parent key. The descriptions say exactly one.';

const SPLIT_TUNNEL_ONE_TARGET =
	'Split Tunnel entries with neither `address` nor `host`, or with both, got 400, 2049, "host and Address both cannot be empty" or "cannot be present", in the exclude and include lists of a probe device profile and in its own `exclude`, on the playground account, 2026-12-03. Either alone was stored, and an unknown key was dropped. The descriptions say only one.';

const GCP_SUBJECT_NEEDS =
	"A federated_credential binding for gcp was stored with neither `service_account` nor `scopes` on an undeployed version of a probe Worker on the playground account, 2026-12-18, while one with a `subject` got 400, 10077, until it had both. The spec says so in an `anyOf`, whose member for no subject is only a `not`. Forge drops that one, so every such binding would need both.";

const GCP_TARGET_URL_ALONE =
	"A federated_credential binding for gcp with a `target_url` got 400, 10077, with `subject`, `scopes` or both beside it, and was stored without them, on the playground account, 2026-12-18. The spec says so in each member's `not`.";

const ACCESS_TARGET_KINDS =
	"Creating, bulk creating and updating a probe target without `ip` got 400, 5102, \"missing field `ip`\", and creating a hostname target with one 400, 5102, \"ip must be absent on a hostname target\", on the playground account, 2026-12-18. A hostname target without one got 403, 5107, as the account doesn't have them. The description of `target_type` says the same of both.";

const RESPONSE_HEADER_ONE_SOURCE =
	'Dry runs of a block rule whose response had a header with neither `value` nor `expression`, or with both, got 400, 20322, "exactly one of value or expression must be set", on the playground zone, 2026-12-15. Either alone got past that, to the plan refusing a custom response. The spec says so in a `oneOf` beside the properties.';

const PROFILE_IDS =
	'Profiling a probe Worker\'s latest version with actor_id alone, and with namespace_id alone, got 400, 10004, on the playground account, 2026-11-25. Both, made up, got past that to 404, 10066, and neither to 404, 10393. The descriptions say they go together. A preview deployment\'s profile shares the body.';

const VERSION_PATCH_NULL_ENV =
	"Patching a probe Worker's latest version with `env: { NAME: null }` removed that binding and kept the other, on the playground account, 2026-11-20, as `env`'s description says. Creating a version shares the body, so the patch gets one of its own.";

const TAG_SCOPES =
	"On the playground, 2026-11-20, the account and zone routes each served their own resource types and refused the other's, 444 and 1016. An Access policy got 444 without its access_application_id, in the query to read or remove its tags or in the body to set them, as did the ID beside a zone or a worker; no real policy was tried.";

const WORKER_TRANSFORMATIONS = '/accounts/{account_id}/settings/transformations/workers/{script_name}';

/** Where a GET or a PUT of a Worker's Image Transformations setting declares its result. */
const workerTransformationsResult = (verb: 'get' | 'put'): string =>
	`${operationPointer(WORKER_TRANSFORMATIONS, verb)}/responses/200/content/application~1json/schema/allOf/1/properties/result`;

const WORKER_TRANSFORMATIONS_SET =
	"A probe Worker's Image Transformations setting was `null` from the GET before a PUT and after a DELETE, and a PUT answered the setting it stored, as did the GET after it, on the playground account, 2026-12-02. The PUT shares the GET's nullable result.";

const RULESET_WITHOUT_RULES =
	'An empty zone ruleset came back without rules from every read and write tried on the playground zone, 2026-11-08, including deleting its last rule. So did a managed ruleset read by a tag no rule has. All had version and last_updated.';

/**
 * Makes an object that takes exactly one of `fields` a `oneOf` of a member for each, which
 * requires it. A member has only its own fields, so none says whether it takes other keys.
 */
function splitByField(node: Schema, fields: readonly string[]): void {
	const properties = node['properties'] as Record<string, Schema>;
	const shared = Object.fromEntries(Object.entries(properties).filter(([name]) => !fields.includes(name)));
	const required = (node['required'] as string[] | undefined) ?? [];
	node['oneOf'] = fields.map((name) => ({
		type: 'object',
		properties: { ...structuredClone(shared), [name]: properties[name] },
		required: [...required, name],
	}));
	for (const key of ['type', 'properties', 'required', 'additionalProperties']) {
		delete node[key];
	}
}

/**
 * Makes an object that takes all of `fields` or none a `oneOf` of a member for each, where the
 * one with them also needs `needed`. A member has only its own fields, as for `splitByField`.
 */
function splitAllOrNone(node: Schema, fields: readonly string[], needed: readonly string[] = []): void {
	const properties = Object.entries(node['properties'] as Record<string, Schema>);
	const pick = (wanted: boolean): Record<string, Schema> =>
		structuredClone(Object.fromEntries(properties.filter(([name]) => fields.includes(name) === wanted)));
	const required = node['required'] as string[];
	node['oneOf'] = [
		// Without the `not`, a value with only some of the fields would match this member, and one with all of them both.
		{ type: 'object', properties: pick(false), required, not: { anyOf: fields.map((name) => ({ required: [name] })) } },
		{ type: 'object', properties: { ...pick(false), ...pick(true) }, required: [...required, ...needed, ...fields] },
	];
	for (const key of ['type', 'properties', 'required']) {
		delete node[key];
	}
}

/** The result of a ruleset response, which requires `rules` that an empty ruleset leaves out. */
function rulesetRulesOptional(id: string, pointer: string): SpecPatch {
	return {
		id,
		evidence: RULESET_WITHOUT_RULES,
		pointer,
		applies: (node) => node['properties']?.['rules'] !== undefined && node['required']?.includes('rules') === true,
		apply: (node) => {
			node['required'] = (node['required'] as string[]).filter((name) => name !== 'rules');
		},
	};
}

/** The `position` a ruleset rule request body declares beside the rule. */
function positionOf(body: Schema | undefined): Schema | undefined {
	const branches = body?.['content']?.['application/json']?.['schema']?.['allOf'] as Schema[] | undefined;
	return branches?.find((branch) => branch['properties']?.['position'])?.['properties']['position'] as Schema | undefined;
}

/** The `allOf` branch of each ruleset rule variant that declares its `action`. */
function ruleActionBranches(schemas: Schema): Schema[] {
	const mapping: Record<string, string> = schemas['rulesets_RequestRule']?.['discriminator']?.['mapping'] ?? {};
	return Object.values(mapping).map((ref) => {
		const name = ref.replace('#/components/schemas/', '');
		const branch = (schemas[name]?.['allOf'] as Schema[] | undefined)?.find((member) => member['properties']?.['action']);
		if (branch === undefined) {
			throw new Error(`The ruleset rule ${name} no longer declares its action in an allOf branch; check rulesets-rule-action-required.`);
		}
		return branch;
	});
}

/** The 200 of a Browser Run dynamic script, which declares less than a script can return. */
function scriptOutput(path: string): string {
	return `${operationPointer(path, 'post')}/responses/200/content`;
}

/** The array branch of a dynamic script's `result`. */
function arrayBranch(result: Schema): Schema | undefined {
	return (result['anyOf'] as Schema[] | undefined)?.find((branch) => branch['type'] === 'array');
}

/** A dynamic script's `result`, whose array items leave out arrays. */
function scriptNestedArrays(id: string, path: string): SpecPatch {
	return {
		id,
		evidence:
			'A script returning [[1], [2, [3]], "x"] got it back as its result on the playground account, 2026-11-12, as the result\'s description says. Its array items leave out arrays.',
		pointer: `${scriptOutput(path)}/application~1json/schema/properties/result`,
		applies: (node) =>
			(arrayBranch(node)?.['items']?.['anyOf'] as Schema[] | undefined)?.every((branch) => branch['type'] !== 'array') === true,
		apply: (node) => {
			(arrayBranch(node)!['items']['anyOf'] as Schema[]).push({ nullable: true, type: 'array', items: {} });
		},
	};
}

/** A dynamic script's 200, which a `Response` the script returns answers in its own content type. */
function scriptEventStream(id: string, path: string): SpecPatch {
	return {
		id,
		evidence:
			"A Response a script returned as image/png came back as an image on the playground account, 2026-11-12, as the 200's description says a Response keeps its content type. So one returned as text/event-stream should be server-sent events, which the runtime reads as a stream. Not seen, as the tool used hides headers.",
		pointer: scriptOutput(path),
		applies: (node) => node['text/event-stream'] === undefined && node['application/octet-stream'] !== undefined,
		apply: (node) => {
			node['text/event-stream'] = {
				schema: { description: 'Server-sent events, from a script that returns them as a `Response`.', type: 'string' },
			};
		},
	};
}

/** A crawl's or a batch's stored record, whose JSON body is an object or an array. */
function browserRecordJson(id: string, path: string): SpecPatch {
	return {
		id,
		evidence:
			'Crawl records read as json on the playground account, 2026-12-15, came back as application/json where the extraction gave an object or an array, and as text/plain where it gave a number or a string, and a batch record as an object, 2026-12-18. The spec declares the JSON body a string too.',
		pointer: `${operationPointer(path, 'get')}/responses/200/content/application~1json/schema`,
		applies: (node, doc) => node['type'] === 'string' && doc.components['schemas']?.['brapi_CrawlJsonValue'] !== undefined,
		apply: (node) => {
			const value = { $ref: '#/components/schemas/brapi_CrawlJsonValue' };
			delete node['type'];
			node['anyOf'] = [
				{ type: 'object', additionalProperties: value },
				{ type: 'array', items: value },
			];
		},
	};
}

/** The replacing of a Browser Isolation watermark, which needs its `etag`. */
function watermarkIfMatch(id: string, path: string): SpecPatch {
	return {
		id,
		evidence:
			'A PUT of a probe watermark without If-Match got 428, 1105, "If-Match header is required for updates", on the playground account, at the old route on 2026-12-15 and the new one on 2026-12-18. With the watermark\'s `etag` it was stored, and with another it got 412, 1104. The spec declares no such header.',
		pointer: operationPointer(path, 'put'),
		applies: (node, doc) => {
			const spec = new Spec(doc);
			return (
				Array.isArray(node['parameters']) &&
				!(node['parameters'] as Schema[]).some((parameter) => String(spec.deref(parameter)['name']).toLowerCase() === 'if-match')
			);
		},
		apply: (node) => {
			(node['parameters'] as Schema[]).push({
				name: 'If-Match',
				in: 'header',
				required: true,
				description: "The watermark's `etag`, as it was last read or written. The API refuses another with a 412.",
				schema: { type: 'string' },
			});
		},
	};
}

const ACCESS_TARGETS = '/accounts/{account_id}/infrastructure/targets';
const ACCESS_TARGET_REQUEST = 'infra_TargetRequest';

/** Where an operation declares the body of one target. */
const accessTargetBody = (path: string, verb: 'post' | 'put'): string =>
	`${operationPointer(path, verb)}/requestBody/content/application~1json/schema`;

/** Whether two schemas say the same, in whatever order each has its keys. `node:util` isn't there for the plugin, which loads this. */
function sameSchema(a: unknown, b: unknown): boolean {
	const sorted = (node: unknown): string =>
		JSON.stringify(node, (_key, value: unknown) =>
			typeof value === 'object' && value !== null && !Array.isArray(value)
				? Object.fromEntries(Object.entries(value).sort(([one], [other]) => (one < other ? -1 : 1)))
				: value,
		);
	return sorted(a) === sorted(b);
}

/** Whether a target's body lets any target have an `ip` or none. */
const takesAnyTarget = (node: Schema | undefined): boolean =>
	node?.['oneOf'] === undefined &&
	node?.['properties']?.['ip'] !== undefined &&
	node['required']?.join() === 'hostname' &&
	node['properties']['target_type']?.['enum']?.join() === 'ip,hostname';

const ACCESS_TARGET_BODIES = {
	create: accessTargetBody(ACCESS_TARGETS, 'post'),
	bulkCreate: `${accessTargetBody(`${ACCESS_TARGETS}/batch`, 'put')}/items`,
	update: accessTargetBody(`${ACCESS_TARGETS}/{target_id}`, 'put'),
};

/** A request's target, as the model whose `ip` goes with its type. */
function accessTarget(id: string, pointer: string): SpecPatch {
	return {
		id,
		evidence: ACCESS_TARGET_KINDS,
		pointer,
		applies: (node) => takesAnyTarget(node),
		apply: (node) => {
			for (const key of Object.keys(node)) {
				delete node[key];
			}
			node['$ref'] = `#/components/schemas/${ACCESS_TARGET_REQUEST}`;
		},
	};
}

const PROFILE_BODY = '#/components/requestBodies/workers_WorkerProfileRequest';

/** An operation that profiles a Worker, whose body has both of a Durable Object's IDs or neither. */
function profileBodyExclusive(id: string, path: string): SpecPatch {
	return {
		id,
		evidence: PROFILE_IDS,
		pointer: operationPointer(path, 'post'),
		applies: (node) => node['requestBody']?.['$ref'] === PROFILE_BODY && node[EXCLUSIVE_BODY] === undefined,
		apply: (node) => {
			// So a body with either ID alone isn't the member with neither.
			node[EXCLUSIVE_BODY] = true;
		},
	};
}

/** The tags route, which runs against an account or a zone. */
const TAGS = `${AOZ}/tags`;
const TAGGING = '#/components/schemas/resource-tagging_';

interface QueryParam {
	/** The list that declares it: the operation's own, or its path item's, which the operation inherits. */
	list: Schema[];
	at: number;
	/** The parameter at the end of its chain of `$ref`s. */
	param: Schema;
}

/**
 * The query parameter named `name` that the path item's operation takes: its own, which
 * overrides one of the same name and location on the path item, or else the path item's. None
 * when the path item has no such operation.
 */
function tagQueryParam(item: Schema, verb: string, doc: OpenApiDocument, name: string): QueryParam | undefined {
	// Without the operation, its path item's parameters belong to no one, and the patch is stale.
	if (!isOperation(item, verb)) {
		return undefined;
	}
	const spec = new Spec(doc);
	for (const list of [item[verb]['parameters'], item['parameters']]) {
		if (!Array.isArray(list)) {
			continue;
		}
		const at = (list as Schema[]).findIndex((entry) => {
			const param = spec.deref(entry);
			return param['name'] === name && param['in'] === 'query';
		});
		if (at !== -1) {
			return { list: list as Schema[], at, param: spec.deref(list[at] as Schema) };
		}
	}
	return undefined;
}

function isOperation(item: Schema, verb: string): boolean {
	return typeof item[verb] === 'object' && item[verb] !== null;
}

/** The operation's own parameters, which it declares once one goes in. */
function ownParams(item: Schema, verb: string): Schema[] {
	const operation = item[verb] as Schema;
	return (operation['parameters'] ??= []) as Schema[];
}

/** A tag read's or removal's `resource_type`, which the spec limits to the account's types, not the zone's. */
function tagZoneTypes(verb: 'delete' | 'get'): SpecPatch {
	return {
		id: `resource-tagging-${verb}-zone-types`,
		evidence: TAG_SCOPES,
		pointer: pathPointer(TAGS),
		applies: (item, doc) =>
			tagQueryParam(item, verb, doc, 'resource_type')?.param['schema']?.['$ref'] === `${TAGGING}account_resource_type`,
		apply: (item, doc) => {
			const found = tagQueryParam(item, verb, doc, 'resource_type')!;
			// A copy, as the parameter can be shared by reference, or by the path item, with the other operation.
			const patched: Schema = {
				...structuredClone(found.param),
				schema: { oneOf: [{ $ref: `${TAGGING}account_resource_type` }, { $ref: `${TAGGING}zone_resource_type` }] },
			};
			const own = ownParams(item, verb);
			if (found.list === own) {
				own[found.at] = patched;
			} else {
				// After the operation's own, which can move it in the query's and the type's order, as
				// where Forge puts an inherited parameter is its own choice.
				own.push(patched);
			}
		},
	};
}

/** A tag read's or removal's `access_application_id`, which a zone's `access_application_policy` needs. */
function tagAccessApplication(verb: 'delete' | 'get'): SpecPatch {
	return {
		id: `resource-tagging-${verb}-access-application-id`,
		evidence: TAG_SCOPES,
		pointer: pathPointer(TAGS),
		applies: (item, doc) => isOperation(item, verb) && tagQueryParam(item, verb, doc, 'access_application_id') === undefined,
		apply: (item, doc) => {
			const worker = tagQueryParam(item, verb, doc, 'worker_id');
			const own = ownParams(item, verb);
			// Beside worker_id, where the operation declares it, and otherwise last.
			own.splice(worker?.list === own ? worker.at + 1 : own.length, 0, {
				name: 'access_application_id',
				in: 'query',
				description: 'Access application identifier. Required for access_application_policy resources.',
				schema: { $ref: `${TAGGING}access_application_id` },
			});
		},
	};
}

/** A device profile's lists, with their response models, and the verbs that answer `null` for an empty one. */
const DEVICE_LISTS: readonly (readonly [list: string, model: string, verbs: readonly ('get' | 'put')[]])[] = [
	['exclude', 'teams-devices_split_tunnel_response_collection', ['get', 'put']],
	['include', 'teams-devices_split_tunnel_include_response_collection', ['get', 'put']],
	['fallback_domains', 'teams-devices_fallback_domain_response_collection', ['get']],
];

/** Lets one operation's list be `null`, as the others that share its response model answer an array. */
function deviceListNullable(profile: 'default' | 'custom', list: string, verb: 'get' | 'put', model: string): SpecPatch {
	const path = `/accounts/{account_id}/devices/policy${profile === 'custom' ? '/{policy_id}' : ''}/${list}`;
	const branchesOf = (doc: OpenApiDocument): Schema[] => (doc.components['schemas']?.[model]?.['allOf'] ?? []) as Schema[];
	const listOf = (branches: readonly Schema[]): Schema | undefined =>
		branches.map((branch) => branch['properties']?.['result'] as Schema | undefined).find((result) => result?.['type'] === 'array' && result['nullable'] !== true);
	return {
		id: `devices-${profile}-${list.replaceAll('_', '-')}-${verb}-null-list`,
		evidence:
			"A custom profile's empty exclude, include and fallback lists each came back from their GET as `result: null` on the playground account, 2026-12-16, as they did from the PUT that emptied exclude or include, and the default profile's empty include list from its GET. The default profile's other lists weren't emptied, and are taken to answer as a custom one's do. The fallback PUT answered `[]`, and a DELETE the default list.",
		pointer: `${operationPointer(path, verb)}/responses/200/content/application~1json/schema`,
		applies: (node, doc) => node['$ref'] === `#/components/schemas/${model}` && listOf(branchesOf(doc)) !== undefined,
		apply: (node, doc) => {
			const branches = structuredClone(branchesOf(doc));
			listOf(branches)!['nullable'] = true;
			delete node['$ref'];
			node['allOf'] = branches;
		},
	};
}

export const SPEC_PATCHES: readonly SpecPatch[] = [
	{
		id: 'access-target-request',
		evidence: ACCESS_TARGET_KINDS,
		pointer: '/components/schemas',
		applies: (node, doc) => {
			const create = pointerGet(doc, ACCESS_TARGET_BODIES.create) as Schema | undefined;
			return (
				node[ACCESS_TARGET_REQUEST] === undefined &&
				takesAnyTarget(create) &&
				// The one model is made from it, so a field that only another has would be lost.
				[ACCESS_TARGET_BODIES.bulkCreate, ACCESS_TARGET_BODIES.update].every((pointer) => sameSchema(pointerGet(doc, pointer), create))
			);
		},
		apply: (node, doc) => {
			const { ip, target_type, ...shared } = (pointerGet(doc, ACCESS_TARGET_BODIES.create) as Schema)['properties'] as Record<string, Schema>;
			const kind = (name: string): Schema => ({ ...structuredClone(target_type), enum: [name] });
			node[ACCESS_TARGET_REQUEST] = {
				description: 'A target to create, or to update one to: by its IP addresses, or by its hostname alone.',
				oneOf: [
					{ type: 'object', properties: { ...structuredClone(shared), ip, target_type: kind('ip') }, required: ['hostname', 'ip'] },
					{ type: 'object', properties: { ...structuredClone(shared), target_type: kind('hostname') }, required: ['hostname', 'target_type'] },
				],
			};
		},
	},
	accessTarget('access-target-create', ACCESS_TARGET_BODIES.create),
	accessTarget('access-target-bulk-create', ACCESS_TARGET_BODIES.bulkCreate),
	accessTarget('access-target-update', ACCESS_TARGET_BODIES.update),
	{
		id: 'abuse-reports-list-null-reports',
		evidence:
			'GET /accounts/{id}/abuse-reports?per_page=1 returned {"reports":null} for an account with no reports, 2026-11-07.',
		pointer: `${operationPointer('/accounts/{account_id}/abuse-reports', 'get')}/responses/200/content/application~1json/schema/properties/result/properties/reports`,
		applies: (node) => node['type'] === 'array' && node['nullable'] !== true,
		apply: (node) => {
			node['nullable'] = true;
		},
	},
	{
		id: 'ai-gateway-provider-role-or-key',
		evidence:
			'An aws-bedrock provider with an `aws_role` beside a `secret`, or beside a `secret_id`, got 400, 7001, "Unrecognized key(s) in object", on the playground account, 2026-12-15. The two members of the spec\'s `anyOf` take no key but their own, so a body is one of them only.',
		pointer: operationPointer('/accounts/{account_id}/ai-gateway/gateways/{gateway_id}/provider_configs', 'post'),
		applies: (node) => {
			const members = node['requestBody']?.['content']?.['application/json']?.['schema']?.['anyOf'] as Schema[] | undefined;
			return (
				node[EXCLUSIVE_BODY] === undefined &&
				members?.every((member) => member['additionalProperties'] === false) === true &&
				members.some((member) => member['properties']?.['aws_role'] !== undefined)
			);
		},
		apply: (node) => {
			const schema = node['requestBody']['content']['application/json']['schema'] as Schema;
			schema['oneOf'] = schema['anyOf'];
			delete schema['anyOf'];
			node[EXCLUSIVE_BODY] = true;
		},
	},
	{
		id: 'ai-gateway-provider-update-role-or-key',
		evidence:
			'Updating a provider that holds a key with no body, `{}`, or an `aws_role`, alone or beside a `secret`, got 400, 7001, on the playground account, 2026-12-16. One that holds a role wasn\'t tried, as the account can\'t have one: the description gives it the `aws_role`, and says the `secret` is for a key.',
		pointer: operationPointer('/accounts/{account_id}/ai-gateway/gateways/{gateway_id}/provider_configs/{id}', 'put'),
		applies: (node) => {
			const schema = node['requestBody']?.['content']?.['application/json']?.['schema'] as Schema | undefined;
			return (
				node[EXCLUSIVE_BODY] === undefined &&
				schema?.['required'] === undefined &&
				schema?.['properties']?.['secret'] !== undefined &&
				schema['properties']['aws_role'] !== undefined
			);
		},
		apply: (node) => {
			splitByField(node['requestBody']['content']['application/json']['schema'] as Schema, ['secret', 'aws_role']);
			node[EXCLUSIVE_BODY] = true;
		},
	},
	{
		id: 'artifacts-raw-path-slashes',
		evidence:
			'Its description says "File path. May contain slashes.", so it needs the allowReserved that R2 object keys declare. Not called: the test account gets a 403 from Artifacts, 2026-11-07.',
		pointer: `${ARTIFACTS_RAW}/parameters/3`,
		applies: (node) => node['name'] === 'path' && node['in'] === 'path' && node['allowReserved'] !== true,
		apply: (node) => {
			node['allowReserved'] = true;
		},
	},
	{
		id: 'artifacts-raw-always-bytes',
		evidence:
			'The response says "File bytes with sniffed Content-Type", so its media types are what a file can be, and a JSON file is still a file. Its application/json schema is a plain string. Not called, as above.',
		pointer: `${ARTIFACTS_RAW}/responses/200/content`,
		applies: (node) => node['application/json']?.schema?.type === 'string' && node['application/octet-stream'] !== undefined,
		apply: (node) => {
			for (const mediaType of Object.keys(node)) {
				if (mediaType !== 'application/octet-stream') {
					delete node[mediaType];
				}
			}
		},
	},
	{
		id: 'api-shield-operation-not-nullable',
		evidence:
			'A nullable branch of an allOf makes the whole nullable, as generator/prepare.ts reads it, so every listed operation, and the one created or read, would be `Operation | null`. The branch only adds `features`, with a default of {}, so its `nullable` reads as being about that. Read from the spec\'s shape; not called.',
		pointer: '/components/schemas/api-shield_operation/allOf/1',
		applies: (node) => node['nullable'] === true && node['properties']?.['features'] !== undefined,
		apply: (node) => {
			delete node['nullable'];
		},
	},
	scriptNestedArrays('browser-run-script-create-nested-arrays', '/accounts/{account_id}/browser-run/script'),
	scriptNestedArrays('browser-run-script-execute-nested-arrays', '/accounts/{account_id}/browser-run/script/{session_id}'),
	scriptEventStream('browser-run-script-create-event-stream', '/accounts/{account_id}/browser-run/script'),
	scriptEventStream('browser-run-script-execute-event-stream', '/accounts/{account_id}/browser-run/script/{session_id}'),
	browserRecordJson('browser-run-batch-record-json', '/accounts/{account_id}/browser-run/batch/{job_id}/records/{record_id}/{format}'),
	browserRecordJson('browser-run-crawl-record-json', '/accounts/{account_id}/browser-run/crawl/{job_id}/records/{record_id}/{format}'),
	watermarkIfMatch('browser-watermark-replace-if-match', '/accounts/{account_id}/browser/watermarks/{watermarkId}'),
	watermarkIfMatch('browser-watermark-legacy-replace-if-match', '/accounts/{account_id}/browser-isolation/watermarks/{watermarkId}'),
	{
		id: 'builds-by-version-key',
		evidence:
			"GET /accounts/{id}/builds/builds with 10 version IDs returned { builds } with a build under each ID asked for, and none of the builds had a worker_version_id, 2026-11-08. The spec doesn't say what the key is.",
		pointer: '/components/schemas/builds_BuildsByVersionResponse/properties/builds',
		applies: (node) => node['description'] === undefined && node['additionalProperties'] !== undefined,
		apply: (node) => {
			node['description'] = "Each build under the ID of the Worker version it was asked for, as a build doesn't name its version.";
		},
	},
	{
		id: 'cloudforce-one-multipart-part-body-required',
		evidence:
			'Its description says "Send the raw bytes of one part as the request body", and the spec requires the body of each other operation that takes a raw one. Not called, 2026-12-16.',
		pointer: `${operationPointer('/accounts/{account_id}/cloudforce-one/v2/requests/{project_type}/{request_id}/assets/multipart/parts/{part_number}', 'put')}/requestBody`,
		applies: (node) => node['required'] === undefined && node['content']?.['application/octet-stream'] !== undefined,
		apply: (node) => {
			node['required'] = true;
		},
	},
	{
		id: 'logpush-job-undeclared-fields',
		evidence:
			'GET /accounts/{id}/logpush/jobs returned filter (a string), logstream (a boolean) and time_created (a string) on each job, none of them declared, 2026-11-07. The request bodies declare filter.',
		pointer: '/components/schemas/logpush_logpush_job/properties',
		// Only while the spec declares none of them, so declaring one stops generation, to narrow it.
		applies: (node) => LOGPUSH_JOB_FIELDS.every(([name]) => node[name] === undefined),
		apply: (node) => {
			for (const [name, schema] of LOGPUSH_JOB_FIELDS) {
				node[name] = schema;
			}
		},
	},
	{
		id: 'logpush-job-not-nullable',
		evidence: LOGPUSH_JOB_NOT_NULL,
		pointer: '/components/schemas/logpush_logpush_job',
		applies: (node) => node['nullable'] === true,
		apply: (node) => {
			delete node['nullable'];
		},
	},
	{
		id: 'logpush-job-list-items-not-nullable',
		evidence: LOGPUSH_JOB_NOT_NULL,
		pointer: '/components/schemas/logpush_logpush_job_response_collection/allOf/1/properties/result/items',
		applies: (node) => node['nullable'] === true,
		apply: (node) => {
			delete node['nullable'];
		},
	},
	{
		id: 'r2-temp-access-creds-one-selector',
		evidence: R2_ONE_SELECTOR,
		pointer: '/components/schemas/r2_temp_access_creds_request',
		applies: (node) =>
			node['oneOf'] === undefined &&
			Array.isArray(node['required']) &&
			node['properties']?.['permission'] !== undefined &&
			node['properties']?.['actions'] !== undefined &&
			!['permission', 'actions'].some((name) => node['required']?.includes(name)),
		apply: (node) => splitByField(node, ['permission', 'actions']),
	},
	...(['teams-devices_split_tunnel_request', 'teams-devices_split_tunnel_include_request'] as const).map(
		(name): SpecPatch => ({
			id: `${name}-one-target`,
			evidence: SPLIT_TUNNEL_ONE_TARGET,
			pointer: `/components/schemas/${name}`,
			applies: (node) =>
				node['oneOf'] === undefined &&
				node['properties']?.['address'] !== undefined &&
				node['properties']?.['host'] !== undefined &&
				!['address', 'host'].some((field) => node['required']?.includes(field)),
			// An unknown key is dropped, so neither member takes one.
			apply: (node) => splitByField(node, ['address', 'host']),
		}),
	),
	...DEVICE_LISTS.flatMap(([list, model, verbs]) =>
		(['default', 'custom'] as const).flatMap((profile) => verbs.map((verb) => deviceListNullable(profile, list, verb, model))),
	),
	...(['delete', 'get'] as const).flatMap((verb) => [tagAccessApplication(verb), tagZoneTypes(verb)]),
	{
		id: 'resource-library-applications-filters',
		evidence:
			'GET /accounts/{id}/resource-library/applications with filter repeated matched either value of one key, as name:Adobe and name:Airtable did, and all of different keys, as name:Dropbox and supported:CASB did, 2026-12-08. Its description says to repeat tag, which the playground account refuses, 400, 1000, "unknown filter key: tag".',
		pointer: `${operationPointer('/accounts/{account_id}/resource-library/applications', 'get')}/parameters/1`,
		applies: (node) => node['name'] === 'filter' && node['in'] === 'query' && node['schema']?.['type'] === 'string',
		apply: (node) => {
			node['schema'] = { anyOf: [node['schema'], { type: 'array', items: node['schema'] }] };
		},
	},
	{
		id: 'resource-tagging-update-zone-body',
		evidence: TAG_SCOPES,
		pointer: `${operationPointer(TAGS, 'put')}/requestBody/content/application~1json/schema`,
		applies: (node) => node['$ref'] === `${TAGGING}set_tags_request_account_level` && node['oneOf'] === undefined,
		apply: (node) => {
			delete node['$ref'];
			node['oneOf'] = [{ $ref: `${TAGGING}set_tags_request_account_level` }, { $ref: `${TAGGING}set_tags_request_zone_level` }];
		},
	},
	{
		id: 'rulesets-response-header-one-source',
		evidence: RESPONSE_HEADER_ONE_SOURCE,
		pointer: '/components/schemas/rulesets_ResponseHeader',
		applies: (node) =>
			Array.isArray(node['oneOf']) &&
			['value', 'expression'].every((name) => node['properties']?.[name] !== undefined && node['required']?.includes(name) !== true),
		apply: (node) => splitByField(node, ['value', 'expression']),
	},
	{
		id: 'rulesets-rule-action-required',
		evidence:
			'A dry run of POST /zones/{id}/rulesets with a rule that has no action failed with 20015, "the action is required to create or update a rule", 2026-11-08. RequestRule also names action as its discriminator, which OpenAPI requires in each variant.',
		pointer: '/components/schemas',
		applies: (node) => ruleActionBranches(node).some((branch) => !branch['required']?.includes('action')),
		apply: (node) => {
			for (const branch of ruleActionBranches(node)) {
				if (!branch['required']?.includes('action')) {
					branch['required'] = [...(branch['required'] ?? []), 'action'];
				}
			}
		},
	},
	{
		id: 'rulesets-rule-action-parameters-closed',
		evidence: `${RULE_ACTION_PARAMETERS} The base Rule declares action_parameters as any object, which every variant shares, so no key in it was checked. Each variant that takes parameters declares its own.`,
		pointer: '/components/schemas/rulesets_Rule/properties',
		applies: (node) => {
			const parameters = node['action_parameters'] as Schema | undefined;
			return parameters?.['type'] === 'object' && parameters['properties'] === undefined && parameters['additionalProperties'] === undefined;
		},
		apply: (node) => {
			delete node['action_parameters'];
		},
	},
	{
		id: 'rulesets-rule-move-body',
		evidence: MOVE_RULE,
		pointer: '/components/requestBodies',
		applies: (node) => node['rulesets_RuleUpdate'] === undefined && positionOf(node['rulesets_Rule']) !== undefined,
		apply: (node) => {
			const rule = structuredClone(node['rulesets_Rule'] as Schema);
			const schema = rule['content']['application/json']['schema'];
			rule['content']['application/json']['schema'] = {
				oneOf: [
					schema,
					{
						description: 'Moves the rule without changing it.',
						type: 'object',
						properties: { position: structuredClone(positionOf(node['rulesets_Rule'])) },
						required: ['position'],
					},
				],
			};
			node['rulesets_RuleUpdate'] = rule;
		},
	},
	{
		id: 'rulesets-rule-move-only',
		evidence: MOVE_RULE,
		pointer: operationPointer(`${AOZ}/rulesets/{ruleset_id}/rules/{rule_id}`, 'patch'),
		applies: (node) => node['requestBody']?.['$ref'] === '#/components/requestBodies/rulesets_Rule',
		apply: (node) => {
			node['requestBody'] = { $ref: '#/components/requestBodies/rulesets_RuleUpdate' };
			// So a body with a position and any field of a rule is a whole rule, needing its action.
			node[EXCLUSIVE_BODY] = true;
		},
	},
	rulesetRulesOptional(
		'rulesets-ruleset-rules-optional',
		'/components/responses/rulesets_Ruleset/content/application~1json/schema/allOf/1/properties/result/allOf/1',
	),
	rulesetRulesOptional(
		'rulesets-ruleset-or-dry-run-rules-optional',
		'/components/responses/rulesets_RulesetOrDryRun/content/application~1json/schema/allOf/1/properties/result/oneOf/0/allOf/1',
	),
	{
		id: 'speed-worker-transformations-result-not-nullable',
		evidence: WORKER_TRANSFORMATIONS_SET,
		pointer: '/components/schemas/speed_worker_transformations_result',
		// Only while the PUT shares it, as a PUT with a result of its own retires both patches.
		applies: (node, doc) =>
			node['nullable'] === true &&
			(pointerGet(doc, workerTransformationsResult('put')) as Schema | undefined)?.['$ref'] ===
				'#/components/schemas/speed_worker_transformations_result',
		apply: (node) => {
			delete node['nullable'];
			node['description'] = "The Worker's own setting.";
		},
	},
	{
		id: 'speed-worker-transformations-get-nullable',
		evidence: WORKER_TRANSFORMATIONS_SET,
		pointer: workerTransformationsResult('get'),
		applies: (node) => node['$ref'] === '#/components/schemas/speed_worker_transformations_result',
		apply: (node) => {
			node['allOf'] = [{ $ref: node['$ref'] }];
			node['nullable'] = true;
			delete node['$ref'];
		},
	},
	{
		id: 'stream-webhook-notification-url',
		evidence:
			"The body requires notificationUrl or notification_url, and the spec hides notification_url from SDKs, so notificationUrl is the one to require. Stream's webhook docs send notificationUrl, and the response declares it. Not called: the playground account has no Stream, 2026-11-12.",
		pointer: '/components/schemas/stream_webhook_request',
		applies: (node) =>
			node['properties']?.['notificationUrl'] !== undefined &&
			node['properties']?.['notification_url']?.['x-fern-ignore'] === true &&
			(node['anyOf'] as Schema[] | undefined)?.some((branch) => branch['required']?.includes('notificationUrl')) === true,
		apply: (node) => {
			node['required'] = [...((node['required'] as string[] | undefined) ?? []), 'notificationUrl'];
			delete node['anyOf'];
		},
	},
	{
		id: 'workers-profile-actor-with-namespace',
		evidence: PROFILE_IDS,
		pointer: `${PROFILE_BODY.slice(1)}/content/application~1json/schema`,
		applies: (node) =>
			node['oneOf'] === undefined &&
			Array.isArray(node['required']) &&
			node['properties']?.['actor_id'] !== undefined &&
			node['properties']?.['namespace_id'] !== undefined &&
			!['actor_id', 'namespace_id'].some((name) => node['required']?.includes(name)),
		apply: (node) => splitAllOrNone(node, ['actor_id', 'namespace_id']),
	},
	profileBodyExclusive('workers-version-profile-exclusive', '/accounts/{account_id}/workers/workers/{worker_id}/versions/{version_id}/profile'),
	profileBodyExclusive(
		'workers-preview-profile-exclusive',
		'/accounts/{account_id}/workers/workers/{worker_id}/previews/{preview_id}/deployments/{deployment_id}/profile',
	),
	{
		id: 'workers-gcp-credential-subject',
		evidence: GCP_SUBJECT_NEEDS,
		pointer: '/components/schemas/workers_binding_kind_federated_credential_gcp_access_token',
		applies: (node) => {
			const [without, acting, ...others] = (node['anyOf'] ?? []) as Schema[];
			return (
				others.length === 0 &&
				Array.isArray(node['required']) &&
				without?.['not']?.['required']?.join() === 'subject' &&
				acting?.['required']?.join() === 'service_account,scopes' &&
				node['properties']?.['subject'] !== undefined
			);
		},
		apply: (node) => {
			splitAllOrNone(node, ['subject'], ['service_account', 'scopes']);
			// The members say what the `anyOf` did, and EXCLUSIVE_MODELS that none has a `target_url`.
			delete node['anyOf'];
			delete node['not'];
		},
	},
	{
		id: 'workers-version-patch-body',
		evidence: VERSION_PATCH_NULL_ENV,
		pointer: '/components/schemas',
		applies: (node) =>
			node['workers_VersionPatch'] === undefined &&
			node['workers_Version']?.['properties']?.['env']?.['allOf']?.[0]?.['$ref'] === '#/components/schemas/workers_env',
		apply: (node) => {
			const version = structuredClone(node['workers_Version'] as Schema);
			const env = version['properties']['env'] as Schema;
			delete env['allOf'];
			env['type'] = 'object';
			env['additionalProperties'] = { allOf: [{ $ref: '#/components/schemas/workers_env_binding_item' }], nullable: true };
			node['workers_VersionPatch'] = version;
		},
	},
	{
		id: 'workers-version-patch-only',
		evidence: VERSION_PATCH_NULL_ENV,
		pointer: `${operationPointer('/accounts/{account_id}/workers/workers/{worker_id}/versions/latest', 'patch')}/requestBody/content`,
		applies: (node) =>
			Object.keys(node).length > 0 &&
			Object.values<Schema>(node).every((content) => content['schema']?.['allOf']?.[0]?.['$ref'] === '#/components/schemas/workers_Version'),
		apply: (node) => {
			for (const content of Object.values<Schema>(node)) {
				content['schema'] = { $ref: '#/components/schemas/workers_VersionPatch' };
			}
		},
	},
];

/** Applies the patches, and stops when one of them no longer applies. */
export function applyPatches(doc: OpenApiDocument): void {
	for (const patch of SPEC_PATCHES) {
		const node = pointerGet(doc, patch.pointer) as Schema | undefined;
		if (node === undefined || !patch.applies(node, doc)) {
			throw new Error(`The spec patch ${patch.id} no longer applies. Check whether it was fixed upstream, and remove it.`);
		}
		patch.apply(node, doc);
	}
}

/**
 * Query parameters the spec declares as a string its description calls a list separated by
 * commas, in whatever words, by `METHOD /path`. Each becomes a list of strings, which the
 * runtime sends joined with commas. Another is added after reading its description, as some
 * of the 54 such strings aren't plain lists: Workers' `tags` takes `tag:yes` pairs, a `status`
 * can be `all`, and Page Shield's `urls` takes URLs encoded beforehand. The runtime sends the
 * joining comma encoded, as `%2C`, which Builds splits: two version UUIDs so joined passed its
 * check of each UUID, and the same two with the text `%2C` between them failed it, on 2026-11-08.
 * An entry whose parameter isn't such a string stops generation.
 */
export const COMMA_LISTS: Readonly<Record<string, readonly string[]>> = {
	'GET /accounts/{account_id}/builds/builds': ['version_ids'],
	'GET /accounts/{account_id}/builds/builds/latest': ['external_script_ids'],
};

/**
 * Models the spec declares as a `oneOf` whose members have only their own fields, by schema
 * name, with the evidence. Each member says the fields only the others have are absent, as
 * `x-sdk-exclusive-body` does for a body, so code can read such a field on any member and a value
 * with another member's field is a compile error. One that isn't a `oneOf`, or isn't printed,
 * stops generation.
 */
export const EXCLUSIVE_MODELS: Readonly<Record<string, string>> = {
	// A patch makes each of these a oneOf, apart from the last two.
	[ACCESS_TARGET_REQUEST]: ACCESS_TARGET_KINDS,
	r2_temp_access_creds_request: R2_ONE_SELECTOR,
	rulesets_ResponseHeader: RESPONSE_HEADER_ONE_SOURCE,
	'teams-devices_split_tunnel_request': SPLIT_TUNNEL_ONE_TARGET,
	'teams-devices_split_tunnel_include_request': SPLIT_TUNNEL_ONE_TARGET,
	workers_binding_kind_federated_credential_gcp_access_token: GCP_SUBJECT_NEEDS,
	workers_binding_kind_federated_credential_gcp: GCP_TARGET_URL_ALONE,
	rulesets_RequestRule: `${RULE_ACTION_PARAMETERS} A managed_challenge rule saved with action_parameters {} on the playground zone, 2026-11-08, came back without the field, in the write's response and when read. So a rule whose action takes no parameters has none, sent or read, which action_parameters?: never says.`,
};

/**
 * Operations that a request with `dry_run: true` only validates, answering with a `null` result,
 * by `METHOD /path`. Their result types keep that `null`, and `send` leaves it out of a request
 * that isn't a dry run. Their `dry_run` says so, and a dry run of a rule's create and update
 * returned `result: null` on 2026-11-08. A ruleset's DELETE answers 204 either way. An entry that
 * isn't generated, has no boolean `dry_run` or no `null` result stops generation.
 */
export const DRY_RUNS: readonly string[] = [
	`POST ${AOZ}/rulesets`,
	`PUT ${AOZ}/rulesets/phases/{ruleset_phase}/entrypoint`,
	`PUT ${AOZ}/rulesets/{ruleset_id}`,
	`POST ${AOZ}/rulesets/{ruleset_id}/rules`,
	`DELETE ${AOZ}/rulesets/{ruleset_id}/rules/{rule_id}`,
	`PATCH ${AOZ}/rulesets/{ruleset_id}/rules/{rule_id}`,
];

const REPLACED_BY_V2 = 'Replaced by the generally available /v2/ route, whose group takes this name.';
const USE_SINGULAR_PATH = 'Its description says to use the singular /zones/{zone_id}/subscription path instead.';

/**
 * Operations the spec marks `x-fern-ignore` that stay out, by `METHOD /path`, each
 * with the reason. The mark says nothing about whether an operation works, and
 * Libreflare calls one, so an operation that isn't deprecated is generated unless
 * it's listed here. An entry that no longer matches stops generation.
 */
export const EXCLUDED_IGNORED: Readonly<Record<string, string>> = {
	'GET /accounts/{account_id}/cloudforce-one/requests/constants': REPLACED_BY_V2,
	'GET /accounts/{account_id}/cloudforce-one/requests/quota': REPLACED_BY_V2,
	'GET /accounts/{account_id}/cloudforce-one/requests/types': REPLACED_BY_V2,
	'PUT /zones/{zone_id}/subscriptions': USE_SINGULAR_PATH,
	'DELETE /zones/{zone_id}/subscriptions': USE_SINGULAR_PATH,
};

/**
 * Routes that a product's operations can also be reached by, as `alias: original`, where each
 * is the start of a path. The spec hides the alias's operations and names them apart, so one is
 * left out for the operation at the same place under the original. Generation stops when that
 * one isn't generated, or takes or answers something else, or needs other permissions, and when
 * an alias has none left.
 */
export const ALIASED_ROUTES: Readonly<Record<string, string>> = {
	// Named as Stream's with `-media-alias`. GET /media answered as GET /stream did on the
	// playground account, 403, 10002, "Cloudflare Stream not enabled", 2026-12-18.
	'/accounts/{account_id}/media': '/accounts/{account_id}/stream',
};

const COMPATIBLE_AI_API =
	"Hidden, and the spec names neither the group nor the method. Its description makes it Workers AI's OpenAI- or Anthropic-compatible API, which no generated operation reaches.";

const SETTING_ID_REACHES_IT =
	"The spec names neither the group nor the method. zones.settings.get and edit reach the same URL with setting_id 'nel', as their setting_id takes any string.";

/**
 * Operations the spec gives no group or method name that stay out, by `METHOD /path`, each
 * with the reason. Forge would name such an operation by its `operationId` outside any
 * group, which has no import path, so one that isn't listed stops generation, and so does
 * an entry that no longer matches one.
 */
export const UNNAMED_OPERATIONS: Readonly<Record<string, string>> = {
	'GET /zones/{zone_id}/settings/nel': SETTING_ID_REACHES_IT,
	'PATCH /zones/{zone_id}/settings/nel': SETTING_ID_REACHES_IT,
	'POST /accounts/{account_id}/ai/v1/chat/completions': COMPATIBLE_AI_API,
	'POST /accounts/{account_id}/ai/v1/embeddings': COMPATIBLE_AI_API,
	'POST /accounts/{account_id}/ai/v1/messages': COMPATIBLE_AI_API,
	'POST /accounts/{account_id}/ai/v1/responses': COMPATIBLE_AI_API,
};

export interface OperationRename {
	/** The spec's name, as `group.method` in its own spelling. Generation stops once the spec names it otherwise. */
	from: string;
	/** The new name, spelt the same way. */
	to: string;
	reason: string;
}

const SERVES_ZONES =
	"The group's `account-` dates from before the account and zone routes were merged, and the route serves both. The new name is the official SDK's, where it has one.";
const VALIDATES =
	'Besides its `account-` group, as above, its method names a verb it does not do: it validates, by POST. The new name is the official SDK\'s.';

const CLOUDFORCE_REQUESTS = '/accounts/{account_id}/cloudforce-one/requests';
const NAMED_AS_V2 =
	'Hidden in the spec, which gives it the name of the generally available /v2/ operation that replaces it. The new name follows the `legacy` groups the spec has for other Cloudforce One routes.';
const BESIDE_V1 = 'Hidden v1, as the operations named as their /v2/ ones are, so it joins them in `legacy`. /v2/ has no delete.';

function renames(
	reason: string,
	entries: readonly (readonly [key: string, from: string, to: string])[],
): [key: string, rename: OperationRename][] {
	return entries.map(([key, from, to]) => [key, { from, to, reason }]);
}

/** Entries by key, stopping on a key given twice, which would otherwise keep only the last. */
export function byKey<T>(table: string, entries: readonly (readonly [key: string, value: T])[]): Record<string, T> {
	const record: Record<string, T> = {};
	for (const [key, value] of entries) {
		if (Object.hasOwn(record, key)) {
			throw new Error(`${table} gives ${key} twice`);
		}
		record[key] = value;
	}
	return record;
}

/**
 * New names, by `METHOD /path`, for names the spec gets wrong. Names otherwise come
 * from the spec's `x-fern-sdk-group-name` and `x-fern-sdk-method-name`, as in cf.
 * An entry whose operation is gone, or that the spec now names otherwise, stops
 * generation, so an upstream fix retires it.
 */
export const OPERATION_RENAMES: Readonly<Record<string, OperationRename>> = byKey('OPERATION_RENAMES', [
	[
		'POST /accounts/{account_id}/email-security/investigate/{investigate_id}/move',
		{
			from: 'email-security.investigate.move.create',
			to: 'email-security.investigate.move-one',
			reason:
				'Hidden, and its own name needs a group named `move` beside the visible method of that name, which moves messages in bulk.',
		},
	],
	...renames(SERVES_ZONES, [
		[`POST ${AOZ}/custom_pages/assets`, 'custom-pages.account-assets.create', 'custom-pages.assets.create'],
		[`DELETE ${AOZ}/custom_pages/assets/{asset_name}`, 'custom-pages.account-assets.delete', 'custom-pages.assets.delete'],
		[`GET ${AOZ}/custom_pages/assets/{asset_name}`, 'custom-pages.account-assets.get', 'custom-pages.assets.get'],
		[`GET ${AOZ}/custom_pages/assets`, 'custom-pages.account-assets.list', 'custom-pages.assets.list'],
		[`PUT ${AOZ}/custom_pages/assets/{asset_name}`, 'custom-pages.account-assets.update', 'custom-pages.assets.update'],
		[`GET ${AOZ}/custom_pages/{identifier}`, 'custom-pages.account-custom-pages.get', 'custom-pages.get'],
		[`GET ${AOZ}/custom_pages`, 'custom-pages.account-custom-pages.list', 'custom-pages.list'],
		[`PUT ${AOZ}/custom_pages/{identifier}`, 'custom-pages.account-custom-pages.update', 'custom-pages.update'],
		[
			`POST ${AOZ}/custom_pages/preview_tokens`,
			'custom-pages.account-custom-pages.preview-tokens.create',
			'custom-pages.preview-tokens.create',
		],
		[`GET ${AOZ}/logpush/datasets/{dataset_id}/fields`, 'logpush.account-datasets.fields.get', 'logpush.datasets.fields.get'],
		[`GET ${AOZ}/logpush/datasets/{dataset_id}/jobs`, 'logpush.account-datasets.jobs.get', 'logpush.datasets.jobs.get'],
		[`POST ${AOZ}/logpush/jobs`, 'logpush.account-jobs.create', 'logpush.jobs.create'],
		[`DELETE ${AOZ}/logpush/jobs/{job_id}`, 'logpush.account-jobs.delete', 'logpush.jobs.delete'],
		[`GET ${AOZ}/logpush/jobs/{job_id}`, 'logpush.account-jobs.get', 'logpush.jobs.get'],
		[`GET ${AOZ}/logpush/jobs`, 'logpush.account-jobs.list', 'logpush.jobs.list'],
		[`PUT ${AOZ}/logpush/jobs/{job_id}`, 'logpush.account-jobs.update', 'logpush.jobs.update'],
		[`POST ${AOZ}/logpush/ownership`, 'logpush.account-ownership.create', 'logpush.ownership.create'],
		[`POST ${AOZ}/logpush/ownership/validate`, 'logpush.account-ownership.validate.create', 'logpush.ownership.validate'],
		[`POST ${AOZ}/monetization`, 'monetization.account-eligibility.check', 'monetization.eligibility.check'],
		[`GET ${AOZ}/monetization`, 'monetization.account-eligibility.get', 'monetization.eligibility.get'],
		// Beside `tags.resources.list`, which lists the tagged resources: these read and write the tags
		// of the account or zone named.
		[`DELETE ${AOZ}/tags`, 'tags.account-resources.delete', 'tags.resources.delete'],
		[`GET ${AOZ}/tags`, 'tags.account-resources.get', 'tags.resources.get'],
		[`PUT ${AOZ}/tags`, 'tags.account-resources.update', 'tags.resources.update'],
		[`GET ${AOZ}/waiting_rooms`, 'waiting-rooms.account-waiting-rooms.list', 'waiting-rooms.list'],
	]),
	...renames(NAMED_AS_V2, [
		[`GET ${CLOUDFORCE_REQUESTS}/{request_id}`, 'cloudforce-one.requests.get', 'cloudforce-one.requests.legacy.get'],
		[`POST ${CLOUDFORCE_REQUESTS}`, 'cloudforce-one.requests.list', 'cloudforce-one.requests.legacy.list'],
		[`POST ${CLOUDFORCE_REQUESTS}/new`, 'cloudforce-one.requests.create', 'cloudforce-one.requests.legacy.create'],
		[`PUT ${CLOUDFORCE_REQUESTS}/{request_id}`, 'cloudforce-one.requests.update', 'cloudforce-one.requests.legacy.update'],
	]),
	...renames(BESIDE_V1, [
		[`DELETE ${CLOUDFORCE_REQUESTS}/{request_id}`, 'cloudforce-one.requests.delete', 'cloudforce-one.requests.legacy.delete'],
	]),
	...renames(VALIDATES, [
		[
			`POST ${AOZ}/logpush/validate/destination/exists`,
			'logpush.account-validate.destination-exists-delete',
			'logpush.validate.destination-exists',
		],
		[`POST ${AOZ}/logpush/validate/destination`, 'logpush.account-validate.destination.delete', 'logpush.validate.destination'],
		[`POST ${AOZ}/logpush/validate/origin`, 'logpush.account-validate.origin.create', 'logpush.validate.origin'],
	]),
]);

/**
 * Pagination the spec's shape can't decide, by `METHOD /path`. Some pages hold more
 * than one array, or hold it further down than the shape is read, and the override names
 * the one that is paged. Others declare a cursor that only an empty one on the first
 * request starts, and page by number otherwise, so the override names the cursors to
 * follow when the caller sends one. A few have a `total_count` that doesn't count the list,
 * and the override says so with `counts: false`. An entry whose operation is gone, now states
 * its own pagination, or no longer has that array or a cursor stops generation, as does one
 * with `counts: false` whose `total_count` no longer says so in its description.
 */
export const PAGINATION_OVERRIDES: Readonly<Record<string, Pagination>> = {
	// It pages the applications of the policy's account, beside the counts of other accounts, as its
	// description says and the playground account's 3 did with per_page=1, 2026-12-18.
	'GET /accounts/{account_id}/access/policies/{policy_id}/usage': { kind: 'page', items: 'apps' },
	// Its array is two levels down. Not called: the route got 404 on the playground account, 2026-11-25.
	'GET /accounts/{account_id}/d1/insights/recommendations': {
		kind: 'cursor',
		items: 'recommendations.items',
		param: 'cursor',
		next: 'next_cursor',
	},
	// Its total_count is only the page's count, and its per_page the one asked for, as their
	// descriptions say, so either would end the list early. The playground account has no devices,
	// and answered both as 0, 2026-12-22.
	'GET /accounts/{account_id}/devices/logs/posture': { kind: 'page', counts: false },
	// Their total_count is deprecated and always 0, as its description says, which would end the
	// list at its first page. Not called: the playground account has no Email Security, 403, 4119,
	// 2026-12-22.
	'GET /accounts/{account_id}/email-security/investigate/bulk': { kind: 'page', counts: false },
	'GET /accounts/{account_id}/email-security/investigate/bulk/{job_id}/messages': { kind: 'page', counts: false },
	// It pages its statements, beside its payouts, by the cursor in result_info. Not called: the
	// playground account got 403, "account is not entitled", 2026-12-08.
	'GET /accounts/{account_id}/pay-per-use/publisher/balance': { kind: 'cursor', items: 'statements', param: 'cursor', next: 'cursor' },
	'GET /radar/bgp/hijacks/events': { kind: 'page', items: 'events' },
	'GET /radar/bgp/leaks/events': { kind: 'page', items: 'events' },
	// Without a cursor, the API pages by number and sends no cursor back. With one, even
	// empty, it refuses a page number beside it, 9241. `prev_cursor` goes back, and the
	// first page has none (live, 2026-11-20).
	'GET /zones/{zone_id}/dns_records': {
		kind: 'page',
		cursors: [
			{ param: 'cursor', next: 'cursor' },
			{ param: 'prev_cursor', next: 'prev_cursor' },
		],
	},
};

/** A value an enum can have. */
export type EnumValue = string | number | boolean;

/**
 * One way to call an operation: the parameters of its group it takes, and which of them it needs.
 * On an account-or-zone route, it can run against one of them only, and take a body of its own.
 */
export interface RequestVariant {
	/** Whether it runs against the account, with `account_id`, or the zone, with `zone_id`. */
	scope?: 'account' | 'zone';
	takes?: readonly string[];
	requires?: readonly string[];
	/**
	 * The values an enum parameter takes this way: as `only` says, or all but those `not` names, of
	 * its enum or of the enum the spec's schema `model` names, which its enum holds.
	 */
	values?: Readonly<Record<string, ({ only: readonly EnumValue[] } | { not: readonly EnumValue[] }) & { model?: string }>>;
	/** The body it takes, as the spec's schema of this name, one of the body's alternatives. */
	body?: string;
}

export interface RequestVariants {
	/** What was observed, and when, or what the spec says where it wasn't tried. */
	evidence: string;
	variants: readonly RequestVariant[];
}

/** Variants that each take one group of parameters, optionally, and none of the others. */
function exclusive(evidence: string, ...groups: (readonly string[])[]): RequestVariants {
	return { evidence, variants: groups.map((takes) => ({ takes })) };
}

const RADAR_DATES: RequestVariants = {
	evidence:
		'GET /radar/annotations with dateRange beside dateStart and dateEnd got 400, 2001, "dateRange cannot be used together with dateStart and dateEnd", and with dateStart alone 400, "The dateEnd must be after dateStart", 2026-11-20. Each listed operation says dateRange is mutually exclusive with dateStart and dateEnd, which go together.',
	variants: [{ takes: ['dateRange'] }, { takes: ['dateStart', 'dateEnd'], requires: ['dateStart', 'dateEnd'] }],
};

const RADAR_CVE_DATES = exclusive(
	'GET /radar/cves and /radar/cves/{cve_id}/epss with dateRange beside dateStart, dateEnd or both got 400, 2001, "dateRange cannot be used together with dateStart and dateEnd", and either date alone, or both, answered 200, 2026-12-07. Each says dateRange is mutually exclusive with them.',
	['dateRange'],
	['dateStart', 'dateEnd'],
);

const MODEL_KINDS = exclusive(
	'GET /ai/catalog/models and /accounts/{id}/ai/models with modality beside task got 400, 7003, "Specify task or modality, not both", 2026-12-18, and both answered 200 to either alone. Each says not to combine it with the other.',
	['modality'],
	['task'],
);

const TAGGED_RESOURCES: RequestVariants = {
	evidence: `${TAG_SCOPES} A worker version got 444 without its worker_id, as did the ID beside a worker or a zone.`,
	variants: [
		{
			scope: 'account',
			takes: ['resource_type', 'worker_id'],
			requires: ['worker_id'],
			values: { resource_type: { model: 'resource-tagging_account_resource_type', only: ['worker_version'] } },
		},
		{
			scope: 'account',
			takes: ['resource_type'],
			values: { resource_type: { model: 'resource-tagging_account_resource_type', not: ['worker_version'] } },
		},
		{
			scope: 'zone',
			takes: ['resource_type', 'access_application_id'],
			requires: ['access_application_id'],
			values: { resource_type: { model: 'resource-tagging_zone_resource_type', only: ['access_application_policy'] } },
		},
		{
			scope: 'zone',
			takes: ['resource_type'],
			values: { resource_type: { model: 'resource-tagging_zone_resource_type', not: ['access_application_policy'] } },
		},
	],
};

const SCIM_IDS = (others: string): string =>
	`Each of cf_resource_id and idp_resource_id says it's mutually exclusive with the other, ${others}. Not called: the playground account has no Access, 2026-11-20.`;

/**
 * Query parameters that exclude or require each other, by `METHOD /path`, with the evidence. A
 * parameter that a variant names is in the operation's group, and the request type is a union of
 * the variants, each giving the group's other parameters `?: never`. On an account-or-zone route,
 * variants can each run against the account or the zone, and each take a body of its own.
 * `paginate` refuses a request that sets a parameter the one it moves on excludes, before sending
 * it. An entry whose operation isn't generated, or that names a parameter it doesn't take, an enum
 * value or model it doesn't have, or a body that isn't one of its alternatives or beside an exclusive
 * body, stops generation, as does one whose scopes or bodies only some variants have, or that scopes
 * one side only.
 */
export const REQUEST_VARIANTS: Readonly<Record<string, RequestVariants>> = byKey('REQUEST_VARIANTS', [
	[
		'GET /accounts/{account_id}/access/identity_providers/{identity_provider_id}/scim/groups',
		exclusive(SCIM_IDS('and with name'), ['cf_resource_id'], ['idp_resource_id'], ['name']),
	],
	[
		'GET /accounts/{account_id}/access/identity_providers/{identity_provider_id}/scim/users',
		exclusive(SCIM_IDS('and with username, email and name'), ['cf_resource_id'], ['idp_resource_id'], ['username', 'email', 'name']),
	],
	['GET /accounts/{account_id}/ai/models', MODEL_KINDS],
	[
		'GET /accounts/{account_id}/dex/devices/{device_id}/isps',
		exclusive(
			'page and cursor each say they are mutually exclusive with the other, and result_info declares no cursor to follow. Not called: the playground account has no DEX, 2026-11-20.',
			['page'],
			['cursor'],
		),
	],
	[
		'GET /accounts/{account_id}/tags/suggestions',
		{
			evidence:
				'kind=value without a key got 400, 1036, "Invalid selected key for value suggestions", and kind=key with one 400, 1034, on the playground account, 2026-12-18. kind=value with a key, even an empty one, and kind=key alone answered 200.',
			variants: [
				{ takes: ['kind'], values: { kind: { only: ['key'] } } },
				{ takes: ['kind', 'key'], requires: ['key'], values: { kind: { only: ['value'] } } },
			],
		},
	],
	[
		'GET /accounts/{account_id}/workflows/{workflow_name}/instances',
		exclusive(
			'cursor says it is mutually exclusive with page, which is deprecated. Not called: the playground account has no workflows, 2026-11-20.',
			['page'],
			['cursor'],
		),
	],
	[
		'GET /accounts/{account_id}/workers/durable_objects/namespaces/{id}/export',
		{
			evidence:
				'Neither an ID nor a name, a name without its jurisdiction, and bookmark beside timestamp each got 400, "Bad request", on the playground account, 2026-12-16. An ID answered 200 with any name and jurisdiction beside it, which it ignored, and so did a name with its jurisdiction, each with a bookmark, a timestamp or neither.',
			variants: ['bookmark', 'timestamp'].flatMap((asOf) => [
				{ takes: ['durable_object_id', 'durable_object_name', 'jurisdiction', asOf], requires: ['durable_object_id'] },
				{ takes: ['durable_object_name', 'jurisdiction', asOf], requires: ['durable_object_name', 'jurisdiction'] },
			]),
		},
	],
	['GET /ai/catalog/models', MODEL_KINDS],
	...[
		'/radar/annotations',
		'/radar/annotations/outages',
		'/radar/annotations/outages/locations',
		'/radar/bgp/hijacks/events',
		'/radar/bgp/leaks/events',
		'/radar/traffic_anomalies',
		'/radar/traffic_anomalies/locations',
	].map((path) => [`GET ${path}`, RADAR_DATES] as const),
	...['/radar/cves', '/radar/cves/{cve_id}/epss'].map((path) => [`GET ${path}`, RADAR_CVE_DATES] as const),
	[
		'GET /zones/{zone_id}/custom_hostnames',
		exclusive(
			"Each of hostname, hostname.exact, hostname.startsWith, hostname.contain and id says it can't be used with the others. Not called: the playground zone has no SSL for SaaS, 403, 1404, 2026-11-20.",
			['hostname'],
			['hostname.exact'],
			['hostname.startsWith'],
			['hostname.contain'],
			['id'],
		),
	],
	[
		'GET /zones/{zone_id}/dns_records',
		exclusive(
			'A page number beside cursor or prev_cursor got 400, 9241, "Supply either cursor or a nonempty prev_cursor once, without page.", on the playground zone, 2026-11-20. Each says it is mutually exclusive with the others.',
			['page'],
			['cursor'],
			['prev_cursor'],
		),
	],
	[`GET ${TAGS}`, TAGGED_RESOURCES],
	[`DELETE ${TAGS}`, TAGGED_RESOURCES],
	[
		`PUT ${TAGS}`,
		{
			evidence: TAG_SCOPES,
			variants: [
				{ scope: 'account', body: 'resource-tagging_set_tags_request_account_level' },
				{ scope: 'zone', body: 'resource-tagging_set_tags_request_zone_level' },
			],
		},
	],
]);
