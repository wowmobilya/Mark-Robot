'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='60000000-0000-4000-8000-000000000068';
const names={accounting:{ar:'واو للمحاسبة',en:'WOW Accounting',tr:'WOW Muhasebe',fr:'WOW Comptabilité',ru:'WOW Бухгалтерия'},
  showroom:{ar:'واو للمبيعات',en:'WOW Sales',tr:'WOW Satış',fr:'WOW Ventes',ru:'WOW Продажи'}};
const cases=[
  [chromium,'accounting',393,822,'ar',false,'native'],
  [webkit,'showroom',360,740,'ar',false,'ios'],
  [webkit,'accounting',568,320,'ar',true,'ios'],
  [chromium,'showroom',768,1024,'en',true,'android'],
  [chromium,'accounting',1366,768,'en',false,'desktop'],
  [chromium,'showroom',320,568,'ar',false,'native']
];
for(const [engine,app,width,height,lang,dark,device] of cases){
  test(app+' standalone entry '+engine.name()+' '+width+'×'+height,async t=>{
    const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
    t.after(()=>browser.close());
    const mobile=device!=='desktop',native=device==='native';
    const userAgent=native||device==='android'?'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/133.0 Mobile Safari/537.36'+(native?' MarkBusiness/1.1 AndroidBusiness/1':''):undefined;
    const page=await browser.newPage({viewport:{width,height},userAgent,hasTouch:mobile,isMobile:mobile,
      locale:lang,colorScheme:dark?'dark':'light',reducedMotion:dark?'reduce':'no-preference',serviceWorkers:'block'});
    page.setDefaultTimeout(13000);
    const errors=[],attempts=[],joins=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.origin!==origin)return route.abort();
      if(u.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/fixture',workspaceId,publishableKey:'test'})});
      if(u.pathname==='/fixture'){
        const {action,username,requestId}=req.postDataJSON();
        if(action==='sync.pull')return route.fulfill({json:{ok:true,workspaceId,changes:[],cursor:0,hasMore:false}});
        if(action==='auth.signIn'&&username==='fixture_ok'){
          const actor={id:'b50c7170-2922-423a-bdeb-7c3eddfd7c40',role:'custom',name:'Fixture Employee',username,status:'active',sessionVersion:1,permissions:['reports.view','invoices.view','products.view','finance.view']};
          return route.fulfill({json:{ok:true,workspaceId,identity:{currentAccount:actor,accounts:[actor],audit:[]},
            session:{access_token:'fixture-access',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600}}});
        }
        if(action==='auth.signIn'){
          attempts.push(username);
          return route.fulfill({status:401,json:app==='showroom'?{ok:false,error:{code:'AUTH_REQUIRED'}}:{ok:false,code:'INVALID_CREDENTIALS'}});
        }
        if(action==='auth.companyJoin'){
          joins.push(username);
          return route.fulfill({json:{ok:true,state:'pending',id:requestId}});
        }
        return route.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:false}});
      }
      const file=path.resolve(root,'.'+u.pathname.replace(/\/$/,'/index.html'));
      if(req.method()!=='GET'||!file.startsWith(root+path.sep))return route.abort();
      try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
    });
    await page.addInitScript(({lang,dark})=>{
      localStorage.setItem('wf_lang',lang);localStorage.setItem('wf_theme',dark?'dark':'light');
      window.cameraRequests=0;
      window.nativeMessages=[];
      window.flutter_inappwebview={callHandler:async(...args)=>{window.nativeMessages.push(args);return true;}};
      Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{async getUserMedia(){
        window.cameraRequests++;throw new DOMException('Denied','NotAllowedError');
      }}});
    },{lang,dark});
    const activate=el=>mobile?el.tap():el.click();
    const snap=async view=>{if(process.env.MARK_PREVIEW)await page.screenshot({path:path.join(root,'work',app+'-'+width+'-'+view+'.png')});};
    const base=origin+'/'+app+'/';
    const user=page.locator('#wfAccountLoginUsername'),password=page.locator('#wfAccountLoginPassword');
    const options=page.locator('#wowEntryOptions'),reader=page.locator('#wfEntrySheet-companyQr');
    const fits=async el=>{
      await el.waitFor();
      const box=await el.evaluate(async node=>{
        await Promise.allSettled(node.getAnimations().map(a=>a.finished));
        const r=node.getBoundingClientRect();
        return [r.left,r.top,innerWidth-r.right,innerHeight-r.bottom,node.clientWidth-node.scrollWidth];
      });
      assert.ok(box.every(v=>v>=-1),JSON.stringify(box));
    };
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await user.waitFor();await page.locator('#wfStartupCover').waitFor({state:'hidden'});
    await page.evaluate(()=>document.fonts.ready);await snap('entry');
    assert.deepEqual(await page.evaluate(()=>[!!window.WFMarkChatApp,WFBusinessApp,wfInstallIdentity.status().installed]),[false,app,native]);
    assert.equal(await page.locator('.wf-login-brand-name').textContent(),names[app][lang]);
    assert.equal(await page.locator('.wf-login-face img').evaluate(img=>new URL(img.src).pathname),'/'+app+'/icon-192.png');
    assert.equal(await page.locator('.wf-login-face .wow-lid').evaluate(node=>getComputedStyle(node).animationName),dark?'none':'wow-lid');
    const install=page.locator('#wfAccountLock [data-wf-install-guide]');
    assert.equal(await install.isVisible(),!native);
    if(native){
      const loginUpdate=page.locator('#wfLoginUpdate');
      await fits(loginUpdate);
      await page.evaluate(()=>document.activeElement?.blur());
      assert.equal(await page.evaluate(()=>WFAppUpdates.getSafety().loginUpdateSafe),true,'idle login allows a native prompt');
      assert.equal(await page.evaluate(()=>WFAppUpdates.getSafety().dialog),true,'login still prevents page reload');
      await activate(loginUpdate);
      await page.waitForFunction(()=>nativeMessages.some(msg=>msg[0]==='businessUpdate'&&msg.length===1),undefined,{timeout:3000});
      await page.evaluate(()=>{nativeMessages.length=0;});
      await user.fill('unsent');
      await page.evaluate(()=>document.activeElement.blur());
      assert.equal(await page.evaluate(()=>WFAppUpdates.getSafety().loginUpdateSafe),false);
      await user.fill('');
      await page.evaluate(()=>document.activeElement.blur());
      assert.equal(await page.evaluate(()=>document.querySelectorAll('#wfLoginUpdate').length),1);
    }
    if(device==='android'){
      await activate(install);
      const dialog=page.locator('#wfInstallGuide');await dialog.waitFor();
      assert.equal(await dialog.locator('a').getAttribute('href'),'/business-updates/#'+app);
      await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
    }
    if(width===393){
      for(const key of ['en','tr','fr','ru','ar']){
        await activate(page.locator('#wfAccountLanguage'));
        await activate(page.locator('.wf-login-language-option[data-lang="'+key+'"]'));
        assert.equal(await page.locator('.wf-login-brand-name').getAttribute('dir'),key==='ar'?'rtl':'ltr');
        assert.equal(await page.locator('.wf-login-brand-name').textContent(),names[app][key]);
        assert.equal(await page.evaluate(()=>wfInstallIdentity.status().name),names[app][key]);
      }
    }
    await user.fill('fixture_staff');await user.press('Enter');
    assert.ok(await password.evaluate(n=>n===document.activeElement));
    await password.fill('Fixture-only-secret');
    await activate(page.locator('#wfAccountLoginForm [type=submit]'));
    await page.locator('#wfAccountLoginStatus:not(:empty)').waitFor();
    assert.deepEqual(attempts,['fixture_staff']);assert.equal(await password.inputValue(),'');
    assert.equal(await user.inputValue(),'');
    const sad=page.locator('.wf-login-face[data-rejected] .wow-login-frown');
    await sad.waitFor();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.wow-login-frown')).opacity==='1');
    await snap('rejected');
    await user.fill('next_attempt');
    assert.equal(await sad.count(),0);
    await user.blur();
    await password.blur(); // Release the short-screen software keyboard before switching panels.
    await activate(options);await fits(reader);await snap('qr');
    assert.equal(await page.evaluate(()=>cameraRequests),0);
    await activate(page.locator('.wf-login-session-info > summary'));
    const help=page.locator('#wfEntrySheet-entrySession');await fits(help);
    await activate(help.locator('.wf-entry-sheet-close'));await reader.waitFor();
    if(width===393){
      await activate(page.locator('#wfAccountLock [data-wf-app-permissions]'));
      await page.locator('#wfAppPermissions').waitFor();
      assert.equal(await page.evaluate(()=>cameraRequests),0);
      await page.keyboard.press('Escape');await page.locator('#wfAppPermissions').waitFor({state:'hidden'});
    }
    await activate(reader.locator('.wf-entry-camera'));
    await reader.locator(':scope >[role=status]').waitFor();
    assert.equal(await page.evaluate(()=>cameraRequests),1);
    assert.equal(await reader.locator('.wow-qr-image').isVisible(),true);
    const link=reader.locator('input[type=url]:not([readonly])');
    const paste=async url=>{await link.fill(url);await link.press('Enter');};
    const join='?wf-cloud=employee&workspace='+workspaceId+'&join=1';
    await paste('https://invalid.test/'+join);
    assert.equal(page.url(),base);assert.equal(await link.inputValue(),'');
    const proof=Buffer.from(JSON.stringify({tokenHash:'b'.repeat(64),workspaceId,userId:'f8a1a6ab-d3b8-4f6c-87fb-f641cd843cba'})).toString('base64url');
    await paste(origin+'/?wf-cloud=employee&workspace='+workspaceId+'#wf-device-pair='+proof);
    await reader.locator('.wf-qr-continue').waitFor();assert.equal(page.url(),base);
    await page.keyboard.press('Escape');await user.waitFor();assert.equal(await user.inputValue(),'next_attempt');
    await activate(options);await reader.waitFor();
    assert.equal(await reader.locator('.wf-qr-continue').isVisible(),false);
    await paste(origin+'/'+join);
    await page.waitForURL(base+join);
    await page.locator('#wfStartupCover').waitFor({state:'hidden'});
    const form=reader.locator('.wf-join-form');await form.waitFor();await fits(reader);await snap('join');
    const name=form.locator('[autocomplete=name]'),login=form.locator('[autocomplete=username]'),secret=form.locator('[autocomplete=new-password]');
    await name.fill('Fixture Employee');await name.press('Enter');
    assert.equal(await login.evaluate(el=>el===document.activeElement),true);
    await login.fill('fixture_applicant');await secret.fill('Fixture-only-secret-77');
    await activate(form.locator('.wf-login-visibility'));assert.equal(await secret.getAttribute('type'),'text');
    const modes=reader.locator('.wf-entry-modes button');
    await activate(modes.first());await activate(modes.last());
    assert.equal(await name.inputValue(),'Fixture Employee');assert.equal(await secret.inputValue(),'');
    assert.equal(await secret.getAttribute('type'),'password');
    await secret.fill('Fixture-only-secret-77');await activate(form.locator('button[type=submit]'));
    const review=reader.locator('.wf-join-qr input[readonly]');await review.waitFor();
    assert.deepEqual(joins,['fixture_applicant']);
    const ticket=new URL(await review.inputValue());
    assert.equal(ticket.pathname,'/');assert.ok(ticket.searchParams.has('reviewJoin'));
    if(native){
      await activate(reader.locator('.wf-entry-sheet-close'));await user.waitFor();
      assert.equal(await page.evaluate(()=>{
        window.dispatchEvent(new Event('online'));
        return nativeMessages.filter(row=>row[0]==='businessUpdate').at(-1)?.join('/');
      }),'businessUpdate/ready','locked reconnect requests only a guarded check');
      await user.fill('fixture_ok');await password.fill('Fixture-only-secret');
      await activate(page.locator('#wfAccountLoginForm [type=submit]'));
      await page.locator('html[data-wf-account-state=ready]').waitFor();
      await page.waitForFunction(()=>window.nativeMessages.some(row=>row[0]==='businessUpdate'&&row[1]==='ready'));
      const safety=require('node:fs').readFileSync(path.join(root,'flutter/mark_business/lib/src/workspace.dart'),'utf8').split("String _safeWorkspace(bool manual) =>")[1].split("'''")[1].replaceAll("$manual","false");
      await page.locator('html:not(.wf-booting) .page.active').first().waitFor();
      await page.waitForFunction(safety,undefined,{timeout:10000});
      assert.deepEqual(await page.evaluate(()=>{
        const before=nativeMessages.length;
        window.dispatchEvent(new Event('online'));
        return nativeMessages.slice(before).filter(row=>row[0]==='businessUpdate');
      }),[['businessUpdate','ready']],'reconnect schedules a guarded check, never a manual download');
      await page.waitForFunction(()=>document.querySelector('#wfSidebarReleaseNotes:enabled')?.onclick,undefined,{timeout:4300});
      await page.evaluate(()=>document.getElementById('wfSidebarReleaseNotes').click());
      const update=page.locator('dialog.wf-release-notes[open]');
      await update.waitFor();
      assert.equal(await update.locator('.wf-release-portrait').evaluate(img=>new URL(img.src).pathname),'/'+app+'/icon-192.png');
      assert.equal(await page.evaluate(safety),false);
      await activate(update.locator('.wf-release-check'));
      await page.waitForFunction(()=>window.nativeMessages.some(row=>row[0]==='businessUpdate'&&row.length===1));
      await page.waitForFunction(safety);
      await page.evaluate(()=>{window.cancelSignOut=WFAccountAccess.requestLock();});
      const dialog=page.locator('dialog.wow-sign-out[open]');await dialog.waitFor();await snap('signout');
      assert.equal(await dialog.locator('img').evaluate(img=>new URL(img.src).pathname),'/'+app+'/icon-192.png');
      await activate(dialog.locator('.btn-s'));
      await dialog.waitFor({state:'hidden'});
      assert.equal(await page.evaluate(()=>document.documentElement.dataset.wfAccountState),'ready');
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.evaluate(()=>{void WFAccountAccess.requestLock();});await dialog.waitFor();
      assert.equal(await dialog.locator('.wow-lid').evaluate(n=>getComputedStyle(n).animationName),'none');
      const signOut=page.waitForRequest(req=>req.url()===origin+'/fixture'&&req.postDataJSON().action==='auth.signOut');
      const reload=page.waitForEvent('domcontentloaded');
      await activate(dialog.locator('.btn-p'));await signOut;await reload;
      await page.locator('html[data-wf-account-state=locked]').waitFor();
      assert.equal(new URL(page.url()).pathname,'/'+app+'/');
      assert.equal(await password.inputValue(),'');
    }
    assert.deepEqual(errors,[]);
  });
}
