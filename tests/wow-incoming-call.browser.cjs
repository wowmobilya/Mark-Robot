const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

test('WOW Chat invitations show the confirmed caller, with touch actions for voice and video',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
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
  const me=crypto.randomUUID(),caller=crypto.randomUUID(),guest=crypto.randomUUID(),roomId=crypto.randomUUID();
  window.requests=[];window.taps=[];window.session={userId:me,authenticated:true};
  window.WFCallManager={create(callbacks){
   window.emit=callbacks.onState;
   return {poll:async()=>{},stop(){},accept:async()=>taps.push('accept'),decline:async()=>taps.push('decline')};
  }};
  const api={can:()=>true,getSession:()=>session,getCallPhotos:(room,ids,current)=>new Promise(resolve=>{
   requests.push({room,ids,current,finish:()=>resolve(new Map([[caller,'https://voice.test/caller.svg']]))});
  })};
  window.view=WFChatCallUI.mount({container:document.body,api});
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
  assert(Math.abs(box.x+box.width/2-width/2)<1&&box.y>0&&box.y+box.height<title.y,lang);
  for(const selector of ['.wf-calling-accept','.wf-calling-danger']){
   const btn=page.locator(selector),bounds=await btn.boundingBox(),label=await btn.locator('.wf-call-control-label').boundingBox();
   assert(bounds.width>=44&&bounds.height>=44&&bounds.y>type.y+type.height,lang);
   assert(label.height>=16&&label.y+label.height<=height-8,lang);
  }
  if(process.env.CALL_SCREENSHOTS_DIR)await page.screenshot({path:path.join(process.env.CALL_SCREENSHOTS_DIR,'wow-invite-'+width+'.png')});
 }
 await page.locator('.wf-calling-accept').tap();
 await page.evaluate(()=>{call.status='active';call.participants[0].status='joined';emit({call,connected:true});});
 assert.deepEqual(await page.evaluate(()=>[taps,requests.length,requests[1].ids.join()===call.participants[2].id]),[['accept'],2,true]);
 await page.evaluate(()=>{emit({call:null});invite('audio');requests[1].finish();});
 assert.equal(await photo.count(),0);
 assert.equal(await page.evaluate(()=>requests[1].current()),false);
 await page.locator('.wf-calling-danger').tap();
 assert.deepEqual(await page.evaluate(()=>taps),['accept','decline']);
 assert.equal(await page.evaluate(()=>{session.authenticated=false;return requests[2].current();}),false);
 await page.evaluate(()=>{session.authenticated=true;session.userId=crypto.randomUUID();requests[2].finish();});
 assert.equal(await page.evaluate(()=>requests[2].current()),false);
 assert.equal(await photo.count(),0);
 await page.evaluate(()=>view.dispose());
});
