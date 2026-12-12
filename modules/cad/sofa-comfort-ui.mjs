import {el,svg,pressed} from './sofa-ui.mjs?v=613';
import {supplies} from './sofa-supplies.mjs?v=610';
import {foamGrades,overlays,bandTypes,comfortFor,chooseComfort,comfortLabel,estimateComfort} from './sofa-comfort.mjs?v=613';

const labels={
  supplies:'مراجع مواد التنجيد|Upholstery references|Döşeme malzemeleri|Fournitures de garnissage|Материалы обивки',
  save:'حدّد مرجعًا للمراجعة في ملف الورشة. لا يغيّر الهيكل أو يضيف نوابض.|Shortlist for workshop review. This does not modify the frame or install springs.|Atölye incelemesine ekleyin. İskeleti değiştirmez, yay takmaz.|À étudier en atelier. Sans changement de structure ni pose de ressorts.|Для проверки в цехе. Без изменения каркаса и установки пружин.',
  cover:'قماش|Fabric|Kumaş|Tissu|Ткань',
  spring:'نوابض متعرجة|Zigzag springs|Zigzag yay|Ressorts zigzag|Пружины-змейки',
  adhesive:'لاصق الإسفنج|Foam adhesive|Sünger tutkalı|Colle pour mousse|Клей для пены',
  wadding:'حشوة ليفية|Batting|Vatka|Ouate|Ватин',
  bottom:'بطانة سفلية|Underside|Alt astar|Doublure|Подкладка',
  thread:'خيط خياطة|Thread|Dikiş ipliği|Fil|Нитки',
  zip:'سحّاب|Zipper|Fermuar|Fermeture|Молния',
  foam:'إسفنج المقعد|Seat foam|Oturum süngeri|Mousse d’assise|Пена сиденья',
  band:'دعامة المقعد|Seat support|Oturum desteği|Support d’assise|Основание сиденья',
  count:'عدد الأحزمة|Strips|Kolon sayısı|Sangles|Число лент',
  source:'مواصفات المورّد|Supplier specifications|Tedarikçi bilgileri|Fiche du fournisseur|Данные поставщика',
  grade:'قوة الضغط عند 40٪|Compression force at 40%|%40 sıkıştırma kuvveti|Force à 40 % de compression|Сила при сжатии на 40 %',
  estimate:'الكميات تقديرية لهذه الوحدة. راجع الباترون وشدّ الأحزمة قبل القصّ.|Estimates for this unit. Check the pattern and webbing tension before cutting.|Bu modül için yaklaşık miktarlar. Kesimden önce kalıbı ve kolon gerginliğini doğrulayın.|Estimations pour ce module. Vérifiez le patron et la tension des sangles avant la coupe.|Оценка для этого модуля. Перед раскроем проверьте выкройку и натяжение лент.'
};

function sample(item){
  const image=svg('svg',{viewBox:'0 0 64 40',class:'ss-comfort-sample','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linejoin':'round','stroke-linecap':'round'});
  const path=(d,opacity=0)=>image.append(svg('path',{d,fill:'currentColor','fill-opacity':opacity}));
  if(item.density||item.id==='none'){
    path('M4 14 23 4 60 9 41 19Z',.1);
    path('M4 14 41 19V35L4 30Z',.18);
    path('M41 19 60 9V25L41 35Z',.34);
    path('M10 21h.6m6 4h.6m3-5h.6m5 7h.6m4-4h.6m4 6h.6');
  }else if(item.id==='deck'){
    path('M4 19 28 5 60 13 36 27Z',.12);
    path('M4 19 36 27 60 13V21L36 35 4 27Z',.25);
    path('M4 23 36 31 60 17M36 27V35M26 11l16 4m-22 0 16 4');
  }else{
    path('M5 20A13 13 0 0 1 18 7H34A13 13 0 0 1 47 20V30H18Q5 30 5 20Z',.12);
    path('M34 7A13 13 0 0 0 21 20Q21 31 34 33H60V21H34',.23);
    path('M34 21a4 4 0 1 1 4-4M36 25h24M40 29h20');
  }
  return image;
}

export function mountComfort({c,design,data,unit,lang,change,button,motion}){
  const ix=['ar','en','tr','fr','ru'].indexOf(lang);
  const t=k=>labels[k].split('|')[ix<0?1:ix];
  const current=comfortFor(design,unit);
  // Another module or undo must reveal its selected width immediately.
  const context=unit+':'+current.band.id;
  if(c.dataset.bandContext!==context){
    c.dataset.bandContext=context;
    c.dataset.bandWidth=String(current.band.width||50);
  }
  const {volume,top,count,metres}=estimateComfort(design,unit,data);
  const fmt=new Intl.NumberFormat(lang,{maximumFractionDigits:2,numberingSystem:'latn'});
  const name=item=>comfortLabel(lang,item.kind);
  const metric=item=>item.density?item.density+' kg/m³':item.width?item.width+' mm':'';
  for(const [key,choices] of [['foam',foamGrades],['overlay',overlays],['band',bandTypes]]){
    const headingText=key==='overlay'?comfortLabel(lang,'overlay'):t(key);
    const active=current[key],group=el('details','ss-comfort'),heading=el('summary'),title=el('span');
    group.dataset.comfort=key;
    // panel(true) replaces controls after each edit. Preserve disclosure state in this editor.
    const flag=key+'Expanded';
    group.open=c.dataset[flag]==='true';
    title.append(el('strong','',headingText),el('span','',name(active)));
    const stats=el('span','ss-comfort-stats');
    if(metric(active))stats.append(el('bdi','',metric(active)));
    if(key==='foam')stats.append(el('bdi','','≈ '+fmt.format(volume)+' L'));
    else if(key==='overlay'){if(top)stats.append(el('bdi','','≈ '+fmt.format(top)+' L'));}
    else if(active.id!=='deck')stats.append(el('bdi','','≈ '+fmt.format(metres)+' m'));
    heading.append(sample(active),title,stats);
    const body=el('div','ss-comfort-body'),grid=el('div','ss-options');
    grid.setAttribute('role','group');grid.setAttribute('aria-label',headingText);
    const width=Number(c.dataset.bandWidth)||active.width||50;
    if(key==='band'){
      const strip=el('div','ss-options');
      const switchWidth=n=>{
        c.dataset.bandWidth=String(n);
        for(const b of strip.children)pressed(b,Number(b.dataset.width)===n);
        for(const b of grid.children)b.hidden=!!b.dataset.width&&Number(b.dataset.width)!==n;
        motion.reveal([...grid.children].filter(b=>!b.hidden));
      };
      for(const n of [40,50,60,70,80]){
        const b=button('width-'+n,null,()=>switchWidth(n),n+' mm');
        b.dataset.width=n;strip.append(pressed(b,n===width));
      }
      body.append(el('p','ss-comfort-note',comfortLabel(lang,'caution')),strip);
    }
    for(const item of choices){
      const label=[name(item),item.label,metric(item)].filter(Boolean).join(' · ');
      const b=button(key+'-'+item.id,null,()=>{
        c.dataset[flag]='true';
        change(d=>chooseComfort(d,unit,key,item.id));
      },label,'ss-comfort-choice');
      if(item.width){b.dataset.width=item.width;b.hidden=item.width!==width;}
      b.replaceChildren(sample(item),el('span','',name(item)));
      if(item.label&&item.id!=='deck')b.append(el('bdi','',item.label));
      if(metric(item))b.append(el('bdi','',metric(item)));
      grid.append(pressed(b,item.id===active.id));
    }
    const extra=el('div','ss-comfort-extra');
    if(active.hardness)extra.append(t('grade')+' ',el('bdi','',active.hardness.join('–')+' N'));
    if(key==='band'&&active.id!=='deck')extra.append(el('bdi','',active.label),' · '+t('count')+' ',el('bdi','',fmt.format(count)));
    body.append(grid);
    if(extra.childNodes.length)body.append(extra);
    if(active.source){
      const source=el('a','',t('source'));
      source.href=active.source;source.target='_blank';source.rel='noopener noreferrer';
      body.append(source);
    }
    group.append(heading,body);c.append(group);
    let expanded=group.open;
    group.ontoggle=()=>{
      if(!c.contains(group)||group.open===expanded)return;
      expanded=group.open;c.dataset[flag]=String(expanded);
      if(expanded)motion.reveal(grid.children);
    };
  }
  c.append(el('p','ss-comfort-note',t('estimate')));
}

export function mountSupplies({c,design,unit,lang,change,button,motion}){
  const ix=['ar','en','tr','fr','ru'].indexOf(lang);
  const t=k=>labels[k].split('|')[ix<0?1:ix];
  const choices=design.supplies?.[unit]??{};
  const group=el('details','ss-comfort'),heading=el('summary'),body=el('div','ss-comfort-body');
  group.dataset.comfort='supplies';group.open=c.dataset.refExpanded==='true';
  heading.append(sample({density:1}),el('strong','',t('supplies')),el('bdi','',String(Object.keys(choices).length)));
  body.append(el('p','ss-comfort-note',t('save')));
  const grid=el('div','ss-options');
  for(const s of supplies){
    const row=el('div','ss-supply'),on=choices[s.type]===s.id;
    const pick=button('ref-'+s.id,on?'check':'details',()=>{
      c.dataset.refExpanded='true';
      change(d=>{
        const unitRows=(d.supplies??={})[unit]??={};
        if(on)delete unitRows[s.type];else unitRows[s.type]=s.id;
      });
    },t(s.type));
    pick.append(el('bdi','',s.name));row.append(pressed(pick,on));
    const a=el('a','',t('source')+' ↗');a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';
    row.append(a);grid.append(row);
  }
  body.append(grid);group.append(heading,body);c.append(group);
  group.ontoggle=()=>{if(c.contains(group)){c.dataset.refExpanded=String(group.open);if(group.open)motion.reveal(grid.children);}};
}
