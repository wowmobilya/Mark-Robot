import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
const source=await readFile(new URL('../modules/platform/push/wow-push-chat.js',import.meta.url),'utf8');
function fixture(messageId='6',{message,locale='en',waitForFeed}={}){
  const roomId=randomUUID(),requests=[],revoked=[];
  const doc={createElement(tag){return {tag,ownerDocument:doc,children:[],style:{},setAttribute(){},remove(){this.removed=true;},append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;}};}};
  const env={AbortController,crypto:{randomUUID},clearTimeout,setTimeout,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:v=>revoked.push(v)},WFFileCore:{downloadBlob:async()=>new Blob([],{type:'image/png'})}};
  vm.runInNewContext(source,env);
  let session={authenticated:true,userId:randomUUID(),workspaceId:randomUUID(),sessionVersion:1},fail=false;
  const api={getSession:()=>session,can:()=>true,locale:()=>locale,async request(name,data){
    requests.push([name,data]);if(fail)throw Error();
    if(name==='chat.feed'){
      if(waitForFeed)await waitForFeed();
      const target={id:messageId,roomId};
      return {messages:[message?message(target):{...target,text:'',asset:{kind:'image'}}]};
    }
    if(name==='chat.asset')return {};return {id:'7'};
  }};
  const host=doc.createElement('li'), control=env.WFPushChat.mount(host,{kind:'chat',params:{roomId,messageId}},api);
  const [view,result,status,form]=host.children[0].children;
  return {roomId,view,result,status,form,requests,revoked,control,logout:()=>{session={};},switchAccount:()=>{session={...session,userId:randomUUID()};},fail:v=>{fail=v;}};
}
test('notification reply retries the same operation and waits for server confirmation',async()=>{
  const f=fixture(),field=f.form.children[0],event={preventDefault(){}};field.value='reply';f.fail(true);
  await f.form.onsubmit(event);assert.equal(field.value,'reply');assert.equal(f.status.textContent,'Could not send reply');
  f.fail(false);await f.form.onsubmit(event);assert.equal(field.value,'');assert.equal(f.status.textContent,'Reply sent');
  assert.equal(f.requests[0][1].requestId,f.requests[1][1].requestId);
  assert.equal(f.requests[1][1].roomId,f.roomId);assert.equal(f.requests[1][1].replyId,'6');assert.equal(f.requests[1][1].draftRevision,null,'replying from the notification cannot clear the composer draft');
  field.value='another';f.logout();await f.form.onsubmit(event);assert.equal(f.requests.length,2);
});
test('preview obtains authorized message and attachment on demand and revokes blob URL',async()=>{
  const f=fixture();assert.equal(f.requests.length,0);await f.view.onclick();
  assert.deepEqual(f.requests.map(r=>r[0]),['chat.feed','chat.asset']);assert.equal(f.result.children.at(-1).src,'blob:test');
  f.control.dispose();assert.deepEqual(f.revoked,['blob:test']);
  const other=fixture();other.logout();await other.view.onclick();assert.equal(other.requests.length,0);
});

test('notification preview accepts the maximum PostgreSQL message ID without overflowing the before cursor',async()=>{
  const f=fixture('9223372036854775807');await f.view.onclick();
  assert.equal(f.requests[0][1].before,null);
  assert.equal(f.requests[1][1].messageId,'9223372036854775807');f.control.dispose();
});

test('available and unavailable production notifications show the same localized message without reading private fields',async()=>{
  const copy=new Map();
  for(const locale of ['ar','en','tr','fr','ru']){
    const previews=[];
    for(const available of [true,false]){
      const reads=[];
      const f=fixture('6',{locale,message:target=>{
        const production=new Proxy({available,lines:['private model']},{get(_value,key){reads.push(key);throw Error('private production metadata');}});
        return {...target,production,get text(){reads.push('text');throw Error('private caption');},
          get asset(){reads.push('asset');throw Error('private media');}};
      }});
      await f.view.onclick();
      assert.deepEqual(reads,[]);
      assert.deepEqual(f.requests.map(r=>r[0]),['chat.feed']);
      assert.equal(f.view.hidden,true);assert.equal(f.result.children.length,1);
      previews.push(f.result.children[0].textContent);f.control.dispose();
    }
    assert.ok(previews[0]);assert.equal(previews[0],previews[1]);copy.set(locale,previews[0]);
  }
  assert.equal(new Set(copy.values()).size,5);
  assert.match(copy.get('en'),/open the conversation/i);
});

test('ordinary text previews are visible and a delayed preview cannot render after an account switch',async()=>{
  const ordinary=fixture('6',{message:target=>({...target,text:'Delivery confirmed'})});
  await ordinary.view.onclick();
  assert.equal(ordinary.result.children[0].textContent,'Delivery confirmed');ordinary.control.dispose();
  let release;
  const pending=fixture('6',{waitForFeed:()=>new Promise(resolve=>{release=resolve;}),
    message:target=>({...target,text:'Former account caption',production:{available:true}})});
  const reading=pending.view.onclick();pending.switchAccount();release();await reading;
  assert.equal(pending.result.children.length,0);
  pending.form.children[0].value='Do not send';
  await pending.form.onsubmit({preventDefault(){}});
  assert.deepEqual(pending.requests.map(r=>r[0]),['chat.feed']);pending.control.dispose();
});
