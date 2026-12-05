/* Let the same live iframe fill its existing app dialog when native fullscreen is unavailable. */
export function expandPreviewHost(onCancel){
  const cleanup=[];
  let child=window;
  for(;;){
    let frame,parent;
    try{frame=child.frameElement;parent=child.parent;}catch{break;}
    if(!frame)break;
    const host=frame.closest('dialog[open]')||(frame.matches('iframe#ar-orbit')?frame.ownerDocument.body:null);
    if(!host)break;
    cleanup.push(expandFrame(frame,host,onCancel));
    child=parent;
  }
  return ()=>{for(const clear of cleanup.reverse())clear();};
}
function expandFrame(frame,host,onCancel){
  const sheet=host.ownerDocument.createElement('style');
  sheet.textContent=`
    :is(dialog[open],body)[data-mark-preview-host] {position:fixed!important;inset:0!important;display:block!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;overflow:hidden!important;border:0!important;border-radius:0!important;transform:none!important;animation:none!important}
    [data-mark-preview-host] :has(iframe[data-mark-preview-expanded]),iframe[data-mark-preview-expanded] {display:block!important;position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important}
    [data-mark-preview-host] :not(:has(iframe[data-mark-preview-expanded])):not(iframe[data-mark-preview-expanded]) {display:none!important}
  `;
  host.ownerDocument.head.append(sheet);
  frame.setAttribute('data-mark-preview-expanded','');
  host.setAttribute('data-mark-preview-host','');
  const cancel=event=>{if(!onCancel)return;event.preventDefault();event.stopImmediatePropagation();onCancel();};
  host.addEventListener('cancel',cancel,true);
  const detached=new MutationObserver(()=>{if(!frame.isConnected||!host.contains(frame))clear();});
  detached.observe(host.ownerDocument.body,{subtree:true,childList:true});
  function clear(){
    detached.disconnect();host.removeEventListener('cancel',cancel,true);
    frame.removeAttribute('data-mark-preview-expanded');host.removeAttribute('data-mark-preview-host');sheet.remove();
  }
  return clear;
}
