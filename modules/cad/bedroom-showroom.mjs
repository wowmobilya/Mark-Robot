import {shapeStarts} from './bedroom-shape-starts.mjs?v=538';
import {gridLayoutById} from './bedroom-module-library.mjs?v=538';
import {straightStarts} from './bedroom-straight-layouts.mjs?v=538';
const finishes=['matte-greige','matte-ivory','matte-rose','matte-sage','oak','american-walnut'];
export const wardrobeGalleryFinishes=Object.freeze(finishes);
export const wardrobeGalleryDefault='matte-ivory';
const tones=['#b4a6a1','#e5e0d6','#d5c2bf','#becac5','#b89875','#75583e'];
const copy={
  title:['Wardrobe collection','موديلات خزائن الملابس','Gardırop modelleri','Collection de dressings','Коллекция шкафов'],
  edit:['Design','صمّم','Tasarla','Configurer','Настроить'],
  resume:['Continue editing','متابعة تصميمك','Tasarıma devam et','Reprendre le projet','Продолжить проект'],
  shades:[['Warm greige','غريج دافئ','Sıcak grej','Grège chaud','Серо-бежевый'],['Ivory','عاجي','Fildişi','Ivoire','Слоновая кость'],['Dusty rose','وردي مطفي','Pudra','Rose poudré','Пыльная роза'],['Sage','أخضر مريمي','Adaçayı','Sauge','Шалфей'],['Oak','بلوط','Meşe','Chêne','Дуб'],['American walnut','جوز أمريكي','Amerikan cevizi','Noyer américain','Американский орех']],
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
  'compact-100':'07','everyday-150':'08','wall-260':'09','walkin-400':'10',display:'11'};
const shapeNumbers={'expand-core':'01','expand-custom':'02','corner-one':'03','corner-two':'04',
  'accordion-150':'05','accordion-200':'06','corner-accordion-four':'07','angled-left':'08','angled-right':'09'};

export function wardrobeGalleryEntries(models){
  const mark=models.map(m=>({kind:'mark',id:m.id,model:m.id,code:'MK-'+modelNumbers[m.id],names:m.name,spec:m.spec}));
  const quick=quickWardrobeModels(models).map(item=>({...item,code:item.kind==='grid'?'GR-'+item.title.slice(5).padStart(2,'0'):'ST-'+item.id.toUpperCase()}));
  const shapes=shapeStarts.map(start=>({kind:'shape',id:start.id,model:'custom',code:'SH-'+shapeNumbers[start.id],
    names:start.names,spec:start.create()}));
  return [...mark,...quick,...shapes];
}
export function wardrobeGallerySpec(entry,finish=wardrobeGalleryDefault){
  return {...entry.spec,interiorFinish:wardrobeGalleryDefault,exteriorFinish:finish};
}
export function mountWardrobeShowroom(host,{lang,models,onDesign,onResume,getDraft,typeLabel,onType}){
  const doc=host.ownerDocument,index=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
  const root=el('section','cad-wardrobe-showroom');root.dataset.wardrobeShowroom='';
  const header=el('header'),title=el('h3','',copy.title[index]),resume=el('button','cad-button');
  resume.dataset.showroomResume='';resume.type='button';resume.onclick=onResume;header.append(title,resume);
  const type=el('button','cad-button',typeLabel);type.type='button';type.dataset.showroomType='';
  type.onclick=()=>onType(type);header.insertBefore(type,resume);
  const filterNames={
    all:['All','الكل','Tümü','Tout','Все'],mark:['Mark','مارك','Mark','Mark','Mark'],
    grid:['Grid','Grid','Grid','Grid','Grid'],straight:['Straight','مستقيم','Düz','Droit','Прямые'],
    shape:['Corner & folding','زاوية وطيّ','Köşe ve katlanır','Angle et pliant','Угол и складные']
  };
  const paths={
    all:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    mark:'M4 20V4h16v16z M12 4v16 M9 12v3 M15 12v3',
    grid:'M4 3h16v18H4z M4 9h16 M4 15h16 M12 3v18',
    straight:'M3 6h18v12H3z M9 6v12 M15 6v12',shape:'M3 3h7v11h11v7H3z',
    ruler:'M3 7h18v10H3z M7 7v4 M11 7v3 M15 7v4 M18 7v3',
    edit:'M4 20h4L20 8l-4-4L4 16zM13 7l4 4',
    type:'M4 4h7v9h9v7H4z',
    resume:'M4 12a8 8 0 1 1 3 6m-3-6V5m0 7h7'
  };
  function glyph(key){
    const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),p=doc.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    p.setAttribute('d',paths[key]);svg.append(p);return svg;
  }
  const filters=el('div','cad-wardrobe-collection-filters');
  filters.setAttribute('role','group');filters.setAttribute('aria-label',copy.title[index]);
  const tools=el('div','cad-wardrobe-collection-tools');
  type.prepend(glyph('type'));tools.append(type,resume);
  const deck=el('div','cad-wardrobe-showroom-grid');header.append(filters,tools);root.append(header,deck);
  const cards=[];
  const featured=['mark/custom','shape/expand-core','grid/twin','mark/family-200','shape/accordion-150','straight/25'];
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
  const motion=doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)'),running=new WeakMap();
  function previewMotion(photo){
    running.get(photo)?.cancel();
    if(motion.matches||doc.documentElement.dataset.wfMotion==='reduced'||!doc.defaultView.Motion?.animate)return;
    const animation=doc.defaultView.Motion.animate(photo,
      {opacity:[.55,1],transform:['translateY(7px) scale(1.018)','translateY(0) scale(1)']},
      {duration:.24,ease:[.18,.72,.28,1]});
    running.set(photo,animation);
  }
  const reveal=new IntersectionObserver(entries=>{
    for(const item of entries)if(item.isIntersecting){
      reveal.unobserve(item.target);
      const photo=item.target.querySelector('img');photo.dataset.studioShown='true';
      if(photo.complete&&photo.naturalWidth)previewMotion(photo);
    }
  },{root,threshold:.2});
  function product({kind,id,code},label,spec){
    const card=el('article','cad-wardrobe-product');card.dataset.showroomFamily=kind;card.dataset.showroomId=id;card.dataset.showroomCode=code;
    card.dataset.showroomWidth=String(spec.width);
    const design=el('button','cad-wardrobe-product-open');design.type='button';
    const photo=el('img','cad-wardrobe-product-photo');photo.alt='';photo.draggable=false;photo.width=520;photo.height=378;photo.decoding='async';photo.loading='lazy';
    const stage=el('span','cad-wardrobe-product-stage'),modelCode=el('bdi','cad-wardrobe-product-code',code);
    modelCode.dir='ltr';
    stage.append(photo,modelCode);
    photo.addEventListener('load',()=>{if(photo.dataset.studioShown)previewMotion(photo);});
    const caption=el('span','cad-wardrobe-product-caption'),name=el('bdi','cad-wardrobe-product-name',label);name.dir='auto';
    const info=el('span','cad-wardrobe-product-info'),action=el('span','cad-wardrobe-product-action');
    action.append(glyph('edit'),doc.createTextNode(copy.edit[index]));
    const measure=el('span','cad-wardrobe-product-measure'),size=el('bdi');
    const primary=spec.width/10+(spec.returnWing?'+'+spec.returnWing.width/10:'');
    size.dir='ltr';size.append(doc.createTextNode(primary+' × '+spec.height/10+' × '),el('span','cad-wardrobe-depth',spec.depth/10+' cm'));
    measure.append(glyph('ruler'),size);info.append(name,measure);caption.append(info,action);
    design.setAttribute('aria-label',copy.edit[index]+' · '+label+' · '+code+' · '+size.textContent);
    design.append(stage,caption);card.append(design);cards.push(card);reveal.observe(card);return {card,design,photo,size};
  }
  function finishOptions(product,initial){
    const {card,photo}=product,{showroomFamily,showroomId}=card.dataset;
    const address=key=>asset('wardrobes/gallery-'+showroomFamily+'-'+showroomId+'-'+key+'.webp?v=549');
    const shades=el('div','cad-wardrobe-product-shades'),label=el('span','cad-wardrobe-product-finish');
    shades.setAttribute('role','group');shades.setAttribute('aria-label',product.design.getAttribute('aria-label'));
    function choose(key){
      if(card.dataset.showroomFinish===key)return;
      running.get(photo)?.cancel();card.dataset.showroomFinish=key;photo.src=address(key);
      label.textContent=copy.shades[finishes.indexOf(key)][index];
      for(const option of shades.children)option.setAttribute('aria-pressed',String(option.dataset.showroomSwatch===key));
    }
    finishes.forEach((key,k)=>{
      const b=el('button');b.type='button';b.dataset.showroomSwatch=key;b.setAttribute('aria-label',copy.shades[k][index]);
      b.title=copy.shades[k][index];b.style.setProperty('--wardrobe-swatch',tones[k]);
      b.onfocus=()=>{if(b.matches(':focus-visible')&&key!==card.dataset.showroomFinish)warm(address(key));};
      b.onclick=()=>choose(key);shades.append(b);
    });
    const options=el('div','cad-wardrobe-product-options');
    options.append(label,shades);card.append(options);choose(initial);return ()=>card.dataset.showroomFinish;
  }
  for(const entry of wardrobeGalleryEntries(models)){
    const {kind,id,model}=entry;
    const label=kind==='mark'?(id==='custom'?copy.starter[index]:(entry.names[lang]||entry.names.en)):
      kind==='shape'?entry.names[index]:entry.title;
    const item=product(entry,label,entry.spec),{card,design,size}=item,finish=finishOptions(item,wardrobeGalleryDefault);
    design.dataset[{mark:'showroomDesign',grid:'showroomQuick',straight:'showroomStraight',shape:'showroomShape'}[kind]]=id;
    if(kind==='mark')card.dataset.showroomModel=id;
    const name=kind==='grid'?label+' · '+size.textContent:label;
    design.onclick=()=>onDesign(model,finish(),{kind,spec:wardrobeGallerySpec(entry,finish()),name,
      entryView:kind==='grid'&&id==='twin'?'grid6':undefined});
  }
  selectFilter('all');
  host.append(root);let previous=null,scrollTop=0;
  root.addEventListener('click',event=>{
    const trigger=event.target.closest('button');if(trigger)previous=trigger;
  },true);
  function show(){
    const draft=getDraft?.();root.hidden=false;resume.hidden=!draft;
    resume.replaceChildren(glyph('resume'),copy.resume[index]+(draft?.name?' · '+draft.name:''));
    root.scrollTop=scrollTop;previous?.focus({preventScroll:true});
  }
  function hide(){
    scrollTop=root.scrollTop;root.hidden=true;
  }
  show();return {show,hide,destroy(){reveal.disconnect();for(const card of cards)running.get(card.querySelector('img'))?.cancel();root.remove();}};
}
