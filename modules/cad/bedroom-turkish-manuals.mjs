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
const entryStatus = kind => supportedKinds.has(kind) ? captions.supported : captions.reference;
const label = (translations, lang) => Object.hasOwn(translations, lang) ? translations[lang] : translations.en;

export function mountWardrobeTurkishManuals({node, icon, lang}) {
  const guide = node('details', 'cad-wardrobe-door-section cad-wardrobe-assist');
  guide.dataset.wardrobeTurkishManuals = '';
  const summary = node('summary', '', label(captions.title, lang));
  if (icon) summary.prepend(icon);
  const body = node('div', 'cad-wardrobe-assist-body');
  body.append(node('p', 'cad-wardrobe-light-hint', label(captions.help, lang)));
  for (const {title, kind, hint, url} of wardrobeTurkishManuals) {
    const card = node('section', 'cad-wardrobe-stock-info');
    const link = node('a', 'cad-button', label(title, lang));
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.dataset.wardrobeManualKind = kind;
    card.append(
      node('strong', '', label(entryStatus(kind), lang)),
      node('p', 'cad-wardrobe-light-hint', label(hint, lang)),
      link
    );
    body.append(card);
  }
  guide.append(summary, body);
  return guide;
}

export function turkishManualsText(lang) {
  const entries = wardrobeTurkishManuals.map(({title, kind, hint, url}) => [
    label(title, lang), label(entryStatus(kind), lang), label(hint, lang), url
  ].join('\r\n'));
  return [label(captions.title, lang), label(captions.help, lang), ...entries].join('\r\n\r\n') + '\r\n';
}
