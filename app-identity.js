/* Application identity is independent from the company identity on documents. */
(() => {
  'use strict';
  const DEFAULT_NAME = 'Mark Robot';
  const DEFAULT_LOGO = './assets/mark-robot-logo.svg';
  const DEFAULT_ICON = './app-icon-512.png?v=224';
  const MAX_IMAGE_LENGTH = 2100000;
  const locales = ['ar', 'en', 'tr', 'fr', 'ru'];
  const modes = ['default', 'app', 'custom'];
  const cleanName = value => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim() : '';
  function cleanImage(value) {
    if (value == null || value === '') return '';
    return typeof value === 'string' && value.length <= MAX_IMAGE_LENGTH && /^data:image\/(?:png|jpeg|webp);base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value) && value.includes(',') && value.split(',')[1] ? value : null;
  }
  function normalize(settings,language='en') {
    const raw = settings?.appIdentity || {};
    const stockName=/^ar(?:[-_]|$)/i.test(language)?'مارك ربوت':DEFAULT_NAME;
    const savedName = cleanName(raw.name);
    const legacyDefault = /^(?:infinity|إنفنتي|انفنتي)$/i.test(savedName);
    // Resolve the retired stock identity on read, including its uploaded
    // artwork. Unrelated custom identities and stored company data stay intact.
    const defaultAlias = /^(?:wow(?: furniture| mobilya)?|واو موبيليا|galeri|مارك روبوت|مارك ربوت|mark robot)$/i.test(savedName);
    const name = legacyDefault || defaultAlias ? stockName : savedName;
    const logo = legacyDefault ? '' : cleanImage(raw.logo) || '';
    const installIcon = legacyDefault ? '' : cleanImage(raw.installIcon) || '';
    let installIconMode = !legacyDefault && modes.includes(raw.installIconMode) ? raw.installIconMode : 'default';
    if (installIconMode === 'custom' && !installIcon) installIconMode = 'default';
    return { version: 1, name: name && name.length <= 60 ? name : stockName, logo, installIcon, installIconMode };
  }
  function validate(input) {
    const name = cleanName(input?.name);
    if (!name || name.length > 60) throw new Error('nameRequired');
    const logo = cleanImage(input?.logo), installIcon = cleanImage(input?.installIcon);
    if (logo === null || installIcon === null) throw new Error('imageInvalid');
    if (!modes.includes(input?.installIconMode)) throw new Error('iconMode');
    if (input.installIconMode === 'custom' && !installIcon) throw new Error('iconRequired');
    return { version: 1, name, logo, installIcon, installIconMode: input.installIconMode };
  }
  function validateFile(file) {
    if (!file || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('imageType');
    if (!Number.isFinite(file.size) || file.size <= 0 || file.size > 5 * 1024 * 1024) throw new Error('imageSize');
  }
  function sources(identity) {
    return { logo: identity.logo || DEFAULT_LOGO, icon: identity.installIconMode === 'app' ? identity.logo || DEFAULT_LOGO : identity.installIconMode === 'custom' ? identity.installIcon || DEFAULT_ICON : DEFAULT_ICON };
  }
  function createManager({ getState, read, write, language=()=>'en' }) {
    let pending = false;
    return {
      get busy() { return pending; },
      current: () => normalize(getState().settings,language()),
      async save(input) {
        if (pending) throw new Error('busy');
        const payload = validate(input);
        pending = true;
        try {
          const stored = await read();
          const base = { ...getState().settings, ...(stored || {}) };
          await write({ ...base, id: 'main', appIdentity: payload });
          // Publish only this preference after the storage transaction commits.
          // Invoices, company name/logo and other settings remain their owners'.
          getState().settings.appIdentity = payload;
          return payload;
        } finally { pending = false; }
      }
    };
  }
  const core = { DEFAULT_NAME, DEFAULT_LOGO, DEFAULT_ICON, MAX_IMAGE_LENGTH, cleanName, cleanImage, normalize, validate, validateFile, sources, createManager };
  if (typeof module === 'object' && module.exports) module.exports = core;
  if (typeof document === 'undefined' || window.WFAppIdentity) return;
  // Old preference records can still be read in backups. An installed platform
  // surface always uses its own published brand; a company logo belongs on its documents.
  const locale=()=>document.documentElement.lang||'ar';
  function current(){return {...normalize({},locale()),...(window.WFAndroidEdition?{name:window.WFAndroidEdition.name()}:window.WFBusinessApp?{name:window.WFBusinessRoutes.name(window.WFBusinessApp)}:window.WFMarkChatApp?{name:window.WOWChatBrand?.name(locale())||'WOW CHAT'}:{})};}
  const ui={
    ar:['هوية التطبيق والتثبيت','ثبّت مارك ربوت','يُضبط اسم الشركة وشعار مستنداتها من إعدادات الشركة.'],
    en:['App identity and installation','Install Mark Robot','Set your company name and document logo in company settings.'],
    tr:['Uygulama kimliği ve yükleme','Mark Robot’u yükle','Şirket adını ve belge logosunu şirket ayarlarında düzenleyin.'],
    fr:['Identité et installation','Installer Mark Robot','Le nom de votre entreprise et le logo de ses documents se règlent dans ses paramètres.'],
    ru:['Оформление и установка','Установить Mark Robot','Название компании и логотип документов задаются в настройках компании.']
  };
  window.WOWChatBrand?.localize?.(ui);
  const el=(tag,cls)=>{const node=document.createElement(tag);if(cls)node.className=cls;return node;};
  const workspace=document.querySelector('#page-settings .wf-settings-workspace'),tabs=workspace?.querySelector('.tabs'),content=workspace?.querySelector('.wf-settings-content');
  let label,info,app,install,chat;
  if(tabs&&content&&!window.WFMarkChatApp){
    const tab=el('button','tab-btn');tab.type='button';tab.id='wf-settings-tab-app-identity';tab.setAttribute('onclick',"switchTab('app-identity')");tab.setAttribute('aria-controls','stab-app-identity');
    const mark=el('img','wf-app-identity-mark');mark.src=window.WOWChatBrand?.icon||(window.WFBusinessApp?'/'+window.WFBusinessApp+'/icon-192.png':DEFAULT_LOGO);mark.alt='';mark.width=34;mark.height=34;label=el('span');tab.append(mark,label);tabs.append(tab);
    const panel=el('section','wf-app-identity-settings');panel.id='stab-app-identity';panel.style.display='none';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',tab.id);
    info=el('p');app=el('h3');install=el('button','wf-app-identity-secondary');install.type='button';install.onclick=()=>window.WFInstallGuide?.open?.(install);
    chat=el('span');panel.append(app,info,install,chat);content.append(panel);
  }
  function apply(){
    const identity=current(),words=ui[locale()]||ui.en;
    if(label){label.textContent=words[0];app.textContent=identity.name;info.textContent=words[2];install.textContent=window.WFBusinessApp||window.WOWChatBrand?.standalone?identity.name:words[1];install.hidden=window.wfInstallIdentity?.status?.().installed===true;
      if(window.WFMarkChatInstall)chat.replaceChildren(window.WFMarkChatInstall.button(locale()));}
    if(window.WFMarkChatApp)return;
    document.documentElement.classList.add('wf-app-identity-active');
    if(document.title!==identity.name)document.title=identity.name;
    for(const id of ['wfSidebarLogo','about-app-logo']){const image=document.getElementById(id);const icon=window.WFAndroidEdition?.icon|| (window.WFBusinessApp?'/'+window.WFBusinessApp+'/icon-192.png':DEFAULT_LOGO);if(image&&image.getAttribute('src')!==icon)image.setAttribute('src',icon);}
    for(const selector of ['#wfSidebarBrand > strong','.navbar .wf-nav-wordmark > bdi','#stab-about .wf-about-identity h2']){
      const host=document.querySelector(selector);if(!host)continue;
      if(host.textContent!==identity.name)host.textContent=identity.name;host.dir='auto';host.title=identity.name;
    }
    window.wfInstallIdentity?.apply?.({})?.catch?.(()=>{});
  }
  window.WFAppIdentity=Object.freeze({apply,current,sources:()=>sources(current()),getSettingsActions:()=>null});
  for(const host of [document.getElementById('wfSidebarBrand'),document.querySelector('#stab-about .wf-about-identity')]){
    if(host)new MutationObserver(apply).observe(host,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['src']});
  }
  new MutationObserver(apply).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  window.addEventListener('load',apply,{once:true});apply();
})();
