'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='90000000-0000-4000-8000-000000000082';
for (const [engine,lang] of [[chromium,'ar'],[webkit,'en']]) test('Owner guide, localized help, disposal and isolation '+engine.name()+' '+lang,async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({
    userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36 MarkRobotAndroid/1.0.0 WowManagementAndroid/1',
    viewport:{width:320,height:568},isMobile:true,hasTouch:true,serviceWorkers:'block',
    reducedMotion:lang==='ar'?'reduce':'no-preference',locale:lang});
  page.setDefaultTimeout(12000);
  await require('./fixtures/seen-shell-prompts.cjs')(page);
  const actor={id:'49d48a70-2922-423a-bdeb-7c3eddfd7c40',role:'owner',
    name:'Fixture Employee Name',username:'fixture_login',status:'active',sessionVersion:1,
    permissions:['chat.view','chat.edit','invoices.view','products.view','finance.view','reports.view']};
  const customer={...actor,id:'49d48a70-2922-423a-bdeb-7c3eddfd7c42',role:'customer',name:'أحمد',username:'ahmed22'};
  const identity={currentAccount:actor,accounts:[actor,customer],audit:[],revision:1,allowedApps:['management','accounting','showroom','chat']};
  const turns=[], deliveries=[];
  await page.addInitScript(()=>{window.updateCalls=[];window.WowAppUpdatesPort={postMessage:name=>window.updateCalls.push(name)};});
  await page.addInitScript(()=>{
    window.placed=false;window.offers=0;window.callEvents=[];
    window.WowRobotCalls={postMessage(){}};
    window.MarkAdminVoice={postMessage:data=>callEvents.push(JSON.parse(data).action)};
    window.WowRobotShortcut={postMessage:op=>{
      if(op==='pin')offers++;
      queueMicrotask(()=>WowRobotShortcut.onmessage?.({data:op==='pin'?'requested':placed?'placed':'absent'}));
    }};
  });
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.pathname==='/'){
      let html=require('node:fs').readFileSync(path.join(root,'index.html'),'utf8');
      // The packaged Android shell may inject the management guide separately.
      if(!html.includes('management/guide.js'))html=html.replace('<script src="management/dashboard.js',
        '<link rel="stylesheet" href="/platform/assistant/guide-call.css"><script defer src="/platform/assistant/guide-call.js"></script><script defer src="/management/guide.js"></script><script src="management/dashboard.js');
      if(!html.includes('management/robot-drafts.js'))html=html.replace('<script src="management/dashboard.js',
        '<link rel="stylesheet" href="/management/robot-drafts.css"><script defer src="/management/robot-drafts.js"></script><script src="management/dashboard.js');
      return route.fulfill({contentType:'text/html',body:html});
    }
    if(u.origin!==origin)return route.abort();
    if(u.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
    if(u.pathname==='/wow-chat-status')return route.fulfill({json:{ok:true,enabled:true,staffPost:true,hours:24,
      members:Array.from({length:84},(_,i)=>({
        id:'1717cbbb-2922-423a-bdeb-'+String(i+1).padStart(12,'0'),
        name:i===83?'آخر عضو':('Name'.repeat(12)+' '+i),canView:true,canPost:true,canEdit:true}))}});
    if(u.pathname==='/mark-admin-guide'||u.pathname==='/wow-cloud'||u.pathname==='/mark-subscriptions'){
      const {action}=req.postDataJSON();
      if(action==='chat.people')return route.fulfill({json:{ok:true,people:[{id:customer.id,username:customer.username,owner:false}]}});
      if(action==='chat.direct')return route.fulfill({json:{ok:true,roomId:'f59c9fe1-536f-4de3-bbf7-91d460790015'}});
      if(action==='chat.rooms')return route.fulfill({json:{ok:true,rooms:[{kind:'group',id:'f59c9fe1-536f-4de3-bbf7-91d460790004',name:'Assembly'}]}});
      if(action==='chat.send'){deliveries.push(req.postDataJSON());return route.fulfill({json:{ok:true,id:'123'}});}
      if(action==='guide.owner'){
        turns.push(req.postDataJSON());
        return route.fulfill({json:{ok:true,answer:'remote fixture'}});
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
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/');
  const trigger=page.locator('.wf-owner-guide'),dialog=page.locator('#wowOwnerGuide');
  await page.locator('#wfAccountLoginUsername').fill('fixture_login');
  assert.equal(await trigger.isVisible(),false);
  await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
  await page.locator('#wfAccountLoginForm [type=submit]').tap();
  await page.locator('html[data-owner-view=apps] #wfCompanyApps').waitFor();
  await trigger.tap({timeout:3600});await dialog.waitFor();
  const pin=dialog.locator('[data-owner-pin]');
  await pin.tap();assert.equal(await page.evaluate(()=>offers),1);
  // A prompt is not proof of placement. The real launcher state wins.
  assert.equal(await pin.isVisible(),true);
  await page.evaluate(()=>{window.placed=true;window.dispatchEvent(new Event('focus'));});
  await pin.waitFor({state:'hidden',timeout:1800});
  assert.equal(await dialog.locator('[data-pin-state]').isVisible(),false);
  await page.evaluate(()=>{window.placed=false;window.dispatchEvent(new Event('focus'));});
  await pin.waitFor({timeout:1500});
  assert.equal(await page.evaluate(()=>callEvents.includes('begin')),false);
  await dialog.locator('.ms-close').tap();
  await dialog.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>WFManagementDashboard.openRobotShortcut('type')),true);
  await page.waitForFunction(()=>document.activeElement?.matches('.mg-input'),null,{timeout:5000});
  assert.equal(await page.evaluate(()=>callEvents.includes('begin')),false);
  await dialog.locator('.ms-close').tap();await dialog.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>WFManagementDashboard.openRobotShortcut(true)),true);
  await page.waitForFunction(()=>callEvents.includes('begin'),null,{timeout:6000});
  assert.equal(await page.evaluate(()=>callEvents.filter(a=>a==='begin').length),1);
  await dialog.locator('.mg-end').tap();
  await dialog.locator('.ms-close').tap();
  await dialog.waitFor({state:'detached'});
  await trigger.tap();await dialog.waitFor();
  assert.equal(await page.evaluate(()=>WOWOwnerGuide.isActive()),true);
  const input=dialog.locator('.mg-input');
  await input.fill(lang==='ar'?'مين علمك؟':'Who made you?');await input.press('Enter');
  assert.equal(await dialog.locator('.mg-info-box .mg-note').isVisible(),false);
  await dialog.locator('.mg-info').tap();
  assert.equal(await dialog.locator('.mg-credit,[data-credit]').count(),0);
  assert.ok(await dialog.locator('.mg-info-box .mg-note').isVisible());
  await dialog.locator('.mg-info').tap();
  await dialog.locator('.mg-answer').filter({hasText:lang==='ar'?/المهندس معتز/:/Moataz Bellah/}).waitFor({timeout:2500});
  assert.equal(turns.length,0);
  const bounds=await dialog.evaluate(el=>[...el.querySelectorAll('button:not([hidden]),input')].filter(x=>x.getClientRects().length).every(x=>{
    const r=x.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.height>=40;
  }));
  assert.ok(bounds);
  await dialog.locator('.ms-close').tap();
  await dialog.waitFor({state:'detached'});
  await trigger.tap();await dialog.waitFor();
  assert.equal(await dialog.locator('.mg-log').innerText(),'');
  await input.fill('General workflow help');await input.press('Enter');
  await dialog.getByText(/remote fixture/).waitFor({timeout:3000});
  assert.equal(turns.length,1);assert.ok(!JSON.stringify(turns[0]).includes('fixture_login'));
  await dialog.locator('.mg-quick').tap();
  await dialog.locator('.mg-group').tap();
  await dialog.locator('[data-draft-field=text]').fill('راجع الطلب');
  await dialog.locator('[data-draft-action=chat]').tap({timeout:2500});
  await dialog.locator('.mg-draft-roster button').filter({hasText:'Assembly'}).tap({timeout:3500});
  assert.equal(deliveries.length,0);
  await dialog.locator('[data-draft-action=send]').tap();
  await dialog.locator('.mg-answer').filter({hasText:'Assembly'}).waitFor({timeout:3500});
  assert.equal(deliveries.length,1);assert.equal(deliveries[0].text,'راجع الطلب');
  assert.equal(deliveries[0].roomId,'f59c9fe1-536f-4de3-bbf7-91d460790004');
  await input.fill('جهز بروفرمة لأحمد فيها طاولتين بسعر ٧٥ دولار وابعثها بعد ما أكدلك');await input.press('Enter');
  const confirm=dialog.locator('[data-quote=send]');
  await confirm.waitFor();
  assert.equal(deliveries.length,1);
  // Returning to a verified owner may pause commands but never wipes the
  // conversation, starts input, or resubmits a question.
  const pause=await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;delete document.visibilityState;
    document.dispatchEvent(new Event('visibilitychange'));
    const view=document.getElementById('wowOwnerGuide');
    return [view?.open,view?.getAttribute('aria-busy'),view?.querySelector('.mg-host')?.inert,WOWOwnerGuide.isActive()];
  });
  assert.deepEqual(pause,[true,'true',true,false]);
  await page.waitForFunction(()=>WOWOwnerGuide.isActive(),null,{timeout:4500});
  await dialog.getByText(/remote fixture/).waitFor({timeout:1500});
  assert.equal(await dialog.locator('.mg-host').evaluate(el=>el.inert),false);
  assert.equal(turns.length,1);
  await confirm.waitFor();
  assert.equal(await dialog.locator('.mg-draft-total').innerText(),'150.00 USD');
  assert.equal(deliveries.length,1);
  if(process.env.QUOTE_PROOFS)await page.screenshot({animations:'disabled',path:path.join(process.env.QUOTE_PROOFS,'management-review-'+lang+'.png')});
  await confirm.tap();
  await dialog.locator('.mg-quote').waitFor({state:'detached'});
  assert.equal(deliveries.length,2);
  assert.equal(deliveries[1].roomId,'f59c9fe1-536f-4de3-bbf7-91d460790015');
  assert.match(deliveries[1].text,/150\.00 USD/);
  // Simulate a changed identity between a response and the dashboard listener.
  // Every stale decision must fail synchronously even before the event arrives.
  const rejected=await page.evaluate(()=>{
    const original=window.WFAccountAccess,current=original.service.getSnapshot();
    const actor=current.currentAccount;
    const changed=[
      {...current,workspaceId:'90000000-0000-4000-8000-000000000099'},
      {...current,currentAccount:{...actor,id:'other'},userId:'other'},
      {...current,currentAccount:{...actor,role:'employee'}},
      {...current,currentAccount:{...actor,status:'suspended'}},
      {...current,currentAccount:{...actor,sessionVersion:actor.sessionVersion+1}},
      {...current,currentAccount:{...actor,permissions:[]}},
      {...current,authGeneration:'new-session'},
      {...current,authenticated:false}
    ];
    try{
      const denied=changed.map(snapshot=>{
        window.WFAccountAccess={...original,service:{request:original.service.request,getSnapshot:()=>snapshot}};
        return !WOWOwnerGuide.isActive();
      });
      window.WFAccountAccess={...original,appAllowed:()=>false};
      denied.push(!WOWOwnerGuide.isActive());
      window.WFAccountAccess={...original,isRevalidating:()=>true};
      denied.push(!WOWOwnerGuide.isActive());
      return denied;
    }finally{window.WFAccountAccess=original;}
  });
  assert.ok(rejected.every(Boolean),JSON.stringify(rejected));
  assert.equal(await page.evaluate(()=>WOWOwnerGuide.isActive()),true);
  await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='locked';window.dispatchEvent(new Event('wf-account-access-change'));});
  await dialog.waitFor({state:'detached',timeout:2000});
  assert.equal(await page.evaluate(()=>WOWOwnerGuide.isActive()),false);
  assert.deepEqual(errors,[]);
});
