'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright'),root=path.resolve(__dirname,'..');
const {notesFor,seenKey}=require('../release-notes.js');
const launch=()=>process.env.BROWSER_ENGINE==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
async function fixture(context,surface,lang='en',authenticated=true,persistence=true,release='270',chat=false){
  const page=await context.newPage();await page.clock.install();
  await page.addInitScript(({surface,authenticated,persistence,chat})=>{
    if(chat)window.WFMarkChatApp=true;
    window.authenticated=authenticated;
    if(surface==='main'){
      window.WFAccountAccess={service:{getSnapshot:()=>({currentAccount:window.authenticated?{id:window.testAccount||'fixture'}:null})}};
      window.safety={visible:true,idle:true,dirty:false};
      window.WFAppUpdates={getSafety:()=>window.safety};
    }
    if(!persistence)for(const key of ['localStorage','sessionStorage'])Object.defineProperty(window,key,{get(){throw new Error('storage unavailable');}});
  },{surface,authenticated,persistence,chat});
  await page.route('https://notes.test/**',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname.endsWith('/')){
      const markup=surface==='main'?'<main><section id="page-'+(chat?'chat':'dashboard')+'" class="page active"></section><div id="stab-about"><div class="wf-about-identity"></div></div></main>':
        '<section id="content">'+(authenticated?'<nav class="platform-account-bar"></nav><section id="platform-page-home"></section><section id="platform-page-settings"><div data-admin-app-settings></div></section>':'')+'</section><footer class="platform-app-actions"></footer>';
      return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="'+lang+'" data-wf-account-state="ready"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/ui-identity.css"><link rel="stylesheet" href="/release-notes.css"><script defer src="/release-notes.js" data-release="'+release+'" data-surface="'+surface+'"></script></head><body>'+markup+'</body></html>'});
    }
    if(!['/release-notes.js','/release-notes.css','/assets/mark-update-ready.svg','/ui-identity.css'].includes(url.pathname))return route.abort();
    return route.fulfill({path:path.join(root,url.pathname.slice(1))});
  });
  await page.goto('https://notes.test/'+(surface==='admin'?'platform/':''));
  return page;
}
const dlg='dialog.wf-release-notes[open]';
test('safe automatic opening, separate release acknowledgements and manual reopening on both surfaces',async()=>{
  const browser=await launch();
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const main=await fixture(context,'main','ar',false);await main.clock.runFor(6000);
    assert.equal(await main.locator(dlg).count(),0);
    await main.evaluate(()=>{localStorage.setItem('wf_release_notes_seen_v1.main.268','1');authenticated=true;safety.dirty=true;dispatchEvent(new Event('wf-account-access-change'));});
    await main.clock.runFor(6200);assert.equal(await main.locator(dlg).count(),0);
    await main.evaluate(()=>{safety.dirty=false;safety.busy=true;});await main.clock.runFor(5000);
    assert.equal(await main.locator(dlg).count(),0);
    await main.evaluate(()=>{safety.busy=false;safety.dialog=true;});await main.clock.runFor(5000);
    assert.equal(await main.locator(dlg).count(),0);
    await main.evaluate(()=>{safety.dialog=false;document.querySelector('#page-dashboard').classList.remove('active');});
    await main.clock.runFor(5000);assert.equal(await main.locator(dlg).count(),0);
    await main.evaluate(()=>document.querySelector('#page-dashboard').classList.add('active'));
    await main.clock.runFor(3500);assert.equal(await main.locator(dlg).count(),1);
    assert.equal(await main.locator(dlg).getAttribute('dir'),'rtl');
    // The fake clock advances the dialog, while SVG decoding uses real time.
    await main.locator('.wf-release-portrait').evaluate(img=>img.decode());
    assert.equal(await main.locator('.wf-release-portrait').evaluate(img=>img.currentSrc),'https://notes.test/assets/mark-update-ready.svg');
    assert.equal(await main.locator('.wf-release-portrait').evaluate(img=>getComputedStyle(img).animationName),'none');
    await main.keyboard.press('Escape');assert.equal(await main.evaluate(key=>localStorage.getItem(key),seenKey('main','270')),'1');
    await main.reload();await main.clock.runFor(6000);assert.equal(await main.locator(dlg).count(),0);
    await main.evaluate(()=>{authenticated=true;dispatchEvent(new Event('wf-account-access-change'));});
    await main.locator('.wf-release-notes-link').click();assert.equal(await main.locator(dlg).count(),1);
    await main.locator('.wf-release-done').click();assert(await main.locator('.wf-release-notes-link').evaluate(n=>n===document.activeElement));

    const admin=await fixture(context,'admin','fr');
    await admin.evaluate(()=>{location.hash='companies';});
    await admin.clock.runFor(5000);assert.equal(await admin.locator(dlg).count(),0);
    await admin.evaluate(()=>{location.hash='home';const d=document.createElement('dialog');document.body.append(d);d.showModal();});
    await admin.clock.runFor(5000);assert.equal(await admin.locator(dlg).count(),0);
    await admin.evaluate(()=>document.querySelector('dialog').remove());
    await admin.clock.runFor(5000);assert.equal(await admin.locator(dlg).count(),0);
    await admin.locator('#platform-page-settings .wf-release-notes-link').click();
    await admin.locator('.wf-release-done').click();assert.equal(await admin.evaluate(key=>localStorage.getItem(key),seenKey('admin','270')),'1');
    await context.close();
  }finally{await browser.close();}
});
test('Mark introduces the correct notes in all five languages, and dismissal works when device storage is disabled',async()=>{
  const browser=await launch();
  try{
    for(const [surface,width,height] of [['main',320,640],['admin',768,1024]]){
      const shell=fs.readFileSync(path.join(root,surface==='main'?'index.html':'platform/index.html'),'utf8');
      const release=/<script\b[^>]*src="[^"]*release-notes(?:-browser)?\.js[^"]*"[^>]*data-release="(\d+)"/i.exec(shell)?.[1];
      assert(release,'the installed shell must declare a release');
      const context=await browser.newContext({viewport:{width,height},hasTouch:true}),page=await fixture(context,surface,'en',true,false,release);
      await page.clock.runFor(4000);
      if(surface==='admin')await page.locator('#platform-page-settings .wf-release-notes-link').click();
      for(const lang of ['en','fr','ru','tr','ar']){
        await page.evaluate(lang=>{document.documentElement.lang=lang;document.documentElement.dataset.theme=lang==='ru'?'dark':'light';},lang);
        const copy=notesFor(release,surface,lang),dialog=page.locator(dlg);
        assert.equal(await dialog.locator('h2').innerText(),copy.title);
        assert.equal(await dialog.locator('.wf-release-intro').innerText(),copy.intro);
        assert.deepEqual(await dialog.locator('li h3').allTextContents(),copy.items.map(n=>n.title));
        await dialog.locator('img').evaluate(img=>img.decode());
        const geometry=await dialog.evaluate(n=>({x:n.getBoundingClientRect().x,right:n.getBoundingClientRect().right,bottom:n.getBoundingClientRect().bottom,viewport:innerWidth,footer:n.querySelector('footer').getBoundingClientRect().bottom,overflow:n.scrollWidth>n.clientWidth+1,face:n.querySelector('img').naturalWidth,button:n.querySelector('button').getBoundingClientRect().height}));
        assert(geometry.x>=0&&geometry.right<=width&&geometry.bottom<=height&&geometry.footer<=height&&!geometry.overflow&&geometry.face>0&&geometry.button>=44,JSON.stringify(geometry));
        if(process.env.RELEASE_SCREENSHOT_DIR&&lang==='ar')await page.screenshot({path:path.join(process.env.RELEASE_SCREENSHOT_DIR,'release-'+release+'-'+surface+'-ar.png')});
      }
      await page.locator('.wf-release-done').click();await page.clock.runFor(20000);assert.equal(await page.locator(dlg).count(),0);
      await page.locator('.wf-release-notes-link').click();await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide')));
      assert.equal(await page.locator(dlg).count(),0);
      await context.close();
    }
  }finally{await browser.close();}
});


test('unlocked local workspaces and restricted roles receive notes while account checks, admin drafts and active calls defer them',async()=>{
  const browser=await launch();
  try{
    const context=await browser.newContext({viewport:{width:667,height:375}});
    const local=await fixture(context,'main','tr',false);
    await local.evaluate(()=>{
      WFAccountAccess.service.getSnapshot=()=>({configured:false,currentAccount:null});
      document.documentElement.dataset.wfAccountState='checking';
    });
    await local.clock.runFor(6000);assert.equal(await local.locator(dlg).count(),0);
    await local.evaluate(()=>{
      document.documentElement.dataset.wfAccountState='ready';document.documentElement.dataset.wfMotion='reduced';
      const hidden=document.createElement('div');hidden.setAttribute('aria-modal','true');hidden.style.opacity='0';document.body.append(hidden);
    });
    await local.clock.runFor(6000);assert.equal(await local.locator(dlg).count(),1);
    assert.equal(await local.locator('.wf-release-portrait').evaluate(img=>getComputedStyle(img).animationName),'none');
    await local.evaluate(()=>document.documentElement.dataset.wfAccountState='locked');
    assert.equal(await local.locator(dlg).count(),0);
    await local.evaluate(()=>{
      WFAccountAccess.service.getSnapshot=()=>({configured:true,currentAccount:{id:'limited'}});
      WFAccountAccess.initialRoute=()=> 'invoices';WFAccountAccess.canRoute=route=>route==='invoices';
      const sidebar=document.createElement('aside');sidebar.id='sidebar';document.body.append(sidebar);
      document.querySelector('#page-dashboard').id='page-invoices';
      document.documentElement.dataset.wfAccountState='ready';
    });
    await local.clock.runFor(6000);assert.equal(await local.locator(dlg).count(),1);
    await local.locator('.wf-release-done').click();await local.locator('#sidebar .wf-release-notes-link').click();assert.equal(await local.locator(dlg).count(),1);
    const admin=await fixture(context,'admin','ru');
    await admin.evaluate(()=>{
      const section=document.getElementById('platform-page-home'),form=document.createElement('form'),field=document.createElement('input');
      section.append(form);form.append(field);field.value='draft';field.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await admin.clock.runFor(6000);assert.equal(await admin.locator(dlg).count(),0);
    await admin.evaluate(()=>{document.querySelector('form').remove();const call=document.createElement('div');call.className='wf-calling-active';call.textContent='Active call';document.body.append(call);});
    await admin.clock.runFor(6000);assert.equal(await admin.locator(dlg).count(),0);
    await admin.evaluate(()=>document.querySelector('.wf-calling-active').remove());
    await admin.clock.runFor(6000);assert.equal(await admin.locator(dlg).count(),0);
    await admin.locator('#platform-page-settings .wf-release-notes-link').click();assert.equal(await admin.locator(dlg).count(),1);
    await context.close();
  }finally{await browser.close();}
});

for(const upgrading of [true,false])test('iPhone touch sign-in keeps personal settings and release notes reachable in the restricted sidebar on '+(upgrading?'upgrade':'first use'),async()=>{
  const browser=await launch(),origin='https://signed-in-notes.test/';
  try{
    const {defaultBrowserType,...phone}=devices['iPhone 13'];
    const page=await browser.newPage({...phone,serviceWorkers:'block'});
    if(upgrading)await page.addInitScript(k=>localStorage.setItem(k,'1'),seenKey('main','845'));
    // Permission detection can finish before typing starts on a fresh phone.
    // Use the same optional deferral a user would tap, without granting permissions.
    const welcome=page.locator('#wfPermissionWelcome[open]');
    await page.addLocatorHandler(welcome,async panel=>{
      await panel.locator('[data-welcome-action=later]').tap();
      await panel.waitFor({state:'hidden'});
      assert.equal(await page.evaluate(()=>localStorage.getItem('wf-device-welcome-v1.mark')),'1');
    },{times:1});
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==new URL(origin).origin)return route.abort();
      const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:''});
      return route.fulfill({path:file});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.WFAppUpdates&&document.documentElement.dataset.wfAccountState==='ready');
    await page.evaluate(async()=>{
      window.wfBackupCloseRestoreModal?.();
      const accounts=WFAccountAccess.service;
      await accounts.bootstrapOwner({name:'Fixture owner',username:'notes_owner',password:'Fixture-Owner-Password-27'});
      await accounts.createAccount({role:'sales',name:'Fixture sales',username:'notes_sales',password:'Fixture-Sales-Password-27',permissions:['invoices.view']});
    });
    await page.evaluate(()=>WFAccountAccess.service.signOut()).catch(()=>{}); // Sign-out reloads the shell.
    const username=page.locator('#wfAccountLoginUsername');
    await username.fill('notes_sales');
    await page.locator('#wfAccountLoginPassword').fill('Fixture-Sales-Password-27');
    // A second connected form models the business draft that must survive reauthentication.
    await page.evaluate(()=>{
      const form=document.createElement('form'),field=document.createElement('input');
      form.id='fixture-unsaved-business-form';form.hidden=true;form.append(field);document.body.append(form);
      field.value='unfinished entry';field.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await page.locator('#wfAccountLoginForm button[type=submit]').tap();
    await page.waitForFunction(()=>WFAccountAccess.actor()?.username==='notes_sales'&&document.documentElement.dataset.wfAccountState==='ready'&&document.querySelector('.page.active')?.id==='page-invoices');
    await page.evaluate(()=>window.wfBackupCloseRestoreModal?.());
    assert.equal(await page.evaluate(()=>WFAppUpdates.getSafety().dirty),true,'unrelated drafts stay protected across sign-in');
    await page.evaluate(()=>document.getElementById('fixture-unsaved-business-form').remove());
    assert.equal(await page.evaluate(()=>WFAppUpdates.getSafety().dirty),false,'the hidden completed login must leave the updater clean');
    if(upgrading){
      await page.locator(dlg).waitFor({timeout:12000});
      await page.locator('.wf-release-done').tap();
    }else{
      await page.waitForTimeout(6500);
      assert.equal(await page.locator(dlg).count(),0,'no automatic greeting on a clean installation');
    }
    await page.locator('#page-invoices .wf-section-menu').tap();
    const sidebar=page.locator('#sidebar.open');
    const settingsGroup=sidebar.locator('[data-wf-section=settings]');
    const heading=settingsGroup.locator('.wf-group-toggle');
    await heading.tap();
    const device=settingsGroup.locator('#wfSidebarDeviceSettings');
    assert.equal(await device.getAttribute('aria-haspopup'),'dialog');
    assert.equal(await settingsGroup.locator('[data-page=settings]').isVisible(),false);
    await device.tap();
    const privacy=page.locator('#wfDevicePrivacy[open]');
    await privacy.locator('.wf-permissions-trigger').waitFor();
    assert.equal(await privacy.locator('.wf-location-owner-list').count(),0);
    await page.keyboard.press('Escape');
    await privacy.waitFor({state:'detached'});
    assert.equal(await device.evaluate(el=>el===document.activeElement),true);
    await device.tap();
    await privacy.locator('.wf-device-close').tap();
    await privacy.waitFor({state:'detached'});
    const resources=sidebar.locator('[data-wf-section=resources]');
    await resources.locator('.wf-group-toggle').tap();
    const launcher=resources.locator('#wfSidebarReleaseNotes');await launcher.tap();
    await page.evaluate(()=>showToast('First message'));
    assert.equal(await page.locator(dlg+' #toastBox').count(),1);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator(dlg).count(),0,'one Escape dismisses the topmost dialog');
    assert.equal(await launcher.count(),1,'the sidebar stays open');
    assert(await launcher.evaluate(n=>document.activeElement===n));
    await page.evaluate(()=>showToast('Second message'));
    assert.equal(await page.locator('body > #toastBox [data-wf-toast-copy]').last().textContent(),'Second message');
  }finally{await browser.close();}
});

test('release 519 shows its fixed Istanbul issue time in each language, without dating historical notes',async()=>{
  const browser=await launch();
  try{
    for(const language of ['ar','en','tr','fr','ru']){
      const context=await browser.newContext({timezoneId:'America/New_York'});
      const page=await fixture(context,'main',language,true,true,'519');
      await page.locator('.wf-release-notes-link').click();
      const stamp=page.locator(dlg+' time');
      assert.equal(await stamp.getAttribute('datetime'),'2026-12-05T19:26:33+03:00');
      const expected=await page.evaluate(lang=>new Intl.DateTimeFormat(lang,{numberingSystem:'latn',dateStyle:'long',timeStyle:'short',timeZone:'Europe/Istanbul',calendar:'gregory'}).format(new Date('2026-12-05T16:26:33Z')),language);
      const displayed=await stamp.textContent();
      assert.ok(displayed.includes(expected));
      if(language==='ar')assert.doesNotMatch(displayed,/[٠-٩۰-۹]/);
      await context.close();
    }
    const context=await browser.newContext();const page=await fixture(context,'main','en',true,true,'518');
    await page.locator('.wf-release-notes-link').click();assert.equal(await page.locator(dlg+' time').count(),0);
  }finally{await browser.close();}
});

test('release details retain expanded items and keyboard focus as language changes, and native close can reopen',async()=>{
  const browser=await launch();
  try{
    for(const surface of ['main','admin']){
      const page=await fixture(await browser.newContext({viewport:{width:640,height:320}}),surface,'en',true,true,'438');
      const trigger=page.locator('.wf-release-notes-link'),dialog=page.locator(dlg);
      await trigger.click();
      const sections=dialog.locator('details');
      const first=sections.first().locator('summary'),second=sections.nth(1).locator('summary');
      await first.click();await second.focus();await page.keyboard.press('Enter');
      await page.evaluate(()=>document.documentElement.lang='ar');
      assert.deepEqual(await sections.evaluateAll(nodes=>nodes.slice(0,2).map(n=>n.open)),[false,true]);
      assert(await second.evaluate(n=>n===document.activeElement));
      assert.equal(await second.innerText(),notesFor('438',surface,'ar').items[1].title);
      assert.equal(await dialog.locator('a[href*="noto-emoji"]').count(),1);
      await sections.evaluateAll(nodes=>nodes.forEach(n=>n.open=true));
      assert(await dialog.evaluate(n=>n.scrollHeight>n.clientHeight+1&&getComputedStyle(n).overflowY==='auto'));
      const done=dialog.locator('.wf-release-done');
      await done.scrollIntoViewIfNeeded();
      assert(await done.evaluate(n=>{const r=n.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}));
      await page.evaluate(()=>document.querySelector('dialog[open]').close());
      await page.locator('dialog.wf-release-notes').waitFor({state:'detached'});
      assert(await trigger.evaluate(n=>n===document.activeElement));
      await trigger.click();await done.click();
      assert.equal(await page.locator(dlg).count(),0);
      await page.context().close();
    }
    const newer=await fixture(await browser.newContext(),'main','en',true,true,'519');
    await newer.locator('.wf-release-notes-link').click();
    assert.equal(await newer.locator(dlg+' a[href*="noto-emoji"]').count(),0);
  }finally{await browser.close();}
});

test('WOW CHAT notes are separate per account and yield to native update and call activity',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:320,height:568},reducedMotion:'reduce'});
  // Existing accounts that used an earlier version get the new release.
  await context.addInitScript(()=>{
    for(const user of ['fixture','second'])localStorage.setItem('wf_release_notes_seen_v1.chat.601.'+JSON.stringify(['',user]),'1');
  });
  const page=await fixture(context,'main','ar',true,true,'602',true);
  const count=async n=>{await page.clock.runFor(5200);assert.equal(await page.locator(dlg).count(),n);};
  await page.evaluate(()=>localStorage.setItem('wf_release_notes_seen_v1.main.602','1'));
  await count(0);
  await page.evaluate(()=>safety.chatInboxIdle=true);
  await count(1);
  await page.evaluate(()=>document.documentElement.setAttribute('data-mark-native-update-open',''));
  await count(0);
  await page.evaluate(()=>document.documentElement.removeAttribute('data-mark-native-update-open'));
  await count(1);
  await page.keyboard.press('Escape');await count(0);
  const switchTo=name=>page.evaluate(id=>{window.testAccount=id;dispatchEvent(new Event('wf-account-access-change'));},name);
  await switchTo('second');await count(1);
  await switchTo('fixture');await count(0);
  await switchTo('second');await count(1);
  await page.keyboard.press('Escape');await count(0);
  // A new member opens the inbox directly, with the same notes available on demand.
  await switchTo('fresh');await count(0);
  await page.evaluate(()=>WOWChatUpdates.open());await count(1);
  await page.keyboard.press('Escape');await count(0);
});

test('installed chat and business apps display and acknowledge their own generated notes',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:375,height:812},hasTouch:true,reducedMotion:'reduce'});
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const registration=html.match(/<script [^>]*src="release-notes-browser\.js[^>]+><\/script>/)[0];
  const shellVersion=registration.match(/data-release="(\d+)"/)[1];
  const {standaloneReleases}=require('../release-notes.js');
  await context.route('https://notes.test/**',route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/release-notes-browser.js')return route.fulfill({path:path.join(root,'release-notes-browser.js')});
    if(url.pathname!=='/')return route.abort();
    const id=url.searchParams.get('app')==='chat'?'chat':'dashboard';
    return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl" data-wf-account-state="ready"><meta charset="utf-8">'+
      registration+'<body><button id="wfSidebarReleaseNotes">Open</button><main><section class="page active" id="page-'+id+'"></section></main></body></html>'});
  });
  for(const app of ['chat','showroom','accounting','main']){
    const page=await context.newPage();
    await page.addInitScript(app=>{
      if(app==='chat')window.WFMarkChatApp=true;
      else if(app!=='main')window.WFBusinessApp=app;
      window.WFAccountAccess={service:{getSnapshot:()=>({workspaceId:'test',currentAccount:{id:'fixture'}})}};
      window.WFAppUpdates={getSafety:()=>({visible:true,idle:true,chatInboxIdle:true})};
    },app);
    await page.goto('https://notes.test/?app='+app);
    if(app==='chat')await page.evaluate(()=>WOWChatUpdates.open());
    else await page.locator('#wfSidebarReleaseNotes').tap();
    const dialog=page.locator(dlg);
    const version=standaloneReleases[app]||shellVersion,copy=notesFor(version,'main','ar');
    assert.equal(await dialog.locator('.wf-release-intro').textContent({timeout:3500}),copy.intro);
    assert((await dialog.locator('.wf-release-version').textContent()).includes(copy.version));
    await dialog.locator('.wf-release-done').tap();
    const key=seenKey(app,version)+(app==='main'?'':'.'+JSON.stringify(['test','fixture']));
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),'1');
    await page.close();
  }
});
