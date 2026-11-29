'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

const base=path.resolve(__dirname,'../modules/platform/push');
const binding={deviceId:'fixture-device',bindingId:'ee0c7c82-18da-48d9-ad1f-b6b177253c71',
  workspaceId:'e356b13b-29f2-43ae-bcd0-272a61d650b8',userId:'fixture-user',sessionVersion:4,mode:'remote',financial:false,active:true};
const params={roomId:'03e9c9ca-6cf1-4e02-a464-3ed7d3b3ba83',messageId:'19'};
const documentHtml=`<!doctype html><html lang="en"><body>
<script>
  window.fixtureIdentity=null;window.opened=[];window.probes=0;
  window.WFCloud={ready:new Promise(()=>{}),subscribe(){},getSnapshot:()=>fixtureIdentity};
  window.WFAccountAccess={can:()=>true};
  window.WFModules={open:(route,params)=>opened.push({route,params})};
  Object.defineProperty(navigator,'clearAppBadge',{value:async()=>{}});
  Object.defineProperty(navigator,'setAppBadge',{value:async()=>{}});
  navigator.serviceWorker.addEventListener('message',e=>{
    if(e.data?.type==='wf-push-client-scope'){probes++;if(window.ignoreProbe)e.stopImmediatePropagation();}
  });
</script>
<script src="/modules/platform/push/wow-push-device.js"></script>
<script src="/modules/platform/push/wow-push-client.js"></script></body></html>`;

// OS focus, opening a new window and app badges are simulated. The worker, WindowClient IDs and URLs,
// cross-context MessagePorts, account selection and notification store are native.
const workerSource=`const boot=crypto.randomUUID();let focusedId=null,openedUrl=null;
  Object.defineProperty(navigator,'clearAppBadge',{value:async()=>{}});
  Object.defineProperty(navigator,'setAppBadge',{value:async()=>{}});
  WindowClient.prototype.focus=async function(){focusedId=this.id;return this;};
  Clients.prototype.openWindow=async function(url){openedUrl=url;return null;};
  self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
  self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
  let onNotificationClick;const listen=self.addEventListener.bind(self);
  self.addEventListener=(name,fn,opts)=>{if(name==='notificationclick')onNotificationClick=fn;listen(name,fn,opts);};
  importScripts('/modules/platform/push/wow-push-sw.js');
  self.addEventListener=listen;
  self.addEventListener('message',e=>{
    if(e.data?.type!=='fixture-click')return;
    e.waitUntil((async()=>{
      focusedId=null;openedUrl=null;let handled;
      onNotificationClick({notification:{tag:'wow-push/fixture',data:e.data.selection,close(){}},waitUntil:work=>{handled=work;}});
      await handled;
      const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
      e.ports[0].postMessage({boot,openedUrl,focusedUrl:windows.find(w=>w.id===focusedId)?.url});
    })().catch(error=>e.ports[0].postMessage({error:String(error)})));
  });`;

test('a fresh worker routes notifications to the currently verified chat or main window',async t=>{
 const scripts=new Map();
 for(const file of ['wow-push-sw.js','wow-push-device.js','wow-push-client.js'])
   scripts.set('/modules/platform/push/'+file,await fs.readFile(path.join(base,file),'utf8'));
 const server=http.createServer((req,res)=>{
   const url=new URL(req.url,'http://localhost'),script=url.pathname==='/sw.js'?workerSource+String.fromCharCode(10)+'// '+url.search:scripts.get(url.pathname);
   res.writeHead(200,{'Content-Type':script?'application/javascript':'text/html; charset=utf-8','Cache-Control':'no-store'});
   res.end(script||documentHtml);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
 const origin='http://127.0.0.1:'+server.address().port;
 const webKit=process.env.BROWSER_ENGINE==='webkit',browser=await (webKit?webkit:chromium).launch(webKit?{}:{executablePath:process.env.CHROMIUM_PATH});
 t.after(()=>browser.close());const ctx=await browser.newContext();
 async function tab(address){const page=await ctx.newPage();await page.goto(origin+address);assert.equal(await page.evaluate(()=>typeof WFPush),'object');return page;}
 const main=await tab('/'),chat=await tab('/chat/'),scoped=await tab('/chat/index.html?wf-cloud=employee&workspace='+binding.workspaceId),admin=await tab('/platform/');
 const identity={authenticated:true,role:'sales',userId:binding.userId,workspaceId:binding.workspaceId,sessionVersion:binding.sessionVersion,mode:'remote',
   currentAccount:{id:binding.userId,role:'sales',status:'active',sessionVersion:binding.sessionVersion,permissions:['chat.view']}};
 const arrange=(page,value)=>page.evaluate(v=>{window.fixtureIdentity=v;},value);
 await arrange(main,identity);await arrange(chat,identity);
 await arrange(scoped,{...identity,userId:'former-user',currentAccount:{...identity.currentAccount,id:'former-user'}});await arrange(admin,identity);
 async function restart(generation){
   await main.evaluate(g=>navigator.serviceWorker.register('/sw.js?generation='+g).then(()=>true),generation);
   for(const page of [main,chat,scoped,admin])await page.waitForFunction(g=>navigator.serviceWorker.controller?.scriptURL.endsWith('generation='+g),generation);
 }
 await restart(1);
 await main.evaluate(async({binding,params})=>{
   const store=WFPushDevice.create(indexedDB);await store.replace(null,binding);
   const entry={kind:'chat',eventId:'fixture-chat',route:'chat',params};
   await store.receive({...binding,validUntil:new Date(Date.now()+60000).toISOString()},entry);
 },{binding,params});
 const click=()=>main.evaluate(deviceId=>new Promise((resolve,reject)=>{
   const channel=new MessageChannel(),timer=setTimeout(()=>reject(Error('Notification click timed out')),4000);
   channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();if(e.data.error)reject(Error(e.data.error));else resolve(e.data);};
   navigator.serviceWorker.controller.postMessage({type:'fixture-click',selection:{deviceId,eventId:'fixture-chat'}},[channel.port2]);
 }),binding.deviceId);
 await chat.evaluate(()=>history.replaceState(null,'','?screen=thread#chat'));
 let result=await click();assert.equal(result.focusedUrl,origin+'/chat/','the worker sees the creation URL of the matching chat');
 await chat.waitForFunction(()=>opened.length===1);assert.deepEqual(await chat.evaluate(()=>opened[0]),{route:'chat',params});
 const firstBoot=result.boot;await restart(2);
 result=await click();assert.notEqual(result.boot,firstBoot);assert.equal(result.focusedUrl,origin+'/chat/');
 await chat.waitForFunction(()=>opened.length===2);
 await arrange(chat,{...identity,workspaceId:'different-tenant'});
 result=await click();assert.equal(result.focusedUrl,origin+'/','a scoped URL belonging to the former user cannot displace the verified main app');
 await main.waitForFunction(()=>opened.length===1);
 await arrange(main,{...identity,sessionVersion:5,currentAccount:{...identity.currentAccount,sessionVersion:5}});
 result=await click();assert.equal(result.focusedUrl,undefined);
 const canonical=new URL(result.openedUrl);assert.equal(canonical.pathname,'/chat/');assert.equal(canonical.hash,'#chat');
 assert.equal(canonical.searchParams.get('workspace'),binding.workspaceId);assert.equal(canonical.searchParams.get('wf-notice'),'fixture-chat');
 assert.equal(await admin.evaluate(()=>probes),0,'admin is never probed');assert.equal(await scoped.evaluate(()=>opened.length),0);
 const saved={...identity,authenticated:false,offlineVerified:true,offlineExpiresAt:Date.now()+60000,grantSeal:'verified-test-grant'};
 await arrange(chat,saved);result=await click();assert.equal(result.focusedUrl,origin+'/chat/');
 await chat.waitForFunction(()=>new URL(location.href).searchParams.get('wf-notice')==='fixture-chat');
 await arrange(chat,{...saved,offlineExpiresAt:Date.now()-1});result=await click();assert.equal(result.focusedUrl,undefined);assert.equal(result.openedUrl,canonical.href);
 await arrange(chat,identity);await chat.evaluate(()=>{window.ignoreProbe=true;});
 result=await click();assert.equal(result.focusedUrl,undefined);assert.equal(result.openedUrl,canonical.href,'a suspended or older page cannot claim an account without responding');
});
