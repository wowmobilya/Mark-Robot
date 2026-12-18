import {fabricAssignments,mergeFabrics,dressArcFile} from './modules/cad/arc-fabric-assignments.mjs?v=524';
import {appendPillows,pillowControls,pillowIssue,validatePillows} from './modules/cad/arc-throw-pillows.mjs?v=522';
import {validateFoamRecipes,foamSchedule} from './modules/cad/arc-foam-schedule.mjs?v=521';
import {createExplodedParts} from './mark-designer/web/model-explode.mjs?v=521';
import {normalizeRecords,shopRecords} from './modules/cad/sofa-shop-records.mjs';
import {editorText,partText} from './cad-arc01-editor-i18n.mjs?v=524';
import {workshopTools} from './modules/cad/sofa-workshop-tools.mjs';
export const projectFormat='markcad-arc01';
const axes=['width','height','depth'];
import {arcSizes,findArcSize} from './cad-arc01-sizes.mjs?v=509';

function projectSize(project){
  const [width,height,depth]=project.dimensions;
  return findArcSize(width,depth,height);
}

export function productionIssues(project){
  const [width,height,depth]=project.dimensions;
  const family=arcSizes.filter(size=>size.width===width);
  const issues=[];
  if(!family.length)issues.push('width');
  const candidates=family.length?family:arcSizes;
  if(!candidates.some(size=>size.depth===depth))issues.push('depth');
  if(!candidates.some(size=>size.height===height))issues.push('height');
  if(!issues.length&&!projectSize(project))issues.push('combination');
  if(Object.keys(project.edits).length)issues.push('parts');
  if(project.throwPillows?.count)issues.push('pillows');
  return issues;
}

export function productionFile(project){
  if(project.throwPillows?.count||Object.keys(project.edits).length)return null;
  return projectSize(project)?.archive??null;
}
export function localProductionRequest(project){
  const [width,height,depth]=project.dimensions;
  if(project.throwPillows?.count||Object.keys(project.edits).length||![[width,2600,2800],[depth,1000,1040],[height,760,800]]
    .every(([n,min,max])=>Number.isInteger(n)&&n>=min&&n<=max))return null;
  return {format:'markcad-arc01-production-request',source:'P01',units:'mm',width,depth,height};
}
const finite=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
const triplet=(v,check)=>Array.isArray(v)&&v.length===3&&v.every(check);
const text=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;

export function defaults(model){
  return {format:projectFormat,version:1,source:'P01',units:'mm',name:'wow sofa',
    dimensions:axes.map(key=>model.nominal_dimensions_mm[key]),stage:model.stages[0].id,edits:{}};
}

export function validateProject(project,model){
  if(project?.format!==projectFormat||project.version!==1||project.source!=='P01'||project.units!=='mm'||
     !text(project.name,96)||!triplet(project.dimensions,n=>finite(n,250,6000))||
     !model.stages.some(stage=>stage.id===project.stage)||
     !project.edits||Object.getPrototypeOf(project.edits)!==Object.prototype)throw Error('Invalid project');
  const parts=new Set(model.parts.map(part=>part.part_id));
  const edits={};
  for(const [id,edit] of Object.entries(project.edits)){
    if(!parts.has(id)||!edit||!triplet(edit.size,n=>finite(n,.1,6000))||
       !triplet(edit.offset,n=>finite(n,-6000,6000))||!text(edit.material,96)||
       !/^#[0-9a-f]{6}$/i.test(edit.color)||typeof edit.hidden!=='boolean')throw Error('Invalid part');
    edits[id]={size:[...edit.size],offset:[...edit.offset],material:edit.material.trim(),color:edit.color,hidden:edit.hidden};
  }
  return {...defaults(model),name:project.name.trim(),dimensions:[...project.dimensions],stage:project.stage,edits,...validatePillows(project.throwPillows),...validateFoamRecipes(project.foamRecipes,model.parts),...normalizeRecords(project.shopRecords),...fabricAssignments(project.upholstery)};
}

export function readAssembly(bytes){
  const view=new DataView(bytes);
  const length=view.getUint32(12,true);
  if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||
     view.getUint32(8,true)!==bytes.byteLength||view.getUint32(16,true)!==0x4e4f534a||
     length>bytes.byteLength-28)throw Error('Invalid assembly');
  return {gltf:JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length))),
    binary:bytes.slice(20+length)};
}

const toLinear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const toDisplay=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
function nativeColor(gltf,node){
  const mesh=gltf.meshes[node.mesh];
  const material=gltf.materials[mesh.primitives[0].material];
  return '#'+material.pbrMetallicRoughness.baseColorFactor.slice(0,3)
    .map(channel=>Math.round(toDisplay(channel)*255).toString(16).padStart(2,'0')).join('');
}
export function partDefaults(gltf,part){
  const node=gltf.nodes.find(node=>node.name===part.part_id);
  return {size:[0,2,1].map(axis=>part.bounds_mm.size[axis]),offset:[0,0,0],
    color:nativeColor(gltf,node),material:part.material,hidden:false};
}

const binaryChunks=new WeakMap();
export function renderAssembly(assembly,model,project,stage,isolatedPart=null){
  const gltf=structuredClone(assembly.gltf);
  const parts=new Map(model.parts.map(part=>[part.part_id,part]));
  const ratio=project.dimensions.map((dimension,i)=>dimension/model.nominal_dimensions_mm[axes[i]]);
  const visible=[];
  for(const [index,node] of gltf.nodes.entries()){
    const part=parts.get(node.name),edit=project.edits[node.name];
    if(!part||!stage.visible_groups.includes(part.group)||edit?.hidden||(isolatedPart&&part.part_id!==isolatedPart))continue;
    visible.push(index);
    const original=part.bounds_mm;
    const originalSize=[original.size[0],original.size[2],original.size[1]];
    const midpoint=original.min.map((n,i)=>(n+original.max[i])/2/1000);
    const center=[midpoint[0],midpoint[2],-midpoint[1]];
    const size=edit?.size.map((value,i)=>value/originalSize[i])||[1,1,1];
    if(edit||ratio.some(value=>value!==1)){
      node.scale=ratio.map((value,i)=>value*size[i]);
      node.translation=center.map((value,i)=>value*(ratio[i]-node.scale[i])+(edit?.offset[i]??0)/1000);
    }
    if(edit){
      const mesh=gltf.meshes[node.mesh];
      const recolor=edit.color.toLowerCase()!==nativeColor(assembly.gltf,node);
      const rename=edit.material!==part.material;
      if(!recolor&&!rename)continue;
      const color=recolor?edit.color.slice(1).match(/../g).map(pair=>toLinear(parseInt(pair,16)/255)):null;
      for(const primitive of mesh.primitives){
        const previous=gltf.materials[primitive.material];
        const next={...previous};
        if(rename)next.name=edit.material;
        if(recolor)next.pbrMetallicRoughness={...previous.pbrMetallicRoughness,
          baseColorFactor:[...color,previous.pbrMetallicRoughness.baseColorFactor?.[3]??1]};
        primitive.material=gltf.materials.push(next)-1;
      }
    }
  }
  const extra=isolatedPart?[]:appendPillows(gltf,parts,visible,project.throwPillows,assembly.binary.byteLength-8);
  gltf.scenes[gltf.scene].nodes=visible;
  const json=new TextEncoder().encode(JSON.stringify(gltf));
  const pad=(4-json.length%4)%4;
  const extraBytes=extra.reduce((sum,array)=>sum+array.byteLength,0);
  const header=new Uint32Array([0x46546c67,2,20+json.length+pad+assembly.binary.byteLength+extraBytes,json.length+pad,0x4e4f534a]);
  // Reuse the immutable vertex payload across touch-driven stage and part changes.
  if(!binaryChunks.has(assembly))binaryChunks.set(assembly,new Blob([assembly.binary]));
  const base=binaryChunks.get(assembly);
  const buffers=extraBytes?[new Uint32Array([base.size-8+extraBytes,0x004e4942]),base.slice(8),...extra]:[base];
  return {file:new Blob([header,json,' '.repeat(pad),...buffers],{type:'model/gltf-binary'}),count:visible.length};
}

// Current Android wrappers acknowledge the write. Legacy file pickers confirm only dispatch.
export async function downloadArcProject(file,host,workspace,check){
  check();
  if(host.MarkModelFiles){
    await host.MarkModelAttachments.copyNative('MUATAZ ARC 01',file,check);
    return true;
  }
  if(host.MarkDeviceFiles){
    const data=await new Promise((resolve,reject)=>{
      const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);
    });
    check();host.MarkDeviceFiles.postMessage(JSON.stringify({action:'save',name:file.name,type:file.type,bytes:data.split(',')[1]}));
    return false;
  }
  const link=document.createElement('a');
  const url=URL.createObjectURL(file);link.href=url;link.download=file.name;
  try{workspace.append(link);link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
  return true;
}

export async function editArc01({workspace,base,model,stages,slot,support,editorHost,navigation,dimensions,make,allowed,language,saved}){
  const tr=(ar,en)=>editorText(language,ar,en);
  let project=saved?validateProject(saved,model):defaults(model);
  let dirty=false,revision=0;
  const markChanged=()=>{dirty=true;revision++;};
  const controller=new AbortController();
  stages.dirty=()=>dirty;
  // An older cached launcher passes the original host and navigation instead.
  const panel=slot?.parentElement||make('section','cad-seating-production');
  if(!slot){
    panel.dataset.arcEditor='';
    const message=make('p','cad-muted',tr('جارٍ تجهيز قطع النموذج…','Loading model parts…'));
    message.setAttribute('role','status');panel.append(message);editorHost.append(panel);
  }
  const note=make('p','cad-muted',tr('تعديل هندسة العرض. قبل القص أو الحفر يجب إعادة توليد STEP والرسومات وفحص الوصلات. ملفات P01 مرجع للنسخة الأصلية.',
    'Geometry edits are previews. Regenerate STEP and drawings and verify joints before cutting or drilling. P01 files reference the original.'));
  const status=make('p','cad-muted');
  status.setAttribute('role','status');
  let url=null,renderKey,stageFile,dressRun;
  const retired=new Set();

  controller.signal.addEventListener('abort',()=>{
    dressRun?.abort();
    if(url)URL.revokeObjectURL(url);
    for(const old of retired)URL.revokeObjectURL(old);
  },{once:true});
  workspace.addEventListener('arc-workspace-leave',()=>controller.abort(),{once:true,signal:controller.signal});
  try{
    let reports;
    const pendingReports=fetch(new URL('production/verified-reports.json?v=509',base),{signal:controller.signal})
      .then(response=>response.ok?response.json():{}).catch(()=>({}));
    const [assembly]=await Promise.all([
      fetch(new URL('preview/muataz-arc-01-project.glb',base),{signal:controller.signal}).then(r=>{
        if(!r.ok)throw Error('Model unavailable');return r.arrayBuffer();
      }).then(readAssembly),
      import(new URL('../../mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js',base))
    ]);
    if(!allowed())return;
    const viewer=document.createElement('model-viewer');
    viewer.setAttribute('camera-controls','');viewer.setAttribute('touch-action','none');
    viewer.setAttribute('loading','eager');
    viewer.setAttribute('alt','wow sofa');viewer.setAttribute('camera-orbit','26deg 68deg auto');
    viewer.className='cad-arc-stage-model';
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)viewer.interpolationDecay=0;
    const frame=make('div','cad-arc-model-field'),spacing=make('details','cad-arc-explode');
    const captions={
      ar:['تفكيك الموديل','تباعد القطع'],en:['Exploded view','Part spacing'],
      tr:['Patlatılmış görünüm','Parça aralığı'],fr:['Vue éclatée','Espacement des pièces'],
      ru:['Разнесённый вид','Расстояние между деталями']
    }[language]||['Exploded view','Part spacing'];
    const slider=make('input'),output=make('output'),label=make('label');
    const percent=new Intl.NumberFormat(language,{style:'percent'});
    slider.type='range';slider.min='0';slider.max='100';slider.step='1';
    slider.dataset.arcExplode='';slider.setAttribute('aria-label',captions[1]);
    label.append(make('span','',captions[1]),output,slider);
    const viewLabels={
      ar:['أدوات عرض المجسّم','تقريب','إبعاد','ضبط المنظور','ملء الشاشة','خروج من ملء الشاشة','تفكيك'],
      en:['Model view controls','Zoom in','Zoom out','Fit model','Full screen','Exit full screen','Explode'],
      tr:['Model görünüm araçları','Yaklaştır','Uzaklaştır','Görünüme sığdır','Tam ekran','Tam ekrandan çık','Parçala'],
      fr:['Commandes du modèle','Agrandir','Réduire','Cadrer le modèle','Plein écran','Quitter le plein écran','Éclater'],
      ru:['Управление видом','Приблизить','Отдалить','Вписать','Во весь экран','Выйти из полного экрана','Разнести']
    }[language]||['Model view controls','Zoom in','Zoom out','Fit model','Full screen','Exit full screen','Explode'];
    const rail=make('div','cad-arc-view-rail');
    rail.setAttribute('role','group');rail.setAttribute('aria-label',viewLabels[0]);
    function viewAction(id,text,glyph,run){
      const button=make('button','cad-button cad-arc-view-action');button.type='button';button.dataset.arcView=id;
      button.setAttribute('aria-label',text);button.title=text;
      const mark=make('span','',glyph);mark.setAttribute('aria-hidden','true');button.append(mark);
      button.onclick=()=>{if(allowed())run();};rail.append(button);return button;
    }
    viewAction('in',viewLabels[1],'+',()=>viewer.zoom(3));
    viewAction('out',viewLabels[2],'−',()=>viewer.zoom(-3));
    viewAction('fit',viewLabels[3],'◎',()=>{
      viewer.cameraTarget='auto auto auto';viewer.cameraOrbit='26deg 68deg auto';viewer.fieldOfView='auto';
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)viewer.jumpCameraToGoal();
    });
    const expand=viewAction('fullscreen',viewLabels[4],'⛶',toggleView);
    expand.setAttribute('aria-pressed','false');
    spacing.append(make('summary','',viewLabels[6]),label);rail.append(spacing);frame.append(viewer,rail);
    let expanded=false,pending=false,cancelPending=false,tap=null;
    function syncExpanded(next){
      expanded=next;tap=null;frame.toggleAttribute('data-arc-expanded',next);
      rail.hidden=next;expand.setAttribute('aria-pressed',String(next));
      expand.title=viewLabels[next?5:4];expand.setAttribute('aria-label',expand.title);
      if(next){viewer.tabIndex=0;viewer.focus({preventScroll:true});}
      else if(expand.isConnected)expand.focus({preventScroll:true});
    }
    function leaveView(){
      if(!expanded){if(pending)cancelPending=true;return pending;}
      if(document.fullscreenElement===frame)document.exitFullscreen().catch(()=>{});
      if(frame.hasAttribute('popover')){if(frame.matches(':popover-open'))frame.hidePopover();frame.removeAttribute('popover');}
      syncExpanded(false);return true;
    }
    async function toggleView(){
      if(pending||leaveView())return;
      pending=true;cancelPending=false;
      try{
        try{await frame.requestFullscreen();}catch{
          if(cancelPending||!frame.isConnected||!allowed())return;
          if(typeof frame.showPopover==='function'){
            frame.setAttribute('popover','manual');
            try{frame.showPopover();}catch{frame.removeAttribute('popover');}
          }
        }
        if(cancelPending||!frame.isConnected||!allowed()){
          if(document.fullscreenElement===frame)await document.exitFullscreen().catch(()=>{});
          return;
        }
        syncExpanded(true);
      }finally{pending=false;}
    }
    frame.addEventListener('fullscreenchange',()=>{
      if(expanded&&document.fullscreenElement!==frame&&!frame.hasAttribute('popover'))syncExpanded(false);
    });
    stages.leaveExpanded=leaveView;
    controller.signal.addEventListener('abort',()=>{leaveView();delete stages.leaveExpanded;},{once:true});
    frame.addEventListener('pointerdown',event=>{
      if(!expanded||!event.isPrimary||event.button!==0||!viewer.contains(event.target)){tap=null;return;}
      tap={x:event.clientX,y:event.clientY,id:event.pointerId};
    },true);
    frame.addEventListener('pointermove',event=>{
      if(tap?.id===event.pointerId&&Math.hypot(event.clientX-tap.x,event.clientY-tap.y)>8)tap=null;
    },true);
    frame.addEventListener('pointercancel',()=>{tap=null;},true);
    frame.addEventListener('pointerup',event=>{
      if(tap?.id===event.pointerId&&expanded)rail.hidden=!rail.hidden;
      tap=null;
    },true);
    frame.addEventListener('keydown',event=>{
      if(!expanded)return;
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();leaveView();return;}
      if(event.key==='Tab'){
        rail.hidden=false;
        const controls=[...frame.querySelectorAll('model-viewer,button,summary,input')].filter(n=>n.getClientRects().length);
        const end=event.shiftKey?controls[0]:controls.at(-1);
        if(document.activeElement===end){event.preventDefault();(event.shiftKey?controls.at(-1):controls[0]).focus();}
      }
    },true);
    let explosion=null,paintFrame=0;
    function setSpacing(value){
      slider.value=String(value);output.textContent=percent.format(value/100);
      slider.setAttribute('aria-valuetext',output.textContent);explosion?.set(value);
    }
    function resetSpacing(){
      cancelAnimationFrame(paintFrame);paintFrame=0;setSpacing(0);explosion=null;spacing.hidden=true;spacing.open=false;
    }
    resetSpacing();controller.signal.addEventListener('abort',resetSpacing,{once:true});
    slider.addEventListener('input',()=>{
      if(!paintFrame&&allowed()&&explosion)paintFrame=requestAnimationFrame(()=>{
        paintFrame=0;if(allowed()&&explosion)setSpacing(slider.valueAsNumber);
      });
    });
    viewer.addEventListener('load',()=>{
      if(url&&viewer.src===url&&viewer.loaded&&allowed()){
        try{explosion=createExplodedParts(viewer);}catch{explosion=null;}
        spacing.hidden=!explosion;
      }
      for(const old of retired)URL.revokeObjectURL(old);
      retired.clear();
    });
    viewer.addEventListener('error',()=>{
      resetSpacing();
      if(allowed())status.textContent=tr('تعذّر عرض المجسّم على هذا الجهاز. يمكنك فتح صورة المرحلة الأصلية أدناه.',
        'This device could not display the model. Open the original stage image below.');
    });
    const fields=make('div','cad-sheet-settings');
    function field(parent,label,type,value,min,max){
      const row=make('label','cad-field');
      const input=make(type==='select'?'select':'input');
      if(type!=='select'){input.type=type;if(value!==undefined)input.value=value;}
      if(type==='number'){input.min=min;input.max=max;input.step='any';}
      row.append(make('span','',label),input);parent.append(row);return input;
    }
    const name=field(fields,tr('اسم المشروع','Project name'),'text',project.name);name.maxLength=96;
    const axisLabels=[tr('العرض (مم)','Width (mm)'),tr('الارتفاع (مم)','Height (mm)'),tr('العمق (مم)','Depth (mm)')];
    const dims=axisLabels.map((label,i)=>field(fields,label,'number',project.dimensions[i],250,6000));
    dims.forEach((input,i)=>input.dataset.arcDimension=axes[i]);
    const partFields=make('div','cad-sheet-settings');
    const part=field(partFields,tr('القطعة في المرحلة','Part in this stage'),'select');
    part.dataset.arcPart='';
    const sizes=axisLabels.map(label=>field(partFields,label,'number',undefined,.1,6000));
    sizes.forEach((input,i)=>input.dataset.arcPartSize=axes[i]);
    const shifts=[tr('إزاحة العرض (مم)','Width offset (mm)'),tr('إزاحة الارتفاع (مم)','Height offset (mm)'),tr('إزاحة العمق (مم)','Depth offset (mm)')]
      .map(label=>field(partFields,label,'number',0,-6000,6000));
    const material=field(partFields,tr('اسم الخامة','Material name'),'text');material.maxLength=96;material.dataset.arcMaterial='';
    const color=field(partFields,tr('لون الخامة','Material color'),'color');
    const hidden=field(partFields,tr('إخفاء القطعة من التجميع','Hide part from assembly'),'checkbox');
    const isolate=make('button','cad-button',tr('عزل القطعة المحددة','Isolate selected part'));
    isolate.type='button';isolate.dataset.arcIsolate='';isolate.setAttribute('aria-pressed','false');
    const studio=make('button','cad-button cad-primary',tr('عرض المرحلة في الاستوديو وغرفتي','View stage in studio and room'));
    studio.type='button';studio.dataset.arcStudio='';
    let isolated=false;
    const actions=make('div','cad-tools');
    const save=make('button','cad-button',tr('حفظ المشروع','Save project'));save.type='button';save.dataset.arcSave='';
    const apply=make('button','cad-button',tr('تطبيق التعديلات','Apply changes'));apply.type='button';apply.dataset.arcApply='';
    const reset=make('button','cad-button',tr('استعادة القطعة الأصلية','Restore original part'));reset.type='button';
    const textiles=make('button','cad-button',({ar:'جدول التنجيد PDF',en:'Upholstery schedule PDF',tr:'Döşeme çizelgesi PDF',fr:'Fiche de garniture PDF',ru:'Ведомость обивки PDF'})[language]||'Upholstery schedule PDF');
    textiles.type='button';textiles.dataset.arcTextilePdf='';
    textiles.onclick=async()=>{
      if(!allowed())return;
      try{
        read();
        const {openArcTextilePdf}=await import('./cad-sofa-production-pdf.mjs?v=524');
        if(allowed()&&workspace.isConnected)await openArcTextilePdf({project,lang:language,host:workspace,active:allowed});
      }catch{if(allowed())status.textContent=tr('راجع القيم المدخلة.','Check the entered values.');}
    };
    actions.append(apply,save,reset,textiles);
    const manufacturing=make('details','cad-seating-stock');
    manufacturing.dataset.arcManufacturing='';
    manufacturing.append(make('summary','',tr('ملفات CNC و STEP حسب المقاس','CNC and STEP files by size')));
    const preset=field(manufacturing,tr('مقاس مفحوص (عرض × عمق × ارتفاع)','Verified size (width × depth × height)'),'select');
    preset.dataset.arcProductionWidth='';
    const initial=make('option','',tr('اختر المقاس','Choose size'));initial.value='';preset.append(initial);
    for(const size of arcSizes){
      const option=make('option','',`${size.width} × ${size.depth} × ${size.height} mm`);option.value=size.id;preset.append(option);
    }
    const manufacturingStatus=make('p','cad-muted');
    manufacturingStatus.setAttribute('role','status');
    const packageLink=make('a','cad-button',tr('تنزيل ملفات التصنيع المطابقة','Download matching manufacturing files'));
    packageLink.dataset.arcProductionDownload='';
    const saveError=({ar:'تعذّر حفظ المشروع. أعد المحاولة.',tr:'Proje kaydedilemedi. Tekrar deneyin.',fr:'Échec de l’enregistrement. Réessayez.',ru:'Не удалось сохранить проект. Попробуйте ещё раз.'})[language]||'Could not save the project. Try again.';
    const requestButton=make('button','cad-button',tr('حفظ طلب التوليد المحلي','Save local fabrication request'));
    requestButton.type='button';requestButton.dataset.arcProductionRequest='';
    requestButton.onclick=async()=>{
      if(!allowed()||requestButton.disabled)return;
      try{read();}catch{return;}
      const request=localProductionRequest(project);
      if(!request)return;
      requestButton.disabled=true;
      try{
        const file=new File([JSON.stringify(request,null,2)],'ARC-01-production-request.json',{type:'application/json'});
        await downloadArcProject(file,window,workspace,()=>{if(!allowed()||!workspace.isConnected)throw Error('Inactive project');});
      }catch{
        if(allowed()&&workspace.isConnected)status.textContent=saveError;
      }finally{requestButton.disabled=false;}
    };
    const modelLink=make('a','cad-button',tr('معاينة 3D للمقاس المطابق','View matching size in 3D'));
    modelLink.dataset.arcProductionPreview='';
    modelLink.addEventListener('click',event=>{if(!allowed()||!productionFile(project))event.preventDefault();});

    const reasons=make('ul','cad-muted');
    const report=make('dl','cad-sheet-settings');report.dataset.arcProductionReport='';
    const cncFiles=make('div','cad-tools'),cncNote=make('p','cad-muted');
    cncFiles.dataset.arcOriginalDxf='';
    const original=arcSizes.find(size=>size.original);
    const drawings=[
      ['ARM_INNER_RIB_PLY18',tr('ضلع الذراع الداخلي','Inner arm rib')],
      ['ARM_OUTER_RIB_PLY18',tr('ضلع الذراع الخارجي','Outer arm rib')],
      ['REAR_CURVED_BRIDGE_PLY18',tr('عارضة الظهر المنحنية','Curved rear bridge')]
    ];
    for(const [partId,label] of drawings){
      const link=make('a','cad-button',label+' · DXF');link.download=partId+'.dxf';
      link.addEventListener('click',event=>checkDownload(event,original.archive));
      cncFiles.append(link);
    }
    manufacturing.append(manufacturingStatus,reasons,cncNote,cncFiles,report,modelLink,packageLink,requestButton);
    const issues={
      pillows:pillowIssue(language),
      width:tr('هذا العرض غير منشور. اختر أحد الأعراض المفحوصة من القائمة.','Choose a published, verified width.'),
      depth:tr('العمق المحدد غير مفحوص لهذا العرض.','The selected depth is not verified for this width.'),
      height:tr('الارتفاع المحدد غير مفحوص لهذا العرض.','The selected height is not verified for this width.'),
      combination:tr('تركيبة الأبعاد الحالية غير منشورة. اختر مقاساً مفحوصاً من القائمة.','This combination is not published. Choose a verified size.'),
      parts:tr('توجد تعديلات على قطع المشروع. استعد القطع المعدّلة لتستعمل الحزمة المفحوصة.','Restore the edited parts to use a verified package.'),
      invalid:tr('أكمل القيم الصالحة في حقول المشروع لتحديد الحزمة المطابقة.','Enter valid project values to match the package.')
    };
    function showReport(){
      const [width,height,depth]=project.dimensions;
      const data=reports?.[projectSize(project)?.id];
      const verified=data?.geometric_check==='passed'&&data.dimensions_mm?.width===width&&
        data.dimensions_mm.height===height&&data.dimensions_mm.depth===depth;
      report.hidden=!verified;
      report.replaceChildren();
      if(!verified)return;
      const facts=[
        [tr('القطع الإنشائية المفحوصة','Structural parts checked'),data.structural_parts_checked],
        [tr('الثقوب','Bores'),data.bore_count],
        [tr('مواضع التلامس','Contact pairs'),data.contact_pairs],
        [tr('سماح مقارنة حدود STEP','STEP bounds comparison tolerance'),data.placed_STEP_tolerance_mm+' mm']
      ];
      for(const [label,value] of facts){
        const cell=make('div');cell.append(make('dt','',label),make('dd','',String(value)));report.append(cell);
      }
    }
    function updateProduction(){
      let path,blocked,request;
      try{read();blocked=productionIssues(project);path=productionFile(project);request=localProductionRequest(project);}catch{blocked=['invalid'];}
      requestButton.hidden=Boolean(path)||!request;
      packageLink.hidden=modelLink.hidden=!path;
      cncNote.hidden=cncFiles.hidden=!path;
      if(path){
        cncFiles.hidden=path!==original.archive;
        cncNote.textContent=cncFiles.hidden?tr('رسومات هذا المقاس داخل الحزمة في drawings/dxf، وجدول الحفر في drawings/drilling.csv.','Find the DXFs for this size in drawings/dxf and the bore table in drawings/drilling.csv inside the package.'):
          tr('رسومات القص الأصلية P01 · 2700 × 1020 × 780 مم','Original P01 cutting drawings · 2700 × 1020 × 780 mm');
      }
      for(const link of cncFiles.children){
        if(cncFiles.hidden)link.removeAttribute('href');
        else link.href=new URL('drawings/dxf/'+link.download,base).href;
      }
      reasons.hidden=Boolean(path);
      reasons.replaceChildren(...blocked.map(key=>make('li','',issues[key])));
      if(path){
        const url=new URL(path,base);
        packageLink.href=url.href;packageLink.download=url.pathname.split('/').at(-1);
        const view=new URL('../../mark-designer/web/model-preview.html',base);
        view.searchParams.set('lang',language);
        view.searchParams.set('example','arc01');
        const size=projectSize(project);
        view.searchParams.set('width',String(size.width));
        if(size.depth!==1020||size.height!==780){
          view.searchParams.set('depth',String(size.depth));
          view.searchParams.set('height',String(size.height));
        }
        modelLink.href=view.href;
        manufacturingStatus.textContent=tr('الحزمة تطابق المقاس الحالي. يلزم اختبار التركيب والحمولة على عينة.',
          'The package matches the current dimensions. Physical fit and load tests are still required.');
        showReport();
      }else{
        packageLink.removeAttribute('href');modelLink.removeAttribute('href');
        report.hidden=true;report.replaceChildren();
        manufacturingStatus.textContent=tr('ملفات التصنيع غير متاحة لهذه الإعدادات.','No manufacturing package matches these settings.');
      }
    }
    function checkDownload(event,expected){
      if(allowed()&&expected){
        try{read();if(productionFile(project)===expected)return true;}catch{/* Invalid fields have no matching files. */}
      }
      event.preventDefault();
      if(allowed())updateProduction();
      return false;
    }
    packageLink.addEventListener('click',event=>{
      const size=arcSizes.find(entry=>new URL(entry.archive,base).href===packageLink.getAttribute('href'));
      if(!checkDownload(event,size?.archive))return;
      if(size.original){
        event.preventDefault();
        workspace.querySelector('[data-arc-download]')?.click();
      }
    });
    preset.onchange=()=>{
      if(!preset.value)return;
      const size=arcSizes.find(size=>size.id===preset.value);
      if(!size)return;
      dims[0].value=size.width;dims[1].value=size.height;dims[2].value=size.depth;
      preset.value='';markChanged();
      attempt(()=>{read();render();});
      updateProduction();
    };

    const stage=()=>model.stages.find(stage=>stage.id===stages.current);
    const activePart=()=>model.parts.find(piece=>piece.part_id===part.value);
    let displayedPart;
    const {mountFoamPicker}=await import('./modules/cad/foam-picker.mjs?v=521');
    if(controller.signal.aborted||!allowed())return;
    const foam=foamSchedule(language,make,mountFoamPicker,markChanged);
    const pillows=pillowControls(language,make,field,project.throwPillows,next=>{
      if(!allowed())return false;
      try{read();if(next.count)project.throwPillows=next;else delete project.throwPillows;
        markChanged();render();return true;
      }catch{status.textContent=tr('راجع القيم المدخلة.','Check the entered values.');return false;}
    });
    function fillPart(){
      displayedPart=part.value;
      const source=activePart();
      foam.select(stages.current==='04_foam'&&source.group==='foam'?source.part_id:'',project.foamRecipes?.[source.part_id]);
      const value=project.edits[source.part_id]||partDefaults(assembly.gltf,source);
      sizes.forEach((input,i)=>input.value=Number(value.size[i].toFixed(6)));
      shifts.forEach((input,i)=>input.value=value.offset[i]);
      material.value=value.material;color.value=value.color;hidden.checked=value.hidden;
    }
    function fillStage(){
      const groups=stage().visible_groups;
      const previous=model.stages.find(s=>stage().depends_on?.includes(s.id));
      const added=groups.filter(group=>!previous?.visible_groups.includes(group));
      const options=model.parts.filter(piece=>groups.includes(piece.group))
        .sort((a,b)=>Number(added.includes(b.group))-Number(added.includes(a.group)));
      part.replaceChildren(...options.map(piece=>{
        const option=make('option','',piece.part_id+' · '+partText(piece.name_ar,language));option.value=piece.part_id;return option;
      }));
      fillPart();
    }
    function render(){
      const isolatedId=isolated?displayedPart:null;
      pillows.hidden=!stage().visible_groups.includes('upholstery')||Boolean(isolatedId);
      const key=JSON.stringify([stage().id,project.dimensions,project.edits,project.throwPillows,project.upholstery,isolatedId]);
      if(key===renderKey){updateProduction();return;}
      resetSpacing();renderKey=key;
      const {file,count}=renderAssembly(assembly,model,project,stage(),isolatedId);
      dressRun?.abort();stageFile=count?file:null;studio.disabled=!count;
      const [width,height,depth]=project.dimensions;
      dimensions.textContent='P01 · '+[width,depth,height].join(' × ')+' mm';
      viewer.alt='wow sofa · '+(isolatedId||workspace.querySelector('[data-arc-stage][aria-pressed=true]')?.getAttribute('aria-label')||stage().title_ar);
      viewer.hidden=count===0;
      if(url)retired.add(url);
      url=count?URL.createObjectURL(file):null;
      if(url)viewer.src=url;else viewer.removeAttribute('src');
      status.textContent=count?(isolatedId||tr('قطع المرحلة','Stage parts')+' · '+count):tr('لا توجد قطع ظاهرة','No visible parts');
      if(count&&project.upholstery?.length&&stage().visible_groups.some(g=>g==='upholstery'||g==='lining')){
        const run=new AbortController();dressRun=run;stageFile=null;studio.disabled=true;
        dressArcFile(file,project.upholstery,run.signal).then(dressed=>{
          if(run.signal.aborted||!allowed()||renderKey!==key)return;
          stageFile=dressed;studio.disabled=false;
          if(url)retired.add(url);url=URL.createObjectURL(dressed);viewer.src=url;
        }).catch(()=>{if(!run.signal.aborted&&allowed()){renderKey=null;status.textContent=tr('تعذر تحميل القماش المختار. أعد المحاولة.','Could not load the selected fabric. Try again.');}});
      }
      updateProduction();
    }
    function read(){
      const original=partDefaults(assembly.gltf,activePart());
      const modification={size:sizes.map((input,i)=>{
        const numeric=input.valueAsNumber;
        return Math.abs(numeric-original.size[i])<.000001?original.size[i]:numeric;
      }),offset:shifts.map(input=>input.valueAsNumber),
        material:material.value,color:color.value,hidden:hidden.checked};
      const edits={...project.edits};
      const identical=modification.size.every((value,i)=>Math.abs(value-original.size[i])<.000001)&&
        modification.offset.every(value=>value===0)&&material.value===original.material&&color.value===original.color&&!hidden.checked;
      if(identical)delete edits[displayedPart];else edits[displayedPart]=modification;
      project=validateProject({...project,name:name.value,dimensions:dims.map(input=>input.valueAsNumber),stage:stages.current,edits,foamRecipes:foam.read(project.foamRecipes)},model);
    }
    function attempt(action){
      if(!allowed())return;
      try{action();}catch{status.textContent=tr('راجع القيم المدخلة.','Check the entered values.');}
    }
    apply.onclick=()=>attempt(()=>{read();render();});
    studio.onclick=async()=>{
      if(!allowed())return;
      try{
        const {openCadModelStudio}=await import('./cad-model-studio.mjs?v=524');
        if(!allowed())return;
        read();render();if(!stageFile)return;
        const size=productionFile(project)&&projectSize(project);
        const exact=size&&!project.upholstery?.length&&!isolated&&['00_design','06_finished'].includes(stages.current);
        const view=new URL('../../mark-designer/web/model-preview.html',base);
        view.searchParams.set('lang',language);
        if(exact){
          for(const [key,value] of Object.entries({example:'arc01',width:size.width,depth:size.depth,height:size.height}))
            view.searchParams.set(key,value);
        }
        const partLabel=isolated?displayedPart:stages.current;
        openCadModelStudio({host:workspace,trigger:studio,url:view,file:exact?null:new File([stageFile],'ARC-01-'+partLabel+'.glb',{type:'model/gltf-binary'}),
          allowed,onFabric:changes=>{
            if(!allowed())return;
            try{
              const next=mergeFabrics(project.upholstery,changes);
              project=validateProject({...project,...next},model);markChanged();render();
            }catch{}
          },title:studio.textContent,closeLabel:tr('رجوع إلى المشروع','Back to project')});
      }catch{status.textContent=tr('راجع المقاسات والقطع الظاهرة ثم أعد فتح الاستوديو.','Check the dimensions and visible parts, then reopen the studio.');}
    };
    isolate.onclick=()=>attempt(()=>{read();isolated=!isolated;isolate.setAttribute('aria-pressed',String(isolated));render();});
    reset.onclick=()=>attempt(()=>{delete project.edits[part.value];markChanged();fillPart();render();});
    stages.save=save.onclick=async()=>{
      if(!allowed()||save.disabled)return;
      const savedRevision=revision;
      const check=()=>{if(!allowed()||!workspace.isConnected)throw Error('Inactive project');};
      try{read();render();}catch{status.textContent=tr('راجع القيم المدخلة.','Check the entered values.');return;}
      save.disabled=true;
      try{
        const file=new File([JSON.stringify(project,null,2)],'MUATAZ-ARC-01.markcad.json',{type:'application/json'});
        const complete=await downloadArcProject(file,window,workspace,check);
        check();if(complete&&revision===savedRevision){dirty=false;return true;}
        return false;
      }catch{
        if(allowed()&&workspace.isConnected)status.textContent=saveError;
      }finally{save.disabled=false;}
    };
    part.onchange=()=>{const next=part.value;part.value=displayedPart;attempt(()=>{read();part.value=next;fillPart();render();});};
    stages.beforeChange=()=>{
      try{read();return true;}catch{status.textContent=tr('راجع القيم المدخلة.','Check the entered values.');return false;}
    };
    stages.afterChange=()=>{
      revision++;project.stage=stages.current;
      isolated=false;isolate.setAttribute('aria-pressed','false');fillStage();render();
    };
    const selector=part.closest('label');
    const partTools=make('div','cad-arc-part-tools');partTools.append(selector,isolate);
    const overall=make('details','cad-arc-fields'),pieceControls=make('details','cad-arc-fields');
    overall.open=true;pieceControls.open=true;
    overall.append(make('summary','',tr('مقاسات الموديل','Model dimensions')),fields);
    pieceControls.append(make('summary','',tr('تعديل قطعة من المرحلة','Edit a stage part')),partTools,partFields,reset);
    panel.addEventListener('input',event=>{if(event.target!==part&&event.target!==preset&&!support.contains(event.target)){markChanged();updateProduction();}},{signal:controller.signal});
    fillStage();render();
    const tools=workshopTools(language);
    tools.addEventListener('input',event=>event.stopPropagation());
    const records=shopRecords(language,project.shopRecords,value=>{project.shopRecords=value;markChanged();});
    records.addEventListener('input',event=>event.stopPropagation());
    const controls=[studio,status,pillows,foam.panel,overall,pieceControls,actions,manufacturing,tools,records,note];
    if(slot){
      support.before(...controls);
      slot.replaceWith(frame);
    }else{
      const scroll=make('div','cad-arc-tool-pane');scroll.tabIndex=0;
      scroll.setAttribute('role','region');scroll.setAttribute('aria-label',navigation.firstElementChild.getAttribute('aria-label'));
      scroll.append(navigation,...controls,support);
      panel.replaceChildren(frame,scroll);
    }
    void pendingReports.then(data=>{reports=data;if(!controller.signal.aborted&&allowed())updateProduction();});
  }catch{
    controller.abort();if(!slot)panel.remove();
    delete stages.beforeChange;delete stages.afterChange;delete stages.save;delete stages.dirty;
    if(allowed())throw Error('Could not load the editing geometry.');
  }
}
