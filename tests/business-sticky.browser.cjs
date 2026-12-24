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
  await seen(p);
  await p.goto('https://workspace.test/'+(app?app+'/':''));
  await p.locator('#mkWork').waitFor();
  await p.locator('#wfStartupCover').waitFor({state:'hidden'});
  await p.evaluate(()=>document.fonts.ready);
  return {p,errors};
}
async function go(p,name){
  await p.evaluate(id=>showPage(id),name);
  await p.locator('#page-'+name+'.active').waitFor();
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  assert.equal(await p.locator('#bottomNav:visible,#wfContextNav:visible').count(),0,name);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name);
}
const settle=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
for(const [engine,app,width,lang] of [[chromium,'showroom',390,'ar'],[webkit,'accounting',320,'fr'],[chromium,'accounting',1366,'en']]){
  test(app+' '+width+' '+lang+' search and active category stay reachable mid-list',async t=>{
    const {p,errors}=await open(t,engine,app,width,engine===webkit);
    // Locator.tap/click may scroll a sticky element back to its original
    // document position. Hit its *current* screen coordinates instead.
    async function activate(button){
      await settle(p);
      const {x,y}=await button.evaluate(el=>{
        const row=el.closest('.co-stats-bar');
        if(row){
          const frame=row.getBoundingClientRect(),r=el.getBoundingClientRect();
          if(r.bottom>frame.bottom)row.scrollTop+=r.bottom-frame.bottom;
        }
        const b=el.getBoundingClientRect();
        return {x:b.left+b.width/2,y:b.top+b.height/2};
      });
      if(width<1024)await p.touchscreen.tap(x,y);
      else await p.mouse.click(x,y);
    }
    await p.evaluate(lang=>{
      setLang(lang);
      S.companies=Array.from({length:48},(_,i)=>({id:'c'+i,name:'Client REF'+i,type:i%2?'external':'internal_wholesale'}));
      S.products=Array.from({length:48},(_,i)=>({id:'p'+i,name:'Table REF'+i,type:i%2?'coffee_table':'tv_table',barcode:'606'+i,priceA:100}));
      S.invoices=S.companies.map((c,i)=>({id:'inv'+i,companyId:c.id,companyName:c.name,companyType:c.type,invNo:'REF'+i,grandTotal:20,items:[]}));
    },lang);
    for(const [route,field,filter,records] of [
      ['companies','#coSearch','.csp-whl','#coGrid .co-card'],
      ['products','#prSearch','[data-category-id=tv_table]','#prGrid .pr-card-new'],
      ['invoices','#invSearch','#invPill-internal_wholesale','#invListContainer .inv-card']
    ]){
      await go(p,route);
      const summary=p.locator('.page.active .wow-copy p[role=status]');
      assert.match(await summary.textContent(),/ · 48$/);
      const top=p.locator('.page.active > .co-page-sticky'),search=top.locator(field);
      const toggle=top.locator('.wow-filter-toggle'),target=top.locator('.co-stats-bar '+filter);
      await search.waitFor();
      // Compact Accounting pages deliberately mount twelve records. Check the
      // exact page size as well as the full count above and the distant REF42 hit.
      const compact=app==='accounting'&&width<=900;
      if(compact)assert.equal(await p.locator(records).count(),12,route);
      else assert.ok(await p.locator(records).count()>=20,route);
      const initial=await search.boundingBox();
      await p.evaluate(()=>window.scrollTo({top:650,behavior:'instant'}));
      await settle(p);
      assert.ok(await p.evaluate(()=>window.scrollY>400),route);
      assert.ok(Math.abs((await search.boundingBox()).y-initial.y)<2,route);
      if(width<500)await toggle.waitFor();
      if(await toggle.isVisible()){
        await activate(toggle);
        assert.equal(await toggle.getAttribute('aria-expanded'),'true');
        await p.keyboard.press('Escape');
        assert.equal(await toggle.getAttribute('aria-expanded'),'false');
        await activate(toggle);
      }
      await activate(target);
      await top.locator('.co-stats-bar '+filter+'[aria-pressed=true]').waitFor();
      await settle(p);
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      assert.equal(await top.locator('.co-stat-pill[aria-pressed=true]').count(),1);
      assert.ok(await target.evaluate(item=>{
        const row=item.parentElement.getBoundingClientRect(),b=item.getBoundingClientRect();
        return b.left>=row.left-1&&b.right<=row.right+1&&b.height>=43&&
          item.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
      }),route+' active category clipped');
      assert.ok(await p.evaluate(()=>window.scrollY>100),route+' unexpected jump to top');
      await search.fill('REF42');
      await p.waitForFunction(s=>document.querySelectorAll(s).length===1,records);
      assert.match(await summary.textContent(),/ · 1$/);
      if(route!=='companies'){
        await search.fill(route==='products'?'٦٠٦-٤٢':'REF / ۴۲');
        await settle(p);
        assert.equal(await p.locator(records).count(),1);
        assert.match(await summary.textContent(),/ · 1$/);
      }
      await search.fill('ZZ-no-match');
      await p.waitForFunction(s=>!document.querySelector(s),records);
      assert.match(await summary.textContent(),/ · 0$/);
      await activate(top.locator('.wow-clear'));
      await p.waitForFunction(([selector,small])=>{
        const n=document.querySelectorAll(selector).length;
        return small?n===12:n>=20;
      },[records,compact]);
      assert.equal(await search.inputValue(),'');
      assert.match(await summary.textContent(),/ · 24$/);
      assert.equal(await target.getAttribute('aria-pressed'),'true');
      assert.equal(await p.locator(field).count(),1);
    }
    assert.deepEqual(errors,[]);
  });
}
