# Phase 157 — Waltajjii Hub modules

## Status
Planning and implementation branch only. This phase must not change the live Render service until review, independent approval, merge, and an explicitly authorized deployment.

## Problem
The six Hub destinations below are rendered as non-interactive `div` elements with `aria-disabled="true"` in the production frontend. They are intentionally marked as planned, so adding pointer styling or removing the disabled attribute would create misleading, non-functional controls.

## Product scope

Each destination must open a dedicated, accessible workspace inside Waltajjii, retain the existing visual language, work on desktop and mobile, and provide useful empty, loading, error, and success states.

1. **Learning** — searchable learning resources and courses; course/resource detail; enrol/save action; author/admin publishing workflow.
2. **Business** — searchable business directory; business profile/detail; contact action that uses existing Waltajjii messaging rather than exposing private contact details by default; owner-managed profile.
3. **Marketplace** — searchable listings with category and price filters; listing detail; seller-to-buyer conversation; listing create/edit/archive controls for its owner. No payment processing in this phase.
4. **Events** — event discovery and detail; date/location filters; RSVP and cancellation; organizer create/edit/cancel controls.
5. **AI & Languages** — a Hub landing page that surfaces the existing translation and AI assistant capabilities, links to their existing controls, explains availability/configuration, and does not duplicate or claim services that are not configured.
6. **Services & Opportunities** — searchable service and opportunity listings; detail; contact/application through Waltajjii messaging; owner-managed posting and moderation controls.

## Shared requirements
- All write and private-read operations require the existing Waltajjii bearer-token authentication and server-side ownership/role checks.
- Validate and bound all input; use parameterized SQL; rate-limit write endpoints; return consistent JSON errors.
- Publicly discoverable content must not expose private user fields. Draft, archived, cancelled, or private content must not leak through search/detail endpoints.
- Use database migrations that are safe on existing production databases and do not delete or rewrite user data.
- Do not store uploaded media in local ephemeral storage; use the configured Waltajjii storage service if media is introduced.
- No external payments, paid AI promises, or third-party accounts are introduced by this phase.
- Do not use browser-only localStorage as the authoritative store for shared content.
- All visible actions must work with real API behavior or be clearly labelled unavailable; no dead buttons.

## Delivery and safety
- Implement on `phase157-waltajjii-hub-modules`, based on `waltajjii-login-visibility-and-ui-polish`.
- Add automated route/service tests for authentication, authorization, validation, ownership, search visibility, and core workflows.
- Add UI tests for opening each Hub workspace, keyboard operation, responsive layout, and error/empty states.
- Run all existing regression checks and the new Phase 157 checks.
- Prepare a pull request for independent review. Do not merge or deploy without independent approval and explicit deployment authorization.
- After approval, deploy only to an isolated staging service first; verify health and authenticated acceptance tests before considering production.
