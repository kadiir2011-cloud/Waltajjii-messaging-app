# Phase 174 — Marketplace listing API

**Status:** implementation prepared on a dedicated branch; opt-in only; not deployed.  
**Parent:** Phase 173 SQLite Marketplace schema, merged into the Phase 172 architecture branch.  
**Runtime:** existing Waltajjii SQLite / better-sqlite3 database.  
**Production safety:** the API is disabled unless `MARKETPLACE_API_ENABLED=true`; enabling it without all six Phase 173 tables causes startup to fail closed.

## API surface

Base path: `/api/marketplace`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/listings` | Public | Search approved, active listings with bounded filters and pagination |
| GET | `/listings/:id` | Public | Read one approved, active listing |
| POST | `/listings` | Authenticated | Create a seller-owned draft |
| GET | `/my/listings` | Authenticated | List only the current seller's listings |
| PATCH | `/my/listings/:id` | Owner | Edit own listing; changes return it to moderation |
| POST | `/my/listings/:id/submit` | Owner | Submit a draft or paused listing for review |
| POST | `/my/listings/:id/pause` | Owner | Pause own active listing |
| DELETE | `/my/listings/:id` | Owner | Soft-remove own listing and append an audit event |
| POST | `/listings/:id/reports` | Authenticated | Report an active listing |
| GET | `/moderation/queue` | Administrator | Review pending listings |
| POST | `/moderation/listings/:id/decision` | Administrator | Approve, reject, hide, or remove a listing |

## Security and business rules

- Seller identity is always derived from the verified Waltajjii access token; caller-supplied seller IDs and unknown request fields are rejected.
- Seller endpoints use the existing `verifyAccessToken` session verification. Admin moderation checks the existing `users.role = 'admin'` authorization model.
- Public discovery returns only active, approved, non-deleted listings. Drafts, pending, rejected, hidden, paused, and removed listings are not public.
- New listings start as `draft + pending`; only administrator approval can publish them. Editing a listing clears its publication and sends it back for moderation.
- Seller-selected categories must be active and explicitly `allowed`; localized category labels are returned for English, Afaan Oromoo, Amharic, Somali, Arabic, French, and Simplified Chinese. Seller-selected locations must be active and explicitly selectable; public locality labels are derived from the selected location record, never accepted as free-form seller text.
- Price amounts are non-negative integer ETB minor units. No payment, checkout, escrow, delivery, or transaction-guarantee endpoints are included.
- Public responses omit seller contact details, reporter identities, storage URLs, raw object keys, and free-form street/residential address labels. Only approved image metadata is returned; image upload/signing is a separate phase.
- Report reasons and moderation actions are allowlisted. Duplicate open reports by the same reporter for the same listing return HTTP 409.
- Bounded text lengths, numeric IDs, page sizes, offsets, and rate limits are enforced. SQL values are parameterized.
- Moderation decisions and their append-only audit event are written in one SQLite transaction.

## Activation gate

The server mounts `/api/marketplace` only when `MARKETPLACE_API_ENABLED=true`. The flag defaults off. If enabled, the server checks all six Phase 173 tables before mounting and refuses to start if any are missing.

This phase does not add or run a migration runner, does not modify the Phase 173 DDL, does not seed categories or locations, and does not enable the feature flag in any environment. A verified backup, transactional migration runner, and isolated migration rehearsal remain prerequisites before staging activation.

## Tests

Run:

```sh
node --test test/phase174-marketplace-listing-api.test.js
```

The isolated tests create a fresh in-memory SQLite database, apply the Phase 173 DDL, and exercise authentication, ownership, seller spoofing rejection, category/location gates, moderation approval, public visibility, report duplication, and invalid input.

## Not included in Phase 174

- Image upload, image signature decoding, malware scanning, object-storage authorization, signed media URLs, or image deletion.
- Category/location administration or imports; the ESS town gazetteer remains separate until extraction and population totals are independently reconciled.
- Marketplace UI, payments, messaging workflows, shipping/delivery, escrow, ratings, or transaction guarantees.
- Applying the schema to any persistent database, staging activation, or production deployment.
