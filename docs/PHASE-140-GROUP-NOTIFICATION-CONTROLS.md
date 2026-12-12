# Phase 140 — Per-group notification mute controls

## Scope
- Mute alerts for the selected group for 1 hour, 8 hours, 24 hours, or until manually unmuted.
- Suppress in-app and browser desktop alerts for muted groups while preserving global group modes, quiet hours, direct alerts, and activity notifications.
- Add a muted-groups manager with expiry labels, individual unmute, and unmute-all.
- Refresh on same-account storage updates, focus, and visibility restoration.
- Keep preferences browser-local, account-scoped, and bounded to 100 group IDs.

## Privacy and compatibility
- Persist only group IDs and local expiry timestamps; no names, messages, members, or notification payloads.
- Render group labels as text; no HTML is interpreted.
- No backend route, database migration, dependency, environment variable, external service, or production configuration change.
- Muting affects alerts only; message delivery, unread counts, receipts, and membership remain unchanged.
- Existing Phase 137–139 direct-message mute behavior remains compatible.

## Verification
- CI checks syntax and focused Phase 140 contracts alongside Phase 137–139 regression tests.
- Manual staging checks cover durations, expiry, individual and bulk unmute, account switching, cross-tab refresh, and unchanged delivery/read receipts.
