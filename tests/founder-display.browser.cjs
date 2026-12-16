'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const file=path.resolve(__dirname,'../modules/founder-contact/display.js');

test('Only a connected owner can share the management window, consent precedes capture and privacy stops tracks',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.setContent('<input hidden type="password">');
  await page.addScriptTag({path:file});
  await page.evaluate(()=>{
    const id='aa102ffe-2fe2-4087-8dab-fa43e0110aa0';
    window.s={mode:'remote',userId:'owner',role:'owner',authenticated:true,currentAccount:{role:'owner',id:'owner',status:'active'},workspaceId:'A',sessionVersion:5};
    window.WFCloud={getSnapshot:()=>s};
    window.WFAccountAccess={appAllowed:app=>app==='management',isRevalidating:()=>false};
    window.WFAndroidEdition={management:true};
    window.posts=[];window.stops=0;
    const canvas=document.createElement('canvas');
    const frame=canvas.toDataURL('image/jpeg').split(',')[1];
    window.WowSupportDisplay={postMessage(value){
      posts.push(value);
      if(value.startsWith('frame:'))setTimeout(()=>this.onmessage?.({data:frame}),5);
    }};
    window.connected=true;
    window.openShare=()=>{
      document.documentElement.dataset.wfFounderShare=id;
      const c=WFFounderDisplay.connect(id,()=>stops++,()=>connected);
      window.started=c.start().then(stream=>{window.track=stream.getVideoTracks()[0];return true;},()=>false);
    };
    openShare();
  });
  assert.deepEqual(await page.evaluate(()=>posts),['start:aa102ffe-2fe2-4087-8dab-fa43e0110aa0']);
  await page.evaluate(()=>WowSupportDisplay.onmessage({data:'ready'}));
  assert.equal(await page.evaluate(()=>started),true);
  assert.equal(await page.evaluate(()=>track.readyState),'live');
  await page.evaluate(()=>{document.querySelector('input').hidden=false;});
  await page.waitForFunction(()=>track.readyState==='ended',null,{timeout:2000});
  assert.equal(await page.evaluate(()=>stops),1);
  assert.equal(await page.evaluate(()=>posts.at(-1)),'stop');
  for(const selector of ['wf-join-qr','wf-team-qr','wf-sub-pair','wf-account-device-card']){
    const result=await page.evaluate(async cls=>{
      document.querySelector('input').hidden=true;posts.length=0;
      const panel=document.createElement('div');panel.className=cls;panel.textContent='private';document.body.append(panel);
      openShare();const r=[await started,posts.slice()];panel.remove();return r;
    },selector);
    assert.deepEqual(result,[false,['stop']]);
  }
  for(const reason of ['disconnected','hidden','other app','permission','actor']){
    const result=await page.evaluate(async reason=>{
      document.querySelector('input').hidden=true;posts.length=0;
      connected=reason!=='disconnected';
      WFAndroidEdition.management=reason!=='other app';
      WFAccountAccess.appAllowed=()=>reason!=='permission';
      Object.defineProperty(document,'hidden',{configurable:true,value:reason==='hidden'});
      s.currentAccount.role=reason==='actor'?'custom':'owner';
      openShare();return [await started,posts.slice()];
    },reason);
    assert.deepEqual(result,[false,['stop']]);
  }
});

test('Both contact relay routes must authorize the active participant before issuing any TURN credential',async()=>{
  const {withContactRelay}=await import('../supabase/functions/wow-cloud/modules/founder-relay.mjs');
  const keys=['founder.call.ice','platform.founder.call.ice'];
  const actor={userId:'60000000-0000-4000-8000-000000000069'};
  const config={voiceTurn:{},relayEnabled:async()=>false,fetchImpl:()=>{throw Error('unexpected network');}};
  const guarded=withContactRelay(Object.fromEntries(keys.map(k=>[k,async({allowed})=>{
    if(!allowed)throw Error('ACCESS_DENIED');
    return {workspaceId:'60000000-0000-4000-8000-000000000068'};
  }])),config);
  for(const key of keys){
    await assert.rejects(guarded[key]({actor}),/ACCESS_DENIED/);
    await assert.rejects(guarded[key]({allowed:true}),/Invalid contact access/);
    const ok=await guarded[key]({actor,allowed:true});
    assert.equal(ok.relayReady,false);
    assert.ok(ok.iceServers.every(x=>!x.credential));
  }
});
