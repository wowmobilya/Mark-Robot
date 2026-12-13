'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,layout}=require('./fixtures/admin-smart.cjs');

function snapshot(){
  return {ok:true,enabled:false,configured:false,active:false,provider:'coturn',usageStatus:'unconfigured',
    calls:{capturedAt:new Date().toISOString(),activeAudio:12,activeVideo:0,ringing:2,audio24h:144,video24h:18,missed24h:6}};
}
for(const [engine,width,height,lang,theme] of [
  [chromium,320,640,'ar','dark'],[webkit,390,844,'ru','light'],[chromium,820,970,'tr','dark'],
  [webkit,740,360,'fr','dark'],[chromium,1440,940,'en','light']
]){
  test('calls panel separates voice, video and provider state '+engine.name()+' '+lang+' '+width,async t=>{
    const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height},isMobile:width<800,hasTouch:true,
      colorScheme:theme,reducedMotion:lang==='ar'?'reduce':'no-preference',serviceWorkers:'block'});
    page.setDefaultTimeout(6200);
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    const state=snapshot(),writes=[];
    let fail=false;
    const shot=await start(page,lang,async(b,route)=>{
      if(b.action==='platform.relay.set')writes.push(b);
      if(b.action!=='platform.relay.get')return false;
      if(fail)await route.abort();else await route.fulfill({json:state});
      return true;
    });
    await page.route('**/api/health',r=>r.fulfill({json:{ok:true,service:'mark-robot',turnConfigured:true,turnProvider:'coturn',androidPushConfigured:true}}));
    await page.evaluate(()=>{location.hash='calls';});
    const host=page.locator('#platform-page-calls .platform-relay'),hero=host.locator('.call-overview');
    const read=host.locator('.call-summary button');
    await host.locator('[data-reading=ok][data-service=available]').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await layout(page);
    assert.equal(await host.locator('form').count(),0);
    assert.equal(await host.locator('.call-counts span:not(:empty)').count(),6);
    if(lang==='en')assert.equal(await host.getByText('Android notifications').locator('+dd').innerText(),'Configured');
    assert.equal(await host.getByText(/Cloudflare/i).count(),0);
    assert.equal(await host.locator('[data-call=activeAudio]').innerText(),new Intl.NumberFormat(lang).format(12));
    assert.equal(await host.locator('[data-call=activeVideo]').innerText(),new Intl.NumberFormat(lang).format(0));
    const sizing=await host.evaluate(node=>[...node.querySelectorAll('button,.call-counts,.call-provider,.call-overview,.platform-server-info')]
      .filter(n=>n.scrollWidth>n.clientWidth+2||(n.matches('button')&&n.offsetHeight<44)).map(n=>n.className));
    assert.deepEqual(sizing,[]);
    if(process.env.MARK_CALLS_SHOTS){
      await page.waitForTimeout(550);
      await shot('calls-'+width);
    }
    state.calls.activeVideo=null;
    await read.tap();await host.locator('[data-reading=previous]').waitFor();
    assert.match(await hero.locator('.call-asof').innerText(),/\d|[٠-٩]/);
    state.calls.activeVideo=7;
    await read.focus();await page.keyboard.press('Enter');await host.locator('[data-reading=ok]').waitFor();
    assert.equal(await host.locator('[data-call=activeVideo]').innerText(),new Intl.NumberFormat(lang).format(7));
    fail=true;await read.tap();await host.locator('[data-reading=previous]').waitFor();
    assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
  });
}

test('call refresh pauses on navigation and disposal and never resends a failed mutation',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
  const page=await browser.newPage();page.setDefaultTimeout(4500);
  await page.clock.install();
  await page.route('https://example.test/**',r=>r.fulfill({json:{ok:true,service:'mark-robot',turnConfigured:true,turnProvider:'cloudflare'}}));
  await page.setContent('<main><div id="panel"><div class="platform-relay"></div></div></main>');
  await page.addScriptTag({path:require.resolve('../platform/relay.js')});
  await page.evaluate(state=>{
    window.WOW_CLOUD_CONFIG={endpoint:'https://example.test/server'};
    window.requests=[];
    window.WFPlatformRelay.mount(document.querySelector('.platform-relay'),'en',async(action,params)=>{
      requests.push({action,params});
      if(action==='relay.set')throw new Error();
      return state;
    });
  },{...snapshot(),configured:true,provider:null,includedGb:1000,overageUsdPerGb:.05,calls:null,turnEgressBytes:13,usageStatus:'ok',usageCheckedAt:new Date().toISOString()});
  const actions=()=>page.evaluate(()=>requests.map(row=>row.action));
  await page.locator('[data-reading=missing][data-service=available]').waitFor();
  assert.deepEqual(await page.locator('[data-call]').allTextContents(),Array(6).fill('—'));
  await page.locator('.call-usage').filter({hasText:'Usage checked'}).waitFor();
  assert.match(await page.getByText('Call relay usage').locator('+dd').innerText(),/13/);
  const checkbox=page.getByRole('checkbox');await checkbox.check();
  await page.clock.fastForward(31000);
  assert.deepEqual(await actions(),['relay.get','relay.get']);assert.equal(await checkbox.isChecked(),true);
  await page.getByRole('button',{name:'Enable relay'}).click();
  await page.getByText(/Could not verify/).waitFor();
  await page.evaluate(()=>{document.querySelector('#panel').hidden=true;});
  await page.clock.fastForward(90000);
  assert.deepEqual(await actions(),['relay.get','relay.get','relay.set']);
  await page.evaluate(()=>{document.querySelector('#panel').hidden=false;});
  await checkbox.waitFor();assert.equal(await checkbox.isChecked(),false);
  await page.evaluate(()=>document.querySelector('main').remove());
  await page.clock.fastForward(90000);
  assert.deepEqual(await actions(),['relay.get','relay.get','relay.set','relay.get']);
});
