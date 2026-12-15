// Customer-facing copy only. Keep this deterministic for retries of the same job.
const stages = ['pending', 'manufacturing', 'ready', 'delivered'];
const symbols = ['📥','🛠️','✨','📦'];
const languages = {
  ar: {
    subject: 'تأكيد استلام طلبك', hello: 'مرحبًا', thanks: 'شكرًا لاختيارك لنا.',
    titles: ['استلمنا طلبك', 'طلبك قيد التصنيع', 'طلبك جاهز', 'تم تسليم طلبك'],
    steps: ['استلام الطلب', 'التصنيع', 'جاهز', 'تم التسليم'], current: 'المرحلة الحالية',
    preview: 'معاينة', sample: 'رسالة تجريبية لطلب افتراضي فقط.',
    order: 'رقم الطلب', item: 'المنتج', quantity: 'الكمية', partial: 'يعرض هذا الملخص بعض بنود الطلب فقط.',
    help: 'لأي سؤال أو تصحيح، يمكنك الرد على هذه الرسالة.',
  },
  en: {
    subject: 'Order confirmation', hello: 'Hello', thanks: 'Thank you for choosing us.',
    titles: ['We received your order', 'Your order is in production', 'Your order is ready', 'Your order has been delivered'],
    steps: ['Received', 'In production', 'Ready', 'Delivered'], current: 'Current stage',
    preview: 'Preview', sample: 'This email shows a sample order only.',
    order: 'Order number', item: 'Item', quantity: 'Quantity', partial: 'This summary shows only part of your order.',
    help: 'Reply to this email if you have a question or need to correct a detail.',
  },
  tr: {
    subject: 'Sipariş onayı', hello: 'Merhaba', thanks: 'Bizi tercih ettiğiniz için teşekkür ederiz.',
    titles: ['Siparişinizi aldık', 'Siparişiniz üretimde', 'Siparişiniz hazır', 'Siparişiniz teslim edildi'],
    steps: ['Alındı', 'Üretimde', 'Hazır', 'Teslim edildi'], current: 'Güncel aşama',
    preview: 'Ön izleme', sample: 'Bu e-posta yalnızca örnek bir siparişi gösterir.',
    order: 'Sipariş numarası', item: 'Ürün', quantity: 'Miktar', partial: 'Bu özette siparişinizin yalnızca bir kısmı gösteriliyor.',
    help: 'Sorularınız veya düzeltme talepleriniz için bu e-postayı yanıtlayabilirsiniz.',
  },
  fr: {
    subject: 'Confirmation de commande', hello: 'Bonjour', thanks: 'Merci pour votre confiance.',
    titles: ['Nous avons reçu votre commande', 'Votre commande est en fabrication', 'Votre commande est prête', 'Votre commande a été livrée'],
    steps: ['Reçue', 'En fabrication', 'Prête', 'Livrée'], current: 'Étape actuelle',
    preview: 'Aperçu', sample: 'Ce message présente uniquement une commande fictive.',
    order: 'Numéro de commande', item: 'Article', quantity: 'Quantité', partial: 'Ce résumé présente une partie de votre commande.',
    help: 'Pour toute question ou correction, vous pouvez répondre à cet e-mail.',
  },
  ru: {
    subject: 'Подтверждение заказа', hello: 'Здравствуйте', thanks: 'Спасибо, что выбрали нас.',
    titles: ['Мы получили ваш заказ', 'Ваш заказ в производстве', 'Ваш заказ готов', 'Ваш заказ доставлен'],
    steps: ['Получен', 'В производстве', 'Готов', 'Доставлен'], current: 'Текущий этап',
    preview: 'Пример', sample: 'В письме показан только пример вымышленного заказа.',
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

// The four positions describe the workflow, never an inferred history of completed events.
function timeline(copy, index, dir) {
  const markers = copy.steps.map((_, i) => {
    const active = i === index;
    const colors = active ? 'background-color:#155e56;color:#ffffff;font-weight:bold' : 'background-color:#f6f3ed;color:#405f5d';
    return `<td align="center" style="padding:0 2px"><span style="display:inline-block;border-radius:14px;width:42px;line-height:42px;border:3px solid #fff;font-size:20px;${colors}">${symbols[i]}</span></td>`;
  });
  const captions = copy.steps.map((step, i) => `<td align="center" valign="top" style="padding:6px 2px 0">${i === index ? `<strong style="color:#155e56">${step}</strong>` : step}</td>`);
  return `<p style="margin:22px 0 12px;color:#516969;font-size:14px">${copy.current} &nbsp; <strong style="color:#155e56" aria-current="step">${copy.steps[index]}</strong> &nbsp; <bdi dir="ltr">${index + 1} / ${stages.length}</bdi></p>
<table role="presentation" aria-hidden="true" dir="${dir}" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout:fixed;color:#516969;font-size:14px;line-height:20px">
<tr style="background:linear-gradient(#ebe5da,#ebe5da) center/75% 2px no-repeat">${markers.join('')}</tr><tr class="captions">${captions.join('')}</tr></table>`;
}

export function orderMessage({company, customer, number, items, language, stage = 'pending', includeItems = true, preview = false} = {}) {
  const index = stages.indexOf(stage);
  if (index < 0) throw new RangeError('INVALID_ORDER_STAGE');
  const locale = typeof language === 'string' ? language.trim().toLowerCase().split(/[-_]/, 1)[0] : '';
  const lang = Object.hasOwn(languages, locale) ? locale : 'ar';
  const copy = languages[lang];
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const align = lang === 'ar' ? 'right' : 'left';
  const shop = label(company, 90);
  const name = label(customer, 72);
  const ref = label(Number.isSafeInteger(number) ? String(number) : number, 80, false);
  const title = copy.titles[index];
  const sample = preview === true ? `[${copy.preview}]` : '';
  const subject = (sample ? sample + ' ' : '') + (index === 0 ? copy.subject : title) + (ref ? ' · ' + ref : '');
  const greeting = copy.hello + (name ? (lang === 'ru' ? ', ' : ' ') + name : '') + '!';
  const source = includeItems === true && Array.isArray(items) ? items : [];
  const rows = source.slice(0, 40).map(item => ({
    name: label(item?.name, 120), quantity: amount(item?.quantity),
  })).filter(row => row.name);
  const partial = source.length > rows.length && rows.length > 0;
  const text = [
    ...(sample ? [sample + ' ' + copy.sample, ''] : []),
    shop || 'WOW Furniture', '', greeting, title, copy.thanks,
    '', `${copy.current} · ${index + 1} / ${stages.length} · ${copy.steps[index]}`,
    ...(ref ? ['', copy.order + ' · ' + ref] : []),
    ...(rows.length ? ['', copy.item + ' · ' + copy.quantity, ...rows.map(row => row.name + ' · ' + (row.quantity || '—'))] : []),
    ...(partial ? [copy.partial] : []), '', copy.help,
  ].join('\n');

  const cell = 'padding:12px 14px;border-bottom:1px solid #eee9e1;overflow-wrap:anywhere;word-break:break-word';
  const products = rows.length ? `
<table dir="${dir}" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px;table-layout:fixed;border-collapse:separate;color:#1e3035;font-size:16px;line-height:24px">
<thead><tr bgcolor="#f6f3ed" style="color:#155e56;font-size:14px">
<th scope="col" align="${align}" style="${cell};border-start-start-radius:10px">${copy.item}</th>
<th scope="col" align="center" width="70" style="${cell};border-start-end-radius:10px">${copy.quantity}</th>
</tr></thead>
<tbody>${rows.map(row => `<tr><td align="${align}" style="${cell}"><span dir="auto">${escape(row.name)}</span></td><td align="center" dir="ltr" style="${cell};font-weight:bold;color:#155e56">${row.quantity || '—'}</td></tr>`).join('\n')}</tbody>
</table>${partial ? `<p style="margin:12px 0 0;color:#516969;font-size:14px">${copy.partial}</p>` : ''}` : '';
  const html = `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(subject)}</title>
<style>@media only screen and (max-width:600px){.outer{padding:14px 8px!important}.inset{padding-left:18px!important;padding-right:18px!important}}
@media only screen and (max-width:490px){.captions td{font-size:12px!important;line-height:17px!important;overflow-wrap:anywhere}}</style></head>
<body style="margin:0;padding:0;background-color:#f6f3ed;color:#1e3035;font-family:Tahoma,Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f6f3ed"><tr><td class="outer" align="center" style="padding:32px 12px">
${sample ? `<p dir="${dir}" style="margin:0 auto 12px;color:#405957;font-size:13px;line-height:21px"><strong>${sample}</strong> ${copy.sample}</p>` : ''}
<!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" dir="${dir}" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width:600px;table-layout:fixed;border-radius:18px;box-shadow:0 8px 34px #122b3110;overflow-wrap:anywhere;word-break:break-word">
<tr><td align="center" bgcolor="#fff4e6" style="border-radius:16px 16px 0 0;color:#1e3035">
<img src="cid:wow-furniture" width="600" alt="${escape(shop || 'WOW Furniture')}" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:16px 16px 0 0;color:#1e3035;font:600 24px/62px Georgia,serif">
</td></tr>
<tr><td class="inset" align="${align}" dir="${dir}" style="padding:24px 30px;font-size:16px;line-height:26px;color:#1e3035">
<p style="margin:0;color:#155e56;font-weight:bold">${escape(greeting)}</p>
<h1 style="margin:5px 0 6px;font-size:30px;line-height:42px">${title}</h1>
<p style="margin:0;color:#516969">${copy.thanks}</p>
${ref ? `<p style="margin:15px 0 0;padding-bottom:15px;border-bottom:1px solid #ebe5da;color:#516969">${copy.order} &nbsp; <strong dir="ltr" style="display:inline-block;max-width:100%;color:#1e3035;font-size:17px;letter-spacing:.7px;overflow-wrap:anywhere;word-break:break-word"><bdi dir="ltr">${escape(ref)}</bdi></strong></p>` : ''}
${timeline(copy, index, dir)}
${products}
</td></tr>
<tr><td class="inset" align="${align}" dir="${dir}" bgcolor="#fbf9f5" style="padding:18px 30px;border-radius:0 0 16px 16px;color:#516969;font-size:14px;line-height:22px"><table width="100%" role="presentation" dir="${dir}" cellspacing="0" cellpadding="0"><tr>
<td width="58" valign="middle" align="${align}"><img src="cid:wow-signature" alt="" width="46" height="46" style="display:block;border:0;border-radius:50%"></td>
<td valign="middle" align="${align}" style="font-size:14px;line-height:21px;color:#405957"><strong dir="ltr" style="font:700 12px/20px Arial,sans-serif;color:#155e56;letter-spacing:1.6px">WOW FURNITURE</strong><br>${copy.help}</td>
</tr></table></td></tr>
</table><!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>`;
  return {subject, html, text};
}
