# Release 283 reply recovery

## Observed failures

On release 282, replying to message 4 from the older page of a 56-message conversation removed the quote before dispatch. A second Enter posted the text without its parent. An empty server response to a latest-page reply erased the quote and text and displayed “Sent” without a message in history. The same response erased an attached file. Regression tests for all three cases failed on Chromium and WebKit before the workspace change.

## Changes

The workspace keeps the older page or search results available while the reply is being submitted. Before dispatch it checks the original room, permission, source content and attachment. A valid server message ID or a matching committed queue receipt allows the composer to clear and the latest conversation to open. Failed attempts keep the quote, text and file for an exact retry. A revised attachment caption creates a new request ID. The native-files fixture now returns the real upload response shape for its successful synthetic recording.

## Verification

| Run | Result |
| --- | --- |
| Chromium timeline, live-targets and production browser fixtures | 26 passed |
| WebKit timeline, live-targets and production browser fixtures | 26 passed |
| Chromium native-files recording, review, attachment and support fixture | 1 passed |

Coverage includes older and searched messages, a queued reply, an empty acknowledgement, a queue receipt with the wrong request ID, a network failure, repeated file bytes and request ID on retry, changed source content, source removal, lost edit permission and switching rooms during a held draft write. All messages, recipients and provider responses are synthetic. The native-files fixture launches Chromium explicitly.

The workspace SHA-256 at handoff to the draft implementer was `5d180b338638b5902c3522722b2edb83b9b1192d2a1f7bb7a2c3a1e06cfe0cf9`. Review of durable outbox settlement for malformed upstream receipts was handed to the transport owner.
