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

for(const lang of ['ar','en'])test(engine.name()+' WOW Chat '+lang+' follows a renewed swipe after crossing back with thumb drift',async t=>{
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.abort());
  await prepare(page,{lang,employee:true,beforeOpen:()=>{
    window.WFMarkChatApp=true;
    document.documentElement.dataset.wfChatApp='';
    window.WOWStatusTransport={request:async()=>({items:[],enabled:true,hours:24})};
  }});
  for(const file of ['vendor/motion-15.0.2/dom-mini.js','ui-navigation-motion.js','modules/chat/status.js'])
    await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
  await page.locator('[data-msg="64"]').waitFor();
  await page.locator('.wf-chat-back').press('Enter');
  const row=page.locator('.wf-chat-room').first();
  const sample=async(points,reduced=false)=>{
    await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
    return row.evaluate(async(el,{points,sign})=>{
      const list=el.closest('.wf-chat-rooms'),header=document.querySelector('.wf-chat-inbox-heading');
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      await Promise.allSettled(list.getAnimations().map(a=>a.finished));
      const origin=header.getBoundingClientRect().x;
      const touch=(type,dx,dy)=>{
        const point={identifier:34,target:el,clientX:180+sign*dx,clientY:220+dy};
        el.dispatchEvent(Object.assign(new Event(type,{bubbles:true,cancelable:true}),{
          touches:type==='touchend'?[]:[point],changedTouches:[point]}));
      };
      touch('touchstart',0,0);
      const offsets=[],shifts=[];
      for(const [x,y] of points){
        touch('touchmove',x,y);
        await frame();
        offsets.push((parseFloat(list.style.translate)||0)*sign||0);
        shifts.push(header.getBoundingClientRect().x-origin);
      }
      touch('touchend',...points.at(-1));
      const tab=document.querySelector('.wf-chat-dock [aria-current=page]').dataset.tab;
      if(tab!=='rooms')document.querySelector('.wf-chat-dock [data-tab=rooms]').click();
      return {offsets,shifts,tab};
    },{points,sign:lang==='ar'?1:-1});
  };
  const returnPath=[[142,4],[22,8],[89,10]],crossBack=[[138,12],[-8,39],[90,40]];
  const again=await sample(returnPath),drift=await sample(crossBack),quiet=await sample(returnPath,true);
  t.diagnostic(JSON.stringify({again,drift,quiet}));
  assert.deepEqual(again.shifts,[0,0,0]);
  assert.deepEqual(drift.shifts,[0,0,0]);
  assert.equal(again.tab,'status');
  assert.equal(drift.offsets[2],90);
  assert.equal(drift.tab,'status');
  assert.deepEqual(quiet.offsets,[0,0,0]);
  assert.equal(quiet.tab,'status');
  assert.equal((await sample([[142,4],[104,8],[111,11]])).tab,'rooms','a small wobble cannot undo a cancellation');
  assert.equal((await sample([[9,19],[90,30]])).tab,'rooms','a vertical scroll never changes tabs');
  assert.deepEqual(errors,[]);
});


if(engine===chromium)for(const lang of ['ar','en'])test('WOW Chat '+lang+' lets the thumb cancel and resume a conversation edge return',async t=>{
  const browser=await engine.launch({executablePath:process.env.CHROMIUM_PATH});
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
  const thread=page.locator('.wf-chat-thread'),header=page.locator('.wf-chat-back');
  const fixed=await header.boundingBox();
  const cdp=await page.context().newCDPSession(page);
  const send=(type,dx)=>cdp.send('Input.dispatchTouchEvent',{type,
    touchPoints:dx===undefined?[]:[{x:lang==='ar'?360-dx:30+dx,y:422}]});
  const sweep=async(path,finish='touchEnd')=>{
    await thread.evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
    await send('touchStart',0);
    for(const dx of path)await send('touchMove',dx);
    assert.deepEqual(await header.boundingBox(),fixed);
    const x=await thread.evaluate(el=>parseFloat(el.style.translate)||0);
    await send(finish);
    assert.equal(await thread.evaluate(el=>el.style.translate),'');
    return {screen:await page.locator('.wf-chat').getAttribute('data-screen'),x};
  };
  const retreat=await sweep([30,110,196,124]);
  assert.equal(retreat.screen,'room');
  assert.ok(Math.abs(retreat.x)>90,'the thread followed the drag before returning');
  assert.equal((await sweep([28,132],'touchCancel')).screen,'room');
  // While the finger is still down, changing either motion preference must
  // remove the live drag offset without losing the user's back gesture.
  for(const source of ['app','system']){
    await thread.evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)));
    await send('touchStart',0);
    for(const dx of [32,76,116])await send('touchMove',dx);
    assert.ok(Math.abs(await thread.evaluate(el=>parseFloat(el.style.translate)))>90);
    if(source==='app')await page.evaluate(()=>document.documentElement.dataset.wfMotion='reduced');
    else await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>!document.querySelector('.wf-chat-thread')?.style.translate,null,{timeout:1000});
    await send('touchMove',203);
    assert.equal(await thread.evaluate(el=>el.style.translate),'',source+' stops an in-progress drag');
    assert.deepEqual(await header.boundingBox(),fixed);
    await send(source==='app'?'touchCancel':'touchEnd');
    if(source==='app'){
      assert.equal(await page.locator('.wf-chat').getAttribute('data-screen'),'room');
      await page.evaluate(()=>delete document.documentElement.dataset.wfMotion);
    }else{
      await page.locator('.wf-chat[data-screen=rooms]').waitFor();
      await page.locator('.wf-chat-room').first().tap();
      await page.locator('[data-msg="64"]').waitFor();
    }
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.deepEqual(await sweep([30,110,196,124,129]),{screen:'room',x:0});
  assert.equal((await sweep([30,110,196,124,161])).screen,'rooms');
  assert.deepEqual(errors,[]);
});

for(const lang of ['ar','en'])test(engine.name()+' WOW Chat '+lang+' keeps the Status glide when the first reply lands',async t=>{
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'no-preference'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.abort());
  await prepare(p,{lang,employee:true,beforeOpen:()=>{
    window.WFMarkChatApp=true;
    document.documentElement.dataset.wfChatApp='';
    window.WOWStatusTransport={request:()=>new Promise(resolve=>{
      window.deliverStatus=()=>resolve({items:[],enabled:true,hours:12});
    })};
  }});
  for(const file of ['vendor/motion-15.0.2/dom-mini.js','ui-navigation-motion.js','modules/chat/status.js'])
    await p.addScriptTag({path:path.resolve(__dirname,'..',file)});
  await p.locator('[data-msg="64"]').waitFor();
  await p.locator('.wf-chat-back').press('Enter');
  const result=await p.locator('.wf-chat-room').first().evaluate(async(row,sign)=>{
    function touch(type,dx){
      const point={identifier:8,target:row,clientX:190+sign*dx,clientY:300};
      row.dispatchEvent(Object.assign(new Event(type,{bubbles:true,cancelable:true}),{
        touches:type==='touchend'?[]:[point],changedTouches:[point]}));
    }
    touch('touchstart',0);
    touch('touchmove',136);
    touch('touchend',136);
    const get=selector=>document.querySelector('#wow-chat-status '+selector);
    const x=selector=>get(selector).getBoundingClientRect().x;
    // Freeze the real entrance at a known point. A fast or slow test host
    // must see the same geometry across a server response in this frame.
    const slide=get('.ws-body').getAnimations().find(a=>a.effect.getKeyframes().some(k=>k.translate));
    slide.pause();
    slide.currentTime=10;
    const before=x('.ws-body'),heading=x('.ws-head');
    window.deliverStatus();
    await new Promise(resolve=>setTimeout(resolve,0));
    const after=x('.ws-body'),header=x('.ws-head'),updated=!!get('.ws-empty');
    slide.finish();
    return {before,after,heading,header,updated};
  },lang==='ar'?1:-1);
  t.diagnostic(JSON.stringify(result));
  assert.ok(result.updated,'the initial reply must become visible without waiting for motion');
  assert.ok((lang==='ar'?-1:1)*result.before>5,'the Status pane must still be sliding in');
  assert.ok(Math.abs(result.heading-result.header)<.5,'the header stays fixed');
  assert.ok(Math.abs(result.before-result.after)<.5,'a Status reply must not reset the horizontal position');
  await p.locator('.wf-chat-neighbor').waitFor({state:'detached'});
  assert.equal(await p.locator('.wf-chat-dock [aria-current=page]').getAttribute('data-tab'),'status');
  assert.deepEqual(errors,[]);
});
