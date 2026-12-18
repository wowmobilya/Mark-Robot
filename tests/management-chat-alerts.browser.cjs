'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
async function openAlerts(t,engine,width,source,lang='ar',theme='light',sharedBrowser){
    const browser=sharedBrowser||await engine.launch();
    if(!sharedBrowser)t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:700},hasTouch:true,reducedMotion:'reduce'});
    page.setDefaultTimeout(3900);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>route.abort());
    await page.setContent('<html lang="ar" dir="rtl" data-wow-edition="management" data-wf-account-state="ready"><body><div id="mkWork"><div class="mk-brief"></div></div></body></html>');
    for(const file of ['ui-identity.css','subscription-workspace.css','modules/chat/settings.css','chat-automation.css'])
      await page.addStyleTag({path:path.resolve(__dirname,'..',file)});
    await page.evaluate(({lang,theme})=>{
      document.documentElement.lang=lang;
      document.documentElement.dir=lang==='ar'?'rtl':'ltr';
      document.documentElement.dataset.theme=theme;
    },{lang,theme});
    await page.evaluate(source=>{
      window.WFAndroidEdition={management:true};
      window.WFAccounts={mountCompany(){},hasUnsavedChanges:()=>false};
      window.grants=new Set(['management',source]);
      window.log=[];
      window.actor={id:'owner',role:'manager',status:'active',sessionVersion:1};
      window.WFAccountAccess={
        can:k=>k!=='chat.view'||grants.has('chat'),appAllowed:k=>grants.has(k),isRemote:()=>true,isRevalidating:()=>false,
        service:{
          getSnapshot:()=>({mode:'remote',authenticated:true,currentAccount:actor,userId:actor.id,workspaceId:'work'}),
          async request(action,data,{signal,assertAuthorized}){
            assertAuthorized();
            if(action==='subscription.status')return {subscription:{active:true,hasAccess:true},requests:[]};
            log.push({action,data});
            if(window.hold)await new Promise(resolve=>{
              signal.addEventListener('abort',()=>{window.aborted=true;resolve();});
            });
            const people=[{id:'staff',name:'Emp'}];
            if(window.pair)people.push({id:'staff2',name:'Emp 2'});
            const lost=()=>{throw Object.assign(Error('lost reply'),{code:'NETWORK'});};
            if(action==='chat.automation.set'){
              const next={...data,revision:data.revision+1,people,recipients:[...data.recipients].reverse()};
              if(window.outcome==='denied')throw Object.assign(Error('denied'),{code:'ACCESS_DENIED',status:403});
              if(window.outcome==='held')window.hold=true;
              if(['held','lost','lostChanged','down'].includes(window.outcome)){
                window.stored=window.outcome==='lostChanged'?{...next,notify:false}:next;
                lost();
              }
              return {...next,...window.override};
            }
            if(window.outcome==='down'&&window.stored)lost();
            return window.stored||{revision:7,enabled:false,message:false,notify:false,recipients:[],...data,people};
          }
        }
      };
    },source);
    for(const file of ['chat-automation.js','subscription-workspace.js'])await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
    const open=()=>page.evaluate(()=>WFSubscriptionWorkspace.open('chat'));
    assert.equal(await open(),false);
    await page.evaluate(()=>{actor.role='owner';});
    await open();
    const alerts=page.locator('[data-command=alerts]');
    assert.equal(await alerts.isVisible(),false);
    await page.evaluate(()=>{grants.add('chat');dispatchEvent(new Event('wf-account-access-change'));});
    await alerts.tap();
    const card=page.locator('.ca-settings');
    await card.locator('[name=enable]').waitFor();
    return {page,alerts,card,errors};
}
for(const [engine,width,source] of [[chromium,320,'showroom'],[webkit,1024,'accounting']]){
  test('Owner controls WOW Chat alerts from Management with current grants '+source,async t=>{
    const {page,alerts,card,errors}=await openAlerts(t,engine,width,source);
    assert.equal(await card.locator('.ca-apps button:visible').count(),1);
    await card.locator('select').selectOption('payment.created');
    await card.locator('[name=enable]').check();
    await card.locator('[name=notify]').check();
    await card.locator('.ca-person input').check();
    assert.equal(await page.evaluate(()=>log.length),2);
    assert.ok(await card.evaluate(c=>c.scrollWidth<=c.clientWidth+1&&c.getBoundingClientRect().right<=innerWidth+1));
    await card.locator('[data-ca-label=save]').tap();
    await card.locator('[data-status=saved]').waitFor();
    assert.deepEqual(await page.evaluate(()=>log),[
      {action:'chat.automation.get',data:{appId:source,event:'invoice.created'}},
      {action:'chat.automation.get',data:{appId:source,event:'payment.created'}},
      {action:'chat.automation.set',data:{appId:source,event:'payment.created',revision:7,enabled:true,confirmed:true,notify:true,message:false,recipients:['staff']}}
    ]);
    await page.keyboard.press('Escape');
    await alerts.waitFor();
    await page.evaluate(()=>{window.hold=true;});
    await alerts.tap();
    await page.waitForFunction(()=>log.length===4);
    await page.evaluate(()=>{grants.delete('chat');dispatchEvent(new Event('wf-account-access-change'));});
    await page.waitForFunction(()=>window.aborted);
    assert.equal(await page.locator('#wfSubscriptionDialog').count(),0);
    assert.deepEqual(errors,[]);
  });
}

async function saveAlerts(card){
  await card.locator('[name=enable]').check();
  await card.locator('[name=notify]').check();
  for(const input of await card.locator('.ca-person input').all())await input.check();
  await card.locator('[data-ca-label=save]').evaluate(button=>{button.click();button.click();});
}

test('Management verifies the committed alert rule and never replays an uncertain save',async t=>{
  const {page,card,errors}=await openAlerts(t,chromium,390,'accounting');
  for(const [outcome,expected] of [['denied','denied'],['down','error'],['lostChanged','conflict'],['lost','saved']]){
    await page.evaluate(result=>{window.outcome=result;window.pair=true;log.length=0;},outcome);
    await saveAlerts(card);
    await card.locator('[data-status='+expected+']').waitFor();
    const requests=await page.evaluate(()=>log);
    assert.deepEqual(requests.map(r=>r.action),outcome==='denied'?['chat.automation.set']:['chat.automation.set','chat.automation.get']);
    if(requests[1])assert.deepEqual(requests[1].data,{appId:'accounting',event:'invoice.created'});
    if(expected==='saved'){
      assert.equal(await card.locator('.ca-person input:checked').count(),2);
      break;
    }
    await page.evaluate(()=>{window.stored=null;window.outcome=null;});
    await card.locator('[data-ca-label=retry]').tap();
    await card.locator('[name=enable]').waitFor();
  }
  assert.deepEqual(errors,[]);
});

test('Management rejects stale revisions, delivery changes and ineligible recipients',async t=>{
  const browser=await webkit.launch();
  t.after(()=>browser.close());
  const languages=['ar','en','tr','fr','ru'];
  const messages=new Set();
  const cases=[[{revision:7},{revision:9}],[{notify:false},{message:true}],[{enabled:false},{recipients:[]}],
    [{recipients:['someone']},{people:[]}],[{appId:'accounting'},{event:'payment.created'}]];
  for(const [i,language] of languages.entries()){
    const {page,card,errors}=await openAlerts(t,webkit,i===1?1440:1024,'showroom',language,i%2?'dark':'light',browser);
    for(const changed of cases[i]){
      await page.evaluate(value=>{window.override=value;log.length=0;},changed);
      await saveAlerts(card);
      await card.locator('[data-status=conflict]').waitFor();
      messages.add(await card.locator('[data-status=conflict]').innerText());
      assert.deepEqual(await page.evaluate(()=>log.map(r=>r.action)),['chat.automation.set']);
      await card.locator('[data-ca-label=retry]').tap();
      await card.locator('[name=enable]').waitFor();
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
  assert.equal(messages.size,languages.length);
});

test('A revoked source cancels an in-flight save verification',async t=>{
  const {page,card,errors}=await openAlerts(t,chromium,320,'showroom');
  await page.evaluate(()=>{window.outcome='held';});
  await saveAlerts(card);
  await page.waitForFunction(()=>log.length===3);
  await page.evaluate(()=>{grants.delete('showroom');dispatchEvent(new Event('wf-account-access-change'));});
  await page.waitForFunction(()=>window.aborted);
  assert.equal(await page.locator('.ca-settings').count(),0);
  assert.deepEqual(await page.evaluate(()=>log.map(r=>r.action)),['chat.automation.get','chat.automation.set','chat.automation.get']);
  assert.deepEqual(errors,[]);
});

test('Owner alert actions share space and discard locally after tapping a long recipient name',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  for(const [width,height,lang] of [[320,600,'ar'],[568,320,'fr'],[1366,768,'en']]){
    const {page,card,errors}=await openAlerts(t,chromium,width,'showroom',lang,lang==='fr'?'dark':'light',browser);
    await page.setViewportSize({width,height});
    await card.locator('[name=enable]').check();
    await card.locator('[name=notify]').check();
    const recipient=card.locator('.ca-person bdi');
    await recipient.evaluate(node=>{node.textContent='محمد عبد الرحمن '+'Representative'.repeat(3);});
    await recipient.tap();
    assert.equal(await card.locator('.ca-person input').isChecked(),true);
    const save=card.locator('[data-ca-label=save]'),discard=card.locator('[data-ca-label=discard]');
    const primary=await save.boundingBox(),secondary=await discard.boundingBox();
    assert.ok(primary.height>=44&&secondary.height>=44&&secondary.width>=primary.width/2);
    assert.ok(await card.evaluate(el=>[el,el.querySelector('.ca-roster')].every(node=>node.scrollWidth<=node.clientWidth+1)));
    if(width===1366)assert.ok(primary.y+primary.height<=height);
    await discard.tap();
    assert.equal(await card.locator('[name=enable]').isChecked(),false);
    assert.deepEqual(await page.evaluate(()=>log.map(r=>r.action)),['chat.automation.get']);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});
