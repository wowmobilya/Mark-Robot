'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,controls,companies,layout}=require('./fixtures/admin-smart.cjs');

async function open(t,engine,width,lang){
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:true,serviceWorkers:'block',
    colorScheme:lang==='en'?'light':'dark',reducedMotion:width<400?'reduce':'no-preference'});
  page.setDefaultTimeout(6000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const api=controls(),id=companies[0].id,get=s=>page.locator(s);
  const shot=await start(page,lang,api.route);
  // Subscription results can move the app links as the home cards settle.
  await get('.ac-issue[data-tone=expired] small[data-ma-icon=warning]').first().waitFor({state:'attached'});
  assert.equal(await get('.ac-shortcut[data-ma-icon]').count(),4);
  assert.equal(await get('.ac-search [data-ma-art=search][aria-hidden=true]').count(),1);
  await get('.ac-launch-grid a[href$="/chat"]').tap();
  await get('.ac-workspace[aria-busy=false] .ac-editor [data-role=sales]').waitFor();
  const refresh=async()=>{
    const reads=api.reads;
    await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api')&&r.request().postDataJSON()?.action==='platform.company.apps.get'),
      get('.ac-workspace>.ac-head button').tap()]);
    assert.equal(api.reads,reads+1);
    await get('.ac-workspace[aria-busy=false]').waitFor();
  };
  return {page,get,api,id,shot,refresh,errors};
}

for(const [engine,width,lang] of [[webkit,390,'ar'],[chromium,1366,'en'],[chromium,320,'fr']]){
  test('permission tools are workspace-local previews until a single app is confirmed '+engine.name()+' '+width,async t=>{
    const {page,get,api,id,shot,refresh,errors}=await open(t,engine,width,lang);
    const saved=api.values.get(id),source=saved.apps.find(a=>a.appId==='mark');
    source.blockedRoles=['customer'];source.revision=7;
    saved.apps.find(a=>a.appId==='accounting').enabled=false;
    await refresh();
    const reads=api.reads;
    await get('[data-tool=matrix]').tap();
    const table=get('.ac-matrix');
    assert.deepEqual(await get('.ac-tool-bar button').evaluateAll(nodes=>nodes.map(n=>n.dataset.maIcon)),['filter','shield','compare']);
    assert.equal(await get('.ac-workspace>.ac-head button[data-ma-icon=refresh]').count(),1);
    assert.equal(await get('.ac-toggle[data-ma-icon]').count(),0);
    assert.equal(await table.locator('th[scope=row][data-ma-icon]').count(),8);
    assert.equal(await get('.ac-options label span[data-ma-icon]').count(),8);
    const activeStatus=get('.ac-tiles .ac-app[aria-pressed=true] .ac-status');
    const animation=()=>activeStatus.evaluate(n=>getComputedStyle(n,'::before').animationName);
    assert.equal(await animation(),width<400?'none':'ma-pop');
    if(width>=400){
      await page.emulateMedia({reducedMotion:'reduce'});
      assert.equal(await animation(),'none');
      await page.emulateMedia({reducedMotion:'no-preference'});
    }
    assert.equal(await table.locator('tbody tr').count(),8);
    assert.equal(await table.locator('tr[data-scope=customer] [data-access=denied]').count(),1);
    await get('.ac-role-select').selectOption('customer');
    assert.deepEqual(await get('.ac-coverage li').evaluateAll(nodes=>nodes.map(n=>n.dataset.access)),['denied','allowed','allowed','off']);
    assert.ok((await get('.ac-role-stats').innerText()).includes((4).toLocaleString(lang)));
    assert.equal(await get('.ac-role-stats bdi').getAttribute('dir'),'ltr');
    assert.equal(await get('.ac-role-stats bdi').textContent(),[2,4].map(n=>n.toLocaleString(lang)).join(' / '));
    await layout(page);
    if(process.env.ADMIN_PREVIEW){
      await get('#ac-tool-matrix').scrollIntoViewIfNeeded();await shot('permissions-'+width);
    }
    await get('[data-tool=filters]').tap();
    await get('.ac-query').fill('MARk');
    await get('#ac-tool-filters select').selectOption('limit');
    assert.equal(await get('.ac-tiles .ac-app:visible').count(),1);
    assert.equal(await get('.ac-tiles .ac-app:visible').getAttribute('data-app'),'mark');
    assert.equal(await get('.ac-editor').isVisible(),false);
    await get('#ac-tool-filters select').selectOption('off');await get('.ac-no-match').waitFor();
    await get('#ac-tool-filters button').tap();await layout(page);
    assert.equal(await get('.ac-editor').isVisible(),true);
    await get('[data-tool=filters]').tap();
    await get('.ac-draft-tools summary').tap();
    for(const [css,key] of [['undo','undo'],['redo','redo'],['copy','copy'],['admins','shield']]){
      const control=get('.ac-'+css);
      assert.equal(await control.getAttribute('data-ma-icon'),key);
      assert.equal(await control.evaluate(n=>{
        const icon=getComputedStyle(n,'::before');
        return icon.backgroundImage.includes('svg')&&parseFloat(icon.width)>0&&n.scrollWidth<=n.clientWidth+1;
      }),true,key);
    }
    const role=r=>get('.ac-editor [data-role='+r+']');
    await get('.ac-draft-tools select').selectOption('mark');await get('.ac-copy').tap();
    assert.equal(await role('customer').isChecked(),false);
    assert.equal(await role('sales').isChecked(),true);
    await get('.ac-admins').tap();
    assert.deepEqual(await get('.ac-editor input:checked').evaluateAll(nodes=>nodes.map(n=>n.dataset.role)),['owner','manager']);
    await get('.ac-undo').tap();assert.equal(await role('sales').isChecked(),true);
    await get('.ac-redo').tap();assert.equal(await role('sales').isChecked(),false);
    await layout(page);
    if(process.env.ADMIN_PREVIEW){
      await get('.ac-draft-tools').evaluate(n=>n.scrollIntoView({behavior:'instant',block:'center'}));
      await shot('permission-actions-'+width);
    }
    const tile=app=>get('.ac-tiles [data-app='+app+']');
    await tile('showroom').tap();await role('warehouse').uncheck();
    await get('[data-tool=compare]').tap();
    assert.equal(await get('.ac-comparison').count(),2);
    const diff=get('.ac-comparison').first();
    assert.notEqual(await diff.locator('.ac-diff-current').innerText(),await diff.locator('.ac-diff-draft').innerText());
    assert.equal(await diff.locator('.ac-diff-draft small').count(),1);
    await layout(page);
    if(process.env.ADMIN_PREVIEW)await shot('drafts-'+width);
    await get('.ac-jump[data-for-app=chat]').tap();
    assert.equal(await tile('chat').getAttribute('aria-pressed'),'true');
    assert.equal(await role('sales').isChecked(),false);
    assert.ok(page.url().endsWith('/apps/chat'));
    await get('.ac-draft-tools summary').tap();await get('.ac-undo').tap();
    assert.equal(await role('sales').isChecked(),true);
    assert.equal(await role('customer').isChecked(),false);
    assert.equal(api.reads,reads);assert.equal(api.writes.length,0);
    await get('.ac-editor .ac-primary').tap();
    assert.equal(await get('.ac-workspace dialog .ac-primary').getAttribute('data-ma-icon'),'save');
    await get('.ac-workspace dialog .ac-primary').tap();
    await get('.ac-notice[data-tone=ok]').waitFor();
    assert.equal(api.writes.length,1);assert.equal(api.writes[0].workspaceId,id);
    assert.deepEqual(api.writes[0].change,{appId:'chat',enabled:true,revision:0,blockedRoles:['customer'],confirmed:true});
    assert.deepEqual(source.blockedRoles,['customer']);assert.equal(source.revision,7);
    await get('[data-tool=compare]').tap();
    assert.equal(await get('.ac-comparison').count(),1);
    await get('.ac-workspace>.ac-head select').selectOption(companies[1].id);
    await get('.ac-workspace[data-workspace="'+companies[1].id+'"][aria-busy=false]').waitFor();
    await get('[data-tool=compare]').tap();assert.equal(await get('.ac-comparison').count(),0);
    await get('.ac-draft-tools summary').tap();assert.equal(await get('.ac-undo').isDisabled(),true);
    assert.deepEqual(errors,[]);
  });
}

test('suspension overrides access, missing apps stay unlinked and malformed or stale settings cannot be applied',async t=>{
  const {page,get,api,id,refresh,errors}=await open(t,chromium,820,'tr');
  const saved=api.values.get(id);
  await get('.ac-editor [data-role=sales]').uncheck();
  saved.status='suspended';saved.apps.pop();
  const source=saved.apps.find(a=>a.appId==='chat');source.revision++;
  await refresh();await get('[data-tool=matrix]').tap();
  assert.equal(await get('.ac-coverage [data-access=suspended]').count(),3);
  assert.equal(await get('.ac-coverage [data-access=unlinked]').count(),1);
  await get('[data-tool=compare]').tap();
  assert.equal(await get('.ac-comparison .ac-dirty').count(),1);
  await get('.ac-jump').tap();await get('.ac-draft-tools summary').tap();
  for(const selector of ['.ac-undo','.ac-copy','.ac-admins','.ac-editor .ac-primary','.ac-toggle','.ac-editor [data-role=owner]']){
    assert.equal(await get(selector).isDisabled(),true);
  }
  await get('.ac-editor .ac-buttons .ac-secondary').tap();
  await get('.ac-draft-tools summary').tap();
  assert.equal(await get('.ac-draft-tools select option[value=accounting]').count(),0);
  for(const invalidate of [()=>{source.revision=null;},()=>{source.revision=1;saved.roles=null;},()=>{saved.roles={owner:1,unknown:1};}]){
    invalidate();await refresh();
    assert.equal(await get('.ac-tools').isVisible(),false);
    assert.equal(await get('.ac-editor .ac-primary').count(),0);
  }
  assert.equal(api.writes.length,0);assert.deepEqual(errors,[]);await layout(page);
});

test('draft-only filtering, history branching and disconnected target recovery never write',async t=>{
  const {page,get,api,id,refresh,errors}=await open(t,chromium,420,'ru');
  await get('.ac-draft-tools summary').tap();
  await get('.ac-admins').tap();await get('.ac-undo').tap();
  assert.equal(await get('.ac-redo').isEnabled(),true);
  await get('.ac-editor [data-role=manager]').uncheck();
  assert.equal(await get('.ac-redo').isDisabled(),true);
  await get('[data-tool=filters]').tap();
  await get('#ac-tool-filters select').selectOption('pending');
  assert.equal(await get('.ac-tiles .ac-app:visible').count(),1);
  assert.equal(await get('.ac-tiles .ac-app:visible').getAttribute('data-app'),'chat');
  await get('#ac-tool-filters button').tap();await page.keyboard.press('Escape');
  assert.equal(await get('[data-tool=filters]').getAttribute('aria-expanded'),'false');
  await get('.ac-tiles [data-app=mark]').tap();await get('.ac-draft-tools summary').tap();
  assert.equal(await get('.ac-draft-tools select option[value=chat]').count(),0);
  const company=api.values.get(id);company.apps=company.apps.filter(row=>row.appId!=='chat');
  await refresh();await get('[data-tool=compare]').tap();
  await get('.ac-jump[data-for-app=chat]').tap();
  assert.equal(await get('.ac-editor .ac-primary').count(),0);
  await get('.ac-editor .ac-secondary').tap();await get('[data-tool=compare]').tap();
  assert.equal(await get('.ac-comparison').count(),0);
  assert.equal(api.writes.length,0);assert.deepEqual(errors,[]);await layout(page);
});
