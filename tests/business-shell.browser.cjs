'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const base=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const scripts=fs.readFileSync(path.join(base,'flutter/mark_business/lib/src/workspace.dart'),'utf8').split("r'''").slice(1).map(s=>s.split("'''")[0]);
for(const [app,name,engine] of [['accounting','واو للمحاسبة',chromium],['showroom','واو للمبيعات',webkit]]){
  test(app+' waits for the actual company gate and closes one layer per Back',async t=>{
    const b=await engine.launch();t.after(()=>b.close());
    const page=await b.newPage({hasTouch:true,isMobile:true,viewport:{width:393,height:832},serviceWorkers:'block',reducedMotion:'reduce'});
    page.setDefaultTimeout(18000);
    let count=0;
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async r=>{
      const u=new URL(r.request().url());
      if(u.origin!==origin)return r.abort();
      if(u.pathname==='/index.html'){
        assert.equal(u.search,'');
        if(!count++)return r.fulfill({body:'<html></html>',contentType:'text/html'});
      }
      const file=path.resolve(base,'.'+u.pathname.replace(/\/$/,'/index.html'));
      if(!file.startsWith(base+path.sep)||r.request().method()!=='GET'||!fs.existsSync(file))return r.abort();
      return r.fulfill({path:file});
    });
    await page.goto(origin+'/'+app+'/?probe=example');
    await page.locator('#retry').waitFor();
    assert.equal(await page.title(),name);
    assert.equal(await page.locator('.rings').isVisible(),false);
    await page.locator('#retry').tap();
    const options=page.locator('#wfAccountLock .wow-entry-options');
    await options.waitFor();
    await page.waitForFunction(()=>!document.documentElement.dataset.wfStartup);
    assert.equal(count,2);
    const ready=await page.evaluate(scripts[0]);
    assert.equal(ready.ready,true);assert.equal(ready.reduced,true);
    assert.equal(await page.evaluate(scripts[1]),false);
    assert.equal(await page.evaluate(scripts[2]),false);
    assert.equal(await page.evaluate(()=>WFAppUpdates.getSafety().askBeforeReload),true);
    const user=page.locator('#wfAccountLoginForm input[autocomplete=username]');
    await user.fill('fixture');
    await options.tap();
    await page.locator('#wfEntrySheet-companyQr').waitFor();
    for(let i=0;i<3;i++){
      if(!await page.evaluate(scripts[1]))break;
    }
    await user.waitFor();
    assert.equal(await user.inputValue(),'fixture');
    assert.equal(await page.evaluate(scripts[1]),false);
    assert.deepEqual(errors,[]);
  });
}
