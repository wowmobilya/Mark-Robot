import {managementCatchup} from './management-catchup.mjs';

// Share the signed request parser, pagination checks and AES-GCM envelope.
// The only callable RPC here is the one scoped to the Chat installation.
const chatKinds=new Set(['chat','call.missed','device.request','test']);
export function chatCatchup(request,remote){
  return managementCatchup(request,{
    async managementCatchup(binding,after,time,proof){
      const page=await remote.chatCatchup(binding,after,time,proof);
      if(page!==null && (!Array.isArray(page.items)||page.items.length>32||
         page.items.some(item=>!chatKinds.has(item?.event?.kind))))throw Error('Invalid Chat page');
      return page;
    }
  });
}
