'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {prepare}=require('./fixtures/chat-reentry.cjs');

for(const lang of ['ar','en'])test('WOW Chat '+lang+' short flicks, interruptions and access changes',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('pageerror',error=>errors.push(error.message));
  await p.route('**/*',route=>route.abort());
  await prepare(p,{lang,employee:true,beforeOpen:()=>{
    window.WFMarkChatApp=true;
    document.documentElement.dataset.wfChatApp='';
    window.WOWStatusTransport={request:async()=>({items:[],enabled:true,hours:24})};
  }});
  for(const file of ['vendor/motion-15.0.2/dom-mini.js','ui-navigation-motion.js','modules/chat/status.js'])
    await p.addScriptTag({path:path.resolve(__dirname,'..',file)});
  const dock=p.locator('.wf-chat-dock'),list=p.locator('.wf-chat-rooms');
  const active=()=>dock.locator('[aria-current=page]').getAttribute('data-tab');
  const input=await p.context().newCDPSession(p),next=lang==='ar'?1:-1;
  // Use event timestamps so machine load cannot turn a quick flick into a hold.
  let start=Date.now()/1000;
  async function flick(selector,dx,{duration=70,during,abort=false}={}){
    const box=await p.locator(selector).first().boundingBox();
    const x=box.x+box.width/2,y=box.y+box.height/2;
    const send=(type,ms,delta)=>input.send('Input.dispatchTouchEvent',{type,timestamp:start+ms/1000,
      touchPoints:delta==null?[]:[{x:x+delta,y}]});
    await send('touchStart',0,0);
    await send('touchMove',30,dx);
    if(during)await during();
    await send(abort?'touchCancel':'touchEnd',duration);
    start+=duration/1000+.01;
  }
  const room='.wf-chat-room',status='#wow-chat-status .ws-body';
  await p.locator('[data-msg="64"]').waitFor();
  await flick('[data-msg="64"] .wf-chat-bubble',next*78);
  assert.match(await p.locator('.wf-chat-draft-info').textContent(),/Private cached message 64/);
  await p.locator('.wf-chat-back').press('Enter');
  await list.waitFor();
  await flick(room,next*28,{duration:450});
  await flick(room,next*28,{abort:true});
  await flick(room,next*28,{during:()=>p.evaluate(()=>{window.allowed=false;})});
  await p.evaluate(()=>{window.allowed=true;});
  assert.equal(await active(),'rooms');
  await flick(room,next*28,{during:async()=>assert.equal(Math.sign(await list.evaluate(e=>parseFloat(e.style.translate))),next)});
  assert.equal(await active(),'status');
  await flick(status,-next*28);
  assert.equal(await active(),'rooms');
  await p.emulateMedia({reducedMotion:'reduce'});
  await flick(room,next*28,{during:async()=>assert.equal(await list.evaluate(e=>e.style.translate),'')});
  assert.equal(await active(),'status');
  // Keyboard focus must work immediately after closing the previous pane.
  assert.equal(await p.evaluate(()=>{
    WOWChatStatus.close();
    const row=document.querySelector('.wf-chat-room');
    row.focus();
    return document.activeElement===row;
  }),true);
  assert.equal(await active(),'rooms');
  assert.equal(await list.evaluate(e=>e.style.translate),'');
  assert.deepEqual(errors,[]);
});
