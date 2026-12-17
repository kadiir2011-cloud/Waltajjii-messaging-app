# Phase 119 — Advanced Media Gallery & Personal File Manager

## Scope
- Retain the Phase 113 conversation gallery and explicit, on-demand previews.
- Add an authenticated personal library for non-deleted attachments authored by the signed-in account.
- Add filename/conversation search, file-type filters, sorting, grid/list presentation, multi-select and sequential authenticated downloads.

## Privacy and safety
- The library returns metadata only; bytes continue through the existing authenticated upload route.
- Direct entries are limited to files authored by the current account and not hidden/deleted for that account.
- Group entries require current group membership. Files authored by other members are never shown in this personal library.
- No bulk deletion, storage-object mutation, public bucket change, new dependency, schema migration, or production database change is introduced.
- Existing 10 MB upload limit and private Supabase bucket behavior remain unchanged.

## Validation
Run Node 22: node --test test/phase119-user-media-library.test.js test/phase113-message-discovery.test.js.
Manual QA: direct/group ownership, departed-group access, deleted/hidden entries, file-type filters, selection, bulk downloads, mobile layout, low-data mode and session expiry.

## Deployment
Separate branch waltajjii-phase119-media-gallery-file-manager. Do not merge or deploy before CI, review and user approval.
