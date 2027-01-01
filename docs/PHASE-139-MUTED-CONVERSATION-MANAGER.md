# Phase 139 — Muted conversation manager

## Scope
- Add a central list of direct conversations muted on the current browser for the signed-in account.
- Display the contact username and whether the mute is indefinite or its local-device expiry time.
- Allow a user to unmute one conversation or restore alerts for all muted conversations.
- Refresh the list when preferences change, when another same-account tab updates local storage, and when the page regains focus.
- Keep records bounded by the existing 100-sender cap and use account-scoped local storage.

## Privacy and compatibility
- Contact labels are rendered with textContent; no HTML or message content is inserted.
- No server endpoint, database migration, schema change, dependency, environment variable, or external service.
- Mute management changes alert preferences only; it does not affect message delivery, unread counts, receipts, or conversation membership.
- Existing Phase 137 indefinite mutes and Phase 138 timed mutes remain compatible.

## Verification
- Dedicated GitHub Actions workflow checks JavaScript syntax and Phase 139 management contracts alongside Phase 137/138 regression tests.
- Manual staging verification should cover single unmute, unmute-all, expired entry cleanup, account switching, and cross-tab updates.
