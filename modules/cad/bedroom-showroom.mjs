import {createWardrobeMotion,createWardrobeReveals} from './bedroom-motion.mjs?v=596';
import {wardrobeModels} from './bedroom-models.mjs?v=595';
import {defaultWardrobe} from './bedroom-wardrobe.mjs?v=595';
import {startWithFittedBack} from './bedroom-rebate.mjs?v=592';
import {mountWardrobeScrollTools} from './bedroom-scroll-tools.mjs?v=567';
import {cardElevationImage} from './bedroom-card-elevation.mjs?v=595';
import {shapeStarts} from './bedroom-shape-starts.mjs?v=595';
import {gridLayoutById} from './bedroom-module-library.mjs?v=555';
import {straightStarts} from './bedroom-straight-layouts.mjs?v=538';
import {wardrobePalettePair} from './bedroom-palettes.mjs?v=555';
import {cornerClearance} from './bedroom-corner.mjs?v=595';
const warmPalette=wardrobePalettePair('warm');
const finishes=[warmPalette.exteriorFinish,'matte-ivory','matte-rose','oak','turkish-walnut','american-walnut','smoked-walnut'];
export const wardrobeGalleryFinishes=Object.freeze(finishes);
export const wardrobeGalleryDefault=warmPalette.exteriorFinish;
const tones=['#b4a6a1','#e5e0d6','#d5c2bf','#b89875','#976b4e','#75583e','#77543e'];
const copy={
  title:['Wardrobe collection','موديلات خزائن الملابس','Gardırop modelleri','Collection de dressings','Коллекция шкафов'],
  photo:['Product photo','صورة الخزانة','Ürün fotoğrafı','Photo du meuble','Фото шкафа'],
  edit:['Design','صمّم','Tasarla','Configurer','Настроить'],
  left:['Rotate left','تدوير لليسار','Sola döndür','Tourner à gauche','Повернуть влево'],
  right:['Rotate right','تدوير لليمين','Sağa döndür','Tourner à droite','Повернуть вправо'],
  swipe:['Swipe to rotate','اسحب لتدوير الخزانة','Döndürmek için kaydır','Glissez pour tourner','Проведите для поворота'],
  plan:['Front elevation in cm','الواجهة الأمامية بالسنتيمتر','Önden görünüş (cm)','Élévation en cm','Вид спереди в см'],
  resume:['Continue editing','متابعة تصميمك','Tasarıma devam et','Reprendre le projet','Продолжить проект'],
  shades:[['Warm neutrals','درجات دافئة','Sıcak nötrler','Tons chauds','Тёплые тона'],['Ivory and oak','عاجي وبلوط','Fildişi ve meşe','Ivoire et chêne','Слоновая кость и дуб'],['Dusty rose','وردي مطفي','Pudra','Rose poudré','Пыльная роза'],['Oak','بلوط','Meşe','Chêne','Дуб'],['Turkish walnut','جوز تركي','Türk cevizi','Noyer turc','Турецкий орех'],['American walnut','جوز أمريكي','Amerikan cevizi','Noyer américain','Американский орех'],['Smoked walnut','جوز مدخّن','Füme ceviz','Noyer fumé','Дымчатый орех']],
  starter:['Studio wardrobe','خزانة الاستوديو','Stüdyo gardırop','Dressing studio','Студийный шкаф']
};
// The quick starts share outside dimensions with the gallery, but have their own interiors.
function gridBay(slug,doors,hingeSide){
  const {id:moduleLayout,shelves,drawers,rail}=gridLayoutById('grid-'+slug);
  return {weight:1,moduleLayout,shelves,drawers,doors,rail,...(hingeSide?{hingeSide}:{})};
}
const gridStarts=[
  {id:'linen',series:2,bays:[gridBay('hang-two',0)]},
  {id:'open',series:3,bays:[gridBay('four-shelves',1,'right')]},
  {id:'entry',series:4,bays:[gridBay('five-shelves',1,'right')]},
  {id:'display',series:5,bays:[gridBay('five-shelves',0),gridBay('four-shelves',0)]},
  {id:'twin',series:6,bays:[gridBay('hang-two',2),gridBay('double-hang',2)]},
  {id:'grid-7',model:'entry',series:7,width:590,height:2400,depth:690,bays:[gridBay('long-hang',1,'right')]}
];
export function quickWardrobeModels(models){
  const base=models.find(m=>m.id==='custom')||models[0];
  if(!base)return [];
  return [...gridStarts.flatMap(start=>{
    const model=models.find(m=>m.id===(start.model||start.id));if(!model)return [];
    const {width=model.spec.width,height=model.spec.height,depth=model.spec.depth}=start;
    return [{kind:'grid',id:start.id,model:model.id,title:'Grid '+start.series,spec:{...model.spec,width,height,depth,bays:start.bays}}];
  }),...straightStarts.map(({id,width,height,depth,bays})=>({kind:'straight',id,model:base.id,
    title:width/10+' cm'+(id.startsWith('v')?' '+id.toUpperCase():''),spec:{...base.spec,width,height,depth,bays}}))];
}
const modelNumbers={custom:'01','family-200':'02',twin:'03',linen:'04',open:'05',entry:'06',
  'compact-100':'07','everyday-150':'08','wall-260':'09','walkin-400':'10',display:'11',riwaq:'12'};
const shapeNumbers={'expand-core':'01','expand-custom':'02','corner-one':'03','corner-two':'04',
  'accordion-150':'05','accordion-200':'06','corner-accordion-four':'07','angled-left':'08','angled-right':'09',
  'attic-low-left':'10','attic-low-right':'11','attic-low-left-library':'12','attic-low-right-library':'13',
  'attic-low-left-dressing':'14','attic-low-right-dressing':'15','attic-low-back':'16','attic-low-front':'17'};
const catalogNames={
  grid:{
    linen:['Hanging & drawers','تعليق وأدراج','Askı ve çekmece','Penderie et tiroirs','Штанга и ящики'],
    open:['Tall shelves','رفوف عمودية','Yüksek raflar','Étagères hautes','Высокие полки'],
    entry:['Compact shelving','رفوف للمساحات الضيقة','Kompakt raflar','Étagères compactes','Компактные полки'],
    display:['Open shelving, double bay','رفوف مفتوحة بخانتين','Çift bölmeli açık raf','Étagères ouvertes doubles','Двойной открытый стеллаж'],
    twin:['Double wardrobe','خزانة تعليق مزدوجة','Çift gardırop','Dressing double','Двойная гардеробная'],
    'grid-7':['Long hanging','تعليق للملابس الطويلة','Uzun askı','Penderie longue','Для длинной одежды']
  },
  straight:{
    '25':['Slim shelf tower','عمود رفوف نحيف','İnce raf modülü','Colonne étroite','Узкая колонна'],
    '35':['Shelf tower','عمود رفوف','Raf sütunu','Colonne à étagères','Колонна с полками'],
    '50':['Hanging & shoe storage','تعليق ورف أحذية','Askı ve ayakkabılık','Penderie et chaussures','Штанга и полка для обуви'],
    v1:['Hanging & drawers','تعليق وأدراج','Askı ve çekmece','Penderie et tiroirs','Штанга и ящики'],
    v2:['Double hanging & drawers','تعليق مزدوج وأدراج','Çift askı ve çekmece','Double penderie et tiroirs','Две штанги и ящики'],
    v3:['Mixed storage','رفوف وتعليق قصير','Karma depolama','Rangement mixte','Смешанное хранение'],
    v4:['Double hanging & shoe shelves','خانتان للتعليق والأحذية','Çift askı ve ayakkabı rafı','Double penderie et chaussures','Две секции для одежды и обуви'],
    v5:['Hanging with shoe shelf','تعليق مع رف أحذية','Askı ve ayakkabı rafı','Penderie avec tablette à chaussures','Штанга с обувной полкой'],
    v6:['Double hanging rail','تعليق بمستويين','Çift askı rayı','Deux tringles','Две штанги']
  },
  shape:{
    'expand-core':['L-shaped wardrobe','خزانة زاوية بجناحين','L köşe gardırop','Dressing en L','Угловой шкаф L'],
    'expand-custom':['Asymmetric corner wardrobe','خزانة زاوية بجناح قصير','Kısa kollu köşe dolabı','Dressing d’angle asymétrique','Асимметричный угловой шкаф']
  }
};

export function wardrobeGalleryEntries(models){
  const mark=models.map(m=>({kind:'mark',id:m.id,model:m.id,code:'MK-'+(m.showroomNumber||modelNumbers[m.id]),names:m.name,spec:m.spec,signatureFinish:m.signatureFinish}));
  const quick=quickWardrobeModels(models).map(item=>({...item,code:item.kind==='grid'?'GR-'+item.title.slice(5).padStart(2,'0'):'ST-'+item.id.toUpperCase()}));
  const shapes=shapeStarts.map(start=>({kind:'shape',id:start.id,model:'custom',code:'SH-'+shapeNumbers[start.id],
    names:start.names,spec:start.create()}));
  return [...mark,...quick,...shapes];
}
export function wardrobeGallerySpec(entry,finish=entry.signatureFinish||wardrobeGalleryDefault){
  const palette=finish==='smoked-walnut'?wardrobePalettePair('smoked'):finish===wardrobeGalleryDefault?warmPalette:
    finish==='matte-ivory'?wardrobePalettePair('light'):
    {interiorFinish:finish==='oak'?'oak':'matte-ivory',exteriorFinish:finish};
  return {...entry.spec,...palette};
}
export function wardrobeCatalogModels(lang){
  const index=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
  const custom=['Custom measurements','مقاسات مخصّصة','Özel ölçüler','Sur mesure','Свои размеры'][index];
  const featured=['family-200','twin'];
  return [{id:'custom',name:{[lang]:custom},spec:startWithFittedBack(defaultWardrobe())},
    ...featured.map(id=>wardrobeModels.find(model=>model.id===id)).filter(Boolean),
    ...wardrobeModels.filter(model=>!featured.includes(model.id))];
}
const searchCopy={
  toggle:['Search & size','البحث والمقاسات','Arama ve ölçüler','Recherche et dimensions','Поиск и размеры'],
  name:['Name or model code','اسم الموديل أو رمزه','Model adı veya kodu','Nom ou code du modèle','Название или код модели'],
  max:['Maximum size (cm)','الحد الأقصى بالسنتيمتر','En fazla (cm)','Dimensions maximales (cm)','Максимальные размеры (см)'],
  width:['Width','العرض','Genişlik','Largeur','Ширина'],
  height:['Height','الارتفاع','Yükseklik','Hauteur','Высота'],
  depth:['Depth','العمق','Derinlik','Profondeur','Глубина'],
  footprint:['L footprint','مساحة الزاوية','L tabanı','Emprise en L','Габариты L'],
  note:['Body only, excluding door swing. For L shapes, enter both full wall lengths as width and depth.',
    'القياس للجسم دون مساحة فتح الأبواب. للزاوية أدخل طول الجدار الأول كعرض والثاني كعمق.',
    'Kapak açılımı hariçtir. L modellerde iki duvarın tam uzunluğunu genişlik ve derinlik olarak girin.',
    'Hors débattement des portes. En L, indiquez les longueurs totales des deux murs en largeur et profondeur.',
    'Без места для открывания дверей. Для угловых шкафов введите длины обеих стен как ширину и глубину.'],
  count:['Models','الموديلات','Modeller','Modèles','Модели'],
  reset:['Clear','مسح','Temizle','Effacer','Сбросить'],
  invalid:['Enter a positive size in cm.','أدخل قياسًا أكبر من صفر بالسنتيمتر.','Sıfırdan büyük bir ölçü girin (cm).','Indiquez une mesure positive en cm.','Введите размер больше нуля в см.'],
  empty:['No matches here. Try a shorter name or increase the limits.',
    'لا توجد نتائج ضمن هذه الفئة. جرّب جزءًا من الاسم أو زِد المقاسات.',
    'Bu grupta sonuç yok. Adı kısaltın veya ölçüleri artırın.',
    'Aucun résultat ici. Raccourcissez le nom ou augmentez les dimensions.',
    'Нет совпадений в этой группе. Сократите название или увеличьте размеры.']
};
// Use the outside wall spans from drawWardrobePlan, not the two module lengths.
export function wardrobeGalleryEnvelope({width,height,depth,returnWing}){
  const join=depth+cornerClearance;
  return returnWing?{width:width+join,height,depth:returnWing.width+join}:{width,height,depth};
}
function westernDigits(value){
  return value.replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)%16));
}
export function wardrobeGalleryTerm(value){
  return westernDigits(value.normalize('NFKD').toLowerCase()).replace(/ı/g,'i').replace(/[\p{M}\sـ-]/gu,'');
}
export function wardrobeGalleryLimit(value){
  const cm=westernDigits(value.trim()).replace(/[,٫]/g,'.');
  if(!cm)return Infinity;
  const mm=Number(cm)*10;
  return /^(?:\d+\.?\d*|\.\d+)$/.test(cm)&&Number.isFinite(mm)&&mm>0?mm:NaN;
}
function gallerySearch({el,glyph,index,lang,motion,update}){
  const t=key=>searchCopy[key][index],numbers=new Intl.NumberFormat(lang);
  const box=el('div','cad-wardrobe-catalog-search'),bar=el('div','cad-catalog-bar');
  const toggle=el('button'),reset=el('button'),count=el('span'),fields=el('div','cad-catalog-fields');
  const name=el('input'),limits=el('fieldset'),note=el('small','',t('note')),message=el('p');
  const dimensions=['width','height','depth'];
  toggle.type=reset.type='button';
  toggle.dataset.showroomSearch='';reset.dataset.showroomReset='';
  toggle.setAttribute('aria-expanded','false');
  toggle.append(glyph('search'),el('span','',t('toggle')),count,glyph('down'));
  count.setAttribute('role','status');count.setAttribute('aria-atomic','true');
  reset.append(glyph('clear'),t('reset'));reset.hidden=fields.hidden=message.hidden=true;
  fields.setAttribute('role','search');fields.setAttribute('aria-label',t('toggle'));
  name.type='search';name.dir='auto';name.placeholder=t('name');name.setAttribute('aria-label',t('name'));
  name.autocomplete='off';name.maxLength=80;name.enterKeyHint='done';name.spellcheck=false;
  limits.append(el('legend','',t('max')));
  const inputs=dimensions.map(key=>{
    const label=el('label','',t(key)),input=el('input');
    input.type='text';input.inputMode='decimal';input.dir='ltr';input.enterKeyHint='done';
    input.dataset.showroomLimit=key;input.maxLength=10;input.placeholder='—';
    label.append(input);limits.append(label);return input;
  });
  message.setAttribute('role','status');
  bar.append(toggle,reset);fields.append(name,limits,note);box.append(bar,fields,message);
  function disclose(open){
    fields.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
    if(open)motion.play(fields,{opacity:[.35,1],transform:['translateY(-5px)','translateY(0)']},{duration:250});
    else motion.stop(fields);
  }
  toggle.onclick=()=>disclose(fields.hidden);
  fields.onkeydown=event=>{
    if(event.isComposing||!['Escape','Enter'].includes(event.key))return;
    event.preventDefault();event.stopPropagation();
    if(event.key==='Enter'&&inputs.some(input=>input.getAttribute('aria-invalid')==='true'))return;
    disclose(false);toggle.focus({preventScroll:true});
  };
  fields.oninput=event=>{if(!event.isComposing)update();};
  fields.oncompositionend=update;
  reset.onclick=()=>{
    for(const input of [name,...inputs])input.value='';
    toggle.focus({preventScroll:true});update();
  };
  function filter(cards,metadata){
    const term=wardrobeGalleryTerm(name.value);
    const max=inputs.map(input=>{
      const mm=wardrobeGalleryLimit(input.value);
      input.setAttribute('aria-invalid',String(Number.isNaN(mm)));
      return mm;
    });
    const invalid=max.some(Number.isNaN);
    reset.hidden=!name.value&&max.every(mm=>mm===Infinity);
    const visible=cards.filter(card=>{
      const {words,size}=metadata.get(card);
      return words.some(word=>word.includes(term))&&dimensions.every((key,i)=>size[key]<=max[i]);
    });
    count.textContent=t('count')+' · '+numbers.format(visible.length);
    message.hidden=visible.length>0;
    message.textContent=invalid?t('invalid'):visible.length?'':t('empty');
    return visible;
  }
  return {box,filter};
}
export function mountWardrobeShowroom(host,{lang,core,models,onDesign,onResume,getDraft,onType}){
  const doc=host.ownerDocument,index=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
  const shell=el('div','cad-wardrobe-showroom-shell');
  const root=el('section','cad-wardrobe-showroom');root.dataset.wardrobeShowroom='';
  shell.append(root);
  const header=el('header'),title=el('h3','',copy.title[index]),resume=el('button','cad-button');
  resume.dataset.showroomResume='';resume.type='button';resume.onclick=onResume;header.append(title,resume);
  const typeLabel=['Wardrobe type','شكل الخزانة','Dolap tipi','Forme du dressing','Форма шкафа'][index];
  const type=el('button','cad-button',typeLabel);type.type='button';type.dataset.showroomType='';
  type.onclick=()=>onType(type);header.insertBefore(type,resume);
  const filterNames={
    all:['All','الكل','Tümü','Tout','Все'],mark:['Wardrobe sets','خزائن متكاملة','Gardırop takımları','Dressings complets','Готовые шкафы'],
    grid:['Storage modules','وحدات تخزين','Depolama modülleri','Modules de rangement','Секции хранения'],straight:['Linear units','وحدات خطية','Düz modüller','Modules droits','Линейные модули'],
    shape:['Special shapes','أشكال خاصة','Özel biçimler','Formes spéciales','Особые формы']
  };
  const paths={
    all:'M5 3h3q2 0 2 2v3q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM16 3h3q2 0 2 2v3q0 2-2 2h-3q-2 0-2-2V5q0-2 2-2ZM5 14h3q2 0 2 2v3q0 2-2 2H5q-2 0-2-2v-3q0-2 2-2ZM14 17.5h7M17.5 14v7',
    mark:'M4 20V4h16v16z M12 4v16 M9 12v3 M15 12v3',
    grid:'M4 3h16v18H4z M4 9h16 M4 15h16 M12 3v18',
    straight:'M3 6h18v12H3z M9 6v12 M15 6v12',shape:'M3 3h7v11h11v7H3z',
    ruler:'M3 7h18v10H3z M7 7v4 M11 7v3 M15 7v4 M18 7v3',
    edit:'M3 21l1-5L16 4q2-2 4 0t0 4L8 20zM14 6l4 4M3 6h6M6 3v6',
    type:'M4 4h7v9h9v7H4z',
    left:'M14 6l-6 6 6 6',right:'M10 6l6 6-6 6',
    'shape-straight':'M3 7h18v10H3z M9 7v10 M15 7v10',
    'shape-corner':'M3 4h7v10h11v6H3z M7 4v13h14',
    'shape-folding':'M3 7l5-3 5 4 5-4 3 3v11l-3-3-5 4-5-4-5 3z M8 4v11 M13 8v11 M18 4v11',
    'shape-attic':'M3 12l18-8v16H3z M9 10v10 M15 7v13',
    'shape-angled':'M3 6h12l6 6v7H3z M15 6v13 M3 12h12',
    resume:'M4 12a8 8 0 1 1 3 6m-3-6V5m0 7h7',
    down:'M6 9l6 6 6-6',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zM15 15l6 6',
    clear:'M6 6l12 12M18 6L6 18',
    plan:'M5 4h14v13H5zM9 4v13m0-8h10M5 20h14M5 19v2m14-2v2'
  };
  function glyph(key){
    const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),p=doc.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    p.setAttribute('d',paths[key]);svg.append(p);return svg;
  }
  const filters=el('div','cad-wardrobe-collection-filters');
  filters.setAttribute('role','group');filters.setAttribute('aria-label',copy.title[index]);
  const tools=el('div','cad-wardrobe-collection-tools');
  type.setAttribute('aria-label',typeLabel);type.title=typeLabel;type.replaceChildren(glyph('type'));tools.append(type,resume);
  const motion=createWardrobeMotion(doc),metadata=new WeakMap();
  motion.bind(shell);
  let collection=[];
  const search=gallerySearch({el,glyph,index,lang,motion,update:()=>{closeTurntable();dismissCue();applySearch();}});
  const deck=el('div','cad-wardrobe-showroom-grid');header.append(tools);root.append(header,filters,search.box,deck);
  const shapeOptions=[
    ['straight',['Straight','مستقيمة','Düz','Droite','Прямой'],'mark/custom'],
    ['corner',['Corner','زاوية','Köşe','En angle','Угловой'],'shape/expand-core'],
    ['folding',['Folding doors','أبواب قابلة للطي','Katlanır kapak','Portes pliantes','Складные двери'],'shape/accordion-150'],
    ['attic',['Sloped ceiling','سقف مائل للدوبلكس','Eğimli tavan','Sous pente','Под скатом'],'shape/attic-low-left'],
    ['angled',['Angled end','طرف جانبي مائل','Eğimli yan modül','Extrémité en biais','Скошенный торец'],'shape/angled-left']
  ];
  const allShapes=['All models','كل الموديلات','Tüm modeller','Tous les modèles','Все модели'];
  const shapeDescriptions={
    straight:['Along one wall','على جدار واحد','Tek duvar boyunca','Le long d’un mur','Вдоль одной стены'],
    corner:['Two adjoining walls','على جدارين متجاورين','İki bitişik duvar','Sur deux murs adjacents','Вдоль двух стен'],
    folding:['Doors fold to the side','تطوى الأبواب إلى الجانب','Kapaklar yana katlanır','Ouverture latérale pliante','Створки складываются вбок'],
    attic:['Fits a sloping roof','تتبع ميل السقف','Çatı eğimine uyar','Suit la pente du toit','Повторяет уклон кровли'],
    angled:['A tapered side panel','جانب مقصوص بزاوية','Açılı yan panel','Panneau latéral en biais','Боковина со скосом']
  };
  const chooseTitle=['Choose your wardrobe shape','اختر شكل خزانتك','Gardırop şeklini seçin','Choisissez la forme du dressing','Выберите форму шкафа'][index];
  const chooser=el('section','cad-wardrobe-shape-entry'),shapeHeading=el('h3','',chooseTitle);
  chooser.dataset.wardrobeShapeEntry='';chooser.setAttribute('aria-label',chooseTitle);shapeHeading.tabIndex=-1;
  const choices=el('div','cad-wardrobe-shape-choices');
  const showAll=el('button','cad-button',allShapes[index]);showAll.type='button';showAll.dataset.shapeBrowse='all';
  chooser.append(shapeHeading,choices,showAll);header.after(chooser);
  const changeShape=el('button','cad-button');changeShape.type='button';changeShape.dataset.wardrobeChooseShape='';
  tools.prepend(changeShape);
  let selectedShape='',lastShape='';
  const cards=[];
  let turntable=null;
  let rotationCue=null,cueTimer=0,cueShown=false;
  function dismissCue(){clearTimeout(cueTimer);rotationCue?.remove();rotationCue=null;}
  function showCue(card){
    if(cueShown||root.hidden||deck.hidden||card.hidden)return;
    const stage=card.querySelector('.cad-wardrobe-product-stage:not([data-elevation])');
    if(!stage)return;
    cueShown=true;rotationCue=el('span','cad-showroom-rotate-cue');
    rotationCue.setAttribute('aria-hidden','true');
    const icon=el('bdi','','↔');rotationCue.append(icon,doc.createTextNode(copy.swipe[index]));
    stage.append(rotationCue);
    motion.play(icon,{transform:['translateX(0)','translateX(-5px)','translateX(5px)','translateX(0)']},{duration:650});
    cueTimer=setTimeout(dismissCue,3600);
  }
  function closeTurntable(){
    if(!turntable)return;
    const {mount,controller,frame}=turntable;turntable=null;
    cancelAnimationFrame(frame);controller?.destroy();mount.remove();
  }
  function rotate(item,entry,delta){
    if(item.stage.hasAttribute('data-elevation'))return;
    dismissCue();
    if(turntable?.item!==item){
      closeTurntable();
      const mount=el('span','cad-showroom-turntable');mount.dataset.showroomTurntable='';
      mount.setAttribute('aria-hidden','true');mount.inert=true;item.stage.insertBefore(mount,item.stage.lastChild);
      turntable={item,entry,mount,angle:155,revision:0,frame:0};
      updateTurntable(turntable);
    }
    const view=turntable;view.angle=(view.angle+delta)%360;
    if(!view.frame)view.frame=requestAnimationFrame(()=>{view.frame=0;orient(view);});
  }
  function orient(view){
    if(turntable!==view||!view.viewer)return;
    view.viewer.cameraOrbit=view.angle+'deg 77deg auto';
    view.viewer.jumpCameraToGoal();
  }
  async function updateTurntable(view){
    const revision=++view.revision;
    try{
      const [{mountRealisticWardrobe},{buildConfiguredWardrobe}]=await Promise.all([
        import('./bedroom-realistic.mjs?v=596'),import('./bedroom-corner.mjs?v=595')
      ]);
      if(turntable!==view||revision!==view.revision)return;
      view.controller??=mountRealisticWardrobe(view.mount,core,lang);
      const spec=wardrobeGallerySpec(view.entry,view.item.card.dataset.showroomFinish);
      await view.controller.update(buildConfiguredWardrobe(spec,lang));
      if(turntable!==view||revision!==view.revision)return;
      view.viewer=view.mount.querySelector('model-viewer[data-state=ready]');
      if(!view.viewer){closeTurntable();return;}
      view.viewer.removeAttribute('camera-controls');view.viewer.tabIndex=-1;
      orient(view);view.mount.dataset.ready='';
    }catch{if(turntable===view&&revision===view.revision)closeTurntable();}
  }
  function attachRotation(item,entry){
    const {stage,card}=item;
    const tools=el('span','cad-showroom-rotate-tools');
    for(const [direction,step] of [['left',-30],['right',30]]){
      const b=el('button');b.type='button';b.dataset.showroomRotate=direction;
      b.title=copy[direction][index];b.setAttribute('aria-label',b.title+' · '+entry.code);
      b.append(glyph(direction));b.onclick=()=>rotate(item,entry,step);tools.append(b);
    }
    const degrees=el('bdi','cad-showroom-rotate-angle','360°');degrees.setAttribute('aria-hidden','true');tools.append(degrees);
    card.append(tools);item.rotationTools=tools;
    let gesture=null;
    stage.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||stage.hasAttribute('data-elevation')){gesture=null;return;}
      gesture={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,active:false};
    });
    stage.addEventListener('pointermove',e=>{
      if(!gesture||gesture.id!==e.pointerId)return;
      const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
      if(!gesture.active){
        if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){gesture=null;return;}
        if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.3)return;
        gesture.active=true;stage.setPointerCapture(e.pointerId);
      }
      rotate(item,entry,(e.clientX-gesture.last)*.6);gesture.last=e.clientX;
    });
    stage.addEventListener('pointerup',()=>{gesture=null;});
    stage.addEventListener('pointercancel',()=>{gesture=null;});
    stage.addEventListener('lostpointercapture',()=>{gesture=null;});
    card.addEventListener('keydown',e=>{
      if(!tools.hidden&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
        e.preventDefault();rotate(item,entry,e.key==='ArrowLeft'?-30:30);
      }
    });
  }
  function chooseShape(key){
    closeTurntable();
    selectedShape=key;root.dataset.galleryShape=key;if(key)lastShape=key;
    const picking=!key;chooser.hidden=!picking;deck.hidden=picking;filters.hidden=picking;changeShape.hidden=picking;
    search.box.hidden=picking;
    const current=shapeOptions.find(row=>row[0]===key);
    const caption=current?.[1][index]||allShapes[index];
    changeShape.replaceChildren(glyph(current?'shape-'+key:'all'),el('span','',caption),glyph('down'));
    changeShape.title=chooseTitle+' · '+caption;changeShape.setAttribute('aria-label',changeShape.title);
    if(!picking){selectFilter('all');changeShape.focus({preventScroll:true});}
    else{
      root.scrollTop=0;
      for(const card of chooser.querySelectorAll('[data-shape-browse]')){
        if(card.dataset.shapeBrowse===lastShape)card.setAttribute('aria-current','true');else card.removeAttribute('aria-current');
      }
      if(chooser.isConnected){
        shapeHeading.focus({preventScroll:true});
        animateChoices();
      }
    }
  }
  for(const [key,names,path] of shapeOptions){
    const b=el('button','cad-button'),img=el('img');b.type='button';b.dataset.shapeBrowse=key;
    img.alt='';img.decoding='async';img.width=800;img.height=560;
    img.loading=choices.childElementCount<2?'eager':'lazy';
    img.src=asset('wardrobes/gallery-'+path.replace('/','-')+'-matte-greige.webp?v=550');
    const media=el('span','cad-shape-image'),caption=el('span','cad-shape-caption');
    const descriptor=shapeDescriptions[key][index],text=el('span','cad-shape-label');
    text.append(el('strong','',names[index]),el('small','',descriptor));
    const symbol=glyph('shape-'+key);symbol.classList.add('cad-shape-diagram');
    media.append(img);caption.append(symbol,text);b.append(media,caption);
    b.setAttribute('aria-label',names[index]);b.setAttribute('aria-description',descriptor);
    b.onclick=()=>chooseShape(key);choices.append(b);
  }
  const modelCount=el('bdi','cad-shape-total');
  showAll.replaceChildren(glyph('all'),el('span','',allShapes[index]),modelCount,glyph(lang==='ar'?'left':'right'));
  showAll.onclick=()=>chooseShape('all');changeShape.onclick=()=>chooseShape('');
  const featured=['mark/custom','shape/expand-core','mark/riwaq','grid/twin','mark/family-200','shape/accordion-150','straight/25'];
  const families={mark:0,grid:1,straight:2,shape:3};
  function rank(card){
    const index=featured.indexOf(card.dataset.showroomFamily+'/'+card.dataset.showroomId);
    return index<0?featured.length:index;
  }
  function compareModels(a,b){
    return families[a.dataset.showroomFamily]-families[b.dataset.showroomFamily]||
      Number(a.dataset.showroomWidth)-Number(b.dataset.showroomWidth)||
      a.dataset.showroomCode.localeCompare(b.dataset.showroomCode);
  }
  // Live changes only toggle visibility. Keep photos, finishes, 2D state and focus.
  function applySearch(){
    const shown=new Set(search.filter(collection,metadata));
    for(const card of collection){
      const hide=!shown.has(card);
      if(card.hidden!==hide)card.hidden=hide;
    }
  }
  function selectFilter(kind){
    closeTurntable();
    buildProductCards();
    const initial=deck.childElementCount===0;
    let visibleImages=0;
    const order=kind==='all'?(a,b)=>rank(a)-rank(b)||compareModels(a,b):compareModels;
    const eligible=cards.filter(card=>selectedShape==='all'||card.dataset.shapeGroups.split(' ').includes(selectedShape));
    const familiesInShape=new Set(eligible.map(card=>card.dataset.showroomFamily));
    const visible=eligible.filter(card=>kind==='all'||kind===card.dataset.showroomFamily).sort(order);
    const displayed=new Set(visible);
    dismissCue();
    for(const chip of filters.children){
      const group=chip.dataset.showroomFilter;
      chip.hidden=group!=='all'&&!familiesInShape.has(group);
      chip.setAttribute('aria-pressed',String(group===kind));
    }
    for(const card of cards)card.hidden=!displayed.has(card);
    let next=deck.firstElementChild;
    for(const card of visible){
      if(initial&&visibleImages++<2)card.querySelector('img').loading='eager';
      // Leave filtered cards in place and skip them when ordering visible cards.
      while(next?.hidden)next=next.nextElementSibling;
      if(card===next)next=next.nextElementSibling;
      else deck.insertBefore(card,next);
    }
    if(initial)deck.append(...cards.filter(card=>card.hidden));
    collection=visible;
    applySearch();
    root.scrollTo({top:0,behavior:'instant'});
    captions.replace(visible.map(card=>card.querySelector('.cad-wardrobe-product-info')));
    motion.play(filters.querySelector('[aria-pressed=true] svg'),{transform:['scale(.7)','scale(1.08)','scale(1)']});
  }
  for(const [kind,names] of Object.entries(filterNames)){
    const chip=el('button','cad-wardrobe-collection-chip');chip.type='button';chip.dataset.showroomFilter=kind;
    chip.append(glyph(kind),doc.createTextNode(names[index]));
    chip.onclick=()=>{
      if(chip.getAttribute('aria-pressed')!=='true')selectFilter(kind);
    };
    filters.append(chip);
  }
  function asset(path){return new URL('../../assets/cad-home/'+path,import.meta.url).href;}
  const preloaded=new Set();let warming=false;
  function warm(url){
    if(warming||preloaded.size>=5||preloaded.has(url)||doc.defaultView.navigator.connection?.saveData)return;
    warming=true;preloaded.add(url);
    const img=new doc.defaultView.Image();img.fetchPriority='low';
    img.onload=img.onerror=()=>{warming=false;};img.src=url;
  }
  const captions=createWardrobeReveals(root,header,motion);
  function animateChoices(){
    captions.replace([shapeHeading,...choices.querySelectorAll('.cad-shape-caption'),showAll.querySelector('span')]);
  }
  root.addEventListener('pointerdown',dismissCue,{passive:true});
  root.addEventListener('keydown',dismissCue);
  const reveal=new IntersectionObserver(entries=>{
    for(const item of entries)if(item.isIntersecting){
      showCue(item.target);
      reveal.unobserve(item.target);
    }
  },{root,threshold:.2});
  function product({kind,id,code},label,spec){
    const card=el('article','cad-wardrobe-product');card.dataset.showroomFamily=kind;card.dataset.showroomId=id;card.dataset.showroomCode=code;
    card.dataset.showroomWidth=String(spec.width);
    const design=el('button','cad-wardrobe-product-open');design.type='button';
    const photo=el('img','cad-wardrobe-product-photo');photo.alt='';photo.draggable=false;photo.width=1600;photo.height=1120;photo.decoding='async';photo.loading='lazy';
    const stage=el('span','cad-wardrobe-product-stage'),modelCode=el('span','cad-wardrobe-product-code'),codeText=el('bdi','',code);
    const previousPhoto=el('span','cad-wardrobe-previous-photo');previousPhoto.hidden=true;previousPhoto.setAttribute('aria-hidden','true');
    codeText.dir='ltr';modelCode.append(codeText);
    stage.append(photo,previousPhoto,modelCode);
    const caption=el('span','cad-wardrobe-product-caption'),name=el('bdi','cad-wardrobe-product-name',label);name.dir='auto';
    const info=el('span','cad-wardrobe-product-info');
    design.classList.add('cad-wardrobe-product-action');
    design.append(glyph('edit'),doc.createTextNode(copy.edit[index]));
    const measure=el('span','cad-wardrobe-product-measure'),size=el('bdi');
    const primary=spec.width/10+(spec.returnWing?'+'+spec.returnWing.width/10:'');
    size.dir='ltr';size.append(doc.createTextNode(primary+' × '+spec.height/10+' × '),el('span','cad-wardrobe-depth',spec.depth/10+' cm'));
    measure.append(glyph('ruler'),size);info.append(name,measure);caption.append(info,design);
    if(spec.returnWing){
      const footprint=wardrobeGalleryEnvelope(spec);
      const line=el('span','cad-wardrobe-product-measure',searchCopy.footprint[index]);
      const spans=el('bdi','',footprint.width/10+' × '+footprint.depth/10+' cm');
      spans.dir='ltr';line.append(spans);info.append(line);
    }
    design.setAttribute('aria-label',copy.edit[index]+' · '+label+' · '+code+' · '+size.textContent);
    const plan=el('button','cad-wardrobe-product-plan');plan.type='button';plan.dataset.showroomPlan=id;
    plan.setAttribute('aria-pressed','false');const planLabel=copy.plan[index]+' · '+label;plan.title=planLabel;plan.setAttribute('aria-label',planLabel);
    plan.append(glyph('plan'),el('bdi','','2D'));
    card.append(stage,caption,plan);cards.push(card);reveal.observe(card);return {card,design,plan,photo,previousPhoto,size,stage};
  }
  function finishOptions(product,initial){
    const {card,photo,previousPhoto}=product,{showroomFamily,showroomId}=card.dataset;
    const address=(key,large=false)=>asset('wardrobes/'+(large?'hd/':'')+'gallery-'+showroomFamily+'-'+showroomId+'-'+key+'.webp?v=550');
    const shades=el('div','cad-wardrobe-product-shades'),label=el('span','cad-wardrobe-product-finish');
    shades.setAttribute('role','group');shades.setAttribute('aria-label',product.design.getAttribute('aria-label'));
    function useSource(img,key){
      img.sizes='(max-width: 559px) 100vw, (max-width: 900px) 50vw, (max-width: 1160px) 33vw, 25vw';
      img.srcset=address(key)+' 800w, '+address(key,true)+' 1600w';
      img.src=address(key);
    }
    function setChoice(key){
      card.dataset.showroomFinish=key;
      if(turntable?.item===product)updateTurntable(turntable);
      label.textContent=copy.shades[finishes.indexOf(key)][index];product.refreshElevation?.(key);
      for(const option of shades.children)option.setAttribute('aria-pressed',String(option.dataset.showroomSwatch===key));
    }
    let request=0;
    async function choose(key){
      if(card.dataset.showroomFinish===key)return;
      setChoice(key);
      const turn=++request;
      const next=new doc.defaultView.Image();useSource(next,key);
      try{await next.decode();}catch{
        if(turn===request)setChoice(card.dataset.showroomRendered||initial);
        return;
      }
      if(turn!==request||!root.isConnected)return;
      motion.stop(previousPhoto);
      const old=photo.complete&&photo.naturalWidth?photo.currentSrc:'';
      useSource(photo,key);
      if(old&&!root.hidden&&motion.enabled()){
        previousPhoto.style.backgroundImage='url("'+old+'")';
        previousPhoto.hidden=false;
      }
      try{await photo.decode();}catch{
        if(turn===request){
          const restored=card.dataset.showroomRendered||initial;
          useSource(photo,restored);setChoice(restored);
          previousPhoto.hidden=true;previousPhoto.style.backgroundImage='';
        }
        return;
      }
      if(!photo.currentSrc.includes('-'+key+'.webp'))return;
      card.dataset.showroomRendered=key;
      if(!previousPhoto.hidden)motion.play(previousPhoto,{opacity:[1,0]},{
        duration:240,done(){previousPhoto.hidden=true;previousPhoto.style.backgroundImage='';}
      });
    }
    finishes.forEach((key,k)=>{
      const b=el('button');b.type='button';b.dataset.showroomSwatch=key;b.setAttribute('aria-label',copy.shades[k][index]);
      b.title=copy.shades[k][index];b.style.setProperty('--wardrobe-swatch',tones[k]);
      b.onfocus=()=>{if(b.matches(':focus-visible')&&key!==card.dataset.showroomFinish)warm(address(key));};
      b.onpointerenter=event=>{if(event.pointerType==='mouse'&&key!==card.dataset.showroomFinish)warm(address(key));};
      b.onclick=()=>choose(key);shades.append(b);
    });
    const options=el('div','cad-wardrobe-product-options');
    options.append(label,shades);card.append(options);
    setChoice(initial);useSource(photo,initial);card.dataset.showroomRendered=initial;
    return ()=>card.dataset.showroomFinish;
  }
  const entries=wardrobeGalleryEntries(models);
  function buildProductCards(){
    if(cards.length)return;
    for(const entry of entries){
      const {kind,id,model}=entry;
      const baseLabel=kind==='mark'?(id==='custom'?copy.starter[index]:(entry.names[lang]||entry.names.en)):
        kind==='shape'?entry.names[index]:entry.title;
      const subtitle=catalogNames[kind]?.[id]?.[index];
      const title=subtitle||baseLabel;
      const item=product(entry,title,entry.spec),{card,design,plan,size}=item,finish=finishOptions(item,entry.signatureFinish||wardrobeGalleryDefault);
      metadata.set(card,{words:[title,baseLabel,entry.code].map(wardrobeGalleryTerm),size:wardrobeGalleryEnvelope(entry.spec)});
      attachRotation(item,entry);
      design.dataset[{mark:'showroomDesign',grid:'showroomQuick',straight:'showroomStraight',shape:'showroomShape'}[kind]]=id;
      const groups=[id.startsWith('attic-')?'attic':entry.spec.endAngle?'angled':entry.spec.returnWing?'corner':'straight'];
      if([...entry.spec.bays,...(entry.spec.returnWing?.bays||[])].some(bay=>bay.doorMotion==='bifold'))groups.push('folding');
      card.dataset.shapeGroups=groups.join(' ');
      if(kind==='mark')card.dataset.showroomModel=id;
      const name=kind==='grid'?title+' · '+size.textContent:kind==='straight'?baseLabel:title;
      design.onclick=()=>onDesign(model,finish(),{kind,photoUrl:
        item.photo.currentSrc.includes('-'+finish()+'.webp')?item.photo.currentSrc:
        asset('wardrobes/gallery-'+kind+'-'+id+'-'+finish()+'.webp?v=550'),spec:wardrobeGallerySpec(entry,finish()),name,
        entryView:kind==='grid'&&id==='twin'?'grid6':undefined},design);
      let drawing=null;
      item.refreshElevation=key=>{
        if(!drawing)return;
        drawing.src=cardElevationImage(wardrobeGallerySpec(entry,key),core,lang);
      };
      plan.onclick=()=>{
        if(turntable?.item===item)closeTurntable();
        if(drawing){
          drawing.remove();drawing=null;
          delete item.stage.dataset.elevation;
        }else{
          drawing=el('img','cad-wardrobe-card-elevation');
          drawing.alt=copy.plan[index]+' · '+title+' · '+size.textContent;drawing.draggable=false;
          item.refreshElevation(finish());item.stage.dataset.elevation='';item.stage.prepend(drawing);
        }
        plan.setAttribute('aria-pressed',String(!!drawing));
        item.rotationTools.hidden=!!drawing;
        const label=(drawing?copy.photo[index]:copy.plan[index])+' · '+title;
        plan.title=label;plan.setAttribute('aria-label',label);plan.lastChild.textContent=drawing?'3D':'2D';
      };
    }
  }
  modelCount.textContent=new Intl.NumberFormat(lang).format(entries.length);
  chooseShape('');
  host.append(shell);let previous=null,scrollTop=0;
  const galleryScroll=mountWardrobeScrollTools(tools,lang,'gallery',header);
  galleryScroll.bind(root);
  root.addEventListener('click',event=>{
    const trigger=event.target.closest('button');if(trigger)previous=trigger;
  },true);
  function show(){
    const draft=getDraft?.();shell.hidden=false;root.hidden=false;resume.hidden=!draft;
    const resumeLabel=copy.resume[index]+(draft?.name?' · '+draft.name:'');
    resume.setAttribute('aria-label',resumeLabel);resume.title=resumeLabel;resume.replaceChildren(glyph('resume'));
    root.scrollTop=scrollTop;previous?.focus({preventScroll:true});
    if(!chooser.hidden)animateChoices();
    else{
      captions.resume();
      motion.play(changeShape.querySelector('svg'),{transform:['scale(.78)','scale(1)'],opacity:[.45,1]});
    }
  }
  function hide(){
    dismissCue();closeTurntable();scrollTop=root.scrollTop;shell.hidden=true;root.hidden=true;captions.pause();motion.stopAll();
  }
  function back(){
    if(!selectedShape)return false;
    chooseShape('');
    return true;
  }
  show();return {show,hide,back,destroy(){dismissCue();closeTurntable();reveal.disconnect();captions.destroy();galleryScroll.destroy();motion.destroy();shell.remove();}};
}
