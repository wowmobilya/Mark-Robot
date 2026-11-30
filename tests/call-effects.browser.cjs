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
 await page.goto(await serve(t));
 const result=await page.evaluate(async()=>{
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
   await manager.setEffects({background:'studio',skin:60});const fx=sender.track;
   const preview=fx!==old&&stream.getVideoTracks()[0]===fx&&fx.readyState==='live';
   const frame=new ImageCapture(fx);const img=await frame.grabFrame();
   const sample=document.createElement('canvas');sample.width=img.width;sample.height=img.height;
   const ctx=sample.getContext('2d');ctx.drawImage(img,0,0);img.close();
   const rgb=Array.from(ctx.getImageData(1,1,1,1).data).slice(0,3);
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
   const remoteRgb=Array.from(ctx.getImageData(1,1,1,1).data).slice(0,3);
   await manager.cameraToggle();const muted=!fx.enabled;
   await manager.cameraToggle();await manager.setEffects({background:'off',skin:0});
   return {before,captures,preview,muted,rgb,remoteRgb,sameMic:pcs[0].getSenders().some(s=>s.track===mic)&&mic.readyState==='live',
    restored:sender.track===stream.getVideoTracks()[0]&&sender.track.getSettings().deviceId===old.getSettings().deviceId&&fx.readyState==='ended'};
  }finally{receiver.close();manager.stop();}
 });
 assert.equal(result.before,0);assert.equal(result.captures,1);assert(result.preview);assert(result.muted);assert(result.sameMic);assert(result.restored);
 assert(result.remoteRgb.every((value,i)=>Math.abs(value-[59,85,82][i])<14),'remote peer decoded the studio background');
 assert(result.rgb.every((value,i)=>Math.abs(value-[59,85,82][i])<10),'the actual outgoing track carries the studio background');
});
test('real outgoing audio changes pitch for all eight presets, preserves mute, and restores natural audio',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--autoplay-policy=no-user-gesture-required']});
 t.after(()=>browser.close());const page=await browser.newPage();await page.goto(await serve(t));
 const observed=await page.evaluate(async()=>{
  const me='ffffffff-ffff-4fff-afff-ffffffffffff',peer='11111111-1111-4111-a111-111111111111',id=crypto.randomUUID(),roomId=crypto.randomUUID();
  const call={id,roomId,callerId:me,kind:'audio',status:'active',participants:[{id:me,status:'joined'},{id:peer,status:'joined'}]};
  const context=new AudioContext(),tone=context.createOscillator(),mic=context.createMediaStreamDestination();
  tone.frequency.value=440;tone.connect(mic);tone.start();await context.resume();
  const original=mic.stream.getAudioTracks()[0];let captures=0;navigator.mediaDevices.getUserMedia=async()=>{captures++;return mic.stream;};
  const Native=RTCPeerConnection,pcs=[];window.RTCPeerConnection=class extends Native{constructor(o){super(o);pcs.push(this);}};
  window.WFCallRealtime={create:o=>({async connect(){o.onStatus('connected');},isConnected:()=>true,presence:()=>[{key:peer}],broadcast:async()=>{},stop(){}})};
  const api={getSession:()=>({authenticated:true,userId:me}),realtimeCredentials:async()=>({}),request:async name=>name==='chat.call.ice'?{iceServers:[]}:structuredClone(call)};
  const manager=WFCallManager.create({api}),frequencies=[];
  try{
   await manager.selectRoom({id:roomId});await manager.start({id:roomId},'audio');await manager.poll();
   const sender=pcs[0].getSenders().find(s=>s.track===original);await manager.setVoicePreset(1);
   const effect=sender.track,source=context.createMediaStreamSource(new MediaStream([effect])),analyzer=context.createAnalyser();
   analyzer.fftSize=8192;analyzer.smoothingTimeConstant=0;source.connect(analyzer);
   for(let i=1;i<=8;i++){
    if(i>1)await manager.setVoicePreset(i);await new Promise(ok=>setTimeout(ok,440));
    const power=new Float32Array(analyzer.frequencyBinCount);analyzer.getFloatFrequencyData(power);
    let peak=1;for(let k=2;k<power.length;k++)if(power[k]>power[peak])peak=k;
    frequencies.push(peak*context.sampleRate/analyzer.fftSize);
   }
   manager.micToggle();const muted=!sender.track.enabled&&!original.enabled;
   await manager.setVoicePreset(0);const restored=sender.track===original&&!original.enabled&&effect.readyState==='ended';manager.micToggle();
   return {frequencies,muted,restored,captures,ready:manager.getState().localMicrophone};
  }finally{manager.stop();tone.stop();await context.close();}
 });
 for(const [i,delta] of [-2,2,4,-4,1,-1,3,-3].entries())assert(Math.abs(observed.frequencies[i]-440*2**(delta/12))<12,'preset '+i+' observed '+observed.frequencies[i]+' Hz');
 assert(observed.muted);assert(observed.restored);assert.equal(observed.captures,1);assert.equal(observed.ready,'ready');
});

test('remote Opus peer receives two speech colors at usable levels, silence on mute and the natural microphone on reset',async t=>{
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
   await sleep(550);const normal=await sample();await manager.setVoicePreset(9);const feminine=await sample();
   await manager.setVoicePreset(10);const masculine=await sample();await manager.setVoicePreset(11);const feminineSoft=await sample();manager.micToggle();await sleep(300);
   const muted=await sample();await manager.setVoicePreset(0);const restored=sender.track===orig&&!sender.track.enabled;
   return {normal,feminine,feminineSoft,masculine,muted,restored};
  }finally{manager.stop();rx.close();source.stop();await ctx.close();}
 },sampleBytes);
 for(const part of ['normal','feminine','feminineSoft','masculine']){
  assert(observed[part].rms>.005&&observed[part].peak<.99,part+' '+JSON.stringify(observed[part]));
 }
 for(const part of ['feminine','feminineSoft','masculine'])assert(observed[part].rms>observed.normal.rms*.48&&observed[part].rms<observed.normal.rms*1.7);
 assert(observed.feminine.color>observed.masculine.color*1.2,JSON.stringify(observed));assert(observed.muted.rms<.001);assert(observed.restored);
 t.diagnostic(JSON.stringify(observed));
});
