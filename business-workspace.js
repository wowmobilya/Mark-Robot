/* Presentation and keyboard access for the existing business workspaces.
   Original records, form controls and business handlers remain their owners. */
(() => {
  'use strict';
  if (typeof document === 'undefined' || window.WFBusinessWorkspace) return;
  const root = document.documentElement;
  const pageIds = ['companies', 'select-client-type', 'add-company', 'invoices',
    'select-invoice-type', 'create-invoice', 'payment-management', 'reports', 'exchange', 'cashboxes'];
  const pages = pageIds.map(id => document.getElementById('page-' + id)).filter(Boolean);
  const languages = ['ar', 'en', 'tr', 'fr', 'ru'];
  const copy = {
    actions: ['الإجراءات', 'Actions', 'İşlemler', 'Actions', 'Действия'],
    hideActions: ['إخفاء الإجراءات', 'Hide actions', 'İşlemleri gizle', 'Masquer les actions', 'Скрыть действия'],
    nextPart: ['عرض المزيد','Show more','Daha fazla','Afficher la suite','Показать ещё'],
    firstPart: ['العودة للبداية','Back to top','Başa dön','Retour en haut','В начало'],
    table: ['جدول يمكن تمريره أفقيًا', 'Horizontally scrollable table', 'Yatay kaydırılabilir tablo', 'Tableau à défilement horizontal', 'Таблица с горизонтальной прокруткой']
  };
  const text = key => copy[key][Math.max(0, languages.indexOf(root.lang || 'ar'))];
  const cards = new WeakMap(), details = new WeakMap();
  const grids = [];
  let nextCard = 0;
  const set = (element, name, value) => {
    const next = String(value);
    if (element.getAttribute(name) !== next) element.setAttribute(name, next);
  };
  const activateOnKey = event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (event.target !== event.currentTarget || event.currentTarget.closest('[inert]')) return;
    event.preventDefault(); event.stopPropagation(); event.currentTarget.click();
  };

  function labelFields(scope) {
    for (const label of scope.querySelectorAll('label.fl')) {
      if (label.htmlFor || label.querySelector('input,select,textarea')) continue;
      let sibling = label.nextElementSibling, field = null;
      while (sibling && !sibling.matches('label')) {
        field = sibling.matches('input,select,textarea') ? sibling : sibling.querySelector('input,select,textarea');
        if (field) break;
        sibling = sibling.nextElementSibling;
      }
      if (field?.id) label.htmlFor = field.id;
    }
  }
  for (const page of pages) {
    page.classList.add('wf-business-page');
    labelFields(page);
  }
  for (const [id, mode, autocomplete] of [
    ['coPhone', 'tel', 'tel'], ['coEmail', 'email', 'email'], ['coWebsite', 'url', 'url']
  ]) {
    const field = document.getElementById(id);
    if (field) { field.inputMode = mode; field.autocomplete = autocomplete; field.dir = 'ltr'; }
  }

  // Keep original action nodes in their permission scope. The front remains
  // in flow, so flipping a card never shifts nearby records or the scroll offset.
  let face = null;
  const standalone = ['accounting','showroom'].includes(window.WFBusinessApp);
  const reduced = () => root.dataset.wfMotion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Decorate only real, permission-scoped actions as the tray opens.
  const commandIcons = [
    ['[data-wf-mfg-action]', 'M3 21V10l6 3V9l6 3V3h4l2 18H3ZM7 17h1m4 0h1m4 0h1'],
    ['[data-wf-archive-action]', 'M3 4h18v4H3zM5 8v12h14V8m-9 4h4'],
    ['[data-model-files]', 'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
    ['.wf-mark-invoice > button', 'm3 3 18 9-18 9 3-9zM6 12h15']
  ];
  function completeActionIcons(tray){
    for(const [selector,path] of commandIcons){
      const button=tray.querySelector(selector);
      if(!button||button.querySelector('svg'))continue;
      button.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>');
    }
  }
  function actionFace(card, toggle, tray, open) {
    if (!standalone || !tray) return;
    if (!open) {
      if (face?.card === card) face.dispose();
      return;
    }
    if (face?.card === card) return;
    if(face?.card.matches('.is-open,.wow-actions-open'))face.close(false);
    else if(face&&cards.has(face.card))syncCard(face.card);
    else face?.dispose();
    const title = card.querySelector('.co-name,.inv-card-num,.wf-product-card-heading > div')?.textContent.trim();
    const head = document.createElement('div'), label = document.createElement('bdi');
    head.className='wow-face-head';
    label.textContent=title || text('actions');
    label.title=label.textContent;
    head.append(label);
    const key = (name, path, run) => {
      const b=document.createElement('button');
      b.type='button'; b.setAttribute('aria-label',name); b.title=name;
      b.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
      b.onclick=run;head.append(b);return b;
    };
    head.onclick=e=>e.stopPropagation();
    // Grid actions grow with their card. Measuring them here forces a synchronous layout.
    const natural=card.matches('.wow-client,.wow-record')&&card.closest('#coGrid,#invListContainer,#prGrid');
    const more=!natural&&key(text('nextPart'),'M6 9l6 6 6-6',()=>{
      const next=tray.scrollTop+tray.clientHeight;
      const row=[...tray.children].find(el=>el.offsetHeight&&el.offsetTop+el.offsetHeight>next+2);
      const top=more.dataset.end==='true'?0:row&&row.offsetTop>tray.scrollTop+20?row.offsetTop-3:next-10;
      tray.scrollTo({top,behavior:reduced()?'instant':'smooth'});
    });
    const back=key(text('hideActions'),'M6 6l12 12M6 18 18 6',()=>close(true));
    const front=[...card.children].filter(n=>n!==tray&&!n.inert);
    card.dataset.wowFace='actions';
    card.insertBefore(head,tray);
    for(const el of front) el.inert=true;
    completeActionIcons(tray);
    tray.dataset.wowTray='';
    if(!natural)tray.scrollTop=0;
    const refresh=()=>{
      if(!card.isConnected){dispose();return;}
      if(!card.closest('.page.active')){close(false);return;}
      more.hidden=tray.scrollHeight<=tray.clientHeight+2;
      const end=tray.scrollTop+tray.clientHeight>=tray.scrollHeight-2;
      more.dataset.end=String(end);
      more.title=text(end?'firstPart':'nextPart');
      more.setAttribute('aria-label',more.title);
    };
    const observer=!natural&&typeof ResizeObserver==='function'?new ResizeObserver(refresh):null;
    if(observer){
      observer.observe(tray);
      for(const el of tray.children)observer.observe(el);
    }
    const outside=e=>{if(!card.contains(e.target))close(false);};
    const escape=e=>{
      if(e.key!=='Escape'||document.querySelector('dialog[open],.modal-ov.open'))return;
      e.preventDefault();e.stopPropagation();close(true);
    };
    const reset=()=>close(false);
    const command=e=>{
      if(document.documentElement.dataset.markApp==='accounting'&&e.target.closest('.inv-card-actions [onclick^="deleteInv("],.wf-invoice-confirm'))return;
      if(!e.target.closest('button:not(:disabled),a[href]'))return;
      // Let the actual click, including any trusted share/print call, finish first.
      queueMicrotask(()=>{if(face?.card===card)close(false);});
    };
    function dispose(){
      if(face?.card!==card)return;
      face=null;
      observer?.disconnect();
      document.removeEventListener('pointerdown',outside,true);
      document.removeEventListener('keydown',escape,true);
      tray.removeEventListener('scroll',refresh);
      tray.removeEventListener('click',command,true);
      for(const type of events)window.removeEventListener(type,reset);
      for(const el of front)el.inert=false;
      head.remove();delete tray.dataset.wowTray;delete card.dataset.wowFace;
    }
    function close(focus){
      dispose();
      if(card.isConnected&&card.matches('.is-open,.wow-actions-open'))toggle.click();
      if(focus&&toggle.isConnected){
        toggle.focus({preventScroll:true});
        if(!reduced())for(const el of front)el.animate?.([{opacity:0,translate:'0 -4px'},{opacity:1,translate:'0 0'}],{duration:145,easing:'ease-out'});
      }
    }
    const events=['wf-account-access-change','wf-cloud-session-change','wf-page-change','pagehide'];
    face={card,tray,close,dispose};
    for(const type of events)window.addEventListener(type,reset);
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('keydown',escape,true);
    if(!natural)tray.addEventListener('scroll',refresh,{passive:true});
    tray.addEventListener('click',command,true);
    if(!natural)refresh();
    else if(!card.isConnected||!card.closest('.page.active')){close(false);return;}
    if(face?.card===card)back.focus({preventScroll:true});
  }

  // Preserve the user's place and visible client/invoice identity when actions open.
  function syncCard(card) {
    const item = cards.get(card); if (!item) return;
    const open = card.classList.contains('is-open');
    const caption = text(open ? 'hideActions' : 'actions');
    if (item.caption.textContent !== caption) item.caption.textContent = caption;
    set(item.toggle, 'aria-expanded', open);
    const name = card.querySelector('.co-name,.inv-card-num')?.textContent.trim() || '';
    set(item.toggle, 'aria-label', name ? caption + ' · ' + name : caption);
    if(item.actions.hidden === open)item.actions.hidden = !open;
    if(item.actions.inert === open)item.actions.inert = !open;
    actionFace(card,item.toggle,item.actions,open);
  }
  function syncDetails(body) {
    const control = details.get(body); if (control) set(control, 'aria-expanded', body.classList.contains('open'));
  }
  const contactIcons = {
    '👤':'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2c0-6 16-6 16 0v2',
    '📞':'M4 3h4l2 6-3 2q2 4 6 6l2-3 6 2v4q0 2-4 1C10 20 4 14 3 7q-1-4 1-4Z',
    '📧':'M3 5h18v14H3zM3 6l9 7 9-7',
    '🌐':'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18',
    place:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
  };
  // Reuse the filtered records and statement values already rendered by renderCo.
  // No second ledger pass, new links to external services or copied action handlers.
  function customerPreview(card, actions, toggle) {
    const header = card.querySelector('.co-hdr');
    if (!header) return;
    card.classList.add('wow-client');
    const badge = header.querySelector('.badge');
    if (badge) badge.textContent = badge.textContent.replace(/^(?:🌍|🏠|📦)\s*/u,'');
    const statement = actions.querySelector('[data-wf-statement-client]');
    const quick=document.createElement('div');
    quick.className='wow-client-quick';
    if(statement){
      statement.dataset.wfPermission='payments.view';
      const open=document.createElement('button');
      open.type='button';open.className='wow-client-statement';
      open.dataset.wfPermission='payments.view';
      // Use the same delegated, permission-checked command as the detail face.
      open.dataset.wfStatementClient=statement.dataset.wfStatementClient;
      const name=header.querySelector('.co-name')?.textContent.trim();
      const title=window.wfStatementLabel();
      open.setAttribute('aria-label',name?title+' · '+name:title);
      open.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21z M9 8h6 M9 12h4"/></svg>';
      open.append(document.createTextNode(title));quick.append(open);
    }
    quick.append(toggle);header.parentElement.append(quick);
    const body = card.querySelector('.co-details-body');
    if (!body) return;
    const contacts = document.createElement('div');
    contacts.className = 'wow-client-contacts';
    for (const row of body.querySelectorAll('.co-info')) {
      const value = row.textContent.trim();
      const match = value.match(/^(👤|📞|📧|🌐|🌍|🏙|🗺)\uFE0F?\s*/u);
      if (!match) continue;
      const kind = match[1];
      const label = document.createElement('bdi');
      label.textContent = value.slice(match[0].length);
      if (kind === '📞') label.dir = 'ltr';
      const icon = document.createElementNS('http://www.w3.org/2000/svg','svg');
      icon.setAttribute('viewBox','0 0 24 24');
      icon.setAttribute('aria-hidden','true');
      const path = document.createElementNS(icon.namespaceURI,'path');
      path.setAttribute('d',contactIcons[kind] || contactIcons.place);
      icon.append(path);
      row.replaceChildren(icon,label);
      if (kind !== '📧' && kind !== '🌐') contacts.append(row);
    }
    if (contacts.childElementCount) header.after(contacts);
    const summary = body.querySelector('.co-fin-summary');
    if (summary) {
      summary.dataset.wfPermission = 'payments.view';
      for (const label of summary.querySelectorAll('.co-fin-lbl')) {
        label.textContent = label.textContent.replace(/^(?:📄|💰|✅|⏳)\s*/u,'');
      }
      const warning = summary.querySelector(':scope > div:not(.co-fin-row)');
      const rows = summary.querySelectorAll('.co-fin-row');
      const preview = document.createElement('div');
      preview.className = 'wow-client-amounts';
      preview.dataset.wfPermission = 'payments.view';
      if (warning) {
        preview.classList.add('wow-client-review');
        preview.textContent = warning.textContent;
      } else if (rows.length >= 4) {
        // Invoice count and credit (if any), otherwise the amount due.
        const current=rows[rows.length-1];
        preview.append(rows[0],rows[2].cloneNode(true),current);
        current.classList.add('wow-client-balance');
      }
      if (preview.textContent) quick.before(preview);
    }
    // The disclosure controls the full set of actions and remaining fields.
    card.querySelector('.co-details-toggle')?.remove();
    body.classList.add('open');
    if (!body.querySelector('.co-info')) body.querySelector('.co-details')?.remove();
    if (body.childElementCount) actions.append(body);
    else body.remove();
  }
  function enhanceCard(card) {
    if (cards.has(card)) return;
    const actions = card.querySelector('.co-card-actions,.inv-card-actions');
    if (!actions) return;
    const toggle = document.createElement('button'), caption = document.createElement('span');
    toggle.type = 'button'; toggle.className = 'wf-business-card-toggle';
    const chevron = document.createElement('span'); chevron.setAttribute('aria-hidden', 'true');
    chevron.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m6 9 6 6 6-6"/></svg>';
    // Use the same menu mark as product cards. Arrows only reveal details.
    if(window.WFWorkspaceUI)chevron.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" stroke="none" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
    toggle.append(caption, chevron);
    if (!actions.id) actions.id = 'wfBusinessActions-' + (++nextCard);
    toggle.setAttribute('aria-controls', actions.id);
    actions.before(toggle);
    if (window.WFWorkspaceUI && card.classList.contains('co-card')) customerPreview(card,actions,toggle);
    card.classList.add('wf-business-card');
    cards.set(card, { actions, toggle, caption });
    toggle.addEventListener('click', event => {
      event.stopPropagation();
      // The original handler owns one-open-card behavior and all selection state.
      card.click();
      syncCard(card);
    });
    card.addEventListener('click', () => syncCard(card));
    card.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !card.classList.contains('is-open')) return;
      event.preventDefault(); event.stopPropagation(); card.click(); syncCard(card);
      toggle.focus({ preventScroll: true });
    });
    const detailControl = card.querySelector('.co-details-toggle'), detailBody = card.querySelector('.co-details-body');
    if (detailControl && detailBody) {
      set(detailControl, 'role', 'button'); detailControl.tabIndex = 0;
      set(detailControl, 'aria-controls', detailBody.id);
      details.set(detailBody, detailControl);
      detailControl.addEventListener('keydown', activateOnKey);
      detailControl.addEventListener('click', event => {
        // Opening contact details must not also open the card's action menu.
        event.stopPropagation(); syncDetails(detailBody);
      });
      syncDetails(detailBody);
    }
    syncCard(card);
  }
  for (const id of ['coGrid', 'invListContainer']) {
    const grid = document.getElementById(id); if (!grid) continue;
    if (window.WFWorkspaceUI && id === 'coGrid') {
      const refreshAccess = () => {
        grid.toggleAttribute('data-no-edit',window.WFAccountAccess?.canRoute('add-company') !== true);
        grid.toggleAttribute('data-no-payments',window.WFAccountAccess?.can('payments.view') !== true);
      };
      refreshAccess();
      window.addEventListener('wf-account-access-change',refreshAccess);
      new MutationObserver(refreshAccess).observe(root,{attributes:true,attributeFilter:['data-wf-account-state']});
    }
    grids.push(grid);
    grid.querySelectorAll('.co-card,.inv-card').forEach(enhanceCard);
    new MutationObserver(records => {
      if(face&&(!face.card.isConnected||!face.card.contains(face.tray)))face.dispose();
      for (const record of records) {
        if (record.type === 'childList' && record.target === grid) {
          for (const node of record.addedNodes) if (node.nodeType === 1 && node.matches('.co-card,.inv-card')) enhanceCard(node);
        } else if (record.type === 'attributes') {
          if (cards.has(record.target)) syncCard(record.target);
          else if (details.has(record.target)) syncDetails(record.target);
        }
      }
    }).observe(grid, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }

  // Click, keyboard and programmatic collapsing all share the original bodies.
  const accordionBodies = new Map(), accordionInert = new WeakSet();
  function syncAccordion(body) {
    const control = accordionBodies.get(body);
    if (!control) return;
    const collapsed = body.classList.contains('collapsed');
    set(control, 'aria-expanded', !collapsed);
    if (collapsed && !body.inert) { body.inert = true; accordionInert.add(body); }
    else if (!collapsed && accordionInert.has(body)) { body.inert = false; accordionInert.delete(body); }
  }
  const accordionObserver = new MutationObserver(records => records.forEach(record => syncAccordion(record.target)));
  const invoicePage = document.getElementById('page-create-invoice');
  for (const control of invoicePage?.querySelectorAll('.inv-step-hdr') || []) {
    const id = control.getAttribute('onclick')?.match(/toggleStep\(['"]([^'"]+)['"]\)/)?.[1];
    const body = id && document.getElementById(id + 'Body'); if (!body) continue;
    set(control, 'role', 'button'); control.tabIndex = 0;
    set(control, 'aria-controls', body.id);
    control.addEventListener('keydown', activateOnKey);
    control.addEventListener('click', () => syncAccordion(body));
    accordionBodies.set(body, control); syncAccordion(body);
    accordionObserver.observe(body, { attributes: true, attributeFilter: ['class'] });
  }
  for (const wrapper of invoicePage?.querySelectorAll('.inv-tbl-wrap') || []) {
    wrapper.tabIndex = 0; set(wrapper, 'role', 'region'); set(wrapper, 'aria-label', text('table'));
  }
  // Reuse the visible column and item names for controls rebuilt by renderInvTable.
  const invoiceBody = document.getElementById('invItemsTbody');
  const invoiceHeadings = [...(invoiceBody?.closest('table')?.querySelector('thead')?.querySelectorAll('th') || [])];
  const namedInvoiceFields = new WeakSet();
  let nextInvoiceItem = 0;
  invoiceHeadings.forEach((heading, index) => {
    if (!heading.id) heading.id = 'wfBusinessInvoiceColumn-' + index;
  });
  function labelInvoiceRow(row) {
    const cells = [...row.children], name = cells[2];
    if (!name) return;
    if (!name.id) name.id = 'wfBusinessInvoiceItem-' + (++nextInvoiceItem);
    cells.forEach((cell, index) => {
      const heading = invoiceHeadings[index], headingText = heading?.textContent.trim();
      if (!headingText) return;
      for (const field of cell.querySelectorAll('input,select,textarea')) {
        if (!namedInvoiceFields.has(field) && (field.getAttribute('aria-label') || field.getAttribute('aria-labelledby'))) continue;
        namedInvoiceFields.add(field);
        const title = field.getAttribute('title');
        if (title) set(field, 'aria-label', [headingText, title, name.textContent.trim()].filter(Boolean).join(' · '));
        else set(field, 'aria-labelledby', heading.id + ' ' + name.id);
      }
    });
  }
  function labelInvoiceRows() { invoiceBody?.querySelectorAll('tr').forEach(labelInvoiceRow); }
  if (invoiceBody) {
    labelInvoiceRows();
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType === 1 && node.matches('tr')) labelInvoiceRow(node);
      }
    }).observe(invoiceBody, { childList: true });
  }
  for (const id of ['sumDeposit', 'sumDiscount']) {
    const field = document.getElementById(id), label = field?.previousElementSibling;
    if (!label) continue;
    if (!label.id) label.id = 'wfBusinessLabel-' + id;
    set(field, 'aria-labelledby', label.id);
  }
  const taxToggle = document.getElementById('kdvToggle');
  const taxLabel = document.getElementById('kdvToggleRow')?.querySelector('.kdv-toggle-label');
  if (taxToggle && taxLabel) {
    if (!taxLabel.id) taxLabel.id = 'wfBusinessTaxLabel';
    set(taxToggle, 'aria-labelledby', taxLabel.id);
  }

  // Native radio behavior for the existing receipt-method choices.
  const receiptGrid = document.getElementById('pmReceiptTypeGrid');
  const receiptChoices = receiptGrid ? [...receiptGrid.querySelectorAll('.pm-receipt-type')] : [];
  function syncReceipt() {
    const selected = receiptChoices.find(choice => choice.classList.contains('sel')) || receiptChoices[0];
    for (const choice of receiptChoices) {
      set(choice, 'aria-checked', choice === selected);
      choice.tabIndex = choice === selected ? 0 : -1;
    }
  }
  if (receiptGrid) {
    set(receiptGrid, 'role', 'radiogroup'); set(receiptGrid, 'aria-labelledby', 'pmReceiptTypeLabel');
    for (const choice of receiptChoices) {
      set(choice, 'role', 'radio');
      choice.addEventListener('click', syncReceipt);
      choice.addEventListener('keydown', event => {
        if (choice.closest('[inert]') || choice.getAttribute('aria-disabled') === 'true') return;
        if (event.key === 'Enter' || event.key === ' ') { activateOnKey(event); return; }
        const rtl = root.dir === 'rtl';
        const delta = { ArrowDown: 1, ArrowUp: -1, ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
        let index;
        if (event.key === 'Home') index = 0;
        else if (event.key === 'End') index = receiptChoices.length - 1;
        else if (delta) index = (receiptChoices.indexOf(choice) + delta + receiptChoices.length) % receiptChoices.length;
        else return;
        event.preventDefault(); event.stopPropagation();
        receiptChoices[index].click(); syncReceipt(); receiptChoices[index].focus();
      });
    }
    new MutationObserver(syncReceipt).observe(receiptGrid, { attributes: true, subtree: true, attributeFilter: ['class'] });
    syncReceipt();
  }
  function translate() {
    for (const grid of grids) grid.querySelectorAll('.co-card,.inv-card').forEach(syncCard);
    for (const wrapper of invoicePage?.querySelectorAll('.inv-tbl-wrap') || []) set(wrapper, 'aria-label', text('table'));
    labelInvoiceRows();
  }
  new MutationObserver(translate).observe(root, { attributes: true, attributeFilter: ['lang'] });
  window.WFBusinessWorkspace = { refreshLabels: translate, actionFace };
})();
