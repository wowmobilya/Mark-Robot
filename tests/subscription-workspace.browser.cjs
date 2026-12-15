'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='90000000-0000-4000-8000-000000000082';
const cases=[
  [chromium,'mark',412,'ar','owner',false],
  [chromium,'showroom',360,'ar','custom',false],
  [webkit,'accounting',810,'en','owner',false],
  [chromium,'chat',390,'ar','owner',false],
  [chromium,'accounting',1366,'tr','custom',true],
  [chromium,'showroom',390,'fr','owner',false],
  [chromium,'accounting',412,'ru','custom',false]
];
for(const [engine,app,width,lang,role,denied] of cases)test([app,engine.name(),width,lang,role,denied?'paused':'visible'].join(' '),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const touch=width<1024;
  const page=await browser.newPage({viewport:{width,height:800},isMobile:touch,hasTouch:touch,serviceWorkers:'block',
    reducedMotion:lang==='ar'?'reduce':'no-preference',locale:lang});
  page.setDefaultTimeout(13500);await require('./fixtures/seen-shell-prompts.cjs')(page);
  const errors=[],writes=[],requests=[],calls=[];let failRead=false,holdRead;
  page.on('pageerror',error=>errors.push(error.message));
  const actor={id:'49d48a70-2922-423a-bdeb-7c3eddfd7c40',role,name:'Fixture Employee',username:'fixture_login',status:'active',sessionVersion:1,
    permissions:['chat.view','chat.edit','invoices.view','products.view','finance.view','reports.view']};
  const identity={currentAccount:actor,accounts:[actor],audit:[],revision:1,allowedApps:denied?['chat']:['mark',app]};
  const employee={id:'1717cbbb-2922-423a-bdeb-7c3eddfd7c40',role:'sales',name:'Worker',username:'fixture_staff',
    version:'a'.repeat(32),active:true,denied:[],locked:[],ownerDenied:[],missing:[]};
  if(role==='owner')identity.accounts.push({...employee,status:'active',sessionVersion:1,permissions:['chat.view']});
  const pairings=[];let invalidPair=false;
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
    if(u.pathname==='/wow-cloud'||u.pathname==='/mark-subscriptions'){
      const data=req.postDataJSON(),{action}=data;calls.push(action);
      if(action==='auth.signIn'||action==='session.snapshot'||action==='session.touch')
        return route.fulfill({json:{ok:true,workspaceId,identity,session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}}});
      if(action==='subscription.status'){
        assert.equal(u.pathname,'/mark-subscriptions');
        assert.equal(req.headers().authorization,'Bearer fixture');assert.equal(data.workspaceId,workspaceId);
        if(failRead)return route.fulfill({status:503,json:{ok:false,error:{code:'SERVICE_UNAVAILABLE'}}});
        if(holdRead)await holdRead;
        return route.fulfill({json:{ok:true,subscription:{plan:'Fixture plan',expiresAt:'2027-01-05T18:30:00Z',active:true,hasAccess:identity.allowedApps.includes(data.app)},
          requests:requests.filter(r=>r.app===data.app)}});
      }
      if(action==='subscription.request'){
        writes.push(data);
        const receipt={kind:data.kind,id:data.requestId,state:'pending',createdAt:new Date().toISOString(),app:data.app};requests.push(receipt);
        return route.fulfill({json:{ok:true,...receipt}});
      }
      if(action==='sync.pull')return route.fulfill({json:{ok:true,workspaceId,changes:[],cursor:0,hasMore:false}});
      if(action.startsWith('subscription.members.')){
        assert.equal(role,'owner');assert.equal(data.workspaceId,workspaceId);
        if(action.endsWith('set')){
          assert.equal(data.confirmed,true);assert.equal(data.accountId,employee.id);
          employee.version='b'.repeat(32);employee.denied=data.denied;
        }
        return route.fulfill({json:{ok:true,workspaceId,members:[employee],total:1}});
      }
      if(action==='accounts.create'){
        assert.equal(role,'owner');assert.equal(data.payload.username,'fixture_new');
        assert.deepEqual(data.payload.permissions.slice().sort(),['chat.view','products.view','tasks.view']);
        identity.revision++;identity.accounts.push({...employee,id:'8386cbbb-2922-423a-bdeb-7c3eddfd7c40',status:'active',username:'fixture_new',sessionVersion:1,permissions:data.payload.permissions});
        return route.fulfill({json:{ok:true,workspaceId,identity}});
      }
      if(action==='device.issuePairing'){
        assert.equal(role,'owner');pairings.push(data.accountId);
        const proof=Buffer.from(JSON.stringify({tokenHash:'a'.repeat(64),workspaceId,userId:invalidPair?actor.id:data.accountId})).toString('base64url');
        return route.fulfill({json:{ok:true,url:origin+'/?wf-cloud=employee&workspace='+workspaceId+'#wf-device-pair='+proof}});
      }
      if(action==='companyJoin.list')return route.fulfill({json:{ok:true,requests:[],total:0}});
      return route.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:false,rooms:[],me:actor,members:[],messages:[],items:[],contacts:[],total:0}});
    }
    const file=path.resolve(root,'.'+u.pathname.replace(/\/$/,'/index.html'));
    if(req.method()!=='GET'||!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''}).catch(()=>{});}
  });
  await page.addInitScript(lang=>{localStorage.setItem('wf_lang',lang);localStorage.setItem('wf_theme',lang==='ar'?'dark':'light');},lang);
  const activate=el=>touch?el.tap():el.click();
  const dialog=page.locator('#wfSubscriptionDialog');
  const button=id=>dialog.locator('[data-command="'+id+'"]');
  const assertFits=async locator=>assert.equal(await locator.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  try{
    await page.goto(origin+(app==='mark'?'':'/'+app)+'/?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
    await page.locator('#wfAccountLoginUsername').fill('fixture_login');await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
    await activate(page.locator('#wfAccountLoginForm [type=submit]'));
    await page.locator('html[data-wf-account-state=ready]').waitFor();
    if(denied)await activate(page.locator('.wf-app-restricted [data-command=title]'));
    else if(app==='chat'){
      await activate(page.locator('[data-tab=more]'));
      await activate(page.locator('[data-setting=subscription]'));
    }else if(role==='owner'){
      await activate(page.locator('#headerSettingsBtn'));
      await activate(page.locator('#wf-settings-tab-subscription'));
    }else{
      await activate(page.locator('#desktopSidebarToggle'));
      await activate(page.locator('.wf-nav-settings .wf-group-toggle'));
      await activate(page.locator('#wfSidebarSubscription'));
    }
    await dialog.getByText('Fixture plan').waitFor();
    const capture=async label=>{if(process.env.MARK_PREVIEW)await page.screenshot({path:path.join(root,'work','sub-ui-'+app+'-'+width+'-'+label+'.png')});};
    await capture('status');
    const select=dialog.locator('.wf-sub-picker select');
    assert.deepEqual(await select.locator('option').evaluateAll(rows=>rows.map(row=>row.value)),[...(app==='mark'?['mark']:[]),'showroom','chat','accounting']);
    assert.equal(await select.inputValue(),app);
    await assertFits(dialog);await assertFits(dialog.locator('.wf-sub-body'));
    assert.equal(await button('users').isVisible(),role==='owner');
    assert.equal(await button('pair').isVisible(),role==='owner');
    const target=app==='chat'?'showroom':'chat';
    if(!denied)await select.selectOption(target);
    await activate(button('access'));assert.equal(writes.length,0);
    await activate(button('cancel'));assert.equal(writes.length,0);
    await activate(button('access'));await activate(button('confirm'));
    await dialog.locator('.wf-sub-row').waitFor();
    assert.equal(writes.length,1);assert.equal(writes[0].kind,'access');assert.equal(writes[0].app,denied?app:target);
    assert.equal(writes[0].workspaceId,workspaceId);assert.match(writes[0].requestId,/^[a-f0-9-]{36}$/);
    assert.equal(await button('access').count(),0);
    if(!denied)await select.selectOption(app);
    await activate(button('renew'));await button('confirm').press('Enter');
    await page.waitForFunction(()=>document.querySelector('#wfSubscriptionDialog .wf-sub-row')&&!document.querySelector('#wfSubscriptionDialog [data-command=renew]'));
    assert.equal(writes.length,2);assert.equal(writes[1].kind,'renew');assert.equal(writes[1].app,app);
    if(role==='owner'){
      await activate(button('pair'));
      const slot=dialog.locator('.wf-sub-slot'),issue=slot.locator('.wf-account-device-card > button'),url=slot.locator('input[type=url]');
      const pick=slot.locator('select');
      assert.equal(await pick.inputValue(),actor.id);assert.deepEqual(pairings,[]);
      await activate(issue);await url.waitFor();
      assert.equal(new URL(await url.inputValue()).pathname,'/');
      assert.ok(await url.evaluate(input=>['chat','showroom','accounting'].every(app=>
        WFCompanyJoin.readPairing(input.value,new URL('/'+app+'/',location.origin)))));
      await pick.selectOption(employee.id);assert.equal(await url.count(),0);
      await activate(issue);await url.waitFor();await assertFits(slot);
      assert.deepEqual(pairings,[actor.id,employee.id]);
      invalidPair=true;await activate(issue);
      await slot.locator('.wf-account-device-card > div:not(:empty)').waitFor();
      assert.equal(await url.count(),0);await activate(button('back'));
      const permissions=dialog.locator('.wf-member-apps'),tile=permissions.locator('[data-application=chat]');
      await activate(permissions.locator('summary'));await activate(tile);
      await capture('rights');
      const save=permissions.locator('.wma-primary');await activate(save);
      assert.equal(calls.includes('subscription.members.set'),false);
      await activate(save);await save.waitFor({state:'hidden'});
      assert.deepEqual(employee.denied,['chat']);
      await activate(permissions.locator('summary'));
      await activate(dialog.locator('.wf-company-join-owner summary'));
      await page.waitForFunction(()=>document.querySelector('.wf-company-join-owner[open]'));
      assert.equal(new URL(await dialog.locator('.wf-company-join-owner .wf-join-qr input').first().inputValue()).pathname,'/');
      await activate(button('add'));
      await dialog.locator('#wfAccountEditor').waitFor();await assertFits(dialog.locator('.wf-sub-slot'));
      if(app==='chat'){
        const preset=dialog.locator('#wfAccountViewApps'),roles=dialog.locator('#wfAccount-role');
        await roles.selectOption('customer');assert.equal(await preset.isVisible(),false);
        await roles.selectOption('custom');await activate(preset);
        assert.equal(calls.includes('accounts.create'),false);
        assert.deepEqual(await dialog.locator('[data-permission]:checked').evaluateAll(rows=>rows.map(n=>n.dataset.permission).sort()),['chat.view','products.view','tasks.view']);
        for(const [key,value] of Object.entries({name:'New user',username:'fixture_new',newPassword:'Fixture-only-123',confirmPassword:'Fixture-only-123'}))
          await dialog.locator('#wfAccount-'+key).fill(value);
        await activate(dialog.locator('#wfAccountSave'));
        await dialog.locator('#wfAccountEditor').waitFor({state:'detached'});
        assert.ok(calls.includes('accounts.create'));
      }else{
        if(await page.locator('#wfTouchKeyboard[open]').isVisible())await page.keyboard.press('Escape');
      }
      await activate(button('back'));await select.waitFor();
      await activate(button('users'));await dialog.locator('#wfAccountsList').waitFor();await page.keyboard.press('Escape');await select.waitFor();
      assert.ok(calls.includes('companyJoin.list'));
    }
    failRead=true;await activate(button('refresh'));
    await page.waitForFunction(()=>!document.querySelector('[data-command=refresh]').disabled&&document.querySelector('.wf-sub-feedback').textContent);
    assert.equal(await button('renew').count(),0);assert.equal(await dialog.getByText('Fixture plan').count(),0);
    let release;
    failRead=false;holdRead=new Promise(resolve=>{release=resolve;});
    const pending=page.waitForRequest(req=>req.url()===origin+'/mark-subscriptions'&&req.postDataJSON()?.action==='subscription.status');
    await activate(button('refresh'));await pending;
    await page.evaluate(()=>WFCloud.invalidateSession('AUTH_REQUIRED'));release();
    await dialog.waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
  }catch(error){
    console.log({app,errors,calls:calls.slice(-12)});
    throw error;
  }
});
