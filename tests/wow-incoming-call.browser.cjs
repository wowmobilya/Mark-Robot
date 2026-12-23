const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

for(const engine of [chromium,webkit])test(engine.name()+' WOW Chat invitations show the confirmed caller, with touch actions for voice and video',async t=>{
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
 page.setDefaultTimeout(4000);
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html data-wf-chat-app lang="ar" dir="rtl"><body></body></html>'}));
 for(const asset of ['chat/wow-faces.svg','chat/icon-192.png']){
  await page.route('**/'+asset+'*',r=>r.fulfill({path:path.join(__dirname,'..',asset)}));
 }
 await page.route('**/caller.svg',r=>r.fulfill({contentType:'image/svg+xml',body:
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#d2f1ef"/><circle cx="100" cy="85" r="40" fill="#986439"/><circle cx="100" cy="191" r="60" fill="#205268"/></svg>'}));
 await page.goto('https://voice.test/');
 for(const file of ['chat/access.css','modules/chat/styles.css','modules/chat/call-ui.css'])await page.addStyleTag({path:path.join(__dirname,'..',file)});
 for(const file of ['core','call-ui'])await page.addScriptTag({path:path.join(__dirname,'../modules/chat',file+'.js')});
 await page.evaluate(()=>{
  // Windows WebKit lacks capture APIs. Only the mocked incoming-call UI is exercised.
  window.RTCPeerConnection??=class {};
  if(!navigator.mediaDevices?.getUserMedia)Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){throw Error('Unexpected capture request');}}});
  const me=crypto.randomUUID(),caller=crypto.randomUUID(),guest=crypto.randomUUID(),roomId=crypto.randomUUID();
  window.requests=[];window.taps=[];window.session={userId:me,authenticated:true};
  window.WFCallManager={create(callbacks){
   window.emit=callbacks.onState;
   return {poll:async()=>{},stop(){},accept:async()=>taps.push('accept'),decline:async()=>taps.push('decline')};
  }};
  const api={can:()=>true,getSession:()=>session,getCallPhotos:(room,ids,current)=>new Promise(resolve=>{
   requests.push({room,ids,current,finish:()=>resolve(new Map([[caller,'https://voice.test/caller.svg']]))});
  })};
  window.view=WFChatCallUI.mount({container:document.body,api,messageCaller:(room,person)=>room===roomId&&person===caller?()=>taps.push('chat'):null});
  window.invite=(kind,group=false)=>{
   window.call={id:crypto.randomUUID(),roomId,kind,status:'ringing',callerId:caller,participants:[
    {id:me,status:'invited'},{id:caller,status:'joined',name:'لينا أحمد'},...(group?[{id:guest,status:'joined',name:'Rami'}]:[])]};
   emit({call});
  };
  invite('video',true);
 });
 const photo=page.locator('.wf-call-avatar img');
 assert.equal(await page.evaluate(()=>requests.length===1&&requests[0].room===call.roomId&&requests[0].ids.join()===call.callerId),true);
 assert.equal(await page.locator('#wf-call-person').innerText(),'لينا أحمد');
 await page.evaluate(()=>requests[0].finish());
 await page.waitForFunction(()=>document.querySelector('.wf-call-avatar img')?.naturalWidth===200);
 assert.equal(await photo.getAttribute('referrerpolicy'),'no-referrer');
 for(const [width,height,lang] of [[390,844,'ar'],[320,568,'fr'],[568,320,'ru'],[844,390,'tr'],[820,1180,'en'],[1366,768,'ar']]){
  await page.setViewportSize({width,height});
  await page.evaluate(lang=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';view.updateLanguage();},lang);
  const box=await photo.boundingBox(),title=await page.locator('#wf-call-person').boundingBox(),type=await page.locator('.wf-call-kind').boundingBox();
  const ringing=await page.locator('.wf-call-link-state').boundingBox(),minimize=await page.locator('.wf-call-collapse').boundingBox();
  assert(ringing.x+ringing.width<=minimize.x||minimize.x+minimize.width<=ringing.x,lang);
  const route=page.locator('.wf-call-utilities [data-call-control=speaker]');
  if(engine===chromium)assert(await route.isVisible());
  const speaker=await route.isVisible()?await route.boundingBox():null;
  if(speaker)for(const label of [ringing,title,type]){
   assert(speaker.y+speaker.height<=label.y||speaker.y>=label.y+label.height||
     speaker.x+speaker.width<=label.x||speaker.x>=label.x+label.width,'keep '+lang+' caller text clear of the speaker');
  }
  assert(Math.abs(box.x+box.width/2-width/2)<1&&box.y>0&&type.y+type.height<box.y,lang);
  for(const selector of ['.wf-calling-accept','.wf-calling-danger']){
   const btn=page.locator(selector),bounds=await btn.boundingBox(),label=await btn.locator('.wf-call-control-label').boundingBox();
   assert(bounds.width>=44&&bounds.height>=44&&bounds.y>box.y+box.height,lang);
   assert(label.height>=16&&label.y+label.height<=height-8,lang);
  }
  for(const theme of ['light','dark']){
   await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
   const colors=await page.evaluate(()=>{
    const css=selector=>getComputedStyle(document.querySelector(selector));
    return [css('.wf-calling-panel').colorScheme,css('#wf-call-person').color,css('.wf-calling-accept .wf-call-control-label').color,
      getComputedStyle(document.querySelector('.wf-call-stage'),'::after').content];
   });
   const ink=theme==='dark'?'rgb(255, 250, 248)':'rgb(66, 38, 30)';
   assert.deepEqual(colors,[theme,ink,ink,'none']);
   if(process.env.CALL_SCREENSHOTS_DIR)await page.screenshot({path:path.join(process.env.CALL_SCREENSHOTS_DIR,'wow-invite-'+width+'-'+theme+'-'+engine.name()+'.png')});
  }
 }
 await page.locator('.wf-calling-accept').tap();
 await page.evaluate(()=>{call.status='active';call.participants[0].status='joined';emit({call,connected:true});});
 assert.equal(await page.locator('.wf-call-stage').evaluate(el=>getComputedStyle(el).getPropertyValue('--invite-ink')),'');
 assert.deepEqual(await page.evaluate(()=>[taps,requests.length,requests[1].ids.join()===call.participants[2].id]),[['accept'],2,true]);
 await page.evaluate(()=>{emit({call:null});invite('audio');requests[1].finish();});
 assert.equal(await photo.count(),0);
 assert.equal(await page.evaluate(()=>requests[1].current()),false);
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>{document.documentElement.dataset.theme='light';});
 assert.equal(await page.locator('.wf-calling-panel').evaluate(el=>getComputedStyle(el).colorScheme),'light');
 if(process.env.CALL_SCREENSHOTS_DIR)await page.screenshot({path:path.join(process.env.CALL_SCREENSHOTS_DIR,'wow-invite-audio-'+engine.name()+'.png')});
 await page.locator('[data-call-control=replyCaller]').tap();
 assert.deepEqual(await page.evaluate(()=>taps),['accept','chat']);
 await page.locator('.wf-call-restore > button').first().tap();
 await page.locator('.wf-calling-danger').tap();
 assert.deepEqual(await page.evaluate(()=>taps),['accept','chat','decline']);
 assert.equal(await page.evaluate(()=>{session.authenticated=false;return requests[2].current();}),false);
 await page.evaluate(()=>{session.authenticated=true;session.userId=crypto.randomUUID();requests[2].finish();});
 assert.equal(await page.evaluate(()=>requests[2].current()),false);
 assert.equal(await photo.count(),0);
 await page.evaluate(()=>{session.userId=call.participants[0].id;emit({call:null});invite('video');requests.at(-1).finish();});
 await page.waitForFunction(()=>document.querySelector('.wf-call-avatar img')?.naturalWidth===200);
 if(process.env.CALL_SCREENSHOTS_DIR)for(const theme of ['dark','light']){
  await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
  await page.screenshot({path:path.join(process.env.CALL_SCREENSHOTS_DIR,'wow-direct-'+theme+'-'+engine.name()+'.png')});
 }
 const answer=await page.locator('.wf-calling-accept .wf-call-control-icon').boundingBox();
 const x=answer.x+answer.width/2,y=answer.y+answer.height/2;
 const icon=page.locator('.wf-calling-accept .wf-call-control-icon');
 const animation=()=>icon.evaluate(el=>[getComputedStyle(el,'::after').animationName,getComputedStyle(el.firstChild).animationName]);
 assert.deepEqual(await animation(),['none','none']);
 await page.emulateMedia({reducedMotion:'no-preference'});
 assert.deepEqual(await animation(),['wowAnswerPulse','wowAnswerHint']);
 await page.evaluate(()=>document.documentElement.dataset.wfMotion='reduced');
 assert.deepEqual(await animation(),['none','none']);
 await page.evaluate(()=>delete document.documentElement.dataset.wfMotion);
 const target=page.locator('.wf-calling-accept'),before=await target.boundingBox();
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-24,{steps:3});
 const lifted=await icon.boundingBox();
 assert.ok(lifted.y<answer.y-14);
 assert.deepEqual(await target.boundingBox(),before);
 await page.mouse.up();
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.wf-calling-accept .wf-call-control-icon')).transform==='none');
 assert.deepEqual(await page.evaluate(()=>taps),['accept','chat','decline']);
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-65,{steps:3});
 assert.equal(await target.getAttribute('data-ready'),'');
 await page.mouse.move(x,y,{steps:3});await page.mouse.up();
 assert.equal(await target.getAttribute('data-ready'),null);
 assert.deepEqual(await page.evaluate(()=>taps),['accept','chat','decline'],'returning to the answer key cancels the drag');
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-145,{steps:5});
 const limited=await icon.boundingBox();
 assert.ok(limited.y>=answer.y-56&&limited.y<=answer.y-45);
 await page.mouse.up();
 assert.deepEqual(await page.evaluate(()=>taps),['accept','chat','decline','accept']);
 await page.evaluate(()=>{
  let used=false;
  window.WFPush={takeNativeMessage:(id,room)=>{if(used||id!==call.id||room!==call.roomId)return false;used=true;return true;}};
  invite('audio');
 });
 await page.waitForFunction(()=>taps.at(-1)==='chat');
 await page.evaluate(()=>view.updateLanguage());
 assert.equal(await page.locator('.wf-calling-accept').isVisible(),false);
 assert.deepEqual(await page.evaluate(()=>taps),['accept','chat','decline','accept','chat']);
 await page.evaluate(()=>view.dispose());
});
