'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright'),path=require('node:path'),root=path.resolve(__dirname,'..');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const output=process.env.SHOWROOM_SCREENSHOT_DIR;
async function open(browser,width,height=740,lang='ar'){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:width<600,reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(18000);
  await seen(page);
  // Keep the actual quantity field focused for keyboard insertion and selection
  // instead of opening the separate tablet keyboard overlay.
  await page.addInitScript(()=>localStorage.setItem('wf_touch_keyboard_mode','device'));
  await page.addInitScript(lang=>{localStorage.setItem('wf_lang',lang);localStorage.setItem('wf_theme',lang==='ar'?'light':'dark');},lang);
  await page.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!=='https://showroom.test')return r.abort();
    const file=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep))return r.abort();
    try{await r.fulfill({path:file});}catch{await r.fulfill({status:404,body:''});}
  });
  await page.goto('https://showroom.test/showroom/');
  await page.locator('#mkWork').waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.evaluate(async()=>{
    const info={name:'طاولة قهوة قابلة للتمديد لون خشب السنديان',type:'coffee_table',priceA:123456.78,priceB:10789.52,barcode:'TW-606-88446',model:'CABINET-TW-60048772726473188678-BROWN',color:'بني غامق',dimensions:'250 × 170 × 180',costing:{unitCostUSD:65}};
    for(let i=1;i<=3;i++)await dbPut('products',{...info,id:'test-'+i,name:i===2?'TW60048772726473188678BROWN':info.name+' '+i});
    S.products=await dbGetAll('products');
    showPage('products');
  });
  await page.locator('#prGrid .pr-card-new').first().waitFor();
  await page.evaluate(()=>document.fonts.ready);
  return page;
}
async function prices(locator,count) {
  const rows=await locator.evaluateAll(nodes=>nodes.map(el=>{
    const range=document.createRange();
    range.selectNodeContents(el);
    const fragments=Array.from(range.getClientRects()).filter(r=>r.width>0);
    return [el.textContent, new Set(fragments.map(r=>Math.round(r.top))).size,
      el.scrollWidth-el.clientWidth];
  }));
  assert.equal(rows.length,count);
  for (const [label,lines,overflow] of rows) {
    assert.equal(lines,1,'split price '+label);
    assert.ok(overflow<=1,'clipped price '+label);
  }
}
async function resize(page,width,height) {
  await page.setViewportSize({width,height});
  // WebKit can still be laying out the dialog when the new media query first matches.
  await page.waitForFunction(([w,h])=>Math.abs(innerWidth-w)<24&&Math.abs(innerHeight-h)<24&&
    (!visualViewport||Math.abs(visualViewport.width-w)<24&&Math.abs(visualViewport.height-h)<24),[width,height]);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
}
async function tap(button) {
  await button.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
  // A WebKit viewport change may still be moving the toolbar or scroll anchor.
  // Exercise a single real tap only once its center actually hits the control.
  await button.evaluate(async n=>{
    let last='',stable=0;
    for(let i=0;i<90;i++){
      await new Promise(resolve=>requestAnimationFrame(resolve));
      const r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      const point=Math.round(x)+','+Math.round(y);
      const hits=n.contains(document.elementFromPoint(x,y));
      if(hits&&point===last){if(++stable>=3)return;}else stable=0;
      if(!hits&&i%6===5)n.scrollIntoView({block:'center',behavior:'instant'});
      last=point;
    }
    throw Error('Control did not settle at a tappable position');
  });
  const box=await button.boundingBox();
  assert.ok(box?.width>=44&&box.height>=44,'touch target '+await button.textContent());
  await button.tap();
}
for(const engine of [chromium,webkit]) {
  for(const lang of ['ar','en']) {
    test('Showroom product details, quantity and cart / '+engine.name()+' '+lang,async t=>{
      const browser=await engine.launch();
      t.after(()=>browser.close());
      const [start,other]=lang==='ar'?[[320,660],[820,1000]]:[[1280,840],[390,740]];
      const page=await open(browser,...start,lang);
      const shot=async name=>{
        if(output)await page.screenshot({path:path.join(output,engine.name()+'-'+lang+'-'+page.viewportSize().width+'-'+name+'.png')});
      };
      assert.equal(await page.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
      const product=page.locator('#prGrid .pr-card-new').filter({hasText:'TW60048772726473188678BROWN'}).first();
      const details=product.locator('.wf-product-details-toggle');
      const sheet=page.locator('dialog.wow-basket-sheet[open]');
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      await page.evaluate(()=>{
        window.quantityEvents=[];
        for(const type of ['click','focusin','close','resize'])window.addEventListener(type,event=>{
          if(event.isTrusted)window.quantityEvents.push([type,event.target.className||'',innerWidth]);
        },true);
      });
      await tap(details);
      assert.equal(await details.getAttribute('aria-expanded'),'true');
      for(const [width,height] of [start,other]) {
        await resize(page,width,height);
        const tiers=product.locator('.wf-product-tiers');
        await tiers.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
        await prices(tiers.locator(':scope > div > div:not(:first-child) > div:last-child'),9);
        await shot('details');
        await tap(product.locator('.wow-options'));
        await sheet.waitFor();
        await prices(sheet.locator('fieldset bdi'),3);
        assert.ok(await sheet.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await shot('quantity');
        await tap(sheet.locator('header button'));
        await sheet.waitFor({state:'detached'});
        await page.waitForFunction(()=>document.activeElement?.matches('.wow-options'));
      }
      await resize(page,...start);
      await tap(product.locator('.wow-options'));
      await sheet.waitFor();
      assert.deepEqual(await page.evaluate(()=>window.quantityEvents.filter(([type,key])=>type==='click'&&key==='wow-options').map(e=>e[2])),[start[0],other[0],start[0]]);
      const qty=sheet.locator('.wow-step input'),submit=sheet.locator('.wow-add-cart');
      const insert=async text=>{
        await qty.fill('');
        await qty.focus();
        await page.keyboard.insertText(text);
      };
      for(const [typed,expected] of [['١٢','12'],['۱۲','12'],['1٢۳','123']]){
        await insert(typed);
        assert.equal(await qty.inputValue(),expected,'normalized quantity '+typed);
        assert.equal(await submit.isEnabled(),true);
      }
      await qty.evaluate(el=>el.setSelectionRange(1,2));
      await page.keyboard.insertText('۴');
      assert.deepEqual(await qty.evaluate(el=>[el.value,el.selectionStart,el.selectionEnd]),['143',2,2]);
      for(const invalid of ['1e3','١E۲','1.5','٢٫٥','-2','٠','9007199254740992','9007199254740991']){
        await insert(invalid);
        assert.equal(await submit.isDisabled(),true,'invalid, unsafe or excessive total '+invalid);
        assert.match(await sheet.locator('output').textContent(),/—/);
        await qty.press('Enter');
        assert.equal(await sheet.isVisible(),true);
      }
      assert.equal(await page.evaluate(()=>QBL_CART.items.length),0);
      await insert('٢');
      await qty.press('ArrowDown');
      assert.equal(await qty.inputValue(),'1');
      await qty.blur();
      await resize(page,680,320);
      await prices(sheet.locator('fieldset bdi'),3);
      await tap(sheet.locator('fieldset button').nth(1));
      await tap(sheet.locator('.wow-step button').last());
      assert.equal(await sheet.locator('input').inputValue(),'2');
      assert.match(await sheet.locator('output').textContent(),/21,579\.04/);
      await tap(sheet.locator('fieldset button').first());
      assert.match(await sheet.locator('output').textContent(),/246,913\.56/);
      await insert('۲');
      await qty.blur();
      assert.match(await sheet.locator('output').textContent(),/246,913\.56/);
      await shot('landscape');
      const add=sheet.locator('.wow-add-cart');
      const button=await add.boundingBox();
      assert.ok(button.y+button.height<=320,'add button below the viewport');
      await tap(add);
      await sheet.waitFor({state:'detached'});
      await resize(page,...start);
      await page.evaluate(()=>showPage('cart'));
      const cart=page.locator('#page-cart .wf-cart-summary');
      await cart.waitFor();
      await cart.evaluate(n=>n.scrollIntoView({block:'end',behavior:'instant'}));
      assert.match(await cart.locator('dd.wf-cart-grand-total').textContent(),/246,913\.56/);
      assert.ok(await cart.locator('dl').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'cart summary overflow');
      await shot('cart');
      assert.deepEqual(errors,[]);
    });
  }
}

for(const engine of [chromium,webkit]){
  test('Showroom tablet opens full screen and returns without saving / '+engine.name(),async t=>{
    const browser=await engine.launch();
    t.after(()=>browser.close());
    const page=await open(browser,777,1164);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const records=()=>page.evaluate(async()=>Promise.all(['products','companies','invoices'].map(async id=>(await dbGetAll(id)).length)));
    const initial=await records();
    const home=page.locator('#wowHomeDock');
    const closePage=async()=>{
      await page.locator('.page.active .sct-back-btn:visible').first().tap();
      await page.locator('#page-dashboard.active').waitFor();
      await home.waitFor();
    };
    await page.evaluate(()=>showPage('dashboard',false));
    for(const [width,height] of [[777,1164],[1164,777]]){
      await page.setViewportSize({width,height});
      await home.waitFor();
      const full=async selector=>{
        const dialog=page.locator(selector);
        await dialog.waitFor();
        const rect=await dialog.boundingBox();
        // An RTL scrollbar can occupy the left edge in desktop WebKit.
        const view=await page.evaluate(()=>({w:document.documentElement.clientWidth,h:document.documentElement.clientHeight}));
        assert(rect.width>=view.w-2&&rect.height>=view.h-2,JSON.stringify({rect,view}));
        return dialog;
      };
      for(const target of ['select-client-type','select-invoice-type']){
        await home.locator('[data-wow-route=select-invoice-type]').tap();
        const quick=await full('#wowQuickCreate[open]');
        await quick.locator('[data-quick-action='+target+']').tap();
        await page.locator('#page-'+target+'.active').waitFor();
        assert.equal(await page.locator('.page.active').count(),1);
        await closePage();
      }
      await home.locator('[data-wow-route=products]').tap();
      await page.locator('#prGrid .wow-options').first().tap();
      const options=await full('dialog.wow-basket-sheet[open]');
      await options.locator('header button').first().tap();
      await options.waitFor({state:'hidden'});
      await closePage();
    }
    assert.deepEqual(await records(),initial);
    assert.deepEqual(errors,[]);
  });
  test('Product sync keeps a pressed card only for an identical page / '+engine.name(),async t=>{
    const browser=await engine.launch();
    t.after(()=>browser.close());
    const page=await open(browser,1280,840,'en');
    const result=await page.evaluate(async()=>{
      const selector='#prGrid .pr-card-new',first=document.querySelector(selector);
      const product=S.products.find(p=>p.id==='test-2');
      const sync=async()=>{
        const delivered=new Promise(resolve=>window.addEventListener('wf-cloud-data-change',resolve,{once:true}));
        wfApplyCloudChanges({stores:['products'],delay:0});
        await delivered;
      };
      await sync();
      const unchanged=document.querySelector(selector)===first;
      await dbPut('products',{...product,name:'Updated product fixture'});
      await sync();
      return [unchanged,document.querySelector(selector)!==first,document.getElementById('prGrid').textContent.includes('Updated product fixture')];
    });
    assert.deepEqual(result,[true,true,true]);
  });
}
