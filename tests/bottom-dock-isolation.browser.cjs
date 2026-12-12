const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const markShellPromptsSeen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');

async function openApp(t,options={}) {
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block',...options});
  await markShellPromptsSeen(page);
  await page.route('**/*',async route=>{
    const address=new URL(route.request().url());
    if(address.origin!=='https://dock-isolation.test')return route.abort();
    const file=path.resolve(root,'.'+(address.pathname==='/'?'/index.html':address.pathname));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{return await route.fulfill({path:file});}
    catch{return route.fulfill({status:404,body:''});}
  });
  await page.goto('https://dock-isolation.test/');
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  return page;
}

test('the original mobile dock isolates independent windows and drawers before any stale click',async t=>{
  const page=await openApp(t);
  const dock=page.locator('#bottomNav'),hero=dock.locator('#bnavCircle');
  await dock.waitFor();
  await page.evaluate(()=>setLang('ar'));
  for(const [width,dir,dark] of [[320,'rtl',true],[820,'ltr',false]]){
    await page.setViewportSize({width,height:740});
    await page.evaluate(({dir,dark})=>{
      document.documentElement.dir=dir;
      document.documentElement.dataset.theme=dark?'dark':'light';
    },{dir,dark});
    const bar=await dock.boundingBox(),circle=await hero.boundingBox();
    assert(bar&&circle&&circle.x>=bar.x&&circle.x+circle.width<=bar.x+bar.width+1);
    for(const box of await dock.locator('.bnav-btn:visible').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().height)))assert(box>=44);
    assert.equal(await hero.evaluate(node=>getComputedStyle(node).pointerEvents),'none');
  }
  const before=await page.evaluate(()=>getCurrentPage());
  await page.evaluate(()=>toggleSidebar());
  await dock.waitFor({state:'hidden'});
  await page.evaluate(()=>document.querySelector('#bottomNav > .bnav-btn:not(.bnav-active):not([hidden])')?.click());
  assert.equal(await page.evaluate(()=>getCurrentPage()),before);
  await page.evaluate(()=>closeSidebar());
  await dock.waitFor();
  await page.evaluate(()=>openPrintOptionsModal('general'));
  await page.locator('#printOptionsModal').waitFor();
  assert.equal(await dock.isVisible(),false);
  await page.evaluate(()=>closeModal('printOptionsModal'));
  await dock.waitFor();
  await page.evaluate(()=>{
    document.getElementById('headerSettingsBtn').click();
    document.querySelector('#page-settings .tab-btn[onclick*="company"]').click();
  });
  const settings=page.locator('#wfSettingsDialog[open] #bottomNav');
  await settings.waitFor();
  assert.equal(await settings.evaluate(node=>node.parentElement.id),'wfSettingsDialog');
  await page.evaluate(()=>{
    const dialog=document.createElement('dialog');dialog.id='dockNestedFixture';
    document.body.append(dialog);dialog.showModal();
  });
  await settings.waitFor({state:'hidden'});
  await page.evaluate(()=>document.getElementById('dockNestedFixture').close());
  await settings.waitFor();
  assert.equal(await hero.evaluate(node=>getComputedStyle(node).backgroundColor),
    await hero.evaluate(node=>{const source=document.createElement('i');source.style.color='var(--brand-primary)';node.append(source);const color=getComputedStyle(source).color;source.remove();return color;}));
});

test('native keyboard fit ignores pinch zoom and restores the dock without disturbing the draft',async t=>{
  const page=await openApp(t,{reducedMotion:'reduce'});
  const dock=page.locator('#bottomNav');
  await dock.waitFor();
  await page.evaluate(()=>{
    const field=document.createElement('textarea');field.id='dockKeyboardFixture';field.value='مسودة محفوظة';
    document.querySelector('.page.active').prepend(field);
    window.keyboardFixture=()=>{
      Object.defineProperty(visualViewport,'height',{configurable:true,value:innerHeight-315});
      visualViewport.dispatchEvent(new Event('resize'));
    };
  });
  const draft=page.locator('#dockKeyboardFixture');
  await draft.focus();
  await page.evaluate(()=>{
    Object.defineProperty(visualViewport,'scale',{configurable:true,value:1.5});
    keyboardFixture();
  });
  await page.evaluate(()=>new Promise(requestAnimationFrame));
  assert.equal(await dock.isVisible(),true);
  await page.evaluate(()=>{
    Object.defineProperty(visualViewport,'scale',{configurable:true,value:1});
    keyboardFixture();
  });
  await dock.waitFor({state:'hidden'});
  assert.equal(await draft.evaluate(node=>node===document.activeElement),true);
  await page.evaluate(()=>{
    delete visualViewport.height;delete visualViewport.scale;
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await dock.waitFor();
  assert.equal(await draft.inputValue(),'مسودة محفوظة');
  assert.equal(await dock.locator('#bnavCircleIcon').evaluate(node=>getComputedStyle(node).transitionProperty.includes('scale')),false);
});
