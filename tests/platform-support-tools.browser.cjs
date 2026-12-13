'use strict';
const {randomUUID}=require('node:crypto'),assert=require('node:assert/strict'),test=require('node:test');
const {chromium,webkit}=require('playwright');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs');

async function setup(t,engine,width,lang,wrongWorkspace=false){
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width,height:900},hasTouch:true,
    reducedMotion:width<500?'reduce':'no-preference',colorScheme:width<500?'dark':'light'});
  page.setDefaultTimeout(6200);
  const errors=[],calls=[],actor=randomUUID();
  page.on('pageerror',error=>errors.push(error.message));
  const records=[
    [0,'مفروشات','معتز','إِدَارَة الـمبيعات',true,7,7],
    [1,'مفروشات','Élise','Pending review',false,5,9],
    [0,'مفروشات','Rima','Photo upload',false,2,3],
    [null,'Legacy','Samir','Earlier case',true,1,1],
    [0,'مفروشات','Omar','Confidential detail',true,0,1]
  ].map(([i,companyName,authorName,text,unread,created,updated])=>({
    id:randomUUID(),workspaceId:companies[i]?.id,companyName,authorName,text,unread,
    createdAt:new Date(1700000000000+created*86400000).toISOString(),updatedAt:new Date(1700000000000+updated*86400000).toISOString()
  }));
  await start(page,lang,async(data,route)=>{
    if(!data.action.startsWith('platform.support.'))return false;
    calls.push(data);
    if(data.action==='platform.support.list'){
      const cases=data.cursor?records.slice(3):records.slice(0,4);
      await route.fulfill({json:{ok:true,cases,nextCursor:data.cursor?null:records[3].id,unreadCases:3}});
    }else{
      const record=records.find(row=>row.id===data.caseId);
      await route.fulfill({json:{ok:true,case:wrongWorkspace?{...record,workspaceId:companies[2].id}:record,messages:[]}});
    }
    return true;
  },actor);
  await page.evaluate(()=>location.hash='support');
  const rows=page.locator('.platform-support-row');
  await rows.first().waitFor();
  await layout(page);
  return {page,calls,actor,rows,errors,records};
}

for(const [engine,width,lang] of [[webkit,390,'ar'],[chromium,320,'fr'],[chromium,1366,'en'],[chromium,820,'tr'],[chromium,360,'ru']]){
  test('support filters use loaded previews and workspace IDs, '+engine.name()+' '+lang,async t=>{
    const {page,calls,rows,errors,records}=await setup(t,engine,width,lang);
    const tools=page.locator('.ps-tools'),search=tools.locator('input'),company=tools.locator('select').first(),order=tools.locator('select').last();
    const authors=()=>rows.locator('span').allTextContents(),initial=calls.length;
    const unread=tools.locator('[data-filter=unread]'),read=tools.locator('[data-filter=read]');
    assert.equal(await rows.count(),4);
    assert.deepEqual(await tools.locator('.ps-fields [data-ma-icon]').evaluateAll(labels=>labels.map(label=>label.dataset.maIcon)),['search','companies','filter']);
    assert.equal(await unread.getAttribute('data-ma-icon'),'mail');
    assert.equal(await read.getAttribute('data-ma-icon'),'check');
    assert.match(await read.evaluate(el=>getComputedStyle(el,'::before').backgroundImage),/data:image\/svg/);
    const motion=await tools.locator('[data-filter=all]').evaluate(el=>getComputedStyle(el,'::before').animationName);
    if(width<500)assert.equal(motion,'none');
    else assert.notEqual(motion,'none');
    assert.equal(await rows.first().locator('small').getAttribute('data-ma-icon'),'mail');
    assert.equal(await rows.locator('p[data-ma-icon]').count(),0);
    assert.equal(await tools.locator('bdi').textContent(),(4).toLocaleString(lang)+' / '+(4).toLocaleString(lang));
    assert.ok((await unread.innerText()).includes((2).toLocaleString(lang)));
    await search.fill('ادارة المبيعات');
    assert.deepEqual(await authors(),['معتز']);
    await search.fill('elise');
    assert.deepEqual(await authors(),['Élise']);
    await search.fill('مفروشات');assert.equal(await rows.count(),3);
    await search.fill('');
    await order.selectOption('activity');assert.equal((await authors())[0],'Élise');
    await order.selectOption('oldest');assert.equal((await authors())[0],'Samir');
    await company.selectOption('name:Legacy');assert.deepEqual(await authors(),['Samir']);
    await company.selectOption('id:'+companies[0].id);
    assert.deepEqual(await authors(),['Rima','معتز']);
    assert.ok((await unread.innerText()).includes((1).toLocaleString(lang)));
    await read.tap();assert.deepEqual(await authors(),['Rima']);
    await unread.tap();assert.deepEqual(await authors(),['معتز']);
    await search.fill('confidential');assert.equal(await rows.count(),0);
    assert.equal(calls.length,initial);
    await page.getByRole('button',{name:{ar:'عرض المزيد',fr:'Afficher plus',en:'Show more',tr:'Daha fazla',ru:'Показать ещё'}[lang],exact:true}).tap();
    await rows.first().waitFor();
    assert.equal(calls.at(-1).cursor,records[3].id);assert.deepEqual(await authors(),['Omar']);
    assert.equal(await tools.locator('bdi').textContent(),(1).toLocaleString(lang)+' / '+(5).toLocaleString(lang));
    await tools.locator('.ps-actions').last().locator('button').first().tap();
    assert.equal(await rows.count(),5);
    assert.equal(await search.inputValue(),'');
    await layout(page);assert.deepEqual(errors,[]);
  });
}

test('quick replies are explicit, founder-local, editable, non-sending and safe on storage errors',async t=>{
  const {page,calls,rows,actor,errors}=await setup(t,chromium,320,'en');
  const key='wow.platform.support-templates.v1:'+actor;
  const stored=()=>page.evaluate(key=>localStorage.getItem(key),key);
  const button=name=>page.getByRole('button',{name,exact:true});
  const draft=page.getByLabel('Write a reply'),name=page.getByLabel('Template name'),text=page.getByLabel('Template text');
  await rows.first().tap();
  await draft.fill('private draft');
  assert.equal(await button('Send reply').getAttribute('data-ma-icon'),'send');
  assert.equal(await page.locator('.ps-templates summary').getAttribute('data-ma-icon'),'lightning');
  assert.equal(await page.getByRole('heading',{name:'مفروشات · '+companies[0].id.slice(0,8)}).count(),1);
  await page.locator('.ps-templates summary').press('Enter');
  await button('New template').tap();assert.equal(await text.inputValue(),'');
  assert.equal(await button('Save on device').getAttribute('data-ma-icon'),'save');
  await name.fill('Greeting');await text.fill('Hello');
  assert.equal(await stored(),null);
  await button('Save on device').tap();
  assert.deepEqual(JSON.parse(await stored()),[{name:'Greeting',text:'Hello'}]);
  assert.equal(await page.locator('.ps-templates [role=status]').getAttribute('data-ma-icon'),'check');
  assert.equal(await page.locator('.ps-preview').getAttribute('data-ma-icon'),null);
  assert.equal(await draft.inputValue(),'private draft');
  await button('New template').tap();await name.fill('greeting');await text.fill('duplicate');
  await button('Save on device').tap();
  assert.match(await page.locator('.ps-templates [role=status]').innerText(),/different template/);
  await button('Cancel').tap();
  await button('Edit').tap();await text.fill('Welcome');await button('Save on device').tap();
  await button('Append to reply').tap();assert.equal(await draft.inputValue(),'private draft\nWelcome');
  await page.locator('.ps-draft summary').tap();
  assert.equal(await page.locator('.ps-draft p').textContent(),'private draft\nWelcome');
  await draft.fill('z'.repeat(2999));await button('Append to reply').tap();assert.equal((await draft.inputValue()).length,2999);
  assert.match(await page.locator('.ps-templates [role=status]').innerText(),/3,000/);
  await button('Back to inbox').tap();await rows.nth(1).tap();await page.locator('.ps-templates summary').tap();
  assert.equal(await page.locator('.ps-preview').innerText(),'Welcome');
  assert.equal(await draft.inputValue(),'');
  await button('Delete').tap();await button('Cancel').tap();assert.ok(await stored());
  await button('Delete').tap();await button('Confirm deletion').tap();assert.equal(await stored(),null);
  await page.evaluate(key=>{localStorage.setItem(key+'-other','[{"name":"Private","text":"Other administrator"}]');},key);
  await button('Back to inbox').tap();await rows.first().tap();await page.locator('.ps-templates summary').tap();
  assert.equal(await page.locator('.ps-choices select').isVisible(),false);
  await button('New template').tap();await name.fill('test');await text.fill('hello');
  await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('quota');};});
  await button('Save on device').tap();
  assert.match(await page.locator('.ps-templates [role=status]').innerText(),/Cannot access/);
  assert.equal(await page.locator('.ps-templates [role=status]').getAttribute('data-ma-icon'),'warning');
  assert.equal(await text.inputValue(),'hello');assert.equal(await stored(),null);
  assert.ok(calls.every(c=>c.action!=='platform.support.reply'));
  await layout(page);assert.deepEqual(errors,[]);
});

test('stale or damaged template storage is not overwritten and leaves reply available',async t=>{
  const {page,rows,actor,errors}=await setup(t,webkit,820,'en');
  const key='wow.platform.support-templates.v1:'+actor;
  const button=name=>page.getByRole('button',{name,exact:true});
  const editor=page.locator('.ps-templates');
  await rows.first().tap();await editor.locator('summary').tap();
  await button('New template').tap();
  await page.getByLabel('Template name').fill('Draft');
  await page.getByLabel('Template text').fill('Welcome');
  await page.evaluate(key=>localStorage.setItem(key,'broken'),key);
  await button('Save on device').tap();
  assert.match(await editor.innerText(),/Templates changed/);
  await button('Back to inbox').tap();await rows.first().tap();await editor.locator('summary').tap();
  assert.match(await editor.innerText(),/Cannot access templates/);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),'broken');
  await page.getByLabel('Write a reply').fill('manual');
  assert.equal(await button('Send reply').isEnabled(),true);
  assert.deepEqual(errors,[]);
});
test('a case from a different company cannot open a reply form even if the name and reference match',async t=>{
  const {page,rows,errors}=await setup(t,chromium,390,'en',true);
  await rows.first().tap();
  await page.locator('.platform-support button').filter({hasText:/refresh|retry/i}).last().waitFor();
  assert.equal(await page.locator('.platform-support textarea').count(),0);
  assert.deepEqual(errors,[]);
});

test('session priority queue and Unicode preview remain local and preserve company scope',async t=>{
  const {page,calls,rows,errors}=await setup(t,webkit,390,'en');
  const stars=page.locator('.ps-star'),queue=page.locator('[data-filter=priority]');
  const initial=calls.length;
  await stars.first().tap();await stars.nth(1).tap();
  assert.match(await queue.textContent(),/2$/);
  await queue.tap();assert.equal(await rows.count(),2);
  await page.locator('.ps-fields select').first().selectOption('id:'+companies[0].id);
  assert.equal(await rows.count(),1);assert.match(await rows.first().textContent(),/معتز/);
  await stars.first().tap();assert.equal(await rows.count(),0);
  await page.locator('.ps-fields select').first().selectOption('');
  assert.equal(await rows.count(),1);assert.match(await rows.first().textContent(),/Élise/);
  assert.equal(calls.length,initial);
  await rows.first().tap();
  const draft=page.getByLabel('Write a reply'),preview=page.locator('.ps-draft');
  await draft.fill('   Hi 🌟\nمرحبا   ');await preview.locator('summary').press('Enter');
  assert.equal(await preview.locator('p').textContent(),'Hi 🌟\nمرحبا');
  assert.match(await preview.locator('summary').textContent(),/10$/);
  await draft.fill('x'.repeat(3000));
  assert.equal((await preview.locator('p').textContent()).length,3000);
  assert.match(await page.locator('.ps-near-limit').textContent(),/0 \/ 3,000/);
  await layout(page);
  assert.equal(calls.some(c=>c.action==='platform.support.reply'),false);
  await page.getByRole('button',{name:'Back to inbox'}).tap();await rows.first().waitFor();
  assert.equal(await rows.count(),1);assert.equal(await stars.first().getAttribute('aria-pressed'),'true');
  assert.deepEqual(errors,[]);
});
