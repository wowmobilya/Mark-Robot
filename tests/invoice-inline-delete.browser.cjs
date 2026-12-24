'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright'),path=require('node:path'),base=path.resolve(__dirname,'..');
const seen=require('./fixtures/seen-shell-prompts.cjs');

for(const engine of [chromium,webkit])test('In-card invoice deletion preserves checks, cancellation and batch safety in '+engine.name(),async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:712,height:1067},hasTouch:true,locale:'ar',
    isMobile:true,reducedMotion:engine===webkit?'reduce':'no-preference',serviceWorkers:'block'});
  page.setDefaultTimeout(9000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!=='https://inline.test'||r.request().method()!=='GET')return r.abort();
    if(u.pathname.endsWith('/wow-cloud-config.js'))return r.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
    const file=path.resolve(base,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return r.abort();
    try{await r.fulfill({path:file})}catch{await r.fulfill({status:404,body:''})}
  });
  await seen(page);
  await page.goto('https://inline.test/accounting/');
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.locator('#mkWork').waitFor();
  await page.evaluate(()=>{
    setLang('ar');
    const customer={id:'c',name:'معرض الأثاث التجريبي',type:'external'};
    const invoice={id:'i',invNo:'WA-2048',companyId:'c',companyName:customer.name,regDate:WOWStatementCore.today(),
      companyType:'external',currency:'USD',items:[],grandTotal:850};
    const payment={id:'r',amountUSD:300,amount:300,invoiceId:'i',companyId:'c',date:WOWStatementCore.today(),receiptType:'cash'};
    Object.assign(S,{companies:[customer],invoices:[invoice],payments:[payment,{...payment,id:'r2',invoiceId:'other'}],invTabFilter:'all'});
    showPage('invoices');renderInvList();
    window.batches=[];
    wfWriteBatch=async ops=>{
      batches.push(ops);
      if(batches.length===1)throw new Error('Simulated rejection');
      await new Promise(done=>window.finishDelete=done);
    };
  });
  const card=page.locator('.inv-card.wow-record').first(),toggle=card.locator('.wf-business-card-toggle');
  const del=card.locator('[onclick^="deleteInv("]'),panel=card.locator('.wf-invoice-confirm');
  const review=panel.locator('#dmReviewed'),accept=panel.locator('#dmResponsibility'),submit=panel.locator('#dmDeleteBtn');
  await toggle.tap();
  await page.evaluate(()=>{
    window.originalAccess=window.WFAccountAccess;
    window.WFAccountAccess={...originalAccess,allow:key=>key!=='invoices.delete'&&originalAccess.allow(key)};
  });
  await del.tap();
  assert.equal(await panel.count(),0);
  await page.evaluate(()=>window.WFAccountAccess=originalAccess);
  await del.tap();
  await panel.waitFor();
  assert.ok(await page.locator('#deleteModal').evaluate(el=>el.inert&&!el.classList.contains('open')));
  assert.match(await panel.innerText(),/WA-2048/);
  assert.match(await panel.innerText(),/الدفعات/);
  assert.ok(await accept.isHidden()&&await submit.isDisabled());
  await review.tap();await accept.tap();await review.tap();
  assert.ok(await accept.isHidden()&&await submit.isDisabled());
  await review.tap();
  assert.ok(!await accept.isChecked()&&await submit.isDisabled());
  await panel.locator('#dmCancelBtn').tap();
  assert.equal(await panel.count(),0);
  assert.equal(await page.evaluate(()=>batches.length),0);
  await del.tap();await review.tap();
  await page.keyboard.press('Escape');
  await panel.waitFor({state:'detached'});
  assert.equal(await page.locator('#deleteModal #dmChecks').count(),1);
  if(await del.isHidden())await toggle.tap();
  await del.tap();await review.tap();
  await page.evaluate(()=>{document.querySelector('#invListContainer').replaceChildren();});
  await page.locator('#deleteModal #dmChecks').waitFor({state:'attached'});
  assert.equal(await page.evaluate(()=>batches.length),0);
  await page.evaluate(()=>{renderInvList()});
  await toggle.tap();await del.tap();
  assert.ok(!await review.isChecked()&&await accept.isHidden());
  await review.tap();await accept.tap();
  if(engine===chromium&&process.env.WF_INLINE_SCREENSHOT){
    await card.evaluate(n=>n.scrollIntoView({behavior:'instant',block:'center'}));
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(320);
    await card.screenshot({path:process.env.WF_INLINE_SCREENSHOT});
  }
  await page.setViewportSize({width:340,height:760});
  assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await submit.tap();
  await panel.locator('#dmFailure').waitFor();
  assert.equal(await page.evaluate(()=>S.invoices.length),1);
  await page.evaluate(()=>{executeDM();executeDM()});
  await page.waitForFunction(()=>typeof window.finishDelete==='function');
  assert.equal(await page.evaluate(()=>batches.length),2);
  assert.ok(await submit.isDisabled()&&await panel.locator('#dmCancelBtn').isDisabled());
  await page.evaluate(()=>finishDelete());
  await page.waitForFunction(()=>!document.querySelector('.wf-invoice-confirm')&&document.querySelector('#deleteModal #dmChecks'));
  assert.deepEqual(await page.evaluate(()=>[batches[1],S.invoices.length,S.payments.map(p=>p.id)]),[
    [{store:'invoices',type:'delete',id:'i'},{store:'payments',type:'delete',id:'r'}],0,['r2']]);
  await page.evaluate(()=>{window.fixtureChecks=0;openDM('Record',()=>{window.fixtureChecks++})});
  const dialog=page.locator('#deleteModal.open');
  await dialog.locator('#dmReviewed').press('Space');
  assert.ok(await dialog.locator('#dmDeleteBtn').isDisabled());
  await dialog.locator('#dmResponsibility').press('Space');
  await dialog.locator('#dmDeleteBtn').tap();
  assert.equal(await page.evaluate(()=>fixtureChecks),1);
  assert.deepEqual(errors,[]);
});
