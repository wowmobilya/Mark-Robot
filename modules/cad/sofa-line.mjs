// All stations refer to the original posed objects so the viewer can isolate
// exactly the pieces on a work ticket. A part can pass through several stations.
import {requestDrawing} from './sofa-fit-docs.mjs?v=610';
import {fittingRows} from './sofa-fittings.mjs?v=608';
const order=['cut','frame','deck','hardware','webbing','foam','cover','assembly','inspect','pack'];
const quantity=parts=>parts.reduce((n,p)=>n+p.quantity,0);
const wood=new Set(['oak','walnut','turkish-walnut','american-walnut','plywood']);

function groupBy(items,key){
  const groups=new Map();
  for(const item of items){
    const id=key(item);
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(item);
  }
  return groups;
}

function family(part){
  if(part.finish==='brushed-aluminium')return 'hardware';
  if(part.finish==='webbing')return 'webbing';
  if(part.finish==='foam')return 'foam';
  if(/(?:^|-)(?:sofaFoot|foot|hardware|connector|fastener|bracket)(?:-|$)/.test(part.id))return 'hardware';
  // Curved plinths and feet are reference solids, not upholstery or flat cuts.
  if(part.fabrication===false&&!wood.has(part.finish))return 'cover';
  if(/(?:^|-)(?:seatDeck|back|tableTop|tableShelf)(?:-|$)/.test(part.id))return 'deck';
  return 'frame';
}

export function planSofaLine(parts){
  const groups=Object.fromEntries(order.map(id=>[id,[]]));
  const ids=new Set();
  for(const part of parts){
    if(!part?.id||ids.has(part.id))throw Error('invalidProject');
    ids.add(part.id);
    if(!Number.isSafeInteger(part.quantity)||part.quantity<1||part.quantity>9999)throw Error('badQuantity');
    const id=family(part);
    groups[id].push(part);
    // A continuous cover wraps the whole bench. Its internal foam slabs
    // still need their own profiles but do not get individual outer covers.
    if(id==='foam'&&!/-core-(?:seat-foam|overlay)-/.test(part.id))groups.cover.push(part);
    if((id==='frame'||id==='deck')&&part.fabrication!==false&&wood.has(part.finish))groups.cut.push(part);
  }
  for(const id of ['assembly','inspect','pack'])groups[id]=parts.slice();
  return {count:quantity(parts),stations:order.filter(id=>groups[id].length).map(id=>({
    id,parts:groups[id],count:quantity(groups[id])
  }))};
}

function csv(rows){
  function cell(v){
    let text=String(v??'');
    if(typeof v==='string'&&/^\s*[=+@-]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  }
  return '\ufeff'+rows.map(row=>row.map(cell).join(';')).join('\r\n')+'\r\n';
}

const notes=[
  'مراجعة ورشة • Atölye kontrolü • Workshop review',
  'المقاسات بالملليمتر. ملفات DXF حدود صافية بمقياس 1:1. راجع اتجاه الألياف وسماحات القطع والتثبيت وإعدادات الماكينة قبل التشغيل.',
  'Ölçüler mm. DXF dosyaları 1:1 net konturlardır. İşleme öncesi lif yönünü, payları, bağlamayı ve makine ayarlarını kontrol edin.',
  'DXF profiles are net 1:1 outlines in mm. Verify grain, allowances, fixtures and CAM setup before machining.',
  'اعتمد مقاسات العينة لوصلات الهيكل والأرجل والإكسسوارات. الكميات تقتصر على القطع المرسومة. لا تشمل هدر القص أو بدل تثبيت الأشرطة.',
  'Bağlantı, ayak ve aksesuarları numunede doğrulayın. Sayım yalnızca çizilen parçaları içerir. Fire ve kolon sabitleme payı hariçtir.',
  'Only modelled components are counted. Confirm joints, feet and fittings on the sample. Waste and webbing attachment allowances are excluded.',
  'مساحة القماش تقدير لسطوح المجسّم. جدول الوسائد المستطيلة والمستديرة الزوايا يخص مستطيلات القص الأولية فقط. راجع الباترون على العينة.',
  'Kumaş alanı model yüzeylerinin tahminidir. Dikdörtgen ve yuvarlatılmış minderler için ön kesim dikdörtgenleri verilmiştir. Kalıbı numunede deneyin.',
  'Fabric area estimates closed surfaces. Cushion rectangles are rough blanks for rectangular and rounded cushions only. Verify patterns on the sample.'
];
const packing=[
  'طابق رموز القطع لكل وحدة مع القائمة، واحمِ الحواف والقماش وراجع العدد قبل التغليف.',
  'Check each unit against the parts list, protect edges and fabric and verify quantities before packing.',
  'Her modülü parça listesiyle karşılaştırın, kenarları ve kumaşı koruyun ve paketlemeden önce adedi kontrol edin.',
  'Vérifiez les pièces par module, protégez les chants et le tissu et contrôlez les quantités avant emballage.',
  'Сверьте детали каждого модуля, защитите кромки и ткань и проверьте количество перед упаковкой.'
];
const json=value=>JSON.stringify(value,null,2);

// The native planner requires an explicit shop stock and preserves the grain
// direction. Withhold the entire sheet set if any plywood blank cannot fit.
async function nestPlywood(parts,stock,core,put){
  const {planSheets,sheetDxf}=await import('../../cad-sheet-layout.mjs?v=524');
  const {width,height,margin,kerf}=stock;
  const setup={width,height,margin,kerf};
  const unfit=parts.filter(p=>{
    const size=core.size(p);
    return size.width>width-2*margin||size.height>height-2*margin;
  });
  const sheets=planSheets(unfit.length?[]:parts,setup,core);
  const layout={setup,unfit:unfit.map(p=>p.id),sheets:[]};
  if(unfit.length){
    put('plywood/UNFIT.csv',csv([['القطعة / Parça','العرض / En mm','الطول / Boy mm','العرض المتاح / Net en mm','الطول المتاح / Net boy mm'],
      ...unfit.map(p=>[p.id,core.size(p).width,core.size(p).height,width-2*margin,height-2*margin])]));
    return layout;
  }
  const labels=[['اللوح / Plaka','القطعة / Parça','النسخة / Kopya','X mm','Y mm','العرض / En mm','الطول / Boy mm','السماكة / Kalınlık mm']];
  for(const [i,sheet] of sheets.entries()){
    const path='plywood/sheet-'+(i+1)+'.dxf';
    put(path,sheetDxf(sheet,width,height,core));
    const ids=sheet.placements.map(({part,copy,x,y,width,height})=>{
      labels.push([i+1,part.id,copy,x,y,width,height,sheet.thickness]);
      return part.id;
    });
    layout.sheets.push({path,ids,material:sheet.material,thickness:sheet.thickness});
  }
  put('plywood/pieces.csv',csv(labels));
  return layout;
}

// A visual marker for the rough cushion blanks only. Never imply a complete
// marker if the planner omitted a panel or hit its preview limit.
function rollSvg(result,rollWidth){
  if(!result.rollLength||result.placements.length!==result.panelCount)return '';
  const palette={face:'#bcd9de',widthBoxing:'#e8d0ab',lengthBoxing:'#c8d2bb'};
  const rects=result.placements.map(({x,y,width,length,kind})=>
    '<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+length+'" fill="'+palette[kind]+'"><title>'+kind+' · '+width+' × '+length+' mm</title></rect>');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+rollWidth+' '+result.rollLength+'" stroke="#344751" stroke-width="2"><title>'+rollWidth+' × '+result.rollLength+' mm · Ön kesim / قص أولي</title>'+rects.join('')+'</svg>';
}

// Take a snapshot before loading the export tools. A rapid edit during import
// must not change the ZIP independently of its saved design.
async function writeComfort(design,model,manifest,put){
  if(!design?.units||!model.some(p=>p.id.includes('-core-seat-foam-')))return;
  const [{comfortFor,estimateComfort},{supplies}]=await Promise.all([
    import('./sofa-comfort.mjs?v=613'),import('./sofa-supplies.mjs?v=610')
  ]);
  const rows=[['الوحدة / Modül','النوع / Tür','المرجع / Referans','mm','kg/m³','N 40%','العدد / Adet','L ≈','m ≈','Kaynak / المصدر']];
  const units=design.units.map((_,i)=>({id:'unit-'+i}));
  for(const [i,u] of design.units.entries()){
    const {foam,band,overlay}=comfortFor(design,i),q=estimateComfort(design,i,{parts:model,units});
    const add=(item,depth,litres)=>rows.push([i+1,item.kind,item.label,depth,item.density,item.hardness.join('–'),'',litres.toFixed(3),'',item.source]);
    add(foam,u.seatFoam-(q.top?20:0),q.volume);
    if(q.top)add(overlay,20,q.top);
    if(q.count)rows.push([i+1,'elastic',band.label,band.width,'','',q.count,'',q.metres.toFixed(3),band.source]);
    else rows.push([i+1,'deck','Kontrplak','','','','','','','']);
    for(const s of supplies)if(design.supplies?.[i]?.[s.type]===s.id)
      rows.push([i+1,s.type+' (aday)',s.name,'','','','','','',s.url]);
  }
  manifest.comfort={path:'upholstery-review.csv',reviewRequired:true,webbing:'projected spans before tension and anchoring'};
  put(manifest.comfort.path,csv(rows));
}
export async function exportSofaLine({parts,core,lang='ar',name,design,machines={},fabric={},stock,route:review=[]}){
  if(!parts.length)throw Error('emptyDrawing');
  const model=parts.map(p=>core.validatePart(p));
  if(model.some(p=>!p.thickness))throw Error('badGeometry');
  const plan=planSofaLine(model),saved=json(design),selected={...machines};
  const steps=review.map(row=>row.slice());
  const selectedStock=stock&&{...stock};
  const {rollWidth=1400,seamAllowance=15,repeatWidth=0,repeatLength=0}=fabric;
  const roll={rollWidth,seamAllowance,repeatWidth,repeatLength};
  const [{zipSync,strToU8},{sofaTakeoff,stageCutProject},{sofaProductionGuide},{estimateCushionFabric},{assessFactoryPart,isSawRectangle}]=await Promise.all([
    import('../../vendor/fflate/0.8.4/browser.mjs'),import('../../cad-sofa-workshop.mjs?v=499'),
    import('../../cad-sofa-production-guide.mjs?v=524'),import('../../cad-cushion-fabric.mjs?v=474'),
    import('./bedroom-factory-fit.mjs?v=595')
  ]);
  const files={},put=(path,text)=>{files[path]=strToU8(text);};
  const guide=sofaProductionGuide(model,lang);
  const manifest={name,units:'mm',count:plan.count,reviewRequired:true,stations:[],profiles:[],projects:[],
    sources:guide.flatMap(item=>item.source?[item.source]:[])};
  if(saved){
    put('design.json',saved);
    await writeComfort(JSON.parse(saved),model,manifest,put);
  }
  const instructions=notes.slice();
  const original=saved?JSON.parse(saved):null;
  if(original?.mounts!==undefined||model.some(p=>p.id.includes('-hardware-emaks-'))){
    const {writeMountReview}=await import('./sofa-mount-export.mjs?v=614');
    writeMountReview({core,design:original,model,manifest,put,csv,instructions});
  }
  const fittings=fittingRows(original);
  if(steps.length){
    manifest.process={path:'process-review.csv',reviewRequired:true};
    put(manifest.process.path,csv([['الوحدة / Modül','الترتيب / Sıra','ID','المرحلة / Adım','الطريقة / Yöntem','تنبيه / Not','مراجعة الجلسة / Oturum kontrolü','المصدر / Kaynak'],...steps]));
  }
  if(fittings.length){
    const [{planFittings},{buildSofa}]=await Promise.all([import('./sofa-fit-plan.mjs?v=610'),import('./sofa-design.mjs?v=614')]);
    const {rows,hidden}=planFittings(original,buildSofa(core,k=>k,original));
    manifest.fittings={path:'doctor-sofa.csv',reviewRequired:true,items:fittings,
      positions:'fit-review.csv',request:'technical-request-tr.txt',drillTemplates:[],substitutionsForReview:hidden};
    if(hidden.length){
      instructions.push('راجع بدائل الأرجل قبل القص. تتضمن قائمة القص الأرجل الأصلية حتى اعتماد البديل.',
        'Kesim listesinde orijinal ayaklar var. Kesimden önce ayak değişimini doğrulayın.',
        'Stock feet remain in the cut list. Resolve these substitutions before cutting.',...hidden);
    }
    put('technical-request-tr.txt',requestDrawing(fittings));
    put('fit-review.csv',csv([['Unit','Product ID','Code','Region (concept)','Requested','Shown','Review','Drilling','Backing check'],
      ...rows.map((r,k)=>[r.unit,r.id,fittings[k].code,r.site,r.qty,r.shown,r.status,r.drilling,r.requiresSubstrate?'solid-backing-required':''])]));
    put('doctor-sofa.csv',csv([['الوحدة / Modül','Ürün ID','Kod','القطعة','Ürün','Product','العدد / Adet','Preview','URL'],
      ...fittings.map((f,k)=>[f.unit,f.id,f.code,f.ar,f.tr,f.en,f.qty,rows[k].shown?'reference-3d':'detail-3d',f.url])]));
    instructions.push('Doctor Sofa · قائمة مراجعة للمشتريات. المرجع ثلاثي الأبعاد تقريبي. لا تستخرج ثقوبًا من العرض.',
      'Doctor Sofa · Satın alma kontrol listesi. 3D örnekten delik ölçüsü almayın.',
      'Doctor Sofa · Procurement review. Reference geometry is illustrative. Do not drill from it.');
  }
  if(model.some(p=>p.id.endsWith('-skin-roll'))){
    instructions.push(
      'المسند الملتف والإطار المعدني والتنجيد المتصل مراجع تجميع. يجب اعتماد قالب الانحناء والباترون ومثبتات المعدن على عينة قبل الإنتاج.',
      'Saran sırt, metal aksam ve tek parça döşeme montaj referansıdır. Büküm kalıbı, döşeme patronu ve bağlantıları üretim öncesi numunede doğrulayın.',
      'Wrapped backs, metalwork and continuous upholstery are assembly references. Validate bending forms, sewing patterns and metal fixings on a prototype before production.'
    );
  }
  put('README.txt',instructions.join('\r\n'));
  const units=groupBy(model,p=>p.furnitureUnit?.id??'');
  for(const [unit,items] of units){
    const path='cad/unit-'+(manifest.projects.length+1)+'.markcad.json';
    const project=core.emptyProject(items[0].furnitureUnit?.name||name||'Sofa');
    project.parts=items;
    put(path,core.exportProject(project));
    manifest.projects.push({unit,path});
  }
  const layer=id=>plan.stations.find(s=>s.id===id)?.parts||[];
  const plywood=layer('cut').filter(p=>p.finish==='plywood');
  if(selectedStock&&plywood.length)manifest.plywood=await nestPlywood(plywood,selectedStock,core,put);
  const takeoff=sofaTakeoff(model.filter(p=>family(p)!=='hardware'&&
    !(p.fabrication===false&&wood.has(p.finish))),core);
  if(model.some(p=>p.id.includes('-core-seat-foam-'))){
    const surface=sofaTakeoff(layer('cover'),core).rows.find(r=>r.key==='fabric');
    takeoff.rows=takeoff.rows.filter(r=>r.key!=='fabric');
    if(surface)takeoff.rows.push(surface);
  }
  put('materials.csv',csv([['الرمز / Kod','الخامة / Malzeme','السماكة / Kalınlık mm','عرض الشريط / Kolon eni mm','العدد / Adet','الصافي / Net','الوحدة / Birim'],
    ...takeoff.rows.map(r=>[r.key,r.material,r.gauge,r.stripWidth,r.count,Number(r.amount.toFixed(8)),r.unit])]));
  const profileFor=new Map();
  function profile(stage,items,drawing){
    const path='dxf/'+stage+'-'+(manifest.profiles.length+1)+'.dxf';
    put(path,core.exportDxf(drawing));
    for(const p of items)profileFor.set(p.id,path);
    const {thickness,material,finish}=items[0];
    manifest.profiles.push({path,stage,thickness,material,finish,count:quantity(items),
      parts:items.map(({id,quantity})=>({id,quantity}))});
  }
  for(const id of ['frame','deck']){
    const grouped=groupBy(takeoff.layers[id],p=>JSON.stringify([p.finish,p.material,p.thickness]));
    for(const [stock,items] of grouped){
      if(wood.has(items[0].finish))profile(id,items,stageCutProject(takeoff,id,core,stock));
    }
  }
  // Preserve each foam outline, including curved seats. Arrange blank copies
  // clear of one another without implying stock nesting or compression.
  const foam=layer('foam').filter(p=>p.fabrication!==false);
  for(const items of groupBy(foam,p=>JSON.stringify([p.material,p.thickness])).values()){
    if(quantity(items)>core.limits.parts)throw Error('tooLarge');
    const drawing=core.emptyProject('Sofa foam');
    let x=0;
    for(const {pose,...p} of items){
      for(let n=0;n<p.quantity;n++){
        drawing.parts.push({...p,id:'foam-'+drawing.parts.length,x,y:0,quantity:1});
        x+=core.size(p).width+20;
      }
    }
    profile('foam',items,drawing);
  }
  const blanks=foam.filter(p=>['panel','rounded'].includes(p.type)&&!p.profile);
  const patterns=[['اللون / Renk','القطعة / Parça','العرض / En mm','الطول / Boy mm','العدد / Adet','يتّسع للفة / Topa sığar']];
  manifest.cushions={...roll,batches:[]};
  for(const [color,items] of groupBy(blanks,p=>p.faceColors?.top||'')){
    const result=estimateCushionFabric(items,{...roll,placementLimit:256});
    const batch={color,parts:items.map(p=>p.id),rollLength:result.rollLength,panelCount:result.panelCount};
    const svg=rollSvg(result,rollWidth);
    if(svg){
      batch.path='fabric/roll-'+(manifest.cushions.batches.length+1)+'.svg';
      put(batch.path,svg);
    }
    manifest.cushions.batches.push(batch);
    for(const g of result.groups)patterns.push([color,g.kind,g.width,g.length,g.quantity,result.unfitPanels.includes(g)?'لا / Hayır':'نعم / Evet']);
  }
  if(blanks.length)put('cushion-blanks.csv',csv(patterns));
  const route=[['المرحلة / İstasyon','الآلة / Makine','العدد / Adet','المهمة / Görev','التالية / Sonraki','الملف / Dosya']];
  for(const [index,{id,count,parts:items}] of plan.stations.entries()){
    const machine=selected[id]||'',next=plan.stations[index+1]?.id||'';
    const path='stations/'+String(index+1).padStart(2,'0')+'-'+id+'.csv';
    const step={deck:'support',webbing:'support',hardware:'finish',assembly:'finish'}[id]||id;
    const task=guide.find(item=>item.id===step)?.description||packing[Math.max(0,['ar','en','tr','fr','ru'].indexOf(lang))];
    manifest.stations.push({id,count,machine,next,path,task});
    route.push([id,machine,count,task,next,path]);
    const rows=[['الوحدة / Modül','الرمز / Kod','القطعة / Parça','الفئة / Grup','الخامة / Malzeme','اللون / Renk',
      'العرض / En mm','الطول / Boy mm','السماكة / Kalınlık mm','العدد / Adet','DXF','ملاءمة المقاس / Ölçü kontrolü','مراجعة / Kontrol','المصدر / Kaynak']];
    if(id==='assembly')rows[0].push('X mm','Y mm','Z mm','RX °','RY °','RZ °');
    for(const p of items){
      const {width,height}=core.size(p);
      let fit;
      if(id==='cut'&&machine){
        const kind=machine.startsWith('AES ')?'router':'saw';
        fit=assessFactoryPart(kind,machine,{part:p,width,height,cut:true});
        if(kind==='saw'&&!isSawRectangle(p)){
          fit.reasons.push('requires-profile');
          if(fit.status==='within')fit.status='unverified';
        }
      }
      rows.push([p.furnitureUnit?.id,p.id,p.name,family(p),p.material,p.faceColors?.top||p.finish,width,height,p.thickness,p.quantity,
        profileFor.get(p.id),fit?.status,fit?.reasons.join(', '),fit?.source]);
      if(id==='assembly')rows.at(-1).push(...(p.pose?.origin||['','','']),...(p.pose?.rotation||['','','']));
    }
    put(path,csv(rows));
  }
  put('route.csv',csv(route));
  put('manifest.json',json(manifest));
  return new Blob([zipSync(files,{level:3})],{type:'application/zip'});
}
