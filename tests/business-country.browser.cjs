'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(__dirname,'..');
async function open(t,engine,app,width,reduce) {
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:true,serviceWorkers:'block',
    reducedMotion:reduce?'reduce':'no-preference',locale:'ar'});
  p.setDefaultTimeout(10000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://workspace.test')return route.abort();
    const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return route.abort();
    try {await route.fulfill({path:file});} catch {await route.fulfill({status:404,body:''});}
  });
  await seen(p);
  await p.goto('https://workspace.test/'+(app?app+'/':''));
  await p.locator('#mkWork').waitFor();
  await p.locator('#wfStartupCover').waitFor({state:'hidden'});
  await p.evaluate(()=>document.fonts.ready);
  return {p,errors};
}

async function checkFit(p){
  const dialog = p.locator('#wfCountryPickerDialog[open]');
  await dialog.waitFor();
  await p.waitForFunction(()=>{
    const d=document.querySelector('#wfCountryPickerDialog[open]').getBoundingClientRect();
    const v=visualViewport;
    return Math.abs(d.x+d.width/2-v.offsetLeft-v.width/2)<2 && Math.abs(d.y+d.height/2-v.offsetTop-v.height/2)<2
      && d.left>=v.offsetLeft+10 && d.top>=v.offsetTop+10;
  });
  const field=await dialog.getByRole('searchbox').boundingBox();
  const close=await dialog.locator('.wf-country-picker-close').boundingBox();
  const list=await dialog.locator('.wf-country-picker-results').boundingBox();
  assert.ok(field && close && list && list.height>=48);
  assert.ok(field.y+field.height <= list.y+1 && close.y+close.height <= list.y+1);
  assert.ok(close.x+close.width<=field.x || field.x+field.width<=close.x || close.y+close.height<=field.y);
  return dialog.boundingBox();
}

for (const [engine,app,width] of [[chromium,'showroom',320],[webkit,'accounting',820]]) {
  test(app+' country picker stays centered above a short viewport, preserves native values and restores focus offline',async t=>{
    const {p,errors}=await open(t,engine,app,width,app==='accounting');
    await p.context().setOffline(true);
    await p.evaluate(()=>{
      document.documentElement.dataset.theme=window.WFBusinessApp==='accounting'?'dark':'light';
      showPage('companies');
    });
    await p.locator('#page-companies.active .wow-create').tap();
    await p.locator('#page-select-client-type.active .client-type-step-card').first().tap();
    const form=p.locator('#page-add-company.active');
    const trigger=form.locator('#coCountryField .wf-country-picker-trigger');
    const select=form.locator('#coCountry');
    await select.evaluate(el=>{
      window.countryChanges=[];
      el.addEventListener('change',()=>window.countryChanges.push(el.value));
    });
    await trigger.tap();
    const dialog=p.locator('#wfCountryPickerDialog');
    const search=dialog.getByRole('searchbox');
    const rect=await checkFit(p);
    assert.equal(await dialog.getAttribute('dir'),'rtl');
    assert.equal(await dialog.locator('h2').innerText(),'اختر الدولة');
    assert.equal(await search.evaluate(e=>matchMedia('(pointer:coarse)').matches && document.activeElement===e),false);
    await search.fill('xyz---');
    await dialog.getByRole('status').waitFor();
    assert.deepEqual(await dialog.boundingBox(),rect);
    for(const query of ['+90','0090','٩٠','+۹۰','٠٠ ٩٠']){
      await search.fill(query);
      assert.deepEqual(await dialog.locator('.wf-country-picker-iso').allTextContents(),['TR']);
      assert.equal(await dialog.locator('.wf-country-picker-dial').innerText(),'+90');
      assert.equal(await dialog.locator('.wf-country-picker-dial').getAttribute('dir'),'ltr');
      assert.equal(await dialog.locator('.wf-country-picker-choice').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
    }
    await p.waitForFunction(()=>document.querySelector('.wf-country-picker-choice img[src$="/tr.svg"]')?.naturalWidth>0);
    await search.fill('+1');
    const shared=await dialog.locator('.wf-country-picker-iso').allTextContents();
    assert.ok(shared.includes('US') && shared.includes('CA') && !shared.includes('TR'));
    await search.fill('الامارات');
    assert.equal(await dialog.locator('.wf-country-picker-iso').first().innerText(),'AE');
    await p.setViewportSize({width:320,height:260});
    await checkFit(p);
    await search.fill('au');
    assert.equal(await dialog.locator('.wf-country-picker-iso').first().innerText(),'AU');
    await search.press('Enter');
    assert.equal(await select.inputValue(),'AU');
    assert.ok(!(await trigger.innerText()).includes('+61'));
    assert.equal(await trigger.getAttribute('aria-expanded'),'false');
    await trigger.tap();
    await checkFit(p);
    const current=dialog.locator('[aria-current="true"]');
    assert.ok(await current.evaluate(el=>{
      const r=el.getBoundingClientRect(),list=el.closest('ul').getBoundingClientRect();
      return r.top>=list.top-1 && r.bottom<=list.bottom+1;
    }));
    await p.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    assert.equal(await trigger.evaluate(el=>el===document.activeElement),true);
    await p.setViewportSize({width:1366,height:820});
    await trigger.click();
    await checkFit(p);
    await p.mouse.click(8,8);
    await dialog.waitFor({state:'hidden'});
    assert.deepEqual(await p.evaluate(()=>window.countryChanges),['AU']);
    await p.evaluate(()=>{
      const select=document.createElement('select');
      select.dataset.cityField='district';
      select.add(new Option('Of','Of'));
      document.body.append(select);
      WFCountryPicker.mount(select,{label:'المدينة'}).open();
    });
    assert.equal(await dialog.locator('.wf-country-picker-option-label').innerText(),'Of');
    assert.equal(await dialog.locator('.wf-country-picker-dial,.wf-country-picker-iso,.wf-country-picker-choice img').count(),0);
    await p.keyboard.press('Escape');
    assert.deepEqual(errors,[]);
  });
}
