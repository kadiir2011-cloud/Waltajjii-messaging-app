# Phase 123 — Enhanced voice and video calls

## Scope
- Add local microphone, camera and speaker selection for one-to-one calls.
- Allow microphone and camera replacement during an active call using RTCRtpSender.replaceTrack, without restarting the call.
- Enable echo cancellation and automatic microphone gain by default; expose a user-controlled noise-suppression preference.
- Route remote call audio to a selected output device where the browser supports HTMLMediaElement.setSinkId.
- Refresh available devices when the browser reports device changes and preserve only device IDs/preferences locally.

## Privacy and compatibility
- Media tracks and recordings are never stored by this feature.
- Device labels are populated only after browser permission.
- Speaker routing is capability checked; unsupported browsers retain system-default output.
- Voice calls do not request camera access. Camera switching is only enabled when a video sender exists.
- No signaling protocol, TURN credentials, database schema, backend route or production configuration changes.

## Manual QA
- Test microphone and camera switching during a direct call on desktop and mobile.
- Test speaker output selection in browsers that support setSinkId.
- Test permission denial, unplugged devices and browser device changes.
- Confirm audio processing defaults and toggle behavior on supported devices.
- Confirm group-call behavior remains unchanged.
