'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');

for (const engine of [chromium,webkit]) for(const surface of ['mark','accounting'])
test(engine.name()+' '+surface+' views hand offline saves to sync once',async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:360,height:760},hasTouch:true,reducedMotion:'reduce',colorScheme:engine===webkit?'dark':'light'});
 page.setDefaultTimeout(3500);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url()==='https://views.test/'?r.fulfill({contentType:'text/html; charset=utf-8',
  body:'<!doctype html><html lang="ar" dir="rtl"'+(surface==='mark'?'':' data-mark-app="accounting"')+'><main></main></html>'}):r.abort());
 await page.goto('https://views.test/');
 await page.evaluate(()=>{
  window.WFModules={register:d=>{window[d.id+'Module']=d;}};
  window.mountTest=async(route,api,lang='en')=>{
   window.handle?.dispose();
   const container=document.querySelector('main');
   container.replaceChildren();document.documentElement.dir=lang==='ar'?'rtl':'ltr';
   window.handle=await window[route+'Module'].mount({route,container,lang,params:{},api:{
    getSession:()=>({authenticated:true,currentAccount:{role:'custom'},workspaceId:'fixture',userId:'buyer',authGeneration:1,sessionVersion:1}),
    can:()=>true,notify(){},...api
   }});
  };
 });
 for(const name of ['gallery','files','finance']){
  const file=f=>path.resolve(__dirname,'../modules/',name,f);
  await page.addStyleTag({path:file('styles.css')});
  for(const part of name==='gallery'?['core','exports','workspace']:['core','workspace'])await page.addScriptTag({path:file(part+'.js')});
 }
 await page.context().setOffline(true);
 const labels=await page.evaluate(async()=>{
  window.ordersSent=[];
  await mountTest('gallery',{request:async(action,input)=>{
   if(action==='gallery.snapshot')return {items:[{productId:7,name:'Console',collection:'console',priceMinor:1235,currency:'USD',published:true,stock:4,dims:[]}],_sync:{source:'device'}};
   if(action!=='gallery.order.place')throw Error(action);
   window.ordersSent.push(input);return {queued:true,queueId:input.commandId};
  }},'ar');
  return Object.fromEntries(['add','cart','place','accepted'].map(k=>[k,window.WFGalleryCore.t(k,'ar')]));
 });
 const button=name=>page.getByRole('button',{name,exact:true});
 for(let attempt=0;attempt<2;attempt++){
  await button(labels.add).tap();await button(labels.cart+' (1)').tap();
  await page.getByRole('checkbox',{name:labels.accepted}).check();
  if(attempt===1)await page.evaluate(()=>{
   const key=Object.keys(localStorage).find(k=>localStorage[k].includes('quantity'));
   localStorage[key]=JSON.stringify({lines:[{productId:7,quantity:3}],note:'other tab'});
  });
  await button(labels.place).evaluate(b=>{for(let i=0;i<5;i++)b.click();});
  await page.locator('dialog[open]').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.includes('.cmd.'))),false);
  assert.equal(await page.evaluate(()=>Object.values(localStorage).some(v=>v.includes('quantity'))),attempt===1);
  if(attempt===1)assert.equal(await page.evaluate(()=>Object.values(localStorage).some(v=>v.includes('other tab'))),true);
 }
 const ids=await page.evaluate(()=>ordersSent.map(w=>w.commandId));
 assert.equal(ids.length,2);assert.notEqual(ids[0],ids[1]);

 await page.setViewportSize({width:810,height:980});
 await page.evaluate(async()=>{
  window.uploads=[];const queued=[];
  const saved={files:[{name:'Invoice A.pdf',id:'a',kind:'pdf',bytes:5},{name:'Invoice B.pdf',id:'b',kind:'pdf',bytes:4}],count:2,used:9,quota:9999,folders:[],_sync:{source:'device',stale:true,cachedAt:Date.now()}};
  await mountTest('files',{listOutbox:async()=>queued,subscribeReceipts:fn=>{window.fileReceipt=fn;},request:async(action,input)=>{
   if(action==='files.list'&&!input.query)return saved;
   if(action==='files.upload'){
    window.uploads.push(input);
    if(uploads.length===2)throw Error('NETWORK');
    queued.push({action,status:'pending',fileName:input.name});
    return {queued:true,queueId:input.requestId};
   }
   throw Object.assign(Error('OFFLINE_NOT_CACHED'),{code:'OFFLINE_NOT_CACHED'});
  }});
 });
 await page.getByRole('searchbox').fill('invoice b');
 await page.waitForFunction(()=>document.querySelectorAll('.wf-file-entry').length===1);
 assert.match(await page.locator('.wf-file-entry').innerText(),/Invoice B/);
 await page.locator('input[type=file]').setInputFiles(['one','two'].map(data=>({name:'same.txt',mimeType:'text/plain',buffer:Buffer.from(data)})));
 const send=page.locator('dialog .wf-collab-primary');
 await send.evaluate(b=>{b.click();b.click();});
 await button('Retry failed files').click();
 await page.waitForFunction(()=>document.querySelector('dialog progress').value===2);
 const attempts=await page.evaluate(()=>uploads.map(w=>w.requestId));
 assert.equal(attempts.length,3);assert.notEqual(attempts[0],attempts[1]);assert.equal(attempts[1],attempts[2]);

 await page.evaluate(()=>fileReceipt({action:'files.upload',status:'posted',requestId:uploads[0].requestId}));
 assert.doesNotMatch(await page.locator('.wf-files-upload-list li').first().innerText(),/Waiting for cloud sync/);
 assert.match(await page.locator('.wf-files-upload-list li').last().innerText(),/Waiting for cloud sync/);
 await page.setViewportSize({width:1280,height:840});
 await page.evaluate(async()=>{
  window.onlineNow=false;window.reads=[];
  await mountTest('finance',{subscribeReceipts:fn=>{window.receive=fn;},listOutbox:async()=>[{action:'finance.transaction',queueId:'x',status:'pending'}],
   request:async(action,input)=>{
    reads.push(input);
    if(input.tab==='resources'&&!onlineNow)throw Object.assign(Error('OFFLINE_NOT_CACHED'),{code:'OFFLINE_NOT_CACHED'});
    return {items:input.tab==='boxes'?[{id:'box',currency:'USD',name:'Box',balance:onlineNow?'22':'11'}]:[],_sync:{source:onlineNow?'server':'device',cachedAt:Date.now()}};
   }});
 });
 assert.match(await page.locator('.wf-fin-sync').innerText(),/unavailable offline/);
 assert.equal(await page.evaluate(()=>reads.every(x=>x.limit===100&&x.offset===0)),true);
 await page.locator('.wf-fin-actions button.btn-p').last().click();
 await page.locator('dialog[open]').waitFor();
 await page.evaluate(()=>{window.onlineNow=true;receive({action:'finance.transaction',queueId:'x',status:'posted'});});
 assert.equal(await page.locator('.wf-fin-pending p').count(),0);
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>document.querySelector('.wf-fin-body').textContent.includes('22'));
 assert.equal(await page.locator('.wf-fin-sync').innerText(),'');
 await page.evaluate(async()=>{
  window.attachmentCalls=[];window.entriesSent=[];
  await mountTest('finance',{request:async(action,input)=>{
   if(action==='finance.list')return {items:input.tab==='boxes'?[{id:'main:USD',name:'Till',currency:'USD',balance:'22'}]:[]};
   if(action==='finance.attach'){
    attachmentCalls.push(input.commandId);return {queued:true,id:input.commandId,queueId:input.commandId};
   }
   if(action==='finance.transaction'){
    entriesSent.push(input);
    if(entriesSent.length===1)throw Object.assign(Error('NETWORK'),{code:'NETWORK'});
    return {queued:true,queueId:input.commandId};
   }
   throw Error(action);
  }});
 });
 const labelsFin=await page.evaluate(()=>['ledger','income'].map(k=>WFFinanceCore.t('en',k)));
 await button(labelsFin[0]).first().click();
 await button(labelsFin[1]).first().click();
 await page.locator('dialog [name=amount]').fill('18');
 await page.locator('dialog [name=description]').fill('Invoice');
 await page.locator('dialog [name=attachments]').setInputFiles({name:'invoice.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7 example')});
 const submit=page.locator('dialog [type=submit]');
 await submit.click();
 await page.waitForFunction(()=>document.querySelector('dialog [role=alert]').textContent.includes('NETWORK'));
 await submit.evaluate(b=>{for(let i=0;i<5;i++)b.form.requestSubmit();});
 await page.locator('dialog[open]').waitFor({state:'hidden'});
 const result=await page.evaluate(()=>({attachmentCalls,entriesSent}));
 assert.equal(result.entriesSent.length,2);
 assert.equal(new Set(result.attachmentCalls).size,1);
 assert.equal(result.entriesSent[0].commandId,result.entriesSent[1].commandId);
 assert.deepEqual(result.entriesSent[1].attachments,[result.attachmentCalls[0]]);
 assert.equal(await page.locator('.wf-fin-job').count(),2);
 await page.evaluate(async()=>{
  window.dayWrites=[];window.completeCycle=false;
  const resources=[1,10].map((cycleDay,i)=>({id:'emp'+i,cycleDay,name:'Worker '+i,kind:'employee',status:'active',currency:'USD',model:'daily',rate:'20'}));
  const noCache=()=>{throw Object.assign(Error('OFFLINE_NOT_CACHED'),{code:'OFFLINE_NOT_CACHED'});};
  await mountTest('payroll',{request:async(action,input)=>{
   if(action==='payroll.attendance'){dayWrites.push(input);return {queued:true,queueId:input.commandId};}
   if(input.tab==='resources')return {items:resources};
   if(input.tab==='attendance'){
    if(input.from||input.period==='2026-11'&&!completeCycle)return noCache();
    return {items:input.period==='2026-11'?[{employee:'emp1',day:'2026-12-06',kind:'absent',id:'previous',version:3}]:[]};
   }
   return {items:[]};
  }});
 });
 const payLabels=await page.evaluate(()=>['attendance','bulk'].map(k=>WFFinanceCore.t('en',k)));
 await button(payLabels[0]).first().click();
 if(surface==='accounting')await require('./fixtures/payroll-actions.cjs').tools(page);
 await button(payLabels[1]).first().click();
 await page.locator('dialog [name=day]').fill('2026-12-06');
 await submit.click();
 await page.waitForFunction(()=>document.querySelector('dialog [role=alert]').textContent.includes('No saved copy'));
 assert.equal(await page.evaluate(()=>dayWrites.length),0);
 await page.evaluate(()=>{window.completeCycle=true;});
 await submit.click();await page.locator('dialog[open]').waitFor({state:'hidden'});
 assert.deepEqual(await page.evaluate(()=>dayWrites[0].rows.map(r=>[r.employee,r.version])),[['emp0',0],['emp1',3]]);
 assert.deepEqual(errors,[]);
});
