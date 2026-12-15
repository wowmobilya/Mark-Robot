'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs');
for(const [engine,width,lang,delivery] of [
  [chromium,360,'ar','device'],[webkit,820,'fr','device'],[chromium,1280,'en','qr'],
  [chromium,390,'tr','unknown'],[chromium,412,'ru','unbound'],
  [chromium,360,'en','expired'],[chromium,1280,'ru','no-authorization'],
  [chromium,360,'tr','no-delivery'],[chromium,390,'ar','bad-expiry'],
  [chromium,360,'en','missing-contact']
])test('Founder approves a company · '+lang+' '+delivery,async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:815},isMobile:width<1000,hasTouch:true,serviceWorkers:'block',
    locale:lang,reducedMotion:lang==='ar'?'reduce':'no-preference',colorScheme:lang==='ar'?'dark':'light'});
  page.setDefaultTimeout(7500);
  const writes=[],errors=[],applicant={id:randomUUID(),kind:'new',app:'showroom',state:'pending',companyName:'Sample Ltd',
    name:'Sample Owner',contact:delivery==='missing-contact'?null:'owner@example.test',inApp:delivery!=='unbound',createdAt:new Date().toISOString()};
  const plan={id:randomUUID(),version:1,name:'Team',price:10,currency:'USD',durationDays:30};
  const workspaceId=companies[1].id,iso=new Date(Date.now()+3600000).toISOString();
  const expiresAt=engine===webkit?iso.replace('Z','456+00:00'):iso;
  const acknowledgements={
    device:{deliveredToDevice:true,ownerAuthorized:true,expiresAt},
    'no-authorization':{deliveredToDevice:true,expiresAt},'no-delivery':{ownerAuthorized:true,expiresAt},
    expired:{deliveredToDevice:true,ownerAuthorized:true,expiresAt:new Date(Date.now()-3600000).toISOString()},
    'bad-expiry':{deliveredToDevice:true,ownerAuthorized:true,expiresAt:'2099'}
  };
  page.on('pageerror',err=>errors.push(err.message));
  await start(page,lang,async (b,r)=>{
    const ok=data=>r.fulfill({json:{ok:true,...data}}).then(()=>true);
    if(b.action==='platform.plans.list')return ok({plans:[plan]});
    if(b.action==='platform.subscriptionRequests.list'){
      const requests=applicant.state===b.state?[applicant]:[];return ok({requests,total:requests.length});
    }
    if(b.action==='platform.subscriptionRequests.provision'){
      writes.push(b);Object.assign(applicant,{state:'approved',workspaceId});
      return ok({id:b.id,state:'approved',workspaceId,subscription:{...b.subscription,name:plan.name,price:0,currency:'USD',
        startsAt:new Date().toISOString(),expiresAt:new Date(Date.now()+7*86400000).toISOString()},
        ...acknowledgements[delivery]});
    }
  });
  await page.locator('.sr-shortcut').tap();await page.locator('.sr-card summary').tap();
  const form=page.locator('.sr-card form'),option=form.locator('.sr-device-option input'),review=page.locator('.sr-review');
  const ask=page.locator('.sr-detail > .sr-actions .sr-primary');
  await form.locator('select').first().selectOption('trial');
  await form.locator('select').nth(1).selectOption(plan.id);
  if(applicant.inApp&&applicant.contact){
    assert.ok(await option.isChecked());await ask.tap();
    const deviceLabel=await form.locator('.sr-device-option strong').textContent();
    assert.equal(await review.locator('.sr-route').innerText(),deviceLabel);
    const recipient=review.locator('.sr-owner-recipient');
    assert.equal(await recipient.locator('bdi[dir=ltr]').textContent(),applicant.contact);
    assert.ok((await recipient.innerText()).includes(applicant.name));
    assert.equal(await review.locator('.sr-primary').getAttribute('aria-describedby'),'sr-recipient-'+applicant.id+' sr-warning-'+applicant.id);
    assert.equal(await review.locator(':scope > strong').evaluate(el=>el===document.activeElement),true);
    if(lang==='ar'){
      assert.equal(deviceLabel,'إرسال إعداد الحساب إلى جهاز الطلب');
      assert.match(await review.locator('.sr-owner-warning').textContent(),/فور إنشاء بيانات الدخول، دون موافقة ثانية/);
      assert.equal(await review.locator('.sr-primary').textContent(),'تحقّقت وأفوّض المالك');
    }
    await review.locator('button').first().tap();assert.equal(await review.locator('button').count(),0);
    await ask.tap();
    await option.press('Space');assert.equal(await review.locator('button').count(),0);
    if(delivery!=='qr')await form.locator('.sr-device-option').tap();
  }else assert.equal(await option.count(),0);
  await ask.tap();await layout(page);
  const requested=!['qr','unbound','missing-contact'].includes(delivery);
  assert.equal((await review.locator('.sr-route').innerText()).includes('QR'),!requested);
  assert.equal(await review.locator('.sr-owner-warning').count(),Number(requested));
  assert.equal(writes.length,0);
  if(process.env.ORDER_PREVIEW){
    await review.evaluate(el=>el.scrollIntoView({block:'end',behavior:'instant'}));
    await page.screenshot({path:process.env.ORDER_PREVIEW+'/delivery-review-'+width+'.png'});
  }
  await review.locator('.sr-primary').tap();
  if(requested){
    const receipt=page.locator('.sr-receipt');
    await receipt.waitFor();await page.locator('.sr-card').waitFor({state:'detached'});
    // The list is cleared before the refreshed pending count arrives.
    await page.locator('.sr-inbox[aria-busy=false]').waitFor();
    assert.equal(await page.locator('.platform-invite-card').count(),0);
    assert.equal(await page.locator('.sr-badge').isVisible(),false);
    assert.equal(await receipt.locator('.sr-link').getAttribute('href'),'#company/'+workspaceId+'/activation');
    if(delivery==='device')assert.equal(await receipt.locator('time').getAttribute('datetime'),expiresAt);
    else{
      assert.equal(await receipt.locator('time').count(),0);
      assert.match(await receipt.innerText(),/doğrulanamadı|could not be confirmed|Не удалось подтвердить|تعذّر تأكيد/);
    }
    assert.ok(!await page.evaluate(token=>document.documentElement.innerHTML.includes(token)||location.href.includes(token),writes[0].setupToken));
    await page.locator('.sr-refresh').tap();await page.locator('.sr-inbox[aria-busy=false]').waitFor();
    assert.ok(await receipt.isVisible());await layout(page);
    if(process.env.ORDER_PREVIEW)await page.screenshot({path:process.env.ORDER_PREVIEW+'/delivery-receipt-'+width+'.png'});
    await receipt.locator('.sr-link').tap();await page.waitForURL('**/#company/'+workspaceId+'/activation');
  }else{
    await page.locator('.platform-invite-card').first().waitFor({state:'attached'});
    assert.equal(await page.locator('.sr-receipt').isVisible(),false);
  }
  assert.equal(writes.length,1);
  assert.equal(writes[0].id,applicant.id);assert.match(writes[0].setupToken,/^[a-f0-9]{64}$/);
  assert.equal(writes[0].deliverToDevice,requested?true:undefined);
  assert.equal(writes[0].authorizeOwner,requested?true:undefined);
  assert.deepEqual(errors,[]);
});
