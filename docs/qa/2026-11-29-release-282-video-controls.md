# Release 282 — movable video and continuing calls

## Authorized follow-up

Release 281 was published from `c6bf32b7c81c72ce48f14259cd964035a505e8eb`; all three exact-head quality jobs passed and 24 public assets matched the tested source. During final delivery, the owner requested additional call behavior and authorized its publication.

The follow-up covers a clear camera-off symbol, tapping the small video to swap it with the main video, dragging that small view without accidentally activating it, and a compact call bar at the top of the program. The bar keeps the caller, elapsed time, connection state and microphone/end actions available while the user returns to chat or other program sections. Restoring it reuses the same media and call.

The owner explicitly requires that incoming call audio must not start unexpectedly on a loudspeaker. A web browser exposes an output device identifier, not a guaranteed hardware earpiece type. An empty sink identifies the browser/system default and cannot prove private audio. The implementation therefore holds received audio until an explicit output choice or an informed confirmation of the current system route. It must not infer an earpiece from a device label, silently fall back after routing failure, or reuse consent from a previous call.

## Review and acceptance gates

- Preserve media elements, streams, microphone mute and connection recovery while swapping, dragging, minimizing and navigating.
- Distinguish explicit local/remote camera-off from an interrupted or unavailable track. Scope camera state to the current call and joined peer, reject stale revisions, and resynchronize after reconnecting.
- Keep the small video and compact call bar within usable screen bounds, including 320px layouts, RTL, landscape and keyboard/viewport changes. Respect reduced motion and keyboard interaction.
- Set received media to muted before assigning a stream or playing it. Apply a selected output before enabling audio. Canceled/late selectors, failed routing, device changes and a new call restore the held state.
- Run focused state/browser checks, the required exact-head source/Chromium/WebKit quality workflow, then verify the Pages commit and public asset bytes.

## Platform boundary

This release does not claim that browser audio selection can force a physical handset earpiece on every phone. Where a native output picker is unavailable, the user must choose the route in device controls and explicitly enable the current route. Camera/microphone access and actual physical audio behavior remain subject to the browser and operating system.

References reviewed: [W3C Audio Output Devices](https://www.w3.org/TR/audio-output/) and [W3C Audio Session](https://www.w3.org/TR/audio-session/). The latter describes audio-session intent; it is not an earpiece selector.

## Verification results

The manager's final focused suite passed **36 tests** across camera state, call lifecycle, ICE/network recovery, Realtime, SQL access, push and TURN. Two manager instances exchange camera-off/on over the real message contract while receiver tracks remain enabled. The standard Chromium media fixture now also requires that state exchange alongside actual RTP delivery; the local trimmed Chromium build cannot establish its pre-existing audio-packet prerequisite, so standard Chromium CI remains required.

The release/update/service-worker suite passed **55 tests**, and the release-notes browser fixture passed all four cases. The updated notes preserve all five existing languages and the shared Mark identity.

The full local release run passed **2,070 tests without failures or skips** before the final three hangup/leave/decline regressions were added; those final regressions and the complete 36-test focused suite then passed. Source verification confirms release 282, 262 referenced assets and 182 parsed scripts.

All six Chromium call-screen tests passed. The journeys cover 320×640, 390×844, 844×390 and 1280×800 layouts, five languages, camera-off overlays, tap/swap, bounded drag and a subsequent intentional tap, stable media through reconnect/minimize/restore, and the compact bar's timer and separate microphone/end controls. Actual production styles load in index order; chat and program navigation remain clear of the compact bar. The timer changes text without recreating controls or media. Final screenshots were visually reviewed.

The output checks cover muted-before-stream-attachment, selected outputs and the permission-exposed device list, explicit system-route consent, replacement tracks, canceled/failed selectors, device changes, account rollover and overlapping physical sink switches. Output switches are serialized per media element; an obsolete switch cannot become the final audible route. Received audio remains held during route commits. The originally separate call ringtone retains its settings and lifecycle.

The required quality workflow runs the final source/transaction, standard Chromium and WebKit jobs on the actual PR head. WebKit additionally exercises the same call presentation and five-language output-consent journeys with explicit synthetic media objects; this tests WebKit DOM, CSS, pointers and timers, not physical capture. Successful exact-head checks and public-byte verification are recorded on the publishing PR before announcing the release.

The first CI run passed all **2,073 source/transaction tests** and the complete standard Chromium job, including actual RTP and the new remote camera-state checks. Its new WebKit presentation case stopped during setup because a native camera permission request escaped the initialization mock. The fixture now explicitly supplies its synthetic stream after navigation. Native Chromium capture and every presentation assertion remain unchanged; a fresh six-test Chromium call-screen run passed after that test-only correction. Exact-head WebKit remains a required gate.

## Call lifecycle findings resolved

- A denied channel for another chat room could end a valid active call. Denial now affects only the exact current call channel; denial on that call still immediately stops capture.
- A delayed failure when joining a retired call channel could stop a newer channel. Cleanup now compares the channel instance and current call.
- A delayed status/heartbeat failure from an ended call could show its error in the next call. Captured call/media generation guards reject that retired result.
- A delayed statistics response from an old peer could set a new call's quality indicator. Quality results now require the same call and media generation.
- A delayed hangup, leave or decline failure could show an old error on a new call or unanswered invitation. Error reporting now requires the post-cleanup generation and no current successor call. A failure with no successor still reaches the error handler.

These race regressions failed before the fixes and passed afterward. Camera replacement retains the microphone, and failed replacement rolls back changed senders. No database migration or Edge-function change is needed for release 282; camera state uses the existing private call broadcast with current-call membership and monotonic revisions.
