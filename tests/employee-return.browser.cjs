'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='90000000-0000-4000-8000-000000000082';
for (const [engine,lang] of [[chromium,'ar'],[webkit,'ar'],[chromium,'fr'],[webkit,'ru']]) test('Employee save, return and two-step removal '+engine.name()+' '+lang,async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({
    userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36 MarkRobotAndroid/1.0.0 WowManagementAndroid/1',
    viewport:{width:lang==='ar'?390:320,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',
    reducedMotion:lang==='ar'?'reduce':'no-preference',locale:lang});
  page.setDefaultTimeout(12000);
  await require('./fixtures/seen-shell-prompts.cjs')(page);
  const actor={id:'49d48a70-2922-423a-bdeb-7c3eddfd7c40',role:'owner',
    name:'واو للأثاث',username:'fixture_login',status:'active',sessionVersion:1,
    permissions:['chat.view','chat.edit','invoices.view','products.view','finance.view','reports.view']};
  const identity={currentAccount:actor,accounts:[actor],audit:[],revision:1,allowedApps:['management','accounting','showroom','chat']};
  const employeeId='1717cbbb-2922-423a-bdeb-7c3eddfd7c40';
  const calls=[],errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
    if(u.pathname==='/wow-chat-status')return route.fulfill({json:{ok:true,enabled:true,staffPost:true,hours:24,
      members:[]}});
    if(u.pathname==='/wow-cloud'||u.pathname==='/mark-subscriptions'){
      const data=req.postDataJSON(),{action}=data;
      if(action==='accounts.create'){
        calls.push(action);
        assert.equal(data.payload.username,'fixture_login_2');
        const {role,name,username,permissions}=data.payload;
        identity.revision++;
        identity.accounts.push({id:employeeId,role,name,username,permissions,status:'active',sessionVersion:1});
        return route.fulfill({json:{ok:true,workspaceId,identity}});
      }
      if(action==='accounts.purgeEmployee'){
        calls.push(action);
        assert.equal(data.confirmUsername,'fixture_login_2');assert.equal(data.accountId,employeeId);
        assert.equal(data.confirmed,true);assert.equal(data.expectedRevision,identity.revision);
        identity.revision++;identity.accounts=[actor];
        return route.fulfill({json:{ok:true,workspaceId,identity}});
      }
      if(action==='auth.signIn'||action==='session.snapshot'||action==='session.touch')
        return route.fulfill({json:{ok:true,workspaceId,identity,session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}}});
      if(action==='subscription.status')return route.fulfill({json:{ok:true,subscription:{plan:'Fixture',expiresAt:'2027-01-05T18:30:00Z',active:true,hasAccess:true},requests:[]}});
      return route.fulfill({json:{ok:true,workspaceId,changes:[],cursor:0,hasMore:false,rooms:[],me:actor,members:[],messages:[],items:[],contacts:[],total:0}});
    }
    const file=path.resolve(root,'.'+u.pathname.replace(/\/$/,'/index.html'));
    if(req.method()!=='GET'||!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''}).catch(()=>{});}
  });
  await page.addInitScript(lang=>{localStorage.setItem('wf_lang',lang);localStorage.setItem('wf_theme',lang==='ar'?'dark':'light');},lang);
  await page.addInitScript(()=>{
    window.phoneCalls=[];
    window.phoneApps={chat:'installed',accounting:'missing',showroom:'missing'};
    window.WowManagementAppsPort={postMessage(message){
      window.phoneCalls.push(message);
      const [action,app]=message.split(':');
      const response=action==='status'?{action,apps:window.phoneApps}:{action,app,ok:true};
      queueMicrotask(()=>this.onmessage?.({data:JSON.stringify(response)}));
    }};
  });
  await page.goto(origin+'/?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
  await page.locator('#wfAccountLoginUsername').fill('fixture_login');
  await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
  await page.locator('#wfAccountLoginForm [type=submit]').tap();
  await page.locator('html[data-owner-view=apps] #wfCompanyApps').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const shot=async name=>{
    if(process.env.EMPLOYEE_PREVIEW){await page.waitForTimeout(260);await page.screenshot({path:path.join(process.env.EMPLOYEE_PREVIEW,engine.name()+'-'+lang+'-'+name+'.png')});}
  };
  await page.locator('[data-manage=chat]').tap();
  const section=page.locator('#wfSubscriptionDialog[open][data-app-manager]');
  const item=s=>section.locator(s);
  const tap=async s=>item(s).tap();
  await tap('[aria-controls=wfOwnerGroup-team]');
  await item('.wf-sub-slot').evaluate(slot=>{
    window.directoryBuilds=0;
    window.directoryWatch=new MutationObserver(changes=>{
      for(const change of changes)for(const node of change.addedNodes)
        if(node.id==='wfAccountsList')window.directoryBuilds++;
    });
    window.directoryWatch.observe(slot,{childList:true,subtree:true});
  });
  await tap('[data-command=add]');
  await item('#wfAccountEditor').waitFor();
  assert.equal(await page.evaluate(()=>window.directoryBuilds),0);
  const fill=(key,v)=>item('#wfAccount-'+key).fill(v);
  await fill('name','ليان أحمد');
  await fill('username','FIXTURE_LOGIN');
  await item('#wfUseLogin').waitFor();await shot('conflict');
  await tap('#wfAccountSave');assert.deepEqual(calls,[]);
  await tap('#wfUseLogin');assert.equal(await item('#wfAccount-username').inputValue(),'fixture_login_2');
  await fill('newPassword','Fixture-only-123');await fill('confirmPassword','Fixture-only-123');
  await shot('create');
  // Deliver a second submit in the same turn, before the service replies.
  await item('#wfAccountSave').evaluate(button=>button.addEventListener('click',()=>{
    window.saveLocked=button.disabled&&window.WFAccounts.saving;
    button.closest('form').dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
  },{once:true}));
  await tap('#wfAccountSave');
  const receipt=item('.wf-staff-receipt');
  await receipt.waitFor();
  assert.deepEqual(await page.evaluate(()=>{
    window.directoryWatch.disconnect();
    return [window.saveLocked,window.directoryBuilds];
  }),[true,0]);
  assert.equal(await item('#wfAccountEditor').count(),0);
  assert.equal(await item('[aria-controls=wfOwnerGroup-team]').getAttribute('aria-pressed'),'true');
  assert.match(await receipt.innerText(),/fixture_login_2/);
  assert.equal(await receipt.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
  await shot('return');assert.deepEqual(calls,['accounts.create']);
  await tap('[data-command=inviteEmployee]');
  assert.equal(await item('.wf-sub-slot select').first().inputValue(),employeeId);
  await tap('.wf-sub-head [data-command=back]');
  await page.evaluate(()=>WFCloud.refresh());
  await tap('[data-command=users]');
  const row='[data-account-id="'+employeeId+'"]';
  await item(row).waitFor();
  await shot('list');
  await tap(row+' > button');
  await tap('#wfAccountEmployeeAccess');
  assert.equal(await item('#wfPurgeLogin').count(),0);
  await tap('#wfAccountConfirm');
  await item('#wfPurgeLogin').fill('wrong');
  assert.equal(await item('#wfAccountConfirm').isDisabled(),true);
  await tap('#wfPurgeCancel');
  assert.equal(await item('#wfPurgeLogin').count(),0);
  await tap('#wfAccountEmployeeAccess');
  await shot('remove1');
  await tap('#wfAccountConfirm');
  await item('#wfPurgeLogin').fill('fixture_login_2');
  assert.equal(await item('#wfAccountConfirm').isDisabled(),true);
  await tap('#wfPurgeAccept');
  assert.equal(await item('#wfAccountConfirm').isDisabled(),false);
  await shot('remove2');
  assert.deepEqual(calls,['accounts.create']);
  await tap('#wfAccountConfirm');
  await item('#wfAccountsList').waitFor();
  assert.deepEqual(calls,['accounts.create','accounts.purgeEmployee']);
  assert.equal(await item(row).count(),0);
  await page.evaluate(()=>WFCloud.refresh());
  assert.equal(await item(row).count(),0);assert.deepEqual(errors,[]);
});
