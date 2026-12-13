# Phase 156 — Waltajjii Hub Foundation

## Status and release boundary

- Phase: 156
- Product: Waltajjii 2.0 — Ethiopian all-in-one digital platform.
- Scope: establish the single Waltajjii Hub navigation container and deliver its first social feature set on an isolated development branch.
- Production impact: **none**. This branch is isolated from the production branch.
- No merge, production navigation change, production deployment, production data change, or Render configuration change is authorized by this work.
- The existing live application must remain completely unchanged throughout this phase.

## Confirmed product decision: one parent icon named Waltajjii Hub

All new Waltajjii 2.0 capabilities must appear under exactly one expandable parent item named **Waltajjii Hub**. The parent has one icon and is placed below all existing left-sidebar items. Every new destination is a child row with its own sub-icon and label.

### Required child sub-icons (eight initial destinations)

1. **Stories & Status** — 24-hour text, photo, and video updates.
2. **Communities** — public and private interest-based communities.
3. **Learning** — courses, study groups, and educational resources.
4. **Business** — business and organization profiles and announcements.
5. **Marketplace** — product and service discovery and listings.
6. **Events** — events, conferences, registrations, and reminders.
7. **AI & Languages** — optional multilingual assistance, translation, and summaries.
8. **Services & Opportunities** — discovery of useful services, jobs, and training opportunities.

These eight child destinations define the approved information architecture; they do not authorize exposing unfinished functionality. A child may be shown as an active destination only when its feature is implemented, tested, and enabled. Do not expose dead links, non-functional placeholders, or duplicate existing navigation entries.

### Parent and child navigation behavior

1. Add one parent row with one icon, below all existing left-sidebar navigation items.
2. The parent expands and collapses the indented child sub-icon list.
3. Preserve the established sidebar styling and spacing; the new parent and children should visually belong to the existing design.
4. Do not move, rename, remove, reorder, duplicate, or restyle any existing sidebar item.
5. On narrow screens, the hierarchy must remain usable without changing existing mobile navigation behavior.
6. Support keyboard navigation, visible focus, accessible names, and correct expanded/collapsed semantics.
7. When a child route is active, keep Waltajjii Hub expanded and clearly indicate the active child.
8. Keep the Hub collapsed by default unless a child route is active or the user explicitly expands it.
9. The Hub is a navigation grouping, not a replacement for Messages, Groups, My Account, or other existing features.

### Existing UI elements that must remain unchanged

- Original mountain-and-green-valley dashboard landscape.
- Existing sidebar items, their order, labels, icons, styling, and behavior.
- Existing Messages heading and message experience.
- Existing My Account menu design.
- Login and registration screens.
- Exact footer text: `WALTAJJII™ · © 2026 · Oromia, Ethiopia`.
- Existing supported language behavior and current account/security features.

## Phase 156 feature scope — Stories & Status

Deliver the first functional child destination beneath Waltajjii Hub:

- 24-hour text, photo, and video stories.
- Story audience and privacy controls.
- Story reactions and replies.
- Server-enforced creation timestamps and automatic expiry.
- Media upload validation, conservative size limits, and private-storage access controls.
- Responsive, low-bandwidth-friendly story viewing and creation.
- Reporting/moderation hooks and abuse-resistant rate limits.
- Automated tests for permissions, privacy, expiry, media validation, and rate limits.

## Out of scope for Phase 156

- Implementing all seven later Hub destinations in this phase.
- Changes to existing messaging behavior or existing group behavior.
- Marketplace payments, wallet, or financial transactions.
- AI provider activation or new paid API usage.
- Production database migration or switching SQLite to MySQL.
- Production navigation changes, production data changes, or production deployment.

## Architecture and safety requirements

- Reuse existing authentication and authorization conventions; never trust client-supplied user IDs or audience permissions.
- Keep story data and media private by default. Enforce audience authorization on every read and media access path.
- Use server-side timestamps and expiry checks; client clocks must not determine story lifetime.
- Validate file type by content where feasible, enforce conservative file-size limits, and reject unsupported formats.
- Apply rate limits to story creation, reactions, replies, and reporting.
- Avoid leaking private media URLs, tokens, secrets, or personal data in logs.
- Keep new functionality modular and isolated from existing message, group, account, and authentication routes.
- Preserve compatibility with current production SQLite. Any schema change must be additive, reviewed, tested against an isolated database copy, and include a rollback/data-preservation plan.
- Do not introduce new paid infrastructure or change the Render Free plan without explicit authorization.
- Do not add production feature flags or alter production environment variables as part of this phase.

## Required verification before any release

1. Existing application regression suite remains green.
2. New unit and integration tests cover story creation, audience authorization, reactions, replies, expiry, media validation, and rate limiting.
3. Time-based expiry tests use simulated time; no long sleeps.
4. Tests prove one user's private story cannot be read by another unauthorized user or by direct media URL guessing.
5. Sidebar tests prove exactly one Waltajjii Hub parent appears after all existing items and contains the eight specified child destinations as indented sub-icons; no existing item is changed.
6. Visual regression checks confirm the landscape, existing sidebar baseline, Messages heading, My Account design, login/registration screens, and exact footer remain unchanged.
7. Mobile, keyboard, and accessibility checks pass.
8. Isolated staging deployment and authenticated acceptance tests pass before release consideration.
9. The implementation PR receives independent review and all required CI checks pass before merge.
10. Production deployment requires separate explicit authorization after approval; this phase instruction does not authorize it.

## Release gates

- Current PR: documentation-only product contract and safeguards.
- Next deliverable: implement the Waltajjii Hub navigation and Stories & Status on an isolated development branch, with automated tests and a separate draft implementation PR.
- Staging: only after implementation and CI are ready; isolated from production data and services.
- Production: prohibited until separately authorized.

## Acceptance criteria for the Waltajjii Hub navigation

- Exactly one parent navigation item is named **Waltajjii Hub** and has one parent icon.
- It is placed below all existing left-sidebar items.
- It expands/collapses its child list.
- At least the eight named child destinations are defined, each with its own sub-icon and label.
- Only completed and enabled destinations are active; unfinished destinations are not dead links.
- No existing sidebar item is moved, renamed, removed, duplicated, reordered, or restyled.
- The dashboard landscape, Messages heading, My Account menu, login/registration screens, footer, and existing behavior remain unchanged.
- No production application, data, configuration, or deployment is changed by this phase.
