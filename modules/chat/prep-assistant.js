/* Local preparation guide. Never reads customer, price or account fields. */
(function (root) {
  'use strict';
  const labels = {
    ar: [
      'مساعد التجهيز',
      'اكتمل التجهيز',
      'قيد التجهيز',
      'لم يبدأ',
      'الأقرب للاكتمال',
      'أكبر كمية متبقية',
      'متبقٍّ',
      'عرض البند',
    ],
    en: [
      'Prep assistant',
      'All items ready',
      'In progress',
      'Not started',
      'Closest to completion',
      'Most units left',
      'Left',
      'Show item',
    ],
    tr: [
      'Hazırlık asistanı',
      'Tüm ürünler hazır',
      'Devam eden',
      'Başlanmadı',
      'Bitmeye en yakın',
      'En çok kalan',
      'Kalan',
      'Ürünü göster',
    ],
    fr: [
      'Aide à la préparation',
      'Tout est prêt',
      'En cours',
      'À commencer',
      'Le plus près du but',
      'Plus grand nombre restant',
      'Reste',
      'Voir la ligne',
    ],
    ru: [
      'Помощник по сборке',
      'Всё готово',
      'В работе',
      'Не начато',
      'Ближе всего к завершению',
      'Самый большой остаток',
      'Осталось',
      'Показать позицию',
    ],
  };
  /** @param {Array<{key:string, name:string, qty:number, ready:number}>} lines */
  function summarize(lines) {
    let partial = 0,
      waiting = 0,
      finish = null,
      largest = null;
    for (const { key, name, qty, ready } of lines) {
      if (!Number.isSafeInteger(qty) || !Number.isSafeInteger(ready) || ready < 0 || ready > qty || !key)
        return null;
      if (qty === ready) continue;
      const item = { key, name, left: qty - ready };
      if (ready) {
        partial++;
        if (!finish || item.left < finish.left) finish = item;
      } else waiting++;
      if (!largest || item.left > largest.left) largest = item;
    }
    if (finish === largest) largest = null;
    return { partial, waiting, finish, largest };
  }
  function mount({ host, order, lang, reveal }) {
    if (order?.review || !order?.lines?.length) return;
    const stats = summarize(order.lines);
    if (!stats) return;
    const words = Object.hasOwn(labels, lang) ? labels[lang] : labels.en;
    const number = new Intl.NumberFormat(words === labels.en ? 'en' : lang,{numberingSystem:'latn'}).format;
    const make = (tag, text) => {
      const node = host.ownerDocument.createElement(tag);
      if (text != null) node.textContent = text;
      return node;
    };
    const { partial, waiting, finish, largest } = stats;
    if (!partial && !waiting) {
      const done = make('p', words[1]);
      done.className = 'pf-guide-ready';
      host.append(done);
      return;
    }
    const panel = make('details'),
      summary = make('summary');
    panel.className = 'pf-guide';
    summary.append(
      make('strong', words[0]),
      make('span', words[2] + ' ' + number(partial) + ' · ' + words[3] + ' ' + number(waiting)),
    );
    panel.append(summary);
    for (const [item, caption] of [
      [finish, words[4]],
      [largest, words[5]],
    ]) {
      if (!item) continue;
      const row = make('div'),
        text = make('div');
      text.append(
        make('small', caption),
        make('bdi', item.name),
        make('strong', words[6] + ' ' + number(item.left)),
      );
      row.append(text);
      if (typeof reveal === 'function') {
        const action = make('button', words[7]);
        action.type = 'button';
        action.setAttribute('aria-label', words[7] + ' · ' + item.name);
        action.addEventListener('click', () => {
          if (panel.isConnected) reveal(item.key);
        });
        row.append(action);
      }
      panel.append(row);
    }
    host.append(panel);
  }
  const guide = Object.freeze({ mount, summarize });
  if (typeof module === 'object' && module.exports) module.exports = guide;
  else root.WFChatPrepAssistant = guide;
})(globalThis);
