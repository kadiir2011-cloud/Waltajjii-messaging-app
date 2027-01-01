# Phase 121 — Multilingual communication

## Delivered
- Added an on-demand translation action to text messages in direct conversations and groups.
- Uses the authenticated translation endpoint with automatic source-language detection and the preferred target language.
- Preserves the original message; translation is displayed separately and only in the current device/browser session.
- Caches the last translation per rendered message and target language to avoid repeat provider requests while the conversation remains rendered.
- Saves the preferred target language locally in the browser and reuses the existing expanded language list.
- Deleted messages are excluded. Translations are never automatically sent, broadcast, or persisted to the server.

## Privacy and behavior
- A user must explicitly select Translate for each message.
- Translation text is sent to the configured translation provider through Waltajjii's authenticated, rate-limited endpoint.
- The result is visible only to the requesting user in their current browser; it is not shared with conversation participants.
- The original message remains unchanged. The user must separately compose and send any translated reply.
- Existing translation provider configuration and API-key handling are unchanged.

## Validation
- Phase 121 browser-script syntax and contract tests.
- Phase 77 language coverage contract tests.
- Manual fluent-speaker review remains recommended, especially for less-resourced languages and high-stakes content.

Review only. No merge or deployment is authorized by this phase.
