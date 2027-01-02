import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {z} from '../supabase/node_modules/zod/index.js';
import {createHandler,hasRoom} from '../supabase/functions/mark-cost-watch/service.mjs';
const url='https://12345678901234567890.supabase.co', env={RESEND_API_KEY:'synthetic',MARK_COST_OWNER_EMAIL:'founder@example.org'};
const endpoint=url+'/functions/v1/mark-cost-watch';
const tick=()=>new Request(endpoint,{method:'POST',headers:{'x-watch-ticket':randomUUID()}});
const quota={used:5,limit:100,resets_at:new Date(Date.now()+86400000).toISOString()};
const stats={resend:{daily:quota,monthly:quota}};
test('missing or spent capacity never authorizes a send',()=>{
 for(const monthly of [null,{...quota,limit:10},{...quota,limit:null},{...quota,resets_at:'2024-01-01'}])
  assert.equal(hasRoom({daily:quota,monthly},Date.now()),false);
 assert.equal(hasRoom(stats.resend,Date.now()),true);
 assert.equal(hasRoom({...stats.resend,daily:{...quota,limit:null}},Date.now()),true);
 assert.equal(hasRoom({...stats.resend,daily:{...quota,limit:undefined}},Date.now()),false);
 assert.equal(hasRoom({...stats.resend,daily:{...quota,limit:null},monthly:{...quota,limit:null}},Date.now()),false);
});
test('ticket rejection before provider calls and fixed destination, stable id and no blind mail retry',async()=>{
 const batch=randomUUID(),events=[];
 let accept=false,failed=false;
 const send=async(path,init)=>{
  const body=JSON.parse(init.body);
  if(path===url+'/rest/v1/rpc/mark_cost_push')return Response.json({accepted:true,devices:[]});
  if(path.startsWith(url)){
   assert.equal(path,url+'/rest/v1/rpc/mark_cost_worker');events.push(body.op);
   if(body.op==='observe')return Response.json({accepted:true,to:env.MARK_COST_OWNER_EMAIL,batch,warnings:[{provider:'supabase',kind:'due'}]});
   if(body.op==='finish')assert.equal(body.data.state,failed?'failed':'sent');
   return Response.json({accepted:accept});
  }
  assert.equal(path,'https://api.resend.com/emails');assert.deepEqual(body.to,[env.MARK_COST_OWNER_EMAIL]);
  assert.equal(init.headers['Idempotency-Key'],'mark-cost/'+batch);events.push('mail');if(failed)throw Error('timeout');
  return Response.json({id:randomUUID()});
 };
 const h=createHandler({url,env,serviceKey:'test',z,fetchImpl:send,reader:async()=>{events.push('read');return stats;}});
 assert.equal((await h(new Request(endpoint,{method:'POST'}))).status,403);
 assert.equal((await h(tick())).status,403);assert.deepEqual(events,['claim']);
 accept=true;for(failed of [false,true]){
  events.length=0;assert.equal((await h(tick())).status,failed?503:204);
  assert.deepEqual(events,['claim','read','observe','mail','finish']);
 }
});

test('classifies rejection without logging provider bodies or generating a different batch',async()=>{
 const batch=randomUUID(),events=[];
 const fetchImpl=async(path,init)=>{
  const body=JSON.parse(init.body);
  if(path===url+'/rest/v1/rpc/mark_cost_push')return Response.json({accepted:true,devices:[]});
  if(path.startsWith(url)){
   if(body.op==='observe')return Response.json({accepted:true,to:env.MARK_COST_OWNER_EMAIL,batch,warnings:[{provider:'personal',kind:'review'}]});
   if(body.op==='finish')events.push(body.data);
   return Response.json({accepted:true});
  }
  assert.equal(init.headers['Idempotency-Key'],'mark-cost/'+batch);
  assert.match(body.text,/اشتراك خاص/);
  return Response.json({message:'The example.org domain is not verified',name:'validation_error'},{status:403});
 };
 const h=createHandler({url,env,serviceKey:'test',z,fetchImpl,reader:async()=>stats});
 assert.equal((await h(tick())).status,503);
 assert.deepEqual(events,[{batch,state:'failed',outcome:'domain'}]);
});

test('independent opt-in delivery proceeds with zero available email capacity',async()=>{
 const operations=[];
 const fetchImpl=async(path,init)=>{
  const {op,data}=JSON.parse(init.body);
  if(path===url+'/rest/v1/rpc/mark_cost_push'){
   operations.push(op);
   return Response.json({accepted:true,devices:[]});
  }
  assert.equal(path,url+'/rest/v1/rpc/mark_cost_worker');
  if(op==='observe')assert.equal(data.canMail,false);
  operations.push(op);return Response.json({accepted:true});
 };
 const h=createHandler({url,env,serviceKey:'test',z,fetchImpl,reader:async()=>({resend:null})});
 assert.equal((await h(tick())).status,204);
 assert.deepEqual(operations,['claim','observe','prepare']);
});

test('domain gate reads only after a valid claim and fails closed without blocking push',async()=>{
 const sender={name:'wowfurniture.com.tr',status:'verified',capabilities:{sending:'enabled'}};
 for(const [data,ok] of [[[sender],true],[[{...sender,status:'pending'}],false],
    [[{...sender,name:'other.example'}],false],[[{...sender,capabilities:{sending:'disabled'}}],false],
    [[sender,sender],false],[null,false],[403,false]]){
  const events=[];
  const fetchImpl=async(path,options)=>{
   if(path==='https://api.resend.com/domains?limit=20'){
    assert.equal(options.method,'GET');assert.equal(options.redirect,'error');events.push('probe');
    return data===403?new Response(null,{status:403}):Response.json({object:'list',data});
   }
   assert.ok(path.startsWith(url+'/rest/v1/rpc/mark_cost_'));
   const body=JSON.parse(options.body);events.push(body.op);
   if(body.op==='claim')return Response.json({accepted:true,checkDomain:true});
   if(body.op==='observe'){
    assert.equal(body.data.domainVerified,ok);assert.equal(body.data.canMail,ok);
   }
   return Response.json({accepted:true,devices:[]});
  };
  const h=createHandler({url,env,z,serviceKey:'test',fetchImpl,reader:async()=>stats});
  assert.equal((await h(tick())).status,204);
  assert.deepEqual(events,['claim','probe','observe','prepare']);
 }
});
