'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,controls}=require('./fixtures/admin-smart.cjs');
for(const [engine,width,lang,theme] of [[chromium,320,'ar','dark'],[webkit,390,'ar','light'],[chromium,350,'ru','dark'],[chromium,820,'tr','light'],[chromium,1440,'fr','dark']]){
  test('Admin touch controls, actual flags and independent refresh '+engine.name()+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const p=await browser.newPage({viewport:{width,height:800},isMobile:width<550,hasTouch:true,serviceWorkers:'block',colorScheme:theme,reducedMotion:width===390?'reduce':'no-preference'});
    await p.addInitScript(v=>localStorage.setItem('wow.platform.theme',v),theme);
    p.setDefaultTimeout(5400);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await start(p,lang,controls().route);
    await p.locator('.mc-service-actions').waitFor();
    await p.evaluate(()=>document.fonts.ready);
    const inspect=async()=>p.evaluate(()=>{
      const rect=e=>e.getBoundingClientRect();
      const dock=document.querySelector('.platform-section-menu');
      const visible=[...dock.querySelectorAll('a')].filter(a=>a.offsetWidth);
      return {w:document.documentElement.scrollWidth-innerWidth,count:visible.length,items:visible.map(a=>{
        const target=rect(a),icon=rect(a.querySelector('.platform-nav-icon')),label=rect(a.querySelector('.platform-nav-label'));
        return {name:a.textContent,ok:target.height>=44&&target.width>=44&&label.left>=target.left-1&&label.right<=target.right+1&&label.bottom<=target.bottom+1&&icon.top>=target.top-1&&icon.bottom<=label.top+1&&label.height>0&&icon.width>0};
      })};
    });
    if(width<=1024){
      for(const hash of ['#companies','#plans','#home','#support','#calls','#home']){
        await p.locator('.platform-section-menu a[href="'+hash+'"]').tap();
        await p.locator('.platform-section-menu a[href="'+hash+'"][aria-current=page]').waitFor();
        const v=await inspect();
        assert.equal(v.w,0,hash);assert.equal(v.count,5);assert(v.items.every(i=>i.ok),JSON.stringify(v));
      }
    }
    const tap=async selector=>p.locator(selector).tap();
    const services=p.locator('.mc-services .platform-home-services');
    const sizes=await services.locator('button:visible,a:visible').evaluateAll(items=>items.map(i=>[i.offsetWidth,i.offsetHeight]));
    assert.equal(sizes.length,3);assert(sizes.every(([w,h])=>w>=(width===1440?220:82)&&h>=44),JSON.stringify(sizes));
    await services.locator('button').first().tap();
    await p.locator('.platform-server-readings[open] .platform-project-resources h5').waitFor();
    await tap('#platformMenuButton');
    await tap('.platform-drawer-language');const dialog=p.locator('.platform-language-dialog[open]');
    assert.equal(await dialog.locator('.wf-flag').count(),5);
    assert.equal(await dialog.locator('[aria-pressed=true]').getAttribute('data-lang-choice'),lang);
    assert.equal(await dialog.locator('[data-lang-choice=ar] svg').getAttribute('viewBox'),'0 0 32 22');
    await p.keyboard.press('Escape');
    await p.locator('#platformMenuButton:focus').waitFor();
    await p.evaluate(()=>location.hash='settings');
    await p.locator('#platform-page-settings .mc-check').waitFor();
    await p.route('**/platform/index.html',r=>r.fulfill({contentType:'text/html',body:'<script data-surface="admin" data-release="99999"></script>'}));
    await tap('.mc-check');
    const update=p.locator('.mc-web-update');await update.waitFor();assert.match(await update.textContent(),/99999/);
    p.once('dialog',d=>d.dismiss());await update.tap();assert.equal(new URL(p.url()).hash,'#settings');
    await tap('#platform-page-settings [data-admin-language-trigger]');
    await dialog.locator('[data-lang-choice='+(lang==='ar'?'en':'ar')+']').tap();
    await p.waitForFunction(dir=>document.documentElement.dir===dir,lang==='ar'?'ltr':'rtl');
    assert.equal((await inspect()).w,0);
    assert.deepEqual(errors,[]);
  });
}
