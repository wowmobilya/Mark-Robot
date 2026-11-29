'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://local-account.test';

test('a remembered local worker survives a Chromium process restart and a page reload, then signs out across tabs',async t=>{
  const profile=await fs.mkdtemp(path.join(os.tmpdir(),'mark-local-device-'));
  let context;
  t.after(async()=>{if(context)await context.close();await fs.rm(profile,{recursive:true,force:true});});
  async function launch(){
    context=await chromium.launchPersistentContext(profile,{executablePath:process.env.CHROMIUM_PATH,serviceWorkers:'block',headless:true});
    await context.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG={enabled:false};'});
      const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
      if(!file.startsWith(root+path.sep))return route.abort();
      try{return await route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
    });
    return context.pages()[0]||await context.newPage();
  }
  const ready=page=>page.waitForFunction(()=>window.WFAccountAccess&&document.documentElement.dataset.wfAccountState==='ready');
  const password='Local-Fixture-Password-282';
  let page=await launch();await page.goto(origin);await ready(page);
  await page.evaluate(async p=>{
    await WFAccountAccess.service.bootstrapOwner({name:'Owner',username:'fixture_owner',password:p});
    await WFAccountAccess.service.createAccount({name:'Worker',username:'fixture_worker',password:p,role:'sales',permissions:['invoices.view']});
  },password);
  const logout=async p=>{
    await Promise.all([
      p.waitForNavigation({waitUntil:'domcontentloaded'}),
      p.evaluate(()=>{window.WFDialog={...window.WFDialog,confirm:async()=>true};void WFAccountAccess.requestLock();})
    ]);
    await p.waitForFunction(()=>window.WFAccountAccess&&document.documentElement.dataset.wfAccountState==='locked'&&!WFAccountAccess.service.getSnapshot().currentAccount);
  };
  await logout(page);await page.locator('#wfAccountLoginUsername').waitFor();
  assert.equal(await page.locator('.wf-account-remember input').isChecked(),true);
  await page.locator('#wfAccountLoginUsername').fill('fixture_worker');await page.locator('#wfAccountLoginPassword').fill(password);
  await page.locator('#wfAccountLoginForm [type=submit]').click();await ready(page);
  const id=await page.evaluate(()=>WFAccountAccess.service.getSnapshot().currentAccount.id);
  assert.equal(await page.evaluate(()=>WFAccountAccess.can('accounts.edit')),false);
  assert.equal(await page.evaluate(()=>WFCloud.canResumeAfterReload()),true);
  await context.close();context=null;
  page=await launch();await page.goto(origin);await ready(page);
  assert.equal(await page.evaluate(()=>WFAccountAccess.service.getSnapshot().currentAccount.id),id);
  await page.reload();await ready(page);assert.equal(await page.evaluate(()=>WFAccountAccess.service.getSnapshot().currentAccount.id),id);
  const other=await context.newPage();await other.goto(origin);await ready(other);
  assert.equal(await other.evaluate(()=>WFAccountAccess.service.getSnapshot().currentAccount.id),id);
  await logout(page);await other.waitForFunction(()=>window.WFAccountAccess&&!WFAccountAccess.service.getSnapshot().currentAccount);
  await other.reload();await other.locator('#wfAccountLoginUsername').waitFor();assert.equal(await other.evaluate(()=>WFAccountAccess.can('invoices.view')),false);
});
