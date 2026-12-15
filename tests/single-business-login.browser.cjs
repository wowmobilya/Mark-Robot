'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='b146cf32-fddc-458f-b642-01bdb1476213';
const apps=['showroom','chat','accounting'];

// Each app has its own browser storage. Only accepted credentials and the
// returned company identity are shared, never an access token or local state.
for(const [role,id] of [['owner','48f01541-da3f-475b-a28b-0b9c932eb321'],['custom','38dc5a6f-2fe6-4ed9-b525-6d0667641033']]){
  test('one '+(role==='owner'?'owner':'worker')+' login across three isolated applications',async t=>{
    const browser=await chromium.launch();t.after(()=>browser.close());
    const username='fixture_'+role,password='Fixture-only-'+role+'-999';
    const actor={id,username,name:'Fixture '+role,status:'active',role,sessionVersion:1,
      permissions:['products.view','gallery.view','invoices.view','chat.view','chat.edit','finance.view','reports.view']};
    const identity={currentAccount:actor,accounts:[actor],audit:[],revision:1,allowedApps:apps,restrictedApps:[]};
    const errors=[];
    const pages=await Promise.all(apps.map(async app=>{
      const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
        locale:'ar',reducedMotion:'reduce',serviceWorkers:'block'});
      const page=await context.newPage();await seen(page);page.setDefaultTimeout(15000);
      page.on('pageerror',e=>errors.push([app,e.message]));
      let signIns=0;const proofs=[];
      const token='fixture-session-'+app;
      await page.route('**/*',async route=>{
        const req=route.request(),url=new URL(req.url());
        if(url.origin!==origin)return route.abort();
        if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
          body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,
            endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
        if(url.pathname==='/wow-cloud'){
          const data=req.postDataJSON(),action=data.action;
          if(action==='auth.signIn'){
            if(data.username!==username||data.password!==password||data.workspaceId!==workspaceId)
              return route.fulfill({status:401,json:{ok:false,error:{code:'INVALID_CREDENTIALS'}}});
            proofs.push(data.installationProof);
            if(role==='custom'&&proofs.length===1)return route.fulfill({status:403,json:{ok:false,error:{code:'DEVICE_SINGLE_ONLY'}}});
            if(role==='custom'&&proofs.length===2)return route.fulfill({status:403,json:{ok:false,error:{code:'DEVICE_APPROVAL_PENDING',matchCode:'09ABCD'}}});
            signIns++;
            return route.fulfill({json:{ok:true,workspaceId,identity,
              session:{access_token:token,refresh_token:'refresh-'+app,expires_at:Date.now()/1000+3600}}});
          }
          if(action==='session.snapshot'||action==='session.touch'){
            if(req.headers().authorization!=='Bearer '+token)
              return route.fulfill({status:401,json:{ok:false,error:{code:'AUTH_REQUIRED'}}});
            return route.fulfill({json:{ok:true,workspaceId,identity}});
          }
          if(action==='sync.pull')return route.fulfill({json:{ok:true,workspaceId,changes:[],cursor:0,hasMore:false}});
          return route.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:false,rooms:[],me:actor,members:[],messages:[],items:[],contacts:[],total:0}});
        }
        const file=path.resolve(root,'.'+url.pathname.replace(/\/$/,'/index.html'));
        if(req.method()!=='GET'||!file.startsWith(root+path.sep))return route.abort();
        try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''}).catch(()=>{});}
      });
      const mode=role==='owner'?'owner':'employee';
      await page.goto(origin+'/'+app+'/?wf-cloud='+mode+'&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
      await page.locator('#wfAccountLoginUsername').fill(username);
      await page.locator('#wfAccountLoginPassword').fill(password);
      await page.locator('#wfAccountLoginForm [type=submit]').tap();
      if(role==='custom')for(const step of ['blocked','pending']){
        const status=page.locator('#wfAccountLoginStatus');
        if(step==='pending')await status.filter({hasText:'09ABCD'}).waitFor();
        else await page.locator('#wfAccountLoginStatus[data-tone=error]').waitFor();
        assert.equal(await page.locator('#wfAccountLoginUsername').inputValue(),username);
        assert.equal(await page.locator('#wfAccountLoginPassword').inputValue(),'');
        assert.equal(await page.evaluate(()=>WFCloud.getSnapshot().authenticated),false);
        assert.equal(await page.locator('.wf-worker-notice').count(),0);
        await page.locator('#wfAccountLoginPassword').fill(password);
        await page.locator('#wfAccountLoginForm [type=submit]').tap();
      }
      await page.locator('html[data-wf-account-state=ready]').waitFor();
      assert.equal(new Set(proofs).size,1);assert.match(proofs[0],/^[a-f0-9]{64}$/);
      await page.locator(app==='chat'?'[data-tab=more]':'#desktopSidebarToggle').waitFor();
      assert.equal(signIns,1,app);
      return {app,page};
    }));
    async function verify({app,page},denied){
      const received=await page.evaluate(app=>{
        const {authenticated,workspaceId,currentAccount}=WFCloud.getSnapshot();
        return {app:window.WFMarkChatApp?'chat':window.WFBusinessApp,
          authenticated,workspaceId,id:currentAccount.id,username:currentAccount.username,role:currentAccount.role,
          allowed:WFAccountAccess.appAllowed(app),manage:WFAccountAccess.can('accounts.edit'),
          route:WFAccountAccess.canRoute(({chat:'chat',accounting:'finance',showroom:'gallery'})[app])};
      },app);
      assert.deepEqual(received,{app,authenticated:true,workspaceId,id,username,role,allowed:!denied,manage:role==='owner'&&!denied,route:!denied});
      assert.equal(await page.locator('dialog.wf-app-restricted[open]').isVisible(),denied);
    }
    await Promise.all(pages.map(surface=>verify(surface,false)));
    identity.revision++;identity.restrictedApps=['accounting'];
    await Promise.all(pages.map(async surface=>{
      await surface.page.evaluate(async()=>{await WFCloud.refresh();});
      await verify(surface,surface.app==='accounting');
      if(surface.app==='showroom')await surface.page.locator('#desktopSidebarToggle').tap();
      if(surface.app==='chat'){
        await surface.page.locator('[data-tab=more]').tap();
        await surface.page.locator('[data-setting=subscription]').waitFor();
      }
    }));
    // An open app must follow its own current grant, even if a different
    // installation of the same account is still allowed to use its app.
    for(const denied of [['chat','showroom'],['accounting','showroom'],['chat','accounting'],['chat','accounting','showroom'],[]]){
      identity.revision++;identity.restrictedApps=denied;
      identity.allowedApps=apps.filter(app=>!denied.includes(app));
      await Promise.all(pages.map(async surface=>{
        const {page,app}=surface;
        await page.evaluate(async()=>{await WFCloud.refresh();});
        if(denied.includes(app)){
          for(let i=0;i<4;i++)await page.keyboard.press('Escape');
          const gate=page.locator('dialog.wf-app-restricted:modal');
          assert.ok(await gate.isVisible(),app);
          const box=await gate.boundingBox(),view=page.viewportSize();
          assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=view.width&&box.y+box.height<=view.height,app);
          assert.ok(Math.abs(2*box.x+box.width-view.width)<3&&Math.abs(2*box.y+box.height-view.height)<3,app+' gate is centered');
        }
        await verify(surface,denied.includes(app));
      }));
    }
    assert.deepEqual(errors,[]);
  });
}
