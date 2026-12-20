'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(__dirname,'..'),origin='https://city-prefix.invalid';

async function shell(t,browser,app,lang){
  const page=await browser.newPage({viewport:{width:lang==='ar'?320:390,height:810},
    locale:lang,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  t.after(()=>page.close());
  page.setDefaultTimeout(12000);
  const errors=[],delays=new Map();
  page.on('pageerror',e=>errors.push(e.message));
  // Serve only packaged files. On demand, hold a country's expanded index
  // until the user has already switched countries and typed a new city.
  function delayCountry(code){
    let resume,requested=false;
    const gate=new Promise(resolve=>{resume=resolve;});
    delays.set('/data/cities/'+code+'.json',()=>{requested=true;return gate;});
    t.after(resume);
    return async()=>{
      resume();
      assert.ok(requested,'Expected pending '+code+' directory');
      assert.equal(await page.evaluate(code=>WFTurkeyCities.loadCities(code),code),true);
    };
  }
  await page.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin!==origin||request.method()!=='GET')return route.abort();
    const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return route.abort();
    await delays.get(url.pathname)?.();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''}).catch(()=>{});}
  });
  await seen(page);
  await page.addInitScript(lang=>localStorage.setItem('wf_lang',lang),lang);
  await page.goto(origin+'/'+app+'/');
  await page.locator('#mkWork').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.context().setOffline(true);
  assert.deepEqual(await page.evaluate(()=>[WFBusinessApp,S.lang,navigator.onLine]),[app,lang,false]);
  return {page,delayCountry,errors};
}

async function exercise({page,delayCountry},lang,invoice){
  const field=page.locator(invoice?'#wfWalkCity':'#coCity');
  const list=page.locator(invoice?'#wfWalkCityList':'#coCity-options');
  const rows=list.getByRole('option');
  const first=rows.first().locator(invoice?'bdi:first-of-type':'.wf-address-name');
  const setCountry=async code=>{
    if(invoice){
      await page.locator('#wfWalkCountry').fill(code);
      await page.locator('#wfWalkCountryList [role=option]').first().tap();
      assert.equal(await page.evaluate(()=>WFWalkIn.read()?.country),code);
    }else{
      await page.locator('#coCountryField .wf-country-picker-trigger').tap();
      const search=page.locator('#wfCountryPickerDialog').getByRole('searchbox');
      await search.fill(code);await search.press('Enter');
      assert.equal(await page.locator('#coCountry').inputValue(),code);
    }
  };
  const names=lang==='ar'?['إسطنبول','إينغول','قيصري','دمشق','حلب']:['Istanbul','İnegöl','Kayseri','Damascus','Aleppo'];
  const [istanbul,inegol,kayseri,damascus,aleppo]=names;
  const type=async(query,expected)=>{
    await field.selectText();
    for(const letter of query)await page.keyboard.insertText(letter);
    assert.equal(await field.inputValue(),query);
    assert.equal(await first.textContent(),expected,(invoice?'invoice ':'customer ')+query);
    assert.equal(await field.getAttribute('aria-expanded'),'true');
  };
  if(invoice){
    // Starting with the city must fill in its country on the same sale.
    // Wait for a French result to prove that the world list and the Turkish
    // directory are both present before testing duplicate localized names.
    await field.fill('Par');
    await list.locator('img[src$="/fr.svg"]').first().waitFor();
    await type('اينكول',inegol);
    assert.equal(await list.locator('img[src$="/tr.svg"]').count(),1,'Duplicate İnegöl');
    await rows.first().tap();
    assert.deepEqual(await page.evaluate(()=>[WFWalkIn.read().country,WFWalkIn.read().city]),['TR',inegol]);
  }
  const old=invoice?'DE':'FR',release=delayCountry(old);
  await setCountry(old);
  await field.fill(invoice?'Be':'Pa');
  await setCountry('TR');
  assert.equal(await field.inputValue(),'','Cleared previous country draft');
  await field.tap();
  await type('إس',istanbul);
  await release();
  assert.equal(await first.textContent(),istanbul,'Late directory replaced current results');
  for(const q of ['اس','Is'])await type(q,istanbul);
  await type('قي',kayseri);
  for(const q of ['In','İn','اينكول'])await type(q,inegol);
  await rows.first().tap();
  assert.equal(await field.inputValue(),inegol);
  if(invoice){
    assert.deepEqual(await page.evaluate(()=>[WFWalkIn.read().country,WFWalkIn.read().city]),['TR',inegol]);
  }else{
    assert.equal(await page.evaluate(()=>WFTurkeyAddress.cityValue()),'İnegöl');
    assert.equal(await page.locator('#coProvince').inputValue(),'Bursa');
  }
  await setCountry('SY');
  assert.equal(await field.inputValue(),'','Cleared selected city');
  if(!invoice)assert.equal(await page.locator('#coProvince').inputValue(),'');
  await field.tap();
  await type('دم',damascus);
  assert.equal(await page.evaluate(()=>WFTurkeyCities.loadCities('SY')),true);
  assert.equal(await first.textContent(),damascus);
  await type('حل',aleppo);
  await type('Da',damascus);
  await field.fill('اينكول');
  assert.ok(!(await rows.allTextContents()).some(s=>s.includes(inegol)),'Turkish city offered for Syria');
  await type('حل',aleppo);
  await field.press('ArrowDown');await field.press('Enter');
  assert.equal(await field.inputValue(),aleppo);
  assert.equal(await field.getAttribute('aria-expanded'),'false');
  if(invoice){
    assert.deepEqual(await page.evaluate(()=>[WFWalkIn.read().country,WFWalkIn.read().city]),['SY',aleppo]);
  }else assert.equal(await page.evaluate(()=>WFTurkeyAddress.cityValue()),'Aleppo');
}

for(const engine of [chromium,webkit])test('offline city prefixes · '+engine.name(),async t=>{
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  for(const [app,lang] of [['accounting','ar'],['showroom','en']])await t.test(app+' '+lang,async t=>{
    const f=await shell(t,browser,app,lang),{page,errors}=f;
    await page.evaluate(()=>showPage('companies'));
    await page.locator('#page-companies.active .wow-create').tap();
    await page.locator('#page-select-client-type.active .client-type-step-card').first().tap();
    await exercise(f,lang,false);
    await page.evaluate(()=>showPage('select-invoice-type'));
    await page.locator('#wfWalkInStart').tap();
    await exercise(f,lang,true);
    assert.deepEqual(errors,[]);
  });
});
