'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const path=require('node:path');
const {prepare,screenshot,launch}=require('./fixtures/chat-reentry.cjs');

async function openChat(t,width=360,lang='ar'){
  const browser=await launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:800},hasTouch:true,isMobile:width<500,
    reducedMotion:lang==='ar'?'reduce':'no-preference'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  t.after(()=>assert.deepEqual(errors,[]));
  page.setDefaultTimeout(6500);
  await page.route('**/*',route=>route.abort());
  const sample={id:randomUUID(),kind:'archive',mime:'application/zip',name:'workshop.zip',bytes:9*1048576,multipart:true};
  await prepare(page,{lang,samples:[sample],beforeOpen:()=>{
    window.WFMarkChatApp=true;document.documentElement.dataset.wfChatApp='';
    window.nav={incoming:false,held:false,pages:[],aborts:0};
    const mount=WFChat.mount;
    WFChat.mount=ctx=>mount({...ctx,api:{...ctx.api,
      async request(action,payload,options){
        const result=await ctx.api.request(action,payload,options);
        if(action!=='chat.feed')return result;
        const rows=result.messages;
        rows[61].reply=rows[22];rows[60].reply=rows[3];
        if(payload.before){
          nav.pages.push(payload.before);
          if(nav.held)await new Promise(resolve=>nav.release=resolve);
          if(nav.failed)throw Object.assign(Error('OFFLINE_NOT_CACHED'),{code:'OFFLINE_NOT_CACHED'});
          return {...result,messages:rows.filter(m=>Number(m.id)<Number(payload.before)&&!nav.missing),more:false};
        }
        if(nav.incoming)rows.push({...rows[0],id:'65',text:'Incoming',createdAt:new Date().toISOString()},
          {...rows[0],id:'66',deleted:true,text:'',createdAt:new Date().toISOString()});
        return {...result,messages:rows.slice(nav.shifted?62:14),more:true};
      },
      localChatMedia:{...ctx.api.localChatMedia,async cacheLarge(message,params,{signal,onProgress}){
        onProgress(message.asset.bytes/4,message.asset.bytes);
        return new Promise((resolve,reject)=>{
          nav.finish=()=>resolve(true);
          signal.addEventListener('abort',()=>{nav.aborts++;reject(new DOMException('Cancelled','AbortError'));},{once:true});
        });
      }}
    }});
  }});
  await page.locator('[data-msg="64"] .wf-chat-offline-action').waitFor();
  await page.addScriptTag({path:path.join(__dirname,'../chat/scroll-progress.js')});
  await page.evaluate(()=>WOWScrollProgress.mount(document.querySelector('.wf-chat-feed'),()=>document.documentElement.lang));
  return page;
}
const quote=id=>'[data-msg="'+id+'"] .wf-chat-quote';
const rowTop=row=>row.getBoundingClientRect().top-row.closest('.wf-chat-feed').getBoundingClientRect().top;
for(const [width,lang,label] of [[360,'ar','العودة إلى الرد'],[820,'en','Back to reply'],[1366,'tr','Yanıta dön']]){
  test('reply round trip preserves transfer, offset and draft on '+width,async t=>{
    const p=await openChat(t,width,lang);
    const file=p.locator('[data-msg="64"] .wf-chat-offline-action'),composer=p.locator('.wf-chat-composer textarea');
    await file.tap();await p.waitForFunction(()=>!!nav.finish);
    await composer.fill('مسودة');await composer.blur();
    const origin=p.locator('[data-msg="62"]'),trigger=p.locator(quote(62));
    await trigger.scrollIntoViewIfNeeded();
    const initial=await origin.evaluate(rowTop);
    if(width===360)await trigger.tap();else await trigger.press('Enter');
    await p.locator('[data-msg="23"][data-notice-target]:focus').waitFor();
    const back=p.getByRole('button',{name:label,exact:true});
    await back.waitFor();
    const rect=await back.boundingBox();
    assert.ok(rect.width>=44&&rect.height>=44&&rect.x>=0&&rect.x+rect.width<=width);
    await screenshot(p,'return-'+width);
    if(width===360)await back.tap();else await back.press('Enter');
    await p.locator('[data-msg="62"][data-notice-target]:focus').waitFor();
    assert.ok(Math.abs(await origin.evaluate(rowTop)-initial)<=2);
    assert.equal(await back.count(),0);
    assert.equal(await composer.inputValue(),'مسودة');
    assert.equal(await file.getAttribute('data-cache-state'),'active');
    assert.equal(await p.evaluate(()=>nav.aborts),0);
    await p.evaluate(()=>nav.finish());
    await p.locator('[data-msg="64"] [data-cache-state="ready"]').waitFor();
  });
}
test('history return reopens the original page without an extra cursor',async t=>{
  const p=await openChat(t,390,'fr');
  await p.locator('[data-msg="64"] .wf-chat-offline-action').tap();
  await p.waitForFunction(()=>!!nav.finish);
  await p.locator(quote(61)).tap();
  await p.locator('[data-msg="4"]:focus').waitFor();
  assert.equal(await p.evaluate(()=>nav.aborts),1);
  await p.getByRole('button',{name:'Revenir à la réponse'}).tap();
  await p.locator('[data-msg="61"]:focus').waitFor();
  assert.equal(await p.locator('[data-cache-state="active"]').count(),0);
  assert.deepEqual(await p.evaluate(()=>nav.pages),['5']);
  assert.equal(await p.locator('.wf-chat-return').count(),0);
});
test('return still finds a reply displaced from the latest page',async t=>{
  const p=await openChat(t,390,'en');
  await p.locator(quote(61)).tap();
  await p.locator('[data-msg="4"]:focus').waitFor();
  await p.evaluate(()=>nav.shifted=true);
  await p.locator('.wf-chat-return').tap();
  await p.locator('[data-msg="61"]:focus').waitFor();
  assert.deepEqual(await p.evaluate(()=>nav.pages),['5','62']);
  await p.locator('.wf-chat-latest').tap();
  await p.locator('[data-msg="64"]').waitFor();
});
test('missing, failed and superseded history lookups leave the displayed feed intact',async t=>{
  const p=await openChat(t,820,'ru');
  const prior=p.locator(quote(61));
  await p.evaluate(()=>nav.missing=true);
  await prior.press('Enter');await p.getByText('Сообщение недоступно',{exact:true}).waitFor();
  await p.evaluate(()=>{nav.missing=false;nav.failed=true;});
  await prior.press('Enter');await p.waitForFunction(()=>nav.pages.length===2);
  await p.evaluate(()=>{nav.failed=false;nav.held=true;});
  await prior.evaluate(button=>{button.click();button.click();});
  await p.waitForFunction(()=>!!nav.release);
  await p.locator(quote(62)).press('Enter');
  await p.evaluate(()=>nav.release());
  await p.getByRole('button',{name:'Вернуться к ответу'}).press('Enter');
  await p.locator('[data-msg="62"]:focus').waitFor();
  assert.deepEqual(await p.evaluate(()=>nav.pages),['5','5','5']);
});
test('incoming count excludes deleted messages and Latest dismisses return',async t=>{
  const p=await openChat(t);
  await p.locator(quote(62)).tap();
  const back=p.locator('.wf-chat-return');
  await back.focus();
  await p.evaluate(()=>{nav.incoming=true;dispatchEvent(new Event('online'));});
  const badge=p.locator('.wf-chat-latest-count');
  await badge.waitFor();
  assert.equal(await badge.innerText(),'1');
  assert.notEqual(await badge.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
  assert.equal(await p.locator('[data-msg="23"][data-notice-target]').count(),1);
  assert.ok(await back.evaluate(button=>button===document.activeElement));
  await screenshot(p,'incoming');
  await p.locator('.wf-chat-latest').tap();
  await badge.waitFor({state:'hidden'});
  assert.equal(await back.count(),0);
  assert.ok(await p.locator('.wf-chat-feed').evaluate(box=>box.scrollHeight-box.scrollTop-box.clientHeight<2));
});
