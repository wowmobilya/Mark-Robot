import {supplierFinishes} from './bedroom-suppliers.mjs?v=555';
const names={
  title:['Coordinated finishes','تنسيق الخامات','Uyumlu yüzeyler','Accords de finitions','Сочетания отделок'],
  match:['Match this exterior','نسّق مع لون الواجهة','Dış renkle eşleştir','Assortir à la façade','Подобрать к фасаду'],
  swap:['Swap inside and outside','بدّل لون الداخل والخارج','İç ve dış rengi değiştir','Inverser intérieur et extérieur','Поменять отделки местами'],
  smoked:['Smoked walnut','جوز مدخّن','Füme ceviz','Noyer fumé','Дымчатый орех'],
  warm:['Warm neutrals','درجات دافئة','Sıcak nötrler','Tons chauds','Тёплые тона'],
  light:['Ivory and oak','عاجي وبلوط','Fildişi ve meşe','Ivoire et chêne','Слоновая кость и дуб'],
  dark:['Graphite and walnut','غرافيت وجوز','Grafit ve ceviz','Graphite et noyer','Графит и орех'],
  natural:['Natural woods','أخشاب طبيعية','Doğal ahşap','Bois naturels','Натуральное дерево']
};
const pairs=[
  ['warm','plywood','matte-greige'],['light','oak','matte-ivory'],
  ['dark','american-walnut','matte-graphite'],['natural','plywood','turkish-walnut'],['smoked','smoked-walnut','smoked-walnut']
];
export function wardrobePalettePair(key){
  const pair=pairs.find(([id])=>id===key);
  return pair&&{interiorFinish:pair[1],exteriorFinish:pair[2]};
}
const matches={
  'smoked-walnut':['smoked-walnut','matte-ivory','oak'],
  'matte-sage':['oak','plywood','matte-ivory'],'matte-rose':['matte-ivory','oak','american-walnut'],
  'matte-greige':['plywood','oak','american-walnut'],'matte-ivory':['oak','turkish-walnut','plywood'],
  'matte-graphite':['american-walnut','oak','matte-ivory'],oak:['matte-ivory','plywood','matte-graphite'],
  plywood:['matte-greige','oak','matte-ivory'],'american-walnut':['matte-ivory','plywood','matte-greige'],
  'turkish-walnut':['plywood','matte-greige','matte-ivory']
};
export function nextWardrobeMatch(inside,outside){
  const supplier=supplierFinishes[outside];
  const options=matches[supplier?.grain||outside]||(supplier?matches['matte-ivory']:null);
  return options?options[(options.indexOf(inside)+1)%options.length]:inside;
}
export function mountWardrobePalettes(host,{lang,getSpec,apply}){
  const doc=host.ownerDocument,index=Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang));
  const label=key=>names[key][index];
  function el(tag,cls='',text=''){
    const node=doc.createElement(tag);if(cls)node.className=cls;if(text)node.textContent=text;return node;
  }
  const section=el('section','cad-wardrobe-colour-pairs'),title=el('h4','cad-wardrobe-size-title',label('title'));
  section.setAttribute('aria-label',label('title'));
  const grid=el('div','cad-wardrobe-finish-palette');
  function action(text,fn){
    const button=el('button','cad-button',text);button.type='button';button.addEventListener('click',fn);return button;
  }
  const buttons=pairs.map(([key,inside,outside])=>{
    const b=action(label(key),()=>apply(inside,outside));b.classList.add('cad-wardrobe-chip');b.dataset.wardrobePalette=key;
    const strip=el('span');strip.style.cssText='display:flex;width:100%;gap:2px';strip.setAttribute('aria-hidden','true');
    for(const finish of [outside,inside]){
      const sample=el('span');sample.dataset.wardrobeSwatch=finish;sample.style.flex='1';
      const tile=el('span','cad-wardrobe-chip-sample');tile.style.display='block';sample.append(tile);strip.append(sample);
    }
    b.prepend(strip);grid.append(b);return b;
  });
  const match=action(label('match'),()=>{const s=getSpec();apply(nextWardrobeMatch(s.interiorFinish,s.exteriorFinish),s.exteriorFinish);});
  match.dataset.wardrobeMatch='';
  const swap=action(label('swap'),()=>{const s=getSpec();apply(s.exteriorFinish,s.interiorFinish);});swap.dataset.wardrobeSwap='';
  const tools=el('div','cad-wardrobe-palette-actions');tools.style.cssText='display:flex;flex-wrap:wrap;gap:6px;margin-block:6px';
  tools.append(match,swap);section.append(title,grid,tools);host.prepend(section);
  function sync(){
    const s=getSpec();buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(pairs[i][1]===s.interiorFinish&&pairs[i][2]===s.exteriorFinish)));
    swap.disabled=s.exteriorFinish===s.interiorFinish;
  }
  sync();return {sync};
}
