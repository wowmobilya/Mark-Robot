# Release 283 camera and incoming audio verification

## Reproduced failures

The prior camera flip used an assumed front camera and an optional facing preference. A rear-first device could receive a request for the rear camera again. The manager accepted a repeated device as a successful flip. A live track muted by the hardware was reported as unavailable, but the control toggled its enabled flag without reopening the camera. A delayed camera switch could also finish after the account changed. A two-device fixture with exclusive camera access reproduced the failure to switch while the first camera was open.

Before the UI change, Chromium timed out waiting for an explicit system-output option after the native picker rejected the request. A rejected media play promise left the dialog reporting that audio was playing. A second regression reproduced the primary speaker control offering to mute while playback needed another gesture. The outgoing video screen lacked a camera control before answer, and the compact stylesheet hid it at widths under 360 pixels.

## Changes

- In `modules/chat/call-manager.js`, initial video requests prefer the front camera and a low resolution and frame rate. A fixed hardware mode can still be selected. A flip uses the active track’s reported facing direction or a different enumerated camera ID. A candidate must identify a different device or report the requested change in direction. If a verified second camera requires exclusive access, the manager releases video, attempts the switch once and tries to reopen the original camera if it fails. The microphone and audio sender stay in place.
- A deliberate reconnect obtains video only. The staged track stays disabled until the current peer senders accept it. Disabling video during replacement also applies to the committed track. Capture and delayed call admission check the originating call and session. Abandoned tracks are stopped.
- In `modules/chat/call-ui.js` and `modules/chat/call-ui.css`, the caller can disable video before anyone answers and reconnect a lost camera from either call view. Five-language text distinguishes a failed camera switch, camera interruption and initial video-device permission or availability failures. The 320-pixel compact bar fits the return, camera, microphone recovery, mute and hangup actions in English and Arabic.
- If a native output picker rejects the request, the app keeps incoming audio muted and offers an informed choice to play through the current system route. A rejected play promise leaves the playing indicator off. The main speaker action retries playback directly from the next user gesture. Calls and replacement streams retain the existing consent and sink-switch fences.
- Peer creation and ICE renewal honor the authorized server transport policy. A coturn response enforces relay-only candidates. Active calls reject a downgrade from coturn or from explicit relay-only transport and can reuse still-valid authorized ICE credentials during renewal. Legacy responses and direct-first managed service retain the default policy.

## Verification

Test changes are in `tests/call-camera-state.test.cjs`, `tests/call-network-recovery.test.cjs` and `tests/call-screen.browser.cjs`.

| Command | Result |
| --- | --- |
| `node --test tests/call-camera-state.test.cjs tests/call-network-recovery.test.cjs tests/call-realtime-network.test.cjs` | 42 passed. Includes pending microphone recovery, partial sender rollback, account and successor-call races, declined-call inbox/push fencing, camera loss/switching and ICE policy. |
| `CHROMIUM_PATH=/tmp/chromium node --test tests/call-screen.browser.cjs tests/call-entrypoints.browser.cjs` | 16 passed. Chromium switched between two native fake camera devices twice on the original video sender, with the original microphone still live. Real clicks exercised picker refusal, explicit system consent and a blocked play retry. |
| `PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 LD_LIBRARY_PATH=/tmp/wow-282-webkit-deps/usr/lib/x86_64-linux-gnu BROWSER_ENGINE=webkit node --test --test-name-pattern='focused incoming\|system output requires\|microphone controls\|camera controls' tests/call-screen.browser.cjs` | 6 passed. Native WebKit layout, trusted user gestures, synthetic media and all five language layouts. The English system-output scenario includes blocked playback and retry. |
| `node --check modules/chat/call-manager.js` and `node --check modules/chat/call-ui.js` | Both passed. |

All participants and hardware responses in these checks were synthetic. A track or sender change in Chromium establishes local capture and sender replacement. Acoustic playback, a particular phone’s camera hardware or physical earpiece routing require device testing. Production coturn connectivity, cross-network RTP and deployment are separate release checks.
