'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,controls,companies,layout}=require('./fixtures/admin-smart.cjs');

const [first,second]=companies;
const policy=(appId,enabled=true,blockedRoles=[])=>({appId,enabled,blockedRoles,revision:2,history:[]});
const summary='.ac-access-summary',selected='.ac-tiles [aria-pressed=true]';
for(const [engine,width,lang,theme] of [[webkit,390,'ar','dark'],[chromium,320,'fr','light'],
  [chromium,820,'tr','dark'],[chromium,1440,'en','light'],[chromium,375,'ru','dark']]){
  test('saved app counts, role navigation and filtered saves '+engine.name()+' '+lang+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:860},hasTouch:true,serviceWorkers:'block',
      reducedMotion:width<400?'reduce':'no-preference',colorScheme:theme});
    page.setDefaultTimeout(8000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const api=controls(),get=s=>page.locator(s);
    api.values.set(first.id,{ok:true,workspaceId:first.id,status:'active',roles:{sales:2,manager:1},
      apps:[policy('mark'),policy('chat',true,['sales']),policy('accounting',false),policy('remote-pos')]});
    api.values.set(second.id,{ok:true,workspaceId:second.id,status:'suspended',roles:{manager:1},
      apps:[policy('mark'),policy('chat'),policy('showroom'),policy('accounting')]});
    const shot=await start(page,lang,api.route);
    await get('.ac-launch-grid a[href$="/chat"]').tap();
    const ready=id=>get('.ac-workspace[aria-busy=false][data-workspace="'+id+'"] '+summary).waitFor();
    const state=key=>get(summary+' [data-state="'+key+'"]');
    const visible=()=>get('.ac-tiles .ac-app:visible').evaluateAll(tiles=>tiles.map(t=>t.dataset.app));
    const totals=async expected=>assert.deepEqual(await get(summary+' strong').allTextContents(),expected.map(n=>n.toLocaleString(lang)));
    await ready(first.id);
    assert.equal(await get('html').getAttribute('data-theme'),theme);
    await totals([5,2,1,1,1]);await layout(page);
    const reads=api.reads;
    assert.equal(await get('.ac-access-paused').isVisible(),false);
    assert.ok(await get(summary+' button').evaluateAll(buttons=>buttons.every(b=>b.clientHeight>=44&&b.scrollWidth<=b.clientWidth+1)));
    if(process.env.ADMIN_PREVIEW){
      await get('.ac-workspace').evaluate(n=>n.scrollIntoView({behavior:'instant',block:'start'}));
      await shot('app-status-'+width);
    }
    await state('on').tap();assert.deepEqual(await visible(),['mark','remote-pos']);
    assert.equal(await get('.ac-editor').isVisible(),false);
    await state('unlinked').tap();assert.deepEqual(await visible(),['showroom']);
    await state('off').press('Enter');assert.deepEqual(await visible(),['accounting']);
    await state('off').press('Space');assert.equal((await visible()).length,5);
    await get('[data-tool=filters]').tap();await get('.ac-query').fill('remote');
    assert.deepEqual(await visible(),['remote-pos']);
    await state('limit').tap();assert.deepEqual(await visible(),['chat']);
    assert.equal(await get('.ac-query').inputValue(),'');
    assert.equal(await get('#ac-tool-filters select').inputValue(),'limit');
    await get('.ac-query').fill('mark');await get('.ac-no-match').waitFor();
    await state('limit').tap();assert.deepEqual(await visible(),['chat']);
    await layout(page);
    await get('[data-tool=matrix]').tap();await get('.ac-role-select').selectOption('sales');
    await get('.ac-coverage [data-access=allowed] button[data-for-app=remote-pos]').tap();
    assert.equal(await get(selected).getAttribute('data-app'),'remote-pos');
    assert.equal(await get('.ac-editor:focus').count(),1);
    assert.equal(await get('.ac-policy bdi').first().innerText(),first.name);
    assert.equal(await get('[data-tool=matrix]').getAttribute('aria-expanded'),'false');
    assert.equal(await state('all').getAttribute('aria-pressed'),'true');
    await state('on').tap();await get('.ac-editor [data-role=sales]').uncheck();
    await totals([5,2,1,1,1]);assert.equal(api.reads,reads);assert.equal(api.writes.length,0);
    await get('.ac-editor .ac-primary').tap();await get('.ac-workspace dialog[open] .ac-primary').tap();
    await get('.ac-notice[data-tone=ok]').waitFor();
    await totals([5,1,2,1,1]);
    assert.equal(await state('all').getAttribute('aria-pressed'),'true');
    assert.equal(await get('.ac-editor').isVisible(),true);
    assert.equal(await get(selected).getAttribute('data-app'),'remote-pos');
    await get('.ac-workspace>.ac-head select').selectOption(second.id);await ready(second.id);
    assert.equal(await get('.ac-access-paused').isVisible(),true);
    await totals([5,4,0,0,1]); // Selected remote link is unknown here, with no inherited access.
    assert.equal(await state('limit').isDisabled(),true);
    assert.equal(await get('.ac-editor .ac-toggle').count(),0);
    await layout(page);
    api.wrong=true;await get('.ac-workspace>.ac-head button').tap();await get('.ac-notice[data-tone=warn]').waitFor();
    assert.equal(await get(summary).isVisible(),false);
    assert.deepEqual(await get(summary+' strong').allTextContents(),Array(5).fill(''));
    assert.deepEqual(api.writes.map(w=>[w.workspaceId,w.change.appId]),[[first.id,'remote-pos']]);
    assert.deepEqual(errors,[]);
  });
}
