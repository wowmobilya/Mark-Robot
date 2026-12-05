// Profiles are normalized to a ten-unit drafting grid and scaled independently in millimetres.
export const groups = {
  seating:{ar:'هياكل الجلوس',en:'Seating frames',tr:"Oturma iskeletleri",fr:"Structures de sièges",ru:"Каркасы сидений"}, tables:{ar:'طاولات',en:'Tables',tr:"Masalar",fr:"Tables",ru:"Столы"},
  storage:{ar:'خزائن وتخزين',en:'Cabinetry',tr:"Dolaplar",fr:"Meubles de rangement",ru:"Корпусная мебель"}, beds:{ar:'أسرّة',en:'Beds',tr:"Yataklar",fr:"Lits",ru:"Кровати"},
  office:{ar:'مكاتب',en:'Desks',tr:"Çalışma masaları",fr:"Bureaux",ru:"Письменные столы"}, kitchen:{ar:'مطابخ',en:'Kitchen',tr:"Mutfak",fr:"Cuisine",ru:"Кухня"},
  display:{ar:'أثاث العرض',en:'Display furniture',tr:"Teşhir mobilyaları",fr:"Mobilier d’exposition",ru:"Выставочная мебель"}, entry:{ar:'أثاث المدخل',en:'Entry furniture',tr:"Antre mobilyaları",fr:"Mobilier d’entrée",ru:"Мебель для прихожей"},
  workshop:{ar:'تجهيزات الورشة',en:'Workshop fixtures',tr:"Atölye aparatları",fr:"Équipement d’atelier",ru:"Оснастка мастерской"}, upholstery:{ar:'تنجيد',en:'Upholstery',tr:"Döşeme",fr:"Garnissage",ru:"Мягкие элементы и обивка"}
};
const profiles={
  rect:'0,0 10,0 10,10 0,10',
  trap:'1,0 9,0 10,10 0,10',
  wedge:'0,0 10,3 10,10 0,10',
  triangle:'0,0 10,10 0,10',
  clip:'1,0 9,0 10,1 10,9 9,10 1,10 0,9 0,1',
  corner:'0,0 10,0 10,5 5,10 0,10',
  l:'0,0 10,0 10,4 4,4 4,10 0,10',
  u:'0,0 2,0 2,7 8,7 8,0 10,0 10,10 0,10',
  arch:'0,3 1,1.5 3,0.4 5,0 7,0.4 9,1.5 10,3 10,10 0,10',
  crown:'0,2 2,2 4,0 6,0 8,2 10,2 10,10 0,10',
  apron:'0,0 10,0 10,10 8,10 7,6 5,5 3,6 2,10 0,10',
  t:'0,0 10,0 10,3 6,3 6,10 4,10 4,3 0,3',
  dog:'0,0 10,0 10,3 8,3 8,7 10,7 10,10 0,10 0,7 2,7 2,3 0,3',
  cleat:'0,0 10,0 10,7 8,10 2,10 0,7',
  heel:'0,0 8,0 10,10 6,10 5,4 0,4',
  notch:'0,0 7,0 7,2 10,2 10,10 0,10',
  toe:'0,0 10,0 10,8 8,8 8,10 0,10',
  stepped:'0,0 4,0 4,3 7,3 7,6 10,6 10,10 0,10',
  taper:'0,0 10,0 7,10 3,10',
  brace:'0,7 8,0 10,2 2,10 0,10',
  butterfly:'0,0 5,3 10,0 10,10 5,7 0,10',
  key:'2,0 8,0 8,3 6,3 6,10 4,10 4,3 2,3',
  saddle:'0,0 2,0 3,2 5,3 7,2 8,0 10,0 10,10 0,10',
  rocker:'0,4 2,6 5,7 8,6 10,4 10,7 8,9 5,10 2,9 0,7',
  wing:'0,0 5,0.4 8,2 10,5 8,7 6,7 5,10 0,10',
  scallop:'0,0 10,0 10,7 8,10 6,7 4,10 2,7 0,10'
};
// Each row is a different workshop component with its own stock dimensions and cutting profile.
const rows=`
seating
rear-seat-rail|عارضة المقعد الخلفية|Rear seat rail|Arka oturak kaydı|Traverse arrière d’assise|Задняя царга сиденья|610 95 30|rect
side-seat-rail|عارضة المقعد الجانبية|Side seat rail|Yan oturak kaydı|Traverse latérale d’assise|Боковая царга сиденья|550 95 30|rect
seat-crossmember|دعامة عرضية للشاسيه|Frame crossmember|İskelet ara kaydı|Traverse intermédiaire du cadre|Поперечина каркаса|550 70 30|rect
sofa-plinth|واجهة قاعدة الكنبة|Sofa plinth fascia|Kanepe baza ön paneli|Façade de socle du canapé|Передняя панель цоколя дивана|1650 75 18|rect
leg-block|كتلة تثبيت الرجل|Leg mounting block|Ayak bağlantı takozu|Bloc de fixation de pied|Монтажный брусок ножки|100 85 35|rect
arm-cap-strip|لوح تاج الذراع|Arm cap board|Kolçak üst tahtası|Planche de dessus d’accotoir|Верхняя планка подлокотника|700 150 18|clip
spring-clip-rail|عارضة مشابك الزمبلك|Spring clip rail|Yay klipsi bağlantı kaydı|Traverse de fixation des ressorts|Планка крепления пружин|600 70 32|rect
center-support-leg|رجل دعم وسطية|Center support leg|Orta destek ayağı|Pied de soutien central|Центральная опорная ножка|65 120 55|rect
seat-deck|قاعدة المقعد|Seat deck|Oturak tablası|Plateau d’assise|Основание сиденья|590 550 15|clip
front-seat-rail|عارضة المقعد الأمامية|Front seat rail|Ön oturak kaydı|Traverse avant d’assise|Передняя царга сиденья|610 95 30|rect
back-post|قائم الظهر المائل|Raked back post|Eğimli sırt dikmesi|Montant de dossier incliné|Наклонная стойка спинки|120 805 32|wedge
arm-cheek|جانب مسند الذراع|Arm cheek|Kolçak yan paneli|Joue d’accotoir|Боковина подлокотника|740 390 18|wing
rocker-runner|زلاجة الكرسي الهزاز|Rocker runner|Sallanan koltuk kızağı|Patin de fauteuil à bascule|Полоз кресла-качалки|860 105 35|rocker
corner-gusset|مثلث تقوية المقعد|Seat corner gusset|Oturak köşe takozu|Équerre de renfort d’assise|Угловая косынка сиденья|165 165 18|triangle
seat-leg|رجل الكرسي المخروطية|Tapered chair leg|Konik sandalye ayağı|Pied de chaise effilé|Сужающаяся ножка стула|64 430 38|taper
back-splat|لوح وسط ظهر الكرسي|Chair back splat|Sandalye sırt göbeği|Panneau central de dossier|Центральная планка спинки стула|205 390 18|dog
webbing-rail|حامل أحزمة المقعد|Webbing anchor rail|Kolon lastiği bağlantı kaydı|Traverse d’ancrage des sangles|Планка крепления мебельных ремней|550 58 32|rect
wing-panel|جناح البرجير|Bergère wing|Berjer kulağı|Oreille de bergère|Боковое крыло кресла|320 560 18|wing
back-crest|تاج ظهر الكرسي|Chair crest rail|Sandalye sırt üst kaydı|Traverse haute de dossier|Верхняя перекладина спинки стула|495 105 24|crown
tables
dining-top|سطح طاولة الطعام|Dining tabletop|Yemek masası tablası|Plateau de table à manger|Столешница обеденного стола|1600 850 32|clip
corner-tabletop|سطح طاولة زاوية|Corner tabletop|Köşe masası tablası|Plateau de table d’angle|Столешница углового стола|690 690 25|corner
table-apron|مئزر طاولة مقوس|Arched table apron|Kemerli masa eteği|Traverse de ceinture cintrée|Арочная царга стола|920 130 24|apron
trestle-foot|قدم طاولة حاملة|Trestle foot|Sehpa tipi ayak pabucu|Patin de piètement à tréteaux|Опорная лапа столовых козел|675 110 48|cleat
pedestal-web|دعامة قاعدة الطاولة|Pedestal web|Merkez ayak gövde paneli|Voile de pied central|Стенка центральной опоры стола|470 650 36|taper
end-table-leg|رجل طاولة جانبية|End table leg|Yan sehpa ayağı|Pied de table d’appoint|Ножка приставного столика|85 550 35|wedge
drop-leaf|جناح طاولة قابل للطي|Drop leaf|Katlanır masa kanadı|Abattant de table|Откидная часть столешницы|750 310 25|clip
leaf-support|دعامة الجناح المفصلي|Swing leaf bracket|Döner masa kanadı desteği|Console pivotante d’abattant|Поворотная опора откидной столешницы|300 240 25|triangle
stretcher-key|مفتاح عارضة الربط|Trestle stretcher key|Masa gergisi kaması|Clé de traverse de tréteau|Клин проножки подстолья|70 135 15|wedge
console-skirt|حزام طاولة الكونسول|Console skirt|Konsol eteği|Ceinture de console|Царга консоли|1040 125 22|scallop
table-crossfoot|قدم متقاطعة|Cross-lap base foot|Yarım geçmeli çapraz ayak|Patin de piètement croisé à mi-bois|Лапа крестовины с соединением вполдерева|680 100 36|notch
storage
cabinet-gable|جنب خزانة بسحبة قاعدة|Cabinet gable with toe recess|Baza çentikli dolap yanı|Joue de meuble avec découpe de plinthe|Боковина шкафа с вырезом под цоколь|580 805 18|toe
shelf-board|رف قابل للضبط|Adjustable shelf|Ayarlanabilir raf|Tablette réglable|Переставная полка|760 440 18|rect
face-stile|قائم إطار الواجهة|Face frame stile|Ön çerçeve dikmesi|Montant de cadre de façade|Вертикальная стойка лицевой рамы|65 760 19|rect
door-panel|حشوة باب الخزانة|Cabinet door infill|Dolap kapak göbeği|Panneau de remplissage de porte|Филёнка дверцы шкафа|355 610 12|rect
drawer-front|واجهة درج مشطوفة الزوايا|Clipped drawer front|Köşeleri kırpılmış çekmece önü|Façade de tiroir à pans coupés|Фасад ящика со срезанными углами|540 185 19|clip
drawer-bottom|قاع الدرج|Drawer bottom|Çekmece tabanı|Fond de tiroir|Дно ящика|465 420 6|rect
hanger-cleat|شريحة تعليق الخزانة|Cabinet hanging strip|Dolap askı çıtası|Tasseau de suspension de meuble|Монтажная планка навесного шкафа|700 70 19|cleat
shelf-corbel|كتيفة رف زخرفية|Shelf corbel|Raf konsolu|Console de tablette|Кронштейн полки|200 250 26|heel
corner-shelf|رف ركن خماسي|Pentagonal corner shelf|Beşgen köşe rafı|Tablette d’angle pentagonale|Пятиугольная угловая полка|440 440 18|corner
bin-divider|فاصل صندوق مائل|Sloping bin divider|Eğimli göz bölmesi|Cloison inclinée de casier|Наклонная перегородка секции|390 285 12|wedge
plinth-return|جانب وزرة القاعدة|Plinth return|Baza yan dönüşü|Retour de plinthe|Боковая часть цоколя|480 100 18|notch
beds
headboard|لوح رأس السرير|Arched headboard|Kemerli yatak başlığı|Tête de lit cintrée|Арочное изголовье кровати|1550 860 25|arch
footboard|لوح قدم السرير|Footboard|Yatak ayakucu paneli|Panneau de pied de lit|Изножье кровати|1530 490 24|crown
bed-rail|عارضة جانب السرير|Bed side rail|Yatak yan kaydı|Long pan de lit|Боковая царга кровати|1960 180 28|rect
mattress-slat|شريحة حمل المرتبة|Mattress slat|Yatak latası|Latte de sommier|Ламель основания кровати|1450 75 16|rect
slat-ledger|شريحة إسناد الشرائح|Slat support ledger|Lata taşıyıcı çıtası|Tasseau porteur de lattes|Опорный брусок для ламелей|1890 35 35|rect
bed-centre-leg|رجل العارضة الوسطى|Centre beam foot|Orta kiriş destek ayağı|Pied de poutre centrale|Ножка центральной балки кровати|80 240 38|t
bunk-guard|حاجز سرير طابقي|Bunk safety rail blank|Ranza korkuluk taslağı|Ébauche de garde-corps de lit superposé|Заготовка бортика двухъярусной кровати|1020 200 25|clip
ladder-stringer|جنب سلم السرير|Bed ladder stringer|Ranza merdiveni yan kolu|Limon d’échelle de lit|Тетива лестницы кровати|125 1310 28|wedge
ladder-tread|درجة سلم السرير|Ladder tread|Merdiven basamağı|Marche d’échelle|Ступень лестницы|350 95 26|clip
trundle-side|جنب سرير سحّاب|Trundle side|Yavru yatak yan paneli|Joue de lit gigogne|Боковина выкатной кровати|1770 210 18|toe
pillow-stop|حاجز الوسادة|Pillow stop|Yastık dayaması|Butée d’oreiller|Упор для подушки|780 140 18|arch
office
desk-return|رجعة مكتب زاوية|L-shaped desk return|L biçimli masa dönüş tablası|Retour de bureau en L|Боковая столешница Г-образного стола|1450 1050 28|l
keyboard-tray|رف لوحة المفاتيح|Keyboard tray|Klavye tablası|Tablette pour clavier|Полка для клавиатуры|690 325 18|clip
monitor-riser|جنب رافع الشاشة|Monitor riser cheek|Monitör yükseltici yan paneli|Joue de rehausseur d’écran|Боковина подставки под монитор|260 135 18|apron
privacy-panel|لوح حجب أمام المكتب|Desk modesty panel|Masa ön perdesi|Voile de fond de bureau|Передний экран письменного стола|1080 450 18|cleat
cpu-shelf|رف وحدة الحاسوب|Computer tower shelf|Bilgisayar kasası rafı|Tablette pour unité centrale|Полка для системного блока|320 520 18|rect
cable-comb|حامل مجرى الأسلاك|Cable channel bracket|Kablo kanalı desteği|Support de goulotte de câbles|Кронштейн кабельного канала|150 110 15|u
lectern-side|جانب منصة محاضرة|Lectern cheek|Kürsü yan paneli|Joue de pupitre|Боковина кафедры|430 1060 24|wedge
book-rest|حاجز كتاب المنصة|Lectern book lip|Kürsü kitap dayama çıtası|Rebord porte-livre de pupitre|Бортик для книги на кафедре|475 42 16|rect
file-cradle|طرف حامل الملفات|File cradle end|Dosyalık uç paneli|Flasque de porte-dossiers|Торцевая стенка подставки для папок|320 300 15|saddle
desk-pedestal|جنب وحدة أدراج مكتب|Desk pedestal side|Masa kesonu yan paneli|Joue de caisson de bureau|Боковина тумбы письменного стола|515 670 18|toe
writing-slope|جنب لوح الكتابة المائل|Writing slope cheek|Eğimli yazı tablası yanı|Joue de plan incliné d’écriture|Боковина наклонной подставки для письма|360 110 18|triangle
kitchen
sink-rail|عارضة حوض الغسيل|Sink base front rail|Evye dolabı ön kaydı|Traverse avant de meuble sous-évier|Передняя царга тумбы под мойку|765 105 19|rect
sink-shelf|رف مع فتحة السيفون|Trap clearance shelf|Sifon boşluklu raf|Tablette avec découpe pour siphon|Полка с вырезом под сифон|745 510 18|u
spice-rack-end|طرف رف التوابل|Spice rack end|Baharatlık yan paneli|Joue d’étagère à épices|Боковина полки для специй|145 385 15|stepped
bottle-cradle|حامل عنق الزجاجة|Bottle neck cradle|Şişe boynu yuvası|Berceau pour goulot de bouteille|Ложемент для горлышка бутылки|130 155 18|saddle
tray-divider|فاصل صواني الخبز|Baking tray divider|Fırın tepsisi bölücüsü|Séparateur de plaques de cuisson|Перегородка для противней|485 390 12|corner
plate-rack-base|قاع حامل الأطباق|Plate rack base|Tabaklık tabanı|Base de range-assiettes|Основание подставки для тарелок|545 225 18|rect
island-bracket|كتيفة سطح الجزيرة|Island worktop bracket|Ada tezgâhı konsolu|Console de plan de travail d’îlot|Кронштейн столешницы кухонного острова|365 300 32|heel
range-valance|شريط زخرفي للشفاط|Range hood valance|Davlumbaz alınlığı|Bandeau de hotte|Декоративная планка вытяжки|870 165 22|apron
breakfast-bar|سطح بار الإفطار|Breakfast bar top|Kahvaltı barı tablası|Plateau de bar de cuisine|Столешница барной стойки|1300 460 32|clip
pantry-step|جنب درجة خزانة المؤن|Pantry step side|Kiler basamağı yan paneli|Joue de marchepied de garde-manger|Боковина кухонной стремянки|480 425 22|stepped
pot-lid-stop|حاجز أغطية القدور|Pot lid retaining rail|Tencere kapağı tutucu çıta|Barre de retenue pour couvercles|Планка-держатель крышек|420 78 15|cleat
display
easel-back-leg|رجل خلفية لحامل عرض|Display easel rear leg|Teşhir şövalesi arka ayağı|Pied arrière de chevalet d’exposition|Задняя ножка выставочного мольберта|70 1230 24|taper
book-display-cheek|جنب عرض الكتب|Book display stair cheek|Kademeli kitap standı yanı|Joue à gradins de présentoir à livres|Ступенчатая боковина книжного стенда|520 620 18|stepped
sign-pediment|تاج لافتة عرض|Sign pediment|Tabela alınlığı|Fronton d’enseigne|Фронтон вывески|640 155 18|crown
stand-base|قاعدة حامل العرض|Display stand base|Teşhir standı tabanı|Socle de présentoir|Основание выставочной стойки|515 425 25|clip
brochure-side|جانب حامل الكتيبات|Brochure pocket side|Broşür cebi yan paneli|Joue de poche à brochures|Боковина кармана для буклетов|200 270 12|wedge
platter-rest|دعامة طبق عرض|Display platter rest|Servis tabağı sergileme desteği|Support de plat de présentation|Подставка для выставочного блюда|280 160 18|saddle
shop-riser|جنب منصة المتجر|Shop riser side|Vitrin yükselticisi yan paneli|Joue de rehausse de vitrine|Боковина витринного подиума|520 290 19|apron
display-lintel|عتبة خزانة عرض|Showcase lintel|Vitrin üst kayıt parçası|Traverse haute de vitrine|Верхняя перемычка витрины|820 125 22|arch
poster-clamp|شريحة تثبيت الملصق|Poster clamping bar|Afiş sıkıştırma çıtası|Barre de serrage pour affiche|Зажимная планка для плаката|620 50 18|rect
jewellery-bust|لوح عرض القلائد|Necklace display bust|Kolye teşhir büstü|Buste présentoir pour colliers|Бюст для демонстрации ожерелий|220 330 15|dog
bookend|مسند كتب|Bookend cheek|Kitap dayanağı yan paneli|Joue de serre-livres|Боковина держателя для книг|175 205 18|corner
entry
coat-back|لوح علاقة المعاطف|Coat rack backboard|Askılık arkalığı|Panneau de fond de porte-manteau|Задняя панель вешалки|880 195 20|crown
shoe-rack-side|جنب رف الأحذية|Shoe rack cheek|Ayakkabı rafı yan paneli|Joue d’étagère à chaussures|Боковина обувной полки|320 475 18|wedge
boot-scraper|كتيفة ممسحة الحذاء|Boot scraper bracket|Çizme sıyırıcı desteği|Support de gratte-bottes|Кронштейн скребка для обуви|170 130 25|saddle
hall-bench-end|جانب مقعد المدخل|Hall bench end|Antre bankı yan paneli|Joue de banc d’entrée|Боковина скамьи для прихожей|380 430 25|apron
umbrella-base|قاعدة حامل المظلات|Umbrella stand base|Şemsiyelik tabanı|Socle de porte-parapluies|Основание подставки для зонтов|270 270 24|clip
mirror-crest|تاج مرآة المدخل|Hall mirror crest|Antre aynası tacı|Fronton de miroir d’entrée|Навершие зеркала для прихожей|545 135 18|arch
key-shelf|رف المفاتيح|Key ledge|Anahtar rafı|Tablette vide-poches pour clés|Полочка для ключей|360 110 18|cleat
mail-sorter|فاصل حامل البريد|Mail sorter divider|Posta düzenleyici bölmesi|Cloison de trieur de courrier|Перегородка сортировщика писем|285 170 12|corner
hall-tree-foot|قدم مشجب الملابس|Hall tree foot|Portmanto ayağı|Pied de vestiaire d’entrée|Опорная ножка вешалки для прихожей|445 95 32|heel
bootjack|لوح خلع الأحذية|Boot jack blank|Çizme çıkaracağı taslağı|Ébauche de tire-bottes|Заготовка съёмника для сапог|150 345 22|u
doorstop|إسفين تثبيت الباب|Doorstop wedge|Kapı durdurma kaması|Cale de porte biseautée|Дверной клин|155 55 42|triangle
workshop
push-stick|عصا دفع المنشار|Saw push stick|Testere itme çubuğu|Poussoir de scie|Толкатель для пилы|375 85 15|heel
sanding-block|قبضة صنفرة|Sanding block blank|Zımpara takozu taslağı|Ébauche de cale à poncer|Заготовка шлифовального бруска|155 72 32|clip
bench-hook|ظهر خطاف المنضدة|Bench hook fence|Tezgâh kancası dayama çıtası|Butée de crochet d’établi|Упорная планка верстачного крючка|265 50 25|rect
mitre-fence|سياج دليل الزاوية|Mitre jig fence|Gönye kesim aparatı siperi|Butée de gabarit de coupe d’onglet|Упор приспособления для резки под ус|510 90 20|wedge
assembly-square|زاوية تثبيت التجميع|Assembly clamping square|Montaj sıkma gönyesi|Équerre de serrage pour assemblage|Угольник для стяжки при сборке|240 240 18|l
sawhorse-leg|رجل حصان النشر|Sawhorse leg blank|Testere sehpası ayak taslağı|Ébauche de pied de tréteau|Заготовка ножки пильных козел|120 720 28|taper
sawhorse-gusset|لوح تقوية حصان النشر|Sawhorse gusset|Testere sehpası takviyesi|Gousset de renfort de tréteau|Косынка пильных козел|455 230 18|trap
clamp-rack|دعامة حامل الملازم|Clamp rack bracket|İşkence askısı konsolu|Console de râtelier à serre-joints|Кронштейн стойки для струбцин|235 185 22|triangle
router-base|قاعدة دليل الفريزة|Router guide base blank|Freze kılavuz tabanı taslağı|Ébauche de semelle de guidage de défonceuse|Заготовка направляющей подошвы фрезера|290 225 12|clip
contour-gauge|قالب فحص التقوس|Curvature checking gauge|Eğrilik kontrol mastarı|Gabarit de contrôle de courbure|Шаблон для проверки кривизны|315 90 12|rocker
joint-key|مفتاح تعشيق فراشة|Butterfly joint key|Kelebek geçme takozu|Clé d’assemblage papillon|Шпонка «бабочка»|90 55 12|butterfly
upholstery
seat-foam|إسفنج مقعد مقصوص الزوايا|Clipped seat foam|Köşeleri kırpılmış oturak süngeri|Mousse d’assise à pans coupés|Поролон сиденья со срезанными углами|570 525 110|clip
arm-foam|إسفنج جانب الذراع|Arm profile foam|Kolçak profil süngeri|Mousse profilée d’accotoir|Профильный поролон подлокотника|675 245 50|wing
back-foam|إسفنج مسند الظهر|Back cushion foam|Sırt minderi süngeri|Mousse de coussin de dossier|Поролон подушки спинки|565 415 85|trap
lumbar-pad|وسادة دعم أسفل الظهر|Lumbar pad core|Bel minderi iç dolgusu|Âme de coussin lombaire|Наполнитель поясничной подушки|420 185 75|arch
shell-batting|حشوة قشرة الظهر|Back shell batting|Sırt kabuğu elyafı|Ouate de coque de dossier|Ватин каркаса спинки|535 470 15|crown
arm-cap|بطانة أعلى المسند|Arm cap pad|Kolçak üst pedi|Garniture supérieure d’accotoir|Мягкая накладка подлокотника|665 155 45|clip
seat-boxing|شريط جوانب وسادة المقعد|Seat cushion boxing strip|Oturak minderi körük şeridi|Bande de plate-bande de coussin d’assise|Боковая полоса чехла подушки сиденья|570 120 5|rect
wing-liner|بطانة جناح البرجير|Wing chair liner|Berjer kulak astarı|Doublure d’oreille de bergère|Подкладка бокового крыла кресла|285 485 12|wing
kick-pleat|قالب ثنية الستارة السفلية|Kick pleat cutting blank|Etek pili kesim parçası|Pièce à couper pour pli creux de jupe|Выкройка встречной складки мебельной юбки|185 210 4|rect
bolster-end|طرف وسادة أسطوانية|Bolster end pad|Silindir yastık uç pedi|Garniture d’extrémité de traversin|Торцевая прокладка валика|170 170 20|ellipse
headrest-pad|نواة مسند الرأس|Headrest foam core|Başlık sünger dolgusu|Âme en mousse d’appuie-tête|Поролоновая основа подголовника|370 180 65|saddle
`.trim().split('\n');
export const catalog=[];
let currentGroup;
for(const row of rows){
  if(!row.includes('|')){currentGroup=row;continue;}
  const [id,ar,en,tr,fr,ru,dimensions,profile]=row.split('|');
  const [width,height,thickness]=dimensions.split(' ').map(Number);
  catalog.push({id,group:currentGroup,name:{ar,en,tr,fr,ru},width,height,thickness,profile});
}
const byId=new Map(catalog.map(part=>[part.id,part]));
const fold=text=>String(text).toLowerCase().normalize('NFKD').replace(/ı/g,'i').replace(/\p{M}/gu,'').replace(/ـ/g,'').replace(/ى/g,'ي');
const index=catalog.map(entry=>fold([entry.id,...Object.values(entry.name),...Object.values(groups[entry.group])].join(' ')));
export function searchParts(query='',group=''){
  const tokens=fold(query).trim().split(/\s+/).filter(Boolean);
  return catalog.filter((part,i)=>(!group||part.group===group)&&tokens.every(token=>index[i].includes(token)));
}
export function createCatalogPart(id,dimensions={},language='ar'){
  const entry=byId.get(id);if(!entry)throw new RangeError('Unknown part');
  const {width=entry.width,height=entry.height,thickness=entry.thickness}=dimensions;
  if(![width,height,thickness].every(value=>Number.isFinite(value)&&value>0&&value<=100000))throw new RangeError('Invalid dimensions');
  const part={id:globalThis.crypto.randomUUID(),name:entry.name[language]||entry.name.en,x:0,y:0,quantity:1,material:'',thickness};
  if(entry.profile==='rect')return {...part,type:'panel',width,height};
  const raw=entry.profile==='ellipse'?Array.from({length:64},(_,i)=>[Math.cos(i*Math.PI/32),Math.sin(i*Math.PI/32)]):
    profiles[entry.profile].split(' ').map(pair=>pair.split(',').map(Number));
  const xs=raw.map(p=>p[0]),ys=raw.map(p=>p[1]),minX=Math.min(...xs),minY=Math.min(...ys);
  const sx=width/(Math.max(...xs)-minX),sy=height/(Math.max(...ys)-minY);
  return {...part,type:'outline',points:raw.map(([x,y])=>[(x-minX)*sx,(y-minY)*sy])};
}
