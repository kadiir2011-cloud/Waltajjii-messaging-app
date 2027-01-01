# Phase 160 — Business Hub interface and accessibility

## Scope
This phase adds a client interface for the Phase 159 authenticated organization API: a searchable, paginated verified-organization directory, organization details, and an authenticated application form. The Business navigation item deliberately remains disabled until the separate browser, keyboard, screen-reader, mobile, authorization, and staging acceptance gates are completed.

## Security and privacy
- All API requests use the active Waltajjii access token supplied by the existing authentication lifecycle event; the UI does not persist tokens.
- Directory/detail data is fetched from the server; the UI does not manufacture verification status.
- DOM text is inserted with textContent/createElement, not innerHTML.
- Registration numbers and registry information are submitted only to the authenticated application endpoint and are never rendered in public directory cards or detail views.
- All API responses are treated as no-store; errors are shown without exposing internal details.
- Public detail links are HTTPS-only as enforced by the server.

## Accessibility and responsive behavior
- Explicit labels, semantic headings, buttons, polite live status regions, result busy state, descriptive control labels, keyboard-visible focus, minimum 44px controls, responsive single-column mobile layout, and reduced-motion support.
- Detail panel close returns focus to the directory heading.
- Search and application submission report errors and outcomes in live regions.

## Acceptance still required
- Run the Phase 160 regression test and all existing Phase 159/156 relevant tests on the final commit.
- Run complete GitHub Actions workflows.
- Test authenticated flows in a real browser at desktop and mobile widths; verify keyboard-only navigation and screen-reader announcements.
- Verify unauthorized, expired-session, empty-directory, pagination, invalid-form, rate-limit, and server-error behavior against isolated staging.
- Verify that confidential application fields do not appear in directory/detail responses.
- Keep Business navigation disabled until independent review and acceptance are recorded.
- Do not merge to production, deploy production, or alter production database/configuration as part of this phase.
