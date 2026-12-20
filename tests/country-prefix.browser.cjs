'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(__dirname,'..'),origin='https://country-prefix.invalid';

async function open(t,browser,app,lang){
  const page=await browser.newPage({viewport:{width:lang==='ar'?320:390,height:810},
    locale:lang,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  t.after(()=>page.close());
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin!==origin||request.method()!=='GET')return route.abort();
    const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(page);
  await page.addInitScript(lang=>localStorage.setItem('wf_lang',lang),lang);
  await page.goto(origin+'/'+app+'/');
  await page.locator('#mkWork').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.context().setOffline(true);
  assert.deepEqual(await page.evaluate(()=>[WFBusinessApp,S.lang,navigator.onLine]),[app,lang,false]);
  return {page,errors};
}

// Inspect the result at the end of each real input event, without waiting for
// a debounce, a lookup request, blur or a second keystroke after the prefix.
async function checkPrefixes(page,field,inline,lang){
  await field.tap();
  await field.evaluate((input,inline)=>{
    input.addEventListener('input',()=>{
      const list=document.getElementById(input.getAttribute('aria-controls'));
      const codes=inline?
        Array.from(list.querySelectorAll('[role=option] img'),img=>img.src.split('/').pop().split('.')[0].toUpperCase()):
        Array.from(list.querySelectorAll('.wf-country-picker-iso'),el=>el.textContent);
      input.lastOptions={query:input.value,codes,shown:!list.hidden};
    });
  },inline);
  const first=async(query,expected)=>{
    const {query:value,codes,shown}=await field.evaluate(input=>input.lastOptions);
    assert.equal(value,query);
    assert.equal(shown,true);
    assert.equal(codes[0],expected,(inline?'invoice':'customer')+' '+lang+' '+query+' → '+codes.slice(0,6).join(', '));
    assert.equal(new Set(codes).size,codes.length);
  };
  const insert=async query=>{
    await field.selectText();
    for(const letter of query)await page.keyboard.insertText(letter);
  };
  for(const [query,expected] of Object.entries({تر:'TR',مص:'EG',إم:'AE',Tü:'TR',Tu:'TR',Mı:'EG',Eg:'EG',Sy:'SY',Sa:'SA',US:'US','٩٠':'TR'})){
    await insert(query);await first(query,expected);
  }
  await insert('سو');await first('سو','SY');
  for(const [letter,expected] of [['ع','SA'],['و','SY'],['ع','SA']]){
    await field.press('Backspace');
    assert.equal(await field.inputValue(),'س');
    if(inline)assert.equal(await field.getAttribute('aria-expanded'),'false');
    await page.keyboard.insertText(letter);
    await first('س'+letter,expected);
  }
}

for(const engine of [chromium,webkit])test('offline two-letter countries · '+engine.name(),async t=>{
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  for(const [app,lang] of [['accounting','ar'],['showroom','tr'],['accounting','en']]){
    await t.test(app+' '+lang+' · customer and walk-in sale',async t=>{
      const {page,errors}=await open(t,browser,app,lang);
      await page.evaluate(()=>showPage('companies'));
      await page.locator('#page-companies.active .wow-create').tap();
      await page.locator('#page-select-client-type.active .client-type-step-card').first().tap();
      const form=page.locator('#page-add-company.active'),trigger=form.locator('#coCountryField .wf-country-picker-trigger');
      const dialog=page.locator('#wfCountryPickerDialog'),search=dialog.getByRole('searchbox');
      await trigger.tap();
      await checkPrefixes(page,search,false,lang);
      await dialog.locator('.wf-country-picker-choice').first().tap();
      assert.equal(await form.locator('#coCountry').inputValue(),'SA');
      // A previously selected country may still match the new search. Enter
      // must select the leading result, not the stale current country.
      await trigger.tap();await search.fill('TN');await search.press('Enter');
      assert.equal(await form.locator('#coCountry').inputValue(),'TN');
      await trigger.tap();await search.fill('Tu');await search.press('Enter');
      assert.equal(await form.locator('#coCountry').inputValue(),'TR');

      await page.evaluate(()=>showPage('select-invoice-type'));
      await page.locator('#wfWalkInStart').tap();
      const country=page.locator('#wfWalkCountry'),city=page.locator('#wfWalkCity');
      const options=page.locator('#wfWalkCountryList [role=option]');
      const code=()=>page.evaluate(()=>WFWalkIn.read(invCoSel.value)?.country);
      await checkPrefixes(page,country,true,lang);
      await options.first().tap();
      assert.equal(await code(),'SA');
      assert.equal(await country.inputValue(),await page.evaluate(()=>WFWalkIn.countryName('SA')));
      await city.fill('Riyadh');await city.press('Escape');
      await country.fill('تر');
      assert.equal(await city.inputValue(),'');
      await country.press('ArrowDown');await country.press('Enter');
      assert.equal(await code(),'TR');
      assert.equal(await country.inputValue(),await page.evaluate(()=>WFWalkIn.countryName('TR')));
      assert.equal(await country.getAttribute('aria-expanded'),'false');
      assert.deepEqual(errors,[]);
    });
  }
});
