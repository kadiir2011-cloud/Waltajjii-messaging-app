# Phase 162 — Communities Hub

## Objective
Advance Communities as the second integrated Waltajjii Hub pillar, extending the Phase 158 Communities entry and the existing Groups workspace without creating a parallel community system.

## User experience
- Provide a dedicated "Your Communities" overview within the existing authenticated Groups workspace.
- Search the communities the signed-in user already belongs to by name.
- Filter to all memberships or memberships with unread messages.
- Sort alphabetically or by unread-message count.
- Open a selected community through the existing group selector and open-group action.
- Provide clear empty and no-match states, accessible labels, and live result counts.
- Use responsive cards, visible keyboard focus, and reduced-motion support.

## Security and architecture
- The source list remains the existing authenticated GET /api/groups response, which only returns groups joined by the current user.
- The new UI reads existing selector options; it does not create a new API, public directory, membership cache, or persistence layer.
- Existing server-side authorization continues to enforce membership, private group visibility, admin-only governance, member-list privacy, invitations, join approvals, and group messaging.
- Do not infer public discoverability from the current membership-only API. A future public community directory requires a separately reviewed server-side endpoint that enforces public visibility and safe metadata disclosure.
- No database schema, migration, production environment, secrets, or Render configuration changes.

## Preservation
- Keep Stories, Communities, Learning, Business, Marketplace, Events, and AI Assistant within the single Waltajjii Hub.
- Preserve existing group creation, administration, member controls, invitations, join requests, activity, notifications, calls, and messaging.
- Preserve the original mountain-and-green-valley dashboard landscape and exact footer: WALTAJJII™ · © 2026 · Oromia, Ethiopia.

## Release boundary
This phase is a draft PR stacked on Phase 161. It is not independently deployable until its prerequisites are accepted. Do not merge or deploy production until CI, authenticated browser acceptance, accessibility/security review, and isolated staging acceptance are complete.
