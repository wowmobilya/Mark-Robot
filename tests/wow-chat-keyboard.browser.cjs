'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

async function fixture(t,engine,touch=true){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  page.setDefaultTimeout(7000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url()==='https://keyboard.test/'?r.fulfill({contentType:'text/html',
    body:'<!doctype html><html data-wf-chat-app lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><main><section id="page-chat" class="page active"><div class="wf-ops-body" id="mount"></div></section></main></html>'}):r.abort());
  await page.goto('https://keyboard.test/');
  await page.evaluate(()=>{window.WFMarkChatApp=true;});
  for(const file of ['modules/chat/styles.css','chat/access.css'])await page.addStyleTag({path:path.resolve(__dirname,'..',file)});
  for(const file of ['files/core.js','chat/core.js','chat/polls.js','chat/workspace.js'])await page.addScriptTag({path:path.resolve(__dirname,'../modules',file)});
  await page.evaluate(()=>{
    const me={id:crypto.randomUUID(),name:'Owner',role:'owner'},room={id:crypto.randomUUID(),kind:'group',name:'Staff'};
    window.editorEvents=[];
    document.addEventListener('focusin',e=>{if(e.target.matches('textarea,input[type=search],input[type=text],input:not([type])'))editorEvents.push(e.target.tagName);});
    window.controller=WFChat.mount({container:document.querySelector('#mount'),lang:'en',api:{
      can:()=>true,getSession:()=>({authenticated:true,currentAccount:me,workspaceId:'keyboard'}),
      async request(action){
        if(action==='chat.init')return {me};
        if(action==='chat.rooms')return {rooms:[room]};
        if(action==='chat.members')return {members:[]};
        if(action==='chat.feed')return {prefs:{readId:'0'},messages:[{id:'1',roomId:room.id,authorId:crypto.randomUUID(),author:'Colleague',text:'Hi',createdAt:new Date().toISOString()}]};
        return {};
      }
    }});
  });
  const action=target=>touch?target.tap():target.click();
  await action(page.locator('.wf-chat-room[data-room-id]'));
  await page.locator('.wf-chat-head .wf-chat-back').waitFor();
  const search=page.locator('.wf-chat-head .wf-chat-find');
  if(!await search.isVisible())await action(page.locator('.wf-chat-head .wf-chat-more-tools > summary'));
  await action(search);
  await page.locator('.wf-chat-browse input').waitFor();
  assert.deepEqual(errors,[]);
  return {page,errors};
}

for(const engine of [chromium,webkit])test(engine.name()+' • WOW Chat waits for a field tap through search, reply, resume and back',async t=>{
  const {page,errors}=await fixture(t,engine);
  const editorEvents=()=>page.evaluate(()=>editorEvents.splice(0));
  assert.deepEqual(await editorEvents(),[],'opening a chat and its search must never focus an editor');
  await page.locator('.wf-chat-browse input').tap();
  assert.deepEqual(await editorEvents(),['INPUT']);
  await page.locator('[data-msg="1"] .wf-chat-menu').tap();
  await page.getByRole('dialog').getByRole('button',{name:'Reply',exact:true}).tap();
  await page.locator('.wf-chat-draft-info button').first().waitFor();
  assert.deepEqual(await editorEvents(),[],'reply must wait for a tap');
  const draft=page.locator('.wf-chat-composer textarea');
  await draft.tap();
  await page.keyboard.insertText('مسودة');
  assert.deepEqual(await editorEvents(),['TEXTAREA']);
  await page.evaluate(()=>{
    for(const hidden of [true,false]){
      Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });
  assert.equal(await draft.evaluate(node=>node===document.activeElement),false);
  assert.equal(await draft.inputValue(),'مسودة');
  await page.locator('.wf-chat-head .wf-chat-back').tap();
  await page.locator('.wf-chat-room[data-room-id]').waitFor();
  assert.deepEqual(await editorEvents(),[]);
  await page.getByRole('button',{name:'Direct message',exact:true}).tap();
  await page.getByRole('dialog').locator('input[type=search]').waitFor();
  assert.deepEqual(await editorEvents(),[],'the contact picker must not request a keyboard');
  await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).tap();
  const search=page.locator('.wf-chat-room-search input');
  await search.tap();
  await page.keyboard.press('ArrowDown');
  assert(await page.locator('.wf-chat-room[data-room-id]').evaluate(node=>node===document.activeElement));
  await page.keyboard.press('ArrowUp');
  assert(await search.evaluate(node=>node===document.activeElement));
  assert.deepEqual(errors,[]);
});

test('opening and validating a poll in touch Chat leaves the keyboard closed',async t=>{
  const {page,errors}=await fixture(t,chromium);
  await page.locator('.wf-chat-attachments > summary').tap();
  await page.getByRole('button',{name:'Poll',exact:true}).tap();
  await page.getByRole('button',{name:'Send poll'}).tap();
  const question=page.getByLabel('Question',{exact:true});
  assert.equal(await question.getAttribute('aria-invalid'),'true');
  assert.deepEqual(await page.evaluate(()=>editorEvents),[]);
  await question.tap();
  await page.keyboard.insertText('Ready?');
  assert.equal(await question.inputValue(),'Ready?');
  assert.equal(await question.getAttribute('aria-invalid'),null);
  assert.deepEqual(errors,[]);
});

test('touch Chat waits for a tap before focusing a status comment',async t=>{
  const {page,errors}=await fixture(t,chromium);
  await page.locator('.wf-chat-head .wf-chat-back').tap();
  await page.addStyleTag({path:path.resolve(__dirname,'../modules/chat/status.css')});
  await page.addScriptTag({path:path.resolve(__dirname,'../modules/chat/status.js')});
  await page.route('https://media.test/**',route=>route.fulfill({contentType:'image/png',path:path.resolve(__dirname,'../chat/icon-192.png')}));
  await page.evaluate(()=>{
    const item={id:crypto.randomUUID(),createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+60000).toISOString(),
      kind:'image',name:'Layla',category:'work',caption:'Update',reaction:null,comment:''};
    window.WOW_CLOUD_CONFIG={projectUrl:'https://media.test'};
    window.WOWStatusTransport={async request(action,data){
      if(action==='list')return {items:[item],hours:24};
      if(action==='media')return {url:'https://media.test/storage/v1/object/sign/wow-chat-status/status/'+item.id+'.png?token=fixture',mime:'image/png'};
      if(action==='feedback')return {ok:true,reaction:data.reaction,comment:data.comment};
      return {ok:true};
    }};
  });
  await page.locator('[data-tab=status]').tap();
  await page.locator('.ws-row').first().tap();
  const like=page.locator('[data-action=like]:enabled');
  await like.tap();
  await page.locator('[data-action=like][aria-pressed=true]').waitFor();
  assert.deepEqual(await page.evaluate(()=>editorEvents),[]);
  await page.locator('.ws-feedback textarea').tap();
  assert.deepEqual(await page.evaluate(()=>editorEvents),['TEXTAREA']);
  assert.deepEqual(errors,[]);
});

test('WOW Chat keeps desktop search focus',async t=>{
  const {page}=await fixture(t,chromium,false);
  assert(await page.locator('.wf-chat-browse input').evaluate(node=>node===document.activeElement));
});

test('Chat company and subscription validation announce errors without activating an editor',async t=>{
  const {page,errors}=await fixture(t,chromium);
  for(const file of ['owner-invite.js','company-join.js','subscription-entry.js']){
    await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
  }
  await page.evaluate(()=>{
    const client={request:async()=>{throw Error('No request expected');}};
    document.body.innerHTML='<main><div class="wf-account-login-header"></div><details open id="subscription"></details></main>';
    const container=document.querySelector('main');
    WFCompanyJoin.mountApplicant({container,client,workspace:crypto.randomUUID(),base:location.origin+'/',lang:'en'});
    container.querySelector('.wf-company-join').open=true;
    const subscription=WFSubscriptionEntry.mount({client,app:'chat',locale:()=>'en'});
    container.querySelector('#subscription').append(subscription.surface);
    subscription.attach(container,()=>{});subscription.select(true);
  });
  const join=page.locator('.wf-join-form');
  await join.locator('[type=submit]').tap();
  assert.equal(await join.locator('[autocomplete=name]').getAttribute('aria-invalid'),'true');
  assert.deepEqual(await page.evaluate(()=>editorEvents),[]);
  await page.locator('#wfSubscriptionEntry [type=submit]').tap();
  assert.equal(await page.locator('#wfSubscriptionEntry [name=companyName]').getAttribute('aria-invalid'),'true');
  assert.deepEqual(await page.evaluate(()=>editorEvents),[]);
  assert.deepEqual(errors,[]);
});
