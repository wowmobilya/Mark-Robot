'use strict';
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const assert=require('node:assert/strict');
// The manager under test is always the sibling file in this isolated fixture.
const root=path.resolve(__dirname,'..');
const {chromium}=require('node:module').createRequire(path.join(root,'package.json'))('playwright');
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(pathname==='/'){res.setHeader('content-type','text/html');return res.end('<script src="/modules/chat/video-effects.js"></script><script src="/modules/chat/call-manager.js"></script>');}
 if(!/^\/(?:modules\/chat\/(?:video-effects(?:-worker)?|call-manager)\.js|assets\/call-backgrounds\/[a-z]+\.webp|vendor\/mediapipe-call-1\/[\w/.\-]+)$/.test(pathname)){res.writeHead(404).end();return;}
 if(pathname==='/modules/chat/call-manager.js'){
  res.setHeader('content-type','application/javascript');
  return fs.createReadStream(path.resolve(__dirname,'../modules/chat/call-manager.js')).pipe(res);
 }
 const file=path.resolve(root,'.'+pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
 res.setHeader('content-type',/\.m?js$/.test(file)?'application/javascript':file.endsWith('.wasm')?'application/wasm':file.endsWith('.webp')?'image/webp':'application/octet-stream');
 fs.createReadStream(file).pipe(res);
});
(async()=>{
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-webgl']});
  const site='http://127.0.0.1:'+server.address().port;
  for (const scenario of ['normal','stalled-finish','stalled-park','stalled-stop','stalled-audio','stalled-reject','stalled-mic']){
   const ctx=await browser.newContext({userAgent:'Mozilla/5.0 (Linux; Android 13; Tablet) AppleWebKit/537.36 Chrome/133.0.0.0 Mobile Safari/537.36'});
   await ctx.route('**/*',route=>route.request().url().startsWith(site+'/')?route.continue():route.abort());
   const page=await ctx.newPage();
   try{
    await page.goto(site);
    await page.evaluate(async scenario=>{
      const me=crypto.randomUUID(),peer=crypto.randomUUID(),roomId=crypto.randomUUID(),cid=crypto.randomUUID();
      const call={id:cid,roomId,callerId:me,kind:'video',status:'active',participants:[{id:me,status:'joined'},{id:peer,status:'joined'}]};
      const Native=RTCPeerConnection,pcs=[];window.RTCPeerConnection=class extends Native{constructor(o){super(o);pcs.push(this);}};
      const captures=[],clones=[],workers=[],nativeClone=MediaStreamTrack.prototype.clone,NativeWorker=window.Worker;
      let completed=0,frames=0;
      window.Worker=class extends NativeWorker{constructor(...args){super(...args);workers.push(this);this.addEventListener('message',({data})=>{if(data.image)frames++;});}terminate(){completed++;return super.terminate();}};
      MediaStreamTrack.prototype.clone=function(){const tr=nativeClone.call(this);clones.push(tr);return tr;};
      const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async request=>{const stream=await gum(request);captures.push(...stream.getTracks());return stream;};
      window.WFCallRealtime={create:o=>({async connect(){o.onStatus('connected');},isConnected:()=>navigator.onLine,presence:()=>[{key:peer}],broadcast:async()=>{},stop(){}})};
      const api={getSession:()=>({authenticated:true,userId:me}),realtimeCredentials:async()=>({}),request:async name=>{
       if(!navigator.onLine)throw Object.assign(Error('offline'),{status:0});
       return name==='chat.call.ice'?{iceServers:[]}:structuredClone(call);
      }};
      const manager=window.manager=WFCallManager.create({api});
      await manager.selectRoom({id:roomId});await manager.start({id:roomId},'video');await manager.poll();
      const mic=manager.getState().localStream.getAudioTracks()[0];
      const video=manager.getState().localStream.getVideoTracks()[0];
      const sender=pcs[0].getSenders().find(s=>s.track===(scenario==='stalled-mic'?mic:video));
      let staged;
      const status=t=>t?t.readyState+(t.enabled?' enabled':' disabled'):null;
      window.inspect=()=>({online:navigator.onLine,call:!!manager.getState().call,mic:status(mic),original:status(video),staged:status(staged),clones:clones.map(status),captures:captures.map(status),workers:workers.length,terminated:completed,frames,canResume:manager.canResumeMedia(cid)});
      if(scenario.startsWith('stalled-')){
       const waiting=new Promise(resolve=>{sender.replaceTrack=next=>new Promise((ok,no)=>{staged=next;window.resumeSender=ok;window.failSender=()=>no(Error('replacement rejected'));resolve();});});
       if(scenario==='stalled-mic')mic.stop();
       window.pending=(scenario==='stalled-mic'?manager.retryMicrophone():manager.setEffects({background:'oasis',skin:0})).then(()=>true,e=>e.code||e.message);
       await Promise.race([waiting,new Promise((_,reject)=>setTimeout(()=>reject(Error('No pending sender')),12000))]);
      }else if(scenario==='normal')await manager.setEffects({background:'oasis',skin:0});
      else manager.parkCamera();
    },scenario);
    await ctx.setOffline(true);
    await page.waitForFunction(()=>!navigator.onLine);
    const result=await page.evaluate(async scenario=>{
     const before=inspect();
     if(scenario==='stalled-audio')await manager.switchMode('audio');
     else if(scenario==='stalled-reject'){window.failSender();await pending;}
     else if(scenario==='stalled-park')manager.parkCamera();
     else if(scenario==='stalled-stop')manager.stop();
     else manager.finish().catch(()=>{});
     const immediate=inspect();
     await new Promise(r=>setTimeout(r,1100));
     const delayed=inspect();
     window.resumeSender?.();
     if(window.pending)await Promise.race([pending,new Promise(r=>setTimeout(r,300))]);
     await new Promise(r=>setTimeout(r,150));
     const afterResolution=inspect();
     manager.stop();
     return {scenario,before,immediate,delayed,afterResolution};
    },scenario);
    const ended=['normal','stalled-finish','stalled-stop','stalled-mic'].includes(scenario);
    for(const status of [result.immediate,result.delayed,result.afterResolution]){
     assert.equal(status.online,false,scenario);
     assert.equal(status.call,!ended,scenario);
     assert.equal(status.mic.startsWith('ended'),ended,scenario);
     assert.equal(status.workers,status.terminated,scenario+' worker leaked');
     assert.ok(status.clones.every(t=>t.startsWith('ended')),scenario+' raw input leaked');
     if(ended)assert.ok(status.captures.every(t=>t.startsWith('ended')),scenario+' capture leaked');
     if(scenario==='stalled-park')assert.ok(status.original.startsWith('ended'));
     if(scenario==='stalled-audio')assert.equal(status.original,'live disabled');
     if(scenario==='stalled-reject')assert.equal(status.original,'live enabled');
    }
    assert.equal(result.delayed.frames,result.immediate.frames,scenario+' residual frame processing');
    console.log(JSON.stringify({scenario,delayed:result.delayed,afterResolution:result.afterResolution}));
   }finally{await ctx.close();}
  }
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
