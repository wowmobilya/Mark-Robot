'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const project=path.resolve(__dirname,'..');
const assets=process.env.WOW_ROUTE_ASSETS || project;

for (const engine of [chromium,webkit]) test(engine.name()+' · route cues stay bounded and leave controls still',async t=>{
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  for (const [app,width,dir,colorScheme] of [
    ['accounting',360,'rtl','dark'],['showroom',1440,'ltr','light'],
    ['management',820,'rtl','light'],['chat',390,'ltr','dark']
  ]) await t.test(app,async t=>{
    const page=await browser.newPage({viewport:{width,height:844},hasTouch:width<1000,colorScheme,reducedMotion:'no-preference'});
    t.after(()=>page.close());
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setContent(`<!doctype html><html dir="${dir}"><style>svg{height:18px;width:18px}button{padding:14px}</style>
      <main id="page-dashboard" class="page active"><h2><svg id="cue" aria-hidden="true"></svg>WOW</h2>
      <div id="mkWork"><div class="mk-tools">Shortcuts</div></div>
      <div class="wf-greeting-flip"></div><div class="stats-grid">${'<button class="stat-card">1</button>'.repeat(5)}</div>
      <div class="co-toolbar-row"><div class="co-toolbar-title">WOW</div></div></main>
      <section id="list" class="page">${'<article class="card"><span>1</span></article>'.repeat(500)}
      <h2><svg id="late" aria-hidden="true"></svg>Footer</h2></section></html>`);
    await page.evaluate(app=>{
      const data=document.documentElement.dataset;
      if (app==='management'){window.WFAndroidEdition={management:true};data.wowEdition=app;}
      else if (app==='chat'){window.WFMarkChatApp=true;data.wfChatApp='';}
      else data.markApp=window.WFBusinessApp=app;
    },app);
    await page.addStyleTag({path:path.join(assets,'ui-motion.css')});
    await page.addScriptTag({path:path.join(project,'vendor/motion-15.0.2/dom-mini.js')});
    await page.addScriptTag({path:path.join(assets,'ui-navigation-motion.js')});
    const state=await page.evaluate(async()=>{
      const first=document.querySelector('.stat-card');
      const home=document.querySelector('main'),list=document.querySelector('#list');
      first.focus();
      window.commands=0;
      first.addEventListener('click',()=>window.commands++);
      let now=200;
      Object.defineProperty(performance,'now',{value:()=>now,configurable:true});
      const enter=WFNavigationMotion.enterPage;
      const cue=document.querySelector('#cue'),late=document.querySelector('#late');
      const extras=()=>[...home.querySelectorAll('.stat-card,.co-toolbar-title,.wf-greeting-flip')].filter(n=>getComputedStyle(n).animationName==='wf-content-appear').length;
      const fallback=extras();
      const tools=home.querySelector('.mk-tools');
      // Accounting settles in place without translating any hit areas.
      // The other editions still use the heading cue and the page fade.
      if(window.WFBusinessApp==='accounting'){
        const previous=document.createElement('section');
        previous.id='page-invoices';
        enter(previous);
        now+=300;
      }
      enter(home);
      // Sample the entry microtask before yielding a full frame. Chromium can
      // finish a 105 ms animation before the next frame on a busy test host.
      if(window.WFBusinessApp==='accounting')await Promise.resolve();
      const active=[extras(),home.getAnimations().length,cue.getAnimations().length];
      const glides=tools.getAnimations().map(a=>a.effect.getTiming().duration);
      let visits=0;
      const next=TreeWalker.prototype.nextNode;
      TreeWalker.prototype.nextNode=function(){visits++;return next.call(this)};
      now+=300;
      enter(list);
      const scrolled=[cue.getAnimations().length,late.getAnimations().length,list.getAnimations().length,tools.getAnimations().length];
      enter(home);
      const interrupted=[extras(),home.getAnimations().length,cue.getAnimations().length,list.getAnimations().length];
      const focused=first===document.activeElement;
      document.documentElement.dataset.wfMotion='reduced';
      now+=300;
      enter(home);
      const reduced=[extras(),home.getAnimations().length,cue.getAnimations().length,tools.getAnimations().length];
      TreeWalker.prototype.nextNode=next;
      delete performance.now;
      return {fallback,active,glides,visits,scrolled,interrupted,focused,reduced};
    });
    assert.equal(state.fallback,6);
    assert.deepEqual(state.active,app==='accounting'?[0,0,0]:[0,1,2]);
    assert.deepEqual(state.glides,app==='accounting'?[105]:[]);
    assert.ok(state.visits<=32,'decorative scan bounded even with a footer icon');
    assert.deepEqual(state.scrolled,[0,0,1,0]);
    assert.deepEqual(state.interrupted,[0,0,0,0]);
    assert.equal(state.focused,true);
    assert.deepEqual(state.reduced,[0,0,0,0]);
    await page.keyboard.press('Enter');
    const button=page.locator('.stat-card').first();
    if(width<1000)await button.tap();else await button.click();
    assert.equal(await page.evaluate(()=>window.commands),2);
    assert.deepEqual(errors,[]);
  });
});
