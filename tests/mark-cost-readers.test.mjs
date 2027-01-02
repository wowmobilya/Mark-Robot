import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {collect,checkCoverage} from '../supabase/functions/mark-cost-watch/readers.mjs';

const {z}=createRequire(new URL('../supabase/package.json',import.meta.url))('zod');
const now=new Date('2026-12-01T00:05:00Z');
const account='abc12300'.repeat(4);
const env={WOW_CF_ACCOUNT_ID:account,WOW_CF_ANALYTICS_TOKEN:'analytics',
  WOW_CF_BILLING_TOKEN:'billing',RESEND_API_KEY:'mail'};
const relay=bytes=>({data:{viewer:{accounts:[{callsTurnUsageAdaptiveGroups:[{sum:{egressBytes:bytes}}]}]}}});
const charge={amount:20.99,amount_to_pay:0,invoice_id:'inv.A-83',currency:'USD',type:'charge',
  occurred_at:'2026-11-21T12:21:59.3456Z',status:'Paid',invoice_url:'PRIVATE',description:'PRIVATE'};
const invoice={ref:'inv.A-83',amount:20.99,currency:'USD',status:'paid',issuedOn:'2026-11-21',dueDate:null};
const history=(result=[charge],total=result.length)=>({success:true,errors:[],result,
  result_info:{page:1,count:result.length,total_count:total}});
const quotas={daily:{used:0,limit:null,resets_at:'2026-12-02T00:00:00.000Z'},
  monthly:{used:4021,limit:4000,resets_at:'2027-01-01T00:00:00.000Z'}};
const usage={object:'usage',emails:{daily:{...quotas.daily,sent:0},monthly:quotas.monthly},contacts:{used:1}};
const paths=['https://api.cloudflare.com/client/v4/graphql',
  'https://api.cloudflare.com/client/v4/accounts/'+account+'/billing/history?page=1&per_page=50',
  'https://api.resend.com/usage','https://api.cloudflare.com/client/v4/accounts/'+account+'/billable-usage'];
const extra={turnState:'ok',turnPeriod:'2026-12-01',turnAudioBytes:null,turnVideoBytes:null,realtime:{state:'no_samples'}};
const noSpend={success:true,errors:[],messages:[],result:[]};
function fixture([turn=relay(0),bill=history(),mail=usage,spend=noSpend]=[],keys=env){
  const calls=[];
  const run=collect({env:keys,z,now,fetchImpl:async(url,init)=>{
    const i=paths.indexOf(url);
    calls.push({i,init});
    const value=[turn,bill,mail,spend][i];
    if(typeof value==='function')return value(init);
    return Response.json(value);
  }});
  return {calls,run};
}

test('fixed provider scopes, UTC month, separate credentials and minimal fields',async()=>{
  const {calls,run}=fixture();
  assert.deepEqual(await run,{...extra,turnBytes:0,cfBilling:'current',invoices:[invoice],resend:quotas,resendState:'current'});
  assert.deepEqual(calls.map(c=>c.i),[0,1,2,3]);
  for(const {i,init} of calls){
    assert.equal(init.redirect,'error');
    assert.equal(init.credentials,'omit');
    assert.equal(init.cache,'no-store');
    assert.ok(init.signal instanceof AbortSignal);
    assert.equal(init.headers.Authorization,'Bearer '+['analytics','billing','mail','billing'][i]);
    assert.equal(init.method,i?'GET':'POST');
    if(i)assert.equal(init.body,undefined);
    else assert.deepEqual(JSON.parse(init.body).variables,{account,from:'2026-12-01',through:'2026-12-01'});
  }
});

test('missing credentials and invalid account cause no outbound reads',async()=>{
  const empty={...extra,realtime:{state:'unavailable'},turnState:'unavailable',turnBytes:null,cfBilling:'unavailable',invoices:[],resend:null,resendState:'unavailable'};
  for(const keys of [{},{...env,WOW_CF_ACCOUNT_ID:'../../elsewhere',RESEND_API_KEY:''},
    {WOW_CF_ACCOUNT_ID:account,WOW_CF_ANALYTICS_TOKEN:'bad\nheader'}]){
    const {calls,run}=fixture([],keys);
    assert.deepEqual(await run,empty);
    assert.equal(calls.length,0);
  }
});

test('explicit denial is terminal, never try a second credential, TURN remains independent',async()=>{
  const deny=()=>new Response('secret',{status:403});
  const {run,calls}=fixture([relay(400),deny,deny]);
  assert.deepEqual(await run,{...extra,turnBytes:400,cfBilling:'denied',invoices:[],resend:null,resendState:'denied'});
  assert.equal(calls.length,4);
  const fallback=fixture([undefined,deny],{...env,WOW_CF_BILLING_TOKEN:undefined});
  assert.equal((await fallback.run).cfBilling,'denied');
  assert.equal(fallback.calls.find(c=>c.i===1).init.headers.Authorization,'Bearer analytics');
});

test('missing groups, ambiguous scopes, invalid counters and GraphQL errors are not zero',async()=>{
  const many=relay(52);many.data.viewer.accounts.push(many.data.viewer.accounts[0]);
  for(const arg of [{data:{viewer:{accounts:[{callsTurnUsageAdaptiveGroups:[]}]}}},many,
    {...relay(28),errors:[{}]},relay(-1),relay(1.3),relay(null),relay(Number.MAX_SAFE_INTEGER+1)]){
    assert.equal((await fixture([arg]).run).turnBytes,null);
  }
});

test('duplicate invoices and invalid charges cannot be added up or fetched by URL',async()=>{
  const invalid=[{invoice_id:'https://example.com'},{type:'credit'},{invoice_id:null},{amount:0.009},
    {currency:'EUR'},{status:'unknown'},{amount:-2},{amount_to_pay:5},{occurred_at:'invalid'}];
  const page=history([charge,charge,...invalid.map(changes=>({...charge,...changes}))]);
  const {calls,run}=fixture([undefined,page]);
  const collected=await run;
  assert.equal(calls.length,4);
  assert.equal(collected.cfBilling,'partial');
  assert.deepEqual(collected.invoices,[invoice]);
  const conflict=await fixture([undefined,history([charge,{...charge,amount:12}])]).run;
  assert.deepEqual(conflict.invoices,[]);
  assert.equal(conflict.cfBilling,'partial');
});

test('empty history can be confirmed, partial pages and invalid envelopes cannot',async()=>{
  assert.equal((await fixture([undefined,history([])]).run).cfBilling,'current');
  const page=history([{...charge,amount_to_pay:9,status:'unpaid'}],101);
  const result=await fixture([undefined,page]).run;
  assert.equal(result.cfBilling,'partial');
  assert.deepEqual(result.invoices,[{...invoice,status:'open'}]);
  for(const item of [{...page,errors:[{}]},{...page,success:false},{...page,result_info:{page:2}}]){
    assert.equal((await fixture([undefined,item]).run).cfBilling,'unavailable');
  }
});

test('stale, malformed or missing Resend quotas are unavailable',async()=>{
  for(const item of [{used:-1},{limit:-4},{resets_at:'2026-11-01T00:00:00Z'},{used:'0'}]){
    const result=await fixture([undefined,undefined,{object:'usage',emails:{...quotas,daily:{...quotas.daily,...item}}}]).run;
    assert.equal(result.resend,null);
    assert.equal(result.resendState,'unavailable');
    assert.equal(result.cfBilling,'current');
  }
});

test('retry once on transient failure, honor long backoff, reject oversized bodies',async()=>{
  let attempts=0;
  const {run,calls}=fixture([()=>++attempts===1?new Response(null,{status:503}):Response.json(relay(5)),
    ()=>new Response(null,{status:429,headers:{'retry-after':'120'}}),
    {...usage,extra:'a'.repeat(40000)}]);
  assert.deepEqual(await run,{...extra,turnBytes:5,cfBilling:'unavailable',invoices:[],resend:null,resendState:'unavailable'});
  assert.equal(calls.length,5);
});

test('explicit empty, tagged bytes, safe fallback and denial across a UTC rollover',async()=>{
  const sample=(rows,audio=[],video=[])=>({data:{viewer:{accounts:[{callsTurnUsageAdaptiveGroups:rows,audio,video}]}}});
  const sum=egressBytes=>[{sum:{egressBytes}}];
  const none=await fixture([sample([])]).run;
  assert.equal(none.turnState,'no_samples');assert.equal(none.turnBytes,null);
  const {run,calls}=fixture([sample(sum(120),sum(20),sum(70))]);
  const out=await run;
  assert.deepEqual([out.turnBytes,out.turnAudioBytes,out.turnVideoBytes],[120,20,70]);
  const query=JSON.parse(calls[0].init.body).query;
  assert.match(query,/customIdentifier:"wow_audio"/);assert.match(query,/customIdentifier:"wow_video"/);
  const wrong=await fixture([sample(sum(5),sum(3),sum(4))]).run;
  assert.deepEqual([wrong.turnBytes,wrong.turnAudioBytes,wrong.turnVideoBytes],[5,null,null]);
  const malformed=await fixture([{...relay(915),errors:{}}]).run;
  assert.equal(malformed.turnState,'unavailable');assert.equal(malformed.turnBytes,null);
  let count=0;
  const retry=await fixture([init=>Response.json(++count===1?{errors:[{message:'unknown filter customIdentifier'}]}:
    JSON.parse(init.body).query.includes('customIdentifier')?{}:relay(23))]).run;
  assert.equal(retry.turnBytes,23);assert.equal(count,2);
  const denied=fixture([{errors:[{message:'permission denied'}]}]);
  assert.equal((await denied.run).turnState,'denied');assert.equal(denied.calls.length,4);
});

test('coverage diagnostics contain only static labels, never raw billing responses',()=>{
 const secret='never_print_this';
 const notes=checkCoverage({result:[{...charge,invoice_id:secret,status:secret},{type:secret}]},
  {success:true,result:[{BillingAccountId:secret,ServiceFamilyName:'Realtime',ServiceName:secret}]},account);
 assert.match(notes,/charge_status/);assert.match(notes,/account_scope/);assert.match(notes,/other_event/);
 assert.doesNotMatch(notes,/never_print|PRIVATE|[0-9@]/);
});

test('invoice event and matching charge identify one invoice, never two or a guessed payment',async()=>{
 const item={...charge,type:'invoice'};
 for(const rows of [[item],[item,charge],[charge,item]]){
   const result=await fixture([undefined,history(rows)]).run;
   assert.equal(result.cfBilling,'current');
   assert.deepEqual(result.invoices,[invoice]);
 }
 for(const bad of [{amount:39},{currency:'EUR'},{invoice_id:undefined},{status:'pending'},{amount_to_pay:12}]){
   const result=await fixture([undefined,history([item,{...item,...bad}])]).run;
   assert.equal(result.cfBilling,'partial');
 }
 const open=await fixture([undefined,history([{...item,status:'open',amount_to_pay:0}])]).run;
 assert.equal(open.invoices[0].status,'open');
});

test('strict decimal invoice amounts, explicit payment states and rejecting unsupported money',async()=>{
 const event={...charge,type:'invoice',amount:'20.9900',amount_to_pay:'0.00',status:'Invoice Paid'};
 assert.deepEqual((await fixture([undefined,history([event])]).run).invoices,[invoice]);
 for(const changes of [{amount:undefined},{amount:null},{amount:''},{amount:'1e4'},{amount:'0,00'},
    {amount:'-1.99'},{amount:'5.0030'},{amount:999999999.99},{amount:'5 USD'},
    {amount_to_pay:'3.00'},{status:'pending'},{status:'success'},{status:'unknown'}]){
   const reply=await fixture([undefined,history([{...event,...changes}])]).run;
   assert.equal(reply.cfBilling,'partial');assert.deepEqual(reply.invoices,[]);
 }
});
