'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const base=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspace=fs.readFileSync(path.join(base,'flutter/mark_business/lib/src/workspace.dart'),'utf8');
function script(name){
  const declaration=name==='_safeWorkspace'?'String _safeWorkspace(bool manual) =>':'const '+name+' =';
  const start=workspace.indexOf(declaration);
  assert.notEqual(start,-1,'Missing '+declaration);
  const match=/^\s*r?'''([\s\S]+?)'''/.exec(workspace.slice(start+declaration.length));
  assert.ok(match,'Expected a Dart string for '+name);
  return match[1];
}
const readWorkspace=script('_readWorkspace'),dismiss=script('_dismissSurface'),resume=script('_resumeSurface');
const autoUpdateSafe=script('_safeWorkspace').replaceAll('$manual','false');
for(const [app,name,engine] of [['accounting','واو للمحاسبة',chromium],['showroom','واو للمبيعات',webkit]]){
  test(app+' exposes working retry if the deferred launcher fails',async t=>{
    const b=await engine.launch();t.after(()=>b.close());
    const page=await b.newPage({viewport:{width:320,height:480},hasTouch:true,serviceWorkers:'block'});
    await page.addInitScript(()=>localStorage.setItem('wf_lang','en'));
    let hits=0;
    await page.route('**/*',r=>{
      if(new URL(r.request().url()).pathname!=='/'+app+'/')return r.abort();
      hits++;
      return r.fulfill({path:path.join(base,app,'index.html')});
    });
    await page.goto(origin+'/'+app+'/');
    const retry=page.getByRole('button',{name:'Retry'});
    await Promise.all([page.waitForEvent('framenavigated',{timeout:8000}),retry.tap({timeout:6000})]);await retry.waitFor({timeout:4000});
    assert.equal(hits,2);
    assert.equal(await page.locator('.rings').isVisible(),false);
  });
  test(app+' native Back closes the focused dialog before an older layer',async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage();
    await page.setContent('<dialog id="front"><button>Front</button></dialog><dialog id="behind"><button>Behind</button></dialog>');
    const focused=await page.evaluate(()=>{
      document.getElementById('behind').showModal();
      document.getElementById('front').showModal();
      return document.activeElement.closest('dialog')?.id;
    });
    assert.equal(focused,'front');
    assert.equal(await page.evaluate(dismiss),true);
    assert.deepEqual(await page.locator('dialog[open]').evaluateAll(elements=>elements.map(el=>el.id)),['behind']);
    assert.equal(await page.evaluate(dismiss),true);
    assert.equal(await page.locator('dialog[open]').count(),0);
  });
  test(app+' waits for the actual company gate and closes one layer per Back',async t=>{
    const b=await engine.launch();t.after(()=>b.close());
    const page=await b.newPage({locale:'ar',hasTouch:true,isMobile:true,viewport:{width:393,height:832},serviceWorkers:'block',reducedMotion:'reduce'});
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
    const ready=await page.evaluate(readWorkspace);
    assert.equal(ready.ready,true);assert.equal(ready.reduced,true);
    assert.equal(await page.evaluate(dismiss),false);
    assert.equal(await page.evaluate(resume),true);
    assert.equal(await page.evaluate(()=>WFAppUpdates.getSafety().askBeforeReload),true);
    const user=page.locator('#wfAccountLoginForm input[autocomplete=username]');
    await user.fill('fixture');
    // A clean, idle login may show an update prompt. Never reload over a draft.
    assert.equal(await page.evaluate(autoUpdateSafe),false);
    assert.equal(await page.evaluate(()=>WFAppUpdates.getSafety().loginUpdateSafe),false);
    assert.equal(await page.evaluate(resume),true);
    // WebKit may keep inherited visibility in transition for just one frame.
    for(let cycle=0;cycle<10;cycle++){
      await page.evaluate(()=>document.body.style.visibility='hidden');
      assert.equal(await page.evaluate(resume),false);
      await page.evaluate(()=>document.body.style.removeProperty('visibility'));
      assert.equal(await page.evaluate(resume),true);
    }
    await options.tap();
    await page.locator('#wfEntrySheet-companyQr').waitFor();
    for(let i=0;i<3;i++){
      if(!await page.evaluate(dismiss))break;
    }
    await user.waitFor();
    assert.equal(await user.inputValue(),'fixture');
    assert.equal(await page.evaluate(dismiss),false);
    assert.deepEqual(errors,[]);
  });
}
