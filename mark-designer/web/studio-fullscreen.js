const tr=globalThis.MarkPreviewI18n?.t??(value=>value);
// Size the existing presentation in place so camera streams, selected finishes
// and touch-controlled model orbits survive both directions of the transition.
const root=document.documentElement;
const studio=document.getElementById('studio-fullscreen');
const room=document.getElementById('showroom-fullscreen');
const menu=document.getElementById('scene-expand'),options=document.getElementById('scene-options');
const panel=document.getElementById('showroom-dialog');
const stage=document.getElementById('showroom-stage');
const fit=document.getElementById('showroom-fit');
const views=new WeakMap();
let trigger=null,roomOnly=false,session=0;
function state(mode){
  if(mode)root.dataset.studioFullscreen=mode;else delete root.dataset.studioFullscreen;
  for(const button of [studio,room,menu]){
    button.setAttribute('aria-pressed',String(Boolean(mode)));
    button.textContent=mode?tr('إنهاء ملء الشاشة'):tr('ملء الشاشة');
  }
}
function finish(){
  const previous=trigger;
  session++;trigger=null;roomOnly=false;state('');
  const focus=previous===menu?options.querySelector('summary'):previous;
  if(focus?.isConnected&&focus.getClientRects().length)focus.focus({preventScroll:true});
}
async function exit(){
  const native=document.fullscreenElement===root;
  finish();
  if(native)try{await document.exitFullscreen();}catch{if(document.fullscreenElement===root)state('native');}
}
async function toggle(event){
  if(!event.isTrusted)return;
  if(event.currentTarget===menu)options.open=false;
  if(root.hasAttribute('data-studio-fullscreen')){await exit();return;}
  trigger=event.currentTarget;
  roomOnly=trigger===room||(trigger===menu&&!panel.hidden);
  const token=++session;
  state('page');
  if(!document.fullscreenEnabled||typeof root.requestFullscreen!=='function')return;
  try{
    await root.requestFullscreen();
    if(token===session&&document.fullscreenElement===root)state('native');
    else if(!trigger&&document.fullscreenElement===root)await document.exitFullscreen();
  }catch{/* Embedded browser policies and older phones can require the in-page view. */}
}
for(const control of [studio,room,menu])control.addEventListener('click',toggle);
document.addEventListener('fullscreenchange',()=>{
  if(document.fullscreenElement===root&&trigger)state('native');
  else if(root.dataset.studioFullscreen==='native')finish();
});
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||!root.hasAttribute('data-studio-fullscreen')||document.querySelector('dialog[open]'))return;
  event.preventDefault();event.stopPropagation();void exit();
},true);
window.addEventListener('pagehide',finish);
function refresh(){
  if(panel.hidden&&roomOnly)void exit();
  const viewer=stage.querySelector('model-viewer');
  fit.hidden=panel.hidden||stage.hidden||!viewer||!views.has(viewer);
}
new MutationObserver(refresh).observe(panel,{attributes:true,attributeFilter:['hidden']});
new MutationObserver(refresh).observe(stage,{attributes:true,attributeFilter:['hidden'],childList:true});
document.addEventListener('mark-showroom-ready',()=>{
  const viewer=stage.querySelector('model-viewer');
  if(viewer&&!views.has(viewer))views.set(viewer,{orbit:viewer.cameraOrbit,target:viewer.cameraTarget,fov:viewer.fieldOfView});
  refresh();
});
document.addEventListener('mark-showroom-clear',()=>{fit.hidden=true;});
fit.addEventListener('click',()=>{
  const viewer=stage.querySelector('model-viewer'),view=views.get(viewer);
  if(view&&!fit.hidden){
    viewer.cameraTarget=view.target;viewer.cameraOrbit=view.orbit;viewer.fieldOfView=view.fov;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)viewer.jumpCameraToGoal();
  }
});
