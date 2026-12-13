'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const origin='https://markrobot.wowfurniture.com.tr';
let data;
async function startup(){
  if(data)return data;
  const {buildBusinessStartup}=await import('../scripts/build-business-startup.mjs');
  const pack=buildBusinessStartup(path.resolve(__dirname,'..')),base=4+pack.readUInt32BE();
  const index=JSON.parse(pack.subarray(4,base));
  assert(index['/cashboxes.mjs?v=2']);
  assert(index['/modules/finance/workspace.js?v=282']);
  assert(!index['/sw.js']&&!index['/business-updates/accounting.json']);
  return data=key=>{
    if(!Object.hasOwn(index,key))return null;
    const [contentType,offset,length]=index[key];
    return {contentType,body:pack.subarray(base+offset,base+offset+length)};
  };
}
for(const [app,engine] of [['accounting',chromium],['showroom',webkit]]){
  test(app+' can open the signed public UI without any network and keeps the company locked',async t=>{
    const get=await startup();
    const b=await engine.launch();t.after(()=>b.close());
    const errors=[],missing=[];
    const p=await b.newPage({serviceWorkers:'block',isMobile:true,hasTouch:true,viewport:{width:380,height:800}});
    p.setDefaultTimeout(15000);
    p.on('pageerror',err=>errors.push(err.message));
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      const saved=u.origin===origin&&r.request().method()==='GET'&&get(u.pathname==='/'+app+'/'?'/index.html':u.pathname+u.search);
      if(saved)return r.fulfill(saved);
      if(['stylesheet','script'].includes(r.request().resourceType()))missing.push(u.pathname);
      return r.abort('internetdisconnected');
    });
    await p.goto(origin+'/'+app+'/',{waitUntil:'commit'});
    const field=p.locator('#wfAccountLoginForm input[autocomplete=username]');
    await field.fill('offline-fixture');
    assert.equal(await field.inputValue(),'offline-fixture');
    await p.context().setOffline(true);
    const password=p.locator('#wfAccountLoginPassword');
    await password.fill('not-a-real-account');
    await p.locator('#wfAccountLoginForm [type=submit]').tap();
    await p.waitForFunction(()=>document.querySelector('#wfAccountLoginStatus').textContent.trim()&&
      !document.querySelector('#wfAccountLoginForm').hasAttribute('aria-busy'));
    assert.equal(await field.inputValue(),'offline-fixture');
    assert.equal(await password.inputValue(),'');
    assert.equal(await p.locator('.wf-login-face[data-rejected]').count(),0);
    await p.context().setOffline(false);
    await p.locator('#wfAccountLock .wow-entry-options').tap();
    await p.locator('#wfEntrySheet-companyQr').waitFor();
    assert.deepEqual(await p.evaluate(async()=>{
      await window.WFFinanceEntry.loadCore();
      await import('/cashboxes.mjs?v=2');
      return [window.WFBusinessApp,window.WFCloudClient.isRemoteMode(),document.documentElement.dataset.wfAccountState,!!window.WFFinanceCore];
    }),[app,true,'locked',true]);
    assert.deepEqual(missing,[]);
    assert.deepEqual(errors,[]);
  });
}
