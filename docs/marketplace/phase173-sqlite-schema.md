# Phase 173 — Marketplace SQLite schema preparation

**Status:** schema draft and isolated in-memory tests; not applied to any persistent database.  
**Parent:** Phase 172 nationwide Marketplace architecture.  
**Runtime:** existing Waltajjii SQLite / better-sqlite3 database.  
**Production:** no production code, database, listing, media bucket, or service was changed.

## Migration

- `migrations/sqlite/20261214_phase173_marketplace.sql`
- Additive only: six Marketplace tables and indexes; no DROP statements and no alteration of existing tables.
- References the existing `users(id)` primary key and enables SQLite foreign-key enforcement at the connection/test boundary.
- Re-runnable through `CREATE TABLE/INDEX IF NOT EXISTS`.
- Not wired into application startup. A later reviewed migration runner must apply it transactionally after backup and isolated rehearsal.

## Tables

1. `marketplace_locations` — stable source IDs, parent links, optional administrative levels, coordinates, provenance, review/selectability flags.
2. `marketplace_categories` — controlled category tree, supported language label columns, policy key and allowed/restricted/prohibited policy; new categories default to inactive + restricted.
3. `marketplace_listings` — seller ownership, category/location, bounded text, condition, integer minor-unit price, ETB default, workflow and moderation states, timestamps and soft removal.
4. `marketplace_listing_images` — opaque storage object keys, allowlisted raster MIME types, 10 MiB per-image ceiling, bounded dimensions/order, moderation state.
5. `marketplace_reports` — listing/seller target, controlled reason, report queue state, moderator handling.
6. `marketplace_moderation_events` — append-only action history with constrained action vocabulary, valid JSON metadata, and database triggers blocking update/delete.

## Important invariants

- Listing seller identity is a foreign key to the existing user table; request handlers must derive it from the verified session, never from request JSON.
- Listings default to draft + pending moderation. SQL prevents activation until moderation is approved and blocks listing creation unless the category is explicitly active + allowed. Newly imported locations default to non-selectable until explicitly reviewed and enabled.
- Prices use integer minor units; no REAL money column. Price type rules distinguish priced, free, contact, and barter listings.
- Image metadata permits JPEG, PNG, WebP only. MIME allowlisting is not a substitute for upload signature decoding, malware scanning, randomized object keys, storage authorization, or the existing upload boundary.
- Location hierarchy permits optional zone/woreda/sub-city/town layers. It does not assume every place has the same administrative depth.
- No town rows or category seeds are inserted by this DDL. ESS town data remains excluded until the extraction and independent reconciliation pass.
- Exact residential addresses, phone numbers, email addresses, reporter identities, and storage URLs are not public listing fields.
- Payments, escrow, delivery, and transaction guarantees are out of scope.

## Verification

GitHub Actions workflow: `.github/workflows/phase173-marketplace-sqlite-schema.yml`.

Run the isolated schema tests locally with:

```sh
node --test test/phase173-marketplace-schema.test.js
```

The tests create a fresh in-memory SQLite database with a minimal compatible `users` table, apply the DDL, and verify table creation/re-run, foreign keys, optional hierarchy, moderation gate, price consistency, image limits, duplicate reports, and moderation JSON.

## Remaining before any database application

- Review the migration against the current deployed SQLite schema and exact `users(id)` affinity.
- Add a transactional, versioned migration runner and a verified pre-change backup.
- Import only approved administrative rows with provenance and stable IDs; keep contested/unreviewed entries unselectable.
- Reconcile ESS town records separately; no unverified towns should be seller-selectable.
- Complete route/service authorization and upload integration in the later phases.
