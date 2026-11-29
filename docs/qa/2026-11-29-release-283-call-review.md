# Release 283 call recovery review

## Baseline

On release 282 (`c3a5cb13b498d671b28c6ddf261e2870a74f8d50`), ending the active microphone track produced zero call-state updates. Two mute toggles reported an enabled microphone on a connected peer while its sender still held an ended track. Capture had run only once.

A synthetic incoming call also rang again when an inbox poll returned its invitation during a delayed decline. The manager still presented it after the server acknowledged the decline, until another status refresh.

## Changes and regression evidence

- The manager observes input interruption and reports whether live audio is attached to every current peer. A deliberate reconnect requests audio only. The new track stays disabled while senders change. The manager applies the latest mute choice after all current senders accept the track. A partial failure rolls back prior replacements and stops the abandoned capture. A failed rollback leaves recovery available.
- The full and minimized call views expose microphone status and a reconnect action in Arabic, English, Turkish, French and Russian. An outgoing caller can reconnect before anyone answers. During a retry, Mute remains available whenever an existing input can still carry audio. The reconnect action is focusable and blocks duplicate capture requests.
- A session-scoped set records locally declined call IDs. Inbox and push handling exclude those IDs, recheck identity and membership after asynchronous reads, and admit a different invitation. Tests cover a delayed pre-decline status response followed by a distinct push.
- The regression cases first failed on the baseline. Additional tests cover repeated activation, mute changes during replacement, hangup with staged capture, a successor call, an account change, multiple senders and rollback failure.

## Independent review corrections

The first UI version hid microphone recovery during outgoing ringing. It also disabled Mute during a delayed retry even after the original device resumed. Both cases failed in native Chromium before correction. The repaired views provide independent controls for Mute and Reconnect. A capture prompt dismissed after the input has recovered produces no stale failure notice.

With two remote participants, one sender accepted the staged track while the other retained the original. Expanded and compact controls silenced the original sender immediately, kept the staged sender silent and preserved the final mute choice. At 320 × 568, Arabic RTL and English LTR bounds checks cover every visible control in both views. The compact bar explicitly includes its horizontal padding within the viewport width. All four compact buttons are at least 44 × 44 pixels, fully on screen and do not overlap.

## Local verification

| Check | Result |
| --- | --- |
| Manager, network recovery, realtime signaling, SQL call policy and closed-app push suites | 46 passed |
| Chromium call screen and call entry points | 14 passed |
| WebKit call screen, microphone controls and narrow five-language output/control checks | 5 passed |
| Device and sender replacement | Chromium fake audio/video devices and native RTCRtpSender. A simulated device loss triggered the manager. An explicit retry installed a new live microphone sender, preserved mute and left the existing camera sender live. |
| Presentation | Full and compact recovery actions passed in all five languages at 320 × 568. Arabic RTL and English LTR screenshots were visually inspected. Existing presentation checks also ran at 320 × 640, 390 × 844, 844 × 390 and 1280 × 800. |

All endpoints and participants were synthetic. The local native sender check does not establish RTP transport. The four-person native RTP, DTLS and cleanup gate remains a separate release CI check.
