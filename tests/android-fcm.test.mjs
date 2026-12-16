import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,verify} from 'node:crypto';
import {createAndroidFcm} from '../supabase/functions/wow-cloud/android-fcm.mjs';
import {normalizeFcmSubscription,fcmToken} from '../supabase/functions/wow-cloud/push-security.mjs';

const token='testOnlyToken_0123456789:abc0123456789';
const project='mark-robot-39899',email='android@test.invalid',base='https://fcm.googleapis.com/mark-robot/native/';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const credential={project_id:project,client_email:'push@'+project+'.iam.gserviceaccount.com',
  private_key:privateKey.export({type:'pkcs8',format:'pem'})};
const clock=Date.now();
const payload={kind:'call',eventId:'a',bindingId:'b',params:{callId:'c',roomId:'d'},title:'private',
  userId:'private-user',validUntil:new Date(clock+40000).toISOString()};

test('FCM tokens have a separate exact transport and never accept arbitrary URLs',()=>{
  assert.equal(normalizeFcmSubscription({transport:'fcm',token}).endpoint,base+token);
  assert.equal(fcmToken(base+token),token);
  for(const value of [token+'/admin',token+'?x',token+'#test','short',token+'\n'])assert.throws(()=>normalizeFcmSubscription({transport:'fcm',token:value}));
  assert.throws(()=>normalizeFcmSubscription({transport:'fcm',token,endpoint:'https://other.test/'}));
  assert.equal(fcmToken('https://attacker.test/mark-robot/native/'+token),null);
});

test('native sender signs project-scoped OAuth, rechecks authorization and transmits only generic device-bound data',async()=>{
  let authRequests=0,delivery=0,outcome='sent',time=clock;
  const provider=createAndroidFcm({serviceAccount:JSON.stringify(credential),now:()=>time,fetch:async(url,request)=>{
    assert.equal(request.redirect,'error');
    if(url==='https://oauth2.googleapis.com/token'){
      authRequests++;const [head,body,sig]=request.body.get('assertion').split('.');
      assert(verify('sha256',Buffer.from(head+'.'+body),publicKey,Buffer.from(sig,'base64url')));
      const claims=JSON.parse(Buffer.from(body,'base64url'));
      assert.equal(claims.scope,'https://www.googleapis.com/auth/firebase.messaging');
      assert.equal(claims.aud,url);assert.equal(claims.iss,credential.client_email);
      assert.equal(claims.exp-claims.iat,3600);
      return Response.json({access_token:'short-lived-fixture',token_type:'Bearer',expires_in:3600});
    }
    delivery++;assert.equal(url,'https://fcm.googleapis.com/v1/projects/'+project+'/messages:send');
    assert.equal(request.headers.Authorization,'Bearer short-lived-fixture');
    const {message}=JSON.parse(request.body);assert.equal(message.token,token);
    assert.deepEqual(message.android,{priority:'HIGH',ttl:'40s',restricted_package_name:'tr.com.wowfurniture.markrobot'});
    assert.equal(message.notification,undefined);
    assert.deepEqual(Object.keys(message.data).sort(),['bindingId','eventId','expiresAtMs','kind',...(
      message.data.kind==='notice'?['activity']:['callId','roomId'])].sort());
    if(outcome==='dead')return Response.json({error:{details:[{'@type':'type.googleapis.com/google.firebase.fcm.v1.FcmError',errorCode:'UNREGISTERED'}]}},{status:404});
    if(outcome==='rate')return Response.json({error:{}},{status:429,headers:{'retry-after':'90'}});
    return Response.json({name:'projects/'+project+'/messages/fixture'});
  }});
  assert(provider.configured);
  const send=(kind,beforeSend=async()=>true)=>provider.send({token,payload:{...payload,kind},beforeSend});
  for(const kind of ['call','call.cancel','chat'])assert.equal((await send(kind)).status,'sent');
  assert.equal((await send('call',async()=>false)).status,'cancelled');
  assert.equal((await send('call',async()=>{time+=41_000;return true;})).status,'cancelled');
  time=clock;outcome='dead';assert.equal((await send('call')).status,'dead');
  outcome='rate';assert.equal((await send('call')).retryAfter,90);
  assert.equal(authRequests,1);assert.equal(delivery,5);
});

test('absent or wrong-project credentials never contact Google',async()=>{
  for(const value of ['',JSON.stringify({...credential,project_id:'other'}),JSON.stringify({...credential,client_email:email})]){
    const sender=createAndroidFcm({serviceAccount:value,fetch:()=>assert.fail()});
    assert.equal(sender.configured,false);
    assert.equal((await sender.send({token,payload})).errorCode,'FCM_NOT_CONFIGURED');
  }
});

test('authorized chat preview is encrypted for the installation and bound to this recipient and event',async()=>{
  const previewKey=Buffer.alloc(16,7).toString('base64url');
  assert.equal(normalizeFcmSubscription({transport:'fcm',token,previewKey}).keys.auth,previewKey);
  assert.throws(()=>normalizeFcmSubscription({transport:'fcm',token,previewKey:'bad'}));
  let data;
  const sender=createAndroidFcm({serviceAccount:JSON.stringify(credential),now:()=>clock,fetch:async(url,request)=>{
    if(url.includes('oauth2'))return Response.json({access_token:'fixture',token_type:'Bearer',expires_in:3600});
    assert(!request.body.includes('Fixture sender'));assert(!request.body.includes('Fixture chat'));
    data=JSON.parse(request.body).message.data;
    return Response.json({name:'projects/'+project+'/messages/fixture'});
  }});
  assert.equal((await sender.send({token,payload:{...payload,kind:'chat'},previewKey,
    details:{mentioned:true,previewSender:'Fixture sender',previewText:'Fixture chat'},beforeSend:async()=>true})).status,'sent');
  assert.equal(data.activity,'mention');
  const [iv,cipher]=data.preview.split('.').map(x=>Buffer.from(x,'base64url'));
  const key=await crypto.subtle.importKey('raw',Buffer.from(previewKey,'base64url'),'AES-GCM',false,['decrypt']);
  const decrypt=aad=>crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:Buffer.from(aad)},key,cipher);
  assert.deepEqual(JSON.parse(Buffer.from(await decrypt('b\na'))),['Fixture sender','Fixture chat']);
  await assert.rejects(decrypt('other\na'));
  const packet={token:'wowchat:'+token,payload:{...payload,kind:'device.request',route:'worker-devices',title:'New device',body:'Review'},
    previewKey,details:{previewSender:'Fixture sender',previewText:'Fixture chat',roomId:'PRIVATE'},beforeSend:async()=>true};
  assert.equal((await sender.send({...packet,previewKey:null})).status,'cancelled');
  assert.equal((await sender.send({...packet,payload:{...packet.payload,route:'chat'}})).status,'cancelled');
  assert.equal((await sender.send({...packet,beforeSend:async()=>false})).status,'cancelled');
  assert.equal((await sender.send(packet)).status,'sent');
  assert.deepEqual(Object.keys(data).sort(),['bindingId','eventId','expiresAtMs','kind','preview']);
  const [nonce,encrypted]=data.preview.split('.').map(v=>Buffer.from(v,'base64url'));
  const read=await crypto.subtle.decrypt({name:'AES-GCM',iv:nonce,additionalData:Buffer.from('b\na')},key,encrypted);
  assert.deepEqual(JSON.parse(Buffer.from(read)),['New device','Review',{activity:'device.request'}]);
});

test('WOW CHAT uses its own restricted package and excludes finance data',async()=>{
  const requests=[];
  const sender=createAndroidFcm({serviceAccount:JSON.stringify(credential),now:()=>clock,fetch:async(url,request)=>{
    if(url.includes('oauth2'))return Response.json({access_token:'short-lived-fixture',token_type:'Bearer',expires_in:3600});
    requests.push(JSON.parse(request.body).message);
    return Response.json({name:'projects/'+project+'/messages/fixture'});
  }});
  const encoded=fcmToken(normalizeFcmSubscription({transport:'fcm',token:'wowchat:'+token}).endpoint);
  const send=(kind,raw=encoded,allowed=true)=>sender.send({token:raw,payload:{...payload,kind},beforeSend:async()=>allowed});
  assert.equal((await send('payment')).status,'cancelled');
  assert.equal((await send('chat','wowchat:short')).status,'failed');
  assert.equal((await send('chat','wowchat:'+encoded)).status,'failed');
  assert.equal((await send('chat',encoded,false)).status,'cancelled');
  for(const kind of ['chat','call','call.cancel','call.missed','test'])assert.equal((await send(kind)).status,'sent');
  assert.equal(requests.length,5);
  for(const msg of requests){
    assert.equal(msg.token,token);
    assert.equal(msg.android.restricted_package_name,'tr.com.wowfurniture.wowchat');
  }
});

test('WOW Management restricts FCM to its own package and company events after a fresh grant check',async()=>{
  const requests=[];
  const sender=createAndroidFcm({serviceAccount:JSON.stringify(credential),now:()=>clock,fetch:async(url,request)=>{
    if(url.includes('oauth2'))return Response.json({access_token:'fixture',token_type:'Bearer',expires_in:3600});
    requests.push(JSON.parse(request.body).message);
    return Response.json({name:'projects/'+project+'/messages/fixture'});
  }});
  const prefix='wowmanagement:',encoded=fcmToken(normalizeFcmSubscription({transport:'fcm',token:prefix+token}).endpoint);
  const send=(kind,raw=encoded,allowed=true)=>sender.send({token:raw,payload:{...payload,kind,route:'worker-devices'},previewKey:Buffer.alloc(16,5).toString('base64url'),beforeSend:async()=>allowed});
  for(const other of ['operations','support.ticket','owner.approval','unknown','chat','call','call.cancel','call.missed']){
    const blocked=await send(other);
    assert.equal(blocked.status,'cancelled');
    assert.equal(blocked.errorCode,'OUTSIDE_MANAGEMENT');
  }
  for(const bad of [prefix+'short',prefix+encoded,'wowchat:'+encoded,prefix+'wowchat:'+token,prefix+'a'.repeat(2035)])
    assert.equal((await send('test',bad)).status,'failed');
  assert.equal((await send('payment',encoded,false)).status,'cancelled');
  assert.equal(requests.length,0);
  for(const kind of ['test','payment','proforma','expense','receipt','device.request','workflow.task','workflow.notice'])
    assert.equal((await send(kind)).status,'sent');
  assert.equal(requests.length,8);
  for(const msg of requests){
    assert.equal(msg.token,token);
    assert.equal(msg.android.restricted_package_name,'tr.com.wowfurniture.wowmanagement');
    assert.equal(msg.android.priority,'HIGH');
    assert.equal(msg.notification,undefined);
    assert.equal(msg.data.bindingId,payload.bindingId);
  }
});
