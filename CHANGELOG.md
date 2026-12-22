# Changelog

Changes a caller notices, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/), under which anything can change before 1.0. A minor
version can break calls, so `^0.1.0` doesn't take 0.2.0. A patch can still make a type match what the API sends, or
change something few callers rely on; its entry says how to update a call.

## [Unreleased]

### Added

- 90 operations: `ai-gateway.models.list` and `get`, `ai-gateway.models.schemas.get`, and `get` and `schemas.get` in
  `ai-gateway.models.workers-ai`, for public models, their prices, which can be the account's own, and their JSON
  Schemas, and the same five in `ai-gateway.catalog.models`, which need no account; `ai-gateway.policies.simulate`, in
  beta, which shows what a gateway's policies would decide for a test request, and `ai-gateway.policy-drafts.commit`,
  `create`, `delete`, `deleteAll`, `get`, `list` and `update`, in beta, for changes to its policies that apply once
  committed; `api-security.session-identifier.get`, `replace` and `delete`, for the fields that identify a zone's
  sessions; `api-versioning.list`, for the versions the `api-version` header takes;
  `artifacts.namespaces.repos.refs.list`, `artifacts.namespaces.repos.trees.list` and
  `artifacts.namespaces.repos.shallowFork`, in beta; `browser.watermarks.create`, `delete`, `get`, `list` and `replace`,
  in beta, for Browser Isolation's watermarks, where `replace` needs the `etag` as `If-Match`, and the same in
  `browser.watermarks.legacy`, at deprecated routes that the spec says go on February 1, 2027;
  `browser-run.batch.create`, `get` and `delete`, for a job that renders a list of URLs, and
  `browser-run.batch.records.get`, for one format of one of them; `browser-run.crawl.records.get`, for one format of a
  crawled page, which `browser-run.crawl.get` gives as `null` when it's too large to inline, and as a type and a size
  for a screenshot or a PDF, whose bytes this returns; `cache.purgeDelete` and `purgeEnvironmentDelete`, deprecated
  copies of `purge` and `purgeEnvironment` sent as a `DELETE`; `cloudforce-one.requests.assets.multipart.create`,
  `upload`, `complete` and `delete`, in beta, for a file too large for one request, where `delete` aborts an unfinished
  upload; `network.routes.hostname.resolve`, for the hostname routes that cover a hostname, in the order they apply;
  `o11y.agents.sessions.list`, in beta, for the conversations that agents took part in; `o11y.datasets.list`,
  `o11y.config.get`, `o11y.config.datasets.get`, `update` and `delete`, and `o11y.config.effective.get`, in beta, for
  which logs and traces an account collects and where they go; `organization-policies.list`, in alpha, and `get`,
  `replace`, `accounts.list` and `exclusions.list`, `create` and `delete` in both `organization-policies.default-deny`
  and `organization-policies.enforce-twofactor`, in alpha, for policies that an organization sets on its accounts;
  `organizations.members.replace`, for a member's policies, for which the spec lists only an API key with its email, as
  for the module's other operations; `realtime.sfu.apps.rotateSecret` and `realtime.sfu.apps.legacy.rotateSecret`;
  `get`, `update`, `getUpdateStatus` and `cancelUpdate` in `registrar.registrations.contacts` and
  `registrar-sandbox.registrations.contacts`, in beta; `tags.suggestions.list`, in beta; `wallets.activation.create`, in
  beta; `zero-trust.access.logs.idp-diagnostics.list`, for the attempts to sign in with an identity provider;
  `zero-trust.access.policies.usage.get`, for the applications that use a reusable policy;
  `zero-trust.casb.oauth-apps.list`, and `get`, `users.list` and `global-grants.list` in
  `zero-trust.casb.integrations.oauth-apps`, for third-party apps authorized in an integration;
  `zero-trust.casb.asset-schemas.action-types.list` and `zero-trust.casb.actions.jobs.create`, for actions on an asset;
  and `zero-trust.devices.posture.logs.list`, for the posture results that devices reported, and
  `zero-trust.devices.posture.checks.list`, for the current ones of a device, for which the spec gives no token
  permissions or OAuth scopes. `ai-gateway.models.list`, `ai-gateway.catalog.models.list`,
  `ai-gateway.policy-drafts.list`, `artifacts.namespaces.repos.refs.list`, `artifacts.namespaces.repos.trees.list`,
  `o11y.agents.sessions.list`, the `accounts.list` and `exclusions.list` of both organization policies,
  `tags.suggestions.list`, `zero-trust.access.logs.idp-diagnostics.list`,
  `zero-trust.casb.asset-schemas.action-types.list`, `zero-trust.casb.integrations.oauth-apps.users.list`,
  `zero-trust.casb.oauth-apps.list` and `list` in `zero-trust.devices.posture.checks` and
  `zero-trust.devices.posture.logs` are paginated, and so is `zero-trust.access.policies.usage.get`, over its `apps`.
  The total that the posture logs' `result_info` gives is only the page's, so `paginate` reads them until an empty page,
  as the new `counts: false` of a `Pagination` says. A model list takes `modality` or `task`, and
  `tags.suggestions.list` a `key` with `kind: 'value'` only, as the API refuses others.
- `network.routes.hostname.create` and `edit` take `match_type`, `exact` for a hostname alone or `suffix` for its
  subdomains too, and `list` takes it and `hostname_suffix`. `organizations.members.create` and `bulkCreate` take a
  member's `policies`, and `o11y.agents.traces.list` a `conversation_id`. `queues.list` takes `name`, a list of exact
  names, `organizations.accounts.list` takes `include_descendants`, for the accounts of every organization below, and
  `zero-trust.gateway.certificates.list` takes `key_type` and `key_type_ne`. `ai-gateway.gateways.providers.create`
  takes an `aws_role` for `aws-bedrock` in place of a key, and `update` its `identity_tracking` and `source_identity` in
  place of a `secret`. AI Search instances take `search_for_agents`, and a `set_config` rule `webmcp_default_packs`.
  Access applications take `assertion_alg`, the algorithm that signs the JWT sent to the origin, for which
  `zero-trust.access.signing-keys.update` takes `enable_post_quantum_keys`, and no longer requires
  `key_rotation_interval_days`, and `rotate` takes an `algorithm`. The Azure AD, Centrify, Okta, OneLogin and PingOne
  identity providers take `scopes`, and OpenID Connect `public_client`. An Access policy's `connection_rules.ssh` takes
  `capabilities`, the SSH actions it allows, and an update that leaves them out resets them. A `block` rule's `response`
  and a `serve_error` rule take `headers`, each with a `value` or an `expression`. Flagship flags take `public`, for
  evaluation without credentials, which `flagship.apps.flags.update` turns off when left out, and
  `flagship.apps.definitions.get` and `flagship.apps.ofrep.evaluateAll` take `flagConfigEtag` and a
  `Flagship-Event-Stream` header. A Mesh node's configuration takes `nat_mode`, an antivirus posture rule
  `system_extensions`, for macOS, and the `FilterBy` of `billing.usage.query` `Dimensions`. `browser-run.crawl.create`
  takes the formats `links`, `screenshot`, `pdf`, `scrape` and `accessibilityTree`, with options such as
  `screenshotOptions`, `pdfOptions` and `elements`, the selectors to scrape, and `ownedZoneCrawl`, to crawl a site on
  the account's own zone faster by ignoring its `Crawl-delay`, and `browser-run.devtools.browser.create` takes the
  guardrails `deniedDomains` and `deniedDomainSets`. `durable-objects.namespaces.export` takes a `bookmark` or a
  `timestamp`, for an earlier state of the object. `cloudforce-one.threat-intel.events.create` and `bulkCreate` take
  `datasetAttributes`, and `create`, `edit` and `replace` in `cloudforce-one.threat-intel.events.queries` take
  `display_json`, and `dry_run`, which validates a saved view without saving it.
  `cloudforce-one.threat-signals.indicators.list` takes `value`, for an exact match.
- A Worker's bindings can be a `federated_credential`, which calls AWS, Google Cloud, Azure, Anthropic or OpenAI as the
  Worker with no key stored, and an `oidc_token`. `alerting.destinations.webhooks.create` and `update` take `headers`,
  sent with each delivery, `mcp.servers.create` and `update` `xaa_mode` and `automatic_xaa_enabled`, for Cross App
  Access, off unless set, `containers.registries.credentials.generate` a `service`, `o11y.usage` `includeZoneNames`, and
  `r2-data-catalog.enable` and `basin-catalog.enable` a `jurisdiction`, `default` or `fedramp`, which a catalog's
  `jurisdiction` is typed as too. A condition of a Flagship rule takes `case_sensitive`. The targets of
  `zero-trust.access.targets` take a `target_type`, so one can be a `hostname` target, which takes no `ip`, where
  another still needs one, as `TargetRequest` in `types/infra` says, and `list` takes `target_type` and
  `hostname_suffix`. `abuse-reports.mitigations.list` takes and returns the `entity_type` `r2_bucket` and `r2_object`.
- `list` in `load-balancers.account`, `load-balancers.monitors`, `load-balancers.monitor-groups`,
  `load-balancers.pools`, `user.load-balancers.monitors` and `user.load-balancers.pools` is paginated, and takes `page`,
  `per_page`, `limit` and `offset`. Without any, it still returns the whole list. `paginate` moves an `offset` on in
  place of the page number, unless it's 0, by whole pages, as the API refuses an offset that isn't a multiple of the
  page size. The `offsetWins` of a `Pagination` can be `'nonzero'` for that, beside `true`.
  `user.load-balancing-analytics.events.list` is paginated too, and takes `page` and `per_page`.
- Results have new fields, beside those above: `last_termination` on a container instance; `id` on a record of
  `browser-run.crawl.get`, and a field for each new format; `daily_limit` in `brand-protection.matches.get`;
  `allowed_types` in `abuse-reports.appeals.eligibility`; `parent_organization_id` on an account of
  `organizations.accounts.list`; `trigger` on an instance of `workflows.instances.list`, and `trigger.event` there and
  in `get`; `cache` in the `step.runner()` options of `workflows.versions.graph`; `size` on an entry of
  `artifacts.namespaces.repos.trees.get`; `links` on a telemetry event, whose `eventType` can also be `connect`,
  `custom` or `hibernate`; `key_type` on a Gateway certificate; `match_type` on a hostname route; `metadata.version` and
  `eventStreams` in Flagship's definitions and bulk evaluation; `secret_name_format` and `secret_name_prefix` on an AI
  gateway and `secret_name` on its providers; `recommended_event_source` on a topic of
  `cloudforce-one.priority-intelligence.topics.list`; `event` and `observed_at`, in beta, on an indicator of
  `cloudforce-one.threat-signals.indicators.list`; `is_used_in_use_case_update` on a step of
  `zero-trust.casb.applications.setup-flows.list`; `can_remediate` on a `zero-trust.casb.integrations` integration;
  `xaa_support` and `xaa_last_checked_at` on an MCP server; `resourceType` on a bucket of `o11y.usage`; and
  `description`, `domains`, `labels` and `suggested_prices` in `pay-per-use.publisher.configuration.get`.
- `get` in `excludes`, `includes` and `fallback-domains` of `zero-trust.devices.profiles.default` and
  `zero-trust.devices.profiles.custom` is paginated, and takes `page` and `per_page`. Without either, it still returns
  the whole list.
- A Logpush job's `dataset` can be `zero_trust_risk_events`.
- 3,054 operations list the OAuth scopes they take, any one of which is enough by the spec: in their doc comments, after
  their token permissions, and as `oauthScopes` on the operation, for an account and a zone apart where they differ,
  such as `account-logs.write` and `logs.write` for `logpush.jobs.list`. The new `missingScopes` says which a login
  lacks for operations called on an account or a zone, and an `ApiError` with status 403 has those of the one called,
  as `oauthScopes`, from a mock client too. They make a bundle larger: Libreflare's 42 operations by 13 KB minified,
  or 1.2 KB gzipped.

### Changed

- **`tunnels.list` lists cloudflared tunnels only,** at `/cfd_tunnel`, as the spec gives it the name of `tunnel.list`,
  which is gone with its `tunnel` module. Listing every kind of tunnel, WARP connectors too, is `tunnels.listAll`. A
  call to `tunnels.list` without `tun_types` still compiles and leaves the others out, so change it to `listAll`, and
  its `ListRequest`, `ListResult` and `ListItem` to `ListAllRequest`, `ListAllResult` and `ListAllItem`. Import `list`
  from `tunnels` where it came from `tunnel`.
- **The operations in `realtime.sfu.apps` and `realtime.turn.keys` call new routes,** `/realtime/sfu_apps` and
  `/realtime/turn_keys`, with the same requests and results. The `/calls/apps` and `/calls/turn_keys` routes they called
  are deprecated, as `realtime.sfu.apps.legacy` and `realtime.turn.keys.legacy`. They read the same apps and keys. The
  spec lists no token permissions or OAuth scopes for the new routes, but its deprecation notes say that they need
  Realtime permissions rather than Calls ones, and that the old routes go on September 15, 2027. If a token is refused,
  give it a Realtime permission, or import from `realtime/sfu/apps/legacy` or `realtime/turn/keys/legacy` until then.
- **The operations in `browser-run` call new routes,** `/browser-run/…` in place of `/browser-rendering/…`, with the
  same requests and results beside the additions above. A test or a proxy that matches the old routes needs the new
  ones. The old routes still answer, but are deprecated and no longer generated. The spec gives no token permissions or
  OAuth scopes for the new routes, nor for `browser.watermarks`, so `missingScopes` reports none missing for them. A
  login that the old routes took was taken by the new ones on a test account. If yours is refused, write the `Operation`
  by hand with the old route, such as `{ ...links, route: '/accounts/{account_id}/browser-rendering/links' }`.
- **`sql.query` and `sql.datasets` call the routes of one account,** `/accounts/{account_id}/analytics/sql` and its
  `/introspection`, as the spec deprecates `/analytics/sql` and its own. Both need an `account_id`, so a call without
  one no longer compiles: add it, in place of the `account_tag` of `datasets`, and also to a query of one zone, which
  must belong to the account. Leave out a `scope` with an `accountTag`, which is deprecated and must match the account.
  `post` in `analytics.sql.accounts` and `get` in `analytics.sql.accounts.introspection`, which make the same calls, are
  deprecated, and so is `analytics.sql.get`, beside `analytics.sql.accounts.get`. The new routes are in alpha by the
  spec, where the old ones were generally available. A test or a proxy that matches the old routes needs the new ones.
- **The operations in `o11y.agents.traces` call new routes,** `/observability/agents/traces…` in place of
  `/workers/observability/agents/traces…`, with the same requests and results beside the addition above. A test or a
  proxy that matches the old routes needs the new ones. The spec no longer has the old routes, though the list still
  answered at its own on a test account.
- `feedback.send` no longer takes a `User-Agent` in its request, as the spec dropped the field, but the API still needs
  the header: give it in the call's options, as `headers`. By the spec's new description, only the cf CLI and
  Cloudflare's MCP server can send feedback, and any other client gets 400.
- **11 `pay-per-use` operations for a zone's prices are gone,** as the spec no longer has their routes, and the API
  answered 404 at the four tried: `enabled-domains.list`, `pricing.listOperators`, `setOperatorPrice` and
  `optOutOperatorPrice`, `proposals.list` and `decide`, `usage-stats.getAccount`, `zones.configuration.get` and `edit`,
  and `zones.eligibility.get` and `bulkEdit`. Their models are gone from `types/pay-per-crawl` too. Prices are agreed in
  `pay-per-use.deals` instead, whose publishers `pay-per-use.enabled-publishers.list` lists, and whose usage is in
  `pay-per-use.publisher.usage-stats.get` and `pay-per-use.buyer.usage-stats.get`.
- `pay-per-use.buyer.configuration.replace` and `edit` take a `name` only, which `edit` now requires, and no operation
  there returns `default_price_usd_microcents`. A request that sets it or `enabled` no longer compiles: leave them out,
  as only Cloudflare enables a buyer.
- 162 operations in `radar` need the token permission `Radar Read`, or the OAuth scope `radar.read`, by the spec, where
  it listed `User Details Read` and `User Details Write`, or `user-details.read` and `user-details.write`. If a token or
  a login with only those is refused, give it the new one.
- The `ip` of a target that `zero-trust.access.targets` returns is optional, as a hostname target has none. Code that
  reads it no longer compiles: check that it's there first. A `Target` made by hand, such as a mock's, needs a
  `target_type`.
- By the spec's new descriptions, `bulkEdit` in `load-balancers.pools` and `user.load-balancers.pools` changes 25 pools
  at most, unless `per_page` or `limit` asks for more, up to 1000. Check a call on an account with more than 25.
- `types/posture-api` is `types/posture`, with the same types: change the import path.
- The results of `email-auth.dmarc-reports.get` and `edit` no longer have the deprecated `created`, `modified` and
  `tag`: read `created_at`, `modified_at` and `zone_id`.
- The `bundle` of a version in `zero-trust.cws.categories.versions` can have any key, as `{ [key: string]: unknown }`,
  and `types/cws` no longer has `CategoryBundle`, `BundleCategory`, `BundleDefinition`, `BundleGroup` or `BundleScope`.
  Check what you read from it.
- `WorkflowError` in `types/registrar` and `types/registrar-sandbox` includes `null`, which a workflow's `error` already
  could be: use `NonNullable<WorkflowError>` for the error alone.
- `content-scan.enable` and `disable` return `null`, where they could be typed as any JSON.
- **`zero-trust.access.infrastructure.ssh-ca.list` is `get`,** as an account has one SSH CA at most. It returns the CA
  rather than a list, and throws an `ApiError` with status 404 and code 12112 where the list was empty. `delete` no
  longer takes a `certificate_id`: it deletes the account's CA, whichever it is, and succeeds when there's none. A call
  that passes a variable with an old `certificate_id` still compiles and deletes the current CA, after which the SSH
  targets that trust it refuse connections, so check any cleanup by ID.
- `mesh.nodes.configurations.update` is `replace`, with the same request, and its types are `ReplaceRequest` and
  `ReplaceResult`.
- `accounts.applications.tags.update`, `dns.domainconnect.getProviderConfiguration` and `dns.domainconnect.postVerify`
  are gone, as the spec no longer has their routes, and so are `types/domain-connect` and, in `types/alexandria`,
  `ApplicationTags` and `SetApplicationTagsRequest`. To keep calling one while the API serves it, write its `Operation`
  and types by hand, such as `{ method: 'GET', route: '/dns/domainconnect/v2/provconf/{provider}/{service}/{account}',
  envelope: false }`.
- `types/waf-product-api-bundle` is `types/wad-public`, with the same types: change the import path.
- The `observability` of Workers, their scripts, script settings and previews no longer has `agents`, as the spec
  dropped it. A request that sets it no longer compiles: leave it out.
- In `bot-management.update` and `get`, `ai_bots_protection` is deprecated for `ai_training`, `ai_search` and `ai_user`,
  `is_robots_txt_managed` for `bot_preference_sync_enabled`, and `cf_robots_variant` and `ai_bots_migration_opt_out`
  with no replacement named.
- `durable-objects.namespaces.export` needs a token that can edit the Worker, by the spec, which no longer lists
  `Workers Scripts Read`, `Workers Content Read-Only` or `Workers Metadata Read-Only` for it. Its OAuth scopes still
  list the ones for reading, so `missingScopes` can report none missing for a login that is refused.
- The `granularity` of `o11y.telemetry.query` and `o11y.shared-queries.create` is the size of a time bucket in
  milliseconds, at least 1000, by the spec's new description, where it was the number of buckets. Check a call that sets
  it.
- The `body` of 131 operations, such as `queues.create`, `ai.run` and `url-scanner.scans.create`, is required, as its
  schema requires a field. A call without one no longer compiles, so give it the body: the API refused each call tried
  without it.
- The result of `get` in `excludes`, `includes` and `fallback-domains` of `zero-trust.devices.profiles.default` and
  `zero-trust.devices.profiles.custom`, and of `update` in `excludes` and `includes`, can be `null`, as the API sends an
  empty list. Code that reads the array, such as its `length`, no longer compiles: give it a default, such as `?? []`.
  `paginate` takes `null` as an empty list.
- `durable-objects.namespaces.export` needs a `durable_object_id`, or a `durable_object_name` with its `jurisdiction`,
  as the API refuses a call without. A call that gives a name alone no longer compiles: add `jurisdiction: 'none'` for
  an object in no jurisdiction.
- 58 request parameters and 49 types in `types` that the spec deprecates are `@deprecated`, so an editor or a lint rule
  flags their use. Among them are most filters of `ai-gateway.logs.list`, `page` of `email-security.investigate.list`
  and `AiBotsProtection` in `types/bot-management`. `analytics.sql.accounts.post` and
  `analytics.sql.accounts.introspection.get` name what replaces them. More fields have the spec's description, such as
  the `match_type` of `network.routes.hostname.create`.
- `include_custom_attributes` of `sql.datasets` and `analytics.sql.accounts.introspection.get`, and the
  `custom_attributes` field of their result, are deprecated. Use `include_attributes` and `attributes`, which carry the
  same data.
- The `type` of `accounts.create` is no longer deprecated.
- Doc comments of `zones.get`, `zones.holds.get`, `page-rules.get`, `ssl.keyless-certificates.get` and
  `custom-nameservers.get` on a zone list `Hostname Bindings Write` and `Hostname Bindings Read` among their token
  permissions. Others follow the spec's new descriptions, such as that a change to an AI gateway's policies applies
  within 15 minutes, that a Browser Run script's `code` is a function expression, not a function body, how to compute
  the ID of a Pages asset, and that a risk behavior's `points` outside the range of its `risk_level` are replaced by
  that level's default, where they had to be within it.

### Fixed

- `paginate` reads every page of `email-security.investigate.list`, `email-security.bulk-actions.list` and
  `email-security.bulk-actions.messages.list`, where it could end after the first with no error, as the spec says that
  their `total_count` is always 0. It follows the cursor of `investigate.list`, whose `page` is deprecated: leave `page`
  out.
- `ai-gateway.logs.getRequest` and `getResponse`, `browser-run.recording.network.get`,
  `dns.domainconnect.getDomainSettings` and `getProviderTemplate`, `logs.rayid.get` and `logs.received.get` return data
  with a `success: false` of its own, where they threw an `ApiError`. They still throw one for a status outside 2xx. A
  hand-written `Operation` with `envelope: false` does the same with `data: true`.

## [0.5.0] - 2026-12-09

This release breaks calls: each breaking change below says how to update one.

### Breaking

- **73 operations are renamed by the spec,** now generated from cloudflare/api-schemas `431b573b` rather than Forge's
  `openapi@2b2a4d86`, as below. cf's commands take the same names. Each keeps the shape of its request and result, but
  their types take the new name, so import them from the new path under that name, such as `BulkDeleteRequest` from
  `vectorize/vectors` for `DeleteByIdsRequest` from `vectorize`:

  | Was | Now |
  | --- | --- |
  | `addressing/address-maps/accounts`: `update` | `addressing/address-maps/accounts`: `create` |
  | `update`, `updateBulk` and `deleteBulk` in `addressing/address-maps/ips` and `addressing/address-maps/zones` | `create`, `bulkCreate` and `bulkDelete` |
  | `builds/deploy-hooks`: `update` | `builds/deploy-hooks`: `replace` |
  | `builds/previews`: `update` | `builds/previews`: `edit` |
  | `cache/origin-cloud-regions/bulk`: `delete`, `update` | `cache/origin-cloud-regions`: `bulkDelete`, `bulkReplace` |
  | `cloudforce-one/threat-intel/events`: `update`, `bulkUpdate`, `delete` | `cloudforce-one/threat-intel/events`: `edit`, `bulkEdit`, `bulkDelete` |
  | `update` in these modules of `cloudforce-one/threat-intel`: `datasets`, `events/categories`, `events/legacy/raw`, `events/queries`, `indicators`, `indicators/relationships`, `tags`, `tags/categories` and `tags/relationships` | `edit` |
  | `cloudforce-one/threat-signals/articles`: `markRead`, `bulkMarkRead` | `cloudforce-one/threat-signals/articles`: `edit`, `bulkEdit` |
  | `update` in `cloudforce-one/threat-signals/feeds` and `cloudforce-one/threat-signals/skills` | `edit` |
  | `dns/settings/account/views`: `create`, `delete`, `edit`, `get`, `list` | `dns/views`: the same |
  | `firewall/payload-logging`: `update` | `firewall/payload-logging`: `replace` |
  | `intel/attack-surface-report/issue-types`: `get` | `intel/attack-surface-report/issue-types`: `list` |
  | `intel/indicator-feeds/permissions`: `create`, `delete` | `intel/indicator-feeds/permissions`: `grant`, `revoke` |
  | `magic-transit/ipsec-tunnels`: `pskSet`, `pskGenerate` | `magic-transit/ipsec-tunnels/psk`: `bulkSet`, `generate` |
  | `magic-transit/routes`: `empty` | `magic-transit/routes`: `bulkDelete` |
  | `o11y/telemetry`: `heartbeat`, `liveTail` | `observability/telemetry`: the same |
  | `organizations/members/batch`: `create` | `organizations/members`: `bulkCreate` |
  | `pay-per-crawl/zones`: `getCanBeEnabled`, `queryCanBeEnabled`, `setCanBeEnabled` | `pay-per-crawl/zones/eligibility`: `get`, `bulkGet`, `bulkEdit` |
  | `pay-per-use/zones`: `getCanBeEnabled`, `setCanBeEnabled` | `pay-per-use/zones/eligibility`: `get`, `bulkEdit` |
  | `pay-per-use/zones`: `getConfiguration`, `updateConfiguration` | `pay-per-use/zones/configuration`: `get`, `edit` |
  | `queues/consumers`: `update` | `queues/consumers`: `replace` |
  | `update` in `r2/buckets/cors`, `r2/buckets/domains/managed`, `r2/buckets/lifecycle`, `r2/buckets/local-uploads` and `r2/buckets/locks` | `replace` |
  | `r2/buckets/domains/custom`: `update` | `r2/buckets/domains/custom`: `edit` |
  | `r2/buckets/event-notifications`: `update` | `r2/buckets/event-notifications`: `create` |
  | `update` in `resource-sharing/recipients` and `resource-sharing/excluded-recipients` | `replace` |
  | `update` in `rulesets` and `rulesets/entrypoint` | `replace` |
  | `stream/webhooks`: `update` | `stream/webhooks`: `replace` |
  | `vectorize`: `insert`, `upsert`, `query`, `listVectors`, `getByIds`, `deleteByIds` | `vectorize/vectors`: `insert`, `upsert`, `query`, `list`, `bulkGet`, `bulkDelete` |
  | `vectorize/metadata-index`: `create`, `delete`, `list` | `vectorize/metadata-indexes`: the same |
  | `waiting-rooms/rules`: `get` | `waiting-rooms/rules`: `list` |
  | `zero-trust/cws/tenant-structures/nodes`: `batch` | `zero-trust/cws/tenant-structures/nodes`: `bulkApply` |

- **`cloudforce-one.requests.list`, `create`, `get` and `update` call the v2 routes,** as the spec and cf name them,
  in place of `getRequestList`, `postRequestCreate`, `getRequestRead` and `putRequestUpdate`. The hidden v1 routes
  they called are `cloudforce-one.requests.legacy.list`, `create`, `get` and `update`, and
  `cloudforce-one.requests.delete`, which v2 doesn't have, is `cloudforce-one.requests.legacy.delete` beside them. A
  call written for v1 no longer compiles, as v2 takes a `project_type`: import it from `cloudforce-one/requests/legacy`
  to keep calling v1.
- **`types/bill-subs-api`, `types/botnet-feed-api` and `types/organizations-api` are `types/bill-subs`,
  `types/botnet-feed` and `types/organizations`,** with the same types, apart from the fields `Account` gains in
  `types/organizations`, as below. `types/rulesets` no longer exports `ManagedTransform`, `ManagedTransformInput`,
  `ManagedTransforms`, `ManagedTransformsPatchInput`, `ManagedTransformId` and `UrlNormalization`, which
  `types/managed-transforms` and `types/url-normalization` do, and `types/dlp` no longer exports the risk scoring models
  `Behavior`, `Behaviors`, `RiskEvent`, `RiskEvents`, `RiskLevel`, `RiskSummary`, `UpdateBehavior`, `UpdateBehaviors`
  and `UserRiskInfo`, which `types/risk-scoring` does, with the changes below. Change the import path. `types/tunnel`
  names the models of a tunnel hostname `HostnameRecord` where it named them `TunnelHostname`, such as
  `PostHostnameRecordBody` for `PostTunnelHostnameBody`, with the same types: change the name.
- **`cloudforce-one.threat-intel.events.legacy.bulkCreateWithRelationships` is gone,** as the spec no longer has its
  route, nor any in its place. To keep calling it while the API serves it, write its `Operation` and types by hand, as
  `{ method: 'POST', route: '/accounts/{account_id}/cloudforce-one/events/create/bulk/relationships', body: 'json',
  envelope: false }`, or stay on 0.4.0.
- **`tunnels.hostnames` is gone,** as its route, `/accounts/{account_id}/tunnels/{tunnel_id}/hostnames`, is gone from
  the spec and the API. The spec has the same operations, with the same requests and results, for a device tunnel in
  `zero-trust.devices.hostnames`, at `/warp/{tunnel_id}/hostnames`, and for a Mesh node in `mesh.nodes.hostnames`, at
  `/warp_connector/{tunnel_id}/hostnames`: import from `zero-trust/devices/hostnames` or `mesh/nodes/hostnames` by the
  kind of tunnel. Their token permissions differ from the old ones, and the spec gives none for
  `zero-trust.devices.hostnames.create`, `delete` and `edit`. A cloudflared tunnel's hostnames have no route now, as
  neither takes one.
- **`pay-per-use.operator.getConfiguration`, `setConfiguration` and `updateConfiguration` are
  `pay-per-use.buyer.configuration.get`, `replace` and `edit`,** as the spec moves their route from
  `/pay-per-use/operator/configuration` to `/pay-per-use/buyer/configuration`: import them from
  `pay-per-use/buyer/configuration`. `replace` no longer requires `default_price_usd_microcents` or `enabled`, which can
  be `null`, but it replaces the whole configuration, an existing one too: leaving out `enabled` turns the operator off,
  and leaving out the price clears it. Send both again, or change one field with `edit`. `replace` and `edit` return the
  configuration with `cf_verified`, as `PPUOperatorConfigurationStatus`, and `get` returns `billing_method`,
  `cf_verified` and `id` in place of `non_billable_since`. The `default_price_usd_microcents` they return is `null`
  until one is set, so check it first.

### Added

- 82 operations: `accounts.applications.references`; `accounts.applications.tags.update`, in beta, which sets an
  application's tags; `accounts.transformations.workers.get`, `update` and `delete`, for a Worker's own Image
  Transformations setting, which overrides the zone's; `ai-gateway.model-aliases.create`, `delete`, `get`, `list` and
  `update`, in beta; `ai-gateway.policies.create`, `delete`, `edit`, `get` and `list` and
  `ai-gateway.policies.usage.get`, in beta, for a gateway's policies, which limit spend on, block or allow requests by
  model, provider and actor; `cloudforce-one.threat-signals.articles.processing.get`, in beta, for the stages of an
  article's processing; `containers.snapshots.delete`, `get` and `list`, for snapshots of a container's root filesystem
  or one of its directories; `d1.insights.recommendations` and `d1.insights.settings.get` and `update`, in beta;
  `feedback.diagnose` and `feedback.send`, which reports a problem to Cloudflare, with a `User-Agent` the spec says
  starts with `cf-cli/` or `cloudflare-mcp`; `flagship.apps.ofrep.evaluate` and `evaluateAll`, in beta, by the
  OpenFeature Remote Evaluation Protocol; `hyperdrive.mtls.bind`, in beta, which enables or disables an uploaded mTLS
  certificate for Hyperdrive; `images.config.get` and `edit`, for an account's Images settings;
  `mesh.nodes.hostnames.create`, `delete`, `edit`, `get` and `list` and `zero-trust.devices.hostnames.create`, `delete`,
  `edit`, `get` and `list`, for the hostnames of a Mesh node or a device tunnel, in place of `tunnels.hostnames`, as
  above; `network-quality.settings.get` and `update` and `network-quality.tokens.create`, in beta, for Network Quality
  Tests; `o11y.destinations.get`; `pay-per-use.buyer.configuration.get`, `replace` and `edit`, in place of
  `pay-per-use.operator`'s, as above; `pay-per-use.buyer.usage-stats.get`, in beta; `pay-per-use.deals.accept`,
  `create`, `get` and `list`, in beta, for a deal between a buyer and a publisher, with its price agreements;
  `pay-per-use.enabled-publishers.list`; `pay-per-use.publisher.balance.get`, `pay-per-use.publisher.configuration.get`,
  `pay-per-use.publisher.suggested-pricing.get` and `replace` and `pay-per-use.publisher.usage-stats.get`, in beta;
  `pay-per-use.publishers.list`, in beta; `radar.cves.get`, `list`, `summary`, `timeseries` and `timeseriesGroups`,
  `radar.cves.capecs.get`, `radar.cves.cwes.get` and `radar.cves.epss.get`, for CVEs; `radar.zero-wire.briefings.get`
  and `list`, for Zero Wire vulnerability briefings; `user.subscriptions.get`; `workers.previews.deployments.profile`,
  which returns the profile's bytes; `zero-trust.gateway.profiles.create`, `delete`, `get`, `list`, `references` and
  `update`, for policy profiles, which a Gateway rule's expressions reference as `expand("<profile_id>")`; and
  `zero-trust.risk-scoring.behaviours.high-dlp.get` and `update`, `zero-trust.risk-scoring.behaviours.single.get` and
  `update`, for a behavior with no other settings, and `zero-trust.risk-scoring.event-clusters.list`, which groups a
  user's risk events by day.
  `ai-gateway.model-aliases.list`, `ai-gateway.policies.list`, `containers.snapshots.list`,
  `d1.insights.recommendations`, `mesh.nodes.hostnames.list`, `pay-per-use.deals.list`, `radar.cves.list`,
  `radar.zero-wire.briefings.list`, `zero-trust.devices.hostnames.list` and
  `zero-trust.risk-scoring.event-clusters.list` are paginated, and so is `pay-per-use.publisher.balance.get`, over its
  `statements`.
  `radar.cves.list` and `radar.cves.epss.get` take `dateRange`, or `dateStart`, `dateEnd` or both, as the API refuses
  `dateRange` beside either date.
- Doc comments say `flagship.apps.ofrep.evaluateAll` throws an `ApiError` with status 304 given a matching
  `If-None-Match`.
- `queues.subscriptions.list` takes `queue_id`, `queues.create` takes `settings`, for a queue's `delivery_delay`,
  `delivery_paused` and `message_retention_period`, and Spectrum applications take `edge_alpn_protocols`. The
  `configuration` of a Durable Object application, which `containers.applications.create` takes and
  `containers.applications` returns, has defaults for its containers: an `image`, an `instance_type` or `vcpu`,
  `memory_mib` and `disk`, and a `command`, `entrypoint` and `environment_variables`. `d1.list` takes `fields`, the
  `parse_options` of an AI Search web crawler take `browser_rendering_wait_until`, `dns.records.list` orders by
  `created_on` or `modified_on`, `cloudforce-one.threat-signals.articles.list` takes `feed_category_id`, and
  RealtimeKit's storage configuration takes the type `cloudflare`, which requires an `account_id`. The `filters` of an
  alerting policy take `source`, `execution_interval`, `alert_trigger_preferences_operator`,
  `alert_trigger_preferences_short_window`, `alert_trigger_preferences_long_window` and
  `alert_trigger_preferences_minimum_threshold`, mostly for `custom_analytics` alerts. A load balancer pool's
  `load_shedding` takes `mode: 'dynamic'`, in beta, with `target_load` and `scaling_factor`, to shed traffic by the load
  its origins report. An Access application's `oauth_configuration` takes `device_authorization`, secrets in a Secrets
  Store take the scope `agents`, and `zero-trust.devices.profiles.default.update` takes a `description`. Device settings
  profiles take `always_exclude`, `always_include` and `speed_test_settings`, which the spec says are deprecated and
  ignored, and `zero-trust.devices.profiles.custom.update` takes `profile_type`, which the API ignores on update.
  `secrets-store.stores.list` takes `search`, `workflows.concurrency.create` takes `grouped`, for a limit on each group
  value, `google-tag-gateway.config.update` takes, and `config.get` and `update` return, `forwardClientIpHeaders`, a
  `set_config` rule takes `disable_google_tag_gateway`, and `abuse-reports.mitigations.list` takes and returns the
  `entity_type` `workers_script`. `radar.search.global` takes `CVES` and `ZERO_WIRE_BRIEFINGS` as search types to
  include or exclude. `r2.temporary-credentials.create` takes a `cf-r2-jurisdiction` header,
  `abuse-reports.mitigations.review` takes the appeal `type` `misclassified`, for a report made by mistake, and
  `o11y.telemetry.query` and `o11y.shared-queries.create` take the `view` `trace-summaries`.
  `accounts.applications.list` takes several `filter`s, sent as repeated parameters: filters of different keys must all
  match, and repeated values of one key, such as `name`, match any of them, though the spec says repeated `tag`s must
  all match.
- Results have new fields: `file_size`, `num_tables` and, when `fields` asks for it, `recommendation_count` on a
  database of `d1.list`; `scheduled_removal_date` on an abuse report's mitigation; `location.repo` on a finding of a
  vulnerability report; `active_rollout_id` and `version` on a Durable Object application of `containers.applications`;
  `customerCode` on a Stream video; `enterprise_provisioning_status` and `provisioning_mode` on an account of
  `organizations.accounts.list`; `name` on a WAF rule a vulnerability discovery report observed; `processing` on an
  article of `cloudforce-one.threat-signals.articles.get` and `list`, with the status of each stage; `articles`,
  `issues` and `poll`, in beta, on a feed of `cloudforce-one.threat-signals.feeds`; `grouped` on a key of
  `workflows.concurrency`; `uri` on each selected GitLab group and project of a `zero-trust.casb.integrations`
  integration; `enterprise_account_creation` in an organization's `meta.tenant_flags`; `unit_count` on the buyers, data
  points and totals of `pay-per-use.usage-stats.getAccount`, beside `usage_count`, which counts events;
  `searchForAgents` in `meta.processors.agentReadiness.checks.contentAccessibility` of a `url-scanner.scans.get` result;
  `abr_multiplier` in the `statistics` of an Analytics SQL query, such as `sql.query`'s; `initiated_by` and
  `superseded_by` on a scan of `managed-defense.vulnerability-discovery.scans`; and `description` on the default device
  settings profile.
- `alert_enabled` in `cloudforce-one.threat-intel.events.queries` is no longer deprecated, as the spec says it sends
  notifications again.
- `types/*` export the models that Forge's release wrote in place, such as `DnsFirewallCluster`, `DnsViewInput` and
  the `ApiResponseCommon` of several modules.
- `ItemOf` takes a dotted key, for items further down in a result, as `d1.insights.recommendations` pages
  `result.recommendations.items`, and a `Pagination`'s `items` can be one.

### Changed

- The spec is the `openapi.json` of a cloudflare/api-schemas commit, as cf's is since 2026-11-23, rather than Forge's
  `openapi.forge.json` release of it, which leaves the account-or-zone operations hidden and unnamed from `0c348dc4`
  on. Types follow it where the release changed the spec:
  - A recursive type refers to itself where the release cut it short as `{ [key: string]: unknown }`, such as
    `JsonValue` in `types/flagship`, `CrawlJsonValue` in `types/brapi` and an `ActiveSession`'s `breakout_rooms` in
    `types/realtimekit`.
  - A value whose alternatives include `""` takes only those, where the release took any string: `model` and
    `reranking.model` in `autorag.aiSearch` and `autorag.search` take the listed models or `""`, and
    `notification_email` in `load-balancers.pools.bulkEdit` and `user.load-balancers.pools.bulkEdit` takes only `""`,
    as its description says.
- Doc comments of the account-or-zone operations list token permissions for an account and for a zone apart where the
  two differ, such as `Account Custom Pages Write` and `Custom Pages Write`, rather than one set for both.
- Doc comments of operations the spec names by an alias, such as those in `o11y` and `workflows.instances.pause`, list
  their token permissions, and the 24 in `o11y` that the spec says are in beta, such as `o11y.issues.list`, say so.
- Doc comments of the `workers-for-platforms.dispatch-namespaces` operations list the token permissions the spec now
  gives them beside `Workers Scripts Write`, such as `Workers Admin` and `Workers Namespace Admin`, and 3 that listed
  none list theirs.
- Doc comments of other operations list the token permissions the spec now gives them: 425 that listed none, such as
  those in `zero-trust.access`, `zero-trust.cws` and `zero-trust.gateway`, and 577 that listed others, most of them
  more, such as `Workers Admin` or `AI Search Index Engine`. Some reads list only a write permission:
  `builds.deploy-hooks.get` and `list` list `Workers CI Write` without `Workers CI Read`, and
  `browser-run.devtools.browser.targets.get` and `list` list `Browser Run Write` without `Browser Run Read`.
  `builds.deploy-hooks.create`, `delete` and `replace`, `browser-run.devtools.browser.live-view.create` and
  `ssl.recommendations.get` list none, as the spec no longer gives them any.
- What the spec requires in a branch of a `oneOf` or `anyOf`, of a field that a schema around it declares, is required:
  - `builds.create`, `builds.previews.createBuild` and `builds.triggers.createBuild` need `branch` or `commit_hash`;
    `stream.videos.copy` `input` or `url`; `abuse-reports.mitigations.review` `appeals` or `type`;
    `email-sending.send` `to`, `cc` or `bcc`, and `text` or `html`; `email-sending.subdomains.update`
    `drop_suppressed_recipients` or `preview_enabled`; `magic-transit.apps.create` `hostnames`, `ip_subnets` or
    `source_subnets`; `magic-transit.apps.edit` and `update` any of those, `name` or `type`; and
    `magic-transit.sites.app-configuration.create` `breakout` or `priority`. A field that may be `undefined` no longer
    counts as given, so check it first.
  - In results, a transferable domain of `registrar.registrations.transferCheck` has its `pricing`, and a ramp of
    `magic-transit.cf1-sites.ramps` has one of its kinds, such as `gre`.
- `workers.versions.profile` takes `actor_id` and `namespace_id` together or not at all, as the API refuses either
  alone.
- A device settings profile's Split Tunnel entry takes `address` or `host`, not both, as the API refuses an entry with
  neither or with both, though the spec now says so only in its description. An entry with both no longer compiles.
- `zero-trust.risk-scoring.get` and `zero-trust.risk-scoring.summary.get` are paginated, over a user's `events` and an
  account's `users`, and take an order. `get` also takes a time range and a time zone.
  `zero-trust.risk-scoring.behaviours.update` takes a behavior's `points` beside its `risk_level`, which it no longer
  requires.
- `accounts.subscriptions.get` and `user.subscriptions.list` are paginated, and take `page` and `per_page`.
- `ai-gateway.billing.topup.getEligibility` is no longer in beta.
- Forge is 0.4.0. From 0.3.0 on, it reads a `required` beside an `allOf`, as a restated branch already did, so no field
  changes. It writes some models in place, so `types/access` no longer exports `AppRespEmbeddedTargetCriteriaInfra` and
  `AppRespEmbeddedTargetCriteriaSelfHosted`, `types/dns-settings` `DnsView`, `types/smartshield`
  `SmartShieldSettings`, and `types/waf-managed-rules` `Base`, `Group` and `SchemasBase`. Name the type that holds
  one instead, such as `DnsViewResponse`.
- A field whose schema, or a branch of its `allOf`, the spec marks deprecated, rather than the field itself, is
  `@deprecated`, such as a Logpush job's `frequency` and `logpull_options`, an Access application's
  `self_hosted_domains`, a tunnel's `connections`, D1's `num_tables` and a Worker script's `placement_mode`.
- `brand-protection.urls.get` and `submit` are deprecated, where they were in beta: the spec says they're unused, aren't
  the same as Brand Protection's v1 URL routes, and will be removed on 2027-03-01.
- A list's `num_referencing_filters`, from `rules.lists`, is `@deprecated`, as the spec says it always returns 0 and
  doesn't count references from rulesets.
- Doc comments of `r2.buckets.domains.custom.createLegacy`, `deleteLegacy` and `listLegacy` say they will be removed on
  2027-06-30. Those of `deleteLegacy` and `createLegacy` say that removing a domain disables it, so attaching it again
  no longer enables it, and that `deleteLegacy` fails with 404 for a bucket that doesn't exist.
- Device settings profiles take `null` on update to unset a `description`, and on create and update for a fallback
  domain's `description` and `dns_server`. A profile's `virtual_networks` needs `allowed` and `default` only when
  first set, and the `excludes` and `includes` updates of a profile take `null` as their body.
- Types follow the spec's other changes. Those that can break a call:
  - `cloudforce-one.threat-signals.articles.list` and `cloudforce-one.threat-signals.search` take a list as `feed_id`:
    give one feed as `[feed_id]`.
  - `turnstile.widgets.create` no longer takes `page`, `per_page`, `order`, `direction` and `filter`, which are
    `list`'s, and `turnstile.widgets.update` no longer takes `region`, which can't change after creation.
  - `web3.hostnames.delete` and `web3.hostnames.ipfs-universal-paths.content-lists.entries.delete` no longer take a
    `body`.
  - `url-scanner.scans.create` no longer takes `CD`, `CW`, `GD`, `GU`, `HT`, `LR`, `MA`, `MM`, `MW`, `TJ` and `UZ`
    as its `country`.
  - DEX notification outcomes from `zero-trust.dex.notifications` no longer have `sample_interval`, nor their counts
    `estimated`, as the counts are exact. The results of `pay-per-use.enabled-domains.list`,
    `pay-per-use.pricing.listOperators` and `pay-per-use.proposals.list` no longer have `non_billable_since`.
  - Risk scoring behaviors and events have `points`, `zero-trust.risk-scoring.get` always has `last_reset_time`, a
    user's `max_risk_level` from `zero-trust.risk-scoring.summary.get` can be `unset`, and
    `zero-trust.risk-scoring.behaviours.update` returns every behavior as a `Behaviors`, rather than an
    `UpdateBehaviors`.
  - `cloudforce-one.requests.messages.list` takes numbers as `page` and `per_page`, where it took strings, and Spectrum
    applications take only `direct` or `worker` as `traffic_type`, where they took any string.
  - `types/teams-devices` no longer exports `ExcludeSplitTunnelWithAddressRequest`,
    `ExcludeSplitTunnelWithHostRequest`, `IncludeSplitTunnelWithAddressRequest` and
    `IncludeSplitTunnelWithHostRequest`, the two kinds of a device settings profile's Split Tunnel entry. Name
    `SplitTunnelRequest` or `SplitTunnelIncludeRequest` instead, which list them.
  - `zero-trust.access.users.revoke` takes `devices` only in its `body`, which already took it, and no longer as a query
    parameter: move it into `body`.
  - `scheduledDeletion` of a Stream video and `deleteRecordingAfterDays` of a live input can be `null` in a result, so
    check them first. A request can send `null` for them, which their descriptions say removes a scheduled deletion, and
    for a live input's `defaultCreator`.

## [0.4.0] - 2026-11-22

This release breaks calls: each breaking change below says how to update one.

### Breaking

- **33 operations are renamed by the spec,** now generated from Forge's `openapi@2b2a4d86` rather than `debf614f`. cf's
  commands take the same names. Each keeps the shape of its request and result, but their types take the new name, so
  import them from the new path under that name, such as `EditRequest` for `UpdateRequest` in `realtime/kit/apps`, or
  `BulkDeleteRequest` from `kv/keys` for `DeleteRequest` from `kv/bulk`:

  | Was | Now |
  | --- | --- |
  | `builds/repos/connections`: `upsert` | `builds/repos/connections`: `replace` |
  | `builds/triggers`: `update` | `builds/triggers`: `edit` |
  | `builds/triggers/environment-variables`: `upsert` | `builds/triggers/environment-variables`: `edit` |
  | `builds/workers`: `update` | `builds/workers`: `edit` |
  | `cloudforce-one/rules/email`: `updatePendingApproval` | `cloudforce-one/rules/email/approvals`: `replace` |
  | `dns/dnssec/list`: `zsks` | `dns/dnssec/zsks`: `list` |
  | `dns/records`: `batch` | `dns/records`: `bulkApply` |
  | `email-routing/addresses`: `update` | `email-routing/addresses`: `edit` |
  | `email-routing/settings`: `apply`, `update` | `email-routing/settings`: `replace`, `edit` |
  | `batch` in the 7 `email-security/*` groups that have it, such as `email-security/domains` | `bulkApply`, or `bulkDelete` in `email-security/sending-domain-restrictions`, which only deletes |
  | `hyperdrive`: `update` | `hyperdrive`: `edit` |
  | `kv/bulk`: `delete`, `get`, `put` | `kv/keys`: `bulkDelete`, `bulkGet`, `bulkPut` |
  | `network/subnets/initial-resolved-ip`: `edit` | `network/subnets/initial-resolved-ip`: `replace` |
  | `update` in `realtime/kit/apps`, `realtime/kit/meetings`, `realtime/kit/meetings/participants`, `realtime/kit/presets` and `realtime/kit/webhooks` | `edit` |
  | `user/load-balancers/pools/edit/pools`: `pool`, `pools` | `user/load-balancers/pools`: `edit`, `bulkEdit` |
  | `bulk` in `workers/secrets` and `workers-for-platforms/dispatch-namespaces/scripts/secrets` | `bulkEdit` |
  | `zero-trust/access/targets/bulk`: `replaceTags`, `update` | `zero-trust/access/targets`: `bulkReplaceTags`, `bulkCreate` |

- **`types/registrar-api` and `types/registrar-api-sandbox` are `types/registrar` and `types/registrar-sandbox`,** with
  the same types. Change the import path.
- **`ai-gateway.billing.topup.eligibility`, `limits` and `config.get` are gone,** as the spec deprecates them. Read the
  eligibility with `ai-gateway.billing.topup.getEligibility`, a GET without a body, which returns another type.
  `types/aig-billing` no longer exports `GetTopupEligibilityResult`, `GetTopupLimitsResult`, `GetTopupConfigResult`
  or `GetAuthoritativeTopupEligibilityResult`. Use `GetTopupEligibilityV2Result`, the new operation's result.

### Added

- 12 operations: `tunnels.hostnames.create`, `delete`, `edit`, `get` and `list`,
  `ai-gateway.billing.topup.getEligibility`, `cloudforce-one.priority-intelligence.topics.list` and
  `cloudforce-one.requests.quota.get`, whose responses the spec now describes, `createLegacy`, `deleteLegacy` and
  `listLegacy` in `r2.buckets.domains.custom`, for the deprecated `custom_domains` route, and
  `pages.deploy-hooks.trigger`, which starts a deploy hook's deployment.
- Doc comments say when an operation throws an `ApiError` with status 304, which a caller may take for success:
  `pages.deploy-hooks.trigger` when a deployment of the branch's latest commit already exists, and 7 GETs given a
  matching `If-None-Match` or `If-Modified-Since`, such as `r2.objects.get`.
- 8 list operations are paginated, so `paginate` and `page` take them, and they take `page` and `per_page`:
  `network.virtual-networks.list`, `pages.domains.list`, `queues.list`, `ssl.keyless-certificates.list`,
  `ssl.mtls-certificates.list`, `ssl.origin-tls-client-auth.hostname-certificates.list`,
  `ssl.origin-tls-client-auth.zone-certificates.list` and `zones.hostnames.settings.tls.get`. `send` returns what it
  did. Given an `offset`, `paginate` moves it on for the last 4, as their spec says an offset wins over the page
  number.
- `dns.records.list` takes `cursor` and `prev_cursor`, which page by cursor: an empty `cursor` starts. `paginate` pages
  it by number, as the API does without a cursor, and by cursor when given a `cursor`, even an empty one. Given a
  `prev_cursor`, it goes back to the first page, so earlier pages come later.
- Worker versions have `env`, their bindings as a map by name, beside `bindings`. In `workers.versions.latest.edit`,
  whose body is now a `VersionPatchInput`, an entry set to `null` removes that binding and keeps the others.
- `r2.temporary-credentials.create` takes S3 `actions` in place of a `permission`. Its type takes exactly one of them.
- `stream.videos.copy` and `stream.videos.direct-upload.create` take `encodingMode`, to make a preview rendition
  first, and Stream videos report it with `previewStatus`.

### Changed

- Types follow the spec's other changes. Those that can break a call:
  - `tags.resources.delete` takes `resource_id`, `resource_type` and `worker_id` beside `account_id` or `zone_id`,
    sent in the query, and no longer takes a `body`. Move the fields out of `body`. `types/resource-tagging` no longer
    exports `DeleteTagsRequestAccountLevel`, its body's type. It still requires `worker_id` for a `worker_version`,
    and no other resource takes one, as below.
  - `alerting.destinations.webhooks.update` takes only `name`, as the spec now says `url` and `secret` can't be
    changed. To change them, delete the webhook and create another.
  - `security-txt.update` requires `contact` and `expires`, and `security-txt.get` always returns them.
  - `pipelines.list` takes `per_page` as a number, not a string.
  - Workers' observability settings no longer have `agents.destinations`, wherever they're sent or read, such as in
    `workers.previews.update`.
  - `zaraz.config.update` takes a `ZarazConfigBodyInput`, and `types/zaraz` no longer exports `ZarazConfigBody`.
  - `realtime.kit.meetings.active.kick` and `mute` require `participant_ids` and no longer take
    `custom_participant_ids`. The `participants` they return have only an `id`, as `ActionParticipant`s, and
    `types/realtimekit` no longer exports `SessionParticipant`.
  - `realtime.kit.sessions.transcripts.export` returns `session_id` in place of `sessionId`.
- `realtime.kit.meetings.active.muteAll` can be sent without a body, and its `allow_unmute` is deprecated, as the API
  ignores it: a muted participant can unmute themselves if their preset lets them produce audio.
- Request types reject query parameters the API refuses together, so such a call fails to compile, not with a 400.
  Send one of them:
  - `dns.records.list`: one of `page`, `cursor` and `prev_cursor`. `zero-trust.dex.isps.list` and
    `workflows.instances.list`: one of `page` and `cursor`.
  - `custom-hostnames.list`: one of `hostname`, `hostname.exact`, `hostname.startsWith`, `hostname.contain` and `id`.
  - `zero-trust.identity-providers.scim.users.list` and `groups.list`: `cf_resource_id`, `idp_resource_id`, or the
    other filters.
  - 7 Radar operations: `dateRange`, or both `dateStart` and `dateEnd`. They're the `list` of `radar.annotations`,
    `radar.annotations.outages`, `radar.bgp.hijacks.events`, `radar.bgp.leaks.events` and `radar.traffic-anomalies`,
    and `radar.annotations.outages.locations` and `radar.traffic-anomalies.locations.get`.
  - `tags.resources.get` and `delete`: `worker_id` for a `worker_version`, and for no other resource. A
    `resource_type` typed as the whole `AccountResourceType` fits neither, so narrow it first:
    `type === 'worker_version' ? { resource_type: type, worker_id } : { resource_type: type }`. With `zone_id`,
    they take `access_application_id` for an `access_application_policy` alone, as below.
- `paginate` throws a `TypeError`, before sending anything, for a request that sets what the API refuses beside the page
  number or cursor it moves on: a `cursor` for `zero-trust.dex.isps.list`, `page` for `workflows.instances.list`, or
  `page` beside a cursor for `dns.records.list`. It does so whatever the list's length, and the message says which
  parameter to leave out, or to read one page with `client.page`.
- Some results can hold values they couldn't:
  - A resource's `type` can be `'app_library_application'` in the results of `tags.resources.get`, `list` and
    `update`.
  - A CNI from `network-interconnects.cnis.create`, `get` and `update` can have `null` as its `bgp` and `bgp_mode`.
  - A `browser-run.crawl.get` record can have `null` as its `html`, `markdown` and `json`, and its `json` can be an
    array or a string.
  - `radar.entities.asns.get` returns `confidenceLevel` only when asked with `includeConfidenceLevel: true`.
  - A step in `workflows.instances.get` can leave out `end`.
  - A realtime-kit session's `ended_at`, in `realtime.kit.sessions.get` and `list` and
    `realtime.kit.meetings.active.get`, can be `null`.

### Fixed

- Realtime recordings' `storage_config` no longer promises `access_key`, `password` or `private_key` in the results
  of `realtime.kit.recordings.get`, `list`, `start` and `control`, as the API never returns them. Nor does
  `realtime.kit.recordings.start` require them, as for other write-only fields.
- `tags.resources.get`, `delete` and `update` can tag a zone's resources. With `zone_id`, they took only the account's
  resource types, which the zone route refuses. Now they take the zone's, such as `zone` and `dns_record`, and
  `update` takes the zone's body, a `SetTagsRequestZoneLevel`. An `access_application_policy` takes its
  `access_application_id`: in the query for `get` and `delete`, and in the body for `update`. With `account_id`, they
  take the account's as before. A call that sends the account's resource type or body with `zone_id` no longer
  compiles, as the API refuses it. Nor does one whose scope is typed as `AccountOrZone`, as it could be either, so
  narrow it first: `scope.zone_id === undefined ? { ...scope, resource_type: 'worker', resource_id } : { ...scope,
  resource_type: 'zone', resource_id }`.
  `types/resource-tagging` exports `ZoneResourceType` and the zone's body types.

## [0.3.0] - 2026-11-12

This release breaks calls: each breaking change below says how to update one.

### Breaking

- **58 operations are renamed by the spec,** now generated from Forge's `openapi@debf614f` rather than `07fc9fa4`.
  Most names now follow their routes, and cf's commands take the same ones. Each moved to another import path,
  another export, or both:

  | Was | Now |
  | --- | --- |
  | `builds/logs`: `get` | `builds`: `logs` |
  | `dns/zone-transfers/force-axfr`: `create` | `dns/zone-transfers`: `forceAxfr` |
  | `dns/zone-transfers/outgoing/status`: `get` | `dns/zone-transfers/outgoing`: `status` |
  | `queues/subscriptions`: `update` | `queues/subscriptions`: `edit` |
  | `r2/buckets/sippy`: `delete`, `update` | `r2/buckets/sippy`: `disable`, `enable` |
  | `workers-builds/workers`: `migrateToPreviews` | `builds/workers`: `migrateToPreviews` |
  | `workers-builds/workers/previews`: `createBuild`, `edit`, `get`, `list`, `listBuilds` | `builds/previews`: the same, with `update` for `edit` |
  | `summaryV2` and `timeseriesGroupsV2`, in the 10 `radar/*` groups that have them, such as `radar/http` | `summary` and `timeseriesGroups` |
  | `radar/ai/timeseries-groups`: `summary` | `radar/ai/bots`: `summary` |
  | `radar/annotations/outages`: `get` | `radar/annotations/outages`: `list` |
  | `radar/as112/top`: `locations`, `dnssec`, `edns`, `ipVersion` | `get` in `radar/as112/top/locations` and its `dnssec`, `edns` and `ip-version` |
  | `radar/bots/web-crawlers`: `summary`, `timeseriesGroups` | `radar/bots/crawlers`: the same |
  | `radar/entities`: `get` | `radar/entities/ips`: `get` |
  | `get` in `radar/http/ases`, `radar/http/locations` and the 8 groups inside each | The same under `radar/http/top`, with `http-version` for `http-method` |

- **`builds.create` and `radar.traffic-anomalies.get` are other operations now.** `builds.create` starts a build for
  a Worker by its `external_script_id`, and starting one from a trigger is `builds.triggers.createBuild`, with the
  same request as before. `radar.traffic-anomalies.get` reads one anomaly by `uuid`, which was `getById`, and listing
  them is `list`. A typed call to either under its old meaning no longer compiles, as each needs another path
  parameter.
- **`dns.domainconnect.getHeartbeat` is gone,** as the spec no longer has `GET /_heartbeat`.

### Added

- 20 operations, such as `builds.retry`, `builds.workers.purgeCache`, `browser-run.script.create`,
  `d1.insights.queries`, `pipelines.sinks.update`, `tunnels.config.delete` and `zero-trust.region.get`.

### Changed

- Types follow the spec's other changes. Those that can break a call:
  - `realtime.turn.keys.create` returns the key as `secret`, not `key`.
  - `network.subnets.warp.edit` no longer takes `network`.
  - The `zones.holds` operations return `include_subdomains` as a `boolean`, not a `string`.
  - `zero-trust.casb.applications.list` takes only `'fedramp'` or `'standard'` as its `environment`.
  - `realtime.kit.apps.update` no longer returns `cf_account_tag` or `is_org_on_kv`.
  - `stream.webhooks.update` takes `notificationUrl`, the name Stream's docs send, in place of `notification_url`,
    which the spec now hides from SDKs. Rename the field.
  - `types/iam` no longer exports `AccountInput`, and `types/stream` no longer exports `WatermarkAtUpload_2`: use
    `ComponentsSchemasAccountInput`, which `accounts.update` takes, and `WatermarkAtUpload`.
  - `workers.legacy.scripts.content.get` and `workers-for-platforms.dispatch-namespaces.scripts.content.get` return a
    `Uint8Array`, not a `string`. The spec now says what the API sends: `multipart/form-data` for a module Worker, one
    part per module, which can be binary, such as WebAssembly, and `application/javascript` for a service-worker
    script. Split the modules with `new Response(bytes, { headers: { 'content-type': type } }).formData()`, with `type`
    taken from the response through `onResponse`, or decode a script with `new TextDecoder().decode(bytes)`.
- Some results can hold values they couldn't, so an exhaustive `switch` over them needs more cases:
  `alerting.policies.get` and `list` have 22 more `alert_type`s, `abuse-reports.mitigations.list` and `review` have
  `'domain'` as an `entity_type`, `workflows.versions.graph` has `step_runner` and `step_dynamic` nodes, and an
  `ai-search` instance's `type` can be `'d1'` in the results of `create`, `delete`, `get`, `list` and `update`.

### Fixed

- **The `dns.domainconnect` operations reach the API.** The spec leaves out the `/dns/domainconnect` their routes are
  under, so `getDomainSettings`, `getProviderConfiguration` and `getProviderTemplate` failed with 404, "No route for
  that URI". The new `postVerify` is sent to `v2/verify`, where the API serves it, rather than the spec's `v1`.

## [0.2.1] - 2026-11-08

### Added

- `ApiError` can be made from a status and any headers, without a `Response`, a method or a path:
  `new ApiError({ status: 403 }, body)`, as a test needs. Its message then starts `A request failed with 403`.
- `@libreflare/cloudflare-sdk/testing` gives `createMockClient()`, a client for tests whose `.on(operation, handler)`
  answers an operation from a handler typed from it, in place of the API. `withResultInfo` answers page by page. A
  test no longer mocks `send` by hand, with a cast to `Client['send']`.

### Changed

- **An `ApiMessage` has a `message` only when the server sent one.** An entry of `ApiError.errors` or `messages`
  without one, such as Builds' `{ issues, name: 'ZodError' }` or `{ code, detail }`, no longer gets its JSON as its
  `message`, so code that shows an entry's message can skip it. `ApiError`'s own message still shows such an entry
  as JSON. Replace `entry.message` with `entry.message ?? fallback`, including in a template string, where a missing
  one would read `undefined`. A `message` that isn't a string is left out too.

### Fixed

- **A ruleset's `rules` can be absent,** as an empty ruleset leaves them out, in the result of the 11 operations that
  return a whole ruleset, such as `rulesets.get`, `rulesets.entrypoint.update`, `rulesets.versions.get` and
  `rulesets.rules.delete`. Read `ruleset.rules ?? []`.
- `ClientOptions.headers`' doc names `api-version`, the header the API reads a version date from, rather than
  `Cloudflare-Version`.
- The `builds` map of `builds.versions.get` says it's keyed by the version ID asked for.

## [0.2.0] - 2026-11-08

This release breaks calls: each breaking change below says how to update one.

### Breaking

- **An account-or-zone operation takes `account_id` or `zone_id`.** The 134 operations on a
  `/{account_or_zone}/{account_or_zone_id}` route, such as `rulesets.list` and `logpush.jobs.list`, no longer take
  `account_or_zone` and `account_or_zone_id`. Replace `{ account_or_zone: 'zones', account_or_zone_id: id }` with
  `{ zone_id: id }`, and `'accounts'` with `{ account_id: id }`. Giving both or neither is a compile error, and a
  `TypeError` without types. Type a helper's scope as the new `AccountOrZone`: an `Omit` or `Pick` of a request type
  loses the rule.
- **31 operations are renamed**, mostly `account-` groups from before the account and zone routes were merged. Each
  moved to another import path, another export, or both:

  | Was | Now |
  | --- | --- |
  | `cloudforce-one/requests`: `cloudforceOneRequestGet`, `…List`, `…New`, `…Update` | `cloudforce-one/requests`: `get`, `list`, `create`, `update` |
  | `custom-pages/account-assets`: `create`, `delete`, `get`, `list`, `update` | `custom-pages/assets`: the same |
  | `custom-pages/account-custom-pages`: `get`, `list`, `update` | `custom-pages`: the same |
  | `custom-pages/account-custom-pages/preview-tokens`: `create` | `custom-pages/preview-tokens`: `create` |
  | `logpush/account-datasets/fields`: `get` | `logpush/datasets/fields`: `get` |
  | `logpush/account-datasets/jobs`: `get` | `logpush/datasets/jobs`: `get` |
  | `logpush/account-jobs`: `create`, `delete`, `get`, `list`, `update` | `logpush/jobs`: the same |
  | `logpush/account-ownership`: `create` | `logpush/ownership`: `create` |
  | `logpush/account-ownership/validate`: `create` | `logpush/ownership`: `validate` |
  | `logpush/account-validate`: `destinationExistsDelete` | `logpush/validate`: `destinationExists` |
  | `logpush/account-validate/destination`: `delete` | `logpush/validate`: `destination` |
  | `logpush/account-validate/origin`: `create` | `logpush/validate`: `origin` |
  | `monetization/account-eligibility`: `check`, `get` | `monetization/eligibility`: the same |
  | `tags/account-resources`: `delete`, `get`, `update` | `tags/resources`: the same, beside `list` |
  | `waiting-rooms/account-waiting-rooms`: `list` | `waiting-rooms`: `list` |

- **Builds' `version_ids` and `external_script_ids` are lists**, which the runtime sends joined with commas, as their
  descriptions say. Replace `version_ids: id` with `[id]`, and `'a,b'` with `['a', 'b']`, in `builds.versions.get`
  and `builds.latest.get`. `types/builds` no longer exports `VersionIds` or `ExternalScriptIds`.
- **A ruleset rule needs its `action`,** in every variant of `RequestRule` and `RequestRuleInput`, as the API refuses
  a rule without one. The exception is `rulesets.rules.update` with a `position` alone, which moves a rule. A
  `position` beside any other field of a rule is a whole rule, so it needs the `action` too.
- **A rule's `action_parameters` take only its action's own keys,** as the API refuses any other. A `block` rule with
  redirect parameters is a compile error. The six actions without parameters (`challenge`, `js_challenge`,
  `managed_challenge`, `log`, `force_connection_close` and `ddos_dynamic`) take none. The API accepts `{}` there, but
  drops it.
- **The base `Rule` and `RuleInput` types no longer declare `action_parameters`.** Type any rule as `ResponseRule`
  (or `RequestRule` for one being sent): `Partial<Rule>` becomes `Partial<ResponseRule>`. `action_parameters` can be
  read on any of them.

### Added

- `send` types a ruleset write's dry run. For `rulesets.create`, `rulesets.update`, `rulesets.entrypoint.update`,
  `rulesets.rules.create`, `rulesets.rules.update` and `rulesets.rules.delete`, it returns `null` when the request
  has `dry_run: true`, and the ruleset without `| null` when `dry_run` is left out or `false`. When it may be
  either, as an optional `true` or a `boolean` may, the result is both. Their result types, such as `CreateResult`,
  still include `null`. These operations are typed as the new `DryRunOperation`.
- A numeric path parameter, such as Logpush's `job_id`, takes the number the API sends as well as text. The 57 such
  parameters were `string` only.
- `ApiMessage` declares `documentation_url` and `source`, whose `pointer` names the field a validation error is
  about, such as `/rules/0/action`.
- A Logpush job declares the `filter`, `logstream` and `time_created` the API sends.
- `Operation` declares `accountOrZone` and `dryRun`, for an operation written by hand: `accountOrZone: true` has the
  runtime fill an account-or-zone route from `account_id` or `zone_id`.

### Changed

- An error names the route it was sent to, such as `GET /zones/{zone_id}/rulesets failed with 403: …`, rather than
  `/{account_or_zone}/{account_or_zone_id}/rulesets`.
- An entry of `ApiError.errors` or `messages` leaves out a `code` that isn't a number or a string, a
  `documentation_url` that isn't a string, a `source` that isn't an object, and a `pointer` in it that isn't a string.
  `ApiError.body` keeps the response as sent.
- `logpush.jobs.list` returns `LogpushJob[]`, no longer `(LogpushJob | null)[]`. `logpush.jobs.get` can still return
  `null`.

## [0.1.0] - 2026-11-07

The first release.
