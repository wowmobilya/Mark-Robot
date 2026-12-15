'use strict';
const { test }=require('node:test');
const assert=require('node:assert/strict'),path=require('node:path');
const { chromium,webkit }=require('playwright');
const origin='https://markrobot.wowfurniture.com.tr',root=path.resolve(__dirname,'..');
const workspaceId='90000000-0000-4000-8000-000000000082';
const uid=i=>'49d48a70-2922-423a-bdeb-'+String(i).padStart(12,'0');
const cases=[
  [chromium,360,'ar','owner'],[webkit,810,'en','owner'],[chromium,1280,'tr','owner'],
  [chromium,390,'fr','owner',false],[chromium,390,'ru','custom'],[chromium,412,'en','owner',true,'accounting'],
  [chromium,393,'ar','owner',true,'showroom',true]
];
for(const [engine,width,lang,role,available=true,app='showroom',legacy=false] of cases)test(['Order mail',engine.name(),width,lang,role,app].join(' '),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const touch=width<1000;
  const page=await browser.newPage({viewport:{width,height:800},isMobile:touch,hasTouch:touch,serviceWorkers:'block',
    locale:lang,reducedMotion:lang==='ar'?'reduce':'no-preference'});
  page.setDefaultTimeout(10000);await require('./fixtures/seen-shell-prompts.cjs')(page);
  const errors=[],writes=[],calls=[];
  page.on('pageerror',err=>errors.push(err.message));
  const actor={id:uid(1),role,name:'Example',username:'fixture_login',status:'active',sessionVersion:1,
    permissions:['chat.view','invoices.view','products.view','reports.view','finance.view','settings.view','accounts.edit']};
  const identity={currentAccount:actor,accounts:[actor],audit:[],revision:1,allowedApps:app==='showroom'?['mark','showroom','accounting']:['mark','accounting']};
  const customers=Array.from({length:26},(_,i)=>({id:uid(i+2),name:'Example '+(i+1),email:'m•••@example.test'}));
  const stats={queued:4,accepted:1,delivered:3,failed:0,skipped:2};
  const stages=['pending','manufacturing','ready','delivered'];
  let saved={mode:'off',version:0,language:lang,customerIds:[],...(!legacy?{stages:['pending'],includeItems:true}:{})},conflict=false;
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
    if(url.pathname==='/wow-cloud'||url.pathname==='/mark-subscriptions'){
      const data=req.postDataJSON(),{action}=data;
      if(['auth.signIn','session.snapshot','session.touch'].includes(action))
        return route.fulfill({json:{ok:true,workspaceId,identity,session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}}});
      if(action==='subscription.status')return route.fulfill({json:{ok:true,subscription:{plan:'Fixture',expiresAt:null,active:true,hasAccess:true},requests:[]}});
      if(action==='sync.pull')return route.fulfill({json:{ok:true,workspaceId,changes:[],cursor:0,hasMore:false}});
      if(action.startsWith('subscription.orderMail.')){
        calls.push(data);
        assert.equal(url.pathname,'/mark-subscriptions');assert.equal(req.headers().authorization,'Bearer fixture');
        assert.equal(data.workspaceId,workspaceId);assert.equal(role,'owner');
        if(!available)return route.fulfill({json:{ok:true,workspaceId,available:false}});
        if(action.endsWith('.set')){
          writes.push(data);
          assert.equal(data.version,saved.version);
          if(conflict)return route.fulfill({status:409,json:{ok:false,error:{code:'CONFLICT'}}});
          saved={version:data.version+1,mode:data.mode,customerIds:data.customerIds,language:data.language,
            stages:data.stages,includeItems:data.includeItems};
        }
        const results=customers.filter(c=>c.name.includes(data.search||'')),offset=data.offset||0;
        return route.fulfill({json:{ok:true,workspaceId,available,...saved,customers:results.slice(offset,offset+25),total:results.length,stats}});
      }
      return route.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:false,items:[],total:0}});
    }
    const file=path.resolve(root,'.'+url.pathname.replace(/\/$/,'/index.html'));
    if(req.method()!=='GET'||!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''}).catch(()=>{});}
  });
  await page.addInitScript(lang=>{localStorage.setItem('wf_lang',lang);localStorage.setItem('wf_theme',lang==='ar'?'dark':'light');},lang);
  const hit=locator=>touch?locator.tap():locator.click();
  await page.addLocatorHandler(page.locator('#wfPermissionWelcome[open]'),async box=>hit(box.locator('[data-welcome-action=later]')));
  await page.goto(origin+'/'+app+'/?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
  await page.locator('#wfAccountLoginUsername').fill('fixture_login');await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
  await hit(page.locator('#wfAccountLoginForm [type=submit]'));
  await page.locator('html[data-wf-account-state=ready]').waitFor();
  if(role==='owner'){
    await hit(page.locator('#headerSettingsBtn'));await hit(page.locator('#wf-settings-tab-subscription'));
  }else{
    await hit(page.locator('#desktopSidebarToggle'));await hit(page.locator('.wf-nav-settings .wf-group-toggle'));
    await hit(page.locator('#wfSidebarSubscription'));
  }
  const dialog=page.locator('#wfSubscriptionDialog'),panel=dialog.locator('.wf-order-mail');
  await dialog.getByText('Fixture',{exact:true}).waitFor();
  if(role!=='owner'||!available||app!=='showroom'||legacy){
    assert.equal(await panel.isVisible(),false);assert.equal(calls.length,!available||legacy?1:0);
    assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);return;
  }
  const summary=panel.locator(':scope > summary'),by=k=>panel.locator('[data-mail='+k+']');
  const fits=async()=>assert.deepEqual(await panel.evaluate(el=>[el,el.parentElement,...el.querySelectorAll('button,.wom-line,.wom-sample,.wom-content,.wom-letter,.wom-progress li')]
    .filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.className)),[]);
  await hit(summary);await hit(summary);await hit(summary);
  await panel.locator('.wom-stats strong').first().waitFor();
  assert.deepEqual(await panel.locator('.wom-stats strong').allTextContents(),['4','1','3','0','2']);
  assert.equal(await by('off').getAttribute('aria-pressed'),'true');
  const stage=key=>panel.locator('[data-stage='+key+']');
  const symbols=['📥','🛠️','✨','📦'];
  assert.deepEqual(await panel.locator('[data-stage] .wom-emoji[aria-hidden=true]').allTextContents(),symbols);
  if(!touch){
    await by('all').press('Tab');
    assert.ok(await by('allStages').evaluate(el=>el===document.activeElement));
    await by('allStages').press('Tab');
    assert.ok(await stage('pending').evaluate(el=>el.matches(':focus-visible')&&getComputedStyle(el).outlineStyle==='solid'));
  }
  const sample=panel.locator('.wom-sample'),sampleStage=panel.locator('.wom-sample-stage');
  const titles=[];
  assert.equal(await panel.locator('.wom-live').getAttribute('data-mode'),'off');
  assert.match(await panel.locator('.wom-live').innerText(),/26/);
  const stamp=panel.locator('summary .wom-avatar');
  await stamp.evaluate(img=>img.decode());
  assert.equal(await stamp.getAttribute('src'),'/assets/wow-mail-avatar.jpg');
  await hit(by('allStages'));assert.equal(await panel.locator('[data-stage][aria-pressed=true]').count(),4);
  await hit(by('cancel'));assert.equal(await panel.locator('[data-stage][aria-pressed=true]').count(),1);
  await hit(panel.locator('.wom-preview summary'));
  assert.ok(await panel.locator('.wom-superseded').isVisible());
  const logo=sample.locator('.wom-brand img');
  assert.equal(await logo.getAttribute('src'),'/assets/wow-order-ivory.jpg');
  await logo.evaluate(img=>img.decode());
  assert.deepEqual(await logo.evaluate(img=>[img.getAttribute('width'),img.getAttribute('height'),
    img.clientWidth===img.parentElement.clientWidth,getComputedStyle(img).filter,getComputedStyle(img).mixBlendMode]),
    ['600','174',true,'none','normal']);
  if(lang==='ar'){
    assert.equal(await by('basic').innerText(),'بدون المنتجات والكميات');
    assert.match(await panel.locator('.wom-superseded').innerText(),/حتى لو لم تختر المرحلة الجديدة/);
  }
  await hit(sample.locator('li button').nth(2));
  assert.equal(await sample.locator('li button').nth(2).evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
  assert.equal(await sampleStage.inputValue(),'ready');assert.equal(await stage('ready').getAttribute('aria-pressed'),'false');
  assert.ok(await sample.locator('li button').nth(2).evaluate(el=>el===document.activeElement));
  for(const [i,key] of stages.entries()){
    await sampleStage.selectOption(key);
    titles.push(await sample.locator('b').innerText());
    assert.deepEqual(await sample.locator('.wom-emoji[aria-hidden=true]').allTextContents(),symbols);
    assert.equal(await sample.locator('li[aria-current=step] .wom-emoji').innerText(),symbols[i]);
    assert.equal(await sample.locator('li:visible').count(),4);
    assert.equal(await sample.locator('li[aria-current=step]').count(),1);
    assert.equal(await sample.locator('li').nth(i).getAttribute('aria-current'),'step');
    assert.deepEqual(await sample.locator('strong bdi[dir=ltr]').allTextContents(),['WOW-0052','WOW-0052']);
    assert.equal(await panel.locator('.wom-preview>small').isVisible(),i!==0);
  }
  assert.equal(new Set(titles).size,4);assert.equal(await by('review').isVisible(),false);
  const greeting=await sample.locator('.wom-greeting').innerText();
  await hit(by('basic'));assert.equal(await sample.locator('.wom-item').count(),0);
  assert.equal(await sample.locator('.wom-greeting').innerText(),greeting);
  await fits();
  await hit(by('items'));
  assert.deepEqual(await sample.locator('.wom-item bdi[dir=ltr]').allTextContents(),['× 1','× 2']);
  if(lang==='ar')assert.deepEqual(await sample.locator('.wom-item span').allTextContents(),['خزانة عاجية بواجهات جوزية','طاولة جانبية']);
  await sampleStage.selectOption('pending');await hit(panel.locator('.wom-preview summary'));
  assert.deepEqual(writes,[]);
  await hit(by('selected'));assert.equal(await by('review').isDisabled(),true);
  const row=panel.locator('[data-customer]').first();
  await hit(row);await fits();
  await hit(by('next'));await panel.locator('[data-customer="'+customers[25].id+'"]').waitFor();
  await hit(row);
  const search=panel.locator('input[type=search]');
  if(width===810){
    await hit(search);await hit(page.locator('#wfTouchKeyboard [data-key="7"]'));
    await hit(page.locator('#wfTouchKeyboard [data-action=done]'));
  }else{
    await search.fill('Example 7');await hit(by('search'));
  }
  await panel.locator('[data-customer="'+customers[6].id+'"]').waitFor();
  await hit(row);await panel.locator('.wom-language').selectOption('ru');await hit(panel.locator('.wom-preview summary'));
  assert.equal(await panel.locator('.wom-sample').getAttribute('dir'),'ltr');
  assert.match(await panel.locator('.wom-sample').innerText(),/Подтверждение заказа/);
  assert.match(await panel.locator('.wom-sample').innerText(),/info@wowfurniture\.com\.tr/);
  await fits();
  if(process.env.ORDER_PREVIEW){
    for(const [label,el] of [['start',summary],['sample',panel.locator('.wom-preview')]]){
      await el.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
      await page.screenshot({path:path.join(process.env.ORDER_PREVIEW,'mail-'+width+'-'+label+'.png')});
    }
  }
  await hit(by('review'));assert.deepEqual(writes,[]);await hit(by('cancel'));assert.deepEqual(writes,[]);
  await hit(by('selected'));await hit(row);await hit(by('next'));await panel.locator('[data-customer="'+customers[25].id+'"]').waitFor();
  await hit(row);await hit(stage('pending'));assert.equal(await by('review').isDisabled(),true);
  await hit(stage('delivered'));await hit(stage('manufacturing'));await hit(by('basic'));await hit(by('review'));
  assert.equal(await panel.locator('.wom-reviewed>div').count(),2);
  assert.match(await panel.locator('.wom-reviewed-stages').innerText(),/ · /);
  await hit(stage('ready'));assert.equal(await by('confirm').count(),0);await hit(by('review'));
  await by('confirm').press('Enter');await by('review').waitFor({state:'hidden'});
  assert.deepEqual(writes,[{workspaceId,action:'subscription.orderMail.set',version:0,language:lang,mode:'selected',
    customerIds:[customers[0].id,customers[25].id],stages:stages.slice(1),includeItems:false}]);
  assert.equal(await by('basic').getAttribute('aria-pressed'),'true');
  assert.equal(await stage('pending').getAttribute('aria-pressed'),'false');
  await hit(by('all'));await hit(by('review'));await hit(by('confirm'));await by('review').waitFor({state:'hidden'});
  assert.equal(await panel.locator('.wom-live').getAttribute('data-mode'),'all');
  assert.equal(writes.length,2);assert.equal(saved.mode,'all');assert.deepEqual(saved.customerIds,[]);
  conflict=true;await hit(by('off'));await hit(by('review'));await hit(by('confirm'));
  await panel.locator('.wom-editor:empty').waitFor({state:'attached'});
  assert.equal(writes.length,3);assert.equal(saved.mode,'all');
  await hit(by('refresh'));await by('all').waitFor();assert.equal(await by('all').getAttribute('aria-pressed'),'true');
  assert.equal(writes.length,3);conflict=false;
  for(const key of stages.slice(1))await hit(stage(key));
  assert.equal(await by('review').isDisabled(),true);
  await hit(by('off'));await hit(by('review'));await hit(by('confirm'));await by('review').waitFor({state:'hidden'});
  assert.equal(writes.length,4);assert.equal(saved.mode,'off');assert.deepEqual(saved.customerIds,[]);
  assert.deepEqual(saved.stages,stages.slice(1));assert.equal(saved.includeItems,false);
  await hit(by('all'));await hit(by('review'));
  identity.allowedApps=['mark','accounting'];identity.revision++;
  await page.evaluate(()=>WFCloud.refresh());await dialog.waitFor({state:'detached'});
  assert.equal(writes.length,4);assert.deepEqual(errors,[]);
});
