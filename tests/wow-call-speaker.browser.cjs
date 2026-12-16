'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

for(const engine of [chromium,webkit])test(engine.name()+' WOW speaker stays identifiable and follows the confirmed route',async t=>{
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,reducedMotion:'reduce'});
 page.setDefaultTimeout(6000);
 const origin='https://markrobot.wowfurniture.com.tr/';
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html data-wf-chat-app dir="rtl" lang="ar"><body></body></html>'}));
 for(const f of ['chat/icon-192.png','chat/wow-faces.svg'])await page.route('**/'+f+'*',r=>r.fulfill({path:path.join(__dirname,'..',f)}));
 await page.goto(origin+'chat/');
 for(const f of ['chat/access.css','modules/chat/styles.css','modules/chat/call-ui.css'])await page.addStyleTag({path:path.join(__dirname,'..',f)});
 await page.addScriptTag({path:path.join(__dirname,'../modules/chat/call-ui.js')});
 await page.evaluate(()=>{
  window.RTCPeerConnection??=class {};
  if(!navigator.mediaDevices?.getUserMedia)Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){throw Error('Unexpected capture request');}}});
  const me=crypto.randomUUID(),peer=crypto.randomUUID();
  window.session={authenticated:true,userId:me};
  window.packets=[];
  window.MarkCallAudioPort={postMessage(raw){
   const packet=JSON.parse(raw);packets.push(packet);
   const value={status:'handled',ready:true,speaker:false,label:'Receiver'};
   queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({id:packet.id,value})}));
  }};
  window.WFCallManager={create(callbacks){window.emit=callbacks.onState;return {poll:async()=>{},stop(){}};}};
  window.view=WFChatCallUI.mount({container:document.body,api:{getSession:()=>session,can:()=>true}});
  window.call={id:crypto.randomUUID(),roomId:crypto.randomUUID(),kind:'audio',callerId:peer,status:'ringing',
   participants:[{id:me,status:'invited'},{id:peer,status:'joined',name:'لينا'}]};
  window.route=(ready,speaker,id=call.id)=>dispatchEvent(new CustomEvent('mark-native-call-route',
   {detail:{callId:id,ready,speaker,label:speaker?'Speaker':'Receiver'}}));
  window.choices=()=>packets.filter(m=>m.action==='chooseOutput').length;
  emit({call});
 });
 const full=page.locator('.wf-calling-actions [data-call-control=output]'),compact=page.locator('[data-call-compact=output]');
 const shot=async name=>{
  if(process.env.CALL_SCREENSHOTS_DIR)await page.screenshot({path:path.join(process.env.CALL_SCREENSHOTS_DIR,'speaker-'+engine.name()+'-'+name+'.png')});
 };
 const usable=async b=>assert.equal(await b.evaluate(el=>{
  const r=el.getBoundingClientRect();
  return r.width>=44&&r.height>=44&&r.x>=0&&r.right<=innerWidth+1&&r.y>=0&&r.bottom<=innerHeight+1&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
 }),true);
 assert.equal(await full.count(),0);
 assert.equal(await compact.isVisible(),false);
 await page.evaluate(()=>{emit({call:null});call.id=crypto.randomUUID();call.callerId=session.userId;
  call.participants[0].status='joined';call.participants[1].status='invited';emit({call});});
 await usable(full);assert.equal(await full.isDisabled(),true);
 assert.equal(await full.locator('.wf-call-control-label').textContent(),'مكبر الصوت');
 const glyph=await full.locator('svg').innerHTML();
 await page.evaluate(()=>{call.status='active';call.participants[1].status='joined';emit({call,connected:true});});
 await page.waitForFunction(()=>document.querySelector('[data-call-control=output]')?.getAttribute('aria-pressed')==='false');
 assert.equal(await full.locator('svg').innerHTML(),glyph);
 assert.match(await full.getAttribute('aria-label'),/مكبر الصوت.*Receiver/);
 await full.evaluate(el=>el.click());assert.equal(await page.evaluate(()=>choices()),0);
 await full.tap();
 await page.waitForFunction(()=>choices()===1);
 assert.equal(await full.getAttribute('aria-pressed'),'false','a request is not route confirmation');
 await page.evaluate(()=>route(true,true));
 assert.equal(await full.getAttribute('aria-pressed'),'true');
 await shot('audio');
 await page.setViewportSize({width:568,height:320});await usable(full);await shot('landscape');
 await page.evaluate(()=>{call.kind='video';emit({call,connected:true});});
 await usable(full);assert.equal(await full.locator('svg').innerHTML(),glyph);await shot('video');
 await page.setViewportSize({width:320,height:568});
 await page.locator('.wf-call-collapse').tap();await usable(compact);
 assert.equal(await compact.getAttribute('aria-pressed'),'true');
 await shot('compact');
 await compact.tap();await page.waitForFunction(()=>choices()===2);
 assert.equal(await compact.getAttribute('aria-pressed'),'false');
 assert.equal(await full.isVisible(),false);
 await page.evaluate(()=>route(true,true,crypto.randomUUID()));
 assert.equal(await compact.getAttribute('aria-pressed'),'false');
 await page.evaluate(()=>route(false,true));
 assert.equal(await compact.getAttribute('aria-pressed'),null);
 await page.evaluate(()=>{session.authenticated=false;route(true,true);});
 assert.equal(await compact.getAttribute('aria-pressed'),null);
 await page.evaluate(()=>view.dispose());
});
