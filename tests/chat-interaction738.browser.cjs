'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {prepare}=require('./fixtures/chat-reentry.cjs');

for(const lang of ['ar','en'])test('WOW Chat root drag tracks the finger and recovers in '+lang,async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'no-preference'});
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.abort());
  await prepare(p,{lang,employee:true,beforeOpen:()=>{
    window.WFMarkChatApp=true;
    document.documentElement.dataset.wfChatApp='';
    window.WOWStatusTransport={request:async()=>({items:[],enabled:true,hours:24})};
  }});
  for(const file of ['vendor/motion-15.0.2/dom-mini.js','ui-navigation-motion.js','modules/chat/status.js'])
    await p.addScriptTag({path:path.resolve(__dirname,'..',file)});
  await p.locator('[data-msg="64"]').waitFor();
  await p.locator('.wf-chat-back').press('Enter');
  const list=p.locator('.wf-chat-rooms'),row=p.locator('.wf-chat-room').first();
  await row.waitFor();
  const active=()=>p.locator('.wf-chat-dock [aria-current=page]').getAttribute('data-tab');
  const input=await p.context().newCDPSession(p),next=lang==='ar'?1:-1;
  const box=await row.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  const send=(type,delta)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:delta==null?[]:[{x:x+next*delta,y}]});
  const offset=()=>list.evaluate((e,sign)=>sign*parseFloat(e.style.translate)||0,next);
  const samples=[22,36,54,72,94,112,130,150];
  await send('touchStart',0);
  const offsets=[];
  for(const dx of samples){
    await send('touchMove',dx);
    offsets.push(await offset());
  }
  t.diagnostic(JSON.stringify({finger:samples,pane:offsets,distinct:new Set(offsets).size}));
  assert.equal(await active(),'rooms');
  await send('touchCancel');
  assert.equal(await active(),'rooms');
  assert.equal(await list.evaluate(e=>e.style.translate),'');
  assert.ok(Math.abs(offsets[0]-samples[0])<1,'initial travel tracks the finger');
  assert.ok(offsets.every((n,i)=>n<=samples[i]+1&&(!i||n>offsets[i-1])),'continuous motion without a hard stop');
  assert.ok(offsets.at(-1)<samples.at(-1),'resistance bounds the exposed area');

  // Drag against the first boundary, then change direction before lifting.
  await send('touchStart',0);
  await send('touchMove',-55);
  assert.equal(await offset(),0);
  await send('touchMove',45);
  assert.ok(await offset()>30);
  await send('touchMove',78);
  await send('touchEnd');
  assert.equal(await active(),'status');
  assert.equal(await list.evaluate(e=>e.style.translate),'');
  await p.evaluate(()=>WOWChatStatus.close());
  await row.waitFor();
  assert.equal(await active(),'rooms');
  // A blocked edge or a cancelled drag must never generate a compatibility click.
  await send('touchStart',0);
  await send('touchMove',110);
  await send('touchMove',-45);
  assert.equal(await offset(),0);
  await send('touchEnd');
  assert.equal(await active(),'rooms');
  // Hold the actual compositor animation part way through a cancelled drag.
  // Dispatch the next input in one task so the test is independent of CPU speed.
  const again=await row.evaluate(async(el,sign)=>{
    const pane=el.closest('.wf-chat-rooms');
    const touch=(type,dx)=>{
      const point=new Touch({identifier:41,target:el,clientX:185+sign*dx,clientY:242});
      el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,
        touches:type==='touchcancel'?[]:[point],changedTouches:[point]}));
    };
    const read=()=>sign*parseFloat(getComputedStyle(pane).translate)||0;
    touch('touchstart',0);touch('touchmove',78);touch('touchcancel',78);
    const effect=pane.getAnimations().find(a=>a.effect.getKeyframes().some(f=>f.translate));
    effect.pause();effect.currentTime=12;
    const frozen=read();
    touch('touchstart',0);
    const start=read();
    touch('touchmove',10);
    const takeover=read();
    for(let dx=11;dx<=102;dx++)touch('touchmove',dx);
    const during=read();
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const end=read();
    document.documentElement.dataset.wfMotion='reduced';
    await Promise.resolve();
    const reset=[pane.style.translate,pane.getAnimations().filter(a=>a.playState==='running').length];
    document.documentElement.removeAttribute('data-wf-motion');
    touch('touchcancel',102);
    return {frozen,start,takeover,during,end,reset};
  },next);
  t.diagnostic(JSON.stringify(again));
  assert.ok(again.frozen>10);
  assert.equal(again.start,again.frozen);
  assert.ok(again.takeover>again.start&&again.takeover<=again.start+11);
  assert.equal(again.during,again.takeover);
  assert.ok(again.end>again.during);
  assert.deepEqual(again.reset,['',0]);
  const taps=await p.evaluate(async()=>{
    const dock=document.querySelector('.wf-chat-dock');
    const live=()=>[...document.getAnimations()].filter(a=>a.effect.getKeyframes().some(f=>f.translate));
    const result=[];
    for(const id of ['status','rooms','status','rooms']){
      dock.querySelector('[data-tab='+id+']').click();
      result.push([dock.querySelector('[aria-current=page]').dataset.tab,live().length]);
    }
    document.documentElement.dataset.wfMotion='reduced';
    await Promise.resolve();
    document.documentElement.removeAttribute('data-wf-motion');
    return [result,live().length];
  });
  assert.deepEqual(taps,[[['status',1],['rooms',1],['status',1],['rooms',1]],0]);
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await send('touchStart',0);
  await send('touchMove',80);
  assert.equal(await offset(),0);
  await send('touchEnd');
  assert.equal(await active(),'status');
  assert.deepEqual(errors,[]);
});
