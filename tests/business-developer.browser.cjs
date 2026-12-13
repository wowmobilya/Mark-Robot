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
for(const [engine,app,width] of [[chromium,'showroom',360],[webkit,'accounting',820]]){
  test(app+' local developer window, rapid tabs, scoped clipboard and release notes',async t=>{
    const {p,errors}=await open(t,engine,app,width,app==='accounting');
    await p.context().setOffline(true);
    const paper=await p.locator('#mainContent').evaluate(el=>getComputedStyle(el).backgroundImage);
    assert.ok(paper.startsWith('url("data:image/svg+xml,'));
    assert.ok(paper.includes(app==='accounting'?'577488':'3e8097'));
    await p.evaluate(()=>showPage('companies'));
    await p.locator('#page-companies .wf-section-menu').tap();
    const credit=p.locator('#wfDevCredit');
    await credit.tap();
    const dialog=p.locator('#wfDevDialog'), tab=key=>dialog.locator('#wf-dev-tab-'+key);
    await dialog.waitFor();
    if(process.env.MARK_PREVIEW)await p.screenshot({path:path.join(base,'work','dev-'+app+'.png'),animations:'disabled'});
    assert.ok(await dialog.locator('.wf-dev-photo img').evaluate(img=>getComputedStyle(img).borderRadius==='14px'));
    const title=await p.evaluate(()=>WFBusinessRoutes.name(WFBusinessApp));
    assert.equal(await dialog.locator('.wf-dev-mark').getAttribute('alt'),title);
    assert.equal(await dialog.locator('img[src*="mark-face"],img[src*="mark-robot-logo"]').count(),0);
    await tab('profile').press('ArrowLeft');
    assert.equal(await tab('story').getAttribute('aria-selected'),'true');
    await dialog.evaluate(d=>{
      const tabs=d.querySelectorAll('[role=tab]');
      for(let i=0;i<35;i++)tabs[i%4].click();
    });
    assert.equal(await dialog.locator('[role=tabpanel]:visible').count(),1);
    assert.equal(await dialog.locator('.wf-dev-app-identity bdi').innerText(),title);
    assert.match(await dialog.locator('.wf-dev-disciplines').innerText(),app==='accounting'?/تكلفة المنتج/:/إتيكيت العرض/);
    await tab('release').tap();
    const info=dialog.locator('.wf-dev-version'), copy=dialog.locator('.wf-dev-copy');
    const version=await p.locator('script[data-surface][data-release]').first().evaluate(s=>s.dataset.appRelease||s.dataset.release);
    assert.equal(await info.innerText(),title+' v'+version);
    await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>{window.saved=v;}}}));
    await copy.tap();
    assert.equal(await p.evaluate(()=>window.saved),title+' v'+version);
    await p.evaluate(()=>navigator.clipboard.writeText=async()=>{throw Error('Denied')});
    await copy.tap();
    const manual=dialog.locator('.wf-dev-manual');
    await manual.waitFor();
    assert.equal(await manual.inputValue(),title+' v'+version);
    await dialog.locator('.wf-dev-notes').tap();
    await p.locator('dialog.wf-release-notes .wf-release-done').tap();
    assert.equal(await tab('release').getAttribute('aria-selected'),'true');
    await dialog.locator('[data-dialog-close]').tap();
    await credit.tap();
    assert.equal(await tab('profile').getAttribute('aria-selected'),'true');
    for (const [w,h,lang] of [[1440,900,'en'],[320,620,'ru'],[640,360,'tr'],[390,844,'fr'],[360,720,'ar']]){
      await p.setViewportSize({width:w,height:h});
      await p.evaluate(language=>{
        const root=document.documentElement;
        root.lang=language;root.dir=language==='ar'?'rtl':'ltr';root.dataset.theme='dark';
      },lang);
      for(const key of ['features','release','profile']){
        await tab(key).click();
        assert.ok(await dialog.evaluate(d=>[d,...d.querySelectorAll('.wf-dev-body,.wf-dev-tabs,.wf-dev-tab,.wf-dev-pane:not([hidden])')].every(el=>el.scrollWidth<=el.clientWidth+1)),app+' '+lang+' '+key);
        assert.ok((await tab(key).boundingBox()).height>=44);
      }
      if(process.env.MARK_PREVIEW&&lang==='ar')await p.screenshot({path:path.join(base,'work','dev-dark-'+app+'.png')});
    }
    await p.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
  });
}
