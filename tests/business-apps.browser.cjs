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
  await mark.locator('.mk-today').waitFor({state:'attached'});
  assert.equal(await mark.locator('#mkWork [data-workspace=accounting]').getAttribute('aria-pressed'),'true');
  assert.equal(await mark.locator('html').getAttribute('data-mk-tone'),'cad');
  assert.equal(await mark.evaluate(()=>new URL(WFMarkSectionIcons.artwork('cad'),location.href).pathname),'/assets/mark-section/cad.webp');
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
    assert.equal(await p.locator('#mkWork [data-mk-app=main]').count(),0);
    assert.equal(await p.locator('#wfGreetingRobot .wf-robot-face').isVisible(),false);
    assert.doesNotMatch(await p.locator('#wfGreetingRobot').innerText(),/مارك رو?بوت|Mark Robot/i);
    assert.doesNotMatch(await p.locator('#wfSidebarBrand').evaluate(el=>getComputedStyle(el,'::before').backgroundImage),/mark-face/);
    const cardSettings=await p.evaluate(()=>JSON.stringify(S.settings?.smartCard||null));
    for(const face of ['wfPrayer','wfGreetingWeather','greetingCard']){
      await p.locator('.mk-today button[aria-controls='+face+']').tap();
      await p.locator('.wf-greeting-flip[data-smart-face='+face+']').waitFor();
      if(face==='wfPrayer')await p.locator('#wfPrayerOpen').waitFor({state:'visible'});
      await p.locator('.wf-smart-page[aria-controls=wfGreetingRobot]').tap();
      await p.locator('.wf-greeting-flip[data-smart-face=wfGreetingRobot] .mk-today').waitFor();
    }
    assert.equal(await p.evaluate(()=>JSON.stringify(S.settings?.smartCard||null)),cardSettings);
    await p.evaluate(()=>showToast('Test','in'));
    assert.equal(await p.locator('.toast .wf-expression-avatar').count(),0);
    await p.locator('.toast .toast-close').last().click();
    await p.locator('#wfHomeMetrics [data-mk-panel='+ (app==='accounting'?'factory':'daily')+']').tap();
    if(app==='accounting'){
      for(const tab of ['factory','daily','factory'])await p.locator('.mk-tabs [data-tab='+tab+']').tap();
      await p.locator('#mkWork [data-mk-route=product-costs]').waitFor();
    }
    const fill=app==='accounting'?'rgb(15, 48, 92)':'rgb(66, 123, 148)';
    // The accounting workspace has two distinct controls. A selected
    // tab sits on the white surface. The active category uses the navy fill.
    if(app==='accounting'){
      const current=p.locator('#mkWork .mk-tabs [aria-pressed=true]');
      assert.equal(await current.count(),1);
      assert.deepEqual(await current.evaluate(el=>[el.dataset.tab,getComputedStyle(el).backgroundColor,getComputedStyle(el).color]),['factory','rgb(255, 255, 255)','rgb(36, 79, 134)']);
    }
    assert.equal(await p.locator('#mkWork .mk-categories [aria-pressed=true]').first().evaluate(el=>getComputedStyle(el).backgroundColor),fill);
    assert.equal(await p.locator('#mkWork .mk-palette').count(),0);
    assert.equal(await p.locator('#themeBtn').isVisible(),false);
    const appearance=async()=>{
      await p.evaluate(()=>showPage('settings'));
      await p.locator('#wf-settings-tab-appearance').tap();
      await p.locator('#stab-appearance .mk-palette').waitFor();
    };
    if(app==='accounting'){
      const main=p.locator('#mkWork .mk-banner .mk-primary');
      const style=await main.evaluate(el=>{
        const s=getComputedStyle(el);
        return [s.backgroundColor,s.color,s.borderRadius,el.getBoundingClientRect().height>=44];
      });
      assert.deepEqual(style,[fill,'rgb(255, 255, 255)','14px',true]);
      const tool=p.locator('#mkWork .mk-tools button').first();
      assert.deepEqual(await tool.evaluate(el=>{
        const s=getComputedStyle(el);
        // Mark keeps a tiny nonzero duration so transitionend can still fire.
        return [s.flexDirection,s.borderRadius,el.getBoundingClientRect().height>=44,parseFloat(s.transitionDuration)<.001];
      }),['row','15px',true,true]);
      await tool.focus();
      assert.equal(await tool.evaluate(el=>el===document.activeElement),true);
      await appearance();
      const picker=p.locator('#stab-appearance .mk-palette');
      const waitForPalette=async tone=>{
        const color=tone==='cad'?'rgb(78, 95, 111)':'rgb(11, 117, 110)';
        assert.equal(await picker.locator('input:checked').inputValue(),tone);
        await p.evaluate(()=>showPage('dashboard'));
        await main.waitFor();
        // Paint can land one frame after the native change event in Chromium.
        await p.waitForFunction(value=>getComputedStyle(document.querySelector('#mkWork .mk-banner .mk-primary')).backgroundColor===value,color,{timeout:1500});
        assert.equal(await main.evaluate(el=>getComputedStyle(el).backgroundColor),color);
        await appearance();
        assert.equal(await p.locator('#stab-app-identity .mk-palette input:checked').inputValue(),tone);
      };
      for(const tone of ['teal','cad','teal']){
        await picker.locator('input[value='+tone+']').tap();
        await waitForPalette(tone);
      }
      await p.evaluate(()=>showPage('dashboard'));
      await p.reload();
      await p.locator('#wfHomeMetrics [data-mk-panel=factory]').tap();
      await appearance();
      await waitForPalette('teal');
      await picker.locator('input[value=cad]').tap();
      await waitForPalette('cad');
    }else{
      await appearance();
      const selector='#stab-appearance .mk-palette';
      await p.locator(selector+' input[value=management]').tap();
      assert.equal(await p.locator('html').getAttribute('data-mk-tone'),'management');
      assert.equal(await p.locator('#stab-app-identity .mk-palette input:checked').inputValue(),'management');
      await p.evaluate(()=>showPage('dashboard'));
      await p.reload();
      await p.locator('#wfHomeMetrics').waitFor();
      assert.equal(await p.locator('html').getAttribute('data-mk-tone'),'management');
      await p.locator('#wfHomeMetrics [data-mk-panel=daily]').tap();
      await appearance();
      await p.locator(selector+' input[value=ocean]').tap();
      assert.equal(await p.locator('html').getAttribute('data-mk-tone'),null);
    }
    await p.evaluate(()=>showPage('dashboard'));
    await snap(p,app+width);
    await p.evaluate(()=>showPage('settings'));
    await p.locator('#wf-settings-tab-appearance').tap();
    const swatches=p.locator('#stab-appearance .mk-palette');
    assert.equal(await swatches.locator('input').count(),6);
    await swatches.locator('input[value=forest]').tap();
    assert.equal(await p.evaluate(key=>localStorage.getItem('wf.'+key+'.tone.v1'),app),'forest');
    assert.equal(await p.locator('#stab-app-identity .mk-palette input:checked').inputValue(),'forest');
    await swatches.locator('.mk-reset-tone').tap();
    assert.equal(await swatches.locator('input:checked').inputValue(),app==='accounting'?'management':'ocean');
    await p.evaluate(()=>showPage('dashboard'));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const target=app==='showroom'?'cart':'cashboxes';
    await p.locator('#mkWork'+' [data-mk-route='+target+']').first().tap();
    await p.locator('#page-'+target+'.active').waitFor();
    await p.reload();await p.locator('#page-'+target+'.active').waitFor();
    assert.equal(new URL(p.url()).pathname,'/'+app+'/');
  }
  assert.deepEqual(errors,[]);
});

test('price fallback, live refresh, filters and existing cart stay consistent across applications',async t=>{
 const {open,errors}=await setup(t,chromium,390);
 const sales=await open('showroom'),office=await open('accounting');
 const put=priceA=>office.evaluate(async priceA=>{
   await dbPut('products',{id:'p6',name:'Table 606',barcode:'606',priceA,priceB:0,type:'other'});
 },priceA);
 await put(150);await sales.bringToFront();
 const search=sales.locator('#mkWork .mk-stock input.mk-find');
 const bar=sales.locator('#mkWork .mk-stock .mk-filters');
 await sales.locator('#mkWork .mk-stock .mk-entry').waitFor();
 await bar.locator('button').nth(1).tap();
 await search.fill('606');await search.focus();
 assert.match(await sales.locator('.mk-stock .mk-fallback').innerText(),/A/);
 await sales.locator('#mkWork .mk-stock .mk-primary').tap();
 await search.focus();
 await sales.evaluate(()=>window.dispatchEvent(new CustomEvent('wf-cloud-data-change',{detail:{stores:['payments']}})));
 assert.equal(await search.evaluate(n=>n===document.activeElement),true);
 await search.blur();await put(162);
 await sales.waitForFunction(()=>S.products[0]?.priceA===162&&QBL_CART.items[0]?.product?.priceA===162);
 assert.equal(await search.inputValue(),'606');
 assert.match(await bar.locator('[aria-pressed=true]').innerText(),/B$/);
 const check=await sales.evaluate(()=>{
   const product=S.products[0];
   Object.assign(QBL,{currentProduct:product,selectedTier:'B',pendingQty:2});
   qblBuildResult(product,'B',true);
   return [document.getElementById('qblPriceRows').textContent,document.getElementById('qblQtyTotal').textContent];
 });
 assert.match(check[0],/162\.00/);assert.match(check[1],/324\.00/);
 await sales.locator('#mkWork [data-mk-route=cart]').first().tap();
 await sales.locator('#page-cart.active').waitFor();
 await sales.locator('[data-section=cart] button:visible,#wfCartCreateInvoice:visible').filter({hasText:/فاتورة|invoice/i}).first().tap();
 await sales.waitForFunction(()=>S.invItems[0]?.priceUSD===162);
 assert.deepEqual(errors,[]);
});
test('cancelled invoices reject late collections, keep form data and do not write orphan payments',async t=>{
 const {open,errors}=await setup(t,chromium,1240);
 const p=await open('accounting');
 const result=await p.evaluate(async()=>{
   const inv={id:'i',companyId:'c',companyName:'Test',currency:'USD',grandTotal:12,regDate:WOWStatementCore.today(),invNo:'T1',payments:[]};
   await dbPut('companies',{id:'c',name:'Test',type:'external'});S.companies=await dbGetAll('companies');
   await dbPut('invoices',inv);S.invoices=await dbGetAll('invoices');openPaymentMgmt('i');
   document.getElementById('pmNewAmt').value='5';
   document.getElementById('pmNewNote').value='cash';
   await dbPut('invoices',{...inv,status:'cancelled'});
   await addPaymentToInv();
   return [(await dbGetAll('payments')).length,(await dbGet('invoices','i')).status,
     document.getElementById('pmNewAmt').value,document.getElementById('pmNewNote').value,addPaymentToInv.pending];
 });
 assert.deepEqual(result,[0,'cancelled','5','cash',false]);assert.deepEqual(errors,[]);
});
