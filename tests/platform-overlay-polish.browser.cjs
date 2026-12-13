'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,controls,layout}=require('./fixtures/admin-smart.cjs');

async function openAdmin(t,engine,width,height,lang,theme,reducedMotion){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({
    viewport:{width,height},hasTouch:true,isMobile:width<900,
    serviceWorkers:'block',colorScheme:theme,reducedMotion
  });
  const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
  page.setDefaultTimeout(5500);
  await start(page,lang,controls().route);
  await page.evaluate(()=>document.fonts.ready);
  return page;
}

for(const [engine,width,height,lang,theme,motion] of [
  [chromium,320,568,'fr','light','no-preference'],[webkit,688,320,'ru','dark','reduce'],
  [chromium,820,920,'ar','dark','reduce'],[chromium,1366,768,'tr','light','no-preference']
]){
  test('drawer and bilingual language picker keep focus and actions in bounds '+engine.name()+' '+width,async t=>{
    const page=await openAdmin(t,engine,width,height,lang,theme,motion);
    const menu=page.locator('#platformMenuButton'),drawer=page.locator('#platformSideDrawer');
    const pick=page.locator('.platform-language-dialog'),settings=page.locator('#platform-page-settings');
    await menu.tap();await drawer.locator('[data-section=settings]').tap();await settings.waitFor();
    await menu.tap();
    const before=await page.evaluate(()=>document.documentElement.dataset.theme);
    await drawer.locator('.platform-drawer-theme').tap();
    assert.notEqual(await page.evaluate(()=>document.documentElement.dataset.theme),before);
    await drawer.locator('.platform-drawer-close').tap();
    await drawer.waitFor({state:'hidden'});
    assert.equal(new URL(page.url()).hash,'#settings');
    assert.equal(await page.locator('main').evaluate(n=>n.inert),false);
    assert.equal(await menu.getAttribute('aria-expanded'),'false');
    await menu.tap();await drawer.locator('.platform-drawer-language').tap();
    await pick.waitFor();
    const flags=await pick.locator('[data-lang-choice]').evaluateAll(rows=>rows.map(row=>{
      const svg=row.querySelector('svg.wf-flag'),label=row.querySelector('strong'),caption=row.querySelector('small');
      return [row.dataset.langChoice,svg?.getAttribute('viewBox'),label.lang,caption.textContent,row.offsetHeight,row.scrollWidth-row.clientWidth];
    }));
    assert.deepEqual(flags.map(row=>row[0]),['ar','tr','en','fr','ru']);
    assert(flags.every(([code,box,id,caption,h,overflow])=>id===code&&box==='0 0 32 22'&&caption&&h>=44&&overflow<=1),JSON.stringify(flags));
    assert.equal(await pick.locator('[aria-pressed=true]').getAttribute('data-lang-choice'),lang);
    if(motion==='reduce')assert.equal(await pick.evaluate(n=>n.getAnimations({subtree:true}).length),0);
    for(const [key,id] of [['Home','ar'],['ArrowUp','ru'],['ArrowDown','ar'],['End','ru']]){
      await page.keyboard.press(key);
      assert.equal(await pick.locator(':focus').getAttribute('data-lang-choice'),id);
      assert.equal(await page.evaluate(()=>document.documentElement.lang),lang);
    }
    await page.keyboard.press('Escape');await page.locator('#platformMenuButton:focus').waitFor();
    const trigger=settings.locator('.platform-language-settings-trigger');
    await trigger.tap();
    const next=lang==='ar'?'en':'ar';
    await pick.locator('[data-lang-choice='+next+']').tap();
    await settings.locator('.platform-language-settings-trigger:focus').waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.lang),next);
    assert.equal(await settings.locator('select[data-admin-pref=language]').evaluate(n=>n.tabIndex),-1);
    assert.equal(await trigger.locator('svg').count(),1);
    // Two activations in one frame exercise the queued close event from the first opening.
    await trigger.evaluate(node=>{
      node.click();document.querySelector('.platform-language-close').click();node.click();
    });
    await pick.locator('[aria-pressed=true]:focus').waitFor();
    await pick.locator('.platform-language-close').tap();
    await menu.tap();await drawer.locator('.platform-drawer-signout').tap();
    const exit=page.locator('dialog.platform-signout-dialog:modal');
    await exit.waitFor();
    assert(await exit.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&
      [...el.querySelectorAll('button')].every(b=>b.offsetHeight>=44&&b.scrollWidth<=b.clientWidth+1)));
    await exit.locator('button[value=cancel]').tap();await exit.waitFor({state:'detached'});
    await layout(page);
  });
}

test('web update review dismisses on Back, clears a stale offer and requires a new confirmation',async t=>{
  const page=await openAdmin(t,chromium,350,680,'ar','dark','no-preference');
  let version=99881;
  await page.route('**/platform/index.html',r=>r.fulfill({
    contentType:'text/html',body:'<script data-surface="admin" data-release="'+version+'"></script>'
  }));
  const check=page.locator('.mc-check'),offer=page.locator('.mc-web-update'),dialog=page.locator('.mc-update-review');
  await page.evaluate(()=>location.hash='settings');await check.tap();await offer.tap();
  await dialog.waitFor();assert.equal(await dialog.locator('button[value=cancel]').evaluate(b=>b===document.activeElement),true);
  await page.goBack();await dialog.waitFor({state:'detached'});
  assert.equal(new URL(page.url()).hash,'#home');
  await page.evaluate(()=>location.hash='settings');await offer.tap();
  await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
  assert.equal(await offer.evaluate(b=>b===document.activeElement),true);
  version=1;
  await check.tap();await offer.waitFor({state:'hidden'});
  version=99882;
  await check.tap();await offer.tap();
  assert.match(await dialog.locator('bdi').textContent(),/99882/);
  await dialog.locator('button[value=confirm]').tap();
  await page.waitForURL('**/platform/?v=99882#settings');
});
