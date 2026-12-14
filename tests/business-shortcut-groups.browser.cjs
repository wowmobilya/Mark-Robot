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
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<1024,serviceWorkers:'block',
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
  await p.route('**/wow-cloud-config.js*',route=>route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'}));
  await seen(p);
  await p.goto('https://workspace.test/'+(app?app+'/':''));
  await p.locator('#mkWork').waitFor();
  await p.locator('#wfStartupCover').waitFor({state:'hidden'});
  await p.evaluate(()=>document.fonts.ready);
  return {p,errors};
}


for(const [app,engine] of [['showroom',chromium],['accounting',webkit]]){
  test(app+' shortcuts have a compact default group, live search and reachable touch controls offline',async t=>{
    const {p,errors}=await open(t,engine,app,390,false);
    await p.context().setOffline(true);
    const field=p.locator('#mkWork .mk-tool-search input'),groups=p.locator('#mkWork .mk-categories button');
    const actions=p.locator('#mkWork .mk-shortcuts button:visible');
    await field.waitFor();
    assert.equal(await groups.count(),3);
    for(const [width,lang] of [[390,'ar'],[320,'fr'],[768,'tr'],[1024,'ru'],[1366,'en']]){
      await p.setViewportSize({width,height:844});
      await p.evaluate(l=>setLang(l),lang);
      await field.waitFor();
      for(const index of [0,2,1,0]){
        await groups.nth(index).evaluate(button=>button.click());
        assert.equal(await groups.nth(index).getAttribute('aria-pressed'),'true');
        const rects=await actions.evaluateAll(items=>items.map(el=>{
          const box=el.getBoundingClientRect();
          return [box.x,box.y,box.height,el.scrollWidth-el.clientWidth];
        }));
        assert(rects.length>=2&&rects.length<=6,app+' '+lang+' '+JSON.stringify(rects));
        assert(rects.every(([,y,h,clip])=>h>=44&&clip<=1),JSON.stringify(rects));
        assert.notEqual(rects[0][0],rects[1][0]);
        assert.equal(rects[0][1],rects[1][1]);
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      }
    }
    await p.setViewportSize({width:390,height:844});
    await p.evaluate(()=>setLang('ar'));
    await field.fill('xxxxxx');
    assert.equal(await actions.count(),0);
    await field.press('Escape');
    assert.equal(await field.inputValue(),'');
    await groups.nth(1).tap();
    await field.fill(app==='showroom'?'بَارْكُود':'تَكْلِفَة المنتج');
    assert.equal(await actions.count(),1);
    assert.equal(await actions.first().getAttribute('data-mk-route'),app==='showroom'?'quick-barcode':'product-costs');
    await p.locator('#mkWork .mk-tool-search .mk-clear').tap();
    assert.equal(await groups.nth(1).getAttribute('aria-pressed'),'true');
    await groups.first().evaluate(el=>{const buttons=el.parentElement.children;for(let i=0;i<21;i++)buttons[i%3].click();});
    assert.equal(await groups.nth(2).getAttribute('aria-pressed'),'true');
    await field.fill(app==='showroom'?'السلة':'الصناديق');
    await field.press('Enter');
    await p.locator(app==='showroom'?'#page-cart.active':'#page-cashboxes.active').waitFor();
    assert.deepEqual(errors,[]);
  });
}
