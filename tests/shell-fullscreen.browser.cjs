'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const base=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(base,'index.html'),'utf8');
const menu=source.match(/<div class="wf-nav-group wf-nav-settings"[\s\S]*?<\/div>\s*<\/nav>/)[0].split('</nav>')[0];
test('company shell fullscreen keeps navigation and restores the active page and draft',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  for(const native of [true,false]){
    const page=await browser.newPage({viewport:{width:native?1280:390,height:820},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('https://shell.test/**',r=>r.fulfill({contentType:'text/html',body:
      '<!doctype html><html dir="rtl" lang="ar"><meta name=viewport content="width=device-width"><style>#mainContent{padding:24px}</style>'+
      '<button id="desktopSidebarToggle">Menu</button><aside id="sidebar"><nav>'+menu+'</nav></aside><main id="mainContent">'+
      '<section id="dashboard" class="page active"><input value="draft"></section><section id="cad" class="page"><button class="wf-section-menu">Menu</button></section></main></html>'}));
    await page.goto('https://shell.test/');
    if(!native)await page.evaluate(()=>{
      Object.defineProperty(document,'fullscreenEnabled',{value:false,configurable:true});
      Object.defineProperty(document,'webkitFullscreenEnabled',{value:false,configurable:true});
    });
    await page.addStyleTag({path:path.join(base,'shell-fullscreen.css')});
    await page.addScriptTag({path:path.join(base,'shell-fullscreen.js')});
    await page.addScriptTag({path:path.join(base,'shell-fullscreen.js')});
    const toggle=page.locator('#wfShellFullscreen');
    assert.equal(await toggle.count(),1);
    await toggle.focus();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('#wfShellFullscreen').getAttribute('aria-pressed')==='true');
    const isNative=await page.evaluate(()=>document.fullscreenElement===document.documentElement||document.webkitFullscreenElement===document.documentElement);
    if(native&&engine===chromium)assert.equal(isNative,true);
    if(!isNative){
      assert.equal(await page.locator('html').getAttribute('data-wf-shell-expanded'),'');
      assert.equal(await page.locator('#mainContent').evaluate(el=>getComputedStyle(el).paddingInlineStart),'3px');
    }
    await page.evaluate(()=>{
      document.documentElement.lang='en';
      document.getElementById('dashboard').classList.remove('active');document.getElementById('cad').classList.add('active');
    });
    await page.getByRole('button',{name:isNative?'Exit full screen':'Restore page width'}).waitFor();
    assert.ok(await page.getByRole('button',{name:'Menu'}).last().isVisible());
    if(isNative)await toggle.click();else await page.keyboard.press('Escape');
    await page.waitForFunction(()=>document.querySelector('#wfShellFullscreen').getAttribute('aria-pressed')==='false');
    assert.equal(await page.locator('#dashboard input').inputValue(),'draft');
    assert.equal(await page.locator('.page.active').getAttribute('id'),'cad');
    assert.equal(await page.locator('#mainContent').evaluate(el=>getComputedStyle(el).paddingInlineStart),'24px');
    assert.deepEqual(errors,[]);await page.close();
  }
});
