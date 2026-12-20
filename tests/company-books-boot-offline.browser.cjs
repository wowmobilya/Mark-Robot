'use strict';
// Exercise the real grant issuer, gateway checks, client verifier, device store,
// and accounting boot path. All identities, session clocks and data are fixtures.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {randomUUID,createHash,webcrypto}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const {permissionKeys}=require('../accounts-policy.js');
const base=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr',endpoint=origin+'/fixture-edge';

const day=86400000;
async function fixture(mode){
 let offset=0;
 const now=()=>Date.now()+offset,advance=days=>{offset+=days*day;};
 const {createHandler}=await import('../supabase/functions/wow-cloud/core.mjs');
 const {createOfflineGrantActions}=await import('../supabase/functions/wow-cloud/modules/offline-grant.mjs');
 const workspaceId=randomUUID(),sessionId=randomUUID(),companyId=randomUUID();
 const account={id:randomUUID(),name:'Fixture',username:'offline_test',role:mode==='owner'?'owner':'custom',...(mode==='owner'?{}:{bookAccess:mode}),
   permissions:mode==='second'?[]:['finance.view'],status:'active',sessionVersion:4};
 const identity={currentAccount:account,allowedApps:['accounting'],accounts:[account],revision:1,audit:[]};
 const snapshot={workspaceId,identity};
 const pair=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const signingKey=await webcrypto.subtle.exportKey('jwk',pair.privateKey),{crv,kty,x,y}=signingKey;
 const offlineGrantPin=createHash('sha256').update(JSON.stringify({crv,kty,x,y})).digest('base64url');
 const state={workspaceId,companyId,account,now,advance,snapshot,scopes:[],config:{enabled:true,productionOrigin:origin,
   endpoint,workspaceId,offlineGrantPin,publishableKey:'fixture'}};
 const origins=[origin];
 const rpc=async(action,actor)=>{
   assert.equal(action,'session.snapshot');assert.equal(actor.userId,account.id);assert.equal(actor.sessionId,sessionId);
   return structuredClone(snapshot);
 };
 const handler=createHandler({rpc,origins,auth:{getUser:async()=>({id:account.id})},
   booksScope:async()=>({restricted:['second','none'].includes(account.bookAccess)}),
   requireApp:async(_,app)=>{state.scopes.push(app);return {allowed:app===(mode==='second'?'accounting':'@files')};},
   moduleActions:createOfflineGrantActions({origins,endpoint,permissionKeys,signingKey,rpc,now,offlineSessionTimes:async()=>{
     state.onCheck?.();return {started_at:new Date(now()),last_active_at:new Date(now())};
   }})});
 const token='fixture.'+Buffer.from(JSON.stringify({session_id:sessionId})).toString('base64url')+'.fixture';
 state.send=body=>handler(new Request(endpoint,{method:'POST',headers:{origin,authorization:'Bearer '+token},body:JSON.stringify(body)}));
 return state;
}

for(const browserType of [chromium,webkit])test('signed offline accounting entry · '+browserType.name(),async t=>{
 const browser=await browserType.launch();t.after(()=>browser.close());
 for(const mode of ['second','both','owner'])await t.test(mode,async t=>{
   const f=await fixture(mode),context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:360,height:720},
     locale:'ar',serviceWorkers:'block',reducedMotion:'reduce'});
   t.after(()=>context.close());
   const calls=[],errors=[];
   let online=true,grant,issued,revoked=false;
   const box=randomUUID(),sales=new Map(),attempts=[];
   const ledger=()=>({first:mode!=='second',second:true,owner:mode==='owner',
     company:{id:f.companyId,name:'Offline fixture',logo:'',version:1,hidden:false},
     boxes:[{id:box,name:'Till',currency:'TRY',balance:sales.size?'12.25':'0.00'}],firstBoxes:[],members:[],
     entries:[...sales.values()],writeSecond:true,transfer:false});
   await context.route('**/*',async route=>{
     const req=route.request(),url=new URL(req.url());
     if(url.protocol==='blob:')return route.continue();
     if(url.origin!==origin)return route.abort();
     if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify(f.config)});
     if(req.method()==='POST'){
       const body=req.postDataJSON(),{action}=body;calls.push(action);
       if(!online)return route.abort('internetdisconnected');
       const ok=data=>route.fulfill({json:{ok:true,...data}});
       if(revoked)return route.fulfill({status:401,json:{ok:false,error:{code:'SESSION_REVOKED'}}});
       if(action==='offline.memberGrant'){
         grant=body;
         const response=await f.send(body);
         issued=await response.json();return route.fulfill({status:response.status,json:issued});
       }
       if(['auth.signIn','auth.refresh','session.snapshot','session.touch'].includes(action))return ok({...f.snapshot,
         session:{access_token:'fixture',refresh_token:'fixture',expires_at:f.now()/1000+3600}});
       if(action==='books.read')return ok(ledger());
       if(action==='books.sale'){
         attempts.push(body);
         sales.set(body.commandId,{id:body.commandId,operationId:body.commandId,box:body.box,
           amount:body.amount,currency:'TRY',kind:'sale',day:body.day,note:body.note});
         return ok(ledger());
       }
       if(action==='books.badge'||action==='books.alerts')return ok({companyId:f.companyId,name:'Offline fixture',unread:0,latest:'0',muted:false,items:[]});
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
     await page.addInitScript(({on,offset})=>{
       const real=Date.now;Date.now=()=>real()+offset;window.fixtureOnline=on;
       localStorage.setItem('wf_lang','ar');
       Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>window.fixtureOnline});
       const open=indexedDB.open.bind(indexedDB);
       window.fixtureDatabases=[];
       indexedDB.open=(name,...rest)=>{window.fixtureDatabases.push(name);return open(name,...rest);};
     },{on:online,offset:f.now()-Date.now()});
     await page.goto(origin+'/accounting/?wf-cloud='+(mode==='owner'?'owner':'employee')+'&workspace='+f.workspaceId,{waitUntil:'domcontentloaded'});
     return page;
   }
   const ready='html[data-wf-account-state=ready]:not(.wf-booting)';
   async function signIn(){
     const page=await open();
     await page.locator('#wfAccountLoginUsername').fill(f.account.username);
     await page.locator('#wfAccountLoginPassword').fill('fixture');
     await page.locator('#wfAccountLoginForm [type=submit]').tap();
     await page.locator(ready).waitFor();
     return page;
   }
   const live=await signIn();
   assert.equal(grant?.accountingOffline,true);
   const decode=token=>JSON.parse(Buffer.from(token.split('.')[1],'base64url'));
   const timed=decode(issued.grant),durable=decode(issued.accountingGrant);
   assert.equal(timed.v,2);assert.ok(timed.exp>timed.iat);
   assert.deepEqual(durable,{...timed,v:3,purpose:'accounting-saved-copies',exp:null});
   assert.equal(grant?.bookAccess,mode==='owner'?undefined:mode);assert.deepEqual(grant.apps,['accounting']);
   assert.deepEqual(f.scopes,[mode==='second'?'accounting':'@files']);
   async function checkBooks(page){
     if(mode==='owner'){
       await page.locator('#page-dashboard .wf-books-launch').tap();
     }else if(mode==='both'){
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
   }else if(mode==='both'){
     // Durable enrollment binds the requested company scope to the proof.
     assert.equal((await f.send(legacy)).status,403);
   }
   if(mode!=='owner'){
     f.onCheck=()=>{f.account.bookAccess=mode==='second'?'none':undefined;};
     assert.equal((await f.send(grant)).status,403,'membership changed during issuance');
     f.account.bookAccess=mode;f.onCheck=null;
   }
   await live.close();online=false;f.advance(400);
   const cold=await open();
   await cold.locator(ready).waitFor();
   await checkBooks(cold);
   const state=await cold.evaluate(()=>{
     const s=WFCloud.getSnapshot();
     return {bookAccess:s.currentAccount.bookAccess,offline:s.offlineVerified,live:s.authenticated,accounting:s.offlineAccounting,end:s.offlineExpiresAt,
       allowed:WFAccountAccess.appAllowed('accounting'),management:WFAccountAccess.appAllowed('management'),
       landing:WFAccountAccess.ledgerLanding(),primary:WFAccountAccess.can('finance.view'),
       opened:window.fixtureDatabases.some(db=>db.startsWith('WowFurnitureRemoteDB'))};
   });
   assert.deepEqual(state,{bookAccess:mode==='owner'?undefined:mode,offline:true,live:false,accounting:true,end:null,allowed:true,management:false,
     landing:mode==='second',primary:mode!=='second',opened:mode!=='second'});
   if(mode==='second'){
     assert.equal(await cold.locator('#page-company-books.page.active').count(),1);
     assert(!calls.some(a=>/^(sync\.|finance\.|workerPiecework\.|app\.accounting|subscription\.)/.test(a)),calls.join(','));
   }

   const submit=async page=>{
     const tap=k=>page.locator('#page-company-books [data-cb='+k+']').tap();
     await tap('sale');await page.locator('#page-company-books [name=amount]').fill('12.25');
     await page.locator('#page-company-books [name=note]').fill('Durable test');
     await tap('review');await tap('confirm');
     await page.locator('.cb-page[data-stage=home] .cb-row').filter({hasText:'Durable test'}).waitFor();
   };
   await submit(cold);await cold.close();f.advance(1);
   let reopened=await open();
   await reopened.locator(ready).waitFor();await checkBooks(reopened);
   await reopened.locator('.cb-row').filter({hasText:'Durable test'}).waitFor();
   assert.equal(attempts.length,0);
   assert.equal(await reopened.evaluate(()=>WFCloud.getSnapshot().offlineAccounting),true);
   online=true;revoked=mode==='second';
   await reopened.evaluate(()=>{window.fixtureOnline=true;window.dispatchEvent(new Event('online'));});
   if(revoked){
     await reopened.locator('#wfAccountLoginUsername').waitFor();
     assert.equal(await reopened.evaluate(()=>WFCloud.getSnapshot().currentAccount),null);
     assert.equal(calls.filter(a=>a==='books.sale').length,0);
     assert.equal(sales.size,0);
     // An authorized login by the same employee can recover the retained
     // journal after a session was refused and the application closed.
     await reopened.close();revoked=false;
     reopened=await signIn();await checkBooks(reopened);
   }
   await reopened.waitForFunction(()=>WFCloud.getSnapshot().authenticated);
   await reopened.locator('.cb-sync[data-state=synced]').waitFor();
   assert.equal(sales.size,1);
   assert.equal(attempts.length,1);
   assert.equal(attempts[0].expectedCompanyId,f.companyId);
   assert.equal(attempts[0].expectedSessionVersion,4);
   assert.equal(attempts[0].box,box);
   assert.equal(attempts[0].amount,'12.25');
   assert.deepEqual(errors,[]);
   if(mode==='both'){
     await reopened.evaluate(()=>{
       const key=Object.keys(localStorage).find(k=>k.startsWith('wf_wow_member_v1:'));
       const saved=JSON.parse(localStorage.getItem(key));delete saved.bookAccess;localStorage.setItem(key,JSON.stringify(saved));
     });
     await reopened.close();online=false;
     const stale=await open();
     await stale.locator('#wfAccountLoginUsername').waitFor();
     assert.equal(await stale.evaluate(()=>WFCloud.getSnapshot().currentAccount),null);
   }
 });
});
