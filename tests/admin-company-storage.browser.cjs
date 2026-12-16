'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs');

async function open(t,engine,lang,width,height,initial={}){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height},isMobile:width<800,hasTouch:true,
    colorScheme:['ru','fr'].includes(lang)?'dark':'light',reducedMotion:lang==='ar'?'reduce':'no-preference',serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const id=companies[0].id,writes=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  let policy={version:4,planStorageBytes:5e9,storageBytes:null,...initial};
  const api={mode:'ok',writes};
  await start(page,lang,async(b,r)=>{
    if(!['platform.limits.get','platform.limits.set'].includes(b.action))return false;
    if(b.action==='platform.limits.set'){
      writes.push(b);
      if(api.mode==='conflict'){await r.fulfill({status:409,json:{ok:false,error:{code:'CONFLICT'}}});return true;}
      if(api.mode==='denied'){await r.fulfill({status:403,json:{ok:false,error:{code:'ACCESS_DENIED'}}});return true;}
      policy={...b.storageControls,version:policy.version+1};
      if(api.mode==='lost'){await r.abort();return true;}
    }
    if(api.mode==='noRead'){await r.fulfill({status:403,json:{ok:false,error:{code:'ACCESS_DENIED'}}});return true;}
    await r.fulfill({json:{ok:true,workspaceId:api.mode==='wrong'?companies[2].id:b.workspaceId,
      usedBytes:3680000000,effectiveStorageBytes:policy.storageBytes??policy.planStorageBytes,
      storageControls:api.mode==='old'?undefined:policy,planId:null,usedUsers:1,usedDevices:0,
      callControls:{version:1,enabled:true,voiceMinutes:null,videoMinutes:null}}});return true;
  });
  await page.evaluate(id=>location.hash='company/'+id+'/usage',id);
  const card=page.locator('.company-storage'),toggle=card.locator('.storage-toggle'),submit=card.locator('[type=submit]');
  await toggle.waitFor();
  return {api,id,page,card,toggle,submit,amount:card.locator('input[type=text]'),unit:card.locator('select'),
    confirm:card.getByRole('checkbox'),stats:card.locator('.storage-stats bdi'),reload:page.locator('.platform-company-usage>header button')};
}

for(const [engine,lang,width,height,title] of [
  [chromium,'ar',320,640,'مساحة الشركة'],[webkit,'ru',390,844,'Хранилище компании'],
  [chromium,'tr',820,1180,'Şirket depolaması'],[webkit,'fr',740,360,'Stockage de la société'],[chromium,'en',1440,900,'Company storage']
])test('Company storage · '+engine.name()+' '+lang+' · presets, no-deletion confirmation, restore',async t=>{
  const {page,api,id,toggle,submit,card,confirm,stats}=await open(t,engine,lang,width,height);
  assert.equal(await card.locator('h4').textContent(),title);
  assert.equal(await page.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
  if(lang==='en')assert.deepEqual(await stats.allTextContents(),['3.68 GB','5 GB','1.32 GB']);
  await toggle.tap();await card.locator('.storage-preset').first().tap();
  await layout(page);assert.equal(await submit.isDisabled(),true);
  assert.equal(await card.locator('form .storage-alert').isVisible(),true);
  if(lang==='ar')assert.match(await card.locator('form .storage-alert').innerText(),/لن تُحذف أي ملفات/);
  assert.deepEqual(await card.evaluate(c=>[...c.querySelectorAll('input[type=text],select,button')].filter(n=>n.getBoundingClientRect().height<43||n.scrollWidth>n.clientWidth+1).map(n=>n.outerHTML)),[]);
  await confirm.check();await card.locator('.storage-preset').nth(1).tap();
  await card.locator('.storage-preset').first().tap();assert.equal(await confirm.isChecked(),false);
  assert.equal(api.writes.length,0);
  await confirm.check();await submit.tap();await card.locator('form').waitFor({state:'hidden'});
  assert.deepEqual(api.writes,[{action:'platform.limits.set',workspaceId:id,storageControls:{version:4,planStorageBytes:5e9,storageBytes:1e9}}]);
  assert.equal(await card.locator('.storage-rail').getAttribute('data-full'),'true');
  if(lang==='en')assert.deepEqual(await stats.allTextContents(),['3.68 GB','1 GB','0 B']);
  await toggle.tap();await card.locator('.storage-reset').tap();await submit.tap();await card.locator('form').waitFor({state:'hidden'});
  assert.deepEqual(api.writes[1].storageControls,{version:5,planStorageBytes:5e9,storageBytes:null});
  assert.equal(await card.locator('.storage-rail').getAttribute('data-full'),'false');
  await layout(page);
});

test('Company storage · keyboard, localized fractions, zero, unlimited plan and independent call draft',async t=>{
  const {page,card,api,toggle,amount,unit,submit,confirm}=await open(t,chromium,'en',1200,880,{planStorageBytes:null});
  const voice=page.locator('.platform-company-call-policy input[type=number]').first();
  await voice.fill('25');
  await toggle.press('Enter');await unit.selectOption('MB');
  for(const raw of ['','-1','1e2','0.0000001','9007199254740992']){await amount.fill(raw);assert(await submit.isDisabled());}
  await amount.fill('0');await confirm.check();await toggle.click();assert.equal(api.writes.length,0);
  await toggle.press('Enter');await unit.selectOption('MB');await amount.fill('٤٢٥٠٫٢٥');await confirm.press('Space');
  await submit.press('Enter');await card.getByText('Company storage limit saved.').waitFor();
  assert.equal(api.writes[0].storageControls.storageBytes,4250250000);
  assert.equal(await voice.inputValue(),'25');
  await toggle.click();await amount.fill('0');await confirm.check();await submit.click();
  await card.locator('form').waitFor({state:'hidden'});assert.equal(api.writes[1].storageControls.storageBytes,0);
  await toggle.click();await card.locator('.storage-reset').click();assert.equal(await confirm.count(),0);
  await submit.click();await card.locator('form').waitFor({state:'hidden'});
  assert.equal(api.writes[2].storageControls.storageBytes,null);
  assert.equal(await card.locator('.storage-rail').isVisible(),false);
});

test('Company storage · conflicts, unknown receipt, lost response and authorization never replay a write',async t=>{
  const {page,card,api,toggle,submit,reload}=await open(t,chromium,'en',390,844);
  for(const [mode,expected] of [['conflict',/plan changed/],['denied',/founder/],['wrong',/unconfirmed/],['lost',/unconfirmed/]]){
    const count=api.writes.length;api.mode=mode;
    await toggle.tap();await card.locator('.storage-preset').nth(mode==='lost'?3:2).tap();await submit.tap();
    await card.getByRole('alert').waitFor();assert.match(await card.getByRole('alert').textContent(),expected);
    assert.equal(await card.locator('form').count(),0);
    api.mode='ok';await reload.tap();await toggle.waitFor();assert.equal(api.writes.length,count+1);
  }
  assert.equal(await card.locator('.storage-stats bdi').nth(1).textContent(),'50 GB');
  api.mode='old';await reload.tap();await card.getByText(/unavailable/).waitFor();
  assert.equal(await toggle.count(),0);
  api.mode='noRead';await reload.tap();await page.locator('.platform-company-usage>p').filter({hasText:/founder/}).waitFor();
  assert.equal(await page.locator('.platform-company-usage form').count(),0);
});
