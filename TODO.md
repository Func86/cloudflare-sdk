# TODO

- **Show which 2xx status answered.** 21 generated operations declare two JSON 2xx statuses, and `send` returns only the
  result, so a caller needs a call's `onResponse` to read the status. Some of those bodies have nothing that tells them
  apart, such as `containers.snapshots.delete`'s, whose 200 means deleted and 202 still running. Others are D1's
  database `export` and `import` (200, 202) and registrar registrations (201, 202). A way for the runtime to return the
  status beside the result, such as a variant of `send`, would close it. Raised in review on 2026-12-04, on spec
  `811f92e0`.
