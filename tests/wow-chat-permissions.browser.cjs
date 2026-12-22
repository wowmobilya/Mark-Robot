'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

async function setup(t,engine,android,lang){
  const browser=await engine.launch(engine===chromium&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(4500);
  await page.route('https://permissions.test/**',route=>{
    const file=new URL(route.request().url()).pathname;
    if(file==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="'+lang+'" data-wf-account-state="ready"><head><meta charset="UTF-8"><link rel="stylesheet" href="/chat/access.css"><script defer src="/chat/app.js"></script></head><body><main class="wf-calling"></main></body></html>'});
    if(['/chat/app.js','/chat/access.css','/chat/icon-192.png'].includes(file))return route.fulfill({path:path.resolve(__dirname,'..'+file)});
    return route.abort();
  });
  await page.addInitScript(android=>{
    window.WFMarkChatApp=true;
    window.user='first';window.calls=[];
    window.WFAccountAccess={actor:()=>({id:user}),canRoute:()=>true};
    window.pushState={bound:false,status:'ready',canEnable:true};
    window.WFPush={getSnapshot:()=>pushState,enable:async()=>{calls.push('bind');pushState={bound:true,status:'enabled'};}};
    if(android){
      window.state={notifications:false,microphone:true,camera:false,location:false,fullScreen:false,callChannel:false,restricted:true};
      window.WowChatAccess={postMessage(value){
        const [id,action]=value.split(':');calls.push(action);
        if(['notifications','location','fullScreen','callChannel'].includes(action))state[action]=true;
        if(action==='settings')state.camera=true;
        const respond=()=>this.onmessage?.({data:id+':'+JSON.stringify(state)});
        if(window.hold===action)window.resume=respond;else setTimeout(respond,10);
      }};
    }else{
      Object.defineProperty(window,'Notification',{value:{permission:'granted'}});
      Object.defineProperty(navigator,'permissions',{value:{query:async({name})=>({state:name==='camera'?'denied':'prompt'})}});
      Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(opts){
        calls.push(opts.audio?'microphone':'camera');
        return new Promise(resolve=>window.resume=()=>resolve({getTracks:()=>[{stop:()=>calls.push('stop')}]}));
      }}});
    }
  },android);
  await page.goto('https://permissions.test/');
  await page.evaluate(()=>WOWChatSetup.open());
  await page.waitForSelector('#wfChatAccess[aria-busy=false]');
  return page;
}
const sheet='#wfChatAccess',primary=sheet+'>button';
test('returning while the old Android settings response is in flight rechecks once without re-prompting',async t=>{
  const page=await setup(t,chromium,true,'en');
  await page.evaluate(()=>{window.hold='settings';});
  await page.getByText('Phone settings',{exact:true}).tap();
  await page.waitForFunction(()=>!!window.resume);
  await page.evaluate(()=>{
    // An old OS reply was queued before a permission was withdrawn.
    const micro=state.microphone;
    state.microphone=false;
    for(let i=0;i<6;i++)document.dispatchEvent(new Event('visibilitychange'));
    state.microphone=micro;resume();state.microphone=false;
  });
  await page.locator(sheet+'[aria-busy=false]').waitFor();
  assert.deepEqual(await page.evaluate(()=>calls),['status','settings','status']);
  assert.equal(await page.locator('[data-permission=microphone]').getAttribute('data-state'),'allow');
});

test('Android requests only missing grants, handles refusal, settings and explicit push binding',async t=>{
  const page=await setup(t,chromium,true,'ar');
  await page.getByText(/بطارية واو شات/).waitFor();
  await page.locator(primary).tap();
  await page.waitForSelector('[data-permission=camera][data-state=denied]');
  await page.waitForSelector('[data-permission=location][data-state=allowed]');
  assert.deepEqual(await page.evaluate(()=>calls),['status','notifications','camera','location','bind']);
  assert.equal(await page.locator('progress').evaluate(el=>el.value),3);
  await page.waitForSelector('#wfChatAccess[aria-busy=false]');
  await page.getByText(/التنبيهات مرتبطة بالحساب/).waitFor();
  await page.getByText('إعدادات الهاتف',{exact:true}).tap();
  await page.waitForFunction(()=>document.querySelector('progress').value===4);
  for(const [width,height] of [[320,568],[568,320],[390,844],[1024,768]]){
    await page.setViewportSize({width,height});
    assert(await page.locator(sheet).evaluate(d=>{
      const c=d.querySelector(':scope > button').getBoundingClientRect();
      return c.bottom<=innerHeight&&c.width>100&&d.clientWidth===d.scrollWidth&&d.querySelector('.wow-access-list').scrollWidth===d.querySelector('.wow-access-list').clientWidth;
    }));
  }
});
test('Android single requests do not launch a batch, account changes cancel remaining prompts',async t=>{
  const page=await setup(t,chromium,true,'tr');
  await page.locator('[data-permission=location]').tap();
  await page.waitForSelector('[data-permission=location][data-state=allowed]');
  assert.deepEqual(await page.evaluate(()=>calls),['status','location']);
  await page.evaluate(()=>window.hold='notifications');
  await page.locator(primary).tap();
  await page.waitForFunction(()=>!!window.resume);
  await page.evaluate(()=>{user='second';dispatchEvent(new Event('wf-account-access-change'));resume();});
  await page.locator(sheet).waitFor({state:'detached'});
  assert.deepEqual(await page.evaluate(()=>calls),['status','location','notifications']);
});
for(const engine of [chromium,webkit])test(engine.name()+' blocked media is not requested and a late grant is released after dismissal',async t=>{
  const page=await setup(t,engine,false,'en');
  const camera=page.locator('[data-permission=camera]');
  assert(await camera.isDisabled());
  assert.equal(await camera.getAttribute('data-state'),'denied');
  await page.locator(primary).tap();
  await page.waitForFunction(()=>!!window.resume);
  await page.locator('header button').tap();
  await page.evaluate(()=>resume());
  await page.waitForFunction(()=>calls.includes('stop'));
  assert.deepEqual(await page.evaluate(()=>calls),['bind','microphone','stop']);
  await page.evaluate(()=>WOWChatSetup.open());
  await page.waitForSelector(sheet+'[open]');
  await page.evaluate(()=>document.querySelector('.wf-calling').classList.add('wf-calling-active'));
  await page.locator(sheet).waitFor({state:'detached'});
});

test('inline permission setup stays quiet until activated, with per-account dismissal',async t=>{
  const page=await setup(t,chromium,true,'fr');
  await page.locator('header button').tap();
  await page.locator(sheet).waitFor({state:'detached'});
  await page.evaluate(()=>{
    user='new-user';
    const target=document.createElement('div');target.id='page-chat';target.className='active';
    const list=document.createElement('div');target.append(list);document.body.append(target);
    window.offerAgain=()=>WOWChatSetup.offer(list);offerAgain();offerAgain();
  });
  const card=page.locator('#wowSetupCard');
  assert.equal(await card.count(),1);
  assert.equal(await page.locator(sheet).count(),0);
  assert.deepEqual(await page.evaluate(()=>calls),['status']);
  await card.locator('.wow-setup-dismiss').tap();
  await page.evaluate(()=>offerAgain());
  assert.equal(await card.count(),0);
  await page.evaluate(()=>{user='second';offerAgain();});
  await card.locator('.wow-setup-start').tap();
  await page.locator(sheet+'[aria-busy=false]').waitFor();
  assert.equal(await card.count(),0);
  assert.deepEqual(await page.evaluate(()=>calls),['status','status','notifications','camera','location','bind']);
});

test('granted notifications can bind on the original gesture without repeating OS requests',async t=>{
  const page=await setup(t,chromium,true,'ar');
  await page.locator('header button').tap();
  await page.locator(sheet).waitFor({state:'detached'});
  await page.evaluate(()=>{state.notifications=state.camera=state.location=true;WOWChatSetup.open();});
  await page.locator(sheet+'[aria-busy=false]').waitFor();
  await page.locator(primary).tap();
  await page.getByText(/التنبيهات مرتبطة بالحساب/).waitFor();
  assert.deepEqual(await page.evaluate(()=>calls),['status','status','bind']);
});

for(const engine of [chromium,webkit])test(engine.name()+' signed-out device permissions keep WOW colors and reachable tools',async t=>{
  const {fixture}=require('./device-tools-fixture.cjs');
  const browser=await engine.launch(engine===chromium&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await fixture(browser,{lang:'ar',setup:()=>{
    window.WFMarkChatApp=true;
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:()=>{throw Error('unexpected request');}}});
  }});
  page.setDefaultTimeout(3200);
  await page.evaluate(()=>document.documentElement.dataset.wfChatApp='');
  await page.addStyleTag({path:path.join(__dirname,'../chat/access.css')});
  await page.locator('[data-wf-app-permissions]').click();
  for(const [width,height,theme] of [[320,568,'light'],[568,320,'dark'],[390,844,'dark'],[1024,768,'light']]){
    await page.evaluate(v=>document.documentElement.dataset.theme=v,theme);
    await page.setViewportSize({width,height});
    const d=page.locator('#wfAppPermissions');
    assert.equal(await d.locator('.wf-permission-action').first().evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(9, 116, 110)');
    await d.locator('[data-permission=personal-location]').scrollIntoViewIfNeeded();
    assert(await d.evaluate(node=>{
      const list=node.querySelector('.wf-permission-list'),close=node.querySelector('.wf-device-close').getBoundingClientRect();
      return list.clientHeight>=64&&list.clientWidth>=list.scrollWidth-1&&node.scrollHeight<=node.clientHeight+2&&close.top>=0;
    }));
  }
  await page.locator('#wfAppPermissions .wf-device-close').click();
  assert.equal(await page.locator('#wfAppPermissions').count(),0);
});

test('Ringing without display: user fixes full screen and channel independently, without requesting media',async t=>{
  const page=await setup(t,chromium,true,'ar');
  const area=page.locator('.wow-call-display');
  await area.getByText(/يرن الهاتف/).waitFor();
  await area.locator('[data-call-setting=fullScreen]').tap();
  await area.locator('[data-call-setting=fullScreen]').waitFor({state:'hidden'});
  await area.getByText(/أهميتها/).waitFor();
  await area.locator('[data-call-setting=callChannel]').tap();
  await area.getByText(/بملء الشاشة مفعّل/).waitFor();
  assert.deepEqual(await page.evaluate(()=>calls),['status','fullScreen','callChannel']);
});
test('Native display check is quiet, scoped and never opens settings itself',async t=>{
  const page=await setup(t,chromium,true,'tr');
  await page.evaluate(()=>{
    document.querySelector('#wfChatAccess').close();
    Object.defineProperty(navigator,'userAgent',{value:'Android WowPermissions/1'});
    const home=document.createElement('main');home.id='page-chat';home.className='active';home.append(document.createElement('ul'));document.body.append(home);
    state.notifications=true;user='recipient';calls.length=0;
  });
  await page.waitForSelector('#wfChatAccess',{state:'detached'});
  await page.evaluate(()=>WOWChatSetup.offer(document.querySelector('ul')));
  await page.locator('#wowCallDisplay').waitFor();
  assert.deepEqual(await page.evaluate(()=>calls),['status']);
  await page.locator('#wowCallDisplay button').first().tap();
  await page.locator('#wfChatAccess [data-call-setting=fullScreen]').waitFor();
  assert.deepEqual(await page.evaluate(()=>calls),['status','status']);
});
