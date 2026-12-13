'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const base=path.resolve(__dirname,'..');

for(const engine of [chromium,webkit])test(engine.name()+' finance indicators keep currencies separate and respect masking',async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,locale:'ar',serviceWorkers:'block'});
 p.setDefaultTimeout(6500);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.origin!=='https://desk.test')return r.abort();
  if(u.pathname.endsWith('/wow-cloud-config.js'))return r.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
  const file=path.resolve(base,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(base+path.sep))return r.abort();
  try{await r.fulfill({path:file});}catch{await r.fulfill({status:404,body:''});}
 });
 await seen(p);await p.goto('https://desk.test/accounting/');
 await p.locator('#mkWork').waitFor();await p.locator('#wfStartupCover').waitFor({state:'hidden'});
 await p.evaluate(async()=>{
  await document.fonts.ready;await WFFinanceEntry.loadCore();
  window.WFFinanceEntry={provide(mount){window.showFinance=mount;}};
  const report=(month,kind,inflow,outflow,net,currency='USD')=>({month,kind,inflow,outflow,net,currency});
  const rows={boxes:[
   {id:'a',name:'One',currency:'USD',balance:'0.1',threshold:'1'},
   {id:'b',name:'Two',currency:'USD',balance:'0.2'},
   {id:'c',name:'Three',currency:'TRY',balance:'90123.45'}],
   reports:[report('2026-11','transfer','100','0','100'),report('2026-11','transfer','0','100','-100'),
    report('2026-11','expense','0','25.01','-25.01'),report('2026-12','income','42.1','0','42.1'),
    report('2026-12','income','200','0','200','EUR')]};
  const api={can:()=>!window.denied,getSession:()=>({role:'owner'}),request:async(action,{tab,limit,offset=0})=>{
   if(!action.endsWith('.list'))throw Error('Unexpected write');
   const data=rows[tab]||[],end=offset+(limit===100?2:limit);
   return {items:data.slice(offset,end),more:end<data.length};
  }};
  window.enter=async tab=>{
   window.handle?.dispose();
   document.querySelectorAll('.page.active').forEach(el=>el.classList.remove('active'));
   const area=document.getElementById('page-finance');area.classList.add('active');
   window.handle=await showFinance({api,container:area.querySelector('.wf-ops-body'),lang:'ar',route:'finance',params:{tab}});
  };
 });
 await p.addScriptTag({path:path.join(base,'modules/finance/workspace.js')});
 await p.context().setOffline(true);
 const usd=p.locator('.wf-fin-indicator[data-currency=USD]'),bar=usd.locator('summary');
 const amount=async value=>p.evaluate(v=>WFFinanceCore.amount(v,'ar'),value);
 for(const [width,height,theme] of [[320,568,'light'],[800,1024,'dark'],[1366,768,'light']]){
  await p.setViewportSize({width,height});await p.emulateMedia({reducedMotion:width===320?'no-preference':'reduce'});
  await p.evaluate(theme=>{document.documentElement.dataset.theme=theme;return enter('boxes');},theme);
  assert.equal(await usd.locator('strong').textContent(),await amount('0.30'));
  assert.equal(await p.locator('[data-currency=TRY] strong').textContent(),await amount('90123.45'));
  assert.match(await usd.locator('.wf-fin-warning').textContent(),/1/);
  await bar.tap();assert(await usd.locator('dl').isVisible());
  await bar.focus();await p.keyboard.press('Enter');assert(!(await usd.locator('dl').isVisible()));
  await p.evaluate(()=>enter('reports'));
  assert.equal(await usd.locator('strong').textContent(),await amount('17.09'));
  await bar.tap();
  const detail=await usd.locator('dd').allTextContents();
  assert.deepEqual(detail,await Promise.all(['42.1','25.01','-25.01','42.1'].map(amount)));
  assert.deepEqual(await usd.locator('i').evaluateAll(els=>els.map(e=>e.dataset.sign)),['negative','positive']);
  if(width!==320)assert.equal(await usd.locator('i').first().evaluate(e=>getComputedStyle(e).animationName),'none');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.locator('.wf-fin-actions').getByText('إخفاء المبالغ',{exact:true}).tap();
  assert.equal(await p.locator('.wf-fin-ticker').count(),0);
 }
 await p.evaluate(()=>{window.denied=true;return enter('reports');});
 assert.equal(await p.locator('.wf-fin-ticker').count(),0);
 assert.deepEqual(errors,[]);
});
