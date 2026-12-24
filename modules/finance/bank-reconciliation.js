(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WFBankReconciliation = api;
})(typeof window === 'object' ? window : globalThis, function () {
  'use strict';

  const MAX_FILE = 1024 * 1024;
  const MAX_ROWS = 2000;
  const PAGE_SIZE = 100;
  const MAX_PAGES = 60;
  const VISIBLE_ROWS = 50;
  const DAY = 86400000;
  const MAX_LEDGER_DISTANCE = 3;
  const headers = {
    date: ['date', 'day', 'transactiondate', 'bookingdate', 'تاريخ', 'التاريخ', 'تاريخالحركة', 'tarih', 'дата'],
    amount: ['amount', 'signedamount', 'montant', 'tutar', 'сумма', 'المبلغ', 'مبلغ'],
    currency: ['currency', 'currencycode', 'devise', 'doviz', 'валюта', 'العملة', 'عملة'],
    reference: ['reference', 'referenceid', 'ref', 'referans', 'номер', 'المرجع', 'مرجع'],
    description: ['description', 'memo', 'note', 'aciklama', 'описание', 'الوصف', 'وصف', 'البيان']
  };

  const text = {
    title: ['Bank reconciliation', 'تسوية كشف البنك', 'Banka mutabakatı', 'Rapprochement bancaire', 'Сверка банковской выписки'],
    format: ['Use UTF‑8 CSV with Date, Amount and Currency. Reference and Description are optional. Use a minus sign for withdrawals.',
      'استخدم CSV بترميز UTF‑8 وأعمدة التاريخ والمبلغ والعملة. المرجع والوصف اختياريان. اكتب مبلغ السحب بإشارة سالبة.',
      'UTF‑8 CSV dosyasında tarih, tutar ve para birimi kullanın. Referans ve açıklama isteğe bağlıdır. Para çıkışları eksi olmalıdır.',
      'Utilisez un CSV UTF‑8 avec Date, Montant et Devise. Référence et Description sont facultatives. Inscrivez les débits en négatif.',
      'Используйте CSV UTF‑8 с датой, суммой и валютой. Номер и описание необязательны. Списания указывайте со знаком минус.'],
    private: ['Review only. The file stays on this device. No ledger entries or invoices are changed.',
      'هذه مراجعة فقط. يبقى الملف على هذا الجهاز ولا تتغيّر القيود أو الفواتير.',
      'Yalnızca inceleme. Dosya bu cihazda kalır. Kayıtlar ve faturalar değişmez.',
      'Vérification seule. Le fichier reste sur cet appareil. Les écritures et les factures ne changent pas.',
      'Только сверка. Файл остаётся на устройстве. Проводки и счета не изменяются.'],
    account: ['Bank account', 'الحساب البنكي', 'Banka hesabı', 'Compte bancaire', 'Банковский счёт'],
    choose: ['Choose an account', 'اختر الحساب', 'Hesap seçin', 'Sélectionnez un compte', 'Выберите счёт'],
    noAccount: ['Add a bank account in Cashboxes first.', 'أضف حساباً بنكياً من الصناديق أولاً.', 'Önce kasalar bölümünden banka hesabı ekleyin.', 'Ajoutez d’abord un compte bancaire dans les caisses.', 'Сначала добавьте банковский счёт в разделе касс.'],
    file: ['Statement file', 'ملف كشف البنك', 'Ekstre dosyası', 'Fichier de relevé', 'Файл выписки'],
    date: ['Date format', 'صيغة التاريخ', 'Tarih biçimi', 'Format de date', 'Формат даты'],
    decimal: ['Decimal separator', 'الفاصل العشري', 'Ondalık ayırıcı', 'Séparateur décimal', 'Десятичный разделитель'],
    review: ['Review statement', 'راجع الكشف', 'Ekstreyi incele', 'Vérifier le relevé', 'Проверить выписку'],
    waiting: ['Loading finance data…', 'جارٍ تحميل البيانات المالية…', 'Finans verileri yükleniyor…', 'Chargement des données financières…', 'Загрузка финансовых данных…'],
    chooseBoth: ['Choose a bank account and a CSV file.', 'اختر حساباً بنكياً وملف CSV.', 'Banka hesabı ve CSV dosyası seçin.', 'Sélectionnez un compte bancaire et un CSV.', 'Выберите банковский счёт и файл CSV.'],
    denied: ['Finance access changed. Reopen the review under the current account.', 'تغيّرت صلاحية المالية. أعد فتح المراجعة من الحساب الحالي.', 'Finans erişimi değişti. İncelemeyi geçerli hesapla yeniden açın.', 'L’accès a changé. Rouvrez la vérification avec le compte actuel.', 'Права изменились. Откройте сверку от текущего аккаунта.'],
    error: ['Finance data is unavailable. Check your connection and try again.', 'البيانات المالية غير متاحة. تحقّق من الاتصال وحاول مجدداً.', 'Finans verileri alınamadı. Bağlantıyı kontrol edip tekrar deneyin.', 'Données indisponibles. Vérifiez la connexion et réessayez.', 'Данные недоступны. Проверьте подключение и повторите.'],
    fileError: ['Use a valid UTF‑8 CSV of up to 1 MB and 2,000 rows.', 'استخدم ملف CSV صالحاً بترميز UTF‑8 بحجم 1 ميغابايت وحتى 2000 حركة.', 'En fazla 1 MB ve 2.000 satırlık geçerli UTF‑8 CSV kullanın.', 'Utilisez un CSV UTF‑8 valide de 1 Mo et 2 000 lignes au maximum.', 'Используйте CSV UTF‑8 до 1 МБ и 2 000 строк.'],
    missingColumns: ['The CSV needs date, amount and currency columns.', 'يجب أن يتضمن CSV التاريخ والمبلغ والعملة.', 'CSV tarih, tutar ve para birimi sütunlarını içermelidir.', 'Le CSV doit contenir date, montant et devise.', 'В CSV требуются дата, сумма и валюта.'],
    badRow: ['Review date, amount, currency and column count on row', 'راجع التاريخ والمبلغ والعملة وعدد الأعمدة في صف', 'Satırdaki tarih, tutar, para birimi ve sütun sayısını kontrol edin:', 'Vérifiez la date, le montant, la devise et les colonnes à la ligne', 'Проверьте дату, сумму, валюту и число полей в строке'],
    empty: ['No data rows found.', 'لا يحتوي الملف على حركات.', 'Veri satırı bulunamadı.', 'Aucune ligne de données.', 'Строки выписки отсутствуют.'],
    range: ['Review one period of up to 12 months at a time.', 'راجع فترة واحدة لا تتجاوز 12 شهراً في المرة.', 'Bir defada en fazla 12 aylık dönemi inceleyin.', 'Vérifiez une période de 12 mois au maximum à la fois.', 'Проверяйте не более 12 месяцев за раз.'],
    cache: ['Some results come from this device or a limited search. Verify them in the ledger.', 'بعض النتائج من نسخة الجهاز أو من بحث محدود. تحقّق منها في سجل الحركات.', 'Bazı sonuçlar cihazdan veya sınırlı aramadan geldi. Defterde doğrulayın.', 'Certains résultats proviennent de l’appareil ou d’une recherche limitée. Vérifiez-les dans le grand livre.', 'Часть результатов получена с устройства или из ограниченного поиска. Проверьте их в журнале.'],
    mismatch: ['Different currency', 'عملة مختلفة', 'Farklı para birimi', 'Devise différente', 'Другая валюта'],
    duplicate: ['Possible duplicate', 'مكرر محتمل', 'Olası tekrar', 'Doublon possible', 'Возможный дубль'],
    likely: ['Ledger suggestion', 'حركة مرشّحة', 'Defter önerisi', 'Écriture suggérée', 'Возможная проводка'],
    invoice: ['Invoice suggestion', 'فاتورة مرشّحة', 'Fatura önerisi', 'Facture suggérée', 'Возможный счёт'],
    ambiguous: ['Multiple matches', 'أكثر من تطابق', 'Birden fazla eşleşme', 'Plusieurs correspondances', 'Несколько совпадений'],
    unmatched: ['Unmatched', 'غير مطابق', 'Eşleşmedi', 'Sans correspondance', 'Нет совпадения'],
    candidate: ['Suggested records', 'السجلات المرشّحة', 'Önerilen kayıtlar', 'Documents suggérés', 'Предполагаемые записи'],
    next: ['Show more rows', 'اعرض المزيد من الحركات', 'Daha fazla satır göster', 'Afficher plus de lignes', 'Показать ещё строки']
  };

  function label(lang, key) {
    return text[key][Math.max(0, ['en', 'ar', 'tr', 'fr', 'ru'].indexOf(lang))];
  }

  function invalid(code, row) {
    return Object.assign(new Error(code), { code, row });
  }

  function latinDigits(value) {
    return String(value ?? '').replace(/[٠-٩۰-۹]/g, letter =>
      String(letter.charCodeAt(0) - (letter <= '٩' ? 0x660 : 0x6f0)));
  }

  function days(value, format = 'iso') {
    const input = latinDigits(value).trim();
    let match;
    if (/^\d{4}-\d{2}-\d{2}$/.test(input)) match = input.split('-');
    else if (format === 'dmy') {
      const parts = /^(\d{1,2})([./-])(\d{1,2})\2(\d{4})$/.exec(input);
      if (!parts) return null;
      match = [parts[4], parts[3].padStart(2, '0'), parts[1].padStart(2, '0')];
    } else return null;
    if (Number(match[0]) < 1900 || Number(match[0]) > 2199) return null;
    const date = match.join('-');
    const millis = Date.parse(date + 'T00:00:00Z');
    if (!Number.isFinite(millis) || new Date(millis).toISOString().slice(0, 10) !== date) return null;
    return { date, day: millis / DAY };
  }

  function amountMinor(value, decimal = '.') {
    const input = latinDigits(value).trim().replace(/^−/, '-').replaceAll('٫', decimal);
    const parts = (decimal === ',' ? /^([+-]?)(\d{1,12})(?:,(\d{1,2}))?$/ : /^([+-]?)(\d{1,12})(?:\.(\d{1,2}))?$/).exec(input);
    if (!parts) return null;
    const minor = Number(parts[2]) * 100 + Number((parts[3] || '').padEnd(2, '0'));
    return parts[1] === '-' ? -minor : minor;
  }

  function currency(value) {
    const code = String(value ?? '').trim().toUpperCase();
    return /^[A-Z]{3}$/.test(code) ? code : null;
  }

  function headerKey(value) {
    return value.trim().toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[\s_-]/g, '');
  }

  function csvRows(input, delimiter) {
    const records = [];
    let line = 1, recordLine = 1, fields = [], field = '', state = 'start';

    function pushField() {
      fields.push(field);
      if (fields.length > 80) throw invalid('fileError');
      field = '';
      state = 'start';
    }

    function pushRecord() {
      pushField();
      if (fields.some(value => value.trim())) records.push({ line: recordLine, fields });
      if (records.length > MAX_ROWS + 1) throw invalid('fileError');
      fields = [];
    }

    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      const newline = ch === '\n' || ch === '\r';
      if (state === 'quoted') {
        if (ch === '"') {
          if (input[i + 1] === '"') { field += '"'; i++; }
          else state = 'closed';
        } else {
          field += newline ? '\n' : ch;
          if (newline) {
            if (ch === '\r' && input[i + 1] === '\n') i++;
            line++;
          }
        }
      } else if (newline) {
        if (ch === '\r' && input[i + 1] === '\n') i++;
        pushRecord();
        recordLine = ++line;
      } else if (ch === delimiter) {
        pushField();
      } else if (ch === '"' && state === 'start') {
        state = 'quoted';
      } else {
        if (ch === '"' || state === 'closed') throw invalid('badRow', line);
        field += ch;
        state = 'plain';
      }
      if (field.length > 16384) throw invalid('fileError');
    }
    if (state === 'quoted') throw invalid('badRow', recordLine);
    if (field || fields.length || state === 'closed') pushRecord();
    return records;
  }

  function csvHeader(input) {
    if (!input.trim()) throw invalid('empty');
    // The header contains labels only. Try the accepted delimiters, then use
    // the selected delimiter for the entire CSV, including quoted fields.
    const line = input.trimStart().split(/\r\n|\n|\r/, 1)[0];
    for (const delimiter of [',', ';', '\t']) {
      let fields;
      try { fields = csvRows(line, delimiter)[0]?.fields; } catch { continue; }
      if (!fields) continue;
      const slots = {};
      for (const [key, names] of Object.entries(headers)) {
        const matches = fields.map((field, i) => names.includes(headerKey(field)) ? i : -1).filter(i => i >= 0);
        slots[key] = matches.length === 1 ? matches[0] : -1;
      }
      if (slots.date >= 0 && slots.amount >= 0 && slots.currency >= 0) return { delimiter, slots, count: fields.length };
    }
    throw invalid('missingColumns');
  }

  function parseStatement(source, { dateFormat = 'iso', decimal = '.' } = {}) {
    if (typeof source !== 'string' || source.length > MAX_FILE || /[\u0000\uFFFD]/.test(source)) throw invalid('fileError');
    const input = source.replace(/^\uFEFF/, '');
    const { delimiter, slots, count } = csvHeader(input);
    const records = csvRows(input, delimiter).slice(1);
    if (!records.length) throw invalid('empty');
    return records.map(({ line, fields }) => {
      const date = days(fields[slots.date], dateFormat);
      const minor = amountMinor(fields[slots.amount], decimal);
      const code = currency(fields[slots.currency]);
      if (fields.length !== count || !date || minor === null || minor === 0 || !code) throw invalid('badRow', line);
      return {
        line, ...date, minor, currency: code,
        reference: (fields[slots.reference] || '').trim().slice(0, 300),
        description: (fields[slots.description] || '').trim().slice(0, 600)
      };
    });
  }

  function normalize(value) {
    return latinDigits(value).normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
  }

  function fingerprint(row) {
    const reference = normalize(row.reference);
    if (reference) return JSON.stringify([row.currency, reference]);
    return JSON.stringify([row.currency, row.date, row.minor, normalize(row.description)]);
  }

  function reconcile({ rows, ledger, invoices, bank, coverage = true }) {
    const totals = new Map();
    const byAmount = new Map();
    const invoicesByDue = new Map(), invoicesByRef = new Map();
    for (const row of rows) {
      const key = fingerprint(row);
      totals.set(key, (totals.get(key) || 0) + 1);
    }
    for (const entry of ledger) {
      const date = days(entry.day);
      const minor = amountMinor(entry.amount);
      if (entry.reversed || entry.box !== bank.id || entry.currency !== bank.currency || !date || minor === null || !entry.id) continue;
      const list = byAmount.get(minor) || [];
      list.push({ record: entry, day: date.day, reference: normalize(entry.reference) });
      byAmount.set(minor, list);
    }
    for (const invoice of invoices) {
      if (invoice.currency !== bank.currency || !['pending', 'overdue'].includes(invoice.status) || !invoice.id) continue;
      const due = amountMinor(invoice.remaining);
      if (!due || due < 0) continue;
      const value = { record: invoice, due };
      const ref = normalize(invoice.reference);
      for (const [index, key] of [[invoicesByDue, due], [invoicesByRef, ref]]) {
        if (!key) continue;
        if (!index.has(key)) index.set(key, []);
        index.get(key).push(value);
      }
    }
    const reserved = new Map();
    const prepared = rows.map(row => {
      if (row.currency !== bank.currency) return { ...row, status: 'mismatch', matches: [] };
      if (totals.get(fingerprint(row)) > 1) return { ...row, status: 'duplicate', matches: [] };
      const ref = normalize(row.reference);
      const amountCandidates = (byAmount.get(row.minor) || []).filter(entry => Math.abs(row.day - entry.day) <= MAX_LEDGER_DISTANCE);
      const refMatches = ref ? amountCandidates.filter(entry => entry.reference === ref) : [];
      // A different explicit reference is not evidence of a match. Rows
      // without references may still have date-and-amount suggestions.
      const matches = (refMatches.length ? refMatches : amountCandidates.filter(entry => !ref || !entry.reference)).map(entry => {
        reserved.set(entry.record.id, (reserved.get(entry.record.id) || 0) + 1);
        return entry.record;
      });
      if (matches.length) return { ...row, status: 'likely', matches: matches.slice(0, 20), matchCount: matches.length };
      if (row.minor > 0) {
        const suggestions = ref
          ? (invoicesByRef.get(ref) || []).filter(item => item.due >= row.minor)
          : invoicesByDue.get(row.minor) || [];
        if (suggestions.length) return { ...row, status: 'invoice', matches: suggestions.slice(0, 20).map(item => item.record), matchCount: suggestions.length };
      }
      return { ...row, status: 'unmatched', matches: [] };
    });
    return prepared.map(row => {
      if (row.matches.length > 1 || (row.status === 'likely' && reserved.get(row.matches[0].id) > 1)) {
        return { ...row, status: 'ambiguous' };
      }
      return { ...row, complete: coverage };
    });
  }

  function accountKey(api) {
    const session = api.getSession?.();
    const account = session?.currentAccount;
    const owner = account?.role ?? session?.role;
    const user = session?.userId || account?.id || session?.id;
    if (owner !== 'owner' || !user || !session?.workspaceId || api.isRevalidating?.() || !api.can('finance.view')) return '';
    if (account?.id && String(account.id) !== String(user)) return '';
    return JSON.stringify([session.workspaceId, user]);
  }

  async function loadPages(api, tab, filter, ensureCurrent) {
    const items = [];
    let cached = false;
    for (let page = 0; page < MAX_PAGES; page++) {
      ensureCurrent();
      const response = await api.request('finance.list', { ...filter, tab, offset: items.length, limit: PAGE_SIZE });
      ensureCurrent();
      if (!Array.isArray(response?.items) || (response.more && !response.items.length)) throw invalid('error');
      cached ||= response._sync?.source === 'device' || response._sync?.stale === true;
      items.push(...response.items);
      if (!response.more) return { items, complete: !cached };
    }
    return { items, complete: false };
  }

  function dateWindow(rows) {
    const days = rows.map(row => row.day);
    const start = Math.min(...days), end = Math.max(...days);
    if (end - start > 366) throw invalid('range');
    return {
      from: new Date((start - MAX_LEDGER_DISTANCE) * DAY).toISOString().slice(0, 10),
      to: new Date((end + MAX_LEDGER_DISTANCE) * DAY).toISOString().slice(0, 10)
    };
  }

  function element(doc, tag, content, cls) {
    const node = doc.createElement(tag);
    if (content !== undefined) node.textContent = String(content);
    if (cls) node.className = cls;
    return node;
  }

  function mount({ dialog, api, lang, active }) {
    const doc = dialog.ownerDocument;
    const t = key => label(lang, key);
    const owner = accountKey(api);
    if (!owner) return;
    const allowed = () => active() && accountKey(api) === owner && dialog.open && dialog.isConnected;
    const ensureCurrent = () => { if (!allowed()) throw invalid('denied'); };

    const main = element(doc, 'section', undefined, 'wf-bank-review');
    const form = element(doc, 'form', undefined, 'wf-bank-form');
    const formFields = element(doc, 'div', undefined, 'wf-bank-fields');
    const feedback = element(doc, 'p', t('waiting'), 'wf-bank-feedback');
    feedback.setAttribute('role', 'status');
    const results = element(doc, 'div', undefined, 'wf-bank-results');
    const controls = [];
    const select = key => {
      const control = element(doc, 'select', undefined, 'fc');
      const wrap = element(doc, 'label', t(key));
      wrap.append(control);
      formFields.append(wrap);
      controls.push(control);
      return control;
    };
    const addOption = (control, value, title) => {
      const option = element(doc, 'option', title);
      option.value = value;
      control.append(option);
    };
    const account = select('account');
    addOption(account, '', t('choose'));
    const format = select('date');
    addOption(format, 'iso', 'YYYY-MM-DD');
    addOption(format, 'dmy', 'DD.MM.YYYY / DD/MM/YYYY');
    const decimal = select('decimal');
    addOption(decimal, '.', '1.23');
    addOption(decimal, ',', '1,23');

    const file = element(doc, 'input', undefined, 'fc');
    file.type = 'file';
    file.accept = '.csv,text/csv';
    const fileLabel = element(doc, 'label', t('file'));
    fileLabel.append(file);
    controls.push(file);
    formFields.append(fileLabel);

    const submit = element(doc, 'button', t('review'), 'btn btn-p');
    submit.type = 'submit';
    controls.push(submit);
    const setBusy = busy => {
      for (const control of controls) control.disabled = busy;
      form.setAttribute('aria-busy', String(busy));
    };

    form.append(formFields, submit);
    main.append(element(doc, 'p', t('format'), 'wf-fin-hint'), element(doc, 'p', t('private'), 'wf-bank-note'), form, feedback, results);
    dialog.classList.add('wf-fin-bank-dialog');
    dialog.append(main);

    const banks = new Map();
    const detach = new AbortController();
    function purge() {
      results.replaceChildren();
      banks.clear();
      file.value = '';
      account.replaceChildren();
      setBusy(true);
      feedback.textContent = t('denied');
      detach.abort();
    }
    function showError(error) {
      if (!active() || !dialog.isConnected) return;
      if (!allowed()) { purge(); return; }
      const code = error?.code;
      feedback.textContent = code === 'badRow' ? t('badRow') + ' ' + error.row : t(Object.hasOwn(text, code) ? code : 'error');
    }
    function render(rows) {
      const counts = new Map();
      for (const row of rows) counts.set(row.status, (counts.get(row.status) || 0) + 1);
      const summary = element(doc, 'ul', undefined, 'wf-bank-summary');
      const list = element(doc, 'ol', undefined, 'wf-bank-rows');
      for (const [status, count] of counts) summary.append(element(doc, 'li', t(status) + ' · ' + count));
      const next = element(doc, 'button', t('next'), 'btn wf-fin-secondary');
      next.type = 'button';
      let index = 0;
      const appendRows = () => {
        if (!allowed()) { purge(); return; }
        for (const row of rows.slice(index, index + VISIBLE_ROWS)) {
          const card = element(doc, 'li', undefined, 'wf-bank-record');
          const head = element(doc, 'div', undefined, 'wf-bank-record-head');
          const value = element(doc, 'bdi', (row.minor / 100).toFixed(2) + ' ' + row.currency, 'wf-bank-amount');
          value.dir = 'ltr';
          const date = element(doc, 'bdi', row.date);
          date.dir = 'ltr';
          head.append(date, value, element(doc, 'strong', t(row.status), 'wf-bank-state'));
          card.append(head);
          const details = [row.reference, row.description].filter(Boolean).join(' · ');
          if (details) card.append(element(doc, 'p', details));
          if (row.matches.length) {
            const details = element(doc, 'details');
            details.append(element(doc, 'summary', t('candidate') + ' · ' + row.matchCount));
            const matches = element(doc, 'ul');
            for (const record of row.matches) {
              const line = [record.reference || record.id, record.day, record.description || record.customer].filter(Boolean).join(' · ');
              matches.append(element(doc, 'li', line));
            }
            details.append(matches);
            card.append(details);
          }
          list.append(card);
        }
        index += VISIBLE_ROWS;
        next.hidden = index >= rows.length;
      };
      results.replaceChildren(summary, list, next);
      next.addEventListener('click', appendRows);
      appendRows();
    }

    const verifyChange = () => { if (dialog.isConnected && !allowed()) purge(); };
    for (const name of ['wf-account-access-change', 'wf-cloud-session-change', 'wf-books-updated']) {
      doc.defaultView.addEventListener(name, verifyChange, { signal: detach.signal });
    }
    dialog.addEventListener('close', () => detach.abort(), { once: true });
    const observer = new MutationObserver(() => { if (!dialog.isConnected) detach.abort(); });
    observer.observe(dialog.parentNode, { childList: true });
    detach.signal.addEventListener('abort', () => observer.disconnect(), { once: true });

    form.addEventListener('input', () => {
      results.replaceChildren();
      feedback.textContent = '';
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!allowed()) { purge(); return; }
      const bank = banks.get(account.value);
      const statement = file.files[0];
      results.replaceChildren();
      if (!bank || !statement) { feedback.textContent = t('chooseBoth'); return; }
      if (statement.size > MAX_FILE) { feedback.textContent = t('fileError'); return; }
      const options = { dateFormat: format.value, decimal: decimal.value };
      setBusy(true);
      feedback.textContent = t('waiting');
      try {
        const buffer = await statement.arrayBuffer();
        ensureCurrent();
        let content;
        try { content = new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
        catch { throw invalid('fileError'); }
        const rows = parseStatement(content, options);
        const financeRows = rows.filter(row => row.currency === bank.currency);
        let ledger = { items: [], complete: true }, invoices = { items: [], complete: true };
        if (financeRows.length) {
          ledger = await loadPages(api, 'ledger', { box: bank.id, currency: bank.currency, ...dateWindow(financeRows) }, ensureCurrent);
          if (bank.currency === 'USD' && financeRows.some(row => row.minor > 0) && api.can('invoices.view') && api.can('payments.view')) {
            invoices = await loadPages(api, 'invoices', {}, ensureCurrent);
          }
        }
        ensureCurrent();
        const coverage = ledger.complete && invoices.complete;
        feedback.textContent = coverage ? '' : t('cache');
        render(reconcile({ rows, ledger: ledger.items, invoices: invoices.items, bank, coverage }));
      } catch (error) { showError(error); }
      finally { if (allowed()) setBusy(false); }
    });

    setBusy(true);
    loadPages(api, 'boxes', {}, ensureCurrent).then(({ items, complete }) => {
      ensureCurrent();
      for (const bank of items) {
        if (!bank.id || bank.accountKind !== 'bank' || bank.active === false || !currency(bank.currency)) continue;
        const key = String(bank.id);
        banks.set(key, bank);
        const name = bank.labels?.[lang] || bank.name || key;
        addOption(account, key, name + ' · ' + bank.currency);
      }
      feedback.textContent = banks.size ? complete ? '' : t('cache') : t('noAccount');
      if (banks.size) {
        setBusy(false);
        if (banks.size === 1) account.value = banks.keys().next().value;
      }
    }).catch(showError);
  }

  return Object.freeze({ label, accountKey, parseStatement, reconcile, dateWindow, mount });
});
