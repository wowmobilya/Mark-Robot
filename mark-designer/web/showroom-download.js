const tr=globalThis.MarkPreviewI18n?.t??(value=>value);
import {mountShowroomCapture} from './showroom-capture.js?v=512';
// Keep the exact furnished GLB selected in the studio on the viewing device.
const footer=document.querySelector('#showroom-actions footer');
const dialog=document.querySelector('#showroom-dialog');
const format=new Intl.NumberFormat(document.documentElement.lang||'ar');
function ownerView(){
  let frame=window;
  try{
    for(;;){
      if(new URL(frame.location.href).searchParams.get('guest')==='1')return false;
      if(frame===frame.parent)return true;
      frame=frame.parent;
    }
  }catch{return false;}
}

if(dialog&&ownerView()){
  const button=document.createElement('button'),status=document.createElement('output');
  button.type='button';button.id='showroom-download';button.hidden=true;
  status.setAttribute('role','status');
  footer.append(button,status);
  let current=null,nativeLoader;
  const valid=item=>current===item&&!dialog.hidden&&dialog.isConnected&&ownerView();
  function clear(){current=null;button.hidden=true;button.disabled=false;status.textContent='';}
  document.addEventListener('mark-showroom-clear',clear);
  document.addEventListener('mark-showroom-ready',event=>{
    clear();
    const {blob,name}=event.detail||{};
    if(!(blob instanceof Blob)||!blob.size||!ownerView())return;
    const base=String(name||'Mark showroom').replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g,'_').replace(/[.]glb$/i,'').trim().slice(0,90);
    current=new File([blob],(base||'Mark showroom')+'.glb',{type:'model/gltf-binary'});
    button.textContent=tr('تنزيل الغرفة GLB · ')+format.format(blob.size)+tr(' بايت');button.hidden=false;
  });
  async function saveFile(file,check,report){
      check();
      const host=window.top;
      if(host.MarkModelFiles){
        // Native messages are accepted only from the main frame. Use that frame's
        // established saver, including its chunk acknowledgements for large models.
        if(!host.MarkModelAttachments){
          nativeLoader??=new Promise((resolve,reject)=>{
            const script=host.document.createElement('script');
            script.src=new URL('../../modules/files/model-attachments.js?v=502',import.meta.url).href;
            script.onload=resolve;script.onerror=reject;host.document.head.append(script);
          }).catch(error=>{nativeLoader=null;throw error;});
          await nativeLoader;check();
        }
        report(tr('جارٍ الحفظ…'));
        const path=await host.MarkModelAttachments.copyNative('Mark Showrooms',file,check,bytes=>{
          report(tr('جارٍ الحفظ · ')+format.format(Math.floor(bytes/file.size*100))+tr('٪'));
        });
        check();report(tr('حُفظ الملف في ')+path);
      }else if(host.MarkDeviceFiles){
        if(file.size>18*1024*1024)throw Error('Older Android file limit');
        const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
        check();host.MarkDeviceFiles.postMessage(JSON.stringify({action:'save',name:file.name,type:file.type,bytes:data.split(',')[1]}));
        report(tr('اختر مكان الحفظ في الهاتف.'));
      }else{
        const url=URL.createObjectURL(file),link=document.createElement('a');
        link.href=url;link.download=file.name;footer.append(link);link.click();link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),30000);
        report(tr('أُرسل الملف إلى تنزيلات المتصفح.'));
      }
  }
  mountShowroomCapture(dialog,ownerView,saveFile);
  button.onclick=async event=>{
    const file=current;
    if(!event.isTrusted||button.disabled||!file||!valid(file))return;
    const check=()=>{if(!valid(file))throw Error('Room changed');};
    button.disabled=true;
    try{
      await saveFile(file,check,text=>{if(valid(file))status.textContent=text;});
    }catch(error){
      if(valid(file))status.textContent=error.message==='Older Android file limit'?tr('حجم الملف يتجاوز حد هذه النسخة. افتح المعرض في المتصفح لتنزيله.'):tr('تعذّر حفظ الغرفة. أعد المحاولة.');
    }finally{if(valid(file))button.disabled=false;}
  };
}
