'use strict';
// Exercise the worker UI with an isolated transport contract. Its queue is intentionally
// inspected and restored by the fixture, independent of the IndexedDB transport tests.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const base=path.resolve(process.env.PIECEWORK_ASSETS||path.join(__dirname,'..'));
async function mount(page,previous=null,missing=false){
  await page.goto('https://production.invalid/');
  for(const file of ['ui-identity.css','modules/finance/piecework-worker.css'])await page.addStyleTag({path:path.join(base,file)});
  for(const file of ['core','piecework-worker'])await page.addScriptTag({path:path.join(base,'modules/finance/'+file+'.js')});
  await page.evaluate(({previous,missing})=>{
    const id=()=>crypto.randomUUID();
    const f=window.f={allowed:true,reads:0,network:!previous&&!missing,missing,fail:false,listeners:new Set(),prepared:[],
      snapshot:previous||{queue:[],history:[],products:[],actor:{id:id(),name:'عامل البوية',role:'staff',status:'active'},version:id()}};
    Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>f.network});
    f.change=online=>{f.network=online;window.dispatchEvent(new Event(online?'online':'offline'));};
    f.signal=()=>f.listeners.forEach(fn=>fn());
    const models=[{id:'03',name:'خزانة قمر',barcode:'00122'},{id:5,name:'طاولة',barcode:'00123'}];
    const data=f.snapshot;
    const fail=code=>{throw Object.assign(Error(code),{code})};
    window.WFProductionSync={open({client,app,isCurrent,signal}){
      if(client!==f.client||app!=='chat'||!signal||!isCurrent())throw Error('invalid sync scope');
      return {
        subscribe(fn){f.listeners.add(fn);return ()=>f.listeners.delete(fn)},
        async discard(key){
          if(!isCurrent()||!data.queue.some(r=>r.command.commandId===key&&r.state==='review'))throw Error('invalid discard');
          data.queue=data.queue.filter(r=>r.command.commandId!==key);f.signal();
        },
        async flush(){
          if(!isCurrent()||!f.network)throw Error('invalid flush');
          f.flushed=true;
          for(const row of data.queue){
            if(row.command.quantity===4){
              row.state='review';row.errorCode='CONFLICT';continue;
            }
            const {command,preview}=row;
            data.history.push({id:command.commandId,quantity:String(command.quantity),day:command.day,note:command.note,
              unit:preview.rate,currency:'TRY',selfPiecework:'paint',productName:preview.productName,value:(command.quantity*12.35).toFixed(2)});
          }
          data.queue=data.queue.filter(r=>r.state==='review');f.signal();f.signal();
        },
        async request(action,args,opts){
          opts.assertAuthorized();
          if(!isCurrent()||!opts.signal||args.app!==app||!opts.authenticated)throw Error('invalid request');
          const _offline={cached:!f.network};
          if(action==='workerPiecework.summary'){
            f.reads++;
            if(f.revoke)fail('ACCESS_DENIED');
            if(!f.network&&f.missing)fail('OFFLINE_MISSING');
            f.missing=false;
            return {enabled:true,version:data.version,selfPiecework:'paint',rate:'12.35',currency:'TRY',items:structuredClone(data.history),
              productsAvailable:true,productRequired:true,fields:{model:'required',materials:'required',photo:false,note:'optional',extra:[]},
              _offline:{..._offline,pending:structuredClone(data.queue)}};
          }
          if(action==='workerPiecework.products'){
            const pool=f.network?models:data.products;
            const items=pool.filter(r=>r.barcode.includes(args.search)||r.name.includes(args.search));
            return {items,more:false,_offline};
          }
          if(action==='workerPiecework.product'){
            if(opts.prepare){
              if(!f.network)throw Error('offline prepare');
              f.prepared.push(args.productId);
              if(f.stall)await new Promise(resolve=>opts.signal.addEventListener('abort',()=>{f.cancelled=true;resolve();},{once:true}));
              if(opts.signal.aborted)fail('STALE_CONTEXT');
              const model=models.find(m=>m.id===args.productId);
              data.products.push({...model,productVersion:id(),materials:['دولغو','ورنيش']});
            }
            const model=data.products.find(m=>m.id===args.productId);
            if(!model)fail('OFFLINE_MISSING');
            return {...model,_offline};
          }
          if(action!=='workerPiecework.record')throw Error('unexpected action');
          if(f.fail)fail('OFFLINE_STORAGE');
          data.queue.push({command:args,preview:opts.productionPreview,state:'pending'});
          f.signal();
          return {queued:true,id:args.commandId};
        }
      };
    }};
    window.WFAccountAccess={appAllowed:()=>f.allowed,isRevalidating:()=>false};
    f.client={request(){throw Error('bypassed sync adapter')}};
    WFPieceworkWorker.connect({surface:'chat',lang:()=>document.documentElement.lang,
      session:()=>({key:data.actor.id,actor:data.actor,client:f.client,workspaceId:'fixture'})});
  },{previous,missing});
  if(missing){
    await page.waitForFunction(()=>f.reads>0);
    assert.equal(await page.evaluate(()=>WFPieceworkWorker.chatItem()),null);
    await page.evaluate(()=>f.change(true));
  }
  await page.waitForFunction(()=>!!WFPieceworkWorker.chatItem());
  await page.evaluate(()=>WFPieceworkWorker.chatItem().onSelect());
  await page.locator('#wfPiecework .pw-choose:enabled').waitFor();
}
async function layout(box){
  const over=await box.evaluate(e=>[e,...e.querySelectorAll('button,label,summary,.pw-local,.pw-sync,.pw-body,.pw-edit,.pw-device,.pw-prepare')]
    .filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+1).map(n=>n.className));
  assert.deepEqual(over,[]);
}
for(const engine of [chromium,webkit])test(engine.name()+' worker offline entry, review and sign-out',async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:690},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url()==='https://production.invalid/'?
    r.fulfill({contentType:'text/html',body:'<html dir="rtl" lang="ar" data-wf-chat-app="true"><meta name="viewport" content="width=device-width, initial-scale=1"><body></body></html>'}):r.abort());
  await mount(page,null,true);
  const box=page.locator('#wfPiecework'),prepare=box.locator('.pw-prepare button'),qty=box.locator('[name=quantity]'),
    save=box.locator('[type=submit]'),pending=box.locator('.pw-device[data-state=pending]'),review=box.locator('.pw-device[data-state=review]');
  await page.evaluate(()=>f.stall=true);
  await prepare.tap();await page.waitForFunction(()=>f.prepared.length===2);await prepare.tap();
  await page.waitForFunction(()=>f.cancelled);await page.evaluate(()=>f.stall=false);
  await prepare.tap();await page.waitForFunction(()=>f.snapshot.products.length===2);
  await layout(box);
  await page.evaluate(()=>f.change(false));
  async function fill(q){
    await box.locator('.pw-choose:enabled').tap();
    await page.locator('#wfPieceworkPicker input').fill('00122');
    const model=page.locator('#wfPieceworkPicker .pw-option');await model.waitFor();await model.tap();
    await box.locator('.pw-suggest button').filter({hasText:'ورنيش'}).tap();
    await box.locator('[name=kg0]').fill('٠٫٣');
    await qty.fill(q);await box.locator('[name=note]').fill('طلب '+q);
  }
  await fill('٣');await page.evaluate(()=>f.fail=true);await save.tap();
  await box.locator('[data-state=storage]').waitFor();
  assert.equal(await qty.inputValue(),'٣');assert.equal(await page.evaluate(()=>f.snapshot.queue.length),0);
  await page.evaluate(()=>f.fail=false);await save.evaluate(e=>{e.click();e.click()});await pending.first().waitFor();
  await fill('4');await save.tap();await pending.nth(1).waitFor();
  const state=await page.evaluate(()=>f.snapshot);
  assert.equal(state.queue.length,2);assert.notEqual(state.queue[0].command.commandId,state.queue[1].command.commandId);
  assert.equal(state.queue[0].command.productId,'03');assert.equal(state.queue[0].preview.productName,'خزانة قمر');
  assert.deepEqual(state.queue[0].command.materialsUsed,[{name:'ورنيش',kgPerPiece:'0.3'}]);
  await mount(page,state);assert.equal(await pending.count(),2);
  await fill('7');await page.evaluate(()=>f.change(true));await box.locator('.pw-flush:enabled').tap();
  await review.waitFor();assert.equal(await pending.count(),0);assert.equal(await box.locator('li').count(),1);
  assert.equal(await qty.inputValue(),'7');assert.equal(await box.locator('[name=kg0]').inputValue(),'٠٫٣');
  assert.equal(await box.locator('[name=note]').inputValue(),'طلب 7');
  await review.locator('summary').focus();await page.keyboard.press('Enter');
  await review.locator('.pw-discard').waitFor();await review.scrollIntoViewIfNeeded();await layout(box);
  if(process.env.PIECEWORK_SCREENSHOTS_DIR)await page.screenshot({path:path.join(process.env.PIECEWORK_SCREENSHOTS_DIR,engine.name()+'-pending.png')});
  await page.evaluate(()=>{document.documentElement.dataset.theme='dark'});
  for(const width of [820,1366]){
    await page.setViewportSize({width,height:840});await layout(box);
  }
  await page.setViewportSize({width:320,height:690});
  await review.locator('.pw-discard').tap();
  assert.equal(await page.evaluate(()=>f.snapshot.queue.length),1);
  await review.locator('.pw-discard').tap();await review.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>f.snapshot.queue.length),0);
  await page.evaluate(()=>{f.revoke=true;f.signal()});await box.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>f.listeners.size),0);
  assert.equal(await page.evaluate(()=>WFPieceworkWorker.chatItem()),null);
  assert.deepEqual(errors,[]);
});
