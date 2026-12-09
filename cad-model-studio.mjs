// Open an in-memory CAD model in the same studio used for catalogue models.
export function openCadModelStudio({host=document.body,trigger,url,file,allowed,title,closeLabel,extraControl,onFabric}){
  if(!trigger?.isConnected||!allowed()||host.querySelector('dialog[data-cad-model-studio][open]'))return null;
  const canonical=new URL('./mark-designer/web/model-preview.html',import.meta.url);
  const target=new URL(url||canonical,document.baseURI);
  const localWorkshop=['127.0.0.1','localhost'].includes(location.hostname)&&target.pathname==='/model-preview.html';
  if(location.origin==='null'||target.origin!==location.origin||(!localWorkshop&&target.pathname!==canonical.pathname))throw Error('Invalid model studio');
  if(file){
    if(!(file instanceof File)||file.size<20||file.size>64*1024*1024||!/[.]glb$/i.test(file.name))throw Error('Invalid CAD geometry');
    const input=new URLSearchParams(target.search);
    target.search='?source=cad';target.hash='';
    if(['ar','en','tr','fr','ru'].includes(input.get('lang')))target.searchParams.set('lang',input.get('lang'));
    if(input.get('mode')==='room')target.searchParams.set('mode','room');
    if(input.get('mode')==='room'&&input.get('placement')==='floor')target.searchParams.set('placement','floor');
    if(input.get('guest')==='1'){
      target.searchParams.set('mode','room');target.searchParams.set('guest','1');
      const show=(input.get('show')||'').split(',').filter(key=>['ar','dimensions','export'].includes(key));
      target.searchParams.set('show',show.join(','));
    }
  }else if(target.searchParams.get('example')!=='arc01')throw Error('Missing CAD geometry');
  const dialog=document.createElement('dialog');
  dialog.className='cad-room-viewer';dialog.dataset.cadModelStudio='';
  dialog.setAttribute('aria-label',title);
  const bar=document.createElement('div');bar.className='cad-room-toolbar';
  const close=document.createElement('button');close.className='cad-button';close.dataset.cadAction='closeToolPanel';
  close.type='button';close.textContent=closeLabel;close.onclick=()=>dialog.close();
  bar.append(close);
  const frame=document.createElement('iframe');
  frame.title=title;frame.referrerPolicy='no-referrer';frame.allow='camera; fullscreen; xr-spatial-tracking';frame.allowFullscreen=true;
  frame.style.cssText='width:100%;height:100%;min-height:0;display:block;border:0';
  const control=extraControl?.({dialog,frame});if(control)bar.append(control);
  const permitted=()=>dialog.open&&dialog.isConnected&&trigger.isConnected&&allowed();
  const life=new AbortController();
  if(file||onFabric)window.addEventListener('message',event=>{
    if(!permitted()||event.origin!==target.origin||event.source!==frame.contentWindow)return;
    try{if(frame.contentWindow.location.href!==target.href)return;}catch{return;}
    if(file&&event.data?.type==='mark-model-preview-ready')
      event.source.postMessage({type:'mark-model-preview-file',file},target.origin);
    if(onFabric&&event.data?.type==='mark-model-fabric-applied')onFabric(event.data.upholstery);
  },{signal:life.signal});
  frame.src=target.href;dialog.append(bar,frame);host.append(dialog);
  const watch=setInterval(()=>{if(!permitted())release();},350);
  function release(){
    if(life.signal.aborted)return;
    life.abort();clearInterval(watch);
    if(dialog.open)dialog.close();
    frame.remove();dialog.remove();
    if(trigger.isConnected&&allowed())trigger.focus({preventScroll:true});
  }
  dialog.addEventListener('close',release,{once:true});
  try{dialog.showModal();dialog.style.display='grid';}catch(error){release();throw error;}
  return dialog;
}
