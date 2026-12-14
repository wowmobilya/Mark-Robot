/* Shared shell for independent, authenticated Mark Robot sections. */
(function(root){
  'use strict';
  const doc=root.document,ops=root.WFOperations,cloud=root.WFCloud;
  if(!doc||!ops||root.WFModules)return;
  const entries=new Map(),words={
    connect:{ar:'اربط مارك ربوت بحسابك السحابي لفتح هذا القسم.',tr:'Bu bölümü açmak için Mark Robot bulut hesabınıza bağlanın.',en:'Connect your Mark Robot cloud account to open this section.',fr:'Connectez votre compte cloud Mark Robot pour ouvrir cette section.',ru:'Подключите облачную учётную запись Mark Robot для открытия раздела.'},
    companySignIn:{ar:'تسجيل الدخول إلى الشركة',tr:'Şirket hesabıyla giriş',en:'Sign in to your company',fr:'Se connecter à la société',ru:'Войти в компанию'},
    companyNotice:{ar:'سجّل الدخول بحساب شركتك لفتح هذا القسم.',tr:'Bu bölümü açmak için şirket hesabınızla giriş yapın.',en:'Sign in with your company account to open this section.',fr:'Connectez-vous avec votre compte de société pour ouvrir cette section.',ru:'Войдите в учётную запись компании, чтобы открыть раздел.'},
    unavailable:{ar:'هذا القسم يحتاج إلى الإنترنت. أعد فتحه عند عودة الاتصال.',tr:'Bu bölüm için internet gerekir. Bağlantı sağlandığında tekrar açın.',en:'This section needs internet access. Open it again when you are online.',fr:'Cette section nécessite Internet. Rouvrez-la une fois en ligne.',ru:'Для этого раздела нужен интернет. Откройте его, когда связь восстановится.'},
    checking:{ar:'جارٍ التحقق من حسابك والاتصال بالسحابة…',tr:'Hesabınız ve bulut bağlantısı doğrulanıyor…',en:'Verifying your account and cloud connection…',fr:'Vérification de votre compte et de la connexion cloud…',ru:'Проверяем вашу учётную запись и подключение к облаку…'},
    temporary:{ar:'الاتصال بالسحابة غير متاح مؤقتًا. أعد المحاولة لإعادة اتصال حساب الأدمن المرتبط.',tr:'Bulut bağlantısı geçici olarak kullanılamıyor. Bağlı yönetici hesabına yeniden bağlanmayı deneyin.',en:'The cloud connection is temporarily unavailable. Retry to reconnect your linked admin account.',fr:'La connexion cloud est temporairement indisponible. Réessayez pour reconnecter votre compte administrateur associé.',ru:'Подключение к облаку временно недоступно. Повторите попытку подключения связанной учётной записи администратора.'},
    offline:{ar:'اتصل بالسيرفر للتحقق من حساب المالك وإتاحة النسخ المحفوظة على هذا الجهاز.',tr:'Bu cihazdaki kayıtlı kopyalar için sunucuya bağlanarak sahibi doğrulayın.',en:'Connect to the server to verify the owner and enable saved copies on this device.',fr:'Connectez-vous au serveur pour vérifier le propriétaire et activer les copies enregistrées.',ru:'Подключитесь к серверу для проверки владельца и доступа к сохранённым копиям.'},
    setup:{ar:'إعداد اتصال السيرفر',tr:'Sunucu bağlantısını ayarla',en:'Set up server connection',fr:'Configurer la connexion',ru:'Настроить соединение'},
    ownerSignIn:{ar:'الدخول بحساب الأدمن',tr:'Yönetici hesabıyla giriş',en:'Sign in as admin',fr:'Connexion administrateur',ru:'Войти как администратор'},
    denied:{ar:'هذا القسم غير متاح لصلاحيات حسابك.',tr:'Hesabınızın bu bölüme erişim izni yok.',en:'Your account does not have permission to open this section.',fr:'Votre compte ne peut pas ouvrir cette section.',ru:'У вашей учётной записи нет доступа к этому разделу.'},
    retry:{ar:'إعادة المحاولة',tr:'Yeniden dene',en:'Try again',fr:'Réessayer',ru:'Повторить'},
    error:{ar:'تعذّر تحميل القسم. بقيت البيانات المحفوظة كما هي.',tr:'Bölüm yüklenemedi. Kaydedilmiş veriler korunuyor.',en:'The section could not load. Saved data is preserved.',fr:'Le chargement a échoué. Les données enregistrées sont conservées.',ru:'Раздел не загрузился. Сохранённые данные не изменены.'}
  };
  const locale=()=>ops.locale(),label=(value)=>value?.[locale()]||value?.en||value?.ar||'';
  const current=()=>doc.querySelector('.page.active')?.id?.slice(5);
  const session=()=>cloud?.getSnapshot?.()||{};
  const local=()=>root.WFAccountAccess?.service?.getSnapshot?.()||null;
  let ownerGrant;
  const offlineRoute=p=>['gallery','myorders','orders','chat','files','finance','payroll','metals'].includes(p.split('.')[0]);
  const moduleSession=()=>{const live=session();return live.authenticated?live:(ownerGrant?.active()||live);};
  function moduleIdentity(state=moduleSession()){
    const active=local(), remote=state.currentAccount, account=active?.currentAccount;
    if(!(state.authenticated||state.offlineVerified)||!active||!state.workspaceId||!state.userId||!remote||remote.id!==state.userId)return null;
    if(remote.status&&remote.status!=='active'||remote.expiresAt&&Date.parse(remote.expiresAt)<=Date.now())return null;
    if(active.configured&&(!account||account.status&&account.status!=='active'||account.expiresAt&&Date.parse(account.expiresAt)<=Date.now()))return null;
    if(state.mode==='local'&&active.configured&&account?.role!=='owner')return null;
    if(state.mode==='remote'&&account?.id!==remote.id)return null;
    if(state.mode==='remote'&&root.WFOfflineOwnerGrant?.remoteBinding){
      const b=root.WFOfflineOwnerGrant.remoteBinding(cloud.getConfig().endpoint,state.workspaceId,remote,state.lastVerifiedAt||0,account);
      return {...b,runtime:JSON.stringify([b.scope,state.authGeneration]),offlineVerified:state.offlineVerified===true,grantSeal:state.grantSeal};
    }
    const grants=a=>a?.role==='owner'?'*':(a?.permissions||[]).slice().sort();
    const owner=JSON.stringify([cloud?.getConfig?.().endpoint||'',state.workspaceId,state.userId,state.mode,!!active.configured,account?.id||'']);
    const cloudVersion=state.sessionVersion||0,localVersion=account?.sessionVersion||0;
    // A synchronous retirement marker fences a prior owner even if navigation interrupts an IndexedDB purge.
    let retirement=null;
    if(state.mode==='local'&&active.configured&&account?.role==='owner')try{
      retirement=root.WFOfflineOwnerGrant?.retirement(cloud.getConfig?.().endpoint,{localOwner:account.id,localEpoch:localVersion},root.localStorage);
    }catch(_){}
    const scope=JSON.stringify([owner,cloudVersion,remote.role,remote.expiresAt||'',grants(remote),
      localVersion,account?.role||'',account?.expiresAt||'',grants(account),...(retirement&&retirement!=='initial'?[retirement]:[])]);
    return {owner,scope,cloudVersion,localVersion,verifiedAt:state.lastVerifiedAt||0,runtime:JSON.stringify([scope,state.authGeneration]),
      offlineVerified:state.offlineVerified===true,grantSeal:state.grantSeal};
  }
  const scope=state=>moduleIdentity(state)?.runtime||'';
  const can=permission=>{
    const state=session(),active=local(),access=root.WFAccountAccess;
    if(!active||!access?.can?.(permission))return false;
    if(!state.authenticated){
      if(state.mode==='remote'&&state.offlineVerified)return !!state.currentAccount&&active.currentAccount?.id===state.userId&&
        (offlineRoute(permission)||['customers.view','invoices.view','payments.view'].includes(permission))&&
        root.WFAccountPolicy?.can(state.currentAccount,permission)===true;
      const saved=ownerGrant?.active();
      return !!saved&&!!active.configured&&active.currentAccount?.role==='owner'&&
        (offlineRoute(permission)||['customers.view','invoices.view','payments.view'].includes(permission))&&
        root.WFAccountPolicy?.can(saved.currentAccount,permission)===true;
    }
    // A remembered cloud-owner connection belongs to the verified local owner.
    // A local staff login must never inherit that connection's privileges.
    if(state.mode==='local'&&active.configured&&active.currentAccount?.role!=='owner')return false;
    if(state.mode==='remote'&&active.currentAccount?.id!==state.currentAccount?.id)return false;
    return !!root.WFAccountPolicy?.can(state.currentAccount,permission);
  };
  const failure=()=>Object.assign(Error('AUTH_REQUIRED'),{code:'AUTH_REQUIRED',status:401});
  const deviceStore=root.WFModuleStore?.create();
  if(deviceStore && root.WFOfflineOwnerGrant && cloud)ownerGrant=root.WFOfflineOwnerGrant.create({store:deviceStore,cloud,local,
    config:()=>({enabled:cloud.isConfigured?.()===true,endpoint:cloud.getConfig?.().endpoint,pin:root.WOW_CLOUD_CONFIG?.offlineGrantPin,
      origin:root.location?.origin,permissionKeys:root.WFAccountPolicy?.permissionKeys||[]}),liveIdentity:state=>state.authenticated?moduleIdentity(state):null,notify:schedule});
  const revalidating=()=>root.WFAccountAccess?.isRevalidating?.()===true;
  const transport=root.WFModuleTransport?.create({store:deviceStore,identity:moduleIdentity,can,revalidating,remote:(action,payload,assertAuthorized)=>cloud.request(action,payload,{authenticated:true,assertAuthorized}),
    verifySession:()=>cloud.refresh(),onBindingRevoked:()=>{cloud?.recheckSavedAccess?.();ownerGrant?.recheck();schedule();}});
  transport?.start();
  let lastScope=scope(moduleSession()),queued=false,callIdentity='',callUi=null,callHistory=null;
  function releaseCalls(){
    callUi?.dispose();callUi=null;callHistory?.dispose();callHistory=null;callIdentity='';
  }
  function syncCalls(){
    const currentScope=session().authenticated&&scope(session());
    if(callUi&&currentScope&&currentScope===callIdentity&&revalidating())return callUi;
    const identity=currentScope&&can('chat.edit')&&currentScope;
    if(identity===callIdentity&&callUi)return callUi;
    releaseCalls();
    if(!identity||!root.WFChatCallUI||!doc.body)return null;
    const assertAuthorized=()=>{if(identity!==scope(session())||!session().authenticated||!can('chat.edit'))throw Object.assign(failure(),{local:true});};
    // Android permission and output pickers can focus the app again mid-request.
    // Wait for that same account's verification, then check the current permissions.
    function afterResume(check=assertAuthorized){
      if(identity===scope(session())&&session().authenticated&&revalidating()){
        const wait=root.WFAccountAccess?.whenRevalidated;
        if(!wait)throw Object.assign(Error('SESSION_CHECKING'),{code:'SESSION_CHECKING',local:true});
        return wait().then(()=>afterResume(check));
      }
      check();
    }
    const scopedRequest=async(action,payload,check=assertAuthorized)=>{
      await afterResume(check);
      const result=await cloud.request(action,payload,{authenticated:true,assertAuthorized:()=>afterResume(check)});
      await afterResume(check);return result;
    };
    const api={getSession:session,can,request:async(action,payload,mode)=>{
      if(!action.startsWith('chat.call.'))throw failure();
      if(action==='chat.call.history'){
        assertAuthorized();if(!can('chat.view'))throw failure();
        if(transport){
          if(!callHistory)callHistory=transport.view('chat.view',()=>identity===callIdentity&&session().authenticated&&can('chat.edit'));
          return callHistory.request(action,payload,mode);
        }
      }
      return scopedRequest(action,payload);
    },getCallPhotos:async(roomId,participantIds,isCurrent)=>{
      const check=()=>{
        if(!isCurrent())throw Object.assign(Error('CALL_CANCELLED'),{code:'CALL_CANCELLED',local:true});
        assertAuthorized();
        if(!can('chat.view'))throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED',local:true});
      };
      const {members}=await scopedRequest('chat.members',{roomId},check);
      const people=(members||[]).filter(p=>p.state==='active'&&p.avatar&&participantIds.includes(p.id));
      const photos=await Promise.allSettled(people.map(async p=>{
        const handle=await scopedRequest('chat.asset',{purpose:'profile',targetId:p.id},check);
        return [p.id,root.WFFileCore.authorizedUrl(handle.url)];
      }));
      check();return new Map(photos.filter(result=>result.status==='fulfilled').map(result=>result.value));
    },realtimeCredentials:async()=>{
      await afterResume();const result=await cloud.realtimeCredentials();await afterResume();
      if(result.userId!==session().userId)throw failure();
      return result;
    }};
    callUi=root.WFChatCallUI.mount({container:doc.body,api,lang:locale});callIdentity=identity;return callUi;
  }
  const group=doc.createElement('div');group.className='wf-module-nav';
  doc.getElementById('wf-nav-main')?.append(group);

  const standaloneChat=entry=>root.WFMarkChatApp===true&&entry?.id==='chat';
  let cachedPage=false;
  function resumeChat(){
    const entry=entries.get('chat');
    if(!standaloneChat(entry)||current()!=='chat'||cachedPage||revalidating()||entry.loading)return;
    if(!entry.instance||entry.chatView?.parentNode!==entry.surface.body)schedule();
  }
  function release(entry){
    const identity=scope(moduleSession());
    if(entry.id==='chat'){
      if(!identity||!can(entry.definition.permission)||entry.mountedScope&&entry.mountedScope!==identity)entry.savedView=null;
      else if(entry.instance?.captureViewState){
        try{const value=entry.instance.captureViewState();entry.savedView=value?{identity,value}:null;}catch(_){entry.savedView=null;}
      }else if(entry.savedView?.identity!==identity)entry.savedView=null;
    }
    entry.generation++;entry.loading=false;
    try{typeof entry.instance==='function'?entry.instance():entry.instance?.dispose?.();}catch(_){}
    entry.status?.dispose();entry.transport?.dispose();entry.status=null;entry.transport=null;
    entry.instance=null;entry.mountedScope='';entry.chatView=null;entry.chatScroll=null;entry.surface.body.replaceChildren();
  }
  function localOwner(){
    const active=local(),account=active?.currentAccount;
    return active?.configured===true&&account?.role==='owner'&&account.status==='active'&&
      (!account.expiresAt||Date.parse(account.expiresAt)>Date.now());
  }
  const linkedLocalOwner=state=>state.mode==='local'&&state.linkedOwner===true&&localOwner();
  function connectionNotice(entry,state){
    if(state.connection==='checking'||entry.reconnecting&&linkedLocalOwner(state))return 'checking';
    if(linkedLocalOwner(state)&&['offline','error'].includes(state.connection))return 'temporary';
    return root.navigator?.onLine===false||state.connection==='offline'?'offline':'connect';
  }
  async function retryConnection(entry){
    const state=session();
    if(entry.reconnecting||current()!==entry.id||!linkedLocalOwner(state)||!['offline','error'].includes(state.connection))return;
    entry.reconnecting=true;notice(entry,'checking');
    try{await cloud.refresh();}catch(_){/* The cloud client retains the actual connection/authentication state. */}
    finally{entry.reconnecting=false;schedule();}
  }
  function notice(entry,type){
    const body=entry.surface.body;body.replaceChildren();
    const box=doc.createElement('section');box.className='wf-module-notice';box.setAttribute('role',type==='error'?'alert':'status');
    if(type==='checking')box.setAttribute('aria-busy','true');
    const published=!!root.WOW_CLOUD_CONFIG?.productionOrigin&&root.location?.origin===root.WOW_CLOUD_CONFIG.productionOrigin;
    let signInUrl;
    if(published&&type==='connect'&&cloud?.isConfigured?.()){
      try{
        const url=new URL(cloud.entryUrl());
        if(url.origin===root.location.origin&&url.searchParams.get('wf-cloud')==='employee'&&url.searchParams.get('workspace')){
          url.hash=entry.id;signInUrl=url.href;
        }
      }catch(_){}
    }
    const message=published&&type==='connect'?'companyNotice':published&&type==='offline'?'unavailable':type;
    const text=doc.createElement('p');text.textContent=label(words[message]);box.append(text);
    const allowedSetup=!published&&['connect','offline'].includes(type)&&root.WFAccountAccess?.can?.('settings.view');
    if(type==='error'||type==='temporary'||signInUrl||allowedSetup){
      const caption=signInUrl?'companySignIn':type==='error'||type==='temporary'?'retry':cloud?.isConfigured?.()===true&&localOwner()?'ownerSignIn':'setup';
      const button=doc.createElement('button');button.type='button';button.className='btn';button.textContent=label(words[caption]);
      button.addEventListener('click',()=>signInUrl?root.location.assign(signInUrl):type==='temporary'?retryConnection(entry):type==='error'?activate(entry,true):root.WFCloudSettings?.open?.());box.append(button);
    }
    body.append(box);
  }
  async function activate(entry,force=false){
    if(current()!==entry.id)return;
    if(standaloneChat(entry)&&(cachedPage||revalidating()))return;
    const state=moduleSession(),identity=scope(state);
    if(!identity){release(entry);notice(entry,connectionNotice(entry,state));return;}
    if(state.offlineVerified&&!offlineRoute(entry.definition.permission)){
      const permission=entry.definition.permission;
      const permitted=root.WFAccountAccess?.can?.(permission)&&root.WFAccountPolicy?.can(state.currentAccount,permission);
      const live=state.mode==='local'?connectionNotice(entry,session()):'unavailable';
      release(entry);notice(entry,permitted?live:'denied');return;
    }
    if(!can(entry.definition.permission)){release(entry);notice(entry,'denied');return;}
    if(!force&&(entry.loading||entry.mountedScope===identity)){
      // Reattach the original panel, including the composer and reading position.
      // Never cross the account, permission, or session generation boundary above.
      if(standaloneChat(entry)&&entry.mountedScope===identity&&entry.chatView&&
         entry.chatView.parentNode!==entry.surface.body&&!doc.hidden&&
         doc.documentElement.dataset.wfAccountState==='ready'&&root.WFAccountAccess?.canRoute?.('chat')===true){
        entry.surface.body.replaceChildren(entry.chatView);
        for(const [pane,top] of entry.chatScroll||[])pane.scrollTop=top;
        entry.chatScroll=null;
      }
      return;
    }
    release(entry);const generation=entry.generation;entry.loading=true;
    const sameSession=()=>identity===scope(moduleSession())&&generation===entry.generation;
    const checkingSession=()=>sameSession()&&revalidating();
    const active=()=>sameSession()&&can(entry.definition.permission);
    entry.transport=transport?.view(entry.definition.permission,active);
    const scoped=entry.transport;
    const chatAssistantActions=new Set(['assistant.status','assistant.inspect','assistant.generate',
      'assistant.botStatus','assistant.botReply','assistant.botTranscribe','assistant.botVariant']);
    const request=async(action,payload={},options={})=>{
      if(checkingSession())throw Object.assign(Error('SESSION_CHECKING'),{code:'SESSION_CHECKING',local:true});
      if(!active())throw failure();
      let result;
      const invoiceList=entry.id==='chat'&&action==='finance.list'&&payload.tab==='invoices';
      const chatReport=invoiceList||entry.id==='chat'&&action==='finance.list'&&payload.tab==='reports';
      const automation=action==='chat.automation.get'||action==='chat.automation.set';
      const proforma=/^chat\.proforma\.(list|detail|set|photo|settings|configure)$/.test(action);
      if(entry.id==='chat'&&(chatAssistantActions.has(action)||chatReport||automation||proforma)){
        // The feature has a separate grant. Its denial must not revoke Chat's offline binding.
        const assertAuthorized=()=>{
          if(options.signal?.aborted)throw Object.assign(Error('REQUEST_CANCELLED'),{code:'REQUEST_CANCELLED',local:true});
          if(invoiceList&&(!can('payments.view')||!can('invoices.view')))throw Object.assign(failure(),{local:true});
          if(automation&&(session().currentAccount?.role||session().role)!=='owner')throw Object.assign(failure(),{local:true});
          if(proforma){
            const role=session().currentAccount?.role||session().role;
            if(role!=='owner'&&(!role||role==='customer'||!can('manufacturing.view')&&!can('invoices.view')||
              action==='chat.proforma.set'&&!can('manufacturing.edit')||action==='chat.proforma.settings'||action==='chat.proforma.configure'))throw Object.assign(failure(),{local:true});
          }
          if(!active()||!session().authenticated||!can(automation||proforma?'chat.view':chatReport?'finance.view':'assistant.view')||checkingSession())throw Object.assign(failure(),{local:true});
        };
        assertAuthorized();
        if(action==='assistant.botReply'||action==='assistant.botVariant'){
          // An already-sent personal answer may return during the same session's foreground check.
          // Hold delivery until verified. Scope changes and revoked permissions still fail closed.
          const authorizeReply=async()=>{
            if(checkingSession()&&!options.signal?.aborted){
              const wait=root.WFAccountAccess?.whenRevalidated;
              if(wait)await wait();
            }
            assertAuthorized();
          };
          result=await cloud.request(action,payload,{authenticated:true,assertAuthorized:authorizeReply,signal:options.signal});
          await authorizeReply();
        }else{
          result=await cloud.request(action,payload,{authenticated:true,assertAuthorized,signal:options.signal});
          assertAuthorized();
        }
      }else result=scoped?await scoped.request(action,payload,options):await cloud.request(action,payload,{authenticated:true});
      if(checkingSession())throw Object.assign(Error('SESSION_CHECKING'),{code:'SESSION_CHECKING',local:true});
      if(!active())throw failure();
      return result;
    };
    const realtimeCredentials=async()=>{
      if(entry.id!=='chat'||!active()||!session().authenticated||!can('chat.edit'))throw failure();
      const value=await cloud.realtimeCredentials();
      if(!active()||value.userId!==session().userId)throw failure();
      return value;
    };
    const api=Object.freeze({...scoped,request,realtimeCredentials,can,getSession:moduleSession,isRevalidating:checkingSession,getCacheIdentity:()=>active()&&(!scoped||scoped.cacheAuthorized())?identity:null,mountSavedCopies:host=>entry.status?.openIn(host),open,callUi:entry.id==='chat'?syncCalls():null,notify:(message,type)=>ops.notify(message,type)});
    if(scoped)entry.status=root.WFModuleStatus?.mount(entry.surface.statusbar,api,locale);
    try{
      const initialState=entry.savedView?.identity===identity?entry.savedView.value:null;entry.savedView=null;
      const instance=await entry.definition.mount({container:entry.surface.body,api,lang:locale(),locale,params:entry.params,initialState,route:entry.id,
        request,can,onNavigate:open});
      if(generation!==entry.generation||identity!==scope(moduleSession())||!can(entry.definition.permission)){
        try{typeof instance==='function'?instance():instance?.dispose?.();}catch(_){}
        // A foreground check may close the permission gate between mount and this
        // continuation. Do not strand this generation with loading=true forever.
        if(generation===entry.generation){
          release(entry);
          if(revalidating())notice(entry,'checking');else schedule();
        }
        return;
      }
      entry.instance=instance;entry.mountedScope=identity;entry.loading=false;
      if(standaloneChat(entry))entry.chatView=entry.surface.body.querySelector('.wf-chat');
    }catch(_){if(generation===entry.generation){release(entry);const latest=moduleSession();notice(entry,scope(latest)?'error':connectionNotice(entry,latest));}}
  }
  function availableInNavigation(entry){
    const active=local();
    return !!root.WFAccountAccess?.can?.(entry.definition.permission)&&
      (session().mode!=='local'||!active?.configured||active.currentAccount?.role==='owner');
  }
  function sync(){
    ownerGrant?.update().catch(()=>{});transport?.update();
    const nowScope=scope(moduleSession());
    // A pending resume check temporarily closes guards. Keep this account’s existing drafts mounted until its result.
    if(nowScope&&nowScope===lastScope&&root.WFAccountAccess?.isRevalidating?.())return;
    syncCalls()?.updateLanguage();
    if(nowScope!==lastScope){lastScope=nowScope;for(const entry of entries.values())release(entry);}
    for(const entry of entries.values()){
      const allowed=availableInNavigation(entry);
      const unavailable=String(!allowed);
      if(entry.button.dataset.wfNavUnavailable!==unavailable)entry.button.dataset.wfNavUnavailable=unavailable;
      if(!allowed||entry.button.dataset.wfDirectoryManaged!=='true')entry.button.hidden=!allowed;
      entry.button.classList.toggle('active',current()===entry.id);
      entry.caption.textContent=label(entry.definition.title);
      if(!can(entry.definition.permission)&&(entry.instance||entry.loading))release(entry);
      if(current()===entry.id)activate(entry);else if((entry.instance||entry.loading)&&(!dirty(entry)||suspendable(entry)))release(entry);
    }
  }
  function schedule(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;sync();});}
  function register(definition){
    if(!definition||!/^[a-z][a-z0-9-]{1,50}$/.test(definition.id)||typeof definition.mount!=='function'||
       root.WFAccountPolicy?.permissionForRoute(definition.id)!==definition.permission)throw Error('INVALID_MODULE_DEFINITION');
    if(entries.has(definition.id))throw Error('DUPLICATE_MODULE');
    const entry={id:definition.id,definition,instance:null,mountedScope:'',loading:false,generation:0,params:{}};
    entry.surface=ops.register({...definition,onEnter:()=>activate(entry),onLanguage:()=>{
      entry.caption.textContent=label(definition.title);entry.instance?.updateLanguage?.(locale());entry.status?.updateLanguage();
      if(current()===entry.id&&!entry.instance&&!entry.loading)activate(entry,true);
    }});
    entry.surface.page.classList.add('wf-module-page');
    const statusbar=doc.createElement('div');statusbar.className='wf-module-statusbar';
    if(typeof entry.surface.page.insertBefore==='function')entry.surface.page.insertBefore(statusbar,entry.surface.body);
    else entry.surface.page.append(statusbar); // Synthetic DOM test fixtures lack insertBefore.
    entry.surface.statusbar=statusbar;
    const button=doc.createElement('button');button.type='button';button.className='nav-item';button.dataset.wfPermission=definition.permission;
    button.setAttribute('data-wf-module-route',entry.id);button.dataset.wfNavUnavailable='true';
    const icon=doc.createElement('span');icon.className='nav-icon';icon.setAttribute('aria-hidden','true');icon.innerHTML=ops.icon(definition.icon||'package');
    const caption=doc.createElement('span');caption.textContent=label(definition.title);button.append(icon,caption);
    button.addEventListener('click',()=>{if(availableInNavigation(entry))open(entry.id);});group.append(button);entry.button=button;entry.caption=caption;
    entries.set(entry.id,entry);root.WFAccountAccess?.syncControls?.();schedule();return entry.surface;
  }
  function open(id,params={}){
    const entry=entries.get(id);
    if(!entry)return root.showPage?.(id);
    if(!root.WFAccountAccess?.can?.(entry.definition.permission))return false;
    if((entry.instance||entry.loading)&&!mayLeave(entry))return false;
    entry.params=params&&typeof params==='object'?{...params}:{};
    if(entry.instance||entry.loading)release(entry);
    root.showPage(id);schedule();
  }
  function dirty(entry){try{return !!entry?.instance?.hasUnsavedChanges?.();}catch(_){return true;}}
  function suspendable(entry){try{return entry?.instance?.canSuspend?.()===true;}catch(_){return false;}}
  function mayLeave(entry){
    if(!dirty(entry)||suspendable(entry))return true;
    return !!root.confirm?.(label({ar:'لديك تغييرات غير محفوظة. هل تريد مغادرة القسم؟',en:'You have unsaved changes. Leave this section?',tr:'Kaydedilmemiş değişiklikleriniz var. Bölümden çıkılsın mı?',fr:'Des modifications ne sont pas enregistrées. Quitter cette section ?',ru:'Есть несохранённые изменения. Покинуть раздел?'}));
  }
  const originalShow=root.showPage;
  root.showPage=function(id){
    const previous=entries.get(current());
    if(id!==current()&&!mayLeave(previous))return false;
    const result=originalShow.apply(this,arguments);schedule();return result;
  };
  cloud?.subscribe?.(schedule);
  root.addEventListener('wf-cloud-local-owner-retired',event=>{ownerGrant?.retire(event.detail);schedule();});
  root.addEventListener('wf-account-access-change',schedule);
  root.addEventListener('wf-cloud-session-change',schedule);
  root.addEventListener('hashchange',schedule);
  root.addEventListener('pagehide',event=>{
    if(event.persisted&&callUi?.hasActiveCall?.())return;
    const chat=entries.get('chat');
    cachedPage=!!(event.persisted&&standaloneChat(chat)&&current()==='chat'&&chat.chatView);
    // Keep the panel in memory while cached, but never show private content in
    // a restored document until the account has been checked again.
    if(cachedPage&&chat.chatView.parentNode===chat.surface.body){
      chat.chatScroll=Array.from(chat.chatView.querySelectorAll('.wf-chat-rooms,.wf-chat-feed'),pane=>[pane,pane.scrollTop]);
      notice(chat,'checking');
    }
    for(const entry of entries.values())if(!cachedPage||entry!==chat)release(entry);
    if(!cachedPage)releaseCalls();
  });
  root.addEventListener('pageshow',()=>{cachedPage=false;schedule();});root.addEventListener('online',schedule);root.addEventListener('offline',schedule);doc.addEventListener?.('visibilitychange',schedule);
  root.addEventListener('beforeunload',event=>{if(callUi?.hasActiveCall()||[...entries.values()].some(dirty)){event.preventDefault();event.returnValue='';}});
  function guard(){root.WFAppUpdates?.registerGuard?.('mark-robot-modules',()=>!!callUi?.hasActiveCall()||[...entries.values()].some(dirty));}
  guard();root.addEventListener('load',guard,{once:true});
  // Reuse the authenticated gallery cache and grants. A plan can read staff
  // orders only while the workshop is open in the original workspace.
  async function factoryOrders(){
    const identity=moduleIdentity()?.runtime;
    const active=()=>!!identity&&moduleIdentity()?.runtime===identity&&current()==='manufacturing'&&
      root.WFAccountAccess?.can?.('manufacturing.view')===true&&can('orders.view');
    if(!transport||!active())throw failure();
    const source=transport.view('orders.view',active),items=[];
    let offset=0,cached=false;
    try{
      for(;;){
        if(!active())throw failure();
        const page=await source.request('gallery.orders',{scope:'staff',limit:100,offset});
        if(!active()||!Array.isArray(page?.items)||page.hasMore&&!page.items.length)throw failure();
        cached ||= !!(page._sync?.source==='device'||page._sync?.stale||page.cached||page.fromCache||page.offline);
        for(const row of page.items){
          if(row?.status!=='manufacturing')continue;
          const {id,number,customer,status,version,note,deliveryDate,loadDate,dueDate,priority}=row;
          items.push({id,number,customer,status,version,note,deliveryDate,loadDate,dueDate,priority,
            items:Array.isArray(row.items)?row.items.map(({productId,name,quantity,color,dimensions,type,variant,dimPieces})=>
              ({productId,name,quantity,color,dimensions,type,variant,dimPieces})):[]});
        }
        offset+=page.items.length;
        if(!page.hasMore)return {items,cached};
        if(offset>=10000)throw failure();
      }
    }finally{source.dispose()}
  }
  root.WFModules=Object.freeze({register,open,resumeChat,factoryOrders,refresh:()=>{const entry=entries.get(current());if(entry&&mayLeave(entry))activate(entry,true);},
    canAutoUpdateChatInbox:()=>current()==='chat'&&!revalidating()&&!callUi?.hasActiveCall?.()&&entries.get('chat')?.instance?.canAutoUpdateInbox?.()===true,
    getSession:session,canResumeSavedOwner:()=>ownerGrant?.canResumeAfterReload()===true,can,locale});
})(typeof window==='object'?window:globalThis);
