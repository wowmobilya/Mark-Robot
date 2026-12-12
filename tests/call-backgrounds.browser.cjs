'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),base=path.resolve(__dirname,'..');
test('WOW CHAT and seven scene selections alter the real camera output and leave the microphone intact',async t=>{
 const requests=[];
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/'){res.setHeader('content-type','text/html');res.end('<script src="/modules/chat/video-effects.js"></script><script src="/modules/chat/call-manager.js"></script>');return;}
  requests.push(url.pathname);const file=path.resolve(base,'.'+url.pathname);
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
   for(let n=1;n<=8;n++){
    await manager.setEffects({background:n===8?'wow':'room'+n,skin:40});
    await new Promise(resolve=>setTimeout(resolve,1200));
    const track=manager.getState().localStream.getVideoTracks()[0],frame=await new ImageCapture(track).grabFrame();
    const canvas=document.createElement('canvas');canvas.width=frame.width;canvas.height=frame.height;
    const ctx=canvas.getContext('2d');ctx.drawImage(frame,0,0);frame.close();
    if(n===8){
     // The white face is part of the scene, away from the central camera subject.
     const side=Math.floor(Math.min(canvas.width,canvas.height)*.28);
     const rgba=ctx.getImageData(Math.round(canvas.width*.18-side/2),Math.round(canvas.height*.23-side/2),side,side).data;
     let highlights=0,opaque=0;
     for(let i=0;i<rgba.length;i+=4){
      if(rgba[i]>111&&rgba[i+1]>145&&rgba[i+2]>171)highlights++;
      if(rgba[i]>198)opaque++;
     }
     if(highlights<side*side*.035||opaque>side*side*.012)throw Error('Expected translucent WOW highlight, got '+highlights+' / '+opaque);
    }
    values.push([...ctx.getImageData(3,3,1,1).data].slice(0,3).join(','));
   }
   const pending=manager.setEffects({background:'blur',skin:10}).then(()=>false,e=>e.code==='CALL_CANCELLED');
   await manager.cameraToggle();
   const cancelled=await pending,background=manager.getState().effects.background;
   await manager.cameraToggle();
   return {values,mic:mic.readyState,cancelled,background};
  }finally{manager.stop();}
 });
 assert.equal(result.mic,'live');assert.equal(result.cancelled,true);assert.equal(result.background,'wow');
 assert.equal(new Set(result.values).size,8,'all eight scenes produce different pixels');
 assert.equal(requests.filter(p=>p==='/chat/icon-192.png').length,1);
 assert.equal(requests.filter(p=>/call-backgrounds\/.*\.jpg$|galeri-tr\/.*\.webp$/.test(p)).length,7);
});
