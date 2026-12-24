'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
const origin='https://workspace.test';
const settle=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));

for(const engine of [chromium,webkit])test('Accounting section commands, focus and rapid menu changes · '+engine.name(),async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'ar',
    serviceWorkers:'block',reducedMotion:engine===webkit?'reduce':'no-preference'});
  p.setDefaultTimeout(12000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(p);
  await p.goto(origin+'/accounting/');
  await p.locator('#wfStartupCover').waitFor({state:'hidden'});
  await p.locator('#wowHomeDock').waitFor();
  await p.evaluate(()=>document.fonts.ready);
  await settle(p);
  await p.waitForTimeout(250);
  // Follow-up rows must stay tappable when hiding the daily brief.
  const briefToggle=p.locator('#mkWork .mk-banner .mk-view');
  const initial=await briefToggle.getAttribute('aria-label');
  for(let i=0;i<2;i++){
    await briefToggle.tap();
    await settle(p);
    const overlap=await p.evaluate(()=>{
      const bounds=sel=>document.querySelector('#mkWork '+sel).getBoundingClientRect();
      const a=bounds('.mk-columns'),b=bounds('.wf-greeting-flip');
      return Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
    });
    assert.ok(overlap<=0,'Daily brief controls overlap the customer queue');
  }
  assert.equal(await briefToggle.getAttribute('aria-label'),initial);
  // A slow frame after a physical tap temporarily suppresses decorative motion.
  // Observe recovery before exercising the normal-motion contract. Never override it.
  if(engine===chromium){
    await p.waitForFunction(()=>!document.documentElement.hasAttribute('data-wf-calm'),undefined,{timeout:3000});
  }
  const accountingRouteDuration=135;
  const routeFrames=await p.evaluate(async routeDuration=>{
    const play=Element.prototype.animate;
    const frames=[];
    Element.prototype.animate=function(props,options){
      if([95,105,120,138,160,routeDuration].includes(options?.duration))frames.push([this.id||this.className,options.duration,JSON.stringify(props),options.easing]);
      return play.call(this,props,options);
    };
    const wait=()=>new Promise(done=>setTimeout(done,240));
    try{
      document.querySelector('.mk-tabs [data-tab=factory]').click();
      await wait();
      document.querySelector('.mk-tabs [data-tab=daily]').click();
      await wait();
      showPage('companies');
      await wait();
      showPage('invoices');
      await wait();
      showPage('dashboard');
      await wait();
      return frames;
    }finally{Element.prototype.animate=play;}
  },accountingRouteDuration);
  if(engine===chromium){
    assert.ok(routeFrames.some(([id,ms,k])=>id==='invListContainer'&&ms===accountingRouteDuration&&k.includes('opacity')&&!k.includes('translate')),JSON.stringify(routeFrames));
    assert.ok(routeFrames.some(([id,ms,k])=>id.includes('mk-tools')&&ms===105&&k.includes('opacity')&&!k.includes('translate')),JSON.stringify(routeFrames));
    assert.ok(routeFrames.some(([id,ms,k])=>id.includes('mk-tools')&&ms===120&&k.includes('opacity')&&!k.includes('translate')),JSON.stringify(routeFrames));
    assert.ok(!routeFrames.some(([id,ms])=>ms===95||ms===138), 'legacy motion removed');
    const scroll=await p.evaluate(async routeDuration=>{
      showPage('invoices');
      await Promise.resolve();
      const body=document.querySelector('#invListContainer');
      const header=document.querySelector('#page-invoices .wow-desk');
      const both=[body,header].map(el=>el.getAnimations().some(a=>a.effect.getTiming().duration===routeDuration));
      const pos=body.getBoundingClientRect().x;
      window.dispatchEvent(new Event('touchmove'));
      const stable=body.getBoundingClientRect().x===pos;
      const stopped=[body,header].every(el=>el.getAnimations().every(a=>a.effect.getTiming().duration!==routeDuration));
      showPage('dashboard');
      return {both,stable,stopped};
    },accountingRouteDuration);
    // The toolbar stays still. A user scroll interrupts the list reveal.
    assert.deepEqual(scroll,{both:[true,false],stable:true,stopped:true});
  }else assert.equal(routeFrames.length,0);
  if(engine===chromium){
    // Mid-drag the drawer is visible, but inert until touchend. Keep its rows painted.
    const c=await p.context().newCDPSession(p);
    const button=await p.locator('#desktopSidebarToggle').boundingBox();
    const start=button.x+button.width/2, y=button.y+button.height/2;
    const drag=(type,dx)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:dx==null?[]:[
      {x:start+dx*(start>195?-1:1),y,id:1,radiusX:2,radiusY:2}
    ]});
    await drag('touchStart',0);
    await drag('touchMove',36);
    await drag('touchMove',180);
    await settle(p);
    const state=await p.evaluate(()=>{
      const d=document.getElementById('sidebar'),nav=document.getElementById('wf-nav-main');
      return [d.hasAttribute('data-wf-sliding'),d.inert,getComputedStyle(nav).contentVisibility!=='hidden'];
    });
    await drag('touchCancel');
    assert.deepEqual(state,[true,true,true]);
    await p.waitForFunction(()=>!document.getElementById('sidebar').hasAttribute('data-wf-sliding'));
    await c.detach();
  }

  await p.locator('#desktopSidebarToggle').tap();
  await p.locator('#sidebar.open .wf-group-toggle').first().waitFor();
  const expanded=await p.evaluate(async()=>{
    const buttons=[...document.querySelectorAll('#sidebar .wf-group-toggle')].filter(b=>b.offsetWidth);
    const [start,second,third]=buttons;
    const frame=()=>new Promise(done=>requestAnimationFrame(done));
    second.click();await frame();
    const lights=[...document.querySelectorAll('.mk-selection-light')];
    third.click();start.click();second.click();
    return {
      last:second.getAttribute('aria-expanded'),
      open:buttons.filter(b=>b.getAttribute('aria-expanded')==='true').length,
      safe:lights.every(el=>el.getAttribute('aria-hidden')==='true'&&!el.isConnected),
      count:lights.length
    };
  });
  assert.equal(expanded.last,'true');
  assert.equal(expanded.open,1);
  assert.ok(expanded.safe);
  assert.equal(expanded.count,0);
  await p.locator('#wfSidebarClose').tap();
  await p.locator('.mk-selection-light').waitFor({state:'detached'});
  await p.evaluate(()=>showPage('manufacturing'));
  const search=p.locator('#wfMfgSearch'),shortcut=p.locator('.page.active [data-wow-control="#wfMfgSearch"]');
  await p.locator('.page.active .fo-tabs button').last().tap();
  await search.waitFor();
  await shortcut.waitFor();
  await search.evaluate(el=>el.disabled=true);
  await shortcut.waitFor({state:'detached'});
  await search.evaluate(el=>el.disabled=false);
  await shortcut.tap();
  assert.ok(await search.evaluate(el=>el===document.activeElement));
  if(engine===chromium){
    // Reproduce a keyboard covering a previously visible entry without a second focus event.
    const calls=await search.evaluate(async el=>{
      const vv=window.visualViewport;
      const frame=()=>new Promise(done=>requestAnimationFrame(done));
      await frame();await frame();
      let calls=0;
      el.scrollIntoView=()=>calls++;
      const h=Math.floor(el.getBoundingClientRect().bottom-10);
      try{
        for(const height of [h,h-2,h-4]){
          Object.defineProperty(vv,'height',{value:height,configurable:true});
          vv.dispatchEvent(new Event('resize'));
        }
        await frame();await frame();
        return calls;
      }finally{delete vv.height;delete el.scrollIntoView;}
    });
    assert.equal(calls,1);
  }
  await p.setViewportSize({width:320,height:640});
  for(const id of ['companies','invoices','products','finance','reports','settings']){
    await p.evaluate(id=>showPage(id),id);
    await p.locator('#page-'+id+'.active').waitFor();
    await settle(p);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
  }
  // Legacy layout rules used to override the visibility of unavailable entries.
  const settings=p.locator('#page-settings .wf-settings-workspace > .tabs');
  assert.equal(await settings.locator('button.tab-btn[hidden]:visible').count(),0);
  assert.ok(await settings.locator('button.tab-btn:visible').count()>0);
  // Reuse is limited to the same, still-authorized, closed invoice cards.
  // Mutate records in place, as offline payments and cloud merges can do.
  const changes=await p.evaluate(()=>{
    const inv={id:'i',companyId:'c',invNo:'WA-001',currency:'USD',date:'2026-11-16',
      companyType:'external',grandTotal:750,remainingUSD:500,items:[]};
    S.companies=[{id:'c',name:'Test'}];S.invoices=[inv];
    showPage('invoices');
    const card=()=>document.querySelector('#invListContainer .inv-card');
    const first=card();renderInvList();
    const kept=!!first&&first===card();
    inv.payments=[{id:'p',invoiceId:'i',companyId:'c',amount:50,amountUSD:50,date:'2026-11-17'}];
    renderInvList();
    const paid=card(),updated=paid!==first&&paid.querySelector('.inv-card-pay-footer').textContent.includes('50.00');
    inv.status='draft';renderInvList();
    const draft=paid!==card()&&!card().querySelector('.wf-mark-invoice');
    const old=card(),access=window.WFAccountAccess;
    try{
      window.WFAccountAccess={...access,can:k=>k==='payments.view'||k==='payments.edit'?false:access.can(k)};
      renderInvList();
      return {kept,updated,draft,revoked:old!==card()&&!card().querySelector('.inv-card-pay')};
    }finally{window.WFAccountAccess=access;}
  });
  assert.deepEqual(changes,{kept:true,updated:true,draft:true,revoked:true});
  assert.deepEqual(errors,[]);
});
