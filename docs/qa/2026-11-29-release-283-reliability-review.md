# Release 283 independent chat reliability review

The browser regressions use synthetic accounts and messages. They load the production workspace, module registry, offline transport, Web Crypto and IndexedDB. Restart cases close the persistent browser context and launch a new process with the same profile. Each send is explicit.

## Reproductions and repairs

| Reproduction | Observed before the repair | Verified behavior |
| --- | --- | --- |
| Open chat while authenticated and online with IndexedDB unavailable, enter ordinary text and press Enter | The room opened but composer capture failed before an outbound request | The existing authenticated live path receives the server message ID and clears the exact editor text. Offline admission and failures after enqueue keep their existing safeguards. |
| Autosave ordinary text, use it as a production-order caption, interrupt the feed refresh after posting and reopen offline | The server cleared the draft but the old text returned on cold startup | A valid order receipt consumes the observed draft stamp. A verified posted message also resolves an incomplete order response. The order stays out of the outbox. |
| Commit an offline draft, leave chat for the dashboard, edit or send it from another tab, then reopen chat in the first tab | The old text returned with the newer disk stamp, which could allow a subsequent edit to overwrite unseen work | A suspended draft that had reached disk restores its current version, including an admitted send. If the suspended text had failed to reach disk, both versions survive and the user can choose between them. |
| Open notification settings from an employee account with chat access only | The employee could enroll this device but the self-test was available only in general cloud settings | An enabled device exposes the shared localized test action and lock-screen guidance within chat. A click calls the device-bound self-test once. The panel reports a confirmed queue request or failure. A closed panel or changed account suppresses stale feedback. |

The notification UI regression supplies synthetic device status and responses. The production push client unit tests separately verify its device identity guard and its requirement for both a queue acknowledgement and an event ID. The self-test does not run on entry. Physical delivery, lock-screen presentation, sound and OS notification permissions require a real enrolled handset.

## Independent checks

- The offline platform and device-folder suites passed 39 checks, including account and room boundaries, database upgrade, transactional send admission, malformed receipts and cache eviction.
- The push client suite passed 22 checks.
- Chromium passed all 46 draft, reentry, timeline and production-order browser tests on the final source. WebKit passed 27 draft and reentry browser tests, with one skip for the unsupported native folder handle.
- Both engines passed the new cases for blocked storage, order caption recovery, a response recovered from the feed, cross-tab resume after edit/send, competing memory-only work and employee-initiated test notifications.

An inaccessible device store cannot create a private checkpoint for current offline work. The editor exposes the save failure. The live-send fallback starts only before an enqueue attempt and still requires an authenticated online session and a valid server receipt.

## Additional founder review

The ownership recovery page strips proof material from its URL on load. During review, its submit handler also discarded the in-memory proof after an offline network failure. The release owner repaired the pre-dispatch offline case and verified it in Chromium and WebKit. Uncertain submissions still require a fresh recovery flow.

## Independent review follow-up

All three findings in the independent integration review reproduced against its frozen candidate. The expanded room-list fixture also reproduced a missing conflict choice when the first tab’s edit had never reached disk.

| Finding | Change and regression evidence |
| --- | --- |
| Room-list return could restore text already edited or sent elsewhere | Reopening a room rereads its encrypted checkpoint in the existing per-room operation queue. The editor compares its previously observed stamp and saved text against the reread. A memory-only edit competing with a changed device draft stays visible with both resolution choices. A held decryption test dispatches Enter while reopening a sent draft and verifies that only the other tab’s single committed job exists. Dashboard and room-list navigation both cover edit, send and memory-only conflict. |
| An interrupted live camera could stay busy on every reconnect attempt | After a busy capture error, the manager rechecks call, session, original live track and interruption before releasing that video and making one video-only retry. Tests assert that the original microphone stays live, the replacement reaches the existing video sender, and an intervening camera-off choice, recovered camera, account change or second busy result is respected. |
| System-paused incoming sound could take two taps to resume | An authorized native pause now exposes the playback action. A trusted tap retries immediately, and native playing updates the control. A dedicated audio element carries the selected output. The picture stays muted, so hiding a camera tile or minimizing the call preserves speech. Explicit output choice, deliberate mute, stream replacement and call/account changes guard both attachment and playback. |

On this WebKit host, a hidden remote video stalled during startup with an audio-only MediaStream. A standalone comparison played an audio element in the same hidden container. The product regression uses WebKit’s built-in mock microphone, Chromium’s fake capture and the production call presentation. Both use native HTML media playback. It checks that the playback clock advances during a minimized call, that an audio track added to an already attached stream can play on the previously authorized output, and that disposal mutes, pauses and detaches both media elements. Physical capture hardware and handset speaker routing were outside the synthetic exercise.


| Follow-up local checks | Result |
| --- | --- |
| Camera state and network recovery manager suites | 39 passed |
| Chromium draft, reentry and timeline suites | 48 passed |
| WebKit draft, reentry and timeline suites | 47 passed, one native-folder support skip |
| Call-screen suite in the Chromium configuration | 13 passed |
| Call-screen suite in the WebKit presentation configuration | 13 passed, including the suite’s Chromium-specific transport fixtures |
