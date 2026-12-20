'use strict';

// No live network. Dispatch the accounting page's commands through the shipped
// gateway and SQL, with a provider test database and disposable identities.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID:uuid,createHash,webcrypto}=require('node:crypto');
const path=require('node:path'),fs=require('node:fs/promises');
const {setTimeout:delay}=require('node:timers/promises');
const {chromium,webkit}=require('playwright');
const base=path.resolve(__dirname,'..');
async function until(fn,description,timeout=15000){
 const deadline=Date.now()+timeout;
 do{if(await fn())return;await delay(80);}while(Date.now()<deadline);
 assert.fail(description);
}
async function accounts(db,engine,now){
 const {createBookActions}=await import('../supabase/functions/wow-cloud/modules/company-books.mjs');
 const {createOfflineGrantActions}=await import('../supabase/functions/wow-cloud/modules/offline-grant.mjs');
 const {permissionKeys}=require('../accounts-policy.js');
 const origin='https://books.fixture.invalid',endpoint=origin+'/fixture';
 const pair=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const signingKey=await webcrypto.subtle.exportKey('jwk',pair.privateKey);
 const {crv,kty,x,y}=signingKey;
 const pin=createHash('sha256').update(JSON.stringify({crv,kty,x,y})).digest('base64url');
 const config={origin,endpoint,permissionKeys,pin,accountingOffline:true};
 const continuations=new Map();
 const q=async(sql,...args)=>(await db.query(sql,args)).rows[0];
 const gateway=createBookActions({moduleRpc:async(fn,action,data)=>{
   assert.ok(['wow_books_service','wow_book_alerts_service'].includes(fn));
   return (await q('select public.'+fn+'($1,$2::jsonb) as v',action,JSON.stringify(data))).v;
 }});
 async function login(userId){
  const sessionId=uuid();
  await q('insert into auth.sessions(id,user_id) values($1,$2)',sessionId,userId);
  await q('insert into wow_sessions(session_id,account_id,session_version) select $1,id,session_version from wow_accounts where id=$2',sessionId,userId);
  const session=async()=>(await q('select public.wow_identity($1,public.wow_actor($1,$2)) as record',userId,sessionId)).record;
  const record=await session();
  const {workspaceId,identity:{currentAccount}}=record,{sessionVersion}=currentAccount;
  const actor={userId,sessionId};
  const allowedApps=record.identity.allowedApps;
  const allowed=['mark','chat','showroom','accounting'].filter(k=>allowedApps.includes(k)&&!record.identity.restrictedApps?.includes(k));
  if(allowed.length<4)currentAccount.offlineApps=allowed;
  if(!continuations.has(userId))continuations.set(userId,uuid());
  const binding={workspace:workspaceId,user:userId,serverEpoch:sessionVersion,role:currentAccount.role,
   continuationId:continuations.get(userId),bookAccess:currentAccount.bookAccess};
  const issue=createOfflineGrantActions({rpc:session,origins:[origin],endpoint,permissionKeys,signingKey,
    now,offlineSessionTimes:async()=>({started_at:new Date(now()),last_active_at:new Date(now())})})['offline.memberGrant'];
  const sign=body=>issue({actor,body,request:new Request(endpoint,{headers:{origin}})});
  const dispatch=(action,fields={})=>gateway[action]({actor,body:{action,expectedSessionVersion:sessionVersion,...fields}});
  const save=(key,fields={})=>dispatch('books.'+key,{commandId:uuid(),...fields});
  return {snapshot:{currentAccount,userId,workspaceId,sessionVersion,mode:'remote',allowedApps,lastVerifiedAt:now()},dispatch,save,binding,config,sign};
 }
 async function person(workspace,role){
  const uid=uuid(),email=uid+'@fixture.invalid',name=role+'_'+engine+'_'+uid.slice(0,8);
  await q('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',uid,email);
  await q("insert into wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,'{finance.view,finance.edit}')",uid,workspace,email,name,role);
  return uid;
 }
 async function setup(name){
  const workspace=uuid();await q("insert into wow_workspaces(id,name) values($1,$2)",workspace,'Main '+workspace.slice(0,8));
  const owner=await login(await person(workspace,'owner'));
  await owner.save('create',{name,hidden:false});
  return owner;
 }
 const owner=await setup('WOW SEHPA'),outside=await setup('Unrelated');
 const workspace=owner.snapshot.workspaceId;
 const uid=await person(workspace,'custom');
 async function grant(access){
  const {members}=await owner.dispatch('books.read');
  const version=members.find(m=>m.id===uid).version;
  await owner.save('grant',{accountId:uid,access,writeSecond:access==='second',transfer:false,version});
 }
 await grant('second');
 return {owner,outside,worker:await login(uid),login,grant,
   primary:()=>q('select count(*)::int n,round(sum(amount),2)::text balance from wow_fin.cash where workspace=$1',workspace),
   events:()=>q('select count(*)::int n from wow_books.alert_events where workspace=$1',workspace)};
}
async function exercise(db,engine){
 let offset=0;
 const now=()=>Date.now()+offset;
 const advance=()=>{offset+=400*86400000;};
 const {owner,outside,worker,login,grant,primary,events}=await accounts(db,engine.name(),now);
 const real=()=>owner.dispatch('books.read');
 const browser=await engine.launch(),errors=[],writes=[],calls=[];
 let drop='',dropped=null,page;
 const context=await browser.newContext({isMobile:true,hasTouch:true,locale:'ar',reducedMotion:'reduce',
   serviceWorkers:'block',viewport:{width:engine===webkit?320:390,height:760}});
 await context.route('**/*',route=>route.request().url()==='https://books.fixture.invalid/'?
  route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl" data-wf-account-state="ready" data-mark-app="accounting"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:12px;font-family:Arial}</style><body><main id="mainContent"><div id="page-dashboard" class="page active"><div id="mkWork"><div class="mk-brief"></div></div></div></main></body></html>'}):route.abort());
 async function boot(actor,online=true){
  const p=await context.newPage();
  await p.addInitScript(offset=>{const real=Date.now;Date.now=()=>real()+offset;},offset);
  p.on('pageerror',err=>errors.push(err.message));p.setDefaultTimeout(7000);
  await p.exposeFunction('fixtureSend',async(action,data)=>{
   calls.push(action);
   if(data.expectedSessionVersion!==actor.snapshot.sessionVersion)errors.push('epoch');
   if(data.commandId)writes.push({action,data,user:actor.snapshot.userId});
   try{
    const reply=await actor.dispatch(action,data);
    if(action===drop){drop='';dropped=data.commandId;return {code:'NETWORK',status:0};}
    return {reply};
   }catch(error){
    const code=error.message;
    return {code,status:/ACCESS|REVOKED/.test(code)?403:code==='CONFLICT'?409:422};
   }
  });
  await p.goto('https://books.fixture.invalid/');
  await p.exposeFunction('grant',actor.sign);
  for(const f of ['modules/platform/offline/store.js','modules/platform/offline/grant.js'])await p.addScriptTag({path:path.join(base,f)});
  await p.evaluate(async({snapshot,online,config,binding})=>{
    window.WFBusinessApp='accounting';
    window.fixtureOnline=online;
    Object.defineProperty(navigator,'onLine',{get:()=>window.fixtureOnline});
    const copies=WFOfflineOwnerGrant.remoteCopies({store:WFModuleStore.create(),config});
    if(online)await copies.enroll(binding,snapshot.currentAccount,snapshot.lastVerifiedAt,data=>window.grant(data),()=>{});
    window.retireGrant=()=>copies.retire(binding);
    const grant=await copies.read(binding,()=>{});
    if(!grant)throw Error('Missing signed offline grant');
    if(!online&&(grant.claims.v!==3||grant.claims.exp!==null))throw Error('No durable accounting grant');
    const offline={authenticated:false,offlineVerified:true,connection:'offline',
     offlineAccounting:grant.claims.v===3,offlineExpiresAt:grant.claims.exp===null?null:grant.claims.exp*1000,
     currentAccount:grant.account,grantSeal:grant.seal};
    const service={
     getConfig:()=>config,
     getSnapshot:()=>({...snapshot,...(window.fixtureOnline?{authenticated:true,connection:'online'}:offline)}),
     request:async(action,data,options)=>{
      options?.assertAuthorized?.();
      if(!window.fixtureOnline)throw Object.assign(Error('NETWORK'),{code:'NETWORK',status:0});
      const result=await window.fixtureSend(action,data);
      if(!result.reply)throw Object.assign(Error(result.code),result);
      return result.reply;
     }
    };
    window.WFAccountAccess={service,isRemote:()=>true,appAllowed:key=>key==='accounting',
      isRevalidating:()=>false,whenRevalidated:async()=>{},refresh:async()=>service.getSnapshot()};
  },{snapshot:actor.snapshot,online,config:actor.config,binding:actor.binding});
  for(const f of ['ui-identity.css','modules/finance/styles.css','modules/finance/company-books.css','modules/finance/company-switch.css'])await p.addStyleTag({path:path.join(base,f)});
  for(const f of ['mark-section-icons.js','ui-navigation-motion.js','modules/finance/core.js','modules/finance/company-books.js','modules/finance/company-books-offline.js','modules/finance/company-switch.js'])await p.addScriptTag({path:path.join(base,f)});
  return p;
 }
 const open=async(p,actor=owner)=>{
  if(actor.snapshot.currentAccount.bookAccess==='second')await p.evaluate(()=>WOWBookSwitch.standalone());
  else await p.locator('.wf-books-launch').tap();
  await p.locator('.cb-page[data-stage=home]').waitFor();
 };
 const network=(p,on)=>p.evaluate(online=>{
   window.fixtureOnline=online;
   for(const name of [online?'online':'offline','wf-cloud-session-change','wf-account-access-change','pageshow']){
    window.dispatchEvent(new CustomEvent(name,{detail:WFAccountAccess.service.getSnapshot()}));
   }
 },on);
 const tap=key=>page.locator('[data-cb='+key+']').tap();
 const field=key=>page.locator('[name='+key+']');
 const submit=async(action,value,memo)=>{
  await tap(action);
  if(action==='box')await field('name').fill(value);
  else{
   await field('amount').fill(value);await field('note').fill(memo);
   if(action==='transfer')await field('toBox').selectOption('first/main:TRY');
  }
  await tap('review');await tap('confirm');
  await page.locator('.cb-page[data-stage=home]').waitFor();
 };
 const shot=async suffix=>{
  assert.equal(await page.locator('#page-company-books').evaluate(a=>a.scrollWidth<=a.clientWidth+1),true);
  if(process.env.BOOK_SHOTS)await page.screenshot({path:path.join(process.env.BOOK_SHOTS,'offline-'+engine.name()+'-'+suffix+'.png')});
 };
 try{
  const wrong=(await outside.dispatch('books.read')).company.id;
  await assert.rejects(owner.save('box',{name:'Wrong',currency:'TRY',expectedCompanyId:wrong}),/ACCESS_DENIED/);
  await assert.rejects(owner.dispatch('books.mute',{muted:true,expectedCompanyId:wrong}),/ACCESS_DENIED/);
  assert.equal((await owner.dispatch('books.badge')).muted,false);
  page=await boot(owner);await open(page);await page.locator('.cb-count').waitFor();
  await network(page,false);
  const name='صندوق المبيعات';
  await submit('box',name);await submit('sale','١٢٠٠٫٥٠','Sale 1');await submit('purchase','125.25','Purchase 1');
  await submit('transfer','200.25','Transfer 1');
  assert.equal((await real()).boxes.length,0);
  assert.equal(writes.length,0);
  const balance=p=>p.locator('.cb-balance .cb-value');
  assert.match(await balance(page).innerText(),/875 TRY/);
  await shot('pending');await page.close();

  // A co-worker and the owner of a different workspace on this same device
  // must never see or upload a different person's local work.
  for(const other of [outside,worker]){
   page=await boot(other);await open(page,other);
   assert.doesNotMatch(await page.locator('.cb-page').innerText(),/صندوق المبيعات|Sale 1/);
   assert.equal(writes.length,0);
   await page.close();
  }
  assert.equal((await outside.dispatch('books.read')).boxes.length,0);
  // Close and reopen offline under the original grant. Return to the primary
  // view before reconnecting. The queue still has to be uploaded.
  advance();
  page=await boot(owner,false);await open(page);
  assert.match(await balance(page).innerText(),/875 TRY/);
  assert.equal(await page.locator('.cb-list .cb-row').count(),3);
  await tap('first');await page.locator('.wf-books-launch').waitFor();
  const beforeReplay=calls.length;
  drop='books.box';await network(page,true);
  await until(()=>dropped,'No automatic replay while in the primary company');
  assert.ok(calls.slice(beforeReplay,calls.lastIndexOf('books.box')).includes('books.read'));
  assert.equal((await real()).boxes.length,1);
  const boxId=dropped;
  await page.close();
  // A new session for the same active identity can reconcile an acknowledged
  // server insert whose HTTP response was lost. No retry gets a fresh UUID.
  const resumed=await login(owner.snapshot.userId);
  drop='books.sale';dropped=null;
  page=await boot(resumed,false);await open(page);
  await network(page,true);
  await until(()=>dropped,'Dependent sale did not resume');
  const saleId=dropped;
  assert.equal((await real()).entries.filter(e=>e.operationId===saleId).length,1);
  await page.close();
  page=await boot(resumed,false);await open(page);
  assert.match(await balance(page).innerText(),/875 TRY/);
  await Promise.all([network(page,true),network(page,true)]);
  await until(async()=> (await real()).entries.length===3,'Missing queued transaction');
  const after=await real();
  assert.equal(after.boxes.length,1);assert.equal(after.boxes[0].balance,'875.00');
  assert.equal(after.firstBoxes.find(b=>b.id==='main:TRY').balance,'200.25');
  assert.deepEqual(await primary(),{n:1,balance:'200.25'});
  assert.equal((await events()).n,5);
  assert.equal(new Set(writes.map(w=>w.data.commandId)).size,4);
  assert.ok(writes.filter(w=>w.data.commandId===boxId).length>=2);
  for(const w of writes){
    assert.equal(w.user,owner.snapshot.userId);
    assert.equal(w.data.expectedCompanyId,after.company.id);
    if(w.action==='books.sale')assert.equal(w.data.commandId,saleId);
    if(w.action!=='books.box')assert.equal(w.data.box||w.data.fromBox,after.boxes[0].id);
  }
  await page.locator('.cb-count').filter({hasText:'5'}).waitFor();
  assert.match(await balance(page).innerText(),/875 TRY/);
  await page.locator('.cb-sync[data-state=synced]').waitFor();
  await shot('synced');
  await tap('alerts');await page.locator('.cb-event').nth(4).waitFor();await page.close();

  // Inbox and preferences are per account. A read marker applies only to
  // the visible events, even if another transaction posts while offline.
  page=await boot(resumed,false);await open(page);
  await tap('alerts');await page.locator('.cb-event').nth(4).waitFor();
  await tap('mute');await page.locator('[data-cb=mute]').filter({hasText:'تشغيل'}).waitFor();
  await tap('seen');await page.locator('.cb-unread').first().waitFor({state:'detached'});
  await tap('back');await submit('purchase','875','Pending expense');
  assert.equal((await owner.dispatch('books.badge')).unread,5);
  const expense={box:after.boxes[0].id,day:after.entries[0].day,amount:'500',note:'Other device'};
  await owner.save('purchase',expense);
  await network(page,true);
  await page.locator('.cb-issue').filter({hasText:'Pending expense'}).waitFor();
  await page.locator('.cb-sync[data-state=review]').waitFor();
  await until(async()=>/375 TRY/.test(await balance(page).innerText()),'Missing confirmed remote spend');
  assert.equal((await owner.dispatch('books.badge')).unread,1);
  assert.equal((await owner.dispatch('books.badge')).muted,true);
  assert.equal((await worker.dispatch('books.badge')).muted,false);
  await shot('review');await page.close();
  page=await boot(resumed,false);await open(page);
  await page.locator('.cb-issue').filter({hasText:'Pending expense'}).waitFor();
  await tap('discard');await tap('cancel');
  assert.equal(await page.locator('.cb-issue').count(),1);
  await owner.save('sale',{...expense,note:'Additional funds',amount:'600'});
  await network(page,true);
  await tap('syncNow');await page.locator('.cb-sync[data-state=synced]').waitFor();
  const reconciled=await real();
  assert.equal(reconciled.boxes[0].balance,'100.00');
  assert.equal(reconciled.entries.filter(e=>e.note==='Pending expense').length,1);
  assert.equal(new Set(writes.filter(w=>w.data.note==='Pending expense').map(w=>w.data.commandId)).size,1);
  assert.deepEqual(await primary(),{n:1,balance:'200.25'});
  await page.close();
  page=await boot(worker);await open(page,worker);
  assert.equal(await page.locator('[data-cb=transfer],[data-cb=trade],[data-cb=first]').count(),0);
  assert.doesNotMatch(await page.locator('.cb-page').innerText(),/Transfer 1/);
  await network(page,false);await submit('sale','1.50','Private pending');
  await page.close();
  advance();
  page=await boot(worker,false);await open(page,worker);
  assert.match(await page.locator('.cb-page').innerText(),/Private pending/);
  await grant('none');
  const before=calls.length;await network(page,true);
  await until(()=>calls.length>before,'Missing authorization check after reconnection');
  await page.locator('.cb-balance').first().waitFor({state:'detached'});
  // A rejected badge refresh can revoke access before the ledger preflight.
  assert.ok(calls.slice(before).every(a=>a==='books.badge'||a==='books.read'));
  assert.equal(calls.slice(before).includes('books.sale'),false,'Revoked employee submitted a pending sale');
  assert.equal((await real()).entries.length,6);
  assert.equal((await events()).n,8);
  await page.close();

  // A retired device grant removes the saved projection. A newly authenticated
  // session with the exact same rights must restore its journal safely, even
  // if the first command is a notification preference with no ledger receipt.
  page=await boot(resumed);await open(page);
  await page.locator('.cb-count').waitFor();
  await network(page,false);await tap('alerts');
  await tap('mute');await page.locator('.cb-inbox[aria-busy=false]').waitFor();
  await tap('back');await submit('sale','1.25','Recovered');
  assert.equal(await page.evaluate(()=>window.retireGrant()),true);
  await page.close();
  const renewed=await login(owner.snapshot.userId);
  page=await boot(renewed);await open(page);
  await page.locator('.cb-sync[data-state=synced]').waitFor();
  assert.equal((await owner.dispatch('books.badge')).muted,false);
  assert.equal((await real()).boxes[0].balance,'101.25');
  assert.equal((await events()).n,9);
  assert.deepEqual(errors,[]);
 }catch(error){
  console.error(engine.name(),calls.slice(-15),errors,await page?.locator('body').innerText({timeout:800}).catch(()=>'closed'));
  throw error;
 }finally{await browser.close();}
}
module.exports=exercise;
if(require.main===module)test('Offline books through real gateway and provider SQL',async t=>{
 const {createProviderTestDatabase}=await import('../supabase/testing/provider-fixtures.mjs');
 const db=await createProviderTestDatabase();t.after(()=>db.close());
 for(const file of require('../supabase/release.json').migrations.slice(1))await db.exec(await fs.readFile(path.join(base,'supabase',file),'utf8'));
 await db.exec(await fs.readFile(path.join(base,'supabase/modules/company-books-offline.sql'),'utf8'));
 for(const engine of [chromium,webkit])await t.test(engine.name(),()=>exercise(db,engine));
});
