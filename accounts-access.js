/* Local owner access and explicitly selected cloud employee workspaces. */
(function(root){
  'use strict';
  const doc=root.document,policy=root.WFAccountPolicy,dataPolicy=root.WFAccountDataPolicy;
  if(!doc||root.WFAccountAccess)return;
  const remoteMode=!!root.WFCloudClient?.isRemoteMode?.()||/(?:^|[?&])wf-cloud=(?:employee|owner)(?:&|$)/.test(root.location?.search||'');
  const businessEntry=['accounting','showroom'].includes(root.WFBusinessApp);
  // Invitation, pairing and activation URLs need all of their handlers before
  // opening a panel. Accelerate only an ordinary launch of the app.
  const earlySurface=businessEntry||root.WFMarkChatApp===true||root.WFAndroidEdition?.management===true;
  const quickEntry=earlySurface&&!root.location?.search&&!root.location?.hash;
  const workspaceEntry=businessEntry||root.WFWorkspaceUI==='mark';
  const sharedEntry=workspaceEntry||root.WFMarkChatApp===true;
  const locales=['ar','en','tr','fr','ru'];
  const words={
    switchBooks:['تبديل الشركة','Switch company','Şirket değiştir','Changer de société','Сменить компанию'],
    loginUpdate:['تحديث التطبيق','Update app','Uygulamayı güncelle','Mettre à jour','Обновить'],
    linkManagement:['ربط بالإدارة','Link Management','Yönetime bağla','Lier à Gestion','Связать с управлением'],
    connectingDevice:['جارٍ التحقق من الربط…','Checking this device…','Cihaz kontrol ediliyor…','Vérification de cet appareil…','Проверяем устройство…'],
    openManagement:['افتح تطبيق الإدارة وسجّل الدخول كصاحب الشركة، ثم ارجع واضغط «ربط بالإدارة».','Sign in as the owner in Management, then come back and tap Link Management.','Yönetim uygulamasında şirket sahibi olarak oturum açın. Ardından buraya dönüp Yönetime bağla’ya dokunun.','Connectez-vous en tant que propriétaire dans Gestion, puis revenez et touchez « Lier à Gestion ».','Войдите как владелец в приложении управления, вернитесь и нажмите «Связать с управлением».'],
    retrySignIn:['تعذّر إكمال الربط. تحقّق من الإنترنت ثم افتح التطبيق مجددًا أو أدخل بيانات حسابك.','Could not finish pairing. Check the connection and reopen the app or sign in manually.','Bağlantı tamamlanamadı. İnterneti kontrol edip uygulamayı yeniden açın veya elle giriş yapın.','Vérifiez la connexion, puis rouvrez l’application ou connectez-vous manuellement.','Проверьте соединение, затем откройте приложение снова или войдите вручную.'],
    checkTeam:['تعذّر ربط هذا التطبيق. تأكد من الإذن مع صاحب الشركة واطلب رمز فريق جديدًا.','Could not link this app. Check access with the owner and ask for a new team code.','Bağlantı kurulamadı. Şirket sahibiyle izni kontrol edin ve yeni bir ekip kodu isteyin.','Liaison impossible. Vérifiez vos droits avec le propriétaire et demandez un nouveau code d’équipe.','Не удалось связать приложение. Уточните доступ у владельца и запросите новый код команды.'],
    subscriptionOwnerHelp:['لمالك الشركة، اختر «اشتراك شركة». بعد الموافقة في إدارة مارك، افتح رابط دعوة المالك أو امسح رمزها لإكمال التفعيل.','Company owners can choose Subscribe. After approval in Mark Admin, open the owner invitation link or scan its QR code to finish setup.','Şirket sahibiyseniz Abonelik’i seçin. Mark Yönetimi onayından sonra sahip davetini açın veya QR kodunu tarayın.','Propriétaire, choisissez Abonnement. Après validation par Mark Admin, ouvrez le lien ou scannez le QR de votre invitation.','Владельцу компании нужно выбрать «Подписка». После одобрения в Mark Admin откройте ссылку приглашения или отсканируйте QR-код.'],
    subscriptionStaffHelp:['طلب الانضمام للعملاء فقط. للموظفين، ينشئ المالك الحساب من «اشتراك الشركة» ثم «إضافة موظف» ويحدّد صلاحيات كل تطبيق.','Join requests are for customers only. For employees, the owner opens Company subscription, chooses Add employee and sets access for each app.','Katılma isteği yalnızca müşteriler içindir. Şirket sahibi, Şirket aboneliği bölümünde Çalışan ekle ile hesap açıp uygulama izinlerini belirler.','La demande d’adhésion est réservée aux clients. Dans Abonnement de l’entreprise, le propriétaire choisit Ajouter un employé et définit les droits par application.','Заявка на вступление предназначена для клиентов. Владелец открывает «Подписка компании», выбирает «Добавить сотрудника» и назначает доступ к приложениям.'],
    subscriptionDeviceHelp:['سجّل بحسابك نفسه في مارك روبوت والمعرض والمحاسبة وWOW CHAT حسب صلاحياتك. لجهاز جديد، يختار المالك «ربط جهاز بحساب موجود» من «اشتراك الشركة». امسح الرمز أو الصق الرابط خلال دقيقتين.','Sign in to Mark Robot, Sales, Accounting and WOW CHAT with the same account where authorized. For a new device, the owner chooses Link a device to an existing account in Company subscription. Scan the QR or paste the link within two minutes.','Mark Robot, Satış, Muhasebe ve WOW CHAT için izinlerinize göre aynı hesabı kullanın. Yeni cihaz için şirket sahibi Şirket aboneliği bölümünden Mevcut hesaba cihaz bağla’yı seçer. İki dakika içinde QR kodunu tarayın veya bağlantıyı yapıştırın.','Utilisez le même compte pour Mark Robot, Ventes, Comptabilité et WOW CHAT selon vos droits. Le propriétaire choisit Associer un appareil à un compte existant dans Abonnement de l’entreprise. Scannez le QR ou collez le lien dans les deux minutes.','Один аккаунт для Mark Robot, продаж, бухгалтерии и WOW CHAT с учётом ваших прав. Владелец выбирает «Привязать устройство к аккаунту» в «Подписка компании». Отсканируйте QR-код или вставьте ссылку в течение двух минут.'],
    appPaused:['الوصول إلى هذا التطبيق متوقف لحسابك. راجع مسؤول الشركة أو اختر تطبيقًا متاحًا.','Access to this app is disabled for your account. Contact your company administrator or choose an available app.','Bu uygulamaya erişiminiz kapalı. Şirket yöneticinize başvurun veya açık bir uygulama seçin.','Votre accès à cette application est désactivé. Contactez votre administrateur ou choisissez une application disponible.','Доступ к этому приложению отключён. Обратитесь к администратору или выберите доступное приложение.'],
    approvalWaiting:['طلب تفعيل حسابك قيد المراجعة. سيفتح البرنامج تلقائيًا بعد الموافقة.','Your activation request is under review. The app will open automatically after approval.','Etkinleştirme isteğiniz inceleniyor. Onaydan sonra uygulama otomatik olarak açılacak.','Votre demande est en cours d’examen. L’application s’ouvrira automatiquement après validation.','Заявка на активацию рассматривается. После одобрения приложение откроется автоматически.'],
    cancelWait:['إلغاء الانتظار','Cancel waiting','Beklemeyi iptal et','Arrêter l’attente','Отменить ожидание'],
    approved:['مبروك! تم تفعيل حسابك.','Congratulations! Your account is active.','Tebrikler! Hesabınız etkinleştirildi.','Félicitations ! Votre compte est activé.','Поздравляем! Ваш аккаунт активирован.'],
    rememberMember:['البقاء مسجّل الدخول على هذا الجهاز','Stay signed in on this device','Bu cihazda oturumumu açık tut','Rester connecté sur cet appareil','Оставаться в системе на этом устройстве'],
    deviceBound:['الحساب مرتبط بجهاز آخر. اطلب من المالك رمز ربط لحسابك نفسه. امسح الرمز أو الصق الرابط خلال دقيقتين.','Account linked to another device. Ask the owner for a pairing code for this account. Scan it or paste the link within two minutes.','Hesap başka bir cihaza bağlı. Şirket sahibinden aynı hesap için eşleştirme kodu isteyin. İki dakika içinde tarayın veya bağlantıyı yapıştırın.','Compte lié à un autre appareil. Demandez au propriétaire un code pour ce compte. Scannez-le ou collez le lien dans les deux minutes.','Аккаунт связан с другим устройством. Запросите у владельца код для этого аккаунта. Отсканируйте его или вставьте ссылку в течение двух минут.'],
    pairDevice:['ربط هذا الجهاز','Link this device','Cihazı bağla','Associer l’appareil','Привязать устройство'],
    devicePending:['الطلب صالح 10 دقائق. طابق الرمز مع المالك ثم ادخل مجددًا بعد موافقته.','Compare the code with the owner. Sign in again after approval. Requests expire in 10 min.','Kodu şirket sahibiyle karşılaştırın. İstek 10 dakika geçerli. Onaydan sonra yeniden giriş yapın.','Comparez le code avec le propriétaire. Demande valable 10 min. Reconnectez-vous après accord.','Сверьте код с владельцем. Заявка действует 10 минут. После одобрения войдите снова.'],
    deviceSingle:['يسمح صاحب الشركة بالدخول من الجهاز الأساسي فقط.','The owner allows sign-in only on the primary device.','Şirket sahibi yalnızca ana cihazdan girişe izin veriyor.','Le propriétaire autorise uniquement l’appareil principal.','Владелец разрешает вход только с основного устройства.'],
    deviceRejected:['رفض صاحب الشركة هذا الطلب. راجعه قبل المحاولة مجددًا.','The owner declined this request. Contact them before retrying.','Şirket sahibi isteği reddetti. Tekrar denemeden önce kendisiyle görüşün.','Le propriétaire a refusé cette demande. Contactez-le avant de réessayer.','Владелец отклонил запрос. Свяжитесь с ним перед новой попыткой.'],
    deviceBlocked:['هذا الجهاز محظور. اطلب من مسؤول الشركة إلغاء الحظر.','This device is blocked. Ask your company administrator to unblock it.','Bu cihaz engellendi. Şirket yöneticinizden engeli kaldırmasını isteyin.','Cet appareil est bloqué. Demandez à votre administrateur de le débloquer.','Устройство заблокировано. Попросите администратора компании разблокировать его.'],
    deviceLimit:['وصلت الشركة إلى الحد المسموح للأجهزة. اطلب من المالك إدارة الأجهزة المرتبطة أو زيادة سعة الباقة.','The company has reached its device limit. Ask the owner to manage linked devices or increase the plan limit.','Şirket cihaz sınırına ulaştı. Şirket sahibinden bağlı cihazları yönetmesini veya paket sınırını artırmasını isteyin.','La société a atteint sa limite d’appareils. Demandez au propriétaire de gérer les appareils associés ou d’augmenter la limite du forfait.','Компания достигла лимита устройств. Попросите владельца проверить связанные устройства или увеличить лимит тарифа.'],
    subscriptionExpired:['انتهى اشتراك الشركة. اطلب من مسؤول الشركة تجديده لتفعيل هذا الجهاز.','The company subscription has expired. Ask your company administrator to renew it to activate this device.','Şirket aboneliği sona erdi. Bu cihazı etkinleştirmek için yöneticinizden aboneliği yenilemesini isteyin.','L’abonnement de la société a expiré. Demandez à votre administrateur de le renouveler pour activer cet appareil.','Подписка компании истекла. Попросите администратора продлить её, чтобы активировать устройство.'],
    deviceStorage:['حدّث التطبيق واسمح بالتخزين على هذا الجهاز، ثم أعد المحاولة.','Update Mark Robot and allow device storage, then try again.','Mark Robot’u güncelleyin ve cihaz depolamasına izin verip tekrar deneyin.','Mettez Mark Robot à jour et autorisez le stockage sur cet appareil, puis réessayez.','Обновите Mark Robot и разрешите хранение данных на этом устройстве, затем повторите попытку.'],
    title:['تسجيل الدخول','Sign in','Giriş yap','Connexion','Вход'],
    introLocal:['استخدم حسابًا محفوظًا على هذا الجهاز.','Use an account saved on this device.','Bu cihazda kayıtlı bir hesabı kullanın.','Utilisez un compte enregistré sur cet appareil.','Используйте аккаунт, сохранённый на этом устройстве.'],
    introCloud:['استخدم الحساب الذي حصلت عليه من شركتك.','Use the account provided by your company.','Şirketinizin verdiği hesabı kullanın.','Utilisez le compte fourni par votre entreprise.','Используйте аккаунт, выданный вашей компанией.'],
    accessOptions:['رمز أو رابط','QR or link','QR veya bağlantı','QR ou lien','QR или ссылка'],
    entryHelp:['دليل التسجيل','Sign-in help','Giriş yardımı','Aide à la connexion','Помощь со входом'],
    entryOwnerHelp:['لتفعيل شركتك، افتح دعوة المالك من إدارة مارك. أكمل بياناتك في صفحة التفعيل ثم عُد للدخول.','To activate your company, open your owner invitation from Mark Admin. Complete setup and return to sign in.','Şirketinizi etkinleştirmek için Mark Yönetimi davetini açın. Kurulumu tamamlayıp girişe dönün.','Ouvrez l’invitation du propriétaire envoyée par Mark Admin. Terminez la configuration puis revenez vous connecter.','Откройте приглашение владельца из панели Mark. Завершите настройку и вернитесь для входа.'],
    entryStaffHelp:['للانضمام، افتح رابط الشركة أو اختر «طلب انضمام». بعد موافقة المسؤول، استخدم اسم الدخول وكلمة المرور اللذين اخترتهما.','Open the company link or choose Join request. Once approved, use the username and password you chose.','Şirket bağlantısını açın veya katılma isteği gönderin. Onaydan sonra seçtiğiniz ad ve parola ile giriş yapın.','Ouvrez le lien de l’entreprise ou envoyez une demande. Après validation, utilisez vos identifiants.','Откройте ссылку компании или отправьте заявку. После одобрения войдите с выбранными данными.'],
    entryDeviceHelp:['لديك حساب؟ أدخل بيانات مارك روبوت نفسها أو امسح رمز الجهاز الذي أصدره المسؤول لك.','Already registered? Use your Mark Robot credentials or scan the device code issued to you.','Mevcut hesabınız için Mark Robot bilgilerinizi veya size verilen cihaz kodunu kullanın.','Utilisez votre compte Mark Robot ou scannez le code appareil qui vous a été attribué.','Уже есть аккаунт? Используйте данные Mark Robot или выданный вам код устройства.'],
    toLogin:['العودة للدخول','Back to sign in','Girişe dön','Retour','Назад ко входу'],
    showroomProduct:['العملاء وعروض الأسعار والفواتير.','Customers, quotes and invoices.','Müşteriler, teklifler ve faturalar.','Clients, devis et factures.','Клиенты, предложения и счета.'],
    accountingProduct:['الحسابات والتكاليف وإدارة المعمل.','Accounts, costs and factory management.','Hesaplar, maliyetler ve üretim yönetimi.','Comptes, coûts et gestion de l’atelier.','Учёт, затраты и управление производством.'],
    businessDeviceHelp:['أدخل بيانات حساب الشركة أو امسح رمز جهازك الذي أصدره المسؤول.','Use your company account or scan the device code from your administrator.','Şirket hesabınızla giriş yapın veya yöneticinin verdiği cihaz kodunu tarayın.','Utilisez votre compte d’entreprise ou scannez le code fourni pour cet appareil.','Войдите с учётной записью компании или отсканируйте код устройства от администратора.'],
    businessOwnerHelp:['لتفعيل شركتك، افتح دعوة المالك من المسؤول وأكمل بياناتك ثم عُد لتسجيل الدخول.','Open the owner invitation from your administrator, complete setup, then return to sign in.','Yönetici tarafından iletilen sahip davetini açın, kurulumu tamamlayın ve giriş yapın.','Ouvrez l’invitation du propriétaire, terminez la configuration puis revenez vous connecter.','Откройте приглашение владельца, завершите настройку и вернитесь для входа.'],
    chatOffline:['أنت غير متصل بالإنترنت. اتصل بالشبكة لتسجيل الدخول.','You’re offline. Connect to the internet to sign in.','Çevrimdışısınız. Giriş yapmak için internete bağlanın.','Vous êtes hors ligne. Connectez-vous à Internet pour vous identifier.','Нет сети. Для входа подключитесь к интернету.'],
    businessNetwork:['تعذّر الاتصال بخادم الشركة. تحقق من الإنترنت ثم أعد المحاولة.','Could not reach the company server. Check your connection and retry.','Şirket sunucusuna bağlanılamadı. Bağlantınızı kontrol edip yeniden deneyin.','Connexion au serveur impossible. Vérifiez Internet et réessayez.','Не удалось подключиться к серверу компании. Проверьте Интернет и повторите попытку.'],
    businessStorage:['حدّث التطبيق واسمح بالتخزين على هذا الجهاز، ثم أعد المحاولة.','Update the app and allow device storage, then try again.','Uygulamayı güncelleyin, cihaz depolamasına izin verin ve tekrar deneyin.','Mettez l’application à jour et autorisez le stockage sur cet appareil, puis réessayez.','Обновите приложение и разрешите хранение данных на этом устройстве, затем повторите попытку.'],
    businessCloud:['تتحقّق الشركة من حسابك وصلاحياتك عند تسجيل الدخول.','Your account and permissions are verified when you sign in.','Giriş yaptığınızda hesabınız ve izinleriniz doğrulanır.','Votre compte et vos droits sont vérifiés à la connexion.','При входе проверяются ваша учётная запись и права доступа.'],
    chatProduct:['محادثات فريقك ومكالماته وملفاته.','Your team’s conversations, calls and files.','Ekibinizin sohbetleri, aramaları ve dosyaları.','Les discussions, appels et fichiers de votre équipe.','Чаты, звонки и файлы вашей команды.'],
    productLine:['الفواتير والمخزون والحسابات في مكان واحد.','Invoices, inventory and accounts in one place.','Faturalar, stok ve hesaplar tek yerde.','Factures, stocks et comptes au même endroit.','Счета, товары и учёт в одном месте.'],
    setup:['إعداد الوصول','Set up access','Erişimi ayarla','Configurer l’accès','Настроить доступ'],
    sessionInfo:['عن هذه الجلسة','About this session','Oturum hakkında','À propos de la session','Об этом сеансе'],
    chooseLanguage:['اختر اللغة','Choose a language','Dil seçin','Choisir une langue','Выберите язык'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    ownerQr:['تفعيل شركتي','Set up company','Şirketi etkinleştir','Activer ma société','Активация компании'],
    companyQr:['انضمام','Join company','Şirkete katıl','Rejoindre','Вступить'],
    deviceQr:['رمز الجهاز','Device QR','Cihaz QR','QR appareil','QR устройства'],
    entryScan:['مسح الرمز','Scan QR','QR tara','Scanner le QR','Сканировать QR'],
    entryApply:['طلب انضمام','Join request','Katılma isteği','Demande d’accès','Заявка'],
    entryInstall:['تثبيت','Install','Yükle','Installer','Установка'],
    entryKeyboard:['اللوحة','Keyboard','Klavye','Clavier','Клавиатура'],
    entrySession:['الجلسة','Session','Oturum','Session','Сеанс'],
    signIn:['دخول','Sign in','Giriş yap','Se connecter','Войти'],
    entered:['تم تسجيل الدخول','Signed in','Oturum açıldı','Connexion réussie','Вход выполнен'],
    codeFailed:['تعذّر استخدام رمز الدخول. قد تكون صلاحيته انتهت أو تم استخدامه. اطلب رمزًا جديدًا أو ادخل باسم المستخدم وكلمة المرور.','This sign-in code could not be used. It may have expired or already been used. Request a new code or enter your username and password.','Giriş kodu kullanılamadı. Süresi dolmuş veya daha önce kullanılmış olabilir. Yeni bir kod isteyin ya da kullanıcı adınız ve parolanızla giriş yapın.','Ce code de connexion ne fonctionne pas. Il a peut-être expiré ou déjà été utilisé. Demandez un nouveau code ou saisissez votre identifiant et votre mot de passe.','Код входа не сработал. Возможно, он истёк или уже использован. Запросите новый код или введите имя пользователя и пароль.'],
    missingUser:['أدخل اسم الدخول.','Enter your username.','Kullanıcı adınızı girin.','Saisissez votre identifiant.','Введите имя пользователя.'],
    missingPassword:['أدخل كلمة المرور.','Enter your password.','Parolanızı girin.','Saisissez votre mot de passe.','Введите пароль.'],
    username:['اسم الدخول','Username','Kullanıcı adı','Identifiant','Имя пользователя'],
    password:['كلمة المرور','Password','Parola','Mot de passe','Пароль'],
    show:['إظهار كلمة المرور','Show password','Parolayı göster','Afficher le mot de passe','Показать пароль'],hide:['إخفاء كلمة المرور','Hide password','Parolayı gizle','Masquer le mot de passe','Скрыть пароль'],
    entering:['جارٍ التحقق…','Checking…','Kontrol ediliyor…','Vérification…','Проверка…'],
    local:['حسابات هذا الجهاز. إدارة الربط السحابي متاحة في الإعدادات.','Accounts on this device. Manage the cloud connection in Settings.','Bu cihazdaki hesaplar. Bulut bağlantısını Ayarlar bölümünde yönetin.','Comptes de cet appareil. Gérez la connexion cloud dans les paramètres.','Учётные записи этого устройства. Облачное подключение настраивается в параметрах.'],
    cloud:['هذه مساحة حساب سحابي. يُتحقق من حسابك وصلاحياتك على خادم مارك ربوت.','This is a cloud account workspace. Mark Robot verifies your account and permissions on the server.','Bu bir bulut hesabı çalışma alanıdır. Mark Robot, hesabınızı ve izinlerinizi sunucuda doğrular.','Cet espace utilise un compte cloud. Mark Robot vérifie le compte et ses droits sur le serveur.','Это рабочее пространство облачной учётной записи. Mark Robot проверяет учётную запись и права на сервере.'],
    network:['تعذّر الاتصال بخادم مارك ربوت. تحقق من الإنترنت ثم أعد المحاولة.','Could not connect to Mark Robot. Check your connection and retry.','Mark Robot sunucusuna bağlanılamadı. Bağlantınızı kontrol edip yeniden deneyin.','Connexion à Mark Robot impossible. Vérifiez Internet et réessayez.','Не удалось подключиться к Mark Robot. Проверьте Интернет и повторите попытку.'],
    cloudUnavailable:['الربط السحابي غير جاهز على هذه النسخة. أعد تحميل البرنامج أو راجع المالك.','Cloud access is not ready in this version. Reload the app or contact the owner.','Bu sürümde bulut erişimi hazır değil. Uygulamayı yenileyin veya işletme sahibine başvurun.','L’accès cloud n’est pas prêt dans cette version. Rechargez l’application ou contactez le propriétaire.','Облачный доступ в этой версии не готов. Обновите приложение или обратитесь к владельцу.'],
    session:['عند تذكّر هذا الجهاز، تستطيع فتح البرنامج من جديد بحسابك. سجّل الخروج قبل تسليم الجهاز لشخص آخر.','A remembered device can reopen your account. Sign out before handing it to another person.','Hatırlanan cihazda hesabınızı yeniden açabilirsiniz. Cihazı başka birine vermeden önce çıkış yapın.','Un appareil mémorisé peut rouvrir votre compte. Déconnectez-vous avant de le confier à une autre personne.','На запомненном устройстве можно снова открыть ваш аккаунт. Выйдите перед передачей устройства другому человеку.'],
    failed:['اسم الدخول أو كلمة المرور غير صحيحين، أو الحساب غير متاح.','The username or password is incorrect, or the account is unavailable.','Kullanıcı adı veya parola yanlış ya da hesap kullanılamıyor.','Identifiant ou mot de passe incorrect, ou compte indisponible.','Неверное имя или пароль, либо учётная запись недоступна.'],
    storage:['تعذّر قراءة حسابات الجهاز. أعد المحاولة؛ لم تُفتح البيانات.','Device accounts could not be read. Retry; business data remains locked.','Cihaz hesapları okunamadı. Yeniden deneyin; veriler kilitli kalır.','Impossible de lire les comptes. Réessayez ; les données restent verrouillées.','Не удалось прочитать учётные записи. Данные остаются заблокированы.'],
    retry:['إعادة المحاولة','Retry','Yeniden dene','Réessayer','Повторить'],
    denied:['هذا الإجراء غير متاح لصلاحيات حسابك.','Your account does not have permission for this action.','Hesabınız bu işlem için yetkili değil.','Votre compte n’autorise pas cette action.','У вашей учётной записи нет прав на это действие.'],
    founder:['مدير المنصة الموثّق','Verified platform administrator','Doğrulanmış platform yöneticisi','Administrateur de plateforme vérifié','Подтверждённый администратор платформы'],
    lock:['قفل وتبديل الحساب','Lock and switch account','Kilitle ve hesap değiştir','Verrouiller et changer de compte','Заблокировать и сменить пользователя'],
    switch:['تبديل الحساب','Switch account','Hesap değiştir','Changer de compte','Сменить пользователя'],
    employee:['موظف','Employee','Çalışan','Employé','Сотрудник'],
    lockConfirm:['سيُقفل البرنامج وتُغلق النماذج المفتوحة. احفظ تعديلاتك أولًا. هل تريد المتابعة؟','The app will lock and close open forms. Save your changes first. Continue?','Uygulama kilitlenecek ve açık formlar kapanacak. Önce değişikliklerinizi kaydedin. Devam edilsin mi?','L’application se verrouillera et fermera les formulaires. Enregistrez vos modifications. Continuer ?','Приложение заблокируется, открытые формы закроются. Сначала сохраните изменения. Продолжить?'],
    noAccess:['لم تُحدد أقسام متاحة لهذا الحساب. اطلب من المالك تعديل صلاحياته.','No sections are assigned to this account. Ask the owner to update its permissions.','Bu hesaba bölüm atanmadı. İşletme sahibinden izinleri güncellemesini isteyin.','Aucune rubrique n’est autorisée. Demandez au propriétaire de modifier les droits.','Для этой учётной записи не разрешено ни одного раздела. Обратитесь к владельцу.'],
    language:['اللغة','Language','Dil','Langue','Язык'],
    auditFailed:['حُفظ التغيير، لكن تعذّر تسجيل نشاط الحساب.','The change was saved, but account activity could not be recorded.','Değişiklik kaydedildi ancak hesap etkinliği kaydedilemedi.','La modification est enregistrée, mais pas l’activité du compte.','Изменение сохранено, но записать активность не удалось.']
  };
  const locale=()=>locales.includes(doc.documentElement.lang)?doc.documentElement.lang:'ar';
  const signInErrors=new Map(Object.entries({
    DEVICE_APPROVAL_PENDING:'devicePending',DEVICE_REQUEST_REJECTED:'deviceRejected',DEVICE_SINGLE_ONLY:'deviceSingle',
    DEVICE_ALREADY_BOUND:'deviceBound',DEVICE_BLOCKED:'deviceBlocked',DEVICE_PROOF_REQUIRED:'deviceStorage',
    DEVICE_LIMIT_REACHED:'deviceLimit',SUBSCRIPTION_EXPIRED:'subscriptionExpired',NETWORK:'network',
    CLOUD_UNCONFIGURED:'cloudUnavailable',IDENTITY_STORAGE:'storage',STORAGE_ERROR:'storage',
    IDENTITY_STATE_INVALID:'storage',CONFLICT:'storage'
  }));
  const entryText=workspaceEntry?{entryOwnerHelp:'businessOwnerHelp',entryDeviceHelp:'businessDeviceHelp',cloud:'businessCloud',network:'businessNetwork',deviceStorage:'businessStorage'}:root.WFMarkChatApp?{network:'businessNetwork'}:{};
  root.WOWChatBrand?.localize?.(words);
  const text=key=>words[entryText[key]||key][locales.indexOf(locale())];
  const make=(tag,cls,caption)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(caption!==undefined)el.textContent=caption;return el;};
  const lockIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>';
  const ownerIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6zM8 12l3 3 5-6"/></svg>';
  const icons={
    user:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/>',
    key:'<rect x="4.5" y="10" width="15" height="10.5" rx="2.5"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v2.5"/>',
    eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff:'<path d="M3 3l18 18M10.6 5.1 12 5c6.5 0 10 7 10 7a19 19 0 0 1-3.5 4.5M6 6.8A19 19 0 0 0 2 12s3.5 7 10 7c1.6 0 3-.4 4.3-1M10 10a3 3 0 0 0 4.1 4.1"/>',
    arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',down:'<path d="m7 10 5 5 5-5"/>',
    globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18Z"/>',
    check:'<path d="m5 12 4.5 4.5L19 7"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.2"/>',
    retry:'<path d="M20 7v5h-5M20 12a8 8 0 1 0-2 5"/>'
  };
  const icon=name=>'<svg class="wf-login-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
  const symbol=name=>{const span=make('span','wf-login-symbol');span.innerHTML=icon(name);return span;};
  const languageNames={ar:'العربية',en:'English',tr:'Türkçe',fr:'Français',ru:'Русский'};
  function languageFlag(lang){
    const node=make('span','wf-login-flag');node.setAttribute('aria-hidden','true');
    const flag=doc.querySelector('.wf-language-card[data-language="'+lang+'"] .wf-flag');
    if(flag){const copy=flag.cloneNode(true);copy.removeAttribute('role');copy.removeAttribute('aria-label');copy.removeAttribute('data-wf-ui-aria-label');node.append(copy);}
    else if(lang==='ar'){
      const image=make('img','wf-flag');image.alt='';image.src='/assets/country-flags/sy.svg';node.append(image);
    }else node.textContent=({en:'🇬🇧',tr:'🇹🇷',fr:'🇫🇷',ru:'🇷🇺'})[lang];
    return node;
  }
  function languagePicker(){
    const trigger=make('button','wf-login-language'),current=make('span'),dialog=make('dialog','wf-login-language-dialog');
    trigger.id='wfAccountLanguage';trigger.type='button';trigger.setAttribute('aria-haspopup','dialog');
    dialog.id='wfAccountLanguageDialog';trigger.setAttribute('aria-controls',dialog.id);
    const heading=make('div','wf-login-dialog-head'),title=make('h2'),close=make('button','wf-login-close');
    title.id='wfAccountLanguageTitle';dialog.setAttribute('aria-labelledby',title.id);
    close.type='button';close.append(symbol('close'));heading.append(title,close);dialog.append(heading);
    const choices=new Map(),list=make('div','wf-login-language-list');
    for(const lang of locales){
      const button=make('button','wf-login-language-option'),name=make('span','',languageNames[lang]);
      name.lang=lang;name.dir=lang==='ar'?'rtl':'ltr';button.type='button';button.dataset.lang=lang;
      button.append(languageFlag(lang),name,symbol('check'));list.append(button);choices.set(lang,button);
      button.addEventListener('click',()=>{
        doc.documentElement.lang=lang;doc.documentElement.dir=lang==='ar'?'rtl':'ltr';
        try{if(!root.WFDeviceLocale?.remember(lang))root.localStorage.setItem('wf_lang',lang);}catch(_){}
        translateLock();dialog.close();
        // WebKit can leave focus on the previous field until the asynchronous close event.
        if(!lockSurface.hidden&&doc.activeElement!==trigger)trigger.focus({preventScroll:true});
      });
    }
    trigger.append(symbol('globe'),current,symbol('down'));dialog.append(list);
    // Keep the choice next to the control. The browser owns focus containment,
    // Escape, Android Back and the rest of the modal lifecycle.
    function anchor(){
      const box=trigger.getBoundingClientRect();
      dialog.style.setProperty('--wf-choice-y',Math.round(box.bottom+6)+'px');
      dialog.style.setProperty('--wf-choice-x',Math.round(box.left+box.width/2)+'px');
    }
    function open(){
      if(dialog.open)return;
      anchor();
      for(const [lang,option] of choices)option.toggleAttribute('autofocus',lang===locale());
      dialog.showModal();
      trigger.setAttribute('aria-expanded','true');
      root.addEventListener('resize',anchor);
    }
    trigger.setAttribute('aria-expanded','false');
    trigger.addEventListener('click',open);
    close.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
    dialog.addEventListener('close',()=>{
      if(dialog.open)return;
      root.removeEventListener('resize',anchor);
      trigger.setAttribute('aria-expanded','false');
      if(!lockSurface.hidden&&doc.activeElement===doc.body)trigger.focus({preventScroll:true});
    });
    function translate(){
      const lang=locale();current.textContent=languageNames[lang];current.lang=lang;
      trigger.setAttribute('aria-label',text('language')+' · '+languageNames[lang]);
      title.textContent=text('chooseLanguage');close.setAttribute('aria-label',text('close'));
      for(const [id,b] of choices)b.setAttribute('aria-pressed',String(id===lang));
    }
    return {trigger,dialog,translate};
  }
  function markFace(){
    const face=make('div','wf-login-face');face.setAttribute('aria-hidden','true');face.dataset.pose='idle';
    // Original Mark eye, brow, glints and two mouth poses from the logo and dashboard face.
    const eye=x=>'<g transform="translate('+x+' 147.84)"><path class="wf-login-brow" d="M -29 -70 Q 0 -80 29 -70"/><g class="wf-login-gaze"><g class="wf-login-blink"><ellipse rx="34" ry="50"/><ellipse class="wf-login-glint" cx="-10" cy="-18" rx="10" ry="13"/><circle class="wf-login-small-glint" cx="13" cy="19" r="4"/></g></g></g>';
    face.innerHTML='<svg viewBox="94 44 412 255" focusable="false">'+eye(174)+eye(426)+'<path class="wf-login-smile" d="M 274 252.72 Q 300 273.72 326 252.72"/><path class="wf-login-success-smile" d="M 264 252.72 Q 300 284.72 336 252.72"/></svg>';
    return face;
  }
  let service,ready,booted=false,checking=true,refreshing=null,reloading=false,loginBusy=false,loginResolve,loginWait;
  let explicitLockPending=false,resumeChecking=false;
  let lockSurface,loginForm,username,password,submit,status,showPassword,loginTitle,loginIntro,localNote,sessionNote,picker,sessionButton;
  let face,productLine,setupTitle,sessionInfo,userCaption,passwordCaption,submitCaption,cancelCaption,retryButton,retryCaption;
  let pairButton,pairCaption,pairChecking=false;
  function updatePairButton(){
    if(!pairButton)return;
    const busy=pairChecking&&!loginBusy;
    const hidden=loginBusy||!!username.value||!!password.value||lockSurface.hidden||
      loginForm.hidden||(!busy&&!service?.canPairOnDevice?.());
    const caption=text(busy?'connectingDevice':'linkManagement');
    if(pairButton.hidden!==hidden)pairButton.hidden=hidden;
    if(pairButton.disabled!==busy)pairButton.disabled=busy;
    if(pairCaption.textContent!==caption)pairCaption.textContent=caption;
    if(pairButton.getAttribute('aria-busy')!==String(busy))pairButton.setAttribute('aria-busy',String(busy));
  }
  let statusKey='',translatedLanguage='',deviceCode;
  let approvalMatch='';
  const statusMessage=()=>statusKey?(approvalMatch?'\u2066'+approvalMatch+'\u2069 · ':'')+text(statusKey):'';
  function feedback(key='',tone='',matchCode=''){
    const wasBound=statusKey==='deviceBound';
    approvalMatch=key==='devicePending'&&/^[A-F0-9]{6}$/.test(matchCode)?matchCode:'';
    statusKey=key;
    const message=statusMessage();
    if(status.dataset.tone!==tone)status.dataset.tone=tone;
    if(status.textContent!==message)status.textContent=message;
    if(wasBound!==(key==='deviceBound'))entryLayout?.updateAccess?.();
  }
  function pose(next,rejected=false){
    if(!face)return;
    if(face.dataset.pose!==next)face.dataset.pose=next;
    if(workspaceEntry)face.toggleAttribute('data-rejected',rejected);
  }
  let rememberMember,rememberCaption,waitingForApproval=false,cancelWait;
  function celebrateActivation(){
    if(workspaceEntry&&typeof root.showToast==='function'&&doc.getElementById('toastBox')){
      root.showToast(text('approved'),'ok');return;
    }
    const notice=make('aside','wf-activation-notice'),message=make('strong'),bubbles=make('span','wf-activation-bubbles');
    notice.setAttribute('role','status');bubbles.setAttribute('aria-hidden','true');
    for(let i=0;i<9;i++)bubbles.append(make('i'));
    notice.append(bubbles,message);doc.body.append(notice);
    message.textContent=text('approved');
    root.setTimeout(()=>notice.remove(),6000);
  }
  async function waitForApproval(workspaceId,approvalToken){
    waitingForApproval=true;cancelWait.hidden=false;feedback('approvalWaiting','pending');translateLock();
    let delay=4000;
    try{
      while(waitingForApproval){
        await new Promise(resolve=>{
          const finish=()=>{root.clearTimeout(timer);cancelWait.onclick=null;resolve();};
          const timer=root.setTimeout(finish,delay);
          cancelWait.onclick=()=>{waitingForApproval=false;finish();};
        });
        if(!waitingForApproval)return false;
        if(doc.hidden||root.navigator?.onLine===false)continue;
        cancelWait.onclick=()=>{waitingForApproval=false;};
        try{
          const result=await service.request('auth.ownerApprovalStatus',{workspaceId,approvalToken},{authenticated:false});
          if(!waitingForApproval)return false;
          if(result.workspaceId!==workspaceId||!['pending','approved'].includes(result.state))throw Error('INVALID_RESPONSE');
          if(result.state==='approved')return true;
          delay=5000;
        }catch(error){
          if(error?.code!=='NETWORK'&&error?.status!==429&&!(error?.status>=500))throw error;
          delay=Math.min(delay*2,30000);
        }
      }
      return false;
    }finally{waitingForApproval=false;cancelWait.onclick=null;cancelWait.hidden=true;feedback();}
  }
  let ownerInvite,companyJoin,customerAuthSurface,founderBadge,founderScope='',founderVerified=false,founderGeneration=0;
  function badgeScope(state){
    if(!remoteMode||root.navigator?.onLine===false||!state?.authenticated||state.offlineVerified||state.connection!=='online'||!state.currentAccount)return '';
    return JSON.stringify([state.workspaceId,state.currentAccount.id,state.sessionVersion,state.authGeneration,state.lastVerifiedAt]);
  }
  function refreshFounder(state){
    const scope=badgeScope(state);if(scope===founderScope)return;
    founderScope=scope;founderVerified=false;const generation=++founderGeneration;
    if(founderBadge)founderBadge.hidden=true;
    if(!scope||!service?.request)return;
    service.request('platform.identity').then(result=>{
      if(generation!==founderGeneration||scope!==badgeScope(snapshot()))return;
      founderVerified=result.verifiedFounder===true;
      if(founderBadge)founderBadge.hidden=!founderVerified;
    }).catch(()=>{});
  }
  root.addEventListener('offline',()=>refreshFounder(snapshot()));
  root.addEventListener('online',()=>refreshFounder(snapshot()));
  let lastSnapshot=null,lastUIKey='',controlsQueued=false,channel=null;
  const auditActions=new WeakMap();
  const hiddenDisplays=new WeakMap();
  function snapshot(){return service?.getSnapshot()||lastSnapshot||{configured:true,currentAccount:null,revision:0};}
  const management=root.WFAndroidEdition?.management===true;
  const surface=management?'management':root.WFMarkChatApp?'chat':root.WFBusinessApp||'mark';
  // Keep the account's independent Chat grant, but never open its page
  // inside Accounting or Sales, including restored offline routes.
  const separateChat=surface==='accounting'||surface==='showroom';
  // Standalone apps must not open a design workspace, even for the owner
  // or while restoring a route saved by an older offline installation.
  const mainDesign=surface==='mark';
  const designRoutes=new Set(['cad','mark-designer','mark-designer-collection','smart-studio']);
  const inEdition=route=>{
    const page=String(route).replace(/^#/,'');
    if(separateChat&&page==='chat')return false;
    if(!mainDesign&&designRoutes.has(page))return false;
    return !management||page!=='chat'&&root.WFBusinessRoutes?.directory(page)===true;
  };
  let needsVerification=management&&root.navigator?.onLine===false;
  const sectionsByApp=new Map([
    ['chat','chat'],['finance','accounting'],['payroll','accounting'],['metals','accounting'],
    ['manufacturing','accounting'],['costs','accounting'],['materials','accounting'],['purchasing','accounting'],['gallery','showroom'],['orders','showroom'],['myorders','showroom'],
    ['assistant','mark'],['server','mark']
  ]);
  // A linked local owner still has a separate local identity. Never reuse the
  // previous cloud account's choices after disconnecting or changing owners.
  let linked=null;
  const bundledApps=['mark','chat','showroom','accounting'];
  // Match the standalone landing routes and wow_apps.role_usable even on older
  // snapshots where allowedApps only reflects the company's subscription.
  const entryRoutes=new Map([
    ['chat',['chat']],
    ['showroom',['companies','products','invoices','gallery','cart','select-client-type']],
    ['accounting',['finance','cashboxes','manufacturing','product-costs','reports','workflows','purchase-planner','payroll','metals','material-library','cost-analysis','server-admin']]
  ]);
  const separateLedger=a=>a?.bookAccess==='second'||a?.bookAccess==='none';
  function ledgerLanding(){
    const a=snapshot().currentAccount;
    return remoteMode&&surface==='accounting'&&(separateLedger(a)||a?.bookAccess==='both'&&!entryRoutes.get('accounting').some(route=>policy.canRoute(a,route)));
  }
  function hasEntryRoute(app,account){
    if(account?.bookAccess==='both'&&app==='accounting')return true;
    if(separateLedger(account))return app==='accounting'&&account.bookAccess==='second';
    const routes=entryRoutes.get(app);
    return !routes||routes.some(route=>policy.canRoute(account,route));
  }
  function canStartSession(state){
    const account=state.currentAccount;
    if(remoteMode&&['second','both'].includes(account?.bookAccess)&&surface==='accounting'&&
      (state.authenticated||state.offlineVerified===true)&&appAllowed(surface,state))return true;
    // An employee without any module grants can still reach the restricted
    // dialog. beforeInit waits at that dialog until the server allows entry.
    return !!policy.safeHome(account)||!!(remoteMode&&state.authenticated&&entryRoutes.has(surface)&&
      account?.status==='active'&&account.role!=='customer'&&!appAllowed(surface,state));
  }
  function appAllowed(app,state){
    if(typeof app!=='string'||app==='platform'||!/^[a-z][a-z0-9-]{0,39}$/.test(app))return false;
    const scope=remoteMode?state:state.currentAccount?.role==='owner'&&linked?.linkedOwner&&linked.authenticated?linked:null;
    if(app==='management'&&(!remoteMode||!scope?.authenticated||scope.offlineVerified||!scope.workspaceId||
        scope.mode!=='remote'||scope.currentAccount?.role!=='owner'||!scope.userId||scope.userId!==scope.currentAccount.id||
        needsVerification||root.navigator?.onLine===false||!scope.allowedApps?.includes?.('management')))return false;
    if(!scope)return bundledApps.includes(app);
    if(!scope.currentAccount||scope.currentAccount.status!=='active'||!(scope.authenticated||scope.offlineVerified))return false;
    if(remoteMode&&app===surface&&!hasEntryRoute(app,scope.currentAccount))return false;
    // An offline grant only covers the built-in projections. Legacy snapshots
    // cannot implicitly authorize a newly discovered app.
    if(scope.offlineVerified&&!bundledApps.includes(app))return false;
    const allowed=scope.allowedApps===undefined?bundledApps:scope.allowedApps;
    return Array.isArray(allowed)&&allowed.includes(app)&&
      (scope.restrictedApps===undefined||Array.isArray(scope.restrictedApps)&&!scope.restrictedApps.includes(app));
  }
  const scopeKey=state=>JSON.stringify([state?.workspaceId,state?.userId,state?.authenticated,state?.offlineVerified,
    state?.linkedOwner,state?.allowedApps,state?.restrictedApps,management&&needsVerification]);
  const managementRoutes=new Map([
    ['accounting','finance cashboxes reports payroll metals manufacturing workflows product-costs cost-analysis material-library purchase-planner purchase-followup review-center add-product'],
    ['showroom','cart select-client-type select-invoice-type create-invoice gallery gallery-orders my-orders gallery-studio add-company'],
    ['business','companies invoices payment-management invoice-archive products exchange quick-barcode package-labels print-history wfAccountStatementNav wfShowroomCardsNav']
  ].flatMap(([app,routes])=>routes.split(' ').map(route=>[route,app])));
  function hasBusiness(state){return appAllowed('accounting',state)||appAllowed('showroom',state);}
  function routeAllowed(state,route){
    if(!inEdition(route))return false;
    if(!management)return true;
    const app=managementRoutes.get(route);
    return app==='business'?hasBusiness(state):!app||appAllowed(app,state);
  }
  function inScope(state,key){
    if(separateLedger(state.currentAccount))return false;
    if(!appAllowed(surface,state))return false;
    if(management&&(key==='@edition:blocked'||/^(?:assistant|server|cad|designer)\./.test(key)))return false;
    if(typeof key!=='string')return true;
    if(key.startsWith('@route:')){
      if(!routeAllowed(state,key.slice(7)))return false;
      if(key==='@route:workflows')return appAllowed('accounting',state);
      key=policy.permissionForRoute(key.slice(7));
    }
    const app=sectionsByApp.get(key?.split('.')[0]);
    return !app||appAllowed(app,state);
  }
  let appGate,resolveGate,pendingGate,deniedCheck=0;
  function checkApp(state){
    const route=doc.querySelector('.page.active')?.id?.replace(/^page-/,'');
    const section=route==='workflows'?'accounting':route&&sectionsByApp.get(policy.permissionForRoute(route)?.split('.')[0]);
    if(management&&route&&appAllowed(surface,state)&&!routeAllowed(state,route)){
      if(resumeChecking)return;
      root.showPage?.('dashboard',false);
      if(appGate){appGate.close();appGate.remove();appGate=null;resolveGate?.();resolveGate=pendingGate=null;}
      return;
    }
    const paused=!appAllowed(surface,state)?surface:section&&!appAllowed(section,state)?section:null;
    if(!paused){
      appGate?.close();appGate?.remove();appGate=null;resolveGate?.();resolveGate=pendingGate=null;return;
    }
    if(!appGate){
      const gate=make('dialog','wf-app-restricted');
      appGate=gate;
      // Repeated Back/Escape requests can produce a non-cancelable close.
      // Keep retry and sign-out available until access is actually restored.
      gate.setAttribute('closedby','none');
      gate.onkeydown=event=>{if(event.key==='Escape')event.preventDefault();};
      gate.oncancel=event=>event.preventDefault();
      gate.onclose=()=>{
        if(appGate!==gate||gate.open||!gate.isConnected||explicitLockPending||reloading)return;
        const current=snapshot();
        if(current.currentAccount)checkApp(current);
      };
      appGate.setAttribute('aria-labelledby','wf-app-restricted-title');
      pendingGate=new Promise(resolve=>{resolveGate=resolve;});
      doc.body.append(appGate);
    }
    const names={...(management?{management:root.WFAndroidEdition.name()}:{}),mark:root.WOWChatBrand?.standalone?(locale()==='ar'?'واو روبوت':'WOW Robot'):(locale()==='ar'?'مارك روبوت':'Mark Robot'),chat:'WOW CHAT',
      showroom:root.WFBusinessRoutes?.name('showroom')||'WOW Sales',accounting:root.WFBusinessRoutes?.name('accounting')||'WOW Accounting'};
    const title=make('h2','',names[paused]||paused);title.id='wf-app-restricted-title';
    const reconnecting=management&&state.currentAccount?.role==='owner'&&state.currentAccount?.status==='active'&&
      state.allowedApps?.includes?.('management')&&(needsVerification||root.navigator?.onLine===false);
    appGate.replaceChildren(title,make('p','',text(reconnecting?'businessNetwork':'appPaused')));
    for(const [key,name] of Object.entries(names)){
      // A paused submodule can still offer a return to this app's own authorized home.
      if(management||businessEntry&&key!==surface)continue;
      if(!appAllowed(key,state)||!hasEntryRoute(key,state.currentAccount))continue;
      const a=make('a','',name),url=new URL(key==='mark'?'/':'/'+key+'/',root.location.origin);
      const mode=new URLSearchParams(root.location.search).get('wf-cloud');
      if(['employee','owner'].includes(mode))url.searchParams.set('wf-cloud',mode);
      if(/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(state.workspaceId))url.searchParams.set('workspace',state.workspaceId);
      a.href=url.href;appGate.append(a);
    }
    const retry=make('button','',text('retry')),lock=make('button','',text('lock'));
    retry.onclick=async()=>{retry.disabled=true;try{await (remoteMode?fresh():root.WFCloud.refresh());}catch{root.showToast?.(text('denied'),'er');}finally{retry.disabled=false;}};
    root.WFSubscriptionWorkspace?.addRestrictedAction?.(appGate,paused);
    lock.onclick=()=>requestLock(true);appGate.append(retry,lock);
    if(!appGate.open)appGate.showModal();
    return pendingGate;
  }
  // Only a synchronous UI pass supplies a snapshot. Public checks, clicks and
  // writes always read the live session, even if callers pass extra arguments.
  function can(key){return canWithSnapshot(key);}
  function canWithSnapshot(key,state){
    if(checking||resumeChecking||explicitLockPending)return false;
    state=state||snapshot();if(!inScope(state,key))return false;
    if(key==='@personal:device')return root.WFLocationShare?.canOpenDeviceSettings?.()===true;
    return !state.configured||(key==='@route:notifications'?policy.canNotifications?.(state.currentAccount)===true:['@route:workflows','@route:cad'].includes(key)?policy.canRoute(state.currentAccount,key.slice(7)):policy.can(state.currentAccount,key));
  }
  function canRoute(route){
    if(!inEdition(route)||management&&!appAllowed(surface,snapshot()))return false;
    if(checking||resumeChecking||explicitLockPending)return false;
    const state=snapshot();return !state.configured||inScope(state,'@route:'+String(route).replace(/^#/,''))&&policy.canRoute(state.currentAccount,route);
  }
  function denied(){if(!resumeChecking&&!checking)root.showToast?.(text('denied'),'er');return false;}
  function assert(key){if(!can(key)){const error=new Error('ACCESS_DENIED');error.code='ACCESS_DENIED';throw error;}return snapshot().currentAccount;}
  function allow(key){return can(key)||denied();}
  function setLocked(locked){
    if(!locked){ownerInvite?.stop();companyJoin?.stop();companyJoin?.signedIn?.();entryLayout?.clearSubscription?.();deviceCode?.stop();if(picker?.dialog.open)picker.dialog.close();}
    doc.documentElement.dataset.wfAccountState=locked?'locked':'ready';
    if(!locked){entryLayout?.closePanel(false);entryLayout?.resetAccess?.();}
    if(!locked)maskLoginPassword();
    if(lockSurface)lockSurface.hidden=!locked;
    if(locked){entryLayout?.resumeReply?.();root.WFRecovery?.clear();}
    else if(remoteMode&&appAllowed(surface,snapshot()))root.WFRecovery?.account({client:service,lang:locale(),signOut:()=>requestLock(false,true)});
    for(const node of doc.body.children){
      if(node===lockSurface||['SCRIPT','STYLE','LINK'].includes(node.tagName))continue;
      if(locked&&!node.hasAttribute('inert')){node.inert=true;node.dataset.wfAccountInert='';}
      else if(!locked&&node.hasAttribute('data-wf-account-inert')){node.inert=false;node.removeAttribute('data-wf-account-inert');}
    }
  }
  let passwordHideTimer;
  function updatePasswordButton(){
    const visible=password.type==='text';
    if(!showPassword.firstElementChild||showPassword.getAttribute('aria-pressed')!==String(visible)){
      showPassword.innerHTML=icon(visible?'eyeOff':'eye');
      showPassword.setAttribute('aria-pressed',String(visible));
    }
    showPassword.title=text(visible?'hide':'show');
    showPassword.setAttribute('aria-label',showPassword.title);
  }
  function maskLoginPassword(){
    clearTimeout(passwordHideTimer);
    if(password?.type==='text'){
      password.type='password';
      updatePasswordButton();
    }
  }
  function refreshPasswordTimer(){
    if(password.type!=='text')return;
    clearTimeout(passwordHideTimer);
    passwordHideTimer=setTimeout(maskLoginPassword,30000);
  }
  function translateLock(){
    if(sessionButton){
      const account=snapshot().currentAccount,action=text(account?.role==='owner'?'switch':'lock');
      if(founderBadge){founderBadge.title=text('founder');founderBadge.setAttribute('aria-label',text('founder'));founderBadge.hidden=!founderVerified||badgeScope(snapshot())!==founderScope;}
      const role=policy.roles.find(item=>item.id===account?.role)?.titles?.[locale()]||'';
      const employee=['sales','carpentry','assembly','warehouse'].includes(account?.role);
      const roleLabel=employee?[text('employee'),role].filter(Boolean).join(' · '):role;
      sessionButton.querySelector('strong').textContent=account?.name||'';sessionButton.querySelector('small').textContent=roleLabel;
      sessionButton.title=[account?.name,roleLabel,founderBadge&&!founderBadge.hidden?text('founder'):'',action].filter(Boolean).join(' · ');
      sessionButton.setAttribute('aria-label',sessionButton.title);sessionButton.setAttribute('aria-haspopup','dialog');
      if(sessionButton.dataset.wfSessionRole!==account?.role){sessionButton.dataset.wfSessionRole=account?.role||'';sessionButton.children[0].innerHTML=account?.role==='owner'?ownerIcon:lockIcon;}
    }
    if(!lockSurface)return;
    lockSurface.dir=locale()==='ar'?'rtl':'ltr';lockSurface.lang=locale();
    const brand=lockSurface.querySelector?.('.wf-login-brand-name');
    if(brand&&workspaceEntry){
      const label=root.WFAndroidEdition?.name()||(businessEntry&&root.WFBusinessRoutes?.name(root.WFBusinessApp))||
        (locale()==='ar'?'مارك روبوت':'Mark Robot');
      if(brand.lang!==locale()||brand.textContent!==label){
        const [first,...rest]=label.split(' ');
        brand.lang=locale();brand.dir=lockSurface.dir;
        brand.replaceChildren(make('span','',first),' '+rest.join(' '));
      }
    }else if(brand&&root.WFMarkChatApp&&root.WOWChatBrand)root.WOWChatBrand.paint(brand,locale());
    else if(brand&&root.WFAndroidEdition)brand.textContent=root.WFAndroidEdition.name();
    else if(brand)brand.textContent=root.WFMarkChatApp?'WOW CHAT':(locale()==='ar'?'مارك ربوت':'Mark Robot');
    entryLayout?.updateAccess?.();
    if(rememberCaption)rememberCaption.textContent=text('rememberMember');
    loginTitle.textContent=text('title');loginIntro.textContent=text(remoteMode?'introCloud':'introLocal');
    userCaption.textContent=text('username');passwordCaption.textContent=text('password');
    productLine.textContent=management?({
      ar:'المحاسبة · المعرض · الشات',en:'Accounting · Showroom · Chat',tr:'Muhasebe · Mağaza · Sohbet',
      fr:'Comptabilité · Ventes · Chat',ru:'Бухгалтерия · Магазин · Чат'
    })[locale()]||'WOW Management':text(businessEntry?root.WFBusinessApp+'Product':root.WFMarkChatApp?'chatProduct':'productLine');setupTitle.textContent=text('setup');sessionInfo.textContent=text(sharedEntry?'entryHelp':'sessionInfo');
    updatePairButton();
    submitCaption.textContent=text(loginBusy?(face.dataset.pose==='success'?'entered':'entering'):'signIn');
    updatePasswordButton();
    localNote.textContent=text(remoteMode?'cloud':'local');
    sessionNote.textContent=remoteMode?'':text('session');
    cancelCaption.textContent=text('cancelWait');retryCaption.textContent=text('retry');picker.translate();
    if(statusKey)status.textContent=statusMessage();
    if(translatedLanguage!==locale()){
      translatedLanguage=locale();customerAuthSurface?.updateLanguage?.(locale());
      ownerInvite?.updateLanguage(locale());companyJoin?.updateLanguage(locale());deviceCode?.updateLanguage(locale());
    }
    entryLayout?.translate();
  }
  let entryLayout=null;
  function mountEntryLayout(shell,session){
    if(!lockSurface.getBoundingClientRect)return null;
    const gate=lockSurface,panels=[],viewport=root.visualViewport;
    const entryHero=sharedEntry?face.parentElement:null;
    let activePanel=null,frame=0;
    function closePanel(restore=true){
      if(!activePanel)return;
      const row=activePanel;activePanel=null;
      if(sharedEntry)delete shell.dataset.wowPanel;
      if(root.WFTouchKeyboard?.activeField&&row.panel.contains(root.WFTouchKeyboard.activeField))root.WFTouchKeyboard.close('dismiss',false);
      row.details.open=false;row.stop?.();
      if(sharedEntry&&row.kind==='companyQr'&&!session.open){
        toggleAccess(false,false);
        if(restore&&!gate.hidden)options.focus({preventScroll:true});
      }else if(restore&&!gate.hidden)row.trigger.focus({preventScroll:true});
    }
    function placePanel(){
      if(!activePanel||gate.hidden||sharedEntry)return;
      const {panel,trigger}=activePanel,box=gate.getBoundingClientRect(),triggerBox=trigger.getBoundingClientRect();
      const shellBox=shell.getBoundingClientRect(),gap=6;
      const left=Math.max(box.left+gap,shellBox.left),right=Math.min(box.right-gap,shellBox.right);
      const width=Math.min(470,right-left);
      const x=Math.max(left,Math.min(right-width,(triggerBox.left+triggerBox.right-width)/2));
      const keyboard=gate.querySelector('#wfTouchKeyboard[data-docked=true][open]');
      const editing=keyboard&&panel.contains(root.WFTouchKeyboard?.activeField);
      const edge=keyboard&&gate.dataset.entryDock!=='side'?keyboard.getBoundingClientRect().top:box.bottom;
      panel.style.setProperty('--entry-sheet-left',x+'px');
      panel.style.setProperty('--entry-sheet-width',width+'px');
      panel.dataset.wide=String(width>=365);
      // On short screens the sheet can overlap its opener to keep every panel action in reach.
      panel.style.setProperty('--entry-sheet-height',Math.max(54,edge-box.top-2*gap)+'px');
      const required=panel.scrollHeight+panel.offsetHeight-panel.clientHeight;
      const bottom=editing?edge-gap:Math.min(edge-gap,Math.max(triggerBox.top-gap,box.top+gap+required));
      panel.style.setProperty('--entry-sheet-bottom',(root.innerHeight-bottom)+'px');
    }
    function setMode(key,value){
      if(gate.dataset[key]!==value)gate.dataset[key]=value;
    }
    function layout(){
      if(frame){root.cancelAnimationFrame?.(frame);frame=0;}
      const width=Math.round(viewport?.width||root.innerWidth),height=Math.round(viewport?.height||root.innerHeight);
      if(!width||!height)return;
      gate.style.setProperty('--entry-vw',width+'px');gate.style.setProperty('--entry-vh',height+'px');
      gate.style.setProperty('--entry-top',(viewport?.offsetTop||0)+'px');gate.style.setProperty('--entry-left',(viewport?.offsetLeft||0)+'px');
      // Native fields remain the only editors. Adapt to the visible area without
      // reserving space for a second keyboard or hiding overflowed form controls.
      const focused=gate.contains(doc.activeElement)&&doc.activeElement?.matches('input:not([type=checkbox]),textarea');
      setMode('entryKeyboard',String(height+100<root.innerHeight||(focused&&height<540)));
      setMode('entryFit',height<490?'mini':width<900||height<750?'compact':'roomy');
      setMode('entryWide',String(width>=510));
      setMode('entryLayout',width>=900&&height>=650?'desktop':width>=540&&height<520?'landscape':'mobile');
      if(sharedEntry)setMode('chatHeight',height<315?'tiny':height<545?'short':height<806?'compact':'tall');
      if(entryHero){
        // Keep one expression visible when the keyboard replaces the full header.
        const compact=gate.dataset.entryKeyboard==='true'||(gate.dataset.entryLayout==='mobile'&&height<545);
        const holder=compact?loginTitle.parentElement:entryHero;
        if(face.parentElement!==holder)holder.prepend(face);
      }
      placePanel();
    }
    function schedule(){if(!frame)frame=root.requestAnimationFrame(()=>{frame=0;layout();});}
    function openPanel(row){
      if(sharedEntry&&activePanel===row)return;
      if(activePanel!==row)closePanel(false);
      if(!row.details.open)return;
      activePanel=row;
      if(sharedEntry){
        shell.dataset.wowPanel=row.kind;
        row.panel.scrollTop=0;
        root.WFNavigationMotion?.reveal?.(row.panel,1);
      }
      if(root.WFTouchKeyboard?.isOpen&&!row.panel.contains(root.WFTouchKeyboard.activeField))root.WFTouchKeyboard.close('dismiss',false);
      layout();row.close.focus({preventScroll:true});
    }
    function addPanel(details,kind,stop){
      const trigger=details.querySelector('summary'),panel=trigger.nextElementSibling;
      const heading=make('div','wf-entry-sheet-head'),caption=make('strong'),close=make('button','wf-entry-sheet-close');
      const hint=make('p','wf-entry-sheet-hint');close.type='button';close.innerHTML=icon('close');
      heading.append(caption,close);panel.prepend(heading,hint);panel.classList.add('wf-entry-sheet');
      panel.id='wfEntrySheet-'+kind;trigger.setAttribute('aria-controls',panel.id);
      panel.setAttribute('role','region');caption.id=panel.id+'-title';panel.setAttribute('aria-labelledby',caption.id);
      const row={details,trigger,panel,caption,hint,close,kind,stop};panels.push(row);
      if(kind==='entrySession'){
        row.intro=make('p','wf-entry-session-copy');row.product=make('p','wf-entry-session-copy');
        panel.append(row.intro,row.product);
        if(sharedEntry){
          row.device=make('p','wf-entry-session-copy');panel.append(row.device);
        }
      }
      const application=panel.querySelector('.wf-join-form')?.parentElement;
      const subscription=kind==='companyQr'&&sharedEntry
        ?root.WFSubscriptionEntry?.mount({client:root.WFCloudClient?.getClient?.(),app:surface,locale})
        :null;
      if(application||subscription){
        application?.classList.add('wf-entry-application');
        const modes=make('div','wf-entry-modes');heading.after(modes);
        const scan=make('button'),apply=make('button');scan.type=apply.type='button';modes.append(scan);
        if(subscription){
          row.subscription=subscription;
          modes.append(subscription.trigger);panel.append(subscription.surface);
          subscription.trigger.onclick=()=>choose('subscribe');
        }
        if(application)modes.append(apply);
        function choose(mode){
          const field=root.WFTouchKeyboard?.activeField;
          if(field&&panel.contains(field))root.WFTouchKeyboard.close('dismiss',false);
          if(mode!=='scan'&&panel.dataset.mode==='scan')stop?.();
          if(sharedEntry&&mode!=='apply'&&panel.dataset.mode==='apply')companyJoin?.clearPassword?.();
          const animate=sharedEntry&&panel.dataset.mode&&mode!==panel.dataset.mode;
          panel.dataset.mode=mode;schedule();scan.setAttribute('aria-pressed',String(mode==='scan'));apply.setAttribute('aria-pressed',String(mode==='apply'));
          subscription?.select(mode==='subscribe');
          if(animate){
            const next=mode==='apply'?application:mode==='subscribe'?subscription.surface:panel.querySelector('.wf-entry-camera');
            root.WFNavigationMotion?.reveal?.(next,mode==='scan'?-1:1);
          }
        }
        scan.onclick=()=>choose('scan');apply.onclick=()=>choose('apply');choose(details.open&&application?'apply':'scan');
        row.scan=scan;row.apply=apply;row.choose=choose;
      }
      // Keep an open native keyboard from moving the sheet between press and release.
      close.addEventListener('mousedown',event=>{if(event.button===0)event.preventDefault();});
      close.addEventListener('click',()=>closePanel());
      details.addEventListener('toggle',()=>{
        if(details.open)openPanel(row);else if(activePanel===row)closePanel(false);
      });
      if(root.MutationObserver){
        const observer=new root.MutationObserver(()=>{if(activePanel===row)schedule();});
        observer.observe(panel,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','disabled']});
      }
      if(details.open)openPanel(row);
    }
    for(const [controller,kind] of [[ownerInvite,'owner'],[companyJoin,'company'],[deviceCode,'device']]){
      const details=shell.querySelector('details[data-qr-type="'+kind+'"]');
      if(details)addPanel(details,kind+'Qr',controller?.stop);
    }
    addPanel(session,'entrySession');
    gate.addEventListener('pointerdown',event=>{
      if(sharedEntry)return;
      if(activePanel&&!activePanel.details.contains(event.target)&&!event.target.closest('#wfTouchKeyboard,dialog')){
        closePanel(!event.target.closest('button,input,select,textarea,a[href],summary,[tabindex]'));
      }
    },true);
    doc.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&activePanel&&!gate.hidden&&!event.defaultPrevented&&!root.WFTouchKeyboard?.isOpen&&!doc.querySelector('dialog:modal')){
        event.preventDefault();closePanel();
      }
    });
    function translate(){
      for(const row of panels){
        row.trigger.dataset.entryLabel=text(row.kind);
        row.caption.textContent=row.trigger.querySelector('strong')?.textContent||text('sessionInfo');
        row.hint.textContent=row.trigger.querySelector('small')?.textContent||'';
        if(row.scan){row.scan.textContent=text('entryScan');row.apply.textContent=text('entryApply');}
        row.subscription?.translate(row);
        if(row.device){
          row.trigger.dataset.entryLabel=row.caption.textContent=text('entryHelp');
          const help=reader?.subscription?'subscription':'entry';
          row.intro.textContent=text(help+'OwnerHelp');row.product.textContent=text(help+'StaffHelp');row.device.textContent=text(help+'DeviceHelp');
        }else if(row.intro){row.intro.textContent=loginIntro.textContent;row.product.textContent=productLine.textContent;}
        row.close.setAttribute('aria-label',text('close'));row.close.title=text('close');
      }
      for(const [selector,key] of [['[data-wf-install-guide]','entryInstall'],['.wf-tk-choice-button','entryKeyboard']]){
        const button=shell.querySelector(selector);if(button)button.dataset.entryLabel=text(key);
      }
      schedule();
    }
    root.addEventListener('resize',schedule);viewport?.addEventListener('resize',schedule);viewport?.addEventListener('scroll',schedule);
    root.addEventListener('wf-touch-keyboard-visibility',layout);
    gate.addEventListener('focusin',schedule);gate.addEventListener('focusout',schedule);
    if(root.ResizeObserver){const observer=new root.ResizeObserver(schedule);observer.observe(shell);}
    root.addEventListener('pagehide',()=>closePanel(false));layout();
    if(!sharedEntry)return {translate,layout,closePanel};
    const options=shell.querySelector('.wow-entry-options'),caption=options.querySelector('.wow-entry-caption'),
      card=shell.querySelector('.wf-login-card'),setup=shell.querySelector('.wf-login-setup'),
      utilities=shell.querySelector('.wf-login-utilities');
    const hasSetup=!setup.hidden,reader=panels.find(row=>row.kind==='companyQr');
    let expanded=false;
    if(reader?.subscription){
      reader.subscription.attach(card,()=>{if(!loginBusy)toggleAccess(true);});
    }
    function updateAccess(){
      caption.textContent=expanded?text('toLogin'):reader&&statusKey==='deviceBound'?text('pairDevice'):reader?.subscription?.label()||text('accessOptions');
      options.setAttribute('aria-expanded',String(expanded));
      options.setAttribute('aria-controls','wowEntrySetup wowEntryUtilities');
      shell.dataset.options=String(expanded);
      card.hidden=expanded;updatePairButton();
      setup.hidden=!expanded||!hasSetup;
      utilities.hidden=!expanded;
      gate.setAttribute('aria-labelledby',expanded?'wowEntryOptions':'wfAccountLoginTitle');
    }
    function toggleAccess(open,animate=true){
      if(activePanel)closePanel(false);
      expanded=open;updateAccess();layout();
      if(open&&reader){
        reader.choose?.(reader.subscription?.tracking()?'subscribe':'scan');reader.details.open=true;openPanel(reader);
        return;
      }
      // Keep the fixed QR panel outside transformed ancestors, even on rapid taps.
      if(animate&&expanded){
        for(const trigger of setup.querySelectorAll('summary'))root.WFNavigationMotion?.reveal(trigger,1);
      }else if(animate)root.WFNavigationMotion?.reveal(card,-1);
    }
    options.addEventListener('click',()=>{if(!loginBusy)toggleAccess(!expanded);});
    session.addEventListener('toggle',()=>{
      if(expanded&&!session.open&&!activePanel&&reader){reader.details.open=true;openPanel(reader);}
    });
    gate.addEventListener('keydown',event=>{
      if(expanded&&event.key==='Escape'&&!activePanel&&!doc.querySelector('dialog:modal')){
        event.preventDefault();toggleAccess(false);options.focus({preventScroll:true});
      }
    });
    for(const details of setup.querySelectorAll('details'))details.addEventListener('toggle',()=>{
      if(details.open&&!expanded){expanded=true;updateAccess();layout();}
    });
    if(shell.querySelector("details[open]"))expanded=true;
    updateAccess();
    return {translate,layout,closePanel,updateAccess,resetAccess:()=>toggleAccess(false,false),clearSubscription:()=>reader?.subscription?.reset(),resumeReply:()=>reader?.subscription?.resume()};
  }
  function businessMascot(){
    const edition=root.WFAndroidEdition;
    const holder=make('span','wow-mascot'),image=make('img',edition?'wf-edition-face':'wf-login-chat-icon');
    holder.setAttribute('aria-hidden','true');
    const mark=!businessEntry&&!edition?.management;
    if(mark)holder.classList.add('wow-mark-silver');
    image.src=edition?.icon||(mark?'/android-updates/icon-192.png':
      '/'+root.WFBusinessApp+'/icon-192.png'+(root.WFBusinessApp==='accounting'?'?v=626':''));
    image.alt='';image.width=image.height=192;
    holder.style.setProperty('--wow-mascot-image','url("'+image.src+'")');
    // The face stays in the same 192px coordinate system as the app artwork.
    const expression=make('span','wow-login-frown');
    expression.innerHTML='<svg viewBox="0 0 192 192" width="100%" height="100%" aria-hidden="true">'+
      '<g fill="none" stroke-linecap="round"'+(mark?' transform="translate(-36 -69) scale(1.36 1.32)"':'')+'>'+
      '<path stroke="var(--brow-paper)" stroke-width="8" d="M62 100 Q69 94 77 100 M95 102 Q103 98 110 105"/>'+
      '<path stroke="var(--mouth-paper)" stroke-width="8" d="M76 138 Q83 148 92 140"/>'+
      '<path stroke="#27262a" stroke-width="3.6" d="M62 102 Q70 102 76 95 M96 97 Q102 104 111 105"/>'+
      '<path stroke="#27262a" stroke-width="4.1" d="M76 143 Q83 133 92 145"/></g></svg>';
    holder.append(image,make('span','wow-lid'),expression);return holder;
  }
  function touchEntry(){
    return sharedEntry&&(root.WFTouchKeyboard?.isTouchDevice?.()||
      root.navigator?.maxTouchPoints>0||root.navigator?.msMaxTouchPoints>0||root.matchMedia?.('(any-pointer: coarse)')?.matches===true);
  }
  function buildLock(){
    if(lockSurface)return;
    try{
      const saved=root.WFDeviceLocale?.current()||root.localStorage.getItem('wf_lang');
      if(locales.includes(saved)){doc.documentElement.lang=saved;doc.documentElement.dir=saved==='ar'?'rtl':'ltr';}
    }catch(_){}
    lockSurface=make('section');lockSurface.id='wfAccountLock';lockSurface.hidden=true;
    lockSurface.dataset.wfNativeKeyboard='';
    lockSurface.setAttribute('role','dialog');lockSurface.setAttribute('aria-modal','true');lockSurface.setAttribute('aria-labelledby','wfAccountLoginTitle');
    const shell=make('div','wf-account-login'),hero=make('header','wf-login-hero'),wordmark=make('div','wf-login-wordmark');
    const name=root.WFAndroidEdition?root.WFAndroidEdition.name():root.WFBusinessApp&&root.WFBusinessRoutes?root.WFBusinessRoutes.name(root.WFBusinessApp):root.WFMarkChatApp?'WOW CHAT':(locale()==='ar'?'مارك ربوت':'Mark Robot');
    const brandName=make('strong','wf-login-brand-name'+(sharedEntry?' wow-wordmark':''),name);brandName.dir='auto';
    if(root.WFMarkChatApp)root.WOWChatBrand?.paint(brandName,locale());
    productLine=make('p','wf-login-product-line');wordmark.append(brandName,productLine);
    face=markFace();
    if(root.WFAndroidEdition||businessEntry){
      face.dataset.entryLogo='';face.replaceChildren(businessMascot());
    }else if(root.WFMarkChatApp){
      face.dataset.chat='true';face.dataset.entryLogo='';
      if(root.WOWChatBrand)face.replaceChildren(root.WOWChatBrand.mascot(doc,'wf-login-chat-icon'));
      else {const image=make('img','wf-login-chat-icon');image.src='/chat/icon-192.png?v=624';image.alt='';face.append(image);}
    }
    if(root.WFWorkspaceUI==='mark'&&!root.WFAndroidEdition&&!businessEntry&&!root.WFMarkChatApp){
      face.dataset.entryLogo='';face.replaceChildren(businessMascot());
    }
    hero.append(face,wordmark);
    const card=make('section','wf-login-card'),header=make('header','wf-account-login-header');
    loginTitle=make('h1');loginTitle.id='wfAccountLoginTitle';loginIntro=make('p','wf-login-intro');picker=languagePicker();
    header.append(loginTitle,picker.trigger);loginForm=make('form');loginForm.id='wfAccountLoginForm';
    loginForm.noValidate=true; // Render localized inline feedback while preserving native constraint and autofill semantics.
    const userLabel=make('label'),passwordLabel=make('label');userCaption=make('span');passwordCaption=make('span');
    username=make('input','fi');username.id='wfAccountLoginUsername';username.name='username';username.type='text';username.autocomplete='username';username.required=true;username.maxLength=64;username.dir='auto';username.spellcheck=false;username.autocapitalize='none';username.enterKeyHint='next';
    password=make('input','fi');password.id='wfAccountLoginPassword';password.name='password';password.type='password';password.autocomplete='current-password';password.required=true;password.maxLength=128;password.dir='auto';password.enterKeyHint='go';
    userLabel.htmlFor=username.id;passwordLabel.htmlFor=password.id;userLabel.append(userCaption);passwordLabel.append(passwordCaption);
    const userField=make('div','wf-login-field'),passField=make('div','wf-login-field wf-login-password');
    userField.append(symbol('user'),username);showPassword=make('button','wf-login-visibility');showPassword.type='button';
    showPassword.setAttribute('aria-controls',password.id);showPassword.setAttribute('aria-pressed','false');
    showPassword.addEventListener('pointerdown',event=>{
      if(event.button===0&&doc.activeElement===password)event.preventDefault();
    });
    showPassword.addEventListener('click',()=>{
      if(loginBusy||doc.hidden)return;
      const start=password.selectionStart,end=password.selectionEnd,direction=password.selectionDirection;
      if(password.type==='password'){
        password.type='text';updatePasswordButton();refreshPasswordTimer();
      }else maskLoginPassword();
      if(start!=null&&end!=null&&doc.activeElement===password)password.setSelectionRange(start,end,direction||'none');
    });
    password.addEventListener('input',refreshPasswordTimer);
    username.addEventListener('focus',maskLoginPassword);
    doc.addEventListener('visibilitychange',()=>{if(doc.hidden)maskLoginPassword();});
    root.addEventListener('pagehide',maskLoginPassword);
    loginForm.addEventListener('reset',maskLoginPassword);
    passField.append(symbol('key'),password,showPassword);
    const userGroup=make('div','wf-login-field-group'),passGroup=make('div','wf-login-field-group');
    userGroup.append(userLabel,userField);passGroup.append(passwordLabel,passField);loginForm.append(userGroup,passGroup);
    for(const [field,state] of [[username,'username'],[password,'password']]){
      field.addEventListener('focus',()=>{if(!loginBusy&&!statusKey)pose(state);});
      field.addEventListener('blur',()=>{if(!loginBusy&&!statusKey)pose('idle');});
      field.addEventListener('input',()=>{
        updatePairButton();
        if(!loginBusy){feedback();field.removeAttribute('aria-invalid');pose(state);}
      });
    }
    if(!remoteMode||root.WFCloudClient?.getClient?.()?.canRememberMember?.()){
      const label=make('label','wf-account-remember');rememberMember=make('input');rememberMember.type='checkbox';rememberMember.checked=true;
      rememberCaption=make('span');label.append(rememberMember,rememberCaption);loginForm.append(label);
    }
    submit=make('button','wf-account-login-submit');submit.type='submit';submitCaption=make('span');submit.append(submitCaption,symbol('arrow'));loginForm.append(submit);
    status=make('p','wf-account-login-status');status.id='wfAccountLoginStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
    for(const field of [username,password])field.setAttribute('aria-describedby',status.id);
    cancelWait=make('button','wf-login-secondary');cancelWait.type='button';cancelWait.hidden=true;
    cancelCaption=make('span');cancelWait.append(symbol('close'),cancelCaption);
    retryButton=make('button','wf-login-secondary');retryButton.type='button';retryButton.hidden=true;
    retryCaption=make('span');retryButton.append(symbol('retry'),retryCaption);retryButton.addEventListener('click',()=>root.location.reload());
    const session=make('details','wf-login-session-info'),summary=make('summary');
    sessionInfo=make('span');localNote=make('p');sessionNote=make('p');summary.append(sessionInfo);
    const sessionBody=make('div');sessionBody.append(localNote,sessionNote);session.append(summary,sessionBody);
    const visitor=make('div','wf-login-visitor');card.append(header,loginIntro,loginForm,status,cancelWait,retryButton,visitor);
    const setup=make('section','wf-login-setup'),onboarding=make('div','wf-login-onboarding');setupTitle=make('h2');
    setup.append(setupTitle,onboarding);
    const utilities=make('footer','wf-login-utilities'),tools=make('div','wf-login-tools');
    const install=make('button');
    install.type='button';install.setAttribute('data-wf-install-guide','');
    tools.append(install);utilities.append(tools,session);
    shell.append(hero,card,setup,utilities);
    if(sharedEntry){
      const nav=make('div','wow-entry-nav'),options=make('button','wow-entry-options');
      options.type='button';options.id='wowEntryOptions';
      options.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="M4 9V4h5m6 0h5v5M4 15v5h5m11-5v5h-5M8 8h2v2H8zm6 0h2v2h-2zm-6 6h2v2H8zm6 0v2h2"/></svg>';
      setup.id='wowEntrySetup';utilities.id='wowEntryUtilities';
      options.append(symbol('arrow'),make('span','wow-entry-caption'));nav.append(options,install);shell.append(nav);
      // Put the native update action in the first signed parcel, even if the
      // remaining workspace is still parsing. Keep the same button and focus.
      if((businessEntry&&/\bAndroidBusiness\/1\b/.test(root.navigator?.userAgent||''))||
          root.WowAppUpdatesPort?.postMessage||root.WowChatUpdatesPort?.postMessage){
        const update=make('button'),label=make('span','',text('loginUpdate'));
        update.id='wfLoginUpdate';update.type='button';update.disabled=true;
        label.setAttribute('aria-live','polite');update.innerHTML=icon('retry');update.append(label);nav.append(update);
        root.WFAppUpdates?.attachLoginUpdate?.();
      }
      if(root.WowOwnerLogin?.postMessage&&remoteMode&&service?.pairOnDevice){
        pairButton=make('button','wow-link-management');pairButton.type='button';pairButton.hidden=true;
        pairCaption=make('span');pairButton.append(symbol('retry'),pairCaption);nav.insertBefore(pairButton,install);
        pairButton.addEventListener('click',()=>{
          if(!loginBusy&&!pairChecking&&service.canPairOnDevice())service.pairOnDevice().catch(()=>updatePairButton());
        });
        root.addEventListener('wow-pairing-state',event=>{
          pairChecking=event.detail==='checking';updatePairButton();
          if(lockSurface.hidden||loginBusy||username.value||password.value||loginForm.hidden)return;
          if(pairChecking&&['openManagement','checkTeam'].includes(statusKey))feedback();
          if(event.detail==='ownerFailed'){
            feedback('openManagement');
            if(!pairButton.hidden&&lockSurface.dataset.entryLayout==='mobile'&&root.innerHeight<=600)
              nav.scrollIntoView?.({block:'nearest',behavior:'instant'});
          }
          if(event.detail==='teamFailed'||event.detail==='checkTeam')feedback('checkTeam','error');
          if(event.detail==='retrySignIn')feedback('retrySignIn','error');
        });
        for(const key of ['online','offline','focus','pageshow'])root.addEventListener(key,updatePairButton);
        doc.addEventListener('visibilitychange',updatePairButton);
      }
      username.enterKeyHint='next';password.enterKeyHint='go';
      username.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&!password.value){e.preventDefault();password.focus();}});
    }
    lockSurface.append(shell,picker.dialog);doc.body.append(lockSurface);
    if(workspaceEntry&&!root.WFInstallGuide&&doc.readyState!=='complete'){
      install.hidden=true;
      doc.addEventListener('DOMContentLoaded',()=>{root.WFInstallGuide?.mount(install);translateLock();},{once:true});
    }else root.WFInstallGuide?.mount(install);
    if(root.WFOwnerInvite||root.WFCompanyJoin){
      const base=new URL('./',root.location.href),cloud=root.WFCloudClient?.getClient?.();
      const workspace=new URLSearchParams(root.location.search).get('workspace')||cloud?.getSnapshot()?.workspaceId||root.WOW_CLOUD_CONFIG?.workspaceId;
      if(!sharedEntry)ownerInvite=root.WFOwnerInvite?.mount(onboarding,base,locale());
      companyJoin=root.WFCompanyJoin?.mountApplicant({container:onboarding,client:cloud,workspace,base,lang:locale(),eyeIcon:icon});
      if(!sharedEntry)deviceCode=root.WFOwnerInvite?.mount(onboarding,base,locale(),{type:'device'});
    }
    setup.hidden=onboarding.children.length===0;
    entryLayout=mountEntryLayout(shell,session);
    root.WFTouchKeyboard?.mountPreference?.(tools);
    if(remoteMode)customerAuthSurface=root.WFCustomerAuth?.mountVisitor?.({container:visitor,client:service,loginForm,lang:locale(),
      onComplete:(value,message)=>{username.value=value||'';feedback();status.textContent=message;if(!touchEntry())password.focus();}});
    function lockCredentials(busy){
      if(!sharedEntry)return;
      username.readOnly=password.readOnly=showPassword.disabled=busy;
      if(rememberMember)rememberMember.disabled=busy;
      shell.querySelector('#wowEntryOptions').disabled=busy;
      for(const action of visitor.querySelectorAll('.wf-customer-auth-actions button'))action.inert=busy;
    }
    loginForm.addEventListener('submit',async event=>{
      event.preventDefault();maskLoginPassword();if(loginBusy||lockSurface.dataset.unavailable==='true')return;
      for(const [field,key] of [[username,'missingUser'],[password,'missingPassword']]){
        if(field.validity&&!field.validity.valid||sharedEntry&&field===username&&!field.value.trim()){
          feedback(key,'error');pose('error');field.setAttribute('aria-invalid','true');if(!touchEntry())field.focus();return;
        }
        field.removeAttribute('aria-invalid');
      }
      let retryField;
      loginBusy=true;lockCredentials(true);submit.disabled=true;loginForm.setAttribute('aria-busy','true');feedback();pose('checking');
      const value=password.value;password.value='';translateLock();
      try{
        const credentials={username:username.value,password:value,...(rememberMember?{rememberDevice:rememberMember.checked}:{})};
        const approvalToken=remoteMode&&root.crypto?.getRandomValues
          ?Array.from(root.crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join(''):null;
        let result=await service.signIn({...credentials,...(approvalToken?{approvalToken}:{})});
        const pending=result?.pendingApproval===true;
        if(pending){
          if(!await waitForApproval(result.workspaceId,approvalToken)){pose('idle');return;}
          result=await service.signIn(credentials);
        }
        if(rememberMember)rememberMember.checked=true;
        if(!canStartSession(snapshot())){feedback('noAccess','error');pose('error');await service.signOut();}
        else{
          pose('success');translateLock();
          // A quick response may arrive before the signed workspace finishes
          // parsing. Keep this form busy and visible until it can take over.
          if(earlySurface&&doc.readyState==='loading')
            await new Promise(resolve=>doc.addEventListener('DOMContentLoaded',resolve,{once:true}));
          if(!sharedEntry&&root.matchMedia?.('(prefers-reduced-motion: no-preference)').matches&&doc.documentElement.dataset.wfMotion!=='reduced')
            await new Promise(resolve=>root.setTimeout(resolve,220));
          if(!canStartSession(snapshot())){feedback('failed','error');pose('error');return;}
          setLocked(false);loginResolve?.();loginResolve=null;if(pending)celebrateActivation();
        }
      }
      catch(error){
        const rejected=workspaceEntry&&(
          ['AUTH_REQUIRED','INVALID_CREDENTIALS','LOGIN_FAILED','INVALID_USERNAME','INVALID_PASSWORD'].includes(error?.code)||
          (error?.status===401&&error?.code==='CLOUD_ERROR'));
        const reason=signInErrors.get(error?.code)||'failed';
        if(['devicePending','deviceSingle','deviceRejected'].includes(reason)){
          password.value='';username.blur();password.blur();
          feedback(reason,reason==='devicePending'?'':'error',error.matchCode);
          pose(reason==='devicePending'?'idle':'error');return;
        }
        feedback(reason,'error');pose('error',rejected);
        if(rejected){
          username.value='';password.value='';
          // Leave the feedback visible on phones without raising the keyboard.
          if(root.matchMedia?.('(pointer: coarse)').matches){
            username.blur();password.blur();
          }else retryField=username;
        }else if(sharedEntry&&reason==='deviceBound'){
          username.blur();password.blur();
          retryField=shell.querySelector('#wowEntryOptions');
        }else if(sharedEntry&&['deviceLimit','subscriptionExpired','deviceBlocked'].includes(reason)){
          username.blur();password.blur();
        }else retryField=password;
        if(root.WFMarkChatApp===true&&reason==='failed'){
          username.value=password.value='';
          retryField=username;
        }
      }
      finally{
        loginBusy=false;lockCredentials(false);submit.disabled=false;loginForm.removeAttribute('aria-busy');translateLock();
        if(!lockSurface.hidden&&!touchEntry())retryField?.focus();
      }
    });
    translateLock();
  }
  // This is a passive signal, separate from a rejected sign-in or server error.
  // Connectivity events never submit credentials or replace a pending action.
  const trackConnection=sharedEntry||management;
  function entryConnectionChanged(){
    if(!remoteMode||!lockSurface||lockSurface.hidden||loginForm.hidden||loginBusy)return;
    if(root.navigator?.onLine===false){
      if(!statusKey&&!status.textContent)feedback('chatOffline');
    }else if(statusKey==='chatOffline')feedback();
  }
  if(trackConnection){
    for(const event of ['offline','online','pageshow','focus'])root.addEventListener(event,entryConnectionChanged);
    doc.addEventListener('visibilitychange',entryConnectionChanged);
  }
  function showLogin(error){
    const arriving=!lockSurface||lockSurface.hidden;
    buildLock();setLocked(true);entryLayout?.layout();
    if(arriving&&sharedEntry&&!earlySurface)root.WFNavigationMotion?.reveal(lockSurface.querySelector('.wf-login-card'));
    retryButton.hidden=!error;lockSurface.dataset.unavailable=String(!!error);
    if(error){
      loginForm.hidden=true;
      const problem=error.code==='MANAGEMENT_BOOTSTRAP_UNAVAILABLE'
        ?(root.navigator?.onLine===false?'chatOffline':'businessNetwork')
        :error.code==='CLOUD_UNCONFIGURED'?'cloudUnavailable':remoteMode?'network':'storage';
      feedback(problem,'error');pose('error');
    }
    else{
      loginForm.hidden=false;updatePairButton();customerAuthSurface?.updateLanguage?.(locale());
      const notice=service?.pairingNotice?.();
      if(notice==='retrySignIn'||notice==='checkTeam'){feedback(notice,'error');pose('error');}
      else if(snapshot().lastError==='OWNER_ACTIVATION_FAILED'){feedback('codeFailed','error');pose('error');}
      else{
        const offline=remoteMode&&root.navigator?.onLine===false;
        feedback(offline?(trackConnection?'chatOffline':'network'):'');pose('idle');
      }
      const openJoin=lockSurface.querySelector('.wf-company-join-applicant[open] > summary');
      if(openJoin){
        if(sharedEntry)lockSurface.querySelector('.wf-company-join-applicant .wf-entry-sheet-close')?.focus({preventScroll:true});
        else openJoin.focus();
        return;
      }
      // Sign-in uses the system keyboard even when a workspace keypad is enabled.
      // Touch users choose when to start typing, just as in WOW CHAT.
      if(!touchEntry()&&!loginForm.hidden)username.focus({preventScroll:true});
    }
  }
  function fresh(){
    if(refreshing)return refreshing;
    refreshing=ready.then(()=>service.refresh()).finally(()=>{refreshing=null;});return refreshing;
  }
  function remoteOwner(state=snapshot()){
    return remoteMode&&state.authenticated===true&&state.currentAccount?.role==='owner'&&state.currentAccount.status==='active';
  }
  function transientSessionFailure(error){
    const state=snapshot();
    if(!remoteMode||!(state.authenticated||state.offlineVerified)||state.currentAccount?.status!=='active'||error?.status===401||error?.status===403||
      ['AUTH_REQUIRED','SESSION_REVOKED','SESSION_EXPIRED','ACCOUNT_UNAVAILABLE','ACCOUNT_REVOKED','ACCOUNT_SUSPENDED','ACCOUNT_DELETED',
        'IDENTITY_STORAGE','STORAGE_ERROR','IDENTITY_STATE_INVALID','DEVICE_PROOF_REQUIRED','DEVICE_BLOCKED','ACCESS_DENIED','PERMISSION_DENIED','CONFLICT'].includes(error?.code))return false;
    return error?.code==='NETWORK'||[408,425,429].includes(error?.status)||Number.isInteger(error?.status)&&error.status>=500&&error.status<600;
  }
  function refreshFailed(error){if(booted&&!transientSessionFailure(error))invalidate();}
  let resumeVerification=null;
  function verifyResume(){
    if(resumeVerification)return resumeVerification;
    // Initial startup already verifies identity. A focus event during this phase must not interrupt initial route or data access.
    if(doc.documentElement.classList.contains('wf-booting'))return ready;
    // A restored page must not use cached permissions while its current account
    // status is being read. Periodic refreshes can remain visually unobtrusive.
    if(booted)resumeChecking=true;
    resumeVerification=fresh().catch(refreshFailed).finally(()=>{
      resumeVerification=null;
      resumeChecking=false;scheduleControls();
      if(management&&booted&&!explicitLockPending&&!reloading&&snapshot().currentAccount)checkApp(snapshot());
      root.dispatchEvent?.(new root.Event('wf-account-access-change'));
    });
    return resumeVerification;
  }
  function invalidate(){
    if(!remoteMode)root.WFCloud?.lockLocalAccess?.();
    if(reloading)return;reloading=true;checking=true;buildLock();setLocked(true);
    // Reload drops all account-specific drafts, generated previews, JS caches and
    // in-memory records; no employee inherits the previous user's open state.
    root.location.reload();
  }
  function onSnapshot(state){
    if(!remoteMode)root.WFCloud?.localIdentityChanged?.();
    if(management&&['offline','error'].includes(state.connection))needsVerification=true;
    if(management&&state.connection==='online'&&state.authenticated&&root.navigator?.onLine!==false&&state.lastVerifiedAt>lastSnapshot?.lastVerifiedAt)needsVerification=false;
    const previous=lastSnapshot;lastSnapshot=state;refreshFounder(state);
    if(booted&&!explicitLockPending&&previous?.currentAccount&&state.currentAccount&&separateLedger(previous.currentAccount)!==separateLedger(state.currentAccount)){invalidate();return;}
    if(booted&&state.configured&&!state.currentAccount){if(!explicitLockPending)invalidate();return;}
    if(previous?.currentAccount&&state.currentAccount&&booted&&
      (previous.currentAccount.id!==state.currentAccount.id||remoteMode&&previous.workspaceId!==state.workspaceId)){invalidate();return;}
    const account=state.currentAccount,key=[state.configured,account?.id,account?.sessionVersion,account?.updatedAt,account?.role,account?.bookAccess,account?.permissions?.join('|'),scopeKey(state)].join(':');
    if(booted&&management&&previous?.authenticated&&state.authenticated&&
      appAllowed(surface,state)&&hasBusiness(previous)!==hasBusiness(state)&&!explicitLockPending){invalidate();return;}
    if(booted&&key!==lastUIKey&&!explicitLockPending)checkApp(state);
    if(booted&&state.lastError==='APP_ACCESS_DENIED'&&Date.now()>deniedCheck){
      deniedCheck=Date.now()+15000;fresh().catch(refreshFailed);
    }
    const resumed=remoteMode&&state.resumedDevice===true&&(state.authenticated||state.offlineVerified)&&account?.status==='active';
    if(loginResolve&&!loginBusy&&(remoteOwner(state)||resumed)&&canStartSession(state)&&!explicitLockPending&&!reloading){const resolve=loginResolve;loginResolve=null;resolve();}
    if(key!==lastUIKey){lastUIKey=key;updateSession();scheduleControls();root.dispatchEvent?.(new root.Event('wf-account-access-change'));}
  }
  // The business login can be used while the rest of the deferred tools load.
  // Share its pending challenge with init, including edits and QR panels.
  let earlyEntry;
  function prepareBusinessEntry(){
    if(!quickEntry||!remoteMode||!service?.isConfigured?.()||!root.WFBusinessRoutes)return;
    earlyEntry??=waitForAccount();
    earlyEntry.catch(()=>{}); // init handles the same failure via the startup cover.
  }
  async function waitForAccount(){
    try{await ready;}catch(error){showLogin(error);throw error;}
    let state=snapshot();
    while(state.configured&&!state.currentAccount){
      loginWait=loginWait||new Promise(resolve=>{loginResolve=resolve;});showLogin();await loginWait;loginWait=null;state=snapshot();
    }
  }
  async function beforeInit(){
    await (earlyEntry||waitForAccount());
    // A session may have been revoked while the remaining scripts loaded.
    let state=snapshot();
    if(state.configured&&!state.currentAccount){await waitForAccount();state=snapshot();}
    booted=true;setLocked(false);
    if(!appAllowed(surface,state))await checkApp(state);
    updateSession();scheduleControls();
    if(service?.takeApprovalNotice?.())celebrateActivation();
  }
  function initialRoute(requested){
    const state=snapshot();if(!state.configured)return separateChat&&!inEdition(requested)?'dashboard':requested||'dashboard';
    if(canRoute(requested))return requested;
    const preferred=policy.safeHome(state.currentAccount);
    if(canRoute(preferred))return preferred;
    // A role's usual landing page may be paused for this company.
    const fallback=['dashboard','invoices','products','companies','daily-tasks','package-labels','gallery','chat','finance','settings'];
    return fallback.find(canRoute)||Array.from(doc.querySelectorAll('.page[id^="page-"]'),page=>page.id.slice(5)).find(canRoute)||null;
  }
  async function requestLock(fromGate=false,fromRecovery=false){
    await ready;
    if(explicitLockPending)return;
    if(!snapshot().configured)return;
    if(!snapshot().currentAccount){showLogin();return;}
    const signOut=sharedEntry&&root.WFWorkspaceUI!=='mark'?root.WFMarkChatInstall?.signOutLabel?.(locale()):null;
    const confirmed=fromRecovery===true|| (fromGate===true&&appGate?.open?root.confirm(text('lockConfirm')):await root.WFDialog.confirm(text('lockConfirm'),signOut?{signOut,mascot:businessEntry?businessMascot:undefined}:undefined));
    if(!confirmed)return;
    explicitLockPending=true;buildLock();setLocked(true);loginBusy=true;submit.disabled=true;translateLock();
    // signOut publishes a locked session before committing its audit event.
    // Keep the page alive until that transaction settles, then clear all state.
    try{
      try{await root.WFPush?.beforeSignOut?.();}catch(_){}
      await service.signOut();
    }finally{explicitLockPending=false;invalidate();}
  }
  function updateSession(){
    const sidebar=doc.getElementById('sidebar');if(!sidebar)return;
    if(!sessionButton){sessionButton=make('button','wf-account-session');sessionButton.type='button';sessionButton.id='wfAccountSession';const symbol=make('span');symbol.innerHTML=lockIcon;const caption=make('span');caption.append(make('strong'),make('small'));founderBadge=make('span','wf-founder-check','✓');founderBadge.hidden=true;founderBadge.setAttribute('role','img');sessionButton.append(symbol,caption,founderBadge);sidebar.append(sessionButton);sessionButton.addEventListener('click',requestLock);}
    sessionButton.hidden=!snapshot().currentAccount;translateLock();
  }
  const functionPermissions={
    saveCo:'customers.edit',editCo:'customers.edit',deleteCo:'customers.delete',useCoInInvoice:'invoices.edit',
    savePr:'products.edit',editPr:'products.edit',deletePr:'products.delete',deletePrImg:'products.edit',
    saveInvoice:'invoices.edit',editInv:'invoices.edit',deleteInv:'invoices.delete',markDelivered:'invoices.edit',unarchiveInv:'archives.edit',
    addPaymentToInv:'payments.edit',deletePayment:'payments.delete',openPaymentMgmt:'payments.view',
    previewSaved:'invoices.view',previewInvoice:'invoices.view',wfShareSavedInvoice:'invoices.export',
    printInvoice:'invoices.print',downloadPDF:'invoices.export',downloadExcel:'invoices.export',shareWA:'invoices.export',shareEmail:'invoices.export',shareExcel:'invoices.export',openUnifiedShareModal:'invoices.export',wfSharePreparedFile:'invoices.export',wf13ExportAction:'invoices.export',
    wfOpenStatement:'payments.view',openSettingsPage:'settings.view',saveSettings:'settings.edit',
    wfExportBackup:'data.export',wfDriveBackupNow:'data.export',wfDriveBackupButton:'data.export',wfDriveOpenFolder:'data.view',
    wfDriveConnect:'data.edit',wfDriveDisconnect:'data.edit',wfDriveRestoreLatest:'data.edit',wfBackupRestoreConfirm:'data.edit',wfDriveStartFreshBackup:'data.edit',wfCheckDataIntegrity:'data.view',
    qblAddToInvoice:'invoices.edit',qblSendToInvoice:'invoices.edit',qblToggleCart:'invoices.edit',addPrToInv:'invoices.edit',addItemToInv_id:'invoices.edit',selectTypeAndContinue:'customers.edit'
  };
  const functionMatchers=Object.entries(functionPermissions).map(([name,key])=>[new RegExp('(?:^|[^\\w])'+name+'\\s*\\('),key]);
  const selectorPermissions={
    '#headerSettingsBtn':'settings.view','#wfNotificationsButton':'@route:notifications','#wfHomeEdit':'settings.edit',
    '#wfProductCostsOpen,[data-wf-cost-action]':'costs.view',
    '#wfProductLabelsOpen,.wf-label-card-action':'products.print','.wf-label-print':'products.print',
    '#wfPackageLabelsOpen,[data-wf-package-action]':'labels.view','#wfPackagePrint':'labels.print',
    '[data-wf-archive-action]':'archives.view','#wfMfgPrint':'manufacturing.print',
    '#wfMfgCreate,[data-wf-mfg-save]':'manufacturing.edit',
    '#wfSidebarSearchToggle':'search.view',
    '#wfAccountStatementNav':'payments.view','#wfShowroomCardsNav':'products.print',
    '#wfCartNav,#qblCartFab':'invoices.edit'
  };
  function requiredForElement(element){return controlRequirement(element);}
  function controlRequirement(element,state){
    if(management||separateChat){
      const route=element.dataset?.page||element.dataset?.wfModuleRoute||element.dataset?.quickRoute||
        element.getAttribute?.('onclick')?.match(/showPage\(\s*['"]([^'"]+)['"]/)?.[1];
      if(separateChat&&(route==='chat'||route==='#chat'||element.getAttribute?.('href')==='#chat'))return '@route:chat';
      if(management&&route&&!routeAllowed(state||snapshot(),route.replace(/^#/,'')))return '@edition:blocked';
    }
    const explicit=element.dataset?.wfPermission;if(explicit)return explicit;
    if(element.id==='headerSettingsBtn'&&!canWithSnapshot('settings.view',state)&&canWithSnapshot('@personal:device',state))return '@personal:device';
    for(const [selector,key]of Object.entries(selectorPermissions))if(element.matches?.(selector))return key;
    const handler=element.getAttribute?.('onclick')||'';
    const route=element.dataset?.page||handler.match(/showPage\(\s*['"]([^'"]+)['"]/)?.[1];
    if(route){const id=route.replace(/^#/,'');return ['notifications','workflows','cad'].includes(id)?'@route:'+id:policy.permissionForRoute(route)||'unknown.view';}
    for(const [pattern,key]of functionMatchers)if(pattern.test(handler))return key;
    if(/switchTab\(/.test(handler))return 'settings.view';
    return null;
  }
  function setPermissionHidden(element,hidden){
    if(hidden){
      if(!element.hasAttribute('data-wf-access-hidden'))element.setAttribute('data-wf-access-hidden','');
      // Some existing navigation rules intentionally use !important. Keep
      // authorization visibility stronger without changing the user's layout.
      if(element.style?.getPropertyValue){
        if(!hiddenDisplays.has(element))hiddenDisplays.set(element,{value:element.style.getPropertyValue('display'),priority:element.style.getPropertyPriority('display')});
        if(element.style.getPropertyValue('display')!=='none'||element.style.getPropertyPriority('display')!=='important')element.style.setProperty('display','none','important');
      }
    }else{
      if(element.hasAttribute('data-wf-access-hidden'))element.removeAttribute('data-wf-access-hidden');
      const original=hiddenDisplays.get(element);
      if(original){
        if(original.value)element.style.setProperty('display',original.value,original.priority);else element.style.removeProperty('display');
        hiddenDisplays.delete(element);
      }
    }
  }
  function applyControl(element,state){
    const required=controlRequirement(element,state);
    if(element.id==='headerSettingsBtn'){
      const personal=required==='@personal:device';
      if(element.hasAttribute('data-wf-personal-device')!==personal){
        if(personal)element.setAttribute('data-wf-personal-device','');
        else element.removeAttribute('data-wf-personal-device');
      }
    }
    if(!required){if(hiddenDisplays.has(element))setPermissionHidden(element,false);return;}
    setPermissionHidden(element,!canWithSnapshot(required,state));
  }
  // Newly rendered record actions must have their grants applied before
  // the first paint, even if a full navigation sync is scheduled for later.
  function syncRecordControls(card){
    if(checking||resumeChecking||!card?.isConnected)return;
    const controls=card.querySelectorAll('[data-wf-permission],[onclick],[data-page]');
    if(!controls.length)return;
    const state=snapshot();
    controls.forEach(element=>applyControl(element,state));
  }
  // Employees can hold finance permissions in both companies without the
  // reports permission needed to see the dashboard's regular switcher.
  function syncBookShortcut(state){
    if(!remoteMode||surface!=='accounting'||management)return;
    let button=doc.getElementById('wfCompanyBooksNav');
    if(state.currentAccount?.bookAccess!=='both'||!appAllowed(surface,state)||ledgerLanding()||
        policy.canRoute(state.currentAccount,'dashboard')||!root.WOWBookSwitch?.open){
      button?.remove();return;
    }
    if(!button){
      const group=doc.querySelector('#wf-nav-main [data-wf-section="finance"]');
      if(!group)return;
      button=make('button','nav-item');button.type='button';button.id='wfCompanyBooksNav';
      const icon=make('span','nav-icon');icon.setAttribute('aria-hidden','true');
      icon.innerHTML=root.WFMarkSectionIcons?.svg('companies')||'';
      button.append(icon,make('span'));
      button.onclick=()=>{root.closeSidebar?.();root.WOWBookSwitch.open();};
      group.append(button);
    }
    if(button.lang!==locale()){button.lang=locale();button.lastElementChild.textContent=text('switchBooks');}
  }
  function syncControls(){
    controlsQueued=false;if(checking||resumeChecking)return;
    const selectors=[...(management||separateChat?['[data-wf-module-route]','[data-quick-route]']:[]),...(separateChat?['a[href="#chat"]']:[]),'[data-wf-permission]','[data-page]','[onclick]','.bnav-btn',...Object.keys(selectorPermissions)].join(',');
    const state=snapshot();
    syncBookShortcut(state);
    doc.querySelectorAll(selectors).forEach(element=>applyControl(element,state));
    for(const group of doc.querySelectorAll('.wf-destination,.wf-destination-row')){
      const trigger=group.querySelector('[data-page]');setPermissionHidden(group,!!trigger?.hasAttribute('data-wf-access-hidden'));
    }
    for(const group of doc.querySelectorAll('#sidebar .wf-nav-group')){
      const destinations=Array.from(group.querySelectorAll('.nav-item'));
      setPermissionHidden(group,destinations.length>0&&destinations.every(item=>item.hasAttribute('data-wf-access-hidden')));
    }
    const role=state.currentAccount?.role||'';
    if(doc.documentElement.dataset.wfAccountRole!==role)doc.documentElement.dataset.wfAccountRole=role;
  }
  function scheduleControls(){if(!controlsQueued){controlsQueued=true;root.requestAnimationFrame(syncControls);}}
  doc.addEventListener('click',event=>{
    if(checking||event.target.closest?.('#wfAccountLock'))return;
    const element=event.target.closest?.('button,a,[role="button"],[data-wf-permission]');
    if(!element)return;const permission=requiredForElement(element);
    if(permission&&!can(permission)){event.preventDefault();event.stopImmediatePropagation();denied();}
    else if(element.id==='headerSettingsBtn'&&permission==='@personal:device'){
      event.preventDefault();event.stopImmediatePropagation();root.WFLocationShare.openDeviceSettings(element);
    }
  },true);
  let lastTouch=0;
  const touch=()=>{const now=Date.now();if(now-lastTouch>1000){lastTouch=now;service?.touch();}};
  doc.addEventListener('pointerdown',touch,{passive:true});doc.addEventListener('keydown',touch,{passive:true});
  async function freshForWrite(){
    const before=snapshot();
    try{await fresh();}
    catch(error){
      const current=snapshot(),account=current.currentAccount,prior=before.currentAccount;
      const engine=root.WFCloudSyncEngine,scope=engine?.linkedScope?.();
      // A transient refresh cannot discard already verified local work. The
      // actual transaction still checks this same persisted binding atomically.
      if(!transientSessionFailure(error)||!prior||!account||account.id!==prior.id||
        account.sessionVersion!==prior.sessionVersion||before.workspaceId!==current.workspaceId||
        current.userId!==account.id||scope?.mode!=='remote'||scope.workspaceId!==current.workspaceId||
        scope.userId!==account.id||scope.sessionVersion!==account.sessionVersion||engine?.canWriteLocally?.()!==true)throw error;
    }
    if(checking||resumeChecking||explicitLockPending||reloading||!appAllowed(surface,snapshot()))throw new Error('ACCESS_DENIED');
  }
  async function prepareWrites(operations){
    await freshForWrite();const state=snapshot();if(!state.configured)return operations;
    const account=state.currentAccount;if(!account)assert('unknown.permission');
    return operations.map(operation=>{
      if(operation.type==='merge'){
        const merge=operation.merge;
        if(typeof merge!=='function')throw new Error('ACCESS_DENIED');
        const wrapped={...operation,merge(latest,value){assertSameSession(account);const next=merge(latest,value);dataPolicy.validateWrite(account,operation,latest??null,next);auditActions.set(wrapped,writeAction(operation,latest,next));return next;}};
        return wrapped;
      }
      dataPolicy.validateWrite(account,operation,undefined,operation.value);auditActions.set(operation,writeAction(operation));return operation;
    });
  }
  function assertSameSession(account){const state=snapshot(),current=state.currentAccount;if(!appAllowed(surface,state)||!current||current.id!==account.id||current.sessionVersion!==account.sessionVersion)throw new Error('ACCESS_DENIED');}
  async function assertCurrentSession(){await freshForWrite();const state=snapshot();if(state.configured&&!state.currentAccount)throw new Error('ACCESS_DENIED');}
  function finalizeWrite(operation,latest,next){
    const state=snapshot();if(!state.configured)return next;
    const account=state.currentAccount;if(!appAllowed(surface,state)||!account)throw new Error('ACCESS_DENIED');
    const preserved=dataPolicy.preserveRestrictedFields?.(account,operation.store,latest??null,next)??next;
    dataPolicy.validateWrite(account,operation,latest??null,preserved);return preserved;
  }
  function needsInvoiceCosts(operation){return snapshot().configured&&operation?.store==='invoices'&&operation.type!=='merge'&&operation.type!=='delete'&&can('invoices.edit')&&!can('costs.view');}
  function captureInvoiceCosts(latest,next,products){
    const account=assert('invoices.edit');
    return dataPolicy.captureTrustedInvoiceCosts(account,latest,next,products,root.WFCostCore);
  }
  function projectRead(store,value){const state=snapshot();if(separateLedger(state.currentAccount)||checking||resumeChecking||explicitLockPending||!appAllowed(surface,state)||state.configured&&!state.currentAccount)throw new Error('ACCESS_DENIED');return state.configured?dataPolicy.projectRead(state.currentAccount,store,value):value;}
  function projectKeys(store,value){
    const state=snapshot();if(separateLedger(state.currentAccount)||checking||resumeChecking||explicitLockPending||!appAllowed(surface,state)||state.configured&&!state.currentAccount)throw new Error('ACCESS_DENIED');
    if(!state.configured||state.currentAccount.role==='owner')return value;
    const keys=Array.isArray(value)?value:[];
    if(store==='settings')return keys.filter(key=>String(key).startsWith('cashbox-entry/')&&can('payments.view'));
    const section={companies:'customers',products:'products',invoices:'invoices',payments:'payments'}[store];
    return section&&can(section+'.view')?keys:[];
  }
  function cartKey(){const account=snapshot().currentAccount;if(remoteMode&&account)return 'wf_qbl_cart_cloud_'+(snapshot().workspaceId||'')+'_'+account.id;return account&&account.role!=='owner'?'wf_qbl_cart_account_'+account.id:'wf_qbl_cart';}
  function actor(){const account=snapshot().currentAccount;return account?{id:account.id,name:account.name,username:account.username}:null;}
  function writeAction(operation,before,after){
    if(operation.store==='settings'){
      const id=operation.id??operation.value?.id;
      if(String(id).startsWith('cashbox-entry/'))return 'payments.'+(operation.type==='delete'?'delete':'edit');
      if(id==='nextInvNo')return 'invoices.edit';
      if(before&&after){
        const changes=Object.keys(after).filter(key=>!dataPolicy.sameJSON(before[key],after[key]));
        const owners={dailyTasks:'tasks',materialLibrary:'materials',procurementOrders:'purchasing',labelReprintHistory:'history',packageLabels:'labels',productLabels:'products'};
        for(const field of changes){
          if(field==='labelReprintHistory')return can('labels.print')?'labels.print':'history.edit';
          if(['packageLabels','productLabels'].includes(field))return owners[field]+'.print';
          if(owners[field])return owners[field]+'.'+(operation.value?.type==='delete'?'delete':'edit');
          if(['nextNoExt','nextNoRet','nextNoWhl'].includes(field))return 'invoices.edit';
        }
      }
    }
    if(operation.store==='invoices'&&operation.type==='merge'&&before&&after){
      if(!dataPolicy.sameJSON(before.manufacturingTicket,after.manufacturingTicket))return 'manufacturing.edit';
      if(['archived','archivedAt','delivered','deliveredAt'].some(key=>!dataPolicy.sameJSON(before[key],after[key])))return 'archives.edit';
      if(!dataPolicy.sameJSON(before.payments,after.payments))return 'payments.'+((after.payments?.length||0)<(before.payments?.length||0)?'delete':'edit');
    }
    return policy.permissionForWrite(operation);
  }
  function recordCommit(operations){
    // The cloud batch transaction records authoritative activity after acceptance.
    if(remoteMode)return;
    if(!snapshot().configured||!snapshot().currentAccount||!service.recordActivity)return;
    const first=operations[0];if(!first)return;
    const action=auditActions.get(first)||writeAction(first);
    if(!can(action))return;
    service.recordActivity({action,targetType:first.store,targetId:String(first.id??first.value?.id??''),details:{store:first.store,id:String(first.id??first.value?.id??''),count:operations.length}}).catch(()=>{root.showToast?.(text('auditFailed'),'er');});
  }
  const localSessionKey='wf_local_account_session_v2',tabSessionKey='wf_owner_session_v1',tabFence='wf_local_account_tab_v2',
    hideLocalSession='wf_local_account_hidden_v2';
  function browserLocalSession(){
    let source='',deviceRaw='';
    const storage=kind=>{try{return root[kind];}catch{return null;}};
    const tab=storage('sessionStorage'),device=storage('localStorage');
    const sharedUsable=typeof device?.getItem==='function'&&typeof device.setItem==='function'&&typeof device.removeItem==='function';
    const same=(a,b)=>!!a&&!!b&&a.capability===b.capability&&a.accountId===b.accountId&&a.sessionVersion===b.sessionVersion&&a.schemaVersion===b.schemaVersion&&a.role===b.role;
    function read(){
      let fence,tabRaw;
      try{fence=tab?.getItem(tabFence);tabRaw=tab?.getItem(tabSessionKey);}catch{}
      if(fence==='closed')return null;
      if(fence==='device'){
        let raw;try{raw=device?.getItem(localSessionKey);}catch{return null;}
        if(!tabRaw||raw!==tabRaw)return null;
        source='device';deviceRaw=raw;return JSON.parse(raw);
      }
      if(tabRaw){source='tab';return JSON.parse(tabRaw);}
      let raw;try{raw=sharedUsable&&!device.getItem(hideLocalSession)&&device.getItem(localSessionKey);}catch{return null;}
      if(!raw)return null;
      source='device';deviceRaw=raw;return JSON.parse(raw);
    }
    function mirror(raw,onDevice){
      if(!tab)throw Error('TAB_STORAGE');
      tab.setItem(tabSessionKey,raw);
      if(onDevice)tab.setItem(tabFence,'device');else tab.removeItem(tabFence);
    }
    function write(value){
      const raw=JSON.stringify(value);let onDevice=false;
      if(sharedUsable)try{
        device.setItem(localSessionKey,raw);
        onDevice=device.getItem(localSessionKey)===raw;
        if(onDevice)device.removeItem(hideLocalSession);
      }catch{}
      if(sharedUsable&&!onDevice)temporary();
      source=onDevice?'device':'tab';deviceRaw=onDevice?raw:'';
      try{mirror(raw,onDevice);}catch(error){if(!onDevice)throw error;}
    }
    function verified(value){
      if(source==='device'){mirror(deviceRaw,true);return;}
      // Promote an already verified v1 tab only when no different device login or remote entry superseded it.
      if(sharedUsable&&!device.getItem(localSessionKey)&&!device.getItem(hideLocalSession))write(value);
    }
    function clear(previous){
      if(previous&&sharedUsable)try{
        const raw=device.getItem(localSessionKey);
        if(raw&&same(JSON.parse(raw),previous))device.removeItem(localSessionKey);
      }catch{}
      try{
        const raw=tab?.getItem(tabSessionKey);
        if(!raw||!previous||same(JSON.parse(raw),previous)){
          tab?.removeItem(tabSessionKey);
          if(tab?.getItem(tabFence)==='device')tab.setItem(tabFence,'closed');
        }
      }catch{}
      source='';deviceRaw='';
    }
    function temporary(){
      try{if(sharedUsable&&device.getItem(localSessionKey))device.setItem(hideLocalSession,'1');}catch{}
      try{tab?.setItem(tabFence,'closed');}catch{}
    }
    function isCurrent(value){
      try{
        if(source==='device')return device.getItem(localSessionKey)===deviceRaw;
        const raw=tab?.getItem(tabSessionKey);return !!raw&&same(JSON.parse(raw),value);
      }catch{return false;}
    }
    function deviceCandidate(){
      const raw=sharedUsable&&device.getItem(localSessionKey);return raw?JSON.parse(raw):null;
    }
    return {read,write,clear,verified,temporary,isCurrent,deviceCandidate,rememberByDefault:true};
  }
  try{
    if(!policy||!dataPolicy)throw new Error('IDENTITY_MODULES');
    // A cached Management document can arrive without its cloud bootstrap.
    // Keep it at the sign-in boundary, never initialize a local company here.
    if(management&&(!remoteMode||!root.WFCloudClient?.getClient?.()?.isConfigured?.())){
      const reconnect=()=>{
        if(reloading||root.navigator?.onLine===false)return;
        reloading=true;
        root.location.reload();
      };
      root.addEventListener('online',reconnect);
      throw Object.assign(new Error('MANAGEMENT_BOOTSTRAP_UNAVAILABLE'),{code:'MANAGEMENT_BOOTSTRAP_UNAVAILABLE'});
    }
    if(remoteMode){
      // This entry is a separate cloud identity, including when a browser clones
      // sessionStorage from an owner tab. It must not carry the local owner back.
      try{root.sessionStorage?.removeItem(tabSessionKey);root.sessionStorage?.setItem(tabFence,'closed');}catch(_){}
      try{if(root.localStorage?.getItem(localSessionKey))root.localStorage.setItem(hideLocalSession,'1');}catch(_){}
      service=root.WFCloudClient?.getClient?.();
      if(!service?.isConfigured?.())throw Object.assign(new Error('CLOUD_UNCONFIGURED'),{code:'CLOUD_UNCONFIGURED'});
    }else{
    if(!root.WFAccountsCore||!root.WFAccountsLocalProvider)throw new Error('IDENTITY_MODULES');
    const provider=root.WFAccountsLocalProvider.create();
    try{if(root.BroadcastChannel)channel=new root.BroadcastChannel('wow-local-accounts-v1');}catch(_){}
    const sessionStore=browserLocalSession();
    service=root.WFAccountsCore.createService({read:provider.read,commit:async(revision,state)=>{await provider.commit(revision,state);channel?.postMessage({revision:state.revision});},crypto:root.crypto,policy,sessionStore});
    }
    service.subscribe(onSnapshot);
    if(!remoteMode&&root.WFCloud?.subscribe){
      const observeCloud=state=>{
        const prior=linked;linked=state;
        if(!booted||explicitLockPending||reloading)return;
        if(scopeKey(prior)!==scopeKey(state)){
          checkApp(snapshot());scheduleControls();root.dispatchEvent?.(new root.Event('wf-account-access-change'));
        }
      };
      observeCloud(root.WFCloud.getSnapshot?.());root.WFCloud.subscribe(observeCloud);
    }
    // auth.refresh already returns the device-verified session snapshot. Reuse
    // that check on a normal Chat launch, including a reload of its inbox.
    const chatLaunch=root.WFMarkChatApp===true&&!root.location?.search&&(!root.location?.hash||root.location.hash==='#chat');
    const remoteStartup=remoteMode&&(quickEntry||chatLaunch||/(?:^|[?&])wf-cloud=employee(?:&|$)/.test(root.location?.search||''))&&service.ready;
    ready=(remoteStartup||service.refresh()).catch(error=>{if(!transientSessionFailure(error))throw error;return service.getSnapshot();})
      .then(state=>{checking=false;lastSnapshot=service.getSnapshot();if(!remoteMode)root.WFCloud?.localIdentityChanged?.();if(!lastSnapshot.configured)setLocked(false);scheduleControls();return state;});
  }catch(error){ready=Promise.reject(error);}
  // Keep a rejected initialization visible without turning it into a new owner setup.
  ready.catch(error=>{if(!remoteMode)root.WFCloud?.lockLocalAccess?.();showLogin(error);});
  root.WFAccountAccess={ready,service,ledgerLanding,isRevalidating:()=>resumeChecking,whenRevalidated:()=>resumeVerification||Promise.resolve(),beforeInit,can,canRoute,allow,assert,initialRoute,requestLock,prepareWrites,assertCurrentSession,finalizeWrite,needsInvoiceCosts,captureInvoiceCosts,projectRead,projectKeys,cartKey,actor,recordCommit,requiredForElement,
    appAllowed:app=>appAllowed(app,snapshot()),hasAccounts:()=>snapshot().configured,isRemote:()=>remoteMode,refresh:fresh,syncRecordControls,syncControls:scheduleControls};
  if(earlySurface)root.WFAccountAccess.prepareBusinessEntry=prepareBusinessEntry;
  if(channel)channel.onmessage=()=>fresh().catch(()=>{if(booted)invalidate();});
  function changesControlTree(record){
    if(record.type==='attributes')return true;
    const isElement=node=>node.nodeType===1;
    return Array.prototype.some.call(record.addedNodes,isElement)||Array.prototype.some.call(record.removedNodes,isElement);
  }
  const observer=new MutationObserver(records=>{if(records.some(changesControlTree))scheduleControls();});
  function observeControls(){
    for(const node of [doc.getElementById('sidebar'),doc.getElementById('mainContent'),doc.getElementById('bottomNav')])if(node)observer.observe(node,{subtree:true,childList:true,attributes:true,attributeFilter:['data-page','data-wf-permission','onclick']});
  }
  if(businessEntry&&doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',()=>{
    observeControls();
    if(lockSurface&&!lockSurface.hidden)setLocked(true);
    scheduleControls();
  },{once:true});
  else observeControls();
  new MutationObserver(()=>{translateLock();updateSession();scheduleControls();}).observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});
  doc.addEventListener('visibilitychange',()=>{
    if(doc.visibilityState==='visible')verifyResume();
    else if(touchEntry()&&lockSurface?.contains(doc.activeElement)&&doc.activeElement.matches('input,textarea'))doc.activeElement.blur();
  });
  root.addEventListener('pageshow',event=>{if(event.persisted)verifyResume();});
  if(management)root.addEventListener('offline',()=>{
    needsVerification=true;lastUIKey='';
    if(booted&&snapshot().currentAccount&&!explicitLockPending)checkApp(snapshot());
    root.dispatchEvent(new root.Event('wf-account-access-change'));
  });
  for(const event of ['online','focus'])root.addEventListener(event,()=>{if(booted&&remoteMode&&snapshot().currentAccount)verifyResume();});
  root.setInterval(()=>{if(booted&&snapshot().configured&&doc.visibilityState==='visible')fresh().catch(refreshFailed);},30000);
})(typeof window==='object'?window:globalThis);
