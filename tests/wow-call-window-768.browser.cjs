'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

for(const engine of [chromium,webkit])test(engine.name()+' WOW voice controls, identity and reconnect remain reachable in both directions',async t=>{
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  t.after(()=>assert.deepEqual(errors,[]));
  page.setDefaultTimeout(5500);
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html data-wf-chat-app data-theme="dark" dir="rtl" lang="ar"><body></body></html>'}));
  for(const file of ['chat/icon-192.png','chat/wow-faces.svg'])await page.route('**/'+file+'*',r=>r.fulfill({path:path.join(__dirname,'..',file)}));
  await page.route('**/photo.svg',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#bdded6"/><circle cx="100" cy="80" r="41" fill="#58837b"/><circle cx="100" cy="203" r="74" fill="#315955"/></svg>'}));
  await page.goto('https://call.test/chat/');
  for(const file of ['chat/access.css','modules/chat/styles.css','modules/chat/call-ui.css'])await page.addStyleTag({path:path.join(__dirname,'..',file)});
  for(const script of ['core','call-ui'])await page.addScriptTag({path:path.join(__dirname,'../modules/chat',script+'.js')});
  await page.evaluate(()=>{
    window.RTCPeerConnection??=class {};
    if(!navigator.mediaDevices?.getUserMedia)Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){throw Error('Unexpected capture');}}});
    const me=crypto.randomUUID(),peer=crypto.randomUUID();
    window.WFCallManager={create(callbacks){
      window.emit=callbacks.onState;
      return {poll:async()=>{},stop(){},micToggle(){state.muted=!state.muted;emit(state);}};
    }};
    const session={authenticated:true,userId:me};
    window.view=WFChatCallUI.mount({container:document.body,api:{getSession:()=>session,can:()=>true,
      getCallPhotos:async()=>new Map([[peer,'https://call.test/photo.svg']])}});
    window.call={id:crypto.randomUUID(),roomId:crypto.randomUUID(),kind:'audio',status:'ringing',callerId:me,
      participants:[{id:me,status:'joined'},{id:peer,status:'invited',name:'ليلى أحمد'}]};
    window.state={call};emit(state);
  });
  const shot=async name=>{
    if(process.env.CALL_SCREENSHOTS_DIR)await page.screenshot({path:path.join(process.env.CALL_SCREENSHOTS_DIR,name+'-'+engine.name()+'.png')});
  };
  await page.locator('.wf-call-avatar img').waitFor();
  await shot('outgoing');
  await page.evaluate(()=>{
    call.status='active';call.startedAt=new Date(Date.now()-65000).toISOString();
    call.participants[1].status='joined';state.connected=true;state.quality='good';emit(state);
  });
  for(const [width,height,lang] of [[390,844,'ar'],[320,568,'fr'],[568,320,'ru'],[844,390,'tr'],[820,1180,'en'],[1366,768,'ar']]){
    await page.setViewportSize({width,height});
    await page.evaluate(lang=>{
      document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
      call.participants[1].name=lang==='ar'?'ليلى أحمد':'Lina Ahmad';view.updateLanguage();emit(state);
    },lang);
    await shot('voice-'+width);
    const layout=await page.evaluate(()=>{
      const box=selector=>document.querySelector(selector).getBoundingClientRect();
      const face=box('.wf-call-avatar'),name=box('#wf-call-person'),status=box('.wf-call-link-state'),dock=box('.wf-calling-actions');
      const keys=[...document.querySelectorAll('.wf-calling-actions button')];
      const warning=document.querySelector('.wf-call-dock>.wf-calling-notice:not([hidden])');
      return {separate:face.bottom<name.top&&name.bottom<=status.top,
        aboveDock:Math.max(face.bottom,status.bottom)<(warning?.getBoundingClientRect().top??dock.top),keys:keys.length,
        fits:keys.every(button=>{
          const r=button.getBoundingClientRect();
          return r.width>=44&&r.height>=44&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&
            (button.disabled||button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
        })};
    });
    assert.deepEqual(layout,{separate:true,aboveDock:true,keys:6,fits:true},lang+' '+width);
  }
  const mic=page.locator('.wf-calling-actions [data-call-control=mic]');
  await mic.press('Enter');assert.equal(await mic.getAttribute('aria-pressed'),'true');
  await page.evaluate(()=>{state.quality='poor';emit(state);});
  assert.ok(await mic.evaluate(node=>node===document.activeElement));
  await mic.tap();assert.equal(await mic.getAttribute('aria-pressed'),'false');
  await page.evaluate(()=>{state.connected=false;emit(state);});
  await page.locator('dialog[data-call-link=reconnecting]').waitFor();
  await shot('reconnecting');
});
