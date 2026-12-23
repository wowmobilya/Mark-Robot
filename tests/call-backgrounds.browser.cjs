'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),base=path.resolve(__dirname,'..');
test('four bundled backgrounds update live camera output, withstand a failed selection, cancellation and retry',async t=>{
 const requests=[];let unavailable=true;
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/'){res.setHeader('content-type','text/html');res.end('<script src="/modules/chat/video-effects.js"></script><script src="/modules/chat/call-manager.js"></script>');return;}
  if(url.pathname==='/restore'){unavailable=false;res.writeHead(204).end();return;}
  requests.push(url.pathname);
  if(unavailable&&url.pathname==='/assets/call-backgrounds/coast.webp'){
   setTimeout(()=>res.writeHead(503).end(),200);return;
  }
  const file=path.resolve(base,'.'+url.pathname);
  if(!file.startsWith(base+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
  res.setHeader('content-type',/\.m?js$/.test(file)?'application/javascript':file.endsWith('.wasm')?'application/wasm':file.endsWith('.jpg')?'image/jpeg':file.endsWith('.webp')?'image/webp':'application/octet-stream');
  fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-webgl']});t.after(()=>browser.close());
 const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port+'/');
 const result=await page.evaluate(async()=>{
  const me='ffffffff-ffff-4fff-afff-ffffffffffff',peer='11111111-1111-4111-a111-111111111111',roomId=crypto.randomUUID(),id=crypto.randomUUID();
  const call={id,roomId,callerId:me,kind:'video',status:'active',participants:[{id:me,status:'joined'},{id:peer,status:'joined'}]};
  window.WFCallRealtime={create:o=>({async connect(){o.onStatus('connected');},isConnected:()=>true,presence:()=>[{key:peer}],broadcast:async()=>{},stop(){}})};
  const api={getSession:()=>({authenticated:true,userId:me}),realtimeCredentials:async()=>({}),request:async name=>name==='chat.call.ice'?{iceServers:[]}:structuredClone(call)};
  const manager=WFCallManager.create({api});await manager.selectRoom({id:roomId});await manager.start({id:roomId},'video');
  const mic=manager.getState().localStream.getAudioTracks()[0];const values=[];
  try{
   const capture=async()=>{
    const track=manager.getState().localStream.getVideoTracks()[0],camera=new ImageCapture(track);
    (await camera.grabFrame()).close();
    const frame=await camera.grabFrame();
    const canvas=document.createElement('canvas');canvas.width=frame.width;canvas.height=frame.height;
    const ctx=canvas.getContext('2d');ctx.drawImage(frame,0,0);frame.close();
    return [...ctx.getImageData(12,12,1,1).data].slice(0,3).join(',');
   };
   for(const background of ['oasis','library','loft']){
    await manager.setEffects({background,skin:40});
    values.push(await capture());
   }
   const active=manager.getState().localStream.getVideoTracks()[0];
   const failure=await manager.setEffects({background:'coast',skin:40}).then(()=>false,e=>e.message==='BACKGROUND_UNAVAILABLE');
   const retained=manager.getState().effects.background==='loft'&&active.readyState==='live'&&
    manager.getState().localStream.getVideoTracks()[0]===active&&await capture()===values.at(-1);
   await fetch('/restore');
   await manager.setEffects({background:'coast',skin:40});
   values.push(await capture());
   const pending=manager.setEffects({background:'blur',skin:10}).then(()=>false,e=>e.code==='CALL_CANCELLED');
   await manager.cameraToggle();
   const cancelled=await pending,background=manager.getState().effects.background;
   await manager.cameraToggle();
   const unchanged=await capture()===values.at(-1);
   return {values,mic:mic.readyState,cancelled,background,failure,retained,unchanged};
  }finally{manager.stop();}
 });
 t.diagnostic(JSON.stringify(result));
 assert.equal(result.mic,'live');assert.equal(result.cancelled,true);assert.equal(result.background,'coast');
 assert(result.failure);assert(result.retained);assert(result.unchanged);
 assert.equal(new Set(result.values).size,4,'four distinct local backgrounds');
 for(const name of ['oasis','library','loft'])assert.equal(requests.filter(p=>p==='/assets/call-backgrounds/'+name+'.webp').length,1);
 assert.equal(requests.some(p=>/call-backgrounds\/.*\.jpg$|galeri-tr\/.*\.webp$/.test(p)),false);
});
