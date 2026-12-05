import {expandPreviewHost} from './preview-embed.mjs?v=521';
const tr=globalThis.MarkPreviewI18n?.t??(value=>value);
const root=document.documentElement;
const studio=document.getElementById('studio-fullscreen');
const room=document.getElementById('showroom-fullscreen');
const menu=document.getElementById('scene-expand'),options=document.getElementById('scene-options');
const panel=document.getElementById('showroom-dialog'),stage=document.getElementById('showroom-stage');
const fit=document.getElementById('showroom-fit'),leave=document.getElementById('studio-exit-fullscreen');
const viewport=leave.closest('.studio-viewport'),views=new WeakMap();
const get=id=>document.getElementById(id);
const tray=get('view-tools'),explode=get('view-explode'),range=get('view-explode-range'),measure=get('view-measures');
const sourceRange=get('explode-range'),sourceValue=get('explode-value'),sourceGroup=get('explode-view');
let trigger=null,roomOnly=false,session=0,restoreHost=null,hideTimer=0,point=null,tapped=false,historyEntry='';
function syncTray(){
  const hasRoom=!panel.hidden,catalog=hasRoom&&!get('showroom-catalog').hidden;
  const view=(hasRoom?stage:get('stage')).querySelector('model-viewer:not([inert])');
  const camera=get('stage').hasAttribute('data-camera-room');
  const valid=Boolean(view?.loaded||catalog)&&!camera;
  tray.hidden=!valid;
  tray.setAttribute('aria-label',get('scene-options').querySelector('summary').textContent);
  for(const action of tray.querySelectorAll('[data-view-action]')){
    const original=get(action.dataset.viewAction),label=original.textContent;
    action.setAttribute('aria-label',label);action.title=label;
    if(original.id==='scene-fit'){action.hidden=hasRoom&&fit.hidden;action.textContent=label;}
  }
  explode.hidden=!valid||hasRoom||sourceGroup.hidden;
  range.setAttribute('aria-label',sourceRange.getAttribute('aria-label'));
  explode.querySelector('span').textContent=sourceGroup.querySelector('summary').textContent;
  syncAmount();
  measure.hidden=hasRoom||get('width').closest('dl').hidden||!valid;
  measure.textContent=measure.hidden?'':['width','depth','height'].map(id=>get(id).previousElementSibling.textContent+' '+get(id).textContent).join(' · ');
}
function syncAmount(){
  range.value=sourceRange.value;
  explode.querySelector('output').textContent=sourceValue.textContent;
  range.setAttribute('aria-valuetext',sourceValue.textContent);
}
tray.addEventListener('click',event=>{
  const action=event.target.closest('[data-view-action]');
  if(action){get(action.dataset.viewAction).click();armHide();}
});
range.addEventListener('input',()=>{
  if(sourceGroup.hidden||explode.hidden)return;
  sourceRange.value=range.value;sourceRange.dispatchEvent(new Event('input',{bubbles:true}));armHide();
});
new MutationObserver(()=>{if(!explode.hidden&&!tray.hidden)syncAmount();}).observe(sourceValue,{childList:true,characterData:true,subtree:true});
new MutationObserver(()=>{if(!tray.hidden)syncTray();}).observe(sourceGroup,{attributes:true,attributeFilter:['hidden']});
function conceal(){clearTimeout(hideTimer);tray.hidden=true;leave.hidden=true;}
function armHide(){clearTimeout(hideTimer);hideTimer=setTimeout(()=>{if(!tray.matches(':focus-within')&&document.activeElement!==leave)conceal();},4500);}
tray.addEventListener('pointerdown',()=>clearTimeout(hideTimer));
tray.addEventListener('pointerup',armHide);
tray.addEventListener('focusout',armHide);
document.addEventListener('mark-preview-model-changed',conceal);
document.addEventListener('mark-showroom-clear',conceal);
function state(mode){
  if(mode)root.dataset.studioFullscreen=mode;else delete root.dataset.studioFullscreen;
  for(const button of [studio,room,menu]){
    button.setAttribute('aria-pressed',String(Boolean(mode)));
    button.textContent=mode?tr('إنهاء ملء الشاشة'):tr('ملء الشاشة');
  }
  leave.textContent=tr('إنهاء ملء الشاشة');
}
function finish(consumeEntry=true){
  if(!trigger)return;
  const previous=trigger,entry=historyEntry;
  session++;trigger=null;roomOnly=false;point=null;historyEntry='';
  conceal();
  restoreHost?.();restoreHost=null;state('');
  const focus=previous===menu?options.querySelector('summary'):previous;
  if(focus?.isConnected&&focus.getClientRects().length)focus.focus({preventScroll:true});
  if(consumeEntry&&entry&&history.state?.markPreviewFullscreen===entry)history.back();
}
const nativeElement=()=>document.fullscreenElement||document.webkitFullscreenElement;
async function exit(){
  if(nativeElement()===root){
    try{await (document.exitFullscreen||document.webkitExitFullscreen).call(document);}
    catch{if(nativeElement()===root){reveal(true);return;}}
  }
  finish();
}
function fallback(token){
  if(token!==session||!trigger)return;
  try{
    const entry=String(performance.timeOrigin)+'-'+token;
    history.pushState({...history.state,markPreviewFullscreen:entry},'');historyEntry=entry;
  }catch{/* Touch and Escape still work in restricted embeds. */}
}
async function toggle(event){
  if(!event.isTrusted)return;
  if(event.currentTarget===menu)options.open=false;
  if(trigger){await exit();return;}
  trigger=event.currentTarget;
  roomOnly=trigger===room||(trigger===menu&&!panel.hidden);
  const token=++session;
  conceal();state('page');restoreHost=expandPreviewHost(exit);
  const request=root.requestFullscreen||root.webkitRequestFullscreen;
  if((document.fullscreenEnabled??document.webkitFullscreenEnabled)===false||!request){fallback(token);return;}
  try{
    await request.call(root,{navigationUI:'hide'});
    if(token===session&&nativeElement()===root)state('native');
    else if(token===session)fallback(token);
    else if(!trigger&&nativeElement()===root)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
  }catch{fallback(token);}
}
for(const control of [studio,room,menu])control.addEventListener('click',toggle);
leave.addEventListener('click',exit);
function reveal(keyboard=false){
  clearTimeout(hideTimer);
  syncTray();leave.hidden=!trigger;
  if(keyboard&&(trigger||!tray.hidden))(trigger?leave:tray.querySelector('button')).focus({preventScroll:true});
  else armHide();
}
viewport.tabIndex=0;
viewport.setAttribute('aria-label',get('stage').getAttribute('aria-label'));
viewport.addEventListener('keydown',event=>{
  if(event.target!==viewport||!['Enter',' '].includes(event.key))return;
  event.preventDefault();reveal(true);
});
const controls=target=>leave.contains(target)||tray.contains(target);
viewport.addEventListener('pointerdown',event=>{
  tapped=false;
  point=event.isPrimary&&!controls(event.target)?[event.pointerId,event.clientX,event.clientY]:null;
},true);
viewport.addEventListener('pointercancel',()=>{point=null;tapped=false;},true);
viewport.addEventListener('pointermove',event=>{
  if(point&&Math.hypot(point[1]-event.clientX,point[2]-event.clientY)>8)point=null;
},true);
viewport.addEventListener('pointerup',event=>{
  tapped=point&&event.pointerId===point[0]&&Math.hypot(point[1]-event.clientX,point[2]-event.clientY)<=8;
  point=null;
},true);
viewport.addEventListener('click',event=>{
  if(!tapped||controls(event.target)||event.target.closest('button'))return;
  tapped=false;
  if(!tray.hidden||!leave.hidden)conceal();else reveal();
},true);
function nativeChange(){
  if(nativeElement()===root&&trigger)state('native');
  else if(root.dataset.studioFullscreen==='native')finish();
}
document.addEventListener('fullscreenchange',nativeChange);
document.addEventListener('webkitfullscreenchange',nativeChange);
window.addEventListener('popstate',()=>{if(trigger&&historyEntry&&history.state?.markPreviewFullscreen!==historyEntry)finish(false);});
document.addEventListener('keydown',event=>{
  if(!trigger||document.querySelector('dialog[open]'))return;
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();void exit();}
  else if(event.key==='Tab'&&leave.hidden){event.preventDefault();reveal(true);}
},true);
window.addEventListener('pagehide',()=>finish(false));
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
