# Phase 159 — Business and Organization Hub

## Implementation status and release boundary

Phase 159 now implements the first secure backend slice: organization applications, administrator-only verification decisions, an authenticated searchable directory, and verified organization detail reads. The Business Hub navigation item remains disabled; this work does not activate a public-facing UI.

The branch is stacked on Phase 158 (phase158-communities-hub). Phase 158 must be merged before this PR can be integrated. This implementation is not merged or deployed. Do not apply its schema changes, set its encryption key, or change production configuration without a separate deployment authorization.

## Implemented API

All routes are mounted at /api/organizations and use the established Waltajjii JWT issuer/audience and active-session validation.

- GET /api/organizations?q=&type=&country=&city=&limit=&offset= — authenticated searchable directory. Only verified and published organizations are returned. Search is bounded, SQL-parameterized, wildcard-escaped, filter-validated, and paginated (1–50 rows; offset capped at 5,000).
- GET /api/organizations/:id — authenticated detail read; non-verified, unpublished, and unknown IDs all return 404.
- POST /api/organizations/applications — authenticated, rate-limited application. Server assigns pending status and owner membership; client-supplied verification/publishing fields are ignored. Legal name, display name, organization type, country, registry authority, registration number, description, city, HTTPS website, public email, and bounded notes are validated.
- GET /api/organizations/admin/reviews — platform-admin-only pending review queue. Registration numbers are decrypted only for authorized admins.
- POST /api/organizations/admin/:id/review — platform-admin-only, rate-limited decision endpoint. Supported transitions are pending→verified/rejected, verified→suspended, and suspended→verified. A reason of at least 10 characters is mandatory. Decisions and reviewer identity are recorded in an append-only review history.

## Security and data handling

- Authentication uses verifyAccessToken with issuer waltajjii and audience waltajjii-users. Admin authorization is checked against the current users.role value on every review request; a client-provided role is never trusted.
- Registration numbers are encrypted at rest with AES-256-GCM using a dedicated ORGANIZATION_VERIFICATION_KEY. Configure this as a base64-encoded, cryptographically random 32-byte key in the deployment secret manager before enabling applications. There is deliberately no fallback to JWT_SECRET. If absent, application submission fails closed with VERIFICATION_NOT_CONFIGURED; if the key is wrong, the admin queue fails closed rather than returning corrupted data.
- Verification decisions are transactional. Only verified organizations are published; rejection and suspension unpublish them. Client payloads cannot assign verification status, verified_by, verified_at, or is_published. If the last active owner account is deleted, a database trigger automatically suspends and unpublishes that organization. Creator/reviewer references are nullable so account deletion does not become blocked; review history is retained with a null reviewer reference when the account is deleted.
- Public directory/detail responses omit legal name, registry authority, registration number, applicant notes, membership, and review history.
- HTTPS-only website validation, bounded fields, parameterized SQL, escaped LIKE wildcards, bounded pagination, no-store responses, and per-route rate limits are applied.
- Verification documents are not uploaded or stored by this phase. Evidence is checked by an administrator using the supplied registry authority and registration identifier; a future private-evidence workflow requires its own security review.

## Data model

The idempotent SQLite schema helper creates organizations, organization_members, organization_verification_applications, and organization_verification_reviews plus directory/review indexes. It does not alter existing user records or production data during this development branch. The schema helper runs when the organizations route is loaded after deployment, so deployment must be separately approved and configured.

## Automated tests

test/phase159-organizations.test.js exercises unauthenticated access, server-controlled pending status, encrypted-at-rest registry identifiers, admin-only review queue/decisions, verified-only search/detail visibility, invalid website/filter input, allowed state transitions, rejection/suspension exclusion from the directory, and safe account-deletion behavior.

The Business Hub navigation remains disabled until the remaining UI/accessibility and end-to-end staging work is completed. Existing Stories & Status, Communities, sidebar items/order, Messages, My Account, login/registration, original mountain-and-green-valley landscape, and exact footer WALTAJJII™ · © 2026 · Oromia, Ethiopia remain protected.

## Remaining acceptance gates

- Run all relevant GitHub Actions regression and disposable-database checks on the final PR head.
- Add isolated staging tests using a dedicated verification encryption key and a disposable administrator account.
- Independently review authorization, cryptographic key management/rotation, SQL behavior, rate limiting, privacy, and audit history.
- Complete keyboard, screen-reader, mobile, and authenticated browser acceptance before enabling the Business Hub navigation item.
- Obtain independent review/approval before merge and separate explicit authorization before any production deployment or live configuration change.

## Not included

Organization profile editing, editor invitation/management, announcements, customer-to-organization messaging, evidence uploads, payments, marketplace listings, bulk messaging, advertising, or changes to personal messaging are not implemented in this slice.
