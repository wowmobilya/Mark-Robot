import {scrollProgressButton} from './sofa-scroll.mjs?v=608';
import {fittings,fittingRows} from './sofa-fittings.mjs?v=608';
import {fittingArt} from './sofa-fitting-art.mjs?v=614';
import {el,pressed} from './sofa-ui.mjs?v=614';
import {fittingPreview,viewLabel,fitStatus} from './sofa-fit-view.mjs?v=614';
import {alternate,preselect,site,canCouple} from './sofa-fit-plan.mjs?v=610';
import {supportsCenterFeet} from './sofa-design.mjs?v=614';

const words={
  title:'عُدّة الكنب|Sofa fittings|Koltuk aksesuarları|Accessoires|Фурнитура',
  filter:'بحث بالاسم أو الكود|Search by name or code|Ad veya kod ara|Nom ou code|Название или код',
  all:'الكل|All|Tümü|Tout|Все',chosen:'اختياراتي|Selected|Seçtiklerim|Sélection|Выбрано',
  join:'الوصلات|Fasteners|Bağlantılar|Fixations|Крепёж',
  base:'الأرجل والقواعد|Feet & bases|Ayak ve tabla|Pieds et bases|Ножки и опоры',
  arm:'الذراع|Armrests|Kollar|Accoudoirs|Подлокотники',
  back:'الظهر والمقعد|Back & seat|Sırt ve oturum|Dossier et siège|Спинка и сиденье',
  head:'الرأس والتمديد|Head & extension|Başlık ve uzatma|Tête et rallonge|Подголовники',
  trim:'التنجيد والنوابض|Upholstery & springs|Döşeme ve yay|Tissu et ressorts|Обивка и пружины',
  relax:'الاسترخاء والنوم|Recline & sleep|Dinlenme ve yatak|Relax et lit|Отдых и сон',
  tech:'الإلكترونيات|Electronics|Elektronik|Électronique|Электроника',
  side:'الطاولات والأكواب|Tables & cups|Sehpa ve bardak|Tables et verres|Столики',
  ok:'تطبيق|Apply|Uygula|Appliquer|Применить',
  empty:'لا توجد قطع هنا|No items here|Ürün yok|Aucun article|Здесь нет деталей',
  original:'المنتج الأصلي|Original product|Orijinal ürün|Fiche du produit|Оригинал',
  list:'للمراجعة في الورشة|Workshop review|Atölye kontrolü|Contrôle atelier|Проверка в цехе',
  add:'إضافة|Add|Ekle|Ajouter|Добавить',remove:'حذف|Remove|Kaldır|Retirer|Убрать',
  pair:'زوج وسطي|Centre pair|Orta çift|Paire centrale|Пара по центру',
  needs:'يتطلّب هيكلًا مستقيمًا بفتحة أكبر من 150 سم|Needs a straight frame with a span over 150 cm|150 cm üzeri açıklıklı düz iskelet gerekir|Cadre droit de portée supérieure à 150 cm requis|Нужна прямая рама с пролётом более 150 см',
  sets:'سيصبح ارتفاع الأرجل 14 سم|Feet will be set to 14 cm|Ayaklar 14 cm olacak|Hauteur des pieds portée à 14 cm|Высота ножек станет 14 см',
  reset:'أُزيلت دعامتا الوسط بعد تقصير الهيكل|Centre feet removed for the shorter span|Kısa açıklık için orta ayaklar kaldırıldı|Pieds retirés pour la portée réduite|Центральные опоры убраны из-за длины рамы',
  unit:'الوحدة|Unit|Modül|Module|Модуль',
  guide:'الرسومات توضيحية. تُضاف اختياراتك لقائمة الورشة، وتُعاين القطع المعلّمة 3D على الهيكل.|Illustrations only. Selections go to workshop review. Items marked 3D also preview on the frame.|Çizimler temsilidir. Seçimler atölye listesine eklenir. 3D işaretli ürünler iskelette de görünür.|Illustrations indicatives. La liste est à vérifier en atelier. Les articles marqués 3D sont visibles sur la structure.|Иллюстрации условные. Список для проверки в цехе. Позиции с пометкой 3D видны на каркасе.',
  more:'عرض المزيد|Show more|Daha fazla|Afficher plus|Показать ещё'
};
export function fittingText(lang,key){
  const i=['ar','en','tr','fr','ru'].indexOf(lang);
  return words[key].split('|')[i<0?1:i];
}
const nameOf=(item,lang)=>lang==='ar'?item.ar:lang==='tr'?item.tr:item.en;
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\s-]/g,'').replaceAll('ı','i');
export function fittingReport(design,lang,plan){
  const box=el('section','ss-fit-report'),t=key=>fittingText(lang,key);
  box.append(el('strong','',t('title')+' · Doctor Sofa'),el('p','',viewLabel(lang,'notice')));
  for(const item of fittingRows(design)){
    const row=el('div','ss-kit-row'),details=el('div');
    const rowPlan=plan?.rows.find(p=>p.id===item.id&&p.unit===item.unit);
    details.append(el('strong','',nameOf(item,lang)),el('small','',t('unit')+' '+item.unit+' · '+(rowPlan?fitStatus(lang,rowPlan):t('list'))));
    row.append(fittingArt(item.art),details,el('bdi','',item.code+' / '+item.id+' × '+item.qty));box.append(row);
  }
  return box;
}
export function mountFittings({design,index,pane,header,motion,button,lang,save,build,core,initial}){
  const t=key=>fittingText(lang,key),u=design.units[index],legs=supportsCenterFeet(design,index);
  const choices={...design.fittings?.[index]};
  const preview=fittingPreview({design,index,choices,button,lang,core,build});
  const area=el('div','ss-kit-area');
  const search=el('input','ss-kit-search'),filters=el('div','ss-filters'),list=el('div','ss-kit-list');
  const info=el('div','ss-kit-info'),grid=el('div','ss-kit-grid'),foot=el('div','ss-kit-foot');
  const count=el('strong'),apply=button('confirm-fittings','next',()=>save(choices),t('ok'),'ss-primary');
  const total=el('bdi'),hint=el('span','',t('unit')+' '+(index+1));
  pane.classList.add('ss-kit');pane.setAttribute('aria-label',t('title'));header.append(hint);
  search.type='search';search.placeholder=t('filter');search.setAttribute('aria-label',search.placeholder);
  search.maxLength=75;search.autocomplete='off';search.dir='auto';
  const tools=el('div','ss-row ss-kit-tools');tools.append(search,total);
  info.append(el('strong','','Doctor Sofa'),el('span','',viewLabel(lang,'notice')));
  count.setAttribute('aria-live','polite');foot.append(count,apply);
  list.append(info,grid);area.append(preview.box,list);pane.append(header,tools,filters,area,foot);
  const categories=['all','chosen','base','join','trim','arm','back','head','relax','side','tech'];
  let filter='all',limit=12,lastQuery='';
  const tabs=categories.map(key=>{
    const tab=button('kit-'+key,null,()=>{if(filter!==key){filter=key;draw();tab.scrollIntoView({block:'nearest',inline:'nearest'});}},t(key));
    filters.append(tab);return tab;
  });
  const ordered=fittings.slice().sort((a,b)=>rank(a)-rank(b)||a.id-b.id);
  function rank(item){
    if(choices[item.id])return -5;
    if(item.id===363)return legs?-4:4;
    if(design.units.length>1&&item.group==='join')return -3;
    if(u.seats===1&&item.group==='relax')return -2;
    return ['trim','base','join'].includes(item.group)?-1:0;
  }
  function update(){
    const all=Object.values(choices).reduce((a,b)=>a+b,0);
    count.textContent=t('chosen')+' · '+all;
    tabs[1].lastChild.textContent=t('chosen')+(all?' ('+all+')':'');
  }
  function card(item){
    const {id,code,url,art}=item,leg=id===363;
    const name=nameOf(item,lang),box=el('article','ss-kit-item'),change=el('div','ss-kit-change');
    box.dataset.product=String(id);
    const image=fittingArt(art),title=el('strong','',name),external=el('a','',t('original')+' ↗');
    external.href=url;external.target='_blank';external.rel='noopener noreferrer';
    external.setAttribute('aria-label',t('original')+' · '+name+' '+code);
    const pick=button('kit-pick',null,()=>set(choices[id]?0:preselect(design,index,id)),name,'ss-kit-pick');
    const badge=el('bdi','',code+' · '+id);
    pick.replaceChildren(badge,image,title);
    box.append(pick);
    if(leg)box.append(el('small','ss-kit-help',!legs?t('needs'):u.footHeight<140?t('sets'):t('pair')+' · '+u.footHeight/10+' cm'));
    if(site(id)==='joint'&&canCouple(design)&&(!design.coupled||design.gap))
      box.append(el('small','ss-kit-help',viewLabel(lang,'couple')));
    const links=el('div','ss-kit-links');
    const view=button('kit-3d',null,()=>preview.show(item,view),'3D');
    view.setAttribute('aria-label','3D · '+name);
    links.append(view,external);
    if(site(id)==='feet'&&!u.wrap&&design.id!=='curved'&&!(id===368&&u.footHeight===200)&&u.footHeight!==160)
      box.append(el('small','ss-kit-help',viewLabel(lang,'foot')));
    box.append(change,links);
    const off=leg&&!legs;
    pick.disabled=off;
    function set(n){
      if(off)return;
      const replaced=[];
      if(n&&!choices[id]){
        for(const k of Object.keys(choices))if(alternate(id,+k)){
          const old=fittings.find(f=>f.id===+k);replaced.push(old.code+' / '+k);
          delete choices[k];
          const previous=grid.querySelector('[data-product="'+k+'"]');
          if(previous)previous.replaceWith(card(old));
        }
      }
      if(n){choices[id]=n;preview.show(item,pick,replaced.join(', '));}
      else{delete choices[id];preview.hide();}
      const action=document.activeElement?.dataset?.sofaAction;
      if(!n&&filter==='chosen'){
        const next=box.nextElementSibling??box.previousElementSibling;
        draw();(grid.querySelector('[data-product="'+next?.dataset.product+'"] button')||tabs[1]).focus({preventScroll:true});
        return;
      }
      controls();update();
      if(action!=='kit-pick')(change.querySelector('[data-sofa-action="'+action+'"]:not([disabled])')||change.querySelector('button')).focus({preventScroll:true});
      motion.feedback(image);
    }
    function controls(){
      const n=choices[id]||0;
      pressed(pick,!!n);box.classList.toggle('is-picked',!!n);
      change.replaceChildren();
      if(!n||leg){
        const b=button('kit-add',null,()=>set(n?0:preselect(design,index,id)),(leg?'3D × 2 · ':'')+t(n?'remove':'add'));
        b.disabled=off;b.setAttribute('aria-label',t(n?'remove':'add')+' '+name);change.append(b);return;
      }
      for(const delta of [-1,1]){
        const b=button(delta>0?'kit-plus':'kit-minus',null,()=>set(n+delta),delta>0?'+':'−');
        b.setAttribute('aria-label',(delta>0?t('add'):t('remove'))+' '+name);
        b.disabled=delta>0&&n>=99;
        if(delta>0)change.append(el('b','',String(n)));
        change.append(b);
      }
    }
    controls();return box;
  }
  const more=button('kit-more',null,()=>{limit+=12;draw(true);},t('more'));
  list.append(more);
  function draw(extend=false){
    const query=fold(search.value);
    if(!extend&&query!==lastQuery){lastQuery=query;if(query)filter='all';}
    tabs.forEach((b,i)=>pressed(b,categories[i]===filter));
    motion.mark(tabs[categories.indexOf(filter)]);
    const matches=ordered.filter(item=>(filter==='all'||item.group===filter||filter==='chosen'&&choices[item.id])&&
      (!query||fold([item.id,item.code,item.ar,item.tr,item.en,t(item.group)].join(' ')).includes(query)));
    total.textContent=matches.length+' / '+fittings.length;
    if(!extend){preview.hide();grid.replaceChildren();limit=12;list.scrollTop=0;}
    const start=grid.childElementCount;
    const batch=matches.slice(start,limit).map(card);
    grid.append(...batch);
    if(!matches.length)grid.append(el('p','ss-note',t('empty')));
    more.hidden=matches.length<=limit;
    if(extend)batch[0]?.querySelector('button:not([disabled])')?.focus({preventScroll:true});
    if(!query||extend)motion.reveal(batch.slice(0,6));
    update();
  }
  search.addEventListener('input',()=>draw());
  motion.bind(pane);draw();header.querySelector('button').focus({preventScroll:true});
  if(initial){
    search.value=String(initial);draw();
    const item=fittings.find(f=>f.id===initial);
    if(item)preview.show(item,grid.querySelector('[data-product="'+initial+'"] .ss-kit-pick'),null,true);
  }
  const stop=scrollProgressButton(list,lang,motion);
  return ()=>{stop();preview.hide();};
}
