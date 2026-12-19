'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const assets=['modules/platform/offline/store.js','modules/platform/offline/grant.js','modules/finance/production-sync.js'];
async function setup(ctx){
  const page=await ctx.newPage();
  await page.goto('https://worker.invalid');
  for(const f of assets)await page.addScriptTag({path:path.resolve(__dirname,'..',f)});
  await page.evaluate(()=>{
    const id=()=>crypto.randomUUID();
    const actor={id:'5af2308b-5200-423f-9cac-de2b45f39271',sessionVersion:1,status:'active',role:'custom',permissions:[]};
    let account={authenticated:true,currentAccount:actor,userId:actor.id,workspaceId:'517d0904-4a00-476f-a154-66b253af9d99',mode:'remote',lastVerifiedAt:Date.now()};
    const client={getSnapshot:()=>account,getConfig:()=>({endpoint:'https://worker.invalid/fixture'}),
      request:async(a,b,o)=>{
        o.assertAuthorized();
        const reply=await mock(a.split('.')[1],b);
        if(reply.error)throw Object.assign(Error(reply.error),{code:reply.error,status:reply.status});
        return reply;
      }};
    window.WFAccountAccess={appAllowed:()=>true,service:client};
    const db=WFModuleStore.create();
    window.use=(app='chat',store=db)=>{
      window.stopWork?.abort();window.stopWork=new AbortController();
      window.sync=WFProductionSync.open({app,client,isCurrent:()=>true,signal:stopWork.signal,store});
      if(!sync)throw Error('no adapter');
    };
    window.swap=()=>{
      const next=id();
      account={...account,userId:next,currentAccount:{...actor,id:next}};
      use();
    };
    window.full=()=>use('chat',{...db,workCommit(){throw new DOMException('full','QuotaExceededError');}});
    window.request=(m,b={},o={})=>sync.request('workerPiecework.'+m,b,o);
    window.production=async(n,commandId=id())=>{
      const {version,rate,currency}=await request('summary');
      return request('record',{commandId,quantity:n,version,day:'2026-12-19',note:'Private notes 57'},{productionPreview:{quantity:n,rate,currency}});
    };
    window.enter=async(kind,amount,prev=null,employeeId='370e35e0-e1a9-4259-88b6-86fe68fe6785')=>{
      const period='2026-12',day=period+'-19';
      const v=await request('team',{period,employeeId}),member=v.members.find(m=>m.id===employeeId),commandId=id();
      const terms=kind==='earn'?{quantity:2}:kind==='rate'?{rate:amount,model:'piece'}:{amount};
      const row={...terms,id:commandId,kind,day,employeeId,rate:'2.50',model:'piece'};
      return request('teamRecord',{kind,employeeId,day,period,version:v.version,note:'',commandId,...terms},
        {teamPreview:{row,member:{...member,lastCommandId:prev||member.lastCommandId},leaderId:v.leaderId,scopeVersion:v.scopeVersion,currency:v.currency}});
    };
    window.sealed=async()=>{
      const db=await new Promise((res,rej)=>{const op=indexedDB.open('MarkRobotPrivateModules_v1');op.onsuccess=()=>res(op.result);op.onerror=rej;});
      try{
        const results=await Promise.all(['bindings','content'].map(store=>new Promise((res,rej)=>{
          const req=db.transaction(store).objectStore(store).getAll();req.onsuccess=()=>res(req.result);req.onerror=rej;
        })));
        return !/Private notes 57|worker-948|blue varnish/.test(JSON.stringify(results))&&
          results[0].some(r=>r.value?.ciphertext instanceof ArrayBuffer&&r.size>0);
      }finally{db.close();}
    };
    use();
  });
  return page;
}
const {randomUUID:id}=require('node:crypto');
function server(){
  const leaderId=id();
  const member={id:'370e35e0-e1a9-4259-88b6-86fe68fe6785',name:'worker-948',model:null,rate:null,lastCommandId:null,active:true};
  const team={version:id(),scopeVersion:id(),period:'2026-12',leaderId,currency:'TRY',readOnly:false,members:[member],items:[]};
  const data={version:id(),enabled:true,offlineVersion:id(),captureDay:'2026-12-19',productsAvailable:true,fields:{model:'required'},
    rate:'2.50',currency:'TRY',items:[],teamLeaderId:leaderId};
  const product={id:58,name:'blue varnish',barcode:'A-988',productVersion:id(),image:null,materials:['Primer']};
  const requests=[],sent=new Map(),cases={drop:null,fail:null,removed:false};
  return {requests,sent,cases,data,team,respond:async(m,b)=>{
    if(cases.fail)return {error:cases.fail,status:cases.fail==='ACCESS_DENIED'?403:503};
    if(m==='summary')return data;
    if(m==='products')return {items:[{id:58,name:product.name,barcode:product.barcode}],more:false};
    if(m==='product')return product;
    if(m==='team'){
      if(cases.removed&&b.employeeId)return {error:'ACCESS_DENIED',status:403};
      return {...team,members:cases.removed?[]:team.members,items:b.employeeId?team.items:[],offlineItems:b.employeeId?null:team.items};
    }
    requests.push(b);
    const prev=sent.get(b.commandId);
    if(prev){assert.deepEqual(prev.body,b);return prev.result;}
    let result={id:b.commandId};
    if(m==='teamRecord'){
      assert.equal(team.version,b.version);
      team.version=id();member.lastCommandId=b.commandId;
      if(b.kind==='rate')Object.assign(member,{rate:b.rate,model:b.model});
      team.items.unshift({...result,...b,amount:b.amount||'0.00',voided:false});
    }else{
      assert.equal(m,'record');assert.equal(b.version,data.offlineVersion);
      result={...result,day:b.day,quantity:b.quantity,unit:'2.50',value:'5.00'};data.items.unshift(result);
    }
    sent.set(b.commandId,{body:b,result});
    if(cases.drop===m){cases.drop=null;return {error:'NETWORK',status:0};}
    return result;
  }};
}
for(const engine of [chromium,webkit])test(engine.name()+' encrypted production journal',async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  async function open(t){
    const ctx=await browser.newContext();t.after(()=>ctx.close());
    await ctx.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><title>Workshop</title>'}));
    const api=server();
    await ctx.exposeFunction('mock',api.respond);
    const page=await setup(ctx);
    await page.evaluate(async()=>{await request('summary');await request('team',{period:'2026-12'});});
    return {ctx,api,page};
  }
  await t.test('sealed, account and app isolation, no phantom save on quota failure, model search offline',async t=>{
    const {ctx,api,page}=await open(t);
    await page.evaluate(async()=>{await request('products',{search:'',offset:0},{prepare:true});await request('product',{productId:58},{prepare:true});});
    await ctx.setOffline(true);
    const photo=await page.evaluate(async()=>{
      const hits=await request('products',{search:'988',offset:0}),p=await request('product',{productId:hits.items[0].id});
      return [hits.items[0].name,p.materials,p._offline.cached];
    });
    assert.deepEqual(photo,['blue varnish',['Primer'],true]);
    assert.equal(await page.evaluate(async()=>{await production(2);return sealed();}),true);
    assert.equal(await page.evaluate(async()=>{full();try{await production(3);}catch(e){return e.code;}}),'OFFLINE_STORAGE');
    assert.deepEqual(await page.evaluate(async()=>{
      use();const n=(await request('summary'))._offline.pending.length;const result=[n];
      for(const switchAccount of [()=>use('accounting'),swap]){
        switchAccount();try{await request('summary');}catch(e){result.push(e.code);}
      }
      return result;
    }),[1,'OFFLINE_MISSING','OFFLINE_MISSING']);
    assert.equal(api.sent.size,0);
  });
  await t.test('drop after commit, durable FIFO rate then earning and payment, multiple flush triggers',async t=>{
    const {ctx,api,page}=await open(t);await ctx.setOffline(true);
    await page.evaluate(async()=>{
      await enter('rate','2.50');await enter('earn');await enter('payment','3.42');await production(2);
    });
    await page.close();
    api.cases.drop='teamRecord';
    const again=await setup(ctx);
    await ctx.setOffline(false);
    await again.evaluate(async()=>{await Promise.all([sync.flush(),sync.flush()]);await sync.flush();});
    assert.deepEqual([...api.sent.values()].map(x=>x.body.kind||'production'),['rate','earn','payment','production']);
    assert.equal(api.requests.length,4);
    assert.deepEqual(await again.evaluate(async()=>[(await request('summary'))._offline.pending.length,
      (await request('team',{period:'2026-12'}))._offline.pending.length]),[0,0]);
  });
  await t.test('two offline views cannot double a day, a month or a cancellation, separate pieces stay additive',async t=>{
    const {ctx,page}=await open(t);
    const other=await setup(ctx);
    await ctx.setOffline(true);
    const write=(tab,kind,model,day,targetId)=>tab.evaluate(async({kind,model,day,targetId})=>{
      const employeeId='370e35e0-e1a9-4259-88b6-86fe68fe6785',period='2026-12';
      const v=await request('team',{period,employeeId}),member=v.members[0],commandId=crypto.randomUUID();
      const args=kind==='void'?{targetId}:{quantity:1};
      const row={id:commandId,kind,employeeId,day,rate:'2.50',model,amount:'2.50',...args};
      try{
        const result=await request('teamRecord',{employeeId,period,day,kind,commandId,version:v.version,note:'',...args},
          {teamPreview:{row,member,leaderId:v.leaderId,scopeVersion:v.scopeVersion,currency:v.currency}});
        return result.id;
      }catch(e){return e.code;}
    },{kind,model,day:'2026-12-'+day,targetId});
    for(const model of ['daily','monthly','piece']){
      const results=await Promise.all([write(page,'earn',model,'12'),write(other,'earn',model,model==='monthly'?'13':'12')]);
      assert.equal(results.filter(x=>x==='CONFLICT').length,model==='piece'?0:1);
      if(model==='daily'){
        const first=results.find(x=>x!=='CONFLICT');
        assert.notEqual(await write(page,'earn',model,'13'),'CONFLICT');
        assert.notEqual(await write(other,'void',model,'12',first),'CONFLICT');
        assert.equal(await write(page,'void',model,'12',first),'CONFLICT');
        assert.notEqual(await write(page,'earn',model,'12'),'CONFLICT');
      }
    }
    assert.equal(await page.evaluate(async()=>(await request('team',{period:'2026-12'}))._offline.pending.length),7);
  });
  await t.test('stale settlement does not use a newer balance and confirmed retries report a posted receipt',async t=>{
    const {ctx,api,page}=await open(t);await ctx.setOffline(true);
    const result=await page.evaluate(async()=>{
      const period='2026-12',employeeId='370e35e0-e1a9-4259-88b6-86fe68fe6785';
      const v=await request('team',{period,employeeId}),member=v.members[0],commandId=crypto.randomUUID();
      const command={kind:'payment',amount:'10.00',day:'2026-12-19',period,employeeId,version:v.version,commandId,note:''};
      const teamPreview={seenCommandId:null,row:{...command,id:commandId},member,leaderId:v.leaderId,scopeVersion:v.scopeVersion,currency:v.currency};
      window.settle=(amount=command.amount)=>request('teamRecord',{...command,amount},{teamPreview});
      const earlier=await enter('advance','3.50');
      try{await settle();return 'duplicate';}catch(e){
        teamPreview.seenCommandId=earlier.id;
        const first=await settle();
        return [e.code,first.queued,first.id];
      }
    });
    assert.equal(result[0],'CONFLICT');assert.equal(result[1],true);
    await ctx.setOffline(false);await page.evaluate(()=>sync.flush());
    assert.deepEqual(await page.evaluate(()=>settle()),{id:result[2]});
    assert.equal(await page.evaluate(()=>settle('11.00').catch(e=>e.code)),'IDEMPOTENCY_MISMATCH');
    assert.equal(api.sent.size,2);assert.equal(api.requests.length,2);
  });
  await t.test('lost receipt outside 30-row window replays the identical command, failed connection survives',async t=>{
    const {ctx,api,page}=await open(t);await ctx.setOffline(true);
    await page.evaluate(()=>production(2));api.cases.drop='record';await ctx.setOffline(false);
    await page.evaluate(()=>sync.flush());api.data.items=[];api.cases.fail='NETWORK';
    await page.evaluate(()=>sync.flush());api.cases.fail=null;
    await page.evaluate(()=>sync.flush());
    assert.equal(api.requests.length,2);assert.deepEqual(api.requests[0],api.requests[1]);assert.equal(api.sent.size,1);
  });
  for(const mode of ['relink','removed','rate changed'])await t.test(mode+' holds linked work for review but releases independent entry',async t=>{
    const {ctx,api,page}=await open(t);await ctx.setOffline(true);
    const cid=await page.evaluate(async()=>{const first=await enter('payment','1.30');await enter('advance','1.11');await production(2);return first.id;});
    assert.equal(await page.evaluate(cid=>sync.discard(cid),cid),false);
    if(mode==='removed')api.cases.removed=true;
    if(mode==='relink')api.team.scopeVersion=id();
    if(mode==='rate changed')api.team.members[0].lastCommandId=id();
    api.team.version=id();
    await ctx.setOffline(false);await page.evaluate(()=>sync.flush());
    assert.equal(api.sent.size,1);assert.equal(api.requests[0].quantity,2);
    assert.deepEqual(await page.evaluate(async()=>(await request('team',{period:'2026-12'}))._offline.pending.map(r=>r.state)),['review','review']);
    assert.equal(await page.evaluate(cid=>sync.discard(cid),cid),true);
  });
  await t.test('concurrent pages cannot overwrite each other and authorization errors never serve a cache',async t=>{
    const {ctx,page,api}=await open(t);await ctx.setOffline(true);
    const other=await setup(ctx);
    await Promise.all([page.evaluate(()=>production(2)),other.evaluate(()=>production(3))]);
    assert.equal(await other.evaluate(async()=>(await request('summary'))._offline.pending.length),2);
    await page.close();await ctx.setOffline(false);await other.evaluate(()=>sync.flush());assert.equal(api.sent.size,2);
    api.cases.fail='ACCESS_DENIED';
    assert.equal(await other.evaluate(async()=>{try{await request('summary');}catch(e){return e.code;}}),'ACCESS_DENIED');
    await ctx.setOffline(true);
    assert.equal(await other.evaluate(async()=>{try{await request('summary');}catch(e){return e.code;}}),'OFFLINE_MISSING');
  });
});
