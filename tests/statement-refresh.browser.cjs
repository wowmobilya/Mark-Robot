'use strict';
// Offline demo data and a real statement with two invoice currencies.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..'),origin='https://print-fixture.test';
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
const screenshot=async(page,key)=>{
  const dir=process.env.WOW_STATEMENT_UI;
  if(dir)await page.screenshot({path:path.join(dir,key+'-'+engine.name()+'.png'),animations:'disabled'});
};

async function fixture(t){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:934},locale:'ar',hasTouch:true,isMobile:true,
    serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  if(process.env.WOW_STATEMENT_DEBUG)page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180));});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.protocol==='blob:')return route.continue();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({
      contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'
    });
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(page);
  await page.goto(origin+'/accounting/');
  await page.locator('#mkWork').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.evaluate(()=>WFAccountAccess.service.bootstrapOwner({name:'Demo',username:'print_fixture',password:'Local-only-fixture-772'}));
  await page.locator('#wfHomeQuickTools').waitFor();
  await page.evaluate(()=>{
    setLang('ar');
    const date=WOWStatementCore.today();
    S.companies=[{id:'company',name:'شركة الاختبار',type:'external',country:'FR',city:'Paris'}];
    S.invoices=[{id:'sample',companyId:'company',companyType:'external',companyName:S.companies[0].name,
      invNo:'DEMO-101',currency:'USD',date,regDate:date,printLang:'ar',subtotalUSD:120,discountUSD:0,grandTotal:120,
      totalPaidUSD:0,remainingUSD:120,payments:[],totalCBM:0.15,totalPackets:1,
      items:[{name:'طاولة جانبية',qty:2,priceUSD:60,totalUSD:120,dimensions:'48 × 45 × 55',packets:1,cbm:0.075}]}];
    S.payments=[];
    showPage('invoices');

    S.invoices.push({...S.invoices[0],id:'second',invNo:'DEMO-102',currency:'EUR',usdEur:0.9});
    wfOpenStatement('company');
  });
  return {page,errors};
}

test('statement settings preserve localized format, currency activity and preview on touch',async t=>{
  const {page,errors}=await fixture(t);
  const box=page.locator('#wfsa'),settings=box.locator('.wsa-print-options');
  await box.waitFor();
  await screenshot(page,'statement-home-phone');
  await page.setViewportSize({width:768,height:1024});
  await screenshot(page,'statement-home-tablet');
  await page.setViewportSize({width:390,height:934});
  const figures=box.locator('#wfsaFigures');
  assert.equal(await figures.getAttribute('data-balance'),'due');
  await figures.tap();
  const groups=box.locator('.wsa-fx-card');
  await groups.first().waitFor();
  const currencies=await groups.evaluateAll(cards=>Object.fromEntries(cards.map(card=>[
    card.querySelector('strong').textContent,card.querySelector('bdi').textContent
  ])));
  assert.deepEqual(currencies,{USD:'120.00',EUR:'108.00'});
  await box.evaluate(el=>{el.scrollTop+=el.querySelector('.wsa-kpis').getBoundingClientRect().top-el.querySelector('.wsa-head').getBoundingClientRect().bottom-8;});
  await screenshot(page,'statement-currencies');
  await figures.tap();
  await settings.locator(':scope > summary').tap();
  const layout=box.locator('#wfsaLayout'),language=box.locator('#wfsaPrintLang');
  await layout.selectOption('compact');
  await language.selectOption('tr');
  assert.equal(await box.locator('#wfsaLang').inputValue(),'tr');
  await box.locator('[data-paper-form="0"]').tap();
  assert.equal(await box.locator('[data-paper-form="0"]').getAttribute('aria-pressed'),'true');
  assert.match(await box.locator('#wfsaPaperStatus').textContent(),/اقتصادي.*مختصر.*Türkçe/);
  await box.locator('.wsa-advanced > summary').tap();
  await box.locator('#wfsaExecutive').fill('Demo');
  await box.locator('#wfsaContact').fill('Finance');
  await box.locator('#wfsaInk').selectOption('custom');
  await box.locator('#wfsaPick').waitFor();
  for(const width of [320,390,768,1200]){
    await page.setViewportSize({width,height:934});
    await box.evaluate(el=>{
      el.scrollTop+=el.querySelector('.wsa-print-options').getBoundingClientRect().top-el.querySelector('.wsa-head').getBoundingClientRect().bottom-8;
    });
    const issues=await settings.evaluate(el=>{
      const rect=el.getBoundingClientRect();
      return [...el.querySelectorAll('select,button,input:not([type=checkbox],[aria-hidden=true])')].filter(b=>{
        const r=b.getBoundingClientRect();
        return r.width>0&&(r.left<rect.left-1||r.right>rect.right+1||r.height<43);
      }).map(b=>b.id||b.textContent);
    });
    assert.deepEqual(issues,[],String(width));
    if(width===390||width===768)await screenshot(page,'statement-settings-'+width);
  }
  await page.setViewportSize({width:390,height:934});
  await page.evaluate(()=>document.documentElement.setAttribute('data-theme','dark'));
  await box.evaluate(el=>{
    el.scrollTop+=el.querySelector('.wsa-print-options').getBoundingClientRect().bottom-el.getBoundingClientRect().bottom+10;
  });
  await screenshot(page,'statement-settings-actions-dark');
  await layout.selectOption('classic');
  await layout.selectOption('reference');
  assert.equal(await language.inputValue(),'tr');
  assert.equal(await box.locator('#wfsaExecutive').inputValue(),'Demo');
  await page.setViewportSize({width:390,height:844});
  await box.locator('[data-action="sheetPreview"]').tap();
  const close=page.locator('#wfsaPreview [data-preview="close"]');
  await close.waitFor();
  await close.tap();
  assert.deepEqual(errors,[]);
});
