const phrases={
  title:['Board and fitting guide','دليل سماكة الخشب والوصلات','Levha ve bağlantı rehberi','Épaisseur et assemblage','Толщина и соединения'],
  help:['Compare a measured panel with the fitting it needs.','اختر سماكة اللوح التي قستها لتعرف طقم الوصلات المناسب.','Ölçtüğünüz levhaya uygun bağlantıyı karşılaştırın.','Comparez l’épaisseur mesurée et les fixations compatibles.','Сопоставьте измеренную толщину с подходящим крепежом.'],
  active:['Current cabinet stock','سماكة جسم الخزانة الحالية','Mevcut gövde kalınlığı','Épaisseur du caisson actuel','Толщина текущего корпуса'],
  reference:['Reference only','مرجع للورشة','Atölye referansı','Référence pour l’atelier','Справка для мастерской'],
  source:['Manufacturer drawing','رسم الشركة المصنّعة','Üretici çizimi','Plan du fabricant','Чертёж производителя'],
  12:['Häfele Minifix 12 example. Ø12 housing and 9.5 mm pocket depth, with its own mating bolt.','مثال Häfele Minifix 12. كامة Ø12 وجيب 9.5 مم مع برغي الطقم المطابق.','Häfele Minifix 12 örneği. Ø12 gövde, 9,5 mm yuva ve eşleşen mil.','Exemple Häfele Minifix 12. Boîtier Ø12, logement de 9,5 mm et goujon assorti.','Пример Häfele Minifix 12. Корпус Ø12, глубина 9,5 мм и соответствующий шток.'],
  16:['SAMET specifies the 12 mm Samfix housing for boards from 16 mm. Use the matching bolt and supplier drawing.','تحدد SAMET كامة Samfix بارتفاع 12 مم للوح ابتداءً من 16 مم. استعمل البرغي المطابق ورسم المورد.','SAMET, 16 mm ve üzeri levhalar için 12 mm Samfix gövde belirtir. Uygun mil ve üretici çizimi kullanılmalıdır.','SAMET spécifie un boîtier Samfix de 12 mm pour les panneaux dès 16 mm. Utilisez le goujon et le plan associés.','SAMET указывает корпус Samfix 12 мм для плит от 16 мм. Используйте совместимый шток и чертёж.'],
  18:['The current Zikon cabinet uses a Ø15 × 13.5 mm cam pocket and an Ø8 × 10 mm seat for the matching plastic sleeve.','خزانة Zikon الحالية تستخدم جيب كامة Ø15 × 13.5 مم وتجويف Ø8 × 10 مم للجلبة البلاستيكية المطابقة.','Mevcut Zikon dolabında Ø15 × 13,5 mm gövde yuvası ve uygun plastik dübel için Ø8 × 10 mm yuva kullanılır.','Le caisson Zikon actuel utilise un logement de came Ø15 × 13,5 mm et un siège Ø8 × 10 mm pour la douille plastique associée.','В корпусе Zikon используется гнездо Ø15 × 13,5 мм и посадка Ø8 × 10 мм для совместимой втулки.'],
  25:['Choose a fitting rated for the measured stock and use its own drilling template. The Zikon table’s 25 mm base is a separate joint.','اختر طقماً مخصصاً لسماكة اللوح واتبع قالب حفره. قاعدة طاولة Zikon بسمك 25 مم لها وصلة مختلفة.','Ölçülen kalınlığa uygun bağlantının kendi delik şablonunu kullanın. Zikon sehpanın 25 mm tabanı ayrı bir bağlantıdır.','Choisissez une ferrure prévue pour l’épaisseur mesurée. Le socle Zikon de 25 mm utilise une autre liaison.','Подберите крепёж по измеренной толщине. Столешница Zikon с основанием 25 мм использует другое соединение.']
};
const profiles=[
  {mm:12,bore:9.5,source:'https://www.hafele.com.cn/en/product/connector-housing-haefele-minifix-12-zinc-alloy-with-rim/P-00861330/'},
  {mm:16,bore:0,source:'https://www.samet.com.tr/tr-TR/services/'},
  {mm:18,bore:13.5},
  {mm:25,bore:0,source:'https://files.hafele.co.uk/catalogfiles/www/14CFC294.pdf'}
];
const ns='http://www.w3.org/2000/svg';
function section(doc,{mm,bore}){
  const add=(name,properties)=>{
    const el=doc.createElementNS(ns,name);
    for(const [key,value] of Object.entries(properties))el.setAttribute(key,String(value));
    return el;
  };
  const svg=add('svg',{viewBox:'0 0 74 42','aria-hidden':'true'});
  const y=7,height=mm*1.03,bottom=y+height;
  svg.append(add('rect',{x:9,y,width:47,height,rx:2,fill:'var(--cad-selection)',stroke:'currentColor','stroke-width':1.1}));
  if(bore)svg.append(add('path',{d:'M23 '+y+'v'+(bore*1.03)+'h13V'+y,fill:'var(--cad-surface,#fff)',stroke:'var(--cad-accent)','stroke-width':1.2}));
  svg.append(add('path',{d:'M62 '+y+'V'+bottom+' M59 '+y+'h6 M59 '+bottom+'h6',fill:'none',stroke:'currentColor','stroke-width':1.1}));
  return svg;
}

export function wardrobeStockGuide({node,button,icon,lang,stock}){
  const language=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
  const label=key=>phrases[key][language];
  const guide=node('details','cad-wardrobe-door-section cad-wardrobe-assist');
  guide.dataset.wardrobeStockGuide='';
  const summary=node('summary','',label('title'));
  summary.prepend(icon);
  const body=node('div','cad-wardrobe-assist-body');
  const row=node('div','cad-wardrobe-stock-options');
  row.setAttribute('role','group');row.setAttribute('aria-label',label('title'));
  const info=node('div','cad-wardrobe-stock-info');
  info.setAttribute('aria-live','polite');
  const status=node('strong'),description=node('p','cad-wardrobe-light-hint'),source=node('a','cad-button',label('source'));
  source.target='_blank';source.rel='noopener noreferrer';
  info.append(status,description,source);
  const select=profile=>{
    for(const [mm,control] of cards)control.setAttribute('aria-pressed',String(profile.mm===mm));
    status.textContent=label(stock()===profile.mm?'active':'reference');
    description.textContent=label(profile.mm);
    source.hidden=!profile.source;
    if(profile.source)source.href=profile.source;else source.removeAttribute('href');
  };
  const cards=new Map(profiles.map(profile=>{
    const name=profile.mm+' mm',control=button('',()=>select(profile));
    control.dataset.wardrobeStockMeasure=String(profile.mm);
    control.append(section(guide.ownerDocument,profile),node('bdi','',name));
    row.append(control);
    return [profile.mm,control];
  }));
  body.append(node('p','cad-wardrobe-light-hint',label('help')),row,info);
  guide.append(summary,body);
  select(profiles.find(profile=>profile.mm===stock())||profiles[2]);
  return guide;
}

const fittings={
  title:['Door and shelf fittings','اختيار مفصلات الأبواب ومساند الرف','Kapak menteşeleri ve raf tutucular','Charnières et supports d’étagère','Петли и опоры полок'],
  timber:['Standard wood door','باب خشبي عادي','Standart ahşap kapak','Porte en bois standard','Обычная деревянная дверь'],
  glazed:['Glass or aluminium frame','باب زجاج أو إطار ألمنيوم','Cam veya alüminyum çerçeveli kapak','Porte vitrée ou cadre aluminium','Стекло или алюминиевая рама'],
  folding:['Folding doors','أبواب قابلة للطي','Katlanır kapak','Portes pliantes','Складные двери'],
  shelf:['Fixed or removable shelf','رف ثابت أو قابل للفك','Sabit veya sökülebilir raf','Étagère fixe ou amovible','Стационарная или съёмная полка'],
  timberText:['Choose CLIP top BLUMOTION INSERTA 110° for supported timber doors. The selected leaf and divider position determine the hardware and quantity.','اختر CLIP top BLUMOTION INSERTA ‏110° للضلفة الخشبية المتوافقة. يتحدد العدد ونوع المفصلة من الضلفة ومكان تركيبها.','Uygun ahşap kapak için CLIP top BLUMOTION INSERTA 110° seçin. Adet ve menteşe tipi kapağa ve dikme konumuna göre belirlenir.','Choisissez CLIP top BLUMOTION INSERTA 110° pour les portes bois compatibles. Le nombre et le type dépendent du vantail et du montant.','Для подходящих деревянных дверей выберите CLIP top BLUMOTION INSERTA 110°. Тип и количество зависят от створки и стойки.'],
  glazedText:['Check the opening angle, frame profile and exact hinge before drilling. Blum lists separate aluminium and CRISTALLO glass fittings.','تحقق من زاوية الفتح ومقطع الإطار ورقم المفصلة قبل الحفر. تعرض Blum مفصلات منفصلة لإطار الألمنيوم وللزجاج CRISTALLO.','Delmeden önce açıyı, çerçeve profilini ve menteşe kodunu doğrulayın. Blum alüminyum ve CRISTALLO cam için ayrı ürünler sunar.','Vérifiez l’angle, le profil et la référence avant perçage. Blum propose des ferrures séparées pour aluminium et verre CRISTALLO.','Перед сверлением сверьте угол, профиль рамы и артикул. У Blum отдельные петли для алюминия и стекла CRISTALLO.'],
  foldingText:['Use the paired hinge set for the folding leaf and its corner angle. Check the door swing against the adjoining wall.','استخدم طقم الطي المطابق للضلفتين وزاوية الركن. افحص مسار الباب أمام الجدار المجاور.','Kapak çiftine ve köşe açısına uygun katlanır seti seçin. Kapak hareketini komşu duvarla kontrol edin.','Choisissez le kit adapté aux vantaux et à l’angle du meuble. Vérifiez le débattement devant le mur.','Выберите комплект под пару дверей и угол. Проверьте ход створок у соседней стены.'],
  shelfText:['Zikon can clamp a fixed shelf if enabled. For a removable 18 mm shelf, Mesan lists separate front and rear clips with Ø5 pins. Follow that fitting’s template.','يمكن تفعيل وصلات Zikon للرف الثابت عند الحاجة. للرف القابل للفك بسماكة 18 مم، تعرض Mesan ملازم أمامية وخلفية بدبابيس Ø5. اتبع قالب القطعة الفعلية.','Gerekirse sabit raf için Zikon bağlantısı açılabilir. Sökülebilir 18 mm raf için Mesan Ø5 pimli ön ve arka tutucular sunar. Kendi şablonunu kullanın.','Activez Zikon pour une tablette fixe. Pour une tablette amovible de 18 mm, Mesan propose des clips avant et arrière à tige Ø5. Suivez leur gabarit.','Для фиксированной полки можно включить Zikon. Для съёмной полки 18 мм Mesan предлагает передние и задние фиксаторы со штифтом Ø5. Используйте их шаблон.']
};

export function wardrobeFittingGuide({node,icon,lang}){
  const language=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang)),label=key=>fittings[key][language];
  const guide=node('details','cad-wardrobe-door-section cad-wardrobe-assist');
  guide.dataset.wardrobeFittingGuide='';
  const summary=node('summary','',label('title'));summary.prepend(icon);
  const body=node('div','cad-wardrobe-assist-body');
  const sources=[
    ['timber','Blum','https://www.blum.com/tr/tr/products/hingesystems/clip-top-blumotion/assembly/'],
    ['glazed','Blum','https://publications.blum.com/2024/catalogue/tr/74/'],
    ['folding','SAMET','https://www.samet.com.tr/tr-TR/services/'],
    ['shelf','Mesan','https://www.mesan.com.tr/Products/Detail?catId=26&culture=tr&id=297']
  ];
  for(const [key,name,url] of sources){
    const section=node('section','cad-wardrobe-stock-info');
    const link=node('a','cad-button',name);
    link.href=url;link.rel='noopener noreferrer';link.target='_blank';
    section.append(node('strong','',label(key)),node('p','cad-wardrobe-light-hint',label(key+'Text')),link);
    body.append(section);
  }
  guide.append(summary,body);
  return guide;
}
