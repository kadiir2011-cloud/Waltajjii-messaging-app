# Phase 167 — Stories & Status Hub
## Scope
- Make the existing Stories & Status Hub destination open the exact Moments section.
- Add a live active-story count and refresh control to the existing Moments experience.
- Reuse the authenticated Moments loader and existing media/privacy APIs; no new endpoint or permission path.
- Preserve Phase 161 search, audience filters, sorting, 24-hour expiry, upload constraints, and media access checks.
## Security and privacy
- Refresh is an in-page event handled by the existing authenticated `loadMoments` function.
- No unauthenticated request, token storage, media URL exposure, or server authorization change.
- Existing follower/everyone visibility and owner-only deletion remain authoritative.
## Accessibility
- Live status count, labeled refresh action, keyboard focus to destination heading, responsive controls, reduced-motion support.
## Release safeguards
- No production service, database, secret, Render configuration, or domain changes.
- Preserve the mountain-and-green-valley dashboard landscape and exact footer.
- Staging only after checks and independent review; production release requires separate authorization.