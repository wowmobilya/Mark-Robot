'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs');
for(const [engine,width,lang,access,scan] of [
  [chromium,360,'ar','اشتراك أو انضمام','رمز أو رابط'],
  [webkit,820,'fr','Abonnement ou accès','QR ou lien'],
  [chromium,1280,'en','Subscribe or join','QR or link'],
  [chromium,390,'tr','Abonelik veya katılım','QR veya bağlantı'],
  [chromium,412,'ru','Подписка или вход','QR или ссылка']
])test('Owner setup from company overview · '+lang,async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:810},isMobile:width<1000,hasTouch:true,serviceWorkers:'block',
    locale:lang,reducedMotion:lang==='ar'?'reduce':'no-preference',colorScheme:lang==='ar'?'dark':'light'});
  page.setDefaultTimeout(8000);
  const writes=[],errors=[],workspaceId=companies[0].id,overview='#company/'+workspaceId;
  let state='pending';
  page.on('pageerror',err=>errors.push(err.message));
  await start(page,lang,async (b,r)=>{
    const ok=data=>r.fulfill({json:{ok:true,...data}}).then(()=>true);
    if(b.action==='platform.company.list')return ok({companies:companies.map((c,i)=>i?c:{...c,accounts:0}),total:companies.length});
    if(b.workspaceId!==workspaceId)return;
    if(b.action==='platform.company.activation')return ok({state,name:'Test Owner',username:'owner',ownerId:workspaceId,canApprove:true});
    if(b.action==='platform.company.reissue'){writes.push(b);state='pending';return ok({});}
  });
  const go=hash=>page.evaluate(value=>{location.hash=value;},hash);
  await go(overview);
  const profile=page.locator('.platform-company-page'),guide=profile.locator('.platform-owner-guide');
  const action=guide.locator('a'),refresh=profile.locator('.platform-company-refresh');
  await action.waitFor();
  await layout(page);
  assert.equal(await action.getAttribute('href'),overview+'/activation');
  assert.ok((await action.boundingBox()).height>=44);
  assert.ok((await guide.textContent()).includes(access)&&(await guide.textContent()).includes(scan));
  if(process.env.ORDER_PREVIEW&&lang==='ar'){
    await guide.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await page.screenshot({path:process.env.ORDER_PREVIEW+'/owner-guide.png'});
  }
  const change=async value=>{
    state=value;await refresh.click();
    await profile.locator('[data-link-state="'+value+'"]').waitFor();
  };
  for(const value of ['active','owner_suspended','owner_expired','owner_unavailable']){
    await change(value);assert.equal(await guide.isVisible(),false);
  }
  await change('awaiting_approval');
  assert.equal(await guide.locator('small').isVisible(),false);
  assert.equal((await guide.innerText()).includes(access),false);
  assert.equal(await action.getAttribute('href'),overview+'/activation');
  await change('expired');await action.waitFor();
  await change('unissued');await action.waitFor();
  await change('pending');await action.waitFor();
  if(lang==='en'){await action.focus();await page.keyboard.press('Enter');}else await action.tap();
  const activation=profile.locator('section[data-company-tool=activation]');
  const issue=activation.locator(':scope > button'),form=activation.locator('form');
  await issue.waitFor();
  assert.equal(await guide.isVisible(),false);
  const invite=profile.locator('.platform-activation-invite'),qr=invite.locator('svg.platform-setup-qr');
  assert.equal(await invite.count(),0);
  await issue.click();await form.waitFor();
  assert.equal(await form.locator('p').textContent(),await guide.locator('small').textContent());
  await page.keyboard.press('Escape');await issue.waitFor();
  assert.equal(writes.length,0);
  await issue.click();await form.locator('[type=submit]').click();
  await qr.waitFor();
  await page.waitForFunction(()=>document.activeElement?.classList.contains('platform-activation-invite'));
  await layout(page);
  assert.equal(writes.length,1);assert.equal(writes[0].workspaceId,workspaceId);
  assert.match(writes[0].setupToken,/^[0-9a-f]{64}$/);
  assert.equal(await qr.getAttribute('data-invite-destination'),'app');
  const target=new URL(await invite.locator('[data-invite-link=app] input').inputValue());
  assert.equal(target.searchParams.get('setup'),workspaceId);
  assert.equal(target.hash,'#invite='+writes[0].setupToken);
  const box=await qr.boundingBox();
  assert.ok(box.y>=0&&box.y+box.height<=810,JSON.stringify(box));
  if(process.env.ORDER_PREVIEW&&lang==='ar')await page.screenshot({path:process.env.ORDER_PREVIEW+'/owner-qr.png'});
  await go(overview);await action.waitFor();
  assert.equal(await invite.isVisible(),false);
  await action.click();await qr.waitFor();
  await issue.click();await form.locator('[type=submit]').click();
  await page.waitForFunction(old=>document.querySelector('.platform-activation-invite output')?.value!==old,writes[0].setupToken);
  await qr.waitFor();assert.equal(writes.length,2);
  assert.equal(await invite.count(),1);
  assert.equal((await invite.locator('output').textContent()),writes[1].setupToken);
  await go('#companies');await page.locator('#platform-page-companies').waitFor();
  assert.equal(await page.locator('.platform-activation-invite').isVisible(),false);
  await go('#company/'+companies[1].id+'/activation');
  await activation.locator('h3').waitFor();
  assert.equal(await profile.locator('.platform-invite-card').count(),0);
  await go(overview+'/activation');await qr.waitFor();
  await change('awaiting_approval');
  assert.equal(await page.locator('.platform-activation-invite').count(),0);
  assert.equal(writes.length,2);
  assert.deepEqual(errors,[]);
});
