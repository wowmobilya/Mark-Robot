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
  // On a coarse first packet feedback starts immediately, then converges.
  const reach=async limit=>p.waitForFunction(({sign,limit})=>
    (parseFloat(document.querySelector('.wf-chat-rooms').style.translate)||0)*sign>=limit,{sign:next,limit});
  const offsets=[];
  for(const dx of samples){
    await send('touchMove',dx);
    if(!offsets.length){
      const immediate=await offset();
      assert.ok(immediate>0&&immediate<=dx);
      await reach(dx-.5);
    }else await reach(offsets.at(-1)+.01);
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

  await list.evaluate(e=>Promise.allSettled(e.getAnimations().map(a=>a.finished)));
  // Sample rendered offsets, including frames without a new packet. Never
  // mistake a target written to an inline property for smooth visual motion.
  const gaps=await row.evaluate(async(el,sign)=>{
    const pane=el.closest('.wf-chat-rooms');
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const read=()=>sign*parseFloat(getComputedStyle(pane).translate)||0;
    const touch=(type,dx)=>{
      const point=new Touch({identifier:82,target:el,clientX:193+sign*dx,clientY:245});
      el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,
        touches:type==='touchmove'||type==='touchstart'?[point]:[],changedTouches:[point]}));
    };
    const values=[];
    touch('touchstart',0);
    for(let i=0;i<18;i++){
      if(i%3===0)touch('touchmove',16+6*i);
      await frame();
      values.push(read());
    }
    touch('touchmove',57);
    await frame();
    const reverse=read();
    touch('touchend',57);
    const released=read();
    await frame();await frame();
    return {values,reverse,released,left:pane.style.translate};
  },next);
  t.diagnostic(JSON.stringify(gaps));
  assert.ok(gaps.values.every((x,i,a)=>!i||x>=a[i-1]),'no backward jitter');
  // A paused finger must hold the last rendered position. Synthesizing
  // movement between packets makes reversal and re-grab visibly jump.
  for(let i=0;i<gaps.values.length;i+=3){
    const [start,middle,end]=gaps.values.slice(i,i+3);
    assert.ok(start>(gaps.values[i-1]||0),'each new packet advances the pane');
    assert.ok(start<=16+6*i+.5,'the pane never leads the finger');
    assert.ok(Math.abs(start-middle)<.1&&Math.abs(start-end)<.1,'hold between touch packets');
  }
  assert.ok(Math.abs(gaps.reverse-57)<.5,'a reversal tracks the new finger position');
  assert.ok(gaps.reverse<gaps.values.at(-1),'reverse on the next frame');
  assert.ok(Math.abs(gaps.released-gaps.reverse)<1,'settle from the visible position');
  assert.equal(gaps.left,'','no late drag frame after release');
  assert.equal(await active(),'rooms','a deliberate partial return cancels the swipe');

  // A quick swipe must commit even before the first scheduled frame.
  await row.evaluate((el,sign)=>{
    for(const [type,dx] of [['touchstart',0],['touchmove',92],['touchend',92]]){
      const point=new Touch({identifier:71,target:el,clientX:190+sign*dx,clientY:230});
      el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,
        touches:type==='touchend'?[]:[point],changedTouches:[point]}));
    }
  },next);
  assert.equal(await active(),'status');
  await p.locator('.wf-chat-dock [data-tab=rooms]').tap();
  assert.equal(await active(),'rooms');
  await list.evaluate(e=>Promise.allSettled(e.getAnimations().map(a=>a.finished)));
  assert.equal(await list.evaluate(e=>e.style.translate),'');

  // Drag against the first boundary, then change direction before lifting.
  await send('touchStart',0);
  await send('touchMove',-55);
  assert.equal(await offset(),0);
  await send('touchMove',45);
  await reach(30);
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
  await p.waitForFunction(()=>!document.querySelector('.wf-chat-rooms').style.translate);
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
    touch('touchstart',0);touch('touchmove',78);
    await new Promise(resolve=>requestAnimationFrame(resolve));
    touch('touchcancel',78);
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
    // Capture a pane already far from rest. Increasing drag distances even
    // past the elastic knee must never pull this pane back toward the origin.
    const hold=async dx=>{
      touch('touchmove',dx);
      let last;
      for(let i=0;i<36;i++){
        await new Promise(resolve=>requestAnimationFrame(resolve));
        const value=read();
        if(value===last)return value;
        last=value;
      }
      throw Error('drag never settled');
    };
    await hold(160);touch('touchcancel',160);
    const returning=pane.getAnimations().find(a=>a.effect.getKeyframes().some(f=>f.translate));
    returning.pause();returning.currentTime=0;
    const path=[read()];
    touch('touchstart',0);
    for(const dx of [35,75,110,148])path.push(await hold(dx));
    document.documentElement.dataset.wfMotion='reduced';
    await Promise.resolve();
    const reset=[pane.style.translate,pane.getAnimations().filter(a=>a.playState==='running').length];
    document.documentElement.removeAttribute('data-wf-motion');
    touch('touchcancel',102);
    return {frozen,start,takeover,during,end,path,reset};
  },next);
  t.diagnostic(JSON.stringify(again));
  assert.ok(again.frozen>10);
  assert.equal(again.start,again.frozen);
  assert.ok(again.takeover>again.start&&again.takeover<=again.start+11);
  assert.equal(again.during,again.takeover);
  assert.ok(again.end>again.during);
  assert.ok(again.path[0]>90&&again.path.every((x,i,a)=>!i||x>a[i-1]),'monotonic re-grab');
  assert.deepEqual(again.reset,['',0]);
  const taps=await p.evaluate(async()=>{
    const dock=document.querySelector('.wf-chat-dock');
    // Exclude only the dock's decorative glyphs. Every other translating
    // layer must belong to the new pane, including its search and filters.
    const live=()=>document.getAnimations().filter(a=>a.effect.getKeyframes().some(f=>f.translate))
      .map(a=>a.effect.target).filter(el=>!el.matches('.wf-chat-dock > button > :is(svg,span)'));
    const result=[];
    for(const id of ['status','rooms','status','rooms']){
      dock.querySelector('[data-tab='+id+']').click();
      const expected=id==='rooms'?
        [...document.querySelectorAll('.wf-chat-rooms,.wf-chat-sidebar-tools > :not(.wf-chat-inbox-heading)')]:
        [document.querySelector('#wow-chat-status .ws-body')];
      const tracks=live();
      result.push([dock.querySelector('[aria-current=page]').dataset.tab,
        tracks.length===expected.length&&expected.every(el=>tracks.includes(el))]);
    }
    document.documentElement.dataset.wfMotion='reduced';
    await Promise.resolve();
    document.documentElement.removeAttribute('data-wf-motion');
    return [result,live().length];
  });
  assert.deepEqual(taps,[[['status',true],['rooms',true],['status',true],['rooms',true]],0]);
  // A refreshed row under a moving finger must not eat the remaining events.
  await send('touchStart',0);await send('touchMove',32);
  await row.evaluate(node=>{
    const copy=node.cloneNode(true);node.replaceWith(copy);window.putRowBack=()=>copy.replaceWith(node);
  });
  await send('touchMove',108);await send('touchEnd');
  await p.evaluate(()=>window.putRowBack());
  assert.equal(await active(),'status','a horizontal swipe survives row replacement');
  await p.locator('.wf-chat-dock [data-tab=rooms]').tap();
  assert.equal(await active(),'rooms');
  // Revalidate without replacing the current list. The latest touch wins.
  const checking=()=>p.evaluate(()=>{
    const gate=new Promise(resolve=>window.resumeChat=()=>{window.checkingChat=false;resolve();});
    window.checkingChat=true;
    window.WFAccountAccess.isRevalidating=()=>window.checkingChat;
    window.WFAccountAccess.whenRevalidated=()=>gate;
  });
  const resume=()=>p.evaluate(()=>window.resumeChat());
  const sweep=async()=>{
    await send('touchStart',0);await send('touchMove',90);await send('touchEnd');
    assert.equal(await active(),'rooms');
  };
  await checking();await sweep();
  await send('touchStart',0);await send('touchCancel');
  await resume();assert.equal(await active(),'rooms','a new touch cancels pending navigation');
  await checking();await sweep();
  await p.evaluate(()=>{window.allowed=false;window.resumeChat();});
  assert.equal(await active(),'rooms','a failed permission check cannot switch tabs');
  await p.evaluate(()=>{window.allowed=true;});
  await checking();await sweep();await resume();
  assert.equal(await active(),'status','resume the swipe only when authorized');
  await p.locator('.wf-chat-dock [data-tab=rooms]').click();
  assert.equal(await active(),'rooms');
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await send('touchStart',0);
  await send('touchMove',80);
  assert.equal(await offset(),0);
  await send('touchEnd');
  assert.equal(await active(),'status');
  assert.deepEqual(errors,[]);
});
