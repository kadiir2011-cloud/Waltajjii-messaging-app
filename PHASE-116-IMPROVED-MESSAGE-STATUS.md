# Phase 116 — Improved Message Status

## Scope
Polishes existing direct and group delivery/read receipts without changing message persistence or receipt semantics.

## Included
- Distinct Sent, Delivered, and Read chips for outgoing direct messages.
- Localized display of existing delivered/read timestamps and accessible status labels.
- Group receipt summary showing delivered and read counts against the existing recipient count.
- Group read-by names remain available in the status tooltip rather than crowding each message.
- Mutation observation so dynamically rendered messages are enhanced after page load.
- Reduced-motion-aware styling.

## Compatibility and safety
- Uses existing deliveredAt, readAt, and group receipts fields.
- No new API, database migration, dependency, environment variable, or storage-policy change.
- No receipt data is inferred or fabricated.
- No live deployment is performed by this phase.

## Manual verification
1. Send a direct message and verify the sender sees Sent.
2. Keep the recipient offline and confirm the status remains Sent.
3. Bring the recipient online and verify it changes to Delivered after acknowledgement.
4. Open the conversation on the recipient account and verify the sender sees Read with a timestamp.
5. Send a group message and verify delivered/read counts update as members receive and open the group.
6. Check that the tooltip lists only members with actual read receipts.
7. Verify status updates after socket refresh and conversation switching.
