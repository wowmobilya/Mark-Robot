'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
async function serve(t){
 const http=require('node:http'),fs=require('node:fs'),base=path.resolve(__dirname,'..');
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/'){res.setHeader('content-type','text/html');res.end('<script src="/modules/chat/video-effects.js"></script><script src="/modules/chat/call-manager.js"></script>');return;}
  const asset=path.resolve(base,'.'+url.pathname);
  if(!asset.startsWith(base+path.sep)||!fs.existsSync(asset)){res.writeHead(404).end();return;}
  res.setHeader('content-type',/\.m?js$/.test(asset)?'application/javascript':asset.endsWith('.wasm')?'application/wasm':'application/octet-stream');
  fs.createReadStream(asset).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 return 'http://127.0.0.1:'+server.address().port;
}
test('real canvas effect track replaces only the video sender and restores the original camera without extra capture',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-webgl']});
 t.after(()=>browser.close());const page=await browser.newPage();
 const requests=[],models=[];
 page.on('request',request=>{const url=new URL(request.url());if(url.pathname.includes('/call-backgrounds/'))requests.push(url.pathname);if(url.pathname.endsWith('.tflite'))models.push(url.pathname);});
 await page.goto(await serve(t));
 const backgrounds=['oasis','library','loft','coast'];
 const refs=Object.fromEntries(backgrounds.map(name=>[name,require('node:fs').readFileSync(path.resolve(__dirname,'../assets/call-backgrounds',name+'.webp')).toString('base64')]));
 const result=await page.evaluate(async refs=>{
  const NativeWorker=Worker;let frames=0,workers=0,terminated=0;
  window.Worker=class extends NativeWorker{
   constructor(...args){super(...args);workers++;}
   terminate(){terminated++;super.terminate();}
  };
  const captureStream=HTMLCanvasElement.prototype.captureStream;
  HTMLCanvasElement.prototype.captureStream=function(...args){
   const ctx=this.getContext('2d'),draw=ctx.drawImage.bind(ctx);
   ctx.drawImage=(...args)=>{draw(...args);frames++;};
   return captureStream.apply(this,args);
  };
  const me='ffffffff-ffff-4fff-afff-ffffffffffff',peer='11111111-1111-4111-a111-111111111111',roomId=crypto.randomUUID(),cid=crypto.randomUUID();
  const call={id:cid,roomId,callerId:me,kind:'video',status:'active',participants:[{id:me,status:'joined'},{id:peer,status:'joined'}]};
  const Native=RTCPeerConnection,pcs=[];window.RTCPeerConnection=class extends Native{constructor(o){super(o);pcs.push(this);}};
  const capture=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);let captures=0;navigator.mediaDevices.getUserMedia=o=>{captures++;return capture(o);};
  window.WFCallRealtime={create:o=>({async connect(){o.onStatus('connected');},isConnected:()=>true,presence:()=>[{key:peer}],broadcast:async()=>{},stop(){}})};
  const api={getSession:()=>({authenticated:true,userId:me}),realtimeCredentials:async()=>({}),request:async name=>name==='chat.call.ice'?{iceServers:[]}:structuredClone(call)};
  const receiver=new Native({iceServers:[]}),received=document.createElement('video');received.muted=true;received.playsInline=true;
  receiver.ontrack=e=>{if(e.track.kind==='video')received.srcObject=new MediaStream([e.track]);};
  const manager=WFCallManager.create({api});
  try{
   await manager.selectRoom({id:roomId});const before=captures;await manager.start({id:roomId},'video');await manager.poll();
   const stream=manager.getState().localStream,old=stream.getVideoTracks()[0],mic=stream.getAudioTracks()[0];
   const sender=pcs[0].getSenders().find(s=>s.track===old);
   const start=performance.now();
   await manager.setEffects({background:'oasis',skin:60});const fx=sender.track;
   const startupMs=Math.round(performance.now()-start);
   const preview=fx!==old&&stream.getVideoTracks()[0]===fx&&fx.readyState==='live';
   const frame=new ImageCapture(fx);const img=await frame.grabFrame();
   const sample=document.createElement('canvas');sample.width=img.width;sample.height=img.height;
   const ctx=sample.getContext('2d');ctx.drawImage(img,0,0);img.close();
   const rgb=()=>{
    const data=ctx.getImageData(12,12,24,24).data;
    const mean=[0,0,0];for(let i=0;i<data.length;i+=4)for(let n=0;n<3;n++)mean[n]+=data[i+n];
    return mean.map(v=>Math.round(v/(data.length/4)));
   };
   const local=rgb(),expected={};
   ctx.imageSmoothingQuality='high';
   for(const [name,bytes] of Object.entries(refs)){
    const ref=new Image();ref.src='data:image/webp;base64,'+bytes;await ref.decode();
    const scale=Math.max(sample.width/ref.width,sample.height/ref.height),w=ref.width*scale,h=ref.height*scale;
    ctx.drawImage(ref,(sample.width-w)/2,(sample.height-h)/2,w,h);expected[name]=rgb();
   }
   const pc=pcs[0],gather=async peer=>{
    if(peer.iceGatheringState==='complete')return;
    await new Promise((ok,fail)=>{const timer=setTimeout(()=>fail(Error('ICE gathering timeout')),8000);
     peer.addEventListener('icegatheringstatechange',()=>{if(peer.iceGatheringState==='complete'){clearTimeout(timer);ok();}});});
   };
   await pc.setLocalDescription(await pc.createOffer());await gather(pc);
   await receiver.setRemoteDescription(pc.localDescription);await receiver.setLocalDescription(await receiver.createAnswer());await gather(receiver);
   await pc.setRemoteDescription(receiver.localDescription);
   await Promise.race([received.play(),new Promise((_,no)=>setTimeout(()=>no(Error('No remote video')),10000))]);
   await new Promise(ok=>received.requestVideoFrameCallback(ok));ctx.drawImage(received,0,0);
   const remoteRgb=rgb(),changes=[];
   for(const background of ['library','loft','coast','blur','oasis']){
    const start=performance.now();
    await manager.setEffects({background,skin:0});
    const ms=Math.round(performance.now()-start);
    if(fx!==sender.track)throw Error('background switch replaced sender');
    // The capture stream may already have one frame queued from the previous draw.
    (await frame.grabFrame()).close();
    const image=await frame.grabFrame();ctx.drawImage(image,0,0);image.close();
    changes.push({background,ms,pixels:rgb()});
   }
   const stats=async()=>{
    const report=await receiver.getStats();
    const inbound=[...report.values()].find(x=>x.type==='inbound-rtp'&&x.kind==='video');
    return {time:performance.now(),frames,decoded:inbound.framesDecoded,dropped:inbound.framesDropped};
   };
   const begin=await stats();
   await new Promise(resolve=>setTimeout(resolve,4000));
   const end=await stats(),elapsed=(end.time-begin.time)/1000;
   const benchmark={seconds:+elapsed.toFixed(3),width:sample.width,height:sample.height,
    renderedFps:+((end.frames-begin.frames)/elapsed).toFixed(2),
    decodedFps:+((end.decoded-begin.decoded)/elapsed).toFixed(2),decoderDrops:end.dropped-begin.dropped};
   let rejected=false;
   try{await manager.setEffects({background:'room1',skin:0});}catch(error){rejected=error.code==='VIDEO_EFFECTS_UNAVAILABLE';}
   await manager.cameraToggle();const muted=!fx.enabled;
   await manager.cameraToggle();await manager.setEffects({background:'off',skin:0});
   return {before,captures,workers,terminated,preview,muted,local,remoteRgb,expected,benchmark,changes,rejected,startupMs,sameMic:pcs[0].getSenders().some(s=>s.track===mic)&&mic.readyState==='live',
    restored:sender.track===stream.getVideoTracks()[0]&&sender.track.getSettings().deviceId===old.getSettings().deviceId&&fx.readyState==='ended'};
  }finally{receiver.close();manager.stop();}
 },refs);
 t.diagnostic(JSON.stringify(result));
 assert.equal(result.before,0);assert.equal(result.captures,1);assert(result.preview);assert(result.muted);assert(result.sameMic);assert(result.restored);
 const matches=(actual,name,tolerance)=>actual.every((value,i)=>Math.abs(value-result.expected[name][i])<tolerance);
 assert(matches(result.remoteRgb,'oasis',16),'remote peer decoded the new local background');
 assert(matches(result.local,'oasis',10),'outgoing track contains the new background');
 for(const {background,pixels} of result.changes)if(background!=='blur')assert(matches(pixels,background,10),background);
 assert.equal(models.length,1);assert.equal(result.workers,result.terminated);assert(result.workers<=3);
 assert(result.rejected);assert(result.benchmark.renderedFps>0);
 assert.deepEqual(requests.sort(),backgrounds.map(name=>'/assets/call-backgrounds/'+name+'.webp').sort());
});
test('remote Opus peer receives natural speech, silence on mute and the original microphone on unmute',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--autoplay-policy=no-user-gesture-required']});
 t.after(()=>browser.close());const page=await browser.newPage();await page.goto(await serve(t));
 const sampleBytes=require('node:fs').readFileSync(path.resolve(__dirname,'../assets/reference-voice/samples/ar.wav')).toString('base64');
 const observed=await page.evaluate(async encoded=>{
  const ctx=new AudioContext(),mic=ctx.createMediaStreamDestination();
  const binary=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
  const audio=await ctx.decodeAudioData(binary.buffer);
  const source=ctx.createBufferSource(),level=ctx.createGain();source.buffer=audio;source.loop=true;source.loopStart=1;source.loopEnd=2.1;
  level.gain.value=.48;source.connect(level).connect(mic);source.start(0,1);await ctx.resume();
  const me='ffffffff-ffff-4fff-afff-ffffffffffff',peer='11111111-1111-4111-a111-111111111111',roomId=crypto.randomUUID(),orig=mic.stream.getAudioTracks()[0],created=[];
  const call={id:crypto.randomUUID(),roomId,kind:'audio',callerId:me,status:'active',participants:[{id:me,status:'joined'},{id:peer,status:'joined'}]};
  const Native=RTCPeerConnection,rx=new Native({iceServers:[]});window.RTCPeerConnection=class extends Native{constructor(o){super(o);created.push(this);}};
  navigator.mediaDevices.getUserMedia=async()=>mic.stream;
  window.WFCallRealtime={create:o=>({async connect(){o.onStatus('connected');},isConnected:()=>true,presence:()=>[{key:peer}],broadcast:async()=>{},stop(){}})};
  const api={getSession:()=>({authenticated:true,userId:me}),realtimeCredentials:async()=>({}),request:async name=>name==='chat.call.ice'?{iceServers:[]}:structuredClone(call)};
  const manager=WFCallManager.create({api}),analyzer=ctx.createAnalyser();analyzer.fftSize=2048;analyzer.smoothingTimeConstant=0;
  const player=document.createElement('audio');player.muted=true;document.body.append(player);rx.ontrack=e=>{const stream=new MediaStream([e.track]);player.srcObject=stream;player.play().catch(()=>{});ctx.createMediaStreamSource(stream).connect(analyzer);};
  const silent=ctx.createGain();silent.gain.value=0;analyzer.connect(silent).connect(ctx.destination);
  const sleep=ms=>new Promise(ok=>setTimeout(ok,ms)),gather=async pc=>{for(let i=0;i<160&&pc.iceGatheringState!=='complete';i++)await sleep(50);};
  async function sample(){
   await sleep(400);const values=new Float32Array(2048),spectrum=new Float32Array(1024);let sum=0,peak=0,low=0,upper=0;
   for(let i=0;i<48;i++){await sleep(24);analyzer.getFloatTimeDomainData(values);analyzer.getFloatFrequencyData(spectrum);
    for(const v of values){sum+=v*v;peak=Math.max(peak,Math.abs(v));}
    for(let k=1;k<spectrum.length;k++){const hz=k*ctx.sampleRate/analyzer.fftSize,p=10**(spectrum[k]/10);if(hz>100&&hz<500)low+=p;if(hz>1500&&hz<4000)upper+=p;}
   }return {rms:Math.sqrt(sum/(values.length*48)),peak,color:upper/Math.max(low,1e-12)};
  }
  try{
   await manager.selectRoom({id:roomId});await manager.start({id:roomId},'audio');await manager.poll();
   const pc=created[0],sender=pc.getSenders().find(s=>s.track===orig);await pc.setLocalDescription(await pc.createOffer());await gather(pc);
   await rx.setRemoteDescription(pc.localDescription);await rx.setLocalDescription(await rx.createAnswer());await gather(rx);await pc.setRemoteDescription(rx.localDescription);
   await sleep(550);const normal=await sample();manager.micToggle();await sleep(300);
   const muted=await sample(),silent=sender.track===orig&&!sender.track.enabled;
   manager.micToggle();const resumed=await sample();
   return {normal,muted,resumed,silent,restored:sender.track===orig&&orig.enabled};
  }finally{manager.stop();rx.close();source.stop();await ctx.close();}
 },sampleBytes);
 for(const part of ['normal','resumed']){
  assert(observed[part].rms>.005&&observed[part].peak<.99,part+' '+JSON.stringify(observed[part]));
 }
 assert(observed.silent);assert(observed.muted.rms<.001);assert(observed.restored);
 t.diagnostic(JSON.stringify(observed));
});
