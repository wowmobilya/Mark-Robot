const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,companies,controls,layout}=require('./fixtures/admin-smart.cjs');
const {randomUUID}=require('node:crypto');
const sleep=n=>new Promise(resolve=>setTimeout(resolve,n));
const ask='.ms-dialog[open]',open='.ms-home-ask',review='.mk-decide .mk-primary';
const selected=companies[1],first=companies[0];
const disable='وقف واو شات لشركة دار الخشب';
async function setup(t,engine,width=390,lang='ar',clock=false){
  const b=await engine.launch();t.after(()=>b.close());
  const p=await b.newPage({viewport:{width,height:width===320?645:842},serviceWorkers:'block',
    hasTouch:true,isMobile:width<600,reducedMotion:width===390?'no-preference':'reduce',colorScheme:width<400?'dark':'light'});
  p.setDefaultTimeout(6000);
  const api=controls(),s={p,api,errors:[],calls:[],wrong:false,delay:0,bad:false,extra:false,version:0};
  p.on('pageerror',e=>s.errors.push(e.message));
  if(clock)await p.clock.install();
  const extra={id:randomUUID(),name:'ورشة جديدة',accounts:5,status:'active'};
  const rows=[...companies,extra];
  const route=async(q,r)=>{
    const c=rows.find(c=>c.id===q.workspaceId),stamp=new Date().toISOString();
    const reply=async data=>{await r.fulfill({json:{ok:true,...data}});return true;};
    s.calls.push(q);
    if(s.extra&&q.action==='platform.company.list')return reply({total:rows.length,companies:q.offset?[s.duplicate?{...extra,name:selected.name}:extra]:companies});
    if(q.action==='platform.company.inspect'&&q.section==='summary'){
      if(s.delay)await sleep(s.delay);
      return reply({readOnly:true,capturedAt:stamp,workspace:s.wrong?first:c,summary:{accounts:c.accounts+s.version,
        registeredDevices:3,unclosedSessions:2,files:10,galleryOrders:22,lastRecordUpdate:stamp}});
    }
    if(q.action==='platform.company.subscriptionSummaries'&&q.workspaceIds.length===1){
      return reply({checkedAt:stamp,subscriptions:[{workspaceId:q.workspaceIds[0],hasSubscription:true,planName:'Plus',expiresAt:stamp}]});
    }
    if(q.action==='platform.limits.get')return reply({workspaceId:c.id,usedUsers:7,usedDevices:3,usedBytes:84000,usedVoiceMinutes:2.4,usedVideoMinutes:1.5,effectiveDeviceLimit:5,effectiveStorageBytes:1200000,effectiveVoiceMinutes:80,effectiveVideoMinutes:90});
    if(q.action==='platform.company.apps.get'&&s.bad)return reply({workspaceId:first.id,apps:[]});
    return api.route(q,r);
  };
  await start(p,lang,route);
  await p.locator(open).tap();
  await p.locator(ask+' .mk-browse').waitFor();
  return s;
}
async function question(p,message){
  await p.locator('.ms-query').fill(message);
  await p.locator('.mk-intent').tap();
}
for(const [engine,width,lang] of [[chromium,390,'ar'],[webkit,320,'ar'],[chromium,1240,'en'],[webkit,820,'tr']]){
  test('Ask Mark scoped approval, cancel and exact read-back '+engine.name()+' '+width,async t=>{
    const {api,p,calls,errors}=await setup(t,engine,width,lang);
    await question(p,disable);await p.locator(review).waitFor();
    assert.equal(api.writes.length,0);
    assert.ok((await p.locator('.mk-scope').textContent()).includes(selected.id));
    const bounds=()=>p.locator(ask).evaluate(el=>[el,el.querySelector('.mk-body')].every(n=>n.scrollWidth<=n.clientWidth+2));
    await layout(p);assert.ok(await bounds());
    await p.locator('.mk-decide button').first().tap();await p.locator('.mk-role').first().waitFor();
    assert.equal(api.writes.length,0);
    await p.locator('.mk-actions button.mk-primary').tap();
    await p.locator(review).tap();
    await p.locator('.mk-live[data-state=ok]').waitFor();
    await p.waitForFunction(()=>!document.querySelector('.mk-decide'));
    assert.equal(api.writes.length,1);
    const sent=api.writes[0];
    assert.equal(sent.workspaceId,selected.id);
    assert.deepEqual(sent.change,{appId:'chat',revision:0,blockedRoles:[],enabled:false,confirmed:true});
    await p.locator('.mk-actions .mk-primary').tap();
    await p.locator('.mk-role').first().waitFor();
    assert.ok(await p.locator('.mk-role').first().isDisabled());
    await p.locator('.mk-back').tap();
    await p.locator('.mk-app[data-app="chat"][data-state=off]').waitFor();
    assert.ok(await bounds());assert.equal(await p.locator('.mk-app').count(),4);
    await p.locator('.mk-actions .mk-primary').tap();
    await p.locator('.mk-stats').waitFor();
    assert.ok((await p.locator('.mk-stats').textContent()).includes((2.4).toLocaleString(lang)));
    assert.equal(api.values.size,1);assert.deepEqual(errors,[]);
    assert.ok(!JSON.stringify(calls).includes(disable));
    assert.ok(!await p.evaluate(s=>JSON.stringify(localStorage).includes(s),disable));
  });
}
test('newer revision or another workspace cancels approval, no command through input or reentry',async t=>{
  const {p,api,errors}=await setup(t,chromium);
  await question(p,disable);await p.locator(review).waitFor();
  api.values.get(selected.id).apps.find(x=>x.appId==='chat').revision++;
  await p.locator(review).tap();
  await p.locator('.mk-live[data-state=warn]').waitFor();
  assert.equal(api.writes.length,0);
  await p.locator('.ms-close').tap();await p.locator(open).tap();
  await question(p,'لا توقف واو شات لشركة دار الخشب');
  await p.locator('.mk-find input').waitFor();assert.equal(await p.locator(review).count(),0);
  await p.locator('.mk-back').tap();
  api.wrong=true;
  await question(p,disable);await p.locator('.mk-live[data-state=warn]').waitFor();
  assert.equal(await p.locator(review).count(),0);assert.equal(api.writes.length,0);assert.deepEqual(errors,[]);
});
test('role approval preserves prior blocks, lost reply reconciles without replay',async t=>{
  const {p,api,errors}=await setup(t,webkit);
  await question(p,'شو وضع دار الخشب');await p.locator('.mk-grid').waitFor();
  api.values.get(selected.id).apps.find(x=>x.appId==='accounting').blockedRoles=['custom','customer'];
  await p.locator('.mk-app[data-app=accounting]').tap();
  await p.locator('.mk-role[data-role=sales]').tap();
  await p.locator(review).waitFor();api.drop=true;
  await p.locator(review).evaluate(b=>{b.click();b.click();});
  await p.locator('.mk-live[data-state=ok]').waitFor();
  assert.equal(api.writes.length,1);
  assert.deepEqual(api.writes[0].change.blockedRoles,['sales','customer','custom']);
  assert.equal(api.writes[0].change.enabled,true);
  assert.match(await p.locator('.mk-live').textContent(),/انقطع/);
  assert.deepEqual(errors,[]);
});
test('directory pages, only displayed workspace, late result never crosses scope',async t=>{
  const s=await setup(t,chromium),{p,api,errors}=s;
  s.extra=true;await p.locator('.mk-browse').tap();
  await p.locator('.mk-pager button').last().tap();
  await p.locator('.mk-company').filter({hasText:'ورشة جديدة'}).tap();await p.locator('.mk-grid').waitFor();
  await p.locator('.mk-back').tap();await p.locator('.mk-pager button').first().tap();
  s.delay=900;await p.locator('[data-company="'+first.id+'"].mk-company').tap();await p.locator('.mk-back').tap();
  s.delay=0;await p.locator('[data-company="'+selected.id+'"].mk-company').tap();
  await p.locator('.mk-grid').waitFor();await sleep(1000);
  assert.match(await p.locator('.mk-scope').innerText(),/دار الخشب/);
  assert.deepEqual(errors,[]);assert.equal(api.writes.length,0);
});
test('poll only the visible company, expired approval and lock cleanup',async t=>{
  const s=await setup(t,chromium,390,'ar',true),{p,api,errors}=s;
  await question(p,'شو وضع دار الخشب');
  await p.locator('.mk-grid').waitFor();const initial=api.reads;
  s.version=100;await p.clock.fastForward(31000);
  await p.locator('.mk-stat').filter({hasText:'112'}).waitFor();
  assert.equal(api.reads,initial+1);
  await p.locator('[data-app=chat].mk-app').tap();
  await p.locator('.mk-actions .mk-primary').tap();
  await p.clock.fastForward(61000);
  assert.ok(await p.locator(review).isDisabled());
  const before=api.reads;await p.evaluate(()=>{document.querySelector('#content').inert=true;});
  await p.locator(ask).waitFor({state:'hidden'});await p.clock.fastForward(62000);
  assert.equal(await p.locator('.mk-scope').count(),0);
  assert.equal(await p.locator('.ms-query').inputValue(),'');
  assert.equal(api.reads,before);assert.equal(api.writes.length,0);assert.deepEqual(errors,[]);
});test('existing company management dialog is scoped, cancelling sends no change',async t=>{
  const {p,calls,errors}=await setup(t,chromium);
  await question(p,'شو وضع دار الخشب');
  await p.locator('.mk-actions [data-tool=suspend]').tap();
  const modal=p.locator('.platform-company-edit-dialog[open]');
  await modal.waitFor();assert.equal(await modal.locator('.mc-company-target').innerText(),selected.name);
  await modal.locator('.platform-action-cancel').tap();
  assert.equal(calls.some(r=>r.action==='platform.company.status'),false);
  assert.deepEqual(errors,[]);
});
test('first use requires explicit selection, isolated to the chosen role after approval',async t=>{
  const {p,api}=await setup(t,chromium);
  await question(p,'شو وضع دار الخشب');await p.locator('.mk-grid').waitFor();
  const row=api.values.get(selected.id).apps.find(r=>r.appId==='chat');
  row.enabled=false;
  await p.locator('.ms-close').tap();await p.locator(open).tap();
  await question(p,'شغل واو شات لشركة دار الخشب');
  await p.locator('.mk-live[data-state=warn]').waitFor();
  assert.equal(await p.locator(review).count(),0);
  assert.equal(api.writes.length,0);
  await p.locator('[data-first-role=sales]').tap();await p.locator(review).waitFor();
  assert.equal(api.writes.length,0);await p.locator(review).tap();
  await p.waitForFunction(()=>!document.querySelector('.mk-decide'));
  assert.equal(api.writes.length,1);assert.equal(api.writes[0].workspaceId,selected.id);
  const next=api.writes[0].change;
  assert.equal(next.enabled,true);assert.equal(next.blockedRoles.length,7);assert.ok(!next.blockedRoles.includes('sales'));
});
test('a question missing only company keeps its app and waits for explicit selection',async t=>{
  const {p,api}=await setup(t,chromium);
  await question(p,'وقف واو شات');
  await p.locator('[data-company="'+selected.id+'"].mk-company').tap();await p.locator(review).waitFor();
  assert.equal(api.writes.length,0);
  await p.locator(review).tap();await p.waitForFunction(()=>!document.querySelector('.mk-decide'));
  assert.equal(api.writes.length,1);assert.equal(api.writes[0].workspaceId,selected.id);
  assert.equal(api.writes[0].change.appId,'chat');assert.equal(api.writes[0].change.enabled,false);
});
test('duplicate name outside current page needs company selection even for a clear instruction',async t=>{
  const s=await setup(t,chromium),{p,api}=s;
  s.extra=true;s.duplicate=true;
  await question(p,disable);
  await p.locator('.mk-find').waitFor();
  assert.equal(await p.locator(review).count(),0);assert.equal(api.writes.length,0);
});
test('leaving the assistant before the preflight response cancels dispatch',async t=>{
  const s=await setup(t,chromium),{p,api}=s;
  await question(p,disable);await p.locator(review).waitFor();
  s.delay=650;await p.locator(review).tap();
  await p.evaluate(()=>{location.hash='companies';});
  await p.locator(ask).waitFor({state:'hidden'});await sleep(800);
  assert.equal(api.writes.length,0);
});
