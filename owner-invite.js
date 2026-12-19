(function(root){
  'use strict';
  const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const deployedOrigins=new Set(['https://markrobot.wowfurniture.com.tr','https://galeri.wowfurniture.com.tr']);
  function companyLink(base,workspace,id){
    if(!uuid.test(workspace)||id!=null&&!uuid.test(id))return null;
    const url=new URL('./',base);
    url.searchParams.set('wf-cloud','employee');
    url.searchParams.set('workspace',workspace);
    if(id){
      url.searchParams.set('reviewJoin',id);
      url.searchParams.set('wf-accounts','cloud');
      url.hash='settings';
    }else url.searchParams.set('join','1');
    return url.href;
  }
  function pairingProof(hash,workspace){
    const match=/^#wf-device-pair=([A-Za-z0-9_-]{1,2048})$/.exec(hash);
    if(!match||match[1].length%4===1)return false;
    const proof=JSON.parse(root.atob(match[1].replace(/-/g,'+').replace(/_/g,'/')));
    const canonical=root.btoa(JSON.stringify(proof)).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
    if(match[1]!==canonical)return false;
    return proof&&typeof proof==='object'&&!Array.isArray(proof)&&Object.keys(proof).length===3&&
      proof.workspaceId===workspace&&uuid.test(proof.userId)&&typeof proof.tokenHash==='string'&&/^[a-f0-9]{64}$/.test(proof.tokenHash);
  }
  // Identify an installation URL for display. The destination independently verifies every proof and account.
  function classify(value,base){
    try{
      if(typeof value!=='string'||value.length>4096)return null;
      const url=new URL(value),app=new URL('./',base);
      if(!['https:','http:'].includes(app.protocol)||url.username||url.password||value!==url.origin+url.pathname+url.search+url.hash)return null;
      // Accept existing Mark Robot codes in standalone scanners, after canonical validation.
      const standalone=['/chat/','/accounting/','/showroom/'].includes(app.pathname);
      if(standalone&&(url.pathname==='/platform/'||url.pathname==='/platform/index.html')){
        const invitation=classify(value,new URL('/',app));
        return invitation?.type==='owner'?invitation:null;
      }
      if(standalone&&(url.pathname==='/'||url.pathname==='/index.html')){
        const result=classify(value,new URL('/',app));
        if(!result||!['login','company','device'].includes(result.type))return null;
        const target=new URL(result.url);target.pathname=app.pathname;
        return {...result,url:target.href};
      }
      const officialAlias=app.pathname==='/'&&deployedOrigins.has(app.origin)&&deployedOrigins.has(url.origin);
      if(url.origin!==app.origin&&!officialAlias)return null;
      const owner=new URL('platform/',app);
      if(!standalone&&(url.pathname===owner.pathname||url.pathname===owner.pathname+'index.html')){
        const workspace=url.searchParams.get('setup');
        if(!uuid.test(workspace)||url.search!=='?setup='+workspace||!/^#invite=[a-f0-9]{64}$/.test(url.hash))return null;
        owner.search=url.search;owner.hash=url.hash;
        return {type:'owner',workspace,url:owner.href};
      }
      const workspace=url.searchParams.get('workspace');
      if((url.pathname!==app.pathname&&url.pathname!==app.pathname+'index.html')||url.searchParams.get('wf-cloud')!=='employee')return null;
      const company=new URL('./',app);
      company.searchParams.set('wf-cloud','employee');
      if(workspace!==null){if(!uuid.test(workspace))return null;company.searchParams.set('workspace',workspace);}
      if((!url.hash||workspace&&url.hash==='#dashboard')&&sameQuery(url,company))return {type:'login',workspace,url:company.href};
      if(!workspace)return null;
      if(url.hash.startsWith('#wf-device-pair=')){
        company.hash=url.hash;
        return sameQuery(url,company)&&pairingProof(url.hash,workspace)?{type:'device',workspace,url:company.href}:null;
      }
      const review=url.searchParams.has('reviewJoin'),id=url.searchParams.get('reviewJoin');
      if(app.pathname==='/chat/'&&review)return null;
      const expected=companyLink(base,workspace,review?id:undefined);
      if(!expected)return null;
      const canonical=new URL(expected);
      // Accept the existing company links with query parameters in another order, retaining exact names/values.
      if(url.hash!==canonical.hash||!sameQuery(url,canonical))return null;
      return {type:review?'review':'company',workspace,url:expected};
    }catch{return null;}
  }
  function sameQuery(url,expected){
    const sorted=value=>value.search.slice(1).split('&').sort().join('&');
    return sorted(url)===sorted(expected);
  }
  function parse(value,base){
    const result=classify(value,base);
    return result?.type==='owner'?result.url:null;
  }
  // Two existing documents, one proof. Only the exact index.html path is an
  // Android App Link; the directory route remains an explicit browser choice.
  function invitationLinks(value,base){
    const result=classify(value,base);
    if(result?.type!=='owner')return null;
    const web=new URL(result.url),app=new URL(web.href);
    app.pathname+='index.html';
    return {web:web.href,app:app.href,workspace:result.workspace};
  }
  function androidIntent(value,base){
    const links=invitationLinks(value,base);
    if(!links)return null;
    const app=new URL(links.app);
    if(app.origin!=='https://markrobot.wowfurniture.com.tr'||app.pathname!=='/platform/index.html')return null;
    // Android parses the last #Intent marker. Keep the invitation fragment in
    // the data URI and never expose it in an HTTP query or a download URL.
    return 'intent:'+links.app.slice('https:'.length)+'#Intent;scheme=https;package=tr.com.wowfurniture.markrobot;S.browser_fallback_url='+encodeURIComponent(links.web)+';end';
  }
  function isTeamInvitation(value){
    return typeof value==='string'&&/^https:\/\/(?:apps\.wowfurniture\.com\.tr\/team|markrobot\.wowfurniture\.com\.tr\/wow\/team)\/#[a-f0-9]{64}$/.test(value);
  }
  if(typeof module==='object'&&module.exports){module.exports={classify,companyLink,parse,invitationLinks,androidIntent,isTeamInvitation};return;}

  // Each purpose has a heading, caption, paste label, submit action, explanation and switch action.
  const copy={
    en:{
      owner:['Activate an owner account','Setting up your company for the first time? Scan or paste the invitation from Mark administration.','Owner invitation link','Open invitation','This is an owner activation QR. It opens setup for the company owner.','Open owner setup'],
      company:['Join as an employee','Scan the company QR to request access.','Company link','Open company','This is a company invitation QR. Employees use it to request access.','Open employee join request'],
      device:['Sign in on a new device','Use a device code for an existing account.','Device sign-in link','Check device code','This device QR signs you in to the existing account selected by the owner. Continue only if it was issued for you.','Sign in with this device code'],
      review:['Scan a request QR','For the company owner to review an employee request.','Request link','Review request','This is an employee request QR. The company owner must sign in to review it.','Open request for owner review'],
      login:['Company sign-in','','','','This QR opens the sign-in form for an existing company account.','Open company sign-in'],
      scanning:'Looking for a QR code. Hold it in the camera frame.',
      scan:'Scan the QR code with camera',stop:'Stop camera',invalid:'This link is not a valid Mark Robot QR for this site. Check the link and try again.',
      foreign:'This QR belongs to another company. Use a QR issued for this company.',camera:'Camera unavailable. Allow camera access or paste the link below.',
      navigation:'The link could not be opened. Reopen the app and scan again.',timeout:'The camera timed out. Scan again or paste the link below.',session:'To use this QR, sign out of the current account first.'
    },
    ar:{
      owner:['تفعيل حساب المالك','أول مرة تسجّل شركتك؟ امسح باركود دعوة المالك من إدارة مارك أو الصق رابطها.','رابط دعوة المالك','فتح الدعوة','هذا رمز تفعيل المالك. يفتح إعداد حساب مالك الشركة.','فتح إعداد حساب المالك'],
      company:['الانضمام كموظف','امسح رمز الشركة لطلب الانضمام.','رابط الشركة','فتح الشركة','هذا رمز دعوة الشركة. يستخدمه الموظف لإرسال طلب انضمام.','فتح طلب انضمام موظف'],
      device:['الدخول على جهاز جديد','استخدم رمز دخول الجهاز لحساب موجود.','رابط دخول الجهاز','التحقق من رمز الجهاز','هذا رمز دخول إلى الحساب الذي حدده المالك. تابع فقط إذا أصدره المالك لك.','الدخول باستخدام رمز الجهاز'],
      review:['مسح رمز طلب انضمام','لمالك الشركة لمراجعة طلب الموظف.','رابط الطلب','مراجعة الطلب','هذا رمز طلب انضمام موظف. يجب أن يدخل مالك الشركة بحسابه لمراجعته.','فتح الطلب لمراجعة المالك'],
      login:['تسجيل دخول الشركة','','','','هالرمز بيفتح تسجيل الدخول لحساب موجود بالشركة.','افتح تسجيل دخول الشركة'],
      scanning:'عم دوّر على رمز QR. خلّيه ضمن إطار الكاميرا.',
      scan:'مسح رمز QR بالكاميرا',stop:'إيقاف الكاميرا',invalid:'هذا الرابط لا يحمل رمز Mark Robot صالحًا لهذا الموقع. تحقق من الرابط وأعد المحاولة.',
      foreign:'هذا الرمز يخص شركة أخرى. استخدم رمزًا صادرًا لهذه الشركة.',camera:'تعذّر فتح الكاميرا. اسمح باستخدامها أو الصق الرابط أدناه.',
      navigation:'تعذّر فتح الرابط. افتح التطبيق مجددًا وأعد المسح.',timeout:'انتهت مهلة الكاميرا. أعد المسح أو الصق الرابط أدناه.',session:'سجّل الخروج من الحساب الحالي أولًا لاستخدام هذا الرمز.'
    },
    tr:{
      owner:['Şirket sahibi hesabını etkinleştir','Şirketinizin ilk kurulumu için Mark yönetiminin verdiği sahip davetini tarayın veya bağlantısını yapıştırın.','Sahip davet bağlantısı','Daveti aç','Bu kod şirket sahibi hesabının kurulumunu açar.','Sahip hesabı kurulumunu aç'],
      company:['Çalışan olarak katıl','Erişim istemek için şirket kodunu tarayın.','Şirket bağlantısı','Şirketi aç','Bu bir şirket davet kodudur. Çalışanlar bu kodla katılma isteği gönderir.','Çalışan katılma isteğini aç'],
      device:['Yeni cihazda oturum aç','Mevcut bir hesap için cihaz kodunu kullanın.','Cihaz giriş bağlantısı','Cihaz kodunu kontrol et','Bu kod, şirket sahibinin seçtiği hesapla oturum açar. Yalnızca sizin için oluşturulduysa devam edin.','Bu cihaz koduyla oturum aç'],
      review:['Talep QR kodunu tara','Şirket sahibi çalışan talebini buradan inceler.','Talep bağlantısı','Talebi incele','Bu bir çalışan talep kodudur. İncelemek için şirket sahibi oturum açmalıdır.','Talebi sahip incelemesine aç'],
      login:['Şirket girişi','','','','Bu QR, mevcut şirket hesabının giriş formunu açar.','Şirket girişini aç'],
      scanning:'QR kodu aranıyor. Kodu kamera çerçevesinde tutun.',
      scan:'Kamerayla QR kodunu tara',stop:'Kamerayı kapat',invalid:'Bu bağlantı bu siteye ait geçerli bir Mark Robot kodu değil. Bağlantıyı kontrol edin.',
      foreign:'Bu kod başka bir şirkete ait. Bu şirket için oluşturulan kodu kullanın.',camera:'Kamera açılamadı. Kameraya izin verin veya bağlantıyı aşağıya yapıştırın.',
      navigation:'Bağlantı açılamadı. Uygulamayı yeniden açıp tekrar tarayın.',timeout:'Kamera zaman aşımına uğradı. Tekrar tarayın veya bağlantıyı yapıştırın.',session:'Bu kodu kullanmak için önce mevcut hesaptan çıkış yapın.'
    },
    fr:{
      owner:['Activer un compte propriétaire','Première activation de votre société ? Scannez ou collez l’invitation du propriétaire fournie par l’administration Mark.','Lien d’invitation du propriétaire','Ouvrir l’invitation','Ce QR ouvre la configuration du compte propriétaire de la société.','Configurer le compte propriétaire'],
      company:['Rejoindre en tant que salarié','Scannez le QR de la société pour demander l’accès.','Lien de la société','Ouvrir la société','Ce QR est une invitation de la société. Les salariés l’utilisent pour demander l’accès.','Ouvrir la demande d’adhésion'],
      device:['Se connecter sur un nouvel appareil','Utilisez un code pour un compte existant.','Lien de connexion de l’appareil','Vérifier le code','Ce QR connecte l’appareil au compte choisi par le propriétaire. Continuez uniquement si le code vous est destiné.','Se connecter avec ce code'],
      review:['Scanner une demande','Le propriétaire peut examiner la demande d’un salarié.','Lien de demande','Examiner la demande','Ce QR correspond à la demande d’un salarié. Le propriétaire doit se connecter pour l’examiner.','Ouvrir la demande à examiner'],
      login:['Connexion à la société','','','','Ce QR ouvre la connexion à un compte existant de la société.','Ouvrir la connexion'],
      scanning:'Recherche du code QR. Gardez-le dans le cadre de la caméra.',
      scan:'Scanner le code QR avec la caméra',stop:'Arrêter la caméra',invalid:'Ce lien ne correspond pas à un QR Mark Robot valide pour ce site. Vérifiez le lien.',
      foreign:'Ce QR appartient à une autre société. Utilisez un QR émis pour cette société.',camera:'Caméra indisponible. Autorisez son accès ou collez le lien ci-dessous.',
      navigation:'Impossible d’ouvrir le lien. Relancez l’application et scannez à nouveau.',timeout:'Le délai de la caméra a expiré. Scannez à nouveau ou collez le lien.',session:'Déconnectez-vous du compte actuel avant d’utiliser ce QR.'
    },
    ru:{
      owner:['Активировать аккаунт владельца','При первой настройке компании отсканируйте приглашение владельца от администрации Mark или вставьте ссылку.','Ссылка-приглашение владельца','Открыть приглашение','Этот QR-код открывает настройку аккаунта владельца компании.','Открыть настройку аккаунта владельца'],
      company:['Вступить как сотрудник','Отсканируйте QR-код компании и запросите доступ.','Ссылка компании','Открыть компанию','Это приглашение в компанию. Сотрудник может подать по нему заявку на доступ.','Открыть заявку на вступление'],
      device:['Войти на новом устройстве','Используйте код для существующего аккаунта.','Ссылка для входа на устройстве','Проверить код','Этот код выполнит вход в аккаунт, который выбрал владелец. Продолжайте, только если код выдан вам.','Войти по этому коду'],
      review:['Сканировать заявку','Владелец компании может проверить заявку сотрудника.','Ссылка на заявку','Рассмотреть заявку','Это QR-код заявки сотрудника. Для её рассмотрения требуется вход владельца компании.','Открыть заявку для владельца'],
      login:['Вход в компанию','','','','Этот QR-код открывает вход в существующий аккаунт компании.','Открыть вход в компанию'],
      scanning:'Поиск QR-кода. Держите его в рамке камеры.',
      scan:'Сканировать QR-код камерой',stop:'Остановить камеру',invalid:'В ссылке нет действительного QR-кода Mark Robot для этого сайта. Проверьте ссылку.',
      foreign:'Этот QR-код принадлежит другой компании. Используйте код своей компании.',camera:'Камера недоступна. Разрешите доступ к ней или вставьте ссылку ниже.',
      navigation:'Не удалось открыть ссылку. Откройте приложение заново и повторите сканирование.',timeout:'Время сканирования истекло. Повторите сканирование или вставьте ссылку.',session:'Чтобы воспользоваться кодом, выйдите из текущего аккаунта.'
    }
  };
  if(globalThis.WOWChatBrand?.standalone)for(const row of Object.values(copy))globalThis.WOWChatBrand.localize(row);
  const doc=root.document,scriptUrl=doc.currentScript?.src,setupReaders=new WeakMap();
  let decoderLoad,activeStop;
  function decoder(){
    if(root.ZXingBrowser)return Promise.resolve(root.ZXingBrowser);
    if(root.qblLoadFallback)return root.qblLoadFallback();
    if(!decoderLoad)decoderLoad=new Promise((resolve,reject)=>{
      const script=doc.createElement('script');
      script.src=new URL('vendor/zxing-browser.min.js?v=26',scriptUrl).href;
      const fail=()=>{script.remove();decoderLoad=null;reject(new Error('SCANNER_UNAVAILABLE'));};
      script.onload=()=>root.ZXingBrowser?resolve(root.ZXingBrowser):fail();
      script.onerror=fail;doc.head.append(script);
    });
    return decoderLoad;
  }
  // Some Android WebViews advertise BarcodeDetector but never settle a call.
  // Late results cannot open a link after cancellation or after the decoder changes.
  async function boundedDetection(promise) {
    let timer;
    try {
      return await Promise.race([promise,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),900);})]);
    } finally { clearTimeout(timer); }
  }
  const paths={
    owner:'M12 3l8 3v5c0 5-4 8-8 10-4-2-8-5-8-10V6z M8.5 11.5l2.5 2.5 4.5-5',
    company:'M3 21h18 M5 21V6l9-3v18 M14 9h5v12 M8 8h2 M8 12h2 M8 16h2',
    device:'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M10 6h4 M11 18h2',
    review:'M9 4h6v3H9z M9 5H6v16h12V5h-3 M8.5 13l2.5 2.5 4.5-5'
  };
  const unified={
    ar:['الدخول والانضمام','رمز واحد يكفي. استخدم دعوة المالك أو رابط الشركة أو رمز جهازك.','رابط الدعوة أو الدخول','فتح الرابط','الكاميرا','من الصور','جارٍ قراءة الصورة…','لم أجد رمزًا واضحًا. اختر صورة أخرى أو الصق الرابط.'],
    en:['Sign in or join','Use an owner invitation, a company link or your device code.','Invitation or sign-in link','Open link','Camera','Photos','Reading image…','No readable code. Try another image or paste the link.'],
    tr:['Giriş ve katılım','Yönetici daveti, şirket bağlantısı veya cihaz kodu kullanın.','Davet veya giriş bağlantısı','Bağlantıyı aç','Kamera','Fotoğraflar','Görsel okunuyor…','Kod okunamadı. Başka bir fotoğraf seçin veya bağlantıyı yapıştırın.'],
    fr:['Connexion et inscription','Utilisez une invitation du propriétaire, un lien d’entreprise ou votre code appareil.','Lien d’invitation ou de connexion','Ouvrir le lien','Caméra','Photos','Lecture de l’image…','Code illisible. Essayez une autre image ou collez le lien.'],
    ru:['Вход и регистрация','Используйте приглашение владельца, ссылку компании или код устройства.','Ссылка для входа или приглашение','Открыть ссылку','Камера','Фото','Чтение фото…','Код не распознан. Выберите другое фото или вставьте ссылку.']
  };
  function mount(container,base,lang,options={}){
    const type=options.type||'owner',create=tag=>doc.createElement(tag);
    const details=create('details'),summary=create('summary'),icon=create('span'),caption=create('span'),title=create('strong'),hint=create('small');
    const panel=create('div'),start=create('button'),stop=create('button'),label=create('label'),labelText=create('span'),input=create('input');
    const open=create('button'),viewport=create('div'),video=create('video'),status=create('p'),proceed=create('button');
    details.className='wf-owner-invite';details.dataset.qrType=type;icon.className='wf-entry-icon';caption.className='wf-entry-copy';
    const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
    for(const [name,value] of Object.entries({viewBox:'0 0 24 24',width:22,height:22,fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}))svg.setAttribute(name,value);
    path.setAttribute('d',paths[type]);svg.append(path);icon.append(svg);caption.append(title,doc.createElement('br'),hint);summary.append(icon,caption);
    details.append(summary,panel);panel.append(start,viewport,stop,label,open,status,proceed);viewport.className='wf-qr-viewport';viewport.append(video);label.append(labelText,input);
    video.playsInline=true;video.muted=true;viewport.hidden=stop.hidden=proceed.hidden=true;
    input.type='url';input.autocomplete='off';input.dir='ltr';input.spellcheck=false;input.maxLength=4096;
    start.type=stop.type=open.type=proceed.type='button';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    start.className='wf-entry-camera';stop.className='wf-entry-stop';
    status.tabIndex=-1;proceed.className='btn btn-p wf-qr-continue';
    const single=type==='company'&&(root.WFMarkChatApp===true||options.unified===true);
    let photoText;
    if(single){
      const upload=create('label'),file=create('input');
      upload.className='wow-qr-image';photoText=create('span');
      file.type='file';file.accept='image/png,image/jpeg,image/webp';
      file.onchange=()=>{const image=file.files?.[0];file.value='';if(image)void readPhoto(image);};
      upload.append(file,photoText);start.after(upload);
      input.enterKeyHint='go';input.autocapitalize='off';input.setAttribute('autocorrect','off');
      input.onkeydown=event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();open.click();}};
    }
    let generation=0,stream=null,timer,deadline,pending=null,message='',detected='',disposed=false;
    const words=()=>copy[lang]||copy.en;
    function translate(value){
      lang=value;const w=words(),t=w[type];
      title.textContent=t[0];hint.textContent=t[1];labelText.textContent=t[2];open.textContent=t[3];start.textContent=w.scan;stop.textContent=w.stop;
      status.textContent=message?w[message]:detected?w[detected][4]:'';
      if(single){
        const u=unified[lang]||unified.en;
        [title.textContent,hint.textContent,labelText.textContent,open.textContent,start.textContent,photoText.textContent]=u;
        if(options.unified&&message==='invalid')status.textContent=w.invalid.replace('Mark Robot',root.WFBusinessRoutes.name(root.WFBusinessApp));
        if(message==='reading'||message==='photoError')status.textContent=u[message==='reading'?6:7];
        panel.dataset.feedback=pending?'confirm':message==='scanning'||message==='reading'?'busy':message?'error':'';
      }
      status.hidden=!status.textContent;proceed.hidden=!pending;proceed.textContent=pending?w[pending.type][5]:'';
    }
    function endCamera(){
      generation++;clearTimeout(timer);clearTimeout(deadline);
      stream?.getTracks().forEach(track=>track.stop());stream=null;video.srcObject=null;
      viewport.hidden=stop.hidden=true;start.disabled=false;
    }
    function reset(){
      endCamera();pending=null;detected=message='';input.value='';
      if(activeStop===reset)activeStop=null;
      translate(lang);
    }
    function active(){
      if(activeStop&&activeStop!==reset)activeStop();
      activeStop=reset;
    }
    function announceResult(){
      const target=pending?proceed:status;
      if(!target.hidden)target.focus();
    }
    function error(key){pending=null;detected='';message=key;translate(lang);}
    function allowed(result){
      const query=new URLSearchParams(root.location.search),scope=options.workspace||query.get('workspace');
      if(query.getAll('workspace').length>1||scope&&result.workspace&&scope!==result.workspace){error('foreign');return false;}
      if(type==='review'){
        if(!options.isAvailable?.()){error('session');return false;}
      }else if(root.WFCloudClient?.getClient?.()?.getSnapshot?.()?.authenticated){error('session');return false;}
      return true;
    }
    function navigate(result){
      const target=new URL(result.url),here=root.location;
      if((result.type==='device'||result.type==='owner')&&target.pathname===here.pathname&&target.search===here.search){
        // A hash-only navigation would bypass the document-start proof scrubber.
        // Replace silently so the running app never receives a hashchange containing the proof.
        try{root.history.replaceState(null,'',result.url);}catch{return error('navigation');}
        here.reload();return;
      }
      here.assign(result.url);
    }
    let closeSetup;
    function openManagementSetup(result,application=null,onEntered){
      if(closeSetup||root.navigator.onLine===false)return error('navigation');
      const url=new URL(result.url),workspace=result.workspace;
      if(url.origin!==root.location.origin||url.search!=='?setup='+workspace||
        !['/platform/','/platform/index.html'].includes(url.pathname)||!/^#invite=[a-f0-9]{64}$/.test(url.hash))return error('invalid');
      let proof=url.hash.slice(8);url.hash='';
      const dialog=create('dialog'),frame=create('iframe'),back=create('button');
      dialog.className='wf-activation-dialog';
      back.type='button';back.textContent=({ar:'رجوع',en:'Back',fr:'Retour',tr:'Geri',ru:'Назад'})[lang]||'Back';
      frame.title=words().owner[0];dialog.setAttribute('aria-label',frame.title);
      const toCompany=()=>{
        const target=new URL('./',root.location.href);
        target.searchParams.set('wf-cloud','employee');target.searchParams.set('workspace',workspace);
        root.location.replace(target.href);
      };
      const finish=()=>{
        if(closeSetup!==finish)return;
        proof='';closeSetup=null;clearTimeout(timeout);delete frame.wfOwnerSetup;
        root.removeEventListener('pagehide',finish);
        if(dialog.open)dialog.close();dialog.remove();
        root.dispatchEvent(new Event('wf-owner-setup-closed'));
        if(open.isConnected)open.focus({preventScroll:true});
      };
      const timeout=setTimeout(()=>{finish();error('navigation');},30000);
      closeSetup=finish;
      frame.wfOwnerSetup=Object.freeze({
        application:application?Object.freeze({...application}):null,
        take(id){
          if(id!==workspace||!frame.isConnected||frame.contentWindow.location.href!==url.href)return null;
          clearTimeout(timeout);const value=proof;proof='';return value;
        },
        open(id){
          if(id!==workspace||!frame.isConnected||frame.contentWindow.location.href!==url.href||
            root.WFCloudClient?.getClient?.()?.getSnapshot?.()?.authenticated)return false;
          toCompany();onEntered?.();return true;
        }
      });
      frame.referrerPolicy='no-referrer';frame.src=url.href;
      back.onclick=finish;dialog.onclose=finish;
      root.addEventListener('pagehide',finish,{once:true});
      dialog.append(back,frame);
      const gate=details.closest('#wfAccountLock');
      if(!gate){finish();return error('navigation');}
      gate.append(dialog);dialog.showModal();
      root.WFNavigationMotion?.reveal?.(dialog);
    }
    // A device-bound approval can reuse the existing setup dialog without
    // writing a secret to the URL, clipboard, login fields or back stack.
    if(single)setupReaders.set(details,(workspace,token,application,onEntered)=>{
      if(disposed||closeSetup||!details.isConnected||root.navigator.onLine===false||
          !uuid.test(workspace)||!/^[a-f0-9]{64}$/.test(token))return false;
      const result=classify(new URL('/platform/?setup='+workspace+'#invite='+token,base).href,base);
      if(result?.type!=='owner'||!allowed(result))return false;
      reset();openManagementSetup(result,application,onEntered);return !!closeSetup;
    });
    function enter(result){
      if(disposed||!details.isConnected||!details.open||!allowed(result))return;
      reset();
      if(single&&result.type==='owner'&&root.WFAndroidEdition?.management)return openManagementSetup(result);
      if(single&&result.type==='owner'){
        // Same-tab navigation hint only. The setup page independently verifies the invitation.
        const app=root.WFMarkChatApp===true?'chat':root.WFBusinessApp||root.WFWorkspaceUI;
        if(['mark','chat','accounting','showroom'].includes(app)){
          try{root.sessionStorage.setItem('wf.ownerActivation.return.v1',JSON.stringify({app,workspaceId:result.workspace,createdAt:Date.now()}));}catch{}
        }
      }
      if(root.WFMarkChatApp&&single&&result.type==='owner'&&root.WowChatOwnerEntry?.postMessage){
        const port=root.WowChatOwnerEntry,ticket=generation;
        port.onmessage=event=>{
          if(ticket!==generation||!details.open||disposed)return;
          if(event.data==='failed')error('navigation');
        };
        try{port.postMessage(result.url);}catch{error('navigation');}
        return;
      }
      if(result.type===type&&options.onAccept)options.onAccept(result.url);
      else navigate(result);
    }
    function accept(raw,fromCamera=false){
      if(disposed||!details.isConnected||!details.open)return;
      active();endCamera();input.value='';pending=null;message=detected='';
      const invite=raw.trim();
      if(isTeamInvitation(invite)&&
          (root.WFMarkChatApp===true||['accounting','showroom'].includes(root.WFBusinessApp))&&
          typeof root.WowOwnerLogin?.postMessage==='function'){
        try{root.WowOwnerLogin.postMessage('scan:'+invite);details.open=false;}catch(_){error('invalid');}
        return;
      }
      const result=classify(invite,base);
      if(!result){error('invalid');if(fromCamera)announceResult();return;}
      if(!allowed(result)){if(fromCamera)announceResult();return;}
      // Owner setup validates the invitation itself. Device pairing still needs a deliberate second gesture.
      if(single&&['login','company','owner'].includes(result.type)){enter(result);return;}
      if(fromCamera&&result.type==='login'&&type!=='review'){enter(result);return;}
      if(result.type===type&&type!=='device'&&(!fromCamera||type!=='company')){enter(result);return;}
      detected=result.type;
      // The owner review surface remains in the signed-in account. A public entry may
      // switch purpose only on a new click. Even a matching device code requires consent.
      if(type!=='review')pending=result;
      translate(lang);if(fromCamera)announceResult();
    }
    async function readPhoto(file){
      if(disposed||!details.open)return;
      reset();active();const ticket=generation;
      const current=()=>!disposed&&ticket===generation&&details.isConnected&&details.open&&!doc.hidden;
      if(file.size>12*1024*1024||!/^image\/(?:png|jpeg|webp)$/.test(file.type)){error('photoError');return;}
      message='reading';translate(lang);
      const objectURL=root.URL.createObjectURL(file);
      try{
        const image=new Image();image.src=objectURL;
        await image.decode();
        if(!current())return;
        const scale=Math.min(1,1800/Math.max(image.naturalWidth,image.naturalHeight));
        const canvas=create('canvas');
        canvas.width=Math.round(image.naturalWidth*scale);canvas.height=Math.round(image.naturalHeight*scale);
        canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
        const codeReader=new (await decoder()).BrowserQRCodeReader(new Map([[1,true]]));
        if(!current())return;
        const raw=codeReader.decodeFromCanvas(canvas).getText();
        if(current())accept(raw,true);
      }catch{if(current())error('photoError');}
      finally{root.URL.revokeObjectURL(objectURL);}
    }
    proceed.onclick=()=>{if(pending)enter(pending);};
    input.oninput=()=>{if(single)endCamera();pending=null;detected=message='';translate(lang);};
    start.onclick=async()=>{
      if(disposed||!details.open)return;
      reset();active();const ticket=generation;start.disabled=true;stop.hidden=false;
      message='scanning';translate(lang);
      const current=()=>ticket===generation&&!disposed&&details.isConnected&&details.open&&!doc.hidden;
      deadline=setTimeout(()=>{if(ticket===generation){endCamera();error('timeout');}},45000);
      try{
        const acquired=await root.navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'}}});
        if(!current()){acquired.getTracks().forEach(track=>track.stop());return;}
        stream=acquired;video.srcObject=acquired;viewport.hidden=false;await video.play();
        if(!current())return;
        let native;
        if(root.BarcodeDetector)try{
          const formats=root.BarcodeDetector.getSupportedFormats;
          const supported=formats?await boundedDetection(formats.call(root.BarcodeDetector)):['qr_code'];
          if(supported?.includes('qr_code'))native=new root.BarcodeDetector({formats:['qr_code']});
        }catch{}
        if(!current())return;
        let reader,misses=0;
        async function scan(){
          if(!current())return;
          let raw;
          if(native){
            try{
              const codes=await boundedDetection(native.detect(video));
              if(!current())return;
              raw=codes?.[0]?.rawValue;
              if(!raw&&(codes===null||++misses>=4))native=null;
            }catch{native=null;}
          }
          if(!native&&current()){
            if(!reader)try{
              reader=new (await decoder()).BrowserQRCodeReader();
            }catch{if(current()){endCamera();error('camera');}return;}
            if(!current())return;
            if(video.readyState>=2)try{raw=reader.decode(video).getText();}catch{/* No readable QR in this frame. */}
          }
          if(!current())return;
          if(typeof raw==='string'&&raw.trim()){accept(raw,true);return;}
          timer=setTimeout(scan,250);
        }
        await scan();
      }catch{if(current()){endCamera();error('camera');}}
    };
    stop.onclick=reset;open.onclick=()=>accept(input.value.trim());
    details.ontoggle=()=>{if(!details.open)reset();else if(activeStop&&activeStop!==reset)activeStop();};
    function hide(){if(doc.hidden)reset();}
    root.addEventListener('pagehide',reset);doc.addEventListener('visibilitychange',hide);
    container.append(details);translate(lang);
    return {details,panel,updateLanguage:translate,stop:reset,dispose(){
      disposed=true;closeSetup?.();reset();root.removeEventListener('pagehide',reset);doc.removeEventListener('visibilitychange',hide);details.remove();
    }};
  }
  function mountAppChoice(container,value,base,lang){
    const links=invitationLinks(value,base),intent=androidIntent(value,base);
    if(!links||!intent||root.MarkRobotPushPort||/MarkRobotAndroid\//i.test(root.navigator?.userAgent||'')||!/Android/i.test(root.navigator?.userAgent||'')||
      root.location.pathname!==new URL(links.app).pathname)return null;
    const labels={
      ar:['افتح الدعوة بالطريقة المناسبة لك','افتحها في Mark Robot إذا كان مثبتًا ويدعم روابط الدعوة، أو أكمل هنا من المتصفح.','فتح في تطبيق أندرويد','متابعة من المتصفح'],
      en:['Choose how to open your invitation','Open in Mark Robot if the installed version supports invitation links, or continue here in your browser.','Open in Android app','Continue in browser'],
      tr:['Davetinizi nasıl açacağınızı seçin','Yüklü sürüm davet bağlantılarını destekliyorsa Mark Robot’ta açın veya tarayıcıdan devam edin.','Android uygulamasında aç','Tarayıcıda devam et'],
      fr:['Choisissez comment ouvrir votre invitation','Ouvrez Mark Robot si la version installée accepte les invitations, ou continuez dans le navigateur.','Ouvrir dans l’application Android','Continuer dans le navigateur'],
      ru:['Выберите, как открыть приглашение','Откройте Mark Robot, если установленная версия поддерживает приглашения, или продолжите в браузере.','Открыть в приложении Android','Продолжить в браузере']
    }[lang]||['Choose how to open your invitation','Open in Mark Robot or continue in your browser.','Open in Android app','Continue in browser'];
    const create=(tag,text)=>{const el=doc.createElement(tag);if(text)el.textContent=text;return el;};
    globalThis.WOWChatBrand?.localize?.(labels);
    const panel=create('section'),heading=create('strong',labels[0]),hint=create('p',labels[1]),actions=create('div');
    const open=create('a',labels[2]),stay=create('button',labels[3]);
    panel.className='platform-invite-open';actions.className='platform-invite-open-actions';
    panel.setAttribute('aria-label',labels[0]);open.className='btn btn-p';open.href=intent;open.rel='noreferrer';
    stay.className='btn';stay.type='button';
    const dispose=()=>{open.removeAttribute('href');panel.remove();};
    stay.onclick=()=>{
      // Keep any typed owner details and the in-memory proof. Replacing the
      // address with its clean browser sibling cannot relaunch the app.
      const web=new URL(links.web);
      try{root.history.replaceState(null,'',web.pathname+web.search);}catch{}
      dispose();container.querySelector('input[autocomplete="name"]')?.focus();
    };
    actions.append(open,stay);panel.append(heading,hint,actions);container.prepend(panel);
    return {dispose};
  }
  root.WFOwnerInvite={mount,parse,openSetup:(details,id,token,application,onEntered)=>setupReaders.get(details)?.(id,token,application,onEntered)===true,classify,companyLink,invitationLinks,androidIntent,mountAppChoice,loadQrTools:decoder};
})(globalThis);
