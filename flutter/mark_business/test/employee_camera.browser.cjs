'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {chromium,webkit}=require('playwright');
const source=readFileSync(resolve(__dirname,'../lib/src/employee_camera.dart'),'utf8');
const guard=source.split("const _employeeCameraGuard = r'''")[1].split("'''")[0];

for(const engine of [chromium,webkit])test(engine.name()+' employee photo permission requires the same authorized visible tap',async()=>{
  const browser=await engine.launch();
  try {
    const page=await browser.newPage({hasTouch:true,viewport:{width:390,height:780},reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    await page.route('**/*',route=>route.abort());
    await page.setContent('<html lang="ar" dir="rtl" data-mark-app="accounting" data-wf-account-state="ready">'+
      '<body><div id="page-payroll" class="active"><div class="wf-staff-photo-editor">'+
      '<button data-pay-action="photoCamera"><span>تصوير</span></button></div></div>'+
      '<button id="elsewhere" data-pay-action="photoCamera">آخر</button></body></html>');
    await page.evaluate(()=>{
      window.clock=0;
      Object.defineProperty(performance,'now',{value:()=>clock});
      window.session={workspaceId:'company',userId:'owner',authGeneration:1};
      window.WFAccountAccess={service:{getSnapshot:()=>session},can:()=>!window.readOnly,isRevalidating:()=>false};
    });
    await page.addScriptTag({content:guard});
    const button=page.locator('.wf-staff-photo-editor button');
    const check=finish=>page.evaluate(done=>window.__wowEmployeeCameraTap(done),finish);
    await button.evaluate(b=>b.click());
    assert.equal(await check(false),false);
    await page.locator('#elsewhere').tap();
    assert.equal(await check(false),false);
    await button.locator('span').tap();
    assert.equal(await check(false),true);
    assert.equal(await check(true),true);
    assert.equal(await check(true),false);
    await button.press('Enter');
    assert.equal(await check(false),true);
    await page.evaluate(()=>session.workspaceId='different');
    assert.equal(await check(true),false);
    await button.tap();
    assert.equal(await check(false),true);
    await page.evaluate(()=>window.readOnly=true);
    assert.equal(await check(true),false);
    await page.evaluate(()=>window.readOnly=false);
    await button.tap();
    await page.evaluate(()=>window.clock+=3001);
    assert.equal(await check(false),false);
    await button.tap();
    assert.equal(await check(false),true);
    await button.evaluate(b=>b.hidden=true);
    assert.equal(await check(true),false);
    await button.evaluate(b=>b.hidden=false);
    await button.tap();
    assert.equal(await check(false),true);
    await button.evaluate(b=>b.replaceWith(b.cloneNode(true)));
    assert.equal(await check(true),false);
    await page.evaluate(()=>document.documentElement.dataset.markApp='showroom');
    await button.tap();
    assert.equal(await check(false),false);
  } finally {await browser.close();}
});
