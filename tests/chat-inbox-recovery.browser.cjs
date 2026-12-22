'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {prepare,screenshot}=require('./fixtures/chat-reentry.cjs');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;

async function setup(t){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:800,height:1200}});
  page.setDefaultTimeout(6500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await page.addInitScript(()=>{
    window.WFMarkChatApp=true;
    document.addEventListener('DOMContentLoaded',()=>document.documentElement.dataset.wfChatApp='');
  });
  await prepare(page,{lang:'ar',employee:true,beforeOpen:()=>{
    const send=WFCloud.request;
    window.rechecks=0;
    window.accessMode='network';
    WFCloud.request=async (action,...args)=>{
      if(action==='chat.rooms'&&accessMode!=='approved')throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED',status:403});
      return send(action,...args);
    };
    WFCloud.refresh=async()=>{
      rechecks++;
      if(accessMode==='network')throw Object.assign(Error('NETWORK'),{code:'NETWORK'});
      scope.lastVerifiedAt=Date.now()+1000;
      return scope;
    };
  }});
  await page.locator('.wf-chat-access-retry:enabled').waitFor();
  assert.equal(await page.evaluate(()=>rechecks),1);
  assert.equal(await page.locator('.wf-chat-room,[data-msg]').count(),0);
  assert.equal(await page.locator('.wf-chat-main').isVisible(),false);
  return page;
}
for(const mode of ['manual','online']){
  test('WOW chat verifies the account and recovers an interrupted list once • '+mode,async t=>{
    const page=await setup(t);
    await page.evaluate(()=>{accessMode='approved';});
    if(mode==='manual')await page.locator('.wf-chat-access-retry').tap();
    else await page.evaluate(()=>{dispatchEvent(new Event('online'));dispatchEvent(new Event('online'));});
    await page.locator('[data-msg="64"]').waitFor();
    assert.equal(await page.evaluate(()=>rechecks),2);
    assert.equal(await page.locator('.wf-chat-side').isVisible(),false);
    assert.equal(await page.locator('.wf-chat-pane-toggle').isVisible(),false);
    await page.locator('.wf-chat-head .wf-chat-back').tap();
    await page.locator('.wf-chat-room').first().waitFor();
    assert.equal(await page.locator('.wf-chat-pane-pin').isVisible(),false);
    await page.locator('.wf-chat-dock').waitFor();
    await screenshot(page,'recovered-'+mode);
    assert.equal(await page.evaluate(()=>requestLog.some(r=>r.action==='chat.send')),false);
  });
}
test('WOW chat does not loop or disclose rooms when the roster is denied again',async t=>{
  const page=await setup(t);
  await page.evaluate(()=>{accessMode='denied';});
  await page.locator('.wf-chat-access-retry').tap();
  await page.waitForFunction(()=>rechecks===2);
  await page.locator('.wf-chat-access-retry:enabled').waitFor();
  await page.waitForTimeout(550);
  assert.equal(await page.evaluate(()=>rechecks),2);
  assert.equal(await page.locator('.wf-chat-room,[data-msg]').count(),0);
});

