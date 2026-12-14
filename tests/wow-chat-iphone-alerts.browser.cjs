'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {webkit}=require('playwright');

const dialog='#wfChatAccess',alerts=dialog+' [data-permission=notifications]';
async function fixture(browser,lang,{wrapper=false,standalone=true,supported=true,permission='default',status='ready',bound=false}={}){
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true,reducedMotion:lang==='ar'?'reduce':'no-preference',
    userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_7 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1'+(wrapper?' WowChatIOS/1':'')});
  page.setDefaultTimeout(4200);
  await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html data-wf-account-state="ready" data-wf-chat-app><meta name="viewport" content="width=device-width,initial-scale=1"><body><button id="open">Open</button></body></html>'}));
  await page.goto('https://test.invalid/chat/');
  await page.evaluate(({lang,standalone,supported,permission,status,bound})=>{
    const html=document.documentElement;html.lang=lang;html.dir=lang==='ar'?'rtl':'ltr';html.dataset.theme=lang==='ar'?'dark':'light';
    Object.defineProperty(navigator,'standalone',{value:standalone});
    Object.defineProperty(window,'PushManager',{value:supported?function(){}:undefined});
    Object.defineProperty(window,'Notification',{value:{permission}});
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:()=>{throw Error('already granted');}}});
    Object.defineProperty(navigator,'permissions',{value:{query:async()=>({state:'granted'})}});
    window.WFMarkChatApp=true;
    window.WFAccountAccess={actor:()=>({id:'test'}),canRoute:()=>true};
    window.requests=[];window.listeners=[];
    window.snap={status,bound,canEnable:status==='ready',canTest:status==='enabled'&&bound};
    window.WFPush={getSnapshot:()=>snap,subscribe:f=>{listeners.push(f);return ()=>listeners.splice(listeners.indexOf(f),1);},
      enable:async()=>{
        requests.push(['enable',navigator.userActivation.isActive]);
        Notification.permission='granted';
        Object.assign(snap,{status:'enabled',bound:true,canTest:true,canEnable:false});
      },
      test:async()=>{requests.push(['test',navigator.userActivation.isActive]);snap.feedback='testQueued';}
    };
    document.querySelector('button').onclick=()=>WOWChatSetup.open();
  },{lang,standalone,supported,permission,status,bound});
  await page.addStyleTag({path:path.resolve(__dirname,'../chat/access.css')});
  for(const file of ['modules/platform/push/wow-push-settings.js','chat/app.js'])await page.addScriptTag({path:path.resolve(__dirname,'..',file)});
  await page.locator('#open').tap();
  await page.locator(dialog+'[aria-busy=false]').waitFor();
  return page;
}

test('iPhone browser tabs guide Home Screen installation in five languages without prompting or retry loops',async t=>{
  const browser=await webkit.launch();t.after(()=>browser.close());
  for(const lang of ['ar','en','tr','fr','ru']){
    const page=await fixture(browser,lang,{standalone:false});
    assert.equal(await page.locator(dialog).getAttribute('data-push-state'),'install');
    assert.match(await page.locator('[role=status]').textContent(),/Safari/);
    assert(await page.locator(alerts).isDisabled());
    for(const [width,height] of [[320,568],[568,320],[820,1180]]){
      await page.setViewportSize({width,height});
      assert(await page.locator(dialog).evaluate(d=>{
        const list=d.querySelector('.wow-access-list'),cta=d.querySelector(':scope>button').getBoundingClientRect();
        return d.scrollWidth<=d.clientWidth+1&&list.scrollWidth<=list.clientWidth+1&&cta.bottom<=innerHeight+1;
      }));
    }
    await page.locator(dialog+'>button').tap();
    await page.locator(dialog).waitFor({state:'detached'});
    assert.deepEqual(await page.evaluate(()=>requests),[]);
    await page.close();
  }
});

test('iPhone Home Screen app registers only on a real tap and reports a queued test separately from receipt',async t=>{
  const browser=await webkit.launch();t.after(()=>browser.close());
  for(const permission of ['default','granted']){
    const page=await fixture(browser,'en',{permission});
    assert.equal(await page.locator('progress').evaluate(n=>n.value),2);
    await page.evaluate(()=>document.querySelector('[data-permission=notifications]').click());
    assert.deepEqual(await page.evaluate(()=>requests),[]);
    await page.locator(permission==='granted'?dialog+'>button':alerts).tap();
    await page.locator(dialog+'[data-push-state=enabled]').waitFor();
    assert.equal(await page.locator('progress').evaluate(n=>n.value),3);
    assert.match(await page.locator('[role=status]').textContent(),/Focus/);
    await page.getByRole('button',{name:'Send a test notification'}).tap();
    await page.getByText(/A test notification was requested/).waitFor();
    assert.deepEqual(await page.evaluate(()=>requests),[['enable',true],['test',true]]);
    assert.equal(await page.locator('.wow-access-actions button:visible').count(),0);
    await page.close();
  }
});

test('iPhone denied, unsupported and unbound states never claim notifications are linked',async t=>{
  const browser=await webkit.launch();t.after(()=>browser.close());
  for(const [config,state] of [[{permission:'denied'},'denied'],[{supported:false},'unsupported'],[{permission:'granted',status:'enabled',bound:false},'unlinked']]){
    const page=await fixture(browser,'en',config);
    assert.equal(await page.locator(dialog).getAttribute('data-push-state'),state);
    assert.equal(await page.locator('progress').evaluate(n=>n.value),2);
    assert(await page.locator(alerts).isDisabled());
    assert.doesNotMatch(await page.locator('[role=status]').textContent(),/Alerts linked to account/);
    if(state!=='unlinked')assert.equal(await page.locator(dialog+'>button').getAttribute('data-action'),'done');
    if(state==='denied'){
      await page.evaluate(()=>{
        WFAccountAccess.canRoute=()=>false;
        document.dispatchEvent(new Event('visibilitychange'));
        Notification.permission='granted';
        Object.assign(snap,{status:'enabled',bound:true,canTest:true,canEnable:false});
        for(const listener of listeners)listener(snap);
        WFAccountAccess.canRoute=()=>true;
        dispatchEvent(new Event('wf-account-access-change'));
      });
      assert.equal(await page.locator(dialog).getAttribute('data-push-state'),'enabled');
    }
    assert.deepEqual(await page.evaluate(()=>requests),[]);
    await page.close();
  }
});

test('iOS wrapper never offers a web permission loop or claims native lock screen alerts',async t=>{
  const browser=await webkit.launch();t.after(()=>browser.close());
  for(const lang of ['ar','en','tr','fr','ru']){
    const page=await fixture(browser,lang,{wrapper:true,standalone:false,permission:'granted',status:'enabled',bound:true});
    assert.equal(await page.locator(dialog).getAttribute('data-push-state'),'wrapper');
    assert.match(await page.locator('[role=status]').textContent(),/Safari/);
    assert(await page.locator(alerts).isDisabled());
    assert.deepEqual(await page.evaluate(()=>requests),[]);
    await page.close();
  }
});
