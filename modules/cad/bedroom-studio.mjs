import {mountWardrobeShowroom} from './bedroom-showroom.mjs?v=537';
import {mountWardrobePalettes} from './bedroom-palettes.mjs?v=536';
import {drawWardrobeElevation,drawWardrobeDimensions} from './bedroom-viewport.mjs?v=536';
import {buildWardrobeHardware} from './bedroom-hardware.mjs?v=537';
import {buildWardrobe, defaultWardrobe, wardrobeLimits, wardrobeFinishes} from './bedroom-wardrobe.mjs?v=537';
import {inspectBay,wardrobeModels} from './bedroom-models.mjs?v=537';
import {mountWardrobeFiles} from './bedroom-design-file.mjs?v=537';
import {rigidTransform} from '../../cad-face-sketch.mjs?v=350';
import {createSeatingPreview} from '../../cad-seating-preview.mjs?v=536';

const captions = {
  title: ['Wardrobe designer','مصمّم خزائن الملابس','Gardırop tasarımcısı','Créateur de dressing','Конструктор шкафов'],
  dimensionsTool: ['Show dimensions','عرض المقاسات','Ölçüleri göster','Afficher les cotes','Показать размеры'],
  units: ['Display unit','وحدة القياس','Ölçü birimi','Unité','Единица измерения'],
  leafLeft:['Left leaf','الضلفة اليسرى','Sol kapak','Vantail gauche','Левая створка'],
  leafRight:['Right leaf','الضلفة اليمنى','Sağ kapak','Vantail droit','Правая створка'],
  singleLeaf:['Door material','خامة الباب','Kapak malzemesi','Matériau de porte','Материал двери'],
  designName:['Design name','اسم التصميم','Tasarım adı','Nom du projet','Название проекта'],
  mirror:['Mirror','مرآة','Ayna','Miroir','Зеркало'],
  mirrorDoor:['Remove this wood hinge drilling pattern from the mirror front, or select a wood leaf.','ألغِ تثقيب المفصلة الخشبية عن واجهة المرآة، أو اختر ضلفة خشبية.','Ayna kapakta ahşap menteşe delik şemasını kaldırın veya ahşap kapak seçin.','Retirez ce perçage pour bois du miroir, ou choisissez un vantail en bois.','Уберите схему сверления для дерева с зеркального фасада или выберите деревянную створку.'],
  wood:['Wood','خشب','Ahşap','Bois','Дерево'],
  aluminium:['Aluminium','ألمنيوم','Alüminyum','Aluminium','Алюминий'],
  led:['Interior LED lighting','إنارة LED داخلية','İç LED aydınlatma','Éclairage LED intérieur','Внутренняя LED-подсветка'],
  layoutTab:['Layout','الخانات','Düzen','Modules','Секции'],
  person:['Show animated person','عرض شخص متحرّك','Hareketli kişiyi göster','Afficher une personne animée','Показать человека'],
  personHeight:['Height (cm)','طول الشخص (سم)','Boy (cm)','Taille (cm)','Рост (см)'],
  personSide:['Position','الموضع','Konum','Position','Положение'],
  personLeft:['Left','يسار','Sol','Gauche','Слева'],personRight:['Right','يمين','Sağ','Droite','Справа'],
  personPlay:['Play gesture','تشغيل الحركة','Hareketi oynat','Animer','Запустить жест'],
  personPause:['Pause gesture','إيقاف الحركة','Hareketi duraklat','Mettre en pause','Приостановить жест'],
  personError:['The person could not be loaded.','تعذّر تحميل مجسّم الشخص.','Kişi modeli yüklenemedi.','Impossible de charger la personne.','Не удалось загрузить модель человека.'],
  cameraOptions:['Camera and lighting','الكاميرا والإضاءة','Kamera ve ışık','Caméra et lumière','Камера и освещение'],
  scene:['Backdrop','الخلفية','Arka plan','Décor','Фон'],roomScene:['Room','غرفة','Oda','Pièce','Комната'],
  joinery:['Carcass connectors','وصلات جسم الخزانة','Gövde bağlantısı','Assemblage du caisson','Соединители корпуса'],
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
  hingeDrawer: ['Internal drawers need verified hinge clearance.','تتطلب الأدراج الداخلية خلوصًا مؤكّدًا عن المفصلة.','İç çekmece için menteşe boşluğunu doğrulayın.','Vérifiez le dégagement de la charnière pour les tiroirs intérieurs.','Проверьте зазор петли для внутренних ящиков.'],
  hingeWeight: ['Weigh the finished door before installation.','تحقّق من الوزن الفعلي للباب بعد التشطيب.','Montajdan önce bitmiş kapağı tartın.','Pesez la porte finie avant le montage.','Взвесьте готовую дверь перед монтажом.'],
  runnerFix: ['Fit the front flange and drawer members through the metal with #6 screws.','ثبّت الشفة الأمامية وسكك الدرج عبر المعدن ببراغي رقم 6.','Ön flanşı ve çekmece raylarını metal üzerinden #6 vidalarla sabitleyin.','Fixez la bride avant et les coulisses de tiroir à travers le métal avec des vis nº 6.','Закрепите фланец и детали ящика через металл шурупами № 6.'],
  metalDoor:['Choose a wood leaf for this hinge drilling pattern, or remove this hinge from the aluminium front.','اختر ضلفة خشبية لاستخدام مخطط تثقيب هذه المفصلة، أو ألغِ المفصلة عن واجهة الألمنيوم الجاهزة.','Bu menteşe delik şeması için ahşap kapak seçin veya hazır alüminyum kapaktaki menteşeyi kaldırın.','Choisissez un vantail en bois pour ce perçage, ou retirez cette charnière de la façade en aluminium.','Выберите деревянную створку для этой схемы сверления или снимите петлю с алюминиевого фасада.'],
  issueGeneral: ['Review the marked fitting before export.','راجع التجهيز المحدد قبل التصدير.','Dışa aktarmadan önce donanımı kontrol edin.','Vérifiez la ferrure avant l’export.','Проверьте фурнитуру перед экспортом.'],
  copyBay: ['Copy layout to next compartment','انسخ التوزيع إلى الخانة التالية','Düzeni sonraki bölmeye kopyala','Copier dans le compartiment suivant','Скопировать в следующую секцию'],
  modulePrev: ['Previous layouts','التوزيعات السابقة','Önceki düzenler','Agencements précédents','Предыдущие варианты'],
  moduleNext: ['Next layouts','التوزيعات التالية','Sonraki düzenler','Agencements suivants','Следующие варианты'],
  moduleDrawers: ['Drawer stack','مجموعة أدراج','Çekmece grubu','Colonne de tiroirs','Блок ящиков'],
  moduleMixed: ['Shelves and drawers','رفوف وأدراج','Raf ve çekmece','Étagères et tiroirs','Полки и ящики'],
  moduleRail: ['Rail and drawers','علاقة وأدراج','Askı ve çekmece','Penderie et tiroirs','Штанга и ящики'],
  moduleOpen: ['Open bay','خانة فارغة','Boş bölme','Compartiment vide','Пустая секция'],
  gallery: ['Wardrobe collection','مجموعة الخزائن','Gardırop koleksiyonu','Collection de dressings','Коллекция шкафов'],
  prevModel: ['Previous model','الموديل السابق','Önceki model','Modèle précédent','Предыдущая модель'],
  nextModel: ['Next model','الموديل التالي','Sonraki model','Modèle suivant','Следующая модель'],
  hardware: ['Hardware','التجهيزات','Aksesuarlar','Ferrures','Фурнитура'],
  hinge: ['Door hinges','مفصلات الأبواب','Kapak menteşeleri','Charnières de porte','Дверные петли'],
  runner: ['Drawer runners','سكك الأدراج','Çekmece rayları','Coulisses de tiroir','Направляющие'],
  none: ['None','بدون','Yok','Aucun','Нет'],
  sources: ['Manufacturer documentation','مراجع المصنّع','Üretici belgeleri','Documentation du fabricant','Документация производителя'],
  drilling: ['Drilling plan','مخطط التثقيب','Delik planı','Plan de perçage','Карта сверления'],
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
function moduleDiagram({shelves,drawers,rail}){
  const ns='http://www.w3.org/2000/svg',image=document.createElementNS(ns,'svg');
  image.setAttribute('viewBox','0 0 72 112');image.setAttribute('aria-hidden','true');
  function add(tag,attrs){
    const el=document.createElementNS(ns,tag);
    for(const [name,value] of Object.entries(attrs))el.setAttribute(name,String(value));
    image.append(el);
  }
  add('rect',{x:10,y:4,width:52,height:103,fill:'var(--ward-surface)',stroke:'currentColor','stroke-width':2});
  for(let i=0;i<drawers;i++)add('rect',{x:12,y:96-i*9,width:48,height:8,fill:'currentColor',opacity:.38});
  const bottom=105-drawers*9,space=bottom-6-(rail?40:0);
  for(let i=1;i<=shelves;i++){
    const y=6+i*space/(shelves+1);add('path',{d:'M11 '+y+'h50',stroke:'currentColor','stroke-width':2});
  }
  if(rail){
    const y=shelves?6+shelves*space/(shelves+1)+5:12;
    add('path',{d:'M14 '+y+'h44',stroke:'currentColor','stroke-width':1.6});
    for(const x of [25,45]){
      const d='M'+(x-1)+' '+(y+1)+'q0-3 3-2q3 2-1 5v2l8 5q2 2-1 2h-16q-3 0-1-2l8-5';
      add('path',{d,stroke:'currentColor',fill:'none','stroke-width':1.15});
    }
  }
  return image;
}
const stages=['dimensions','layout','finishes','doors','review'],allStages=[...stages,'hardware'];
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

export function mountBedroomStudio({host,lang,t,core,apply,room,cut,pack}){
  const index=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
  const label=key=>captions[key][index];
  const format=new Intl.NumberFormat(lang,{maximumFractionDigits:3,useGrouping:false});
  const displayFormat=new Intl.NumberFormat(lang,{maximumFractionDigits:2,useGrouping:false});
  const uid='cad-wardrobe-'+(++sequence);
  const spec=defaultWardrobe();
  let alive=true, selected=0, active='dimensions', view='exterior', exploded=false, parts=[], preset='';
  let unit='mm',elevation=false,measured=false,allDoors=false,flatZoom=1;
  const openBays=new Set([1]);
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
  const views=new Map();
  for(const key of ['interior','exterior']){
    const control=button(label(key),()=>{if(view!==key){view=key;draw();}});
    control.dataset.wardrobeView=key;views.set(key,control);toolbar.append(control);
  }
  const split=button(label('separate'),()=>{exploded=!exploded;draw();});
  const viewportTools=node('div','cad-wardrobe-stage-tools');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const dimensionSvg=svg.cloneNode(false);
  svg.dataset.wardrobeElevation='';dimensionSvg.dataset.wardrobeDimensions='';
  svg.setAttribute('role','img');svg.setAttribute('aria-label',label('projection'));
  dimensionSvg.setAttribute('aria-hidden','true');
  const graphic=(path)=>{
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
    const line=document.createElementNS(icon.namespaceURI,'path');line.setAttribute('d',path);icon.append(line);return icon;
  };
  const toolButtons=new Map();
  function viewportTool(key,title,path,text,action){
    const control=button('',action);control.dataset.wardrobeTool=key;control.title=title;control.setAttribute('aria-label',title);
    control.append(path?graphic(path):node('bdi','',text));viewportTools.append(control);toolButtons.set(key,control);
  }
  viewportTool('doors',label('inspectDoors'),'M4 4h8v16H4z M12 4l7-2v20l-7-2z M15 11v2','',()=>{
    allDoors=!allDoors;openBays.clear();inspection.drawers=false;view='exterior';draw();
  });
  viewportTool('dimensions',label('dimensionsTool'),'M3 16 16 3l5 5L8 21z M14 5l3 3 M11 8l2 2 M8 11l3 3 M5 14l2 2','',()=>{measured=!measured;draw();});
  viewportTool('units',label('units'),'','MM',()=>{
    unit=unit==='mm'?'cm':unit==='cm'?'in':'mm';syncDimensions();refresh();
  });
  viewportTool('projection',label('projection'),'','2D',()=>{elevation=!elevation;if(active==='layout')measured=elevation;draw();});
  viewportTool('explode',label('separate'),'M2 6l5-2 4 2v11l-4 3-5-3z M7 8v12 M14 6l4-2 4 2v11l-4 3-4-3z M18 8v12','',()=>{exploded=!exploded;draw();});
  const surface=node('div','cad-wardrobe-viewport'), materialStatus=node('p','cad-wardrobe-render-status');
  materialStatus.setAttribute('role','status');materialStatus.hidden=true;
  surface.append(canvas,svg,dimensionSvg,viewportTools);
  let session=null, revision=0, attempted=false, lighting='studio', drawingDirty=false;
  const realism=button(label('realistic'),()=>{if(session)stopRealism();else startRealism();});
  realism.dataset.wardrobeRealistic='';realism.setAttribute('aria-pressed','false');
  toolbar.append(split,realism);
  const lights=node('label','cad-wardrobe-light cad-field'),lightSelect=node('select');
  lights.append(node('span','',label('light')),lightSelect);lights.hidden=true;
  lightSelect.dataset.wardrobeLighting='';
  for(const key of ['studio','soft'])choice(lightSelect,key,label(key));
  lightSelect.onchange=()=>{lighting=lightSelect.value;session?.controller?.setLighting(lighting);};
  stage.append(surface,materialStatus,summary,toolbar,lights);
  const preview=createSeatingPreview({element:canvas,core,enablePicking:true});
  function frontCamera(){
    preview.fit();preview.orbit(.29,-.29);
  }
  frontCamera();
  const navigation=node('div','cad-wardrobe-toolbar');
  const elevationCamera={
    zoom(factor){flatZoom=Math.max(.45,Math.min(4,flatZoom*factor));draw();},
    fit(){flatZoom=1;draw();}
  };
  const activePreview=()=>elevation?elevationCamera:root.dataset.wardrobeRenderer==='realistic'&&session?.controller?session.controller:preview;
  for(const [key,glyph,action] of [['zoomOut','−',()=>activePreview().zoom(1/1.2)],['zoomIn','+',()=>activePreview().zoom(1.2)],['fit','⤢',()=>activePreview()===preview?frontCamera():activePreview().fit()]]){
    const control=button(glyph,action);control.title=t(key);control.setAttribute('aria-label',t(key));navigation.append(control);
  }
  navigation.classList.add('cad-wardrobe-camera-tools');
  const viewSettings=node('div','cad-wardrobe-view-settings');
  const cameraDetails=node('details','cad-wardrobe-camera-details');cameraDetails.append(node('summary','cad-button',label('cameraOptions')));
  viewSettings.id=uid+'-camera';viewSettings.setAttribute('role','group');viewSettings.setAttribute('aria-label',label('moreTools'));
  const more=button('',()=>setMore(!moreOpen));
  const moreIcon=graphic('M4 7h5m4 0h7M4 17h9m4 0h3 M9 4v6m4 4v6');
  more.append(moreIcon);more.dataset.wardrobeMore='';more.title=label('moreTools');
  more.setAttribute('aria-label',label('moreTools'));more.setAttribute('aria-controls',viewSettings.id);
  let moreOpen=false;
  function setMore(value){
    moreOpen=value;viewSettings.hidden=!value;more.setAttribute('aria-expanded',String(value));
    if(value){cameraDetails.open=!person.enabled;viewSettings.querySelector('select,button,input')?.focus({preventScroll:true});}
  }
  setMore(false);stage.append(more,viewSettings);surface.append(navigation);
  const person={enabled:false,playing:false,side:'left',height:1750};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),personLife=new AbortController();
  let lastPersonController=null,lastPersonState='';
  const sceneBox=node('div','cad-wardrobe-person-tools');
  function settingNode(text,control){
    const row=node('label','cad-field');row.append(node('span','',text),control);return row;
  }
  const sceneChoice=node('select'),actorToggle=node('input'),heightControl=node('input'),sideControl=node('select');
  root.dataset.wardrobeBackdrop='room';sceneChoice.dataset.wardrobeBackdropSelect='';
  for(const [key,caption] of [['room','roomScene'],['studio','studio']])choice(sceneChoice,key,label(caption));
  sceneChoice.onchange=()=>{root.dataset.wardrobeBackdrop=sceneChoice.value;};
  actorToggle.type='checkbox';actorToggle.dataset.wardrobePerson='enabled';
  heightControl.type='number';heightControl.min='100';heightControl.max='220';heightControl.step='1';heightControl.value='175';heightControl.dataset.wardrobePerson='height';
  sideControl.dataset.wardrobePerson='side';for(const k of ['left','right'])choice(sideControl,k,label(k==='left'?'personLeft':'personRight'));
  const personOptions=node('div','cad-wardrobe-person-options');
  const play=button(label('personPlay'),()=>{person.playing=!person.playing;syncPerson();});
  play.dataset.wardrobePerson='play';
  personOptions.append(settingNode(label('personHeight'),heightControl),settingNode(label('personSide'),sideControl),play);
  sceneBox.append(settingNode(label('scene'),sceneChoice),settingNode(label('person'),actorToggle),personOptions);
  viewSettings.append(sceneBox,cameraDetails);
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
    personOptions.hidden=!person.enabled;actorToggle.checked=person.enabled;
    play.textContent=label(person.playing?'personPause':'personPlay');play.setAttribute('aria-pressed',String(person.playing));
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
  viewportTool('person',label('person'),'M12 3a2.3 2.3 0 1 0 0 4.6A2.3 2.3 0 0 0 12 3z M5 10l7 1 5-4 2-4 M12 11v5m-4 6 4-6 4 6','',()=>enablePerson(!person.enabled));
  reduced.addEventListener('change',event=>{if(event.matches){person.playing=false;syncPerson();}},{signal:personLife.signal});
  document.addEventListener('visibilitychange',syncPerson,{signal:personLife.signal});
  root.addEventListener('pointerdown',event=>{
    if(moreOpen&&!viewSettings.contains(event.target)&&!more.contains(event.target))setMore(false);
  },true);
  root.addEventListener('focusin',event=>{if(moreOpen&&event.target!==more&&!viewSettings.contains(event.target))setMore(false);});
  root.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&moreOpen){event.stopPropagation();setMore(false);more.focus();}
  });
  const controls=node('div','cad-wardrobe-controls'),tabs=node('div','cad-wardrobe-tabs');
  tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',label('title'));
  const panels=new Map(),tabButtons=new Map(),fields={};
  let chosenModel='',customDraft=null;
  let previousView=null,panelAnimation=null;
  function selectStage(key,focus=false){
    const old=active,changed=old!==key;
    if(changed&&key==='layout'){
      previousView={view,elevation,measured,exploded,flatZoom,allDoors,open:[...openBays]};
      view='exterior';allDoors=true;elevation=measured=exploded=false;flatZoom=1;
    }else if(changed&&old==='layout'&&previousView){
      ({view,elevation,measured,exploded,flatZoom,allDoors}=previousView);
      openBays.clear();for(const i of previousView.open)if(spec.bays[i]?.doors)openBays.add(i);
      previousView=null;
    }
    active=key;root.dataset.wardrobePanel=key;
    for(const item of allStages){
      const current=item===key,tab=tabButtons.get(item);
      panels.get(item).hidden=!current;
      tab.setAttribute('aria-selected',String(current||(item==='review'&&key==='hardware')));tab.tabIndex=current||(item==='review'&&key==='hardware')?0:-1;
    }
    if(key==='review')showReview();
    if(key==='hardware')showHardware();
    if(key==='finishes'&&!attempted&&parts.length)startRealism();
    if(changed){
      panelAnimation?.cancel?.();panelAnimation=null;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.wfMotion!=='reduced'){
        const start=(lang==='ar'?-1:1)*(allStages.indexOf(key)>allStages.indexOf(old)?8:-8);
        const panel=panels.get(key);
        panelAnimation=window.Motion?.animate?
          window.Motion.animate(panel,{x:[start,0],opacity:[.92,1]},{duration:.12,ease:'easeOut'}):
          panel.animate?.([{transform:'translateX('+start+'px)',opacity:.92},{transform:'translateX(0)',opacity:1}],{duration:120,easing:'ease-out'});
      }
      if(old==='layout'||key==='layout')draw();
    }
    if(focus)tabButtons.get(key).focus();
  }
  const swipeHandle=node('div','cad-wardrobe-swipe-handle');swipeHandle.dataset.wardrobeSwipeHandle='';
  swipeHandle.setAttribute('aria-hidden','true');tabs.prepend(swipeHandle);
  controls.append(tabs);
  for(const [i,key] of allStages.entries()){
    const tab=button(label(key==='review'?'details':key==='layout'?'layoutTab':key),()=>selectStage(key));
    const panel=node('section','cad-wardrobe-panel');
    tab.id=uid+'-tab-'+key;tab.dataset.wardrobeTab=key;tab.setAttribute('role','tab');
    panel.id=uid+'-'+key;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',tab.id);
    tab.setAttribute('aria-controls',panel.id);
    tab.addEventListener('keydown',event=>{
      const delta=(lang==='ar'?-1:1)*(event.key==='ArrowLeft'?-1:1);
      const next=event.key==='Home'?0:event.key==='End'?stages.length-1:
        ['ArrowRight','ArrowLeft'].includes(event.key)?(i+delta+stages.length)%stages.length:-1;
      if(next>=0){event.preventDefault();selectStage(stages[next],true);}
    });
    if(key!=='hardware')tabs.append(tab);controls.append(panel);panels.set(key,panel);tabButtons.set(key,tab);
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
    if(!tab&&!event.target.closest('[data-wardrobe-swipe-handle]')&&(!panel||event.target.closest('input,select,textarea,button,a,summary,[data-wardrobe-module-strip]')))return;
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
    const step=Math.sign(dx)*(lang==='ar'?1:-1),i=stages.indexOf(active==='hardware'?'review':active);
    if(stages[i+step]){
      ignoreTabClick=track.tab;selectStage(stages[i+step]);
    }
  });
  panels.get('finishes').prepend(lights);
  let compactMode=null;
  function adaptCamera(){
    const compact=root.clientWidth<=760;
    if(compact===compactMode)return;
    compactMode=compact;setMore(false);
    cameraDetails.hidden=!compact;
    if(compact)cameraDetails.append(toolbar,navigation,lights);
    else{stage.append(toolbar);surface.append(navigation);panels.get('finishes').prepend(lights);}
    root.dataset.wardrobeCompact=String(compact);
  }
  const cameraLayout=new ResizeObserver(adaptCamera);cameraLayout.observe(root);
  function field(panel,key,caption,type,onChange){
    const wrapper=node('label','cad-field'),input=node(type==='select'?'select':'input');
    if(type!=='select')input.type=type;
    input.dataset.wardrobeField=key;
    wrapper.append(node('span','',caption),input);panels.get(panel).append(wrapper);
    input.addEventListener(type==='number'?'input':'change',()=>{
      const value=type==='number'?input.valueAsNumber:type==='checkbox'?input.checked:input.value;
      if(key!=='bay'&&key!=='model'&&key!=='hardwareBay'&&key!=='doorBay'){chosenModel='';model.value='';}
      onChange(value);
      if(key!=='model'&&key!=='bay'&&key!=='hardwareBay'&&key!=='doorBay')refresh();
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
      if(!chosenModel)customDraft={...spec,bays:spec.bays.map(bay=>({...bay}))};
      chosenModel=id;restoreSpec(picked.spec);
    }else if(customDraft){
      chosenModel='';restoreSpec(customDraft);
    }
  });
  model.dataset.wardrobeModel='';choice(model,'',label('custom'));
  for(const item of wardrobeModels){
    const dims=[item.spec.width,item.spec.height,item.spec.depth].map(n=>format.format(n)).join(' × ');
    choice(model,item.id,(item.name[lang]||item.name.en)+' · '+dims+' mm');
  }
  const galleryToggle=button(label('models'),browseModels);
  galleryToggle.classList.add('cad-wardrobe-collection-trigger');galleryToggle.dataset.wardrobeGalleryToggle='';
  const featured=['family-200','twin'];
  const modelChoices=[{id:'custom',name:{[lang]:label('custom')},spec:defaultWardrobe()},
    ...featured.map(id=>wardrobeModels.find(item=>item.id===id)).filter(Boolean),...wardrobeModels.filter(item=>!featured.includes(item.id))];
  const heightTray=node('div','cad-wardrobe-height-presets'),heightHeading=node('h4','',t('height'));
  const heightButtons=new Map();
  for(const value of ['2000','2200','custom']){
    const trigger=button(value==='custom'?label('custom'):value.slice(0,-1)+' cm',()=>{
      if(value==='custom'){fields.height.focus();fields.height.select();return;}
      fields.height.value=Number(value)/units[unit];
      fields.height.dispatchEvent(new Event('input',{bubbles:true}));
    });
    trigger.dataset.wardrobeHeight=value;heightButtons.set(value,trigger);heightTray.append(trigger);
  }
  panels.get('dimensions').prepend(heightHeading,heightTray);
  const presetTray=node('div','cad-wardrobe-presets');
  const presetTitle=node('h4','',label('preset'));panels.get('dimensions').append(presetTitle,presetTray);
  const presetButtons=new Map();
  for(const key of ['mixed','shelves','hanging']){
    const trigger=button(label(key),()=>{
      // Choose wider hanging sections and closer support for folded storage.
      chosenModel='';model.value='';
      const span=key==='hanging'?800:key==='shelves'?520:650;
      const count=Math.max(1,Math.min(wardrobeLimits.bays[1],Math.round(spec.width/span)));
      const bays=Array.from({length:count},(_,i)=>{
        const wantsRail=key==='hanging'||(key==='mixed'&&i%2===0);
        const rail=wantsRail&&spec.height>=900&&spec.depth>=400;
        const drawers=key==='mixed'&&(!rail||count===1)&&spec.height>=1200?Math.min(2,Math.floor(spec.height/900)):0;
        const freeHeight=spec.height-36-160*drawers-(rail?700:0);
        const shelves=Math.max(0,Math.min(wardrobeLimits.shelves[1],Math.floor(freeHeight/(rail?630:350))));
        return {shelves,drawers,rail,weight:1,doors:spec.width/count>760?2:1};
      });
      spec.bays=bays;openBays.clear();allDoors=false;selected=Math.min(selected,count-1);fields.bays.value=String(count);
      preset=key;syncBay();refresh();
    });
    trigger.dataset.wardrobePreset=key;presetTray.append(trigger);presetButtons.set(key,trigger);
  }
  for(const [key,caption] of [['width','sofaWidth'],['height','caseHeight'],['depth','sofaDepth']]){
    const input=field('dimensions',key,t(caption),'number',value=>{spec[key]=value*units[unit];preset='';});
    [input.min,input.max]=wardrobeLimits[key];input.step='any';input.required=true;input.setAttribute('aria-describedby',uid+'-status');input.value=spec[key];
  }
  const sizeSummary=node('h4','cad-wardrobe-size-title'),sizeValue=node('bdi');
  sizeSummary.append(node('span','',label('cabinet')),sizeValue);
  heightTray.after(sizeSummary,fields.width.parentElement,fields.depth.parentElement,fields.height.parentElement);
  function setBayCount(count){
    const old=spec.bays.length;openBays.clear();allDoors=false;
    if(count<old)spec.bays.length=count;
    else while(spec.bays.length<count)spec.bays.push({...defaultWardrobe().bays[0]});
    selected=Math.min(selected,count-1);preset='';syncBay();
  }
  const bayCount=field('dimensions','bays',t('caseBays'),'select',value=>setBayCount(Number(value)));
  range('bays').forEach(n=>choice(bayCount,n,n));bayCount.value=String(spec.bays.length);
  const back=field('dimensions','back',t('back'),'checkbox',value=>{spec.back=value;});back.checked=spec.back;
  const baySwitch=node('div','cad-wardrobe-bay-strip');
  baySwitch.setAttribute('role','group');baySwitch.setAttribute('aria-label',label('layout'));
  baySwitch.dataset.wardrobeBayStrip='';stage.append(baySwitch);
  const carousel=node('div','cad-wardrobe-modules'),moduleStrip=node('div','cad-wardrobe-module-strip'),moduleButtons=new Map();
  moduleStrip.dataset.wardrobeModuleStrip='';moduleStrip.setAttribute('role','group');moduleStrip.setAttribute('aria-label',label('layout'));
  carousel.append(moduleStrip);
  panels.get('layout').prepend(carousel);
  const copyBay=button(label('copyBay'),()=>{
    const from=spec.bays[selected],next=selected+1;if(next>=spec.bays.length)return;
    const bays=spec.bays.slice();
    bays[next]={...bays[next],shelves:from.shelves,drawers:from.drawers,rail:from.rail};
    try{buildWardrobe({...spec,bays},lang);}
    catch(error){if(!(error instanceof RangeError))throw error;status.textContent=label(error.code==='bayHeight'?'bayHeight':'size');return;}
    spec.bays=bays;chosenModel='';model.value='';preset='';selected=next;syncBay();refresh();
  });
  copyBay.dataset.wardrobeCopyBay='';panels.get('layout').append(copyBay);
  for(const layout of moduleLayouts){
    const trigger=button('',()=>{
      const bay={...spec.bays[selected],shelves:layout.shelves,drawers:layout.drawers,rail:layout.rail};
      const bays=spec.bays.slice();bays[selected]=bay;
      try{buildWardrobe({...spec,bays},lang);}
      catch(error){if(!(error instanceof RangeError))throw error;status.textContent=label(error.code==='bayHeight'?'bayHeight':'size');return;}
      spec.bays=bays;chosenModel='';model.value='';preset='';
      syncBay();refresh();
    });
    trigger.dataset.wardrobeModule=layout.id;
    trigger.append(moduleDiagram(layout),node('span','',label(layout.caption)));
    moduleButtons.set(layout.id,trigger);moduleStrip.append(trigger);
  }
  const modulePages=completePages(moduleStrip,carousel,Array.from(moduleButtons.values()),72,6,['modulePrev','moduleNext']);
  function completePages(rail,tools,cards,minWidth,maxCount,labels){
    let page=0,count=1,touch=null,swiped=false;
    const rtl=lang==='ar';
    const arrows=labels.map((key,i)=>{
      const step=i===0?-1:1;
      const control=button((rtl?-step:step)<0?'‹':'›',()=>move(page+step));
      control.title=label(key);control.setAttribute('aria-label',label(key));
      control.dataset.wardrobeModulePage=step<0?'prev':'next';
      return control;
    });
    tools.replaceChildren(arrows[0],rail,arrows[1]);
    function move(next,index){
      const last=Math.ceil(cards.length/count)-1;
      const old=cards.indexOf(document.activeElement);
      page=Math.max(0,Math.min(last,next));rail.dataset.page=String(page);
      const start=page*count,end=start+count;
      cards.forEach((card,i)=>{card.hidden=i<start||i>=end;});
      arrows[0].setAttribute('aria-disabled',String(page===0));
      arrows[1].setAttribute('aria-disabled',String(page===last));
      if(index!==undefined||old>=0&&cards[old].hidden){
        cards[Math.min(cards.length-1,index??start+old%count)].focus({preventScroll:true});
      }
    }
    function resize(){
      if(!rail.clientWidth)return;
      const oldStart=page*count;
      const focused=cards.indexOf(document.activeElement);
      const next=Math.max(1,Math.min(maxCount,Math.floor((rail.clientWidth+6)/(minWidth+6))));
      count=next;rail.style.setProperty('--ward-page-count',String(count));
      move(Math.floor((focused>=0?focused:oldStart)/count));
    }
    rail.addEventListener('keydown',event=>{
      const index=cards.indexOf(event.target.closest('button'));if(index<0)return;
      const keys={ArrowRight:index+(rtl?-1:1),ArrowLeft:index+(rtl?1:-1),PageUp:index-count,PageDown:index+count,Home:0,End:cards.length-1};
      if(!Object.hasOwn(keys,event.key))return;
      event.preventDefault();const target=Math.max(0,Math.min(cards.length-1,keys[event.key]));
      move(Math.floor(target/count),target);
    });
    rail.addEventListener('pointerdown',event=>{
      swiped=false;
      if(!event.isPrimary||event.pointerType==='mouse'){touch=null;return;}
      touch={id:event.pointerId,x:event.clientX,y:event.clientY};
    });
    rail.addEventListener('pointercancel',()=>{touch=null;});
    rail.addEventListener('pointerup',event=>{
      const start=touch;touch=null;if(start?.id!==event.pointerId)return;
      const dx=event.clientX-start.x,dy=event.clientY-start.y;
      if(Math.abs(dx)<40||Math.abs(dx)<1.5*Math.abs(dy))return;
      swiped=true;move(page+Math.sign(dx)*(rtl?1:-1));
    });
    rail.addEventListener('click',event=>{
      if(swiped&&event.detail){event.preventDefault();event.stopImmediatePropagation();swiped=false;}
    },true);
    const observer=new ResizeObserver(resize);observer.observe(rail);
    move(0);return {dispose(){observer.disconnect();}};
  }
  function syncModuleCards(){
    const bay=spec.bays[selected];
    for(const layout of moduleLayouts)moduleButtons.get(layout.id).setAttribute('aria-pressed',
      String(layout.shelves===bay.shelves&&layout.drawers===bay.drawers&&layout.rail===bay.rail));
  }
  function selectBay(value){
    const focusBay=baySwitch.contains(document.activeElement);
    selected=Number(value);syncBay();draw();
    if(focusBay)baySwitch.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    if(active==='hardware')showHardware();
  }
  field('layout','bay',label('bay'),'select',selectBay);
  field('hardware','hardwareBay',label('bay'),'select',selectBay);

  field('doors','doorBay',label('bay'),'select',selectBay);
  const leafSelector=field('doors','doorLeaves',label('doors'),'select',value=>{spec.bays[selected].doors=Number(value);fields.doors.value=value;preset='';});
  range('doors').forEach(n=>choice(leafSelector,n,format.format(n)));
  const leafFields=['leafLeft','leafRight'].map((key,i)=>{
    const input=field('doors',key,label(key),'select',value=>{
      const bay=spec.bays[selected],materials=Array.from({length:bay.doors},(_,n)=>bay.leafMaterials?.[n]||'wood');
      materials[i]=value;bay.leafMaterials=materials;
    });
    input.dataset.wardrobeLeafMaterial=String(i+1);
    for(const material of ['wood','aluminium','mirror'])choice(input,material,label(material));
    return input;
  });
  const led=field('review','led',label('led'),'checkbox',value=>{spec.led=value;});led.dataset.wardrobeLed='';
  function syncOptions(){
    const bay=spec.bays[selected];
    leafFields.forEach((input,i)=>{
      input.parentElement.hidden=i>=bay.doors;
      input.disabled=i>=bay.doors;
      input.previousElementSibling.textContent=label(bay.doors===1?'singleLeaf':i===0?'leafLeft':'leafRight');
      input.value=bay.leafMaterials?.[i]||'wood';
    });
    led.checked=Boolean(spec.led);
  }
  const changeBay=(key,value)=>{spec.bays[selected][key]=value;preset='';};
  numberSelect('weight',label('weight'),[.5,.75,1,1.25,1.5,1.75,2],value=>changeBay('weight',value));
  for(const key of ['shelves','drawers','doors'])numberSelect(key,label(key),range(key),value=>changeBay(key,value));
  field('layout','rail',label('rail'),'checkbox',value=>changeBay('rail',value));
  const inspectTools=node('div','cad-wardrobe-presets');
  for(const [key,caption] of [['doors','inspectDoors'],['drawers','inspectDrawers']]){
    const control=button(label(caption),()=>{
      if(key==='doors'){toggleDoorByTouch(selected);return;}
      inspection.drawers=!inspection.drawers;
      if(inspection.drawers)view=allDoors||openBays.has(selected)?'exterior':'interior';
      draw();
    });
    control.dataset.wardrobeInspect=key;
    inspectControls.set(key,control);inspectTools.append(control);
  }
  panels.get('layout').append(inspectTools);
  function syncBay(){
    inspection.drawers=false;
    for(const input of [fields.bay,fields.hardwareBay,fields.doorBay]){
      input.replaceChildren();spec.bays.forEach((_,i)=>choice(input,i,label('bay')+' '+format.format(i+1)));
      input.value=String(selected);
    }
    syncModuleCards();copyBay.disabled=selected+1>=spec.bays.length;
    // Mirrors the elevation. A wider compartment gets a wider hit target.
    baySwitch.replaceChildren();
    spec.bays.forEach((bay,i)=>{
      const control=button(format.format(i+1),()=>selectBay(i));
      control.dataset.wardrobeBay=String(i);control.style.flexGrow=String(bay.weight??1);
      control.setAttribute('aria-label',label('bay')+' '+format.format(i+1));
      control.setAttribute('aria-pressed',String(i===selected));baySwitch.append(control);
    });
    const weight=spec.bays[selected].weight??1;
    for(const opt of fields.weight.querySelectorAll('[data-custom]'))opt.remove();
    if(!Array.from(fields.weight.options).some(option=>option.value===String(weight))){
      choice(fields.weight,weight,format.format(weight));fields.weight.lastElementChild.dataset.custom='';
    }
    for(const key of ['weight','shelves','drawers','doors'])fields[key].value=String(spec.bays[selected][key]??1);
    syncOptions();fields.rail.checked=spec.bays[selected].rail;fields.doorLeaves.value=String(spec.bays[selected].doors);
  }
  const hardwarePanel=panels.get('hardware'),hardwareControls={};
  const joinery=field('hardware','joinery',label('joinery'),'select',value=>{spec.joinery=value;});
  joinery.dataset.wardrobeHardware='joinery';choice(joinery,'none',label('none'));choice(joinery,'minifix-15','Häfele Minifix 15');
  const edgeNote=node('p','cad-muted cad-wardrobe-edge-note',label('edgeSetup'));
  edgeNote.dataset.wardrobeEdgeSetup='';joinery.parentElement.after(edgeNote);edgeNote.hidden=true;
  const jointPilot=field('hardware','joineryPilotDepth',label('pilot'),'number',value=>{
    if(Number.isFinite(value))spec.joineryPilotDepth=value;else delete spec.joineryPilotDepth;
  });
  jointPilot.min='8';jointPilot.max='16';jointPilot.step='any';jointPilot.dataset.wardrobeJoineryPilot='';
  jointPilot.parentElement.hidden=true;
  for(const [key,id,caption] of [['hinge','blum-clip-110-inserta','Blum CLIP top BLUMOTION 110° INSERTA'],['runner','blum-230m4500','Blum STANDARD 230M4500 · 450 mm']]){
    const input=field('hardware',key,label(key),'select',value=>{
      const bay=spec.bays[selected];bay.hardware={...bay.hardware,[key]:value};preset='';
    });
    input.dataset.wardrobeHardware=key==='hinge'?'hinges':'runners';
    choice(input,'none',label('none'));choice(input,id,caption);hardwareControls[key]=input;
  }
  const pilotDepth=field('hardware','runnerPilotDepth',label('pilot'),'number',value=>{
    const bay=spec.bays[selected],h={...bay.hardware};
    if(Number.isFinite(value))h.runnerPilotDepth=value;else delete h.runnerPilotDepth;
    bay.hardware=h;
  });
  pilotDepth.min='1';pilotDepth.max='16';pilotDepth.step='any';
  const hardwareStatus=node('div','cad-wardrobe-hardware-status'),shopping=node('ul','cad-wardrobe-list');
  hardwareStatus.setAttribute('role','status');hardwareStatus.dataset.wardrobeHardwareStatus='';
  const hardwareParts=node('select'),drillLabel=node('label','cad-field'),drillView=node('div','cad-wardrobe-drill-view');
  drillLabel.append(node('span','',label('item')),hardwareParts);hardwareParts.dataset.wardrobeDrillPart='';
  const sourceLinks=node('details','cad-wardrobe-sources');
  const hardwareCnc=button(label('cut'),()=>{if(!hardware.issues.length&&parts.length)cut(parts);});
  hardwareCnc.dataset.cadAction='wardrobeHardwareCnc';
  hardwarePanel.append(hardwareStatus,shopping,drillLabel,drillView,sourceLinks,hardwareCnc);
  hardwareParts.onchange=()=>{drillGroup=hardwareParts.value;showHardware();};
  const issues={joineryPilotDepth:'minifixPilot',joineryStock:'minifixStock',mirrorDoor:'mirrorDoor',metalDoor:'metalDoor',hingeDrawer:'hingeDrawer',runnerPilotDepth:'pilotHint',hingeSize:'issueHinge',runnerDepth:'issueDepth',runnerDoor:'issueDoor',drillConflict:'issueConflict',noDoor:'issueMissing',noDrawer:'issueMissing'};
  function showHardware(){
    const bay=spec.bays[selected];
    for(const [key,input] of Object.entries(hardwareControls)){
      const selectedId=bay.hardware?.[key]||'none';
      input.value=selectedId;input.disabled=selectedId==='none'&&!(key==='hinge'?bay.doors:bay.drawers);
    }
    joinery.value=spec.joinery||'none';edgeNote.hidden=jointPilot.parentElement.hidden=joinery.value==='none';
    if(document.activeElement!==jointPilot)jointPilot.value=spec.joineryPilotDepth??'';
    pilotDepth.parentElement.hidden=bay.hardware?.runner!=='blum-230m4500';
    if(document.activeElement!==pilotDepth)pilotDepth.value=bay.hardware?.runnerPilotDepth??'';
    hardwareStatus.replaceChildren(...hardware.issues.map(issue=>node('p','',(issue.bay?label('bay')+' '+issue.bay+' · ':'')+label(issues[issue.code]||'issueGeneral'))));
    for(const entry of hardware.manual||[]){
      const key=typeof entry==='string'?entry:entry.code;
      const caption={runnerMemberFix:'runnerFix',runnerPilotDepth:'pilotHint',hingeWeight:'hingeWeight'}[key];
      if(caption)hardwareStatus.append(node('p','cad-muted',label(caption)));
    }
    shopping.replaceChildren(...hardware.items.map(item=>node('li','',item.code+' × '+format.format(item.quantity))));
    shopping.hidden=!hardware.items.length;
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
        for(const value of [part?.name||op.partId,op.edge==='yMin'?'Y−':'Y+',op.x,op.z,op.diameter,op.depth]){
          row.append(node('td','',typeof value==='number'?format.format(value):value));
        }
        table.append(row);
      }
      details.append(table);drillView.append(details);
    }
    sourceLinks.replaceChildren(node('summary','',label('sources')));
    for(const [i,url] of hardware.sources.entries()){
      const manufacturer=new URL(url).hostname.includes('hafele')?'Häfele':'Blum';
      const ref=node('a','cad-button',manufacturer+' · '+format.format(i+1));ref.href=url;ref.target='_blank';ref.rel='noopener noreferrer';sourceLinks.append(ref);
    }
    sourceLinks.hidden=!hardware.sources.length;hardwareCnc.disabled=!parts.length||!!hardware.issues.length;
  }
  const swatches=[];
  for(const key of ['interiorFinish','exteriorFinish']){
    const input=field('finishes',key,label(key),'select',value=>{spec[key]=value;});
    const finishes=node('div','cad-wardrobe-finish-palette');
    finishes.setAttribute('role','group');finishes.setAttribute('aria-label',label(key));
    for(const finish of wardrobeFinishes){
      const name=t(finishKeys[finish]||'material_'+finish);choice(input,finish,name);
      const chip=button(name,()=>{
        if(input.value===finish)return;
        input.value=finish;input.dispatchEvent(new Event('change',{bubbles:true}));
      });
      chip.classList.add('cad-wardrobe-chip');chip.dataset.wardrobeSurface=key;chip.dataset.wardrobeSwatch=finish;
      const sample=node('span','cad-wardrobe-chip-sample');sample.setAttribute('aria-hidden','true');
      chip.prepend(sample);finishes.append(chip);swatches.push(chip);
    }
    panels.get('finishes').append(finishes);
    input.value=spec[key];
  }
  const smartPalette=mountWardrobePalettes(panels.get('finishes'),{
    lang,getSpec:()=>spec,apply:(inside,outside)=>{
      spec.interiorFinish=inside;spec.exteriorFinish=outside;
      fields.interiorFinish.value=inside;fields.exteriorFinish.value=outside;
      chosenModel='';model.value='';refresh();
    }
  });
  const review=panels.get('review'),list=node('ul','cad-wardrobe-list');
  const fileActions=node('div','cad-wardrobe-files'), workshop=node('div','cad-wardrobe-files');
  const nameField=node('label','cad-field cad-wardrobe-name'),nameInput=node('input');
  nameInput.type='text';nameInput.maxLength=120;nameInput.dataset.wardrobeName='';
  nameField.append(node('span','',label('designName')),nameInput);
  const namedModel=()=>wardrobeModels.find(item=>item.id===chosenModel)?.name[lang]||label('title');
  const designName=()=>nameInput.value.trim()||namedModel();
  const nesting=button(label('cut'),()=>{if(parts.length)cut(parts);});
  const bundle=button(label('pack'),()=>{if(parts.length)pack(parts,spec,designName(),bundle);});
  nesting.dataset.cadAction='wardrobeCnc';bundle.dataset.cadAction='wardrobePack';
  workshop.append(nesting,bundle);review.append(nameField,fileActions,workshop,tabButtons.get('hardware'),list);
  function restoreSpec(saved){
    delete spec.joinery;delete spec.joineryPilotDepth;spec.led=false;Object.assign(spec,saved,{bays:saved.bays.map(bay=>({...bay}))});
    syncDimensions();for(const key of ['interiorFinish','exteriorFinish'])fields[key].value=spec[key];
    fields.bays.value=String(spec.bays.length);fields.back.checked=spec.back;
    selected=0;preset='';view='exterior';allDoors=false;openBays.clear();exploded=false;syncBay();frontCamera();session?.controller?.fit();refresh();
  }
  const fileTools=mountWardrobeFiles({host:fileActions,lang,getSpec:()=>spec,getName:designName,setName:name=>{nameInput.value=name||'';},
    isCurrent:()=>alive&&root.isConnected&&active==='review',
    restore:saved=>{chosenModel='';model.value='';restoreSpec(saved);}
  });
  function showReview(){
    const rows=parts.map(part=>{
      const row=node('li'),dims=core.size(part);
      row.append(node('span','',part.name),node('bdi','', [dims.width,dims.height,part.thickness].map(value=>format.format(value)).join(' × ')+' mm'));
      return row;
    });
    list.replaceChildren(...rows);
  }
  const actions=node('div','cad-wardrobe-actions'),status=node('p','cad-status');
  status.id=uid+'-status';status.setAttribute('role','status');
  const open=button(label('apply'),()=>{if(parts.length)apply(parts,designName());});
  open.classList.add('cad-primary');open.dataset.cadAction='applyWardrobe';
  const roomButton=room(()=>parts,label('room'),designName);actions.append(open,roomButton);
  fileActions.after(actions);controls.append(status);
  stage.append(galleryToggle);root.append(stage,controls);host.replaceChildren(root);
  function browseModels(){
    if(!alive)return;
    setMore(false);root.hidden=true;syncPerson();
    host.dataset.wardrobeScreen='showroom';showroom.show();
  }
  function enterEditor(){
    showroom.hide();root.hidden=false;hasDraft=true;host.dataset.wardrobeScreen='editor';
    adaptCamera();draw();galleryToggle.focus({preventScroll:true});
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(alive&&!root.hidden&&root.isConnected&&!attempted&&parts.length)startRealism();
    }));
  }
  const showroom=mountWardrobeShowroom(host,{lang,models:modelChoices,
    onDesign:(id,finish)=>{
      const entry=modelChoices.find(item=>item.id===id);if(!entry)return;
      const saved=structuredClone(entry.spec);if(wardrobeFinishes.includes(finish))saved.exteriorFinish=finish;
      chosenModel=id==='custom'?'':id;customDraft=null;model.value=chosenModel;nameInput.value='';
      selectStage('dimensions');restoreSpec(saved);
      const reveal=Math.min(1,spec.bays.length-1);if(spec.bays[reveal].doors)openBays.add(reveal);
      enterEditor();
    },onResume:enterEditor,getDraft:()=>hasDraft?{name:designName()}:null});
  const categoryBack=host.closest('.cad-category-page')?.querySelector('[data-cad-action=categoryBack]');
  categoryBack?.addEventListener('click',event=>{
    if(!root.hidden){event.preventDefault();event.stopImmediatePropagation();browseModels();}
  },{capture:true,signal:personLife.signal});
  function visibleParts(){
    let displayed=parts;
    for(const [index,bay] of spec.bays.entries()){
      const doors=bay.doors&&(allDoors||openBays.has(index));
      const drawers=selected===index&&inspection.drawers;
      if(doors||drawers)displayed=inspectBay(displayed,index,{doors,drawers});
    }
    return view==='exterior'?displayed:displayed.filter(part=>!/^bay-\d+-door-/.test(part.id));
  }
  function bayAtX(x){
    const uprights=parts.filter(p=>p.id.startsWith('upright-'));
    return spec.bays.findIndex((_,i)=>x>=uprights[i].pose.origin[0]&&x<=uprights[i+1].pose.origin[0]+uprights[i+1].thickness);
  }
  function toggleDoorByTouch(index){
    if(!Number.isInteger(index)||!spec.bays[index]?.doors)return;
    if(allDoors){
      for(const [i,bay] of spec.bays.entries())if(bay.doors)openBays.add(i);
      allDoors=false;
    }
    selected=index;syncBay();
    if(openBays.has(index))openBays.delete(index);else openBays.add(index);
    view='exterior';draw();if(active==='hardware')showHardware();
  }
  let touch=null;
  surface.addEventListener('pointerdown',event=>{
    if(event.target.closest('button')||!parts.length||exploded)return;
    if(touch){touch.cancelled=true;return;}
    touch={id:event.pointerId,x:event.clientX,y:event.clientY,start:performance.now(),cancelled:false};
  },true);
  surface.addEventListener('pointermove',event=>{
    if(touch?.id===event.pointerId&&Math.hypot(event.clientX-touch.x,event.clientY-touch.y)>7)touch.cancelled=true;
  },true);
  surface.addEventListener('pointercancel',()=>{touch=null;},true);
  surface.addEventListener('pointerup',event=>{
    const gesture=touch;touch=null;
    if(!gesture||gesture.cancelled||gesture.id!==event.pointerId||performance.now()-gesture.start>600||
      Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>7||!parts.length||exploded)return;
    let index=-1;
    if(elevation){
      const hit=document.elementFromPoint(event.clientX,event.clientY);
      const bay=hit?.closest('[data-bedroom-bay]');
      if(bay)index=Number(bay.dataset.bedroomBay);
      else{
        const matrix=svg.getScreenCTM(),scale=Number(svg.dataset.cadScale);
        if(matrix&&scale>0){
          const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
          const z=(Number(svg.dataset.cadBottom)-point.y)/scale;
          if(z>=0&&z<=spec.height)index=bayAtX((point.x-Number(svg.dataset.cadLeft))/scale);
        }
      }
    }else if(root.dataset.wardrobeRenderer==='realistic'){
      const viewer=session?.host.querySelector('model-viewer[data-state=ready]');
      if(person.enabled&&viewer?.materialFromPoint?.(event.clientX,event.clientY)?.name==='casual-walker.001')return;
      const hit=viewer?.positionAndNormalFromPoint(event.clientX,event.clientY);
      if(hit){
        const ranges=parts.map(core.assemblyXRange);
        const center=(Math.min(...ranges.map(r=>r[0]))+Math.max(...ranges.map(r=>r[1])))/2;
        index=bayAtX(hit.position.x*1000+center);
      }
    }else{
      const hit=preview.pickPart(event.clientX,event.clientY);
      if(hit){const bay=/^bay-(\d+)-/.exec(hit.id);index=bay?Number(bay[1])-1:bayAtX(hit.x);}
    }
    if(active==='layout'&&elevation&&spec.bays[index])selectBay(index);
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
    return visible.map((part,i)=>({...part,pose:{...part.pose,
      origin:part.pose.origin.map((x,axis)=>x+(centers[i][axis]-center[axis])*.55)}}));
  }
  function showRenderer(ready,message=''){
    root.dataset.wardrobeRenderer=ready?'realistic':'drawing';
    canvas.hidden=ready||elevation;lights.hidden=!ready||elevation;
    if(!ready&&alive&&drawingDirty)drawFast(visibleParts());
    if(session){
      session.host.inert=!ready||elevation;
      session.host.setAttribute('aria-hidden',String(!ready));
    }
    materialStatus.hidden=!message;materialStatus.textContent=message;
  }
  function stopRealism(message=''){
    person.enabled=person.playing=false;
    const old=session;
    session=null;lastPersonController=null;lastPersonState='';revision++;syncPerson();
    old?.controller?.destroy();old?.host.remove();
    realism.setAttribute('aria-pressed','false');showRenderer(false,message);
  }
  function syncMaterial(visible){
    const current=session,tick=++revision;
    if(!current?.controller)return;
    if(!visible.length){showRenderer(false);return;}
    Promise.resolve().then(()=>{
      if(alive&&session===current&&revision===tick)return current.controller.update(materialParts(visible));
    }).then(()=>{
      if(alive&&session===current&&revision===tick){
        if(!current.framed){current.framed=true;current.controller.zoom(1.15);}
        showRenderer(true);
      }
    }).catch(()=>{
      if(alive&&session===current&&revision===tick)stopRealism(label('fallback'));
    });
  }
  async function startRealism(){
    if(root.hidden)return;attempted=true;
    const mount=node('div','cad-wardrobe-material-view');
    mount.dataset.wardrobeMaterialView='';
    const current={host:mount,controller:null};session=current;
    surface.prepend(mount);showRenderer(false,label('loading'));realism.setAttribute('aria-pressed','true');
    mount.addEventListener('wardrobe-preview-error',()=>{
      if(alive&&session===current)stopRealism(label('fallback'));
    });
    try{
      const module=await import('./bedroom-realistic.mjs?v=537');
      if(!alive||session!==current)return;
      const renderer=await module.mountRealisticWardrobe(mount,core,lang);
      if(!alive||session!==current){renderer.destroy();return;}
      current.controller=renderer;renderer.setLighting(lighting);syncPerson();
      syncMaterial(visibleParts());
    }catch{if(alive&&session===current)stopRealism(label('fallback'));}
  }
  function syncDimensions(){
    for(const [key,caption] of [['width','sofaWidth'],['height','caseHeight'],['depth','sofaDepth']]){
      const input=fields[key],factor=units[unit];
      input.value=Number.isFinite(spec[key])?Number((spec[key]/factor).toFixed(unit==='in'?2:4)):'';
      [input.min,input.max]=wardrobeLimits[key].map(value=>value/factor);
      input.parentElement.querySelector('span').textContent=t(caption).replace(/mm|мм|مم/gi,unit);
    }
  }
  function drawFast(visible){
    drawingDirty=false;
    preview.setParts(visible,'full');preview.setSeparation(exploded?55:0);
  }
  function draw(){
    syncModuleCards();syncPerson();
    const openIndices=spec.bays.flatMap((bay,i)=>bay.doors&&(allDoors||openBays.has(i))?[i]:[]);
    root.dataset.wardrobeOpenBays=openIndices.join(',');
    root.dataset.wardrobeSelectedBay=String(selected);
    sizeValue.textContent=parts.length?[spec.width,spec.depth].map(n=>displayFormat.format(n/units[unit])).join(' × ')+' '+unit:'';
    toolButtons.get('units').textContent=unit.toUpperCase();toolButtons.get('units').setAttribute('aria-label',label('units')+' · '+unit.toUpperCase());
    for(const [key,pressed] of [['doors',allDoors],['dimensions',measured],['explode',exploded],['projection',elevation]])toolButtons.get(key).setAttribute('aria-pressed',String(pressed));
    if(openIndices.length&&!allDoors)toolButtons.get('doors').setAttribute('aria-pressed','mixed');
    svg.style.display=elevation?'block':'none';dimensionSvg.style.display=measured&&!elevation?'block':'none';
    svg.replaceChildren();dimensionSvg.replaceChildren();
    if(parts.length){
      const settings={width:spec.width,height:spec.height,depth:spec.depth,dimensions:measured,unit,lang,selectedBay:selected,measurementParts:parts};
      if(elevation){
        const front=visibleParts();
        drawWardrobeElevation(svg,materialParts(active==='layout'?front.filter(part=>!/^bay-\d+-door-/.test(part.id)):front),core,settings);
        const box=svg.viewBox.baseVal,scale=flatZoom*(exploded ? .64 : 1);
        const w=box.width/scale,h=box.height/scale;
        svg.setAttribute('viewBox',[(box.width-w)/2,(box.height-h)/2,w,h].join(' '));
      }
      else if(measured)drawWardrobeDimensions(dimensionSvg,settings);
    }
    root.dataset.wardrobeProjection=elevation?'2d':'3d';
    canvas.hidden=elevation||root.dataset.wardrobeRenderer==='realistic';
    if(session?.controller)session.host.inert=elevation||root.dataset.wardrobeRenderer!=='realistic';
    for(const [key,control] of inspectControls){
      control.disabled=!parts.length||spec.bays[selected][key]===0;
      if(key==='drawers'&&control.disabled)inspection.drawers=false;
      control.setAttribute('aria-pressed',String(key==='doors'?openIndices.includes(selected):inspection.drawers));
    }
    for(const [key,control] of views)control.setAttribute('aria-pressed',String(key===view));
    split.setAttribute('aria-pressed',String(exploded));
    const visible=visibleParts();
    if(canvas.hidden)drawingDirty=true;else drawFast(visible);
    if(session&&!elevation)syncMaterial(visible);
    realism.disabled=!parts.length&&!session;
  }
  function refresh(){
    smartPalette.sync();syncOptions();
    title.textContent=namedModel();nameInput.placeholder=title.textContent;
    for(const chip of swatches)chip.setAttribute('aria-pressed',String(spec[chip.dataset.wardrobeSurface]===chip.dataset.wardrobeSwatch));
    const dimensions=['width','height','depth'];
    for(const dim of dimensions){
      const [min,max]=wardrobeLimits[dim],n=spec[dim];
      fields[dim].setAttribute('aria-invalid',String(!Number.isFinite(n)||n<min||n>max));
    }
    for(const [key,control] of presetButtons){
      control.setAttribute('aria-pressed',String(preset===key));
      control.disabled=dimensions.some(dim=>fields[dim].getAttribute('aria-invalid')==='true');
    }
    try{
      parts=buildWardrobe(spec,lang);
      hardware=buildWardrobeHardware(spec,parts);
      fields.doorLeaves.value=String(spec.bays[selected].doors);
      for(const [key,control] of heightButtons)control.setAttribute('aria-pressed',String(key===String(spec.height)||key==='custom'&&![2000,2200].includes(spec.height)));
      const measures=dimensions.map(dim=>node('bdi','',label(dim)+' '+displayFormat.format(spec[dim]/units[unit])+' '+unit));
      summary.replaceChildren(measures[0],' × ',measures[1],' × ',measures[2],' · ',node('bdi','',t('parts')+' '+format.format(parts.length)));
      status.textContent='';
    }catch(error){
      if(!(error instanceof RangeError))throw error;
      parts=[];hardware=emptyPlan();summary.textContent='';status.textContent=label(['bayWidth','bayHeight'].includes(error.code)?error.code:'size');
    }
    nesting.disabled=bundle.disabled=open.disabled=!parts.length||hardware.issues.length>0;
    roomButton.disabled=!parts.length;
    if(hardware.issues.length)status.textContent=label(issues[hardware.issues[0].code]||'issueGeneral');
    if(active==='hardware')showHardware();
    if(active==='review')showReview();
    draw();
  }
  adaptCamera();showRenderer(false);syncBay();selectStage('dimensions');refresh();
  browseModels();
  return {destroy(){alive=false;personLife.abort();modulePages.dispose();showroom.destroy();delete host.dataset.wardrobeScreen;cameraLayout.disconnect();panelAnimation?.cancel?.();stopRealism();fileTools?.dispose?.();preview.destroy();root.remove();}};
}
