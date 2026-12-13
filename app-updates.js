/* Apply a new controlling worker only when the workspace is safe to reload.
   No database, draft, cache or installed application is deleted by this module. */
(() => {
  'use strict';
  const INTERVAL=60000,CHAT_INTERVAL=15000,GUARD='wf_app_update_reload_v1';
  function blocking(safety){
    if(safety.dirty||safety.editing)return 'draft';
    if(safety.dialog)return 'dialog';
    if(safety.sessionUnsafe)return 'session';
    if(safety.busy||safety.speech||safety.camera||safety.downloading||safety.waitForChatInbox)return 'busy';
    if(!safety.visible)return 'hidden';
    return '';
  }
  function createCoordinator({bootController,release,getSafety,readGuard,writeGuard,reload,now=Date.now,onChange=()=>{}}){
    let baseline=bootController||null,target=null,reloaded=false,dismissed=false,automaticSuppressed=false;
    const status=()=>{
      // Keystrokes and speech progress also ask for banner state. Without a
      // replacement worker there is no reload to guard or form to serialize.
      if(!target)return {available:false,reloaded,dismissed,reason:'',canReload:false,canAutoReload:false};
      const safety=getSafety(),reason=blocking(safety);
      const chatInbox=safety.route==='chat'&&safety.chatInboxIdle===true;
      const autoRoute=!safety.askBeforeReload&&(chatInbox||safety.route==='dashboard'&&!safety.preserveResumedDocument);
      return {available:true,reloaded,dismissed,reason,chatInbox,waitForChatInbox:!!safety.waitForChatInbox,
        canReload:!reloaded&&!reason,canAutoReload:!reloaded&&!dismissed&&!automaticSuppressed&&!reason&&autoRoute&&safety.idle};
    };
    function changed(controller){
      if(!controller||controller.state!=='activated')return false;
      // A first installation is not an update of the page that is already open.
      if(!baseline){baseline=controller;return false;}
      if(controller===baseline||controller===target)return false;
      target=controller;dismissed=false;onChange(status());return true;
    }
    function attempt(manual=false){
      const state=status();if(!state.canReload||(!manual&&!state.canAutoReload)){onChange(state);return false;}
      const key='from-release:'+release,previous=readGuard();
      if(!manual&&previous?.key===key){automaticSuppressed=true;onChange(status());return false;}
      const recorded=writeGuard({key,at:now()});
      // If a persistent loop guard is unavailable, leave the choice to the user.
      if(!manual&&!recorded){automaticSuppressed=true;onChange(status());return false;}
      reloaded=true;onChange(status());reload(manual);return true;
    }
    return {changed,status,attempt,dismiss(){dismissed=true;onChange(status());},reveal(){dismissed=false;onChange(status());}};
  }
  function createChecker({registration,visible,online,now=Date.now,minimum=10000}){
    let pending=null,last=-Infinity;
    return function check(force=false){
      if(pending)return pending;
      if(!visible()||!online()||(!force&&now()-last<minimum))return Promise.resolve(false);
      last=now();
      pending=Promise.resolve().then(registration).then(async reg=>{if(!reg)return false;await reg.update();return true;}).catch(()=>false).finally(()=>pending=null);
      return pending;
    };
  }
  function createDraftTracker({snapshot,revision=()=>null}){
    const records=new Map();
    function begin(root){if(root&&!records.has(root))records.set(root,{baseline:snapshot(root),forced:false,submitted:false});}
    function touch(root,forced=false){if(!root)return;const known=records.has(root);begin(root);const record=records.get(root);record.submitted=false;record.forced=record.forced||forced||!known;}
    function clean(root){if(root)records.delete(root);}
    function submitted(root){begin(root);if(root){const record=records.get(root);record.submitted=true;record.revision=revision(root);}}
    function settled(root){const record=records.get(root);if(!record?.submitted)return;record.submitted=false;if(revision(root)!==record.revision)records.delete(root);}
    function dirty(){
      for(const [root,record] of records){
        if(root.isConnected===false){records.delete(root);continue;}
        if(record.forced||snapshot(root)!==record.baseline)return true;
      }
      return false;
    }
    return {begin,touch,clean,submitted,settled,dirty};
  }
  function visibleElement(element,style,viewport){
    if(!element||!element.getClientRects().length)return false;
    for(let current=element;current;current=current.parentElement){
      if(current.hidden||current.getAttribute('aria-hidden')==='true')return false;
      const css=style(current);if(css.display==='none'||css.visibility==='hidden'||Number(css.opacity)===0)return false;
    }
    const rect=element.getBoundingClientRect?.();
    return !rect||!viewport||rect.bottom>viewport.top&&rect.top<viewport.bottom&&rect.right>viewport.left&&rect.left<viewport.right;
  }
  const core={INTERVAL,CHAT_INTERVAL,blocking,createCoordinator,createChecker,createDraftTracker,visibleElement};
  if(typeof module!=='undefined'&&module.exports){module.exports=core;return;}
  if(typeof document==='undefined'||window.WFAppUpdates)return;
  const business=['showroom','accounting'].includes(window.WFBusinessApp)?window.WFBusinessApp:'';
  const nativeBusiness=business&&/\bAndroidBusiness\/1\b/.test(navigator.userAgent||'');
  const androidHost=nativeBusiness||/\bMarkRobotAndroid\//.test(navigator.userAgent||'');
  // Android may be restoring a live task before it reports any visibility events.
  // Install the new worker in the background and leave the current document open.
  let preserveResumedDocument=androidHost,fromPageCache=false;
  const script=document.currentScript||document.querySelector('script[src*="app-updates.js"]');
  const release=String(script?.dataset.release||'174').replace(/[^a-zA-Z0-9._-]/g,'').slice(0,40)||'174';
  const copy={
    ar:{session:'سيُطبّق التحديث عندما يمكن استعادة حسابك دون تسجيل خروج.',title:'يتوفر تحديث جديد',ready:'التحديث جاهز. يمكنك تحديث البرنامج الآن.',draft:'احفظ التعديلات أو ألغها قبل التحديث.',dialog:'أغلق النافذة المفتوحة عندما تنتهي لتحديث البرنامج.',busy:'سينتظر التحديث انتهاء العملية الحالية.',refresh:'تحديث الآن',later:'لاحقًا',version:'الإصدار',check:'التحقق من التحديثات',checking:'جارٍ التحقق…',checked:'تم التحقق من التحديثات',failed:'تعذّر التحقق الآن. حاول عند توفر الاتصال.'},
    en:{session:'The update will wait until your account can reopen without signing out.',title:'An update is ready',ready:'You can refresh the app now.',draft:'Save or discard your edits before refreshing.',dialog:'Close the open window when you finish to refresh the app.',busy:'The update will wait for the current activity to finish.',refresh:'Refresh now',later:'Later',version:'Version',check:'Check for updates',checking:'Checking…',checked:'Update check complete',failed:'Could not check now. Try again when connected.'},
    tr:{session:'Güncelleme, hesabınız çıkış yapılmadan yeniden açılabilene kadar bekleyecek.',title:'Yeni güncelleme hazır',ready:'Uygulamayı şimdi yenileyebilirsiniz.',draft:'Yenilemeden önce değişiklikleri kaydedin veya iptal edin.',dialog:'İşiniz bitince açık pencereyi kapatıp uygulamayı yenileyin.',busy:'Güncelleme mevcut işlemin bitmesini bekleyecek.',refresh:'Şimdi yenile',later:'Daha sonra',version:'Sürüm',check:'Güncellemeleri kontrol et',checking:'Kontrol ediliyor…',checked:'Güncelleme kontrolü tamamlandı',failed:'Şimdi kontrol edilemedi. Bağlantı varken tekrar deneyin.'},
    fr:{session:'La mise à jour attendra que votre compte puisse être rouvert sans déconnexion.',title:'Une mise à jour est prête',ready:'Vous pouvez actualiser l’application.',draft:'Enregistrez ou annulez vos modifications avant d’actualiser.',dialog:'Fermez la fenêtre ouverte après avoir terminé pour actualiser.',busy:'La mise à jour attend la fin de l’activité en cours.',refresh:'Actualiser',later:'Plus tard',version:'Version',check:'Rechercher des mises à jour',checking:'Vérification…',checked:'Vérification terminée',failed:'Vérification impossible. Réessayez avec une connexion.'},
    ru:{session:'Обновление подождёт, пока учётная запись сможет открыться без выхода.',title:'Доступно обновление',ready:'Теперь можно обновить приложение.',draft:'Сохраните или отмените изменения перед обновлением.',dialog:'Завершите работу и закройте открытое окно для обновления.',busy:'Обновление дождётся завершения текущей операции.',refresh:'Обновить сейчас',later:'Позже',version:'Версия',check:'Проверить обновления',checking:'Проверка…',checked:'Проверка завершена',failed:'Проверка недоступна. Повторите при подключении.'}
  };
  Object.assign(copy.ar,{preparing:'جارٍ تجهيز التحديث على الجهاز…',installFailed:'تعذّر تجهيز التحديث. سيتحقق التطبيق مجدداً عند توفر الاتصال.'});
  Object.assign(copy.en,{preparing:'Preparing the update on this device…',installFailed:'The update could not be prepared. The app will check again when connected.'});
  Object.assign(copy.tr,{preparing:'Güncelleme cihazda hazırlanıyor…',installFailed:'Güncelleme hazırlanamadı. Uygulama bağlantı olduğunda tekrar kontrol edecek.'});
  Object.assign(copy.fr,{preparing:'Préparation de la mise à jour sur cet appareil…',installFailed:'La préparation a échoué. L’application vérifiera à nouveau avec une connexion.'});
  Object.assign(copy.ru,{preparing:'Подготовка обновления на устройстве…',installFailed:'Не удалось подготовить обновление. Приложение повторит проверку при подключении.'});
  const progressCopy={
    ar:['ملفات التحديث التي فُحصت','جارٍ تفعيل التحديث…'],en:['Update files checked','Activating the update…'],
    tr:['Kontrol edilen güncelleme dosyaları','Güncelleme etkinleştiriliyor…'],fr:['Fichiers vérifiés','Activation de la mise à jour…'],
    ru:['Проверено файлов обновления','Активация обновления…']
  };
  const language=()=>copy[document.documentElement.lang]||copy.en;
  const state=()=>typeof S==='object'?S:{};
  const activeRoute=()=>document.querySelector('.page.active')?.id?.replace(/^page-/,'')||'';
  const phoneChat=(route=activeRoute())=>route==='chat'&&(androidHost||window.WFMarkChatApp===true);
  const isVisible=element=>{const view=window.visualViewport;return visibleElement(element,getComputedStyle,{left:view?.offsetLeft||0,top:view?.offsetTop||0,right:(view?.offsetLeft||0)+(view?.width||window.innerWidth),bottom:(view?.offsetTop||0)+(view?.height||window.innerHeight)});};
  const roots='#page-add-company,#page-add-product,#page-create-invoice,#page-payment-management,#page-cashboxes,#stab-company,#stab-bank,#stab-invoice,#stab-currency,#stab-app-identity,#stab-product-categories';
  const editor=element=>element?.closest?.(roots)||element?.closest?.('form')||null;
  function settingsLogoSource(){
    let fallback='',pending;
    try{if(typeof DEFAULT_WOW_LOGO==='string')fallback=DEFAULT_WOW_LOGO;}catch(_){}
    try{if(typeof wfPendingSettingsLogo!=='undefined')pending=wfPendingSettingsLogo;}catch(_){}
    return pending!==undefined?pending:state().settings?.logo||fallback;
  }
  function snapshot(root){
    const fields=[...root.querySelectorAll('input,select,textarea,[contenteditable="true"]')].map(field=>[field.id||field.name||field.tagName,field.type==='checkbox'||field.type==='radio'?field.checked:field.type==='file'?[...(field.files||[])].map(file=>file.name+':'+file.size):field.value??field.textContent]);
    const data=state(),extra=root.id==='page-create-invoice'?[data.invItems,data.currentInvPayments,data.invTier]:root.id==='page-add-product'?[data.prImgData,data.selColor]:root.id==='page-add-company'?[data.logoData]:root.id==='stab-company'?[settingsLogoSource()]:null;
    return JSON.stringify([fields,extra]);
  }
  function revision(root){const settings=state().settings||{};return root.id==='stab-app-identity'?settings.appIdentity:root.id==='stab-product-categories'?settings.productCategories:null;}
  const drafts=createDraftTracker({snapshot,revision});
  let lastInteraction=Date.now(),cameraBusy=false,registration=null,registering=null,autoTimer=0,tickTimer=0,checkTimer=0,ready=false,suspended=false;
  let installingWorker=null,installing=false,installFailed=false,installDismissed=false;
  let fileProgress=null;
  const guards=new Map();
  const banner=document.createElement('aside');banner.id='wfAppUpdate';banner.hidden=true;banner.setAttribute('role','status');banner.setAttribute('aria-live','polite');
  const content=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('p'),actions=document.createElement('div'),refreshButton=document.createElement('button'),laterButton=document.createElement('button');
  const avatar=document.createElement('div'),face=document.createElement('img');
  avatar.className='wf-app-update-avatar';avatar.setAttribute('aria-hidden','true');face.alt='';avatar.append(face);
  const portraitURL=new URL('assets/mark-update-',script?.src||document.baseURI).href;
  let manualCheck=false;
  let nativeUpdateOpen=document.documentElement.hasAttribute?.('data-mark-native-update-open')===true;
  const progress=document.createElement('progress'),progressCaption=document.createElement('small');
  progress.className='wf-app-update-progress';progressCaption.className='wf-app-update-count';
  progressCaption.setAttribute('aria-live','off');
  content.className='wf-app-update-copy';actions.className='wf-app-update-actions';refreshButton.type=laterButton.type='button';refreshButton.className='wf-app-update-refresh';laterButton.className='wf-app-update-later';content.append(title,detail,progress,progressCaption);actions.append(refreshButton,laterButton);banner.append(avatar,content,actions);document.body.append(banner);
  function chatInboxIdle(){
    // A native-rendered inbox owns its search and keyboard outside the WebView.
    if(nativeUpdateOpen||document.hasFocus?.()===false||navigator.onLine===false||
      document.querySelector('#page-chat .wf-chat[data-native-chat-presented]'))return false;
    try{return window.WFModules?.canAutoUpdateChatInbox?.()===true;}catch(_){return false;}
  }
  function safety(){
    const data=state();let extra=false,downloading=false,sessionUnsafe=false;
    const route=activeRoute(),requiresInbox=phoneChat(route),idleInbox=requiresInbox&&chatInboxIdle();
    try{
      const sessions=typeof window.WFCloud?.canResumeAfterReload==='function'?window.WFCloud:window.WFAccountAccess?.service;
      const canResume=sessions?.canResumeAfterReload?.();
      sessionUnsafe=canResume===false||requiresInbox&&canResume!==true;
    }catch(_){sessionUnsafe=true;}
    for(const check of guards.values()){try{if(check())extra=true;}catch(_){extra=true;}}
    try{downloading=[window.WFOfflineVoice,window.WFReferenceVoice].some(api=>api?.list().some(voice=>api.getStatus(voice.locale).state==='downloading'));}catch(_){downloading=true;}
    const active=document.activeElement;
    const focused=!!active?.matches?.('input:not([type="button"]):not([type="submit"]),textarea,select,[contenteditable="true"]')&&isVisible(active);
    const dialogs=[...document.querySelectorAll('dialog[open],[aria-modal="true"],[role="dialog"],.modal-ov,.delete-modal-ov,.deliver-modal-ov,#currCalcModal,#wfsa,#wfRestoreModal,#wfUnifiedShareOverlay,#wfExcelShareReady')].some(isVisible);
    let pending=false;
    try{pending=!!(typeof WF_SAVE_PENDING!=='undefined'&&WF_SAVE_PENDING.size)||!!window.WF_RESTORE_WRITE_LOCK||!!(typeof WF_RESTORE_PENDING!=='undefined'&&WF_RESTORE_PENDING.busy)||!!(typeof WF_DRIVE_STATE!=='undefined'&&(WF_DRIVE_STATE.inFlight||WF_DRIVE_STATE.connectBusy));}catch(_){pending=true;}
    const media=[...document.querySelectorAll('audio,video')].some(item=>(item.srcObject?.active===true)||(!item.paused&&!item.ended));
    return {route,askBeforeReload:!!business||window.WFMarkChatApp===true,preserveResumedDocument,chatInboxIdle:idleInbox&&!fromPageCache,waitForChatInbox:requiresInbox&&!idleInbox,
      visible:document.visibilityState==='visible',idle:Date.now()-lastInteraction>2500,
      dirty:drafts.dirty(),editing:focused||(route==='add-company'&&!!data.editCoId)||(route==='add-product'&&!!data.editPrId)||(route==='create-invoice'&&!!data.editInvId)||(!data.editInvId&&(!!data.invItems?.length||!!data.currentInvPayments?.length))||extra,
      dialog:dialogs,sessionUnsafe,busy:!ready||pending||media||!!document.querySelector('[aria-busy="true"]:not(#wfAppUpdate)'),
      speech:document.getElementById('wfGreetingRobot')?.dataset.voiceActive==='true'||!!window.speechSynthesis?.speaking||!!window.speechSynthesis?.pending,
      camera:cameraBusy||document.querySelector('#stab-robot .wf-robot-camera-toggle')?.getAttribute('aria-checked')==='true',downloading};
  }
  function readGuard(){try{return JSON.parse(sessionStorage.getItem(GUARD)||'null');}catch(_){return null;}}
  function writeGuard(value){try{sessionStorage.setItem(GUARD,JSON.stringify(value));return true;}catch(_){return false;}}
  // Offer the package off the dashboard on recent employee builds.
  const legacyAndroid=/\bMarkRobotAndroid\/0\.6\.(?:27|28|29)(?:\s|$)/.test(navigator.userAgent||'');
  const packageLabel={
    ar:'تنزيل تحديث أندرويد 0.6.31',en:'Download Android update 0.6.31',tr:'Android 0.6.31 güncellemesini indir',
    fr:'Télécharger la mise à jour Android 0.6.31',ru:'Скачать обновление Android 0.6.31'
  };
  let packageDismissed=false;
  function offerPackage(){
    if(!legacyAndroid||navigator.onLine===false||document.documentElement.dataset?.wfAccountState!=='ready')return false;
    const account=window.WFAccountAccess?.service?.getSnapshot?.()?.currentAccount;
    return !!account&&account.status==='active'&&account.role!=='owner'&&!document.querySelector('#page-dashboard.active');
  }
  function setLabel(node,value){if(node.textContent!==value)node.textContent=value;}
  function render(update=coordinator.status()){
    const chat=window.WFMarkChatApp===true;
    const text=language(),pendingInstall=!update.available&&(installing||installFailed);
    const checking=manualCheck&&!update.available&&!installing;
    const packageOffer=!update.available&&!pendingInstall&&!checking&&offerPackage();
    const packageBlock=packageOffer?blocking(safety()):'';
    const packageAction=packageLabel[document.documentElement.lang]||packageLabel.en;
    const available=update.available||pendingInstall||checking||packageOffer,dismissed=packageOffer?packageDismissed:update.available?update.dismissed:installDismissed;
    const [filesChecked,activating]=progressCopy[document.documentElement.lang]||progressCopy.en;
    const staging=pendingInstall&&installing,finishing=staging&&['installed','activating'].includes(installingWorker?.state);
    const counted=staging&&!finishing&&fileProgress;
    const phase=checking?'checking':finishing?'activating':staging?'installing':'idle';
    banner.dataset.phase=phase;
    progress.hidden=phase==='idle';progressCaption.hidden=!counted;
    if(counted){
      progress.max=fileProgress.total;progress.value=fileProgress.checked;progress.setAttribute('aria-label',filesChecked);
      setLabel(progressCaption,filesChecked+' · \u2066'+fileProgress.checked+' / '+fileProgress.total+'\u2069');
    }else{
      progress.removeAttribute('value');
      progress.setAttribute('aria-label',checking?text.checking:finishing?activating:text.preparing);
    }
    const readyTitle=business?(window.WFBusinessRoutes?.name(business)||document.title)+' · '+text.title:chat?(window.WOWChatBrand?.name(document.documentElement.lang)||'WOW CHAT')+' · '+text.title:text.title;
    setLabel(title,checking?text.checking:pendingInstall?(installFailed?text.installFailed:finishing?activating:text.preparing):readyTitle);
    setLabel(detail,pendingInstall||checking?'':(text[packageBlock||update.reason]||text.ready));
    setLabel(refreshButton,packageOffer?packageAction:pendingInstall&&installFailed?text.check:text.refresh);setLabel(laterButton,text.later);
    const nativeOwnsWindow=androidHost&&(nativeUpdateOpen||document.hasFocus?.()===false);
    refreshButton.disabled=checking?true:packageOffer?!!packageBlock:pendingInstall?(installing||navigator.onLine===false):!update.canReload;
    const waitForChatInbox=update.available?update.waitForChatInbox:pendingInstall&&phoneChat()&&!chatInboxIdle();
    // Keep the standalone prompt out of the way until it is actionable.
    const wasHidden=banner.hidden;
    const chatBlocked=chat&&available&&(!phoneChat()||!update.available&&!installFailed||
      (update.available?!!update.reason:!!blocking(safety()))||wasHidden&&Date.now()-lastInteraction<2500);
    const offlineInstallFailure=installFailed&&!update.available&&!manualCheck&&navigator.onLine===false;
    const businessBlocked=business&&(document.documentElement.dataset.wfAccountState!=='ready'||nativeUpdateOpen||offlineInstallFailure||!manualCheck&&!update.available&&!installFailed||!!update.reason||wasHidden&&Date.now()-lastInteraction<2500);
    banner.hidden=businessBlocked||chatBlocked||!available||dismissed||update.reloaded||nativeOwnsWindow||waitForChatInbox||!!update.chatInbox&&update.canAutoReload;
    banner.dataset.state=installing&&!update.available?'installing':pendingInstall&&installFailed||refreshButton.disabled?'blocked':'ready';
    const expressionURL=business?new URL(business+'/icon-192.png?v=626',script?.src||document.baseURI).href:chat?new URL('chat/icon-192.png?v=624',script?.src||document.baseURI).href:portraitURL+banner.dataset.state+'.svg';
    if((chat||business)&&wasHidden&&!banner.hidden)window.WFNavigationMotion?.reveal?.(banner);
    if(available&&face.src!==expressionURL)face.src=expressionURL;
    if(versionLabel)setLabel(versionLabel,text.version+' '+release);
    if(checkButton&&!checkButton.disabled)setLabel(checkButton,text.check);
    const ticking=update.available&&!update.dismissed&&!update.reloaded&&!suspended&&document.visibilityState==='visible';
    if(ticking&&!tickTimer)tickTimer=setInterval(()=>{render();scheduleAuto();},1000);
    if(!ticking){clearInterval(tickTimer);tickTimer=0;}
  }
  // One history entry, one manual reload. Never store form values, conversation IDs or credentials.
  const returnKey='wfManualUpdateView';
  function accountScope(){
    const access=window.WFAccountAccess,snap=access?.service?.getSnapshot?.();
    if(!snap)return null;
    if(!snap.currentAccount?.id)return snap.configured===false&&!access.isRemote?.()?'local-unconfigured':null;
    return JSON.stringify([access.isRemote?.()?'remote':'local',snap.workspaceId||'',snap.currentAccount.id]);
  }
  const tabKey=button=>button?.id?.match(/^wf-settings-tab-([a-z0-9-]+)$/)?.[1]||
    button?.getAttribute('onclick')?.match(/^switchTab\('([a-z0-9-]+)'\);?$/)?.[1]||'';
  function rememberView(){
    try{
      const route=activeRoute(),scope=accountScope();
      if(!scope||!window.WFAccountAccess.canRoute(route)||!document.getElementById('page-'+route))return;
      const tab=route==='settings'?tabKey(document.querySelector('#page-settings .tab-btn.active')):'';
      history.replaceState({...history.state,[returnKey]:{route,tab,scope,hash:location.hash,at:Date.now()}},'');
    }catch(_){}
  }
  function takeReturnView(){
    try{
      const marker=history.state?.[returnKey];if(!marker)return null;
      const clean={...history.state};delete clean[returnKey];history.replaceState(clean,'');
      if(marker.hash!==location.hash||Date.now()-marker.at<0||Date.now()-marker.at>120000)return null;
      if(!accountScope()||marker.scope!==accountScope()||!window.WFAccountAccess.canRoute(marker.route))return {route:'dashboard'};
      if(!document.getElementById('page-'+marker.route))return null;
      return {route:marker.route,tab:marker.tab};
    }catch(_){return null;}
  }
  function restoreSettings(tab){
    if(!tab||activeRoute()!=='settings'||!window.WFAccountAccess?.canRoute('settings'))return;
    const button=[...document.querySelectorAll('#page-settings .tab-btn')].find(b=>tabKey(b)===tab);
    if(button&&!button.disabled&&button.getClientRects().length&&!button.closest('[hidden],[inert],[aria-hidden="true"]')&&
      (!button.dataset.wfPermission||window.WFAccountAccess.can(button.dataset.wfPermission)))button.click();
  }
  const coordinator=createCoordinator({bootController:navigator.serviceWorker?.controller,release,getSafety:safety,readGuard,writeGuard,reload:manual=>{
    if(manual)rememberView();
    if(phoneChat())window.WFStartupCover?.show?.();
    location.reload();
  },onChange:render});
  let cancelPendingNavigation=null;
  function updateContext(){
    const route=activeRoute();
    const tab=route==='settings'?tabKey(document.querySelector('#page-settings .tab-btn.active')):'';
    return JSON.stringify([route,tab,location.hash,accountScope()]);
  }
  function requestReload(manual=false){
    if(cancelPendingNavigation||suspended||nativeUpdateOpen)return false;
    const cover=window.WFStartupCover,state=coordinator.status();
    const permitted=manual?state.canReload:state.canAutoReload;
    // A standalone inbox commits in the same turn as its final native activity check.
    if(!permitted||!cover?.show||!cover.cancelUpdate||phoneChat()||(!manual&&readGuard()?.key==='from-release:'+release))return coordinator.attempt(manual);
    let context;
    try{context=updateContext();}catch(_){return false;}
    const cancel=()=>{
      if(cancelPendingNavigation!==cancel)return;
      cancelPendingNavigation=null;clearTimeout(timeout);cover.cancelUpdate();render();
    };
    const commit=()=>{
      if(cancelPendingNavigation!==cancel)return;
      try{
        if(context===updateContext()&&!suspended&&!nativeUpdateOpen&&coordinator.attempt(manual)){
          cancelPendingNavigation=null;clearTimeout(timeout);return;
        }
      }catch(_){}
      cancel();
    };
    const timeout=setTimeout(commit,160);
    cancelPendingNavigation=cancel;
    cover.show();
    requestAnimationFrame(()=>requestAnimationFrame(commit));
    return true;
  }
  function scheduleAuto(){
    clearTimeout(autoTimer);autoTimer=0;
    if(suspended||document.visibilityState!=='visible')return;
    const update=coordinator.status();
    if(update.canAutoReload)autoTimer=setTimeout(()=>requestReload(false),update.chatInbox?0:750);
  }
  function revealUpdate(){
    if((business||window.WFMarkChatApp===true)&&coordinator.status().available)lastInteraction=0;
    if(coordinator.status().available)coordinator.reveal();
    else{installDismissed=false;packageDismissed=false;render();}
  }
  let versionLabel=null,checkButton=null;
  function aboutVersion(){
    const about=document.querySelector('#stab-about .wf-about-identity');if(!about)return;
    versionLabel=about.querySelector('[data-wf-ui="Version 2.0.0"]')||document.getElementById('wfAppRelease');
    if(!versionLabel){versionLabel=document.createElement('span');about.append(versionLabel);}
    versionLabel.removeAttribute('data-wf-ui');versionLabel.removeAttribute('data-i18n');versionLabel.id='wfAppRelease';versionLabel.classList.add('wf-app-release');
    checkButton=document.createElement('button');checkButton.id='wfCheckAppUpdates';checkButton.type='button';checkButton.className='wf-app-check-updates';about.append(checkButton);
    checkButton.addEventListener('click',async()=>{checkButton.disabled=true;checkButton.textContent=language().checking;const ok=await checkFromUser();checkButton.disabled=false;checkButton.textContent=ok?language().checked:language().failed;setTimeout(()=>{if(checkButton&&!checkButton.disabled)checkButton.textContent=language().check;},4000);});
  }
  async function register(){
    if(registration)return registration;if(registering)return registering;
    if(!navigator.serviceWorker)return null;
    registering=navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>{
      registration=reg;
      reg.addEventListener('updatefound',()=>observeInstalling(reg.installing));
      observeInstalling(reg.installing);
      inspectController();return reg;
    }).catch(()=>null).finally(()=>registering=null);
    return registering;
  }
  const check=createChecker({registration:register,visible:()=>document.visibilityState==='visible',online:()=>navigator.onLine!==false});
  async function checkFromUser(){
    if(manualCheck)return false;
    manualCheck=true;revealUpdate();render();
    try{
      if(nativeBusiness&&window.flutter_inappwebview?.callHandler&&!coordinator.status().available){
        void check(true);
        try{return (await window.flutter_inappwebview.callHandler('businessUpdate'))===true;}catch{return false;}
      }
      return await check(true);
    }finally{manualCheck=false;render();}
  }
  function observeInstalling(worker){
    if(!navigator.serviceWorker?.controller||!worker||worker===installingWorker)return;
    fileProgress=null;installingWorker=worker;installing=true;installFailed=false;if(!manualCheck)installDismissed=false;render();
    const changed=()=>{
      if(worker!==installingWorker)return;
      if(worker.state==='redundant'){installing=false;installFailed=true;installingWorker=null;render();return;}
      if(worker.state==='installed'||worker.state==='activating')render();
      if(worker.state==='activated'){installing=false;installFailed=false;installingWorker=null;inspectController();render();}
    };
    worker.addEventListener('statechange',changed);changed();
    if(worker.state==='installing')try{worker.postMessage?.({type:'wf-shell-progress-request'});}catch{}
  }
  function inspectController(){
    const controller=navigator.serviceWorker?.controller;
    if(controller&&controller.state!=='activated'){controller.addEventListener('statechange',inspectController,{once:true});return;}
    if(coordinator.changed(controller)){render();scheduleAuto();}
  }
  function stopTimers(){clearTimeout(checkTimer);checkTimer=0;clearTimeout(autoTimer);autoTimer=0;clearInterval(tickTimer);tickTimer=0;}
  const checkInterval=()=>business||androidHost||window.WFMarkChatApp===true?CHAT_INTERVAL:INTERVAL;
  function checkVisible(){
    clearTimeout(checkTimer);checkTimer=0;
    if(suspended||document.visibilityState!=='visible'){stopTimers();return;}
    check();render();scheduleAuto();checkTimer=setTimeout(checkVisible,checkInterval());
  }
  function interaction(){lastInteraction=Date.now();clearTimeout(autoTimer);autoTimer=0;}
  document.addEventListener('pointerdown',event=>{interaction();drafts.begin(editor(event.target));},{passive:true,capture:true});
  document.addEventListener('focusin',event=>{interaction();drafts.begin(editor(event.target));});
  document.addEventListener('keydown',interaction,{passive:true,capture:true});document.addEventListener('wheel',interaction,{passive:true,capture:true});
  for(const type of ['input','change'])document.addEventListener(type,event=>{interaction();const root=editor(event.target);drafts.touch(root,event.target.type==='file'||root?.id==='stab-product-categories');render();},true);
  document.addEventListener('submit',event=>drafts.submitted(editor(event.target)),true);
  document.addEventListener('reset',event=>{const root=editor(event.target);queueMicrotask(()=>{if(!event.defaultPrevented)drafts.clean(root);});},true);
  document.addEventListener('wf-cashbox-entry-saved',event=>{
    const root=editor(event.target);if(root?.id!=='page-cashboxes')return;
    drafts.clean(root);render();scheduleAuto();
  });
  document.addEventListener('click',event=>{
    const target=event.target.closest?.('button');if(!target)return;
    const root=editor(target);if(!root)return;
    if(root.id==='stab-company'&&/^\s*resetSettingsLogo\s*\(\s*\)\s*;?\s*$/.test(target.getAttribute('onclick')||'')){drafts.touch(root);render();}
    else if(target.matches('.wf-app-identity-actions button[type="button"],.wf-category-form-actions button[type="button"],.wf-category-new,.wf-category-edit'))drafts.clean(root);
    else if(target.closest('.wf-app-identity-cards,.wf-category-image-controls'))drafts.touch(root,true);
  });
  function wrap(name,after){const original=window[name];if(typeof original!=='function')return;window[name]=function(...args){const before=after.before?.();const result=original.apply(this,args);if(result&&typeof result.then==='function')return result.then(value=>{after(value,before);return value;});after(result,before);return result;};}
  wrap('resetCoForm',()=>drafts.clean(document.getElementById('page-add-company')));
  wrap('resetPrForm',()=>drafts.clean(document.getElementById('page-add-product')));
  const savedSettings=(_result,before)=>{if(state().settings!==before)for(const id of ['company','bank','invoice','currency'])drafts.clean(document.getElementById('stab-'+id));};savedSettings.before=()=>state().settings;wrap('saveSettings',savedSettings);
  const savedInvoice=(_result,before)=>{const invoices=state().invoices||[];if(invoices.length!==before.length||invoices.some((invoice,index)=>invoice!==before[index]))drafts.clean(document.getElementById('page-create-invoice'));};savedInvoice.before=()=>[...(state().invoices||[])];wrap('saveInvoice',savedInvoice);
  const savedPayment=(_result,before)=>{const payments=state().payments||[];if(payments.length!==before.length||payments.some((payment,index)=>payment!==before[index]))drafts.clean(document.getElementById('page-payment-management'));};savedPayment.before=()=>[...(state().payments||[])];wrap('addPaymentToInv',savedPayment);
  refreshButton.addEventListener('click',()=>{
    if(!coordinator.status().available&&installFailed&&!installing){void checkFromUser();return;}
    if(!coordinator.status().available&&!installing&&!installFailed&&offerPackage()&&!blocking(safety())){
      // Legacy WebView hands a gesture on this official Pages origin to Android's browser.
      location.assign('https://wowmobilya.github.io/Mark-Robot/android-updates/releases/mark-robot-37.apk');
    }else requestReload(true);
  });
  laterButton.addEventListener('click',()=>{if(coordinator.status().available)coordinator.dismiss();else{installDismissed=true;packageDismissed=true;render();}});
  window.addEventListener('wf-native-update-visibility',event=>{nativeUpdateOpen=event.detail?.open===true;if(nativeUpdateOpen)cancelPendingNavigation?.();render();});
  if(androidHost)window.addEventListener('blur',()=>render());
  navigator.serviceWorker?.addEventListener('message',event=>{
    const data=event.data;
    if(!installing||event.source!==installingWorker||data?.type!=='wf-shell-precache'||!Number.isSafeInteger(data.checked)||!Number.isSafeInteger(data.total)||data.total<1||data.checked<0||data.checked>data.total)return;
    if(fileProgress&&(fileProgress.total!==data.total||fileProgress.checked>=data.checked))return;
    fileProgress={checked:data.checked,total:data.total};render();
  });
  navigator.serviceWorker?.addEventListener('controllerchange',inspectController);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')cancelPendingNavigation?.();checkVisible();});window.addEventListener('focus',checkVisible);window.addEventListener('online',checkVisible);
  if(business)window.addEventListener('offline',()=>{if(installFailed)render();});
  function preserveCachedPage(event){if(event.persisted){fromPageCache=true;preserveResumedDocument=true;}}
  window.addEventListener('pagehide',event=>{suspended=true;cancelPendingNavigation?.();preserveCachedPage(event);stopTimers();});
  window.addEventListener('pageshow',event=>{preserveCachedPage(event);if(suspended||event.persisted){suspended=false;checkVisible();}});
  window.addEventListener('resize',()=>render(),{passive:true});
  window.addEventListener('wf-robot-motion',event=>{cameraBusy=!!event.detail?.active||event.detail?.state==='requesting';render();});
  window.addEventListener('wf-robot-speaking',()=>render());window.addEventListener('wf-offline-voice-change',()=>render());
  new MutationObserver(changes=>{
    if(changes.some(record=>record.attributeName==='data-wf-account-state')&&document.documentElement.dataset.wfAccountState==='ready'&&window.WFAccountAccess?.service?.getSnapshot?.()?.currentAccount){
      if(nativeBusiness&&window.flutter_inappwebview?.callHandler)window.flutter_inappwebview.callHandler('businessUpdate','ready').catch(()=>{});
      // The completed login stays mounted with the last username in its hidden form.
      drafts.clean(document.querySelector('#wfAccountLock[hidden] #wfAccountLoginForm'));
    }
    render();
  }).observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-wf-account-state']});
  new MutationObserver(records=>{for(const {target} of records)if((target.id==='stab-app-identity'||target.id==='stab-product-categories')&&target.getAttribute('aria-busy')!=='true')drafts.settled(target);}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['aria-busy']});
  window.WFAppUpdates={release,takeReturnView,restoreSettings,getSafety:safety,checkFromUser:()=>suspended?Promise.resolve(false):checkFromUser(),check:()=>suspended?Promise.resolve(false):check(),status:()=>coordinator.status(),reveal:revealUpdate,refresh:()=>requestReload(true),markClean:root=>drafts.clean(typeof root==='string'?document.querySelector(root):root),registerGuard:(name,guard)=>{if(typeof guard==='function')guards.set(name,guard);return()=>guards.delete(name);}};
  aboutVersion();render();
  function start(){ready=true;register().then(()=>{render();scheduleAuto();clearTimeout(checkTimer);if(!suspended&&document.visibilityState==='visible')checkTimer=setTimeout(checkVisible,checkInterval());});}
  if(document.readyState==='complete')start();else window.addEventListener('load',start,{once:true});
})();
