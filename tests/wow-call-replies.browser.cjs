'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {prepare,launch,screenshot}=require('./fixtures/chat-reentry.cjs');
test('direct caller suggestions only prepare a draft in the verified room and preserve custom text',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(7000);
  p.on('pageerror',err=>console.error(err));
  await prepare(p,{lang:'ar',beforeOpen:()=>{
    window.WFMarkChatApp=true;document.documentElement.setAttribute('data-wf-chat-app','');
    room.kind='direct';room.name='مستخدم الاختبار';room.peer={id:'00000000-0000-4000-8000-000000000003',name:room.name,username:'peer'};
    window.WFChatCallUI={mount(options){window.messageCaller=options.messageCaller;return {
      attach(app,feed,avatar,callback){window.messageCaller=callback;},controls(){return document.createElement("div");},updateLanguage(){},selectRoom(){},dispose(){},hasActiveCall(){return false;}
    };}};
  }});
  const draft=p.locator('.wf-chat-composer textarea'),chips=p.locator('[data-call-reply]');
  await draft.waitFor();await p.waitForFunction(()=>window.messageCaller?.(room.id,room.peer.id)!=null);
  assert.equal(await p.evaluate(()=>messageCaller(room.id,person.id)),null);
  await p.evaluate(()=>messageCaller(room.id,room.peer.id)());
  await chips.first().waitFor();assert.equal(await chips.count(),2);
  await screenshot(p,'quick-replies');
  await chips.first().tap();
  assert.equal(await draft.inputValue(),'سأتصل بك لاحقًا.');
  assert.equal(await chips.count(),0);
  await draft.fill('مسودة');await p.evaluate(()=>messageCaller(room.id,room.peer.id)());
  assert.equal(await draft.inputValue(),'مسودة');assert.equal(await chips.count(),0);
  await draft.fill('');await p.evaluate(()=>messageCaller(room.id,room.peer.id)());
  await chips.first().waitFor();await draft.fill('رسالة مخصصة');assert.equal(await chips.count(),0);
  assert.equal(await p.evaluate(()=>requestLog.some(r=>r.action==='chat.send')),false);
  assert.equal(await p.evaluate(()=>{window.allowed=false;return messageCaller(room.id,room.peer.id);}),null);
});
