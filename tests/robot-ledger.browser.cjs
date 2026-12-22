'use strict';
// No external connections. The browser fixture only replaces the transport,
// keeping the shipped Arabic grammar, confirmation card and financial adapter.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
for(const engine of [chromium,webkit])test(engine.name()+' touch and spoken confirmations use the same reviewed entry',async t=>{
  const browser=await engine.launch({headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:720},hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:
    '<!doctype html><html lang="ar" dir="rtl"><meta name="viewport" content="width=device-width"><main id="host"></main></html>'}));
  await page.goto('https://wow.test/');
  await page.evaluate(()=>{window.WFAndroidEdition={management:true};});
  for(const file of ['product-cost-core.js','management/robot-drafts.js','management/robot-speech.js','management/robot-ledger.js','management/robot-actions.js']){
    await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
  }
  await page.addStyleTag({path:path.resolve(__dirname,'../management/robot-drafts.css')});
  await page.evaluate(()=>{
    const account={id:crypto.randomUUID(),role:'owner',status:'active',sessionVersion:1};
    const snap={currentAccount:account,authenticated:true,allowedApps:['accounting','showroom'],workspaceId:crypto.randomUUID()};
    const client={
      getSnapshot:()=>snap,can:()=>true,
      async request(action,body,options){
        options.assertAuthorized();
        if(action==='session.snapshot')return {workspaceId:snap.workspaceId,identity:snap};
        if(action==='books.read')return {owner:true,first:true,firstName:'الشركة الأولى'};
        if(action==='finance.list')return {more:false,items:({
          customers:[{id:1,name:'أحمد'}],resources:[],boxes:[{id:'main:USD',name:'صندوق المعرض',currency:'USD',active:true}],
          statement:[{day:'2026-01-05',description:'دفعة تجريبية',inflow:'47.35',outflow:'0',balance:'47.35',currency:'USD'}],invoices:[]
        })[body.tab]};
        if(action==='gallery.snapshot')return {items:[{productId:2,name:'طاولة'}],hasMore:false};
        if(action==='sync.inspect')return {ok:true,changes:body.records.map(key=>key.store==='invoices'?
          {...key,revision:0,deleted:true}:{...key,revision:1,deleted:false,value:{id:key.id,name:key.store==='products'?'طاولة':'أحمد'}})};
        if(action==='sync.push'){
          window.postings.push(body);
          return {ok:true,batchId:body.batchId,changes:body.operations.map(op=>({...op,revision:1,deleted:false}))};
        }
        if(action==='finance.transaction'){
          window.postings.push(body);
          return {id:body.commandId};
        }
        throw Error(action);
      }
    };
    window.postings=[];
    window.openDraft=async text=>{
      window.dialog?.dispose();
      window.finished=null;
      const draft=WOWRobotActions.parse(text);
      if(!draft)throw Error('No match for '+text);
      window.dialog=WOWRobotActions.mount({
        host:document.getElementById('host'),draft,scope:'fixture',language:'ar',
        delivery:{ledger:{client,workspaceId:snap.workspaceId,ownerId:account.id,allowed:()=>true}},
        active:()=>true,visible:()=>true,voice:()=>true,onPrompt(){},onBusy(){},onNext(){},
        onClose(text,ok){window.finished={text,ok};}
      });
      await window.dialog.refresh();
      if(!window.dialog.ticket())throw Error(document.body.textContent);
    };
  });
  await page.evaluate(()=>window.openDraft('يا واو ربوت جهّزلي فاتورة بيع لأحمد فيها طاولتين بسعر ٧٥ دولار.'));
  assert.match(await page.locator('#host').textContent(),/150\.00 USD/);
  assert.equal(await page.evaluate(()=>window.postings.length),0);
  await page.getByRole('button',{name:'تأكيد التسجيل'}).tap();
  await page.waitForFunction(()=>window.finished?.ok,null,{timeout:4000});
  assert.equal(await page.evaluate(()=>window.postings[0].operations[0].value.grandTotal),150);
  await page.evaluate(()=>window.openDraft('سند قبض من أحمد مئة دولار في صندوق المعرض'));
  const spoken=await page.evaluate(()=>{
    const review=window.dialog.ticket();
    window.dialog.turn('أكّد سند القبض',review);
    return !!review;
  });
  assert.equal(spoken,true);
  await page.waitForFunction(()=>window.finished?.ok,null,{timeout:4000});
  assert.equal(await page.evaluate(()=>window.postings[1].amount),'100.00');
  await page.evaluate(()=>window.openDraft('كشف حساب أحمد'));
  assert.doesNotMatch(await page.locator('#host').textContent(),/47\.35/);
  await page.evaluate(()=>window.dialog.turn('أكّد عرض الكشف',window.dialog.ticket()));
  await page.waitForFunction(()=>document.body.textContent.includes('47.35 USD'),null,{timeout:4000});
  assert.equal(await page.evaluate(()=>window.postings.length),2);
  assert.deepEqual(errors,[]);
});
