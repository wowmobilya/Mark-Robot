import {cardElevationImage} from './bedroom-card-elevation.mjs?v=551';
import {shapeStarts} from './bedroom-shape-starts.mjs?v=551';
import {gridLayoutById} from './bedroom-module-library.mjs?v=551';
import {straightStarts} from './bedroom-straight-layouts.mjs?v=538';
import {wardrobePalettePair} from './bedroom-palettes.mjs?v=551';
const warmPalette=wardrobePalettePair('warm');
const finishes=[warmPalette.exteriorFinish,'matte-ivory','matte-rose','oak','turkish-walnut','american-walnut','smoked-walnut'];
export const wardrobeGalleryFinishes=Object.freeze(finishes);
export const wardrobeGalleryDefault=warmPalette.exteriorFinish;
const tones=['#b4a6a1','#e5e0d6','#d5c2bf','#b89875','#976b4e','#75583e','#77543e'];
const copy={
  title:['Wardrobe collection','موديلات خزائن الملابس','Gardırop modelleri','Collection de dressings','Коллекция шкафов'],
  photo:['Product photo','صورة الخزانة','Ürün fotoğrafı','Photo du meuble','Фото шкафа'],
  edit:['Design','صمّم','Tasarla','Configurer','Настроить'],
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
  'accordion-150':'05','accordion-200':'06','corner-accordion-four':'07','angled-left':'08','angled-right':'09'};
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
  const mark=models.map(m=>({kind:'mark',id:m.id,model:m.id,code:'MK-'+modelNumbers[m.id],names:m.name,spec:m.spec,signatureFinish:m.signatureFinish}));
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
export function mountWardrobeShowroom(host,{lang,core,models,onDesign,onResume,getDraft,typeLabel,onType}){
  const doc=host.ownerDocument,index=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
  const root=el('section','cad-wardrobe-showroom');root.dataset.wardrobeShowroom='';
  const header=el('header'),title=el('h3','',copy.title[index]),resume=el('button','cad-button');
  resume.dataset.showroomResume='';resume.type='button';resume.onclick=onResume;header.append(title,resume);
  const type=el('button','cad-button',typeLabel);type.type='button';type.dataset.showroomType='';
  type.onclick=()=>onType(type);header.insertBefore(type,resume);
  const filterNames={
    all:['All','الكل','Tümü','Tout','Все'],mark:['Mark','مارك','Mark','Mark','Mark'],
    grid:['Grid','Grid','Grid','Grid','Grid'],straight:['Straight','مستقيمة','Düz','Droits','Прямые'],
    shape:['Corner & folding','زوايا وطيّ','Köşe ve katlanır','Angles et pliants','Угловые и складные']
  };
  const paths={
    all:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    mark:'M4 20V4h16v16z M12 4v16 M9 12v3 M15 12v3',
    grid:'M4 3h16v18H4z M4 9h16 M4 15h16 M12 3v18',
    straight:'M3 6h18v12H3z M9 6v12 M15 6v12',shape:'M3 3h7v11h11v7H3z',
    ruler:'M3 7h18v10H3z M7 7v4 M11 7v3 M15 7v4 M18 7v3',
    edit:'M4 20h4L20 8l-4-4L4 16zM13 7l4 4',
    type:'M4 4h7v9h9v7H4z',
    resume:'M4 12a8 8 0 1 1 3 6m-3-6V5m0 7h7',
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
  const deck=el('div','cad-wardrobe-showroom-grid');header.append(filters,tools);root.append(header,deck);
  const cards=[];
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
  function selectFilter(kind){
    const initial=deck.childElementCount===0;
    const order=kind==='all'?(a,b)=>rank(a)-rank(b)||compareModels(a,b):compareModels;
    for(const chip of filters.children)chip.setAttribute('aria-pressed',String(chip.dataset.showroomFilter===kind));
    cards.sort(order).forEach((card,index)=>{
      card.hidden=kind!=='all'&&kind!==card.dataset.showroomFamily;
      if(initial&&index<2)card.querySelector('img').loading='eager';
      deck.append(card);
    });
    root.scrollTop=0;
  }
  for(const [kind,names] of Object.entries(filterNames)){
    const chip=el('button','cad-wardrobe-collection-chip');chip.type='button';chip.dataset.showroomFilter=kind;
    chip.append(glyph(kind),doc.createTextNode(names[index]));chip.onclick=()=>selectFilter(kind);filters.append(chip);
  }
  function asset(path){return new URL('../../assets/cad-home/'+path,import.meta.url).href;}
  const preloaded=new Set();let warming=false;
  function warm(url){
    if(warming||preloaded.size>=5||preloaded.has(url)||doc.defaultView.navigator.connection?.saveData)return;
    warming=true;preloaded.add(url);
    const img=new doc.defaultView.Image();img.fetchPriority='low';
    img.onload=img.onerror=()=>{warming=false;};img.src=url;
  }
  const motion=doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)'),running=new Map();
  function motionAvailable(){
    return !motion.matches&&doc.documentElement.dataset.wfMotion!=='reduced'&&doc.defaultView.Motion?.animate;
  }
  function stopMotion(element){
    const run=running.get(element);if(!run)return;
    running.delete(element);run.animation.cancel();run.done?.();
  }
  function animate(element,frames,done){
    stopMotion(element);
    if(!motionAvailable()){done?.();return;}
    const animation=doc.defaultView.Motion.animate(element,frames,{duration:.17,ease:[.18,.72,.28,1]});
    const run={animation,done};running.set(element,run);
    const finish=()=>{if(running.get(element)===run){running.delete(element);done?.();}};
    animation.finished.then(finish,finish);
  }
  function stopAllMotion(){
    for(const element of running.keys())stopMotion(element);
  }
  const motionLife=new AbortController();
  motion.addEventListener('change',()=>{if(motion.matches)stopAllMotion();},{signal:motionLife.signal});
  const reveal=new IntersectionObserver(entries=>{
    for(const item of entries)if(item.isIntersecting){
      reveal.unobserve(item.target);
      const photo=item.target.querySelector('img');
      photo.decode().then(()=>{
        if(!root.hidden)animate(photo,{opacity:[.72,1],transform:['translateY(3px)','translateY(0)']});
      },()=>{});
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
    const info=el('span','cad-wardrobe-product-info'),action=el('span','cad-wardrobe-product-action');
    action.append(glyph('edit'),doc.createTextNode(copy.edit[index]));
    const measure=el('span','cad-wardrobe-product-measure'),size=el('bdi');
    const primary=spec.width/10+(spec.returnWing?'+'+spec.returnWing.width/10:'');
    size.dir='ltr';size.append(doc.createTextNode(primary+' × '+spec.height/10+' × '),el('span','cad-wardrobe-depth',spec.depth/10+' cm'));
    measure.append(glyph('ruler'),size);info.append(name,measure);caption.append(info,action);
    design.setAttribute('aria-label',copy.edit[index]+' · '+label+' · '+code+' · '+size.textContent);
    const plan=el('button','cad-wardrobe-product-plan');plan.type='button';plan.dataset.showroomPlan=id;
    plan.setAttribute('aria-pressed','false');const planLabel=copy.plan[index]+' · '+label;plan.title=planLabel;plan.setAttribute('aria-label',planLabel);
    plan.append(glyph('plan'),el('bdi','','2D'));
    design.append(stage,caption);card.append(design,plan);cards.push(card);reveal.observe(card);return {card,design,plan,photo,previousPhoto,size,stage};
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
      stopMotion(photo);stopMotion(previousPhoto);
      const old=photo.complete&&photo.naturalWidth?photo.currentSrc:'';
      useSource(photo,key);
      if(old&&!root.hidden&&motionAvailable()){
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
      if(!previousPhoto.hidden)animate(previousPhoto,{opacity:[1,0]},()=>{previousPhoto.hidden=true;previousPhoto.style.backgroundImage='';});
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
  for(const entry of wardrobeGalleryEntries(models)){
    const {kind,id,model}=entry;
    const baseLabel=kind==='mark'?(id==='custom'?copy.starter[index]:(entry.names[lang]||entry.names.en)):
      kind==='shape'?entry.names[index]:entry.title;
    const subtitle=catalogNames[kind]?.[id]?.[index];
    const title=kind==='grid'?baseLabel+' · '+subtitle:subtitle||baseLabel;
    const item=product(entry,title,entry.spec),{card,design,plan,size}=item,finish=finishOptions(item,entry.signatureFinish||wardrobeGalleryDefault);
    design.dataset[{mark:'showroomDesign',grid:'showroomQuick',straight:'showroomStraight',shape:'showroomShape'}[kind]]=id;
    if(kind==='mark')card.dataset.showroomModel=id;
    const name=kind==='grid'?baseLabel+' · '+size.textContent:baseLabel;
    design.onclick=()=>onDesign(model,finish(),{kind,spec:wardrobeGallerySpec(entry,finish()),name,
      entryView:kind==='grid'&&id==='twin'?'grid6':undefined});
    let drawing=null;
    item.refreshElevation=key=>{
      if(!drawing)return;
      drawing.src=cardElevationImage(wardrobeGallerySpec(entry,key),core,lang);
    };
    plan.onclick=()=>{
      if(drawing){
        drawing.remove();drawing=null;
        delete item.stage.dataset.elevation;design.prepend(item.stage);
      }else{
        drawing=el('img','cad-wardrobe-card-elevation');
        drawing.alt=copy.plan[index]+' · '+title+' · '+size.textContent;drawing.draggable=false;
        item.refreshElevation(finish());item.stage.dataset.elevation='';item.stage.prepend(drawing);
        card.insertBefore(item.stage,design);
      }
      plan.setAttribute('aria-pressed',String(!!drawing));
      const label=(drawing?copy.photo[index]:copy.plan[index])+' · '+title;
      plan.title=label;plan.setAttribute('aria-label',label);plan.lastChild.textContent=drawing?'3D':'2D';
    };
  }
  selectFilter('all');
  host.append(root);let previous=null,scrollTop=0;
  root.addEventListener('click',event=>{
    const trigger=event.target.closest('button');if(trigger)previous=trigger;
  },true);
  function show(){
    const draft=getDraft?.();root.hidden=false;resume.hidden=!draft;
    const resumeLabel=copy.resume[index]+(draft?.name?' · '+draft.name:'');
    resume.setAttribute('aria-label',resumeLabel);resume.title=resumeLabel;resume.replaceChildren(glyph('resume'));
    root.scrollTop=scrollTop;previous?.focus({preventScroll:true});
  }
  function hide(){
    scrollTop=root.scrollTop;root.hidden=true;stopAllMotion();
  }
  show();return {show,hide,destroy(){reveal.disconnect();motionLife.abort();stopAllMotion();root.remove();}};
}
