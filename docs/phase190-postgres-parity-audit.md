# Phase 190 — PostgreSQL parity audit (verified source state)

Audit basis: merged Phase 189 candidate d06ce74b8fdde573919420b549dd5318b68dd416. This audit is source inspection only; no production database or runtime was changed.

## Existing PostgreSQL assets

The repository already contains an asynchronous PostgreSQL adapter; safe server-side pool configuration; an isolated staging runtime; PostgreSQL API, realtime, route and service modules; migrations 001–010; PostgreSQL unit and integration tests; a read-only SQLite preflight script; and a guarded disposable-target migration rehearsal script.

The existing code is deliberately not connected to the production server. src/server.js still imports ./db and starts the SQLite runtime. The PostgreSQL adapter is asynchronous, while SQLite production routes use synchronous APIs. This is a real runtime-composition boundary, not a one-line environment switch.

## Confirmed staging database state

Project samwfktbrrbshhfhttsy is healthy, but Supabase currently reports zero migrations and zero tables in both waltajjii and public. The PostgreSQL schema has not yet been installed in this project. This audit did not apply any DDL.

The staging runtime requires a media bucket name explicitly marked staging/test/preview. The existing staging bucket name observed earlier was waltajjii-media, which does not satisfy that guard. Create/use a distinct staging bucket (for example waltajjii-media-staging) before instantiating the staging runtime; never point it at the production media bucket.

## Concrete PostgreSQL parity gaps

The PostgreSQL API composition currently mounts authentication (register/login/profile), direct messages, groups and group governance, channels, social, moments, presence, uploads, calls, translation, AI assistant and audio intelligence.

The SQLite production server additionally mounts or implements these domains for which the current PostgreSQL composition has no equivalent route/service integration:

| Production domain | Current PostgreSQL gap |
|---|---|
| Passkeys / WebAuthn | /api/auth/passkeys is mounted only in SQLite server; PostgreSQL composition has no equivalent passkey router/service. |
| Admin / analytics | /api/admin is not mounted in PostgreSQL composition. |
| Database backups / data portability | /api/admin/backups and /api/account/export are not mounted; SQLite backup workflow cannot be reused as-is. |
| Safety / moderation | /api/safety is not mounted in PostgreSQL composition. |
| Saved messages | SQLite saved-message routes/service are not mounted, despite migration 009 defining a table. |
| Community discovery / engagement | SQLite community routers are not mounted in PostgreSQL composition. |
| Organizations | /api/organizations and its verification/audit behavior are not integrated into PostgreSQL composition. |
| Learning | /api/learning is not integrated into PostgreSQL composition. |
| Hub publishing | Opt-in /api/hub and its schema are SQLite-only in the current server. |
| Marketplace | Opt-in /api/marketplace, listing schema, media metadata, and Phase 186 document/image/video preview flow are not present in PostgreSQL composition. |

The existing Phase 100 compatibility audit explicitly lists selected SQLite-only authentication security routes (TOTP, password/username change, session revocation, logout) and message search/media retrieval. The PostgreSQL auth router currently only provides register, login, get profile, and update profile. These omissions remain release blockers until parity or an explicitly reviewed product decision is delivered.

The PostgreSQL migration README itself calls out outstanding differences: lastInsertRowid, async transactions, SQLite date expressions, INSERT OR IGNORE, username case-insensitive matching, and additional integrity constraints. PostgreSQL migrations 001–010 are not a complete schema migration for all current SQLite features.

## Implementation order

1. Validate migrations 001–010 in a disposable PostgreSQL database/schema; reconcile migration numbering and confirm every migration applies cleanly in order.
2. Add an automated source inventory test comparing production route mounts and PostgreSQL route mounts. Make every uncovered route/domain explicit and fail the release gate if any are silently omitted.
3. Add missing parity modules, starting with passkeys/security, saved messages, data export/backup, safety, organizations, learning, Hub and Marketplace.
4. Add PostgreSQL schemas and service tests for every newly ported feature. A table migration alone is not API parity.
5. Rehearse SQLite export/import using a verified, read-only backup copy; verify counts, checksums, FK relationships, identity sequences, timestamps, username uniqueness, and media object ownership.
6. Only then run complete staging browser acceptance and request independent review.

## Hard safety boundaries

- Keep production on the existing SQLite runtime until all feature parity and data migration gates pass.
- Never apply this staging schema or experimental migration to the production Supabase project.
- Do not enable staging runtime until staging-only DATABASE_URL, JWT secret, Storage service credential, and separate staging media bucket are configured in the relevant dashboards.
- Do not copy secrets into GitHub, logs, or chat.
- Do not promote or deploy production as part of this audit.
