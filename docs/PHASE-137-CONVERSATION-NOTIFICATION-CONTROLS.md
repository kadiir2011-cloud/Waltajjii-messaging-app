# Phase 137 — Per-conversation notification mute controls

## Scope
- Let a signed-in user mute or unmute alerts from the currently selected direct conversation.
- Apply the mute to in-app toast and browser desktop alerts for that sender.
- Keep mute preferences local to the current browser and isolated by normalized account username.
- Preserve existing global direct-message, group, activity, desktop, preview, and quiet-hours settings.
- Bound the saved mute list to the most recent 100 sender identifiers.

## Privacy and compatibility
- No server route, database table, migration, external service, dependency, or environment variable.
- No message content, contact details, or notification payloads are added to storage.
- Existing direct-message delivery, receipts, and unread counts are unchanged; this suppresses alerts only.
- Muting is browser-local and does not synchronize to other devices.

## Verification
- CI checks syntax and source contracts for account-scoped storage, bounded preferences, alert suppression, and accessible mute controls.
- Manual staging checks should cover mute/unmute, account switching, reload persistence, direct-message delivery, and unchanged group/activity alerts.
