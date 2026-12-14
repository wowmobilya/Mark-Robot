'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const {prepare,launch,webKit}=require('./fixtures/chat-reentry.cjs');

function fixture(t,initialDraft=''){
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'mark-chat-drafts-'));
  const prefs={draft:initialDraft,draftRevision:'8'},writes=[],sends=[],messages=[];
  let resumeDraft,holdDraft=false;
  let context;
  const close=async()=>{await context?.close();context=null;};
  t.after(async()=>{await close();fs.rmSync(profile,{recursive:true,force:true});});
  async function open({hold=false,offline=false,disconnectOnSend=false,members=[],production=false,noStorage=false,loseReceipt=false}={}){
    context=await (webKit?webkit:chromium).launchPersistentContext(profile,webKit?{}:{executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium'});
    const page=context.pages()[0]||await context.newPage();
    if(noStorage)await page.addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:undefined}));
    if(members.length)await page.addInitScript(value=>{window.fixtureMembers=value;},members);
    if(offline)await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>false}));
    await page.exposeFunction('handoffServer',async(action,payload)=>{
      if(action==='chat.feed')return {messages:[...messages],prefs:{...prefs}};
      if(action==='chat.draft'){
        writes.push(payload);
        if(holdDraft){holdDraft=false;await new Promise(resolve=>{resumeDraft=resolve;});}
        if(payload.draftRevision!==prefs.draftRevision)return {saved:false};
        prefs.draft=payload.text;prefs.draftMentions=payload.mentionTargets||[];prefs.draftRevision=String(+prefs.draftRevision+1);
        return {saved:true,draftRevision:prefs.draftRevision};
      }
      sends.push(payload);
      if(payload.draftRevision===prefs.draftRevision){prefs.draft='';prefs.draftRevision=String(+prefs.draftRevision+1);}
      if(disconnectOnSend)await context.setOffline(true);return loseReceipt?{}:{id:'65'};
    });
    await prepare(page,{hold,production,offset:hold||offline?70000:0});await page.locator('[data-msg="64"]').waitFor();await waitForDraft(page);
    return page;
  }
  return {open,close,prefs,writes,sends,messages,holdNextDraft(){holdDraft=true;},resumeDraft(){resumeDraft();}};
}
const field=page=>page.locator('.wf-chat-composer textarea');
const waitForDraft=page=>page.locator('.wf-chat-composer textarea:enabled').waitFor();
async function diskRows(page,name){
  return page.evaluate(async name=>{
    const read=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
    const db=await read(indexedDB.open('MarkRobotPrivateModules_v1'));
    try{
      const records=await read(db.transaction(name).objectStore(name).getAll());
      return records.map(r=>({stamp:r.stamp,status:r.status,sealed:r.value?.iv?.length===12&&r.value?.ciphertext?.byteLength>0,metadata:JSON.stringify(r)}));
    }finally{db.close();}
  },name);
}
async function committed(page,name,matches){
  const start=Date.now();
  while(Date.now()-start<5000){
    const rows=await diskRows(page,name),found=rows.find(matches);if(found)return found;
    await page.waitForTimeout(40);
  }
  assert.fail('No matching '+name+' commit');
}

test('offline unsent text survives browser restart, then respects a newer cloud draft until the author chooses',async t=>{
  const f=fixture(t),text='Private offline composer 📝';let page=await f.open();
  await page.context().setOffline(true);await field(page).fill(text);
  const row=await committed(page,'composers',r=>r.sealed);assert.doesNotMatch(row.metadata,/Private offline/);
  assert.equal((await diskRows(page,'jobs')).length,0);await f.close();
  f.prefs.draft='A different device wrote this';f.prefs.draftRevision='9';
  page=await f.open({hold:true});assert.equal(await field(page).inputValue(),text);
  await page.evaluate(()=>unlockNetwork());await page.getByRole('button',{name:'Use newer draft',exact:true}).waitFor();
  assert.equal(await field(page).inputValue(),text);assert.equal(f.writes.length,0);assert.equal(f.sends.length,0);
  await page.getByRole('button',{name:'Use newer draft',exact:true}).click();
  assert.equal(await field(page).inputValue(),f.prefs.draft);
  await committed(page,'composers',r=>r.stamp!==row.stamp);
  await f.close();page=await f.open({offline:true});assert.equal(await field(page).inputValue(),f.prefs.draft);
});

test('a deliberately empty edit survives restart without resurrecting cached text or sending it',async t=>{
  const f=fixture(t,'Server original');let page=await f.open();assert.equal(await field(page).inputValue(),'Server original');
  await page.context().setOffline(true);await field(page).fill('Interim edit');const initial=await committed(page,'composers',r=>r.sealed);
  await field(page).fill('');await committed(page,'composers',r=>r.stamp!==initial.stamp);
  await f.close();page=await f.open({offline:true});
  assert.equal(await field(page).inputValue(),'');assert.equal(f.writes.length,0);assert.equal(f.sends.length,0);
});

test('posted server-origin text stays out of the composer when the feed refresh was interrupted',async t=>{
  const original='Server-saved text which I now sent',f=fixture(t,original);let page=await f.open({disconnectOnSend:true});
  assert.equal(await field(page).inputValue(),original);await field(page).press('Enter');await committed(page,'jobs',r=>r.status==='posted');
  assert.equal(f.sends.length,1);assert.equal(await field(page).inputValue(),'');
  await f.close();page=await f.open({offline:true});
  assert.equal(await page.locator('[data-pending]').count(),0);assert.equal(await field(page).inputValue(),'');assert.equal(f.sends.length,1);
});

test('a contextual reply cannot become an ordinary draft after restart',async t=>{
  const f=fixture(t),prior='Plain text typed before replying';let page=await f.open();await page.context().setOffline(true);
  await field(page).fill(prior);const initial=await committed(page,'composers',r=>r.sealed);
  await page.locator('[data-msg="64"] .wf-chat-menu').click();await page.getByRole('dialog').getByRole('button',{name:'Reply',exact:true}).click();
  await field(page).fill('Only intended for the referenced message');
  await page.waitForTimeout(650);assert.equal((await diskRows(page,'composers'))[0].stamp,initial.stamp);
  await f.close();page=await f.open({offline:true});assert.equal(await field(page).inputValue(),prior);
  assert.equal(f.writes.length,0);assert.equal(f.sends.length,0);
});

test('a late autosave of typed text preserves a subsequently selected mention across restart',async t=>{
  const ada={id:'00000000-0000-4000-8000-000000000008',username:'ada',name:'Ada',state:'active',eligible:true};
  const f=fixture(t);let page=await f.open({members:[ada]}),draft=field(page);
  f.holdNextDraft();await draft.fill('@ada ');await page.waitForFunction(()=>requestLog.some(r=>r.action==='chat.draft'));
  await draft.fill('@ad');
  const suggestion=page.getByRole('button',{name:'@ada · Ada'});
  await suggestion.waitFor();
  await draft.press('ArrowDown');
  assert.equal(await suggestion.evaluate(el=>el===document.activeElement),true);
  await suggestion.press('Escape');
  assert.equal(await suggestion.count(),0);
  assert.equal(await draft.evaluate(el=>el===document.activeElement),true);
  await draft.fill('@a');await suggestion.waitFor();
  await draft.dispatchEvent('keydown',{key:'Enter',keyCode:229});
  assert.equal(await draft.inputValue(),'@a');
  await draft.press('ArrowDown');await suggestion.press('Enter');
  assert.equal(f.sends.length,0);
  assert.equal(await draft.inputValue(),'@ada ');const stamp=(await diskRows(page,'composers'))[0].stamp;
  await page.context().setOffline(true);f.resumeDraft();await committed(page,'composers',r=>r.stamp!==stamp);
  await f.close();page=await f.open({hold:true,members:[ada]});await page.evaluate(()=>unlockNetwork());
  await page.waitForFunction(()=>requestLog.some(r=>r.action==='chat.feed'));
  await field(page).press('Enter');await page.waitForFunction(()=>requestLog.some(r=>r.action==='chat.send'));
  assert.deepEqual(f.sends[0].mentionTargets,[{id:'00000000-0000-4000-8000-000000000008',username:'ada'}]);
});

for(const state of ['offline','autosaved','same','mentions']){
  test('an admitted reply consumes only the ordinary text it carries ('+state+')',async t=>{
    const ada={id:'00000000-0000-4000-8000-000000000008',username:'ada',name:'Ada',state:'active',eligible:true};
    const f=fixture(t),ordinary=state==='mentions'?'@ada ':'Original ordinary work',answer=state==='same'?ordinary:'Different contextual answer';
    let page=await f.open({members:[ada]});if(state==='offline')await page.context().setOffline(true);
    await field(page).fill(ordinary);
    const row=await committed(page,'composers',r=>r.sealed);
    if(state!=='offline')await committed(page,'composers',r=>r.stamp!==row.stamp);
    const stamp=(await diskRows(page,'composers'))[0].stamp,revision=f.prefs.draftRevision;
    await page.locator('[data-msg="64"] .wf-chat-menu').click();await page.getByRole('dialog').getByRole('button',{name:'Reply',exact:true}).click();
    if(state==='mentions'){await field(page).fill('@ad');await page.getByRole('button',{name:'@ada · Ada'}).click();assert.equal(await field(page).inputValue(),ordinary);}
    else await field(page).fill(answer);
    await field(page).press('Enter');
    await committed(page,'jobs',r=>r.status===(state==='offline'?'pending':'posted'));
    await page.waitForFunction(()=>!document.querySelector('.wf-chat-composer textarea').disabled);
    if(state==='same'){
      assert.equal(f.sends[0].draftRevision,revision);assert.equal(f.prefs.draft,'');assert.notEqual((await diskRows(page,'composers'))[0].stamp,stamp);
    }else{
      assert.equal((await diskRows(page,'composers'))[0].stamp,stamp);
      if(state==='mentions')assert.deepEqual(f.sends[0].mentionTargets,[{id:ada.id,username:ada.username}]);
      if(state!=='offline'){assert.equal(f.sends[0].draftRevision,null);assert.equal(f.prefs.draft,ordinary);assert.equal(f.prefs.draftRevision,revision);}
    }
    await f.close();page=await f.open({offline:true});
    assert.equal(await field(page).inputValue(),state==='same'?'':ordinary);
  });
}

test('a reply carrying the original text consumes the checkpoint written by its in-flight autosave',async t=>{
  const f=fixture(t),original='Same message through the pending autosave';let page=await f.open({disconnectOnSend:true});
  f.holdNextDraft();await field(page).fill(original);await page.waitForFunction(()=>requestLog.some(r=>r.action==='chat.draft'));
  await page.locator('[data-msg="64"] .wf-chat-menu').click();await page.getByRole('dialog').getByRole('button',{name:'Reply',exact:true}).click();
  await field(page).press('Enter');f.resumeDraft();await committed(page,'jobs',r=>r.status==='posted');
  await page.waitForFunction(()=>!document.querySelector('.wf-chat-composer textarea').disabled);
  assert.equal(f.sends[0].draftRevision,'9');assert.equal(f.prefs.draft,'');
  assert.equal((await diskRows(page,'composers'))[0].stamp,f.sends[0].requestId);
  await f.close();page=await f.open({offline:true});assert.equal(await field(page).inputValue(),'');
});

test('a competing tab can select the newer checkpoint; sending the stale tab’s field preserves the newer text on restart',async t=>{
  const f=fixture(t),first=await f.open(),second=await first.context().newPage();
  await prepare(second);await second.locator('[data-msg="64"]').waitFor();await first.context().setOffline(true);
  await field(first).fill('First version');const initial=await committed(first,'composers',r=>r.sealed);
  await field(second).fill('Competing version');const use=second.getByRole('button',{name:'Use newer draft',exact:true});
  await use.waitFor();assert.equal((await diskRows(second,'composers'))[0].stamp,initial.stamp);
  await use.click();await second.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea').value==='First version');
  await field(second).fill('Newer version from the second tab');const later=await committed(second,'composers',r=>r.stamp!==initial.stamp);
  await field(first).press('Enter');await committed(first,'jobs',r=>r.status==='pending');
  assert.equal((await diskRows(first,'composers'))[0].stamp,later.stamp);
  await f.close();const page=await f.open({offline:true});
  assert.equal(await field(page).inputValue(),'Newer version from the second tab');assert.equal((await diskRows(page,'jobs')).length,1);
  assert.equal(f.sends.length,0);
});

async function holdCheckpointRead(page){
  await page.evaluate(()=>{
    const decrypt=SubtleCrypto.prototype.decrypt;
    SubtleCrypto.prototype.decrypt=async function(algorithm,...args){
      if(algorithm.additionalData&&JSON.parse(new TextDecoder().decode(algorithm.additionalData))[1]==='composer'){
        SubtleCrypto.prototype.decrypt=decrypt;await new Promise(resolve=>window.finishCheckpointRead=resolve);
      }
      return decrypt.call(this,algorithm,...args);
    };
  });
}

async function competingEditor(t){
  const browser=await launch();t.after(()=>browser.close());
  const context=await browser.newContext(),first=await context.newPage(),second=await context.newPage();
  for(const page of [first,second]){
    await page.addInitScript(()=>{window.WFMarkChatApp=true;});
    await prepare(page,{employee:true});await page.locator('[data-msg="64"]').waitFor();await waitForDraft(page);
  }
  // Only the first tab loses connectivity. Keep its checkpoint local and the shared server revision unchanged.
  await first.evaluate(()=>{window.networkHeld=true;});
  await field(first).fill('First version');await committed(first,'composers',r=>r.sealed);
  const now=Date.now();await second.clock.install({time:now});await second.clock.pauseAt(now+1000);
  await field(second).fill('Discarded version');
  return second;
}

test('accepting a newer checkpoint from another tab cancels the discarded text autosave',async t=>{
  const second=await competingEditor(t);
  await second.getByRole('button',{name:'Use newer draft',exact:true}).click();
  await second.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea').value==='First version');
  await second.clock.runFor(1000);
  const writes=await second.evaluate(()=>requestLog.filter(r=>r.action==='chat.draft').map(r=>r.payload.text));
  assert.ok(!writes.includes('Discarded version'),'Discarded text reached chat.draft');
  assert.equal(await field(second).inputValue(),'First version');
});

test('combining two tabs keeps both paragraphs in the editor without an automatic message',async t=>{
  const second=await competingEditor(t),merged='Discarded version\n\nFirst version';
  await second.locator('.wf-chat-combine').click();
  assert.equal(await field(second).inputValue(),merged);
  await second.clock.runFor(1000);
  await second.waitForFunction(()=>requestLog.some(r=>r.action==='chat.draft'));
  const actions=await second.evaluate(()=>requestLog.filter(r=>['chat.draft','chat.send'].includes(r.action)).map(r=>[r.action,r.payload.text]));
  assert.deepEqual(actions,[['chat.draft',merged]]);
});

test('a combined cloud and device draft survives an offline restart without sending',async t=>{
  const f=fixture(t),mine='موعد التسليم غدًا',remote='تأكيد القياسات',merged=mine+'\n\n'+remote;
  let page=await f.open();await page.context().setOffline(true);
  await field(page).fill(mine);const local=await committed(page,'composers',r=>r.sealed);await f.close();
  f.prefs.draft=remote;f.prefs.draftRevision='9';
  page=await f.open({hold:true});await page.evaluate(()=>unlockNetwork());
  await page.locator('.wf-chat-combine').click();
  assert.equal(await field(page).inputValue(),merged);
  await committed(page,'composers',r=>r.sealed&&r.stamp!==local.stamp&&f.prefs.draft===merged);
  assert.deepEqual(f.writes.map(w=>[w.text,w.draftRevision]),[[merged,'9']]);
  await f.close();page=await f.open({hold:true,offline:true});
  assert.equal(await field(page).inputValue(),merged);
  assert.equal(f.sends.length,0);
});

test('typing while a newer checkpoint is being read leaves the new input and conflict choice intact',async t=>{
  const second=await competingEditor(t);
  const use=second.getByRole('button',{name:'Use newer draft',exact:true});
  await use.waitFor();await holdCheckpointRead(second);
  await use.click();await second.waitForFunction(()=>typeof finishCheckpointRead==='function');
  await field(second).fill('Typed while opening the other tab’s version');
  // The store rechecks the stamp after decryption. Wait for that read, not a fixed delay.
  await second.evaluate(()=>{
    const get=IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get=function(...args){
      if(this.name==='composers'){
        IDBObjectStore.prototype.get=get;
        this.transaction.addEventListener('complete',()=>{window.checkpointVerified=true;});
      }
      return get.apply(this,args);
    };
    finishCheckpointRead();
  });
  await second.waitForFunction(()=>window.checkpointVerified);await second.clock.runFor(1000);
  assert.equal(await field(second).inputValue(),'Typed while opening the other tab’s version');
  assert.equal(await use.isVisible(),true);
});

test('a failed composer checkpoint leaves the field editable and reports device storage failure until the next commit',async t=>{
  const f=fixture(t),page=await f.open(),draft=field(page);await page.context().setOffline(true);
  await page.evaluate(()=>{
    const original=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){if(this.name==='composers')throw new DOMException('fixture full','QuotaExceededError');return original.apply(this,args);};
    window.restoreWrite=()=>{IDBObjectStore.prototype.put=original;};
  });
  await draft.fill('My editable text');const failure=page.getByText('This device could not save your draft. Keep this conversation open.');await failure.waitFor();
  assert.equal(await draft.inputValue(),'My editable text');assert.equal((await diskRows(page,'composers')).length,0);assert.equal((await diskRows(page,'jobs')).length,0);
  await page.evaluate(()=>restoreWrite());await draft.fill('My editable text, now saved');await committed(page,'composers',r=>r.sealed);await failure.waitFor({state:'detached'});
});

for(const convert of [false,true]){
  test('a removed quote preserves only explicitly ordinary text across restart (convert='+convert+')',async t=>{
    const f=fixture(t),prior='My original ordinary text',answer='A response to a removed message';
    const source={id:'65',roomId:'00000000-0000-4000-8000-000000000002',authorId:'00000000-0000-4000-8000-000000000001',author:'Sam',text:'Temporary source',createdAt:'2026-01-01T00:00:01Z'};
    f.messages.push(source);let page=await f.open(),draft=field(page);await draft.fill(prior);
    const initial=await committed(page,'composers',r=>r.sealed);
    await page.locator('[data-msg="65"] .wf-chat-menu').click();await page.getByRole('dialog').getByRole('button',{name:'Reply',exact:true}).click();
    await draft.fill(answer);f.messages.length=0;await page.evaluate(()=>{clockOffset+=80000;dispatchEvent(new Event('online'));});
    const release=page.getByRole('button',{name:'Use as regular message',exact:true});await release.waitFor();
    // The verified deletion invalidates sibling chat projections. Refill the authorized inbox before disconnecting.
    const feeds=await page.evaluate(()=>{const n=requestLog.filter(r=>r.action==='chat.feed').length;clockOffset+=80000;dispatchEvent(new Event('online'));return n;});
    await page.waitForFunction(n=>requestLog.filter(r=>r.action==='chat.feed').length>n,feeds);
    await page.context().setOffline(true);await draft.press('Enter');
    assert.equal(await draft.inputValue(),answer);assert.equal((await diskRows(page,'jobs')).length,0);
    if(convert){
      // The original draft may have synced while the reply menu was open.
      // Wait for a commit newer than that sync, not just the initial keystroke.
      const before=(await diskRows(page,'composers'))[0];
      await release.click();
      await committed(page,'composers',r=>r.sealed&&r.stamp!==before.stamp&&r.stamp!==initial.stamp);
    }else{
      await page.locator('.wf-chat-back').click();await page.locator('.wf-chat-room').first().click();
      await page.waitForFunction(prior=>document.querySelector('.wf-chat-composer textarea').value===prior,prior);
    }
    await f.close();page=await f.open({offline:true});assert.equal(await field(page).inputValue(),convert?answer:prior);
    assert.equal(f.sends.length,0);
  });
}


test('an authenticated ordinary send still receives the server acknowledgement when IndexedDB is unavailable',async t=>{
  const f=fixture(t),page=await f.open({noStorage:true}),draft=field(page);
  await draft.fill('Connected without device storage');
  await page.getByText('This device could not save your draft. Keep this conversation open.').waitFor();
  await draft.press('Enter');
  await page.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea').value==='',{},{timeout:3500});
  assert.deepEqual(f.sends.map(p=>p.text),['Connected without device storage']);
});

async function stageOrder(page){
  await page.locator('.wf-chat-attachments>summary').click();
  await page.getByRole('button',{name:'Production order',exact:true}).click();
  const dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:'W-17',exact:true}).click();
  await dialog.getByRole('button',{name:'Attach whole order',exact:true}).click();
}

test('ordinary text used as a production order caption stays consumed across an offline restart',async t=>{
  const original='Include this with the order',f=fixture(t);let page=await f.open({production:true,disconnectOnSend:true});
  await field(page).fill(original);const typed=await committed(page,'composers',r=>r.sealed);
  await committed(page,'composers',r=>r.stamp!==typed.stamp);
  await stageOrder(page);await field(page).press('Enter');
  await page.waitForFunction(()=>!document.querySelector('.wf-chat-composer textarea').disabled&&document.querySelector('.wf-chat-composer textarea').value==='');
  assert.equal(f.sends.length,1);assert.equal(f.sends[0].text,original);assert.equal(f.prefs.draft,'');
  assert.equal((await diskRows(page,'jobs')).length,0);
  await f.close();page=await f.open({offline:true});assert.equal(await field(page).inputValue(),'');assert.equal(f.sends.length,1);
});

async function leaveFor(page,destination){
  if(destination==='room list'){await page.locator('.wf-chat-back').click();return;}
  await page.evaluate(()=>WFModules.open('dashboard'));await page.waitForFunction(()=>!document.querySelector('.wf-chat'));
}
async function returnFrom(page,destination){
  if(destination==='room list')await page.locator('.wf-chat-room').first().click();
  else await page.evaluate(()=>WFModules.open('chat'));
  await page.locator('[data-msg="64"]').waitFor();await waitForDraft(page);
}
for(const destination of ['dashboard','room list'])for(const action of ['edit','send']){
  test('returning from '+destination+' observes a checkpoint another tab chose to '+action,async t=>{
    const f=fixture(t),first=await f.open(),second=await first.context().newPage();
    await first.context().setOffline(true);await field(first).fill('Draft committed before switching screens');
    const original=await committed(first,'composers',r=>r.sealed);
    await leaveFor(first,destination);
    await prepare(second);await second.locator('[data-msg="64"]').waitFor();await waitForDraft(second);
    assert.equal(await field(second).inputValue(),'Draft committed before switching screens');
    if(action==='edit')await field(second).fill('Newer draft in the other tab');
    else await field(second).press('Enter');
    await committed(second,'composers',r=>r.stamp!==original.stamp);
    await returnFrom(first,destination);
    assert.equal(await field(first).inputValue(),action==='edit'?'Newer draft in the other tab':'');
    assert.equal((await diskRows(first,'jobs')).length,action==='send'?1:0);assert.equal(f.sends.length,0);
  });
}

test('a retained room cannot submit its stale field while the current sent marker is decrypting',async t=>{
  const f=fixture(t),first=await f.open(),second=await first.context().newPage();
  await first.context().setOffline(true);await field(first).fill('Send from one tab only');
  const initial=await committed(first,'composers',r=>r.sealed);
  await leaveFor(first,'room list');await prepare(second);await second.locator('[data-msg="64"]').waitFor();
  await field(second).press('Enter');await committed(second,'composers',r=>r.stamp!==initial.stamp);
  await holdCheckpointRead(first);
  await first.locator('.wf-chat-room').first().click();await first.waitForFunction(()=>typeof finishCheckpointRead==='function');
  assert.equal(await field(first).isDisabled(),true);
  await field(first).dispatchEvent('keydown',{key:'Enter'});assert.equal((await diskRows(first,'jobs')).length,1);
  await first.evaluate(()=>finishCheckpointRead());await first.locator('[data-msg="64"]').waitFor();await waitForDraft(first);
  assert.equal(await field(first).inputValue(),'');assert.equal(await field(first).isDisabled(),false);
  assert.equal((await diskRows(first,'jobs')).length,1);assert.equal(f.sends.length,0);
});

for(const destination of ['dashboard','room list'])test('returning from '+destination+' preserves a competing memory-only edit',async t=>{
  const f=fixture(t),first=await f.open(),second=await first.context().newPage();
  await prepare(second);await second.locator('[data-msg="64"]').waitFor();await first.context().setOffline(true);
  await first.evaluate(()=>{
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){if(this.name==='composers')throw new DOMException('unavailable','InvalidStateError');return put.apply(this,args);};
    window.restoreWrite=()=>{IDBObjectStore.prototype.put=put;};
  });
  await field(first).fill('Only in the editor');await first.getByText('This device could not save your draft. Keep this conversation open.').waitFor();
  await first.evaluate(()=>restoreWrite());await leaveFor(first,destination);
  await field(second).fill('New on disk');const winner=await committed(second,'composers',r=>r.sealed);
  await returnFrom(first,destination);
  assert.equal(await field(first).inputValue(),'Only in the editor');const use=first.getByRole('button',{name:'Use newer draft',exact:true});
  await use.waitFor({timeout:3500});assert.equal((await diskRows(first,'composers'))[0].stamp,winner.stamp);
  await use.click();await first.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea').value==='New on disk');
});


test('a verified posted order records its consumed server draft when the original receipt was incomplete',async t=>{
  const original='Server draft for the order',f=fixture(t,original);let page=await f.open({production:true,loseReceipt:true});
  await stageOrder(page);await field(page).press('Enter');
  await page.waitForFunction(()=>requestLog.some(r=>r.action==='chat.send')&&!document.querySelector('.wf-chat-composer textarea').disabled);
  assert.equal(await field(page).inputValue(),original);assert.equal((await diskRows(page,'composers')).length,0);
  f.messages.push({id:'65',roomId:f.sends[0].roomId,authorId:'00000000-0000-4000-8000-000000000001',author:'Sam',text:original,
    requestId:f.sends[0].requestId,createdAt:'2026-01-01T00:00:01Z',production:{available:true,number:'W-17',lines:[]}});
  await page.evaluate(()=>{clockOffset+=80000;dispatchEvent(new Event('online'));});
  await committed(page,'composers',r=>r.sealed);
  await page.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea').value==='');
  await page.context().setOffline(true);await f.close();page=await f.open({offline:true});
  assert.equal(await field(page).inputValue(),'');assert.equal(f.sends.length,1);assert.equal((await diskRows(page,'jobs')).length,0);
});
