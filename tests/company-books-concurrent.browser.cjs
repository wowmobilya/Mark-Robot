'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
for(const engine of [chromium,webkit])test(engine.name()+' encrypted company journal survives simultaneous views, storage pressure and box conflict',async t=>{
 const b=await engine.launch();t.after(()=>b.close());
 const p=await b.newPage();
 await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar"></html>'}));
 await p.goto('https://example.test/');
 for(const f of ['modules/platform/offline/store.js','modules/platform/offline/grant.js','modules/finance/company-books-offline.js'])await p.addScriptTag({content:read(f)});
 const result=await p.evaluate(async()=>{
   const id=()=>crypto.randomUUID(),w=id(),u=id(),c=id(),cash=id();
   const db=WFModuleStore.create(),host='https://example.test',client={getConfig:()=>({endpoint:host})};
   let online=true,disk=true,writes=0,duplicates=0;
   const accepted=new Set();
   const current=()=>({mode:'remote',authenticated:true,workspaceId:w,userId:u,currentAccount:{id:u,role:'owner',status:'active',sessionVersion:1,permissions:[]}});
   const get=()=>({first:true,second:true,owner:true,company:{id:c,name:'Company 2'},entries:[],writeSecond:true,firstBoxes:[],boxes:[{id:cash,name:'Sales',balance:(1000-accepted.size*125)/100+'',currency:'TRY'}]});
   WFModuleStore={create:()=>({...db,workCommit(...args){
     if(!disk)throw Error('quota');
     return db.workCommit(...args);
   }})};
   const options={client,current,signal:new AbortController().signal,online:()=>online,guard(){},onDenied(){throw Error('unexpected denial');},onPosted(){},
     async remote(action,p){
       if(action==='books.read')return get();
       if(!online||p.expectedCompanyId!==c)throw Error('offline/scope');
       writes++;
       if(action==='books.box')throw Object.assign(Error('CONFLICT'),{code:'CONFLICT',status:409});
       if(p.box!==cash)throw Error('unresolved box');
       if(accepted.has(p.commandId))duplicates++;
       accepted.add(p.commandId);
       await new Promise(resolve=>setTimeout(resolve,7));
       return get();
     }};
   const a=WOWBookOffline.open(options),b=WOWBookOffline.open(options);
   await a.request('books.read');await b.request('books.read');online=false;
   const buy=(book,box=cash)=>book.request('books.purchase',{box,day:'2026-12-20',amount:'1.25',note:'',commandId:id()});
   disk=false;
   const failure=await buy(a).then(()=>null,e=>e.code);
   disk=true;
   const both=await Promise.allSettled(Array.from({length:10},(_,i)=>buy(i%2?a:b)));
   const before=await a.request('books.read');
   const cmd=id();await a.request('books.box',{commandId:cmd,name:'New box',currency:'TRY'});
   await b.request('books.sale',{commandId:id(),box:cmd,day:'2026-12-20',amount:'90'});
   online=true;
   await Promise.all([a.wake(),b.wake()]);
   const after=await a.request('books.read');
   const issues=a.sync.get().issues.map(j=>j.code);
   return {failure,approved:both.filter(x=>x.status==='fulfilled').length,denials:both.filter(x=>x.reason?.code==='INVALID_INSUFFICIENT_BALANCE').length,
     writes,duplicates,entries:before.entries.length,balance:after.boxes[0].balance,boxCount:after.boxes.length,issues};
 });
 assert.deepEqual(result,{failure:'LOCAL_STORAGE',approved:8,denials:2,writes:9,duplicates:0,entries:8,balance:'0',boxCount:1,issues:['CONFLICT','DEPENDENCY']});
});
