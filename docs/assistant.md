# Mark Assistant

Mark Assistant is a read-only workspace in Mark Robot for WOW Furniture. An employee can find a record, trace a cash-flow figure back to Finance, review a possible data problem, or look up a question in a conversation. Each result has a reference such as E2 and a control that opens its source workspace. The interface follows the current WOW theme and supports Arabic, English, Turkish, French and Russian.

## Evidence available without a model

| Task | Required source grant in addition to `assistant.view` | What the employee can verify |
| --- | --- | --- |
| Find records | `products.view`, `customers.view`, or `invoices.view` for each source included | Literal matches in the displayed record number, name or invoice reference, type or customer name, and product barcode. The preview shows up to 12 matches. |
| Check data | The corresponding source grant above | Missing product or customer names, invoice references, invoice customer names, product types, and exact barcodes shared by multiple products. Each finding points to a record and suggests a manual check. |
| Monthly cash flow | `finance.view` | PostgreSQL rolls up the existing Finance report across the entire chosen month. Each currency retains its exact inflow, outflow, net and number of cashbox movements. Transfers contribute a movement for each leg. |
| Conversation digest | `chat.view` and active membership of the selected room | Up to 12 text excerpts from the latest visible feed page, in chronological order, each limited to 360 characters. The digest links to excerpts containing an explicit question mark. It marks shortened text. |

Mixed currencies retain their original units. The Finance workspace supplies the ledger rules. Mark Assistant counts recorded cash movements, so a transfer between two cashboxes can appear in both inflow and outflow. The data checks cover the fields in the table. A clean result describes those specific checks.

The server applies each source grant before matching or grouping. It selects explicit scalar fields. Private files, attachments, message drafts, cost structures, bank fields, and full company, invoice or settings documents have no assistant retrieval path. The chat service checks hidden, cleared, deleted and expired messages as well as current room membership. An owner also needs room membership to see a conversation.

## Optional model analysis

Employees first review the evidence. They select individual references and can add a short focus. The explicit OpenAI action submits that selection. The model can rank matching records or findings and can draft a cited discussion summary. For finance and data checks, its response schema accepts only source references. The application renders the actual finding and monetary amount from PostgreSQL. Chat prose appears as a draft with one or more supporting citations per note. When a request has insufficient support, the model can return an empty set of notes.

The server sends text through the official HTTPS Responses endpoint with Structured Outputs, `store: false`, a fixed system instruction and an empty tool list. The adapter reduces records to the reviewed text and findings. For chat it sends only excerpt text and an E-reference. It omits author IDs, display names, room metadata, attachments and drafts. It masks common secret, link and contact patterns in human-authored fields. Users review the selection because unstructured text can still contain confidential information. OpenAI documents its separate abuse-monitoring retention controls. [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create) · [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) · [Data controls](https://developers.openai.com/api/docs/guides/your-data) · [Official OpenAI JavaScript examples](https://github.com/openai/openai-node/blob/main/docs/responses.md)

### Server limits

| Control | Implemented value |
| --- | --- |
| Request and concurrency limits | 12 attempts per account and 60 per workspace per UTC day. One in flight per account and three per workspace. Admission is serialized in PostgreSQL. |
| Provider timeout | 12 seconds in the deployment adapter. No automatic generation retries. |
| Provider input | At most 12 selected references, a focus of 240 characters and 24 KiB of UTF-8 JSON evidence and focus. |
| Provider output | 1,000 model output tokens and a 64 KiB response body cap. At most four validated notes. |
| Failure circuit | Three upstream, timeout, unusable-output or indeterminate-result failures per workspace within five minutes pause new provider attempts. Explicit model refusals consume budget and do not trip the outage circuit. |
| Result lifetime | AES-256-GCM-encrypted replies can be reopened for 15 minutes after completion. Every release rechecks current authorization and recomputes the evidence. The routine cleanup job deletes expired ciphertext in bounded batches every 15 minutes. |

A random UUID identifies each explicit request. The browser keeps only a digest and UUID in tab session storage. Search text, chat excerpts, focus and answers stay out of browser persistence. If the return path fails, submitting the same reviewed selection reuses the original reservation. A changed request under that UUID fails. The server keeps compact request tombstones after the encrypted reply expires. An abandoned or timed-out request uses one quota slot even when the provider’s exact token usage is unknown. Explicit new requests can incur another provider charge.

The database records the account, workspace, session epoch, action mode, configured model, outcome, timestamps, and provider token counts when available. It stores request/evidence hashes and a one-use settlement capability. Model prose exists in a separate encrypted table. The public Edge action list exposes no settlement endpoint. The settlement path records usage following sign-out, while the release path requires a live session, current source grants, live room visibility and an identical evidence fingerprint.

Ordinary assistant reads need a current server connection. The workspace clears evidence when the page is hidden, the session changes, the connection goes offline, the source expires, or a preview reaches one minute. Language switching preserves the current search and focus while the workspace is mounted.

## Deployment gates

1. Obtain authorized access to the intended Supabase project and its Edge secret manager. Apply the base schema and the finance, chat and assistant migrations. The assistant installs the private RLS-protected tables, service-role-only RPC and the `wow-assistant-receipts` cleanup schedule.
2. Deploy the common `wow-cloud` Edge entry point with `wow_assistant_service` on its explicit RPC allowlist. Test `assistant.status` and the four evidence paths using actual accounts with the relevant grants. The assistant route can operate at this stage with generative analysis unconfigured.
3. To enable paid generation, provision an authorized OpenAI API project with billing, choose an available model supporting Responses Structured Outputs and review that model’s price and data controls. Configure these secrets on the server. A paid Supabase project and an OpenAI model account are separate services.

   | Server secret | Value |
   | --- | --- |
   | `OPENAI_API_KEY` | Server-side OpenAI API credential for the authorized project. |
   | `WOW_AI_MODEL` | Explicit model ID available to that OpenAI project. Use a pinned snapshot when the chosen model offers one. |
   | `WOW_AI_RECEIPT_KEY` | Independent 32-byte cryptographically random key, encoded as 64 hexadecimal characters, generated and kept in the secret manager. Rotation makes earlier encrypted replies unreadable. |

4. Review a non-sensitive fixture, generate one result, open its citation, and repeat the exact request ID. Confirm a single provider attempt, one database receipt and the recorded token usage. Open the same room as a nonmember and verify denial. Check the server clock, the cleanup job and grants before admitting production users. The UI reports local configuration separately from the signed-in account’s most recent successful response on the configured model.

The local verification uses in-memory PostgreSQL from the project's pinned PGlite distribution, fixture Auth sessions and a simulated provider transport. It exercises the shipping SQL and Edge/UI code. Live acceptance still requires the authorized target project, a working provider credential and a successful real model response. Browser layout and live delivery require their own deployment checks.

## Personal daily-life assistant in Mark Chat

The personal drawer requires a live authorized staff session with chat and assistant access. The service sends the entered question, bounded follow-up context and any explicitly attached photo to the personal provider. It has no room, business record, screen-state or mutation tools. The text adapter reads Gemini's server stream and releases the validated answer after the session and permission check. The personal daily limits, concurrency limits and outage circuit are separate from the company assistant. Encrypted results expire after 15 minutes. The assistant drawer and its audio clips use in-memory state on the client.

The existing provider remains in effect until the independent route is explicitly enabled. Setting `MARK_DAILY_COPILOT_FREE_TIER=true` opts the drawer into Gemini and disables fallback to the existing provider. Set `MARK_DAILY_COPILOT_GEMINI_FREE_KEY` using the server secret manager only after verifying the exact project has billing disabled, the deployment geography permits unpaid end-user services and the account has free quota for the two allowed models. The interface identifies Google's data use. Use this route for general questions without sensitive, personal or confidential information. The independent route has no web search or external actions. [Google terms](https://aistudio.google.com/docs/terms#data-use-unpaid) · [Google pricing](https://aistudio.google.com/docs/pricing)

Cloud recording transcription is disabled on the free text project. Enable `MARK_DAILY_COPILOT_GEMINI_AUDIO=true` and set `MARK_DAILY_COPILOT_GEMINI_PRIVATE_AUDIO_KEY` only for a separately approved Google project whose data terms cover recordings and whose audio budget is capped. The app requires an explicit recording upload and allows correction of its transcript before sending a question. The adapter sends a bounded WAV to the dedicated Gemini 3.5 Transcribe model in verbatim mode with automatic language detection and `store:false`. It creates no remote file or local audio ledger entry. Verify the server setting against the intended account and real device before enabling the production drawer. [Google transcription guide](https://aistudio.google.com/docs/transcribe)

Image analysis is disabled by default. Enable `MARK_DAILY_COPILOT_GEMINI_IMAGES=true` only when the approved Gemini text project can receive these user-selected photos under its data terms. The personal route accepts one re-encoded JPEG up to 512 KiB and 2,048 pixels on either edge. The image goes with its question and is excluded from future requests. The server stores its request digest and normal encrypted answer receipt. No image is added to company files or conversation attachments. Review the upload disclosure and send only photos appropriate for the enabled provider. [Google image input guide](https://aistudio.google.com/docs/image-understanding)

### Prepare and improve a photo on the device

In an open authorized Mark Personal session, the gallery and lighting enhancement also work without a connection or enabled photo provider. The device decodes the selected photo, scales it to a maximum edge of 1,024 pixels and re-encodes it as a JPEG. Support for AVIF, HEIC and HEIF depends on the device decoder. A damaged or unsupported replacement leaves the previous selection available. Lighting enhancement lifts midtones, displays a downloadable copy in the current drawer and keeps the original available for another action. No local enhancement or download calls the provider or adds content to company records.

### Similar images from a gallery reference

The explicit Create a similar image action sends one re-encoded gallery photo and the current direction only. It omits conversation history, search, model selectors, employee IDs and company context from the provider request. It uses a distinct, opt-in Gemini project with approved image handling and a project-level budget. Configure `MARK_DAILY_COPILOT_GEMINI_VARIANTS=true` and a separate `MARK_DAILY_COPILOT_GEMINI_VARIANT_KEY` only after accepting those conditions. The free text and transcription keys cannot enable the action. [Gemini image generation](https://ai.google.dev/gemini-api/docs/image-generation)

The adapter requests one JPEG, limits the upstream response and uses `store:false`. The database admits up to two image jobs per account and twelve per workspace each UTC day, within existing personal assistant limits. Requests have no automatic upstream retry. The encrypted answer receipt expires after 15 minutes. The reference and returned image live in the drawer session and are cleared when the drawer closes. The result is excluded from follow-up model history.

The settings screen also provides reading volume, supported device dictation setup and a download of the existing Arabic voice sample. Open-ended replies in the original voice require a separately authorized runtime integration for the exact voice in `mark-voice-profile.js`.

When the screen goes to the background, the personal drawer stops the active microphone and pauses audio. A recording that has already been stopped remains available for review in the open drawer. Returning can display a completed text response from the original request. A recording still needs an explicit transcription action, and closing the drawer clears its in-memory recording.

## WOW CHAT on-device assistant

WOW CHAT opens Mark Personal in on-device mode for the same authenticated staff roles with chat and assistant access. The local index in `modules/chat/device-assistant.js` matches questions against curated examples using TF-IDF. It supports call and enrollment help, the shared exact dimension converter, extractive summaries and tentative checklists. The index uses no customer records. It cannot fetch prices, read the inbox, generate free-form replies or modify a record. Verify quoted lines and suggested tasks against the originals.

Type a summary or task request followed by a line break and the notes to examine. The local composer accepts up to 1,800 code units. Team brief exposes a separate local summary button for authorized users. It treats the first 360 characters of each of up to 12 selected messages as text, without interpreting commands. The drawer keeps separate cloud and local text and history in memory. Switching routes never submits a draft. Attachments and ongoing requests must be completed or dismissed before switching. A local request makes no provider call. An authenticated session is still required. Existing company and personal provider settings remain unchanged.

Run `node --test tests/wow-device-assistant.test.cjs tests/wow-chat-measures.test.cjs` for engine checks. Exercise the protected entry, mode switching and authorization boundaries with `tests/wow-chat-launch.browser.cjs` and `tests/chat-cloud-bot-view.browser.cjs` on Chromium and WebKit.

## Mark Chat cloud bot rollout

The cloud bot answers general questions for staff. The signed-in account needs `assistant.view` and `chat.view`. The Edge action uses the current authenticated account and PostgreSQL session. Its inputs are the question and up to six recent turns from this bot panel. Explicit web search submits only the current question after standard secret-pattern redaction. Keep company records and private information out of personal questions. A microphone recording is submitted for transcription after an explicit user action, and the returned text can be reviewed before sending it as a question.

1. Apply the reviewed `supabase/modules/assistant.sql` on the intended project first. This repeatable module extends the receipt mode constraint and retains the private RLS tables, service-role-only `wow_assistant_service` and ciphertext cleanup schedule. Deploy the full `wow-cloud` Edge bundle from the same revision with the existing authentication configuration, then publish the web shell and service-worker updates.
2. Configure the server secrets in the earlier table. Set `WOW_AI_WEB_SEARCH=true` only for an approved OpenAI project and a Responses model that supports `web_search`. Set `WOW_AI_TRANSCRIBE_MODEL=gpt-transcribe` when approved for cloud transcription. Check the project budget and provider data controls before enabling either option. Secret values belong in the Supabase Edge secret manager. [Edge Function secrets](https://supabase.com/docs/guides/functions/secrets) · [Web search](https://developers.openai.com/api/docs/guides/tools-web-search) · [File transcription](https://developers.openai.com/api/docs/guides/speech-to-text)
3. Verify `assistant.botStatus` with an eligible staff fixture and verify denial with an account missing either grant. Its configuration flags describe server configuration. Run one harmless question, one public lookup and one reviewed voice sample for each enabled route before reporting production readiness. Repeat each request with its original UUID to verify one provider attempt. Inspect usage and test account revocation while an answer is pending.

The existing 12 attempts per account and 60 per workspace per UTC day are shared across Assistant, CAD analysis, cloud bot replies and transcription. The same concurrency limits, five-minute provider circuit and idempotency checks apply. Web search allows one provider tool call per request and returns verified HTTPS citation metadata. The bot accepts 1,800 characters for the question and 1,000 per history turn, with a combined 8 KiB UTF-8 limit. Audio must be 0.2 to 20 seconds of mono 16 kHz PCM16 WAV. The server retains request hashes and metering metadata, plus the encrypted result for up to 15 minutes. Raw audio remains in memory for the active request. The panel receives validated whole responses after the final session and grant check. Transcription and voice playback of replies are separate capabilities.

## Reproduce local checks

```sh
node --test tests/assistant-provider.test.mjs tests/assistant-transaction.test.mjs tests/assistant-workspace.test.mjs
```

The suites cover source-scoped search and checks, an exact large decimal report, forbidden-field and cross-workspace attempts, chat hide/removal during a provider call, revoked sessions, lost acknowledgements, response validation, encryption and expiry, durable timeout outcomes, workspace/account concurrency and quotas, circuit opening, a UTC day change, five-language controls, lost-response retry identity, and late responses after a user change.
