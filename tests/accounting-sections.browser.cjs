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
  const routeFrames=await p.evaluate(async()=>{
    const play=Element.prototype.animate;
    const frames=[];
    Element.prototype.animate=function(props,options){
      if([95,138].includes(options?.duration))frames.push([this.id||this.className,options.duration,JSON.stringify(props),options.easing]);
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
  });
  if(engine===chromium){
    assert.ok(routeFrames.some(([id,ms,k])=>id==='invListContainer'&&ms===138&&k.includes('-24px')),JSON.stringify(routeFrames));
    assert.ok(routeFrames.some(([id,ms,k])=>id.includes('mk-tools')&&ms===138&&k.includes('16px')),JSON.stringify(routeFrames));
    assert.ok(routeFrames.some(([id,ms,k])=>id.includes('mk-tools')&&ms===95&&k.includes('-14px')),JSON.stringify(routeFrames));
  }else assert.equal(routeFrames.length,0);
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
  if(engine===webkit)assert.equal(expanded.count,0);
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
  assert.deepEqual(errors,[]);
});
