'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(__dirname,'..');
const fs=require('node:fs');
const out=process.env.PAYMENT_PREVIEW;
async function openAccounting(t,engine){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:780},hasTouch:true,locale:'ar',serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(18000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://desk.test')return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
    const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(page);
  await page.goto('https://desk.test/accounting/');
  await page.locator('#mkWork').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.evaluate(()=>WFAccountAccess.service.bootstrapOwner({name:'Demo',username:'demo_account',password:'Local-Owner-Test-659'}));
  await page.locator('#wfHomeQuickTools').waitFor();
  await page.evaluate(()=>{
    setLang('ar');
    S.companies=[{id:'c',name:'شركة الأثاث الخشبي',type:'external'}];
    S.invoices=[{id:'inv',companyId:'c',companyName:S.companies[0].name,companyType:'external',invNo:'REF1',currency:'USD',grandTotal:20,items:[]}];
  });
  await page.evaluate(()=>document.fonts.ready);
  await page.evaluate(()=>openPaymentMgmt('inv'));
  const grid=page.locator('#pmReceiptTypeGrid[role=radiogroup]');
  await grid.waitFor();
  await page.waitForFunction(()=>document.querySelectorAll('#pmReceiptTypeGrid .pm-receipt-type svg').length===9);
  return {page,grid,errors};
}
for(const engine of [chromium,webkit])test(engine.name()+' payment choices remain visible and keep the amount unchanged',async t=>{
  const {page,grid,errors}=await openAccounting(t,engine);
  const choices=grid.getByRole('radio');
  const amount=page.locator('#pmNewAmt');
  const checked=grid.locator('[aria-checked=true].sel[tabindex="0"]');
  assert.equal(await choices.count(),9);
  assert.equal(await checked.getAttribute('data-rt'),'cash');
  await amount.fill('7');
  await page.locator('#wowPaymentAfter').waitFor();
  const expected=await page.locator('#wowPaymentAfter').textContent();
  const snapshots=[];
  for(const [width,height,lang,theme,scale] of [[320,740,'ar','light',100],[390,844,'ar','dark',140],[820,1024,'en','light',120],[1366,900,'ar','dark',100]]){
    await page.setViewportSize({width,height});
    await page.evaluate(({lang,theme,scale})=>{
      setLang(lang);
      document.documentElement.dataset.theme=theme;
      document.documentElement.style.setProperty('font-size',scale+'%','important');
    },{lang,theme,scale});
    await choices.nth(1).tap();
    assert.equal(await checked.getAttribute('data-rt'),'transfer');
    assert.equal(await page.evaluate(()=>PM_STATE.receiptType),'transfer');
    await grid.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    if(out){
      fs.mkdirSync(out,{recursive:true});
      await page.screenshot({path:path.join(out,engine.name()+'-'+width+'-'+lang+'-'+theme+'.png')});
    }
    const state=await grid.evaluate(el=>{
      const selected=el.querySelector('.sel'),label=selected.lastElementChild,icon=selected.querySelector('svg');
      const cs=getComputedStyle(selected),tick=getComputedStyle(selected,'::after');
      const badgeBottom=selected.getBoundingClientRect().top+parseFloat(cs.borderTopWidth)+parseFloat(tick.top)+parseFloat(tick.height);
      return {bg:cs.backgroundColor,other:getComputedStyle(el.firstElementChild).backgroundColor,text:getComputedStyle(label).color,icon:getComputedStyle(icon).color,
        tick:tick.content,badgeClear:badgeBottom<=label.getBoundingClientRect().top,fill:cs.getPropertyValue('--mk-fill'),
        marks:[...el.children].filter(x=>getComputedStyle(x,'::after').content.includes('✓')).length,
        clipped:[...el.querySelectorAll('[role=radio], [id^=rtLbl]')].filter(x=>x.clientWidth+1<x.scrollWidth||x.clientHeight+1<x.scrollHeight).map(x=>x.id||x.dataset.rt)};
    });
    snapshots.push({width,...state});
    await checked.press(lang==='ar'?'ArrowLeft':'ArrowRight');
    assert.equal(await checked.getAttribute('data-rt'),'card');
    assert.equal(await checked.evaluate(x=>document.activeElement===x&&getComputedStyle(x).outlineStyle!=='none'),true);
    await checked.press('End');
    assert.equal(await checked.getAttribute('data-rt'),'other');
    await checked.press('Home');
    assert.equal(await checked.getAttribute('data-rt'),'cash');
    assert.equal(await amount.inputValue(),'7');
  }
  if(out)fs.writeFileSync(path.join(out,engine.name()+'.json'),JSON.stringify(snapshots,null,2));
  for(const s of snapshots){
    assert.notEqual(s.bg,s.other);
    assert.match(s.tick,/✓/);
    assert.equal(s.marks,1);
    assert.equal(s.badgeClear,true);
    assert.equal(s.text,'rgb(255, 255, 255)');
    assert.equal(s.icon,s.text);
    const [r,g,b]=s.bg.match(/\d+/g).map(n=>n/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
    assert.ok(1.05/(.2126*r+.7152*g+.0722*b+.05)>=4.5,'selected text contrast');
    assert.deepEqual(s.clipped,[]);
  }
  assert.equal(await page.locator('#wowPaymentAfter').textContent(),expected);
  assert.equal(await page.evaluate(()=>S.payments.length),0);
  assert.deepEqual(errors,[]);
});
