# Phase 138 — Temporary per-conversation notification mutes

## Scope
- Extend Phase 137 direct-conversation mute controls with 1-hour, 8-hour, 24-hour, and indefinite mute durations.
- Expire timed mutes automatically when the notification preference is next read; expired entries are discarded.
- Keep mute preferences browser-local and isolated by normalized signed-in username.
- Bound saved mute entries to the most recent 100 senders.
- Continue suppressing both in-app and browser desktop alerts for muted senders.

## Compatibility and privacy
- Existing Phase 137 string-based mute entries are migrated in memory to indefinite mute records.
- No message body, notification payload, contact profile, or server-side account data is stored by this feature.
- No API route, database/schema change, migration, dependency, environment variable, or external service.
- Muting affects alerts only. Message delivery, unread counts, read receipts, and group/activity notification preferences remain unchanged.
- Preferences remain local to the current browser and do not synchronize across devices.

## Verification
- Dedicated Phase 138 GitHub Actions workflow checks JavaScript syntax and focused Phase 137/138 notification contract tests.
- Manual staging verification should cover each duration, expiry, reload persistence, account switching, and unchanged message delivery/read receipts.
