'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),os=require('node:os'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const {start,layout}=require('./fixtures/admin-smart.cjs');
const {settings,attach,localWorker}=require('../tools/bilge_local/desktop.cjs');

for(const [engine,width] of [[chromium,390],[webkit,320]])test('Founder local language tools '+engine.name(),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({hasTouch:true,viewport:{width,height:844},serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  const errors=[],outside=[],api=[];
  page.on('pageerror',e=>errors.push(e.message));
  const token='private-sample-435';
  page.on('request',r=>{
    if((r.url()+(r.postData()||'')).includes(token))outside.push(r.method());
  });
  let available=false;
  const desktop=engine===chromium;
  if(desktop)await attach(page,{stop(){},async request(r){
    if(r.op==='stop')return {};
    api.push(r.op);
    if(r.op==='status')return {search:available,translation:available};
    if(r.op==='rank')return {order:[1,0]};
    if(r.op==='translate')return {text:'<b>Masa</b>'};
    throw Error('unexpected op');
  }});
  await start(page,'ar',undefined,undefined,new URL(settings).origin);
  if(desktop)assert.deepEqual(await page.evaluate(()=>WFDesktopLanguage({op:'status'})),{error:'denied'});
  await page.evaluate(()=>location.hash='#settings');
  const root=page.locator('#platform-page-settings .wf-local-language');
  const status=root.locator('p[role=status]').last(),editor=root.locator('.wll-body .wll-body');
  if(desktop)await root.locator('details[open]').waitFor();
  else await root.locator('summary').tap();
  assert(!/bilge|bİlge|بيلغه/i.test(await root.innerText()));
  await root.locator('[type=search]').fill('فاتورة');
  assert(await root.locator('li').count()>=1);
  await layout(page);
  assert.equal(await root.locator('input[type=password]').count(),0);
  if(desktop){
    await status.filter({hasText:'ملفات'}).waitFor();
    assert.deepEqual(api,['status']);
    available=true;
    await root.locator('button:visible').first().tap();
    await editor.locator('textarea:visible').fill(token);
    await editor.locator('output:not(:empty)').waitFor();
    assert.equal(await editor.locator('output').textContent(),'<b>Masa</b>');
    assert.equal(await editor.locator('b').count(),0);
    await editor.locator('select').selectOption('rank');
    await editor.locator('input').fill('masa');await editor.locator('textarea:visible').fill('A\nB');
    await editor.locator('output:not(:empty)').waitFor();
    assert.equal(await editor.locator('output').textContent(),'B\nA');
    assert.deepEqual(api,['status','status','translate','rank']);
    await root.locator('button:visible').last().tap();
    assert(!await editor.isVisible());
  }else{
    assert.match(await status.textContent(),/كمبيوتر/);
    assert.deepEqual(api,[]);
  }
  assert.deepEqual(outside,[]);
  assert(!await page.evaluate(secret=>[localStorage,sessionStorage].some(s=>JSON.stringify(s).includes(secret)),token));
  assert.deepEqual(errors,[]);
  await layout(page);
  await page.evaluate(()=>location.hash='#home');
  await root.waitFor({state:'hidden'});
  assert.equal(await root.locator('[type=search]').inputValue(),'');
});

test('Desktop profile with real offline Python engine and absent weights',async t=>{
  const empty=fs.mkdtempSync(path.join(os.tmpdir(),'wow-private-'));
  const worker=localWorker(process.env.WOW_TEST_PYTHON||'python',empty);
  t.after(()=>{worker.stop();fs.rmdirSync(empty);});
  assert.deepEqual(await worker.request({op:'status'}),{translation:false,search:false});
  const browser=await chromium.launch(process.env.WOW_TEST_EDGE?{channel:'msedge'}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({serviceWorkers:'block'});
  await attach(page,worker);await start(page,'ar',undefined,undefined,new URL(settings).origin);
  await page.evaluate(()=>location.hash='#settings');
  await page.locator('.wf-local-language details[open]').waitFor();
  await page.locator('.wf-local-language p').filter({hasText:'ملفات'}).waitFor({timeout:9000});
  assert.deepEqual(await page.evaluate(()=>WFDesktopLanguage({op:'status'})),{translation:false,search:false});
  await page.evaluate(()=>location.hash='#home');
  assert.deepEqual(await page.evaluate(()=>WFDesktopLanguage({op:'status'})),{error:'denied'});
});
