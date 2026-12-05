const tr=globalThis.MarkPreviewI18n?.t??(value=>value);
import './showroom-download.js?v=512';
import {mountMatchingSet} from './showroom-set.mjs?v=512';
const picker=document.querySelector('#showroom'), dialog=document.querySelector('#showroom-dialog');
const stage=document.querySelector('#showroom-stage'), feedback=document.querySelector('#showroom-feedback');
let sequence=0, objectUrl='', owner, original, textureCache=new Map();
let photoZoom=1;
const catalog=document.querySelector('#showroom-catalog'),photo=document.querySelector('#showroom-photo');
photo.hidden=new URL(location.href).searchParams.get('guest')==='1';
document.querySelector('#studio-sources').hidden=photo.hidden;
function showPhoto(on){
  photoZoom=1;catalog.style.removeProperty('--catalog-zoom');
  photo.setAttribute('aria-pressed',String(on));photo.textContent=on?tr('العودة إلى المجسّم'):tr('صورة كتالوج الغرفة');
  catalog.hidden=!on;stage.hidden=on;
  if(on){
    const img=catalog.querySelector('img');img.alt=tr('كتالوج · ')+picker.selectedOptions[0].textContent;
    img.onerror=()=>{showPhoto(false);feedback.textContent=tr('تعذّر تحميل صورة الكتالوج.');};
    img.src='./showroom-renders/'+picker.value+'.webp';
  }
}
photo.onclick=()=>showPhoto(catalog.hidden);
function clearRoom(){
  showPhoto(false);
  sequence++;document.dispatchEvent(new Event('mark-showroom-clear'));stage.replaceChildren();if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl='';
}
function reset(){
  clearRoom();owner=null;original=null;picker.value='';
}
const productStage=document.querySelector('#stage'), options=document.querySelector('#scene-options');
const seatingSet=mountMatchingSet(picker,openRoom);
function syncSet(){
  const viewer=productStage.querySelector('model-viewer:not([inert])');
  seatingSet.update(viewer);
}
function closeRoom(){
  dialog.hidden=true;productStage.hidden=false;
  reset();
}
document.querySelector('#showroom-close').onclick=()=>{closeRoom();options.querySelector('summary').focus({preventScroll:true});};
document.addEventListener('mark-preview-model-changed',()=>{closeRoom();seatingSet.reset();options.hidden=false;requestAnimationFrame(syncSet);});
requestAnimationFrame(syncSet);
function runAction(modelId,roomId){
  options.open=false;
  document.getElementById(dialog.hidden?modelId:roomId)?.click();
}
for(const id of ['launch','camera-fallback'])document.getElementById(id)?.addEventListener('click',()=>{
  if(!dialog.hidden)closeRoom();
},{capture:true});
document.addEventListener('fullscreenchange',syncActionLabel);
function syncActionLabel(){
  const active=document.documentElement.hasAttribute('data-studio-fullscreen');
  document.getElementById('scene-expand').textContent=active?tr('إنهاء ملء الشاشة'):tr('ملء الشاشة');
}
options.addEventListener('toggle',syncActionLabel);
for(const [id,direction] of [['scene-zoom-in',1],['scene-zoom-out',-1]]){
  document.getElementById(id).onclick=()=>{
    if(!dialog.hidden&&!catalog.hidden){
      photoZoom=Math.max(1,Math.min(3,photoZoom+direction*.5));
      catalog.style.setProperty('--catalog-zoom',photoZoom);
    }else{
      const view=(dialog.hidden?productStage:stage).querySelector('model-viewer:not([inert])');
      if(view?.loaded)view.zoom(direction*3);
    }
  };
}
document.querySelector('#scene-fit').onclick=()=>runAction('frame','showroom-fit');
async function getTexture(name){
  if(!textureCache.has(name)){
    const pending=fetch('./showroom-materials/'+name).then(async response=>{
      if(!response.ok)throw Error('texture');
      return new Uint8Array(await response.arrayBuffer());
    }).catch(error=>{textureCache.delete(name);throw error;});
    textureCache.set(name,pending);
  }
  return textureCache.get(name);
}
async function openRoom(){
  const type=picker.value, viewer=document.querySelector('#stage > model-viewer:not([inert])');
  if(!type){closeRoom();return;}
  if(!viewer?.loaded)return;
  const cameraControls=document.querySelector('#room-controls');
  if(!cameraControls.hidden)document.getElementById('room-close').click();
  options.open=false;
  showPhoto(false);const token=++sequence;document.dispatchEvent(new Event('mark-showroom-clear'));
  if(owner!==viewer||!original){
    owner=viewer;
    // GLTFExporter retains runtime material edits and exports only this product.
    original=viewer.exportScene({binary:true,onlyVisible:true}).then(blob=>{
      if(blob.size>80*1024*1024)throw Error('size');return blob.arrayBuffer();
    });
  }
  feedback.textContent=tr('جارٍ تجهيز غرفة العرض…');
  try{
    const {loadShowroomMaps}=await import('./showroom-maps.mjs?v=512');
    const [source,texture]=await Promise.all([original,loadShowroomMaps(type,getTexture)]);
    if(token!==sequence)return;
    const {furnishRoom}=await import('./showroom-geometry.mjs?v=522');
    if(token!==sequence)return;
    const setLayout={selection:seatingSet.value};
    let bounds=viewer.getDimensions(),center=viewer.getBoundingBoxCenter();
    const file=furnishRoom(source,type,bounds,center,texture,setLayout);
    if(setLayout.frame)({bounds,center}=setLayout.frame);
    const url=URL.createObjectURL(file);
    const scene=document.createElement('model-viewer');
    scene.dataset.showroom=type;scene.alt=picker.selectedOptions[0].textContent+' · '+viewer.alt;
    for(const [key,value] of Object.entries({'camera-controls':'','touch-action':'none','shadow-intensity':'0.85','shadow-softness':'0.85','camera-orbit':'26deg 66deg auto','max-camera-orbit':'auto 85deg auto','min-camera-orbit':'auto 12deg 0.5m','environment-image':'./showroom-materials/studio_small_09_1k.hdr','loading':'eager'}))scene.setAttribute(key,value);
    const distance=Math.max(3.25,bounds.x*1.95,bounds.z*2,bounds.y*2.5);
    scene.cameraTarget=center.x+'m '+(center.y-bounds.y/2+Math.max(.68,bounds.y*.52))+'m '+center.z+'m';
    scene.cameraOrbit=(type==='gallery'?'5deg 81deg ':'22deg 73deg ')+distance+'m';
    scene.fieldOfView='43deg';scene.exposure=viewer.exposure;
    scene.addEventListener('error',()=>{if(token===sequence){closeRoom();feedback.textContent=tr('تعذّر عرض الغرفة. اختر الغرفة مرة أخرى.');}},{once:true});
    scene.addEventListener('load',()=>{if(token===sequence){feedback.textContent='';document.dispatchEvent(new CustomEvent('mark-showroom-ready',{detail:{blob:file,name:'Mark-'+type+'.glb'}}));}},{once:true});
    scene.src=url;stage.replaceChildren(scene);if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=url;
    document.querySelector('#showroom-title').textContent=picker.selectedOptions[0].textContent;
    productStage.hidden=true;dialog.hidden=false;
  }catch{
    if(token===sequence){closeRoom();feedback.textContent=tr('تعذّر تجهيز الغرفة لهذا المجسّم. أعد المحاولة.');}
  }
}
picker.onchange=openRoom;
for(const [id,step] of [['showroom-next',1],['showroom-prev',-1]]){
  document.getElementById(id).onclick=()=>{const total=picker.options.length-1;picker.selectedIndex=1+(picker.selectedIndex-1+step+total)%total;openRoom();};
}

// A shared catalogue link can open its room as soon as the selected product is ready.
const requestedRoom=new URL(location.href).searchParams.get('room');
if([...picker.options].some(option=>option.value && option.value===requestedRoom)){
  const openRequestedRoom=()=>{
    const viewer=document.querySelector('#stage > model-viewer:not([inert])');
    if(!viewer?.loaded)return;
    document.removeEventListener('mark-preview-model-changed',onChange);
    picker.value=requestedRoom;void openRoom();
  };
  const onChange=()=>requestAnimationFrame(openRequestedRoom);
  document.addEventListener('mark-preview-model-changed',onChange);
  onChange();
}
