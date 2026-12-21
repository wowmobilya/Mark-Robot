'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;

async function inbox(t){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.request().url()==='https://chat.test/'?route.fulfill({
    contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl" data-wf-chat-app><meta name="viewport" content="width=device-width,initial-scale=1"><main><section id="page-chat" class="page active"><div id="mount" class="wf-ops-body"></div></section></main></html>'
  }):route.abort());
  await page.goto('https://chat.test/');
  for(const f of ['modules/chat/styles.css','chat/access.css'])await page.addStyleTag({path:path.join(root,f)});
  for(const f of ['modules/files/core.js','modules/chat/core.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(root,f)});
  const count=800;
  await page.evaluate(count=>{
    window.WFMarkChatApp=true;
    const me={id:crypto.randomUUID(),name:'Test',role:'owner'};
    const session={authenticated:true,currentAccount:me,userId:me.id,workspaceId:crypto.randomUUID(),sessionVersion:1};
    const state=window.fixture={me,feeds:0,rooms:Array.from({length:count},(_,i)=>({
      id:crypto.randomUUID(),name:'فريق '+i,kind:'group',role:'owner',followUp:i===0?'delivery':null,
      last:{id:String(i+1),text:'موعد التسليم '+i+' '+('قطعة '.repeat(40)),incoming:true,
        expiresAt:i===0?new Date(Date.now()+120000).toISOString():null}
    }))};
    state.view=WFChat.mount({lang:'ar',container:document.querySelector('#mount'),api:{
      can:()=>true,getSession:()=>session,
      async request(action){
        if(action==='chat.init')return {me};
        if(action==='chat.rooms')return {rooms:structuredClone(state.rooms)};
        if(action==='chat.feed'){
          state.feeds++;
          return {messages:[],more:false,prefs:{readId:'0',wallpaper:'plain',draft:'',draftRevision:'1'}};
        }
        return {};
      }
    }});
  },count);
  await page.waitForFunction(n=>document.querySelectorAll('.wf-chat-room[data-room-id]').length===n,count);
  return {page,errors,count};
}

test('rapid chat navigation after inbox search skips roster serialization and keeps expiry and roles live',async t=>{
  const {page,errors,count}=await inbox(t);
  const stats=await page.evaluate(count=>{
    const search=document.querySelector('.wf-chat-room-search input');
    search.value='فريق';
    search.dispatchEvent(new Event('input',{bubbles:true}));
    const rows=[...document.querySelectorAll('.wf-chat-room[data-room-id]')];
    const first=rows[0];
    let wholeInbox=0,previews=0;
    const original=JSON.stringify;
    JSON.stringify=function(value,...rest){
      if(Array.isArray(value)){
        if((value.length===count&&value[0]?.last)||value.some(x=>Array.isArray(x)&&x.length===count&&x[0]?.last))wholeInbox++;
        if(value.some(x=>x?.last?.text))previews++;
      }
      return original.call(JSON,value,...rest);
    };
    try{
      for(let i=0;i<10;i++){
        const row=rows[i%2?count-1:0];
        row.click();
        if(row.getAttribute('aria-current')!=='page')throw Error('wrong selection');
        const back=document.querySelector('.wf-chat-back');
        back.click();
        if(row.getAttribute('aria-current')!=='false')throw Error('stale selection');
      }
    }finally{JSON.stringify=original;}
    const previous=first.textContent.includes('موعد التسليم')&&!!first.querySelector('.wf-chat-stage');
    const now=Date.now;
    Date.now=()=>now()+180000;
    fixture.me.role='customer';
    rows[1].click();
    Date.now=now;
    return {wholeInbox,previews,previous,feeds:fixture.feeds,
      expired:!first.textContent.includes('موعد التسليم'),roleChanged:!first.querySelector('.wf-chat-stage'),
      search:search.value};
  },count);
  t.diagnostic(JSON.stringify(stats));
  assert.equal(stats.previous,true);
  assert.equal(stats.expired,true);
  assert.equal(stats.roleChanged,true);
  assert.equal(stats.search,'فريق');
  assert.equal(stats.feeds,11);
  assert.equal(stats.wholeInbox,0);
  assert.equal(stats.previews,0);
  assert.deepEqual(errors,[]);
});

test('touch return preserves the last visible row and hidden inbox controls cannot receive focus',async t=>{
  const {page,errors}=await inbox(t);
  await page.evaluate(()=>{
    const box=document.querySelector('.wf-chat-rooms');
    box.scrollTop=box.scrollHeight;
    window.topBefore=box.scrollTop;
    if(topBefore===0)throw Error('no scroll box');
    window.presses=[];
    window.addEventListener('click',event=>{
      const ts=performance.now();
      if(!event.target.closest('.wf-chat-back'))topBefore=box.scrollTop;
      const what=event.target.closest('.wf-chat-back')?'back':'open';
      requestAnimationFrame(()=>requestAnimationFrame(()=>presses.push([what,Math.round(performance.now()-ts)])));
    },true);
  });
  const row=page.locator('.wf-chat-room[data-room-id]').last();
  for(let i=0;i<4;i++){
    await row.tap();
    const back=page.locator('.wf-chat-back');
    await back.waitFor();
    await page.waitForFunction(n=>presses.length>=n,2*i+1);
    assert(await row.isHidden(),'hidden row');
    assert.equal(await row.evaluate(r=>{r.focus();return document.activeElement===r}),false,'hidden row focus');
    assert.equal(await page.getByRole('button',{name:/فريق 799/}).count(),0);
    await back.tap();
    await page.waitForFunction(n=>presses.length>=n,2*i+2);
    await row.waitFor();
    const jump=await page.evaluate(()=>document.querySelector('.wf-chat-rooms').scrollTop-topBefore);
    assert(Math.abs(jump)<2,'scroll shift '+jump);
  }
  t.diagnostic(JSON.stringify(await page.evaluate(()=>({presses,topBefore}))));
  assert.deepEqual(errors,[]);
});
