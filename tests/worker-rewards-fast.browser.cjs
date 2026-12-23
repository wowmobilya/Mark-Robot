'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

async function setup(t,engine,width){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:width<600?844:712},hasTouch:true,reducedMotion:'reduce'});
  const exceptions=[];
  page.on('pageerror',e=>exceptions.push(e.message));
  t.after(()=>assert.deepEqual(exceptions,[]));
  page.setDefaultTimeout(6000);
  await page.route('https://rewards.test/**',route=>route.fulfill({contentType:'text/html',body:
    '<!doctype html><html lang="ar" dir="rtl" data-wf-chat-app><meta name="viewport" content="width=device-width,initial-scale=1"></html>'}));
  await page.goto('https://rewards.test/');
  const root=path.resolve(__dirname,'..');
  await page.addStyleTag({path:path.join(root,'worker-rewards.css')});
  for(const file of ['worker-rewards.js','worker-reward-entry.js'])await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(()=>{
    window.WFMarkChatApp=true;
    window.WFAccountAccess={appAllowed:()=>true};
    const rows=Array.from({length:800},(_,i)=>({accountId:'id'+i,name:'عضو '+i,rank:i+1,points:600-i}));
    const state=window.rewardTest={pending:[],photos:[],abortCount:0,rows};
    WFWorkerRewards.bindChatAvatars((image,id,current)=>{
      if(current())state.photos.push(id);
    });
    const client={request(action,data,opts){
      if(action!=='workerRewards.board'||!opts.authenticated)throw Error('Unexpected '+action);
      opts.assertAuthorized();
      return new Promise(resolve=>{
        const abort=()=>{state.abortCount++;};
        opts.signal.addEventListener('abort',abort,{once:true});
        state.pending.push(()=>{opts.signal.removeEventListener('abort',abort);
          resolve({enabled:true,workspaceId:'unit',selfId:'actor',canAward:true,rows});});
      });
    }};
    state.session={actor:{role:'owner',id:'actor'},key:'session-a',workspaceId:'unit',client};
    WFWorkerRewardEntry.connect({session:()=>state.session,surface:'chat',lang:()=>'ar'});
    state.open=()=>WFWorkerRewardEntry.chatItem().onSelect();
    state.finish=()=>state.pending.shift()();
  });
  return page;
}

for(const engine of [chromium,webkit])test('Large standings open and filter without building the full roster '+engine.name(),async t=>{
  const page=await setup(t,engine,engine===chromium?390:1138);
  const stats=await page.evaluate(async()=>{
    const panel=()=>document.querySelector('#wfWorkerRewards[open]');
    const sample=()=>panel().querySelector('.wr-rows').offsetHeight;
    const count=()=>panel().querySelectorAll('.wr-row').length;
    const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    rewardTest.open();
    await tick();await tick();
    const shell=panel().offsetHeight>0&&count()===0;
    const started=performance.now();rewardTest.finish();
    for(let i=0;i<12&&!count();i++)await Promise.resolve();
    sample();
    const ms=performance.now()-started,first=count();
    await tick();await tick();
    const images=panel().querySelectorAll('.wr-avatar img').length;
    const search=panel().querySelector('[data-reward-search]');
    const begin=performance.now();
    for(const value of ['ع','عض','عضو','عضو ','عضو 7','عضو 79','عضو 799']){
      search.value=value;search.dispatchEvent(new Event('input'));sample();
    }
    const filter=performance.now()-begin;
    const found=count()===1&&panel().querySelector('[data-reward-account=id799]')!==null;
    WFWorkerRewardEntry.closeHome();
    const warm=performance.now();rewardTest.open();sample();
    return {shell,first,images,ms,filter,found,rowsOnReopen:count(),warm:performance.now()-warm,photos:rewardTest.photos.length};
  });
  t.diagnostic(JSON.stringify(stats));
  assert.ok(stats.shell&&stats.found);
  assert.ok(stats.first>0&&stats.first<=48);
  assert.ok(stats.rowsOnReopen>0&&stats.rowsOnReopen<=48);
  assert.ok(stats.images<32&&stats.photos<32);
  assert.equal(await page.locator('[data-reward-account]').count(),0,'preview cannot award');
});

for(const engine of [chromium,webkit])test('Deferred search, paging, back navigation, stale response isolation '+engine.name(),async t=>{
  const page=await setup(t,engine,engine===chromium?1138:390);
  const panel=page.locator('#wfWorkerRewards'),rows=panel.locator('.wr-row'),more=panel.locator('[data-reward-action=moreWorkers]');
  assert.equal(await page.evaluate(()=>{
    rewardTest.open();rewardTest.open();
    return rewardTest.pending.length;
  }),1);
  await page.evaluate(()=>rewardTest.finish());
  await more.waitFor();
  const initial=await rows.count();
  assert.equal(initial,32);
  await page.evaluate(()=>document.querySelector('[data-reward-action=moreWorkers]').scrollIntoView({block:'end'}));
  await page.waitForFunction(()=>document.querySelectorAll('.wr-row').length>32);
  const account=panel.locator('[data-reward-account=id41]');
  await account.tap();
  await page.evaluate(()=>rewardTest.finish());
  const back=panel.locator('[data-reward-action=back]');
  await back.waitFor();
  await back.tap();
  assert.equal(await account.evaluate(el=>el===document.activeElement),true);
  const search=panel.locator('[data-reward-search]');
  await search.fill('عضو 7');
  assert.equal(await rows.count(),32);
  assert.equal(await rows.first().getAttribute('data-reward-account'),'id7');
  await more.evaluate(el=>{el.focus({preventScroll:true});el.click();});
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset.rewardAccount),'id721');
  await search.fill('عضو 799');
  assert.equal(await rows.count(),1);
  assert.equal(await more.count(),0);
  assert.equal(await page.evaluate(()=>WFWorkerRewardEntry.closeHome()),true);
  await page.evaluate(()=>{rewardTest.open();});
  assert.equal(await panel.locator('button.wr-row').count(),0,'cached preview stays read-only');
  await panel.locator('[data-reward-action=close]').tap();
  assert.equal(await page.evaluate(()=>rewardTest.abortCount),1,'dismiss aborts in-flight read');
  await page.evaluate(()=>{
    rewardTest.session={...rewardTest.session,key:'new-session'};
    dispatchEvent(new Event('wf-cloud-session-change'));
  });
  await page.evaluate(()=>{rewardTest.open();rewardTest.finish();});
  assert.equal(await rows.count(),0);
  assert.equal(await page.evaluate(()=>Object.values(localStorage).join('').includes('عضو')),false);
  await page.evaluate(()=>WFWorkerRewardEntry.closeHome());
});

