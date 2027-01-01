# Phase 165 — Community Engagement Reliability and Accessibility

## Goal

Harden the Phase 164 community-request and membership experience before any production release. This phase is a focused follow-on to the existing engagement routes and UI; it does not introduce a new community data model or broaden public data exposure.

## Scope

- Make the Community Engagement panel resilient to rapid refreshes, session changes, logout, and overlapping user actions; ignore stale responses and prevent duplicate submissions.
- Improve keyboard navigation, focus handling, accessible names, status announcements, and reduced-motion behavior for request review, cancellation, and leaving a community.
- Make empty, loading, permission-denied, conflict, and retry states clear without exposing private community or member information.
- Keep membership and join-request UI synchronized after server-confirmed actions and existing group update events.
- Add focused route/UI regression coverage for concurrency, stale responses, duplicate clicks, session changes, authorization boundaries, and accessibility semantics.

## Invariants

- Preserve the original mountain-and-green-valley dashboard landscape.
- Preserve the exact footer: `WALTAJJII™ · © 2026 · Oromia, Ethiopia`.
- Preserve existing login, session revocation, TOTP freshness, community privacy, admin approval, member limit, and last-admin safeguards.
- Keep all community responses authenticated, bounded, privacy-filtered, and non-cacheable where currently required.
- Do not add schema migrations, new secrets, paid services, or production configuration changes unless a separately reviewed requirement proves them necessary.
- Do not alter the separate MySQL 8 migration-preparation project.

## Validation

- Run the Phase 164 community-engagement and security regression suites.
- Add deterministic tests for stale async results, rapid repeated actions, logout/session replacement, and accessible control semantics.
- Run the repository regression, disposable-database, browser E2E, account-protection, and compatibility workflows.
- Deploy only to isolated staging after CI and independent review gates are satisfied; verify the deployed commit and health endpoints.
- Complete authenticated browser acceptance, including keyboard-only operation and narrow/mobile viewport behavior.

## Release boundary

This is development and isolated-staging work only. No production service, database, secrets, domain, Render configuration, or production deployment may be changed as part of Phase 165. Do not merge or deploy to production without independent approval and explicit release authorization.

## Dependency note

Phase 163 PR #186 remains a draft and Phase 164 authenticated browser acceptance remains outstanding. Keep Phase 165 review and release gates explicit; do not represent those prerequisite acceptance items as complete.
