import {readTurn} from '../_shared/turn-usage.mjs';
import {realtimeSpend} from './billable.mjs';
// Each reader uses a fixed provider origin. Errors and raw responses stay local.
// TURN covers the configured Cloudflare account, never a particular P2P room.
const cloud='https://api.cloudflare.com/client/v4';
const unavailable={state:'unavailable'};
const transient=new Set([408,429,500,502,503,504]);

export async function readBounded(response,max){
  if(!response.body||Number(response.headers.get('content-length'))>max){
    response.body?.cancel().catch(()=>{});return unavailable;
  }
  const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  let size=0,text='';
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>max)return unavailable;
      text+=decoder.decode(value,{stream:true});
    }
    return {state:'current',data:JSON.parse(text+decoder.decode())};
  }catch{return unavailable;}
  finally{reader.cancel().catch(()=>{});}
}

// Two attempts at most for these idempotent reads, including GraphQL queries.
// Skip the retry when a server-side backoff would exceed our shared deadline.
async function read(fetchImpl,deadline,url,key,max,body,attempts=2){
  if(typeof key!=='string'||!/^[\x21-\x7e]{1,4096}$/.test(key))return unavailable;
  const headers={Authorization:'Bearer '+key,Accept:'application/json'};
  if(body)headers['Content-Type']='application/json';
  for(let i=0;i<attempts;i++){
    const remaining=Math.floor(deadline-performance.now());
    if(remaining<100)return unavailable;
    let wait=0;
    try{
      const response=await fetchImpl(url,{method:body?'POST':'GET',headers,body,redirect:'error',
        credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(Math.min(3500,remaining))});
      if(response.status===200)return await readBounded(response,max);
      response.body?.cancel().catch(()=>{});
      if([401,403].includes(response.status))return {state:'denied'};
      if(!transient.has(response.status))return unavailable;
      const retry=response.headers.get('retry-after');
      if(retry!==null){
        wait=/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now();
        if(!Number.isFinite(wait))return unavailable;
      }
    }catch{/* network failure */}
    const delay=Math.max(0,wait)+100+Math.random()*100;
    if(i+1>=attempts||performance.now()+delay+100>=deadline)return unavailable;
    await new Promise(resolve=>setTimeout(resolve,delay));
  }
  return unavailable;
}

function history(z,reply,now){
  const empty={cfBilling:reply.state==='denied'?'denied':'unavailable',invoices:[]};
  const count=z.int().nonnegative();
  const page=z.object({
    success:z.literal(true),errors:z.array(z.unknown()).max(0).optional(),
    result:z.array(z.unknown()).max(50),
    result_info:z.object({page:z.literal(1).optional(),count:count.optional(),total_count:count.optional()}).optional()
  }).safeParse(reply.data);
  if(!page.success)return empty;
  const {result,result_info:info}=page.data;
  let partial=(info?.count!==undefined&&info.count!==result.length)||
    (info?.total_count===undefined?result.length===50:info.total_count!==result.length);
  const charge=z.object({
    type:z.literal('charge'),invoice_id:z.string().regex(/^[A-Za-z0-9._:-]{1,96}$/),
    amount:z.number().min(0).max(999999999.99).multipleOf(0.01),
    currency:z.string().toUpperCase().pipe(z.literal('USD')),
    status:z.string().max(32).toLowerCase(),occurred_at:z.iso.datetime({offset:true}),
    amount_to_pay:z.number().nonnegative().nullish()
  });
  const unique=new Map();
  for(const item of result){
    if(typeof item?.type==='string'&&item.type!=='charge'){partial=true;continue;}
    const parsed=charge.safeParse(item);
    if(!parsed.success){partial=true;continue;}
    const {invoice_id:ref,amount,currency,occurred_at,amount_to_pay,status}=parsed.data;
    const event=Date.parse(occurred_at);
    if(!Number.isFinite(event)||event>now.getTime()+300000){partial=true;continue;}
    // Never infer payment from a zero balance or payment failure from an unknown status.
    const state=['paid','issued','open','void','failed'].includes(status)?status:
      status==='unpaid'?'open':null;
    if(!state||(state==='paid'&&amount_to_pay>0)){partial=true;continue;}
    const row={ref,issuedOn:new Date(event).toISOString().slice(0,10),dueDate:null,amount,currency,status:state};
    // Different events can refer to one invoice. Do not sum them or choose a side.
    if(unique.has(ref)){
      partial=true;
      if(JSON.stringify(unique.get(ref))!==JSON.stringify(row))unique.set(ref,null);
    }else unique.set(ref,row);
  }
  return {cfBilling:partial?'partial':'current',invoices:[...unique.values()].filter(Boolean)};
}

// Only probe after an explicit domain rejection. A different verified domain
// on the same team cannot authorize this sender. No DNS or account mutations.
export async function senderVerified({env,fetchImpl=fetch}){
  const result=await read(fetchImpl,performance.now()+2200,'https://api.resend.com/domains?limit=20',
    env.RESEND_API_KEY,32768);
  const list=result.data;
  if(result.state!=='current'||list?.object!=='list'||!Array.isArray(list.data)||list.data.length>20)return false;
  const found=list.data.filter(d=>d?.name==='wowfurniture.com.tr');
  return found.length===1&&found[0].status==='verified'&&found[0].capabilities?.sending==='enabled';
}

export async function collect({env,fetchImpl=fetch,now=new Date(),z}){
  const deadline=performance.now()+5500;
  const account=env.WOW_CF_ACCOUNT_ID,token=env.WOW_CF_ANALYTICS_TOKEN;
  const valid=typeof account==='string'&&/^[a-f0-9]{32}$/i.test(account);
  const through=now.toISOString().slice(0,10),from=through.slice(0,8)+'01';
  let queries=0;
  const [turn,billing,mail,spend]=await Promise.all([
    readTurn(body=>valid&&queries<2?read((...args)=>{queries++;return fetchImpl(...args);},
      deadline,cloud+'/graphql',token,16384,body,2-queries):unavailable,{account,from,through}),
    valid?read(fetchImpl,deadline,cloud+'/accounts/'+account+'/billing/history?page=1&per_page=50',
      env.WOW_CF_BILLING_TOKEN||token,262144):unavailable,
    read(fetchImpl,deadline,'https://api.resend.com/usage',env.RESEND_API_KEY,32768),
    valid?read(fetchImpl,deadline,cloud+'/accounts/'+account+'/billable-usage',
      env.WOW_CF_BILLING_TOKEN||token,1048576):unavailable
  ]);
  const realtime=realtimeSpend(spend,account,now);
  // Bind a monetary observation to the previously verified dashboard account.
  if(realtime.state==='current'){
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(account.toLowerCase()));
    realtime.accountPin=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
  }
  const count=z.int().nonnegative();
  const quota=z.object({used:count,limit:count.nullable(),
    resets_at:z.iso.datetime({offset:true}).refine(value=>Date.parse(value)>now.getTime())});
  const resend=z.object({object:z.literal('usage'),emails:z.object({daily:quota,monthly:quota})}).safeParse(mail.data);
  return {
    turnBytes:turn.bytes,turnState:turn.state,turnPeriod:from,
    turnAudioBytes:turn.audioBytes,turnVideoBytes:turn.videoBytes,realtime,
    ...history(z,billing,now),
    resend:resend.success?resend.data.emails:null,
    resendState:resend.success?'current':mail.state==='denied'?'denied':'unavailable'
  };
}
