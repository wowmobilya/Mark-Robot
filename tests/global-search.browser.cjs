const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

test('global search on the app route ranks, filters, saves and acts on current permitted records',async t=>{
 const root=path.resolve(__dirname,'..'),engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
 page.setDefaultTimeout(7000);
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='https://global-search.test')return route.abort();
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root+path.sep))return route.abort();
  try{return await route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
 });
 await page.goto('https://global-search.test/',{waitUntil:'load'});
 await page.locator('#page-dashboard.active').waitFor();
 await page.evaluate(()=>{
  wfBackupCloseRestoreModal(true);
  for(const overlay of document.querySelectorAll('dialog[open]'))overlay.close();
  document.documentElement.lang='en';document.documentElement.dataset.theme='light';
  Object.assign(S,{
   companies:[{id:'prefix',name:'Lavender Town',phone:'+90 555 123-4567'},{id:'exact',name:'Lavender',city:'İstanbul'}],
   products:[{id:'product',name:'Lavender Chair',barcode:'LC-12'}],
   invoices:[{id:'invoice',invNo:'INV-102',companyName:'Lavender'},{id:'archived',invNo:'INV-101',companyName:'Lavender',archived:true}]
  });
  const fixture={actor:'employee-a',workspace:'company-a',permissions:new Set([
   'search.view','customers.view','customers.edit','products.view','invoices.view','archives.view'
 ]),calls:[],verifying:false};
  window.searchFixture=fixture;
  Object.assign(window.WFAccountAccess,{
   actor:()=>({id:fixture.actor}),isRemote:()=>true,isRevalidating:()=>fixture.verifying,
   can:key=>fixture.permissions.has(key),allow:key=>fixture.permissions.has(key),canRoute:id=>id==='global-search'||id==='dashboard'
  });
  window.WFCloud={getSnapshot:()=>({mode:'remote',workspaceId:fixture.workspace,userId:fixture.actor})};
  window.editCo=id=>fixture.calls.push(['open',id]);
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>fixture.calls.push(['copy',value])}});
  window.WFGlobalSearch.open();
 });
 const search=page.locator('#page-global-search.active');
 const input=search.locator('#wfGlobalSearchInput'),results=search.locator('.wf-global-result h2');
 const kind=key=>search.locator('[data-filter="'+key+'"]');
 const field=search.locator('#wfGlobalSearchField'),archive=search.locator('#wfGlobalSearchArchive');
 const expectTitles=async titles=>{
  await page.waitForFunction(expected=>{
   const got=[...document.querySelectorAll('#page-global-search .wf-global-result h2')].map(row=>row.textContent);
   return JSON.stringify(got)===JSON.stringify(expected);
  },titles);
  assert.deepEqual(await results.allTextContents(),titles);
 };
 const pins=()=>page.evaluate(()=>Object.entries(localStorage).filter(([key])=>key.startsWith('wf.global-search.pins.v1.')));
 await input.waitFor();
 await kind('companies').tap();await input.fill('Lavender');await expectTitles(['Lavender','Lavender Town']);
 await input.press('ArrowDown');
 assert.equal(await page.evaluate(()=>document.activeElement.closest('article')?.querySelector('h2').textContent),'Lavender');
 await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');
 assert.deepEqual(await page.evaluate(()=>searchFixture.calls),[['open','prefix']]);
 await page.keyboard.press('Escape');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'wfGlobalSearchInput');
 await input.fill('Lavedner');await expectTitles(['Lavender Town','Lavender']);
 assert.equal(await search.locator('.wf-global-correction').isVisible(),true);
 await field.selectOption('location');await input.fill('Istanbul');await expectTitles(['Lavender']);
 assert.deepEqual(await pins(),[]);
 await search.getByRole('button',{name:'Save search',exact:true}).click();
 assert.deepEqual((await pins()).map(([,value])=>JSON.parse(value)),[[{query:'Istanbul',kind:'companies',field:'location',archive:'any'}]]);
 await input.fill('draft 07770000000');await expectTitles([]);
 assert.equal((await pins())[0][1].includes('07770000000'),false);

 await field.selectOption('any');await kind('invoices').click();await input.fill('INV');await expectTitles(['INV-102','INV-101']);
 await archive.selectOption('archived');await expectTitles(['INV-101']);
 await archive.selectOption('active');await expectTitles(['INV-102']);
 await search.getByRole('button',{name:'Copy invoice number'}).click();
 await field.selectOption('reference');await kind('products').click();await input.fill('LC12');await expectTitles(['Lavender Chair']);
 await page.evaluate(()=>{S.products[0].barcode='LC-verified';});
 await search.getByRole('button',{name:'Copy barcode'}).click();
 assert.deepEqual(await page.evaluate(()=>searchFixture.calls),[['open','prefix'],['copy','INV-102'],['copy','LC-verified']]);
 await page.evaluate(()=>{
  searchFixture.stale=document.querySelector('#page-global-search .wf-global-result [data-wf-permission="products.view"]');
  searchFixture.permissions.delete('products.view');
  window.dispatchEvent(new Event('wf-account-access-change'));searchFixture.stale.click();
 });
 assert.equal(await kind('products').isVisible(),false);await expectTitles([]);
 assert.equal(await page.evaluate(()=>searchFixture.calls.length),3);
 await page.evaluate(()=>{searchFixture.permissions.delete('archives.view');window.dispatchEvent(new Event('wf-account-access-change'));});
 await kind('invoices').click();await input.fill('INV');await expectTitles(['INV-102']);assert.equal(await archive.isVisible(),false);

 await page.evaluate(()=>{searchFixture.actor='employee-b';window.dispatchEvent(new Event('wf-account-access-change'));});
 assert.equal(await input.inputValue(),'');assert.equal(await search.locator('.wf-global-saved').isVisible(),false);
 await page.evaluate(()=>{searchFixture.actor='employee-a';searchFixture.workspace='company-b';WFGlobalSearch.refresh();});
 assert.equal(await search.locator('.wf-global-saved').isVisible(),false);
 await page.evaluate(()=>{searchFixture.workspace='company-a';WFGlobalSearch.refresh();});
 const saved=search.locator('.wf-global-saved');
 await saved.getByRole('button',{name:'Istanbul',exact:true}).click();await expectTitles(['Lavender']);
 assert.equal(await field.inputValue(),'location');

 await page.evaluate(()=>{searchFixture.verifying=true;window.dispatchEvent(new Event('wf-cloud-session-change'));});
 assert.equal(await input.inputValue(),'Istanbul');
 assert.equal(await saved.isVisible(),false);await expectTitles([]);
 await page.evaluate(()=>{searchFixture.verifying=false;window.dispatchEvent(new Event('wf-account-access-change'));});
 await expectTitles(['Lavender']);
 assert.equal(await field.inputValue(),'location');
 assert.equal(await kind('companies').getAttribute('aria-pressed'),'true');
 assert.equal(await saved.isVisible(),true);

 await page.evaluate(()=>{
  document.documentElement.lang='ar';document.documentElement.dataset.theme='dark';
  searchFixture.permissions.add('archives.view');window.dispatchEvent(new Event('wf-account-access-change'));
 });
 await search.getByRole('heading',{name:'البحث الشامل',exact:true}).waitFor();
 await kind('invoices').click();await field.selectOption('any');await archive.selectOption('any');await input.fill('INV');await expectTitles(['INV-102','INV-101']);
 assert.equal(await search.getAttribute('dir'),'rtl');
 for(const width of [320,820,1440]){
  await page.setViewportSize({width,height:900});
  const layout=await search.evaluate(el=>{
   const controls=[...el.querySelectorAll('.wf-global-search-box button,.wf-global-filter,.wf-global-option select,.wf-global-saved-item button')].filter(item=>item.getClientRects().length);
   const body=el.querySelector('.wf-ops-body');
   const overflowing=[document.documentElement,body,...body.querySelectorAll('*')].filter(item=>item.clientWidth>0&&item.scrollWidth>item.clientWidth+1)
    .map(item=>[String(item.className),item.clientWidth,item.scrollWidth]);
   return {overflowing,touchTargets:controls.every(item=>item.getBoundingClientRect().height>=44),reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches};
  });
  assert.deepEqual(layout,{overflowing:[],touchTargets:true,reducedMotion:true},String(width));
 }
 await saved.locator('.wf-global-saved-remove').click();
 assert.equal(await saved.isVisible(),false);
 assert.deepEqual((await pins()).map(([,value])=>JSON.parse(value)),[[]]);
});
