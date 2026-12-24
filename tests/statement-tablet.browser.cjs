'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..'),origin='https://workspace.test';

async function workspace(t,engine,app){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:768,height:1024},locale:'ar',hasTouch:true,
    serviceWorkers:'block',reducedMotion:engine===webkit?'reduce':'no-preference'});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({
      contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'
    });
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(page);
  await page.goto(origin+'/'+app+'/');
  await page.locator('#mkWork').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.evaluate(()=>WFAccountAccess.service.bootstrapOwner({
    name:'Demo',username:'demo_account',password:'Local-Only-Owner-670'
  }));
  await page.locator('#wfHomeQuickTools').waitFor();
  await page.evaluate(()=>{
    setLang('ar');
    S.invoices=[{id:'sample',companyId:'c',companyName:'شركة تجريبية',invNo:'REF-101',grandTotal:20,items:[]}];
    showPage('invoices');
  });
  await page.locator('#page-invoices.active').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.context().setOffline(true);
  return {page,errors};
}
for(const [engine,app] of [[chromium,'accounting'],[webkit,'showroom']]){
  test(app+' tablet keeps statement actions readable in portrait and landscape',async t=>{
    const {page,errors}=await workspace(t,engine,app);
    await page.evaluate(()=>{S.companies=[{id:'c',name:'بيت الأثاث'}]});
    for(const lang of ['fr','ru','tr','ar','en']){
      await page.evaluate(lang=>{setLang(lang);wfOpenStatement('c')},lang);
      await page.locator('#wfsaClient').waitFor();
      for(const [width,height] of [[702,960],[768,1024],[1024,768],[1180,460]]){
        await page.setViewportSize({width,height});
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        const targets=app==='accounting'
          ?'#wfsa .wsa-head .wsa-actions > button, #wfsa .wsa-output-menu > summary, #wfsa .wsa-head > [data-action=close]'
          :'#wfsa .wsa-head .wsa-actions button';
        const sizes=await page.locator(targets).evaluateAll(buttons=>buttons.map(b=>{
          const r=b.getBoundingClientRect();
          return {label:b.textContent.trim(),w:r.width,h:r.height,overflow:b.scrollWidth-b.clientWidth,
            hit:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
        }));
        assert.equal(sizes.length,4);
        assert.ok(sizes.every(x=>x.w>=44&&x.h>=44&&x.h<=48&&x.overflow<=1&&x.hit),
          JSON.stringify({lang,width,sizes}));
      }
      if(app==='accounting'){
        assert.equal(await page.locator('#wfsa .wsa-print-options').evaluate(node=>node.open),false);
        const more=page.locator('#wfsa .wsa-output-menu > summary');
        await more.focus();
        await page.keyboard.press('Enter');
        await page.locator('#wfsa .wsa-output-menu [data-action=print]').waitFor();
        await more.press('Space');
        await page.locator('#wfsa .wsa-output-menu [data-action=print]').waitFor({state:'hidden'});
      }
      await page.locator('#wfsa .wsa-head [data-action=close]').tap();
    }
    assert.deepEqual(errors,[]);
  });
}

for(const engine of [chromium,webkit])test(engine.name()+' accounting statement signs match the customer balance, with neutral unknown and estimated movements',async t=>{
  const {page,errors}=await workspace(t,engine,'accounting');
  const seed=async uncertain=>page.evaluate(uncertain=>{
    const date=days=>new Date(Date.parse(WOWStatementCore.today())-days*86400000).toISOString().slice(0,10);
    const invoice={companyId:'c',companyType:'external',id:'i',date:date(7),currency:'EUR',usdEur:.9,invNo:'INV-201',grandTotal:1200,items:[]};
    S.companies=[{id:'c',name:'معرض الأثاث التجريبي',type:'external'}];
    S.invoices=[invoice,{...invoice,id:'r',invNo:'CN-208',grandTotal:-150,date:date(4)},
      {...invoice,id:'b',invNo:'INV-210',currency:'USD',grandTotal:437.25,date:date(3)}];
    const payment={companyId:'c',invoiceId:'i',currency:'USD',method:'cash'};
    S.payments=[{...payment,id:'p',date:date(6),amount:300,amountUSD:300,reference:'RC-112'},
      {...payment,id:'q',date:date(5),amount:-50,amountUSD:-50,reference:'RF-114'},
      {...payment,id:'v',date:date(2),amount:1300,amountUSD:1300,reference:'RC-119'}];
    if(uncertain){
      S.invoices.push({...invoice,id:'z',invNo:'INV-211',grandTotal:0,date:date(1)});
      S.payments.push({...payment,id:'m',currency:'TRY',amount:100,date:date(1)},
        {...payment,id:'e',currency:'EUR',amount:9,date:date(0)});
    }
    wfOpenStatement('c');
  },uncertain);
  await page.setViewportSize({width:1010,height:1150});
  await seed(false);
  const bank=page.locator('#wfsaContent .wsa-bank'),rows=bank.locator('.wsa-movement');
  await rows.first().waitFor();
  assert.deepEqual(await rows.evaluateAll(all=>all.map(r=>r.dataset.effect)),['up','down','up','down','up','down']);
  const figures=()=>rows.locator('.wsa-delta strong').allTextContents();
  assert.deepEqual(await figures(),['+1,200.00 USD','−300.00 USD','+50.00 USD','−150.00 USD','+437.25 USD','−1,300.00 USD']);
  assert.equal(await rows.last().locator('.wsa-after bdi').textContent(),'−62.75 USD');
  assert.ok(await rows.first().locator('.wsa-delta bdi').evaluate(el=>getComputedStyle(el).direction==='ltr'));
  await rows.first().locator('summary').tap();
  await rows.first().locator('dl').waitFor();
  assert.match(await rows.first().locator('dl').innerText(),/1,080\.00 EUR/);
  await page.evaluate(()=>document.fonts.ready);
  if(engine===chromium&&process.env.WOW_STATEMENT_SAMPLE){
    await bank.screenshot({path:process.env.WOW_STATEMENT_SAMPLE,animations:'disabled'});
  }
  await rows.first().locator('summary').tap();
  await page.locator('#wfsa [data-action=close]').tap();
  await page.locator('#wfsa').waitFor({state:'hidden'});
  await seed(true);
  await rows.nth(8).waitFor();
  assert.deepEqual(await rows.evaluateAll(all=>all.slice(6).map(r=>r.dataset.effect)),['flat','flat','flat']);
  assert.deepEqual((await figures()).slice(6),['0.00 USD','—','≈ 10.00 USD']);
  for(const [width,theme] of [[320,'light'],[390,'dark'],[768,'dark'],[1230,'light']]){
    await page.setViewportSize({width,height:825});
    await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
    await rows.first().locator('summary').tap();
    assert.ok(await bank.evaluate(el=>[el,...el.querySelectorAll('summary,dl,bdi')].every(x=>!x.clientWidth||x.scrollWidth<=x.clientWidth+1)));
    const colors=await rows.evaluateAll(all=>all.map(row=>getComputedStyle(row.querySelector('.wsa-delta')).color));
    assert.notEqual(colors[0],colors[1]);
    assert.notEqual(colors[1],colors[6]);
    assert.equal(colors[6],colors[8]);
    if(engine===webkit)assert.equal(await bank.evaluate(el=>getComputedStyle(el).animationName),'none');
  }
  assert.deepEqual(errors,[]);
});
