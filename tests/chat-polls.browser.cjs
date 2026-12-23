'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright'),root=path.resolve(__dirname,'..'),webKit=process.env.BROWSER_ENGINE==='webkit';
test('chat attachment composer, server vote updates, saved results and accessible poll controls',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:410,height:800},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(5000);
  await page.route('**/*',r=>r.request().url()==='https://poll.test/'?r.fulfill({contentType:'text/html',body:'<!doctype html><main><section id="page-chat" class="page active"><div class="wf-ops-body"></div></section></main>'}):r.abort());
  await page.goto('https://poll.test/');
  for(const file of ['modules/chat/styles.css','modules/chat/polls.css'])await page.addStyleTag({path:path.join(root,file)});
  for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/polls.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(()=>{
    const me={id:crypto.randomUUID(),name:'Member',role:'custom'},room={id:crypto.randomUUID(),name:'Fixture',kind:'group',role:'member',unread:0};
    const session={mode:'remote',authenticated:true,authGeneration:1,role:me.role,currentAccount:me,userId:me.id,workspaceId:crypto.randomUUID(),sessionVersion:1};
    const f=window.fixture={writes:[],attempt:0,items:[],offline:false};
    const api={can:()=>true,getSession:()=>({...session,authenticated:!f.offline,offlineVerified:f.offline}),notify:()=>{},
      listOutbox:async()=>f.pending?[{action:'chat.send',roomId:room.id,poll:true,status:'pending',requestId:f.pending.requestId,queueId:'q'}]:[],
      getDraft:async()=>({payload:f.pending}),request:async(action,p={})=>{
      if(action==='chat.init')return {me};
      if(action==='chat.rooms')return {rooms:[room]};
      if(action==='chat.members')return {members:[]};
      if(action==='chat.feed')return {messages:structuredClone(f.items),prefs:{draft:'',draftRevision:'0',readId:'0',wallpaper:'plain'},readByPeer:'0'};
      if(action==='chat.send'){
        f.writes.push(p);if(!f.attempt++)throw Object.assign(Error('lost'),{code:'NETWORK'});
        if(f.offline){f.pending=p;return {queued:true,requestId:p.requestId};}
        f.items.push({id:'1',roomId:room.id,authorId:me.id,author:me.name,createdAt:new Date().toISOString(),requestId:p.requestId,text:p.text,
          poll:{yes:0,no:0,mine:null,revision:0}});return {id:'1'};
      }
      if(action==='chat.pollVote'){
        const result=f.items[0].poll;if(result.mine)result[result.mine]--;result[p.choice]++;result.mine=p.choice;result.revision++;
        f.writes.push(p);return {poll:{...result}};
      }
      return {};
    }};
    f.mount=()=>WFChat.mount({container:document.querySelector('.wf-ops-body'),api,lang:'en',params:{roomId:room.id}});
    f.instance=f.mount();
  });
  const draft=page.locator('.wf-chat-composer textarea');
  await draft.fill('Unsent ordinary message');
  await page.locator('.wf-chat-attachments > summary').click();
  await page.getByRole('button',{name:'Poll',exact:true}).click();
  const question='Proceed? <img src=x onerror=alert(1)>';
  await page.getByLabel('Question',{exact:true}).fill(question);
  const send=page.getByRole('button',{name:'Send poll'});
  await send.click();await page.getByText('Could not send the poll.',{exact:false}).waitFor();await send.click();
  const card=page.locator('.wf-chat-poll');await card.waitFor();
  assert.equal(await draft.inputValue(),'Unsent ordinary message');
  assert.equal(await card.locator('.wf-poll-question').textContent(),question);assert.equal(await card.locator('img').count(),0);
  await card.getByRole('button',{name:/^Yes/}).click();await page.waitForFunction(()=>document.querySelector('.wf-poll-option[aria-pressed=true]')?.textContent.startsWith('Yes'));
  await card.getByRole('button',{name:/^No/}).click();await page.waitForFunction(()=>document.querySelector('.wf-poll-option[aria-pressed=true]')?.textContent.startsWith('No'));
  const writes=await page.evaluate(()=>fixture.writes);
  assert.equal(writes[0].requestId,writes[1].requestId);assert.equal(writes[0].poll,true);
  assert.deepEqual(writes.slice(2).map(x=>[x.choice,x.revision]),[['yes',0],['no',1]]);
  assert.match(await card.getByRole('button',{name:/^No/}).textContent(),/100%/);
  assert.equal(await card.locator('.wf-poll-fill').first().evaluate(node=>getComputedStyle(node).transitionDuration),'0s');
  assert.deepEqual(await card.locator('.wf-poll-fill').evaluateAll(nodes=>nodes.map(n=>[n.style.transform,n.getAnimations().length])),[['scaleX(0)',0],['scaleX(1)',0]]);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.evaluate(()=>{
    const animate=Element.prototype.animate;fixture.animations=[];
    Element.prototype.animate=function(frames,options){
      if(this.classList.contains('wf-poll-fill'))fixture.animations.push(frames);
      return animate.call(this,frames,options);
    };
    fixture.items[0].poll.yes=3;dispatchEvent(new Event('online'));
  });
  await card.getByRole('button',{name:/Yes.*75%/}).waitFor();
  assert.equal(await page.evaluate(()=>fixture.animations.some(([start,end])=>start.transform==='scaleX(0)'&&end.transform==='scaleX(0.75)')),true);
  const fill=card.locator('.wf-poll-fill').first();
  await fill.evaluate(async node=>{await Promise.all(node.getAnimations().map(a=>a.finished));});
  for(const dir of ['ltr','rtl']){
    const output=await fill.evaluate((n,d)=>{
      n.parentElement.dir=d;
      const r=n.getBoundingClientRect(),track=n.parentElement.getBoundingClientRect();
      return [r.width/track.width,Math.abs(r[d==='rtl'?'right':'left']-track[d==='rtl'?'right':'left'])];
    },dir);
    assert.ok(Math.abs(output[0]-.75)<.01&&output[1]<1,dir+' fill aligns to logical start');
  }
  await page.evaluate(()=>{
    document.documentElement.dataset.wfMotion='reduced';
    fixture.animations=[];fixture.items[0].poll.yes=1;dispatchEvent(new Event('online'));
  });
  await card.getByRole('button',{name:/Yes.*50%/}).waitFor();
  assert.deepEqual(await page.evaluate(()=>fixture.animations),[]);
  assert.equal(await fill.evaluate(n=>n.style.transform),'scaleX(0.5)');
  await page.evaluate(()=>{fixture.instance.dispose();fixture.offline=true;fixture.instance=fixture.mount();});
  await card.getByText('Connect to vote.').waitFor();
  assert.equal(await card.getByRole('button',{name:/^No/}).getAttribute('aria-pressed'),'true');
  assert.equal(await card.getByRole('button',{name:/^Yes/}).isDisabled(),true);
  await page.locator('.wf-chat-attachments > summary').click();
  await page.getByRole('button',{name:'Poll',exact:true}).click();await page.getByLabel('Question',{exact:true}).fill('Prepare another shipment?');await send.click();
  const pending=page.locator('.wf-chat-status').filter({hasText:'Prepare another shipment?'});await pending.waitFor();
  assert.equal(await page.locator('.wf-chat-poll').count(),1);
  await page.evaluate(()=>{fixture.instance.dispose();fixture.instance=fixture.mount();});await pending.waitFor();
  assert.equal(await page.locator('.wf-chat-poll').count(),1);assert.deepEqual(errors,[]);
});
