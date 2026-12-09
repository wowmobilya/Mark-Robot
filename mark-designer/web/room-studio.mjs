import {makeRoomMeshGlb} from './room-mesh-glb.mjs';

// Keep historical room links and their sharing controls attached to the current studio.
export function mountRoomStudio({frame,mesh,geometry,query,wardrobeFile,spreadFile}){
  const get=id=>document.getElementById(id);
  const options=new URLSearchParams(query);
  const guest=options.get('guest')==='1';
  const permissions=new Set((options.get('show')||'').split(','));
  const allows=key=>!guest||permissions.has(key);
  const url=new URL('./model-preview.html',location.href);
  url.searchParams.set('source','cad');
  url.searchParams.set('mode','room');
  if(wardrobeFile)url.searchParams.set('placement','floor');
  if(guest){
    url.searchParams.set('guest','1');
    url.searchParams.set('show',['ar','dimensions','export'].filter(allows).join(','));
    if(!allows('ar'))frame.allow="camera 'none'; xr-spatial-tracking 'none'; fullscreen";
  }
  const names=mesh.parts.map(p=>p.id);
  const amount=get('room-explode'),output=get('room-explode-value'),reassemble=get('room-reassemble');
  const view=get('room-view-angle'),angles={orbit:'28deg 68deg auto',top:'0deg 0deg auto',bottom:'0deg 180deg auto',front:'0deg 90deg auto',side:'90deg 90deg auto'};
  const percentFormat=new Intl.NumberFormat('ar',{style:'percent'});
  let ready=false,timer;
  function bound(){
    try{return frame.isConnected&&frame.contentWindow.location.href===url.href;}catch{return false;}
  }
  function current(){return bound()?frame.contentDocument.querySelector('model-viewer'):null;}
  function applyView(){
    const model=current();
    if(model)model.cameraOrbit=angles[view.value]||angles.orbit;
  }
  view.value=Object.hasOwn(angles,options.get('view'))?options.get('view'):'orbit';
  view.onchange=applyView;
  get('room-reset').onclick=()=>{view.value='orbit';applyView();view.dispatchEvent(new Event('change',{bubbles:true}));};
  get('room-zoom-in').onclick=()=>current()?.zoom(4);
  get('room-zoom-out').onclick=()=>current()?.zoom(-4);
  function sendModel(){
    if(!ready||!bound())return;
    const spread=allows('explode')?Number(amount.value)*.0055:0;
    const parts=!wardrobeFile&&spread?geometry.map((part,i)=>{
      const [x,y,z]=mesh.parts[i].offset;
      const vertices=part.vertices.slice();
      for(let j=0;j<vertices.length;j+=6){
        vertices[j]+=x*spread/1000;vertices[j+1]+=z*spread/1000;vertices[j+2]-=y*spread/1000;
      }
      return {...part,vertices};
    }):geometry;
    const file=wardrobeFile?(spread?spreadFile(mesh.parts,spread):wardrobeFile):new File([makeRoomMeshGlb(parts,names)],'Mark-Room.glb',{type:'model/gltf-binary'});
    frame.contentWindow.postMessage({type:'mark-model-preview-file',file},url.origin);
  }
  function updateSpread(){
    const ratio=Number(amount.value)/100;
    output.textContent=percentFormat.format(ratio);
    amount.setAttribute('aria-valuetext',output.textContent);reassemble.disabled=!ratio;
    clearTimeout(timer);if(ready)timer=setTimeout(sendModel,90);
  }
  amount.value=allows('explode')?String(Math.min(100,Math.max(0,Number(options.get('explodePct')??(options.get('explode')==='1'?100:0))||0))):'0';
  amount.oninput=updateSpread;
  reassemble.onclick=()=>{amount.value='0';amount.dispatchEvent(new Event('input',{bubbles:true}));amount.focus();};
  updateSpread();
  const save=get('room-export');
  save.onclick=async()=>{
    const model=current();if(!model?.loaded||!allows('export'))return;
    const status=get('room-export-status');status.hidden=false;save.disabled=true;
    try{
      const image=await createImageBitmap(await model.toBlob({mimeType:'image/png'}));
      const canvas=document.createElement('canvas');canvas.width=1920;canvas.height=1080;
      const ctx=canvas.getContext('2d');ctx.fillStyle='#f3f1ec';ctx.fillRect(0,0,1920,1080);
      const k=Math.min(1920/image.width,1080/image.height);
      ctx.drawImage(image,(1920-image.width*k)/2,(1080-image.height*k)/2,image.width*k,image.height*k);image.close();
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!blob)throw Error('Image unavailable');
      const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='mark-cad-preview.png';link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),5000);status.textContent='صورة المشهد جاهزة بعد التنزيل.';
    }catch{status.textContent='تعذّر حفظ صورة المشهد.';}finally{save.disabled=false;}
  };
  window.addEventListener('message',event=>{
    if(event.origin!==url.origin||event.source!==frame.contentWindow||!bound()||event.data?.type!=='mark-model-preview-ready')return;
    ready=true;
    frame.contentDocument.addEventListener('load',event=>{if(event.target.localName==='model-viewer')applyView();},true);
    sendModel();
  });
  frame.src=url.href;
}
