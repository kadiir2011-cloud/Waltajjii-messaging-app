# Phase 189 — production/staging integration resolution

## Integration basis
This release candidate combines the cumulative Phase 170–187 implementation with the production branch history that was not present on the staging line. The integration merge commit preserves both histories as parents. The candidate is 369 commits ahead and zero behind the production branch.

## Resolution decisions
- The Phase 181 video-call authentication fix is present in `src/routes/calls.js`. Its isolated regression test is included in the Phase 123 call workflow; the test now builds the native SQLite binding and passes.
- The older Phase 157 generic Hub workspace implementation (`/api/hub/items`, `hub_items`) is not copied over the newer Hub architecture. The cumulative branch uses the Phase 178 Hub Posts API and dedicated Learning, Business/Organization, Community, Marketplace, Events, Services and Opportunities implementations, with active navigation links. The old generic route has no corresponding `hub_items` schema in the cumulative database and would be unsafe to mount as-is.
- Production-only Phase 157 navigation assertions are superseded by the cumulative branch's newer navigation tests, which preserve active destinations, the dashboard landscape and footer.
- The original mountain-and-green-valley dashboard background and exact footer remain release invariants: `WALTAJJII™ · © 2026 · Oromia, Ethiopia`.

## ESS town-data audit
- The extractor now handles the special-area tables on the final two pages and excludes the explicit `Sum 82 Towns` subtotal.
- The individual town rows currently total 972; the male, female and total population sums reconcile exactly to 12,343,990 / 12,481,009 / 24,824,999.
- The official PDF states 973 towns. This one-record discrepancy is recorded, not concealed. The output remains inactive and `import_allowed=false` pending ESS clarification. Do not import or rely on the gazetteer until the source discrepancy is resolved.
- The Phase 172 workflow tests the special-page parsing, verifies all three population totals, and asserts that the count discrepancy remains quarantined.

## Supabase storage findings
- Active project `xprqnfhoxwbhrafuqvqc` has private `waltajjii-media` and `waltajjii-backups` buckets. The media bucket contains 51 existing objects (about 23 MB); the backup bucket currently contains zero objects. Do not delete or rewrite existing media.
- Separate project `samwfktbrrbshhfhttsy` is now active and has a private `waltajjii-media` bucket with one existing object. It has no backup bucket; it is suitable as an isolated staging-media target, not as the production backup target.
- Production Render has the Supabase variable names configured, but secret values are not readable through this connection, so the actual production `SUPABASE_URL` and bucket values still need confirmation.
- Staging currently lacks `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_STORAGE_BUCKET`. Configure staging to use its separate private media project and its own service-role key. Keep service-role keys server-side only. Staging also lacks `METERED_API_KEY`, so live TURN acceptance is not yet configured.
- The storage adapter uses `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`) server-side. If it is absent, it falls back to local storage, which is not durable on Render Free.

## Production persistence and backup blocker
- Production Render service is still on the Free plan with no persistent disk. The application uses file-backed SQLite at `data/waltajjii.db` by default. The database file is on the service's ephemeral filesystem; a restart, replacement or deploy can lose live user/message data.
- A fresh production backup is mandatory before deployment. The admin panel at `/admin.html` provides **Create Backup**, which uploads and verifies a consistent SQLite snapshot and displays SHA-256, table count and row count. The private backup bucket currently has zero objects.
- A backup protects a point-in-time copy; it does not solve ongoing SQLite persistence. A persistent disk on an eligible paid Render service or a fully tested managed-database migration is required before full public-use promotion.

## Organization verification keys
- `ORGANIZATION_VERIFICATION_KEY` and `ORGANIZATION_AUDIT_LOG_KEY` are absent from staging and production. Both must be distinct, base64-encoded 32-byte secrets, backed up securely and configured before organization verification writes are enabled. The routes fail closed without them.

## Acceptance and release gates
- Run all CI/regression checks on the final candidate head.
- Complete isolated staging deployment and authenticated desktop/mobile acceptance, including messaging, calls, seven-language behavior, map destinations, Marketplace upload/preview authorization and durable storage.
- Verify a fresh production database backup and the production storage connection.
- Obtain independent approval from a reviewer other than the PR author.
- Do not merge or deploy until persistent database storage is approved and tested.

## Deployment boundary
No production Render service, production environment variable, production database or live deployment has been changed by this integration. Staging remains the acceptance environment. The candidate is reviewable, but not approved for merge or promotion while the listed release gates remain open.
