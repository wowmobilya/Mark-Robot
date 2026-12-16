'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(__dirname,'..'),origin='https://workspace.test';

async function open(t,engine,app,width,height,lang){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<1024,serviceWorkers:'block',
    locale:lang,reducedMotion:engine===webkit?'reduce':'no-preference'});
  p.setDefaultTimeout(10000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({
      contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'
    });
    const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(p);
  await p.goto(origin+'/'+app+'/');
  await p.locator('#mkWork').waitFor();
  await p.locator('#wfStartupCover').waitFor({state:'hidden'});
  await p.evaluate(()=>WFAccountAccess.service.bootstrapOwner({
    name:'Demo',username:'demo_account',password:'Local-Owner-Test-659'
  }));
  await p.locator('#wfHomeQuickTools').waitFor();
  await p.evaluate(lang=>{
    setLang(lang);
    S.companies=Array.from({length:48},(_,i)=>({id:'c'+i,name:'Client '+i,type:i%2?'external':'internal_wholesale'}));
    S.products=Array.from({length:48},(_,i)=>({id:'p'+i,name:'Table '+i,type:i%2?'coffee_table':'tv_table',barcode:'606'+i,priceA:100}));
    S.invoices=S.companies.map((c,i)=>({id:'inv'+i,companyId:c.id,companyName:c.name,
      companyType:c.type,invNo:'REF'+i,grandTotal:20,items:[]}));
  },lang);
  await p.evaluate(()=>document.fonts.ready);
  await p.context().setOffline(true);
  return {p,errors};
}

const settle=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));

async function visit(p,route){
  await p.evaluate(id=>showPage(id),route);
  const page=p.locator('#page-'+route+'.active');
  await page.waitFor();
  await settle(p);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+' document overflow');
  return page;
}
for(const [engine,width,height,lang] of [[chromium,320,640,'ar'],[webkit,820,720,'fr'],[chromium,1440,900,'en']]){
  test('accounting pagination, cross-page filters, scroll and cash preview '+width,async t=>{
    const {p,errors}=await open(t,engine,'accounting',width,height,lang);
    await p.evaluate(()=>{
      S.invoices.forEach((inv,i)=>Object.assign(inv,{currency:'USD',regDate:'2025-01-01',deliveryDate:'2025-01-12',delivered:i!==47}));
      S.invoices[47].depositUSD=21;
    });
    const fill=async (field,value)=>{
      if(width!==820)return field.fill(value);
      await field.tap();
      const keyboard=p.locator('#wfTouchKeyboardEditor:not([hidden])');
      await keyboard.evaluate((el,text)=>{
        el.setSelectionRange(0,el.value.length);
        const data=new DataTransfer();data.setData('text/plain',text);
        el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));
      },value);
      await p.locator('#wfTouchKeyboard .wf-tk-done').tap();
    };
    const co=await visit(p,'companies');
    await co.locator('.wow-range button:last-child').first().click();
    assert.equal(await co.locator('.wow-range bdi').first().textContent(),'37–48 / 48');
    await co.locator('.wow-refine').click();
    await co.locator('[data-wow-status=credit]').click();
    assert(await co.locator('.wow-status-bar').isHidden());
    await co.locator('#coGrid').getByText('Client 47',{exact:true}).first().waitFor();
    assert(!(await co.locator('#coGrid').innerText()).includes('Client 1'));
    await co.locator('.wow-refine').click();
    await co.locator('[data-wow-status=allStatus]').click();
    assert(await co.locator('.wow-status-bar').isHidden());
    await fill(co.locator('#coSearch'),'Client 45');
    await p.waitForFunction(()=>document.querySelector('#coGrid').textContent.includes('Client 45')&&document.querySelector('#page-companies .wow-range').hidden);
    await co.locator('.wow-clear').click();
    await co.locator('.wow-range').first().waitFor();
    await p.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    const reading=p.locator('button.wow-reading');
    await reading.waitFor();
    assert(await p.evaluate(()=>scrollY>innerHeight));
    await reading.click();
    await p.locator('.wow-reading.is-return').waitFor();
    assert((await p.evaluate(()=>scrollY))<8);
    await reading.click();
    // WebKit refines the intrinsic heights of previously unpainted cards.
    await p.waitForFunction(()=>scrollY>innerHeight&&Math.abs(document.documentElement.scrollHeight-innerHeight-scrollY)<=2);
    await p.evaluate(()=>scrollTo({top:1450,behavior:'instant'}));
    await reading.waitFor();
    await reading.click();
    await p.locator('.wow-reading.is-return').waitFor();
    await reading.click();
    await p.waitForFunction(()=>Math.abs(scrollY-1450)<=2);
    const invoices=await visit(p,'invoices');
    await invoices.locator('.wow-refine').click();
    await invoices.locator('[data-wow-status=late]').click();
    assert(await invoices.locator('.wow-status-bar').isHidden());
    assert.match(await invoices.locator('#invListContainer').innerText(),/REF47/);
    assert.doesNotMatch(await invoices.locator('#invListContainer').innerText(),/REF46/);
    await p.evaluate(()=>openPaymentMgmt('inv0'));
    await p.waitForFunction(()=>document.querySelectorAll('#pmReceiptTypeGrid .pm-receipt-type svg').length===9);
    await fill(p.locator('#pmNewAmt'),'7');
    const projectedPayment=p.locator('#wowPaymentAfter');
    await projectedPayment.waitFor();
    assert.match(await projectedPayment.textContent(),/13|١٣/);
    assert.equal(await p.evaluate(()=>S.payments.length),0);
    const cash=await visit(p,'cashboxes');
    await cash.locator('select[name=currency]').selectOption('USD');
    await cash.locator('select[name=type]').selectOption('transfer');
    await cash.locator('select[name=target]').selectOption('TRY');
    await fill(cash.locator('[name=amount]'),width===820?'10.25':'١٠٫٢٥');
    await fill(cash.locator('[name=received]'),width===820?'400.50':'۴۰۰,۵۰');
    const projected=cash.locator('.wow-projection');
    await projected.waitFor();
    assert.match(await projected.textContent(),/10[.,]25/);
    assert.match(await projected.textContent(),/400[.,]50/);
    await cash.locator('form button[type=submit]').click();
    await p.waitForFunction(()=>document.querySelector('.cashboxes [name=amount]').value==='');
    await cash.locator('.cashbox-overview output').filter({hasText:/10[.,]25/}).waitFor();
    assert.deepEqual(errors,[]);
  });
}
for(const [engine,width,height] of [[chromium,320,640],[webkit,740,360],[chromium,1920,1080]]){
  test('showroom tier, quantity, stale product and rapid submit '+width,async t=>{
    const {p,errors}=await open(t,engine,'showroom',width,height,'ar');
    await p.evaluate(()=>{S.products[0].priceB=80;QBL.pendingQty=7;});
    const page=await visit(p,'products');
    const button=page.locator('[data-product-id="p0"] .wow-options');
    const quick=page.locator('[data-product-id="p1"] .wow-add-cart');
    await quick.click();
    assert.deepEqual(await p.evaluate(()=>QBL_CART.items.map(i=>[i.product.id,i.qty,i.tier])),[['p1',1,'A']]);
    assert.equal(await p.locator('dialog.wow-basket-sheet[open]').count(),0);
    if(width<=740)await button.tap();else await button.click();
    const sheet=p.locator('dialog.wow-basket-sheet[open]');
    await sheet.waitFor();
    const submit=sheet.locator('button[type=submit]');
    await sheet.locator('fieldset button').nth(1).click();
    await sheet.locator('input').fill('1.5');
    assert(await submit.isDisabled());
    await sheet.locator('input').fill('3');
    assert.match(await sheet.locator('output').textContent(),/240/);
    await p.evaluate(()=>{S.products[0].priceB=81;});
    await submit.click();
    assert(await submit.isDisabled());
    assert.equal(await p.evaluate(()=>QBL_CART.items.length),1);
    await p.keyboard.press('Escape');
    await p.locator('dialog.wow-basket-sheet').waitFor({state:'detached'});
    await button.click();
    await sheet.locator('fieldset button').nth(1).click();
    await sheet.locator('.wow-step button:last-child').click();
    assert.match(await sheet.locator('output').textContent(),/162/);
    assert(await sheet.evaluate(el=>{const b=el.getBoundingClientRect();return b.top>=-1&&b.bottom<=innerHeight+1&&b.width<=innerWidth&&el.scrollWidth<=el.clientWidth+1;}));
    const box=await submit.boundingBox();
    assert(box.y>=0&&box.y+box.height<=height);
    await submit.evaluate(b=>{for(let i=0;i<16;i++)b.click();});
    await sheet.waitFor({state:'hidden'});
    assert.deepEqual(await p.evaluate(()=>[QBL.pendingQty,...QBL_CART.items.map(i=>[i.product.id,i.qty,i.tier])]),[7,['p1',1,'A'],['p0',2,'B']]);
    assert.deepEqual(errors,[]);
  });
}
