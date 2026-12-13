'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,controls,companies,layout}=require('./fixtures/admin-smart.cjs');

for(const [engine,width,height,lang] of [[chromium,320,568,'ar'],[webkit,390,744,'fr'],[chromium,844,390,'tr']]){
  test('Admin review, company actions and recovery on '+engine.name()+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const p=await browser.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce',colorScheme:lang==='fr'?'light':'dark'});
    const api=controls(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5500);
    let inspections=0,renames=0;
    await start(p,lang,async(b,r)=>{
      if(b.action==='platform.company.inspect'&&b.section==='accounts'){
        assert.equal(b.workspaceId,companies[0].id);inspections++;
        await r.fulfill({json:inspections===1?{ok:true}:{ok:true,readOnly:true,section:'accounts',workspace:{id:b.workspaceId},offset:0,total:0,items:[]}});return true;
      }
      if(b.action==='platform.company.rename'){
        renames++;assert.equal(b.workspaceId,companies[0].id);
        await r.fulfill({status:409,json:{ok:false,error:{code:'CONFLICT'}}});return true;
      }
      return api.route(b,r);
    });
    const find=s=>p.locator(s),open=find('dialog[open]');
    const fits=async()=>{
      await open.waitFor();await layout(p);
      const dim=await open.evaluate(d=>{const r=d.getBoundingClientRect();return [r.x,r.y,innerWidth-r.right,innerHeight-r.bottom,d.clientWidth-d.scrollWidth]});
      assert.ok(dim.every(n=>n>=-1),dim.join(' '));
    };
    await find('.ac-issue').first().waitFor();
    await find('.ac-search').first().tap();await fits();
    const query=find('dialog[open] input[type=search]');
    await query.fill('unknown-missing');await find('.ac-empty').waitFor();
    await query.fill('واو chat');await query.press('Enter');
    const toggle=find('.ac-editor [data-role=sales]'),review=find('.ac-editor .ac-primary');
    await toggle.uncheck();await review.tap();await fits();
    assert.equal(await open.locator('.ac-state').count(),2);
    assert.equal(await open.locator('.ac-state').last().getAttribute('data-state'),'limit');
    assert.match(await open.locator('.ac-policy-target').innerText(),/واو للأثاث/);
    await open.locator('.ac-secondary').tap();await open.waitFor({state:'hidden'});
    assert.equal(api.writes.length,0);
    await p.evaluate(id=>location.hash='#company/'+id+'/management',companies[0].id);
    await find('.platform-tool-rename:visible').tap();await fits();
    await open.locator('input').fill('   ');await open.locator('button[type=submit]').tap();assert.equal(renames,0);
    await open.locator('input').fill('Fixture rename');await open.locator('button[type=submit]').tap();
    await open.locator('.mc-form-error:not(:empty)').waitFor();assert.equal(renames,1);
    await open.locator('.platform-action-cancel').tap();
    await find('.platform-tool-status:visible').tap();await fits();
    await open.locator('.platform-action-cancel').tap();
    await find('.platform-tool-password:visible').tap();await fits();
    await open.locator('.platform-account-password-retry').tap();
    await open.locator('.platform-account-password-retry').waitFor({state:'hidden'});
    assert.equal(inspections,2);
    assert.equal(await open.locator('[type=submit]').isDisabled(),true);
    await open.locator('.platform-account-password-cancel').tap();await open.waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
  });
}


test('slow startup shows the selected theme and locale before the sign-in form mounts',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:360,height:700},serviceWorkers:'block',reducedMotion:'reduce'});
  let release;
  const delayed=new Promise(resolve=>{release=resolve;});
  const fs=require('node:fs'),path=require('node:path');
  await p.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.hostname!=='admin.fixture.test')return route.abort();
    if(u.pathname.endsWith('/dashboard.js'))await delayed;
    const file=u.pathname==='/platform/'?'platform/index.html':u.pathname.slice(1);
    if(file.includes('..')||!fs.existsSync(path.resolve(__dirname,'..',file)))return route.abort();
    return route.fulfill({path:path.resolve(__dirname,'..',file)});
  });
  await p.goto('https://admin.fixture.test/platform/?adminTheme=dark&adminLang=tr',{waitUntil:'commit'});
  const boot=p.locator('#mc-boot');await boot.waitFor({timeout:7000});
  assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
  assert.equal(await boot.locator('span:visible').innerText(),'Mark açılıyor…');
  assert.equal(await boot.locator('a').isVisible(),false);
  assert.equal(await boot.evaluate(b=>b.getAnimations({subtree:true}).length),0);
  release();await p.locator('.platform-login').waitFor({timeout:7000});
  assert.equal(await boot.count(),0);
});
