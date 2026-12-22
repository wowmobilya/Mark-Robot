'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
const local=file=>path.resolve(__dirname,'..',file);

test('WOW Chat enlarged inbox, keyboard, five tabs and landscape media adapt to available space',async t=>{
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
 t.after(()=>browser.close());
 const page=await browser.newPage({hasTouch:true,reducedMotion:'reduce',viewport:{width:320,height:568}});
 page.setDefaultTimeout(4000);
 const tabs={rooms:'Chats',status:'Statuts',calls:'Appels',rewards:'Prix',more:'Plus'};
 const shell=`<!doctype html><html lang="fr" data-wf-chat-app><meta name="viewport" content="width=device-width,initial-scale=1">
 <style>*{box-sizing:border-box}html{font:24px system-ui}body,h3{margin:0}button,input{font:inherit}</style>
 <section id="page-chat" class="page active"><div class="wf-ops-body">
 <div class="wf-chat" data-screen="rooms"><aside class="wf-chat-side">
 <div class="wf-chat-sidebar-tools">
  <div class="wf-chat-chips wf-chat-inbox-heading">
   <span class="wf-chat-inbox-mascot"></span><div class="wf-chat-inbox-title"><span class="wf-chat-brand">WOW TCHAT</span><h3>Conversations</h3></div>
   <div class="wf-chat-chips wf-chat-side-actions"><button class="wf-chat-icon">+</button><button class="wf-chat-icon">✎</button><button class="wf-chat-icon">⋮</button></div>
  </div>
  <div class="wf-calling-shortcuts wf-calling-picker"><button class="wf-calling-start"><span class="wf-calling-label-text">Голосовой звонок</span></button>
  <button class="wf-calling-start"><span class="wf-calling-label-text">Видеозвонок</span></button></div>
  <div class="wf-chat-sections"><button>Statuts</button><button>Prix</button></div>
  <div class="wf-chat-room-search"><input type="search" placeholder="Rechercher une discussion"></div>
 </div>
 <div class="wf-chat-rooms"><button class="wf-chat-room">Team</button></div></aside>
 <nav class="wf-chat-dock">${Object.entries(tabs).map(([key,label])=>'<button data-tab="'+key+'"><svg width="22" height="22"></svg><span>'+label+'</span></button>').join('')}</nav>
 </div></div></section>`;
 await page.route('**/*',route=>route.fulfill({contentType:'text/html;charset=utf-8',body:shell}));
 await page.goto('https://layout.test/');
 for(const file of ['modules/chat/styles.css','chat/access.css','chat/brand.css','modules/chat/status.css'])await page.addStyleTag({path:local(file)});
 await page.addScriptTag({path:local('modules/chat/status.js')});
 for(const [width,height] of [[320,568],[375,660],[412,750],[568,320],[667,375],[768,1024],[1024,768],[800,1280],[1280,800],[1366,768],[1920,1080]]){
  await page.setViewportSize({width,height});
  // Isolated CSS fixture. The mounted controller is exercised in wow-chat-dock.
  await page.locator('.wf-chat').evaluate((app,compact)=>app.toggleAttribute('data-compact-chat',compact),width<=1366);
  const stats=await page.evaluate(()=>{
   const side=document.querySelector('.wf-chat-side'),search=side.querySelector('input').getBoundingClientRect();
   const buttons=[...document.querySelectorAll('.wf-chat-dock button,.wf-chat-sections button')].filter(node=>node.offsetWidth);
   return [side.scrollWidth<=side.clientWidth+1,search.right<=side.getBoundingClientRect().right+1,buttons.length,
    buttons.every(b=>b.offsetHeight>=44&&b.offsetWidth>=44&&b.scrollHeight<=b.clientHeight+1&&b.scrollWidth<=b.clientWidth+1)];
  });
  assert.deepEqual(stats,[true,true,width<=1366?5:2,true],String(width));
 }
 await page.setViewportSize({width:375,height:667});
 await page.locator('.wf-chat').evaluate(app=>app.toggleAttribute('data-compact-chat',true));
 await page.locator('input').focus();
 await page.evaluate(()=>document.getElementById('page-chat').style.setProperty('--wf-chat-keyboard-space','240px'));
 assert.equal(await page.locator('.wf-chat-dock').isVisible(),false);
 assert((await page.locator('input').boundingBox()).y<40);
 await page.evaluate(()=>{
  const item={id:crypto.randomUUID(),name:'Long name '.repeat(15),expiresAt:new Date(Date.now()+60000).toISOString(),kind:'video',canManage:true,mine:true,category:'notice',caption:'Long caption '.repeat(36)};
  WOWChatStatus.open({language:'ru',current:()=>true,request:op=>op==='list'?{items:[item]}:new Promise(()=>{})});
 });
 await page.locator('.ws-row').tap();
 for(const [width,height] of [[320,568],[667,275],[844,390],[768,1024],[1366,768]]){
  await page.setViewportSize({width,height});
  assert(await page.locator('.ws-nav').evaluate(node=>node.scrollWidth<=node.clientWidth+1&&node.getBoundingClientRect().bottom<=innerHeight+1));
  if(height<400)assert((await page.locator('.ws-stage').boundingBox()).height>=height-65);
 }
});
