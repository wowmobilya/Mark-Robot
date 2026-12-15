import {managementCatchup} from './management-catchup.mjs';

// Share the signed request parser, pagination checks and AES-GCM envelope.
// This opt-in is part of the signed message. Never retry in the other mode.
const chatKinds=new Set(['chat','call.missed','device.request','test']);
export function chatCatchup(request,remote){
  const history=request.headers.get('X-Mark-History');
  if(history!==null&&history!=='1')return new Response(null,{status:400,headers:{'Cache-Control':'no-store'}});
  return managementCatchup(request,{
    async managementCatchup(binding,after,time,proof){
      const page=await remote.chatCatchup(binding,after,time,proof,history==='1');
      if(page!==null && (!Array.isArray(page.items)||page.items.length>32||
         page.items.some(item=>!chatKinds.has(item?.event?.kind))))throw Error('Invalid Chat page');
      return page;
    }
  });
}
