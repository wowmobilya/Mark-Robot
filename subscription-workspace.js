/* Shared signed-in subscription and company controls for WOW business apps. */
(function(root){
  'use strict';
  const doc=root.document,html=doc.documentElement;
  const management=root.WFAndroidEdition?.management===true;
  const surface=management?'management':root.WFMarkChatApp?'chat':root.WFBusinessApp||root.WFWorkspaceUI;
  const applications=['showroom','chat','accounting'];
  if(surface==='mark')applications.unshift('mark');
  if(!management&&!applications.includes(surface)||root.WFSubscriptionWorkspace)return;
  const languages=['ar','en','tr','fr','ru'];
  const lang=()=>languages.includes(html.lang)?html.lang:'ar';
  const words={
    staffLogin:['الدخول','Login','Giriş','Identité','Вход'],
    staffJob:['الوظيفة','Job','Görev','Poste','Работа'],
    staffAccess:['الصلاحيات','Access','Yetkiler','Accès','Права'],
    staffReview:['المراجعة','Review','Özet','Résumé','Итог'],
    conversation:['الشات والتنبيهات','Chat and alerts','Sohbet ve bildirimler','Discussion et alertes','Чат и уведомления'],
    people:['الفريق','Team','Ekip','Équipe','Команда'],
    planLink:['الاشتراك','Plan','Abonelik','Abonnement','Подписка'],
    accessPlan:['التطبيقات والخدمات','Apps and services','Uygulamalar ve hizmetler','Applications et services','Приложения и сервисы'],
    team:['الفريق والأجهزة','Team and devices','Ekip ve cihazlar','Équipe et appareils','Команда и устройства'],
    accounting:['المحاسبة','Accounting','Muhasebe','Comptabilité','Бухгалтерия'],
    showroom:['المعرض','Showroom','Mağaza','Ventes','Магазин'],
    alerts:['تنبيهات واو شات التلقائية','Automatic WOW Chat alerts','Otomatik WOW Chat bildirimleri','Alertes automatiques WOW Chat','Автоуведомления WOW Chat'],
    chat:['الشات','Chat','Sohbet','Discussion','Чат'],
    company:['إدارة التطبيقات','Manage apps','Uygulamaları yönet','Gérer les applications','Управление приложениями'],
    adminBadge:['مدير الشركة','Company admin','Şirket yöneticisi','Admin de l’entreprise','Администратор компании'],
    adminHint:['مالك الشركة الموثّق','Verified company owner','Doğrulanmış şirket sahibi','Propriétaire vérifié','Подтверждённый владелец компании'],
    title:['اشتراك الشركة','Company subscription','Şirket aboneliği','Abonnement de l’entreprise','Подписка компании'],
    details:['الباقة وطلبات الوصول','Plan and access requests','Plan ve erişim istekleri','Forfait et demandes d’accès','Тариф и заявки на доступ'],
    shared:['حساب واحد لتطبيقات الشركة حسب صلاحياتك.','One account for company apps, based on your permissions.','Şirket uygulamalarında izinlerinize göre tek hesap.','Un seul compte pour les applications selon vos droits.','Один аккаунт для приложений компании с учётом ваших прав.'],
    users:['الموظفون والصلاحيات','Employees and permissions','Çalışanlar ve izinler','Employés et autorisations','Сотрудники и права'],
    add:['إضافة موظف','Add employee','Çalışan ekle','Ajouter un employé','Добавить сотрудника'],
    devices:['أجهزة العاملين','Employee devices','Çalışan cihazları','Appareils des employés','Устройства сотрудников'],
    pair:['ربط جهاز بحساب موجود','Link a device to an existing account','Mevcut hesaba cihaz bağla','Associer un appareil à un compte existant','Привязать устройство к аккаунту'],
    account:['اختر حسابك أو حساب موظف','Choose your account or an employee','Kendinizi veya bir çalışanı seçin','Choisissez votre compte ou un employé','Выберите себя или сотрудника'],
    guide:['حدّد الحساب ثم أنشئ الرمز وامسحه من التطبيق على الجهاز الجديد. لا تشاركه مع شخص آخر. يتحقّق الخادم من حدّ أجهزة الباقة عند الربط.','Choose the account, create a code and scan it in the app on the new device. Keep it private. The server checks the device limit when linking.','Hesabı seçin, kodu oluşturun ve yeni cihazdaki uygulamadan tarayın. Kodu gizli tutun. Sunucu bağlarken cihaz sınırını kontrol eder.','Sélectionnez le compte et créez un code à scanner dans l’application du nouvel appareil. Gardez-le privé. Le serveur vérifie la limite d’appareils à la connexion.','Выберите аккаунт, создайте код и отсканируйте его в приложении на новом устройстве. Не передавайте код другим. Сервер проверит лимит устройств при привязке.'],
    quota:['تم بلوغ حد الأجهزة في الباقة.','Your plan’s device limit has been reached.','Plandaki cihaz sınırına ulaşıldı.','Limite d’appareils atteinte.','Достигнут лимит устройств.'],
    app:['التطبيق','Application','Uygulama','Application','Приложение'],
    active:['الاشتراك فعّال','Active subscription','Abonelik etkin','Abonnement actif','Подписка активна'],
    inactive:['الاشتراك غير فعّال','Inactive subscription','Abonelik etkin değil','Abonnement inactif','Подписка неактивна'],
    expires:['تاريخ الانتهاء','Expiration date','Bitiş tarihi','Date d’expiration','Дата окончания'],
    granted:['لديك صلاحية الوصول','You have access','Erişim izniniz var','Vous avez accès','Доступ разрешён'],
    missing:['ليس لديك وصول لهذا التطبيق','No access to this app','Bu uygulamaya erişiminiz yok','Aucun accès à cette application','Нет доступа к приложению'],
    access:['طلب الوصول','Request access','Erişim iste','Demander l’accès','Запросить доступ'],
    renew:['طلب تجديد الاشتراك','Request renewal','Yenileme iste','Demander le renouvellement','Запросить продление'],
    history:['طلباتي','My requests','İsteklerim','Mes demandes','Мои заявки'],
    pending:['قيد المراجعة','Under review','İnceleniyor','En attente','На рассмотрении'],
    approved:['تمت الموافقة','Approved','Onaylandı','Approuvée','Одобрено'],
    rejected:['مرفوض','Rejected','Reddedildi','Refusée','Отклонено'],
    confirm:['إرسال الطلب','Send request','İstek gönder','Envoyer la demande','Отправить заявку'],
    cancel:['إلغاء','Cancel','İptal','Annuler','Отмена'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    back:['رجوع','Back','Geri','Retour','Назад'],
    note:['يُرسل الطلب للمراجعة فقط. لن يُخصم أي مبلغ عند الإرسال.','Sending a request for review does not charge you.','İstek onaya gönderilir. Gönderim için ücret alınmaz.','L’envoi de cette demande pour examen est sans frais.','Заявка отправляется на рассмотрение без списания средств.'],
    loading:['جارٍ التحقق…','Checking…','Kontrol ediliyor…','Vérification…','Проверка…'],
    sending:['جارٍ الإرسال…','Sending…','Gönderiliyor…','Envoi…','Отправка…'],
    refresh:['تحديث الحالة','Refresh status','Durumu yenile','Actualiser','Обновить статус'],
    unavailable:['تعذّر التحقق من الاشتراك. أعد المحاولة عند الاتصال.','Could not verify the subscription. Retry when connected.','Abonelik doğrulanamadı. Bağlandığınızda yeniden deneyin.','Abonnement non vérifié. Réessayez une fois connecté.','Не удалось проверить подписку. Повторите при подключении.'],
    unknown:['تعذّر تأكيد الإرسال. حدّث الحالة للتحقق من طلبك.','Delivery is uncertain. Refresh to check your request.','Gönderim doğrulanamadı. İsteğinizi kontrol etmek için yenileyin.','Envoi incertain. Actualisez pour vérifier votre demande.','Отправка не подтверждена. Обновите статус заявки.'],
    slow:['طلبات كثيرة. أعد المحاولة لاحقًا.','Too many requests. Please try again later.','Çok fazla istek. Daha sonra tekrar deneyin.','Trop de demandes. Réessayez plus tard.','Слишком много заявок. Повторите позже.'],
    discard:['هل تريد تجاهل التعديلات غير المحفوظة؟','Discard unsaved changes?','Kaydedilmemiş değişiklikler silinsin mi?','Abandonner les modifications ?','Отменить несохранённые изменения?']
  };
  const teamText={
    personAdded:['تمت إضافة الموظف','Employee added','Çalışan eklendi','Employé ajouté','Сотрудник добавлен'],
    reviewEmployee:['عرض الحساب','View account','Hesabı aç','Voir le compte','Открыть запись'],
    inviteEmployee:['دعوة الموظف','Invite employee','Çalışanı davet et','Inviter l’employé','Пригласить сотрудника'],
    company:['تطبيقات الشركة','Company apps','Şirket uygulamaları','Applications de l’entreprise','Приложения компании'],
    myApps:['التطبيقات','Apps','Uygulamalar','Applications','Приложения'],
    thisPhone:['مثبّت على الهاتف','Installed on this phone','Telefonda yüklü','Installées sur ce téléphone','Установлено на телефоне'],
    installed:['مثبّت','Installed','Yüklü','Installée','Установлено'],
    phoneMissing:['غير مثبّت','Not installed','Yüklü değil','Non installée','Не установлено'],
    untrusted:['تعذّر التحقّق من النسخة','Could not verify this copy','Sürüm doğrulanamadı','Version non vérifiée','Не удалось проверить версию'],
    downloadApp:['تنزيل','Download','İndir','Télécharger','Скачать'],
    openApp:['فتح','Open','Aç','Ouvrir','Открыть'],
    newer:['تحديث متاح','Update available','Güncelleme var','Mise à jour disponible','Доступно обновление'],
    localNewer:['نسخة الجهاز أحدث','Device version is newer','Cihaz sürümü daha yeni','Version locale plus récente','Версия на устройстве новее'],
    installedNow:['تم التثبيت','Installed successfully','Yükleme tamamlandı','Installation réussie','Установлено успешно'],
    updatedNow:['تم التحديث','Updated successfully','Güncelleme tamamlandı','Mise à jour réussie','Обновлено успешно'],
    availableVersion:['المتاح','Available','Mevcut','Disponible','Доступно'],
    latest:['محدّث','Up to date','Güncel','À jour','Обновлено'],
    noVersion:['تعذّر فحص التحديث','Update check unavailable','Güncelleme denetlenemedi','Vérification impossible','Не удалось проверить обновление'],
    transferCheck:['جارٍ الفحص','Checking','Denetleniyor','Vérification','Проверка'],
    transferLoad:['جارٍ التنزيل','Downloading','İndiriliyor','Téléchargement','Загрузка'],
    transferVerify:['فحص الملف','Verifying file','Dosya doğrulanıyor','Vérification du fichier','Проверка файла'],
    transferReady:['جاهز للتثبيت','Ready to install','Yüklemeye hazır','Prêt à installer','Готово к установке'],
    transferInstall:['تثبيت','Install','Yükle','Installer','Установить'],
    transferRetry:['إعادة المحاولة','Retry','Tekrar dene','Réessayer','Повторить'],
    transferFailed:['تعذّر التنزيل','Download failed','İndirilemedi','Échec du téléchargement','Сбой загрузки'],
    transferActive:['قيد التنفيذ','In progress','Devam ediyor','En cours','В процессе'],
    transferHint:['اضغط «تحديث» لكل برنامج تريده. يمكنك تنزيل أكثر من تحديث معًا، ثم تثبيت كل برنامج على حدة.','Tap Update for each app you want. Downloads can run together. Install each separately.','İstediğiniz her uygulamada Güncelle’ye dokunun. Aynı anda indirip ayrı ayrı yükleyebilirsiniz.','Touchez Mettre à jour pour chaque app souhaitée. Les téléchargements peuvent être simultanés. Installez les apps séparément.','Нажмите «Обновить» у нужных приложений. Обновления загружаются одновременно, а устанавливаются по отдельности.'],
    updateNow:['تحديث','Update','Güncelle','Mettre à jour','Обновить'],
    checkApps:['التحقق من التطبيقات','Check apps','Uygulamaları denetle','Vérifier les applications','Проверить приложения'],
    checkFailed:['تعذّر التحقق. اضغط زر التحديث.','Could not check. Tap refresh.','Kontrol edilemedi. Yenileyin.','Échec de vérification. Actualisez.','Ошибка проверки. Обновите список.'],
    tryAgainApp:['تعذّر الفتح. أعد المحاولة.','Could not open. Try again.','Açılamadı. Tekrar deneyin.','Ouverture impossible. Réessayez.','Не удалось открыть. Повторите попытку.'],
    setupHelp:['اضغط «تنزيل» ثم ثبّت التطبيق. عند عودتك سيظهر زر «فتح».','Tap Download and install the app. When you return, tap Open.','İndir’e dokunup yükleyin. Dönünce Aç’a dokunun.','Touchez Télécharger et installez l’application. À votre retour, touchez Ouvrir.','Нажмите «Скачать» и установите приложение. Вернувшись, нажмите «Открыть».'],
    pair:['رمز دخول الموظف','Employee sign-in QR','Çalışan giriş kodu','QR de connexion employé','QR-код сотрудника'],
    pickEmployee:['اختر الموظف','Choose an employee','Çalışanı seçin','Choisir un employé','Выберите сотрудника'],
    noStaff:['أضف موظفًا نشطًا أولًا.','Add an active employee first.','Önce etkin bir çalışan ekleyin.','Ajoutez un employé actif.','Сначала добавьте активного сотрудника.'],
    oneCode:['اختر الموظف ونوع هاتفه. إذا ظهرت عدة تطبيقات للآيفون، اختر التطبيق المطلوب.','Select the employee and phone type. If several iPhone apps appear, choose one.','Çalışanı ve telefon türünü seçin. Birden çok iPhone uygulaması görünürse birini seçin.','Choisissez le salarié et le type de téléphone. Si plusieurs apps iPhone apparaissent, choisissez-en une.','Выберите сотрудника и тип телефона. Если для iPhone доступно несколько приложений, выберите одно.'],
  };
  const t=key=>(management&&teamText[key]||words[key])[languages.indexOf(lang())];
  const name=app=>app===surface&&root.WFAndroidEdition?root.WFAndroidEdition.name():app==='mark'?(globalThis.WOWChatBrand?.standalone?(lang()==='ar'?'واو روبوت':'WOW Robot'):(lang()==='ar'?'مارك روبوت':'Mark Robot')):app==='chat'?'WOW CHAT':
    root.WFBusinessRoutes?.name(app)||(app==='showroom'?'WOW Sales':'WOW Accounting');
  const paths={
    checkList:'M10 6h11M10 12h11M10 18h11M3 5l1.5 1.5L7 4M3 11l1.5 1.5L7 10M3 17l1.5 1.5L7 16',
    apps:'M4 3h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1V4q0-1 1-1Zm11 0h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1V4q0-1 1-1ZM4 14h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1v-5q0-1 1-1Zm11 0h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1v-5q0-1 1-1Z',
    install:'M12 3v12m-5-5 5 5 5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3',
    openApp:'M14 4h6v6m0-6L10 14M10 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4',
    mail:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM3 7l9 6 9-6',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
    background:'M7 6H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3M15 6h2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-3M22 10v4M12 5l-4 7h5l-4 7',
    leave:'M13 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8M10 12h11m-5-5 5 5-5 5',
    bell:'M6 9a6 6 0 0 1 12 0c0 6 3 6 3 8H3c0-2 3-2 3-8M10 20a2.4 2.4 0 0 0 4 0',
    messages:'M4 20v-4a7 7 0 0 1-1-4V9a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v3a6 6 0 0 1-6 6H8l-4 2Zm4-12h8m-8 5h5',
    sliders:'M3 6h10m4 0h4M3 12h3m4 0h11M3 18h10m4 0h4M17 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    scan:'M3 9V5q0-2 2-2h4m6 0h4q2 0 2 2v4m0 6v4q0 2-2 2h-4m-6 0H5q-2 0-2-2v-4m4-8h3v3H7zm7 0h3v3h-3zM7 14h3v3H7zm7 1h1m2 2h.1',
    device:'M9 3h6q3 0 3 3v12q0 3-3 3H9q-3 0-3-3V6q0-3 3-3ZM11 17h2',
    card:'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18M7 15h3',
    verified:'M4 12l5 5L20 6',
    refresh:'M20 9a8 8 0 0 0-14-2L3 10m0-6v6h6m-5 5a8 8 0 0 0 14 2l3-3m0 6v-6h-6',
    users:'M3 20v-2a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v2M13 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M18 5a3 3 0 0 1 0 6m0 3q4 0 4 6',
    close:'M6 6l12 12M6 18 18 6',add:'M12 5v14M5 12h14',yes:'m4 12 5 5L20 6',back:'M20 12H4m7-7-7 7 7 7'
  };
  function node(tag,cls,text){
    const el=doc.createElement(tag);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  }
  function icon(id){
    const mark=node('span','wf-sub-icon');
    mark.setAttribute('aria-hidden','true');
    mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>';
    return mark;
  }
  function button(key,path,onClick,compact=false){
    const el=node('button','wf-sub-button');el.type='button';el.dataset.command=key;
    el.append(icon(path));el.onclick=onClick;
    if(compact){el.title=t(key);el.setAttribute('aria-label',t(key));}
    else el.append(node('span','',t(key)));
    return el;
  }
  function session(worker=false){
    const access=root.WFAccountAccess,client=access?.service;
    if(!access?.isRemote?.()||html.dataset.wfAccountState!=='ready'||!client?.request)return null;
    const state=client.getSnapshot(),actor=state.currentAccount;
    if(actor?.bookAccess==='second'||actor?.bookAccess==='none')return null;
    if(!(state.authenticated||worker===true&&state.offlineVerified&&root.WFProductionSync)||state.mode!=='remote'||!state.workspaceId||!actor?.id||state.userId!==actor.id||
      actor.status!=='active'||!actor.role||actor.role==='customer')return null;
    if(management&&(actor.role!=='owner'||state.offlineVerified||root.navigator.onLine===false))return null;
    return {client,actor,workspaceId:state.workspaceId,
      key:JSON.stringify([state.workspaceId,actor.id,actor.role,actor.sessionVersion,worker===true?actor.offlineApps:state.authGeneration])};
  }
  function canManage(){
    const access=root.WFAccountAccess;
    return (!management||session()?.actor.role==='owner')&&!!root.WFAccounts?.mountCompany&&access.can('accounts.edit')&&access.can('settings.view')&&access.appAllowed(surface);
  }
  const date=value=>value&&Number.isFinite(Date.parse(value))?
    new Intl.DateTimeFormat(lang(),{numberingSystem:'latn',dateStyle:'medium'}).format(new Date(value)):'';
  let live=null;
  function open(app=surface,showDevices=false,initialGroup=''){
    const context=session();
    const companyHome=management&&app===surface&&!showDevices;
    const activated=!management||root.WFAccountAccess.appAllowed(surface);
    // Before activation the owner can only review or request this package.
    const choices=activated?applications:[surface];
    if(management&&activated&&app===surface){
      const current=doc.querySelector('.mk-workspace-choice[aria-pressed=true]')?.dataset.workspace;
      app=choices.includes(current)&&root.WFAccountAccess.appAllowed(current)?current:
        ['accounting','showroom','chat'].find(id=>root.WFAccountAccess.appAllowed(id))||'accounting';
    }
    if(!context||!choices.includes(app)||root.WFAccountAccess.isRevalidating())return false;
    if(live)return showDevices===true&&context.actor.role==='owner'&&live.reviewDevices();
    const title=management&&activated?'company':'title';
    const {client,workspaceId,actor,key}=context;
    const section=management&&activated;
    const origin=doc.activeElement;
    const dialog=node(section?'section':'dialog',section?'wf-owner-section':'wf-sub-dialog');
    if(section)dialog.setAttribute('role','region');
    let parked=[];
    dialog.id='wfSubscriptionDialog';dialog.setAttribute('aria-labelledby','wfSubHeading');
    const header=node('header','wf-sub-head'),heading=node('h2','',t(title));
    heading.id='wfSubHeading';heading.tabIndex=-1;
    const body=node('div','wf-sub-body'),slot=node('div','wf-sub-slot'),summary=node('section','wf-sub-summary');
    const feedback=node('p','wf-sub-feedback'),controls=node('div','wf-sub-actions'),log=node('div','wf-sub-history');
    feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
    let accountDispose,ownerJoin,timer,request,orderMail,writing=false,review='',snapshot=null;
    const stop=new AbortController();
    const current=()=>dialog.hasAttribute('open')&&session()?.key===key&&(!management||root.WFAccountAccess.appAllowed(surface)===activated);
    const valid=()=>current()&&!root.WFAccountAccess.isRevalidating();
    function dispose(){
      if(stop.signal.aborted)return;
      stop.abort();clearTimeout(timer);request?.abort();accountDispose?.();ownerJoin?.dispose();memberApps?.dispose();
      if(section){
        dialog.removeAttribute('open');
        for(const host of parked)host.removeAttribute('inert');
        doc.documentElement.removeAttribute('data-owner-section');
      }else dialog.close();
      dialog.remove();live=null;
      if(section&&origin?.isConnected&&!doc.hidden)origin.focus?.({preventScroll:true});
    }
    async function leave(close){
      if(orderMail?.saving()||accountDispose&&root.WFAccounts?.saving)return;
      if(dialog.dataset.team==='rules'&&accountDispose?.keepOpen?.())return;
      if((close||!accountDispose)&&orderMail?.dirty()){
        orderMail.pause();
        if(!await root.WFDialog?.confirm(t('discard'))||!current()||orderMail.saving())return;
      }
      if(dialog.dataset.team==='alerts'){
        if(slot.querySelector('[data-status=saving]'))return;
        if(slot.querySelector('[data-ca-label=discard]:not([hidden])')&&
          (!await root.WFDialog?.confirm(t('discard'))||!current()||dialog.dataset.team!=='alerts'))return;
      }else if(accountDispose&&!['devices','rules'].includes(dialog.dataset.team)&&root.WFAccounts.hasUnsavedChanges()){
        if(root.WFAccounts.getSettingsActions()?.busy||!await root.WFDialog?.confirm(t('discard'))||!current())return;
      }
      if(close||!accountDispose||management&&showDevices===true&&dialog.dataset.team==='devices'){dispose();return;}
      accountDispose();accountDispose=null;slot.hidden=true;body.hidden=false;dialog.removeAttribute('data-team');
      heading.textContent=t(title);back.hidden=!section;heading.focus();orderMail?.resume();load(!!snapshot);
    }
    function pairing(employeeId){
      if(actor.role!=='owner'||!root.WFCompanyJoin?.mountPairing)return null;
      const person=node('select'),label=node('label','wf-sub-picker'),card=node('div','wf-sub-pair');
      const warning=node('p','wf-sub-feedback');warning.setAttribute('role','status');
      const accounts=()=>[actor,...(client.getSnapshot().accounts||[]).filter(a=>a.id!==actor.id)]
        .filter(a=>a.status==='active'&&a.role!=='customer'&&(a.role!=='owner'||a.id===actor.id)&&
          (!a.expiresAt||Date.parse(a.expiresAt)>Date.now()));
      if(management)person.add(new Option(t('pickEmployee'),''));
      for(const a of accounts())if(!management||a.role!=='owner')person.add(new Option(a.name+' · @'+a.username,a.id));
      if(management&&employeeId&&[...person.options].some(o=>o.value===employeeId))person.value=employeeId;
      label.append(node('span','',t(management?'pickEmployee':'account')),person);
      card.dataset.sensitive='';
      const empty=management&&person.options.length===1;
      person.disabled=empty;
      slot.append(label,node('p','wf-sub-guide',t(empty?'noStaff':management?'oneCode':'guide')),card,warning);
      if(empty)slot.append(button('add','add',()=>{leave(false);team('add');}));
      const lifetime=new AbortController();
      function choose(){
        card.replaceChildren();warning.textContent='';
        const account=accounts().find(a=>a.id===person.value);
        if(!account)return;
        const mount=node('div');card.append(mount);
        const stillSelected=()=>mount.isConnected&&!doc.hidden&&person.value===account.id&&
          accounts().some(a=>a.id===account.id&&a.sessionVersion===account.sessionVersion&&a.role===account.role);
        const pairingClient={
          getSnapshot:()=>client.getSnapshot(),
          subscribe:listener=>client.subscribe?.(listener),
          async issueTeamPairing(accountId){
            assertAuthorizedForOwner(stillSelected);
            if(accountId!==account.id)throw Error('INVALID_ACCOUNT');
            const result=await client.issueTeamPairing(accountId);
            assertAuthorizedForOwner(stillSelected);
            return result;
          },
          async devices(accountId){
            assertAuthorizedForOwner(stillSelected);
            if(accountId!==account.id)throw Error('INVALID_ACCOUNT');
            const result=await client.devices(account.id);
            assertAuthorizedForOwner(stillSelected);
            return result;
          },
          async request(action,data,options={}){
          try{
            if(action!=='device.issuePairing'||data?.accountId!==account.id)throw Error('INVALID_ACCOUNT');
            const check=()=>{
              assertAuthorizedForOwner(()=>stillSelected()&&!lifetime.signal.aborted&&!options.signal?.aborted);
              options.assertAuthorized?.();
            };
            check();
            const result=await client.request(action,{accountId:account.id},{
              signal:options.signal||lifetime.signal,assertAuthorized:check});
            check();
            const url=root.WFCompanyJoin.readPairing(result.url,new URL('/',root.location.origin));
            if(!url||url!==result.url||new URL(url).origin!==root.location.origin)throw Error('INVALID_RESPONSE');
            const encoded=new URL(url).hash.slice('#wf-device-pair='.length);
            const proof=JSON.parse(root.atob(encoded.replace(/-/g,'+').replace(/_/g,'/')));
            if(proof.workspaceId!==workspaceId||proof.userId!==account.id)throw Error('INVALID_RESPONSE');
            warning.textContent='';return {url};
          }catch(error){
            if(stillSelected()&&error.code==='DEVICE_LIMIT_REACHED')warning.textContent=t('quota');
            if(stillSelected()&&error.code==='DEVICE_SINGLE_ONLY')warning.textContent=root.WFWorkerDevices?.singleMessage()||t('devices');
            throw error;
          }
        }};
        root.WFCompanyJoin.mountPairing({container:mount,client:pairingClient,account,lang:lang(),
          reviewEmployee:kind=>stillSelected()&&reviewInvitation(kind,account.id)});
      }
      person.onchange=choose;choose();
      doc.addEventListener('visibilitychange',()=>{if(doc.hidden)choose();},{signal:lifetime.signal});
      const revision=client.getSnapshot().revision;
      root.addEventListener('wf-cloud-session-change',()=>{if(current()&&client.getSnapshot().revision!==revision)dispose();},{signal:lifetime.signal});
      return ()=>{lifetime.abort();slot.replaceChildren();};
    }
    // Use Chat's own form, eligibility response and revision checks. Never infer
    // grants from an installed package, or send a workspace or identity in the body.
    const alertSources=()=>['accounting','showroom'].filter(id=>root.WFAccountAccess.appAllowed(id));
    const mayConfigureAlerts=()=>section&&actor.role==='owner'&&!!root.WFChatAutomation?.item&&
      canManage()&&root.WFAccountAccess.appAllowed('chat')&&root.WFAccountAccess.can('chat.view')===true&&alertSources().length>0;
    let alertButton,alertScope;
    function alerts(){
      if(!mayConfigureAlerts())return null;
      const sources=alertSources();
      alertScope=sources.join('|');
      const active=()=>valid()&&mayConfigureAlerts()&&alertScope===alertSources().join('|');
      async function saveAlert(rule,options){
        const {signal,assertAuthorized}=options;
        let saved;
        try{saved=await client.request('chat.automation.set',rule,options);}
        catch(error){
          // A transport failure can hide a committed write. Read once under
          // the same owner and grants. Never resend or forward the draft.
          if(error?.code!=='NETWORK'||error.status||signal.aborted||root.navigator.onLine===false)throw error;
          assertAuthorized();
          saved=await client.request('chat.automation.get',{appId:rule.appId,event:rule.event},options);
        }
        assertAuthorized();
        // SQL advances the revision once and sorts IDs by UUID, not by tap order.
        if(saved?.revision!==rule.revision+1||
          ['appId','event','enabled','notify','message'].some(key=>saved[key]!==rule[key])||
          !Array.isArray(saved.people)||!Array.isArray(saved.recipients)||saved.recipients.length!==rule.recipients.length||
          !rule.recipients.every(id=>saved.recipients.includes(id)&&saved.people.some(person=>person?.id===id)))
          throw Error('CONFLICT');
        return saved;
      }
      const api={
        getSession:()=>client.getSnapshot(),isRevalidating:()=>root.WFAccountAccess.isRevalidating(),
        can:permission=>permission==='chat.view'&&active(),
        request:(action,data,{signal})=>{
          const authorize=()=>assertAuthorizedForOwner(()=>active()&&d.open&&!signal.aborted&&
            ['chat.automation.get','chat.automation.set'].includes(action)&&sources.includes(data.appId));
          authorize();
          const options={signal,assertAuthorized:authorize};
          return action==='chat.automation.set'?saveAlert(data,options):client.request(action,data,options);
        }
      };
      // The owner section already owns Back, focus, scrolling and safe areas.
      const frame=node('div','wf-chat-settings-page'),d=node('section','wf-chat-settings-panel');
      frame.style.cssText='display:contents;--mark-chat-action:var(--sub-accent);--mark-chat-on-action:white;--settings-line:var(--sub-line);--wf-chat-surface:var(--card)';
      const form=node('div','wf-chat-settings-form');
      const entry=root.WFChatAutomation.item({api,active,language:lang,panel:()=>({dialog:()=>({d,body:form})})});
      if(!entry)return null;
      d.open=true;d.close=dispose;
      d.append(form);frame.append(d);slot.replaceChildren(frame);
      entry.onSelect();
      // The shared form starts on Accounting. A showroom-only owner should
      // land directly on the permitted tab, without a denied network request.
      if(sources.length===1){
        const tabs=form.querySelector('.ca-apps');
        const only=sources[0]==='accounting'?0:1;
        if(tabs?.children.length===2){
          tabs.children[1-only].hidden=true;
          tabs.style.gridTemplateColumns='minmax(0,1fr)';
          if(only===1)queueMicrotask(()=>{if(d.open&&active())tabs.children[only].click();});
        }
      }
      return ()=>{d.open=false;d.dispatchEvent(new Event('close'));frame.remove();};
    }
    // Only a deliberate action on the failed invitation can leave its picker.
    // Push notifications still use reviewDevices and never interrupt a draft.
    function reviewInvitation(kind,employeeId){
      if(!section||!valid()||!canManage()||actor.role!=='owner'||!accountDispose||
         dialog.dataset.team!=='pair'||!['devices','details'].includes(kind)||writing||review||
         orderMail?.dirty()||orderMail?.saving()||root.WFAccounts.hasUnsavedChanges()||
         (kind==='devices'&&!root.WFWorkerDevices?.available()))return false;
      const destination=kind==='devices'?'devices':'users';
      accountDispose();accountDispose=null;
      team(destination,employeeId);
      if(!accountDispose)team('pair');
      return dialog.dataset.team===destination;
    }
    function employeeSaved(id){
      if(!section||!valid()||!canManage()||dialog.dataset.team!=='add'||!accountDispose)return false;
      const getEmployee=()=>client.getSnapshot().accounts?.find(a=>a.id===id&&a.id!==actor.id&&
        a.status==='active'&&!['owner','customer'].includes(a.role));
      const saved=getEmployee(),tools=body.querySelector('.wf-sub-team');
      if(!saved||!tools)return false;
      leave(false);
      if(accountDispose||body.hidden||!current())return false;
      body.querySelector('.wf-staff-receipt')?.remove();
      const card=node('section','wf-staff-receipt'),info=node('div'),actions=node('div','wf-staff-next');
      card.tabIndex=-1;info.setAttribute('role','status');
      const name=node('bdi','',saved.name);name.dir='auto';
      info.append(node('strong','',t('personAdded')),name,node('bdi','wf-staff-login','@'+saved.username));
      function visit(mode){
        if(!valid()||!canManage()||accountDispose)return;
        const employee=getEmployee();
        if(!employee||employee.sessionVersion!==saved.sessionVersion||employee.username!==saved.username){
          card.remove();heading.focus();return;
        }
        team(mode,id);
      }
      if(root.WFCompanyJoin?.mountPairing&&(!saved.expiresAt||Date.parse(saved.expiresAt)>Date.now()))
        actions.append(button('inviteEmployee','scan',()=>visit('pair')));
      actions.append(button('reviewEmployee','users',()=>visit('users')));
      card.append(icon('yes'),info,actions);tools.before(card);body.scrollTop=0;
      card.focus({preventScroll:true});card.scrollIntoView({block:'nearest',behavior:'instant'});
      root.WFNavigationMotion?.reveal?.(card);
      return true;
    }
    let syncVisibleStaff;
    const rulesAllowed=()=>section&&showDevices!==true&&actor.role==='owner'&&valid()&&canManage()&&
      !stop.signal.aborted&&!client.getSnapshot().offlineVerified&&!!root.WOWRewardRules;
    function team(mode,employeeId){
      if(!valid()||!canManage()||accountDispose||writing||orderMail?.saving())return;
      if(mode==='rules'&&!rulesAllowed())return;
      orderMail?.pause();
      if(mode==='rules'){
        const active=()=>rulesAllowed()&&dialog.dataset.team==='rules'&&!slot.hidden&&body.hidden;
        accountDispose=root.WOWRewardRules.mount({slot,language:lang(),active,back:()=>leave(false),
          request:(action,params,signal)=>{
            const guard=()=>active()&&!signal.aborted&&['rules','saveRules','recordEvent'].includes(action);
            assertAuthorizedForOwner(guard);
            return client.request('workerRewards.'+action,params,{authenticated:true,signal,
              assertAuthorized:()=>assertAuthorizedForOwner(guard)});
          }});
      }else if(mode==='devices'){
        if(actor.role!=='owner')return;
        accountDispose=root.WFWorkerDevices?.mount({slot,client,key,icon,button,t,employeeId});
      }else accountDispose=mode==='alerts'?alerts():mode==='pair'?pairing(employeeId):root.WFAccounts.mountCompany(slot,{
        employeeId,addEmployee:mode==='add',onEmployeeCreated:section&&mode==='add'?employeeSaved:null
      });
      if(!accountDispose){feedback.textContent=t('unavailable');return;}
      body.querySelector('.wf-staff-receipt')?.remove();
      const invites=body.querySelector('.wf-company-join-owner');if(invites)invites.open=false;
      clearTimeout(timer);request?.abort();review='';body.hidden=true;slot.hidden=false;
      dialog.dataset.team=mode;
      heading.textContent=mode==='rules'?root.WOWRewardRules.title(lang()):t(['pair','devices','alerts'].includes(mode)?mode:'users');
      back.hidden=false;
      // The first form announcement ran while its host was still hidden.
      if(mode==='add')syncVisibleStaff?.();
      slot.scrollTop=0;heading.focus();
      if(mode==='add'){
        // The editor was mounted in a hidden slot. Focus once it is visible.
        const nameField=slot.querySelector('#wfAccount-name');
        if(nameField)nameField.focus({preventScroll:true});
        else slot.querySelector('#wfAccountsAdd')?.click();
      }
    }
    const back=button('back','back',()=>leave(false),true);back.hidden=!section;
    const close=button('close','close',()=>leave(true),true);
    if(section)header.append(back,heading);else header.append(back,heading,close);dialog.append(header,body,slot);slot.hidden=true;
    const picker=node('label','wf-sub-picker'),select=node('select');
    for(const id of choices)select.add(new Option(name(id),id,false,id===app));
    picker.append(node('span','',t('app')),select);
    const refresh=button('refresh','refresh',()=>{orderMail?.resume();load();},true);
    const line=node('div','wf-sub-selection');line.append(picker,refresh);
    const identity=node('div','wf-sub-identity');identity.append(icon('card'),node('bdi','',actor.name||actor.username),node('small','',t('shared')));
    const logos=management&&root.WFManagementDashboard?.artwork;
    const appLogo=logos&&node('img');
    if(appLogo){
      appLogo.alt='';appLogo.src=logos[app]||root.WFAndroidEdition.icon;
      identity.firstChild.replaceWith(appLogo);
    }
    const enhanced=management&&activated&&choices.length===3&&logos;
    let appStrip,showStatus;
    const plan=node('section','wf-sub-plan-card');
    function syncApps(){
      if(!appStrip)return;
      for(const item of appStrip.children){
        item.setAttribute('aria-pressed',String(item.dataset.plan===app));
        item.disabled=writing;
      }
    }
    if(enhanced){
      dialog.dataset.appManager='';
      appStrip=node('div','wf-sub-app-strip');
      appStrip.setAttribute('role','group');appStrip.setAttribute('aria-label',t('app'));
      for(const id of ['accounting','showroom','chat']){
        const tile=node('button'),img=node('img');
        tile.type='button';tile.dataset.plan=id;img.alt='';img.src=logos[id];
        tile.append(img,node('span','',t(id)),icon('yes'));
        tile.onclick=()=>{
          if(!valid()||writing||accountDispose||app===id)return;
          select.value=id;select.onchange();
        };
        appStrip.append(tile);
      }
      syncApps();
      picker.hidden=true;
      line.prepend(node('h3','',t('title')));
      plan.setAttribute('aria-label',t('title'));
      plan.append(line,appStrip,summary,feedback,controls,log);
      body.append(identity,plan);
    }else body.append(identity,line,summary,feedback,controls,log);
    // A device notification opens only the approval screen. Back closes it,
    // so no status or reward controls should start requests behind that screen.
    if(management&&activated&&actor.role==='owner'&&showDevices!==true&&root.WOWStatusSettings){
      const buildStatus=()=>root.WOWStatusSettings.create({language:lang(),current:valid,signal:stop.signal,
        requestRewards:(action,params)=>{
          assertAuthorized();
          if(!['notice','enable'].includes(action))throw Error('ACCESS_DENIED');
          return client.request('workerRewards.'+action,params,{authenticated:true,signal:stop.signal,assertAuthorized});
        },
        request:(action,params)=>client.request('chat.status.'+action,params,{signal:stop.signal,assertAuthorized})});
      if(enhanced&&app!=='chat'){
        const host=node('div','wf-owner-status-slot');
        body.append(host);
        showStatus=()=>{
          if(!valid()||stop.signal.aborted)return;
          host.replaceWith(buildStatus());
          showStatus=null;
        };
      }else identity.after(buildStatus());
    }
    if(management&&activated&&actor.role==='owner'&&showDevices!==true&&root.WOWCustomerAutomation){
      const allowed=()=>valid()&&!stop.signal.aborted&&!body.hidden&&client.getSnapshot().offlineVerified!==true;
      root.WOWCustomerAutomation.mount({body,lang:lang(),icon,signal:stop.signal,active:allowed,
        api:{request:(action,data)=>{
          assertAuthorized();
          if(!allowed()||!['customerAutomation.get','customerAutomation.set'].includes(action))throw Error('ACCESS_DENIED');
          return client.request(action,{...data,workspaceId},{signal:stop.signal,assertAuthorized:()=>{
            if(!allowed())throw Error('ACCESS_DENIED');
          }});
        }}});
    }
    const rewards=root.WFWorkerRewardEntry?.launchButton();
    if(activated&&rewards)body.append(rewards);
    if(activated&&!management)root.WFPieceworkWorker?.mount(body,stop.signal);
    doc.body.append(dialog);
    const managerAvailable=canManage();
    let rulesEntry;
    if(managerAvailable){
      const manage=node('div','wf-sub-team');
      manage.append(button('add','add',()=>team('add')),button('users','users',()=>team('users')));
      if(actor.role==='owner'&&root.WFCompanyJoin?.mountPairing)
        manage.append(button('pair',enhanced?'scan':'device',()=>team('pair')));
      if(actor.role==='owner'&&root.WFWorkerDevices)
        manage.append(button('devices','device',()=>team('devices')));
      if(enhanced){
        manage.setAttribute('role','group');manage.setAttribute('aria-label',t('team'));
        identity.after(node('h3','wf-sub-team-label',t('team')),manage);
      }else body.append(manage);
      if(section&&showDevices!==true&&actor.role==='owner'&&root.WOWRewardRules){
        rulesEntry=root.WOWRewardRules.entry(lang(),()=>team('rules'));
        manage.after(rulesEntry);
      }
      if(section&&root.WFChatAutomation?.item&&showDevices!==true){
        alertButton=button('alerts','messages',()=>team('alerts'));
        alertButton.hidden=!mayConfigureAlerts();
        manage.after(alertButton);
      }
      if(actor.role==='owner')ownerJoin=root.WFCompanyJoin?.mountOwner({container:body,client,base:new URL('/',root.location.href),lang:lang()});
    }
    function check(){
      if(!current()||(!root.WFAccountAccess.isRevalidating()&&managerAvailable!==canManage()))dispose();
      else if(orderMail&&!root.WFAccountAccess.appAllowed('showroom'))dispose();
      else if(alertButton){
        alertButton.hidden=!mayConfigureAlerts();
        if(dialog.dataset.team==='alerts'&&(alertButton.hidden||alertScope!==alertSources().join('|')))dispose();
      }
    }
    function assertAuthorized(){
      if(!valid())throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
    }
    let memberApps;
    if(managerAvailable&&actor.role==='owner'&&root.WFMemberApps){
      const host=node('div','wf-sub-member-apps');
      if(enhanced)plan.after(host);else body.querySelector('.wf-sub-team').before(host);
      memberApps=root.WFMemberApps.mount({host,workspaceId,language:lang(),owner:true,current,
        request:(action,params,guard)=>client.request(action,{...params,workspaceId},{signal:stop.signal,
          assertAuthorized:()=>assertAuthorizedForOwner(guard)})});
    }
    function assertAuthorizedForOwner(guard){
      assertAuthorized();
      if(actor.role!=='owner'||!canManage()||guard&&!guard())throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
    }
    function schedule(){
      clearTimeout(timer);
      if(!doc.hidden&&!accountDispose&&!review&&!writing&&current())
        timer=setTimeout(()=>load(true),60000);
    }
    function actions(){
      controls.replaceChildren();
      if(!snapshot)return;
      if(review){
        const title=node('strong','',t(review)+' · '+name(app));
        const confirm=button('confirm','yes',send);
        controls.append(title,node('p','',t('note')),button('cancel','close',()=>{
          const key=review;review='';actions();schedule();
          controls.querySelector('[data-command="'+key+'"]')?.focus();
        }),confirm);confirm.focus();return;
      }
      const waiting=kind=>snapshot.requests.some(row=>row.kind===kind&&row.state==='pending');
      for(const kind of snapshot.subscription.hasAccess?['renew']:['access','renew']){
        if(waiting(kind))continue;
        controls.append(button(kind,kind==='access'?'add':'refresh',()=>{
          if(!valid()||writing||request||!snapshot)return;
          clearTimeout(timer);review=kind;actions();
        }));
      }
    }
    function draw(data){
      const sub=data?.subscription;
      if(!sub||typeof sub.active!=='boolean'||typeof sub.hasAccess!=='boolean'||!Array.isArray(data.requests))
        throw Error('INVALID_RESPONSE');
      const rows=data.requests.filter(row=>row?.app===app&&['renew','access'].includes(row.kind)&&
        ['pending','approved','rejected'].includes(row.state));
      snapshot={subscription:sub,requests:rows};
      if(enhanced)summary.dataset.state=sub.active&&sub.hasAccess?'ok':'review';
      const title=node('strong','',t(sub.active?'active':'inactive'));
      summary.replaceChildren(title);
      if(typeof sub.plan==='string'&&sub.plan.trim())summary.append(node('bdi','wf-sub-plan',sub.plan));
      summary.append(node('span','',t(sub.hasAccess?'granted':'missing')));
      const expires=date(sub.expiresAt);if(expires)summary.append(node('span','',t('expires')+' · '+expires));
      log.replaceChildren();if(rows.length)log.append(node('h3','',t('history')));
      for(const row of rows){
        const item=node('div','wf-sub-row');
        item.append(node('span','',t(row.kind)),node('strong','',t(row.state)),
          node('time','',date(row.reviewedAt||row.createdAt)));
        log.append(item);
      }
      feedback.textContent='';actions();
    }
    function reset(message){
      snapshot=null;review='';feedback.textContent=message;controls.replaceChildren();summary.replaceChildren();log.replaceChildren();
    }
    async function load(background=false){
      if(!valid()||writing||accountDispose)return;
      if(background)orderMail?.refresh();
      clearTimeout(timer);request?.abort();
      const flight=request=new AbortController(),target=app;
      const focused=controls.contains(doc.activeElement)?doc.activeElement.dataset.command:null;
      refresh.disabled=true;
      if(!background)reset(t('loading'));
      else controls.inert=true;
      try{
        const result=await client.request('subscription.status',{workspaceId,app:target},{signal:flight.signal,assertAuthorized});
        if(!valid()||request!==flight)return;
        draw(result);
      }catch(error){
        if(current()&&request===flight)reset(t(error.code==='RATE_LIMITED'?'slow':'unavailable'));
      }finally{
        if(request===flight){
          request=null;refresh.disabled=false;controls.inert=false;
          if(focused)controls.querySelector('[data-command="'+focused+'"]')?.focus({preventScroll:true});
          if(snapshot)schedule();
        }
      }
    }
    async function send(){
      if(!valid()||writing||request||!snapshot||!review)return;
      const kind=review,target=app;
      writing=true;select.disabled=refresh.disabled=true;syncApps();reset(t('sending'));
      try{
        const result=await client.request('subscription.request',{app:target,kind,workspaceId,requestId:root.crypto.randomUUID()},
          {signal:stop.signal,assertAuthorized});
        if(!valid())return;
        if(!result?.id||!['pending','approved','rejected'].includes(result.state))throw Error('INVALID_RESPONSE');
        feedback.textContent=t(kind)+' · '+t(result.state);
        writing=false;await load(true);
      }catch(error){
        if(!current())return;
        if(error.code==='RATE_LIMITED')feedback.textContent=t('slow');
        else{
          // A connection loss can occur after commit. Read the user's requests;
          // never send a second write automatically or assume it failed.
          writing=false;await load(true);
          if(current()&&app===target&&!snapshot?.requests.some(row=>row.kind===kind&&row.state==='pending')&&
            error.code!=='ACCESS_ALREADY_GRANTED')feedback.textContent=t('unknown');
        }
      }finally{
        writing=false;select.disabled=refresh.disabled=false;syncApps();
        if(current()&&!accountDispose)(appStrip?.querySelector('[aria-pressed=true]')||select).focus({preventScroll:true});
      }
    }
    select.onchange=()=>{if(!writing&&choices.includes(select.value)){app=select.value;syncApps();if(appLogo)appLogo.src=logos[app]||root.WFAndroidEdition.icon;load();}};
    function reviewDevices(){
      if(!valid()||actor.role!=='owner'||!managerAvailable||!canManage())return false;
      if(dialog.dataset.team==='devices'){
        root.WFWorkerDevices?.refresh();
        return true;
      }
      // Don't discard a pairing, a pending save or an account draft when a push arrives.
      if(accountDispose||writing||review||orderMail?.dirty()||orderMail?.saving()){
        root.WFWorkerDevices?.refresh();
        return false;
      }
      team('devices');
      return dialog.dataset.team==='devices';
    }
    live={dispose,check,reviewDevices};
    if(section){
      // Navigate inside the owner app. Keep the previous page and its scroll position intact.
      parked=[...doc.querySelectorAll('.page.active,#sidebar,#mkWork,.wf-worker-notice')]
        .filter(host=>!host.closest('[inert]')&&!host.contains(dialog));
      for(const host of parked)host.setAttribute('inert','');
      doc.documentElement.dataset.ownerSection='open';
      dialog.setAttribute('open','');
      doc.addEventListener('keydown',event=>{
        if(event.key!=='Escape'||event.defaultPrevented||doc.querySelector('dialog[open],.modal-ov.open,.delete-modal-ov.open'))return;
        event.preventDefault();event.stopImmediatePropagation();leave(false);
      },{signal:stop.signal});
    }else{
      dialog.oncancel=event=>{event.preventDefault();leave(!accountDispose);};
      dialog.onclose=dispose;
      dialog.showModal();
    }
    heading.focus({preventScroll:true});
    if(managerAvailable&&actor.role==='owner'&&root.WFAccountAccess.appAllowed('showroom')&&!client.getSnapshot().offlineVerified){
      const allowed=()=>current()&&!client.getSnapshot().offlineVerified&&root.WFAccountAccess.appAllowed('showroom');
      orderMail=root.WFOrderMail?.mount({host:body.querySelector('.wf-sub-team'),workspaceId,language:lang(),icon,signal:stop.signal,
        current:allowed,request:(action,params,guard)=>client.request(action,{...params,workspaceId},{signal:stop.signal,
          assertAuthorized:()=>assertAuthorizedForOwner(()=>allowed()&&!body.hidden&&(!guard||guard()))})});
    }
    let refreshPhone;
    function phoneApps(port){
      const panel=node('div','wf-phone-apps'),rows=new Map(),note=node('p','wf-phone-feedback');
      const summary=node('div','wf-phone-summary'),count=node('bdi','','—');
      const logo=node('img','wf-phone-brand'),total=node('div','wf-phone-total'),progress=node('progress');
      logo.src='/assets/wow-furniture-logo.svg';logo.alt='WOW FURNITURE';
      logo.width=94;logo.height=44;
      total.setAttribute('role','status');total.setAttribute('aria-atomic','true');
      progress.hidden=true;progress.setAttribute('aria-hidden','true');
      const checked=node('small','wf-phone-version');checked.hidden=true;
      total.append(node('strong','',t('thisPhone')),count,progress,checked);
      const check=button('checkApps','refresh',e=>{if(e.isTrusted)refreshPhone();},true);
      note.setAttribute('role','status');count.dir='ltr';
      summary.append(logo,total,check);panel.append(summary);
      let responseTimer,pending='',attempts=0,versionCheck,refreshQueued=false;
      const reportedChanges=new Set(),updateStates=new Map();
      function summaryVersions(){
        const states=[...updateStates.values()];
        const latest=states.filter(state=>state==='latest').length;
        const remaining=states.filter(state=>state==='newer').length;
        const unavailable=states.filter(state=>state==='noVersion').length;
        checked.hidden=!states.length;
        checked.textContent=[
          latest&&t('latest')+' '+latest,remaining&&t('newer')+' '+remaining,
          unavailable&&t('noVersion')+' '+unavailable
        ].filter(Boolean).join(' · ');
      }
      const feeds={
        chat:['/wow-chat-updates/current.json','wowchat'],
        accounting:['/business-updates/accounting.json','markaccounting'],
        showroom:['/business-updates/showroom.json','markshowroom'],
        management:['/wow-management-updates/current.json','wowmanagement']
      };
      // Installation is independent from update metadata. Keep Open available even on a slow connection.
      // Only new native Management builds advertise this protocol. A gesture
      // selects one immutable offer. Polling is read-only and never retries a download.
      const offers=new Map();
      const hint=node('div','wf-phone-feedback wf-transfer-guide');
      const help=node('span','',t('transferHint')),overview=node('span','wf-transfer-summary');
      hint.append(help,overview);
      const announcer=node('span','wf-transfer-notice');
      announcer.setAttribute('role','status');
      announcer.setAttribute('aria-atomic','true');
      hint.hidden=true;summary.after(hint,announcer);
      let parallel=false,watch=0,lastSnapshot=null,releaseSnapshot;
      // Keep the guide's footprint during transfers so that a second tap
      // lands on the app the owner chose, even as other downloads finish.
      function summarize(){
        hint.hidden=offers.size<2;
        const phases=[...offers.values()].map(item=>item.phase);
        const counts=[phases.filter(busyPhase).length,phases.filter(s=>s==='ready').length,phases.filter(s=>s==='failed').length];
        const key=counts.join('-');
        if(overview.dataset.counts===key)return;
        overview.dataset.counts=key;
        help.classList.toggle('wf-transfer-quiet',counts.some(Boolean));
        const labels=['transferActive','transferReady','transferFailed'];
        overview.replaceChildren();
        counts.forEach((count,i)=>{
          if(!count)return;
          const badge=node('span','',t(labels[i]));
          badge.append(node('bdi','',count));
          overview.append(badge);
        });
      }
      const busyPhase=phase=>phase==='confirming'||phase==='checking'||phase==='loading'||phase==='verifying';
      function draw(item,phase,pct=0){
        if(item.phase===phase&&item.pct===pct)return;
        const {button,caption,action,title}=item;
        const changed=item.phase!==phase;
        item.phase=phase;item.pct=pct;
        if(changed)summarize();
        const inflight=busyPhase(phase);
        const label=({confirming:'transferVerify',checking:'transferCheck',loading:'transferLoad',verifying:'transferVerify',
          ready:'transferReady',failed:'transferFailed'})[phase];
        const message=label?t(label):t('newer');
        const call=inflight?(phase==='loading'?pct+'%':'…'):t(phase==='ready'?'transferInstall':phase==='failed'?'transferRetry':'updateNow');
        if(item.message!==message){
          caption.firstChild.nodeValue=(item.id==='management'?title+' · ':'')+message+' ';
          const glyph=phase==='ready'?'verified':phase==='failed'?'refresh':'install';
          const shape=button.querySelector('.wf-sub-icon path');
          if(shape)shape.setAttribute('d',paths[glyph]);
          item.message=message;
        }
        action.textContent=call;
        button.dataset.phase=phase;
        if(phase==='ready'||phase==='failed'){
          announcer.textContent=title+' · '+message;
        }
        button.style.setProperty('--wf-transfer',String(pct/100));
        button.setAttribute('aria-label',[title,item.name,message,call].join(' · '));
        button.setAttribute('aria-busy',String(inflight));
        button.setAttribute('aria-disabled',String(inflight));
      }
      function syncTransfer(item){
        const job=lastSnapshot?.[item.id];
        if(job&&job.version===item.version&&job.hash===item.hash&&
           ['checking','loading','verifying','confirming','ready','failed'].includes(job.state)){
          // An older status read can arrive while a user retries a failed job.
          if(job.state==='failed'&&item.waitingUntil>Date.now())return;
          if(item.phase==='confirming'&&job.state==='ready'&&item.confirmUntil>Date.now())return;
          item.waitingUntil=0;
          draw(item,job.state,Number.isInteger(job.percent)?Math.min(100,Math.max(0,job.percent)):0);
        }
      }
      function poll(){
        clearTimeout(watch);watch=0;
        if(!parallel||!active()||!offers.size)return;
        try{port.postMessage('transfers');}catch{}
        schedule();
      }
      function schedule(){
        if(watch||!active()||!parallel)return;
        if([...offers.values()].some(item=>busyPhase(item.phase))){
          watch=setTimeout(()=>{
            watch=0;
            if(!active())return;
            for(const item of offers.values()){
              if(busyPhase(item.phase)&&Date.now()>item.expires)draw(item,'failed');
            }
            poll();
          },650);
        }
      }
      function select(item){
        if(busyPhase(item.phase))return;
        const now=Date.now();
        item.waitingUntil=now+1200;item.expires=now+12000;
        draw(item,'checking');
        try{port.postMessage(['update',item.id,item.version,item.hash].join(':'));}
        catch{draw(item,'failed');return;}
        schedule();
      }
      function updateButton(id){
        const control=node('button','wf-phone-upgrade');
        control.type='button';control.hidden=true;
        control.onclick=e=>{
          if(!e.isTrusted||!active()||pending||control.hidden||control.disabled)return;
          const item=offers.get(id);
          if(parallel&&item){
            if(item.phase!=='ready'){select(item);return;}
            // Keep polling for a late rejection (removed app, changed offer or missing file).
            // Installation always needs a separate trusted tap and the system prompt.
            if([...offers.values()].some(entry=>entry.phase==='confirming'))return;
            item.expires=Date.now()+12000;
            item.confirmUntil=Date.now()+600;
            draw(item,'confirming');
            try{port.postMessage(['install',id,item.version,item.hash].join(':'));}
            catch{draw(item,'ready',100);finish(t('checkFailed'));return;}
            schedule();
            return;
          }
          if(id==='management'){
            try{root.WowAppUpdatesPort.postMessage('check');}
            catch{finish(t('checkFailed'));}
          }else if(rows.get(id)?.command==='open')send('download:'+id);
        };
        return control;
      }
      const ownUpdate=updateButton('management');
      const ownState=node('small','wf-phone-version');ownState.hidden=true;
      panel.append(ownState);
      function cancelVersions(){
        updateStates.clear();summaryVersions();
        clearTimeout(watch);watch=0;offers.clear();lastSnapshot=null;hint.hidden=true;
        releaseSnapshot?.();announcer.textContent='';
        versionCheck?.abort();versionCheck=null;
        ownState.hidden=true;ownUpdate.hidden=true;ownUpdate.remove();
        for(const item of rows.values()){item.update.hidden=true;item.update.remove();}
      }
      async function verifyVersion(id,code,scan,snapshot){
        const item=rows.get(id),label=item?.state||ownState,offer=item?.update||ownUpdate;
        const [file,suffix]=feeds[id];
        const validScan=()=>versionCheck===scan&&active()&&(!item||item.command==='open');
        const current=id==='management'?root.WFAndroidEdition.name():t(id);
        try{
          const response=await root.fetch(file+'?check='+Date.now(),{
            cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:scan.signal
          });
          if(!response.ok||response.redirected||Number(response.headers.get('content-length'))>65536)throw Error();
          const info=await response.json();
          if(info?.packageName!=='tr.com.wowfurniture.'+suffix||!Number.isSafeInteger(info.versionCode)||info.versionCode<=0||
              !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(info.versionName)||!Number.isSafeInteger(info.size)||info.size<=0||
              !/^[0-9a-f]{64}$/i.test(info.sha256))throw Error();
          if(!validScan())return;
          const newer=info.versionCode>code;
          const state=newer?'newer':info.versionCode===code?'latest':'localNewer';
          updateStates.set(id,state);summaryVersions();
          const installed=item?.localName||null;
          if(item){
            if(!item.changed)label.textContent=t(state);
            else if(state!=='latest')label.textContent=t(item.changed)+' · '+t(state);
            item.detail.textContent=(installed?t('installed')+' '+installed+' · ':'')+t('availableVersion')+' '+info.versionName;
          }
          if(!newer)return;
          if(snapshot){
            await snapshot;
            if(!validScan())return;
            if(!lastSnapshot)throw Error();
          }
          const wording=(item?'':current+' · ')+t('newer')+' ';
          const line=node('span','',wording);line.append(node('bdi','',info.versionName));
          const action=node('strong','',t('updateNow'));
          offer.replaceChildren(icon('install'),line,action);
          delete offer.dataset.phase;offer.removeAttribute('aria-busy');offer.removeAttribute('aria-disabled');
          offer.style.removeProperty('--wf-transfer');
          offer.setAttribute('aria-label',[t('updateNow'),current,info.versionName].join(' · '));
          if(item)item.row.append(offer);else ownState.before(offer);
          offer.hidden=false;
          if(parallel){
            const entry={id,title:current,name:info.versionName,version:info.versionCode,hash:info.sha256.toLowerCase(),
              button:offer,caption:line,action,phase:'available',pct:0,expires:Date.now()+12000};
            offers.set(id,entry);syncTransfer(entry);summarize();schedule();
          }
        }catch{
          if(!validScan())return;
          updateStates.set(id,'noVersion');summaryVersions();
          label.textContent=(item?.changed?t(item.changed)+' · ':item?'':current+' · ')+t('noVersion');
          label.hidden=false;
        }
      }
      function checkVersions(data){
        cancelVersions();
        const scan=versionCheck=new AbortController(),checks=[];
        // A slow feed must not expose Update for another app that is already
        // downloading or ready. Read native state alongside the manifest requests.
        const snapshot=parallel?new Promise(resolve=>{
          const timer=setTimeout(()=>releaseSnapshot?.(),2200);
          releaseSnapshot=()=>{clearTimeout(timer);releaseSnapshot=null;resolve();};
          try{port.postMessage('transfers');}catch{releaseSnapshot();}
        }):null;
        for(const id of Object.keys(feeds)){
          const item=rows.get(id);
          if(item?item.command!=='open':!root.WowAppUpdatesPort?.postMessage)continue;
          const code=data.versions?.[id];
          if(!Number.isSafeInteger(code)||code<=0){
            if(item&&data.versions)item.state.textContent=t('noVersion');
            continue;
          }
          checks.push(verifyVersion(id,code,scan,snapshot));
        }
        const timer=setTimeout(()=>scan.abort(),6000);
        Promise.allSettled(checks).then(()=>{
          clearTimeout(timer);
          if(versionCheck===scan&&active())poll();
        });
      }
      const active=()=>!stop.signal.aborted&&valid()&&!doc.hidden&&!body.hidden&&
        !panel.parentElement?.hidden&&session()?.actor.role==='owner'&&canManage();
      function finish(message){
        clearTimeout(responseTimer);pending='';check.disabled=false;
        for(const entry of rows.values())entry.action.disabled=!entry.command;
        note.textContent=message;note.hidden=!message;
        if(refreshQueued){refreshQueued=false;queueMicrotask(()=>refreshPhone?.());}
      }
      function send(command){
        if(!active()||pending)return;
        pending=command;check.disabled=true;
        for(const entry of rows.values())entry.action.disabled=true;
        responseTimer=setTimeout(()=>{
          if(command==='status'&&attempts++<1&&active()){pending='';send('status');return;}
          finish(t(command==='status'?'checkFailed':'tryAgainApp'));
        },2200);
        try{port.postMessage(command);}catch{finish(t('checkFailed'));}
      }
      for(const id of ['chat','accounting','showroom']){
        const row=node('div','wf-phone-row'),img=node('img'),info=node('div'),state=node('small','', '…');
        const detail=node('small','wf-phone-version');
        row.dataset.phoneApp=id;img.alt='';img.src=logos[id];info.append(node('strong','',t(id)),state,detail);
        const action=node('button','wf-sub-button');action.type='button';action.hidden=true;
        action.onclick=event=>{
          const command=rows.get(id).command;
          if(event.isTrusted&&command&&!action.disabled)send(command+':'+id);
        };
        const update=updateButton(id);
        row.append(img,info,action);panel.append(row);rows.set(id,{row,state,action,update,detail,command:'',localName:null,changed:null});
      }
      panel.append(note);body.append(panel);
      const receive=event=>{
        if(!active())return;
        let data;try{data=JSON.parse(event.data);}catch{return;}
        if(parallel&&data?.action==='transfers'&&data.jobs&&typeof data.jobs==='object'&&!Array.isArray(data.jobs)){
          lastSnapshot=data.jobs;releaseSnapshot?.();
          for(const item of offers.values()){
            const job=lastSnapshot[item.id];
            if(job?.hash===item.hash&&job.version===item.version)item.expires=Date.now()+12000;
            syncTransfer(item);
          }
          schedule();return;
        }
        if(parallel&&data?.action==='declined'){
          const item=offers.get(data.app);
          if(item&&item.phase==='checking')draw(item,'failed');
          else if(item?.phase==='confirming'||item?.phase==='ready'){
            draw(item,'ready',100);
            note.textContent=t('tryAgainApp');note.hidden=false;
            poll();
          }
          return;
        }
        if(!pending)return;
        if(data?.action!=='status'){
          if(data&&pending===data.action+':'+data.app)finish(data.ok===true?'':t('tryAgainApp'));
          return;
        }
        if(pending!=='status'||!applications.every(id=>['installed','missing','untrusted'].includes(data.apps?.[id])))return;
        parallel=data.parallelUpdates===1&&root.WFAndroidEdition?.management===true;
        let installed=0,missing=0;
        const changes=[];
        for(const [id,entry] of rows){
          const status=data.apps[id],ready=status==='installed';
          const code=data.versions?.[id],version=data.names?.[id],change=data.changes?.[id];
          entry.localName=ready&&/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version)?version:
            ready&&Number.isSafeInteger(code)&&code>0?String(code):null;
          if(entry.localName)entry.detail.textContent=t('installed')+' '+entry.localName;else entry.detail.textContent='';
          if(!ready)entry.changed=null;
          if(ready&&Number.isSafeInteger(code)&&(change==='updated'||change==='installed')){
            const key=id+':'+code;
            if(!reportedChanges.has(key)){
              reportedChanges.add(key);
              entry.changed=change==='updated'?'updatedNow':'installedNow';
              changes.push(t(id)+' · '+t(entry.changed));
            }
          }
          if(ready)installed++;if(status==='missing')missing++;
          const name=t(ready?'openApp':'downloadApp');
          entry.row.dataset.status=status;entry.state.textContent=t(entry.changed||(status==='missing'?'phoneMissing':status));
          entry.command=ready?'open':status==='missing'?'download':'';
          entry.action.hidden=!entry.command;
          entry.action.setAttribute('aria-label',name+' · '+t(id));
          entry.action.replaceChildren(icon(ready?'openApp':'install'),node('span','',name));
        }
        count.textContent=installed+' / '+rows.size;
        progress.max=rows.size;progress.value=installed;progress.hidden=false;
        finish(missing?t('setupHelp'):'');
        checkVersions(data);
        if(changes.length){note.textContent=changes.join(' · ');note.hidden=false;}
      };
      port.onmessage=receive;
      refreshPhone=()=>{
        if(!active())return;
        if(pending){refreshQueued=true;return;}
        cancelVersions();
        attempts=0;send('status');
      };
      root.addEventListener('wf-company-packages-changed',()=>{
        void Promise.resolve(root.WFAccountAccess.whenRevalidated?.()).then(()=>refreshPhone?.());
      },{signal:stop.signal});
      stop.signal.addEventListener('abort',()=>{
        cancelVersions();clearTimeout(responseTimer);if(port.onmessage===receive)port.onmessage=null;
      },{once:true});
      return panel;
    }
    if(enhanced){
      const mail=body.querySelector('.wf-order-mail');
      if(mail)body.append(mail);
      // Reuse the live, permission-checked controls. Jumping to a group must
      // never remount its editor, reset an input or call the subscription API.
      if(showDevices!==true && actor.role==='owner') {
        const status=body.querySelector('.wow-status-control,.wf-owner-status-slot');
        const team=body.querySelector('.wf-sub-team');
        const members=body.querySelector('.wf-sub-member-apps');
        const join=body.querySelector('.wf-company-join-owner');
        const auto=body.querySelector('.wow-customer-automation');
        const sections=node('div','wf-owner-groups');
        const links=node('div','wf-owner-jumps');
        links.setAttribute('role','group');
        links.setAttribute('aria-label',t('company'));
        function placeTeamRewards(){
          const reward=sections.querySelector('[data-group=chat] [data-feature=rewards]');
          const staff=sections.querySelector('[data-group=team]');
          if(!staff||!reward)return;
          const host=node('div','wow-status-control wf-owner-rewards');
          host.append(reward);
          staff.querySelector('.wf-sub-team').after(host);
        }
        let cue;
        stop.signal.addEventListener('abort',()=>cue?.cancel(),{once:true});
        function selectGroup(key,interactive){
          const active=[...sections.children].find(n=>n.dataset.group===key)||sections.firstElementChild;
          if(!active||!active.hidden&&interactive)return;
          for(const item of sections.children)item.hidden=item!==active;
          for(const jump of links.children)jump.setAttribute('aria-pressed',String(jump.getAttribute('aria-controls')===active.id));
          if(active.dataset.group==='apps')refreshPhone?.();
          if(active.dataset.group==='chat'||active.dataset.group==='team'){
            showStatus?.();
            placeTeamRewards();
          }
          if(interactive){
            body.scrollTop=0;
            cue?.cancel();
            const glyph=links.querySelector('[aria-pressed=true] .wf-sub-icon');
            if(glyph)cue=root.WFNavigationMotion?.play?.(glyph,{transform:['scale(.86)','scale(1)']},135,[.2,.72,.3,1]);
            root.WFNavigationMotion?.reveal?.(active);
          }
        }
        const place=(key,shortLabel,title,glyph,items)=>{
          const entries=items.filter(item=>item&&item.parentElement===body);
          if(!entries.length)return;
          const group=node('section','wf-owner-group');
          group.dataset.group=key;
          group.id='wfOwnerGroup-'+key;
          if(title){
            const caption=node('h3');
            caption.id=group.id+'-name';
            caption.append(icon(glyph),node('span','',title));
            group.setAttribute('aria-labelledby',caption.id);
            group.append(caption);
          }else group.setAttribute('aria-label',shortLabel);
          group.append(...entries);
          sections.append(group);
          const jump=node('button');
          jump.type='button';
          jump.setAttribute('aria-controls',group.id);
          jump.append(icon(glyph),node('span','',shortLabel));
          jump.onclick=()=>{
            if(!valid()||body.hidden||accountDispose)return;
            selectGroup(key,true);
          };
          links.append(jump);
        };
        const port=root.WowManagementAppsPort;
        if(typeof port?.postMessage==='function'&&canManage()){
          links.classList.add('wf-with-phone');
          place('apps',t('myApps'),null,'install',[phoneApps(port)]);
        }
        const chatGroup=()=>place('chat',t('chat'),t('conversation'),'messages',[alertButton,status,auto]);
        chatGroup();
        if(team){
          body.querySelector('.wf-sub-team-label')?.remove();
          place('team',t('people'),t('team'),'users',[team,rulesEntry,members,join,rewards]);
        }
        place('plan',t('planLink'),t('accessPlan'),'card',[plan,mail]);
        identity.after(links,sections);
        placeTeamRewards();
        const teamStart=companyHome&&initialGroup==='team'&&managerAvailable&&canManage()&&team;
        selectGroup(teamStart?'team':companyHome&&refreshPhone?'apps':app==='chat'?'chat':'plan',false);
      }
    }
    root.WFTurn?.enter?.(dialog);
    const signal=stop.signal;
    // The same owner route hosts the live accounts form. These links only
    // move focus inside it; validation, grants and submission stay in WFAccounts.
    if(section){
      const jumps=node('nav','wf-staff-jumps');
      jumps.setAttribute('aria-label',t('add'));
      const parts=[
        ['staffLogin','card','.wf-account-form-grid'],
        ['staffJob','users','.wf-staff-job'],
        ['staffAccess','sliders','.wf-account-permissions'],
        ['staffReview','checkList','.wf-account-preview']
      ];
      let editor=null,links=[],frame=0,selected=null;
      function trackSection(){
        frame=0;
        if(!editor?.isConnected||!links.length)return;
        const edge=slot.getBoundingClientRect().top+Math.min(92,slot.clientHeight*.26);
        let active=links[0];
        for(const link of links)if(link.target.getBoundingClientRect().top<=edge)active=link;
        if(slot.scrollHeight>slot.clientHeight&&slot.scrollTop+slot.clientHeight>=slot.scrollHeight-2)active=links[links.length-1];
        if(active===selected)return;
        selected?.control.removeAttribute('aria-current');
        active.control.setAttribute('aria-current','location');
        selected=active;
      }
      function queueTrack(){
        if(editor&&!frame)frame=requestAnimationFrame(trackSection);
      }
      function syncStaffPage(){
        if(editor?.isConnected&&!slot.hidden)return;
        const currentForm=slot.hidden?null:slot.querySelector('form.wf-staff-create');
        if(editor===currentForm)return;
        jumps.remove();jumps.replaceChildren();links=[];selected=null;
        editor=currentForm;
        dialog.toggleAttribute('data-staff-page',!!editor);
        if(!editor){
          if(['add','users'].includes(dialog.dataset.team))heading.textContent=t('users');
          return;
        }
        heading.textContent=t('add');
        for(const [key,glyph,selector] of parts){
          const target=editor.querySelector(selector);if(!target)continue;
          if(!target.id)target.id='wfOwner-'+key;
          const control=button(key,glyph,()=>{
            if(!target.isConnected||!editor?.contains(target))return;
            target.focus({preventScroll:true});
            target.scrollIntoView({block:'start',behavior:'instant'});
            queueTrack();
          });
          control.setAttribute('aria-controls',target.id);
          jumps.append(control);links.push({target,control});
        }
        if(links.length)header.append(jumps);
        queueTrack();
      }
      syncVisibleStaff=syncStaffPage;
      root.addEventListener('wf-settings-actions-change',syncStaffPage,{signal});
      slot.addEventListener('scroll',queueTrack,{passive:true,signal});
      root.addEventListener('resize',queueTrack,{passive:true,signal});
      signal.addEventListener('abort',()=>cancelAnimationFrame(frame),{once:true});
    }
    const resume=async()=>{
      if(doc.hidden){orderMail?.pause();clearTimeout(timer);return;}
      await root.WFAccountAccess.whenRevalidated?.();
      refreshPhone?.();
      if(valid()&&!accountDispose)orderMail?.resume();
      if(valid()&&!writing&&!request&&!review&&!accountDispose)load(!!snapshot);
    };
    doc.addEventListener('visibilitychange',resume,{signal});
    root.addEventListener('online',resume,{signal});
    root.addEventListener('pagehide',dispose,{signal});
    // An approval belongs to this live owner session. Require a fresh review after a disconnect.
    root.addEventListener('offline',()=>{orderMail?.pause();if(['devices','alerts','rules'].includes(dialog.dataset.team))dispose();},{signal});
    if(showDevices===true&&actor.role==='owner'&&managerAvailable)return reviewDevices();
    load();
  }
  function chatItem(){
    if(!session())return null;
    return {id:'subscription',title:t('title'),description:t('details'),icon:'order',onSelect:()=>open()};
  }
  function addRestrictedAction(gate,app){
    if(session()&&(applications.includes(app)||management&&app===surface))gate.append(button('title','card',()=>open(app)));
  }
  const badge=node('span','wf-company-badge'),caption=node('span');
  badge.append(icon('yes'),caption);badge.hidden=true;
  function attachOwnerBadge(host){
    if(host&&!host.contains(badge))host.append(badge);
  }
  let updateDashboard;
  const companyButton=management?button('company','apps',()=>{
    if(session()?.actor.role==='owner'&&canManage())open();
  }):null;
  if(companyButton){
    companyButton.id='wfCompanyApps';companyButton.hidden=true;
    companyButton.dataset.markMotion='card';companyButton.setAttribute('aria-controls','wfSubscriptionDialog');
    const mount=()=>{
      const brief=doc.querySelector('#mkWork .mk-brief');
      if(!brief)return false;
      if(!updateDashboard)updateDashboard=root.WFManagementDashboard?.mount({
        brief,company:companyButton,session,canManage,open,lang,t,icon,node
      });
      const actions=brief.querySelector('.wf-owner-actions');
      if(actions&&root.WOWRobot&&!actions.querySelector('[data-wow-robot]'))actions.append(root.WOWRobot.entry(true));
      if(!brief.contains(companyButton))brief.insertBefore(companyButton,brief.querySelector('.mk-identity'));
      return true;
    };
    if(!mount()){
      const dashboard=doc.getElementById('page-dashboard');
      const observer=new MutationObserver(()=>{if(mount())observer.disconnect();});
      if(dashboard)observer.observe(dashboard,{childList:true,subtree:true});
    }
  }
  root.WFSubscriptionWorkspace=Object.freeze({open,chatItem,addRestrictedAction,attachOwnerBadge});
  const nav=doc.querySelector('#sidebar .wf-nav-settings'),tabs=doc.querySelector('#page-settings .wf-settings-workspace .tabs');
  const shortcut=node('button','nav-item'),tab=node('button','tab-btn');
  shortcut.id='wfSidebarSubscription';tab.id='wf-settings-tab-subscription';
  for(const el of [shortcut,tab]){
    el.type='button';el.setAttribute('aria-haspopup','dialog');
    const symbol=icon('card');symbol.classList.add(el===tab?'wf-account-icon':'nav-icon');
    el.append(symbol,node('span','wf-sub-caption'));
    el.onclick=()=>{if(el===shortcut)root.closeSidebar?.();open();};
  }
  tab.append(node('small','wf-settings-card-description'));
  let currentLocale;
  function translate(){
    if(currentLocale===lang())return;
    currentLocale=lang();
    badge.title=t('adminHint');caption.textContent=t('adminBadge');
    if(companyButton)companyButton.lastChild.textContent=t('company');
    updateDashboard?.();
    live?.dispose();
    shortcut.lastChild.textContent=tab.querySelector('.wf-sub-caption').textContent=t('title');
    tab.lastChild.textContent=t('details');
  }
  function reflect(){
    live?.check();
    const context=session(),visible=!!context;
    const verified=context?.actor.role==='owner'&&root.WFAccountAccess.appAllowed(surface)&&
      !context.client.getSnapshot().offlineVerified;
    if(surface!=='chat')attachOwnerBadge(doc.querySelector('#wfAccountSession strong')?.parentElement);
    badge.hidden=!verified;
    if(companyButton&&!updateDashboard)companyButton.hidden=!verified||!canManage();
    updateDashboard?.();
    if(surface==='chat')return;
    if(shortcut.dataset.wfNavUnavailable!==String(!visible))shortcut.dataset.wfNavUnavailable=String(!visible);
    if(!visible)shortcut.hidden=true;
    tab.hidden=!visible||!root.WFAccountAccess.can('settings.view');
  }
  root.WFWorkerRewardEntry?.connect({session,surface,lang});
  root.WFPieceworkWorker?.connect({session:()=>session(true),surface,lang,shortcut});
  root.WFWorkerDevices?.watch({
    owner:()=>{
      const context=session();
      return context?.actor.role==='owner'&&canManage()&&!root.WFAccountAccess.isRevalidating()?context:null;
    },
    open:()=>open(surface,true),icon,t
  });
  translate();reflect();
  if(surface!=='chat'){
    nav?.append(shortcut);
    doc.getElementById('wf-settings-tab-accounts')?.before(tab);
    if(!tab.isConnected)tabs?.append(tab);
    if(!management&&root.WOWRobot&&tabs){
      const robot=root.WOWRobot.entry(false);
      const syncTools=()=>{robot.hidden=!root.WFAccountAccess?.can?.('settings.view')||!root.WFAccountAccess?.appAllowed?.(surface);};
      tabs.append(robot);syncTools();
      root.addEventListener('wf-account-access-change',syncTools);
    }
  }
  root.addEventListener('wf-account-access-change',reflect);
  root.addEventListener('wf-cloud-session-change',reflect);
  new MutationObserver(reflect).observe(html,{attributes:true,attributeFilter:['data-wf-account-state']});
  new MutationObserver(translate).observe(html,{attributes:true,attributeFilter:['lang']});
})(window);
