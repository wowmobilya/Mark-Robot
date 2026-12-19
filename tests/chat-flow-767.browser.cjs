'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const {prepare,screenshot,webKit}=require('./fixtures/chat-reentry.cjs');

const bytes=9*1048576;
const sample=name=>({id:randomUUID(),kind:'archive',mime:'application/zip',name,bytes,multipart:true});
const action='.wf-chat-offline-action';
async function createPage(t,width,lang){
  const browser=await (webKit?webkit:chromium).launch(webKit?{}:{executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:850},hasTouch:true,isMobile:width<500,
    reducedMotion:lang==='ar'?'reduce':'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
  page.setDefaultTimeout(7000);
  await page.route('**/*',route=>route.abort());
  return page;
}
async function setup(t,width,lang){
  const page=await createPage(t,width,lang);
  await prepare(page,{lang,samples:[sample('drawings.zip'),sample('Workshop-blueprints-تصميم-المستودع-2026-version-12.zip')],beforeOpen:()=>{
    window.WFMarkChatApp=true;document.documentElement.dataset.wfChatApp='';
    const mount=WFChat.mount;
    window.downloads=[];window.opens=0;window.aborts=0;window.alerts=[];
    WFChat.mount=ctx=>mount({...ctx,api:{...ctx.api,
      notify:(message,type)=>alerts.push([message,type]),
      subscribeReceipts:fn=>{window.receipt=fn;return ctx.api.subscribeReceipts?.(fn);},
      localChatMedia:{...ctx.api.localChatMedia,
      async cacheLarge(message,params,{signal,onProgress,onNotSaved}){
        downloads.push(message.id);
        onProgress(message.asset.bytes/4,message.asset.bytes);
        return new Promise((resolve,reject)=>{
          window.finish=()=>resolve(true);
          window.noSpace=()=>{onNotSaved();resolve(false);};
          signal.addEventListener('abort',()=>{aborts++;reject(new DOMException('Cancelled','AbortError'));},{once:true});
        });
      },
      async openLarge(message){
        opens++;return new Blob([new Uint8Array(message.asset.bytes)],{type:message.asset.mime});
      }
    }}});
  }});
  await page.locator('[data-msg="64"] '+action).waitFor();
  return page;
}
for(const [width,lang] of [[360,'ar'],[820,'en'],[1366,'ar']]){
  test('inline transfer leaves composer usable, supports pause and explicit open at '+width,async t=>{
    const p=await setup(t,width,lang);
    const row=p.locator('[data-msg="64"]'),button=row.locator(action),file=row.locator('.wf-chat-transfer-file');
    assert.deepEqual(await p.evaluate(()=>downloads),[]);
    const rect=await button.boundingBox();
    assert.ok(rect.width>=44&&rect.height>=44);
    assert.ok(await row.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await button.tap();
    await file.getByText(/25%/).waitFor();
    assert.equal(await p.locator('dialog[open]').count(),0);
    const composer=p.locator('.wf-chat-composer textarea');
    await composer.fill('مسودة أثناء التنزيل');
    await screenshot(p,'inline-'+width);
    await button.tap();
    assert.equal(await button.getAttribute('data-cache-state'),'paused');
    assert.equal(await p.evaluate(()=>aborts),1);
    await button.press('Enter');
    await file.getByText(/25%/).waitFor();
    await p.evaluate(()=>finish());
    await row.locator('[data-cache-state="ready"]').waitFor();
    assert.equal(await composer.inputValue(),'مسودة أثناء التنزيل');
    assert.equal(await p.evaluate(()=>opens),0);
    assert.equal((await button.boundingBox()).width,rect.width);
    await file.press('Space');
    await p.locator('.wf-chat-transfer-dialog[open]').waitFor();
    assert.equal(await p.evaluate(()=>opens),1);
  });
}
test('only the selected transfer retries after reconnect and revocation aborts it',async t=>{
  const p=await setup(t,390,'en');
  const first=p.locator(action).first(),last=p.locator(action).last();
  await first.tap();await last.tap();
  assert.equal(await first.getAttribute('data-cache-state'),'paused');
  await p.context().setOffline(true);
  await p.locator('[data-cache-state="waiting"]').waitFor();
  await p.context().setOffline(false);
  await p.waitForFunction(()=>downloads.length===3);
  assert.deepEqual(await p.evaluate(()=>downloads),['63','64','64']);
  await p.evaluate(()=>noSpace());
  await p.locator('[data-cache-state="retry"]').waitFor();
  assert.equal(await p.locator('[data-cache-state="ready"]').count(),0);
  await last.tap();
  await p.waitForFunction(()=>downloads.length===4);
  await p.evaluate(()=>{window.allowed=false;dispatchEvent(new Event('wf-account-access-change'));});
  await p.waitForFunction(()=>aborts===3);
  assert.equal(await p.locator(action).count(),0);
});

test('receipt alerts distinguish cloud storage from device storage',async t=>{
  const p=await setup(t,390,'en');
  const notices=await p.evaluate(()=>{
    for(const errorCode of ['CHAT_STORAGE_LIMIT_REACHED','STORAGE_LIMIT_REACHED','INVALID_STORAGE_QUOTA']){
      receipt({requestId:crypto.randomUUID(),action:'chat.sendFile',status:'failed',errorCode});
    }
    return alerts.slice(-3);
  });
  assert.deepEqual(notices,Array(3).fill(['Cloud storage is full.','error']));
});

test('offline save resumes at the missing part and reopens after remount without another download',async t=>{
  const p=await createPage(t,390,'en');p.setDefaultTimeout(14000);
  const asset=sample('workshop.zip'),requests=[];
  const parts=[4,4,1].map((n,i)=>Buffer.alloc(n*1048576,i+1));
  await p.route('https://private.test/storage/**',route=>{
    const index=Number(new URL(route.request().url()).pathname.split('/').pop());requests.push(index);
    return route.fulfill({body:parts[index],contentType:'application/octet-stream',headers:{'access-control-allow-origin':'*'}});
  });
  await p.addInitScript(handles=>{window.handles=handles;},parts.map((part,index)=>({
    id:asset.id,bytes:part.length,digest:createHash('sha256').update(part).digest('hex'),
    url:'https://private.test/storage/v1/object/sign/mark-robot-private/'+index+'?token=fixture'
  })));
  await prepare(p,{samples:[asset],beforeOpen:()=>{
    window.WFMarkChatApp=true;document.documentElement.dataset.wfChatApp='';
    const remote=WFCloud.request;
    WFCloud.request=async(action,payload,...rest)=>{
      if(action!=='chat.parts.open')return remote(action,payload,...rest);
      if(payload.index===1&&!window.release)await new Promise(resolve=>{window.release=resolve;});
      return {...handles[payload.index],expiresAt:new Date(Date.now()+60000).toISOString()};
    };
    window.WOWChatPhoneFiles={save({blob}){
      Promise.all([0,4,8].map(async offset=>new Uint8Array(await blob.slice(offset*1048576,offset*1048576+1).arrayBuffer())[0]))
        .then(signature=>{window.copy=[blob.size,...signature];});
      return true;
    }};
  }});
  await p.locator(action).tap();
  await p.waitForFunction(()=>!!window.release);
  assert.deepEqual(requests,[0]);
  await p.locator(action).tap();
  await p.evaluate(()=>release());
  await p.locator('[data-cache-state="paused"]').press('Enter');
  await p.locator('[data-cache-state="ready"]').waitFor();
  assert.equal(await p.locator('dialog[open]').count(),0);
  assert.deepEqual(requests,[0,1,2]);
  await p.context().setOffline(true);
  await p.evaluate(()=>WFModules.open('chat',{roomId:room.id}));
  await p.locator('.wf-chat-transfer-file').tap();
  await p.locator('.wf-chat-transfer-dialog[open] .wf-collab-dialog-body>button').first().tap();
  await p.waitForFunction(()=>!!window.copy);
  assert.deepEqual(await p.evaluate(()=>copy),[bytes,1,2,3]);
  assert.deepEqual(requests,[0,1,2]);
});

test('a feed redraw keeps keyboard focus on the same file and same transfer action',async t=>{
  const p=await setup(t,360,'ar');
  for(const selector of [action,'.wf-chat-transfer-file']){
    // Resolve and focus in the same task. An async feed refresh can detach a
    // Playwright handle between lookup and evaluate, before the test even starts.
    const result=await p.evaluate(selector=>{
      const button=document.querySelector('[data-msg="64"] '+selector);
      button.focus({preventScroll:true});
      if(document.activeElement!==button)throw Error('Initial focus failed: '+selector);
      // Revalidate unchanged rights to synchronously rebuild all message nodes.
      dispatchEvent(new Event('wf-account-access-change'));
      const next=document.activeElement;
      return [!button.isConnected,next.closest('[data-msg]')?.dataset.msg,
        next.classList.contains('wf-chat-offline-action')?'save':'open'];
    },selector);
    assert.deepEqual(result,[true,'64',selector===action?'save':'open']);
    // Using locator.press would refocus a replacement node and mask the bug.
    await p.keyboard.press('Enter');
    if(selector===action)await p.locator('[data-msg="64"] [data-cache-state="active"]').waitFor();
  }
  await p.locator('.wf-chat-transfer-dialog[open]').waitFor();
  assert.deepEqual(await p.evaluate(()=>[downloads,aborts,opens]),[['64'],1,1]);
});
