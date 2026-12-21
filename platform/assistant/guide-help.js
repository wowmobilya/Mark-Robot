/* Authenticated Mark Admin supplies the question and locale. This catalog has
   no access to account state, live readings, message history or admin actions. */
(function(){
  'use strict';
  // Each locale has a display title and a plain-text answer. These are also
  // the only fields (plus the fixed topic ID) published by topics().
  const languages=['ar','en','tr','fr','ru'];
  const entries=[];
  function add(id,aliases,...copy){entries.push({id,aliases,copy});}

  // Platform dashboard, company setup and owner activation.
  add('creator','',
    ['مين طوّر مارك روبوت؟','المهندس معتز بالله حاج شعبان هو مؤسّس مارك روبوت ومصمّمه ومطوّره. بعنايته بتفاصيل الشغل اليومي طوّر إرشادات واو ربوت حتى يوصّلك للخطوات اللي بتحتاجها بسهولة.'],
    ['Who developed Mark Robot?','Engineer Moataz Bellah Haj Shaban founded, designed and developed Mark Robot. His work shaping and refining Mark’s in-app guidance makes everyday tasks easier to follow.'],
    ['Mark Robot’u kim geliştirdi?','Mühendis Moataz Bellah Haj Shaban, Mark Robot’un kurucusu, tasarımcısı ve geliştiricisidir. Uygulama içindeki Mark rehberini özenle geliştirerek adımları takip etmeyi kolaylaştırdı.'],
    ['Qui a développé Mark Robot ?','L’ingénieur Moataz Bellah Haj Shaban a fondé, conçu et développé Mark Robot. Il a façonné et amélioré les conseils de Mark pour vous guider pas à pas dans le logiciel.'],
    ['Кто разработал Mark Robot?','Инженер Моатаз Беллах Хадж Шаабан — основатель, дизайнер и разработчик Mark Robot. Благодаря его работе над подсказками Марка в приложении проще разобраться даже с новыми задачами.']);

  add('create-company','اضيف شركة|بضيف شركة|اضافة شركة|بدي ضيف شركة|سجل شركة|بسجل شركة|انشئ شركة|انشاء شركة|اعمل شركة|شركة جديدة|افتح شركة|add a company|create a company|new company|company creation|şirket ekle|yeni şirket|şirket oluştur|créer une société|ajouter une société|nouvelle entreprise|создать компанию|добавить компанию|новую компанию',
    ['إضافة شركة','من الرئيسية اختر «إضافة شركة» واكتب الاسم. حدّد الباقة أو اختر «تحديد الباقة لاحقًا»، ثم اضغط «إنشاء شركة». شارك رابط الإعداد مع المالك فقط.'],
    ['Add a company','On Home choose Add company and enter the name. Pick a plan or defer it, then choose Create company. Share the setup link only with the owner.'],
    ['Şirket ekleme','Ana sayfada Şirket ekle’yi seçip adı girin. Paketi şimdi veya daha sonra belirleyin, ardından Şirket oluştur’a dokunun. Kurulum bağlantısını yalnızca şirket sahibiyle paylaşın.'],
    ['Ajouter une société','Dans l’accueil, choisissez Ajouter une société et saisissez le nom. Choisissez un forfait maintenant ou plus tard, puis créez la société. Réservez le lien de configuration au propriétaire.'],
    ['Добавление компании','На главной выберите добавление компании и укажите название. Выберите тариф сейчас или отложите выбор, затем создайте компанию. Ссылку для настройки передайте только владельцу.']);

  add('owner-invite','دعوة المالك|دعوة للمالك|دعوة مالك|المالك دعوة|دعوة صاحب الشركة|رابط المالك|رابط التفعيل|رمز المالك|رمز الاعداد|باركود المالك|انتهت الدعوة|الدعوة منتهية|دعوة جديدة|owner invite|owner invitation|invitation expired|setup link|owner qr|sahip daveti|davet bağlantısı|kurulum bağlantısı|invitations du propriétaire|invitation du propriétaire|lien de configuration|приглашение владельца|приглашение для владельца|ссылка настройки',
    ['دعوة المالك','من «الشركات» افتح صفحة الشركة ثم «إعداد المالك». إذا انتهت الدعوة، تحقّق من هوية المالك قبل «إصدار دعوة جديدة» لأنها تلغي السابقة. المالك بيفتح «اشتراك أو انضمام» ثم «رمز أو رابط».'],
    ['Owner invitation','In Companies open the company page and Owner setup. If the invitation expired, verify the owner before issuing a replacement. It cancels the pending invite. The owner can scan the code or paste the link in the join screen.'],
    ['Şirket sahibi daveti','Şirketler’den ilgili şirketin sahip ayarlarını açın. Süre dolduysa sahibin kimliğini doğrulayıp yeni davet oluşturun. Önceki davet iptal olur. Sahip katılım ekranında kodu tarayabilir veya bağlantıyı yapıştırabilir.'],
    ['Invitation du propriétaire','Dans Sociétés, ouvrez la fiche et la configuration du propriétaire. Si l’invitation a expiré, vérifiez son identité avant de la renouveler. La nouvelle annule la précédente. Il pourra scanner le code ou coller le lien sur l’écran d’inscription.'],
    ['Приглашение владельца','В разделе компаний откройте карточку и настройку владельца. Если срок истёк, проверьте личность владельца перед выдачей нового приглашения. Оно отменит предыдущее. На экране подключения можно отсканировать код или вставить ссылку.']);

  add('owner-activation','تفعيل المالك|تفعيل للمالك|طلب تفعيل المالك|تفعيل لمالك|فعل المالك|بفعل المالك|افعل حساب المالك|تفعيل حساب المالك|تفعيل صاحب الشركة|طلب التفعيل|قبول طلب المالك|تفعيل الحساب|تفعيل مالك|activate the owner|activate an owner|owner activation|activation request|sahip onayı|sahibi etkinleştir|etkinleştirme isteği|activer le propriétaire|demande d activation|activation du propriétaire|активировать владельца|заявка на активацию|заявку на активацию',
    ['تفعيل حساب المالك','من «الشركات» اختر «مراجعة طلب التفعيل» على بطاقة الشركة. طابق هوية صاحب الطلب ثم اختر «تفعيل حساب المالك». إذا كانت الشركة موقوفة، يلزم إعادة تفعيلها أولًا.'],
    ['Owner activation','In Companies open Review activation request on the company card. Verify the applicant’s identity before activating the owner account. A suspended company must first be reactivated.'],
    ['Sahip hesabını etkinleştirme','Şirketler’de ilgili karttan etkinleştirme isteğini inceleyin. Başvuranın kimliğini doğruladıktan sonra sahip hesabını etkinleştirin. Şirket askıdaysa önce şirketi etkinleştirin.'],
    ['Activation du propriétaire','Dans Sociétés, ouvrez la demande d’activation sur la fiche concernée. Vérifiez l’identité du demandeur avant d’activer son compte. Si la société est suspendue, réactivez-la d’abord.'],
    ['Активация владельца','В разделе компаний откройте заявку на активацию в нужной карточке. Проверьте личность заявителя и активируйте учётную запись владельца. Если компания приостановлена, сначала возобновите её работу.']);

  add('company-status','الشركة موقوفة|ايقاف الشركة|تعليق الشركة|وقف الشركة|اوقف الشركة|فعل الشركة|بفعل الشركة|تفعيل الشركة|تفعيل شركة|افعل الشركة|افعل شركة|حالة الشركة|الغاء الايقاف|company suspended|suspended company|reactivate a company|suspend a company|company status|şirket durumu|şirket askıda|şirketi etkinleştir|société suspendue|suspendre une société|réactiver une société|компания приостановлена|приостановить компанию|активировать компанию',
    ['حالة الشركة','افتح «الشركات» ثم صفحة الشركة. من «إدارة الشركة» راجع الاسم والحالة قبل اختيار «إيقاف» أو «تفعيل» والتأكيد. تفعيل تطبيق وحده ما بيرجع الشركة الموقوفة للخدمة.'],
    ['Company status','In Companies open the company page and Manage company. Check the name and status before confirming Suspend or Activate. Enabling one app cannot restore a suspended company.'],
    ['Şirket durumu','Şirketler’den şirket sayfasını ve Şirketi yönet’i açın. Askıya alma veya etkinleştirmeyi onaylamadan önce adı ve durumu doğrulayın. Uygulamayı açmak şirketin askısını kaldırmaz.'],
    ['Statut de la société','Dans Sociétés, ouvrez la fiche puis Gérer la société. Vérifiez le nom et le statut avant de confirmer la suspension ou l’activation. Activer une application ne réactive pas une société suspendue.'],
    ['Статус компании','Откройте карточку компании и раздел управления. Проверьте название и статус перед подтверждением приостановки или активации. Включение приложения не возобновит работу компании.']);

  add('devices','الاجهزة|جهاز الموظف|اجهزة الموظف|فك الارتباط|افصل جهاز|افصل الجهاز|افك ربط|حظر الجهاز|ارفع الحظر|حظر جهاز|تبديل الجهاز|الجلسات|linked devices|release a device|unlink a device|block a device|unblock a device|device sessions|cihazlar|cihazı ayır|cihazı engelle|appareils|dissocier un appareil|bloquer un appareil|устройства|устройство|сеансы',
    ['الأجهزة والجلسات','من بطاقة الشركة افتح «الأجهزة والجلسات» وتحقّق من الحساب والجهاز. «حظر الجهاز» يمنع الدخول ويبقي الربط. «فك الارتباط» يتيح ربط جهاز بديل عند تسجيل الدخول.'],
    ['Devices and sessions','Open Devices and sessions on the company card and verify the account and device. Blocking stops access but keeps the link. Release device allows a replacement at sign-in.'],
    ['Cihazlar ve oturumlar','Şirket kartında Cihazlar ve oturumlar’ı açıp hesabı ve cihazı doğrulayın. Engelleme erişimi durdurur, bağlantıyı korur. Cihazı ayır seçeneği yeni bir cihazla giriş yapılmasını sağlar.'],
    ['Appareils et sessions','Sur la fiche de la société, ouvrez Appareils et sessions. Vérifiez le compte et l’appareil. Le blocage conserve le lien. La dissociation permet de connecter un autre appareil.'],
    ['Устройства и сеансы','В карточке компании откройте устройства и сеансы. Проверьте аккаунт и устройство. Блокировка сохраняет привязку. Отмена привязки позволяет подключить другое устройство при входе.']);

  add('subscription','الاشتراك|اشتراك الشركة|اشتراك شركة|اشتراكي|الباقة|الباقات|باقة الشركة|باقة|تجديد اشتراك|اجدد اشتراك|بجدد اشتراك|تمديد اشتراك|مدد اشتراك|تاريخ الانتهاء|subscription|renew a plan|change plan|plans|abonelik|aboneliği|paketler|forfait|abonnement|подписку|подписка|тариф',
    ['تجديد اشتراك الشركة','من صفحة الشركة افتح «الاشتراك والاستخدام». راجع الخطة وتاريخ الانتهاء والإضافات قبل «حفظ». إذا كانت الباقة غير موجودة، راجع قسم «الباقات» أولًا.'],
    ['Renew a subscription','On the company page open Subscription and usage. Review the plan, expiry date and add-ons before saving. If the plan is missing, check Plans first.'],
    ['Aboneliği yenileme','Şirket sayfasında Abonelik ve kullanım’ı açın. Kaydetmeden önce paket, bitiş tarihi ve ek seçenekleri inceleyin. Eksik paket için Paketler’e bakın.'],
    ['Renouveler un abonnement','Sur la fiche de la société, ouvrez Abonnement et utilisation. Vérifiez le forfait, la date d’expiration et les options avant d’enregistrer. Pour un forfait absent, consultez les forfaits.'],
    ['Продление подписки','В карточке компании откройте подписку и использование. Проверьте тариф, дату окончания и дополнения перед сохранением. Если тарифа нет, откройте список тарифов.']);

  add('usage','الاستهلاك|استهلاك الشركة|استهلاك التخزين|التخزين|المساحة|مساحة الشركة|سعة الشركة|حد التخزين|استهلاك المكالمات|استهلاك الدقائق|storage|usage|quota|depolama|kullanım|kota|stockage|consommation|utilisation|хранилище|расход|место|использование',
    ['استهلاك الشركة','اختر الشركة ثم «الاستهلاك» واضغط «تحديث الاستهلاك». قارن الاستخدام بالحدود المعروضة، وتحقّق من الاتصال إذا تعذّرت القراءة. القراءة الغائبة ما بتعني إنّ الاستهلاك صفر.'],
    ['Company usage','Choose the company, open Usage and refresh it. Compare usage with the displayed limits. If the reading fails, check connectivity. Missing data does not mean zero usage.'],
    ['Şirket kullanımı','Şirketi seçip Kullanım’ı açın ve yenileyin. Değerleri gösterilen sınırlarla karşılaştırın. Okuma başarısızsa bağlantıyı kontrol edin. Eksik veri sıfır kullanım demek değildir.'],
    ['Consommation','Choisissez la société, ouvrez Utilisation et actualisez. Comparez les valeurs aux limites indiquées. En cas d’échec, vérifiez la connexion. Une mesure absente ne signifie pas zéro.'],
    ['Расход ресурсов','Выберите компанию, откройте раздел расхода и обновите данные. Сравните значения с лимитами. Если данных нет, проверьте соединение. Отсутствие данных не означает нулевой расход.']);

  add('app-access','صلاحيات التطبيقات|صلاحية التطبيق|صلاحيات الموظف|الصلاحيات|صلاحيات|تطبيقات الشركة|افعل تطبيق|بفعل تطبيق|افعل التطبيقات|تفعيل التطبيقات|تفعيل برنامج|افتح تطبيق|الادوار|تفعيل تطبيق|app access|app permissions|permissions|company apps|enable an app|roles|uygulama izinleri|uygulamalar|yetkiler|autorisations|applications de la société|droits d accès|права доступа|приложения компании|разрешения',
    ['صلاحيات التطبيقات','اختر الشركة ثم «تطبيقات الشركة». حدّد التطبيق والأدوار المسموحة، وافتح «مراجعة التغييرات». راجع الأدوار التي سيُسحب وصولها قبل «تأكيد الحفظ». إذا انتهت المهلة، أعد المراجعة.'],
    ['App permissions','Open Company apps for the selected company. Choose the app and allowed roles, then review changes. Check which roles would lose access before confirming the save. Review again if the confirmation expires.'],
    ['Uygulama izinleri','İlgili şirketin Şirket uygulamaları bölümünde uygulamayı ve izinli rolleri seçin. Kaydı onaylamadan önce erişimi kaldırılacak rolleri inceleyin. Süre dolarsa yeniden inceleyin.'],
    ['Droits des applications','Dans Applications de la société, choisissez l’application et les rôles autorisés. Examinez les rôles qui perdront leur accès avant de confirmer. Si le délai expire, recommencez la vérification.'],
    ['Права приложений','В разделе приложений компании выберите приложение и разрешённые роли. Перед подтверждением проверьте, кто потеряет доступ. Если срок подтверждения истёк, повторите проверку.']);

  add('owner-recovery','استعادة حساب المالك|استرجاع حساب المالك|استرجع حساب المالك|استعادة كلمة مرور المالك|نسيت كلمة مرور المالك|المالك نسي|نسيت كلمة سر المالك|استعادة حساب صاحب الشركة|نسيت كلمة المرور تبع المالك|كلمة مرور المالك|بريد الاستعادة|owner recovery|owner password|recover the owner|owner forgot|sahip parolası|sahibin hesabını|récupérer le compte du propriétaire|mot de passe du propriétaire|пароль владельца|восстановить аккаунт владельца',
    ['استعادة حساب المالك','من صفحة الشركة افتح «إعداد المالك». لحساب قائم، إذا ظهر «إرسال بريد استعادة الحساب»، تحقّق من هوية المالك قبل تأكيد الإرسال لبريده الموثّق. لا تشارك رابط الاستعادة بالدردشة.'],
    ['Owner account recovery','Open Owner setup on the company page. For an existing owner, if the recovery email option appears, verify the owner first and confirm delivery to their verified email. Keep recovery links out of chat.'],
    ['Sahip hesabını kurtarma','Şirketin sahip ayarlarında kurtarma e-postası seçeneği görünüyorsa önce sahibin kimliğini doğrulayın. Yalnızca doğrulanmış adresine gönderimi onaylayın. Bağlantıyı sohbette paylaşmayın.'],
    ['Récupérer le compte du propriétaire','Dans la configuration du propriétaire, si l’option de récupération apparaît, vérifiez son identité avant de confirmer l’envoi à son adresse vérifiée. Ne partagez pas le lien ici.'],
    ['Восстановление аккаунта владельца','В настройках владельца проверьте, доступна ли отправка письма для восстановления. Проверьте личность владельца перед отправкой на подтверждённый адрес. Не отправляйте ссылку в чат.']);

  add('admin-updates','التحديثات|تحديث التطبيق|حدث التطبيق|احدث التطبيق|حدث البرنامج|احدث البرنامج|بحدث البرنامج|بحدث التطبيق|تحديث ادارة مارك|تحديث الادارة|التحديث|تحديث مارك|تحديث البرامج|اخر اصدار|نسخة جديدة|app update|updates|update the app|update mark|update my app|güncelleme|güncellemeleri|güncellerim|mise à jour|mises à jour|mettre à jour|обновить|обновления',
    ['تحديث إدارة مارك','افتح «الإعدادات» ثم «التطبيقات والتحديثات» واختر «التحقق من التحديث». إذا تعذّر التحقق، راجع الاتصال واضغط «إعادة المحاولة». راجع الإصدار المعروض قبل التثبيت.'],
    ['Update Mark Admin','In Settings open Apps and updates and choose Check for updates. If the check fails, verify connectivity and retry. Review the version before installing.'],
    ['Mark Yönetimi güncellemesi','Ayarlar’da Uygulamalar ve güncellemeler bölümünden güncelleme kontrolünü başlatın. Başarısız olursa bağlantıyı kontrol edip tekrar deneyin. Kurmadan önce sürümü inceleyin.'],
    ['Mise à jour de Mark','Dans les réglages, ouvrez Applications et mises à jour et lancez la vérification. En cas d’échec, vérifiez la connexion et réessayez. Vérifiez la version avant installation.'],
    ['Обновление приложения Марк','В настройках откройте приложения и обновления, затем запустите проверку. При ошибке проверьте подключение и повторите попытку. Сверьте версию перед установкой.']);

  add('notifications','الاشعارات|اشعارات|التنبيهات|تنبيهات الجهاز|اذن الاشعارات|تنبيهات الفواتير|notifications|alerts|bildirimler|bildirimleri|alertes|уведомления|уведомлений',
    ['إشعارات هذا الجهاز','من «الإعدادات» افتح «صلاحيات إدارة مارك على هذا الجهاز». اسمح بالإشعارات على الجهاز أو في المتصفح، ثم اختر تنبيهات الفواتير أو الدعم حسب حاجتك. تحقّق من الإذن على الجهاز المعني.'],
    ['Device notifications','Open Mark Admin device permissions in Settings. Allow notifications on this device or in the browser, then choose billing or support alerts as needed. Check permissions on the affected device.'],
    ['Cihaz bildirimleri','Ayarlar’da bu cihaz için yönetim izinlerini açın. Cihazda veya tarayıcıda bildirimlere izin verin, ardından fatura ya da destek uyarılarını seçin.'],
    ['Notifications de cet appareil','Dans les réglages, ouvrez les autorisations de cet appareil. Autorisez les notifications sur l’appareil ou dans le navigateur puis choisissez les alertes de facturation ou d’assistance.'],
    ['Уведомления устройства','В настройках откройте разрешения приложения на нужном устройстве. Разрешите уведомления на устройстве или в браузере, затем выберите оповещения о счетах или поддержке.']);

  add('support','الدعم|تذكرة|التذاكر|تذاكر|صندوق الدعم|رد على طلب|ارد على طلب|برد على رسالة|support inbox|support ticket|reply to a ticket|help desk|destek|destek talebi|assistance|ticket|поддержки|поддержка|обращение',
    ['الرد على طلب دعم','افتح «الدعم» ثم «صندوق الدعم». اختر الرسالة وتحقّق من المحادثة قبل «كتابة رد» ثم «إرسال الرد». إذا ما ظهر تأكيد الإرسال، حدّث المحادثة قبل إعادة الإرسال.'],
    ['Reply to a support ticket','Open Support and select the message in the inbox. Check the thread, write a reply and send it. If confirmation is missing, refresh the thread before trying again.'],
    ['Destek talebini yanıtlama','Destek kutusundan mesajı seçin. Görüşmeyi kontrol edin, yanıtı yazın ve gönderin. Onay gelmezse tekrar göndermeden önce görüşmeyi yenileyin.'],
    ['Répondre à une demande','Dans la boîte d’assistance, ouvrez la demande. Vérifiez la conversation, rédigez et envoyez la réponse. Sans confirmation, actualisez la conversation avant de renvoyer.'],
    ['Ответ на обращение','В разделе поддержки откройте сообщение и проверьте переписку. Напишите и отправьте ответ. Если подтверждения нет, обновите переписку перед повторной отправкой.']);

  add('server-health','السيرفر|الخادم|حالة السيرفر|فحص السيرفر|استجابة السيرفر|التشخيص|تشخيص|السيرفر بطيء|server health|server status|server check|server response|diagnostics|sunucu|sunucuyu|diagnostic|serveur|сервера|сервер|диагностика',
    ['فحص الخادم','من الرئيسية افتح «وكيل مراقبة السيرفر» وحدّث حالة الخادم. قارن وقت آخر فحص بزمن الاستجابة. إذا بقي التقرير قديمًا، افحص الشبكة قبل الاعتماد على الأرقام أو مشاركة ملخص التشخيص.'],
    ['Check server health','On Home open server monitoring and refresh the status. Check when the test ran and its response time. If the report is old, verify the connection before relying on it or sharing the diagnostic summary.'],
    ['Sunucu kontrolü','Ana sayfada sunucu izlemeyi açıp durumu yenileyin. Son kontrol zamanına ve yanıt süresine bakın. Rapor eskiyse sonuçlara güvenmeden veya özeti paylaşmadan önce ağı kontrol edin.'],
    ['Vérifier le serveur','Dans l’accueil, ouvrez la surveillance du serveur et actualisez son état. Regardez la date du dernier contrôle et le temps de réponse. Si le rapport est ancien, vérifiez le réseau avant de vous y fier.'],
    ['Проверка сервера','На главной откройте мониторинг сервера и обновите статус. Проверьте время последней проверки и задержку ответа. Если отчёт устарел, проверьте соединение, прежде чем использовать данные.']);

  add('admin-login','تغيير كلمة المرور|بغير كلمة المرور|اغير كلمة المرور|غير كلمة مروري|بغير كلمة السر|اغير كلمة السر|كلمة السر|كلمة مروري|كلمة مرور المؤسس|باسورد|تغيير الباسورد|change my password|change password|founder password|parola değiştir|şifremi|changer mon mot de passe|modifier le mot de passe|изменить пароль|сменить пароль|تسجيل الدخول|اسجل دخول|سجل دخول|بسجل دخول|دخول الادارة|بدخل على الادارة|افوت على الادارة|فوت على الادارة|بدخل لادارة مارك|ما بيفتح معي|ما عم يفوت|ماعم يفوت|ماعم يدخل|ما عم يدخل|دخول المؤسس|ما عم يفتح|ماعم يفتح|sign in|log in|login|oturum aç|giriş yap|connexion au compte|me connecter|se connecter|войти|вход',
    ['دخول المؤسس وكلمة المرور','إدارة مارك مخصّصة للمؤسس. راجع اسم المستخدم والاتصال، وانتظر إذا تكرّرت المحاولات. لتغيير كلمة المرور بعد الدخول افتح «الإعدادات» ثم «حساب المؤسس» ثم «تغيير كلمة المرور». لا ترسلها بالدردشة.'],
    ['Founder sign-in and password','Mark Admin requires a founder account. Check the username and connection. Wait if attempts are limited. Once signed in, choose Settings, founder account and Change password. Keep passwords out of chat.'],
    ['Kurucu girişi ve parolası','Mark Yönetimi kurucu hesabı gerektirir. Kullanıcı adını ve ağı kontrol edin. Deneme sınırına ulaştıysanız bekleyin. Girdikten sonra Ayarlar’da kurucu hesabından parolayı değiştirebilirsiniz. Parolanızı sohbette paylaşmayın.'],
    ['Connexion et mot de passe du fondateur','Vérifiez l’identifiant du fondateur et le réseau. Patientez si les tentatives sont limitées. Après connexion, modifiez votre mot de passe dans les réglages du compte fondateur. Ne le transmettez pas ici.'],
    ['Вход и пароль основателя','Проверьте имя пользователя основателя и подключение. Если число попыток ограничено, подождите. После входа сменить пароль можно в настройках аккаунта основателя. Не отправляйте пароль в чат.']);

  // These explain the company apps from the admin side. They never read
  // separate workspaces, messages, payroll records, orders or invoices.
  add('wow-chat','واو شات|واوشات|الشات|الدردشة|المحادثات|صلاحية الشات|wow chat|wow sohbet|sohbet|wow tchat|messagerie|вау чат|чат',
    ['الوصول إلى واو شات','للمحادثات والمكالمات افتح «تطبيقات الشركة» واختر «واو شات». تأكّد من تفعيل التطبيق ومن دور المستخدم قبل تأكيد الحفظ. يفتح الموظف واو شات مباشرة بحساب الشركة المصرّح له.'],
    ['WOW Chat access','For messages and calls open Company apps and choose WOW Chat. Check that the app and the user’s role are enabled before saving. Staff open the chat app directly with their authorized company account.'],
    ['WOW Sohbet erişimi','Mesaj ve aramalar için Şirket uygulamaları’ndan WOW Sohbet’i seçin. Kaydetmeden önce uygulamayı ve kullanıcının rolünü kontrol edin. Çalışan izinli şirket hesabıyla doğrudan sohbet uygulamasına girer.'],
    ['Accès à WOW Tchat','Dans Applications de la société, choisissez WOW Tchat pour les messages et appels. Vérifiez l’application et le rôle avant de confirmer. Le personnel ouvre directement le tchat avec son compte autorisé.'],
    ['Доступ к ВАУ ЧАТ','Для переписки и звонков выберите ВАУ ЧАТ в приложениях компании. Проверьте доступ приложения и роль перед сохранением. Сотрудник открывает чат напрямую с разрешённым аккаунтом компании.']);

  add('wow-showroom','المعرض|الصالة|مبيع الصالة|طلبات المعرض|واو معرض|السلة|سلة المشتريات|showroom|gallery orders|mağaza|mağaza satışları|ventes en magasin|galerie|салон|салоне|витрина',
    ['طلبات المعرض','للوصول إلى الصالة والطلبات، اختر «مبيع الصالة» من «تطبيقات الشركة» وراجع أدوار البيع المسموحة. تأكّد من اسم الشركة قبل تأكيد الحفظ، ثم يفتح الموظف تطبيق المعرض بحسابه.'],
    ['Showroom orders','For the gallery and orders choose Showroom sales in Company apps. Verify the company and allowed sales roles before confirming the changes. Staff can then open the showroom with their own account.'],
    ['Mağaza siparişleri','Galeri ve siparişler için Şirket uygulamaları’ndan Mağaza satışları’nı seçin. Kaydetmeden önce şirketi ve satış rollerini kontrol edin. Çalışan mağazaya kendi hesabıyla girer.'],
    ['Commandes du magasin','Dans Applications de la société, choisissez Ventes en magasin pour la galerie et les commandes. Vérifiez la société et les rôles de vente avant de confirmer. Chacun utilise son propre compte.'],
    ['Заказы в салоне','Для доступа к галерее и заказам выберите «Продажи в салоне» в приложениях компании. Проверьте компанию и роли перед сохранением. Сотрудник входит под своей учётной записью.']);

  add('wow-accounting','المحاسبة|المحاسبه|الرواتب|رواتب الموظفين|الدفتر السحابي|قيود اليومية|ادارة المعمل|رواتب|accounting|payroll|journal entries|muhasebe|bordro|comptabilité|paie|бухгалтерия|бухгалтерии|зарплата',
    ['المحاسبة والرواتب','من «تطبيقات الشركة» اختر «المحاسبة وإدارة المعمل» وراجع الأدوار المسموحة. إذا فتح التطبيق وبقيت الرواتب أو القيود غير ظاهرة، اطلب من المالك مراجعة صلاحيات الحساب للقسم المطلوب.'],
    ['Accounting and payroll','Under Company apps choose Accounting and review allowed roles. If the app opens but payroll or journal entries are missing, ask the owner to check the account’s access to that section.'],
    ['Muhasebe ve bordro','Şirket uygulamaları’nda Muhasebe’yi seçip izinli rolleri kontrol edin. Uygulama açılıyor ancak bordro veya yevmiye görünmüyorsa sahipten ilgili bölümün hesap izinlerini kontrol etmesini isteyin.'],
    ['Comptabilité et paie','Dans Applications de la société, choisissez Comptabilité et vérifiez les rôles. Si la paie ou les écritures restent invisibles, demandez au propriétaire de vérifier les droits du compte pour cette rubrique.'],
    ['Бухгалтерия и зарплата','В приложениях компании выберите бухгалтерию и проверьте роли. Если приложение открывается, но зарплата или проводки не видны, попросите владельца проверить права аккаунта на раздел.']);

  add('wow-management','واو ادارة|واو الادارة|واو للادارة|ادارة واو|واو للاداره|تطبيق المالك|برنامج المالك|ادارة صاحب الشركة|الادارة الذكية|wow management|owner app|wow yönetim|sahip uygulaması|wow gestion|application du propriétaire|wow управление|приложение владельца',
    ['واو للإدارة','«واو للإدارة» مخصّص لمالك الشركة الموثّق. من «تطبيقات الشركة» راجع تفعيله. المالك يراجع حالة البرامج من «التطبيقات» عنده. تفعيل الإدارة يحافظ على صلاحيات الشات والمحاسبة والمعرض.'],
    ['WOW Management','WOW Management is for the verified company owner. Check its status under Company apps. The owner can review app status under Apps. Enabling Management keeps existing Chat, Accounting and Showroom permissions.'],
    ['WOW Yönetim','WOW Yönetim doğrulanmış şirket sahibine özeldir. Şirket uygulamaları’nda etkinliğini kontrol edin. Sahip uygulamaların durumunu görebilir. Yönetimi açmak sohbet, muhasebe ve mağaza izinlerini korur.'],
    ['WOW Gestion','WOW Gestion est réservé au propriétaire vérifié. Vérifiez son activation dans les applications de la société. Le propriétaire y retrouve l’état des applications. Les droits du tchat, de la comptabilité et du magasin sont conservés.'],
    ['WOW Управление','Приложение доступно подтверждённому владельцу компании. Проверьте его активацию в приложениях компании. Владелец видит статус приложений. Права на чат, бухгалтерию и салон сохраняются.']);

  add('proforma','البروفورما|بروفورما|بروفرما|البروفرما|الفواتير الاولية|الفاتورة الاولية|فاتورة اولية|جاهزية الفاتورة|pro forma|proforma|счёт проформа|проформа',
    ['متابعة الفواتير الأولية','لمتابعة جاهزية الفواتير الأولية، راجع «واو شات» و«المحاسبة وإدارة المعمل» معًا في «تطبيقات الشركة». تحتاج المتابعة أيضًا إلى موافقة المالك وصلاحيات الحساب داخل الشركة.'],
    ['Pro forma tracking','To track pro forma invoice readiness, check both WOW Chat and Accounting under Company apps. Tracking also requires the owner’s approval and the appropriate account permissions.'],
    ['Proforma takibi','Proforma hazırlığını izlemek için hem WOW Sohbet’i hem Muhasebe’yi kontrol edin. Şirket sahibinin onayı ve gerekli hesap izinleri de gerekir.'],
    ['Suivi des factures pro forma','Vérifiez WOW Tchat et Comptabilité dans les applications de la société. Le suivi des factures pro forma nécessite aussi l’accord du propriétaire et les droits du compte.'],
    ['Отслеживание проформы','Проверьте доступ к чату и бухгалтерии в приложениях компании. Для отслеживания готовности проформы также нужны согласие владельца и соответствующие права аккаунта.']);

  const locale=lang=>Math.max(0,languages.indexOf(typeof lang==='string'?lang.toLowerCase().split(/[-_]/,1)[0]:'ar'));
  function topics(lang){
    const index=locale(lang);
    return entries.map(({id,copy})=>({id,title:copy[index][0],answer:copy[index][1]}));
  }
  // Normalize diacritics, Arabic spelling variants and Turkish dotted I on
  // both sides of a match. Keep the original display strings untouched.
  function normalize(text){
    return text.normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'')
      .replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ı/g,'i')
      .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  }
  const phrases=entries.map(entry=>({
    entry,
    titles:entry.copy.map(([title])=>normalize(title)),
    aliases:[...new Set(entry.aliases.split('|').filter(Boolean).map(normalize))]
  }));
  const creator=entries.find(row=>row.id==='creator');
  const creatorQuestions=[
    /^(?:مين|من)(?: اللي| الذي| هو| هو اللي| هو يلي| يلي| الي)? (?:عملك|صممك|صنعك|طورك|برمجك|علمك|دربك|انشاك|اسسك|مبرمجك|مصممك|مطورك|موسسك|قام ب(?:برمجتك|تطويرك|تصميمك|تعليمك)|(?:صاحب|موسس|مصمم|مبرمج|مطور|علم|طور|عمل|اسس|برمج|صمم) (?:برنامج |تطبيق )?(?:واو ر(?:و)?بوت|مارك|هالبرنامج|هذا البرنامج))(?: |$)/u,
    /^(?:من هو|مين هو|مين|شو بتعرف عن|احكيلي عن|بتعرف|هل تعرف) (?:المهندس |المبرمج )?معتز(?: بالله(?: حاج شعبان)?)?$/u,
    /^who (?:(?:made|built|developed|taught|designed|trained|created|programmed) you|(?:founded|created|developed|programmed|designed) mark|is (?:the )?founder of mark)(?: |$)/u,
    /^who (?:is|s) (?:engineer )?(?:moataz|mutaz|moutaz)(?: bellah(?: haj shaban)?)?$/u,
    /^(?:seni kim (?:yapti|gelistirdi|tasarladi|programladi|egitti)|mark robot u kim (?:gelistirdi|tasarladi|kurdu)|moataz kim(?:dir)?)(?: |$)/u,
    /^qui (?:a (?:cree|developpe|fonde) mark|t a (?:cree|developpe|programme|appris|forme)|est moataz)(?: |$)/u,
    /^кто (?:тебя (?:создал|разработал|научил|запрограммировал)|(?:создал|разработал) (?:mark|марк|тебя)|такои моатаз)(?: |$)/u
  ];
  const helpRequest=/^(?:كيف|كيفيه|شلون|باي|وين|من وين|فين|اين|ليش|لماذا|ما طريقه|شو طريقه|شو يعني|شو الفرق|ما الفرق|شو لازم|شو اعمل|شو بعمل|ما عم|ماعم|ما قدرت|ما بيفتح|ما بتوصل|مو عم|تعذر|انتهت|الشركه موقوفه|بدي اعرف كيف|بدي اعرف وين|how (?:to|can|do|does|should|would)|where|why|what is the difference|cannot|can t|help with|comment|ou|pourquoi|je n arrive pas|impossible de|как|где|почему|не могу)(?: |$)|(?:^| )(?:nasil|nerede|nereden|neden|niye|acilmiyor|yapamiyorum|gelmiyor)(?: |$)/u;
  // Numbers, contact details, credentials and multi-step changes belong to
  // the caller's authenticated workflows. Never interpolate any input.
  const privateOrLive=/(?:^| )(?:كم|قديش|اديش|رصيد|رصيدي|رقم|شو حاله|شو وضع|شو اخبار|مين عنده|كم باقي|حاليا|اليوم|الان|هلق|how many|how much|right now|today|my balance|combien|aujourd hui|actuellement|kac|bugun|сколько|сегодня|сейчас)(?: |$)/u;
  function answer(question,lang){
    if(typeof question!=='string'||question.length>320||/[\p{N}@<>]|https?:|www\./iu.test(question))return '';
    const query=normalize(question).replace(/^(?:(?:يا واو ر(?:و)?بوت|واو ر(?:و)?بوت|يا مارك|مارك|لو سمحت|من فضلك|مرحبا|اهلا|انت|please|hey mark|bonjour|пожалуиста) )+/u,'');
    if(!query||privateOrLive.test(query))return '';
    const index=locale(lang);
    if(creatorQuestions.some(pattern=>pattern.test(query)))return creator.copy[index][1];
    for(const item of phrases)if(item.titles.includes(query))return item.entry.copy[index][1];
    if(!helpRequest.test(query))return '';
    const words=' '+query.replace(/(^| )(?:و|ف|ب|ل)(ال[\u0621-\u064a]{3,})(?= |$)/gu,'$1$2').replace(/(^| )لل([\u0621-\u064a]{3,})(?= |$)/gu,'$1ال$2')+' ';
    let best='',score=0,tied=false;
    for(const {entry,aliases} of phrases){
      if(entry.id==='creator')continue;
      for(const key of aliases){
        if(!words.includes(' '+key+' '))continue;
        // Specific product guidance takes precedence over generic login
        // and permissions help. Ambiguous matches return to the caller.
        const priority=entry.id==='proforma'?6:entry.id.startsWith('wow-')?4:entry.id==='notifications'?2:
          entry.id==='owner-recovery'||entry.id==='owner-activation'||entry.id==='owner-invite'?3:
          entry.id==='admin-login'?0:1;
        const rank=priority*100+key.split(' ').length;
        if(rank>score){score=rank;best=entry;tied=false;}
        else if(rank===score&&entry!==best)tied=true;
      }
    }
    return best&&!tied?best.copy[index][1]:'';
  }
  const api=Object.freeze({answer,topics});
  if(typeof window!=='undefined')window.WFMarkGuideHelp=api;
  else if(typeof module==='undefined')globalThis.WFMarkGuideHelp=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})();
