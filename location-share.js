/* One-time, explicit location sharing. Coordinates stay in memory until sent. */
(function(root){
  'use strict';
  const doc=root.document,ui=root.WFDeviceUI;if(!ui||root.WFLocationShare)return;
  const languages=['ar','en','tr','fr','ru'];
  const copy={
    device:['الجهاز والخصوصية','Device & privacy','Cihaz ve gizlilik','Appareil et confidentialité','Устройство и конфиденциальность'],
    deviceLanguage:['لغة التطبيق على هذا الجهاز','App language on this device','Bu cihazdaki uygulama dili','Langue de l’application sur cet appareil','Язык приложения на этом устройстве'],
    deviceDescription:['أذونات هذا الجهاز ومشاركة الموقع','Device permissions and location sharing','Cihaz izinleri ve konum paylaşımı','Autorisations de l’appareil et partage de position','Разрешения устройства и передача местоположения'],
    title:['موقعي للإدارة','My location for management','Yönetimle konum paylaşımı','Ma position pour la direction','Моё местоположение для руководства'],
    recipient:['يرى هذه المشاركة مالك شركتك ومسؤولو منصة مارك المخوّلون.','Your company owner and authorized Mark platform administrators can see this share.','Bu paylaşımı şirket sahibi ve yetkili Mark platformu yöneticileri görebilir.','Le propriétaire de votre société et les administrateurs Mark autorisés peuvent voir ce partage.','Эти данные доступны владельцу вашей компании и уполномоченным администраторам платформы Mark.'],
    intro:['مشاركة اختيارية لموقعك الحالي، تُتاح لمدة 24 ساعة. راجع التفاصيل ثم أكّد الإرسال. يمكنك حذف المشاركة.','Optionally share your current location for 24 hours. Review the details, then confirm sending. You can delete the share.','Güncel konumunuzu isteğe bağlı olarak 24 saat paylaşın. Ayrıntıları inceleyip gönderimi onaylayın. Paylaşımı silebilirsiniz.','Partagez votre position actuelle, si vous le souhaitez, pendant 24 heures. Vérifiez les détails avant de confirmer. Vous pouvez supprimer ce partage.','При желании поделитесь текущим местоположением на 24 часа. Проверьте данные и подтвердите отправку. Публикацию можно удалить.'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    signin:['سجّل الدخول إلى شركتك واتصل بالإنترنت أولًا.','Sign in to your company and connect to the internet first.','Önce şirket hesabınıza giriş yapıp internete bağlanın.','Connectez-vous au compte de votre société et à Internet.','Сначала войдите в аккаунт компании и подключитесь к интернету.'],
    unsupported:['الموقع غير متاح هنا. افتح التطبيق عبر اتصال آمن وتحقق من إعدادات الجهاز.','Location is unavailable here. Open the app over a secure connection and check device settings.','Konum burada kullanılamıyor. Uygulamayı güvenli bağlantıyla açıp cihaz ayarlarını kontrol edin.','La position est indisponible ici. Ouvrez l’application via une connexion sécurisée et vérifiez les réglages de l’appareil.','Местоположение недоступно. Откройте приложение через защищённое соединение и проверьте настройки устройства.'],
    loading:['جارٍ التحقق من المشاركة…','Checking your share…','Paylaşım kontrol ediliyor…','Vérification du partage…','Проверяем передачу…'],
    capture:['تحديد موقعي الحالي','Get my current location','Güncel konumumu bul','Obtenir ma position actuelle','Определить текущее местоположение'],
    waiting:['بانتظار تحديد الموقع من الجهاز…','Waiting for your device’s location…','Cihaz konumu bekleniyor…','En attente de la position de l’appareil…','Ожидаем местоположение устройства…'],
    denied:['لم يُسمح بالموقع. يمكنك السماح له من إعدادات الموقع في جهازك ثم المحاولة مجددًا.','Location was not allowed. You can enable it in your device’s site settings and try again.','Konum izni verilmedi. Cihazın site ayarlarından izin verip tekrar deneyebilirsiniz.','La position n’a pas été autorisée. Activez-la dans les réglages du site sur l’appareil, puis réessayez.','Доступ к местоположению не разрешён. Разрешите его в настройках сайта на устройстве и повторите попытку.'],
    timeout:['لم يصل موقع حديث في الوقت المحدد. جرّب قرب نافذة أو بمكان أوضح.','A fresh location did not arrive in time. Try closer to a window or in a more open place.','Güncel konum zamanında alınamadı. Pencere yakınında veya açık bir yerde deneyin.','Aucune position récente reçue à temps. Essayez près d’une fenêtre ou dans un lieu plus dégagé.','Не удалось вовремя получить свежие координаты. Попробуйте у окна или на открытом месте.'],
    failed:['تعذّر إتمام الطلب. تحقّق من الاتصال وأعد المحاولة.','The request could not complete. Check your connection and try again.','İstek tamamlanamadı. Bağlantıyı kontrol edip yeniden deneyin.','La demande n’a pas abouti. Vérifiez la connexion et réessayez.','Не удалось выполнить запрос. Проверьте подключение и повторите попытку.'],
    fresh:['أصبحت المعاينة جاهزة. لم تُرسل للإدارة بعد.','Preview ready. It has not been sent to management.','Önizleme hazır. Henüz yönetime gönderilmedi.','Aperçu prêt. Il n’a pas encore été envoyé à la direction.','Предпросмотр готов. Данные ещё не отправлены руководству.'],
    stale:['انتهت صلاحية المعاينة. حدّد موقعًا جديدًا قبل الإرسال.','The preview expired. Get a new location before sending.','Önizleme süresi doldu. Göndermeden önce yeni konum alın.','L’aperçu a expiré. Obtenez une nouvelle position avant l’envoi.','Предпросмотр устарел. Перед отправкой определите местоположение заново.'],
    send:['تأكيد إرسال موقعي وتفاصيله','Confirm sending my location and details','Konumumu ve ayrıntılarını göndermeyi onayla','Confirmer l’envoi de ma position et des détails','Подтвердить отправку местоположения и данных'],
    sending:['جارٍ إرسال المشاركة…','Sending your share…','Paylaşım gönderiliyor…','Envoi du partage…','Передаём данные…'],
    sent:['تم تأكيد وصول المشاركة إلى الإدارة.','Management received your share.','Paylaşımınız yönetime ulaştı.','La direction a bien reçu votre partage.','Руководство получило ваши данные.'],
    uncertain:['لم نتمكّن من تأكيد نتيجة الإرسال. اضغط «تحديث الحالة» للتحقّق قبل إرسال آخر.','We could not confirm the result. Use Refresh status to check before sending again.','Sonuç doğrulanamadı. Yeniden göndermeden önce Durumu yenile ile kontrol edin.','Le résultat n’a pas pu être confirmé. Actualisez l’état avant un nouvel envoi.','Не удалось подтвердить результат. Обновите статус перед повторной отправкой.'],
    conflict:['تغيّرت حالة المشاركة. حدّث الحالة وراجعها قبل بدء مشاركة جديدة.','The share changed. Refresh and review it before starting a new share.','Paylaşım durumu değişti. Yeni paylaşım başlatmadan önce yenileyip inceleyin.','Le partage a changé. Actualisez et vérifiez avant de recommencer.','Состояние передачи изменилось. Обновите и проверьте его перед новой отправкой.'],
    revoke:['حذف مشاركتي من الإدارة','Delete my share from management','Yönetimdeki paylaşımımı sil','Supprimer mon partage auprès de la direction','Удалить мои данные у руководства'],
    revoked:['حُذفت المشاركة من العرض في الإدارة.','Your share was removed from the management view.','Paylaşımınız yönetim görünümünden kaldırıldı.','Votre partage a été retiré de la vue de la direction.','Ваши данные удалены из представления руководства.'],
    refresh:['تحديث الحالة','Refresh status','Durumu yenile','Actualiser l’état','Обновить статус'],
    empty:['لا توجد مشاركة سارية.','No active share.','Etkin paylaşım yok.','Aucun partage actif.','Активной передачи нет.'],
    saved:['مشاركتك الحالية','Your current share','Mevcut paylaşımınız','Votre partage actuel','Текущая передача'],
    preview:['معاينة قبل الإرسال','Preview before sending','Göndermeden önce önizleme','Aperçu avant l’envoi','Предпросмотр перед отправкой'],
    accuracy:['دقة الجهاز التقريبية','Approximate device accuracy','Cihazın yaklaşık doğruluğu','Précision approximative de l’appareil','Приблизительная точность устройства'],
    coordinates:['الإحداثيات','Coordinates','Koordinatlar','Coordonnées','Координаты'],
    sampled:['وقت تحديد الموقع','Location captured','Konumun alındığı zaman','Position relevée','Время определения'],
    expires:['متاح حتى','Available until','Şu zamana kadar görünür','Disponible jusqu’au','Доступно до'],
    source:['موقع وتفاصيل أرسلها صاحب الحساب؛ لا تُثبت مكان إقامته أو حضوره.','Location and details supplied by the account holder; not proof of residence or attendance.','Hesap sahibinin ilettiği konum ve ayrıntılar; ikamet veya devam kanıtı değildir.','Position et détails fournis par le titulaire du compte ; ils ne prouvent ni le domicile ni la présence.','Местоположение и данные предоставлены владельцем аккаунта; они не подтверждают проживание или присутствие.'],
    address:['تفاصيل العنوان · اختياري','Address details · optional','Adres ayrıntıları · isteğe bağlı','Détails de l’adresse · facultatifs','Данные адреса · необязательно'],
    country:['الدولة','Country','Ülke','Pays','Страна'],region:['المحافظة / الولاية','Province / state','İl / eyalet','Province / région','Область / регион'],city:['المدينة','City','Şehir','Ville','Город'],district:['المنطقة / الحي','District / neighborhood','İlçe / mahalle','District / quartier','Район'],street:['الشارع','Street','Sokak / cadde','Rue','Улица'],postalCode:['الرمز البريدي','Postal code','Posta kodu','Code postal','Почтовый индекс'],details:['تفاصيل إضافية للعنوان','Additional address details','Ek adres ayrıntıları','Précisions sur l’adresse','Дополнительные сведения об адресе'],
    lookup:['ملء المدينة والمنطقة عبر BigDataCloud','Fill city and region with BigDataCloud','BigDataCloud ile şehir ve bölgeyi doldur','Remplir la ville et la région avec BigDataCloud','Заполнить город и регион через BigDataCloud'],
    lookupHelp:['اختياري: يرسل هذا الزر موقع جهازك الحالي إلى BigDataCloud لاقتراح المدينة والمنطقة. تستخدم الخدمة الموقع وعنوان الاتصال لتحسين بياناتها. لا تعطي اسم الشارع؛ أدخله وراجع التفاصيل بنفسك.','Optional: this button sends your device’s current location to BigDataCloud to suggest city and region. The service uses location and network-address signals to improve its data. It does not provide street names; enter yours and review the details.','İsteğe bağlı: bu düğme şehir ve bölge önermek için cihazın güncel konumunu BigDataCloud’a gönderir. Hizmet verilerini iyileştirmek için konum ve ağ adresi sinyallerini kullanır. Sokak adı sağlamaz; kendiniz ekleyip ayrıntıları kontrol edin.','Facultatif : ce bouton transmet la position actuelle de l’appareil à BigDataCloud pour suggérer la ville et la région. Le service utilise la position et l’adresse réseau pour améliorer ses données. Il ne fournit pas le nom de rue ; saisissez-le et vérifiez les détails.','Необязательно: кнопка отправляет текущее местоположение устройства в BigDataCloud для определения города и региона. Сервис использует сигналы местоположения и сетевого адреса для улучшения данных. Названия улиц он не предоставляет; укажите улицу и проверьте сведения.'],
    lookupBusy:['جارٍ اقتراح المدينة والمنطقة…','Looking up city and region…','Şehir ve bölge bulunuyor…','Recherche de la ville et de la région…','Определяем город и регион…'],
    lookupDone:['اقتُرحت المدينة والمنطقة. راجعها وأضف الشارع إن رغبت.','City and region suggested. Review them and add your street if you wish.','Şehir ve bölge önerildi. Kontrol edip isterseniz sokağı ekleyin.','Ville et région proposées. Vérifiez-les et ajoutez la rue si vous le souhaitez.','Город и регион заполнены. Проверьте их и при желании укажите улицу.'],
    privacy:['سياسة الخدمة','Service privacy policy','Hizmet gizlilik politikası','Confidentialité du service','Политика конфиденциальности сервиса'],
    list:['المواقع التي تمت مشاركتها','Shared locations','Paylaşılan konumlar','Positions partagées','Переданные местоположения'],
    listHelp:['تظهر هنا المشاركات السارية التي أرسلها أصحاب الحسابات باختيارهم.','Active shares voluntarily sent by account holders appear here.','Hesap sahiplerinin kendi istekleriyle gönderdiği etkin paylaşımlar burada görünür.','Les partages actifs envoyés volontairement par les titulaires apparaissent ici.','Здесь отображаются активные данные, добровольно переданные владельцами аккаунтов.'],
    none:['لا توجد مواقع مشتركة سارية لهذه الشركة.','This company has no active location shares.','Bu şirkette etkin konum paylaşımı yok.','Aucune position partagée active pour cette société.','У этой компании нет активных данных о местоположении.'],
    map:['فتح الموقع في الخرائط','Open location in Maps','Konumu Haritalar’da aç','Ouvrir la position dans Maps','Открыть местоположение на карте'],
    previous:['السابق','Previous','Önceki','Précédent','Назад'],next:['التالي','Next','Sonraki','Suivant','Далее'],
    meters:['متر','m','m','m','м']
  };
  const limits={country:120,region:120,city:120,district:120,street:200,postalCode:32,details:300};
  const uuid=value=>typeof value==='string'&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
  const word=(key,lang)=>copy[key]?.[languages.indexOf(lang)]||copy[key]?.[1]||key;
  const make=ui.element,mounted=new WeakMap();let active=null,deviceView=null,settingsCard=null;
  function cloud(){return root.WFCloud?.getSnapshot?.();}
  function authenticated(){
    const state=cloud(),access=root.WFAccountAccess?.service?.getSnapshot?.();
    const remote=root.WFAccountAccess?.isRemote?.()===true;
    return doc.documentElement.dataset.wfAccountState==='ready'&&state?.authenticated===true&&state.currentAccount?.status==='active'&&
      uuid(state.workspaceId)&&uuid(state.userId)&&state.currentAccount.id===state.userId&&
      state.currentAccount.sessionVersion===state.sessionVersion&&state.currentAccount.role===state.role&&
      !!access?.currentAccount&&access.currentAccount.status==='active'&&
      (remote?access.currentAccount.id===state.userId&&access.currentAccount.sessionVersion===state.sessionVersion:
        access.currentAccount.role==='owner'&&state.currentAccount.role==='owner');
  }
  function scope(){const c=cloud(),a=root.WFAccountAccess?.service?.getSnapshot?.()?.currentAccount;return JSON.stringify([authenticated(),c?.workspaceId,c?.userId,c?.authGeneration,c?.sessionVersion,a?.id,a?.sessionVersion,a?.role]);}
  function state(){return {authenticated:authenticated(),available:authenticated()&&root.isSecureContext&&typeof root.navigator.geolocation?.getCurrentPosition==='function',recipientLabel:word('recipient',ui.language())};}
  function icon(){const svg=ui.icon('location');svg.classList.add('wf-location-icon');return svg;}
  function action(text,fn,cls='wf-location-button'){const button=make('button',cls,text);button.type='button';button.addEventListener('click',fn);return button;}
  function date(value,lang){return new Intl.DateTimeFormat(lang,{numberingSystem:'latn',dateStyle:'medium',timeStyle:'short'}).format(new Date(value));}
  function validLocation(value){
    return value&&typeof value.latitude==='number'&&Number.isFinite(value.latitude)&&Math.abs(value.latitude)<=90&&
      typeof value.longitude==='number'&&Number.isFinite(value.longitude)&&Math.abs(value.longitude)<=180&&
      typeof value.accuracy==='number'&&Number.isFinite(value.accuracy)&&value.accuracy>=0&&value.accuracy<=40100000&&
      ['sampledAt','sharedAt','expiresAt'].every(key=>typeof value[key]==='string'&&Number.isFinite(Date.parse(value[key])))&&
      Object.entries(value.address||{}).every(([key,text])=>Object.hasOwn(limits,key)&&typeof text==='string'&&Array.from(text).length<=limits[key]);
  }
  const validClock=value=>typeof value==='string'&&Number.isFinite(Date.parse(value));
  function anchor(view,value){view.anchor={serverMs:Date.parse(value),monotonicMs:performance.now()};}
  function serverNow(view){return view.anchor?view.anchor.serverMs+Math.max(0,performance.now()-view.anchor.monotonicMs):NaN;}
  function draftAge(view){return view.capture?view.capture.age+Math.max(0,performance.now()-view.capture.monotonicMs,Date.now()-view.capture.wallMs):Infinity;}
  function validMine(value){return value&&validClock(value.serverCheckedAt)&&Number.isSafeInteger(value.generation)&&value.generation>=0&&(value.location===null||validLocation(value.location));}
  function details(location,lang,preview=false){
    const card=make('section','wf-location-card'),heading=make('h3','',word(preview?'preview':'saved',lang)),dl=make('dl','wf-location-facts');
    const add=(key,value)=>{const line=make('div');line.append(make('dt','',word(key,lang)),make('dd','',value));dl.append(line);};
    add('coordinates',location.latitude.toFixed(6)+', '+location.longitude.toFixed(6));
    add('accuracy','± '+new Intl.NumberFormat(lang,{numberingSystem:'latn',maximumFractionDigits:0}).format(location.accuracy)+' '+word('meters',lang));
    add('sampled',date(location.sampledAt,lang));if(location.expiresAt)add('expires',date(location.expiresAt,lang));
    for(const key of Object.keys(limits))if(location.address?.[key])add(key,location.address[key]);
    card.append(heading,dl);return card;
  }
  function close(){active?.dialog.dismiss();}
  function mount(button){
    if(!button||mounted.has(button))return;mounted.set(button,true);button.type='button';button.dataset.wfLocationShare='';button.setAttribute('aria-haspopup','dialog');button.classList.add('wf-location-trigger');
    button.replaceChildren(icon(),make('span','',word('title',ui.language())));button.addEventListener('click',()=>open(button));
  }
  function open(trigger){
    if(active)return;
    const lang=ui.language(),t=key=>word(key,lang),initial=scope(),view={kind:'share',lang,initial,serial:0,generation:null,location:null,draft:null,fields:{},busy:false};
    active=view;
    const dialog=ui.dialog(trigger,'wfLocationShare',lang,t('close'),()=>{
      if(active===view)active=null;view.serial++;view.abort?.abort();clearInterval(view.timer);view.draft=null;view.location=null;
      for(const input of Object.values(view.fields))input.value='';
    });view.dialog=dialog;dialog.node.classList.add('wf-location-dialog');dialog.title.textContent=t('title');
    const live=()=>active===view&&scope()===initial&&authenticated();
    const guard=()=>{if(!live())throw Object.assign(new Error('SESSION_CHANGED'),{local:true});};
    const request=(name,data={})=>root.WFCloud.request(name,data,{assertAuthorized:guard});
    const intro=make('p','wf-device-description',t('intro')),recipient=make('p','wf-location-recipient',t('recipient')),status=make('p','wf-location-feedback');status.setAttribute('role','status');
    const current=make('div','wf-location-current'),preview=make('div','wf-location-preview');
    const capture=action(t('capture'),acquire),refresh=action(t('refresh'),()=>load()),revoke=action(t('revoke'),remove),send=action(t('send'),share,'wf-location-button wf-location-primary');
    capture.dataset.locationAction='capture';refresh.dataset.locationAction='refresh';revoke.dataset.locationAction='revoke';send.dataset.locationAction='send';
    const captureActions=make('div','wf-location-actions');captureActions.append(capture,refresh);
    const form=make('fieldset','wf-location-address'),legend=make('legend','',t('address'));form.append(legend);
    for(const [key,limit]of Object.entries(limits)){
      const label=make('label','wf-location-field',t(key)),input=make(key==='details'?'textarea':'input');
      if(key!=='details')input.type='text';else input.rows=2;
      input.name=key;input.maxLength=limit;input.autocomplete='off';input.dir='auto';input.dataset.locationAddress=key;
      input.addEventListener('input',()=>{if(view.draft)view.draft.requestId=null;});label.append(input);form.append(label);view.fields[key]=input;
    }
    const lookup=action(t('lookup'),lookupCity),lookupHelp=make('p','wf-location-help',t('lookupHelp')),privacy=make('a','wf-location-privacy',t('privacy'));
    lookup.dataset.locationAction='lookup';privacy.href='https://www.bigdatacloud.com/privacy-and-cookie-policy';privacy.target='_blank';privacy.rel='noopener noreferrer';
    const source=make('p','wf-location-help',t('source')),footer=make('div','wf-location-actions');footer.append(send,revoke);
    dialog.panel.append(intro,recipient,current,captureActions,preview,lookupHelp,lookup,privacy,form,source,footer,status);
    function controls(){
      const ready=live()&&view.generation!==null;
      capture.disabled=!ready||view.busy||!state().available;refresh.disabled=view.busy;
      send.hidden=!view.draft;send.disabled=!ready||view.busy||!view.draft;
      lookup.hidden=!view.draft;lookup.disabled=!ready||view.busy||!view.draft;
      lookupHelp.hidden=privacy.hidden=!view.draft;form.hidden=!view.draft;form.disabled=view.busy;
      revoke.hidden=!view.location;revoke.disabled=!ready||view.busy;
      dialog.node.setAttribute('aria-busy',String(view.busy));
    }
    function showSaved(){current.replaceChildren();if(view.location&&Date.parse(view.location.expiresAt)>serverNow(view))current.append(details(view.location,lang));else{view.location=null;current.append(make('p','wf-location-help',t('empty')));}controls();}
    async function load(){
      if(view.busy||!live())return;const ticket=++view.serial;view.busy=true;view.draft=null;view.capture=null;preview.replaceChildren();for(const input of Object.values(view.fields))input.value='';status.textContent=t('loading');controls();
      try{const result=await request('location.mine');if(!live()||ticket!==view.serial)return;if(!validMine(result))throw Error('INVALID_RESPONSE');anchor(view,result.serverCheckedAt);view.generation=result.generation;view.location=result.location;status.textContent='';showSaved();}
      catch{if(live()&&ticket===view.serial){view.generation=null;view.location=null;current.replaceChildren();status.textContent=t('failed');}}
      finally{if(live()&&ticket===view.serial){view.busy=false;controls();}}
    }
    function acquire(){
      if(!live()||view.busy||view.generation===null||!state().available)return;
      const ticket=++view.serial;view.busy=true;view.draft=null;preview.replaceChildren();for(const input of Object.values(view.fields))input.value='';status.textContent=t('waiting');controls();
      const fail=code=>{if(!live()||ticket!==view.serial)return;view.busy=false;status.textContent=t(code===1?'denied':code===3?'timeout':'failed');controls();};
      try{root.navigator.geolocation.getCurrentPosition(position=>{
        if(!live()||ticket!==view.serial)return;
        const {latitude,longitude,accuracy}=position.coords||{},sampledAt=Number(position.timestamp);
        if(!Number.isFinite(latitude)||Math.abs(latitude)>90||!Number.isFinite(longitude)||Math.abs(longitude)>180||!Number.isFinite(accuracy)||accuracy<0||accuracy>40100000||!Number.isFinite(sampledAt)||Math.abs(Date.now()-sampledAt)>60000){fail(3);return;}
        const age=Math.max(0,Date.now()-sampledAt),projected=serverNow(view)-age;if(!Number.isFinite(projected)){fail(3);return;}
        view.capture={monotonicMs:performance.now(),wallMs:Date.now(),age};
        view.draft={latitude,longitude,accuracy,sampledAt:new Date(Math.floor(projected)).toISOString(),requestId:null};view.busy=false;
        preview.replaceChildren(details(view.draft,lang,true));status.textContent=t('fresh');controls();
      },error=>fail(error?.code),{enableHighAccuracy:true,maximumAge:0,timeout:15000});}catch{fail();}
    }
    async function lookupCity(){
      if(!live()||view.busy||!view.draft)return;
      // This free endpoint permits only a newly acquired position from this client.
      if(draftAge(view)>60000){status.textContent=t('stale');return;}
      const draft=view.draft,ticket=++view.serial;view.busy=true;status.textContent=t('lookupBusy');controls();
      const abort=new AbortController();view.abort=abort;const deadline=setTimeout(()=>abort.abort(),8000);
      try{
        const url=new URL('https://api.bigdatacloud.net/data/reverse-geocode-client');
        url.searchParams.set('latitude',String(draft.latitude));url.searchParams.set('longitude',String(draft.longitude));url.searchParams.set('localityLanguage',lang);
        const response=await root.fetch(url.href,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:abort.signal});
        if(!response.ok)throw Error();const result=await response.json();
        if(!live()||ticket!==view.serial||view.draft!==draft)return;
        if(result.lookupSource!=='coordinates'||typeof result.latitude!=='number'||typeof result.longitude!=='number'||!Number.isFinite(result.latitude)||!Number.isFinite(result.longitude)||Math.abs(result.latitude-draft.latitude)>0.00001||Math.abs(result.longitude-draft.longitude)>0.00001)throw Error();
        const values={country:result.countryName,region:result.principalSubdivision,city:result.city,district:result.locality||result.localityName,postalCode:result.postcode};
        for(const [key,value]of Object.entries(values))if(typeof value==='string')view.fields[key].value=Array.from(value.trim()).slice(0,limits[key]).join('');
        draft.requestId=null;status.textContent=t('lookupDone');
      }catch{if(live()&&ticket===view.serial)status.textContent=t('failed');}
      finally{clearTimeout(deadline);if(view.abort===abort)view.abort=null;if(live()&&ticket===view.serial){view.busy=false;controls();}}
    }
    async function share(){
      if(!live()||view.busy||!view.draft||view.generation===null)return;
      if(draftAge(view)>300000){view.draft=null;preview.replaceChildren();status.textContent=t('stale');controls();return;}
      const draft=view.draft;draft.requestId||=root.crypto.randomUUID();
      const address=Object.fromEntries(Object.entries(view.fields).map(([key,input])=>[key,input.value.trim()]).filter(([,value])=>value));
      const ticket=++view.serial;view.busy=true;status.textContent=t('sending');controls();
      try{
        const result=await request('location.share',{...draft,generation:view.generation,address});
        if(!live()||ticket!==view.serial)return;if(!validMine(result)||!result.location)throw Error('INVALID_RESPONSE');
        anchor(view,result.serverCheckedAt);view.location=result.location;view.generation=result.generation;view.draft=null;preview.replaceChildren();for(const input of Object.values(view.fields))input.value='';showSaved();status.textContent=t('sent');
      }catch(error){if(live()&&ticket===view.serial){view.draft=null;preview.replaceChildren();view.generation=null;for(const input of Object.values(view.fields))input.value='';status.textContent=t(error?.code==='CONFLICT'?'conflict':'uncertain');}}
      finally{if(live()&&ticket===view.serial){view.busy=false;controls();}}
    }
    async function remove(){
      if(!live()||view.busy||view.generation===null)return;
      const ticket=++view.serial;view.busy=true;status.textContent=t('loading');controls();
      try{const result=await request('location.revoke',{generation:view.generation});if(!live()||ticket!==view.serial)return;if(!validMine(result)||result.location!==null)throw Error('INVALID_RESPONSE');anchor(view,result.serverCheckedAt);view.generation=result.generation;view.location=null;view.draft=null;preview.replaceChildren();for(const input of Object.values(view.fields))input.value='';showSaved();status.textContent=t('revoked');}
      catch(error){if(live()&&ticket===view.serial)status.textContent=t(error?.code==='CONFLICT'?'conflict':'uncertain');}
      finally{if(live()&&ticket===view.serial){view.busy=false;controls();}}
    }
    controls();
    if(!authenticated()){status.textContent=t('signin');return;}
    if(!state().available)status.textContent=t('unsupported');
    load();view.timer=setInterval(()=>{
      if(!live()){dialog.dismiss();return;}
      if(view.location&&Date.parse(view.location.expiresAt)<=serverNow(view))showSaved();
      if(!view.busy&&view.draft&&draftAge(view)>300000){view.draft=null;preview.replaceChildren();status.textContent=t('stale');controls();}
    },10000);
  }
  function openList({request,workspaceId,companyName='',language=ui.language(),trigger,guard:externalGuard}={}){
    if(active||!uuid(workspaceId)||typeof request!=='function')return;
    const lang=ui.language(language),t=key=>word(key,lang),view={kind:'list',lang,serial:0,rows:[],offset:0,total:0,externalGuard};active=view;
    const dialog=ui.dialog(trigger,'wfSharedLocations',lang,t('close'),()=>{if(active===view)active=null;view.serial++;view.rows=[];clearInterval(view.timer);doc.removeEventListener('visibilitychange',visibility);});view.dialog=dialog;dialog.node.classList.add('wf-location-dialog');dialog.title.textContent=t('list');
    const summary=make('p','wf-location-recipient',companyName),intro=make('p','wf-device-description',t('listHelp')),status=make('p','wf-location-feedback');status.setAttribute('role','status');
    const items=make('div','wf-location-list'),pages=make('nav','wf-location-actions'),previous=action(t('previous'),()=>load(Math.max(0,view.offset-40))),next=action(t('next'),()=>load(view.offset+40)),refresh=action(t('refresh'),()=>load(view.offset)),count=make('span','wf-location-page');pages.append(previous,count,next);
    dialog.panel.append(summary,intro,refresh,items,pages,status);const live=()=>active===view&&dialog.node.isConnected;
    function render(){
      items.replaceChildren();const rows=view.rows.filter(row=>Date.parse(row.expiresAt)>serverNow(view));
      for(const row of rows){
        const card=details(row,lang),heading=card.querySelector('h3');heading.textContent=row.name||row.username||row.accountId;
        if(row.name&&row.username)heading.after(make('p','wf-location-help',row.username));
        const map=make('a','wf-location-map',t('map'));map.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(row.latitude+','+row.longitude);map.target='_blank';map.rel='noopener noreferrer';
        card.append(make('p','wf-location-help',t('source')),map);items.append(card);
      }
      if(!rows.length)items.append(make('p','wf-location-help',t('none')));
      previous.disabled=view.offset===0;next.disabled=view.offset+40>=view.total;pages.hidden=!view.total;
      count.textContent=view.total?String(view.offset+1)+'–'+String(Math.min(view.offset+view.rows.length,view.total))+' / '+String(view.total):'';
    }
    async function load(offset){
      if(view.busy||!live()||doc.visibilityState!=='visible')return;
      const ticket=++view.serial;view.busy=true;view.offset=offset;view.rows=[];view.loaded=false;items.replaceChildren();pages.hidden=true;status.textContent=t('loading');refresh.disabled=previous.disabled=next.disabled=true;
      try{externalGuard?.();const result=await request({offset});externalGuard?.();if(!live()||ticket!==view.serial)return;
        if(result?.workspaceId!==workspaceId||result.offset!==offset||!validClock(result.serverCheckedAt)||!Number.isSafeInteger(result.total)||result.total<0||!Array.isArray(result.items)||result.items.length>40||!result.items.every(row=>uuid(row.accountId)&&validLocation(row)))throw Error('INVALID_RESPONSE');
        anchor(view,result.serverCheckedAt);view.rows=result.items;view.total=result.total;view.loaded=true;status.textContent='';render();
      }catch{if(live()&&ticket===view.serial){view.rows=[];items.replaceChildren();status.textContent=t('failed');}}
      finally{if(live()&&ticket===view.serial){view.busy=false;refresh.disabled=false;}}
    }
    function visibility(){
      if(!live())return;
      if(doc.visibilityState==='visible')load(view.offset);
      else{view.serial++;view.busy=false;view.loaded=false;view.rows=[];items.replaceChildren();pages.hidden=true;}
    }
    doc.addEventListener('visibilitychange',visibility);
    view.timer=setInterval(()=>{if(live()&&doc.visibilityState==='visible'){try{externalGuard?.();load(view.offset);}catch{dialog.dismiss();}}},15000);load(0);
    return {close:()=>dialog.dismiss()};
  }
  function canOpenDeviceSettings(){
    const account=root.WFAccountAccess?.service?.getSnapshot?.()?.currentAccount;
    return doc.documentElement.dataset.wfAccountState==='ready'&&account?.status==='active';
  }
  function closeDeviceSettings(){
    if(!deviceView)return;
    if(active&&deviceView.dialog.node.contains(active.dialog.node))close();
    const permissions=deviceView.dialog.node.querySelector('#wfAppPermissions[open]');
    if(permissions)permissions.close();
    deviceView.dialog.dismiss();
  }
  function openDeviceSettings(trigger){
    if(!canOpenDeviceSettings())return false;
    if(deviceView)return true;
    const lang=ui.language(),initial=scope(),dialog=ui.dialog(trigger,'wfDevicePrivacy',lang,word('close',lang),()=>{deviceView=null;});
    dialog.title.textContent=word('device',lang);
    deviceView={dialog,initial};
    const tools=make('div','wf-device-privacy-actions');
    const accounting=root.WFBusinessApp==='accounting'||doc.documentElement.dataset.markApp==='accounting';
    if(!accounting&&root.WFAppPermissions){
      const permissions=make('button');root.WFAppPermissions.mount?.(permissions);tools.append(permissions);
    }
    if(authenticated()){
      if(!accounting){const sharing=make('button');mount(sharing);tools.append(sharing);}
      if(cloud().currentAccount.role==='owner'){
        const list=action('',()=>{
          if(!authenticated()||scope()!==initial||cloud().currentAccount.role!=='owner')return;
          const workspaceId=cloud().workspaceId;
          const guard=()=>{if(!authenticated()||scope()!==initial||cloud().currentAccount?.role!=='owner')throw Object.assign(new Error('SESSION_CHANGED'),{local:true});};
          openList({request:data=>root.WFCloud.request('location.list',data,{assertAuthorized:guard}),workspaceId,trigger:list,guard});
        });
        list.classList.add('wf-location-owner-list');list.setAttribute('aria-haspopup','dialog');
        list.append(icon(),make('span','',word('list',lang)));tools.append(list);
      }
    }
    root.WOWLanguage?.mount(dialog.panel,true,dialog.dismiss);
    if(tools.childElementCount)dialog.panel.append(tools);
    return true;
  }
  function refreshTools(){
    const tabs=doc.querySelector('#page-settings .tabs');
    if(tabs&&!settingsCard){
      const button=action('',()=>{if(root.WFAccountAccess?.can?.('settings.view')!==false)openDeviceSettings(button);},'tab-btn');
      button.id='wf-settings-tab-device-privacy';button.dataset.wfPermission='settings.view';
      button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','wfDevicePrivacy');
      const label=make('span'),description=make('small','wf-settings-card-description');
      label.id='wf-settings-label-device-privacy';button.setAttribute('aria-labelledby',label.id);
      description.id='wf-settings-description-device-privacy';button.setAttribute('aria-describedby',description.id);
      const symbol=make('span','wf-ui-icon');symbol.setAttribute('aria-hidden','true');symbol.append(ui.icon('settings'));
      button.append(symbol,label,description);
      const appearance=tabs.querySelector('[onclick*="appearance"]');
      if(appearance)appearance.after(button);else tabs.append(button);
      settingsCard={button,label,description};
    }
    if(settingsCard){
      settingsCard.label.textContent=word('device',ui.language());
      settingsCard.description.textContent=word(root.WFBusinessApp==='accounting'||doc.documentElement.dataset.markApp==='accounting'?'deviceLanguage':'deviceDescription',ui.language());
      settingsCard.button.hidden=!canOpenDeviceSettings()||root.WFAccountAccess?.can?.('settings.view')===false;
    }
    for(const button of doc.querySelectorAll('[data-wf-location-share]')){if(!mounted.has(button))mount(button);else button.querySelector('span').textContent=word('title',ui.language());}
  }
  function identityChanged(){
    if(deviceView&&(!canOpenDeviceSettings()||deviceView.initial!==scope()))closeDeviceSettings();
    if(active?.kind==='share'&&active.initial!==scope())close();
    else if(active?.kind==='list')try{active.externalGuard?.();}catch{close();}
    refreshTools();
  }
  function closeAll(){closeDeviceSettings();close();}
  root.addEventListener('wf-cloud-session-change',identityChanged);root.addEventListener('wf-account-access-change',identityChanged);
  root.addEventListener('pagehide',closeAll);root.addEventListener('hashchange',closeAll);root.addEventListener('popstate',closeAll);
  new MutationObserver(()=>{closeAll();refreshTools();}).observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});
  root.WFLocationShare=Object.freeze({mount,open,openList,close,state,openDeviceSettings,canOpenDeviceSettings,
    deviceLabel:language=>word('device',ui.language(language)),label:language=>word('list',ui.language(language))});
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',refreshTools,{once:true});else refreshTools();
})(window);
