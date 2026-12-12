import {factoryStations,stagesForCard,routeForCard,stationJobs} from './bedroom-factory-route.mjs?v=596';
import {factoryProfileStore,exportFactoryProfile,importFactoryProfile} from './bedroom-factory-profile.mjs?v=591';
import {factorySupplyCards} from './bedroom-factory-supply.mjs?v=595';
import {recommendFactoryMachine} from './bedroom-factory-auto.mjs?v=595';
import {createWardrobeMotion} from './bedroom-motion.mjs?v=596';
import {assessFactoryPart,routerBeds} from './bedroom-factory-fit.mjs?v=595';
import {wardrobeShopPlan} from './bedroom-shop-plan.mjs?v=595';
import {openFactorySetup,lineReviewCount} from './bedroom-factory-setup.mjs?v=596';
import {factoryLineGlb,factoryPlaybackRoute,factoryBlankColor} from './bedroom-factory-playback.mjs?v=596';

import {readWardrobeFile} from './bedroom-design-file.mjs?v=599';

const words={
  unreadable:['Could not read this file. Check that it is on this device, then choose it again.','تعذّرت قراءة الملف. تأكّد أنه على الجهاز واختره مرة ثانية.','Dosya okunamadı. Bu cihazda kayıtlı olduğundan emin olup tekrar seçin.','Fichier illisible. Vérifiez sa présence sur cet appareil puis sélectionnez-le à nouveau.','Не удалось прочитать файл. Проверьте, что он на устройстве, и выберите его снова.'],
  lineSetup:['Set up line','إعداد خط الإنتاج','Hat kurulumu','Configurer la ligne','Настройка линии'],
  saveLine:['Save line','حفظ الخط','Hattı kaydet','Enregistrer','Сохранить'],
  fillMachines:['Suggest for empty slots','اقتراح للماكينات الناقصة','Boşlara öner','Compléter les postes','Предложить станки'],
  lineReview:['Stations to review','محطات تحتاج مراجعة','Kontrol edilecek istasyonlar','Postes à vérifier','Проверить участки'],
  nominal:['Confirm tooling and clamping before machining.','تحقّق من البنط والتثبيت قبل التشغيل.','Üretimden önce takım ve bağlamayı doğrulayın.','Vérifier outils et bridage avant usinage.','Проверьте оснастку и крепления перед работой.'],
  fits:['Within nominal size','ضمن المقاسات','Ölçüler uygun','Dimensions adaptées','В габаритах'],
  unused:['Unused','غير مطلوبة','Gerekmiyor','Inutilisé','Не требуется'],
  unassigned:['Unassigned','غير محددة','Atanmadı','Non affecté','Не назначен'],
  tooLarge:['Outside limits','تجاوز المقاس','Sınır dışında','Hors limites','Вне габаритов'],
  copyLine:['Copy to new workshop','نسخ لمعمل جديد','Yeni atölyeye kopyala','Copier vers un nouvel atelier','Скопировать в новый цех'],
  follow:['Follow blank','تتبّع اللوح','Levha takibi','Suivre le panneau','Путь заготовки'],
  pauseRoute:['Pause','إيقاف مؤقت','Duraklat','Pause','Пауза'],
  resumeRoute:['Resume','متابعة','Devam','Reprendre','Продолжить'],
  replayRoute:['Replay','إعادة العرض','Yeniden oynat','Revoir','Повторить'],
  demo:['Route preview','معاينة المسار','Rota önizlemesi','Aperçu du parcours','Обзор маршрута'],
  review:['Check setup','راجع التجهيز','Ayarı kontrol et','Vérifier le réglage','Проверить настройку'],
  workers:['Workers','العمّال','Çalışanlar','Personnel','Работники'],
  fullscreen:['Full screen','ملء الشاشة','Tam ekran','Plein écran','На весь экран'],
  restore:['Exit full screen','الخروج من ملء الشاشة','Tam ekrandan çık','Quitter le plein écran','Выйти из полноэкранного режима'],
  previewAssembly:['Preview this wardrobe','معاينة الخزانة الحالية','Bu dolabı önizle','Voir cette armoire','Посмотреть этот шкаф'],
  previewPart:['View part in 3D','عرض القطعة 3D','Parçayı 3B gör','Voir la pièce en 3D','Деталь в 3D'],
  loadingPart:['Preparing part…','جارٍ تجهيز القطعة…','Parça hazırlanıyor…','Préparation de la pièce…','Подготавливаем деталь…'],
  sourceFile:['Workshop file','ملف المعمل','Üretim dosyası','Fichier d’atelier','Файл для цеха'],
  loadingAssembly:['Preparing your wardrobe…','جارٍ تجهيز موديلك…','Dolabınız hazırlanıyor…','Préparation de votre armoire…','Подготавливаем ваш шкаф…'],
  failedAssembly:['The preview could not be loaded. Close it and try again.','تعذّر تحميل المعاينة. أغلقها وحاول مجددًا.','Önizleme yüklenemedi. Kapatıp yeniden deneyin.','Aperçu indisponible. Fermez-le et réessayez.','Не удалось открыть просмотр. Закройте его и попробуйте снова.'],
  pauseCrew:['Pause workers','إيقاف حركة العمّال','Çalışanları duraklat','Suspendre les gestes','Приостановить работников'],
  playCrew:['Resume workers','استئناف حركة العمّال','Çalışanları devam ettir','Reprendre les gestes','Возобновить движение'],
  hideWorkers:['Hide workers','إخفاء العمّال','Çalışanları gizle','Masquer le personnel','Скрыть работников'],
  showWorkers:['Show workers','إظهار العمّال','Çalışanları göster','Afficher le personnel','Показать работников'],
  otherMachine:['Other machine','ماكينة أخرى','Başka bir makine','Autre machine','Другой станок'],
  nativeList:['Equipment list','قائمة المعدّات','Ekipman listesi','Liste des équipements','Список оборудования'],
  previous:['Previous','السابق','Önceki','Précédent','Назад'],
  next:['Next','التالي','Sonraki','Suivant','Далее'],
  step:['Station','المحطة','İstasyon','Poste','Участок'],
  finish:['Finish tour','إنهاء الجولة','Turu bitir','Terminer la visite','Завершить обзор'],
  automatic:['Suggested machine','ماكينة مقترحة','Önerilen makine','Machine suggérée','Рекомендуемый станок'],
  noMatch:['No listed machine matches these dimensions. Choose equipment with the required capacity.','لا تناسب الماكينات المدرجة هذه المقاسات. اختر معدات تستوعب القطعة.','Listedeki makineler bu ölçülere uygun değil. Gerekli kapasitede ekipman seçin.','Aucune machine proposée ne convient à ces dimensions. Choisissez un équipement de capacité adaptée.','Указанные станки не подходят по габаритам. Выберите оборудование нужной мощности и размера.'],
  autoMode:['Suggest per part','اقتراح حسب القطعة','Parçaya göre öner','Suggérer par pièce','Подобрать по детали'],
  proposed:['Suggested','مقترح','Öneri','Suggestion','Предложено'],
  localCard:['In-house','داخلي','İç','Interne','Цех'],
  outsideCard:['External','خارجي','Dış','Externe','Заказ'],
  chooseMachine:['Choose equipment','اختيار المعدّات','Ekipman seç','Choisir l’équipement','Выбрать оборудование'],
  title:['Production line','خطّ الإنتاج','Üretim hattı','Ligne de production','Производственная линия'],
  close:['Close','إغلاق','Kapat','Fermer','Закрыть'],
  overview:['Whole workshop','عرض المعمل كاملًا','Atölye görünümü','Vue de l’atelier','Общий вид'],
  scene:['Interactive workshop, illustrative machine layouts','مشهد تفاعلي للمعمل يوضّح أنواع المحطات','Makine sınıflarını gösteren etkileşimli atölye','Atelier interactif illustrant les postes','Интерактивная иллюстрация цеха'],
  flat:['Workshop preview image','صورة المعمل','Atölye önizleme resmi','Aperçu de l’atelier','Изображение цеха'],
  route:['Production stations','محطات التصنيع','Üretim istasyonları','Postes de fabrication','Участки производства'],
  settings:['Workshop settings','إعدادات المعمل','Atölye ayarları','Réglages atelier','Настройки цеха'],
  workshop:['Workshop','المعمل','Atölye','Atelier','Цех'],
  name:['Workshop name','اسم المعمل','Atölye adı','Nom de l’atelier','Название цеха'],
  create:['New workshop','معمل جديد','Yeni atölye','Nouvel atelier','Новый цех'],
  newName:['Name the new workshop','اسم المعمل الجديد','Yeni atölyenin adı','Nom du nouvel atelier','Название нового цеха'],
  save:['Save','حفظ','Kaydet','Enregistrer','Сохранить'],
  saved:['Saved','تم الحفظ','Kaydedildi','Enregistré','Сохранено'],
  error:['Check the name, file and station order.','تحقّق من الاسم والملف وترتيب المحطات.','Adı, dosyayı ve istasyon sırasını kontrol edin.','Vérifiez le nom, le fichier et l’ordre des postes.','Проверьте название, файл и порядок этапов.'],
  machine:['Machine or workbench','الماكينة أو طاولة العمل','Makine veya tezgâh','Machine ou établi','Станок или верстак'],
  preset:['Machine examples','أمثلة من السوق التركي','Makine örnekleri','Exemples de machines','Примеры станков'],
  custom:['My equipment','معدات معملي','Kendi ekipmanım','Mon équipement','Моё оборудование'],
  mode:['Work location','مكان التنفيذ','İşlem yeri','Lieu de réalisation','Место выполнения'],
  internal:['In-house','داخل المعمل','Atölyede','En interne','В цехе'],
  external:['External workshop','معمل خارجي','Dış atölye','Sous-traitance','На стороне'],
  earlier:['Move earlier','تقديم المحطة','Öne taşı','Avancer','Раньше'],
  later:['Move later','تأخير المحطة','Geri taşı','Reculer','Позже'],
  order:['Station order','ترتيب المحطات','İstasyon sırası','Ordre des postes','Порядок участков'],
  source:['Manufacturer catalogue','كتالوج الشركة','Üretici kataloğu','Catalogue du fabricant','Каталог производителя'],
  import:['Import profile','استيراد ملف معمل','Atölye dosyası al','Importer un profil','Импорт профиля'],
  export:['Export profile','تصدير ملف المعمل','Atölye dosyası ver','Exporter le profil','Экспорт профиля'],
  supplies:['Fittings and purchased components','العُدّة والقطع الجاهزة','Donanım ve satın alınan parçalar','Quincaillerie et composants achetés','Фурнитура и покупные детали'],
  jobs:['Parts at this station','القطع في هذه المحطة','Bu istasyondaki parçalar','Pièces à ce poste','Детали на участке'],
  empty:['This design has no operations at this station.','تصميم الخزانة الحالي لا يحتاج إلى عملية في هذه المحطة.','Bu tasarımda bu istasyona iş yok.','Aucune opération à ce poste pour ce meuble.','Для этого шкафа на участке нет операций.'],
  count:['Quantity','العدد','Adet','Quantité','Количество'],
  mm:['mm','مم','mm','mm','мм'],
  depth:['depth','عمق','derinlik','profondeur','глубина'],
  edge:['Edges','الحواف','Kenar','Chants','Кромки'],
  cut:['Profile cut','قصّ الكونتور','Kontur kesimi','Usinage du contour','Раскрой контура'],
  groove:['Back groove','مجرى الظهر','Arkalık kanalı','Rainure du dos','Паз задней стенки'],
  endLands:['Solid start and end lands','الخشب المتبقي عند البداية والنهاية','Başlangıç ve bitiş payları','Marges pleines aux extrémités','Отступы в начале и конце'],
  rebate:['Back rebate','فرزة الظهر','Arkalık lambası','Feuillure du dos','Четверть под заднюю стенку'],
  front:['Face A','الوجه A','A yüzü','Face A','Сторона A'],
  back:['Face B','الوجه B','B yüzü','Face B','Сторона B'],
  side:['Panel edge','حافة اللوح','Levha kenarı','Chant','Торец'],
  more:['More parts','عرض المزيد من القطع','Diğer parçalar','Plus de pièces','Ещё детали'],
  first:['Workshop 1','المعمل ١','Atölye 1','Atelier 1','Цех 1'],
  mobile:['Station list','اختيار المحطة','İstasyon seçimi','Choisir un poste','Выбрать участок'],
  preview:['Workshop illustration','تصوّر للمعمل','Atölye görselleştirmesi','Illustration de l’atelier','Визуализация цеха'],
  lead:['Choose a station to inspect its parts and equipment.','اختر محطة لعرض قطع الخزانة ومعداتها.','Dolap parçaları ve ekipmanı için bir istasyon seçin.','Choisissez un poste pour voir les pièces et l’équipement.','Выберите участок, чтобы посмотреть детали и оборудование.']
};
const fitReason={
  machine:['Compare this part with the specifications of your machine.','قارن مقاسات هذه القطعة بمواصفات ماكينة معملك.','Bu parçayı kendi makinenizin teknik ölçüleriyle karşılaştırın.','Comparez la pièce aux capacités de votre machine.','Сверьте габариты детали с паспортом своего станка.'],
  dimensions:['Check the missing dimensions on the part drawing.','راجع القياس الناقص في رسم القطعة.','Eksik ölçüyü parça çiziminden doğrulayın.','Vérifiez la dimension manquante sur le plan.','Уточните недостающие размеры по чертежу.'],
  'work-area':['The panel exceeds the working area. Choose a larger table.','أبعاد اللوح أكبر من مساحة التشغيل. اختر ماكينة بطاولة أكبر.','Panel çalışma alanını aşıyor. Daha büyük tablalı bir makine seçin.','Le panneau dépasse la zone de travail. Choisissez une table plus grande.','Панель выходит за рабочую зону. Выберите стол большего размера.'],
  'panel-thickness':['This thickness is outside the rated range. Choose equipment for this board.','سماكة اللوح خارج النطاق المعتمد. اختر ماكينة تدعم هذه السماكة.','Kalınlık makinenin aralığı dışında. Bu levhaya uygun ekipman seçin.','Cette épaisseur sort de la plage admise. Choisissez une machine adaptée.','Толщина вне паспортного диапазона. Подберите станок для этой плиты.'],
  'table-variant':['Confirm the long-table option is fitted.','تأكّد أن الماكينة مجهّزة بخيار الطاولة الطويلة.','Uzun tabla seçeneğinin takılı olduğunu doğrulayın.','Vérifiez que la table longue est installée.','Уточните, установлен ли удлинённый стол.'],
  'pre-milling':['Check the allowed thickness with the pre-milling unit fitted.','راجع السماكة المسموحة عند تركيب وحدة التفريز المسبق.','Ön freze ünitesiyle izin verilen kalınlığı doğrulayın.','Vérifiez l’épaisseur admise avec le groupe de pré-fraisage.','Проверьте допустимую толщину с узлом предварительного фрезерования.'],
  'feed-length':['The feed length is too short. Choose equipment rated for short pieces.','طول التغذية أقصر من حد الماكينة. اختر معدات مخصّصة للقطع القصيرة.','Besleme boyu kısa. Kısa parçalar için uygun ekipman seçin.','La longueur d’avance est trop courte. Choisissez un équipement pour pièces courtes.','Длина подачи мала. Выберите станок для коротких деталей.'],
  'feed-width':['The supported width is too narrow. Choose equipment for narrow pieces.','عرض القطعة عند التغذية أقل من حد الماكينة. اختر معدات للقطع الضيقة.','Besleme eni dar. Dar parçalara uygun ekipman seçin.','La largeur à l’avance est insuffisante. Choisissez un équipement pour pièces étroites.','Ширина при подаче мала. Выберите оборудование для узких деталей.'],
  'feed-orientation':['Confirm which edge enters first and check the clamping position.','حدّد الحافة التي تدخل أولًا وراجع موضع التثبيت.','Önce giren kenarı ve bağlama konumunu doğrulayın.','Confirmez le chant d’entrée et la position de serrage.','Уточните направление подачи и положение зажима.']
};
const stationHelp={
  stock:['Match the sheet finish, thickness and fittings to the picking list.','طابق ديكور الألواح وسماكتها والعُدّة مع قائمة الاستلام.','Levha dekorunu, kalınlığı ve donanımı teslim listesiyle eşleştirin.','Vérifiez le décor, l’épaisseur des panneaux et la quincaillerie à réception.','Сверьте декор, толщину плит и фурнитуру со списком.'],
  saw:['Check finished panel sizes and grain before preparing your cutting layout.','راجع مقاس القطعة بعد التشطيب واتجاه العروق قبل إعداد مخطط القص.','Kesim planını hazırlamadan önce bitmiş ölçüleri ve damar yönünü denetleyin.','Vérifiez les dimensions finies et le fil du bois avant le plan de débit.','Перед раскроем сверьте чистовые размеры и направление текстуры.'],
  edge:['Check the marked edges for each part before feeding the bander.','راجع حواف كل قطعة المطلوب تلبيسها قبل إدخالها في الماكينة.','Parçayı beslemeden önce bantlanacak kenarları denetleyin.','Repérez les chants à plaquer avant de présenter la pièce.','Проверьте, какие кромки каждой детали нужно облицевать.'],
  router:['Check the outlined profiles and back-panel seats against their setup drawings.','طابق شكل الكونتور وفرزة الظهر أو مجراه مع رسم وجه التشغيل.','Konturu ve arkalık işlemini bağlama çizimiyle karşılaştırın.','Vérifiez le profil et le logement du dos sur le dessin d’usinage.','Сверьте контур и выборку под заднюю стенку с чертежом установки.'],
  drill:['Group bores by entry face, bit diameter and depth.','تظهر الثقوب حسب وجه الدخول وقطر البنطة وعمق التثقيب.','Delikleri giriş yüzü, uç çapı ve derinliğe göre inceleyin.','Consultez les perçages par face, diamètre et profondeur.','Сверьте сверления по стороне входа, диаметру и глубине.'],
  assembly:['Match the labelled parts and fitting quantities to the assembly pack.','طابق أكواد القطع وكميات العُدّة مع ملف التجميع.','Parça etiketlerini ve donanım adetlerini montaj dosyasıyla eşleştirin.','Rapprochez les repères des pièces et la quincaillerie du dossier de montage.','Сверьте маркировку и количество фурнитуры с комплектом сборки.'],
  quality:['Inspect size, joint fit and moving clearances against the design.','راجع المقاسات وتطابق الوصلات وخلوص الأجزاء المتحركة مع التصميم.','Ölçüleri, birleşimleri ve hareket boşluklarını tasarımla karşılaştırın.','Contrôlez les dimensions, les assemblages et le jeu des pièces mobiles.','Проверьте размеры, стыки и зазоры подвижных частей по проекту.'],
  pack:['Check each part ID and fitting count when preparing the order.','راجع كود كل قطعة وعدد العُدّة عند تجهيز الطلب للتسليم.','Siparişi hazırlarken her parça kodunu ve donanım adedini kontrol edin.','Vérifiez les repères et les quantités de quincaillerie avant expédition.','Перед отправкой сверьте коды деталей и количество фурнитуры.']
};
// Tiny orthographic pictograms: sheet stack, beam saw, bander, router and boring head.
const marks={
  truck:'M2 17V6h12v11H8m-4 0H2m12-8h4l4 5v3h-2m-4 0h-2m3-7v4h5M8 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  up:'M5 14l7-7 7 7',down:'M5 10l7 7 7-7',
  play:'M8 5l11 7-11 7z',pause:'M8 5v14 M16 5v14',
  fullscreen:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  restore:'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4',
  left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
  workers:'M8 8c0-2.8 1.5-4.8 4-4.8s4 2 4 4.8M7 8h10 M9.2 9a2.8 2.8 0 0 0 5.6 0 M4 21v-2a6 6 0 0 1 5-5l3 3 3-3a6 6 0 0 1 5 5v2z M8 17v4m8-4v4',
  stock:'M2 9l10-5 10 5-10 5z M2 13l10 5 10-5 M2 17l10 5 10-5',
  saw:'M2 15h20v4H2z M4 19v3m16-3v3 M4 15V6h16v7 M7 11h11 M12 11v3m-2-1 2 1 2-1',
  edge:'M2 13h20v6H2z M5 19v3m14-3v3 M5 13V8h11l3 5 M6 16h1m3 0h1m3 0h1m3 0h1',
  router:'M2 16h20v4H2z M4 16V5h16v11 M7 8h10 M12 8v3m-2 0h4v2h-4z m2 2v-2',
  drill:'M3 20h18 M5 19V4h13v4H8v11 M13 8v3m3-3v3m-4 0v3m3-3v3 M9 16h12',
  assembly:'M2 13h20 M4 14v7m16-7v7 M6 12V7l5-3 6 3v5 M6 7l5 3 6-3m-6 3v3',
  quality:'M5 5h14v16H5z M9 5V3h6v2 M8 13l3 3 5-6',
  pack:'M3 8l9-5 9 5v10l-9 4-9-4z M3 8l9 5 9-5m-9 5v9 M8 5.5l9 5',
  close:'M6 6l12 12M18 6L6 18',overview:'M3 11l9-8 9 8 M5 10v11h14V10 M10 21v-7h4v7',
  settings:'M3 7h7m4 0h7M3 17h12m4 0h2 M10 4v6m5 4v6'
};
const icon=(d,key)=>{
  const ns='http://www.w3.org/2000/svg',s=d.createElementNS(ns,'svg'),p=d.createElementNS(ns,'path');
  s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.setAttribute('fill','none');
  s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.6');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');
  p.setAttribute('d',marks[key]);s.append(p);return s;
};
const asset=name=>new URL('../../assets/cad-factory/wardrobe-line.'+name+'?v=596',import.meta.url).href;
function css(doc){
  if(doc.querySelector('link[data-factory-style]'))return;
  const link=doc.createElement('link');link.rel='stylesheet';link.dataset.factoryStyle='';link.href=new URL('./bedroom-factory.css?v=595',import.meta.url).href;doc.head.append(link);
}
function detailText(card,station,t){
  if(station==='edge')return t('edge')+' × '+card.bands.length;
  if(station==='router'){
    const groove=card.part.rearGroove,rebate=card.part.rearRebate;
    const result=[];
    if(card.part.type!=='panel'||(card.part.profile&&card.part.profile!=='panel'))result.push(t('cut'));
    for(const [profile,label] of [[groove,'groove'],[rebate,'rebate']])if(profile){
      const size=[profile.grooveWidthMm??profile.recessMm,profile.grooveDepthMm??profile.overlapMm].filter(Number.isFinite);
      result.push(t(label)+(size.length?' · '+size.join(' × ')+' '+t('mm'):''));
      if(profile.startInsetMm||profile.endInsetMm)result.push(t('endLands')+' '+(profile.startInsetMm??0)+' / '+(profile.endInsetMm??0)+' '+t('mm'));
    }
    return result.join(' · ');
  }
  if(station==='drill'){
    const groups=new Map();
    for(const op of card.operations){
      const key=t(op.setup==='edge'?'side':op.setup)+' Ø'+op.diameter+' '+t('mm')+' · '+t('depth')+' '+op.depth+' '+t('mm');
      groups.set(key,(groups.get(key)??0)+1);
    }
    return [...groups].map(([s,n])=>s+' × '+n).join(' / ');
  }
  return '';
}


// The poster is immediately usable while the optional, self-hosted 3D renderer loads.
export function openWardrobeFactory({document:d,lang='en',core,parts,spec,plan}){
  const active=d.querySelector('dialog[data-wardrobe-factory][open]');if(active)return active;
  const locale=String(lang).slice(0,2),ix=Math.max(0,['en','ar','tr','fr','ru'].indexOf(locale)),t=k=>words[k][ix];
  const fitWords={
    outside:['Outside published stock dimensions','تتجاوز حدود أبعاد الماكينة المنشورة','Yayımlanan ölçü sınırlarını aşıyor','Hors dimensions publiées','Вне паспортных габаритов'],
    unverified:['Verify the machine capacity for these parts in the workshop.','تحقّق من سعة الماكينة لهذه القطع في المعمل.','Bu parçalar için makine kapasitesini atölyede kontrol edin.','Vérifiez la capacité de la machine pour ces pièces.','Проверьте возможности станка для этих деталей в цехе.']
  };
  const docwin=d.defaultView,prior=d.activeElement,store=factoryProfileStore(d);
  const cards=factorySupplyCards(wardrobeShopPlan(core,parts,spec,plan?.joints??[]),parts,spec,plan);
  const byStation=new Map(Object.keys(factoryStations).map(id=>[id,[]]));
  for(const card of cards)for(const id of stagesForCard(card))byStation.get(id).push(card);
  const motion=createWardrobeMotion(d);
  let profile=store.getActive(),station=profile.stations[0].id,whole=true,jobLimit=16;
  const el=(tag,textValue,cls)=>{const n=d.createElement(tag);if(textValue!==undefined)n.textContent=textValue;if(cls)n.className=cls;return n;};
  const button=(label,fn,key)=>{
    const b=el('button');b.type='button';if(key)b.append(icon(d,key));b.append(el('span',label));b.addEventListener('click',fn);return b;
  };
  const field=(name,control)=>{const l=el('label');l.append(el('span',name),control);return l;};
  const option=(value,label)=>{const o=el('option',label);o.value=value;return o;};
  const stationLabel=id=>factoryStations[id].labels[ix];
  const profileName=p=>p.id==='factory-default'&&p.name==='Factory 1'?t('first'):p.name;
  css(d);
  const dialog=el('dialog',undefined,'wf-factory');motion.bind(dialog);dialog.dataset.wardrobeFactory='';dialog.lang=locale;dialog.dir=ix===1?'rtl':'ltr';
  dialog.setAttribute('aria-labelledby','wf-factory-heading');
  const bar=el('header',undefined,'wf-factory-bar'),heading=el('h2',t('title'));heading.id='wf-factory-heading';
  const exit=button(t('close'),()=>dialog.close(),'close');exit.dataset.factoryClose='';
  const manage=button(t('settings'),()=>{settings.open=!settings.open;if(settings.open){settings.scrollIntoView({block:'nearest'});profiles.focus({preventScroll:true});}},'settings');
  bar.append(heading,manage,exit);
  const body=el('div',undefined,'wf-factory-body'),main=el('section',undefined,'wf-factory-main'),imageBox=el('div',undefined,'wf-factory-stage');
  const poster=el('img');poster.src=asset('jpg');poster.alt=t('flat');poster.decoding='async';imageBox.append(poster);
  let manualView=false;
  const reset=button(t('overview'),()=>{endRoute();manualView=false;whole=true;updateCamera();},'overview');reset.className='wf-factory-overview';imageBox.append(reset);
  const expand=button(t('fullscreen'),()=>setExpanded(!expanded),'fullscreen');
  expand.dataset.factoryFullscreen='';expand.title=t('fullscreen');expand.setAttribute('aria-expanded','false');
  const sceneBar=el('div',undefined,'wf-factory-scene-actions'),sceneGuide=el('div',undefined,'wf-factory-scene-guide');
  const sceneBack=button(t('previous'),()=>advance(-1),ix===1?'right':'left');
  const sceneNext=button(t('next'),()=>advance(1),ix===1?'left':'right'),sceneStep=el('output');
  sceneGuide.hidden=true;sceneGuide.append(sceneBack,sceneStep,sceneNext);sceneBar.append(expand,sceneGuide);imageBox.append(sceneBar);
  let expanded=false,nativeStage=false,bodyOffset=0,sideOffset=0;
  function releaseStage(){
    if(d.fullscreenElement===imageBox)d.exitFullscreen().catch(()=>{});
  }
  function setExpanded(open){
    if(open===expanded)return;
    expanded=open;
    if(open){bodyOffset=body.scrollTop;sideOffset=side.scrollTop;}
    dialog.toggleAttribute('data-factory-expanded',open);
    const key=open?'restore':'fullscreen';
    expand.querySelector('path').setAttribute('d',marks[key]);
    expand.querySelector('span').textContent=expand.title=t(key);
    expand.setAttribute('aria-expanded',String(open));
    sceneGuide.hidden=!open;
    // Keep the same model-viewer mounted. iPhone and embedded browsers can
    // use the full dialog viewport even when native fullscreen is unavailable.
    if(open){
      body.scrollTop=0;
      motion.play(sceneGuide,{opacity:[.45,1],transform:['translateY(-6px)','translateY(0px)']},{duration:230});
      if(d.fullscreenEnabled&&!d.fullscreenElement&&imageBox.requestFullscreen){
        imageBox.requestFullscreen().then(()=>{if(!expanded||!dialog.open)releaseStage();}).catch(()=>{});
      }
    }else{
      releaseStage();body.scrollTop=bodyOffset;side.scrollTop=sideOffset;
    }
    expand.focus({preventScroll:true});
  }
  dialog.addEventListener('cancel',event=>{
    if(event.target===dialog&&expanded){event.preventDefault();setExpanded(false);}
  });
  dialog.addEventListener('keydown',event=>{
    if(expanded&&event.key==='Escape'){event.preventDefault();event.stopPropagation();setExpanded(false);}
  });
  let workerMaterials=[],workersVisible=true;
  const workers=button(t('workers'),()=>{
    workersVisible=!workersVisible;
    for(const {material,color,mode,cutoff} of workerMaterials){
      // Alpha masking discards the fragments and avoids transparent sorting with the machinery.
      material.setAlphaMode(workersVisible?mode:'MASK');
      if(workersVisible&&mode==='MASK'&&Number.isFinite(cutoff))material.setAlphaCutoff(cutoff);
      material.pbrMetallicRoughness.setBaseColorFactor(workersVisible?color:[...color.slice(0,3),0]);
    }
    workers.setAttribute('aria-pressed',String(workersVisible));workers.title=t(workersVisible?'hideWorkers':'showWorkers');syncCrew();
  },'workers');
  workers.className='wf-factory-workers';workers.dataset.factoryWorkers='';workers.hidden=true;
  workers.setAttribute('aria-pressed','true');workers.title=t('hideWorkers');
  const teamControls=el('div',undefined,'wf-factory-team');
  let stageVisible=false,clip='',manualPause=false;
  const togglePlay=button(t('pauseCrew'),()=>{manualPause=!manualPause;syncCrew();},'pause');
  togglePlay.dataset.factoryCrewPlayback='';togglePlay.hidden=true;teamControls.append(workers,togglePlay);imageBox.append(teamControls);
  function syncCrew(){
    syncRoute();
    if(!viewer||!clip){togglePlay.hidden=true;return;}
    const motionAllowed=!docwin.matchMedia('(prefers-reduced-motion: reduce)').matches&&d.documentElement.dataset.wfMotion!=='reduced';
    togglePlay.hidden=!workersVisible||!motionAllowed;
    const label=t(manualPause?'playCrew':'pauseCrew');
    togglePlay.title=label;togglePlay.querySelector('span').textContent=label;
    togglePlay.querySelector('path').setAttribute('d',marks[manualPause?'play':'pause']);
    const animate=motionAllowed&&alive&&dialog.open&&!activeAssembly?.open&&!d.hidden&&stageVisible&&workersVisible&&!manualPause;
    viewer.timeScale=animate?1:0;
    if(animate&&viewer.paused)viewer.play();
    else if(!animate&&!viewer.paused)viewer.pause();
  }
  function bindWorkers(model){
    workerMaterials=(model?.materials??[]).filter(material=>material.name?.startsWith('worker-')).map(material=>({
      material,color:Array.from(material.pbrMetallicRoughness.baseColorFactor),mode:material.getAlphaMode(),cutoff:material.getAlphaCutoff()
    }));
    workersVisible=true;workers.setAttribute('aria-pressed','true');workers.title=t('hideWorkers');workers.hidden=!workerMaterials.length;
    clip=workerMaterials.length&&viewer.availableAnimations?.includes('work-cycle')?'work-cycle':'';
    if(clip)viewer.animationName=clip;syncCrew();
  }
  const nav=el('nav',undefined,'wf-factory-stations');nav.setAttribute('aria-label',t('route'));
  const selector=el('div',undefined,'wf-factory-selector'),lineHeading=el('div',undefined,'wf-factory-line-heading');
  const lineSetup=button(t('lineSetup'),()=>{
    if(activeAssembly?.open)return;
    endRoute();
    try{
      activeAssembly=openFactorySetup({dialog,store,profile,profileName,byStation,stationLabel,t,button,el,icon:key=>icon(d,key),option,motion,
        onSave:saved=>{profile=saved;refresh();tell('saved');},trigger:lineSetup});
      const sheet=activeAssembly;
      sheet.addEventListener('close',()=>{if(activeAssembly===sheet)activeAssembly=null;syncCrew();},{once:true});
      syncCrew();
    }catch{settings.open=true;tell('error');}
  },'settings');
  lineSetup.dataset.factorySetup='';lineSetup.setAttribute('aria-haspopup','dialog');
  const pendingLine=el('small');lineHeading.append(lineSetup,pendingLine);selector.append(lineHeading,nav);
  main.append(imageBox,selector);
  const side=el('div',undefined,'wf-factory-side'),summary=el('section',undefined,'wf-factory-summary');
  const h=el('h3'),hint=el('p',t('lead'),'wf-factory-hint'),meta=el('p'),source=el('a',t('source'));
  const progress=el('output'),guide=el('nav',undefined,'wf-factory-guide');
  guide.setAttribute('aria-label',t('route'));progress.dataset.factoryProgress='';progress.setAttribute('aria-live','polite');
  const previous=button(t('previous'),()=>advance(-1)),next=button(t('next'),()=>advance(1));
  previous.dataset.factoryPrevious='';next.dataset.factoryNext='';
  guide.append(previous,progress,next);
  source.target='_blank';source.rel='noopener noreferrer';summary.append(h,meta,hint,guide,source);
  const settings=el('details',undefined,'wf-factory-settings'),ss=el('summary',t('settings'));
  const form=el('div',undefined,'wf-factory-form'),profiles=el('select'),name=el('input'),newName=el('input'),machine=el('input'),models=el('select'),mode=el('select');
  profiles.dataset.factoryProfiles='';name.maxLength=80;newName.maxLength=80;machine.maxLength=120;machine.dataset.factoryMachine='';
  const nameBox=field(t('name'),name),modelsBox=field(t('preset'),models);
  const machineField=field(t('machine'),machine),equipment=el('div',undefined,'wf-factory-equipment');
  const cardsGroup=el('div',undefined,'wf-factory-machine-cards'),native=el('details',undefined,'wf-factory-native');
  cardsGroup.setAttribute('role','group');cardsGroup.setAttribute('aria-label',t('chooseMachine'));
  native.append(el('summary',t('nativeList')),modelsBox);equipment.append(el('strong',t('chooseMachine')),cardsGroup,native);
  function selectMachine(value){
    models.value=value;
    if(value==='__custom'){
      if(factoryStations[station].models?.includes(machine.value))machine.value='';
      machineField.hidden=false;machine.focus();return;
    }
    machine.value=value;persist();
  }
  function equipmentCards(options,saved){
    equipment.hidden=!options.length;
    machineField.hidden=options.length>0&&(!saved||options.includes(saved));
    const value=options.includes(saved)?saved:(saved?'__custom':'');
    if(cardsGroup.dataset.station!==station){
      cardsGroup.dataset.station=station;
      cardsGroup.replaceChildren(...(options.length?['',...options,'__custom']:[]).map(item=>{
        const auto=item==='',custom=item==='__custom';
        const b=button(auto?t('autoMode'):custom?t('otherMachine'):item,()=>selectMachine(item),custom?'settings':station);
        b.dataset.factoryMachineOption=item||'auto';
        if(routerBeds[item]){
          const name=b.querySelector('span');
          name.dir='ltr';
          name.append(el('bdi',routerBeds[item].join(' × ')+' '+t('mm'),'wf-factory-bed'));
        }
        return b;
      }));
      native.open=false;
    }
    for(const b of cardsGroup.children){
      if(b.dataset.factoryMachineOption==='auto')b.querySelector('span').textContent=t(selected().mode==='external'?'unassigned':'autoMode');
      b.setAttribute('aria-pressed',String(b.dataset.factoryMachineOption===(value||'auto')));
    }
  }
  const save=button(t('save'),()=>persist()),newBtn=button(t('create'),()=>act(()=>{profile=store.create(newName.value);newName.value='';refresh();}));
  const tools=el('div',undefined,'wf-factory-tools'),moveUp=button(t('earlier'),()=>move(-1)),moveDown=button(t('later'),()=>move(1));
  const modeBox=field(t('mode'),mode);mode.append(option('in-house',t('internal')),option('external',t('external')));
  const order=el('fieldset'),legend=el('legend',t('order'));order.append(legend,moveUp,moveDown);
  const file=el('input');file.type='file';file.accept='.json,application/json';file.hidden=true;
  let fileGeneration=0;
  const transfer=el('div',undefined,'wf-factory-tools');
  transfer.append(button(t('export'),()=>{
    const content=exportFactoryProfile(store.getActive());
    const url=docwin.URL.createObjectURL(new Blob([content],{type:'application/json'})),a=el('a');
    a.href=url;a.download='Mark-Robot-'+profile.id+'.json';d.body.append(a);a.click();a.remove();docwin.setTimeout(()=>docwin.URL.revokeObjectURL(url),3000);
  }),button(t('import'),()=>{fileGeneration++;file.value='';file.click();}),file);
  file.addEventListener('change',async()=>{
    const selected=file.files[0];if(!selected)return;
    const generation=++fileGeneration,priorProfile=profile;
    const current=()=>generation===fileGeneration&&alive&&dialog.isConnected&&profile===priorProfile;
    try{
      if(selected.size>65536)throw Error();
      let text;
      try{text=await readWardrobeFile(selected,current);}
      catch{if(current())tell('unreadable');return;}
      if(!current()||text===undefined)return;
      profile=store.save(importFactoryProfile(text));refresh();tell('saved');
    }catch{if(current())tell('error');}finally{if(generation===fileGeneration)file.value='';}
  });
  const createBox=el('div',undefined,'wf-factory-create');createBox.append(field(t('newName'),newName),newBtn);
  tools.append(save);
  const note=el('output');note.setAttribute('role','status');note.dataset.factoryStatus='';
  form.append(field(t('workshop'),profiles),nameBox,equipment,machineField,modeBox,order,tools,createBox,transfer,note);
  settings.append(ss,form);
  const jobs=el('section',undefined,'wf-factory-jobs'),jobHeader=el('h4'),jobList=el('ul'),fitNote=el('p',undefined,'wf-factory-warning');
  let activeAssembly=null;
  const assemblyPreview=button(t('previewAssembly'),showAssembly,'assembly');
  assemblyPreview.dataset.factoryAssembly='';assemblyPreview.setAttribute('aria-haspopup','dialog');
  const inspectMachine=button(t('chooseMachine'),()=>{settings.open=true;const target=equipment.hidden?machine:cardsGroup.querySelector('[aria-pressed=true]');target?.focus();});
  const supplies=el('details',undefined,'wf-factory-supplies'),supplyCount=el('summary'),supplyList=el('ul');
  supplies.append(supplyCount,supplyList);jobs.append(jobHeader,assemblyPreview,fitNote,inspectMachine,supplies,jobList);
  const more=button(t('more'),()=>{jobLimit+=24;renderJobs();});jobs.append(more);
  side.append(summary,settings,jobs);body.append(main,side);dialog.append(bar,body);
  (prior?.closest('.wf-cad')??d.querySelector('.wf-cad')??d.body).append(dialog);
  let viewer,alive=true,modelLoaded=false;
  const stations=()=>profile.stations;
  const selected=()=>stations().find(s=>s.id===station);
  const boards=cards.filter(c=>c.cut&&c.part.pose&&!c.purchaseOnly);
  let lineUrl='',journey=null,routeFrame=0;
  const follow=button(t('follow'),()=>startRoute(byStation.get(station).find(c=>boards.includes(c))??boards[0]),'play');
  follow.dataset.factoryFollow='';follow.hidden=true;
  const routeBar=el('div',undefined,'wf-factory-follow'),routeText=el('div'),routeTitle=el('strong'),routeInfo=el('small');
  const meter=el('progress');meter.setAttribute('aria-label',t('demo'));
  const play=button(t('pauseRoute'),toggleRoute,'pause'),stop=button(t('close'),()=>{endRoute();follow.focus({preventScroll:true});},'close');
  play.dataset.factoryPlayback='';stop.dataset.factoryStop='';routeBar.hidden=true;
  routeTitle.setAttribute('aria-live','polite');routeText.append(routeTitle,routeInfo,meter);
  routeBar.append(play,routeText,stop);imageBox.append(follow,routeBar);
  const reduced=()=>docwin.matchMedia('(prefers-reduced-motion: reduce)').matches||d.documentElement.dataset.wfMotion==='reduced';
  const channel=(property,time)=>viewer.appendAnimation('blank-'+property,{time,timeScale:0,weight:1});
  function endRoute(){
    if(!journey)return;
    docwin.cancelAnimationFrame(routeFrame);routeFrame=0;journey=null;
    if(modelLoaded&&alive)channel('scale',0);
    routeBar.hidden=true;imageBox.removeAttribute('data-following');
    updateCamera();
  }
  function startRoute(card){
    if(!card||!modelLoaded||!lineUrl)return;
    endRoute();settings.open=false;
    viewer.model.materials.find(m=>m.name==='cut-list-blank').pbrMetallicRoughness.setBaseColorFactor(factoryBlankColor(card));
    journey={card,steps:factoryPlaybackRoute(card,profile),index:0,elapsed:0,paused:false};
    meter.max=journey.steps.length;
    imageBox.dataset.following=card.part.id;routeBar.hidden=false;
    body.scrollTop=0;
    showStep();play.focus({preventScroll:true});
  }
  function showStep(){
    const j=journey,step=j.steps[j.index];
    choose(step.id,false,true);
    j.elapsed=0;j.last=null;
    j.blocked=step.status==='outside'&&!step.external;
    const detail=[step.external?t('external'):'',step.suggested?t('proposed'):'',step.machine,step.status==='outside'?t('tooLarge'):step.status==='unverified'?t('review'):''].filter(Boolean).join(' · ');
    routeTitle.replaceChildren(el('bdi',(j.index+1)+' / '+j.steps.length),' · '+stationLabel(station)+(detail?' · '+detail:''));
    routeTitle.title=routeTitle.textContent;
    const dims=el('bdi',[j.card.width,j.card.height,j.card.part.thickness].map(n=>+n.toFixed(1)).join('×'));dims.dir='ltr';
    routeInfo.replaceChildren(t('demo')+' · '+(j.card.part.name||j.card.part.id)+' · ',dims,' '+t('mm')+' '+detailText(j.card,station,t));
    routeInfo.title=routeInfo.textContent;
    channel('scale',j.blocked||step.external?0:boards.indexOf(j.card)+1);
    j.duration=2400+Math.min(step.operations,8)*110;
    drawStep(reduced()?1:0);syncRoute();
  }
  function drawStep(fraction){
    const j=journey,step=j.steps[j.index];
    const u=Math.max(0,Math.min(1,(fraction-.18)/.68));
    if(!j.blocked&&!step.external)channel('translation',step.clipTime+u*u*(3-2*u));
    meter.value=j.index+fraction;
  }
  function tickRoute(now){
    routeFrame=0;
    const j=journey;if(!j)return;
    j.elapsed+=j.last===null?0:Math.min(100,now-j.last);j.last=now;
    if(j.elapsed>=j.duration){
      drawStep(1);
      if(j.index+1<j.steps.length){j.index++;showStep();}
      else{j.done=true;syncRoute();}
      return;
    }
    drawStep(j.elapsed/j.duration);
    routeFrame=docwin.requestAnimationFrame(tickRoute);
  }
  function syncRoute(){
    const j=journey;if(!j)return;
    docwin.cancelAnimationFrame(routeFrame);routeFrame=0;j.last=null;
    const manual=reduced(),last=j.index+1===j.steps.length;
    const key=j.blocked?'review':j.done||manual&&last?'replayRoute':manual?'next':j.paused?'resumeRoute':'pauseRoute';
    play.title=play.querySelector('span').textContent=t(key);
    play.querySelector('path').setAttribute('d',marks[j.blocked?'settings':key==='pauseRoute'?'pause':'play']);
    play.dataset.factoryPlayback=key;
    if(!manual&&!j.blocked&&!j.paused&&!j.done&&alive&&dialog.open&&!activeAssembly?.open&&!d.hidden&&stageVisible)
      routeFrame=docwin.requestAnimationFrame(tickRoute);
  }
  function toggleRoute(){
    const j=journey;if(!j)return;
    if(j.blocked){endRoute();if(expanded)setExpanded(false);inspectMachine.click();return;}
    if(j.done||reduced()&&j.index===j.steps.length-1){startRoute(j.card);return;}
    if(reduced()){j.index++;showStep();return;}
    j.paused=!j.paused;syncRoute();
  }
  settings.addEventListener('toggle',()=>{if(settings.open)endRoute();});
  async function showAssembly(event,card){
    if(activeAssembly?.open)return;
    const trigger=event.currentTarget,stage=station;
    const preview=el('dialog',undefined,'wf-factory-assembly'),pb=el('header'),view=el('section'),status=el('output',t(card?'loadingPart':'loadingAssembly'));
    const title=el('h3',card?card.part.name||card.part.id:t('previewAssembly'));title.id='wf-factory-preview-title';preview.setAttribute('aria-labelledby',title.id);preview.dataset.factoryWorkpiece='';
    const heading=el('div');heading.append(title);
    if(card){
      preview.dataset.factoryPartId=card.part.id;preview.dataset.factoryStage=stage;
      const meta=el('div');meta.dataset.factoryInspectionMeta='';
      const dimensions=[card.width,card.height,card.part.thickness].map(n=>Number(n.toFixed(2))).join(' × ');
      meta.append(stationLabel(stage),' · ',el('bdi',card.part.id),' · ',el('bdi',dimensions+' '+t('mm')));
      const files=new Set(stationJobs(stage,card).map(job=>job.file));
      if(files.size)meta.append(el('br'),t('sourceFile'),' · ',el('bdi',[...files].join(' / ')));
      heading.append(meta);
    }
    const close=button(t('close'),()=>preview.close(),'close');close.dataset.factoryWorkpieceClose='';
    const host=el('div',undefined,'wf-factory-workpiece-host');status.setAttribute('role','status');view.append(host,status);pb.append(heading,close);preview.append(pb,view);
    dialog.append(preview);activeAssembly=preview;
    let work;
    preview.addEventListener('close',()=>{work?.destroy();preview.remove();if(activeAssembly===preview)activeAssembly=null;syncCrew();if(alive&&trigger?.isConnected&&!activeAssembly)trigger.focus({preventScroll:true});},{once:true});
    preview.showModal();close.focus({preventScroll:true});syncCrew();
    try{
      const {mountFactoryWorkpiece,factoryInspectionPart}=await import('./bedroom-factory-workpiece.mjs?v=596');
      if(!preview.open||!alive)return;
      let inspected=parts;
      if(card){
        const route=routeForCard(card,profile).map(s=>s.id);
        inspected=[factoryInspectionPart(card,route.slice(0,route.indexOf(stage)+1))];
      }
      work=mountFactoryWorkpiece({document:d,host,core,parts:inspected,lang,onError:()=>{if(preview.open){status.hidden=false;status.textContent=t('failedAssembly');}}});await work.ready;
      if(preview.open)status.hidden=true;
    }catch{
      if(preview.open){work?.destroy();work=null;status.textContent=t('failedAssembly');}
    }
  }
  function tell(key){note.textContent=t(key);}
  function act(fn){try{fn();tell('saved');}catch{tell('error');}}
  function persist(){act(()=>{
    const next={...profile,name:name.value,stations:stations().map(s=>s.id===station?{...s,machine:machine.value,mode:mode.value}:s)};
    profile=store.save(next);refresh();
  });}
  function canMove(pos,delta){return pos>=2&&pos<=4&&pos+delta>=2&&pos+delta<=4;}
  function move(delta){
    const i=stations().findIndex(s=>s.id===station);if(!canMove(i,delta))return;
    act(()=>{const copy=stations().slice();[copy[i],copy[i+delta]]=[copy[i+delta],copy[i]];
      profile=store.save({...profile,name:name.value,stations:copy.map(s=>s.id===station?{...s,machine:machine.value,mode:mode.value}:s)});refresh();});
  }
  profiles.addEventListener('change',()=>act(()=>{profile=store.select(profiles.value);refresh();}));
  models.addEventListener('change',()=>selectMachine(models.value));
  mode.addEventListener('change',persist);
  machine.addEventListener('input',()=>{models.value=factoryStations[station].models?.includes(machine.value)?machine.value:(machine.value?'__custom':'');});
  // Fit each projected corner, including perspective depth, inside the actual stage.
  function overviewOrbit(){
    const size=modelLoaded?viewer.getDimensions():{x:21.8,y:3.8,z:11.71};
    const aspect=Math.max(.25,imageBox.clientWidth/Math.max(1,imageBox.clientHeight));
    const fov=modelLoaded?viewer.getFieldOfView():30;
    // Along the aisle on a tall screen, so all eight stations stay easy to tap.
    const [azimuth,polar]=aspect<.8?[86,29]:[22,52];
    const theta=azimuth*Math.PI/180,phi=polar*Math.PI/180,v=Math.tan(fov*Math.PI/360)*.90;
    let radius=0;
    for(const x of [-size.x/2,size.x/2])for(const y of [-size.y/2,size.y/2])for(const z of [-size.z/2,size.z/2]){
      const flat=x*Math.sin(theta)+z*Math.cos(theta);
      const depth=flat*Math.sin(phi)+y*Math.cos(phi);
      const across=x*Math.cos(theta)-z*Math.sin(theta),up=y*Math.sin(phi)-flat*Math.cos(phi);
      radius=Math.max(radius,depth+Math.max(Math.abs(across)/(v*aspect),Math.abs(up)/v));
    }
    return azimuth+'deg '+polar+'deg '+Math.ceil(radius*10)/10+'m';
  }
  function updateCamera(){
    reset.setAttribute('aria-pressed',String(whole));
    if(!viewer)return;
    for(const pin of viewer.querySelectorAll('[data-factory-pin]')){
      const selectedPin=pin.dataset.factoryPin===station;
      pin.hidden=!!journey||!whole&&!selectedPin;pin.setAttribute('aria-pressed',String(!whole&&selectedPin));
    }
    const [x,y,z]=factoryStations[station].position;
    viewer.setAttribute('camera-target',whole?'0m 1.9m 0m':x+'m '+y+'m '+z+'m');
    const angle=whole?overviewOrbit():(x>4?'24':x< -4?'-24':'12')+(journey?'deg 49deg 6.9m':'deg 62deg 7.8m');
    viewer.setAttribute('camera-orbit',angle);
    if(!motion.enabled())viewer.jumpCameraToGoal?.();
  }
  function advance(delta){
    const i=stations().findIndex(s=>s.id===station),target=stations()[i+delta];
    const wasPrevious=d.activeElement===previous||d.activeElement===sceneBack;
    if(target){choose(target.id,false);if(previous.disabled&&wasPrevious)(expanded?sceneNext:next).focus({preventScroll:true});}
    else if(delta>0){choose(stations()[0].id,false);whole=true;updateCamera();}
  }
  function choose(id,revealCard=true,tracking=false){
    if(!tracking)endRoute();
    const changed=id!==station;
    manualView=false;whole=false;station=id;jobLimit=16;note.textContent='';refresh(false);updateCamera();
    if(changed){
      motion.play(h,{opacity:[.55,1],transform:['translateY(5px)','translateY(0px)']},{duration:220,resume:true});
      motion.play(nav.querySelector('[aria-pressed=true] svg'),{transform:['scale(.86)','scale(1)']},{duration:200});
    }
    if(revealCard&&!expanded)nav.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  }
  function refresh(remake=true){
    if(remake)endRoute();
    if(viewer){for(const pin of viewer.querySelectorAll('[data-factory-pin]'))pin.querySelector('span').textContent=String(stations().findIndex(s=>s.id===pin.dataset.factoryPin)+1);}
    if(remake){
      const count=lineReviewCount(profile,byStation);
      pendingLine.textContent=count?t('lineReview')+' · '+count:profileName(profile);
      pendingLine.dataset.pending=String(count);
      profiles.replaceChildren(...store.list().map(p=>option(p.id,profileName(p))));profiles.value=profile.id;
      nav.replaceChildren(...stations().map(s=>{
        const b=button(stationLabel(s.id),()=>choose(s.id),s.id);b.dataset.factoryStation=s.id;return b;
      }));
    }
    for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.factoryStation===station));
    const config=selected(),info=factoryStations[station],i=stations().indexOf(config);name.value=profileName(profile);h.textContent=stationLabel(station);hint.textContent=stationHelp[station][ix];
    const fmt=new Intl.NumberFormat(locale);
    progress.textContent=t('step')+' '+fmt.format(i+1)+' / '+fmt.format(stations().length);
    progress.setAttribute('aria-label',progress.textContent+' · '+stationLabel(station));
    previous.disabled=i===0;
    previous.setAttribute('aria-label',t('previous')+(i?' · '+stationLabel(stations()[i-1].id):''));
    next.querySelector('span').textContent=i===stations().length-1?t('finish'):t('next')+' · '+stationLabel(stations()[i+1].id);
    sceneBack.disabled=previous.disabled;sceneBack.title=previous.getAttribute('aria-label');
    sceneNext.title=sceneNext.querySelector('span').textContent=next.querySelector('span').textContent;
    sceneStep.textContent=fmt.format(i+1)+' · '+stationLabel(station);
    meta.textContent=[profileName(profile),config.machine,t(config.mode==='external'?'external':'internal')].filter(Boolean).join(' · ');
    source.hidden=!info.source;if(info.source)source.href=info.source;else source.removeAttribute('href');
    models.replaceChildren(option('',t(config.mode==='external'?'unassigned':'autoMode')),option('__custom',t('custom')),...(info.models??[]).map(m=>option(m,m)));modelsBox.hidden=!info.models?.length;
    models.value=info.models?.includes(config.machine)?config.machine:(config.machine?'__custom':'');machine.value=config.machine;mode.value=config.mode;
    equipmentCards(info.models??[],config.machine);
    order.hidden=i<2||i>4;moveUp.disabled=!canMove(i,-1);moveDown.disabled=!canMove(i,1);
    renderJobs();
  }
  function renderJobs(){
    assemblyPreview.hidden=!['assembly','quality','pack'].includes(station);
    const addInspection=(li,card)=>{
      if(card.purchaseOnly||!card.part.pose)return;
      const inspect=button(t('previewPart'),event=>showAssembly(event,card),'pack');
      inspect.dataset.factoryPart=card.part.id;inspect.setAttribute('aria-haspopup','dialog');
      inspect.setAttribute('aria-label',t('previewPart')+' · '+(card.part.name||card.part.id));
      li.append(inspect);
      if(lineUrl&&modelLoaded&&card.cut){
        const trace=button(t('follow'),()=>startRoute(card),'play');
        trace.dataset.factoryTrace=card.part.id;
        trace.setAttribute('aria-label',t('follow')+' · '+(card.part.name||card.part.id));li.append(trace);
      }
    };
    const all=byStation.get(station),cfg=selected(),group=all.filter(c=>c.cut),items=all.filter(c=>!c.cut);
    supplies.hidden=!items.length;supplyCount.textContent=t('supplies')+' · '+items.reduce((n,c)=>n+c.quantity,0);
    if(items.length)supplyList.replaceChildren(...items.map(c=>{
      const li=el('li'),row=el('div'),q=el('span','× '+c.quantity);
      q.setAttribute('aria-label',t('count')+' '+c.quantity);row.append(el('strong',c.part.name),q);li.append(row);
      const code=c.part.code??c.part.id;if(code!==c.part.name)li.append(el('bdi',code));
      addInspection(li,c);return li;
    }));else supplyList.replaceChildren();
    jobHeader.textContent=t('jobs')+' · '+all.reduce((acc,c)=>acc+c.quantity,0);
    const options=factoryStations[station].models??[];
    const choices=group.map(c=>cfg.machine||cfg.mode==='external'||!options.length
      ?{machine:'',assessment:assessFactoryPart(station,cfg.machine,c)}
      :recommendFactoryMachine(station,c,options));
    const results=choices.map(choice=>choice.assessment);
    const warnings=results.map(result=>result.status);
    const refs=new Set(results.map(result=>result.source).filter(Boolean));
    const reference=refs.size===1?[...refs][0]:factoryStations[station].source;
    if(reference){source.hidden=false;source.href=reference;}
    const outside=warnings.filter(s=>s==='outside').length,unknown=warnings.includes('unverified');
    inspectMachine.hidden=!(outside||unknown);fitNote.hidden=inspectMachine.hidden;fitNote.textContent=[outside?fitWords.outside[ix]+' · '+outside:'',unknown?fitWords.unverified[ix]:''].filter(Boolean).join(' · ');
    jobList.replaceChildren(...group.slice(0,jobLimit).map((c,i)=>{
      const li=el('li'),line=el('div'),pname=el('strong',c.part.name||c.part.id),q=el('span','× '+c.quantity);
      q.setAttribute('aria-label',t('count')+' '+c.quantity);line.append(pname,q);li.append(line);
      const code=el('bdi',c.part.id),dim=el('bdi',c.cut?[c.width,c.height,c.part.thickness].map(n=>Number.isFinite(n)?Number(n.toFixed(2)):'—').join(' × ')+' '+t('mm'):'');
      li.append(code);if(dim.textContent)li.append(dim);
      const detail=detailText(c,station,t);if(detail)li.append(el('small',detail));
      if(!cfg.machine&&cfg.mode!=='external'&&options.length){
        if(choices[i].machine&&warnings[i]!=='outside')li.append(el('small',t('automatic')+' · '+choices[i].machine));
        else if(warnings[i]==='outside')li.append(el('small',t('noMatch'),'wf-factory-warning'));
      }
      const reasons=results[i].reasons.filter(key=>fitReason[key]);
      if(!reasons.length&&warnings[i]==='unverified')li.append(el('small',fitWords.unverified[ix],'wf-factory-warning'));
      if(reasons.length){
        const message=reasons.map(key=>fitReason[key][ix]).join(' ');
        li.append(el('small',message,'wf-factory-warning'));
      }
      addInspection(li,c);
      return li;
    }));
    if(!all.length)jobList.append(el('li',t('empty')));more.hidden=group.length<=jobLimit;
  }
  const visibility=new docwin.IntersectionObserver(([entry])=>{stageVisible=entry.isIntersecting;syncCrew();});visibility.observe(imageBox);
  const crewLife=new docwin.AbortController();
  d.addEventListener('fullscreenchange',()=>{
    const wasNative=nativeStage;
    nativeStage=d.fullscreenElement===imageBox;
    if(wasNative&&!nativeStage)setExpanded(false);
  },{signal:crewLife.signal});
  d.addEventListener('visibilitychange',syncCrew,{signal:crewLife.signal});
  docwin.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',syncCrew,{signal:crewLife.signal});
  const crewMotion=new docwin.MutationObserver(syncCrew);crewMotion.observe(d.documentElement,{attributes:true,attributeFilter:['data-wf-motion']});
  let resizeFrame;
  const resize=new docwin.ResizeObserver(()=>{
    // model-viewer adjusts its field of view after an aspect ratio change.
    docwin.cancelAnimationFrame(resizeFrame);
    resizeFrame=docwin.requestAnimationFrame(()=>{if(alive&&viewer&&whole&&!manualView)updateCamera();});
  });resize.observe(imageBox);
  dialog.addEventListener('close',()=>{
    docwin.cancelAnimationFrame(resizeFrame);
    releaseStage();
    alive=false;endRoute();activeAssembly?.close();syncCrew();crewLife.abort();visibility.disconnect();crewMotion.disconnect();resize.disconnect();motion.destroy();viewer?.remove();dialog.remove();if(prior?.isConnected)prior.focus({preventScroll:true});
    if(lineUrl)docwin.URL.revokeObjectURL(lineUrl);
  },{once:true});
  refresh();dialog.showModal();exit.focus({preventScroll:true});updateCamera();
  motion.reveal(nav.querySelectorAll('button svg'));
  motion.play(heading,{opacity:[.55,1],transform:['translateY(6px)','translateY(0px)']},{duration:260});

  (async()=>{
    try{
      if(!docwin.customElements.get('model-viewer'))await import('../../mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js');
      if(!alive)return;
      viewer=el('model-viewer');viewer.dir='ltr';viewer.setAttribute('field-of-view','30deg');viewer.setAttribute('alt',t('scene'));viewer.setAttribute('camera-controls','');
      viewer.setAttribute('interaction-prompt','none');viewer.setAttribute('shadow-intensity','.8');viewer.setAttribute('exposure','1');
      viewer.setAttribute('min-camera-orbit','auto 8deg 2m');viewer.setAttribute('max-camera-orbit','auto 86deg 160m');
      viewer.setAttribute('loading','eager');viewer.setAttribute('touch-action','pan-y');viewer.setAttribute('poster',asset('jpg'));
      viewer.addEventListener('camera-change',event=>{if(event.detail.source==='user-interaction')manualView=true;});
      viewer.addEventListener('load',()=>{modelLoaded=true;imageBox.dataset.ready='true';poster.hidden=true;updateCamera();bindWorkers(viewer.model);
        if(lineUrl){follow.hidden=false;renderJobs();}
      });
      viewer.addEventListener('error',()=>{modelLoaded=false;endRoute();follow.hidden=true;workers.hidden=true;workerMaterials=[];clip='';syncCrew();poster.hidden=false;
        if(lineUrl){docwin.URL.revokeObjectURL(lineUrl);lineUrl='';viewer.src=asset('glb');renderJobs();return;}
        viewer.remove();imageBox.dataset.ready='false';});
      for(const [i,s] of stations().entries()){
        const info=factoryStations[s.id],pin=button(String(i+1),()=>choose(s.id));
        pin.className='wf-factory-pin';pin.slot='hotspot-'+s.id;pin.dataset.factoryPin=s.id;
        const [x,y,z]=info.position;pin.dataset.position=x+'m '+(y+.65)+'m '+z+'m';
        pin.dataset.normal='0m 1m 0m';pin.setAttribute('aria-label',stationLabel(s.id));pin.title=stationLabel(s.id);
        viewer.append(pin);
      }
      if(boards.length)try{
        const response=await docwin.fetch(asset('glb'),{signal:crewLife.signal});
        if(response.ok){
          const source=await response.arrayBuffer();
          if(!alive)return;
          lineUrl=docwin.URL.createObjectURL(new Blob([factoryLineGlb(source,boards)],{type:'model/gltf-binary'}));
        }
      }catch{/* The original self-hosted factory still supports manual navigation. */}
      if(!alive)return;
      viewer.src=lineUrl||asset('glb');imageBox.insertBefore(viewer,reset);updateCamera();
    }catch{if(alive&&!modelLoaded)poster.hidden=false;}
  })();
  return dialog;
}
