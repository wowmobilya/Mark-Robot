'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const sample={
 owner:true,first:true,second:true,transfer:true,writeSecond:true,firstName:'الأولى',
 company:{id:'company',name:'WOW SEHPA',version:1,logo:'',hidden:false},
 boxes:[{id:'a',name:'الفرع',currency:'TRY',balance:'4500.25'},{id:'b',name:'فرع ٢',currency:'TRY',balance:'10.00'},
  {id:'c',name:'نقدي',currency:'USD',balance:'23.00'}],
 firstBoxes:[{id:'main:TRY',name:'الرئيسي',currency:'TRY',balance:'12500.00'}],
 entries:[{id:'e1',box:'a',kind:'sale',day:'2026-12-01',currency:'TRY',amount:'4500.25',note:'Sehpa · 808'},
  {id:'e2',box:'a',kind:'purchase',day:'2026-12-03',currency:'TRY',amount:'-50',note:'Coffee table'}],
 members:[{id:'m1',name:'One',version:3,access:'first',writeSecond:false,transfer:false,canEditFirst:true},
  {id:'m2',name:'Two',version:7,access:'second',writeSecond:true,transfer:false,canEditFirst:false}]
};
async function setup(browser){
 const page=await browser.newPage({viewport:{width:360,height:790},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 page.setDefaultTimeout(4000);
 await page.setContent('<!doctype html><html data-mark-app="accounting"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:12px;background:#f5f6f8;font-family:Arial}[data-theme=dark] body{background:#192531}</style><body><main id="host"></main></body></html>');
 await page.evaluate(()=>window.WFBusinessApp='accounting');
 for(const f of ['ui-identity.css','modules/business-apps/apps.css','modules/finance/styles.css','modules/finance/company-books.css'])
  await page.addStyleTag({path:path.join(root,f)});
 for(const f of ['mark-section-icons.js','ui-navigation-motion.js','modules/finance/core.js','modules/finance/company-books.js'])
  await page.addScriptTag({path:path.join(root,f)});
 await page.evaluate(fixture=>{
  window.start=(lang='ar',mode='owner')=>{
   window.ctrl?.abort();
   const signal=(window.ctrl=new AbortController()).signal;
   document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.documentElement.lang=lang;
   const m=structuredClone(fixture);
   if(mode==='empty'){Object.assign(m,{company:null,boxes:[],entries:[],members:[],second:false});}
   if(mode==='manage'){delete m.boxes;delete m.firstBoxes;delete m.entries;}
   if(mode==='staff')Object.assign(m,{first:false,owner:false,transfer:false,writeSecond:false,firstBoxes:[],members:[]});
   window.calls=[];window.changes=[];window.exits=0;window.reply='';
   const request=async(action,payload)=>{
    window.calls.push({action,payload});
    if(window.reply==='unknown')throw Error('NETWORK');
    if(window.reply==='denied')throw Error('ACCESS_DENIED');
    if(window.reply==='blocked')await new Promise(resolve=>window.release=resolve);
    if(action==='books.create'||action==='books.profile')Object.assign(m,{company:{id:'test',version:2,...payload},second:true});
    return structuredClone(m);
   };
   window.cleanup=WOWCompanyBooks.mount(document.querySelector('main'),{
    lang,signal,request,alerts:window.testAlerts,initial:structuredClone(m),onChange:(_,action)=>changes.push(action),onExit:()=>exits++,manageOnly:mode==='manage'
   });
  };
  start();
 },sample);
 return page;
}
const fit=async p=>assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.cb-page,.cb-btn,.cb-title,.cb-field,.cb-value,.cb-card,.cb-editor,.cb-toggle,.cb-summary')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>[e.className,e.scrollWidth,e.clientWidth])),[]);
const tap=(p,k)=>p.locator('[data-cb='+k+']').tap(),field=(p,k)=>p.locator('[name='+k+']');
const snap=async(p,f)=>{if(process.env.BOOKS_SCREENSHOTS)await p.screenshot({path:path.join(process.env.BOOKS_SCREENSHOTS,f+'.png'),fullPage:true});};
for(const engine of [chromium,webkit])test(engine.name()+' · independent accounting companies',async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 const p=await setup(browser),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const recent=()=>p.evaluate(()=>window.calls.at(-1));
 await t.test('empty start, editable independent logo and name, hidden state',async()=>{
  await p.evaluate(()=>start('ar','empty'));
  assert.equal(await field(p,'name').inputValue(),'WOW SEHPA');
  assert.equal(await p.locator('[data-cb=sale]').count(),0);
  await field(p,'name').fill('<img src=x>');await tap(p,'review');
  assert.equal(await p.locator('.cb-summary img').count(),0);await p.keyboard.press('Escape');
  assert.equal(await field(p,'name').inputValue(),'<img src=x>');await field(p,'name').fill('Brand 2');
  const data=await p.evaluate(()=>document.createElement('canvas').toDataURL());
  await p.locator('input[type=file]').setInputFiles({name:'logo.png',mimeType:'image/png',buffer:Buffer.from(data.split(',')[1],'base64')});
  await p.locator('img.cb-logo').waitFor();await tap(p,'remove');
  assert.equal(await p.locator('img.cb-logo').count(),0);
  await field(p,'hidden').check();await tap(p,'review');await fit(p);
  assert.equal(await recent(),undefined);
  await tap(p,'confirm');
  assert.equal((await recent()).action,'books.create');
  assert.equal((await recent()).payload.logo,'');assert.equal((await recent()).payload.hidden,true);
  assert.equal(await p.locator('.cb-title').textContent(),'Brand 2');
  await tap(p,'profile');await field(p,'name').fill('SEHPA');await tap(p,'review');await tap(p,'confirm');
  assert.equal((await recent()).payload.version,2);
  await tap(p,'box');await field(p,'name').fill('Cash');await tap(p,'review');await tap(p,'confirm');
  assert.equal((await recent()).action,'books.box');assert.equal((await recent()).payload.currency,'TRY');
 });
 await t.test('sales, purchase, local transfer, cross transfer and trade',async()=>{
  await p.evaluate(()=>start());assert.equal(await p.locator('.cb-note img').count(),0);
  for(const mode of ['sale','purchase','transfer','trade']){
   await tap(p,mode);await field(p,'amount').fill('١٠٠٫٢٥');
   if(mode==='transfer'){
    assert.equal(await field(p,'toBox').locator('option').count(),2);
    await field(p,'toBox').selectOption('second/b');
   }else if(mode==='trade'){
    assert.equal(await field(p,'toBox').locator('option').count(),1);
    await field(p,'fromBox').selectOption('first/main:TRY');
   }
   await tap(p,'review');await fit(p);
   await tap(p,'confirm');const r=await recent();
   assert.equal(r.action,'books.'+(mode==='trade'?'transfer':mode));
   assert.equal(r.payload.amount,'100.25');
   if(mode==='trade'){assert.equal(r.payload.trade,true);assert.equal(r.payload.fromBook,'first');assert.equal(r.payload.toBox,'a');}
   if(mode==='transfer'){assert.equal(r.payload.toBook,'second');assert.equal(r.payload.toBox,'b');}
  }
  await tap(p,'transfer');await field(p,'toBox').selectOption('first/main:TRY');
  await field(p,'amount').fill('5000');await tap(p,'review');assert.equal(await p.locator('.cb-error').count(),1);
  await field(p,'amount').fill('45');await tap(p,'review');await tap(p,'confirm');
  const r=await recent();assert.equal(r.payload.trade,undefined);assert.equal(r.payload.toBox,'main:TRY');
 });
 await t.test('retry an uncertain write without creating a new key, cancel late responses',async()=>{
  await p.evaluate(()=>{start();window.reply='unknown';});
  await tap(p,'sale');await field(p,'amount').fill('1.21');await tap(p,'review');await tap(p,'confirm');
  assert.equal(await p.evaluate(()=>cleanup.busy()),true);
  const tx=await recent();await p.evaluate(()=>window.reply='');await tap(p,'retry');assert.deepEqual(await recent(),tx);
  assert.equal(await p.evaluate(()=>changes.length),1);
  await p.evaluate(()=>window.reply='blocked');
  await tap(p,'sale');await field(p,'amount').fill('17');await tap(p,'review');await tap(p,'confirm');
  await p.evaluate(()=>{document.querySelector('[data-cb=confirm]').click();ctrl.abort();release();});
  assert.equal(await p.locator('.cb-page').count(),0);assert.equal(await p.evaluate(()=>calls.length),3);
 });
 await t.test('owner-only grants, second-only staff and expiration',async()=>{
  await p.evaluate(()=>start('ar','manage'));assert.equal(await p.locator('.cb-list,.cb-balance,[data-cb=sale]').count(),0);
  await tap(p,'grants');await field(p,'access').selectOption('both');
  await field(p,'writeSecond').check();await field(p,'transfer').check();
  await tap(p,'review');await tap(p,'confirm');const tx=await recent();assert.equal(tx.payload.accountId,'m1');
  assert.equal(tx.payload.transfer,true);assert.equal(tx.payload.version,3);
  await tap(p,'grants');await field(p,'accountId').selectOption('m2');await field(p,'access').selectOption('both');
  assert(await field(p,'transfer').isDisabled());
  await field(p,'access').selectOption('none');await tap(p,'review');await tap(p,'confirm');
  assert.equal((await recent()).payload.writeSecond,false);
  await p.evaluate(()=>start('en','staff'));
  assert.equal(await p.locator('[data-cb=grants],[data-cb=profile],[data-cb=transfer],[data-cb=sale],[data-cb=trade],[data-cb=first]').count(),0);
  await p.evaluate(()=>window.reply='denied');await tap(p,'refresh');
  assert.equal(await p.locator('.cb-page').getAttribute('data-stage'),'locked');
  assert.doesNotMatch(await p.locator('main').textContent(),/SEHPA/);
 });
 await t.test('in-app alerts only use the active book, preserve unread on open and mask detail',async()=>{
  await p.setViewportSize({width:320,height:720});
  await p.evaluate(()=>{
   const at=new Date(Date.now()-180000).toISOString();
   window.feed={companyId:'company',name:'Private data',muted:false,unread:2,latest:'23',items:[
    {id:'23',action:'books.sale',at,note:'Secret sale',amount:'100000'},
    {id:'22',action:'books.transfer',trade:true,at,actor:'Private employee'},
    {id:'21',action:'Private action',at},
    {id:'20',action:'books.box',companyId:'other',at}
   ]};
   window.alertCalls=[];window.listeners=new Set();window.emit=()=>listeners.forEach(fn=>fn());
   window.testAlerts={
    get:()=>feed,subscribe:fn=>{listeners.add(fn);return ()=>listeners.delete(fn);},
    refresh:async()=>{alertCalls.push('refresh');emit();},
    seen:async through=>{alertCalls.push(through);feed.unread=0;emit();},
    mute:async value=>{alertCalls.push(value);feed.muted=value;emit();}
   };
   start('ar','manage');
  });
  assert.equal(await p.locator('.cb-bell').count(),0);
  await p.evaluate(()=>start('ar','staff'));
  assert.equal(await p.locator('.cb-count').textContent(),'2');await fit(p);
  await tap(p,'alerts');await fit(p);
  assert.deepEqual(await p.evaluate(()=>alertCalls),['refresh']);
  assert.equal(await p.locator('.cb-unread').count(),2);
  assert.equal(await p.locator('.cb-event time').count(),3);
  assert.doesNotMatch(await p.locator('main').textContent(),/Secret|Private|100000|<img/);
  await tap(p,'refresh');await tap(p,'mute');await fit(p);
  assert.match(await p.locator('[data-cb=mute]').textContent(),/تشغيل/);
  await tap(p,'mute');await tap(p,'seen');
  assert.deepEqual(await p.evaluate(()=>alertCalls),['refresh','refresh',true,false,'23']);
  assert.equal(await p.locator('.cb-unread').count(),0);
  await tap(p,'back');assert(await p.locator('.cb-count').isHidden());
  await p.evaluate(()=>{feed.unread=200;emit();});
  assert.equal(await p.locator('.cb-count').textContent(),'99+');
  await tap(p,'alerts');
  await p.evaluate(()=>{feed.companyId='wrong';emit();});
  assert.equal(await p.locator('.cb-events li').count(),0);
  assert(await p.locator('[data-cb=seen]').isHidden());
  await tap(p,'back');assert(await p.locator('.cb-bell').isHidden());
  await p.evaluate(()=>{ctrl.abort();delete window.testAlerts;});
  assert.equal(await p.evaluate(()=>listeners.size),0);
 });
 await t.test('interruptible shared motion releases detached forms immediately',async()=>{
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.evaluate(()=>start('ar'));
  for(let i=0;i<3;i++){
   await tap(p,'sale');await tap(p,'back');
  }
  assert.equal(await p.evaluate(()=>calls.length),0);
  await p.emulateMedia({reducedMotion:'reduce'});
 });
 await t.test('touch and keyboard navigation with light/dark, five languages',async()=>{
  for(const [lang,width] of [['ar',320],['ar',390],['en',768],['tr',1366],['fr',320],['ru',360]]){
   await p.setViewportSize({width,height:780});await p.evaluate(l=>{document.documentElement.dataset.theme=l==='ar'&&innerWidth===390?'dark':'light';start(l);},lang);
   await fit(p);
   if(engine===chromium)await snap(p,'books-'+lang+'-'+width);
   await tap(p,'grants');await fit(p);await p.keyboard.press('Escape');await tap(p,'trade');await fit(p);
   if(engine===chromium&&lang==='ar')await snap(p,'trade-'+width);
   assert.equal(await p.evaluate(()=>cleanup.back()),true);
  }
 });
 assert.deepEqual(errors,[]);
});
