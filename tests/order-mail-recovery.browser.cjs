'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

// Mount both real components together. Only the signed-in client and the
// discard decision are simulated. No network requests leave this test.
let browser;
before(async()=>{browser=await chromium.launch();});
after(async()=>browser?.close());
async function mount(t,{failFirst=false,save=''}={}){
  const page=await browser.newPage({viewport:{width:390,height:820},hasTouch:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  t.after(async()=>{
    const writes=await page.evaluate(()=>window.fixture.writes);
    await page.close();
    assert.deepEqual(writes,save?['subscription.orderMail.set']:[]);assert.deepEqual(errors,[]);
  });
  page.setDefaultTimeout(3000);
  await page.route('**/*',route=>route.abort());
  await page.clock.install();await page.clock.pauseAt(new Date(Date.now()+5000));
  await page.setContent('<html lang="ar" dir="rtl" data-wf-account-state="ready"><body></body></html>');
  await page.evaluate(({failFirst,save})=>{
    const workspaceId='90000000-0000-4000-8000-000000000082';
    const actor={id:'49d48a70-2922-423a-bdeb-000000000001',role:'owner',status:'active',name:'Example'};
    const customer={id:'49d48a70-2922-423a-bdeb-000000000002',name:'Example 1',email:'m•••@example.test'};
    const fixture=window.fixture={reads:0,writes:[],prompts:[],discard:false};
    const networkError=()=>Object.assign(Error('Response unavailable'),{code:'NETWORK'});
    let stored={workspaceId,available:true,mode:'off',customerIds:[],version:0,language:'ar',stages:['pending'],
      includeItems:true,customers:[customer],total:1,stats:{queued:4,accepted:1,delivered:3,failed:0,skipped:2}};
    window.WFBusinessApp='showroom';
    window.WFDialog={async confirm(text){fixture.prompts.push(text);return fixture.discard;}};
    window.WFAccounts={mountCompany(){},hasUnsavedChanges:()=>false};
    window.WFAccountAccess={
      isRemote:()=>true,isRevalidating:()=>false,can:()=>true,appAllowed:app=>app==='showroom',
      service:{
        getSnapshot:()=>({workspaceId,authenticated:true,mode:'remote',currentAccount:actor,userId:actor.id}),
        async request(action,params,options){
          options.assertAuthorized();
          if(action==='subscription.status')return {subscription:{plan:'Fixture',active:true,hasAccess:true},requests:[]};
          if(action==='subscription.orderMail.get'){
            if(++fixture.reads===1&&failFirst)throw networkError();
            return structuredClone(stored);
          }
          fixture.writes.push(action);
          if(action!=='subscription.orderMail.set'||!save||params.version!==stored.version)throw Error(action);
          stored={...stored,...structuredClone(params),version:stored.version+1,stats:{...stored.stats,queued:0}};
          if(save==='lost')throw networkError();
          await new Promise(resolve=>{fixture.release=resolve;});
          options.assertAuthorized();
          fixture.authorizedAfterDelay=true;
          return structuredClone(stored);
        }
      }
    };
  },{failFirst,save});
  await page.addStyleTag({path:require.resolve('../subscription-workspace.css')});
  for(const script of ['../order-mail.js','../subscription-workspace.js'])await page.addScriptTag({path:require.resolve(script)});
  await page.evaluate(()=>WFSubscriptionWorkspace.open());
  const dialog=page.locator('#wfSubscriptionDialog'),panel=dialog.locator('.wf-order-mail');
  const by=key=>panel.locator('[data-mail='+key+']'),customer=panel.locator('[data-customer]');
  await dialog.getByText('Fixture',{exact:true}).waitFor();
  async function edit(){
    if(!await panel.evaluate(el=>el.open))await panel.locator(':scope > summary').tap();
    await by('selected').tap();await customer.tap();await panel.locator('[data-stage=ready]').tap();
  }
  async function intact(){
    for(const el of [by('selected'),customer,panel.locator('[data-stage=ready]')]){
      assert.ok(await el.isVisible());assert.equal(await el.getAttribute('aria-pressed'),'true');
    }
  }
  return {page,dialog,panel,by,edit,intact};
}

for(const method of ['online','refresh'])test('Order mail recovers after a failed first read via '+method,async t=>{
  const {page,dialog,panel}=await mount(t,{failFirst:true});
  assert.equal(await page.evaluate(()=>fixture.reads),1);
  assert.equal(await panel.locator('[data-mail=selected]').count(),0);
  if(method==='online'){
    await page.context().setOffline(true);await page.context().setOffline(false);
  }else await dialog.locator('[data-command=refresh]').tap();
  await panel.locator('[data-mail=selected]').waitFor({state:'attached'});
  assert.ok(await panel.isVisible());
  assert.equal(await panel.locator('.wom-stats strong').first().textContent(),'4');
});

test('Offline revokes review, preserves edits and requires a fresh review',async t=>{
  const {page,panel,by,edit,intact}=await mount(t);
  await edit();await by('review').tap();await by('confirm').waitFor();
  await page.context().setOffline(true);
  await by('confirm').waitFor({state:'hidden'});await intact();
  assert.equal(await panel.locator('.wom-review').isVisible(),false);
  await page.context().setOffline(false);
  await by('review').tap();await by('confirm').waitFor();await intact();
  assert.match(await panel.locator('.wom-reviewed').innerText(),/Example 1/);
});

test('An order mail review expires automatically at 60 seconds without clearing edits',async t=>{
  const {page,panel,by,edit,intact}=await mount(t);
  await edit();await by('review').tap();await by('confirm').waitFor();
  await page.clock.fastForward(59999);
  assert.ok(await by('confirm').isVisible());
  await page.clock.fastForward(1);
  assert.equal(await by('confirm').isVisible(),false);assert.ok(await by('review').isVisible());
  assert.equal(await panel.locator('.wom-review').isVisible(),false);await intact();
});

test('Closing the subscription asks before discarding an unsaved order mail draft',async t=>{
  const {page,dialog,edit,intact}=await mount(t);
  const close=dialog.locator('[data-command=close]');
  await edit();await close.tap();
  const prompts=await page.evaluate(()=>fixture.prompts);
  assert.equal(prompts.length,1);assert.match(prompts[0],/غير المحفوظة/);
  await intact();
  await page.evaluate(()=>{fixture.discard=true;});
  await close.tap();await dialog.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>fixture.prompts.length),2);
});

for(const save of ['slow','lost'])test('Confirmed order mail settings survive a '+save+' response without resending',async t=>{
  const {page,panel,by,edit,intact}=await mount(t,{save});
  await edit();await by('review').tap();await by('confirm').tap();
  if(save==='slow'){
    const toggle=panel.locator(':scope > summary');
    await toggle.tap();assert.equal(await panel.evaluate(el=>el.open),false);
    await page.clock.fastForward(61000);
    await page.evaluate(()=>fixture.release());
    assert.ok(await page.evaluate(()=>fixture.authorizedAfterDelay));
    await toggle.tap();
  }else{
    // Only a read can resolve an interrupted response. Never repeat the confirmed change.
    assert.equal(await page.evaluate(()=>fixture.reads),2);
  }
  await panel.locator('.wom-stats strong').first().filter({hasText:/^0$/}).waitFor();
  await intact();
  assert.equal(await by('review').isVisible(),false);assert.equal(await by('confirm').isVisible(),false);
});
