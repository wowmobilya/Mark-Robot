---
name: 09-cloud-tab-bot
description: Build an isolated, internet-connected assistant tab inside a company app, with explicit microphone and web-search controls.
---

# Cloud assistant tab

Reuse the host's drawer, theme, icons and account boundary. Keep the assistant visually separate from employee messages. Support RTL, keyboard access, reduced motion, and a usable input while the mobile keyboard is open. Add a new UI runtime only when the host benefits from it.

Keep provider credentials server-side. Reuse the host's session revalidation, tenant scope, durable budget and idempotency. Keep the conversation in memory, bound its size and discard it on close or account change. Do not project company records or chat into this mode. Request web search only after an explicit choice and display safe source links. Use streaming only with an authenticated, bounded transport and stop accepting data when a request is canceled or superseded.

Start recording only from a user gesture and give the worker an editable transcript before submission. Stop recording on close or session loss. Keep the original Mark voice contract and show written output when the exact runtime voice is unavailable.

Verify with provider fixtures, revocation and budget tests, reduced-motion and narrow-screen checks. Identify which provider, mic and real-device paths were verified.
