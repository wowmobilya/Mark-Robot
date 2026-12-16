import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {createChatStatus} from '../supabase/functions/wow-chat-status/handler.mjs';

const base='https://example.test', origin='https://markrobot.wowfurniture.com.tr';
const sub=randomUUID(),sid=randomUUID(),id=randomUUID(),path='status/'+id+'.jpg';
const token='test.'+Buffer.from(JSON.stringify({sub,session_id:sid,role:'authenticated'})).toString('base64url')+'.test';
function fixture({user=sub,expired=false,committed=false,deny=false}={}){
  const log=[],fetcher=async(url,{headers,method,body})=>{
    const where=new URL(url).pathname;
    const value=typeof body==='string'?JSON.parse(body):body;
    log.push({where,headers,method,value});
    if(where==='/auth/v1/user')return Response.json({id:user});
    if(where.endsWith('/wow_chat_status_cleanup'))return Response.json({paths:[]});
    if(where.endsWith('/wow_chat_status')){
      if(deny)return Response.json({message:'ACCESS_DENIED'},{status:400});
      if(value.p_action==='media')return Response.json({path,expiresAt:new Date(Date.now()+(expired?-1000:125000)).toISOString(),mime:'image/jpeg'});
      if(value.p_action==='prepare')return Response.json({id,path,committed});
      return Response.json({id});
    }
    if(where.includes('/object/sign/'))return Response.json({signedURL:'/object/sign/wow-chat-status/'+path+'?token=mock'});
    return Response.json({});
  };
  const handle=createChatStatus({base,key:'fixture',fetcher});
  return {log,send:(input,extra={})=>handle(new Request(base,{method:'POST',
    body:input instanceof FormData?input:JSON.stringify(input),
    headers:{origin,authorization:'Bearer '+token,...(input instanceof FormData?{}:{'Content-Type':'application/json'}),...extra}}))};
}
test('status denies foreign origins, missing sessions and mismatched users before database work',async()=>{
  const {log,send}=fixture({user:randomUUID()});
  assert.equal((await send({},{origin:'https://foreign.test'})).status,403);
  assert.equal((await send({},{authorization:''})).status,401);
  assert.equal(log.length,0);
  assert.equal((await send({action:'chat.status.list'})).status,401);
  assert.equal(log.length,1);
});
test('each request uses the verified actor, session and allowed parameters only',async()=>{
  const {log,send}=fixture();
  for(const [action,fields] of [['view',{id}],['viewers',{id}],['settings',{}],['restrict',{id,canView:true,canPost:false}],['configure',{hours:48,staffPost:true,enabled:true}]]){
    const res=await send({action:'chat.status.'+action,...fields,userId:id,sessionId:id,workspaceId:id,path:'other'});
    assert.equal(res.status,200);
    assert.equal(res.headers.get('cache-control'),'no-store');
    assert.deepEqual(log.at(-1).value,{p_action:action,p_data:{...fields,userId:sub,sessionId:sid}});
  }
  assert.equal((await send({action:'chat.status.restrict',id,canView:false,canPost:true})).status,400);
  assert.equal((await send({action:'chat.status.configure',hours:169,staffPost:true,enabled:true})).status,400);
  assert.equal((await fixture({deny:true}).send({action:'chat.status.settings'})).status,403);
});
test('only published media gets a bounded link and authorization is checked first',async()=>{
  const {log,send}=fixture(),request={action:'chat.status.media',id};
  const res=await send(request);
  assert.equal((await res.json()).url,base+'/storage/v1/object/sign/wow-chat-status/'+path+'?token=mock');
  assert.equal(log.at(-1).value.expiresIn,90);
  const other=fixture({expired:true});
  assert.equal((await other.send(request)).status,403);
  assert.equal(other.log.length,2);
});
test('multipart data is checked and hashed before reserving, never overwrites media or replays a completed upload',async()=>{
  const {log,send}=fixture(),form=new FormData(),data=new Uint8Array(24);
  form.set('requestId',randomUUID());form.set('caption','مراجعة');form.set('category','work');
  const attach=()=>form.set('file',new Blob([data],{type:'image/jpeg'}),'photo.jpg');
  attach();
  assert.equal((await send(form)).status,400);
  assert.equal(log.length,1);
  data.set([255,216,255]);attach();
  assert.deepEqual(await (await send(form)).json(),{ok:true,id});
  assert.equal(log[2].value.p_data.sha256,createHash('sha256').update(data).digest('hex'));
  assert.equal(log[3].where,'/storage/v1/object/wow-chat-status/'+path);
  assert.equal(log[3].headers['x-upsert'],'false');
  assert.equal(log[4].value.p_action,'commit');
  const retry=fixture({committed:true});
  assert.deepEqual(await (await retry.send(form)).json(),{ok:true,id});
  assert.equal(retry.log.length,2);
});
