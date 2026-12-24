'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright'),path=require('node:path'),base=path.resolve(__dirname,'..');
const seen=require('./fixtures/seen-shell-prompts.cjs');

for(const engine of [chromium,webkit])test('Company activity folds independently and with all cards, keeps its details and opens collections in '+engine.name(),async t=>{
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
    S.products=[{id:'p',name:'طاولة',priceA:120,type:'coffee_table'}];
    updateDash();dispatchEvent(new Event('wf-cloud-session-change'));
  });

  const host=page.locator('#wfHomeMetrics'),fold=host.locator(':scope > .mk-fold'),details=host.locator(':scope > .mk-activity-open');
  const daily=host.locator('[data-mk-panel=daily]'),grid=host.locator('.stats-grid'),all=page.locator('#mkWork .mk-fold-all');
  const center=async el=>el.evaluate(n=>n.scrollIntoView({behavior:'instant',block:'center'}));
  const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  async function shot(name){
    if(engine===chromium&&process.env.WF_ACTIVITY_DIR){
      await center(host);await page.waitForTimeout(270);
      await host.screenshot({path:path.join(process.env.WF_ACTIVITY_DIR,name+'.png')});
    }
  }
  await host.waitFor();await center(host);await settle();
  assert.equal(await host.locator('img').count(),0);
  assert.equal(await daily.locator('.stat-icon svg').count(),1);
  assert.equal(await daily.innerText(),'التحصيل');
  await host.locator('#s-inv').filter({hasText:/^7$/}).waitFor();
  assert.equal(await host.locator('#s-inv').innerText(),'7');
  await shot('activity-tablet');
  for(const [width,height] of [[712,1067],[320,640],[1067,712],[390,844]]){
    await page.setViewportSize({width,height});await center(host);await settle();
    const check=await host.evaluate(n=>{
      const arrow=n.querySelector('.mk-fold>svg'),opener=n.querySelector('.mk-activity-open');
      const ok=el=>{
        const r=el.getBoundingClientRect(),target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return r.height>=43.9&&r.width>=43.9&&el.parentElement.contains(target);
      };
      const r=arrow.getBoundingClientRect(),p=opener.getBoundingClientRect();
      return [n.scrollWidth<=n.clientWidth+1,ok(arrow),ok(opener),r.left>=p.right||p.left>=r.right];
    });
    assert.deepEqual(check,[true,true,true,true],String(width));
    if(width===320)await shot('activity-phone');
    await fold.locator(':scope > svg').tap();
    assert.equal(await fold.getAttribute('aria-expanded'),'false');
    assert.ok(await details.isHidden()&&await grid.isHidden());
    assert.ok((await host.boundingBox()).height<92,'no blank body under the header');
    if(width===712){
      assert.ok((await host.boundingBox()).width>620);
      await shot('activity-folded');
    }
    await fold.tap();await grid.waitFor();
    assert.equal(await fold.getAttribute('aria-expanded'),'true');
  }
  await center(host);await details.tap();
  const panel=page.locator('.mk-activity-sheet[open]');
  await panel.waitFor();
  assert.ok(await panel.locator('.mk-activity-link').count()>=3);
  await panel.locator('.mk-activity-exit').tap();
  await panel.waitFor({state:'hidden'});
  await center(all);await all.tap();
  assert.equal(await all.getAttribute('data-open'),'false');
  const folded=await page.evaluate(()=>[...document.querySelectorAll('#wfHomeLayout [data-mk-fold]')].filter(n=>n.offsetWidth)
    .map(n=>[n.dataset.mkFold,n.offsetHeight,n.querySelector('.mk-fold')?.getAttribute('aria-expanded')]));
  assert.ok(folded.length>=8,JSON.stringify(folded));
  assert.ok(folded.every(([key,h,open])=>open==='false'&&h<120),JSON.stringify(folded));
  await center(all);await all.tap();await grid.waitFor();
  await center(daily);await daily.tap();
  await page.locator('#mkFollowUp [data-mk-mode=open][aria-pressed=true]').waitFor();
  await center(fold);await fold.tap();
  assert.equal(await fold.getAttribute('aria-expanded'),'false');
  await page.context().setOffline(false);
  await page.reload();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await host.waitFor();
  assert.equal(await fold.getAttribute('aria-expanded'),'false');
  assert.ok(await grid.isHidden());
  await center(fold);await fold.tap();await grid.waitFor();
  assert.deepEqual(errors,[]);
});
