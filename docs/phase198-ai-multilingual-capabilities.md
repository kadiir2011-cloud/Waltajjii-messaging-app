# Phase 198 — Artificial Intelligence and Multilingual Capabilities

## Integrated scope

This phase consolidates the existing AI assistant and language bridge with voice transcription and live-call captions/interpreter support. It reuses the current UI and provider endpoints rather than introducing parallel workspaces.

- AI assistant: summarize selected text, draft a suggested reply, and extract explicit action items. Output can be reviewed, copied, or placed in the composer; the user must press Send separately.
- Multilingual translation: use the existing authenticated translation endpoint and language bridge, including Afaan Oromo, Amharic, English, Tigrinya, Somali and Arabic.
- Voice transcription: user selects a voice message or local audio file, confirms provider processing, then reviews/edits the transcript and optionally translates it.
- Live call captions: browser speech recognition is started by the user after consent. Sharing caption text is a separate opt-in; the server relays only between authenticated users in the active direct call.
- Live call interpreter: incoming shared captions may be translated on the receiving device only, with automatic translation off by default and per-call request caps.

## Runtime integration fixes

- Mount the audio-transcription route in the active SQLite server using the existing session-aware verifyAccessToken check, not only JWT signature validation.
- Require explicit multipart consent server-side before forwarding audio to the transcription provider.
- Permit the two expected multipart text fields (language hint and consent) while retaining a single 15 MB in-memory audio file limit.
- Add the missing Socket.IO call:caption relay to the active SQLite server. It verifies the reciprocal active-call mapping, derives sender identity from the authenticated socket, limits text to 500 characters and sharing to 20 captions per 10 seconds per socket, and does not persist caption text.

## Privacy and cost boundaries

- No background message scanning, recording, transcript persistence, prompt/result persistence, automatic sending, task creation or scheduling.
- Audio is sent only after explicit consent; audio is handled in memory and is not stored by this feature.
- Caption sharing is off by default. Live speech recognition may use the browser's speech service; the UI discloses this before activation.
- Automatic caption translation is off by default, receiver-local, capped at 30 translations per call, at most one request per 1.5 seconds, and does not queue skipped captions.
- API credentials remain server-side. Provider spend limits and monitoring must be configured before broad enablement.

## Validation and outstanding release gates

The Phase 198 workflow runs the existing Phase 64–68 AI, audio, caption and interpreter regression tests plus runtime integration checks. CI cannot substitute for real two-device call testing, actual voice recordings, browser/codec compatibility, and fluent-speaker review—especially for Afaan Oromo and Amharic. Provider billing, retention and privacy terms must be checked. No production deployment is authorized by this PR.
