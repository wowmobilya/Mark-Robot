import {expandPreviewHost} from './preview-embed.mjs?v=521';
const words={
  ar:['عرض الفيديو','عرض الصورة','حفظ الملف','مشاركة الملف','ملء الشاشة','إنهاء ملء الشاشة','تكبير','احتواء','إغلاق','فيديو التصميم','صورة التصميم','أُرسل الملف إلى التنزيلات.','تعذّرت المشاركة. يمكنك حفظ الملف.'],
  en:['View video','View photo','Save file','Share file','Full screen','Exit full screen','Zoom in','Fit','Close','Design video','Design image','File sent to downloads.','Sharing failed. You can save the file.'],
  tr:['Videoyu aç','Fotoğrafı aç','Dosyayı kaydet','Dosyayı paylaş','Tam ekran','Tam ekrandan çık','Yakınlaştır','Sığdır','Kapat','Tasarım videosu','Tasarım görseli','Dosya indirmelere gönderildi.','Paylaşım başarısız. Dosyayı kaydedebilirsiniz.'],
  fr:['Voir la vidéo','Voir la photo','Enregistrer','Partager le fichier','Plein écran','Quitter le plein écran','Agrandir','Ajuster','Fermer','Vidéo du modèle','Image du modèle','Fichier envoyé aux téléchargements.','Le partage a échoué. Vous pouvez enregistrer le fichier.'],
  ru:['Открыть видео','Открыть фото','Сохранить файл','Поделиться файлом','На весь экран','Выйти из полноэкранного режима','Увеличить','Вместить','Закрыть','Видео модели','Изображение модели','Файл передан в загрузки.','Не удалось поделиться. Вы можете сохранить файл.']
};
const text=words[document.documentElement.lang]||words.ar;
const $=id=>document.getElementById(id),dialog=$('zoom'),mediaArea=$('media'),pan=dialog.querySelector('.image-pan'),img=pan.querySelector('img');
const title=$('zoom-title'),zoom=$('zoom-size');
const film=document.createElement('video');film.playsInline=true;film.controls=true;film.preload='metadata';film.hidden=true;pan.append(film);
const button=(id,label,host)=>{
  const b=document.createElement('button');b.type='button';b.id=id;b.textContent=label;host.append(b);return b;
};
const toolbar=document.createElement('div');toolbar.className='media-file-actions';dialog.append(toolbar);
const screen=button('media-fullscreen',text[4],toolbar),save=button('media-save',text[2],toolbar),share=button('media-share',text[3],toolbar);
save.hidden=true;share.hidden=true;
const surface=document.createElement('div');
pan.before(surface);surface.append(pan);
const leave=button('media-exit-fullscreen',text[5],surface);leave.hidden=true;
const note=document.createElement('output');note.setAttribute('role','status');toolbar.append(note);
const movieOpen=button('media-open-video',text[0],mediaArea);movieOpen.hidden=true;
const css=document.createElement('style');css.textContent=`
#zoom .media-file-actions{display:flex;flex-wrap:wrap;gap:.4rem;margin-block-start:.5rem}
#zoom .media-file-actions output{flex-basis:100%;font-size:.9em}
#zoom .media-file-actions output:empty{display:none}
#zoom .image-pan video{display:block;max-width:none;width:min(76vw,60rem);height:auto;margin-inline:auto}
#zoom .image-pan[data-large] video{width:max(130vw,85rem)}
#zoom.media-full-window{position:fixed;box-sizing:border-box;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;border-radius:0;overflow:hidden;padding:0;background:#111}
#zoom.media-full-window>:is(header,.media-file-actions){display:none}
#zoom.media-full-window .media-presentation,#zoom .media-presentation:fullscreen{position:absolute;inset:0;overflow:hidden;background:#111}
#zoom.media-full-window .image-pan{width:100%;height:100%;max-inline-size:none;max-block-size:none}
#zoom.media-full-window .image-pan:not([data-large]) :is(img,video){width:100%;height:100%;object-fit:contain}
#media-exit-fullscreen{position:absolute;inset-block-start:max(.75rem,env(safe-area-inset-top));inset-inline-end:max(.75rem,env(safe-area-inset-right));z-index:2}
#media-exit-fullscreen[hidden]{display:none!important}
#zoom .image-pan [hidden],#media [hidden]{display:none!important}
`;document.head.append(css);
surface.className='media-presentation';
let releaseHost=null,press=null,backEntry='';
const fullscreenElement=()=>document.fullscreenElement||document.webkitFullscreenElement;
let selected=null,prepared=null,loading=null,originTrigger=null,revision=0,overlay=false;
function permits(video){
  let frame=window;
  try{for(;;){
    const q=new URL(frame.location.href).searchParams;
    if(q.get('guest')==='1'&&(video||!(q.get('show')||'').split(',').includes('export')))return false;
    if(frame===frame.parent)return true;
    if(frame.parent.location.origin!==location.origin)return false;
    frame=frame.parent;
  }}catch{return false;}
}
function source(el){
  if(!el||!el.getAttribute('src'))return '';
  try{const u=new URL(el.getAttribute('src'),location.href);
    return u.origin===location.origin&&['http:','https:','blob:'].includes(u.protocol)?u.href:'';
  }catch{return '';}
}
function valid(){return dialog.open&&selected&&selected.element.isConnected&&permits(selected.video)&&source(selected.element)===selected.url;}
function closeFile(){
  revision++;loading?.abort();loading=null;prepared=null;
  if(selected?.video){film.pause();film.removeAttribute('src');film.load();}
  selected=null;film.hidden=true;img.hidden=false;save.hidden=true;share.hidden=true;title.textContent=text[10];note.textContent='';
  resetFullscreen();
}
function resetFullscreen(consumeEntry=true){
  const entry=backEntry;backEntry='';delete dialog.dataset.mediaNative;
  if(consumeEntry&&entry&&history.state?.markMediaScreen===entry)history.back();
  overlay=false;press=null;leave.hidden=true;film.controls=true;
  dialog.classList.remove('media-full-window');
  screen.setAttribute('aria-pressed','false');screen.textContent=text[4];
  releaseHost?.();releaseHost=null;
}
async function exitPresentation(){
  if(fullscreenElement()===surface){try{await (document.exitFullscreen||document.webkitExitFullscreen).call(document);}catch{if(fullscreenElement()===surface)return;}}
  resetFullscreen();if(dialog.open)screen.focus({preventScroll:true});
}
leave.onclick=exitPresentation;
function onScreenChange(){
  if(fullscreenElement()!==surface&&dialog.dataset.mediaNative){
    delete dialog.dataset.mediaNative;resetFullscreen();if(dialog.open)screen.focus({preventScroll:true});
  }
}
document.addEventListener('fullscreenchange',onScreenChange);
document.addEventListener('webkitfullscreenchange',onScreenChange);
window.addEventListener('popstate',()=>{
  if(backEntry&&history.state?.markMediaScreen!==backEntry){resetFullscreen(false);if(dialog.open)screen.focus({preventScroll:true});}
});
screen.onclick=async()=>{
  if(!valid()||overlay)return;
  releaseHost=expandPreviewHost(exitPresentation);overlay=true;dialog.classList.add('media-full-window');
  leave.hidden=true;film.controls=false;pan.focus({preventScroll:true});
  screen.setAttribute('aria-pressed','true');screen.textContent=text[5];
  try{
    await (surface.requestFullscreen||surface.webkitRequestFullscreen).call(surface);
    if(fullscreenElement()===surface){dialog.dataset.mediaNative='1';return;}
  }catch{}
  if(overlay&&dialog.open)try{
    const entry=String(performance.now());
    history.pushState({...history.state,markMediaScreen:entry},'');backEntry=entry;
  }catch{}
};
pan.addEventListener('pointerdown',event=>{press=overlay&&event.isPrimary?[event.clientX,event.clientY]:null;});
pan.addEventListener('pointercancel',()=>{press=null;});
pan.addEventListener('pointerup',event=>{
  if(overlay&&press&&Math.hypot(event.clientX-press[0],event.clientY-press[1])<8){
    leave.hidden=!leave.hidden;film.controls=!leave.hidden;
  }
  press=null;
});
dialog.addEventListener('keydown',event=>{
  if(!overlay)return;
  if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();void exitPresentation();}
  else if(event.key==='Tab'&&leave.hidden){event.preventDefault();leave.hidden=false;film.controls=true;leave.focus();}
},true);
dialog.addEventListener('cancel',event=>{if(overlay){event.preventDefault();void exitPresentation();}});
function suggested(type){
  const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'}[type?.split(';')[0]];
  const fallback=selected?.url.match(/\.(jpe?g|png|webp|mp4|webm)(?:$|[?#])/i)?.[1]||(selected?.video?'webm':'png');
  return 'Mark-design.'+(ext||fallback);
}
function download(){
  if(!valid())return;
  const a=document.createElement('a');a.href=selected.url;a.download=prepared?.name||suggested();dialog.append(a);a.click();a.remove();note.textContent=text[11];
}
save.onclick=download;
share.onclick=async()=>{
  if(!valid())return;
  if(!prepared||!navigator.canShare?.({files:[prepared]})){download();return;}
  try{await navigator.share({files:[prepared],title:selected.video?text[9]:text[10]});}
  catch(e){if(e.name!=='AbortError'&&valid())note.textContent=text[12];}
};
async function prepare(){
  const turn=++revision;loading?.abort();loading=null;prepared=null;note.textContent='';
  save.hidden=share.hidden=!valid();share.disabled=false;
  if(!valid()||!navigator.share||!navigator.canShare)return;
  const controller=new AbortController();loading=controller;share.disabled=true;
  try{
    const response=await fetch(selected.url,{signal:controller.signal,redirect:'error'});
    if(!response.ok||Number(response.headers.get('content-length'))>64*1024*1024)return;
    const blob=await response.blob();
    if(turn!==revision||!valid()||!blob.size||blob.size>64*1024*1024)return;
    const file=new File([blob],suggested(blob.type),{type:blob.type});
    if(navigator.canShare({files:[file]}))prepared=file;
  }catch{}finally{if(turn===revision)share.disabled=false;}
}
function select(element){
  const video=element?.tagName==='VIDEO',url=source(element);
  if(!url||!permits(video))return;
  selected={element,video,url};
  title.textContent=text[video?9:10];img.hidden=video;film.hidden=!video;
  if(video){element.pause();film.src=url;film.currentTime=Number.isFinite(element.currentTime)?element.currentTime:0;}
  else img.src=url;
  void prepare();
}
function open(element,trigger){
  if(!source(element)||!permits(element.tagName==='VIDEO'))return;
  originTrigger=trigger;
  if(!dialog.open)dialog.showModal();
  pan.removeAttribute('data-large');zoom.textContent=text[6];zoom.setAttribute('aria-pressed','false');
  select(element);
}
movieOpen.onclick=()=>open($('movie'),movieOpen);
function sync(){
  const hide=$('movie').hidden||!source($('movie'))||!permits(true);
  if(movieOpen.hidden!==hide)movieOpen.hidden=hide;
  if(!dialog.open)return;
  if(selected&&!valid()){dialog.close();return;}
  // The studio also invokes its original image dialog after taking a snapshot.
  if(!selected&&source($('still')))select($('still'));
}
new MutationObserver(sync).observe(mediaArea,{attributes:true,subtree:true,attributeFilter:['src','hidden']});
new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']});
dialog.addEventListener('close',()=>{
  if(fullscreenElement()===surface)void exitPresentation();
  closeFile();if(originTrigger?.isConnected)originTrigger.focus({preventScroll:true});originTrigger=null;
});
document.addEventListener('mark-preview-model-changed',()=>{if(dialog.open)dialog.close();});
document.addEventListener('mark-showroom-clear',()=>{if(dialog.open&&selected?.element.closest('#showroom-capture-preview'))dialog.close();});
const showroomHost=$('showroom-actions');
if(showroomHost){
  const openRoom=button('media-open-room',text[1],showroomHost);openRoom.hidden=true;
  const roomMedia=()=>showroomHost.querySelector('#showroom-capture-preview:not([hidden]) :is(img,video)');
  const syncRoom=()=>{
    const el=roomMedia(),hide=!el||!permits(el.tagName==='VIDEO');
    if(openRoom.hidden!==hide)openRoom.hidden=hide;
    const label=text[el?.tagName==='VIDEO'?0:1];if(openRoom.textContent!==label)openRoom.textContent=label;
  };
  new MutationObserver(syncRoom).observe(showroomHost,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','src']});
  openRoom.onclick=()=>open(roomMedia(),openRoom);
}
sync();
