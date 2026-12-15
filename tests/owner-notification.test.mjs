import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,randomUUID,verify} from 'node:crypto';
import {sendOwnerReply} from '../supabase/functions/mark-subscriptions/owner-notification.mjs';

const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const account={project_id:'mark-robot-39899',client_email:'fixture@mark-robot-39899.iam.gserviceaccount.com',
  private_key:privateKey.export({type:'pkcs8',format:'pem'}),token_uri:'https://wrong.invalid'};
const oauth='https://oauth2.googleapis.com/token',endpoint='https://fcm.googleapis.com/v1/projects/mark-robot-39899/messages:send';
const token='owner-fixture-token:_0123456789ABCDEFGHIJK',tag='cf'.repeat(32),requestId=randomUUID();
const clock=1797350000000;
const grant=()=>Response.json({access_token:'fixture-only',token_type:'Bearer',expires_in:3600});
const accepted=()=>Response.json({name:'projects/mark-robot-39899/messages/accepted'});
const run=(fetch,changes={})=>sendOwnerReply({env:name=>name==='WOW_FCM_SERVICE_ACCOUNT_JSON'?JSON.stringify(account):undefined,
  fetch,token,requestId,tag,state:'approved',expiresAtMs:Date.now()+3600000,...changes});

test('owner replies use pinned OAuth and FCM, only a scoped management data message, and the remaining TTL',async t=>{
  t.mock.timers.enable({apis:['Date'],now:clock});
  for(const state of ['approved','rejected','invitation']){
    const calls=[],expiry=Date.now()+3600000;
    const result=await run(async(url,options)=>{
      calls.push({url,options});
      if(url===oauth){t.mock.timers.tick(1600);return grant();}
      return accepted();
    },{state,expiresAtMs:String(expiry),setupToken:'never-forward',name:'private',replyToken:'not-for-push',workspaceId:randomUUID()});
    assert.deepEqual(calls.map(c=>c.url),[oauth,endpoint]);
    for(const {options} of calls){
      assert.equal(options.method,'POST');assert.equal(options.credentials,'omit');
      assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store');
      assert.ok(options.signal instanceof AbortSignal);
    }
    const [header,body,signature]=calls[0].options.body.get('assertion').split('.');
    assert.ok(verify('sha256',Buffer.from(header+'.'+body),publicKey,Buffer.from(signature,'base64url')));
    const claims=JSON.parse(Buffer.from(body,'base64url'));
    assert.equal(claims.aud,oauth);assert.equal(claims.iss,account.client_email);
    assert.equal(claims.scope,'https://www.googleapis.com/auth/firebase.messaging');
    assert.equal(claims.exp-claims.iat,3600);
    assert.equal(calls[1].options.headers.Authorization,'Bearer fixture-only');
    assert.deepEqual(JSON.parse(calls[1].options.body),{message:{token,
      data:{kind:'owner-reply',requestId,tag,state,expiresAtMs:String(expiry)},
      android:{priority:'HIGH',ttl:'3598s',restricted_package_name:'tr.com.wowfurniture.wowmanagement'}}});
    assert.deepEqual(result,{status:'sent',errorCode:null,httpStatus:200});
  }
});

test('refuses other apps, malformed routes, unauthorized credentials and stale decisions before any request',async t=>{
  t.mock.timers.enable({apis:['Date'],now:clock});
  let calls=0;
  for(const changes of [{tag:tag.toUpperCase()},{requestId:'bad'},{state:'pending'},{state:'active'},
    {token:'wowchat:'+token},{token:'wowmanagement:'+token},{token:token+'\n'},{token:'https://example.test/'+token},
    {expiresAtMs:clock},{expiresAtMs:clock+3600001},{expiresAtMs:Infinity},{expiresAtMs:null},
    {env:()=>''},{env:()=>{throw Error('fixture-private');}},
    {env:()=>JSON.stringify({...account,project_id:'another-project'})},
    {env:()=>JSON.stringify({...account,client_email:'fixture@example.test'})}]){
    const result=await run(()=>{calls++;},changes);
    assert.notEqual(result.status,'sent');assert.doesNotMatch(JSON.stringify(result),/fixture/);
  }
  assert.equal(calls,0);
});

test('a locally expired decision is cancelled even if OAuth eventually succeeds',async t=>{
  t.mock.timers.enable({apis:['Date'],now:clock});
  const calls=[];
  const result=await run(async url=>{calls.push(url);t.mock.timers.tick(2300);return grant();},{expiresAtMs:clock+3000});
  assert.deepEqual(calls,[oauth]);assert.equal(result.status,'cancelled');
});

test('redirected, malformed, oversized and refused OAuth responses cannot authorize a send',async()=>{
  for(const bad of [()=>new Response(null,{status:302}),()=>Response.json({access_token:'wrong',token_type:'Basic',expires_in:60}),
    ()=>new Response('x'.repeat(16385)),()=>new Response('private',{status:401}),()=>{throw Error('private');}]){
    const calls=[];
    const result=await run(async url=>{calls.push(url);return bad();});
    assert.deepEqual(calls,[oauth]);assert.equal(result.errorCode,'FCM_AUTH_UNAVAILABLE');
    assert.doesNotMatch(JSON.stringify(result),/private|fixture/);
  }
});

test('provider rate limits and permanent failures are distinguished and ambiguous writes never auto-replay',async()=>{
  const dead={error:{details:[{'@type':'type.googleapis.com/google.firebase.fcm.v1.FcmError',errorCode:'UNREGISTERED'}]}};
  for(const [provider,status,code] of [
    [()=>Response.json(dead,{status:404}),'dead','ENDPOINT_GONE'],
    [()=>Response.json({},{status:429,headers:{'retry-after':'90'}}),'retry','PROVIDER_RATE_LIMITED'],
    [()=>Response.json({},{status:503}),'retry','FCM_UNAVAILABLE'],
    [()=>new Response('private',{status:403}),'failed','FCM_REJECTED'],
    [()=>new Response('private'),'failed','FCM_DELIVERY_UNCONFIRMED'],
    [()=>Response.json({name:'projects/other/messages/invalid'}),'failed','FCM_DELIVERY_UNCONFIRMED'],
    [()=>{throw Error('private');},'failed','FCM_DELIVERY_UNCONFIRMED']
  ]){
    const calls=[];
    const result=await run(async url=>{calls.push(url);return url===oauth?grant():provider();});
    assert.deepEqual(calls,[oauth,endpoint]);assert.equal(result.status,status);assert.equal(result.errorCode,code);
    if(result.httpStatus===429)assert.equal(result.retryAfter,90);
    assert.doesNotMatch(JSON.stringify(result),/private|fixture/);
  }
});

test('one deadline covers credentials, HTTP and stalled response body, without sending after timeout',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:clock});
  for(const stuck of [oauth,endpoint]){
    const calls=[];
    const started=Promise.withResolvers();
    let finish;
    const pending=run(async(url,options)=>{
      calls.push(url);
      if(url!==stuck){t.mock.timers.tick(2500);return grant();}
      const response=new Response(new ReadableStream({start(controller){
        finish=()=>{controller.enqueue(new TextEncoder().encode('{"access_token":"fixture","token_type":"Bearer","expires_in":3600}'));controller.close();};
      }}));
      started.resolve(options.signal);return response;
    });
    const signal=await started.promise;
    t.mock.timers.tick(stuck===oauth?5999:3499);assert.equal(signal.aborted,false);
    t.mock.timers.tick(1);assert.equal(signal.aborted,true);
    assert.equal((await pending).errorCode,stuck===oauth?'FCM_AUTH_UNAVAILABLE':'FCM_DELIVERY_UNCONFIRMED');
    finish();
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(calls,stuck===oauth?[oauth]:[oauth,endpoint]);
  }
});
