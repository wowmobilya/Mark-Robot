/* WOW Management's public, static how-to material, independent from the
   founder console. No session data, typed questions or answers are stored. */
(function(root){
  'use strict';
  if(root.document&&!root.WFAndroidEdition?.management&&!(root.WFMarkChatApp===true||['showroom','accounting'].includes(root.WFBusinessApp)))return;
  const languages=['ar','en','tr','fr','ru'];
  const catalog=[
    ['creator',/^(?:(?:يا واو |يا واو ربوت |واو ربوت )?(?:مين|من)(?: هو| اللي| الذي| يلي| هو اللي)? (?:طورك|برمجك|عملك|علمك|صنعك|صممك|مبرمجك|مطورك|(?:المهندس )?معتز|(?:صاحب|مبرمج|موسس|مطور|صمم|طور|برمج) (?:برنامج )?(?:مارك|واو))|who (?:made you|taught you|designed you|developed you|programmed you|created you|is moataz|founded mark)|seni kim|moataz kim|qui (?:t a (?:cree|developpe|appris|programme)|est moataz)|кто (?:тебя|такои моатаз|создал тебя))(?: |$)/u,
      ['مين طوّرك؟','المهندس معتز بالله حاج شعبان هو مؤسّس مارك ربوت. صمّمني وطوّرني وعلّمني كيف أساعدك باستخدام البرامج.'],
      ['Who developed you?','Engineer Moataz Bellah Haj Shaban founded Mark Robot. He designed and developed me and taught me how to guide you through the apps.'],
      ['Seni kim geliştirdi?','Mark Robot’un kurucusu Mühendis Moataz Bellah Haj Shaban beni tasarladı, geliştirdi ve uygulamalarda size nasıl yardımcı olacağımı öğretti.'],
      ['Qui t’a développé ?','Moataz Bellah Haj Shaban, ingénieur et fondateur de Mark Robot, m’a conçu, développé et appris à vous guider dans les applications.'],
      ['Кто тебя разработал?','Инженер Моатаз Беллах Хадж Шаабан основал Mark Robot. Он создал и усовершенствовал меня и научил помогать вам в приложениях.']],
    ['employee-invite',/دعوه|باركود|رمز الموظف|رابط الموظف|ادعو|ابعث رابط|invite|invitation|employee link|qr|davet|приглаш|приглас/u,
      ['دعوة موظف','من «الفريق» افتح حساب الموظف ثم «دعوة الموظف». شارك الرمز أو الرابط معه وحده، وتحقّق من التطبيقات المسموحة له قبل المشاركة.'],
      ['Invite an employee','In Team, open the employee account and choose Invite employee. Check the allowed apps and share the code or link only with that employee.'],
      ['Çalışan daveti','Ekip bölümünde çalışan hesabını açıp Çalışanı davet et’i seçin. İzinli uygulamaları kontrol edin. Kodu veya bağlantıyı yalnızca o kişiyle paylaşın.'],
      ['Inviter un employé','Dans Équipe, ouvrez le compte et choisissez Inviter l’employé. Vérifiez ses applications puis partagez le code ou le lien avec cette personne uniquement.'],
      ['Приглашение сотрудника','В команде откройте аккаунт сотрудника и выберите приглашение. Проверьте разрешённые приложения и передайте ссылку или код только сотруднику.']],
    ['devices',/اجهزه|جهاز الموظف|جهاز العامل|هاتف الموظف|devices?|cihaz|appareil|устроиств/u,
      ['أجهزة العاملين','افتح «أجهزة العاملين» من أدوات الشركة. طابق اسم صاحب الحساب والجهاز قبل قبول أي طلب. إذا ما عرفت الجهاز، تحقّق من الموظف أولًا.'],
      ['Employee devices','Open Employee devices in company tools. Match the account and device before approving a request. Check unfamiliar devices with the employee first.'],
      ['Çalışan cihazları','Şirket araçlarında Çalışan cihazları’nı açın. İsteği onaylamadan önce hesap ve cihazı eşleştirin. Tanımadığınız cihazı çalışana sorun.'],
      ['Appareils des employés','Ouvrez les appareils des employés dans les outils de l’entreprise. Vérifiez le compte et l’appareil avec la personne avant toute approbation.'],
      ['Устройства сотрудников','Откройте устройства сотрудников в инструментах компании. Перед одобрением сверьте аккаунт и устройство. Незнакомое устройство уточните у сотрудника.']],
    ['company-apps',/تحميل|تنزيل|بنزل|نزل تطبيق|تنصيب|تثبيت|تحديث|بحدث|احدث|تطبيقات الشركه|install|download|update|company apps|uygulamalari|guncelle|indir|telecharg|mise a jour|установ|обнов|скачать/u,
      ['تحميل وتحديث التطبيقات','من «تطبيقات الشركة» افتح «التطبيقات» ثم «التحقق من التطبيقات». اختر «تنزيل» للبرنامج الناقص، أو «فتح» للمثبّت، أو «تحديث» إذا توفّر إصدار أحدث.'],
      ['Install or update apps','Open Company apps, then Apps and Check apps. Choose Download for a missing app, Open for an installed one or Update when a new release is available.'],
      ['Uygulama yükleme ve güncelleme','Şirket uygulamaları’nda Uygulamalar’ı ve uygulama kontrolünü açın. Eksik uygulamayı indirin, yüklüyse açın, yeni sürüm varsa güncelleyin.'],
      ['Installer ou mettre à jour','Dans Applications de l’entreprise, ouvrez Applications et lancez la vérification. Téléchargez les applications absentes, ouvrez celles installées ou appliquez la mise à jour proposée.'],
      ['Установка и обновление','В приложениях компании откройте список и запустите проверку. Скачайте недостающее приложение, откройте установленное или выберите доступное обновление.']],
    ['staff',/موظف|عامل|الفريق|الصلاحيات|صلاحيات|employee|team|permissions?|ekip|calisan|yetki|employe|equipe|autorisations|сотрудник|команд|права/u,
      ['إضافة موظف وضبط الصلاحيات','من أدوات الشركة افتح «الفريق» واختر إضافة موظف. سجّل بياناته وحدّد دوره وصلاحياته حسب العمل ثم احفظ. راجع الحساب من «عرض الحساب» قبل إرسال الدعوة.'],
      ['Add a team member','In company tools open Team and add an employee. Enter their details, set the role and permissions required for their work and save. Review the account before inviting them.'],
      ['Çalışan ekleme','Şirket araçlarında Ekip’i açıp çalışan ekleyin. Bilgileri, rolü ve gerekli izinleri girip kaydedin. Davet öncesi hesabı kontrol edin.'],
      ['Ajouter un employé','Dans Équipe, ajoutez un employé. Renseignez ses informations et attribuez les droits nécessaires à sa fonction. Enregistrez et vérifiez le compte avant l’invitation.'],
      ['Добавление сотрудника','В команде выберите добавление сотрудника. Заполните данные, назначьте роль и нужные права, сохраните и проверьте аккаунт перед приглашением.']],
    ['wow-chat',/واو شات|واوشات|الشات|دردشه|محادث|chat|sohbet|tchat|чат/u,
      ['واو شات','افتح واو شات مباشرة بحساب الشركة للمحادثات والمكالمات. إذا تعذّر الدخول، راجع تفعيل الشات من مساحات العمل وصلاحية الحساب ضمن الفريق.'],
      ['WOW Chat','Open WOW Chat directly with the company account for messages and calls. If sign-in fails, check Chat access in Workspaces and the account permissions in Team.'],
      ['WOW Sohbet','Mesaj ve aramalar için şirket hesabıyla WOW Sohbet’i açın. Giriş yapılamazsa çalışma alanlarında sohbeti ve ekipte hesap izinlerini kontrol edin.'],
      ['WOW Tchat','Ouvrez WOW Tchat avec le compte de l’entreprise pour les messages et appels. En cas d’échec, vérifiez l’accès au tchat et les autorisations dans Équipe.'],
      ['ВАУ ЧАТ','Для переписки и звонков откройте чат напрямую с аккаунтом компании. При проблемах проверьте доступ к чату и права в разделе команды.']],
    ['showroom',/معرض|الصاله|سله|منتجات|showroom|gallery|magaza|magasin|galerie|салон|витрин/u,
      ['المعرض','من «مساحات العمل» اختر «المعرض» للمنتجات والمبيعات. إذا ظهر «مراجعة التفعيل»، افتحها وتحقّق من إتاحة التطبيق للشركة قبل تعديل صلاحيات الموظف.'],
      ['Showroom','Choose Showroom in Workspaces for products and sales. If Review access appears, check that the company has access before changing employee permissions.'],
      ['Mağaza','Ürünler ve satışlar için çalışma alanlarından mağazayı seçin. Erişimi incele görünürse çalışan izinlerini değiştirmeden önce şirket erişimini kontrol edin.'],
      ['Magasin','Choisissez le magasin dans les espaces de travail pour les produits et ventes. Vérifiez que l’entreprise y a accès avant de modifier les droits individuels.'],
      ['Салон','В рабочих областях выберите салон для товаров и продаж. Проверьте доступ компании перед изменением прав сотрудника.']],
    ['accounting',/محاسبه|دفعات|رواتب|حضور|كشف الحساب|تقارير|accounting|payroll|reports|muhasebe|bordro|comptabilite|paie|бухгалтер|зарплат/u,
      ['المحاسبة والتقارير','من «مساحات العمل» اختر «المحاسبة» للحسابات والتقارير. إذا فتح التطبيق وبقيت الرواتب غير ظاهرة، راجع صلاحيات الحساب لهذا القسم من «الفريق».'],
      ['Accounting and reports','Choose Accounting in Workspaces for accounts and reports. If payroll is missing after opening the app, check the account’s section permissions in Team.'],
      ['Muhasebe ve raporlar','Çalışma alanlarında Muhasebe’yi seçin. Bordro görünmüyorsa Ekip’te ilgili bölümün hesap izinlerini kontrol edin.'],
      ['Comptabilité et rapports','Ouvrez Comptabilité dans les espaces de travail. Si la paie est absente, vérifiez les droits du compte pour cette rubrique dans Équipe.'],
      ['Бухгалтерия и отчёты','Выберите бухгалтерию в рабочих областях. Если зарплата не отображается, проверьте права аккаунта на раздел в команде.']],
    ['management',/واو للاداره|واو اداره|اداره واو|مساحات العمل|تطبيق الاداره|wow management|workspaces?|wow yonetim|wow gestion|wow управление/u,
      ['واو للإدارة','واو للإدارة مخصّص للمالك الموثّق. من «مساحات العمل» اختَر التطبيق المطلوب. من «أدوات الشركة» راجع الفريق والأجهزة أو افتح تطبيقات الشركة.'],
      ['WOW Management','WOW Management is for the verified owner. Choose an app in Workspaces. Company tools lets you review the team and devices or open Company apps.'],
      ['WOW Yönetim','WOW Yönetim doğrulanmış şirket sahibine özeldir. Çalışma alanlarından uygulamayı seçin. Şirket araçlarında ekibi, cihazları ve uygulamaları inceleyin.'],
      ['WOW Gestion','WOW Gestion est réservé au propriétaire vérifié. Choisissez une application dans les espaces de travail. Les outils de l’entreprise regroupent équipe, appareils et applications.'],
      ['WOW Управление','Приложение доступно подтверждённому владельцу. В рабочих областях выберите приложение. В инструментах компании доступны команда, устройства и приложения.']]
  ];
  const locale=language=>Math.max(0,languages.indexOf(String(language||'ar').toLowerCase().split(/[-_]/)[0]))+2;
  const normalize=value=>value.normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ı/g,'i').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  function topics(language){
    const i=locale(language);
    return catalog.map(row=>({id:row[0],title:row[i][0],answer:row[i][1]}));
  }
  function answer(question,language){
    if(typeof question!=='string'||question.length>400)return '';
    const q=normalize(question),i=locale(language);
    const match=root.WOWSuiteHelp?.lookup(question,languages[i-2],true)?.[0];
    if(match)return match.answer;
    if(!q||/(?:^| )(?:كم|قديش|اديش|رصيد|مين عنده|today|how much|how many|combien|сколько)(?: |$)/u.test(q))return '';
    if(/رساله|مسوده|اكتب|اكتبلي|اكتبي|بروفرما|بروفورما|فاتوره اوليه|فاتوره مبدئيه|مسج|ابعت|ابعث|ارسل|pro ?forma|draft|compose|write|message|send|mesaj|taslak|mail|brouillon|redig|сообщен|черновик|напиши|проформа/u.test(q))return '';
    for(const row of catalog)if(normalize(row[i][0])===q)return row[i][1];
    return catalog.find(row=>row[1].test(q))?.[i][1]||'';
  }
  // Match a complete explicit user command. Model answers are never passed here.
  const destinations=[
    ['companies','العملاء|الزبائن|customers|clients|musteriler|musterileri|клиенты|клиентов'],
    ['products','المنتجات|الموديلات|products|urunler|urunleri|produits|товары'],
    ['invoices','الفواتير|invoices|faturalar|faturalari|factures|счета'],
    ['payment-management','الدفعات|اداره الدفعات|payments|odemeler|paiements|платежи'],
    ['reports','التقارير|reports|raporlar|rapports|отчеты'],
    ['cashboxes','الصناديق|صناديق|cashboxes|kasalar|kasalari|caisses|кассы'],
    ['payroll','الرواتب|الحضور والرواتب|payroll|maaslar|maaslari|salaires|зарплаты'],
    ['cart','السله|سله المشتريات|cart|sepet|sepeti|panier|корзина|корзину'],
    ['gallery','المعرض|gallery|galeri|galerie|галерея'],
    ['gallery-orders','طلبات المعرض|gallery orders|galeri siparisleri|commandes|заказы'],
    ['settings','الاعدادات|اعدادات|settings|ayarlari|ayarlar|parametres|настройки'],
    ['team','الموظفين|الموظفون|فريق العمل|employees|staff|calisanlar|employes|сотрудники'],
    ['devices','الاجهزه|اجهزه الموظفين|devices|cihazlar|appareils|устройства'],
    ['proforma','بروفرما|بروفرمه|بروفورما|مسوده بروفرما|proforma|pro forma|проформа'],
    ['message','رساله جديده|مسوده رساله|new message|yeni mesaj|nouveau message|новое сообщение']
  ];
  function command(value){
    if(!value||typeof value!=='string'||value.length>100)return '';
    const q=normalize(value);
    const target=q.match(/^(?:(?:يا واو |يا واو ربوت |لو سمحت |ممكن |فيني |please )?(?:افتح|افتحلي|تفتح|تفتحلي|ورجيني|روح علي|خدني علي|خدني ل|انتقل الي|وديني علي|وديني ع|open|show|ouvre|открои)(?: لي)?(?: صفحه| قسم| the| le| la| les)? (.+?)(?: لو سمحت)?|(.+) ac)$/u);
    return target?destinations.find(([,items])=>items.split('|').some(item=>normalize(item)===(target[1]||target[2])))?.[0]||'':'';
  }
  const guide=Object.freeze({topics,answer,command,isActive:()=>root.WFManagementDashboard?.guideActive?.()===true});
  if(typeof module!=='undefined'&&module.exports)module.exports=guide;
  else root.WOWOwnerGuide=guide;
})(typeof window==='undefined'?globalThis:window);
