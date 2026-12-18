'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const asset=file=>path.resolve(__dirname,'..',file);
for(const [engine,lang,width] of [[chromium,'ar',320],[webkit,'en',820],[chromium,'fr',1366],[chromium,'ru',360],[webkit,'tr',390]]){
  test('Owner previews Chat rights without granting them · '+engine.name()+' '+lang,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:820},hasTouch:width<1000,
      colorScheme:lang==='ar'?'dark':'light',reducedMotion:width===320?'reduce':'no-preference'});
    page.setDefaultTimeout(4500);
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.setContent('<html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'"><body>'+
      '<div id="page-settings"><div class="wf-settings-workspace"><div class="tabs"></div>'+
      '<div class="wf-settings-content"></div></div></div><main></main></body></html>');
    await page.addStyleTag({path:asset('accounts-settings.css')});
    await page.addScriptTag({path:asset('accounts-policy.js')});
    await page.evaluate(()=>{
      const actor={id:'fixture',role:'owner',status:'active'};
      const state={mode:'remote',authenticated:true,configured:true,currentAccount:actor,accounts:[],audit:[]};
      window.WFCloudClient={isRemoteMode:()=>true};
      window.writes=0;
      window.WFAccountAccess={can:key=>WFAccountPolicy.can(actor,key),ready:Promise.resolve(),
        service:{getSnapshot:()=>state,create:()=>{window.writes++;},update:()=>{window.writes++;}}};
    });
    await page.addScriptTag({path:asset('accounts-settings.js')});
    assert.equal(await page.evaluate(()=>!!WFAccounts.mountCompany(document.querySelector('main'))),true);
    await page.locator('#wfAccountsAdd').click();
    const roles=page.locator('#wfAccount-role'),box=page.locator('.wf-account-chat-rights'),heading=box.locator('summary');
    const toggle=key=>page.locator('[data-permission="'+key+'"]').check();
    const ready=key=>box.locator('[data-chat-capability="'+key+'"] [data-wf-account-text=chatReady]').count();
    await roles.selectOption('custom');
    if(width<1000)await heading.tap();else await heading.press('Enter');
    await box.locator('p').waitFor();
    assert.equal(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    assert.equal(await page.locator('[data-permission]:checked').count(),0);
    await toggle('chat.view');await toggle('manufacturing.view');
    assert.equal(await ready('proforma'),1);
    assert.equal(await ready('assistant'),0);
    await toggle('assistant.view');await toggle('finance.view');await toggle('invoices.view');
    assert.equal(await ready('assistant'),1);
    assert.equal(await ready('invoices'),0);
    await toggle('payments.view');
    assert.equal(await ready('invoices'),1);
    assert.equal(await box.evaluate(el=>el.open),true);
    await page.locator('[data-permission="chat.view"]').uncheck();
    assert.equal(await box.locator('[data-wf-account-text=chatReady]').count(),0);
    assert.equal(await page.locator('[data-permission]:checked').count(),5);
    await roles.selectOption('customer');assert.equal(await box.count(),0);
    assert.equal(await page.evaluate(()=>window.writes),0);
    assert.deepEqual(errors,[]);
  });
}
