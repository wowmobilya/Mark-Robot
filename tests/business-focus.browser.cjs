'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(__dirname,'..'),origin='https://workspace.test';

async function open(t,engine,app,width,height,lang){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<1024,serviceWorkers:'block',
    locale:lang,reducedMotion:engine===webkit?'reduce':'no-preference'});
  p.setDefaultTimeout(10000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({
      contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'
    });
    const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(base+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(p);
  await p.goto(origin+'/'+app+'/');
  await p.locator('#mkWork').waitFor();
  await p.locator('#wfStartupCover').waitFor({state:'hidden'});
  await p.evaluate(()=>WFAccountAccess.service.bootstrapOwner({
    name:'Demo',username:'demo_account',password:'Local-Owner-Test-659'
  }));
  await p.locator('#wfHomeQuickTools').waitFor();
  await p.evaluate(lang=>{
    setLang(lang);
    S.companies=Array.from({length:48},(_,i)=>({id:'c'+i,name:'Client '+i,type:i%2?'external':'internal_wholesale'}));
    S.products=Array.from({length:48},(_,i)=>({id:'p'+i,name:'Table '+i,type:i%2?'coffee_table':'tv_table',barcode:'606'+i,priceA:100}));
    S.invoices=S.companies.map((c,i)=>({id:'inv'+i,companyId:c.id,companyName:c.name,
      companyType:c.type,invNo:'REF'+i,grandTotal:20,items:[]}));
  },lang);
  await p.evaluate(()=>document.fonts.ready);
  await p.context().setOffline(true);
  return {p,errors};
}

const settle=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));

async function visit(p,route){
  await p.evaluate(id=>showPage(id),route);
  const page=p.locator('#page-'+route+'.active');
  await page.waitFor();
  await settle(p);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+' document overflow');
  return page;
}
for(const [engine,width,height,lang] of [[chromium,320,640,'ar'],[webkit,820,720,'fr'],[chromium,1440,900,'en']]){
  test('accounting pagination, cross-page filters, scroll and cash preview '+width,async t=>{
    const {p,errors}=await open(t,engine,'accounting',width,height,lang);
    await p.evaluate(()=>{
      S.invoices.forEach((inv,i)=>Object.assign(inv,{currency:'USD',regDate:'2025-01-01',deliveryDate:'2025-01-12',delivered:i!==47}));
      S.invoices[47].depositUSD=21;
    });
    const fill=async (field,value)=>{
      if(width===820){
        await field.tap();
        assert.equal(await p.locator('#wfTouchKeyboard[open]').count(),0);
      }
      await field.fill(value);
    };
    const co=await visit(p,'companies');
    const checkPages=async (section,grid,selector,attribute,prefix)=>{
      const size=width<=900?12:36,records=[];
      const top=section.locator('.wow-range').first(),bottom=section.locator('.wow-range').last();
      for(let start=0;start<48;start+=size){
        const end=Math.min(start+size,48);
        for(const bar of [top,bottom]){
          assert(await bar.isVisible());
          assert.equal(await bar.locator('bdi').textContent(),(start+1)+'–'+end+' / 48');
          const buttons=bar.locator('button');
          assert.equal(await buttons.first().isDisabled(),start===0);
          assert.equal(await buttons.last().isDisabled(),end===48);
          for(const button of [buttons.first(),buttons.last()]){
            assert.equal(await button.getAttribute('aria-controls'),grid);
            assert((await button.textContent()).trim());
          }
        }
        const rows=section.locator('#'+grid+' '+selector);
        assert.equal(await rows.count(),end-start);
        records.push(...await rows.evaluateAll((els,key)=>els.map(el=>key?el.getAttribute(key):el.textContent),attribute));
        if(end<48)await (start?top:bottom).locator('button').last().click();
      }
      assert.deepEqual(records.sort(),Array.from({length:48},(_,i)=>prefix+i).sort());
    };
    await checkPages(co,'coGrid','.co-name',null,'Client ');
    await co.locator('.wow-refine').click();
    await co.locator('[data-wow-status=credit]').click();
    assert(await co.locator('.wow-status-bar').isHidden());
    await co.locator('#coGrid').getByText('Client 47',{exact:true}).first().waitFor();
    assert(!(await co.locator('#coGrid').innerText()).includes('Client 1'));
    await co.locator('.wow-refine').click();
    await co.locator('[data-wow-status=allStatus]').click();
    assert(await co.locator('.wow-status-bar').isHidden());
    await fill(co.locator('#coSearch'),'Client 45');
    await p.waitForFunction(()=>document.querySelector('#coGrid').textContent.includes('Client 45')&&document.querySelector('#page-companies .wow-range').hidden);
    await co.locator('.wow-clear').click();
    await co.locator('.wow-range').first().waitFor();
    await p.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    const reading=p.locator('button.wow-reading');
    await reading.waitFor();
    assert(await p.evaluate(()=>scrollY>innerHeight));
    await reading.click();
    await p.locator('.wow-reading.is-return').waitFor();
    assert((await p.evaluate(()=>scrollY))<8);
    await reading.click();
    // WebKit refines the intrinsic heights of previously unpainted cards.
    await p.waitForFunction(()=>scrollY>innerHeight&&Math.abs(document.documentElement.scrollHeight-innerHeight-scrollY)<=2);
    // Choose a real interior point after layout. On wider screens the same
    // records occupy fewer rows than the original fixed scroll offset.
    const checkpoint=await p.evaluate(()=>Math.round(scrollY*.9));
    await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),checkpoint);
    await reading.waitFor();
    await reading.click();
    await p.locator('.wow-reading.is-return').waitFor();
    await reading.click();
    await p.waitForFunction(y=>Math.abs(scrollY-y)<=2,checkpoint);
    const invoices=await visit(p,'invoices');
    await checkPages(invoices,'invListContainer','.inv-card','data-invoice-id','inv');
    await invoices.locator('.wow-refine').click();
    await invoices.locator('[data-wow-status=late]').click();
    assert(await invoices.locator('.wow-status-bar').isHidden());
    assert.match(await invoices.locator('#invListContainer').innerText(),/REF47/);
    assert.doesNotMatch(await invoices.locator('#invListContainer').innerText(),/REF46/);
    await p.evaluate(()=>openPaymentMgmt('inv0'));
    await p.waitForFunction(()=>document.querySelectorAll('#pmReceiptTypeGrid .pm-receipt-type svg').length===9);
    await fill(p.locator('#pmNewAmt'),'7');
    const projectedPayment=p.locator('#wowPaymentAfter');
    await projectedPayment.waitFor();
    assert.match(await projectedPayment.textContent(),/13|١٣/);
    assert.equal(await p.evaluate(()=>S.payments.length),0);
    const cash=await visit(p,'cashboxes');
    await cash.locator('select[name=currency]').selectOption('USD');
    await cash.locator('select[name=type]').selectOption('transfer');
    await cash.locator('select[name=target]').selectOption('TRY');
    await fill(cash.locator('[name=amount]'),width===820?'10.25':'١٠٫٢٥');
    await fill(cash.locator('[name=received]'),width===820?'400.50':'۴۰۰,۵۰');
    const projected=cash.locator('.wow-projection');
    await projected.waitFor();
    assert.match(await projected.textContent(),/10[.,]25/);
    assert.match(await projected.textContent(),/400[.,]50/);
    await cash.locator('form button[type=submit]').click();
    await p.waitForFunction(()=>document.querySelector('.cashboxes [name=amount]').value==='');
    await cash.locator('.cashbox-overview output').filter({hasText:/10[.,]25/}).waitFor();
    assert.deepEqual(errors,[]);
  });
}
for(const [engine,width,height] of [[chromium,320,640],[webkit,740,360],[chromium,1920,1080]]){
  test('showroom tier, quantity, stale product and rapid submit '+width,async t=>{
    const {p,errors}=await open(t,engine,'showroom',width,height,'ar');
    await p.evaluate(()=>{S.products[0].priceB=80;QBL.pendingQty=7;});
    const page=await visit(p,'products');
    const button=page.locator('[data-product-id="p0"] .wow-options');
    const quick=page.locator('[data-product-id="p1"] .wow-add-cart');
    await quick.click();
    assert.deepEqual(await p.evaluate(()=>QBL_CART.items.map(i=>[i.product.id,i.qty,i.tier])),[['p1',1,'A']]);
    assert.equal(await p.locator('dialog.wow-basket-sheet[open]').count(),0);
    if(width<=740)await button.tap();else await button.click();
    const sheet=p.locator('dialog.wow-basket-sheet[open]');
    await sheet.waitFor();
    const submit=sheet.locator('button[type=submit]');
    await sheet.locator('fieldset button').nth(1).click();
    await sheet.locator('input').fill('1.5');
    assert(await submit.isDisabled());
    await sheet.locator('input').fill('3');
    assert.match(await sheet.locator('output').textContent(),/240/);
    await p.evaluate(()=>{S.products[0].priceB=81;});
    await submit.click();
    assert(await submit.isDisabled());
    assert.equal(await p.evaluate(()=>QBL_CART.items.length),1);
    await p.keyboard.press('Escape');
    await p.locator('dialog.wow-basket-sheet').waitFor({state:'detached'});
    await button.click();
    await sheet.locator('fieldset button').nth(1).click();
    await sheet.locator('.wow-step button:last-child').click();
    assert.match(await sheet.locator('output').textContent(),/162/);
    assert(await sheet.evaluate(el=>{const b=el.getBoundingClientRect();return b.top>=-1&&b.bottom<=innerHeight+1&&b.width<=innerWidth&&el.scrollWidth<=el.clientWidth+1;}));
    const box=await submit.boundingBox();
    assert(box.y>=0&&box.y+box.height<=height);
    await submit.evaluate(b=>{for(let i=0;i<16;i++)b.click();});
    await sheet.waitFor({state:'hidden'});
    assert.deepEqual(await p.evaluate(()=>[QBL.pendingQty,...QBL_CART.items.map(i=>[i.product.id,i.qty,i.tier])]),[7,['p1',1,'A'],['p0',2,'B']]);
    assert.deepEqual(errors,[]);
  });
}

test('illustrated statements link every entry, use local preferences and export a bilingual workbook', {timeout:110000},async t=>{
 const {p,errors}=await open(t,chromium,'accounting',390,820,'ar');
 p.on('console',m=>{if(m.type()==='error'&&m.text().includes('statement'))console.log(m.text())});
 await p.evaluate(()=>{
  Object.assign(S.settings,{companyName:'WOW FURNITURE',email:'office@example.org',phone:'+90 000 000 00 00',website:'example.org',authPerson:'مدير تجريبي',logo:''});
  S.companies[0].name='العميل التجريبي · DEMO';
  S.invoices=Array.from({length:4},(_,j)=>({id:'i'+j,companyId:'c0',invNo:'A-10'+j,currency:'USD',grandTotal:980,discountUSD:20,subtotalUSD:1000,plate:'TR 100',truck:'08',regDate:'2026-01-0'+(1+j),loadDate:'2026-01-18',
   items:Array.from({length:j===3?20:5},(_,i)=>({name:'W-'+(200+i)+' · Console',qty:j===3?1:4,priceUSD:50,totalUSD:j===3?50:200,packets:2,cbm:.16,weight:12,dimensions:'90 × 60 × 44',color:'Walnut'}))}));
  S.payments=Array.from({length:10},(_,j)=>({id:'pay'+j,invoiceId:'i'+j%4,amountUSD:150,currency:'USD',date:'2026-01-'+(10+j),receiptNo:'R-'+j,method:'cash'}));
  wfOpenStatement('c0');
 });
 await p.locator('#wfsaClient').waitFor();
 await p.locator('.wsa-print-options summary').click();
 const pick=p.locator('[data-layout="statement"]');
 await pick.selectOption('compact');await p.locator('[data-default-layout="statement"]').click();
 await p.locator('#wfsa [data-action=close]').click();
 await p.evaluate(()=>wfOpenStatement('c0'));await p.locator('.wsa-print-options summary').click();assert.equal(await pick.inputValue(),'compact');
 await pick.selectOption('reference');
 const metrics=await p.evaluate(async()=>{
  const m=WOWStatementCore.build(S,'c0',{to:'2026-12-01'}),out=[];
  for(const L of ['ar','en','tr','fr','ru']){
   const result=await WOWStatementUI.buildPrintPages(m,L,true,'reference','مكتب الحسابات');
   const photos=result.pages;
   out.push({lang:L,refs:photos.flatMap(el=>[...el.querySelectorAll('.ref')].map(x=>x.textContent)),items:photos.reduce((n,x)=>n+x.querySelectorAll('[data-wsa-row^="item:"]').length,0),total:m.totals.due,count:photos.length,receipts:photos.flatMap(el=>[...el.querySelectorAll('.pay')]).length,signers:photos.map(el=>el.querySelectorAll('.signature').length),overflow:photos.some(x=>[x,x.querySelector('main')].some(node=>node.scrollWidth>node.clientWidth+2||node.scrollHeight>node.clientHeight+2))});
   result.dispose();
  }return out;
 });
 for(const item of metrics){
  assert.equal(item.total,2420);assert.equal(item.refs.length,14);assert(item.refs.every(r=>/\d/.test(r)));assert.equal(item.items,35);assert(!item.overflow);assert.equal(item.receipts,10);
  // Fixed fixture with 35 products and 10 receipts. References must point to actual pages.
  assert(item.count>1&&item.count<=7,item.lang+' page count '+item.count);
  assert(item.refs.every(r=>Number(r.match(/\d+/)[0])<=item.count));
  assert.deepEqual(item.signers,[...Array(item.count-1).fill(0),2]);
 }
 if(process.env.WOW_PAPER_OUTPUT){
  const out=process.env.WOW_PAPER_OUTPUT;
  await p.locator('#wfsaBoth').check();
  for(const [lang,kind] of [['ar','pdf'],['en','pdf'],['en','excel']]){
   await p.locator('#wfsaLang').selectOption(lang);
   await p.locator('#wfsaContact').fill('WOW · Demo');
   await p.locator('#wfsaContact').blur();
   const dl=p.waitForEvent('download',{timeout:35000});
   await p.locator('#wfsa [data-action='+kind+']').click();
   const f=await dl;await f.saveAs(out+'/Example-'+lang+(kind==='pdf'?'.pdf':'.xlsx'));
  }
 }
 assert.deepEqual(errors,[]);
});

for(const [engine,width,lang,app] of [[chromium,320,'ar','accounting'],[webkit,820,'fr','showroom']]){
 test('home shortcuts, product cards and print layout defaults '+app,async t=>{
  const {p,errors}=await open(t,engine,app,width,730,lang);
  await p.evaluate(()=>{
   S.products[0].priceA=0;S.products[0].weight=12;S.products[0].packets=4;
   for(const [j,inv] of S.invoices.entries())Object.assign(inv,{regDate:'2025-01-01',deliveryDate:j===0?WOWStatementCore.today():'',currency:'USD'});
   window.dispatchEvent(new Event('wf-account-access-change'));
  });
  await visit(p,'dashboard');
  const view=p.locator('.mk-view').first();await view.tap();await view.tap();
  assert.equal(await view.getAttribute('aria-expanded'),'false');
  const next=p.locator('[data-mk-next=noPrice]').first();await next.tap();
  await p.locator('#page-products.active').waitFor();
  assert.equal(await p.evaluate(()=>WFBusinessFocus.active('products')),'noPrice');
  if(app==='accounting'){
   await visit(p,'dashboard');await p.locator('[data-mk-next=today]').first().tap();
   await p.locator('#page-invoices.active').waitFor();
   assert.equal(await p.evaluate(()=>WFBusinessFocus.active('invoices')),'today');
  }
  await visit(p,'products');await p.evaluate(()=>WFProductLabels.open('p0'));
  const pick=p.locator('[data-layout=product-label]');
  assert.equal(await pick.inputValue(),'original');
  const original=p.locator('.wf-label-paper:not([data-design]) .wf-label-face').first();
  await original.waitFor({state:'attached'});assert.equal(await original.locator('tbody tr').count(),3);
  await pick.selectOption('enhanced');
  const face=p.locator('.wf-label-paper[data-design=enhanced] .wf-label-face').first();
  await face.waitFor({state:'attached'});
  assert.match(await face.textContent(),/12 kg/);
  assert.equal(await face.evaluate(n=>[n.offsetWidth,n.offsetHeight].join('x')),'378x567');
  await p.evaluate(()=>{WFProductLabels.close();WFProductLabels.open('p0')});
  assert.equal(await pick.inputValue(),'original');await original.waitFor({state:'attached'});
  assert.equal(await original.locator('.wf-label-specs').count(),0);
  await p.evaluate(()=>{WFProductLabels.close();wfOpenStatement('c0')});
  assert(await p.locator('#wfsa .wsa-shell').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await p.evaluate(()=>openPrintOptionsModal());
  const invoice=p.locator('[data-layout=proforma]');
  await invoice.selectOption('compact');assert.equal(await p.evaluate(()=>S.printOpts.design),'compact');
  assert.deepEqual(errors,[]);
 });
}

// Resize the live form, including the custom colour picker, without resetting its values.
for(const [engine,app,languages] of [[chromium,'accounting',['ar','fr','ru']],[webkit,'showroom',['tr','en']]]){
 test(app+' statement controls stay separated and keyboard accessible across widths',{timeout:90000},async t=>{
  const {p,errors}=await open(t,engine,app,390,840,languages[0]);
  const box=p.locator('#wfsa');
  for(const lang of languages){
   await p.evaluate(lang=>{
    setLang(lang);
    S.companies[0].name='Demo · عميل تجريبي مع اسم طويل لاختبار المسافات';
    wfOpenStatement('c0');
   },lang);
   await box.locator('#wfsaClient').waitFor();
   if(!await box.locator("#wfsaFrom").isVisible())await box.locator("#wfsaRange").tap();
   if(!await box.locator('.wsa-print-options').evaluate(el=>el.open))await box.locator('.wsa-print-options summary').tap();
   const layout=box.locator('#wfsaLayout');
   await layout.focus();
   await layout.selectOption('compact');
   assert.equal(await p.evaluate(()=>document.activeElement.id),'wfsaLayout');
   await box.locator('#wfsaInk').selectOption('custom');
   await box.locator('#wfsaPick .wf-color-trigger').waitFor();
   for(const [field,name] of [['wfsaExecutive','Demo A'],['wfsaContact','Demo B']]){
    await box.locator('#'+field).evaluate((input,value)=>{
     input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));
    },name);
   }
   await box.locator('#wfsaBoth').check();
   for(const width of [320,390,440,540,701,768,920,1024,1280,1536]){
    await p.setViewportSize({width,height:880});
    const issues=await box.evaluate(async el=>{
     await document.fonts.ready;
     // Measure natural gaps with the sticky toolbar at its origin.
     // Its hit testing after scrolling is checked in statement-dialog674.
     el.scrollTop=0;
     const out=[],rect=node=>node.getBoundingClientRect();
     const fields=[...el.querySelectorAll('.wsa-filters label,.wf-paper-controls label,.wf-paper-controls [data-default-layout],.wsa-options label,.wsa-options button,.wsa-extra button,.wsa-head button')]
      .filter(node=>node.getClientRects().length);
     const name=n=>n.id||n.dataset.action||n.querySelector('input,select')?.id||n.tagName;
     const items=fields.map(node=>({node,r:rect(node)}));
     for(const [i,{node,r}] of items.entries()){
      const input=node.querySelector('input:not(.wf-color-native),select,.wf-color-trigger')||node;
      if(r.left<0||r.right>el.clientWidth+1||r.height<43||node.scrollWidth>node.clientWidth+2)out.push(['clip',name(node),r.left,r.right,r.height,node.scrollWidth,node.clientWidth]);
      if(node.matches('label:not(.wsa-check)')&&rect(input).top-r.top<19)out.push(['label',name(node)]);
      for(const other of items.slice(i+1)){
       const b=other.r,dx=Math.max(r.left-b.right,b.left-r.right),dy=Math.max(r.top-b.bottom,b.top-r.bottom);
       if(dx<11.5&&dy<11.5)out.push(['gap',name(node),name(other.node),dx,dy]);
      }
     }
     const rows=[...el.querySelectorAll('.wsa-filters :is(select,input)')].map(rect);
     if(rows.length!==6||rows.some((r,i)=>rows.slice(i+1).some(b=>Math.abs(b.top-r.top)>1&&Math.abs(b.top-r.top)<42)))out.push('alignment');
     if(el.scrollWidth>el.clientWidth+1)out.push('horizontal overflow');
     return out;
    });
    assert.deepEqual(issues,[],lang+' '+width+' '+JSON.stringify(issues));
   }
   assert.equal(await box.locator('#wfsaExecutive').inputValue(),'Demo A');
   assert.equal(await box.locator('#wfsaContact').inputValue(),'Demo B');
   assert(await box.locator('#wfsaBoth').isChecked());
   const changeDate=(id,value)=>box.locator('#'+id).evaluate((input,v)=>{
    input.value=v;input.dispatchEvent(new Event('change',{bubbles:true}));
   },value);
   await changeDate('wfsaTo','2025-02-01');
   await changeDate('wfsaFrom','2025-02-02');
   assert.equal(await box.locator('#wfsaFrom').getAttribute('aria-invalid'),'true');
   assert(await box.locator('[data-action=sharePDF]').isDisabled());
   assert(await box.locator('[data-action=pdf]').isDisabled());
   assert.equal(await box.locator('.wsa-kpis').count(),0);
   await changeDate('wfsaFrom','2025-01-01');
   assert(await box.locator('[data-action=sharePDF]').isEnabled());
   assert(await box.locator('#wfsaBoth').isChecked());
   assert.equal(await box.locator('#wfsaContact').inputValue(),'Demo B');
   await layout.selectOption('classic');
   await box.locator('#wfsaDetails').uncheck();
   assert.equal(await box.locator('#wfsaContact').count(),0);
   await box.locator('[data-action=close]').click();
  }
  assert.deepEqual(errors,[]);
 });
}

// Verify the real app palette in both themes and a separate statement ink.
for(const [engine,app] of [[chromium,'accounting'],[webkit,'showroom']]){
 test(app+' statement palette and print choice',{timeout:45000},async t=>{
  const {p,errors}=await open(t,engine,app,390,860,'ar');
  async function show(){
   await p.evaluate(()=>wfOpenStatement('c0'));
   const options=p.locator('#wfsa .wsa-print-options');
   if(!await options.evaluate(el=>el.open))await options.locator('summary').tap();
  }
  await show();
  const ink=p.locator('#wfsaInk'),sample=p.locator('#wfsaPaper');
  const swatch=()=>sample.evaluate(el=>el.style.getPropertyValue('--ink'));
  await ink.selectOption('original');
  assert.ok(await swatch());
  for(const theme of ['light','dark']){
   await p.evaluate(theme=>document.documentElement.setAttribute('data-theme',theme),theme);
   await p.waitForFunction(()=>{
    const pane=document.querySelector('#wfsa'),styles=getComputedStyle(pane);
    const color=sel=>getComputedStyle(pane.querySelector(sel)).backgroundColor;
    const rgb=styles.getPropertyValue('--wow-accent').trim().slice(1).match(/../g).map(n=>parseInt(n,16));
    const css=color('.wsa-current');
    const bg=css.match(/[\d.]+/g).slice(0,3).map(v=>Number(v)*(css.startsWith('color(')?255:1));
    const dark=document.documentElement.dataset.theme==='dark';
    return color('.wsa-head .wsa-primary')==='rgb('+rgb.join(', ')+')'&&
     bg.every(n=>dark?n<130:n>160)&&color('.wsa-current')===color('[data-default-layout]:disabled');
   });
   assert.equal(await p.locator('#wfsa .wsa-caption svg[aria-hidden=true]').count(),6);
   assert.equal(await p.locator('#wfsa').evaluate(el=>el.scrollWidth<=el.offsetWidth+1&&
    [...el.querySelectorAll('.wsa-filters label,.wsa-print-options')].every(n=>{
     const r=n.getBoundingClientRect();
     return r.left>=0&&r.right<=innerWidth;
    })),true);
  }
  await ink.selectOption('custom');
  const picker=p.locator('#wfsaCustom');
  async function choose(value){
   await p.locator('#wfsaCustomPicker').tap();
   await p.locator('#wfColorHex').fill(value);
   await p.locator('.wf-color-apply').tap();
  }
  await choose('#21445d');
  assert.equal((await swatch()).replaceAll(' ',''),'rgb(33,68,93)');
  await choose('#87462c');
  const custom=await swatch();
  await p.locator('#wfsa [data-action=close]').tap();
  await show();
  assert.equal(await picker.inputValue(),'#87462c');
  assert.equal(await swatch(),custom);
  assert.deepEqual(errors,[]);
 });
}

for(const [engine,app,lang,width,height] of [[chromium,'accounting','ar',740,360],[webkit,'showroom','fr',480,320]]){
  test(app+' pinned headings and accessible controls on short viewports',async t=>{
    const {p,errors}=await open(t,engine,app,width,height,lang);
    await p.evaluate(()=>{
      document.documentElement.dataset.theme=document.documentElement.lang==='ar'?'light':'dark';
      S.products[0].name='Table 0 '.repeat(20);
      S.products[0].priceB=80;
    });
    async function pinned(title,scroll,control){
      const heading=p.locator(title).first();
      await heading.waitFor();
      const scroller=p.locator(scroll).first();
      await scroller.evaluate(node=>Promise.allSettled(node.getAnimations().filter(a=>a.effect.getComputedTiming().endTime<1000).map(a=>a.finished)));
      const move=async y=>{
        const delta=await scroller.evaluate((el,y)=>{
          el.scrollTo({top:y,behavior:'instant'});
          return el.scrollTop;
        },y);
        await settle(p);
        return delta;
      };
      await move(0);
      const start=await heading.boundingBox();
      assert.ok(start&&start.y>=-1&&start.y+start.height<=height,title);
      assert.ok(await move(300)>0,scroll+' should scroll');
      const end=await heading.boundingBox();
      assert.ok(Math.abs(end.y-start.y)<2,title+' moved '+start.y+' to '+end.y);
      if(control)await p.locator(control).first().tap({trial:true,timeout:2000});
    }
    await visit(p,'create-invoice');
    const commands=p.locator('.wf-invoice-primary-actions button:visible');
    assert.equal(await commands.count(),3);
    for(const button of await commands.all()){
      assert.ok(await button.evaluate(b=>{
        const r=b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }),'invoice command covered');
    }
    await pinned('#invFormTitle','html');
    await visit(p,'settings');
    await p.locator('#wf-settings-tab-appearance').tap();
    await pinned('#wfSettingsDialogTitle','#wfSettingsDialog .wf-settings-content','#wfSettingsDialog > header button');
    await p.locator('#wfSettingsDialog > header button').first().tap();
    await p.locator('#wfSettingsDialog').waitFor({state:'hidden'});
    await p.evaluate(()=>openPrintOptionsModal());
    await pinned('#printOptionsModal .modal-title','#printOptionsModal > .modal','#printOptionsModal .modal-close');
    await p.locator('#printOptionsModal .modal-close').tap();
    await p.locator('#printOptionsModal.open').waitFor({state:'detached'});
    await p.evaluate(()=>openDM('Item '.repeat(45),()=>{}));
    await p.locator(app==='accounting'?'#dmReviewed:focus':'#dmInput:focus').waitFor();
    await pinned('#dmTitle','#deleteModal .delete-modal','#dmCancelBtn');
    await p.locator('#dmCancelBtn').tap();
    await visit(p,'products');
    await p.locator('#wfProductLabelsOpen').tap();
    await pinned('#wfProductLabels .wf-label-heading','html','#wfProductLabels .wf-label-back');
    await p.locator('#wfProductLabels .wf-label-back').tap();
    await p.locator('#wfProductLabels').waitFor({state:'hidden'});
    if(app==='showroom'){
      await p.locator('[data-product-id="p0"] .wow-options').tap();
      const close='dialog.wow-basket-sheet header button';
      await pinned('#wow-basket-title','dialog.wow-basket-sheet',close);
      assert.ok((await p.locator(close).boundingBox()).width>=44);
      await p.locator(close).tap();
      await p.locator('dialog.wow-basket-sheet').waitFor({state:'hidden'});
    }
    assert.deepEqual(errors,[]);
  });
}
