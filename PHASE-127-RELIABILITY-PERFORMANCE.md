# Phase 127 — Reliability and performance

## Scope

Phase 127 strengthens the existing in-process operational telemetry and adds a safe readiness probe for the current SQLite-backed production runtime.

### Changes
- Replace repeated array shifting with a fixed-size circular latency sample buffer (maximum 1,000 API requests).
- Preserve lifetime request and server-error counters while exposing HTTP status-class totals, method totals, slow-request count (>= 1 second), maximum observed latency, average latency, and p95 sampled latency.
- Reject invalid metric samples and normalize method labels.
- Keep request paths, query strings, bodies, credentials, and user identifiers out of telemetry.
- Keep the existing `/health` process-liveness endpoint and add `/health/ready`, which performs a read-only `SELECT 1` against the active SQLite connection. It returns 200 when ready and 503 when the database is unavailable.
- Mark health responses `Cache-Control: no-store` so monitoring does not cache stale health state.
- Add isolated unit/contract tests and a dedicated Node 22 GitHub Actions workflow.

## Operational interpretation

- `/health` indicates that the HTTP process is responding; it does not prove database availability.
- `/health/ready` checks the database connection with a read-only query. It does not write, migrate, repair, or restore data.
- Existing administrator operations analytics continues to consume the same observability snapshot and now receives the additional fields.
- Counters and samples are process-local and reset on restart. The 1,000-entry sample window is bounded; lifetime counters are not durable across restarts.
- This phase does not add a paid monitoring vendor, external alert destination, background load generator, new dependency, environment variable, database schema change, or Render plan change.

## Validation

Run:

```sh
node --test test/phase127-reliability-performance.test.js
```

The CI workflow also performs `npm ci` on Node 22 before running the tests.

## Release safety

- Separate feature branch and pull request.
- No production database writes or schema changes.
- No Supabase, backup bucket, credentials, or user data changes.
- No Render configuration or environment changes.
- Do not merge or deploy until CI is green and the pull request is reviewed.
