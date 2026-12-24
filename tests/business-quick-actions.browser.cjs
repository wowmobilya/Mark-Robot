'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..'),origin='https://workspace.test';

for(const [app,engine,width,primary] of [
  ['showroom',chromium,360,'select-client-type'],
  ['accounting',webkit,320,'add-product']
]){
  test(app+' quick create stays usable offline, rejects revoked choices and returns to home',async t=>{
    const b=await engine.launch();
    t.after(()=>b.close());
    const p=await b.newPage({viewport:{width,height:680},hasTouch:true,locale:'ar',
      reducedMotion:app==='showroom'?'no-preference':'reduce',serviceWorkers:'block'});
    p.setDefaultTimeout(9000);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
      if(!file.startsWith(root+path.sep))return route.abort();
      try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
    });
    await seen(p);
    await p.goto(origin+'/'+app+'/');
    await p.locator('#wfStartupCover').waitFor({state:'hidden'});
    const home=p.locator('#page-dashboard.active'),add=p.locator('#wowHomeDock .wow-create');
    const sheet=p.locator('dialog#wowQuickCreate'),choice=key=>sheet.locator('[data-quick-action="'+key+'"]');
    await add.waitFor();
    await p.context().setOffline(true);
    // Repeated activations must always leave a single dismissible sheet.
    for(let i=0;i<3;i++){
      await add.tap();
      await sheet.waitFor();
      assert.equal(await p.locator('#wowQuickCreate:is([open],[data-quick-open])').count(),1);
      assert.equal(await sheet.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
      await p.keyboard.press('Escape');
      await sheet.waitFor({state:'hidden'});
      await home.waitFor();
    }
    await add.tap();
    await choice(primary).waitFor();
    assert.equal(await choice(app==='showroom'?'add-product':'select-client-type').count(),0);
    // Revoke between render and activation. Restore only the fixture's previous permissions.
    await p.evaluate(route=>{
      const access=window.WFAccountAccess,can=access.canRoute;
      access.canRoute=id=>id!==route&&can.call(access,id);
      window.restoreAccess=()=>{access.canRoute=can;};
    },primary);
    await choice(primary).tap();
    await sheet.waitFor({state:'hidden'});
    await home.waitFor();
    await add.tap();
    await sheet.waitFor();
    assert.equal(await choice(primary).count(),0);
    await p.keyboard.press('Escape');
    await p.evaluate(()=>{restoreAccess();window.dispatchEvent(new Event('wf-account-access-change'));});
    const back=async()=>p.locator('.page.active .sct-back-btn:visible').first().tap();
    for(const route of app==='showroom'?[primary,'select-invoice-type']:[primary]){
      await add.tap();
      await choice(route).tap();
      await sheet.waitFor({state:'hidden'});
      const page=p.locator('#page-'+route+'.active');
      await page.waitFor();
      await add.waitFor({state:'hidden'});
      if(app==='showroom'){
        const types=page.locator('.client-type-step-card:visible');
        assert.equal(await types.count(),route==='select-invoice-type'?4:3);
        if(route==='select-invoice-type')assert.equal(await page.locator('#wfWalkInStart').isVisible(),true);
        if(route===primary){
          await types.first().tap();
          await p.locator('#page-add-company.active input:visible').first().waitFor();
          await back();
          await page.waitFor();
        }
      }else{
        const category=page.locator('#prTypeStepCards [onclick],#prTypeStepCards button');
        await category.first().tap();
        await page.locator('#pr-form-view input:visible').first().waitFor();
        await back();
        await page.locator('#pr-type-select-view').waitFor();
      }
      await back();
      await home.waitFor();
      await add.waitFor();
    }
    if(app==='accounting'){
      // The local demo has no signed finance session. Exercise only the module
      // dispatcher contract here. Never post money, grant a session or use the network.
      await p.evaluate(()=>{
        const modules=window.WFModules;
        window.quickProbe={calls:[],grants:new Set(['finance.view','payroll.view']),restore:()=>window.WFModules=modules};
        window.WFModules={...modules,can:key=>quickProbe.grants.has(key),
          open:(id,params)=>quickProbe.calls.push([id,params])};
      });
      await add.tap();
      await sheet.waitFor();
      for(const key of ['purchase','operating','piece','advance','custody'])assert.equal(await choice(key).count(),0,key);
      await p.keyboard.press('Escape');
      await p.evaluate(()=>quickProbe.grants.add('finance.edit').add('payroll.edit').size);
      await add.tap();
      await choice('operating').waitFor();
      await p.evaluate(()=>quickProbe.grants.delete('finance.edit'));
      await choice('operating').tap();
      await sheet.waitFor({state:'hidden'});
      assert.deepEqual(await p.evaluate(()=>quickProbe.calls),[]);
      await p.evaluate(()=>quickProbe.grants.add('finance.edit').size);
      async function reveal(action){
        for(let attempt=0;attempt<6;attempt++){
          if(await choice(action).isVisible())return;
          await sheet.locator('.wow-arc-next').tap();
        }
        assert.fail('inaccessible quick action '+action);
      }
      const expected=[];
      for(const [id,tab,actions] of [['finance','ledger',['operating','purchase','custody']],['payroll','attendance',['piece','advance']]]){
        for(const action of actions){
          await add.tap();
          await reveal(action);
          await choice(action).tap();
          await sheet.waitFor({state:'hidden'});
          expected.push([id,{tab,action}]);
          assert.deepEqual(await p.evaluate(()=>quickProbe.calls),expected);
        }
      }
      await p.evaluate(()=>{quickProbe.restore();delete window.quickProbe;});
    }
    assert.deepEqual(errors,[]);
  });
}

test('Management quick actions pass real edition checks and recheck revoked access before dispatch',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:390,height:810},hasTouch:true,isMobile:true,locale:'ar',
    userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36 MarkRobotAndroid/1.0.0 WowManagementAndroid/1',
    reducedMotion:'reduce',serviceWorkers:'block'});
  p.setDefaultTimeout(9000);
  const site='https://markrobot.wowfurniture.com.tr',workspaceId='90000000-0000-4000-8000-000000000082';
  const actor={id:'49d48a70-2922-423a-bdeb-7c3eddfd7c40',role:'owner',name:'Fixture',
    username:'fixture_login',status:'active',sessionVersion:1,permissions:[]};
  const identity={currentAccount:actor,accounts:[actor],audit:[],revision:1,allowedApps:['management','accounting']};
  const refs={boxes:[{id:'box',name:'Main',currency:'USD',balance:'0',active:true}],
    resources:[{id:'worker',kind:'employee',name:'Ali',model:'piece',rate:'2',currency:'USD',box:'box',status:'active'},
      {id:'vendor',kind:'vendor',name:'Vendor'},{id:'cat',kind:'category',name:'Category',direction:'expense'}]};
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await seen(p);
  await p.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==site)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:site,endpoint:site+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
    if(['/wow-cloud','/mark-subscriptions'].includes(url.pathname)){
      const {action,tab}=req.postDataJSON();
      if(['auth.signIn','session.snapshot','session.touch'].includes(action))return route.fulfill({json:{ok:true,workspaceId,identity,
        session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}}});
      if(action==='subscription.status')return route.fulfill({json:{ok:true,subscription:{plan:'Fixture',active:true,hasAccess:true},requests:[]}});
      if(['finance.list','payroll.list'].includes(action))return route.fulfill({json:{ok:true,workspaceId,items:refs[tab]||[],more:false}});
      if(/^(finance|payroll)\./.test(action))errors.push(action);
      return route.fulfill({json:{ok:true,workspaceId,changes:[],cursor:0,hasMore:false,rooms:[],me:actor,members:[],messages:[],items:[],contacts:[],total:0}});
    }
    const file=path.resolve(root,'.'+url.pathname.replace(/\/$/,'/index.html'));
    if(req.method()!=='GET'||!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''}).catch(()=>{});}
  });
  await p.goto(site+'/?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
  await p.locator('#wfAccountLoginUsername').fill(actor.username);
  await p.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
  await p.locator('#wfAccountLoginForm [type=submit]').tap();
  await p.locator('.mk-workspace-choice[data-workspace=accounting]').tap();
  const add=p.locator('#wowHomeDock .wow-create'),sheet=p.locator('#wowQuickCreate');
  const choice=key=>sheet.locator('[data-quick-action="'+key+'"]');
  await add.tap();
  assert.equal(await p.evaluate(()=>WFAndroidEdition.management),true);
  for(const [route,keys] of [['finance',['purchase','operating','custody','boxes']],['payroll',['piece','advance']],['exchange',['calculator']]]){
    for(const key of keys){
      await choice(key).waitFor();
      assert.equal(await choice(key).getAttribute('data-quick-route'),route);
      assert.notEqual(await choice(key).evaluate(el=>WFAccountAccess.requiredForElement(el)),'@edition:blocked');
    }
  }
  // Lose the exchange route between render and tap, and lose edit (but not view) on the next render.
  await p.evaluate(()=>{
    const access=window.WFAccountAccess,can=access.canRoute,registry=window.WFModules;
    access.canRoute=id=>id!=='exchange'&&can.call(access,id);
    window.WFModules={...registry,can:key=>!['payroll.edit','finance.edit'].includes(key)&&registry.can(key)};
    window.restoreAccess=()=>{access.canRoute=can;window.WFModules=registry;};
    document.querySelector('#wowQuickCreate [data-quick-action=calculator]').click();
  });
  await sheet.waitFor({state:'hidden'});
  assert.equal(await p.locator('#currCalcModal.open').count(),0);
  await add.tap();
  await choice('boxes').waitFor();
  await choice('payroll').waitFor();
  for(const key of ['piece','advance','purchase','custody','operating','calculator'])assert.equal(await choice(key).count(),0,key);
  await p.keyboard.press('Escape');
  await p.evaluate(()=>restoreAccess());
  await add.tap();await choice('calculator').tap();
  await p.locator('#currCalcModal.open .curr-calc-close').tap();
  for(const action of ['advance','piece','purchase','operating','custody','boxes']){
    await add.tap();await choice(action).tap();await sheet.waitFor({state:'hidden'});
    const staff=['advance','piece'].includes(action);
    const page=p.locator('#page-'+(staff?'payroll':'finance')+'.active [data-finance-desk]');
    await page.waitFor();
    if(action==='boxes')await page.locator('td').filter({hasText:'Main'}).waitFor();
    else{
      const form=page.locator('dialog[open] form');
      await form.waitFor();
      if(staff)assert.equal(await form.locator('[name=kind]').inputValue(),action);
      else await form.locator(action==='custody'?'[name=toBox]':action==='purchase'?'[name=party][required]':'[name=category][required]').waitFor({state:'attached'});
      await p.keyboard.press('Escape');
    }
    await p.evaluate(()=>showPage('dashboard'));
    await add.waitFor();
  }
  assert.deepEqual(errors,[]);
});
