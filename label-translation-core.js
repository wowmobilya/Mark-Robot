/* Shared category-label vocabulary and lexical checks. No workspace state is cached.
   Keep the Edge copy byte-identical. See docs/research/business-label-terminology.md. */
(function (root, create) {
  'use strict';
  const api = create();
  root.WFLabelTranslationCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis, function () {
  'use strict';
  const LANGUAGES = Object.freeze(['ar', 'en', 'tr', 'fr', 'ru']);
  const domainIcons = Object.freeze({
    general: 'building-2',
    'furniture-hardware': 'hardware-hinge',
    'sofa-manufacturing': 'sofa',
    kitchens: 'kitchen-cabinet',
    'furniture-retail': 'store',
    'bedroom-manufacturing': 'bed-double',
    custom: 'tag',
  });
  const DOMAINS = Object.freeze(Object.keys(domainIcons));
  const LIMITS = Object.freeze({maxLabelLength: 80, maxGlossaryEntries: 32, maxProtectedTerms: 32});
  const own = (record, key) => Object.prototype.hasOwnProperty.call(record, key);

  function normalize(text, lang) {
    if (typeof text !== 'string' || !LANGUAGES.includes(lang)) return '';
    return text.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase(lang).normalize('NFC');
  }

  // Each row is one sense, in en/ar/tr/fr/ru order. Aliases are authored per language.
  const vocabulary = {
    general: [
      ['package', 'Products', 'منتجات', 'Ürünler', 'Produits', 'Товары', {ar: ['المنتجات']}],
      ['clipboard-list', 'Services', 'خدمات', 'Hizmetler', 'Services', 'Услуги', {ar: ['الخدمات']}],
      ['truck', 'Delivery', 'توصيل', 'Teslimat', 'Livraison', 'Доставка', {ar: ['التوصيل']}],
      ['package', 'Packaging', 'تغليف', 'Ambalajlama', 'Emballage', 'Упаковка', {ar: ['التغليف']}],
      ['warehouse', 'Warehouse', 'مستودع', 'Depo', 'Entrepôt', 'Склад', {ar: ['المستودع']}],
      ['store', 'Showroom', 'صالة عرض', 'Teşhir salonu', 'Salle d’exposition', 'Выставочный зал', {fr: ["Salle d'exposition"]}],
      ['message-circle', 'Customer service', 'خدمة العملاء', 'Müşteri hizmetleri', 'Service client', 'Обслуживание клиентов'],
      ['shopping-cart', 'Sales department', 'قسم المبيعات', 'Satış departmanı', 'Service commercial', 'Отдел продаж'],
      ['clipboard-list', 'Purchasing department', 'قسم المشتريات', 'Satın alma departmanı', 'Service achats', 'Отдел закупок'],
      ['package', 'Spare parts', 'قطع غيار', 'Yedek parçalar', 'Pièces détachées', 'Запасные части', {ar: ['قطع الغيار'], ru: ['Запчасти']}],
      ['settings', 'Maintenance', 'صيانة', 'Bakım', 'Maintenance', 'Техническое обслуживание', {ar: ['الصيانة']}],
      ['circle-check', 'Quality control', 'مراقبة الجودة', 'Kalite kontrol', 'Contrôle qualité', 'Контроль качества'],
      ['truck', 'Shipping department', 'قسم الشحن', 'Sevkiyat departmanı', 'Service expédition', 'Отдел отгрузки'],
      ['archive', 'Finished goods', 'منتجات تامة الصنع', 'Mamul ürünler', 'Produits finis', 'Готовая продукция'],
      ['package', 'Raw materials', 'مواد أولية', 'Ham maddeler', 'Matières premières', 'Сырьё', {ar: ['مواد خام', 'المواد الخام'], tr: ['Hammaddeler'], ru: ['Сырье']}],
    ],
    'furniture-hardware': [
      ['drawer-slide', 'Drawer slides', 'مجاري الأدراج', 'Çekmece rayları', 'Coulisses de tiroir', 'Направляющие для ящиков',
        {en:['Drawer slide','Drawer runners','Drawer runner'], ar:['سحابات الأدراج','سكك الأدراج','سكة درج','سكة الدرج'], tr:['Çekmece rayı'], fr:['Coulisse de tiroir'], ru:['Направляющие для выдвижных ящиков']}],
      ['hardware-hinge', 'Hinges', 'مفصلات', 'Menteşeler', 'Charnières', 'Петли', {en:['Hinge'], ar:['مفصلة','المفصلات'], tr:['Menteşe'], fr:['Charnière'], ru:['Мебельные петли']}],
      ['hardware-hinge', 'Concealed hinges', 'مفصلات مخفية', 'Gizli menteşeler', 'Charnières invisibles', 'Скрытые петли', {en:['Concealed hinge'], tr:['Gizli menteşe']}],
      ['hardware-handle', 'Furniture handles', 'مقابض الأثاث', 'Mobilya kulpları', 'Poignées de meuble', 'Мебельные ручки', {en:['Furniture handle','Handles','Handle'], ar:['مقبض أثاث','مقابض'], tr:['Mobilya kulpu','Kulp','Kulplar'], fr:['Poignée de meuble']}],
      ['furniture-connector', 'Furniture connectors', 'وصلات الأثاث', 'Mobilya bağlantı elemanları', 'Ferrures d’assemblage pour meubles', 'Соединители для мебели',
        {en:['Furniture connector','Connecting fittings'], tr:['Bağlantı elemanları'], fr:["Ferrures d'assemblage pour meubles"]}],
      ['link', 'Shelf supports', 'حوامل الرفوف', 'Raf destekleri', 'Supports de tablette', 'Полкодержатели', {en:['Shelf support'], tr:['Raf desteği'], ar:['حوامل الأرفف']}],
      ['key-round', 'Furniture locks', 'أقفال الأثاث', 'Mobilya kilitleri', 'Serrures de meuble', 'Мебельные замки', {en:['Furniture lock']}],
      ['ruler', 'Adjustable furniture feet', 'أقدام أثاث قابلة للتعديل', 'Ayarlanabilir mobilya ayakları', 'Pieds de meuble réglables', 'Регулируемые мебельные опоры'],
      ['drawer-slide', 'Ball bearing slides', 'مجاري أدراج بمحامل كروية', 'Bilyalı çekmece rayları', 'Coulisses à billes', 'Шариковые направляющие', {en:['Ball-bearing drawer slides','Ball bearing drawer runners'], tr:['Bilyalı raylar']}],
      ['drawer-slide', 'Undermount drawer slides', 'مجاري أدراج سفلية مخفية', 'Gizli çekmece rayları', 'Coulisses de tiroir invisibles', 'Направляющие скрытого монтажа', {en:['Concealed drawer runners']}],
      ['settings', 'Wood screws', 'براغي خشب', 'Ahşap vidaları', 'Vis à bois', 'Шурупы по дереву', {en:['Wood screw'], ar:['مسامير لولبية للخشب']}],
      ['link', 'Wood dowels', 'أوتاد خشبية', 'Ahşap kavelalar', 'Tourillons en bois', 'Деревянные шканты', {en:['Wooden dowels'], tr:['Ahşap kavela']}],
      ['hardware-hinge', 'Furniture fittings', 'إكسسوارات الأثاث', 'Mobilya aksamları', 'Ferrures de meuble', 'Мебельная фурнитура', {en:['Furniture hardware'], ar:['اكسسوارات الأثاث']}],
      ['drawer-slide', 'Sliding door tracks', 'سكك الأبواب المنزلقة', 'Sürgülü kapı rayları', 'Rails de porte coulissante', 'Направляющие для раздвижных дверей'],
    ],
    'sofa-manufacturing': [
      ['upholstery-fabric', 'Upholstery', 'تنجيد الأثاث', 'Mobilya döşemeciliği', 'Tapisserie d’ameublement', 'Обивка мебели', {ar:['تنجيد','التنجيد'],fr:["Tapisserie d'ameublement"]}],
      ['upholstery-fabric', 'Sofa upholstery', 'كسوة الأريكة', 'Kanepe döşemesi', 'Revêtement de canapé', 'Обивка дивана', {tr:['Koltuk döşemesi']}],
      ['upholstery-fabric', 'Upholstery fabric', 'قماش التنجيد', 'Döşemelik kumaş', 'Tissu d’ameublement', 'Обивочная ткань', {en:['Upholstery fabrics'], ar:['أقمشة التنجيد'], fr:["Tissu d'ameublement"]}],
      ['upholstery-fabric', 'Fabric', 'قماش', 'Kumaş', 'Tissu', 'Ткань', {ar:['القماش']}],
      ['upholstery-foam', 'Upholstery foam', 'إسفنج التنجيد', 'Döşeme süngeri', 'Mousse de rembourrage', 'Мебельный поролон', {en:['Foam'], ar:['إسفنج','اسفنج التنجيد','إسفنج تنجيد'], tr:['Sünger']}],
      ['sofa', 'Sofa frame', 'هيكل الأريكة', 'Kanepe iskeleti', 'Structure de canapé', 'Каркас дивана', {en:['Sofa frames'], ar:['هيكل الكنبة'], tr:['Koltuk iskeleti']}],
      ['ruler', 'Sofa legs', 'أرجل الأرائك', 'Kanepe ayakları', 'Pieds de canapé', 'Ножки для диванов', {en:['Sofa leg'], ar:['أرجل الكنبة'], tr:['Koltuk ayakları']}],
      ['sofa', 'Seat cushion', 'وسادة مقعد', 'Oturma minderi', 'Coussin d’assise', 'Подушка сиденья', {en:['Seat cushions'], fr:["Coussin d'assise"]}],
      ['sofa', 'Back cushion', 'وسادة ظهر', 'Sırt minderi', 'Coussin de dossier', 'Подушка спинки', {en:['Back cushions']}],
      ['sofa', 'Sofa armrest', 'مسند ذراع الأريكة', 'Kanepe kolçağı', 'Accoudoir de canapé', 'Подлокотник дивана', {en:['Sofa armrests']}],
      ['upholstery-fabric', 'Upholstery webbing', 'أشرطة التنجيد', 'Döşeme kolonları', 'Sangles de tapissier', 'Обивочные ремни'],
      ['sofa', 'Pocket springs', 'نوابض جيبية', 'Paket yaylar', 'Ressorts ensachés', 'Независимые пружины в чехлах', {en:['Pocketed springs'], tr:['Torba yaylar']}],
      ['sofa', 'Sofa cover', 'غطاء أريكة', 'Kanepe kılıfı', 'Housse de canapé', 'Чехол для дивана', {en:['Sofa covers']}],
    ],
    kitchens: [
      ['kitchen-cabinet', 'Kitchen cabinets', 'خزائن المطبخ', 'Mutfak dolapları', 'Meubles de cuisine', 'Кухонные шкафы', {en:['Kitchen cabinet'], ar:['خزائن مطبخ'], tr:['Mutfak dolabı']}],
      ['kitchen-cabinet', 'Base cabinet', 'خزانة مطبخ سفلية', 'Alt mutfak dolabı', 'Meuble bas de cuisine', 'Напольный кухонный шкаф', {en:['Base cabinets'], tr:['Alt dolap']}],
      ['kitchen-cabinet', 'Wall cabinet', 'خزانة مطبخ علوية', 'Üst mutfak dolabı', 'Meuble haut de cuisine', 'Навесной кухонный шкаф', {en:['Wall cabinets'], tr:['Üst dolap']}],
      ['kitchen-worktop', 'Kitchen worktop', 'سطح عمل المطبخ', 'Mutfak tezgâhı', 'Plan de travail de cuisine', 'Кухонная столешница', {en:['Kitchen countertop','Kitchen worktops','Countertop','Worktop'], tr:['Mutfak tezgahı'], fr:['Plan de travail']}],
      ['kitchen-worktop', 'Kitchen island', 'جزيرة المطبخ', 'Mutfak adası', 'Îlot de cuisine', 'Кухонный остров', {en:['Kitchen islands']}],
      ['house', 'Kitchen sink', 'حوض المطبخ', 'Mutfak evyesi', 'Évier de cuisine', 'Кухонная мойка', {en:['Kitchen sinks'], tr:['Evye'], fr:['Évier']}],
      ['settings', 'Kitchen faucet', 'صنبور المطبخ', 'Mutfak musluğu', 'Robinet de cuisine', 'Кухонный кран', {en:['Kitchen tap'], ar:['حنفية المطبخ']}],
      ['house', 'Kitchen splashback', 'لوح حماية خلف سطح المطبخ', 'Tezgâh arası panel', 'Crédence de cuisine', 'Кухонный фартук', {en:['Kitchen backsplash'], tr:['Tezgah arası panel']}],
      ['kitchen-cabinet', 'Cabinet plinth', 'وزرة أسفل الخزانة', 'Dolap bazası', 'Plinthe de meuble', 'Цоколь шкафа'],
      ['kitchen-cabinet', 'Cabinet doors', 'أبواب الخزائن', 'Dolap kapakları', 'Portes de placard', 'Дверцы шкафов', {en:['Cabinet door'], tr:['Dolap kapağı']}],
      ['settings', 'Cutlery tray', 'منظم أدوات المائدة', 'Çatal kaşık düzenleyici', 'Range-couverts', 'Лоток для столовых приборов'],
    ],
    'furniture-retail': [
      ['furniture-coffee-table', 'Coffee Table', 'طاولة قهوة', 'Orta Sehpa', 'Table basse', 'Журнальный столик', {en:['Coffee tables']}],
      ['furniture-side-table', 'Side Table', 'طاولة جانبية', 'Yan Sehpa', 'Table d’appoint', 'Приставной столик', {en:['Side tables'], fr:["Table d'appoint"]}],
      ['furniture-tv-console', 'TV Table', 'طاولة تلفاز', 'TV Ünitesi', 'Meuble TV', 'Тумба под телевизор', {en:['TV stand','Television stand'], ar:['طاولة تلفزيون']}],
      ['furniture-console', 'Console table', 'طاولة كونسول', 'Dresuar', 'Table console', 'Консольный столик', {en:['Console tables'], tr:['Dresuar masa']}],
      ['armchair', 'Armchair', 'كرسي بذراعين', 'Kollu koltuk', 'Fauteuil', 'Кресло', {en:['Armchairs']}],
      ['sofa', 'Sofa', 'أريكة', 'Kanepe', 'Canapé', 'Диван', {en:['Sofas','Couch'], ar:['كنبة']}],
      ['sofa', 'Corner sofa', 'أريكة زاوية', 'Köşe kanepe', 'Canapé d’angle', 'Угловой диван', {en:['Corner sofas'], tr:['Köşe koltuk'],fr:["Canapé d'angle"]}],
      ['furniture-dining-table', 'Dining table', 'طاولة طعام', 'Yemek masası', 'Table à manger', 'Обеденный стол', {en:['Dining tables']}],
      ['furniture-desk', 'Writing desk', 'مكتب كتابة', 'Yazı masası', 'Bureau de travail', 'Письменный стол', {en:['Writing desks']}],
      ['archive', 'Bookcase', 'خزانة كتب', 'Kitaplık', 'Bibliothèque à étagères', 'Книжный шкаф', {en:['Bookcases']}],
      ['furniture-dining-table', 'Dining chair', 'كرسي طعام', 'Yemek sandalyesi', 'Chaise de salle à manger', 'Обеденный стул', {en:['Dining chairs']}],
    ],
    'bedroom-manufacturing': [
      ['bed-double', 'Bed frame', 'هيكل سرير', 'Karyola iskeleti', 'Cadre de lit', 'Каркас кровати', {en:['Bed frames'], ar:['إطار السرير']}],
      ['bed-double', 'Headboard', 'لوح رأس السرير', 'Yatak başlığı', 'Tête de lit', 'Изголовье кровати', {en:['Headboards'], ar:['ظهر السرير']}],
      ['bed-double', 'Bed slats', 'شرائح قاعدة السرير', 'Yatak tabanı çıtaları', 'Lattes de sommier', 'Ламели для кровати'],
      ['upholstery-foam', 'Mattress', 'مرتبة سرير', 'Yatak şiltesi', 'Matelas', 'Матрас', {en:['Mattresses'], ar:['مرتبة السرير']}],
      ['bed-double', 'Slatted bed base', 'قاعدة سرير شرائحية', 'Çıtalı yatak tabanı', 'Sommier à lattes', 'Реечное основание кровати'],
      ['bed-double', 'Footboard', 'لوح قدم السرير', 'Karyola ayak ucu', 'Panneau de pied de lit', 'Изножье кровати', {en:['Bed footboard']}],
      ['bed-double', 'Bunk bed', 'سرير بطابقين', 'Ranza', 'Lit superposé', 'Двухъярусная кровать', {en:['Bunk beds']}],
      ['bed-double', 'Upholstered bed', 'سرير منجد', 'Döşemeli karyola', 'Lit rembourré', 'Кровать с мягкой обивкой'],
      ['bedroom-wardrobe', 'Wardrobe doors', 'أبواب خزانة الملابس', 'Gardırop kapakları', 'Portes d’armoire', 'Двери шкафа для одежды', {fr:["Portes d'armoire"]}],
    ],
  };

  // These pieces have the same sense in the two named profiles.
  const bedroomFurniture = [
    ['archive', 'Chest of drawers', 'خزانة ذات أدراج', 'Şifonyer', 'Commode', 'Комод', {en:['Chests of drawers'],ar:['خزانة أدراج']}],
    ['bedroom-wardrobe', 'Wardrobe', 'خزانة ملابس', 'Gardırop', 'Armoire à vêtements', 'Шкаф для одежды', {en:['Wardrobes'], ru:['Платяной шкаф']}],
    ['furniture-side-table', 'Bedside table', 'طاولة بجانب السرير', 'Komodin', 'Table de chevet', 'Прикроватная тумбочка', {en:['Nightstand','Bedside tables'], ar:['طاولة سرير جانبية']}],
  ];
  vocabulary['furniture-retail'].push(...bedroomFurniture);
  vocabulary['bedroom-manufacturing'].push(...bedroomFurniture);

  // Explicitly undecidable without another qualifier or the tenant's own mapping.
  // Words which have a resolved sense in the selected profile are looked up first.
  const ambiguous = {
    en: ['Slide','Slides','Runner','Runners','Rail','Rails','Hardware','Handle','Handles','Connector','Connectors',
      'Hinge','Hinges','Frame','Frames','Dresser','Dressers','Console','Arm','Spring','Base','Top','Panel','Profile','Fitting','Fittings','Foam','Stock'],
    ar: ['مدخل','المدخل','سكة','سحب','مسار','مجرى','وجه','واجهة','قاعدة','هيكل','مقبض','مقابض','مفصل','ذراع','رجل','دولاب','إسفنج','اسفنج'],
    tr: ['Ray','Kızak','Kasa','Konsol','Kol','Ayak','Taban','İskelet','Yay','Kulp','Sünger','Yatak'],
    fr: ['Console','Glissière','Rail','Coulisse','Poignée','Pied','Cadre','Façade','Profil','Fond','Mousse','Ressort','Garniture'],
    ru: ['Консоль','Направляющая','Ручка','Ручки','Каркас','Опора','Основание','Профиль','Фасад','Петли','Пружина'],
  };
  const undecidable = new Map(LANGUAGES.map(lang => [lang, new Set(ambiguous[lang].map(label => normalize(label, lang)))]));
  const index = new Map();
  for (const [domain, rows] of Object.entries(vocabulary)) {
    const byLanguage = new Map(LANGUAGES.map(lang => [lang, new Map()]));
    for (const [icon, en, ar, tr, fr, ru, aliases = {}] of rows) {
      const entry = {icon, labels: {en, ar, tr, fr, ru}};
      for (const lang of LANGUAGES) {
        const byLabel = byLanguage.get(lang);
        for (const spelling of [entry.labels[lang], ...(aliases[lang] || [])]) {
          const key = normalize(spelling, lang);
          // A collision is never resolved by iteration order.
          if (byLabel.has(key) && byLabel.get(key) !== entry) byLabel.set(key, null);
          else byLabel.set(key, entry);
        }
      }
    }
    index.set(domain, byLanguage);
  }

  function plainRecord(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === null || Object.getPrototypeOf(proto) === null;
  }
  function keysAre(record, names) {
    return plainRecord(record) && Object.keys(record).length === names.length && names.every(key => own(record, key));
  }
  function singleLine(text) {
    return typeof text === 'string' && text.length <= LIMITS.maxLabelLength && Boolean(text.trim())
      && !/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u.test(text);
  }

  // This gate is shared by the browser and Edge. Keep digit-bearing product/model names
  // out of the provider even when they are safe to keep or display locally.
  const credential = /(?:password|passphrase|api[\s_-]?key|access[\s_-]?token|bearer\s|credential|private[\s_-]?key|iban|swift[\s_-]?code|شيفرة الدخول|كلمة (?:السر|المرور)|رمز (?:التحقق|الدخول)|şifre|parola|mot de passe|clé api|парол[ья]|токен|eyJ[A-Za-z0-9_-]{8}|(?:sb[_-](?:secret|publishable)|[sr]k[_-](?:live|test)|sk[_-](?:proj|svcacct))[_-]|(?:sk|ghp|github_pat|xox[bpra])[\s_-][a-z\d_-]{5,})/iu;
  const sensitiveNumber = /\p{N}{5}|\p{N}[\p{N}\s()+./-]{5,}\p{N}|\p{N}+[.,٫]\p{N}+\s*[,;، ]\s*[-+]?\p{N}+[.,٫]\p{N}+/u;
  const contact = /[@<>\\=:]|(?:www\.|[\p{L}\p{N}-]+\.[\p{L}]{2,}(?!\p{L}))/iu;
  const financial = /\p{Sc}|(?:^|[^\p{L}])(?:USD|EUR|TRY|TL|GBP|RUB|AED|SAR|CAD|CHF|دولار|دنانير|دراهم|ريال|ليرة|руб(?:\.|лей)?|лир|евро|lira|euros?|dollars?)\s*[-+.,\p{N}]|\p{N}[\p{N}\s.,٫٬]*\s*(?:USD|EUR|TRY|TL|GBP|RUB|AED|SAR|CAD|CHF|دولار|دنانير|دراهم|ريال|ليرة|руб|лир|евро|lira|euros?|dollars?)/iu;
  function isSafeLabel(text) {
    if (!singleLine(text)) return false;
    const value = text.normalize('NFKC');
    return !/[%٪]/u.test(value) && /\p{L}/u.test(value) && !credential.test(value) && !sensitiveNumber.test(value)
      && !contact.test(value) && !financial.test(value)
      && !/[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}|[a-f\d]{24,}/iu.test(value);
  }

  const uuid = /^[a-f\d]{8}-[a-f\d]{4}-[1-8][a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
  function buildCompanyGlossary(entries) {
    if (!Array.isArray(entries) || entries.length > LIMITS.maxGlossaryEntries) return null;
    const ids = new Set();
    const groups = [];
    for (const entry of entries) {
      if (!keysAre(entry, ['id','labels']) || typeof entry.id !== 'string' || !uuid.test(entry.id)
        || ids.has(entry.id.toLowerCase()) || !plainRecord(entry.labels)) return null;
      ids.add(entry.id.toLowerCase());
      const pairs = Object.entries(entry.labels);
      if (pairs.length < 2 || pairs.some(([lang, text]) => !LANGUAGES.includes(lang) || !isSafeLabel(text))) return null;
      const overlaps = groups.filter(group => pairs.some(([lang, text]) => own(group, lang)
        && normalize(group[lang], lang) === normalize(text, lang)));
      const merged = {};
      for (const group of [...overlaps, entry.labels]) {
        for (const [lang, text] of Object.entries(group)) {
          if (own(merged, lang) && normalize(merged[lang], lang) !== normalize(text, lang)) return null;
          if (!own(merged, lang)) merged[lang] = text;
        }
      }
      for (const group of overlaps) groups.splice(groups.indexOf(group), 1);
      groups.push(merged);
    }
    return groups;
  }

  function validProtectedTerms(terms) {
    return Array.isArray(terms) && terms.length <= LIMITS.maxProtectedTerms && Array.from(terms).every(isSafeLabel);
  }
  function validateSettings(config) {
    return keysAre(config, ['domain','customDomainName','onlineEnabled','glossary','protectedTerms'])
      && DOMAINS.includes(config.domain) && typeof config.onlineEnabled === 'boolean'
      && (config.customDomainName === '' || isSafeLabel(config.customDomainName))
      && validProtectedTerms(config.protectedTerms) && buildCompanyGlossary(config.glossary) !== null;
  }

  function scopeOf(settings = {}) {
    if (!plainRecord(settings)) return null;
    const domain = own(settings, 'domain') ? settings.domain : 'general';
    const terms = own(settings, 'protectedTerms') ? settings.protectedTerms : [];
    const entries = own(settings, 'glossary') ? settings.glossary : [];
    if (!DOMAINS.includes(domain) || !validProtectedTerms(terms)) return null;
    const glossary = buildCompanyGlossary(entries);
    const caption = settings.customDomainName;
    if (caption !== undefined && caption !== '' && !isSafeLabel(caption)) return null;
    return glossary && {domain, terms, glossary, caption};
  }

  function iconForDomain(domain) {
    return typeof domain === 'string' && own(domainIcons, domain) ? domainIcons[domain] : domainIcons.general;
  }

  // Broader folding is used solely to WITHHOLD a private string from external services.
  // It must never be used to choose a translation or substitute a substring.
  function privacyKey(text) {
    return text.normalize('NFKD').toLowerCase().replace(/ı/g, 'i').replace(/[^\p{L}\p{N}]/gu, '');
  }
  function includesPrivate(text, terms) {
    const key = privacyKey(text);
    return terms.some(term => key.includes(privacyKey(term)));
  }

  function match({settings, sourceLanguage: lang, text}) {
    const scope = scopeOf(settings);
    if (!scope || !LANGUAGES.includes(lang) || !isSafeLabel(text)) return {kind:'blocked'};
    const key = normalize(text, lang);
    if (scope.terms.some(term => normalize(term, lang) === key)) return {kind:'preserved', text};
    if (includesPrivate(text, scope.terms)) return {kind:'blocked'};
    for (const labels of scope.glossary) {
      if (own(labels, lang) && normalize(labels[lang], lang) === key) return {kind:'company-glossary', labels};
    }
    for (const domain of new Set([scope.domain, 'general'])) {
      const words = index.get(domain)?.get(lang);
      if (!words?.has(key)) continue;
      const entry = words.get(key);
      if (!entry) return {kind:'blocked'};
      return {kind:domain === 'general' ? 'general-glossary' : 'domain-glossary', ...entry};
    }
    if (undecidable.get(lang).has(key)) return {kind:'blocked'};
    if (scope.caption && includesPrivate(text, [scope.caption])) return {kind:'blocked'};
    if (scope.glossary.some(labels => includesPrivate(text, Object.values(labels)))) return {kind:'blocked'};
    return {kind:'unknown'};
  }
  function validTargets(targets, sourceLanguage) {
    return Array.isArray(targets) && targets.length > 0 && targets.length < LANGUAGES.length
      && new Set(targets).size === targets.length
      && Array.from(targets).every(lang => LANGUAGES.includes(lang) && lang !== sourceLanguage);
  }
  function resolve(request = {}) {
    const labels = {}, origins = {}, unresolved = [];
    const targets = request?.targets;
    if (!validTargets(targets, request?.sourceLanguage)) return {labels, origins, unresolved};
    const entry = match(request);
    for (const lang of targets) {
      const label = entry.kind === 'preserved' ? entry.text : entry.labels?.[lang];
      if (typeof label === 'string') {
        labels[lang] = label;
        origins[lang] = entry.kind;
      } else unresolved.push(lang);
    }
    return {labels, origins, unresolved};
  }
  function canSendOnline(request = {}) {
    if (!request || (own(request, 'targets') && !validTargets(request.targets, request.sourceLanguage))) return false;
    if (match(request).kind !== 'unknown') return false;
    const text = request.text.normalize('NFKC').trim();
    // A descriptive phrase only. Numbers, model punctuation, all-caps acronyms and
    // mixed-case identifiers stay local, including if the company enabled the provider.
    const identifierLabel = /(?:^|[^\p{L}])(?:sku|serial|barcode|model(?:le?|i)?|modèle|référence|артикул|модель|штрихкод|barkod|موديل|طراز|باركود|رقم)\s*[-: ]\s*\p{L}/iu;
    return !identifierLabel.test(text) && /^[\p{L}\p{M} '’-]+$/u.test(text)
      && !/(?:^|[ '’-])\p{Lu}{2,}(?:$|[ '’-])|\p{Ll}\p{Lu}|[\p{L}]{32,}/u.test(text);
  }
  function iconForLabel(request = {}) {
    return (request && match(request).icon) || 'tag';
  }
  return Object.freeze({LANGUAGES, DOMAINS, LIMITS, normalize, isSafeLabel, validateSettings, resolve, canSendOnline, iconForLabel, iconForDomain});
});
