'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs');

async function mount(t,engine,width,language,respond){
  const browser=await engine.launch({executablePath:engine===chromium?process.env.CHROMIUM_PATH||undefined:undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:650},isMobile:true,hasTouch:true,serviceWorkers:'block',
    reducedMotion:language==='ar'?'reduce':'no-preference',colorScheme:language==='ar'?'dark':'light'});
  page.setDefaultTimeout(5500);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await start(page,language,async(body,route)=>{
    const data=respond(body);
    if(!data)return false;
    await route.fulfill({json:{ok:true,...data}});return true;
  });
  t.after(()=>assert.deepEqual(errors,[]));
  return page;
}

for(const [engine,width,language] of [[chromium,320,'ar'],[webkit,390,'en']]){
  test('announcement drafts follow the selected recipient and language, '+engine.name(),async t=>{
    const send=[],preview=[];
    let inSupport=false;
    const page=await mount(t,engine,width,language,body=>{
      if(inSupport&&body.action==='platform.company.list'){
        return {companies:companies.slice(0,2).map(item=>({...item,name:'Showroom'})),total:2};
      }
      if(body.action==='platform.announcement.preview'){preview.push(body);return {recipients:2,confirmation:'b'.repeat(64)};}
      if(body.action==='platform.announcement.send'){send.push(body);return send.length===1?{}:{recipients:2,pushJobs:1};}
    });
    inSupport=true;
    await page.evaluate(()=>location.hash='support');
    const form=page.locator('.platform-announcement-form');
    await form.locator('..').locator('summary').tap();
    const scope=form.locator('select').nth(0),company=form.locator('select').nth(1),writing=form.locator('select').nth(2);
    const message=form.locator('textarea'),title=form.locator('input:not([type])'),push=form.locator('input[type=checkbox]');
    await scope.selectOption('company');
    assert.equal(await message.isDisabled(),true);
    await company.selectOption(companies[0].id);
    assert.deepEqual(await company.locator('option').allTextContents().then(items=>items.slice(1)),
      companies.slice(0,2).map(item=>'Showroom · '+item.id.slice(0,8)));
    await title.fill('A');await message.fill('Private draft A');await push.check();
    await company.selectOption(companies[1].id);
    assert.equal(await message.inputValue(),'');assert.equal(await push.isChecked(),false);
    await title.fill('B');await message.fill('Private draft B');
    await scope.selectOption('all');
    assert.equal(await message.inputValue(),'');
    await scope.selectOption('company');assert.equal(await message.inputValue(),'Private draft B');
    await company.selectOption(companies[0].id);
    assert.equal(await message.inputValue(),'Private draft A');assert.equal(await push.isChecked(),true);
    for(const lang of ['ar','tr','fr','ru','en']){
      await writing.selectOption(lang);
      const flag=form.locator('.announcement-draft-state .wf-flag');
      assert.equal(await flag.count(),1);
      assert.equal(await message.getAttribute('lang'),lang);
      if(lang!==language)assert.equal(await message.inputValue(),'');
      await layout(page);
    }
    await writing.selectOption(language);
    assert.equal(await message.inputValue(),'Private draft A');
    const submit=form.locator('[type=submit]'),actions=form.locator('.platform-announcement-review button');
    await submit.tap();await actions.first().tap();
    assert.equal(send.length,0);assert.equal(await message.inputValue(),'Private draft A');
    await submit.tap();
    await form.locator('.platform-announcement-review .wf-flag').waitFor();
    assert.equal(await form.locator('.platform-announcement-review').getByText('Showroom · '+companies[0].id.slice(0,8)).count(),1);
    await actions.last().tap();
    await form.locator('p[role=status]').filter({hasText:language==='ar'?'تعذّر':'could not'}).waitFor();
    assert.equal(send.length,1);assert.equal(await message.inputValue(),'Private draft A');
    await actions.last().tap();await submit.waitFor();
    assert.equal(send.length,2);assert.equal(preview.length,2);assert.deepEqual(send[0],send[1]);
    assert.equal(send[0].workspaceId,companies[0].id);
    assert.equal(send[0].text,'Private draft A');assert.equal(send[0].push,true);
    assert.equal(await scope.inputValue(),'company');assert.equal(await company.inputValue(),companies[0].id);
    assert.equal(await message.inputValue(),'');assert.equal(await push.isChecked(),false);
    await company.selectOption(companies[1].id);assert.equal(await message.inputValue(),'Private draft B');
    await layout(page);
  });

  test('empty plans can be reloaded without closing the creation form, '+engine.name(),async t=>{
    let hasPlan=false;
    const page=await mount(t,engine,width,language,body=>{
      if(body.action==='platform.plans.list')return {plans:hasPlan?[{id:'mock',name:'Plan A',durationDays:30,version:1,price:15,currency:'USD'}]:[]};
    });
    await page.evaluate(()=>location.hash='companies');
    const section=page.locator('details.platform-create-panel').filter({has:page.locator('.platform-create-plan')});
    if(!await section.evaluate(el=>el.open))await section.locator('summary').tap();
    const company=section.locator('input').first(),mode=section.locator('select').first(),box=section.locator('.platform-create-plan');
    await company.fill('Example showroom');await mode.selectOption('paid');
    await box.getByRole('status').first().filter({hasText:language==='ar'?'لا توجد باقات':'No saved plans'}).waitFor();
    const retry=box.locator('button');
    assert.equal(await retry.isVisible(),true);
    hasPlan=true;await retry.tap();
    await box.locator('select').selectOption('mock');
    assert.equal(await box.locator('input').inputValue(),'30');
    await mode.selectOption('trial');assert.equal(await box.locator('input').inputValue(),'7');
    assert.equal(await company.inputValue(),'Example showroom');
    assert.equal(await box.locator('output > div').count(),3);await layout(page);
  });
}
