# Mark invoice delivery

**Send with Mark** on a saved invoice queues one copy for each available channel for that invoice’s buyer. Opening, saving or syncing an invoice never queues delivery. Mark renders the pro forma PDF from the saved item descriptions, quantities, prices, currency, exchange rate and totals, including recorded deposits, payments and balance. The invoice print language controls Arabic, English, Turkish, French or Russian output. This deterministic action works without a language model.

## Release and provider setup

On the existing production schema, roll out release 267 in this order:

1. Apply `supabase/modules/platform-account-password.sql` and observe the password-write cutover procedure. [Password reset operations](password-reset-operations.md)
2. Deploy the matching complete `wow-cloud` Edge bundle, including the invoice renderer, bundled font, provider transport and RPC allowlist.
3. Apply `supabase/modules/transactional-email.sql`, then `supabase/modules/mark-invoice.sql`. The latter requires the existing communications, tenant-limits and statement-delivery migrations. It creates an empty private queue and adds it to the existing authenticated maintenance wake-up.
4. Publish the matching frontend and service worker after both migrations succeed. Use the invoice SQL/PDF and Chromium fixtures for acceptance without contacting buyers. The public health endpoint reports statement-channel configuration. The signed-in, read-only `markInvoice.status` action reports invoice-channel readiness for a specific invoice.

Set provider values in the `wow-cloud` Edge secret manager. Each channel is limited to the one workspace UUID in its configuration.

| Channel | Required settings and provider prerequisites |
| --- | --- |
| Email | Set `WOW_STATEMENT_EMAIL_ENABLED=true`, `WOW_STATEMENT_EMAIL_WORKSPACE` to the selling workspace UUID, `WOW_STATEMENT_FROM_EMAIL=info@wowfurniture.com.tr` and `RESEND_API_KEY` to a key authorized to send from the domain. In Resend, verify `wowfurniture.com.tr` using the DNS records shown for that domain, including DKIM and SPF/return-path records. Retain the existing mailbox’s inbound MX records. The buyer needs a valid saved email address. |
| WhatsApp | Set `WOW_STATEMENT_WHATSAPP_ENABLED=true`, `WOW_WHATSAPP_WORKSPACE` to the selling workspace UUID, `WOW_WHATSAPP_TOKEN` to an authorized WhatsApp Business token, `WOW_WHATSAPP_PHONE_ID` to the numeric sending phone ID and `WOW_WHATSAPP_GRAPH_VERSION` to the supported Graph version. Set **`WOW_WHATSAPP_INVOICE_TEMPLATE`** to the Meta-approved invoice template name and `WOW_WHATSAPP_TEMPLATE_LANGUAGE` to its approved language code. The template needs a document header and static body, because the sender supplies only the PDF header parameter. Save the buyer’s phone in international format starting with `+`. |

`WOW_EMAIL_ENABLED` applies to general correspondence. `WOW_WHATSAPP_TEMPLATE` names the separate account-statement template. A provider can still reject a request after the local configuration check passes.

## Delivery state and retries

The employee needs an active session, a synced invoice and buyer, an active selling workspace with operations enabled, and invoice export, buyer view and communications edit/export permissions with their section view grants. Mark checks the workspace, account, invoice and buyer revisions again before dispatch. WhatsApp checks again after media upload, before submitting the recipient message.

| Per-channel result | Operator action |
| --- | --- |
| `ready`, `missing`, `unconfigured` | No job exists for this channel. Review the saved buyer contact or the provider configuration as applicable. A deliberate **Send with Mark** queues eligible channels. |
| `queued`, `sending` | Use **Check delivery status**. A duplicate click cannot reserve a second job. A queued job older than 24 hours becomes `cancelled` on the next worker claim. A sending job older than 10 minutes becomes `uncertain`. |
| `accepted` | The provider returned a receipt. Buyer delivery and reading have not been confirmed. This channel is terminal for the invoice. |
| `cancelled` | Recipient dispatch stopped. Review the current invoice, buyer and permissions, sync, then press **Send with Mark** to start a fresh attempt. |
| `prepare_failed` | The PDF could not be produced. Correct and save the invoice, sync its new revision, then send again. |
| `failed`, `uncertain` | The provider rejected the request, or the exact outcome is unknown. Review the provider’s records. Both states are terminal for this invoice/channel. A browser timeout first offers a read-only status check. |

The limit is **100 invoice-channel rows per workspace in a rolling 24-hour window**, counted across both channels and all statuses. An invoice sent by email and WhatsApp uses two rows. The database checks the limit before reserving or rearming each channel. A rearmed row gets a fresh attempt ID and timestamp. If reserving both channels would exceed the limit, the entire reservation transaction rolls back. The queue retains the destination, revisions, status and any provider receipt. The PDF is generated transiently, with a separate **2 MiB file-size limit**.

## للمستخدم

اضغط **أرسل عبر مارك** على بطاقة الفاتورة المطلوبة. يجهّز مارك النسخة المحفوظة ويرسلها إلى بيانات المشتري عبر القنوات المهيّأة. تظهر نتيجة البريد وواتساب كلًّا على حدة. تعني «قبلها مزوّد الإرسال» أن المزوّد قبل الطلب. لتأكيد وصول الرسالة إلى المشتري، راجع سجلّ المزوّد. إذا انقطع الاتصال، اضغط **تحقق من حالة الإرسال**.
