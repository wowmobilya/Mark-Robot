'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='90000000-0000-4000-8000-000000000082';
for (const [engine,lang] of [[chromium,'ar'],[webkit,'en']]) test('Management owner responsive '+engine.name()+' '+lang,async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({
    userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36 MarkRobotAndroid/1.0.0 WowManagementAndroid/1',
    viewport:{width:320,height:568},isMobile:true,hasTouch:true,serviceWorkers:'block',
    reducedMotion:lang==='ar'?'reduce':'no-preference',locale:lang});
  page.setDefaultTimeout(12000);
  await require('./fixtures/seen-shell-prompts.cjs')(page);
  // Management pins its own release independently of the shared web shell.
  const {seenKey,standaloneReleases}=require('../release-notes.js');
  await page.addInitScript(key=>localStorage.setItem(key,'1'),seenKey('main',standaloneReleases.management));
  const actor={id:'49d48a70-2922-423a-bdeb-7c3eddfd7c40',role:'owner',
    name:'Fixture Employee Name',username:'fixture_login',status:'active',sessionVersion:1,
    permissions:['chat.view','chat.edit','invoices.view','products.view','finance.view','reports.view']};
  const identity={currentAccount:actor,accounts:[actor],audit:[],revision:1,allowedApps:['management','accounting','showroom','chat']};
  let verification;
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
    if(u.pathname==='/wow-chat-status')return route.fulfill({json:{ok:true,enabled:true,staffPost:true,hours:24,
      members:Array.from({length:84},(_,i)=>({
        id:'1717cbbb-2922-423a-bdeb-'+String(i+1).padStart(12,'0'),
        name:i===83?'آخر عضو':('Name'.repeat(12)+' '+i),canView:true,canPost:true,canEdit:true}))}});
    if(u.pathname==='/wow-cloud'||u.pathname==='/mark-subscriptions'){
      const {action}=req.postDataJSON();
      if(verification&&(action==='session.snapshot'||action==='session.touch'))await verification;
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
  await page.goto(origin+'/?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
  await page.locator('#wfAccountLoginUsername').fill('fixture_login');
  assert.equal(await page.locator('.wf-owner-actions button:visible,[data-manage]:visible').count(),0);
  await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
  await page.locator('#wfAccountLoginForm [type=submit]').tap();
  await page.locator('html[data-owner-view=apps] #wfCompanyApps').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  // Record the real element handles, not just text. A new button between
  // pointerdown and click loses the tap even if a screenshot looks unchanged.
  const resume=async(selector,check,revoked=false)=>{
    const buttons=await page.locator(selector).elementHandles();
    assert.ok(buttons.length>=2);
    const stable=async()=>{
      for(const button of buttons)assert.ok(await button.evaluate(b=>b.isConnected&&b.getClientRects().length>0));
    };
    let release;
    verification=new Promise(resolve=>{release=resolve;});
    try{
      await page.evaluate(()=>{
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('wf-cloud-session-change'));
      });
      assert.equal(await page.evaluate(()=>WFAccountAccess.isRevalidating()&&!WFAccountAccess.can('accounts.edit')),true);
      await stable();
      if(check)await check();
    }finally{release();verification=null;}
    await page.evaluate(()=>WFAccountAccess.whenRevalidated());
    if(!revoked)await stable();
  };
  assert.equal(await page.locator('#mkWork .mk-launch,#mkWork .mk-banner').count(),0,'defer the hidden workspace at login');
  const dashboardButtons='.wf-owner-actions>button,[data-manage]';
  await resume(dashboardButtons);
  const settle=async()=>{
    // Measure once the layout transitions on the affected ancestors finish.
    // Reading two consecutive bounding boxes mid-rotation mixes different frames.
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    await page.waitForFunction(()=>!document.getAnimations().some(animation=>{
      const node=animation.effect?.target;
      return node?.matches?.('html,body,#mainContent,#page-dashboard,#wfHomeLayout,#mkWork,.wf-owner-row,.wf-owner-row button,#wfSubscriptionDialog,#wfSubscriptionDialog .wf-sub-body')&&
        ['pending','running'].includes(animation.playState)&&Number.isFinite(animation.effect.getComputedTiming().endTime);
    }),null,{timeout:3500});
  };
  const resize=async(width,height)=>{
    await page.setViewportSize({width,height});
    // WebKit can report the new innerWidth while the desktop sidebar still
    // constrains the picker, or before the fixed section gets its new 100dvh.
    await page.waitForFunction(({width,height})=>{
      if(innerWidth!==width||innerHeight!==height)return false;
      const section=document.querySelector('#wfSubscriptionDialog[open]');
      if(section)return section.offsetHeight===height&&section.getBoundingClientRect().top===0;
      const picker=document.querySelector('#mkWork .mk-workspace-picker');
      return picker&&getComputedStyle(picker).gridTemplateColumns.split(' ').length===(width===320?1:3);
    },{width,height},{timeout:3500});
    await settle();
  };
  const fit=async selector=>assert.deepEqual(await page.locator(selector).evaluateAll(elements=>
    elements.filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.className)),[]);
  const safe=engine===chromium?await page.context().newCDPSession(page):null;
  for(const [width,height] of [[320,568],[568,320],[768,1024],[1440,900],[844,390]]){
    const cutout=safe&&width===844;
    if(cutout)await safe.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:42,right:22,bottom:16}});
    await resize(width,height);
    await fit('#wfHomeLayout,#mkWork,.mk-workspace-picker,.wf-owner-bar,.wf-owner-actions,.wf-owner-row,.wf-owner-manage');
    const box=await page.locator('#mkWork').boundingBox();
    const home=await page.locator('#wfHomeLayout').boundingBox();
    assert.ok(box.width>=Math.min(1018,home.width-(cutout?70:2)),'No empty greeting lane at '+width);
    if(cutout)assert.ok(box.x>=42&&box.x+box.width<=width-22);
    if(width===768){
      const actions=await page.locator('#mkWork .wf-owner-actions>button:visible').evaluateAll(nodes=>nodes.map(node=>{
        const r=node.getBoundingClientRect();
        return [Math.round(r.y),r.width,r.height,node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))];
      }));
      assert.equal(actions.length,4);
      assert.equal(new Set(actions.map(row=>row[0])).size,2);
      assert.ok(actions.every(([,w,h,hit])=>w>280&&h>=48&&hit),JSON.stringify(actions));
    }
    const cards=await page.locator('.wf-owner-row').evaluateAll(list=>list.map(e=>e.getBoundingClientRect().top));
    assert.equal(cards.length,3);
    assert.equal(new Set(cards).size,width===320?3:1);
    // WebKit may resolve a container query a frame after the viewport change.
    await page.waitForFunction(()=>{
      const buttons=[...document.querySelectorAll('.wf-owner-row button')];
      return buttons.length>=3&&buttons.every(b=>{
        const r=b.getBoundingClientRect();return r.width>=44&&r.height>=44;
      });
    },null,{timeout:3000});
    if(width===844||width===320)assert.ok(box.y+box.height<=height,'All launch controls on screen at '+width);
  }
  const updates=await page.evaluate(()=>{
    document.dispatchEvent(new Event('visibilitychange')); // settle changes since the previous render
    const bar=document.querySelector('.wf-owner-bar');
    const observer=new MutationObserver(()=>{});
    observer.observe(bar,{subtree:true,attributes:true,childList:true,characterData:true});
    for(let n=0;n<5;n++)document.dispatchEvent(new Event('visibilitychange'));
    const records=observer.takeRecords();observer.disconnect();
    return records.map(r=>[r.target.className,r.attributeName]);
  });
  assert.deepEqual(updates,[],'unchanged owner controls should not be rewritten');
  await page.locator('[data-manage=accounting]').focus();
  await page.evaluate(async()=>{
    window.dispatchEvent(new CustomEvent('wf-cloud-data-change',{detail:{stores:['invoices']}}));
    await new Promise(requestAnimationFrame);
  });
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.manage),'accounting');
  assert.equal(await page.locator('#mkWork .mk-launch').count(),0,'a sync while in the picker must not build the ledger');
  await page.locator('.mk-workspace-choice[data-workspace=accounting]').focus();
  await page.keyboard.press('Enter');
  await page.locator('html[data-owner-view=work] .wf-owner-back').waitFor();await settle();
  assert.ok(await page.locator('.wf-owner-back').evaluate(el=>el===document.activeElement));
  assert.ok(await page.locator('#mkWork .mk-launch').isVisible(),'the default workspace must launch on the first tap');
  assert.ok((await page.locator('#mkWork').boundingBox()).width>700);
  await page.keyboard.press('Escape');
  await page.locator('html[data-owner-view=apps]').waitFor();
  await page.evaluate(async()=>{
    window.dispatchEvent(new CustomEvent('wf-cloud-data-change',{detail:{stores:['invoices']}}));
    await new Promise(requestAnimationFrame);
  });
  assert.equal(await page.locator('#mkWork .mk-launch').count(),0,'discard hidden workspace after refresh');
  await page.locator('.mk-workspace-choice[data-workspace=accounting]').tap();
  await page.locator('html[data-owner-view=work] #mkWork .mk-launch').waitFor();
  await page.locator('.wf-owner-back').tap();
  await page.locator('.mk-workspace-choice[data-workspace=showroom]').focus();
  await page.keyboard.press('Enter');
  await page.locator('html[data-owner-view=work] .wf-owner-back').waitFor();await settle();
  assert.ok(await page.locator('.wf-owner-back').evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Escape');
  await page.locator('html[data-owner-view=apps]').waitFor();
  const entries=page.locator('#wfCompanyApps,.wf-owner-devices,.wf-owner-row [data-manage]');
  assert.equal(await entries.count(),5);
  assert.ok(await entries.evaluateAll(list=>list.every(el=>!el.hasAttribute('aria-haspopup')&&el.getAttribute('aria-controls')==='wfSubscriptionDialog')));
  assert.equal(await page.locator('.wf-owner-inbox').getAttribute('aria-haspopup'),'dialog');
  const manage=page.locator('[data-manage=chat]');
  const dialog=page.locator('section#wfSubscriptionDialog[role=region][open]');
  const close=dialog.locator('.wf-sub-head [data-command=back]');
  // Enter activates the current section. Escape should return to this button
  // without invoking the dashboard's back handler or losing context.
  await manage.focus();await page.keyboard.press('Enter');await dialog.waitFor();
  assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)));
  await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
  await page.waitForFunction(()=>document.activeElement?.dataset.manage==='chat');
  const team=page.locator('.wf-owner-team');
  assert.equal(await team.locator('.wf-owner-total').innerText(),'0');
  assert.equal(await page.locator('.wf-owner-heading bdi').innerText(),'3 / 3');
  await team.focus();await page.keyboard.press('Enter');
  await dialog.locator('#wfOwnerGroup-team:visible').waitFor();
  assert.equal(await dialog.locator('#wfOwnerGroup-team [data-command=add]:visible').count(),1);
  await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
  await page.waitForFunction(()=>document.activeElement?.classList.contains('wf-owner-team'));
  const devices=page.locator('.wf-owner-devices');
  await devices.focus();await page.keyboard.press('Space');
  await page.locator('section#wfSubscriptionDialog[open][data-team=devices]').waitFor();
  await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
  await page.waitForFunction(()=>document.activeElement?.classList.contains('wf-owner-devices'));
  // Normal-motion press feedback must not shrink the edge-to-edge touch area.
  const logo=await page.locator('.wf-owner-row[data-app=chat] img').boundingBox();
  await page.touchscreen.tap(logo.x+logo.width/2,logo.y+logo.height/2);
  await dialog.waitFor();
  assert.equal(await dialog.locator('.wf-sub-picker select').inputValue(),'chat');
  await close.tap();await dialog.waitFor({state:'detached'});await manage.tap();
  const groups=dialog.locator('.wf-owner-group');
  assert.deepEqual(await groups.evaluateAll(nodes=>nodes.map(n=>n.dataset.group)),['chat','team','plan']);
  assert.equal(await page.locator('#wfSidebarLogo').getAttribute('src'),'/management/icon-192.png');
  assert.equal(await page.locator('#wfSidebarBrand').evaluate(n=>getComputedStyle(n,'::before').content),'none');
  assert.equal(await dialog.locator('[data-group=team] [data-command=add]').count(),1);
  await dialog.locator('.wf-owner-jumps [aria-controls=wfOwnerGroup-team]').tap();
  assert.equal(await groups.filter({visible:true}).getAttribute('data-group'),'team');
  await dialog.locator('.wf-owner-jumps [aria-controls=wfOwnerGroup-chat]').tap();
  await dialog.locator('.wow-status-control summary').tap();
  const hours=dialog.locator('input[type=number]');
  const memberSearch=dialog.locator('.wsc-panel input[type=search]');
  await memberSearch.fill('Name');
  await memberSearch.fill('آخر');
  const shown=dialog.locator('.wsc-person:visible');
  await page.waitForFunction(()=>document.querySelectorAll('.wsc-person:not([hidden])').length===1);
  assert.equal(await shown.locator('bdi').textContent(),'آخر عضو');
  await memberSearch.fill('');
  assert.equal(await shown.count(),84);
  await hours.fill('36');
  await dialog.locator('.wf-owner-jumps [aria-controls=wfOwnerGroup-team]').tap();
  assert.equal(await hours.isVisible(),false);
  await dialog.locator('.wf-owner-jumps [aria-controls=wfOwnerGroup-chat]').tap();
  assert.equal(await hours.inputValue(),'36');
  if(safe)await safe.send('Emulation.setSafeAreaInsetsOverride',{insets:{}});
  // Simulate a shrunken viewport while the editor is focused and text is enlarged.
  await page.addStyleTag({content:'html { font-size: 125% !important }'});
  for(const [width,height] of [[320,300],[568,260],[768,900]]){
    await resize(width,height);
    await hours.scrollIntoViewIfNeeded();await settle();
    assert.equal(await hours.inputValue(),'36');
    // Capture all three rectangles in the same frame after focus scrolling.
    const [bounds,field,header]=await hours.evaluate(input=>{
      const section=input.closest('#wfSubscriptionDialog');
      return [section,input,section.querySelector('.wf-sub-head [data-command=back]')]
        .map(el=>el.getBoundingClientRect().toJSON());
    });
    assert.ok(bounds.y>=0&&bounds.y+bounds.height<=height+1,JSON.stringify({width,height,bounds}));
    assert.ok(field.y>=header.y+header.height&&field.y+field.height<=height,JSON.stringify({width,height,field,header}));
    await fit('#wfSubscriptionDialog,.wf-sub-body,.wsc-panel,.wsc-main,.wsc-person');
  }
  await close.tap();
  await dialog.waitFor({state:'detached'});
  // Both the section toolbar and the active employee header must remain reachable.
  await manage.tap();await dialog.waitFor();
  const slot=dialog.locator('.wf-sub-slot');
  const checkPinned=async(view,heading)=>{
    const bar=dialog.locator(heading);
    await bar.waitFor();await settle();
    if(await page.locator('#wfTouchKeyboard[open]').isVisible())await page.keyboard.press('Escape');
    for(const [width,height] of [[320,568],[568,260],[1366,768]]){
      await resize(width,height);
      await slot.evaluate(el=>{el.scrollTop=0;});await settle();
      const top=await bar.boundingBox(),outer=await close.boundingBox();
      await slot.evaluate(el=>{el.scrollTop=el.scrollHeight;});await settle();
      const end=await bar.boundingBox(),back=await close.boundingBox();
      const context=JSON.stringify({view,width,height,top,end,outer,back});
      assert.ok(await slot.evaluate(el=>el.scrollTop>0&&el.scrollWidth<=el.clientWidth+1),context);
      assert.ok(Math.abs(top.y-end.y)<1&&Math.abs(outer.y-back.y)<1,context);
      if(view==='editor'){
        // Creation uses one persistent page header, including in landscape.
        assert.ok(back.y>=end.y&&back.y+back.height<=end.y+end.height+1,context);
        assert.ok(end.y>=0&&end.y+end.height<=height-64,context);
        assert.equal(await dialog.locator('form.wf-staff-create').count(),1);
        assert.equal(await dialog.locator('.wf-account-editor-head').isVisible(),false);
      }else assert.ok(end.y>=back.y+back.height&&end.y+end.height<=height-64,context);
      assert.ok(await bar.locator('button').first().evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.height>=44&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }),context);
    }
    if(view==='editor')await dialog.locator('#wfAccountCancel').tap();else await bar.locator('button').first().tap();
    await dialog.locator('.wf-account-row').first().waitFor();
  };
  await dialog.locator('.wf-owner-jumps [aria-controls=wfOwnerGroup-team]').tap();
  await resume('.wf-sub-team [data-command=add],.wf-sub-team [data-command=users]',async()=>{
    await dialog.locator('[data-command=add]').tap();
    assert.equal(await dialog.locator('form.wf-staff-create').count(),0);
  });
  await dialog.locator('[data-command=add]').tap();
  await checkPinned('editor','.wf-sub-head');
  await dialog.locator('.wf-account-row > button').first().tap();
  await checkPinned('details','.wf-account-detail-head');
  await close.tap();await dialog.locator('[data-command=add]').waitFor();
  await close.tap();await dialog.waitFor({state:'detached'});
  await resume(dashboardButtons,async()=>{
    await page.locator(engine===chromium?'.wf-owner-team':'#wfCompanyApps').tap();
    assert.equal(await dialog.count(),0);
    identity.allowedApps=identity.allowedApps.filter(app=>app!=='management');
    identity.revision++;
  },true);
  await page.locator('.wf-app-restricted[open]').waitFor();
  // An explicit removal is not a connectivity warning.
  assert.match(await page.locator('.wf-app-restricted[open] p').first().innerText(),lang==='ar'?/الوصول إلى هذا التطبيق متوقف/:/Access to this app is disabled/);
  assert.equal(await dialog.count(),0);
  assert.equal(await page.locator('.wf-owner-actions button:visible,[data-manage]:visible').count(),0);
});
