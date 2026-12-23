'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='90000000-0000-4000-8000-000000000082';
const cases=[
  [chromium,'mark',390,'ar','owner',false,'Management'],
  [chromium,'mark',392,'en','owner',false,'Management'],
  [chromium,'mark',1024,'en','owner',false,'Management'],
  [chromium,'mark',412,'tr','owner',true,'Management'],
  [chromium,'mark',360,'en','custom',false,'Management'],
  [chromium,'mark',414,'en','owner',false,'Full'],
  [chromium,'mark',412,'ar','owner',false],
  [chromium,'showroom',360,'ar','custom',false],
  [webkit,'accounting',810,'en','owner',false],
  [chromium,'chat',390,'ar','owner',false],
  [chromium,'accounting',1366,'tr','custom',true],
  [chromium,'showroom',390,'fr','owner',false],
  [chromium,'accounting',412,'ru','custom',false]
];
for(const [engine,app,width,lang,role,denied,edition] of cases)test([edition,app,engine.name(),width,lang,role,denied?'paused':'visible'].join(' '),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const touch=width<1024,management=edition==='Management';
  const chatOnly=management&&width===392;
  const chosen=management?(denied?'management':'accounting'):app;
  const page=await browser.newPage({...(edition?{userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36 MarkRobotAndroid/1.0.0 Wow'+edition+'Android/1'}:{}),viewport:{width,height:800},isMobile:touch,hasTouch:touch,serviceWorkers:'block',
    reducedMotion:lang==='ar'?'reduce':'no-preference',locale:lang});
  page.setDefaultTimeout(13500);await require('./fixtures/seen-shell-prompts.cjs')(page);
  const errors=[],writes=[],requests=[],calls=[];let failRead=false,holdRead;
  page.on('pageerror',error=>errors.push(error.message));
  const actor={id:'49d48a70-2922-423a-bdeb-7c3eddfd7c40',role,name:'Fixture Employee',username:'fixture_login',status:'active',sessionVersion:1,
    permissions:['chat.view','chat.edit','invoices.view','products.view','finance.view','reports.view']};
  const identity={currentAccount:actor,accounts:[actor],audit:[],revision:1,allowedApps:denied?['chat']:chatOnly?['management','chat']:management?['management','accounting','showroom','chat']:['mark',app]};
  const employee={id:'1717cbbb-2922-423a-bdeb-7c3eddfd7c40',role:'sales',name:'Worker',username:'fixture_staff',
    version:'a'.repeat(32),active:true,denied:[],locked:[],ownerDenied:[],missing:[]};
  if(role==='owner')identity.accounts.push({...employee,status:'active',sessionVersion:1,permissions:['chat.view']});
  const pairings=[];let invalidPair=false;
  let statusEnabled=true,hours=24,rewardsEnabled=false,loseReceipt=false;
  const changes=[];
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
    if(u.pathname==='/wow-chat-status'){
      assert.equal(req.headers().authorization,'Bearer fixture');
      const {action,...data}=req.postDataJSON();
      assert.equal('workspaceId' in data,false);
      // The inbox may prefetch its own read-only list on idle, never settings.
      if(app==='chat'&&action==='chat.status.list'){
        assert.deepEqual(data,{});
        return route.fulfill({json:{ok:true,items:[],enabled:true,canPost:true,hours:24}});
      }
      assert.equal(management,true);assert.equal(role,'owner');
      if(action==='chat.status.settings')return route.fulfill({json:{ok:true,enabled:statusEnabled,staffPost:true,hours,
        members:[{id:employee.id,name:'Test',canView:true,canPost:true,canEdit:true}]}});
      if(action==='chat.status.restrict')assert.deepEqual(data,{id:employee.id,canView:true,canPost:false});
      else{
        assert.equal(action,'chat.status.configure');assert.equal(data.staffPost,true);
        changes.push([action,data.enabled,data.hours]);
        statusEnabled=data.enabled;hours=data.hours;
      }
      return route.fulfill({json:{ok:true,...data}});
    }
    if(u.pathname==='/wow-cloud'||u.pathname==='/mark-subscriptions'){
      const data=req.postDataJSON(),{action}=data;calls.push(action);
      if(action==='auth.signIn'||action==='session.snapshot'||action==='session.touch')
        return route.fulfill({json:{ok:true,workspaceId,identity,session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}}});
      if(management&&action==='customerAutomation.get'){
        assert.equal(role,'owner');assert.equal(denied,false);
        assert.equal(req.headers().authorization,'Bearer fixture');assert.equal(u.pathname,'/wow-cloud');
        assert.deepEqual(data,{workspaceId,action});
        return route.fulfill({json:{ok:true,revision:0,whatsapp:false,sms:false,
          providers:{whatsapp:false,sms:false},customers:[]}});
      }
      if(management&&action.startsWith('workerRewards.')){
        assert.equal(role,'owner');assert.equal(denied,false);
        assert.equal(req.headers().authorization,'Bearer fixture');
        assert.equal('workspaceId' in data,false);
        if(action==='workerRewards.notice'){
          // A write can succeed but its read-back may be incomplete. Retry must only read.
          if(loseReceipt){loseReceipt=false;return route.fulfill({json:{ok:true,canManage:true}});}
          return route.fulfill({json:{ok:true,enabled:rewardsEnabled,canManage:true,latest:null}});
        }
        assert.equal(action,'workerRewards.enable');assert.equal(data.confirmed,true);
        assert.match(data.requestId,/^[a-f0-9-]{36}$/i);rewardsEnabled=data.enabled;changes.push([action,data.enabled]);
        return route.fulfill({json:{ok:true}});
      }
      if(action==='founder.message.list'){
        assert.equal(management,true);assert.equal(role,'owner');assert.equal(denied,false);
        assert.equal(req.headers().authorization,'Bearer fixture');
        assert.equal('workspaceId' in data,false);
        return route.fulfill({json:{ok:true,workspaceId,companyName:'Company',ownerName:actor.name,founderName:'Founder 725',messages:[],next:null}});
      }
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
      if(action==='accounts.devices'){
        assert.equal(role,'owner');assert.equal(data.accountId,employee.id);
        return route.fulfill({json:{ok:true,devices:[],total:0}});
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
  if(management&&width===390)await page.addInitScript(()=>{
    window.phoneActions=[];
    window.WowManagementExitPort={postMessage:action=>window.phoneActions.push(action)};
  });
  const activate=el=>touch?el.tap():el.click();
  const dialog=page.locator('#wfSubscriptionDialog');
  const button=id=>dialog.locator('[data-command="'+id+'"]');
  const assertFits=async locator=>assert.equal(await locator.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  try{
    await page.goto(origin+(app==='mark'?'':'/'+app)+'/?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
    await page.locator('#wfAccountLoginUsername').fill('fixture_login');await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
    await activate(page.locator('#wfAccountLoginForm [type=submit]'));
    await page.locator('html[data-wf-account-state=ready]').waitFor();
    if(edition)assert.equal(await page.locator('html').getAttribute('data-wow-edition'),edition.toLowerCase());
    if(management){
      for(const route of ['cad','mark-designer','assistant','server-admin','smart-studio','weather-day'])
        assert.equal(await page.evaluate(id=>WFAccountAccess.canRoute(id),route),false);
      if(denied||role!=='owner'){
        await page.locator('.wf-app-restricted[open]').waitFor();
        assert.equal(await page.locator('#wfCompanyApps:visible,.wf-company-badge:visible').count(),0);
        assert.equal(await page.evaluate(()=>WFAccountAccess.canRoute('dashboard')),false);
        if(role!=='owner')return;
        await activate(page.locator('.wf-app-restricted [data-command=title]'));
        await dialog.getByText('Fixture plan').waitFor();
        assert.equal(await dialog.locator('select').inputValue(),'management');
        assert.equal(await dialog.locator('.wf-sub-team,.wf-sub-member-apps').count(),0);
        await activate(button('access'));await activate(button('confirm'));
        await dialog.locator('.wf-sub-row').waitFor();
        assert.equal(writes[0].app,'management');assert.deepEqual(errors,[]);return;
      }
      await page.locator('#wfCompanyApps').waitFor();
      const hub=page.locator('html[data-owner-view=apps]');
      await hub.waitFor();
      const cards=page.locator('.wf-owner-row');
      assert.deepEqual(await cards.locator('button[data-manage]').evaluateAll(list=>list.map(x=>x.dataset.manage)),
        ['accounting','showroom','chat']);
      assert.equal(await cards.locator('img').evaluateAll(imgs=>imgs.filter(i=>i.complete&&i.naturalWidth>0).length),3);
      assert.equal(await page.locator('#wowHomeDock:visible,#wfHomeDock:visible').count(),0);
      for(const key of (chatOnly?['chat']:['accounting','showroom','chat'])){
        await activate(cards.locator('[data-manage='+key+']'));
        if(key==='chat'){
          await dialog.locator('[data-group=chat]:visible').waitFor();
          assert.equal(await dialog.locator('[data-group=team],[data-group=plan]').evaluateAll(list=>list.every(n=>n.hidden)),true);
          await activate(dialog.locator('[aria-controls=wfOwnerGroup-plan]'));
        }
        await dialog.getByText('Fixture plan').waitFor();
        if(key==='chat')await activate(dialog.locator('[aria-controls=wfOwnerGroup-chat]'));
        assert.equal(await dialog.locator('select').inputValue(),key);
        if(key==='chat'){
          const automation=dialog.locator('.wow-customer-automation');
          assert.equal(calls.includes('customerAutomation.get'),false);
          await activate(automation.locator(':scope > summary'));
          await automation.locator('[role=switch]:disabled').first().waitFor();
          assert.equal(await automation.locator('[role=switch]:disabled').count(),2);
          assert.equal(calls.filter(x=>x==='customerAutomation.get').length,1);
          assert.equal(calls.includes('customerAutomation.set'),false);
          await activate(automation.locator(':scope > summary'));
          const panel=dialog.locator('[data-group=chat] .wow-status-control');
          assert.equal(await panel.locator('[data-feature=rewards]').count(),0);
          assert.equal(await dialog.locator('[data-group=team] [data-feature=rewards]').count(),1);
          const feature=key=>dialog.locator('[data-feature='+key+']');
          const pickGroup=key=>activate(dialog.locator('[aria-controls=wfOwnerGroup-'+key+']'));
          const toggle=key=>feature(key).locator('[role=switch]');
          const checked=(key,state)=>feature(key).locator('[role=switch][aria-checked='+state+']:enabled').waitFor();
          await checked('status',true);await pickGroup('team');await checked('rewards',false);await pickGroup('chat');
          if(process.env.WOW_CONTROLS_PREVIEW)await panel.screenshot({path:path.join(process.env.WOW_CONTROLS_PREVIEW,'owner-'+width+'.png')});
          await activate(panel.locator('summary'));
          await panel.locator('input[type=number]').waitFor();
          await activate(panel.locator('.wsc-presets button').nth(1));
          await toggle('status').evaluate(b=>{b.click();b.click();});
          await checked('status',false);
          assert.equal(await panel.locator('input[type=number]').inputValue(),'6');
          const review=async accept=>{
            await activate(toggle('rewards'));
            await activate(page.locator('.wf-app-dialog[open] '+(accept?'.btn-p':'.btn-s')));
          };
          await pickGroup('team');await review(false);await checked('rewards',false);
          assert.equal(changes.length,1);
          await review(true);await checked('rewards',true);await pickGroup('chat');
          await activate(toggle('status'));await checked('status',true);
          await pickGroup('team');loseReceipt=true;
          await review(true);
          await activate(feature('rewards').locator('.wsc-retry'));await checked('rewards',false);
          await pickGroup('chat');await activate(panel.locator('button[type=submit]'));
          await panel.locator('.wsc-panel .wsc-msg').filter({hasText:/✓/}).waitFor();
          await checked('status',true);
          assert.deepEqual(changes,[['chat.status.configure',false,24],['workerRewards.enable',true],
            ['chat.status.configure',true,24],['workerRewards.enable',false],['chat.status.configure',true,6]]);
          await panel.locator('select').selectOption('read');
          await panel.locator('.wsc-panel .wsc-msg').filter({hasText:/✓/}).waitFor();
          await assertFits(panel);
        }
        assert.equal(await dialog.evaluate(el=>el.tagName),'SECTION');
        await activate(button('back'));await dialog.waitFor({state:'detached'});
      }
      assert.equal(writes.length,0);
      const chatCount=page.locator('.wf-owner-inbox .wf-owner-label');
      assert.equal(await page.evaluate(()=>Boolean(window.WFChatEntry)),false);
      assert.equal(await page.evaluate(()=>WFAccountAccess.canRoute('chat')),false);
      await chatCount.waitFor({state:'hidden'});
      await activate(page.locator('.wf-owner-inbox'));
      const contact=page.locator('dialog.wfm-dialog[open]');
      await contact.getByText('Founder 725').waitFor();
      await assertFits(contact);
      await activate(contact.locator('.wfm-close'));await contact.waitFor({state:'detached'});
      assert.equal(calls.includes('chat.rooms'),false);
      assert.equal(calls.includes('founder.message.send'),false);
      assert.equal(calls.includes('founder.call.start'),false);
      await activate(page.locator('.wf-owner-alerts'));
      await page.locator('#page-notifications.active').waitFor();
      await page.evaluate(()=>goBack());
      await page.locator('#page-dashboard.active').waitFor();
      if(!chatOnly){
        await activate(page.locator('.mk-workspace-choice[data-workspace=accounting]'));
        await page.locator('html[data-owner-view=work] #mkWork .mk-launch').waitFor();
        await page.keyboard.press('Escape');await hub.waitFor();
        await activate(page.locator('.mk-workspace-choice[data-workspace=showroom]'));
        await activate(page.locator('.wf-owner-back'));await hub.waitFor();
      }
      if(width===390){
        await activate(page.locator('.mk-workspace-choice[data-workspace=accounting]'));
        await page.locator('html[data-owner-view=work]').waitFor();
        await page.evaluate(()=>goBack());await hub.waitFor();
        for(const key of ['background','leave']){
          await page.evaluate(()=>toggleSidebar());
          const group=page.locator('#sidebar .wf-nav-settings'),entry=group.locator('[data-owner-action='+key+']');
          if(!await entry.isVisible())await activate(group.locator('.wf-group-toggle'));
          await activate(entry);
          await page.locator('#sidebar.open').waitFor({state:'detached'});
        }
        assert.deepEqual(await page.evaluate(()=>window.phoneActions),['background','open']);
      }else assert.equal(await page.locator('[data-owner-action]').count(),0);

      if(chatOnly){
        assert.deepEqual(await page.locator('.mk-workspace-choice').evaluateAll(nodes=>nodes.map(n=>n.dataset.workspace)),[]);
        assert.equal(calls.includes('sync.pull'),false);
        for(const route of ['reports','cart','cashboxes','create-invoice','invoices'])
          assert.equal(await page.evaluate(id=>WFAccountAccess.canRoute(id),route),false);
        await page.evaluate(()=>showPage('chat'));
        assert.equal(await page.locator('#page-chat.active').count(),0);
        assert.deepEqual(errors,[]);return;
      }
      assert.equal(await page.locator('.mk-workspace-choice').count(),2);
      if(width===390){
        // A focus event during initial boot is intentionally ignored by verifyResume.
        // Wait for a settled session before simulating revocation on the next focus.
        await page.waitForFunction(()=>!document.documentElement.classList.contains('wf-booting')&&!WFAccountAccess.isRevalidating());
        await page.evaluate(()=>showPage('finance'));
        await page.locator('#page-finance.active').waitFor();
        identity.allowedApps=identity.allowedApps.filter(id=>id!=='accounting');identity.revision++;
        await page.evaluate(async()=>{window.dispatchEvent(new Event('focus'));await WFAccountAccess.whenRevalidated();});
        await page.locator('#page-dashboard.active').waitFor();
        assert.equal(await page.evaluate(()=>WFAccountAccess.appAllowed('accounting')),false);
        assert.equal(await page.evaluate(()=>WFAccountAccess.canRoute('finance')),false);
        identity.allowedApps.push('accounting');identity.revision++;
        await page.evaluate(()=>WFCloud.refresh());
      }
      for(const key of ['showroom','accounting','showroom','accounting'])
        await activate(page.locator('.mk-workspace-choice[data-workspace='+key+']'));
      if(process.env.EDITION_PREVIEW)await page.screenshot({path:path.join(process.env.EDITION_PREVIEW,'dashboard-'+width+'.png')});
      await assertFits(page.locator('#mkWork'));
      await activate(page.locator('#wfCompanyApps'));
    }else if(denied)await activate(page.locator('.wf-app-restricted [data-command=title]'));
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
    const badge=page.locator('.wf-company-badge:not([hidden])');
    assert.equal(await badge.count(),role==='owner'?1:0);
    const select=dialog.locator('.wf-sub-picker select');
    assert.deepEqual(await select.locator('option').evaluateAll(rows=>rows.map(row=>row.value)),[...(app==='mark'&&!management?['mark']:[]),'showroom','chat','accounting']);
    assert.equal(await select.inputValue(),chosen);
    await assertFits(dialog);await assertFits(dialog.locator('.wf-sub-body'));
    if(management)await activate(dialog.locator('[aria-controls=wfOwnerGroup-team]'));
    assert.equal(await button('users').isVisible(),role==='owner');
    assert.equal(await button('pair').isVisible(),role==='owner');
    if(management){
      if(width===390){
        await activate(button('pair'));
        const slot=dialog.locator('.wf-sub-slot');
        await slot.locator('select').selectOption(employee.id);
        await activate(slot.locator('.wf-team-iphone'));
        // With one permitted app an explicit iPhone tap must issue directly.
        assert.equal(await slot.locator('[data-iphone-app]').count(),0);
        await slot.locator('.wf-team-qr svg').waitFor();
        assert.match(await slot.locator('.wf-team-steps').innerText(),/Safari/);
        await assertFits(slot);assert.deepEqual(pairings,[employee.id]);
        await activate(button('back'));
      }
      await activate(dialog.locator('[aria-controls=wfOwnerGroup-plan]'));
      const apps=dialog.locator('.wf-sub-app-strip');
      assert.equal(await apps.locator('button').count(),3);
      assert.equal(await apps.locator('[aria-pressed=true]').getAttribute('data-plan'),chosen);
      await assertFits(apps);
      for(const value of ['showroom','accounting','chat']){
        await activate(apps.locator('[data-plan="'+value+'"]'));
        assert.equal(await select.inputValue(),value);
        assert.equal(await apps.locator('[aria-pressed=true]').getAttribute('data-plan'),value);
      }
      await dialog.getByText('Fixture plan').waitFor();
      assert.equal(writes.length,0);
      await capture('app-control');
      await activate(dialog.locator('[aria-controls=wfOwnerGroup-team]'));
      await activate(button('devices'));await dialog.locator('.wf-sub-slot').waitFor();
      identity.allowedApps=identity.allowedApps.filter(id=>id!=='management');
      identity.revision++;
      await page.evaluate(()=>WFCloud.refresh());
      await dialog.waitFor({state:'detached'});
      await page.locator('.wf-app-restricted[open]').waitFor();
      assert.equal(await page.evaluate(()=>WFAccountAccess.canRoute('chat')),false);
      assert.equal(await page.locator('#wfCompanyApps:visible').count(),0);
      assert.deepEqual(errors,[]);return;
    }
    const target=app==='chat'?'showroom':'chat';
    if(!denied)await select.selectOption(target);
    await activate(button('access'));assert.equal(writes.length,0);
    await activate(button('cancel'));assert.equal(writes.length,0);
    await activate(button('access'));await activate(button('confirm'));
    await dialog.locator('.wf-sub-row').waitFor();
    assert.equal(writes.length,1);assert.equal(writes[0].kind,'access');assert.equal(writes[0].app,denied?app:target);
    assert.equal(writes[0].workspaceId,workspaceId);assert.match(writes[0].requestId,/^[a-f0-9-]{36}$/);
    assert.equal(await button('access').count(),0);
    if(!denied)await select.selectOption(chosen);
    await activate(button('renew'));await button('confirm').press('Enter');
    await page.waitForFunction(()=>document.querySelector('#wfSubscriptionDialog .wf-sub-row')&&!document.querySelector('#wfSubscriptionDialog [data-command=renew]'));
    assert.equal(writes.length,2);assert.equal(writes[1].kind,'renew');assert.equal(writes[1].app,chosen);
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
        // Touch WebKit can present the editor keyboard during the Back tap.
        // Dismiss it through the real control, then retry the same navigation.
        await page.addLocatorHandler(page.locator('#wfTouchKeyboard[open]'),async pad=>{
          await activate(pad.locator('[data-action=done]:visible').first());
        },{times:1});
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
    assert.equal(await page.locator('.wf-company-badge:visible,#wfCompanyApps:visible').count(),0);
    assert.deepEqual(errors,[]);
  }catch(error){
    console.log({app,errors,calls:calls.slice(-12)});
    throw error;
  }
});
