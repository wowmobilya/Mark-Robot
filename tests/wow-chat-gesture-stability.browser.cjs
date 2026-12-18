'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const {prepare}=require('./fixtures/chat-reentry.cjs');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;

for(const lang of ['ar','en'])test(engine.name()+' WOW Chat '+lang+' holds the last touch and re-grabs without a jump',async t=>{
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',r=>r.abort());
  await prepare(page,{lang,employee:true,beforeOpen:()=>{
    window.WFMarkChatApp=true;
    document.documentElement.dataset.wfChatApp='';
  }});
  for(const file of ['vendor/motion-15.0.2/dom-mini.js','ui-navigation-motion.js'])
    await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
  await page.locator('[data-msg="64"]').waitFor();
  await page.locator('.wf-chat-back').press('Enter');
  const result=await page.locator('.wf-chat-room').first().evaluate(async(row,sign)=>{
    const list=row.closest('.wf-chat-rooms');
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const position=()=>sign*(parseFloat(list.style.translate)||0);
    function touch(type,dx,dy=0){
      const point={identifier:8,target:row,clientX:190+sign*dx,clientY:300+dy};
      row.dispatchEvent(Object.assign(new Event(type,{bubbles:true,cancelable:true}),{
        touches:type==='touchcancel'?[]:[point],changedTouches:[point]}));
    }
    // A quick swipe may overlap the 138 ms thread-to-inbox glide. Finish any
    // remaining older translate track inside this gesture to expose stale writes.
    const old=list.getAnimations().filter(a=>a.effect?.getKeyframes().some(k=>k.translate));
    touch('touchstart',0);
    touch('touchmove',72);
    for(const a of old)if(a.playState==='running')a.finish();
    const first=position(),preview=document.querySelector('.wf-chat-neighbor');
    window.dispatchEvent(new Event('resize')); // Same viewport. Keep the drag.
    for(const dx of [130,145,70,-30,50,80])touch('touchmove',dx);
    const samples=[];
    for(let n=0;n<6;n++){await frame();samples.push(position());}
    const reused=preview===document.querySelector('.wf-chat-neighbor');
    touch('touchcancel',80);
    // Vertical motion should leave the current return animation alone.
    touch('touchstart',0);
    touch('touchmove',1,25);
    const returning=!!document.querySelector('.wf-chat-neighbor');
    touch('touchcancel',1,25);
    touch('touchstart',0);
    touch('touchmove',10);
    const grabbed=position();
    // Pull back towards the blocked edge. The page must pass through
    // the remaining distance before it stops at the beginning of the list.
    touch('touchmove',-12);
    await frame();
    const reverse=position();
    touch('touchmove',-95);
    await frame();
    const blocked=list.style.translate;
    touch('touchmove',60);
    document.documentElement.dataset.wfMotion='reduced';
    await frame();
    return {first,samples,reused,returning,grabbed,reverse,blocked,after:list.style.translate,
      pending:document.querySelectorAll('.wf-chat-neighbor').length,
      tab:document.querySelector('.wf-chat-dock [aria-current=page]').dataset.tab};
  },lang==='ar'?1:-1);
  t.diagnostic(JSON.stringify(result));
  assert.equal(result.first,72);
  assert.deepEqual(result.samples,[80,80,80,80,80,80]);
  assert.ok(result.reused&&result.returning);
  assert.ok(result.grabbed>=79&&result.grabbed<=90);
  assert.equal(result.reverse,68);
  assert.equal(result.blocked,'');
  assert.equal(result.after,'');
  assert.equal(result.pending,0);
  assert.equal(result.tab,'rooms');
  assert.deepEqual(errors,[]);
});
