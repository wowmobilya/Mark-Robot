import {collect,readBounded,senderVerified} from './readers.mjs';
import {sendCostPush} from './push.mjs';
const labels={
 review:'اقترب موعد مراجعة اشتراك خاص. افتح الإعدادات للتحقق من حالته.',
 increase:'التقدير أعلى من آخر فاتورة مدفوعة أو من قراءة سابقة. راجع التفاصيل قبل الاستحقاق.',
 due:'موعد الفوترة خلال أسبوع أو أقل.',cap:'سقف الإنفاق متوقف.',
 quota:'بلغ أحد المؤشرات عتبة التحذير. راجع الحصة المشتركة.',
 forecast:'قد تتجاوز الحصة بحسب معدل الاستخدام. هذا توقع فقط.',
 stale:'القراءة قديمة. تحقّق من لوحة المزوّد.',
 missing:'التغطية غير مكتملة. لا يمكن استبعاد رسوم أخرى.',
 open:'هناك فاتورة مستحقة.',failed:'تعذّر دفع فاتورة.'
};
const providers={personal:'الاشتراكات الخاصة',supabase:'Supabase',cloudflare:'Cloudflare',resend:'Resend',openai:'OpenAI',github:'GitHub',gemini:'Gemini'};
export function hasRoom(quota,now){
 // No paid path. Leave headroom for ordinary application mail.
 return ['daily','monthly'].every(k=>{
  const q=quota?.[k];
  return Number.isSafeInteger(q?.used)&&q.used>=0&&Date.parse(q.resets_at)>now+30000&&
    ((k==='daily'&&q.limit===null)||(Number.isSafeInteger(q.limit)&&q.limit>0&&q.used+5<q.limit));
 });
}
export function createHandler({env,z,url,serviceKey,fetchImpl=fetch,reader=collect}){
 if(!serviceKey||!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url))throw new Error('SERVER_CONFIGURATION');
 const headers={apikey:serviceKey,'Content-Type':'application/json'};
 if(!serviceKey.startsWith('sb_secret_'))headers.Authorization='Bearer '+serviceKey;

 const messageShape=z.object({accepted:z.literal(true),to:z.email().max(254),batch:z.uuid(),warnings:z.array(z.object({
   provider:z.enum(Object.keys(providers)),kind:z.enum(Object.keys(labels))
 })).min(1).max(64)});
 async function rpc(op,ticket,data={},push=false){
  const response=await fetchImpl(url+(push?'/rest/v1/rpc/mark_cost_push':'/rest/v1/rpc/mark_cost_worker'),{method:'POST',redirect:'error',
   credentials:'omit',cache:'no-store',headers,signal:AbortSignal.timeout(push?1950:3000),body:JSON.stringify({op,ticket,data})});
  if(!response.ok)throw Error('STORE');
  const result=await readBounded(response,32768);
  if(result.state!=='current')throw Error('STORE_RESULT');
  return result.data;
 }
 async function notify(batch,warnings,to){
  // No personal, company or payment details in messages. Do not replay an
  // ambiguous write. Cron retries the same durable idempotency key and text.
  const text=['تنبيه من إدارة مارك',...warnings.map(w=>providers[w.provider]+' — '+labels[w.kind]),
   'راجع الفواتير والحصص في الإعدادات. التقدير قابل للتغير، والتنبيه لا يوقف الخصم.',
   'https://markrobot.wowfurniture.com.tr/platform/#settings'].join('\n\n');
  const response=await fetchImpl('https://api.resend.com/emails',{method:'POST',redirect:'error',
   credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(4200),
   headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.RESEND_API_KEY,'Idempotency-Key':'mark-cost/'+batch},
   body:JSON.stringify({from:'Mark Robot <info@wowfurniture.com.tr>',to:[to],subject:'إدارة مارك · راجع تكلفة الاشتراكات',text})});
  // Return a closed set of diagnostic codes. Never save raw addresses,
  // provider error messages, tokens, bodies or message IDs.
  const {data:body}=await readBounded(response,4096);
  if(!response.ok){
   const code=response.status;
   if(code===403&&/domain.*(?:verif|valid)|testing emails/i.test(body?.message||''))return 'domain';
   if(code===401||code===403)return 'access';
   if(code===429)return 'rate';
   if(code===409)return 'conflict';
   if(code>=400&&code<500&&code!==408)return 'rejected';
   return 'temporary';
  }
  return z.uuid().safeParse(body?.id).success?'sent':'uncertain';
 }
 const answer=status=>new Response(null,{status,headers:{'cache-control':'no-store'}});
 return async request=>{
  if(request.method!=='POST'||request.headers.has('origin')||new URL(request.url).search)return answer(403);
  const ticket=request.headers.get('x-watch-ticket');
  if(!z.uuid().safeParse(ticket).success)return answer(403);
  try{
   const claim=await rpc('claim',ticket);
   if(claim?.accepted!==true)return answer(403);
   const [stats,domainVerified]=await Promise.all([
    reader({env,z,fetchImpl,report:flags=>console.info('billing coverage '+flags)}),
    claim.checkDomain===true?senderVerified({env,fetchImpl}).catch(()=>false):false
   ]);
   const canMail=Boolean(env.RESEND_API_KEY&&hasRoom(stats.resend,Date.now())&&
     (claim.checkDomain!==true||domainVerified));
   const result=await rpc('observe',ticket,{...stats,canMail,domainVerified});
   if(result?.accepted!==true)return answer(409);
   // Browser opt-in is separate from mail and never blocks the mail handoff.
   const push=sendCostPush({ticket,z,rpc:(op,t,data)=>rpc(op,t,data,true),fetchImpl}).catch(()=>{});
   try{
    if(!result.batch)return answer(204);
    const event=messageShape.safeParse(result);
    if(!canMail||!event.success)return answer(503);
    let outcome='uncertain';
    try{outcome=await notify(event.data.batch,event.data.warnings,event.data.to);}catch{/* uncertain, reconcile with same provider key */}
    const sent=outcome==='sent';
    const ack=await rpc('finish',ticket,{batch:event.data.batch,state:sent?'sent':'failed',outcome,
     ...(domainVerified&&outcome==='domain'?{verified:true}:{})});
    return answer(ack?.accepted===true&&sent?204:503);
   }finally{await push;}
  }catch{return answer(503);}
 };
}
