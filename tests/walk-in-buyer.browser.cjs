'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const acorn=require('acorn');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
const html=read('index.html');
function source(name){
  let start=html.indexOf('function '+name+'(');
  assert.ok(start>=0,name);
  if(html.slice(start-6,start)==='async ')start-=6;
  return html.slice(start,acorn.parseExpressionAt(html,start,{ecmaVersion:'latest'}).end);
}
async function installSale(page){
  for(const file of ['account-statement-core.js','modules/business-apps/ledger.js'])await page.addScriptTag({path:path.join(root,file)});
  await page.addScriptTag({content:['getAutoInvNo','saveInvoice','previewInvoice'].map(source).join('\n')});
  await page.evaluate(()=>{
    for(const key of ['invNotes','invRegDate','invLoadDate','sumDeposit','sumDiscount']){
      const input=document.createElement('input');input.id=key;input.hidden=true;document.body.append(input);
    }
    Object.assign(S,{invCurrency:'USD',settings:{nextNoRet:3000},currentInvPayments:[],payments:[],invoices:[],
      invItems:[{name:'table',priceUSD:7,totalUSD:7,qty:1}],printLang:'en',printOpts:{}});
    WFAccountAccess.allow=()=>true;
    window.wfNewRecordId=()=>crypto.randomUUID();window.t=x=>x;
    for(const key of ['scheduleInvoicePdfPreparation','wfPublishCommittedSettings','wfPublishCommittedInvoice',
      'showToast','showPage','updateDash','qblUpdateCartUI'])window[key]=()=>{};
    window.wfWriteBatch=async operations=>{window.writes=structuredClone(operations);return operations.map(row=>row.value);};
  });
}
const countries=html.match(/const WORLD_COUNTRIES = \[[\s\S]*?\n\];/)[0];
const style=[...html.slice(0,html.indexOf('</head>')).matchAll(/<style\b[^>]*>[\s\S]*?<\/style>|<link\s+rel="stylesheet" href="[^"]+\.css[^"]*"[^>]*>/gi)].map(m=>m[0]).join('\n');
const customer=html.slice(html.indexOf('<select class="fc" id="invCoSel"'),html.indexOf('<div class="fg" id="invCountryField"'));
const fixture='<!doctype html><html lang="ar" dir="rtl" data-mark-app="accounting" data-wf-account-state="ready"><meta charset="utf-8"><meta name="viewport" content="width=device-width">'+style+
  '<body><main id="mainContent" class="main"><section class="page active wf-invoice-workspace" id="page-create-invoice">'+
  '<div class="inv-step-body" id="step1Body"><div class="wf-invoice-essentials" id="wfInvoiceEssentials"><div class="fg wf-invoice-field-invCoSel">'+customer+
  '<div id="invCountryField"></div><div id="invProvinceField"></div></div></div></section></main></body></html>';

test('offline compact city list covers each country without bundling all towns twice',()=>{
  const list=read('data/walk-in-cities.json'),codes=new Set(JSON.parse(list).map(row=>row[0]));
  assert.ok(Buffer.byteLength(list)<400000);
  for(const file of fs.readdirSync(path.join(root,'data/cities')).filter(name=>/^[A-Z]{2}\.json$/.test(name)))
    assert.ok(codes.has(file.slice(0,2)),file);
});

for(const engine of [chromium,webkit])test(engine.name()+' touch sale, two-field offline lookup, edits, isolation and keyboard',async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:800},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(4500);
  const errors=[],data=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.host!=='fixture.invalid'){external.push(url.host);return route.abort();}
    if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:fixture});
    if(url.pathname.startsWith('/data/'))data.push(url.pathname);
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!(/\.(css|woff2?|ttf|svg|png|json)$/i.test(file)))return route.abort();
    return route.fulfill({path:file});
  });
  await page.goto('https://fixture.invalid/');
  await page.addScriptTag({content:countries});
  await page.evaluate(()=>{
    window.S={lang:'ar',invType:'internal_retail',editInvId:null,companies:[]};
    window.snap={workspaceId:'w',currentAccount:{id:'u'}};
    window.WFAccountAccess={can:()=>true,service:{getSnapshot:()=>snap}};
    window.onCoSelect=()=>WFWalkIn.reflect(invCoSel.value);
  });
  for(const file of ['location-data.js','turkey-cities.js','walk-in.js'])await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(()=>{WFWalkIn.attach(invCoSel,'');WFWalkIn.choose();});
  const country=page.locator('#wfWalkCountry'),city=page.locator('#wfWalkCity');
  const buyer=()=>page.evaluate(()=>WFWalkIn.read(invCoSel.value));
  const option=(field,text)=>page.locator('#wfWalk'+field+'List [role=option]').filter({hasText:text}).first();
  assert.equal(await buyer(),null);
  assert.equal(await page.locator('#wfWalkBuyer input:visible').count(),2);
  assert.equal(await page.locator('#invProvinceField').isVisible(),false);
  await city.fill('با');
  await option('City',/باريس.*فرنسا/).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(data,['/data/walk-in-cities.json']);
  if(process.env.BUYER_SCREENSHOT&&engine===chromium)await page.screenshot({path:process.env.BUYER_SCREENSHOT,animations:'disabled'});
  await option('City',/باريس.*فرنسا/).tap();
  assert.equal(await country.inputValue(),'فرنسا');
  assert.deepEqual(await buyer(),{country:'FR',city:'باريس',name:'',phone:''});
  await country.fill('تر');
  assert.equal(await city.inputValue(),'');
  await option('Country','تركيا').tap();
  await city.fill('عن');
  await option('City','عنتاب').tap();
  assert.equal((await buyer()).country,'TR');
  await page.locator('#wfWalkBuyer summary').tap();
  await page.locator('#wfWalkName').fill('أمين <b>');await page.locator('#wfWalkPhone').fill('٠٥٣٢١٢٣٤٥٦٧');
  const sale=await buyer();
  assert.equal(sale.name,'أمين <b>');assert.equal(sale.phone,'+90 5321234567');
  assert.ok(data.every(file=>['/data/walk-in-cities.json','/data/cities/FR.json','/data/cities/TR.json'].includes(file)));
  await page.evaluate(()=>{
    const current=WFWalkIn.pending(invCoSel.value),copy=WFWalkIn.display(current,WFWalkIn.read());
    if(current.name===copy.name||current.phone||current.city||current===copy)throw Error('Shared customer changed');
    invCoSel.value='';onCoSelect();
  });
  assert.equal(await buyer(),null);
  await page.evaluate(()=>WFWalkIn.choose());assert.equal(await buyer(),null);
  await page.evaluate(value=>WFWalkIn.restore(value),sale);assert.deepEqual(await buyer(),sale);
  await page.evaluate(()=>window.dispatchEvent(new Event('wf-account-access-change')));
  assert.deepEqual(await buyer(),sale);
  await page.evaluate(()=>{snap.workspaceId='w2';window.dispatchEvent(new Event('wf-account-access-change'));});
  assert.equal(await buyer(),null);
  await page.evaluate(()=>{S.lang='en';document.documentElement.lang='en';document.documentElement.dir='ltr';WFWalkIn.choose();});
  await country.fill('Fr');await country.press('ArrowDown');await country.press('Enter');
  assert.equal(await country.inputValue(),'France');
  await city.fill('Par');await option('City','Paris').waitFor();await city.press('ArrowDown');await city.press('Enter');
  assert.equal((await buyer()).city,'Paris');
  await city.fill('My town');await city.press('Escape');
  assert.equal((await buyer()).city,'My town');
  await installSale(page);
  const preview=await page.evaluate(()=>previewInvoice(false));
  assert.equal(preview.walkInBuyer.country,'FR');assert.equal(preview.city,'My town');
  const writes=await page.evaluate(async()=>{await saveInvoice();return window.writes;});
  const saved=writes.find(op=>op.store==='invoices').value,shared=writes.find(op=>op.store==='companies').value;
  assert.deepEqual(saved.walkInBuyer,preview.walkInBuyer);
  assert.equal(shared.city,'');assert.equal(shared.phone,'');assert.equal(shared.walkInBuyer,undefined);
  await page.evaluate(inv=>{
    S.editInvId=inv.id;
    invCoSel.add(new Option('Shared',inv.companyId));invCoSel.value=inv.companyId;
    onCoSelect();WFWalkIn.restore(inv.walkInBuyer);
  },saved);
  assert.deepEqual(await buyer(),saved.walkInBuyer);
  await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='locked';});
  assert.equal(await buyer(),null);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
});
