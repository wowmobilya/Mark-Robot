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


for(const [app,engine] of [['accounting',chromium],['accounting',webkit],['showroom',chromium]]){
  test(engine.name()+' '+app+' · staff search uses only an authorized payroll destination',async t=>{
    const {p,errors}=await open(t,engine,app,390,true);
    await p.context().setOffline(true);
    const accounting=app==='accounting',expected=accounting?['payroll']:[];
    const home=p.locator('#mkWork .mk-tool-search input'),shortcuts=p.locator('#mkWork .mk-shortcuts button:visible');
    const search=p.locator('#wfSidebarSearch'),results=p.locator('#wfSearchResults button');
    const queries=['موظف','الموظفون','موظفين','رواتب','راتب','الحضور','الرواتب والحضور','رواتب الموظفين',
      'employee','salaries','attendance','çalışanlar','maaş','paie','salaires','сотрудники','зарплата'];
    const routes=buttons=>buttons.evaluateAll(list=>list.map(el=>el.dataset.mkRoute||el.dataset.page));
    await home.waitFor();
    for(const q of queries){
      await home.fill(q);
      assert.deepEqual(await routes(shortcuts),expected,'home '+q);
    }
    await home.fill('حسابات الموظفين');
    assert.ok(!(await routes(shortcuts)).includes('payroll'));
    if(accounting){
      await home.fill('المالية');
      assert.ok((await routes(shortcuts)).includes('cashboxes'));
      await p.locator('#mkWork .mk-tabs [data-tab=factory]').tap();
      await home.fill('الحضور');
      assert.deepEqual(await routes(shortcuts),expected);
      await home.press('Enter');
      await p.locator('#page-payroll.active').waitFor();
      await p.evaluate(()=>showPage('dashboard'));
    }
    await p.evaluate(()=>toggleSidebar());
    await p.locator('#wfSidebarSearchToggle').tap();
    for(const q of queries){
      await search.fill(q);
      const found=await routes(results);
      assert.deepEqual(found.filter(id=>id==='payroll'),expected,'drawer '+q);
      if(accounting)assert.equal(found[0],'payroll','leading result '+q);
    }
    await search.fill('حسابات الموظفين');
    assert.ok(!(await routes(results)).includes('payroll'));
    if(accounting){
      await search.fill('موظفين');await search.press('Enter');
      await p.locator('#page-payroll.active').waitFor();
      await p.evaluate(()=>{
        showPage('dashboard');
        const allowed=WFAccountAccess.canRoute;
        WFAccountAccess.canRoute=key=>key!=='payroll'&&allowed(key);
        dispatchEvent(new Event('wf-account-access-change'));
      });
      await home.fill('رواتب');
      assert.deepEqual(await routes(shortcuts),[]);
      await p.evaluate(()=>toggleSidebar());
      await p.locator('#wfSidebarSearchToggle').tap();
      await search.fill('موظف');assert.ok(!(await routes(results)).includes('payroll'));
    }
    assert.deepEqual(errors,[]);
  });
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
    // A focus or reconnect check can finish after the button was replaced.
    // A second tap wins. An intervening account switch or revoked grant cancels it.
    await p.evaluate(()=>{
      const a=window.WFAccountAccess, original={...a};
      window.beginCheck=()=>{
        let done;
        const pending=new Promise(resolve=>{done=resolve;});
        a.isRevalidating=()=>true;a.whenRevalidated=()=>pending;
        window.endCheck=async mode=>{
          Object.assign(a,original);
          if(mode==='again'){
            a.isRevalidating=()=>true;
            setTimeout(()=>{Object.assign(a,original);dispatchEvent(new Event('wf-account-access-change'));},20);
          }
          if(mode==='owner')a.actor=()=>({id:'another-user'});
          if(mode==='revoked')a.canRoute=route=>route!=='companies'&&original.canRoute(route);
          dispatchEvent(new Event('wf-account-access-change'));
          done();await new Promise(ok=>setTimeout(ok,mode==='again'?120:25));
          Object.assign(a,original);
        };
      };
    });
    const choose=async(mode,indices)=>p.evaluate(async([mode,indices])=>{
      window.beginCheck();
      for(const n of indices)document.querySelectorAll('#mkWork .mk-categories button')[n].click();
      dispatchEvent(new Event('wf-cloud-session-change'));await Promise.resolve();
      await window.endCheck(mode);
    },[mode,indices]);
    await choose('same',[0,1]);
    assert.equal(await groups.nth(1).getAttribute('aria-pressed'),'true');
    await choose('again',[0,2]);
    assert.equal(await groups.nth(2).getAttribute('aria-pressed'),'true');
    await choose('owner',[2]);
    assert.notEqual(await groups.nth(2).getAttribute('aria-pressed'),'true');
    for(const mode of ['revoked','cancel','ok']){
      await p.evaluate(async mode=>{
        beginCheck();showPage('companies');
        if(mode==='cancel')dispatchEvent(new Event('pointerdown'));
        await endCheck(mode);
      },mode);
      assert.equal(await p.locator('.page.active').getAttribute('id'),mode==='ok'?'page-companies':'page-dashboard');
    }
    await p.evaluate(()=>showPage('dashboard'));
    await field.fill(app==='showroom'?'السلة':'الصناديق');
    await field.press('Enter');
    await p.locator(app==='showroom'?'#page-cart.active':'#page-cashboxes.active').waitFor();
    assert.deepEqual(errors,[]);
  });
}
