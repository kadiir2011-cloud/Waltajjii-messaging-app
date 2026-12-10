# Phase 115 — Video Message Studio and Voice Playback

## Scope

Add short, record-and-preview video messages to both direct and group conversations, and improve voice-message playback controls. This phase builds on Phase 114 and is intentionally stacked on its branch.

## Video message studio

- Record a short video message with camera and microphone capture.
- Switch between front and rear cameras before starting a recording.
- Pause, resume, finish, discard, preview, and retake a clip.
- Limit recordings to 45 seconds and 8 MB, with 640×360-oriented capture constraints and a conservative recording bitrate.
- Stop camera and microphone tracks after recording, discard, error, or page exit.
- Bind the clip to the direct recipient or group where recording began; block attachment and sending from another conversation.
- Attach the resulting File through the existing direct/group composer file inputs and authenticated upload endpoints.
- Preserve the existing private media authorization and storage policy; no new public media URL is introduced.

## Voice playback improvements

- Turn the existing waveform into a seekable timeline with progress feedback.
- Support keyboard seeking and accessible slider labels.
- Add 0.75× and 1.25× playback speeds to group voice players while preserving existing direct-message speed controls.
- Display elapsed and total playback time.

## Compatibility and safeguards

- Uses browser MediaRecorder and getUserMedia APIs already supported by the app's secure-origin model.
- If camera permission or recording support is unavailable, users can still attach an existing video file.
- The 8 MB clip ceiling stays below the existing 10 MB upload limit.
- No database migration, backend route, dependency, environment variable, storage-policy, or production configuration change.
- This branch is based on Phase 114. Review/merge Phase 114 first, then rebase or retarget Phase 115 as needed.
- No production merge or deployment is part of this phase.

## Manual verification

1. In a direct conversation, record a video, pause/resume, finish, preview, attach, add a caption, and send.
2. Repeat in a group conversation.
3. Switch the front/rear camera setting before recording and confirm the selected camera is used on supported mobile devices.
4. Discard during recording and after preview; confirm camera/microphone indicators turn off.
5. Switch recipient or group after recording; verify attach/send is blocked until returning to the original conversation.
6. Confirm clips over 45 seconds or 8 MB are stopped/rejected safely.
7. Deny camera/microphone permissions and test a browser without MediaRecorder; verify clear fallback messaging and file attachment still work.
8. Confirm direct and group voice notes can seek by waveform, use playback speed, and display elapsed/total time.
9. Test low-bandwidth/mobile browsers and ensure existing authenticated media playback still works.
