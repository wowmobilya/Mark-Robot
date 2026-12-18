'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
const root=path.resolve(__dirname,'..');

async function fixture(t,width,lang,fail=false,focused=true){
  const browser=await engine.launch(engine===webkit?{}:{executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:780},hasTouch:width<1000,reducedMotion:'no-preference'});
  page.setDefaultTimeout(7500);
  await page.route('https://timeline.test/',r=>r.fulfill({contentType:'text/html',body:
    '<!doctype html><html dir="'+(lang==='ar'?'rtl':'ltr')+'" lang="'+lang+'"><meta name="viewport" content="width=device-width,initial-scale=1"><main id="page-chat" class="page active"><div id="mount"></div></main></html>'}));
  await page.goto('https://timeline.test/');
  for(const file of ['ui-identity.css','ui-motion.css','modules/chat/styles.css'])await page.addStyleTag({path:path.join(root,file)});
  for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(({lang,fail,focused})=>{
    if(!focused)Object.defineProperty(document,'hasFocus',{configurable:true,value:()=>false});
    const me={id:crypto.randomUUID(),name:'Me',role:'owner'},authorId=crypto.randomUUID();
    const room={id:crypto.randomUUID(),name:'Workshop',role:'owner',kind:'group'};
    const rows=Array.from({length:100},(_,i)=>({id:String(i+1),roomId:room.id,authorId,author:'Worker',text:'Line '+(i+1),createdAt:new Date(Date.now()-1000*(100-i)).toISOString()}));
    const state=window.fixture={pages:[],reads:[],receipts:[],fail,hold:false,release:[]};
    const api={can:()=>true,getSession:()=>({authenticated:true,currentAccount:me,userId:me.id}),async request(action,p){
      if(action==='chat.init')return {me};
      if(action==='chat.rooms')return {rooms:[room]};
      if(action==='chat.feed'){
        state.pages.push(p.before);
        if(state.hold)await new Promise(resolve=>state.release.push(resolve));
        return {messages:structuredClone(p.before?rows.slice(0,50):rows.slice(50)),more:!p.before,prefs:{readId:'0',wallpaper:'plain',draft:'',draftRevision:'1'}};
      }
      if(action==='chat.read'||action==='chat.receipts'&&p.state==='read'){
        if(action==='chat.read')state.reads.push(p.messageId);
        else state.receipts.push(p.messageIds);
        if(state.fail)throw Object.assign(Error('NETWORK'),{code:'NETWORK'});
      }
      return {};
    }};
    state.view=WFChat.mount({api,lang,container:document.querySelector('#mount'),params:{roomId:room.id}});
  },{lang,fail,focused});
  await page.locator('[data-msg="100"]').waitFor();
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  return page;
}

test('scroll bursts share one viewport pass and a failed read does not retry on every frame',async t=>{
  const page=await fixture(t,360,'ar',true);
  const stats=await page.evaluate(async()=>{
    const feed=document.querySelector('.wf-chat-feed');
    let scans=0,measurements=0;
    const query=feed.querySelectorAll;
    for(const row of feed.querySelectorAll('[data-msg]')){
      const bounds=row.getBoundingClientRect;
      row.getBoundingClientRect=()=>{measurements++;return bounds.call(row);};
    }
    feed.querySelectorAll=selector=>{
      if(selector.includes('data-msg')||selector.includes('data-timeline-key'))scans++;
      return query.call(feed,selector);
    };
    for(let frame=0;frame<8;frame++){
      for(let i=0;i<3;i++)feed.dispatchEvent(new Event('scroll'));
      await new Promise(requestAnimationFrame);
    }
    return {scans,measurements,reads:fixture.reads.length,receipts:fixture.receipts.length};
  });
  t.diagnostic(JSON.stringify(stats));
  assert.ok(stats.scans<=8);
  assert.equal(stats.reads,1);
  assert.equal(stats.receipts,1);
  await page.evaluate(()=>{fixture.fail=false;dispatchEvent(new Event('online'));});
  await page.waitForFunction(()=>fixture.reads.length===2&&fixture.receipts.length===2);
  const ids=await page.evaluate(()=>fixture.receipts.at(-1));
  assert.ok(ids.includes('100')&&!ids.includes('51'));
});

test('Latest honors the app motion setting with a keyboard jump',async t=>{
  const page=await fixture(t,820,'en');
  await page.locator('.wf-chat-feed').evaluate(feed=>{
    document.documentElement.dataset.wfMotion='reduced';
    const scroll=feed.scrollTo;
    feed.scrollTo=options=>{fixture.behavior=options.behavior;scroll.call(feed,options);};
    feed.scrollTop=0;
  });
  const button=page.locator('.wf-chat-latest');
  await button.waitFor();
  await button.press('Enter');
  await page.waitForFunction(()=>fixture.behavior);
  assert.equal(await page.evaluate(()=>fixture.behavior),'instant');
  await button.waitFor({state:'hidden'});
});

test('a second tap during a pending history request does not create a duplicate page',async t=>{
  const page=await fixture(t,1280,'en');
  await page.locator('.wf-chat-paging button').first().evaluate(button=>{
    fixture.hold=true;
    button.click();button.click();
  });
  await page.waitForFunction(()=>fixture.release.length);
  const requests=await page.evaluate(()=>{
    fixture.hold=false;fixture.release.forEach(resolve=>resolve());
    return fixture.pages.filter(Boolean);
  });
  assert.deepEqual(requests,['51']);
  await page.locator('[data-msg="50"]').waitFor();
  await page.locator('.wf-chat-paging button').first().click();
  await page.locator('[data-msg="100"]').waitFor();
});


test('active scrolling reads visible incoming rows once and drops a queued frame on disposal',async t=>{
  const page=await fixture(t,390,'ar');
  const result=await page.evaluate(async()=>{
    const feed=document.querySelector('.wf-chat-feed'),next=()=>new Promise(requestAnimationFrame);
    const seen=()=>fixture.receipts.flat();
    const before=seen();
    feed.scrollTop=0;
    await next();await next();
    const bounds=feed.getBoundingClientRect();
    const visible=Array.from(feed.querySelectorAll('[data-msg]')).filter(row=>{
      const r=row.getBoundingClientRect();
      return Math.min(bounds.bottom,r.bottom)-Math.max(bounds.top,r.top)>=Math.min(32,r.height/2);
    }).map(row=>row.dataset.msg);
    const after=seen().slice(before.length);
    feed.scrollTop=feed.scrollHeight/2;
    feed.dispatchEvent(new Event('scroll'));
    fixture.view.dispose();
    await next();await next();
    return {before,after,visible,afterDispose:seen().slice(before.length+after.length)};
  });
  assert.ok(result.before.includes('100')&&!result.before.includes('51'));
  assert.ok(result.after.includes('51'));
  assert.deepEqual(result.after,result.visible);
  assert.deepEqual(result.afterDispose,[]);
});


test('a visible but unfocused window acknowledges neither rows nor cursor until focus returns',async t=>{
  const page=await fixture(t,1280,'en',false,false);
  const counts=()=>page.evaluate(()=>[fixture.reads.length,fixture.receipts.length]);
  assert.deepEqual(await counts(),[0,0]);
  await page.evaluate(()=>{delete document.hasFocus;dispatchEvent(new Event('focus'));});
  await page.waitForFunction(()=>fixture.reads.includes('100')&&fixture.receipts.flat().includes('100'));
  assert.deepEqual(await counts(),[1,1]);
});
