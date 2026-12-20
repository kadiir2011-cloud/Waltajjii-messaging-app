# Phase 189 — production/staging integration resolution

## Integration basis
This release candidate combines the cumulative Phase 170–187 implementation with the production branch history that was not present on the staging line. The merge commit keeps both histories as parents; the release tree is the verified cumulative staging tree plus the additional Phase 181 regression coverage below.

## Resolution decisions
- The Phase 181 video-call authentication fix is already present in the cumulative source at `src/routes/calls.js` (it imports the active SQLite database before calling `verifyAccessToken`). Its isolated regression test and workflow are restored in this integration so the behavior remains continuously checked.
- The older Phase 157 generic Hub workspace implementation (`/api/hub/items`, `hub_items`) is not copied over the newer Hub architecture. The cumulative branch uses the Phase 178 Hub Posts API and dedicated Learning, Business/Organization, Community, Marketplace, Events, Services and Opportunities implementations, with active navigation links. The old generic route has no corresponding `hub_items` schema in the cumulative database and would be unsafe to mount as-is.
- Production-only Phase 157 navigation assertions are superseded by the cumulative branch's newer navigation tests, which check the active destinations and preserve the dashboard landscape and footer.
- The original dashboard landscape and exact footer remain release invariants.

## Release blockers still open
- The ESS town extraction audit is still failing. The current parser output contains 956 of 973 expected town rows and does not reconcile the published male, female and total population figures. The town CSV remains header-only/inactive; no unverified records are imported.
- The Supabase `waltajjii-media` project was restored and is still starting up. Staging currently has no direct `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, or `SUPABASE_STORAGE_BUCKET` variables. Marketplace media durability is not yet verified; do not launch persistent seller uploads until a private bucket and server-side key are configured and tested.
- The staging service is on Render Free with a local `STORAGE_DIR`; local fallback storage is not a durable media solution across restarts/redeploys.
- Production environment keys exist for Supabase, but the storage project must be healthy and the actual bucket/policies must be verified before cutover.
- Required organization verification encryption key and external service credentials must be checked in staging and production before enabling the associated write workflows.

## Acceptance requirements
Run all checks on the final merge commit, then test desktop/mobile, authenticated account and messaging flows, video-call token validation, map destinations, all seven languages, Marketplace listing/media access and private storage authorization. No production database migration or deployment is authorized by this document.
