const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright'),path=require('node:path'),base=path.resolve(__dirname,'..');
const seen=require('./fixtures/seen-shell-prompts.cjs');
async function setup(t,engine,width){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width,height:860},hasTouch:width<1024,reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[];
  await context.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!=='https://dual.test')return r.abort();
    const file=path.resolve(base,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return r.abort();
    try{await r.fulfill({path:file})}catch{await r.fulfill({status:404,body:''})}
  });
  async function open(app){
    const p=await context.newPage();
    p.on('pageerror',e=>{errors.push(e.message);console.log(app,e.message.slice(0,110))});
    p.setDefaultTimeout(13000);await seen(p);
    await p.goto('https://dual.test/'+(app?app+'/':''));
    await p.locator('#mkWork').waitFor({state:'visible'});
    await p.locator('#wfStartupCover').waitFor({state:'hidden'});
    assert.equal(new URL(p.url()).pathname,app?'/'+app+'/':'/');
    if(app)assert.equal(await p.evaluate(()=>document.querySelector('link[rel=manifest]').href),'https://dual.test/'+app+'/manifest.webmanifest');
    return p;
  }
  return {open,errors};
}
async function snap(page,id){
  if(process.env.MARK_PREVIEW)await page.screenshot({path:path.join(base,'work','dual-'+id+'.png')});
}
test('Factory product → showroom sale → collection in the accounting app → Mark',async t=>{
  const {open,errors}=await setup(t,chromium,1280);
  const mark=await open(''),sales=await open('showroom'),finance=await open('accounting');
  await finance.evaluate(async()=>{
    await dbPut('products',{id:'p',name:'Test 606',priceA:160,priceB:140,barcode:'606',costing:{unitCostUSD:65}});
    await dbPut('companies',{id:'c',name:'Test Client',type:'external'}); S.companies=await dbGetAll('companies'); S.products=await dbGetAll('products');
  });
  await sales.bringToFront();
  await sales.waitForFunction(()=>S.products.length&&S.companies.length);
  await sales.locator('#mkWork .mk-entry .mk-primary').first().click();
  assert.equal(await sales.evaluate(()=>QBL_CART.items[0].product.id),'p');
  await sales.evaluate(()=>{
    selectInvTypeAndContinue('external');
    document.getElementById('invCoSel').value='c';onCoSelect();S.invTier='A';S.kdvEnabled=false;
    addItemToInv(S.products[0]);document.getElementById('sumDeposit').value='20';
  });
  await sales.evaluate(()=>Promise.all([saveInvoice(),saveInvoice()]));
  assert.deepEqual(await sales.evaluate(()=>S.invoices.map(i=>[i.grandTotal,i.remainingUSD])),[[160,140]]);
  assert.equal(new URL(sales.url()).pathname,'/showroom/');
  await finance.bringToFront();
  await finance.locator('#mkWork .mk-queue .mk-primary').waitFor();
  assert.equal(await finance.evaluate(()=>WFBusinessLedger.summary(S).due),140);
  assert.deepEqual(await finance.evaluate(()=>{const d=WFBusinessLedger.summary(S);return [d.sales,d.received,d.review]}),[160,20,false]);
  await finance.locator('[data-mk-panel=daily]').click();
  await snap(finance,'with-sale');
  await finance.locator('#mkWork .mk-queue .mk-primary').click();
  const amount=finance.locator('#pmNewAmt');await amount.click();await amount.pressSequentially('30');assert.equal(await amount.inputValue(),'30');
  await finance.evaluate(()=>Promise.all([addPaymentToInv(),addPaymentToInv()]));
  assert.deepEqual(await finance.evaluate(()=>[S.payments.length,S.invoices[0].remainingUSD]),[1,110]);
  await mark.bringToFront();
  await mark.waitForFunction(()=>S.invoices.length===1&&S.payments.length===1);
  assert.equal(await mark.evaluate(()=>WFBusinessLedger.summary(S).due),110);
  await mark.evaluate(()=>showPage('finance'));
  await mark.locator('#mkFinance .mk-queue .mk-entry').waitFor();
  await sales.bringToFront();await sales.reload();
  await sales.waitForFunction(()=>window.WFBusinessApp==='showroom'&&document.querySelector('#wfHomeMetrics [data-mk-panel]'));
  assert.equal(await sales.evaluate(()=>S.invoices[0].remainingUSD),110);
  // Two collections from the same opening snapshot must both survive.
  const result=await sales.evaluate(async()=>{
    const inv=S.invoices[0];
    const collect=amount=>{
      const row={...S.payments[0],id:'new-'+amount,amount,originalAmount:amount,amountUSD:amount};
      return wfWriteBatch([{store:'payments',value:row},invoicePaymentChange(inv,row,null)]);
    };
    await Promise.all([collect(11),collect(14)]);
    const saved=await dbGet('invoices',inv.id);
    const before=await dbGet('settings','main'),counter='nextNoExt',prefix='prefixExt';
    const write=async id=>wfWriteBatch([{store:'invoices',value:{id,companyId:'c',invNo:'A5001'}},
      {store:'settings',invoiceCounter:{counter,prefix,fallback:5000},value:{...before,nextNoExt:before.nextNoExt+1}}]);
    const race=await Promise.allSettled([write('left'),write('right')]);
    return [saved.remainingUSD,saved.payments.length,race.filter(x=>x.status==='fulfilled').length,
      race.find(x=>x.status==='rejected')?.reason.message,(await dbGetAll('invoices')).length];
  });
  assert.deepEqual(result,[85,3,1,'INVOICE_COUNTER_CHANGED',2]);
  assert.deepEqual(errors,[]);
});
for(const [engine,width] of [[chromium,390],[webkit,820]])test(engine.name()+' business navigation '+width,async t=>{
  const {open,errors}=await setup(t,engine,width);
  for(const app of ['accounting','showroom']){
    const p=await open(app);
    await p.locator('#wfHomeLayout .wf-greeting-flip').waitFor();
    await p.locator('#wfHomeMetrics').waitFor();
    await p.waitForTimeout(350);
    await snap(p,app+'-dash'+width);
    await p.locator('#wfHomeMetrics [data-mk-panel='+ (app==='accounting'?'factory':'daily')+']').tap();
    if(app==='accounting'){
      for(const tab of ['factory','daily','factory'])await p.locator('.mk-tabs [data-tab='+tab+']').tap();
      await p.locator('#mkWork [data-mk-route=product-costs]').waitFor();
    }
    assert.equal(await p.locator('#mkWork [aria-pressed=true]').first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(62, 124, 149)');
    await snap(p,app+width);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const target=app==='showroom'?'cart':'cashboxes';
    await p.locator('#mkWork'+' [data-mk-route='+target+']').first().tap();
    await p.locator('#page-'+target+'.active').waitFor();
    await p.reload();await p.locator('#page-'+target+'.active').waitFor();
    assert.equal(new URL(p.url()).pathname,'/'+app+'/');
  }
  assert.deepEqual(errors,[]);
});
