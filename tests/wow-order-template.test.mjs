import {test} from 'node:test';
import assert from 'node:assert/strict';
import {orderMessage} from '../supabase/functions/mark-subscriptions/order-template.mjs';

function withoutBanner(html) {
  assert.equal(html.match(/<img\b/g)?.length,2);
  assert.match(html,/<img src="cid:wow-signature" alt="" width="46" height="46" style="[^"]*">/);
  html=html.replace(/<img src="cid:wow-signature" alt="" width="46" height="46" style="[^"]*">/,'');
  assert.match(html,/<img src="cid:wow-furniture" width="600" alt="[^"]*" style="[^"]*">/);
  return html.replace(/<img src="cid:wow-furniture" width="600" alt="[^"]*" style="[^"]*">/,'');
}

const order = {
  company: 'WOW Furniture', customer: 'نور', number: '00052-X',
  items: [{name: 'كنبة', quantity: 2}, {name: 'Oak chair', quantity: '3.50'}],
};

test('customer email and plain text preserve reference and quantities in five locales', () => {
  for (const [language, phrase] of [
    ['ar-SY', 'استلمنا طلبك'], ['en_US', 'We received your order'], ['TR', 'Siparişinizi aldık'],
    ['fr', 'Nous avons reçu votre commande'], ['ru', 'Мы получили ваш заказ'],
  ]) {
    const {html, text, subject} = orderMessage({...order, language});
    const lang = language.toLowerCase().slice(0, 2);
    assert.ok(html.includes(`<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">`));
    assert.ok(subject.endsWith(order.number));
    assert.ok(!subject.includes(order.customer));
    for (const field of [phrase, order.company, order.customer, order.number, 'كنبة', 'Oak chair', '3.50']) {
      assert.ok(html.includes(field) && text.includes(field), field);
    }
    assert.equal(html.match(/scope="col"/g).length, 2);
    assert.equal(html.match(/<tbody>(.*?)<\/tbody>/s)[1].match(/<tr>/g).length, 2);
    assert.match(html, /<strong dir="ltr"[^>]*><bdi dir="ltr">00052-X<\/bdi><\/strong>/);
    assert.doesNotMatch(withoutBanner(html), /href=|src=|<script|<img|<a\s|url\(/i);
  }
});

test('each stage has its own heading and subject, with a single current step in both formats', () => {
  const stages = ['pending', 'manufacturing', 'ready', 'delivered'];
  for (const [language, labels] of Object.entries({
    ar: ['استلام الطلب', 'التصنيع', 'جاهز', 'تم التسليم'],
    en: ['Received', 'In production', 'Ready', 'Delivered'],
    tr: ['Alındı', 'Üretimde', 'Hazır', 'Teslim edildi'],
    fr: ['Reçue', 'En fabrication', 'Prête', 'Livrée'],
    ru: ['Получен', 'В производстве', 'Готов', 'Доставлен'],
  })) {
    const headings = new Set(), subjects = new Set();
    for (const [index, stage] of stages.entries()) {
      const {html, text, subject} = orderMessage({...order, stage, language});
      const heading = html.match(/<h1[^>]*>([^<]+)<\/h1>/)[1];
      assert.ok(text.includes(heading));
      assert.ok(subject.endsWith(' · ' + order.number));
      if (index) assert.ok(subject.startsWith(heading));
      assert.equal(html.match(/aria-current="step"/g).length, 1);
      for(const symbol of ['📥','🛠️','✨','📦'])assert.ok(html.includes(symbol));
      assert.ok(html.includes(`aria-current="step">${labels[index]}</strong>`));
      assert.ok(text.includes(`${index + 1} / 4 · ${labels[index]}`));
      for (const [i, other] of labels.entries()) {
        assert.ok(html.includes('>' + other + '<'));
        if (i !== index) assert.ok(!text.includes(' · ' + other + '\n'));
      }
      headings.add(heading);
      subjects.add(subject);
    }
    assert.equal(headings.size, 4);
    assert.equal(subjects.size, 4);
  }
  assert.deepEqual(orderMessage(order), orderMessage({...order, stage: 'pending'}));
  for (const stage of ['draft', 'cancelled', '', null, ['ready'], '__proto__']) {
    assert.throws(() => orderMessage({...order, stage}), /INVALID_ORDER_STAGE/);
  }
});

test('sample notifications identify themselves before the status in subject, HTML and text', () => {
  for (const [language, prefix] of Object.entries({ar: '[معاينة]', en: '[Preview]', tr: '[Ön izleme]', fr: '[Aperçu]', ru: '[Пример]'})) {
    const options = {...order, language, stage: 'manufacturing'};
    const message = orderMessage(options);
    const preview = orderMessage({...options, preview: true});
    assert.equal(preview.subject, prefix + ' ' + message.subject);
    assert.ok(preview.text.startsWith(prefix + ' '));
    const sample = preview.text.split('\n')[0].slice(prefix.length + 1);
    assert.ok(sample.length > 10);
    assert.ok(preview.html.includes(`<strong>${prefix}</strong> ${sample}`));
    assert.ok(preview.html.indexOf(sample) < preview.html.indexOf('<h1'));
    assert.ok(!JSON.stringify(message).includes(prefix) && !JSON.stringify(message).includes(sample));
  }
});

test('only the enabled details mode can include product data, even for sample messages', () => {
  for (const includeItems of [false, null, 0, 'true', 'false']) {
    for (const preview of [true, false]) {
      const options = {...order, includeItems, preview, stage: 'ready'};
      assert.deepEqual(orderMessage(options), orderMessage({...options, items: []}));
      assert.doesNotMatch(JSON.stringify(orderMessage(options)), /<thead>|كنبة|Oak chair|3\.50|الكمية/);
    }
  }
});

test('empty and unknown locales fall back to Arabic and never invent details', () => {
  for (const language of [undefined, null, 'de', 'constructor', '__proto__', {}, ['en']]) {
    const {subject, text, html} = orderMessage({language});
    assert.equal(subject, 'تأكيد استلام طلبك');
    assert.match(text, /استلمنا طلبك/);
    assert.match(html, /lang="ar" dir="rtl"/);
    assert.doesNotMatch(html + text, /<tbody>|undefined|null|رقم الطلب|\[object Object\]/);
  }
  assert.match(orderMessage({number: 0}).subject, / · 0$/);
});

test('escapes all customer data and keeps mail headers single-line', () => {
  const {html, text, subject} = orderMessage({
    company: 'A & B', customer: 'نور <نور>', number: 'S-1\r\nBcc:\u0000\u2028\u202e<X>',
    items: [{name: 'Oak "5" & \'6\' <img>', quantity: '</td><script>'}],
  });
  assert.doesNotMatch(subject, /[\p{Cc}\p{Bidi_Control}\u2028\u2029]/u);
  assert.doesNotMatch(withoutBanner(html), /<img|<script|<X>|<نور>/);
  assert.match(html, /A &amp; B/);
  assert.match(html, /نور &lt;نور&gt;/);
  assert.match(html, /Oak &quot;5&quot; &amp; &#39;6&#39; &lt;img&gt;/);
  assert.match(text, /Oak "5" & '6' <img> · —/);
});

test('ignores internal amounts, notes, contact details and link-like labels', () => {
  const raw = {
    ...order, phone: 'private-phone', price: 'private-price', destination: 'private@example.com',
    customer: 'user@example.com', company: 'shop.example.com', number: 'https://example.com',
    items: [{name: 'صوفا', quantity: '٢٫٥', cost: 'private-cost', notes: 'private-notes'},
      {name: 'www.example.com', quantity: 1}, {name: 'mailto:user@example.com', quantity: 1}],
  };
  const message = orderMessage(raw);
  assert.deepEqual(message, orderMessage(raw));
  assert.deepEqual(Object.keys(message).sort(), ['html', 'subject', 'text']);
  assert.doesNotMatch(JSON.stringify(message), /private|example\.com|https:|mailto:/);
  assert.match(message.text, /صوفا · ٢٫٥/);
  assert.match(message.html, /بعض بنود الطلب فقط/);
});

test('large orders are visibly summarized and malformed quantities are never rounded or guessed', () => {
  const oversized = orderMessage({
    language: 'en', number: '1'.repeat(81), customer: '🔹'.repeat(96),
    items: Array.from({length: 200}, (_, i) => ({name: 'row-' + i + ' ' + '"'.repeat(300), quantity: Infinity})),
  });
  assert.equal(oversized.subject, 'Order confirmation');
  for (const body of [oversized.html, oversized.text]) {
    assert.match(body, /row-39 /);
    assert.doesNotMatch(body, /row-40 |Infinity|\p{Cs}/u);
    assert.match(body, /only part of your order/);
  }
  assert.ok(Buffer.byteLength(oversized.html) < 64000);
  assert.equal(orderMessage({items: [null, {name: {}, quantity: 3}]}).text, orderMessage().text);
});
