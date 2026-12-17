# Phase 136 — Private Security Activity History

## Scope
- Record successful sign-ins/sign-outs, session revocations, and two-factor authentication changes.
- Display the latest 30 events in Account Security; the API caps results at 50.
- Store only event category, bounded device label, session reference, and timestamp.
- Do not store IP addresses, raw user-agent strings, passwords, authentication codes, recovery codes, or message content.
- Keep event reads authenticated and scoped to the signed-in account.

## Compatibility and safety
- Additive, idempotent SQLite table and index; no existing rows are rewritten or deleted.
- No new dependency, environment variable, external service, or background worker.
- No production migration or deployment is included in this PR.

## Verification
- JavaScript syntax checks and isolated tests cover event allowlisting, metadata bounds, account scoping, and query limits.
- Verify authenticated activity rendering in staging before production deployment.
