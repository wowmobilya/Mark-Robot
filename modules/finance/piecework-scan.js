// Local product lookup only. No image is uploaded, stored, or treated as a link.
(function(root){
'use strict';
const doc=root.document;
let active;
const labels={
 ar:['مسح الباركود','صورة','رجوع','تعذّر فتح الكاميرا. اختر صورة أو ابحث بالرقم.','لم يُقرأ الباركود. جرّب صورة أخرى.','جارٍ المسح…','إعادة المحاولة'],
 en:['Scan barcode','Photo','Back','Camera unavailable. Choose a picture or search by code.','No readable barcode. Try another picture.','Scanning…','Retry'],
 tr:['Barkod tara','Fotoğraf','Geri','Kamera kullanılamıyor. Fotoğraf seçin veya kodu yazın.','Barkod okunamadı. Başka fotoğraf deneyin.','Taranıyor…','Tekrar dene'],
 fr:['Scanner le code-barres','Photo','Retour','Caméra indisponible. Choisissez une photo ou saisissez le code.','Code illisible. Essayez une autre photo.','Lecture…','Réessayer'],
 ru:['Сканировать штрихкод','Фото','Назад','Камера недоступна. Выберите фото или введите код.','Штрихкод не распознан. Выберите другое фото.','Сканирование…','Повторить']
};
function node(tag,text){
 const el=doc.createElement(tag);
 if(text)el.textContent=text;
 if(tag==='button')el.type='button';
 return el;
}
function barcode(text){
 if(typeof text!=='string')return '';
 const value=text.trim();
 // Ignore URLs and QR invitations, never send them to a product search.
 return value.length<=100&&!/[\x00-\x1f\x7f]|^[a-z][a-z0-9+.-]*:|^(?:www\.|\/\/)/i.test(value)?value:'';
}
async function bounded(job){
 let timer;
 try{return await Promise.race([job,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1000);})]);}
 finally{clearTimeout(timer);}
}
function open({host,lang,onRead}){
 if(!host?.isConnected||doc.hidden||typeof onRead!=='function')return;
 active?.();
 const t=labels[lang]||labels.en,back=doc.activeElement;
 const pane=node('section'),title=node('strong',t[0]),cancel=node('button',t[2]);
 const video=node('video'),file=node('input'),photos=node('button',t[1]),retry=node('button',t[6]);
 const message=node('div'),actions=node('div'),frame=node('div');
 frame.className='pw-scan-frame';actions.className='pw-scan-actions';pane.className='pw-scan-panel';
 pane.setAttribute('aria-label',t[0]);message.setAttribute('role','status');
 video.playsInline=true;video.muted=true;video.autoplay=true;video.setAttribute('aria-label',t[0]);
 file.type='file';file.hidden=true;file.accept='image/png,image/jpeg,image/webp';
 actions.append(photos,retry,cancel);frame.append(video);pane.append(title,frame,message,actions,file);
 const inert=[...host.children].filter(el=>!el.inert);inert.forEach(el=>el.inert=true);host.append(pane);
 let generation=0,stream,timer,deadline,reader,selecting=false;
 const changes=new MutationObserver(()=>{if(!host.isConnected||!pane.isConnected||host.open===false)close();});
 changes.observe(doc.body,{subtree:true,childList:true});
 const current=ticket=>active===close&&generation===ticket&&pane.isConnected&&host.open!==false;
 function stop(){
   generation++;clearTimeout(timer);clearTimeout(deadline);
   stream?.getTracks().forEach(track=>track.stop());stream=null;video.srcObject=null;
 }
 function close(){
   if(active!==close)return;
   active=null;stop();changes.disconnect();
   host.removeEventListener('close',close);host.removeEventListener('cancel',escape,true);
   root.removeEventListener('pagehide',close);doc.removeEventListener('visibilitychange',visibility);
   pane.remove();inert.forEach(el=>el.inert=false);
   if(back?.isConnected&&!doc.hidden)back.focus({preventScroll:true});
 }
 function visibility(){if(doc.hidden&&!selecting)close();}
 function escape(event){event.stopImmediatePropagation();event.preventDefault();close();}
 function accept(value,ticket){
   if(!current(ticket)||!value||doc.hidden)return false;
   close();onRead(value);return true;
 }
 async function local(source,ticket){
   if(!reader){
     const lib=root.ZXingBrowser||await root.WFOwnerInvite?.loadQrTools?.();
     if(!current(ticket))return '';
     reader=new lib.BrowserMultiFormatReader();
   }
   try{return barcode((source.tagName==='CANVAS'?reader.decodeFromCanvas(source):reader.decode(source)).getText());}catch{return '';}
 }
 function fail(i){
   stop();message.textContent=t[i];frame.hidden=true;retry.hidden=false;
 }
 async function camera(){
   stop();const ticket=generation;
   frame.hidden=false;retry.hidden=true;message.textContent=t[5];
   deadline=setTimeout(()=>{if(current(ticket))fail(4);},45000);
   try{
     const acquired=await root.navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
     if(!current(ticket)){acquired.getTracks().forEach(track=>track.stop());return;}
     stream=acquired;video.srcObject=stream;await video.play();
     if(!current(ticket))return;
     let detector,misses=0;
     try{if(root.BarcodeDetector)detector=new root.BarcodeDetector();}catch{}
     async function detect(){
       if(!current(ticket))return;
       let result='';
       if(detector)try{
         const list=await bounded(detector.detect(video));
         if(!current(ticket))return;
         result=barcode(list?.[0]?.rawValue);
         if(!list||++misses>=5)detector=null;
       }catch{detector=null;}
       if(!current(ticket))return;
       if(!result&&!detector&&video.readyState>=2){
         try{result=await local(video,ticket);}catch{if(current(ticket))fail(3);return;}
       }
       if(!accept(result,ticket)&&current(ticket))timer=setTimeout(detect,240);
     }
     await detect();
   }catch{if(current(ticket))fail(3);}
 }
 async function select(){
   const photo=file.files?.[0];file.value='';selecting=false;
   if(!photo||active!==close)return;
   stop();const ticket=generation;
   if(!/^image\/(png|jpeg|webp)$/.test(photo.type))return fail(4);
   message.textContent=t[5];retry.hidden=true;
   const url=URL.createObjectURL(photo);
   try{
     const image=new Image();image.src=url;await image.decode();
     if(!current(ticket))return;
     const canvas=doc.createElement('canvas'),scale=Math.min(1,1800/Math.max(image.naturalWidth,image.naturalHeight));
     canvas.width=Math.round(image.naturalWidth*scale);canvas.height=Math.round(image.naturalHeight*scale);
     const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
     const value=await local(canvas,ticket);
     if(!accept(value,ticket)&&current(ticket))fail(4);
   }catch{if(current(ticket))fail(4);}
   finally{URL.revokeObjectURL(url);}
 }
 active=close;cancel.onclick=close;retry.onclick=camera;file.onchange=select;
 file.addEventListener('cancel',()=>{selecting=false;});
 photos.onclick=()=>{stop();frame.hidden=true;message.textContent='';retry.hidden=false;selecting=true;file.click();};
 host.addEventListener('close',close);host.addEventListener('cancel',escape,true);
 root.addEventListener('pagehide',close);doc.addEventListener('visibilitychange',visibility);
 cancel.focus({preventScroll:true});camera();
 return close;
}
root.WFPieceworkScan=Object.freeze({open,close:()=>{if(!active)return false;active();return true;}});
})(window);
