'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {browser}=require('./device-tools-fixture.cjs');
const path=require('node:path');

for(const app of ['accounting','showroom','chat'])test('Only the installed '+app+' can ask its phone to present the leave dialog',async t=>{
  const engine=await browser(t);
  const chat=app==='chat';
  for(const modern of [true,false]){
    const page=await engine.newPage({hasTouch:true,viewport:{width:360,height:720},
      userAgent:'Android '+(modern?(chat?'WowLeave/1 WowPermissions/1':'BusinessLeave/1 BusinessPermissions/1'):'Basic/1')});
    await page.route('https://device-tools.test/**',r=>r.fulfill({contentType:'text/html',body:
      '<html dir="rtl" lang="ar"><head><title>WOW</title></head><body><nav><button id="wfSidebarReleaseNotes">Notes</button></nav></body></html>'}));
    await page.goto('https://device-tools.test/');
    await page.evaluate(({chat,app})=>{
      window.WFMarkChatApp=chat;
      if(!chat)window.WFBusinessApp=app;
      window.actions=[];
      window.closeSidebar=()=>actions.push('close');
      window.WowChatAccess={postMessage:value=>actions.push(value)};
      window.flutter_inappwebview={callHandler:(...args)=>{actions.push(...args);return new Promise(()=>{});}};
    },{chat,app});
    await page.addScriptTag({path:path.resolve(__dirname,'..',chat?'chat/app.js':'shell-fullscreen.js')});
    if(chat)await page.evaluate(()=>document.body.append(WFMarkChatInstall.button('ar')));
    const button=page.locator(chat?'[data-wow-leave="chat"]':'#wfPhoneLeave');
    assert.equal(await button.count(),modern?1:0);
    assert.deepEqual(await page.evaluate(()=>actions),[]);
    if(modern){
      assert.equal(await button.textContent(),'مغادرة التطبيق');
      await button.tap({timeout:3000});
      if(!chat)await button.tap({timeout:3000});
      assert.deepEqual(await page.evaluate(()=>actions),chat?['leave']:['close','businessLeave']);
    }
    await page.close();
  }
});