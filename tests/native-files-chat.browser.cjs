'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
test('phone chat records and reviews media, attaches native files, and reads new support messages on demand',async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  await page.route('https://app.test/',r=>r.fulfill({contentType:'text/html',body:'<main id="chat"></main><main id="files"></main>'}));
  await page.goto('https://app.test/');
  for(const name of ['files/core.js','chat/core.js','files/workspace.js','chat/camera.js','chat/workspace.js'])
   await page.addScriptTag({path:path.join(__dirname,'../modules',name)});
  await page.addStyleTag({path:path.join(__dirname,'../modules/chat/camera.css')});
  await page.evaluate(()=>{
   const roomId=crypto.randomUUID(),room={id:roomId,kind:'group',name:'Staff'},me={id:crypto.randomUUID(),role:'owner'};
   const support={id:crypto.randomUUID(),kind:'direct',name:'Support',peer:{id:crypto.randomUUID(),name:'Actual owner',owner:true}};window.supportId=support.id;
   window.messageCount=0;
   const file={id:crypto.randomUUID(),name:'Quote.pdf',kind:'pdf',mime:'application/pdf',bytes:10,originalBytes:10,createdAt:new Date().toISOString()};
   const NativeRecorder=window.MediaRecorder;window.captureRuns=[];
   window.MediaRecorder=class extends NativeRecorder{
    constructor(...args){super(...args);const run={bytes:0,kind:this.mimeType.split('/')[0]};captureRuns.push(run);
     this.addEventListener('dataavailable',e=>{run.bytes+=e.data.size;});
    }
   };
   const schedule=window.setTimeout.bind(window);window.setTimeout=(fn,ms,...args)=>{if(ms===180000)window.expireRecording=fn;return schedule(fn,ms,...args);};
   window.captureStreams=[];const capture=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
   navigator.mediaDevices.getUserMedia=async spec=>{const stream=await capture(spec);captureStreams.push(stream);return stream;};
   window.events=[];window.sentFile=file.id;window.allowed=true;
   const api={can:p=>p!=='files.export'||allowed,getSession:()=>({currentAccount:me}),async request(action,body){
    events.push([action,body]);if(window.failAction===action)throw Object.assign(new Error('Service unavailable'),{status:503,code:'SERVICE_UNAVAILABLE'});
    switch(action){
     case 'chat.init':return {me};case 'chat.rooms':return {rooms:[room,support]};case 'chat.members':return {members:[]};
     case 'chat.feed':return {messages:Array.from({length:messageCount},(_,i)=>({id:String(i+1),roomId:body.roomId,authorId:support.peer.id,author:'Actual owner',text:'Message '+(i+1),createdAt:new Date(0).toISOString()})),prefs:{wallpaper:'plain',readId:'0'},readByPeer:'0'};
     case 'files.list':return {files:[file],folders:[],count:1,used:10,quota:100000};
     case 'chat.sendFile':case 'chat.send':return {id:'1'};default:return {};
    }
   }};
   window.chatMount=(params={roomId})=>WFChat.mount({container:document.querySelector('#chat'),api,lang:'en',params});
   window.m=chatMount();window.fm=WFFiles.mount({container:document.querySelector('#files'),api,lang:'en'});
  });
  const searchToggle=page.locator('.wf-chat-head').getByRole('button',{name:'Search messages'});
  assert.equal(await searchToggle.getAttribute('aria-expanded'),'false');
  await searchToggle.click();
  assert.equal(await page.locator('.wf-chat-browse input').evaluate(el=>document.activeElement===el),true);
  await searchToggle.click();
  await page.locator('.wf-chat-attachments > summary').click();
  await page.getByRole('button',{name:'My files',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:/Quote.pdf/}).click();
  await page.locator('.wf-chat-send-tools').getByRole('button',{name:'Send',exact:true}).click();
  const sent=await page.evaluate(()=>events.find(e=>e[0]==='chat.send')[1]);
  assert.equal(sent.fileId,await page.evaluate(()=>sentFile));assert.equal(sent.data,undefined);
  assert.equal(await page.evaluate(()=>events.some(e=>['files.open','files.upload','chat.upload','chat.sendFile','files.share'].includes(e[0]))),false);
  await page.getByLabel('Layout',{exact:true}).selectOption('dense');assert.equal(await page.locator('.wf-files-entries.dense').count(),1);
  await page.evaluate(()=>{m.dispose();allowed=false;m=chatMount();});
  await page.locator('.wf-chat-primary-action[data-action=voice]').waitFor();
  await page.locator('.wf-chat-attachments > summary').click();
  assert.equal(await page.getByRole('button',{name:'My files',exact:true}).count(),0);
  await page.locator('.wf-chat-attachments > summary').click();
  const tools=page.locator('.wf-chat-send-tools'),info=page.locator('.wf-chat-draft-info');
  const camera=page.locator('dialog.wf-chat-camera[open]'),shutter=camera.locator('[data-camera=shutter]');
  for(const [button,tag] of [['Voice note','audio'],['Record video','video']]){
    if(tag==='video')await page.locator('.wf-chat-attachments > summary').click();
    await tools.getByRole('button',{name:button,exact:true}).click();
    if(tag==='video'){
      await camera.locator('.wc-live').waitFor();
      await page.waitForFunction(()=>document.querySelector('.wf-chat-camera')?.dataset.stage==='live');
      assert.equal(await camera.getAttribute('data-mode'),'video');
      assert.equal(await page.evaluate(()=>captureStreams.at(-1).getAudioTracks().length),0);
      await shutter.tap();
    }
    await page.waitForFunction(()=>captureStreams.at(-1)?.getAudioTracks()[0]?.readyState==='live');
    await page.waitForFunction(kind=>captureRuns.at(-1)?.kind===kind&&captureRuns.at(-1).bytes>0,tag,{timeout:18000});
    if(tag==='video'){
      await shutter.tap();
      await camera.locator('.wc-movie').waitFor();
      assert.equal(await page.evaluate(()=>events.some(([a,p])=>a==='chat.sendFile'&&p.mime.startsWith('video/'))),false);
      await camera.locator('[data-camera=use]').tap();
    }else await tools.getByRole('button',{name:'Send voice note',exact:true}).click();
    assert.equal(await page.evaluate(()=>captureStreams.every(stream=>!stream.active)),true);
    if(tag==='audio'){
      await page.waitForFunction(()=>events.filter(([a,p])=>a==='chat.sendFile'&&p.mime.startsWith('audio/')&&p.data.length>20).length===1);
      assert.equal(await tools.locator('.wf-chat-primary-action[data-action=voice]').count(),1,'voice sends once and returns to the idle microphone with no second Send tap');
      assert.equal(await info.getByRole('button',{name:'Preview',exact:true}).count(),0);
    }else{
      await page.waitForFunction(()=>events.filter(([a,p])=>a==='chat.sendFile'&&p.mime.startsWith('video/')&&p.data.length>20).length===1);
    }
  }
  // Start a separate recording after the just-sent message's double-tap guard.
  await page.waitForTimeout(360);
  await tools.getByRole('button',{name:'Voice note',exact:true}).click();
  await page.waitForFunction(()=>captureRuns.at(-1)?.kind==='audio'&&captureRuns.at(-1)?.bytes>0);
  await page.evaluate(()=>expireRecording());await info.getByRole('button',{name:'Preview',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>events.filter(([a,p])=>a==='chat.sendFile'&&p.mime.startsWith('audio/')).length),1,'the time limit stages a reviewable draft without a second transmission');
  await info.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.locator('.wf-chat-attachments > summary').click();
  await tools.getByRole('button',{name:'Record video',exact:true}).click();
  await shutter.tap();
  await page.waitForFunction(()=>document.querySelector('.wf-chat-camera')?.dataset.stage==='recording');
  await camera.locator('[data-camera=close]').tap();
  assert.equal(await page.evaluate(()=>events.filter(([a,p])=>a==='chat.sendFile'&&p.mime.startsWith('video/')).length),1);
  assert.equal(await page.evaluate(()=>captureStreams.at(-1).getTracks().every(tr=>tr.readyState==='ended')),true);
  // Holding the photo shutter starts a clip. Release opens review without sending it.
  await page.locator('.wf-chat-camera-trigger').tap();
  await page.waitForFunction(()=>document.querySelector('.wf-chat-camera')?.dataset.stage==='live');
  assert.equal(await camera.getAttribute('data-mode'),'photo');
  await shutter.hover();await page.mouse.down();
  await page.waitForFunction(()=>document.querySelector('.wf-chat-camera')?.dataset.stage==='recording');
  await page.waitForFunction(()=>captureRuns.at(-1)?.kind==='video'&&captureRuns.at(-1)?.bytes>0);
  await page.mouse.up();
  await camera.locator('.wc-movie').waitFor();
  assert.equal(await page.evaluate(()=>captureStreams.every(stream=>!stream.active)),true);
  await page.keyboard.press('Escape');
  await camera.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>events.filter(([a,p])=>a==='chat.sendFile'&&p.mime.startsWith('video/')).length),1);
  await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError');};});
  await page.locator('.wf-chat-attachments > summary').click();
  await tools.getByRole('button',{name:'Record video',exact:true}).click();await camera.locator('[data-camera=retry]').waitFor();
  assert.match(await camera.locator('[role=status]').innerText(),/Allow camera access/);
  assert.equal(await camera.locator('[data-camera=gallery]').isEnabled(),true);
  await camera.locator('[data-camera=close]').tap();
  assert.equal(await page.locator('.wf-chat-attachments > summary').isVisible(),true);
  await page.addStyleTag({content:'.wf-chat-feed{height:160px;overflow:auto}.wf-chat-line{min-height:42px}'});
  await page.evaluate(()=>{m.dispose();events.length=0;messageCount=22;m=chatMount({ownerSupport:true});});
  await page.waitForFunction(()=>events.some(([action,p])=>action==='chat.read'&&p.roomId===supportId&&p.messageId==='22'));
  assert.equal(await page.locator('.wf-chat-day').count(),1,'messages on the same day share a date separator');
  await page.locator('.wf-chat-feed').evaluate(el=>{el.scrollTop=0;});
  await page.evaluate(()=>{messageCount++;dispatchEvent(new Event('online'));});
  await page.getByRole('button',{name:'New messages (1)'}).waitFor();
  assert.equal(await page.evaluate(()=>events.some(([a,p])=>a==='chat.read'&&p.messageId==='23')),false);
  await page.getByRole('button',{name:'New messages (1)'}).click();
  await page.waitForFunction(()=>events.some(([a,p])=>a==='chat.read'&&p.messageId==='23'));
  await page.evaluate(()=>{m.dispose();window.failAction='chat.init';m=chatMount();});
  const problem=page.locator('.wf-chat-status');
  await problem.getByRole('button',{name:'Retry'}).waitFor();assert.match(await problem.textContent(),/Could not open chat/);
  await page.evaluate(()=>{window.failAction='chat.feed';});await problem.getByRole('button',{name:'Retry'}).click();
  await page.waitForFunction(()=>document.querySelector('.wf-chat-status').textContent.includes('Could not load messages'));
  await page.evaluate(()=>{window.failAction=null;});await problem.getByRole('button',{name:'Retry'}).click();
  await page.waitForFunction(()=>document.querySelector('.wf-chat-status').textContent==='');


 }finally{await browser.close();}
});
