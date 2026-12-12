(() => {
  const tools = document.getElementById('wfHomeQuickTools');
  if (!tools) return;
  const routes = [...tools.querySelectorAll('[data-quick-route]')];
  const business=window.WFBusinessApp;
  const job=business==='showroom'?['select-invoice-type','cart']:business==='accounting'?['cashboxes','manufacturing']:null;
  const jobNames={
    'select-invoice-type':['بروفورما','Proforma','Proforma','Pro forma','Проформа'],
    cart:['السلة','Cart','Sepet','Panier','Корзина'],
    cashboxes:['الصناديق','Cashboxes','Kasalar','Caisses','Кассы'],
    manufacturing:['التصنيع','Production','Üretim','Production','Производство']
  };
  const jobName=route=>jobNames[route]?.[Math.max(0,['ar','en','tr','fr','ru'].indexOf(root.lang))];
  if(job)routes.forEach((button,index)=>{button.dataset.quickRoute=job[index];});
  const labels = {
    ar: ['أدوات مارك', 'مارك كاد', 'مارك ديزاينر', 'رسالة جديدة', 'مكالمة صوتية واردة', 'مكالمة فيديو واردة', 'فتح في مارك شات', 'إخفاء التنبيه'],
    en: ['Mark tools', 'Mark CAD', 'Mark Designer', 'New message', 'Incoming voice call', 'Incoming video call', 'Open in Mark Chat', 'Dismiss alert'],
    tr: ['Mark araçları', 'Mark CAD', 'Mark Designer', 'Yeni mesaj', 'Gelen sesli arama', 'Gelen görüntülü arama', 'Mark Chat’te aç', 'Bildirimi kapat'],
    fr: ['Outils Mark', 'Mark CAD', 'Mark Designer', 'Nouveau message', 'Appel vocal entrant', 'Appel vidéo entrant', 'Ouvrir dans Mark Chat', 'Masquer l’alerte'],
    ru: ['Инструменты Марк', 'Марк КАД', 'Марк Дизайнер', 'Новое сообщение', 'Входящий аудиозвонок', 'Входящий видеозвонок', 'Открыть в Марк Чате', 'Скрыть уведомление']
  };
  const specialties = {
    ar:['رسم هندسي','محادثات ومكالمات الشركة','تصميم أثاث'],
    en:['Technical drawing','Company chats and calls','Furniture design'],
    tr:['Teknik çizim','Şirket sohbetleri ve aramaları','Mobilya tasarımı'],
    fr:['Dessin technique','Discussions et appels de l’entreprise','Design de meubles'],
    ru:['Чертежи','Рабочие чаты и звонки','Дизайн мебели']
  };
  const paths = {
    message:'M20 11.5a8 8 0 0 1-8 8H6l-3 2v-6.8A8.5 8.5 0 1 1 20 11.5ZM8 10h8m-8 4h5',
    audio:'M6.6 3H4a1 1 0 0 0-1 1 17 17 0 0 0 17 17 1 1 0 0 0 1-1v-2.6a1 1 0 0 0-.8-1l-4.2-.9a1 1 0 0 0-1 .4l-1.1 1.3a13 13 0 0 1-7.1-7.1l1.3-1.1a1 1 0 0 0 .4-1l-.9-4.2a1 1 0 0 0-1-.8Z',
    video:'M14 7H4v10h10zM14 10l6-4v12l-6-4', close:'m6 6 12 12M18 6 6 18'
  };
  const root = document.documentElement;
  const canOpen = route => root.dataset.wfAccountState === 'ready' && window.WFAccountAccess?.canRoute?.(route) === true;
  const copy = () => labels[root.lang.split('-')[0]] || labels.en;
  const node = (tag, name) => Object.assign(document.createElement(tag),{className:name});
  function icon(key) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path = document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    path.setAttribute('d',paths[key]);svg.append(path);return svg;
  }
  const alert = node('div','wf-home-tool-alert');alert.hidden=true;
  const open = node('button','wf-home-tool-alert-open'), close = node('button','wf-home-tool-alert-close');
  open.type=close.type='button';
  const symbol = node('span','wf-quick-tool-icon'), announcement = node('span','wf-home-tool-alert-copy');
  const kindLabel = node('small','wf-home-tool-alert-kind'), sender = node('bdi','wf-home-tool-alert-sender');
  const excerpt = node('span','wf-home-tool-alert-excerpt');excerpt.dir='auto';
  announcement.append(kindLabel,sender,excerpt);open.append(symbol,announcement);close.append(icon('close'));
  alert.append(open,close);tools.append(alert);
  const hint = node('div','wf-quick-tool-hint');
  hint.hidden=true;hint.setAttribute('role','status');tools.append(hint);
  const routeDescriptions={cad:0,chat:1,'mark-designer':2};
  let held,timer,hideTimer,suppressClick,described;
  let current;
  function closeHint(){clearTimeout(hideTimer);described=null;hint.hidden=true;hint.textContent='';}
  function displayHint(button){
    if(button.hidden||!tools.contains(button))return;
    described=button;
    const descriptions=specialties[root.lang.split('-')[0]]||specialties.en;
    hint.hidden=false;
    hint.textContent=jobName(button.dataset.quickRoute)||descriptions[routeDescriptions[button.dataset.quickRoute||button.dataset.quickDescription]];
    clearTimeout(hideTimer);hideTimer=setTimeout(closeHint,4000);
  }
  const shortcut=target=>target.closest?.('button[data-quick-route],button[data-quick-description]');
  function cancelHold(){clearTimeout(timer);held=null;}
  tools.addEventListener('pointerdown',event=>{
    const button=shortcut(event.target);if(!button||event.button!==0||!event.isPrimary)return;
    cancelHold();suppressClick=null;closeHint();
    held={button,id:event.pointerId,x:event.clientX,y:event.clientY};
    timer=setTimeout(()=>{if(held){suppressClick=button;displayHint(button);}},550);
  });
  tools.addEventListener('pointermove',event=>{
    if(held?.id===event.pointerId&&Math.hypot(event.clientX-held.x,event.clientY-held.y)>12)cancelHold();
  });
  for(const type of ['pointerup','pointercancel','pointerout']){
    window.addEventListener(type,event=>{
      if(held?.id===event.pointerId&&(type!=='pointerout'||!held.button.contains(event.relatedTarget)))cancelHold();
    },true);
  }
  tools.addEventListener('click',event=>{
    if(event.detail!==0&&suppressClick&&shortcut(event.target)===suppressClick){
      event.preventDefault();event.stopImmediatePropagation();suppressClick=null;
      return;
    }
    const button=shortcut(event.target),route=button?.dataset.quickRoute||button?.dataset.quickDescription;
    if(button&&!button.disabled&&canOpen(route))window.WFMarkSectionTransition?.capture(route,button.querySelector('[data-mark-mascot] .wf-mark-section-art'));
  },true);
  tools.addEventListener('contextmenu',event=>{
    const button=shortcut(event.target);if(!button)return;
    event.preventDefault();
    if(held?.button===button||event.pointerType==='touch')suppressClick=button;
    cancelHold();
    displayHint(button);
  });
  tools.addEventListener('keydown',event=>{
    const button=shortcut(event.target);
    if(button&&(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10')){
      event.preventDefault();displayHint(button);return;
    }
    if(event.key==='Escape'&&!hint.hidden){event.preventDefault();closeHint();}
  });
  function setText(element,value){if(element.textContent!==value)element.textContent=value;}
  function showAlert(value) {
    const restoreFocus=!value&&!alert.hidden&&alert.contains(document.activeElement);
    current=value;
    if(value){
      const text=copy(), label=text[{message:3,audio:4,video:5}[value.kind]];
      if(alert.dataset.kind!==value.kind){alert.dataset.kind=value.kind;symbol.replaceChildren(icon(value.kind));}
      setText(kindLabel,label);setText(sender,value.name);setText(excerpt,value.excerpt||'');
      sender.hidden=!value.name;excerpt.hidden=!value.excerpt;open.disabled=value.busy;
      open.setAttribute('aria-label',[text[6],label,value.name,value.excerpt].filter(Boolean).join(' · '));
      close.setAttribute('aria-label',text[7]);close.title=text[7];
    }else{
      for(const element of [kindLabel,sender,excerpt])setText(element,'');
      open.removeAttribute('aria-label');delete alert.dataset.kind;
    }
    alert.hidden=!value;tools.toggleAttribute('data-quick-alert',Boolean(value));updateVisibility();
    if(restoreFocus&&root.dataset.wfAccountState==='ready'&&tools.closest('#page-dashboard.active')&&!tools.closest('[hidden],[inert]'))
      tools.querySelector('#wfMarkChatButton:not([hidden])')?.focus({preventScroll:true});
  }
  open.addEventListener('click',event=>{event.stopPropagation();Promise.resolve(current?.open()).catch(()=>{});});
  close.addEventListener('click',event=>{
    event.stopPropagation();current?.dismiss();
  });
  function updateVisibility() {
    // Chat moves between the navbar and Home; wait for the permitted centre
    // button before revealing its neighbours, including during route returns.
    const expectsChat=canOpen('chat')&&window.WFAccountAccess?.can?.('chat.view')===true;
    const waiting=expectsChat&&!tools.querySelector('#wfMarkChatButton:not([hidden])');
    const hidden = waiting||![...tools.children].some(child => child!==hint&&!child.hidden);
    if (tools.hidden !== hidden) tools.hidden = hidden;
    if(described&&(described.hidden||!tools.contains(described)))closeHint();
  }
  function sync() {
    const text = copy();
    tools.setAttribute('aria-label', text[0]);
    routes.forEach((button, index) => {
      const [name] = button.querySelector('.wf-quick-tool-copy').children;
      setText(name,jobName(button.dataset.quickRoute)||text[index + 1]);
      button.hidden = !canOpen(button.dataset.quickRoute);
    });
    // Resolve the centre shortcut in the same turn as its neighbours. Badges and
    // network activity are optional enhancements and never gate the button.
    window.WFChatEntry?.refresh?.();
    if(described)displayHint(described);
    if(current&&root.dataset.wfAccountState!=='ready')showAlert(null);
    updateVisibility();
  }
  for (const button of routes) {
    const artwork = window.WFMarkSectionIcons?.svg?.(button.dataset.quickRoute);
    const artworkSlot = button.querySelector('.wf-quick-tool-icon');
    if (artwork && artworkSlot) {
      artworkSlot.innerHTML = artwork;
      artworkSlot.dataset.markMascot=button.dataset.quickRoute;
    }
    button.addEventListener('click', () => {
      const route = button.dataset.quickRoute;
      if (canOpen(route)) window.showPage?.(route);
    });
  }
  new MutationObserver(updateVisibility).observe(tools, {childList:true, subtree:true, attributes:true, attributeFilter:['hidden']});
  new MutationObserver(sync).observe(root, {attributes:true, attributeFilter:['lang','data-wf-account-state']});
  window.addEventListener('wf-account-access-change', sync);
  window.addEventListener('wf-cloud-session-change', sync);
  window.WFHomeQuickTools=Object.freeze({showAlert});
  sync();
})();
