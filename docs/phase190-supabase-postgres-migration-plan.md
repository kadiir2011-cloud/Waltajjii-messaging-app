# Phase 190 — Supabase PostgreSQL persistence migration

## Status

Discovery and migration design only. No production database, Render service, Supabase production project, user account, message, group, or media object has been changed.

- Parent release candidate: `75c9be302b37cd5248d58c88ff0e902c2d9db1a5` (Phase 189).
- Branch: `phase190-supabase-postgres-persistence`.
- Selected deployment constraint: retain Render Free; do not add paid Render infrastructure.
- Staging Supabase project: `samwfktbrrbshhfhttsy` (`ACTIVE_HEALTHY`, PostgreSQL 17.11). This is the existing staging media project; it is the only target for isolated schema rehearsal.
- Production Supabase project: `xprqnfhoxwbhrafuqvqc`. It is not a migration target during this phase.

## Findings from the Phase 189 source

1. `src/server.js` imports `./db` directly and uses the returned database synchronously throughout HTTP routes, Socket.IO handlers, scheduled reminders, auth verification, and readiness checks.
2. `src/db.js` currently creates a local `better-sqlite3` database at `STORAGE_DIR/waltajjii.db` (or the repository data directory), enables SQLite WAL, and applies a long sequence of inline schema changes.
3. The package already declares both `pg` and `@supabase/supabase-js`, but the active server path does not import a PostgreSQL adapter. No `src/db-postgres.js` exists at the Phase 189 candidate.
4. The existing code uses SQLite-specific APIs and SQL patterns, including `prepare().get/all/run`, `transaction()`, `pragma()`, `sqlite_master`, `PRAGMA table_info`, `INSERT OR IGNORE`, `lastInsertRowid`, and SQLite date expressions. A drop-in switch of the connection alone would break runtime behavior.
5. Existing PostgreSQL tables previously inspected in the production Supabase project were empty and are not evidence of the active Render SQLite dataset. The live SQLite data must be exported from the actual production runtime under a verified, consistent backup procedure before any migration or cutover.
6. Render Free has no persistent disk. This branch will make PostgreSQL an explicit opt-in backend and preserve SQLite as the default until a separately approved production cutover.

## Migration principles

- No production writes, schema changes, environment changes, deploys, or cutover as part of this discovery PR.
- Never copy the Supabase service-role key, database password, JWT secret, TURN credential, or encryption keys into source control or chat.
- Use a dedicated PostgreSQL schema/database target in the existing staging project. Do not reuse the production media project for rehearsal.
- Preserve existing numeric user/entity IDs where possible; explicitly handle SQLite AUTOINCREMENT sequences when importing.
- Preserve UTC timestamp semantics, nullable fields, uniqueness, foreign keys, cascade behavior, partial indexes, and authorization constraints.
- Keep passwords, password hashes, TOTP secrets, passkey credentials, recovery codes, audit events, and organization security data protected during export/import. Never log their values.
- Keep Marketplace media in private Supabase Storage; migrate database metadata separately and verify every referenced object before cutover.
- Make import idempotent and resumable with per-table counts, checksums, foreign-key validation, and a signed/retained migration manifest.
- Maintain a tested rollback path to the untouched source backup. A rollback must not silently discard writes made after cutover.

## Planned implementation sequence

1. **Complete inventory:** enumerate every table, column, index, constraint, migration file, and database call site across the complete current source tree; identify SQLite-only SQL and ordering dependencies.
2. **Canonical PostgreSQL schema:** create reviewed, versioned SQL migrations for all active application features, with explicit identity/sequence handling, checks, indexes, and appropriate access controls. Server-side application access must use a secret server connection; no service-role/database secret in browser code.
3. **Database contract:** refactor routes and services behind an explicit repository/database interface. Prefer converting call sites to parameterized PostgreSQL-compatible queries and async transaction boundaries over emulating the entire synchronous SQLite API.
4. **Feature parity:** port auth/session/passkey, messaging, groups, channels, social, moderation, organization audit, learning, Hub, Marketplace, and notification/reminder queries. Add parity tests for authorization and data semantics.
5. **Staging rehearsal:** use only the isolated staging project; test fresh schema, migrations, concurrent requests, restart persistence, storage-backed listing uploads, and recovery.
6. **Data migration rehearsal:** import a verified copy of a production backup into staging; compare table counts, ID ranges, key relationships, and checksums. Test re-run/resume and rollback.
7. **Acceptance and review:** run all CI and authenticated browser tests, then obtain independent review. Configure staging-only credentials through Render/Supabase dashboards.
8. **Production cutover:** only after a fresh verified production backup, approved maintenance/cutover window, and explicit final authorization. Keep the original SQLite backup immutable and retain a tested rollback plan.

## Release blockers that remain

- No verified fresh export of the live Render SQLite database has been obtained.
- No complete source schema/query inventory or PostgreSQL parity implementation exists yet.
- Staging-only Supabase server credentials and required TURN/Metered credentials still need to be configured in the relevant dashboards.
- Organization verification/audit encryption keys must be provisioned distinctly, backed up securely, and validated before those writes are enabled.
- The ESS town gazetteer remains quarantined (972 extracted rows versus 973 stated, with unresolved parent associations).
- Independent review is still required for the public release PR.

## Supabase platform note

The current Supabase changelog was checked during discovery. The latest listed breaking changes concern other SDKs, CLI defaults, and signed Storage URL expiry; none changes the basic Node `pg` server-connection strategy selected for this migration. Storage signed URLs generated manually must include a valid expiry claim.
