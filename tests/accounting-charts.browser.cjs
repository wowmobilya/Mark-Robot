'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright'),path=require('node:path'),base=path.resolve(__dirname,'..');
const seen=require('./fixtures/seen-shell-prompts.cjs');

for(const engine of [chromium,webkit])test('One-tap accounting charts preserve cents, dates, touch targets and aging in '+engine.name(),async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:712,height:1067},hasTouch:true,locale:'ar',
    isMobile:true,reducedMotion:engine===webkit?'reduce':'no-preference',serviceWorkers:'block'});
  page.setDefaultTimeout(9000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!=='https://chart.test'||r.request().method()!=='GET')return r.abort();
    if(u.pathname.endsWith('/wow-cloud-config.js'))return r.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
    const file=path.resolve(base,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return r.abort();
    try{await r.fulfill({path:file})}catch{await r.fulfill({status:404,body:''})}
  });
  await seen(page);
  await page.goto('https://chart.test/accounting/');
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.locator('#mkWork').waitFor();

  await page.context().setOffline(true);
  await page.evaluate(()=>{
    const today=Date.parse(WOWStatementCore.today()+'T00:00:00Z');
    const date=n=>new Date(today+n*86400000).toISOString().slice(0,10);
    S.companies=[{id:'c',name:'معرض الأثاث',type:'external'}];
    S.invoices=[460,1200,0,780,520.72,1290,845.21].map((amount,i)=>({
      companyId:'c',id:'i'+i,invNo:'WK-'+i,currency:i===6?'EUR':'USD',usdEur:.8,
      grandTotal:amount,regDate:date(i-6),date:date(i-6),paymentDueDate:date(i-3),items:[]
    }));
    S.payments=[{id:'p',invoiceId:'i6',companyId:'c',amountUSD:275.12,date:date(0),method:'bank'}];
    dispatchEvent(new Event('wf-cloud-session-change'));
  });
  const plot=page.locator('#mkWork .mk-plot'), body=plot.locator('.mk-plot-body');
  const current=plot.locator('.mk-plot-live bdi'),bars=body.locator('.mk-bar');
  const toggle=plot.locator('.mk-chart-cycle'),tabs=page.locator('#mkWork .mk-reel-tab');
  await plot.locator('.mk-plot-live').getByText(/845\.21/).waitFor();
  const shot=async name=>{
    if(engine===chromium&&process.env.WF_CHART_DIR){
      await plot.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await page.waitForTimeout(250);
      await plot.screenshot({path:path.join(process.env.WF_CHART_DIR,name+'.png')});
    }
  };
  const check=async mode=>{
    await body.evaluate((el,m)=>{if(el.dataset.chart!==m)throw Error(el.dataset.chart+' vs '+m)},mode);
    assert.ok(await toggle.evaluate(el=>el.offsetHeight>=44&&el.offsetWidth>=44&&el.getAttribute('aria-label')));
    if(mode==='bars'||mode==='columns')assert.ok(await body.locator('.mk-donut').isHidden());
    assert.ok(await plot.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  };
  await check('columns');await shot('columns');
  const dayLabels=await bars.evaluateAll(list=>list.map(b=>b.getAttribute('aria-label')));
  await bars.nth(4).tap();
  await toggle.tap();await check('line');
  assert.match(await current.textContent(),/520\.72/);
  assert.equal(await bars.nth(4).getAttribute('aria-pressed'),'true');
  await shot('line');
  await toggle.tap();await check('area');
  assert.deepEqual(await bars.evaluateAll(list=>list.map(b=>b.getAttribute('aria-label'))),dayLabels);
  await bars.nth(6).tap();
  assert.match(await current.textContent(),/845\.21/);
  await shot('area');
  await tabs.nth(1).tap();await body.locator('.mk-donut').waitFor();
  await check('ring');
  const counts=await body.locator('dd').allTextContents();
  assert.deepEqual(counts,['2','1','3']);
  for(const mode of ['ring','bars','columns']){
    if(mode!=='ring')await toggle.tap();
    await check(mode);await shot('aging-'+mode);
    await body.locator('.mk-segment').nth(1).tap();
    assert.deepEqual(await body.locator('dd').allTextContents(),counts);
  }
  await tabs.nth(2).tap();await plot.locator('.mk-plot-live').getByText(/275\.12/).waitFor();
  await toggle.tap();await check('line');
  await bars.first().tap();assert.match(await current.textContent(),/0\.00/);
  await tabs.first().tap();await plot.locator('.mk-plot-live').getByText(/845\.21/).waitFor();
  await check('area');
  await page.setViewportSize({width:320,height:740});
  await toggle.tap();await check('columns');await toggle.tap();await check('line');
  await shot('phone');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.setViewportSize({width:712,height:1067});
  const more=page.locator('.mk-activity-open');
  await more.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await more.tap();
  const dialog=page.locator('.mk-activity-sheet[open]');
  await dialog.waitFor();
  const activity=dialog.locator('.mk-activity-chart');
  const countLabels=await activity.locator('bdi').allTextContents();
  assert.equal(countLabels.length,7);
  for(const shape of ['line','area','columns']){
    await dialog.locator('.mk-chart-cycle').tap();
    assert.equal(await activity.getAttribute('data-chart'),shape);
    assert.deepEqual(await activity.locator('bdi').allTextContents(),countLabels);
  }
  await dialog.locator('.mk-activity-exit').tap();
  await page.evaluate(()=>{
    S.invoices[2].grandTotal=-240.35;
    dispatchEvent(new Event('wf-cloud-session-change'));
  });
  await body.locator('.mk-negative').waitFor({state:'attached'});
  await bars.nth(2).tap();
  assert.match(await current.textContent(),/-240\.35/);
  await toggle.tap();await toggle.tap();await check('area');
  await shot('signed');
  assert.ok(await body.evaluate(el=>{
    const points=[...el.querySelectorAll('.mk-bar-track')];
    const zero=el.querySelector('.mk-chart-zero').getAttribute('d').split(' ')[1].split('H')[0];
    return Number(zero)>0&&Number(zero)<100&&points[2].dataset.below!==undefined&&
      parseFloat(points[2].style.getPropertyValue('--point'))>Number(zero)&&!el.querySelector('.mk-donut');
  }));
  if(engine===webkit)assert.equal(await body.evaluate(el=>el.getAnimations().length),0);
  await page.evaluate(()=>{
    S.invoices=[];S.payments=[];
    dispatchEvent(new Event('wf-cloud-session-change'));
  });
  await body.locator('.mk-plot-empty').waitFor();
  await toggle.tap();await toggle.tap();await check('area');
  assert.ok(await body.evaluate(el=>!el.querySelector('.mk-chart-area').getAttribute('d').match(/NaN|Infinity/)));
  await tabs.nth(1).tap();await body.locator('.mk-donut[data-empty]').waitFor();
  assert.deepEqual(await body.locator('dd').allTextContents(),['0','0','0']);
  assert.deepEqual(errors,[]);
});
