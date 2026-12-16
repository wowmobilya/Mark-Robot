'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId=randomUUID(),roomId=randomUUID(),callerId=randomUUID(),id=randomUUID();
const owner={id:randomUUID(),username:'test.owner',name:'Test Owner',role:'owner',status:'active',
  sessionVersion:1,permissions:['accounts.edit','chat.edit','chat.view'],expiresAt:null};
const identity={allowedApps:['mark','accounting','chat','showroom','management'],configured:true,
  currentAccount:owner,accounts:[owner],revision:1,audit:[]};
const session={access_token:'fixture-access',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600};
const peer={id:callerId,name:'لينا أحمد'};
const invitation={id,roomId,kind:'audio',status:'ringing',callerId,participantStatus:'invited'};
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
test('Only WOW Chat handles incoming calls for an owner with access to all four apps',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  for(const app of ['management','accounting','showroom','chat'])await t.test(app,async()=>{
    const management=app==='management',chat=app==='chat';
    const edition=management?'WowManagementAndroid/1':chat?'WowChatAndroid/1 WowLocalChat/1':'';
    const page=await browser.newPage({...(edition?{userAgent:'Mozilla/5.0 (Linux; Android 15; wv) MarkRobotAndroid/1.0.6 '+edition}:{}),
      viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce',locale:'ar'});
    const calls=[],errors=[];
    try{
      page.setDefaultTimeout(15000);
      page.on('pageerror',e=>errors.push(e.message));
      await seen(page);
      await page.addInitScript(key=>localStorage.setItem(key,'1'),'wf-mark-chat-guide-v1:'+workspaceId+':'+owner.id);
      await page.addInitScript(()=>{
        // Windows WebKit may lack capture support. Never grant microphone access for this test.
        window.RTCPeerConnection??=class {};
        window.captureRequests=0;
        Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){window.captureRequests++;throw Error('Unexpected capture');}}});
      });
      await page.route('**/*',async route=>{
        const req=route.request(),url=new URL(req.url());
        if(url.origin!==origin)return route.abort();
        if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
          body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/fixture',workspaceId,publishableKey:'fixture'})});
        if(req.method()==='POST'){
          const {action,id:mediaId,batchId,operations}=req.postDataJSON();
          const response={ok:true,workspaceId};
          if(action?.startsWith('chat.call.'))calls.push(action);
          if(['auth.signIn','auth.refresh','session.snapshot','session.touch'].includes(action))Object.assign(response,{session,identity});
          if(action==='media.upload')response.record={id:mediaId,storagePath:'fixture/'+mediaId};
          if(action==='sync.push')Object.assign(response,{batchId,changes:operations.map(op=>({
            store:op.store,id:op.id,revision:op.baseRevision+1,deleted:op.kind==='delete',value:op.value
          }))});
          if(action==='sync.pull')Object.assign(response,{changes:[],cursor:0,hasMore:false});
          if(action==='chat.init')response.me=owner;
          if(action==='chat.rooms')response.rooms=[{id:roomId,kind:'direct',peer,unread:0}];
          if(action==='chat.feed')response.messages=[];
          if(action==='chat.call.inbox')response.calls=[invitation];
          if(action==='chat.call.status')Object.assign(response,invitation,{participants:[
            {id:owner.id,name:owner.name,status:'invited'},{...peer,status:'joined'}]});
          if(action==='chat.call.history')response.history=[];
          return route.fulfill({json:response});
        }
        const file=path.join(root,url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname);
        if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return route.fulfill({status:404,body:''});
        return route.fulfill({path:file});
      });
      const entry=management?'/':'/'+app+'/';
      await page.goto(origin+entry+'?wf-cloud=employee&workspace='+workspaceId);
      await page.locator('#wfAccountLoginUsername').fill(owner.username);
      await page.locator('#wfAccountLoginPassword').fill('Fixture-password-75');
      await page.locator('#wfAccountLoginForm [type=submit]').tap();
      await page.waitForFunction(()=>{
        const h=document.documentElement;
        return h.dataset.wfAccountState==='ready'&&!h.dataset.wfStartup&&!h.classList.contains('wf-booting');
      });
      assert.equal(await page.evaluate(()=>WFCloud.getSnapshot().authenticated),true);
      assert.equal(await page.evaluate(()=>WFCloud.getSnapshot().userId),owner.id);
      if(management)assert.equal(await page.evaluate(()=>WFAndroidEdition.management),true);
      // Exercise foreground wake, network resumption and service-worker call handoff.
      await page.evaluate(data=>{
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('online'));
        navigator.serviceWorker?.dispatchEvent(new MessageEvent('message',{data}));
      },{type:'wf-incoming-call',userId:owner.id,workspaceId,callId:id,roomId});
      if(chat){
        const answer=page.locator('.wf-calling-accept'),decline=page.locator('.wf-calling-danger');
        await answer.waitFor();
        assert.equal(await decline.isVisible(),true);
        assert.equal(await page.locator('#wf-call-person').innerText(),peer.name);
        assert(calls.includes('chat.call.inbox')&&calls.includes('chat.call.status'));
      }else{
        // Longer than the normal 3500 ms invitation poll.
        await page.waitForTimeout(3700);
        const controls=page.locator('.wf-calling-panel:visible,.wf-call-restore:visible,.wf-calling-accept:visible,'+
          '.wf-calling-danger:visible,.wf-calling-start:visible,#page-chat [data-tab=calls]:visible');
        const check=async()=>{
          const visible=await controls.evaluateAll(nodes=>nodes.map(node=>node.className||node.dataset.tab));
          assert.deepEqual({calls,visible},{calls:[],visible:[]});
        };
        await check();
        if(management){
          await page.locator('#headerSettingsBtn').tap();
          await page.locator('#wf-settings-tab-device-privacy').tap();
          await page.locator('#wfDevicePrivacy .wf-permissions-trigger').tap();
          const permissions=page.locator('#wfAppPermissions');
          assert.match(await permissions.locator('[data-permission=camera] .wf-permission-description').innerText(),/QR/);
          assert.match(await permissions.locator('[data-permission=microphone] .wf-permission-description').innerText(),/الرسائل الصوتية/);
          assert.doesNotMatch(await permissions.innerText(),/مكالم/);
          await page.keyboard.press('Escape');
          await permissions.waitFor({state:'hidden'});
          await page.keyboard.press('Escape');
          await page.locator('#wfDevicePrivacy').waitFor({state:'hidden'});
        }
        await page.evaluate(()=>showPage('chat'));
        if(management){
          assert.equal(await page.evaluate(()=>WFAccountAccess.canRoute('chat')),false);
          assert.equal(await page.locator('#page-chat.active').count(),0);
        }else{
          const room=page.locator('#page-chat.active .wf-chat-room').first();
          await room.waitFor();
          await check();
          await room.tap();
          await page.locator('.wf-chat-composer textarea').waitFor();
        }
        await check();
      }
      assert.equal(await page.evaluate(()=>window.captureRequests),0);
      assert.equal(new URL(page.url()).pathname,entry);
      assert.deepEqual(errors,[]);
    }finally{await page.close();}
  });
});
