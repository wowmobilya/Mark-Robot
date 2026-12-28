(() => {
  'use strict';
  const dict={
    ar:['إدارة مارك','اسم مستخدم المؤسس','كلمة المرور','تسجيل الدخول','تسجيل الخروج','اسم الشركة','إنشاء شركة','نشطة','موقوفة','إيقاف','تفعيل','السابق','التالي','الحسابات','رمز إعداد مالك الشركة، صالح لساعة','تعذّر إتمام العملية. تحقق من الاتصال والصلاحيات.','فتح برنامج الشركة','تأكيد تغيير حالة الشركة؟','الاشتراك والاستخدام','حفظ','السعة التخزينية بالبايت','عدد الأجهزة','الخطة','تاريخ انتهاء الاشتراك','الاستخدام'],
    en:['Mark Admin','Founder username','Password','Sign in','Sign out','Company name','Create company','Active','Suspended','Suspend','Activate','Previous','Next','Accounts','Owner setup code, valid for one hour','Request failed. Check your connection and permissions.','Open company program','Confirm company status change?','Subscription and usage','Save','Storage limit in bytes','Device limit','Plan','Subscription expiry','Usage'],
    tr:['Mark Yönetimi','Kurucu kullanıcı adı','Parola','Oturum aç','Çıkış','Şirket adı','Şirket oluştur','Etkin','Askıda','Askıya al','Etkinleştir','Önceki','Sonraki','Hesaplar','Bir saat geçerli sahip kurulum kodu','İstek başarısız. Bağlantı ve izinleri kontrol edin.','Şirket programını aç','Şirket durumu değiştirilsin mi?','Abonelik ve kullanım','Kaydet','Depolama sınırı (bayt)','Cihaz sınırı','Plan','Abonelik bitişi','Kullanım'],
    fr:['Administration Mark','Identifiant du fondateur','Mot de passe','Connexion','Déconnexion','Nom de société','Créer une société','Active','Suspendue','Suspendre','Activer','Précédent','Suivant','Comptes','Code de configuration du propriétaire valable une heure','Échec de la requête. Vérifiez la connexion et vos droits.','Ouvrir le programme','Confirmer le changement de statut ?','Abonnement et utilisation','Enregistrer','Limite de stockage en octets','Limite d’appareils','Formule','Fin de l’abonnement','Utilisation'],
    ru:['Администрирование Марк','Имя пользователя основателя','Пароль','Войти','Выйти','Название компании','Создать компанию','Активна','Приостановлена','Приостановить','Активировать','Назад','Далее','Аккаунты','Код настройки владельца действует один час','Не удалось выполнить запрос. Проверьте сеть и права.','Открыть программу','Изменить статус компании?','Подписка и использование','Сохранить','Объём хранилища в байтах','Лимит устройств','Тариф','Окончание подписки','Использование']
  };
  const lang=document.querySelector('#lang'),content=document.querySelector('#content'),status=document.querySelector('#status');
  function updateBrand(){
    if(window.WFCompanyInstall||new URL(location.href).searchParams.has('setup'))return;
    const label=dict[lang.value][0];
    const installTitle=document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if(installTitle)installTitle.content=label;
    const release=document.querySelector('.platform-release');
    if(release)release.textContent=label+release.textContent.replace(/^.*?(?= · v|$)/,'');
  }
  const config=window.WOW_CLOUD_CONFIG,t=i=>dict[lang.value][i];
  const el=(tag,text)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;return node;};
  let token='',adminUserId='',verifiedName='',offset=0,generation=0,listSequence=0,expiryTimer,setup=null,draft=null;
  let ownerAlerts=null,tilawaHub=null;
  let serverRobot=null,smartHome=null,companyMonitor=null,market=null;
  const marketHistory=new Map();
  let hostingBilling=null;
  let loginExperience=null;
  let scanner=null,supportInbox=null,supportAlerts={enabled:false,seen:new Set()};
  const trustKey='wow.platform.remember.v1:'+config.endpoint+':'+config.workspaceId;
  const choiceKey='wf.platform.remember-choice.v1:'+config.endpoint+':'+config.workspaceId;
  const retiredKey='wf.platform.session-retired.v1:'+config.endpoint+':'+config.workspaceId+':';
  let authEpoch=0,rememberedId='',pendingContinuationId='',resuming=null,bearerContinuation=null,sessionExpiry=0,sessionExpiryTimer,sessionPaused=false,renewFailures=0,sessionRequest=null;
  function saved(){
    try{
      const raw=localStorage.getItem(trustKey);if(!raw)return null;
      const entry=JSON.parse(raw);
      if(typeof entry.id==='string'&&entry.id&&entry.id.length<=128&&typeof entry.userId==='string'&&entry.userId&&entry.userId.length<=128&&Number.isInteger(entry.version)&&entry.version>=1&&
        typeof entry.refresh==='string'&&entry.refresh.length>0&&entry.refresh.length<=4096&&!localStorage.getItem(retiredKey+entry.id))return entry;
      localStorage.removeItem(trustKey);
    }catch{}
    return null;
  }
  function forget(id=rememberedId){
    if(!id)return;
    // This credential-free marker also fences a refresh already in flight in another tab.
    try{localStorage.setItem(retiredKey+id,'1');}catch{}
    try{const entry=JSON.parse(localStorage.getItem(trustKey)||'null');if(entry?.id===id)localStorage.removeItem(trustKey);}catch{}
    if(rememberedId===id)rememberedId='';
  }
  function canRemember(){try{return isSecureContext&&!!crypto.randomUUID&&!!window.localStorage&&(typeof navigator.locks?.request==='function'||!!window.indexedDB);}catch{return false;}}
  function rememberChoice(){try{return localStorage.getItem(choiceKey)!=='0';}catch{return true;}}
  function stampSession(result){
    const account=result.identity?.currentAccount,session=result.session;
    return result.workspaceId===config.workspaceId&&account?.status==='active'&&account.id&&Number.isInteger(account.sessionVersion)&&account.sessionVersion>=1&&
      typeof session?.access_token==='string'&&session.access_token&&Number.isFinite(session.expires_at)&&session.expires_at*1000>Date.now()&&
      typeof session?.refresh_token==='string'&&session.refresh_token.length>0&&session.refresh_token.length<=4096
      ?{userId:account.id,version:account.sessionVersion,refresh:session.refresh_token}:null;
  }
  // Web Locks are optional. IndexedDB transactions serialize the same scoped
  // continuation on older browsers; the lease contains no token or user data.
  async function rotationTurn(current,run){
    const check=()=>{if(!current())throw failure(-1);};
    if(typeof navigator.locks?.request==='function')return navigator.locks.request(trustKey,()=>{check();return run(check);});
    if(!window.indexedDB)throw failure(2);
    const owner=crypto.randomUUID(),db=await new Promise((resolve,reject)=>{
      const open=indexedDB.open('wf_session_rotation_v1',1);
      open.onupgradeneeded=()=>open.result.createObjectStore('claims');
      open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(failure(2));open.onblocked=()=>reject(failure(2));
    });
    let held=false,lost=false,heartbeat;
    const claim=mode=>new Promise((resolve,reject)=>{
      const tx=db.transaction('claims','readwrite'),store=tx.objectStore('claims'),get=store.get(trustKey);let owned=false;
      get.onsuccess=()=>{
        const previous=get.result,now=Date.now();
        if(mode==='release'){if(previous?.id===owner)store.delete(trustKey);}
        else if(previous?.id===owner||mode==='acquire'&&(!previous||previous.until<=now||previous.until>now+65000)){
          store.put({id:owner,until:now+60000},trustKey);owned=true;
        }
      };
      tx.oncomplete=()=>resolve(owned);tx.onabort=()=>reject(failure(2));tx.onerror=()=>{};
    });
    const guard=()=>{check();if(lost)throw failure(-1);};
    try{
      const deadline=Date.now()+65000;
      while(!held){check();if(Date.now()>deadline)throw failure(2);held=await claim('acquire');if(!held)await new Promise(resolve=>setTimeout(resolve,120));}
      guard();heartbeat=setInterval(()=>{claim('renew').then(ok=>{if(!ok){lost=true;sessionRequest?.abort();}}).catch(()=>{lost=true;sessionRequest?.abort();});},10000);
      return await run(guard);
    }finally{clearInterval(heartbeat);if(held)await claim('release').catch(()=>{});db.close();}
  }
  async function sessionJson(action,params={},bearer){
    const controller=new AbortController(),deadline=setTimeout(()=>controller.abort(),20000);sessionRequest=controller;
    try{
      const reply=await platformFetch(config.endpoint,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal,
        headers:{apikey:config.publishableKey,'Content-Type':'application/json',...(bearer?{Authorization:'Bearer '+bearer}:{})},body:JSON.stringify({action,...params})});
      const data=await reply.json().catch(()=>null);
      return {reply,data};
    }finally{clearTimeout(deadline);if(sessionRequest===controller)sessionRequest=null;}
  }
  let founderMessages=null,founderKey='',pendingContact=null;
  const contactId=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
  const founderScope=()=>token&&adminUserId&&!sessionPaused?JSON.stringify([authEpoch,adminUserId]):'';
  function releaseFounderContact(){
    founderMessages?.dispose();founderMessages=null;founderKey='';
  }
  function ensureFounderContact(){
    const here=founderScope(),key=here+'/'+lang.value;
    if(!here||!window.WFFounderMessages)return;
    if(founderKey!==key){
      releaseFounderContact();
      const current=()=>founderScope()===here&&founderKey===key;
      founderKey=key;
      founderMessages=window.WFFounderMessages.mount({founder:true,lang:lang.value,scope:founderScope,
        request:(action,params)=>request(action,params,current)});
    }
    if(pendingContact&&founderMessages){
      const notice=pendingContact;pendingContact=null;
      if(notice.kind==='founder.call')founderMessages.refresh();
      else founderMessages.open(notice.workspaceId);
    }
  }
  function founderNotice(data){
    if(!contactId(data?.workspaceId)||!contactId(data.contactId)||!['founder.call','founder.message'].includes(data.kind))return;
    pendingContact={workspaceId:data.workspaceId,kind:data.kind};
    if(founderMessages&&founderScope())ensureFounderContact();
  }
  function founderLink(){
    const match=/^#founder-contact\/([^/]+)\/([^/]+)\/(founder\.message|founder\.call)$/.exec(location.hash);
    if(!match)return;
    history.replaceState(history.state,'',location.pathname+location.search+'#home');
    founderNotice({workspaceId:match[1],contactId:match[2],kind:match[3]});
  }
  founderLink();
  window.addEventListener('hashchange',founderLink);
  navigator.serviceWorker?.addEventListener?.('message',event=>{
    if(event.origin!==location.origin||event.data?.type!=='wow-founder-open')return;
    founderNotice(event.data);
  });
  function pauseSession(){
    designerPanel?.close();
    releaseFounderContact();
    if(!token)return;tilawaHub?.close();sessionPaused=true;content.hidden=true;content.inert=true;headerActions.hidden=true;
    content.querySelectorAll('dialog.ac-dialog[open]').forEach(dialog=>dialog.close());
    window.WFPlatformAccountPassword?.close();window.WFPlatformCompanyInspector?.close();window.WFLocationShare?.close();companyProfilePanel?.close();companyProfilePanel=null;
    // #content is a grid in the shared stylesheet; its author display rule can
    // override the browser's [hidden] rule, so a paused private view is explicit.
    content.style.setProperty('display','none','important');headerActions.style.setProperty('display','none','important');
    content.dataset.sessionState='verifying';
    status.textContent=navigator.onLine===false?word(2):({ar:'جارٍ التحقق من الجلسة. تعديلاتك غير المكتملة محفوظة في هذه الصفحة.',en:'Verifying your session. Your unfinished changes stay in this page.',tr:'Oturum doğrulanıyor. Tamamlanmamış değişiklikleriniz bu sayfada korunuyor.',fr:'Vérification de la session. Vos modifications en cours restent dans cette page.',ru:'Проверка сеанса. Незавершённые изменения сохраняются на этой странице.'})[lang.value];
  }
  function unpauseSession(){
    sessionPaused=false;content.hidden=false;content.inert=false;headerActions.hidden=false;
    content.style.removeProperty('display');headerActions.style.removeProperty('display');
    delete content.dataset.sessionState;
    tilawaHub?.show();tilawaHub?.refresh();ensureFounderContact();
    failureIndex=null;status.textContent='';
    if(content.querySelector('.platform-company-page[data-company-view=apps]:not([hidden])')&&!companyProfilePanel)showDestination?.();
  }
  function supersededDenial(active,stamp){
    if(active!==token)return true;
    if(!stamp)return false;
    const latest=saved();
    if(!latest||latest.id!==stamp.id||latest.userId!==stamp.userId||latest.version!==stamp.version){
      // Another explicit sign-in or sign-out owns the device record now.
      // Never retire that replacement using this request's older authority.
      clear();login();return true;
    }
    if(latest.refresh!==stamp.refresh){
      // A sibling tab rotated this continuation. Reject this operation without
      // replay, conceal the old view, and verify the winning continuation here.
      pauseSession();void resume(true).catch(restoreFailed);return true;
    }
    return false;
  }
  async function retireDenied(active,stamp,epoch,actor){
    const current=()=>epoch===authEpoch&&actor===adminUserId;
    if(!current()||supersededDenial(active,stamp))return false;
    pauseSession();
    const retire=()=>{
      if(!current()||supersededDenial(active,stamp))return false;
      forget(stamp?.id||rememberedId);clear();login();return true;
    };
    // Comparing and deleting under the same lock prevents a sibling refresh
    // from installing a new stamp between the check and retirement.
    return stamp?rotationTurn(current,retire):retire();
  }
  function retrySession(epoch){
    clearTimeout(expiryTimer);
    if(epoch!==authEpoch||!saved())return;
    if(token&&Date.now()>=sessionExpiry)pauseSession();
    const delay=Math.min(300000,15000*2**Math.min(renewFailures++,5));
    expiryTimer=setTimeout(()=>{if(epoch===authEpoch&&navigator.onLine!==false)resume(true).catch(restoreFailed);},delay);
  }
  function schedule(session){
    clearTimeout(expiryTimer);clearTimeout(sessionExpiryTimer);renewFailures=0;sessionExpiry=session.expires_at*1000;
    const epoch=authEpoch,deadline=rememberedId?sessionExpiry-30000:sessionExpiry;
    if(rememberedId)sessionExpiryTimer=setTimeout(()=>{if(epoch===authEpoch&&Date.now()>=sessionExpiry)pauseSession();},Math.max(0,Math.min(2147483647,sessionExpiry-Date.now())));
    expiryTimer=setTimeout(()=>{
      if(epoch!==authEpoch)return;
      if(rememberedId){if(navigator.onLine===false)pauseSession();else resume(true).catch(restoreFailed);}
      else if(Date.now()<sessionExpiry)schedule(session);
      else{clear();login();fail(failure(4));}
    },Math.max(0,Math.min(3600000,deadline-Date.now())));
  }
  async function resume(renew=false){
    if(resuming)return resuming;
    if(token&&!renew||!canRemember()||navigator.onLine===false||new URL(location.href).searchParams.has('setup'))return;
    const entry=saved();if(!entry)return;
    if(token&&(!bearerContinuation||entry.id!==bearerContinuation.id||entry.userId!==bearerContinuation.userId||entry.version!==bearerContinuation.version)){
      clear();login();return;
    }
    const epoch=authEpoch,hasView=!!token;pendingContinuationId=entry.id;
    const current=()=>authEpoch===epoch&&navigator.onLine!==false&&saved()?.id===entry.id;
    const task=(async()=>{
      try{
        const restored=await rotationTurn(current,async check=>{
          check();const latest=saved(),used=latest.refresh;
          const {reply,data}=await sessionJson('auth.refresh',{refreshToken:used});check();
          if(saved()?.refresh!==used)throw failure(-1);
          if([401,403].includes(reply.status)){forget(entry.id);throw failure(4);}
          if(!reply.ok)throw failure(reply.status===429?1:2);
          const stamp=stampSession(data);
          if(!stamp||stamp.userId!==entry.userId||stamp.version!==entry.version){forget(entry.id);throw failure(4);}
          // Store the provider rotation immediately. It alone does not authorize
          // any admin screen; a fresh founder-only request below is still required.
          localStorage.setItem(trustKey,JSON.stringify({...stamp,id:entry.id,verifiedAt:Date.now()}));check();
          const probe=await sessionJson('platform.company.list',{offset:0},data.session.access_token);check();
          if(saved()?.refresh!==stamp.refresh)throw failure(-1);
          if(probe.reply.status===401){forget(entry.id);throw failure(4);}
          if(probe.reply.status===403){forget(entry.id);throw failure(3);}
          if(!probe.reply.ok||probe.data?.ok!==true||!Array.isArray(probe.data.companies))throw failure(probe.reply.status===429?1:2);
          return {data,companies:probe.data};
        });
        if(!current())return;
        const {data,companies}=restored;rememberedId=entry.id;
        bearerContinuation={id:entry.id,userId:entry.userId,version:entry.version,refresh:data.session.refresh_token};
        adminUserId=data.identity.currentAccount.id;token=data.session.access_token;verifiedName=data.identity.currentAccount.name||'';
        if(hasView)unpauseSession();else await list(companies);
        if(current()&&token)schedule(data.session);
      }catch(error){
        if(authEpoch!==epoch)return;
        if(error?.index===3||error?.index===4){clear();login();}
        else if(error?.index!==-1||current()){
          if(!hasView&&error?.index!==-1)login();else if(hasView&&Date.now()>=sessionExpiry)pauseSession();
          retrySession(epoch);
        }
        throw error;
      }
    })();
    resuming=task;try{await task;}finally{if(resuming===task)resuming=null;if(pendingContinuationId===entry.id)pendingContinuationId='';}
  }
  let sectionCenter=null,brandList=null,subscriptionClocks=null,remoteClock=null,companyProfilePanel=null;
  let companyTranslation=null;
  let designerPanel=null;
  let manufacturingControl=null;
  let manufacturingLanguage=null,requestQueue=null;
  function clear(){designerPanel?.dispose();designerPanel=null;pendingContact=null;releaseFounderContact();tilawaHub?.dispose();tilawaHub=null;requestQueue?.dispose();requestQueue=null;sectionCenter?.dispose();sectionCenter=null;market?.dispose();market=null;marketHistory.clear();companyMonitor?.dispose();companyMonitor=null;smartHome?.dispose();smartHome=null;appDrafts.clear();sessionRequest?.abort();sessionRequest=null;clearTimeout(sessionExpiryTimer);sessionExpiry=0;sessionPaused=false;pendingContinuationId='';resuming=null;bearerContinuation=null;content.hidden=false;content.inert=false;content.style.removeProperty('display');headerActions.style.removeProperty('display');delete content.dataset.sessionState;manufacturingControl?.dispose();manufacturingControl=null;manufacturingLanguage=null;window.WFPlatformAudio?.setSpeechUser?.(null);companyTranslation?.dispose();companyTranslation=null;window.WFLocationShare?.close();window.WFPlatformAccountPassword?.close();loginExperience?.dispose();loginExperience=null;serverRobot?.dispose();serverRobot=null;hostingBilling?.dispose();hostingBilling=null;ownerAlerts?.dispose();ownerAlerts=null;remoteClock?.dispose();remoteClock=null;subscriptionClocks?.dispose();subscriptionClocks=null;companyProfilePanel?.close();companyProfilePanel=null;window.WFPlatformCompanyInspector?.close();window.WFPlatformShell?.reset();brandList?.dispose();brandList=null;authEpoch++;rememberedId='';showDestination=null;supportInbox?.dispose();supportInbox=null;supportAlerts={enabled:false,seen:new Set()};scanner?.dispose();scanner=null;failureIndex=null;generation++;clearTimeout(expiryTimer);token='';adminUserId='';verifiedName='';offset=0;setup=null;draft=null;content.replaceChildren();status.textContent='';}
  const authWords={
    ar:['تحقق من اسم المستخدم وكلمة المرور.','محاولات كثيرة. انتظر قليلًا ثم أعد المحاولة.','تعذّر الاتصال بالخادم. تحقق من الشبكة ثم أعد المحاولة.','يحتاج هذا الحساب إلى صلاحية مؤسس المنصة لإدارة الشركات.','انتهت جلسة الدخول. سجّل الدخول مجددًا.','إلغاء','تعديل الاسم'],
    en:['Check your username and password.','Too many attempts. Wait a moment before trying again.','Could not reach the server. Check your network and try again.','This account needs platform founder access to manage companies.','Your session expired. Sign in again.','Cancel','Rename'],
    tr:['Kullanıcı adınızı ve parolanızı kontrol edin.','Çok fazla deneme. Biraz bekleyip tekrar deneyin.','Sunucuya ulaşılamadı. Ağınızı kontrol edip tekrar deneyin.','Şirketleri yönetmek için platform kurucusu yetkisi gerekir.','Oturumunuz sona erdi. Yeniden giriş yapın.','İptal','Adını değiştir'],
    fr:['Vérifiez votre identifiant et votre mot de passe.','Trop de tentatives. Patientez avant de réessayer.','Serveur inaccessible. Vérifiez votre connexion et réessayez.','Ce compte doit avoir les droits du fondateur de la plateforme pour gérer les sociétés.','Votre session a expiré. Reconnectez-vous.','Annuler','Renommer'],
    ru:['Проверьте имя пользователя и пароль.','Слишком много попыток. Немного подождите и попробуйте снова.','Не удалось связаться с сервером. Проверьте подключение и повторите попытку.','Для управления компаниями нужны права основателя платформы.','Сеанс истёк. Войдите снова.','Отмена','Переименовать']
  };
  const word=i=>authWords[lang.value][i];
  let failureIndex=null;
  function failure(index){return Object.assign(new Error(),{index});}
  function fail(error){if(error?.index===-1)return;failureIndex=error?.index??null;status.textContent=(failureIndex==null?t(15):word(failureIndex))+(error?.publicCode?' ('+error.publicCode+')':'');}
  async function platformFetch(url,init){
    try{return await fetch(url,init);}catch{throw failure(2);}
  }
  async function request(action,params={},canSend,callerSignal){
    if(action==='guide.ask')return performRequest(action,params,callerSignal,canSend);
    // Reporting must release its refresh controls when a connection hangs.
    const monitoring=action==='billingPush'||action==='billingWatch'||action==='tilawaAdmin'||['subscriptionRequests.list','subscriptionRequests.review','subscriptionRequests.provision','memberApps.list','memberApps.set','plans.list','support.list','company.subscriptionSummaries','company.inspect'].includes(action)||action==='operationsReport'||action==='limits.get'||action==='relay.get'||action==='hostingBilling.get';
    const controller=monitoring||typeof canSend==='function'||action==='company.list'||action==='relay.set'||action==='company.setAccountPassword'||action.startsWith('company.apps.')?new AbortController():null;
    const deadline=controller?setTimeout(()=>controller.abort(),monitoring?19000:action.startsWith('company.apps.')?15000:30000):null;
    try{return await performRequest(action,params,controller?.signal,canSend);}
    finally{if(deadline!==null)clearTimeout(deadline);}
  }
  async function performRequest(action,params,signal,canSend){
    if(navigator.onLine===false)throw failure(2);
    const epoch=authEpoch,actor=adminUserId;
    if(rememberedId&&(sessionPaused||sessionExpiry&&Date.now()>=sessionExpiry-10000))await resume(true);
    if(epoch!==authEpoch||actor!==adminUserId)throw failure(-1);
    if(!token||sessionPaused||sessionExpiry&&Date.now()>=sessionExpiry)throw failure(2);
    if(typeof canSend==='function'&&!canSend())throw failure(-1);
    const designerAction=['designer.summary','designer.state','designer.device','designer.invite'].includes(action);
    if(designerAction&&!/\/wow-cloud\/?$/.test(config.endpoint))throw failure(2);
    const endpoint=designerAction?config.endpoint.replace(/\/wow-cloud\/?$/,'/mark-designer-updates/platform'):action==='guide.ask'?config.endpoint.replace(/\/wow-cloud\/?$/,'/mark-admin-guide'):action==='billingPush'?new URL('/rest/v1/rpc/wow_billing_push',config.endpoint).href:action==='billingWatch'?new URL('/rest/v1/rpc/wow_billing_watch',config.endpoint).href:action==='tilawaAdmin'?new URL('/rest/v1/rpc/tilawa_admin',config.endpoint).href
      :['subscriptionRequests.list','subscriptionRequests.review','subscriptionRequests.provision','memberApps.list','memberApps.set'].includes(action)
      ?config.endpoint.replace(/\/wow-cloud\/?$/,'/mark-subscriptions'):config.endpoint;
    const active=token,sent=bearerContinuation,reply=await platformFetch(endpoint,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal,headers:{'Content-Type':'application/json',apikey:config.publishableKey,Authorization:'Bearer '+active},body:JSON.stringify(action==='billingPush'?{p_device:params.device,p_enabled:params.enabled}:action==='billingWatch'?{}:{...params,action:['push.config','push.subscribe','push.unsubscribe'].includes(action)?action:'platform.'+action})});
    if(epoch!==authEpoch||actor!==adminUserId)throw failure(-1);
    if([401,403].includes(reply.status)&&supersededDenial(active,sent))throw failure(-1);
    if(reply.status===429)throw failure(1);
    if(reply.status===401){if(!await retireDenied(active,sent,epoch,actor))throw failure(-1);throw failure(4);}
    if(reply.status===403&&action==='company.list'){
      const reason=await reply.json().catch(()=>({}));
      if(epoch!==authEpoch||actor!==adminUserId||supersededDenial(active,sent))throw failure(-1);
      if(!await retireDenied(active,sent,epoch,actor))throw failure(-1);
      throw (reason.code==='ACCESS_DENIED'||reason.error==='ACCESS_DENIED'||reason.error?.code==='ACCESS_DENIED')?failure(3):new Error();
    }
    const result=await reply.json().catch(()=>null);
    if(epoch!==authEpoch||actor!==adminUserId)throw failure(-1);
    if((action==='billingPush'||action==='billingWatch'||action==='tilawaAdmin')&&!reply.ok&&['P0001','42501'].includes(result?.code)&&result?.message==='ACCESS_DENIED'){
      if(!await retireDenied(active,sent,epoch,actor))throw failure(-1);
      throw failure(3);
    }
    if(!reply.ok||result?.ok!==true){
      const code=result?.error?.code;
      throw Object.assign(new Error(),{code:typeof code==='string'&&/^[A-Z][A-Z0-9_]{2,60}$/.test(code)?code:'SERVICE_UNAVAILABLE',publicCode:typeof code==='string'&&/^[A-Z][A-Z0-9_]{2,60}$/.test(code)?code:'HTTP '+reply.status,sessionsRevoked:result?.error?.sessionsRevoked===true});
    }
    return result;
  }
  function field(container,index,type='text'){
    const label=el('label',t(index)),input=el('input');input.type=type;label.append(input);container.append(label);return input;
  }
  function btn(container,index,fn){
    const b=el('button',t(index));b.type='button';b.classList.add('platform-interactive');
    window.WFAdminEmoji?.mark(b,({4:'logout',5:'edit',6:'key',9:'stop',10:'check',11:'undo',12:'redo',18:'plan',19:'save',21:'screen'})[index]);
    b.onclick=async()=>{
      if(b.disabled)return;
      b.disabled=true;b.dataset.phase='busy';b.setAttribute('aria-busy','true');
      try{await fn();}catch(reason){fail(reason);}
      finally{b.disabled=false;b.dataset.phase='idle';b.removeAttribute('aria-busy');}
    };container.append(b);return b;
  }
  function submit(form,index,fn){
    const b=el('button',t(index));b.type='submit';b.className='platform-interactive platform-submit';
    window.WFAdminEmoji?.mark(b,({3:'login',6:'plus',9:'stop',10:'check',19:'save'})[index]);
    form.append(b);
    form.onsubmit=async e=>{
      e.preventDefault();if(b.disabled)return;
      b.disabled=true;b.dataset.phase='busy';b.setAttribute('aria-busy','true');
      try{await fn();}catch(reason){fail(reason);}
      finally{b.disabled=false;b.dataset.phase='idle';b.removeAttribute('aria-busy');}
    };
    return b;
  }
  function login(){
    market?.dispose();market=null;marketHistory.clear();
    loginExperience?.dispose();loginExperience=null;
    companyMonitor?.dispose();companyMonitor=null;
    smartHome?.dispose();smartHome=null;
    window.WFPlatformShell?.reset();
    headerActions.hidden=true;headerActions.replaceChildren();
    scanner?.dispose();content.replaceChildren();const form=el('form'),email=field(form,1,'text'),pass=field(form,2,'password');
    form.className='platform-login';
    const visibility={ar:['إظهار','إخفاء'],en:['Show','Hide'],tr:['Göster','Gizle'],fr:['Afficher','Masquer'],ru:['Показать','Скрыть']}[lang.value];
    const row=el('div'),toggle=el('button',visibility[0]);row.className='platform-password';toggle.type='button';
    pass.id='platform-founder-password';const passLabel=pass.parentElement;
    // Keep the password caption as a genuine label; no empty wrapping label
    // should enter the login grid when the input moves beside its visibility button.
    passLabel.htmlFor=pass.id;passLabel.className='platform-password-caption';
    // The input already has a real label; do not duplicate it on the wrapper.
    passLabel.after(row);row.append(pass,toggle);
    toggle.setAttribute('aria-label',visibility[0]+' '+t(2));toggle.setAttribute('aria-controls',pass.id);toggle.setAttribute('aria-pressed','false');
    // The field remains the only copy of the password. Only an explicit edit
    // enables a preview. Never reveal a browser-filled credential.
    let edited=false,maskTimer,lifecycle;
    function preview(show){
      clearTimeout(maskTimer);lifecycle?.abort();lifecycle=null;
      pass.type=show?'text':'password';
      toggle.setAttribute('aria-pressed',String(show));toggle.textContent=visibility[show?1:0];
      toggle.setAttribute('aria-label',toggle.textContent+' '+t(2));
      if(!show)return;
      lifecycle=new AbortController();
      const options={signal:lifecycle.signal};
      window.addEventListener('blur',mask,options);
      document.addEventListener('visibilitychange',mask,options);
      window.addEventListener('pagehide',mask,options);
      resetMaskTimer();
    }
    function resetMaskTimer(){clearTimeout(maskTimer);maskTimer=setTimeout(mask,30000);}
    function mask(){if(pass.type!=='password')preview(false);}
    const filled=()=>pass.matches(':is(:autofill, :-webkit-autofill)');
    pass.addEventListener('input',e=>{
      edited=!!(e.isTrusted&&e.inputType&&pass.value.length&&!filled());
      if(!edited)mask();else if(pass.type==='text')resetMaskTimer();
    });
    toggle.addEventListener('pointerdown',e=>{if(document.activeElement===pass)e.preventDefault();});
    toggle.onclick=()=>{
      if(pass.type!=='password'){mask();return;}
      if(!edited||!pass.value.length||filled()){pass.focus({preventScroll:true});return;}
      preview(true);
    };
    form.addEventListener('invalid',mask,true);
    form.addEventListener('reset',()=>{edited=false;mask();});
    form.addEventListener('focusin',e=>{if(!row.contains(e.target))mask();});
    row.addEventListener('keydown',e=>{if(e.key==='Escape')mask();});

    email.required=pass.required=true;email.autocomplete='username';pass.autocomplete='current-password';content.append(form);
    const remember=el('input');remember.type='checkbox';remember.checked=rememberChoice();
    if(canRemember()){
      const names={ar:'البقاء مسجّلًا على هذا الجهاز',en:'Stay signed in on this device',tr:'Bu cihazda oturum açık kalsın',fr:'Rester connecté sur cet appareil',ru:'Оставаться в системе на этом устройстве'};
      const label=el('label');label.className='platform-remember';label.append(remember,document.createTextNode(names[lang.value]));form.append(label);
      remember.onchange=()=>{try{localStorage.setItem(choiceKey,remember.checked?'1':'0');}catch{}};
    }
    scanner=window.WFOwnerInvite?.mount(content,new URL('../',location.href),lang.value);
    loginExperience=window.WFPlatformLoginExperience?.mount({content,form,language:lang.value,endpoint:config.endpoint,feedback:status})||null;
    const busyLabel={ar:'جارٍ تسجيل الدخول…',en:'Signing in…',fr:'Connexion en cours…',tr:'Giriş yapılıyor…',ru:'Выполняется вход…'};
    const enter=submit(form,3,async()=>{
      const epoch=++authEpoch;
      const current=()=>epoch===authEpoch&&form.isConnected;
      failureIndex=null;status.textContent='';
      edited=false;mask();
      email.readOnly=pass.readOnly=toggle.disabled=remember.disabled=true;
      enter.textContent=busyLabel[lang.value]||busyLabel.en;
      try{
        const {reply:result,data}=await sessionJson('auth.signIn',{founderOnly:true,workspaceId:config.workspaceId,username:email.value.trim(),password:pass.value});
        if(!current())return;
        if(navigator.onLine===false)throw failure(2);
        if(result.status===401)throw failure(0);
        if(result.status===403)throw failure(3);
        if(result.status===429)throw failure(1);
        const {session,identity}=data||{};
        if(!result.ok||data?.ok===false||!session?.access_token||!Number.isFinite(session.expires_at))throw failure(2);
        forget(saved()?.id);bearerContinuation=null;adminUserId=identity?.currentAccount?.id;token=session.access_token;verifiedName=identity?.currentAccount?.name||'';
        try{await list();}catch(error){if(epoch===authEpoch){clear();login();}throw error;}
        if(epoch!==authEpoch||!token)return;
        const stamp=stampSession(data);
        if(remember.checked&&stamp&&canRemember()){
          const entry={...stamp,id:crypto.randomUUID(),verifiedAt:Date.now()};
          try{localStorage.setItem(trustKey,JSON.stringify(entry));rememberedId=entry.id;bearerContinuation={id:entry.id,...stamp};}catch{}
        }
        schedule(session);
      }catch(error){
        if(current()||error?.index===3||error?.index===4)throw error;
        if(!token&&epoch+1===authEpoch&&content.querySelector('.platform-login'))throw error;
      }finally{
        pass.value='';
        email.readOnly=pass.readOnly=toggle.disabled=remember.disabled=false;
        enter.textContent=t(3);
      }
    });
  }
  const salesWords={
    ar:['الحد الأقصى للمستخدمين النشطين','حد تخزين الملفات','وحدة التخزين','سعر الاشتراك','العملة','مدة الاشتراك بالأيام','بلا حد','المستخدمون النشطون','تخزين الملفات الخاصة','الأجهزة المرتبطة','المستخدم','المتبقي','إدارة حسابات الشركة','اترك الحد فارغًا للسماح باستخدام غير محدود.','بدون خطة','غير متاح','حُفظت الخطة','حُفظ الاشتراك','الحد المسموح'],
    en:['Active user limit','File storage limit','Storage unit','Subscription price','Currency','Duration in days','Unlimited','Active users','Private file storage','Linked employee phones','Used','Available','Manage company accounts','Leave a limit blank for unlimited use.','No plan','Unavailable','Plan saved','Subscription saved','Allowed'],
    tr:['Etkin kullanıcı sınırı','Dosya depolama sınırı','Depolama birimi','Abonelik fiyatı','Para birimi','Gün olarak süre','Sınırsız','Etkin kullanıcılar','Özel dosya depolama','Bağlı çalışan telefonları','Kullanılan','Kalan','Şirket hesaplarını yönet','Sınırsız kullanım için sınırı boş bırakın.','Plan yok','Kullanılamıyor','Plan kaydedildi','Abonelik kaydedildi','İzin verilen'],
    fr:['Limite de comptes actifs','Limite de stockage des fichiers','Unité de stockage','Prix de l’abonnement','Devise','Durée en jours','Illimité','Comptes actifs','Stockage des fichiers privés','Téléphones employés associés','Utilisé','Disponible','Gérer les comptes de la société','Laissez une limite vide pour un usage illimité.','Sans formule','Indisponible','Formule enregistrée','Abonnement enregistré','Autorisé'],
    ru:['Лимит активных пользователей','Лимит хранилища файлов','Единица объёма','Цена подписки','Валюта','Срок в днях','Без ограничений','Активные пользователи','Хранилище частных файлов','Привязанные телефоны сотрудников','Использовано','Доступно','Управление аккаунтами компании','Оставьте лимит пустым для использования без ограничений.','Без тарифа','Недоступно','Тариф сохранён','Подписка сохранена','Лимит']
  };
  const addonWords={
    ar:['دقائق صوت شهريًا','دقائق فيديو شهريًا','هواتف إضافية للموظفين','مضاعفة دقائق المكالمات والتخزين',
      'هاتف المالك الأساسي لا يدخل ضمن الحد','10 USD لكل هاتف إضافي / شهر','20 USD / شهر: مضاعفة الصوت والفيديو والتخزين',
      'الإضافات شهريًا','التكلفة التقديرية لدورة الاشتراك','دقائق اتصال فعلية للشهر الحالي (UTC)'],
    en:['Monthly voice minutes','Monthly video minutes','Extra staff phones','Double calls and storage',
      'The primary owner phone does not use a slot','USD 10 per extra staff phone / month',
      'USD 20 / month: double voice, video and storage','Monthly add-ons','Estimated subscription-period total','Measured call minutes for the current UTC month'],
    tr:['Aylık sesli dakika','Aylık video dakikası','Ek çalışan telefonu','Aramaları ve depolamayı ikiye katla',
      'Ana sahibin telefonu bu sınıra dahil değildir','Ek çalışan telefonu başına aylık 10 USD',
      'Aylık 20 USD: arama ve depolama iki kat','Aylık ek ücretler','Dönem tahmini toplamı','Bu UTC ayında gerçekleşen arama dakikaları'],
    fr:['Minutes audio mensuelles','Minutes vidéo mensuelles','Téléphones employés supplémentaires','Doubler appels et stockage',
      'Le téléphone principal du propriétaire est exclu','10 USD par téléphone employé / mois',
      '20 USD / mois : doubler appels et stockage','Options mensuelles','Total estimé pour la période','Minutes réellement enregistrées ce mois UTC'],
    ru:['Минуты аудио в месяц','Минуты видео в месяц','Дополнительные телефоны персонала','Удвоить звонки и хранилище',
      'Основной телефон владельца не занимает слот','10 USD за дополнительный телефон в месяц',
      '20 USD / месяц: удвоение звонков и хранилища','Доплаты в месяц','Расчёт за период','Фактические минуты звонков за месяц UTC']
  };
  const sale=i=>salesWords[lang.value][i];
  const addon=i=>addonWords[lang.value][i];
  const storageUnits={GB:1000000000,MB:1000000,KB:1000,B:1};
  function namedField(form,text,type='text'){
    const label=el('label',text),input=el('input');input.type=type;label.append(input);form.append(label);return input;
  }
  function storageText(bytes){
    const unit=Object.keys(storageUnits).find(u=>bytes>=storageUnits[u])||'B';
    return new Intl.NumberFormat(lang.value,{maximumFractionDigits:2}).format(bytes/storageUnits[unit])+' '+unit;
  }
  async function planEditor(container){
    const {plans}=await request('plans.list');if(!container.isConnected)return;
    if(!Array.isArray(plans)||(window.WFPlatformPricing?.valid&&!window.WFPlatformPricing.valid(plans)))throw failure(2);
    container.replaceChildren();
    const form=el('form'),pick=el('select'),fresh=el('option','＋');fresh.value='';pick.append(fresh);
    form.className='platform-plan-editor';pick.setAttribute('aria-label',t(22));for(const plan of plans){const o=el('option',plan.name);o.value=plan.id;pick.append(o);}
    form.append(pick);const name=field(form,22),users=namedField(form,sale(0),'number'),amount=namedField(form,sale(1),'number');
    const unitLabel=el('label',sale(2)),unit=el('select');for(const u of Object.keys(storageUnits))unit.append(el('option',u));unitLabel.append(unit);form.append(unitLabel);
    const price=namedField(form,sale(3),'number'),currency=namedField(form,sale(4)),duration=namedField(form,sale(5),'number');
    const devices=field(form,21,'number');
    const voiceMinutes=namedField(form,addon(0),'number'),videoMinutes=namedField(form,addon(1),'number');
    voiceMinutes.min=videoMinutes.min='0';voiceMinutes.max=videoMinutes.max='100000';
    voiceMinutes.step=videoMinutes.step='1';
    name.required=true;name.maxLength=100;
    for(const input of [users,devices,duration]){input.min='0';input.step='1';input.max='2147483647';}
    users.max='1000000';duration.min='1';duration.max='36500';amount.min=price.min='0';amount.step='any';price.step='0.0001';price.max='999999999999.9999';currency.maxLength=3;currency.pattern='[A-Za-z]{3}';
    currency.addEventListener('input',()=>{currency.value=currency.value.toUpperCase();});
    let id=crypto.randomUUID();
    pick.onchange=()=>{
      const plan=plans.find(p=>p.id===pick.value);id=plan?.id||crypto.randomUUID();name.value=plan?.name||'';
      devices.value=plan?.deviceLimit??'';users.value=plan?.userLimit??'';
      const bytes=plan?.storageBytes;
      unit.value=bytes==null||bytes===0?'GB':Object.keys(storageUnits).find(u=>bytes%storageUnits[u]===0);
      amount.value=bytes==null?'':bytes/storageUnits[unit.value];
      price.value=plan?.price??'';currency.value=plan?.currency??'';duration.value=plan?.durationDays??'';
      voiceMinutes.value=plan?.voiceMinutes??'';videoMinutes.value=plan?.videoMinutes??'';
    };
    const integer=value=>value===''?null:Number(value);
    form.append(el('small',sale(13)));
    submit(form,19,async()=>{
      const plan=plans.find(p=>p.id===pick.value);
      const bytes=amount.value===''?null:Number(amount.value)*storageUnits[unit.value];
      if(bytes!==null&&!Number.isSafeInteger(bytes)){amount.setCustomValidity(sale(1));amount.reportValidity();amount.setCustomValidity('');return;}
      if((currency.value==='')!==(price.value==='')){const missing=currency.value?price:currency;missing.setCustomValidity(missing.parentElement.textContent);missing.reportValidity();missing.setCustomValidity('');return;}
      await request('plans.save',{id,name:name.value.trim(),userLimit:integer(users.value),storageBytes:bytes,deviceLimit:integer(devices.value),
        price:price.value||null,currency:currency.value||null,durationDays:integer(duration.value),
        voiceMinutes:integer(voiceMinutes.value),videoMinutes:integer(videoMinutes.value),
        version:plan?.version||0});
      await planEditor(container);status.textContent=sale(16);
    });
    container.append(form);
    window.WFPlatformPricing?.mount(container,plans,(tier,existing)=>{
      if(existing){
        pick.value=existing.id;pick.onchange();
      }else{
        pick.value='';pick.onchange();id=tier.id;
        name.value=tier.name;price.value=tier.price;currency.value='USD';duration.value=tier.days;
        users.value='';devices.value=tier.deviceLimit??2;amount.value=(tier.storageBytes??2000000000)/1e9;unit.value='GB';
        voiceMinutes.value=tier.voiceMinutes??500;videoMinutes.value=tier.videoMinutes??250;
      }
      price.focus({preventScroll:true});
      form.scrollIntoView({block:'nearest',behavior:'instant'});
    },request);
  }
  async function subscription(container,company){
    const [state,{plans}]=await Promise.all([request('limits.get',{workspaceId:company.id}),request('plans.list')]);
    if(!container.isConnected)return;
    if(state?.workspaceId!==company.id)throw failure(2);
    container.replaceChildren();const form=el('form'),label=el('label',t(22)),select=el('select'),none=el('option',sale(14));
    none.value='';select.append(none);for(const p of plans){const o=el('option',p.name);o.value=p.id;select.append(o);}select.value=state.planId||'';
    label.append(select);form.append(label);const expiry=field(form,23,'datetime-local');
    const localDate=date=>new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
    container.classList.add('platform-subscription');
    const extras=namedField(form,addon(2),'number');
    extras.min='0';extras.max='100';extras.step='1';extras.value=String(state.extraDevices??0);
    const doubledLabel=el('label'),doubled=el('input'),doubledCaption=el('span',addon(3));
    doubled.type='checkbox';doubled.checked=state.doubleBundle===true;
    doubledLabel.className='platform-addon-toggle';doubledLabel.append(doubled,doubledCaption);
    form.append(doubledLabel);
    const pricing=el('output');pricing.className='platform-addon-price';
    const recalc=()=>{
      const monthCharge=Math.max(0,Number(extras.value)||0)*10+(doubled.checked?20:0);
      const tier=plans.find(p=>p.id===select.value),months=Number(tier?.durationDays||0)<=30?1:Number(tier?.durationDays||0)<=365?12:24;
      const base=Number(tier?.price||0),currency=tier?.currency||'USD';
      const fmt=n=>new Intl.NumberFormat(lang.value,{style:'currency',currency:'USD',maximumFractionDigits:2}).format(n);
      pricing.textContent=addon(7)+': '+fmt(monthCharge)+
        (currency==='USD'&&tier?' · '+addon(8)+': '+fmt(base+monthCharge*months):'');

    };
    extras.addEventListener('input',recalc);doubled.addEventListener('change',recalc);
    select.addEventListener('change',recalc);recalc();
    form.append(el('small',addon(4)),el('small',addon(5)),el('small',addon(6)),pricing);
    const originalDate=state.expiresAt?localDate(new Date(state.expiresAt)):'';
    expiry.value=originalDate;
    window.WFSubscriptionRequests?.renewal({expiry,plans,select,state,language:lang.value,localDate});
    select.onchange=()=>{
      if(select.value===(state.planId||'')){expiry.value=originalDate;return;}
      const days=plans.find(p=>p.id===select.value)?.durationDays;
      expiry.value='';
      if(days){const date=new Date();date.setDate(date.getDate()+days);expiry.value=localDate(date);}
    };
    submit(form,19,async()=>{
      const expiresAt=expiry.value===originalDate?(state.expiresAt||null):expiry.value?new Date(expiry.value).toISOString():null;
      const clocks=subscriptionClocks;
      const receipt=await request('limits.set',{workspaceId:company.id,planId:select.value||null,expiresAt,
        extraDevices:select.value?Number(extras.value):0,doubleBundle:select.value&&doubled.checked,version:state.version});
      if(receipt?.workspaceId!==company.id)throw failure(2);
      clocks?.refreshCompany?.(company.id);
      await subscription(container,company);status.textContent=sale(17);
    });
    const adjust=el('a',storageCopy()[3]);adjust.href='#company/'+company.id+'/usage';adjust.className='storage-shortcut';
    container.append(usageMetrics(state),adjust,form);
  }
  const callSymbols={
    phone:'M21 16.5v3a1.5 1.5 0 0 1-1.7 1.5A19 19 0 0 1 3 4.7 1.5 1.5 0 0 1 4.5 3h3l1.3 4.8-2 1.8a15 15 0 0 0 7.6 7.6l1.8-2Z',
    video:'M3 6h12v12H3z M15 10l6-4v12l-6-4z',
    time:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6v6l4 2',
    settings:'M3 7h8m5 0h5M3 17h2m5 0h11M14 4v6M7 14v6',
    server:'M3 4h18v6H3z M3 14h10v6H3z M6 7h.1 M6 17h.1 M16 12h4l2 2v7h-6z M19 12v3h3'
  };
  function callIcon(name){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','platform-call-symbol');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',callSymbols[name]);svg.append(path);return svg;
  }
  const storageWords={
    ar:["مساحة الشركة","حسب الخطة","سعة مخصّصة","تعديل السعة","إلغاء","السعة الجديدة","اعتماد سعة الخطة","يشمل الاستخدام عمليات الرفع الجارية. يخصّ التعديل هذه الشركة فقط، دون تغيير سعر الاشتراك.","بعد التعديل","لن تُحذف أي ملفات.","سيتوقف رفع ملفات جديدة حتى تتوفر مساحة.","أؤكد خفض السعة","حفظ السعة","جارٍ الحفظ…","حُفظت سعة الشركة.","أدخل قيمة موجبة أو صفرًا تعادل عددًا صحيحًا من البايتات.","تغيّرت السعة أو الخطة. حدّث بيانات الاستخدام قبل إعادة التعديل.","تعذّر تأكيد الحفظ. حدّث بيانات الاستخدام للتحقّق من السعة الحالية.","تعديل السعة متاح لمؤسس المنصة فقط.","تجاوز الحد بمقدار","تغيير السعة غير متاح حاليًا.","تخفيض السعة","تُطبّق السعة المخصّصة حتى تعود إلى سعة الخطة."],
    en:["Company storage","Plan limit","Custom limit","Adjust storage","Cancel","New capacity","Use plan limit","Usage includes uploads in progress. This change only affects this company and does not change the subscription price.","After saving","No files will be deleted.","New uploads will be blocked until space is available.","I confirm the lower limit","Save storage limit","Saving…","Company storage limit saved.","Enter zero or a positive amount equal to a whole number of bytes.","The storage limit or plan changed. Refresh usage before editing again.","Save unconfirmed. Refresh usage to check the current limit.","Only the platform founder can adjust storage.","Over limit by","Storage editing is currently unavailable.","Lower limit","A custom limit applies until you restore the plan limit."],
    tr:["Şirket depolaması","Plan sınırı","Özel sınır","Alanı düzenle","İptal","Yeni kapasite","Plan sınırını kullan","Devam eden yüklemeler kullanıma dahildir. Değişiklik yalnızca bu şirket için geçerlidir. Abonelik fiyatı değişmez.","Kaydettikten sonra","Hiçbir dosya silinmez.","Yer açılana kadar yeni yüklemeler engellenir.","Sınırı düşürmeyi onaylıyorum","Sınırı kaydet","Kaydediliyor…","Şirketin depolama sınırı kaydedildi.","Sıfır veya tam bayt sayısına karşılık gelen pozitif bir değer girin.","Sınır veya plan değişti. Düzenlemeden önce kullanımı yenileyin.","Kayıt doğrulanamadı. Güncel sınırı görmek için kullanımı yenileyin.","Depolamayı yalnızca platform kurucusu değiştirebilir.","Sınır aşımı","Depolama şu anda düzenlenemiyor.","Sınırı düşür","Özel sınır, plan sınırına dönene kadar geçerlidir."],
    fr:["Stockage de la société","Plafond du forfait","Plafond personnalisé","Ajuster le stockage","Annuler","Nouvelle capacité","Revenir au forfait","Les envois en cours sont inclus. Seule cette société est concernée. Le prix de l’abonnement reste inchangé.","Après enregistrement","Aucun fichier ne sera supprimé.","Les nouveaux envois seront bloqués jusqu’à ce que de l’espace soit disponible.","Je confirme la baisse du plafond","Enregistrer le plafond","Enregistrement…","Plafond de stockage enregistré.","Saisissez zéro ou une valeur positive correspondant à un nombre entier d’octets.","Le plafond ou le forfait a changé. Actualisez la consommation avant de réessayer.","Enregistrement non confirmé. Actualisez la consommation pour vérifier le plafond.","Seul le fondateur de la plateforme peut modifier le stockage.","Dépassement","Modification du stockage indisponible.","Baisse du plafond","Le plafond personnalisé reste actif jusqu’au retour au forfait."],
    ru:["Хранилище компании","По тарифу","Свой лимит","Изменить объём","Отмена","Новый объём","Вернуть лимит тарифа","Включая текущие загрузки. Изменится только лимит этой компании. Цена подписки останется прежней.","После сохранения","Файлы не удалятся.","Новые загрузки будут заблокированы, пока не появится свободное место.","Подтверждаю снижение лимита","Сохранить лимит","Сохранение…","Лимит хранилища компании сохранён.","Введите ноль или положительный объём, равный целому числу байтов.","Лимит или тариф изменился. Сначала обновите данные об использовании.","Сохранение не подтверждено. Обновите данные для проверки лимита.","Только основатель платформы может менять лимит.","Превышение лимита","Изменение лимита пока недоступно.","Снижение лимита","Свой лимит действует до возврата к лимиту тарифа."]
  };
  const storageCopy=()=>storageWords[lang.value]||storageWords.en;
  const byteCount=value=>Number.isSafeInteger(value)&&value>=0;
  function storageReady(data){
    const policy=data?.storageControls;
    return policy&&byteCount(policy.version)&&byteCount(data.usedBytes)
      &&[policy.storageBytes,policy.planStorageBytes].every(v=>v===null||byteCount(v))
      &&data.effectiveStorageBytes===(policy.storageBytes??policy.planStorageBytes);
  }
  // Parse the decimal digits as bytes, avoiding float rounding at the quota boundary.
  function storageAmount(raw,unit){
    const digits=raw.trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).replace(/[٫,]/,'.');
    if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(digits))return;
    const [whole,fraction='']=digits.split('.'),places=String(storageUnits[unit]).length-1;
    if(/[1-9]/.test(fraction.slice(places)))return;
    const bytes=Number(whole+fraction.slice(0,places).padEnd(places,'0'));
    if(byteCount(bytes))return bytes;
  }
  const chatCapacityWords={
    "ar": [
      "تخزين واو شات",
      "دون حد خاص",
      "تعديل حد الشات",
      "إزالة حد الشات",
      "يشمل مرفقات المحادثات والصور الشخصية والخلفيات والرفع الجاري لهذه الشركة.",
      "يتوقف قبول مرفقات جديدة، وتبقى الملفات السابقة والرسائل النصية متاحة.",
      "حُفظ حد واو شات.",
      "أدخل صفرًا لإيقاف المرفقات الجديدة. تبقى سعة الشركة ومزوّد الخدمة سارية."
    ],
    "en": [
      "WOW Chat storage",
      "No chat limit",
      "Adjust chat limit",
      "Remove chat limit",
      "Includes attachments, avatars, wallpapers and uploads in progress for this company.",
      "New attachments will pause. Existing files and text messages remain available.",
      "WOW Chat limit saved.",
      "Enter zero to stop new attachments. Company and provider limits still apply."
    ],
    "tr": [
      "WOW Sohbet depolaması",
      "Sohbete özel sınır yok",
      "Sohbet sınırını düzenle",
      "Sohbet sınırını kaldır",
      "Şirketin ekleri, profil resimleri, duvar kağıtları ve devam eden yüklemeleri dahildir.",
      "Yeni ekler durdurulur. Mevcut dosyalar ve metin mesajları kullanılabilir.",
      "WOW Sohbet sınırı kaydedildi.",
      "Yeni ekleri durdurmak için sıfır girin. Şirket ve sağlayıcı sınırları geçerlidir."
    ],
    "fr": [
      "Stockage WOW Chat",
      "Sans plafond dédié",
      "Modifier le plafond du chat",
      "Retirer le plafond du chat",
      "Comprend les pièces jointes, avatars, fonds d’écran et envois en cours de cette société.",
      "Les nouvelles pièces jointes seront suspendues. Les fichiers existants et les messages texte restent accessibles.",
      "Plafond WOW Chat enregistré.",
      "Saisissez zéro pour suspendre les nouvelles pièces jointes. Les limites de la société et du fournisseur restent applicables."
    ],
    "ru": [
      "Хранилище WOW Чата",
      "Без лимита чата",
      "Изменить лимит чата",
      "Убрать лимит чата",
      "Учитываются вложения, аватары, обои и текущие загрузки этой компании.",
      "Новые вложения будут приостановлены. Файлы и текстовые сообщения останутся доступны.",
      "Лимит WOW Чата сохранён.",
      "Введите ноль, чтобы остановить новые вложения. Лимиты компании и провайдера сохраняются."
    ]
  };
  function chatStorageReady(data){
    const cap=data?.chatStorageControls;
    return !!cap&&byteCount(data.chatUsedBytes)&&byteCount(cap.version)&&(cap.storageBytes===null||byteCount(cap.storageBytes));
  }
  function companyStorage(host,data,save,chat=false){
    const w=storageCopy().slice(),policy=chat?{...data.chatStorageControls,planStorageBytes:null}:data.storageControls;
    const used=chat?data.chatUsedBytes:data.usedBytes,current=chat?policy.storageBytes:data.effectiveStorageBytes;
    if(chat){
      const fields=chatCapacityWords[lang.value]||chatCapacityWords.en;
      [0,1,3,6,7,10,14,22].forEach((key,i)=>{w[key]=fields[i];});
    }
    const capacity=n=>n===null?(chat?w[1]:sale(6)):storageText(n);
    const remaining=n=>n===null?null:Math.max(0,n-used);
    const button=(caption,cls)=>{const b=el('button',caption);b.type='button';b.className=cls;return b;};
    const row=(title,value)=>{const r=el('div');r.append(el('small',title),el('bdi',value));return r;};
    const title=el('h4',w[0]),top=el('div'),source=el('span',policy.storageBytes===null?w[1]:w[2]);
    title.prepend(callIcon('server'));top.className='storage-head';top.append(title,source);
    const stats=el('div');stats.className='storage-stats';
    stats.append(row(sale(10),storageText(used)),row(sale(18),capacity(current)),row(sale(11),capacity(remaining(current))));
    const meter=el('div'),fill=el('span');
    meter.className='storage-rail';meter.setAttribute('aria-hidden','true');
    if(current!==null){
      meter.dataset.full=String(used>=current);
      fill.style.inlineSize=(current===0?100:Math.min(100,100*used/current))+'%';meter.append(fill);
    }else meter.hidden=true;
    const alert=el('p');alert.className='storage-alert';
    if(current!==null&&used>=current)alert.textContent=(used>current?w[19]+' '+storageText(used-current)+' · ':'')+w[10];
    const toggle=button(w[3],'storage-toggle'),form=el('form'),note=el('p');
    form.id=chat?'chat-storage-form':'company-storage-form';form.hidden=true;note.setAttribute('role','status');
    toggle.setAttribute('aria-controls',form.id);toggle.setAttribute('aria-expanded','false');
    host.replaceChildren(top,stats,meter,alert,toggle,form,note);
    const inputs=el('div'),unitLabel=el('label',sale(2)),unit=el('select');
    inputs.className='storage-inputs';
    const amount=namedField(inputs,w[5]);amount.inputMode='decimal';amount.maxLength=26;amount.dir='ltr';amount.autocomplete='off';
    unit.dir='ltr';for(const u of Object.keys(storageUnits))unit.append(el('option',u));
    unitLabel.append(unit);inputs.append(unitLabel);
    const presets=el('div'),reset=button(chat?w[6]:w[6]+' · ','storage-reset');
    if(!chat)reset.append(el('bdi',capacity(policy.planStorageBytes)));
    presets.className='storage-presets';
    for(const n of [1,5,10,50]){
      const preset=button(n+' GB','storage-preset');preset.dir='ltr';
      preset.onclick=()=>{amount.value=String(n);unit.value='GB';update();};presets.append(preset);
    }
    const preview=el('p'),warning=el('p'),accept=el('input'),confirm=el('label'),submit=el('button',w[12]);
    confirm.className='storage-confirm';accept.type='checkbox';confirm.append(accept,el('span',w[11]));
    warning.className='storage-alert';preview.className='storage-preview';preview.setAttribute('aria-live','polite');
    submit.type='submit';form.append(el('small',w[7]),inputs,presets,reset,el('small',w[22]),preview,warning,confirm,submit);
    let target;
    function update(restore=false){
      target=restore?null:storageAmount(amount.value,unit.value);
      const next=restore?policy.planStorageBytes:target,valid=next!==undefined;
      const decrease=valid&&next!==null&&(current===null||next<current);
      reset.setAttribute('aria-pressed',String(restore));
      for(const preset of presets.children)preset.setAttribute('aria-pressed',String(target===parseInt(preset.textContent,10)*1e9));
      confirm.hidden=!decrease;accept.checked=false;
      amount.setAttribute('aria-invalid',String(!valid));
      preview.replaceChildren();
      if(valid)preview.append(w[8]+' · ',el('bdi',capacity(next)),' · '+sale(11)+' ',el('bdi',capacity(remaining(next))));
      else preview.textContent=w[15];
      warning.textContent=[decrease?w[21]+' · '+w[9]:'',valid&&next!==null&&next<=used?w[10]:''].filter(Boolean).join(' ');
      submit.disabled=!valid||target===policy.storageBytes||decrease;
      note.textContent='';
    }
    accept.onchange=()=>{submit.disabled=!accept.checked;};
    amount.oninput=unit.onchange=()=>update();
    reset.onclick=()=>{amount.value='';unit.value='GB';update(true);};
    toggle.onclick=event=>{
      form.hidden=!form.hidden;toggle.textContent=form.hidden?w[3]:w[4];
      toggle.setAttribute('aria-expanded',String(!form.hidden));
      if(form.hidden)return;
      unit.value=current?Object.keys(storageUnits).find(u=>current%storageUnits[u]===0):'GB';
      amount.value=current===null?'':String(current/storageUnits[unit.value]);update(policy.storageBytes===null);
      if(event.detail===0)amount.focus();
    };
    form.onsubmit=event=>{
      event.preventDefault();
      if(form.hidden||submit.disabled||target===undefined||target===policy.storageBytes||(!confirm.hidden&&!accept.checked))return;
      save({storageBytes:target,...(chat?{}:{planStorageBytes:policy.planStorageBytes}),version:policy.version},note,chat);
    };
    return toggle;
  }
  function usageMetrics(state,animateFrom){
    const usage=el('dl'),number=new Intl.NumberFormat(lang.value,{maximumFractionDigits:2});
    const numeric=value=>Number.isFinite(value)&&value>=0;
    const capFor=(effective,base)=>Object.hasOwn(state,effective)?state[effective]:
      state.plan&&Object.hasOwn(state.plan,base)?state.plan[base]:state.planId===null?null:undefined;
    const formatNumber=value=>number.format(value);
    if(state.plan?.price!=null&&state.plan.currency)usage.append(el('dt',sale(3)),el('dd',String(state.plan.price)+' '+state.plan.currency));
    if(state.plan?.durationDays!=null)usage.append(el('dt',sale(5)),el('dd',state.plan.durationDays));
    for(const [title,used,limit,format] of [
       [sale(7),state.usedUsers,capFor('effectiveUserLimit','userLimit'),formatNumber],
       [sale(8),state.usedBytes,capFor('effectiveStorageBytes','storageBytes'),storageText],
       [sale(9),state.usedDevices,capFor('effectiveDeviceLimit','deviceLimit'),formatNumber],
       [addon(0),state.usedVoiceMinutes,capFor('effectiveVoiceMinutes','voiceMinutes'),formatNumber],
       [addon(1),state.usedVideoMinutes,capFor('effectiveVideoMinutes','videoMinutes'),formatNumber]
      ]){
      if(animateFrom&&title===sale(8)&&storageReady(state))continue;
      const valid=numeric(used),limited=numeric(limit);
      const values=el('dd');
      const allowed=limit===null?sale(6):limited?format(limit):sale(15);
      const remaining=limit===null?sale(6):limited&&valid?format(Math.max(limit-used,0)):sale(15);
      for(const [caption,value] of [[sale(10),valid?format(used):sale(15)],[sale(18),allowed],[sale(11),remaining]]){
        const item=el('span');item.className='platform-usage-value';item.append(el('small',caption),el('bdi',value));values.append(item);
      }
      const term=el('dt',title);
      if(animateFrom&&(title===addon(0)||title===addon(1))){
        const kind=title===addon(0)?'phone':'video';term.prepend(callIcon(kind));
        if(limited&&valid&&limit>0){
          const fraction=Math.min(1,used/limit),before=animateFrom.get(kind)??0;
          const bar=el('div'),fill=el('span');bar.className='platform-company-minute-bar';
          bar.setAttribute('role','meter');bar.setAttribute('aria-label',title);bar.setAttribute('aria-valuemin','0');
          bar.setAttribute('aria-valuemax',String(limit));bar.setAttribute('aria-valuenow',String(Math.min(limit,used)));
          fill.style.inlineSize=(fraction*100)+'%';bar.append(fill);values.append(bar);
          if(before!==fraction&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
            fill.animate([{inlineSize:(before*100)+'%'},{inlineSize:(fraction*100)+'%'}],{duration:260,easing:'ease-out'});
          }
          animateFrom.set(kind,fraction);
        }else animateFrom.delete(kind);
      }
      usage.append(term,values);
    }
    return usage;
  }
  const companyCallCopy={
    ar:['ضوابط مكالمات الشركة','السماح بمكالمات الشركة','حدّ الصوت الشهري بالدقائق','حدّ الفيديو الشهري بالدقائق','اترك الحقل فارغاً لاعتماد حدّ الباقة. الصفر يمنع هذا النوع من المكالمات.','حفظ ضوابط المكالمات','جارٍ الحفظ…','تم حفظ ضوابط هذه الشركة.','تعذّر تأكيد الحفظ. حدّث القراءة وراجع القيم قبل إعادة المحاولة.','ضوابط المكالمات غير متاحة لهذه الشركة حالياً.','تبدأ دورة الدقائق في','تبدأ الدورة التالية في','آخر قراءة','تُحسب مدة الاتصال مرة واحدة لكل مكالمة، حتى في المكالمات الجماعية.'],
    en:['Company call controls','Allow company calls','Monthly voice limit in minutes','Monthly video limit in minutes','Leave a field empty to use the plan allowance. Zero blocks that call type.','Save call controls','Saving…','Call controls saved for this company.','Could not confirm the save. Refresh and review the values before retrying.','Call controls are currently unavailable for this company.','Minute cycle starts','Next cycle starts','Last checked','Connected time counts once per call, including group calls.'],
    tr:['Şirket arama ayarları','Şirket aramalarına izin ver','Aylık sesli arama sınırı (dakika)','Aylık görüntülü arama sınırı (dakika)','Paket sınırını kullanmak için alanı boş bırakın. Sıfır bu arama türünü engeller.','Arama ayarlarını kaydet','Kaydediliyor…','Bu şirketin arama ayarları kaydedildi.','Kayıt doğrulanamadı. Tekrar denemeden önce yenileyip değerleri kontrol edin.','Şu anda bu şirketin arama ayarlarına erişilemiyor.','Dakika dönemi başlangıcı','Sonraki dönem başlangıcı','Son kontrol','Bağlantı süresi grup aramaları dahil her arama için bir kez sayılır.'],
    fr:['Contrôle des appels de la société','Autoriser les appels de la société','Plafond mensuel des appels audio (minutes)','Plafond mensuel des appels vidéo (minutes)','Laissez un champ vide pour utiliser le forfait. Zéro bloque ce type d’appel.','Enregistrer les réglages','Enregistrement…','Réglages enregistrés pour cette société.','Enregistrement non confirmé. Actualisez les valeurs avant de réessayer.','Les réglages des appels sont momentanément indisponibles pour cette société.','Début du cycle des minutes','Début du prochain cycle','Dernière lecture','La durée connectée est comptée une fois par appel, y compris en groupe.'],
    ru:['Управление звонками компании','Разрешить звонки компании','Месячный лимит голосовых звонков в минутах','Месячный лимит видеозвонков в минутах','Пустое поле означает лимит тарифа. Ноль блокирует этот тип звонков.','Сохранить настройки звонков','Сохранение…','Настройки звонков компании сохранены.','Сохранение не подтверждено. Обновите данные и проверьте значения перед повтором.','Настройки звонков компании сейчас недоступны.','Начало периода учёта минут','Начало следующего периода','Последняя проверка','Время соединения учитывается один раз за звонок, в том числе групповой.']
  };
  const ownerReadingWords={
    ar:['الشركات في هذه الصفحة','نشطة','موقوفة','حسابات الأعضاء','استخدام الأعضاء','الملفات المملوكة','حجم الملفات (بايت)','المكالمات التي بدأها العضو','من','حتى','إدارة الاشتراك','لا توجد حسابات أعضاء'],
    en:['Companies on this page','Active','Suspended','Member accounts','Member usage','Owned files','File size (bytes)','Calls initiated','From','Through','Manage subscription','No member accounts'],
    tr:['Bu sayfadaki şirketler','Etkin','Askıda','Üye hesapları','Üye kullanımı','Sahip olunan dosyalar','Dosya boyutu (bayt)','Başlatılan aramalar','Başlangıç','Bitiş','Aboneliği yönet','Üye hesabı yok'],
    fr:['Sociétés de cette page','Actives','Suspendues','Comptes membres','Utilisation par membre','Fichiers détenus','Taille des fichiers (octets)','Appels lancés','Du','au','Gérer l’abonnement','Aucun compte membre'],
    ru:['Компании на этой странице','Активные','Приостановленные','Учётные записи','Использование участниками','Файлы участника','Размер файлов (байты)','Начатые звонки','С','по','Управление подпиской','Нет учётных записей']
  };
  function memberUsage(workspaceId,words){
    const locale=lang.value,w=ownerReadingWords[locale],box=el('details'),body=el('div'),subscription=el('a',w[10]);
    box.className='platform-member-usage';subscription.href='#company/'+workspaceId+'/subscription';
    box.append(el('summary',w[4]),body,subscription);
    const counts=new Intl.NumberFormat(locale),dates=new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeZone:'UTC'});
    const count=value=>Number.isSafeInteger(value)&&value>=0?counts.format(value):'—';
    const stamp=value=>Number.isFinite(Date.parse(value))?dates.format(new Date(value)):'—';
    let pending=false,loaded=false;
    async function read(offset){
      if(pending)return;pending=true;body.replaceChildren(el('p',words[8]));body.setAttribute('aria-busy','true');
      try{
        const data=await request('company.inspect',{workspaceId,section:'usage',offset});
        if(!box.isConnected)return;
        if(data.workspace?.id!==workspaceId||!Array.isArray(data.items)||data.offset!==offset||data.section!=='usage')throw Error();
        loaded=true;body.replaceChildren();
        body.append(el('p',w[7]+' · '+w[8]+' '+stamp(data.periodStart)+' '+w[9]+' '+stamp(data.capturedAt)+' UTC'));
        for(const member of data.items){
          const line=el('section'),name=el('strong',member.name),metrics=el('dl');name.dir='auto';
          for(const [label,value] of [[w[5],member.ownedFileCount],[w[6],member.ownedFileBytes],[w[7],member.callsInitiatedThisMonth]])
            metrics.append(el('dt',label),el('dd',count(value)));
          line.append(name,metrics);body.append(line);
        }
        if(!data.items.length)body.append(el('p',w[11]));
        for(const [label,target] of [[t(11),offset-40],[t(12),offset+40]]){
          if(target<0||target>=data.total)continue;
          const jump=el('button',label);jump.type='button';jump.onclick=()=>read(target);body.append(jump);
        }
      }catch{
        if(!box.isConnected)return;
        const retry=el('button',words[3]);retry.type='button';retry.onclick=()=>read(offset);body.replaceChildren(el('p',words[9]),retry);
      }finally{pending=false;body.removeAttribute('aria-busy');}
    }
    box.ontoggle=()=>{if(box.open&&!loaded)read(0);};return box;
  }
  function mountCompanyUsage(host,workspaceId,words){
    const panel=el('section'),head=el('header'),title=el('h3',words[6]),reload=el('button',words[7]);
    const note=el('p'),body=el('div');
    panel.className='platform-company-usage';body.className='platform-subscription';
    reload.type='button';note.setAttribute('role','status');head.append(title,reload);
    const storage=el('div'),chatStorage=el('div'),w=storageCopy();storage.className='company-storage';
    chatStorage.className='chat-storage';
    panel.append(head,note,storage,chatStorage,el('p',addon(9)),el('p',addon(4)),body,memberUsage(workspaceId,words));host.replaceChildren(panel);
    const copy=companyCallCopy[lang.value]||companyCallCopy.en,progress=new Map();
    let alive=true,dirty=false,saving=false,reading=false;
    const active=()=>alive&&panel.isConnected;
    const editingStorage=()=>[storage,chatStorage].some(host=>host.querySelector('form:not([hidden])'));
    async function saveStorage(storageControls,message,chat){
      const host=chat?chatStorage:storage,key=chat?'chatStorageControls':'storageControls';
      if(!active()||saving||reading||storage.inert)return;
      saving=reload.disabled=chatStorage.inert=storage.inert=body.inert=true;message.textContent=w[13];
      try{
        const receipt=await request('limits.set',{workspaceId,[key]:storageControls},active);
        if(!active())return;
        const saved=receipt?.[key];
        if(receipt?.workspaceId!==workspaceId||!(chat?chatStorageReady:storageReady)(receipt)||saved.version!==storageControls.version+1
          ||saved.storageBytes!==storageControls.storageBytes||saved.planStorageBytes!==storageControls.planStorageBytes)throw failure(2);
        const toggle=companyStorage(host,receipt,saveStorage,chat);
        chatStorage.inert=storage.inert=false;host.querySelector('[role=status]').textContent=chat?(chatCapacityWords[lang.value]||chatCapacityWords.en)[6]:w[14];toggle.focus({preventScroll:true});
      }catch(error){
        if(!active())return;
        const denied=['ACCESS_DENIED','FORBIDDEN'].includes(error?.code)||error?.publicCode==='HTTP 403';
        // A lost reply may hide a successful write. Require a new read, never replay.
        if(denied)(chat?storage:chatStorage).replaceChildren();
        host.replaceChildren(el('p',denied?w[18]:error?.code==='CONFLICT'?w[16]:w[17]));
        host.firstChild.setAttribute('role','alert');host.firstChild.tabIndex=-1;chatStorage.inert=storage.inert=false;host.firstChild.focus();
      }finally{saving=reload.disabled=chatStorage.inert=storage.inert=body.inert=false;}
    }
    function render(data,preserveStorage=false){
      if(!preserveStorage||!editingStorage()){
        if(storageReady(data))companyStorage(storage,data,saveStorage);
        else storage.replaceChildren(el('p',w[20]));
        if(chatStorageReady(data))companyStorage(chatStorage,data,saveStorage,true);
        else chatStorage.replaceChildren();
      }
      dirty=false;
      const policy=data.callControls;
      body.replaceChildren(usageMetrics(data,progress));
      if(typeof policy?.enabled!=='boolean'||!Number.isSafeInteger(policy.version)){
        body.append(el('p',copy[9]));return;
      }
      const form=el('form'),enabled=el('input'),toggle=el('label'),actions=el('div');
      form.className='platform-company-call-policy';enabled.type='checkbox';enabled.checked=policy.enabled;
      toggle.className='platform-addon-toggle';toggle.append(enabled,el('span',copy[1]));
      const heading=el('h4',copy[0]);heading.prepend(callIcon('settings'));form.append(heading,toggle);
      const voice=namedField(form,copy[2],'number'),video=namedField(form,copy[3],'number');
      voice.parentElement.prepend(callIcon('phone'));video.parentElement.prepend(callIcon('video'));
      for(const [input,cap] of [[voice,policy.voiceMinutes],[video,policy.videoMinutes]]){
        input.min='0';input.max='100000';input.step='1';input.value=cap==null?'':String(cap);
      }
      form.append(el('small',copy[4]),el('small',copy[13]));
      const utcDate=new Intl.DateTimeFormat(lang.value,{dateStyle:'medium',timeZone:'UTC'});
      for(const [caption,stamp] of [[copy[10],policy.periodStart],[copy[11],policy.periodEnd]]){
        if(Number.isFinite(Date.parse(stamp))){
          const date=el('small',caption+' · '+utcDate.format(new Date(stamp))+' UTC');date.prepend(callIcon('time'));form.append(date);
        }
      }
      const submitButton=el('button',copy[5]);submitButton.type='submit';submitButton.disabled=true;
      actions.append(submitButton);form.append(actions);body.prepend(form);
      const capValue=input=>input.value===''?null:input.valueAsNumber;
      function changed(){
        dirty=enabled.checked!==policy.enabled||capValue(voice)!==policy.voiceMinutes||capValue(video)!==policy.videoMinutes;
        submitButton.disabled=!dirty||!form.checkValidity();
      }
      form.addEventListener('input',changed);form.addEventListener('change',changed);
      form.onsubmit=async event=>{
        event.preventDefault();if(saving||reading||!dirty||!form.reportValidity())return;
        const callControls={version:policy.version,enabled:enabled.checked,voiceMinutes:capValue(voice),videoMinutes:capValue(video)};
        saving=true;note.textContent=copy[6];reload.disabled=chatStorage.inert=storage.inert=true;
        for(const input of form.elements)input.disabled=true;
        try{
          const updated=await request('limits.set',{workspaceId,callControls});
          if(updated?.workspaceId!==workspaceId)throw failure(2);
          const saved=updated.callControls;
          if(!saved||saved.enabled!==callControls.enabled||saved.voiceMinutes!==callControls.voiceMinutes||saved.videoMinutes!==callControls.videoMinutes)throw Error();
          if(active()){render(updated,true);note.textContent=copy[7];}
        }catch{
          if(active()){dirty=true;note.textContent=copy[8];}
        }finally{saving=false;reload.disabled=chatStorage.inert=storage.inert=false;}
      };
    }
    async function read(automatic=false){
      if(!active()||reading||saving||(automatic&&(document.hidden||dirty||editingStorage()||panel.contains(document.activeElement))))return;
      reading=true;reload.disabled=chatStorage.inert=storage.inert=true;
      const previous=body.querySelector('form');
      if(previous)previous.inert=true;
      if(!automatic)note.textContent=words[8];
      try{
        const data=await request('limits.get',{workspaceId});
        if(data?.workspaceId!==workspaceId)throw failure(2);
        if(active()){render(data);note.textContent=copy[12]+' · '+new Intl.DateTimeFormat(lang.value,{timeStyle:'short'}).format(new Date());}
      }catch(error){
        if(active()){
          const denied=['ACCESS_DENIED','FORBIDDEN'].includes(error?.code)||error?.publicCode==='HTTP 403';
          if(denied){storage.replaceChildren();chatStorage.replaceChildren();body.replaceChildren();}
          note.textContent=denied?w[18]:words[9];
        }
      }finally{reading=false;reload.disabled=chatStorage.inert=storage.inert=false;if(previous)previous.inert=false;}
    }
    reload.onclick=()=>read();read();
    const timer=setInterval(()=>read(true),60000);
    return {close(){alive=false;clearInterval(timer);panel.remove();}};
  }
  const activationWords={
    ar:['إعداد المالك','مالك نشط','دعوة بانتظار التفعيل','انتهت صلاحية الدعوة','لم تُصدر دعوة','إصدار دعوة جديدة','إرسال بريد استعادة الحساب','تأكيد إرسال رابط الاستعادة إلى البريد الموثّق للمالك','طُلب إرسال رابط الاستعادة.','تُلغي الدعوة الجديدة أي دعوة معلّقة لهذه الشركة.'],
    en:['Owner setup','Owner active','Invitation pending','Invitation expired','No invitation issued','Issue new invitation','Send recovery email','Confirm sending a recovery link to the owner’s verified mailbox','Recovery email requested.','A new invitation replaces any pending invitation for this company.'],
    tr:['Sahip kurulumu','Sahip etkin','Davet bekliyor','Davet süresi doldu','Davet gönderilmedi','Yeni davet oluştur','Kurtarma e-postası gönder','Sahibin doğrulanmış adresine kurtarma bağlantısı gönderimini onayla','Kurtarma e-postası istendi.','Yeni davet bu şirketin bekleyen davetinin yerini alır.'],
    fr:['Configuration du propriétaire','Propriétaire actif','Invitation en attente','Invitation expirée','Aucune invitation','Émettre une invitation','Envoyer le courriel de récupération','Confirmer l’envoi du lien de récupération à l’adresse vérifiée du propriétaire','Courriel de récupération demandé.','La nouvelle invitation remplace celle en attente pour cette société.'],
    ru:['Настройка владельца','Владелец активен','Ожидается активация','Приглашение истекло','Приглашение не выдавалось','Создать приглашение','Отправить письмо для восстановления','Подтвердите отправку ссылки на проверенную почту владельца','Письмо для восстановления запрошено.','Новое приглашение заменит ожидающее приглашение этой компании.']
  };
  const ownerGuide={
    ar:['فتح دعوة المالك','إذا لم يصل الرد داخل التطبيق، يختار المالك على هاتفه «اشتراك أو انضمام» ثم «رمز أو رابط» ويمسح الرمز أو يلصق الرابط.','شارك الدعوة مع المالك فقط.','تحقّق من هوية صاحب الطلب قبل منحه صلاحيات مالك الشركة.'],
    en:['Open owner invitation','If no reply appears in the app, the owner can choose “Subscribe or join” then “QR or link” on their phone to scan the code or paste the link.','Share the invitation only with the owner.','Verify the applicant’s identity before granting owner access.'],
    tr:['Sahip davetini aç','Uygulamada yanıt yoksa şirket sahibi telefonunda “Abonelik veya katılım” ardından “QR veya bağlantı” seçeneğini açıp kodu tarayabilir veya bağlantıyı yapıştırabilir.','Daveti yalnızca şirket sahibiyle paylaşın.','Sahip yetkisi vermeden önce başvuranın kimliğini doğrulayın.'],
    fr:['Ouvrir l’invitation du propriétaire','Sans réponse dans l’application, le propriétaire choisit « Abonnement ou accès » puis « QR ou lien » sur son téléphone pour scanner le code ou coller le lien.','Partagez l’invitation uniquement avec le propriétaire.','Vérifiez l’identité du demandeur avant de lui accorder les droits de propriétaire.'],
    ru:['Открыть приглашение владельца','Если в приложении нет ответа, владелец может на телефоне выбрать «Подписка или вход», затем «QR или ссылка» и отсканировать код или вставить ссылку.','Передавайте приглашение только владельцу.','Проверьте личность заявителя, прежде чем предоставлять права владельца.']
  };
  const inactiveOwnerWords={
    ar:['حساب المالك موقوف','انتهت صلاحية حساب المالك','حساب المالك غير متاح'],
    en:['Owner account suspended','Owner account expired','Owner account unavailable'],
    tr:['Sahip hesabı askıda','Sahip hesabının süresi doldu','Sahip hesabı kullanılamıyor'],
    fr:['Compte propriétaire suspendu','Compte propriétaire expiré','Compte propriétaire indisponible'],
    ru:['Аккаунт владельца приостановлен','Срок действия аккаунта владельца истёк','Аккаунт владельца недоступен']
  };
  const inactiveOwnerLabels=()=>{
    const [owner_suspended,owner_expired,owner_unavailable]=inactiveOwnerWords[lang.value];
    return {owner_suspended,owner_expired,owner_unavailable};
  };
  const inviteCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
  async function ownerSetup(container,company,onVerified,onIssued){
    const w=activationWords[lang.value],checkedSetup=setup,activation=await request('company.activation',{workspaceId:company.id});
    if(!container.isConnected)return;
    onVerified?.(activation,checkedSetup);
    if(activation.state==='awaiting_approval'){
      const copy={
        ar:['طلب تفعيل المالك','تفعيل حساب المالك','أعد تشغيل الشركة أولًا لتتمكن من تفعيل الحساب.'],
        en:['Owner activation request','Activate owner account','Resume the company before activating this account.'],
        tr:['Sahip etkinleştirme isteği','Sahip hesabını etkinleştir','Hesabı etkinleştirmeden önce şirketi yeniden etkinleştirin.'],
        fr:['Demande d’activation du propriétaire','Activer le compte propriétaire','Réactivez la société avant d’activer ce compte.'],
        ru:['Запрос на активацию владельца','Активировать аккаунт владельца','Сначала возобновите работу компании.']
      }[lang.value];
      const identity=el('p',activation.name+' · '+activation.username);identity.dir='auto';
      container.replaceChildren(el('h3',copy[0]),identity);
      if(!activation.canApprove){container.append(el('p',copy[2]));return;}
      const review={
        ar:['مراجعة طلب التفعيل','بعد الموافقة، يقدر هذا الشخص يدخل كمالك للشركة.','الشركة','صاحب الطلب','تأكيد تفعيل المالك','رجوع','تحقّق من حالة الطلب'],
        en:['Review activation request','Approval gives this person access as the company owner.','Company','Applicant','Confirm owner activation','Back','Check request status'],
        tr:['Etkinleştirme talebini incele','Onay verdiğinizde bu kişi şirket sahibi olarak giriş yapabilir.','Şirket','Başvuran','Sahip etkinleştirmesini onayla','Geri','Talep durumunu kontrol et'],
        fr:['Examiner la demande','Après approbation, cette personne pourra se connecter en tant que propriétaire.','Société','Demandeur','Confirmer l’activation du propriétaire','Retour','Vérifier la demande'],
        ru:['Проверка заявки','После одобрения этот пользователь сможет войти как владелец компании.','Компания','Заявитель','Подтвердить активацию владельца','Назад','Проверить статус заявки']
      }[lang.value];
      const confirmBox=el('section');confirmBox.className='platform-owner-review';confirmBox.hidden=true;
      const approve=btn(container,19,async()=>{
        if(confirmBox.hidden){confirmBox.hidden=false;approve.hidden=true;cancel.focus();}
      });
      const heading=el('h4',review[0]),identityList=el('dl');
      for(const [label,value] of [[review[2],company.name],[review[3],activation.name+' · @'+activation.username]]){
        const item=el('dd');item.append(el('bdi',value));identityList.append(el('dt',label),item);
      }
      const actions=el('div'),cancel=el('button',review[5]);cancel.type='button';
      cancel.onclick=()=>{confirmBox.hidden=true;approve.hidden=false;approve.focus();};
      actions.append(cancel);
      const confirm=btn(actions,19,async()=>{
        if(!container.isConnected||confirmBox.hidden||!activation.ownerId)return;
        cancel.disabled=true;
        try{
          const reply=await request('company.approveOwner',{workspaceId:company.id,ownerId:activation.ownerId});
          if(reply.state!=='active')throw Error('INVALID_RESPONSE');
          window.dispatchEvent(new Event('wow-owner-approval-changed'));
          if(container.isConnected)await ownerSetup(container,company,onVerified,onIssued);
        }catch(error){
          if(container.isConnected){
            const message=el('p',t(15));message.setAttribute('role','status');
            container.replaceChildren(message);
            const retry=btn(container,19,()=>ownerSetup(container,company,onVerified,onIssued));
            retry.textContent=review[6];retry.focus();
          }
          throw error;
        }
      });
      confirm.textContent=review[4];confirm.disabled=!activation.ownerId;
      confirmBox.append(heading,identityList,el('p',review[1]),actions);container.append(confirmBox);
      approve.textContent=copy[1];return;
    }
    const inactive=inactiveOwnerLabels();
    if(Object.hasOwn(inactive,activation.state)){
      container.replaceChildren(el('h3',w[0]),el('p',inactive[activation.state]));
      return;
    }
    const i=['active','pending','expired','unissued'].indexOf(activation.state);
    if(i<0)throw Error();
    container.replaceChildren(el('h3',w[0]),el('p',w[i+1]));
    if(activation.expiresAt&&i!==0){const at=new Date(activation.expiresAt);if(Number.isFinite(at.valueOf()))container.append(el('time',at.toLocaleString(lang.value)));}
    const recovering=i===0;
    if(recovering&&activation.canRecover!==true)return;
    const button=el('button',w[recovering?6:5]);button.type='button';container.append(button);
    button.onclick=()=>{
      button.hidden=true;
      const form=el('form'),message=el('p',recovering?w[7]:w[9]+' '+ownerGuide[lang.value][2]),cancel=el('button',word(5));
      form.setAttribute('aria-label',w[0]);form.append(message,cancel);container.append(form);
      cancel.type='button';cancel.onclick=()=>{form.remove();button.hidden=false;button.focus();};
      form.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();cancel.click();}};
      let staged='';
      submit(form,19,async()=>{
        if(recovering){await request('company.recover',{workspaceId:company.id,confirmed:true});if(!container.isConnected)return;
          container.replaceChildren(el('p',w[8]));}
        else{
          staged||=inviteCode();cancel.disabled=true;
          try{await request('company.reissue',{workspaceId:company.id,setupToken:staged});}
          finally{cancel.disabled=false;}
          if(!container.isConnected)return;
          form.remove();button.hidden=false;
          onIssued(staged);
        }
      });form.querySelector('button[type=submit]').textContent=w[recovering?6:5];cancel.focus();
    };
  }
  const destinations={
    ar:['الشركات','الباقات','الدعم','أقسام الإدارة','لا توجد شركات بعد.','المكالمات'],
    en:['Companies','Plans','Support','Administration sections','No companies yet.','Calls'],
    tr:['Şirketler','Paketler','Destek','Yönetim bölümleri','Henüz şirket yok.','Aramalar'],
    fr:['Sociétés','Formules','Support','Sections d’administration','Aucune société pour le moment.','Appels'],
    ru:['Компании','Тарифы','Поддержка','Разделы управления','Компаний пока нет.','Звонки']
  };
  const deleteCompanyWords={
      "ar": {
          "success": "تم حذف الشركة نهائيًا",
          "action": "حذف الشركة",
          "heading": "حذف نهائي من الخادم",
          "loading": "جارِ التحقق من بيانات الشركة…",
          "warning": "هذه الشركة فارغة. سيُحذف سجلها نهائيًا.",
          "blocked": "تعذّر السماح بحذف هذه الشركة. راجع حالة الحماية والملفات المرتبطة.",
          "type": "اكتب اسم الشركة كما يظهر للتأكيد",
          "check": "أتحمل مسؤولية حذف الشركة المحددة نهائيًا.",
          "confirm": "تأكيد الحذف النهائي",
          "cancel": "إلغاء",
          "error": "تعذّر التحقق من نتيجة الحذف. حدّث القائمة قبل إعادة المحاولة.",
          "keyword": "حذف",
          "first": "التأكيد الأول: اكتب «حذف»",
          "second": "التأكيد الثاني: اكتب «حذف» مرة أخرى",
          "next": "الانتقال إلى التأكيد الثاني",
          "repeat": "راجعت اسم الشركة وأتحمل مسؤولية حذفها مع بياناتها المرتبطة.",
          "review": "تأكيد 2 من 2 — الحذف نهائي ولا يمكن التراجع.",
          "back": "رجوع",
          "linkedWarning": "تحتوي الشركة على بيانات مرتبطة. سيحذف التأكيد النهائي الشركة وحساباتها وبياناتها من الخادم."
      },
      "en": {
          "success": "Company permanently deleted",
          "action": "Delete company",
          "heading": "Permanently delete from server",
          "loading": "Checking company data…",
          "warning": "This company is empty. Its company record will be permanently deleted.",
          "blocked": "Deletion is unavailable. Check company protection and linked files.",
          "type": "Type the exact company name to confirm",
          "check": "I accept responsibility for permanently deleting this company.",
          "confirm": "Permanently delete",
          "cancel": "Cancel",
          "error": "Could not verify the result. Refresh the company list before trying again.",
          "keyword": "حذف",
          "first": "Confirmation 1: type Arabic «حذف»",
          "second": "Confirmation 2: type «حذف» again",
          "next": "Proceed to final confirmation",
          "repeat": "I checked the company name and accept responsibility for deleting it and its linked data.",
          "review": "Confirmation 2 of 2 — this cannot be undone.",
          "back": "Back",
          "linkedWarning": "This company has linked data. Final confirmation permanently deletes the company, its accounts and its data from the server."
      },
      "tr": {
          "success": "Şirket kalıcı olarak silindi",
          "action": "Şirketi sil",
          "heading": "Sunucudan kalıcı olarak sil",
          "loading": "Şirket verileri denetleniyor…",
          "warning": "Bu şirket boş. Şirket kaydı kalıcı olarak silinecek.",
          "blocked": "Silme işlemi kullanılamıyor. Şirket korumasını ve bağlı dosyaları kontrol edin.",
          "type": "Onay için şirket adını aynen yazın",
          "check": "Bu şirketi kalıcı olarak silmenin sorumluluğunu kabul ediyorum.",
          "confirm": "Kalıcı olarak sil",
          "cancel": "İptal",
          "error": "Silme sonucu doğrulanamadı. Tekrar denemeden önce şirket listesini yenileyin.",
          "keyword": "حذف",
          "first": "1. onay: Arapça «حذف» yazın",
          "second": "2. onay: yeniden «حذف» yazın",
          "next": "İkinci onaya geç",
          "repeat": "Şirket adını kontrol ettim. Şirketi ve bağlı verilerini silmenin sorumluluğunu kabul ediyorum.",
          "review": "Onay 2/2 — geri alınamaz.",
          "back": "Geri",
          "linkedWarning": "Şirketin bağlı verileri var. Son onay şirketi, hesaplarını ve verilerini sunucudan kalıcı olarak siler."
      },
      "fr": {
          "success": "Entreprise supprimée définitivement",
          "action": "Supprimer la société",
          "heading": "Suppression définitive du serveur",
          "loading": "Vérification des données…",
          "warning": "Cette société est vide. Sa fiche sera définitivement supprimée.",
          "blocked": "La suppression est indisponible. Vérifiez la protection de la société et les fichiers associés.",
          "type": "Saisissez exactement le nom de la société",
          "check": "J’assume la responsabilité de supprimer définitivement cette société.",
          "confirm": "Supprimer définitivement",
          "cancel": "Annuler",
          "error": "Résultat incertain. Actualisez la liste des sociétés avant de réessayer.",
          "keyword": "حذف",
          "first": "Confirmation 1 : écrivez «حذف» en arabe",
          "second": "Confirmation 2 : écrivez encore «حذف»",
          "next": "Dernière confirmation",
          "repeat": "J’ai vérifié le nom et j’assume la suppression de cette société et de ses données.",
          "review": "Confirmation 2 sur 2 — action irréversible.",
          "back": "Retour",
          "linkedWarning": "La confirmation finale supprimera définitivement cette société, ses comptes et ses données du serveur."
      },
      "ru": {
          "success": "Компания удалена безвозвратно",
          "action": "Удалить компанию",
          "heading": "Безвозвратное удаление с сервера",
          "loading": "Проверка данных компании…",
          "warning": "Компания пуста. Запись о ней будет удалена навсегда.",
          "blocked": "Удаление недоступно. Проверьте защиту компании и связанные файлы.",
          "type": "Введите точное название компании для подтверждения",
          "check": "Я беру на себя ответственность за удаление этой компании.",
          "confirm": "Удалить навсегда",
          "cancel": "Отмена",
          "error": "Не удалось проверить результат. Обновите список компаний перед повторной попыткой.",
          "keyword": "حذف",
          "first": "Подтверждение 1: введите «حذف»",
          "second": "Подтверждение 2: повторите «حذف»",
          "next": "Второе подтверждение",
          "repeat": "Я проверил название и беру на себя ответственность за удаление компании и её данных.",
          "review": "Подтверждение 2 из 2 — необратимо.",
          "back": "Назад",
          "linkedWarning": "Окончательное подтверждение навсегда удалит компанию, её учётные записи и связанные данные с сервера."
      }
  };
  const deviceWords={
    ar:['الأجهزة المرتبطة','لا توجد أجهزة مرتبطة بهذه الشركة.','فك الارتباط','بعد التأكيد يستطيع صاحب هذا الحساب ربط جهاز آخر بتسجيل الدخول. تحقق من هوية صاحب الطلب.','تأكيد فك الارتباط','تاريخ الربط','مالك الشركة','تم فك ربط الجهاز.'],
    en:['Linked devices','This company has no linked devices.','Release device','After confirmation, this account can link a different device by signing in. Verify who requested the change.','Confirm release','Linked on','Company owner','Device released.'],
    tr:['Bağlı cihazlar','Bu şirkete bağlı cihaz yok.','Cihazı ayır','Onaydan sonra hesap sahibi giriş yaparak başka bir cihaz bağlayabilir. İsteği yapan kişiyi doğrulayın.','Ayırmayı onayla','Bağlanma tarihi','Şirket sahibi','Cihaz bağlantısı kaldırıldı.'],
    fr:['Appareils associés','Aucun appareil associé à cette société.','Dissocier','Après confirmation, ce compte pourra associer un autre appareil en se connectant. Vérifiez l’identité du demandeur.','Confirmer la dissociation','Date d’association','Propriétaire','Appareil dissocié.'],
    ru:['Привязанные устройства','У компании нет привязанных устройств.','Отвязать устройство','После подтверждения владелец сможет привязать другое устройство при входе. Проверьте, кто запросил изменение.','Подтвердить отвязку','Дата привязки','Владелец компании','Устройство отвязано.']
  };
  const blockWords={
    ar:['حظر الجهاز','رفع الحظر','جهاز محظور','سيُمنع الجهاز من دخول حساب هذه الشركة حتى ترفع الحظر. سيبقى مرتبطًا بالحساب.','سيُسمح للجهاز المرتبط بتسجيل الدخول مجددًا ضمن صلاحيات الحساب.'],
    en:['Block device','Unblock device','Device blocked','This device will be denied cloud access to this company account until you unblock it. It stays linked.','The linked device may sign in again with the account’s permissions.'],
    tr:['Cihazı engelle','Engeli kaldır','Cihaz engellendi','Engeli kaldırana kadar cihaz bu şirket hesabına giriş yapamaz. Bağlantısı sürer.','Bağlı cihaz hesap izinleriyle yeniden giriş yapabilir.'],
    fr:['Bloquer l’appareil','Débloquer l’appareil','Appareil bloqué','Cet appareil ne pourra plus accéder au compte cloud de cette société jusqu’au déblocage. Il reste associé.','L’appareil associé pourra se reconnecter avec les droits du compte.'],
    ru:['Заблокировать','Разблокировать','Устройство заблокировано','Доступ устройства к облачному аккаунту компании будет закрыт до снятия запрета. Привязка сохранится.','Привязанное устройство снова сможет войти с правами аккаунта.']
  };
  async function companyDevices(host,workspaceId,offset=0){
    const w=deviceWords[lang.value],result=await request('company.devices',{workspaceId,offset});
    if(!host.isConnected)return;
    if(!Array.isArray(result.devices)||!Number.isSafeInteger(result.total))throw Error();
    if(!result.devices.length&&offset>0)return companyDevices(host,workspaceId,Math.max(0,offset-30));
    host.replaceChildren(el('h3',w[0]));
    if(!result.devices.length)host.append(el('p',w[1]));
    for(const device of result.devices){
      const card=el('div'),identity=el('strong',device.name||device.username);
      card.className='platform-linked-device';identity.dir='auto';card.append(identity);
      if(device.username&&device.name!==device.username)card.append(el('bdi',device.username));
      if(device.role==='owner')card.append(el('small',w[6]));
      const date=new Date(device.boundAt);if(device.boundAt&&Number.isFinite(date.valueOf())){
        const linked=el('time',w[5]+' · '+date.toLocaleString(lang.value));linked.dateTime=date.toISOString();card.append(linked);
      }
      const options=el('div'),b=blockWords[lang.value];
      if(device.blocked)card.append(el('small',b[2]));
      card.append(options);host.append(card);options.className='platform-device-options';
      for(const action of device.blocked?['unblock']:['block','release']){
        const releasing=action==='release',blocking=action==='block',actionName=releasing?w[2]:b[blocking?0:1];
        const trigger=el('button',actionName);trigger.type='button';trigger.className='platform-device-action';trigger.dataset.action=action;options.append(trigger);
        trigger.onclick=()=>{
          options.hidden=true;
          const form=el('form'),cancel=el('button',word(5)),confirm=el('button',releasing?w[4]:actionName);form.className='platform-device-confirm';
          cancel.className='platform-action-cancel';confirm.className='platform-action-confirm';
          confirm.dataset.action=action;
          form.setAttribute('aria-label',actionName+' · '+identity.textContent);cancel.type='button';confirm.type='submit';
          const close=()=>{form.remove();options.hidden=false;trigger.focus();};
          cancel.onclick=close;form.onkeydown=e=>{if(e.key==='Escape'&&!confirm.disabled){e.preventDefault();close();}};
          form.append(el('strong',identity.textContent),el('p',releasing?w[3]:b[blocking?3:4]),cancel,confirm);card.append(form);cancel.focus();
          form.onsubmit=async e=>{
            e.preventDefault();if(confirm.disabled)return;confirm.disabled=cancel.disabled=true;
            try{
              const target={workspaceId,accountId:device.accountId,expectedBoundAt:device.boundAt,confirmed:true};
              const saved=await request(releasing?'company.releaseDevice':'company.deviceStatus',releasing?target:{...target,blocked:blocking});
              if(!host.isConnected)return;if(releasing&&saved.released!==true)throw Error();
              if(releasing)status.textContent=w[7];
              await companyDevices(host,workspaceId,offset);
            }catch(reason){fail(reason);}
            finally{confirm.disabled=cancel.disabled=false;}
          };
        };
      }
    }
    const pages=el('nav');
    if(offset>0)btn(pages,11,()=>companyDevices(host,workspaceId,Math.max(0,offset-30)));
    if(offset+result.devices.length<result.total)btn(pages,12,()=>companyDevices(host,workspaceId,offset+30));
    if(pages.childElementCount)host.append(pages);
  }
  const companyMenu={ar:'إدارة الشركة',en:'Manage company',tr:'Şirketi yönet',fr:'Gérer la société',ru:'Управление компанией'};
  const companyCardWords={
    ar:['ربط البرنامج','جارِ التحقق من تفعيل المالك','المالك مفعّل','بانتظار قبول الدعوة','الدعوة منتهية','لم تصدر دعوة','تعذّر التحقق','تحديث حالة الربط','حالة الاتصال المباشر غير متوفرة','الحسابات','فتح برنامج الشركة'],
    en:['Program link','Checking owner activation','Owner activated','Awaiting invitation acceptance','Invitation expired','No invitation issued','Could not verify','Refresh link status','Live connection status unavailable','Accounts','Open company program'],
    tr:['Program bağlantısı','Sahip etkinliği kontrol ediliyor','Sahip etkin','Davetin kabul edilmesi bekleniyor','Davet süresi doldu','Davet oluşturulmadı','Kontrol edilemedi','Bağlantı durumunu yenile','Canlı bağlantı durumu mevcut değil','Hesaplar','Şirket programını aç'],
    fr:['Lien au programme','Vérification de l’activation','Propriétaire activé','Invitation en attente','Invitation expirée','Aucune invitation','Vérification impossible','Actualiser le statut','Connexion en direct indisponible','Comptes','Ouvrir le programme'],
    ru:['Связь с программой','Проверка активации владельца','Владелец активен','Ожидается принятие приглашения','Срок приглашения истёк','Приглашение не создано','Не удалось проверить','Обновить статус','Онлайн-статус недоступен','Аккаунты','Открыть программу']
  };
  let showDestination=null;
  const appDrafts=new Map();
  const header=document.querySelector('main > header'),headerActions=el('div');
  headerActions.className='platform-header-actions';headerActions.hidden=true;header.append(headerActions);
  // One predictable order across mobile and desktop, matching WOW's primary workspaces.
  const desktopMenu=matchMedia('(min-width:1025px)');
  desktopMenu.addEventListener('change',arrangeMenu);
  function arrangeMenu(){
    const menu=content.querySelector('.platform-section-menu');if(!menu)return;
    const focused=menu.contains(document.activeElement)?document.activeElement:null;
    for(const key of (desktopMenu.matches?['home','companies','plans','calls','support','settings']:['companies','plans','home','support','calls','settings'])){
      const link=menu.querySelector('a[href="#'+key+'"]');if(link)menu.append(link);
    }
    const railToggle=menu.querySelector('.mc-rail-button');if(railToggle)menu.append(railToggle);
    focused?.focus({preventScroll:true});
  }
  const topLabels={
    ar:['العودة إلى الرئيسية','صندوق رسائل الدعم'],en:['Back to dashboard','Support inbox'],
    tr:['Ana sayfaya dön','Destek gelen kutusu'],fr:['Retour à l’accueil','Boîte de réception du support'],
    ru:['Вернуться на главную','Обращения в поддержку']
  };
  const homeWords={
    ar:{navHome:'الرئيسية',heading:'إدارة مارك',caption:'ملخص موثّق واختصارات مباشرة لإدارة المنصة',quick:'الأقسام السريعة',
      companies:'الشركات',companyNote:'قائمة الشركات والصلاحيات والتفعيل',create:'إضافة شركة',createNote:'إنشاء شركة وإعداد حساب مالكها',
      plans:'الباقات',plansNote:'الأسعار والاشتراكات والحدود',support:'الدعم',supportNote:'طلبات العملاء والردود',
      calls:'المكالمات',callsNote:'العبور واستهلاك المكالمات',settings:'الإعدادات',settingsNote:'المظهر والحساب',
      formHelp:'أنشئ شركة جديدة ثم شارك رابط إعداد المالك الآمن',openForm:'إضافة شركة جديدة'},
    en:{navHome:'Home',heading:'Mark Admin',caption:'Verified overview and quick routes to your administration',quick:'Quick sections',
      companies:'Companies',companyNote:'Company list, permissions and activation',create:'Add company',createNote:'Create a workspace and invite the owner',
      plans:'Plans',plansNote:'Pricing, subscriptions and limits',support:'Support',supportNote:'Customer requests and replies',
      calls:'Calls',callsNote:'Relay and call usage',settings:'Settings',settingsNote:'Appearance and account',
      formHelp:'Create a company and share its secure owner setup invitation',openForm:'Add a new company'},
    tr:{navHome:'Ana sayfa',heading:'Mark Yönetimi',caption:'Doğrulanmış özet ve yönetim kısayolları',quick:'Hızlı bölümler',
      companies:'Şirketler',companyNote:'Şirketler, izinler ve etkinleştirme',create:'Şirket ekle',createNote:'Şirket oluşturun ve sahibini davet edin',
      plans:'Paketler',plansNote:'Fiyatlar, abonelikler ve sınırlar',support:'Destek',supportNote:'Müşteri talepleri ve yanıtlar',
      calls:'Aramalar',callsNote:'Aktarım ve kullanım',settings:'Ayarlar',settingsNote:'Görünüm ve hesap',
      formHelp:'Yeni bir şirket oluşturun ve güvenli sahip davetini paylaşın',openForm:'Yeni şirket ekle'},
    fr:{navHome:'Accueil',heading:'Administration Mark',caption:'Vue vérifiée et accès rapides à l’administration',quick:'Accès rapides',
      companies:'Sociétés',companyNote:'Liste, droits et activation',create:'Ajouter une société',createNote:'Créer et inviter le propriétaire',
      plans:'Formules',plansNote:'Tarifs, abonnements et quotas',support:'Assistance',supportNote:'Demandes et réponses',
      calls:'Appels',callsNote:'Relais et consommation',settings:'Réglages',settingsNote:'Affichage et compte',
      formHelp:'Créez la société puis partagez l’invitation sécurisée',openForm:'Ajouter une société'},
    ru:{navHome:'Главная',heading:'Администрирование Марк',caption:'Проверенная сводка и быстрый переход к управлению',quick:'Быстрые разделы',
      companies:'Компании',companyNote:'Список, права и активация',create:'Добавить компанию',createNote:'Создать компанию и пригласить владельца',
      plans:'Тарифы',plansNote:'Цены, подписки и лимиты',support:'Поддержка',supportNote:'Запросы клиентов и ответы',
      calls:'Звонки',callsNote:'Ретрансляция и использование',settings:'Настройки',settingsNote:'Оформление и аккаунт',
      formHelp:'Создайте компанию и поделитесь защищённым приглашением',openForm:'Добавить компанию'}
  };
  const settingsWords={
    ar:['الإعدادات','تفضيلات هذا الجهاز','حساب المؤسس','إعدادات الحساب'],
    en:['Settings','Device preferences','Founder account','Account settings'],
    tr:['Ayarlar','Cihaz tercihleri','Kurucu hesabı','Hesap ayarları'],
    fr:['Réglages','Préférences de cet appareil','Compte fondateur','Paramètres du compte'],
    ru:['Настройки','Настройки устройства','Аккаунт основателя','Настройки аккаунта']
  };
  const passwordWords={
    ar:['تغيير كلمة المرور','كلمة المرور الحالية','كلمة المرور الجديدة (12–128 حرفاً)','تأكيد كلمة المرور الجديدة','كلمتا المرور غير متطابقتين.','كلمة المرور الحالية غير صحيحة.','تغيّرت كلمة المرور. سجّل الدخول بكلمة المرور الجديدة.'],
    en:['Change password','Current password','New password (12–128 characters)','Confirm new password','The new passwords do not match.','The current password is incorrect.','Password changed. Sign in with your new password.'],
    tr:['Parolayı değiştir','Mevcut parola','Yeni parola (12–128 karakter)','Yeni parolayı doğrula','Yeni parolalar eşleşmiyor.','Mevcut parola yanlış.','Parola değiştirildi. Yeni parolanızla giriş yapın.'],
    fr:['Modifier le mot de passe','Mot de passe actuel','Nouveau mot de passe (12–128 caractères)','Confirmer le nouveau mot de passe','Les nouveaux mots de passe ne correspondent pas.','Le mot de passe actuel est incorrect.','Mot de passe modifié. Connectez-vous avec votre nouveau mot de passe.'],
    ru:['Изменить пароль','Текущий пароль','Новый пароль (12–128 символов)','Подтвердите новый пароль','Новые пароли не совпадают.','Неверный текущий пароль.','Пароль изменён. Войдите с новым паролем.']
  };
  const passwordUncertain={
    ar:'تعذّر تأكيد الحفظ. جرّب الدخول بكلمة المرور الجديدة. إذا لم تنجح، تواصل مع الدعم.',
    en:'Save not confirmed. Try signing in with your new password. If that fails, contact support.',
    tr:'Kayıt doğrulanamadı. Yeni parolanla giriş yapmayı dene. Olmazsa destekle iletişime geç.',
    fr:'Enregistrement non confirmé. Essayez de vous connecter avec le nouveau mot de passe. En cas d’échec, contactez l’assistance.',
    ru:'Не удалось подтвердить сохранение. Попробуйте войти с новым паролем. Если не получится, обратитесь в службу поддержки.'
  };
  function passwordSettings(account){
    const words=passwordWords[lang.value],section=el('details'),toggle=el('summary',words[0]),form=el('form'),note=el('p');
    section.className='platform-password-settings';note.setAttribute('role','status');
    const current=namedField(form,words[1],'password'),next=namedField(form,words[2],'password'),confirm=namedField(form,words[3],'password');
    current.autocomplete='current-password';next.autocomplete=confirm.autocomplete='new-password';
    for(const input of [current,next,confirm]){input.required=true;input.dir='auto';}
    const save=el('button',words[0]);save.type='submit';form.append(save,note);section.append(toggle,form);account.append(section);
    section.addEventListener('toggle',()=>{if(!section.open){form.reset();note.textContent='';}});
    form.onsubmit=async event=>{
      event.preventDefault();if(save.disabled||!token)return;
      if(Array.from(next.value).length<12||Array.from(next.value).length>128){note.textContent=words[2];next.focus();return;}
      if(next.value!==confirm.value){note.textContent=words[4];confirm.focus();return;}
      const epoch=authEpoch,actor=adminUserId,remember=rememberedId;save.disabled=true;note.textContent='';
      let pending=false,deadline;
      const finish=message=>{
        form.reset();
        if(epoch!==authEpoch||actor!==adminUserId)return;
        forget(remember);clear();login();status.textContent=message;
        content.querySelector('[autocomplete=username]')?.focus();
      };
      try{
        if(rememberedId&&(sessionPaused||sessionExpiry&&Date.now()>=sessionExpiry-10000))await resume(true);
        if(epoch!==authEpoch||actor!==adminUserId||!form.isConnected)return;
        if(!token||sessionPaused||sessionExpiry&&Date.now()>=sessionExpiry)throw failure(2);
        if(navigator.onLine===false)throw failure(2);
        const active=token,sent=bearerContinuation,controller=new AbortController();
        deadline=setTimeout(()=>controller.abort(),30000);
        pending=true;
        const reply=await platformFetch(config.endpoint,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal,
          headers:{'Content-Type':'application/json',apikey:config.publishableKey,Authorization:'Bearer '+active},
          body:JSON.stringify({action:'accounts.changePassword',founderOnly:true,reauthenticate:true,currentPassword:current.value,newPassword:next.value})});
        const result=await reply.json();
        if(epoch!==authEpoch||actor!==adminUserId)return;
        if(!result||typeof result!=='object')throw Error();
        // A lost response can follow a completed change. Never replay that write.
        pending=false;
        if([401,403].includes(reply.status)&&supersededDenial(active,sent))return;
        if(reply.status===401){if(!await retireDenied(active,sent,epoch,actor))return;throw failure(4);}
        if(reply.status===429)throw failure(1);
        if(result.error?.code==='CURRENT_PASSWORD_INCORRECT'){current.value='';note.textContent=words[5];current.focus();return;}
        if(result.error?.code==='PASSWORD_RESET_UNCONFIRMED'||reply.status>=500||(reply.ok&&result.ok!==true)){
          finish(passwordUncertain[lang.value]);return;
        }
        if(!reply.ok)throw Error();
        finish(words[6]);
      }catch(error){
        if(pending){finish(passwordUncertain[lang.value]);return;}
        if(save.isConnected)note.textContent=error.index==null?t(15):word(error.index);else if(error.index===4)fail(error);
      }finally{clearTimeout(deadline);save.disabled=false;}
    };
    return section;
  }
  const companyRoute=()=>{
    const match=/^#company\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\/(activation|devices|usage|subscription|management|apps)(?:\/([0-9a-z-]{1,40}))?)?$/i.exec(location.hash);
    if(!match)return null;
    if(match[2]?.toLowerCase()==='apps')return window.WFPlatformApps&&(!match[3]||match[3]!=='platform'&&/^[a-z][a-z0-9-]{0,39}$/.test(match[3]))?match:null;
    return !match[3]||match[2]?.toLowerCase()==='devices'&&/^[0-9a-f]{32}$/i.test(match[3])?match:null;
  };
  const companyPageWords={
    ar:['صفحة الشركة','العودة إلى الشركات','إعدادات الشركة','إعادة المحاولة','نظرة عامة','الأجهزة والجلسات','استهلاك الشركة','تحديث الاستهلاك','جارِ قراءة الاستهلاك من الخادم…','تعذّر قراءة استهلاك الشركة.'],
    en:['Company page','Back to companies','Company settings','Try again','Overview','Devices & sessions','Company usage','Refresh usage','Reading server usage…','Could not load company usage.'],
    tr:['Şirket sayfası','Şirketlere dön','Şirket ayarları','Yeniden dene','Genel bakış','Cihazlar ve oturumlar','Şirket kullanımı','Kullanımı yenile','Sunucu kullanımı okunuyor…','Şirket kullanımı yüklenemedi.'],
    fr:['Page de la société','Retour aux sociétés','Paramètres de la société','Réessayer','Vue d’ensemble','Appareils et sessions','Utilisation de la société','Actualiser l’utilisation','Lecture de l’utilisation du serveur…','Impossible de charger l’utilisation.'],
    ru:['Страница компании','К списку компаний','Настройки компании','Повторить','Обзор','Устройства и сеансы','Расход ресурсов','Обновить расход','Чтение данных сервера…','Не удалось загрузить расход ресурсов.']
  };
  const manufacturingRoute=()=>/^#manufacturing(?:\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\/(cad))?)?$/i.exec(location.hash);
  const requestsRoute=()=>/^#requests(?:\/(approved|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}))?$/i.exec(location.hash);
  const pageFromUrl=()=>requestsRoute()?'plans':/^#tilawa(?:\/(?:accounts|events|rooms|resources|requests))?$/.test(location.hash)?'tilawa':manufacturingRoute()?'manufacturing':companyRoute()?'companies':['home','companies','plans','support','calls','settings','server-guide'].includes(location.hash.slice(1))?location.hash.slice(1):'home';
  window.addEventListener('hashchange',()=>showDestination?.());
  window.addEventListener('wow-reopen-subscription',()=>{if(requestsRoute())showDestination?.();});
  // External lesson controls are independent of the founder session.
  function quranProgram(locale){
    const labels={
      ar:['برنامج القرآن','يفتح «طريق الدين» في علامة تبويب جديدة.','إدارة الحلقة','أنشئ حلقة وشارك رابطها مع الطلاب','فتح المصحف','اقرأ واستمع دون حساب'],
      en:['Quran program','Tariq Al-Din opens in a new tab.','Manage a lesson','Start a session and share its link with students','Open the Quran','Read and listen without an account'],
      tr:['Kur’an programı','Tariküddin yeni sekmede açılır.','Dersi yönet','Ders başlat ve bağlantısını öğrencilerle paylaş','Kur’an’ı aç','Hesap açmadan oku ve dinle'],
      fr:['Programme du Coran','Tariq Al-Din s’ouvre dans un nouvel onglet.','Gérer un cours','Créez une séance et partagez son lien avec les élèves','Ouvrir le Coran','Lisez et écoutez sans compte'],
      ru:['Программа Корана','«Тарик ад-Дин» откроется в новой вкладке.','Управление уроком','Создайте урок и отправьте ссылку ученикам','Открыть Коран','Читайте и слушайте без регистрации']
    };
    const [title,hint,host,hostNote,read,readNote]=labels[locale]||labels.en;
    const card=el('section'),heading=el('h3',title),actions=el('div');
    card.className='platform-quran-program';card.dataset.markMotion='card';
    heading.id='platform-quran-heading';card.setAttribute('aria-labelledby',heading.id);
    actions.className='platform-quran-actions';
    const base='https://wowmobilya.github.io/al-quran-al-karim/';
    for(const [key,url,label,note] of [['lesson',base+'live/quran.html',host,hostNote],['mushaf',base,read,readNote]]){
      const link=el('a'),icon=el('span'),copy=el('span');
      link.href=url;link.target='_blank';link.rel='noopener noreferrer';
      link.className='platform-home-shortcut';link.dataset.shortcut=key;
      icon.className='platform-home-shortcut-icon';icon.setAttribute('aria-hidden','true');
      copy.className='platform-home-shortcut-copy';copy.append(el('strong',label),el('small',note));
      link.append(icon,copy);actions.append(link);
    }
    card.append(heading);if(window.WFTilawaHub)card.append(WFTilawaHub.entry(locale));
    card.append(el('p',hint),actions);return card;
  }
  const directoryPageSize=12;
  async function list(preloaded){
    const sequence=++listSequence,epoch=authEpoch,activeAccount=adminUserId,activeView=manufacturingControl;
    const current=()=>sequence===listSequence&&epoch===authEpoch&&activeAccount===adminUserId;
    let result;
    try{result=preloaded||await request('company.list',{offset});}
    catch(error){
      // An authorization failure has already cleared the session; keep its login explanation.
      if(!current()&&error?.index!==3&&error?.index!==4)return;
      throw error;
    }
    if(!current()||manufacturingControl!==activeView||manufacturingControl?.hasUnsavedChanges?.())return;
    if(manufacturingControl&&!manufacturingControl.canLeave())return;
    const state={...result,companies:result.companies.slice(0,directoryPageSize)};
    ensureFounderContact();
    // Only a current successful read may replace the rendered authority scope.
    // A workspace opened or edited while waiting keeps its view and draft.
    const ticket=++generation;
    tilawaHub?.dispose();tilawaHub=null;
    requestQueue?.dispose();requestQueue=null;
    sectionCenter?.dispose();sectionCenter=null;
    market?.dispose();market=null;
    manufacturingControl?.dispose();manufacturingControl=null;
    companyTranslation?.dispose();companyTranslation=null;
    window.WFLocationShare?.close();window.WFPlatformAccountPassword?.close();
    loginExperience?.dispose();loginExperience=null;
    serverRobot?.dispose();serverRobot=null;hostingBilling?.dispose();hostingBilling=null;
    scanner?.dispose();scanner=null;remoteClock?.dispose();remoteClock=null;subscriptionClocks?.dispose();subscriptionClocks=null;
    companyProfilePanel?.close();companyProfilePanel=null;content.replaceChildren();failureIndex=null;status.textContent='';const nav=el('div'),menu=el('nav'),form=el('form');
    const labels=destinations[lang.value],settingsText=settingsWords[lang.value],homepage=homeWords[lang.value];
    designerPanel?.dispose();designerPanel=null;
    const ids=['home','companies','plans','support','calls','settings'],titles=[homepage.heading,labels[0],labels[1],labels[2],labels[5],settingsText[0]],panels={},links={};
    const styleTitleIcon=(title,route)=>{
      const mask=window.WFMarkSectionIcons?.mask(route);
      if(mask){title.dataset.wfSectionTitle=route;title.style.setProperty('--wf-section-mask',mask);}
    };
    nav.className='platform-account-bar';menu.className='platform-section-menu';menu.setAttribute('aria-label',labels[3]);
    headerActions.hidden=false;headerActions.replaceChildren();
    const home=el('a'),inbox=el('a');
    for(const [link,id,description] of [[home,'home',topLabels[lang.value][0]],[inbox,'support',topLabels[lang.value][1]]]){
      link.href='#'+id;link.className='platform-header-link';link.setAttribute('aria-label',description);link.title=description;
      headerActions.append(link);
    }
    content.append(nav,menu);
    for(const [i,id] of ids.entries()){
      const link=el('a'),panel=el('section'),title=el('h2',titles[i]);
      styleTitleIcon(title,id);
      title.tabIndex=-1;title.id='platform-title-'+id;
      link.className='platform-section-link';link.href='#'+id;
      const tile=el('span'),caption=el('span',id==='home'?homepage.navHome:title.textContent);
      window.WFAdminEmoji?.route(tile,id);
      tile.className='platform-nav-icon';caption.className='platform-nav-label';
      tile.setAttribute('aria-hidden','true');link.append(tile,caption);
      panel.className='platform-page';panel.id='platform-page-'+id;panel.hidden=true;
      if(id==='home'){panel.setAttribute('aria-label',homepage.navHome);panel.tabIndex=-1;}
      else{panel.setAttribute('aria-labelledby',title.id);panel.append(title);}
      content.append(panel);
      link.setAttribute('aria-controls',panel.id);menu.append(link);panels[id]=panel;links[id]=link;
    }
    arrangeMenu();
    const manufacturingPanel=el('section'),manufacturingTitle=el('h2',window.WFPlatformManufacturing?.title(lang.value)||'Manufacturing'),manufacturingHost=el('div');
    styleTitleIcon(manufacturingTitle,'manufacturing');
    manufacturingPanel.className='platform-page platform-manufacturing-page';manufacturingPanel.id='platform-page-manufacturing';manufacturingPanel.hidden=true;
    manufacturingTitle.id='platform-title-manufacturing';manufacturingTitle.tabIndex=-1;manufacturingPanel.setAttribute('aria-labelledby',manufacturingTitle.id);
    manufacturingPanel.append(manufacturingTitle,manufacturingHost);content.append(manufacturingPanel);panels.manufacturing=manufacturingPanel;
    const manufacturingLink=()=>{const a=el('a',manufacturingTitle.textContent);a.href='#manufacturing';a.className='pm-entry';return a;};
    if(window.WFPlatformManufacturing)panels.settings.append(manufacturingLink());
    const guidePanel=el('section'),guideTitle=el('h2',window.WFPlatformServerGuide?.title(lang.value)||'Server operations');
    styleTitleIcon(guideTitle,'server-guide');
    guidePanel.className='platform-page';guidePanel.id='platform-page-server-guide';guidePanel.hidden=true;
    guideTitle.tabIndex=-1;guideTitle.id='platform-title-server-guide';guidePanel.setAttribute('aria-labelledby',guideTitle.id);
    guidePanel.append(guideTitle);content.append(guidePanel);panels['server-guide']=guidePanel;
    const guideLink=el('a'),guideGlyph=el('span');guideGlyph.className='platform-guide-entry-icon';guideGlyph.append(callIcon('server'));
    guideLink.append(guideGlyph,el('strong',guideTitle.textContent));guideLink.href='#server-guide';guideLink.className='platform-guide-entry';panels.settings.append(guideLink);
    let guideView=null;
    const tilawaPanel=el('section'),tilawaTitle=el('h2',window.WFTilawaHub?.title(lang.value)||'Tilawa Live');
    tilawaPanel.className='platform-page';tilawaPanel.id='platform-page-tilawa';tilawaPanel.hidden=true;
    tilawaTitle.id='platform-title-tilawa';tilawaTitle.tabIndex=-1;
    window.WFAdminEmoji?.mark(tilawaTitle,'moon');
    tilawaPanel.setAttribute('aria-labelledby',tilawaTitle.id);tilawaPanel.append(tilawaTitle);
    panels.tilawa=tilawaPanel;content.append(tilawaPanel);
    const companies=panels.companies,plansBox=el('div');panels.plans.append(plansBox);
    const hero=el('section');
    hero.className='platform-home-hero';
    const createCompany=el('a',homepage.create);
    createCompany.className='platform-agent-create-company';createCompany.href='#companies';
    createCompany.setAttribute('aria-label',homepage.create);
    companyMonitor?.dispose();companyMonitor=null;
    smartHome?.dispose();smartHome=null;
    let analytics=null;
    async function refreshSources(){
      if(!panels.home.isConnected||ticket!==generation||epoch!==authEpoch||activeAccount!==adminUserId)return false;
      const checks=await Promise.allSettled([analytics?.refresh(),hostingBilling?.refresh(),subscriptionClocks?.refreshAll()]);
      return checks.every(check=>check.status==='fulfilled'&&check.value!==false);
    }
    serverRobot=window.WFPlatformServerRobot?.mount({
      onRefreshAll:refreshSources,
      host:hero,state:{...result,offset},request,language:lang.value,endpoint:config.endpoint,createCompany
    });
    // Home uses only the founder-authorized list already loaded above; no second request.
    const previewWords={
      ar:['الشركات في الصفحة الحالية','عرض جميع الشركات','الحسابات','لا توجد شركات في الصفحة الحالية','حالة غير معروفة','فتح تفاصيل الشركة'],
      en:['Companies on this page','View all companies','Accounts','No company records on this page','Unknown status','Open company details'],
      tr:['Bu sayfadaki şirketler','Tüm şirketleri gör','Hesaplar','Bu sayfada şirket yok','Bilinmeyen durum','Şirket ayrıntılarını aç'],
      fr:['Sociétés de cette page','Voir toutes les sociétés','Comptes','Aucune société sur cette page','Statut inconnu','Ouvrir les détails'],
      ru:['Компании на этой странице','Все компании','Аккаунты','На этой странице нет компаний','Неизвестный статус','Открыть компанию']
    }[lang.value];
    const preview=el('section'),previewHead=el('div'),previewTitle=el('h3',previewWords[0]),directoryLink=el('a',previewWords[1]),previewList=el('div');
    window.WFAdminEmoji?.mark(previewTitle,'companies');
    preview.className='platform-home-directory';previewHead.className='platform-home-directory-head';previewList.className='platform-home-directory-list';
    directoryLink.href='#companies';previewHead.append(previewTitle,directoryLink);preview.append(previewHead,previewList);
    const validCount=value=>Number.isSafeInteger(value)&&value>=0?value.toLocaleString(lang.value):'—';
    for(const company of state.companies.slice(0,4)){
      const entry=el('a'),mark=el('span'),copy=el('span'),name=el('strong',company.name),accounts=el('small',previewWords[2]+' · '+validCount(company.accounts));
      const stateLabel=el('span',company.status==='active'?t(7):company.status==='suspended'?t(8):previewWords[4]);
      entry.className='platform-home-company';entry.href='#company/'+company.id;
      entry.setAttribute('aria-label',previewWords[5]+' · '+company.name);
      mark.className='platform-home-company-mark';mark.setAttribute('aria-hidden','true');
      copy.className='platform-home-company-copy';name.dir='auto';copy.append(name,accounts);
      stateLabel.className='platform-home-company-state';stateLabel.dataset.state=company.status==='active'?'active':company.status==='suspended'?'suspended':'unknown';
      entry.append(mark,copy,stateLabel);previewList.append(entry);
    }
    if(!previewList.childElementCount)previewList.append(el('p',previewWords[3]));
    const readings=el('dl'),metricLabels=ownerReadingWords[lang.value];
    readings.className='platform-owner-readings';readings.setAttribute('aria-label',metricLabels[0]);
    const metricCompanies=state.companies;
    for(const [label,value] of [[metricLabels[1],metricCompanies.filter(c=>c.status==='active').length],[metricLabels[2],metricCompanies.filter(c=>c.status==='suspended').length],
      [metricLabels[3],metricCompanies.every(c=>Number.isSafeInteger(c.accounts)&&c.accounts>=0)?metricCompanies.reduce((sum,c)=>sum+c.accounts,0):null]]){
      const tile=el('div');tile.append(el('dt',label),el('dd',validCount(value)));readings.append(tile);
    }
    previewHead.after(readings);panels.home.append(hero,preview);
    if(window.WFPlatformManufacturing)panels.home.append(manufacturingLink());
    panels.home.append(quranProgram(lang.value));
    const createPanel=el('details'),createSummary=el('summary',homepage.openForm),createHint=el('p',homepage.formHelp);
    createPanel.className='platform-create-panel';createHint.className='platform-create-hint';
    form.className='platform-create-form';form.append(createHint);
    createPanel.append(createSummary,form);companies.append(createPanel);
    const profileWords=companyPageWords[lang.value],profile=el('section'),back=el('a',profileWords[1]);
    const profileTitle=el('h2',profileWords[2]),profileBody=el('div'),companyRows=new Map();
    const profileNav=el('nav'),profilePanel=el('div'),profileHeader=el('header');
    const profileLinks=new Map([
      ['overview',profileWords[4]],...(window.WFPlatformApps?[['apps',WFPlatformApps.caption(lang.value)]]:[]),
      ['devices',profileWords[5]],['usage',profileWords[6]],
      ['subscription',t(18)],['activation',activationWords[lang.value][0]],['management',companyMenu[lang.value]]
    ].map(([section,label])=>{
      const link=el('a',label);link.className='platform-company-'+section+'-tab';
      window.WFAdminEmoji?.mark(link,({overview:'eye',apps:'apps',devices:'screen',usage:'chart',subscription:'plan',activation:'key',management:'gear'})[section]);
      profileNav.append(link);
      return [section,link];
    }));
    profile.className='platform-page platform-company-page';profile.hidden=true;
    profileNav.className='platform-company-profile-nav';profileNav.hidden=true;profileNav.setAttribute('aria-label',profileWords[2]);
    profilePanel.hidden=true;
    profileTitle.id='platform-company-page-title';profileTitle.tabIndex=-1;
    profile.setAttribute('aria-labelledby',profileTitle.id);
    back.href='#companies';back.className='platform-company-back';
    profileHeader.className='platform-company-profile-header';profileHeader.append(back,profileTitle);
    profile.append(profileHeader,profileNav,profileBody,profilePanel);companies.after(profile);
    let shownCompany=null,routeTicket=0;
    function releaseCompany(){
      companyTranslation?.dispose();companyTranslation=null;
      if(!shownCompany)return;
      const {row,marker,hidden,detail,shortcuts}=shownCompany;
      row.querySelector('.platform-company-edit-dialog[open]')?.close();
      companyProfilePanel?.close();companyProfilePanel=null;profilePanel.hidden=true;profileNav.hidden=true;
      detail.hidden=true;shortcuts.hidden=false;
      if(marker){marker.replaceWith(row);row.hidden=hidden;}else row.remove();
      remoteClock?.dispose();remoteClock=null;
      const invite=profileBody.querySelector('.platform-invite-card');
      if(invite)createPanel.after(invite);
      shownCompany=null;
    }
    // Launch only a native review or read-only inspector. Never click submit.
    let pendingTool=null;
    function openTool(target,tool){
      if(ticket!==generation||epoch!==authEpoch||activeAccount!==adminUserId||!token||sessionPaused)return;
      const hash='#company/'+target.id+'/management';
      pendingTool={target,tool,hash,until:Date.now()+20000};
      if(location.hash===hash)showDestination?.();else location.hash=hash;
    }
    function launchTool(pending){
      const {target,tool,hash,until}=pending;
      if(Date.now()>=until||ticket!==generation||epoch!==authEpoch||activeAccount!==adminUserId||
         sessionPaused||!token||location.hash!==hash||shownCompany?.id!==target.id||
         shownCompany.section!=='management'||shownCompany.name!==target.name||profile.hidden||
         shownCompany.row.dataset.companyStatus!==target.status||content.querySelector('dialog[open]'))return;
      const row=shownCompany.row;
      const button=tool==='accounts'?row.querySelector('.platform-tool-link.platform-tool-accounts'):
        tool==='rename'?row.querySelector('.platform-tool-rename'):row.querySelector('.platform-tool-status');
      if(button&&!button.disabled&&(tool==='accounts'||tool==='rename'||button.dataset.action===tool))button.click();
    }
    async function enterCompany(route){
      const sequence=++routeTicket,id=route[1].toLowerCase(),section=route[2]?.toLowerCase()||'overview';
      const viewDevices=section==='devices',viewUsage=section==='usage',viewApps=section==='apps',externalPanel=viewDevices||viewUsage||viewApps;
      const previousSection=shownCompany?.id===id?shownCompany.section:null;
      const reference=route[3]?.toLowerCase()||null,previousReference=shownCompany?.deviceReference||null;
      if(shownCompany?.id!==id){
        releaseCompany();profileNav.hidden=true;profileTitle.textContent=profileWords[2];profileBody.replaceChildren();profileBody.setAttribute('aria-busy','true');
        try{
          let entry=companyRows.get(id),remote=false;
          if(!entry){
            const reply=await request('company.inspect',{workspaceId:id,section:'summary',offset:0});
            if(sequence!==routeTicket||ticket!==generation)return;
            if(reply.workspace?.id!==id||!reply.summary)throw Error();
            entry=renderCompany({...reply.workspace,accounts:reply.summary.accounts},false);
            remote=true;
          }
          const {row,detail,clock,shortcuts}=entry,hidden=row.hidden,marker=remote?null:document.createComment('company');
          if(marker)row.replaceWith(marker);
          row.hidden=false;detail.hidden=externalPanel;shortcuts.hidden=true;
          profileBody.append(row);row.querySelector('.platform-company-tools').open=true;
          if(remote)remoteClock=window.WFPlatformSubscriptionClocks?.mount({cards:[clock],request,language:lang.value});
          if(setup?.workspace===id){const invite=companies.querySelector('.platform-invite-card');if(invite)profileBody.append(invite);}
          shownCompany={...entry,id,hidden,marker};
          companyTranslation=window.WFLabelTranslationUI?.mountAdmin(detail,{workspaceId:id,request,language:lang.value,
            scope:()=>ticket===generation&&shownCompany?.id===id&&shownCompany.section!=='devices'&&shownCompany.section!=='usage'&&document.contains(detail)?id+'/'+ticket:null});
          profileTitle.replaceChildren(profileWords[2]+' · ',el('bdi',entry.name));
          profileTitle.focus({preventScroll:true});
        }catch(error){
          if(sequence!==routeTicket||ticket!==generation)return;
          profileTitle.textContent=profileWords[2];const note=el('p',t(15)),retry=el('button',profileWords[3]);
          retry.type='button';retry.onclick=()=>enterCompany(route);profileBody.replaceChildren(note,retry);fail(error);
        }finally{if(sequence===routeTicket)profileBody.removeAttribute('aria-busy');}
      }
      if(shownCompany?.id!==id)return;
      // Returning home should keep the same company selected for every quick action.
      const launchPicker=panels.home.querySelector('.ac-launch select');
      if(launchPicker&&launchPicker.value!==id&&[...launchPicker.options].some(option=>option.value===id)){
        launchPicker.value=id;launchPicker.dispatchEvent(new Event('change'));
      }
      shownCompany.section=section;shownCompany.deviceReference=reference;
      if(externalPanel&&companyTranslation?.panel.open)companyTranslation.panel.open=false;
      profile.dataset.companyView=section;
      for(const [key,link] of profileLinks){
        link.href='#company/'+id+(key==='overview'?'':'/'+key);
        if(key===section)link.setAttribute('aria-current','page');
        else link.removeAttribute('aria-current');
      }
      profileNav.hidden=false;profilePanel.hidden=!externalPanel;shownCompany.detail.hidden=externalPanel;
      if(previousSection===section&&reference===previousReference&&(!externalPanel||companyProfilePanel))return;
      shownCompany.row.querySelector('.platform-company-edit-dialog[open]')?.close();
      companyProfilePanel?.close();companyProfilePanel=null;
      if(viewApps){
        companyProfilePanel=window.WFPlatformApps.mount({host:profilePanel,request,lang:lang.value,company:{id,name:shownCompany.name},
          rows:state.companies,initial:reference,drafts:appDrafts,onSelect:appId=>{
            if(shownCompany?.id===id&&shownCompany.section==='apps'){
              shownCompany.deviceReference=appId;lastHash=location.hash;
            }
          }});
      }else if(viewDevices){
        companyProfilePanel=window.WFPlatformCompanyInspector?.mountDevices({
          host:profilePanel,company:{id,name:shownCompany.name},request,language:lang.value,reference
        });
      }else if(viewUsage){
        companyProfilePanel=mountCompanyUsage(profilePanel,id,profileWords);
      }else if(section==='overview'){
        shownCompany.row.querySelector('.platform-company-refresh').click();
      }else if(section==='activation'){
        shownCompany.row.querySelector('.platform-tool-activation').click();
      }else if(section==='subscription'){
        shownCompany.row.querySelector('.platform-tool-subscription').click();
      }
    }
    let lastPage=null,lastHash=location.hash,loadingPlans=false,languageDeferred=false,languageRefreshing=false;
    manufacturingLanguage=()=>{
      if(!manufacturingControl||lastPage!=='manufacturing')return false;
      const w=destinations[lang.value],h=homeWords[lang.value],s=settingsWords[lang.value];
      const names={home:h.navHome,companies:w[0],plans:w[1],support:w[2],calls:w[5],settings:s[0]};
      document.documentElement.lang=lang.value;document.documentElement.dir=lang.value==='ar'?'rtl':'ltr';updateBrand();document.title=t(0);document.querySelector('h1').textContent=t(0);
      for(const [id,name] of Object.entries(names)){links[id].querySelector('.platform-nav-label').textContent=name;links[id].title=name;}
      home.title=topLabels[lang.value][0];home.setAttribute('aria-label',home.title);inbox.title=topLabels[lang.value][1];inbox.setAttribute('aria-label',inbox.title);
      manufacturingTitle.textContent=window.WFPlatformManufacturing.title(lang.value);manufacturingControl.updateLanguage(lang.value);
      window.WFPlatformShell?.updateLanguage?.(links);languageDeferred=true;return true;
    };
    showDestination=()=>{
      const launch=pendingTool;pendingTool=null;
      const id=pageFromUrl(),changed=id!==lastPage;
      if(id!=='home')designerPanel?.close();
      if(manufacturingControl&&lastHash!==location.hash){
        if(!manufacturingControl.canLeave()){history.replaceState(history.state,'',lastHash||'#manufacturing');return;}
        manufacturingControl.dispose();manufacturingControl=null;
      }
      if(changed&&lastPage==='settings'){
        const settings=panels.settings,details=settings.querySelector('.platform-password-settings');
        if(details)details.open=false;
        if(document.documentElement.dataset.wfMotion!=='reduced'&&
           matchMedia('(prefers-reduced-motion: no-preference)').matches&&
           CSS.supports('transition-behavior','allow-discrete')){
          const bounds=settings.getBoundingClientRect(),layout=getComputedStyle(settings);
          const width=settings.offsetWidth,height=settings.offsetHeight;
          const translateY=layout.transform==='none'?0:new DOMMatrixReadOnly(layout.transform).m42;
          settings.style.setProperty('--wf-exit-top',(bounds.top-translateY)+'px');
          settings.style.setProperty('--wf-exit-left',(bounds.left-(width-bounds.width)/2)+'px');
          settings.style.setProperty('--wf-exit-width',width+'px');
          settings.style.setProperty('--wf-exit-height',height+'px');
          settings.style.setProperty('--wf-exit-padding',layout.padding);
          settings.style.setProperty('--wf-exit-columns',layout.gridTemplateColumns);
          settings.setAttribute('data-wf-settings-exit','');
        }
      }
      if(changed&&id==='settings')panels.settings.removeAttribute('data-wf-settings-exit');
      panels.settings.inert=id!=='settings';
      home.hidden=id==='home';inbox.hidden=false;
      for(const key of [...ids,'manufacturing','server-guide','tilawa']){
        panels[key].hidden=key!==id;
        if(key===id)links[key]?.setAttribute('aria-current','page');else links[key]?.removeAttribute('aria-current');
      }
      tilawaHub?.show();
      if(changed)window.WFNavigationMotion?.enterPage?.(panels[id]);
      if(changed&&lastPage==='server-guide'){guideView?.close();guideView=null;}
      if(id==='server-guide'&&!guideView)guideView=window.WFPlatformServerGuide?.mount(guidePanel,lang.value,request,hostingBilling);
      if(id==='manufacturing'&&!manufacturingControl){
        const route=manufacturingRoute();
        manufacturingControl=window.WFPlatformManufacturing?.mount({host:manufacturingHost,request,language:lang.value,
          getScope:()=>ticket===generation&&token&&adminUserId?adminUserId+'/'+authEpoch:'',companies:result.companies,
          initialCompanyId:route?.[1]?.toLowerCase()||'',initialMode:route?.[2]||'workflow'})||null;
      }
      const route=companyRoute();profile.hidden=!route;
      if(route){
        companies.hidden=true;
        const entering=!shownCompany||shownCompany.id!==route[1];
        const entered=enterCompany(route);
        if(launch&&launch.hash===location.hash)void entered.then(()=>launchTool(launch));
        if(entering)profileHeader.scrollIntoView({block:'start',behavior:'instant'});
      }
      else {routeTicket++;const previous=shownCompany;releaseCompany();
        if(id==='companies'&&previous){
          const target=previous.marker&&!previous.hidden?previous.row.querySelector('.platform-company-page-link'):companies.querySelector('h2');
          target?.focus();
        }}
      if(id==='calls'&&!panels.calls.querySelector('.platform-relay')){
        const host=el('div');host.className='platform-relay';panels.calls.append(host);
        window.WFPlatformRelay.mount(host,lang.value,request);
      }
      if(id==='plans'&&!plansBox.children.length&&!loadingPlans){
        loadingPlans=true;
        planEditor(plansBox).catch(error=>{
          if(!plansBox.isConnected)return;fail(error);
          const retry=el('button',labels[1]);retry.className='ms-retry-plans';retry.onclick=()=>{plansBox.replaceChildren();showDestination?.();};plansBox.append(retry);
        }).finally(()=>{loadingPlans=false;});
      }
      if(changed&&lastPage!==null&&!route){
        const heading=id==='home'?panels.home:panels[id].querySelector('h2');heading.focus({preventScroll:true});
        if(id==='home')window.scrollTo({top:0,behavior:'instant'});
        else heading.scrollIntoView({block:'nearest',behavior:'instant'});
      }
      const receiptRoute=requestsRoute();
      if(receiptRoute)requestQueue?.open?.(receiptRoute[1]?.toLowerCase());
      lastPage=id;lastHash=location.hash;
      if(languageDeferred&&id!=='manufacturing'&&navigator.onLine!==false&&!languageRefreshing){
        languageRefreshing=true;
        void list().catch(fail).finally(()=>{languageRefreshing=false;});
      }
    };
    const label={ar:'مدير المنصة الموثّق',en:'Verified platform administrator',tr:'Doğrulanmış platform yöneticisi',fr:'Administrateur de plateforme vérifié',ru:'Подтверждённый администратор платформы'}[lang.value];
    const founder=el('strong',verifiedName||label),badge=el('span','✓');
    badge.className='wf-founder-check';badge.setAttribute('role','img');badge.setAttribute('aria-label',label);badge.title=label;
    badge.hidden=navigator.onLine===false;founder.append(badge);nav.append(founder);
    const logoutWords={ar:'هل تريد تسجيل الخروج من إدارة مارك على هذا الجهاز؟',en:'Sign out of Mark Admin on this device?',
      tr:'Bu cihazda Mark Yönetimi’nden çıkış yapılsın mı?',fr:'Se déconnecter de l’administration Mark sur cet appareil ?',ru:'Выйти из панели администрирования Марк на этом устройстве?'};
    window.WFPlatformLogout=async()=>{
      if(!token||content.querySelector('.platform-signout-dialog'))return;
      const epoch=authEpoch,actor=adminUserId,dialog=el('dialog'),actions=el('div'),title=el('h2',t(4));
      const description=el('p',logoutWords[lang.value]);
      title.id='wowSignOutTitle';description.id='wfDialogMessage';
      dialog.className='platform-signout-dialog wf-app-dialog wow-sign-out';
      dialog.setAttribute('role','alertdialog');dialog.setAttribute('aria-labelledby',title.id);
      dialog.setAttribute('aria-describedby',description.id);
      const mascot=el('span'),image=el('img'),lid=el('span');
      mascot.className='wow-mascot';mascot.setAttribute('aria-hidden','true');
      image.src='admin-icon-192.png?v=625';image.alt='';image.width=image.height=192;
      lid.className='wow-lid';mascot.append(image,lid);
      const cancel=el('button',word(5)),confirm=el('button',t(4));
      cancel.type=confirm.type='button';cancel.className='btn btn-s';confirm.className='btn btn-p';
      cancel.value='cancel';confirm.value='confirm';cancel.autofocus=true;
      window.WFAdminEmoji?.mark(confirm,'logout');
      actions.className='wf-app-dialog-actions';actions.append(cancel,confirm);
      dialog.append(mascot,title,description,actions);content.append(dialog);
      cancel.onclick=()=>dialog.close('cancel');confirm.onclick=()=>dialog.close('confirm');
      try{
        dialog.showModal();cancel.focus({preventScroll:true});
        await new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
      }finally{dialog.remove();}
      if(dialog.returnValue!=='confirm'||epoch!==authEpoch||actor!==adminUserId)return;
      const previous=token;
      try{ownerAlerts?.detachDevice();}catch{}
      forget();clear();
      if(location.hash)history.replaceState(history.state,'',location.pathname+location.search);
      login();
      const loggedOut=authEpoch,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
      content.querySelector('[autocomplete=username]')?.focus({preventScroll:true});
      try{await platformFetch(config.endpoint,{method:'POST',cache:'no-store',redirect:'error',credentials:'omit',
        signal:controller.signal,headers:{apikey:config.publishableKey,'Content-Type':'application/json',Authorization:'Bearer '+previous},
        body:JSON.stringify({action:'auth.signOut'})}).then(reply=>{if(!reply.ok)throw failure(2);});}
      catch(error){if(loggedOut===authEpoch&&!token)fail(error);}
      finally{clearTimeout(timer);}
    };
    const preferences=el('section'),account=el('section');
    preferences.className=account.className='platform-settings-group';
    const preferred=el('div');preferred.className='platform-settings-preferences';
    preferences.append(el('h3',settingsText[1]),preferred);
    window.WFPlatformPreferences?.mount(preferred);
    window.WFPlatformAudio?.mount(preferred,adminUserId);
    if(window.WFAppPermissions){
      const permissions=el('button');
      window.WFAppPermissions.mount(permissions,{language:()=>lang.value});
      preferred.append(permissions);
    }
    preferences.hidden=!preferred.childElementCount;
    account.append(el('h3',settingsText[2]));if(verifiedName)account.append(el('bdi',verifiedName));passwordSettings(account);
    const signOut=btn(account,4,()=>window.WFPlatformLogout?.());signOut.className='platform-signout platform-signout-settings';
    panels.settings.append(preferences,account);
    hostingBilling=window.WFHostingBilling?.mount({settings:panels.settings,home:panels.home,request,language:lang.value});
    window.WFBillingWatch?.mount({host:panels.settings,request,language:lang.value});
    ownerAlerts?.dispose();
    const notificationSettings=el('section');notificationSettings.className='platform-notification-settings';
    notificationSettings.append(el('h3',({ar:'إشعارات هذا الجهاز',en:'Device notifications',tr:'Cihaz bildirimleri',fr:'Notifications de cet appareil',ru:'Уведомления устройства'})[lang.value]));
    const deviceLabels={
      ar:['صلاحيات إدارة مارك على هذا الجهاز','فعّل إشعارات الجهاز أولًا، ثم اختر تنبيهات الفواتير إذا أردتها. يمكنك ضبط إذن الإشعارات من المتصفح.','تطبيق إدارة مارك','ثبّت تطبيق الإدارة للوصول إلى لوحة المؤسس من شاشة جهازك.'],
      en:['Mark Admin device permissions','Enable device notifications first, then opt in to billing alerts if needed. Change notification permission in your browser settings.','Mark Admin app','Install the admin app to open your founder dashboard from this device’s home screen.'],
      tr:['Mark Yönetimi cihaz izinleri','Önce cihaz bildirimlerini açın. Ardından fatura uyarılarını seçebilirsiniz. Bildirim iznini tarayıcı ayarlarından değiştirebilirsiniz.','Mark Yönetimi uygulaması','Kurucu panelini cihazın ana ekranından açmak için yönetim uygulamasını yükleyin.'],
      fr:['Autorisations d’Administration Mark','Activez les notifications de cet appareil, puis les alertes de facturation si vous le souhaitez. Modifiez l’autorisation des notifications dans votre navigateur.','Application Administration Mark','Installez l’application pour accéder au tableau de bord depuis l’écran d’accueil.'],
      ru:['Разрешения панели Марк на устройстве','Включите уведомления на этом устройстве. Затем можно включить уведомления о счетах. Разрешение на уведомления можно изменить в настройках браузера.','Приложение администрирования Марк','Установите приложение, чтобы открывать панель основателя с главного экрана устройства.']
    }[lang.value];
    notificationSettings.querySelector('h3').textContent=deviceLabels[0];
    notificationSettings.append(el('p',deviceLabels[1]));
    const adminApp=el('section');adminApp.className='platform-settings-group';adminApp.dataset.adminAppSettings='';
    const install=el('button');install.type='button';install.id='adminInstallInSettings';install.hidden=true;
    adminApp.append(el('h3',deviceLabels[2]),install);
    window.WFInstallGuide?.mount(install,{language:()=>lang.value});
    if(!install.hidden)adminApp.append(el('p',deviceLabels[3]));
    const version=document.querySelector('.platform-release');
    if(version)adminApp.append(el('small',version.textContent));
    panels.settings.append(notificationSettings,adminApp);
    ownerAlerts=window.WFPlatformOwnerAlerts?.mount({nav,settings:notificationSettings,request,language:lang.value,userId:adminUserId});
    supportInbox?.dispose();
    supportInbox=window.WFPlatformSupport?.mount({nav,settings:notificationSettings,container:panels.support,routeLink:links.support,request,lang:lang.value,alerts:supportAlerts,userId:adminUserId});
    window.WFPlatformAnnouncements?.mount({container:panels.support,request,language:lang.value});
    const name=field(form,5);name.required=true;name.maxLength=100;
    const creationPlan=window.WFCompanyCreatePlan?.mount({form,request,language:lang.value});
    createCompany.addEventListener('click',()=>{
      createPanel.open=true;
      requestAnimationFrame(()=>{if(pageFromUrl()==='companies'&&name.isConnected)name.focus({preventScroll:true});});
    });
    submit(form,6,async()=>{
      const company=name.value.trim();if(!company)return;
      if(draft?.company!==company)draft={company,code:inviteCode()};
      const subscription=creationPlan?.selection();
      const created=await request('company.create',{name:company,setupToken:draft.code,...(subscription?{subscription}:{})});
      if(subscription&&(!created.subscription||created.subscription.planId!==subscription.planId||created.subscription.mode!==subscription.mode))throw Error('INVALID_RESPONSE');
      setup={code:draft.code,workspace:created.workspaceId,subscription:created.subscription};
      draft=null;offset=0;
      renderSetupInvitation();
      await list();
    });
    function renderSetupInvitation(reissued=false){
      if(!setup||!reissued&&companies.querySelector('.platform-invite-card')?.dataset.workspace===setup.workspace)return;
      const issued=setup;
      companies.querySelector('.platform-invite-card')?.remove();
      if(reissued)profileBody.querySelector('.platform-invite-card')?.remove();
      const link=el('a',setupLabels[lang.value][5]),url=new URL('./',location.href);
      url.searchParams.set('setup',setup.workspace);url.hash='invite='+setup.code;link.href=url.href;
      link.className='platform-invite-primary-link';
      const invitation=el('section');invitation.className='platform-invite-card';invitation.dataset.workspace=setup.workspace;
      invitation.append(link,el('p',t(14)),el('output',setup.code));createPanel.after(invitation);
      if(issued.activationOnly)invitation.classList.add('platform-activation-invite');
      if(reissued&&shownCompany?.id===issued.workspace)profileBody.append(invitation);
      function reveal(){
        if(!reissued||issued!==setup||!invitation.isConnected||generation!==ticket||sessionPaused||
          shownCompany?.id!==issued.workspace||shownCompany.section!=='activation'||profile.hidden)return;
        const target=invitation.querySelector('.platform-qr-frame,.platform-setup-qr')||invitation;
        invitation.tabIndex=-1;invitation.setAttribute('aria-label',setupLabels[lang.value][5]);
        invitation.focus({preventScroll:true});
        target.scrollIntoView({block:'center',behavior:'instant'});
      }
      if(setup.subscription&&window.WFCompanyCreatePlan)invitation.append(window.WFCompanyCreatePlan.receipt(setup.subscription,lang.value));
      if(!window.WFOwnerInvite?.loadQrTools){reveal();return;}
      window.WFOwnerInvite.loadQrTools().then(({BrowserQRCodeSvgWriter})=>{
        if(!invitation.isConnected||generation!==ticket||issued!==setup)return;
        const qr=new BrowserQRCodeSvgWriter().write(url.href,660,660,new Map([[0,'M']]));
        qr.classList.add('platform-setup-qr');qr.setAttribute('shape-rendering','crispEdges');
        qr.style.background='white';qr.setAttribute('role','img');qr.setAttribute('aria-label',setupLabels[lang.value][1]);
        invitation.append(qr);
        window.WFPlatformInviteShare?.attach(invitation,{svg:qr,url:url.href,link,name:state.companies.find(item=>item.id===issued.workspace)?.name||'Mark Robot'});
      }).catch(()=>{}).finally(reveal); // The selectable setup URL and code are already available.
    }
    renderSetupInvitation();
    requestQueue=window.WFSubscriptionRequests?.mount({plansBox,inbox,companies:state.companies,home:panels.home,request,language:lang.value,
      current:()=>ticket===generation&&epoch===authEpoch&&activeAccount===adminUserId&&!!token&&!sessionPaused,
      inviteCode,openSubscription:subscription,showInvite:async invitation=>{setup=invitation;offset=0;renderSetupInvitation();location.hash='companies';await list();}});
    brandList?.dispose();brandList=window.WFPlatformBrand?.create({request,config,language:lang.value});
    const cardWords=companyCardWords[lang.value];
    // Verify only visible cards, at a bounded concurrency. This existing endpoint
    // confirms owner setup, NOT live presence; never imply that a device is online.
    const verifyQueue=[];let verifying=0;
    const runQueue=()=>{
      while(verifying<3&&verifyQueue.length){
        const task=verifyQueue.shift();if(ticket!==generation||!task.row.isConnected)continue;
        verifying++;
        Promise.resolve().then(task.action).catch(()=>{}).finally(()=>{verifying--;runQueue();});
      }
    };
    const queueVerification=(row,action)=>{verifyQueue.push({row,action});runQueue();};
    const activationObserver=typeof IntersectionObserver==='function'
      ?new IntersectionObserver(entries=>{
        for(const entry of entries){
          if(!entry.isIntersecting)continue;
          activationObserver.unobserve(entry.target);
          entry.target.querySelector('.platform-company-refresh')?.click();
        }
      },{rootMargin:'100px 0px'}):null;
    const clockCards=[];
    function renderCompany(company,inDirectory){
      const row=el('article'),active=company.status==='active',link=el('button',t(16));
      row.className='platform-company-card platform-company-card-v2';link.className='platform-company-launch';
      link.type='button';link.onclick=()=>window.WFPlatformCompanyInspector?.open({company,request,language:lang.value});
      const status=active?'active':company.status==='suspended'?'suspended':'unknown';
      const name=el('strong',company.name),stateLabel=el('span',status==='unknown'?previewWords[4]:t(active?7:8));
      const accountCount=Number.isSafeInteger(company.accounts)&&company.accounts>=0?company.accounts.toLocaleString(lang.value):'—';
      const accountLabel=el('span',t(13)+' · '+accountCount);
      name.id='company-name-'+company.id;row.setAttribute('aria-labelledby',name.id);
      row.dataset.companyStatus=status;
      const hero=el('div'),pills=el('div'),actions=el('div'),summaryLine=el('div');
      const detail=el('div'),shortcuts=el('div'),openPage=el('a',profileWords[0]),openDevices=el('a',profileWords[5]);
      detail.className='platform-company-detail';detail.hidden=true;
      shortcuts.className='platform-company-shortcuts';
      openPage.className='platform-company-page-link';openPage.href='#company/'+company.id;
      openPage.setAttribute('aria-label',profileWords[0]+' · '+company.name);
      openDevices.className='platform-company-device-link';openDevices.href=openPage.getAttribute('href')+'/devices';
      openDevices.setAttribute('aria-label',profileWords[5]+' · '+company.name);
      window.WFAdminEmoji?.mark(openPage,'eye');
      window.WFAdminEmoji?.mark(openDevices,'screen');
      shortcuts.append(openPage,openDevices);
      if(window.WFPlatformApps){
        const appLink=el('a',WFPlatformApps.caption(lang.value));
        appLink.className='platform-company-apps-link';appLink.href=WFPlatformApps.entry(company.id);
        appLink.setAttribute('aria-label',appLink.textContent+' · '+company.name);
        window.WFAdminEmoji?.mark(appLink,'apps');shortcuts.append(appLink);
      }
      hero.className='platform-company-hero';pills.className='platform-company-pills';
      actions.className='platform-company-primary-actions';summaryLine.className='platform-company-connectivity';
      name.className='platform-company-name';name.dir='auto';
      stateLabel.className='platform-company-status';stateLabel.dataset.state=status;
      accountLabel.className='platform-company-account-count';
      const linkState=el('span',cardWords[1]),health=el('div'),healthTitle=el('span',cardWords[0]),refresh=el('button');
      const live=el('small',cardWords[8]);
      health.className='platform-company-link-status';healthTitle.className='platform-company-link-label';
      linkState.className='platform-company-link-pill';linkState.dataset.linkState='checking';
      linkState.setAttribute('role','status');linkState.setAttribute('aria-live','polite');
      refresh.className='platform-company-refresh';refresh.type='button';refresh.title=refresh.getAttribute('aria-label')||cardWords[7];
      refresh.setAttribute('aria-label',cardWords[7]);refresh.setAttribute('aria-controls','company-health-'+company.id);
      summaryLine.id='company-health-'+company.id;
      const approvalLabel={ar:'بانتظار موافقة الإدارة',en:'Awaiting admin approval',tr:'Yönetici onayı bekleniyor',fr:'En attente de l’approbation administrateur',ru:'Ожидает одобрения администратора'}[lang.value];
      const reviewLabel={ar:'مراجعة طلب التفعيل',en:'Review activation request',tr:'Etkinleştirme isteğini incele',fr:'Examiner la demande d’activation',ru:'Рассмотреть запрос на активацию'}[lang.value];
      const states={...inactiveOwnerLabels(),awaiting_approval:approvalLabel,active:cardWords[2],pending:cardWords[3],expired:cardWords[4],unissued:cardWords[5]};
      const guide=el('div'),nextStep=el('a'),hint=el('p'),privacy=el('small'),steps=ownerGuide[lang.value];
      guide.className='platform-owner-guide';guide.hidden=true;
      nextStep.href='#company/'+company.id+'/activation';nextStep.className='platform-interactive';
      window.WFAdminEmoji?.mark(nextStep,'key');
      privacy.textContent=activationWords[lang.value][9]+' '+steps[2];
      guide.append(nextStep,hint,privacy);
      const paintActivation=(result,checkedSetup)=>{
        const nextState=result&&Object.hasOwn(states,result.state)?result.state:'unknown';
        // A read that started before reissue cannot invalidate the new invitation.
        if(checkedSetup===setup&&setup?.activationOnly&&setup.workspace===company.id&&
          nextState!=='pending'&&nextState!=='unknown'){
          setup=null;
          for(const area of [profileBody,companies])area.querySelector('.platform-activation-invite')?.remove();
        }
        linkState.dataset.linkState=nextState;
        linkState.textContent=states[nextState]||cardWords[6];
        const awaiting=nextState==='awaiting_approval';
        guide.hidden=!awaiting&&!['pending','expired','unissued'].includes(nextState);
        nextStep.textContent=awaiting?reviewLabel:steps[0];
        hint.textContent=awaiting?steps[3]:steps[1];privacy.hidden=awaiting;
        openPage.href='#company/'+company.id+(awaiting?'/activation':'');
        openPage.dataset.action=awaiting?'review':'open';
        openPage.textContent=awaiting?reviewLabel:profileWords[0];
        openPage.setAttribute('aria-label',openPage.textContent+' · '+company.name);
      };
      refresh.onclick=()=>{
        if(refresh.disabled||!row.isConnected)return;
        guide.hidden=true;
        refresh.disabled=true;linkState.dataset.linkState='checking';linkState.textContent=cardWords[1];
        queueVerification(row,async()=>{
          try{
            const checkedSetup=setup,activation=await request('company.activation',{workspaceId:company.id});
            if(ticket===generation&&row.isConnected)paintActivation(activation,checkedSetup);
          }catch(error){
            if(ticket===generation&&row.isConnected){
              paintActivation(null);
              if(error?.index===4)fail(error);
            }
          }finally{if(row.isConnected)refresh.disabled=false;}
        });
      };
      hero.append(name);pills.append(stateLabel,accountLabel);
      health.append(healthTitle,linkState,refresh);
      summaryLine.append(health,live,guide);
      actions.append(link);
      const subscriptionHost=el('div');subscriptionHost.className='platform-company-subscription';
      const clock={id:company.id,host:subscriptionHost};if(inDirectory)clockCards.push(clock);
      detail.append(summaryLine,actions);row.append(hero,pills,subscriptionHost,shortcuts,detail);
      const details=el('details'),summary=el('summary',companyMenu[lang.value]),tools=el('div');
      details.className='platform-company-tools';tools.className='platform-company-actions-grid';details.open=true;
      details.append(summary,tools);detail.append(details);
      if(window.WFPlatformManufacturing){const production=el('a',window.WFPlatformManufacturing.title(lang.value));production.href='#manufacturing/'+company.id;production.className='platform-tool-link platform-tool-manufacturing';tools.append(production);}
      if(founderMessages){
        const contact=el('button',window.WFFounderMessages.label(lang.value,true));contact.type='button';
        contact.className='platform-tool-link platform-tool-contact';contact.setAttribute('aria-haspopup','dialog');
        contact.prepend(window.WFFounderMessages.icon());contact.disabled=!active;
        contact.onclick=()=>{
          if(ticket===generation&&epoch===authEpoch&&activeAccount===adminUserId&&founderScope()&&active)founderMessages?.open(company.id);
        };
        actions.append(contact);
      }
      brandList?.attach(row,details,company);
      const accounts=el('button',sale(12));accounts.type='button';accounts.onclick=()=>window.WFPlatformCompanyInspector?.open({company,request,language:lang.value,section:'accounts'});accounts.className='platform-tool-link platform-tool-accounts';tools.append(accounts);
      const passwordTool=window.WFPlatformAccountPassword,passwordButton=el('button',passwordTool?.label(lang.value)||passwordWords[lang.value][0]);
      passwordButton.type='button';passwordButton.className='platform-tool platform-tool-accounts platform-tool-password';passwordButton.disabled=!passwordTool||!active;
      const passwordReceipt=el('output');passwordReceipt.className='platform-password-receipt';passwordReceipt.hidden=true;
      passwordButton.onclick=()=>{
        passwordReceipt.hidden=true;passwordReceipt.textContent='';
        passwordTool.open({company,request,language:lang.value,actorId:adminUserId,trigger:passwordButton,
          onSuccess:result=>{passwordReceipt.textContent=result.message+' · '+result.username;passwordReceipt.hidden=false;}});
      };
      tools.append(passwordButton,passwordReceipt);
      const locationTool=window.WFLocationShare;
      if(locationTool){
        const locations=el('button',locationTool.label(lang.value));locations.type='button';locations.className='platform-tool-link platform-tool-locations';
        locations.prepend(window.WFDeviceUI.icon('location'));
        locations.onclick=()=>locationTool.openList({workspaceId:company.id,companyName:company.name,language:lang.value,trigger:locations,
          request:params=>request('locations.list',{workspaceId:company.id,...params})});tools.append(locations);
      }
      const editArea=el('section');editArea.className='platform-inline-editor';
      function editCompany(trigger,renaming){
        const dialog=el('dialog'),editor=el('form'),title=el('h3',renaming?word(6):t(17)),cancel=el('button',word(5));
        dialog.className='platform-company-edit-dialog';
        dialog.dataset.intent=renaming?'rename':active?'suspend':'activate';
        const errorLine=el('p');errorLine.className='mc-form-error';errorLine.setAttribute('role','alert');
        window.WFAdminEmoji?.mark(title,renaming?'edit':active?'stop':'check');
        dialog.setAttribute('aria-label',title.textContent);
        cancel.className='platform-action-cancel';
        dialog.append(editor);editArea.replaceChildren(dialog);editor.append(title);
        let input;
        if(renaming){input=field(editor,5);input.value=company.name;input.required=true;input.maxLength=100;}
        else{const name=el('bdi',company.name);name.className='mc-company-target';editor.append(name);}
        editor.append(errorLine);
        dialog.addEventListener('cancel',event=>{if(cancel.disabled)event.preventDefault();});
        const close=()=>{if(dialog.open)dialog.close();};
        window.addEventListener('hashchange',close,{once:true});
        dialog.addEventListener('close',()=>{
          window.removeEventListener('hashchange',close);dialog.remove();
          if(trigger.getClientRects().length)trigger.focus({preventScroll:true});
        },{once:true});
        cancel.type='button';cancel.onclick=close;editor.append(cancel);
        submit(editor,renaming?19:active?9:10,async()=>{
          if(!dialog.open||!dialog.isConnected)return;
          errorLine.textContent='';
          const value=input?.value.trim();
          if(renaming&&!value){input.value='';input.reportValidity();return;}
          if(renaming&&value===company.name){close();return;}
          cancel.disabled=true;if(input)input.readOnly=true;
          try{
            if(renaming)await request('company.rename',{workspaceId:company.id,name:value});
            else await request('company.status',{workspaceId:company.id,status:active?'suspended':'active'});
            if(dialog.open&&dialog.isConnected){close();await list();}
          }catch(reason){
            if(!dialog.open||!dialog.isConnected)throw reason;
            fail(reason);errorLine.textContent=document.getElementById('status').textContent;
          }finally{cancel.disabled=false;if(input)input.readOnly=false;}
        });
        dialog.showModal();(input||cancel).focus({preventScroll:true});window.WFNavigationMotion?.reveal(dialog);
      }
      const statusBtn=btn(tools,active?9:10,()=>editCompany(statusBtn,false));statusBtn.className='platform-tool platform-tool-status';
      statusBtn.disabled=status==='unknown';
      statusBtn.dataset.action=active?'suspend':'activate';
      const rename=btn(tools,5,()=>editCompany(rename,true));rename.textContent=word(6);rename.className='platform-tool platform-tool-rename';
      const activationBox=el('section'),activation=btn(tools,6,()=>ownerSetup(activationBox,company,paintActivation,code=>{
        if(ticket!==generation||epoch!==authEpoch||activeAccount!==adminUserId||!token||sessionPaused)return;
        // A confirmed invitation must stay usable even if the next directory read fails.
        setup={code,workspace:company.id,activationOnly:true};
        renderSetupInvitation(true);
        if(shownCompany?.id===company.id&&shownCompany.section==='activation')activation.click();
      }));
      activation.textContent=activationWords[lang.value][0];activation.className='platform-tool platform-tool-activation';
      const devicesBox=el('section'),devicesToggle=btn(tools,21,()=>companyDevices(devicesBox,company.id));
      devicesToggle.textContent=deviceWords[lang.value][0];devicesToggle.className='platform-tool platform-tool-devices';devicesBox.className='platform-company-devices';
      const limitsBox=el('section'),limitButton=btn(tools,18,()=>subscription(limitsBox,company));limitButton.className='platform-tool platform-tool-subscription';
      const deletion=el('section');deletion.className='platform-company-delete-panel';
      const delCopy=deleteCompanyWords[lang.value]||deleteCompanyWords.en;
      const deleteButton=el('button',delCopy.action);deleteButton.type='button';
      window.WFAdminEmoji?.mark(deleteButton,'trash');
      deleteButton.className='platform-tool platform-tool-delete';tools.append(deleteButton);
      deleteButton.onclick=async()=>{
        if(deleteButton.disabled)return;
        if(deletion.childElementCount){deletion.replaceChildren();deleteButton.focus();return;}
        deleteButton.disabled=true;const info=el('p',delCopy.loading);info.setAttribute('role','status');deletion.replaceChildren(info);
        try{
          const preview=await request('company.deletePreview',{workspaceId:company.id});
          if(!deletion.isConnected)return;
          if(preview.workspaceId!==company.id||preview.name!==company.name||!Number.isSafeInteger(preview.revision))throw Error();
          if(preview.allowed!==true){deletion.replaceChildren(el('strong',delCopy.heading),el('p',delCopy.blocked));return;}
          if(typeof preview.hasLinkedData!=='boolean')throw Error();
          const linked=preview.hasLinkedData;
          const form=el('form'),title=el('strong',delCopy.heading),message=el('p');
          form.className='platform-delete-form';message.setAttribute('role','status');
          const label=el('label',delCopy.type),input=el('input');
          input.type='text';input.autocomplete='off';input.required=true;input.maxLength=100;label.append(input);
          const firstLabel=el('label',delCopy.first),firstWord=el('input');
          firstWord.type='text';firstWord.dir='rtl';firstWord.autocomplete='off';firstWord.required=true;firstWord.maxLength=8;firstLabel.append(firstWord);
          const checkboxLabel=el('label',delCopy.check),checkbox=el('input');
          checkbox.type='checkbox';checkboxLabel.prepend(checkbox);checkboxLabel.className='platform-delete-checkbox';
          const secondLabel=el('label',delCopy.second),secondWord=el('input');
          secondWord.type='text';secondWord.dir='rtl';secondWord.autocomplete='off';secondWord.required=true;secondWord.maxLength=8;secondLabel.append(secondWord);
          const repeatLabel=el('label',delCopy.repeat),repeat=el('input');
          repeat.type='checkbox';repeatLabel.prepend(repeat);repeatLabel.className='platform-delete-checkbox';
          const actions=el('div'),cancel=el('button',delCopy.cancel),back=el('button',delCopy.back),confirm=el('button',delCopy.next);
          actions.className='platform-delete-actions';cancel.type='button';back.type='button';confirm.type='submit';confirm.className='platform-delete-confirm';
          let stage=1,busy=false;
          const validate=()=>{
            const firstValid=input.value===preview.name&&firstWord.value===delCopy.keyword&&checkbox.checked;
            confirm.disabled=busy||!firstValid||(stage===2&&(secondWord.value!==delCopy.keyword||!repeat.checked));
          };
          const showStage=()=>{
            confirm.textContent=linked&&stage===1?delCopy.next:delCopy.confirm;
            actions.replaceChildren(cancel,...(stage===2?[back]:[]),confirm);
            const identity=el('bdi',preview.name),description=stage===2?delCopy.review:linked?delCopy.linkedWarning:delCopy.warning;
            form.replaceChildren(title,identity,el('p',description),
              ...(stage===1?[label,firstLabel,checkboxLabel]:[secondLabel,repeatLabel]),actions,message);
            message.textContent='';validate();
          };
          for(const field of [input,firstWord,secondWord])field.addEventListener('input',validate);
          for(const field of [checkbox,repeat])field.addEventListener('change',validate);
          cancel.onclick=()=>{if(busy)return;deletion.replaceChildren();deleteButton.focus();};
          back.onclick=()=>{if(busy)return;stage=1;showStage();firstWord.focus();};
          showStage();deletion.replaceChildren(form);input.focus();
          form.onsubmit=async event=>{
            event.preventDefault();if(busy)return;validate();if(confirm.disabled)return;
            if(linked&&stage===1){stage=2;secondWord.value='';repeat.checked=false;showStage();secondWord.focus();return;}
            busy=true;validate();cancel.disabled=true;back.disabled=true;message.textContent=delCopy.loading;
            try{
              const confirmation={
                workspaceId:company.id,confirmName:preview.name,expectedRevision:preview.revision,
                confirmed:true,confirmWord1:firstWord.value,confirmWord2:linked?secondWord.value:'',
                ...(linked&&stage===2&&repeat.checked?{acceptsLinkedData:true}:{})
              };
              let result;
              do{
                if(!form.isConnected)return;
                result=await request('company.deleteEmpty',confirmation);
                if(result.workspaceId!==company.id)throw Error();
                if(result.deleted!==true&&result.cleanupPending===true){
                  await new Promise(resolve=>setTimeout(resolve,1000));
                }
              }while(result.deleted!==true&&result.cleanupPending===true);
              if(result.workspaceId!==company.id||result.deleted!==true)throw Error();
              offset=0;
              history.replaceState(null,'','#companies');
              await list();
              status.textContent=delCopy.success+' · '+preview.name;
            }catch(error){
              message.textContent=delCopy.error+(error?.publicCode?' ('+error.publicCode+')':'');
            }finally{busy=false;cancel.disabled=false;back.disabled=false;validate();}
          };
        }catch(error){if(deletion.isConnected)info.textContent=delCopy.error+(error?.publicCode?' ('+error.publicCode+')':'');}
        finally{if(deleteButton.isConnected)deleteButton.disabled=false;}
      };
      for(const [view,nodes] of [
        ['management',[accounts,passwordButton,statusBtn,rename,devicesToggle,deleteButton,editArea,devicesBox,deletion]],
        ['activation',[activation,activationBox]],
        ['subscription',[limitButton,limitsBox]]
      ]){
        for(const node of nodes)node.dataset.companyTool=view;
      }
      details.append(editArea,activationBox,limitsBox,devicesBox,deletion);
      const brandEditor=details.querySelector('.platform-company-brand');if(brandEditor){brandEditor.dataset.companyTool='management';details.append(brandEditor);}
      if(inDirectory)companies.append(row);
      if(activationObserver)activationObserver.observe(row);
      else if(inDirectory)refresh.click();
      return {row,detail,clock,shortcuts,name:company.name};
    }
    for(const company of state.companies)companyRows.set(company.id,renderCompany(company,true));
    if(!state.companies.length){const empty=el('p',labels[4]);empty.className='platform-empty-state';companies.append(empty);}
    const pages=el('nav');pages.className='platform-directory-pagination';
    if(state.total>directoryPageSize){
      const range=el('bdi',(offset+1).toLocaleString(lang.value)+'–'+Math.min(offset+directoryPageSize,state.total).toLocaleString(lang.value)+' / '+state.total.toLocaleString(lang.value));
      pages.append(range);companies.append(pages);
    }
    if(offset)btn(pages,11,async()=>{offset=Math.max(0,offset-directoryPageSize);await list();});
    if(offset+directoryPageSize<state.total)btn(pages,12,async()=>{offset+=directoryPageSize;await list();});
    // Responsive chrome and local-only company filters reuse the authorized list,
    // without altering the authenticated data source or modifying server state.
    subscriptionClocks=window.WFPlatformSubscriptionClocks?.mount({cards:clockCards,request,language:lang.value})||null;
    window.WFPlatformShell?.mount({state,companies,menu,links,preferences:preferred,home:panels.home,nav,companyRows,
      titles:{manufacturing:manufacturingTitle.textContent,'server-guide':guideTitle.textContent}});
    designerPanel=window.WFPlatformApps?.mountDesigner?.({home:panels.home,request,lang:lang.value,
      current:()=>ticket===generation&&epoch===authEpoch&&activeAccount===adminUserId&&!!token&&!sessionPaused});
    analytics=window.WFPlatformAnalytics?.mount({host:panels.home,state,request,language:lang.value,clocks:subscriptionClocks,
      current:()=>ticket===generation&&epoch===authEpoch&&activeAccount===adminUserId&&!!token&&!sessionPaused,
      billingNotice:()=>hostingBilling?.notice?.(),noticePreferences:()=>serverRobot?.noticePreferences?.()});
    const serviceLabels={
      ar:['الخدمات والموارد','قاعدة البيانات والتخزين','استهلاك المزوّدين','خادم المكالمات'],
      en:['Services and resources','Database and storage','Provider usage','Call relay'],
      tr:['Hizmetler ve kaynaklar','Veritabanı ve depolama','Sağlayıcı kullanımı','Çağrı aktarma'],
      fr:['Services et ressources','Base et stockage','Usage des fournisseurs','Relais d’appels'],
      ru:['Сервисы и ресурсы','База и хранилище','Расход у провайдеров','Ретранслятор звонков']
    }[lang.value]||['Services and resources','Database and storage','Provider usage','Call relay'];
    const serviceNav=el('nav'),serviceTitle=el('h4',serviceLabels[0]);
    serviceNav.className='platform-home-services';
    serviceTitle.id='platform-home-services-title';
    serviceNav.setAttribute('aria-labelledby',serviceTitle.id);
    serviceNav.append(serviceTitle);
    for(const [caption,selector] of [[serviceLabels[1],'.platform-project-resources h5'],[serviceLabels[2],'.platform-provider-usage h4']]){
      if(!panels.home.querySelector(selector))continue;
      const button=el('button',caption);
      window.WFAdminEmoji?.mark(button,selector.includes('usage')?'chart':'server');
      button.dataset.homeTarget=selector;
      button.type='button';
      button.onclick=()=>{
        const heading=panels.home.querySelector(selector);
        if(!heading)return;
        const disclosure=heading.closest('details');
        if(disclosure)disclosure.open=true;
        heading.tabIndex=-1;
        heading.focus({preventScroll:true});
        heading.scrollIntoView({block:'center',behavior:'instant'});
      };
      serviceNav.append(button);
    }
    if(links.calls){
      const relayLink=el('a',serviceLabels[3]);
      relayLink.href=links.calls.getAttribute('href');
      serviceNav.append(relayLink);
    }
    if(serviceNav.childElementCount>1)hero.querySelector('.platform-server-robot-head')?.after(serviceNav);
    smartHome=window.WFAdminSmartHome?.mount({home:panels.home,nav,state,links,createCompany,
      language:lang.value,founder:verifiedName,userId:adminUserId});
    companyMonitor=window.WFCompanyMonitor?.mount({home:panels.home,companies:state.companies,
      clocks:subscriptionClocks,language:lang.value,userId:adminUserId});
    window.WFAdminControls?.mount({home:panels.home,companies,settings:panels.settings,menu,language:lang.value,userId:adminUserId});
    sectionCenter=window.WFAdminSections?.mount({panels,profile,links,language:lang.value,userId:adminUserId,clocks:subscriptionClocks,
      access:{request,openTool,companies:state.companies.map(({id,name})=>({id,name})),
        hasDraft:(id,app)=>appDrafts.has(id+'/'+app),
        blocked:(kind,id)=>!!(id&&[...appDrafts.keys()].some(key=>key.startsWith(id+'/'))||
          manufacturingControl?.hasUnsavedChanges?.()||kind==='create'&&(draft||name.value.trim())),
        reload:()=>{if(ticket===generation&&epoch===authEpoch)void list().catch(()=>{if(ticket===generation)status.textContent=t(15);});},
        async create(company,guard){
          if(!guard()||ticket!==generation||epoch!==authEpoch)return 'conflict';
          const code=inviteCode();
          const candidate={code,company};
          let created;
          try{created=await request('company.create',{name:company,setupToken:code},guard);}
          catch(error){
            if(ticket===generation&&epoch===authEpoch&&activeAccount===adminUserId&&!draft)draft=candidate;
            throw error;
          }
          if(!created.ok||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(created.workspaceId)||
            ticket!==generation||epoch!==authEpoch||activeAccount!==adminUserId)return 'uncertain';
          setup={code,workspace:created.workspaceId};
          renderSetupInvitation();
          return 'saved';
        },
        changed:id=>{if(shownCompany?.id===id&&shownCompany.section==='apps')companyProfilePanel?.refresh?.();}},
      current:()=>ticket===generation&&epoch===authEpoch&&activeAccount===adminUserId&&!!token&&!sessionPaused});
    market=window.WFAdminMarket?.mount({home:panels.home,state,offset,history:marketHistory,server:serverRobot,refreshSources,
      language:lang.value,clocks:subscriptionClocks,userId:adminUserId,support:links.support});
    tilawaHub=window.WFTilawaHub?.mount({panel:tilawaPanel,home:panels.home,userId:adminUserId,request,language:lang.value});
    showDestination();
  }
  let submittedWorkspace='',ownerApproval=null,approvalTimer=null,wakeApproval=null;
  const setupWorkspace=new URLSearchParams(location.search).get('setup');
  // Management keeps its top-level WebView on the company shell. The same-origin
  // enrollment dialog supplies the one-use invitation in memory only.
  const hostSetup=setupWorkspace&&window.frameElement?.wfOwnerSetup;
  let invite=new URLSearchParams(location.hash.slice(1)).get('invite');
  if(invite)history.replaceState(null,'',location.pathname+location.search);
  else if(hostSetup)invite=hostSetup.take(setupWorkspace);
  const setupLabels={
    ar:['إعداد مالك الشركة','رمز الإعداد','اسم المالك','اسم المستخدم','إنشاء حساب المالك','رابط إعداد المالك'],
    en:['Set up company owner','Setup code','Owner name','Username','Create owner account','Owner setup link'],
    tr:['Şirket sahibi kurulumu','Kurulum kodu','Sahip adı','Kullanıcı adı','Sahip hesabı oluştur','Sahip kurulum bağlantısı'],
    fr:['Configurer le propriétaire','Code de configuration','Nom du propriétaire','Identifiant','Créer le compte propriétaire','Lien de configuration'],
    ru:['Настройка владельца','Код настройки','Имя владельца','Имя пользователя','Создать аккаунт владельца','Ссылка настройки владельца']
  };
  function enroll(workspace){
    content.replaceChildren();const labels=setupLabels[lang.value];document.title=labels[0];document.querySelector('h1').textContent=labels[0];
    const language=['ar','en','tr','fr','ru'].indexOf(lang.value);
    const copy={
      ar:['بيانات حساب المالك','أدخل بياناتك لإرسال طلب التفعيل إلى أدمن برنامج التحكم.','تأكيد كلمة المرور','أعد كتابة كلمة المرور نفسها.','كلمتا المرور غير متطابقتين. أعد كتابة التأكيد.','إرسال طلب التفعيل','بيانات الدخول','هذا الحقل مطلوب.'],
      en:['Owner account details','Enter your details to request activation from the administrator.','Confirm password','Enter the same password again.','Passwords do not match. Re-enter confirmation.','Request activation','Sign-in details','This field is required.'],
      tr:['Sahip hesabı bilgileri','Etkinleştirme isteğini yöneticiye göndermek için bilgilerinizi girin.','Parolayı doğrulayın','Aynı parolayı tekrar girin.','Parolalar eşleşmiyor. Onayı yeniden girin.','Etkinleştirme iste','Giriş bilgileri','Bu alan zorunlu.'],
      fr:['Compte propriétaire','Renseignez vos informations pour demander l’activation à l’administrateur.','Confirmer le mot de passe','Saisissez à nouveau le mot de passe.','Les mots de passe ne correspondent pas.','Demander l’activation','Identifiants de connexion','Ce champ est obligatoire.'],
      ru:['Данные владельца','Введите данные для отправки заявки администратору.','Подтверждение пароля','Повторите пароль.','Пароли не совпадают. Введите подтверждение снова.','Запросить активацию','Данные для входа','Заполните это поле.']
    }[lang.value];
    const application=hostSetup?.application;
    if(application){
      const approved={
        ar:['تم قبول طلبك','اختر كلمة مرور لفتح شركتك الآن. يمكنك تعديل اسم المستخدم المقترح.','حفظ ودخول الشركة'],
        en:['Request approved','Set a password to open your company now. You can edit the suggested username.','Save and enter company'],
        tr:['Başvurunuz onaylandı','Şirketinizi açmak için şifre belirleyin. Önerilen kullanıcı adını değiştirebilirsiniz.','Kaydet ve giriş yap'],
        fr:['Demande acceptée','Créez votre mot de passe pour ouvrir votre société. Vous pouvez modifier l’identifiant proposé.','Enregistrer et accéder'],
        ru:['Заявка одобрена','Задайте пароль, чтобы открыть компанию. Предложенное имя пользователя можно изменить.','Сохранить и войти']
      }[lang.value];
      copy[0]=approved[0];copy[1]=approved[1];copy[5]=approved[2];
    }
    const form=el('form'),intro=el('div'),grid=el('div');
    form.className='platform-enrollment';form.noValidate=true;intro.className='owner-intro';
    const logo=el('img');logo.src='../app-icon-192.png';logo.alt='';logo.width=logo.height=48;
    intro.append(logo,el('h2',copy[0]),el('p',copy[1]));grid.className='owner-field-grid';form.append(intro,grid);content.append(form);
    const invitationAddress=new URL(location.href);invitationAddress.hash='invite='+(invite||'');
    const appChoice=hostSetup?null:window.WFOwnerInvite?.mountAppChoice?.(form,invitationAddress.href,new URL('../',location.href).href,lang.value);
    const fieldPaths=['M4 8h16v10H4z M8 8V6a4 4 0 0 1 8 0v2','M4 21v-2a7 7 0 0 1 14 0v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0','M16 8v7a3 3 0 0 0 5 0v-3a9 9 0 1 0-5 8 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0','M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3','M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M9 15l2 2 4-4'];
    const hints=[];
    const passwordVisibility={
      ar:['إظهار','إخفاء'],en:['Show','Hide'],tr:['Göster','Gizle'],
      fr:['Afficher','Masquer'],ru:['Показать','Скрыть']
    }[lang.value];
    const inputs=['password','text','text','password','password'].map((type,i)=>{
      const label=el('label',i===4?copy[2]:i===3?t(2):labels[i+1]),input=el('input'),hint=el('small');
      input.type=type;input.required=true;input.dir=i===0?'ltr':'auto';input.id='owner-field-'+i;hint.id=input.id+'-hint';hints.push(hint);
      input.autocomplete=['off','name','username','new-password','new-password'][i];
      const caption=el('span',label.textContent),ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg'),line=document.createElementNS(ns,'path');
      icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');line.setAttribute('d',fieldPaths[i]);icon.append(line);caption.prepend(icon);
      label.htmlFor=input.id;
      label.replaceChildren(caption);
      const field=el('div');
      field.className='owner-field';
      field.append(label);
      if(i===3||i===4){
        const entry=el('div'),reveal=el('button',passwordVisibility[0]);
        entry.className='owner-password-entry';
        reveal.type='button';
        reveal.setAttribute('aria-controls',input.id);
        reveal.setAttribute('aria-label',passwordVisibility[0]+' · '+caption.textContent);
        reveal.onclick=()=>{
          const show=input.type==='password';
          input.type=show?'text':'password';
          const action=passwordVisibility[show?1:0];
          reveal.textContent=action;
          reveal.setAttribute('aria-label',action+' · '+caption.textContent);
        };
        entry.append(input,reveal);
        field.append(entry);
      }else field.append(input);
      field.append(hint);
      grid.append(field);
      return input;
    });
    const messages={
      invalid:['تعذّر استخدام الدعوة. افتح آخر رابط أرسله الأدمن أو اطلب دعوة جديدة.','Open the latest invitation or ask the administrator for a new one.','Son daveti açın veya yöneticiden yenisini isteyin.','Ouvrez la dernière invitation ou demandez-en une nouvelle.','Откройте последнее приглашение или запросите новое.'],
      username:['اسم المستخدم من 3 إلى 64 حرفًا أو رقمًا، ويقبل . _ @ - دون مسافات.','Use 3–64 letters, digits or . _ @ - without spaces.','Boşluksuz 3–64 harf, rakam veya . _ @ - kullanın.','Utilisez 3 à 64 lettres, chiffres ou . _ @ - sans espace.','Введите 3–64 буквы, цифры или . _ @ - без пробелов.'],
      password:['أدخل كلمة مرور من 12 إلى 128 حرفًا.','Use a password of 12–128 characters.','12–128 karakterli parola girin.','Utilisez un mot de passe de 12 à 128 caractères.','Введите пароль длиной 12–128 символов.'],
      name:['أدخل اسم المالك بما لا يتجاوز 100 حرف.','Enter an owner name of up to 100 characters.','En fazla 100 karakterlik sahip adı girin.','Saisissez un nom de 100 caractères maximum.','Введите имя до 100 символов.'],
      storage:['تعذّر التحقق من الجهاز. اسمح بتخزين بيانات الموقع ثم أعد المحاولة.','Allow site storage and try again.','Site depolamasına izin verip tekrar deneyin.','Autorisez le stockage du site et réessayez.','Разрешите хранение данных сайта и повторите попытку.'],
      taken:['اسم المستخدم مستخدم بالفعل. اختر اسمًا آخر.','Choose a different username.','Başka bir kullanıcı adı seçin.','Choisissez un autre identifiant.','Выберите другое имя пользователя.'],
      configured:['يوجد حساب لهذه الشركة أو أن الشركة موقوفة. راجع أدمن برنامج التحكم.','An account exists or the company is suspended. Contact the administrator.','Hesap mevcut veya şirket askıda. Yöneticiye başvurun.','Un compte existe ou la société est suspendue. Contactez l’administrateur.','Аккаунт уже есть или компания приостановлена. Обратитесь к администратору.'],
      pending:['وصل طلبك إلى لوحة تحكم الأدمن. إذا أغلقت الصفحة، سجّل الدخول بعد التفعيل باسمك وكلمة المرور.','Your request is in the admin panel. If you close this page, sign in after approval.','Talebiniz yönetim panelinde. Sayfayı kapatırsanız onaydan sonra giriş yapın.','Votre demande figure dans le panneau admin. Si vous fermez cette page, connectez-vous après approbation.','Заявка поступила в панель администратора. Если вы закроете страницу, войдите после подтверждения.']
    };
    let destination='../';
    try{
      const hint=JSON.parse(sessionStorage.getItem('wf.ownerActivation.return.v1'));
      if(!hostSetup&&hint?.workspaceId===workspace&&['chat','showroom','accounting'].includes(hint.app)&&Number.isFinite(hint.createdAt)&&
         Date.now()>=hint.createdAt&&Date.now()-hint.createdAt<3600000)destination='../'+hint.app+'/';
    }catch{}
    const entry=new URL(destination,location.href);entry.searchParams.set('wf-cloud','employee');entry.searchParams.set('workspace',workspace);
    const receiptCopy={
      ar:['أُرسل طلب التفعيل','افتح صفحة الدخول','بانتظار موافقة الأدمن. ستفتح شركتك تلقائيًا هنا بعد التفعيل.','تم التفعيل. افتح صفحة الدخول للمتابعة.'],
      en:['Activation requested','Open company sign-in','Waiting for approval. Your company will open automatically here once activated.','Activation complete. Open company sign-in to continue.'],
      tr:['Etkinleştirme isteği gönderildi','Şirket girişini aç','Onay bekleniyor. Şirketiniz etkinleştirildiğinde burada otomatik açılacak.','Etkinleştirme tamamlandı. Devam etmek için şirket girişini açın.'],
      fr:['Demande d’activation envoyée','Ouvrir la connexion','En attente d’approbation. Votre entreprise s’ouvrira ici après l’activation.','Activation terminée. Ouvrez la connexion pour continuer.'],
      ru:['Заявка отправлена','Открыть вход в компанию','Ожидаем одобрения. После активации компания откроется здесь автоматически.','Активация завершена. Откройте вход, чтобы продолжить.']
    }[lang.value];
    async function approvalRequest(payload){
      const reply=await fetch(config.endpoint,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
        signal:AbortSignal.timeout(12000),
        headers:{apikey:config.publishableKey,'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const value=await reply.json();
      if(!reply.ok&&value?.ok===true)throw Error();
      return value;
    }
    function openCompany(){
      if(hostSetup)return hostSetup.open(workspace);
      location.replace(entry.href);
    }
    function handoff(result){
      const account=result?.identity?.currentAccount,session=result?.session;
      if(result?.ok!==true||result.workspaceId!==workspace||account?.role!=='owner'||account.status!=='active'||
         !account.id||!session?.refresh_token||!session.access_token||!Number.isFinite(session.expires_at)||
         session.expires_at*1000<=Date.now())return false;
      const key='wf.ownerActivation.handoff.v1',entryData=JSON.stringify({
        workspaceId:workspace,userId:account.id,refreshToken:session.refresh_token,createdAt:Date.now()
      });
      try{
        sessionStorage.setItem(key,entryData);
        if(openCompany()!==false)return true;
      }catch{}
      try{if(sessionStorage.getItem(key)===entryData)sessionStorage.removeItem(key);}catch{}
      return false;
    }
    function showReceipt(){
      const heading=el('h2',receiptCopy[0]),message=el('p',messages.pending[language]),link=el('a',receiptCopy[1]);
      const live=el('p');
      heading.tabIndex=-1;message.setAttribute('role','status');live.setAttribute('role','status');link.href=entry.href;
      form.classList.add('owner-receipt');form.replaceChildren(heading,message,live,link);heading.focus();
      if(!hostSetup)window.dispatchEvent(new Event('wow-company-install-ready'));
      const receipt=ownerApproval;
      if(hostSetup)link.onclick=e=>{e.preventDefault();openCompany();};
      if(!receipt)return;
      live.textContent=receiptCopy[2];
      live.className='owner-waiting';
      clearTimeout(approvalTimer);
      const current=()=>form.isConnected&&ownerApproval===receipt;
      const stop=()=>{ownerApproval=null;wakeApproval=null;clearTimeout(approvalTimer);};
      async function check(){
        if(!current()||receipt.checking)return;
        clearTimeout(approvalTimer);
        if(!navigator.onLine||document.hidden)return;
        if(Date.now()>=receipt.until){stop();message.textContent=messages.pending[language];return;}
        receipt.checking=true;
        try{
          const reply=await approvalRequest({action:'auth.ownerApprovalStatus',workspaceId:workspace,approvalToken:receipt.approvalToken});
          if(!current())return;
          if(reply.ok===true&&reply.state==='approved'&&reply.workspaceId===workspace){
            if(document.hidden||!navigator.onLine)return;
            const result=await approvalRequest({action:'auth.signIn',workspaceId:workspace,username:receipt.username,
              password:receipt.password,installationProof:receipt.proof});
            if(!current())return;
            stop();message.textContent=receiptCopy[3];live.textContent='';
            handoff(result);
            return;
          }
          if(reply.error?.code==='AUTH_REQUIRED'||reply.error?.code==='UNKNOWN_ACTION'){
            stop();message.textContent=messages.pending[language];live.textContent='';return;
          }
          receipt.failures=0;live.textContent=receiptCopy[2];
        }catch{
          if(!current())return;
          receipt.failures++;live.textContent=word(2);
        }finally{
          receipt.checking=false;
          if(current()&&!document.hidden&&navigator.onLine){
            approvalTimer=setTimeout(check,receipt.failures?Math.min(30000,4000*2**Math.min(receipt.failures,3)):3500);
          }else if(!form.isConnected&&ownerApproval===receipt)wakeApproval?.();
        }
      }
      wakeApproval=check;
      approvalTimer=setTimeout(check,1500);
    }
    if(submittedWorkspace===workspace){showReceipt();return;}
    hints[2].textContent=messages.username[language];hints[3].textContent=messages.password[language];hints[4].textContent=copy[3];
    if(application){
      form.classList.add('owner-approved');
      const holder=el('bdi',application.ownerName);holder.className='owner-approved-name';
      intro.querySelector('h2').after(holder);
      inputs[1].value=application.ownerName;inputs[1].readOnly=true;
      inputs[1].closest('.owner-field').hidden=true;
      const proposed=application.ownerName.trim().normalize('NFC').toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu,'.').replace(/^\.+|\.+$/g,'');
      inputs[2].value=(Array.from(proposed).slice(0,28).join('')||'owner')+'.'+application.applicationId.slice(0,5);
      inputs[2].dir='auto';inputs[2].enterKeyHint='next';hints[2].textContent='';
      inputs[3].enterKeyHint='next';inputs[4].enterKeyHint='go';
      for(const i of [2,3])inputs[i].onkeydown=e=>{
        if(e.key==='Enter'&&!e.isComposing){e.preventDefault();inputs[i+1].focus();}
      };
      window.WFNavigationMotion?.reveal?.(intro);
    }
    const note=el('p');note.id='owner-invite-feedback';note.setAttribute('role','alert');form.append(note);
    const issues={INVALID_USERNAME:['username',2],INVALID_PASSWORD:['password',3],INVALID_NAME:['name',1],
      USERNAME_TAKEN:['taken',2],SETUP_PROOF_INVALID:['invalid',0],SETUP_PROOF_REQUIRED:['invalid',0],
      ALREADY_CONFIGURED:['configured'],DEVICE_PROOF_REQUIRED:['storage']};
    function explain(code,http){
      const [key,field]=issues[code]||[];
      const detail=messages[key]?.[language]||(http===429?word(1):http===0?word(2):t(15));
      const safeCode=typeof code==='string'&&/^[A-Z][A-Z0-9_]{2,60}$/.test(code)?code:'';
      note.textContent=detail+(safeCode?' ('+safeCode+')':http?' (HTTP '+http+')':'');
      if(field!==undefined&&!(application&&field<2)){inputs[field].closest('.owner-field').hidden=false;inputs[field].setAttribute('aria-invalid','true');inputs[field].focus();}
    }
    for(const input of inputs){input.setAttribute('aria-describedby',input.id+'-hint '+note.id);input.oninput=()=>{input.removeAttribute('aria-invalid');note.textContent='';};}
    for(const input of [inputs[0],inputs[2]]){
      input.autocapitalize='none';
      input.spellcheck=false;
    }
    if(/^[a-f0-9]{64}$/i.test(invite)){
      if(!application)inputs[0].value=invite.toLowerCase();
      inputs[0].closest('.owner-field').hidden=true;
    }
    const button=submit(form,6,async()=>{
      const [code,name,user,pass,confirm]=inputs;note.textContent='';
      for(const input of inputs)input.removeAttribute('aria-invalid');
      const bad=(input,reason)=>{input.setAttribute('aria-invalid','true');note.textContent=reason;input.focus();};
      for(const input of inputs)if(!input.value&&!(application&&input===code))return bad(input,copy[7]);
      const setupToken=application?invite:code.value.trim().replace(/\s+/g,'').toLowerCase();
      if(!/^[a-f0-9]{64}$/.test(setupToken))return explain('SETUP_PROOF_INVALID');
      if(confirm.value!==pass.value)return bad(confirm,copy[4]);
      const normalized=user.value.trim().normalize('NFC').toLowerCase().normalize('NFC');
      if(!/^[\p{L}\p{N}._@-]{3,64}$/u.test(normalized))return explain('INVALID_USERNAME');
      if(!name.value.trim()||Array.from(name.value.trim().normalize('NFC')).length>100)return explain('INVALID_NAME');
      if(Array.from(pass.value).length<12||Array.from(pass.value).length>128)return explain('INVALID_PASSWORD');
      const proof=await window.WFInstallation?.proof().catch(()=>null);
      if(!proof)return explain('DEVICE_PROOF_REQUIRED');
      const approvalToken=inviteCode();
      let reply;
      try{reply=await fetch(config.endpoint,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000),headers:{apikey:config.publishableKey,'Content-Type':'application/json'},body:JSON.stringify({action:'auth.enrollOwner',installationProof:proof,workspaceId:workspace,setupToken,approvalToken,...(application?{applicationId:application.applicationId,applicationApp:application.applicationApp}:{}),name:name.value.trim(),username:normalized,password:pass.value})});}
      catch{return explain(null,0);}
      const result=await reply.json().catch(()=>null);
      if(!form.isConnected)return;
      if(!reply.ok||result?.ok!==true||result.workspaceId!==workspace)return explain(result?.error?.code,reply.status);
      if(result.pendingApproval===true){
        ownerApproval={approvalToken,username:normalized,password:pass.value,proof,failures:0,until:Date.now()+3600000};
        submittedWorkspace=workspace;invite=null;appChoice?.dispose();code.value=pass.value=confirm.value='';
        showReceipt();return;
      }
      if(!handoff(result))return explain(null,reply.status);
      invite=null;code.value=pass.value=confirm.value='';
    });button.textContent=copy[5];
    if(application)window.WFAdminEmoji?.mark(button,'login');
  }
  function render(){
    window.WFPlatformAccountPassword?.close();
    document.documentElement.lang=lang.value;document.documentElement.dir=lang.value==='ar'?'rtl':'ltr';updateBrand();document.title=t(0);document.querySelector('h1').textContent=t(0);
    const ws=new URLSearchParams(location.search).get('setup');
    if(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ws)){enroll(ws);return;}
    if(token){list().catch(fail);return;}
    if(navigator.onLine===false||!canRemember()||!saved()){
      login();if(navigator.onLine===false)status.textContent=word(2);return;
    }
    const message={ar:'جارٍ الاتصال بالسيرفر والتحقق من الجلسة…',en:'Connecting to the server and verifying your session…',tr:'Sunucuya bağlanılıyor ve oturum doğrulanıyor…',fr:'Connexion au serveur et vérification de la session…',ru:'Подключение к серверу и проверка сеанса…'}[lang.value];
    const loader=el('div'),scene=el('div'),code=el('span','</>'),servers=el('span');
    loader.className='platform-server-startup';loader.setAttribute('role','status');
    scene.className='platform-startup-scene';scene.setAttribute('aria-hidden','true');
    code.className='platform-startup-code';code.dir='ltr';
    servers.className='platform-server-rack';servers.append(el('i'),el('i'),el('i'));
    scene.append(code,servers);
    const progress=el('span');progress.className='platform-startup-progress';progress.setAttribute('aria-hidden','true');
    loader.append(scene,el('strong',message),progress);content.replaceChildren(loader);
    loginExperience?.dispose();loginExperience=null;
  }
  function lockDisconnected(){
    if(setupWorkspace){clearTimeout(approvalTimer);status.textContent=word(2);return;}
    if(token&&adminUserId&&manufacturingControl){status.textContent=word(2);return;}
    if(token&&rememberedId){pauseSession();return;}
    clear();if(!new URL(location.href).searchParams.has('setup'))login();status.textContent=word(2);
  }
  function restoreFailed(error){
    if(!token&&content.querySelector('.platform-server-startup'))login();
    fail(error);
  }
  window.addEventListener('offline',lockDisconnected);
  window.addEventListener('pagehide',()=>{clear();clearTimeout(approvalTimer);ownerApproval=null;wakeApproval=null;});
  window.addEventListener('pageshow',event=>{if(event.persisted){render();resume().catch(restoreFailed);}});
  window.addEventListener('storage',event=>{
    const id=rememberedId||pendingContinuationId;
    if((event.key===trustKey||event.key===retiredKey+id||event.key===null)&&id&&saved()?.id!==id){clear();login();}
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)wakeApproval?.();});
  window.addEventListener('online',()=>{
    if(setupWorkspace){status.textContent='';wakeApproval?.();return;}
    if(!token||rememberedId){resume(!!token).catch(restoreFailed);return;}
    if(manufacturingControl){manufacturingControl.revalidate().then(()=>{if(token)status.textContent='';}).catch(fail);return;}
    if(window.WFPlatformAccountPassword?.isOpen())return;
    // A redundant online event must not tear down an active console or unsaved edits.
    // Still verify the live founder grant. A denied company list retires this session.
    if(content.querySelector('.mc-services')){
      request('company.list',{offset}).catch(fail);
    }else list().catch(fail);
  });
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&token&&rememberedId&&(sessionPaused||Date.now()>=sessionExpiry-30000))resume(true).catch(restoreFailed);});
  lang.onchange=()=>{
    if(manufacturingLanguage?.())return;
    if(manufacturingControl&&!manufacturingControl.canLeave()){lang.value=document.documentElement.lang;return;}
    manufacturingControl?.dispose();manufacturingControl=null;
    if(failureIndex!=null)status.textContent=word(failureIndex);render();
  };render();resume().catch(restoreFailed);
})();
