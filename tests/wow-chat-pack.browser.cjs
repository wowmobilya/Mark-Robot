'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
for(const locale of ['ar','en'])test('WOW Chat Android pack '+locale+' opens offline, keeps typing, swipes to each tab and stops at the ends',async t=>{
  const {buildBusinessStartup}=await import('../scripts/build-business-startup.mjs');
  const pack=buildBusinessStartup(root,true),base=4+pack.readUInt32BE();
  const files=JSON.parse(pack.subarray(4,base));
  assert(!files['/sw.js']&&!files['/wow-chat-updates/current.json']&&!Object.keys(files).some(k=>k.includes('functions/v1/')));
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,isMobile:true,locale,
    userAgent:'Mozilla/5.0 (Linux; Android 15; wv) MarkRobotAndroid/1.0.21 WowChatAndroid/1 WowLocalChat/1',reducedMotion:'reduce'});
  p.setDefaultTimeout(9000);
  const errors=[],events=[],missed=[];
  p.on('pageerror',e=>errors.push(e.message));
  const workspaceId='60000000-0000-4000-8000-000000000068';
  const actor={id:'b50c7170-2922-423a-bdeb-7c3eddfd7c40',role:'custom',name:'فريق الاختبار',username:'chat_employee',status:'active',sessionVersion:1,permissions:['chat.view','chat.edit']};
  const room={id:'00000000-0000-4000-8000-000000000002',kind:'group',role:'owner',name:'فريق التصميم',unread:0};
  const config=fs.readFileSync(path.join(root,'modules/platform/cloud/wow-cloud-config.js'),'utf8');
  const fixture='window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,projectUrl:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'test'})+';';
  let release,online=false;
  const sent=[];
  const hold=new Promise(r=>{release=r;});
  await p.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin)return route.abort();
    if(req.method()==='POST'&&online){
      const {action}=req.postDataJSON();events.push([url.pathname,action]);
      const ok=data=>route.fulfill({json:{ok:true,...data}});
      if(action==='auth.signIn'||action==='session.snapshot'||action==='session.touch')
        return ok({workspaceId,identity:{currentAccount:actor,accounts:[actor],audit:[]},session:{access_token:'fixture',refresh_token:'fixture-refresh',expires_at:Date.now()/1000+3600}});
      if(action==='chat.feed')return ok({messages:[],prefs:{readId:'0',draft:'',wallpaper:'plain'}});
      if(action==='chat.send'){sent.push(req.postDataJSON());return ok({id:'301'});}
      if(action==='chat.init')return ok({me:actor});
      if(action==='chat.call.history')return ok({history:[{id:'call-preview',roomId:room.id,kind:'audio',status:'missed',callerId:actor.id,createdAt:new Date().toISOString()}]});
      if(action==='workerRewards.notice')return ok({enabled:true,canManage:false,latest:null});
      if(action==='workerRewards.board')return ok({workspaceId,enabled:true,canManage:false,canAward:false,rows:[{accountId:actor.id,name:'Name',points:12,rank:1}],selfId:actor.id});
      if(action==='chat.rooms')return ok({rooms:[room]});
      if(action==='chat.members')return ok({members:[actor]});
      if(action==='chat.status.list'&&req.headers().authorization==='Bearer fixture')return ok({items:[],enabled:true,canPost:true,hours:24});
      return ok({});
    }
    const key=url.pathname==='/chat/'?'/index.html':url.pathname+url.search;
    if(!Object.hasOwn(files,key)||req.method()!=='GET'){
      if(['stylesheet','script'].includes(req.resourceType()))missed.push(key);
      return route.abort();
    }
    const [contentType,pos,size]=files[key];let body=pack.subarray(base+pos,base+pos+size);
    if(key==='/index.html')body=body.toString().replace(config,fixture);
    if(key.startsWith('/__wow_business__/workspace-'))await hold;
    await route.fulfill({contentType,body});
  });
  await p.addInitScript(lang=>{localStorage.setItem('wf_lang',lang);window.WowChatUpdatesPort={postMessage(){}};},locale);
  // Observe the initial geometry in the parser turn before the local login
  // can hide the cover. Never add a waiting period to the production shell.
  await p.addInitScript(()=>{
    const observer=new MutationObserver(()=>{
      const icon=document.querySelector('#wfStartupCover .wf-startup-face img');
      if(!icon || !document.documentElement.hasAttribute('data-wf-startup'))return;
      const {width,height,x,y}=icon.getBoundingClientRect();
      window.__launchFace={width,height,x,y};
      observer.disconnect();
    });
    observer.observe(document,{childList:true,subtree:true});
  });
  await p.goto(origin+'/chat/',{waitUntil:'commit'});
  await p.waitForFunction(()=>typeof window.WFStartupCover?.fail==='function');
  assert.equal(await p.locator('#wfStartupCover .wf-startup-dots').count(),0);
  await p.waitForFunction(()=>document.querySelector('#wfStartupCover .wf-startup-face img')?.naturalWidth===192);
  const face=await p.evaluate(()=>window.__launchFace);
  assert.ok(face?.width>=185&&Math.abs(face.x+face.width/2-180)<2&&Math.abs(face.y+face.height/2-370)<35,
    'the static public face is large and centered above its wordmark '+JSON.stringify(face));
  const username=p.locator('#wfAccountLoginUsername');
  try{await username.fill(actor.username);}finally{release();}
  await p.waitForLoadState('domcontentloaded');
  assert.equal(await username.inputValue(),actor.username);
  assert.equal(await p.locator('#page-chat.active').count(),0);
  assert.equal(await p.evaluate(()=>WFMarkChatApp),true);
  online=true;
  await p.fill('#wfAccountLoginPassword','Fixture-only-password');
  await p.locator('#wfAccountLoginForm [type=submit]').tap();
  await p.locator('#page-chat.active .wf-chat-room').first().waitFor();
  const setup=p.locator('#wowSetupCard .wow-setup-dismiss');
  await setup.tap();
  // Delay revalidation without allowing another permission or remote write.
  // Simulate Android lock -> wake with the original activity still mounted.
  async function wake(){
    await p.evaluate(()=>{
      const access=WFAccountAccess;
      let resume;
      const check=new Promise(resolve=>resume=resolve);
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
      const orig=window.WFAccountAccess;
      window.WFAccountAccess={...access,isRevalidating:()=>true,whenRevalidated:()=>check,can:()=>false};
      window.finishCheck=revoked=>{
        window.WFAccountAccess=revoked?{...orig,can:()=>false}:orig;
        window.dispatchEvent(new Event('wf-account-access-change'));resume();
      };
      document.dispatchEvent(new Event('visibilitychange'));
    });
  }
  const finish=()=>p.evaluate(()=>window.finishCheck(false));
  const calls=p.locator('.wf-calling-picker [data-call-start]:visible');
  await calls.first().waitFor();
  await p.evaluate(()=>{window.firstCall=document.querySelector('.wf-calling-picker [data-call-start]');});
  await wake();
  assert.equal(await calls.count(),2);
  assert.equal(await calls.first().isEnabled(),true);
  await finish();
  assert(await p.evaluate(()=>window.firstCall.isConnected));
  await p.locator('.wf-chat-room').first().tap();
  const draft=p.locator('.wf-chat-composer textarea:visible').first();
  await draft.fill('Keep this draft');
  await wake();
  await draft.press('Enter');
  await draft.fill('New draft');
  await finish();
  assert.equal(await draft.inputValue(),'New draft');
  assert.equal(sent.length,0);
  await wake();
  await draft.press('Enter');await draft.press('Enter');
  assert.equal(sent.length,0);
  await finish();
  await p.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea')?.value==='');
  await p.locator('.wf-chat-back').tap();
  // Clearing the composer precedes dispatch from the durable outbox. Keep
  // navigating immediately, then wait for the intercepted send itself. The
  // exact count is checked here and again after the remaining interactions.
  for(let i=0;i<100&&!sent.length;i++)await new Promise(resolve=>setTimeout(resolve,10));
  assert.equal(sent.length,1);
  assert.equal(sent[0].text??sent[0].payload?.text,'New draft');
  await p.locator('.wf-chat-dock [data-tab=status]').tap();
  await p.locator('#wow-chat-status [data-action=add]').waitFor();
  await wake();await finish();
  assert.equal(await p.locator('#wow-chat-status[open]').count(),1);
  assert(events.some(([endpoint,action])=>endpoint==='/wow-chat-status'&&action==='chat.status.list'));
  const dock=p.locator('.wf-chat-dock');
  const cdp=await p.context().newCDPSession(p);
  async function swipe(dx,dy=0,abort=false){
    const start=dx<0?270:90,y=(await dock.getAttribute('data-active'))==='rewards'?145:405;
    const input=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y}]});
    await input('touchStart',start,y);
    for(let i=1;i<=6;i++)await input('touchMove',start+dx*i/6,y+dy*i/6);
    await input(abort?'touchCancel':'touchEnd');
  }
  const expect=async id=>assert.equal(await dock.getAttribute('data-active'),id);
  const next=await dock.evaluate(e=>getComputedStyle(e).direction==='rtl'?165:-165);
  assert.equal(next,locale==='ar'?165:-165);
  await expect('status');
  await swipe(1,-95);await expect('status');
  await swipe(next,0,true);await expect('status');
  await swipe(17);await expect('status');
  await swipe(-next);await expect('rooms');
  await swipe(-next);await expect('rooms');
  await swipe(next);await expect('status');
  await swipe(next);await expect('calls');
  await p.locator('.wf-directory-row').first().waitFor();
  const rewards=await dock.locator('[data-tab=rewards]').count();
  assert.equal(rewards,1);
  if(rewards){
    await swipe(next);await expect('rewards');
    await p.locator('#wfWorkerRewards[data-tab-home=true] .wr-content').waitFor();
  }
  await swipe(next);await expect('more');
  await swipe(next);await expect('more');
  if(rewards){
    await swipe(-next);await expect('rewards');
    await p.locator('#wfWorkerRewards[data-tab-home=true] .wr-content').waitFor();
  }
  await swipe(-next);await expect('calls');
  await swipe(-next);await expect('status');
  await p.locator('#wow-chat-status [data-action=add]').tap();
  const caption=p.locator('#wow-chat-status textarea');
  await caption.fill('private draft');
  await swipe(next);await expect('status');
  assert.equal(await caption.inputValue(),'private draft');
  assert.equal(await p.locator('#wow-chat-status').getAttribute('data-mode'),'compose');
  await wake();await finish();
  assert.equal(await caption.inputValue(),'private draft');
  await p.evaluate(()=>WOWChatStatus.close());
  await p.locator('.wf-chat-room').first().press('Enter');
  await draft.fill('Never deliver if access changes');
  await wake();
  await draft.press('Enter');
  await p.evaluate(()=>window.finishCheck(true));
  assert.equal(sent.length,1);
  assert.deepEqual(errors,[]);
  assert.deepEqual(missed,[]);
});
