(() => {
  'use strict';
  const doc=document,html=doc.documentElement;
  const language=doc.getElementById('lang');
  if(!language)return;
  const options={ar:'العربية',en:'English',tr:'Türkçe',fr:'Français',ru:'Русский'};
  const themes=['system','light','dark'];
  // Same bundled artwork as the WOW CHAT launcher. Independent of OS emoji fonts.
  const flags={
    ar:'<svg class="wf-flag" width="32" height="22" viewBox="0 0 32 22" aria-hidden="true" focusable="false"><path fill="#19854a" d="M0 0h32v7.33H0z"/><path fill="#fff" d="M0 7.33h32v7.34H0z"/><path fill="#111" d="M0 14.67h32V22H0z"/><g fill="#c42828"><path d="M7 8.4l.6 1.8h1.9l-1.55 1.1.6 1.8L7 12l-1.55 1.1.6-1.8-1.55-1.1h1.9z"/><path d="M16 8.4l.6 1.8h1.9l-1.55 1.1.6 1.8L16 12l-1.55 1.1.6-1.8-1.55-1.1h1.9z"/><path d="M25 8.4l.6 1.8h1.9l-1.55 1.1.6 1.8L25 12l-1.55 1.1.6-1.8-1.55-1.1h1.9z"/></g></svg>',
    tr:'<svg class="wf-flag" width="32" height="22" viewBox="0 0 32 22" aria-hidden="true" focusable="false"><path fill="#e30a17" d="M0 0h32v22H0z"/><circle cx="12" cy="11" r="6" fill="#fff"/><circle cx="13.7" cy="11" r="4.8" fill="#e30a17"/><path fill="#fff" d="m19 7.2.8 2.5h2.6l-2.1 1.5.8 2.5-2.1-1.5-2.1 1.5.8-2.5-2.1-1.5h2.6z"/></svg>',
    en:'<svg class="wf-flag" width="32" height="22" viewBox="0 0 32 22" aria-hidden="true" focusable="false"><path fill="#012169" d="M0 0h32v22H0z"/><path stroke="#fff" stroke-width="5" d="M0 0l32 22M32 0 0 22"/><path stroke="#c8102e" stroke-width="2" d="M0 0l32 22M32 0 0 22"/><path stroke="#fff" stroke-width="7" d="M16 0v22M0 11h32"/><path stroke="#c8102e" stroke-width="4" d="M16 0v22M0 11h32"/></svg>',
    fr:'<svg class="wf-flag" width="32" height="22" viewBox="0 0 32 22" aria-hidden="true" focusable="false"><path fill="#002395" d="M0 0h11v22H0z"/><path fill="#fff" d="M11 0h10v22H11z"/><path fill="#ed2939" d="M21 0h11v22H21z"/></svg>',
    ru:'<svg class="wf-flag" width="32" height="22" viewBox="0 0 32 22" aria-hidden="true" focusable="false"><path fill="#fff" d="M0 0h32v7.34H0z"/><path fill="#0039a6" d="M0 7.34h32v7.33H0z"/><path fill="#d52b1e" d="M0 14.67h32V22H0z"/></svg>'
  };
  const languages=Object.keys(flags).map(id=>({id,name:options[id]}));
  function flag(id=locale){
    const el=make('span','platform-language-choice-flag');
    el.innerHTML=flags[Object.hasOwn(flags,id)?id:'en'];
    return el;
  }
  function showLanguage(trigger){
    const name=make('span','',options[locale]);name.lang=locale;name.dir='auto';
    trigger.replaceChildren(flag(),name);
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.setAttribute('aria-controls','platform-language-dialog');
    trigger.setAttribute('aria-label',dialogLabels[locale][0]+' · '+options[locale]);
  }
  const dialogLabels={
    ar:['لغة البرنامج','اختر لغة الواجهة','اختر لغتك، وسيُحدَّث البرنامج فورًا.','إغلاق','اللغة الحالية'],
    en:['App language','Choose your language','Choose a language to update the interface instantly.','Close','Current language'],
    tr:['Uygulama dili','Dilini seç','Arayüz dilini anında değiştirmek için bir dil seç.','Kapat','Geçerli dil'],
    fr:['Langue de l’application','Choisir une langue','Choisissez la langue de l’interface.','Fermer','Langue actuelle'],
    ru:['Язык приложения','Выберите язык','Выберите язык интерфейса.','Закрыть','Текущий язык']
  };
  const labels={
    ar:['اللغة','المظهر','حسب الجهاز','فاتح','داكن'],
    en:['Language','Appearance','Use device setting','Light','Dark'],
    tr:['Dil','Görünüm','Cihaz ayarı','Açık','Koyu'],
    fr:['Langue','Apparence','Selon l’appareil','Clair','Sombre'],
    ru:['Язык','Оформление','Как на устройстве','Светлое','Тёмное']
  };
  const media=window.matchMedia('(prefers-color-scheme: dark)');
  const key='wow.platform.theme';
  const accentKey='wow.platform.accent', nativeAccentKey='wow.platform.nativeAccent';
  const accents=['logo','blue','teal','green','amber','slate'];
  const accentNames={
    en:["Button color","Logo color","Blue","Teal","Green","Amber","Slate"],
    ar:["لون الأزرار","لون الشعار","أزرق","فيروزي","أخضر","كهرماني","رمادي"],
    fr:["Couleur des boutons","Logo","Bleu","Turquoise","Vert","Ambre","Ardoise"],
    tr:["Düğme rengi","Logo rengi","Mavi","Turkuaz","Yeşil","Kehribar","Arduvaz"],
    ru:["Цвет кнопок","Цвет логотипа","Синий","Бирюзовый","Зелёный","Янтарный","Серый"]
  };
  let languageDialog=null,lastTrigger=null,returnToSettings=false;
  // A language change remounts Settings after an asynchronous directory read.
  // Do not steal focus after the user has already moved on.
  const clearReturn=()=>{returnToSettings=false;};
  doc.addEventListener('pointerdown',clearReturn,true);
  doc.addEventListener('keydown',clearReturn,true);
  window.addEventListener('pagehide',clearReturn);
  const languageButtons=new Map();
  const make=(tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;if(text!=null)node.textContent=text;return node;};
  function read(name){try{return localStorage.getItem(name);}catch{return null;}}
  function save(name,value){try{localStorage.setItem(name,value);}catch{/* The selected value still applies for this visit. */}}
  const launchURL=new URL(location.href);
  const launcherLanguage=launchURL.searchParams.get('adminLang');
  const launcherTheme=launchURL.searchParams.get('adminTheme');
  const launcherAccent=launchURL.searchParams.get('adminAccent');
  const revision=launchURL.searchParams.get('adminAccentRev');
  const selection=/^[1-9]\d{0,15}$/.test(revision||'')?launcherAccent+'@'+revision:launcherAccent;
  // Only a new launcher choice should replace a color chosen later in this browser.
  let accent=read(accentKey);
  if(/^[1-9]\d{0,7}$/.test(launchURL.searchParams.get('adminNative')||'')&&accents.includes(launcherAccent)&&
      (selection!==read(nativeAccentKey)||!accents.includes(accent))){
    accent=launcherAccent;save(accentKey,accent);save(nativeAccentKey,selection);
  }
  if(!accents.includes(accent))accent='logo';
  if(launchURL.searchParams.has('adminLang')||launchURL.searchParams.has('adminTheme')||launcherAccent!==null||revision!==null){
    launchURL.searchParams.delete('adminAccent');
    launchURL.searchParams.delete('adminAccentRev');
    launchURL.searchParams.delete('adminLang');
    launchURL.searchParams.delete('adminTheme');
    history.replaceState(history.state,'',launchURL.pathname+launchURL.search+launchURL.hash);
  }
  const savedLanguage=Object.hasOwn(options,launcherLanguage)?launcherLanguage:read('wf_lang');
  if(savedLanguage===launcherLanguage&&launcherLanguage)save('wf_lang',launcherLanguage);
  const deviceLanguage=([...(navigator.languages||[]),navigator.language||''].filter(Boolean)
    .map(value=>String(value).toLowerCase().split('-')[0]).find(value=>Object.hasOwn(options,value)))||'en';
  // Only the same-origin owner setup dialog inherits its host. An ordinary
  // browser invitation still uses that visitor's own language preference.
  const parentShell=launchURL.searchParams.has('setup')&&window.frameElement?.wfOwnerSetup
    ?window.frameElement.ownerDocument.documentElement:null;
  let locale=Object.hasOwn(options,parentShell?.lang)?parentShell.lang:
    Object.hasOwn(options,savedLanguage)?savedLanguage:deviceLanguage;
  if(themes.includes(launcherTheme))save(key,launcherTheme);
  const primaryTheme=read('wf_theme'),savedTheme=themes.includes(launcherTheme)?launcherTheme:read(key);
  let theme=themes.includes(savedTheme)?savedTheme:['light','dark'].includes(primaryTheme)?primaryTheme:'system';
  if(['dark','light'].includes(parentShell?.dataset.theme))theme=parentShell.dataset.theme;
  function syncAccent(scope){
    html.dataset.adminAccent=accent;
    const [title,...names]=accentNames[locale];
    for(const group of scope.querySelectorAll('.platform-accent-picker')){
      group.querySelector('legend').textContent=title;
      for(const input of group.querySelectorAll('input')){
        input.checked=input.value===accent;
        input.nextElementSibling.textContent=names[accents.indexOf(input.value)];
      }
    }
  }
  function sync(scope=doc){
    html.lang=locale;html.dir=locale==='ar'?'rtl':'ltr';language.value=locale;
    const strings=labels[locale];
    language.setAttribute('aria-label',strings[0]);
    const effective=theme==='system'?(media.matches?'dark':'light'):theme;
    html.dataset.theme=effective;html.style.colorScheme=effective;
    syncAccent(scope);
    const browserBar=doc.querySelector('meta[name="theme-color"]');
    const background=getComputedStyle(html).getPropertyValue('--bg').trim();
    if(browserBar&&background)browserBar.content=background;
    for(const pick of scope.querySelectorAll('[data-admin-pref="language"]'))pick.value=locale;
    for(const pick of scope.querySelectorAll('#platformTheme,[data-admin-pref="theme"]')){
      pick.value=theme;pick.setAttribute('aria-label',strings[1]);
      for(const opt of pick.options){const i=themes.indexOf(opt.value);if(i>=0)opt.textContent=strings[i+2];}
    }
    for(const span of scope.querySelectorAll('[data-admin-pref-label]'))span.textContent=strings[span.dataset.adminPrefLabel==='language'?0:1];
    for(const trigger of scope.querySelectorAll('[data-admin-language-trigger]'))showLanguage(trigger);
    doc.dispatchEvent(new CustomEvent('wf-platform-appearance-changed',{detail:{theme,effective}}));
    if(languageDialog){
      languageDialog.querySelector('#platform-language-title').textContent=dialogLabels[locale][1];
      languageDialog.querySelector('#platform-language-description').textContent=dialogLabels[locale][2];
      const close=languageDialog.querySelector('.platform-language-close');
      close.setAttribute('aria-label',dialogLabels[locale][3]);
      const names=Intl.DisplayNames?new Intl.DisplayNames(locale,{type:'language'}):null;
      for(const item of languages){
        const button=languageButtons.get(item.id);
        const selected=item.id===locale;
        button.setAttribute('aria-pressed',String(selected));
        const caption=button.querySelector('small');
        caption.textContent=selected?dialogLabels[locale][4]:names?.of(item.id)||'';
        caption.hidden=!caption.textContent;
      }
    }
  }
  function changeTheme(value){if(!themes.includes(value))return;theme=value;save(key,value);sync();}
  language.addEventListener('change',()=>{
    if(Object.hasOwn(options,language.value)){locale=language.value;save('wf_lang',locale);sync();}
  });
  doc.getElementById('platformTheme')?.addEventListener('change',event=>changeTheme(event.target.value));
  media.addEventListener?.('change',()=>{if(theme==='system')sync();});
  function mount(host){
    if(!host||host.querySelector('.platform-preference-fields'))return;
    const fields=doc.createElement('div');fields.className='platform-preference-fields';
    for(const category of ['language','theme']){
      const row=doc.createElement('label'),name=doc.createElement('span'),pick=doc.createElement('select');
      name.dataset.adminPrefLabel=category;pick.dataset.adminPref=category;
      const values=category==='theme'?themes:Object.keys(options);
      for(const value of values){
        const option=doc.createElement('option');option.value=value;option.textContent=category==='language'?options[value]:value;pick.append(option);
      }
      pick.addEventListener('change',()=>{
        if(category==='theme')changeTheme(pick.value);
        else{language.value=pick.value;language.dispatchEvent(new Event('change',{bubbles:true}));}
      });
      row.append(name,pick);
      if(category==='language'){
        // Keep the legacy value for integrations without a second, invisible Tab stop.
        pick.tabIndex=-1;pick.setAttribute('aria-hidden','true');
        const openButton=make('button','platform-language-settings-trigger');
        openButton.type='button';openButton.dataset.adminLanguageTrigger='';
        openButton.addEventListener('click',()=>openDialog(openButton));
        row.replaceChildren(name,openButton,pick);
        if(returnToSettings){
          clearReturn();
          queueMicrotask(()=>{
            if(openButton.isConnected&&!openButton.closest('[hidden],[inert],[data-mc-folded]')&&
              !languageDialog.open&&doc.activeElement===doc.body){
              openButton.focus({preventScroll:true});
              openButton.scrollIntoView({block:'nearest',behavior:'instant'});
            }
          });
        }
      }
      fields.append(row);
    }
    const colors=make('fieldset','platform-accent-picker'),tiles=make('div');
    colors.append(make('legend'),tiles);
    for(const value of accents){
      const choice=make('label'),input=make('input');
      choice.dataset.adminAccent=value;
      input.type='radio';input.name='platform-button-color';input.value=value;
      input.addEventListener('change',()=>{
        if(!input.checked)return;
        accent=value;save(accentKey,accent);syncAccent(doc);
      });
      choice.append(input,make('span'));tiles.append(choice);
    }
    fields.append(colors);
    // The dashboard may still be assembling a detached settings page.
    host.append(fields);sync(host.isConnected?doc:host);
  }
  function openDialog(trigger=null){
    if(!languageDialog||languageDialog.open)return;
    lastTrigger=trigger;
    sync();
    if(typeof languageDialog.showModal==='function')languageDialog.showModal();
    else languageDialog.setAttribute('open','');
    languageButtons.get(locale)?.focus({preventScroll:true});
    languageDialog.querySelector('.platform-language-options').scrollTop=0;
    languageButtons.get(locale)?.scrollIntoView({block:'nearest'});
    window.WFNavigationMotion?.reveal(languageDialog.querySelector('.platform-language-choice[aria-pressed=true] .wf-flag'));
  }
  function buildDialog(){
    // Language is configured from Settings; no duplicate header trigger.
    language.classList.add('platform-language-native');language.tabIndex=-1;language.setAttribute('aria-hidden','true');language.hidden=true;language.style.display='none';
    languageDialog=make('dialog','platform-language-dialog');languageDialog.id='platform-language-dialog';
    languageDialog.setAttribute('aria-labelledby','platform-language-title');
    languageDialog.setAttribute('aria-describedby','platform-language-description');
    const heading=make('header','platform-language-dialog-heading');
    const headingContent=make('div','platform-language-dialog-heading-copy');
    const title=make('h2','');title.id='platform-language-title';
    const description=make('p','');description.id='platform-language-description';
    headingContent.append(title,description);
    const close=make('button','platform-language-close','×');close.type='button';
    close.addEventListener('click',()=>languageDialog.close());
    heading.append(headingContent,close);languageDialog.append(heading);
    const list=make('div','platform-language-options');list.setAttribute('role','group');
    list.setAttribute('aria-labelledby',title.id);
    list.addEventListener('keydown',event=>{
      const current=languages.findIndex(item=>languageButtons.get(item.id)===event.target);
      if(current<0||event.ctrlKey||event.metaKey||event.altKey)return;
      const next={Home:0,End:languages.length-1,ArrowDown:(current+1)%languages.length,
        ArrowUp:(current+languages.length-1)%languages.length}[event.key];
      if(next==null)return;
      event.preventDefault();
      languageButtons.get(languages[next].id).focus();
    });
    for(const item of languages){
      const button=make('button','platform-language-choice');button.type='button';button.dataset.langChoice=item.id;
      const icon=flag(item.id),copy=make('span','platform-language-choice-copy');
      const name=make('strong','',item.name);name.lang=item.id;name.dir='auto';
      copy.append(name,make('small'));
      const check=make('span','platform-language-current');check.setAttribute('aria-hidden','true');
      button.append(icon,copy,check);
      button.addEventListener('click',()=>{
        if(language.value!==item.id){
          returnToSettings=!!lastTrigger?.matches('.platform-language-settings-trigger');
          language.value=item.id;
          language.dispatchEvent(new Event('change',{bubbles:true}));
        }
        languageDialog.close();
      });
      languageButtons.set(item.id,button);list.append(button);
    }
    languageDialog.append(list);
    languageDialog.addEventListener('close',()=>{
      // A queued close from a previous opening must not steal focus on a fast reopen.
      if(languageDialog.open)return;
      const source=lastTrigger;lastTrigger=null;
      if(!source||doc.querySelector('dialog[open]'))return;
      const target=source.isConnected?source:doc.querySelector(source.matches('.platform-auth-language')
        ?'.platform-auth-language':'.platform-language-settings-trigger');
      target?.focus({preventScroll:true});
    });
    window.addEventListener('hashchange',()=>{
      clearReturn();lastTrigger=null;
      if(languageDialog.open)languageDialog.close();
    });
    languageDialog.addEventListener('click',event=>{
      if(event.target!==languageDialog)return;
      const rect=languageDialog.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)languageDialog.close();
    });
    doc.body.append(languageDialog);
  }
  buildDialog();
  function getAppearance(){return {mode:theme,effective:theme==='system'?(media.matches?'dark':'light'):theme};}
  function toggleTheme(){changeTheme(getAppearance().effective==='dark'?'light':'dark');}
  window.WFPlatformPreferences=Object.freeze({mount,flag,showLanguage,openLanguageDialog:openDialog,setTheme:changeTheme,toggleTheme,getAppearance});sync();
})();
