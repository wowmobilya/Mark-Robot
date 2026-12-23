'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs/promises');
const {chromium,webkit}=require('playwright');
for(const engine of [chromium,webkit])test(engine.name()+' direct requests to speak remain reachable, transient and muted',async t=>{
 const browser=await engine.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<!doctype html><html data-wf-chat-app lang="ar" dir="rtl"><body></body></html>'}):r.abort());
 await page.goto('https://call.test/');
 for(const file of ['chat/access.css','modules/chat/styles.css','modules/chat/call-ui.css'])await page.addStyleTag({path:path.join(__dirname,'..',file)});
 await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-ui.js')});
 await page.evaluate(()=>{
  // Control-only fixture. WebKit on Windows does not expose capture devices.
  window.RTCPeerConnection ||= class PresentationPeer {};
  if(!navigator.mediaDevices?.getUserMedia)Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{throw Error('unexpected capture');}}});
  const me=crypto.randomUUID(),peer=crypto.randomUUID();
  window.requestCount=0;window.muteCount=0;
  window.state={muted:true,connected:true,mediaEncrypted:true,cues:[],call:{id:crypto.randomUUID(),roomId:crypto.randomUUID(),callerId:peer,kind:'audio',status:'active',startedAt:new Date().toISOString(),participants:[{id:me,status:'joined'},{id:peer,name:'نور',status:'joined'}]}};
  window.WFCallManager={create(opts){
   window.emit=()=>opts.onState(state);
   return {poll:async()=>{},stop(){},micToggle(){muteCount++;},async teamCue(key){requestCount++;state.cues=[{id:me,key}];emit();}};
  }};
  window.ui=WFChatCallUI.mount({container:document.body,api:{can:()=>true,getSession:()=>({userId:me,authenticated:true})},lang:'ar'});
  emit();
 });
 const hand=page.locator('[data-call-control=hand]'),status=page.locator('.wf-team-cue-status');
 const capture=async name=>{
  if(!process.env.CALL_SCREENSHOTS_DIR)return;
  const dir=path.join(process.env.CALL_SCREENSHOTS_DIR,engine.name());
  await fs.mkdir(dir,{recursive:true});await page.screenshot({path:path.join(dir,name+'.png')});
 };
 for(const [width,height,kind] of [[390,844,'audio'],[320,568,'audio'],[640,360,'audio'],[800,1280,'audio'],[1280,800,'audio'],[800,1280,'video'],[1280,800,'video'],[390,844,'video'],[568,320,'video']]){
  await page.setViewportSize({width,height});
  await page.emulateMedia({reducedMotion:width===390?'no-preference':'reduce'});
  await page.evaluate(({width,kind})=>{document.documentElement.dataset.theme=width>700?'dark':'light';state.call.kind=kind;state.cues=[];emit();},{width,kind});
  const before=await page.evaluate(()=>requestCount);
  const geometry=await hand.evaluate(b=>{const r=b.getBoundingClientRect(),s=b.querySelector('svg').getBoundingClientRect();
   return [r.width,r.height,s.width,b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))];});
  assert(geometry[0]>=55&&geometry[1]>=55&&geometry[2]>=30&&geometry[3],JSON.stringify({width,height,geometry}));
  await hand.tap();
  await hand.evaluate(el=>el.click());
  assert.equal(await page.evaluate(()=>requestCount),before+1);
  assert.equal(await page.evaluate(()=>muteCount),0);
  assert.match(await status.innerText(),/رفعت يدك لطلب الكلام/);
  assert.equal(await page.locator('dialog[open]').count(),1);
  if(width!==390)assert.equal(await hand.locator('svg').evaluate(el=>getComputedStyle(el).animationName),'none');
  await capture(kind+'-'+width+'-raised');
  await page.evaluate(()=>{state.cues=[{id:state.call.participants[1].id,key:'hand'}];emit();});
  assert.match(await status.innerText(),/نور.*يطلب الكلام/);
  assert.equal(await hand.getAttribute('aria-pressed'),'false');
  const box=await status.boundingBox();assert(box.x>=0&&box.y>=0&&box.x+box.width<=width+1&&box.y+box.height<=height+1);
  if(width===390)await capture(kind+'-'+width+'-peer');
  if(kind==='video'&&height===320){
   // The secondary signals can be reached by scrolling the short utility rail.
   await page.locator('[data-call-control=teamCue]').tap();
   await page.locator('[data-team-cue=unclear]').tap();
   assert.match(await status.innerText(),/الصوت غير واضح/);
   await hand.tap();
   assert.match(await status.innerText(),/رفعت يدك لطلب الكلام/);
   assert.equal(await page.evaluate(()=>muteCount),0);
  }
 }
 await page.evaluate(()=>{state.call.kind='audio';state.cues=[];emit();});
 await page.locator('[data-call-control=more]').tap();
 await page.locator('[data-call-control=teamCue]').tap();
 assert.deepEqual(await page.locator('[data-team-cue]').evaluateAll(nodes=>nodes.map(n=>n.dataset.teamCue)),['repeat','unclear','ready']);
 await page.locator('[data-team-cue=ready]').tap();
 await page.evaluate(()=>{state.connected=false;emit();});
 assert.equal(await hand.isDisabled(),true);
 await page.evaluate(()=>ui.dispose());
 assert.deepEqual(errors,[]);
});
