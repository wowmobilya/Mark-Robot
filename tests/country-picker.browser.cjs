const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium,webkit} = require('playwright');

test('shared country picker preserves native selection and keyboard focus over the prayer dialog',async () => {
  const webkitRun = process.env.BROWSER_ENGINE === 'webkit';
  const browser = await (webkitRun ? webkit : chromium).launch(webkitRun ? {} : {executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage({viewport:{width:320,height:720},reducedMotion:'reduce'});
    page.setDefaultTimeout(7000);
    await page.goto('about:blank');
    await page.setContent(`<!doctype html><html lang="ar" dir="rtl"><body><form id="holiday">
      <label>الدولة<select name="country"><option value="device">منطقة الجهاز</option><option value="TR">Türkiye</option>
      <option value="AE">الإمارات العربية المتحدة</option><option value="FR">France</option></select></label>
      </form><dialog id="prayer"><label>الدولة<select name="location"><option value="">حسب الموقع</option><option value="SY">سوريا</option></select></label></dialog></body></html>`);
    await page.addScriptTag({path:path.resolve(__dirname,'../country-picker.js')});
    await page.addStyleTag({path:path.resolve(__dirname,'../country-picker.css')});
    await page.evaluate(() => {
      window.changes = [];
      const select = document.querySelector('#holiday select');
      for (let i=0; i<245; ++i) select.add(new Option('Country '+i, 'code'+i));
      select.add(new Option('Hidden choice','hidden')); select.options[249].hidden = true;
      select.addEventListener('change',() => window.changes.push(select.value));
      window.picker = WFCountryPicker.mount(select,{label:'الدولة',searchLabel:'ابحث عن دولة',emptyLabel:'لا توجد نتائج',closeLabel:'إغلاق'});
    });
    const open = page.getByRole('button',{name:'الدولة: منطقة الجهاز'});
    await open.click();
    const dialog = page.locator('#wfCountryPickerDialog');
    const search = dialog.getByRole('searchbox',{name:'ابحث عن دولة'});
    await search.waitFor();
    assert.equal(await dialog.getAttribute('dir'),'rtl');
    assert.equal(await dialog.locator('li').count(),249);
    assert.equal(await search.evaluate(input=>input===document.activeElement),true);
    assert.equal(await dialog.evaluate(element=>element.getBoundingClientRect().width<=innerWidth),true);
    await search.fill('الامارات');
    assert.equal(await dialog.locator('li').count(),1);
    await search.press('Enter');
    assert.equal(await dialog.isVisible(),false);
    const selected = page.getByRole('button',{name:'الدولة: الإمارات العربية المتحدة'});
    assert.equal(await selected.evaluate(node=>node===document.activeElement),true);
    assert.deepEqual(await page.evaluate(()=>[new FormData(document.querySelector('#holiday')).get('country'),window.changes]),['AE',['AE']]);

    await selected.click();
    await search.fill('Unable to match');
    assert.equal(await dialog.getByRole('status').innerText(),'لا توجد نتائج');
    await search.fill('turkiye');
    await search.press('ArrowDown');
    assert.equal(await dialog.getByRole('button',{name:'Türkiye'}).evaluate(node=>node===document.activeElement),true);
    await page.keyboard.press('Escape');
    assert.equal(await dialog.isVisible(),false);
    assert.equal(await selected.evaluate(node=>node===document.activeElement),true);
    assert.deepEqual(await page.evaluate(()=>window.changes),['AE']);

    await page.evaluate(() => {
      const select = document.querySelector('#holiday select');
      select.value = 'device';
      WFCountryPicker.mount(select,{label:'Country'});
      const prayer = document.querySelector('#prayer');
      prayer.showModal();
      WFCountryPicker.mount(prayer.querySelector('select'),{label:'بلد الصلاة'});
    });
    assert.equal(await page.locator('#holiday .wf-country-picker-trigger').getAttribute('aria-label'),'Country: منطقة الجهاز');
    await page.getByRole('button',{name:'بلد الصلاة: حسب الموقع'}).click();
    assert.equal(await page.locator('dialog[open]').count(),2);
    await dialog.getByRole('button',{name:'سوريا'}).click();
    assert.equal(await page.locator('dialog[open]').count(),1);
    assert.equal(await page.locator('#prayer select').inputValue(),'SY');
    assert.equal(await page.locator('#wfCountryPickerDialog').count(),1);
    await page.evaluate(()=>{document.querySelector('#prayer').close();window.picker.dispose();});
    assert.equal(await page.locator('#holiday select').isVisible(),true);
    assert.equal(await page.locator('#holiday .wf-country-picker-trigger').count(),0);
    assert.equal(await page.evaluate(()=>{
      const prototype = HTMLDialogElement.prototype;
      const old = prototype.showModal;
      prototype.showModal = undefined;
      const value = WFCountryPicker.mount(document.querySelector('#holiday select'));
      prototype.showModal = old;
      return value;
    }),null);
  } finally { await browser.close(); }
});

test('Floating UI anchors the open picker and releases positioning on phone and close',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1000,height:720},reducedMotion:'reduce'});
  const root=path.resolve(__dirname,'..');
  await page.route('https://picker.test/**',route=>{
    const file=new URL(route.request().url()).pathname;
    if(file==='/')return route.fulfill({contentType:'text/html',body:'<html dir="rtl"><meta name="viewport" content="width=device-width"><label style="display:block;width:180px"><select><option>TR</option></select></label><link rel="stylesheet" href="/country-picker.css"><script src="/country-picker.js"></script></html>'});
    return route.fulfill({path:path.join(root,file),contentType:file.endsWith('.css')?'text/css':'text/javascript'});
  });
  await page.goto('https://picker.test/');
  await page.evaluate(()=>WFCountryPicker.mount(document.querySelector('select'),{label:'Country'}));
  const trigger=page.locator('.wf-country-picker-trigger'),dialog=page.locator('.wf-country-picker-dialog');
  for(let i=0;i<4;i++){
    await trigger.click();
    await page.waitForFunction(()=>!!document.querySelector('.wf-country-picker-dialog')?.style.left);
    const box=await dialog.boundingBox(),button=await trigger.boundingBox();
    assert.ok(box.x>=0 && box.x+box.width<=1001 && box.y>=button.y+button.height-1);
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
  }
  await trigger.click();
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>!document.querySelector('.wf-country-picker-dialog').style.left);
  assert.ok(await dialog.isVisible());
});
