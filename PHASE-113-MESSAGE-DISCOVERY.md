# Phase 113 — Advanced message search and conversation media gallery

## Scope

This phase adds message discovery to the existing SQLite-backed production-line application without changing the database schema, dependencies, storage configuration, or production runtime.

## API

### `GET /api/messages/search?q=<text>&scope=all|direct|group&limit=30`

- Requires the existing Bearer JWT.
- Requires 2–100 characters of search text.
- Searches message text and stored attachment filenames.
- Searches only direct conversations involving the authenticated user and groups where the user is currently a member.
- Excludes globally deleted messages and direct messages hidden for the authenticated user.
- Escapes SQL LIKE wildcard characters supplied by the user.
- Caps results at 50 and returns metadata/snippets only.

### `GET /api/messages/media?username=<username>&limit=60`

Lists attachment metadata in the authenticated user's direct conversation with the specified user.

### `GET /api/messages/media?groupId=<id>&limit=60`

Lists attachment metadata in a group only when the authenticated user is currently a member.

Both gallery modes return metadata only. Media bytes remain available through the existing authenticated `GET /api/uploads/:filename` route, which independently checks direct-message participation or current group membership. Deleted attachments are not listed.

## User experience

- Search scope can be all conversations, direct messages, or groups.
- Results can open the matching direct conversation or group.
- The media gallery is attached to the open conversation.
- Image, video, audio and document previews are loaded only after an explicit click.
- The existing low-data mode is not bypassed by eager media downloads.
- DOM content is rendered with text nodes/textContent, not HTML interpolation.
- Temporary object URLs are revoked when the gallery refreshes or the page is left.

## Validation

Run the isolated tests with Node 22:

```powershell
node --test test/phase113-message-discovery.test.js test/phase113-discovery-contract.test.js
```

The Phase 56 API/frontend regression workflow includes both tests and triggers for the new routes/service. The Phase 78 workflow performs syntax checks for changed JavaScript files.

## Manual QA before merge

1. Search direct messages and group messages with a two-character or longer phrase.
2. Search using an attachment filename.
3. Confirm deleted messages and per-user hidden direct messages do not appear.
4. Confirm users cannot search groups they have left or are not members of.
5. Open gallery items in direct and group conversations.
6. Load image, video, voice/audio and document items individually.
7. Confirm mobile layout and low-data behavior.
8. Recheck ordinary sending, replies, reactions, group messaging and upload authorization.

## Production safety

This branch is separate from the Render auto-deploy branch. Do not merge or deploy until code review, automated checks and manual QA are complete.
