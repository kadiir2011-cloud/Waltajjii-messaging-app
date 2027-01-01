# Phase 118 — Smart Notifications

## Summary
Adds a privacy-first, client-side notification layer to Waltajjii's existing authenticated Socket.IO messaging events.

## Included
- Direct-message alerts when the recipient is not already viewing that conversation.
- Group alerts with all / mentions-and-announcements / off preferences.
- Group announcements remain eligible in mentions-only mode.
- Existing activity and group-event reminder update events can produce a generic alert.
- Quiet hours use the device's local clock and support ranges crossing midnight.
- Desktop notifications are requested only after an explicit user action.
- Accessible in-app toast fallback when desktop notifications are unavailable or not permitted.
- Per-account preferences stored locally in the current browser.
- Message previews are off by default; generic text is used unless the user opts in.
- Duplicate event suppression within the active page session.

## Privacy and operational boundaries
- No database, API route, Socket.IO server payload, dependency, environment variable, or storage-policy changes.
- No message content is sent to a third-party notification service.
- Preferences are local to this browser and account; they are not synchronized across devices.
- This implementation does not deliver push notifications when the app tab/browser is closed. The authenticated app session must remain open and connected.
- Desktop notifications require HTTPS (or localhost), browser support, and user permission.
- Quiet hours suppress this module's direct, group, and activity alerts; they do not change server-side reminders or existing social notification records.
- Manual browser/device verification is required.

## Manual verification
1. Send a direct message while the recipient is in another section; verify an alert appears.
2. Open the direct conversation; verify new messages do not produce a duplicate alert.
3. In mentions-only group mode, verify ordinary messages are quiet, @username mentions alert, and announcements alert.
4. Switch group alerts to all and off.
5. Test quiet hours within one day and across midnight.
6. Enable desktop permission using the explicit permission button, hide the app tab, and verify a generic desktop alert with previews off.
7. Deny permission and verify in-app alerts still work.
8. Reload and verify settings persist; switch accounts and verify preferences remain separate.
9. Close the browser and confirm no background push is claimed or expected.

## Release status
Draft implementation only. Do not merge or deploy without explicit approval.
