import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createFinanceActions,validateFinanceAction} from '../supabase/functions/wow-cloud/modules/finance.mjs';
import {createHandler} from '../supabase/functions/wow-cloud/core.mjs';

test('Self production accepts the active identity and rejects caller pricing, account selection and ambiguous quantities', async () => {
  const actor={userId:randomUUID(),sessionId:randomUUID()};
  const calls=[];
  const api=createFinanceActions({moduleRpc:async(...args)=>{calls.push(args);return {enabled:true};}});
  const action='workerPiecework.record';
  const params={app:'chat',version:randomUUID(),day:'2026-12-31',commandId:randomUUID(),quantity:11,note:'  خزانة  '};
  const send=body=>api[action]({body,actor});
  for(const extra of [{quantity:0},{quantity:1.5},{quantity:'3'},{quantity:1000000},{app:'platform'},{userId:randomUUID()},
    {teamLeaderId:randomUUID()},{accountId:randomUUID()},{sessionId:randomUUID()},{employee:randomUUID()},{unit:'5'},{value:'15'},{rate:'20'},{selfPiecework:'paint'},
    {day:'2026-02-29'},{note:'x'.repeat(501)},{version:1},{commandId:''}]){
    await assert.rejects(send({...params,...extra}),{code:'INVALID_FINANCE_INPUT'});
  }
  assert.equal(calls.length,0);
  await send({...params,action});
  assert.deepEqual(calls[0],['wow_finance_service',action,{...params,...actor,note:'خزانة'}]);
  for(const app of ['chat','showroom','accounting','mark']){
    await api['workerPiecework.summary']({body:{app},actor});
    assert.deepEqual(calls.at(-1)[2],{app,...actor});
  }
  await assert.rejects(api['workerPiecework.summary']({body:{app:'chat',employee:randomUUID()},actor}));
  await assert.rejects(api['finance.restore']({body:{commandId:randomUUID(),scope:'payroll',workspace:randomUUID(),preview:true,commands:[{action,data:params}]},actor}));
  const origin='https://example.invalid';
  const handler=createHandler({origins:[origin],moduleActions:api});
  const response=await handler(new Request(origin,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,...params})}));
  assert.equal(response.status,401);
  assert.equal(calls.length,5);
});

test('Payroll section grants are explicit, preserve old profiles, and remove the exact assigned staff once',()=>{
  const commandId=randomUUID(),id=randomUUID();
  const base={name:'A',rate:'4.25',currency:'TRY',model:'piece',rewardAccountId:randomUUID()};
  const make=extra=>validateFinanceAction('payroll.employee',{commandId,id,profile:{...base,...extra}}).profile;
  assert.ok(!Object.hasOwn(make({}),'selfPiecework'));
  assert.equal(make({selfPiecework:null}).selfPiecework,null);
  for(const selfPiecework of ['cnc','paint'])assert.equal(make({selfPiecework}).selfPiecework,selfPiecework);
  const section={selfPiecework:'custom',sectionName:'نجارة',unitName:'باب'};
  assert.equal(make(section).unitName,'باب');
  for(const bad of [{unitName:''},{sectionName:' '},{selfPiecework:'other'},{model:'daily'},{rate:'0'},{rate:'1.234'}])assert.throws(()=>make({...section,...bad}));
  const remove=employees=>validateFinanceAction('payroll.removeSection',{commandId,employees,...section});
  assert.deepEqual(remove([{id,version:4}]),{commandId,employees:[{id,version:4}],...section});
  for(const group of [[],[{id,version:0}],[{id,version:1},{id,version:2}],[null]])assert.throws(()=>remove(group));
});

test('Worker pictures are signed only after tenant ownership, projection and path checks',async()=>{
  const workspaceId=randomUUID(),actor={userId:randomUUID(),sessionId:randomUUID()};
  const path=workspaceId+'/'+('a'.repeat(64))+'/'+('b'.repeat(64))+'.webp';
  let image=path,signed=0;
  const base={id:44,name:'لوحة',materials:['ورنيش'],productVersion:randomUUID()};
  const api=createFinanceActions({moduleRpc:async(_,action,b)=>{
    if(action==='workerPiecework.products'){
      assert.equal(b.offset,0);assert.equal(b.search,'لوح');
      return {items:[{id:44,name:base.name,barcode:'123',supplier:'private',price:'15'}],more:false};
    }
    assert.equal(b.productId,44);
    return {...base,image,workspaceId,price:'secret'};
  },storage:{ownsWorkspaceObject:(w,p)=>w===workspaceId&&p.startsWith(w+'/'),sign:async(p,seconds)=>{
    signed++;assert.equal(p,path);assert.equal(seconds,60);return 'https://example.invalid/photo';
  }}});
  const get=()=>api['workerPiecework.product']({actor,body:{app:'chat',productId:44}});
  assert.deepEqual(await api['workerPiecework.products']({actor,body:{app:'chat',search:'لوح'}}),
    {items:[{id:44,name:base.name,barcode:'123'}],more:false});
  assert.deepEqual(await get(),{...base,image:'https://example.invalid/photo'});
  for(image of [null,'https://unrelated.invalid/1.jpg',path.replace(workspaceId,randomUUID()),'data:image/svg+xml;base64,AAAA',path+'.svg']){
    assert.deepEqual(await get(),{...base,image:null});
  }
  assert.equal(signed,1);
});

test('Per-piece usage stays decimal and submitted work cannot forge totals, labels or visibility',async()=>{
  const body={app:'accounting',commandId:randomUUID(),quantity:12,version:randomUUID(),productId:12,productVersion:randomUUID(),
    day:'2026-12-19',note:'دفعة 1',materialsUsed:[{name:'دولغو',kgPerPiece:'0.125'},{name:'صون كات',kgPerPiece:'0.045'}],
    extraValues:[{label:'اللون',value:'كحلي'}]};
  const actor={userId:randomUUID(),sessionId:randomUUID()};
  const api=createFinanceActions({moduleRpc:async(name,action,input)=>input});
  const record=b=>api['workerPiecework.record']({body:b,actor});
  assert.deepEqual(await record(body),{...body,...actor});
  for(const change of [{productName:'spoof'},{productVersion:null},{materials:['name']},{materialsUsed:[]},
    {materialsUsed:[{name:'Dolgu',kgPerPiece:'0.1'},{name:' dolGU ',kgPerPiece:'0.1'}]},
    {materialsUsed:[{name:'لون',kgPerPiece:'1.5',totalKg:'9'}]},
    ...['0','1.0001','1e5','1000000','-1',0.5].map(kgPerPiece=>({materialsUsed:[{name:'لون',kgPerPiece}]})),
    {extraValues:[{label:'اللون',value:'x',type:'text'}]}]){
    await assert.rejects(record({...body,...change}),{code:'INVALID_FINANCE_INPUT'});
  }
  const fields={model:'required',photo:true,materials:'required',note:'optional',extra:[{label:'اللون',type:'text',required:true}]};
  const configure=f=>validateFinanceAction('payroll.sectionFields',{selfPiecework:'paint',fields:f,commandId:randomUUID(),employees:[{id:randomUUID(),version:1}]});
  assert.deepEqual(configure(fields).fields,fields);
  assert.equal(configure({...fields,model:'auto'}).fields.model,'auto');
  assert.throws(()=>configure({...fields,materials:'auto'}));
  for(const change of [{model:'hidden'},{photo:1},{extra:fields.extra.concat(fields.extra)},{note:'unknown'}])assert.throws(()=>configure({...fields,...change}));
});


test('Only a section member can be chosen and only a historical leader receipt replays as team production',async()=>{
  const leader=randomUUID(),worker=randomUUID(),actor={userId:randomUUID(),sessionId:randomUUID()};
  const fields={model:'optional',photo:true,materials:'optional',note:'optional',extra:[]};
  const base={selfPiecework:'cnc',fields,commandId:randomUUID(),employees:[{id:leader,version:2},{id:worker,version:3}]};
  const configure=values=>validateFinanceAction('payroll.sectionFields',{...base,...values});
  assert.ok(!Object.hasOwn(configure({}),'teamLeaderId'));
  for(const teamLeaderId of [leader,worker,null])assert.equal(configure({teamLeaderId}).teamLeaderId,teamLeaderId);
  for(const teamLeaderId of ['',false,undefined,randomUUID(),[leader]])assert.throws(()=>configure({teamLeaderId}));
  const api=createFinanceActions({moduleRpc:async(_,action,data)=>data});
  const item={id:randomUUID(),kind:'piece',employee:leader,day:'2026-12-19',quantity:'5',selfPiecework:'cnc',teamLeaderId:leader};
  const row={commandId:randomUUID(),rows:[item]};
  assert.ok(!Object.hasOwn(validateFinanceAction('payroll.attendance',row).rows[0],'teamLeaderId'));
  const restore=()=>api['finance.restore']({actor,body:{commandId:randomUUID(),scope:'payroll',workspace:randomUUID(),preview:true,
    commands:[{action:'payroll.attendance',data:row}]}});
  assert.equal((await restore()).commands[0].data.rows[0].teamLeaderId,leader);
  item.employee=worker;
  await assert.rejects(restore(),{code:'INVALID_FINANCE_INPUT'});
});
