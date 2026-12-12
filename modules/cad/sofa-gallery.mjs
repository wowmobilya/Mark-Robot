import {el,pressed,symbol,cardUrl} from './sofa-ui.mjs?v=610';
import {models} from './sofa-design.mjs?v=610';

// Keep the full registry for project files. Every customer-facing route starts
// with this same collection, including search, totals and regional filters.
const catalog=models.filter(m=>m.contour);
const families=['arc','single','suite'];
const words={
  browse:'كل الموديلات|All models|Tüm modeller|Tous les modèles|Все модели',
  arc:'مقعد متّصل بذراعين ملتفّين|One continuous seat|Tek parça oturum|Assise continue|Цельное сиденье',
  single:'كرسي مستقل بمسند محيط|A wraparound lounge chair|Saran sırtlı berjer|Fauteuil enveloppant|Кресло с округлой спинкой',
  suite:'عدّل كل وحدة على حدة|Edit each unit separately|Her modülü ayrı düzenleyin|Réglez chaque module|Настройка каждого модуля',
  search:'اسم الموديل أو رمزه|Model name or code|Model adı veya kodu|Nom ou code|Модель или код',
  none:'لا توجد نتائج|No results|Sonuç yok|Aucun résultat|Нет совпадений',
  reset:'مسح البحث|Clear search|Aramayı temizle|Effacer|Очистить'
};
const glyph={arc:'dEnd',single:'rounded',suite:'modelTree',all:'layouts'};
const copy=(lang,key)=>words[key].split('|')[Math.max(0,['ar','en','tr','fr','ru'].indexOf(lang))];
export function shapeCards({root,header,l,lang,button,icon,motion,choose,previous}){
  const list=el('div','ss-list ss-shapes'),heading=el('h2','',l('shape'));
  const cards=el('div','ss-shape-grid');
  list.append(heading,cards);root.append(header,list);
  for(const family of families){
    const group=catalog.filter(m=>m.family===family);
    const b=button('shape-'+family,null,()=>choose(family),l(family)+' · '+copy(lang,family),'ss-shape');
    const photo=el('img'),caption=el('span','ss-shape-caption'),label=el('span');
    photo.width=800;photo.height=560;photo.src=cardUrl(group[0].id);photo.alt='';photo.decoding='async';
    label.append(el('strong','',l(family)),el('small','',copy(lang,family)));
    caption.append(symbol(icon,glyph[family]),label);
    b.replaceChildren(photo,caption);b.dataset.sofaBrowse=family;cards.append(b);
  }
  const all=button('all','layouts',()=>choose('all'),copy(lang,'browse'),'ss-all');
  all.dataset.sofaBrowse='all';all.append(el('bdi','',String(catalog.length)),symbol(icon,'next'));
  list.append(all);
  const focus=list.querySelector('[data-sofa-browse="'+previous+'"]');
  if(focus)focus.setAttribute('aria-current','true');
  (focus||header.firstChild).focus({preventScroll:true});
  motion.enter(header);motion.reveal([...cards.children,all]);
  return list;
}
const normalize=s=>s.normalize('NFKD').replace(/[\u0300-\u036f\s-]/g,'').toLowerCase();
export function galleryControls({filters,count,l,lang,button,change,state}){
  const group=catalog.filter(m=>state.family==='all'||m.family===state.family);
  const keys=['all','tr','it'].filter(k=>k==='all'||group.some(m=>m.region===k));
  const search=el('input','ss-gallery-query');
  search.type='search';search.dir='auto';search.placeholder=copy(lang,'search');search.maxLength=70;
  search.setAttribute('aria-label',search.placeholder);search.value=state.query;
  search.oninput=()=>{state.query=search.value;change();};
  const tabs=keys.map(k=>button(k,k==='all'?'layouts':null,()=>{
    if(state.region!==k){state.region=k;change();}
  },l(k)));
  const empty=el('div','ss-no-results');
  empty.append(el('span','',copy(lang,'none')),button('clear','close',()=>{
    state.query=search.value='';change();search.focus({preventScroll:true});
  },copy(lang,'reset')));
  filters.append(...(keys.length>2?tabs:[]),search);
  count.setAttribute('role','status');
  return {empty,results(){
    const query=normalize(state.query);
    tabs.forEach((b,i)=>pressed(b,keys[i]===state.region));
    const rows=group.filter(m=>(state.region==='all'||m.region===state.region)&&
      normalize([m.name,m.code,l(m.family),l(m.region)].join(' ')).includes(query));
    count.textContent=String(rows.length).padStart(2,'0');
    empty.hidden=!!rows.length;
    return rows;
  }};
}
