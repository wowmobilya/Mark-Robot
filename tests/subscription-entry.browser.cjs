'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='61000000-0000-4000-8000-000000000123';
const endpoint=origin+'/functions/v1/wow-cloud';
const plans=[
  [chromium,'mark','ar',390,844,true,'اشتراك شركة'],
  [chromium,'chat','ar',320,568,false,'اشتراك شركة'],
  [webkit,'accounting','tr',568,320,true,'Abonelik'],
  [chromium,'showroom','fr',390,844,true,'Abonnement'],
  [webkit,'chat','ru',768,1024,false,'Подписка'],
  [chromium,'accounting','en',1366,768,false,'Subscribe']
];
for(const [engine,app,lang,width,height,dark,caption] of plans){
  test([app,lang,engine.name(),width+'x'+height,'owner application and invitation'].join(' '),async t=>{
    const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
    t.after(()=>browser.close());
    const mobile=width<1000;
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,locale:lang,serviceWorkers:'block',
      colorScheme:dark?'dark':'light',reducedMotion:dark?'reduce':'no-preference'});
    page.setDefaultTimeout(9000);
    const calls=[],errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(({dark,lang})=>{
      localStorage.setItem('wf_theme',dark?'dark':'light');
      localStorage.setItem('wf_lang',lang);
    },{dark,lang});
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
        body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint,workspaceId:lang==='en'?null:workspaceId,publishableKey:'test'})});
      if(url.pathname==='/platform/')return route.fulfill({contentType:'text/html',body:'<main>Owner activation</main>'});
      if(request.method()==='POST'){
        const body=request.postDataJSON();
        if(body.action==='subscription.apply'){
          calls.push({url:url.pathname,headers:request.headers(),body});
          if(lang==='ar'&&calls.length===1)return route.abort();
          if(lang==='ar'&&calls.length===2)return route.fulfill({status:429,json:{ok:false,error:{code:'RATE_LIMITED'}}});
          if(lang==='ar'&&calls.length===3)return route.fulfill({json:{ok:true,id:body.requestId,state:'approved'}});
          if(lang==='ar'&&calls.length===4)return route.fulfill({json:{ok:true,id:workspaceId,state:'pending'}});
          return route.fulfill({json:{ok:true,id:body.requestId,state:'pending'}});
        }
        return route.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:false}});
      }
      const file=path.resolve(root,'.'+url.pathname.replace(/\/$/,'/index.html'));
      if(request.method()!=='GET'||!file.startsWith(root+path.sep))return route.abort();
      try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
    });
    const tap=el=>mobile?el.tap():el.click();
    const checkWidth=async el=>assert.ok(await el.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().left>=-1&&e.getBoundingClientRect().right<=innerWidth+1));
    await page.goto(origin+(app==='mark'?'/?wf-cloud=employee&workspace='+workspaceId:'/'+app+'/'),{waitUntil:'domcontentloaded'});
    const options=page.locator('#wowEntryOptions'),reader=page.locator('#wfEntrySheet-companyQr');
    const tab=page.locator('#wfSubscriptionTab'),box=page.locator('#wfSubscriptionEntry');
    await options.waitFor();await page.locator('#wfStartupCover').waitFor({state:'hidden'});
    if(lang==='ar'){
      for(const [key,label] of [['en','Subscribe or join'],['ar','اشتراك أو انضمام']]){
        await tap(page.locator('#wfAccountLanguage'));
        await tap(page.locator('.wf-login-language-option[data-lang="'+key+'"]'));
        assert.equal(await options.locator('.wow-entry-caption').innerText(),label);
      }
    }
    await checkWidth(options);await tap(options);await tab.waitFor();
    assert.equal(await tab.innerText(),caption);
    await tap(tab);
    const company=box.locator('[name=companyName]'),contact=box.locator('[name=contact]'),name=box.locator('[name=name]');
    const send=box.locator('button[type=submit]'),status=box.locator('[role=alert]');
    await company.waitFor();
    await reader.evaluate(el=>Promise.allSettled(el.getAnimations({subtree:true}).filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished)));
    await checkWidth(reader);await checkWidth(tab);await checkWidth(box);
    if(process.env.MARK_PREVIEW)await page.screenshot({path:path.join(root,'work','subscription-'+lang+'.png')});
    assert.equal(await reader.locator('.wf-join-form').isVisible(),false);
    assert.equal(await reader.locator('input[type=password]:visible').count(),0);
    if(lang==='ar'){
      const customer=reader.locator('.wf-entry-modes button').last();
      assert.equal(await customer.innerText(),'انضمام عميل');
      await tap(customer);
      const password=reader.locator('.wf-join-form [autocomplete=new-password]');
      await password.fill('Fixture-not-to-be-forwarded');
      await tap(tab);
      assert.equal(await password.inputValue(),'');
    }
    await company.fill(' Test Company ');await company.press('Enter');
    assert.ok(await name.evaluate(e=>e===document.activeElement));
    await name.fill(' Owner ');await contact.fill('not-a-contact');await tap(send);
    assert.equal(await contact.getAttribute('aria-invalid'),'true');
    assert.equal(calls.length,0);
    await contact.fill(lang==='ar'?'+٩٠ ١٢٣ ٤٥٦ ٧٨٩٠':'test@example.org');
    if(lang==='ar'){
      await page.context().setOffline(true);await tap(send);
      assert.equal(calls.length,0);await page.context().setOffline(false);
      for(const text of ['تأكيد','كثيرة','تأكيد','تأكيد']){
        await tap(send);await status.filter({hasText:text}).waitFor();
        await box.locator('form[aria-busy=false]').waitFor();
        assert.equal(await box.locator('form').isVisible(),true);
      }
    }
    await box.locator('form').evaluate(form=>{form.requestSubmit();form.requestSubmit();});
    const activate=box.locator('.wf-request-invite');await activate.waitFor();
    assert.equal(calls.length,lang==='ar'?5:1);
    for(const call of calls){
      assert.equal(call.url,'/functions/v1/mark-subscriptions');
      assert.equal(call.headers.authorization,undefined);
      assert.equal(call.headers.apikey,'test');
      assert.match(call.body.replyToken,/^[0-9a-f]{64}$/);
      assert.deepEqual(call.body,{action:'subscription.apply',app,requestId:calls[0].body.requestId,replyToken:calls[0].body.replyToken,
        name:'Owner',companyName:'Test Company',contact:lang==='ar'?'+90 123 456 7890':'test@example.org'});
    }
    assert.equal(await contact.inputValue(),'');
    await tap(activate);
    const link=reader.locator('input[type=url]:not([readonly])'),key='wf.ownerActivation.return.v1';
    const invitation=origin+'/platform/?setup='+workspaceId+'#invite='+'d'.repeat(64);
    await link.fill(invitation.replace(origin,'https://invalid.test'));await link.press('Enter');
    assert.equal(await page.evaluate(k=>sessionStorage.getItem(k),key),null);
    await link.fill(invitation);await link.press('Enter');await page.waitForURL(invitation);
    const hint=await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),key);
    assert.deepEqual(hint,{app,workspaceId,createdAt:hint.createdAt});
    assert.ok(Number.isFinite(hint.createdAt));
    assert.deepEqual(errors,[]);
  });
}

for(const [app,role,permissions] of [
  ['chat','sales',['customers.view','invoices.view']],
  ['showroom','carpentry',['manufacturing.view']],
  ['accounting','custom',[]]
])test(app+' pairs existing accounts and gates employees missing app permissions',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,isMobile:true,locale:'ar',serviceWorkers:'block'});
  page.setDefaultTimeout(8500);
  await require('./fixtures/seen-shell-prompts.cjs')(page);
  const actor={id:'49d48a70-2922-423a-bdeb-7c3eddfd7c40',name:'Test',username:'staff',status:'active',role,permissions,sessionVersion:1};
  const identity={currentAccount:actor,accounts:[actor],revision:1,audit:[],allowedApps:['mark','chat','showroom','accounting']};
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint,workspaceId,publishableKey:'test'})});
    if(req.method()==='POST'){
      const {action,username,...data}=req.postDataJSON();
      if(action==='auth.signIn'&&username!==actor.username)
        return route.fulfill({status:403,json:{ok:false,error:{code:username.toUpperCase()}}});
      if(['auth.signIn','session.snapshot','session.touch'].includes(action))
        return route.fulfill({json:{ok:true,workspaceId,identity,session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}}});
      if(action==='subscription.status'){
        requests.push(data);
        return route.fulfill({json:{ok:true,subscription:{plan:'Test',expiresAt:null,active:true,hasAccess:false},requests:[]}});
      }
      return route.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:false}});
    }
    const file=path.resolve(root,'.'+url.pathname.replace(/\/$/,'/index.html'));
    if(req.method()!=='GET'||!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await page.addInitScript(()=>localStorage.setItem('wf_lang','ar'));
  await page.goto(origin+'/'+app+'/?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
  const username=page.locator('#wfAccountLoginUsername'),password=page.locator('#wfAccountLoginPassword');
  const submit=async value=>{
    await username.fill(value);await password.fill('Fixture-only-secret');await page.locator('#wfAccountLoginForm [type=submit]').tap();
  };
  if(app==='chat'){
    const options=page.locator('#wowEntryOptions'),reader=page.locator('#wfEntrySheet-companyQr');
    for(const [code,copy] of [['device_limit_reached','الحد المسموح'],['subscription_expired','انتهى اشتراك'],['device_already_bound','خلال دقيقتين']]){
      await submit(code);await page.locator('#wfAccountLoginStatus').filter({hasText:copy}).waitFor();
      assert.equal(await password.inputValue(),'');
    }
    assert.equal(await options.innerText(),'ربط هذا الجهاز');
    await options.tap();
    const proof=Buffer.from(JSON.stringify({tokenHash:'d'.repeat(64),workspaceId,userId:actor.id})).toString('base64url');
    const link=reader.locator('input[type=url]:not([readonly])');
    await link.fill(origin+'/?wf-cloud=employee&workspace='+workspaceId+'#wf-device-pair='+proof);
    await link.press('Enter');await reader.locator('.wf-qr-continue').waitFor();
    assert.equal(await link.inputValue(),'');
    await reader.locator('.wf-entry-sheet-close').tap();
  }
  await submit(actor.username);
  const gate=page.locator('.wf-app-restricted');
  await gate.locator('[data-command=title]').tap();
  await page.locator('#wfSubscriptionDialog [data-command=access]').waitFor();
  assert.equal(requests[0].workspaceId,workspaceId);
  assert.equal(requests[0].app,app);
  assert.equal(await page.evaluate(app=>WFAccountAccess.appAllowed(app),app),false);
  assert.deepEqual(errors,[]);
});
