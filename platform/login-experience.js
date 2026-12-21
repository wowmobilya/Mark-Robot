/* WOW 241 — decorative server-login experience. This never authenticates or stores credentials. */
(() => {
  'use strict';
  const messages={
    ar:{eyebrow:'إدارة مارك',heading:'تسجيل الدخول',intro:'استخدم حساب المؤسس لإدارة شركاتك.',idle:'تهيئة واجهة السيرفر',checking:'جارٍ فحص استجابة السيرفر…',ready:'السيرفر يستجيب',unavailable:'السيرفر أبلغ عن عدم الجاهزية',unreachable:'لا يمكن الوصول إلى السيرفر',unverified:'تعذّر التحقق من حالة السيرفر',verifying:'جارٍ التحقق من بيانات الدخول…',denied:'راجع رسالة تسجيل الدخول أدناه'},
    en:{eyebrow:'Mark Admin',heading:'Sign in',intro:'Use your founder account to manage your companies.',idle:'Preparing server interface',checking:'Checking server response…',ready:'Server responded',unavailable:'Server reported unavailable',unreachable:'Cannot reach server',unverified:'Could not verify server status',verifying:'Verifying your sign-in…',denied:'Review the sign-in message below'},
    tr:{eyebrow:'Mark Yönetimi',heading:'Oturum aç',intro:'Şirketlerinizi yönetmek için kurucu hesabınızı kullanın.',idle:'Sunucu arayüzü hazırlanıyor',checking:'Sunucu yanıtı denetleniyor…',ready:'Sunucu yanıt verdi',unavailable:'Sunucu kullanılamıyor',unreachable:'Sunucuya ulaşılamıyor',unverified:'Sunucu durumu doğrulanamadı',verifying:'Giriş doğrulanıyor…',denied:'Aşağıdaki giriş bildirimini inceleyin'},
    fr:{eyebrow:'Administration Mark',heading:'Connexion',intro:'Gérez vos entreprises avec votre compte fondateur.',idle:'Préparation de l’interface',checking:'Vérification du serveur…',ready:'Le serveur répond',unavailable:'Serveur indisponible',unreachable:'Serveur inaccessible',unverified:'État du serveur non vérifié',verifying:'Vérification de la connexion…',denied:'Consultez le message de connexion ci-dessous'},
    ru:{eyebrow:'Администрирование Марк',heading:'Войти',intro:'Войдите как основатель для управления компаниями.',idle:'Подготовка интерфейса',checking:'Проверка сервера…',ready:'Сервер отвечает',unavailable:'Сервер сообщил о недоступности',unreachable:'Сервер недоступен',unverified:'Статус сервера не подтверждён',verifying:'Проверка входа…',denied:'Проверьте сообщение о входе ниже'}
  };
  const node=(tag,cls,txt)=>{
    const n=document.createElement(tag);if(cls)n.className=cls;
    if(txt!=null)n.textContent=txt;return n;
  };
  // Match the local WOW entry glyphs without loading the employee identity client.
  const icons={
    user:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/>',
    key:'<rect x="4.5" y="10" width="15" height="10.5" rx="2.5"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v2.5"/>',
    eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff:'<path d="M3 3l18 18M10.6 5.1 12 5c6.5 0 10 7 10 7a19 19 0 0 1-3.5 4.5M6 6.8A19 19 0 0 0 2 12s3.5 7 10 7c1.6 0 3-.4 4.3-1M10 10a3 3 0 0 0 4.1 4.1"/>',
    arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',down:'<path d="m7 10 5 5 5-5"/>',
  };
  const glyph=name=>'<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
  function decorateFields(form){
    const user=form.querySelector('input[autocomplete=username]'),secret=form.querySelector('.platform-password');
    if(!user||!secret)return;
    user.autocapitalize='none';user.spellcheck=false;user.enterKeyHint='next';
    const username=node('span','platform-auth-field');
    user.before(username);username.append(user);
    secret.classList.add('platform-auth-field');
    secret.querySelector('input').enterKeyHint='go';
    for(const [field,id] of [[username,'user'],[secret,'key']]){
      const badge=node('span','platform-auth-symbol');
      badge.innerHTML=glyph(id);field.prepend(badge);
    }
    // The existing controller updates button text/aria-pressed and owns both actions.
    for(const key of ['eye','eyeOff','arrow']){
      form.style.setProperty('--auth-'+key,'url("data:image/svg+xml,'+encodeURIComponent(glyph(key).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '))+'")');
    }
  }
  // The original Mark face is drawn as features only: no image background, frame or body.
  function face(){
    const el=node('div','platform-auth-face');
    el.setAttribute('aria-hidden','true');
    const eyes=[205,395].map((x,index)=>'<g transform="translate('+x+' 147.84)">'+
      '<g class="platform-auth-brow-motion '+(index?'right':'left')+'"><path class="platform-auth-brow" d="M -31 -59 Q -4 -71 29 -61"/></g>'+
      '<g class="platform-auth-blink"><g class="platform-auth-gaze"><ellipse rx="33" ry="43"/>'+
      '<ellipse class="platform-auth-eye-glint" cx="-10" cy="-18" rx="10" ry="13"/>'+
      '<circle class="platform-auth-eye-glint" cx="13" cy="19" r="4"/></g></g></g>').join('');
    el.innerHTML='<svg viewBox="86 48 428 252" focusable="false" aria-hidden="true">'+eyes+
      '<path class="platform-auth-nose" d="M 299 183 Q 293 193 296 196 Q 300 199 305 196"/>'+
      '<path class="platform-auth-mouth" d="M 276 248 C 289 260 310 262 325 248"/></svg>';
    return el;
  }
  const poses={
    idle:'M 276 248 C 289 260 310 262 325 248',
    checking:'M 280 251 C 292 256 308 256 320 250',
    verifying:'M 280 251 C 292 256 308 256 320 250',
    ready:'M 267 244 C 286 269 314 270 333 244',
    unavailable:'M 278 254 C 291 246 308 246 322 254',
    unreachable:'M 278 254 C 291 248 309 248 322 254',
    unverified:'M 280 253 C 293 252 307 252 320 252',
    denied:'M 279 251 C 292 249 308 249 321 254'
  };
  function healthUrl(endpoint){
    if(!endpoint||typeof endpoint!=='string')return null;
    try{const u=new URL(endpoint,location.href);u.pathname=u.pathname.replace(/\/$/,'')+'/health';u.search='';u.hash='';return u.href;}
    catch{return null;}
  }
  // Permission choices belong to this phone, never to an account or company.
  const phoneWords={
    ar:['أذونات الهاتف','اختر ما تحتاجه','يمكنك تسجيل الدخول الآن وتغيير اختيارك لاحقًا.','الكاميرا','لمسح رمز الدعوة. يمكنك أيضًا لصق الرابط.','الإشعارات','فعّل تنبيهات حسابك من الإعدادات بعد الدخول.','سماح','مسموح','محظور','غير متاح','متابعة للدخول','لاحقًا','لتغيير الإذن المحظور، افتح إعدادات الموقع على هاتفك.','لم يكتمل الطلب. يمكنك المحاولة لاحقًا.','جارٍ الطلب…'],
    en:['Phone permissions','Choose what you need','You can sign in now and change these choices later.','Camera','Scan an invitation code or paste a link instead.','Notifications','Enable account alerts in Settings after signing in.','Allow','Allowed','Blocked','Unavailable','Continue to sign in','Later','To change a blocked permission, open site settings on your phone.','Request incomplete. You can try again later.','Requesting…'],
    tr:['Telefon izinleri','İhtiyacınız olanı seçin','Şimdi giriş yapabilir ve seçimlerinizi sonra değiştirebilirsiniz.','Kamera','Davet kodunu tarayın veya bağlantıyı yapıştırın.','Bildirimler','Girişten sonra hesap bildirimlerini ayarlardan açın.','İzin ver','İzinli','Engelli','Kullanılamıyor','Girişe devam et','Daha sonra','Engellenen izni değiştirmek için telefonda site ayarlarını açın.','İstek tamamlanmadı. Daha sonra tekrar deneyebilirsiniz.','İsteniyor…'],
    fr:['Autorisations du téléphone','Choisissez vos accès','Vous pouvez vous connecter et modifier vos choix plus tard.','Caméra','Scannez le code d’invitation ou collez le lien.','Notifications','Activez les alertes du compte dans les réglages après connexion.','Autoriser','Autorisé','Bloqué','Indisponible','Continuer vers la connexion','Plus tard','Pour modifier une autorisation bloquée, ouvrez les paramètres du site sur votre téléphone.','Demande inachevée. Réessayez plus tard.','En attente…'],
    ru:['Разрешения телефона','Выберите нужные функции','Можно войти сейчас и изменить выбор позже.','Камера','Сканируйте код приглашения или вставьте ссылку.','Уведомления','После входа включите оповещения аккаунта в настройках.','Разрешить','Разрешено','Запрещено','Недоступно','Перейти ко входу','Позже','Изменить заблокированное разрешение можно в настройках сайта на телефоне.','Запрос не завершён. Повторите позже.','Ожидание…']
  };
  const phoneKey='mark.admin.phone-choice.v1';
  let phoneSeen=false;
  function phoneSetup(form,language){
    const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
    const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.userAgentData?.mobile||
      (navigator.maxTouchPoints>0&&(installed||/Macintosh/.test(navigator.userAgent)));
    if(!form||!mobile||typeof window.HTMLDialogElement?.prototype?.showModal!=='function')return;
    const t=phoneWords[language]||phoneWords.en;
    const trigger=node('button','ma-device-access',t[0]);
    trigger.type='button';trigger.setAttribute('aria-haspopup','dialog');
    const modal=node('dialog','ma-device-prompt'),title=node('h2','',t[1]),intro=node('p','',t[2]);
    modal.lang=language;modal.dir=language==='ar'?'rtl':'ltr';
    modal.setAttribute('aria-labelledby','ma-device-title');title.id='ma-device-title';
    modal.setAttribute('aria-describedby','ma-device-intro');intro.id='ma-device-intro';
    modal.dataset.markMotion='dialog';
    const header=node('div','ma-device-heading'),brand=node('img');
    brand.src='admin-icon-192.png?v=625';brand.alt='';brand.width=52;brand.height=52;
    const caption=node('div');caption.append(node('small','',t[0]),title);
    header.append(brand,caption);modal.append(header,intro);
    const safe=window.isSecureContext,cam=safe&&!!navigator.mediaDevices?.getUserMedia;
    const push=safe&&!!window.Notification?.requestPermission&&'serviceWorker' in navigator&&!!window.PushManager;
    const hint=node('p','ma-device-note');hint.setAttribute('role','status');
    const proceed=node('button','ma-device-continue',t[11]),later=node('button','ma-device-later',t[12]);
    const allWords={ar:'تفعيل جميع الأذونات',en:'Enable all permissions',tr:'Tüm izinleri etkinleştir',fr:'Activer toutes les autorisations',ru:'Включить все разрешения'};
    const all=node('button','ma-device-all',allWords[language]||allWords.en);
    all.type=proceed.type=later.type='button';
    // Notifications require the click's user activation. Camera follows, only while still open.
    all.onclick=()=>request('notifications','camera');
    let autoTimer,disposed=false,busy='',generation=0,cameraPermission=null;
    const seen=()=>{try{return phoneSeen||localStorage.getItem(phoneKey)==='1';}catch{return phoneSeen;}};
    function remember(){
      phoneSeen=true;
      try{localStorage.setItem(phoneKey,'1');}catch{}
    }
    const states={camera:cam?'prompt':'missing',notifications:push?Notification.permission:'missing'};
    const buttons={};
    const glyphs={
      camera:'M3 9Q3 7 5 7H8L10 4H14L16 7H19Q21 7 21 9V18Q21 20 19 20H5Q3 20 3 18ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13',
      notifications:'M5 10a7 7 0 1 1 14 0v3l2 4H3l2-4zM10 20q2 3 4 0'
    };
    for(const [key,i] of [['camera',3],['notifications',5]]){
      const row=node('div','ma-device-row'),text=node('div'),button=node('button');
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
      const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',glyphs[key]);svg.append(path);
      text.append(node('strong','',t[i]),node('p','',t[i+1]));
      button.type='button';button.dataset.permission=key;buttons[key]=button;
      button.onclick=()=>request(key);
      row.append(svg,text,button);modal.append(row);
    }
    header.append(later);modal.append(hint,all,proceed);
    title.tabIndex=-1;
    function draw(error=false){
      if(disposed)return;
      for(const [key,btn] of Object.entries(buttons)){
        const state=states[key];
        const label=busy===key?15:state==='granted'?8:state==='denied'?9:state==='missing'?10:7;
        btn.disabled=!!busy||label!==7;
        btn.dataset.state=state;btn.textContent=t[label];
        btn.setAttribute('aria-label',t[key==='camera'?3:5]+' · '+t[label]);
      }
      hint.textContent=error?t[14]:Object.values(states).includes('denied')?t[13]:'';
      all.disabled=!!busy;
      all.hidden=later.hidden=!Object.values(states).some(s=>s==='default'||s==='prompt');
    }
    function refresh(){
      if(disposed||busy)return;
      if(push)states.notifications=Notification.permission;
      if(cameraPermission)states.camera=cameraPermission.state;
      draw();
    }
    async function request(...keys){
      if(disposed||!modal.open||busy)return;
      const current=++generation;
      let error=false;
      for(const key of keys){
        if(disposed||current!==generation||!modal.open)return;
        // A permission may have changed in settings during the preceding system dialog.
        if(key==='camera'&&cameraPermission&&states.camera==='prompt')states.camera=cameraPermission.state;
        if(states[key]!=='default'&&states[key]!=='prompt')continue;
        busy=key;draw();
        try{
          if(key==='camera'){
            const stream=await navigator.mediaDevices.getUserMedia({video:true,audio:false});
            // The preflight never displays, stores or uploads a frame, even after dismissal.
            for(const track of stream.getTracks())track.stop();
            if(disposed||current!==generation)return;
            states.camera='granted';
          }else{
            const result=await Notification.requestPermission();
            if(disposed||current!==generation)return;
            states.notifications=result;
          }
        }catch(e){
          if(disposed||current!==generation)return;
          if(key==='camera'&&e.name==='NotFoundError')states.camera='missing';
          else if(key==='camera'&&cameraPermission?.state==='denied')states.camera='denied';
          else if(key==='notifications'&&Notification.permission==='denied')states.notifications='denied';
          else error=true;
        }
      }
      if(!disposed&&current===generation){busy='';draw(error);}
    }
    function open(){
      if(disposed||modal.open||!form.isConnected||document.querySelector('dialog[open]'))return;
      clearTimeout(autoTimer);refresh();
      try{modal.showModal();title.focus({preventScroll:true});}catch{return;}
    }
    function finish(){
      generation++;busy='';remember();modal.close();trigger.focus({preventScroll:true});
    }
    trigger.onclick=open;proceed.onclick=later.onclick=finish;
    modal.addEventListener('cancel',e=>{e.preventDefault();finish();});
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',refresh);
    document.body.append(modal);
    function firstVisit(){
      clearTimeout(autoTimer);
      if(!disposed&&!seen()&&!form.contains(document.activeElement)&&
          Object.values(states).some(s=>s==='prompt'||s==='default'))open();
    }
    queueMicrotask(()=>{
      if(disposed||!form.isConnected)return;
      const bar=form.closest('main')?.querySelector(':scope>header');
      if(bar)bar.prepend(trigger);else form.append(trigger);
      draw();
      if(!seen())autoTimer=setTimeout(firstVisit,cam&&navigator.permissions?.query?300:0);
    });
    if(cam&&navigator.permissions?.query){
      try{navigator.permissions.query({name:'camera'}).then(result=>{
        if(disposed)return;
        cameraPermission=result;
        result.addEventListener?.('change',refresh);
        refresh();firstVisit();
      }).catch(()=>{});}catch{}
    }
    return ()=>{
      disposed=true;generation++;clearTimeout(autoTimer);
      window.removeEventListener('focus',refresh);
      document.removeEventListener('visibilitychange',refresh);
      cameraPermission?.removeEventListener?.('change',refresh);
      if(modal.open)modal.close();
      modal.remove();trigger.remove();
    };
  }
  function mount({content,form=null,language='ar',endpoint,feedback}={}){
    if(!content||content.querySelector('.platform-auth-experience'))return null;
    const msg=messages[language]||messages.ar;
    const page=document.documentElement,viewport=window.visualViewport;
    page.classList.add('platform-auth-screen');
    content.dataset.wfNativeKeyboard='';
    if(form)form.dataset.wfNativeKeyboard='';
    let layoutFrame=0;
    function layout(){
      layoutFrame=0;
      const width=Math.round(viewport?.width||window.innerWidth),height=Math.round(viewport?.height||window.innerHeight);
      page.style.setProperty('--auth-vw',width+'px');page.style.setProperty('--auth-vh',height+'px');
      page.style.setProperty('--auth-top',(viewport?.offsetTop||0)+'px');page.style.setProperty('--auth-left',(viewport?.offsetLeft||0)+'px');
      const focused=content.contains(document.activeElement)&&document.activeElement?.matches('input:not([type=checkbox]),textarea');
      page.dataset.authKeyboard=String(height+100<window.innerHeight||(focused&&height<540));
    }
    function scheduleLayout(){if(!layoutFrame)layoutFrame=requestAnimationFrame(layout);}
    window.addEventListener('resize',scheduleLayout);viewport?.addEventListener('resize',scheduleLayout);viewport?.addEventListener('scroll',scheduleLayout);
    content.addEventListener('focusin',scheduleLayout);content.addEventListener('focusout',scheduleLayout);layout();
    const titleRow=node('div','platform-auth-title');
    const title=node('h2','',msg.heading);
    title.id='platform-entry-title';titleRow.append(title);
    if(form){
      decorateFields(form);
      form.setAttribute('aria-labelledby',title.id);
      form.prepend(titleRow,node('p','platform-auth-intro',msg.intro));
    }
    // Dashboard rebuilds the form on language changes. Carry only the current name
    // to the replacement field in this task. Never store it or copy a password.
    const languageSelect=document.getElementById('lang');
    function retainUsername(){
      const field=form?.querySelector('input[autocomplete=username]');
      if(!field?.value||field.readOnly||!field.isConnected)return;
      const value=field.value;
      queueMicrotask(()=>{
        const next=content.querySelector('.platform-login input[autocomplete=username]');
        if(next&&next!==field&&!next.value)next.value=value;
      });
    }
    languageSelect?.addEventListener('change',retainUsername,true);
    if(window.WFPlatformPreferences?.openLanguageDialog){
      const names={ar:'لغة الدخول',en:'Sign-in language',tr:'Giriş dili',fr:'Langue de connexion',ru:'Язык входа'};
      const languageButton=node('button','platform-language-open platform-auth-language');languageButton.type='button';
      languageButton.title=names[language]||names.en;
      languageButton.setAttribute('aria-haspopup','dialog');
      window.WFPlatformPreferences.showLanguage(languageButton);
      languageButton.setAttribute('aria-label',languageButton.title+' · '+languageButton.textContent);
      const chevron=node('span','platform-language-down');chevron.innerHTML=glyph('down');languageButton.append(chevron);
      languageButton.addEventListener('click',()=>window.WFPlatformPreferences.openLanguageDialog(languageButton));
      titleRow.append(languageButton);
    }
    const hero=node('section','platform-auth-experience');
    hero.setAttribute('aria-label',msg.eyebrow);
    const stage=node('div','platform-auth-stage wf-login-face');
    const expression=face(),mascot=node('span','wow-mascot');
    const art=node('img'),lid=node('span','wow-lid');
    mascot.setAttribute('aria-hidden','true');
    art.alt='';art.width=art.height=192;
    art.onload=()=>{stage.dataset.art='ready';};
    art.src='admin-icon-192.png?v=625';
    mascot.append(art,lid);stage.append(mascot,expression);
    const copy=node('div','platform-auth-description');
    const name=node('strong','platform-auth-name'),[first,...rest]=msg.eyebrow.split(' ');
    name.append(node('span','',first),' '+rest.join(' '));
    const stateRow=node('div','platform-auth-state'),light=node('i','platform-auth-state-light');
    const stateMessage=node('strong','',msg.idle);
    stateRow.setAttribute('role','status');stateRow.setAttribute('aria-live','polite');
    stateRow.append(light,stateMessage);copy.append(name,stateRow);
    hero.append(stage,copy);
    content.prepend(hero);
    // Keep the same live node near the controls, restoring its place on leaving sign-in.
    const feedbackAnchor=feedback&&form?document.createComment('platform status'):null;
    if(feedbackAnchor){
      feedback.before(feedbackAnchor);
      queueMicrotask(()=>{if(!disposed&&form.isConnected)form.append(feedback);});
    }
    const removePhoneSetup=phoneSetup(form,language);
    let disposed=false,pending=false,controller=null,phase='idle';
    const mouth=expression.querySelector('.platform-auth-mouth');
    function change(next){
      if(disposed)return;
      phase=next;hero.dataset.phase=next;
      mouth.setAttribute('d',poses[next]||poses.idle);
      stateMessage.textContent=msg[next]||msg.idle;
    }
    // Retry only the public health GET after a network handover. Never replay a sign-in.
    let retryTimer;
    function stopProbe(){
      clearTimeout(retryTimer);
      const last=controller;controller=null;last?.abort();
    }
    async function check(retry=false){
      if(disposed||pending||!hero.isConnected)return;
      stopProbe();
      const url=healthUrl(endpoint);
      if(!url){change('unverified');return;}
      if(navigator.onLine===false){change('unreachable');return;}
      controller=new AbortController();const current=controller;
      change('checking');
      const timeout=setTimeout(()=>current.abort(),7500);
      try{
        const response=await fetch(url,{method:'GET',cache:'no-store',credentials:'omit',redirect:'error',signal:current.signal});
        const data=await response.json().catch(()=>null);
        if(disposed||pending||controller!==current)return;
        if(data?.service!=='mark-robot')change('unverified');
        else if(response.ok&&data.ok===true)change('ready');
        else change(response.status>=500&&data.ok===false?'unavailable':'unverified');
      }catch{
        if(disposed||pending||controller!==current)return;
        change('unreachable');
        if(!retry&&navigator.onLine!==false){
          retryTimer=setTimeout(()=>{
            if(controller===current&&phase==='unreachable'&&!document.hidden)void check(true);
          },1250);
        }
      }
      finally{clearTimeout(timeout);}
    }
    const observer=new MutationObserver(()=>{
      if(disposed||!hero.isConnected)return;
      const working=form?.querySelector('button[type="submit"]')?.disabled===true;
      if(working){
        if(!pending){pending=true;stopProbe();}
        change('verifying');
      }else if(pending){
        pending=false;
        const error=(feedback?.textContent||'').trim();
        if(error)change('denied');
        else void check();
      }
      else if(feedback?.textContent?.trim()&&phase!=='denied')change('denied');
    });
    if(form)observer.observe(form,{attributes:true,subtree:true,attributeFilter:['disabled','aria-busy']});
    if(feedback)observer.observe(feedback,{childList:true,characterData:true,subtree:true});
    const online=()=>{if(!pending)void check();},offline=()=>{stopProbe();if(!pending)change('unreachable');};
    const resume=()=>{if(!document.hidden&&phase==='unreachable'&&navigator.onLine!==false)void check(true);};
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('online',online);window.addEventListener('offline',offline);
    void check();
    return {setPhase:change,dispose(){
      disposed=true;stopProbe();observer.disconnect();
      document.removeEventListener('visibilitychange',resume);
      removePhoneSetup?.();
      window.removeEventListener('online',online);window.removeEventListener('offline',offline);
      languageSelect?.removeEventListener('change',retainUsername,true);
      if(feedbackAnchor)feedbackAnchor.replaceWith(feedback);
      hero.remove();titleRow.remove();
      if(layoutFrame)cancelAnimationFrame(layoutFrame);
      window.removeEventListener('resize',scheduleLayout);viewport?.removeEventListener('resize',scheduleLayout);viewport?.removeEventListener('scroll',scheduleLayout);
      content.removeEventListener('focusin',scheduleLayout);content.removeEventListener('focusout',scheduleLayout);
      delete content.dataset.wfNativeKeyboard;if(form)delete form.dataset.wfNativeKeyboard;
      for(const key of ['--auth-vw','--auth-vh','--auth-top','--auth-left'])page.style.removeProperty(key);
      delete page.dataset.authKeyboard;page.classList.remove('platform-auth-screen');
    }};
  }
  window.WFPlatformLoginExperience=Object.freeze({mount});
})();
