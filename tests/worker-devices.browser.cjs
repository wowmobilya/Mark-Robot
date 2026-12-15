'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='90000000-0000-4000-8000-000000000082';
for(const [engine,app,width,lang,role] of [
  [chromium,'chat',320,'ar','owner'],[webkit,'accounting',810,'en','owner'],
  [chromium,'showroom',1366,'tr','owner'],[chromium,'mark',390,'fr','owner'],
  [webkit,'chat',375,'ru','owner'],[chromium,'chat',390,'ar','custom']
])test([app,engine.name(),width,lang,role].join(' '),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const touch=width<1024;
  const page=await browser.newPage({viewport:{width,height:800},isMobile:touch,hasTouch:touch,serviceWorkers:'block',
    reducedMotion:lang==='ar'?'reduce':'no-preference',locale:lang});
  page.setDefaultTimeout(9000);await require('./fixtures/seen-shell-prompts.cjs')(page);
  const errors=[],writes=[],reads=[];
  page.on('pageerror',error=>errors.push(error.message));
  const actor={id:'49d48a70-2922-423a-bdeb-7c3eddfd7c40',role,name:'Fixture Employee',username:'fixture_login',status:'active',sessionVersion:1,
    permissions:['chat.view','chat.edit','invoices.view','products.view','finance.view','reports.view']};
  const identity={currentAccount:actor,accounts:[actor],audit:[],revision:1,allowedApps:['mark',app]};
  const employee={accountId:'1717cbbb-2922-423a-bdeb-7c3eddfd7c40',name:'Worker',username:'fixture_staff',
    mode:'approval',primaryBound:true,pairedCount:1};
  let pending=[{...employee,id:'12a3bcdd-3345-4621-92bd-123456789abc',deviceLabel:'<img src=x> Phone',
    createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+300000).toISOString()}];
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
    if(u.pathname==='/wow-cloud'||u.pathname==='/mark-subscriptions'){
      const data=req.postDataJSON(),{action}=data;
      if(action==='auth.signIn'||action==='session.snapshot'||action==='session.touch')
        return route.fulfill({json:{ok:true,workspaceId,identity,session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}}});
      if(action==='sync.pull')return route.fulfill({json:{ok:true,workspaceId,changes:[],cursor:0,hasMore:false}});
      if(action==='workerDevices.list'){
        reads.push(data);
        assert.equal(req.headers().authorization,'Bearer fixture');
        assert.equal('workspaceId' in data,false);
        return route.fulfill({json:{ok:true,workers:data.pendingOnly?[]:[employee],requests:pending}});
      }
      if(action.startsWith('workerDevices.')){
        writes.push(data);
        if(action==='workerDevices.policy')employee.mode=data.mode;
        else pending=[];
        // One lost acknowledgement must be followed by a read, never by another write.
        if(lang==='fr'&&writes.length===1)return route.abort();
        return route.fulfill({json:{ok:true}});
      }
      if(action==='subscription.status')return route.fulfill({json:{ok:true,subscription:{plan:'Fixture',active:true,hasAccess:true},requests:[]}});
      return route.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:false,rooms:[],me:actor,members:[],messages:[],items:[],contacts:[],requests:[],total:0}});
    }
    const file=path.resolve(root,'.'+u.pathname.replace(/\/$/,'/index.html'));
    if(req.method()!=='GET'||!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''}).catch(()=>{});}
  });
  await page.addInitScript(lang=>{localStorage.setItem('wf_lang',lang);localStorage.setItem('wf_theme',lang==='ar'?'dark':'light');},lang);
  const activate=el=>touch?el.tap():el.click();
  const dialog=page.locator('#wfSubscriptionDialog');
  const action=id=>page.locator('[data-device-action="'+id+'"]');
  const capture=async id=>{if(process.env.WORKER_PREVIEW)await page.screenshot({path:path.join(process.env.WORKER_PREVIEW,'worker-'+lang+'-'+id+'.png')});};
  try{
    await page.goto(origin+(app==='mark'?'':'/'+app)+'/?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
    // The app entry loads the shared shell after DOMContentLoaded. Keep boot
    // separate from the tighter interaction timeout for the actual form.
    const username = page.locator('#wfAccountLoginUsername');
    await username.waitFor({state:'visible', timeout:30000});
    await username.fill('fixture_login');await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
    await activate(page.locator('#wfAccountLoginForm [type=submit]'));
    await page.locator('html[data-wf-account-state=ready]').waitFor();
    if(role!=='owner'){
      await page.evaluate(()=>window.WFSubscriptionWorkspace.open());
      await dialog.waitFor();
      assert.equal(await dialog.locator('[data-command=devices]').count(),0);
      assert.equal(await action('review').count(),0);assert.equal(reads.length,0);return;
    }
    await action('review').waitFor();await capture('notice');
    assert.equal(reads[0].pendingOnly,true);
    assert.doesNotMatch(await page.locator('.wf-worker-notice').textContent(),/fixture_staff|Phone/);
    if(app==='accounting')await page.evaluate(()=>WFWorkerDevices.open());
    else await activate(action('review'));
    await dialog.locator('.wf-worker-card').waitFor();await capture('panel');
    assert.equal(await dialog.locator('.wf-worker-code').textContent(),'12A3BC');
    assert.equal(await dialog.locator('.wf-worker-details img').count(),0);
    assert.equal(await dialog.locator('.wf-sub-slot').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    const decision=lang==='en'?'reject':'approve';
    await activate(action(decision));
    await page.evaluate(()=>WFWorkerDevices.refresh());
    assert.equal(await page.evaluate(()=>WFWorkerDevices.open()),true);
    assert.equal(await dialog.count(),1);
    assert.equal(await action('confirm').isVisible(),true);
    if(lang==='ar'){
      await page.context().setOffline(true);
      await dialog.waitFor({state:'detached'});
      assert.equal(await page.evaluate(()=>WFWorkerDevices.available()),false);
      assert.equal(writes.length,0);
      await page.context().setOffline(false);
      await page.waitForFunction(()=>WFWorkerDevices.available());
      await page.evaluate(()=>WFWorkerDevices.open());
      await dialog.locator('.wf-worker-card').waitFor();
      assert.equal(await action('confirm').count(),0);
      await activate(action(decision));
    }
    await activate(dialog.locator('.wf-worker-review [data-command=cancel]'));
    assert.equal(writes.length,0);
    await activate(action(decision));
    await capture('review');
    await action('confirm').evaluate(el=>{el.click();el.click();});
    await dialog.locator('.wf-worker-empty').waitFor();
    assert.equal(writes.length,1);assert.equal(writes[0].action,'workerDevices.'+decision);
    assert.equal(writes[0].confirmed,true);assert.match(writes[0].requestId,/^12a3bc/);
    const radio=dialog.locator('input[value=single]');
    await activate(radio);
    await activate(action('save'));
    assert.equal(writes.length,1);
    await action('confirm').press('Enter');
    await radio.waitFor();
    assert.equal(await radio.isChecked(),true);
    assert.equal(writes.length,2);assert.equal(writes[1].accountId,employee.accountId);
    assert.equal(writes[1].expectedMode,'approval');assert.equal(writes[1].confirmed,true);
    await activate(dialog.locator('[data-command=back]'));
    await dialog.getByText('Fixture',{exact:true}).waitFor();
    await activate(dialog.locator('[data-command=devices]'));
    await dialog.locator('.wf-worker-empty').waitFor();
    await page.evaluate(()=>document.documentElement.dataset.wfAccountState='signed-out');
    await dialog.waitFor({state:'detached'});
    assert.equal(await page.locator('.wf-worker-notice').count(),0);
    assert.deepEqual(errors,[]);
  }catch(error){await capture('error');console.error(errors,reads.length,writes.length);throw error;}
});
