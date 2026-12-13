'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,layout,companies,controls}=require('./fixtures/admin-smart.cjs');
const feed=require('../android-admin-updates/current.json');
const path=require('node:path');
for(const [engine,width,language] of [[chromium,320,'ar'],[webkit,390,'ar'],[chromium,1440,'en']]){
  test('founder instruments, folding, deep links and Android delivery '+engine.name()+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const p=await browser.newPage({viewport:{width,height:850},hasTouch:true,serviceWorkers:'block',
      reducedMotion:width===390?'reduce':'no-preference',colorScheme:width===1440?'light':'dark'});
    const errors=[],mock=controls();
    p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);
    let reports=0,failed=false;
    await p.addInitScript(()=>{const u=new URL(location.href);u.searchParams.set('adminNative','15');history.replaceState({},'',u);});
    await start(p,language,async (b,r)=>{
      if(b.action!=='platform.operationsReport')return mock.route(b,r);
      reports++;
      if(failed)await r.abort();
      else await r.fulfill({json:{ok:true,healthy:true,checkedAt:new Date().toISOString(),activeIncidents:0,database:{clientConnections:6+reports}}});
      return true;
    });
    const el=s=>p.locator(s),tap=s=>el(s).tap();
    const visit=async name=>{await p.evaluate(n=>location.hash=n,name);await el('#platform-page-'+name).waitFor();await layout(p);};
    await tap('.mc-flip');await el('.mc-bank').waitFor();
    assert.equal(await el('.mc-reading').count(),6);
    for(let i=0;i<2;i++){await tap('.mc-read-refresh');await el('.mc-read-refresh:enabled').waitFor();}
    assert.ok(reports>=2);assert.ok(await el('.mc-bank polyline').count()>0);
    if(width===390)assert.equal(await el('.mc-bank').evaluate(n=>n.parentElement.getAnimations().length),0);
    failed=true;await tap('.mc-read-refresh');await el('.mc-read-refresh:enabled').waitFor();
    await el('.mc-read-actions [role=status]:not(:empty)').waitFor();
    assert.equal(await el('.mc-reading').nth(1).locator('bdi').textContent(),'—');
    await tap('.mc-flip');await el('.ac-meters').waitFor();
    await visit('companies');await tap('.mc-switch-view');
    assert.equal(await el('#platform-page-companies[data-mc-list]>.platform-company-card:visible').count(),companies.length);
    await layout(p);await tap('.mc-switch-view');
    await el('.platform-company-apps-link').first().tap();
    const nav=el('.platform-company-profile-nav');await nav.waitFor();
    assert.equal(await nav.locator('a:visible').count(),7);
    assert.ok(await nav.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await visit('settings');
    await tap('.mc-fold-all');assert.equal(await el('[data-mc-folded]').count(),5);
    await visit('home');await tap('.hosting-billing-cue');
    await el('.hosting-billing-form').waitFor();
    assert.equal(await el('[data-mc-folded]').count(),4);
    await tap('[data-mc-group=updates] .mc-disclosure');
    const intent=await el('.mc-native').getAttribute('href');
    assert.match(intent,/^intent:\/\/updates\/check#Intent;scheme=markadmin;package=tr\.com\.wowfurniture\.markrobot\.admin;/);
    assert.ok(intent.includes(encodeURIComponent('https://admin.fixture.test/platform/#settings')));
    await tap('.mc-check');await el('.mc-notes[open]').waitFor();
    assert.equal(await el('.mc-notes p').textContent(),feed.releaseNotes[language]);
    await p.route('**/android-admin-updates/current.json',r=>r.fulfill({json:{...feed,packageName:'unrelated'}}));
    await tap('.mc-check');await el('.mc-check:enabled').waitFor();
    assert.equal(await el('.mc-download').getAttribute('href'),null);
    assert.ok(await el('.mc-notes').isHidden());
    if(width>1024){
      await tap('.mc-rail-button');assert.equal(await el('#content[data-mc-rail]').count(),1);
      await p.setViewportSize({width:350,height:700});await el('.mc-rail-button').waitFor({state:'hidden'});
      await layout(p);await p.setViewportSize({width,height:850});await el('.mc-rail-button').waitFor();
      assert.equal(await el('.platform-section-menu>:last-child').getAttribute('class'),'mc-rail-button');
      await tap('.mc-rail-button');
    }
    assert.deepEqual(errors,[]);assert.equal(mock.writes.length,0);
  });
}
test('only known startup parameters receive the private admin offline retry page',()=>{
  const handlers={},vm=require('node:vm'),fs=require('node:fs');
  const base='https://admin.fixture.test/platform/';
  const ctx={self:{location:{href:base+'sw.js'},addEventListener:(event,fn)=>handlers[event]=fn},URL,fetch:()=>Promise.resolve()};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../platform/sw.js'),'utf8'),ctx);
  for(const [query,expected] of [['',true],['?adminNative=15&adminLang=ar&adminTheme=dark',true],['?adminNative=15',true],['?setup=private',false],['?adminNative=15&invite=test',false],['?adminNative=15&adminNative=13',false]]){
    let intercepted=false;
    handlers.fetch({request:{method:'GET',mode:'navigate',url:base+query},respondWith(){intercepted=true;}});
    assert.equal(intercepted,expected,query);
  }
});
