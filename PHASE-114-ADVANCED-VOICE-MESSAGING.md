# Phase 114 — Advanced Voice Messaging

## Scope

Build on Waltajjii's existing direct and group voice-note support without changing the production database or storage configuration.

## Changes

- Add pause and resume controls while recording.
- Add an explicit discard action that stops microphone tracks and drops the recording.
- Show an elapsed timer with a five-minute recording ceiling.
- Apply the same recording controls to direct messages and group messages.
- Revoke local preview object URLs when a recording is cleared or sent.
- Keep a voice note bound to the direct conversation or group in which recording began, preventing accidental delivery after switching conversations.
- Preserve the existing preview-before-send workflow, authenticated upload endpoint, private media access checks, playback-speed selector, and transcription handoff.

## Compatibility and safety

- Uses the browser MediaRecorder API already used by the app.
- Requires microphone permission and a supported browser; the existing fallback message remains.
- Uses the existing 10 MB upload limit and existing private storage path.
- No database migration, new dependency, environment variable, or production configuration change.
- This phase is a reviewable branch/PR only; it must not be merged or deployed without separate approval.

## Manual verification

1. In a direct conversation, record, pause, resume, stop, preview, and send a voice note.
2. Start a recording, discard it, and verify the microphone indicator turns off.
3. Switch to another direct conversation before sending and verify the note is not sent to the wrong recipient.
4. Repeat the recording, pause/resume, discard, and send checks in a group.
5. Switch groups after recording and verify the note is not sent to the wrong group.
6. Confirm received voice notes still play and the existing playback-speed and transcription controls remain available.
7. Test microphone denial and a browser without MediaRecorder support.
