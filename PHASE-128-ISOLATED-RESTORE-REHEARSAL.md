# Phase 128 — isolated off-site backup restore rehearsal

## Purpose

Phase 126 verifies that a downloaded Phase 125 backup matches its manifest and is internally consistent. Phase 128 adds the next recovery check: start the actual Waltajjii application against a disposable copy of that verified backup.

## Usage

Download the matching SQLite database and manifest from the private `waltajjii-backups` Supabase Storage bucket into a protected local directory. First run Phase 126 verification, then run:

```sh
node scripts/phase126-verify-offsite-backup.js --database ./waltajjii-<timestamp>.sqlite --manifest ./waltajjii-<timestamp>.manifest.json
node scripts/phase128-isolated-restore-rehearsal.js --database ./waltajjii-<timestamp>.sqlite --manifest ./waltajjii-<timestamp>.manifest.json
```

The Phase 128 command verifies the source artifact again, copies it into a new operating-system temporary directory, and starts `src/server.js` with `STORAGE_DIR` pointing only to that temporary copy. The child process receives a fresh temporary JWT secret and no Supabase, OpenAI, metered-call, or production JWT credentials. It checks both `/health` and `/health/ready`, stops the child process, then checks SQLite integrity, foreign keys, and core application tables.

The temporary directory is removed whether the rehearsal succeeds or fails. The original downloaded backup's SHA-256 is checked before and after the rehearsal.

## Safety boundaries

- Never changes or opens the configured production database path; `STORAGE_DIR` points to a unique temporary directory.
- Never uploads, deletes, restores, or modifies a remote Supabase object.
- Does not use production credentials or connect to external services.
- Runs application startup migrations only against the disposable copy.
- Does not create a public restore endpoint or expose backup contents in the report.
- Use a trusted local machine and keep downloaded backup files private; they contain sensitive account and communication data.

## What a pass proves

A passing rehearsal proves that the verified backup can be copied to an isolated location, the current application process can start against it, the database readiness check succeeds, and the rehearsed SQLite database passes integrity and foreign-key checks with the core messaging tables present.

It does not prove that remote media objects were downloaded, that every user workflow works, or that production failover has been performed. Follow the rehearsal with authorized manual checks of login, direct/group messaging, and media authorization on the isolated environment if a full recovery exercise is required.

## Validation

```sh
node --test test/phase128-isolated-restore-rehearsal.test.js
```

CI uses synthetic fixture data only. It does not access production data, Supabase, or Render.
