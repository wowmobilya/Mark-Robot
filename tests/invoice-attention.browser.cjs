const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright'),path=require('node:path'),base=path.resolve(__dirname,'..');
const seen=require('./fixtures/seen-shell-prompts.cjs');
async function setup(t,engine,width){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width,height:860},hasTouch:width<1024,reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[];
  await context.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!=='https://dual.test')return r.abort();
    const file=path.resolve(base,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return r.abort();
    try{await r.fulfill({path:file})}catch{await r.fulfill({status:404,body:''})}
  });
  async function open(app){
    const p=await context.newPage();
    p.on('pageerror',e=>{errors.push(e.message);console.log(app,e.message.slice(0,110))});
    p.setDefaultTimeout(13000);await seen(p);
    await p.goto('https://dual.test/'+(app?app+'/':''));
    await p.locator('#mkWork').waitFor({state:'visible'});
    await p.locator('#wfStartupCover').waitFor({state:'hidden'});
    assert.equal(new URL(p.url()).pathname,app?'/'+app+'/':'/');
    if(app)assert.equal(await p.evaluate(()=>document.querySelector('link[rel=manifest]').href),'https://dual.test/'+app+'/manifest.webmanifest');
    return p;
  }
  return {open,errors};
}
for(const [engine,app] of [[chromium,'accounting'],[webkit,'showroom']])test('Invoice attention, credit, collection and rights '+app,async t=>{
 const {open,errors}=await setup(t,engine,360),page=await open(app);
 await page.evaluate(()=>setLang('ar'));
 await page.evaluate(()=>{
  const customer={id:'c',name:'الاختبار',type:'external'},bill={id:'i',invNo:'A5000',companyId:'c',companyName:customer.name,regDate:'2020-01-01',companyType:'external',currency:'USD',items:[],grandTotal:40,payments:[]};
  Object.assign(S,{companies:[customer],invoices:[bill],payments:[{id:'r',amountUSD:5000,amount:5000,invoiceId:'i',companyId:'c',date:WOWStatementCore.today(),receiptType:'cash'}],invTabFilter:'all'});
  showPage('invoices');renderInvList();
 });
 const card=page.locator('.inv-card.wow-record').first(),position=card.locator('.wow-position');
 await position.waitFor();
 assert.match(await position.innerText(),/رصيد لصالح العميل\s+\$4,960\.00/);
 assert.doesNotMatch(await position.innerText(),/[٠-٩]/);
 for(const [width,height] of [[320,600],[740,360],[820,1024],[1366,768],[360,760]]){
  await page.setViewportSize({width,height});
  await card.locator('.wf-business-card-toggle').waitFor();
  assert.equal(await card.evaluate(c=>c.scrollWidth<=c.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1),true);
  const heightBefore=(await card.boundingBox()).height;
  const toggle=card.locator('.wf-business-card-toggle'),tray=card.locator('.inv-card-actions');
  assert.equal(await toggle.getAttribute('aria-controls'),await tray.getAttribute('id'));
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  assert.ok(await tray.isHidden());
  await toggle.tap();
  await tray.waitFor();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  assert.ok(await tray.evaluate(el=>!el.hidden&&!el.inert));
  const label=app+' '+width+'×'+height;
  const layout=await card.evaluate(c=>{
    const tray=c.querySelector('.inv-card-actions'),r=tray.getBoundingClientRect(),b=c.getBoundingClientRect();
    const buttons=[...tray.querySelectorAll('button')].filter(el=>el.getClientRects().length);
    const clipped=buttons.filter(el=>{
      const rect=el.getBoundingClientRect();
      return rect.width<43.9||rect.height<43.9||rect.left<r.left-1||rect.right>r.right+1||
        rect.top<r.top-1||rect.bottom>r.bottom+1||el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1;
    }).map(el=>el.innerText);
    return {buttons:buttons.length,clipped,inside:r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1,
      overflow:[c,tray].some(el=>el.scrollHeight>el.clientHeight+1||el.scrollWidth>el.clientWidth+1),height:b.height};
  });
  assert.ok(layout.buttons>0&&!layout.clipped.length&&layout.inside&&!layout.overflow,label+' '+JSON.stringify(layout));
  assert.ok(layout.height>heightBefore+1,label+' expanded actions must grow the card');
  await tray.locator('button:visible:enabled').last().focus();
  await page.keyboard.press('Escape');
  await tray.waitFor({state:'hidden'});
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  assert.ok(await tray.evaluate(el=>el.hidden&&el.inert));
  assert.ok(await toggle.evaluate(el=>document.activeElement===el));
  assert.ok(Math.abs((await card.boundingBox()).height-heightBefore)<1,label+' collapse restores card height');
 }
 await page.evaluate(()=>{S.payments[0].amount=S.payments[0].amountUSD=10;renderInvList()});
 await card.locator('[onclick^="openPaymentMgmt"]').tap();
 const fill=page.locator('#wowFillDue'),amt=page.locator('#pmNewAmt');
 await fill.waitFor();
 assert.match(await fill.innerText(),/30.00/);
 await fill.tap();
 assert.equal(await amt.inputValue(),'30.00');
 assert.equal(await page.evaluate(()=>S.payments.length),1);
 assert.equal(await page.evaluate(()=>{
   const old=S.invoices[0];
   const next={...old,payments:[{id:'new',invoiceId:'i',amountUSD:4,date:WOWStatementCore.today()}]};
   const row={amountUSD:30,date:WOWStatementCore.today()};
   try{invoicePaymentChange(old,row,null,PM_STATE.suggested).merge(next,row);return 'wrong';}catch(e){return e.message;}
 }),'INVOICE_CHANGED');
 await amt.fill('10');
 assert.match(await page.locator('#wowCollectionNote').innerText(),/مطابقة/);
 await page.locator('#pmNewDate').fill('2099-01-01');
 assert.match(await page.locator('#wowCollectionNote').innerText(),/للمستقبل/);
 await page.evaluate(()=>{S.payments[0].date='2099-01-02';openPaymentMgmt('i')});
 assert.equal(await fill.isVisible(),false);
 assert.match(await page.locator('#pmRemain').textContent(),/40/);
 await page.evaluate(()=>{
   const access=window.WFAccountAccess;
   window.WFAccountAccess={...access,can:key=>!key.startsWith('payments.')&&access.can(key)};
   wfPreviewPayment();showPage('invoices');renderInvList();
 });
 assert.equal(await page.locator('#invListContainer .inv-card-pay,#invListContainer [onclick^="openPaymentMgmt"]').count(),0);
 assert.deepEqual(errors,[]);
});
