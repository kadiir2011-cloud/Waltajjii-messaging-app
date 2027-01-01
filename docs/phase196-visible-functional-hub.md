# Phase 196 — Visible Functional Hub Expansion

## Baseline
- Production baseline: `231969b53e400addfc9c440785375701e335a9dd` (Phase 195 merged).
- Work branch: `phase196-visible-functional-hub`.
- Production must remain unchanged until isolated-staging acceptance and explicit release approval.

## Why this phase is needed
Phase 195 is a presentation/accessibility refinement; it does not introduce new product modules. The current codebase already contains a Business organization directory and a member Hub for Events, Services, and Opportunities. The Hub posts client and API are feature-gated by:
- `WALTAJJII_HUB_POSTS_SCHEMA_ENABLED=true`
- `WALTAJJII_HUB_POSTS_API_ENABLED=true`

These are not enabled in the recorded production environment. Therefore, code presence must not be described as a live, usable feature.

## User-visible scope
1. **Events** — public discovery and search; member event submission with date, venue and location; Going/Interested RSVP; attendee view; clear pending-review and published states.
2. **Services** — browse/search member-published services; submit/edit/delete with category, description and contact details; clear contact and moderation state.
3. **Opportunities** — browse/search opportunities with deadlines and application/contact links; submit/edit/delete; make clear that external opportunities are not independently verified unless reviewed.
4. **Business directory** — preserve verified-organization directory and applications; verify search, filters, pagination, detail and verified status.
5. **Trust and administration** — administrator-only moderation; report content; preserve ownership checks, rate limits, HTTPS-only links and audit history.

## Implementation and safety sequence
- 196A: staging baseline, environment and database backup/readiness checks.
- 196B: enable Hub schema/API flags on isolated staging only; never copy production secrets or database.
- 196C: exercise Events, Services and Opportunities as anonymous, member and administrator roles.
- 196D: verify Business directory and application/review flows.
- 196E: fix functional defects, add focused API/UI regression tests and accessibility checks.
- 196F: verify Communication, Marketplace, Learning, Communities, account and navigation regressions.
- 196G: publish a test report and release checklist for user review.

## Acceptance criteria
- Every Hub navigation entry opens the intended working screen.
- Browse, search, create, edit, delete, RSVP, reporting and moderation behave correctly for appropriate roles.
- Members cannot edit another member's content or access administrator moderation.
- Features show persisted data, not decorative/sample-only cards.
- Empty, loading, validation, permission and server-error states are understandable.
- Existing features remain green in regression tests.
- Staging checks pass before any production change is considered.

## Current staging prerequisite
The isolated staging service is `waltajjii-phase169-isolated-staging`:
https://dashboard.render.com/web/srv-dcg3opl6e07s73cvin1g

Before deploying this branch to that service:
1. Change its branch to `phase196-visible-functional-hub` and keep Auto-Deploy disabled.
2. Add the isolated staging Supabase project's `SUPABASE_SERVICE_ROLE_KEY` in Render's secure environment settings. Do not paste the key into chat and do not reuse the production key.

After confirmation, deploy to staging, verify health and verify a staging backup before enabling the two Hub flags. This preparation changes no production environment variable, database or deployment.
