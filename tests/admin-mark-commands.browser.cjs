const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs'),{chromium,webkit}=require('playwright');
const company=companies[1],wid=company.id,other=companies[0],plan={id:randomUUID(),name:'Gold',price:'30',currency:'USD',durationDays:30,version:5,deviceLimit:4,storageBytes:10000};
const approve='.mk-decide .mk-primary',preview='.mk-preview';
async function setup(t,engine=chromium,width=390){
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({hasTouch:true,viewport:{width,height:780},isMobile:true,colorScheme:'dark',serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(4500);
  const writes=[],events=[],errors=[],s={page,writes,events,errors,rev:3,drift:false,confirmed:0};
  const stamp=new Date().toISOString(),one={id:randomUUID(),workspaceId:wid,companyName:company.name,authorName:'ليلى',text:'نسيت اسم المستخدم',updatedAt:stamp,createdAt:stamp,unread:true,hasPhoto:false};
  const limits={workspaceId:wid,planId:plan.id,plan,version:4,extraDevices:0,doubleBundle:false,expiresAt:'2040-01-31T05:00:00Z',
    callControls:{version:8,voiceMinutes:500,videoMinutes:300,enabled:true}};
  page.on('pageerror',e=>errors.push(e.message));
  await start(page,'ar',async(b,r)=>{
    const a=b.action.replace(/^platform\./,''),ok=async data=>{await r.fulfill({json:{ok:true,...data}});return true;};
    events.push(b);
    const c=companies.find(item=>item.id===b.workspaceId);
    if(a==='company.inspect')return ok({readOnly:true,workspace:{...(s.wrong?other:c),controlRevision:s.rev},summary:{accounts:c.accounts},capturedAt:new Date().toISOString()});
    if(a==='plans.list')return ok({plans:[plan]});
    if(a==='limits.get')return ok(limits);
    if(a==='support.list')return ok({cases:[{...one,id:randomUUID(),workspaceId:other.id,companyName:other.name,text:'different company'},one],unreadCases:2});
    if(a==='announcement.preview')return ok({confirmation:(s.drift?'b':'a').repeat(64),recipients:6});
    if(a==='relay.get')return ok({enabled:false,active:false,configured:true,provider:null,includedGb:1000,overageUsdPerGb:0.05});
    if(!['relay.set','plans.save','support.reply','announcement.send','limits.set','company.rename','company.status','company.create'].includes(a))return false;
    writes.push(b);
    if(s.drop){await r.abort();return true;}
    if(a==='company.create')return ok({workspaceId:randomUUID()});
    if(a==='company.status')return ok({workspaceId:wid,status:b.status,changed:true});
    if(a==='company.rename')return ok({workspaceId:wid,name:b.name});
    if(a==='support.reply')return ok({caseId:b.caseId});
    if(a==='announcement.send')return ok({id:randomUUID(),recipients:6,pushJobs:0});
    if(a==='relay.set')return ok({enabled:true,active:true,configured:true,provider:'cloudflare',includedGb:1000,overageUsdPerGb:0.05});
    if(a==='plans.save')return ok({plan:{...plan,price:b.price,currency:b.currency,version:6}});
    if(a==='limits.set')return ok(b.callControls?{...limits,callControls:{...b.callControls,version:9}}:{...limits,...b,version:5});
  });
  await page.locator('.ms-home-ask').tap();
  s.ask=async(q,k)=>{
    await page.locator('.ms-query').fill(q);
    await page.locator('[data-intent="execute-'+k+'"]').tap();
    await page.locator('.mk-panel').waitFor();
    await layout(page);
  };
  s.capture=async name=>{if(process.env.MARK_TEST_OUTPUT)await page.screenshot({path:process.env.MARK_TEST_OUTPUT+'/Mark-655-'+name+'.png',animations:'disabled'});};
  s.reopen=async()=>{await page.locator('.ms-close').tap();await page.locator('.ms-home-ask').tap();};
  s.finish=async()=>{
    await page.locator(approve).tap();
    await page.locator('.mk-live').filter({hasText:'تم تنفيذ طلبك'}).waitFor();
    await layout(page);assert.deepEqual(errors,[]);
  };
  return s;
}
for(const [engine,width] of [[chromium,390],[webkit,320]]){
  test('Colloquial company approval, cancel, target and one use at '+width,async t=>{
    const {page:p,writes,ask,finish,capture}=await setup(t,engine,width);
    await p.locator('.ms-query').fill('بدي منك تجمد شركة دار الخشب');
    if(width===390)await capture('Ask');
    await ask('بدي منك تجمد شركة دار الخشب','suspend');await p.locator(approve).waitFor();
    assert.equal(writes.length,0);assert.match(await p.locator('.mk-scope').textContent(),new RegExp(wid));
    await p.locator('.mk-decide button').first().tap();assert.equal(writes.length,0);
    await ask('بدي منك تجمد شركة دار الخشب','suspend');
    await finish();assert.deepEqual(writes,[{action:'platform.company.status',workspaceId:wid,status:'suspended',expectedRevision:3}]);
  });
}
test('Edit duration or minutes inline, then approve the exact proposed change',async t=>{
  const {page:p,ask,writes,reopen,finish,capture}=await setup(t);
  await ask('مدد اشتراك شركة دار الخشب شهرين','extend');
  assert.equal(await p.locator('.mk-editor [name=value]').inputValue(),'2');
  await p.locator(preview).tap();await p.locator(approve).waitFor();
  assert.equal(writes.length,0);await capture('Review');await finish();
  assert.match(writes[0].expiresAt,/^2040-03-31/);assert.equal(writes[0].workspaceId,wid);
  await reopen();await ask('خلي دقائق الفيديو لشركة دار الخشب ٥٠٠','limit');
  await p.locator(preview).waitFor();await capture('Minutes');
  await p.locator(preview).tap();await finish();assert.equal(writes[1].callControls.videoMinutes,500);assert.equal(writes[1].callControls.voiceMinutes,500);
});
test('Fresh scope checks, changed revision and lost response prevent success or replay',async t=>{
  const s=await setup(t),{page:p,writes,ask,reopen}=s;
  const q='غير اسم شركة دار الخشب إلى الرواد';
  for(const flag of ['wrong','rev','drop']){
    await ask(q,'rename');await p.locator(preview).tap();await p.locator(approve).waitFor();
    s[flag]=flag==='rev'?4:true;await p.locator(approve).tap();
    await p.locator('.mk-live[data-state=warn]').waitFor();
    assert.equal(writes.length,flag==='drop'?1:0);s.wrong=false;await reopen();
  }
  assert.equal(writes[0].name,'الرواد');assert.equal(writes[0].workspaceId,wid);
});
test('Targeted internal announcement, no global send, drift rejected, isolated support reply without reading',async t=>{
  const s=await setup(t),{page:p,ask,writes,events,finish,reopen}=s;
  for(const drift of [true,false]){
    await ask('أرسل إعلان لشركة دار الخشب: الموعد بكرا','announce');
    await p.locator('[name=title]').fill('تذكير');await p.locator(preview).tap();await p.locator(approve).waitFor();
    assert.equal(writes.length,0);s.drift=drift;
    if(drift){await p.locator(approve).tap();await p.locator('.mk-live[data-state=warn]').waitFor();assert.equal(writes.length,0);}
    else await finish();
    s.drift=false;await reopen();
  }
  assert.equal(writes.length,1);assert.equal(writes[0].workspaceId,wid);assert.equal(writes[0].push,false);
  assert.equal(writes[0].requestId,events.filter(e=>e.action==='platform.announcement.preview').at(-1).requestId);
  await ask('رد على تذكرة دعم شركة دار الخشب: استلمنا رسالتك','reply');
  await p.locator('.mk-company').waitFor();assert.equal(await p.locator('.mk-company').count(),1);
  assert.doesNotMatch(await p.locator('.mk-body').textContent(),/different company/);
  await p.locator('.mk-company').tap();await p.locator(preview).tap();await finish();
  assert.equal(events.some(e=>e.action==='platform.support.open'),false);assert.equal(writes[1].text,'استلمنا رسالتك');
});
test('Global cloud pricing requires a separate current affirmative input',async t=>{
  const {page:p,ask,writes,finish}=await setup(t);
  await ask('شغل ترحيل المكالمات','relayOn');await p.locator(approve).waitFor();
  assert.equal(await p.locator(approve).isDisabled(),true);assert.equal(writes.length,0);
  await p.locator('.mk-pricing input').check();await finish();assert.deepEqual(writes,[{action:'platform.relay.set',enabled:true,acceptPricing:true}]);
});
test('Hub, company setup, platform price and device setting work inside the assistant',async t=>{
  const {page:p,ask,writes,reopen,finish,capture}=await setup(t);
  await p.locator('.mk-shelf .mk-hub').tap();await p.locator('.mk-command-grid').first().waitFor();
  await capture('Commands');await p.locator('.mk-back').tap();
  await ask('أضف شركة باسم النور','create');await p.locator(preview).tap();await finish();
  assert.equal(writes[0].name,'النور');assert.match(writes[0].setupToken,/^[0-9a-f]{64}$/);
  assert.equal((await p.locator('.ms-dialog').textContent()).includes(writes[0].setupToken),false);
  await reopen();await ask('غير سعر باقة Gold إلى 50 USD','price');await p.locator(preview).tap();await finish();
  assert.equal(writes[1].price,'50');assert.equal(writes[1].id,plan.id);
  await reopen();await ask('شغل الوضع النهاري','theme');await finish();
  assert.equal(await p.locator('html').getAttribute('data-theme'),'light');assert.equal(writes.length,2);
});
