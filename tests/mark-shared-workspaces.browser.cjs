'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(__dirname,'..');
async function open(browser,app,width,reduce) {
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<1024,serviceWorkers:'block',
    reducedMotion:reduce?'reduce':'no-preference',locale:'ar'});
  p.setDefaultTimeout(15000);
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
  // Use the system keyboard consistently to exercise the same search sequence at each width.
  await p.addInitScript(()=>localStorage.setItem('wf_touch_keyboard_mode','device'));
  await seen(p);
  await p.goto('https://workspace.test/'+(app?app+'/':''));
  // Accounting and Showroom load a launcher first. It replaces its document
  // after load, so goto() alone does not signal the business shell is ready.
  if(app){
    await p.waitForFunction(key=>window.WFBusinessApp===key &&
      document.readyState==='complete' &&
      document.getElementById('wf-owner-activation-bootstrap')!==null,app,{timeout:30000});
  }
  await p.locator('#mkWork').waitFor();
  await p.locator('#wfStartupCover').waitFor({state:'hidden'});
  await p.evaluate(()=>document.fonts.ready);
  return {p,errors};
}



async function surface(page){
  await page.locator('#mkWork .mk-tool-search input').waitFor();
  return page.evaluate(()=>{
    const list=(selector,fn)=>[...document.querySelectorAll(selector)].filter(el=>el.getClientRects().length).map(fn);
    return {
      tabs:list('#mkWork .mk-tabs button',b=>b.matches('.mk-fold')&&b.getAttribute('aria-label')?'fold-shortcuts':b.dataset.tab),
      labels:list('#mkWork .mk-categories button',b=>b.textContent.trim()),
      actions:list('#mkWork .mk-shortcuts button',b=>b.dataset.mkRoute||b.textContent.trim()),
      // Compare visible actions separately from the standalone brief switch.
      header:list('#mkWork .mk-banner button:not(.mk-view)',b=>{
        if(b.matches('.mk-fold-all')&&b.textContent.trim())return 'fold-all';
        if(b.matches('.ac-edit')&&b.getAttribute('aria-label')?.trim())return 'arrange';
        return b.id==='wowQuickScan'?'quick-barcode':b.dataset.mkRoute||b.textContent.trim();
      }),
      dock:list('#wowHomeDock [data-wow-route]',b=>b.dataset.wowRoute),
      tone:getComputedStyle(document.documentElement).getPropertyValue('--mk-fill').trim()
    };
  });
}

const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
for(const [width,lang] of [[320,'ar'],[820,'fr'],[1366,'en']]){
  test('Mark shares both workspaces at '+width+'px and respects changed access',async t=>{
    // Each browser.newPage gets a separate, disposable context.
    const browser=await engine.launch();
    t.after(()=>browser.close());
    const {p,errors}=await open(browser,'',width,width!==320);
    const select=key=>p.locator('#mkWork [data-workspace='+key+']');
    const activate=key=>width<1024?select(key).tap():select(key).click();
    const setLocale=async page=>page.evaluate(lang=>{
      setLang(lang);document.documentElement.dataset.theme=lang==='ar'?'dark':'light';
    },lang);
    await setLocale(p);
    await select('accounting').waitFor();
    for(const key of ['accounting','showroom']){
      const {p:ref,errors:refErrors}=await open(browser,key,width,true);
      await setLocale(ref);
      await activate(key);
      assert.equal(await select(key).getAttribute('aria-pressed'),'true');
      const actual=await surface(p);
      assert(actual.actions.length&&actual.labels.length&&actual.dock.length);
      const view=ref.locator('#mkWork .mk-banner button.mk-view');
      assert.equal(await p.locator('#mkWork .mk-banner button.mk-view').count(),0);
      assert.equal(await view.count(),1);
      // After a locale change WebKit can lay out the translated button while
      // its workspace is still hidden. Wait for the standalone view itself.
      await view.waitFor({state:'visible'});
      assert.ok(await view.isVisible());
      if(width===320){
        // The account gate hides the ancestor. Even a single transition frame
        // would keep a previously unlocked control visible after that change.
        const visibility=await view.evaluate(button=>{
          const main=button.closest('#mainContent');
          const before=main.style.visibility;
          const read=()=>getComputedStyle(button).visibility;
          const states=[read()];
          try{main.style.visibility='hidden';states.push(read());}
          finally{main.style.visibility=before;}
          return [...states,read()];
        });
        assert.deepEqual(visibility,['visible','hidden','visible']);
      }
      assert.equal(await view.getAttribute('aria-controls'),'mkBriefCard');
      assert.equal(await view.getAttribute('aria-expanded'),'true');
      const accounting=key==='accounting';
      const hide=accounting?{ar:'إخفاء الموجز',fr:'Masquer le résumé',en:'Hide brief'}[lang]:lang==='ar'?'تركيز':'Focus';
      assert.equal((await view.textContent()).trim(),hide);
      assert.equal(await view.getAttribute('aria-label'),hide);
      // Accounting has standalone invoice, customer and barcode shortcuts. The embedded
      // workspace keeps its statement and cashbox actions, with shared grants.
      if(accounting)assert.deepEqual(actual.header,['wfAccountStatementNav','cashboxes']);
      const scan=ref.locator('#mkWork button#wowQuickScan');
      assert.equal(await scan.count(),accounting?1:0);
      if(accounting){
        assert.ok((await scan.getAttribute('aria-label'))?.trim());
        assert.ok(await scan.isVisible());
        assert.equal(await p.locator('#wowQuickScan').count(),0);
      }
      // Standalone accounting has explicit layout controls and a customer
      // shortcut. Compare all shared items and their order, including the
      // central create button. Never turn an unknown command into a match.
      const expected=accounting?{
        ...actual,tone:'#0f305c',
        tabs:[...actual.tabs,'fold-shortcuts'],
        header:['fold-all','arrange','select-invoice-type','select-client-type','quick-barcode'],
        dock:actual.dock.flatMap(route=>route==='add-product'?['companies',route]:[route])
      }:actual;
      assert.deepEqual(await surface(ref),expected);
      await view.click();
      assert.equal(await view.getAttribute('aria-expanded'),'false');
      if(accounting){
        const show={ar:'إظهار الموجز',fr:'Voir le résumé',en:'Show brief'}[lang];
        assert.equal(await view.getAttribute('aria-label'),show);
        assert.equal((await view.textContent()).trim(),show);
      }
      assert.equal(await ref.locator('#mkBriefCard').evaluate(el=>el.inert),true);
      await view.click();
      assert.equal(await view.getAttribute('aria-expanded'),'true');
      assert.equal(await ref.locator('#mkBriefCard').evaluate(el=>el.inert),false);
      assert.deepEqual(await surface(ref),expected);
      assert.deepEqual(refErrors,[]);
      await ref.close();
      const bounds=await p.locator('#mkWork .mk-workspace-choice').evaluateAll(nodes=>nodes.map(n=>{
        const r=n.getBoundingClientRect();return r.x>=0&&r.right<=innerWidth+1&&r.height>=44&&n.scrollWidth<=n.clientWidth+1;
      }));
      assert.deepEqual(bounds,[true,true,true]);
    }
    await p.context().setOffline(true);
    const search=p.locator('#mkWork .mk-tool-search input');
    const query='fixture-query';
    await search.fill(query);
    assert.equal(await search.inputValue(),query);
    for(const key of ['accounting','showroom','accounting','showroom'])await activate(key);
    assert.equal(await search.inputValue(),query);
    assert.equal(new URL(p.url()).pathname,'/');
    assert.deepEqual(await p.evaluate(()=>[WFWorkspaceUI,!!window.WFMarkChatApp,!!window.WFBusinessApp]),['mark',false,false]);
    await p.evaluate(()=>{
      const access=window.WFAccountAccess;
      window.WFAccountAccess={...access,appAllowed:key=>key!=='showroom'&&key!=='chat'&&access.appAllowed(key)};
      window.dispatchEvent(new Event('wf-account-access-change'));
    });
    await p.waitForFunction(()=>document.documentElement.dataset.markWorkspace==='accounting');
    assert.equal(await select('showroom').count(),0);
    assert.equal(await select('chat').count(),0);
    assert.equal(await search.inputValue(),'');
    assert.equal(await p.locator('#wowHomeDock [data-wow-route=cart]').count(),0);
    assert.deepEqual(errors,[]);
  });
}
