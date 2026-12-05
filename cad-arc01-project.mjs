export const projectFormat='markcad-arc01';
const axes=['width','height','depth'];
const originalWidth=2700;
const productionWidths=[2600,2675,2800];
const listedWidths=[...productionWidths,originalWidth].sort((a,b)=>a-b);

export function productionIssues(project){
  const [width,height,depth]=project.dimensions;
  const issues=[];
  if(!listedWidths.includes(width))issues.push('width');
  if(depth!==1020)issues.push('depth');
  if(height!==780)issues.push('height');
  if(Object.keys(project.edits).length)issues.push('parts');
  return issues;
}

export function productionFile(project){
  if(productionIssues(project).length)return null;
  const width=project.dimensions[0];
  return width===originalWidth?'MUATAZ-ARC-01-complete-package.zip':`production/MUATAZ-ARC-01-W${width}.zip`;
}
const finite=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
const triplet=(v,check)=>Array.isArray(v)&&v.length===3&&v.every(check);
const text=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;

export function defaults(model){
  return {format:projectFormat,version:1,source:'P01',units:'mm',name:'MUATAZ ARC 01',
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
  return {...defaults(model),name:project.name.trim(),dimensions:[...project.dimensions],stage:project.stage,edits};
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

export function renderAssembly(assembly,model,project,stage){
  const gltf=structuredClone(assembly.gltf);
  const parts=new Map(model.parts.map(part=>[part.part_id,part]));
  const ratio=project.dimensions.map((dimension,i)=>dimension/model.nominal_dimensions_mm[axes[i]]);
  const visible=[];
  for(const [index,node] of gltf.nodes.entries()){
    const part=parts.get(node.name),edit=project.edits[node.name];
    if(!part||!stage.visible_groups.includes(part.group)||edit?.hidden)continue;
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
      const chosen=edit.color;
      const color=chosen.slice(1).match(/../g).map(pair=>toLinear(parseInt(pair,16)/255));
      for(const primitive of mesh.primitives){
        const previous=gltf.materials[primitive.material];
        primitive.material=gltf.materials.push({...previous,name:edit?.material??previous.name,
          pbrMetallicRoughness:{...previous.pbrMetallicRoughness,baseColorFactor:[...color,1]}})-1;
      }
    }
  }
  gltf.scenes[gltf.scene].nodes=visible;
  const json=new TextEncoder().encode(JSON.stringify(gltf));
  const pad=(4-json.length%4)%4;
  const header=new Uint32Array([0x46546c67,2,20+json.length+pad+assembly.binary.byteLength,json.length+pad,0x4e4f534a]);
  return {file:new Blob([header,json,' '.repeat(pad),assembly.binary],{type:'model/gltf-binary'}),count:visible.length};
}

export async function editArc01({dialog,base,model,stagePicker,figure,make,allowed,language,saved,onStage}){
  const ar=language==='ar';
  const tr=(a,e)=>ar?a:e;
  let project=saved?validateProject(saved,model):defaults(model);
  if(saved){stagePicker.value=project.stage;onStage();}
  let dirty=false;
  const confirmClose=()=>!dirty||globalThis.confirm(tr('توجد تغييرات غير محفوظة في ARC 01. إغلاق؟','ARC 01 has unsaved edits. Close it?'));
  dialog.querySelector('header button').onclick=()=>{if(confirmClose())dialog.close();};
  dialog.addEventListener('cancel',event=>{if(!confirmClose())event.preventDefault();});
  const panel=make('section','cad-seating-production');
  panel.dataset.arcEditor='';
  const title=make('h4','',tr('تحرير مشروع ARC 01','Edit ARC 01 project'));
  const note=make('p','cad-muted',tr('تعديل هندسة العرض. قبل القص أو الحفر يجب إعادة توليد STEP والرسومات وفحص الوصلات. ملفات P01 مرجع للنسخة الأصلية.',
    'Geometry edits are previews. Regenerate STEP and drawings and verify joints before cutting or drilling. P01 files reference the original.'));
  const status=make('p','cad-status',tr('جارٍ تجهيز قطع النموذج…','Loading model parts…'));
  status.setAttribute('role','status');
  panel.append(title,note,status);
  figure.hidden=true;figure.after(panel);
  const controller=new AbortController();
  let url=null,renderKey;
  const retired=new Set();
  panel.addEventListener('input',()=>{dirty=true;});
  dialog.addEventListener('close',()=>{controller.abort();if(url)URL.revokeObjectURL(url);for(const old of retired)URL.revokeObjectURL(old);},{once:true});
  try{
    let reports;
    const pendingReports=fetch(new URL('production/verified-reports.json?v=507',base),{signal:controller.signal})
      .then(response=>response.ok?response.json():{}).catch(()=>({}));
    const [assembly]=await Promise.all([
      fetch(new URL('preview/muataz-arc-01-project.glb',base),{signal:controller.signal}).then(r=>{
        if(!r.ok)throw Error('Model unavailable');return r.arrayBuffer();
      }).then(readAssembly),
      import(new URL('../../mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js',base))
    ]);
    if(!dialog.open||!allowed())return;
    const viewer=document.createElement('model-viewer');
    viewer.setAttribute('camera-controls','');viewer.setAttribute('touch-action','pan-y');
    viewer.setAttribute('loading','eager');
    viewer.setAttribute('alt','ARC 01');viewer.setAttribute('camera-orbit','26deg 68deg auto');
    viewer.style.cssText='width:100%;height:clamp(240px,48dvh,540px);min-width:0;background:var(--cad-canvas,var(--card))';
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)viewer.interpolationDecay=0;
    viewer.addEventListener('load',()=>{
      for(const old of retired)URL.revokeObjectURL(old);
      retired.clear();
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
    const axisLabels=ar?['العرض (مم)','الارتفاع (مم)','العمق (مم)']:['Width (mm)','Height (mm)','Depth (mm)'];
    const dims=axisLabels.map((label,i)=>field(fields,label,'number',project.dimensions[i],250,6000));
    dims.forEach((input,i)=>input.dataset.arcDimension=axes[i]);
    const partFields=make('div','cad-sheet-settings');
    const part=field(partFields,tr('القطعة في المرحلة','Part in this stage'),'select');
    part.dataset.arcPart='';
    const sizes=axisLabels.map(label=>field(partFields,label,'number',undefined,.1,6000));
    sizes.forEach((input,i)=>input.dataset.arcPartSize=axes[i]);
    const shifts=(ar?['إزاحة العرض (مم)','إزاحة الارتفاع (مم)','إزاحة العمق (مم)']:['Width offset (mm)','Height offset (mm)','Depth offset (mm)'])
      .map(label=>field(partFields,label,'number',0,-6000,6000));
    const material=field(partFields,tr('اسم الخامة','Material name'),'text');material.maxLength=96;material.dataset.arcMaterial='';
    const color=field(partFields,tr('لون الخامة','Material color'),'color');
    const hidden=field(partFields,tr('إخفاء القطعة من التجميع','Hide part from assembly'),'checkbox');
    const actions=make('div','cad-tools');
    const save=make('button','cad-button',tr('حفظ المشروع','Save project'));save.type='button';save.dataset.arcSave='';
    const apply=make('button','cad-button',tr('تطبيق التعديلات','Apply changes'));apply.type='button';apply.dataset.arcApply='';
    const reset=make('button','cad-button',tr('استعادة القطعة الأصلية','Restore original part'));reset.type='button';
    actions.append(apply,save,reset);
    const manufacturing=make('details','cad-seating-stock');
    manufacturing.append(make('summary','',tr('ملفات التصنيع حسب العرض','Manufacturing files by width')));
    const preset=field(manufacturing,tr('عرض مفحوص (مم)','Verified width (mm)'),'select');
    preset.dataset.arcProductionWidth='';
    const initial=make('option','',tr('اختر العرض','Choose width'));initial.value='';preset.append(initial);
    for(const width of listedWidths){
      const option=make('option','',String(width));option.value=String(width);preset.append(option);
    }
    const manufacturingStatus=make('p','cad-muted');
    manufacturingStatus.setAttribute('role','status');
    const packageLink=make('a','cad-button',tr('تنزيل ملفات التصنيع المطابقة','Download matching manufacturing files'));
    packageLink.dataset.arcProductionDownload='';
    const modelLink=make('a','cad-button',tr('معاينة 3D للمقاس المطابق','View matching size in 3D'));
    modelLink.dataset.arcProductionPreview='';
    modelLink.addEventListener('click',event=>{if(!allowed()||!productionFile(project))event.preventDefault();});

    const reasons=make('ul','cad-muted');
    const report=make('dl','cad-sheet-settings');report.dataset.arcProductionReport='';
    manufacturing.append(manufacturingStatus,reasons,report,modelLink,packageLink);
    const issues={
      width:tr('هذا العرض غير منشور. اختر أحد الأعراض المفحوصة من القائمة.','Choose a published, verified width.'),
      depth:tr('العمق المطلوب لهذه الحزم 1020 مم.','These packages require a depth of 1020 mm.'),
      height:tr('الارتفاع المطلوب لهذه الحزم 780 مم.','These packages require a height of 780 mm.'),
      parts:tr('توجد تعديلات على قطع المشروع. استعد القطع المعدّلة لتستعمل الحزمة المفحوصة.','Restore the edited parts to use a verified package.'),
      invalid:tr('أكمل القيم الصالحة في حقول المشروع لتحديد الحزمة المطابقة.','Enter valid project values to match the package.')
    };
    function showReport(){
      const [width,height,depth]=project.dimensions;
      const data=reports?.[width];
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
      let path,blocked;
      try{read();blocked=productionIssues(project);path=productionFile(project);}catch{blocked=['invalid'];}
      packageLink.hidden=modelLink.hidden=!path;
      reasons.hidden=Boolean(path);
      reasons.replaceChildren(...blocked.map(key=>make('li','',issues[key])));
      if(path){
        const url=new URL(path,base);
        packageLink.href=url.href;packageLink.download=url.pathname.split('/').at(-1);
        const view=new URL('../../mark-designer/web/model-preview.html',base);
        view.searchParams.set('example','arc01');
        view.searchParams.set('width',String(project.dimensions[0]));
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
    packageLink.addEventListener('click',event=>{
      const path=productionFile(project);
      if(!allowed()||!packageLink.hasAttribute('href')||!path){event.preventDefault();return;}
      if(path==='MUATAZ-ARC-01-complete-package.zip'){
        event.preventDefault();
        dialog.querySelector('[data-arc-download]')?.click();
      }
    });
    preset.onchange=()=>{
      if(!preset.value)return;
      dims[0].value=preset.value;preset.value='';dirty=true;
      attempt(()=>{read();render();});
      updateProduction();
    };

    const stage=()=>model.stages.find(stage=>stage.id===stagePicker.value);
    const activePart=()=>model.parts.find(piece=>piece.part_id===part.value);
    let displayedPart;
    function fillPart(){
      displayedPart=part.value;
      const source=activePart();
      const value=project.edits[source.part_id]||partDefaults(assembly.gltf,source);
      sizes.forEach((input,i)=>input.value=Number(value.size[i].toFixed(6)));
      shifts.forEach((input,i)=>input.value=value.offset[i]);
      material.value=value.material;color.value=value.color;hidden.checked=value.hidden;
    }
    function fillStage(){
      const options=model.parts.filter(piece=>stage().visible_groups.includes(piece.group));
      part.replaceChildren(...options.map(piece=>{
        const option=make('option','',piece.part_id+' · '+piece.name_ar);option.value=piece.part_id;return option;
      }));
      fillPart();
    }
    function render(){
      const key=JSON.stringify([stage().id,project.dimensions,project.edits]);
      if(key===renderKey){updateProduction();return;}
      renderKey=key;
      const {file,count}=renderAssembly(assembly,model,project,stage());
      viewer.hidden=count===0;
      if(url)retired.add(url);
      url=count?URL.createObjectURL(file):null;
      if(url)viewer.src=url;else viewer.removeAttribute('src');
      status.textContent=count?tr('قطع المرحلة','Stage parts')+' · '+count:tr('لا توجد قطع ظاهرة','No visible parts');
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
      project=validateProject({...project,name:name.value,dimensions:dims.map(input=>input.valueAsNumber),stage:stagePicker.value,edits},model);
    }
    function attempt(action){
      if(!allowed())return;
      try{action();}catch{status.textContent=tr('راجع القيم المدخلة.','Check the entered values.');}
    }
    apply.onclick=()=>attempt(()=>{read();render();});
    reset.onclick=()=>attempt(()=>{delete project.edits[part.value];dirty=true;fillPart();render();});
    save.onclick=()=>attempt(()=>{
      read();render();
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}));
      link.download='MUATAZ-ARC-01.markcad.json';dialog.append(link);link.click();link.remove();dirty=false;
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    });
    part.onchange=()=>{const next=part.value;part.value=displayedPart;attempt(()=>{read();part.value=next;fillPart();render();});};
    let previousStage=stagePicker.value;
    stagePicker.addEventListener('change',()=>{
      const next=stagePicker.value;stagePicker.value=previousStage;
      attempt(()=>{read();stagePicker.value=next;previousStage=next;project.stage=next;dirty=true;fillStage();render();});
      onStage();
    },{signal:controller.signal});
    panel.append(fields,viewer,partFields,actions,manufacturing);
    panel.addEventListener('input',event=>{if(event.target!==part&&event.target!==preset)updateProduction();});
    fillStage();render();
    void pendingReports.then(data=>{reports=data;if(dialog.open&&allowed())updateProduction();});
  }catch{
    if(dialog.open&&allowed())status.textContent=tr('تعذّر تحميل هندسة التحرير.','Could not load the editing geometry.');
  }
}
