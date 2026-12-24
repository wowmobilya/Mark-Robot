'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
for(const engine of [chromium,webkit])test(engine.name()+' · Accounting proforma · quantity reels, rapid taps, repeat, min and reduced motion',async t=>{
 const browser=await engine.launch();
 t.after(()=>browser.close());
 const p=await browser.newPage({hasTouch:true,viewport:{width:820,height:950},serviceWorkers:'block',locale:'ar',reducedMotion:engine===webkit?'reduce':'no-preference'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(17000);
 await p.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='https://workspace.test')return route.abort();
  if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
  const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+path.sep))return route.abort();
  try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
 });
 await seen(p);
 await p.goto('https://workspace.test/accounting/');
 await p.locator('#mkWork').waitFor();await p.locator('#wfStartupCover').waitFor({state:'hidden'});
 await p.evaluate(()=>document.fonts.ready);
 await p.evaluate(()=>showPage('select-invoice-type'));
 await p.locator('#page-select-invoice-type.active').waitFor();

 await p.context().setOffline(true);
await p.evaluate(async()=>{
 const customer={id:'a',name:'شركة الأفق للتجارة',type:'external',country:'تركيا',city:'إسطنبول',buyerName:'مشترٍ تجريبي'};
 const invoice={id:'old',companyId:'a',companyName:customer.name,companyType:'external',currency:'USD',
  invNo:'WA-700',date:'2026-06-18',regDate:'2026-06-18',loadDate:'2026-07-02',createdAt:'2026-06-18T10:00:00Z',
  grandTotal:100,subtotalUSD:100,discountUSD:0,usdTry:30,usdEur:0.8,items:[
  {productId:'p',name:'طاولة قهوة خشبية',priceUSD:50,totalUSD:100,qty:2,cbm:1,packets:1,color:'STANDARD'}]};
 const product={id:'p',name:'طاولة قهوة خشبية',priceA:50,priceUSD:50,type:'coffee_table',cbm:1};
 await wfWriteBatch([{store:'companies',value:customer},{store:'invoices',value:invoice},{store:'products',value:product}]);
 Object.assign(S,{companies:[customer],products:[product],invoices:[invoice],payments:[],usdEur:0.95,usdTry:45});
 showPage('invoices');editInv('old');
});
await p.locator('#page-create-invoice.active').waitFor();await p.waitForTimeout(250);


const group=p.locator('#invItemsTbody .qty-ctrl').first(),field=group.locator('input');
const step=group.locator('button'),minus=step.first(),plus=step.last();
await group.waitFor();
await group.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
await p.waitForTimeout(170);
await field.fill('9');await field.press('Tab');
assert.equal(await field.inputValue(),'9');
await p.emulateMedia({reducedMotion:'no-preference'});
const verify=async qty=>{
 assert.equal(await field.inputValue(),String(qty));
 assert.deepEqual(await p.evaluate(()=>[S.invItems[0].qty,S.invItems[0].totalUSD,S.invItems[0].priceUSD]),[qty,50*qty,50]);
};
const photo=async name=>{
 if(!process.env.WF_QUANTITY_DIR)return;
 await group.screenshot({path:path.join(process.env.WF_QUANTITY_DIR,engine.name()+'-quantity-'+name+'.png')});
};
await plus.tap();await verify(10);
const reels=group.locator('.wf-qty-reels');
assert.equal(await reels.getAttribute('data-direction'),'up');
assert.deepEqual(await reels.evaluate(n=>[...n.children].map(c=>c.dataset.now)),['1','0']);
assert.equal(await reels.evaluate(n=>n.getAttribute('aria-hidden')),'true');
assert.ok(await reels.evaluate(n=>getComputedStyle(n.firstElementChild,'::after').animationName==='wfQtyIn'));
if(process.env.WF_QUANTITY_DIR){
 await reels.evaluate(n=>n.getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=39}));
 await photo('turn');
 await p.waitForTimeout(460);
 await photo('ten');
}
await minus.tap();await verify(9);
assert.equal(await reels.getAttribute('data-direction'),'down');
for(let n=0;n<6;n++)await plus.tap();
await verify(15);
await p.waitForTimeout(500);
assert.equal(await reels.count(),0);
await photo('rest');
await p.setViewportSize({width:360,height:790});
await group.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
await p.waitForTimeout(180);
await photo('phone');
if(process.env.WF_QUANTITY_DIR)await group.locator('xpath=ancestor::tr[1]').screenshot({path:path.join(process.env.WF_QUANTITY_DIR,engine.name()+'-quantity-line.png')});
assert.ok(await group.evaluate(el=>[...el.querySelectorAll('button')].every(b=>{
 const r=b.getBoundingClientRect();return r.width>=44&&r.height>=44&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
})));
const r=await plus.boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);
await p.mouse.down();await p.waitForTimeout(900);await p.mouse.up();
const held=Number(await field.inputValue());assert.ok(held>=17,'hold repeats '+held);
await p.waitForTimeout(450);await verify(held);
await p.emulateMedia({reducedMotion:'reduce'});
await minus.tap();await verify(held-1);
assert.equal(await reels.count(),0);
await field.fill('1');await field.press('Tab');await minus.tap();await verify(1);
await p.emulateMedia({reducedMotion:'no-preference'});
await p.evaluate(()=>{
 QBL_CART.items=[{product:S.products[0],qty:9,tier:'A'}];
 qblUpdateCartUI();showPage('cart');
});
const cart=p.locator('#page-cart.active .wf-cart-quantity').first();
await cart.locator('button').last().tap();
assert.equal(await p.evaluate(()=>QBL_CART.items[0].qty),10);
assert.deepEqual(await cart.locator('.wf-qty-reels span').evaluateAll(nodes=>nodes.map(n=>n.dataset.now)),['1','0']);
await p.evaluate(()=>{showPage('quick-barcode');QBL.pendingQty=9;qblChangeQty(1)});
assert.equal(await p.locator('#qblQtyNum').textContent(),'10');
assert.equal(await p.evaluate(()=>QBL.pendingQty),10);
assert.deepEqual(errors,[]);
});
