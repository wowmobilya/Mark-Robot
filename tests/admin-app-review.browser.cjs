const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,controls,companies,layout}=require('./fixtures/admin-smart.cjs');

const id=companies[0].id;
async function setup(t,intercept,engine=chromium){
  const browser=await engine.launch();
  const errors=[];
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[]);});
  const page=await browser.newPage({viewport:{width:360,height:720},hasTouch:true,
    reducedMotion:'reduce',colorScheme:'dark',serviceWorkers:'block'});
  page.setDefaultTimeout(7000);
  page.on('pageerror',e=>errors.push(e.message));
  const api=controls();
  await start(page,'ar',async(b,r)=>await intercept?.(b,r,api,page)||api.route(b,r));
  const get=selector=>page.locator(selector);
  const ready=get('.ac-workspace[aria-busy=false]'),sales=get('.ac-editor [data-role=sales]');
  await get('.ac-launch-grid a[href$="/chat"]').tap();
  await ready.waitFor();
  await sales.uncheck();
  const review=get('.ac-editor .ac-primary'),approve=get('.ac-review[open] .ac-primary');
  const submit=async()=>{
    await review.tap();
    await get('.ac-review[open] .ac-dependency').waitFor();
    await approve.evaluate(n=>{n.click();n.click();});
    await ready.waitFor();
  };
  return {page,api,get,review,sales,submit,ready,approve,company:api.values.get(id)};
}

test('manual review rechecks company status, affected counts and app revision without losing a draft',async t=>{
  const {page,api,get,review,sales,submit,company}=await setup(t);
  const conflict=get('.ac-notice[data-tone=warn]');
  const chat=company.apps.find(a=>a.appId==='chat');
  for(const apply of [()=>company.roles.sales++,()=>company.status='suspended',()=>company.status='active',
    ()=>chat.blockedRoles=['manager'],()=>chat.revision++]){
    apply();
    await submit();
    assert.match(await conflict.innerText(),/تغيّرت الصلاحيات/);
    assert.equal(api.writes.length,0);
    assert.equal(await sales.isChecked(),false);
    assert.equal(await get('.ac-tiles [data-app=chat] .ac-dirty').count(),1);
  }
  assert.equal(await review.isDisabled(),true);
  await layout(page);
});

test('a fresh review expires while rechecking and a different company payload cannot authorize any change',async t=>{
  let expire=true;
  const {page,api,get,sales,submit,review,approve}=await setup(t,async(b,r,api,p)=>{
    if(b.action==='platform.company.apps.get'&&api.reads===1&&expire){
      expire=false;
      await p.evaluate(()=>{const now=Date.now();Date.now=()=>now+61000;});
    }
  });
  await submit();
  assert.match(await get('.ac-notice').innerText(),/انتهت مهلة/);
  assert.equal(await sales.isChecked(),false);
  await review.tap();
  await page.evaluate(()=>{const now=Date.now();Date.now=()=>now+60000;});
  await approve.tap();
  await get('.ac-review').waitFor({state:'detached'});
  assert.equal(api.reads,2);
  api.wrong=true;
  await submit();
  assert.equal(api.writes.length,0);
  assert.equal(await get('.ac-toggle').count(),0);
  api.wrong=false;
  await get('.ac-workspace>.ac-head button').tap();
  await sales.waitFor();
  assert.equal(await sales.isChecked(),false);
  await submit();
  assert.equal(api.writes.length,1);
  assert.equal(await get('.ac-notice').getAttribute('data-tone'),'ok');
});

test('a rejected write stays rejected when a concurrent update matches, and access denial closes editing',async t=>{
  let attempts=0;
  const {api,get,submit,sales}=await setup(t,async(b,r,api)=>{
    if(b.action!=='platform.company.apps.set')return false;
    attempts++;
    const row=api.values.get(id).apps.find(a=>a.appId==='chat');
    row.revision++;
    row.blockedRoles=b.change.blockedRoles;
    await r.fulfill({status:attempts===1?409:403,json:{ok:false,error:{code:attempts===1?'CONFLICT':'ACCESS_DENIED'}}});
    return true;
  },webkit);
  await submit();
  assert.equal(attempts,1);
  assert.match(await get('.ac-notice[data-tone=warn]').innerText(),/تغيّرت الصلاحيات/);
  assert.equal(api.reads,3);
  await sales.check();
  await submit();
  assert.equal(attempts,2);
  assert.equal(api.reads,4);
  assert.equal(await get('.ac-toggle').count(),0);
  assert.match(await get('.ac-notice[data-tone=warn]').innerText(),/التعديل غير متاح/);
});

test('leaving during preflight cancels dispatch and preserves the original tenant’s draft',async t=>{
  let release,signal;
  const gate=new Promise(resolve=>release=resolve),waiting=new Promise(resolve=>signal=resolve);
  t.after(release);
  const {page,api,get,sales,review,approve}=await setup(t,async(b,r,api)=>{
    if(b.action==='platform.company.apps.get'&&api.reads===1){signal();await gate;}
  });
  await review.tap();
  await approve.tap();
  await waiting;
  await page.evaluate(()=>{location.hash='#home';});
  await get('.ac-workspace').waitFor({state:'detached'});
  release();
  await get('.ac-launch-grid a[href$="/chat"]').tap();
  await sales.waitFor();
  assert.equal(api.writes.length,0);
  assert.equal(await sales.isChecked(),false);
});
