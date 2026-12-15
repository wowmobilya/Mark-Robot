/* WOW Admin shell: presentation and local-only controls, never business authorization. */
(() => {
  'use strict';
  const doc=document,html=doc.documentElement,header=doc.querySelector('main > header');
  if(!header)return;
  const words={
    ar:{menu:'القائمة الجانبية',close:'إغلاق القائمة',nav:'أقسام الإدارة',quick:'أدوات سريعة',theme:'تبديل المظهر',density:'حجم الواجهة',compact:'مضغوط',comfortable:'مريح',search:'بحث في شركات هذه الصفحة',filter:'حالة الشركة',all:'كل الحالات',active:'نشطة',suspended:'موقوفة',results:'شركات ظاهرة',empty:'لا توجد شركات مطابقة في هذه الصفحة',page:'في الصفحة الحالية'},
    en:{menu:'Side menu',close:'Close menu',nav:'Administration sections',quick:'Quick tools',theme:'Toggle appearance',density:'Interface size',compact:'Compact',comfortable:'Comfortable',search:'Search companies on this page',filter:'Company status',all:'All statuses',active:'Active',suspended:'Suspended',results:'Showing companies',empty:'No matching companies on this page',page:'On the current page'},
    tr:{menu:'Yan menü',close:'Menüyü kapat',nav:'Yönetim bölümleri',quick:'Hızlı araçlar',theme:'Görünümü değiştir',density:'Arayüz boyutu',compact:'Kompakt',comfortable:'Rahat',search:'Bu sayfadaki şirketleri ara',filter:'Şirket durumu',all:'Tüm durumlar',active:'Aktif',suspended:'Askıda',results:'Gösterilen şirketler',empty:'Bu sayfada eşleşen şirket yok',page:'Geçerli sayfada'},
    fr:{menu:'Menu latéral',close:'Fermer le menu',nav:'Sections administrateur',quick:'Accès rapide',theme:'Changer le thème',density:'Taille de l’interface',compact:'Compact',comfortable:'Confortable',search:'Rechercher sur cette page',filter:'Statut',all:'Tous les statuts',active:'Active',suspended:'Suspendue',results:'Sociétés affichées',empty:'Aucune société correspondante sur cette page',page:'Sur la page actuelle'},
    ru:{menu:'Боковое меню',close:'Закрыть меню',nav:'Разделы управления',quick:'Быстрые действия',theme:'Сменить тему',density:'Размер интерфейса',compact:'Компактный',comfortable:'Обычный',search:'Поиск компаний на странице',filter:'Статус компании',all:'Все статусы',active:'Активна',suspended:'Приостановлена',results:'Показано компаний',empty:'На этой странице нет совпадений',page:'На текущей странице'}
  };
  const create=(tag,className,text)=>{const el=doc.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;};
  const pref=()=>window.WFPlatformPreferences;
  const readDensity=()=>{try{const value=localStorage.getItem('wow.platform.density');if(['compact','comfortable'].includes(value))return value;}catch{}
    return matchMedia('(max-width:1024px)').matches?'compact':'comfortable';};
  let density=readDensity(),nav=null,resizeObserver=null,navObserver=null;
  let language=()=>words[doc.getElementById('lang')?.value]||words.ar;
  let preferenceHosts=[];
  const button=create('button','platform-menu-button');
  button.type='button';button.id='platformMenuButton';button.hidden=true;
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  button.setAttribute('aria-controls','platformSideDrawer');button.setAttribute('aria-expanded','false');
  header.prepend(button);
  const themeButton=create('button','platform-theme-button');
  themeButton.type='button';themeButton.id='platformThemeToggle';themeButton.hidden=false;
  themeButton.setAttribute('aria-label',words.ar.theme);
  header.querySelector('.platform-preferences')?.append(themeButton);
  const backdrop=create('div','platform-drawer-backdrop');backdrop.hidden=true;
  const drawer=create('aside','platform-side-drawer');drawer.id='platformSideDrawer';
  drawer.hidden=true;drawer.inert=true;drawer.setAttribute('role','dialog');drawer.setAttribute('aria-modal','true');
  drawer.setAttribute('aria-labelledby','platformDrawerTitle');
  doc.body.append(backdrop,drawer);
  const main=header.closest('main');
  let mainWasInert=false,drawerWatcher=null;
  const orbit=create('span','platform-nav-orbit'),dockSurface=create('span','platform-nav-surface');
  orbit.setAttribute('aria-hidden','true');dockSurface.setAttribute('aria-hidden','true');
  const setDensity=value=>{
    if(!['compact','comfortable'].includes(value))return;
    density=value;html.dataset.adminDensity=value;
    try{localStorage.setItem('wow.platform.density',value);}catch{}
    for(const root of preferenceHosts){for(const item of root.querySelectorAll('[data-platform-density]'))
      item.setAttribute('aria-pressed',String(item.dataset.platformDensity===density));}
  };
  html.dataset.adminDensity=density;
  const appearance=()=>pref()?.getAppearance?.()||{effective:html.dataset.theme||'light'};
  function updateAppearance(){
    const current=appearance(),dark=current.effective==='dark';
    themeButton.textContent='';themeButton.dataset.icon=dark?'sun':'moon';
    themeButton.setAttribute('aria-label',language().theme);
    themeButton.setAttribute('aria-pressed',String(dark));
    for(const item of drawer.querySelectorAll('.platform-drawer-theme')){
      const icon=create('span','platform-theme-button');icon.setAttribute('aria-hidden','true');
      icon.dataset.icon=themeButton.dataset.icon;
      item.replaceChildren(icon,create('span','',language().theme));
      item.setAttribute('aria-pressed',String(dark));
    }
  }
  themeButton.addEventListener('click',()=>pref()?.toggleTheme?.());
  doc.addEventListener('wf-platform-appearance-changed',updateAppearance);
  function densityPicker(){
    const w=language(),wrap=create('section','platform-density-widget'),label=create('strong','',w.density);
    const controls=create('div','platform-density-buttons');
    for(const value of ['compact','comfortable']){
      const item=create('button','platform-density-choice',w[value]);
      item.type='button';item.dataset.platformDensity=value;
      item.setAttribute('aria-pressed',String(density===value));
      item.addEventListener('click',()=>setDensity(value));
      controls.append(item);
    }
    wrap.append(label,controls);return wrap;
  }
  function close(){
    if(drawer.hidden)return;
    drawerWatcher?.destroy();drawerWatcher=null;
    drawer.inert=true;drawer.hidden=true;backdrop.hidden=true;html.classList.remove('platform-drawer-open');
    main.inert=mainWasInert;
    button.setAttribute('aria-expanded','false');
    button.focus({preventScroll:true});
  }
  function open(){
    if(button.hidden||!drawer.hidden)return;
    mainWasInert=main.inert;
    main.inert=true;
    drawer.hidden=false;drawer.inert=false;backdrop.hidden=false;
    drawer.scrollTop=0;
    html.classList.add('platform-drawer-open');button.setAttribute('aria-expanded','true');
    // Android Back should dismiss the drawer without adding a duplicate route.
    if(window.CloseWatcher){
      drawerWatcher=new window.CloseWatcher();
      drawerWatcher.addEventListener('close',close,{once:true});
    }
    drawer.querySelector('.platform-drawer-close')?.focus({preventScroll:true});
  }
  button.addEventListener('click',()=>drawer.hidden?open():close());
  backdrop.addEventListener('click',close);
  drawer.addEventListener('focusin',event=>{
    if(event.target!==drawer&&event.target.matches(':focus-visible')){
      event.target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
  });
  drawer.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();close();return;}
    if(event.key!=='Tab')return;
    const focusables=[...drawer.querySelectorAll('button:not([disabled]),a[href],input:not([disabled])')]
      .filter(node=>node.getClientRects().length);
    const first=focusables[0],last=focusables.at(-1);
    if(!first)return;
    if(event.shiftKey&&doc.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&doc.activeElement===last){event.preventDefault();first.focus();}
  });
  function buildDrawer(links){
    const w=language();
    drawer.replaceChildren();
    const top=create('header','platform-drawer-head');
    const identity=create('div','platform-drawer-identity');
    const icon=create('img');icon.src='admin-icon-192.png';icon.alt='';icon.width=42;icon.height=42;
    const heading=create('strong','', doc.title);
    identity.append(icon,heading);
    const closeButton=create('button','platform-drawer-close','×');closeButton.type='button';closeButton.setAttribute('aria-label',w.close);closeButton.addEventListener('click',close);
    top.append(identity,closeButton);drawer.append(top);
    const label=create('h2','',w.nav),navLinks=create('nav','platform-drawer-links');
    label.id='platformDrawerTitle';
    navLinks.setAttribute('aria-label',w.nav);
    const operations={ar:'التشغيل والدعم',en:'Operations and support',tr:'İşletim ve destek',fr:'Exploitation et assistance',ru:'Работа и поддержка'};
    for(const key of ['home','companies','plans','calls','support','settings']){
      const source=links[key];
      if(key==='calls')navLinks.append(create('h2','',operations[doc.documentElement.lang]||operations.en));

      const link=create('a','platform-drawer-link');
      link.href='#'+key;link.dataset.section=key;
      const mark=create('span','platform-drawer-icon');
      mark.setAttribute('aria-hidden','true');
      const url=getComputedStyle(source).getPropertyValue('--section-icon');
      if(url)mark.style.setProperty('--admin-nav-icon',url);
      window.WFAdminEmoji?.route(mark,key);
      link.append(mark,create('span','',source.textContent));
      link.addEventListener('click',close);navLinks.append(link);
    }
    if(window.WFTilawaHub){
      const link=create('a','platform-drawer-link'),mark=create('span','platform-drawer-icon');
      link.href='#tilawa';link.dataset.section='tilawa';mark.setAttribute('aria-hidden','true');
      window.WFAdminEmoji?.art(mark,'moon');
      link.append(mark,create('span','',WFTilawaHub.title(doc.documentElement.lang)));
      link.addEventListener('click',close);navLinks.append(link);
    }
    drawer.append(label,navLinks,create('h2','',w.quick));
    const quick=create('div','platform-drawer-quick');
    const theme=create('button','platform-drawer-theme');theme.type='button';
    theme.addEventListener('click',()=>pref()?.toggleTheme?.());
    quick.append(theme);
    if(pref()?.showLanguage){
      const pick=create('button','platform-drawer-language');pick.type='button';
      pick.dataset.adminLanguageTrigger='';pref().showLanguage(pick);
      pick.addEventListener('click',()=>{close();pref().openLanguageDialog(button);});
      quick.prepend(pick);
    }
    drawer.append(quick);
    const footer=create('footer','platform-drawer-footer');
    const developerText={
      ar:['برمجة وتطوير','م. معتز بالله حاج شعبان'],
      en:['Programming & development','Eng. Mutez Billah Haj Shaban'],
      tr:['Programlama ve geliştirme','Müh. Mutez Billah Haj Shaban'],
      fr:['Programmation et développement','Ing. Mutez Billah Haj Shaban'],
      ru:['Программирование и разработка','Инженер Мутаз Биллах Хадж Шаабан']
    }[doc.getElementById('lang')?.value]||['Programming & development','Eng. Mutez Billah Haj Shaban'];
    const developer=create('button','platform-drawer-developer');
    developer.type='button';
    developer.setAttribute('aria-label',developerText.join(' · '));
    developer.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="15" rx="2.5"/><path d="m9 9-2 2.5L9 14m6-5 2 2.5-2 2.5M8 22h8m-4-3v3"/></svg>';
    const developerCopy=create('span','platform-drawer-developer-copy');
    // Same label/name hierarchy as the original #wfDevCredit in the company sidebar.
    developerCopy.append(create('small','',developerText[0]),create('b','',developerText[1]));
    developer.append(developerCopy);
    developer.addEventListener('click',()=>{close();window.WFPlatformDeveloper?.open();});
    const signout=create('button','platform-drawer-signout',
      ({ar:'تسجيل الخروج',en:'Sign out',tr:'Çıkış yap',fr:'Se déconnecter',ru:'Выйти'})[doc.getElementById('lang')?.value]||'Sign out');
    signout.type='button';window.WFAdminEmoji?.mark(signout,'logout');
    signout.addEventListener('click',()=>{close();void window.WFPlatformLogout?.();});
    // Match the original WOW company application's sidebar: programmer credit is the final item.
    footer.append(signout);drawer.append(footer,developer);
    updateAppearance();syncDrawerActive();
  }
  function syncDrawerActive(){
    const current=location.hash.startsWith('#tilawa/')?'tilawa':location.hash.startsWith('#company/')?'companies':location.hash.slice(1)||'home';
    for(const item of drawer.querySelectorAll('.platform-drawer-link')){
      if(item.dataset.section===current)item.setAttribute('aria-current','page');
      else item.removeAttribute('aria-current');
    }
  }
  let lastOrbit=null;
  function positionOrbit(){
    if(!nav||!nav.isConnected)return;
    const active=nav.querySelector('.platform-section-link[aria-current="page"]');
    const mobile=matchMedia('(max-width:1024px)').matches;
    const rect=mobile&&active?.getBoundingClientRect();
    const visible=rect&&rect.width>0;
    nav.toggleAttribute('data-active-orbit',!!visible);orbit.hidden=!visible;
    if(!visible){lastOrbit=null;return;}
    const navLeft=nav.getBoundingClientRect().left;
    const center=rect.left+rect.width/2-navLeft;
    const previous=lastOrbit?.nav===nav&&lastOrbit.active!==active?orbit.getBoundingClientRect():null;
    nav.style.setProperty('--admin-nav-x',Math.round(center*10)/10+'px');
    orbit.style.setProperty('--admin-orbit-icon',getComputedStyle(active).getPropertyValue('--section-icon'));
    window.WFAdminEmoji?.route(orbit,active.getAttribute('href')?.slice(1));
    if(previous?.width){
      window.WFNavigationMotion?.moveDockMarker(orbit,previous.left+previous.width/2-navLeft-center);
    }
    lastOrbit={nav,active};
  }
  let orbitFrame=null;
  function queueOrbit(){
    if(!nav||orbitFrame!==null)return;
    orbitFrame=requestAnimationFrame(()=>{
      orbitFrame=null;
      positionOrbit();
    });
  }
  window.addEventListener('resize',queueOrbit,{passive:true});
  window.visualViewport?.addEventListener('resize',queueOrbit,{passive:true});
  window.addEventListener('hashchange',()=>{close();syncDrawerActive();queueOrbit();});
  let directoryObserver,stopHome;
  function mountOverview(companies,state){
    directoryObserver?.disconnect();directoryObserver=null;
    const cards=[...companies.querySelectorAll(':scope > .platform-company-card')];
    if(!cards.length)return;
    const w=language(),outer=create('section','platform-company-overview');
    const locale=doc.documentElement.lang||'ar';
    const filterWords={
      ar:['طلبات موافقة المالك','اشتراك منتهٍ','حالات قيد التحقق أو غير متاحة'],
      en:['Owner approval requested','Subscription expired','Unverified statuses'],
      tr:['Sahip onayı bekliyor','Aboneliği sona erdi','Doğrulanmamış durumlar'],
      fr:['Approbation du propriétaire en attente','Abonnement expiré','Statuts non vérifiés'],
      ru:['Ожидает одобрения владельца','Подписка истекла','Непроверенные статусы']
    }[locale]||['Owner approval requested','Subscription expired','Unverified statuses'];
    const tools=create('div','platform-overview-tools');
    const searchLabel=create('label','platform-overview-search'),search=create('input');
    search.type='search';search.autocomplete='off';search.placeholder=w.search;search.setAttribute('aria-label',w.search);
    searchLabel.append(search);
    const filterLabel=create('label','platform-overview-status'),filter=create('select');
    filter.setAttribute('aria-label',w.filter);
    const groups={
      ar:['حالة الشركة','حساب المالك','الاشتراك'],en:['Company access','Owner account','Subscription'],
      tr:['Şirket erişimi','Sahip hesabı','Abonelik'],fr:['Accès de la société','Compte propriétaire','Abonnement'],
      ru:['Доступ компании','Учётная запись владельца','Подписка']
    }[locale]||['Company access','Owner account','Subscription'];
    const all=create('option','',w.all);all.value='all';filter.append(all);
    for(const [label,items] of [[groups[0],[['active',w.active],['suspended',w.suspended]]],
      [groups[1],[['awaiting_approval',filterWords[0]]]],[groups[2],[['expired',filterWords[1]],
        ['soon',({ar:'ينتهي خلال ٣ أيام',en:'Under 3 days left',fr:'Moins de 3 jours',tr:'3 günden az',ru:'Менее 3 дней'})[locale]],
        ['missing',({ar:'بلا اشتراك',en:'No subscription',fr:'Sans abonnement',tr:'Abonelik yok',ru:'Без подписки'})[locale]]]]]){
      const group=create('optgroup');group.label=label;
      for(const [value,text] of items){const option=create('option','',text);option.value=value;group.append(option);}
      filter.append(group);
    }
    filterLabel.append(filter);tools.append(searchLabel,filterLabel);
    const stats=create('p','platform-overview-count'),empty=create('p','platform-overview-empty',w.empty);
    empty.hidden=true;
    const normalize=value=>value.toLocaleLowerCase(locale).normalize('NFD')
      .replace(/[\p{M}ـ]/gu,'').replace(/ى/g,'ي');
    const entries=cards.map(card=>({
      card,
      name:normalize(card.querySelector('.platform-company-name')?.textContent||''),
      status:card.dataset.companyStatus
    }));
    const subscriptionFilter=()=>['expired','soon','missing'].includes(filter.value);
    const apply=()=>{
      const terms=normalize(search.value).trim().split(/\s+/),kind=filter.value;
      let visible=0,unverified=0;
      for(const {card,name,status} of entries){
        if(card.parentElement!==companies)continue;
        const matches=terms.every(term=>name.includes(term));
        let current=status;
        if(kind==='awaiting_approval')current=card.querySelector('[data-link-state]')?.dataset.linkState;
        if(subscriptionFilter())current=card.querySelector('.wf-subscription-clock')?.dataset.state;
        if(matches&&[undefined,'checking','unknown','unavailable'].includes(current))unverified++;
        const show=matches&&(kind==='all'||kind===current);
        card.hidden=!show;if(show)visible++;
      }
      stats.textContent=w.results+': '+visible+' / '+cards.length+' · '+w.page;
      if(unverified&&(filter.value==='awaiting_approval'||subscriptionFilter()))stats.textContent+=' · '+filterWords[2]+' '+unverified;
      empty.hidden=visible!==0||unverified!==0;
    };
    search.addEventListener('input',apply);
    filter.addEventListener('change',()=>{
      if(filter.value==='awaiting_approval'){
        for(const {card} of entries){
          const state=card.querySelector('[data-link-state]')?.dataset.linkState;
          if(card.parentElement===companies&&['checking','unknown'].includes(state))card.querySelector('.platform-company-refresh')?.click();
        }
      }
      apply();
    });
    directoryObserver=new MutationObserver(()=>{
      if(filter.value==='awaiting_approval'||subscriptionFilter())apply();
    });
    directoryObserver.observe(companies,{subtree:true,attributes:true,attributeFilter:['data-link-state','data-state']});
    outer.append(tools,stats,empty);
    const panel=companies.querySelector('.platform-create-panel');
    if(panel)panel.after(outer);else companies.prepend(outer);
    apply();
  }
  function mount({state,companies,menu,links,preferences,home,nav:accountBar,companyRows,titles}){
    stopHome?.();
    button.hidden=themeButton.hidden=false;header.classList.add('platform-authenticated');
    button.setAttribute('aria-label',language().menu);
    button.title=language().menu;
    close();
    navObserver?.disconnect();resizeObserver?.disconnect();
    nav=menu;
    for(const [route,link] of Object.entries(links)){
      const mask=window.WFMarkSectionIcons?.mask(route);
      if(mask)link.style.setProperty('--section-icon',mask);
    }
    orbit.hidden=true;nav.append(dockSurface,orbit);
    navObserver=new MutationObserver(queueOrbit);
    navObserver.observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});
    if(typeof ResizeObserver!=='undefined'){
      resizeObserver=new ResizeObserver(queueOrbit);
      resizeObserver.observe(nav);
      for(const child of nav.querySelectorAll('.platform-section-link'))resizeObserver.observe(child);
    }
    buildDrawer(links);
    if(preferences){
      const control=densityPicker();
      preferences.append(control);
      preferenceHosts=[preferences];
    }else preferenceHosts=[];
    mountOverview(companies,state);
    stopHome=home&&window.WFPlatformApps?.mountHome({home,companies,rows:state.companies,links,nav:accountBar,companyRows,titles,lang:html.lang});
    updateAppearance();queueOrbit();
  }
  function reset(){
    stopHome?.();stopHome=null;
    directoryObserver?.disconnect();directoryObserver=null;
    close();button.hidden=true;themeButton.hidden=false;
    header.classList.remove('platform-authenticated');
    updateAppearance();
    navObserver?.disconnect();navObserver=null;
    resizeObserver?.disconnect();resizeObserver=null;
    cancelAnimationFrame(orbitFrame);orbitFrame=null;
    nav=null;preferenceHosts=[];
  }
  updateAppearance();
  function updateLanguage(links){
    button.setAttribute('aria-label',language().menu);button.title=language().menu;
    buildDrawer(links);updateAppearance();queueOrbit();
    if(!drawer.hidden)drawer.querySelector('.platform-drawer-close')?.focus({preventScroll:true});
  }
  window.WFPlatformShell=Object.freeze({mount,reset,updateLanguage});
})();
