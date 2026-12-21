'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

test('one preview serialization per conversation on login and refresh, none on local filtering',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>route.request().url()==='https://chat.test/'?route.fulfill({
    contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl" data-wf-chat-app><main><section id="page-chat" class="page active"><div id="mount"></div></section></main></html>'
  }):route.abort());
  await page.goto('https://chat.test/');
  for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/workspace.js']){
    await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
  }
  const count=240;
  await page.evaluate(count=>{
    window.WFMarkChatApp=true;
    const me={id:crypto.randomUUID(),name:'Test',role:'owner'};
    const session={authenticated:true,currentAccount:me,userId:me.id,workspaceId:'fixture',sessionVersion:1};
    const state=window.fixture={reads:0,rooms:Array.from({length:count},(_,i)=>({
      id:crypto.randomUUID(),name:'فريق '+i,kind:'group',role:'owner',unread:i%2,
      last:{id:String(i+1),text:'طلب تجريبي '+i}
    }))};
    state.view=WFChat.mount({lang:'ar',container:document.querySelector('#mount'),api:{
      can:()=>true,getSession:()=>session,
      async request(action){
        if(action==='chat.init')return {me};
        if(action==='chat.rooms'){
          const rooms=structuredClone(state.rooms);
          for(const row of rooms)Object.defineProperty(row,'toJSON',{value(){state.reads++;return this;}});
          return {rooms};
        }
        return {};
      }
    }});
  },count);
  const rows=page.locator('.wf-chat-room[data-room-id]');
  await page.waitForFunction(n=>document.querySelectorAll('.wf-chat-room[data-room-id]').length===n,count);
  const {login,local}=await page.evaluate(()=>{
    const login=fixture.reads;
    fixture.reads=0;
    fixture.kept=document.querySelectorAll('.wf-chat-room[data-room-id]')[1];
    for(const key of ['unread','allChats'])document.querySelector('[data-inbox-filter="'+key+'"]').click();
    return {login,local:fixture.reads};
  });
  await page.evaluate(()=>{
    fixture.reads=0;
    const first=fixture.rooms.shift();
    first.last.text='تم تعديل الطلب';
    fixture.rooms.push(first);
    window.dispatchEvent(new Event('online'));
  });
  await page.waitForFunction(()=>document.querySelectorAll('.wf-chat-room[data-room-id]')[0]===fixture.kept);
  assert.match(await rows.last().innerText(),/تم تعديل الطلب/);
  const refresh=await page.evaluate(()=>fixture.reads);
  t.diagnostic(JSON.stringify({count,login,local,refresh}));
  assert.deepEqual({login,local,refresh},{login:count,local:0,refresh:count});
  assert.deepEqual(errors,[]);
});
