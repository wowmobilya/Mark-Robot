(() => {
  const tools = document.getElementById('wfHomeQuickTools');
  if (!tools) return;
  const routes = [...tools.querySelectorAll('[data-quick-route]')];
  const labels = {
    ar: ['أدوات مارك', 'مارك كاد', 'مارك ديزاينر', 'رسالة جديدة', 'مكالمة صوتية واردة', 'مكالمة فيديو واردة', 'فتح في مارك شات', 'إخفاء التنبيه'],
    en: ['Mark tools', 'Mark CAD', 'Mark Designer', 'New message', 'Incoming voice call', 'Incoming video call', 'Open in Mark Chat', 'Dismiss alert'],
    tr: ['Mark araçları', 'Mark CAD', 'Mark Designer', 'Yeni mesaj', 'Gelen sesli arama', 'Gelen görüntülü arama', 'Mark Chat’te aç', 'Bildirimi kapat'],
    fr: ['Outils Mark', 'Mark CAD', 'Mark Designer', 'Nouveau message', 'Appel vocal entrant', 'Appel vidéo entrant', 'Ouvrir dans Mark Chat', 'Masquer l’alerte'],
    ru: ['Инструменты Марк', 'Марк КАД', 'Марк Дизайнер', 'Новое сообщение', 'Входящий аудиозвонок', 'Входящий видеозвонок', 'Открыть в Марк Чате', 'Скрыть уведомление']
  };
  const specialties = {
    ar:['رسم هندسي','تصميم أثاث'],
    en:['Technical drawing','Furniture design'],
    tr:['Teknik çizim','Mobilya tasarımı'],
    fr:['Dessin technique','Design de meubles'],
    ru:['Чертежи','Дизайн мебели']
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
  let current;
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
    const hidden = ![...tools.children].some(button => !button.hidden);
    if (tools.hidden !== hidden) tools.hidden = hidden;
  }
  function sync() {
    const text = copy();
    const descriptions = specialties[root.lang.split('-')[0]] || specialties.en;
    tools.setAttribute('aria-label', text[0]);
    routes.forEach((button, index) => {
      const [name,specialty] = button.querySelector('.wf-quick-tool-copy').children;
      setText(name,text[index + 1]);
      setText(specialty,descriptions[index]);
      button.hidden = !canOpen(button.dataset.quickRoute);
    });
    if(current&&root.dataset.wfAccountState!=='ready')showAlert(null);
    updateVisibility();
  }
  for (const button of routes) {
    const artwork = window.WFMarkSectionIcons?.svg?.(button.dataset.quickRoute);
    const artworkSlot = button.querySelector('.wf-quick-tool-icon');
    if (artwork && artworkSlot) artworkSlot.innerHTML = artwork;
    button.addEventListener('click', () => {
      const route = button.dataset.quickRoute;
      if (canOpen(route)) window.showPage?.(route);
    });
  }
  new MutationObserver(updateVisibility).observe(tools, {childList:true, subtree:true, attributes:true, attributeFilter:['hidden']});
  new MutationObserver(sync).observe(root, {attributes:true, attributeFilter:['lang','data-wf-account-state']});
  window.addEventListener('wf-account-access-change', sync);
  window.addEventListener('wf-cloud-session-change', sync);
  sync();
  window.WFHomeQuickTools=Object.freeze({showAlert});
  window.WFChatEntry?.refresh?.();
})();
