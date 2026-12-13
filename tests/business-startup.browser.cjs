'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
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
  test(app+' accepts input and retry before workspace scripts finish, then keeps the original form',async t=>{
    const get=await startup();
    const b=await engine.launch();t.after(()=>b.close());
    const p=await b.newPage({serviceWorkers:'block',isMobile:true,hasTouch:true,viewport:{width:393,height:852}});
    p.setDefaultTimeout(20000);
    const errors=[],attempts=[];
    p.on('pageerror',err=>errors.push(err.message));
    const workspaceId='60000000-0000-4000-8000-000000000068';
    const config=fs.readFileSync(path.join(__dirname,'../modules/platform/cloud/wow-cloud-config.js'),'utf8');
    const fixture='window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/fixture',workspaceId,publishableKey:'test'})+';';
    const gate=get('/index.html').body.toString();
    assert.ok(gate.includes(config)&&gate.length<900000);
    let release;
    const pending=new Promise(resolve=>{release=resolve;});
    t.after(release);
    await p.route('**/*',async r=>{
      const req=r.request(),u=new URL(req.url());
      if(u.origin!==origin)return r.abort();
      if(u.pathname==='/fixture'){
        const {action,username}=req.postDataJSON();
        if(action==='sync.pull')return r.fulfill({json:{ok:true,changes:[],cursor:0,hasMore:false}});
        if(action==='auth.signIn'){
          attempts.push(username);
          if(username!=='fixture_ok')return r.fulfill({status:401,json:{ok:false,code:'INVALID_CREDENTIALS'}});
          const actor={id:'b50c7170-2922-423a-bdeb-7c3eddfd7c40',role:'custom',name:'Fixture',username,status:'active',sessionVersion:1,permissions:['reports.view','invoices.view','products.view','finance.view']};
          return r.fulfill({json:{ok:true,workspaceId,identity:{currentAccount:actor,accounts:[actor],audit:[]},
            session:{access_token:'fixture-access',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600}}});
        }
        return r.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:false}});
      }
      if(u.pathname==='/'+app+'/')return r.fulfill({contentType:'text/html',body:gate.replace(config,()=>fixture)});
      if(u.pathname.startsWith('/__wow_business__/workspace-'))await pending;
      const saved=get(u.pathname+u.search);
      return saved?r.fulfill(saved):r.abort();
    });
    await p.goto(origin+'/'+app+'/',{waitUntil:'commit'});
    const user=p.locator('#wfAccountLoginUsername'),pass=p.locator('#wfAccountLoginPassword');
    const submit=p.locator('#wfAccountLoginForm [type=submit]');
    await user.fill('fixture_wrong');await pass.fill('fixture-only');
    assert.equal(await p.evaluate(()=>document.readyState),'loading');
    await submit.tap();
    await p.locator('.wf-login-face[data-rejected]').waitFor();
    assert.equal(await user.inputValue(),'');assert.equal(await pass.inputValue(),'');
    await user.fill('fixture_ok');
    const original=await user.elementHandle();
    if(app==='accounting'){
      await pass.fill('fixture-only');await submit.tap();
      await p.waitForFunction(()=>window.WFAccountAccess.service.getSnapshot().authenticated===true);
      assert.equal(await submit.isDisabled(),true);
      assert.equal(await p.locator('html').getAttribute('data-wf-account-state'),'locked');
    }
    release();
    await p.waitForLoadState('domcontentloaded');
    assert.equal(await original.evaluate(n=>n===document.querySelector('#wfAccountLoginUsername')),true);
    assert.equal(await user.inputValue(),'fixture_ok');
    assert.equal(await p.locator('#wfAccountLock').count(),1);
    if(app!=='accounting'){await pass.fill('fixture-only');await submit.tap();}
    await p.locator('html[data-wf-account-state=ready]:not(.wf-booting) .page.active').first().waitFor();
    assert.deepEqual(attempts,['fixture_wrong','fixture_ok']);
    assert.deepEqual(errors,[]);
  });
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
