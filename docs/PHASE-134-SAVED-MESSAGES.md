# Phase 134 — Private Saved Messages

## Included
- Private bookmarks for visible direct messages.
- A personal Saved Messages library with an action to reopen the original conversation.
- Idempotent save, remove-bookmark controls, and a bounded 200-item response.
- Hidden or deleted messages cannot be saved and are omitted from the library.
- Removing a bookmark never deletes the original message.
- Account JSON export includes the member's still-visible saved-message metadata.

## Security and operations
- All API operations require a valid Waltajjii access token and use private no-store headers.
- A member can bookmark only a message where they are sender or recipient.
- The bookmark table stores message references and timestamps, not duplicate message content.
- Uses the existing SQLite runtime and additive CREATE TABLE IF NOT EXISTS initialization.
- No dependencies, environment variables, external services, background workers, production DB cutover, or destructive data migration.
- This PR is not merged or deployed; production remains unchanged pending explicit approval.

## Verification
The Phase 134 workflow checks syntax and runs isolated in-memory SQLite tests for account scoping, hidden/deleted-message filtering, idempotency, bookmark removal, and preservation of original messages.

## Manual review
- Use two accounts and confirm each sees only its own bookmarks.
- Save a message, reload, and confirm it remains saved.
- Remove a bookmark and confirm the original conversation message remains.
- Hide or delete a message and verify it disappears from the saved library.
- Confirm account export includes saved metadata without hidden/deleted content.


## PostgreSQL migration parity
- Additive draft migration `migrations/postgres/009_saved_messages.sql` creates the same bookmark references in the isolated `waltajjii` schema.
- Phase 41 schema reconciliation and Phase 58/92 disposable migration rehearsals include the new table.
- The PostgreSQL migration is staging-only documentation/code; it is not applied to Supabase production.
