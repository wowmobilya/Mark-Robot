const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const {start,companies,controls,layout}=require('./fixtures/admin-smart.cjs');
for(const [engine,width,lang] of [[chromium,360,'ar'],[webkit,820,'en'],[chromium,1280,'tr']]){
 test('admin inbox and individual application access '+lang+' '+width,async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:815},isMobile:width<1000,hasTouch:true,serviceWorkers:'block',
    locale:lang,reducedMotion:lang==='ar'?'reduce':'no-preference',colorScheme:lang==='ar'?'dark':'light'});
  page.setDefaultTimeout(9500);
  const errors=[],writes=[],apps=controls();
  page.on('pageerror',e=>errors.push(e.message));
  const company=companies[0],plan={id:randomUUID(),name:'Team',durationDays:30,price:10,currency:'USD',version:1};
  const member={id:randomUUID(),name:'فريق الاختبار',username:'fixture',role:'sales',active:true,version:'a'.repeat(32),
    locked:['accounting'],ownerDenied:[],denied:['chat'],missing:[]};
  const rows=['access','renew','new'].map((kind,i)=>({id:randomUUID(),kind,state:'pending',app:['chat','accounting','showroom'][i],createdAt:new Date().toISOString(),
    name:'عضو تجريبي',companyName:kind==='new'?'شركة اختبار':company.name,contact:kind==='new'?'test@example.com':null,
    workspaceId:kind==='new'?null:company.id,requesterId:kind==='new'?null:member.id}));
  const tap=sel=>page.locator(sel).first().tap();
  const shot=label=>process.env.MARK_PREVIEW?page.screenshot({path:'tmp/admin360/subs/'+lang+label+'.png'}):null;
  const future=Date.now()+7*86400000;
  let drop=true;
  await start(page,lang,async (b,r)=>{
    const ok=data=>r.fulfill({json:{ok:true,...data}}).then(()=>true);
    if(b.action==='platform.plans.list')return ok({plans:[plan]});
    if(b.action==='platform.limits.get')return ok({workspaceId:company.id,planId:plan.id,version:3,expiresAt:new Date(future).toISOString()});
    if(b.action==='platform.subscriptionRequests.list'){
      const selected=rows.filter(row=>row.state===b.state);return ok({requests:selected,total:selected.length});
    }
    if(b.action==='platform.subscriptionRequests.review'){
      writes.push(b);const row=rows.find(row=>row.id===b.id);
      if(drop){drop=false;await r.fulfill({status:409,json:{ok:false,error:{code:'SUBSCRIPTION_NOT_ACTIVE'}}});return true;}
      row.state=b.decision==='approve'?'approved':'rejected';return ok({id:b.id,state:row.state});
    }
    if(b.action==='platform.subscriptionRequests.provision'){
      writes.push(b);rows[2].state='approved';
      return ok({id:b.id,workspaceId:randomUUID(),state:'approved',subscription:{...b.subscription,name:plan.name,
        price:0,currency:'USD',startsAt:new Date().toISOString(),expiresAt:new Date(future).toISOString()}});
    }
    if(b.action.startsWith('platform.memberApps.')){
      assert.equal(b.workspaceId,company.id);
      if(b.action.endsWith('set')){
        writes.push(b);member.denied=b.denied;member.version='b'.repeat(32);
      }
      return ok({workspaceId:company.id,members:[member],total:1});
    }
    return apps.route(b,r);
  });
  try{
    await tap('.sr-shortcut');await tap('.sr-card > summary');
    await page.locator('.wma-tiles').waitFor();await layout(page);await page.locator('.wma-tiles').evaluate(el=>el.scrollIntoView({block:'center'}));await shot('access');
    assert.equal(await page.locator('.wma-tile[data-application=accounting]').isDisabled(),true);
    await tap('.sr-detail > .sr-actions .sr-primary');assert.equal(writes.length,0);
    await tap('.sr-review .sr-primary');await page.locator('.sr-feedback:not(:empty)').waitFor();
    assert.equal(rows[0].state,'pending');
    await tap('.wma-tile[data-application=chat]');await tap('.wma-primary');assert.equal(writes.length,1);
    await tap('.wma-primary');await page.locator('.wma-primary').waitFor({state:'hidden'});
    assert.equal(writes[1].accountId,member.id);assert.deepEqual(writes[1].denied,[]);assert.equal(writes[1].confirmed,true);
    await tap('.sr-detail > .sr-actions .sr-primary');await tap('.sr-review .sr-primary');
    await page.waitForFunction(()=>document.querySelectorAll('.sr-card').length===2);
    await tap('.sr-card > summary');await tap('.sr-extend');await layout(page);
    const value=await page.locator('.sr-work input[type=datetime-local]').inputValue();
    const next=await page.evaluate(date=>new Date(date).getTime(),value);assert.ok(Math.abs(next-future-30*86400000)<61000);
    await tap('.sr-reject');await tap('.sr-review .sr-primary');
    await page.waitForFunction(()=>document.querySelectorAll('.sr-card').length===1);
    await tap('.sr-tabs [data-filter=rejected]');await page.locator('.sr-card').waitFor();
    await tap('.sr-tabs [data-filter=pending]');await tap('.sr-card > summary');
    const selects=page.locator('.sr-detail form select');
    await selects.first().selectOption('trial');await selects.nth(1).selectOption(plan.id);await layout(page);await shot('new');
    await tap('.sr-detail > .sr-actions .sr-primary');await tap('.sr-review .sr-primary');
    await page.locator('.platform-invite-card').first().waitFor({state:'attached'});
    assert.equal(writes.at(-1).subscription.mode,'trial');assert.match(writes.at(-1).setupToken,/^[a-f0-9]{64}$/);
    await page.evaluate(id=>location.hash='company/'+id+'/apps',company.id);
    await tap('.ac-members summary');await page.locator('.ac-members .wma-tile').first().waitFor();
    await layout(page);await page.locator('.ac-members .wma-tiles').evaluate(el=>el.scrollIntoView({block:'center'}));await shot('company');
    assert.deepEqual(errors,[]);
  }catch(e){
    await shot('failed');
    console.error({errors,hash:await page.evaluate(()=>location.hash),body:(await page.locator('#content').innerText()).slice(0,500)});
    throw e;
  }
 });
}
