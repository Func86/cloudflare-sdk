# @libreflare/cloudflare-sdk

A small, always-current Cloudflare API client, generated the way the [cf CLI](https://github.com/cloudflare/cf)
generates its commands: the `openapi.json` of a pinned [cloudflare/api-schemas](https://github.com/cloudflare/api-schemas)
commit, prepared, normalized by `forge normalize`, and run through a Forge plugin.

```sh
npm install @libreflare/cloudflare-sdk
```

## Usage

An operation is a plain object you import. A client sends it. Nothing else reaches the bundle.

```ts
import { createClient } from '@libreflare/cloudflare-sdk';
import { list } from '@libreflare/cloudflare-sdk/workers/deployments';

const cf = createClient({ token, headers: { 'api-version': '2026-11-07' } });

const { deployments } = await cf.send(list, { account_id, script_name }); // the envelope's `result`
const page = await cf.page(list, { account_id, script_name, per_page: 10 }); // { items, result, resultInfo }
for await (const deployment of cf.paginate(list, { account_id, script_name })) {
	// every item of every page, with no trailing request when the last page is known
}
```

- Field names are the wire names, with no renaming or runtime conversion.
- A request is one object: path, query and header parameters, plus a `body` field for the payload.
- An operation for an account or a zone, such as `rulesets.list`, takes `account_id` or `zone_id`: `{ zone_id }` sends it
  to `/zones/{zone_id}/rulesets`. Its request type is `AccountOrZone & { ... }`, so a request with both or neither is a
  compile error, and a `TypeError` without types. A type made from it with `Omit` or `Pick` loses that rule, as it does
  for any union, so type a helper's scope as `AccountOrZone`. Where the account and the zone take different requests,
  as for `tags.resources.get`, `delete` and `update`, narrow such a scope first, by `scope.zone_id === undefined`.
- `send` returns `undefined` when a success leaves out `result`, though result types don't say so. 1,302 of the 3,004
  success envelopes declare `result` optional, mostly through shared base schemas, and adding `| undefined` would make
  nearly half of all calls check for a case not seen live. The official SDK types it the same way.
- A ruleset write that takes `dry_run`, such as `rulesets.create`, returns what it changed, or `null` with
  `dry_run: true`, which only validates. With a `dry_run` that may be either, such as an optional `true` or a
  `boolean`, it's both. Such an operation is a `DryRunOperation`, listed in `DRY_RUNS` in `generator/patches.ts`. Its
  result type, such as `CreateResult`, keeps the `null`, so it holds wherever the operation is passed as an
  `Operation`; `send` leaves it out of a request whose `dry_run` is left out or `false`. A helper that builds such a
  request types it as `CreateRequest & { dry_run?: false }` to keep that.
- Types are importable from `@libreflare/cloudflare-sdk/types/<prefix>`, such as `types/workers`.
- An operation's doc comment lists the API token permissions and the OAuth scopes it takes, as the spec gives them. Any
  one of either list is enough. Where an account and a zone take different ones, it lists each: `logpush.jobs.list`
  takes `account-logs.write` on an account and `logs.write` on a zone. With no such line, an operation may need none, or
  may not take OAuth, as the spec doesn't say which.
- The scopes are on the operation too, as `oauthScopes`, by the IDs that `iam.oauth-scopes.list` returns.
  `missingScopes` compares them with a login's, and an `ApiError` with status 403 has those of the account or the zone
  called:

  ```ts
  // [['logs.write', 'observability.write']], any one of which would do, or [] with nothing known to be missing.
  const missing = missingScopes({ account: [getEntitlements], zone: [listJobs, createJob] }, grantedScopes);
  ```

  Give each operation under what it's called on, even where it lists the same scopes for both, as a new version can list
  them apart.

  Use them to ask for a scope or to explain a failure, rather than to refuse a call or to promise that one will work.
  Few of the spec's lists were checked live, and a ruleset's has the scopes of every phase, so `logs.write` alone meets
  it on a zone, though it may not be enough for the phase of a WAF rule. A 403 can have another cause, such as the
  user's role. The lists don't say which scope grants the least, either.
- `paginate` only accepts paginated operations, so calling it on anything else is a compile error. It throws a
  `TypeError` on a response that isn't a page, such as CSV, rather than looking like an empty list.
- Failures throw `ApiError` (with `status`, `errors`, `messages`) or `ApiConnectionError`. `errors` keeps what the server
  said in any shape: strings, objects with no `message`, and a failure under `error`, `message` or `msg`. An entry's
  `message` is only text the server sent, so an entry such as `{ code, detail }` has none, and the error's own message
  shows it as JSON. An entry's `source.pointer` names the field a validation error is about, such as
  `/rules/0/action`. An entry leaves out a `message` or `documentation_url` that isn't a string, a `code` that isn't a
  number or a string, a `source` that isn't an object, and a `pointer` in it that isn't a string; `body` keeps the
  response as sent. A test can make an `ApiError` from a status and body alone: `new ApiError({ status: 403 }, body)`.
- `ApiError` also covers a 2XX whose body should be JSON and isn't, such as a proxy's HTML page, and a failed envelope
  from an operation that answers in another format or with no content. `ApiConnectionError` also covers a response that
  breaks off or times out while it's read.
- An operation that can answer in several formats returns a union, so narrow it: `screenshot` gives a `Uint8Array` for
  an image. A call's `headers` can ask for a format, such as `{ accept: 'text/csv' }`.
- Server-sent events, which `queues.metrics.get` sends when asked for `text/event-stream` and a Browser Run script
  can return, come back as a `ReadableStream` to read as they arrive. `timeoutMs` stops applying once it's returned,
  and the call's `signal` ends it.
- Headers apply from least to most specific: the client's, then the operation's `accept` and content type, then the
  request's header fields, then the call's `headers`. A form always leaves its content type to `fetch`, which adds the
  boundary.
- A path or query parameter goes in as it is, such as an R2 or KV key or a name to filter by, and the runtime encodes
  it. Where a doc comment says to encode one, as the spec's do for those keys and the `name` of
  `accounts.tokens.permission-groups.list`, that's for a URL written by hand: encoded twice, it's another value. An
  exception is text that joins several values, each encoded before, with commas, such as Page Shield's `urls`. The name
  of a Worker's secret goes in as it is too, but one with a character that's encoded, such as a space or a slash, also
  needs `url_encoded: true`, as the API otherwise looks for the encoded name.
- A path parameter with a `.` or `..` segment throws `TypeError` before any request, because URL parsing would resolve
  it against the route and reach another endpoint.
- `maxRetries` waits as long as `Retry-After` says, in seconds or as a date, up to 60 s, and `0` retries at once. A
  longer wait throws the failure at once, with the header in `error.headers`. Without one, or with a date that has
  passed, the wait doubles from 0.5 s, up to 8 s.
- `timeoutMs` bounds each attempt, not the waits between them. A call's `signal`, such as `AbortSignal.timeout(10_000)`,
  bounds the whole call.
- The `fetch` option is called as a plain function, so wrap a service binding's:
  `fetch: (input, init) => env.API.fetch(input, init)`. Passing `env.API.fetch` fails with "Illegal invocation".
- Two groups are named `default`, `zaraz.default` and `zero-trust.devices.profiles.default`, so they're their parent
  module's default export: `import zaraz from '.../zaraz'` gives only `zaraz.default`. Use `import * as` or a group's
  own path.
- A stream can be a raw body, and isn't retried, because it can only be read once. It's also sent without a
  `Content-Length`, so give an operation that asks for one, such as `cloudforce-one.requests.assets.multipart.upload`, a
  `Blob` or bytes, or in a Worker the readable side of a `FixedLengthStream`.
- Names are the spec's, as cf's commands are, not the official SDK's. On the roughly 2,500 routes both cover, about half
  of the names match. Most differences are in the group, such as `browserRun` for its `browserRendering`, and some in
  the method, such as `rulesets.rules.update` for its `rulesets.rules.edit`.

### Testing

`@libreflare/cloudflare-sdk/testing` gives a client that answers each operation from a handler, in place of the API:

```ts
import { ApiError } from '@libreflare/cloudflare-sdk';
import * as rulesets from '@libreflare/cloudflare-sdk/rulesets';
import { createMockClient, withResultInfo } from '@libreflare/cloudflare-sdk/testing';
import * as zones from '@libreflare/cloudflare-sdk/zones';

const cf = createMockClient()
	.on(rulesets.get, (request) => ruleset(request.ruleset_id)) // typed from the operation
	.on(zones.list, ({ page = 1 }) => withResultInfo(page === 1 ? [a, b] : [c], { page, total_pages: 2 }))
	.on(rulesets.replace, () => {
		throw new ApiError({ status: 409 }, { success: false, errors: [{ code: 20200, message: 'conflict' }] });
	});
```

- A handler is keyed by the operation object imported, and typed from its request and result. A mock function such as
  vitest's `vi.fn()` fits any operation. The mock is a `Client`, so the code under test takes it with no cast.
- The request is checked as the client checks it, whether or not a handler answers it, so a request with both
  `account_id` and `zone_id`, or a body JSON can't carry, still throws `TypeError`. The answer is read and paged by
  the client's own logic. Nothing goes over HTTP, so a call's `maxRetries` and `onResponse` do nothing, and its
  `headers` are only checked. A handler runs as the call is made, as `fetch` would, and the call's `signal` and
  `timeoutMs` end one still pending.
- A handler gets a copy of the request's fields, so a caller changing its request later doesn't change what was
  recorded. A nested `body` is still the caller's.
- A result given as it is is the whole list to `paginate`, which calls its handler once. `withResultInfo` answers one
  page, with the `result_info` that says whether another follows: a next cursor goes where the operation's `page.next`
  says, such as `{ cursors: { after } }` for `rulesets.list`. A list paged by number that takes cursors too, as
  `dns.records.list` does, reads one only when the request sets it, where its `page.cursors` say. The handler gets each
  page's `page`, `offset` or cursor in its request. The first page is as the caller gave it, and each later one a
  number, even for the few operations that declare it as text.
- What a handler throws, the call throws as it is, such as an `ApiError` of any status, or an `ApiConnectionError`. An
  `ApiError` with status 403 gets the operation's `oauthScopes`, as the client's has, unless the test gave it some.
- For an operation that can answer in another format, text or bytes is that format, so `paginate` refuses it as the
  client refuses a CSV response.
- A ruleset write's dry run answers `null`, and only a dry run does: another answer throws `TypeError`.
- An operation with no handler fails, naming it, and says when a handler answers a copy of it instead.

## Generating

```sh
npm install
npm run generate    # builds generator/sdk.wasm, downloads the pinned document, replaces generated/ when it succeeds
npm run update-spec # moves the pin to the newest spec commit, regenerates, and reports what changed
npm run build       # compiles src/ to dist/; the generated types import from it
npm run check:type
npm run lint        # ESLint with type information, and Knip for unused files, exports and dependencies
npm test
```

The package ships `generated/` as `npm run generate` wrote it. `npm publish` builds `dist/` and runs the type checks,
lint and tests first.

`npm run lint` runs Knip twice: over everything, and then over `src/` alone for exports that only tests or the
generator use, since only `src/` ships as code.

Forge comes from npm, pinned to the release cf pins. The spec is the `openapi.json` of a cloudflare/api-schemas commit,
as cf's has been since 2026-11-23. Forge's `openapi.forge.json` releases of it hide and leave unnamed the account-or-zone
operations from `0c348dc4` on.

`npm run update-spec` moves the spec to the newest commit, or to one given as `-- <sha>`. It first checks that the old
pin still generates `generated/` as it is, so the output's changes are the new spec's alone. Then it regenerates, prints
what the document and the output changed against the git index, and updates the README counts it can recount. The rest
of a bump stays by hand: the CHANGELOG, the patches and notes the changes touch, and the counts it lists.

| File | What it does |
| --- | --- |
| `generator/generate.ts` | Holds the pin, and pipes the document through `forge normalize` into the plugin |
| `generator/document.ts` | Loads the document, and fetches a commit's once into `.cache/` |
| `generator/update-spec.ts` | Moves the pin to a newer spec, regenerates, and reports what changed |
| `generator/prepare.ts` | Changes the document for what the plugin can't decide (see below) |
| `generator/patches.ts` | Spec corrections with evidence, pagination overrides, hidden and unnamed operations left out, renames, comma-separated lists |
| `generator/entry.ts` | The plugin's entry module, which `forge-plugin build` compiles |
| `generator/plugin/operations.ts` | Reads Forge's methods, including pagination inference |
| `generator/plugin/types.ts` | Prints Forge's types as TypeScript, with separate read and write variants |
| `generator/plugin/index.ts` | Writes each group's `index.js` and `index.d.ts`, and `_types/` |
| `generator/plugin/names.ts` | Finds names that need a look, for `_meta/report.json` |
| `generator/manifest.ts` | Lists the names a run changes against the last output |
| `generator/scope-changes.ts` | Groups the OAuth scopes a bump changes, for `npm run update-spec` |
| `generator/names.ts` | Lists the names the output changes against a commit, for release notes |
| `generator/conformance.ts` | Compares captured live response shapes with the spec |
| `src/index.ts` | The package's entry: the runtime's public names |
| `src/client.ts` | The hand-written runtime |
| `src/scopes.ts` | `missingScopes`, and which scopes an error names |
| `src/testing.ts` | The mock client for tests, `@libreflare/cloudflare-sdk/testing` |
| `src/media.ts` | How a media type is read, a rule the runtime and the generator share |
| `src/routes.ts` | The account-or-zone route prefix, which the runtime and the generator share |
| `eslint.config.mjs`, `knip.json` | Lint for simple mistakes, and for unused code and dependencies |

### What the generator decides

- **Pagination is inferred from the response shape.** Only 3 operations state it with `x-fern-pagination`. A GET with
  page, cursor or offset parameters paginates over `result`, or over the one array inside it. Anything ambiguous isn't
  paginated and is listed in `generated/_meta/report.json` (50 operations today). An override in `generator/patches.ts`
  decides what the shape gets wrong. `d1.insights.recommendations` keeps its array two levels down, at
  `recommendations.items`, `pay-per-use.publisher.balance.get` pages its `statements` beside its `payouts`, and
  `zero-trust.access.policies.usage.get` its `apps` beside other accounts' counts.
  `zero-trust.devices.posture.logs.list` says that its total is only the page's, and `email-security.bulk-actions.list`
  and `messages.list` that theirs is always 0, so their overrides have `counts: false`. `dns.records.list` pages by
  number, as its cursor starts only when the first request sends one, even empty. When the caller sends `cursor`, it
  follows that instead, as the API refuses a page number beside one, and when the caller sends `prev_cursor`, it goes
  back to the first page, which comes last.
- **`readOnly` fields get a separate input type,** `FooInput`, where they're optional. A value read from the API can
  still be sent back.
- **Lengths and ranges aren't typed.** The spec has 507 arrays with `minItems: 1`, such as R2's `actions`, but a type
  for a non-empty array, `[T, ...T[]]`, refuses an ordinary one, such as an array from `filter`, so every caller would
  need a cast or a check. The same goes for string lengths, patterns and number ranges. The API refuses what's out of
  range.
- **An operation with several formats is read by each response's content type.** 19 operations declare JSON and
  something else, so their result is a union. The 7 with a binary format send `Accept: */*`, as operations with no JSON
  do, including Browser Run's 2 script operations, which a patch lets return server-sent events too, as a script's
  `Response` keeps its content type. The 11 with a text format and the 1 other with server-sent events keep
  `application/json`, because some choose by `Accept`, such as CSV. The 15 SCIM operations ask for
  `application/scim+json`, the only JSON they declare. One operation declares several formats and no JSON,
  `cloudforce-one.threat-signals.feeds.getRaw`: it's read the same way, as `Uint8Array | string` for its XML and text,
  and a response with no content type, or with JSON, is read as XML is. The runtime and the generator sort media types
  by one rule, in `src/media.ts`.
- **A field declared in several `allOf` branches keeps what each says.** Envelopes often declare `result` more than
  once: a generic one never replaces a concrete one, and concrete ones combine. `images.list` keeps the base's
  `continuation_token` beside its `images`, and `rules.lists.*` keeps its list types over the base's "any object or
  array". The plugin checks pagination overrides with this rule, and the conformance checker repeats it on the raw
  schemas.
- **A query parameter named as a template is a pattern.** Images' `meta.<field>[<operator>]` is typed as any key
  matching `` `meta.${string}[${string}]` ``, such as `meta.status[eq]`, and each one given is sent.
- **Query parameters that exclude or require each other are a union,** where `REQUEST_VARIANTS` in
  `generator/patches.ts` names them, 21 operations for now; its entry for `tags.resources.update` gives each scope its
  body, as below. `dns.records.list` takes one of `page`, `cursor` and `prev_cursor`; `zero-trust.dex.isps.list` and
  `workflows.instances.list` one of `page` and `cursor`; `custom-hostnames.list` one hostname filter or `id`;
  `durable-objects.namespaces.export` a `bookmark` or a `timestamp`, for an object's ID, or its name and `jurisdiction`;
  `ai-gateway.models.list` and `ai-gateway.catalog.models.list` `modality` or its older name, `task`;
  `tags.suggestions.list` a `key` for suggestions of its values, and only then; SCIM's user and group lists one kind of
  lookup; 7 Radar operations, 5 of them lists, take `dateRange` or both `dateStart` and `dateEnd`, and `radar.cves.list`
  and `radar.cves.epss.get` take `dateRange`, or `dateStart`, `dateEnd` or both; and `tags.resources.get` and `delete`
  take `worker_id` for a `worker_version`, and `access_application_id` for an `access_application_policy`, and only
  then. Each variant gives the others' parameters `?: never`. `paginate` refuses, before sending anything and whatever
  the list's length, a request that sets a parameter the API refuses beside the page number or cursor it moves on, such
  as a cursor for `zero-trust.dex.isps.list`, which it pages by number; `client.page` reads one page of it. Each entry
  is added after reading its descriptions: a search for wordings such as "mutually exclusive" finds about as many
  parameters that exclude nothing, and Radar's other 96 generated operations with `dateRange` don't say theirs do.
- **A declared `Accept` or `Content-Type` parameter is a request field.** `r2.objects.put` takes the object's
  `Content-Type`, which otherwise defaults to the declared `application/octet-stream`, and 2 operations choose a format
  with `Accept`.
- **What the spec deprecates is `@deprecated`:** operations, parameters, fields and exported types. Where it deprecates
  one name of a route and not another, as `analytics.sql.accounts.post` beside `sql.query`, the comment names the one to
  use.
- **A declared 3xx that `fetch` doesn't follow is in the doc comment.** It throws an `ApiError`, as any status outside
  2xx does, though a caller may take it for success, so the comment says so, with the spec's description. 9 operations
  declare a 304: 7 GETs and `flagship.apps.ofrep.evaluateAll`, when the caller's `If-None-Match` or
  `If-Modified-Since` matches, such as `r2.objects.get`, and `pages.deploy-hooks.trigger`, when the branch's latest
  commit is already deployed.
- **An account-or-zone route takes `account_id` or `zone_id`.** The spec writes 77 routes, used by 133 operations, as
  `/{account_or_zone}/{account_or_zone_id}/...`, with a selector and an ID. Their request types take the account's or
  the zone's ID instead, as other operations do, and their docs show both routes. Each literal is marked
  `accountOrZone`, and the runtime fills the prefix only for a marked operation, so a hand-written one can still give
  the pair. Generation stops if the pair appears anywhere but at the start, if the selector takes anything but
  `accounts` and `zones`, or if the operation has its own `account_id` or `zone_id`. Where the account and the zone take
  different requests, `REQUEST_VARIANTS` gives each its own, with its `account_id` or `zone_id` in place of
  `AccountOrZone`: `tags.resources.get`, `delete` and `update` take the account's resource types and body with
  `account_id`, and the zone's with `zone_id`.
- **A cursor list ends when its cursor does.** An empty page can have more after it: KV documents this for deleted
  keys, and R2 does it for keys grouped by a delimiter.
- **A page list ends at the total `result_info` gives,** or at a short page when it states the page size. Where neither
  can be trusted, as `counts: false` says, it ends at an empty page. An offset list ends at `total_count`, which none of
  the 24 declares. Only `ai-search.items.chunks` declares `result_info` fields, `limit` and `total`, and
  `radar.cves.list` and `radar.zero-wire.briefings.list` a `totalCount` in their `result`, and the runtime doesn't read
  them. Otherwise either ends at an empty page, at the cost of one more request, because the API may cap the size asked
  for. A repeated page ends it only when there's no total, since two pages alike can be real data. A page list whose
  `offset` says it takes precedence over the page number is read by offset when the caller gives one: the mTLS and
  origin TLS certificate lists and `zones.hostnames.settings.tls.get`, and the 6 lists of load balancers, their
  monitors, monitor groups and pools, where an offset of 0 doesn't, and one moves on by the page size the API states, as
  it has to be a multiple of it. Others, such as `ssl.client-certificates.list`, keep the offset and move the page
  number on.
- **A binary field in a form is `Blob | string`,** whether it's inline or in a model, so a KV value can be text. A model
  is printed once, so generation stops if one with such a field is used in JSON, where it would need a variant.
- **A declared 204 is part of the result type.** 4 operations that answer in JSON add `undefined`.
- **A `result` beside other data isn't an envelope.** A response with `result` is unwrapped when it also declares
  `success`, `errors` or `messages`, or declares nothing else, as 9 operations such as `dns.records.delete` do.
  `url-scanner.scans.create` and `abuse-reports.create` declare `result` beside their data, the report's URL beside
  the scan's `uuid` and `"success"` beside the report's `abuse_rand`, so they return the whole body.
- **Data can have a `success` of its own.** A response outside the envelope whose JSON can have any key, and that
  declares no `success`, is marked `data`, such as a crawl record or a response AI Gateway logged. With a 2xx, its
  `success: false` is returned as it is, whatever is beside it, as every failure seen from these operations had another
  status. In other JSON it's a failure, as many responses outside the envelope declare a `success` and no `errors`, and
  in a file it's one only beside a list of `errors`.
- **A bare branch of a success is part of the result type.** `ai.models.list` with `format: 'openrouter'` answers with
  only `{ data }`. `send` and `page` return it, and `paginate` throws.
- **A form beside JSON is a `FormData`.** 3 operations declare both, such as `stream.watermarks.create`, where only a
  form can carry a file. Their `body` type adds `FormData`, which the runtime sends as a form, so that form's fields
  aren't typed. Other operations with several body formats reach the same result through the one generated.
- **An operation served from another host is left out.** K2's 9 data-plane operations declare
  `https://{stream_id}.k2.cloudflarestorage.com`, and the runtime would send them to the API's base URL.
- **A numeric path parameter takes a number or its text.** Other path parameters are strings, whatever model names them,
  but the 61 declared as integers or numbers, such as a Logpush `job_id`, also take the number the API sends as the ID.
  Text keeps an int64 above 2^53, or a decimal such as a Magic connector event's timestamp, exact.
- **Spec patches expire.** A patch whose defect has gone stops generation, so an upstream fix retires it. So does one
  for an operation that isn't generated, or a model that no generated one uses, as when the spec moves a route and
  leaves the defect at the old one, where the patch would still apply. So does a pagination override whose operation is
  gone, now states its own pagination, or no longer has the page parameter, the array or a cursor it names, or that has
  `counts: false` where the description of `total_count` no longer says that it doesn't count the list. So does a
  `REQUEST_VARIANTS` entry whose operation isn't generated, or that names a parameter it doesn't take, leaves out one it
  requires, or limits an enum to a value or model it doesn't have; that gives a body that isn't one of the body's
  alternatives, or one beside an exclusive body; or whose scopes or bodies only some variants have, or that scopes one
  side only. Besides those described elsewhere, patches require each ruleset rule's `action`, which the API rejects a
  rule without and the spec names as the discriminator, apart from an update that only moves a rule, by its `position`
  with no field of a rule beside it; take each rule's `action_parameters` from its action alone, as the API refuses any
  other key; give a header of a `block` rule's `response` or a `serve_error` rule one of `value` and `expression`, and
  an AI Gateway provider, or an update of one, an `aws_role` or a key, as the API refuses both; require the body of a
  Cloudforce One upload's part; let a ruleset's `rules` be absent, as an empty ruleset leaves them out, and a device
  profile's Split Tunnel and Local Domain Fallback lists be `null` where the API sends an empty one so; let
  `accounts.applications.list` take several `filter`s, as the API reads a repeated one; say that Builds keys builds by
  the version ID asked for; let a Browser Run script's result hold nested arrays; type the JSON of a crawl or batch
  record as the object or array it's parsed to; let a Worker's Google Cloud credential have no `service_account` or
  `scopes`, unless it has a `subject` to act as; make an Access target in a request have an `ip`, unless it's a
  `hostname` target, which has none; add the 3 fields a Logpush job has undeclared and stop a listed job from being
  `null`; require the `notificationUrl` of Stream's webhook body, which takes it or the `notification_url` that the spec
  hides from SDKs; give a patch of a Worker's latest version a body of its own, whose `env` entries can be `null` to
  remove one binding, as creating a version shares the body; require the `If-Match` that replacing a Browser Isolation
  watermark needs; let the tags route take a zone's resource types and body, and an Access policy's
  `access_application_id`; let only the GET of a Worker's Image Transformations setting be `null`, for a Worker with
  none of its own, as a PUT answers the setting it stored; make temporary R2 credentials take exactly one of
  `permission` and `actions`, and a device profile's Split Tunnel entry one of `address` and `host`, as the API refuses
  a request or an entry with neither or with both; and make a Worker's profile take a Durable Object's `actor_id` and
  `namespace_id` together or not at all, as the API refuses either alone. `RequestRule`, its `ResponseHeader`, R2's
  `TempAccessCredsRequest`, the Split Tunnel entries, that Google Cloud credential and Access's `TargetRequest` list
  their variants so that each declares `?: never` for the fields only others have, as `EXCLUSIVE_MODELS` in
  `generator/patches.ts` says. The six rule actions that take no parameters, such as `log`, have
  `action_parameters?: never`, though the API also accepts `{}`. Code can read `action_parameters` on any `RequestRule`
  or `ResponseRule`, but not on `Rule`, the base every variant shares, which no longer declares it. One action's rule is
  `Extract<ResponseRule, { action: 'rewrite' }>`, with that action's parameters.
- **A string described as a comma-separated list is a list,** sent joined with commas, where `COMMA_LISTS` in
  `generator/patches.ts` names it: Builds' `version_ids` and `external_script_ids` for now. Of the 54 query strings
  whose description says comma-separated, comma-delimited or separated by commas, each of the other 52 is added after
  reading its description, because some aren't plain lists: Workers' `tags` takes `tag:yes` pairs, a `status` can be
  `all`, and Page Shield's `urls` takes URLs encoded beforehand. The joining comma is sent encoded, as `%2C`, which
  Builds splits, as a live check showed.
- **Names come from the spec, apart from its mistakes.** `x-fern-sdk-group-name` and `x-fern-sdk-method-name` name 3,884
  of its 4,159 operations, and cf uses them too. They follow current product names, and a mistake in them shows in
  Cloudflare's own CLI. Forge would name the other 275 by their `operationId`, outside any group. 269 are hidden copies,
  on one account or one zone, of operations that take either, which stay out, as below. `UNNAMED_OPERATIONS` in
  `generator/patches.ts` leaves out the other 6: the 2 for the NEL setting, as `zones.settings.get` and `edit` reach
  them with `setting_id: 'nel'`, and the 4 hidden operations of Workers AI's OpenAI- and Anthropic-compatible API, under
  `/ai/v1`, which no generated operation reaches. Another operation without a name stops generation. A rename in
  `generator/patches.ts` fixes a mistake, with its reason, and stops generation once the spec names the operation
  otherwise. 33 are renamed, to the official SDK's names where it has them: an `account-` group from before account and
  zone routes were merged, such as `logpush.account-jobs` for `logpush.jobs`; Logpush validations named `delete` and
  `create`; 5 hidden Cloudforce One v1 request methods, 4 of which the spec names as the v2 ones that replace them,
  which move to `cloudforce-one.requests.legacy`, as the spec's other legacy Cloudforce One routes do; and the hidden
  Email Security move described below. Forge stops when two operations take one name, so a rename can't take another's.
  Every name passes three rules, which `npm test` checks: its verb is one its HTTP method does, apart from an RPC-style
  route such as `POST …/bulk/delete`, a read by POST whose body says what to read, such as `ai-audit.robots.bulkGet`,
  and a bulk method by POST whose body lists what it acts on, such as
  `email-security.sending-domain-restrictions.bulkDelete`; an account-or-zone route has no `account-` or `zone-` group;
  and a method doesn't repeat its group. `npm run generate` lists the names that break one in `_meta/report.json`, and
  prints the names it renamed or removed against the last output, which break the calls that import them. It compares
  names, so one that moves to another route is unchanged. A second run would print nothing, so for release notes
  `npm run names -- <git ref>` compares the output with a commit's, such as the last release's.

### What `prepare.ts` works around

A plugin only sees Forge's model, and each of these is lost before it runs. All were found by comparing the plugin's
output with a direct reading of the spec. No type check catches them, because the types only become weaker.

| In the spec | What Forge does | What `prepare.ts` does |
| --- | --- | --- |
| `required` beside a `oneOf`, beside an `allOf` for a property no branch declares, such as one only an `anyOf` in a branch has, or in a branch that doesn't declare the property, such as a `oneOf` branch of a schema that does, also within its `allOf` | Ignores it, so the field is optional | Restates it in a branch that declares the property (187 names) |
| A body it doesn't call `required`, though the schema of each of its formats requires a field, as `queues.create`'s does | Makes it optional, as OpenAPI does | Requires the body (141 operations) |
| `readOnly` only on the schema a `$ref` points at | Doesn't see it, and ignores keys beside a `$ref` | Wraps the reference in `allOf` with the flag and the schema's description (563 properties) |
| `deprecated` only on the schema a `$ref` points at, or on a branch of a property's `allOf` | The same, so the field has no `@deprecated` | Wraps the reference the same way, with the flag, or marks the property (62 properties) |
| `deprecated` only on a parameter's schema, as on most of `ai-gateway.logs.list`'s filters | Doesn't see it | Marks the parameter (26) |
| A property that is only a `$ref` in an `allOf`, as one with a `default` beside it is, such as the `match_type` of `network.routes.hostname.create` | Leaves out the description of the schema it refers to | Gives the property that description (122 properties) |
| `writeOnly` | Has no such flag | Stops requiring the field (21), also where a branch of its schema, or a schema built on it with `allOf`, requires it, so responses don't promise it |
| An operation's extensions, such as its token permissions and availability, where `x-forge-aliases` names it | Gives the method its alias's own extensions, of which ten state an availability and the rest none | Gives each alias those of the operation that it doesn't state (59) |
| `nullable` in one `allOf` branch, such as Pages' `latest_deployment` | Drops it, or intersects it away | Makes the `allOf` nullable (14), whether a property, an item or a map's values, as the official SDK types Pages' |

A spec patch exempts API Shield's `operation`, whose nullable branch only adds `features`: read as written, every
operation listed, created or read would be nullable. Any other named schema that would turn nullable as a whole stops
generation until a patch like that one decides it, because every use of it would change.

These apply to schemas wherever they're declared, including shared request bodies, and not to data such as examples,
some of which hold a schema. Forge 0.3.0 reads a `required` beside an `allOf` itself, as `rulesets.create`'s, which
requires `name`, `kind` and `phase`.

The `writeOnly` change is a trade-off: a request type no longer requires a field like `password`, and the API reports
that with a clear error. Fields with `x-stainless-skip`, such as `access.Tag.app_count`, are left out, as they are in cf.

Forge also has no `allowReserved`, which R2 object keys declare so that their slashes can stay literal.
`prepare.ts` names such parameters in an `x-sdk-literal-slashes` extension, which the plugin reads.

The spec gives an operation's name, hiding and availability twice, in Forge's own keys, such as `x-forge-skip`, beside
the Fern ones, such as `x-fern-ignore`, and `forge normalize` keeps Forge's. `prepare.ts` reads and writes the Fern
keys, so it moves Forge's onto them first, which keeps a rename or a hidden operation shown, and stops generation where
the two say different things.

### Hidden operations

The spec marks 879 operations `x-fern-ignore` without saying why, and Forge drops them. This generator removes the mark
unless there's a concrete reason not to, because the mark doesn't mean an operation is broken: Libreflare calls
`POST /secrets_store/stores`, which is one of them.

| Left out | Operations | Reason |
| --- | --- | --- |
| Deprecated | 380 | The spec marks them deprecated |
| Copies, on one account or one zone, of an operation that takes either | 213 | The operation that takes either is generated, as above, and its doc comment lists the token permissions and OAuth scopes of every copy, deprecated ones too, for an account and a zone apart where they differ |
| Stream's, under `/media` | 43 | Each is the operation at the same place under `/stream`, with the same request and result, named with `-media-alias`. `ALIASED_ROUTES` in `generator/patches.ts` leaves them out |
| For Terraform alone | 9 | `x-fern-audiences` names only Terraform |
| Workers AI's OpenAI- and Anthropic-compatible API, under `/ai/v1` | 4 | The spec names neither their group nor their method, so `UNNAMED_OPERATIONS` leaves them out, as above |
| `PUT` and `DELETE /zones/{zone_id}/subscriptions` | 2 | Documented as replaced by the singular `/zones/{zone_id}/subscription` |
| `cloudforce-one/requests/{constants,quota,types}` | 3 | Replaced by generally available `/v2/` routes, whose groups take these names |

The rest are generated, subject to the rule below. The last two rows are `EXCLUDED_IGNORED` in `generator/patches.ts`,
and an entry that no longer matches a hidden operation stops generation. So does a `/media` operation that differs from
its `/stream` one, as it may be the only way to make that call. `POST .../events/{event_id}/raw/{raw_id}` stays
in although it says "legacy", because it also says it has no direct replacement. The hidden single-message move is
renamed to `email-security.investigate.moveOne`, so it doesn't collide with the visible bulk
`email-security.investigate.move`. The hidden v1 Cloudforce One requests' `list`, `create`, `get` and `update`, which
the spec names as the v2 ones that replace them, move to `cloudforce-one.requests.legacy`, and so does their `delete`,
which v2 doesn't have.

None of these has been called against the live API. Since the spec doesn't say why they're hidden, some may turn out to
be unfinished.

### Operations with no declared response

28 operations, hidden or not, answer with a status like 200 and declare no content, only a description such as
`"200": { "description": "List of PIRs" }`. No type exists to generate, and the official SDK has none either. Only a
captured response could provide one, and nothing here uses them, so they're left out. They include 19 under
`cloudforce-one`, such as `priority-intelligence` and `binary/{hash}`.

`DELETE`s are the exception: 13 stay in as `void`, because a caller doesn't depend on the body and a failure still throws
`ApiError`. This is a rule rather than a list, so an operation comes back once Cloudflare describes its response, or once
a spec patch does, since patches run first.

## Findings

Measured on 2026-11-07, against `cloudflare` 7.1.0 and 7.4.0, spec `07fc9fa4` and Forge `0d187743`, unless an entry
gives its own date.

### Why not the official SDK

- **#2805 is a class of bug, not one bug.** 17 of the 18 operations using `V4PagePagination` read `result.items`,
  while the spec names the array something else. Confirmed live for `deployments`, `images`, `resources` (load
  balancer search) and `reports` (abuse reports). The other 13 are by the spec only.
- **Coverage.** 722 of the spec's 3,111 non-ignored operations have a path that appears nowhere in the 7.4.0 source,
  including 36 for Workers Builds. Libreflare hand-writes its `/builds/*` calls and types for this reason.
- **Freshness.** Five SDK releases since July, against several spec releases a day.
- **Binary responses and empty pages.** It types the screenshot result as only `{ success, errors }`, and ends a cursor
  list at the first empty page.

It isn't behind on everything: it handles streamed bodies, `.` or `..` path segments, multipart beside JSON, errors
outside the usual shape, the order of headers and a cap on its own backoff, as this package does.

### Size, on Libreflare's 38 operations

| | Official, tree-shaken | Official, full client | This package |
| --- | --- | --- | --- |
| Bundle, minified | 52.0 KB | 633 KB | 11.7 KB |
| Bundle, gzipped | 13.4 KB | 76.6 KB | 4.1 KB |
| Import + create client in Node, median | 2.6 ms | 38 ms | 1.2 ms |
| `tsc` files, consumer with 7 calls | 1,146 | not measured | 170 |
| `tsc` memory, same consumer | 231 MB | not measured | 68 MB |
| Package, gzipped | 7.3 MB | 7.3 MB | 1.0 MB |
| Package, files | 16,289 | 16,289 | 2,726 |

Libreflare's hand-kept resource list already avoids the official client's worst cost, so the bundle and cold-start
gains are modest in absolute terms. Coverage, correctness and not maintaining that list matter more.

The operations have had their OAuth scopes since 2026-12-16, after this table. On the 42 operations Libreflare had by
then, that took this package from 14.7 KB to 27.7 KB minified, and from 5.0 KB to 6.2 KB gzipped.

Import through direct group paths. `import * as workers` followed by `workers.deployments.list` compiles, but
esbuild keeps the whole nested group: 70.2 KB minified for those 42 operations, and 10.9 KB gzipped.

### Accuracy of the spec

The generated types are only as right as the spec, so this is the main risk. 13 read endpoints on a test account,
300 fields, by `generator/conformance.ts`:

- 7 fields have the wrong nullability, such as `zones[].owner.id` and `accounts[].settings.abuse_contact_email`.
- 27 fields are undeclared, such as `user.username` and `rulesets[].source`. A patch adds the 3 on a Logpush job,
  such as `filter`, which leaves 24.
- No required field was absent.
- The official SDK has the same gaps on the fields looked up there.

This is a small sample of one account. Six other endpoints couldn't be checked: three returned empty lists, two
needed permissions the test token lacks, and one needed a build, which was later read by hand, as Verified says.
Expect to write patches.

### Verified

- The issue's scenario against the live API: 2 deployments in 2 requests with `per_page: 1`. This ran on an earlier
  generator that read the spec directly, whose operation literals match the plugin's on all 3,110 routes both generate.
- `workerd` 2026-11-01 runs the runtime: pagination, multipart uploads, a form beside JSON, binary responses, a cancelled
  retry delay, a streamed body as far as `new Request`, the order of headers, failures in other formats, a body that
  breaks off, a `Retry-After` beyond 60 s or as a date, server-sent events read past a timeout, and Images' metadata
  filters. Node sends a streamed body to a local server with its real `fetch`.
- Read-only on the live API: the screenshot endpoint returns a PNG. `intel.dns.list` reads `start` and ignores both
  `start_end_params` forms tried. An R2 listing with a delimiter returns empty pages with cursors. Audit logs and R2 stop
  sending a cursor at the end of a list. `ai.models.list` with `format=openrouter` returns only `{ data }`.
  `GET /builds/builds/not-a-uuid` fails with `error` rather than `errors`. `builds.versions.get` with 10 version IDs
  keys each build by the version ID asked for, and no build has a `worker_version_id`. An empty list is `[]` from Rules
  Lists, account Logpush jobs and Builds triggers, and `{ reports: null }` from abuse reports, which a patch types.
- Read-only on the live API on 2026-11-12, against spec `debf614f`: a module Worker's content is `multipart/form-data`,
  which `formData()` splits into its modules.
- DNS records on a test zone on 2026-11-20, against spec `3dc49274`: a list without a cursor pages by number and sends
  no cursor back, and one with an empty `cursor` pages by cursor until a page leaves it out. `prev_cursor` goes back
  until the first page, which has none, and an empty one is refused. A page number beside a cursor gets 400, 9241.
- Writes on a test account on 2026-11-20: patching a Worker's latest version with a `null` entry in `env` removed that
  binding and kept the other. Temporary R2 credentials asked for with neither `permission` nor `actions`, or both, got
  400, 10040, and either alone got past that.
- Profiles of a Worker version on a test account on 2026-11-25: `actor_id` alone and `namespace_id` alone got 400,
  10004. Both or neither got past that.
- Email sends on a test account on 2026-11-25, with made-up addresses: with no `to`, `cc` or `bcc`, or with no `text` or
  `html`, they got 400, 10001. `to` or `bcc` with `text`, and `cc` with `html`, got past that to 400, 10202.
- A Worker's Image Transformations setting on a test account on 2026-12-02: the GET was `null` before a PUT and after a
  DELETE, which answered `null` too, and a PUT answered the setting it stored. A PUT of the GET's result, with its `id`,
  got 400, 10014.
- Split Tunnel entries of a device profile on a test account on 2026-12-03: neither `address` nor `host`, or both, got
  400, 2049, and either alone was stored. An unknown key was dropped.
- Tunnel hostnames on a test account on 2026-12-04: `/tunnels/{tunnel_id}/hostnames` answered 404 without a body for a
  cloudflared tunnel and a Mesh node. `/warp_connector/…/hostnames` listed the Mesh node's and refused the cloudflared
  tunnel, 1002, as `/warp/…/hostnames` refused both.
- Subscriptions on a test account on 2026-12-04: `accounts.subscriptions.get` paged through the account's 4 with
  `per_page: 1`, each page stating `total_pages`, and a page past the end was empty.
- Query parameters on a test account on 2026-11-20: Radar refuses `dateRange` beside `dateStart` and `dateEnd`, 2001,
  and `dateStart` alone.
- Radar's CVE routes on 2026-12-07: `radar.cves.list` and `radar.cves.epss.get` refused `dateRange` beside `dateStart`,
  `dateEnd` or both, 2001, and answered 200 to either date alone or both.
- Application filters on a test account on 2026-12-08: `accounts.applications.list` with `filter` repeated matched
  either value of one key, as `name:Adobe` and `name:Airtable` did, and all of different keys, as `name:Dropbox` and
  `supported:CASB` did. `tag`, which the spec says to repeat for tags that must all match, got 400, 1000, "unknown
  filter key: tag", as the account has no application tags.
- Load balancer monitors on a test account on 2026-12-18, against spec `791f9c02`: without a paging parameter, the list
  of 3 said it had 1 page, so `paginate` asks for one. An `offset` of 1 won over the page number, and one of 0 didn't.
  With 5 a page, an `offset` of 3 got 400, 1002, as it has to be a multiple of that.
- The new Browser Run and watermark routes on a test account on 2026-12-18: a login that the old routes answered got the
  same from the new ones, where a script's nested arrays, a batch record's `json` as an object and a 428 to replacing a
  watermark without `If-Match` were tried too.
- A Worker's Google Cloud credential on a test account on 2026-12-18: undeployed versions stored one with neither
  `service_account` nor `scopes`, with the first alone, and with both and a `subject`. A `subject` without both got 400,
  10077, as did `subject` or `scopes` beside a `target_url`.
- Access targets on a test account on 2026-12-18: without an `ip`, creating, bulk creating and updating one got 400,
  5102, as did creating a `hostname` target with one. An IP target was created.
- Model lists and tag suggestions on 2026-12-18: `modality` beside `task` got 400, 7003, and each alone 200.
  `kind=value` without a `key` got 400, 1036, and `kind=key` with one 400, 1034.
- Stream's `/media` on a test account on 2026-12-18 answered as `/stream` did, 403, 10002, "Cloudflare Stream not
  enabled", and a made-up path 404.
- Tags on a test account and zone on 2026-11-20: each route serves its own resource types and refuses the other's, 444
  and 1016. A worker version got 444 without its `worker_id`, and an Access policy without its `access_application_id`,
  as did each ID beside a zone or a worker; no real policy was tried.
- Analytics SQL and agent traces on a test account on 2026-12-22, against spec `9ae39072`: a query at
  `/accounts/{account_id}/analytics/sql` answered with no `scope` and with the account's own, and one naming another
  account got 422, as did one at `/analytics/sql` with no `scope`. The lists of agent traces and sessions answered at
  `/observability/agents`, empty.
- Realtime's new routes on a test account on 2026-12-15, against spec `bc71a698`: an SFU app and a TURN key were
  created, read, updated and deleted at `/realtime/sfu_apps` and `/realtime/turn_keys`, and the deprecated `/calls/…`
  routes read the same ones.
- The SSH CA of a test account on 2026-12-15: `gateway_ca` answered one CA, 404, 12112, with none, and 409, 12114, to
  creating a second. A DELETE with none succeeded with an empty `id`.
- Crawl records on a test account on 2026-12-15: `json` came back as JSON where the page's extraction gave an object or
  an array, and as plain text where it gave a number or a string. `html` and `markdown` came back as text. On
  2026-12-16, `links`, `scrape` and `accessibilityTree` came back as JSON, and `screenshot` and `pdf` as bytes.
- Device profile lists on a test account on 2026-12-16, against spec `135328df`: without `page` or `per_page`, the GET
  of 35 entries in a custom profile's `exclude`, `include` or fallback list returned them all, with a `per_page` and a
  `total_count` of 35, so `paginate` asks for one page. With `page` alone, `exclude` returned 30 a page. An empty list
  and a page past the end were `null`, as was the answer to a PUT that emptied `exclude` or `include`. The fallback PUT
  answered `[]`, and a DELETE the default list. The profile itself, read or listed, has `[]` for an emptied list.
- A Durable Object's export on a test account on 2026-12-16: `bookmark` beside `timestamp`, a `durable_object_name`
  without a `jurisdiction`, and neither an ID nor a name each got 400. An ID answered 200 whatever name and jurisdiction
  were beside it, and so did a name with its jurisdiction. A name no object has got 500, a bookmark less than a minute
  or so old 409, and an 11th export within a minute 429.
- Updating an AI Gateway provider that holds a key, on a test account on 2026-12-16: no body, `{}` and an `aws_role`,
  alone or beside a `secret`, each got 400, 7001.
- OAuth scopes on 2026-12-16: any one listed is enough to list a zone's Logpush jobs, as Libreflare's login does, which
  never asks for the `observability.write` listed beside `logs.write`, and Cloudflare's MCP reads every list that way.
  On a test account, the GET of `/accounts/{account_id}/tokens` answered 403 to a login without its one scope. Each of
  the spec's 352 scopes was in `GET /oauth/scopes`. No other list was checked.
- The operations marked `data` on a test account on 2026-12-15: a failure of each had a 400, 403 or 404, never a 200.
- Browser Isolation's watermarks on a test account on 2026-12-15: `metadata` is taken as a form part with no content
  type, as the runtime sends it, and refused as a JSON file, with 422, 1102. On `replace`, an empty `logo` removes the
  logo, and `If-Match` is required, though the `etag` it takes stayed the same when only the text changed.
- Requests without a body the spec doesn't call required, on a test account on 2026-12-15: `queues.create`,
  `ai.toMarkdown`, `ai-gateway.policies.simulate` and `ai-gateway.policy-drafts.create` each got 400.
- R2 keys on a test account on 2026-12-15: `PUT` and `GET` reach the same key with literal slashes and with `%2F`. The
  spec says a key with a `.` or `..` segment can be sent with its slashes as `%2F`, but the API refused those, with 400,
  10400, for `.` and a 403 block page for `..`, so the runtime refusing them costs nothing.
- Browser Run scripts on a test account on 2026-11-12: nested arrays come back as returned, and a `Response` keeps its
  content type, as an image did.
- Ruleset writes on a test zone: dry runs refuse a rule without its `action` and an unknown key in
  `action_parameters`, and read a `position` alone as a move. A saved rule drops `action_parameters: {}`. An empty
  ruleset leaves out `rules`, and every ruleset read has its `version` and `last_updated`.
- The generated declarations pass strict `tsc`. Pagination matches the official SDK on 178 operations, and of the
  operations generated, the SDK paginates none that this doesn't.
- The plugin's types against those of that earlier generator, with TypeScript's checker: 5,119 of 5,136 models are
  identical across 29,917 fields, and each of the 17 others is explained.
- Forge 0.3.0 against 0.2.0 on spec `2b2a4d86`, with TypeScript's checker: every type both export is the same, and the
  7 models 0.3.0 writes in place are no longer exported.
- Forge 0.4.0 against 0.3.0 on spec `9a5e4d44`: the output is the same, byte for byte. So is that of 0.5.0 against 0.4.0
  on spec `bc71a698`.
- cloudflare/api-schemas at `2b2a4d86`, given the merged routes and names of Forge's release of it, generates the same
  3,312 operations as that release. Types differ where the release cut a recursive type short, dropped an `enum: [""]`,
  or wrote a model in place.

### Not verified

- A service-worker script's content as `application/javascript`, as the test account has only module Workers.
- Server-sent events from a Browser Run script. Their patch rests on an image keeping its content type, as the tool
  used for live checks hides headers.
- 23 operations this paginates and the official SDK doesn't. 7 where the spec declares a cursor and the SDK uses page
  numbers.
- Any write operation against the live API other than those above.
- A `hostname` target of Access without an `ip`, which got 403, 5107, as the test account doesn't have them.
- That the total of a list of load balancer pools filtered by `monitor` counts the others too, as the spec's description
  of it says. `paginate` then asks for one more page, which is empty.
- An offset winning over the page number on the 4 lists whose spec says even 0 does, and on those of load balancers,
  their monitor groups and pools. That rests on the spec, on the mTLS and origin TLS certificate lists, which are empty
  on the test account, answering `offset: 0` with `page: 2` as page 1 on 2026-11-20, and on the monitors, as above.
- The query parameters of custom hostnames, SCIM users and groups, DEX ISPs and workflow instances that exclude each
  other. Those variants rest on the spec, as the test account has none of those products.
- Bundlers other than esbuild.
- `Accept: */*` on binary operations, and `application/scim+json` on SCIM's. The tool used for live checks can't set
  headers, so neither these nor the earlier `application/json` were tried on the API.
- `queues.metrics.get` as server-sent events, and Images' metadata filters, on the live API. Both were tried only
  against stand-in responses.
- That the API caps a page size without saying so. Where only the caller gave the size, a list now ends at an empty
  page, which costs a request either way.
- That the 14 schemas made nullable are sent as `null`. The spec marks a branch of each nullable, and the official SDK
  types Pages' `latest_deployment` as nullable too. Nor that API Shield's `operation`, exempted by a patch, never is.
- `d1.insights.recommendations`, whose route got 404 on the test account on 2026-11-25. Its pagination rests on the
  spec.
- `pay-per-use.publisher.balance.get`, which got 403, "account is not entitled", on the test account on 2026-12-08. Its
  pagination rests on the spec.
- That a preview deployment's profile refuses what a version's does, as the two share a body.
- That a transferable domain always has its `pricing`, and a CF1 site ramp one of its kinds. The spec's `oneOf` says so.
- `artifacts.namespaces.repos.raw.get`. Its two spec patches rest on its descriptions, as the test account gets a 403.
- `notificationUrl` on `stream.webhooks.replace`. Its spec patch rests on Stream's docs, as the test account has no
  Stream.
- `zero-trust.devices.hostnames` on a device tunnel, which the test account has none of. Its types rest on the spec,
  which gives `mesh.nodes.hostnames` the same ones.
- `user.subscriptions.list`, and `accounts.subscriptions.get` on a zone, which got 403, 10000, with Billing Read
  granted, as did the zone's own `/subscription` and `/available_plans`. The spec has no zone copy of that GET, so a
  zone may not serve it.
- Device posture logs over several pages, as the test account has no devices, nor Email Security's investigations and
  bulk actions, which got 403, 4119, on 2026-12-22. How they page rests on the spec, and for the logs also on an empty
  list answering a `page` and a `per_page` of 0 that day.
- That every cursor ends. A cursor list has no request limit, because a limit would silently cut it short. Most cursor
  endpoints weren't tried, and one that always sent a new cursor would never finish.
- String entries in `errors` and `messages`. The spec declares them on 184 operations, but the responses tried had objects
  or empty lists.

## Known gaps

- **K2's data plane isn't reachable.** Its operations are on a host for each stream, which the runtime has no way to
  name.
- **`cloudforce-one.requests.constants.get` has the wrong type.** Its schema is nested one level too deep, under a
  literal `properties` key.
- **The official SDK reaches 130 endpoints this doesn't,** counted on 2026-11-07 against spec `07fc9fa4`: 96 deprecated,
  18 not in the spec, 7 for Terraform alone, 4 with no declared response (including `POST /stream`), 3 left out above,
  and 2 with no group name (`/zones/{zone_id}/settings/nel`), which `zones.settings.get` and `edit` reach with
  `setting_id: 'nel'`. The spec has since dropped 2 that SDK 7.4.0 has: the bulk create of Cloudforce One events with
  relationships, and the delete of an Access SSH CA by its ID.

## Forge dependencies

Forge is early. Its plugin interface is pre-1.0 (WIT 0.6.0), and it says breaking changes will bump the minor version.
Pinning an exact version means nothing moves until the pin does, and a change in the spec's extensions reaches this code
through `forge normalize`. Aliases replace the name they rename, so the output has `o11y.agents.traces` and not
`observability.agents.traces`, as cf does.

## Why not Forge's built-in `--target ts`

It runs on the pinned spec, which no longer names two schemas alike as the earlier `07fc9fa4` did. From its source and
its output:

- It decodes `date-time` to `Temporal.Instant` and rethrows the `ReferenceError` when `Temporal` is missing, which it
  is on `workerd`.
- It skips operations that don't use JSON, including Worker uploads.
- It renames fields to camelCase through runtime codecs, which adds weight this design avoids.

Cloudflare says official Forge-based SDKs are coming, with no date. Keeping application code to `send` and `paginate`
should keep a later move cheap.
