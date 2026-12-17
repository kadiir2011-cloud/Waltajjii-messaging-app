# Phase 120 — privacy and media access hardening

## Security improvements
- Record each newly uploaded private object against its authenticated owner and intended purpose (message or profile).
- Require the uploader to own a new message attachment before it can be referenced in a direct or group message.
- Permit legacy attachments to be re-shared only by a participant who can still see the source direct message, or a current member of the source group.
- Exclude deleted messages and direct messages hidden for the requesting account when authorizing downloads.
- Keep profile-picture uploads separate from message attachments.
- Keep file bytes private and continue to use authenticated downloads with private no-store and nosniff headers.

## Data migration and compatibility
- Add an idempotent SQLite table and index; no existing messages, users, or stored objects are rewritten.
- Existing media with no upload registry row remains usable only when a visible, non-deleted source message grants the current account access.
- Existing profile pictures continue to use the dedicated profile-picture endpoint.

## Validation
- Isolated SQLite tests cover owner vs non-owner uploads, profile-purpose rejection, direct-message visibility, deleted/hidden content, current group membership, and legacy attachment forwarding.
- Run the Phase 120 test with Phase 63 security and Phase 78 regression suites.
- No live database, Supabase bucket policy, secrets, or Render configuration is changed by this PR.

## Deployment
Separate Phase 120 branch and reviewable PR. Do not merge or deploy until all checks pass and the user explicitly approves.
