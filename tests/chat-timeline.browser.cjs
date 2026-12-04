'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),webKit=process.env.BROWSER_ENGINE==='webkit';
const keys='[data-timeline-key]';
async function fixture(t,restoreQueued=false){
  const browser=await (webKit?webkit:chromium).launch(webKit?{}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:720}});
  await page.route('https://timeline.test/',r=>r.fulfill({contentType:'text/html',body:'<main id="page-chat"><div id="mount"></div></main>'}));await page.goto('https://timeline.test/');
  for(const script of ['modules/files/core.js','modules/chat/core.js','modules/chat/call-ui.js','modules/chat/thread-reader.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(root,script)});
  await page.addStyleTag({content:'.wf-chat-feed{height:270px;overflow:auto;overflow-anchor:none}.wf-chat-line{min-height:38px}.wf-chat-day{display:block}.wf-chat-feed p{margin:0}.wf-chat-record-time{white-space:nowrap}'});
  await page.evaluate(restoreQueued=>{
    const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
    const me={id:uid(1),name:'Me',role:'owner'},rooms=[{id:uid(2),name:'Workshop',kind:'team'},{id:uid(3),name:'Second room',kind:'team'}];
    const base=Date.now()-150000,at=n=>new Date(base+n*1000).toISOString();
    const msg=(id,n,roomId=rooms[0].id)=>({id:String(id),roomId,createdAt:at(n),authorId:uid(4),author:'Ada',text:'Message '+id});
    const data=Array.from({length:56},(_,i)=>msg(i+1,i+1));
    data[39]={...data[39],event:'joined',text:'A teammate'};
    const calls=[{id:uid(8),roomId:rooms[0].id,status:'completed',kind:'audio',callerId:uid(4),createdAt:at(9),endedAt:at(21.5),durationSeconds:12}];
    const prefs={readId:'0',wallpaper:'plain',draft:'',draftRevision:'4'};
    window.T={data,rooms,calls,prefs,writes:[],release:[],heldFeeds:[],heldDrafts:[],gateFeed:false,holdWrites:true,failNext:false,at,uid,msg};
    if(!window.RTCPeerConnection)window.RTCPeerConnection=class{};
    if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){throw Error('Unused');}}});
    window.WFCallManager={create(options){T.changeCalls=()=>options.onHistory([...calls]);return {
      async selectRoom(r){options.onHistory(r?calls.filter(c=>c.roomId===r.id):[]);},poll:async()=>{},stop(){}};}};
    const queuedId=uid(42);T.queuedId=queuedId;
    const api={getSession:()=>({authenticated:true,currentAccount:me,userId:me.id,workspaceId:uid(5)}),can:permission=>permission!=='chat.edit'||T.editAllowed!==false,
      listOutbox:async()=>restoreQueued?[{requestId:queuedId,queueId:uid(44),action:'chat.send',roomId:rooms[0].id,status:'pending',createdAt:at(58)}]:[],
      getDraft:async()=>({payload:{text:'Saved offline text'}}),subscribeReceipts(fn){T.receipt=fn;return ()=>{};},
      async request(action,p){
        if(action==='chat.init')return {me};
        if(action==='chat.rooms')return {rooms};
        if(action==='chat.members')return {members:[]};
        if(action==='chat.feed'){
          T.feedCalls=(T.feedCalls||0)+1;
          const rows=p.roomId===rooms[0].id?data.filter(m=>(!p.before||BigInt(m.id)<BigInt(p.before))&&(!p.query||m.text.includes(p.query))):[msg(900,22,rooms[1].id)];
          const result={messages:structuredClone(rows.slice(-50)),more:rows.length>50,prefs:{...prefs},readByPeer:'0'};
          if(T.gateFeed&&p.roomId===rooms[0].id)await new Promise(resolve=>T.heldFeeds.push(resolve));
          return result;
        }
        if(action==='chat.draft'){
          T.draftWrite=p;
          if(T.holdDraft)await new Promise(resolve=>T.heldDrafts.push(resolve));
          if(p.draftRevision!==prefs.draftRevision)return {saved:false};
          prefs.draft=p.text;T.lastDraftWrite=p.draftWriteId;prefs.draftRevision=String(Number(prefs.draftRevision)+1);return {saved:true,draftRevision:prefs.draftRevision};
        }
        if(action==='chat.send'||action==='chat.sendFile'){
          T.writes.push(structuredClone(p));
          if(T.holdWrites)await new Promise(resolve=>T.release.push(resolve));
          if(T.emptyNext){T.emptyNext=false;return {};}
          if(T.overflowNext){T.overflowNext=false;return {id:'9223372036854775808'};}
          if(T.mismatchedNext){T.mismatchedNext=false;return {queued:true,queueId:uid(44),requestId:uid(45)};}
          if(T.queueNext){T.queueNext=false;return {queued:true,queueId:uid(44),requestId:p.requestId};}
          if(T.failNext){T.failNext=false;throw Object.assign(Error('NETWORK'),{code:'NETWORK'});}
          const id=String(data.length+1),row={...msg(id,151+data.length),authorId:me.id,author:'Me',text:p.text,requestId:p.requestId};
          if(p.draftRevision===prefs.draftRevision||p.draftWriteId&&p.draftWriteId===T.lastDraftWrite&&Number(p.draftRevision)+1===Number(prefs.draftRevision)){
            prefs.draft='';T.lastDraftWrite=null;prefs.draftRevision=String(Number(prefs.draftRevision)+1);
          }
          const source=data.find(m=>m.id===p.replyId);
          if(source)row.reply={id:source.id,author:source.author,text:source.text};
          data.push(row);return {id};
        }
        return {};
      }};
    T.mount=id=>WFChat.mount({container:document.querySelector('#mount'),api,lang:'en',params:{roomId:id}});
    T.view=T.mount(rooms[0].id);
  },restoreQueued);
  await page.locator('[data-msg="56"]').waitFor();return page;
}
const distance=page=>page.locator('.wf-chat-feed').evaluate(n=>n.scrollHeight-n.clientHeight-n.scrollTop);
const keyList=page=>page.locator(keys).evaluateAll(rows=>rows.map(r=>r.dataset.timelineKey));

test('in-thread search and the contents reader jump to exact messages',async t=>{
  const page=await fixture(t);
  page.setDefaultTimeout(6500);
  await page.locator('.wf-chat-head .wf-chat-more-tools summary').click();
  await page.locator('.wf-chat-find').click();
  const search=page.locator('.wf-chat-browse input[type="search"]');
  await search.fill('Message 5');
  await search.press('Enter');
  const count=page.locator('.wf-chat-match-nav output');
  await count.getByText('1 / 8',{exact:true}).waitFor();
  assert.equal(await page.locator('[data-notice-target]').getAttribute('data-msg'),'5');
  await search.press('Shift+Enter');
  await count.getByText('8 / 8',{exact:true}).waitFor();
  assert.equal(await page.locator('[data-notice-target]').getAttribute('data-msg'),'56');
  await page.getByRole('button',{name:'Clear search',exact:true}).click();
  await page.locator('[data-msg="42"]').waitFor();
  await page.locator('.wf-chat-head .wf-chat-more-tools summary').click();
  await page.getByRole('button',{name:'Conversation contents',exact:true}).click();
  const reader=page.getByRole('dialog',{name:'Conversation contents'});
  await reader.waitFor();
  await reader.getByRole('searchbox').fill('Message 42');
  await reader.getByRole('button',{name:/Message 42/}).click();
  await reader.waitFor({state:'hidden'});
  const row=page.locator('[data-msg="42"]');
  await page.waitForFunction(()=>document.activeElement.dataset.msg==='42');
  assert.equal(await row.getAttribute('data-notice-target'),'true');
});

test('room history merges real call completion and system messages with message-only pagination while retaining the reading anchor',async t=>{
  const page=await fixture(t),feed=page.locator('.wf-chat-feed');
  const call=await page.evaluate(()=>T.calls[0].id),list=await keyList(page);
  assert.deepEqual(list.slice(list.indexOf('message:21'),list.indexOf('message:22')+1),['message:21','call:'+call,'message:22']);
  assert(list.includes('message:40'));assert.equal(list.at(-1),'message:56');
  await feed.evaluate(n=>{n.scrollTop=610;});
  const anchor=await feed.evaluate(n=>{const top=n.getBoundingClientRect().top,row=[...n.querySelectorAll('[data-msg]')].find(r=>r.getBoundingClientRect().bottom>top);return [row.dataset.msg,row.getBoundingClientRect().top];});
  await page.evaluate(()=>{T.calls.push({...T.calls[0],id:T.uid(9),endedAt:T.at(8.5)});T.changeCalls();});
  assert(Math.abs((await page.locator('[data-msg="'+anchor[0]+'"]').boundingBox()).y-anchor[1])<2);
  await page.getByRole('button',{name:'Older',exact:true}).click();await page.locator('[data-msg="1"]').waitFor();
  assert.equal(await page.locator('.wf-chat-call-event').count(),0);
  await page.getByRole('button',{name:'Newer',exact:true}).click();await page.locator('[data-msg="56"]').waitFor();
  await feed.evaluate(n=>{n.scrollTop=n.scrollHeight;});
  await page.evaluate(()=>{T.calls.push({...T.calls[0],id:T.uid(10),createdAt:T.at(10),endedAt:T.at(60)});T.changeCalls();});
  assert.equal((await keyList(page)).at(-1),'call:'+await page.evaluate(()=>T.uid(10)));assert(await distance(page)<3);
});

test('slow explicit text sends appear instantly in order, remain idempotent, follow the bottom and ignore a late response for the previous room',async t=>{
  const page=await fixture(t),draft=page.locator('.wf-chat-composer textarea'),feed=page.locator('.wf-chat-feed');
  await feed.evaluate(n=>n.scrollTop=270);
  await page.evaluate(()=>{T.gateFeed=true;dispatchEvent(new Event('online'));});
  await page.waitForFunction(()=>T.heldFeeds.length>0);
  await draft.fill('First pending');await draft.press('Enter');await draft.press('Enter');
  await page.locator('[data-pending]').getByText('First pending').waitFor();assert.equal(await draft.inputValue(),'First pending','a live-only transport must retain input until the server answers');
  await draft.fill('Second pending');await draft.press('Enter');
  assert.deepEqual(await page.locator('[data-pending] p').allTextContents(),['First pending','Second pending']);assert(await distance(page)<3);
  assert.equal(await page.evaluate(()=>T.writes.length),1);
  await page.evaluate(()=>{T.gateFeed=false;T.heldFeeds.splice(0).forEach(r=>r());T.release.shift()();});
  await page.waitForFunction(()=>T.writes.length===2);
  await page.evaluate(()=>T.release.shift()());await page.locator('[data-msg="58"]').waitFor();
  assert.equal(await page.locator('[data-pending]').count(),0);
  assert.deepEqual((await keyList(page)).slice(-2),['message:57','message:58']);
  assert.equal(await page.evaluate(()=>new Set(T.writes.map(w=>w.requestId)).size),2);
  await page.evaluate(()=>{T.gateFeed=true;dispatchEvent(new Event('online'));});await page.waitForFunction(()=>T.heldFeeds.length>0);
  await page.evaluate(()=>{T.view.dispose();T.view=T.mount(T.rooms[1].id);});
  await page.locator('[data-msg="900"]').waitFor();await page.evaluate(()=>T.heldFeeds.splice(0).forEach(r=>r()));
  assert.equal(await page.locator('[data-msg="57"],[data-pending],.wf-chat-call-event').count(),0);
});

test('a reopened outbox message reconciles on its own receipt and retrying an uncertain send reuses its exact original request',async t=>{
  const page=await fixture(t,true);
  await page.locator('[data-pending]').getByText('Saved offline text').waitFor();
  await page.evaluate(()=>{
    const id='57';T.data.push({...T.msg(id,58),authorId:T.uid(1),requestId:T.queuedId,text:'Saved offline text'});
    T.receipt({action:'chat.send',roomId:T.rooms[0].id,status:'posted',requestId:T.queuedId,result:{id}});
  });
  await page.locator('[data-msg="57"]').waitFor();assert.equal(await page.locator('[data-pending]').count(),0);
  await page.evaluate(()=>{T.failNext=true;T.holdWrites=false;});
  const draft=page.locator('.wf-chat-composer textarea');await draft.fill('Retry this write');await draft.press('Enter');
  const retry=page.locator('[data-pending]').getByRole('button',{name:'Retry'});await retry.waitFor();assert(await page.evaluate(()=>T.view.hasUnsavedChanges()));await retry.click();
  await page.locator('[data-msg="58"]').waitFor();
  assert.equal(await page.locator('[data-pending]').count(),0);
  assert.equal(await page.evaluate(()=>JSON.stringify(T.writes[0])===JSON.stringify(T.writes[1])),true);
});

test('an incomplete online response preserves the composer and retries the same immutable message',async t=>{
  const page=await fixture(t),draft=page.locator('.wf-chat-composer textarea');
  await page.evaluate(()=>{T.holdWrites=false;T.emptyNext=true;});
  await draft.fill('Keep until a valid receipt');await draft.press('Enter');
  const retry=page.locator('[data-pending]').getByRole('button',{name:'Retry'});await retry.waitFor();
  assert.equal(await draft.inputValue(),'Keep until a valid receipt');assert.equal(await page.evaluate(()=>T.writes.length),1);
  await retry.click();await page.locator('[data-msg="57"]').waitFor();
  assert.equal(await draft.inputValue(),'');assert.equal(await page.evaluate(()=>JSON.stringify(T.writes[0])===JSON.stringify(T.writes[1])),true);
});

async function replyTo(page,id){
  await page.locator('[data-msg="'+id+'"] .wf-chat-menu').click();
  await page.getByRole('dialog').getByRole('button',{name:'Reply',exact:true}).click();
}

test('an older-page reply keeps its source through dispatch and returns to the latest quoted message after acceptance',async t=>{
  const page=await fixture(t),draft=page.locator('.wf-chat-composer textarea'),quote=page.locator('.wf-chat-draft-info');
  await page.getByRole('button',{name:'Older',exact:true}).click();
  await replyTo(page,'4');await draft.fill('Reply to message four');await draft.press('Enter');
  await page.waitForFunction(()=>T.writes.length||!document.querySelector('.wf-chat-draft-info').textContent.includes('Reply'));
  assert.match(await quote.innerText(),/Reply · Message 4/);
  assert.equal(await page.locator('[data-msg="4"]').count(),1);
  assert.deepEqual(await page.evaluate(()=>T.writes.map(p=>[p.replyId,p.text])),[['4','Reply to message four']]);
  await page.evaluate(()=>T.release.shift()());
  await page.locator('[data-msg="57"] .wf-chat-quote').waitFor();
  assert.match(await page.locator('[data-msg="57"] .wf-chat-quote').innerText(),/Message 4/);
  assert.equal(await page.locator('[data-msg="4"]').count(),0);
  assert.equal(await draft.inputValue(),'');assert(await distance(page)<3);
});

test('a search-result reply returns to the conversation after its matching queued receipt',async t=>{
  const page=await fixture(t),draft=page.locator('.wf-chat-composer textarea'),browse=page.locator('.wf-chat-browse');
  await page.locator('.wf-chat-head .wf-chat-more-tools>summary').click();
  await page.locator('.wf-chat-find').click();await browse.locator('input[type=search]').fill('Message 4');
  await page.locator('[data-msg="4"] mark').waitFor();await replyTo(page,'4');
  await page.evaluate(()=>{T.holdWrites=false;T.queueNext=true;});
  await draft.fill('Queued historical reply');await draft.press('Enter');
  await page.locator('[data-pending]').getByText('Queued historical reply').waitFor();
  await page.locator('[data-msg="56"]').waitFor();
  assert.equal(await page.evaluate(()=>T.writes[0].replyId),'4');
  assert.equal(await draft.inputValue(),'');assert.equal(await browse.isVisible(),false);
  assert.equal(await browse.locator('input[type=search]').inputValue(),'');
});

test('submitting a revised attachment caption uses a new request identity',async t=>{
  const page=await fixture(t),draft=page.locator('.wf-chat-composer textarea');
  await replyTo(page,'54');await draft.fill('Original caption');
  await page.locator('.wf-chat-composer input[type=file]').setInputFiles({name:'fixture.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic')});
  await page.evaluate(()=>{T.holdWrites=false;T.emptyNext=true;});
  await draft.press('Enter');await page.waitForFunction(()=>T.writes.length===1&&!document.querySelector('.wf-chat-composer textarea').disabled);
  await draft.fill('Revised caption');await draft.press('Enter');
  await page.locator('[data-msg="57"] .wf-chat-quote').waitFor();
  const [first,second]=await page.evaluate(()=>T.writes);
  assert.equal(second.text,'Revised caption');assert.equal(second.replyId,'54');
  assert.equal(second.data,first.data);assert.notEqual(second.requestId,first.requestId);
});

test('a captionless file whose reply source disappears requires an explicit release before sending',async t=>{
  const page=await fixture(t),draft=page.locator('.wf-chat-composer textarea');
  await replyTo(page,'54');
  await page.locator('.wf-chat-composer input[type=file]').setInputFiles({name:'fixture.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic')});
  await page.evaluate(()=>{T.data.splice(T.data.findIndex(m=>m.id==='54'),1);T.holdWrites=false;dispatchEvent(new Event('online'));});
  await page.locator('[data-msg="54"]').waitFor({state:'detached'});
  await draft.fill('Temporary caption');await draft.fill('');await draft.press('Enter');
  assert.equal(await page.evaluate(()=>T.writes.length),0);
  assert(await page.locator('.wf-chat-primary-action').isDisabled());
  await page.getByRole('button',{name:'Use as regular message',exact:true}).click();await draft.press('Enter');
  await page.waitForFunction(()=>T.writes.length===1);
  const [sent]=await page.evaluate(()=>T.writes);assert.equal(sent.replyId,null);assert.equal(sent.name,'fixture.txt');
});

for(const change of ['edit','remove','permission','room']){
  test('a waiting historical reply rechecks its source before dispatch ('+change+')',async t=>{
    const page=await fixture(t),draft=page.locator('.wf-chat-composer textarea'),quote=page.locator('.wf-chat-draft-info');
    await page.getByRole('button',{name:'Older',exact:true}).click();
    await page.evaluate(()=>{T.holdDraft=true;});
    await draft.fill('An ordinary draft still being saved');await page.waitForFunction(()=>T.heldDrafts.length);
    await replyTo(page,'4');await draft.fill('Answer for the original room');await draft.press('Enter');
    if(change==='room'){
      await page.locator('.wf-chat-back').click();await page.locator('.wf-chat-room').filter({hasText:'Second room'}).click();
      await page.locator('[data-msg="900"]').waitFor();
    }else if(change==='permission'){
      await page.evaluate(()=>{T.editAllowed=false;dispatchEvent(new Event('wf-account-access-change'));});
      await page.locator('.wf-chat-composer').waitFor({state:'hidden'});
    }else{
      await page.evaluate(change=>{
        if(change==='edit')T.data[3].text='Corrected original';else T.data.splice(3,1);
        dispatchEvent(new Event('online'));
      },change);
      if(change==='edit')await quote.getByText(/Corrected original/).waitFor();
      else await page.locator('[data-msg="4"]').waitFor({state:'detached'});
    }
    await page.evaluate(()=>{T.holdDraft=false;T.heldDrafts.shift()();});
    await page.waitForFunction(()=>T.prefs.draftRevision==='5'&&(!document.querySelector('.wf-chat-composer textarea').disabled||T.editAllowed===false));
    assert.equal(await page.evaluate(()=>T.writes.length),0);
    if(change==='room'){
      assert.equal(await draft.inputValue(),'');assert.equal(await quote.innerText(),'');
      assert.equal(await page.locator('[data-msg="4"],[data-pending]').count(),0);
    }else if(change==='edit'||change==='remove'){
      assert.equal(await draft.inputValue(),'Answer for the original room');
    }
  });
}

for(const withFile of [false,true]){
  test('an unconfirmed '+(withFile?'file':'text')+' reply retains its quote and exact request until accepted',async t=>{
    const page=await fixture(t),draft=page.locator('.wf-chat-composer textarea'),quote=page.locator('.wf-chat-draft-info');
    await replyTo(page,'54');await draft.fill('Retain this reply');
    if(withFile)await page.locator('.wf-chat-composer input[type=file]').setInputFiles({
      name:'fixture.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic fixture attachment')
    });
    await page.evaluate(()=>{T.holdWrites=false;});
    let count=0;
    for(const key of ['emptyNext','overflowNext','mismatchedNext','failNext']){
      await page.evaluate(k=>{T[k]=true;},key);await draft.press('Enter');
      await page.waitForFunction(n=>T.writes.length===n&&!document.querySelector('.wf-chat-composer textarea').disabled,++count);
      assert.equal(await draft.inputValue(),'Retain this reply');
      assert.match(await quote.innerText(),/Reply · Message 54/);
      if(withFile)assert.match(await quote.innerText(),/fixture.txt/);
      assert.equal(await page.locator('[data-pending]').count(),0);
    }
    await draft.press('Enter');await page.locator('[data-msg="57"] .wf-chat-quote').waitFor();
    const writes=await page.evaluate(()=>T.writes);
    assert.equal(writes.length,5);assert.equal(writes[0].replyId,'54');
    if(withFile)assert.equal(writes[0].data,Buffer.from('Synthetic fixture attachment').toString('base64'));
    for(const write of writes.slice(1))assert.deepEqual(write,writes[0]);
    assert.equal(await draft.inputValue(),'');
  });
}

test('the pending bubble paints while a prior draft, feed and send are held; the receipt clears only the revision that was sent',async t=>{
  const page=await fixture(t),draft=page.locator('.wf-chat-composer textarea');
  await page.evaluate(()=>{T.holdDraft=true;T.gateFeed=true;dispatchEvent(new Event('online'));});
  await draft.fill('Waiting for the draft revision');await page.waitForFunction(()=>T.heldDrafts.length&&T.heldFeeds.length);
  await page.evaluate(()=>{
    const feed=document.querySelector('.wf-chat-feed'),reference=feed.querySelector('[data-msg="56"]');
    const observer=new MutationObserver(()=>{
      if(!feed.querySelector('[data-pending]'))return;observer.disconnect();
      T.pendingLatency=performance.now()-T.start;T.sameNode=reference===feed.querySelector('[data-msg="56"]');
      requestAnimationFrame(()=>requestAnimationFrame(()=>{T.frameLatency=performance.now()-T.start;}));
    });
    observer.observe(feed,{childList:true});document.addEventListener('keydown',()=>{T.start=performance.now();},{capture:true,once:true});
  });
  await draft.press('Enter');await page.waitForFunction(()=>Number.isFinite(T.frameLatency));
  const sample=await page.evaluate(()=>({dom:T.pendingLatency,frame:T.frameLatency,same:T.sameNode,writes:T.writes.length}));
  t.diagnostic('50 confirmed messages + 1 call, held draft/feed/send: keydown to pending DOM '+sample.dom.toFixed(1)+' ms, two animation frames '+sample.frame.toFixed(1)+' ms');
  assert.equal(sample.same,true);assert.equal(sample.writes,1);assert(sample.dom<1000);
  assert.equal(await page.evaluate(()=>T.writes[0].draftRevision),'4');
  assert.equal(await page.evaluate(()=>T.writes[0].draftWriteId===T.draftWrite.draftWriteId),true);
  await page.evaluate(()=>T.heldDrafts.shift()());await page.waitForFunction(()=>T.prefs.draftRevision==='5');
  await page.evaluate(()=>{T.gateFeed=false;T.holdDraft=false;T.heldFeeds.splice(0).forEach(r=>r());T.release.shift()();});
  await page.locator('[data-msg="57"]').waitFor();assert.equal(await draft.inputValue(),'');
  assert.equal(await page.evaluate(()=>T.prefs.draft),'');
});

test('a remote draft refresh after a rejected historical reply preserves the quoted text and exact retry request',async t=>{
  const page=await fixture(t),draft=page.locator('.wf-chat-composer textarea');
  await page.getByRole('button',{name:'Older',exact:true}).click();
  await draft.fill('My older-page response');await page.waitForFunction(()=>T.prefs.draftRevision==='5');
  await replyTo(page,'4');await page.evaluate(()=>{T.holdWrites=false;T.emptyNext=true;});await draft.press('Enter');
  await page.waitForFunction(()=>T.writes.length===1&&!document.querySelector('.wf-chat-composer textarea').disabled);
  const count=await page.evaluate(()=>{T.prefs.draft='Draft on a second device';T.prefs.draftRevision='6';const count=T.feedCalls;dispatchEvent(new Event('online'));return count;});
  await page.waitForFunction(count=>T.feedCalls>count,count);
  assert.equal(await draft.inputValue(),'My older-page response');assert.match(await page.locator('.wf-chat-draft-info').innerText(),/Reply · Message 4/);
  await draft.press('Enter');await page.locator('[data-msg="57"] .wf-chat-quote').waitFor();
  const writes=await page.evaluate(()=>T.writes);assert.deepEqual(writes[1],writes[0]);assert.equal(writes[0].replyId,'4');
  assert.equal(await page.evaluate(()=>T.prefs.draft),'Draft on a second device');
});
