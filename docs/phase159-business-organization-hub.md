# Phase 159 — Business and Organization Hub foundation

## Status and release boundary

This phase establishes the implementation contract for the Business and Organization Hub. It does **not** activate the Business destination, create production database objects, add API routes, change environment variables, or alter the live app. The Business child remains visibly planned and inaccessible until a later implementation has passed its security, accessibility, staging, and independent-review gates.

This branch is stacked on Phase 158 (phase158-communities-hub). Merge Phase 158 before considering this phase for integration. No production merge or deployment is authorized by this phase.

## Product scope

The eventual Business and Organization Hub is intended to provide:

1. **Organization profiles** — organization name, type, description, public contact channels, location, website, logo, and owner-managed profile details.
2. **Verification** — an explicit pending / verified / rejected / suspended lifecycle. Verification is granted only by an authorized platform administrator after evidence review; self-asserted claims must never render as verified.
3. **Directory** — authenticated users can search and browse only published, verified profiles. Pending, rejected, suspended, and unpublished profiles are excluded from public results.
4. **Announcements** — authorized organization owners/editors can publish and manage announcements for their own verified organization. Readers can see only published announcements.
5. **Customer-to-organization messaging** — opt-in contact initiated by a user, subject to existing account blocks, rate limits, abuse controls, and privacy boundaries. Organization staff must not gain access to a user's private conversations.
6. **Organization community pages** — optional links to existing Groups / Community Spaces, with existing membership and group-admin rules remaining authoritative.

## Roles and authorization

- A normal Waltajjii user may browse verified public organization profiles and initiate permitted contact.
- An organization owner may manage only organizations for which they hold an active owner membership.
- Organization editors may manage profile content and announcements only when explicitly granted that capability.
- Only platform administrators may verify, reject, or suspend an organization.
- Verification state and audit history are server-controlled; clients cannot set or override them.
- Every organization-scoped read and write must enforce organization membership on the server. Hiding controls in the UI is not authorization.

## Proposed data model (review required before implementation)

- organizations: identity, public profile fields, publication state, verification state, created/updated timestamps.
- organization_members: organization/user relationship, role, active state, inviter, timestamps; unique organization/user pair.
- organization_verification_reviews: decision, reviewer, reason, evidence reference, and immutable review timestamp; restricted to platform administrators.
- organization_announcements: organization, author, title/body, publication state, publish/expiry timestamps.
- organization_conversations and organization_conversation_members: explicit organization-scoped customer contact, with participant-level access and block checks.

The final schema must be reviewed against the active SQLite runtime and the separate MySQL 8 migration draft. Do not modify or run production migrations as part of this foundation phase. Avoid storing identity documents or sensitive verification evidence in public storage; use private storage and short-lived authorized access if evidence upload is later approved.

## API contract to design and test before activation

Candidate routes (not implemented in Phase 159 foundation):

- GET /api/organizations — verified, published directory; bounded pagination and normalized search.
- GET /api/organizations/:id — verified, published profile only.
- POST /api/organizations — authenticated organization application.
- PATCH /api/organizations/:id — owner/editor-only profile updates.
- GET|POST /api/organizations/:id/announcements — public published reads; owner/editor writes.
- POST /api/organizations/:id/contact — authenticated, rate-limited customer contact.
- Admin-only verification review endpoints, separately authorized and audited.

All routes must use the established JWT issuer/audience verification, validate input server-side, use parameterized SQL, avoid leaking private member or review data, and apply rate limits to application/contact/review actions. The API must never return pending/rejected/suspended organizations from public directory endpoints.

## Required acceptance gates for the implementation phase

- Unit and route tests for owner/editor/admin role boundaries and cross-organization IDOR attempts.
- Tests proving clients cannot self-verify or change review state.
- Directory tests excluding all non-verified or unpublished organizations.
- Announcement ownership, publication, expiry, and input-size tests.
- Messaging tests for blocks in either direction, rate limits, recipient isolation, and no access to unrelated private chats.
- Audit coverage for verification decisions and organization membership changes.
- Keyboard/screen-reader/mobile acceptance for the Business destination and directory.
- Regression checks preserving Stories & Status, Communities, all existing sidebar entries/order, Messages, My Account, login/registration, original mountain/green-valley landscape, and exact footer: WALTAJJII™ · © 2026 · Oromia, Ethiopia.
- Isolated staging acceptance and independent review/approval before merge.
- Separate explicit authorization before any production deployment or live database/configuration change.

## Explicit exclusions

No public self-service verification badge, open/unmoderated organization directory, marketplace listings or payments, bulk messaging, advertising, access to private group membership lists, new global profile visibility, or changes to existing personal messaging. Marketplace remains a separate future Hub destination.
