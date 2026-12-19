'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
for(const engine of [chromium,webkit])test(engine.name()+' permitted preview is reused offline, changed content is fetched and export is separate',async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 p.setDefaultTimeout(5500);
 const downloads=[],errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html dir="rtl" lang="ar"><main></main></html>'});
   if(u.pathname.includes('/object/sign/')){downloads.push(u.pathname);return route.fulfill({contentType:'audio/wav',body:Buffer.alloc(32)});}
   return route.abort();
 });
 await p.goto('https://views.test/');
 await p.evaluate(()=>{window.WOW_CLOUD_CONFIG={projectUrl:location.origin};window.WFModules={register:d=>window.files=d};});
 for(const file of ['core','workspace'])await p.addScriptTag({path:path.resolve(__dirname,'../modules/files/'+file+'.js')});
 await p.evaluate(()=>{
   window.testState={calls:[],writes:0,permitted:true};
   window.openFiles=async (digest,online,allow)=>{
     window.view?.dispose();
     const f={id:crypto.randomUUID(),name:'memo.wav',mime:'audio/wav',kind:'audio',bytes:32,originalBytes:32,downloads:0,digest};
     f.id=testState.id||=f.id;
     const api={can:k=>k==='files.view'||k==='files.export'&&allow,notify(){},
       localFiles:{get:async()=>testState.local,putPreview:async(id,value)=>{testState.writes++;testState.local=value;}},
       request:async(a,b)=>{
         if(a==='files.list')return {files:[f],folders:[],count:1,used:32,quota:9999};
         if(a!=='files.open'||!online)throw Error('unplanned network');
         testState.calls.push(b.download);
         return {...f,url:location.origin+'/storage/v1/object/sign/mark-robot-private/'+digest};
       }};
     window.view=await files.mount({api,lang:'ar',container:document.querySelector('main')});
   };
 });
 for(const [digest,online,allow,count] of [['a',true,true,1],['a',false,true,1],['a',true,true,1],['b',true,true,2],['b',true,false,3]]){
   await p.context().setOffline(!online);
   await p.evaluate(args=>openFiles(...args),[digest.repeat(64),online,allow]);
   await p.locator('.wf-file-open').tap();
   await p.locator('dialog[open] audio[src]').waitFor({state:'attached'});
   assert.equal(downloads.length,count);
 }
 assert.deepEqual(await p.evaluate(()=>[testState.calls,testState.writes]),[[false,false,false],2]);
 assert.deepEqual(errors,[]);
});
