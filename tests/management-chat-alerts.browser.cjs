'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
for(const [engine,width,source] of [[chromium,320,'showroom'],[webkit,1024,'accounting']]){
  test('Owner controls WOW Chat alerts from Management with current grants '+source,async t=>{
    const browser=await engine.launch();
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:700},hasTouch:true,reducedMotion:'reduce'});
    page.setDefaultTimeout(3900);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>route.abort());
    await page.setContent('<html lang="ar" dir="rtl" data-wow-edition="management" data-wf-account-state="ready"><body><div id="mkWork"><div class="mk-brief"></div></div></body></html>');
    for(const file of ['ui-identity.css','subscription-workspace.css','modules/chat/settings.css','chat-automation.css'])
      await page.addStyleTag({path:path.resolve(__dirname,'..',file)});
    await page.evaluate(source=>{
      window.WFAndroidEdition={management:true};
      window.WFAccounts={mountCompany(){},hasUnsavedChanges:()=>false};
      window.grants=new Set(['management',source]);
      window.log=[];
      window.actor={id:'owner',role:'manager',status:'active',sessionVersion:1};
      window.WFAccountAccess={
        can:k=>k!=='chat.view'||grants.has('chat'),appAllowed:k=>grants.has(k),isRemote:()=>true,isRevalidating:()=>false,
        service:{
          getSnapshot:()=>({mode:'remote',authenticated:true,currentAccount:actor,userId:actor.id,workspaceId:'work'}),
          async request(action,data,{signal,assertAuthorized}){
            assertAuthorized();
            if(action==='subscription.status')return {subscription:{active:true,hasAccess:true},requests:[]};
            log.push({action,data});
            if(window.hold)await new Promise(resolve=>{
              signal.addEventListener('abort',()=>{window.aborted=true;resolve();});
            });
            return {revision:7,enabled:false,message:false,notify:false,recipients:[],...data,people:[{id:'staff',name:'Emp'}]};
          }
        }
      };
    },source);
    for(const file of ['chat-automation.js','subscription-workspace.js'])await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
    const open=()=>page.evaluate(()=>WFSubscriptionWorkspace.open('chat'));
    assert.equal(await open(),false);
    await page.evaluate(()=>{actor.role='owner';});
    await open();
    const alerts=page.locator('[data-command=alerts]');
    assert.equal(await alerts.isVisible(),false);
    await page.evaluate(()=>{grants.add('chat');dispatchEvent(new Event('wf-account-access-change'));});
    await alerts.tap();
    const card=page.locator('.ca-settings');
    assert.equal(await card.locator('.ca-apps button:visible').count(),1);
    await card.locator('select').selectOption('payment.created');
    await card.locator('[name=enable]').check();
    await card.locator('[name=notify]').check();
    await card.locator('.ca-person input').check();
    assert.equal(await page.evaluate(()=>log.length),2);
    assert.ok(await card.evaluate(c=>c.scrollWidth<=c.clientWidth+1&&c.getBoundingClientRect().right<=innerWidth+1));
    await card.locator('[data-ca-label=save]').tap();
    await card.locator('[data-status=saved]').waitFor();
    assert.deepEqual(await page.evaluate(()=>log),[
      {action:'chat.automation.get',data:{appId:source,event:'invoice.created'}},
      {action:'chat.automation.get',data:{appId:source,event:'payment.created'}},
      {action:'chat.automation.set',data:{appId:source,event:'payment.created',revision:7,enabled:true,confirmed:true,notify:true,message:false,recipients:['staff']}}
    ]);
    await page.keyboard.press('Escape');
    await alerts.waitFor();
    await page.evaluate(()=>{window.hold=true;});
    await alerts.tap();
    await page.waitForFunction(()=>log.length===4);
    await page.evaluate(()=>{grants.delete('chat');dispatchEvent(new Event('wf-account-access-change'));});
    await page.waitForFunction(()=>window.aborted);
    assert.equal(await page.locator('#wfSubscriptionDialog').count(),0);
    assert.deepEqual(errors,[]);
  });
}
