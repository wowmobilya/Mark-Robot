'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,controls,companies,layout}=require('./fixtures/admin-smart.cjs');

const [a,b,c]=companies;
const local={id:'fixture-warehouse',names:['مستودع التجربة','Test warehouse','Test deposu','Dépôt test','Тестовый склад']};
const remote='fixture-studio';
const policy=appId=>({appId,enabled:false,blockedRoles:[],revision:0,history:[]});
const workspace=(id,apps)=>({ok:true,workspaceId:id,status:'active',roles:{manager:2,sales:3},apps});
const ready=id=>'.ac-workspace[data-workspace="'+id+'"][aria-busy=false]';
const selected='.ac-tiles [aria-pressed=true]';
const company='.ac-workspace>.ac-head select',review='.ac-editor .ac-primary',confirm='.ac-workspace dialog[open] .ac-primary';

async function open(t,engine,width,lang,theme,handle){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:840},hasTouch:true,serviceWorkers:'block',
    colorScheme:theme,reducedMotion:width<400?'reduce':'no-preference'});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  // Simulate the generated next build without changing the production catalog.
  await page.addInitScript(app=>{
    Object.defineProperty(window,'WFPlatformCatalog',{configurable:true,set(value){
      Object.defineProperty(window,'WFPlatformCatalog',{value:Object.freeze([...value,app])});
    }});
  },local);
  const shot=await start(page,lang,handle);
  await page.locator('.ac-launch-grid a[href$="/'+local.id+'"]').tap();
  await page.locator(ready(a.id)).waitFor();
  assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
  return {page,shot,errors,get:selector=>page.locator(selector)};
}

for(const [engine,width,lang,theme] of [[webkit,390,'ar','dark'],[chromium,320,'fr','light'],[chromium,820,'tr','dark'],[chromium,1440,'en','light']]){
  test('new app requires a verified policy, explicit roles and one reviewed save '+engine.name()+' '+width,async t=>{
    const api=controls(),row=workspace(a.id,[policy(remote)]);
    api.values.set(a.id,row);
    const {page,shot,errors,get}=await open(t,engine,width,lang,theme,api.route);
    assert.equal(await get(selected).getAttribute('data-tone'),'unlinked');
    assert.equal(await get('.ac-toggle').count(),0);
    assert.equal(await get('.ac-tiles [data-app=platform]').count(),0);
    assert.equal(await get('.ac-tiles [data-app='+remote+']').count(),1);
    await layout(page);
    row.apps.push(policy(local.id));
    await get('.ac-workspace>.ac-head button').tap();
    const toggle=get('.ac-toggle');
    await toggle.waitFor();
    assert.equal(await toggle.getAttribute('aria-checked'),'false');
    assert.equal(await get('.ac-role-state[data-access=off]').count(),8);
    await toggle.tap();
    assert.equal(await get('.ac-editor input:checked').count(),0);
    assert.equal(await get(review).isDisabled(),true);
    await get('.ac-editor [data-role=sales]').press('Space');
    assert.equal(await get('.ac-role-state[data-access=allowed]').count(),1);
    assert.equal(await get('.ac-role-state[data-access=denied]').count(),7);
    assert.equal(await get('.ac-policy bdi').first().innerText(),a.name);
    assert.equal(await get('.ac-reach bdi').innerText(),[3,5].map(x=>x.toLocaleString(lang)).join(' / '));
    if(process.env.ADMIN_PREVIEW){
      await get('.ac-editor').evaluate(n=>n.scrollIntoView({behavior:'instant',block:'start'}));
      await shot('catalog-'+width);
    }
    await layout(page);
    await get(review).tap();
    const scope=await get('.ac-policy-id').innerText();
    assert.ok(scope.includes(local.id)&&scope.includes(a.id));
    await layout(page);
    await page.keyboard.press('Escape');await get(confirm).waitFor({state:'detached'});
    assert.equal(api.writes.length,0);
    await get(review).tap();
    await get(confirm).evaluate(button=>{button.click();button.click();});
    await get('.ac-notice[data-tone=ok]').waitFor();
    assert.equal(api.writes.length,1);
    assert.equal(api.writes[0].workspaceId,a.id);
    assert.deepEqual(api.writes[0].change,{appId:local.id,enabled:true,confirmed:true,revision:0,
      blockedRoles:['owner','manager','carpentry','assembly','warehouse','customer','custom']});
    await get('[data-tool=matrix]').tap();await get('.ac-role-select').selectOption('sales');
    assert.equal(await get('.ac-coverage [data-access=allowed]').count(),1);
    assert.equal(await get('.ac-coverage [data-access=off]').count(),1);
    await layout(page);assert.deepEqual(errors,[]);
  });
}

test('server-only app links, delayed company response and route changes during review remain isolated',async t=>{
  const api=controls();
  api.values.set(a.id,workspace(a.id,[policy(local.id),policy(remote)]));
  api.values.set(b.id,workspace(b.id,[{...policy(remote),enabled:true,revision:3}]));
  api.values.set(c.id,workspace(c.id,[policy(remote)]));
  let release;
  const waiting=new Promise(resolve=>{release=resolve;});
  t.after(release);
  const {page,get,errors}=await open(t,chromium,820,'ru','light',async(body,route)=>{
    if(body.action==='platform.company.apps.get'&&body.workspaceId===b.id)await waiting;
    return api.route(body,route);
  });
  await get('.ac-tiles [data-app='+remote+']').tap();
  await get('.ac-toggle').tap();await get('[data-role=sales]').check();await get(review).tap();
  // A route transition happens synchronously before hashchange disposes the old dialog.
  await get(confirm).evaluate((node,hash)=>{location.hash=hash;node.click();},'#company/'+b.id+'/apps/'+remote);
  await get('.ac-workspace[data-workspace="'+b.id+'"][aria-busy=true]').waitFor();
  await get(company).selectOption(c.id);
  await get(ready(c.id)).waitFor();
  assert.equal(await get(selected).getAttribute('data-app'),remote);
  const done=page.waitForResponse(r=>r.url().endsWith('/api')&&r.request().postDataJSON()?.workspaceId===b.id&&r.request().postDataJSON()?.action==='platform.company.apps.get');
  release();await (await done).finished();
  assert.equal(await get('.ac-policy bdi').first().innerText(),c.name);
  assert.equal(await get('.ac-toggle').getAttribute('aria-checked'),'false');
  assert.equal(await get(review).isDisabled(),true);
  await get(company).selectOption(a.id);await get(ready(a.id)).waitFor();
  assert.equal(await get('[data-role=sales]').isChecked(),true);
  await get(review).tap();await get(confirm).tap();await get('.ac-notice[data-tone=ok]').waitFor();
  assert.deepEqual(api.writes.map(w=>[w.workspaceId,w.change.appId]),[[a.id,remote]]);
  assert.equal(api.values.get(b.id).apps[0].revision,3);
  assert.equal(api.values.get(c.id).apps[0].revision,0);
  for(const invalid of ['platform','missing/path',remote]){
    api.values.get(a.id).apps.push(policy(invalid));
    await get('.ac-workspace>.ac-head button').tap();
    await get('.ac-notice[data-tone=warn]').waitFor();
    assert.equal(await get('.ac-toggle').count(),0);
    api.values.get(a.id).apps.pop();
  }
  assert.deepEqual(errors,[]);await layout(page);
});
