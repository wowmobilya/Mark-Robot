const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const platform=path.join(__dirname,'..','platform');

test('mobile admin drawer restores focus to the menu button after touch and keeps controls reachable after relabeling',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await page.setContent('<html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main><header><div class="platform-preferences"></div></header><select id="lang"><option value="en">English</option></select><section id="companies"></section><nav id="menu"></nav></main></body></html>');
  await page.addStyleTag({path:path.join(platform,'dashboard.css')});
  await page.addScriptTag({path:path.join(platform,'admin-shell.js')});
  await page.evaluate(()=>{
    window.testLinks={};
    for(const key of ['home','companies','plans','calls','support','settings']){
      const link=document.createElement('a');link.href='#'+key;link.textContent=key;document.querySelector('#menu').append(link);testLinks[key]=link;
    }
    WFPlatformShell.mount({state:{},companies:document.querySelector('#companies'),menu:document.querySelector('#menu'),links:testLinks});
  });
  const menu=page.locator('#platformMenuButton'),drawer=page.locator('#platformSideDrawer');
  for(const [width,height] of [[320,568],[740,360],[834,1112],[1366,768]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{document.documentElement.dir='rtl';});
    await menu.tap();
    assert.equal(await drawer.getAttribute('aria-labelledby'),'platformDrawerTitle');
    assert.equal(await page.locator('main').evaluate(el=>el.inert),true);
    const last=drawer.locator('.platform-drawer-developer');
    await last.focus();
    const rect=await last.boundingBox();
    assert.ok(rect.x>=0&&rect.x+rect.width<=width+1&&rect.y>=0&&rect.y+rect.height<=height+1,'Drawer actions remain reachable at '+width+' × '+height);
    await page.keyboard.press('Tab');
    assert.equal(await drawer.locator('.platform-drawer-close').evaluate(el=>el===document.activeElement),true);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('main').evaluate(el=>el.inert),false);
  }
  await page.setViewportSize({width:390,height:844});
  await menu.tap();
  await drawer.locator('.platform-drawer-close').tap();
  assert.equal(await menu.evaluate(el=>el===document.activeElement),true,'Menu opener regains focus after touch dismissal');
  await menu.tap();
  await page.evaluate(()=>WFPlatformShell.updateLanguage(testLinks));
  assert.equal(await drawer.evaluate(el=>el.contains(document.activeElement)),true,'A relabeled open drawer retains keyboard focus');
  await page.keyboard.press('Escape');
  assert.equal(await drawer.isVisible(),false,'Escape dismisses the relabeled drawer');
  await menu.tap();
  await drawer.locator('a[data-section=settings]').tap();
  await page.waitForFunction(()=>location.hash==='#settings');
  await menu.tap();
  await drawer.locator('.platform-drawer-close').tap();
  await page.waitForFunction(()=>location.hash==='#home');

  assert.equal(await drawer.isVisible(),false);
});
