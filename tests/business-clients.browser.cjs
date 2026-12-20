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
for(const [engine,app,width] of [[chromium,'showroom',390],[webkit,'accounting',820]]){
  test(app+' customer card preview, disclosure, permissions and offline touch',async t=>{
    const {p,errors}=await open(t,engine,app,width,app==='accounting');
    await p.context().setOffline(true);
    await p.evaluate(()=>{
      S.companies=[
        {id:'1',name:'دار الياسمين للأثاث',buyerName:'سارة نبيل',phone:'+90 555 000 0000',country:'TR',city:'إسطنبول',type:'external',email:'hello@example.test'},
        {id:'2',name:'معرض الواحة',city:'أنقرة',phone:'+90 555 000 0011',type:'internal_wholesale'},
        {id:'3',name:'أحمد خالد',type:'internal_retail'}
      ];
      S.invoices=[
        {id:'a',companyId:'1',date:'2026-01-12',grandTotalUSD:2400,depositUSD:1100,depositDate:'2026-01-12',currency:'USD',status:'approved'},
        {id:'b',companyId:'2',date:'2026-01-12',grandTotalUSD:340,depositUSD:360,depositDate:'2026-01-12',currency:'USD'},
        {id:'c',companyId:'3',date:'2026-01-12',currency:'USD'}
      ];
      S.payments=[];
      showPage('companies');
    });
    const cards=p.locator('#coGrid .co-card'),first=cards.first();
    const toggle=first.locator('.wow-client-quick .wf-business-card-toggle'), quick=first.locator('.co-card-actions');
    const statement=card=>card.locator('.wow-client-quick .wow-client-statement[data-wf-statement-client]');
    const settle=()=>first.evaluate(async card=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      await Promise.all(card.getAnimations({subtree:true}).filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime))
        .map(a=>a.finished.catch(()=>{})));
    });
    const checkOpen=async()=>{
      await settle();
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
      assert.ok(await quick.isVisible());
      assert.deepEqual(await quick.evaluate(tray=>{
        const card=tray.closest('.co-card').getBoundingClientRect();
        return [tray,...tray.querySelectorAll('button,.co-info,.co-fin-row')].filter(el=>{
          if(!el.getClientRects().length)return false;
          const b=el.getBoundingClientRect();
          return b.top<card.top-1||b.bottom>card.bottom+1||b.left<card.left-1||b.right>card.right+1||
            el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2;
        }).map(el=>el.className);
      }),[],'the full action panel fits inside the card without its own scrollbar');
    };
    const shot=async suffix=>{
      if(process.env.MARK_PREVIEW)await p.screenshot({path:path.join(base,'work','customer-'+suffix+app+'.png'),animations:'disabled'});
    };
    await toggle.waitFor();
    // WebKit may lay out the button a frame before the card text becomes visible.
    await p.waitForFunction(()=>!!document.querySelector('#coGrid .co-card')?.innerText.trim());
    assert.equal(await quick.isVisible(),false);
    assert.match(await first.innerText(),/\+90 555 000 0000/);
    assert.match(await first.innerText(),/تركيا/);
    const summary=first.locator('.wow-client-amounts');
    assert.ok(await summary.getByText('1',{exact:true}).isVisible(),'invoice count is shown separately from amounts');
    assert.match(await summary.innerText(),/\$1,100\.00/);
    assert.match(await summary.innerText(),/\$1,300\.00/);
    assert.match(await cards.nth(1).locator('.wow-client-amounts').innerText(),/\$20\.00/);
    assert.ok(await cards.nth(2).locator('.wow-client-review').isVisible());
    await shot('');
    // The second client's ID proves the shortcut didn't fall back to the default client.
    await statement(cards.nth(1)).tap();
    await p.locator('#wfsaClient').waitFor();
    assert.equal(await p.locator('#wfsaClient').inputValue(),'2');
    assert.match(await p.locator('#wfsa .wsa-client').innerText(),/معرض الواحة/);
    assert.equal(await p.locator('#coGrid .co-card.is-open').count(),0);
    await p.locator('#wfsa [data-action=close]').tap();
    await p.locator('#wfsa').waitFor({state:'hidden'});
    await settle();
    const size=await first.boundingBox();
    await first.locator('.co-name').tap();
    await checkOpen();
    assert.equal(await quick.locator('[data-wf-statement-client]:visible').count(),1);
    assert.equal(await quick.locator('button[onclick^="editCo("]:visible,button[onclick^="useCoInInvoice("]:visible,button[onclick^="deleteCo("]:visible').count(),3);
    assert(await first.locator('.wow-face-head button').last().isVisible());
    assert.match(await quick.innerText(),/hello@example\.test/);
    assert.match(await quick.innerText(),/\$2,400\.00/);
    await shot('open-');
    await first.locator('.wow-face-head button').last().tap();
    await settle();
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert.ok(Math.abs((await first.boundingBox()).height-size.height)<=1,'closing restores the original card height');
    await toggle.tap();
    await checkOpen();
    await cards.nth(1).locator('.wf-business-card-toggle').tap();
    assert.equal(await quick.isVisible(),false);
    await toggle.press('Enter');
    assert.equal(await p.locator('#coGrid .co-card.is-open').count(),1);
    await p.keyboard.press('Escape');
    assert.ok(await toggle.evaluate(el=>document.activeElement===el));
    for(const w of [320,768,1440]){
      await p.setViewportSize({width:w,height:760});
      await settle();
      assert.ok((await statement(first).boundingBox()).height>=44);
      const height=(await first.boundingBox()).height;
      await toggle.tap();await checkOpen();
      await p.keyboard.press('Escape');await settle();
      assert.ok(Math.abs((await first.boundingBox()).height-height)<=1,'restores height at '+w);
    }
    await p.evaluate(()=>{
      const original=window.WFAccountAccess;
      window.WFAccountAccess={...original,can:key=>key!=='payments.view'&&original.can(key),
        canRoute:route=>route!=='add-company'&&original.canRoute(route)};
      window.dispatchEvent(new Event('wf-account-access-change'));
    });
    assert.equal(await cards.locator('.wow-client-statement:visible,.wow-client-amounts:visible').count(),0);
    await toggle.tap();
    assert.equal(await quick.locator('[data-wf-statement-client]:visible').count(),0);
    assert.equal(await quick.locator('[onclick^="editCo("]').isVisible(),false);
    assert.equal(await first.locator('[data-wf-permission="payments.view"]:visible').count(),0);
    await p.evaluate(()=>document.documentElement.dataset.theme='dark');
    for(const w of [320,768,1440]){
      await p.setViewportSize({width:w,height:760});
      assert.ok(await cards.evaluateAll(list=>list.every(el=>el.scrollWidth<=el.clientWidth+1)));
      assert.ok((await toggle.boundingBox()).height>=44);
    }
    assert.deepEqual(errors,[]);
  });
}
