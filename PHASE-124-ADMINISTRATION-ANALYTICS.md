# Phase 124 — Administration and analytics

## Scope
- Add a separate administrator dashboard at `/admin.html`.
- Authenticate every administration request with the existing signed Waltajjii JWT and verify the current database role on every request.
- Bootstrap initial administrators only from the server-side `WALTAJJII_ADMIN_USER_IDS` allowlist (comma-separated numeric user IDs). No public self-promotion route exists.
- Provide aggregate platform counts, seven-day message activity, paginated user lookup, administrator role management, and a recent audit log.
- Record role changes transactionally and protect the acting administrator, environment-configured primary administrators, and the last remaining administrator.

## Operational metrics interpretation
- HTTP metrics are in-process and reset when the service restarts. Latency percentiles are based on a bounded rolling sample of at most 1,000 API requests.
- These metrics describe the current running instance only; on a multi-instance deployment they are not a fleet-wide aggregate.
- Process memory and event-loop delay are point-in-time measurements. SQLite size is an approximation based on page count × page size.
- Organizational analytics use the organization and department labels voluntarily entered in user profiles; they do not infer affiliations.

## Privacy and safety
- Analytics never return message text, private media paths, passwords, hashes, or authentication tokens.
- Admin API responses are marked `Cache-Control: no-store`.
- Dashboard authentication uses the existing login endpoint; its access token remains in memory and is cleared on sign-out.
- Existing user and group data is preserved. The only schema changes are an additive `users.role` column and `admin_audit_logs` table/index.
- No account suspension, message deletion, or private-content inspection is included in this phase.

## Initial setup
1. Identify the intended initial administrator's numeric user ID from a trusted database administration session.
2. Add `WALTAJJII_ADMIN_USER_IDS` to the Render service environment, containing only that ID (or a comma-separated list of approved primary administrator IDs).
3. Deploy/restart the service so the additive schema migration runs and the allowlisted account is granted administrator role.
4. Open `/admin.html` and sign in using that account.

Do not set this variable to a username or expose it to browser code. Keep it restricted to trusted operators.
