# TODO

- **Show which 2xx status answered.** 21 generated operations declare two JSON 2xx statuses, and `send` returns only the
  result, so a caller needs a call's `onResponse` to read the status. Some of those bodies have nothing that tells them
  apart, such as `containers.snapshots.delete`'s, whose 200 means deleted and 202 still running. Others are D1's
  database `export` and `import` (200, 202) and registrar registrations (201, 202). A way for the runtime to return the
  status beside the result, such as a variant of `send`, would close it. Raised in review on 2026-12-04, on spec
  `811f92e0`.
- **Follow a cursor kept in `result`.** A cursor list reads its next cursor from `result_info` only. Of the 16 lists that
  `_meta/report.json` leaves unpaginated as "cursor parameter, but no next cursor in result_info", 10 keep it in
  `result` beside their items, as `cursor`, `next_cursor`, `nextCursor` or `next_page_token`, such as
  `pay-per-use.publishers.list` and `pay-per-use.enabled-publishers.list` at `result.cursor`. Letting `next` point
  into `result` too, in the runtime and in the inference, would page them. Raised in review on 2026-12-08, on spec
  `8cca8c91`.
- **Show the OAuth scopes an operation takes.** Doc comments list its API token permissions, from `x-api-token-group`,
  but not its OAuth scopes, which the spec lists as `x-forge-oauth-scopes`, such as `logs.write` and
  `observability.write` for a zone's `logpush.jobs.list`. 2,930 of the 3,415 generated operations list their own. 130 of
  the 134 that take an account or a zone have them only on the copies for one account and one zone, where 95 differ by
  scope, as `account-logs.write` and `logs.write` do, so `permissionsOfCopies` in `generator/prepare.ts` would carry
  them over as it does token permissions. Aliases need the key in `OPERATION_EXTENSIONS`. The other 355 list none, and
  should show nothing rather than that none is needed. That any one scope is enough is read from lists such as
  `dns.read` and `dns.write` on a GET, so check it live before the comment says so. Asked for on 2026-12-16, on spec
  `135328df`.
