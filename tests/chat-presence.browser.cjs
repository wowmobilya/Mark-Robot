'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
test('direct chat renders last seen from the authenticated service',async t=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.route('https://chat.test/',r=>r.fulfill({contentType:'text/html',body:'<html dir="rtl"><body><section id="page-chat" class="page active"><div id="app"></div></section></body></html>'}));
 await page.goto('https://chat.test/');
 await page.addStyleTag({content:'.wf-chat-indicators:empty{display:none}'});
 for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/settings.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(root,file)});
 await page.evaluate(()=>{
  const me={id:'00000000-0000-4000-8000-000000000001',name:'Owner',role:'owner'};
  const room={id:'00000000-0000-4000-8000-000000000002',kind:'direct',name:'Peer',unread:0,
    peer:{id:'00000000-0000-4000-8000-000000000004',name:'Peer'}};
  window.sent=[];window.peerTyping=true;let enabled=true;
  const api={can:()=>true,getSession:()=>({authenticated:true,userId:me.id,workspaceId:'00000000-0000-4000-8000-000000000003',currentAccount:me}),async request(action,data){
    if(action==='chat.init')return {me};if(action==='chat.rooms')return {rooms:[room]};
    if(action==='chat.feed')return {messages:[],typing:window.peerTyping?[room.peer]:[],prefs:{wallpaper:'plain',readId:'0'}};
    if(action==='chat.presence'){sent.push(data);if(data.enabled!==undefined)enabled=data.enabled;return {enabled,lastSeenAt:enabled&&data.roomId?'2026-11-30T20:00:00Z':null};}
    return {};
  }};
  WFChat.mount({api,container:document.querySelector('#app'),lang:'ar',params:{roomId:room.id}});
 });
 await page.waitForFunction(()=>document.querySelector('.wf-chat-room-title small')?.textContent.includes('آخر ظهور'));
 const value=await page.locator('.wf-chat-room-title small').innerText();assert.match(value,/آخر ظهور/);
 const typing=page.locator('.wf-chat-room-title-name + .wf-chat-indicators');
 await typing.waitFor();
 assert.match(await typing.textContent(),/Peer.*يكتب/);
 await page.evaluate(()=>dispatchEvent(new Event('offline')));
 await typing.waitFor({state:'hidden',timeout:1000});
 await page.evaluate(()=>{window.peerTyping=false;});
 await page.getByRole('button',{name:/فتح الملف الشخصي.*Peer/}).click();
 const profile=page.getByRole('dialog',{name:'ملف الدردشة'});
 assert.equal(await profile.locator('.wf-chat-contact-seen').innerText(),value);
 assert.equal(await profile.locator('.wf-chat-contact-status').isVisible(),false);
});
