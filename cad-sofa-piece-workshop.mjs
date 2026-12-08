import {catalog,createCatalogPart} from './cad-parts-catalog.mjs?v=523';
import {mountSofaPartEditor,configureSofaPart} from './cad-sofa-part-editor.mjs?v=523';
import {mountPieceJoints} from './cad-sofa-piece-joints.mjs?v=525';

const strings={
  geometry:['الشكل','Shape','Şekil','Forme','Форма'],holes:['الثقوب','Bores','Delikler','Perçages','Отверстия'],joints:['الوصلات','Joints','Bağlantılar','Assemblages','Соединения'],
  width:['العرض','Width','Genişlik','Largeur','Ширина'],height:['الطول','Length','Uzunluk','Longueur','Длина'],thickness:['السماكة','Thickness','Kalınlık','Épaisseur','Толщина'],
  vertex:['رأس المحيط','Outline vertex','Köşe','Sommet du contour','Вершина контура'],hole:['الثقب','Bore','Delik','Perçage','Отверстие'],
  diameter:['قطر الثقب','Bore diameter','Delik çapı','Diamètre','Диаметр'],kind:['نوع الثقب','Bore type','Delik tipi','Type de perçage','Тип отверстия'],
  drill:['حفر','Drill','Delme','Perçage','Сверление'],dowel:['وتد','Dowel','Kavela','Tourillon','Шкант'],bolt:['برغي','Bolt','Cıvata','Boulon','Болт'],
  add:['إضافة ثقب','Add bore','Delik ekle','Ajouter un perçage','Добавить отверстие'],remove:['حذف الثقب','Remove bore','Deliği kaldır','Retirer le perçage','Удалить отверстие'],
  linked:['أزل الوصلة المتصلة بالثقب أولًا.','Remove the associated joint first.','Önce ilişkili bağlantıyı kaldırın.','Retirez d’abord l’assemblage associé.','Сначала удалите связанное соединение.'],
  place:['المس مكان الثقب في الرسم أو أدخل إحداثياته.','Tap the drawing or enter the bore coordinates.','Çizime dokunun veya delik koordinatlarını girin.','Touchez le dessin ou saisissez les coordonnées.','Коснитесь чертежа или введите координаты.'],
  invalid:['تحقق من الأبعاد والمحيط ومواقع الثقوب وتباعدها.','Check dimensions, outline, bore positions and spacing.','Ölçü, kontur, delik konumu ve aralığını kontrol edin.','Vérifiez les dimensions, le contour et l’espacement des perçages.','Проверьте размеры, контур и расстояния между отверстиями.'],
  apply:['تطبيق على القطعة','Apply to part','Parçaya uygula','Appliquer à la pièce','Применить к детали'],cancel:['إغلاق','Close','Kapat','Fermer','Закрыть'],
  dxf:['تنزيل رسم القص DXF','Download cutting DXF','Kesim DXF’ini indir','Télécharger le DXF de découpe','Скачать DXF раскроя'],
  draft:['رسم القطعة الحالي بالمليمتر','Current part drawing in millimetres','Geçerli parça çizimi, mm','Dessin courant de la pièce en mm','Текущий чертёж детали в мм'],
  pdf:['كتالوج التصنيع PDF','Production catalog (PDF)','Üretim kataloğu (PDF)','Catalogue de fabrication (PDF)','Производственный каталог (PDF)'],
  addPoint:['إدراج رأس على الحافة','Insert edge vertex','Kenara köşe ekle','Ajouter un sommet','Вставить вершину'],
  dropPoint:['حذف رأس','Remove vertex','Köşeyi sil','Retirer le sommet','Удалить вершину']
};
const ns='http://www.w3.org/2000/svg';
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function svg(tag,attrs){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;}
function field(host,id,label,type='number'){
  const wrap=node('label','cad-field'),input=node(type==='select'?'select':'input');
  if(type!=='select'){input.type=type;input.step='any';input.inputMode='decimal';}
  input.dataset.pieceField=id;wrap.append(node('span','',label),input);host.append(wrap);return input;
}
function button(host,id,label,fn){
  const b=node('button','cad-button',label);b.type='button';b.dataset.pieceAction=id;b.onclick=fn;host.append(b);return b;
}
const cp=v=>structuredClone(v);
const round=n=>Math.round(n*1000)/1000;
const validNumber=n=>{if(!Number.isFinite(n))throw Error('badGeometry');return n;};
function sameShape(core,a,b){
  if(!a||a.type!==b.type)return false;
  const p=core.partVertices(a),q=core.partVertices(b);
  return p.length===q.length&&p.every((v,i)=>v.every((n,j)=>Math.abs(n-q[i][j])<.001));
}
export function openPieceWorkshop({dialog,core,project,part,lang,allowed,onApply,onCancel}){
  const index=['ar','en','tr','fr','ru'].indexOf(lang),t=k=>strings[k][index<0?1:index];
  const originalHoles=cp(part.holes||[]),holes=cp(originalHoles),oldSize=core.size(part);
  let holeIndex=holes.length?0:-1,vertexIndex=0,mode='geometry',touch=null,manual=false,typed=false;
  let points=core.partVertices(part).map(v=>v.slice()),model=part,current=null,shapeEditor=null,jointEditor=null;
  const rec=part.sofaCatalog,entry=catalog.find(e=>e.id===rec?.id);
  let useRecipe=false,recipeChanged=false;
  if(entry){
    try{
      const dims=Object.fromEntries(['width','height','thickness'].map(k=>[k,Number(rec.settings[k]??part[k]??oldSize[k])]));
      useRecipe=sameShape(core,configureSofaPart(core,entry,createCatalogPart(entry.id,dims,lang),rec.settings,lang),part);
    }catch{}
  }
  const header=node('header','cad-piece-header'),name=node('h3','',part.name),close=button(header,'close',t('cancel'),onCancel);header.prepend(name);
  dialog.setAttribute('aria-label',part.name);dialog.dataset.pieceWorkshop=part.id;
  const stage=node('div','cad-piece-stage'),draw=svg('svg',{role:'img','aria-label':t('draft'),tabindex:0}),caption=node('output','cad-piece-size');
  stage.append(draw,caption);
  const modes=node('div','cad-piece-modes'),fields=node('div','cad-piece-fields'),panes={},tabs={};
  for(const key of ['geometry','holes','joints']){
    tabs[key]=button(modes,key,t(key),()=>{mode=key;paint();});
    panes[key]=node('section','cad-piece-pane');panes[key].dataset.piecePane=key;fields.append(panes[key]);
  }
  const dimensions=node('div','cad-piece-grid');panes.geometry.append(dimensions);
  const dims={};for(const k of ['width','height','thickness']){
    const control=field(dimensions,k,t(k)+' (mm)');control.value=k==='thickness'?(part.thickness??''):(oldSize[k]);
    control.min='.001';control.oninput=()=>{typed=true;if(part.type==='circle'&&k==='width')dims.height.value=control.value;paint();};dims[k]=control;
  }
  if(part.type==='circle')dims.height.readOnly=true;
  const geoHost=node('div','cad-sofa-part-tools');panes.geometry.append(geoHost);
  if(useRecipe){
    const currentRecipe={...rec.settings,quantity:part.quantity};
    shapeEditor=mountSofaPartEditor({host:geoHost,entry,lang,core,draft:currentRecipe,onChange:()=>{recipeChanged=typed=true;paint();}});
  }
  const canMoveVertex=!useRecipe&&!part.edgeConstraints?.length&&['outline','panel'].includes(part.type);
  let vpick,vx,vy;
  if(canMoveVertex){
    const manualTools=node('div','cad-piece-grid');panes.geometry.append(manualTools);
    vpick=field(manualTools,'vertex',t('vertex'),'select');vx=field(manualTools,'vertexX','X (mm)');vy=field(manualTools,'vertexY','Y (mm)');
    vpick.onchange=()=>{vertexIndex=Number(vpick.value);syncVertex();paint();};
    const move=()=>{if(vx.value===''||vy.value==='')return;points[vertexIndex]=[vx.valueAsNumber,vy.valueAsNumber];manual=typed=true;paint();};
    vx.oninput=vy.oninput=move;
    button(manualTools,'addPoint',t('addPoint'),()=>{
      if(points.length>=core.limits.vertices)return;
      const a=points[vertexIndex],b=points[(vertexIndex+1)%points.length];
      points.splice(++vertexIndex,0,[round((a[0]+b[0])/2),round((a[1]+b[1])/2)]);manual=typed=true;syncVertex();paint();
    });
    button(manualTools,'dropPoint',t('dropPoint'),()=>{
      if(points.length<=3)return;points.splice(vertexIndex,1);vertexIndex=Math.min(vertexIndex,points.length-1);manual=typed=true;syncVertex();paint();
    });
    syncVertex();
  }
  function syncVertex(){
    if(!vpick)return;
    vpick.replaceChildren(...points.map((_,i)=>new Option(String(i+1),String(i))));vpick.value=String(vertexIndex);
    vx.value=points[vertexIndex][0];vy.value=points[vertexIndex][1];
  }
  const anchors=new WeakMap(holes.map(h=>[h,{x:h.x,y:h.y}]));
  const boreControls=node('div','cad-piece-grid');panes.holes.append(node('p','cad-muted',t('place')),boreControls);
  const bore=field(boreControls,'bore',t('hole'),'select'),x=field(boreControls,'x','X (mm)'),y=field(boreControls,'y','Y (mm)'),diameter=field(boreControls,'diameter',t('diameter')+' (mm)'),kind=field(boreControls,'kind',t('kind'),'select');
  for(const k of ['drill','dowel','bolt'])kind.add(new Option(t(k),k));
  diameter.min='.001';
  const boreButtons=node('div','cad-tools');panes.holes.append(boreButtons);
  button(boreButtons,'addBore',t('add'),()=>{
    if(holes.length>=64)return;
    const n=core.size(model);holeIndex=holes.length;holes.push({x:round(n.width/2),y:round(n.height/2),kind:'drill',diameter:6});
    typed=true;syncBore();paint();
  });
  const remove=button(boreButtons,'removeBore',t('remove'),()=>{
    if(holeIndex<0)return;if(jointEditor.uses(holes[holeIndex])){note.textContent=t('linked');return;}
    holes.splice(holeIndex,1);holeIndex=Math.min(holeIndex,holes.length-1);typed=true;syncBore();paint();
  });
  function syncBore(){
    bore.replaceChildren(...holes.map((h,i)=>new Option((i+1)+' · Ø '+h.diameter,String(i))));bore.value=String(holeIndex);
    const h=holes[holeIndex];
    for(const ctl of [x,y,diameter,kind,remove])ctl.disabled=!h;
    if(h){x.value=h.x;y.value=h.y;diameter.value=h.diameter;kind.value=h.kind;}else{x.value=y.value=diameter.value='';}
  }
  function updateBore(){
    const h=holes[holeIndex];if(!h)return;
    const next={x:x.valueAsNumber,y:y.valueAsNumber,diameter:diameter.valueAsNumber,kind:kind.value};
    if(Number.isFinite(next.x)&&Number.isFinite(next.y)){
      const old=anchors.get(h)||h;
      if(Number.isFinite(old.x)&&Number.isFinite(old.y))jointEditor.moveAnchor(old,next,0,0);
      anchors.set(h,{x:next.x,y:next.y});
    }
    Object.assign(h,next);typed=true;paint();
  }
  bore.onchange=()=>{holeIndex=Number(bore.value);syncBore();paint();};
  x.oninput=y.oninput=diameter.oninput=kind.onchange=updateBore;
  const footer=node('footer','cad-piece-footer'),note=node('output','cad-status');
  note.setAttribute('role','status');
  const download=node('a','cad-button',t('dxf'));download.dataset.pieceDxf='';
  download.download=(part.name.replace(/[<>:"/\\|?*]/g,'_').slice(0,75)||'part')+'.dxf';
  footer.append(download);const apply=button(footer,'apply',t('apply'),()=>{if(current&&allowed()){try{onApply(core.validateProject(current));}catch{note.textContent=t('invalid');}}});apply.classList.add('cad-primary');
  if(project.parts.some(p=>p.sofaCatalog||p.furnitureUnit)){
    const print=button(panes.geometry,'productionPdf',t('pdf'),async()=>{
      if(!current||!allowed())return;
      print.disabled=true;
      try{
        const module=await import('./cad-sofa-production-pdf.mjs?v=524');
        if(current&&dialog.open&&allowed())await module.openSofaProductionPdf({project:current,lang,core,host:dialog,active:()=>dialog.open&&allowed()});
      }catch{note.textContent=t('invalid');}finally{print.disabled=false;}
    });
  }
  dialog.append(header,stage,modes,fields,note,footer);
  function geometry(){
    const w=validNumber(dims.width.valueAsNumber),h=validNumber(dims.height.valueAsNumber),depth=dims.thickness.value===''?undefined:validNumber(dims.thickness.valueAsNumber);
    if(w<=0||h<=0||depth!==undefined&&depth<=0)throw Error('badGeometry');
    let next={...part};delete next.holes;
    if(useRecipe&&(recipeChanged||w!==oldSize.width||h!==oldSize.height||depth!==part.thickness)){
      const base=createCatalogPart(entry.id,{width:w,height:h,thickness:depth??entry.thickness},lang);
      const measured=shapeEditor.apply(base);
      for(const key of ['width','height','radius','profile','points','diameter'])delete next[key];
      Object.assign(next,measured,{id:part.id,name:part.name,x:part.x,y:part.y});
      const settings=shapeEditor.snapshot();
      if(settings.finish===rec.settings.finish&&settings.grade===rec.settings.grade){
        next.material=part.material;
        if(part.finish)next.finish=part.finish;else delete next.finish;
      }
      next.sofaCatalog={id:entry.id,settings:{...shapeEditor.snapshot(),width:w,height:h,thickness:depth??entry.thickness}};
    }else if(!useRecipe&&(manual||w!==oldSize.width||h!==oldSize.height)){
      delete next.sofaCatalog;
      if(manual||part.type==='outline'){
        const scaled=points.map(([a,b])=>[a*w/oldSize.width,b*h/oldSize.height]);
        const outline=core.makeOutline(scaled);
        if(Math.abs(outline.x)>.0001||Math.abs(outline.y)>.0001)throw Error('badGeometry');
        Object.assign(next,outline,{x:part.x,y:part.y});
      }else if(part.type==='circle'){next.diameter=w;}
      else Object.assign(next,{width:w,height:h});
    }
    if(depth!==undefined)next.thickness=depth;else delete next.thickness;
    return core.validatePart(next);
  }
  function read(){const shaped=geometry();return core.validatePart({...shaped,holes});}
  jointEditor=mountPieceJoints({core,host:panes.joints,project,part,lang,read,ui:{node,field,button},onChange:()=>{typed=true;paint();}});
  let bounds=null,oldURL='',oldDxf='';
  function paint(){
    for(const key of Object.keys(panes)){panes[key].hidden=key!==mode;tabs[key].setAttribute('aria-pressed',String(key===mode));}
    let next=null,currentDxf='';
    try{
      model=geometry();next=core.validatePart({...model,holes});
      const snapshot={...project,parts:project.parts.map(p=>p.id===part.id?next:p),joints:jointEditor.values(next.thickness)};
      if(!snapshot.joints.length)delete snapshot.joints;
      current=jointEditor.pending()?null:snapshot;
      currentDxf=core.exportDxf({...core.emptyProject(part.name),parts:[{...next,x:0,y:0}]});
      note.textContent=jointEditor.pending()?jointEditor.pendingMessage():'';
    }catch{current=null;note.textContent=t('invalid');}
    apply.disabled=!current||!allowed();
    if(currentDxf!==oldDxf){
      if(oldURL)URL.revokeObjectURL(oldURL);oldDxf=currentDxf;oldURL='';
      if(currentDxf){oldURL=URL.createObjectURL(new Blob([currentDxf],{type:'application/dxf'}));download.href=oldURL;}
      else download.removeAttribute('href');
    }
    download.setAttribute('aria-disabled',String(!currentDxf));
    if(!touch){const dim=core.size(model);const margin=Math.max(dim.width,dim.height)*.09;
      bounds=[-margin,-dim.height-margin,dim.width+margin*2,dim.height+margin*2];draw.setAttribute('viewBox',bounds.join(' '));}
    draw.replaceChildren();
    const verts=core.partVertices(model);draw.append(svg('polygon',{points:verts.map(([a,b])=>a+','+(-b)).join(' '),class:'cad-piece-stock'}));
    const dim=core.size(model),unit=Math.max(bounds[2]/Math.max(draw.clientWidth,180),bounds[3]/Math.max(draw.clientHeight,140));
    const marker=(cx,cy,index,role,active)=>{
      const g=svg('g',{['data-piece-'+role]:index});g.append(svg('circle',{cx,cy,r:unit*13,fill:'transparent'}),svg('circle',{cx,cy,r:unit*(active?4:3),class:active?'cad-piece-marker chosen':'cad-piece-marker'}));draw.append(g);
    };
    holes.forEach((h,i)=>{if([h.x,h.y,h.diameter].every(Number.isFinite)&&h.diameter>0){
      draw.append(svg('circle',{cx:h.x,cy:-h.y,r:h.diameter/2,class:'cad-piece-bore'}));
      if(mode==='holes'||mode==='joints')marker(h.x,-h.y,i,'hole',i===holeIndex);
    }});
    if(mode==='geometry'&&canMoveVertex)verts.forEach(([a,b],i)=>marker(a,-b,i,'vertex',i===vertexIndex));
    caption.textContent=dim.width.toFixed(1)+' × '+dim.height.toFixed(1)+(model.thickness?' × '+model.thickness:'')+' mm';
    if(mode==='joints')jointEditor.refresh();
  }
  function position(ev){const p=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(draw.getScreenCTM().inverse());return [round(p.x),round(-p.y)];}
  function setAt(ev){
    const [a,b]=position(ev);
    if(touch.kind==='hole'){x.value=a;y.value=b;updateBore();}
    else{points[vertexIndex]=[a*oldSize.width/Number(dims.width.value),b*oldSize.height/Number(dims.height.value)];
      manual=typed=true;syncVertex();paint();}
  }
  draw.addEventListener('pointerdown',ev=>{
    if(!ev.isPrimary||ev.button!==0||!allowed())return;
    const hitHole=ev.target.closest('[data-piece-hole]'),hitVertex=ev.target.closest('[data-piece-vertex]');
    if(mode==='joints'&&hitHole){jointEditor.selectSource?.(Number(hitHole.dataset.pieceHole));return;}
    if(mode==='holes'){
      if(hitHole){holeIndex=Number(hitHole.dataset.pieceHole);syncBore();}
      else if(holeIndex<0){
        const [x,y]=position(ev);holes.push({x,y,diameter:6,kind:'drill'});holeIndex=0;syncBore();typed=true;
      }
      touch={id:ev.pointerId,kind:'hole',moving:!hitHole,start:[ev.clientX,ev.clientY]};
    }else if(mode==='geometry'&&hitVertex){vertexIndex=Number(hitVertex.dataset.pieceVertex);syncVertex();touch={id:ev.pointerId,kind:'vertex',start:[ev.clientX,ev.clientY]};}
    else return;
    ev.preventDefault();draw.setPointerCapture(ev.pointerId);if(touch.moving)setAt(ev);else paint();
  });
  draw.addEventListener('pointermove',ev=>{if(touch?.id===ev.pointerId&&(touch.moving||Math.hypot(ev.clientX-touch.start[0],ev.clientY-touch.start[1])>3)){touch.moving=true;setAt(ev);}});
  const end=()=>{if(touch){touch=null;paint();}};
  draw.addEventListener('pointerup',end);draw.addEventListener('pointercancel',end);draw.addEventListener('lostpointercapture',end);
  const resize=new ResizeObserver(()=>{if(dialog.isConnected&&allowed()&&!touch)paint();});resize.observe(stage);
  syncBore();paint();
  return {dirty:()=>typed&&(current===null||JSON.stringify(current)!==JSON.stringify(core.validateProject(project))),dispose:()=>{resize.disconnect();if(oldURL)URL.revokeObjectURL(oldURL);}};
}
