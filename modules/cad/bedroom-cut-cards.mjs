import {cutInspection,shopStages} from './bedroom-shop-plan.mjs?v=592';

import {localRearPocketBounds} from '../../cad-sheet-layout.mjs?v=592';

const copy={
  ar:['بطاقات القص والتجميع','كل القطع','ألواح القص','القطع المورّدة','تثقيب','تلبيس الحواف','ابحث بالاسم أو كود القطعة','لا توجد قطع مطابقة.','الكمية','السماكة','العروق','العرض','الطول','الوجه A','الوجه B · معكوس','حفر الحافة','القاعدة والكاصة','جسم الخزانة','الظهر','الرفوف والتعليق','الأدراج','الأبواب','أبعاد نهائية بالمليمتر. استخدم DXF للقص وجدول التثقيب لضبط الماكينة.','الحواف الملوّنة في الرسم تحتاج تلبيساً حسب الخامة.','العمق','عبر اللوح','الجدار الأول','الجدار الثاني','محيط غير مستطيل'],
  en:['Cut and assembly cards','All parts','Cut panels','Purchased parts','Drilling','Edge banding','Search by name or part code','No matching parts.','Qty','Thickness','Grain','Width','Length','Face A','Face B · mirrored','Edge boring','Base and plinth','Carcass','Back','Shelves and rails','Drawers','Doors','Finished dimensions in mm. Use the DXF for cutting and the drilling table to set up the machine.','Highlighted edges show the finish-dependent banding.','Depth','Through','First wall','Return wall','Shaped profile'],
  tr:['Kesim ve montaj kartları','Tüm parçalar','Kesilecek levhalar','Hazır parçalar','Delik işlemleri','Kenar bandı','Ad veya parça kodu ile ara','Eşleşen parça yok.','Adet','Kalınlık','Damar','En','Boy','Yüz A','Yüz B · aynalanmış','Kenar delme','Taban ve baza','Dolap gövdesi','Arkalık','Raflar ve askılar','Çekmeceler','Kapaklar','Bitmiş ölçüler mm cinsindendir. Kesim için DXF, tezgâh ayarı için delik tablosu kullanın.','İşaretli kenarlar seçilen dekora bağlı bant uygulamasını gösterir.','Derinlik','Boydan boya','Birinci duvar','İkinci duvar','Şekilli kontur'],
  fr:['Fiches de coupe et de montage','Toutes les pièces','Panneaux à découper','Pièces achetées','Perçage','Chants à plaquer','Rechercher par nom ou code','Aucune pièce correspondante.','Qté','Épaisseur','Fil','Largeur','Longueur','Face A','Face B · inversée','Perçage de chant','Base et socle','Caisson','Fond','Étagères et tringles','Tiroirs','Portes','Cotes finies en mm. Utilisez le DXF pour la coupe et le tableau de perçage pour le réglage.','Les chants surlignés indiquent le placage selon la finition.','Profondeur','Traversant','Premier mur','Second mur','Profil non rectangulaire'],
  ru:['Карты раскроя и сборки','Все детали','Панели для раскроя','Покупные детали','Сверление','Кромление','Поиск по названию или коду','Детали не найдены.','Кол-во','Толщина','Волокна','Ширина','Длина','Сторона A','Сторона B · зеркально','Сверление кромок','Основание и цоколь','Корпус','Задняя стенка','Полки и штанги','Ящики','Двери','Чистовые размеры в мм. Используйте DXF для раскроя, а таблицу сверления для настройки станка.','Выделенные кромки требуют облицовки с учётом отделки.','Глубина','Сквозное','Первая стена','Вторая стена','Фигурный контур']
};
const svgNS='http://www.w3.org/2000/svg';
const endLands={ar:'الخشب المتبقي عند البداية والنهاية',en:'Solid start and end lands',tr:'Başlangıç ve bitiş payları',fr:'Marges pleines aux extrémités',ru:'Отступы в начале и конце'};
const rebateName={ar:'تفريز حافة الظهر',en:'Rear-edge rebate',tr:'Arkalık lambası',fr:'Feuillure arrière',ru:'Четверть под заднюю стенку'};
const grooveCopy={ar:['مجرى الظهر','بعد المجرى عن الخلف'],en:['Back panel groove','Rear land'],tr:['Arkalık kinişi','Arka kenar payı'],fr:['Rainure du fond','Retrait du bord arrière'],ru:['Паз под заднюю стенку','Отступ от заднего края']};
const assemblyCopy={ar:['تتصل مع','أمامي','خلفي'],en:['Joins to','Front station','Rear station'],tr:['Bağlandığı parça','Ön bağlantı','Arka bağlantı'],fr:['À assembler avec','Point avant','Point arrière'],ru:['Соединяется с','Передняя точка','Задняя точка']};
const inspectionCopy={ar:['فحص بعد القص','قطرا المستطيل','الحافة'],en:['Check after cutting','Both rectangle diagonals','Edge'],tr:['Kesim sonrası kontrol','İki köşegen','Kenar'],fr:['Contrôle après découpe','Les deux diagonales','Chant'],ru:['Контроль после раскроя','Обе диагонали','Кромка']};
export const wardrobeCutCardsTitle=lang=>(copy[lang]||copy.en)[0];

function context(lang){
  const text=copy[lang]||copy.en,format=new Intl.NumberFormat(lang,{maximumFractionDigits:3});
  return {text,endLands:endLands[lang]||endLands.en,sheet:({ar:'لوح الظهر',en:'Back sheet',tr:'Arkalık levhası',fr:'Panneau de dos',ru:'Лист задней стенки'})[lang]||'Back sheet',rebate:rebateName[lang]||rebateName.en,groove:grooveCopy[lang]||grooveCopy.en,assembly:assemblyCopy[lang]||assemblyCopy.en,inspection:inspectionCopy[lang]||inspectionCopy.en,
    number:n=>format.format(n),mm:n=>format.format(n)+' mm'};
}

function diagrams(card,core,setup,svg){
  const {part,width,height,bands,operations}=card,pad=Math.max(width,height)*.12;
  const x=value=>setup==='back'?width-value:value;
  const y=value=>height-value;
  svg('svg',{viewBox:[-pad,-pad,width+2*pad,height+2*pad].join(' '),'aria-hidden':'true',focusable:'false'});
  if(part.type==='circle')svg('circle',{cx:width/2,cy:height/2,r:width/2,class:'shop-profile'});
  else svg('polygon',{points:core.partVertices(part).map(([a,b])=>x(a)+','+y(b)).join(' ')});
  if(setup==='front')for(const band of bands){
    svg('line',{x1:band.x,x2:band.nextX,y1:y(band.y),y2:y(band.nextY),class:'shop-band'});
  }
  const rebate=rebateOn(card,setup);
  if(rebate){
    const bounds=localRearPocketBounds(part,rebate);
    svg('rect',{class:part.rearGroove?'shop-groove':'shop-rebate',x:Math.min(x(bounds.xMin),x(bounds.xMax)),y:y(bounds.yMax),
      width:bounds.xMax-bounds.xMin,height:bounds.yMax-bounds.yMin,
      fill:'currentColor','fill-opacity':.4,stroke:'currentColor','stroke-width':1.5,'vector-effect':'non-scaling-stroke'});
  }
  for(const op of operations){
    if(op.setup!==setup)continue;
    const [a,b]=op.entry;
    if(setup==='edge')svg('line',{x1:a,y1:y(b),x2:a+op.axis[0]*op.depth,y2:y(b+op.axis[1]*op.depth),class:'shop-edge'});
    else svg('circle',{cx:a,cy:y(b),r:op.diameter/2});
  }
  if(setup==='inspection'){
    const {diagonal,edges}=cutInspection(core,card);
    if(diagonal){
      for(const [start,end] of [[0,width],[width,0]])svg('line',{x1:start,x2:end,y1:height,y2:0,class:'shop-edge'});
    }else for (const e of edges)svg('text',{x:(e.x+e.endX)/2,y:y((e.y+e.endY)/2),
      'font-size':pad*.7,'text-anchor':'middle','dominant-baseline':'central',class:'shop-edge-index'},e.index);
  }
}

function inspectionLines(core,card,local){
  const data=cutInspection(core,card);
  if(!data)return [];
  if(data.diagonal)return [local.inspection[1]+' · '+local.mm(data.diagonal)];
  return data.edges.map(edge=>local.inspection[2]+' '+local.number(edge.index)+' · '+local.mm(edge.length));
}

function rebateOn(card,setup){
  const cut=card.part.rearRebate??card.part.rearGroove;
  return cut&&setup===(cut.face==='top'?'front':'back')?cut:null;
}
function rebateCaption(cut,local){
  if(cut.grooveWidthMm!==undefined)return [local.groove[0],local.text[11]+' '+local.mm(cut.grooveWidthMm),local.text[24]+' '+local.mm(cut.grooveDepthMm),local.groove[1]+' '+local.mm(cut.rearLandMm)].join(' · ');
  const details=[local.rebate,local.text[11]+' '+local.mm(cut.recessMm),local.text[24]+' '+local.mm(cut.overlapMm)];
  if(cut.startInsetMm||cut.endInsetMm)details.push(local.endLands+' '+local.mm(cut.startInsetMm??0)+' / '+local.mm(cut.endInsetMm??0));
  return details.join(' · ');
}
function setupRows(card){
  return [ ['front',13],['back',14],['edge',15] ].map(([setup,index])=>({
    setup,index,ops:card.operations.filter(op=>op.setup===setup),rebate:rebateOn(card,setup)
  })).filter(group=>group.ops.length||group.rebate||group.setup==='front');
}

function operationLine(op,{text,number,mm}){
  const [x,y,z]=op.entry;
  return ['X '+number(x),'Y '+number(y),...(op.edge?['Z '+number(z),op.edge]:[]),'Ø '+mm(op.diameter),
    op.role==='through'?text[25]:text[24]+' '+mm(op.depth),op.hardware].filter(Boolean).join(' · ');
}

function dimensions(card,{text,number,mm}){
  const {part,width,height}=card;
  return part.type==='circle'?'Ø '+mm(width)+' · '+text[12]+' '+mm(part.thickness):number(width)+' × '+number(height)+' × '+mm(part.thickness);
}

function mateLine(mate,width,{assembly,number}){
  const back=mate.face==='bottom';
  return `${assembly[mate.station==='front'?1:2]} · ${back?'B':'A'} · X ${number(back?width-mate.x:mate.x)} · Y ${number(mate.y)}`;
}

export function mountWardrobeCutCards(list,core,lang,{icon,animate=()=>{}}={}){
  const doc=list.ownerDocument,local=context(lang),{text,number,mm}=local;
  const node=(tag,caption)=>{const el=doc.createElement(tag);if(caption!==undefined)el.textContent=caption;return el;};
  const tools=node('div'),filters=node('div'),search=node('input'),count=node('output');
  tools.className='cad-wardrobe-shop-tools';filters.className='cad-wardrobe-shop-filters';
  search.type='search';search.maxLength=80;search.placeholder=text[6];search.setAttribute('aria-label',text[6]);
  search.dataset.wardrobeCutSearch='';count.setAttribute('aria-live','polite');
  tools.append(search,filters,count);list.before(tools);list.classList.add('cad-wardrobe-cut-cards');
  const filterOptions=[['all',1],['cut',2],['supply',3],['bore',4],['band',5]];
  const buttons=new Map(),rows=new Map(),opened=new Set();
  const charts=(card,setup)=>{
    let root;
    diagrams(card,core,setup,(tag,attrs,caption)=>{
      const el=doc.createElementNS(svgNS,tag);
      for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
      if(caption!==undefined)el.textContent=caption;
      if(tag==='svg'){root=el;root.classList.add('cad-wardrobe-cut-drawing');}else root.append(el);
    });
    return root;
  };
  let cards=[],corner=false,filter='all';
  for(const [key,index] of filterOptions){
    const button=node('button',text[index]);button.type='button';button.className='cad-button';button.dataset.wardrobeCutFilter=key;
    button.onclick=()=>{filter=key;applyFilter();};buttons.set(key,button);filters.append(button);
  }
  search.addEventListener('input',applyFilter);
  function matches(card){
    if(filter==='cut')return card.cut;
    if(filter==='supply')return !card.cut;
    if(filter==='bore')return card.operations.length>0;
    if(filter==='band')return card.bands.length>0;
    return true;
  }
  function applyFilter(){
    const query=search.value.trim().toLocaleLowerCase(lang);let shown=0;
    for(const [key,button] of buttons)button.setAttribute('aria-pressed',String(key===filter));
    for(const card of cards){
      const visible=matches(card)&&(!query||(card.part.id+' '+card.part.name+' '+card.part.material).toLocaleLowerCase(lang).includes(query));
      rows.get(card.part.id).hidden=!visible;if(visible)shown++;
    }
    count.textContent=shown?number(shown)+' / '+number(cards.length):text[7];
  }
  function createCard(card){
    const {part,cut,quantity,bands,operations,stage,run,mates}=card;
    const row=node('li'),details=node('details'),title=node('summary'),body=node('div'),info=node('div');
    row.dataset.wardrobeCutPart=part.id;row.dataset.wardrobePurchased=String(!cut);
    title.className='cad-wardrobe-cut-summary';body.className='cad-wardrobe-cut-content';info.className='cad-wardrobe-cut-meta';
    const names=node('div'),code=node('bdi',part.id),dims=node('bdi',dimensions(card,local));code.dir=dims.dir='ltr';
    code.className='cad-wardrobe-cut-code';
    const caption=[text[cut?2:3],part.material,corner?text[run==='return'?27:26]:''].filter(Boolean).join(' · ');
    names.append(node('strong',part.name),node('small',caption),dims,code);
    info.append(node('span',text[8]+' '+number(quantity)));
    if(part.backSegment)info.append(node('span',local.sheet+' '+number(part.backSegment.index)+' / '+number(part.backSegment.count)));
    if(part.type==='outline')info.append(node('span',text[28]));
    if(operations.length)info.append(node('span',text[4]+' '+number(operations.length)));
    if(part.rearRebate)info.append(node('span',local.rebate));
    if(part.rearGroove)info.append(node('span',local.groove[0]));
    if(bands.length)info.append(node('span',text[5]+' '+number(bands.length)));
    names.append(info);title.append(charts(card,'front'),names);
    if(icon)title.append(icon());
    details.append(title,body);row.append(details);
    function fill(){
      if(body.childNodes.length)return;
      body.append(node('p',text[16+shopStages.indexOf(stage)]));
      if(part.grainAxis==='x'||part.grainAxis==='y')body.append(node('p',text[10]+' · '+text[part.grainAxis==='x'?11:12]));
      if(mates.length){
        const connections=node('ul'),section=node('section');section.dataset.wardrobeCutMates='';
        for(const mate of mates){
          const line=node('li');line.append(node('bdi',mate.id),node('span',' · '+mateLine(mate,card.width,local)));connections.append(line);
        }
        section.append(node('h5',local.assembly[0]),connections);body.append(section);
      }
      if(!cut)return;
      const checks=inspectionLines(core,card,local);
      if(checks.length){
        const section=node('details'),list=node('ul');section.dataset.wardrobeCutInspection='';
        section.className='cad-wardrobe-cut-inspection';
        for(const line of checks)list.append(node('li',line));
        section.append(node('summary',local.inspection[0]),charts(card,'inspection'),list);body.append(section);
      }
      const groups=setupRows(card);
      for(const {setup,index,ops,rebate} of groups){
        const section=node('section'),heading=node('h5',text[index]+' · '+number(ops.length+Number(Boolean(rebate)))),figure=charts(card,setup);
        section.dataset.wardrobeCutSetup=setup;section.append(heading,figure);
        if(rebate)section.append(node('p',rebateCaption(rebate,local)));
        if(setup==='front'&&bands.length)section.append(node('p',text[23]+' '+mm(bands.reduce((sum,b)=>sum+b.length,0))));
        if(ops.length){const lines=node('ul');for(const op of ops)lines.append(node('li',operationLine(op,local)));section.append(lines);}
        body.append(section);
      }
    }
    details.addEventListener('toggle',()=>{
      if(!row.isConnected)return;
      if(details.open){opened.add(part.id);fill();}else opened.delete(part.id);
      animate(body,details.open);
    });
    if(opened.has(part.id)){fill();details.open=true;}
    return row;
  }
  return (next,hasCorner)=>{
    cards=next;corner=hasCorner;rows.clear();
    for(const card of cards)rows.set(card.part.id,createCard(card));
    list.replaceChildren(...rows.values());applyFilter();
  };
}

export function printableWardrobeCutCards(cards,core,name,lang='en'){
  const local=context(lang),{text,number,mm}=local;
  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const cleanLang=Object.hasOwn(copy,lang)?lang:'en';
  const chart=(card,setup)=>{
    let content='';
    diagrams(card,core,setup,(tag,attrs,caption)=>{
      const values=Object.entries(attrs).map(([key,value])=>key+'="'+escape(value)+'"').join(' ');
      if(caption!==undefined){content+=`<${tag} ${values}>${escape(caption)}</${tag}>`;return;}
      content+='<'+tag+' '+values+(tag==='svg'?'>':'/>');
    });
    return content+'</svg>';
  };
  const sections=shopStages.map((stage,index)=>{
    const pieces=cards.filter(card=>card.stage===stage);
    if(!pieces.length)return '';
    return `<section><h2>${escape(text[16+index])}</h2><div class="cards">${pieces.map(card=>{
      const {part,cut,quantity,bands,mates}=card;
      const drawings=(cut?setupRows(card):[{setup:'front',index:3,ops:[]}]).map(({setup,index,ops,rebate})=>
        `<figure>${chart(card,setup)}<figcaption>${escape(text[index])}${cut?' · '+number(ops.length+Number(Boolean(rebate))):''}${rebate?'<br>'+escape(rebateCaption(rebate,local)):''}</figcaption></figure>`).join('');
      const connections=[...new Set(mates.map(mate=>mate.id))];
      const checks=inspectionLines(core,card,local);
      return `<article><h3>${escape(part.name)}</h3><p><bdi>${escape(part.id)}</bdi> · ${escape(part.material)}${part.backSegment?' · '+escape(local.sheet)+' '+number(part.backSegment.index)+' / '+number(part.backSegment.count):''}</p><p><bdi>${escape(dimensions(card,local))}</bdi> · ${escape(text[8])} ${number(quantity)}</p>${bands.length?`<p>${escape(text[5])} ${number(bands.length)} · ${mm(bands.reduce((sum,b)=>sum+b.length,0))}</p>`:''}<div class="diagrams">${drawings}</div>${checks.length===1?`<p>${escape(checks[0])}</p>`:''}${connections.length?`<p>${escape(local.assembly[0])} · <bdi>${escape(connections.join(' / '))}</bdi></p>`:''}</article>`;
    }).join('')}</div></section>`;
  }).join('');
  return `<!doctype html><html lang="${cleanLang}" dir="${cleanLang==='ar'?'rtl':'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(text[0])} · ${escape(name)}</title><style>
  *{box-sizing:border-box}body{font:15px/1.5 system-ui,sans-serif;color:#182d33;max-width:1050px;margin:0 auto;padding:20px}h1,h2,h3,p{margin:0 0 6px}h2{margin-top:1em;break-after:avoid-page}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:8px}article{border:1px solid #7a9296;border-radius:8px;padding:8px;break-inside:avoid;overflow-wrap:anywhere}.diagrams{display:flex;gap:8px;flex-wrap:wrap}figure{margin:0;flex:1 1 4rem}svg{width:100%;height:76px;display:block}polygon,.shop-profile{fill:#eaf1ee;stroke:#253c43;stroke-width:1;vector-effect:non-scaling-stroke}circle{fill:#263840}.shop-band,.shop-edge{stroke:#365951;stroke-width:2;vector-effect:non-scaling-stroke}.shop-edge{stroke-dasharray:3 2}figcaption{font-size:.8em}@media print{body{padding:0}.cards{grid-template-columns:repeat(3,minmax(0,1fr))}}
  </style><body><header><h1>${escape(text[0])}</h1><p>${escape(name)}</p><p>${escape(text[22])}</p></header>${sections}</body></html>`;
}
