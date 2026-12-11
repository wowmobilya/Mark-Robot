const localized = (ar, en, tr, fr, ru) => ({ar, en, tr, fr, ru});

const captions = {
  title: localized('كتيّبات المصنّعين في تركيا', 'Manufacturer manuals from Türkiye', 'Türkiye’deki üreticilerin kılavuzları', 'Guides des fabricants en Turquie', 'Руководства производителей в Турции'),
  help: localized(
    'استعمل الرسم المطابق لرقم القطعة وخامتها. اعتمد ملفات التثقيب المصدّرة للقطع التي اخترتها في المصمّم.',
    'Use the drawing for the exact hardware model and stock. Follow the exported drilling files for fittings selected in the designer.',
    'Parça koduna ve levhaya uygun çizimi kullanın. Tasarımda seçtiğiniz bağlantılar için dışa aktarılan delik dosyalarını izleyin.',
    'Utilisez le plan de la référence et du panneau concernés. Suivez les fichiers de perçage exportés pour les ferrures sélectionnées.',
    'Сверьте чертёж с артикулом и материалом. Для выбранной фурнитуры используйте экспортированные карты сверления.'),
  reference: localized('مرجع اختيار وتركيب', 'Selection and fitting reference', 'Seçim ve montaj referansı', 'Référence de choix et de montage', 'Справка по выбору и монтажу'),
  supported: localized('دليل خيار متاح', 'Guide for a supported option', 'Desteklenen seçenek kılavuzu', 'Guide d’une option prise en charge', 'Руководство по доступной опции')
};

export const wardrobeTurkishManuals = [
  {
    kind:'drawer-rail',
    url:'https://www.samet.com.tr/uploads/products/files/1600952871761e.pdf',
    title:localized('SAMET SO CLASS · سكة 46 مم', 'SAMET SO CLASS · 46 mm slide', 'SAMET SO CLASS · 46 mm ray', 'SAMET SO CLASS · coulisse 46 mm', 'SAMET SO CLASS · направляющая 46 мм'),
    hint:localized(
      'دليل السكة الجانبية يحدد خلوص 13 مم لكل جانب ومقاسات صندوق الدرج والبرغي المقترح.',
      'The side-mount manual gives 13 mm clearance per side, drawer dimensions and the recommended screw.',
      'Yandan montaj kılavuzu, her iki yanda 13 mm boşluğu, çekmece ölçülerini ve tavsiye edilen vidayı gösterir.',
      'Le guide de montage latéral indique un jeu de 13 mm par côté, les cotes du tiroir et la vis recommandée.',
      'Руководство указывает боковые зазоры по 13 мм, размеры ящика и рекомендуемый винт.')
  },
  {
    kind:'hinge',
    url:'https://www.blum.com/tr/tr/products/hingesystems/clip-top-blumotion/assembly/',
    title:localized('Blum CLIP top BLUMOTION · تركيب المفصلة', 'Blum CLIP top BLUMOTION · hinge assembly', 'Blum CLIP top BLUMOTION · menteşe montajı', 'Blum CLIP top BLUMOTION · montage des charnières', 'Blum CLIP top BLUMOTION · установка петель'),
    hint:localized(
      'راجع تثبيت علبة المفصلة وقاعدة التركيب بالرجوع إلى رقم المفصلة وخامة الضلفة.',
      'Match the hinge cup and mounting plate instructions to the exact hinge and door material.',
      'Menteşe tası ve montaj plakasını menteşe koduna ve kapak malzemesine göre kontrol edin.',
      'Adaptez les instructions du boîtier et de l’embase à la charnière et au matériau de la porte.',
      'Сверьте установку чашки и монтажной планки с артикулом петли и материалом дверцы.')
  },
  {
    kind:'shelf-pin',
    url:'https://mesan.com.tr/upload/product/pdf/product_pdf_metalrafpimi5mm03122025100637.pdf',
    title:localized('Mesan 103-02-05 · دبوس رف Ø5', 'Mesan 103-02-05 · Ø5 shelf pin', 'Mesan 103-02-05 · Ø5 raf pimi', 'Mesan 103-02-05 · taquet Ø5', 'Mesan 103-02-05 · полкодержатель Ø5'),
    hint:localized(
      'رسم دبوس الرف المعدني Ø5 مم بتشطيب الزنك 403. يوضح الرسم طوق الارتكاز وطول الجزء الداخل في اللوح.',
      'Drawing for the Ø5 mm metal shelf pin in finish 403 zinc, with the shoulder and the end seated in the panel.',
      '403 çinko kaplamalı Ø5 mm metal raf piminin fatura ve levhaya giren uç ölçülerini gösteren çizim.',
      'Plan du taquet métallique Ø5 mm en finition zinc 403, avec épaulement et partie insérée dans le panneau.',
      'Чертёж металлического штифта Ø5 мм с цинковым покрытием 403, буртиком и посадочной частью.')
  },
  {
    kind:'shelf-clip',
    url:'https://www.mesan.com.tr/Products/Detail?catId=26&culture=tr&id=297',
    title:localized('Mesan 103-01-13 · ملزمة رف 18 مم', 'Mesan 103-01-13 · clip for 18 mm shelf', 'Mesan 103-01-13 · 18 mm raf kelepçesi', 'Mesan 103-01-13 · clip de tablette 18 mm', 'Mesan 103-01-13 · зажим полки 18 мм'),
    hint:localized(
      'ملزمة أمامية ذات دبوس معدني. تحقق من القطعة الخلفية المطابقة ومن قالب كل منهما.',
      'Front clip with a metal pin. Check the matching rear clip and both drilling templates.',
      'Metal pimli ön kelepçe. Uyumlu arka parçayı ve her birinin delik şablonunu inceleyin.',
      'Clip avant à tige métallique. Vérifiez le clip arrière assorti et les deux gabarits.',
      'Передний зажим с металлическим штифтом. Сверьте задний зажим и оба шаблона.')
  },
  {
    kind:'cam',
    url:'https://mesan.com.tr/upload/product/pdf/product_pdf_msfixnewplusgovde18mm02122025020511.pdf',
    title:localized('Mesan Msfix New Plus · كامة لوح 18 مم', 'Mesan Msfix New Plus · cam for 18 mm board', 'Mesan Msfix New Plus · 18 mm levha gövdesi', 'Mesan Msfix New Plus · excentrique pour panneau 18 mm', 'Mesan Msfix New Plus · эксцентрик для плиты 18 мм'),
    hint:localized(
      'رسم لطريقة تركيب الكامة والبرغي المطابق لها. طابق طقم الوصلة ورقمها قبل تحديد الثقوب.',
      'Assembly drawing for the cam and its matching bolt. Confirm the exact kit and code before drilling.',
      'Gövde ve eşleşen milin montaj çizimi. Delmeden önce seti ve ürün kodunu doğrulayın.',
      'Plan de montage de l’excentrique et de son goujon. Confirmez le kit et sa référence avant perçage.',
      'Монтажный чертёж эксцентрика и соответствующей стяжки. Сверьте комплект и артикул перед сверлением.')
  },
  {
    kind:'screw-fastener',
    url:'https://www.mesan.com.tr/Products/Detail?catId=1&culture=tr&id=624',
    title:localized('Mesan 110-32-16 · برغي ألواح 3.5 × 16 مم', 'Mesan 110-32-16 · 3.5 × 16 mm panel screw', 'Mesan 110-32-16 · 3,5 × 16 mm sunta vidası', 'Mesan 110-32-16 · vis pour panneaux 3,5 × 16 mm', 'Mesan 110-32-16 · шуруп для плит 3,5 × 16 мм'),
    hint:localized(
      'مرجع لبرغي الألواح المعدني بمقاس 3.5 × 16 مم. عند تبديل ماركة البرغي، طابق شكل الرأس مع مكان التثبيت أولاً.',
      'The manufacturer lists this 3.5 × 16 mm panel screw. When changing brands, match the screw head to the fitting first.',
      'Üreticinin 3,5 × 16 mm sunta vidası. Marka değiştirirken önce vida başının bağlantıya oturduğunu doğrulayın.',
      'Référence fabricant pour une vis de panneau 3,5 × 16 mm. En cas de substitution, vérifiez l’assise de la tête dans la ferrure.',
      'Шуруп производителя для плит 3,5 × 16 мм. При замене марки проверьте посадку головки в креплении.')
  },
  {
    kind:'screw',
    url:'https://atlasvida.com/sunta-vidalari/',
    title:localized('Atlas Vida · براغي ألواح الخشب', 'Atlas Vida · panel screws', 'Atlas Vida · sunta vidaları', 'Atlas Vida · vis pour panneaux', 'Atlas Vida · шурупы для плит'),
    hint:localized(
      'جدول أقطار وأطوال براغي الألواح برأس غاطس. راجع شكل الرأس وطول الاختراق المناسبَين للقطعة.',
      'Diameter and length table for countersunk panel screws. Match the head and penetration to the fitting.',
      'Havşa başlı sunta vidalarının çap ve boy tablosu. Baş tipini ve girme derinliğini bağlantıya göre seçin.',
      'Table des diamètres et longueurs de vis à tête fraisée. Adaptez la tête et la pénétration à la ferrure.',
      'Таблица диаметров и длин шурупов с потайной головкой. Сверьте головку и глубину по креплению.')
  },
  {
    kind:'plinth',
    url:'https://mesan.com.tr/Products/Detail?catId=2&culture=tr&id=38',
    title:localized('Mesan 104-39-02 · رجل قاعدة قابلة للضبط', 'Mesan 104-39-02 · adjustable plinth foot', 'Mesan 104-39-02 · ayarlı baza ayağı', 'Mesan 104-39-02 · pied de socle réglable', 'Mesan 104-39-02 · регулируемая ножка цоколя'),
    hint:localized(
      'صفحة الرجل القابلة للضبط مع الرسم الفني. قارن مدى الارتفاع ومساحة تثبيت الرجل مع القاعدة.',
      'Adjustable foot with a technical drawing. Check the height range and mounting footprint against the base.',
      'Ayarlı ayağın ürün sayfası ve teknik çizimi. Yükseklik aralığını ve montaj alanını baza ile karşılaştırın.',
      'Pied réglable et plan technique. Vérifiez la plage de hauteur et l’emprise de fixation sur le socle.',
      'Регулируемая ножка с чертежом. Сверьте диапазон высот и установочное место на основании.')
  },
  {
    kind:'lift',
    url:'https://www.starax.com.tr/documents/archive/e89d8873d23be6c7bc287a1928c5787d.pdf#page=1',
    title:localized('STARAX X-MOVO · رافعة علاقات الملابس', 'STARAX X-MOVO · wardrobe lift', 'STARAX X-MOVO · gardırop asansörü', 'STARAX X-MOVO · penderie relevable', 'STARAX X-MOVO · пантограф'),
    hint:localized(
      'مخطط تركيب S-6011 وS-6012. قارن عرض الحيّز الصافي ومسار حركة الرافعة بالجدول.',
      'Mounting guide for S-6011 and S-6012. Match the opening width and lift travel to the diagram.',
      'S-6011 ve S-6012 montaj şeması. Net iç genişliği ve askı hareketini şema ile doğrulayın.',
      'Guide S-6011 et S-6012. Vérifiez la largeur utile et le débattement sur le plan.',
      'Монтаж S-6011 и S-6012. Сверьте внутреннюю ширину и ход механизма с чертежом.')
  },
  {
    kind:'pullout',
    url:'https://www.starax.com.tr/documents/archive/82d16ad7fb48d228045b2f3fb9abc80d.pdf#page=1',
    title:localized('STARAX S-6723 · علاقة سراويل سحّابة', 'STARAX S-6723 · pull-out trouser rack', 'STARAX S-6723 · teleskopik pantolon askısı', 'STARAX S-6723 · porte-pantalons coulissant', 'STARAX S-6723 · выдвижная брючница'),
    hint:localized(
      'مخطط النسخة المفردة يوضح موضع السكة وطريقة تركيب العلاقة القابلة للسحب.',
      'The single-rack drawing shows slide position and how to install the pull-out rack.',
      'Tekli montaj şeması ray yerini ve çekilebilir askının montajını gösterir.',
      'Le plan de la version simple montre la position de la coulisse et le montage du porte-pantalons.',
      'Схема одиночной модели показывает положение направляющей и порядок установки.')
  },
  {
    kind:'lighting',
    url:'https://akled.com.tr/files/AKLEDKATALOG.pdf#page=16',
    title:localized('AKLED · إنارة LED للرف والخزانة', 'AKLED · shelf and cabinet lighting', 'AKLED · raf ve dolap aydınlatması', 'AKLED · éclairage des étagères et placards', 'AKLED · подсветка полок и шкафов'),
    hint:localized(
      'كتالوج تركي لمقاطع الألمنيوم والعدسات. طابق مقطع الإنارة والجهد ومزوّد الطاقة للمنتج المختار.',
      'Turkish catalogue of aluminium profiles and lenses. Match the dimensions, voltage and power supply to the selected fitting.',
      'Alüminyum profil ve lens kataloğu. Ölçüyü, voltajı ve güç kaynağını seçilen ürüne göre doğrulayın.',
      'Catalogue turc de profilés et lentilles. Vérifiez les cotes, la tension et l’alimentation selon la référence.',
      'Турецкий каталог профилей и линз. Сверьте размеры, напряжение и блок питания для выбранной модели.')
  },
  {
    kind:'sensor',
    url:'https://divoaydinlatma.com/mobilya',
    title:localized('Divo · حسّاسات أبواب ومقاطع LED', 'Divo · door sensors and LED profiles', 'Divo · kapak sensörleri ve LED profilleri', 'Divo · détecteurs de porte et profilés LED', 'Divo · датчики дверец и LED-профили'),
    hint:localized(
      'تعرض الشركة حسّاسات سطحية وغاطسة ومقاطع إنارة للأدراج والخزائن.',
      'The manufacturer lists surface-mounted and recessed door sensors, plus drawer and cabinet light profiles.',
      'Üretici, sıva üstü ve gömme kapak sensörleriyle çekmece ve dolap aydınlatma profillerini listeler.',
      'Le fabricant présente des détecteurs en applique ou encastrés et des profilés pour tiroirs et placards.',
      'Производитель показывает накладные и врезные датчики дверец и профили для ящиков и шкафов.')
  },
  {
    kind:'panel',
    url:'https://www.yildizentegre.com/belgeler/teknik-dokumanlar/yildiz-trend-panel?modified=20261022140146',
    title:localized('Yıldız Entegre · مواصفات MDFLam وSuntalam', 'Yıldız Entegre · MDFLam and Suntalam specifications', 'Yıldız Entegre · MDFLam ve Suntalam teknik bilgileri', 'Yıldız Entegre · fiches MDFLam et Suntalam', 'Yıldız Entegre · характеристики MDFLam и Suntalam'),
    hint:localized(
      'ملفات المصنع للمقارنة بين MDF الملبّس ولوح الحبيبات الملبّس، وخصائص اللوح وتفاوت المقاسات.',
      'Manufacturer sheets for melamine-faced MDF and particleboard, with board properties and dimensional tolerances.',
      'Melamin kaplı MDF ve yonga levhanın özelliklerini ve ölçü toleranslarını karşılaştırın.',
      'Fiches des panneaux MDF et de particules mélaminés, avec propriétés et tolérances dimensionnelles.',
      'Спецификации меламинированных МДФ и ДСП, их свойства и допуски размеров.')
  },
  {
    kind:'stock',
    url:'https://www.starwood.com.tr/wp-content/uploads/2021/10/levha-kullanim-kilavuzu.pdf',
    title:localized('Starwood · دليل استخدام الألواح', 'Starwood · panel handbook', 'Starwood · levha kullanım kılavuzu', 'Starwood · guide des panneaux', 'Starwood · руководство по плитам'),
    hint:localized(
      'دليل منتِج ألواح MDF والألواح الحبيبية والملبّسة. راجع تعليمات التعامل مع اللوح قبل القص.',
      'The board maker’s guide for MDF, particleboard and faced panels. Check handling instructions before cutting.',
      'MDF, yonga levha ve melaminli levhalar için üreticinin kullanım kılavuzu.',
      'Guide du fabricant pour le MDF, les panneaux de particules et les panneaux revêtus. Consultez-le avant la découpe.',
      'Руководство по МДФ, ДСП и облицованным плитам. Сверьте условия обращения перед раскроем.')
  },
  {
    kind:'edge',
    url:'https://www.romabant.com/assets/uploads/files/2024/01/abs-teknik-spesifikasyon.pdf',
    title:localized('Roma · شريط تلبيس حواف ABS', 'Roma · ABS edge banding', 'Roma · ABS kenar bandı', 'Roma · chant ABS', 'Roma · кромочная лента ABS'),
    hint:localized(
      'مواصفات عرض شريط الحافة وسماكته وتفاوته للألواح الملبّسة وMDF.',
      'Width, thickness and tolerance data for edge banding used on faced particleboard and MDF.',
      'Suntalam ve MDF kenar bandı için genişlik, kalınlık ve tolerans bilgileri.',
      'Largeurs, épaisseurs et tolérances des chants destinés aux panneaux mélaminés et MDF.',
      'Ширина, толщина и допуски кромки для меламинированных плит и МДФ.')
  }
];

const supportedKinds = new Set(['drawer-rail', 'hinge', 'shelf-pin']);
const supplierTitle = localized('Starwood Yapı Market · عُدّة خزائن الملابس', 'Starwood Yapı Market · wardrobe fittings', 'Starwood Yapı Market · gardırop donanımları', 'Starwood Yapı Market · ferrures de penderie', 'Starwood Yapı Market · фурнитура для шкафов');
const supplierHelp = localized(
  'هذه أكواد المورّد للتعرّف على القطع. قبل استبدال قطعة، طابق مقطعها وتثقيبها مع رسم المصنّع. اختيار المرجع يفتح صفحة المنتج فقط.',
  'Use these supplier codes to identify parts. Before substituting a fitting, check its profile and drilling against the manufacturer’s drawing. Each link opens the product page.',
  'Parçayı tedarikçi koduyla tanıyın. Bir parçayı değiştirmeden önce kesitini ve delik düzenini üretici çizimiyle karşılaştırın. Bağlantılar ürün sayfasını açar.',
  'Ces références identifient les articles du fournisseur. Avant un remplacement, vérifiez le profil et les perçages sur le plan du fabricant. Chaque lien ouvre la fiche produit.',
  'Артикулы поставщика помогают найти деталь. Перед заменой сверьте профиль и схему сверления с чертежом производителя. Ссылка открывает карточку товара.');
const supplierProducts = [
  {category:'joinery', code:'AYDR.E100017.BYZ', url:'https://www.starwoodyapimarket.com/ayder-tapa-minifix-beyaz-ayder',
    title:localized('AYDER · غطاء مينيفكس أبيض Ø17 مم؛ غطاء Zikon الأصلي Ø18 مم','AYDER · white Ø17 mm cam cover (original Zikon cover Ø18 mm)','AYDER · beyaz Ø17 mm minifiks tapası (orijinal Zikon Ø18 mm)','AYDER · cache blanc Ø17 mm (cache Zikon d’origine Ø18 mm)','AYDER · белая заглушка Ø17 мм (оригинал Zikon Ø18 мм)')},
  {category:'joinery', code:'SYM.DUBEL.810', url:'https://www.starwoodyapimarket.com/sym-plastik-dubel-minifix-plastik-8x10-yerli',
    title:localized('SYM · جلبة مينيفكس بلاستيك 8 × 10 مم','SYM · 8 × 10 mm plastic Minifix sleeve','SYM · 8 × 10 mm plastik Minifix dübeli','SYM · douille Minifix en plastique 8 × 10 mm','SYM · пластиковая втулка Minifix 8 × 10 мм')},
  {category:'shelves', code:'SYM.RAF.PIM.MET.BYZ', url:'https://www.starwoodyapimarket.com/sym-metal-raf-pimi-basli-beyaz',
    title:localized('SYM · دبوس رف برأس أبيض','SYM · white-headed metal shelf peg','SYM · beyaz başlı metal raf pimi','SYM · taquet métallique à embout blanc','SYM · металлический полкодержатель с белым колпачком')},
  {category:'shelves', code:'AYDR.A1810.13.BYZ', url:'https://www.starwoodyapimarket.com/ayder-raf-pimi-5mm-plastik-dubel',
    title:localized('Ayder · حامل رف بلاستيكي أبيض 5 مم','Ayder · white 5 mm plastic shelf pin','Ayder · beyaz 5 mm plastik raf pimi','Ayder · taquet de tablette blanc en plastique 5 mm','Ayder · белый пластиковый полкодержатель 5 мм')},
  {category:'storage', code:'AYDR.D0711452', url:'https://www.starwoodyapimarket.com/ayder-flans-aski-oval-uzun-m4-nikel',
    title:localized('Ayder · قاعدة نيكل لقضيب تعليق بيضاوي، M4','Ayder · M4 nickel-plated oval rail socket','Ayder · nikel kaplama oval askı flanşı M4','Ayder · support nickelé pour tringle ovale M4','Ayder · никелированный держатель овальной штанги M4')},
  {category:'storage', code:'STMS.6203.G', url:'https://www.starwoodyapimarket.com/starax-6203-gri-pantolonluk-yan-ray-aluminyum-kapak-olcusu-5',
    title:localized('Starax 6203 · علاقة سراويل تلسكوبية 50 سم','Starax 6203 · 50 cm pull-out trouser rack','Starax 6203 · 50 cm teleskopik pantolonluk','Starax 6203 · porte-pantalons coulissant 50 cm','Starax 6203 · выдвижная брючница 50 см')}
];
const entryStatus = kind => supportedKinds.has(kind) ? captions.supported : captions.reference;
const label = (translations, lang) => Object.hasOwn(translations, lang) ? translations[lang] : translations.en;

const categoryLabel = localized('أنواع القطع', 'Hardware categories', 'Donanım kategorileri', 'Catégories de ferrures', 'Категории фурнитуры');
const manualCategories = [
  {
    id:'all',
    title:localized('الكل', 'All', 'Tümü', 'Tout', 'Все'),
    art:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    kinds:[]
  },
  {
    id:'joinery',
    title:localized('الوصلات والبراغي', 'Joinery and screws', 'Bağlantılar ve vidalar', 'Assemblages et vis', 'Стяжки и винты'),
    art:'M3 6h6v4h10l3 2-3 2H9v4H3zM6 9v6m5-5 2 4m1-4 2 4m1-4 2 4',
    kinds:['cam','screw-fastener','screw']
  },
  {
    id:'doors-drawers',
    title:localized('الأبواب والأدراج', 'Doors and drawers', 'Kapaklar ve çekmeceler', 'Portes et tiroirs', 'Двери и ящики'),
    art:'M4 3h16v18H4zM4 14h16M12 3v11m-3-5v2m6-2v2m-5 7h4',
    kinds:['drawer-rail','hinge']
  },
  {
    id:'shelves',
    title:localized('حوامل الرفوف', 'Shelf supports', 'Raf destekleri', 'Supports de tablette', 'Полкодержатели'),
    art:'M4 4v16m16-16v16M4 8h16M4 13h16m-12 0v4m8-4v4',
    kinds:['shelf-pin','shelf-clip']
  },
  {
    id:'storage',
    title:localized('علاقات الملابس', 'Clothes storage', 'Askı sistemleri', 'Rangement des vêtements', 'Хранение одежды'),
    art:'M3 4h18m-9 8V9a2 2 0 1 1 2-2m-2 5 8 5a1 1 0 0 1-.5 2h-15a1 1 0 0 1-.5-2z',
    kinds:['lift','pullout']
  },
  {
    id:'lighting',
    title:localized('الإضاءة والحسّاسات', 'Lighting and sensors', 'Aydınlatma ve sensörler', 'Éclairage et capteurs', 'Подсветка и датчики'),
    art:'M3 6h18v4H3zM7 13l-2 4m7-4v6m5-6 2 4',
    kinds:['lighting','sensor']
  },
  {
    id:'panels-floor',
    title:localized('الألواح والقاعدة', 'Panels and base', 'Levhalar ve baza', 'Panneaux et socle', 'Плиты и цоколь'),
    art:'M3 7l12-4 6 3-12 5zM3 7v6l6 4 12-5V6M9 11v6m-2-2v4m10-5v4M3 21h18',
    kinds:['plinth','panel','stock','edge']
  }
];

const fittingArt = {
  'drawer-rail':'M3 7h18v10H3zM6 10h14v4H6m4-2h.1m4 0h.1m4 0h.1',
  hinge:'M3 8h7v8H3zM10 10h4l2-4h5v12h-5l-2-4h-4m7-4h1m-1 4h1',
  'shelf-pin':'M4 9h11v6H4zM15 10h4v4h-4M7 9v6m3-6v6',
  'shelf-clip':'M4 5v14h16v-4H8V5zM12 15v-3h6v3',
  cam:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-4 9h8m-4-4v8m5-8 2 2',
  plinth:'M4 4h16v6H4zM9 10v7m6-7v7m-7 0h8v3H8zM3 21h18',
  lift:'M4 7v12m16-12v12M4 8h16m-8 0v10m-2 0h4m-11 1h3m12 0h3',
  pullout:'M4 6h16v4H4zM6 10v8m4-8v8m4-8v8m4-8v8m-13 2h14',
  sensor:'M3 8h9v8H3zm5 4h.1m7-3a5 5 0 0 1 0 6m2-8a8 8 0 0 1 0 10',
  panel:'M3 8l12-5 6 3-12 5zM3 8v7l6 5 12-5V6M9 11v9m3-6 5-2',
  stock:'M4 5h16v4H4zm0 5h16v4H4zm0 5h16v4H4z',
  edge:'M5 3h10v6h5v10H5zM5 3H3v18h17v-2'
};

function manualIllustration(doc, drawing) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'cad-wardrobe-manual-illustration');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '32');
  svg.setAttribute('height', '32');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = doc.createElementNS(ns, 'path');
  path.setAttribute('d', drawing);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.4');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

export function mountWardrobeTurkishManuals({node, icon, lang}) {
  const guide = node('details', 'cad-wardrobe-door-section cad-wardrobe-assist');
  const doc = guide.ownerDocument;
  guide.dataset.wardrobeTurkishManuals = '';
  const summary = node('summary', '', label(captions.title, lang));
  if (icon) summary.prepend(icon);
  const body = node('div', 'cad-wardrobe-assist-body');
  const filters = node('div', 'cad-wardrobe-manual-filters');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', label(categoryLabel, lang));
  const results = node('div', 'cad-wardrobe-manual-results');
  const filterButtons = new Map();
  const cards = new Map();
  const supplierGroup = node('details', 'cad-wardrobe-door-section cad-wardrobe-assist');
  supplierGroup.dataset.wardrobeSupplier = 'starwood';
  supplierGroup.append(node('summary', '', label(supplierTitle,lang)));
  const supplierBody = node('div', 'cad-wardrobe-assist-body');
  supplierBody.append(node('p','cad-wardrobe-light-hint',label(supplierHelp,lang)));
  for (const product of supplierProducts) {
    const link = node('a','cad-button cad-wardrobe-manual-link');
    link.href=product.url; link.target='_blank'; link.rel='noopener noreferrer';
    link.dataset.supplierCategory=product.category;
    const code=node('bdi','',product.code);
    code.dir='ltr';
    link.append(node('span','',label(product.title,lang)),code);
    cards.set(link,product.category);
    supplierBody.append(link);
  }
  supplierGroup.append(supplierBody);
  for (const {id, title, art} of manualCategories) {
    const button = node('button', 'cad-button cad-wardrobe-manual-filter');
    button.type = 'button';
    button.dataset.wardrobeManualFilter = id;
    button.setAttribute('aria-pressed', String(id === 'all'));
    button.append(manualIllustration(doc, art), node('span', '', label(title, lang)));
    button.addEventListener('click', () => {
      for (const [filter, option] of filterButtons) option.setAttribute('aria-pressed', String(filter === id));
      for (const [card, category] of cards) card.hidden = id !== 'all' && id !== category;
      supplierGroup.hidden = id !== 'all' && !supplierProducts.some(product=>product.category===id);
    });
    filterButtons.set(id, button);
    filters.append(button);
  }
  for (const {title, kind, hint, url} of wardrobeTurkishManuals) {
    const category = manualCategories.find(item => item.kinds.includes(kind)) ?? manualCategories[0];
    const card = node('article', 'cad-wardrobe-manual-card');
    card.dataset.wardrobeManualCard = kind;
    card.dataset.wardrobeManualCategory = category.id;
    const status = node('small', 'cad-wardrobe-manual-status', label(entryStatus(kind), lang));
    status.dataset.supported = String(supportedKinds.has(kind));
    const header = node('div', 'cad-wardrobe-manual-card-head');
    header.append(manualIllustration(doc, fittingArt[kind] ?? category.art), status);
    const link = node('a', 'cad-button cad-wardrobe-manual-link');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.dataset.wardrobeManualKind = kind;
    const external = manualIllustration(doc, 'M13 3h8v8m0-8-10 10m10 0v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6');
    external.setAttribute('width', '16');
    external.setAttribute('height', '16');
    external.classList.add('cad-wardrobe-manual-external');
    link.append(node('span', '', label(title, lang)), external);
    card.append(
      header,
      link,
      node('p', 'cad-wardrobe-light-hint', label(hint, lang))
    );
    cards.set(card, category.id);
    results.append(card);
  }
  body.append(node('p', 'cad-wardrobe-light-hint', label(captions.help, lang)), filters, supplierGroup, results);
  guide.append(summary, body);
  return guide;
}

export function turkishManualsText(lang) {
  const entries = wardrobeTurkishManuals.map(({title, kind, hint, url}) => [
    label(title, lang), label(entryStatus(kind), lang), label(hint, lang), url
  ].join('\r\n'));
  const products = supplierProducts.map(product=>[label(product.title,lang),product.code,product.url].join('\r\n'));
  return [label(captions.title, lang), label(captions.help, lang), ...entries,
    label(supplierTitle,lang), label(supplierHelp,lang), ...products].join('\r\n\r\n') + '\r\n';
}
