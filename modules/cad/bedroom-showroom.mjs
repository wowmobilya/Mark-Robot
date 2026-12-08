import {shapeStarts} from './bedroom-shape-starts.mjs?v=538';
import {gridLayoutById} from './bedroom-module-library.mjs?v=538';
import {straightStarts} from './bedroom-straight-layouts.mjs?v=538';
const finishes=['matte-greige','matte-ivory','matte-rose','matte-sage','oak','american-walnut'];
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
    ruler:'M3 7h18v10H3z M7 7v4 M11 7v3 M15 7v4 M18 7v3'
  };
  function glyph(key){
    const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),p=doc.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    p.setAttribute('d',paths[key]);svg.append(p);return svg;
  }
  const filters=el('div','cad-wardrobe-collection-filters');
  filters.setAttribute('role','group');filters.setAttribute('aria-label',copy.title[index]);
  const deck=el('div','cad-wardrobe-showroom-grid');header.insertBefore(filters,type);root.append(header,deck);
  const cards=[];
  function selectFilter(kind){
    for(const chip of filters.children)chip.setAttribute('aria-pressed',String(chip.dataset.showroomFilter===kind));
    for(const card of cards)card.hidden=kind!=='all'&&kind!==card.dataset.showroomFamily;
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
  function product(kind,id,label,spec){
    const card=el('article','cad-wardrobe-product');card.dataset.showroomFamily=kind;card.dataset.showroomId=id;
    const design=el('button','cad-wardrobe-product-open');design.type='button';
    const photo=el('img','cad-wardrobe-product-photo');photo.alt='';photo.draggable=false;photo.width=520;photo.height=378;photo.decoding='async';photo.loading='lazy';
    const caption=el('span','cad-wardrobe-product-caption'),name=el('bdi','cad-wardrobe-product-name',label);name.dir='auto';
    const measure=el('span','cad-wardrobe-product-measure'),size=el('bdi');
    const primary=spec.width/10+(spec.returnWing?'+'+spec.returnWing.width/10:'');
    size.dir='ltr';size.append(doc.createTextNode(primary+' × '+spec.height/10+' × '),el('span','cad-wardrobe-depth',spec.depth/10+' cm'));
    measure.append(glyph('ruler'),size);caption.append(name,measure);
    design.setAttribute('aria-label',copy.edit[index]+' · '+label+' · '+size.textContent);
    design.append(photo,caption);card.append(design);cards.push(card);return {card,design,photo,size};
  }
  function finishOptions(product,initial){
    const {card,photo}=product,{showroomFamily,showroomId}=card.dataset;
    const address=key=>asset('wardrobes/gallery-'+showroomFamily+'-'+showroomId+'-'+key+'.webp');
    const shades=el('div','cad-wardrobe-product-shades'),label=el('span','cad-wardrobe-product-finish');
    shades.setAttribute('role','group');shades.setAttribute('aria-label',product.design.getAttribute('aria-label'));
    function choose(key){
      if(card.dataset.showroomFinish===key)return;
      card.dataset.showroomFinish=key;photo.src=address(key);
      label.textContent=copy.shades[finishes.indexOf(key)][index];
      for(const option of shades.children)option.setAttribute('aria-pressed',String(option.dataset.showroomSwatch===key));
    }
    finishes.forEach((key,k)=>{
      const b=el('button');b.type='button';b.dataset.showroomSwatch=key;b.setAttribute('aria-label',copy.shades[k][index]);
      b.title=copy.shades[k][index];b.style.setProperty('--wardrobe-swatch',tones[k]);
      b.onfocus=()=>{if(b.matches(':focus-visible')&&key!==card.dataset.showroomFinish)warm(address(key));};
      b.onclick=()=>choose(key);shades.append(b);
    });
    card.append(label,shades);choose(initial);return ()=>card.dataset.showroomFinish;
  }
  const first=['custom','family-200','twin'];
  const order=m=>first.includes(m.id)?first.indexOf(m.id):first.length;
  const ordered=[...models].sort((a,b)=>order(a)-order(b));
  ordered.forEach((m,i)=>{
    const label=m.id==='custom'?copy.starter[index]:(m.name[lang]||m.name.en);
    const item=product('mark',m.id,label,m.spec),{card,design}=item;
    card.dataset.showroomModel=m.id;design.dataset.showroomDesign=m.id;
    const finish=finishOptions(item,m.id==='custom'?'oak':finishes[i%finishes.length]);
    design.onclick=()=>onDesign(m.id,finish());
  });
  function addStart(kind,id,model,label,base){
    const exteriorFinish=kind==='grid'?'matte-greige':'oak',spec={...base,interiorFinish:'oak',exteriorFinish};
    const item=product(kind,id,label,spec),{design,size}=item,finish=finishOptions(item,exteriorFinish);
    design.dataset[{grid:'showroomQuick',straight:'showroomStraight',shape:'showroomShape'}[kind]]=id;
    const name=kind==='grid'?label+' · '+size.textContent:label;
    design.onclick=()=>onDesign(model,finish(),{spec:{...spec,exteriorFinish:finish()},name,entryView:kind==='grid'&&id==='twin'?'grid6':undefined});
  }
  for(const {kind,id,model,title,spec} of quickWardrobeModels(models))addStart(kind,id,model,title,spec);
  for(const start of shapeStarts)addStart('shape',start.id,'custom',start.names[index],start.create());
  const featured=['mark/custom','shape/expand-core','grid/twin','mark/family-200','shape/accordion-150','straight/25'];
  function rank(card){const i=featured.indexOf(card.dataset.showroomFamily+'/'+card.dataset.showroomId);return i<0?featured.length:i;}
  cards.sort((a,b)=>rank(a)-rank(b)).forEach((card,i)=>{
    if(i<2)card.querySelector('img').loading='eager';deck.append(card);
  });
  selectFilter('all');
  host.append(root);let previous=null,scrollTop=0;
  root.addEventListener('click',event=>{
    const trigger=event.target.closest('button');if(trigger)previous=trigger;
  },true);
  function show(){
    const draft=getDraft?.();root.hidden=false;resume.hidden=!draft;resume.textContent=copy.resume[index]+(draft?.name?' · '+draft.name:'');
    root.scrollTop=scrollTop;previous?.focus({preventScroll:true});
  }
  function hide(){
    scrollTop=root.scrollTop;root.hidden=true;
  }
  show();return {show,hide,destroy:()=>root.remove()};
}
