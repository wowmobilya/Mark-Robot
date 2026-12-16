const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright'),path=require('node:path'),fs=require('node:fs'),{randomUUID}=require('node:crypto');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId=randomUUID(),roomId=randomUUID();
const owner={id:randomUUID(),username:'test.owner',name:'Test Owner',role:'owner',status:'active',sessionVersion:1,permissions:['accounts.edit','chat.edit','chat.view'],expiresAt:null};
const employee={...owner,id:randomUUID(),username:'test.staff',name:'Staff',role:'custom',permissions:['invoices.view','reports.view','files.view']};
const session={access_token:'fixture-access',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600};
test('WOW language settings stay inside each app',async t=>{
  const browser=await (process.env.BROWSER_ENGINE==='webkit'?webkit:chromium).launch();
  t.after(()=>browser.close());
  for(const [app,actor] of [['chat',owner],['',owner],['accounting',owner],['showroom',owner],['accounting',employee],['showroom',employee]]){
    const identity={allowedApps:['mark','accounting','chat','showroom','management'],configured:true,currentAccount:actor,accounts:[actor],revision:1,audit:[]};
    const label=(app||'management')+'-'+actor.role;
    const page=await browser.newPage({...(app?{}:{userAgent:'Mozilla/5.0 (Linux; Android 15; wv) MarkRobotAndroid/1.0.6 WowManagementAndroid/1'}),viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce',locale:'ar'});
    await seen(page);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/fixture',workspaceId,publishableKey:'fixture'})});
      if(req.method()==='POST'){
        const {action,id,batchId,operations}=req.postDataJSON();
        const response={ok:true,workspaceId};
        if(['auth.signIn','auth.refresh','session.snapshot','session.touch'].includes(action))Object.assign(response,{session,identity});
        // First login may enqueue the default workspace images before a reload.
        if(action==='media.upload')response.record={id,storagePath:'fixture/'+id};
        if(action==='sync.push')Object.assign(response,{batchId,changes:operations.map(op=>({
          store:op.store,id:op.id,revision:op.baseRevision+1,deleted:op.kind==='delete',value:op.value
        }))});
        if(action==='sync.pull')Object.assign(response,{changes:[],cursor:0,hasMore:false});
        if(action==='chat.init')response.me=actor;
        if(action==='chat.rooms')response.rooms=[{id:roomId,kind:'group',name:'فريق تجريبي',unread:2,last:{id:'12',text:'رسالة تجريبية',at:new Date().toISOString()}}];
        if(action==='chat.feed')response.messages=[];
        return route.fulfill({json:response});
      }
      const file=path.join(root,url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname);
      if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return route.fulfill({status:404,body:''});
      return route.fulfill({path:file});
    });
    const entry=app?'/'+app+'/':'/';
    await page.goto(origin+entry+'?wf-cloud=employee&workspace='+workspaceId);
    try{
      await page.locator('#wfAccountLoginUsername').fill(actor.username);
      await page.locator('#wfAccountLoginPassword').fill('Fixture-password-75');
      await page.locator('#wfAccountLoginForm [type=submit]').tap();
      await page.waitForFunction(()=>document.documentElement.dataset.wfAccountState==='ready');
      if(actor===employee){
        assert.equal(await page.evaluate(()=>WFAccountAccess.can('settings.view')),false);
        await page.locator('#headerSettingsBtn[data-wf-personal-device]').tap();
        await page.locator('#wfDevicePrivacy .wow-language-list [data-language=tr]').tap();
        await page.locator('#wfDevicePrivacy').waitFor({state:'hidden'});
        assert.equal(await page.evaluate(()=>WFAccountAccess.can('settings.view')),false);
      }else{
        if(app==='chat'){
          await page.locator('.wf-chat-room').first().tap();
          await page.locator('.wf-chat-composer textarea').fill('مسودة غير مرسلة');
          await page.locator('.wf-chat-back').tap();
          await page.locator('#page-chat [data-tab="more"]').tap();
          await page.locator('.wf-chat-settings-row[data-setting=language]').tap();
        }else{
          await page.locator('#headerSettingsBtn').tap();
          await page.locator('#wf-settings-tab-language').tap();
        }
        const picker=page.locator('.wow-language-list:visible');
        await picker.waitFor();
        assert.equal(await picker.locator('.wow-language-flag').count(),5);
        if(process.env.WOW_LANGUAGE_SHOTS)await page.screenshot({path:path.join(process.env.WOW_LANGUAGE_SHOTS,(app||'management')+'-'+(process.env.BROWSER_ENGINE||'chromium')+'.png')});
        await page.evaluate(()=>window.__languageDocument=42);
        for(const width of [320,820,1280,390]){
          await page.setViewportSize({width,height:844});
          assert.ok(await picker.evaluate(list=>list.scrollWidth<=list.clientWidth+1&&
            [...list.querySelectorAll('button')].every(button=>button.offsetHeight>=44&&button.scrollWidth<=button.clientWidth+1)));
        }
        for(const code of ['en','fr','ru','ar','tr']){
          await picker.locator('[data-language='+code+']').tap();
          await page.waitForFunction(code=>document.documentElement.lang===code&&localStorage.getItem('wf_lang')===code,code);
          assert.equal(await picker.locator('[aria-pressed=true]').getAttribute('data-language'),code);
          assert.equal(await page.evaluate(()=>window.__languageDocument),42);
          assert.equal(await page.locator('html').getAttribute('dir'),code==='ar'?'rtl':'ltr');
          assert.equal(new URL(page.url()).pathname,entry);
          if(app==='chat')assert.equal(await page.locator('.wf-chat-settings-header h1').innerText(),await page.evaluate(()=>WOWLanguage.title()));
        }
        if(app==='chat'){
          await page.locator('.wf-chat-settings-back').tap();
          await page.locator('.wf-chat-settings-back').tap();
          await page.locator('.wf-chat-room').first().tap();
          await page.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea')?.value==='مسودة غير مرسلة');
        }else{
          await page.keyboard.press('Escape');
          await page.locator('#wf-settings-tab-device-privacy').tap();
          await page.locator('#wfDevicePrivacy .wow-language-list [data-language=fr]').tap();
          await page.locator('#wfDevicePrivacy').waitFor({state:'hidden'});
          assert.equal(await page.locator('html').getAttribute('lang'),'fr');
        }
      }
      const saved=actor===employee||app==='chat'?'tr':'fr';
      assert.equal(await page.evaluate(()=>localStorage.getItem('wf_lang')),saved);
      await page.reload();
      await page.waitForFunction(()=>{
        const html=document.documentElement;
        return html.dataset.wfAccountState==='ready'&&!html.dataset.wfStartup&&!html.classList.contains('wf-booting');
      });
      assert.equal(await page.evaluate(()=>localStorage.getItem('wf_lang')),saved);
      assert.equal(await page.locator('html').getAttribute('lang'),saved);
      assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
      assert.deepEqual(errors,[]);
      console.log(label,'PASS');
    }catch(error){
      console.log(label,errors,await page.evaluate(()=>[document.documentElement.dataset.wfAccountState,document.querySelector('.page.active')?.id,document.body.innerText.slice(0,400)]));
      throw error;
    }finally{await page.close();}
  }
});
