(() => {
  'use strict';
  const copy={
    ar:{
      title:'معلومات تشغيل السيرفر',live:'قراءة تشغيل مباشرة',refresh:'تحديث القراءة',loading:'جارٍ فحص الخادم…',unknown:'غير متاح',yes:'مُعدّ',no:'غير مُعدّ',on:'مفعّل',off:'متوقف',up:'تم الوصول',down:'تعذّر الوصول',when:'وقت الفحص',usage:'نقل مكالمات TURN هذا الشهر',left:'المتبقي المؤكد من الحصة المشتركة',cap:'حصة النقل المشتركة',cost:'سعر كل غيغابايت إضافية',health:'استجابة خادم Supabase',relay:'تمرير المكالمات',sms:'رسائل الطلبات SMS',email:'كشف الحساب بالبريد',wa:'كشف الحساب عبر واتساب',companies:'فتح إدارة الشركات',calls:'فتح إدارة المكالمات',report:'تقرير تكلفة التشغيل وباقات البيع',open:'قراءة التقرير',download:'تنزيل التقرير',retry:'تعذّر جلب بعض القراءات. أعد الفحص.',notes:[
        ['Supabase وإدارة التطبيق','تتحقق الخدمة من جلسة المستخدم وصلاحيات الشركة. تحفظ قاعدة البيانات الطلبات والسجلات، ويحفظ التخزين الصور والملفات. يتبادل الهاتفان إشارات بدء المكالمة عبر Realtime.'],
        ['اتصال الصوت والفيديو','يحاول WebRTC وصل الجهازين مباشرة. عند تعذّر ذلك يستخدم TURN لنقل الوسائط. الفحص أعلاه يبيّن حالة إعداد الخدمة. للتحقق من الصوت والصورة أجرِ مكالمة بين بيانات الهاتف والواي فاي.'],
        ['كيف تُحسب الكلفة؟','تعرفة ٢٩ نوفمبر ٢٠٢٦: تشترك خدمات Cloudflare Realtime المؤهلة بأول ١٠٠٠ GB شهرياً، ثم ٠٫٠٥ دولار لكل GB صادرة. لا يستهلك الاتصال المباشر نقل TURN. قراءة TURN وحدها لا تكفي لمعرفة كامل الرصيد أو الفاتورة.'],
        ['استضافة Supabase','تبدأ Pro من ٢٥ دولاراً شهرياً وفق السعر المنشور. تشمل ١٠٠ GB لتخزين الملفات و٢٥٠ GB للنقل العادي و٢٥٠ GB للنقل المخبّأ. تضاف التجاوزات والحوسبة والخدمات الاختيارية بحسب الاستعمال؛ تظهر الفاتورة الفعلية لدى المزوّد.'],
        ['حدود الشركة','افتح الشركات ← اختر الشركة ← استهلاك الشركة. اضبط السماح بالمكالمات وحدود دقائق الصوت والفيديو، ثم احفظ. الحقل الفارغ يرث الباقة والصفر يمنع النوع. يُقاس زمن المكالمة المتصلة مرة واحدة حتى في المجموعة. تبدأ دورة الدقائق مع الشهر بتوقيت UTC.'],
        ['الخدمات الإضافية','حالة SMS والبريد وواتساب تبيّن وجود إعداد الإرسال. يحدّد مزوّد كل قناة رسومها ونجاح التسليم. تغطّي حصة المكالمات نقل الوسائط فقط.']
      ]},
    en:{
      title:'Server operations guide',live:'Live service readings',refresh:'Refresh readings',loading:'Checking services…',unknown:'Unavailable',yes:'Configured',no:'Unconfigured',on:'Enabled',off:'Off',up:'Reachable',down:'Could not reach service',when:'Checked at',usage:'TURN traffic this month',left:'Confirmed shared allowance remaining',cap:'Shared transfer allowance',cost:'Price per additional GB',health:'Supabase service response',relay:'Call relay',sms:'Order SMS',email:'Statements by email',wa:'Statements via WhatsApp',companies:'Open company management',calls:'Open call management',report:'Operating costs and sales plans',open:'Read report',download:'Download report',retry:'Some readings could not be retrieved. Refresh to retry.',notes:[
        ['Supabase and the application','The service checks user sessions and company permissions. The database stores orders and records. Storage holds files and photos. Realtime carries call setup messages.'],
        ['Voice and video','WebRTC first attempts a direct connection, then uses TURN when needed. The readings describe service configuration. Test media by calling between mobile data and Wi-Fi.'],
        ['Transfer costs','Published rates on 29 November 2026: eligible Cloudflare Realtime services share 1,000 GB per month, then $0.05 per outbound GB. Direct calls use no TURN traffic. TURN alone cannot establish the total remaining allowance or invoice.'],
        ['Supabase hosting','The published Pro plan starts at $25/month. It includes 100 GB of file storage, 250 GB of regular and 250 GB of cached egress. Extra compute, services and usage affect the final provider invoice.'],
        ['Company limits','Open Companies, select the company, then Company usage. Set call access and monthly voice/video minute limits and save. Blank limits inherit the plan; zero blocks that type. Connected time counts once per call, including group calls. Minutes renew at the start of each UTC month.'],
        ['Delivery services','SMS, email and WhatsApp status shows whether delivery is configured. Each channel provider controls fees and delivery. The call allowance covers media transfer.']
      ]},
    tr:{
      title:'Sunucu işletim bilgileri',live:'Canlı hizmet verileri',refresh:'Verileri yenile',loading:'Hizmetler kontrol ediliyor…',unknown:'Kullanılamıyor',yes:'Yapılandırıldı',no:'Yapılandırılmadı',on:'Etkin',off:'Kapalı',up:'Erişilebilir',down:'Erişilemedi',when:'Kontrol zamanı',usage:'Bu ay TURN trafiği',left:'Doğrulanan ortak kalan kota',cap:'Ortak aktarım kotası',cost:'Ek GB ücreti',health:'Supabase hizmet yanıtı',relay:'Arama aktarma',sms:'Sipariş SMS',email:'E-posta ekstreleri',wa:'WhatsApp ekstreleri',companies:'Şirket yönetimini aç',calls:'Arama yönetimini aç',report:'İşletim maliyetleri ve satış paketleri',open:'Raporu oku',download:'Raporu indir',retry:'Bazı veriler alınamadı. Yeniden deneyin.',notes:[
        ['Supabase ve uygulama','Sunucu oturumu ve şirket yetkilerini denetler. Sipariş ve kayıtlar veritabanında, fotoğraf ve dosyalar Storage içinde tutulur. Realtime arama sinyallerini iletir.'],
        ['Sesli ve görüntülü aramalar','WebRTC önce doğrudan bağlantıyı, gerekirse TURN aktarmasını kullanır. Yapılandırma durumunu yukarıda görebilirsiniz. Medyayı mobil veri ile Wi-Fi arasında arama yaparak sınayın.'],
        ['Aktarım ücretleri','29 Kasım 2026 tarifesinde uygun Cloudflare Realtime hizmetleri ayda 1.000 GB paylaşır. Ek çıkış GB başına 0,05 USD tutarındadır. Doğrudan arama TURN kullanmaz. Yalnız TURN verisi toplam kalanı veya faturayı göstermez.'],
        ['Supabase barındırma','Yayımlanan Pro fiyatı ayda 25 USD’den başlar. 100 GB dosya, 250 GB normal ve 250 GB önbellekli çıkış dahildir. Ek işlem gücü, hizmetler ve tüketim faturayı etkiler.'],
        ['Şirket sınırları','Şirketler → şirket → Şirket kullanımı bölümünde arama iznini ve aylık ses/video sınırlarını kaydedin. Boş alan paket sınırını kullanır; sıfır ilgili türü engeller. Grup dahil, bağlı süre arama başına bir kez sayılır. Dönem UTC ayının başında yenilenir.'],
        ['Gönderim hizmetleri','SMS, e-posta ve WhatsApp durumu gönderim ayarını gösterir. Her kanalın ücreti ve teslimatı kendi sağlayıcısına bağlıdır. Arama kotası medya aktarımını kapsar.']
      ]},
    fr:{
      title:'Guide d’exploitation du serveur',live:'Mesures du service',refresh:'Actualiser les mesures',loading:'Vérification des services…',unknown:'Indisponible',yes:'Configuré',no:'Non configuré',on:'Activé',off:'Désactivé',up:'Joignable',down:'Injoignable',when:'Vérifié à',usage:'Trafic TURN du mois',left:'Solde partagé confirmé',cap:'Quota de transfert partagé',cost:'Prix par Go supplémentaire',health:'Réponse du service Supabase',relay:'Relais des appels',sms:'SMS de commande',email:'Relevés par e-mail',wa:'Relevés via WhatsApp',companies:'Gérer les sociétés',calls:'Gérer les appels',report:'Coûts et forfaits de vente',open:'Lire le rapport',download:'Télécharger le rapport',retry:'Certaines mesures sont indisponibles. Actualisez les données.',notes:[
        ['Supabase et application','Le serveur vérifie la session et les droits de la société. La base conserve les commandes et les données; Storage contient photos et fichiers. Realtime transmet la signalisation des appels.'],
        ['Voix et vidéo','WebRTC tente une connexion directe puis utilise TURN si nécessaire. Les mesures indiquent la configuration. Testez la voix et la vidéo entre réseau mobile et Wi-Fi.'],
        ['Coût du transfert','Tarifs publiés le 29 novembre 2026 pour les services Cloudflare Realtime concernés : 1 000 Go partagés par mois, puis 0,05 USD par Go sortant. Un appel direct ne consomme aucun trafic TURN. Le trafic TURN seul ne détermine pas le solde total ni la facture.'],
        ['Hébergement Supabase','Le tarif Pro publié commence à 25 USD/mois avec 100 Go de stockage de fichiers, 250 Go de trafic sortant ordinaire et 250 Go en cache. Calcul, services et consommation supplémentaires influent sur la facture.'],
        ['Plafonds de la société','Ouvrez Sociétés, sélectionnez la société puis son utilisation. Enregistrez l’autorisation des appels et les plafonds mensuels audio/vidéo. Un champ vide utilise le forfait; zéro bloque ce type. La durée connectée compte une fois par appel, même en groupe. Le cycle commence au début du mois UTC.'],
        ['Canaux de livraison','Le statut SMS, e-mail et WhatsApp indique si l’envoi est configuré. Les frais et la livraison dépendent du fournisseur de chaque canal. Le quota des appels couvre le transfert des médias.']
      ]},
    ru:{
      title:'Сведения о работе сервера',live:'Текущие показатели',refresh:'Обновить показатели',loading:'Проверка сервисов…',unknown:'Нет данных',yes:'Настроено',no:'Не настроено',on:'Включено',off:'Выключено',up:'Доступен',down:'Нет ответа',when:'Время проверки',usage:'Трафик TURN за месяц',left:'Подтверждённый остаток общей квоты',cap:'Общая квота передачи',cost:'Цена за дополнительный ГБ',health:'Ответ сервиса Supabase',relay:'Ретрансляция звонков',sms:'SMS о заказах',email:'Выписки по эл. почте',wa:'Выписки в WhatsApp',companies:'Управление компаниями',calls:'Управление звонками',report:'Расходы и тарифы продаж',open:'Читать отчёт',download:'Скачать отчёт',retry:'Часть показателей недоступна. Обновите данные.',notes:[
        ['Supabase и приложение','Сервер проверяет сеанс и права компании. База хранит заказы и записи, Storage — фото и файлы. Realtime передаёт сигналы установления звонка.'],
        ['Аудио и видео','WebRTC пытается установить прямое соединение и при необходимости использует TURN. Показатели отражают настройки. Для проверки связи позвоните между мобильной сетью и Wi-Fi.'],
        ['Стоимость трафика','По тарифам на 29 ноября 2026 г. сервисы Cloudflare Realtime используют общие 1 000 ГБ в месяц, затем 0,05 USD за исходящий ГБ. Прямые звонки не расходуют TURN. Только по трафику TURN нельзя определить общий остаток и счёт.'],
        ['Хостинг Supabase','Опубликованный тариф Pro начинается от 25 USD в месяц. Включены 100 ГБ файлов, 250 ГБ обычного и 250 ГБ кэшированного исходящего трафика. Дополнительные вычисления, услуги и расход влияют на итоговый счёт.'],
        ['Лимиты компании','Откройте Компании → нужную компанию → Использование. Сохраните разрешение звонков и месячные лимиты аудио/видео. Пустое поле наследует тариф; ноль блокирует вид звонков. Длительность соединения считается один раз за звонок, включая групповой. Период начинается в начале месяца UTC.'],
        ['Каналы доставки','Статус SMS, почты и WhatsApp отражает настройку отправки. Стоимость и доставка зависят от поставщика канала. Квота звонков покрывает передачу медиаданных.']
      ]}
  };
  const el=(tag,text)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;return node;};
  const supabaseCopy={
    ar:['استضافة Mark Robot على Supabase','قاعدة PostgreSQL تحفظ سجلات الشركات والطلبات.','Auth يتحقق من هوية الحساب والجلسة.','Storage يحفظ الصور والمرفقات وكتالوجات PDF.','Realtime يبلّغ التطبيق بالرسائل وإشارات بدء المكالمات.','Edge Functions تنفّذ الطلبات بصلاحيات الشركة وتصدر بيانات اعتماد المكالمات.','سعر Pro المنشور في ٢٩ نوفمبر ٢٠٢٦','الحوسبة الأساسية','مساحة قاعدة البيانات لكل مشروع','تخزين الملفات','النقل الصادر العادي','النقل الصادر المخبّأ','صحة الاتصال تثبت استجابة الخدمة. حجم الحوسبة والإضافات والاستهلاك الفعلي قد يغيّر الفاتورة.','شهرياً','ثم','أسعار Supabase الرسمية','لكل GB-شهر'],
    en:['Mark Robot hosting on Supabase','PostgreSQL stores company and order records.','Auth verifies accounts and sessions.','Storage holds photos, attachments and PDF catalogs.','Realtime sends message notifications and call setup signals.','Edge Functions authorize company requests and issue call credentials.','Published Pro rates on 29 November 2026','Base hosting','Database disk per project','File storage','Regular outgoing transfer','Cached outgoing transfer','A health check confirms service reachability. Compute size, add-ons and actual use determine the invoice.','monthly','then','Official Supabase pricing','per GB-month'],
    tr:['Supabase üzerinde Mark Robot','PostgreSQL şirket ve sipariş kayıtlarını saklar.','Auth hesapları ve oturumları doğrular.','Storage fotoğraf, ek ve PDF kataloglarını saklar.','Realtime mesaj ve arama sinyallerini iletir.','Edge Functions şirket isteklerini yetkilendirir ve arama kimlik bilgilerini verir.','29 Kasım 2026 tarihli Pro fiyatları','Temel barındırma','Proje başına veritabanı diski','Dosya depolama','Normal giden trafik','Önbellekli giden trafik','Sağlık kontrolü erişimi gösterir. İşlemci boyutu, ek hizmetler ve gerçek kullanım faturayı belirler.','aylık','sonra','Supabase resmî fiyatları','GB-ay başına'],
    fr:['Hébergement de Mark Robot sur Supabase','PostgreSQL conserve les sociétés et les commandes.','Auth vérifie les comptes et les sessions.','Storage conserve photos, pièces jointes et catalogues PDF.','Realtime transmet les notifications et la signalisation des appels.','Les Edge Functions contrôlent les droits des sociétés et délivrent les identifiants d’appel.','Tarif Pro publié le 29 novembre 2026','Hébergement de base','Disque de base de données par projet','Stockage des fichiers','Trafic sortant ordinaire','Trafic sortant en cache','Le contrôle vérifie l’accès au service. Ressources de calcul, options et consommation déterminent la facture.','par mois','puis','Tarifs officiels Supabase','par Go-mois'],
    ru:['Хостинг Mark Robot на Supabase','PostgreSQL хранит записи компаний и заказов.','Auth проверяет аккаунты и сеансы.','Storage хранит фото, вложения и PDF-каталоги.','Realtime передаёт уведомления и сигналы установления звонков.','Edge Functions проверяют права компании и выдают данные для подключения звонков.','Тариф Pro на 29 ноября 2026 г.','Базовый хостинг','Диск базы на проект','Хранилище файлов','Обычный исходящий трафик','Кэшированный исходящий трафик','Проверка показывает доступность сервиса. Вычисления, дополнения и фактический расход определяют счёт.','в месяц','затем','Официальные тарифы Supabase','за ГБ в месяц']
  };
  function supabaseCard(lang){
    const w=supabaseCopy[lang]||supabaseCopy.en,card=el('section'),title=el('h4',w[0]),ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    card.className='platform-guide-supabase';icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.classList.add('platform-call-symbol');
    path.setAttribute('d','M3 6c0-4 18-4 18 0s-18 4-18 0Zm0 0v6c0 4 18 4 18 0V6M3 12v6c0 4 18 4 18 0v-6');icon.append(path);title.prepend(icon);
    const list=el('ul');for(const text of w.slice(1,6))list.append(el('li',text));
    const table=el('dl'),money=new Intl.NumberFormat(lang,{style:'currency',currency:'USD',currencyDisplay:'code',maximumFractionDigits:4});
    const rate=(cap,fee,unit)=>cap+' GB · '+w[14]+' '+money.format(fee)+' '+unit;
    for(const [label,value] of [[w[7],money.format(25)+' · '+w[13]],[w[8],rate(8,.125,w[16])],[w[9],rate(100,.0213,w[16])],[w[10],rate(250,.09,'/ GB')],[w[11],rate(250,.03,'/ GB')]]){
      table.append(el('dt',label),el('dd',value));
    }
    const source=el('a',w[15]);source.href='https://supabase.com/pricing';source.target='_blank';source.rel='noopener noreferrer';
    const distinctions={
      ar:['كيف تقرأ الحصص؟','رفع صورة يزيد حجم الملفات المخزنة، بينما تنزيل الزبائن للصورة يستهلك نقلاً صادراً في كل تحميل بحسب التخزين المؤقت. مساحة قرص قاعدة البيانات تخص الجداول والفهارس. يطبّق المزوّد تعرفة التجاوز على كل بند بشكل مستقل.','Pro اشتراك المنصّة لدى Supabase. اشتراك الشركة في Mark Robot يحدّد ما تبيعه لها من أجهزة ودقائق ومساحة. تعرض صفحة الشركة حصتها داخل التطبيق، وتعرض فاتورة المزوّد إجمالي خدمات الحساب.','نسخ قاعدة البيانات تحفظ سجلات الملفات وبياناتها الوصفية فقط. يلزم نسخ محتوى الصور وملفات PDF المخزنة بصورة منفصلة لاستعادتها. خدمة TURN منفصلة لمرور الصوت والفيديو عند تعذّر الاتصال المباشر.','حدود نسخ Supabase الاحتياطية'],
      en:['Reading the allowances','Uploading a photo adds to stored file size. Customer downloads consume outgoing transfer for each delivery according to caching. Database disk holds tables and indexes. Each provider meter has its own overage rate.','Pro is the platform’s Supabase subscription. A company’s Mark Robot plan sets the devices, minutes and storage you sell. Its page shows app allowances; the provider invoice covers account-wide services.','Database backups contain file metadata. Back up the stored photo and PDF objects separately to restore their contents. A separate TURN service carries media when a direct connection fails.','Supabase backup coverage'],
      tr:['Kotaları okuma','Fotoğraf yüklemek depolanan dosya boyutunu artırır. Müşterinin her indirmesi önbelleğe göre giden trafik oluşturur. Veritabanı diski tablo ve indeksleri tutar. Her kalemin aşım fiyatı ayrıdır.','Pro, platformun Supabase aboneliğidir. Şirketin Mark Robot paketi sattığınız cihazları, dakikaları ve alanı belirler. Şirket sayfası uygulama kotalarını, sağlayıcı faturası hesap genelini gösterir.','Veritabanı yedeğinde dosya üst verileri bulunur. Fotoğraf ve PDF içeriklerini geri yüklemek için Storage nesnelerini ayrıca yedekleyin. Doğrudan bağlantı kurulamazsa ayrı TURN hizmeti medyayı aktarır.','Supabase yedek kapsamı'],
      fr:['Comprendre les quotas','Importer une photo ajoute du stockage. Les téléchargements des clients génèrent du trafic sortant selon le cache. Le disque de la base contient tables et index. Chaque compteur a son tarif de dépassement.','Pro est l’abonnement Supabase de la plateforme. Le forfait Mark Robot d’une société définit les appareils, minutes et espace vendus. Sa page montre les quotas applicatifs; la facture fournisseur couvre tout le compte.','La sauvegarde de base contient les métadonnées des fichiers. Sauvegardez les objets photo et PDF séparément pour en restaurer le contenu. Un service TURN distinct relaie les médias si la connexion directe échoue.','Périmètre des sauvegardes Supabase'],
      ru:['Как читать квоты','Загрузка фото увеличивает занятое место файлов. Каждое скачивание расходует исходящий трафик в зависимости от кэша. Диск базы хранит таблицы и индексы. Для каждого показателя действует свой тариф превышения.','Pro — подписка платформы Supabase. Тариф Mark Robot определяет устройства, минуты и объём, проданные компании. На странице компании видны её лимиты приложения, а счёт провайдера охватывает все сервисы аккаунта.','Резервная копия базы содержит метаданные файлов. Для восстановления фото и PDF отдельно копируйте содержимое объектов Storage. Отдельный сервис TURN передаёт медиа при невозможности прямого соединения.','Состав резервных копий Supabase']
    }[lang]||[];
    const more=el('details'),summary=el('summary',distinctions[0]||'Details');more.append(summary);
    for(const description of distinctions.slice(1,4))more.append(el('p',description));
    const backup=el('a',distinctions[4]||'Supabase backups');backup.href='https://supabase.com/docs/guides/platform/backups';backup.rel='noopener noreferrer';backup.target='_blank';more.append(backup);
    card.append(title,list,el('h5',w[6]),table,el('p',w[12]),source,more);return card;
  }
  const fileWords={
    ar:['العودة إلى الإعدادات','الملفات الخاصة','إضافة ملف','التصنيف','اختر ملف PDF أو TXT أو MD حتى ١ ميبيبايت','عام','تسعير','قراءة','تنزيل','إغلاق المعاينة','تعذّر إتمام العملية. أعد المحاولة.','تم حفظ الملف.','لا توجد ملفات متاحة.','جارٍ التحميل…','تحديث قائمة الملفات'],
    en:['Back to settings','Private files','Add file','Category','Choose a PDF, TXT or MD file up to 1 MiB','General','Pricing','Read','Download','Close preview','Could not complete the operation. Retry.','File saved.','No files available.','Loading…','Refresh file list'],
    tr:['Ayarlara dön','Özel dosyalar','Dosya ekle','Kategori','En fazla 1 MiB PDF, TXT veya MD dosyası seçin','Genel','Fiyatlandırma','Oku','İndir','Önizlemeyi kapat','İşlem tamamlanamadı. Yeniden deneyin.','Dosya kaydedildi.','Dosya bulunamadı.','Yükleniyor…','Dosya listesini yenile'],
    fr:['Retour aux réglages','Fichiers privés','Ajouter un fichier','Catégorie','Choisissez un fichier PDF, TXT ou MD de 1 Mio maximum','Général','Tarification','Lire','Télécharger','Fermer l’aperçu','Opération impossible. Réessayez.','Fichier enregistré.','Aucun fichier disponible.','Chargement…','Actualiser la liste'],
    ru:['К настройкам','Закрытые файлы','Добавить файл','Категория','Выберите PDF, TXT или MD размером до 1 МиБ','Общее','Тарифы','Читать','Скачать','Закрыть просмотр','Не удалось выполнить операцию. Повторите попытку.','Файл сохранён.','Нет доступных файлов.','Загрузка…','Обновить список']
  };
  function mountFiles(host,lang,request){
    const w=fileWords[lang]||fileWords.en,section=el('section'),files=el('div'),preview=el('div'),form=el('form'),label=el('label',w[4]);
    const input=el('input'),category=el('input'),categoryLabel=el('label',w[3]),notice=el('p'),add=el('button',w[2]),refresh=el('button',w[14]);
    let selectedId='',epoch=0,busy=false,reader=null,downloadUrl='';
    const ready=()=>section.isConnected;
    function release(){reader?.close();reader=null;preview.replaceChildren();}
    function cleanup(){epoch++;release();if(downloadUrl)URL.revokeObjectURL(downloadUrl);downloadUrl='';}
    section.className='platform-guide-files';input.type='file';input.accept='.pdf,.txt,.md';input.required=true;
    category.maxLength=64;category.placeholder=w[5];categoryLabel.append(category);label.append(input);add.type='submit';
    form.append(label,categoryLabel,add);refresh.type='button';notice.setAttribute('role','status');
    section.append(el('h4',w[1]),refresh,files,preview,form,notice);host.append(section);
    input.onchange=category.oninput=()=>{selectedId='';};
    function button(text,action){const b=el('button',text);b.type='button';b.onclick=action;return b;}
    function controls(disabled){busy=disabled;form.inert=disabled;files.inert=disabled;refresh.disabled=disabled;}
    async function show(item,download){
      if(busy)return;
      const serial=++epoch;controls(true);notice.textContent=w[13];
      try{
        const {file}=await request('plans.list',{founderGuide:{operation:'read',id:item.id,language:lang}});
        if(!ready()||serial!==epoch)return;
        if(!file||file.id!==item.id||typeof file.base64!=='string'||file.base64.length>1500000)throw Error();
        const data=Uint8Array.from(atob(file.base64),s=>s.charCodeAt(0));
        const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('');
        if(!ready()||serial!==epoch)return;
        if(data.length!==file.sizeBytes||digest!==file.sha256)throw Error();
        const html=file.id==='cost-report',pdf=/\.pdf$/i.test(file.filename);
        const blob=new Blob([data],{type:html?'text/html;charset=utf-8':pdf?'application/pdf':'text/plain;charset=utf-8'});
        if(download){
          if(downloadUrl)URL.revokeObjectURL(downloadUrl);downloadUrl=URL.createObjectURL(blob);
          const a=el('a',w[8]);a.href=downloadUrl;a.download=file.filename;section.append(a);a.click();a.remove();
        }else{
          release();
          reader=window.WFPlatformGuideReader.open(preview,{filename:file.filename,language:lang,kind:html?'html':pdf?'pdf':'text',bytes:data,onClose:release});
          preview.scrollIntoView({block:'nearest'});
        }
        notice.textContent='';
      }catch{if(ready())notice.textContent=w[10];}
      finally{if(ready()&&serial===epoch)controls(false);}
    }
    async function list(){
      const serial=++epoch;controls(true);notice.textContent=w[13];
      try{
        const result=await request('plans.list',{founderGuide:{operation:'list',language:lang}});
        if(!ready()||serial!==epoch)return;
        if(!Array.isArray(result.files))throw Error();
        files.replaceChildren();const groups=new Map();
        for(const item of result.files){
          const group=item.category||'general';
          if(!groups.has(group)){
            const block=el('section');block.append(el('h5',group==='general'?w[5]:group==='pricing'?w[6]:group));groups.set(group,block);files.append(block);
          }
          const row=el('div'),name=el('bdi',item.id==='cost-report'?(copy[lang]||copy.en).report:item.filename);row.className='platform-guide-file';
          row.append(name,button(w[7],()=>show(item,false)),button(w[8],()=>show(item,true)));groups.get(group).append(row);
        }
        notice.textContent=result.files.length?'':w[12];return true;
      }catch{if(ready())notice.textContent=w[10];}
      finally{if(ready()&&serial===epoch)controls(false);}
    }
    form.onsubmit=async e=>{
      e.preventDefault();if(busy)return;
      const file=input.files?.[0];if(!file||!file.size||file.size>1048576||!(/\.(pdf|txt|md)$/i.test(file.name))){notice.textContent=w[4];return;}
      controls(true);notice.textContent=w[13];selectedId||=crypto.randomUUID();
      try{
        const bytes=new Uint8Array(await file.arrayBuffer());let binary='';
        for(let start=0;start<bytes.length;start+=16384)binary+=String.fromCharCode(...bytes.subarray(start,start+16384));
        if(!ready())return;
        const {file:saved}=await request('plans.save',{founderGuide:{operation:'add',id:selectedId,filename:file.name,base64:btoa(binary),category:category.value.trim()||'general'}});
        if(!ready())return;
        if(saved?.id!==selectedId)throw Error();
        form.reset();selectedId='';if(await list())notice.textContent=w[11];
      }catch{if(ready())notice.textContent=w[10];}
      finally{if(ready())controls(false);}
    };
    refresh.onclick=list;list();return cleanup;
  }
  function mount(host,lang,request,billing){
    const t=copy[lang]||copy.en,guide=el('div'),back=el('a',(fileWords[lang]||fileWords.en)[0]),content=el('div'),live=el('section'),facts=el('dl'),feedback=el('p'),refresh=el('button',t.refresh);
    guide.className='platform-server-guide';back.href='#settings';guide.append(back,content);host.append(guide);
    refresh.className='ms-guide-refresh';refresh.type='button';feedback.setAttribute('role','status');live.append(el('h4',t.live),refresh,facts,feedback);content.append(live);
    const num=new Intl.NumberFormat(lang,{maximumFractionDigits:3}),usd=new Intl.NumberFormat(lang,{style:'currency',currency:'USD',currencyDisplay:'code',maximumFractionDigits:3});
    const amount=(n,format,suffix='')=>Number.isFinite(n)&&n>=0?format.format(n)+suffix:t.unknown;
    function fact(key,value){facts.append(el('dt',t[key]),el('dd',value));}
    let lastRead=0;
    async function load(){
      if(refresh.disabled)return;lastRead=Date.now();refresh.disabled=true;feedback.textContent=t.loading;
      guide.dataset.sectionReading=JSON.stringify({status:'loading'});
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
      try{
        const url=new URL(window.WOW_CLOUD_CONFIG.endpoint,location.href);
        url.pathname=url.pathname.replace(/\/$/,'')+'/health';url.search='';url.hash='';
        const [relay,service]=await Promise.allSettled([request('relay.get'),fetch(url,{credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal}).then(async res=>{
          const value=await res.json();if(!res.ok||value.ok!==true||value.service!=='mark-robot')throw Error();return value;
        })]);
        if(!guide.isConnected)return;
        const r=relay.value||{},h=service.value||{};
        const local=(Object.hasOwn(r,'provider')?r.provider:h.turnProvider)==='coturn';
        const forwarding=local?true:typeof r.active==='boolean'?r.active:null;
        const health=service.status==='fulfilled';
        guide.dataset.sectionReading=JSON.stringify({status:health&&forwarding!==null?'ready':health||forwarding!==null?'partial':'unavailable',
          checkedAt:Date.now(),health,relay:forwarding});
        const flag=value=>typeof value==='boolean'?(value?t.yes:t.no):t.unknown;
        facts.replaceChildren();fact('health',service.status==='fulfilled'?t.up:t.down);
        fact('relay',local?'coturn · '+t.on:typeof r.active==='boolean'?(r.active?'Cloudflare · '+t.on:t.off):t.unknown);
        if(!local){
          fact('usage',amount(Number.isSafeInteger(r.turnEgressBytes)?r.turnEgressBytes/1e9:null,num,' GB'));
          if(Number.isFinite(r.remainingGb))fact('left',amount(r.remainingGb,num,' GB'));
          fact('cap',amount(r.includedGb,num,' GB'));fact('cost',amount(r.overageUsdPerGb,usd));
        }
        fact('sms',flag(h.orderSmsConfigured));fact('email',flag(h.statementChannels?.email));fact('wa',flag(h.statementChannels?.whatsapp));
        fact('when',new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'medium',timeZone:'UTC'}).format(new Date())+' UTC');
        feedback.textContent=relay.status==='rejected'||service.status==='rejected'?t.retry:'';
      }catch{guide.dataset.sectionReading=JSON.stringify({status:'unavailable'});facts.replaceChildren();feedback.textContent=t.retry;}finally{clearTimeout(timeout);refresh.disabled=false;}
    }
    const clearFiles=mountFiles(content,lang,request),hosting=supabaseCard(lang);
    content.append(hosting);billing?.attachGuide(hosting);
    const ideas={
      ar:['شو ممكن أستفيد كمان؟','للمعرض والورشة، ابدأ بنسخ صور الموديلات والكتالوجات إلى وجهة نسخ مستقلة، وجرّب استرجاع ملف قبل الاعتماد عليها.','إذا احتجت تنبيه الزبون عند جاهزية الطلب، تحقّق من حالة SMS أعلاه. يحتاج الإرسال مزوّداً وهوية إرسال معتمدة. وينطبق الأمر على كشف الحساب بالبريد أو واتساب؛ جهّز القناة المطلوبة فقط وراجع سعر الإرسال عند مزوّدها.','للاجتماعات التي تتجاوز أربعة أشخاص، يمكن تطوير دعم SFU لاحقاً بحيث يوزّع السيرفر الفيديو على المشاركين. هذه خدمة تحتاج دمجاً منفصلاً، وقد تشارك TURN في حصة النقل.'],
      en:['What else can I use?','For a showroom and workshop, start with a separate backup of model photos and catalogs. Test restoring one file before relying on it.','For order-ready alerts, check the SMS reading above. Delivery requires a provider and an approved sender. Email or WhatsApp statements likewise need a configured channel. Review that provider’s delivery prices.','Meetings beyond four participants could use a future SFU integration to distribute video. This requires additional development and can share the TURN transfer allowance.'],
      tr:['Başka nasıl yararlanabilirim?','Mağaza ve atölye için model fotoğraflarını ve katalogları ayrı bir yere yedekleyin. Kullanıma almadan önce bir dosyayı geri yüklemeyi deneyin.','Hazır sipariş bildirimi için yukarıdaki SMS durumunu kontrol edin. Sağlayıcı ve onaylı gönderici gerekir. E-posta veya WhatsApp ekstresi için de ilgili kanal ayarlanmalı; gönderim fiyatını sağlayıcıdan kontrol edin.','Dört kişiyi aşan toplantılar için ileride videoyu dağıtan SFU eklenebilir. Ayrı geliştirme gerektirir ve TURN ile ortak trafik kotasını kullanabilir.'],
      fr:['Autres usages possibles','Pour le magasin et l’atelier, commencez par sauvegarder séparément photos de modèles et catalogues. Testez la restauration d’un fichier.','Pour prévenir un client qu’une commande est prête, vérifiez le statut SMS ci-dessus. Il faut un fournisseur et un expéditeur approuvé. Les relevés par e-mail ou WhatsApp nécessitent aussi leur canal. Vérifiez le tarif de livraison du fournisseur.','Pour les réunions de plus de quatre personnes, une intégration SFU pourrait distribuer la vidéo. Elle exige un développement distinct et peut partager le quota de transfert TURN.'],
      ru:['Чем ещё можно воспользоваться?','Для салона и мастерской начните с отдельной копии фотографий моделей и каталогов. Проверьте восстановление одного файла.','Чтобы уведомлять клиентов о готовности заказа, проверьте статус SMS выше. Нужны провайдер и одобренный отправитель. Для выписок по почте или WhatsApp также настройте нужный канал и проверьте тариф поставщика.','Для совещаний более чем на четыре человека можно в будущем интегрировать SFU для распределения видео. Нужна отдельная разработка; трафик может расходовать общую квоту TURN.']
    }[lang]||[];
    for(const [title,description] of t.notes.filter((_,i)=>i!==0&&i!==3)){
      const chapter=el('section');chapter.append(el('h4',title),el('p',description));content.append(chapter);
    }
    if(ideas.length){const chapter=el('section');chapter.append(el('h4',ideas[0]));for(const item of ideas.slice(1))chapter.append(el('p',item));content.append(chapter);}
    const nav=el('nav');
    for(const [label,href] of [[t.companies,'#companies'],[t.calls,'#calls']]){const a=el('a',label);a.href=href;nav.append(a);}
    content.append(nav);refresh.onclick=load;load();
    const stopSpeech=window.WFPlatformGuideSpeech?.mount(content,lang);
    function automatic(event){
      if(guide.isConnected&&!document.hidden&&!guide.closest('[hidden],[inert]')&&navigator.onLine!==false&&
        (event?.type==='online'||Date.now()-lastRead>=60000))void load();
    }
    const updates=setInterval(automatic,60000);
    document.addEventListener('visibilitychange',automatic);window.addEventListener('online',automatic);
    const lifecycle=new MutationObserver(()=>automatic());
    lifecycle.observe(host,{attributes:true,attributeFilter:['hidden','inert']});
    const cleanup=()=>{
      clearInterval(updates);lifecycle.disconnect();
      document.removeEventListener('visibilitychange',automatic);window.removeEventListener('online',automatic);
      clearFiles();stopSpeech?.();
    };
    const observer=new MutationObserver(()=>{if(!guide.isConnected){observer.disconnect();cleanup();}});
    observer.observe(document.getElementById('platform-content')||document.body,{childList:true,subtree:true});
    return {close(){observer.disconnect();cleanup();guide.remove();}};
  }
  window.WFPlatformServerGuide=Object.freeze({mount,title:lang=>(copy[lang]||copy.en).title});
})();
