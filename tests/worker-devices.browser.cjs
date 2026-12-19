'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='90000000-0000-4000-8000-000000000082';
for(const [engine,app,width,lang,role] of [
  [chromium,'chat',320,'ar','owner'],[webkit,'accounting',810,'en','owner'],
  [chromium,'showroom',1366,'tr','owner'],[chromium,'mark',390,'fr','owner'],
  [webkit,'chat',375,'ru','owner'],[chromium,'chat',390,'ar','custom'],[chromium,'management',360,'ar','owner']
])test([app,engine.name(),width,lang,role].join(' '),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const touch=width<1024,management=app==='management';
  const page=await browser.newPage({viewport:{width,height:800},isMobile:touch,hasTouch:touch,serviceWorkers:'block',
    ...(management?{userAgent:'MarkRobotAndroid/1 WowManagementAndroid/1'}:{}),
    reducedMotion:lang==='ar'?'reduce':'no-preference',locale:lang});
  page.setDefaultTimeout(9000);await require('./fixtures/seen-shell-prompts.cjs')(page);
  const errors=[],writes=[],reads=[];
  let holdNext;
  async function stallRead(){
    let requestSeen,unblock;
    const sent=page.waitForRequest(req=>req.url()===origin+'/wow-cloud'&&req.method()==='POST'&&req.postDataJSON().action==='workerDevices.list');
    const ready=new Promise(resolve=>{requestSeen=resolve;});
    const held=new Promise(resolve=>{unblock=resolve;});
    holdNext=()=>{requestSeen();return held;};
    await page.evaluate(()=>WFWorkerDevices.refresh());
    await sent;
    await ready;
    return unblock;
  }
  page.on('pageerror',error=>errors.push(error.message));
  const actor={id:'49d48a70-2922-423a-bdeb-7c3eddfd7c40',role,name:'Fixture Employee',username:'fixture_login',status:'active',sessionVersion:1,
    permissions:['chat.view','chat.edit','invoices.view','products.view','finance.view','reports.view']};
  const identity={currentAccount:actor,accounts:[actor],audit:[],revision:1,allowedApps:management?['management','accounting','chat']:['mark',app]};
  const employee={accountId:'1717cbbb-2922-423a-bdeb-7c3eddfd7c40',name:'Worker',username:'fixture_staff',
    mode:'approval',primaryBound:true,pairedCount:1};
  const invitations=[],accountOperations=[];
  if(management)identity.accounts.push({id:employee.accountId,role:'sales',status:'active',sessionVersion:1,
    name:employee.name,username:employee.username,permissions:['chat.view']});
  const roster=[employee];
  if(['ar','en','tr'].includes(lang))for(let i=1;i<=8;i++)roster.push({...employee,
    accountId:'1717cbbb-2922-423a-bdeb-7c3eddfd7c4'+i,name:i===1?'سَـعيد أحمد':'Worker '+i,
    username:'worker_'+i,mode:'manual',primaryBound:false,pairedCount:0});
  let pending=[{...employee,id:'12a3bcdd-3345-4621-92bd-123456789abc',deviceLabel:'<img src=x> Phone',
    createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+300000).toISOString()}];
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
    if(management&&u.pathname==='/wow-chat-status')
      return route.fulfill({json:{ok:true,enabled:true,staffPost:true,hours:24,members:[]}});
    if(management&&u.pathname==='/wow-team-entry'){
      const data=req.postDataJSON();invitations.push(data);
      assert.equal(req.headers().authorization,'Bearer fixture');
      assert.deepEqual(data,{action:'team.issue',accountId:employee.accountId});
      if(invitations.length===3)return route.fulfill({json:{ok:true,workspaceId,companyName:'Fixture',
        tokenHash:'ab'.repeat(32),apps:['chat','accounting']}});
      return route.fulfill({status:403,json:{ok:false,error:{code:invitations.length===1?'EMPLOYEE_DEVICE_BLOCKED':'DEVICE_SINGLE_ONLY'}}});
    }
    if(u.pathname==='/wow-cloud'||u.pathname==='/mark-subscriptions'){
      const data=req.postDataJSON(),{action}=data;
      if(action==='auth.signIn'||action==='session.snapshot'||action==='session.touch')
        return route.fulfill({json:{ok:true,workspaceId,identity,session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}}});
      if(action==='sync.pull')return route.fulfill({json:{ok:true,workspaceId,changes:[],cursor:0,hasMore:false}});
      if(management&&action.startsWith('accounts.')){
        accountOperations.push(action);
        return route.fulfill({json:{ok:true,devices:[{accountId:employee.accountId,blocked:true,boundAt:new Date().toISOString()}]}});
      }
      if(action==='workerDevices.list'){
        reads.push(data);
        assert.equal(req.headers().authorization,'Bearer fixture');
        assert.equal('workspaceId' in data,false);
        const json=structuredClone({ok:true,workers:data.pendingOnly?[]:roster,requests:pending});
        if(!data.pendingOnly&&holdNext){
          const wait=holdNext;holdNext=null;
          await wait();
          return route.fulfill({json}).catch(()=>{}); // An aborted background read may already be gone.
        }
        return route.fulfill({json});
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
  const capture=async id=>{if(process.env.WORKER_PREVIEW)await page.screenshot({path:path.join(process.env.WORKER_PREVIEW,'worker-'+(management?'management-':'')+lang+'-'+id+'.png')});};
  try{
    await page.goto(origin+(app==='mark'||management?'':'/'+app)+'/?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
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
    if(lang==='fr'){
      // The close button must dismiss the request currently shown even if its replacement had the same count.
      const original=pending[0].id;
      pending[0].id='124ffddd-3345-4621-92bd-123456789abc';
      await page.evaluate(()=>{window.firstNotice=document.querySelector('.wf-worker-notice');WFWorkerDevices.refresh();});
      await page.waitForFunction(()=>!window.firstNotice.isConnected&&document.querySelector('.wf-worker-notice'));
      await activate(page.locator('.wf-worker-notice [data-device-action=close]'));
      pending[0].id=original;
      await page.evaluate(()=>WFWorkerDevices.refresh());
      await action('review').waitFor();
    }
    if(app==='chat'&&lang==='ar')await page.evaluate(()=>{
      const calls=[],listeners=new Set(),state={status:'ready',owner:true,bound:false,canEnable:true};
      const set=change=>{Object.assign(state,change);for(const listener of listeners)listener(state);};
      window.testDevice={calls,listeners,set};
      window.WFPush={...window.WFPush,getSnapshot:()=>({...state}),subscribe:fn=>{listeners.add(fn);return ()=>listeners.delete(fn);},
        async enable(){calls.push('enable');set({status:'enabled',bound:true,canEnable:false,canTest:true});},
        async test(){
          calls.push('test');set({busy:true,canTest:false});
          await new Promise(resolve=>{window.testDevice.release=resolve;});
          set({busy:false,canTest:true,feedback:'testQueued'});
        }};
    });
    const hiddenReads=[];
    if(management)page.on('request',req=>{
      if(req.method()==='POST'&&new URL(req.url()).pathname==='/wow-chat-status')hiddenReads.push(req.postDataJSON().action);
    });
    if(app==='accounting')await page.evaluate(()=>WFWorkerDevices.open());
    else await activate(action('review'));
    await dialog.locator('.wf-worker-card').waitFor();await capture('panel');
    if(management)assert.equal(await dialog.locator('.wow-status-control').count(),0);
    assert.equal(await dialog.locator('.wf-worker-code').textContent(),'12A3BC');
    assert.equal(await dialog.locator('.wf-worker-details img').count(),0);
    assert.equal(await dialog.locator('.wf-sub-slot').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    assert.match(await dialog.locator('.wf-worker-time').textContent(),/^\d+:\d{2}$/);
    if(roster.length>5){
      const query=dialog.locator('input[type=search]'),picker=dialog.locator('[data-device-worker]');
      const matches=dialog.locator('.wf-worker-results button'),filterCount=reads.length;
      assert.equal(await picker.inputValue(),employee.accountId);
      await query.fill('unknown-employee');
      assert.equal(await matches.count(),0);assert.equal(await action('save').isVisible(),false);
      assert.ok(await dialog.locator('.wf-worker-matches').textContent());
      await query.fill('سعيد');
      assert.equal(await matches.count(),1);
      assert.equal(await picker.inputValue(),employee.accountId,'search must not silently retarget a policy change');
      if(touch)await matches.first().tap();else await matches.first().press('Enter');
      assert.equal(await picker.inputValue(),roster[1].accountId);
      assert.ok(await dialog.locator('input[value=manual]').isChecked());
      assert.ok(await action('save').isDisabled());
      await query.fill('@WORKER_2');
      assert.equal(await matches.count(),1);
      await query.press('Escape');assert.equal(await query.inputValue(),'');
      assert.ok(await dialog.isVisible());assert.equal(await picker.inputValue(),roster[1].accountId);
      await picker.selectOption(employee.accountId);
      assert.ok(await dialog.locator('input[value=approval]').isChecked());
      assert.equal(writes.length,0);assert.equal(reads.length,filterCount,'search uses only authorized local data');
      await action('save').scrollIntoViewIfNeeded();await capture('policy');
      assert.ok(await dialog.locator('.wf-sub-slot').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      assert.ok(await dialog.locator('.wf-worker-policy label').evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().height>=44)));
    }
    if(['accounting','showroom'].includes(app)){
      assert.match(await dialog.locator('.wf-worker-alerts').textContent(),/WOW CHAT/);
      assert.equal(await action('push').count(),0);
    }
    if(lang==='ar'&&!management){
      const notify=action('push');
      assert.deepEqual(await page.evaluate(()=>testDevice.calls),[]);
      await activate(notify);
      assert.equal(await notify.getAttribute('data-push-action'),'test');
      await notify.evaluate(el=>el.click());
      assert.deepEqual(await page.evaluate(()=>testDevice.calls),['enable']);
      await activate(notify);
      assert.equal(await notify.isDisabled(),true);
      await page.evaluate(()=>testDevice.release());
      await page.waitForFunction(()=>document.querySelector('.wf-worker-alerts').textContent.includes(WFCallPushStatus.text('testQueued')));
      assert.deepEqual(await page.evaluate(()=>testDevice.calls),['enable','test']);
      await page.evaluate(()=>testDevice.set({status:'denied',bound:false,canTest:false}));
      assert.equal(await notify.getAttribute('data-push-action'),'refresh');
      await page.evaluate(()=>testDevice.set({owner:false,status:'enabled',bound:true,canTest:true}));
      assert.equal(await notify.isVisible(),false);
      await page.evaluate(()=>testDevice.set({owner:true}));
      assert.deepEqual(await page.evaluate(()=>testDevice.calls),['enable','test']);
    }
    const decision=lang==='en'?'reject':'approve';
    const unblock=lang==='en'||lang==='ar'?await stallRead():null;
    await activate(action(decision));
    unblock?.();
    assert.equal(await dialog.locator('.wf-worker-alerts').isVisible(),false);
    await page.evaluate(()=>WFWorkerDevices.refresh());
    assert.equal(await page.evaluate(()=>WFWorkerDevices.open()),true);
    assert.equal(await dialog.count(),1);
    assert.equal(await action('confirm').isVisible(),true);
    if(lang==='tr'){
      // Lock and resume while a decision is open. A stale confirm must never be actionable.
      await page.evaluate(()=>{
        const button=document.querySelector('[data-device-action=confirm]');
        Object.defineProperty(document,'hidden',{configurable:true,value:true});
        document.dispatchEvent(new Event('visibilitychange'));
        button.click();
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
        button.click();
      });
      await action('confirm').waitFor({state:'detached'});
      await dialog.locator('.wf-worker-card').waitFor();
      assert.equal(writes.length,0);
      await activate(action(decision));
    }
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
    if(lang==='en'){
      pending=[{...employee,id:'3857cddd-3345-4621-92bd-123456789abc',deviceLabel:'Old phone',
        createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+60000).toISOString()}];
      employee.pairedCount++;
      await page.evaluate(()=>WFWorkerDevices.refresh());
      await dialog.locator('.wf-worker-card').waitFor();
      assert.ok(await radio.isChecked());
      assert.ok(await action('save').isEnabled());
      await activate(action('reject'));
      await page.clock.setFixedTime(Date.now()+61000);
      await dialog.locator('.wf-worker-empty').waitFor();
      assert.equal(await action('confirm').count(),0);
      assert.ok(await radio.isChecked());
      assert.ok(await action('save').isEnabled());
      pending=[];
    }
    const release=lang==='ar'?await stallRead():null;
    await activate(action('save'));release?.();
    assert.equal(writes.length,1);
    await action('confirm').press('Enter');
    await radio.waitFor();
    assert.equal(await radio.isChecked(),true);
    assert.equal(writes.length,2);assert.equal(writes[1].accountId,employee.accountId);
    assert.equal(writes[1].expectedMode,'approval');assert.equal(writes[1].confirmed,true);
    await activate(dialog.locator('[data-command=back]'));
    if(management){
      await dialog.waitFor({state:'detached'});
      assert.deepEqual(hiddenReads,[],'A device approval must not fetch unrelated status settings');
      await page.evaluate(()=>WFSubscriptionWorkspace.open());
      await dialog.locator('.wf-sub-plan').waitFor({state:'attached'});
      roster.reverse();
      await activate(dialog.locator('[aria-controls=wfOwnerGroup-team]'));
      for(const kind of ['details','devices']){
        await activate(dialog.locator('[data-command=pair]'));
        assert.equal(await dialog.locator('.wf-sub-slot .wf-sub-picker select').inputValue(),'');
        assert.equal(await dialog.locator('.wf-team-issue').count(),0);
        await dialog.locator('.wf-sub-slot .wf-sub-picker select').selectOption(employee.accountId);
        await activate(dialog.locator('.wf-team-issue'));
        const review=dialog.locator('.wf-team-review');
        await review.waitFor();
        assert.ok(await review.evaluate(b=>b.offsetHeight>=44&&b.scrollWidth<=b.clientWidth+1));
        assert.ok(await dialog.locator('.wf-sub-slot').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        assert.match(await dialog.locator('.wf-team-card [role=status]').innerText(),kind==='details'?/محظور/:/واحد/);
        await review.evaluate(button=>button.click());
        assert.equal(await dialog.getAttribute('data-team'),'pair');
        await activate(review);
        if(kind==='details'){
          await dialog.locator('#wfAccountViewDevice').waitFor();
          assert.match(await dialog.locator('.wf-account-detail-head').innerText(),/fixture_staff/);
          await activate(dialog.locator('#wfAccountEmployeeAccess'));
          assert.match(await dialog.locator('#wfAccountConfirmTitle').innerText(),new RegExp(employee.name));
          assert.deepEqual(accountOperations,[]);
          await activate(dialog.locator('.wf-account-confirmation button:not(#wfAccountConfirm)').first());
          await activate(dialog.locator('#wfAccountViewDevice'));
          await dialog.locator('#wfAccountDeviceStatus').waitFor();
          assert.deepEqual(accountOperations,['accounts.devices']);
        }else{
          const picker=dialog.locator('[data-device-worker]');
          await picker.waitFor();
          assert.equal(await picker.inputValue(),employee.accountId);
          const absent=roster.pop();
          await page.evaluate(()=>WFWorkerDevices.refresh());
          await page.waitForFunction(()=>document.querySelector('[data-device-worker]')?.value==='');
          assert.equal(await action('save').count(),0);
          roster.push(absent);
        }
        await activate(dialog.locator('[data-command=back]'));
      }
      assert.equal(invitations.length,2);
      await activate(dialog.locator('[data-command=pair]'));
      await dialog.locator('.wf-sub-slot .wf-sub-picker select').selectOption(employee.accountId);
      await activate(dialog.locator('.wf-team-issue'));
      await dialog.locator('.wf-team-qr svg').waitFor();
      assert.equal(await dialog.locator('.wf-team-apps span').count(),2);
      await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.inviteCopy=text;}}}));
      await activate(dialog.locator('.wf-team-actions button').last());
      assert.equal(await page.evaluate(()=>window.inviteCopy),'https://apps.wowfurniture.com.tr/team/#'+'ab'.repeat(32));
      assert.equal(invitations.length,3);
      await activate(dialog.locator('[data-command=back]'));
      await activate(dialog.locator('[data-command=add]'));
      await dialog.locator('#wfAccount-role').selectOption('custom');
      await activate(dialog.locator('#wfAccountViewApps'));
      await activate(dialog.locator('#wfPermissionGranted'));
      const rows=dialog.locator('.wf-account-permission-row:visible');
      assert.equal(await rows.count(),3);
      const search=dialog.locator('#wfPermissionSearch');
      await search.fill('zzzz');
      assert.equal(await rows.count(),0);
      await dialog.locator('.wf-account-filter-empty').waitFor();
      await search.press('Enter');
      await search.fill('');
      assert.equal(await rows.count(),3);
      assert.deepEqual(await dialog.locator('input[data-permission]:checked').evaluateAll(els=>els.map(e=>e.dataset.permission).sort()),['chat.view','products.view','tasks.view']);
      assert.ok(await dialog.locator('.wf-sub-slot').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      if(process.env.WORKER_PREVIEW)await capture('permissions');
      assert.equal(writes.length,2,'Invitation review must never approve or change device policy');
      assert.deepEqual(errors,[]);return;
    }
    await dialog.getByText('Fixture',{exact:true}).waitFor();
    await activate(dialog.locator('[data-command=devices]'));
    await dialog.locator('.wf-worker-empty').waitFor();
    await page.evaluate(()=>document.documentElement.dataset.wfAccountState='signed-out');
    await dialog.waitFor({state:'detached'});
    assert.equal(await page.locator('.wf-worker-notice').count(),0);
    if(lang==='ar')assert.equal(await page.evaluate(()=>testDevice.listeners.size),0);
    assert.deepEqual(errors,[]);
  }catch(error){await capture('error');console.error(errors,reads.length,writes.length);throw error;}
});
