'use strict';
// Exercise the bundled motion provider, real smart picker and ledger offline.
// The fixture emits only snapshots. No company or account connection is used.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const base=path.resolve(__dirname,'..');
for(const engine of [chromium,webkit])test(engine.name()+' · ledger receipts and selection feedback',async t=>{
 const browser=await engine.launch();
 t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:360,height:800},hasTouch:true,reducedMotion:'no-preference'});
 const errors=[];
 p.setDefaultTimeout(4000);
 p.on('pageerror',error=>errors.push(error.message));
 await p.context().setOffline(true);
 await p.setContent('<!doctype html><html lang="ar" dir="rtl" data-mark-app="accounting"><style>body{margin:10px;font-family:Arial} [data-theme=dark] body{background:#18232d}</style><main></main></html>');
 await p.evaluate(()=>window.WFBusinessApp='accounting');
 for(const file of ['ui-identity.css','modules/business-apps/apps.css','modules/finance/styles.css','ui-motion.css','smart-select.css','modules/finance/company-books.css'])
  await p.addStyleTag({path:path.join(base,file)});
 for(const file of ['vendor/motion-15.0.2/dom-mini.js','ui-navigation-motion.js','mark-section-icons.js','smart-select.js','modules/finance/company-books.js'])
  await p.addScriptTag({path:path.join(base,file)});
 await p.evaluate(()=>{
  const data={owner:false,first:false,second:true,transfer:false,writeSecond:true,
   company:{id:'fixture',name:'WOW SEHPA'},entries:[],boxes:[
    {id:'first',name:'A',currency:'TRY',balance:'110.50'},{id:'next',name:'B',currency:'USD',balance:'25.00'}]};
  window.writes=0;
  window.restart=(lang='ar')=>{
   window.closeBooks?.();
   document.documentElement.lang=lang;
   document.documentElement.dir=lang==='ar'?'rtl':'ltr';
   let state={offline:true,pending:1,issues:[],snapshot:data,savedAt:Date.UTC(2026,11,19,9)},update;
   const sync={get:()=>state,subscribe:fn=>{update=fn;return ()=>{update=null;};}};
   window.change=patch=>{state={...state,...patch};update(state);};
   window.closeBooks=WOWCompanyBooks.mount(document.querySelector('main'),{lang,initial:data,sync,request(){writes++;}});
  };
  window.glyph=()=>document.querySelector('.cb-sync-status>.cb-icon');
  window.tracks=el=>el.getAnimations().flatMap(a=>Object.keys(a.effect.getKeyframes()[0])
   .filter(key=>!['offset','computedOffset','composite','easing'].includes(key))).sort();
  window.issue={commandId:'attempt',code:'INVALID_INSUFFICIENT_BALANCE',action:'books.purchase',data:{box:'first',amount:'75.00'}};
  restart();
 });
 const fit=async()=>assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.cb-page,.cb-field,.cb-sync,.cb-sync-status,.cb-choice,.cb-issue,.cb-btn')]
  .filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.className)),[]);
 const snap=async state=>{
  if(process.env.BOOKS_SCREENSHOTS)await p.screenshot({path:path.join(process.env.BOOKS_SCREENSHOTS,engine.name()+'-'+state+'.png'),fullPage:true});
 };
 await t.test('one receipt after the queue empties, no repeated heartbeat or time announcements',async()=>{
  await fit();
  assert.match(await p.locator('.cb-sync [role=status]').textContent(),/بانتظار المزامنة/);
  assert.doesNotMatch(await p.locator('.cb-sync').innerText(),/[٠-٩۰-۹]/,'Arabic sync counts and timestamps use digits 0-9');
  await p.context().setOffline(false);
  const result=await p.evaluate(()=>{
   change({offline:false,syncing:true});
   change({pending:0});
   const during=document.querySelector('.cb-sync').dataset.state;
   change({syncing:false,savedAt:Date.UTC(2026,11,19,10)});
   const receipt=glyph(),live=document.querySelector('.cb-sync [role=status]').firstChild;
   const motion=receipt.getAnimations()[0];
   change({savedAt:Date.UTC(2026,11,19,11)});
   const stable=receipt===glyph()&&motion===glyph().getAnimations()[0]&&live===document.querySelector('.cb-sync [role=status]').firstChild;
   const spoken=live.textContent;
   const buttons=document.querySelector('.cb-actions'),top=buttons.offsetTop;
   change({syncing:true});
   const stationary=top===buttons.offsetTop&&receipt===glyph()&&live===document.querySelector('.cb-sync [role=status]').firstChild;
   change({syncing:false});
   return {during,stable,spoken,animated:!!motion,stationary,same:receipt===glyph()&&motion===glyph().getAnimations()[0]};
  });
  assert.deepEqual(result,{during:'syncing',stable:true,spoken:'تمّت المزامنة',animated:true,stationary:true,same:true});
  await snap('receipt');
 });
 await t.test('review has a distinct mark and adapting the layout preserves the status',async()=>{
  assert.deepEqual(await p.evaluate(()=>{
   change({pending:1});change({pending:0,issues:[issue]});
   return tracks(glyph());
  }),['opacity','transform']);
  assert.equal(await p.locator('.cb-sync').getAttribute('data-state'),'review');
  assert.equal(await p.locator('.cb-issue').count(),1);
  await fit();await snap('review');
  for(const [lang,width,theme] of [['ru',320,'dark'],['ar',390,'dark'],['fr',768,'light'],['en',1366,'light']]){
   await p.setViewportSize({width,height:800});
   await p.evaluate(([lang,theme])=>{
    document.documentElement.dataset.theme=theme;restart(lang);change({offline:false,issues:[issue]});
   },[lang,theme]);
   await fit();
  }
 });
 await t.test('touch, keyboard, rapid reselection, immediate back and background receipts preserve the form',async()=>{
  await p.setViewportSize({width:360,height:800});
  await p.evaluate(()=>{restart();change({offline:false});});
  await p.locator('[data-cb=sale]').tap();
  const from=p.locator('select[name=fromBox]');
  await from.tap();await p.locator('.wc-row').last().tap();
  assert.equal(await from.inputValue(),'second/next');
  await from.press('Enter');await p.keyboard.press('Home');await p.keyboard.press('Enter');
  assert.equal(await from.inputValue(),'second/first');
  await p.locator('input[name=amount]').fill('13.50');
  const selected=await p.evaluate(()=>{
   const input=document.activeElement,box=document.querySelector('select[name=fromBox]'),mark=document.querySelector('.cb-choice .cb-icon');
   for(const i of [1,0,1]){box.selectedIndex=i;box.dispatchEvent(new Event('change',{bubbles:true}));}
   change({pending:0,syncing:false});
   return [document.activeElement===input,input.value,box.value,tracks(mark),document.querySelector('.cb-field .cb-value').textContent];
  });
  assert.deepEqual(selected,[true,'13.50','second/next',['opacity','transform'],'25.00 USD']);
  await fit();await snap('selection');
  assert.deepEqual(await p.evaluate(()=>{
   const mark=document.querySelector('.cb-choice .cb-icon');
   document.querySelector('[data-cb=back]').click();
   return [mark.isConnected,mark.getAnimations().length,document.activeElement.dataset.cb,writes];
  }),[false,0,'sale',0]);
 });
 await t.test('system and in-app reduced motion leave immediate, readable final states',async()=>{
  for(const system of [false,true]){
   await p.emulateMedia({reducedMotion:system?'reduce':'no-preference'});
   await p.waitForFunction(reduce=>matchMedia('(prefers-reduced-motion: reduce)').matches===reduce,system);
   await p.evaluate(()=>new Promise(requestAnimationFrame));
   assert.deepEqual(await p.evaluate(system=>{
    document.documentElement.dataset.wfMotion=system?'full':'reduced';
    restart();change({offline:false,pending:0});
    const receipt=glyph().getAnimations().length;
    document.querySelector('[data-cb=sale]').click();
    const box=document.querySelector('select[name=fromBox]');
    box.selectedIndex=1;box.dispatchEvent(new Event('change',{bubbles:true}));
    const choice=document.querySelector('.cb-choice .cb-icon').getAnimations().length;
    closeBooks();
    return [receipt,choice,box.value,writes];
   },system),[0,0,'second/next',0]);
  }
 });
 assert.deepEqual(errors,[]);
});
