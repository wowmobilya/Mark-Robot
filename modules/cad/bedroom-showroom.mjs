const finishes=['matte-greige','matte-ivory','matte-rose','matte-sage'];
const tones=['#b4a6a1','#e5e0d6','#d5c2bf','#becac5'];
const copy={
  title:['Wardrobe collection','موديلات غرف النوم','Gardırop modelleri','Collection de dressings','Коллекция шкафов'],
  edit:['Design','صمّم','Tasarla','Configurer','Настроить'],
  resume:['Continue editing','متابعة تصميمك','Tasarıma devam et','Reprendre le projet','Продолжить проект'],
  shades:[['Warm greige','غريج دافئ','Sıcak grej','Grège chaud','Серо-бежевый'],['Ivory','عاجي','Fildişi','Ivoire','Слоновая кость'],['Dusty rose','وردي مطفي','Pudra','Rose poudré','Пыльная роза'],['Sage','أخضر مريمي','Adaçayı','Sauge','Шалфей']],
  starter:['Studio wardrobe','خزانة الاستوديو','Stüdyo gardırop','Dressing studio','Студийный шкаф']
};
export function mountWardrobeShowroom(host,{lang,models,onDesign,onResume,getDraft}){
  const doc=host.ownerDocument,index=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
  const root=el('section','cad-wardrobe-showroom');root.dataset.wardrobeShowroom='';
  const header=el('header'),title=el('h3','',copy.title[index]),resume=el('button','cad-button');
  resume.dataset.showroomResume='';resume.type='button';resume.onclick=onResume;header.append(title,resume);
  const deck=el('div','cad-wardrobe-showroom-grid');root.append(header,deck);
  const first=['custom','family-200','twin'];
  const order=m=>first.includes(m.id)?first.indexOf(m.id):first.length;
  const ordered=[...models].sort((a,b)=>order(a)-order(b));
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
    pick(finishes[i%finishes.length]);
    const name=el('h4','',label),dimension=el('bdi','',[m.spec.width,m.spec.height,m.spec.depth].map(v=>v/10).join(' × ')+' cm');
    dimension.dir='ltr';card.append(design,swatches,name,dimension);deck.append(card);
  });
  host.append(root);let previous=null;
  function show(){const draft=getDraft?.();root.hidden=false;resume.hidden=!draft;resume.textContent=copy.resume[index]+(draft?.name?' · '+draft.name:'');previous?.focus({preventScroll:true});}
  function hide(){previous=root.contains(doc.activeElement)?doc.activeElement:null;root.hidden=true;}
  show();return {show,hide,destroy:()=>root.remove()};
}
