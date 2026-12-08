import {shapeStarts} from './bedroom-shape-starts.mjs?v=538';
import {gridLayoutById} from './bedroom-module-library.mjs?v=538';
import {straightStarts} from './bedroom-straight-layouts.mjs?v=538';
const finishes=['matte-greige','matte-ivory','matte-rose','matte-sage','oak','american-walnut'];
const tones=['#b4a6a1','#e5e0d6','#d5c2bf','#becac5','#b89875','#75583e'];
const copy={
  title:['Wardrobe collection','موديلات خزائن الملابس','Gardırop modelleri','Collection de dressings','Коллекция шкафов'],
  edit:['Design','صمّم','Tasarla','Configurer','Настроить'],
  quick:['Quick selection · Grid','اختيار سريع · Grid','Hızlı seçim · Grid','Sélection rapide · Grid','Быстрый выбор · Grid'],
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
  {id:'twin',series:5,bays:[gridBay('hang-two',2),gridBay('double-hang',2)]},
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
  const quick=el('details','cad-wardrobe-quick'),quickList=el('div','cad-wardrobe-quick-list');
  quick.append(el('summary','',copy.quick[index]),quickList);
  const deck=el('div','cad-wardrobe-showroom-grid');root.append(header,quick,deck);
  const special=el('details','cad-wardrobe-shapes'),specialList=el('div','cad-wardrobe-quick-list');
  const shapesTitle=['Corner, angled & folding wardrobes','خزائن الزاوية والأطراف المائلة والأكورديون','Köşe, eğimli ve katlanır dolaplar','Dressings d’angle, en biais et pliants','Угловые, скошенные и складные шкафы'];
  special.dataset.showroomShapes='';special.append(el('summary','',shapesTitle[index]),specialList);quick.after(special);
  function sample(kind,id){
    const img=el('img','cad-wardrobe-start-photo');img.alt='';img.width=320;img.height=232;img.loading='lazy';img.decoding='async';
    img.src=new URL('../../assets/cad-home/wardrobes/start-'+kind+'-'+id+'.webp',import.meta.url).href;return img;
  }
  for(const start of shapeStarts){
    const label=start.names[index],item=el('button','cad-button',label);item.type='button';item.dataset.showroomShape=start.id;
    item.prepend(sample('shape',start.id));
    item.onclick=()=>onDesign('custom',shortcuts.get('custom')?.()||'oak',{name:label,spec:start.create()});
    specialList.append(item);
  }
  const first=['custom','family-200','twin'];
  const order=m=>first.includes(m.id)?first.indexOf(m.id):first.length;
  const ordered=[...models].sort((a,b)=>order(a)-order(b));
  const shortcuts=new Map();
  ordered.forEach((m,i)=>{
    const label=m.id==='custom'?copy.starter[index]:(m.name[lang]||m.name.en);
    const card=el('article','cad-wardrobe-product');card.dataset.showroomModel=m.id;
    const design=el('button','cad-wardrobe-product-photo');design.type='button';
    design.dataset.showroomDesign=m.id;design.setAttribute('aria-label',copy.edit[index]+' · '+label);
    const photo=el('img'),cta=el('span','cad-wardrobe-design-cta',copy.edit[index]);photo.alt=label;photo.width=520;photo.height=378;
    photo.loading=i<3?'eager':'lazy';photo.decoding='async';design.append(photo,cta);
    const swatches=el('div','cad-wardrobe-product-shades');swatches.setAttribute('role','group');swatches.setAttribute('aria-label',label);
    const buttons=[];let selected;
    function pick(id){
      selected=id;photo.src=new URL('../../assets/cad-home/wardrobes/'+m.id+'-'+id+'.webp',import.meta.url).href;
      for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.showroomSwatch===id));
    }
    finishes.forEach((c,k)=>{
      const b=el('button');b.type='button';b.dataset.showroomSwatch=c;
      b.setAttribute('aria-label',copy.shades[k][index]);b.title=copy.shades[k][index];b.style.setProperty('--wardrobe-swatch',tones[k]);b.onclick=()=>pick(c);
      buttons.push(b);swatches.append(b);
    });
    design.onclick=()=>onDesign(m.id,selected);
    shortcuts.set(m.id,()=>selected);
    pick(m.id==='custom'?'oak':finishes[i%finishes.length]);
    const name=el('h4','',label),dimension=el('bdi','',[m.spec.width,m.spec.height,m.spec.depth].map(v=>v/10).join(' × ')+' cm');
    dimension.dir='ltr';card.append(design,swatches,name,dimension);deck.append(card);
  });
  const straight=el('details','cad-wardrobe-shapes'),straightList=el('div','cad-wardrobe-quick-list');
  const straightLabel=['Straight modules','الوحدات المستقيمة','Düz modüller','Modules droits','Прямые модули'][index];
  straight.append(el('summary','',straightLabel),straightList);special.before(straight);
  for(const {kind,id,model,title,spec} of quickWardrobeModels(models)){
    const choice=el('button','cad-button');choice.type='button';
    choice.dataset[kind==='grid'?'showroomQuick':'showroomStraight']=id;
    const text=el('bdi','',title);text.dir='ltr';choice.append(sample(kind,id),text);
    let name=title;
    if(kind==='grid'){
      const size=el('bdi','',[spec.width,spec.height,spec.depth].map(n=>n/10).join(' × ')+' cm');
      size.dir='ltr';choice.append(size);name+=' · '+size.textContent;
    }
    choice.onclick=()=>onDesign(model,shortcuts.get(model)(),{spec,name});
    (kind==='grid'?quickList:straightList).append(choice);
  }
  host.append(root);let previous=null;
  function show(){const draft=getDraft?.();root.hidden=false;resume.hidden=!draft;resume.textContent=copy.resume[index]+(draft?.name?' · '+draft.name:'');previous?.focus({preventScroll:true});}
  function hide(){previous=root.contains(doc.activeElement)?doc.activeElement:null;root.hidden=true;}
  show();return {show,hide,destroy:()=>root.remove()};
}
