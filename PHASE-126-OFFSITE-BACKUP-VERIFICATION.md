# Phase 126 — off-site backup recovery verification

## Purpose

Phase 126 adds a read-only operator tool for independently verifying a downloaded Phase 125 off-site SQLite backup and its JSON manifest. It checks the artifact before an operator considers an isolated restore rehearsal.

## Usage

Download the matching `.sqlite` and `.manifest.json` objects from the private `waltajjii-backups` Supabase Storage bucket using an authorized operator account. Keep both files in a protected local directory, then run:

```sh
node scripts/phase126-verify-offsite-backup.js --database ./waltajjii-<timestamp>.sqlite --manifest ./waltajjii-<timestamp>.manifest.json
```

The command emits a JSON report and exits non-zero if any check fails.

## Checks

- Manifest version and backup type are supported.
- Downloaded database SHA-256 matches both manifest hash fields.
- Database file size matches the manifest.
- SQLite `PRAGMA integrity_check` returns exactly `ok`.
- SQLite `PRAGMA foreign_key_check` returns no violations and the manifest reports zero.
- Actual table names and row counts match the manifest inventory.

The verifier opens the database read-only. It does not upload, delete, modify, migrate, or restore any database. It does not need Supabase credentials or network access.

## Recovery boundary

A passing report proves that the downloaded artifact matches its manifest and is internally consistent. It does **not** prove that the application can run against it, that media objects are present, or that a complete disaster recovery has succeeded. The next operational step remains an isolated restore rehearsal using a disposable copy, followed by login, direct/group messaging, media authorization, and administration checks.

Never expose backup files or manifests publicly: they contain sensitive account and communication data. Do not create an HTTP restore endpoint or overwrite the running production database through this tool.

## Validation

```sh
node --test test/phase126-offsite-backup-verification.test.js
```

Tests use synthetic SQLite fixtures only; they do not access production data, Supabase, or Render.
