const tr=globalThis.MarkPreviewI18n?.t??(value=>value);
import {mountFabrics} from './model-fabrics.mjs?v=524';
/* A finish change becomes a portable GLB and a new source for images, video and AR. */
export function modelColors(host, applyFile, report, canEdit) {
  const source=host.querySelector('select'), color=host.querySelector('[type=color]');
  const apply=host.querySelector('button'), download=host.querySelector('a');
  let active, job, assetUrl, applyingFabric=false;
  const updateFabrics=mountFabrics(host,{
    canStart:()=>!job&&!applyingFabric&&canEdit(),
    applyFile:(file,item)=>active===item&&canEdit()?applyFile(file):undefined,
    lock:on=>{applyingFabric=on;apply.disabled=on;source.disabled=on;}
  });
  function release(){if(assetUrl)URL.revokeObjectURL(assetUrl);assetUrl=null;download.removeAttribute('href');download.hidden=true;}
  window.addEventListener('pagehide',event=>{if(!event.persisted)release();});
  function selectColor(){
    if(!source.value)return;
    const rgba=active?.element.model?.materials[Number(source.value)]?.pbrMetallicRoughness.baseColorFactor;
    if(!rgba)return;
    // glTF base color factors are linear. The color control uses sRGB.
    color.value='#'+Array.from(rgba).slice(0,3).map(v=>{
      const srgb=v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055;
      return Math.round(Math.max(0,Math.min(1,srgb))*255).toString(16).padStart(2,'0');
    }).join('');
  }
  source.onchange=selectColor;
  apply.onclick=async()=>{
    if(job||applyingFabric||!active||!source.value||!canEdit())return;
    const item=active, material=item.element.model.materials[Number(source.value)];
    if(!material)return;
    const pbr=material.pbrMetallicRoughness, original=Array.from(pbr.baseColorFactor);
    const rgb=[1,3,5].map(i=>parseInt(color.value.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
    const task={}; job=task;apply.disabled=true;source.disabled=true;
    try{
      pbr.setBaseColorFactor([...rgb,original[3]??1]);
      const blob=await item.element.exportScene({binary:true,onlyVisible:true});
      if(item!==active||!canEdit()){pbr.setBaseColorFactor(original);return;}
      const root=item.name.replace(/\.glb$/i,'').replace(/-finish$/,'').slice(0,100);
      const file=new File([blob],root+'-finish.glb',{type:'model/gltf-binary'});
      await applyFile(file);
      if(active===item) pbr.setBaseColorFactor(original);
    }catch{
      if(active===item){pbr.setBaseColorFactor(original);report(tr('تعذّر حفظ الخامة في المجسّم. أعد المحاولة.'));}
    }finally{
      if(job===task){job=null;apply.disabled=false;source.disabled=false;}
    }
  };
  return item=>{
    active=item;updateFabrics(item);release();source.replaceChildren();
    const mats=item?.element.model?.materials||[];
    // Isolated stage GLBs retain the archive's material definitions; only
    // materials used by the visible meshes have a loaded PBR counterpart.
    for(const [i,m] of mats.entries())if(m.isLoaded&&m.isActive)source.add(new Option(m.name||tr('خامة ')+(i+1),i));
    host.hidden=!source.options.length;
    selectColor();
    if(item?.editedFinish){
      assetUrl=URL.createObjectURL(item.file);download.href=assetUrl;
      download.download=item.file.name;download.hidden=false;
    }
  };
}
