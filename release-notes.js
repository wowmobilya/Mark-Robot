/* Release copy is explicitly registered per version and surface. */
(function(root){
  'use strict';
  const languages=['en','ar','tr','fr','ru'];
  const releases={
    '270':{"main":{"intro":["I’m Mark. Let’s organize your work, one clear step at a time.","أنا مارك. خلّينا نرتّب شغلك، خطوة واضحة ورا خطوة.","Ben Mark. İşinizi adım adım düzenleyelim.","Moi, c’est Mark. Organisons votre travail, étape par étape.","Я Марк. Давайте организуем работу шаг за шагом."],"entries":[["Build your workflow","ابنِ مسار شغلك","İş akışınızı kurun","Créez votre parcours","Создайте рабочий процесс"],["Choose a business template, connect stages and assign people. Preview your route before activating a saved version.","اختار قالبًا لنشاطك، وصّل المراحل وحدّد المسؤولين. جرّب المعاينة قبل تفعيل النسخة المحفوظة.","Bir sektör şablonu seçin, aşamaları bağlayın ve sorumluları atayın. Kaydedilen sürümü etkinleştirmeden önce önizleyin.","Choisissez un modèle, reliez les étapes et désignez les responsables. Prévisualisez avant d’activer la version enregistrée.","Выберите шаблон, соедините этапы и назначьте ответственных. Проверьте маршрут перед активацией сохранённой версии."],["Model recipes and required materials","وصفات الموديلات واحتياج المواد","Model reçeteleri ve malzeme ihtiyacı","Nomenclatures et besoins matières","Рецептуры и потребности в материалах"],["Review the materials and units for each model. See exact order totals and any links needing review; stock availability is shown only when known.","راجع مواد كل موديل ووحداتها. شوف المطلوب لكل طلب والمجموع، وأي مادة بدها ربط أو مراجعة. الرصيد المتاح يظهر لما تكون معلومته مؤكدة.","Her modelin malzemelerini ve birimlerini kontrol edin. Kesin sipariş toplamlarını ve incelenecek bağlantıları görün; stok yalnızca biliniyorsa gösterilir.","Vérifiez matières et unités par modèle. Consultez les quantités exactes et les liens à revoir ; le stock n’est indiqué que s’il est connu.","Проверьте материалы и единицы модели. Точные потребности и связи для проверки видны отдельно; остаток показывается только при наличии данных."],["Everyone knows their next step","كل شخص بيعرف خطوته التالية","Herkes sonraki adımını bilir","Chacun connaît la suite","Каждый знает следующий шаг"],["Authorized staff receive tasks and notices inside the application. Reviewed order imports preserve their source quantities and workflow versions.","الموظف المكلّف بتوصله المهمة أو الملاحظة داخل البرنامج. استيراد الطلب بعد المراجعة يحفظ كمياته ونسخة مساره.","Yetkili çalışanlar görev ve bildirimleri uygulamada alır. İncelenen sipariş aktarımları kaynak miktarlarını ve akış sürümünü korur.","Les collaborateurs autorisés reçoivent tâches et avis dans l’application. Les commandes importées conservent quantités et version du parcours.","Назначенные сотрудники получают задания и уведомления в приложении. Проверенный импорт сохраняет исходные количества и версию процесса."],["Ask Mark to explain","اشرحلي يا مارك","Mark anlatsın","Demandez à Mark","Попросите Марка объяснить"],["Open a relevant written guide in five languages. Six Arabic guides use the original Mark voice, with shared pronunciation and volume controls.","افتح شرحًا مناسبًا للخطوة بخمس لغات. ستة شروحات عربية مسجّلة بصوت مارك المعتمد، مع قاموس نطق وضبط صوت مشترك.","Adıma uygun rehberi beş dilde açın. Altı Arapça rehber, ortak telaffuz ve ses ayarlarıyla özgün Mark sesini kullanır.","Ouvrez le guide adapté dans cinq langues. Six guides arabes utilisent la voix de Mark avec prononciation et volume communs.","Откройте подходящую подсказку на пяти языках. Шесть арабских руководств используют голос Марка и общие настройки произношения и громкости."]]},"admin":{"intro":["I’m Mark. My voice identity and guidance now share one configuration across both applications.","أنا مارك. صار للصوت والمساعدة ملف واحد معتمد بالبرنامجين.","Ben Mark. Sesim ve rehberlerim iki uygulamada ortak ayarlara bağlı.","Moi, c’est Mark. Ma voix et mes guides utilisent un profil commun aux deux applications.","Я Марк. Голос и подсказки теперь используют единый профиль в двух приложениях."],"entries":[["One persistent Mark voice","هوية صوت ثابتة لمارك","Kalıcı Mark ses kimliği","Une identité vocale durable","Постоянный голос Марка"],["The original voice profile is visible in settings and documented for future additions. New guidance reuses the same identity and bounded volume processing.","ملف الصوت المعتمد ظاهر بالإعدادات ومحفوظ للإضافات القادمة. الشرح الجديد يستخدم الهوية نفسها وضبط مستوى الصوت المشترك.","Özgün ses profili ayarlarda görünür ve gelecekteki eklemeler için kayıtlıdır. Yeni rehberler aynı kimliği ve sınırlı ses işlemeyi kullanır.","Le profil vocal est visible dans les réglages et documenté pour les ajouts futurs. Les nouveaux guides conservent la même identité et le traitement sonore commun.","Профиль голоса виден в настройках и сохранён для будущих функций. Новые подсказки используют тот же голос и общую обработку громкости."],["Helpful explanations","شرح بسيط يساعدك","Yardımcı açıklamalar","Des explications utiles","Понятные объяснения"],["Ask Mark for a relevant guide and practical next steps. Company workflows are managed by the authorized company owner in the company app.","اسأل مارك عن الخطوة وطريقة إكمالها. إدارة مسارات الشركة متاحة لمالكها المخوّل من تطبيق الشركة.","İlgili rehberi ve sonraki adımları Mark’a sorun. Şirket akışlarını yetkili şirket sahibi şirket uygulamasında yönetir.","Demandez à Mark le guide utile et les prochaines étapes. Le propriétaire autorisé gère les parcours depuis l’application de son entreprise.","Спросите Марка о нужном шаге. Процессами компании управляет её уполномоченный владелец в приложении компании."]]}},
    '269':{
      main:{intro:['I’m Mark. Your company now has its own terminology and translation controls.','أنا مارك. صار لشركتك إعدادات ترجمة وقاموس يناسب اختصاصها.','Ben Mark. Şirketinizin artık kendi terimleri ve çeviri ayarları var.','Moi, c’est Mark. Votre entreprise dispose de son lexique et de ses réglages de traduction.','Я Марк. Теперь у вашей компании есть свой словарь и настройки перевода.'],entries:[
        ['Meaning for your business','المعنى حسب نشاط شركتك','İşinize uygun anlam','Le sens adapté à votre activité','Термины вашей отрасли'],
        ['Choose a business profile, including furniture hardware, sofas, kitchens, showrooms and bedrooms, or use a custom glossary for another industry.','اختر مجال شركتك: إكسسوارات أثاث، كنب، مطابخ، معارض أو غرف نوم، أو استخدم قاموسًا خاصًا لأي نشاط آخر.','Mobilya donanımı, kanepe, mutfak, mağaza ve yatak odası profillerini seçin veya başka bir sektör için kendi sözlüğünüzü kullanın.','Choisissez les ferrures, canapés, cuisines, magasins ou chambres, ou créez un lexique pour un autre secteur.','Выберите фурнитуру, диваны, кухни, магазины или спальни либо создайте словарь для другой отрасли.'],
        ['Category names in five languages','أسماء الأقسام بخمس لغات','Beş dilde kategori adları','Noms de catégories en cinq langues','Названия категорий на пяти языках'],
        ['Known terms receive glossary suggestions as you type. Optional online suggestions depend on your company settings and an available provider. Unresolved terms stay editable.','يحضر القاموس ترجمة المصطلحات المعروفة أثناء الكتابة. والاقتراحات عبر الإنترنت تعتمد على إعدادات الشركة وتوفر مزود الخدمة. تبقى الكلمات غير المحسومة قابلة للمراجعة.','Bilinen terimler yazarken sözlükten önerilir. Çevrimiçi öneriler şirket ayarlarına ve hizmetin kullanılabilirliğine bağlıdır. Belirsiz terimler düzenlenebilir.','Le lexique propose les termes connus pendant la saisie. Les suggestions en ligne dépendent des réglages et du service disponible. Les termes incertains restent modifiables.','Известные термины предлагаются при вводе. Онлайн-предложения зависят от настроек компании и доступности сервиса. Неоднозначные слова можно проверить вручную.'],
        ['Your corrections stay yours','تعديلاتك محفوظة','Düzeltmeleriniz korunur','Vos corrections sont conservées','Ваши исправления сохраняются'],
        ['Keep original names and protected brands. Manual translations are preserved, and you can maintain a company glossary in settings.','احفظ الأسماء الأصلية والماركات المحمية. تبقى الترجمة التي تعدّلها يدويًا محفوظة، ويمكنك إدارة قاموس الشركة من الإعدادات.','Özgün adları ve korunan markaları saklayın. Elle yapılan çeviriler korunur; şirket sözlüğünü ayarlardan yönetin.','Conservez les noms d’origine et les marques protégées. Les traductions manuelles sont préservées et le lexique se gère dans les réglages.','Сохраняйте исходные названия и защищённые марки. Ручные переводы защищены, а словарь компании доступен в настройках.'],
        ['Clearer industry symbols','رموز أوضح للاختصاصات','Sektöre uygun simgeler','Des symboles adaptés au métier','Понятные отраслевые значки'],
        ['Added symbols distinguish furniture hardware, cabinets and upholstery while retaining Mark’s identity.','أضيفت رموز تميّز إكسسوارات الأثاث والخزائن والتنجيد مع الحفاظ على هوية مارك.','Yeni simgeler mobilya donanımı, dolap ve döşemeyi ayırır; Mark kimliği korunur.','De nouveaux symboles distinguent ferrures, placards et garnissage tout en conservant l’identité de Mark.','Новые значки различают фурнитуру, шкафы и обивку, сохраняя образ Марка.']
      ]},
      admin:{intro:['I’m Mark. Manage each company’s terminology and translation settings from its own panel.','أنا مارك. صار بإمكانك إدارة قاموس كل شركة وإعدادات ترجمتها من لوحتها.','Ben Mark. Her şirketin terimlerini ve çeviri ayarlarını kendi panelinden yönetin.','Moi, c’est Mark. Gérez le lexique et les traductions de chaque entreprise depuis sa fiche.','Я Марк. Управляйте словарём и переводами каждой компании в её панели.'],entries:[
        ['Independent company settings','إعدادات مستقلة لكل شركة','Şirkete özel ayarlar','Réglages propres à chaque entreprise','Отдельные настройки компаний'],
        ['Select the business profile, edit the company glossary and protect brand names for the selected company.','اختر الاختصاص وعدّل قاموس الشركة والأسماء المحمية للشركة المحددة.','Seçili şirketin sektör profilini, sözlüğünü ve korunan marka adlarını yönetin.','Choisissez l’activité, modifiez le lexique et protégez les marques de l’entreprise sélectionnée.','Выбирайте отрасль, редактируйте словарь и защищайте марки выбранной компании.'],
        ['Visible translation sources','مصادر الترجمة واضحة','Çeviri kaynağı görünür','Des sources de traduction visibles','Видимые источники перевода'],
        ['Preview a label and see glossary or provider suggestions. Online availability reflects the actual server configuration.','عاين اسمًا وشاهد اقتراح القاموس أو مزود الترجمة. حالة الترجمة عبر الإنترنت تعكس إعداد الخادم الفعلي.','Bir adı önizleyip sözlük veya hizmet önerilerini görün. Çevrimiçi durum gerçek sunucu yapılandırmasını yansıtır.','Testez un nom et consultez les propositions du lexique ou du service. La disponibilité en ligne reflète la configuration réelle du serveur.','Проверяйте название и предложения словаря или сервиса. Статус онлайн-перевода отражает реальные настройки сервера.'],
        ['Controlled online suggestions','اقتراحات الإنترنت بضوابط واضحة','Kontrollü çevrimiçi öneriler','Suggestions en ligne encadrées','Контролируемые онлайн-предложения'],
        ['Only eligible category names enter the translation service when enabled. Company permissions, limits and protected terms apply.','عند التفعيل، تُرسل فقط أسماء الأقسام المؤهلة لخدمة الترجمة، مع تطبيق صلاحيات الشركة والحدود وحماية المصطلحات.','Etkinleştirildiğinde yalnızca uygun kategori adları çeviri hizmetine gider. Şirket yetkileri, sınırlar ve korunan terimler uygulanır.','Seuls les noms de catégories admissibles sont transmis lorsque le service est activé, selon les autorisations, limites et termes protégés.','При включении передаются только допустимые названия категорий с учётом прав компании, лимитов и защищённых терминов.']
      ]}
    },
    '268':{
      main:{intro:['I’m Mark. Here are the new sign-in, keyboard and device tools.','أنا مارك. تعال شوف واجهة الدخول الجديدة ولوحة مارك وأدوات جهازك.','Ben Mark. Yeni giriş ekranını, klavyeyi ve cihaz araçlarını göstereyim.','Moi, c’est Mark. Voici le nouvel écran de connexion, le clavier et les outils de votre appareil.','Я Марк. Покажу новый вход, клавиатуру и инструменты устройства.'],entries:[
        ['A clearer welcome','دخول أوضح وأسهل','Daha anlaşılır giriş','Un accueil plus clair','Более понятный вход'],
        ['A responsive sign-in screen, the familiar Mark face, and five languages in an in-app dialog.','واجهة دخول تناسب الشاشة، ووجه مارك المألوف، واختيار اللغات الخمس من نافذة داخل التطبيق.','Ekrana uyumlu giriş, tanıdık Mark yüzü ve uygulama içinden beş dil seçimi.','Un écran de connexion adapté à la taille de l’écran, le visage habituel de Mark et cinq langues dans une fenêtre intégrée.','Адаптивный экран входа, знакомое лицо Марка и выбор пяти языков в приложении.'],
        ['QR codes with a clear purpose','باركود واضح لكل مهمة','Her iş için anlaşılır QR kodu','Un usage clair pour chaque QR code','Понятное назначение QR-кодов'],
        ['Owner activation, employee joining and device sign-in are separate. A code used in another section explains where to continue.','تفعيل المالك والانضمام كموظف وربط الجهاز لها خيارات منفصلة. ويوضّح البرنامج المسار الصحيح عند قراءة الرمز في قسم آخر.','Sahip etkinleştirme, çalışan katılımı ve cihaz girişi ayrıdır. Başka bölümde taranan kod doğru yolu gösterir.','L’activation du propriétaire, l’arrivée d’un employé et la connexion d’un appareil sont séparées. Un code lu ailleurs indique où continuer.','Активация владельца, присоединение сотрудника и вход устройства разделены. Код из другого раздела подскажет, куда перейти.'],
        ['Choose your keyboard','اختر لوحة المفاتيح','Klavyenizi seçin','Choisissez votre clavier','Выберите клавиатуру'],
        ['Choose the device keyboard or Mark keyboard in the app. Hide Mark’s keyboard when you finish typing.','اختر لوحة الجهاز أو لوحة مارك من نافذة داخل البرنامج، وأخفِ لوحة مارك عند الانتهاء من الكتابة.','Cihaz klavyesini veya Mark klavyesini uygulamadan seçin. Yazmayı bitirince Mark klavyesini gizleyin.','Choisissez le clavier de l’appareil ou celui de Mark dans l’application. Masquez le clavier Mark après la saisie.','Выберите клавиатуру устройства или Марка в приложении. По окончании ввода клавиатуру Марка можно скрыть.'],
        ['Install and prepare your device','تثبيت التطبيق وأذونات الجهاز','Kurulum ve cihaz izinleri','Installation et autorisations','Установка и разрешения'],
        ['Find installation steps for your device and check camera, microphone and notification settings from a dedicated window.','اعرف طريقة التثبيت المناسبة لجهازك وافحص الكاميرا والميكروفون وإعدادات الإشعارات من نافذة واضحة.','Cihazınıza uygun kurulum adımlarını bulun; kamera, mikrofon ve bildirim ayarlarını ayrı pencerede kontrol edin.','Retrouvez les étapes d’installation adaptées à votre appareil et vérifiez caméra, micro et notifications dans une fenêtre dédiée.','Инструкции по установке для вашего устройства и проверка камеры, микрофона и уведомлений в отдельном окне.'],
        ['Share your location by choice','مشاركة الموقع باختيارك','Konumu isteğe bağlı paylaşın','Partage de position volontaire','Добровольная передача местоположения'],
        ['Preview your current location and address details, then confirm sharing with management for 24 hours. You can remove the share.','عاين موقعك الحالي وتفاصيل عنوانك ثم أكّد مشاركتها مع الإدارة لمدة 24 ساعة. يمكنك حذف المشاركة.','Güncel konumunuzu ve adres ayrıntılarını inceleyip yönetimle 24 saat paylaşmayı onaylayın. Paylaşımı silebilirsiniz.','Prévisualisez votre position actuelle et votre adresse, puis confirmez le partage avec la direction pendant 24 heures. Vous pouvez le supprimer.','Проверьте текущее местоположение и адрес, затем подтвердите передачу руководству на 24 часа. Данные можно удалить.'],
        ["Prayer times and four recordings", "الصلاة وأربعة تسجيلات أذان", "Namaz vakitleri ve dört kayıt", "Horaires de prière et quatre enregistrements", "Время молитвы и четыре записи"],
        ["See the next prayer and countdown. Preview credited recordings from Makkah, Damascus, Istanbul and Cairo before choosing.", "شاهد الصلاة القادمة والوقت المتبقي، واستمع إلى تسجيلات موثّقة من مكة ودمشق وإسطنبول والقاهرة قبل اختيارها.", "Sonraki namazı ve kalan süreyi görün. Mekke, Şam, İstanbul ve Kahire kayıtlarını seçmeden önce dinleyin.", "Affichez la prochaine prière et le temps restant. Écoutez les enregistrements attribués de La Mecque, Damas, Istanbul et du Caire.", "Следующая молитва и отсчёт времени. Предварительное прослушивание записей из Мекки, Дамаска, Стамбула и Каира."],
        ["Mark knows the day", "مارك يوضح اليوم والعطلة القادمة", "Mark günü ve tatilleri gösterir", "Le jour et les prochains congés", "Марк показывает день и праздники"],
        ["An Istanbul calendar shows Turkish public holidays, half-days and the next holiday countdown.", "تقويم بتوقيت إسطنبول يعرض العطل الرسمية التركية وأنصاف الأيام والوقت المتبقي للعطلة القادمة.", "İstanbul saatine göre resmî tatiller, yarım günler ve sonraki tatile kalan süre.", "Le calendrier d’Istanbul indique les jours fériés turcs, les demi-journées et le prochain congé.", "Календарь Стамбула: официальные праздники Турции, сокращённые дни и время до следующего праздника."],
        ["Clearer Mark reports", "تقارير مارك أوضح", "Daha anlaşılır Mark raporları", "Rapports Mark plus clairs", "Более понятные отчёты Марка"],
        ["Start with a concise report and open the full details. Currency names and zero decimals are clearer in supported Arabic reading. The original greeting keeps its approved recording.", "ابدأ بملخص واضح ثم افتح التقرير الكامل. تحسّن نطق أسماء العملات والأصفار العشرية في القراءة العربية المدعومة، وتبقى التحية بالتسجيل الأصلي المعتمد.", "Kısa özetle başlayıp tam raporu açın. Arapça okumada para birimleri ve sıfır ondalıklar daha anlaşılır. Karşılama özgün kaydı kullanır.", "Commencez par un résumé puis ouvrez les détails. La lecture arabe traite mieux les devises et les décimales nulles. L’accueil conserve son enregistrement approuvé.", "Сначала краткая сводка, затем полный отчёт. Улучшено арабское чтение валют и нулевых дробей. Приветствие сохраняет исходную запись."]
      ]},
      admin:{intro:['I’m Mark. Your administration now brings server measurements and voluntary location shares into clearer views.','أنا مارك. صارت إدارة البرنامج تعرض قياسات السيرفر ومشاركات الموقع الاختيارية بوضوح أكبر.','Ben Mark. Yönetimde sunucu ölçümleri ve isteğe bağlı konum paylaşımları artık daha anlaşılır.','Moi, c’est Mark. L’administration présente plus clairement les mesures du serveur et les positions partagées volontairement.','Я Марк. В управлении стали понятнее показатели сервера и добровольно переданные местоположения.'],entries:[
        ['Actual server measurements','قياسات السيرفر الفعلية','Gerçek sunucu ölçümleri','Mesures réelles du serveur','Фактические показатели сервера'],
        ['Review database and file-storage measurements with their check time. Unavailable resource information stays clearly labeled.','راجع قياسات قاعدة البيانات وتخزين الملفات مع وقت فحصها. وتظهر المعلومات غير المتاحة بتسمية واضحة.','Veritabanı ve dosya depolama ölçümlerini kontrol zamanı ile görün. Alınamayan kaynak bilgileri açıkça işaretlenir.','Consultez les mesures de la base et du stockage avec leur heure de vérification. Les informations indisponibles sont clairement indiquées.','Просматривайте размер базы и хранилища файлов со временем проверки. Недоступные сведения о ресурсах явно обозначены.'],
        ['Company location shares','مواقع شاركها أصحاب الحسابات','Şirket konum paylaşımları','Positions partagées dans la société','Переданные местоположения компании'],
        ['Open a company’s Shared locations tool to see active, consented shares, address details, device accuracy and capture time.','افتح «المواقع التي تمت مشاركتها» داخل الشركة لرؤية المشاركات السارية وتفاصيل العنوان ودقة الجهاز ووقت تحديد الموقع.','Şirketin Paylaşılan konumlar aracında etkin gönüllü paylaşımları, adres ayrıntılarını, cihaz doğruluğunu ve kayıt zamanını görün.','Ouvrez Positions partagées dans la société pour consulter les partages actifs, l’adresse, la précision et l’heure du relevé.','Откройте «Переданные местоположения» компании: там показаны активные добровольные данные, адрес, точность и время определения.'],
        ['Clear installation and QR guidance','تثبيت ومسح رموز بخطوات واضحة','Anlaşılır kurulum ve QR rehberi','Installation et QR codes guidés','Понятные установка и QR-коды'],
        ['Installation guidance follows the current device. Owner invitation codes and company joins are clearly distinguished.','تتبع إرشادات التثبيت نوع الجهاز، مع تمييز واضح بين رمز دعوة المالك والانضمام للشركة.','Kurulum rehberi mevcut cihaza göre değişir. Sahip daveti ve şirkete katılma kodları açıkça ayrılır.','Le guide d’installation s’adapte à l’appareil. Les invitations du propriétaire et les codes pour rejoindre la société sont distincts.','Инструкции установки учитывают устройство. Коды приглашения владельца и присоединения к компании явно различаются.'],
        ["Device details", "تفاصيل الأجهزة", "Cihaz ayrıntıları", "Détails des appareils", "Сведения об устройствах"],
        ["Review the reported device type, operating system, browser and screen dimensions. A precise model appears only when the device reports it.", "راجع نوع الجهاز ونظامه ومتصفحه ومقاس الشاشة. يظهر الموديل الدقيق فقط عندما يوفّره الجهاز.", "Bildirilen cihaz türü, sistem, tarayıcı ve ekran ölçülerini görün. Tam model yalnızca cihaz bildirirse gösterilir.", "Consultez le type, le système, le navigateur et les dimensions déclarés. Le modèle précis apparaît seulement s’il est fourni.", "Тип устройства, система, браузер и размер экрана. Точная модель показывается только при наличии данных устройства."],
        ["Hosting payment reminder", "تذكير دفع الخادم", "Sunucu ödeme hatırlatıcısı", "Rappel de paiement du serveur", "Напоминание об оплате сервера"],
        ["Save the invoice date and optional expected amount in Settings. Home shows when to prepare your card balance.", "احفظ تاريخ الفاتورة والمبلغ المتوقع اختياريًا في الإعدادات، وشاهد تذكير تجهيز رصيد البطاقة في الرئيسية.", "Ayarlarda fatura tarihini ve isteğe bağlı beklenen tutarı kaydedin. Ana sayfada kart bakiyesi hatırlatması görünür.", "Enregistrez la date de facture et le montant prévu facultatif. L’accueil rappelle quand approvisionner la carte.", "Сохраните дату счёта и ожидаемую сумму. Напоминание о пополнении карты появится на главной."],
        ["Mark’s Arabic server voice", "صوت مارك العربي للسيرفر", "Mark’ın Arapça sunucu sesi", "La voix arabe de Mark pour le serveur", "Арабский голос Марка для сервера"],
        ["Server states use recordings generated with Mark’s original voice. Live figures remain visible in the report.", "تستخدم حالات السيرفر تسجيلات مولّدة بصوت مارك الأصلي، وتبقى الأرقام الفعلية واضحة داخل التقرير.", "Sunucu durumları Mark’ın özgün sesiyle oluşturulan kayıtları kullanır. Canlı değerler raporda görünür.", "Les états du serveur utilisent des enregistrements de la voix originale de Mark. Les mesures actuelles restent visibles dans le rapport.", "Состояния сервера озвучены записями исходного голоса Марка. Текущие показатели остаются в отчёте."]
      ]}
    },
    '267':{
      main:{intro:['I’m Mark. Let me show you what changed in chat, calls and invoices.','أنا مارك. خلّيني أفرجيك شو تغيّر بالدردشة والمكالمات والفواتير.','Ben Mark. Sohbetlerde, aramalarda ve faturalarda nelerin değiştiğini göstereyim.','Moi, c’est Mark. Je vais vous montrer les nouveautés des discussions, des appels et des factures.','Я Марк. Расскажу, что изменилось в чатах, звонках и отправке счетов.'],entries:[
        ['Conversations on every screen','محادثات تناسب كل شاشة','Her ekranda sohbet','Des discussions sur tous les écrans','Чаты для любого экрана'],
        ['Open a conversation at its unread messages. On larger screens, your inbox stays next to the conversation.','افتح المحادثة عند الرسائل غير المقروءة. على الشاشات الكبيرة، تبقى قائمة المحادثات بجانب الرسائل.','Sohbeti okunmamış mesajlardan açın. Geniş ekranlarda sohbet listesi mesajların yanında kalır.','La discussion s’ouvre à hauteur des messages non lus. Sur grand écran, la liste reste à côté des messages.','Чат открывается на непрочитанных сообщениях. На большом экране список бесед остаётся рядом с перепиской.'],
        ['Private offline storage','تشفير الدردشة على الجهاز','Şifreli çevrimdışı depolama','Stockage hors ligne chiffré','Шифрование данных на устройстве'],
        ['The app encrypts cached private messages and pending sends on this device.','يشفّر البرنامج على هذا الجهاز نسخ الرسائل الخاصة المحفوظة والرسائل التي تنتظر الإرسال.','Uygulama bu cihazda saklanan özel mesajları ve gönderilmeyi bekleyen iletileri şifreler.','L’application chiffre sur cet appareil les messages privés en cache et les envois en attente.','Приложение шифрует на этом устройстве сохранённые личные сообщения и очередь отправки.'],
        ['Call reconnection','استعادة اتصال المكالمات','Aramalarda yeniden bağlantı','Reconnexion des appels','Восстановление звонков'],
        ['Calls try to reconnect after a network change. Some networks require a configured relay.','تحاول المكالمة إعادة الاتصال عند تغيّر الشبكة. تحتاج بعض الشبكات إلى إعداد خادم ترحيل للمكالمات.','Ağ değiştiğinde arama yeniden bağlanmayı dener. Bazı ağlar yapılandırılmış bir aktarma sunucusu gerektirir.','L’appel tente de se reconnecter après un changement de réseau. Certains réseaux nécessitent un relais configuré.','После смены сети звонок пытается восстановить связь. Для некоторых сетей нужен настроенный сервер ретрансляции.'],
        ['Send invoices with Mark','إرسال الفواتير مع مارك','Mark ile fatura gönderme','Envoyer des factures avec Mark','Отправка счетов с Марком'],
        ['Send with Mark can deliver invoices by email or WhatsApp when the company has configured the provider for that channel.','يمكن لخيار «إرسال مع مارك» إرسال الفواتير بالبريد الإلكتروني أو واتساب عند إعداد خدمة الإرسال للقناة المختارة.','Mark ile Gönder, şirket ilgili kanalın sağlayıcısını yapılandırdığında faturaları e-postayla veya WhatsApp üzerinden iletebilir.','Envoyer avec Mark permet de transmettre les factures par e-mail ou WhatsApp si l’entreprise a configuré le service correspondant.','Функция «Отправить с Марком» передаёт счета по электронной почте или через WhatsApp, если компания настроила сервис для выбранного канала.']
      ]},
      admin:{intro:['I’m Mark. Let me show you how to set a new password for a company account.','أنا مارك. خلّيني أفرجيك كيف فيك تعيّن كلمة مرور جديدة لحساب بالشركة.','Ben Mark. Bir şirket hesabına nasıl yeni parola verebileceğinizi göstereyim.','Moi, c’est Mark. Voici comment attribuer un nouveau mot de passe à un compte de société.','Я Марк. Расскажу, как задать новый пароль учётной записи компании.'],entries:[
        ['Set a company account password','تعيين كلمة مرور لحساب شركة','Şirket hesabına yeni parola','Nouveau mot de passe d’un compte','Новый пароль учётной записи'],
        ['Founders can choose an eligible account and assign a new password from the company page. Existing passwords stay private.','يستطيع مؤسس المنصة اختيار حساب مؤهل من صفحة الشركة وتعيين كلمة مرور جديدة له. تبقى كلمات المرور الحالية خاصة.','Platform kurucusu şirket sayfasından uygun bir hesap seçip yeni parola belirleyebilir. Mevcut parolalar gizli kalır.','Le fondateur peut choisir un compte admissible sur la page de la société et lui attribuer un nouveau mot de passe. Les mots de passe actuels restent confidentiels.','Основатель платформы может выбрать подходящую учётную запись на странице компании и задать новый пароль. Действующие пароли остаются закрытыми.'],
        ['Confirm the account and session changes','تأكيد الحساب وإنهاء جلساته','Hesap ve oturum onayı','Confirmation du compte et des sessions','Подтверждение аккаунта и завершение сеансов'],
        ['Review the selected account before confirming. The reset revokes its online sessions. Offline access ends at reconnection or when its offline grant expires.','راجع الحساب المحدد قبل التأكيد. يُلغي التغيير جلسات الدخول المتصلة. ويتوقف الوصول دون اتصال عند عودة الشبكة أو انتهاء الإذن المحفوظ.','Onaylamadan önce seçili hesabı kontrol edin. Sıfırlama çevrimiçi oturumları kapatır. Çevrimdışı erişim yeniden bağlanıldığında veya izin süresi dolduğunda sona erer.','Vérifiez le compte choisi avant de confirmer. La réinitialisation ferme ses sessions en ligne. L’accès hors ligne prend fin à la reconnexion ou à l’expiration de son autorisation.','Перед подтверждением проверьте выбранную учётную запись. Сброс завершает сеансы онлайн. Автономный доступ прекращается при подключении или по окончании срока разрешения.'],
        ['See the result of each reset','معرفة نتيجة تغيير كلمة المرور','Sıfırlama sonucunu görün','Résultat de chaque réinitialisation','Результат смены пароля'],
        ['The dashboard shows success after server confirmation. An uncertain result prompts you to check the account before trying again.','تعرض اللوحة نجاح العملية بعد تأكيد الخادم. إذا تعذر تأكيد النتيجة، تطلب منك التحقق من الحساب قبل المحاولة مجددًا.','Panel, sunucu onayından sonra başarıyı gösterir. Sonuç belirsizse tekrar denemeden önce hesabı kontrol etmenizi ister.','Le tableau de bord indique le succès après confirmation du serveur. En cas de résultat incertain, il invite à vérifier le compte avant de réessayer.','Панель сообщает об успехе после подтверждения сервера. Если результат неизвестен, она предложит проверить аккаунт перед повторной попыткой.']
      ]}
    }
  };
  const titles=['What’s new','ما الجديد','Yenilikler','Nouveautés','Что нового'];
  const versions=['Version','الإصدار','Sürüm','Version','Версия'];
  const dismissals=['Got it','تم','Anladım','Compris','Понятно'];
  function notesFor(release,surface,language){
    if(!Object.hasOwn(releases,release)||!['main','admin'].includes(surface))return null;
    const entry=releases[release][surface];if(!entry)return null;
    const {intro,entries}=entry,locale=String(language||'').toLowerCase().split('-')[0];
    const index=Math.max(0,languages.indexOf(locale)),items=[];
    for(let n=0;n<entries.length;n+=2)items.push({title:entries[n][index],body:entries[n+1][index]});
    return {language:languages[index],title:titles[index],version:versions[index]+' '+release,done:dismissals[index],intro:intro[index],items};
  }
  const seenKey=(surface,release)=>'wf_release_notes_seen_v1.'+surface+'.'+release;
  if(typeof module==='object'&&module.exports){module.exports={notesFor,seenKey};return;}
  const doc=root.document,script=doc.currentScript;
  const {surface,release}=script?.dataset||{};
  if(!notesFor(release,surface,'en')||typeof root.HTMLDialogElement!=='function')return;
  const main=surface==='main',key=seenKey(surface,release);
  const markPortrait=new URL('assets/mark-robot-logo.svg',script.src).href;
  const text=()=>notesFor(release,surface,doc.documentElement.lang);
  const el=(name,cls)=>{const node=doc.createElement(name);if(cls)node.className=cls;return node;};
  function visible(node){
    if(!node||!node.getClientRects().length||node.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
    for(let parent=node;parent;parent=parent.parentElement){
      const style=getComputedStyle(parent);
      if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0)return false;
    }
    const box=node.getBoundingClientRect();
    return box.bottom>0&&box.top<innerHeight&&box.right>0&&box.left<innerWidth;
  }
  const dirtyForms=new Set();
  let locallySeen=false,timer=0,dialog=null,launcher=null,priorFocus=null,autoOpened=false,paused=false,lastInput=Date.now();
  function seen(){
    if(locallySeen)return true;
    for(const store of ['localStorage','sessionStorage'])try{if(root[store].getItem(key)==='1')return true;}catch{}
    return false;
  }
  function acknowledge(){
    locallySeen=true;
    for(const store of ['localStorage','sessionStorage'])try{root[store].setItem(key,'1');break;}catch{}
  }
  function authenticated(){
    if(!main)return !!doc.querySelector('#content .platform-account-bar')&&!!doc.querySelector('#platform-page-home');
    const access=root.WFAccountAccess,snapshot=access?.service?.getSnapshot?.();
    if(!snapshot||doc.documentElement.dataset.wfAccountState!=='ready')return false;
    const route=doc.querySelector('.page.active')?.id.replace(/^page-/,'');
    if(route&&access.canRoute?.(route)===false)return false;
    return snapshot.configured===false&&!access.isRemote?.()||!!snapshot.currentAccount&&snapshot.authenticated!==false;
  }
  function home(){
    return main?doc.querySelector('.page.active')?.id==='page-'+(root.WFAccountAccess?.initialRoute?.('dashboard')||'dashboard'):
      (!location.hash||location.hash==='#home')&&visible(doc.getElementById('platform-page-home'));
  }
  function blocked(){
    if(doc.visibilityState!=='visible'||doc.readyState!=='complete'||!authenticated()||!home())return true;
    if(doc.activeElement?.matches('input,textarea,select,[contenteditable="true"]'))return true;
    if(main){
      const safety=root.WFAppUpdates?.getSafety?.();
      if(!safety||!safety.visible||!safety.idle||safety.dirty||safety.editing||safety.dialog||safety.busy||safety.speech||safety.camera||safety.downloading)return true;
    }else{
      for(const form of dirtyForms){if(form.isConnected)return true;dirtyForms.delete(form);}
      if(root.speechSynthesis?.speaking||root.speechSynthesis?.pending)return true;
      if([...doc.querySelectorAll('audio,video')].some(media=>media.srcObject?.active||(!media.paused&&!media.ended)))return true;
    }
    const blockers=main?'.wf-calling-active':'dialog[open],[aria-modal="true"],[aria-busy="true"],[data-phase="busy"],.wf-calling-active';
    return [...doc.querySelectorAll(blockers)].some(visible);
  }
  function attach(){
    const sidebar=main&&authenticated()&&root.WFAccountAccess.canRoute?.('settings')===false;
    const host=doc.querySelector(main?(sidebar?'#sidebar':'#stab-about .wf-about-identity'):'.platform-app-actions');
    if(!host)return;
    if(!launcher){
      launcher=el('button','wf-release-notes-link');launcher.type='button';launcher.setAttribute('aria-haspopup','dialog');
      launcher.addEventListener('click',()=>open(false));
    }
    if(launcher.parentElement!==host)host.insertBefore(launcher,sidebar?host.querySelector(':scope > #wfDevCredit'):null);
    const label=text().title;if(launcher.textContent!==label)launcher.textContent=label;
    launcher.hidden=!authenticated();
  }
  function paint(){
    if(!dialog)return;
    const copy=text();dialog.lang=copy.language;dialog.dir=copy.language==='ar'?'rtl':'ltr';
    dialog.querySelector('h2').textContent=copy.title;
    dialog.querySelector('.wf-release-intro').textContent=copy.intro;
    dialog.querySelector('.wf-release-version').textContent=(main?'WOW':'WOW Admin')+' · '+copy.version;
    const list=dialog.querySelector('ul');list.replaceChildren();
    for(const item of copy.items){
      const row=el('li'),title=el('h3'),body=el('p');title.textContent=item.title;body.textContent=item.body;row.append(title,body);list.append(row);
    }
    dialog.querySelector('button').textContent=copy.done;
  }
  function close(count){
    if(!dialog)return;
    if(count)acknowledge();
    const closing=dialog;dialog=null;closing.close();closing.remove();
    if(priorFocus?.isConnected&&visible(priorFocus))priorFocus.focus({preventScroll:true});
    priorFocus=null;autoOpened=false;schedule();
  }
  function open(automatic){
    if(dialog||!authenticated()||automatic&&(seen()||blocked()))return;
    priorFocus=doc.activeElement;autoOpened=automatic;
    dialog=el('dialog','wf-release-notes');dialog.setAttribute('aria-labelledby','wf-release-title');
    const header=el('header'),version=el('span','wf-release-version'),title=el('h2'),list=el('ul'),footer=el('footer'),done=el('button','wf-release-done');
    title.id='wf-release-title';title.tabIndex=-1;list.tabIndex=0;list.setAttribute('role','list');done.type='button';done.addEventListener('click',()=>close(true));
    const author=el('div','wf-release-author'),portrait=el('img','wf-release-portrait'),intro=el('p','wf-release-intro');
    portrait.src=markPortrait;portrait.alt='';portrait.width=80;portrait.height=80;
    author.append(portrait,intro);header.append(version,title,author);footer.append(done);dialog.append(header,list,footer);
    // Keep the underlying mobile drawer open when dismissing its child dialog.
    dialog.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);}
    });
    dialog.addEventListener('cancel',event=>{event.preventDefault();close(true);});
    doc.body.append(dialog);paint();dialog.showModal();title.focus({preventScroll:true});
  }
  function schedule(){
    clearTimeout(timer);timer=0;
    if(paused||doc.visibilityState==='hidden')return;
    attach();
    if(dialog){if(!authenticated())close(false);return;}
    if(seen()||!authenticated())return;
    timer=root.setTimeout(()=>{
      if(paused)return;
      if(!seen()&&!blocked()&&Date.now()-lastInput>=3000)open(true);
      else schedule();
    },home()?Math.max(1200,3050-(Date.now()-lastInput)):4000);
  }
  function interaction(){lastInput=Date.now();}
  for(const event of ['pointerdown','keydown','wheel'])doc.addEventListener(event,interaction,{passive:true,capture:true});
  if(!main){
    doc.addEventListener('input',event=>{const form=event.target.closest?.('#content form');if(form)dirtyForms.add(form);},true);
    doc.addEventListener('reset',event=>{queueMicrotask(()=>{if(!event.defaultPrevented)dirtyForms.delete(event.target);});},true);
  }
  root.addEventListener('storage',event=>{if(event.key===key&&seen()&&dialog&&autoOpened)close(false);});
  root.addEventListener('pagehide',()=>{paused=true;clearTimeout(timer);close(false);});
  root.addEventListener('pageshow',()=>{paused=false;schedule();});
  for(const event of ['load','hashchange','wf-account-access-change','focus'])root.addEventListener(event,schedule);
  doc.addEventListener('visibilitychange',schedule);
  new MutationObserver(changes=>{
    if(changes.some(record=>record.attributeName==='lang')){attach();paint();}
    if(changes.some(record=>record.attributeName==='data-wf-account-state'))schedule();
  }).observe(doc.documentElement,{attributes:true,attributeFilter:['lang','data-wf-account-state']});
  // The main application switches routes with classes. The admin rebuilds its
  // signed-in section after authentication and navigation.
  const homeNode=doc.getElementById('page-dashboard'),adminContent=doc.getElementById('content');
  if(main&&homeNode)new MutationObserver(schedule).observe(homeNode,{attributes:true,attributeFilter:['class']});
  if(!main&&adminContent)new MutationObserver(schedule).observe(adminContent,{childList:true});
  schedule();
})(typeof window==='object'?window:globalThis);
