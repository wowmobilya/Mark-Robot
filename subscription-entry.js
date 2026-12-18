/* Public intake only. Granting access and activating the owner are separate flows. */
(function(root){
  'use strict';
  const copy={
    ar:{
      access:'اشتراك أو انضمام',title:'الوصول إلى الشركة',scan:'رمز أو رابط',subscribe:'اشتراك شركة',join:'انضمام عميل',
      owner:'لمالك الشركة',
      companyName:'اسم الشركة',name:'اسمك الكامل',contact:'البريد الإلكتروني أو الهاتف',
      submit:'إرسال طلب الاشتراك',busy:'جارٍ الإرسال…',
      activate:'فتح دعوة المالك',invalid:'تحقّق من الأسماء وبيانات التواصل.',badContact:'أدخل بريدًا صالحًا أو رقم هاتف من 7 إلى 15 رقمًا.',
      offline:'أنت غير متصل. حاول عند عودة الإنترنت.',limited:'طلبات كثيرة. انتظر قليلًا ثم حاول مجددًا.',unknown:'تعذّر تأكيد الإرسال. أعد المحاولة بالبيانات نفسها.'
    },
    en:{
      access:'Subscribe or join',title:'Company access',scan:'QR or link',subscribe:'Subscribe',join:'Customer',
      owner:'For company owners',
      companyName:'Company name',name:'Full name',contact:'Email or phone',
      submit:'Request a subscription',busy:'Sending…',
      activate:'Open owner invitation',invalid:'Check the names and contact details.',badContact:'Enter a valid email or a phone number with 7–15 digits.',
      offline:'You’re offline. Try again when connected.',limited:'Too many requests. Please try again later.',unknown:'Delivery could not be confirmed. Retry with the same details.'
    },
    tr:{
      access:'Abonelik veya katılım',title:'Şirket erişimi',scan:'QR veya bağlantı',subscribe:'Abonelik',join:'Müşteri',
      owner:'Şirket sahipleri için',
      companyName:'Şirket adı',name:'Ad ve soyad',contact:'E-posta veya telefon',
      submit:'Abonelik isteği gönder',busy:'Gönderiliyor…',
      activate:'Sahip davetini aç',invalid:'Adları ve iletişim bilgilerini kontrol edin.',badContact:'Geçerli bir e-posta veya 7–15 haneli telefon numarası girin.',
      offline:'Çevrimdışısınız. Bağlanınca tekrar deneyin.',limited:'Çok fazla istek. Daha sonra tekrar deneyin.',unknown:'Teslimat doğrulanamadı. Aynı bilgilerle tekrar deneyin.'
    },
    fr:{
      access:'Abonnement ou accès',title:'Accès à la société',scan:'QR ou lien',subscribe:'Abonnement',join:'Accès client',
      owner:'Pour le propriétaire',
      companyName:'Société',name:'Nom complet',contact:'E-mail ou téléphone',
      submit:'Demander un abonnement',busy:'Envoi…',
      activate:'Ouvrir l’invitation du propriétaire',invalid:'Vérifiez les noms et les coordonnées.',badContact:'Indiquez un e-mail valide ou un numéro de téléphone de 7 à 15 chiffres.',
      offline:'Hors connexion. Réessayez une fois en ligne.',limited:'Trop de demandes. Réessayez plus tard.',unknown:'Envoi non confirmé. Réessayez avec les mêmes informations.'
    },
    ru:{
      access:'Подписка или вход',title:'Доступ к компании',scan:'QR или ссылка',subscribe:'Подписка',join:'Клиент',
      owner:'Для владельца',
      companyName:'Компания',name:'Ваше имя',contact:'Эл. почта или телефон',
      submit:'Запросить подписку',busy:'Отправка…',
      activate:'Открыть приглашение владельца',invalid:'Проверьте имена и контактные данные.',badContact:'Введите верный адрес почты или телефон из 7–15 цифр.',
      offline:'Нет сети. Повторите после подключения.',limited:'Слишком много заявок. Повторите позже.',unknown:'Не удалось подтвердить отправку. Повторите с теми же данными.'
    }
  };
  const replies={
    ar:{
      start:'أرسل طلب الشركة ثم تابع الرد من شاشة الدخول على هذا الجهاز.',pending:'طلب الشركة قيد المراجعة',
      wait:'سيظهر رد إدارة مارك هنا تلقائيًا. إذا وصلتك دعوة خاصة، افتحها من «رمز أو رابط».',
      approved:'وافقت إدارة مارك على اشتراكك',create:'اختيار اسم المستخدم وكلمة المرور',until:'أكمل إعداد حساب المالك قبل',
      rejected:'لم توافق الإدارة على الطلب',retry:'راجع معلومات الشركة مع الإدارة قبل تقديم طلب جديد.',
      expired:'انتهت صلاحية الإعداد',invitation:'تم قبول الطلب بدعوة خاصة',manual:'اطلب دعوة صالحة من الإدارة ثم امسح رمزها أو الصق الرابط هنا.',
      submitted:'بانتظار تفعيل حساب المالك',review:'وصلت بيانات حسابك. بعد موافقة الإدارة سجّل الدخول بالكلمة التي اخترتها.',
      active:'تم تفعيل حساب المالك',login:'تسجيل الدخول إلى شركتي',ready:'استخدم الاسم وكلمة المرور اللذين اخترتهما.',
      check:'تحديث الحالة',clear:'إزالة المتابعة من هذا الجهاز',confirm:'تأكيد الإزالة من الجهاز فقط',cancel:'رجوع',later:'تعذّر تحديث الرد. سنحاول تلقائيًا عند الاتصال.',
      storage:'تعذّر حفظ المتابعة. اسمح بتخزين بيانات التطبيق ثم حاول مجددًا.',failed:'تعذّر فتح الإعداد. ارجع لشاشة الدخول الأصلية أو استخدم دعوة المالك.'
    },
    en:{
      start:'Apply here and follow the reply on this device’s sign-in screen.',pending:'Company request under review',
      wait:'Mark Admin’s reply will appear here automatically. If you have a private invitation, use QR or link.',
      approved:'Subscription approved',create:'Choose username and password',until:'Complete owner setup before',
      rejected:'Request declined',retry:'Check your company details with the administrator before applying again.',
      expired:'Setup has expired',invitation:'Approved by private invitation',manual:'Ask for a valid owner invitation, then scan its QR code or paste the link here.',
      submitted:'Awaiting owner activation',review:'Account details received. Sign in with your password after approval.',
      active:'Owner account activated',login:'Sign in to my company',ready:'Use the username and password you chose.',
      check:'Refresh status',clear:'Remove tracking from this device',confirm:'Confirm removal on this device only',cancel:'Back',later:'Could not refresh. We’ll retry when connected.',
      storage:'Enable app storage to track your request, then try again.',failed:'Cannot open setup. Return to the main sign-in screen or use the owner invitation.'
    },
    tr:{
      start:'Başvurunuzu gönderin ve yanıtı bu cihazın giriş ekranından takip edin.',pending:'Şirket başvurusu inceleniyor',
      wait:'Yanıt otomatik olarak burada görünür. Özel davetiniz varsa QR veya bağlantıyı kullanın.',
      approved:'Aboneliğiniz onaylandı',create:'Kullanıcı adı ve şifre belirle',until:'Sahip hesabı için son kurulum zamanı',
      rejected:'Başvuru reddedildi',retry:'Tekrar başvurmadan önce bilgileri yöneticiyle kontrol edin.',
      expired:'Kurulum süresi doldu',invitation:'Özel davet ile onaylandı',manual:'Geçerli bir davet isteyin ve kodu tarayın veya bağlantıyı yapıştırın.',
      submitted:'Sahip hesabı onay bekliyor',review:'Hesap bilgileri alındı. Onaydan sonra şifrenizle giriş yapın.',
      active:'Sahip hesabı etkinleştirildi',login:'Şirketime giriş yap',ready:'Belirlediğiniz kullanıcı adını ve şifreyi kullanın.',
      check:'Durumu yenile',clear:'Takibi cihazdan kaldır',confirm:'Yalnızca bu cihazdan kaldır',cancel:'Geri',later:'Durum alınamadı. Bağlantı sağlandığında tekrar denenecek.',
      storage:'Uygulama depolamasına izin verin ve tekrar deneyin.',failed:'Kurulum açılamadı. Ana giriş ekranına dönün veya daveti kullanın.'
    },
    fr:{
      start:'Envoyez votre demande puis suivez la réponse sur l’écran de connexion de cet appareil.',pending:'Demande en cours d’examen',
      wait:'La réponse apparaîtra ici automatiquement. Pour une invitation privée, utilisez le code QR ou le lien.',
      approved:'Abonnement approuvé',create:'Choisir un identifiant et un mot de passe',until:'Terminez la création du compte avant le',
      rejected:'Demande refusée',retry:'Vérifiez les informations de la société avant de refaire une demande.',
      expired:'Invitation expirée',invitation:'Demande approuvée sur invitation',manual:'Demandez une invitation valide et scannez son code QR ou collez son lien.',
      submitted:'Compte en attente de validation',review:'Vos informations ont été reçues. Connectez-vous après validation.',
      active:'Compte propriétaire activé',login:'Accéder à ma société',ready:'Utilisez vos identifiants de connexion.',
      check:'Actualiser',clear:'Retirer le suivi de cet appareil',confirm:'Confirmer le retrait local',cancel:'Retour',later:'Actualisation impossible. Nouvel essai à la reconnexion.',
      storage:'Autorisez le stockage de l’application et réessayez.',failed:'Ouverture impossible. Revenez à la connexion principale ou utilisez l’invitation.'
    },
    ru:{
      start:'Отправьте заявку и следите за ответом на экране входа этого устройства.',pending:'Заявка на рассмотрении',
      wait:'Ответ появится здесь автоматически. Если есть личное приглашение, используйте QR-код или ссылку.',
      approved:'Подписка одобрена',create:'Задать имя пользователя и пароль',until:'Завершите настройку до',
      rejected:'Заявка отклонена',retry:'Перед новой заявкой проверьте сведения о компании с администратором.',
      expired:'Срок приглашения истёк',invitation:'Одобрено по личному приглашению',manual:'Запросите приглашение и отсканируйте код или вставьте ссылку.',
      submitted:'Ожидается активация владельца',review:'Данные получены. После подтверждения войдите с выбранным паролем.',
      active:'Аккаунт владельца активирован',login:'Войти в компанию',ready:'Используйте выбранные имя и пароль.',
      check:'Обновить статус',clear:'Удалить отслеживание с устройства',confirm:'Подтвердить удаление с устройства',cancel:'Назад',later:'Нет связи. Повторим при подключении.',
      storage:'Разрешите хранение данных приложения и повторите попытку.',failed:'Не удалось открыть настройку. Вернитесь на экран входа или используйте приглашение.'
    }
  };
  if(globalThis.WOWChatBrand?.standalone)for(const row of Object.values(replies))globalThis.WOWChatBrand.localize(row);
  function node(tag,cls){
    const el=root.document.createElement(tag);
    if(cls)el.className=cls;
    return el;
  }
  function normalizeContact(value){
    if(value.includes('@'))return value;
    return value.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15));
  }
  function mount({client,app,locale}){
    if(!client?.request||!['mark','accounting','showroom','chat','management'].includes(app))return null;
    const touchChat=()=>app==='chat'&&(root.WFTouchKeyboard?.isTouchDevice?.()||
      root.navigator?.maxTouchPoints>0||root.matchMedia?.('(any-pointer: coarse)')?.matches===true);
    const words=()=>copy[locale()]||copy.en;
    const trigger=node('button'),surface=node('section','wf-subscription-entry');
    trigger.type='button';trigger.id='wfSubscriptionTab';surface.id='wfSubscriptionEntry';
    trigger.setAttribute('aria-controls',surface.id);surface.setAttribute('aria-labelledby',trigger.id);
    const header=node('div','wf-subscription-summary'),title=node('strong'),description=node('p');
    const icon=node('span');
    icon.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v4M2 21h10M7 7h1m3 0h1m-5 4h1m3 0h1m-5 4h2m5-1 4-2 4 2v3c0 2-2 4-4 5-2-1-4-3-4-5z"/></svg>';
    header.append(icon,title,description);header.tabIndex=-1;header.setAttribute('role','status');
    const form=node('form'),send=node('button'),status=node('p'),activate=node('button');
    const fields=[];
    for(const [key,max,auto] of [['companyName',100,'section-subscription organization'],['name',80,'section-subscription name'],['contact',160,'off']]){
      const label=node('label'),caption=node('span'),input=node('input','fi');
      label.append(caption,input);form.append(label);fields.push({key,caption,input});
      input.name=key;input.autocomplete=auto;input.dir=key==='contact'?'ltr':'auto';
      input.required=true;input.maxLength=max;input.enterKeyHint=key==='contact'?'go':'next';
      input.setAttribute('aria-describedby','wfSubscriptionFeedback');
      if(key==='contact'){input.autocapitalize='none';input.spellcheck=false;}
      input.oninput=()=>{input.removeAttribute('aria-invalid');status.textContent='';};
      input.onkeydown=e=>{
        if(e.key==='Enter'&&!e.isComposing&&key!=='contact'){
          e.preventDefault();fields[key==='name'?2:1].input.focus();
        }
      };
    }
    status.id='wfSubscriptionFeedback';status.setAttribute('role','alert');
    send.type='submit';form.noValidate=true;form.append(status,send);
    activate.type='button';activate.hidden=true;
    // Persist only a nonce and timestamp. Derive the per-application receipt
    // from the existing IndexedDB installation credential, never from contact data.
    const key='wf.ownerRequest.v1.'+app,life=14*86400000;
    const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
    const strings=()=>replies[locale()]||replies.en;
    const notice=node('button','wf-request-notice'),noteTitle=node('strong'),noteAction=node('span');
    notice.id='wfCompanyReply';notice.hidden=true;notice.type='button';
    notice.setAttribute('aria-live','polite');notice.setAttribute('aria-atomic','true');
    notice.append(icon.cloneNode(true),noteTitle,noteAction);
    const proceed=node('button','wf-request-proceed'),refresh=node('button','wf-request-check'),clear=node('button','wf-request-clear');
    const issue=node('p','wf-request-warning');issue.setAttribute('role','status');
    for(const button of [proceed,refresh,clear])button.type='button';
    activate.className='wf-request-invite';surface.append(header,form,issue,proceed,activate,refresh,clear);
    let busy=false,attempt=null,receipt=restore(),state='pending',expiry=0,warning='',confirmClear=false;
    let timer,controller,checks=0,opening=false,showPanel,openedFor='';
    const received=()=>!!receipt&&!receipt.uncertain;
    function restore(){
      try{
        const item=JSON.parse(root.localStorage.getItem(key));
        if(item&&uuid.test(item.requestId)&&Number.isFinite(item.createdAt)&&item.createdAt<=Date.now()+60000&&
            Date.now()-item.createdAt<life)return item;
        if(item)root.localStorage.removeItem(key);
      }catch{}
      return null;
    }
    function save(item){
      root.localStorage.setItem(key,JSON.stringify(item));
      if(restore()?.requestId!==item.requestId)throw Error('storage');
      receipt=item;
    }
    async function proof(requestId){
      const credential=await root.WFInstallation?.proof();
      if(!/^[0-9a-f]{64}$/.test(credential))throw Error('storage');
      const encode=s=>new TextEncoder().encode(s);
      const mac=await root.crypto.subtle.importKey('raw',encode(credential),{name:'HMAC',hash:'SHA-256'},false,['sign']);
      const bytes=await root.crypto.subtle.sign('HMAC',mac,encode('wow/company-reply/v1/'+app+'/'+requestId));
      return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
    }
    // The management bridge does not sign the applicant in. Its notification
    // tag is independent from the capability that opens the owner invitation.
    let noticeTag='',noticeId='',nextTrack=0,registration,tapUntil=0;
    const tapHint={
      ar:'اسمح بإشعارات واو للإدارة واضغط على إشعار الردّ لفتحه. يمكنك متابعته هنا أيضًا.',
      en:'Allow WOW Management notifications and tap the alert to open the reply. You can also check here.',
      tr:'WOW Yönetim bildirimlerine izin verin. Yanıtı bildirime dokunarak veya buradan açabilirsiniz.',
      fr:'Autorisez les notifications de WOW Gestion. Ouvrez la réponse depuis la notification ou consultez-la ici.',
      ru:'Разрешите уведомления WOW Управление. Откройте ответ из уведомления или проверьте его здесь.'
    };
    async function noticeDigest(replyToken){
      const bytes=await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode('wow/notice/v1/'+replyToken));
      return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
    }
    function track(requestId,replyToken){
      const port=app==='management'&&root.WowOwnerReplyPort;
      if(!port||typeof port.postMessage!=='function')return Promise.resolve('');
      if(noticeId===requestId&&registration)return registration;
      if(noticeId===requestId&&Date.now()<nextTrack)return Promise.resolve('');
      noticeId=requestId;noticeTag='';nextTrack=Date.now()+15000;
      registration=(async()=>{
        const tag=await noticeDigest(replyToken);
        if(noticeId!==requestId)return '';
        noticeTag=tag;
        return new Promise(resolve=>{
          const finish=value=>{
            clearTimeout(timer);
            if(port.onmessage===respond)port.onmessage=null;
            resolve(value);
          };
          const respond=event=>{
            let data;try{data=JSON.parse(event.data);}catch{return;}
            if(data?.action!=='track'||data.requestId!==requestId||data.tag!==tag||noticeId!==requestId)return;
            finish(typeof data.token==='string'&&/^[A-Za-z0-9_:-]{32,2048}$/.test(data.token)?data.token:'');
          };
          const timer=setTimeout(()=>finish(''),1100);
          try{port.onmessage=respond;port.postMessage(JSON.stringify({action:'track',requestId,tag,language:locale()}));}
          catch{finish('');}
        });
      })().catch(()=>'').finally(()=>{if(noticeId===requestId)registration=null;});
      return registration;
    }
    function stopTracking(){
      const requestId=noticeId||receipt?.requestId;
      if(app==='management'&&requestId&&root.WowOwnerReplyPort){
        const clear=tag=>{try{root.WowOwnerReplyPort.postMessage(JSON.stringify({action:'clear',requestId,tag}));}catch{}};
        if(noticeTag)clear(noticeTag);
        else void proof(requestId).then(noticeDigest).then(clear).catch(()=>{});
      }
      noticeId='';noticeTag='';nextTrack=0;registration=null;tapUntil=0;
    }
    function render(){
      const w=words(),r=strings(),product=root.WFAndroidEdition?root.WFAndroidEdition.name():app==='chat'?'WOW CHAT':app==='mark'?(globalThis.WOWChatBrand?.standalone?(locale()==='ar'?'واو روبوت':'WOW Robot'):(locale()==='ar'?'مارك روبوت':'Mark Robot')):root.WFBusinessRoutes?.name(app)||app;
      const has=received(),action=state==='approved'?r.create:state==='active'?r.login:'';
      const detail=state==='approved'?r.until+' '+new Date(expiry).toLocaleString(locale(),{numberingSystem:'latn',dateStyle:'short',timeStyle:'short'}):
        state==='submitted'?r.review:state==='active'?r.ready:state==='rejected'?r.retry:state==='pending'?r.wait:r.manual;
      const set=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
      set(trigger,w.subscribe);set(title,has?r[state]:w.owner+' · '+product);
      const pendingNotice=has&&state==='pending'&&app==='management'&&root.WowOwnerReplyPort;
      set(description,pendingNotice?(tapHint[locale()]||tapHint.en):has?detail:r.start);
      notice.hidden=!receipt;notice.dataset.state=state;
      set(noteTitle,has?r[state]:w.unknown);set(noteAction,action||(!has?w.subscribe:state==='submitted'?r.review:state==='pending'?r.check:w.activate));
      for(const {key,caption} of fields)set(caption,w[key]);
      form.hidden=has;activate.hidden=!has||['active','submitted'].includes(state);activate.textContent=w.activate;
      issue.hidden=!warning;set(issue,r[warning]||w[warning]||'');
      proceed.hidden=!has||!action;set(proceed,action);
      refresh.hidden=(!has&&!confirmClear)||(!confirmClear&&['rejected','expired','invitation'].includes(state));
      clear.hidden=!receipt;set(clear,confirmClear?r.confirm:r.clear);set(refresh,confirmClear?r.cancel:r.check);
      for(const button of [clear,proceed,notice,refresh])button.disabled=busy||opening;
      send.disabled=busy;send.textContent=busy?w.busy:w.submit;
      form.setAttribute('aria-busy',String(busy));
      for(const {input} of fields)input.readOnly=busy;
    }
    function pause(){
      clearTimeout(timer);controller?.abort();controller=null;opening=false;
    }
    function forget(){
      stopTracking();
      try{if(restore()?.requestId===receipt?.requestId)root.localStorage.removeItem(key);}catch{}
      receipt=null;state='pending';warning='';confirmClear=false;checks=0;expiry=0;openedFor='';
    }
    function reset(){
      pause();forget();attempt=null;busy=false;status.textContent='';form.reset();
      for(const {input} of fields)input.removeAttribute('aria-invalid');
      render();
    }
    function visible(){
      const gate=surface.closest('#wfAccountLock');
      return gate&&!gate.hidden&&!root.document.hidden&&!gate.querySelector('.wf-activation-dialog[open]')&&
        !client.getSnapshot?.()?.authenticated;
    }
    function schedule(ms){
      clearTimeout(timer);
      if(receipt&&!busy&&visible()&&root.navigator.onLine!==false)timer=setTimeout(()=>check(false),ms);
    }
    async function check(open){
      if(!receipt||busy||!visible()||opening)return;
      if(Date.now()-receipt.createdAt>=life){reset();return;}
      if(root.navigator.onLine===false){warning='offline';render();if(open)showPanel();return;}
      if(controller&&!open)return;
      pause();
      const current=receipt,requestId=current.requestId,feedback=new AbortController();
      controller=feedback;opening=open;render();
      try{
        const replyToken=await proof(requestId);
        if(feedback.signal.aborted)return;
        const pushToken=state==='pending'?await track(requestId,replyToken):'';
        if(feedback.signal.aborted||current!==receipt)return;
        const data=await client.request('subscription.reply',{app,requestId,replyToken,...(pushToken?{pushToken}:{})},{authenticated:false,signal:feedback.signal});
        if(receipt!==current||feedback.signal.aborted||!visible())return;
        if(data?.id!==requestId||!['pending','approved','rejected','expired','invitation','submitted','active'].includes(data.state))throw Error();
        if(['approved','active'].includes(data.state)&&!uuid.test(data.workspaceId))throw Error();
        if(data.state==='approved'&&(!/^[0-9a-f]{64}$/.test(data.setupToken)||!Number.isFinite(Date.parse(data.expiresAt))))throw Error();
        if(data.state!=='pending'&&current.uncertain){
          current.uncertain=false;save(current);attempt=null;form.reset();
        }
        if(pushToken)nextTrack=Date.now()+6*3600000;
        if(state!==data.state){checks=0;confirmClear=false;root.WFNavigationMotion?.reveal?.(surface.hidden?notice:header);}
        expiry=Date.parse(data.expiresAt)||0;state=data.state;warning='';checks++;
        const direct=state==='approved'&&data.ownerAuthorized===true&&typeof data.ownerName==='string'&&!!data.ownerName.trim();
        const gate=surface.closest('#wfAccountLock');
        // Never interrupt a sign-in, a different flow or another modal. A
        // dismissed offer remains a one-tap action for this page lifetime.
        const auto=direct&&openedFor!==requestId&&!root.document.querySelector('dialog[open]')&&
          !gate.querySelector('#wfAccountLoginForm[aria-busy=true],input:focus,textarea:focus,.wf-entry-sheet[data-mode=apply]:not([hidden])')&&
          !gate.querySelector('#wfAccountLoginPassword')?.value&&
          (!surface.closest('details').open||!surface.hidden);
        if((open||auto)&&state==='approved'){
          openedFor=requestId;
          const application=direct?{applicationId:requestId,applicationApp:app,ownerName:data.ownerName}:null;
          if(!root.WFOwnerInvite?.openSetup?.(surface.closest('details'),data.workspaceId,data.setupToken,application,()=>{if(receipt===current)reset();})){
            warning='failed';showPanel();
          }
        }else if(open&&state==='active'){
          const target=new URL('./',root.location.href);
          target.searchParams.set('wf-cloud','employee');target.searchParams.set('workspace',data.workspaceId);
          reset();root.location.replace(target.href);
        }else if(open)showPanel();
      }catch(error){
        if(receipt!==current||feedback.signal.aborted)return;
        warning=error.message==='storage'?'storage':'later';checks++;
        if(open)showPanel();
      }finally{
        if(controller===feedback){
          controller=null;opening=false;render();
          if(!['expired','rejected','invitation','active'].includes(state))
            schedule(warning?Math.min(120000,7000*2**Math.min(checks,4)):state==='approved'?Math.min(60000,Math.max(5000,expiry-Date.now()+500)):checks<10?8000:checks<30?20000:60000);
        }
      }
    }
    function resume(){
      if(!receipt||busy||controller)return;
      if(!visible()||root.navigator.onLine===false){if(root.navigator.onLine===false)warning='offline';render();return;}
      if(tapUntil>Date.now()&&tryTap())return;
      schedule(60);
    }
    function suspend(){pause();if(receipt){if(root.navigator.onLine===false)warning='offline';render();}}
    function changed(){
      if(busy)return;
      const fresh=restore();
      if(fresh?.requestId!==receipt?.requestId||fresh?.uncertain!==receipt?.uncertain){
        if(fresh?.requestId!==receipt?.requestId)stopTracking();
        pause();receipt=fresh;state='pending';checks=0;warning='';confirmClear=false;render();
      }
      resume();
    }
    root.addEventListener('storage',event=>{if(!event.key||event.key===key)changed();});
    root.addEventListener('online',resume);root.addEventListener('offline',suspend);
    root.addEventListener('pagehide',suspend);root.addEventListener('pageshow',changed);
    root.document.addEventListener('visibilitychange',()=>root.document.hidden?suspend():changed());
    root.addEventListener('wf-owner-setup-closed',resume);
    function tryTap(){
      if(!receipt||!visible()||busy||opening||root.navigator.onLine===false)return false;
      tapUntil=0;
      if(root.document.querySelector('dialog[open],#wfAccountLoginForm[aria-busy=true],#wfAccountLock input:focus'))return false;
      void check(true);return true;
    }
    root.addEventListener('wf-open-owner-reply',()=>{
      if(!receipt)return;
      tapUntil=Date.now()+15000;
      tryTap();
    });
    notice.onclick=()=>{if(['approved','active'].includes(state))void check(true);else {showPanel();resume();}};
    proceed.onclick=()=>check(true);
    refresh.onclick=()=>{if(confirmClear){confirmClear=false;render();}else void check(false);};
    clear.onclick=()=>{
      if(!confirmClear){confirmClear=true;render();return;}
      reset();if(!touchChat())fields[0].input.focus();
    };
    form.onsubmit=async event=>{
      event.preventDefault();
      if(busy||received()||surface.hidden||!surface.closest('details[open]'))return;
      const w=words(),payload={app};
      for(const {key,input} of fields){
        const value=input.value.trim();
        payload[key]=key==='contact'?normalizeContact(value):value;
        const digits=payload[key].replace(/\D/g,'').length;
        const valid=key==='contact'?/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)||
          (/^\+?[\d ()-]+$/.test(payload[key])&&digits>=7&&digits<=15):
          Array.from(value).length>=2&&!/[\p{Cc}\u202a-\u202e\u2066-\u2069<>]/u.test(value);
        if(!valid){
          status.textContent=key==='contact'?w.badContact:w.invalid;
          input.setAttribute('aria-invalid','true');
          if(touchChat())input.scrollIntoView({block:'nearest'});else input.focus();
          return;
        }
      }
      if(root.navigator.onLine===false){status.textContent=w.offline;return;}
      // A lost response does not imply a failed write. Keep the same key for a manual retry.
      const signature=JSON.stringify(payload);
      if(attempt?.signature!==signature)attempt={signature,requestId:receipt?.uncertain?receipt.requestId:root.crypto.randomUUID()};
      const current=attempt;
      pause();busy=true;status.textContent='';warning='';render();
      try{
        const replyToken=await proof(current.requestId);
        if(attempt!==current)return;
        try{save({requestId:current.requestId,createdAt:receipt?.createdAt||Date.now(),uncertain:true});}
        catch{throw Error('storage');}
        const pushToken=await track(current.requestId,replyToken);
        if(attempt!==current)return;
        const result=await client.request('subscription.apply',{...payload,requestId:current.requestId,replyToken,...(pushToken?{pushToken}:{})},{authenticated:false});
        if(pushToken)nextTrack=Date.now()+6*3600000;
        if(attempt!==current)return;
        if(result?.state!=='pending'||result.id!==current.requestId)throw Error();
        save({...receipt,uncertain:false});form.reset();
      }catch(error){
        if(attempt!==current)return;
        if(['INVALID_INPUT','RATE_LIMITED'].includes(error?.code)&&!current.uncertain)forget();
        else current.uncertain=!!receipt;
        status.textContent=error.message==='storage'?strings().storage:error?.code==='INVALID_INPUT'?w.invalid:error?.code==='RATE_LIMITED'?w.limited:w.unknown;
      }finally{
        if(attempt===current){
          busy=false;render();
          if(receipt)schedule(receipt.uncertain?8000:1000);
          if(received()){
            attempt=null;
            if(surface.getClientRects().length)header.focus();
          }
        }
      }
    };
    return {
      surface,trigger,reset,resume,tracking:()=>!!receipt,label:()=>words().access,
      attach(card,open){showPanel=open;card.querySelector('.wf-account-login-header').after(notice);render();},
      select(active){if(active)resume();surface.hidden=!active;trigger.setAttribute('aria-pressed',String(active));},
      translate({scan,apply,caption}){
        const w=words();scan.textContent=w.scan;apply.textContent=w.join;caption.textContent=w.title;
        activate.onclick=()=>{scan.click();scan.focus();};
        render();
      }
    };
  }
  root.WFSubscriptionEntry=Object.freeze({mount});
})(globalThis);
