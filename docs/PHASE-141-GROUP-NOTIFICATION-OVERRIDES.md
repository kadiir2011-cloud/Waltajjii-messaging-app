# Phase 141 — Per-group notification preferences

## Scope
- Add account-scoped, browser-local notification mode overrides for individual groups: use global setting, all messages, mentions and announcements, or off.
- Preserve existing global group mode, temporary group mutes, quiet hours, direct-message preferences, and activity alerts.
- Provide a selected-group control and a manager to review/reset custom overrides.
- Bound stored overrides to the latest 100 group IDs and validate persisted values.

## Privacy and compatibility
- Persist only group IDs and the selected mode; do not store group names, message contents, member details, or notification payloads.
- Render group labels using text nodes.
- No backend routes, database migrations, dependencies, environment variables, or production configuration changes.
- Overrides affect alerts only; delivery, unread counts, read receipts, and membership are unchanged.

## Verification
- CI checks syntax and focused Phase 141 contracts plus Phase 137–140 notification regression tests.
- Manual staging acceptance remains required for global fallback, each override mode, reset, account isolation, cross-tab refresh, and unchanged message delivery/read state.
