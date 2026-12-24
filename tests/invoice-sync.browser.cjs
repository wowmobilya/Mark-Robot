'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const {chromium,webkit}=require('playwright');
const asset = name => path.resolve(__dirname,'../modules/business-apps',name);

for(const engine of [chromium,webkit])test('invoice sync badges keep the invoice, locale and access in sync · '+engine.name(),async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({
    locale:'ar',hasTouch:true,viewport:engine===chromium?{width:390,height:820}:{width:712,height:1050}
  });
  await page.route('**/*',route=>route.abort());
  await page.setContent([
    '<style>.inv-card-badges{display:flex;flex-wrap:wrap}.inv-card{max-width:88%;margin:0 auto;overflow-wrap:anywhere}</style>',
    '<section id="page-invoices" class="active">',
    '<div id="invListContainer"><article class="inv-card" data-invoice-id="1" data-invoice-id-kind="number">',
    '<div class="inv-card-badges"><span>فاتورة مبيعات</span></div></article>',
    '<article class="inv-card" data-invoice-id="1" data-invoice-id-kind="string"><div class="inv-card-badges"></div></article></div>',
    '</section>',
    '<section id="page-payment-management"><div id="pmHistoryList">',
    '<article class="pay-item" data-payment-id="1"><div class="pay-item-info"><div><span>دفعة</span></div></div></article>',
    '</div></section>'
  ].join(''));
  await page.evaluate(()=>{
    const root=document.documentElement;
    root.lang='ar';root.dir='rtl';
    root.dataset.markApp='accounting';
    root.dataset.wfAccountState='ready';
    window.WFBusinessApp='accounting';
    window.permission=true;
    window.paymentPermission=true;
    window.requests=0;
    window.WFAccountAccess={can:grant=>grant==='payments.view'?paymentPermission:permission};
    window.recordSync=new Map([[1,'queued']]);
    window.WFCloudSyncEngine={recordStatuses:async(store,ids)=>{
      if(store==='payments')return new Map(ids.map(id=>[id,'local']));
      if(store!=='invoices')throw Error('Unexpected store');
      requests++;
      return new Map(ids.filter(id=>recordSync.has(id)).map(id=>[id,recordSync.get(id)]));
    }};
  });
  await page.addStyleTag({path:asset('invoice-sync.css')});
  await page.addScriptTag({path:asset('invoice-sync.js')});
  const badges=page.locator('.wf-invoice-sync');
  await badges.first().waitFor();
  assert.deepEqual(await badges.allTextContents(),['بانتظار المزامنة']);
  assert.equal(await badges.first().locator('..').locator('..').getAttribute('data-invoice-id-kind'),'number');
  assert.ok(await badges.first().evaluate(badge=>badge.scrollWidth<=badge.clientWidth+1));
  assert.equal(await page.evaluate(()=>requests),1,'status changes inside a badge cannot loop a list query');
  await page.evaluate(()=>{
    recordSync.set(1,'review');
    recordSync.set('1','synced');
    window.dispatchEvent(new Event('wf-cloud-record-status-change'));
  });
  await page.locator('[data-sync-state=synced]').waitFor();
  assert.deepEqual(await badges.allTextContents(),['تحتاج مراجعة','تمّت المزامنة']);
  await page.evaluate(()=>document.documentElement.lang='en');
  await page.getByText('Needs review',{exact:true}).waitFor();

  await page.evaluate(()=>document.querySelector('#page-payment-management').classList.add('active'));
  const paymentBadge=page.locator('.pay-item .wf-invoice-sync');
  await paymentBadge.waitFor();
  assert.equal(await paymentBadge.textContent(),'Saved on device');
  await page.evaluate(()=>{
    paymentPermission=false;
    window.dispatchEvent(new Event('wf-account-access-change'));
  });
  await paymentBadge.waitFor({state:'detached'});
  assert.equal(await page.locator('#invListContainer .wf-invoice-sync').count(),2);

  // End the grant before a pending UI read resolves. Rows from that read
  // must disappear immediately and must not be painted back into the list.
  await page.evaluate(()=>{
    window.testReceiptReady=null;
    WFCloudSyncEngine.recordStatuses=()=>new Promise(resolve=>{testReceiptReady=resolve});
    window.dispatchEvent(new Event('wf-cloud-record-status-change'));
  });
  await page.waitForFunction(()=>typeof testReceiptReady==='function');
  await page.evaluate(()=>{
    permission=false;
    window.dispatchEvent(new Event('wf-account-access-change'));
    testReceiptReady(new Map([[1,'synced'],['1','synced']]));
  });
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await badges.count(),0);
});
