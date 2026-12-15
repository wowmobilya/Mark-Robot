// Customer-facing copy only. Keep this deterministic for retries of the same job.
const languages = {
  ar: {
    subject: 'تأكيد استلام طلبك', hello: 'مرحبًا', title: 'استلمنا طلبك', thanks: 'شكرًا لاختيارك لنا.',
    order: 'رقم الطلب', item: 'المنتج', quantity: 'الكمية', partial: 'يعرض هذا الملخص بعض بنود الطلب فقط.',
    help: 'لأي سؤال أو تصحيح، يمكنك الرد على هذه الرسالة.',
  },
  en: {
    subject: 'Order confirmation', hello: 'Hello', title: 'We received your order', thanks: 'Thank you for choosing us.',
    order: 'Order number', item: 'Item', quantity: 'Quantity', partial: 'This summary shows only part of your order.',
    help: 'Reply to this email if you have a question or need to correct a detail.',
  },
  tr: {
    subject: 'Sipariş onayı', hello: 'Merhaba', title: 'Siparişinizi aldık', thanks: 'Bizi tercih ettiğiniz için teşekkür ederiz.',
    order: 'Sipariş numarası', item: 'Ürün', quantity: 'Miktar', partial: 'Bu özette siparişinizin yalnızca bir kısmı gösteriliyor.',
    help: 'Sorularınız veya düzeltme talepleriniz için bu e-postayı yanıtlayabilirsiniz.',
  },
  fr: {
    subject: 'Confirmation de commande', hello: 'Bonjour', title: 'Nous avons reçu votre commande', thanks: 'Merci pour votre confiance.',
    order: 'Numéro de commande', item: 'Article', quantity: 'Quantité', partial: 'Ce résumé présente une partie de votre commande.',
    help: 'Pour toute question ou correction, vous pouvez répondre à cet e-mail.',
  },
  ru: {
    subject: 'Подтверждение заказа', hello: 'Здравствуйте', title: 'Мы получили ваш заказ', thanks: 'Спасибо, что выбрали нас.',
    order: 'Номер заказа', item: 'Товар', quantity: 'Количество', partial: 'Здесь указана только часть вашего заказа.',
    help: 'Если у вас есть вопросы или нужно исправить данные, ответьте на это письмо.',
  },
};

const entities = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
const escape = value => value.replace(/[&<>"']/g, c => entities[c]);

// Only display names are shortened. Never change the digits of a reference or quantity.
function label(value, max, shorten = true) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  const clean = value.replace(/[\p{Cc}\p{Cs}\p{Bidi_Control}\s]+/gu, ' ').trim();
  // Mail clients may automatically turn plain text URLs and addresses into links.
  if (/@|:\/\/|\b(?:www\.|mailto:|tel:|javascript:)|[\p{L}\d]\.[a-z]{2,}\b/iu.test(clean)) return '';
  const chars = Array.from(clean);
  return chars.length <= max ? clean : shorten ? chars.slice(0, max - 1).join('') + '…' : '';
}

function amount(value) {
  const digits = typeof value === 'number' && Number.isFinite(value) ? String(value) : value;
  if (typeof digits !== 'string' || digits.length > 24) return '';
  const qty = digits.trim();
  return /^\p{Nd}+(?:[.,٫]\p{Nd}+)?$/u.test(qty) ? qty : '';
}

export function orderMessage({company, customer, number, items, language} = {}) {
  const locale = typeof language === 'string' ? language.trim().toLowerCase().split(/[-_]/, 1)[0] : '';
  const lang = Object.hasOwn(languages, locale) ? locale : 'ar';
  const copy = languages[lang];
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const align = lang === 'ar' ? 'right' : 'left';
  const shop = label(company, 90);
  const name = label(customer, 72);
  const ref = label(Number.isSafeInteger(number) ? String(number) : number, 80, false);
  const subject = ref ? `${copy.subject} · ${ref}` : copy.subject;
  const greeting = copy.hello + (name ? (lang === 'ru' ? ', ' : ' ') + name : '') + '!';
  const source = Array.isArray(items) ? items : [];
  const rows = source.slice(0, 40).map(item => ({
    name: label(item?.name, 120), quantity: amount(item?.quantity),
  })).filter(row => row.name);
  const partial = source.length > rows.length && rows.length > 0;
  const text = [
    shop ? `WOW · ${shop}` : 'WOW', '', greeting, copy.title, copy.thanks,
    ...(ref ? ['', copy.order + ' · ' + ref] : []),
    ...(rows.length ? ['', copy.item + ' · ' + copy.quantity, ...rows.map(row => row.name + ' · ' + (row.quantity || '—'))] : []),
    ...(partial ? [copy.partial] : []), '', copy.help,
  ].join('\n');

  const cell = 'padding:12px 10px;border-bottom:1px solid #dce6ec;overflow-wrap:anywhere;word-break:break-word';
  const products = rows.length ? `
<table dir="${dir}" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px;table-layout:fixed;border-collapse:collapse;color:#172f40;font-size:16px;line-height:24px">
<thead><tr bgcolor="#edf3f7" style="color:#2b647b;font-size:14px">
<th scope="col" align="${align}" style="${cell}">${copy.item}</th>
<th scope="col" align="center" width="86" style="${cell}">${copy.quantity}</th>
</tr></thead>
<tbody>${rows.map(row => `<tr><td align="${align}" style="${cell}"><span dir="auto">${escape(row.name)}</span></td><td align="center" dir="ltr" style="${cell};font-weight:bold">${row.quantity || '—'}</td></tr>`).join('\n')}</tbody>
</table>${partial ? `<p style="margin:12px 0 0;color:#516879;font-size:14px">${copy.partial}</p>` : ''}` : '';
  const html = `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(subject)}</title>
<style>@media only screen and (max-width:600px){.outer{padding:14px 8px!important}.inset{padding-left:18px!important;padding-right:18px!important}}</style></head>
<body style="margin:0;padding:0;background-color:#edf3f7;color:#172f40;font-family:Arial,Tahoma,Helvetica,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#edf3f7"><tr><td class="outer" align="center" style="padding:32px 12px">
<!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" dir="${dir}" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width:600px;table-layout:fixed;border-radius:16px;overflow-wrap:anywhere;word-break:break-word">
<tr><td class="inset" align="${align}" bgcolor="#172f40" style="padding:20px 30px;border-radius:16px 16px 0 0;color:#ffffff">
<span dir="ltr" style="display:inline-block;font:700 30px/36px Georgia,serif;letter-spacing:1px">WOW</span>
${shop ? `<div dir="auto" style="margin-top:4px;color:#dce6ec;font-size:15px;line-height:22px">${escape(shop)}</div>` : ''}
</td></tr>
<tr><td class="inset" align="${align}" dir="${dir}" style="padding:24px 30px;font-size:16px;line-height:26px;color:#172f40">
<p style="margin:0;color:#2b647b;font-weight:bold">${escape(greeting)}</p>
<h1 style="margin:6px 0;font-size:26px;line-height:36px">${copy.title}</h1>
<p style="margin:0">${copy.thanks}</p>
${ref ? `<p style="margin:18px 0 0;padding:10px 14px;border-radius:10px;background-color:#edf3f7;color:#2b647b">${copy.order} &nbsp; <strong dir="ltr" style="display:inline-block;max-width:100%;color:#172f40">${escape(ref)}</strong></p>` : ''}
${products}
</td></tr>
<tr><td class="inset" align="${align}" dir="${dir}" bgcolor="#f6f9fb" style="padding:18px 30px;border-radius:0 0 16px 16px;color:#516879;font-size:14px;line-height:22px">${copy.help}</td></tr>
</table><!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>`;
  return {subject, html, text};
}
