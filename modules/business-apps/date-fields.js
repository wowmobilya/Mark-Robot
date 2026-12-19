// Use the same civil date as the statements. Previews never write to the ledger.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const ids = ['pmNewDate', 'invRegDate', 'invLoadDate', 'invDeliveryDate', 'invPaymentDueDate'];
  const fields = new Map();
  let language, full, relative, timer;
  function add(input) {
    const holder = document.createElement('div');
    holder.className = 'wf-date-context';
    const time = document.createElement('time');
    time.id = input.id + 'Preview';
    time.setAttribute('aria-live','polite');
    holder.append(time);
    const label = input.previousElementSibling;
    if (label?.tagName === 'LABEL') label.htmlFor = input.id;
    input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), time.id].filter(Boolean).join(' '));
    const quick = [];
    if (input.id === 'pmNewDate') {
      for (const days of [0, -1]) {
        const choice = document.createElement('button');
        choice.type = 'button';
        choice.setAttribute('aria-controls',input.id);
        choice.addEventListener('click', () => {
          const date = wfAddCalendarDays(WOWStatementCore.today(),days);
          if (input.matches(':disabled') || input.readOnly || date === input.value ||
              (input.min && date < input.min) || (input.max && date > input.max)) return;
          input.value = date;
          input.dispatchEvent(new Event('input',{bubbles:true}));
          input.dispatchEvent(new Event('change',{bubbles:true}));
        });
        quick.push({choice,days});
        holder.append(choice);
      }
    }
    // The invoice schedule module owns the final input in each cell.
    if (input.closest('#mkInvoiceSchedule')) input.before(holder);
    else input.after(holder);
    const field = {input,holder,time,quick};
    fields.set(input.id, field);
    return field;
  }
  function refresh() {
    clearTimeout(timer);
    if (document.hidden || !window.WOWStatementCore) return;
    const today = WOWStatementCore.today();
    const lang = document.documentElement.lang || 'en';
    let active = false;
    for (const id of ids) {
      const input = byId(id);
      if (!input?.closest('.page.active')) continue;
      active = true;
      if (language !== lang) {
        full = new Intl.DateTimeFormat(lang,{weekday:'long',day:'numeric',month:'long',year:'numeric',calendar:'gregory',numberingSystem:'latn',timeZone:'UTC'});
        relative = new Intl.RelativeTimeFormat(lang,{numeric:'auto',numberingSystem:'latn'});
        language = lang;
      }
      const cached = fields.get(id);
      const field = cached?.input === input && cached.holder.isConnected ? cached : add(input);
      const {time,holder,quick} = field;
      const date = wfCalendarDate(input.value);
      const signature = [lang,today,input.value,input.min,input.max,input.disabled,input.readOnly].join('|');
      if (field.signature === signature) continue;
      field.signature = signature;
      holder.hidden = !date && !quick.length;
      time.hidden = !date;
      if (date) {
        time.dateTime = input.value;
        const days = (date - wfCalendarDate(today)) / 86400000;
        time.textContent = full.format(date) + (quick.length && (days === 0 || days === -1) ? '' : ' · ' + relative.format(days,'day'));
        holder.toggleAttribute('data-today',days === 0);
      } else {
        time.textContent = '';
        time.removeAttribute('datetime');
        holder.removeAttribute('data-today');
      }
      for (const {choice,days} of quick) {
        const value = wfAddCalendarDays(today,days);
        choice.textContent = relative.format(days,'day');
        choice.setAttribute('aria-pressed',String(input.value === value));
        choice.disabled = input.matches(':disabled') || input.readOnly || !!((input.min && value < input.min) || (input.max && value > input.max));
      }
    }
    if (active) {
      const now = new Date();
      timer = setTimeout(refresh,new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)-now+100);
    }
  }
  const observer = new MutationObserver(refresh);
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  for (const id of ['page-payment-management','page-create-invoice']) {
    const page = byId(id);
    if (page) observer.observe(page,{attributes:true,attributeFilter:['class']});
  }
  for (const event of ['input','change','focusin']) {
    document.addEventListener(event,e => { if (ids.includes(e.target.id)) refresh(); });
  }
  window.addEventListener('pageshow',refresh);
  document.addEventListener('visibilitychange',refresh);
  window.WFDateFields = {refresh};
  refresh();
})();
