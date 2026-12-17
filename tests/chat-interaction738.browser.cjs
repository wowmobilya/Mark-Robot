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
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await send('touchStart',0);
  await send('touchMove',80);
  assert.equal(await offset(),0);
  await send('touchEnd');
  assert.equal(await active(),'status');
  assert.deepEqual(errors,[]);
});
