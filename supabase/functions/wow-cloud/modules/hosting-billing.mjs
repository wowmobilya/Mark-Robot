import {failure} from '../core.mjs';

const fields={get:[],save:['expectedRevision','dueDate','amount','currency','remindDays'],clear:['expectedRevision']};
export function createHostingBillingActions({hostingBillingRpc}){
  return Object.fromEntries(Object.entries(fields).map(([action,allowed])=>['platform.hostingBilling.'+action,({body,actor})=>{
    const invalid=()=>{throw failure('INVALID_REQUEST',422);};
    if(Object.keys(body).some(key=>key!=='action'&&!allowed.includes(key)))invalid();
    if(action!=='get'&&(!Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0))invalid();
    if(action==='save'){
      if(typeof body.dueDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(body.dueDate)||body.dueDate.startsWith('0000')||
        !Number.isFinite(Date.parse(body.dueDate))||new Date(body.dueDate).toISOString().slice(0,10)!==body.dueDate||
        !Number.isInteger(body.remindDays)||body.remindDays<0||body.remindDays>365)invalid();
      if(body.amount!=null||body.currency!=null){
        if(typeof body.amount!=='string'||!/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/.test(body.amount)||
          typeof body.currency!=='string'||!/^[A-Z]{3}$/.test(body.currency))invalid();
      }
    }
    return hostingBillingRpc(actor,action,Object.fromEntries(allowed.filter(key=>Object.hasOwn(body,key)).map(key=>[key,body[key]])));
  }]));
}
