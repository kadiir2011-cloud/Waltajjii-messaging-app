# Phase 125 — database protection and disaster recovery

## Scope
Phase 125 adds an administrator-only, on-demand off-site SQLite backup to a dedicated private Supabase Storage bucket. It reuses the Phase 91 verified SQLite snapshot utility, then uploads the SQLite snapshot and a SHA-256 manifest. It does not run a backup automatically at process startup, does not delete older backups, and does not restore over a running database.

## Required configuration
Create a dedicated Supabase Storage bucket named `waltajjii-backups` (or another name) and keep it **private**. Then set this Render environment variable:

- `SUPABASE_BACKUP_BUCKET=waltajjii-backups`

The existing `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are reused server-side only. Never expose the service-role key to browser code. The application checks that the configured bucket exists and is not public before listing or uploading. Existing media bucket `waltajjii-media` is not used for database backups.

No environment variable or bucket is created by this phase. Until the dedicated private bucket exists and the variable is configured, backup endpoints return a clear disabled/unavailable response.

## Administrator API
All endpoints require a valid Waltajjii administrator JWT and return `Cache-Control: no-store`.

- `GET /api/admin/backups/status` — reports whether the required configuration is present.
- `GET /api/admin/backups?limit=30` — lists matching backup objects in the private bucket.
- `POST /api/admin/backups` — creates a consistent SQLite online snapshot, runs integrity and foreign-key checks, compares table row counts, computes SHA-256, uploads the database and manifest, and removes the uploaded database object if manifest upload fails.

The backup contains user accounts and private communications and must be treated as highly sensitive data. Restrict Supabase project access, use MFA, and define a retention policy before routine operation.

## Recovery procedure
1. Stop writes to the application and place the service in a planned maintenance window.
2. Download the matching `.sqlite` and `.manifest.json` objects from the private bucket using an authorized operator account.
3. Verify the SHA-256 in the manifest against the downloaded database file.
4. Run the Phase 91 verification utility against a locally reconstructed snapshot manifest, and inspect `integrity_check`, `foreign_key_check`, and table counts.
5. Restore only to an isolated copy first. Compare representative user, group, message, receipt, poll, and media-reference records with the recovery point.
6. Back up the current database separately before any replacement. Restore only through a reviewed operator procedure with a verified rollback copy.
7. Restart the service and verify login, direct/group messaging, media authorization, and administration before ending maintenance.

**This phase intentionally provides no HTTP restore endpoint.** A compromised administrator session must not be able to overwrite the production database through an API call.

## Platform limitations
- Render Free local filesystem storage is not a dependable off-site backup target and may not persist across service replacement or redeploy conditions. The remote private bucket is the durable destination.
- Backups are on-demand until a separately reviewed scheduler/retention policy is introduced.
- A successful upload and matching hash establish artifact integrity, not a successful disaster-recovery exercise. A restore rehearsal on an isolated database remains required.
- This phase does not create a bucket, change Render settings, touch the live database, migrate SQLite to MySQL/PostgreSQL, or deploy production code.

## Validation
Run:

```sh
node --test test/phase91-verified-local-backup-snapshot.test.js test/phase125-database-protection.test.js
```

Tests use synthetic SQLite databases and in-memory storage mocks only. They do not access production accounts, media, Supabase, or Render.
