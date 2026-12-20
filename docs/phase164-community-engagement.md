# Phase 164 — Community Engagement and Join-Request Management

## Scope
Builds on Phase 163's privacy-safe public community discovery with authenticated join-request lifecycle controls.

- Members can list and cancel their own pending requests.
- Community admins can list pending requests for communities they administer and approve or reject each request.
- Approval atomically creates membership, records group activity, and creates an in-app notification for the applicant.
- Rejection records the decision and creates an in-app notification without granting membership.
- Approval enforces the existing 100-member limit.
- Members can leave a community; the last administrator must assign another administrator first.
- Request and membership changes emit existing Socket.IO update events.
- UI is keyboard accessible, responsive, and announces status changes.
- Private communities are excluded from a member's request list and concealed from unauthorized request-management endpoints.

## API
- `GET /api/community-engagement/mine`
- `DELETE /api/community-engagement/:groupId/request`
- `GET /api/community-engagement/:groupId/requests` (group admin)
- `POST /api/community-engagement/:groupId/requests/:requestId/decision` with `{ "decision": "approved" | "rejected" }` (group admin)
- `DELETE /api/community-engagement/:groupId/leave`

## Validation
The Phase 164 GitHub Actions workflow runs syntax checks and isolated SQLite HTTP integration tests for authentication, request ownership, admin authorization, approval/rejection, notification creation, duplicate decisions, member limits, last-admin protection, private-group privacy, and preservation of the original landscape/footer.

## Release boundary
This is a draft, stacked on Phase 163. No production service, database, secrets, or Render configuration is changed. Keep draft until CI, independent security review, authenticated browser acceptance, and isolated staging acceptance are complete. Do not merge or deploy production without independent approval and explicit release authorization.
