# Phase 163 — Community Discovery

## Objective
Add an authenticated discovery directory for communities whose administrators have explicitly selected public visibility. Discovery complements Phase 162's "Your Communities" view; it does not change private group access.

## API
- `GET /api/community-discovery/discover?q=&limit=20&before=` returns public communities only, with bounded search and cursor pagination.
- `POST /api/community-discovery/:id/join` joins a public community when approval is not required, or creates a pending admin-review request when approval is required.
- The API requires a valid Waltajjii access token and sends `Cache-Control: no-store`.
- Discovery exposes only group name, public description, public member count, approval requirement, current membership state, and the viewer's own pending-request state.
- It never returns member usernames, member lists, group activity, messages, invitations, or creator identity.
- Private groups are consistently hidden as not found, including from join attempts.

## Safeguards
- Reuses existing group visibility, membership, approval, join-request, activity, and Socket.IO event models.
- Enforces the existing 100-member group limit and prevents duplicate membership or pending requests.
- No database schema changes, data migration, production environment changes, or production deployment.
- Original mountain-and-green-valley dashboard landscape and exact footer remain unchanged.
- Phase 163 is stacked on Phase 162 and is not production-release authorization.
