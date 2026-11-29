import {failure} from '../core.mjs';
import {mailFormat,renderEmailV1,renderEmailV2,statementLanguage} from './email-template.mjs';
import {validMailAddress} from './mail-provider.mjs';

export function createStatementDelivery({moduleRpc,statementWorker,config={},fetch:send=globalThis.fetch}){
  const {emailKey,emailFrom,emailWorkspace,waToken,waPhone,waVersion,waTemplate,waInvoiceTemplate,waLocale,waWorkspace}=config;
  const email=!!(config.emailEnabled&&emailKey&&validMailAddress(emailFrom)&&emailWorkspace);
  const waReady=!!(config.waEnabled&&waToken&&/^\d+$/.test(waPhone)&&/^v\d+\.\d+$/.test(waVersion)&&/^[a-z]{2}(?:_[A-Z]{2})?$/.test(waLocale)&&waWorkspace);
  const validTemplate=name=>typeof name==='string'&&/^[a-z0-9_]{1,512}$/.test(name);
  const whatsapp=waReady&&validTemplate(waTemplate);
  const invoiceProviders=w=>({email:email&&w===emailWorkspace&&emailFrom.toLowerCase()==='info@wowfurniture.com.tr',
    whatsapp:waReady&&w===waWorkspace&&validTemplate(waInvoiceTemplate)});
  const permit=(channel,w)=>channel==='email'?email&&w===emailWorkspace:whatsapp&&w===waWorkspace;
  const actions={};
  for(const action of ['statement.list','statement.schedule','statement.cancel']){
    actions[action]=async({body,actor})=>{
      const data={companyId:body.companyId,userId:actor.userId,sessionId:actor.sessionId,id:body.id};
      if(action==='statement.schedule'){
        if(!['email','whatsapp'].includes(body.channel)||!permit(body.channel,body.workspaceId))throw failure('PROVIDER_NOT_CONFIGURED',503);
        if(typeof body.label!=='string'||/[\r\n]/.test(body.label)||typeof body.pdf!=='string'||body.pdf.length>2796204)throw failure('INVALID_STATEMENT',422);
        Object.assign(data,{expectedWorkspace:body.workspaceId,consent:body.consent===true,channel:body.channel,destination:body.destination,pdf:body.pdf,label:body.label,zone:body.zone,scheduledAt:body.scheduledAt});
      }
      const result=await moduleRpc('wow_statement_service',action,data);
      if(action==='statement.list')result.providers={email:permit('email',result.workspaceId),whatsapp:permit('whatsapp',result.workspaceId)};
      return result;
    };
  }
  async function post(url,options){
    const result=await send(url,{...options,method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(18000)});
    if(!result.ok)throw Object.assign(Error('PROVIDER_ERROR'),{definitive:result.status>=400&&result.status<500});
    return result.json();
  }
  async function process(){
    const channels=[...(email?['email']:[]),...(whatsapp?['whatsapp']:[])];
    const job=await statementWorker('claim',{channels,mailFormat});
    if(!job?.id)return;
    const outcome=await deliver(job);
    await statementWorker('finish',{id:job.id,...outcome});
  }
  async function deliver(job,authorize){
    const invoice=job.kind==='invoice',filename=invoice?'invoice.pdf':'statement.pdf';
    let status='uncertain',receipt;
    try{
      if(!(invoice?invoiceProviders(job.workspace)[job.channel]:permit(job.channel,job.workspace)))throw Object.assign(Error(),{definitive:true});
      if(job.channel==='email'){
        if(job.mailFormat!=null&&job.mailFormat!==mailFormat)throw Object.assign(Error('INVALID_MAIL_FORMAT'),{definitive:true});
        const current=job.mailFormat===mailFormat,render=current?renderEmailV2:renderEmailV1;
        const html=render(invoice?{language:job.language,subject:job.label,text:job.message}:{language:statementLanguage(job.label),subject:job.label,statement:true});
        const from=current&&emailFrom.toLowerCase()==='info@wowfurniture.com.tr'?'Mark Robot <'+emailFrom+'>':emailFrom;
        const result=await post('https://api.resend.com/emails',{headers:{Authorization:'Bearer '+emailKey,'Content-Type':'application/json','Idempotency-Key':(invoice?'invoice/':'statement/')+job.id},body:JSON.stringify({from,to:[job.destination],subject:job.label,text:job.message||job.label,html,attachments:[{filename,content:job.pdf}]})});
        receipt=result.id;
      }else{
        const base='https://graph.facebook.com/'+waVersion+'/'+waPhone,headers={Authorization:'Bearer '+waToken};
        const data=new FormData();data.set('messaging_product','whatsapp');data.set('type','application/pdf');
        data.set('file',new Blob([Uint8Array.from(atob(job.pdf),c=>c.charCodeAt(0))],{type:'application/pdf'}),filename);
        const media=await post(base+'/media',{headers,body:data});
        if(typeof media.id!=='string'||!/^\d+$/.test(media.id))throw Error();
        if(invoice&&!await authorize())return {status:'cancelled'};
        const result=await post(base+'/messages',{headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to:job.destination,type:'template',template:{name:invoice?waInvoiceTemplate:waTemplate,language:{code:waLocale},components:[{type:'header',parameters:[{type:'document',document:{id:media.id,filename}}]}]}})});
        receipt=result.messages?.[0]?.id;
      }
      if(typeof receipt==='string'&&receipt.length)status='accepted';
    }catch(error){status=error?.definitive?'failed':'uncertain';}
    return {status,receipt};
  }
  return {actions,process,deliver,invoiceProviders,configured:{email,whatsapp}};
}
