# Release 270 — practical workflows and one Mark voice

## Company workflow workspace

Open **Smart workflows** from company navigation or Company settings. Owners choose an editable business template, arrange stages on a white canvas, connect them by dragging a port or tapping two stages, and assign owners, employees or departments. The keyboard-accessible list edits the same route. Templates cover general work, furniture hardware, sofas, kitchens, showrooms and bedrooms; stage names and assignments remain editable.

Preview simulates a route without creating a task or sending a message. Saving records a draft. Activation publishes a validated version with one start, reachable stages, bounded decision conditions and a finish. Draft changes do not silently change the active trigger. Existing work keeps its captured definition, source quantities and recipes.

New invoice manufacturing tickets can start the published invoice workflow when committed through the authorized live path. Historical invoices and accepted gallery manufacturing orders require explicit preview/import. Buttons on eligible manufacturing tickets and gallery orders carry the exact selected source ID into that preview. Onward gallery sales are not mistaken for manufacturing demand. A changed gallery quantity pauses its imported run for review; amendments retain the pinned route and prior history.

The five working tabs cover the designer, model recipes, work orders, assigned tasks and material demand. Recipe quantities use exact decimal strings and stable typed product/catalog IDs. Two items at 6.5 m plus one at 8 m give 21 m of the same linked material. Missing mappings and incompatible units remain visible for review. This release calculates demand; it does not invent an on-hand raw-material ledger. Administrative task completion does not mark an invoice paid or goods delivered.

## Durable execution and authority

PostgreSQL captures eligible source work in the same transaction, and a version-fenced reconciler creates persistent in-app assignments. The existing authenticated worker is woken by a minutely pending-work scheduler, so progression does not depend on an open browser. Current actor, company, permissions, recipient membership, revision and idempotency key are checked. Completed stages and old assignments cannot be silently revived. External workflow phone, WhatsApp, email and push channels are shown according to implemented availability; the current workflow delivery is in-app tasks and notices.

Founder administration does not impersonate a company. Operational design belongs to its authorized company owner. The administration shares Mark's identity, guidance and fixed voice profile.

## One persistent identity and helpful speech

`mark-voice-profile.js` is the common application configuration for both shells. Settings display the approved original voice and Syrian pronunciation lexicon. `AGENTS.md` and `docs/mark-voice-contract.md` tell future developers to reuse it. New pages retain the existing company palette and Mark face; `assets/mark-face.svg` removes only the app-icon background from the original vector geometry.

Mark provides 24 contextual written guides in five interface languages. Six static Arabic guides use the original provider identity and generation settings. The material-total recording was regenerated with a Damascus-area counted form for thirteen. Typed speech formatting distinguishes counts, measurements and currency from technical identifiers, and preserves meaningful fractions. No decoder result is treated as proof of a perfect Syrian accent; the generated take still needs human listening.

The original clips are hash checked and decoded before playback. The common in-memory loudness pipeline preserves pitch and source bytes, respects mute and volume, and retains peak headroom. The six guides measured 1.9–2.7 LU louder at full application volume with -1.2 dB true peaks. The thirteen example measured -16.2 to -14.3 LUFS. Highly dynamic clips may remain below the shared target because headroom is bounded. The native main-app player preserves pitch during user-requested rate changes; recorded help plays at its original speed.

## Verification record

Independent backend/core review closed three concrete findings at `914dccb`: long opaque IDs poisoning totals, amendment of a run after its trigger was retired, and returning department membership. The owner recorded 59 passing targeted checks. UI review closed five additional selection/revision defects at c47c850; the published title/trigger projection passed nine authenticated service regressions and is included in the deployed migration. A separate integration review found three shell defects: founder speech preferences, permission-specific guide shortcuts, and silent disconnected source buttons. All three were corrected with actual production-module regressions in Chromium and WebKit.

The help/number/loudness owner recorded 60 unit checks and three browser cases in each of Chromium and WebKit. The main/admin playback owner recorded 57 unit checks, five Chromium cases and three WebKit cases, including all nine real administrator clips. The route integration passed 44 checks. The production-only published title/trigger projection has an authenticated Edge/PostgreSQL regression that failed before the patch.

The founder shell now owns founder-specific volume/mute preferences, and its regression loads the real HTML without injecting a company preference provider. All nine founder recordings are exercised through real controls. The two obsolete service-worker expectations were updated to the installed 270 URLs. The backend is ACTIVE v27: all 49 executable exported files match the reviewed source; the only omitted source file is the nonexecutable font license. The private workflow grants and configured minutely worker were verified with a read-only query. The full Node gate passed 1,953/1,953 checks; the source gate verified 242 assets and 169 parsed scripts. Final exact-tree GitHub CI and public asset verification remain publication checks. Tests use synthetic operations and public audio; no live customer messages or production orders are created for testing. Physical iPhone/Android volume, carrier-to-carrier calling and a native Syrian accent audition are separate acceptance items.
