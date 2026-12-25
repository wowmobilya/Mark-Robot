'use strict';
// Isolated origins, real installation proof and sealed session store. No live service.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const scripts=path.resolve(__dirname,'../modules/platform/cloud');
const origin='https://online.invalid',endpoint=origin+'/wow-cloud';

async function check(browser,app,scenario){
  const owner=app==='management',workspaceId=randomUUID(),userId=randomUUID();
  const url=origin+(owner?'/?wf-cloud=owner&workspace='+workspaceId:'/'+app+'/');
  const key=owner?'wf_wow_cloud_remote_owner_v1':'wf_wow_member_v1:'+JSON.stringify([endpoint,workspaceId]);
  const account={id:userId,name:'Fixture',username:'fixture',status:'active',role:owner?'owner':'sales',
    sessionVersion:1,permissions:['products.view'],bookAccess:'first'};
  const context=await browser.newContext({serviceWorkers:'block'});
  try{
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    await context.route('**/*',route=>route.request().url()===url?
      route.fulfill({contentType:'text/html',body:'<!doctype html><title>Online</title>'}):route.abort());
    await page.goto(url);
    await page.addScriptTag({path:path.join(scripts,'installation.js')});
    await page.evaluate(async({owner,workspaceId,account,app,key,endpoint,scenario})=>{
      window.WOW_CLOUD_CONFIG={enabled:true,endpoint,productionOrigin:location.origin,publishableKey:'fixture',workspaceId};
      if(owner)window.WFAndroidEdition={management:true};
      else if(app==='chat')window.WFMarkChatApp=true;
      else window.WFBusinessApp=app;
      const proof=await WFInstallation.proof(),now=Date.now(),refreshToken='test-'+crypto.randomUUID();
      const row={userId:account.id,cloudVersion:1,refreshToken,...(owner?
        {version:2,mode:'owner',endpoint,workspaceId,continuationId:crypto.randomUUID(),verifiedAt:now,expiresAt:now+86400000}:
        {kind:'member',tag:crypto.randomUUID(),role:account.role,bookAccess:'first',started:now,active:now})};
      if(!owner)localStorage.setItem('wf_wow_employee_home_v1:'+endpoint,workspaceId);
      localStorage.setItem(key,JSON.stringify(row));
      window.attempts=0;
      if(scenario==='storage'){
        const get=Storage.prototype.getItem;
        window.blockedStorage=true;
        Storage.prototype.getItem=function(name){
          if(name===key&&window.blockedStorage)throw new DOMException('Temporarily unavailable','SecurityError');
          return get.call(this,name);
        };
      }
      window.unexpected=false;
      window.fetch=async (url,opts)=>{
        const payload=JSON.parse(opts.body);
        if(url!==endpoint||payload.action!=='auth.refresh'||payload.installationProof!==proof||payload.refreshToken!==refreshToken)
          window.unexpected=true;
        const n=++window.attempts;
        if(n===1&&scenario==='storage')return new Response(JSON.stringify({ok:true,workspaceId,
          identity:{configured:true,revision:1,currentAccount:account,accounts:[account],audit:[]},
          session:{access_token:'fixture-access',refresh_token:'fixture-rotated',expires_at:Math.floor(now/1000)+3600}}));
        if(n===1&&scenario==='gateway')return new Response('<h1>Gateway unavailable</h1>',{status:401});
        if(n===1)throw new TypeError('offline');
        if(n===2){
          await new Promise(resolve=>{window.finishOldRequest=resolve;});
          if(scenario==='revoked')return new Response(JSON.stringify({ok:false,error:{code:'SESSION_REVOKED'}}),{status:401});
          throw new TypeError('previous connection closed');
        }
        if(scenario==='unavailable'){
          // A flapping connection cannot grow an endless retry chain.
          if(n===3)for(let i=0;i<3;i++)dispatchEvent(new Event('online'));
          throw new TypeError('still offline');
        }
        return new Response(JSON.stringify({ok:true,workspaceId,
          identity:{configured:true,revision:1,currentAccount:account,accounts:[account],audit:[]},
          session:{access_token:'fixture-access',refresh_token:'fixture-rotated',expires_at:Math.floor(now/1000)+3600}}));
      };
    },{owner,workspaceId,account,app,key,endpoint,scenario});
    await page.addScriptTag({path:path.join(scripts,'wow-cloud-client.js')});
    await page.evaluate(async()=>{await WFCloud.ready;});
    const expected=scenario==='storage'?'SESSION_STORAGE_UNAVAILABLE':scenario==='gateway'?'SERVICE_UNAVAILABLE':'NETWORK';
    assert.equal(await page.evaluate(()=>WFCloud.getSnapshot().lastError),expected);
    if(scenario==='storage'){
      assert.equal(await page.evaluate(()=>attempts),0);
      await page.evaluate(()=>{blockedStorage=false;dispatchEvent(new Event('pageshow'));});
      await page.waitForFunction(()=>WFCloud.getSnapshot().authenticated);
      assert.equal(await page.evaluate(()=>attempts),1);
      assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).refreshToken.startsWith('wow-sealed-v1:'),key),true);
      assert.deepEqual(errors,[]);
      return;
    }
    assert.equal(await page.evaluate(key=>!!localStorage.getItem(key),key),true);
    await page.evaluate(()=>dispatchEvent(new Event('pageshow')));
    await page.waitForFunction(()=>!!window.finishOldRequest);
    await page.evaluate(async({scenario,key,owner})=>{
      // A reconnect burst must not launch concurrent token rotations.
      for(let i=0;i<6;i++)dispatchEvent(new Event('online'));
      await Promise.resolve();
      if(scenario==='logout')await WFCloud.signOut();
      if(scenario==='replaced'){
        const next=JSON.parse(localStorage.getItem(key));
        next[owner?'continuationId':'tag']=crypto.randomUUID();
        next.userId=crypto.randomUUID();
        window.replacement=JSON.stringify(next);
        localStorage.setItem(key,window.replacement);
      }
      window.finishOldRequest();
    },{scenario,key,owner});
    const stop=['revoked','logout','replaced'].includes(scenario);
    if(!stop)await page.waitForFunction(()=>window.attempts>=3);
    if(scenario==='resume'||scenario==='gateway')await page.waitForFunction(()=>WFCloud.getSnapshot().authenticated);
    if(scenario==='revoked')await page.waitForFunction(()=>WFCloud.getSnapshot().lastError==='SESSION_REVOKED');
    await page.waitForTimeout(120);
    const observed=await page.evaluate(key=>{
      const s=WFCloud.getSnapshot(),stored=localStorage.getItem(key);
      return {attempts,unexpected,authenticated:s.authenticated,userId:s.userId,role:s.role,workspace:s.workspaceId,
        error:s.lastError,retained:!!stored,sealed:!!stored&&JSON.parse(stored).refreshToken.startsWith('wow-sealed-v1:')};
    },key);
    assert.deepEqual(errors,[]);
    assert.equal(observed.attempts,stop?2:3);
    assert.equal(observed.unexpected,false);
    assert.equal(observed.retained,!stop||scenario==='replaced');
    if(scenario==='replaced')assert.ok(await page.evaluate(key=>localStorage.getItem(key)===window.replacement,key));
    assert.equal(observed.authenticated,scenario==='resume'||scenario==='gateway');
    if(scenario==='resume'||scenario==='gateway'){
      assert.equal(observed.sealed,true);
      assert.equal(observed.userId,userId);
      assert.equal(observed.role,account.role);
      assert.equal(observed.workspace,workspaceId);
    }else if(scenario==='unavailable')assert.equal(observed.error,'NETWORK');
  }finally{await context.close();}
}

for(const engine of [chromium,webkit])test(engine.name()+' reconnect during an outstanding session restore',async t=>{
  const browser=await engine.launch();
  try{
    for(const app of ['accounting','management','showroom','chat']){
      const cases=['accounting','management'].includes(app)?['resume','unavailable','revoked','logout','replaced']:['resume'];
      if(app==='management')cases.push('storage');
      cases.push('gateway');
      for(const scenario of cases)await t.test(app+' '+scenario,()=>check(browser,app,scenario));
    }
  }finally{await browser.close();}
});
