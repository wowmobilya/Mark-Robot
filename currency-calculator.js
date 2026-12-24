/* Compact, keyboard-accessible currency pad. Conversion uses the existing rate source. */
(function () {
  const modal = document.getElementById('currCalcModal');
  const panel = modal.querySelector('.curr-calc-modal');
  const input = document.getElementById('ccInput');
  let returnFocus;
  const heading = document.createElement('div');
  heading.className = 'cc-centered-heading';
  heading.append(modal.querySelector('.curr-calc-icon-wrap'), modal.querySelector('.curr-calc-header-info'));
  modal.querySelector('.curr-calc-header').prepend(heading);
  const route = document.createElement('div');
  route.className = 'cc-currency-route'; route.setAttribute('role', 'img'); route.setAttribute('dir', 'ltr');
  route.innerHTML = '<span class="cc-route-symbol cc-route-from" aria-hidden="true"></span><svg aria-hidden="true" viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h22m-5-5 5 5-5 5M27 17H5m5-5-5 5 5 5"/></svg><span class="cc-route-symbol cc-route-to" aria-hidden="true"></span>';
  heading.append(route);
  const reset = modal.querySelector('.curr-calc-footer .btn-s');
  reset.childNodes.forEach(node => { if (node.nodeType === 3) node.textContent = ''; });
  reset.querySelector('.wf-ui-icon')?.remove();
  const resetIcon = document.createElement('span');
  resetIcon.className = 'cc-action-icon';
  resetIcon.setAttribute('aria-hidden', 'true');
  resetIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 1 3 7M3 5v7h7"/></svg>';
  reset.prepend(resetIcon);
  const result = document.getElementById('ccResult');
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'btn cc-copy-result';
  const copyIcon = document.createElement('span');
  copyIcon.className = 'cc-action-icon';
  copyIcon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>';
  const copyLabel = document.createElement('span');
  copy.append(copyIcon, copyLabel);
  reset.after(copy);
  const copyWords = {
    ar: ['نسخ النتيجة','تم نسخ النتيجة','تعذّر نسخ النتيجة'],
    tr: ['Sonucu kopyala','Sonuç kopyalandı','Sonuç kopyalanamadı'],
    en: ['Copy result','Result copied','Could not copy the result'],
    fr: ['Copier le résultat','Résultat copié','Impossible de copier le résultat'],
    ru: ['Скопировать результат','Результат скопирован','Не удалось скопировать результат']
  };
  copy.addEventListener('click', async () => {
    const words = copyWords[S.lang] || copyWords.en;
    if (copy.disabled) return;
    try {
      await navigator.clipboard.writeText(result.textContent);
      showToast(words[1]);
    } catch (_) {
      showToast(words[2], 'in');
    }
  });
  const swap = document.createElement('button');
  swap.type = 'button'; swap.className = 'cc-swap';
  swap.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v18m-4-4 4 4 4-4M16 21V3m-4 4 4-4 4 4"/></svg>';
  modal.querySelector('.curr-calc-arrow').replaceChildren(swap);
  const symbols = {USD:'$', EUR:'€', TRY:'₺'};
  const pairText = {
    ar:['من عملة','إلى عملة','السعر غير متاح','سعر يدوي','سعر افتراضي','سعر محفوظ','تحقق من المبلغ'],
    tr:['Kaynak para','Hedef para','Kur yok','Manuel kur','Varsayılan kur','Kayıtlı kur','Tutarı kontrol edin'],
    en:['From currency','To currency','Rate unavailable','Manual rate','Default rate','Saved rate','Check amount'],
    fr:['Devise de départ','Devise cible','Taux indisponible','Taux manuel','Taux par défaut','Taux enregistré','Vérifiez le montant'],
    ru:['Из валюты','В валюту','Курс недоступен','Ручной курс','Базовый курс','Сохранённый курс','Проверьте сумму']
  };
  const words = () => pairText[S.lang] || pairText.en;
  function picker(labelId, side) {
    const label = document.getElementById(labelId);
    const select = document.createElement('select');
    select.className = 'cc-picker';
    select.dir = 'ltr';
    select.id = 'cc-' + side;
    for (const code of Object.keys(symbols)) select.add(new Option(symbols[code] + ' ' + code, code));
    label.parentElement.append(select);
    select.addEventListener('change', () => {
      const {from,to} = CC_CONFIGS[_ccCurrentKey];
      const next = select.value;
      if (next === (side === 'from' ? to : from)) changePair(to, from);
      else changePair(side === 'from' ? next : from, side === 'to' ? next : to);
    });
    return select;
  }
  const fromPicker = picker('ccFromLabel','from');
  const toPicker = picker('ccResultLabel','to');
  function changePair(from, to) {
    const key = (from + '-' + to).toLowerCase();
    if (!CC_CONFIGS[key]) return;
    _ccCurrentKey = key;
    renderPair();
  }
  swap.addEventListener('click', () => {
    const {from,to} = CC_CONFIGS[_ccCurrentKey];
    changePair(to, from);
  });
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', 'ccTitle');
  input.type = 'text';
  // The calculator already provides its own pad. Keep hardware input and paste available.
  input.inputMode = 'none';
  input.setAttribute('data-wf-native-keyboard', '');
  input.autocomplete = 'off';
  input.removeAttribute('oninput');
  input.removeAttribute('maxlength');
  input.setAttribute('dir', 'ltr');
  const ratePill = modal.querySelector('.curr-calc-rate-pill');
  ratePill.childNodes.forEach(node => { if (node.nodeType === 3) node.textContent = ''; });
  const stamp = document.createElement('time'); stamp.className = 'cc-rate-stamp'; stamp.setAttribute('dir','auto');
  ratePill.append(stamp);
  function updateStamp() {
    const lang = S.lang || 'ar';
    stamp.removeAttribute('datetime');
    if (!hasRates(CC_CONFIGS[_ccCurrentKey])) { stamp.textContent = ''; return; }
    const rateManual = (_ccCurrentKey.includes('try') && S.settings.manualUsdTry) || (_ccCurrentKey.includes('eur') && S.settings.manualUsdEur);
    const date = new Date(S.rateUpdatedAt || '');
    if (rateManual || !Number.isFinite(date.getTime())) { stamp.textContent = words()[rateManual ? 3 : (S.rateHasSaved || S.rateTime) ? 5 : 4]; return; }
    const locale = {ar:'ar-SY-u-nu-latn',tr:'tr-TR',en:'en-US',fr:'fr-FR',ru:'ru-RU'}[lang] || 'en-US';
    stamp.dateTime = date.toISOString();
    stamp.textContent = S.rateSource?.dateOnly ? new Intl.DateTimeFormat(locale,{numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',timeZone:'UTC'}).format(date) : new Intl.DateTimeFormat(locale,{numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',hour:'numeric',minute:'2-digit',hour12:true}).format(date);
  }
  const pad = document.createElement('div');
  pad.className = 'cc-number-pad';
  pad.setAttribute('dir', 'ltr');
  const keys = ['7','8','9','⌫','4','5','6','C','1','2','3','00','0','.'];
  keys.forEach(key => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = key; button.dataset.key = key;
    if (key === '0') button.className = 'cc-key-zero';
    button.addEventListener('click', () => {
      let start = input.selectionStart ?? input.value.length;
      let end = input.selectionEnd ?? start;
      if (key === 'C') { input.value = ''; start = 0; }
      else if (key === '⌫') {
        if (start === end) start = Math.max(0, start - 1);
        input.value = input.value.slice(0, start) + input.value.slice(end);
      } else {
        const value = input.value.slice(0, start) + key + input.value.slice(end);
        if (!/^\d{0,14}(\.\d{0,6})?$/.test(value)) return;
        input.value = value; start += key.length;
      }
      input.focus({preventScroll:true}); input.setSelectionRange(start, start);
      calcCurrencyModal();
    });
    pad.append(button);
  });
  modal.querySelector('.curr-calc-body').append(pad);
  function normalize(raw) {
    let text = raw.trim().replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) - (c <= '٩' ? 1632 : 1776)));
    // Only strip thousands separators when their grouping is unambiguous.
    if (/^\d{1,3}(?:[٬ \u00a0\u202f]\d{3})+(?:[٫.,]\d*)?$/.test(text)) text = text.replace(/[٬ \u00a0\u202f]/g,'');
    if (/^\d{1,3}(?:,\d{3})+\.\d*$/.test(text)) text = text.replace(/,/g,'');
    if (/^\d{1,3}(?:\.\d{3})+,\d*$/.test(text)) text = text.replace(/\./g,'');
    return text.replace(/[٫,]/g, '.');
  }
  let lastValue = '';
  input.addEventListener('input', () => {
    const value = normalize(input.value);
    if (!/^\d{0,14}(\.\d{0,6})?$/.test(value)) {
      input.value = lastValue;
      input.setAttribute('aria-invalid','true');
      calcCurrencyModal(true);
      showToast(words()[6], 'in');
      return;
    }
    if (input.value !== value) {
      const caret = normalize(input.value.slice(0,input.selectionStart)).length;
      input.value = value;
      input.setSelectionRange(caret, caret);
    }
    calcCurrencyModal();
  });
  window.openCurrCalc = function (key) {
    if (!CC_CONFIGS[key]) return;
    if (!modal.classList.contains('open')) returnFocus = document.activeElement;
    input.value = '';
    input.removeAttribute('aria-invalid');
    const ui = CC_UI_LABELS[S.lang] || CC_UI_LABELS.en;
    for (const [id, text] of Object.entries({ccFromTag:ui.from, ccToTag:ui.to, ccQuickLabel:ui.quick, ccResetLbl:ui.reset, ccCloseLbl:ui.close})) {
      document.getElementById(id).textContent = text;
    }
    _ccCurrentKey = key;
    renderPair();
    openModal('currCalcModal');
    input.focus({preventScroll:true});
  };
  function renderPair() {
    updateStamp();
    copyLabel.textContent = (copyWords[S.lang] || copyWords.en)[0];
    const cfg = CC_CONFIGS[_ccCurrentKey];
    document.getElementById('ccTitle').textContent = cfg.titles[S.lang] || cfg.titles.en;
    document.getElementById('ccSubtitle').textContent = cfg.subtitles[S.lang] || cfg.subtitles.en;
    const icon=document.getElementById('ccIcon');
    if(window.WFBusinessApp==='accounting'){
      icon.replaceChildren(route.querySelector('svg').cloneNode(true));
      icon.setAttribute('aria-hidden','true');
    }else icon.textContent=cfg.icon;
    fromPicker.value = cfg.from;
    toPicker.value = cfg.to;
    fromPicker.setAttribute('aria-label', words()[0]);
    toPicker.setAttribute('aria-label', words()[1]);
    route.querySelector('.cc-route-from').textContent = symbols[cfg.from];
    route.querySelector('.cc-route-to').textContent = symbols[cfg.to];
    route.setAttribute('aria-label', cfg.from + ' → ' + cfg.to);
    route.setAttribute('title', cfg.from + ' → ' + cfg.to);
    const swapLabel = {ar:'تبديل اتجاه التحويل',tr:'Döviz yönünü değiştir',en:'Swap conversion direction',fr:'Inverser la conversion',ru:'Изменить направление обмена'}[S.lang] || 'Swap conversion direction';
    swap.setAttribute('aria-label', swapLabel); swap.title = swapLabel;
    document.getElementById('ccFromLabel').textContent = symbols[cfg.from] + ' ' + cfg.from;
    document.getElementById('ccResultLabel').textContent = symbols[cfg.to] + ' ' + cfg.to;
    const quick = document.getElementById('ccQuickBtns');
    const quickAmounts = cfg.from === 'TRY' ? [200,5000,10000,20000,50000,100000] : [20,50,100,200,1000];
    quick.style.setProperty('--cc-quick-columns', quickAmounts.length);
    quick.replaceChildren(...quickAmounts.map(amount => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'curr-calc-quick-btn';
      button.textContent = cfg.from === 'TRY' && amount >= 1000 ? (amount / 1000) + 'K' : amount.toLocaleString('en-US');
      button.dataset.amount = String(amount);
      button.setAttribute('aria-label', amount + ' ' + cfg.from);
      button.title = amount + ' ' + cfg.from;
      button.addEventListener('click', () => setCCInput(amount));
      return button;
    }));
    const labels = {
      ar: ['حذف رقم', 'مسح المبلغ', 'الفاصلة العشرية', 'إغلاق'],
      tr: ['Rakam sil', 'Tutarı temizle', 'Ondalık ayırıcı', 'Kapat'],
      en: ['Delete digit', 'Clear amount', 'Decimal point', 'Close'],
      fr: ['Effacer un chiffre', 'Effacer le montant', 'Virgule décimale', 'Fermer'],
      ru: ['Удалить цифру', 'Очистить сумму', 'Десятичная точка', 'Закрыть']
    }[S.lang] || ['Delete digit', 'Clear amount', 'Decimal point', 'Close'];
    ['⌫','C','.'].forEach((key,i) => pad.querySelector(`[data-key="${key}"]`).setAttribute('aria-label',labels[i]));
    modal.querySelector('.curr-calc-close').setAttribute('aria-label', labels[3]);
    calcCurrencyModal(input.hasAttribute('aria-invalid'));
  }
  const previousRateUI = window.updateRateUI;
  window.updateRateUI = function () {
    const result = previousRateUI.apply(this, arguments);
    if (modal.classList.contains('open')) {
      calcCurrencyModal(input.hasAttribute('aria-invalid')); updateStamp();
    }
    return result;
  };
  const previousClose = window.closeModal;
  window.closeModal = function (id) {
    previousClose(id);
    if (id === 'currCalcModal' && returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
  };
  const rate = code => code === 'USD' ? 1 : code === 'TRY' ? S.usdTry : S.usdEur;
  const hasRates = cfg => [rate(cfg.from),rate(cfg.to)].every(n => Number.isFinite(n) && n > 0);
  // Keep decimal digits until final rounding, including cross rates and long amounts.
  function fraction(value) {
    const [mantissa, exponent = 0] = String(value).split('e');
    const [integer, decimals = ''] = mantissa.split('.');
    const scale = decimals.length - Number(exponent);
    return [BigInt(integer + decimals) * 10n ** BigInt(Math.max(0,-scale)), 10n ** BigInt(Math.max(0,scale))];
  }
  function converted(value, cfg, digits) {
    const [amount, scale] = fraction(value);
    const [from, fromScale] = fraction(rate(cfg.from));
    const [to, toScale] = fraction(rate(cfg.to));
    const numerator = amount * to * fromScale * 10n ** BigInt(digits);
    const denominator = scale * from * toScale;
    const rounded = String((numerator + denominator / 2n) / denominator).padStart(digits+1,'0');
    return cfg.resultSym + rounded.slice(0,-digits).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + rounded.slice(-digits);
  }
  window.calcCurrencyModal = function (keepError = false) {
    const cfg = CC_CONFIGS[_ccCurrentKey];
    const valid = hasRates(cfg);
    const amount = input.value;
    const present = !keepError && /^\d{0,14}(\.\d{0,6})?$/.test(amount) && /\d/.test(amount);
    if (!keepError) input.removeAttribute('aria-invalid');
    const info = document.getElementById('ccRateInfo');
    const description = valid ? '1 ' + cfg.from + ' = ' + converted('1', cfg, cfg.from === 'TRY' ? 6 : 4) + (window.WFBusinessApp==='accounting'?' '+cfg.to:'') : words()[2];
    if (info.textContent !== description) info.textContent = description;
    result.textContent = valid && present ? converted(amount, cfg, cfg.resultDecimals) : '—';
    result.style.setProperty('--cc-digits', result.textContent.length);
    copy.disabled = result.textContent === '—';
    for (const btn of document.querySelectorAll('#ccQuickBtns button')) {
      const pressed = String(present && Number(amount) === Number(btn.dataset.amount));
      if (btn.getAttribute('aria-pressed') !== pressed) btn.setAttribute('aria-pressed', pressed);
    }
    lastValue = amount;
  };
  modal.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); closeModal('currCalcModal'); }
    if (event.key === 'Tab') {
      const items = [...modal.querySelectorAll('button:enabled,input:enabled,select:enabled')].filter(el => el.getClientRects().length);
      const first = items[0], last = items[items.length-1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
})();
