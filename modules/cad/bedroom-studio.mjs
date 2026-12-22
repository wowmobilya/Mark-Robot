import {zikon808} from './bedroom-joinery.mjs?v=592';
import {staraxLift} from './bedroom-starax-lift.mjs?v=585';
import {starwoodSametListing} from './bedroom-runner-catalog.mjs?v=585';
import {createWardrobeMotion} from './bedroom-motion.mjs?v=596';
import {atticLowLimit} from './bedroom-attic.mjs?v=592';
import {baySelectionFace,drawSelectionElevation,liveBaySelection} from './bedroom-selection.mjs?v=596';
import {allDoorsConflict,doorConflict} from './bedroom-door-clearance.mjs?v=595';
import {mountWardrobeSheet} from './bedroom-sheet.mjs?v=595';
import {mountWardrobeScrollTools} from './bedroom-scroll-tools.mjs?v=567';
import {createLayoutAssist,matchBayLighting,measureBay} from './bedroom-layout-assist.mjs?v=595';
import {mountBayFit} from './bedroom-bay-fit.mjs?v=595';
import {mountWardrobeCutCards,wardrobeCutCardsTitle} from './bedroom-cut-cards.mjs?v=595';
import {wardrobeShopPlan} from './bedroom-shop-plan.mjs?v=595';
import {gridModuleLayouts,resolveWardrobeStations} from './bedroom-module-library.mjs?v=555';
import {wardrobeCardArt} from './bedroom-card-art.mjs?v=555';
import {mountWardrobeCapacityReport} from './bedroom-capacity-report.mjs?v=596';
import {wardrobeGallerySpec} from './bedroom-showroom.mjs?v=596';
import {wardrobeRoomPresets} from './bedroom-room-presets.mjs?v=551';
import {createWardrobeWalk} from './bedroom-walk.mjs?v=538';
import {mountWardrobeTypePicker} from './bedroom-type-picker.mjs?v=596';
import {defaultReturnWing,returnSpec,assembleConfiguredWardrobe,buildConfiguredWardrobeRuns,buildConfiguredHardware,locateWardrobeBay,cornerClearance,validateConfiguredPartCount} from './bedroom-corner.mjs?v=595';
import {drawWardrobePlan} from './bedroom-plan.mjs?v=595';
import {mountWardrobePalettes} from './bedroom-palettes.mjs?v=555';
import {drawWardrobeElevation,drawWardrobeDimensions} from './bedroom-viewport.mjs?v=591';
import {wardrobeBackDecors} from './bedroom-back-decors.mjs?v=591';
import {supplierFinishes,supplierNames} from './bedroom-suppliers.mjs?v=555';
import {wardrobeLiftSite,buildWardrobe, defaultWardrobe, wardrobeLimits, wardrobeFinishes,wardrobeBackFinishes,defaultWardrobeBackFinish,wardrobeLightMounts,wardrobePlinth,wardrobeLedTemperatures} from './bedroom-wardrobe.mjs?v=595';
import {availableRunnerDepth} from './bedroom-fitting-assist.mjs?v=595';
import {smartSlideRunners} from './bedroom-concealed-runner.mjs?v=595';
import {sametRunners,screwHinge,frameHinge} from './bedroom-hardware.mjs?v=595';
import {ayderShelfPin,mesanShelfPin,symShelfPin} from './bedroom-shelf-pin.mjs?v=591';
import {mountWardrobeTurkishManuals} from './bedroom-turkish-manuals.mjs?v=591';
import {mountWardrobeFittingCards,mountWardrobeFittingNavigator} from './bedroom-fitting-cards.mjs?v=591';
import {fittingInspectionTargets,mountedHingeLinks,referenceHingeParts,sametPreviewMembers} from './bedroom-fitting-inspection.mjs?v=595';
import {hafeleRailSocket,ovalRail,wardrobeRailSockets} from './bedroom-rail-socket.mjs?v=587';
import {planWardrobeFittings,resolveWardrobeFittings,setWardrobeFittingMode,wardrobeFittingMode} from './bedroom-fitting-assist.mjs?v=595';
import {wardrobeStockGuide,wardrobeFittingGuide} from './bedroom-stock-guide.mjs?v=570';
import {wardrobeAssemblyOrder} from './bedroom-assembly-order.mjs?v=592';
import {inspectBay,wardrobeModels} from './bedroom-models.mjs?v=595';
import {mountWardrobePhoto} from './bedroom-photo.mjs?v=813';
import {mountWardrobeVideo} from './bedroom-video.mjs?v=598';
import {mountWardrobeFiles,cleanRoomColors} from './bedroom-design-file.mjs?v=599';
import {rigidTransform} from '../../cad-face-sketch.mjs?v=350';
import {createSeatingPreview} from '../../cad-seating-preview.mjs?v=596';

import {backSegmentation,backShoulder,canUseRearRebate,defaultRearGroove,defaultRearRebate,startWithFittedBack,wardrobeBackThickness,resizeBackThickness,validBackMachining} from './bedroom-rebate.mjs?v=592';

const captions = {
  backMount:['Back construction','تركيب الظهر','Arkalık montajı','Montage du dos','Монтаж задней стенки'],
  backApplied:['Overlay back','ظهر فوق الحواف','Bindirme arkalık','Dos en applique','Накладная стенка'],
  backRebated:['Recessed exterior back','ظهر خارجي غاطس','Dıştan oturan lambalı arkalık','Dos extérieur en feuillure','Наружная стенка в четверть'],
  backGrooved:['Internal grooved back','ظهر داخلي في مجرى','İçten kanallı arkalık','Dos intérieur en rainure','Внутренняя стенка в паз'],
  backGauge:['Back sheet thickness','سماكة لوح الظهر','Arkalık kalınlığı','Épaisseur du dos','Толщина задней стенки'],
  paintedBack:['Painted back · manufacturer catalogue','ديكور ظهر مطلي · كتالوج الشركة','Boyalı arkalık · üretici kataloğu','Dos peint · catalogue du fabricant','Окрашенная панель · каталог производителя'],
  backSwatchHint:['Indicative colour. Confirm the selected thickness and finish with the supplier.','اللون تقريبي. تأكّد من توفر السماكة والتشطيب المحددين لدى المورّد.','Renk yaklaşıktır. Seçilen kalınlık ve yüzeyi tedarikçiden doğrulayın.','Teinte indicative. Vérifier l’épaisseur et la finition choisies auprès du fournisseur.','Цвет ориентировочный. Уточните доступную толщину и отделку у поставщика.'],
  grooveWidth:['Groove width (mm)','عرض المجرى (مم)','Kanal genişliği (mm)','Largeur de la rainure (mm)','Ширина паза (мм)'],
  grooveDepth:['Depth into panel (mm)','عمق المجرى داخل اللوح (مم)','Levha içine kanal derinliği (mm)','Profondeur dans le panneau (mm)','Глубина в плите (мм)'],
  grooveLand:['Rear edge to start of groove (mm)','من الحافة الخلفية إلى بداية المجرى (مم)','Arka kenardan kanal başlangıcına (mm)','Du chant arrière au début de la rainure (mm)','От задней кромки до начала паза (мм)'],
  grooveHint:['Slide the back into the groove before closing the frame.','أدخل الظهر في المجرى قبل إغلاق الهيكل.','Gövdeyi kapatmadan önce arkalığı kanala sürün.','Glisser le dos dans la rainure avant de fermer le caisson.','Вставьте стенку в пазы до замыкания корпуса.'],
  grooveShallow:['Increase cabinet depth to use the standard groove.','زِد عمق الخزانة لإتاحة المجرى القياسي.','Standart kanal için dolap derinliğini artırın.','Augmentez la profondeur du caisson pour la rainure standard.','Увеличьте глубину корпуса для стандартного паза.'],
  backRecess:['Depth from rear edge (mm)','عمق التفريز من الحافة الخلفية (مم)','Arka kenardan derinlik (mm)','Profondeur depuis le chant arrière (mm)','Глубина от задней кромки (мм)'],
  backOverlap:['Seat width into panel (mm)','عرض استناد الظهر داخل اللوح (مم)','Levha içine oturma payı (mm)','Largeur d’appui dans le panneau (mm)','Ширина опоры в плите (мм)'],
  backDivision:['Back sheet layout','تقسيم ألواح الظهر','Arkalık bölümlendirme','Découpe du dos','Деление задней стенки'],
  splitAuto:['At each support','عند كل دعامة','Her dikmede','À chaque montant','По стойкам'],
  splitSingle:['One sheet','لوح واحد','Tek levha','Un panneau','Один лист'],
  splitManual:['Choose quantity','اختيار العدد','Adet seç','Choisir la quantité','Выбрать количество'],
  splitCount:['Sheets per wall','الألواح لكل جدار','Duvar başına levha','Panneaux par mur','Листов на стену'],
  splitClearance:['Gap between sheets','الفراغ بين الألواح','Levhalar arası boşluk','Jeu entre panneaux','Зазор между листами'],
  splitResult:['Installed sheets','الألواح المركّبة','Takılı levhalar','Panneaux installés','Установленные листы'],
  backSeatHint:['Entry into the side panel','دخول الظهر في الجنب','Yan levhaya giriş','Appui dans le côté','Заход в боковину'],
  backInset:['Rear face inset','تراجع وجه الظهر عن الحافة','Arka yüzün içeride kaldığı mesafe','Retrait de la face arrière','Отступ задней поверхности'],
  backUnsupported:['A rectangular back is required for this rebate.','هذا التفريز متاح للظهر المستطيل.','Bu lamba için dikdörtgen arkalık gerekir.','Cette feuillure nécessite un dos rectangulaire.','Для этой четверти нужна прямоугольная задняя стенка.'],
  backThicknessInvalid:['This sheet does not fit the current machining. Adjust the recess or groove clearance first.','هذه السماكة لا تلائم التفريز الحالي. عدّل عمق التفريز أو فراغ المجرى أولاً.','Bu kalınlık mevcut işlemeye uymaz. Önce lamba derinliğini veya kanal boşluğunu ayarlayın.','Cette épaisseur ne convient pas à l’usinage actuel. Ajuster la feuillure ou le jeu de la rainure.','Толщина не подходит к текущей обработке. Сначала измените четверть или зазор паза.'],
  backInvalid:['The previous measurement was restored. Check the recess depth and side thickness.','أعدنا القياس السابق. راجع عمق التفريز وسماكة الجنب.','Önceki ölçü geri yüklendi. Lamba derinliğini ve yan kalınlığını kontrol edin.','La cote précédente a été rétablie. Vérifiez la profondeur et l’épaisseur du côté.','Восстановлен предыдущий размер. Проверьте глубину и толщину боковины.'],
  contents:['Wardrobe contents','أغراض الخزانة','Dolap içeriği','Contenu du dressing','Наполнение шкафа'],
  contentsShow:['Show what fits','اعرض الأغراض التي تسعها الخزانة','Sığan eşyaları göster','Afficher les objets qui rentrent','Показать подходящие вещи'],
  contentsHide:['Empty wardrobe','خزانة فارغة','Boş dolap','Dressing vide','Пустой шкаф'],
  chooseRoom:['Choose a room','اختر الغرفة','Oda seç','Choisir une pièce','Выбрать комнату'],
  roomColors:['Room colours','ألوان الغرفة','Oda renkleri','Couleurs de la pièce','Цвета комнаты'],
  automaticRoom:['Automatic','تلقائي','Otomatik','Automatique','Автоматически'],
  manualRoom:['Manual','يدوي','Manuel','Manuel','Вручную'],
  roomWallPaint:['Wall paint','دهان الجدران','Duvar boyası','Peinture des murs','Цвет стен'],
  roomFloorTone:['Floor colour','لون الأرضية','Zemin rengi','Teinte du sol','Цвет пола'],
  roomCeiling:['Ceiling colour','لون السقف','Tavan rengi','Teinte du plafond','Цвет потолка'],
  roomLighting:['Room lighting','إضاءة الغرفة','Oda aydınlatması','Éclairage de la pièce','Освещение комнаты'],
  matchesCabinet:['Adapts to your finish','تتناسق مع لون الخزانة','Dolap rengine uyum sağlar','S’accorde à votre finition','Подстраивается под отделку'],
  day:['Day','نهار','Gündüz','Jour','День'],
  night:['Night','ليل','Gece','Nuit','Ночь'],
  closeRooms:['Close','إغلاق','Kapat','Fermer','Закрыть'],
  title: ['Wardrobe designer','مصمّم خزائن الملابس','Gardırop tasarımcısı','Créateur de dressing','Конструктор шкафов'],
  dimensionsTool: ['Show dimensions','عرض المقاسات','Ölçüleri göster','Afficher les cotes','Показать размеры'],
  units: ['Display unit','وحدة القياس','Ölçü birimi','Unité','Единица измерения'],
  leafLeft:['Left leaf','الضلفة اليسرى','Sol kapak','Vantail gauche','Левая створка'],
  leafRight:['Right leaf','الضلفة اليمنى','Sağ kapak','Vantail droit','Правая створка'],
  singleLeaf:['Door material','خامة الباب','Kapak malzemesi','Matériau de porte','Материал двери'],
  doorConfiguration:['Door configuration','تكوين الأبواب','Kapak düzeni','Configuration des portes','Конфигурация дверей'],
  doorSurfaces:['Door material','خامة الأبواب','Kapak malzemesi','Matériau des portes','Материал дверей'],
  woodFrontSurface:['Wood door surface','سطح الباب الخشبي','Ahşap kapak yüzeyi','Surface de la porte en bois','Поверхность деревянной двери'],
  plainFront:['Smooth','أملس','Düz','Lisse','Гладкая'],
  ribbedFront:['Fluted','مضلّع','Yivli','Cannelée','Рифлёная'],
  noDoors:['Open compartment','خانة مفتوحة','Açık bölme','Module ouvert','Открытая секция'],
  singleDoor:['Single door','ضلفة واحدة','Tek kapak','Une porte','Одна дверь'],
  doubleDoors:['Double doors','ضلفتان','Çift kapak','Deux portes','Две двери'],
  chooseDoor:['Choose a door in Door configuration to select its material.','اختر عدد الضلف من تكوين الأبواب لتحديد خامتها.','Malzeme seçmek için Kapak düzeni bölümünden kapak ekleyin.','Ajoutez une porte dans Configuration des portes pour choisir son matériau.','Добавьте дверь в разделе конфигурации, чтобы выбрать её материал.'],
  hingeSide:['Hinge side','جهة المفصلات','Menteşe tarafı','Côté des charnières','Сторона петель'],
  designName:['Design name','اسم التصميم','Tasarım adı','Nom du projet','Название проекта'],
  mirror:['Mirror','مرآة','Ayna','Miroir','Зеркало'],
  mirrorDoor:['Remove this wood hinge drilling pattern from the mirror front, or select a wood leaf.','ألغِ تثقيب المفصلة الخشبية عن واجهة المرآة، أو اختر ضلفة خشبية.','Ayna kapakta ahşap menteşe delik şemasını kaldırın veya ahşap kapak seçin.','Retirez ce perçage pour bois du miroir, ou choisissez un vantail en bois.','Уберите схему сверления для дерева с зеркального фасада или выберите деревянную створку.'],
  wood:['Wood','خشب','Ahşap','Bois','Дерево'],
  cabinetBase:['Cabinet base','أرضية الخزانة','Dolap tabanı','Base du dressing','Основание шкафа'],
  baseStraight:['Straight base','قاعدة مستقيمة','Düz taban','Base droite','Прямое основание'],
  baseRecessed:['Recessed plinth','كاصة راجعة','Geri çekilmiş baza','Socle en retrait','Утопленный цоколь'],
  aluminium:['Solid aluminium','ألمنيوم مصمت','Dolu alüminyum','Aluminium plein','Сплошной алюминий'],
  'smoked-glass':['Smoked glass · aluminium frame','زجاج دخاني بإطار ألمنيوم','Alüminyum çerçeveli füme cam','Verre fumé · cadre aluminium','Дымчатое стекло в алюминиевой раме'],
  noDoorsAll:['Remove doors from all compartments','بلا أبواب لكل الخانات','Tüm bölmelerin kapaklarını kaldır','Retirer toutes les portes','Убрать двери во всех секциях'],
  previewDoor:['Open or close this compartment','افتح أو أغلق أبواب الخانة','Bölme kapaklarını aç veya kapat','Ouvrir ou fermer les portes du module','Открыть или закрыть двери секции'],
  led:['Interior LED lighting','إنارة LED داخلية','İç LED aydınlatma','Éclairage LED intérieur','Внутренняя LED-подсветка'],
  layoutTab:['Layout','التوزيع','Düzen','Modules','Секции'],
  chooseLayout:['Select interior layout','اختر التوزيع الداخلي','İç düzeni seç','Choisir l’aménagement intérieur','Выберите наполнение секции'],
  person:['Show scale person','إظهار شخص للمقياس','Ölçek kişisini göster','Afficher la personne de référence','Показать человека для масштаба'],
  personHeight:['Height (cm)','طول الشخص (سم)','Boy (cm)','Taille (cm)','Рост (см)'],
  personSide:['Position','الموضع','Konum','Position','Положение'],
  personLeft:['Left','يسار','Sol','Gauche','Слева'],personRight:['Right','يمين','Sağ','Droite','Справа'],
  personPlay:['Animate face','تحريك الوجه','Yüzü hareketlendir','Animer le visage','Оживить лицо'],
  personPause:['Pause face motion','إيقاف حركة الوجه','Yüz hareketini duraklat','Figer le visage','Приостановить мимику'],
  personOpen:['Ask him to open the door','اطلب منه فتح الباب','Kapağı açmasını iste','Lui demander d’ouvrir la porte','Попросить открыть дверцу'],
  personOpening:['Opening the door…','عم يفتح الباب…','Kapak açılıyor…','Ouverture en cours…','Открываем дверцу…'],
  personNoClosed:['There are no closed doors on this run.','كل أبواب هذا الجناح مفتوحة أو أُزيلت.','Bu kolda kapalı kapak yok.','Ce côté ne comporte aucune porte fermée.','На этой стороне нет закрытых дверец.'],
  personOutOfReach:['No handle is within reach in this configuration.','لا يوجد مقبض يمكن للشخص الوصول إليه بهذا الترتيب.','Bu düzende erişilebilir kulp yok.','Aucune poignée accessible dans cette configuration.','В этой конфигурации нет доступной ручки.'],
  personError:['The person could not be loaded.','تعذّر تحميل مجسّم الشخص.','Kişi modeli yüklenemedi.','Impossible de charger la personne.','Не удалось загрузить модель человека.'],
  previousStep:['Previous','السابق','Önceki','Précédent','Назад'],
  nextStep:['Next','التالي','Sonraki','Suivant','Далее'],
  designSteps:['Design steps','خطوات التصميم','Tasarım adımları','Étapes du projet','Этапы проекта'],
  manualLayout:['Compartment adjustments','ضبط الخانة','Bölme ayarları','Réglages du module','Настройки секции'],
  layoutActions:['Layout tools','أدوات التوزيع','Düzen araçları','Outils d’aménagement','Инструменты наполнения'],
  designFiles:['Design files','ملفات التصميم','Tasarım dosyaları','Fichiers de conception','Файлы проекта'],
  previewPhotos:['Preview photos','صور المعاينة','Önizleme fotoğrafları','Photos de présentation','Снимки проекта'],
  production:['Production line','خط الإنتاج','Üretim hattı','Ligne de production','Производственная линия'],
  factoryTour:['Factory tour','جولة خط الإنتاج','Üretim hattı turu','Visite de la ligne','Обзор линии'],
  tourStations:['Explore the stages in 3D','استعرض مراحل تصنيع خزانتك بثلاثة أبعاد','Üretim aşamalarını 3B inceleyin','Voir les étapes en 3D','Этапы изготовления в 3D'],
  sawList:['Saw cut list','قائمة قص المنشار','Ebatlama listesi','Liste de débit','Карта раскроя'],
  sawFormat:['Turkish CSV for cut optimisation','ملف CSV تركي لبرنامج تحسين القص','Kesim optimizasyonu için Türkçe CSV','CSV turc pour optimiser le débit','Турецкий CSV для оптимизации раскроя'],
  nestPreview:['Position the panels on the sheet','عاين ترتيب القطع على اللوح','Parçaları levha üzerinde yerleştirin','Placer les pièces sur la plaque','Разместить детали на листе'],
  camArchive:['CAM DXFs and assembly files','رسومات DXF لبرنامج CAM وملفات التجميع','CAM için DXF ve montaj dosyaları','DXF pour FAO et fichiers de montage','DXF для CAM и файлы сборки'],
  assemblyParts:['Inspect the installed fittings','راجع العُدّة المركّبة في الخزانة','Takılı bağlantı elemanlarını inceleyin','Examiner les ferrures montées','Посмотреть установленную фурнитуру'],
  cameraOptions:['Camera and lighting','الكاميرا والإضاءة','Kamera ve ışık','Caméra et lumière','Камера и освещение'],
  scene:['Scene','المشهد','Sahne','Scène','Сцена'],roomScene:['Room','غرفة','Oda','Pièce','Комната'],
  tour:['Room tour','جولة بالغرفة','Oda turu','Visiter la pièce','Обзор комнаты'],
  shape:['Wardrobe type','شكل الخزانة','Dolap tipi','Forme du dressing','Форма шкафа'],
  straight:['Straight','مستقيمة','Düz','Droit','Прямой'],corner:['Corner · L','زاوية L','Köşe · L','En L','Угловой · L'],
  mainWall:['Main wall','الجدار الأول','Ana duvar','Mur principal','Первая стена'],
  returnWall:['Side wall','الجدار الثاني','Yan duvar','Mur latéral','Вторая стена'],
  floorPlan:['Floor plan','المسقط العلوي','Üst görünüş','Vue en plan','Вид сверху'],
  partLimit:['This design exceeds 256 parts. Reduce shelves, bays or drawers on either wall.','تجاوز التصميم ٢٥٦ قطعة. قلّل عدد الرفوف أو الخانات أو الأدراج على أحد الجدارين.','Tasarım 256 parçayı aşıyor. Raf, bölme veya çekmece sayısını azaltın.','Ce projet dépasse 256 pièces. Réduisez le nombre de tablettes, de modules ou de tiroirs.','В проекте больше 256 деталей. Уменьшите число полок, секций или ящиков.'],
  endTour:['Back to wardrobe','العودة للخزانة','Dolaba dön','Revoir le dressing','К шкафу'],
  turnLeft:['Turn left','التفت يسارًا','Sola dön','Tourner à gauche','Поворот влево'],
  turnRight:['Turn right','التفت يمينًا','Sağa dön','Tourner à droite','Поворот вправо'],
  forward:['Step forward','تقدّم','İleri','Avancer','Вперёд'],
  backward:['Step back','تراجع','Geri','Reculer','Назад'],
  orbitHelp:['Drag with one finger to orbit. Slide two fingers to pan, or pinch to zoom. Tap visible hardware for a closer look.','لفّ بإصبع واحد. حرّك بإصبعين في أي اتجاه، وباعد بينهما للتكبير. المس قطعة عُدّة ظاهرة لتراها عن قرب.','Tek parmakla döndürün. İki parmakla kaydırın veya parmaklarınızı açıp kapatarak yakınlaştırın. Görünür donanıma dokunarak inceleyin.','Pivotez avec un doigt. Déplacez la vue avec deux doigts et pincez pour zoomer. Touchez une ferrure visible pour la voir de près.','Поворачивайте одним пальцем. Двумя сдвигайте вид, разведите их для увеличения. Коснитесь видимой фурнитуры, чтобы рассмотреть её.'],
  tourHint:['Drag to look around. Use the arrows to turn or walk.','اسحب لتلتفت حولك، واستخدم الأسهم للدوران أو المشي.','Etrafa bakmak için sürükleyin. Oklarla dönün veya yürüyün.','Faites glisser pour regarder autour de vous. Les flèches permettent de tourner et de marcher.','Проведите по экрану для обзора. Стрелки позволяют поворачивать и идти.'],
  pinnedFixing:['Retaining screw · check size on sample','برغي قاعدة الدبوس · طابق المقاس مع العينة','Pimli flanş vidası · numuneden ölçün','Vis du support à tourillon · vérifier sur pièce','Винт держателя со штифтом · сверить по образцу'],
  socketGauge:['This pinned socket needs side panels at least 16 mm thick.','تحتاج القاعدة ذات الدبوس إلى لوح جانبي سماكته ١٦ مم على الأقل.','Pimli flanş en az 16 mm yan panel gerektirir.','Ce support à tourillon demande un panneau latéral de 16 mm minimum.','Для держателя со штифтом нужна боковина от 16 мм.'],
  sleeveComparison:['Compare sleeve dimensions. Check thread and retention on a sample.','لمقارنة مقاس الجلبة. افحص سنّ البرغي وثباته على عيّنة.','Dübel ölçülerini karşılaştırın. Vida dişini ve tutuşunu numunede kontrol edin.','Comparez les dimensions. Vérifiez le filetage et la tenue sur un échantillon.','Сравните размеры. Проверьте резьбу и удержание на образце.'],
  socketChoice:['Rail end supports','قاعدتا قضيب التعليق','Askı borusu flanşları','Supports de tringle','Держатели штанги'],
  socketScrew:['Two screws','برغيان لكل قاعدة','İki vidalı','Deux vis','Два винта'],
  socketPeg:['Integral pin + screw','دبوس مدمج وبرغي','Pim ve vida','Tourillon et vis','Штифт и винт'],
  pinPlastic:['White plastic shelf support','حامل رف بلاستيكي أبيض','Beyaz plastik raf pimi','Taquet en plastique blanc','Белый пластиковый полкодержатель'],
  pinWhiteCap:['Pin with white cap','دبوس رف برأس أبيض','Beyaz başlı metal raf pimi','Taquet à embout blanc','Полкодержатель с белым колпачком'],
  pinSymMeasure:['Measure the stem diameter, insertion depth and seat on a sample before drilling.','قبل الحفر، قِس قطر ساق الدبوس وطول دخوله في اللوح وارتفاع مسند الرف على عيّنة.','Delmeden önce numunede pim çapını, gömme derinliğini ve raf oturma yüksekliğini ölçün.','Avant perçage, mesurez sur un échantillon le diamètre, la profondeur et la hauteur d’appui.','Перед сверлением измерьте на образце диаметр, глубину посадки и высоту опоры.'],
  pinMeasure:['Ø5 mm peg. Measure the insertion depth on a sample before drilling.','قطر الدبوس ٥ مم. قِس طول الجزء الداخل في اللوح على عيّنة قبل الحفر.','Pim çapı 5 mm. Delmeden önce numunede gömme derinliğini ölçün.','Tige Ø5 mm. Mesurez la profondeur sur un échantillon avant perçage.','Штифт Ø5 мм. Перед сверлением измерьте посадку на образце.'],
  actualSleeve:['Plastic insert · body Ø7.8 × 10 mm · bore Ø8 mm','جلبة بلاستيك · الجسم ٧٫٨ × ١٠ مم · قطر الحفر ٨ مم','Plastik dübel · gövde Ø7,8 × 10 mm · delik Ø8 mm','Douille plastique · corps Ø7,8 × 10 mm · perçage Ø8 mm','Пластиковая втулка · корпус Ø7,8 × 10 мм · отверстие Ø8 мм'],
  rodType:['Clothes hanging system','نظام تعليق الملابس','Giysi askı sistemi','Système de penderie','Система для одежды'],
  fixedRod:['Fixed oval rail','قضيب بيضاوي ثابت','Sabit oval boru','Tringle ovale fixe','Стационарная штанга'],
  pullDown:['Pull-down rail','علاقة تنزل بالمقبض','Asansörlü askı','Penderie relevable','Пантограф'],
  liftLight:['Choose overhead lighting to leave room for the side brackets.','اختر الإنارة العلوية لتترك مكاناً للقاعدتين الجانبيتين.','Yan bağlantılara yer açmak için üst aydınlatmayı seçin.','Choisissez un éclairage supérieur pour dégager les supports latéraux.','Выберите верхнее освещение, чтобы освободить место для боковых креплений.'],
  liftFit:['Open bay · clear width 850–1150 mm, depth ≥320 mm, height ≥925 mm. Leave room in front to lower the handle.','للخانة المفتوحة: عرض صافٍ 85–115 سم، عمق 32 سم على الأقل، وارتفاع فارغ 92.5 سم. اترك مساحة أمام الخزانة لنزول المقبض.','Açık bölme: net genişlik 85–115 cm, derinlik en az 32 cm, yükseklik 92,5 cm. Kolu indirmek için önünü boş bırakın.','Niche ouverte : largeur libre 85–115 cm, profondeur 32 cm minimum et hauteur 92,5 cm. Dégagez l’avant pour abaisser la poignée.','Открытая секция: ширина 85–115 см, глубина от 32 см, высота от 92,5 см. Оставьте место перед секцией для ручки.'],
  liftPaused:['Lift does not fit this layout.','الرافعة لا تناسب التوزيع الحالي.','Asansör bu bölmeye uygun değil.','La penderie ne convient pas à cette niche.','Пантограф не подходит к этой секции.'],
  shelfAssembly:['Shelf construction','طريقة تركيب الرفوف','Raf bağlantısı','Montage des tablettes','Крепление полок'],
  atticTopJointReview:['Zikon joins the upright bottoms to the base. The workshop must detail the pitched cap and cleat fixings.','تربط وصلات زيكون أسفل القوائم بالقاعدة. تحدّد الورشة تثبيت السقف المائل ودعاماته.','Zikon dikmelerin alt uçlarını tabana bağlar. Eğimli tavan ve kayıt bağlantılarını atölye belirlemelidir.','Les raccords Zikon fixent le bas des montants au socle. L’atelier doit définir les fixations du dessus incliné et de ses tasseaux.','Стяжки Zikon соединяют низ стоек с основанием. Крепление наклонной крышки и опорных планок определяет мастерская.'],
  shelfSmart:['Automatic','تلقائي','Otomatik','Automatique','Автоматически'],
  shelfLocked:['Fixed','ثابت','Sabit','Fixe','Закреплённые'],
  shelfLoose:['Removable','متحرّك','Sökülebilir','Amovible','Съёмные'],
  shelfDesignHelp:['Automatic fixes a shelf near mid-height in tall bays. Shelves supporting a divider stay fixed.','التلقائي يثبّت رفًا قريبًا من الوسط في الخانة الطويلة. الرف الحامل لفاصل يبقى ثابتًا.','Otomatik, yüksek bölmelerde ortaya yakın bir rafı sabitler. Bölme taşıyan raflar sabit kalır.','Le mode automatique fixe une tablette centrale dans les modules hauts. Les tablettes portant une séparation restent fixes.','Автоматический режим закрепляет полку около середины высокой секции. Полки под перегородкой остаются закреплёнными.'],
  shelfJointReview:['Verify the fixing of structural shelves in the workshop. This geometry or connector has no validated drilling template.','راجع تثبيت الرف الإنشائي في الورشة. توافق قالب الثقوب مع هذا الشكل أو الوصلة يحتاج إلى تحقق.','Taşıyıcı raf bağlantısını atölyede doğrulayın. Bu şekil veya bağlantı için doğrulanmış delik şablonu yok.','Vérifiez la fixation porteuse en atelier. Le gabarit de perçage reste à valider pour cette géométrie ou ferrure.','Проверьте крепёж несущей полки в мастерской. Для данной геометрии или стяжки шаблон сверления требует проверки.'],
  shelfStabilityCheck:['Check cabinet bracing and wall fixing at installation.','راجع تدعيم جسم الخزانة وتثبيتها بالحائط عند التركيب.','Montajda gövde rijitliğini ve duvar sabitlemesini kontrol edin.','Vérifiez le contreventement et la fixation murale à la pose.','При установке проверьте жёсткость корпуса и крепление к стене.'],
  fixedShelfKit:['Fix solid shelves with the Zikon kit','تثبيت الرفوف الثابتة بطقم زيكون','Sabit rafları Zikon setiyle bağla','Fixer les tablettes avec le kit Zikon','Крепить стационарные полки комплектом Zikon'],
  shelfSupport:['Removable shelf supports','حوامل الرفوف القابلة للفك','Sökülebilir raf pimleri','Supports de tablettes amovibles','Опоры съёмных полок'],
  rearSeamSupport:['Check the upright behind the back seam and the clearance for the screws.','تحقّق من وجود قائم خلف فاصل الظهر ومن خلوّ مكان البراغي.','Arkalık ekinin arkasındaki dikmeyi ve vida yerlerini kontrol edin.','Vérifier le montant derrière le joint du dos et le passage des vis.','Проверьте стойку за стыком задней стенки и место для шурупов.'],
  rearSeamScrew:['Wide-head back screw','برغي الظهر برأس عريض','Geniş başlı arkalık vidası','Vis de dos à tête large','Шуруп с широкой головкой для задней стенки'],
  rearSeamScrewSetup:['Centre each screw on the marked upright, spanning the seam. Verify the spacing and pilot on a sample of the actual board.','وسّط البرغي على خط التقاء اللوحين فوق القائم، حتى يضغط رأسه على الطرفين. تحقّق من التباعد والثقب التجريبي على عيّنة من اللوح المستخدم.','Vidayı levha ekinde dikmeye ortalayın. Vida aralığını ve ön deliği kullanılacak levhadan bir parçada doğrulayın.','Centrer la vis sur le montant à la jonction des deux dos. Vérifier l’entraxe et l’avant-trou sur une chute du panneau utilisé.','Центрируйте шуруп над стойкой на стыке листов. Проверьте шаг и направляющее отверстие на образце плиты.'],
  shelfPinSetup:['Four Mesan pins per removable shelf. Test the Ø5 × 8.2 mm blind bore on an offcut from the same panel.','أربع دعامات Mesan لكل رف قابل للفك. جرّب الثقب الأعمى Ø5 بعمق 8.2 مم على قصاصة من نفس اللوح.','Her sökülebilir raf için dört Mesan pimi kullanılır. Ø5 × 8,2 mm kör deliği aynı levhanın bir parçasında deneyin.','Quatre taquets Mesan par tablette amovible. Testez le perçage borgne Ø5 × 8,2 mm sur une chute du même panneau.','Четыре опоры Mesan на съёмную полку. Проверьте глухое отверстие Ø5 × 8,2 мм на обрезке той же плиты.'],
  shelfPinFixed:['Fixed Zikon shelves use their own fittings.','رفوف Zikon الثابتة تستخدم طقم تثبيتها الخاص.','Sabit Zikon raflarında kendi bağlantısı kullanılır.','Les tablettes fixes Zikon utilisent leurs propres ferrures.','Стационарные полки Zikon используют собственные крепления.'],
  shelfPinBridge:['Shared shelves spanning a divider need their own structural support.','الرف المشترك فوق الفاصل يحتاج إلى تثبيت إنشائي خاص به.','Bölmeyi aşan ortak raf ayrı bir taşıyıcı ister.','Une tablette traversant une cloison requiert un support structurel distinct.','Для полки над перегородкой нужна отдельная несущая опора.'],
  shelfPinFit:['No clear pin position fits this shelf and panel geometry.','ما في مكان خالٍ مناسب للحوامل بهذا الرف واللوح.','Bu raf ve levhada pimler için uygun boş konum yok.','Aucun emplacement dégagé pour les taquets de cette tablette.','Для опор этой полки нет свободного подходящего места.'],
  shelfPinShape:['This fitting uses rectangular uprights and shelves.','هذا الحامل يحتاج قائمَين ورفّاً مستطيلاً.','Bu pim dikdörtgen raf ve yan levhalar gerektirir.','Ce taquet demande des montants et tablettes rectangulaires.','Эти опоры требуют прямоугольных стоек и полок.'],
  joinery:['Carcass connectors','وصلات جسم الخزانة','Gövde bağlantısı','Assemblage du caisson','Соединители корпуса'],
  joineryCaps:['Show cam caps · Ø18 mm','إظهار أغطية الكامة · قطر 18 مم','Minifiks kapaklarını göster · Ø18 mm','Afficher les caches · Ø18 mm','Показать заглушки · Ø18 мм'],
  joineryAssembly:['Assemble the cabinet','طريقة تجميع الخزانة','Dolap montajı','Montage du caisson','Сборка корпуса'],
  assemblyOrder:['Assembly order for this wardrobe','ترتيب تجميع هذه الخزانة','Bu dolabın montaj sırası','Ordre de montage de cette armoire','Порядок сборки этого шкафа'],
  joineryCam:['Cam','كامة القفل','Eksantrik gövde','Boîtier excentrique','Эксцентрик'],
  joineryBolt:['Threaded connector bolt','برغي الوصلة الملولب','Bağlantı mili','Goujon fileté','Резьбовой шток'],
  joinerySleeve:['Plastic threaded insert','جلبة برغي بلاستيكية','Plastik dişli kovan','Insert fileté en plastique','Пластиковая резьбовая втулка'],
  joineryCap:['Cam cover cap','غطاء الكامة','Minifiks kapağı','Cache de l’excentrique','Заглушка эксцентрика'],
  joineryFit:['Use the drilling datums for each panel. Install the cams with their opening toward the edge passage. Seat the plastic insert in the mating panel and screw in the connector bolt.','اتّبع مراجع التثقيب لكل لوح. وجّه فتحة الكامة نحو ثقب الحافة. ركّب الجلبة البلاستيكية في اللوح المقابل وثبّت برغي الوصلة فيها.','Her panelin delme referansını izleyin. Eksantriğin ağzını kenar deliğine yöneltin. Plastik kovanı karşı panele oturtup bağlantı milini vidalayın.','Respectez les origines de perçage de chaque panneau. Orientez l’ouverture de l’excentrique face au perçage de chant. Posez l’insert en plastique dans le panneau opposé et vissez le goujon.','Соблюдайте базы сверления каждого щита. Поверните проём эксцентрика к отверстию в кромке. Вставьте пластиковую втулку в ответный щит и ввинтите шток.'],
  joineryLock:['Bring the panels together, then tighten the cams by hand with a screwdriver. Fit the caps after the joints close.','ضمّ الألواح، ثم أدر الكامات بمفك يدوي حتى تنغلق الوصلات. ركّب الأغطية في النهاية.','Panelleri birleştirin, ardından eksantrikleri tornavidayla elle sıkın. Birleşimler kapandıktan sonra kapakları takın.','Rapprochez les panneaux, puis serrez les excentriques à la main au tournevis. Posez les caches une fois les assemblages fermés.','Соедините щиты и затяните эксцентрики ручной отвёрткой. Установите заглушки после смыкания стыков.'],
  joineryTrial:['Check the supplied fittings on a scrap of the same 18 mm stock and trial-assemble one joint before machining the cabinet.','تحقّق من العتاد المورّد على قصاصة من اللوح نفسه بسماكة 18 مم، وجرّب تجميع وصلة قبل تشغيل الخزانة.','Dolabı işlemeden önce gelen donanımı aynı 18 mm levhanın bir parçasında sınayın ve bir bağlantıyı deneyin.','Avant d’usiner le caisson, vérifiez les ferrures livrées sur une chute du même panneau de 18 mm et testez un assemblage.','Перед обработкой корпуса проверьте комплект на обрезке того же щита 18 мм и соберите пробный стык.'],
  joineryTableBase:['The 5 × 50 mm screw from the Zikon 810 reference fastens the table legs to their base.','برغي 5 × 50 مم في مرجع زيكون 810 يثبّت أرجل الطاولة بقاعدتها.','Zikon 810 referansındaki 5 × 50 mm vida masa ayaklarını tabana bağlar.','La vis de 5 × 50 mm du dossier Zikon 810 fixe les pieds de table à leur base.','Винт 5 × 50 мм из проекта Zikon 810 крепит ножки стола к основанию.'],
  joineryMap:['Joint locations per panel (mm)','مواقع الوصلات لكل لوح (مم)','Panel bazında bağlantı konumları (mm)','Emplacements des assemblages par panneau (mm)','Координаты соединений по щитам (мм)'],
  joineryFront:['Front','أمام','Ön','Avant','Спереди'],
  joineryRear:['Rear','خلف','Arka','Arrière','Сзади'],
  joineryPassage:['Edge passage','ممر الحافة','Kenar deliği','Passage de chant','Отверстие в кромке'],
  minifixPilot:['Enter the workshop pilot depth (8–16 mm) for the Minifix bolt.','أدخل عمق الثقب المعتمد في الورشة لمسمار Minifix، بين 8 و16 مم.','Minifix mili için atölye kılavuz delik derinliğini girin (8–16 mm).','Saisissez la profondeur de perçage validée pour le goujon Minifix (8–16 mm).','Укажите глубину отверстия для штока Minifix, принятую в мастерской (8–16 мм).'],
  minifixStock:['This Minifix layout requires 18 mm panels.','يتطلب توزيع Minifix ألواحًا بسماكة 18 مم.','Bu Minifix düzeni için 18 mm levha gerekir.','Cet assemblage Minifix nécessite des panneaux de 18 mm.','Эта схема Minifix рассчитана на панели толщиной 18 мм.'],
  edgeList:['Edge drilling (mm)','تثقيب الحواف (مم)','Kenar delme (mm)','Perçages de chant (mm)','Сверление кромок (мм)'],
  edge:['Edge','الحافة','Kenar','Chant','Кромка'],
  edgeSetup:['Edge bores require a separate setup. See the per-panel drilling datums in the workshop package.','يحتاج تثقيب الحواف إلى تثبيت منفصل للوح. راجع مرجع القياس لكل لوح في حزمة الورشة.','Kenar delikleri için paneli ayrı bağlayın. Atölye paketindeki panel bazlı delme referanslarına bakın.','Les perçages de chant exigent un montage séparé. Consultez les origines de perçage de chaque panneau dans le dossier atelier.','Для сверления кромок нужна отдельная установка. Базы по каждой панели приведены в комплекте для мастерской.'],
  moreTools:['View tools','أدوات العرض','Görünüm araçları','Outils de vue','Инструменты вида'],
  projection: ['Front elevation','المسقط الأمامي','Ön görünüş','Élévation de face','Вид спереди'],
  details: ['Details','التفاصيل','Detay','Détails','Детали'],
  cabinet: ['Cabinet dimensions','مقاسات الخزانة','Dolap ölçüleri','Dimensions du caisson','Размеры корпуса'],
  models: ['Models','الموديلات','Modeller','Modèles','Модели'],
  item: ['Panel','اللوح','Panel','Panneau','Панель'],
  count: ['Hardware quantity','كمية التجهيزات','Aksesuar adedi','Quantité de ferrures','Количество фурнитуры'],
  issueHinge: ['Check door dimensions and weight for this hinge.','راجع أبعاد الباب ووزنه للمفصلة المحددة.','Menteşe için kapak boyutunu ve ağırlığını kontrol edin.','Vérifiez les dimensions et le poids de la porte.','Проверьте размеры и вес двери.'],
  issueDepth: ['Adjust the cabinet depth to suit the selected runner.','عدّل عمق الخزانة ليتوافق مع السكة.','Dolap derinliğini seçilen raya göre ayarlayın.','Adaptez la profondeur à la coulisse sélectionnée.','Подберите глубину корпуса под направляющую.'],
  issueDoor: ['This runner requires an open compartment.','تتطلب هذه السكة خانة مفتوحة.','Bu ray açık bölme gerektirir.','Cette coulisse exige un compartiment ouvert.','Этим направляющим нужна открытая секция.'],
  issueConflict: ['Two drilling positions conflict. Revise the hardware selection.','يوجد تعارض بين موضعي تثقيب. راجع التجهيزات.','İki delik çakışıyor. Donanımı değiştirin.','Deux perçages interfèrent. Modifiez les ferrures.','Отверстия пересекаются. Измените фурнитуру.'],
  issueMissing: ['The selected fitting requires a matching door or drawer.','يتطلب التجهيز بابًا أو درجًا متوافقًا.','Donanım için uygun kapak veya çekmece gerekir.','La ferrure nécessite une porte ou un tiroir compatible.','Фурнитуре нужна подходящая дверь или ящик.'],
  pilot: ['Workshop pilot depth (mm)','عمق الثقب التجريبي المعتمد في الورشة (مم)','Atölye pilot delik derinliği (mm)','Profondeur de préperçage atelier (mm)','Глубина пилотного отверстия (мм)'],
  pilotHint: ['Enter the pilot depth validated for your screws and board.','أدخل عمق الثقب الذي اختبرته مع البرغي واللوح المستخدمين.','Vida ve levha için doğrulanmış derinliği girin.','Indiquez la profondeur vérifiée pour vos vis et panneaux.','Введите проверенную глубину под ваши винты и плиту.'],
  referenceHinge: ['Illustrative hinge · workshop check','مفصلة توضيحية · تحتاج اعتماد الورشة','Temsili menteşe · atölye onayı','Charnière indicative · à valider','Пример петли · нужна проверка'],
  hingeDrawer: ['Internal drawers need verified hinge clearance.','تتطلب الأدراج الداخلية خلوصًا مؤكّدًا عن المفصلة.','İç çekmece için menteşe boşluğunu doğrulayın.','Vérifiez le dégagement de la charnière pour les tiroirs intérieurs.','Проверьте зазор петли для внутренних ящиков.'],
  hingeFrame: ['Match each leaf · wood / aluminium frame','حسب الضلفة · خشب أو إطار ألمنيوم','Kanada göre · ahşap / alüminyum çerçeve','Par vantail · bois / cadre aluminium','По створке · дерево / алюминиевая рама'],
  framePreparation:['Order the routed 19 mm frame with the hinge supplier’s template and supplied screws.','اطلب الإطار بعرض ١٩ مم بتفريز مطابق لقالب المفصلة واستخدم براغيها المرفقة.','19 mm profili menteşe şablonuna göre frezelenmiş sipariş edin. Takım vidalarını kullanın.','Commander le profilé de 19 mm usiné au gabarit de la charnière avec ses vis.','Закажите профиль 19 мм с фрезеровкой по шаблону петли и комплектными винтами.'],
  hingeScrew: ['Blum 110° · screw-on','Blum ‏110° · تثبيت ببرغيين','Blum 110° · vidalı','Blum 110° · à visser','Blum 110° · на шурупах'],
  hingeScrewTemplate: ['Mark the two cup screws using the hinge. Set pilot depth for the actual board.','علّم موضع البرغيين من المفصلة واضبط عمق الثقب التجريبي حسب اللوح.','İki vidayı menteşeden işaretleyin. Kılavuz delik derinliğini levhaya göre ayarlayın.','Marquez les deux vis du boîtier au gabarit et adaptez les avant-trous au panneau.','Разметьте два шурупа по чашке и подберите глубину направляющих отверстий по плите.'],
  hingeWeight: ['Weigh the finished door before installation.','تحقّق من الوزن الفعلي للباب بعد التشطيب.','Montajdan önce bitmiş kapağı tartın.','Pesez la porte finie avant le montage.','Взвесьте готовую дверь перед монтажом.'],
  runnerFix: ['Fit the front flange and drawer members through the metal with #6 screws.','ثبّت الشفة الأمامية وسكك الدرج عبر المعدن ببراغي رقم 6.','Ön flanşı ve çekmece raylarını metal üzerinden #6 vidalarla sabitleyin.','Fixez la bride avant et les coulisses de tiroir à travers le métal avec des vis nº 6.','Закрепите фланец и детали ящика через металл шурупами № 6.'],
  smartLockRight:['Right lock','القفل الأيمن','Sağ mandal','Verrou droit','Правый замок'],
  smartLockLeft:['Left lock','القفل الأيسر','Sol mandal','Verrou gauche','Левый замок'],
  smartSlideTemplate:['Fit one left and one right SmartLock under the drawer front. Use the SAMET template for the rear hooks and fixing screws.','ركّب قفل SmartLock يمين ويسار أسفل مقدمة الدرج. استخدم قالب SAMET للخطّافين الخلفيين وبراغي التثبيت.','Çekmecenin ön altına sağ ve sol SmartLock mandallarını takın. Arka kancalar ve sabitleme vidaları için SAMET şablonunu kullanın.','Montez les deux verrous SmartLock sous l’avant du tiroir. Utilisez le gabarit SAMET pour les crochets arrière et les vis.','Закрепите левый и правый замки SmartLock под передней частью ящика. Для задних зацепов и крепёжных винтов используйте шаблон SAMET.'],
  sametRunnerTemplate:['Use the fitting sheet for the selected rail and the physical rail as a drilling template.','مقاسات التركيب في ورقة السكة المختارة. تُحدَّد ثقوب التثبيت باستعمال السكة الفعلية.','Seçilen rayın montaj ölçülerini kullanın. Vida yerlerini gerçek ray üzerinden işaretleyin.','Suivez la fiche de la coulisse choisie et utilisez la coulisse comme gabarit.','Используйте монтажный лист выбранной направляющей и саму направляющую как шаблон.'],
  sametRunnerDepth:['Usable depth is too small for this SAMET runner.','العمق الصافي ما بكفّي للسكة المختارة.','Net derinlik bu SAMET rayı için yetersiz.','La profondeur utile est insuffisante pour cette coulisse SAMET.','Недостаточно полезной глубины для этой направляющей SAMET.'],
  sametAvailable:['Available','المتاح','Mevcut','Disponible','Доступно'],
  sametRequired:['Required','المطلوب','Gerekli','Requis','Требуется'],
  sametBox:['Drawer box','صندوق الدرج','Çekmece kutusu','Caisse du tiroir','Короб ящика'],
  sametRunnerFit:['Check the SAMET drawer width and the 18 mm drawer side panels.','راجع عرض الدرج وألواحه الجانبية بسماكة 18 مم لسكة SAMET.','SAMET çekmecesinin genişliğini ve 18 mm yan panellerini kontrol edin.','Vérifiez la largeur du tiroir SAMET et ses panneaux latéraux de 18 mm.','Проверьте ширину ящика SAMET и боковины толщиной 18 мм.'],
  metalDoor:['Choose a wood leaf for this hinge drilling pattern, or remove this hinge from the aluminium front.','اختر ضلفة خشبية لاستخدام مخطط تثقيب هذه المفصلة، أو ألغِ المفصلة عن واجهة الألمنيوم الجاهزة.','Bu menteşe delik şeması için ahşap kapak seçin veya hazır alüminyum kapaktaki menteşeyi kaldırın.','Choisissez un vantail en bois pour ce perçage, ou retirez cette charnière de la façade en aluminium.','Выберите деревянную створку для этой схемы сверления или снимите петлю с алюминиевого фасада.'],
  issueGeneral: ['Review the marked fitting before export.','راجع التجهيز المحدد قبل التصدير.','Dışa aktarmadan önce donanımı kontrol edin.','Vérifiez la ferrure avant l’export.','Проверьте фурнитуру перед экспортом.'],
  flipBays:['Reverse compartment order','اعكس ترتيب الخانات','Bölme sırasını ters çevir','Inverser l’ordre des modules','Развернуть порядок секций'],
  bayLight:['Compartment lighting','إنارة الخانة','Bölme aydınlatması','Éclairage du module','Подсветка секции'],
  lightOff:['None','بلا إنارة','Yok','Aucun','Нет'],
  decrease:['Decrease','خفض','Azalt','Diminuer','Уменьшить'],
  increase:['Increase','زيادة','Artır','Augmenter','Увеличить'],
  lightTop:['Under the top','تحت السقف','Üst tabla altı','Sous le dessus','Под верхом'],
  lightLeft:['Left side','الجانب الأيسر','Sol iç kenar','Côté gauche','Левая сторона'],
  lightRight:['Right side','الجانب الأيمن','Sağ iç kenar','Côté droit','Правая сторона'],
  lightShelves:['All shelves','كل الرفوف','Tüm raflar','Toutes les tablettes','Все полки'],
  lightShelf:['Under shelf','تحت الرف','Raf altı','Sous la tablette','Под полкой'],
  lightHelp:['Choose one or more positions in this compartment. Shelves are numbered from the bottom.','اختر موضعًا أو أكثر في الخانة الحالية. تُرقّم الرفوف من الأسفل.','Bu bölmede bir veya daha fazla konum seçin. Raflar alttan numaralandırılır.','Choisissez une ou plusieurs positions dans ce module. Les tablettes sont numérotées du bas vers le haut.','Выберите одно или несколько мест в секции. Полки нумеруются снизу вверх.'],
  endModuleHint:['Angled ends use a single open compartment. For doors, drawers or extra bays, choose Straight under Wardrobe type.','الطرف المائل بخانة مفتوحة واحدة. لإضافة أبواب أو أدراج أو خانات اختر «مستقيمة» من شكل الخزانة.','Açılı uç tek açık bölmedir. Kapak, çekmece ya da ek bölme için Dolap tipi menüsünden Düz seçin.','Le module en biais possède une niche ouverte. Pour ajouter portes, tiroirs ou modules, choisissez Droit dans Forme du dressing.','Скошенная секция открытая. Для дверей, ящиков и дополнительных секций выберите прямую форму шкафа.'],
  moduleFeatured:['More layouts','تقسيمات إضافية','Diğer düzenler','Autres agencements','Другие планировки'],
  gridLibrary:['Bay interiors','ترتيب داخل الخانة','Bölme iç düzenleri','Intérieurs du module','Наполнение секции'],
  drawerFilter:['Drawer layout','توزيع الأدراج','Çekmece düzeni','Disposition des tiroirs','Расположение ящиков'],
  allLayouts:['All','الكل','Tümü','Tous','Все'],
  internalLayouts:['Internal','داخلية','İç','Intérieurs','Внутренние'],
  externalLayouts:['External','خارجية','Dış','Extérieurs','Наружные'],
  modulePrev: ['Previous layouts','التوزيعات السابقة','Önceki düzenler','Agencements précédents','Предыдущие варианты'],
  moduleNext: ['Next layouts','التوزيعات التالية','Sonraki düzenler','Agencements suivants','Следующие варианты'],
  moduleDrawers: ['Drawer stack','مجموعة أدراج','Çekmece grubu','Colonne de tiroirs','Блок ящиков'],
  moduleMixed: ['Shelves and drawers','رفوف وأدراج','Raf ve çekmece','Étagères et tiroirs','Полки и ящики'],
  moduleRail: ['Rail and drawers','علاقة وأدراج','Askı ve çekmece','Penderie et tiroirs','Штанга и ящики'],
  moduleOpen: ['Open bay','خانة فارغة','Boş bölme','Compartiment vide','Пустая секция'],
  gallery: ['Wardrobe collection','مجموعة الخزائن','Gardırop koleksiyonu','Collection de dressings','Коллекция шкафов'],
  prevModel: ['Previous model','الموديل السابق','Önceki model','Modèle précédent','Предыдущая модель'],
  doorMotion:['Door opening','طريقة فتح الباب','Kapak açılımı','Ouverture des portes','Открывание дверей'],
  hinged:['Hinged','مفصلي','Menteşeli','Battante','Распашное'],
  bifold:['Bi-fold','أكورديون','Katlanır','Pliante','Складное'],
  foldingKit:['Select a folding track kit and use its drilling template.','اختر طقم سكة الأكورديون واستعمل قالب الحفر الخاص به.','Katlanır ray takımı seçin ve delik şablonunu kullanın.','Sélectionnez un kit pliant et utilisez son gabarit de perçage.','Подберите складной механизм и используйте его шаблон сверления.'],
  nextModel: ['Next model','الموديل التالي','Sonraki model','Modèle suivant','Следующая модель'],
  hardware: ['Assembly & fittings','التجميع والعُدّة','Montaj ve donanım','Montage et ferrures','Сборка и фурнитура'],
  hinge: ['Door hinges','مفصلات الأبواب','Kapak menteşeleri','Charnières de porte','Дверные петли'],
  runner: ['Drawer runners','سكك الأدراج','Çekmece rayları','Coulisses de tiroir','Направляющие'],
  lightTemperature:['Light colour','لون الضوء','Işık rengi','Couleur de la lumière','Цвет света'],
  lightWarm:['Warm','دافئ','Sıcak','Chaud','Тёплый'],
  lightNeutral:['Neutral','محايد','Nötr','Neutre','Нейтральный'],
  lightCool:['Cool white','أبيض بارد','Soğuk beyaz','Blanc froid','Холодный белый'],
  lightProfile:['Light profile','شكل بروفيل الإضاءة','Aydınlatma profili','Profilé lumineux','Профиль подсветки'],
  lightAutoProfile:['Automatic','تلقائي','Otomatik','Auto','Авто'],
  lightSurfaceProfile:['Surface','سطحي','Yüzey','En saillie','Накладной'],
  lightRecessedProfile:['Recessed','غاطس','Gömme','Encastré','Врезной'],
  lightAngledProfile:['Angled 45°','مائل 45°','Açılı 45°','Incliné 45°','Угловой 45°'],
  none: ['None','بدون','Yok','Aucun','Нет'],
  sources: ['Manufacturer documentation','مراجع المصنّع','Üretici belgeleri','Documentation du fabricant','Документация производителя'],
  drilling: ['Drilling plan','مخطط التثقيب','Delik planı','Plan de perçage','Карта сверления'],
  hardwarePreview: ['Show installed fittings','إظهار العُدّة المركّبة','Takılı donanımı göster','Afficher les ferrures montées','Показать установленную фурнитуру'],
  hideHardwarePreview: ['Hide installed fittings','إخفاء العُدّة المركّبة','Takılı donanımı gizle','Masquer les ferrures montées','Скрыть установленную фурнитуру'],
  hideDrillPreview: ['Hide drilling points','إخفاء مواضع الثقوب','Delik konumlarını gizle','Masquer les points de perçage','Скрыть точки сверления'],
  drillPreview: ['Show drilling points','إظهار مواضع الثقوب','Delik konumlarını göster','Afficher les points de perçage','Показать точки сверления'],
  fittings3d: ['3D fittings','العُدّة 3D','3B donanım','Ferrures 3D','Фурнитура 3D'],
  closeFittingView: ['Back to full view','رجوع للعرض الكامل','Genel görünüme dön','Revenir à la vue générale','Вернуться к общему виду'],
  fittingJoinery: ['Minifix','مينيفكس','Minifix','Minifix','Minifix'],
  fittingSleeveShort: ['Insert','جلبة','Kovan','Insert','Втулка'],
  rearScrewFocus:['Back joint screw','برغي وصلة الظهر','Arkalık ek vidası','Vis de jonction du dos','Винт стыка стенок'],
  fittingPinShort: ['Shelf pin','حامل رف','Raf pimi','Taquet','Полкодержатель'],
  fittingSocketShort: ['Rod socket','قاعدة قضيب','Flanş','Support','Опора штанги'],
  fittingHinge: ['Hinge','المفصلة','Menteşe','Charnière','Петля'],
  fittingRunner: ['Runner','السكة','Ray','Coulisse','Направляющая'],
  fittingSection: ['Section view · installed position','مقطع شفاف · موقع التركيب','Kesit · montaj konumu','Coupe · position de montage','Разрез · положение крепежа'],
  fittingSectionToggle: ['Transparent section','مقطع شفاف','Saydam kesit','Coupe transparente','Прозрачный разрез'],
  chooseFittings: ['Choose fittings','اختر العُدّة','Donanım seçin','Choisir les ferrures','Выбрать фурнитуру'],
  fittingAuto: ['Automatic','تلقائي','Otomatik','Automatique','Авто'],
  fittingFixed: ['Fix selection','تثبيت الاختيار','Seçimi sabitle','Fixer le choix','Закрепить выбор'],
  fittingAutoHint: ['Updates with dimensions and layout','يتكيّف مع المقاسات والتوزيع','Ölçü ve düzene göre güncellenir','Suit les dimensions et l’agencement','Подбирается по размерам и планировке'],
  fittingAutoUnavailable: ['No verified fitting for these dimensions and this layout.','لا تتوفر في الكتالوج عُدّة معتمدة تناسب هذه المقاسات والتوزيع.','Bu ölçü ve düzen için katalogda doğrulanmış donanım yok.','Aucune ferrure vérifiée pour ces dimensions et cet agencement.','В каталоге нет проверенного крепежа для этих размеров и компоновки.'],
  fittingFixedHint: ['Keeps the selected fitting when dimensions change','يحفظ اختيارك عند تغيير المقاسات','Ölçüler değişince seçimi korur','Conserve votre choix si les dimensions changent','Сохраняет выбор при изменении размеров'],
  fittingSuggest: ['Suggest fittings','اقترح العُدّة','Donanım öner','Proposer des ferrures','Подобрать фурнитуру'],
  fittingSuggestHint: ['Connectors for the whole cabinet. Hinges, runners and shelf supports for the selected bay.','وصلات لكامل جسم الخزانة، ومفصلات وسكك وحوامل رفوف للخانة المحددة.','Tüm gövde için bağlantılar, seçili bölme için menteşe, ray ve raf pimi.','Connecteurs pour tout le caisson. Charnières, coulisses et supports pour le module sélectionné.','Стяжки для всего корпуса. Петли, направляющие и полкодержатели для выбранной секции.'],
  fittingApply: ['Apply suggested fittings','طبّق العُدّة المقترحة','Önerilen donanımı uygula','Appliquer les ferrures proposées','Применить подбор'],
  fittingReady: ['Review the suggested parts and quantities.','راجع القطع والكميات المقترحة.','Önerilen parçaları ve miktarları inceleyin.','Vérifiez les pièces et les quantités proposées.','Проверьте предложенные детали и количество.'],
  fittingApplied: ['Fittings applied. See the parts and quantities below.','تم تركيب العُدّة. القطع والكميات تحت.','Donanım uygulandı. Parçalar ve miktarlar aşağıda.','Ferrures appliquées. Voir les pièces et quantités ci-dessous.','Фурнитура применена. Детали и количество указаны ниже.'],
  fittingNone: ['No new compatible fittings to add.','ما في عُدّة إضافية متوافقة لهالتصميم.','Eklenecek yeni uyumlu donanım yok.','Aucune nouvelle ferrure compatible à ajouter.','Нет новой совместимой фурнитуры.'],
  fittingsHint: ['Use 3D fittings to open the selected bay for inspection. Zoom in, or separate the panels to see hidden joints.','اضغط «العُدّة 3D» لمعاينة الخانة المحددة. قرّب المشهد أو فرّق الألواح لرؤية الوصلات المخفية.','Seçili bölmeyi incelemek için 3B donanımı açın. Gizli bağlantıları görmek için yakınlaştırın veya panelleri ayırın.','Ouvrez la ferrure 3D pour examiner le module sélectionné. Zoomez ou séparez les panneaux pour voir les raccords cachés.','Откройте фурнитуру 3D для осмотра выбранной секции. Приблизьте или раздвиньте панели, чтобы увидеть скрытые соединения.'],
  faceTop: ['Top face','الوجه العلوي','Üst yüz','Face supérieure','Верхняя сторона'],
  faceBottom: ['Bottom face','الوجه السفلي','Alt yüz','Face inférieure','Нижняя сторона'],
  diameter: ['Diameter','القطر','Çap','Diamètre','Диаметр'],
  holeDepth: ['Drill depth','عمق الثقب','Delik derinliği','Profondeur','Глубина сверления'],
  noDrills: ['Select hardware to see its drilling plan.','اختر التجهيزات لعرض مخطط التثقيب.','Delik planı için aksesuar seçin.','Choisissez une ferrure pour afficher le plan.','Выберите фурнитуру для просмотра карты.'],
  dimensions: ['Size','المقاسات','Ölçüler','Dimensions','Размеры'],
  layout: ['Compartments','الخانات','Bölmeler','Compartiments','Секции'],
  finishes: ['Finishes','الخامات','Malzemeler','Finitions','Отделка'],
  width: ['W','عرض','G','L','Ш'],
  height: ['H','ارتفاع','Y','H','В'],
  depth: ['D','عمق','D','P','Г'],
  review: ['Parts list','قائمة القطع','Parça listesi','Liste des pièces','Список деталей'],
  preset: ['Auto-layout by use','توزيع تلقائي حسب الاستخدام','Kullanıma göre otomatik düzen','Agencement automatique par usage','Автопланировка по назначению'],
  mixed: ['Mixed storage','توزيع متنوّع','Karma','Mixte','Смешанная'],
  shelves: ['Shelves','رفوف','Raflar','Étagères','Полки'],
  hanging: ['Hanging space','مساحة تعليق','Askılık','Penderie','Для плечиков'],
  bay: ['Compartment','الخانة','Bölme','Compartiment','Секция'],
  weight: ['Relative width','نسبة عرض الخانة','Genişlik oranı','Largeur relative','Доля ширины'],
  drawers: ['Drawers','أدراج','Çekmeceler','Tiroirs','Ящики'],
  doors: ['Doors','أبواب','Kapaklar','Portes','Двери'],
  rail: ['Hanging rail','علاقة ملابس','Askı borusu','Tringle','Штанга'],
  inspectDoors: ['Open compartment doors','افتح أبواب الخانة','Bölme kapaklarını aç','Ouvrir les portes du compartiment','Открыть двери секции'],
  inspectDrawers: ['Pull out drawers','اسحب الأدراج','Çekmeceleri aç','Sortir les tiroirs','Выдвинуть ящики'],
  backFinish:['Back panel colour','لون لوح الظهر','Arkalık rengi','Couleur du dos','Цвет задней стенки'],
  backWhite:['Neutral white melamine','ميلامين أبيض محايد','Nötr beyaz melamin','Mélaminé blanc neutre','Нейтральный белый меламин'],
  interiorFinish: ['Interior finish','خامة الداخل','İç malzeme','Finition intérieure','Внутренняя отделка'],
  exteriorFinish: ['Exterior finish','خامة الخارج','Dış malzeme','Finition extérieure','Внешняя отделка'],
  interior: ['Interior','من الداخل','İç görünüm','Intérieur','Внутри'],
  exterior: ['Exterior','من الخارج','Dış görünüm','Extérieur','Снаружи'],
  custom: ['Custom measurements','مقاسات مخصّصة','Özel ölçüler','Sur mesure','Свои размеры'],
  light: ['Lighting','الإضاءة','Aydınlatma','Éclairage','Освещение'],
  studio: ['Studio','استوديو','Stüdyo','Studio','Студия'],
  soft: ['Soft light','ضوء ناعم','Yumuşak ışık','Lumière douce','Мягкий свет'],
  realistic: ['Realistic materials','خامات واقعية','Gerçekçi malzemeler','Matériaux réalistes','Реалистичные материалы'],
  loading: ['Preparing material preview…','جارٍ تجهيز معاينة الخامات…','Malzeme görünümü hazırlanıyor…','Préparation du rendu des matériaux…','Подготавливаем просмотр материалов…'],
  fallback: ['Material preview is unavailable. The CAD view is active.','تعذّرت معاينة الخامات. عرض مارك كاد متاح.','Malzeme görünümü kullanılamıyor. CAD görünümü etkin.','Rendu des matériaux indisponible. La vue CAO est active.','Просмотр материалов недоступен. Включён вид САПР.'],
  separate: ['Exploded view','عرض مفكّك','Patlatılmış görünüm','Vue éclatée','Разнесённый вид'],
  apply: ['Open in Mark CAD','افتح في مارك كاد','Mark CAD’de aç','Ouvrir dans Mark CAD','Открыть в Mark CAD'],
  cut: ['CNC sheet layout','توزيع على ألواح CNC','CNC levha yerleşimi','Calepinage CNC','Раскрой ЧПУ'],
  pack: ['Workshop ZIP','حزمة الورشة ZIP','Atölye ZIP paketi','Archive ZIP atelier','ZIP для мастерской'],
  room: ['Try in your room','جرّبها في غرفتك','Odanda dene','Voir dans votre pièce','Посмотреть в комнате'],
  bayWidth: ['Increase the wardrobe width or widen the narrow compartment.','زِد عرض الخزانة أو وسّع الخانة الضيقة.','Dolabı veya dar bölmeyi genişletin.','Élargissez le dressing ou le compartiment étroit.','Увеличьте ширину шкафа или узкой секции.'],
  bayHeight: ['Increase the height or remove fittings from the compartment.','زِد الارتفاع أو خفّف تجهيزات الخانة.','Yüksekliği artırın veya bölmedeki donanımı azaltın.','Augmentez la hauteur ou retirez des éléments du compartiment.','Увеличьте высоту или уберите элементы секции.'],
  size: ['Check the dimensions and compartment settings.','راجع المقاسات وإعدادات الخانات.','Ölçüleri ve bölme ayarlarını kontrol edin.','Vérifiez les dimensions et les compartiments.','Проверьте размеры и параметры секций.']
};
const moduleLayouts=[
  {id:'hanging',caption:'hanging',shelves:1,drawers:0,rail:true},
  {id:'shelves',caption:'shelves',shelves:4,drawers:0,rail:false},
  {id:'drawer-stack',caption:'moduleDrawers',shelves:1,drawers:4,rail:false},
  {id:'shelf-drawers',caption:'moduleMixed',shelves:3,drawers:2,rail:false},
  {id:'hanging-drawers',caption:'moduleRail',shelves:0,drawers:2,rail:true},
  {id:'open',caption:'moduleOpen',shelves:0,drawers:0,rail:false}
];
const units={mm:1,cm:10,in:25.4};
const stages=['dimensions','layout','finishes','doors','hardware','review'];
const finishKeys={plywood:'plywoodStock', oak:'caseOak','turkish-walnut':'material_turkish-walnut','american-walnut':'material_american-walnut'};
let sequence=0;

function node(tag, cls, text){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!==undefined)el.textContent=text;
  return el;
}
function button(label, action){
  const el=node('button','cad-button',label);
  el.type='button';
  el.addEventListener('click',action);
  return el;
}

// After a drag Chromium can suppress a subsequent touch-generated click.
// Use the completed tap for the camera controls and keep the native click for keys and mouse.
function cameraButton(label,action){
  let press=null,handledTouch=false;
  const el=button(label,event=>{
    // WebKit reports the synthetic click after a touch as a mouse click.
    // A busy renderer can delay that click indefinitely. Consume its one
    // duplicate until the next actual press. Keyboard activation uses detail 0.
    if(event.detail!==0&&handledTouch){handledTouch=false;return;}
    invoke();
  });
  // A tap after dragging can finish without a click. Send exactly one
  // feedback event from the same path as the accepted command.
  el.dataset.wardrobeGesture='';
  function invoke(){
    action();
    el.dispatchEvent(new CustomEvent('wardrobegesture',{bubbles:true}));
  }
  el.addEventListener('pointerdown',event=>{
    handledTouch=false;
    if(event.pointerType!=='touch'){press=null;return;}
    press=event.isPrimary?{id:event.pointerId,x:event.clientX,y:event.clientY,start:performance.now()}:null;
  });
  el.addEventListener('pointermove',event=>{
    if(press?.id===event.pointerId&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>7)press=null;
  });
  el.addEventListener('pointercancel',()=>{press=null;});
  el.addEventListener('pointerup',event=>{
    const gesture=press;press=null;
    if(!gesture||gesture.id!==event.pointerId||performance.now()-gesture.start>650||!el.contains(document.elementFromPoint(event.clientX,event.clientY)))return;
    handledTouch=true;event.preventDefault();invoke();
  });
  return el;
}

export function mountBedroomStudio({host,lang,t,core,apply,room,cut,pack,showroom,modelChoices,onLeaveEditor,entry3D}){
  const index=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
  const label=key=>captions[key][index];
  const format=new Intl.NumberFormat(lang,{maximumFractionDigits:3,useGrouping:false});
  const displayFormat=new Intl.NumberFormat(lang,{maximumFractionDigits:2,useGrouping:false});
  const uid='cad-wardrobe-'+(++sequence);
  // A saved pre-policy design means exactly the hardware it contained,
  // including an empty BOM. New catalogue starters can declare seeded SKUs.
  function initializeFittingDesign(starter,fromFile=false){
    const groups=[{location:{key:'joinery'},owner:starter,value:starter.joinery}];
    for(const [side,run] of [['main',starter],['return',starter.returnWing]]){
      for(const [index,bay] of (run?.bays||[]).entries()){
        for(const key of ['hinge','runner','shelfSupport']){
          groups.push({location:{side,index,key},owner:bay,value:bay.hardware?.[key]});
        }
      }
    }
    if(fromFile&&groups.some(({owner})=>owner.fittingModes))return starter;
    let design=fromFile?starter:{shelfConstruction:'auto',...startWithFittedBack(starter)};
    for(const {location,owner,value} of groups){
      if(owner.fittingModes?.[location.key])continue;
      const mode=fromFile||(value&&value!=='none')?'manual':'auto';
      design=setWardrobeFittingMode(design,location,mode);
    }
    return design;
  }
  const spec=initializeFittingDesign(defaultWardrobe());
  // The studio owns one mutable design. The resolver shares unchanged records
  // and may remove outdated fittings, including top-level carcass joinery.
  function adoptFittings(next){
    if(next===spec)return;
    for(const key of Object.keys(spec))if(!Object.hasOwn(next,key))delete spec[key];
    Object.assign(spec,next);
  }
  const visualFittingFields=new Set(['interiorFinish','exteriorFinish','backFinish','led','ledMounts','ledTemperature','ledProfile','adaptiveRoom']);
  const fittingSignature=design=>JSON.stringify(design,(key,value)=>visualFittingFields.has(key)?undefined:value);
  let resolvedFittingSignature='';
  function syncAutomaticFittings(onValidatedAssembly){
    const before=fittingSignature(spec);
    if(before===resolvedFittingSignature)return;
    const resolved=resolveWardrobeFittings(spec,lang,onValidatedAssembly);
    resolvedFittingSignature=resolved===spec?before:fittingSignature(resolved);
    adoptFittings(resolved);
  }
  const fittingTarget=key=>({side:wall,index:selected,key});
  function setFittingMode(key,mode){
    adoptFittings(setWardrobeFittingMode(spec,fittingTarget(key),mode));
  }
  let alive=true, selected=0, active='dimensions', view='exterior', exploded=false, parts=[], preset='';
  let showHardwareGeometry=true,showJoineryCaps=true,showDrillLocations=false,inspectFittings=false;
  let surfaceInspection=null,fittingDetail='',fittingTargets={},fittingMembers=new Map(),hingeLinks=new Map(),showFittingSection=true;
  let showContents=false;
  const art=(kind,options)=>wardrobeCardArt(host.ownerDocument,kind,options);
  let unit='mm',preferredUnit='mm',elevation=false,measured=false,allDoors=false,flatZoom=1;
  let pendingEntryView=null;
  let wall='main';
  const currentRun=()=>wall==='return'&&spec.returnWing?spec.returnWing:spec;
  const openedByWall={main:new Set([1]),return:new Set()};
  let openBays=openedByWall.main;
  const personOpened=new Set();
  let localParts={main:[],return:[]};
  let hardware={operations:[],items:[],issues:[],sources:[]},drillGroup='';
  const emptyPlan=()=>({operations:[],items:[],issues:[],sources:[]});
  const inspection={drawers:false},inspectControls=new Map();
  const root=node('div','cad-wardrobe-studio');
  root.dataset.wardrobeStudio='';root.hidden=true;let hasDraft=false;
  const stage=node('section','cad-wardrobe-stage'), toolbar=node('div','cad-wardrobe-toolbar');
  const title=node('h3','',label('title'));
  stage.append(title);
  const canvas=node('canvas','cad-wardrobe-preview');
  canvas.dataset.wardrobePreview='';canvas.tabIndex=0;
  canvas.setAttribute('aria-label',label('title')+' · '+t('orbitHint'));
  const summary=node('output','cad-wardrobe-summary');
  const summaryDimensions=Array.from({length:3},()=>node('bdi'));
  const summaryParts=node('bdi');
  summary.append(summaryDimensions[0],' × ',summaryDimensions[1],' × ',summaryDimensions[2],' · ',summaryParts);
  const views=new Map();
  for(const key of ['interior','exterior']){
    const control=button(label(key),()=>{if(view!==key){view=key;draw();}});
    control.dataset.wardrobeView=key;views.set(key,control);toolbar.append(control);
  }
  function toggleExploded(){
    exploded=!exploded;
    if(exploded){
      elevation=false;inspectFittings=false;fittingDetail='';
      session?.controller?.focusFitting(null);
      if(!session)startRealism();
    }
    draw({settle:0});
  }
  const split=button(label('separate'),toggleExploded);
  const viewportTools=node('div','cad-wardrobe-stage-tools');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const dimensionSvg=svg.cloneNode(false);
  svg.dataset.wardrobeElevation='';dimensionSvg.dataset.wardrobeDimensions='';
  svg.setAttribute('role','img');svg.setAttribute('aria-label',label('projection'));
  dimensionSvg.setAttribute('aria-hidden','true');
  // Keep the outline legible without colour. The second layer picks out the
  // part being edited and can brighten without moving the touch target.
  const symbol=(outline,wash,ink='accent',detail='')=>({outline,wash,ink,detail});
  const graphic=(path)=>{
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
    const kind=iconNames.get(path);
    if(kind)icon.dataset.wardrobeIcon=kind;
    const layer=(d,style,parent=icon)=>{
      const line=document.createElementNS(icon.namespaceURI,'path');
      line.setAttribute('d',d);if(style)line.setAttribute('class',style);parent.append(line);
    };
    if(path?.outline){
      icon.classList.add('cad-wardrobe-symbol');icon.dataset.ink=path.ink;
      if(path.fixed){
        layer(path.fixed);
        const piece=document.createElementNS(icon.namespaceURI,'g');
        piece.dataset.movingPart=kind;
        icon.append(piece);
        layer(path.wash,'cad-symbol-wash',piece);
        layer(path.outline,'',piece);
      }else{
        layer(path.wash,'cad-symbol-wash');layer(path.outline);
      }
      if(path.detail)layer(path.detail,'cad-symbol-detail');
    }else layer(path);
    return icon;
  };
  const ruler='M3.4 14.9 14.9 3.4q1.1-1.1 2.2 0l3.5 3.5q1.1 1.1 0 2.2L9.1 20.6q-1.1 1.1-2.2 0l-3.5-3.5q-1.1-1.1 0-2.2Z';
  const wrench='M21 6.3a6 6 0 0 1-7.6 7.6l-6.3 6.3a2.4 2.4 0 0 1-3.4-3.4l6.3-6.3A6 6 0 0 1 17.7 3l-4.1 4.1 3.3 3.3L21 6.3Z';
  const crescent='M20.5 14.2A8.9 8.9 0 0 1 9.8 3.5a9 9 0 1 0 10.7 10.7z';
  const sunDisc='M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z';
  const paint='M12 2.6a9.4 9.4 0 1 0 0 18.8h1a2.1 2.1 0 0 0 1.2-3.8c-1.1-.9-.7-2.5.9-2.5H18c2.3 0 3.5-1.5 3.5-3.7 0-5-4.5-8.8-9.5-8.8Z';
  const actionIcons={
    sliders:'M3 7h3m5 0h10M3 17h10m5 0h3 M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
    measure:symbol(ruler+'M6.5 12l2 2m1-5 1.3 1.3m1.7-4.3 2 2',ruler,'wood'),
    sections:{fixed:'M5.5 3h13A2.5 2.5 0 0 1 21 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-13A2.5 2.5 0 0 1 5.5 3ZM11 3v18M3 9h8',...symbol('M11 11h10m-10 5h10','M11 11h10v5H11Z')},
    report:symbol('M6.5 3H15l4.5 4.5V19a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 3v5h5M8 12h7m-7 4h5','M4.5 9H19v10q0 2-2 2H6.5q-2 0-2-2Z'),
    film:symbol('M5 5h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM15 10l6-3v10l-6-3','M15 10l6-3v10l-6-3Z','accent','M7 8.5v7l5-3.5Z'),
    panorama:symbol('M3 5q9 3 18 0v14q-9-3-18 0zM3 16l5-5 4 4 3-3 6 5','M3 16l5-5 4 4 3-3 6 5v2q-9-3-18 0Z','accent','M16 8a1.4 1.4 0 1 0 .1 0Z'),
    cabinets:symbol('M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 10h18M12 10v11','M3 10h9v11H5q-2 0-2-2Z'),
    door:{fixed:'M11 4H4.5A1.5 1.5 0 0 0 3 5.5v13A1.5 1.5 0 0 0 4.5 20H11M8 11v2',...symbol('M11 4l9-2v20l-9-2zM14.3 11v2','M11 4l9-2v20l-9-2z','wood')},
    drawer:{fixed:'M4 5h16v6H4zM10 8h4',...symbol('M4 11h16v7H4zM10 14.5h4','M4 11h16v7H4z','wood')},
    explode:{fixed:'M2 6l5-2 4 2v11l-4 3-5-3z M7 8v12',...symbol('M14 6l4-2 4 2v11l-4 3-4-3z M18 8v12','M14 6l4-2 4 2v11l-4 3-4-3z')},
    copy:'M9 8h11v12H9zM5 16H4V4h11v1',
    check:'M5 12l4 4L19 6',
    delete:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 10v6m4-6v6',
    light:symbol('M9 18h6m-5 3h4M9 15.5v-.8a5.5 5.5 0 1 1 6 0v.8','M9 16v-1.3a5.5 5.5 0 1 1 6 0V16Z','sun'),
    swap:'M4 8h16l-4-4m4 12H4l4 4',
    palette:symbol(paint,paint,'paint','M6.7 10.2a1.4 1.4 0 1 0 .1 0ZM10.5 5.9a1.4 1.4 0 1 0 .1 0ZM16 7.1a1.4 1.4 0 1 0 .1 0Z'),
    file:'M6 3h9l4 4v14H6zM14 3v5h5',
    open:'M3 7h6l2 2h10l-2 10H3zM3 9V5h6l2 2h8',
    download:'M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4',
    camera:symbol('M5 7h3l2-3h4l2 3h3q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2ZM12 10a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z','M12 10a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z'),
    workshop:symbol(wrench+'M5.6 18.5h.1',wrench),
    grid:'M4 4h16v16H4zM4 12h16M12 4v16',
    wood:'M5 4h14v16H5zM8 8c3-4 7-2 8 1s-3 3-5 1-4 1-3 4 4 4 8 2',
    metal:'M5 4h14v16H5zM8 15l7-7m-4 9 5-5',
    mirror:'M5 4h14v16H5zM9 12l4-4m-1 8 4-4',
    rearScrew:'M4 6h16v3H4z M8 6V4h8v2 M10 9v9l2 3 2-3V9 M10 12l4-1m-4 4 4-1m-4 4 4-1',
    returnWall:'M4 5h16v14h-6v-8H4z',
    inside:'M4 4h16v16H4zM8 7l3 2v6l-3 2M14 11h3m-3 4h3',
    outside:'M5 4h14v16H5zM5 12h14m-10 4h6',
    vertical:'M9 5h10v14H9zM5 5v14m-2-2 2 2 2-2m-4-10 2-2 2 2',
    compass:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M16.5 7.5l-2.7 6.3-6.3 2.7 2.7-6.3z',
    sparkle:'M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM19 2v6m-3-3h6',
    play:'M9 5v14l11-7z',
    pause:'M7 5h3v14H7zM14 5h3v14h-3z'
  };
  const iconNames=new Map(Object.entries(actionIcons).map(([name,path])=>[path,name]));
  function decorate(control,icon){
    control.classList.add('cad-wardrobe-icon-action');
    control.prepend(graphic(actionIcons[icon]));
    return control;
  }
  const toolButtons=new Map();
  function viewportTool(key,title,path,text,action){
    const control=cameraButton('',action);control.dataset.wardrobeTool=key;control.title=title;control.setAttribute('aria-label',title);
    const glyph=node('span','cad-wardrobe-tool-glyph'),caption=node('span','cad-wardrobe-tool-caption',title);
    glyph.setAttribute('aria-hidden','true');glyph.append(path?graphic(path):node('bdi','',text));
    control.append(glyph,caption);viewportTools.append(control);toolButtons.set(key,control);
    return control;
  }
  viewportTool('doors',label('inspectDoors'),actionIcons.door,'',()=>{
    const retractFirst=allDoors&&drawerBlocksDoor(selected);
    if(!allDoors&&parts.length&&!elevation&&!exploded){
      const conflict=allDoorsConflict({spec,localParts,openedByWall,allDoors});
      if(conflict){warnConflict(conflict);return;}
    }
    clearWarning();allDoors=!allDoors;personOpened.clear();openedByWall.main.clear();openedByWall.return.clear();inspection.drawers=false;view='exterior';draw({viewOnly:true,settle:0});
    if(retractFirst)blockMotion(selected,'drawer');
  });
  const fittingsTool=viewportTool('fittings',label('fittings3d'),'','3D',toggleFittings3d);
  fittingsTool.querySelector('.cad-wardrobe-tool-glyph').prepend(graphic(actionIcons.workshop));
  const quickLight=viewportTool('led',label('bayLight'),actionIcons.light,'',()=>{
    const enabled=!(currentRun().bays[selected].led??spec.led);
    setBayLight(enabled);
  });
  const ledRays=graphic('M12 1v1m8 3-1 1M4 5l1 1M2 11h2m16 0h2').firstElementChild;
  ledRays.setAttribute('class','cad-wardrobe-led-rays');
  quickLight.querySelector('svg').append(ledRays);
  viewportTool('dimensions',label('dimensionsTool'),actionIcons.measure,'',()=>{measured=!measured;draw();});
  viewportTool('units',label('units'),'','MM',()=>{
    unit=unit==='mm'?'cm':unit==='cm'?'in':'mm';preferredUnit=unit;syncDimensions();refresh();
  });
  const projectionTool=viewportTool('projection',label('projection'),'','2D',()=>{
    elevation=!elevation;if(elevation){exploded=false;inspectFittings=false;fittingDetail='';session?.controller?.focusFitting(null);}if(active==='layout')measured=elevation;draw();
    if(!elevation&&!attempted&&parts.length)startRealism();
  });
  projectionTool.querySelector('.cad-wardrobe-tool-glyph').prepend(graphic('M5 4h14v13H5zM9 4v13m0-8h10M5 20h14M5 19v2m14-2v2'));
  viewportTool('explode',label('separate'),actionIcons.explode,'',toggleExploded);
  const surface=node('div','cad-wardrobe-viewport'), materialStatus=node('p','cad-wardrobe-render-status');
  materialStatus.setAttribute('role','status');materialStatus.hidden=true;
  const entryPhoto=node('img','cad-wardrobe-entry-photo');
  entryPhoto.dataset.wardrobeEntryPhoto='';entryPhoto.alt='';entryPhoto.hidden=true;
  let entryPhotoPending=false;
  function syncEntryPhoto(){
    entryPhoto.hidden=!entryPhotoPending||elevation;
    canvas.hidden=elevation||entryPhotoPending||root.dataset.wardrobeRenderer==='realistic';
  }
  const renderPulse=node('div','cad-render-pulse');
  renderPulse.setAttribute('role','progressbar');renderPulse.setAttribute('aria-label',label('loading'));
  renderPulse.dataset.wardrobeProgress='';
  surface.append(canvas,entryPhoto,svg,dimensionSvg,viewportTools,renderPulse);
  let session=null, revision=0, attempted=false, lighting='studio', drawingDirty=false;
  const realism=button(label('realistic'),()=>{if(session)stopRealism();else startRealism();});
  realism.dataset.wardrobeRealistic='';realism.setAttribute('aria-pressed','false');
  decorate(realism,'sparkle');decorate(split,'grid');
  toolbar.append(split,realism);
  const lights=node('label','cad-wardrobe-light cad-field'),lightSelect=node('select');
  lights.append(node('span','',label('light')),lightSelect);lights.hidden=true;
  lightSelect.dataset.wardrobeLighting='';
  for(const key of ['studio','soft'])choice(lightSelect,key,label(key));
  lightSelect.onchange=()=>{lighting=lightSelect.value;session?.controller?.setLighting(lighting);};
  stage.append(surface,materialStatus,summary,toolbar,lights);
  const preview=createSeatingPreview({element:canvas,core,enablePicking:true});
  function frontCamera(){
    preview.fit();preview.orbit(spec.returnWing?1.04:.29,-.29);
  }
  frontCamera();
  const navigation=node('div','cad-wardrobe-toolbar');
  const elevationCamera={
    zoom(factor){flatZoom=Math.max(.45,Math.min(4,flatZoom*factor));draw();},
    fit(){flatZoom=1;draw();}
  };
  const activePreview=()=>elevation?elevationCamera:root.dataset.wardrobeRenderer==='realistic'&&session?.controller?session.controller:preview;
  const walk=createWardrobeWalk(surface,{getController:()=>session?.controller});
  let walking=false;
  const tour=decorate(cameraButton('',()=>setTour(!walking)),'compass'),tourCaption=node('span','',label('tour'));
  tour.append(tourCaption);
  tour.dataset.wardrobeTour='';tour.classList.add('cad-wardrobe-tour');
  const walkTools=node('div','cad-wardrobe-walk-tools');
  walkTools.setAttribute('role','group');walkTools.setAttribute('aria-label',label('tourHint'));
  const arrows={left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',forward:'M5 14l7-7 7 7',back:'M5 10l7 7 7-7'};
  for(const [key,caption,action] of [['left','turnLeft',()=>walk.turn(-22.5)],['forward','forward',()=>walk.step(.32)],['back','backward',()=>walk.step(-.32)],['right','turnRight',()=>walk.turn(22.5)]]){
    const control=cameraButton('',action);control.dataset.wardrobeWalk=key;control.append(graphic(arrows[key]),node('span','',label(caption)));
    walkTools.append(control);
  }
  stage.append(walkTools);
  function setTour(value){
    if(value===walking)return;
    if(value&&fittingDetail==='surface')leaveSurfaceFocus();
    if(value&&!walk.enter())return;
    walking=value;syncTour();
    // Restore the inspection lens against the inspection viewport, after the
    // bay strip has reclaimed its space from the walk controls.
    if(!value)walk.exit();
    if(value){
      dismissGuide();
      session.host.querySelector('model-viewer[data-state=ready]')?.focus({preventScroll:true});
    }
  }
  function syncTour(){
    const available=!elevation&&!exploded&&sceneChoice.value==='room'&&!!session?.host.querySelector('model-viewer[data-state=ready][data-room=true]')&&root.dataset.wardrobeRenderer==='realistic';
    if(!available&&walking){walk.exit();walking=false;}
    root.dataset.wardrobeNavigation=walking?'walk':'orbit';
    tour.hidden=!available;tourCaption.textContent=label(walking?'endTour':'tour');tour.title=tourCaption.textContent;tour.setAttribute('aria-pressed',String(walking));
    walkTools.hidden=!walking;
  }
  function turnCamera(degrees){
    const current=activePreview();
    if(current===preview)preview.orbit(degrees*Math.PI/180,0);
    else current.turnCamera?.(degrees);
  }
  const cameraCommands=[
    ['left','M14 5l-7 7 7 7',label('turnLeft'),()=>turnCamera(-22.5)],
    ['zoomOut','M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm-3 6h6m1 5 6 6',t('zoomOut'),()=>activePreview().zoom(1/1.2)],
    ['fit','M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5M9 9h6v6H9z',t('fit'),()=>activePreview()===preview?frontCamera():activePreview().fit()],
    ['zoomIn','M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm-3 6h6m-3-3v6m4 2 6 6',t('zoomIn'),()=>activePreview().zoom(1.2)],
    ['right','M10 5l7 7-7 7',label('turnRight'),()=>turnCamera(22.5)]
  ];
  for(const [key,path,name,action] of cameraCommands){
    const control=cameraButton('',action);control.classList.add('cad-wardrobe-icon-action');
    control.append(graphic(path));control.dataset.wardrobeCamera=key;control.title=name;control.setAttribute('aria-label',name);navigation.append(control);
  }
  navigation.classList.add('cad-wardrobe-camera-tools');
  const viewSettings=node('div','cad-wardrobe-view-settings');
  const extraTools=node('div','cad-wardrobe-extra-tools');
  const cameraDetails=node('details','cad-wardrobe-camera-details');cameraDetails.append(node('summary','cad-button',label('cameraOptions')));
  const orbitHelp=node('p','cad-wardrobe-fitting-help',label('orbitHelp'));
  orbitHelp.id=uid+'-orbit-help';cameraDetails.append(orbitHelp);
  surface.setAttribute('aria-describedby',orbitHelp.id);
  viewSettings.id=uid+'-camera';viewSettings.setAttribute('role','group');viewSettings.setAttribute('aria-label',label('moreTools'));
  const more=cameraButton('',()=>setMore(!moreOpen));
  const moreIcon=graphic(actionIcons.sliders);
  more.append(moreIcon);more.dataset.wardrobeMore='';more.title=label('moreTools');
  more.setAttribute('aria-label',label('moreTools'));more.setAttribute('aria-controls',viewSettings.id);
  let moreOpen=false,toolsMotion=null;
  function setMore(value){
    moreOpen=value;viewSettings.hidden=!value;more.setAttribute('aria-expanded',String(value));
    toolsMotion?.cancel?.();toolsMotion=null;
    if(value){
      cameraDetails.open=!person.enabled;
      viewSettings.querySelector('button:not([disabled]),select,input')?.focus({preventScroll:true});
      toolsMotion=animateTool(viewSettings,{transform:['translateY(-12px)','translateY(0)'],opacity:[.6,1]});
    }
  }
  setMore(false);stage.append(more,viewSettings);surface.append(navigation);
  const person={enabled:false,playing:false,side:'left',height:1750};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),personLife=new AbortController();
  const motion=createWardrobeMotion(root.ownerDocument);
  const animateTool=(element,frames,options)=>motion.play(element,frames,options);
  let lastPersonController=null,lastPersonState='';
  const sceneBox=node('div','cad-wardrobe-person-tools');
  function settingNode(text,control){
    const row=node('label','cad-field');row.append(node('span','',text),control);return row;
  }
  const sceneChoice=node('select'),actorToggle=node('input'),heightControl=node('input'),sideControl=node('select');
  root.dataset.wardrobeBackdrop='room';sceneChoice.dataset.wardrobeBackdropSelect='';
  for(const [key,caption] of [['room','roomScene'],['studio','studio']])choice(sceneChoice,key,label(caption));
  sceneChoice.onchange=()=>{setTour(false);root.dataset.wardrobeBackdrop=sceneChoice.value;syncRoomPicker();draw();};
  const roomPreference='markcad.wardrobe.room';
  const periodPreference='markcad.wardrobe.room-period';
  const colorsPreference='markcad.wardrobe.room-colors';
  let currentRoomKey='adaptive',roomPeriod='day',roomColors=null;
  try{
    const saved=localStorage.getItem(roomPreference);
    if(wardrobeRoomPresets.some(p=>p.id===saved))currentRoomKey=saved;
    if(localStorage.getItem(periodPreference)==='night')roomPeriod='night';
    roomColors=cleanRoomColors(JSON.parse(localStorage.getItem(colorsPreference)));
  }catch{}
  const roomDialog=node('dialog','cad-wardrobe-room-dialog'),roomGrid=node('div','cad-wardrobe-room-grid');
  const roomHeading=node('h3','',label('chooseRoom')),roomHeader=node('header');
  roomDialog.dataset.wardrobeRoomDialog='';roomDialog.id=uid+'-room-dialog';roomHeading.id=roomDialog.id+'-title';
  roomDialog.setAttribute('aria-labelledby',roomHeading.id);
  const roomTrigger=button('',()=>{
    setMore(false);
    for(const img of roomGrid.querySelectorAll('img[data-src]')){img.src=img.dataset.src;delete img.dataset.src;}
    roomDialog.showModal();roomTrigger.setAttribute('aria-expanded','true');
    roomGrid.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  });
  roomTrigger.dataset.wardrobeRoomPicker='';roomTrigger.classList.add('cad-wardrobe-room-trigger');
  roomTrigger.setAttribute('aria-haspopup','dialog');roomTrigger.setAttribute('aria-controls',roomDialog.id);
  roomTrigger.setAttribute('aria-expanded','false');
  const roomTriggerName=node('span');
  roomTrigger.append(graphic(symbol('M3 11 12 3l9 8 M5 10v11h14V10 M9 21v-8h6v8','M5 10l7-7 7 7v11h-4v-8H9v8H5Z','wood')),roomTriggerName);
  const roomDock=node('div','cad-wardrobe-room-dock'),periodGroup=node('div','cad-wardrobe-room-period');
  roomDock.dir=lang==='ar'?'rtl':'ltr';
  roomDock.append(roomTrigger,periodGroup);
  periodGroup.setAttribute('role','group');periodGroup.setAttribute('aria-label',label('roomLighting'));
  for(const [period,path] of [
    ['day',symbol(sunDisc+' M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',sunDisc,'sun')],
    ['night',symbol(crescent,crescent,'moon','M17 2q.7 4 4 4-3.3.7-4 4-.7-3.3-4-4 3.3 0 4-4Z')]
  ]){
    const control=button('',()=>{
      if(roomPeriod===period)return;
      roomPeriod=period;syncRoomLighting();
      try{localStorage.setItem(periodPreference,period);}catch{}
      session?.controller?.setRoomPeriod(period);
    });
    control.dataset.wardrobeRoomPeriod=period;control.title=label(period);
    control.append(graphic(path),node('span','',label(period)));periodGroup.append(control);
  }
  const roomPaint=node('div'),paintMode=node('select');
  paintMode.dataset.wardrobeRoomColorMode='';
  choice(paintMode,'auto',label('automaticRoom'));choice(paintMode,'manual',label('manualRoom'));
  roomPaint.append(settingNode(label('roomColors'),paintMode));
  const paintFields=node('div'),inputs={};
  function persistPaint(){
    try{
      if(roomColors)localStorage.setItem(colorsPreference,JSON.stringify(roomColors));
      else localStorage.removeItem(colorsPreference);
    }catch{}
  }
  function applyPaint(value,persist=true){
    roomColors=value;
    session?.controller?.setRoomColors(roomColors);
    if(persist)persistPaint();
    syncRoomLighting();
  }
  for(const [key,title] of [['wall','roomWallPaint'],['floor','roomFloorTone'],['ceiling','roomCeiling']]){
    const input=node('input');input.type='color';input.dataset.wardrobeRoomColor=key;
    input.oninput=()=>{if(roomColors)applyPaint({...roomColors,[key]:input.value},false);};
    input.onchange=()=>{if(roomColors)applyPaint({...roomColors,[key]:input.value});};
    inputs[key]=input;paintFields.append(settingNode(label(title),input));
  }
  roomPaint.append(paintFields);
  paintMode.onchange=()=>applyPaint(paintMode.value==='manual'?
    (session?.controller?.getAutoRoomColors()??{wall:'#d2ccc2',floor:'#b8afa0',ceiling:'#eee8dc'}):null);
  function syncRoomLighting(){
    periodGroup.hidden=sceneChoice.value!=='room'||currentRoomKey!=='adaptive'||elevation||exploded;
    roomPaint.hidden=periodGroup.hidden;paintFields.hidden=!roomColors;
    paintMode.value=roomColors?'manual':'auto';
    if(roomColors)for(const key of Object.keys(inputs)){
      const color=roomColors[key]??session?.controller?.getAutoRoomColors()?.[key]??'#eee8dc';
      if(inputs[key].value!==color)inputs[key].value=color;
    }
    for(const control of periodGroup.children)control.setAttribute('aria-pressed',String(control.dataset.wardrobeRoomPeriod===roomPeriod));
  }
  const closeRooms=button(label('closeRooms'),()=>roomDialog.close());
  roomHeader.append(roomHeading,closeRooms);roomDialog.append(roomHeader,roomGrid);root.append(roomDialog);
  function syncRoomPicker(){
    const inStudio=sceneChoice.value==='studio';
    const name=inStudio?label('studio'):wardrobeRoomPresets.find(p=>p.id===currentRoomKey).name[lang]||currentRoomKey;
    root.dataset.wardrobeRoomPreset=currentRoomKey;
    roomTriggerName.textContent=name;roomTrigger.setAttribute('aria-label',label('chooseRoom')+' · '+name);
    roomTrigger.title=roomTrigger.getAttribute('aria-label');
    for(const card of roomGrid.children)card.setAttribute('aria-pressed',String(card.dataset.wardrobeRoomPreset===(inStudio?'studio':currentRoomKey)));
    syncRoomLighting();
  }
  const stageChoices=[{id:'studio',name:{[lang]:label('studio')}},...wardrobeRoomPresets];
  for(const preset of stageChoices){
    const card=button('',()=>{
      const next=preset.id==='studio'?'studio':'room';
      const needsView=sceneChoice.value!==next||elevation||exploded;
      if(next==='room'){currentRoomKey=preset.id;try{localStorage.setItem(roomPreference,currentRoomKey);}catch{}}
      if(needsView){setTour(false);elevation=false;exploded=false;sceneChoice.value=next;root.dataset.wardrobeBackdrop=next;}
      syncRoomPicker();roomDialog.close();
      if(!session)startRealism();
      if(needsView||!session?.controller)draw();else syncMaterial(visibleParts());
    });
    const img=node('img');img.alt='';img.width=400;img.height=256;img.decoding='async';
    const artwork=preset.id==='studio'?'gallery-mark-custom-matte-greige.webp?v=550':'room-'+preset.id+'.webp';
    img.dataset.src=new URL('../../assets/cad-home/wardrobes/'+artwork,import.meta.url).href;
    card.dataset.wardrobeRoomPreset=preset.id;card.append(img,node('span','',preset.name[lang]||preset.name.en));
    if(preset.id==='adaptive')card.append(node('small','cad-wardrobe-room-note',label('matchesCabinet')));
    roomGrid.append(card);
  }
  roomDialog.addEventListener('close',()=>{
    if(roomDialog.open)return;
    roomTrigger.setAttribute('aria-expanded','false');if(!root.hidden)roomTrigger.focus({preventScroll:true});
  });
  roomDialog.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
  roomDialog.addEventListener('click',event=>{
    if(event.target!==roomDialog)return;
    const r=roomDialog.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)roomDialog.close();
  });
  syncRoomPicker();
  actorToggle.type='checkbox';actorToggle.dataset.wardrobePerson='enabled';
  heightControl.type='number';heightControl.min='100';heightControl.max='220';heightControl.step='1';heightControl.value='175';heightControl.dataset.wardrobePerson='height';
  sideControl.dataset.wardrobePerson='side';for(const k of ['left','right'])choice(sideControl,k,label(k==='left'?'personLeft':'personRight'));
  const personOptions=node('div','cad-wardrobe-person-options');
  const play=button('',()=>{person.playing=!person.playing;syncPerson();});
  play.classList.add('cad-wardrobe-icon-action');
  play.dataset.wardrobePerson='play';
  const askOpen=decorate(button(label('personOpen'),openPersonDoor),'door'),commandStatus=node('p','cad-status');
  askOpen.dataset.wardrobePerson='open';commandStatus.setAttribute('role','status');commandStatus.hidden=true;
  let personCommand=null;
  personOptions.append(settingNode(label('personHeight'),heightControl),settingNode(label('personSide'),sideControl),play,askOpen,commandStatus);
  sceneBox.append(settingNode(label('scene'),sceneChoice),roomPaint,settingNode(label('person'),actorToggle),personOptions);
  const screenText=({
    ar:['عرض بملء الشاشة','إظهار أدوات التصميم'], en:['Full-screen preview','Show design controls'],
    tr:['Tam ekran önizleme','Tasarım araçlarını göster'], fr:['Aperçu plein écran','Afficher les commandes'],
    ru:['Полноэкранный просмотр','Показать управление']
  })[lang]||['Full-screen preview','Show design controls'];
  const fullPreview=button(screenText[0],enterPreview),restorePreview=button(screenText[1],leavePreview);
  fullPreview.prepend(graphic('M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6'));
  restorePreview.prepend(graphic('M9 3v6H3m12-6v6h6m0 6h-6v6m-6 0v-6H3'));
  fullPreview.dataset.wardrobeFullscreen='enter';restorePreview.dataset.wardrobeFullscreen='exit';
  restorePreview.hidden=true;surface.append(restorePreview);
  let previewRequest=0,nativePreview=false;
  function showPreview(value){
    root.toggleAttribute('data-wardrobe-presentation',value);restorePreview.hidden=!value;
    if(value){dismissGuide();setMore(false);restorePreview.focus({preventScroll:true});}
    else if(document.fullscreenElement!==surface){more.focus({preventScroll:true});}
  }
  async function enterPreview(){
    const request=++previewRequest;
    showPreview(true);
    try{
      await surface.requestFullscreen?.();
      if((!alive||request!==previewRequest)&&document.fullscreenElement===surface)await document.exitFullscreen();
    }catch{/* The expanded page view also works when browser fullscreen is unavailable. */}
  }
  function leavePreview(){
    ++previewRequest;showPreview(false);
    if(document.fullscreenElement===surface)document.exitFullscreen().catch(()=>{});
  }
  document.addEventListener('fullscreenchange',()=>{
    if(document.fullscreenElement===surface)nativePreview=true;
    else if(nativePreview){nativePreview=false;showPreview(false);}
  },{signal:personLife.signal});
  viewSettings.append(fullPreview,extraTools,sceneBox,cameraDetails);
  root.addEventListener('toggle',event=>{
    if(event.target.matches('details[open]')&&event.target.closest('.cad-wardrobe-panel')&&!event.target.matches('.cad-bay-fit')){
      const first=event.target.querySelector(':scope > :not(summary):not([hidden])');
      if(first)animateTool(first,{opacity:[.5,1],transform:['translateY(6px)','translateY(0)']},{duration:245,resume:true});
    }
  },true);
  function openPersonDoor(){
    if(!person.enabled||personCommand||root.hidden||elevation||exploded||view!=='exterior'||active==='layout')return;
    const bays=currentRun().bays,order=[selected,...bays.keys()].filter((v,i,a)=>i===a.indexOf(v));
    const candidates=order.flatMap(index=>{
      if(allDoors||openBays.has(index))return [];
      return Array.from({length:bays[index].doors},(_,i)=>leafId(wall,index,i+1)).filter(id=>!personOpened.has(id));
    });
    const action=session?.controller?.openWithPerson(candidates);
    if(!action){
      commandStatus.textContent=label(candidates.length?'personOutOfReach':'personNoClosed');
      commandStatus.hidden=false;return;
    }
    commandStatus.hidden=true;personCommand=action;personOpened.add(action.partId);
    setMore(false);more.focus({preventScroll:true});draw();
    action.finished.finally(()=>{
      if(alive&&personCommand===action){personCommand=null;syncPerson();}
    });
  }
  function leafId(run,index,leaf){return (run==='return'?'wing-':'')+'bay-'+(index+1)+'-door-'+leaf;}
  function enablePerson(value){
    person.enabled=value;person.playing=value&&!reduced.matches&&document.documentElement.dataset.wfMotion!=='reduced';
    if(value){cameraDetails.open=false;elevation=false;if(!session&&parts.length)startRealism();}
    draw();
  }
  actorToggle.onchange=()=>enablePerson(actorToggle.checked);
  heightControl.onchange=()=>{
    if(heightControl.validity.valid&&Number.isFinite(heightControl.valueAsNumber))person.height=heightControl.valueAsNumber*10;
    heightControl.value=String(person.height/10);syncPerson();
  };
  sideControl.onchange=()=>{person.side=sideControl.value;syncPerson();};
  function syncPerson(){
    const canOpen=person.enabled&&!elevation&&!exploded&&view==='exterior'&&active!=='layout';
    if(personCommand&&(!canOpen||root.hidden||document.hidden))session?.controller?.settlePersonDoor();
    askOpen.disabled=!canOpen||!!personCommand||root.dataset.wardrobeRenderer!=='realistic';
    askOpen.textContent=label(personCommand?'personOpening':'personOpen');
    personOptions.hidden=!person.enabled;actorToggle.checked=person.enabled;
    const playback=person.playing?'pause':'play';
    if(play.dataset.playbackIcon!==playback){
      play.dataset.playbackIcon=playback;
      play.replaceChildren(graphic(actionIcons[playback]),label(person.playing?'personPause':'personPlay'));
    }
    play.setAttribute('aria-pressed',String(person.playing));
    const direct=toolButtons.get('person');if(direct)direct.setAttribute('aria-pressed',String(person.enabled));
    const controller=session?.controller;
    if(!controller)return;
    const settings={...person,playing:person.playing&&!elevation&&!root.hidden&&!document.hidden};
    const signature=JSON.stringify(settings);
    if(lastPersonController===controller&&lastPersonState===signature)return;
    lastPersonController=controller;lastPersonState=signature;
    Promise.resolve(controller.setPerson(settings)).catch(()=>{
      if(alive&&lastPersonController===controller&&lastPersonState===signature&&person.enabled){
        person.enabled=person.playing=false;syncPerson();materialStatus.hidden=false;materialStatus.textContent=label('personError');
      }
    });
  }
  viewportTool('person',label('person'),'M12 2.5a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z M7 15v-3.5A3 3 0 0 1 10 8.5h4a3 3 0 0 1 3 3V15 M10 12v9m4-9v9','',()=>enablePerson(!person.enabled));
  function pauseForReducedMotion(){
    if(person.playing&&(reduced.matches||document.documentElement.dataset.wfMotion==='reduced')){
      person.playing=false;session?.controller?.settlePersonDoor();syncPerson();
    }
  }
  reduced.addEventListener('change',pauseForReducedMotion,{signal:personLife.signal});
  const motionPreference=new MutationObserver(pauseForReducedMotion);
  motionPreference.observe(document.documentElement,{attributes:true,attributeFilter:['data-wf-motion']});
  personLife.signal.addEventListener('abort',()=>motionPreference.disconnect(),{once:true});
  document.addEventListener('visibilitychange',syncPerson,{signal:personLife.signal});
  root.addEventListener('pointerdown',event=>{
    if(moreOpen&&!viewSettings.contains(event.target)&&!more.contains(event.target))setMore(false);
  },true);
  root.addEventListener('focusin',event=>{if(moreOpen&&event.target!==more&&!viewSettings.contains(event.target))setMore(false);});
  root.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.defaultPrevented||event.isComposing||event.target.closest?.('dialog[open]'))return;
    event.preventDefault();event.stopPropagation();
    if(!event.repeat)navigateBack();
  });
  const controls=node('div','cad-wardrobe-controls'),tabs=node('div','cad-wardrobe-tabs');
  tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',label('title'));
  const panels=new Map(),tabButtons=new Map(),fields={};
  let chosenModel='',customDraft=null;
  let previousView=null,panelAnimation=null,editorEntryMotion=null;
  // Keep the editor path separate from design undo and browser history.
  // Revisiting a stage shortens the path instead of creating a Back loop.
  const stageTrail=[];
  function selectStage(key,focus=false){
    const old=active,changed=old!==key;
    if(changed&&!root.hidden){
      const previous=stageTrail.indexOf(key);
      if(previous<0)stageTrail.push(old);
      else stageTrail.length=previous;
    }
    const leavingInspection=changed&&(key==='layout'||old==='hardware')&&(inspectFittings||fittingDetail);
    if(leavingInspection){
      inspectFittings=false;fittingDetail='';surfaceInspection=null;
      session?.controller?.focusFitting(null,{immediate:true});
    }
    if(changed&&key==='layout'){
      previousView={view,elevation,measured,exploded,flatZoom,allDoors,open:{main:[...openedByWall.main],return:[...openedByWall.return]}};
      // A layout preview should still show every shelf if the simultaneous
      // sweep would cross at a corner or catch a neighbouring handle.
      const conflict=parts.length&&allDoorsConflict({spec,localParts,openedByWall,allDoors});
      view=conflict?'interior':'exterior';allDoors=!conflict;elevation=measured=exploded=false;flatZoom=1;
    }else if(changed&&old==='layout'&&previousView){
      ({view,elevation,measured,exploded,flatZoom,allDoors}=previousView);
      if(view==='exterior'&&!allDoors&&!previousView.open[wall].includes(selected))inspection.drawers=false;
      for(const [key,run] of [['main',spec],['return',spec.returnWing]]){
        openedByWall[key].clear();
        for(const i of previousView.open[key])if(run?.bays[i]?.doors)openedByWall[key].add(i);
      }
      previousView=null;
    }
    // Moving the tab stop can make the browser check focusability immediately.
    // Do it before exposing the new panel and invalidating its layout.
    for(const item of stages){
      const tab=tabButtons.get(item),index=item===key?0:-1;
      if(tab.tabIndex!==index)tab.tabIndex=index;
    }
    active=key;root.dataset.wardrobePanel=key;syncStepControls();sheet.onStage();
    if(changed)guideActive=key==='layout'||key==='doors'||key==='hardware';
    if(key==='review')dismissGuide();
    for(const item of stages){
      const tab=tabButtons.get(item),pressed=String(item===key);
      if(tab.getAttribute('aria-selected')!==pressed)tab.setAttribute('aria-selected',pressed);
    }
    panelScroll.bind(panels.get(key));
    if(key==='review')showReview();
    if(key==='hardware')showHardware();
    if(key==='finishes'&&!attempted&&parts.length)startRealism();
    if(changed){
      panelAnimation?.cancel?.();panelAnimation=null;
      const start=(lang==='ar'?-1:1)*(stages.indexOf(key)>stages.indexOf(old)?16:-16);
      // Avoid compositing the whole scrollable layout form over the live model.
      const entrance=key==='layout'?(fitCard.panel.hidden?layoutTitle:fitCard.panel.firstElementChild):panels.get(key);
      panelAnimation=animateTool(entrance,{transform:['translateX('+start+'px)','translateX(0)'],opacity:[.38,1]});
      motion.activate(tabButtons.get(key));
      const panel=panels.get(key);
      if(key==='layout')motion.reveal(Array.from(moduleStrip.children).slice(0,4).map(b=>b.querySelector('.cad-wardrobe-layout-name')));
      else motion.reveal(Array.from(panel.querySelectorAll('summary>svg,.cad-wardrobe-group-heading>svg')).slice(0,3));
      if(leavingInspection||old==='layout'||key==='layout')draw({viewOnly:!leavingInspection});
      else if(elevation)draw({selectionOnly:true,viewOnly:true});
      else syncGuide();
    }
    if(focus)tabButtons.get(key).focus({preventScroll:true});
  }
  const swipeHandle=node('div','cad-wardrobe-swipe-handle');swipeHandle.dataset.wardrobeSwipeHandle='';
  swipeHandle.setAttribute('aria-hidden','true');tabs.prepend(swipeHandle);
  controls.append(tabs);
  const tabIcons={
    dimensions:actionIcons.measure,layout:actionIcons.sections,finishes:actionIcons.palette,
    doors:actionIcons.door,hardware:actionIcons.workshop,review:actionIcons.report
  };
  for(const [i,key] of stages.entries()){
    const text=label(key==='review'?'details':key==='layout'?'layoutTab':key);
    const tab=button(text,()=>selectStage(key));
    const short=key==='hardware'?['Fittings','العُدّة','Donanım','Ferrures','Крепёж'][index]:text;
    if(short!==text){tab.setAttribute('aria-label',text);tab.title=text;}
    if(tabIcons[key])tab.replaceChildren(graphic(tabIcons[key]),node('span','cad-wardrobe-tab-caption',short));
    const panel=node('section','cad-wardrobe-panel');
    panel.dataset.wardrobeSheet=key;
    tab.id=uid+'-tab-'+key;tab.dataset.wardrobeTab=key;tab.setAttribute('role','tab');
    panel.id=uid+'-'+key;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',tab.id);
    tab.setAttribute('aria-controls',panel.id);
    tab.addEventListener('keydown',event=>{
      const delta=(lang==='ar'?-1:1)*(event.key==='ArrowLeft'?-1:1);
      const next=event.key==='Home'?0:event.key==='End'?stages.length-1:
        ['ArrowRight','ArrowLeft'].includes(event.key)?(i+delta+stages.length)%stages.length:-1;
      if(next>=0){event.preventDefault();selectStage(stages[next],true);}
    });
    if(key==='hardware')panel.tabIndex=-1;
    tabs.append(tab);
    controls.append(panel);panels.set(key,panel);tabButtons.set(key,tab);
  }
  let swipe=null,ignoreTabClick=null;
  tabs.addEventListener('click',event=>{
    if(ignoreTabClick&&event.detail&&ignoreTabClick.contains(event.target)){
      event.preventDefault();event.stopImmediatePropagation();ignoreTabClick=null;
    }
  },true);
  controls.addEventListener('pointerdown',event=>{
    ignoreTabClick=null;
    if(event.pointerType==='mouse'||!event.isPrimary||swipe){swipe=null;return;}
    const panel=event.target.closest('[role=tabpanel]'),tab=event.target.closest('[role=tablist] [role=tab]');
    if(!tab&&!event.target.closest('[data-wardrobe-swipe-handle]')&&(!panel||event.target.closest('input,select,textarea,button,a,summary,[data-wardrobe-module-strip],[data-wardrobe-light-strip]')))return;
    swipe={id:event.pointerId,x:event.clientX,y:event.clientY,panel,tab,key:active};
  });
  controls.addEventListener('pointermove',event=>{
    if(swipe?.id!==event.pointerId)return;
    if(Math.abs(event.clientY-swipe.y)>16&&Math.abs(event.clientY-swipe.y)>Math.abs(event.clientX-swipe.x))swipe=null;
  });
  controls.addEventListener('pointercancel',()=>{swipe=null;});
  controls.addEventListener('pointerup',event=>{
    const track=swipe;swipe=null;
    if(track?.id!==event.pointerId||track.key!==active)return;
    const dx=event.clientX-track.x,dy=event.clientY-track.y;
    if(Math.abs(dx)<48||Math.abs(dx)<1.6*Math.abs(dy))return;
    const step=Math.sign(dx)*(lang==='ar'?1:-1),i=stages.indexOf(active);
    if(stages[i+step]){
      ignoreTabClick=track.tab;selectStage(stages[i+step]);
    }
  });
  panels.get('finishes').prepend(lights);
  motion.bind(root);
  const sceneBar=node('div','cad-wardrobe-scene-bar');
  sceneBar.setAttribute('role','group');sceneBar.setAttribute('aria-label',label('scene'));
  const hideText=['Hide view tools','إخفاء أدوات العرض','Görünüm araçlarını gizle','Masquer les outils','Скрыть инструменты'][index];
  const showText=['Show view tools','إظهار أدوات العرض','Görünüm araçlarını göster','Afficher les outils','Показать инструменты'][index];
  const railToggle=cameraButton('',()=>setToolsVisible(railToggle.getAttribute('aria-expanded')!=='true'));
  railToggle.dataset.wardrobeRailToggle='';
  viewportTools.id=uid+'-rail';roomDock.id=uid+'-room-controls';
  railToggle.setAttribute('aria-controls',viewportTools.id+' '+roomDock.id);
  const iris='M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z';
  const eye=graphic(symbol('M2 12Q12 -3 22 12Q12 27 2 12Z'+iris,iris));
  const slash=graphic('M3 3l18 18').firstChild;
  eye.append(slash);railToggle.append(eye);
  function setToolsVisible(visible,animate=true){
    railToggle.title=visible?hideText:showText;
    railToggle.setAttribute('aria-label',railToggle.title);
    railToggle.setAttribute('aria-expanded',String(visible));
    slash.style.display=visible?'none':'';
    const surfaces=[viewportTools,roomDock];
    if(animate){
      setMore(false);
      if(!visible&&surfaces.some(group=>group.contains(document.activeElement)))railToggle.focus({preventScroll:true});
      motion.feedback(eye);
    }
    for(const group of surfaces){
      group.inert=!visible;
      if(animate)motion.play(group,{opacity:visible?[0,1]:[1,0]},{duration:visible?240:155,resume:true});
      group.toggleAttribute('data-tools-folded',!visible);
    }
    if(visible&&animate)motion.reveal(viewportTools.querySelectorAll('.cad-wardrobe-tool-glyph'));
  }
  setToolsVisible(true,false);
  let compactMode=null;
  function adaptCamera(){
    const compact=root.clientWidth<=760;
    if(compact===compactMode)return;
    compactMode=compact;setMore(false);
    cameraDetails.hidden=false;
    sceneBar.append(galleryToggle,railToggle,tour,more);stage.append(sceneBar);
    cameraDetails.append(toolbar);
    if(compact){cameraDetails.append(navigation,lights);surface.append(roomDock);}
    else{surface.append(navigation);navigation.append(roomDock);panels.get('finishes').prepend(lights);}
    root.dataset.wardrobeCompact=String(compact);
  }
  let railSlots=-1;
  function fitStageTools(){
    if(root.hidden||surface.clientHeight===0)return;
    const slots=Math.max(0,Math.min(toolButtons.size,Math.floor((surface.clientHeight-70)/44)));
    if(slots===railSlots)return;
    railSlots=slots;
    const order=['doors','led','dimensions','projection','fittings','units','explode','person'];
    const primary=new Set(order.slice(0,slots));
    // Keep the same reading order in the rail and in the overflow panel.
    const focused=document.activeElement;
    for(const key of order)(primary.has(key)?viewportTools:extraTools).append(toolButtons.get(key));
    extraTools.hidden=slots>=toolButtons.size;viewportTools.hidden=slots===0;
    if(order.some(key=>toolButtons.get(key)===focused)){
      (focused.closest('[hidden]')?more:focused).focus({preventScroll:true});
    }
  }
  const cameraLayout=new ResizeObserver(()=>{adaptCamera();fitStageTools();});
  cameraLayout.observe(root);cameraLayout.observe(surface);
  function field(panel,key,caption,type,onChange){
    const wrapper=node('label','cad-field'),input=node(type==='select'?'select':'input');
    if(type!=='select')input.type=type;
    input.dataset.wardrobeField=key;
    wrapper.append(node('span','',caption),input);panels.get(panel).append(wrapper);
    input.addEventListener(type==='number'?'input':'change',()=>{
      const value=type==='number'?input.valueAsNumber:type==='checkbox'?input.checked:input.value;
      if(key!=='bay'&&key!=='model'&&key!=='hardwareBay'&&key!=='doorBay'){chosenModel='';model.value='';}
      onChange(value);
      if(panel==='layout'||panel==='doors'||panel==='hardware')guideActive=true;
      if(key!=='model'&&key!=='bay'&&key!=='hardwareBay'&&key!=='doorBay'){
        refresh(type==='number'?wall+':'+key:'',true,{shelfOnly:key==='shelves',finishOnly:panel==='finishes'&&['interiorFinish','exteriorFinish','backFinish'].includes(key)});
      }
    });
    fields[key]=input;return input;
  }
  function choice(input,value,text){
    const opt=node('option','',text);opt.value=String(value);input.append(opt);
  }
  function numberSelect(key,caption,options,onChange){
    const input=field('layout',key,caption,'select',value=>onChange(Number(value)));
    for(const value of options)choice(input,value,value);
    return input;
  }
  function range(key){
    const [min,max]=wardrobeLimits[key];return Array.from({length:max-min+1},(_,i)=>i+min);
  }
  const model=field('dimensions','model',t('model'),'select',id=>{
    const picked=wardrobeModels.find(entry=>entry.id===id);
    if(picked){
      if(!chosenModel)customDraft=structuredClone(spec);
      chosenModel=id;restoreSpec(initializeFittingDesign(picked.spec));
    }else if(customDraft){
      chosenModel='';restoreSpec(customDraft);
    }
  });
  model.dataset.wardrobeModel='';choice(model,'',label('custom'));
  for(const item of wardrobeModels){
    const dims=[item.spec.width,item.spec.height,item.spec.depth].map(n=>format.format(n)).join(' × ');
    choice(model,item.id,(item.name[lang]||item.name.en)+' · '+dims+' mm');
  }
  const galleryToggle=decorate(button(label('models'),browseModels),'cabinets');
  const typeButton=decorate(button('',()=>typePicker.open(spec.returnWing?'corner':'straight',typeButton)),'cabinets'),typeCaption=node('span');
  typeButton.append(typeCaption);
  typeButton.dataset.wardrobeTypeTrigger='';
  const wallSwitch=node('div','cad-wardrobe-wall-switch');
  wallSwitch.setAttribute('role','group');wallSwitch.setAttribute('aria-label',label('layoutTab'));
  for(const key of ['main','return']){
    const control=decorate(button(label(key==='main'?'mainWall':'returnWall'),()=>switchWall(key)),key==='main'?'cabinets':'returnWall');
    control.dataset.wardrobeWall=key;wallSwitch.append(control);
  }
  function switchWall(key){
    if(!spec.returnWing||key===wall)return;
    wall=key;openBays=openedByWall[wall];selected=0;preset='';guideActive=true;
    moduleRail.reset();
    syncDimensions();fields.bays.value=String(currentRun().bays.length);syncBay();refresh();
  }
  const atticNames={
    ar:['سقف مائل','ارتفاع الجانب المنخفض'],en:['Sloping roof','Low side height'],tr:['Eğimli çatı','Alçak yan yüksekliği'],
    fr:['Sous-pente','Hauteur du côté bas'],ru:['Мансарда','Высота низкой стороны']
  }[lang]||['Sloping roof','Low side height'];
  function syncType(){
    const type=spec.returnWing?'corner':'straight';
    root.dataset.wardrobeType=spec.atticRoof?'attic':type;root.dataset.wardrobeWall=wall;
    typeCaption.textContent=label('shape')+' · '+(spec.atticRoof?atticNames[0]:label(type));
    wallSwitch.hidden=!spec.returnWing;
    for(const control of wallSwitch.children)control.setAttribute('aria-pressed',String(control.dataset.wardrobeWall===wall));
    toolButtons.get('projection').setAttribute('aria-label',label(spec.returnWing||spec.endAngle?'floorPlan':'projection'));
  }
  galleryToggle.classList.add('cad-wardrobe-collection-trigger');galleryToggle.dataset.wardrobeGalleryToggle='';
  const heightTray=node('div','cad-wardrobe-height-presets');
  const heightButtons=new Map();
  for(const value of ['2000','2200','custom']){
    const trigger=button(value==='custom'?label('custom'):value.slice(0,-1)+' cm',()=>{
      if(value==='custom'){fields.height.focus();fields.height.select();return;}
      fields.height.value=Number(value)/units[unit];
      fields.height.dispatchEvent(new Event('input',{bubbles:true}));
    });
    decorate(trigger,value==='custom'?'sliders':'vertical');
    trigger.dataset.wardrobeHeight=value;heightButtons.set(value,trigger);heightTray.append(trigger);
  }
  const presetTray=node('div','cad-wardrobe-presets');
  const presetTitle=node('h4','',label('preset'));panels.get('dimensions').append(presetTitle,presetTray);
  const presetButtons=new Map();
  for(const key of ['mixed','shelves','hanging']){
    const trigger=button(label(key),()=>{
      if(spec.endAngle){
        const id=key==='hanging'?'grid-hang-shoe':'grid-five-shelves';
        const layout=gridModuleLayouts.find(item=>item.id===id);
        Object.assign(currentRun().bays[0],{moduleLayout:id,shelves:layout.shelves,drawers:0,rail:layout.rail});
        preset=key;syncBay();refresh();return;
      }
      // Choose wider hanging sections and closer support for folded storage.
      chosenModel='';model.value='';
      const span=key==='hanging'?800:key==='shelves'?520:650;
      const count=Math.max(1,Math.min(wardrobeLimits.bays[1],Math.round(currentRun().width/span)));
      const bays=Array.from({length:count},(_,i)=>{
        const wantsRail=key==='hanging'||(key==='mixed'&&i%2===0);
        const rail=wantsRail&&spec.height>=900&&spec.depth>=400;
        const drawers=key==='mixed'&&(!rail||count===1)&&spec.height>=1200?Math.min(2,Math.floor(spec.height/900)):0;
        const freeHeight=spec.height-36-160*drawers-(rail?700:0);
        const shelves=Math.max(0,Math.min(wardrobeLimits.shelves[1],Math.floor(freeHeight/(rail?630:350))));
        return {shelves,drawers,rail,weight:1,doors:currentRun().width/count>760?2:1};
      });
      currentRun().bays=bays;openBays.clear();personOpened.clear();allDoors=false;selected=Math.min(selected,count-1);fields.bays.value=String(count);
      preset=key;syncBay();refresh();
    });
    decorate(trigger,key==='hanging'?'door':key==='shelves'?'cabinets':'grid');
    trigger.dataset.wardrobePreset=key;presetTray.append(trigger);presetButtons.set(key,trigger);
  }
  const dimensionControls=new Map();
  for(const [key,caption] of [['width','sofaWidth'],['height','caseHeight'],['depth','sofaDepth']]){
    const input=field('dimensions',key,t(caption),'number',value=>{
      const raw=value*units[unit],[min,max]=wardrobeLimits[key];
      // Four visible imperial decimals can round just outside a physical limit.
      const near=.0013;
      (key==='width'?currentRun():spec)[key]=raw<min&&min-raw<near?min:raw>max&&raw-max<near?max:raw;
      preset='';
    });
    [input.min,input.max]=wardrobeLimits[key];input.step='any';input.required=true;input.setAttribute('aria-describedby',uid+'-status');input.value=spec[key];
  }
  const sizeSummary=node('h4','cad-wardrobe-size-title'),sizeValue=node('bdi');
  sizeSummary.append(node('span','',label('cabinet')),sizeValue);
  const sizeCards=node('div','cad-wardrobe-size-cards');
  for(const key of ['width','height','depth']){
    const number=fields[key],title=node('h4','',label(key)),unitMark=node('bdi','cad-wardrobe-size-unit'),row=node('div','cad-wardrobe-size-row'),card=node('section','cad-wardrobe-size-card');
    title.prepend(art('measure',{axis:key}));title.append(unitMark);
    title.id=uid+'-measure-'+key;card.setAttribute('aria-labelledby',title.id);
    const slider=node('input'),stepper=node('div','cad-wardrobe-stepper');
    slider.type='range';slider.step='1';[slider.min,slider.max]=wardrobeLimits[key];
    slider.dataset.wardrobeSizeSlider=key;slider.setAttribute('aria-labelledby',title.id);
    const [min,max]=wardrobeLimits[key];
    const change=mm=>{
      const exact=Math.min(max,Math.max(min,mm));
      (key==='width'?currentRun():spec)[key]=exact;
      chosenModel='';model.value='';preset='';
      number.value=Number((exact/units[unit]).toFixed(unit==='in'?4:6));
      refresh(wall+':'+key);
    };
    slider.addEventListener('input',()=>change(slider.valueAsNumber));
    const buttons=[-1,1].map(direction=>{
      const trigger=button(direction<0?'−':'+',()=>{
        const stored=(key==='width'?currentRun():spec)[key];
        const current=Number.isFinite(stored)?stored:slider.valueAsNumber;
        change(current+direction*(unit==='in'?25.4:10));
      });
      trigger.dataset.wardrobeSizeStep=key+(direction<0?'-down':'-up');
      trigger.setAttribute('aria-label',label(direction<0?'decrease':'increase')+' '+label(key));
      return trigger;
    });
    number.setAttribute('aria-labelledby',title.id);number.parentElement.classList.add('cad-wardrobe-size-number');
    stepper.append(buttons[0],number.parentElement,buttons[1]);row.append(slider,stepper);
    card.append(title);if(key==='height')card.append(heightTray);card.append(row);
    sizeCards.append(card);dimensionControls.set(key,{slider,buttons,unitMark});
  }
  panels.get('dimensions').prepend(typeButton,sizeSummary,sizeCards);
  const lowHeight=field('dimensions','atticLowHeight',atticNames[1],'number',value=>{
    if(spec.atticRoof)spec.atticRoof.lowHeight=value*units[unit];
  });
  lowHeight.step='any';lowHeight.setAttribute('aria-describedby',uid+'-status');
  sizeCards.after(lowHeight.parentElement);
  const baseCards=node('div','cad-wardrobe-base-cards');
  const baseOptions=['straight','recessed'].map((style,i)=>{
    const control=button(label(i?'baseRecessed':'baseStraight'),()=>{
      spec.baseStyle=style;chosenModel='';model.value='';refresh();
    });
    control.dataset.wardrobeBase=style;
    control.prepend(art('base',{recessed:i===1}));baseCards.append(control);return control;
  });
  editorGroup(panels.get('dimensions'),'cabinetBase','cabinets',baseCards);
  tabs.after(wallSwitch);
  function setBayCount(count){
    const old=currentRun().bays.length;openBays.clear();personOpened.clear();allDoors=false;
    if(count<old)currentRun().bays.length=count;
    else while(currentRun().bays.length<count)currentRun().bays.push({...defaultWardrobe().bays[0]});
    selected=Math.min(selected,count-1);preset='';syncBay();
  }
  const bayCount=field('dimensions','bays',t('caseBays'),'select',value=>setBayCount(Number(value)));
  range('bays').forEach(n=>choice(bayCount,n,n));bayCount.value=String(currentRun().bays.length);
  const back=field('dimensions','back',t('back'),'checkbox',value=>{
    spec.back=value;
    if(value)Object.assign(spec,startWithFittedBack(spec));
    else delete spec.backPanel;
  });
  back.checked=spec.back;
  const backChoices=node('div','cad-wardrobe-presets'),backMeasurements=node('div','cad-wardrobe-manual-grid');
  const backNote=node('p','cad-wardrobe-fitting-help');
  backNote.setAttribute('role','status');
  const backMountModes=[
    ['surface','backApplied','M3 4h5v12H3z M3 16h18v4H3z'],
    ['rebate','backRebated','M3 4h4v11h3v5H3z M7 11h14v4H7z'],
    ['groove','backGrooved','M3 3h7v5H7v6h3v7H3z M7 9h14v4H7z']
  ];
  function selectedBackMode(){
    return spec.backPanel?.type==='melamine-groove-4.5'?'groove':spec.backPanel?'rebate':'surface';
  }
  const backModes=backMountModes.map(([mode,caption,profile])=>{
    const control=button(label(caption),()=>{
      if(selectedBackMode()===mode)return;
      if(mode==='surface')delete spec.backPanel;
      else spec.backPanel=mode==='groove'?defaultRearGroove(spec.backThicknessMm??4.5):defaultRearRebate(18,spec.backThicknessMm??4.5);
      chosenModel='';model.value='';refresh();
    });
    control.prepend(graphic(profile));
    control.dataset.wardrobeBackMode=mode;backChoices.append(control);return control;
  });
  const gaugePanel=node('div','cad-wardrobe-setting'),gaugeChoices=node('div','cad-wardrobe-presets');
  gaugeChoices.setAttribute('role','group');gaugeChoices.setAttribute('aria-label',label('backGauge'));
  gaugePanel.append(node('h4','',label('backGauge')),gaugeChoices);
  const gaugeButtons=[4.5,6,8].map(mm=>{
    const caption=new Intl.NumberFormat(lang).format(mm)+' '+(lang==='ar'?'مم':lang==='ru'?'мм':'mm');
    const control=button(caption,()=>{
      if(wardrobeBackThickness(spec)===mm)return;
      let changed;
      try{changed=mm===6?{...spec}:resizeBackThickness(spec,mm);}
      catch(error){
        if(!(error instanceof RangeError))throw error;
        backNote.hidden=false;backNote.textContent=label('backThicknessInvalid');return;
      }
      if(mm===6)delete changed.backThicknessMm;
      if(changed.backPanel&&!validBackMachining(changed,changed.backPanel)){backNote.hidden=false;backNote.textContent=label('backThicknessInvalid');return;}
      adoptFittings(changed);chosenModel='';model.value='';refresh();
    });
    control.prepend(graphic('M3 8l12-4 6 3-12 4z M3 8v'+(mm<5?3:mm===6?4:6)+'l6 3 12-4V7'));
    control.dataset.wardrobeBackThickness=String(mm);gaugeChoices.append(control);return control;
  });
  const backInputs={};
  for(const [key,text] of [['recessMm','backRecess'],['overlapMm','backOverlap'],['grooveWidthMm','grooveWidth'],['grooveDepthMm','grooveDepth'],['rearLandMm','grooveLand']]){
    const input=node('input');input.type='number';input.step='any';input.inputMode='decimal';
    input.dataset.wardrobeBackDimension=key;backInputs[key]=input;
    input.addEventListener('change',()=>{
      if(!spec.backPanel)return;
      const candidate={...spec.backPanel,[key]:input.valueAsNumber};
      if(!validBackMachining(spec,candidate)){
        input.value=String(spec.backPanel[key]);backNote.textContent=label('backInvalid');return;
      }
      spec.backPanel=candidate;chosenModel='';model.value='';refresh();
    });
    backMeasurements.append(settingNode(label(text),input));
  }
  const splitPanel=node('div','cad-wardrobe-setting'),splitChoices=node('div','cad-wardrobe-presets');
  const splitSelect=node('select'),splitTotal=node('p','cad-wardrobe-fitting-help');
  splitSelect.dataset.wardrobeBackSheets='';splitTotal.dataset.wardrobeBackSummary='';
  splitPanel.append(node('h4','',label('backDivision')),splitChoices,settingNode(label('splitCount'),splitSelect),splitTotal);
  const sheetPlan=run=>backSegmentation({width:run.width,bays:run.bays,backPanel:spec.backPanel});
  const splitButtons=[['auto','splitAuto','M3 4h18v16H3z M9 4v16 M15 4v16'],['single','splitSingle','M3 4h18v16H3z'],['manual','splitManual','M3 4h18v16H3z M14 4v16']].map(([mode,key,path])=>{
    const control=button(label(key),()=>{
      if((spec.backPanel.splitMode||'single')===mode)return;
      const actual=sheetPlan(currentRun()).segments.length;
      spec.backPanel={...spec.backPanel,splitMode:mode};
      if(mode==='manual')spec.backPanel.segmentCount=actual;
      else delete spec.backPanel.segmentCount;
      chosenModel='';model.value='';refresh();
    });
    control.prepend(graphic(path));control.dataset.wardrobeBackSplit=mode;splitChoices.append(control);return control;
  });
  splitSelect.addEventListener('change',()=>{
    spec.backPanel={...spec.backPanel,splitMode:'manual',segmentCount:Number(splitSelect.value)};
    chosenModel='';model.value='';refresh();
  });
  editorGroup(panels.get('dimensions'),'backMount','outside',back.parentElement,backChoices,gaugePanel,backMeasurements,backNote,splitPanel);
  function syncBackSheetSummary(){
    if(splitPanel.hidden)return;
    const fmt=new Intl.NumberFormat(lang,{maximumFractionDigits:3}),units=lang==='ar'?'مم':lang==='ru'?'мм':'mm';
    const line=run=>{
      const sheets=localParts[run].filter(p=>p.id==='back'||p.backSegment);
      const widths=sheets.map(p=>fmt.format(p.width)+' × '+fmt.format(p.height)).join(' / ');
      const gaps=sheets.slice(1).map((p,i)=>fmt.format(p.backSegment.leftMm-sheets[i].backSegment.rightMm));
      const clearance=gaps.length?' · '+label('splitClearance')+' '+[...new Set(gaps)].join(' / ')+' '+units:'';
      return fmt.format(sheets.length)+' · '+widths+' '+units+clearance;
    };
    splitTotal.textContent=label('splitResult')+' · '+(spec.returnWing?label('mainWall')+' · ':'')+line('main')+(spec.returnWing?' · '+label('returnWall')+' · '+line('return'):'');
  }
  function syncBackPanel(){
    const mode=selectedBackMode(),machined=Boolean(spec.back&&spec.backPanel),allowed=canUseRearRebate(spec);
    gaugePanel.hidden=!spec.back;
    for(const button of gaugeButtons){
      const n=Number(button.dataset.wardrobeBackThickness);
      button.hidden=mode!=='surface'&&n===6;
      button.setAttribute('aria-pressed',String(n===wardrobeBackThickness(spec)));
    }
    splitPanel.hidden=!machined||mode!=='rebate';
    if(!splitPanel.hidden){
      const splits=sheetPlan(spec),wing=spec.returnWing?sheetPlan(spec.returnWing):null;
      const maxCount=Math.max(splits.availableCount,wing?.availableCount||1),choice=spec.backPanel.splitMode||'single';
      for(const b of splitButtons)b.setAttribute('aria-pressed',String(b.dataset.wardrobeBackSplit===choice));
      splitSelect.parentElement.hidden=choice!=='manual';
      if(splitSelect.options.length!==maxCount){
        splitSelect.replaceChildren();
        for(let n=1;n<=maxCount;n++)splitSelect.add(new Option(String(n),String(n)));
      }
      splitSelect.value=String(Math.min(maxCount,spec.backPanel.segmentCount||1));
    }
    backChoices.hidden=!spec.back;backMeasurements.hidden=!machined;
    const shallow=allowed&&!validBackMachining(spec,defaultRearGroove(spec.backThicknessMm??4.5));
    backNote.hidden=!spec.back||(!machined&&allowed&&!shallow);
    for(const control of backModes){
      const key=control.dataset.wardrobeBackMode;
      const candidate=key==='groove'?defaultRearGroove(spec.backThicknessMm??4.5):defaultRearRebate(18,spec.backThicknessMm??4.5);
      control.disabled=key!=='surface'&&(!allowed||(!validBackMachining(spec,candidate)&&mode!==key));
      if(control.disabled)control.title=label(allowed?'grooveShallow':'backUnsupported');else control.removeAttribute('title');
      control.setAttribute('aria-pressed',String(spec.back&&control.dataset.wardrobeBackMode===mode));
    }
    if(!machined){backNote.textContent=!allowed?label('backUnsupported'):shallow?label('grooveShallow'):'';return;}
    for(const [key,input] of Object.entries(backInputs)){
      input.parentElement.hidden=!Object.hasOwn(spec.backPanel,key);
      if(!input.parentElement.hidden)input.value=String(spec.backPanel[key]);
    }
    const format=new Intl.NumberFormat(lang,{maximumFractionDigits:3}),unitLabel=lang==='ar'?'مم':lang==='ru'?'мм':'mm';
    const measurement=n=>format.format(n)+' '+unitLabel;
    const inset=measurement(backShoulder(spec.backPanel)-wardrobeBackThickness(spec));
    const note=mode==='groove'?label('grooveHint'):label('backSeatHint')+' '+measurement(spec.backPanel.overlapMm);
    backNote.textContent=label('backInset')+' '+inset+' · '+note;
  }
  const baySwitch=node('div','cad-wardrobe-bay-strip');
  baySwitch.setAttribute('role','group');baySwitch.setAttribute('aria-label',label('layout'));
  baySwitch.dataset.wardrobeBayStrip='';stage.append(baySwitch);
  baySwitch.addEventListener('keydown',event=>{
    const rtl=getComputedStyle(baySwitch).direction==='rtl',last=currentRun().bays.length-1;
    const keys={Home:0,End:last,ArrowLeft:selected+(rtl?1:-1),ArrowRight:selected+(rtl?-1:1)};
    if(!Object.hasOwn(keys,event.key))return;
    event.preventDefault();selectBay(Math.max(0,Math.min(last,keys[event.key])));
  });
  const carousel=node('div','cad-wardrobe-modules'),moduleStrip=node('div','cad-wardrobe-module-strip'),moduleButtons=new Map();
  moduleStrip.dataset.wardrobeModuleStrip='';moduleStrip.setAttribute('role','group');moduleStrip.setAttribute('aria-label',label('layout'));
  carousel.append(moduleStrip);
  let moduleFamily='grid';
  const libraryToggle=button('',()=>{moduleFamily=moduleFamily==='grid'?'featured':'grid';drawerFilter='all';filterModules();});
  libraryToggle.classList.add('cad-wardrobe-icon-action');
  libraryToggle.dataset.wardrobeModuleFamily='';
  const filterGroup=node('div','cad-wardrobe-presets'),filterTitle=node('h4','',label('drawerFilter')),filterButtons=new Map();
  let drawerFilter='all';
  filterTitle.id=uid+'-drawer-filter';filterGroup.setAttribute('role','group');filterGroup.setAttribute('aria-labelledby',filterTitle.id);
  for(const [value,key] of [['all','allLayouts'],['internal','internalLayouts'],['external','externalLayouts']]){
    const control=decorate(button(label(key),()=>{drawerFilter=value;filterModules();}),value==='all'?'grid':value==='internal'?'inside':'outside');
    control.dataset.wardrobeDrawerLayout=value;filterButtons.set(value,control);filterGroup.append(control);
  }
  const layoutTitle=node('h4','cad-wardrobe-layout-title',label('chooseLayout'));
  filterGroup.classList.add('cad-wardrobe-drawer-options');
  filterTitle.className='cad-wardrobe-drawer-title';
  panels.get('layout').prepend(layoutTitle,carousel,filterTitle,filterGroup);
  let activeModules=moduleLayouts;
  function clearModule(bay){const copy={...bay};delete copy.moduleLayout;return copy;}
  function validModuleBays(bays,target=wall){
    try{
      const candidate=target==='main'?{...spec,bays}:{...spec,returnWing:{...spec.returnWing,bays}};
      buildWardrobe(target==='main'?candidate:returnSpec(candidate),lang);
      validateConfiguredPartCount(candidate);
      return true;
    }catch(error){
      if(!(error instanceof RangeError))throw error;
      status.textContent=label(['partLimit','bayWidth','bayHeight'].includes(error.code)?error.code:'size');return false;
    }
  }
  const endHint=node('p','cad-status',label('endModuleHint'));endHint.dataset.wardrobeAngleHint='';endHint.hidden=true;
  panels.get('layout').append(endHint);
  function fillModuleStrip(){
    moduleButtons.clear();moduleStrip.replaceChildren();
    const end=!!spec.endAngle;endHint.hidden=!end;
    filterButtons.get('external').disabled=end;
    if(end&&drawerFilter==='external')drawerFilter='all';
    libraryToggle.replaceChildren(graphic(actionIcons.grid),moduleFamily==='grid'?label('moduleFeatured'):label('gridLibrary'));
    libraryToggle.dataset.wardrobeModuleFamily=moduleFamily;
    const candidates=moduleFamily==='featured'?moduleLayouts:gridModuleLayouts.filter(layout=>
      drawerFilter==='all'||(drawerFilter==='external')===layout.external);
    activeModules=end?candidates.filter(layout=>!layout.drawers):candidates;
    if(!activeModules.length){drawerFilter='all';activeModules=[moduleLayouts.find(layout=>layout.id==='open')];}
    filterGroup.hidden=filterTitle.hidden=moduleFamily!=='grid';
    for(const [key,control] of filterButtons)control.setAttribute('aria-pressed',String(key===drawerFilter));
    for(const layout of activeModules){
      const trigger=button('',()=>{
        const bays=currentRun().bays.slice();
        bays[selected]={...clearModule(bays[selected]),shelves:layout.shelves,drawers:layout.drawers,rail:layout.rail,
          ...(layout.stack?{moduleLayout:layout.id}:{})};
        if(!validModuleBays(bays))return;
        currentRun().bays=bays;chosenModel='';model.value='';preset='';guideActive=true;
        syncBay();refresh('',true,{moduleOnly:true});
        bayGuide.pulse();
      });
      trigger.dataset.wardrobeModule=layout.id;
      const name=layout.names?.[index]??label(layout.caption);
      const caption=node('span','cad-wardrobe-layout-name',name);
      trigger.classList.add('cad-wardrobe-layout-choice');
      trigger.title=name;trigger.setAttribute('aria-label',name);trigger.append(caption);
      moduleButtons.set(layout.id,trigger);moduleStrip.append(trigger);
    }
  }
  fillModuleStrip();
  const moduleRail=mountCardRail(moduleStrip,carousel,'wardrobeModulePage');
  function filterModules(){fillModuleStrip();moduleRail.reset();syncModuleCards();}
  panels.get('layout').append(libraryToggle);
  function mountCardRail(rail,container,pageKey){
    const direction=lang==='ar'?-1:1;
    let count=1,goal=null,drag=null,suppressClick=false,cardFrame=0,pendingCard=null;
    const arrows=['modulePrev','moduleNext'].map((key,i)=>{
      const step=i===0?-1:1;
      const control=button(step*direction<0?'‹':'›',()=>page(step));
      control.title=label(key);control.setAttribute('aria-label',label(key));
      control.dataset[pageKey]=i===0?'prev':'next';
      return control;
    });
    container.prepend(arrows[0]);container.append(arrows[1]);
    const extent=()=>Math.max(0,rail.scrollWidth-rail.clientWidth);
    const offset=()=>Math.max(0,direction*rail.scrollLeft);
    function updateArrows(){
      const position=offset(),end=extent();
      arrows[0].setAttribute('aria-disabled',String(position<2));
      arrows[1].setAttribute('aria-disabled',String(position>end-2));
      if(goal!==null&&Math.abs(position-goal)<2)goal=null;
    }
    function scrollTo(position,smooth=false){
      goal=Math.min(extent(),Math.max(0,position));
      const animate=smooth&&!reduced.matches&&document.documentElement.dataset.wfMotion!=='reduced';
      rail.scrollTo({left:direction*goal,behavior:animate?'smooth':'instant'});
      updateArrows();
    }
    const stride=()=>rail.firstElementChild?rail.firstElementChild.getBoundingClientRect().width+8:0;
    function page(step){
      const width=stride();if(!width)return;
      scrollTo((Math.round((goal??offset())/width)+step*count)*width,true);
    }
    function reveal(index){
      const card=rail.children[index];
      if(!card||!rail.clientWidth)return;
      const frame=rail.getBoundingClientRect(),item=card.getBoundingClientRect();
      if(item.left>=frame.left-1&&item.right<=frame.right+1)return;
      scrollTo(index*stride());
    }
    // A shelf edit replaces several LED drawings. Read the final layout once after
    // the rest of the editor's DOM writes, retaining the selected card if hidden.
    function positionNewCards(){
      cardFrame=0;
      if(pendingCard===null||!rail.clientWidth)return;
      const index=pendingCard;pendingCard=null;
      const end=extent(),target=index<count?0:Math.min(end,index*stride());
      goal=null;
      if(Math.abs(offset()-target)>1)rail.scrollTo({left:direction*target,behavior:'instant'});
      arrows[0].setAttribute('aria-disabled',String(target<2));
      arrows[1].setAttribute('aria-disabled',String(target>end-2));
    }
    function scheduleCardPosition(index){
      pendingCard=index;
      if(!cardFrame)cardFrame=requestAnimationFrame(positionNewCards);
    }
    const observer=new ResizeObserver(([entry])=>{
      const width=entry.contentRect.width;
      if(!width)return;
      const focused=[...rail.children].indexOf(document.activeElement);
      const nextCount=Math.max(1,Math.min(6,Math.floor((width+8)/88)));
      if(count!==nextCount){
        count=nextCount;
        rail.style.setProperty('--ward-page-count',String(count));
      }
      if(pendingCard!==null)scheduleCardPosition(pendingCard);
      else {reveal(focused);updateArrows();}
    });
    observer.observe(rail);
    rail.addEventListener('scroll',updateArrows,{passive:true});
    rail.addEventListener('wheel',()=>{goal=null;},{passive:true});
    rail.addEventListener('keydown',event=>{
      const index=[...rail.children].indexOf(event.target.closest('button'));if(index<0)return;
      const last=rail.children.length-1;
      const keys={ArrowRight:index+direction,ArrowLeft:index-direction,PageUp:index-count,PageDown:index+count,Home:0,End:last};
      if(!Object.hasOwn(keys,event.key))return;
      event.preventDefault();
      const next=Math.max(0,Math.min(last,keys[event.key]));
      if(event.key==='Home'||event.key==='End')scrollTo(event.key==='Home'?0:extent());
      else reveal(next);
      rail.children[next].focus({preventScroll:true});
    });
    rail.addEventListener('pointerdown',event=>{
      goal=null;suppressClick=false;
      if(event.pointerType==='mouse'&&event.button===0){
        drag={id:event.pointerId,x:event.clientX,position:rail.scrollLeft};
      }
    });
    rail.addEventListener('pointermove',event=>{
      if(drag?.id!==event.pointerId||!event.buttons)return;
      const delta=event.clientX-drag.x;
      if(!suppressClick&&Math.abs(delta)<6)return;
      if(!suppressClick){
        suppressClick=true;rail.dataset.dragging='';rail.setPointerCapture(event.pointerId);
      }
      rail.scrollLeft=drag.position-delta;
    });
    function stopDrag(){
      drag=null;delete rail.dataset.dragging;
    }
    rail.addEventListener('pointerup',stopDrag);
    rail.addEventListener('pointercancel',stopDrag);
    rail.addEventListener('lostpointercapture',stopDrag);
    rail.addEventListener('click',event=>{
      if(suppressClick&&event.detail){event.preventDefault();event.stopImmediatePropagation();suppressClick=false;}
    },true);
    updateArrows();
    return {reset(){scrollTo(0);},reveal,scheduleCardPosition,dispose(){observer.disconnect();cancelAnimationFrame(cardFrame);}};
  }
  function syncModuleCards(){
    const bay=currentRun().bays[selected];
    const lift=spec.baseStyle==='recessed'?wardrobePlinth.height:0;
    const clear=spec.atticRoof&&localParts[wall].length?measureBay(spec,localParts[wall],selected):null;
    const height=clear?clear.height+2*localParts[wall].find(p=>p.id==='base').thickness+lift:spec.height;
    for(const layout of activeModules){
      const active=layout.stack?layout.id===bay.moduleLayout:
        !bay.moduleLayout&&layout.shelves===bay.shelves&&layout.drawers===bay.drawers&&layout.rail===bay.rail;
      const control=moduleButtons.get(layout.id),signature=height+'-'+lift;
      if(control.getAttribute('aria-pressed')!==String(active))control.setAttribute('aria-pressed',String(active));
      if(control.dataset.artHeight===signature)continue;
      control.dataset.artHeight=signature;
      let stations;
      if(Number.isFinite(height)&&spec.height>=wardrobeLimits.height[0]){
        try{
          stations=resolveWardrobeStations({...layout,moduleLayout:layout.stack?layout.id:undefined},height-lift);
        }catch(error){if(!(error instanceof RangeError))throw error;}
      }
      const diagram=art('layout',{stations,height,lift});diagram.classList.add('cad-wardrobe-layout-art');
      control.querySelector('.cad-wardrobe-layout-art')?.remove();control.prepend(diagram);
      control.disabled=!stations;
      control.title=stations?control.getAttribute('aria-label'):label('bayHeight');
    }
  }
  function selectBay(value){
    const focusBay=baySwitch.contains(document.activeElement);
    const closeDrawers=inspection.drawers;
    selected=Number(value);guideActive=true;
    syncBay();
    draw({selectionOnly:!closeDrawers&&!inspectFittings});
    bayGuide.pulse();
    if(focusBay){
      const current=baySwitch.querySelector('[aria-pressed=true]');
      current?.focus({preventScroll:true});
    }
    const current=baySwitch.querySelector('[aria-pressed=true]');
    if(current)animateTool(current.firstElementChild,{transform:['scale(.8)','scale(1.08)','scale(1)']},{duration:250});
    if(active==='hardware')showHardware();
  }
  field('layout','bay',label('bay'),'select',selectBay);
  field('hardware','hardwareBay',label('bay'),'select',selectBay);

  const doorPanel=panels.get('doors');
  doorPanel.classList.add('cad-wardrobe-door-panel');
  function doorSection(key,caption,initiallyOpen){
    const section=node('details','cad-wardrobe-door-section'),summary=node('summary'),body=node('div','cad-wardrobe-door-body');
    section.dataset.wardrobeDoorSection=key;section.open=initiallyOpen;
    summary.append(graphic(actionIcons[key==='configuration'?'sliders':'palette']),node('span','cad-wardrobe-door-label',label(caption)));section.append(summary,body);doorPanel.append(section);
    return {section,summary,body};
  }
  const configSection=doorSection('configuration','doorConfiguration',false);
  const configSummary=node('span','cad-wardrobe-door-current');configSection.summary.append(configSummary);
  const materialSection=doorSection('materials','doorSurfaces',true);
  const noLeaf=node('p','cad-status',label('chooseDoor'));materialSection.body.append(noLeaf);
  // These native fields remain the form's source of truth. The segmented controls dispatch the same change.
  const doorBay=field('doors','doorBay',label('bay'),'select',selectBay);
  doorBay.parentElement.hidden=true;
  const leafSelector=field('doors','doorLeaves',label('doors'),'select',value=>{changeBay('doors',Number(value));fields.doors.value=value;preset='';});
  range('doors').forEach(n=>choice(leafSelector,n,format.format(n)));
  const motionSelect=field('doors','doorMotion',label('doorMotion'),'select',value=>{
    const bay=currentRun().bays[selected];
    if(value==='bifold')bay.doorMotion=value;else delete bay.doorMotion;
  });
  for(const mode of ['hinged','bifold'])choice(motionSelect,mode,label(mode));
  const hingeSide=field('doors','hingeSide',label('hingeSide'),'select',value=>{currentRun().bays[selected].hingeSide=value;});
  choice(hingeSide,'left',label('personLeft'));choice(hingeSide,'right',label('personRight'));
  const countOptions=node('div','cad-wardrobe-door-count');
  countOptions.setAttribute('role','group');countOptions.setAttribute('aria-label',label('doors'));
  const countCards=['noDoors','singleDoor','doubleDoors'].map((key,value)=>{
    const control=button(label(key),()=>{
      leafSelector.value=String(value);leafSelector.dispatchEvent(new Event('change',{bubbles:true}));
    });
    control.dataset.wardrobeDoorCount=String(value);
    control.prepend(art('doors',{count:value}));countOptions.append(control);return control;
  });
  const allOpen=decorate(button(label('noDoorsAll'),()=>{
    if(!parts.length)return;
    for(const run of [spec,spec.returnWing])for(const bay of run?.bays??[]){
      bay.doors=0;delete bay.doorMotion;
    }
    openedByWall.main.clear();openedByWall.return.clear();personOpened.clear();allDoors=false;
    chosenModel='';model.value='';refresh();
  }),'cabinets');
  allOpen.dataset.wardrobeOpenCabinet='';
  const previewDoor=decorate(button(label('previewDoor'),()=>toggleDoorByTouch(selected)),'door');
  previewDoor.dataset.wardrobePreviewDoor='';
  doorPanel.prepend(countOptions,previewDoor);
  configSection.body.append(leafSelector.parentElement,motionSelect.parentElement,hingeSide.parentElement,allOpen);
  const leafChoices=[];
  const leafFields=['leafLeft','leafRight'].map((key,i)=>{
    const input=field('doors',key,label(key),'select',value=>{
      const bay=currentRun().bays[selected],materials=Array.from({length:bay.doors},(_,n)=>bay.leafMaterials?.[n]||'wood');
      materials[i]=value;bay.leafMaterials=materials;
    });
    input.dataset.wardrobeLeafMaterial=String(i+1);
    const row=node('div','cad-wardrobe-leaf-group'),title=node('span','cad-wardrobe-leaf-title'),group=node('div','cad-wardrobe-material-choices');
    row.dataset.wardrobeLeaf=String(i+1);title.id=uid+'-material-'+i;
    group.setAttribute('role','radiogroup');group.setAttribute('aria-labelledby',title.id);
    row.append(title,group);materialSection.body.append(row);input.parentElement.hidden=true;
    for(const material of ['wood','smoked-glass','aluminium','mirror']){
      choice(input,material,label(material));
      const control=button(label(material),()=>{
        if(input.disabled||input.value===material)return;
        input.value=material;input.dispatchEvent(new Event('change',{bubbles:true}));
      });
      control.replaceChildren(art('leaf',{finish:material}),node('span','',label(material)));
      control.dataset.wardrobeDoorMaterial=material;control.setAttribute('role','radio');group.append(control);
    }
    group.addEventListener('keydown',event=>{
      const buttons=[...group.children],at=buttons.indexOf(event.target);
      if(at<0)return;
      let next;
      if(event.key==='ArrowLeft'||event.key==='ArrowRight')next=(at+(event.key==='ArrowRight'?1:-1)*(lang==='ar'?-1:1)+buttons.length)%buttons.length;
      else if(event.key==='ArrowDown')next=(at+1)%buttons.length;
      else if(event.key==='ArrowUp')next=(at+buttons.length-1)%buttons.length;
      else if(event.key==='Home')next=0;
      else if(event.key==='End')next=buttons.length-1;
      else return;
      event.preventDefault();buttons[next].focus({preventScroll:true});buttons[next].click();
    });
    leafChoices.push({row,title,group});
    return input;
  });
  const frontDetail=field('doors','frontDetail',label('woodFrontSurface'),'select',value=>{
    currentRun().bays[selected].frontDetail=value;
  });
  choice(frontDetail,'plain',label('plainFront'));choice(frontDetail,'ribbed',label('ribbedFront'));
  materialSection.body.append(frontDetail.parentElement);
  const led=field('review','led',label('led'),'checkbox',value=>{
    spec.led=value;
    for(const run of [spec,spec.returnWing])for(const bay of run?.bays||[])delete bay.led;
  });led.dataset.wardrobeLed='';
  const bayLight=node('fieldset','cad-wardrobe-bay-light'),lightRail=node('div','cad-wardrobe-modules');
  const lightStrip=node('div','cad-wardrobe-module-strip');
  lightStrip.dataset.wardrobeLightStrip='';lightRail.append(lightStrip);
  const lightLegend=node('legend','',label('bayLight'));lightLegend.prepend(graphic('M9 18h6m-5 3h4m-5-5v-1.2A5 5 0 1 1 15 15v1 M12 1v1m8 3-1 1M4 5l1 1'));
  const temperatureGroup=node('div','cad-wardrobe-led-temperatures');
  const toneTitle=node('p','cad-wardrobe-light-hint',label('lightTemperature'));
  toneTitle.id=uid+'-light-temperature';temperatureGroup.setAttribute('role','group');temperatureGroup.setAttribute('aria-labelledby',toneTitle.id);
  const temperatureCards=new Map();
  for(const [index,temperature] of wardrobeLedTemperatures.entries()){
    const card=button('',()=>{
      const bay=currentRun().bays[selected];
      if((bay.ledTemperature??3000)===temperature)return;
      bay.ledTemperature=temperature;guideActive=true;refresh();
    });
    card.dataset.wardrobeLedTemperature=temperature;
    const dot=node('span','cad-wardrobe-led-tone');dot.setAttribute('aria-hidden','true');
    card.append(dot,node('span','',label(['lightWarm','lightNeutral','lightCool'][index])),node('bdi','',temperature+' K'));
    temperatureCards.set(temperature,card);temperatureGroup.append(card);
  }
  const profileGroup=node('div','cad-wardrobe-led-profiles');
  const profileTitle=node('p','cad-wardrobe-light-hint',label('lightProfile'));
  profileTitle.id=uid+'-light-profile';profileGroup.setAttribute('role','group');profileGroup.setAttribute('aria-labelledby',profileTitle.id);
  const profileCards=new Map();
  for(const [key,title,outline] of [
    ['auto','lightAutoProfile','M3 18h9v-4H3z M16 3l1.3 4L21 8.5l-3.7 1.4L16 14l-1.3-4.1L11 8.5 14.7 7z'],
    ['surface','lightSurfaceProfile','M2 17h20M5 16V9h14v7M7 10h10'],
    ['recessed','lightRecessedProfile','M2 12h4v5h12v-5h4M5 11h14M8 13h8'],
    ['angled','lightAngledProfile','M2 18h20M5 17V6l14 11zM7 8l10 8']
  ]){
    const card=button('',()=>{
      const bay=currentRun().bays[selected];
      if((bay.ledProfile??'auto')===key)return;
      if(key==='auto')delete bay.ledProfile;else bay.ledProfile=key;
      if(!(bay.led??spec.led))setBayLight(true);else{guideActive=true;refresh();}
    });
    card.dataset.wardrobeLedProfile=key;card.append(graphic(outline),node('span','',label(title)));
    profileCards.set(key,card);profileGroup.append(card);
  }
  bayLight.append(lightLegend,node('p','cad-wardrobe-light-hint',label('lightHelp')),lightRail,profileTitle,profileGroup,toneTitle,temperatureGroup);
  const lightCarousel=mountCardRail(lightStrip,lightRail,'wardrobeLightPage');
  function setBayLight(enabled){
    const bay=currentRun().bays[selected];
    guideActive=true;
    bay.led=enabled;
    if(enabled){
      if(bay.doors&&!allDoors)openBays.add(selected);
      if(elevation){elevation=false;measured=false;}
    }
    refresh();
    if(enabled&&!session&&parts.length)startRealism();
    motion.activate(quickLight);
  }
  let lightCardSignature='',lightCards=new Map();
  const mountTitles={none:'lightOff',top:'lightTop',left:'lightLeft',right:'lightRight',allShelves:'lightShelves'};
  function activeMounts(bay,available){
    if(!(bay.led??spec.led))return [];
    const chosen=available.filter(mount=>(bay.ledMounts??['top']).includes(mount.key)).map(mount=>mount.key);
    return chosen.length?chosen:available.slice(0,1).map(mount=>mount.key);
  }
  function toggleLightMount(key){
    if(key==='none'){setBayLight(false);return;}
    const bay=currentRun().bays[selected],mounts=wardrobeLightMounts(localParts[wall],selected);
    const keys=key==='allShelves'?mounts.filter(item=>item.key.startsWith('shelf-')).map(item=>item.key):[key];
    if(!keys.length||!keys.every(id=>mounts.some(mount=>mount.key===id)))return;
    const next=new Set(activeMounts(bay,mounts)),remove=keys.every(id=>next.has(id));
    for(const id of keys){if(remove)next.delete(id);else next.add(id);}
    if(next.size)bay.ledMounts=mounts.map(item=>item.key).filter(id=>next.has(id));
    setBayLight(next.size>0);
  }
  function syncLightCards(){
    const bay=currentRun().bays[selected],available=wardrobeLightMounts(localParts[wall],selected);
    const shelves=available.filter(item=>item.key.startsWith('shelf-'));
    const signature=[wall,selected,spec.height,...available.flatMap(item=>[item.key,Math.round(item.center[2])])].join('|');
    const rebuilt=signature!==lightCardSignature;
    if(rebuilt){
      lightCardSignature=signature;lightCards.clear();lightStrip.replaceChildren();
      for(const key of ['none',...available.filter(item=>item.key==='top').map(item=>item.key),...(shelves.length>1?['allShelves']:[]),...shelves.map(item=>item.key),...available.filter(item=>item.key==='left'||item.key==='right').map(item=>item.key)]){
        const title=mountTitles[key]?label(mountTitles[key]):label('lightShelf')+' '+format.format(shelves.findIndex(item=>item.key===key)+1);
        const card=button('',()=>toggleLightMount(key));card.dataset.wardrobeLedMount=key;
        if(key==='none'||key==='top')card.dataset.wardrobeBayLight=key==='top'?'internal':'none';
        card.classList.add('cad-wardrobe-light-card');
        card.append(art('light',{mounts:available,height:spec.height,key}),node('span','',title));lightCards.set(key,card);lightStrip.append(card);
      }
    }
    const selectedMounts=activeMounts(bay,available);
    for(const [profile,card] of profileCards){
      card.setAttribute('aria-pressed',String(profile===(bay.ledProfile??'auto')));card.disabled=!available.length;
    }
    for(const [temperature,card] of temperatureCards){
      card.setAttribute('aria-pressed',String(temperature===(bay.ledTemperature??3000)));card.disabled=!available.length;
    }
    for(const [key,card] of lightCards){
      const active=key==='none'?!selectedMounts.length:key==='allShelves'?shelves.every(item=>selectedMounts.includes(item.key)):selectedMounts.includes(key);
      card.setAttribute('aria-pressed',String(active));card.disabled=!available.length;
    }
    if(rebuilt){
      const key=selectedMounts.length&&lightCards.has('allShelves')&&shelves.every(item=>selectedMounts.includes(item.key))?'allShelves':selectedMounts[0];
      lightCarousel.scheduleCardPosition(Math.max(0,[...lightCards.keys()].indexOf(key)));
    }
  }
  const flipBays=button(label('flipBays'),()=>{
    const run=currentRun(),count=run.bays.length;if(count<2)return;
    session?.controller?.settlePersonDoor();
    run.bays.reverse();selected=count-1-selected;
    const open=[...openBays];openBays.clear();
    for(const i of open)openBays.add(count-1-i);
    const leaves=[...personOpened].filter(id=>id.startsWith('wing-')===(wall==='return'));
    for(const id of leaves)personOpened.delete(id);
    for(const id of leaves){
      const [,index,leaf]=/bay-(\d+)-door-([12])$/.exec(id);
      personOpened.add(leafId(wall,count-Number(index),Number(leaf)));
    }
    if(previousView){previousView.open[wall]=previousView.open[wall].map(i=>count-1-i);}
    syncBay();refresh();
  });
  carousel.after(bayLight);
  const contentsTray=node('div','cad-wardrobe-base-cards');
  function getRoomView(){
    return elevation||exploded||sceneChoice.value!=='room'||root.dataset.wardrobeRenderer!=='realistic'||session?.readyRevision!==revision?null:
      session?.host.querySelector('model-viewer[data-state=ready][data-room=true][data-room-preset="'+currentRoomKey+'"]')||null;
  }
  const getRoomColors=()=>sceneChoice.value==='room'&&currentRoomKey==='adaptive'?roomColors:null;
  const getReportRoomPreset=()=>sceneChoice.value==='room'?currentRoomKey:'adaptive';
  const roomCaptureOptions={getRoomView,getRoomColors,getReportRoomPreset,getRoomPreset:()=>currentRoomKey,getRoomPeriod:()=>roomPeriod};
  const capacityReport=mountWardrobeCapacityReport(root,{lang,core,...roomCaptureOptions,getDesign:()=>{
    const openRun=(key,bays)=>bays.reduce((displayed,bay,i)=>bay.doors?inspectBay(displayed,i,{doors:true}):displayed,localParts[key]);
    const main=openRun('main',spec.bays);
    const reportParts=spec.returnWing&&main.length?assembleConfiguredWardrobe(spec,lang,main,openRun('return',spec.returnWing.bays)):main;
    const measures=[['width',spec.width],['depth',spec.depth],['height',spec.height]];
    if(spec.returnWing)measures.push(['returnWall',spec.returnWing.width]);
    const surfaces=[
      ['exteriorFinish',main.find(part=>part.id==='base')],
      ['interiorFinish',main.find(part=>part.id.startsWith('bay-')&&part.id.includes('-shelf-'))||main.find(part=>/^upright-[2-9]/.test(part.id)&&part.finish===spec.interiorFinish)],
      ['backFinish',main.find(part=>part.id==='back'||part.backSegment)]
    ].filter(([,part])=>part).map(([key,part])=>label(key)+' · '+part.material);
    const interiors=(run,runSpec)=>({
      run,width:runSpec.width,height:runSpec.height,depth:runSpec.depth,bayCount:runSpec.bays.length,
      parts:withHardware(localParts[run].filter(part=>!/^bay-\d+-door-\d+$/.test(part.id)),null,run==='return'?'wing-':'')
        .map(part=>({...part,wardrobeRun:run,previewContents:true}))
    });
    const interiorRuns=[interiors('main',spec)];
    if(spec.returnWing)interiorRuns.push(interiors('return',returnSpec(spec)));
    return {name:designName(),surfaces,interiorRuns,dimensions:measures.map(([key,value])=>[label(key),value]),parts:withHardware(reportParts)};
  }});
  const contentsCards=[true,false].map(filled=>{
    const control=button(label(filled?'contentsShow':'contentsHide'),()=>{
      showContents=filled;
      if(filled){
        elevation=false;view='exterior';allDoors=true;
        if(!session&&parts.length)startRealism();
      }
      draw();
    });
    control.dataset.wardrobeContents=filled?'filled':'empty';
    control.prepend(art('contents',{filled}));contentsTray.append(control);
    return control;
  });
  editorGroup(panels.get('layout'),'contents','cabinets',contentsTray,capacityReport.open);
  flipBays.dataset.wardrobeFlipBays='';panels.get('layout').append(flipBays);
  function syncOptions(){
    const bay=currentRun().bays[selected];
    for(const control of [fields.bays,fields.drawers,fields.doors,fields.doorLeaves,fields.joinery]){
      if(!control)continue;
      control.disabled=!!spec.endAngle;
      if(spec.endAngle)control.title=label('endModuleHint');else control.removeAttribute('title');
    }
    motionSelect.disabled=bay.doors!==2;motionSelect.parentElement.hidden=motionSelect.disabled;
    motionSelect.value=bay.doorMotion||'hinged';
    hingeSide.disabled=bay.doors!==1;hingeSide.parentElement.hidden=hingeSide.disabled;hingeSide.value=bay.hingeSide||'left';
    leafFields.forEach((input,i)=>{
      const {row,title,group}=leafChoices[i];
      input.disabled=row.hidden=i>=bay.doors;
      title.textContent=label(bay.doors===1?'singleLeaf':i===0?'leafLeft':'leafRight');
      input.previousElementSibling.textContent=title.textContent;input.value=bay.leafMaterials?.[i]||'wood';
      for(const control of group.children){
        const checked=control.dataset.wardrobeDoorMaterial===input.value;
        control.setAttribute('aria-checked',String(checked));control.tabIndex=checked&&!row.hidden?0:-1;
      }
    });
    noLeaf.hidden=bay.doors>0;
    const hasWoodDoor=Array.from({length:bay.doors},(_,i)=>bay.leafMaterials?.[i]||'wood').includes('wood');
    frontDetail.disabled=!hasWoodDoor||!['plain','ribbed'].includes(bay.frontDetail);
    frontDetail.parentElement.hidden=frontDetail.disabled;
    frontDetail.value=bay.frontDetail||'plain';
    materialSection.section.hidden=bay.doors===0;
    previewDoor.hidden=bay.doors===0;
    countCards.forEach((card,i)=>{card.disabled=!!spec.endAngle&&i>0;card.setAttribute('aria-pressed',String(bay.doors===i));});
    allOpen.disabled=!parts.length||![spec,spec.returnWing].some(run=>run?.bays.some(item=>item.doors>0));
    configSummary.textContent=label(bay.doors===0?'noDoors':bay.doors===1?'singleDoor':bay.doorMotion==='bifold'?'bifold':'doubleDoors');
    led.checked=Boolean(spec.led);
    flipBays.disabled=currentRun().bays.length<2;
    fields.doors.value=fields.doorLeaves.value=String(bay.doors);
    syncManualCards();
  }
  const changeBay=(key,value)=>{
    const bay=currentRun().bays[selected];
    if(['shelves','drawers','rail'].includes(key))delete bay.moduleLayout;
    if(key==='doors'&&value!==2)delete bay.doorMotion;
    if(key==='rail'&&!value){delete bay.railAccessory;delete bay.railSocket;}
    bay[key]=value;preset='';
  };
  numberSelect('weight',label('weight'),[.5,.75,1,1.25,1.5,1.75,2],value=>{
    changeBay('weight',value);syncBayStrip();
  });
  for(const key of ['shelves','drawers','doors'])numberSelect(key,label(key),range(key),value=>changeBay(key,value));
  field('layout','rail',label('rail'),'checkbox',value=>changeBay('rail',value));
  const inspectTools=node('div','cad-wardrobe-presets');
  for(const [key,caption] of [['doors','inspectDoors'],['drawers','inspectDrawers']]){
    const control=button(label(caption),()=>{
      if(key==='doors'){toggleDoorByTouch(selected);return;}
      toggleDrawer(selected,true);
    });
    decorate(control,key==='doors'?'door':'drawer');
    control.dataset.wardrobeInspect=key;
    inspectControls.set(key,control);inspectTools.append(control);
  }
  function editorGroup(panel,key,icon,...children){
    const group=node('section','cad-wardrobe-editor-group'),heading=node('h4','cad-wardrobe-group-heading',label(key));
    heading.id=uid+'-'+key;heading.prepend(graphic(actionIcons[icon]));
    group.setAttribute('aria-labelledby',heading.id);group.append(heading,...children);panel.append(group);return group;
  }
  const layoutPanel=panels.get('layout'),manualGrid=node('div','cad-wardrobe-manual-grid');
  const manualSteppers=[];
  for(const [key,icon] of [['bay','grid'],['weight','swap'],['shelves','cabinets'],['drawers','drawer'],['doors','door'],['rail','inside']]){
    const input=fields[key],original=input.parentElement;
    const card=node('div','cad-wardrobe-adjust-card'),caption=node('label','cad-wardrobe-adjust-title',original.firstElementChild.textContent);
    card.dataset.wardrobeAdjust=key;
    input.id=uid+'-adjust-'+key;caption.htmlFor=input.id;
    caption.prepend(graphic(actionIcons[icon]));
    card.append(caption);
    if(key==='rail'){
      // Keep the native checkbox and its keyboard behaviour; its whole label toggles it.
      caption.append(input);caption.classList.add('cad-wardrobe-adjust-switch');
    }else if(['bay','weight'].includes(key)){
      card.append(input);
    }else{
      const row=node('div','cad-wardrobe-adjust-count');
      const step=direction=>{
        const change=button(direction<0?'−':'+',()=>{
          const index=input.selectedIndex+direction;
          if(input.disabled||index<0||index>=input.options.length)return;
          input.selectedIndex=index;input.dispatchEvent(new Event('change',{bubbles:true}));
        });
        change.replaceChildren(node('span','cad-step-symbol',change.textContent));
        change.dataset.wardrobeAdjustStep=String(direction);
        change.setAttribute('aria-label',label(direction<0?'decrease':'increase')+' '+label(key));
        manualSteppers.push({input,change,direction});
        return change;
      };
      row.append(step(-1),input,step(1));card.append(row);
    }
    original.remove();manualGrid.append(card);
  }
  function syncManualCards(){
    for(const {input,change,direction} of manualSteppers){
      const next=input.selectedIndex+direction;
      change.disabled=input.disabled||next<0||next>=input.options.length;
    }
  }
  // Apply an edit atomically. Caught fitting/geometry errors leave the current
  // camera, history, machining data and the user's manual selections intact.
  function commitBaySet(side,bays){
    if(!validModuleBays(bays,side))return false;
    const run=side==='main'?spec:spec.returnWing;
    try{
      const candidate=resolveWardrobeFittings(side==='main'?{...spec,bays}:{...spec,returnWing:{...run,bays}},lang);
      const issueKey=issue=>[issue.code,issue.bay,issue.partId].join('/');
      const currentIssues=new Set(hardware.issues.map(issueKey));
      const primary=side==='main'?buildWardrobe(candidate,lang):localParts.main;
      const returnLocal=side==='return'?buildWardrobe(returnSpec(candidate),lang):localParts.return;
      const nextHardware=buildConfiguredHardware(candidate,assembleConfiguredWardrobe(candidate,lang,primary,returnLocal));
      if(nextHardware.issues.some(issue=>!currentIssues.has(issueKey(issue))))return false;
    }catch(error){
      if(!(error instanceof RangeError))throw error;
      return false;
    }
    run.bays=bays;chosenModel='';model.value='';preset='';guideActive=true;
    syncBay();refresh();
    return true;
  }
  const fitCard=mountBayFit({
    node,button,decorate,icon:key=>graphic(actionIcons[key]),label,locale:index,format:n=>format.format(n),
    uid,motion,select:selectBay,commit:commitBaySet,
    source:()=>({side:wall,run:currentRun(),index:selected,unit,scale:units[unit],height:spec.height,
      roof:spec.atticRoof,lift:spec.baseStyle==='recessed'?wardrobePlinth.height:0,
      gauge:localParts[wall].find(p=>p.id==='base')?.thickness}),
    diagram:({run,height,lift,gauge,roof},i)=>{
      const h=roof?measureBay(spec,localParts[wall],i).height+2*gauge+lift:height;
      let stations;
      try{stations=resolveWardrobeStations(run.bays[i],h-lift,gauge);}
      catch(error){if(!(error instanceof RangeError))throw error;}
      return art('layout',{stations,height:h,lift});
    }
  });
  const layoutAssist=createLayoutAssist({
    lang,node,label,action:(caption,icon,handler)=>decorate(button(caption,handler),icon),
    icon:key=>graphic(actionIcons[key]),
    length:mm=>displayFormat.format(mm/units[unit])+' '+unit,
    number:value=>format.format(value),
    getSource:()=>({run:currentRun(),parts:localParts[wall],side:wall,index:selected,bay:currentRun().bays[selected]}),
    getTargets:()=>[['main',spec],['return',spec.returnWing]].flatMap(([side,run])=>
      (run?.bays||[]).flatMap((_,index)=>side===wall&&index===selected?[]:[{
        side,index,key:side+'-'+index,name:(spec.returnWing?label(side==='main'?'mainWall':'returnWall')+' · ':'')+
          label('bay')+' '+format.format(index+1)
      }])
    ),
    applyLayout:(target,layout)=>{
      const {side,index}=target??{side:wall,index:selected};
      const run=side==='main'?spec:spec.returnWing, bays=run.bays.slice();
      bays[index]={...clearModule(bays[index]),...layout};
      if(!layout.rail){delete bays[index].railAccessory;delete bays[index].railSocket;}
      return commitBaySet(side,bays);
    },
    applyLighting:targets=>{
      const source=currentRun().bays[selected];
      const keys=activeMounts(source,wardrobeLightMounts(localParts[wall],selected));
      let changed=0,adjusted=0;
      for(const {side,index} of targets){
        const lighting=matchBayLighting(keys,wardrobeLightMounts(localParts[side],index));
        if(keys.length&&lighting?.ledMounts?.length!==keys.length)adjusted++;
        if(!lighting)continue;
        const run=side==='main'?spec:spec.returnWing;
        Object.assign(run.bays[index],lighting,{ledTemperature:source.ledTemperature??3000});
        if(source.ledProfile)run.bays[index].ledProfile=source.ledProfile;else delete run.bays[index].ledProfile;
        changed++;
      }
      if(changed){guideActive=true;refresh();}
      return {changed,adjusted};
    }
  });
  // A geometry edit, bay change or unit switch invalidates these dimensions.
  // Prepare the hidden layout tab on those changes, not on its first touch.
  let measuredLayout=null;
  function syncLayoutMeasurements(){
    const local=localParts[wall];
    if(measuredLayout?.local===local&&measuredLayout.wall===wall&&measuredLayout.bay===selected&&measuredLayout.unit===unit)return;
    layoutAssist.sync();fitCard.sync();
    measuredLayout={local,wall,bay:selected,unit};
  }
  layoutPanel.insertBefore(layoutAssist.card,bayLight);
  layoutTitle.before(fitCard.panel);
  bayLight.append(layoutAssist.lighting);
  editorGroup(layoutPanel,'manualLayout','sliders',manualGrid);
  layoutPanel.append(layoutAssist.layouts);
  const layoutBraceNote=node('p','cad-muted',label('shelfStabilityCheck'));
  layoutBraceNote.setAttribute('role','status');layoutBraceNote.hidden=true;manualGrid.after(layoutBraceNote);
  editorGroup(layoutPanel,'layoutActions','grid',inspectTools,decorate(flipBays,'swap'));
  function syncBayStrip(){
    const weights=currentRun().bays.map(bay=>bay.weight??1);
    const layoutKey=weights.join(',');
    if(baySwitch.dataset.wardrobeBayLayout!==layoutKey){
      baySwitch.dataset.wardrobeBayLayout=layoutKey;
      baySwitch.replaceChildren(...weights.map((weight,i)=>{
        const name=format.format(i+1);
        const control=button(name,()=>selectBay(i));
        control.dataset.wardrobeBay=String(i);
        control.style.flexGrow=String(weight);
        control.replaceChildren(art('bays',{weights,index:i}),node('bdi','cad-wardrobe-bay-number',name));
        control.setAttribute('aria-label',label('bay')+' '+name);
        return control;
      }));
    }
    for(const [i,control] of Array.from(baySwitch.children).entries()){
      control.tabIndex=i===selected?0:-1;
      control.setAttribute('aria-pressed',String(i===selected));
    }
  }
  function syncBay(){
    const layoutId=currentRun().bays[selected].moduleLayout;
    if(layoutId){
      if(!activeModules.some(layout=>layout.id===layoutId)){
        moduleFamily='grid';drawerFilter='all';filterModules();
      }
      moduleRail.reveal(activeModules.findIndex(layout=>layout.id===layoutId));
    }
    inspection.drawers=false;
    for(const input of [fields.bay,fields.hardwareBay,fields.doorBay]){
      input.replaceChildren();currentRun().bays.forEach((_,i)=>choice(input,i,label('bay')+' '+format.format(i+1)));
      input.value=String(selected);
    }
    syncModuleCards();
    syncBayStrip();
    const weight=currentRun().bays[selected].weight??1;
    for(const opt of fields.weight.querySelectorAll('[data-custom]'))opt.remove();
    if(!Array.from(fields.weight.options).some(option=>option.value===String(weight))){
      choice(fields.weight,weight,format.format(weight));fields.weight.lastElementChild.dataset.custom='';
    }
    for(const key of ['weight','shelves','drawers','doors'])fields[key].value=String(currentRun().bays[selected][key]??1);
    syncOptions();fields.rail.checked=currentRun().bays[selected].rail;
  }
  const hardwarePanel=panels.get('hardware'),hardwareControls={};
  const joinery=field('hardware','joinery',label('joinery'),'select',value=>{
    setFittingMode('joinery','manual');
    spec.joinery=value;
    if(value!=='zikon-808')delete spec.joineryShelves;
  });
  joinery.dataset.wardrobeHardware='joinery';choice(joinery,'none',label('none'));choice(joinery,'minifix-15','Häfele Minifix 15');choice(joinery,'zikon-808','WOW Zikon 808 / 810');
  const fixedShelves=field('hardware','joineryShelves',label('fixedShelfKit'),'checkbox',enabled=>{
    if(enabled)spec.joineryShelves=true;else delete spec.joineryShelves;
  });
  const shelfAssembly=node('fieldset','cad-wardrobe-door-section');
  shelfAssembly.dataset.wardrobeShelfAssembly='';
  const shelfOptions=node('div','cad-wardrobe-led-profiles'),shelfAssemblyHint=node('p','cad-muted');
  shelfAssemblyHint.setAttribute('aria-live','polite');
  const shelfPolicies=new Map();
  for(const [id,title,outline] of [
    ['auto','shelfSmart','M3 3v18m18-18v18M3 12h18M7 7h10M7 17h10'],
    ['fixed','shelfLocked','M3 4v16m18-16v16M3 11h18M3 14h18M5 13l3 4m11-4-3 4'],
    ['movable','shelfLoose','M3 4v16m18-16v16M5 11h14M5 14h2m10 0h2M12 5v4m-2-2 2-2 2 2']
  ]){
    const card=button('',()=>{
      const bay=currentRun().bays[selected];
      if(bay.shelfConstruction===id)return;
      bay.shelfConstruction=id;chosenModel='';model.value='';guideActive=true;refresh();
    });
    card.dataset.wardrobeShelfPolicy=id;card.append(graphic(outline),node('span','',label(title)));
    shelfOptions.append(card);shelfPolicies.set(id,card);
  }
  shelfAssembly.append(node('legend','',label('shelfAssembly')),shelfOptions,node('p','cad-muted',label('shelfDesignHelp')),shelfAssemblyHint);
  fixedShelves.parentElement.after(shelfAssembly);
  const rodGroup=node('fieldset','cad-wardrobe-door-section'),rodCards=node('div','cad-wardrobe-led-profiles');
  const rodHint=node('p','cad-muted'),rodChoices=new Map();
  rodHint.setAttribute('aria-live','polite');
  for(const [id,title,path] of [
    ['fixed','fixedRod','M3 6v12m18-12v12M4 10h16v2H4zM6 9v5m12-5v5'],
    ['starax-6014-g','pullDown','M2 14v6h3v-6zM19 14v6h3v-6zM4 16V5h16v11M12 5v11m-1 0h2v4h-2z'],
    ['none','none','M4 4v16h16V4M7 16 17 6']
  ]){
    const card=button('',()=>{
      const bay=currentRun().bays[selected],run=wall==='return'?returnSpec(spec):spec;
      if(id==='starax-6014-g'&&!wardrobeLiftSite(run,selected).ok)return;
      if(bay.rail!==(id!=='none'))changeBay('rail',id!=='none');
      if(id==='starax-6014-g'){bay.railAccessory=id;delete bay.railSocket;}else delete bay.railAccessory;
      chosenModel='';model.value='';refresh();
    });
    card.append(graphic(path),node('span','',label(title)));
    if(id==='starax-6014-g')card.append(node('small','','STARAX '+staraxLift.sku));
    card.dataset.wardrobeRodType=id;rodCards.append(card);rodChoices.set(id,card);
  }
  function supplierLink(text,url){
    const link=node('a','',text);link.href=url;link.target='_blank';link.rel='noopener noreferrer';return link;
  }
  const liftSource=supplierLink('STARAX '+staraxLift.sku+' · Starwood Yapı Market',staraxLift.retailer);
  const sockets=node('fieldset','cad-wardrobe-door-section'),socketCards=node('div','cad-wardrobe-led-profiles');
  const socketButtons=new Map(),socketSource=supplierLink('','');
  for(const [id,title,sku,path] of [
    ['mesan','socketScrew',ovalRail.socket,'M6 2h12v20H6zM10 5h4m-4 14h4M9 9v4q3 5 6 0V9'],
    [hafeleRailSocket.id,'socketPeg',hafeleRailSocket.socket,'M9 2h8v20H9zM4 5h5m-5 2h5M4 16h5m-5 2h5m3-10v4q2 3 4 0V8']
  ]){
    const card=button('',()=>{
      const bay=currentRun().bays[selected];if(!bay.rail||bay.railAccessory)return;
      if(id==='mesan')delete bay.railSocket;else bay.railSocket=id;
      chosenModel='';model.value='';refresh();
    });
    card.dataset.wardrobeRailSocket=id;
    const size=id===hafeleRailSocket.id?[hafeleRailSocket.width,hafeleRailSocket.height,hafeleRailSocket.reach].join(' × ')+' mm':'↕ '+ovalRail.holePitch+' mm';
    card.append(graphic(path),node('span','',label(title)),node('bdi','',sku),node('bdi','',size));
    socketButtons.set(id,card);socketCards.append(card);
  }
  const socketGaugeHint=node('p','cad-muted',label('socketGauge'));
  sockets.append(node('legend','',label('socketChoice')),socketCards,socketSource,socketGaugeHint);
  rodGroup.append(node('legend','',label('rodType')),rodCards,rodHint,liftSource,sockets);
  shelfAssembly.after(rodGroup);
  const edgeNote=node('p','cad-muted cad-wardrobe-edge-note',label('edgeSetup'));
  edgeNote.dataset.wardrobeEdgeSetup='';joinery.parentElement.after(edgeNote);edgeNote.hidden=true;
  const jointPilot=field('hardware','joineryPilotDepth',label('pilot'),'number',value=>{
    if(Number.isFinite(value))spec.joineryPilotDepth=value;else delete spec.joineryPilotDepth;
  });
  jointPilot.min='8';jointPilot.max='16';jointPilot.step='any';jointPilot.dataset.wardrobeJoineryPilot='';
  jointPilot.parentElement.hidden=true;
  for(const [key,id,caption] of [['hinge','blum-clip-110-inserta','Blum CLIP top BLUMOTION 110° INSERTA'],['runner','blum-230m4500','Blum STANDARD 230M4500 · 450 mm']]){
    const input=field('hardware',key,label(key),'select',value=>{
      setFittingMode(key,'manual');
      const bay=currentRun().bays[selected];bay.hardware={...bay.hardware,[key]:value};preset='';
    });
    input.dataset.wardrobeHardware=key==='hinge'?'hinges':'runners';
    choice(input,'none',label('none'));choice(input,id,caption);
    if(key==='hinge'){choice(input,screwHinge,label('hingeScrew'));choice(input,frameHinge,label('hingeFrame'));}
    if(key==='runner')for(const profile of [...sametRunners,...smartSlideRunners])choice(input,profile.id,profile.name);
    hardwareControls[key]=input;
  }
  const shelfSupport=field('hardware','shelfSupport',label('shelfSupport'),'select',value=>{
    setFittingMode('shelfSupport','manual');
    const bay=currentRun().bays[selected];bay.hardware={...bay.hardware};
    if(value==='none')delete bay.hardware.shelfSupport;else bay.hardware.shelfSupport=value;
    if(!Object.keys(bay.hardware).length)delete bay.hardware;
  });
  shelfSupport.dataset.wardrobeHardware='shelf-support';
  choice(shelfSupport,'none',label('none'));choice(shelfSupport,mesanShelfPin.id,'MESAN · 103-02-05 · Ø5 mm');
  choice(shelfSupport,ayderShelfPin.id,label('pinPlastic')+' · AYDER A1810');
  choice(shelfSupport,symShelfPin.id,label('pinWhiteCap')+' · SYM');
  const syncFittingCards=[['joinery',joinery],['hinge',hardwareControls.hinge],['runner',hardwareControls.runner],['shelf',shelfSupport]].map(([kind,input])=>{
    const syncCards=mountWardrobeFittingCards(input,{kind,lang,profiles:kind==='runner'?[...sametRunners,...smartSlideRunners]:[],
      availableDepth:()=>{const prefix=wall==='return'?'wing-':'';const byId=new Map(parts.map(p=>[p.id,p]));return availableRunnerDepth(currentRun().bays[selected],selected,id=>byId.get(prefix+id));},
      animate:(body,open)=>open?animateTool(body,{opacity:[.72,1],transform:['translateY(6px)','translateY(0)']},{duration:200}):motion.stop(body)});
    const key=kind==='shelf'?'shelfSupport':kind,group=input.closest('fieldset');
    const modes=node('div','cad-wardrobe-fitting-modes');
    modes.setAttribute('role','group');modes.setAttribute('aria-label',group.querySelector('legend').textContent);
    const hint=node('small','cad-muted');hint.id=uid+'-fitting-mode-'+kind;
    const modeButtons=new Map();
    function chooseMode(mode){
      if(wardrobeFittingMode(spec,fittingTarget(key))===mode)return;
      setFittingMode(key,mode);chosenModel='';model.value='';refresh();
    }
    for(const [mode,caption,icon] of [['auto','fittingAuto','sparkle'],['manual','fittingFixed','check']]){
      const control=decorate(button(label(caption),()=>chooseMode(mode)),icon);
      control.dataset.wardrobeFittingMode=mode;control.setAttribute('aria-describedby',hint.id);
      modes.append(control);modeButtons.set(mode,control);
    }
    group.querySelector('legend').after(modes,hint);
    group.addEventListener('click',event=>{
      const card=event.target.closest?.('[data-wardrobe-fitting-option]');
      if(card&&!card.disabled&&card.dataset.wardrobeFittingOption===input.value)chooseMode('manual');
    },true);
    return ()=>{
      syncCards();
      const current=wardrobeFittingMode(spec,fittingTarget(key));
      for(const [mode,control] of modeButtons)control.setAttribute('aria-pressed',String(mode===current));
      const bay=currentRun().bays[selected];
      let expected=key==='joinery'||(key==='runner'&&bay.drawers>0)||(key==='hinge'&&bay.doors>0);
      if(key==='shelfSupport'&&!(spec.joinery==='zikon-808'&&spec.joineryShelves&&!spec.atticRoof)){
        expected=localParts[wall].some(p=>p.shelfRole==='movable'&&p.id.startsWith('bay-'+(selected+1)+'-shelf-'));
      }
      const unavailable=current==='auto'&&expected&&input.value==='none';
      hint.textContent=label(unavailable?'fittingAutoUnavailable':current==='auto'?'fittingAutoHint':'fittingFixedHint');
    };
  });
  const pilotDepth=field('hardware','runnerPilotDepth',label('pilot'),'number',value=>{
    const bay=currentRun().bays[selected],h={...bay.hardware};
    if(Number.isFinite(value))h.runnerPilotDepth=value;else delete h.runnerPilotDepth;
    bay.hardware=h;
  });
  pilotDepth.min='1';pilotDepth.max='16';pilotDepth.step='any';
  const hardwareStatus=node('div','cad-wardrobe-hardware-status'),shopping=node('ul','cad-wardrobe-list'),runnerBoxes=node('ul','cad-wardrobe-list');
  runnerBoxes.dataset.wardrobeRunnerBoxes='';
  hardwareStatus.setAttribute('role','status');hardwareStatus.dataset.wardrobeHardwareStatus='';
  const hardwareParts=node('select'),drillLabel=node('label','cad-field'),drillView=node('div','cad-wardrobe-drill-view');
  drillLabel.append(node('span','',label('item')),hardwareParts);hardwareParts.dataset.wardrobeDrillPart='';
  const sourceLinks=node('details','cad-wardrobe-sources');
  const assemblyGuide=node('details','cad-wardrobe-door-section cad-wardrobe-assist');
  assemblyGuide.dataset.wardrobeAssemblyGuide='';assemblyGuide.hidden=true;
  const assemblyHeading=node('summary','');assemblyHeading.append(graphic(actionIcons.workshop),node('span','',label('joineryAssembly')));
  const assemblyBody=node('div','cad-wardrobe-assist-body');
  const assemblySteps=node('ol','');
  for(const key of ['joineryTrial','joineryFit','joineryLock'])assemblySteps.append(node('li','',label(key)));
  const assemblyMap=node('details','cad-wardrobe-door-section cad-wardrobe-assist'),assemblyGroups=node('div','cad-wardrobe-assist-body');
  assemblyMap.dataset.wardrobeAssemblyMap='';assemblyMap.hidden=true;
  assemblyMap.append(node('summary','',label('joineryMap')),assemblyGroups);
  const sleeveGuide=node('p','cad-muted',label('actualSleeve')+' · '+label('sleeveComparison')+' ');
  const comparison=zikon808.sleeve.marketComparison;
  sleeveGuide.append(supplierLink(comparison.sku,comparison.url));
  assemblyBody.append(assemblySteps,sleeveGuide,node('p','cad-muted',label('joineryTableBase')),assemblyMap);
  assemblyGuide.append(assemblyHeading,assemblyBody);
  const joineryCaps=decorate(button(label('joineryCaps'),()=>{
    showJoineryCaps=elevation||(!showHardwareGeometry&&!inspectFittings)||!showJoineryCaps;
    if(showJoineryCaps){
      showHardwareGeometry=true;
      if(elevation){elevation=false;measured=false;}
      if(!session)startRealism();
    }
    showHardware();draw();
  }),'check');
  joineryCaps.dataset.wardrobeJoineryCaps='';joineryCaps.hidden=true;
  fixedShelves.parentElement.after(joineryCaps,assemblyGuide);
  function toggleHardwarePreview(){
    if(elevation)showDrillLocations=!showDrillLocations;
    else{
      showHardwareGeometry=!showHardwareGeometry;
      if(!showHardwareGeometry){inspectFittings=false;fittingDetail='';}
      else if(!session)startRealism();
    }
    if(active==='hardware')showHardware();
    draw({settle:0});
  }
  function fittingsReady(){
    return !hardware.issues.length&&Boolean(hardware.hingeReviews?.some(row=>row.reference)||hardware.manualFasteners?.length||hardware.frameMounts?.length||hardware.operations.length||hardware.edgeOperations?.length||hardware.runnerMounts?.length||hardware.rearSeamMounts?.length||parts.some(p=>p.id.endsWith('-rail')));
  }
  function toggleFittings3d(){
    if(!fittingsReady()){
      setMore(false);
      selectStage('hardware');
      hardwarePanel.scrollTop=0;hardwarePanel.focus({preventScroll:true});
      return;
    }
    const enter=elevation||!inspectFittings;
    setTour(false);setMore(false);dismissGuide();
    if(fittingsTool.closest('[hidden]'))more.focus({preventScroll:true});
    elevation=false;exploded=false;inspectFittings=enter;
    if(!enter)fittingDetail='';
    if(!session)startRealism();
    if(active==='hardware')showHardware();
    draw({settle:0});
  }
  const hardwarePreview=decorate(button(label('hardwarePreview'),toggleHardwarePreview),'workshop');
  const fittingInspection=decorate(button(label('fittings3d'),toggleFittings3d),'workshop');
  fittingInspection.dataset.wardrobeFittingInspect='';
  const fittingTray=node('div','cad-wardrobe-fitting-tray');
  fittingTray.setAttribute('role','group');fittingTray.setAttribute('aria-label',label('fittings3d'));
  fittingTray.hidden=true;
  const fittingChoices=node('div','cad-wardrobe-fitting-choices');
  fittingTray.append(fittingChoices);
  const compactFittingNames={sleeve:'fittingSleeveShort',shelfPin:'fittingPinShort',railSocket:'fittingSocketShort'};
  const fittingButtons=new Map();
  for(const [kind,caption,icon] of [['joinery','fittingJoinery','workshop'],['sleeve','joinerySleeve','workshop'],['shelfPin','shelfSupport','metal'],['railSocket','socketChoice','metal'],['hinge','fittingHinge','door'],['runner','fittingRunner','metal'],['rearScrew','rearScrewFocus','rearScrew']]){
    const control=decorate(button('',()=>{
      if(!fittingTargets[kind])return;
      if(fittingDetail!==kind)showFittingSection=kind!=='hinge';
      fittingDetail=kind;dismissGuide();draw({settle:0});
    }),icon);
    const fullName=label(caption),compactName=label(compactFittingNames[kind]||caption);
    control.append(node('span','cad-wardrobe-fitting-name',fullName),node('span','cad-wardrobe-fitting-short',compactName));
    control.setAttribute('aria-label',fullName);control.title=fullName;
    control.dataset.wardrobeFittingFocus=kind;fittingChoices.append(control);fittingButtons.set(kind,control);
  }
  function leaveSurfaceFocus(){
    session?.controller?.focusFitting(null);
    fittingDetail='';surfaceInspection=null;syncFittingTray();
  }
  const fittingBack=button('',()=>{
    if(fittingDetail==='surface'){
      const viewer=session?.host.querySelector('model-viewer[data-state=ready]');
      viewer?.focus({preventScroll:true});
      const needsRebuild=surfaceInspection?.inspectedGeometry;
      leaveSurfaceFocus();if(!needsRebuild)return;
    }else fittingButtons.get(fittingDetail)?.focus({preventScroll:true});
    fittingDetail='';draw({settle:0});
  });
  fittingBack.append(graphic('M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5M9 9h6v6H9z'));
  fittingBack.dataset.wardrobeFittingBack='';fittingBack.setAttribute('aria-label',label('closeFittingView'));fittingBack.title=label('closeFittingView');
  const fittingSectionToggle=button('',()=>{showFittingSection=!showFittingSection;draw({settle:0});});
  fittingSectionToggle.append(graphic('M3 4h12v12H3zM15 8h6v12H9v-4M6 13l6-6m-3 6 3-3'));
  fittingSectionToggle.dataset.wardrobeFittingSection='';
  fittingSectionToggle.setAttribute('aria-label',label('fittingSectionToggle'));fittingSectionToggle.title=label('fittingSectionToggle');
  const fittingCaption=node('p','cad-wardrobe-fitting-caption');fittingCaption.setAttribute('role','status');
  const fittingCaptionCode=node('bdi'),fittingCaptionMode=node('span','cad-wardrobe-fitting-name',' · '+label('fittingSection'));
  const compactCaptionMode=node('span','cad-wardrobe-fitting-short',' · '+label('fittingSectionToggle'));
  fittingCaption.append(fittingCaptionCode,fittingCaptionMode,compactCaptionMode);
  fittingTray.append(fittingSectionToggle,fittingBack,fittingCaption);surface.append(fittingTray);
  const viewFittings=decorate(button(label('hardwarePreview'),toggleHardwarePreview),'workshop');
  viewFittings.dataset.wardrobeViewFittings='';viewSettings.insertBefore(viewFittings,cameraDetails);
  const changeFittings=decorate(button(label('chooseFittings'),()=>{
    setMore(false);selectStage('hardware',true);
  }),'workshop');
  changeFittings.dataset.wardrobeChangeFittings='';viewSettings.insertBefore(changeFittings,cameraDetails);
  const bayGuide=liveBaySelection(motion),guideKey='markcad.wardrobe.selection-guide';
  let guideEnabled=true,guideActive=false;
  try{guideEnabled=localStorage.getItem(guideKey)!=='off';}catch{}
  const guideLabel={ar:'تحديد الخانة',en:'Highlight selected bay',tr:'Seçili bölmeyi vurgula',fr:'Repérer le module actif',ru:'Выделять выбранную секцию'};
  const guideControl=decorate(button(guideLabel[lang]||guideLabel.en,()=>{
    guideEnabled=!guideEnabled;guideActive=guideEnabled;
    try{localStorage.setItem(guideKey,guideEnabled?'on':'off');}catch{}
    draw({selectionOnly:true,viewOnly:true});
  }),'grid');
  guideControl.dataset.wardrobeSelectionToggle='';viewSettings.insertBefore(guideControl,viewFittings);
  function guideVisible(){
    return guideEnabled&&guideActive&&!exploded&&!walking&&!root.hidden&&!root.hasAttribute('data-wardrobe-presentation');
  }
  function selectionFace(){
    return guideVisible()&&parts.length?baySelectionFace(spec,localParts[wall],selected,wall):null;
  }
  function dismissGuide(){
    if(!guideActive)return;
    guideActive=false;
    if(elevation&&!root.hidden)draw({selectionOnly:true,viewOnly:true});
    else syncGuide();
  }
  function syncGuide(){
    if(guideControl.getAttribute('aria-pressed')!==String(guideEnabled))guideControl.setAttribute('aria-pressed',String(guideEnabled));
    const viewer=!elevation&&root.dataset.wardrobeRenderer==='realistic'&&session?.host.querySelector('model-viewer[data-state=ready]');
    const face=selectionFace();
    bayGuide.update(viewer||null,viewer?face:null,format.format(selected+1));
    preview.setSelectionFace(!viewer&&!elevation?face?.assembly??null:null);
  }
  hardwarePreview.dataset.wardrobeHardwarePreview='';
  const hardwareCnc=decorate(button(label('cut'),()=>{if(!hardware.issues.length&&parts.length)cut(parts);}),'grid');
  hardwareCnc.dataset.cadAction='wardrobeHardwareCnc';
  const stockGuide=wardrobeStockGuide({lang,node,button,icon:graphic(actionIcons.workshop),
    stock:()=>localParts.main.find(part=>part.id==='base')?.thickness??18});
  const fittingsHelp=node('p','cad-muted cad-wardrobe-fitting-help',label('fittingsHint'));
  hardwarePanel.prepend(fittingInspection,hardwarePreview,fittingsHelp,stockGuide);
  const orderGuide=node('details','cad-wardrobe-door-section cad-wardrobe-assist');
  orderGuide.dataset.wardrobeAssemblyOrder='';
  const orderHeading=node('summary'),orderBody=node('div','cad-wardrobe-assist-body'),orderList=node('ol');
  orderHeading.append(graphic(actionIcons.workshop),node('span','',label('assemblyOrder')));
  orderBody.append(orderList);orderGuide.append(orderHeading,orderBody);
  let orderParts,orderPlan;
  function refreshAssemblyOrder(){
    if(!orderGuide.open||orderParts===parts&&orderPlan===hardware)return;
    orderParts=parts;orderPlan=hardware;
    const items=wardrobeAssemblyOrder(parts,spec,hardware,lang).map(step=>{
      const item=node('li');item.dataset.wardrobeAssemblyStep=step.key;
      item.append(node('strong','',step.title),node('p','',step.body));return item;
    });
    orderList.replaceChildren(...items);
  }
  orderGuide.addEventListener('toggle',refreshAssemblyOrder);
  hardwarePanel.append(orderGuide);
  hardwarePanel.append(wardrobeFittingGuide({lang,node,icon:graphic(actionIcons.door)}));
  hardwarePanel.append(mountWardrobeTurkishManuals({lang,node,icon:graphic(actionIcons.workshop)}));
  hardwarePanel.append(hardwareStatus,runnerBoxes,shopping,drillLabel,drillView,sourceLinks,hardwareCnc);
  hardwareParts.onchange=()=>{drillGroup=hardwareParts.value;showHardware();};
  const issues={rearSeamSupport:'rearSeamSupport',foldingKit:'foldingKit',joineryPilotDepth:'minifixPilot',joineryStock:'minifixStock',mirrorDoor:'mirrorDoor',metalDoor:'metalDoor',hingeDrawer:'hingeDrawer',runnerPilotDepth:'pilotHint',hingeSize:'issueHinge',runnerDepth:'issueDepth',sametRunnerDepth:'sametRunnerDepth',sametRunnerFit:'sametRunnerFit',runnerDoor:'issueDoor',drillConflict:'issueConflict',noDoor:'issueMissing',noDrawer:'issueMissing',shelfPinFit:'shelfPinFit'};
  const suggestion=node('section','cad-wardrobe-assist cad-wardrobe-assist-body cad-wardrobe-fitting-assist');
  const suggestionStatus=node('p','cad-wardrobe-assist-status');
  suggestionStatus.setAttribute('role','status');
  suggestionStatus.classList.add('cad-muted');
  const suggestionList=node('ul','cad-wardrobe-list'),suggestionQuantities=node('ul','cad-wardrobe-list');
  let proposedFittings=null;
  const clearSuggestion=()=>{
    proposedFittings=null;
    suggestionList.replaceChildren();
    suggestionQuantities.replaceChildren();
    suggestionList.hidden=suggestionQuantities.hidden=applyFittings.hidden=true;
    suggestionStatus.textContent='';
  };
  const suggestFittings=decorate(button(label('fittingSuggest'),()=>{
    clearSuggestion();
    const result=planWardrobeFittings(spec,{side:wall,index:selected,lang,parts});
    if(!result)return;
    if(result.blocked){
      suggestionStatus.textContent=label(issues[result.blocked.code]||'issueGeneral');
      return;
    }
    for(const {key,caption} of result.changes){
      const line=node('li','',label(key)+' · ');
      line.append(node('bdi','',caption));
      suggestionList.append(line);
    }
    for(const {key,issue} of result.unavailable){
      suggestionList.append(node('li','',label(key)+' · '+label(issue?.code==='shelfPinShape'?'shelfPinShape':issues[issue?.code]||'fittingNone')));
    }
    for(const {code,quantity} of result.additions){
      const line=node('li','');
      if(joineryItemNames[code])line.append(document.createTextNode(label(joineryItemNames[code])+' · '));
      line.append(node('bdi','',code),document.createTextNode(' × '+format.format(quantity)));
      suggestionQuantities.append(line);
    }
    suggestionList.hidden=!suggestionList.childElementCount;
    suggestionQuantities.hidden=!result.additions.length;
    if(!result.changes.length){suggestionStatus.textContent=label('fittingNone');return;}
    proposedFittings={result,parts,wall,selected};
    applyFittings.hidden=false;
    suggestionStatus.textContent=label('fittingReady');
  }),'workshop');
  suggestFittings.dataset.wardrobeSuggestFittings='';
  const applyFittings=decorate(button(label('fittingApply'),()=>{
    if(!proposedFittings||proposedFittings.parts!==parts||proposedFittings.wall!==wall||proposedFittings.selected!==selected)return;
    const recommendation=proposedFittings.result;
    adoptFittings(recommendation.spec);
    for(const {key} of recommendation.changes)setFittingMode(key,'manual');
    preset='';syncBay();refresh();
    suggestFittings.focus({preventScroll:true});
    suggestionStatus.textContent=label('fittingApplied');
  }),'check');
  applyFittings.dataset.wardrobeApplyFittings='';
  suggestion.append(suggestFittings,node('p','cad-muted cad-wardrobe-light-hint',label('fittingSuggestHint')),suggestionList,suggestionQuantities,applyFittings,suggestionStatus);
  clearSuggestion();
  hardwarePreview.after(suggestion);
  mountWardrobeFittingNavigator(hardwarePanel,{lang});
  const joineryItemNames={'ZIKON-808-CAM':'joineryCam','ZIKON-808-STUD':'joineryBolt','ZIKON-808-INSERT':'joinerySleeve','ZIKON-808-CAP':'joineryCap'};
  const edgeName={xMin:'X−',xMax:'X+',yMin:'Y−',yMax:'Y+'};
  let assemblyPlan;
  function showAssemblyMap(){
    if(!assemblyMap.open||assemblyPlan===hardware.joints)return;
    assemblyPlan=hardware.joints;
    const names=new Map(parts.map(part=>[part.id,part.name])),groups=new Map();
    for(const joint of assemblyPlan??[]){
      const key=JSON.stringify([joint.run,joint.cam.partId,joint.receiver.partId]);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(joint);
    }
    const face=op=>label(op.face==='bottom'?'faceBottom':'faceTop');
    const point=(x,y)=>'X '+format.format(x)+' · Y '+format.format(y);
    const checkLine=(name,values)=>{
      const line=node('div','',name+' · ');
      line.append(node('bdi','',values));
      return line;
    };
    const grouped=[];
    for(const joints of groups.values()){
      const {run,cam,receiver}=joints[0],group=node('section',''),list=node('ol','');
      const title=[spec.returnWing?label(run==='return'?'returnWall':'mainWall'):'',
        (names.get(cam.partId)||cam.partId)+' ↔ '+(names.get(receiver.partId)||receiver.partId)].filter(Boolean).join(' · ');
      const heading=node('h4','',title+' ');
      heading.append(node('bdi','','× '+format.format(joints.length)));group.append(heading,list);
      for(const {station,cam,receiver,passage} of joints){
        const item=node('li','');
        const edge=passage.edge==='xMin'||passage.edge==='xMax'?'Y '+format.format(passage.y):'X '+format.format(passage.x);
        item.append(node('strong','',label(station==='front'?'joineryFront':'joineryRear')),
          checkLine(label('joineryCam')+' · '+face(cam),point(cam.x,cam.y)),
          checkLine(label('joinerySleeve')+' · '+face(receiver),point(receiver.x,receiver.y)),
          checkLine(label('joineryPassage'),edgeName[passage.edge]+' · '+edge+' · Z '+format.format(passage.z)));
        list.append(item);
      }
      grouped.push(group);
    }
    assemblyGroups.replaceChildren(...grouped);
  }
  assemblyMap.addEventListener('toggle',showAssemblyMap);
  function showHardware(){
    refreshAssemblyOrder();
    const bay=currentRun().bays[selected];
    if(proposedFittings&&(proposedFittings.parts!==parts||proposedFittings.wall!==wall||proposedFittings.selected!==selected))clearSuggestion();
    const site=wardrobeLiftSite(wall==='return'?returnSpec(spec):spec,selected);
    const rodId=bay.rail?(bay.railAccessory??'fixed'):'none';
    for(const [id,card] of rodChoices){
      card.setAttribute('aria-pressed',String(id===rodId));
      card.disabled=!parts.length||(id==='starax-6014-g'&&!site.ok);
    }
    rodHint.textContent=(rodId==='starax-6014-g'&&!site.ok?label('liftPaused')+' ':'')+label(site.reason==='side-light'?'liftLight':'liftFit')+(Number.isFinite(site.width)?' · '+label('width')+' '+format.format(site.width/10)+' cm':'');
    liftSource.hidden=rodId!=='starax-6014-g';
    sockets.hidden=rodId!=='fixed';
    const sideIds=new Set(['upright-'+(selected+1),'upright-'+(selected+2)]);
    const sides=localParts[wall].filter(part=>sideIds.has(part.id));
    const pinnedFits=sides.length===2&&sides.every(part=>part.thickness>=hafeleRailSocket.minPanel);
    const socketId=pinnedFits&&bay.railSocket===hafeleRailSocket.id?bay.railSocket:'mesan';
    for(const [id,card] of socketButtons){
      card.setAttribute('aria-pressed',String(id===socketId));
      card.disabled=id===hafeleRailSocket.id&&!pinnedFits;
    }
    socketGaugeHint.hidden=pinnedFits;
    socketSource.textContent=socketId===hafeleRailSocket.id?'Häfele · '+hafeleRailSocket.socket:'MESAN · '+ovalRail.socket;
    socketSource.href=socketId===hafeleRailSocket.id?hafeleRailSocket.source:ovalRail.drawing;
    suggestFittings.disabled=!parts.length;
    for(const [key,input] of Object.entries(hardwareControls)){
      const selectedId=bay.hardware?.[key]||'none';
      input.value=selectedId;input.disabled=selectedId==='none'&&!(key==='hinge'?bay.doors&&bay.doorMotion!=='bifold':bay.drawers);
    }
    joinery.value=spec.joinery||'none';edgeNote.hidden=joinery.value==='none';
    jointPilot.parentElement.hidden=joinery.value!=='minifix-15';
    const zikon=joinery.value==='zikon-808';
    fixedShelves.parentElement.hidden=!zikon||!!spec.atticRoof;
    fixedShelves.checked=!spec.atticRoof&&spec.joineryShelves===true;
    shelfSupport.value=bay.hardware?.shelfSupport||'none';
    const pinShapeBlocked=Boolean(spec.endAngle)||['front','back'].includes(spec.atticRoof?.lowSide);
    const bayShelves=localParts[wall].filter(p=>p.id.startsWith('bay-'+(selected+1)+'-shelf-'));
    const policy=bay.shelfConstruction??spec.shelfConstruction??'movable';
    for(const [id,card] of shelfPolicies){
      card.setAttribute('aria-pressed',String((fixedShelves.checked?'fixed':policy)===id));
      card.disabled=fixedShelves.checked;
    }
    const fixed=bayShelves.filter(p=>p.shelfRole==='fixed').length;
    const movable=bayShelves.filter(p=>p.shelfRole==='movable').length;
    const shelfNumbers=role=>bayShelves.filter(p=>p.shelfRole===role).map(p=>format.format(Number(p.id.split('-').at(-1)))).join(lang==='ar'?'، ':', ');
    shelfAssemblyHint.textContent=[label('shelfLocked')+' · '+(shelfNumbers('fixed')||'—'),label('shelfLoose')+' · '+(shelfNumbers('movable')||'—'),
      ...(bayShelves.some(p=>p.shelfRole==='review')?[label('shelfJointReview')]:[]),
      ...((!fixed&&spec.height>=1500)||!spec.back?[label('shelfStabilityCheck')]:[])].join('  ·  ');
    for(const option of shelfSupport.options)if(option.value!=='none')option.disabled=pinShapeBlocked||!movable;
    joineryCaps.hidden=!zikon;
    joineryCaps.disabled=!!hardware.issues.length||!hardware.operations.some(op=>op.role==='minifix-cam');
    assemblyGuide.hidden=!zikon;
    assemblyMap.hidden=!hardware.joints?.length;
    showAssemblyMap();
    for(const option of joinery.options)option.disabled=option.value!=='none'&&(Boolean(spec.endAngle)||(Boolean(spec.atticRoof)&&option.value!=='zikon-808'));
    for(const sync of syncFittingCards)sync();
    if(document.activeElement!==jointPilot)jointPilot.value=spec.joineryPilotDepth??'';
    pilotDepth.parentElement.hidden=bay.hardware?.runner!=='blum-230m4500';
    if(document.activeElement!==pilotDepth)pilotDepth.value=bay.hardware?.runnerPilotDepth??'';
    const mm=value=>format.format(value)+' mm';
    hardwareStatus.replaceChildren(...[...hardware.issues,...(hardware.hingeReviews||[])].map(issue=>{
      const row=node('p','',(issue.bay?label('bay')+' '+issue.bay+' · ':'')+label(issues[issue.code]||'issueGeneral'));
      if(issue.partId?.includes('-door-'))row.prepend((parts.find(p=>p.id===issue.partId)?.name??issue.partId)+' · ');
      if(issue.reference)row.append(' · '+label('referenceHinge'));
      if(issue.code==='sametRunnerDepth')row.append(' '+label('sametAvailable')+' '+mm(issue.availableMm)+' · '+label('sametRequired')+' '+mm(issue.requiredMm));
      return row;
    }));
    const sampledPin=[ayderShelfPin,symShelfPin].find(p=>p.id===bay.hardware?.shelfSupport);
    if(sampledPin&&!pinShapeBlocked){
      const note=node('p','cad-muted',label(sampledPin===symShelfPin?'pinSymMeasure':'pinMeasure')+' ');
      note.append(supplierLink('Starwood · '+sampledPin.retailerSku,sampledPin.retailer));hardwareStatus.append(note);
    }
    if(hardware.manual?.includes('atticTopJointReview'))hardwareStatus.append(node('p','cad-muted',label('atticTopJointReview')));
    if(pinShapeBlocked)hardwareStatus.append(node('p','cad-muted',label('shelfPinShape')));
    else if(zikon&&fixedShelves.checked&&!hardware.manual?.includes('shelfPinFixed'))hardwareStatus.append(node('p','cad-muted',label('shelfPinFixed')));
    const boxes=(hardware.runnerMounts??[]).filter(mount=>mount.run===wall&&mount.bay===selected+1);
    runnerBoxes.hidden=!boxes.length;
    runnerBoxes.replaceChildren(...boxes.map(mount=>{
      const row=node('li'),dims=node('bdi','',format.format(mount.boxWidthMm)+' × '+mm(mount.boxDepthMm));
      row.append(node('span','',label('sametBox')+' '+format.format(mount.drawer)),dims);return row;
    }));
    for(const entry of hardware.manual||[]){
      const key=typeof entry==='string'?entry:entry.code;
      const caption={rearSeamScrewSetup:'rearSeamScrewSetup',foldingKit:'foldingKit',runnerMemberFix:'runnerFix',runnerPilotDepth:'pilotHint',hingeWeight:'hingeWeight',framePreparation:'framePreparation',hingeScrewTemplate:'hingeScrewTemplate',sametRunnerTemplate:'sametRunnerTemplate',smartSlideTemplate:'smartSlideTemplate',shelfPinSetup:'shelfPinSetup',shelfPinFixed:'shelfPinFixed',shelfPinBridge:'shelfPinBridge',shelfJointReview:'shelfJointReview'}[key];
      if(caption)hardwareStatus.append(node('p','cad-muted',label(caption)));
    }
    shopping.replaceChildren(...hardware.items.map(item=>{
      const row=node('li',''),localized=joineryItemNames[item.code],profile=sametRunners.find(candidate=>candidate.code===item.code)||smartSlideRunners.find(candidate=>candidate.code===item.code);
      if(localized)row.append(node('span','',label(localized)));
      else if(item.code==='110-42-25')row.append(node('span','',label('rearSeamScrew')+' · 3.5 × 25 mm'),supplierLink('Mesan · Arkalık Vidası','https://mesan.com.tr/Products/Detail?culture=tr&id=622'));
      else if(profile)row.append(node('span','',profile.name));
      else if(item.code==='12790773'||item.code==='12790774')row.append(node('span','','SAMET SmartLock · '+label(item.code==='12790773'?'smartLockRight':'smartLockLeft')));
      else if(item.code===ayderShelfPin.code)row.append(node('span','',label('pinPlastic')),supplierLink('Starwood · '+ayderShelfPin.retailerSku,ayderShelfPin.retailer));
      else if(item.code===symShelfPin.code)row.append(node('span','',label('pinWhiteCap')),supplierLink('Starwood · SYM',symShelfPin.retailer));
      else if(item.code===mesanShelfPin.code)row.append(node('span','','Mesan · '+label('shelfSupport')));
      row.append(node('bdi','',item.code+' × '+format.format(item.quantity)));
      const listing=starwoodSametListing(item.code);
      if(listing)row.append(supplierLink('Starwood · '+listing.code,listing.url));
      return row;
    }));
    const fixedRails=parts.filter(p=>p.id.endsWith('-rail'));
    const railCount=fixedRails.length,pinnedCount=fixedRails.filter(p=>p.railSocket===hafeleRailSocket.id).length;
    const screwCount=railCount-pinnedCount;
    if(railCount){
      const names={ar:['قضيب تعليق بيضاوي','قاعدة تثبيت جانبية','برغي تثبيت القاعدة'],en:['Oval clothes rail','Side-mounted rail socket','Socket fixing screw'],
        tr:['Oval askı borusu','Yan panel askı flanşı','Flanş sabitleme vidası'],fr:['Tringle ovale','Support latéral de tringle','Vis de fixation du support'],
        ru:['Овальная штанга','Боковой держатель штанги','Крепёжный винт держателя']}[lang];
      for(const [i,code,n] of [[0,ovalRail.tube,railCount],[1,ovalRail.socket,2*screwCount],[1,hafeleRailSocket.socket,2*pinnedCount],[2,'',4*screwCount],[3,'',2*pinnedCount]]){
        if(!n)continue;
        const row=node('li','');row.append(node('span','',i===3?label('pinnedFixing'):names[i]),node('bdi','',code+(code?' × ':'')+format.format(n)));shopping.append(row);
      }
    }
    const liftCount=parts.filter(part=>part.id.endsWith('-starax-lift')).length;
    if(liftCount){
      const row=node('li','');
      row.append(node('span','',label('pullDown')),node('bdi','',staraxLift.sku+' × '+format.format(liftCount)),
        supplierLink('Starwood · '+staraxLift.retailerSku,staraxLift.retailer));
      shopping.append(row);
    }
    shopping.hidden=!hardware.items.length&&!railCount&&!liftCount;
    const groups=new Map();
    for(const op of hardware.operations){
      const key=op.partId+'|'+op.face;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(op);
    }
    if(!groups.has(drillGroup))drillGroup=groups.keys().next().value||'';
    hardwareParts.replaceChildren();
    for(const [id,ops] of groups){
      const part=parts.find(p=>p.id===ops[0].partId);
      choice(hardwareParts,id,(part?.name||ops[0].partId)+' · '+label(ops[0].face==='bottom'?'faceBottom':'faceTop'));
    }
    hardwareParts.value=drillGroup;drillLabel.hidden=!drillGroup;drillView.replaceChildren();
    if(drillGroup){
      const ops=groups.get(drillGroup),part=parts.find(p=>p.id===ops[0].partId),box=core.size(part);
      const plot=document.createElementNS('http://www.w3.org/2000/svg','svg');
      plot.dataset.wardrobeDrillPreview='';plot.setAttribute('viewBox','-12 -12 '+(box.width+24)+' '+(box.height+24));
      plot.setAttribute('role','img');plot.setAttribute('aria-label',label('drilling')+' · '+part.name);
      const shape=(tag,attrs)=>{const el=document.createElementNS(plot.namespaceURI,tag);for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);return el;};
      plot.append(shape('rect',{width:box.width,height:box.height,fill:'var(--cad-selection)',stroke:'currentColor','vector-effect':'non-scaling-stroke'}));
      const table=node('table'),header=node('tr');
      for(const col of ['X (mm)','Y (mm)',label('diameter')+' (mm)',label('holeDepth')+' (mm)'])header.append(node('th','',col));table.append(header);
      for(const op of ops){
        plot.append(shape('circle',{cx:op.x,cy:box.height-op.y,r:op.diameter/2,fill:'var(--cad-accent)',stroke:'currentColor','vector-effect':'non-scaling-stroke'}));
        const row=node('tr');for(const n of [op.x,op.y,op.diameter,op.depth])row.append(node('td','',format.format(n)));table.append(row);
      }
      drillView.append(plot,table);
    }else if(!hardware.issues.length)drillView.append(node('p','cad-muted',label('noDrills')));
    if(hardware.edgeOperations?.length){
      const details=node('details','cad-wardrobe-edge-plan'),table=node('table'),head=node('tr');
      details.dataset.wardrobeEdgePlan='';
      details.append(node('summary','',label('edgeList')));
      for(const caption of [label('item'),label('edge'),'X','Z','Ø',label('holeDepth')])head.append(node('th','',caption));
      table.append(head);
      for(const op of hardware.edgeOperations){
        const row=node('tr'),part=parts.find(p=>p.id===op.partId);
        for(const value of [part?.name||op.partId,edgeName[op.edge],op.y??op.x,op.z,op.diameter,op.depth]){
          row.append(node('td','',typeof value==='number'?format.format(value):value));
        }
        table.append(row);
      }
      details.append(table);drillView.append(details);
    }
    sourceLinks.replaceChildren(node('summary','',label('sources')));
    for(const [i,url] of hardware.sources.entries()){
      if(!url.startsWith('https://')){
        sourceLinks.append(node('p','cad-muted',url));continue;
      }
      const hostName=new URL(url).hostname;
      const manufacturer=hostName.includes('hafele')?'Häfele':hostName.includes('blum')?'Blum':
        hostName.includes('samet')?'SAMET':hostName.includes('moparsa')?'MOPARSA':hostName.includes('mesan')?'Mesan':
          hostName.endsWith('.meb.gov.tr')?'MEB':hostName.replace(/^www\./,'');
      const ref=node('a','cad-button',manufacturer+' · '+format.format(i+1));ref.href=url;ref.target='_blank';ref.rel='noopener noreferrer';sourceLinks.append(ref);
    }
    sourceLinks.hidden=!hardware.sources.length;hardwareCnc.disabled=!parts.length||!!hardware.issues.length;
  }
  const boardStockNames={
    en:['Panel stock','Model default','Raw MDF · uncoated','MDF with finish','Particleboard with finish'],
    ar:['نوع اللوح','حسب الموديل','MDF خام · بدون لون','MDF مع تشطيب','لوح حبيبي مع تشطيب'],
    tr:['Levha türü','Model varsayılanı','Ham MDF · kaplamasız','Kaplamalı MDF','Kaplamalı yonga levha'],
    fr:['Support','Selon le modèle','MDF brut','MDF avec finition','Aggloméré avec finition'],
    ru:['Плита','По модели','Необлицованный МДФ','МДФ с отделкой','ДСП с отделкой']
  };
  const stockText=boardStockNames[lang]||boardStockNames.en;
  const stockField=field('finishes','boardStock',stockText[0],'select',value=>{
    if(value)spec.boardStock=value;else delete spec.boardStock;
  });
  for(const [i,key] of ['', 'raw-mdf', 'mdf', 'particleboard'].entries())choice(stockField,key,stockText[i+1]);
  stockField.parentElement.dataset.wardrobeStockControl='';
  const swatches=[],syncFinishFilters=[];
  const catalogLabel={
    ar:['كتالوج التشطيب','عينة لونية تقريبية · صفحة المنتج'],en:['Finish catalog','Approximate swatch · product sheet'],
    tr:['Yüzey kataloğu','Yaklaşık renk · ürün sayfası'],fr:['Catalogue des finitions','Teinte indicative · fiche produit'],
    ru:['Каталог отделок','Примерный цвет · страница изделия']
  }[lang]||['Finish catalog','Approximate swatch · product sheet'];
  const selectedFinish=key=>key==='backFinish'?(spec.backFinish??defaultWardrobeBackFinish):spec[key];
  for(const key of ['interiorFinish','exteriorFinish','backFinish']){
    const input=field('finishes',key,label(key),'select',value=>{spec[key]=value;});
    const decorFor=id=>(key==='backFinish'?wardrobeBackDecors[id]:null)||supplierFinishes[id];
    const finishes=node('div','cad-wardrobe-finish-palette');
    finishes.setAttribute('role','group');finishes.setAttribute('aria-label',label(key));
    for(const finish of key==='backFinish'?wardrobeBackFinishes:wardrobeFinishes){
      const decor=decorFor(finish),name=finish===defaultWardrobeBackFinish?label('backWhite'):decor?.label||t(finishKeys[finish]||'material_'+finish);
      choice(input,finish,name);
      const chip=button(decor?[decor.name,decor.code||decor.sku].filter(Boolean).join(' · '):name,()=>{
        if(input.value===finish)return;
        input.value=finish;input.dispatchEvent(new Event('change',{bubbles:true}));
      });
      chip.classList.add('cad-wardrobe-chip');chip.dataset.wardrobeSurface=key;chip.dataset.wardrobeSwatch=finish;
      const sample=node('span','cad-wardrobe-chip-sample');sample.setAttribute('aria-hidden','true');
      if(decor){
        sample.style.backgroundColor=decor.color;
        const wood=decor.texture||(decor.grain?finish:null);
        if(wood)sample.style.backgroundImage='url('+new URL('../../assets/cad-materials/wardrobe/'+wood+'.jpg',import.meta.url).href+')';
      }
      chip.prepend(sample);finishes.append(chip);swatches.push(chip);
    }
    const filterField=node('label','cad-field'),filter=node('select');
    filter.dataset.wardrobeSupplier=key;
    for(const [value,name] of Object.entries(supplierNames))choice(filter,value,value==='mark'?({ar:'ألوان الاستوديو',tr:'Stüdyo renkleri',fr:'Palette du studio',ru:'Палитра студии'}[lang]||'Studio palette'):name);
    filterField.append(node('span','',catalogLabel[0]),filter);
    const source=node('a','',catalogLabel[1]);source.target='_blank';source.rel='noopener noreferrer';
    const tiles=[...finishes.children],decorHint=node('small','cad-muted',label('backSwatchHint'));
    function showCatalog(){
      for(const chip of tiles){
        const hidden=(decorFor(chip.dataset.wardrobeSwatch)?.supplier||'mark')!==filter.value;
        if(chip.hidden!==hidden)chip.hidden=hidden;
      }
      const decor=decorFor(selectedFinish(key));source.textContent=decor?.surface==='painted'?label('paintedBack'):catalogLabel[1];
      source.hidden=!decor||filter.value!==decor.supplier;decorHint.hidden=key!=='backFinish'||source.hidden||decor?.surface!=='painted';
      if(!source.hidden)source.href=decor.source;else source.removeAttribute('href');
    }
    const group=editorGroup(panels.get('finishes'),key,'palette',filterField,input.parentElement,finishes,source,...(key==='backFinish'?[decorHint]:[]));
    if(key==='backFinish')group.dataset.wardrobeBackFinish='';
    let currentFinish='';
    syncFinishFilters.push(()=>{
      if(key==='backFinish'&&group.hidden===!!spec.back)group.hidden=!spec.back;
      if(input.value!==selectedFinish(key))input.value=selectedFinish(key);
      if(selectedFinish(key)!==currentFinish){
        currentFinish=selectedFinish(key);filter.value=decorFor(currentFinish)?.supplier||'mark';
        showCatalog();
      }
    });
    filter.addEventListener('change',showCatalog);
    input.value=selectedFinish(key);
  }
  const smartPalette=mountWardrobePalettes(panels.get('finishes'),{
    lang,getSpec:()=>spec,apply:(inside,outside)=>{
      spec.interiorFinish=inside;spec.exteriorFinish=outside;
      fields.interiorFinish.value=inside;fields.exteriorFinish.value=outside;
      chosenModel='';model.value='';refresh('',true,{finishOnly:true});
    }
  });
  const finishPanel=panels.get('finishes');
  decorate(finishPanel.querySelector('[data-wardrobe-match]'),'palette');
  decorate(finishPanel.querySelector('[data-wardrobe-swap]'),'swap');
  const review=panels.get('review'),list=node('ul','cad-wardrobe-list');
  function reviewGroup(key){
    const group=node('section','cad-wardrobe-review-group'),heading=node('h4','',label(key));
    const body=node('div','cad-wardrobe-files');
    heading.classList.add('cad-wardrobe-group-heading');
    heading.prepend(graphic(actionIcons[{designFiles:'file',previewPhotos:'camera',production:'workshop'}[key]]));
    heading.id=uid+'-'+key;group.setAttribute('aria-labelledby',heading.id);
    group.append(heading,body);review.append(group);
    return body;
  }
  const nameField=node('label','cad-field cad-wardrobe-name'),nameInput=node('input');
  nameInput.type='text';nameInput.maxLength=120;nameInput.dataset.wardrobeName='';
  nameField.append(node('span','',label('designName')),nameInput);
  const namedModel=()=>wardrobeModels.find(item=>item.id===chosenModel)?.name[lang]||label('title');
  const designName=()=>nameInput.value.trim()||namedModel();
  const nesting=button(label('cut'),()=>{if(parts.length)cut(parts);});
  const bundle=button(label('pack'),()=>{if(parts.length)pack(parts,spec,designName(),bundle);});
  nesting.dataset.cadAction='wardrobeCnc';bundle.dataset.cadAction='wardrobePack';
  review.append(nameField);
  const fileActions=reviewGroup('designFiles'),photoActions=reviewGroup('previewPhotos'),workshop=reviewGroup('production');
  const reviewFittings=decorate(button(label('hardware'),()=>selectStage('hardware',true)),'workshop');
  const sawList=decorate(button(label('sawList'),()=>{if(parts.length)pack(parts,spec,designName(),sawList,'saw');}),'file');
  let factoryDialog=null;
  const factoryTourButton=decorate(button(label('factoryTour'),async()=>{
    if(factoryTourButton.disabled||factoryTourButton.hasAttribute('aria-busy'))return;
    factoryTourButton.setAttribute('aria-busy','true');
    try{
      const {openWardrobeFactory}=await import('./bedroom-factory.mjs?v=599');
      if(alive&&root.isConnected&&!root.hidden&&active==='review'&&parts.length){
        factoryTourButton.focus({preventScroll:true});
        factoryDialog=openWardrobeFactory({document:root.ownerDocument,lang,core,parts,spec,plan:hardware});
        factoryDialog.addEventListener('close',()=>{factoryDialog=null;},{once:true});
      }
    }catch{if(alive&&root.isConnected)status.textContent=t('invalidProject');}
    finally{factoryTourButton.removeAttribute('aria-busy');}
  }),'compass');
  workshop.dataset.wardrobeProductionLine='';
  for(const [control,key,note] of [[factoryTourButton,'tour','tourStations'],[nesting,'layout','nestPreview'],[sawList,'saw','sawFormat'],[bundle,'zip','camArchive'],[reviewFittings,'fittings','assemblyParts']]){
    control.dataset.wardrobeProduction=key;
    control.append(node('small','',label(note)));workshop.append(control);
  }
  const partDetails=node('details','cad-wardrobe-review-group cad-wardrobe-parts-details');
  const partTitle=node('summary','cad-wardrobe-group-heading'),partCount=node('span');
  partTitle.append(graphic(actionIcons.cabinets),node('span','',wardrobeCutCardsTitle(lang)),partCount);
  partDetails.append(partTitle,list);workshop.parentElement.append(partDetails);
  const updateCutCards=mountWardrobeCutCards(list,core,lang,{
    icon:()=>graphic('M6 9l6 6 6-6'),
    animate:(body,open)=>open?animateTool(body,{opacity:[.65,1],transform:['translateY(8px)','translateY(0)']},{duration:240}):motion.stop(body)
  });
  let listedParts;
  partDetails.addEventListener('toggle',()=>{if(partDetails.open)showReview();});
  function useSpec(saved){
    for(const key of Object.keys(spec))delete spec[key];
    Object.assign(spec,{led:false},structuredClone(saved));
  }
  function syncDesignFields(){
    syncDimensions();
    for(const key of ['interiorFinish','exteriorFinish','backFinish'])fields[key].value=selectedFinish(key);
    fields.bays.value=String(currentRun().bays.length);fields.back.checked=spec.back;
  }
  function restoreSpec(saved,entryView='default'){
    pendingEntryView=entryView;unit=entryView==='grid6'?'cm':preferredUnit;
    showHardwareGeometry=true;showJoineryCaps=true;showDrillLocations=false;inspectFittings=false;fittingDetail='';showContents=false;
    session?.controller?.focusFitting(null);
    setTour(false);personOpened.clear();wall='main';openBays=openedByWall.main;openedByWall.return.clear();
    useSpec(saved);syncDesignFields();
    moduleFamily='grid';
    drawerFilter='all';fillModuleStrip();moduleRail.reset();
    selected=0;preset='';view='exterior';allDoors=false;openBays.clear();exploded=false;syncBay();frontCamera();session?.controller?.fit();refresh();
  }
  const fileTools=mountWardrobeFiles({host:fileActions,lang,getSpec:()=>sceneChoice.value==='room'&&currentRoomKey==='adaptive'?
      {...spec,adaptiveRoom:{period:roomPeriod,colors:roomColors}}:spec,getName:designName,setName:name=>{nameInput.value=name||'';},
    isCurrent:()=>alive&&root.isConnected&&active==='review',
    restore:saved=>{
      const {adaptiveRoom,...cabinet}=saved;
      if(adaptiveRoom){
        currentRoomKey='adaptive';roomPeriod=adaptiveRoom.period;
        sceneChoice.value='room';root.dataset.wardrobeBackdrop='room';
        try{localStorage.setItem(roomPreference,currentRoomKey);localStorage.setItem(periodPreference,roomPeriod);}catch{}
        applyPaint(adaptiveRoom.colors);syncRoomPicker();session?.controller?.setRoomPeriod(roomPeriod);
      }
      clearHistory();chosenModel='';model.value='';restoreSpec(initializeFittingDesign(cabinet,true));
    }
  });
  const captureOptions={lang,getParts:()=>parts.length?withContents(materialParts(withHardware(visibleParts()))):[],getCore:()=>core,getName:designName,...roomCaptureOptions};
  const photoTools=mountWardrobePhoto(photoActions,captureOptions);
  const videoTools=mountWardrobeVideo(photoActions,{...captureOptions,getPoster:()=>entryPhotoPending?entryPhoto.getAttribute('src'):'',getView:()=>!elevation&&!exploded&&session?.readyRevision===revision?
    session.host.querySelector('model-viewer[data-state=ready]'):null});
  function showReview(){
    partCount.textContent=format.format(parts.length);
    if(!partDetails.open||listedParts===parts)return;
    listedParts=parts;
    updateCutCards(wardrobeShopPlan(core,parts,spec,hardware.joints),Boolean(spec.returnWing));
  }
  const actions=node('div','cad-wardrobe-actions'),status=node('p','cad-status');
  status.id=uid+'-status';status.setAttribute('role','status');
  const open=button(label('apply'),()=>{if(parts.length)apply(parts,designName());});
  open.classList.add('cad-primary');open.dataset.cadAction='applyWardrobe';
  const roomButton=room(()=>parts,label('room'),designName,()=>spec);actions.append(open,roomButton);
  for(const [control,icon] of [[open,'cabinets'],[roomButton,'camera'],
    [nesting,'grid'],[bundle,'download'],[fileActions.querySelector('[data-wardrobe-file=save]'),'download'],
    [fileActions.querySelector('[data-wardrobe-file=open]'),'open']])decorate(control,icon);
  for(const control of photoActions.querySelectorAll(':scope > button:not([data-wardrobe-photo-cancel])')){
    const icon=control.hasAttribute('data-wardrobe-video')?'film':control.hasAttribute('data-wardrobe-room-photo')?'panorama':
      control.hasAttribute('data-wardrobe-photo-rays')?'sparkle':'camera';
    decorate(control,icon);
  }
  let history=[],cursor=-1,historyInvalid=false,historyMerge='',historyTime=0;
  const footer=node('nav','cad-wardrobe-stepbar');footer.setAttribute('aria-label',label('designSteps'));
  const historyTools=node('div','cad-wardrobe-history');
  const undo=button('',()=>stepHistory(-1)),redo=button('',()=>stepHistory(1));
  const undoArrow='M9 6 4 11l5 5 M4 11h10a5 5 0 0 1 0 10';
  for(const [control,key] of [[undo,'undo'],[redo,'redo']]){
    control.dataset.wardrobeHistory=key;control.title=t(key);control.setAttribute('aria-label',t(key));
    const icon=graphic(undoArrow);if((key==='redo')!==(lang==='ar'))icon.classList.add('cad-wardrobe-flipped-icon');
    control.append(icon);historyTools.append(control);
  }
  const backStep=button('',()=>goStep(-1)),forwardStep=button('',()=>goStep(1));
  backStep.dataset.wardrobeStep='previous';forwardStep.dataset.wardrobeStep='next';
  forwardStep.classList.add('cad-primary');
  for(const [control,path] of [[backStep,'M14 5l-7 7 7 7'],[forwardStep,'M10 5l7 7-7 7']]){
    const icon=graphic(path);
    if(lang==='ar')icon.classList.add('cad-wardrobe-flipped-icon');
    control.append(icon,node('span'));
  }
  footer.append(historyTools,backStep,forwardStep);
  const panelScroll=mountWardrobeScrollTools(footer,lang,'panel');
  personLife.signal.addEventListener('abort',panelScroll.destroy,{once:true});
  function syncStepControls(){
    const i=stages.indexOf(active),last=i===stages.length-1;
    backStep.disabled=i===0;backStep.lastElementChild.textContent=label('previousStep');
    backStep.setAttribute('aria-label',label('previousStep'));
    const target=stages[i+1];
    const name=target?label(target==='review'?'details':target==='layout'?'layoutTab':target):'';
    forwardStep.disabled=last&&!parts.length;
    forwardStep.lastElementChild.textContent=last?t('save'):label('nextStep')+' · '+name;
    forwardStep.setAttribute('aria-label',forwardStep.lastElementChild.textContent);
  }
  function goStep(direction){
    const i=stages.indexOf(active);
    if(direction>0&&active==='review'){
      fileActions.querySelector('[data-wardrobe-file=save]').click();return;
    }
    const target=stages[i+direction];if(!target)return;
    selectStage(target,true);panels.get(target).scrollTop=0;
  }
  function syncHistory(){
    undo.setAttribute('aria-disabled',String(cursor<0||(!historyInvalid&&cursor===0)));
    redo.setAttribute('aria-disabled',String(historyInvalid||cursor>=history.length-1));
  }
  function clearHistory(){history=[];cursor=-1;historyInvalid=false;historyMerge='';syncHistory();}
  function recordHistory(merge){
    historyInvalid=!parts.length;
    if(!historyInvalid){
      const snapshot={json:JSON.stringify({led:false,...spec}),model:chosenModel};
      if(history[cursor]?.json!==snapshot.json){
        const now=performance.now(),atTip=cursor===history.length-1;
        history.splice(cursor+1);
        if(atTip&&cursor>0&&merge&&merge===historyMerge&&now-historyTime<700)history[cursor]=snapshot;
        else{
          history.push(snapshot);
          if(history.length>30)history.shift();
          cursor=history.length-1;
        }
        historyMerge=merge;historyTime=now;
      }
    }
    syncHistory();
  }
  function stepHistory(direction){
    if((direction<0?undo:redo).getAttribute('aria-disabled')==='true')return;
    if(!historyInvalid)cursor+=direction;
    const entry=history[cursor];if(!entry)return;
    historyInvalid=false;historyMerge='';
    session?.controller?.settlePersonDoor();
    setTour(false);personOpened.clear();
    useSpec(JSON.parse(entry.json));chosenModel=entry.model;model.value=chosenModel;preset='';
    if(wall==='return'&&!spec.returnWing){wall='main';openBays=openedByWall.main;}
    for(const [key,run] of [['main',spec],['return',spec.returnWing]]){
      for(const index of openedByWall[key])if(!run?.bays[index]?.doors)openedByWall[key].delete(index);
    }
    selected=Math.min(selected,currentRun().bays.length-1);
    syncDesignFields();syncBay();refresh('',false);syncHistory();
  }
  fileActions.parentElement.after(actions);controls.append(status,footer);
  stage.append(galleryToggle);root.append(stage,controls);root.hidden=true;host.append(root);
  const sheet=mountWardrobeSheet({root,controls,tabs,swipeHandle,lang,animateTool,personLife});
  function browseModels(){
    if(!alive)return;
    onLeaveEditor?.();clearWarning();
    clearTimeout(shelfFrameTimer);shelfFrameTimer=0;
    setTour(false);
    if(root.hasAttribute('data-wardrobe-presentation'))leavePreview();
    motion.stopAll();
    dismissGuide();setMore(false);root.hidden=true;syncPerson();setToolsVisible(true,false);
    host.dataset.wardrobeScreen='showroom';showroom.show();
  }
  function startProductView(){
    guideActive=false;stageTrail.length=0;
    selectStage('dimensions');
    // A new product opens in its room. Resuming a draft preserves its chosen projection.
    elevation=false;measured=false;flatZoom=1;
    sceneChoice.value='room';root.dataset.wardrobeBackdrop='room';
    syncRoomPicker();
    if(!session)attempted=false;
  }
  function enterEditor(){
    showroom.hide();root.hidden=false;hasDraft=true;host.dataset.wardrobeScreen='editor';
    adaptCamera();draw({settle:0});galleryToggle.focus({preventScroll:true});
    editorEntryMotion?.cancel?.();
    motion.reveal(tabs.querySelectorAll('[role=tab] > svg'));
    editorEntryMotion=animateTool(controls,{opacity:[.64,1],transform:['translateY(16px)','translateY(0)']});
    if(!elevation&&!attempted&&parts.length)startRealism();
  }
  const typePicker=mountWardrobeTypePicker(host,{lang,motion,onChoose:type=>{
    const fromGallery=root.hidden;
    const next=hasDraft?structuredClone(spec):wardrobeGallerySpec({spec:defaultWardrobe()});
    delete next.endAngle;delete next.atticRoof;
    if(type==='corner')next.returnWing??=defaultReturnWing();else delete next.returnWing;
    if(!hasDraft||spec.endAngle||spec.atticRoof||Boolean(spec.returnWing)!==Boolean(next.returnWing)){
      chosenModel='';model.value='';customDraft=null;
      if(fromGallery){clearHistory();startProductView();}else selectStage('dimensions');
      const design=hasDraft&&(spec.atticRoof||spec.endAngle)?startWithFittedBack(next):next;
      restoreSpec(hasDraft?design:initializeFittingDesign(design));
    }
    if(fromGallery)enterEditor();
  }});
  function openType(trigger){typePicker.open(hasDraft?(spec.returnWing?'corner':'straight'):null,trigger);}
  function openDesign(id,finish,quick){
    const entry=modelChoices.find(item=>item.id===id);if(!entry)return;
    const saved=structuredClone(quick?.spec||(quick?{...entry.spec,bays:quick.bays}:entry.spec));
    if(wardrobeFinishes.includes(finish))saved.exteriorFinish=finish;
    const named=quick?.kind==='mark'&&id!=='custom';
    chosenModel=named?id:'';customDraft=null;model.value=chosenModel;nameInput.value=named?'':quick?.name||'';
    const grid6=quick?.entryView==='grid6';
    entryPhotoPending=Boolean(quick?.photoUrl);
    if(entryPhotoPending)entryPhoto.src=quick.photoUrl;
    clearHistory();startProductView();restoreSpec(initializeFittingDesign(saved),grid6?'grid6':'default');
    if(grid6){
      selectStage('layout');
      preview.fit();preview.orbit(1.04,.04);
    }
    enterEditor();
  }
  function captureDraft(){
    if(!hasDraft)return null;
    return {name:designName(),title:nameInput.value,spec:structuredClone(spec),model:chosenModel,stage:active,stageTrail:[...stageTrail],wall,bay:selected};
  }
  function restoreDraft(draft){
    chosenModel=draft.model;model.value=chosenModel;nameInput.value=draft.title;
    clearHistory();restoreSpec(structuredClone(draft.spec));
    if(draft.wall==='return'&&spec.returnWing){wall='return';openBays=openedByWall.return;}
    selected=Math.min(draft.bay,currentRun().bays.length-1);
    syncDesignFields();syncBay();selectStage(draft.stage);hasDraft=true;
    stageTrail.splice(0,stageTrail.length,...(draft.stageTrail||[]));
  }
  function navigateBack(){
    if(root.hidden)return false;
    if(root.hasAttribute('data-wardrobe-presentation'))leavePreview();
    else if(moreOpen){setMore(false);more.focus({preventScroll:true});}
    else if(walking){setTour(false);tour.focus({preventScroll:true});}
    else if(fittingDetail)fittingBack.click();
    else if(inspectFittings&&!elevation&&fittingsReady())toggleFittings3d();
    else if(viewportTools.inert){setToolsVisible(true);railToggle.focus({preventScroll:true});}
    else if(sheet.reset())tabButtons.get(active).focus({preventScroll:true});
    else if(stageTrail.length)selectStage(stageTrail.at(-1),true);
    else browseModels();
    return true;
  }
  function visibleParts(){
    const inspect=!elevation&&inspectFittings&&fittingsReady();
    function displayRun(key,bays){
      let displayed=localParts[key];
      for(const [index,bay] of bays.entries()){
        const selectedBay=wall===key&&selected===index;
        const inspectLeaf=inspect&&selectedBay&&(fittingDetail==='hinge'||fittingDetail==='runner'||fittingDetail==='shelfPin'||fittingDetail==='railSocket');
        const doors=bay.doors&&(allDoors||openedByWall[key].has(index)||inspectLeaf);
        const drawers=selectedBay&&(inspection.drawers||inspect&&fittingDetail==='runner'&&bay.hardware?.runner&&bay.hardware.runner!=='none');
        const leaves=new Set();
        for(let n=1;n<=bay.doors;n++)if(personOpened.has(leafId(key,index,n)))leaves.add('bay-'+(index+1)+'-door-'+n);
        if(doors||drawers||leaves.size){
          const posed=inspectBay(displayed,index,{doors:!!doors||leaves.size>0,drawers});
          displayed=doors||!leaves.size?posed:posed.map((p,i)=>p.id.startsWith('bay-'+(index+1)+'-door-')&&!leaves.has(p.id)?displayed[i]:p);
        }
      }
      return view==='exterior'||inspect?displayed:displayed.filter(part=>!/^bay-\d+-door-/.test(part.id));
    }
    const main=displayRun('main',spec.bays);
    return spec.returnWing&&main.length?assembleConfiguredWardrobe(spec,lang,main,displayRun('return',spec.returnWing.bays)):main;
  }
  function bayAtX(x){
    const uprights=localParts[wall].filter(p=>p.id.startsWith('upright-'));
    return currentRun().bays.findIndex((_,i)=>x>=uprights[i].pose.origin[0]&&x<=uprights[i+1].pose.origin[0]+uprights[i+1].thickness);
  }
  const warning=node('div','cad-wardrobe-warning');
  warning.hidden=true;
  const warningText=node('span');
  warningText.setAttribute('role','alert');
  warning.append(graphic('M12 3 2 20h20L12 3Zm0 6v4m0 3v.5'),warningText);stage.append(warning);
  let warningTimer,warningMotion;
  function clearWarning(){
    clearTimeout(warningTimer);warningMotion?.cancel?.();warning.hidden=true;
    for(const control of baySwitch.querySelectorAll('[data-wardrobe-conflict]'))delete control.dataset.wardrobeConflict;
  }
  personLife.signal.addEventListener('abort',clearWarning,{once:true});
  function blockMotion(bay,reason){
    clearWarning();
    const descriptions={
      drawer:['Drawer retracted first to clear the door.','سحبنا الدرج أولًا حتى يمرّ الباب بأمان.','Kapak için önce çekmece kapatıldı.','Le tiroir se referme avant la porte.','Сначала задвигается ящик, затем закрывается дверца.'],
      door:['Close the adjacent door first.','أغلق الباب المجاور أولاً لتفادي التصادم.','Önce bitişik kapağı kapatın.','Refermez d’abord la porte voisine.','Сначала закройте соседнюю дверь.'],
      carcass:['The door touches the return. Change the hinge side.','الباب يصطدم بالضلع الآخر. غيّر جهة المفصلة.','Kapak diğer gövdeye çarpıyor. Menteşe yönünü değiştirin.','La porte touche le retour. Inversez les charnières.','Дверь задевает корпус. Поменяйте сторону петель.']
    };
    const control=baySwitch.children[bay];
    if(control)control.dataset.wardrobeConflict=reason;
    warning.dataset.reason=reason;
    warning.hidden=false;warningText.textContent=label('bay')+' '+format.format(bay+1)+' · '+descriptions[reason][index];
    warningMotion=animateTool(warning,{transform:['translateY(-6px)','translateY(0)'],opacity:[.5,1]});
    warningTimer=setTimeout(clearWarning,reason==='drawer'?2200:3900);
    return true;
  }
  function warnConflict(conflict){
    const bay=conflict.wall===wall?conflict.index:conflict.otherWall===wall?conflict.otherIndex:selected;
    blockMotion(bay,conflict.reason);
  }
  function drawerBlocksDoor(bay){
    if(!inspection.drawers||!currentRun().bays[bay]?.doors||selected!==bay)return false;
    const cover=localParts[wall].find(p=>p.id==='bay-'+(bay+1)+'-drawer-'+(inspection.drawers===true?1:inspection.drawers)+'-front');
    return !!cover&&!cover.previewExternalDrawer;
  }
  function toggleDrawer(bay,number){
    const count=currentRun().bays[bay]?.drawers;
    if(!count||number!==true&&(number<1||number>count))return;
    clearWarning();
    if(selected!==bay){selected=bay;guideActive=true;syncBay();}
    const previous=inspection.drawers;
    inspection.drawers=previous===number||previous===true||number===true&&previous?false:number;
    // In the assembled view a concealed drawer needs the entire opening.
    // Check the swing before committing either the leaf or drawer state.
    if(inspection.drawers&&view==='exterior'&&drawerBlocksDoor(bay)&&!allDoors&&!openBays.has(bay)){
      const conflict=doorConflict({spec,localParts,wall,index:bay,openedByWall,allDoors});
      if(conflict){inspection.drawers=previous;warnConflict(conflict);return;}
      openBays.add(bay);
      for(const n of [1,2])personOpened.delete(leafId(wall,bay,n));
    }
    draw({viewOnly:true,settle:0});
    if(active==='hardware')showHardware();
  }
  function toggleDoorByTouch(index){
    if(!Number.isInteger(index)||!currentRun().bays[index]?.doors)return;
    const closing=allDoors||openBays.has(index)||[1,2].some(n=>personOpened.has(leafId(wall,index,n)));
    const retractFirst=closing&&drawerBlocksDoor(index);
    if(!closing&&!elevation&&!exploded&&parts.length){
      const conflict=doorConflict({spec,localParts,wall,index,openedByWall,allDoors});
      if(conflict){warnConflict(conflict);return;}
    }
    clearWarning();
    if(allDoors){
      for(const [key,run] of [['main',spec],['return',spec.returnWing]]){
        for(const [i,bay] of (run?.bays||[]).entries())if(bay.doors)openedByWall[key].add(i);
      }
      allDoors=false;
    }
    selected=index;guideActive=true;syncBay();
    let partlyOpen=false;
    for(const n of [1,2])if(personOpened.delete(leafId(wall,index,n)))partlyOpen=true;
    if(openBays.has(index)||partlyOpen)openBays.delete(index);else openBays.add(index);
    view='exterior';draw({settle:0});if(active==='hardware')showHardware();
    if(retractFirst)blockMotion(index,'drawer');
  }
  let touch=null;
  surface.addEventListener('pointerdown',event=>{
    if(event.target.closest('button,.cad-wardrobe-fitting-tray')||!parts.length||walking)return;
    if(touch){touch.cancelled=true;return;}
    if(event.button!==0||!event.isPrimary)return;
    touch={id:event.pointerId,x:event.clientX,y:event.clientY,start:performance.now(),cancelled:false};
  },true);
  surface.addEventListener('pointermove',event=>{
    if(touch?.id===event.pointerId&&!touch.cancelled&&Math.hypot(event.clientX-touch.x,event.clientY-touch.y)>7){
      touch.cancelled=true;
    }
  },true);
  surface.addEventListener('pointercancel',()=>{touch=null;},true);
  window.addEventListener('pointerup',()=>{touch=null;},{signal:personLife.signal});
  surface.addEventListener('pointerup',event=>{
    const gesture=touch;touch=null;
    if(!gesture||gesture.cancelled||gesture.id!==event.pointerId||performance.now()-gesture.start>600||
      Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>7||!parts.length||walking)return;
    let index=-1,pickedWall=wall,hitDoor=false,hitDrawer;
    if(elevation){
      const hit=document.elementFromPoint(event.clientX,event.clientY);
      const bay=hit?.closest('[data-bedroom-bay]');
      if(bay){index=Number(bay.dataset.bedroomBay);pickedWall=bay.dataset.bedroomWall||wall;hitDoor=!!bay.dataset.bedroomDoor;}
      else if(!spec.returnWing){
        const matrix=svg.getScreenCTM(),scale=Number(svg.dataset.cadScale);
        if(matrix&&scale>0){
          const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
          const z=(Number(svg.dataset.cadBottom)-point.y)/scale;
          if(z>=0&&z<=spec.height)index=bayAtX((point.x-Number(svg.dataset.cadLeft))/scale);
        }
      }
    }else if(root.dataset.wardrobeRenderer==='realistic'){
      const hit=session?.controller?.pickCabinet(event.clientX,event.clientY);
      if(hit?.fitting){
        surfaceInspection={parts,exploded,target:hit.fitting,inspectedGeometry:Boolean(fittingDetail&&fittingDetail!=='surface'||surfaceInspection?.inspectedGeometry)};
        fittingDetail='surface';dismissGuide();
        session.controller.focusFitting(hit.fitting);
        syncFittingTray();
        return;
      }
      if(fittingDetail==='surface'){leaveSurfaceFocus();draw({settle:0});return;}
      if(exploded)return;
      if(hit){
        hitDoor=/^(?:wing-)?bay-\d+-door-\d+$/.test(hit.partId||'');
        hitDrawer=/^(?:wing-)?bay-\d+-drawer-(\d+)-front$/.exec(hit.partId||'');
        if(active==='finishes'&&/^(?:wing-)?back(?:-[1-9]\d*)?$/.test(hit.partId||'')){
          const input=fields.backFinish,group=input.closest('[data-wardrobe-back-finish]');
          group.scrollIntoView({block:'nearest'});input.focus({preventScroll:true});return;
        }
        if(spec.returnWing){
          const x=(spec.width+cornerClearance+spec.depth)/2+hit.position.x*1000;
          const y=(spec.depth-cornerClearance-spec.returnWing.width)/2+hit.position.z*1000;
          const found=locateWardrobeBay(spec,x,y,hit.partId);
          if(found){index=found.index;pickedWall=found.run;}
        }else{
          const door=/^bay-(\d+)-/.exec(hit.partId||'');
          index=door?Number(door[1])-1:bayAtX(hit.position.x*1000+spec.width/2);
        }
      }
    }else{
      const hit=preview.pickPart(event.clientX,event.clientY);
      if(hit){
        hitDoor=/^(?:wing-)?bay-\d+-door-\d+$/.test(hit.id||'');
        hitDrawer=/^(?:wing-)?bay-\d+-drawer-(\d+)-front$/.exec(hit.id||'');
        const found=locateWardrobeBay(spec,hit.x,hit.y,hit.id);
        if(found){index=found.index;pickedWall=found.run;}
      }
    }
    if(exploded||index<0){dismissGuide();return;}
    if(pickedWall!==wall)switchWall(pickedWall);
    const bay=currentRun().bays[index];
    if(hitDrawer&&!fittingDetail){toggleDrawer(index,Number(hitDrawer[1]));return;}
    const editingBay=active==='layout'||active==='hardware';
    const selectInElevation=elevation&&(editingBay||!hitDoor&&!openBays.has(index)&&!allDoors);
    // A tap inside an open compartment edits it. Keep the leaves exactly
    // where they were unless the customer actually touched a door.
    if(bay&&(selectInElevation||!bay.doors||(editingBay&&!hitDoor)))selectBay(index);
    else toggleDoorByTouch(index);
  },true);
  function materialParts(visible){
    if(!exploded)return visible;
    const centers=visible.map(part=>{
      const vertices=core.partVertices(part),box=core.size(part);
      const minX=Math.min(...vertices.map(v=>v[0])),minY=Math.min(...vertices.map(v=>v[1]));
      return rigidTransform(part.pose).point([minX+box.width/2,minY+box.height/2,part.thickness/2]);
    });
    const center=[0,1,2].map(axis=>centers.reduce((sum,c)=>sum+c[axis]/centers.length,0));
    const shifts=new Map(visible.map((part,i)=>[part.id,centers[i].map((n,axis)=>(n-center[axis])*.55)]));
    const detachedHinges=new Map();
    for(const part of visible){
      if(!part.drilling?.some(h=>h.role==='hinge-cup')&&!part.previewFrameMounts?.length&&!part.previewHingeReference?.length)continue;
      const lift=rigidTransform(part.pose).vector([0,0,-24]);
      detachedHinges.set(part.id,shifts.get(part.id).map((n,i)=>n+lift[i]));
    }
    return visible.map(part=>{
      const offset=shifts.get(part.id);
      const translated=xyz=>xyz.map((n,axis)=>n+offset[axis]);
      return {...part,previewExplodedBores:true,pose:{...part.pose,origin:translated(part.pose.origin)},
        ...(hardware.issues.length?{drilling:[],edgeDrilling:[]}:{}),
        ...(part.previewHingeLinks?{previewHingeLinks:part.previewHingeLinks.map(link=>({
          ...link,closedCup:translated(link.closedCup),hingeCup:translated(link.hingeCup),
          // The CLIP assembly comes off the cabinet plate together with its door cup.
          detachedShift:(detachedHinges.get(link.doorId)??offset).map((n,i)=>n-offset[i])
        }))}:{})};
    });
  }
  let referenceMounts=new Map();
  function withHardware(displayed,detail,prefix=''){
    if((!showHardwareGeometry&&!inspectFittings)||!fittingsReady())return displayed;
    const railSockets=wardrobeRailSockets(displayed);
    const showCaps=spec.joinery==='zikon-808'&&showJoineryCaps;
    const byId=hingeLinks.size?new Map(displayed.map(part=>[part.id,part])):null;
    return displayed.map(part=>{
      const id=prefix+part.id,links=[];
      for(const {face,plate,cup,closedCup} of hingeLinks.get(id)||[]){
        const leaf=byId.get(cup.partId.slice(prefix.length));
        if(leaf)links.push({face,plate,doorId:leaf.id,...(cup.reference?{reference:true}:{}),closedCup,hingeCup:rigidTransform(leaf.pose).point([cup.x,cup.y,-3])});
      }
      return {...part,previewHardware:true,
        ...(referenceMounts.has(id)?{previewHingeReference:referenceMounts.get(id)}:{}),
        ...(detail?.kind==='hinge'?{previewInstalledHingePose:true}:{}),
        ...(railSockets.has(part.id)?{previewRailSockets:railSockets.get(part.id)}:{}),
        ...(fittingMembers.has(id)?{previewRunnerMembers:fittingMembers.get(id)}:{}),
        ...(showCaps?{previewJoineryCaps:true}:{}),
        ...(links.length?{previewHingeLinks:links}:{}),
        ...(detail?.section.includes(id)?{previewFittingSection:true}:{})};
    });
  }
  function drawFittingLocations(displayed,isPlan){
    if(!showDrillLocations||hardware.issues.length)return;
    const group=document.createElementNS(svg.namespaceURI,'g');
    group.dataset.wardrobeFittings='';group.setAttribute('pointer-events','none');
    const {cadLeft,cadScale,cadBottom,cadTop}=svg.dataset;
    for(const part of displayed){
      if(!part.pose||(!part.drilling?.length&&!part.edgeDrilling?.length))continue;
      const transform=rigidTransform(part.pose);
      function mark(local,diameter){
        const [x,y,z]=transform.point(local);
        const circle=document.createElementNS(svg.namespaceURI,'circle');
        circle.setAttribute('cx',Number(cadLeft)+x*cadScale);
        circle.setAttribute('cy',isPlan?Number(cadTop)+(spec.depth-y)*cadScale:Number(cadBottom)-z*cadScale);
        circle.setAttribute('r',Math.max(.8,diameter*cadScale/2));
        group.append(circle);
      }
      for(const op of part.drilling||[])mark([op.x,op.y,op.face==='bottom'?0:part.thickness],op.diameter);
      for(const op of part.edgeDrilling||[]){
        if(op.edge==='yMin'||op.edge==='yMax')mark([op.x,op.edge==='yMin'?0:part.height,op.z],op.diameter);
        else if(op.edge==='xMin'||op.edge==='xMax')mark([op.edge==='xMin'?0:part.width,op.y,op.z],op.diameter);
      }
    }
    group.setAttribute('fill','#d09c50');group.setAttribute('stroke','#3b3329');group.setAttribute('stroke-width','.5');
    svg.append(group);
  }
  function withContents(displayed){
    return showContents&&!exploded?displayed.map(part=>({...part,previewContents:true})):displayed;
  }
  function showRenderer(ready,message=''){
    root.dataset.wardrobeRenderer=ready?'realistic':'drawing';
    syncTour();syncPerson();syncGuide();
    if(walking&&ready)walk.sync();
    if(ready||!session)entryPhotoPending=false;
    syncEntryPhoto();lights.hidden=!ready||elevation;
    if(!ready&&alive&&drawingDirty&&!entryPhotoPending)drawFast(visibleParts());
    if(session){
      const inert=!ready||elevation;
      if(session.host.inert!==inert)session.host.inert=inert;
      session.host.setAttribute('aria-hidden',String(!ready));
    }
    materialStatus.hidden=!message||entryPhotoPending;materialStatus.textContent=message;
  }
  function stopRealism(message=''){
    setTour(false);
    person.enabled=person.playing=false;
    const old=session;
    session=null;lastPersonController=null;lastPersonState='';revision++;syncPerson();
    old?.controller?.destroy();old?.host.remove();
    realism.setAttribute('aria-pressed','false');showRenderer(false,message);
  }
  function syncMaterial(visible,settle){
    const current=session,tick=++revision;
    if(!current?.controller)return;
    if(!visible.length){current.host.setAttribute('aria-busy','false');showRenderer(false);return;}
    current.host.setAttribute('aria-busy','true');
    Promise.resolve().then(()=>{
      if(alive&&session===current&&revision===tick){
        const backdrop={room:sceneChoice.value==='room'&&!exploded,studio:sceneChoice.value==='studio'&&!exploded,preset:currentRoomKey,period:roomPeriod};
        const target=fittingTargets[fittingDetail],detail=target?{...target,kind:fittingDetail}:null;
        const mounted=withHardware(visible,detail);
        const withFittings=withContents(detail?mounted:materialParts(mounted));
        if(detail)current.controller.prepareFittingFocus();
        current.controller.setFittingSection(showFittingSection);
        return current.controller.update(withFittings,backdrop,{settle});
      }
    }).then(()=>{
      if(alive&&session===current&&revision===tick){
        current.readyRevision=tick;
        if(pendingEntryView){current.controller.setRoomViewPreset(pendingEntryView);pendingEntryView=null;}
        const target=fittingTargets[fittingDetail];
        current.controller.focusFitting(fittingDetail==='surface'?surfaceInspection?.target:target?{...target,kind:fittingDetail}:null);

        current.host.setAttribute('aria-busy','false');showRenderer(true);
      }
    }).catch(()=>{
      if(alive&&session===current&&revision===tick)stopRealism(label('fallback'));
    });
  }
  async function startRealism(){
    if(root.hidden)return;attempted=true;
    const mount=node('div','cad-wardrobe-material-view');
    mount.dataset.wardrobeMaterialView='';mount.setAttribute('aria-busy','true');
    const current={host:mount,controller:null};session=current;
    surface.prepend(mount);showRenderer(false,label('loading'));realism.setAttribute('aria-pressed','true');
    mount.addEventListener('wardrobe-preview-error',()=>{
      if(alive&&session===current)stopRealism(label('fallback'));
    });
    try{
      const preloaded=entry3D;entry3D=null;
      const module=await (preloaded?.renderer??import('./bedroom-realistic.mjs?v=596'));
      if(!alive||session!==current)return;
      if(!module)throw Error('WARDROBE_RENDER_MODULE');
      const renderer=await module.mountRealisticWardrobe(mount,core,lang,preloaded?.engine);
      if(!alive||session!==current){renderer.destroy();return;}
      current.controller=renderer;renderer.setRoomColors(roomColors);renderer.setLighting(lighting);syncPerson();
      syncMaterial(visibleParts());
    }catch{if(alive&&session===current)stopRealism(label('fallback'));}
  }
  function syncDimensions(){
  for(const [key,caption] of [['width','sofaWidth'],['height','caseHeight'],['depth','sofaDepth']]){
      const input=fields[key],factor=units[unit];
      const n=(key==='width'?currentRun():spec)[key];
      input.value=Number.isFinite(n)?Number((n/factor).toFixed(unit==='in'?4:6)):'';
      [input.min,input.max]=wardrobeLimits[key].map(value=>value/factor);
      input.parentElement.querySelector('span').textContent=t(caption).replace(/mm|мм|مم/gi,unit);
    }
  }
  function drawFast(visible){
    drawingDirty=false;
    preview.setParts(visible,'full');preview.setSeparation(exploded?55:0);
  }
  let shelfFrameTimer=0;
  function queueShelfDraw(){
    if(!shelfFrameTimer){
      revision++;
      session?.controller?.cancelPending();
    }
    clearTimeout(shelfFrameTimer);
    shelfFrameTimer=setTimeout(()=>{
      shelfFrameTimer=0;
      draw({settle:0});
    },96);
  }
  function syncFittingTray(){
    const hit=fittingDetail==='surface'?surfaceInspection?.target:null;
    fittingTray.hidden=!hit&&!Object.keys(fittingTargets).length;
    for(const [kind,control] of fittingButtons){
      control.hidden=!fittingTargets[kind];
      control.setAttribute('aria-pressed',String(fittingDetail===kind));
    }
    fittingBack.hidden=!fittingDetail;
    const detail=fittingTargets[fittingDetail];
    fittingSectionToggle.hidden=!detail?.section.length;
    fittingSectionToggle.setAttribute('aria-pressed',String(showFittingSection));
    const code=hit?label(hit.label):detail?.reference?label('referenceHinge')+' · '+detail.code:detail?.code||'',sectionActive=Boolean(showFittingSection&&detail?.section.length);
    if(fittingCaptionCode.textContent!==code)fittingCaptionCode.textContent=code;
    fittingCaptionMode.hidden=compactCaptionMode.hidden=!sectionActive;
    fittingCaption.hidden=!code;
  }
  function draw({selectionOnly=false,viewOnly=false,settle}={}){
    if(!warning.hidden&&!baySwitch.children[selected]?.hasAttribute('data-wardrobe-conflict'))clearWarning();
    // When a bay or tab is changed before the queued update, apply the latest
    // geometry along with that action. A selection-only redraw must not lose it.
    if(shelfFrameTimer){
      clearTimeout(shelfFrameTimer);shelfFrameTimer=0;
      selectionOnly=false;viewOnly=false;
      settle??=0;
    }
    syncTour();syncRoomLighting();
    const readyFittings=fittingsReady();
    fittingTargets=readyFittings&&inspectFittings&&!elevation?fittingInspectionTargets(parts,hardware,fittingMembers,wall,selected):{};
    if(fittingDetail==='surface'){
      if(elevation||walking||!readyFittings||(!inspectFittings&&!showHardwareGeometry)||
        surfaceInspection?.parts!==parts||surfaceInspection.exploded!==exploded){
        fittingDetail='';surfaceInspection=null;
      }
    }else{
      surfaceInspection=null;
      if(!fittingTargets[fittingDetail])fittingDetail='';
    }
    syncFittingTray();
    const fittingAction=label(readyFittings?'fittings3d':'chooseFittings');
    if(fittingsTool.title!==fittingAction){
      fittingsTool.title=fittingAction;fittingsTool.setAttribute('aria-label',fittingAction);
      fittingsTool.lastElementChild.textContent=fittingAction;
    }
    const fittingPressed=String(!elevation&&inspectFittings&&readyFittings);
    const enabled=readyFittings&&(elevation?showDrillLocations:showHardwareGeometry);
    const previewLabel=label(elevation?(enabled?'hideDrillPreview':'drillPreview'):(enabled?'hideHardwarePreview':'hardwarePreview'));
    const mounted=String(enabled);
    const capState=String(spec.joinery==='zikon-808'&&!elevation&&readyFittings&&(showHardwareGeometry||inspectFittings)&&showJoineryCaps);
    if(joineryCaps.getAttribute('aria-pressed')!==capState)joineryCaps.setAttribute('aria-pressed',capState);
    for(const control of [hardwarePreview,viewFittings]){
      if(control.lastChild.nodeValue!==previewLabel)control.lastChild.nodeValue=previewLabel;
      control.disabled=!readyFittings;
      if(control.getAttribute('aria-pressed')!==mounted)control.setAttribute('aria-pressed',mounted);
    }
    fittingInspection.disabled=!readyFittings;
    for(const control of [fittingsTool,fittingInspection])if(control.getAttribute('aria-pressed')!==fittingPressed)control.setAttribute('aria-pressed',fittingPressed);
    syncLayoutMeasurements();
    if(!viewOnly){
      syncModuleCards();syncLightCards();
      contentsCards.forEach((card,i)=>{
        card.disabled=!parts.length;
        card.setAttribute('aria-pressed',String(showContents===(i===0)));
      });
      capacityReport.open.disabled=!parts.length;
    }
    syncPerson();
    root.dataset.wardrobePersonOpened=[...personOpened].join(',');
    const openIndices=currentRun().bays.flatMap((bay,i)=>bay.doors&&(allDoors||openBays.has(i)||[1,2].some(n=>personOpened.has(leafId(wall,i,n))))?[i]:[]);
    root.dataset.wardrobeOpenBays=openIndices.join(',');
    previewDoor.setAttribute('aria-pressed',String(openIndices.includes(selected)));
    allOpen.disabled=!parts.length||![spec,spec.returnWing].some(run=>run?.bays.some(item=>item.doors>0));
    root.dataset.wardrobeSelectedBay=String(selected);
    sizeValue.textContent=parts.length?[currentRun().width,spec.height,spec.depth].map(n=>displayFormat.format(n/units[unit])).join(' × ')+' '+unit:'';
    toolButtons.get('units').querySelector('bdi').textContent=unit.toUpperCase();toolButtons.get('units').setAttribute('aria-label',label('units')+' · '+unit.toUpperCase());
    for(const [key,pressed] of [['doors',allDoors],['dimensions',measured],['explode',exploded],['projection',elevation]])toolButtons.get(key).setAttribute('aria-pressed',String(pressed));
    quickLight.disabled=!parts.length;
    quickLight.setAttribute('aria-pressed',String(Boolean(currentRun().bays[selected].led??spec.led)));
    if(openIndices.length&&!allDoors)toolButtons.get('doors').setAttribute('aria-pressed','mixed');
    svg.style.display=elevation?'block':'none';dimensionSvg.style.display=measured&&!elevation?'block':'none';
    svg.replaceChildren();dimensionSvg.replaceChildren();
    if(parts.length){
      const settings={width:currentRun().width,height:spec.height,depth:spec.depth,dimensions:measured,unit,lang,selectedBay:selected,measurementParts:localParts[wall]};
      if(elevation){
        if(spec.returnWing||spec.endAngle)drawWardrobePlan(svg,spec,{wall,selected,unit,lang,guide:guideVisible(),dimensions:measured,wallLabels:[label('mainWall'),label('returnWall')]});
        else{
          const front=visibleParts();
          drawWardrobeElevation(svg,materialParts(active==='layout'?front.filter(part=>!/^bay-\d+-door-/.test(part.id)):front),core,settings);
          drawSelectionElevation(svg,selectionFace());
        }
        drawFittingLocations(spec.returnWing||spec.endAngle?parts:visibleParts(),Boolean(spec.returnWing||spec.endAngle));
        const box=svg.viewBox.baseVal,scale=flatZoom*(exploded ? .64 : 1);
        const w=box.width/scale,h=box.height/scale;
        svg.setAttribute('viewBox',[(box.width-w)/2,(box.height-h)/2,w,h].join(' '));
      }
      else if(measured)drawWardrobeDimensions(dimensionSvg,settings);
    }
    syncGuide();root.dataset.wardrobeProjection=elevation?'2d':'3d';
    syncEntryPhoto();
    if(session?.controller){
      const inert=elevation||root.dataset.wardrobeRenderer!=='realistic';
      if(session.host.inert!==inert)session.host.inert=inert;
    }
    for(const [key,control] of inspectControls){
      control.disabled=!parts.length||currentRun().bays[selected][key]===0;
      if(key==='drawers'&&(control.disabled||Number(inspection.drawers)>currentRun().bays[selected].drawers))inspection.drawers=false;
      control.setAttribute('aria-pressed',String(key==='doors'?openIndices.includes(selected):!!inspection.drawers));
      if(key==='drawers')root.dataset.wardrobeOpenDrawer=inspection.drawers===true?'all':String(inspection.drawers||'');
    }
    for(const [key,control] of views)control.setAttribute('aria-pressed',String(key===view));
    split.setAttribute('aria-pressed',String(exploded));
    if(!selectionOnly){
      const visible=visibleParts();
      if(canvas.hidden)drawingDirty=true;else drawFast(visible);
      if(session&&!elevation)syncMaterial(visible,settle);
    }
    realism.disabled=!parts.length&&!session;
  }
  function syncFinishFields(){
    smartPalette.sync();
    for(const syncFilter of syncFinishFilters)syncFilter();
    for(const chip of swatches){
      const pressed=String(selectedFinish(chip.dataset.wardrobeSurface)===chip.dataset.wardrobeSwatch);
      if(chip.getAttribute('aria-pressed')!==pressed)chip.setAttribute('aria-pressed',pressed);
    }
  }
  function syncConfigurationFields(dimensions){
    syncBackPanel();
    lowHeight.parentElement.hidden=!spec.atticRoof;
    if(spec.atticRoof){
      const factor=units[unit],low=spec.atticRoof.lowHeight;
      lowHeight.min=atticLowLimit(spec)/factor;lowHeight.max=(spec.height-50)/factor;
      const edgeLabels={ar:['ارتفاع الواجهة','ارتفاع الظهر'],en:['Front height','Back height'],tr:['Ön yükseklik','Arka yükseklik'],fr:['Hauteur avant','Hauteur arrière'],ru:['Высота спереди','Высота сзади']};
      const edge=['front','back'].indexOf(spec.atticRoof.lowSide);
      lowHeight.parentElement.querySelector('span').textContent=(edge<0?atticNames[1]:(edgeLabels[lang]||edgeLabels.en)[edge])+' · '+unit;
      if(host.ownerDocument.activeElement!==lowHeight||Number(lowHeight.value)*factor!==low&&Number.isFinite(low)){
        lowHeight.value=Number.isFinite(low)?Number((low/factor).toFixed(unit==='in'?4:6)):'';
      }
      lowHeight.setAttribute('aria-invalid',String(!Number.isFinite(low)||low/factor<Number(lowHeight.min)||low/factor>Number(lowHeight.max)));
    }
    stockField.value=spec.boardStock||'';
    finishPanel.classList.toggle('cad-wardrobe-raw-stock',spec.boardStock==='raw-mdf');
    syncType();syncOptions();
    for(const control of baseOptions)control.setAttribute('aria-pressed',String(control.dataset.wardrobeBase===(spec.baseStyle??'straight')));
    syncFinishFields();
    for(const dim of dimensions){
      const [min,max]=wardrobeLimits[dim],n=(dim==='width'?currentRun():spec)[dim];
      fields[dim].setAttribute('aria-invalid',String(!Number.isFinite(n)||n<min||n>max));
      const {slider,buttons,unitMark}=dimensionControls.get(dim);
      unitMark.textContent=unit;
      if(Number.isFinite(n))slider.value=String(Math.round(n));
      slider.setAttribute('aria-valuetext',displayFormat.format(slider.valueAsNumber/units[unit])+' '+unit);
      buttons[0].disabled=Number.isFinite(n)&&n<=min;buttons[1].disabled=Number.isFinite(n)&&n>=max;
    }
    for(const [key,control] of presetButtons){
      control.disabled=!!spec.endAngle&&key==='mixed'||dimensions.some(dim=>fields[dim].getAttribute('aria-invalid')==='true');
    }
    for(const [key,control] of heightButtons)control.setAttribute('aria-pressed',String(key===String(spec.height)||key==='custom'&&![2000,2200].includes(spec.height)));
  }
  function refresh(merge='',remember=true,{shelfOnly=false,finishOnly=false,moduleOnly=false}={}){
    const dimensions=['width','height','depth'];
    // Keep the order, history and cut list authoritative on every tap. Only the
    // selected samples and the live scene can change in this editing mode.
    const paint=finishOnly&&active==='finishes'&&parts.length&&session?.controller&&!shelfFrameTimer&&
      !fittingDetail&&!inspectFittings&&!elevation&&!measured&&root.dataset.wardrobeRenderer==='realistic';
    if(paint)syncFinishFields();
    else if(shelfOnly)syncManualCards();
    else syncConfigurationFields(dimensions);
    const name=namedModel();
    if(title.textContent!==name)title.textContent=name;
    if(nameInput.placeholder!==name)nameInput.placeholder=name;
    for(const [key,control] of presetButtons){
      const selected=String(preset===key);
      if(control.getAttribute('aria-pressed')!==selected)control.setAttribute('aria-pressed',selected);
    }
    try{
      validateConfiguredPartCount(spec);
      let validated;
      syncAutomaticFittings(shelfOnly?assembly=>{validated=assembly;}:undefined);
      if(validated){
        ({localParts,parts,hardware}=validated);
      }else{
        ({localParts,parts}=buildConfiguredWardrobeRuns(spec,lang));
        hardware=buildConfiguredHardware(spec,parts);
      }
      if(!paint)syncBackSheetSummary();
      const currentShelves=localParts[wall].filter(p=>p.id.startsWith('bay-'+(selected+1)+'-shelf-'));
      const shelfPolicy=currentRun().bays[selected].shelfConstruction??spec.shelfConstruction;
      layoutBraceNote.hidden=!shelfPolicy||(spec.back&&(spec.height<1500||currentShelves.some(p=>p.shelfRole==='fixed')));
      fittingMembers=sametPreviewMembers(parts,hardware,spec);
      hingeLinks=mountedHingeLinks(parts,hardware);referenceMounts=referenceHingeParts(parts,hardware);
      if(!shelfOnly||summary.hidden){
        dimensions.forEach((dim,i)=>{
          const text=label(dim)+' '+displayFormat.format((dim==='width'?currentRun():spec)[dim]/units[unit])+' '+unit;
          if(summaryDimensions[i].textContent!==text)summaryDimensions[i].textContent=text;
        });
      }
      const count=t('parts')+' '+format.format(parts.length);
      if(summaryParts.textContent!==count)summaryParts.textContent=count;
      summary.hidden=false;
      status.textContent='';
    }catch(error){
      if(!(error instanceof RangeError))throw error;
      splitTotal.textContent='';localParts={main:[],return:[]};parts=[];layoutBraceNote.hidden=true;hardware=emptyPlan();fittingMembers.clear();hingeLinks.clear();summary.hidden=true;status.textContent=label(['bayWidth','bayHeight','partLimit'].includes(error.code)?error.code:'size');
    }
    sawList.disabled=nesting.disabled=bundle.disabled=open.disabled=!parts.length||hardware.issues.length>0;
    factoryTourButton.disabled=!parts.length;
    const saveDesign=fileActions.querySelector('[data-wardrobe-file=save]');
    saveDesign.disabled=!parts.length;
    if((!shelfOnly&&!paint)||!parts.length)syncStepControls();
    roomButton.disabled=!parts.length;
    if(hardware.issues.length)status.textContent=label(issues[hardware.issues[0].code]||'issueGeneral');
    if(active==='hardware')showHardware();
    if(active==='review')showReview();
    if(remember)recordHistory(merge);
    if(paint&&parts.length){
      drawingDirty=true;
      syncMaterial(visibleParts(),135);
    }else if(shelfOnly&&parts.length&&root.dataset.wardrobeRenderer==='realistic'&&!elevation&&!measured){
      // Keep the exact design/history in sync while coalescing the PBR and
      // advisory cards, whose changing height can move the touch controls.
      syncGuide();
      queueShelfDraw();
    }else draw(moduleOnly?{settle:0}:undefined);
  }
  // Every entry path restores its own design before showing this hidden root.
  // Avoid building a throwaway default wardrobe, its guides and its cutting plan.
  adaptCamera();showRenderer(false);selectStage('dimensions');
  return {openType,openDesign,captureDraft,restoreDraft,back:navigateBack,resume:enterEditor,getDraft:()=>hasDraft?{name:designName()}:null,destroy(){alive=false;factoryDialog?.close();clearTimeout(shelfFrameTimer);shelfFrameTimer=0;setTour(false);walk.destroy();personLife.abort();moduleRail.dispose();lightCarousel.dispose();capacityReport.destroy();typePicker.destroy();cameraLayout.disconnect();motion.destroy();panelAnimation?.cancel?.();toolsMotion?.cancel?.();stopRealism();videoTools.dispose();photoTools.dispose();fileTools?.dispose?.();preview.destroy();root.remove();}};
}
