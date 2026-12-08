/* Native select elements remain the source of truth, including form values. */
(() => {
  'use strict';
  const root = window;
  const instances = new WeakMap();
  const defaults = {label:'Country',searchLabel:'Search countries',emptyLabel:'No matching countries',closeLabel:'Close'};
  const translations = {
    ar:['ابحث عن دولة أو رمزها','لا توجد دولة مطابقة','إغلاق'],
    en:['Search countries or codes','No matching countries','Close'],
    tr:['Ülke veya ülke kodu ara','Eşleşen ülke yok','Kapat'],
    fr:['Rechercher un pays ou un code','Aucun pays correspondant','Fermer'],
    ru:['Поиск страны или кода','Страны не найдены','Закрыть']
  };
  const englishRegions = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'],{type:'region',fallback:'none'}) : null;
  const scriptAddress = document.currentScript?.src || document.baseURI;
  const flagBase = /^https?:|^file:/.test(scriptAddress) ? new URL('assets/country-flags/',scriptAddress) : null;
  let dialog, title, search, results, empty, closeButton, active;
  let items = [], buttons = [], selected = -1;

  function node(tag,className,text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function normalize(text) {
    return text.normalize('NFD').replace(/\p{M}/gu,'').replace(/ـ/g,'').replace(/ı/g,'i').toLowerCase().trim();
  }

  function countryCode(value) {
    return /^[a-z]{2}$/i.test(value) ? value.toUpperCase() : '';
  }

  function countryLabel(value) {
    return value.replace(/^\p{Regional_Indicator}{2}\s*/u,'');
  }

  function flag(code, lazy) {
    const art = node('span','wf-country-picker-flag',code || '◎');
    art.setAttribute('aria-hidden','true');
    if (code && flagBase) {
      const icon = node('img');
      icon.alt = '';
      if (lazy) icon.loading = 'lazy';
      icon.decoding = 'async';
      icon.src = new URL(code.toLowerCase() + '.svg',flagBase).href;
      icon.addEventListener('error',() => icon.remove(),{once:true});
      art.append(icon);
    }
    return art;
  }

  function restFocus(position) {
    if (!buttons.length) return;
    const end = buttons.length - 1;
    const next = Math.min(Math.max(position,0),end);
    if (selected >= 0) buttons[selected].tabIndex = -1;
    selected = next;
    buttons[selected].tabIndex = 0;
    buttons[selected].focus();
  }

  function render() {
    const query = normalize(search.value).split(/\s+/).filter(Boolean);
    const fragment = document.createDocumentFragment();
    buttons = [];
    selected = -1;
    for (const item of items) {
      if (!query.every(word => item.key.includes(word))) continue;
      const entry = node('li');
      const control = node('button','wf-country-picker-choice');
      control.type = 'button';
      control.dataset.index = String(item.index);
      control.tabIndex = -1;
      control.append(flag(item.code,true),node('span','wf-country-picker-option-label', item.label));
      if (item.option.selected) {
        control.setAttribute('aria-current','true');
        const check = node('span','wf-country-picker-check','✓');
        check.setAttribute('aria-hidden','true');
        control.append(check);
        selected = buttons.length;
      }
      entry.append(control);
      buttons.push(control);
      fragment.append(entry);
    }
    results.replaceChildren(fragment);
    if (buttons.length && selected < 0) selected = 0;
    if (selected >= 0) buttons[selected].tabIndex = 0;
    empty.hidden = buttons.length > 0;
    results.hidden = buttons.length === 0;
  }

  let anchorRequest = 0, detachAnchor;
  function stopAnchor() {
    anchorRequest++;
    detachAnchor?.();
    detachAnchor = undefined;
  }
  function closePicker(restoreFocus = true) {
    stopAnchor();
    const opener = active;
    active = null;
    if (dialog?.open) dialog.close();
    if (opener) {
      opener.button.setAttribute('aria-expanded','false');
      if (restoreFocus && opener.button.isConnected && !opener.button.disabled) {
        opener.button.focus({preventScroll:true});
      }
    }
  }

  function choose(control) {
    const view = active;
    if (!view || !view.select.isConnected || view.select.matches(':disabled')) return;
    const index = Number(control.dataset.index);
    const option = view.select.options[index];
    if (!option || option.disabled || option.hidden || option.closest('optgroup:disabled')) return;
    const changed = view.select.selectedIndex !== index;
    view.select.selectedIndex = index;
    view.sync();
    closePicker();
    if (changed) view.select.dispatchEvent(new Event('change',{bubbles:true}));
  }

  function build() {
    dialog = node('dialog','wf-country-picker-dialog');
    dialog.id = 'wfCountryPickerDialog';
    title = node('h2'); title.id = 'wfCountryPickerTitle';
    dialog.setAttribute('aria-labelledby',title.id);
    const header = node('header','wf-country-picker-header');
    closeButton = node('button','wf-country-picker-close','×'); closeButton.type = 'button';
    closeButton.addEventListener('click',() => closePicker());
    header.append(title,closeButton);
    search = node('input','wf-country-picker-search'); search.type = 'search'; search.autocomplete = 'off';
    search.setAttribute('aria-controls','wfCountryPickerResults');
    search.addEventListener('input',render);
    search.addEventListener('keydown',event => {
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        restFocus(event.key === 'ArrowUp' ? buttons.length - 1 : 0);
      } else if (event.key === 'Enter' && buttons.length) {
        event.preventDefault(); choose(buttons[selected]);
      }
    });
    results = node('ul','wf-country-picker-results'); results.id = 'wfCountryPickerResults';
    results.addEventListener('click',event => {
      const control = event.target.closest('.wf-country-picker-choice');
      if (control) choose(control);
    });
    results.addEventListener('keydown',event => {
      const control = event.target.closest('.wf-country-picker-choice');
      if (!control || event.altKey || event.ctrlKey || event.metaKey) return;
      const position = buttons.indexOf(control);
      const target = {'ArrowDown':position + 1,'ArrowUp':position - 1,Home:0,End:buttons.length - 1}[event.key];
      if (target === undefined) return;
      event.preventDefault();
      restFocus(target);
    });
    empty = node('p','wf-country-picker-empty'); empty.setAttribute('role','status');
    dialog.append(header,search,results,empty);
    dialog.addEventListener('cancel',event => { event.preventDefault(); closePicker(); });
    dialog.addEventListener('close',() => { if (!dialog.open && active) closePicker(); });
    root.addEventListener('popstate',() => closePicker(false));
    root.addEventListener('wf-account-access-change',() => closePicker(false));
    document.body.append(dialog);
  }

  function refreshOptions() {
    items = Array.from(active.select.options).flatMap((option,index) => {
      if (option.hidden || option.disabled || option.closest('optgroup:disabled')) return [];
      const label = countryLabel(option.label);
      const code = countryCode(option.value);
      const english = code ? englishRegions?.of(code) || '' : '';
      return [{index,option,label,code,key:normalize(`${label} ${option.value} ${english}`)}];
    });
    render();
  }

  function localize(view) {
    const options = view.options;
    title.textContent = options.label;
    closeButton.setAttribute('aria-label',options.closeLabel);
    closeButton.title = options.closeLabel;
    search.setAttribute('aria-label',options.searchLabel);
    search.placeholder = options.searchLabel;
    empty.textContent = options.emptyLabel;
    dialog.lang = view.select.closest('[lang]')?.lang || document.documentElement.lang;
    dialog.dir = view.select.closest('[dir]')?.dir || document.documentElement.dir;
  }

  function open(view) {
    if (!view.select.isConnected || view.select.matches(':disabled')) return false;
    if (!dialog) build();
    if (active && active !== view) closePicker(false);
    active = view;
    localize(view);
    search.value = '';
    refreshOptions();
    if (!dialog.open) dialog.showModal();
    stopAnchor();
    const request = anchorRequest;
    if (/^https?:|^file:/.test(scriptAddress)) {
      import(new URL('modules/cad/floating-picker.web.mjs?v=529',scriptAddress).href).then(({anchorPicker})=>{
        if (request===anchorRequest && active===view && dialog.open) detachAnchor=anchorPicker(view.button,dialog);
      }).catch(()=>{}); // The native dialog is already open and usable offline.
    }
    view.button.setAttribute('aria-expanded','true');
    search.focus({preventScroll:true});
    return true;
  }

  function mount(select,options) {
    if (!root.HTMLDialogElement?.prototype.showModal || !select?.matches('select:not([multiple])') || !select.isConnected) return null;
    let view = instances.get(select);
    if (view) {
      view.options = {...view.options,...options};
      view.sync();
      if (active === view) { localize(view); refreshOptions(); }
      return view.api;
    }

    const trigger = node('button','wf-country-picker-trigger'); trigger.type = 'button';
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.setAttribute('aria-controls','wfCountryPickerDialog');
    trigger.setAttribute('aria-expanded','false');
    const caption = node('span','wf-country-picker-caption');
    trigger.append(caption);
    let displayedCode;
    const wasHidden = select.hidden;
    const sync = () => {
      const option = select.selectedOptions[0];
      const label = countryLabel(option?.label || view.options.label);
      const code = countryCode(option?.value || '');
      if (displayedCode !== code) {
        trigger.firstElementChild === caption ? caption.before(flag(code,false)) : trigger.firstElementChild.replaceWith(flag(code,false));
        displayedCode = code;
      }
      caption.textContent = label;
      trigger.setAttribute('aria-label',label === view.options.label ? label : `${view.options.label}: ${label}`);
      trigger.disabled = select.matches(':disabled');
    };
    const observer = new MutationObserver(() => {
      sync();
      if (active === view) refreshOptions();
    });
    const api = Object.freeze({button:trigger,sync,open:() => open(view),dispose() {
      if (active === view) closePicker(false);
      observer.disconnect();
      select.removeEventListener('change',sync);
      select.classList.remove('wf-country-picker-native');
      select.hidden = wasHidden;
      trigger.remove();
      instances.delete(select);
    }});
    view = {select,button:trigger,options:{...defaults,...options},sync,api};
    trigger.addEventListener('click',event => { event.preventDefault(); open(view); });
    select.addEventListener('change',sync);
    select.after(trigger);
    select.classList.add('wf-country-picker-native');
    select.hidden = true;
    observer.observe(select,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','selected','hidden','label']});
    instances.set(select,view);
    sync();
    return api;
  }

  function mountLocalized(select,label,language) {
    const [searchLabel,emptyLabel,closeLabel] = translations[language] || translations.en;
    return mount(select,{label,searchLabel,emptyLabel,closeLabel});
  }

  root.WFCountryPicker = Object.freeze({mount,mountLocalized});
})();
