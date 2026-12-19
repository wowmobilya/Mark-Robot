(() => {
  'use strict';

  const copy={
    ar:{
      diagnostic:"ملخص التشخيص",
      copyDiagnostic:"نسخ الملخص",
      copiedDiagnostic:"تم نسخ الملخص.",
      manualDiagnostic:"حدّد النص وانسخه يدويًا.",
      earlierDiagnostic:"الملخص يعرض آخر قراءة متاحة.",
      center:"مركز وكلاء مارك",
      serverAgent:"وكيل مراقبة السيرفر",
      agents:"وكلاء الشركة",
      runCompany:"تشغيل فحص الشركة",
      accountAgent:"الحسابات والاشتراك",
      deviceAgent:"الأجهزة",
      storageAgent:"التخزين",
      expired:"انتهى الاشتراك",
      soon:"ينتهي الاشتراك خلال ٧ أيام",
      noPlan:"لا توجد باقة معيّنة",
      expires:"تاريخ الانتهاء",
      accounts:"الحسابات",
      used:"المستخدم من السعة",
      full:"وصل الاستخدام إلى الحد",
      nearly:"تجاوز الاستخدام ٨٠٪ من السعة",
      registered:"الأجهزة المسجلة",
      deviceLink:"فتح أجهزة الشركة",
      companyLink:"عرض الشركة",
      outdated:"آخر تقرير مضى عليه أكثر من ١٥ دقيقة. حدّث القراءة.",
      staleState:"القراءة قديمة",
      again:"فحص الشركة مجددًا",
      source:"آخر قراءة من السيرفر",
      directory:"الشركات المسجّلة",
      partial:"الخادم يستجيب، وتعذّر تحديث تقرير المراقبة.",
      last:"آخر تقرير ناجح",
      older:"القراءات أدناه من التقرير السابق. اضغط تحديث للمحاولة مجددًا.",
      today:"أعطال التشغيل خلال ٢٤ ساعة",
      normal:"اكتمل فحص المراقبة دون تنبيهات نشطة.",
      review:"ما الذي يحتاج متابعة؟",
      schedulerOff:"الفحص الدوري للشركات متوقف. راجع إعداد المهمة المجدولة على السيرفر.",
      pushOff:"إرسال الإشعارات متوقف. راجع إعدادات خدمة الإشعارات على السيرفر.",
      backlog:"تأخّر إرسال الإشعارات. راجع طابور الإرسال.",
      staleJobs:"لم يكتمل الفحص الدوري لبعض الشركات في آخر ١٥ دقيقة.",
      other:"افتح تفاصيل الأعطال أدناه لمراجعة السبب.",
      issue:"عطل مسجّل",
      failedPush:"تعذّر تسليم بعض الإشعارات.",
      pushSchedule:"توقيت إرسال الإشعارات يحتاج إلى مراجعة.",
      rls:"تحتاج حماية الوصول إلى البيانات إلى مراجعة.",
      title:'مارك روبوت',server:'تقرير الخادم',idle:'جاهز لفحص الخادم',checking:'جارٍ فحص الخادم…',ready:'الخادم يستجيب',
      attention:'الخادم يستجيب وتوجد حالات تحتاج متابعة',unavailable:'الخادم أبلغ عن عدم الجاهزية',unreachable:'تعذّر الوصول إلى الخادم من هذا الجهاز',
      unverified:'تعذّر التحقق من استجابة الخادم',checked:'آخر فحص',updated:'جُلب التقرير في',refresh:'تحديث حالة الخادم',
      unknown:'غير متاح',latency:'زمن استجابة فحص السيرفر',freeStorage:'المتبقي من حصة التخزين',database:'حجم قاعدة البيانات',connections:'اتصالات قاعدة البيانات',scheduler:'آخر تشغيل للمجدول',
      pending:'إشعارات معلّقة',overdue:'إشعارات متأخرة',stale:'شركات تأخرت مهامها المجدولة',
      incidents:'حالات نشطة',failures:'الأعطال الأخيرة',monitoring:'بيانات مراقبة الخادم غير متاحة.',
      company:'تقرير شركة',select:'اختر شركة',empty:'لا توجد شركات في هذه الصفحة.',previous:'السابق',next:'التالي',
      companyLoading:'جارٍ قراءة استهلاك الشركة…',companyError:'تعذّر قراءة تقرير هذه الشركة.',active:'شركة نشطة',suspended:'شركة موقوفة',
      storage:'تخزين الملفات',phones:'هواتف الموظفين',voice:'دقائق الصوت',video:'دقائق الفيديو',
      month:'دقائق المكالمات للشهر الحالي بتوقيت UTC.',details:'افتح تفاصيل الاستهلاك'
    },
    en:{
      diagnostic:"Diagnostic summary",
      copyDiagnostic:"Copy summary",
      copiedDiagnostic:"Summary copied.",
      manualDiagnostic:"Select the text and copy it manually.",
      earlierDiagnostic:"The summary uses the last available readings.",
      center:"Mark agent center",
      serverAgent:"Server monitor",
      agents:"Company agents",
      runCompany:"Run company check",
      accountAgent:"Accounts and subscription",
      deviceAgent:"Devices",
      storageAgent:"Storage",
      expired:"Subscription expired",
      soon:"Subscription ends within 7 days",
      noPlan:"No plan assigned",
      expires:"Expires",
      accounts:"Accounts",
      used:"Capacity used",
      full:"Usage has reached the limit",
      nearly:"Over 80% of capacity used",
      registered:"Registered devices",
      deviceLink:"Open company devices",
      companyLink:"Open company",
      outdated:"The report is over 15 minutes old. Refresh for current readings.",
      staleState:"Report is out of date",
      again:"Run company check again",
      source:"Last read from the server",
      directory:"Registered companies",
      partial:"Server responded. Monitoring could not be refreshed.",
      last:"Last successful report",
      older:"Showing the previous readings. Refresh to try again.",
      today:"Failed scheduled runs in 24 hours",
      normal:"Monitoring completed with no active alerts.",
      review:"What needs attention?",
      schedulerOff:"Scheduled checks are off. Review the server scheduler.",
      pushOff:"Notifications are switched off. Review the server notification settings.",
      backlog:"Notifications are overdue. Review the delivery queue.",
      staleJobs:"Some companies have missed their scheduled check in the last 15 minutes.",
      other:"Open the failure details below to review the cause.",
      issue:"Recorded failure",
      failedPush:"Some notifications could not be delivered.",
      pushSchedule:"The notification schedule needs review.",
      rls:"Data access protection needs review.",
      title:'Mark Robot',server:'Server report',idle:'Ready to check the server',checking:'Checking the server…',ready:'Server responded',
      attention:'Server responded. Some items need attention.',unavailable:'The server reported that it is unavailable',unreachable:'Could not reach the server from this device',
      unverified:'Could not verify the server response',checked:'Last checked',updated:'Report fetched',refresh:'Refresh server status',
      unknown:'Unavailable',latency:'Health request latency',freeStorage:'Storage quota remaining',database:'Database size',connections:'Database connections',scheduler:'Last scheduled run',
      pending:'Pending notifications',overdue:'Overdue notifications',stale:'Companies with stale scheduled jobs',
      incidents:'Active incidents',failures:'Recent failures',monitoring:'Server monitoring details are unavailable.',
      company:'Company report',select:'Select a company',empty:'No companies on this page.',previous:'Previous',next:'Next',
      companyLoading:'Reading company usage…',companyError:'Could not load this company’s report.',active:'Active company',suspended:'Suspended company',
      storage:'File storage',phones:'Staff phones',voice:'Voice minutes',video:'Video minutes',
      month:'Call minutes cover the current UTC month.',details:'Open usage details'
    },
    tr:{
      diagnostic:"Tanılama özeti",
      copyDiagnostic:"Özeti kopyala",
      copiedDiagnostic:"Özet kopyalandı.",
      manualDiagnostic:"Metni seçip elle kopyalayın.",
      earlierDiagnostic:"Özet, alınan son ölçümleri içerir.",
      center:"Mark aracı merkezi",
      serverAgent:"Sunucu izleme aracı",
      agents:"Şirket araçları",
      runCompany:"Şirket kontrolünü çalıştır",
      accountAgent:"Hesaplar ve abonelik",
      deviceAgent:"Cihazlar",
      storageAgent:"Depolama",
      expired:"Abonelik sona erdi",
      soon:"Abonelik 7 gün içinde sona eriyor",
      noPlan:"Paket atanmamış",
      expires:"Bitiş tarihi",
      accounts:"Hesaplar",
      used:"Kullanılan kapasite",
      full:"Kullanım sınıra ulaştı",
      nearly:"Kapasitenin %80’inden fazlası kullanıldı",
      registered:"Kayıtlı cihazlar",
      deviceLink:"Şirket cihazlarını aç",
      companyLink:"Şirketi aç",
      outdated:"Rapor 15 dakikadan eski. Güncel veriler için yenileyin.",
      staleState:"Rapor güncel değil",
      again:"Şirket kontrolünü tekrarla",
      source:"Sunucudan son okuma",
      directory:"Kayıtlı şirketler",
      partial:"Sunucu yanıt verdi. İzleme raporu güncellenemedi.",
      last:"Son başarılı rapor",
      older:"Önceki ölçümler gösteriliyor. Tekrar denemek için yenileyin.",
      today:"Son 24 saatte başarısız görevler",
      normal:"İzleme tamamlandı. Etkin uyarı yok.",
      review:"Neyi kontrol etmeliyim?",
      schedulerOff:"Zamanlanmış kontroller kapalı. Sunucunun görev zamanlayıcısını kontrol edin.",
      pushOff:"Bildirim gönderimi kapalı. Sunucunun bildirim ayarlarını kontrol edin.",
      backlog:"Bildirimler gecikiyor. Gönderim kuyruğunu kontrol edin.",
      staleJobs:"Bazı şirketlerin son 15 dakika içindeki zamanlanmış kontrolü tamamlanmadı.",
      other:"Nedeni incelemek için aşağıdaki hata ayrıntılarını açın.",
      issue:"Kaydedilen hata",
      failedPush:"Bazı bildirimler teslim edilemedi.",
      pushSchedule:"Bildirim zamanlaması kontrol edilmeli.",
      rls:"Veri erişim koruması kontrol edilmeli.",
      title:'Mark Robot',server:'Sunucu raporu',idle:'Sunucu denetlenebilir',checking:'Sunucu denetleniyor…',ready:'Sunucu yanıt verdi',
      attention:'Sunucu yanıt verdi. Bazı durumlar incelenmeli.',unavailable:'Sunucu hizmetin kullanılamadığını bildirdi',unreachable:'Bu cihazdan sunucuya ulaşılamadı',
      unverified:'Sunucu yanıtı doğrulanamadı',checked:'Son denetim',updated:'Rapor alındı',refresh:'Sunucu durumunu yenile',
      unknown:'Kullanılamıyor',latency:'Sağlık isteği gecikmesi',freeStorage:'Kalan depolama kotası',database:'Veritabanı boyutu',connections:'Veritabanı bağlantıları',scheduler:'Son zamanlanmış çalışma',
      pending:'Bekleyen bildirimler',overdue:'Geciken bildirimler',stale:'Zamanlanmış işi geciken şirketler',
      incidents:'Etkin olaylar',failures:'Son hatalar',monitoring:'Sunucu izleme ayrıntıları kullanılamıyor.',
      company:'Şirket raporu',select:'Şirket seçin',empty:'Bu sayfada şirket yok.',previous:'Önceki',next:'Sonraki',
      companyLoading:'Şirket kullanımı okunuyor…',companyError:'Bu şirketin raporu yüklenemedi.',active:'Etkin şirket',suspended:'Askıya alınmış şirket',
      storage:'Dosya depolama',phones:'Personel telefonları',voice:'Sesli arama dakikası',video:'Videolu arama dakikası',
      month:'Arama dakikaları geçerli UTC ayına aittir.',details:'Kullanım ayrıntılarını aç'
    },
    fr:{
      diagnostic:"Résumé du diagnostic",
      copyDiagnostic:"Copier le résumé",
      copiedDiagnostic:"Résumé copié.",
      manualDiagnostic:"Sélectionnez le texte pour le copier manuellement.",
      earlierDiagnostic:"Le résumé reprend les dernières mesures disponibles.",
      center:"Centre des agents Mark",
      serverAgent:"Agent de surveillance du serveur",
      agents:"Agents de l’entreprise",
      runCompany:"Vérifier l’entreprise",
      accountAgent:"Comptes et abonnement",
      deviceAgent:"Appareils",
      storageAgent:"Stockage",
      expired:"Abonnement expiré",
      soon:"L’abonnement expire dans 7 jours ou moins",
      noPlan:"Aucun forfait attribué",
      expires:"Expiration",
      accounts:"Comptes",
      used:"Capacité utilisée",
      full:"La limite est atteinte",
      nearly:"Plus de 80 % de la capacité utilisée",
      registered:"Appareils enregistrés",
      deviceLink:"Ouvrir les appareils",
      companyLink:"Ouvrir l’entreprise",
      outdated:"Le rapport date de plus de 15 minutes. Actualisez les mesures.",
      staleState:"Rapport ancien",
      again:"Relancer la vérification",
      source:"Dernière lecture du serveur",
      directory:"Entreprises enregistrées",
      partial:"Le serveur répond. Le rapport de suivi n’a pas pu être actualisé.",
      last:"Dernier rapport reçu",
      older:"Les mesures précédentes sont affichées. Actualisez pour réessayer.",
      today:"Exécutions en échec sur 24 h",
      normal:"Contrôle terminé sans alerte active.",
      review:"Que faut-il vérifier ?",
      schedulerOff:"Les contrôles périodiques sont désactivés. Vérifiez le planificateur du serveur.",
      pushOff:"Les notifications sont désactivées. Vérifiez leur configuration sur le serveur.",
      backlog:"Des notifications sont en retard. Vérifiez la file d’envoi.",
      staleJobs:"Certaines entreprises n’ont pas été contrôlées dans les 15 dernières minutes.",
      other:"Consultez le détail des incidents ci-dessous.",
      issue:"Échec enregistré",
      failedPush:"Certaines notifications n’ont pas été livrées.",
      pushSchedule:"La planification des notifications est à vérifier.",
      rls:"La protection de l’accès aux données est à vérifier.",
      title:'Robot Mark',server:'Rapport serveur',idle:'Prêt à vérifier le serveur',checking:'Vérification du serveur…',ready:'Le serveur a répondu',
      attention:'Le serveur a répondu. Certains éléments sont à vérifier.',unavailable:'Le serveur a signalé son indisponibilité',unreachable:'Le serveur est inaccessible depuis cet appareil',
      unverified:'Impossible de vérifier la réponse du serveur',checked:'Dernière vérification',updated:'Rapport récupéré',refresh:'Actualiser le serveur',
      unknown:'Indisponible',latency:'Latence de la vérification',freeStorage:'Quota de stockage restant',database:'Taille de la base',connections:'Connexions à la base',scheduler:'Dernière exécution planifiée',
      pending:'Notifications en attente',overdue:'Notifications en retard',stale:'Sociétés avec tâches planifiées en retard',
      incidents:'Incidents actifs',failures:'Échecs récents',monitoring:'Les détails de surveillance du serveur sont indisponibles.',
      company:'Rapport société',select:'Choisir une société',empty:'Aucune société sur cette page.',previous:'Précédent',next:'Suivant',
      companyLoading:'Lecture de la consommation…',companyError:'Impossible de charger le rapport.',active:'Société active',suspended:'Société suspendue',
      storage:'Stockage de fichiers',phones:'Téléphones du personnel',voice:'Minutes audio',video:'Minutes vidéo',
      month:'Les minutes concernent le mois UTC en cours.',details:'Ouvrir les détails de consommation'
    },
    ru:{
      diagnostic:"Сводка диагностики",
      copyDiagnostic:"Скопировать сводку",
      copiedDiagnostic:"Сводка скопирована.",
      manualDiagnostic:"Выделите и скопируйте текст вручную.",
      earlierDiagnostic:"Сводка содержит последние доступные показатели.",
      center:"Центр агентов Mark",
      serverAgent:"Монитор сервера",
      agents:"Агенты компании",
      runCompany:"Проверить компанию",
      accountAgent:"Аккаунты и подписка",
      deviceAgent:"Устройства",
      storageAgent:"Хранилище",
      expired:"Подписка закончилась",
      soon:"Подписка истекает в течение 7 дней",
      noPlan:"Тариф не назначен",
      expires:"Окончание",
      accounts:"Аккаунты",
      used:"Использовано",
      full:"Лимит достигнут",
      nearly:"Использовано более 80 %",
      registered:"Зарегистрированные устройства",
      deviceLink:"Устройства компании",
      companyLink:"Открыть компанию",
      outdated:"Отчёт старше 15 минут. Обновите показания.",
      staleState:"Устаревший отчёт",
      again:"Повторить проверку компании",
      source:"Последнее получение с сервера",
      directory:"Зарегистрированные компании",
      partial:"Сервер ответил. Данные мониторинга обновить не удалось.",
      last:"Последний успешный отчёт",
      older:"Показаны предыдущие данные. Обновите отчёт ещё раз.",
      today:"Сбои задач за 24 часа",
      normal:"Проверка завершена. Активных предупреждений нет.",
      review:"Что требует внимания?",
      schedulerOff:"Регулярные проверки отключены. Проверьте планировщик сервера.",
      pushOff:"Отправка уведомлений отключена. Проверьте настройки уведомлений сервера.",
      backlog:"Уведомления задерживаются. Проверьте очередь отправки.",
      staleJobs:"У некоторых компаний не прошла плановая проверка за последние 15 минут.",
      other:"Откройте сведения о сбоях ниже.",
      issue:"Зарегистрированный сбой",
      failedPush:"Часть уведомлений не доставлена.",
      pushSchedule:"Проверьте расписание отправки уведомлений.",
      rls:"Проверьте защиту доступа к данным.",
      title:'Робот Mark',server:'Отчёт сервера',idle:'Готов к проверке сервера',checking:'Проверка сервера…',ready:'Сервер ответил',
      attention:'Сервер ответил. Некоторые события требуют внимания.',unavailable:'Сервер сообщил о недоступности',unreachable:'Сервер недоступен с этого устройства',
      unverified:'Ответ сервера не удалось проверить',checked:'Последняя проверка',updated:'Отчёт получен',refresh:'Обновить состояние сервера',
      unknown:'Нет данных',latency:'Задержка проверки сервера',freeStorage:'Остаток квоты хранилища',database:'Размер базы данных',connections:'Подключения к базе',scheduler:'Последний запуск по расписанию',
      pending:'Ожидающие уведомления',overdue:'Просроченные уведомления',stale:'Компании с просроченными заданиями',
      incidents:'Активные инциденты',failures:'Последние ошибки',monitoring:'Сведения мониторинга сервера недоступны.',
      company:'Отчёт компании',select:'Выберите компанию',empty:'На этой странице нет компаний.',previous:'Назад',next:'Далее',
      companyLoading:'Загрузка данных компании…',companyError:'Не удалось загрузить отчёт компании.',active:'Компания активна',suspended:'Компания приостановлена',
      storage:'Хранилище файлов',phones:'Телефоны сотрудников',voice:'Минуты аудио',video:'Минуты видео',
      month:'Минуты за текущий месяц UTC.',details:'Открыть подробный расход'
    }
  };
  // The tiles explain the latest authorized report without fetching any company records.
  const signalCopy={
    ar:['إشعارات معلّقة','زمن وصول طلب من جهازك إلى الخادم وعودة الرد.','عدد الاتصالات المفتوحة بقاعدة البيانات. قد يفتح المستخدم الواحد عدة اتصالات.','الإشعارات التي تنتظر الإرسال.','التنبيهات المفتوحة التي تحتاج إلى متابعة.','الحد الأقصى','مفعّل','متوقف','إرسال الإشعارات','تعذّر الإرسال خلال ٢٤ ساعة','عرض التفاصيل','تعذّر تحديث بعض القراءات. حاول مجددًا.','حدّث القراءة للتحقق من الحالة.','طابور الإشعارات فارغ.','لا توجد حالات مفتوحة.','الاتصالات تقترب من الحد الأقصى.'],
    en:['Queued alerts','Time for a request to travel from this device to the server and back.','Open database connections. A single user can have several connections.','Notifications waiting to be sent.','Open incidents that need attention.','Limit','Enabled','Off','Push delivery','Failed in 24 hours','View details','Some readings could not be refreshed. Try again.','Refresh to check the status.','The notification queue is empty.','No open incidents.','Connections are near the limit.'],
    tr:['Bekleyen bildirimler','Bu cihazdan sunucuya giden isteğin yanıt süresi.','Açık veritabanı bağlantıları. Bir kullanıcının birden fazla bağlantısı olabilir.','Gönderilmeyi bekleyen bildirimler.','İlgilenmeniz gereken açık olaylar.','Üst sınır','Etkin','Kapalı','Bildirim gönderimi','Son 24 saatte başarısız','Ayrıntıları aç','Bazı ölçümler yenilenemedi. Tekrar deneyin.','Durumu kontrol etmek için yenileyin.','Bildirim kuyruğu boş.','Açık olay yok.','Bağlantı sayısı üst sınıra yaklaşıyor.'],
    fr:['En attente','Temps aller-retour entre cet appareil et le serveur.','Connexions ouvertes à la base de données. Un utilisateur peut en ouvrir plusieurs.','Notifications en attente d’envoi.','Incidents ouverts à examiner.','Limite','Activé','Désactivé','Envoi de notifications','Échecs sur 24 h','Voir les détails','Certaines mesures sont indisponibles. Réessayez.','Actualisez pour vérifier l’état.','Aucune notification en attente.','Aucun incident ouvert.','Le nombre de connexions approche de la limite.'],
    ru:['В очереди','Время от запроса с этого устройства до ответа сервера.','Открытые подключения к базе. У одного пользователя их может быть несколько.','Уведомления, ожидающие отправки.','Открытые инциденты, требующие внимания.','Лимит','Включено','Выключено','Отправка уведомлений','Ошибки за 24 часа','Подробнее','Часть данных не обновилась. Повторите попытку.','Обновите данные для проверки.','Очередь уведомлений пуста.','Открытых инцидентов нет.','Число подключений близко к лимиту.']
  };
  const resourceLabels={
    ar:['موارد المشروع','حجم ملفات التخزين','عناصر التخزين','معالجات منطقية','ذاكرة خادم قاعدة البيانات','نظام ملفات الخادم','السعة المتاحة','جميع حاويات التخزين','عناصر بلا حجم مسجّل','آخر قياس للخادم','لم يوفّر المصدر هذه القراءة','القراءة السابقة','قاعدة البيانات الحالية','الاتصالات الحالية / الحد المضبوط'],
    en:['Project resources','Stored object bytes','Storage objects','Logical processors','Database host RAM','Host filesystem','Available','All project buckets','Objects with unknown size','Host measured','Measurement unavailable','Previous reading','Current database','Connected / configured maximum'],
    tr:['Proje kaynakları','Depolanan dosya boyutu','Depolama nesneleri','Mantıksal işlemciler','Veritabanı sunucusu RAM’i','Sunucu dosya sistemi','Kullanılabilir','Tüm proje depolama alanları','Boyutu bilinmeyen nesneler','Sunucu ölçümü','Ölçüm alınamadı','Önceki ölçüm','Geçerli veritabanı','Bağlı / yapılandırılan üst sınır'],
    fr:['Ressources du projet','Volume des objets stockés','Objets stockés','Processeurs logiques','RAM du serveur de base de données','Système de fichiers du serveur','Disponible','Tous les buckets du projet','Objets de taille inconnue','Mesure du serveur','Mesure indisponible','Mesure précédente','Base de données actuelle','Connexions / maximum configuré'],
    ru:['Ресурсы проекта','Размер сохранённых объектов','Объекты в хранилище','Логические процессоры','ОЗУ сервера базы данных','Файловая система сервера','Доступно','Все хранилища проекта','Объекты неизвестного размера','Замер сервера','Измерение недоступно','Предыдущий замер','Текущая база данных','Подключения / заданный предел']
  };
  const make=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!==undefined)node.textContent=text;
    return node;
  };
  const icons={
    server:'<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01M12 7h5M12 18h5"/>',
    database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
    cpu:'<rect x="5" y="5" width="14" height="14" rx="3"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>',
    ram:'<rect x="2" y="6" width="20" height="11" rx="2"/><path d="M6 10h3v3H6zM12 10h3v3h-3zM5 17v3m4-3v3m4-3v3m4-3v3"/>',
    disk:'<path d="m5 5-3 9v5h20v-5l-3-9zM2 14h20m-6 3h.01m3 0h.01"/>',
    objects:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    companies:'<path d="M4 21V4h11v17M15 10h5v11M2 21h20M7 8h1m3 0h1m-5 4h1m3 0h1m-5 4h1m3 0h1"/>',
    accounts:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 7a3 3 0 0 1 0 6m2 2a5 5 0 0 1 3 5"/>',
    devices:'<rect x="3" y="3" width="15" height="12" rx="2"/><path d="M9 15v4m-4 1h7"/><rect x="14" y="9" width="7" height="12" rx="2"/>',
    storage:'<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    refresh:'<path d="M20 6v5h-5M4 18v-5h5"/><path d="M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1"/>',
    bell:'<path d="M5.5 10a6.5 6.5 0 0 1 13 0c0 3.5 1.5 4.5 2 6.5h-17c.5-2 2-3 2-6.5ZM10 20a3 3 0 0 0 4 0M12 2v1"/>',
    pulse:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',
    ready:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    attention:'<path d="m12 3 10 18H2Z"/><path d="M12 9v5m0 3h.01"/>',
    time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    offline:'<path d="m3 3 18 18M3 9a14 14 0 0 1 3-2m4-1a15 15 0 0 1 11 3M6 13a10 10 0 0 1 5-2m5 1 2 1m-9 4a5 5 0 0 1 6 0m-3 3h.01"/>',
    unknown:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1.5 1-1.5 1.5-1.5 3m0 3h.01"/>'
  };
  function icon(name){
    const node=document.createElementNS('http://www.w3.org/2000/svg','svg');
    node.setAttribute('class','platform-agent-icon');node.setAttribute('viewBox','0 0 24 24');
    node.setAttribute('aria-hidden','true');node.setAttribute('focusable','false');
    node.dataset.glyph=name;node.innerHTML=icons[name];return node;
  }
  function titled(tag,cls,label,glyph){
    const node=make(tag,cls,label);node.prepend(icon(glyph));return node;
  }
  const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const quantity=value=>Number.isFinite(value)&&value>=0;
  const parseTime=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))?new Date(value):null;
  const companyRows=value=>Array.isArray(value)?value.filter(row=>uuid.test(row?.id)&&typeof row.name==='string'&&row.name.trim()):[];

  function makeFace(){
    const face=make('div','platform-server-robot-face');
    face.setAttribute('aria-hidden','true');
    // The original Mark Robot's eyes, glints, eyebrows, and mouth.
    const eyes=[174,426].map(x=>`<g transform="translate(${x} 147.84)">
      <path class="platform-robot-brow" d="M -29 -70 Q 0 -80 29 -70"/>
      <g class="platform-robot-blink">
        <ellipse rx="34" ry="50"/>
        <ellipse class="platform-robot-glint" cx="-10" cy="-18" rx="10" ry="13"/>
        <circle class="platform-robot-glint" cx="13" cy="19" r="4"/>
      </g>
    </g>`).join('');
    face.innerHTML=`<svg viewBox="86 60 428 234" focusable="false">${eyes}
      <path class="platform-robot-nose" d="M 300 198 Q 293 205 300 210 Q 307 205 300 198"/>
      <path class="platform-robot-mouth" d="M 276 248 C 289 260 310 262 325 248"/>
    </svg>`;
    return face;
  }
  const maxAge=15*60*1000;
  function current(date,now=Date.now()){
    return !!date&&date.getTime()<=now+60000&&date.getTime()>now-maxAge;
  }
  function needsReview(data){
    const db=data?.database;
    return data?.healthy===false||data?.activeIncidents>0||data?.scheduler?.configured===false||
      data?.scheduler?.staleWorkspaces>0||data?.push?.configured===false||data?.push?.overdue>0||
      (Array.isArray(data?.incidents)&&data.incidents.some(i=>i?.active===true))||
      (quantity(db?.clientConnections)&&quantity(db?.maxConnections)&&db.maxConnections>0&&db.clientConnections/db.maxConnections>=.85);
  }
  async function readHealth(endpoint){
    if(typeof endpoint!=='string'||!endpoint)return {state:'unverified'};
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);
    try{
      const url=new URL(endpoint,location.href);
      url.pathname=url.pathname.replace(/\/$/,'')+'/health';url.search='';url.hash='';
      const started=performance.now();
      const response=await fetch(url,{method:'GET',cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
      const data=await response.json().catch(()=>null);
      if(data?.service!=='mark-robot')return {state:'unverified'};
      if(data?.checkedAt!=null&&!parseTime(data.checkedAt))return {state:'unverified'};
      if(response.ok&&data.ok===true)return {state:'ready',at:parseTime(data.checkedAt),latency:performance.now()-started};
      return {state:response.status>=500&&data.ok===false?'unavailable':'unverified'};
    }catch{
      return {state:'unreachable'};
    }finally{
      clearTimeout(timeout);
    }
  }
  // One entry per completed check, limited to this mounted founder view.
  // Never retain a workspace, request body, server error or user identifier.
  const journalCopy={
    ar:['سجل الفحوص','آخر 12 فحصًا في هذه الجلسة، الأحدث أولًا.','تحتاج متابعة','كل الفحوص','لا توجد فحوص مطابقة.','بيانات غير مكتملة','عادت القراءات','وقت الفحص','آخر فحص مكتمل','التحديث متوقف','انتهت صلاحية القراءة. حدّث حالة الخادم.'],
    en:['Check history','Last 12 checks in this session, newest first.','Needs review','All checks','No matching checks.','Incomplete readings','Readings restored','Check time','Last complete check','Refresh paused','Readings have expired. Refresh server status.'],
    tr:['Kontrol geçmişi','Bu oturumun son 12 kontrolü, en yenisi önce.','İncelenecek','Tüm kontroller','Eşleşen kontrol yok.','Eksik ölçümler','Ölçümler geri geldi','Kontrol saati','Son tam kontrol','Yenileme duraklatıldı','Ölçümler eskidi. Sunucu durumunu yenileyin.'],
    fr:['Historique des contrôles','Les 12 derniers contrôles de la session, du plus récent au plus ancien.','À vérifier','Tous les contrôles','Aucun contrôle correspondant.','Mesures incomplètes','Mesures rétablies','Heure du contrôle','Dernier contrôle complet','Actualisation suspendue','Les mesures ont expiré. Actualisez le serveur.'],
    ru:['История проверок','Последние 12 проверок сеанса, начиная с новой.','Для проверки','Все проверки','Нет подходящих проверок.','Неполные данные','Данные восстановлены','Время проверки','Последняя полная проверка','Обновление на паузе','Данные устарели. Обновите состояние сервера.']
  };
  function checkJournal({language,t,format,clockFormat,timeFormat}){
    const w=journalCopy[language]||journalCopy.en;
    const box=make('details','mc-checks'),title=titled('summary','',w[0],'pulse');
    const trace=make('span','mc-check-trace'),total=make('span','mc-check-total');
    trace.setAttribute('aria-hidden','true');
    title.append(trace,total);
    const body=make('div','mc-check-body'),hint=make('p','',w[1]),last=make('p','mc-check-last');
    const nav=make('div','mc-check-filter'),all=make('button','',w[3]),issues=make('button');
    nav.setAttribute('role','group');nav.setAttribute('aria-label',w[0]);
    all.type=issues.type='button';
    const list=make('ol','mc-check-list'),empty=make('p','',w[4]);
    list.tabIndex=0;list.setAttribute('aria-label',w[0]);nav.append(all,issues);
    body.append(hint,last,nav,list,empty);box.append(title,body);box.hidden=true;
    const entries=[];
    let reviewOnly=false;
    function filter(value){
      reviewOnly=value;
      issues.setAttribute('aria-pressed',String(value));all.setAttribute('aria-pressed',String(!value));
      for(const entry of entries)entry.row.hidden=value&&!entry.review;
      empty.hidden=entries.some(entry=>!entry.row.hidden);
    }
    all.onclick=()=>filter(false);issues.onclick=()=>filter(true);
    function record(state,now,complete,values){
      const date=new Date(now),review=state!=='ready'||!complete;
      const kind=review?(state==='attention'?'attention':'gap'):'ok';
      const restored=complete&&entries[0]?.complete===false;
      const row=make('li'),label=make('strong'),when=make('time','',clockFormat.format(date));
      row.dataset.result=kind;
      const caption=state==='ready'&&!complete?w[5]:t[state];
      label.textContent=restored?w[6]+' · '+caption:caption;
      when.dateTime=date.toISOString();when.title=w[7]+' · '+timeFormat.format(date);
      when.setAttribute('aria-label',when.title);
      const facts=make('span','mc-check-snapshot');
      for(const [name,value] of values){
        const pair=make('span','',name+' ');
        pair.append(make('bdi','',value));facts.append(pair);
      }
      row.append(icon(({ok:'ready',attention:'attention',gap:'unknown'})[kind]),when,label,facts);
      const point=make('i');point.dataset.result=kind;
      list.prepend(row);trace.prepend(point);
      entries.unshift({complete,review,date,row,point});
      if(entries.length>12){
        const old=entries.pop();old.row.remove();old.point.remove();
      }
      const count=format(entries.filter(entry=>entry.review).length);
      issues.textContent=w[2]+' · '+count;
      total.textContent=format(entries.length);
      total.setAttribute('aria-label',w[3]+' · '+total.textContent+' · '+issues.textContent);
      const recent=entries.find(entry=>entry.complete);
      last.hidden=!recent;
      last.textContent=recent?w[8]+' · '+timeFormat.format(recent.date):'';
      if(!box.open)list.scrollTop=0;
      filter(reviewOnly);box.hidden=false;
    }
    return {box,record};
  }
  // Derived from the last two authorized reports on this screen only. No background request or storage.
  function projectInsights({report,language,t,endpoint,format,clockFormat}){
    const strings={
      ar:['قراءة مارك','أين الضغط؟','هل تأخّر الإرسال؟','ما الذي تغيّر؟','فتح مشروع Supabase','المستخدم من الذاكرة','المستخدم من القرص','المتاح من الاتصالات','راجع الاتصالات الطويلة قبل زيادة السعة.','راجع مساحة القرص والنسخ الاحتياطية قبل أي تنظيف.','قارن الذاكرة بالفحص التالي قبل اتخاذ قرار.','لا يظهر ضغط مرتفع على الاتصالات.','انتظر فحصًا آخر للمقارنة.','منذ','لا توجد إشعارات متأخرة في هذه القراءة.','الإرسال خلال ٢٤ ساعة · محاولات فاشلة','القياس غير مكتمل. حدّث حالة الخادم.','الجهاز غير متصل. أعد الفحص بعد الاتصال.','قياسات المضيف غير مكتملة.','بين آخر فحصين','افتح تشخيص السيرفر لمراجعة الأعطال.'],
      en:['Mark insights','Where is the load?','Any delays?','What changed?','Open Supabase project','Memory used','Disk used','Remaining connections','Check long-lived connections before scaling.','Review disk space and backups before cleanup.','Compare memory with the next reading before acting.','Connection load is below the warning level.','Wait for another reading to compare.','Since','No overdue notifications in this reading.','Failed sends in 24 hours','Reading incomplete. Refresh server status.','Offline. Check again when connected.','Host measurements incomplete.','Last two checks','Open server diagnostics to review failures.'],
      tr:['Mark özeti','Yük nerede?','Gecikme var mı?','Ne değişti?','Supabase projesini aç','Bellek kullanımı','Disk kullanımı','Kalan bağlantılar','Yükseltmeden önce uzun bağlantıları inceleyin.','Temizlikten önce alanı ve yedekleri inceleyin.','Belleği sonraki ölçümle karşılaştırın.','Bağlantılar uyarı düzeyinin altında.','Karşılaştırma için yeni ölçümü bekleyin.','Başlangıç','Bu ölçümde geciken bildirim yok.','24 saatte başarısız gönderimler','Ölçüm eksik. Durumu yenileyin.','Çevrimdışı. Bağlanınca tekrar deneyin.','Sunucu ölçümleri eksik.','Son iki kontrol','Hatalar için sunucu tanılamasını açın.'],
      fr:['Analyse de Mark','Quelle charge ?','Des retards ?','Quels écarts ?','Ouvrir le projet Supabase','Mémoire utilisée','Disque utilisé','Connexions restantes','Vérifiez les connexions longues avant de changer de capacité.','Vérifiez le disque et les sauvegardes avant tout nettoyage.','Comparez la mémoire à la prochaine mesure.','Les connexions sont sous le seuil d’alerte.','Attendez la prochaine mesure pour comparer.','Depuis','Aucune notification en retard selon cette mesure.','Envois échoués sur 24 h','Mesure incomplète. Actualisez l’état du serveur.','Hors ligne. Réessayez après la reconnexion.','Mesures de l’hôte incomplètes.','Deux derniers contrôles','Ouvrez le diagnostic pour consulter les échecs.'],
      ru:['Анализ Марка','Где нагрузка?','Есть задержки?','Что изменилось?','Открыть проект Supabase','Занято памяти','Занято на диске','Осталось подключений','Проверьте длительные подключения перед расширением.','Проверьте место и резервные копии перед очисткой.','Сравните память со следующим замером.','Подключения ниже порога предупреждения.','Дождитесь следующего замера для сравнения.','С','В этом отчёте нет просроченных уведомлений.','Неудачные отправки за 24 ч','Неполные данные. Обновите статус.','Нет сети. Повторите после подключения.','Неполные данные узла.','Две последние проверки','Откройте диагностику для проверки ошибок.']
    };
    const words=strings[language]||strings.en;
    const count=v=>Number.isSafeInteger(v)&&v>=0;
    const percent=new Intl.NumberFormat(language,{style:'percent',maximumFractionDigits:1});
    const signed=new Intl.NumberFormat(language,{signDisplay:'exceptZero'});
    const box=make('details','mc-insight'),summary=make('summary'),headline=make('strong');
    const body=make('div','mc-insight-body'),stamp=make('time'),questions=make('div','mc-insight-questions');
    const answer=make('div','mc-insight-answer'),project=make('a','mc-insight-project',words[4]+' ↗');
    const configured=endpoint==='https://sldthbnigivpsqixccah.supabase.co/functions/v1/wow-cloud';
    project.href='https://supabase.com/dashboard/project/sldthbnigivpsqixccah';
    project.rel='noopener noreferrer';project.target='_blank';project.referrerPolicy='no-referrer';
    project.hidden=true;
    summary.append(titled('span','',words[0]+' · Supabase','pulse'),headline);
    questions.setAttribute('role','group');questions.setAttribute('aria-label',words[0]);
    answer.setAttribute('aria-live','polite');answer.setAttribute('aria-atomic','true');
    body.append(stamp,questions,answer);if(configured)body.append(project);box.append(summary,body);
    let active=0,sample=null,previous=null,ageTimer;
    const buttons=[1,2,3].map((key,i)=>{
      const b=make('button','',words[key]);b.type='button';
      b.onclick=()=>{active=i;draw();};
      questions.append(b);return b;
    });
    const headroom=(used,total)=>count(used)&&count(total)&&total>0&&used<=total?used/total:null;
    function draw(){
      const now=Date.now(),valid=sample&&navigator.onLine!==false&&current(sample.at,now);
      const state=report.dataset.state;
      project.hidden=!valid;questions.hidden=!valid;stamp.hidden=!valid;
      answer.replaceChildren();delete box.dataset.level;
      if(!valid){
        headline.textContent=navigator.onLine===false?words[17]:state==='checking'||state==='idle'?t.checking:
          state==='staleState'||sample?t.outdated:words[16];
        stamp.textContent='';stamp.removeAttribute('datetime');return;
      }
      const {connections,limit,queue,overdue,failures,pushOff,schedulerOff,stale,review,security,at}=sample;
      const host=current(sample.hostAt,now)?sample.host:null;
      const used=v=>count(v?.available)&&count(v.total)?headroom(v.total-v.available,v.total):null;
      const memory=used(host?.memory),disk=used(host?.disk),load=headroom(connections,limit);
      const pressure=load>=.85?t.connections+' '+percent.format(load)+' · '+words[8]:
        disk>=.9?words[6]+' '+percent.format(disk)+' · '+words[9]:
        memory>=.9?words[5]+' '+percent.format(memory)+' · '+words[10]:'';
      const delivery=pushOff?t.pushOff:count(overdue)&&overdue>0?t.overdue+' · '+format(overdue)+' — '+t.backlog:
        schedulerOff?t.schedulerOff:count(stale)&&stale>0?t.staleJobs:'';
      const problem=security?t.rls:delivery||pressure||(review?words[20]:'');
      const incomplete=report.hasAttribute('data-incomplete')||load===null||!count(overdue);
      headline.textContent=problem||(incomplete?words[16]:words[11]);
      if(problem)box.dataset.level='review';
      stamp.dateTime=at.toISOString();stamp.textContent=t.updated+' · '+clockFormat.format(at);
      buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(active===i)));
      const row=(name,value)=>{
        const line=make('div');line.append(make('span','',name),make('bdi','',value));answer.append(line);
      };
      const info=message=>answer.append(make('p','',message));
      if(active===0){
        row(t.connections,load===null?t.unknown:percent.format(load));
        if(load!==null)row(words[7],format(limit-connections));
        if(memory!==null)row(words[5],percent.format(memory));
        if(disk!==null)row(words[6],percent.format(disk));
        if(memory===null||disk===null)info(words[18]);
        if(pressure&&problem!==pressure)info(pressure);
      }else if(active===1){
        row(t.pending,format(queue));row(t.overdue,format(overdue));row(words[15],format(failures));
        info(delivery||(overdue===0?words[14]:words[16]));
      }else if(!previous||!current(previous.at,now)||previous.at>=at){
        info(words[12]);
      }else{
        info(words[19]+' · '+words[13]+' '+clockFormat.format(previous.at));
        for(const [name,key] of [[t.connections,'connections'],[t.pending,'queue'],[t.overdue,'overdue'],[t.incidents,'incidents']]){
          row(name,count(sample[key])&&count(previous[key])?signed.format(sample[key]-previous[key]):t.unknown);
        }
      }
    }
    function update(data){
      clearTimeout(ageTimer);
      if(!data||navigator.onLine===false){previous=sample=null;draw();return;}
      const stamp=parseTime(data.checkedAt);
      if(sample&&stamp>sample.at)previous=sample;
      else if(sample&&stamp<sample.at)previous=null;
      sample={at:stamp,hostAt:parseTime(data.host?.checkedAt),host:data.host,
        connections:data.database?.clientConnections,limit:data.database?.maxConnections,
        incidents:data.activeIncidents,queue:data.push?.pending,overdue:count(data.push?.overdue)?data.push.overdue:null,
        failures:count(data.push?.failed24h)?data.push.failed24h:null,
        pushOff:data.push?.configured===false,schedulerOff:data.scheduler?.configured===false,stale:data.scheduler?.staleWorkspaces,
        review:needsReview(data),security:Array.isArray(data.incidents)&&data.incidents.some(i=>i?.active===true&&i.code==='RLS_DISABLED')};
      if(current(sample.hostAt)&&sample.hostAt<stamp)ageTimer=setTimeout(draw,Math.max(1,sample.hostAt.getTime()+maxAge-Date.now()));
      draw();
    }
    function disconnect(){update(null);}
    box.ontoggle=()=>{if(box.open)draw();};
    window.addEventListener('offline',disconnect);
    draw();
    return {box,update,dispose(){clearTimeout(ageTimer);window.removeEventListener('offline',disconnect);previous=sample=null;}};
  }
  function mount({host,state,request,language='ar',endpoint,createCompany,onRefreshAll}){
    if(!host||typeof request!=='function'||host.querySelector('.platform-server-robot'))return;
    const t=copy[language]||copy.ar;
    const number=new Intl.NumberFormat(language,{maximumFractionDigits:2});
    const timeFormat=new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'medium'});
    const clockFormat=new Intl.DateTimeFormat(language,{timeStyle:'medium'});
    const format=value=>quantity(value)?number.format(value):t.unknown;
    const bytes=value=>{
      if(!quantity(value))return t.unknown;
      const [unit,scale]=[['TB',1e12],['GB',1e9],['MB',1e6],['KB',1e3],['B',1]].find(([,size])=>value>=size)||['B',1];
      return number.format(value/scale)+' '+unit;
    };
    const report=make('section','platform-server-robot');
    const header=make('header','platform-server-robot-head'),status=make('p','platform-server-robot-status');
    const title=make('div','platform-server-robot-heading'),face=makeFace();
    const checked=make('time','platform-server-robot-time');
    const refresh=titled('button','platform-server-robot-refresh',t.refresh,'refresh');
    refresh.type='button';status.setAttribute('role','status');status.setAttribute('aria-atomic','true');
    title.append(make('h4','',t.center),status,checked);header.append(face,title,refresh);report.append(header);
    const sections=make('div','platform-server-robot-sections');
    const server=make('section','platform-server-robot-panel'),serverData=make('div');
    const serverHeading=titled('h5','',t.serverAgent,'server');
    const diagnostics=make('details','platform-server-diagnostics');
    const diagnosticText=make('textarea','platform-server-diagnostic-text');
    const copyDiagnostic=make('button','platform-server-robot-refresh',t.copyDiagnostic);
    const diagnosticStatus=make('p','platform-server-robot-note');
    diagnosticText.readOnly=true;
    diagnosticText.rows=5;
    diagnosticText.setAttribute('aria-label',t.diagnostic);
    copyDiagnostic.type='button';
    diagnosticStatus.setAttribute('role','status');
    diagnostics.hidden=true;
    diagnostics.append(make('summary','',t.diagnostic),diagnosticText,copyDiagnostic,diagnosticStatus);
    copyDiagnostic.onclick=async()=>{
      const content=diagnosticText.value;
      diagnosticStatus.textContent='';
      try{
        await navigator.clipboard.writeText(content);
        if(diagnosticText.value===content)diagnosticStatus.textContent=t.copiedDiagnostic;
      }catch{
        if(!diagnosticText.isConnected||diagnosticText.value!==content)return;
        diagnosticText.focus();
        diagnosticText.select();
        diagnosticStatus.textContent=t.manualDiagnostic;
      }
    };
    server.append(serverHeading,serverData,diagnostics);sections.append(server);
    const company=make('section','platform-server-robot-panel');
    const control=make('label','platform-server-robot-select',t.select),select=make('select');
    control.append(select);
    const pages=make('div','platform-server-robot-pages'),previous=make('button','',t.previous),next=make('button','',t.next);
    previous.type=next.type='button';pages.append(previous,next);
    const companyStatus=make('p','platform-server-robot-note'),timestamp=make('time','platform-server-robot-time');
    companyStatus.setAttribute('role','status');
    const companyData=make('div'),details=make('a','platform-server-robot-link',t.details);details.hidden=true;
    const runCompany=titled('button','platform-server-robot-refresh',t.runCompany,'refresh');
    runCompany.type='button';runCompany.disabled=true;
    const companyHeading=titled('h5','',t.agents,'companies');
    const companyHeader=make('div','platform-agent-company-head');
    companyHeader.append(companyHeading);
    if(createCompany)header.append(createCompany);
    company.append(companyHeader,control,pages,runCompany,companyStatus,timestamp,companyData,details);
    const jumps=make('div','platform-server-robot-jumps');
    const readings=make('details','platform-server-readings');
    const readingsLabel={ar:'الموارد وتشخيص السيرفر',en:'Resources and diagnostics',tr:'Kaynaklar ve tanılama',fr:'Ressources et diagnostic',ru:'Ресурсы и диагностика'};
    readings.append(make('summary','',readingsLabel[language]||readingsLabel.en));
    jumps.setAttribute('role','group');jumps.setAttribute('aria-label',t.center);
    for(const [label,glyph,heading] of [[t.serverAgent,'server',serverHeading],[t.agents,'companies',companyHeading]]){
      heading.tabIndex=-1;
      const button=titled('button','platform-server-robot-jump',label,glyph);
      button.type='button';
      button.addEventListener('click',()=>{
        readings.open=true;
        const reduceMotion=document.documentElement.dataset.wfMotion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
        heading.focus({preventScroll:true});
        heading.scrollIntoView({block:'start',behavior:reduceMotion?'instant':'smooth'});
      });
      jumps.append(button);
    }
    const alertWords={
      ar:['التحكم بالتنبيهات','تحذير التخزين عند (%)'],
      en:['Alert controls','Storage warning threshold (%)'],
      tr:['Uyarı ayarları','Depolama uyarı eşiği (%)'],
      fr:['Réglages des alertes','Seuil d’alerte de stockage (%)'],
      ru:['Настройка уведомлений','Порог заполнения хранилища (%)']
    }[language]||['Alert controls','Storage warning threshold (%)'];
    const alertKey='wow.admin.server-alerts';
    const alertOptions={scheduler:true,push:true,storage:true,connections:true,threshold:80,provider:true,billing:true};
    try{
      const saved=JSON.parse(localStorage.getItem(alertKey)||'null');
      for(const key of ['scheduler','push','storage','connections','provider','billing']){
        if(typeof saved?.[key]==='boolean')alertOptions[key]=saved[key];
      }
      if(Number.isInteger(saved?.threshold)&&saved.threshold>=50&&saved.threshold<=99)alertOptions.threshold=saved.threshold;
    }catch{}
    const settings=make('details','platform-server-alert-settings');
    settings.append(make('summary','',alertWords[0]));
    const choices=make('div','platform-server-alert-choices');
    function setAlertOption(key,value){
      alertOptions[key]=value;
      try{localStorage.setItem(alertKey,JSON.stringify(alertOptions));}catch{}
      for(const notice of report.querySelectorAll('[data-alert-source]'))updateAlert(notice);
      host.closest('#platform-page-home')?.dispatchEvent(new Event('wow-admin-notices-changed'));
    }
    function updateAlert(notice){
      const source=notice.dataset.alertSource;
      notice.hidden=!alertOptions[source]||
        (source==='storage'&&Number(notice.dataset.usage)<alertOptions.threshold);
    }
    const [resourceAlerts,billingAlerts]=({ar:['حصص مزوّدي الخدمة','موعد فوترة الاستضافة'],en:['Provider allowances','Hosting billing date'],tr:['Sağlayıcı kotaları','Barındırma fatura tarihi'],fr:['Quotas des fournisseurs','Échéance de l’hébergement'],ru:['Квоты провайдеров','Дата оплаты хостинга']})[language]||['Provider allowances','Hosting billing date'];
    for(const [key,text] of [['scheduler',t.scheduler],['push',t.pending],['storage',t.storageAgent],['connections',t.connections],['provider',resourceAlerts],['billing',billingAlerts]]){
      const label=make('label',''),input=make('input');
      input.type='checkbox';input.checked=alertOptions[key];
      input.onchange=()=>setAlertOption(key,input.checked);
      label.append(input,document.createTextNode(text));choices.append(label);
    }
    const thresholdLabel=make('label','',alertWords[1]),threshold=make('input');
    threshold.type='number';threshold.min=50;threshold.max=99;threshold.step=1;
    threshold.value=alertOptions.threshold;
    threshold.onchange=()=>{
      if(threshold.value&&threshold.validity.valid)setAlertOption('threshold',threshold.valueAsNumber);
      else threshold.value=alertOptions.threshold;
    };
    thresholdLabel.append(threshold);choices.append(thresholdLabel);
    settings.append(choices);
    readings.append(jumps,settings);
    let currentCheck=null,feedbackFromCheck=false;
    const stopBriefing=window.WFPlatformRobotBriefing?.mount({
      host:header,language,
      // A click can arrive just before the first intersection callback.
      waitForCheck:()=>currentCheck||(report.dataset.state==='idle'&&navigator.onLine!==false?checkServer():null),
      read:()=>({
        state:report.dataset.state,
        details:Array.from(serverData.querySelectorAll('.platform-server-robot-notice, .platform-server-robot-guide li:not([hidden]), .platform-agent-attention:not([hidden])'),node=>node.textContent),
        readings:[t.incidents,t.overdue,t.pending,t.stale,t.today,t.latency].flatMap(label=>{
          const reading=currentDiagnostic?.rows.find(([name,value])=>name===label&&value!==t.unknown);
          return reading?[label+': '+reading[1]+'.']:[];
        })
      })
    });
    sections.append(company);
    const directory=make('a','platform-server-robot-directory');
    directory.href='#companies';
    directory.append(titled('span','',t.directory,'companies'));
    if(quantity(state?.total))directory.append(make('strong','',format(state.total)));
    const resources=make('section','platform-project-resources'),resourceHead=make('header'),resourceTime=make('time'),tiles=make('dl','platform-project-resource-grid');
    const [resourceTitle,objectBytes,objectCount,cpuLabel,memoryLabel,diskLabel,availableLabel,bucketsLabel,missingLabel,hostStamp,unavailableLabel,previousLabel,dbScope,connectionScope]=resourceLabels[language]||resourceLabels.ar;
    resourceHead.append(titled('h5','',resourceTitle,'server'),resourceTime);resources.append(resourceHead,tiles);
    readings.append(resources,directory,sections);report.append(readings);host.append(report);
    function renderResources(data,fresh){
      setTime(resourceTime,fresh?t.last:previousLabel,parseTime(data?.checkedAt));tiles.replaceChildren();
      const {database,storage,host}=data||{},hostDate=parseTime(host?.checkedAt);
      const observedHost=current(hostDate)?host:null;
      const cpu=observedHost?.logicalCpus,memory=observedHost?.memory,disk=observedHost?.disk;
      const sampled=observedHost?hostStamp+' · '+timeFormat.format(hostDate):unavailableLabel;
      const availability=part=>quantity(part?.available)?availableLabel+' · '+bytes(part.available):sampled;
      const missing=quantity(storage?.unknownSizes)&&storage.unknownSizes>0;
      const connectionRatio=quantity(database?.clientConnections)&&quantity(database?.maxConnections)&&database.maxConnections>0?database.clientConnections/database.maxConnections:null;
      const totalConnections=quantity(database?.maxConnections)?' / '+format(database.maxConnections):'';
      function tile(key,glyph,label,value,hint,ratio){
        const cell=make('div','platform-project-resource'),term=titled('dt','',label,glyph),reading=make('dd','',value);
        cell.dataset.resource=key;
        if(Number.isFinite(ratio)){
          const ring=make('span','platform-reading-ring',new Intl.NumberFormat(language,{style:'percent'}).format(ratio));
          ring.style.setProperty('--reading-fill',Math.min(100,ratio*100)+'%');reading.prepend(ring);
        }
        cell.append(term,reading,make('dd','platform-resource-detail',hint));tiles.append(cell);
      }
      tile('database','database',t.database,bytes(database?.bytes),dbScope);
      const stored=missing?(storage.knownBytes>0?'≥ '+bytes(storage.knownBytes):t.unknown):bytes(storage?.bytes);
      tile('storage','storage',objectBytes,stored,missing?missingLabel+' · '+format(storage.unknownSizes):bucketsLabel);
      tile('objects','objects',objectCount,format(storage?.objectCount),bucketsLabel);
      tile('connections','server',t.connections,quantity(database?.clientConnections)?format(database.clientConnections)+totalConnections:t.unknown,connectionScope,connectionRatio);
      tile('cpu','cpu',cpuLabel,format(cpu),sampled);
      tile('memory','ram',memoryLabel,bytes(memory?.total),availability(memory));
      const mount=disk&&['/','/data'].includes(disk.mount)?' ('+disk.mount+')':'';
      tile('filesystem','disk',diskLabel+mount,bytes(disk?.total),availability(disk));
    }
    renderResources(null,false);

    function setTime(node,label,date){
      node.textContent=date?label+' · '+timeFormat.format(date):'';
      if(date)node.dateTime=date.toISOString();else node.removeAttribute('datetime');
      if(node===checked&&date){
        node.title=node.textContent;node.setAttribute('aria-label',node.title);
        if(date.toDateString()===new Date().toDateString())node.textContent=label+' · '+clockFormat.format(date);
      }
    }
    const pose={ready:'M 267 244 C 286 269 314 270 333 244',attention:'M 279 251 C 292 249 308 249 321 254',
      unavailable:'M 278 254 C 291 246 308 246 322 254',unreachable:'M 278 254 C 291 246 308 246 322 254'};
    const mouth=face.querySelector('.platform-robot-mouth');
    function setState(state){
      report.dataset.state=state;
      const glyph=({ready:'ready',attention:'attention',unavailable:'attention',unreachable:'offline',unverified:'unknown',partial:'unknown',staleState:'time',checking:'refresh',idle:'time'})[state];
      status.replaceChildren(icon(glyph),document.createTextNode(t[state]));
      mouth.setAttribute('d',pose[state]||'M 280 251 C 292 256 308 256 320 250');
    }
    function metrics(rows){
      const list=make('dl','platform-server-robot-metrics');
      for(const [label,value,glyph,ratio] of rows){
        const tile=make('div'),term=glyph?titled('dt','',label,glyph):make('dt','',label);
        const reading=make('dd','',value);
        if(Number.isFinite(ratio)){
          tile.className='platform-reading-capacity';
          const ring=make('span','platform-reading-ring',new Intl.NumberFormat(language,{style:'percent'}).format(ratio));
          ring.style.setProperty('--reading-fill',Math.min(100,ratio*100)+'%');
          reading.prepend(ring);
        }
        tile.append(term,reading);list.append(tile);
      }
      return list;
    }
    let previousReport=null,currentDiagnostic=null;
    function showDiagnostic(data,rows,reasons,entries,fresh){
      currentDiagnostic={data,rows,reasons,entries};
      const measured=parseTime(data?.checkedAt);
      diagnosticStatus.textContent='';
      diagnostics.hidden=false;
      diagnosticText.value=[
        t.title+' · '+t.server,
        status.textContent,
        ...(!fresh&&measured?[t.earlierDiagnostic]:[]),
        ...(measured?[t.last+' · '+measured.toISOString()]:[]),
        ...rows.filter(([,value])=>value!==t.unknown).map(([label,value])=>label+' · '+value),
        ...reasons.map(reason=>'• '+reason),
        ...entries.map(({code,at})=>{
          const when=parseTime(at);
          return when?code+' · '+when.toISOString():code;
        })
      ].join('\n');
    }
    function showOperations(data,latency){
      serverData.replaceChildren();
      const fresh=typeof data?.healthy==='boolean' && Boolean(parseTime(data.checkedAt));
      renderResources(fresh?data:previousReport,fresh);
      if(fresh)previousReport=data;
      else{
        serverData.append(make('p','platform-server-robot-notice',previousReport?t.older:t.monitoring));
        if(!previousReport){
          const rows=latency?[[t.latency,latency,'time']]:[];
          if(rows.length)serverData.append(metrics(rows));
          showDiagnostic(null,rows,[],[],false);
          return;
        }
        data=previousReport;
      }
      const {database,scheduler,push}=data;
      const connections=format(database?.clientConnections);
      const lastRun=parseTime(scheduler?.lastRunAt);
      const stamp=make('time','platform-server-robot-time');
      setTime(stamp,t.last,parseTime(data.checkedAt));
      const rows=[
        [t.database,bytes(database?.bytes),'storage'],
        [t.connections,quantity(database?.clientConnections)&&quantity(database?.maxConnections)?connections+' / '+format(database.maxConnections):connections,'server',
          quantity(database?.clientConnections)&&quantity(database?.maxConnections)&&database.maxConnections>0?database.clientConnections/database.maxConnections:null],
        [t.scheduler,lastRun?timeFormat.format(lastRun):t.unknown,'time'],
        [t.pending,format(push?.pending),'time'],
        [t.incidents,format(data.activeIncidents),'attention']
      ];
      if(latency)rows.push([t.latency,latency,'time']);
      if(push?.overdue>0)rows.push([t.overdue,format(push.overdue)]);
      if(scheduler?.staleWorkspaces>0)rows.push([t.stale,format(scheduler.staleWorkspaces)]);
      if(quantity(scheduler?.failedRuns24h))rows.push([t.today,format(scheduler.failedRuns24h)]);
      serverData.append(stamp);
      if(quantity(database?.clientConnections)&&quantity(database?.maxConnections)&&database.maxConnections>0&&database.clientConnections/database.maxConnections>=.85){
        const notice=make('p','platform-agent-attention',t.connections+' · '+connections+' / '+format(database.maxConnections));
        if(database.clientConnections<database.maxConnections){
          notice.dataset.alertSource='connections';updateAlert(notice);
        }
        serverData.append(notice);
      }
      const reasons=[];
      if(scheduler?.configured===false)reasons.push(t.schedulerOff);
      if(push?.configured===false)reasons.push(t.pushOff);
      if(push?.overdue>0)reasons.push(t.backlog);
      if(scheduler?.staleWorkspaces>0)reasons.push(t.staleJobs);
      const codeLabels={PUSH_BACKLOG:t.backlog,PUSH_FAILURES:t.failedPush,PUSH_NOT_CONFIGURED:t.pushOff,PUSH_SCHEDULE:t.pushSchedule,RLS_DISABLED:t.rls};
      for(const item of Array.isArray(data.incidents)?data.incidents:[]){
        if(item.active && Object.hasOwn(codeLabels,item.code) && !reasons.includes(codeLabels[item.code]))reasons.push(codeLabels[item.code]);
      }
      if(reasons.length || needsReview(data)){
        const guide=make('div','platform-server-robot-guide'),list=make('ul');
        for(const reason of reasons){
          const notice=make('li','',reason);
          if([t.schedulerOff,t.staleJobs].includes(reason))notice.dataset.alertSource='scheduler';
          if([t.pushOff,t.backlog,t.failedPush,t.pushSchedule].includes(reason))notice.dataset.alertSource='push';
          if(notice.dataset.alertSource)updateAlert(notice);
          list.append(notice);
        }
        guide.append(make('strong','',t.review));
        if(reasons.length)guide.append(list);else guide.append(make('p','',t.other));
        serverData.append(guide);
      }else if(fresh&&report.dataset.state==='ready'&&!report.hasAttribute('data-incomplete'))serverData.append(make('p','platform-server-robot-note',t.normal));
      serverData.append(metrics(rows.filter(([label])=>label!==t.database&&label!==t.connections)));
      const active=Array.isArray(data.incidents)?data.incidents.filter(item=>item.active).map(item=>({code:item.code,at:item.lastSeenAt})):[];
      const failures=Array.isArray(data.recentFailures)?data.recentFailures:[];
      const entries=[...active,...failures].filter(item=>typeof item?.code==='string'&&/^[A-Z0-9_]{2,64}$/i.test(item.code)).slice(0,8);
      showDiagnostic(data,rows,reasons,entries,fresh&&report.dataset.state!=='staleState');
      if(!entries.length)return;
      const issues=make('details','platform-server-robot-issues'),list=make('ul');
      for(const item of entries){
        const line=make('li'),at=parseTime(item.at),time=make('time');
        line.append(make('span','',Object.hasOwn(codeLabels,item.code)?codeLabels[item.code]:t.issue),make('code','',item.code));
        if(at){time.dateTime=at.toISOString();time.textContent=timeFormat.format(at);line.append(time);}
        list.append(line);
      }
      issues.append(make('summary','',t.failures),list);serverData.append(issues);
    }
    let observer,ageTimer,refreshTimer,nextReading=0;
    // The quick readings and the market tape use the same sample. No polling per metric.
    const labels={
      ar:['الاستجابة','الاتصالات','حالات نشطة','تحديث تلقائي','متوقف','يعمل'],
      en:['Response','Connections','Incidents','Auto refresh','Off','On'],
      tr:['Yanıt','Bağlantılar','Olaylar','Otomatik yenile','Kapalı','Açık'],
      fr:['Réponse','Connexions','Incidents','Actualisation auto','Inactive','Active'],
      ru:['Отклик','Соединения','Инциденты','Автообновление','Выкл.','Вкл.']
    }[language]||['Response','Connections','Incidents','Auto refresh','Off','On'];
    let automatic=true;
    const text=signalCopy[language]||signalCopy.en;
    const strip=make('dl','mc-server-values'),signals=new Map();
    const detail=make('div','mc-signal-focus'),message=make('p'),facts=make('div','mc-signal-facts');
    const inspect=titled('button','mc-signal-inspect',text[10],'server');
    const feedback=make('p','mc-signal-feedback');feedback.setAttribute('role','status');
    detail.id='mark-server-signal';detail.hidden=true;inspect.type='button';
    detail.append(message,facts,inspect);
    let selected=null,latest=null;
    function explain(){
      const currentSignal=signals.get(selected);detail.hidden=!currentSignal;
      if(!currentSignal)return;
      const {hint,available}=currentSignal;
      const {database,push,scheduler}=latest||{};
      facts.replaceChildren();
      function add(label,value){
        const chip=make('span','',label+' · ');chip.append(make('bdi','',value));facts.append(chip);
      }
      message.textContent=text[hint];
      if(!available)message.textContent+=' '+text[12];
      if(selected==='connections'&&database){
        if(quantity(database.maxConnections)&&database.maxConnections>0){
          add(text[5],format(database.maxConnections));
          if(available&&database.clientConnections/database.maxConnections>=.85)message.textContent+=' '+text[15];
        }
        if(quantity(database.bytes))add(t.database,bytes(database.bytes));
        if(quantity(latest?.storage?.bytes))add(t.storage,bytes(latest.storage.bytes));
      }else if(selected==='queue'&&push){
        if(push.configured===false)message.textContent=t.pushOff;
        else if(push.overdue>0)message.textContent=t.backlog;
        else if(push.pending===0)message.textContent=text[13];
        if(typeof push.configured==='boolean')add(text[8],text[push.configured?6:7]);
        add(t.overdue,format(push.overdue));add(text[9],format(push.failed24h));
      }else if(selected==='incidents'&&latest){
        if(latest.activeIncidents===0)message.textContent=text[14];
        const lastRun=parseTime(scheduler?.lastRunAt);
        if(lastRun)add(t.scheduler,timeFormat.format(lastRun));
        if(quantity(scheduler?.failedRuns24h))add(t.today,format(scheduler.failedRuns24h));
      }
    }
    function selectSignal(key){
      selected=selected===key?null:key;
      for(const [id,row] of signals)row.button.setAttribute('aria-expanded',String(id===selected));
      explain();
    }
    inspect.onclick=()=>{
      const target=selected==='connections'?resources.querySelector('h5'):serverHeading;
      readings.open=true;target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'center',behavior:'instant'});
    };
    for(const [key,name,glyph,hint] of [['latency',labels[0],'pulse',1],['connections',labels[1],'database',2],['queue',text[0],'bell',3],['incidents',labels[2],'attention',4]]){
      const item=make('div'),label=make('dt'),value=make('dd','','—'),button=titled('button','mc-signal',name,glyph);
      button.type='button';button.setAttribute('aria-controls',detail.id);button.setAttribute('aria-expanded','false');
      button.onclick=()=>selectSignal(key);
      button.onkeydown=event=>{if(event.key==='Escape'&&selected!==null){event.stopPropagation();selectSignal(selected);}};
      label.append(button);item.dataset.signal=key;item.append(label,value);strip.append(item);signals.set(key,{name,button,item,value,hint});
    }
    const journal=checkJournal({language,t,format,clockFormat,timeFormat});
    const journalText=journalCopy[language]||journalCopy.en;
    const paused=make('small','mc-paused',journalText[9]);
    const auto=make('button','mc-server-auto');auto.type='button';
    function reflectAuto(){
      paused.hidden=automatic;
      if(!automatic)clearTimeout(refreshTimer);
      auto.textContent=labels[3]+' · '+labels[automatic?5:4];auto.setAttribute('aria-pressed',String(automatic));
      window.WFAdminEmoji?.mark(auto,automatic?'pause':'play');
    }
    reflectAuto();auto.onclick=()=>{
      automatic=!automatic;reflectAuto();
      if(automatic){nextReading=0;refreshVisible();}
    };
    const insights=window.WFAdminControls?projectInsights({report,language,t,endpoint,format,clockFormat}):null;
    if(insights){
      title.append(paused);header.append(strip,detail,feedback);
      readings.querySelector('summary')?.after(auto);
      report.insertBefore(insights.box,readings);
      report.insertBefore(journal.box,readings);
    }
    const readingListeners=new Set();
    let lastReading;
    const elapsed=new Intl.NumberFormat(language,{style:'unit',unit:'millisecond',maximumFractionDigits:0});
    const count=value=>Number.isSafeInteger(value)&&value>=0;
    function publishReading(reading,data=null){
      latest=data;
      insights?.update(data);
      for(const [key,row] of signals){
        const value=key==='queue'?data?.push?.pending:reading[key];
        row.available=key==='latency'?quantity(value):count(value);
        row.value.textContent=row.available?(key==='latency'?elapsed.format(value):format(value)):'—';
        row.button.setAttribute('aria-label',row.name+' · '+(row.available?row.value.textContent:t.unknown));
        const warn=key==='queue'?(data?.push?.configured===false||data?.push?.overdue>0):
          key==='incidents'?value>0:key==='connections'&&data?.database?.maxConnections>0&&value/data.database.maxConnections>=.85;
        row.item.toggleAttribute('data-alert',!!warn);
      }
      explain();
      lastReading=Object.freeze(reading);
      for(const listener of readingListeners)listener(lastReading);
    }
    let visible=typeof IntersectionObserver!=='function';
    const refreshInterval=60000;

    function checkServer(){
      if(!currentCheck)currentCheck=runServerCheck().finally(()=>{currentCheck=null;refreshVisible();});
      return currentCheck;
    }
    async function runServerCheck(){
      if(refresh.disabled||!report.isConnected)return false;
      // Keep the previous sample's deadline active until its replacement arrives.
      nextReading=Date.now()+refreshInterval;refresh.disabled=true;setState('checking');strip.setAttribute('aria-busy','true');
      try{
        const [health,operations]=await Promise.allSettled([readHealth(endpoint),Promise.resolve().then(()=>request('operationsReport'))]);
        if(!report.isConnected)return false;
        clearTimeout(ageTimer);
        const publicHealth=health.status==='fulfilled'?health.value:{state:'unverified'};
        // Reject malformed counters once, before they can reach a tile, alert or copied report.
        const source=operations.status==='fulfilled'?operations.value:null;
        const counter=value=>count(value)?value:null;
        const data=source&&{
          ...source,activeIncidents:counter(source.activeIncidents),
          database:source.database&&{...source.database,clientConnections:counter(source.database.clientConnections)},
          push:source.push&&{...source.push,pending:counter(source.push.pending)}
        };
        const now=Date.now(),stamp=parseTime(data?.checkedAt);
        const complete=typeof data?.healthy==='boolean'&&!!stamp;
        const fresh=complete&&current(stamp,now);
        const responded=publicHealth.state==='ready';
        const live=responded&&(!publicHealth.at||current(publicHealth.at,now));
        const old=(complete&&!fresh)||(responded&&!live);
        const state=!responded?publicHealth.state:old?'staleState':!fresh?'partial':needsReview(data)?'attention':'ready';
        setState(state);
        setTime(checked,t.checked,live&&publicHealth.at||new Date(now));
        const latency=live&&quantity(publicHealth.latency)?Math.round(publicHealth.latency):null;
        const duration=quantity(latency)?elapsed.format(latency):null;
        const measured=fresh&&!old;
        const completeCheck=measured&&live&&[data.activeIncidents,data.database?.clientConnections,data.push?.pending].every(count);
        if((state==='ready'||state==='attention')&&!completeCheck){
          status.append(' · '+journalText[5]);
        }
        report.toggleAttribute('data-incomplete',!completeCheck);
        showOperations(fresh?data:null,duration);
        if(old)serverData.prepend(make('p','platform-server-robot-notice',t.outdated));
        publishReading({
          latency,incidents:measured?data.activeIncidents:null,
          connections:measured?data.database?.clientConnections??null:null,
          checkedAt:measured?stamp.getTime():null
        },measured?data:null);
        if(window.WFAdminControls)journal.record(state,now,completeCheck,
          Array.from(signals.values(),row=>[row.name,row.available?row.value.textContent:'—']));
        if(measured||live){
          const expire=()=>{
            if(!report.isConnected)return;
            report.setAttribute('data-incomplete','');
            if(!feedback.textContent){feedbackFromCheck=true;feedback.textContent=journalText[10];}
            if(['ready','attention','partial'].includes(report.dataset.state))setState('staleState');
            publishReading({latency:null,incidents:null,connections:null,checkedAt:null});
            showOperations(null,null);
            serverData.prepend(make('p','platform-server-robot-notice',t.outdated));
          };
          const oldest=Math.min(now,measured?stamp.getTime():now,live&&publicHealth.at?publicHealth.at.getTime():now);
          ageTimer=setTimeout(expire,Math.max(1,oldest+maxAge-now));
        }
        if(completeCheck&&feedbackFromCheck){feedbackFromCheck=false;feedback.textContent='';}
        return completeCheck;
      }finally{refresh.disabled=refresh.hasAttribute('aria-busy');strip.removeAttribute('aria-busy');}
    }
    refresh.onclick=async()=>{
      if(refresh.disabled||refresh.hasAttribute('aria-busy'))return;
      feedback.textContent='';
      if(typeof onRefreshAll!=='function')return checkServer();
      refresh.setAttribute('aria-busy','true');
      try{
        const results=await Promise.allSettled([checkServer(),Promise.resolve().then(()=>onRefreshAll())]);
        if(report.isConnected){
          const failed=result=>result.status==='rejected'||result.value===false;
          feedbackFromCheck=failed(results[0])&&!failed(results[1]);
          if(results.some(failed))feedback.textContent=text[11];
        }
      }finally{refresh.disabled=false;refresh.removeAttribute('aria-busy');refreshVisible();}
    };
    setState('idle');

    let rows=companyRows(state?.companies),offset=quantity(state?.offset)?state.offset:0,total=state?.total,pageCount=state?.companies?.length||0;
    let companyTicket=0;
    function pickCompanies(){
      const placeholder=make('option','',rows.length?t.select:t.empty);
      placeholder.value='';select.replaceChildren(placeholder);
      for(const row of rows){const option=make('option','',row.name);option.value=row.id;select.append(option);}
      select.disabled=!rows.length;
      previous.hidden=offset===0;next.hidden=!(quantity(total)&&offset+pageCount<total);
      pages.hidden=previous.hidden&&next.hidden;
    }
    function companyAgents(row,data){
      const scan=make('div','platform-company-agent-scan');
      const limit=(effective,base)=>Object.hasOwn(data,effective)?data[effective]:data.plan?.[base];
      function agent(glyph,title,measure,used,cap,formatValue,extra,link,label){
        const card=make('section','platform-company-agent');
        card.append(titled('h6','',title,glyph));
        const measured=quantity(used)?formatValue(used):t.unknown;
        const evidence=quantity(cap)?measured+' / '+formatValue(cap):measured;
        const reading=make('p','platform-company-agent-reading');
        reading.append(make('span','',measure),make('strong','',evidence));
        card.append(reading);
        if(quantity(used)&&quantity(cap)){
          if(glyph==='storage'){
            const available=make('p','platform-server-robot-note',t.freeStorage+' · '+bytes(Math.max(0,cap-used)));
            card.append(available);
            if(cap>0){
              const meter=make('meter','platform-storage-meter');
              meter.max=cap;meter.value=Math.min(used,cap);meter.setAttribute('aria-label',title);
              card.append(meter);
            }
          }
          const issue=used>=cap&&(cap>0||used>0)?t.full:cap>0&&used/cap>.8?t.nearly:'';
          if(glyph==='storage'&&cap>0&&used<cap){
            const notice=make('p','platform-agent-attention',t.nearly);
            notice.dataset.alertSource='storage';notice.dataset.usage=used/cap*100;
            updateAlert(notice);card.append(notice);
          }else if(issue)card.append(make('p','platform-agent-attention',issue));
        }
        if(extra)card.append(make('p','platform-server-robot-note',extra));
        const open=make('a','platform-server-robot-link',label);open.href=link;card.append(open);scan.append(card);
      }
      const date=parseTime(data.expiresAt);
      let subscription=data.planId===null?t.noPlan:'';
      if(date){
        const remaining=date.getTime()-Date.now();
        const prefix=remaining<=0?t.expired:remaining<=7*86400000?t.soon:t.expires;
        subscription=prefix+' · '+timeFormat.format(date);
      }
      const route='#company/'+row.id;
      agent('accounts',t.accountAgent,t.accounts,data.usedUsers,limit('effectiveUserLimit','userLimit'),format,subscription,route,t.companyLink);
      agent('devices',t.deviceAgent,t.registered,data.usedDevices,limit('effectiveDeviceLimit','deviceLimit'),format,'',route+'/devices',t.deviceLink);
      agent('storage',t.storageAgent,t.used,data.usedBytes,limit('effectiveStorageBytes','storageBytes'),bytes,'',route+'/usage',t.details);
      return scan;
    }
    async function readCompany(){
      const ticket=++companyTicket,row=rows.find(item=>item.id===select.value);
      details.hidden=true;setTime(timestamp,'',null);companyData.replaceChildren();companyStatus.textContent='';
      runCompany.disabled=true;
      if(!row)return;
      details.href='#company/'+row.id+'/usage';companyStatus.textContent=t.companyLoading;
      try{
        const data=await request('limits.get',{workspaceId:row.id});
        if(!report.isConnected||ticket!==companyTicket)return;
        companyStatus.textContent=row.status==='active'?t.active:row.status==='suspended'?t.suspended:'';
        setTime(timestamp,t.source,new Date());
        companyData.append(companyAgents(row,data),metrics([[t.voice,format(data.usedVoiceMinutes)],[t.video,format(data.usedVideoMinutes)]]),make('p','platform-server-robot-note',t.month));
      }catch{
        if(report.isConnected&&ticket===companyTicket)companyStatus.textContent=t.companyError;
      }finally{
        if(report.isConnected&&ticket===companyTicket){runCompany.disabled=false;runCompany.replaceChildren(icon('refresh'),document.createTextNode(t.again));}
      }
    }
    async function loadPage(target){
      previous.disabled=next.disabled=true;
      try{
        const data=await request('company.list',{offset:target});
        if(!report.isConnected)return;
        if(!Array.isArray(data?.companies))throw Error('INVALID_COMPANY_LIST');
        offset=target;rows=companyRows(data.companies);total=data.total;pageCount=data.companies.length;
        pickCompanies();readCompany();
      }catch{
        if(report.isConnected)companyStatus.textContent=t.companyError;
      }finally{previous.disabled=next.disabled=false;}
    }
    runCompany.onclick=readCompany;select.onchange=readCompany;previous.onclick=()=>loadPage(Math.max(0,offset-50));next.onclick=()=>loadPage(offset+pageCount);
    pickCompanies();
    function refreshVisible(){
      clearTimeout(refreshTimer);
      if(!automatic||!visible||document.hidden||navigator.onLine===false||!report.isConnected||report.closest('[hidden],[inert]'))return;
      if(refresh.disabled)return;
      if(Date.now()>=nextReading)void checkServer();
      else refreshTimer=setTimeout(refreshVisible,nextReading-Date.now());
    }
    const panelVisibility=new MutationObserver(refreshVisible);
    document.addEventListener('visibilitychange',refreshVisible);
    function reconnect(){nextReading=0;refreshVisible();}
    window.addEventListener('online',reconnect);
    // The dashboard mounts the robot into a detached hero before placing it in Home.
    // The ticker also consumes this sample when the hero is below the fold.
    queueMicrotask(()=>{
      if(!report.isConnected)return;
      const home=report.closest('#platform-page-home');
      for(const panel of [host,home,home?.parentElement]){
        if(panel)panelVisibility.observe(panel,{attributes:true,attributeFilter:['hidden','inert']});
      }
      if(!visible){
        observer=new IntersectionObserver(entries=>{
          visible=entries.some(entry=>entry.isIntersecting);
          refreshVisible();
        });
        observer.observe(home||report);
      }else refreshVisible();
    });
    return {readNow:checkServer,subscribeReadings(listener){
      readingListeners.add(listener);if(lastReading)listener(lastReading);return ()=>readingListeners.delete(listener);
    },noticePreferences:()=>({provider:alertOptions.provider,billing:alertOptions.billing}),dispose(){
      readingListeners.clear();
      insights?.dispose();
      stopBriefing?.();
      observer?.disconnect();panelVisibility.disconnect();clearTimeout(ageTimer);clearTimeout(refreshTimer);
      document.removeEventListener('visibilitychange',refreshVisible);
      window.removeEventListener('online',reconnect);
      companyTicket++;report.remove();
    }};
  }
  window.WFPlatformServerRobot=Object.freeze({mount});
})();
