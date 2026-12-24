'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
const origin='https://workspace.test';

test('drawer scroll helper is licensed, pinned, local and present before navigation',()=>{
  const name='vendor/compute-scroll-into-view-4.0.0/compute.js';
  const script=fs.readFileSync(path.join(root,name),'utf8');
  const notice=fs.readFileSync(path.join(root,path.dirname(name),'LICENSE.txt'),'utf8').trim();
  const shell=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const worker=fs.readFileSync(path.join(root,'sw.js'),'utf8');
  const lock=require('../package-lock.json');
  assert.equal(lock.packages['node_modules/compute-scroll-into-view'].version,'4.0.0');
  assert.ok(script.includes(notice)&&notice.includes('Cody Olsen'));
  const url=shell.match(/src="(vendor\/compute-scroll-into-view-4\.0\.0\/compute\.js\?v=\d+)" defer/)?.[1];
  assert.ok(url&&shell.indexOf(url)<shell.indexOf('src="ui-navigation.js?'));
  assert.ok(worker.includes("'./"+url+"'"));
});

for(const engine of [chromium,webkit])test(engine.name()+' offline drawer reveals scaled groups and child commands without moving the workspace',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:690},hasTouch:true,isMobile:true,locale:'ar',
    serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(9000);
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file})}catch{await route.fulfill({status:404,body:''})}
  });
  await seen(page);
  await page.goto(origin+'/accounting/');
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.locator('#mkWork .mk-banner').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.context().setOffline(true);
  await page.evaluate(()=>{
    const compute=window.WFComputeScrollIntoView;
    if(!compute)throw Error('No bundled scroll helper');
    window.testTargets=[];
    window.WFComputeScrollIntoView=(element,options)=>{
      testTargets.push(element.id||element.dataset.wfSection);
      return compute(element,options);
    };
  });
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  // The mast leaves the brief as soon as any content passes beneath it.
  await page.locator('html[data-wf-account-state=ready] #mkBriefCard:not([inert])').waitFor();
  await page.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('nav.navbar'),'::before').borderBottomLeftRadius)===0);
  const mast=page.locator('nav.navbar'),heightAtTop=(await mast.boundingBox()).height;
  for(const y of [1,0]){
    await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),y);
    await page.waitForFunction(y=>scrollY===y&&document.documentElement.classList.contains('wf-dashboard-scrolled')===(y>0),y);
    assert.equal((await mast.boundingBox()).height,heightAtTop);
    // The scroll state updates immediately; the corner itself transitions.
    await page.waitForFunction(radius=>parseFloat(getComputedStyle(document.querySelector('nav.navbar'),'::before').borderBottomLeftRadius)===radius,y?17:0);
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('#desktopSidebarToggle').tap();
  await page.locator('#sidebar.open #wfSidebarClose').waitFor();
  await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-wf-calm'));
  const dailyHead=page.locator('#wf-nav-main [data-wf-section=home]>.wf-group-toggle');
  const financeHead=page.locator('#wf-nav-main [data-wf-section=finance]>.wf-group-toggle');
  await page.waitForFunction(()=>{
    const drawer=document.getElementById('sidebar');
    const transform=getComputedStyle(drawer).transform;
    return transform==='none'||Math.abs(new DOMMatrixReadOnly(transform).m41)<.5;
  });
  const initial=await dailyHead.boundingBox();
  const initialY=initial.y;
  const point={x:initial.x+initial.width/2,y:initial.y+initial.height/2};
  // Locator.tap can scroll a partially clipped element before the click.
  // An actual finger touches the visible heading without that auto-scroll.
  await dailyHead.evaluate((el,point)=>{
    if(!el.contains(document.elementFromPoint(point.x,point.y)))throw Error('The visible group heading is not hittable');
  },point);
  await page.touchscreen.tap(point.x,point.y);await settle();
  await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-wf-calm'));
  assert.ok(Math.abs((await dailyHead.boundingBox()).y-initialY)<=1);
  const focus=()=>page.evaluate(()=>{
    const list=document.querySelector('#wf-nav-main');
    const groups=[...list.querySelectorAll('.wf-nav-group:not([hidden])')];
    return {open:list.querySelector('[data-wf-group-open]')?.dataset.wfSection,
      blur:groups.filter(g=>getComputedStyle(g.querySelector('.wf-group-toggle')).filter!=='none').map(g=>g.dataset.wfSection),
      groupBlur:groups.filter(g=>getComputedStyle(g).filter!=='none').map(g=>g.dataset.wfSection),
      soft:list.hasAttribute('data-wf-soft-focus')&&document.documentElement.dataset.wfMotion!=='reduced'};
  });
  const state=await focus();
  assert.equal(state.open,'home');
  assert.ok(!state.blur.includes('home'));
  assert.deepEqual(state.groupBlur,[]);
  if(state.soft){
    assert.ok(state.blur.includes('finance'));
    await financeHead.evaluate(el=>el.focus({preventScroll:true}));
    assert.ok(!(await focus()).blur.includes('finance'));
    await dailyHead.evaluate(el=>el.focus({preventScroll:true}));
  }
  // Start recording before the click handler and follow the moving heading until it settles.
  await financeHead.evaluate(el=>el.addEventListener('click',()=>{
    window.headerTrace=[el.getBoundingClientRect().top];
    const sample=()=>{headerTrace.push(el.getBoundingClientRect().top);if(headerTrace.length<18)requestAnimationFrame(sample);};
    requestAnimationFrame(sample);
  },{capture:true,once:true}));
  await financeHead.tap();
  await page.waitForFunction(()=>window.headerTrace?.length===18);
  const trace=await page.evaluate(()=>headerTrace);
  assert.ok(trace.every((y,i)=>!i||y<=trace[i-1]+1),JSON.stringify(trace));
  await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-wf-calm'));
  const changed=await focus();
  assert.equal(changed.open,'finance');
  assert.ok(!changed.blur.includes('finance'));
  if(changed.soft)assert.ok(changed.blur.includes('home'));
  await page.evaluate(()=>{
    const click=id=>document.querySelector('[data-wf-section='+id+']>.wf-group-toggle').click();
    for(const id of ['home','sales','finance','home','home'])click(id);
  });
  await settle();
  assert.deepEqual((await focus()).blur,[]);
  assert.equal((await focus()).open,undefined);
  await page.locator('#wfSidebarClose').tap();
  await page.locator('#sidebar.open').waitFor({state:'hidden'});
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const [width,height,lang] of [[390,690,'ar'],[740,320,'en']]){
    await page.setViewportSize({width,height});
    await page.evaluate(lang=>setLang(lang),lang);
    await page.locator('#desktopSidebarToggle').tap();
    const close=page.locator('#sidebar.open #wfSidebarClose');
    await close.waitFor();
    await settle();
    const opened=page.locator('#wf-nav-main .wf-group-toggle[aria-expanded=true]');
    const daily=page.locator('#wf-nav-main .wf-nav-group[data-wf-section=home]>.wf-group-toggle');
    const company=page.locator('#wfSidebarBrand>#wfAccountContext');
    assert.equal(await opened.count(),0);
    assert.ok(await company.evaluate(button=>{
      const a=button.getBoundingClientRect(),b=button.parentElement.getBoundingClientRect();
      const close=document.getElementById('wfSidebarClose').getBoundingClientRect();
      return a.width>=44&&a.height>=44&&Math.abs((a.left+a.right)-(b.left+b.right))<=2&&
        (a.right<=close.left||a.left>=close.right);
    }));
    await daily.tap();
    await settle();
    assert.deepEqual((await focus()).blur,[]);
    const current=page.locator('#wf-nav-main .nav-item[data-page=dashboard]');
    assert.equal(await current.getAttribute('aria-current'),'page');
    assert.ok(await current.evaluate(el=>{
      const css=getComputedStyle(el);
      return css.boxShadow==='none'&&css.backgroundColor==='rgba(0, 0, 0, 0)';
    }));
    await page.keyboard.press('Escape');
    await page.locator('#sidebar.open').waitFor({state:'hidden'});
    await page.locator('#desktopSidebarToggle').tap();
    await close.waitFor();await settle();
    assert.equal(await opened.count(),0);
    assert.equal(await page.evaluate(()=>getCurrentPage()),'dashboard');
    await page.locator('#wfSidebarSearchToggle').tap();
    await page.locator('#wfSidebarSearch').fill(lang==='ar'?'الفواتير':'invoices');
    await page.locator('#wfSearchResults button').first().waitFor();
    await page.keyboard.press('Escape');await settle();
    assert.equal(await opened.count(),0);
    const y=await page.evaluate(()=>{
      const nav=document.getElementById('wf-nav-main');
      nav.style.setProperty('transform-origin','top center','important');
      nav.style.setProperty('transform','scale(.85)','important');
      return scrollY;
    });
    const last=page.locator('#sidebar .wf-group-toggle:visible').last();
    if(await last.getAttribute('aria-expanded')!=='true'){
      await last.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
      await settle();
      const target=await last.boundingBox();
      const point={x:target.x+target.width/2,y:target.y+target.height/2};
      assert.ok(await last.evaluate((el,point)=>el.contains(document.elementFromPoint(point.x,point.y)),point));
      await page.touchscreen.tap(point.x,point.y);
    }
    // Check past the scroll event and animation frames in short WebKit viewports.
    await page.evaluate(()=>new Promise(resolve=>{
      let count=0;
      const frame=()=>++count<10?requestAnimationFrame(frame):resolve();
      requestAnimationFrame(frame);
    }));
    const location=await last.evaluate(el=>{
      const nav=document.getElementById('wf-nav-main'),drawer=document.getElementById('sidebar');
      const box=el.parentElement.getBoundingClientRect(),rect=el.getBoundingClientRect();
      const frame=(nav.scrollHeight>nav.clientHeight?nav:drawer).getBoundingClientRect();
      return {box:box.toJSON(),rect:rect.toJSON(),frame:frame.toJSON(),position:nav.scrollTop,total:nav.scrollHeight,client:nav.clientHeight};
    });
    const {box,rect,frame}=location;
    assert.ok(rect.top>=frame.top-1&&rect.bottom<=frame.bottom+1&&
      (box.height>frame.height-20||box.bottom<=frame.bottom+2),lang+' expanded group is reachable '+JSON.stringify(location));
    const action=page.locator('#actions-nav_invoices');
    const group=action.locator('xpath=..').locator(':scope > .wf-group-toggle');
    if(await group.getAttribute('aria-expanded')!=='true')await group.tap();
    await settle();
    const expander=page.locator('.wf-destination-toggle[aria-controls="actions-nav_invoices"]');
    await expander.tap();
    await action.waitFor();
    await settle();
    assert.ok(await page.evaluate(()=>testTargets.includes('actions-nav_invoices')));
    assert.ok(await action.evaluate(el=>{
      const buttons=[...el.querySelectorAll('button:not([hidden])')];
      return buttons.length&&buttons.every(button=>{
        const r=button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      });
    }),lang+' expanded commands pass hit-testing');
    assert.equal(await page.evaluate(()=>scrollY),y);
    await close.tap();
    await page.locator('#sidebar.open').waitFor({state:'hidden'});
  }
  assert.deepEqual(errors,[]);
});
