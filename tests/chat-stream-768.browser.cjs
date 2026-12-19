'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const {prepare,launch,screenshot}=require('./fixtures/chat-reentry.cjs');
const MiB=1024*1024;
test('Android document transfer reuses encrypted parts offline without joining the whole file',async t=>{
 const app=await launch();t.after(()=>app.close());
 const p=await app.newPage({viewport:{width:390,height:840},hasTouch:true,isMobile:true,
   userAgent:'Android 15 MarkRobotAndroid/1 WowChatAndroid/1 WowPartExport/1',reducedMotion:'reduce'});
 p.setDefaultTimeout(18000);
 const errors=[],requests=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.abort());
 const bytes=9*MiB+37,count=Math.ceil(bytes/(4*MiB));
 const asset={id:randomUUID(),kind:'archive',mime:'application/zip',bytes,multipart:true,name:'Workshop.zip'};
 const part=i=>Buffer.alloc(Math.min(bytes-i*4*MiB,4*MiB),i+1);
 await p.route('https://private.test/storage/**',r=>{
   const i=Number(new URL(r.request().url()).pathname.split('/').pop());
   requests.push(i);
   return r.fulfill({body:part(i),contentType:'application/octet-stream',headers:{'access-control-allow-origin':'*'}});
 });
 await p.addInitScript(data=>{window.handles=data;},Array.from({length:count},(_,i)=>({
   id:asset.id,bytes:part(i).length,digest:createHash('sha256').update(part(i)).digest('hex'),
   url:'https://private.test/storage/v1/object/sign/mark-robot-private/'+i+'?token=fixture'
 })));
 await prepare(p,{lang:'ar',samples:[asset],beforeOpen:()=>{
   window.WFMarkChatApp=true;document.documentElement.dataset.wfChatApp='';
   const remote=WFCloud.request;
   WFCloud.request=async(action,payload,...rest)=>{
     if(action!=='chat.parts.open')return remote(action,payload,...rest);
     return {...handles[payload.index],expiresAt:new Date(Date.now()+60000).toISOString()};
   };
   window.reads=0;
   const mount=WFChat.mount;
   WFChat.mount=ctx=>mount({...ctx,api:{...ctx.api,localChatMedia:{...ctx.api.localChatMedia,
     openLarge:async()=>{reads++;throw Error('Unexpected attachment allocation');}
   }}});
   window.exportsMade=[];window.pull=null;
   window.WowChatDownloads={postMessage(raw){
     const m=JSON.parse(raw);
     if(m.stream===true){
       const saved={size:m.size,read:0,slices:0,errors:0,name:m.name};exportsMade.push(saved);
       window.pull=()=>{
         const length=Math.min(262144,m.size-saved.read);
         this.onmessage({data:JSON.stringify(length>0?{id:m.id,next:saved.read,length}:{id:m.id,ok:true,folder:'Documents'})});
       };
     }else if(m.cancel){exportsMade.at(-1).aborted=true;return;}
     else{
       const data=atob(m.bytes),s=exportsMade.at(-1),length=Math.min(262144,s.size-s.read);
       if(m.offset!==s.read||data.length!==length||data!==String.fromCharCode(1+Math.floor(s.read/4194304)).repeat(length))s.errors++;
       s.slices++;s.read+=data.length;
     }
     queueMicrotask(()=>pull());
   }};
 }});
 await p.addScriptTag({path:require.resolve('../modules/chat/phone-files.js')});
 await p.locator('.wf-chat-offline-action').tap();
 await p.locator('[data-cache-state="ready"]').waitFor();
 const expected=Array.from({length:count},(_,i)=>i);
 assert.deepEqual(requests,expected);
 await p.context().setOffline(true);
 await p.evaluate(()=>WFModules.open('chat',{roomId:room.id}));
 const start=Date.now();
 await p.locator('.wf-chat-transfer-file').tap();
 const modal=p.locator('.wf-chat-transfer-dialog[open]');
 const download=modal.locator('.wf-collab-dialog-body>button').first();
 await download.waitFor();
 const ready=Date.now()-start;
 assert.equal(await p.evaluate(()=>reads),0);
 assert.deepEqual(await p.evaluate(()=>exportsMade),[]);
 await screenshot(p,'android-export-ready');
 await download.tap();
 await modal.locator('[data-wow-saved]').filter({hasText:'Documents'}).waitFor();
 const finished=Date.now()-start;
 assert.deepEqual(await p.evaluate(()=>exportsMade),[{size:bytes,read:bytes,slices:Math.ceil(bytes/262144),errors:0,name:asset.name}]);
 assert.deepEqual(await p.evaluate(()=>reads),0);assert.deepEqual(requests,expected);assert.deepEqual(errors,[]);
 t.diagnostic(JSON.stringify({bytes,count,ready,finished}));
});
