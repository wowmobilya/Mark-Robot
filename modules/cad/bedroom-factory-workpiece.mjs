// A factory preview gets its own viewer. Its CAD parts and PBR geometry pipeline
// are the same as the editor's, while its camera, worker and object URL are scoped
// to the open inspection. Never borrow an editor URL that can be revoked on edits.
const inspections=new WeakMap();

export function mountFactoryWorkpiece({document,host,core,parts,lang='en',onError}){
  if(host?.ownerDocument!==document||!host.isConnected||!Array.isArray(parts)||!parts.length)throw new Error('factoryWorkpieceUnavailable');
  inspections.get(host)?.destroy();
  const viewport=document.createElement('div');
  viewport.dataset.factoryWorkpieceViewport='';
  viewport.style.cssText='position:absolute;inset:0;overflow:hidden';
  viewport.setAttribute('aria-busy','true');
  host.append(viewport);

  let controller=null,closed=false;
  const dialog=host.closest('dialog');
  function destroy(){
    if(closed)return;
    closed=true;
    dialog?.removeEventListener('close',destroy);
    viewport.removeEventListener('wardrobe-preview-error',afterLoadError);
    controller?.destroy();controller=null;viewport.remove();
    if(inspections.get(host)===inspection)inspections.delete(host);
  }
  function afterLoadError(){
    destroy();
    onError?.(new Error('factoryWorkpieceRender'));
  }
  const inspection={ready:null,destroy};
  inspections.set(host,inspection);
  dialog?.addEventListener('close',destroy);
  viewport.addEventListener('wardrobe-preview-error',afterLoadError);
  inspection.ready=(async()=>{
    try{
      const {mountRealisticWardrobe}=await import('./bedroom-realistic.mjs?v=592');
      if(closed||!viewport.isConnected){destroy();return;}
      controller=mountRealisticWardrobe(viewport,core,lang);
      await controller.update(parts,{room:false,studio:false},{settle:0});
      if(closed||!viewport.isConnected){destroy();return;}
      viewport.removeAttribute('aria-busy');
    }catch(error){
      if(closed)return;
      destroy();throw error;
    }
  })();
  return inspection;
}
