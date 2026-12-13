# Phase 156 — Social Hub Foundation

## Status and release boundary

- Phase: 156
- Scope: planning and implementation contract for the Waltajjii 2.0 social foundation.
- Production impact: **none**. This phase branch is isolated from the production branch.
- This initial change is documentation only. It does not modify application code, routes, assets, database schema, environment variables, Render configuration, or production data.
- No merge, staging deployment, or production deployment is authorized by this document.

## Product decision: one parent icon

All current Waltajjii navigation remains in place and unchanged. New Waltajjii 2.0 capabilities must be grouped beneath one expandable parent navigation item, provisionally labelled **Waltajjii Hub**.

Placement and behavior:

1. Add one parent row with one icon, below all existing left-sidebar navigation items.
2. The parent row expands/collapses its child navigation entries.
3. Child entries appear indented directly beneath the parent and each has its own sub-icon and text label.
4. On narrow screens, the same hierarchy must remain usable without changing the existing mobile navigation behavior.
5. The parent and child entries must support keyboard navigation, visible focus, accessible names, and appropriate expanded/collapsed semantics.
6. The active child route must keep the parent visually expanded and indicate the active child.
7. Do not duplicate existing navigation entries or move existing entries into the new group.
8. Do not change existing dashboard content, the mountain-and-green-valley landscape, the sidebar's existing items, the Messages heading, the My Account menu design, login/registration screens, or the footer text: `WALTAJJII™ · © 2026 · Oromia, Ethiopia`.

Proposed hierarchy (labels and ordering are provisional until the individual features are implemented):

- **Waltajjii Hub** (single parent icon)
  - Stories
  - Communities
  - Learning
  - Business
  - Marketplace
  - Events
  - AI Assistant

Only completed and enabled features should be shown as active destinations. Future destinations may remain hidden until implemented; do not expose dead links or non-functional placeholders.

## Phase 156 feature scope

Build the first social experience beneath Waltajjii Hub:

- 24-hour text, photo, and video stories.
- Story audience/privacy controls.
- Story reactions and replies.
- Automatic expiry and server-side enforcement.
- Media upload validation, size limits, and private-storage access controls.
- Responsive, low-bandwidth-friendly story viewing and creation.
- Moderation/reporting hooks and abuse-resistant rate limits.

Out of scope for Phase 156:

- Changes to existing messaging behavior or existing group behavior.
- Public marketplace listings, payments, wallet, or financial transactions.
- AI provider activation or new paid API usage.
- Production database migration or switching SQLite to MySQL.
- Production navigation changes or production deployment.

## Architecture and safety requirements

- Reuse the existing authentication and authorization conventions; never trust client-supplied user IDs or audience permissions.
- Keep story data and media access private by default. Enforce audience authorization on every read and media access path.
- Use server-side timestamps and expiry checks; client clocks must not determine story lifetime.
- Validate file type by content where feasible, enforce conservative file-size limits, and reject unsupported formats.
- Apply rate limits to story creation, reactions, replies, and reporting.
- Avoid leaking private media URLs, tokens, secrets, or personal data in logs.
- Keep new functionality modular and isolated from existing message, group, account, and authentication routes.
- Preserve compatibility with the current production SQLite deployment. Any schema change must be additive, reviewed, tested against an isolated database copy, and include a rollback/data-preservation plan.
- Do not introduce new paid infrastructure or change the Render Free plan without explicit authorization.
- Do not add a production feature flag or alter production environment variables as part of this documentation-only step.

## Required verification before any release

1. Existing application regression suite remains green.
2. New unit and integration tests cover story creation, audience authorization, reactions, replies, expiry, media validation, and rate limiting.
3. Time-based expiry tests use simulated time; no long sleeps.
4. Tests prove one user's private story cannot be read by another unauthorized user or by direct media URL guessing.
5. Sidebar tests prove the parent item is below all existing items, expands/collapses, and does not alter or remove any existing navigation entries.
6. Visual regression checks confirm the dashboard landscape, sidebar baseline, Messages heading, My Account design, login/registration screens, and exact footer remain unchanged.
7. Mobile, keyboard, and accessibility checks pass.
8. An isolated staging deployment and authenticated acceptance test pass before release consideration.
9. A pull request receives independent review and all required CI checks pass before merge.
10. Production deployment requires a separate explicit authorization after approval; this phase instruction does not authorize it.

## Release gates

- Current deliverable: documentation-only scope and safeguards.
- Next deliverable: implementation on this isolated branch, with tests and a draft PR.
- Staging: only after implementation and CI are ready; isolated from production data and services.
- Production: prohibited until separately authorized.

## Acceptance criteria for the navigation decision

- Exactly one new parent icon represents Waltajjii Hub.
- Every new Waltajjii 2.0 section is nested beneath that parent.
- Child sections are displayed as sub-icons below the parent when expanded.
- The parent appears after, not in place of, existing sidebar entries.
- No existing sidebar item is renamed, reordered, removed, or restyled by this feature.
- Existing production UI and behavior remain untouched until the separate release gate is satisfied.
