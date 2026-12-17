import {failure} from '../core.mjs';
import {mailFormat} from './email-template.mjs';

const fields=new Set(['action','workspaceId','invoiceId','invoiceRevision','companyId','companyRevision','number','total']);
const validId=value=>Number.isSafeInteger(value)||typeof value==='string'&&value.length>0&&value.length<=160;
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export function createMarkInvoice({moduleRpc,delivery,renderPdf,background,customerAutomation}){
  const rpc=(name,params)=>moduleRpc('wow_mark_invoice',name,params);
  async function process(scope={}){
    const job=await rpc('claim',{...scope,mailFormat});
    if(!job.id)return;
    let outcome={status:'cancelled'};
    if(job.channel==='sms'){
      if(customerAutomation?.providers(job.workspace).sms){
        const authorize=async()=>(await rpc('recheck',{id:job.id})).valid===true;
        outcome=await customerAutomation.sendSms(job,authorize);
      }
    }else if(delivery.invoiceProviders(job.workspace)[job.channel]){
      let pdf;
      try{pdf=await renderPdf(job.invoice);}catch{outcome={status:'prepare_failed'};}
      if(pdf){
        const authorize=async()=>(await rpc('recheck',{id:job.id})).valid===true;
        if(!await authorize())return;
        outcome=await delivery.deliver({...pdf,kind:'invoice',id:job.id,workspace:job.workspace,channel:job.channel,destination:job.destination,mailFormat:job.mailFormat},authorize);
      }
    }
    await rpc('finish',{id:job.id,...outcome});
  }
  const actions={};
  for(const name of ['send','status']){
    actions['markInvoice.'+name]=async({actor,body})=>{
      if(!body||Object.keys(body).some(key=>!fields.has(key))||!validId(body.invoiceId)||!uuid.test(body.workspaceId)||
        name==='send'&&(!validId(body.companyId)||![body.invoiceRevision,body.companyRevision].every(v=>Number.isSafeInteger(v)&&v>0)||
        typeof body.number!=='string'||!body.number.trim()||body.number.length>120||!Number.isFinite(body.total)))throw failure('INVALID_REQUEST',422);
      const providers=delivery.invoiceProviders(body.workspaceId);
      const result=await rpc(name,{...body,userId:actor.userId,sessionId:actor.sessionId,providers});
      if(name==='send'&&background&&Object.values(result.channels).includes('queued')){
        const scope={workspace:body.workspaceId,invoiceId:body.invoiceId};
        // A timed-out Edge invocation leaves the database worker a durable job.
        background(Promise.allSettled([process(scope),process(scope)]));
      }
      return result;
    };
  }
  return {actions,process};
}
