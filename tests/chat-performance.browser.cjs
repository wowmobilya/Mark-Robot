'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;

test('inbox ranking bounds role reads per render, preserves order and rechecks later changes',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.request().url()==='https://chat.test/'?route.fulfill({
    contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl" data-wf-chat-app><meta name="viewport" content="width=device-width,initial-scale=1"><main><section id="page-chat" class="page active"><div id="mount"></div></section></main></html>'
  }):route.abort());
  await page.goto('https://chat.test/');
  for(const f of ['modules/chat/styles.css','chat/access.css'])await page.addStyleTag({path:path.join(root,f)});
  for(const f of ['modules/files/core.js','modules/chat/core.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(root,f)});
  const count=240;
  await page.evaluate(count=>{
    window.WFMarkChatApp=true;
    const me={id:crypto.randomUUID(),name:'Test',role:'owner'};
    const session={authenticated:true,currentAccount:me,userId:me.id,workspaceId:'fixture',sessionVersion:1};
    const state=window.fixture={reads:0,permissions:0,mayEdit:true,me,rooms:Array.from({length:count},(_,i)=>({
      id:crypto.randomUUID(),name:'فريق '+i,kind:i%2?'direct':'group',role:'owner',
      followUp:i%3===0?'delivery':null,unread:i%4!==0?1:0,
      last:{id:String(i+1),text:'طلب تجريبي '+i,incoming:true,mentionedMe:i%5===0}
    }))};
    state.view=WFChat.mount({lang:'ar',container:document.querySelector('#mount'),api:{
      can(key){if(key==='chat.edit'){state.permissions++;return state.mayEdit;}return true;},
      getSession(){state.reads++;return session;},
      async request(action){
        if(action==='chat.init')return {me};
        if(action==='chat.rooms')return {rooms:structuredClone(state.rooms)};
        return {};
      }
    }});
  },count);
  await page.waitForFunction(n=>document.querySelectorAll('.wf-chat-room[data-room-id]').length===n,count);
  const results=await page.evaluate(()=>{
    const all=document.querySelector('[data-inbox-filter=allChats]');
    function select(key){
      const button=document.querySelector('[data-inbox-filter="'+key+'"]');
      fixture.permissions=fixture.reads=0;
      button.click();
      const {reads,permissions}=fixture;
      const visible=Array.from(document.querySelectorAll('.wf-chat-room[data-room-id]'),b=>b.dataset.roomId);
      return {reads,permissions,visible};
    }
    const ranked=select('priority');
    const follow=select('followUp');
    all.click();
    fixture.me.role='customer';
    const changed=select('priority');
    fixture.mayEdit=false;
    const denied=select('replyQueue');
    fixture.me.role='owner';
    fixture.mayEdit=true;
    const restored=select('priority');
    const allowed=select('replyQueue');
    const search=document.querySelector('.wf-chat-room-search input');
    search.value='٢٣٩';
    search.dispatchEvent(new Event('input',{bubbles:true}));
    const visible=Array.from(document.querySelectorAll('.wf-chat-room[data-room-id]'),b=>b.dataset.roomId);
    return {ids:fixture.rooms.map(r=>r.id),ranked,follow,changed,denied,restored,allowed,visible};
  });
  const {ids,ranked,follow,changed}=results;
  function expected(staff){
    const values=[];
    for(let i=0;i<count;i++){
      const unread=i%4!==0;
      const rank=(unread&&i%5===0?16:0)+(unread?4:0)+(i%3===0&&staff?2:0)+(unread&&i%2?1:0);
      if(rank)values.push({id:ids[i],rank});
    }
    return values.sort((a,b)=>b.rank-a.rank).map(m=>m.id);
  }
  assert.deepEqual(ranked.visible,expected(true));
  assert.deepEqual(follow.visible,ids.filter((_,i)=>i%3===0));
  assert.deepEqual(changed.visible,expected(false));
  assert.deepEqual(results.restored.visible,ranked.visible);
  assert.deepEqual(results.denied.visible,[]);
  assert.deepEqual(results.allowed.visible,ids.filter((_,i)=>i%2===1||i%5===0));
  assert.deepEqual(results.visible,[ids[239]]);
  assert.deepEqual(errors,[]);
  for(const {reads,permissions} of [ranked,follow,changed,results.denied,results.restored,results.allowed]){
    // Allow fixed-cost checks from companion features, never one per row/comparison.
    assert.ok(reads<=16&&permissions<=16,'session reads '+reads+', edit checks '+permissions);
  }
});

test('opening two months of daily messages publishes one batch and bounds date and icon setup',async t=>{
  const {prepare}=require('./fixtures/chat-reentry.cjs');
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.abort());
  await prepare(page,{lang:'ar',beforeOpen:()=>{
    window.WFMarkChatApp=true;
    document.documentElement.dataset.wfChatApp='';
    const request=WFCloud.request.bind(WFCloud);
    window.probe={batchSizes:[],days:0,svg:0};
    WFCloud.request=async(action,...args)=>{
      const result=await request(action,...args);
      if(action==='chat.feed'){
        for(const [i,m] of result.messages.entries())m.createdAt=new Date(Date.UTC(2025,0,i+1,12)).toISOString();
        if(!probe.observing){
          probe.observing=true;
          const feed=document.querySelector('.wf-chat-feed');
          new MutationObserver(changes=>{
            for(const change of changes){
              const messages=[...change.addedNodes].filter(node=>node.dataset?.msg);
              if(messages.length)probe.batchSizes.push(messages.length);
            }
          }).observe(feed,{childList:true});
          const create=document.createElementNS.bind(document);
          document.createElementNS=(ns,tag,...rest)=>{
            if(tag==='svg')probe.svg++;
            return create(ns,tag,...rest);
          };
          Intl.DateTimeFormat=new Proxy(Intl.DateTimeFormat,{construct(target,args){
            if(args[1]?.dateStyle==='medium')probe.days++;
            return new target(...args);
          }});
        }
      }
      return result;
    };
  }});
  await page.locator('[data-msg="64"]').waitFor();
  const data=await page.evaluate(()=>{
    const rows=[...document.querySelectorAll('.wf-chat-feed [data-msg]')];
    const dates=rows.map(row=>row.previousElementSibling);
    const glyphs=rows.map(row=>row.querySelector('.wf-chat-swipe-reply svg path'));
    const shape=glyphs[1].getAttribute('d');
    glyphs[0].removeAttribute('d');
    return {...probe,length:rows.length,independent:glyphs.slice(1).every(node=>node.getAttribute('d')===shape),
      labels:dates.every((el,i)=>el.matches('.wf-chat-day')&&el.textContent&&el.dateTime===new Date(Date.UTC(2025,0,i+1,12)).toISOString())};
  });
  t.diagnostic(JSON.stringify(data));
  assert.equal(data.length,64);
  assert.equal(data.labels,true);
  assert.equal(data.independent,true);
  assert.deepEqual(data.batchSizes,[64]);
  assert.ok(data.days<=1);
  assert.ok(data.svg<32);
  assert.deepEqual(errors,[]);
});
