'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {prepare}=require('./fixtures/chat-reentry.cjs');

for(const lang of ['ar','en'])test('WOW Chat '+lang+' page preview is local, inert and cancellable',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('pageerror',error=>errors.push(error.message));
  await p.route('**/*',r=>r.abort());
  await prepare(p,{lang,employee:true,beforeOpen:()=>{
    window.WFMarkChatApp=true;
    document.documentElement.dataset.wfChatApp='';
    window.statusReads=0;
    window.WOWStatusTransport={request:async()=>{
      window.statusReads++;
      return {items:[],enabled:true,hours:window.statusHours||24};
    }};
  }});
  await p.addScriptTag({path:path.resolve(__dirname,'../modules/chat/status.js')});
  await p.locator('[data-msg="64"]').waitFor();
  await p.locator('.wf-chat-back').press('Enter');
  const dock=p.locator('.wf-chat-dock'),preview=p.locator('.wf-chat-neighbor');
  const bounds=await dock.boundingBox(),reads=await p.evaluate(()=>window.statusReads);
  const heading=p.locator('.wf-chat-inbox-heading'),search=p.locator('.wf-chat-room-search');
  const top=await heading.boundingBox(),origin=await search.boundingBox();
  const row=await p.locator('.wf-chat-room').first().boundingBox(),sign=lang==='ar'?1:-1;
  const input=await p.context().newCDPSession(p);
  const send=(type,dx)=>input.send('Input.dispatchTouchEvent',{type,
    touchPoints:dx==null?[]:[{x:row.x+row.width/2+sign*dx,y:row.y+row.height/2}]});
  await send('touchStart',0);
  await send('touchMove',135);
  await p.waitForFunction(()=>Math.abs(parseFloat(document.querySelector('.wf-chat-rooms').style.translate))>120);
  assert.deepEqual(await dock.boundingBox(),bounds);
  assert.deepEqual(await heading.boundingBox(),top);
  assert.ok(((await search.boundingBox()).x-origin.x)*sign>120);
  assert.ok((await preview.boundingBox()).y>=top.y+top.height-.5);
  assert.ok(await dock.evaluate(el=>[...el.querySelectorAll('button[data-tab]:not([hidden])')].every(button=>{
    const r=button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
  })));
  const info=await preview.evaluate(node=>{
    const box=node.getBoundingClientRect();
    return {inert:node.inert,hidden:node.getAttribute('aria-hidden'),pane:node.dataset.pane,
      travel:node.dataset.edge==='left'?box.right:innerWidth-box.left,
      text:node.textContent,interactive:!!node.querySelector('img,button,a,input')};
  });
  assert.ok(info.travel>115&&info.travel<140,'page edge should track input');
  assert.equal(info.pane,'status');
  assert.equal(info.text,await dock.locator('[data-tab=status] span').textContent());
  assert.ok(info.inert&&!info.interactive&&info.hidden==='true');
  assert.equal(await p.evaluate(()=>window.statusReads),reads);
  await send('touchCancel');
  await preview.waitFor({state:'detached'});
  assert.equal(await dock.locator('[aria-current=page]').getAttribute('data-tab'),'rooms');
  assert.equal(await dock.evaluate(e=>e.style.getPropertyValue('--wf-page-index')),'');
  await send('touchStart',0);
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.evaluate(()=>new Promise(requestAnimationFrame));
  await send('touchMove',135);
  assert.equal(await preview.count(),0);
  await send('touchEnd');
  await p.locator('#wow-chat-status[open]').waitFor();
  // A list refresh replaces the touched row while the animated scroller stays attached.
  // Reversing direction while the reply arrives must still reach the inbox.
  await p.emulateMedia({reducedMotion:'no-preference'});
  const status=p.locator('#wow-chat-status .ws-body');
  await status.waitFor();
  const sample=await status.evaluate((el,sign)=>{
    window.initialScroller=el;window.initialStatus=el.firstElementChild;
    window.dispatchStatusTouch=(type,dx)=>{
      const point=new Touch({identifier:74,target:initialStatus,clientX:190-sign*dx,clientY:350});
      initialStatus.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,
        touches:type==='touchend'?[]:[point],changedTouches:[point]}));
    };
    dispatchStatusTouch('touchstart',0);
    dispatchStatusTouch('touchmove',116);
    const first=parseFloat(getComputedStyle(el).translate)*-sign;
    const title=el.closest('dialog').querySelector('.ws-head');
    const headingX=title.getBoundingClientRect().x;
    window.statusHours=12;
    document.querySelector('#wow-chat-status [data-action=refresh]').click();
    return {first,headingX};
  },sign);
  await p.waitForFunction(()=>!initialStatus.isConnected);
  assert.ok(await status.evaluate(el=>el===initialScroller));
  assert.equal((await p.locator('#wow-chat-status .ws-head').boundingBox()).x,sample.headingX);
  assert.equal(await status.evaluate(el=>parseFloat(getComputedStyle(el).translate)),sample.first*-sign);
  await p.evaluate(()=>{dispatchStatusTouch('touchmove',142);dispatchStatusTouch('touchend',142);});
  assert.equal(await dock.locator('[aria-current=page]').getAttribute('data-tab'),'rooms');
  assert.ok(sample.first>76&&sample.first<=116,'the first coarse touch packet follows the finger immediately');
  await preview.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
});
