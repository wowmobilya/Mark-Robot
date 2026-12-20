'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const {svg}=require('../mark-section-icons.js');
const file=name=>path.resolve(__dirname,'..',name);
const apps=['accounting','showroom','chat','management'];

async function fixture(page,app){
  await page.route('**/*',route=>route.abort());
  const glyph=svg('companies');
  assert.ok(glyph);
  await page.setContent(`<!doctype html><html lang="ar" dir="rtl"><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>button{width:124px;min-height:52px}svg{width:24px;height:24px}</style>
    <main class="page active" id="page-${app}">
      <button id="choice" aria-pressed="false">${glyph}تحديد</button>
      <button id="other" aria-pressed="false">${glyph}الكل</button>
      <button id="voice" aria-pressed="false" data-action="voice">${glyph}تسجيل</button>
      <button id="answer" aria-pressed="false" class="wf-calling-accept">${glyph}قبول</button>
      <button id="drag" aria-pressed="false" draggable="true">${glyph}نقل</button>
      <button id="custom" aria-pressed="false" data-wf-own-press>${glyph}فتح</button>
    </main></html>`);
  // Match the early edition flags in index.html, before navigation loads.
  await page.evaluate(app=>{
    const data=document.documentElement.dataset;
    if(app==='chat'){window.WFMarkChatApp=true;data.wfChatApp='';}
    else if(app==='management'){
      data.markApp='mark';data.wowEdition=app;window.WFAndroidEdition={management:true};
    }else data.markApp=window.WFBusinessApp=app;
    window.WFWorkspaceUI=data.markApp;
  },app);
  await page.addStyleTag({path:file('ui-motion.css')});
  for(const name of ['vendor/motion-15.0.2/dom-mini.js','ui-navigation-motion.js'])
    await page.addScriptTag({path:file(name)});
  await page.evaluate(()=>{
    window.events=[];
    window.bounds=button=>{
      const {x,y,width,height}=button.getBoundingClientRect();
      return [x,y,width,height];
    };
    for(const button of document.querySelectorAll('button')){
      const icon=button.querySelector('svg');
      function record(event){
        events.push({type:event.type,id:button.id,pressed:button.hasAttribute('data-wf-pressed'),
          feedback:icon.hasAttribute('data-wf-choice-feedback'),animation:getComputedStyle(icon).animationName,
          canceled:event.defaultPrevented,rect:bounds(button),detail:event.detail});
      }
      button.addEventListener('pointerdown',record);
      button.addEventListener('click',event=>{
        button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed')!=='true'));
        record(event);
      });
    }
  });
}

for(const engine of [chromium,webkit])test('adaptive business motion · '+engine.name(),async t=>{
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  for(const app of apps)await t.test(app,async t=>{
    const page=await browser.newPage({viewport:{width:app==='management'?820:360,height:780},
      isMobile:true,hasTouch:true,locale:'ar',reducedMotion:'no-preference',serviceWorkers:'block'});
    t.after(()=>page.close());
    page.setDefaultTimeout(7000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await fixture(page,app);
    const choice=page.locator('#choice');
    const rest=()=>page.waitForFunction(()=>!document.querySelector('[data-wf-choice-feedback],[data-wf-pressed],[data-wf-calm]'));
    const take=()=>page.evaluate(()=>events.splice(0));
    const initial=await choice.evaluate(b=>bounds(b));
    await choice.tap();
    const touch=await take();
    assert.deepEqual(touch.map(e=>[e.type,e.pressed,e.feedback,e.canceled]),[
      ['pointerdown',true,false,false],['click',false,true,false]]);
    assert.equal(touch[1].animation,'wf-choice-confirm');
    for(const e of touch)assert.deepEqual(e.rect,initial);
    assert.equal(await choice.getAttribute('aria-pressed'),'true');
    await rest();
    await choice.press('Enter');
    const [key]=await take();
    assert.equal(key.detail,0);
    assert.equal(key.animation,'wf-choice-confirm');
    assert.equal(await choice.getAttribute('aria-pressed'),'false');
    assert.equal(await choice.evaluate(b=>document.activeElement===b),true);
    await rest();

    // A new press interrupts feedback before lifting, without changing layout.
    await page.evaluate(()=>{
      const b=document.querySelector('#other');
      b.removeAttribute('aria-pressed');b.setAttribute('aria-current','page');
    });
    await page.locator('#other').tap();
    assert.equal((await take()).at(-1).feedback,true);
    await page.evaluate(()=>{
      const b=document.querySelector('#other');
      b.removeAttribute('aria-current');b.setAttribute('aria-pressed','false');
      document.querySelector('#choice').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',pointerId:17,isPrimary:true}));
    });
    assert.equal(await page.locator('[data-wf-choice-feedback]').count(),0);
    await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointercancel',{pointerId:17})));
    await take();await rest();await page.waitForTimeout(185);

    // A second finger must not release an ongoing primary press.
    const held=await choice.evaluate(b=>{
      const send=(type,id)=>b.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id,isPrimary:id===31}));
      send('pointerdown',31);send('pointerdown',32);send('pointerup',32);
      const first=b.hasAttribute('data-wf-pressed');send('pointercancel',31);
      return [first,b.hasAttribute('data-wf-pressed')];
    });
    assert.deepEqual(held,[true,false]);
    // An internal activation still executes but cannot replay the touch cue.
    await take();
    await page.evaluate(()=>document.getElementById('choice').addEventListener('click',()=>document.getElementById('other').click(),{once:true}));
    await choice.tap();
    const routed=await take();
    assert.equal(routed.filter(e=>e.type==='click').length,2);
    assert.equal(routed.find(e=>e.id==='other').feedback,false);
    await page.evaluate(()=>{for(const id of ['choice','other'])document.getElementById(id).setAttribute('aria-pressed','false');});
    await rest();await page.waitForTimeout(185);
    // A burst settles the previous glyph without losing any commands.
    const burst=await page.evaluate(()=>{
      const a=document.querySelector('#choice'),b=document.querySelector('#other');
      for(const el of [a,b,a,b])el.click();
      return [a,b].map(el=>el.getAttribute('aria-pressed'));
    });
    assert.deepEqual(burst,['false','false']);
    const clicks=await take();
    assert.deepEqual(clicks.map(e=>[e.id,e.feedback]),[
      ['choice',true],['other',false],['choice',false],['other',false]]);
    assert.equal(await page.locator('[data-wf-choice-feedback]').count(),0);
    await rest();
    for(const id of ['voice','answer','drag','custom']){
      await page.locator('#'+id).tap();
      const gesture=await take();
      assert.deepEqual(gesture.map(e=>[e.type,e.pressed,e.feedback,e.canceled]),[
        ['pointerdown',false,false,false],['click',false,false,false]],id);
    }

    // Internal routing via .click() must not measure the time to render
    // a whole route as touch latency or mute the next real input.
    assert.equal(await page.evaluate(()=>{
      const raf=window.requestAnimationFrame;
      let samples=0;
      window.requestAnimationFrame=cb=>{samples++;return raf.call(window,cb);};
      try {document.getElementById('choice').click();}finally{window.requestAnimationFrame=raf;}
      return samples;
    }),0);
    await take();
    await rest();
    // Simulate one late frame, using a real keyboard command through the
    // browser. Keep the actual keydown, button click and document listeners.
    await choice.focus();
    await page.evaluate(()=>{
      window.addEventListener('click',()=>{
        const raf=window.requestAnimationFrame;
        window.requestAnimationFrame=cb=>{
          window.requestAnimationFrame=raf;
          return raf.call(window,()=>setTimeout(()=>cb(performance.now()),110));
        };
      },{capture:true,once:true});
    });
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.documentElement.hasAttribute('data-wf-calm'));
    const quiet=await page.evaluate(()=>{
      const root=document.documentElement,a=document.querySelector('#choice');
      a.click();
      WFNavigationMotion.reveal(a);
      return [root.hasAttribute('data-wf-calm'),getComputedStyle(root).getPropertyValue('--wf-turn-time').trim(),
        document.querySelectorAll('[data-wf-choice-feedback]').length,a.getAnimations().length,bounds(a)];
    });
    assert.deepEqual(quiet,[true,'0ms',0,0,initial]);
    assert.equal((await take()).length,2);
    await rest();
    await choice.press('Space');
    assert.equal((await take())[0].animation,'wf-choice-confirm');
    await rest();

    // Lifecycle cleanup is synchronous, including in-flight page fades.
    const cleanup=await page.evaluate(async()=>{
      const a=document.querySelector('#choice');
      a.click();
      const running=WFNavigationMotion.play(a,{opacity:[.9,1]},500,'ease-out');
      const feedback=!!document.querySelector('[data-wf-choice-feedback]');
      window.dispatchEvent(new Event('pagehide'));
      await running.finished;
      return [feedback,!!document.querySelector('[data-wf-choice-feedback],[data-wf-calm]'),
        a.style.opacity,bounds(a)];
    });
    assert.deepEqual(cleanup,[true,false,'',initial]);
    await take();
    // A quick change to the in-app preference must not replay the last
    // click's artwork if motion is switched back on before its timer expires.
    const preference=await page.evaluate(async()=>{
      const data=document.documentElement.dataset;
      const button=document.querySelector('#choice'),icon=button.querySelector('svg');
      const state=()=>[icon.hasAttribute('data-wf-choice-feedback'),getComputedStyle(icon).animationName];
      button.click();
      const before=state();
      data.wfMotion='reduced';
      await Promise.resolve();
      const during=state();
      delete data.wfMotion;
      await Promise.resolve();
      return [before,during,state()];
    });
    assert.deepEqual(preference,[[true,'wf-choice-confirm'],[false,'none'],[false,'none']]);
    await take();
    for(const reduced of ['app','system']){
      await page.evaluate(appSetting=>{
        if(appSetting)document.documentElement.dataset.wfMotion='reduced';
        else delete document.documentElement.dataset.wfMotion;
      },reduced==='app');
      if(reduced==='system'){
        // WebKit applies CSS before notifying existing MediaQueryLists.
        await page.evaluate(()=>{
          window.reducedApplied=false;
          window.preferenceQuery=matchMedia('(prefers-reduced-motion: reduce)');
          preferenceQuery.addEventListener('change',e=>{window.reducedApplied=e.matches;},{once:true});
        });
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.waitForFunction(()=>window.reducedApplied);
      }
      await choice.press('Enter');
      const actions=await take();
      assert.deepEqual(actions.map(e=>[e.id,e.feedback,e.animation,e.rect]),[['choice',false,'none',initial]],reduced);
      assert.equal(await choice.evaluate(b=>{WFNavigationMotion.reveal(b);return b.getAnimations().length;}),0);
    }
    assert.deepEqual(errors,[]);
  });
});
