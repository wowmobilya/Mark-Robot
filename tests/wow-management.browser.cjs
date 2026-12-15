'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {start,controls,companies,layout}=require('./fixtures/admin-smart.cjs');
test('founder activation, suspension and reactivation preserve owner-only management',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:820},hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(9000);
  const errors=[],api=controls(),id=companies[0].id;
  page.on('pageerror',e=>errors.push(e.message));
  api.values.set(id,{ok:true,workspaceId:id,status:'active',roles:{owner:1,manager:2,sales:3},
    apps:[{appId:'management',enabled:false,revision:0,blockedRoles:[],history:[],count:0}]});
  await start(page,'ar',api.route);
  await page.locator('.ac-launch-grid a[href$="/management"]').tap();
  const pick=selector=>page.locator('.ac-editor '+selector);
  await pick('[data-role=owner]').waitFor();
  assert.equal(await pick('input[data-role]').count(),1);
  assert.equal(await pick('[data-role=owner]').isDisabled(),true);
  for(const [revision,enabled] of [true,false,true].entries()){
    await pick('.ac-toggle').tap();
    await pick('.ac-primary').tap();
    assert.equal(api.writes.length,revision);
    await page.locator('.ac-workspace dialog[open] .ac-primary').tap();
    await page.locator('.ac-workspace dialog[open]').waitFor({state:'detached'});
    await page.locator('.ac-workspace[aria-busy=false]').waitFor();
    assert.equal(api.writes.length,revision+1);
    const write=api.writes[revision];
    assert.equal(write.workspaceId,id);assert.equal(write.change.enabled,enabled);assert.equal(write.change.revision,revision);
    assert.equal(write.change.appId,'management');assert.equal(write.change.confirmed,true);
    if(enabled)assert.deepEqual([...write.change.blockedRoles].sort(),['assembly','carpentry','custom','customer','manager','sales','warehouse']);
    await layout(page);
  }
  assert.deepEqual(errors,[]);
});
