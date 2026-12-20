'use strict';
// Exercise the real grant issuer, gateway checks, client verifier, device store,
// and accounting boot path. All identities, session clocks and data are fixtures.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {randomUUID,createHash,webcrypto}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const {permissionKeys}=require('../accounts-policy.js');
const base=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr',endpoint=origin+'/fixture-edge';

async function fixture(mode){
 const {createHandler}=await import('../supabase/functions/wow-cloud/core.mjs');
 const {createOfflineGrantActions}=await import('../supabase/functions/wow-cloud/modules/offline-grant.mjs');
 const workspaceId=randomUUID(),sessionId=randomUUID(),companyId=randomUUID();
 const account={id:randomUUID(),name:'Fixture',username:'offline_test',role:'custom',bookAccess:mode,
   permissions:mode==='second'?[]:['finance.view'],status:'active',sessionVersion:4};
 const identity={currentAccount:account,allowedApps:['accounting'],accounts:[account],revision:1,audit:[]};
 const snapshot={workspaceId,identity};
 const pair=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const signingKey=await webcrypto.subtle.exportKey('jwk',pair.privateKey),{crv,kty,x,y}=signingKey;
 const offlineGrantPin=createHash('sha256').update(JSON.stringify({crv,kty,x,y})).digest('base64url');
 const state={workspaceId,companyId,account,snapshot,scopes:[],config:{enabled:true,productionOrigin:origin,
   endpoint,workspaceId,offlineGrantPin,publishableKey:'fixture'}};
 const origins=[origin];
 const rpc=async(action,actor)=>{
   assert.equal(action,'session.snapshot');assert.equal(actor.userId,account.id);assert.equal(actor.sessionId,sessionId);
   return structuredClone(snapshot);
 };
 const handler=createHandler({rpc,origins,auth:{getUser:async()=>({id:account.id})},
   booksScope:async()=>({restricted:['second','none'].includes(account.bookAccess)}),
   requireApp:async(_,app)=>{state.scopes.push(app);return {allowed:app===(mode==='second'?'accounting':'@files')};},
   moduleActions:createOfflineGrantActions({origins,endpoint,permissionKeys,signingKey,rpc,offlineSessionTimes:async()=>{
     state.onCheck?.();return {started_at:new Date(),last_active_at:new Date()};
   }})});
 const token='fixture.'+Buffer.from(JSON.stringify({session_id:sessionId})).toString('base64url')+'.fixture';
 state.send=body=>handler(new Request(endpoint,{method:'POST',headers:{origin,authorization:'Bearer '+token},body:JSON.stringify(body)}));
 return state;
}

for(const browserType of [chromium,webkit])test('signed offline accounting entry · '+browserType.name(),async t=>{
 const browser=await browserType.launch();t.after(()=>browser.close());
 for(const mode of ['second','both'])await t.test(mode,async t=>{
   const f=await fixture(mode),context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:360,height:720},
     locale:'ar',serviceWorkers:'block',reducedMotion:'reduce'});
   t.after(()=>context.close());
   const calls=[],errors=[];
   let online=true,grant;
   await context.route('**/*',async route=>{
     const req=route.request(),url=new URL(req.url());
     if(url.protocol==='blob:')return route.continue();
     if(url.origin!==origin)return route.abort();
     if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify(f.config)});
     if(req.method()==='POST'){
       const body=req.postDataJSON(),{action}=body;calls.push(action);
       if(!online)return route.abort('internetdisconnected');
       const ok=data=>route.fulfill({json:{ok:true,...data}});
       if(action==='offline.memberGrant'){
         grant=body;
         const response=await f.send(body);
         return route.fulfill({status:response.status,json:await response.json()});
       }
       if(['auth.signIn','auth.refresh','session.snapshot','session.touch'].includes(action))return ok({...f.snapshot,
         session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}});
       if(action==='books.read')return ok({first:mode==='both',second:true,owner:false,
         company:{id:f.companyId,name:'Offline fixture',logo:'',version:1,hidden:false},
         boxes:[],firstBoxes:[],members:[],entries:[],writeSecond:true,transfer:false});
       if(action==='books.badge')return ok({companyId:f.companyId,name:'Offline fixture',unread:0,latest:'0',muted:false,items:[]});
       return ok({workspaceId:f.workspaceId,enabled:false,changes:[],cursor:0,hasMore:false,rooms:[],me:f.account,members:[],messages:[],items:[],contacts:[],requests:[],total:0});
     }
     const file=path.resolve(base,'.'+url.pathname.replace(/\/$/,'/index.html'));
     if(!file.startsWith(base+path.sep)||req.method()!=='GET')return route.abort();
     try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''}).catch(()=>{});}
   });
   async function open(){
     const page=await context.newPage();page.setDefaultTimeout(15000);
     page.on('pageerror',err=>errors.push(err.message));
     await require('./fixtures/seen-shell-prompts.cjs')(page);
     await page.addInitScript(on=>{
       localStorage.setItem('wf_lang','ar');
       Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>on});
       const open=indexedDB.open.bind(indexedDB);
       window.fixtureDatabases=[];
       indexedDB.open=(name,...rest)=>{window.fixtureDatabases.push(name);return open(name,...rest);};
     },online);
     await page.goto(origin+'/accounting/?wf-cloud=employee&workspace='+f.workspaceId,{waitUntil:'domcontentloaded'});
     return page;
   }
   const live=await open();
   await live.locator('#wfAccountLoginUsername').fill(f.account.username);
   await live.locator('#wfAccountLoginPassword').fill('fixture');
   await live.locator('#wfAccountLoginForm [type=submit]').tap();
   const ready='html[data-wf-account-state=ready]:not(.wf-booting)';
   await live.locator(ready).waitFor();
   assert.equal(grant?.bookAccess,mode);assert.deepEqual(grant.apps,['accounting']);
   assert.deepEqual(f.scopes,[mode==='second'?'accounting':'@files']);
   async function checkBooks(page){
     if(mode==='both'){
       await page.locator('.page.active .wf-section-menu:visible').first().tap();
       const section=page.locator('#sidebar.open [data-wf-section="finance"] .wf-group-toggle');
       await section.waitFor();
       if(await section.getAttribute('aria-expanded')==='false')await section.tap();
       await page.locator('#wfCompanyBooksNav').tap();
     }
     await page.locator('#page-company-books .cb-page').waitFor();
     assert.match(await page.locator('#page-company-books').innerText(),/Offline fixture/);
   }
   await checkBooks(live);
   const {bookAccess,...legacy}=grant;
   if(mode==='second'){
     assert.equal((await f.send(legacy)).status,403);
     assert.equal((await f.send({...grant,apps:['accounting','chat']})).status,403);
     assert.equal((await f.send({action:'sync.pull'})).status,403);
   }else{
     const reply=await f.send(legacy);
     assert.equal(reply.status,200);
     assert.equal(JSON.parse(Buffer.from((await reply.json()).grant.split('.')[1],'base64url')).bookAccess,undefined);
   }
   await live.close();online=false;
   const cold=await open();
   await cold.locator(ready).waitFor();
   await checkBooks(cold);
   const state=await cold.evaluate(()=>{
     const s=WFCloud.getSnapshot();
     return {bookAccess:s.currentAccount.bookAccess,offline:s.offlineVerified,live:s.authenticated,
       allowed:WFAccountAccess.appAllowed('accounting'),management:WFAccountAccess.appAllowed('management'),
       landing:WFAccountAccess.ledgerLanding(),primary:WFAccountAccess.can('finance.view'),
       opened:window.fixtureDatabases.some(db=>db.startsWith('WowFurnitureRemoteDB'))};
   });
   assert.deepEqual(state,{bookAccess:mode,offline:true,live:false,allowed:true,management:false,
     landing:mode==='second',primary:mode==='both',opened:mode==='both'});
   if(mode==='second'){
     assert.equal(await cold.locator('#page-company-books.page.active').count(),1);
     assert(!calls.some(a=>/^(sync\.|finance\.|workerPiecework\.|app\.accounting|subscription\.)/.test(a)),calls.join(','));
   }
   assert.deepEqual(errors,[]);
   f.onCheck=()=>{f.account.bookAccess=mode==='second'?'none':undefined;};
   assert.equal((await f.send(grant)).status,403,'membership changed during issuance');
   await cold.evaluate(()=>{
     const key=Object.keys(localStorage).find(k=>k.startsWith('wf_wow_member_v1:'));
     const saved=JSON.parse(localStorage.getItem(key));delete saved.bookAccess;localStorage.setItem(key,JSON.stringify(saved));
   });
   await cold.close();
   const stale=await open();
   await stale.locator('#wfAccountLoginUsername').waitFor();
   assert.equal(await stale.evaluate(()=>WFCloud.getSnapshot().currentAccount),null);
 });
});
