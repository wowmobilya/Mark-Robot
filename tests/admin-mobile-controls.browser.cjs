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
  await page.addStyleTag({path:path.join(platform,'..','ui-motion.css')});
  await page.addScriptTag({path:path.join(platform,'admin-shell.js')});
  await page.evaluate(()=>{
    window.testLinks={};
    for(const key of ['home','companies','plans','calls','support','settings']){
      const link=document.createElement('a');link.href='#'+key;link.textContent=key;document.querySelector('#menu').append(link);testLinks[key]=link;
    }
    WFPlatformShell.mount({state:{},companies:document.querySelector('#companies'),menu:document.querySelector('#menu'),links:testLinks});
  });
  const menu=page.locator('#platformMenuButton'),drawer=page.locator('#platformSideDrawer');
  const finishMotion=()=>drawer.evaluate(async el=>{
    getComputedStyle(el).translate;
    await Promise.allSettled(el.getAnimations().map(animation=>animation.finished));
  });
  for(const [width,height] of [[320,568],[740,360],[834,1112],[1366,768]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{document.documentElement.dir='rtl';});
    await menu.tap();
    await finishMotion();
    assert.equal(await drawer.getAttribute('aria-labelledby'),'platformDrawerTitle');
    assert.equal(await page.locator('main').evaluate(el=>el.inert),true);
    const last=drawer.locator('.platform-drawer-developer');
    await page.keyboard.press('Tab');
    await last.focus();
    const rect=await last.boundingBox();
    assert.ok(rect.x>=-1&&rect.x+rect.width<=width+1&&rect.y>=-1&&rect.y+rect.height<=height+1,
      'Drawer actions remain reachable at '+width+' × '+height+' '+JSON.stringify(rect));
    await page.keyboard.press('Tab');
    assert.equal(await drawer.locator('.platform-drawer-close').evaluate(el=>el===document.activeElement),true);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('main').evaluate(el=>el.inert),false);
    await drawer.waitFor({state:'hidden'});
  }
  await page.setViewportSize({width:390,height:844});
  await menu.tap();
  await drawer.locator('.platform-drawer-close').tap();
  assert.equal(await menu.evaluate(el=>el===document.activeElement),true,'Menu opener regains focus after touch dismissal');
  await menu.tap();
  await page.evaluate(()=>WFPlatformShell.updateLanguage(testLinks));
  assert.equal(await drawer.evaluate(el=>el.contains(document.activeElement)),true,'A relabeled open drawer retains keyboard focus');
  await page.keyboard.press('Escape');
  assert.equal(await drawer.evaluate(el=>el.hidden&&el.inert),true,'Escape immediately closes the relabeled drawer to input');
  await drawer.waitFor({state:'hidden'});
  await menu.tap();
  await drawer.locator('a[data-section=settings]').tap();
  await page.waitForFunction(()=>location.hash==='#settings');
  await menu.tap();
  await page.locator('.platform-drawer-backdrop').tap({position:{x:8,y:20}});
  await drawer.waitFor({state:'hidden'});
  assert.equal(new URL(page.url()).hash,'#settings','The backdrop closes the menu on the current page');
  await menu.tap();
  await page.keyboard.press('Escape');
  await drawer.waitFor({state:'hidden'});
  assert.equal(new URL(page.url()).hash,'#settings','Escape closes the menu on the current page');
  await menu.tap();
  await drawer.locator('.platform-drawer-close').tap();
  await drawer.waitFor({state:'hidden'});
  assert.equal(new URL(page.url()).hash,'#settings','The close button preserves the current page and its edits');

  const motion=await menu.evaluate(async opener=>{
    const drawer=document.getElementById('platformSideDrawer');
    opener.click();
    getComputedStyle(drawer).translate;
    const opening=drawer.getAnimations().find(a=>a.transitionProperty==='translate');
    if(!opening)return {supported:false};
    const from=opening.effect.getKeyframes()[0].translate.split(' ')[0];
    await opening.finished;
    drawer.querySelector('.platform-drawer-close').click();
    getComputedStyle(drawer).translate;
    return {supported:true,from,closed:drawer.hidden&&drawer.inert,
      exiting:drawer.getAnimations().some(a=>a.transitionProperty==='translate')};
  });
  assert.deepEqual(motion,{supported:true,from:'100%',closed:true,exiting:true});
});
