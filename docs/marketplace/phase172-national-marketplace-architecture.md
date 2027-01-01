# Phase 172 — National Marketplace Architecture

**Status:** architecture and security design; no production or staging deployment  
**Scope:** nationwide Ethiopia launch from the first release  
**Base:** Phase 171 dedicated AI Language Bridge branch  
**Release principle:** free listings and buyer–seller discovery; no in-app payments in the initial release

## 1. Product goals

Waltajjii Marketplace is a nationwide classifieds-style marketplace integrated into the authenticated Waltajjii experience. Any eligible user in Ethiopia can browse and publish permitted product listings. Buyers can contact sellers through existing Waltajjii messaging without exposing phone numbers, email addresses, or other private contact details.

The first release is a discovery and communication service, not an escrow, delivery, payment, or transaction-guarantee service. The interface must state this clearly and warn users to verify goods and sellers before paying or meeting.

## 2. Nationwide location model

Location is data, not a Jimma-only constant. Support the hierarchy:

- Country (initially Ethiopia)
- Region or city administration
- Zone (where applicable)
- Woreda or sub-city
- Town / locality
- Optional seller-entered neighborhood or delivery-area description

Do not assume every region uses the same administrative depth. Store stable identifiers and parent relationships, allow optional levels, and retain a normalized display label. Seed an editable Ethiopia location catalogue with region/city-administration coverage; do not hard-code Jimma as the default. Search filters should allow broad nationwide browsing, region-level narrowing, and optional town-level refinement. Listings without a precise locality may show only their selected region or town; never expose a seller's exact residential address.

## 3. Initial feature boundaries

- Public-to-authenticated-user listing discovery, with pagination and bounded result sizes.
- Authenticated sellers create, edit, pause, mark sold, and delete their own listings.
- Listing fields: title, description, category, condition, price and currency, negotiability, location, status, and timestamps.
- Multiple listing photos through the existing upload/storage security boundary; validate MIME type and file signature, cap size/count, randomize object names, and prevent executable content.
- Search by text, category, price range, condition, and hierarchical location.
- Buyer inquiry opens or reuses a private Waltajjii conversation with the seller, carrying a listing reference; no direct contact details are disclosed.
- Seller view for own active, paused, sold, and removed listings, plus inquiry entry points.
- Report listing / block seller controls and moderator review states.

## 4. Categories and prohibited listings

Use a controlled, moderator-managed category tree. Permit ordinary lawful goods such as electronics, clothing, furniture, books, and household items. Prohibit listings for weapons, ammunition, explosives, illegal drugs, prescription medicines, tobacco/nicotine, alcohol, counterfeit or stolen goods, endangered wildlife, hazardous chemicals, and other unlawful or high-risk items. Add category-specific restrictions and a report/review path before enabling new categories. Do not create payment or delivery claims.

## 5. Data model proposal

Use the repository's active SQLite database and existing migration conventions for the first implementation; do not couple this feature to the separate MySQL migration-preparation project.

Proposed tables (final names and constraints to be confirmed against the live schema before implementation):

- `marketplace_locations`: stable id, parent id, level/type, code, localized names, active flag.
- `marketplace_categories`: parent id, stable slug, localized labels, active flag, moderation policy key.
- `marketplace_listings`: seller user id, title, description, category id, condition, integer minor-unit price, ISO currency, negotiable flag, location id, safe public locality label, status, timestamps, version.
- `marketplace_listing_images`: listing id, storage object key, media metadata, display order, moderation state.
- `marketplace_reports`: reporter id, listing id and/or seller id, reason, details, status, moderator metadata, timestamps.
- Optional audit events should use the repository's existing audit conventions; avoid storing unnecessary sensitive data.

Use foreign keys, indexes for status/category/location/price/created time, bounded text lengths, parameterized SQL, ownership checks, and explicit state transitions. Store money as integer minor units with an ISO currency code; do not use floating-point amounts.

## 6. Security and privacy requirements

- Require a valid Waltajjii access token for listing creation, seller management, reports, and buyer inquiries.
- Enforce listing ownership on every mutation; never trust seller ids supplied by the client.
- Validate category, location, price, currency, status transitions, and all query bounds server-side.
- Escape user-generated text at rendering boundaries and reject unsafe markup.
- Rate-limit listing creation, image upload, search, inquiry creation, and reports separately.
- Prevent mass scraping with pagination caps, response minimization, and abuse monitoring.
- Do not expose private phone, email, exact address, internal storage paths, moderation notes, or report identities to other users.
- Use existing origin policy, Helmet, authentication, observability, and upload controls; do not weaken them.
- Add CSRF/origin, IDOR, injection, XSS, upload spoofing, rate-limit, and privacy regression tests.
- Moderation actions must be auditable and reversible where appropriate.

## 7. API outline

Proposed authenticated endpoints, to be reconciled with existing route conventions:

- `GET /api/marketplace/listings` — filtered, paginated discovery.
- `GET /api/marketplace/listings/:id` — safe listing detail.
- `POST /api/marketplace/listings` — create draft/active listing.
- `PATCH /api/marketplace/listings/:id` — owner-only edit and state transition.
- `DELETE /api/marketplace/listings/:id` — owner removal/soft-delete.
- `GET /api/marketplace/mine` — seller's own listings.
- `POST /api/marketplace/listings/:id/inquiries` — create/reuse a private conversation.
- `POST /api/marketplace/listings/:id/reports` — report listing.
- Read-only location and category endpoints for filter controls.

Use consistent response envelopes, no-store on private responses, and stable error codes. Do not add these routes until schema and existing message-service integration have been reviewed.

## 8. UI and accessibility

Add a Marketplace entry to the authenticated navigation without changing the existing landscape, footer, language controls, or other hubs. Build responsive browse, listing detail, create/edit listing, and seller-management views. Use semantic headings, labels, keyboard-operable controls, visible focus, accessible status announcements, descriptive image alternatives, and mobile touch targets. Reuse Waltajjii visual tokens rather than introducing a conflicting design system.

## 9. Delivery phases

1. **Phase 172:** architecture, threat model, schema review, API contracts, and acceptance criteria.
2. **Phase 173:** database migrations, location/category seed data, services, and isolated unit/integration tests.
3. **Phase 174:** secure listing APIs, upload integration, authorization and abuse tests.
4. **Phase 175:** nationwide browse/search/filter UI and accessible listing detail.
5. **Phase 176:** seller dashboard and private buyer–seller inquiry integration.
6. **Phase 177:** moderation/reporting tools, security review, and acceptance testing.

Each phase must have CI regression coverage and independent review before merge. Staging requires isolated credentials and storage; do not reuse production secrets or production media buckets. Production remains untouched until separately authorized.

## 10. Acceptance criteria

- A seller in any supported Ethiopian region can create a listing without Jimma-specific assumptions.
- A buyer can search nationwide and narrow results by region and optional lower-level locality.
- Location levels can be absent where not applicable; no false administrative hierarchy is imposed.
- Users can message sellers privately without seeing private contact details.
- A user cannot edit or remove another seller's listing.
- Disallowed categories and unsafe uploads are rejected; reports enter a moderator workflow.
- Pagination, rate limits, query bounds, XSS/IDOR protections, and privacy tests pass.
- Existing messaging, uploads, language controls, dashboard landscape, and exact footer remain unchanged.
- No payment collection, escrow, shipping promise, or transaction guarantee is presented in this release.
- Staging acceptance is completed before any production proposal.
