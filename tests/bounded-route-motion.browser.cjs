'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const file=name=>path.resolve(__dirname,'..',name);
const cases=[
  ['accounting','rtl',360,'dark'],['showroom','ltr',1440,'light'],
  ['management','rtl',820,'light'],['chat','rtl',390,'dark']
];
for(const engine of [chromium,webkit])test(engine.name()+' · bounded route and panel motion',async t=>{
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  for(const [app,dir,width,colorScheme] of cases)await t.test(app,async t=>{
    const page=await browser.newPage({viewport:{width,height:820},hasTouch:width<1000,colorScheme,
      serviceWorkers:'block',reducedMotion:'no-preference'});
    t.after(()=>page.close());
    page.setDefaultTimeout(5000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.setContent(`<!doctype html><html dir="${dir}"><meta name="viewport" content="width=device-width, initial-scale=1">
      <style>html{color-scheme:light dark}.btn{height:50px;width:144px}svg{width:20px;height:20px}</style>
      <section id="list" class="page"><h2><svg aria-hidden="true"></svg>WOW</h2>
        <button class="btn"><svg aria-hidden="true"></svg><span>فتح</span></button>
        ${'<div class="card">123</div>'.repeat(240)}
      </section>
      <section id="page-dashboard" class="page"><div class="stats-grid">
        ${'<button class="stat-card">123</button>'.repeat(40)}
      </div></section>
      <dialog><button>OK</button></dialog></html>`);
    await page.evaluate(app=>{
      const data=document.documentElement.dataset;
      if(app==='chat'){window.WFMarkChatApp=true;data.wfChatApp='';}
      else if(app==='management'){window.WFAndroidEdition={management:true};data.wowEdition=app;}
      else data.markApp=window.WFBusinessApp=app;
    },app);
    for(const name of ['vendor/animista/slide-bottom.css','ui-motion.css'])await page.addStyleTag({path:file(name)});
    for(const name of ['vendor/motion-15.0.2/dom-mini.js','ui-navigation-motion.js'])await page.addScriptTag({path:file(name)});
    const counts=await page.evaluate(()=>{
      const list=document.querySelector('#list'),dash=document.querySelector('#page-dashboard');
      const count=selector=>Array.from(document.querySelectorAll(selector)).filter(node=>
        getComputedStyle(node).animationName==='wf-content-appear').length;
      list.classList.add('active');dash.classList.add('active');
      const fallback=count('.card'),tiles=count('.stat-card');
      WFNavigationMotion.enterPage(list);
      const managed=count('.card');
      WFNavigationMotion.enterPage(dash);
      const rapid=count('.stat-card');
      const dialog=document.querySelector('dialog');
      dialog.showModal();
      WFNavigationMotion.reveal(dialog);
      const openings=dialog.getAnimations().map(a=>a.animationName||a.transitionProperty).sort();
      dialog.close();dialog.remove();
      return {fallback,tiles,managed,rapid,openings};
    });
    assert.equal(counts.fallback,1);
    assert.equal(counts.tiles,4);
    assert.equal(counts.managed,0);
    assert.equal(counts.rapid,0);
    assert.deepEqual(counts.openings,counts.openings.length===1?['wf-slide-in-bottom']:['opacity','translate']);
    const button=page.locator('.btn'),initial=await button.boundingBox();
    await page.mouse.move(initial.x+40,initial.y+20);
    await page.mouse.down();
    await button.evaluate(async b=>{for(const a of b.getAnimations())await a.finished;});
    assert.deepEqual(await button.boundingBox(),initial);
    await page.mouse.up();
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-wf-calm'));
    await button.focus();
    // The real keyboard command starts a panel glide. Delay only the response
    // sample to reproduce a late first paint, without blocking the renderer.
    await page.evaluate(()=>{
      window.addEventListener('click',()=>{
        const raf=window.requestAnimationFrame;
        window.requestAnimationFrame=cb=>{
          window.requestAnimationFrame=raf;
          return raf.call(window,()=>setTimeout(()=>cb(performance.now()),100));
        };
      },{capture:true,once:true});
      const b=document.querySelector('.btn'),pane=document.querySelector('.stats-grid');
      b.addEventListener('click',()=>{
        pane.style.translate='2px';
        const effect=WFNavigationMotion.play(pane,{translate:['16px 0','0px 0']},30000,[.22,1,.36,1]);
        effect.finished.then(()=>window.settled=true);
      },{once:true});
    });
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.documentElement.hasAttribute('data-wf-calm')&&window.settled);
    assert.deepEqual(await page.locator('.stats-grid').evaluate(el=>[el.getAnimations().length,el.style.translate]),[0,'2px']);
    assert.equal(await button.evaluate(b=>document.activeElement===b),true);
    if(app==='chat'){
      const result=await page.evaluate(async()=>{
        const el=document.querySelector('.stats-grid');
        const glide=()=>WFNavigationMotion.play(el,{translate:['80px 0','0px 0']},500,[.2,.74,.26,1],true);
        const active=glide();
        const moving=el.getAnimations().length;
        document.documentElement.dataset.wfMotion='reduced';
        await active.finished;
        await glide().finished;
        return [moving,el.getAnimations().length,el.style.translate];
      });
      assert.deepEqual(result,[1,0,'2px']);
    }
    assert.deepEqual(errors,[]);
  });
});
