import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createChatActions,turnConfiguration} from '../supabase/functions/wow-cloud/modules/chat.mjs';

test('only an active joined caller receives transient Cloudflare relay credentials',async()=>{
  const actor={userId:randomUUID(),sessionId:randomUUID()},body={callId:randomUUID()};
  const voiceTurn={cloudflareKeyId:randomBytes(16).toString('hex'),cloudflareToken:randomBytes(32).toString('hex')};
  let invited=true,requests=0;
  const moduleRpc=async()=>({status:'active',participants:[{id:actor.userId,status:invited?'invited':'joined'}]});
  const relayUrls=['turn:turn.cloudflare.com:3478?transport=udp','turns:turn.cloudflare.com:443?transport=tcp'];
  const fetchImpl=async(url,options)=>{
    requests++;
    assert.equal(url,'https://rtc.live.cloudflare.com/v1/turn/keys/'+voiceTurn.cloudflareKeyId+'/credentials/generate-ice-servers');
    assert.equal(options.headers.Authorization,'Bearer '+voiceTurn.cloudflareToken);
    assert.equal(options.redirect,'error');
    assert.equal(JSON.parse(options.body).ttl,7200);
    return Response.json({iceServers:[{urls:['stun:stun.cloudflare.com:3478']},
      {urls:[...relayUrls,'turn:turn.cloudflare.com:53?transport=udp'],username:'session-user',credential:'session-secret'}]});
  };
  const relayEnabled=async()=>true;
  const ice=createChatActions({moduleRpc,storage:{},voiceTurn,fetchImpl,relayEnabled})['chat.call.ice'];
  assert.equal(turnConfiguration(voiceTurn).configured,true);
  await assert.rejects(ice({actor,body}));
  assert.equal(requests,0);
  invited=false;
  const off=createChatActions({moduleRpc,storage:{},voiceTurn,fetchImpl})['chat.call.ice'];
  assert.equal((await off({actor,body})).relayReady,false);
  assert.equal(requests,0);
  const result=await ice({actor,body});
  assert.equal(requests,1);
  assert.equal(result.relayReady,true);
  assert.equal(result.relayProvider,'cloudflare');assert.equal(result.iceTransportPolicy,'all');
  assert.deepEqual(result.iceServers[1],{urls:relayUrls,username:'session-user',credential:'session-secret'});
  assert.ok(!JSON.stringify(result).includes(voiceTurn.cloudflareToken));
  for(const fetchImpl of [async()=>new Response(null,{status:403}),async()=>{throw Error('timeout');},async()=>Response.json({})]){
    const fallback=await createChatActions({moduleRpc,storage:{},voiceTurn,fetchImpl,relayEnabled})['chat.call.ice']({actor,body});
    assert.equal(fallback.relayReady,false);
    assert.equal(fallback.iceServers.length,1);
    assert.equal(fallback.expiresIn,0);
  }
});

test('configured coturn is the exclusive relay even when a managed key is available',async()=>{
  const actor={userId:randomUUID(),sessionId:randomUUID()},body={callId:randomUUID()};
  const urls='turn:relay.example:3478?transport=udp,turns:relay.example:5349?transport=tcp';
  const voiceTurn={urls,secret:randomBytes(32).toString('hex'),
    cloudflareKeyId:randomBytes(16).toString('hex'),cloudflareToken:randomBytes(32).toString('hex')};
  let managedChecks=0,managedRequests=0;
  const ice=createChatActions({moduleRpc:async()=>({status:'active',participants:[{id:actor.userId,status:'joined'}]}),storage:{},voiceTurn,
    relayEnabled:async()=>{managedChecks++;return true;},fetchImpl:async()=>{managedRequests++;return Response.json({});}})['chat.call.ice'];
  const result=await ice({actor,body});
  assert.equal(managedChecks,0);assert.equal(managedRequests,0);
  assert.equal(result.relayReady,true);assert.equal(result.relayProvider,'coturn');assert.equal(result.iceTransportPolicy,'relay');
  assert.equal(result.iceServers.length,1);assert.deepEqual(result.iceServers[0].urls,urls.split(','));
  assert.equal(result.expiresIn,7200);
});

test('the authenticated call snapshot alone selects an anonymous analytics tag',async()=>{
 const actor={userId:randomUUID(),sessionId:randomUUID()},body={callId:randomUUID(),kind:'video',customIdentifier:'ignored'};
 const voiceTurn={cloudflareKeyId:randomBytes(16).toString('hex'),cloudflareToken:randomBytes(32).toString('hex')};
 for(const kind of ['audio','video',undefined,'unexpected']){
  let sent;
  const moduleRpc=async()=>({kind,status:'active',participants:[{id:actor.userId,status:'joined'}]});
  const ice=createChatActions({moduleRpc,storage:{},voiceTurn,relayEnabled:async()=>true,
    fetchImpl:async(_,init)=>{sent=JSON.parse(init.body);return Response.json({iceServers:[]});}})['chat.call.ice'];
  await ice({actor,body});
  assert.deepEqual(sent,kind==='audio'||kind==='video'?{ttl:7200,customIdentifier:'wow_'+kind}:{ttl:7200});
 }
});
