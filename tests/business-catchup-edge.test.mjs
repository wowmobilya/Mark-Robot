import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import test from 'node:test';
import {businessCatchup,businessRemote} from '../supabase/functions/wow-cloud/business-catchup.mjs';

const endpoint='https://project.invalid/functions/v1/wow-business-catchup';
const origin='https://markrobot.wowfurniture.com.tr';
const authorization='Bearer header.payload.signature';
const after='1770000000000000:'+uuid(),next='1770000000000001:'+uuid();
const expiry=Date.now()+600000;
const input={action:'app.accounting.catchup',after:'',language:'ar'};
function post(body={},headers={},url=endpoint){
  return new Request(url,{method:'POST',headers:{
    origin,authorization,apikey:'incoming','content-type':'application/json',...headers
  },body:typeof body==='string'?body:JSON.stringify({...input,...body})});
}
function entry(kind='payment',app='accounting',language='ar'){
  const details={kind,orderId:uuid(),eventId:uuid(),productId:1,route:'workflows',tab:'inbox',
    amount:3,currency:'USD',privateField:'never-return'};
  return {
    event:{id:uuid(),kind,action:'created',details,createdAt:new Date().toISOString()},
    recipient:{userId:uuid(),workspaceId:uuid(),sessionVersion:3,companyName:'WOW',language,
      deviceId:'business-'+app,validUntil:new Date(expiry).toISOString()}
  };
}
const serve=(items,options={})=>({businessCatchup:()=>({items,next,more:false,...options})});
async function failure(response,status,code){
  assert.equal(response.status,status);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.deepEqual(await response.json(),{ok:false,error:{code}});
}

test('CORS mirrors the two WOW production origins and refuses other origins before RPC',async()=>{
  for(const allowed of [origin,'https://galeri.wowfurniture.com.tr']){
    const res=await businessCatchup(new Request(endpoint,{method:'OPTIONS',headers:{origin:allowed}}),{});
    assert.equal(res.status,204);
    assert.equal(res.headers.get('access-control-allow-origin'),allowed);
    assert.equal(res.headers.get('access-control-allow-methods'),'POST, OPTIONS');
    assert.match(res.headers.get('access-control-allow-headers'),/authorization, apikey/);
    assert.equal(res.headers.get('vary'),'Origin');
  }
  for(const blocked of ['null',origin+'.example.org','http://markrobot.wowfurniture.com.tr']){
    const res=await businessCatchup(post({},{origin:blocked}),{});
    assert.equal(res.headers.get('access-control-allow-origin'),null);
    await failure(res,403,'RECOVERY_DENIED');
  }
  await failure(await businessCatchup(new Request(endpoint),{}),405,'METHOD_NOT_ALLOWED');
});

test('invalid action, identity override, malformed cursor, oversized stream or missing credentials never invoke RPC',async()=>{
  let calls=0;
  const remote={businessCatchup:()=>{calls++;return null;}};
  for(const body of ['{',' '.repeat(2049)+JSON.stringify(input),{language:'de'},{history:1},{history:'true'},{history:null},{after:null},{after:next.toUpperCase()},
      {after:after.slice(1)},{action:'app.chat.catchup'},{userId:uuid()},{workspaceId:uuid()},{after:[after]}]){
    await failure(await businessCatchup(post(body),remote),400,'INVALID_REQUEST');
  }
  for(const req of [post({},{'content-type':'text/plain'}),post({}, {},endpoint+'?next=1')]){
    await failure(await businessCatchup(req,remote),400,'INVALID_REQUEST');
  }
  for(const h of [{apikey:''},{authorization:''},{authorization:'Basic abc'},{authorization:'Bearer one, Bearer two'}]){
    await failure(await businessCatchup(post({},h),remote),403,'RECOVERY_DENIED');
  }
  assert.equal(calls,0);
});

const session={role:'authenticated',sub:uuid(),session_id:uuid(),exp:Math.floor(Date.now()/1000)+3600};
const bearer=claims=>'Bearer header.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.signature';

test('only Auth gets the original bearer, only the fixed project RPC gets the service credential and verified session',async()=>{
  const sent=[];
  const authorization=bearer({...session,untrusted:'ignored'});
  const remote=businessRemote({url:'https://project.invalid',apikey:'sb_publishable_test',serviceKey:'sb_secret_fixture',fetcher:(url,opts)=>{
    sent.push({url:String(url),...opts});
    if(sent.length===1)return Response.json({id:session.sub,is_anonymous:false});
    return Response.json({next,more:true,items:[]});
  }});
  const result=await businessCatchup(post({after,action:'app.showroom.catchup',language:'tr'},
    {authorization,cookie:'private','x-forwarded-host':'external.invalid'},'https://external.invalid/unused'),remote);
  assert.deepEqual(await result.json(),{ok:true,next,more:true,items:[]});
  assert.equal(sent.length,2);
  const [check,rpc]=sent;
  assert.equal(check.url,'https://project.invalid/auth/v1/user');
  assert.equal(check.method,'GET');
  assert.deepEqual(check.headers,{authorization,apikey:'sb_publishable_test'});
  assert.equal(check.redirect,'error');
  assert.equal(rpc.url,'https://project.invalid/rest/v1/rpc/wow_business_catchup');
  assert.equal(rpc.redirect,'error');
  assert.equal(rpc.method,'POST');
  assert.ok(rpc.signal instanceof AbortSignal);
  assert.deepEqual(rpc.headers,{apikey:'sb_secret_fixture','Content-Type':'application/json'});
  assert.deepEqual(JSON.parse(rpc.body),{p_app:'showroom',p_after:after,p_language:'tr',p_session:session});
  sent.length=0;
  const history=await businessCatchup(post({history:true},{authorization}),remote);
  assert.equal(history.status,200);
  assert.deepEqual(JSON.parse(sent[1].body).p_session,{...session,history:true});
});

test('unverified, expired, mismatched and anonymous sessions cannot trigger a privileged request',async()=>{
  for(const [claims,user,status=200] of [[session,{},401],[session,{id:uuid()}],[session,{id:session.sub,is_anonymous:true}],
    [{...session,session_id:null},{id:session.sub}],[{...session,exp:1},{id:session.sub}],
    [{...session,role:'anon'},{id:session.sub}],[{...session,is_anonymous:true},{id:session.sub}]]){
    let calls=0;
    const remote=businessRemote({url:'https://project.invalid',apikey:'public',serviceKey:'fixture',fetcher:(url)=>{
      calls++;assert.equal(url.pathname,'/auth/v1/user');return Response.json(user,{status});
    }});
    await failure(await businessCatchup(post({},{authorization:bearer(claims)}),remote),403,'RECOVERY_DENIED');
    assert.equal(calls,1);
  }
});

test('accounting and showroom return only localized display fields for each authorized type',async()=>{
  for(const [app,kinds] of [
    ['accounting',['proforma','payment','expense','receipt','workflow.task','workflow.notice']],
    ['showroom',['proforma','payment','order.created','order.updated','stock.updated']]
  ])for(const language of ['ar','tr','en','fr','ru']){
    const items=kinds.map(kind=>entry(kind,app,language));
    const res=await businessCatchup(post({action:'app.'+app+'.catchup',language}),serve(items));
    assert.equal(res.headers.get('cache-control'),'no-store');
    assert.equal(res.headers.get('access-control-allow-origin'),origin);
    assert.equal(res.status,200);
    const data=await res.json();
    assert.deepEqual(Object.keys(data).sort(),['items','more','next','ok']);
    assert.deepEqual(data.items.map(i=>i.eventId),items.map(i=>i.event.id));
    for(const row of data.items){
      assert.deepEqual(Object.keys(row).sort(),['body','eventId','expiresAtMs','title']);
      assert.ok(row.title&&row.body);
      assert.equal(row.expiresAtMs,expiry);
    }
    assert.doesNotMatch(JSON.stringify(data),/never-return|workflows|bindingId|workspaceId|route|privateField/);
    if(app==='showroom'&&language==='ar')assert.match(data.items[2].title,/طلب معرض جديد/);
  }
});

test('duplicate IDs and expired notices are skipped while bounded display text retains the original ID',async()=>{
  const fresh=entry(),stale=entry();
  stale.recipient.validUntil=new Date(Date.now()-10000).toISOString();
  fresh.event.details.note='\u202e'+'a'.repeat(600);
  fresh.event.details.reference='a'.repeat(200);
  const res=await businessCatchup(post(),serve([fresh,stale,fresh]));
  const data=await res.json();
  assert.equal(data.items.length,1);
  assert.equal(data.items[0].eventId,fresh.event.id);
  assert.ok(data.items[0].title.length<=120&&data.items[0].body.length<=450);
  assert.doesNotMatch(data.items[0].body,/\u202e/);
  assert.deepEqual(await (await businessCatchup(post(),serve([],{next:''}))).json(),{ok:true,items:[],next:'',more:false});
});

test('a partial, non-advancing or cross-app page never commits a cursor',async()=>{
  const invalid=entry();
  invalid.event.id='bad';
  for(const remote of [serve([entry(),invalid]),serve([entry('chat')]),serve([entry('order.created')]),
      serve([entry('payment','showroom')]),serve([entry('payment','accounting','fr')]),
      serve(Array(33).fill(entry())),serve([],{next:'bad'}),serve([],{next:after,more:true}),
      serve([entry()],{next:after}),serve([],{next:''}),serve([],{more:'false'})]){
    await failure(await businessCatchup(post({after}),remote),503,'RECOVERY_UNAVAILABLE');
  }
});

test('denied and transient recovery use isolated error codes and never leak SQL diagnostics',async()=>{
  await failure(await businessCatchup(post(),{businessCatchup:()=>null}),403,'RECOVERY_DENIED');
  for(const status of [401,403,429,500,302]){
    const remote=businessRemote({url:endpoint,apikey:'public',serviceKey:'fixture',fetcher:()=>new Response('private',{status})});
    const denied=status===401||status===403;
    await failure(await businessCatchup(post(),remote),denied?403:503,denied?'RECOVERY_DENIED':'RECOVERY_UNAVAILABLE');
  }
  await failure(await businessCatchup(post(),{businessCatchup:()=>{throw Error('private');}}),503,'RECOVERY_UNAVAILABLE');
});
