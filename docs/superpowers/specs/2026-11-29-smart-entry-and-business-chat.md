# Smart entry, Mark keyboard and furniture business chat

## Authority and baseline

The owner renewed implementation and publication authority after deployed Release 272, then specified the same existing login screen with no scrolling or missing controls, a redesigned modern keyboard with its language choices inside one button, upward-opening QR panels that restore the screen on dismissal, and a WhatsApp-like business chat with useful invented features and improved chat notifications. Work is authorized without another design approval pause.

Baseline main: `ef7794bda30684784e1dd020b00f56adf96fbd44`. Its source tree, all three CI jobs and 34 public assets were verified. No actual customer messages, calls, uploads or production orders may be used for tests. Preserve Mark's existing face, voice and branding.

## Release 273: same-screen adaptive entry

Keep the existing company login surface, real inputs, forms, actions, names and identity. Reflow content according to available visible width and height. Every primary input/action and every keyboard key must fit and remain hittable on representative phone, tablet and desktop sizes, including 320x568 and 568x320 landscape. Ordinary page/keyboard scrolling or hiding overflow over clipped controls is not a solution. Secondary explanatory copy can move into its existing action's upward panel; no capability is removed.

The existing `#wfAccountLock` stays a direct body child and continues to enforce its inert/visibility boundary. Username/password nodes remain in `#wfAccountLoginForm`; do not duplicate, recreate or bypass the authentication form. Native keyboard choice remains available. Device keyboard behavior uses visible-viewport measurements and must not be claimed as physically tested from synthetic browser evidence.

### Keyboard contract

- Redesign the existing keyboard with a compact header/editor/actions composition, legible keys, a single language button and a bounded five-language chooser. Keep numeric, symbols, grapheme editing, masking, paste, undo, next/previous, submit and keyboard/IME behavior.
- Inside `#wfAccountLock`, mount the existing keyboard directly in that gate, set `data-wf-keyboard-open="true"` on the gate and `data-docked="true"` on the keyboard, and use nonmodal `show()` so visible sign-in controls remain usable. Outside the gate retain the existing modal behavior.
- Remove the gate attribute on dismissal; emit `wf-touch-keyboard-visibility` with only `{open, ownerId}` for layout coordination. No draft/credential values in events.
- Gate CSS owns dock placement and available width/height. Keyboard CSS owns its internal rows, fits those bounds and may use `--wf-keyboard-row-count` set on the element. Expose no second auth path.
- Capture direct submits from the active gate form and clear the keyboard mirror/undo state before the existing sign-in handler clears the original password. Preserve existing event/commit semantics and exactly one submit.

### Login and upward panels

Use the existing shell's hero, card, onboarding and utilities. Prefer compact columns/rows and coordinated dock space to globally shrinking the UI. Preserve the brand/face and visible language/settings controls. Adapt to orientation, viewport changes, safe areas, error/status changes and delayed authentication/recovery content.

Existing onboarding details (owner activation, employee joining, device QR) open a bounded sheet upward inside the current gate. Only the selected panel is active; provide a clear close action and return focus to its original trigger. Retain the actual panel/input nodes and existing QR lifecycle, including stopping camera tracks on close, Escape and switch. Opening/closing must not silently send a request or discard another form draft. Language and keyboard chooser panels must remain keyboard accessible.

Acceptance measures actual full-shell scroll extents, each active control's rect, center hit tests, every key including the final Arabic/French rows, and successful typing/submission. Cover Arabic/French plus the other layouts, dark/light, reduced motion, rotation, native choice, direct submit, failed credentials, pending approval/cancel, recovery and QR close/reopen. Unknown tiny/zoomed viewports must not be made inaccessible by clipping.

## Release 274: furniture business chat

The existing native chat already supports unread/groups/search, archive/mute, stars, replies, reactions, forwarding, files, voice/video and receipts. Add compatible capabilities rather than duplicate chat or substitute an external messenger.

Three reproduced defects: ordinary safe message URLs are not clickable; native My Files attachment names are absent from search; an older autosaved draft can reappear after sending edited text.

- Fix safe ordinary links without HTML injection, unsafe schemes or losing search highlights.
- Search native filenames through the existing authorized shared-file projection; preserve account and company access checks.
- Clear only the sender's authoritative draft matched by saved version/text when sending; preserve another device's newer draft and existing offline/idempotent send behavior. No compulsory online preflight before a send.
- Add editable furniture quick replies for measurements, finish/fabric approval, production updates and delivery coordination. Insert into the existing composer, never send automatically or claim unverified stock/date/prices.
- Add private per-member follow-up stages such as waiting for measurements, approval and delivery, with a room-list filter. Persist through existing authorized member preferences; do not turn private messages into shared company tasks.
- Audit and improve chat notifications: legible banners/unread state, exact-room navigation, mute/deduplication and current account privacy. Reuse existing authenticated outbox/service worker where available. Do not claim provider/device delivery without actual evidence or invent TURN/phone/WhatsApp configuration.

### Owner's subsequent commercial-chat requirements

The owner explicitly requested practical order/item sharing as a table, without prices for manufacturing recipients, distinguishing completed items from items in production, and capabilities appropriate to the group type, recipient and current permissions. The owner also requested specialist commercial-chat agents and independent domain review.

Use the actual workshop source (`wow_records` invoice `manufacturingTicket.lines`), whose persisted line states are pending, in progress and completed. Store typed references to the immutable ticket and optional line; project the current allowlisted number, model, quantity and actual status through the server. A live source is authoritative; a shared message is not a second editable production ledger. Do not label gallery whole-order status as individual item progress.

Use explicit manufacturing-purpose staff groups or eligible staff direct conversations, with current membership and manufacturing permissions checked at sharing and reading. Existing groups remain general until their authorized owner explicitly changes their purpose. Exclude prices, financial totals, customer contacts, free-form private notes and provider secrets at the server. Protect the same boundary in message previews, search, notifications, reply snippets, exports and forwarding. Preserve inaccessible/deleted-source explanations without retaining revoked private data. Root will coordinate a dedicated order-sharing specialist as a parallel slot becomes available; use separate modules to keep original chat improvements reviewable.

The owner also explicitly requested selecting a particular group member like WhatsApp, long press and left/right gestures. Improve the existing mentions and gesture foundations with a verified active-member picker, stable account identity, permission-aware mention notifications, a clear long-press actions menu, and horizontal swipe-to-reply. Preserve vertical scrolling, interactive media, accessible button alternatives, and confirmation for destructive actions. Do not claim these foundations were entirely absent.

The owner delegated naming and asked for a first-entry explanation within a conversation, using the real robot eyes and a subtle wink. The chosen name is **Mark Chat / مارك شات**. Root owns a separate guide module and stylesheet. Present concise useful business guidance as Mark's clearly labelled usage guide, never a fabricated coworker or automatically sent message. Use the unchanged original face geometry with a bounded decorative wink respecting reduced motion. Keep the guide available after onboarding, scope the seen flag to the current account and company, and dispose on logout/identity change. Guide copy must match actually available permissions and features.

## Delivery and review

Ship entry/keyboard and business chat as separately reviewable increments. Root owns version/cache integration, current-head CI, migration/Edge deployment where needed, merge, public-byte verification and the user's actual changed/added feature report. Specialists work in isolated worktrees with explicit file ownership. Independent review must cover auth and private-content boundaries before publication.
