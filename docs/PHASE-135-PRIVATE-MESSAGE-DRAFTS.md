# Phase 135 — Private Message Drafts

## Included
- Automatically save unfinished direct-message text drafts in the current browser session.
- Restore the draft when the member returns to the same direct conversation.
- Keep drafts isolated by signed-in username and recipient.
- Clear only the active draft after the server confirms a successful message send.
- Clear that account's drafts when the member logs out.
- Display an accessible status indicating when a draft is saved or restored.

## Privacy and operations
- Draft content stays in browser `sessionStorage`; it is not sent to Waltajjii servers or synchronized across devices.
- Drafts are scoped by account and recipient, bounded to the existing 2,000-character message limit, and are not shared with group or channel composers.
- Attachments and recorded media are not stored as drafts.
- No database changes, dependencies, environment variables, background workers, or external services.
- Existing production data and Supabase configuration remain unchanged.

## Verification
The Phase 135 workflow checks JavaScript syntax and runs isolated tests for account/recipient scoping, restoration, length bounds, successful-send cleanup, logout cleanup, and session-only storage.

## Manual review
- Start a direct-message draft, switch recipients, then return and confirm the original draft is restored.
- Send a message and confirm only that conversation's draft is cleared.
- Log out and confirm drafts for that account are cleared.
- Confirm group/channel composers and attachments are unaffected.
