import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectPage} from '../supabase/functions/wow-cloud/modules/delta.mjs';
import {createFilesActions} from '../supabase/functions/wow-cloud/modules/files.mjs';
import {createGalleryActions} from '../supabase/functions/wow-cloud/modules/gallery.mjs';
import {createFinanceActions} from '../supabase/functions/wow-cloud/modules/finance.mjs';
import delta from '../modules/platform/delta.js';

const encode=value=>Buffer.byteLength(JSON.stringify(value));
const page={hasMore:true,extra:'private',items:Array.from({length:100},(_,i)=>({
  productId:i%2?'1':1,collection:'مفروشات',name:'منتج '+i,badge:'',stock:10,priceMinor:9000,
  specs:{height:720,depth:420},description:'Detailed specifications for an authorized item '+i
}))};
const opt={_pageBlocks:delta.pageBlocks},actor={userId:crypto.randomUUID(),sessionId:crypto.randomUUID()};
test('block sync preserves order and id types, drops removed metadata and retries a stale base',async t=>{
  assert.equal(await projectPage(page,{}),page);
  assert.deepEqual(await projectPage({items:[]},opt),{items:[]});
  const old=await projectPage(page,opt),body={...opt,_known:old._deltaState};
  const unchanged=await projectPage(page,body);
  assert.equal(delta.applyDelta(old,unchanged),old);
  const next=structuredClone(page);next.items[37].stock=2;
  const patch=await projectPage(next,body);
  assert.deepEqual(Object.keys(patch._delta.changed),['4']);
  const patched=delta.applyDelta(old,patch);
  assert.deepEqual(patched,await projectPage(next,opt));
  const shortened={items:next.items.slice(0,97),hasMore:false};
  const remove=await projectPage(shortened,{...opt,_known:patched._deltaState});
  assert.deepEqual(delta.applyDelta(patched,remove),await projectPage(shortened,opt));
  assert.throws(()=>delta.applyDelta(old,remove),/STALE_DELTA/);
  assert.throws(()=>delta.applyDelta(old,{...patch,_delta:{...patch._delta,changed:{}}}),/STALE_DELTA/);
  await assert.rejects(projectPage(page,{...opt,_known:{...body._known,width:9}}),e=>e.code==='INVALID_DELTA');
  const full=encode(next),changed=encode(body)+encode(patch),same=encode(body)+encode(unchanged);
  t.diagnostic(JSON.stringify({full,changed,same}));
  assert(changed<full/3&&same<full/8);
});
test('gallery and finance validate a fresh authorized page even when the caller claims it is unchanged',async()=>{
  for(const [factory,action,filter] of [[createGalleryActions,'gallery.snapshot',{manage:false}],[createFinanceActions,'finance.list',{tab:'boxes'}]]){
    let calls=0;
    const actions=factory({moduleRpc:async(_,route,input)=>{
      assert.equal(route,action);assert.equal(input.userId,actor.userId);
      assert.equal('_known' in input,false);assert.equal('_pageBlocks' in input,false);
      if(++calls===3)throw Error('ACCESS_DENIED');
      return page;
    }});
    const body={...opt,...filter,limit:100,offset:0};
    const first=await actions[action]({actor,body});
    body._known=first._deltaState;
    assert.equal((await actions[action]({actor,body}))._delta.unchanged,true);
    await assert.rejects(actions[action]({actor,body}),/ACCESS_DENIED/);
  }
});
test('file deletion leaves cleanup to the runtime only after metadata acknowledgement',async()=>{
  let finish,work;const calls=[];
  const actions=createFilesActions({moduleRpc:async(_,route)=>{
    calls.push(route);
    if(route==='gc')return new Promise(resolve=>{finish=resolve;});
    return {ok:true};
  },storage:{remove(){}},background:promise=>{work=promise;}});
  assert.deepEqual(await actions['files.delete']({actor,body:{ids:[crypto.randomUUID()]}}),{ok:true});
  assert.deepEqual(calls,['delete','gc']);finish({objects:[]});await work;
});
