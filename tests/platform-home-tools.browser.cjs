'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs');

async function fixture(t,engine,width,lang,reducedMotion='reduce'){
  const browser=await engine.launch();t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width,height:850},hasTouch:true,serviceWorkers:'block',reducedMotion,colorScheme:'dark'});
  const errors=[],id=randomUUID();
  async function open(user=id){
    const page=await context.newPage();
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(5500);
    if(reducedMotion==='no-preference')await page.clock.install();
    const shot=await start(page,lang,undefined,user);
    const get=selector=>page.locator(selector),dialog=get('.sh-customize');
    await get('.sh-profile').waitFor();await layout(page);
    const screenshot=async key=>{if(process.env.ADMIN_PREVIEW)await shot('home-tools-'+width+'-'+key);};
    return {page,get,dialog,screenshot,first:()=>get('.sh-home>[data-home-card]').first().getAttribute('data-home-card'),
      edit:async()=>{await get('.sh-edit').tap();await dialog.waitFor();},
      save:async()=>{await dialog.locator('.ac-primary').tap();await dialog.waitFor({state:'hidden'});},
      switchTo:name=>get('.sh-profile').selectOption(name)};
  }
  return {id,errors,open};
}

for(const [engine,width,lang] of [[webkit,390,'ar'],[chromium,1366,'en'],[chromium,320,'fr']]){
  test('independent admin layouts, preview, cancel and persistent undo '+lang,async t=>{
    const {id,errors,open}=await fixture(t,engine,width,lang);
    const {page,get,edit,save,switchTo,first,screenshot}=await open();
    assert.equal(await get('.sh-profile').inputValue(),'daily');
    await edit();
    const preview=get('.sh-preview');
    for(const preset of ['subscriptions','service','operations']){
      await get('.sh-preset').selectOption(preset);
      assert.ok(await preview.isVisible());assert.ok(await preview.locator('span').count()>=4);
      assert.equal(await first(),'welcome');await layout(page);
    }
    await screenshot('preset');await page.keyboard.press('Escape');
    assert.equal(await first(),'welcome');
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),'wf.platform.home.v1.'+id),null);
    await edit();await get('.sh-preset').selectOption('subscriptions');await save();
    assert.equal(await first(),'follow');
    await switchTo('monitor');
    assert.equal(await first(),'welcome');assert.equal(await get('[data-home-card=follow]').isVisible(),false);
    await edit();await get('.sh-preset').selectOption('service');await save();
    assert.equal(await first(),'metrics');
    await switchTo('daily');assert.equal(await first(),'follow');
    await switchTo('monitor');assert.equal(await first(),'metrics');
    const saved=await page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('wf.platform.home.')));
    assert.ok(saved.length>=5);assert.ok(saved.every(([k])=>k.endsWith(id)));
    for(const c of companies){
      assert.ok(!JSON.stringify(saved).includes(c.name));assert.ok(!JSON.stringify(saved).includes(c.id));
    }
    await page.close();
    const other=await open(randomUUID());assert.equal(await other.first(),'welcome');
    assert.equal(await other.get('.sh-profile').inputValue(),'daily');await other.page.close();
    const again=await open();
    assert.equal(await again.get('.sh-profile').inputValue(),'monitor');assert.equal(await again.first(),'metrics');
    await again.edit();await again.get('.sh-undo').tap();assert.equal(await again.first(),'welcome');
    await again.edit();assert.equal(await again.get('.sh-undo').isVisible(),false);await again.page.keyboard.press('Escape');
    await again.switchTo('daily');assert.equal(await again.first(),'follow');
    await again.edit();await again.get('.sh-undo').tap();assert.equal(await again.first(),'welcome');
    assert.deepEqual(errors,[]);
  });
}
test('RTL grip drag by touch, pointer cancellation, desktop drag and keyboard reorder',async t=>{
  const {open,errors}=await fixture(t,chromium,390,'ar');
  const {page,get,edit,save,first}=await open();
  await edit();
  const cdp=await page.context().newCDPSession(page);
  const grips=get('.sh-grip'),order=()=>get('.sh-row').evaluateAll(nodes=>nodes.map(n=>n.dataset.card));
  const at=async i=>{const r=await grips.nth(i).boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2};};
  const dispatch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[p]:[]});
  for(const end of ['touchCancel','touchEnd']){
    await dispatch('touchStart',await at(0));await dispatch('touchMove',await at(2));
    await get('.sh-drop').waitFor();await dispatch(end);
    await get('.sh-drop').waitFor({state:'detached'});
    assert.equal((await order())[0],end==='touchCancel'?'welcome':'metrics');
  }
  await save();assert.equal(await first(),'metrics');
  await page.setViewportSize({width:1366,height:940});await edit();
  const from=await at(2),to=await at(0);
  await page.mouse.move(from.x,from.y);await page.mouse.down();
  await page.mouse.move(to.x,to.y,{steps:5});await page.mouse.up();
  assert.equal((await order())[0],'welcome');
  await grips.first().press('ArrowDown');assert.equal((await order())[0],'metrics');
  await save();assert.equal(await first(),'metrics');assert.deepEqual(errors,[]);
});

test('slide selection, pause across reloads, timing and live reduced motion',async t=>{
  const {open,errors}=await fixture(t,chromium,390,'ar','no-preference');
  const {page,edit,save,get,screenshot}=await open();
  await get('.sh-dot[data-slide=follow]').waitFor();await edit();
  await get('.sh-tab').last().tap();
  for(const input of await get('.sh-include input').all())await input.uncheck();
  await get('.sh-customize .ac-primary').tap();assert.equal(await get('.sh-error').isVisible(),true);
  for(const key of ['support','server'])await get('.sh-include input[value='+key+']').check();
  await get('.sh-speed').selectOption('5000');await screenshot('rotation');await save();
  const keys=()=>get('.sh-dot').evaluateAll(ns=>ns.map(n=>n.dataset.slide));
  assert.deepEqual(await keys(),['support','server']);
  const active=()=>get('.sh-dot[aria-pressed=true]').getAttribute('data-slide');
  assert.equal(await active(),'support');
  await page.clock.fastForward(5100);assert.equal(await active(),'server');
  await get('.sh-pause').tap();await page.clock.fastForward(11000);assert.equal(await active(),'server');
  await page.close();
  const again=await open();
  assert.equal(await again.get('.sh-pause').textContent(),'▶');
  await again.edit();await again.get('.sh-tab').last().tap();
  assert.equal(await again.get('.sh-auto').isChecked(),false);
  assert.equal(await again.get('.sh-speed').inputValue(),'5000');
  await again.get('.sh-auto').check();await again.save();
  assert.equal(await again.get('.sh-pause').textContent(),'Ⅱ');
  await again.page.emulateMedia({reducedMotion:'reduce'});
  await again.page.waitForFunction(()=>document.querySelector('.sh-pause').textContent==='▶');
  await again.edit();await again.get('.sh-row[data-card=follow] input').uncheck();
  await again.get('.sh-tab').last().tap();
  for(const key of ['support','server'])await again.get('.sh-include input[value='+key+']').uncheck();
  await again.get('.sh-include input[value=follow]').check();await again.save();
  assert.equal(await again.get('.sh-dot').count(),1);
  assert.equal(await again.get('.sh-dot').getAttribute('data-slide'),'all');
  assert.equal(await again.get('.sh-pause').isVisible(),false);
  assert.deepEqual(errors,[]);
});

test('unavailable storage does not apply an unsaved profile or partial layout',async t=>{
  const {open,errors}=await fixture(t,chromium,820,'tr');
  const {page,get,first,edit,switchTo}=await open();
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k.startsWith('wf.platform.home.')&&!k.includes('options'))throw new Error('Storage full');
      return set.call(this,k,v);
    };
  });
  await switchTo('monitor');assert.equal(await get('.sh-profile').inputValue(),'daily');
  assert.equal(await get('.sh-storage-error').isVisible(),true);
  await edit();await get('.sh-preset').selectOption('service');await get('.sh-customize .ac-primary').tap();
  assert.equal(await get('.sh-error').isVisible(),true);assert.equal(await first(),'welcome');
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('wf.platform.home.'))),false);
  assert.deepEqual(errors,[]);
});

test('invalid stored card names, history and slide settings are not trusted or copied into saved layouts',async t=>{
  const {open,errors,id}=await fixture(t,chromium,420,'ru');
  const original=await open();
  await original.page.evaluate(id=>{
    const base='wf.platform.home.';
    localStorage.setItem(base+'active.v1.'+id,JSON.stringify('not-a-profile'));
    localStorage.setItem(base+'v1.'+id,JSON.stringify({version:1,order:['apps','fake','apps'],hidden:['fake'],sizes:{apps:'huge'}}));
    localStorage.setItem(base+'daily.options.v1.'+id,JSON.stringify({delay:-8,slides:['fake'],auto:'fake',previous:{layout:{version:1,order:['fake']}}}));
  },id);
  await original.page.close();
  const {get,page,edit,save,first}=await open();
  assert.equal(await get('.sh-profile').inputValue(),'daily');
  assert.equal(await first(),'apps');
  assert.equal(await get('[data-home-card=apps]').count(),1);
  assert.equal(await get('[data-home-card=apps]').getAttribute('data-home-size'),'normal');
  await get('.sh-dot[data-slide=follow]').waitFor();await edit();await get('.sh-tab').last().tap();
  assert.equal(await get('.sh-speed').inputValue(),'9500');
  assert.equal(await get('.sh-include input:checked').count(),5);
  await get('.sh-speed').selectOption('15000');await save();
  const options=await page.evaluate(id=>localStorage.getItem('wf.platform.home.daily.options.v1.'+id),id);
  assert.equal(options.includes('fake'),false);assert.equal(JSON.parse(options).delay,15000);
  assert.deepEqual(errors,[]);
});
