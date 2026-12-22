'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const packageDir=path.resolve(__dirname,'..');
const initial='جهز بروفرمة لأحمد فيها ٢ طاولة بسعر ٥٠ دولار و٣ كرسي بسعر ٢٠ دولار وابعثها بعد ما أكدلك';
const send='[data-quote="send"]';
const spoken='أكد إرسال البروفرما';
async function fixture(t,{engine=chromium,width=360,dark=false}={}){
 const browser=await engine.launch();t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width,height:755},locale:'ar',isMobile:true,hasTouch:true,
   reducedMotion:dark?'reduce':'no-preference',colorScheme:dark?'dark':'light',serviceWorkers:'block'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 p.setDefaultTimeout(6000);
 await p.route('**/*',r=>r.request().url()==='https://quote.test/'?r.fulfill({contentType:'text/html',
  body:'<!doctype html><html data-wow-edition="management" dir="rtl" lang="ar" data-theme="'+(dark?'dark':'light')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body><dialog id="wowOwnerGuide" class="ms-dialog mg-window"><button class="ms-close">×</button><div class="mg-host"></div></dialog></body></html>'}):r.abort());
 await p.goto('https://quote.test/');
 for(const file of ['ui-identity.css','management/dashboard.css','platform/dashboard.css','platform/admin-controls.css','platform/assistant/panel.css','platform/assistant/guide-call.css','management/robot-drafts.css'])await p.addStyleTag({path:path.join(packageDir,file)});
 await p.evaluate(()=>window.WFAndroidEdition={management:true});
 for(const file of ['management/robot-drafts.js','product-cost-core.js','management/robot-speech.js','management/robot-ledger.js','management/robot-actions.js','platform/assistant/guide-call.js'])await p.addScriptTag({path:path.join(packageDir,file)});
 await p.evaluate(()=>{
  const id=n=>'bbb00000-0000-4000-8000-00000000000'+n;
  const person=(i,name,username,role='customer')=>({id:id(i),role,name,username,status:'active',permissions:['chat.view']});
  const owner=person(1,'مالك','owner','owner'),workspaceId=id(5);
  const fixture=window.f={commands:[],calls:[],users:[owner,person(2,'أحمد','ahmed'),person(3,'أحمد','staff','custom')],
   active:true,uid:workspaceId,granted:true,asks:[],accepted:new Set(),tts:[],listens:[]};
  const live=()=>f.active;
  const allowed=()=>f.granted&&live()&&!document.hidden;
  const client={getSnapshot:()=>({workspaceId,currentAccount:owner,accounts:f.users}),
   request:async(action,payload,options={})=>{
    options.assertAuthorized?.();
    if(!allowed())throw Error('NOT_ALLOWED');
    f.calls.push({action,payload});
    if(action==='session.snapshot'){
     if(f.delay)await new Promise(res=>f.release=res);
     return {workspaceId:f.uid,identity:{currentAccount:owner,accounts:f.remote||f.users}};
    }
    if(action==='chat.people'&&f.pages&&!payload.offset)return {people:Array.from({length:100},()=>({id:id(8),username:'similar',owner:false}))};
    if(action==='chat.people')return {people:f.users.map(a=>({...a,owner:a.role==='owner',name:'Chat nickname',role:undefined}))};
    if(action==='chat.direct')return {roomId:id(6)};
    if(action==='chat.send'){
     if(f.beforeWrite)await new Promise(res=>f.go=res);
     if(typeof options==='function')options();
     f.accepted.add(payload.requestId);
     if(f.fail)return {queued:true,id:'0'};
     return {id:'987',ok:true};
    }
    throw Error('UNEXPECTED');
   }};
  window.WowRobotCalls={postMessage(){}};
  window.MarkAdminVoice={postMessage(value){
   const cmd=JSON.parse(value);f.commands.push(cmd);
   if(cmd.action==='listen')f.listens.push(cmd.requestId);
   if(cmd.action==='speakLocal'){f.tts.push(cmd.text);queueMicrotask(()=>f.reply('spoken',{},cmd.requestId));}
  }};
  f.reply=(type,extra={},requestId=f.commands.at(-1).requestId)=>MarkAdminVoice.onmessage({data:JSON.stringify({requestId,type,...extra})});
  document.querySelector('dialog').showModal();
  const channel={allowed,customers:WOWRobotDrafts.customerDirectory(client,workspaceId,owner.id,allowed),request:client.request};
  f.posts=[];f.reads=[];f.company='شركة الاختبار';f.transactions=0;
  const company={id:78,name:'أحمد',type:'internal_retail',city:'Van'};
  const model={id:'17',name:'طاولة',cbm:.12,packets:3};
  const inventory={customers:[company],resources:[{id:id(7),name:'خالد',kind:'vendor',active:true}],
    boxes:['المعرض','المصنع'].map((k,i)=>({id:id(i+8),currency:'USD',name:'صندوق '+k,active:true})),
    statement:[{day:'2026-01-01',currency:'USD',balance:'26.70',inflow:'26.70',outflow:'0',description:'صندوق المعرض'}],
    invoices:[{companyId:78,status:'pending',remaining:'53.80',currency:'USD'}]};
  const rows=[['companies',company],['products',model]].map(([store,value])=>({store,value,id:value.id,revision:1,deleted:false}));
  const finance={
    can:()=>allowed(),getSnapshot:()=>({currentAccount:owner,workspaceId:f.uid,authenticated:true,allowedApps:['accounting','showroom']}),
    async request(action,b,options){
      options.assertAuthorized();
      f.reads.push(action+' '+(b.tab||''));
      if(action==='session.snapshot')return {workspaceId:f.uid,identity:finance.getSnapshot()};
      if(action==='books.read')return {owner:true,first:true,firstName:f.company};
      if(action==='finance.list')return {items:inventory[b.tab].slice(b.offset,b.offset+b.limit),more:false};
      if(action==='gallery.snapshot')return {items:[{productId:model.id,name:model.name,hasImage:false}],hasMore:false};
      if(action==='sync.inspect')return {ok:true,changes:b.records.map(k=>rows.find(r=>r.store===k.store&&r.id===k.id)||{...k,revision:0,deleted:true})};
      if(!['sync.push','finance.transfer','finance.transaction'].includes(action))throw Error('unexpected');
      options.assertAuthorized();
      f.posts.push({action,b});
      if(f.lose)throw Error('lost receipt');
      if(action==='sync.push')return {ok:true,batchId:b.batchId,changes:b.operations.map(o=>({...o,revision:1,deleted:false}))};
      return {id:b.commandId,received:b.amount};
    }
  };
  channel.ledger={client:finance,workspaceId,ownerId:owner.id,allowed};
  f.handle=WFMarkGuide.mount({host:document.querySelector('.mg-host'),language:'ar',mode:'owner',active:live,
    delivery:channel,preferenceScope:workspaceId+'.'+owner.id,ask:async params=>{f.asks.push(params);return {answer:'جواب'};}});
  f.hide=v=>{Object.defineProperty(document,'hidden',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'));};
 });
 return p;
}
async function type(p,s){const input=p.locator('.mg-input');await input.fill(s);await input.press('Enter');}
async function listen(p){
 await p.waitForFunction(()=>f.listens.length>0);
 await p.evaluate(()=>f.reply('listening',{},f.listens[0]));
}
async function say(p,text){
 await listen(p);
 await p.evaluate(text=>f.reply('transcript',{text},f.listens.shift()),text);
}
async function call(p){
 await p.locator('[data-guide=call]').tap();
 await p.evaluate(()=>f.reply('begun',{background:true,speakLocal:true}));
}
const sent=p=>p.evaluate(()=>f.calls.filter(c=>c.action==='chat.send').map(c=>c.payload));
for(const engine of [chromium,webkit])test('Owner quote correction, fixed-point totals and confirmed delivery in '+engine.name(),async t=>{
 const p=await fixture(t,{engine,width:engine===webkit?320:390,dark:engine===webkit});
 await type(p,initial);
 await p.locator(send).waitFor();
 assert.equal(await p.locator('.mg-quote .mg-draft-total').innerText(),'160.00 USD');
 assert.match(await p.locator('.mg-quote [data-quote=recipient]').innerText(),/ahmed/);
 assert.equal(await p.evaluate(()=>f.calls.length),0);
 await type(p,'السطر الثاني السعر ٢٥');
 assert.equal(await p.locator('.mg-quote .mg-draft-total').innerText(),'175.00 USD');
 await type(p,spoken);
 assert.deepEqual(await sent(p),[]);
 await p.locator(send).waitFor();
 assert(await p.locator('.mg-stage').evaluate(s=>s.scrollWidth<=s.clientWidth+1));
 if(process.env.QUOTE_PROOFS)await p.screenshot({animations:'disabled',path:path.join(process.env.QUOTE_PROOFS,'quote-'+engine.name()+'.png')});
 await p.locator(send).tap();
 await p.locator('.mg-answer').waitFor();
 const out=await sent(p);
 assert.equal(out.length,1);assert.match(out[0].text,/175\.00 USD/);
 assert(!out[0].text.includes('أكدلك'));
 assert.equal(await p.evaluate(()=>f.calls.find(c=>c.action==='chat.direct').payload.targetId.endsWith('2')),true);
 assert.equal(await p.evaluate(()=>f.asks.length),0);
});
test('Background call fills missing fields, foreground voice confirmation is fresh, call continues then hangs up',async t=>{
 const p=await fixture(t);
 await call(p);
 await say(p,'جهز بروفرمة لزبون أحمد');
 assert.equal(await p.locator(send).count(),0);
 await p.evaluate(()=>f.hide(true));
 await say(p,'طاولة عدد ٢ بسعر ١٠٠ دولار');
 await say(p,spoken);
 assert.deepEqual(await sent(p),[]);
 assert.equal(await p.evaluate(()=>f.handle.allowBackground()),true);
 await listen(p);
 await p.evaluate(()=>f.hide(false));
 await p.locator(send).waitFor();
 await say(p,spoken); // listening turn began while hidden
 assert.deepEqual(await sent(p),[]);
 await say(p,spoken);
 await p.locator('.mg-answer').waitFor();
 assert.equal((await sent(p)).length,1);
 assert(await p.evaluate(()=>f.tts.length>=2&&!f.tts.some(s=>s.includes('أكّد إرسال البروفرما'))));
 await say(p,'سكّر');assert.equal(await p.evaluate(()=>f.handle.allowBackground()),false);
 assert.equal(await p.evaluate(()=>f.asks.length),0);
});
test('Identical names require an account selection; retry uses the same token and a third submission cannot duplicate',async t=>{
 const p=await fixture(t);
 await p.evaluate(()=>{f.users.push({...f.users[1],id:f.users[1].id.slice(0,-1)+'4',username:'other'});f.fail=true;});
 await type(p,initial);
 assert.equal(await p.locator('.mg-destination').count(),2);
 assert.equal(await p.locator(send).count(),0);
 await type(p,'اختر الثاني');await p.locator(send).tap();
 await p.locator('[data-quote=retry]').waitFor();assert.equal(await p.locator('.mg-answer').count(),0);
 await p.evaluate(()=>f.fail=false);
 await p.locator('[data-quote=retry]').tap();await p.locator('.mg-destination').last().tap();
 await p.locator(send).tap();await p.locator('.mg-answer').waitFor();
 const out=await sent(p);assert.equal(out.length,2);assert.deepEqual(out[0],out[1]);
 assert.equal(await p.evaluate(()=>f.calls.find(c=>c.action==='chat.direct').payload.targetId.endsWith('4')),true);
 await type(p,initial);await p.locator('.mg-destination').last().tap();await p.locator(send).tap();
 await p.locator('.mg-quote').waitFor({state:'detached'});
 assert.equal((await sent(p)).length,2);
 assert.equal(await p.evaluate(()=>f.accepted.size),1);
});
test('Workspace mismatch, stale recipient, lost access, hidden during verification and delayed callbacks cannot deliver',async t=>{
 const p=await fixture(t);
 await type(p,initial);
 await p.evaluate(()=>{f.right=f.uid;f.uid='changed'});
 await p.locator(send).tap();await p.locator('[data-quote=retry]').waitFor();
 await p.evaluate(()=>{f.uid=f.right;f.remote=f.users.map(v=>({...v,status:v.role==='customer'?'disabled':'active'}));});
 await p.locator('[data-quote=retry]').tap();
 await p.waitForFunction(()=>f.calls.length===2);
 assert.equal(await p.locator(send).count(),0);
 await p.locator('[data-quote=retry]').waitFor();assert.equal(await p.evaluate(()=>f.calls.filter(a=>a.action==='chat.people').length),0);
 await p.evaluate(()=>{delete f.remote;});
 await p.locator('[data-quote=retry]').tap();
 await p.evaluate(()=>{f.delay=true});
 await p.locator(send).tap();
 await p.waitForFunction(()=>!!f.release);
 await p.evaluate(()=>{f.hide(true);f.release();f.hide(false);});
 await p.waitForFunction(()=>!document.querySelector('.mg-quote[aria-busy=true]'));
 await p.evaluate(()=>{f.granted=false});
 await type(p,'أرسلها');
 assert.equal(await p.locator(send).count(),0);assert.deepEqual(await sent(p),[]);
 assert.equal(await p.evaluate(()=>f.calls.filter(a=>a.action==='chat.direct').length),0);
});
test('Manual editor returns changed values to a new review, cancel stops processing',async t=>{
 const p=await fixture(t);
 await type(p,initial);await p.locator('[data-quote=edit]').tap();
 await p.locator('[data-draft-field=recipient]').fill('X');
 await p.locator('[data-draft-action=reviewQuote]').tap();
 await p.locator('.mg-quote').waitFor();
 assert.equal(await p.locator(send).count(),0);
 await p.locator('[data-quote=cancel]').tap();
 assert.equal(await p.locator('.mg-quote').count(),0);assert.deepEqual(await sent(p),[]);
});
test('No guessed recipient, paged chat membership and last-moment visibility guard',async t=>{
 const p=await fixture(t);
 await p.evaluate(()=>{f.pages=true;f.beforeWrite=true;});
 await type(p,'جهز بروفرمة لزبون وابعثها بعد ما اكدلو');
 await type(p,'أحمد');
 await type(p,'طاولة عدد ٢ بسعر ٥٠ دولار');
 await p.locator(send).waitFor();
 await type(p,'الزبون @ahme');
 assert.equal(await p.locator(send).count(),0);
 await type(p,'الزبون @ahmed');
 await p.locator(send).tap();
 await p.waitForFunction(()=>!!f.go);
 assert.deepEqual(await p.evaluate(()=>f.calls.filter(c=>c.action==='chat.people').map(c=>c.payload.offset)),[0,100]);
 await p.evaluate(()=>{f.hide(true);f.go();f.hide(false);});
 await p.locator('[data-quote=retry]').waitFor();
 assert.equal(await p.evaluate(()=>f.accepted.size),0);
});
test('Expired consent, stale turns and ordinary assent never deliver',async t=>{
 const p=await fixture(t);
 await type(p,initial);
 await p.locator(send).waitFor();
 await p.evaluate(()=>{const now=Date.now();Date.now=()=>now+120001;});
 await p.locator(send).tap();
 assert.deepEqual(await sent(p),[]);
 await type(p,'نعم');
 await p.locator('[data-quote=retry]').waitFor();
 assert.equal(await p.locator(send).count(),0);
 assert.deepEqual(await sent(p),[]);
});

const confirmMove='[data-ledger-action=confirm]',cancelMove='[data-ledger-action=cancel]';
const sale='جهز فاتورة بيع لأحمد فيها طاولتين بسعر ٧٥ دولار';
const transfer='حوّل ٥٠ دولار من صندوق المعرض إلى صندوق المصنع';
const receipt='سجل دفعة من أحمد ١٠٠ دولار في صندوق المعرض';
const posts=p=>p.evaluate(()=>f.posts);
for(const engine of [chromium,webkit])test('Owner review, full speech parser and real ledger adapter across six operations in '+engine.name(),async t=>{
 const p=await fixture(t,{engine,width:engine===webkit?320:390,dark:engine===webkit});
 for(const [kind,text,action] of [
  ['sale',sale,'sync.push'],
  ['purchase','فاتورة شراء من المورد خالد فيها ٣ طاولة بسعر ٥٠ دولار من صندوق المعرض','finance.transaction'],
  ['receipt',receipt,'finance.transaction'],
  ['payment','ادفع ٢٥٠ دولار لخالد من صندوق المعرض','finance.transaction'],
  ['transfer',transfer,'finance.transfer'],
  ['statement','كشف حساب أحمد',null]
 ]){
  const n=(await posts(p)).length;
  await type(p,text);
  const card=p.locator('[data-ledger='+kind+']');await card.waitFor();
  await card.locator(confirmMove).waitFor();
  assert.equal((await posts(p)).length,n);
  assert.match(await card.innerText(),/شركة الاختبار/);
  assert(await p.locator('.mg-stage').evaluate(s=>s.scrollWidth<=s.clientWidth+1));
  if(!action)assert(!await p.evaluate(()=>f.reads.includes('finance.list statement')));
  if(process.env.QUOTE_PROOFS&&['purchase','sale','transfer'].includes(kind))await p.screenshot({animations:'disabled',path:path.join(process.env.QUOTE_PROOFS,kind+'-'+engine.name()+'.png')});
  await card.locator(confirmMove).tap();
  if(action){
    await card.waitFor({state:'detached'});
    assert.equal((await posts(p)).length,n+1);
    assert.equal((await posts(p)).at(-1).action,action);
  }else{
    await card.getByText('53.80 USD',{exact:true}).waitFor();
    assert.match(await card.innerText(),/26\.70/);
    assert.equal((await posts(p)).length,n);
    await p.evaluate(()=>{f.hide(true);f.granted=false;f.hide(false);});
    assert.doesNotMatch(await card.innerText(),/26\.70|53\.80/);
    await card.locator(cancelMove).tap();
  }
 }
 assert.equal(await p.evaluate(()=>f.asks.length),0);
});
test('Active background conversation cannot authorize a stale, wrong or generic approval',async t=>{
 const p=await fixture(t);
 await call(p);await say(p,transfer);
 await p.locator(confirmMove).waitFor();
 await say(p,'نعم');await say(p,'أكّد سند الصرف');
 assert.equal((await posts(p)).length,0);
 await p.evaluate(()=>f.hide(true));
 await say(p,'أكد الحوالة');
 assert.equal((await posts(p)).length,0);
 await listen(p);await p.evaluate(()=>f.hide(false));await p.locator(confirmMove).waitFor();
 await say(p,'أكّد الحوالة');assert.equal((await posts(p)).length,0);
 await say(p,'أكّد الحوالة');await p.locator('.mg-answer').waitFor();
 assert.equal((await posts(p)).length,1);
 await say(p,transfer);await p.locator(confirmMove).waitFor();await say(p,'أكد الحوالة');
 await p.locator('.mg-transaction').waitFor({state:'detached'});
 assert.equal((await posts(p)).length,1);
 await say(p,'سكّر');assert.equal(await p.evaluate(()=>f.handle.allowBackground()),false);
 assert.equal(await p.evaluate(()=>f.asks.length),0);
});
test('No financial write after company or permission change. No typed approval. Reconcile by original UUID after lost receipt',async t=>{
 const p=await fixture(t);
 await type(p,receipt);await p.locator(confirmMove).waitFor();await type(p,'أكّد سند القبض');
 await p.locator(confirmMove).waitFor();
 await p.evaluate(()=>f.company='New');
 await p.locator(confirmMove).tap();await p.locator('[data-ledger-action=review]').waitFor();
 assert.equal((await posts(p)).length,0);
 await p.locator('[data-ledger-action=review]').tap();await p.locator(confirmMove).waitFor();
 await p.evaluate(()=>f.granted=false);
 await p.locator(confirmMove).tap();await p.locator('[data-ledger-action=review]').waitFor();
 assert.equal((await posts(p)).length,0);
 await p.evaluate(()=>{f.granted=true;f.lose=true;});
 await p.locator('[data-ledger-action=review]').tap();await p.locator(confirmMove).tap();
 await p.locator('[data-ledger-action=review]').waitFor();
 assert.equal((await posts(p)).length,1);
 await p.evaluate(()=>f.lose=false);
 await p.locator('[data-ledger-action=review]').tap();await p.locator(confirmMove).tap();
 await p.locator('.mg-transaction').waitFor({state:'detached'});
 const sent=await posts(p);
 assert.equal(sent.length,2);assert(sent[0].b.commandId);assert.equal(sent[0].b.commandId,sent[1].b.commandId);
});

test('Pasted long commands never lose the last condition. A PDF instruction stays local for review',async t=>{
 const p=await fixture(t);
 await type(p,sale+' '.repeat(410)+'لا تسجل');
 assert.equal((await posts(p)).length,0);assert.equal(await p.locator(confirmMove).count(),0);
 for(const text of ['جهز بروفرمة PDF لأحمد فيها طاولتين بسعر ٧٥ دولار','جهز بروفرمة لأحمد فيها طاولتين بسعر ٧٥ دولار وابعثها PDF بعد ما أكدلك']){
   await type(p,text);await p.locator('.mg-quote').waitFor();assert.equal(await p.locator('.mg-draft-total').innerText(),'150.00 USD');
   assert.equal(await p.locator(send).count(),0); // PDF module intentionally absent here.
   await p.locator('[data-quote=cancel]').tap();
 }
 assert.equal(await p.evaluate(()=>f.asks.length),0);
});
test('A changed date after an uncertain dispatch cannot silently replace the intent',async t=>{
 const p=await fixture(t);
 await p.evaluate(()=>{f.lose=true;});
 await type(p,transfer);await p.locator(confirmMove).tap();
 await p.locator('[data-ledger-action=review]').waitFor();
 assert.equal((await posts(p)).length,1);
 await p.evaluate(()=>{const clock=Date;window.Date=class extends clock{constructor(...a){super(...(a.length?a:[clock.now()+86400000]));}static now(){return clock.now()+86400000;}};});
 await p.locator('[data-ledger-action=review]').tap();
 await p.locator('.mg-quote-status').filter({hasText:'إيصال'}).waitFor();
 assert.equal(await p.locator(confirmMove).count(),0);assert.equal((await posts(p)).length,1);
});

test('Missing cashboxes use distinct company suggestions without auto-selecting or posting',async t=>{
 const p=await fixture(t);
 await type(p,'حوّل ٥٠ دولار');
 const choices=p.locator('.mg-action-choices button');
 await choices.first().waitFor();
 assert.equal(await choices.count(),2);
 await choices.filter({hasText:'المعرض'}).tap();
 await choices.first().waitFor();
 assert.equal(await choices.count(),1);assert.match(await choices.innerText(),/المصنع/);
 await type(p,'اختر الأول');await p.locator(confirmMove).waitFor();
 assert.deepEqual(await posts(p),[]);
 await p.locator(cancelMove).tap();
 await type(p,'سجل دفعة من أحمد ١٠٠');await choices.filter({hasText:'USD'}).tap();
 await choices.filter({hasText:'المعرض'}).tap();await p.locator(confirmMove).waitFor();
 assert.deepEqual(await posts(p),[]);
});

test('Opt-in watch standby does not recognize speech until Play on this owner call',async t=>{
 const p=await fixture(t,{width:390});
 await p.locator('[data-guide=call]').tap();
 const begin=await p.evaluate(()=>f.commands.at(-1));
 assert.equal(begin.watchStandby,true);
 const signal=(type,id=begin.requestId)=>p.evaluate(([type,id])=>f.reply(type,{background:true,speakLocal:true,watchAudio:true,watchStandby:true},id),[type,id]);
 await signal('begun');
 await p.evaluate(()=>f.hide(true));
 await signal('watchPlay','stale');await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>f.listens.length),0);
 await signal('watchPlay');await signal('watchPlay');
 await p.waitForFunction(()=>f.listens.length===1,null,{timeout:3200});
 await signal('watchPause');
 assert.equal(await p.evaluate(()=>f.commands.filter(a=>a.action==='watchState').at(-1).byWatch),true);
 await signal('ended');await signal('watchPlay');await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>f.listens.length),1);
 assert.deepEqual(await sent(p),[]);
});
test('Watch controls need a live opted-in call and cannot undo a phone mute or approve a transaction',async t=>{
 const p=await fixture(t,{width:390});
 await p.locator('[data-guide=call]').tap();
 const begin=await p.evaluate(()=>f.commands.at(-1));
 assert.equal(begin.action,'begin');assert.equal(begin.watchAudio,true);
 const signal=(type,id=begin.requestId)=>p.evaluate(([type,id])=>f.reply(type,{background:true,speakLocal:true,watchAudio:true},id),[type,id]);
 await signal('begun');
 const mute=p.locator('[data-guide=mute]');
 await signal('watchPause','other');assert.equal(await mute.getAttribute('aria-pressed'),'false');
 await signal('watchPause');assert.equal(await mute.getAttribute('aria-pressed'),'true');
 await signal('watchPlay');assert.equal(await mute.getAttribute('aria-pressed'),'false');
 await mute.tap();await signal('watchPlay');assert.equal(await mute.getAttribute('aria-pressed'),'true');
 await p.locator('[data-guide=end]').tap();
 const after=await p.evaluate(()=>f.commands.length);
 await signal('watchPlay');assert.equal(await p.evaluate(()=>f.commands.length),after);
 assert.deepEqual(await sent(p),[]);
});
