'use strict';
const {test} = require('node:test'), assert = require('node:assert/strict');
const {browser,fixture,origin,workspace} = require('./device-tools-fixture.cjs');
const trigger = '[data-wf-install-guide]', dialog = '#wfInstallGuide';

test('device guidance and the existing install icon are correct across manual paths',async t => {
  const b = await browser(t);
  const examples = [
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) AppleWebKit Safari','iPhone',0,'iPhone','Open as Web App'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X) Version/18.0 Safari/605','MacIntel',5,'iPad','Open as Web App'],
    ['Mozilla/5.0 (Android 15) Firefox/143','Linux armv8l',5,'Android','Add to Home screen'],
    ['Mozilla/5.0 (Linux; Android) Chrome/140 Safari/537','Linux armv8l',5,'Android','Add to Home screen'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X) Version/18.0 Safari/605','MacIntel',0,'Computer','Add to Dock'],
    ['Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537 Edg/140','Win32',0,'Computer','Install this site as an app'],
    ['Unknown desktop','Linux',0,'Computer','address bar']
  ];
  for (const [ua,platform,touch,label,step] of examples) {
    const page = await fixture(b,{ua,platform,touch}); await page.locator(trigger).click();
    const d = page.locator(dialog);
    assert.equal(await d.locator('.wf-device-badge').innerText(),label);
    assert((await d.locator('ol').innerText()).includes(step));
    assert.equal(await d.locator('img').getAttribute('src'),origin+'/apple-touch-icon.png');
    assert.equal(await d.evaluate(n => n.closest('#wfAccountLock')?.id),'wfAccountLock');
    assert.equal(await d.evaluate(n => n.scrollWidth <= n.clientWidth),true);
    assert.equal(await d.locator('.wf-device-primary').isVisible(),false);
    await page.keyboard.press('Escape'); assert.equal(await d.count(),0);
    assert.equal(await page.locator(trigger).evaluate(n=>document.activeElement===n),true);
    await page.close();
  }
});
test('each supported language updates the trigger, heading and steps',async t => {
  const b = await browser(t), page = await fixture(b,{ua:'iPhone'});
  for (const [lang,title] of [['ar','إضافة كتطبيق'],['en','Add as an app'],['tr','Uygulama olarak ekle'],['fr','Ajouter comme application'],['ru','Добавить как приложение']]) {
    await page.evaluate(lang=>document.documentElement.lang=lang,lang);
    await page.getByRole('button',{name:title}).click();
    const d = page.locator(dialog); assert.equal(await d.locator('h2').innerText(),title);
    assert.equal(await d.getAttribute('dir'),lang==='ar'?'rtl':'ltr'); assert.equal(await d.locator('li').count(),3);
    await d.locator('.wf-device-close').click();
  }
});
test('one prompt per gesture; cancellation, a fresh prompt, and actual install events have distinct UI',async t => {
  const page = await fixture(await browser(t));
  const fire = result => page.evaluate(outcome => {
    const event = new Event('beforeinstallprompt',{cancelable:true});
    event.prompt = () => { window.promptCount=(window.promptCount||0)+1; return Promise.resolve({outcome}); };
    dispatchEvent(event);
  },result);
  await fire('dismissed'); await page.locator(trigger).click();
  const d = page.locator(dialog), action = d.locator('.wf-device-primary');
  await action.click(); await d.getByText(/window was closed/).waitFor();
  assert.equal(await action.isVisible(),false); assert.equal(await d.locator('ol').isVisible(),true);
  assert.equal(await page.evaluate(()=>window.promptCount),1);
  await fire('accepted'); await action.click(); await d.getByText('The device accepted your install request.').waitFor();
  assert.equal(await page.locator(trigger).evaluate(n=>n.hidden),false);
  await fire('dismissed'); await action.click();
  await d.getByText(/window was closed/).waitFor();
  await page.evaluate(()=>dispatchEvent(new Event('appinstalled')));
  await d.getByText('Installed on this device.').waitFor(); assert.equal(await page.locator(trigger).isVisible(),false);
  assert.equal(await page.evaluate(()=>window.promptCount),3);
});
test('standalone, malformed invitations and incorrect company manifests never offer the wrong app',async t => {
  const b = await browser(t);
  for (const options of [{standalone:true},{url:'/platform/?setup=oops'}]) {
    const page = await fixture(b,options); assert.equal(await page.locator(trigger).isVisible(),false); await page.close();
  }
  let manifest = {id:origin+'/platform/',start_url:origin+'/platform/'};
  const page = await fixture(b,{ua:'iPhone',url:'/platform/?setup='+workspace,manifest:()=>manifest});
  await page.getByRole('button',{name:'Install company app'}).click();
  const d = page.locator(dialog);
  await d.getByText(/Could not verify/).waitFor();
  assert.equal(await d.locator('ol').isVisible(),false);
  const app = origin+'/?wf-cloud=employee&workspace='+workspace;
  manifest = {id:app,start_url:app};
  await d.getByRole('button',{name:'Try again'}).click(); await d.getByText(/Turn on Open as Web App/).waitFor();
  assert.equal(await d.locator('.wf-install-identity strong').innerText(),'Mark Robot');
  await page.evaluate(()=>wfInstallIdentity.apply({appIdentity:{version:1,name:'Device-only Name'}}));
  assert.equal(await page.locator('meta[name="apple-mobile-web-app-title"]').getAttribute('content'),'Mark Robot');
});

test('Mark Android hides redundant installation while the browser and unrelated hosts keep the option',async t=>{
  const b=await browser(t);
  for(const [suffix,installed] of [[' MarkRobotAndroid/0.6.44',true],['',false],[' MarkRobotAndroid/0.6.44 WowChatAndroid/1',false]]){
    const p=await fixture(b,{ua:'Mozilla/5.0 (Linux; Android 15) Chrome/133.0 Mobile Safari/537.36'+suffix,
      setup:()=>{window.WFWorkspaceUI='mark';}});
    assert.equal(await p.evaluate(()=>wfInstallIdentity.status().installed),installed);
    assert.equal(await p.locator(trigger).isVisible(),!installed);
    await p.close();
  }
});

test('Android chat keeps the current APK when offline or served an older manifest and accepts newer builds',async t=>{
  const meta=require('../wow-chat-updates/current.json');
  const b=await browser(t);
  const page=await fixture(b,{ua:'Mozilla/5.0 (Linux; Android 15) Chrome/133.0 Mobile Safari/537.36',
    setup:()=>{window.WFMarkChatApp=true;}});
  for(const delta of [0,-1,1]){
    const url=origin+'/wow-chat-updates/current.json';
    await page.route(url,route=>delta===0?route.abort():route.fulfill({json:{...meta,
      versionCode:meta.versionCode+delta,versionName:delta>0?'9.9.9':'1.0.1'}}),{times:1});
    const complete=page.waitForEvent(delta===0?'requestfailed':'requestfinished',{predicate:r=>r.url()===url,timeout:4000});
    await page.locator(trigger).click();
    await complete;
    const link=page.locator(dialog+' a[download]');
    const expected='/wow-chat-updates/releases/wow-chat-'+(meta.versionCode+Math.max(0,delta))+'.apk';
    if(delta>0)await page.waitForFunction(href=>document.querySelector('#wfInstallGuide a[download]')?.pathname===href,expected,{timeout:4000});
    assert.equal(await link.getAttribute('href'),expected);
    assert.equal(await link.getAttribute('download'),'WOW-CHAT-'+(delta>0?'9.9.9':meta.versionName)+'.apk');
    await page.keyboard.press('Escape');
    await page.locator(dialog).waitFor({state:'hidden'});
  }
});
