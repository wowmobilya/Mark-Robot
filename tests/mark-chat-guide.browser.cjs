'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const repo=path.resolve(__dirname,'..'),webKit=process.env.BROWSER_ENGINE==='webkit';
async function fixture(browser,width=390,height=844,lang='ar'){
 const page=await browser.newPage({viewport:{width,height},hasTouch:true});
 await page.route('https://mark-chat.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main></main></body></html>'}));
 await page.route('https://mark-chat.test/developer-portrait.jpg',r=>r.fulfill({path:path.join(repo,'developer-portrait.jpg'),contentType:'image/jpeg'}));
 await page.goto('https://mark-chat.test/');
 await page.addScriptTag({path:path.join(repo,'modules/files/core.js')});
 await page.addScriptTag({path:path.join(repo,'modules/chat/mark-guide.js')});
 await page.addStyleTag({path:path.join(repo,'modules/chat/mark-guide.css')});
 await page.evaluate(lang=>{
  window.language=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  window.session={authenticated:true,userId:'00000000-0000-4000-8000-000000000001',workspaceId:'00000000-0000-4000-8000-000000000002',authGeneration:1};
  window.requests=[];window.capabilities={production:true,canEdit:true,mentions:true,files:true,voice:true,location:true};
  const api={getSession:()=>session,can:p=>!!session.userId,request:(a,p)=>requests.push([a,p])};
  const host=document.querySelector('main'),ui=WFFileCore.surface(host,api,()=>language,{});
  window.guide=WFMarkChatGuide.create({api,lang:()=>language,dialog:ui.dialog,el:WFFileCore.el,act:WFFileCore.button,available:()=>capabilities});
  host.append(guide.button());
 },lang);
 return page;
}
test('Mark guide is per-account, respects direct links, never sends, and remains available',async()=>{
 const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 try{
  const page=await fixture(browser);
  const reused=await page.evaluate(()=>{
   const first=document.querySelector('.wf-mark-chat-guide-trigger'),host=document.querySelector('main');
   for(let i=0;i<40;i++){
    const menu=document.createElement('div');
    host.replaceChildren(menu);menu.append(guide.button());
   }
   const before=first.title;
   language='en';guide.updateLanguage();
   const translated=first.title!==before&&first.getAttribute('aria-label')===first.title;
   language='ar';guide.updateLanguage();
   return {same:first===host.querySelector('button'),translated,restored:first.title===before};
  });
  assert.deepEqual(reused,{same:true,translated:true,restored:true});
  assert.equal(await page.evaluate(()=>guide.maybeOpen({deepLink:true})),false);
  assert.equal(await page.locator('dialog[open]').count(),0);
  assert.equal(await page.evaluate(()=>guide.maybeOpen()),true);
  await page.locator('[data-mark-guide-topic="production"]').click();
  assert.match(await page.locator('.wf-mark-chat-answer').textContent(),/أسعار/);
  assert.equal(await page.evaluate(()=>requests.length),0);
  await page.locator('[data-mark-guide-done]').click();
  assert.equal(await page.evaluate(()=>guide.maybeOpen()),false);
  await page.locator('.wf-mark-chat-guide-trigger').click();
  assert.equal(await page.locator('dialog[open]').count(),1);
  await page.evaluate(()=>{guide.dispose();session={...session,userId:'00000000-0000-4000-8000-000000000003'};});
  assert.equal(await page.locator('dialog[open]').count(),0);
  assert.equal(await page.evaluate(()=>guide.show()),false,'disposed instance cannot revive under a new account');
  await page.close();
 }finally{await browser.close();}
});
test('guide preserves original Mark eyes, five languages, bounded controls and reduced motion',async()=>{
 const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 try{
  for(const [width,height,lang] of [[320,568,'ar'],[568,320,'fr'],[390,844,'en'],[768,1024,'tr'],[1440,900,'ru']]){
   const page=await fixture(browser,width,height,lang);
   await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>guide.show());
   const result=await page.evaluate(()=>{
    const d=document.querySelector('dialog'),r=d.getBoundingClientRect();
    const buttons=[...d.querySelectorAll('button')].filter(b=>!b.hidden).map(b=>{const x=b.getBoundingClientRect();return {ok:x.left>=-1&&x.right<=innerWidth+1&&x.top>=-1&&x.bottom<=innerHeight+1&&!!document.elementFromPoint(x.x+x.width/2,x.y+x.height/2)?.closest('button'),text:b.textContent};});
    return {fit:r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1,buttons,eyes:[...d.querySelectorAll('svg use')].map(n=>n.getAttribute('transform')),motion:getComputedStyle(d.querySelector('.wf-mark-chat-wink')).animationName};
   });
   assert(result.fit,JSON.stringify(result));assert(result.buttons.every(x=>x.ok),JSON.stringify(result));
   assert.deepEqual(result.eyes.slice(-2),['translate(174 147.84)','translate(426 147.84)']);assert.equal(result.motion,'none');
   if(lang==='ar')await page.screenshot({path:'/tmp/mark274-guide-ar.png'});
   await page.close();
  }
 }finally{await browser.close();}
});
