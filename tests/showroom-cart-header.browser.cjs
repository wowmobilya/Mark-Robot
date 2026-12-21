'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(process.env.WOW_CART_ROOT||path.resolve(__dirname,'..'));
const origin='https://workspace.test';
const settle=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));

async function toolbar(p,screen){
  const cart=p.locator('#wfCartHeaderButton');
  assert.equal(await cart.count(),1);
  await cart.waitFor();
  await settle(p);
  const controls=await cart.evaluate(button=>{
    const host=button.parentNode;
    return [button,host.querySelector('#wfNotificationsButton'),host.querySelector('.wf-section-menu,#desktopSidebarToggle')].map(el=>{
      const {x,y,width,height}=el.getBoundingClientRect();
      return {x,y,width,height,pointer:getComputedStyle(el).pointerEvents,target:document.elementFromPoint(x+width/2,y+height/2)?.tagName,hit:el.contains(document.elementFromPoint(x+width/2,y+height/2))};
    });
  });
  for(const [n,b] of controls.entries()){
    assert.ok(b.hit&&b.width>=44&&b.height>=44&&b.y>=0&&b.y<48,screen+' '+JSON.stringify(controls));
    if(n){
      const previous=controls[n-1];
      const space=Math.abs(previous.x-b.x)-b.width;
      assert.ok(space>=4&&space<=9&&Math.abs(previous.y-b.y)<1,screen+' '+JSON.stringify(controls));
    }
  }
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),screen);
  if(process.env.CART_QA)await p.screenshot({path:path.join(process.env.CART_QA,'verified-'+screen+'.png')});
  return controls;
}

for(const [engine,width,lang,theme] of [
  [chromium,320,'ar','dark'],[webkit,390,'ar','light'],[webkit,820,'tr','dark'],[chromium,1366,'en','light']
]){
  const description=[engine.name(),width,lang,theme].join('-');
  test('Showroom cart stays beside the bell and menu '+description,async t=>{
    const browser=await engine.launch();
    t.after(()=>browser.close());
    const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<1024,locale:lang,
      serviceWorkers:'block',reducedMotion:engine===webkit?'reduce':'no-preference'});
    p.setDefaultTimeout(15000);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
      const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
      if(!file.startsWith(base+path.sep))return route.abort();
      try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
    });
    await seen(p);
    await p.goto(origin+'/showroom/');
    await p.locator('#mkWork').waitFor();
    await p.locator('#wfStartupCover').waitFor({state:'hidden'});
    await p.evaluate(async({lang,theme})=>{
      setLang(lang);
      document.documentElement.dataset.theme=theme;
      S.products=Array.from({length:24},(_,i)=>({id:'p'+i,name:'Table '+i,type:'coffee_table',barcode:'606'+i,priceA:150}));
      await document.fonts.ready;
    },{lang,theme});
    await p.context().setOffline(true);
    assert.equal(await p.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
    const cart=p.locator('#wfCartHeaderButton'),badge=cart.locator('span:last-child');
    const visit=async id=>{
      await p.evaluate(id=>showPage(id),id);
      await p.locator('#page-'+id+'.active #wfCartHeaderButton').waitFor();
    };
    const initial=await toolbar(p,description+'-empty');
    assert.equal(await badge.isVisible(),false);
    if(width<1024)await cart.tap();else await cart.click();
    await p.locator('#page-cart.active #wfCartEmpty').waitFor();
    await visit('products');
    const before=await toolbar(p,description+'-products');
    const add=p.locator('#prGrid .wow-add-cart').first();
    if(width<1024)await add.tap();else await add.click();
    await p.waitForFunction(()=>QBL_CART.items[0]?.qty===1);
    assert.equal(await badge.innerText(),'1');
    await p.evaluate(()=>{document.querySelector('#prGrid').lastElementChild.scrollIntoView({behavior:'instant',block:'end'});});
    await settle(p);
    const filled=await toolbar(p,description+'-scrolled');
    assert.equal(filled[0].x,before[0].x);
    if(width<1024)await cart.tap();else await cart.press('Enter');
    await p.locator('#page-cart.active #wfCartItems .wf-cart-item').waitFor();
    assert.equal(await cart.isVisible(),false);
    await p.evaluate(()=>{qblCartChangeQty(0,99);showPage('dashboard');});
    await p.locator('.navbar #wfCartHeaderButton').waitFor();
    assert.deepEqual(await toolbar(p,description+'-dashboard'),initial);
    assert.equal(await badge.innerText(),'99+');
    assert.match(await cart.getAttribute('aria-label'),/100/);
    for(const page of ['companies','invoices','quick-barcode','gallery']){
      await visit(page);
      await toolbar(p,description+'-'+page);
    }
    await p.evaluate(()=>{showPage('products');showPage('dashboard');showPage('products');});
    await p.locator('#page-products #wfCartHeaderButton').waitFor();
    await toolbar(p,description+'-return');
    await cart.press('Enter');
    await p.locator('#page-cart.active').waitFor();
    assert.equal(await p.evaluate(()=>QBL_CART.items[0].qty),100);
    if(width===320){
      await p.context().setOffline(false);
      const password='Local-Cart-View-Only-792';
      await p.evaluate(async password=>{
        showPage('dashboard');
        const service=WFAccountAccess.service;
        await service.bootstrapOwner({name:'Owner',username:'fixture_owner',password});
        await service.createAccount({name:'Viewer',username:'fixture_viewer',password,role:'sales',
          permissions:['invoices.view','products.view','customers.view']});
        await service.createAccount({name:'Seller',username:'fixture_seller',password,role:'sales',
          permissions:['invoices.view','invoices.edit','products.view','customers.view']});
      },password);
      async function switchAccount(username){
        // Signing out may reload the page and destroy the prior execution context.
        await p.evaluate(()=>WFAccountAccess.service.signOut()).catch(error=>{
          if(!/Execution context was destroyed/.test(error.message))throw error;
        });
        await p.locator('#wfAccountLoginUsername').fill(username);
        await p.locator('#wfAccountLoginPassword').fill(password);
        await p.locator('#wfAccountLoginForm [type=submit]').click();
        await p.waitForFunction(name=>WFAccountAccess.actor()?.username===name&&
          document.documentElement.dataset.wfAccountState==='ready',username);
      }
      await switchAccount('fixture_viewer');
      assert.equal(await p.evaluate(()=>WFAccountAccess.canRoute('cart')),false);
      await cart.waitFor({state:'hidden'});
      await p.evaluate(()=>showPage('products'));
      await p.locator('#page-products.active #wfCartHeaderButton').waitFor({state:'attached'});
      assert.equal(await cart.isVisible(),false);
      assert.equal(await p.locator('#prGrid .wow-add-cart:visible').count(),0);
      await switchAccount('fixture_seller');
      assert.equal(await p.evaluate(()=>WFAccountAccess.canRoute('cart')),true);
      await visit('products');
      await settle(p);
      const menu=p.locator('#page-products.active .wf-section-menu');
      assert.equal(await p.locator('#wfNotificationsButton').isVisible(),false);
      const m=await menu.boundingBox(),c=await cart.boundingBox();
      assert.ok(c.x-m.x-m.width<=9&&c.x-m.x-m.width>=4,JSON.stringify({m,c}));
      if(process.env.CART_QA)await p.screenshot({path:path.join(process.env.CART_QA,'seller-without-bell.png')});
      await cart.tap();
      await p.locator('#page-cart.active #wfCartEmpty').waitFor();
    }
    assert.deepEqual(errors,[]);
  });
}
