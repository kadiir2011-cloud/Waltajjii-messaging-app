# Phase 117 — Reliable Live Activity Indicators

## Scope
- Retain existing authenticated Socket.IO online/offline presence and direct/group typing events.
- Expire direct typing hints after 6.5 seconds if a stop event is lost.
- Expire group typing hints after 7 seconds if a stop event is lost.
- Clear direct typing hints on socket disconnect/reconnect.
- Preserve current online member chips and accessible live typing announcements.

## Privacy and performance
- No last-seen history is fabricated or persisted.
- No new personal activity tracking, database schema, API route, dependency, environment variable, or polling loop.
- Typing data remains ephemeral and is only rendered for the active conversation/group.
- Existing membership authorization for group typing remains unchanged.

## Verification
- Phase 117 contract tests verify TTL cleanup, socket lifecycle cleanup, and script load order.
- Run the existing Phase 56 browser/API regression workflow.
- Manual check: test direct and group typing, switch conversations while typing, disconnect/reconnect, and verify stale indicators disappear.
