'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const {prepare,launch,webKit,screenshot}=require('./fixtures/chat-reentry.cjs');
test('two explicit sends commit ciphertext before blocked draft and delivery finish, survive a browser restart and replay once in FIFO order',async t=>{
  const os=require('node:os'),profile=fs.mkdtempSync(path.join(os.tmpdir(),'mark-chat-handoff-'));
  const engine=webKit?webkit:chromium,options=webKit?{}:{executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium'};
  const captures=[],attempts=[],messages=[],receipts=new Map(),gates=[];
  const prefs={draft:'',draftRevision:'1'},actor='00000000-0000-4000-8000-000000000001';
  let blocked=true,draftWriter,context;
  const server=async(action,p)=>{
    if(action==='chat.feed')return {messages:[...messages],prefs:{...prefs}};
    if(action==='chat.draft'){
      captures.push(p);
      if(p.draftRevision!==prefs.draftRevision)return {saved:false};
      prefs.draft=p.text;prefs.draftRevision=String(+prefs.draftRevision+1);draftWriter=p.draftWriteId;
      const result={saved:true,draftRevision:prefs.draftRevision};
      if(blocked)await new Promise(resolve=>gates.push(resolve));
      return result;
    }
    attempts.push(p);
    if(!receipts.has(p.requestId)){
      const id=String(65+messages.length);receipts.set(p.requestId,{id});
      messages.push({id,requestId:p.requestId,createdAt:new Date().toISOString(),authorId:actor,roomId:p.roomId,author:'Sam',text:p.text});
      if(p.draftRevision===prefs.draftRevision||draftWriter===p.draftWriteId&&Number(p.draftRevision)+1===Number(prefs.draftRevision)){
        prefs.draft='';prefs.draftRevision=String(+prefs.draftRevision+1);draftWriter=null;
      }
    }
    // The first browser loses the response after the server has accepted the first UUID.
    if(blocked)await new Promise(resolve=>gates.push(resolve));
    return receipts.get(p.requestId);
  };
  const open=async optionsForPage=>{
    context=await engine.launchPersistentContext(profile,options);
    const page=context.pages()[0]||await context.newPage();
    await page.exposeFunction('handoffServer',server);await prepare(page,optionsForPage);return page;
  };
  const disk=page=>page.evaluate(async()=>{
    const read=(req)=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
    const db=await read(indexedDB.open('MarkRobotPrivateModules_v1'));
    try{
      const tx=db.transaction(['jobs','payload'],'readonly');
      const [rows,sealed]=await Promise.all([read(tx.objectStore('jobs').getAll()),read(tx.objectStore('payload').getAll())]);
      return {rows:rows.sort((a,b)=>a.ordinal-b.ordinal).map(r=>[r.commandKey,r.status]),
        encrypted:sealed.every(r=>r.value?.iv?.length===12&&r.value?.ciphertext?.byteLength>0&&!r.value.fields)};
    }finally{db.close();}
  });
  t.after(async()=>{blocked=false;gates.splice(0).forEach(r=>r());await context?.close();fs.rmSync(profile,{recursive:true,force:true});});
  let page=await open({});await page.locator('[data-msg="64"]').waitFor();
  const draft=page.locator('.wf-chat-composer textarea'),texts=['First held message','Second held message'];
  await draft.fill(texts[0]);await page.waitForFunction(()=>requestLog.some(row=>row.action==='chat.draft'));
  await draft.press('Enter');await page.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea').value==='');
  await page.waitForFunction(()=>requestLog.some(row=>row.action==='chat.send'));
  await draft.fill(texts[1]);
  await draft.evaluate(field=>{
    const prop=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value'),timing=window.sendTiming={};
    field.addEventListener('keydown',()=>{timing.start=performance.now();},{capture:true,once:true});
    Object.defineProperty(field,'value',{get:()=>prop.get.call(field),set:value=>{
      prop.set.call(field,value);if(value===''&&timing.start!==undefined&&timing.commit===undefined)timing.commit=performance.now()-timing.start;
    }});
    const feed=document.querySelector('.wf-chat-feed');
    const observer=new MutationObserver(()=>{
      if(feed.querySelectorAll('[data-pending]').length!==2)return;
      timing.echo=performance.now()-timing.start;observer.disconnect();
    });observer.observe(feed,{subtree:true,childList:true});
  });
  await draft.press('Enter');
  await page.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea').value==='');
  const timing=await page.evaluate(()=>sendTiming);
  assert(Number.isFinite(timing.echo)&&Number.isFinite(timing.commit)&&timing.echo<=timing.commit);
  t.diagnostic('Second send, blocked draft and first delivery: pending DOM '+timing.echo.toFixed(1)+' ms, strict encrypted IDB commit and editor clear '+timing.commit.toFixed(1)+' ms from keydown.');
  const initial=await disk(page),ids=initial.rows.map(r=>r[0]);
  assert.equal(new Set(ids).size,2);assert(initial.encrypted);assert.deepEqual(initial.rows.map(r=>r[1]),['pending','pending']);
  assert.equal(attempts.length,1);assert.equal(attempts[0].draftWriteId,captures[0].draftWriteId);assert.equal(prefs.draft,'');
  await context.close();context=null;
  page=await open({hold:true,offset:70000});
  await page.locator('[data-pending]').getByText(texts[1]).waitFor();
  assert.deepEqual(await page.locator('[data-pending] p').allTextContents(),texts);
  assert.deepEqual((await disk(page)).rows,initial.rows);
  blocked=false;gates.splice(0).forEach(resolve=>resolve());await page.evaluate(()=>unlockNetwork());
  await page.locator('[data-msg="66"]').waitFor();
  assert.deepEqual(messages.map(m=>m.text),texts);assert.deepEqual(messages.map(m=>m.requestId),ids);
  assert.deepEqual(attempts.map(p=>p.requestId),[ids[0],...ids]);assert.deepEqual(attempts[0],attempts[1]);
  assert.deepEqual((await disk(page)).rows.map(r=>r[1]),['posted','posted']);
  assert.equal(await page.locator('[data-pending]').count(),0);
});
test('a denied real outbox budget preserves the editable text and nonce until retry commits it',async t=>{
  const browser=await launch();t.after(()=>browser.close());const page=await browser.newPage();
  await page.addInitScript(()=>{
    window.testQuota=0;
    const storage=navigator.storage;
    Object.defineProperty(navigator,'storage',{get:()=>storage});
    Object.defineProperty(storage,'estimate',{value:async()=>({quota:window.testQuota})});
  });
  await prepare(page);await page.locator('[data-msg="64"]').waitFor();const draft=page.locator('.wf-chat-composer textarea');
  assert.equal(await page.evaluate(async()=>(await navigator.storage.estimate()).quota),0);
  await draft.fill('Keep my work on quota failure');await draft.press('Enter');
  const row=page.locator('[data-pending]'),retry=row.getByRole('button',{name:'Retry'});await retry.waitFor();
  const key=await row.getAttribute('data-pending');
  assert.equal(await draft.inputValue(),'Keep my work on quota failure');
  assert.equal(await page.evaluate(()=>requestLog.some(r=>r.action==='chat.send')),false);
  await page.evaluate(()=>{testQuota=1024**3;clockOffset+=70000;});await retry.click();
  await page.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea').value==='');
  await page.waitForFunction(()=>requestLog.some(r=>r.action==='chat.send'));
  assert.deepEqual(await page.evaluate(()=>requestLog.filter(r=>r.action==='chat.send').map(r=>r.payload.requestId)),[key]);
});
test('real registry reentry paints cached rooms, history, scroll and unsent draft while network is blocked; scope changes discard them',async()=>{
  const browser=await launch();try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await prepare(page);
    await page.locator('[data-msg="64"]').waitFor({state:'attached'});
    const draft=page.locator('.wf-chat-composer textarea'),feed=page.locator('.wf-chat-feed');
    await feed.evaluate(node=>{node.scrollTop=640;});const top=await feed.evaluate(node=>node.scrollTop);
    await draft.fill('This draft must stay in this account');
    await page.evaluate(()=>{clockOffset=7000;networkHeld=true;WFModules.open('dashboard');});
    await page.waitForFunction(()=>!document.querySelector('.wf-chat'));
    await page.evaluate(()=>{window.emptyFlashes=[];window.observeChat=new MutationObserver(()=>{const text=document.querySelector('.wf-chat-rooms')?.textContent||'';if(text.includes('No conversations yet'))emptyFlashes.push(text);});observeChat.observe(document.querySelector('main'),{childList:true,subtree:true});WFModules.open('chat');});
    await page.locator('[data-msg="64"]').waitFor({state:'attached',timeout:1500});
    assert.match(await page.locator('.wf-chat-rooms').innerText(),/Saved Workshop/);assert.equal(await draft.inputValue(),'This draft must stay in this account');
    assert(Math.abs(await feed.evaluate(node=>node.scrollTop)-top)<3,'reading position survives leave and return');
    assert.equal(await page.evaluate(()=>confirmCalls),0,'a retained text draft needs no leave confirmation');assert.deepEqual(await page.evaluate(()=>emptyFlashes),[]);
    assert.equal(await page.locator('.wf-chat-status').innerText(),'','routine cache dates do not clutter the composer');
    await page.evaluate(()=>{messageCount=65;unlockNetwork();});await page.locator('[data-msg="65"]').waitFor({state:'attached'});
    assert.equal(await draft.inputValue(),'This draft must stay in this account');assert(Math.abs(await feed.evaluate(node=>node.scrollTop)-top)<3,'background refresh preserves the reading anchor');
    await page.evaluate(()=>{WFModules.open('dashboard');});await page.waitForFunction(()=>!document.querySelector('.wf-chat'));
    await page.evaluate(()=>{networkHeld=true;person={...person,id:'00000000-0000-4000-8000-000000000008',name:'Different account'};scope={...scope,userId:person.id,currentAccount:person,authGeneration:2};dispatchEvent(new Event('wf-cloud-session-change'));WFModules.open('chat');});
    await page.locator('.wf-chat-loading').waitFor();assert.equal(await page.locator('[data-msg]').count(),0);assert.doesNotMatch(await page.locator('.wf-chat').innerText(),/This draft must stay|Saved Workshop|Private cached message/);
    await page.evaluate(()=>{allowed=false;dispatchEvent(new Event('wf-account-access-change'));unlockNetwork();});await page.locator('.wf-module-notice').waitFor();assert.equal(await page.locator('.wf-chat').count(),0);
    await page.close();
  }finally{await browser.close();}
});
test('a cold reload shows encrypted cached conversation before deferred network and a first uncached load shows loading, never confirmed empty',async()=>{
  const browser=await launch();try{
    const page=await browser.newPage({viewport:{width:390,height:844}});await prepare(page,{hold:true});
    await page.locator('.wf-chat-loading').waitFor();assert.equal(await page.locator('.wf-chat-empty').count(),0);await page.evaluate(()=>unlockNetwork());
    await page.locator('[data-msg="64"]').waitFor({state:'attached'});await page.reload();await prepare(page,{hold:true,initial:false});
    await page.locator('[data-msg="64"]').waitFor({state:'attached',timeout:2500});assert.match(await page.locator('.wf-chat-rooms').innerText(),/Saved Workshop/);
    assert.equal(await page.locator('.wf-chat-empty').count(),0);await page.evaluate(()=>unlockNetwork());await page.close();
  }finally{await browser.close();}
});
test('chat settings are full pages with working profile, room preferences, feedback and saved-copy panels in five languages',async()=>{
  const browser=await launch();try{
    for(const [lang,width,height] of [['ar',320,740],['en',390,844],['tr',430,900],['fr',1024,768],['ru',390,844]]){
      const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500});await prepare(page,{lang});await page.locator('[data-msg="64"]').waitFor({state:'attached'});
      await page.locator('.wf-chat-head .wf-chat-more-tools>summary').click();
      const labels={en:'Chat settings',ar:'إعدادات الدردشة',tr:'Mark Sohbet ayarları',fr:'Réglages du chat',ru:'Настройки чата'};
      await page.locator('.wf-chat-head').getByRole('button',{name:labels[lang],exact:true}).click();
      const settings=page.locator('.wf-chat-settings-page'),box=await settings.boundingBox();assert.equal(box.x,0);assert.equal(box.y,0);assert.equal(box.width,width);assert.equal(box.height,height);
      assert.equal(await page.locator('dialog[open]').count(),0);assert.deepEqual(await settings.locator('[data-setting]').evaluateAll(rows=>rows.map(row=>row.dataset.setting).sort()),
        ['chats','notifications','privacy','profile','storage','wow-pattern']);
      await settings.locator('[data-setting="wow-pattern"]').click();
      const patterns=settings.locator('.wow-paper-options button');
      await patterns.last().click();
      assert.equal(await patterns.last().getAttribute('aria-pressed'),'true');
      await page.locator('.wf-chat-settings-back').click();
      assert.equal(await settings.locator('[data-setting="privacy"]').count(),1);
      if(lang==='ar'||lang==='en')await screenshot(page,'settings-home-'+lang);
      await settings.locator('[data-setting="profile"]').click();const name=settings.locator('input:not([type="file"]):not([type="checkbox"])').first();await name.fill('Updated Registered Name');
      await settings.locator('.wf-collab-primary').click();await settings.locator('[data-setting="profile"]').waitFor();assert.match(await settings.innerText(),/Updated Registered Name/);
      await settings.locator('[data-setting="chats"]').click();
      // The disappearing selector can move when staff-only follow-up is present.
      await settings.locator('select').evaluateAll(nodes=>{const field=nodes.find(n=>Array.from(n.options).some(o=>o.value==='24h'));field.value='7d';field.dispatchEvent(new Event('change',{bubbles:true}));});
      await settings.locator('.wf-collab-primary').click();await settings.locator('[data-setting="chats"]').waitFor();assert.equal(await page.evaluate(()=>prefs.disappearing),'7d');
      await settings.locator('[data-setting="notifications"]').click();assert(await settings.locator('input[type="range"]').count()>0);await page.locator('.wf-chat-settings-back').click();
      await settings.locator('[data-setting="storage"]').click();await settings.locator('[data-folder-state="unsupported"]').waitFor();
      assert.equal(await settings.locator('[data-device-folder="choose"]').isVisible(),false);assert.equal(await settings.evaluate(n=>n.scrollWidth>innerWidth),false);
      if(lang==='ar'||lang==='en')await screenshot(page,'settings-storage-'+lang);
      await page.locator('.wf-chat-settings-back').click();await page.locator('.wf-chat-settings-back').click();assert.equal(await settings.count(),0);assert.equal(await page.locator('.wf-chat-main').evaluate(node=>node.inert),false);
      await page.close();
    }
  }finally{await browser.close();}
});
test('sent and received images render as real authorized inline previews, drafts show the selected photo, and offline/scope changes stay honest',async()=>{
  const browser=await launch();try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const png=Buffer.from((await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=600;canvas.height=360;const c=canvas.getContext('2d');c.fillStyle='#c7dcd8';c.fillRect(0,0,600,360);c.fillStyle='#5b8276';c.fillRect(60,100,480,190);c.fillStyle='#2f534a';c.fillRect(85,285,18,55);c.fillRect(495,285,18,55);return canvas.toDataURL('image/png');})).split(',')[1],'base64');
    await page.route('https://private.test/storage/**',route=>route.fulfill({body:png,contentType:'image/png'}));
    await prepare(page,{media:true});const image=page.locator('[data-media-kind="image"] img');
    await page.waitForFunction(()=>document.querySelector('[data-media-kind="image"] img')?.naturalWidth===600);
    assert.equal(await image.locator('..').getAttribute('data-media-state'),'ready');assert.doesNotMatch(await page.locator('[data-msg="64"]').innerText(),/https:\/\/|token=/);
    await screenshot(page,'inline-photo-and-mark-wallpaper');
    await image.click();await page.waitForFunction(()=>document.querySelector('dialog .wf-chat-media')?.naturalWidth===600);
    assert.match(await page.locator('dialog .wf-chat-media').getAttribute('src'),/^blob:/);await page.getByRole('button',{name:'Close',exact:true}).click();
    await page.locator('.wf-chat-composer input[type="file"]').setInputFiles({name:'chosen-photo.png',mimeType:'image/png',buffer:png});
    await page.waitForFunction(()=>document.querySelector('.wf-chat-draft-image')?.naturalWidth===600);
    assert.equal(await page.evaluate(()=>requestLog.filter(x=>x.action==='chat.sendFile'||x.action==='chat.upload').length),0,'selecting a picture does not upload before Send');
    await screenshot(page,'photo-draft-preview');await page.locator('.wf-chat-draft-info').getByRole('button',{name:'Cancel',exact:true}).click();
    await page.evaluate(()=>{WFModules.open('dashboard');});await page.waitForFunction(()=>!document.querySelector('.wf-chat'));
    await page.context().setOffline(true);await page.evaluate(()=>WFModules.open('chat',{roomId:room.id}));await page.locator('[data-media-state="offline"]').waitFor({state:'attached'});
    assert.match(await page.locator('[data-media-state="offline"]').innerText(),/Connect to load/);assert.equal(await page.locator('[data-media-state="offline"] img').getAttribute('src'),null);
    await page.evaluate(()=>{allowed=false;dispatchEvent(new Event('wf-account-access-change'));});await page.locator('.wf-module-notice').waitFor();assert.equal(await image.count(),0);
    await page.context().setOffline(false);await page.close();
  }finally{await browser.close();}
});
test('a trusted folder choice writes actual encrypted bytes through native file handles and stops on account switch',async t=>{
  const browser=await launch();try{
    const page=await browser.newPage({viewport:{width:390,height:844}});await prepare(page,{folder:true});await page.locator('[data-msg="64"]').waitFor({state:'attached'});
    const native=await page.evaluate(async()=>{try{return typeof (await navigator.storage.getDirectory()).queryPermission==='function';}catch(_){return false;}});
    if(!native){t.skip('This engine has no permission-queryable native file handle; unsupported settings and controller permission tests cover its fallback.');return;}
    await page.locator('.wf-chat-head .wf-chat-more-tools>summary').click();await page.locator('.wf-chat-head').getByRole('button',{name:'Chat settings',exact:true}).click();
    await page.locator('[data-setting="storage"]').click();assert.equal(await page.evaluate(()=>folderChoices.length),0);
    await page.locator('[data-device-folder="choose"]').click();await page.locator('[data-folder-state="ready"]').waitFor();
    // Poll the completed async read, not a Promise returned to waitForFunction.
    // The picker first reports ready, then commits its encrypted native write.
    let copy;const deadline=Date.now()+10000;
    do{
      copy=await page.evaluate(async()=>{
        const root=await navigator.storage.getDirectory(),files=[];
        try{
          const dir=await root.getDirectoryHandle('Mark Robot');
          for await(const [name,item] of dir.entries()){
            const data=new Uint8Array(await (await item.getFile()).arrayBuffer());
            files.push({name,length:data.length,header:new TextDecoder().decode(data.slice(0,4)),text:new TextDecoder().decode(data)});
          }
        }catch(error){if(error.name!=='NotFoundError')throw error;}
        return {choices:folderChoices,files};
      });
      if(copy.files.some(file=>file.length>100))break;
      await new Promise(resolve=>setTimeout(resolve,25));
    }while(Date.now()<deadline);
    assert.equal(copy.choices.length,1);assert.equal(copy.choices[0].trusted,true);assert.equal(copy.choices[0].options.mode,'readwrite');assert.equal(copy.files.length,1);
    assert.equal(copy.files[0].header,'MRC1');assert.doesNotMatch(copy.files[0].text,/Sam Registered Name|Saved Workshop|Private cached message|CryptoKey|access_token/);assert(copy.files[0].length>100);
    await page.evaluate(()=>{allowed=false;dispatchEvent(new Event('wf-account-access-change'));});await page.locator('.wf-module-notice').waitFor();assert.equal(await page.locator('.wf-chat-settings-page').count(),0);
    assert.equal(await page.evaluate(()=>folderChoices.length),1,'revocation never opens another picker');await page.close();
  }finally{await browser.close();}
});

test('chat-only staff can explicitly request one test notification for their enabled device',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const page=await browser.newPage();await prepare(page,{employee:true});await page.locator('[data-msg="64"]').waitFor();
  await page.evaluate(()=>{
    document.documentElement.lang='en';
    const listeners=new Set();window.pushState={status:'ready',busy:false,canEnable:true,canTest:false,entries:[],feedback:''};
    window.pushGestures=[];window.pushChanged=patch=>{Object.assign(pushState,patch);for(const draw of listeners)draw(pushState);};
    window.WFPush={getSnapshot:()=>({...pushState}),subscribe:fn=>{listeners.add(fn);return ()=>listeners.delete(fn);},
      async test(){pushGestures.push(navigator.userActivation.isActive);pushChanged({busy:true,canTest:false,feedback:''});
        const accepted=await new Promise(resolve=>window.finishTest=resolve);
        pushChanged({busy:false,canTest:true,feedback:accepted?'testQueued':'failed'});}};
  });
  await page.addScriptTag({path:path.resolve(__dirname,'../modules/platform/push/wow-push-settings.js')});
  assert.equal(await page.evaluate(()=>WFAccountAccess.can('settings.view')),false);
  await page.locator('.wf-chat-head .wf-chat-more-tools>summary').click();
  await page.getByRole('button',{name:'Chat settings',exact:true}).click();
  const settings=page.locator('.wf-chat-settings-page'),open=()=>settings.locator('[data-setting="notifications"]').click();
  await open();const request=settings.getByRole('button',{name:'Send a test notification',exact:true});
  assert.equal(await request.count(),0);
  await page.evaluate(()=>pushChanged({status:'enabled',canEnable:false,canTest:true}));await request.waitFor();
  assert.deepEqual(await page.evaluate(()=>pushGestures),[]);
  await request.click();assert.equal(await request.isDisabled(),true);
  await request.evaluate(button=>button.click());assert.deepEqual(await page.evaluate(()=>pushGestures),[true]);
  await page.evaluate(()=>finishTest(true));await settings.getByText('A test notification was requested for this device.',{exact:true}).waitFor();
  await request.click();await page.evaluate(()=>finishTest(false));await settings.getByText('The request could not be completed.',{exact:true}).waitFor();
  await request.click();await settings.locator('.wf-chat-settings-back').click();await open();
  await page.evaluate(()=>finishTest(true));await page.waitForFunction(()=>!WFPush.getSnapshot().busy);
  assert.equal(await settings.getByText('A test notification was requested for this device.',{exact:true}).count(),0);
  await request.click();
  await page.evaluate(()=>{window.oldResult=document.querySelector('.wf-chat-settings-form [role="status"]');scope={...scope,authGeneration:scope.authGeneration+1};finishTest(true);});
  await page.waitForFunction(()=>!WFPush.getSnapshot().busy);
  assert.equal(await page.evaluate(()=>oldResult.textContent),'');assert.deepEqual(await page.evaluate(()=>pushGestures),[true,true,true,true]);
});
test('foreground permission recheck preserves the selected chat and draft; reconnect refreshes and a confirmed denial clears them',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});await prepare(page,{employee:true});
  const last=page.locator('[data-msg="64"]'),draft=page.locator('.wf-chat-composer textarea');await last.waitFor({state:'attached'});
  await draft.fill('Keep my draft through foreground verification');
  await page.evaluate(()=>{
    window.checking=false;WFAccountAccess.isRevalidating=()=>checking;
    const can=WFAccountAccess.can;WFAccountAccess.can=p=>!checking&&can(p);
    clockOffset+=70000;networkHeld=true;document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForFunction(()=>waiters.length>0);
  await page.evaluate(()=>{
    checking=true;dispatchEvent(new Event('wf-cloud-session-change'));document.dispatchEvent(new Event('visibilitychange'));
    unlockNetwork();
  });
  await page.waitForTimeout(150);
  assert.equal(await last.count(),1);assert.equal(await draft.inputValue(),'Keep my draft through foreground verification');
  await page.evaluate(()=>{messageCount=65;checking=false;dispatchEvent(new Event('wf-account-access-change'));});
  await page.locator('[data-msg="65"]').waitFor({state:'attached'});
  assert.equal(await draft.inputValue(),'Keep my draft through foreground verification');
  await page.evaluate(()=>{allowed=false;dispatchEvent(new Event('wf-account-access-change'));});
  await page.locator('.wf-module-notice').waitFor();assert.equal(await page.locator('[data-msg]').count(),0);
});
test('default chat wallpaper shows local doodles in both themes while explicit colors keep their own artwork',async t=>{
  const browser=await launch();t.after(()=>browser.close());const page=await browser.newPage();await prepare(page);
  const thread=page.locator('.wf-chat-thread');await page.locator('[data-msg="64"]').waitFor({state:'attached'});
  await page.evaluate(()=>{prefs.markWallpaper='off';clockOffset+=70000;dispatchEvent(new Event('wf-account-access-change'));});
  await page.waitForFunction(()=>document.querySelector('.wf-chat-feed')?.dataset.markPaper===undefined);
  for(const theme of ['light','dark']){
    await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
    const style=await thread.evaluate(n=>{const s=getComputedStyle(n,'::before');return [s.backgroundImage,s.filter,s.pointerEvents];});
    assert.match(style[0],/mark-chat-doodles/);assert.equal(style[2],'none');
    assert.equal(style[1],theme==='dark'?'invert(1)':'none');
  }
  await page.evaluate(()=>{prefs.wallpaper='warm';clockOffset+=70000;dispatchEvent(new Event('wf-account-access-change'));});
  await page.locator('.wf-chat-feed[data-wallpaper="warm"]').waitFor();
  assert.doesNotMatch(await thread.evaluate(n=>getComputedStyle(n,'::before').backgroundImage),/doodles/);
});
test('native room, text outbox and advanced actions share the scoped web workspace and retire after revocation',async t=>{
  const browser=await launch();t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>{window.snapshots=[];window.MarkNativeChatPort={postMessage:raw=>snapshots.push(JSON.parse(raw))};});
  await prepare(page,{employee:true,native:true});
  await page.waitForFunction(()=>snapshots.at(-1)?.screen==='thread'&&snapshots.at(-1).canSend);
  const state=()=>page.evaluate(()=>snapshots.at(-1)),initial=await state();
  assert(initial.items.some(i=>i.text==='Private cached message 64'));assert.match(initial.scope,/^[\da-f-]{36}$/);
  const command=(type,extra={})=>page.evaluate(m=>MarkNativeChat.action(m),{type,roomId:initial.roomId,scope:initial.scope,...extra});
  assert.equal(await command('draft',{scope:'wrong',text:'private'}),false);
  const content='Send once from native composer';assert.equal(await command('draft',{text:content}),true);
  await page.waitForFunction(text=>snapshots.at(-1)?.draft===text,content);
  const first=await state();assert.equal(await command('send',{text:content,revision:first.revision}),true);
  assert.equal(await command('send',{text:content,revision:first.revision}),false);
  await page.waitForFunction(()=>requestLog.some(r=>r.action==='chat.send'));
  assert.equal(await page.evaluate(()=>requestLog.filter(r=>r.action==='chat.send').length),1);
  await command('rooms');await page.waitForFunction(()=>snapshots.at(-1)?.screen==='rooms');
  assert.equal((await state()).items[0].id,initial.roomId);
  assert.equal(await command('room',{roomId:'',id:'unlisted'}),false);
  await command('room',{roomId:'',id:initial.roomId});await page.waitForFunction(()=>snapshots.at(-1)?.screen==='thread');
  await command('more');assert.deepEqual(await state(),{screen:'hide'});
  await page.getByRole('button',{name:'Open native chat'}).last().click();
  await page.waitForFunction(()=>snapshots.at(-1)?.screen==='thread');
  await page.evaluate(()=>{allowed=false;dispatchEvent(new Event('wf-account-access-change'));});
  await page.locator('.wf-module-notice').waitFor();assert.deepEqual(await state(),{screen:'hide'});
});
test('native delivery ticks, viewport acknowledgements, emoji toggles and quoted sends use authenticated chat operations',async t=>{
  const browser=await launch();t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>{window.snapshots=[];window.testReceipt='delivered';window.MarkNativeChatPort={postMessage:raw=>snapshots.push(JSON.parse(raw))};});
  await prepare(page,{employee:true,native:true});await page.waitForFunction(()=>snapshots.at(-1)?.canSend);
  const state=()=>page.evaluate(()=>snapshots.at(-1)),first=await state();
  const cmd=async(type,extra={})=>{const {scope,roomId,revision}=await state();return page.evaluate(m=>MarkNativeChat.action(m),{scope,roomId,revision,type,...extra});};
  const find=id=>first.items.find(row=>row.messageId===id);
  assert.equal(find('64').receipt,'delivered');assert.match(find('64').receiptLabel,/Deliver/i);assert.equal(find('63').receipt,undefined);
  await page.waitForFunction(()=>requestLog.some(row=>row.action==='chat.receipts'&&row.payload.state==='delivered'));
  const reads=()=>page.evaluate(()=>requestLog.filter(row=>row.action==='chat.receipts'&&row.payload.state==='read').flatMap(row=>row.payload.messageIds));
  assert.deepEqual(await reads(),[]);await cmd('seen',{ids:['61','64','9999']});await cmd('seen',{ids:['61']});assert.deepEqual(await reads(),['61']);
  assert.equal(await cmd('react',{id:'63',emoji:'x'}),false);assert.equal(await cmd('react',{id:'63',emoji:'👍'}),true);
  await page.waitForFunction(()=>snapshots.at(-1).items.find(m=>m.messageId==='63')?.reactions?.['👍']===1);
  await cmd('react',{id:'63',emoji:'👍'});await page.waitForFunction(()=>!snapshots.at(-1).items.find(m=>m.messageId==='63')?.myReaction);
  assert.equal(await cmd('reply',{id:'63'}),true);await page.waitForFunction(()=>snapshots.at(-1)?.replyTo?.id==='63');
  assert.equal((await state()).replyTo.text,'Private cached message 63');await cmd('cancelReply');await page.waitForFunction(()=>!snapshots.at(-1).replyTo);
  await cmd('reply',{id:'63'});await page.waitForFunction(()=>snapshots.at(-1)?.replyTo?.id==='63');const text='Scoped quoted reply';
  await cmd('draft',{text});await page.waitForFunction(txt=>snapshots.at(-1)?.draft===txt,text);assert.equal(await cmd('send',{text}),true);
  await page.waitForFunction(()=>requestLog.some(row=>row.action==='chat.send'&&row.payload.replyId==='63'&&row.payload.text==='Scoped quoted reply'));
});
test('native timeline describes real call card markup and distinguishes voice, polls and generic documents without shared links',async t=>{
  const browser=await launch();t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>{window.snapshots=[];window.testNativeMedia=true;window.MarkNativeChatPort={postMessage:raw=>snapshots.push(JSON.parse(raw))};});
  await prepare(page,{employee:true,native:true});await page.waitForFunction(()=>snapshots.at(-1)?.canSend);
  await page.evaluate(()=>{
    const row=document.createElement('div');row.className='wf-chat-line system wf-chat-call-event';row.dataset.timelineKey='call:test';
    row.innerHTML='<span class="wf-chat-call-chip"><span class="wf-history-icon" role="img" aria-label="Outgoing · Video"></span><span>Missed call</span><small>15:26</small></span>';
    document.querySelector('[data-chat-timeline]').append(row);
  });
  await page.waitForFunction(()=>snapshots.at(-1)?.items.some(i=>i.kind==='call'));
  const items=await page.evaluate(()=>snapshots.at(-1).items),row=id=>items.find(i=>i.messageId===id);
  assert.equal(items.at(-1).text,'Outgoing · Video · Missed call');assert.equal(items.at(-1).time,'15:26');
  assert.equal(row('63').text,'Audio · voice-note.ogg');assert.equal(row('64').text,'PDF · brief.pdf');
  assert.equal(row('64').title,'');assert.equal(items.some(r=>JSON.stringify(r).includes('token=')),false);
});
for(const [lang,dx,cancel] of [['en',-85,'Cancel'],['ar',85,'إلغاء']]){
  test('rooms-only Android shows the fully featured web thread, reports visible reads and returns to the native inbox ('+lang+')',async t=>{
    const browser=await launch();t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await page.addInitScript(()=>{window.snapshots=[];window.MarkNativeRoomsOnly={postMessage(){}};window.MarkNativeChatPort={postMessage:raw=>snapshots.push(JSON.parse(raw))};});
    await prepare(page,{employee:true,native:true,lang});await page.locator('.wf-chat-back').waitFor();
    const bubble=page.locator('[data-msg="63"] .wf-chat-bubble');await bubble.scrollIntoViewIfNeeded();
    await page.locator('.wf-chat-composer textarea:enabled').waitFor();
    await bubble.evaluate((n,dx)=>{
      const box=n.getBoundingClientRect(),start=box.x+box.width/2,end=start+dx;
      for(const [type,x] of [['pointerdown',start],['pointermove',end],['pointerup',end]])
        n.dispatchEvent(new PointerEvent(type,{pointerId:4,pointerType:'touch',isPrimary:true,button:0,clientX:x,clientY:box.y+box.height/2,bubbles:true}));
    },dx);
    const info=page.locator('.wf-chat-draft-info');
    assert.match(await info.innerText(),/Private cached message 63/);
    await info.getByRole('button',{name:cancel,exact:true}).click();
    assert.doesNotMatch(await info.innerText(),/Private cached message 63/);
    await page.waitForFunction(()=>snapshots.at(-1)?.screen==='hide');await page.locator('[data-msg="64"]').last().scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>requestLog.some(r=>r.action==='chat.receipts'&&r.payload.state==='read'&&r.payload.messageIds.includes('63')));
    await page.locator('.wf-chat-back').click();await page.waitForFunction(()=>snapshots.at(-1)?.screen==='rooms'&&snapshots.at(-1)?.items.length);
  });
}
test('background call and member-directory denials retain the authorized room and unsent message',async t=>{
  const browser=await launch();t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>{
    window.testDenyMembers=true;window.deniedCalls=0;
    window.WFChatCallUI={mount:()=>({attach(){return ()=>{};},updateLanguage(){},dispose(){},hasActiveCall:()=>false,controls:()=>document.createElement('span'),refresh:async()=>{
      window.deniedCalls++;throw Object.assign(Error('ACCESS_DENIED'),{status:403,code:'ACCESS_DENIED'});
    }})};
  });
  await prepare(page,{employee:true});await page.locator('[data-msg="64"]').waitFor();
  const input=page.locator('.wf-chat-composer textarea');assert.equal(await page.evaluate(()=>requestLog.filter(r=>r.action==='chat.members').length),0);
  await input.fill('keep this draft @a');await page.waitForFunction(()=>requestLog.some(r=>r.action==='chat.members'));
  await page.evaluate(()=>dispatchEvent(new Event('online')));assert.equal(await page.evaluate(()=>deniedCalls),0);
  assert.equal(await input.inputValue(),'keep this draft @a');assert.equal(await page.locator('[data-msg="64"]').count(),1);
});
test('unconfirmed empty encrypted inbox and a transient outage keep loading until the server supplies the target room without reentry',async t=>{
  const browser=await launch();t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>{window.fixtureRooms=[];});await prepare(page,{employee:true});await page.locator('.wf-chat-rooms .wf-chat-empty').waitFor();
  await page.reload();await prepare(page,{employee:true,hold:true,initial:false});
  const rooms=page.locator('.wf-chat-rooms');
  await rooms.locator('.wf-chat-loading').waitFor();
  assert.equal(await rooms.locator('.wf-chat-empty').count(),0);
  await page.evaluate(()=>{window.seenEmpty=false;new MutationObserver(()=>{
    if(document.querySelector('.wf-chat-rooms .wf-chat-empty'))seenEmpty=true;
  }).observe(document.querySelector('.wf-chat-rooms'),{childList:true,subtree:true});window.roomsFailure=true;unlockNetwork();});
  await page.waitForFunction(()=>requestLog.some(row=>row.action==='chat.rooms'));
  await rooms.getByText('Your conversations will appear when the connection returns.').waitFor();
  await page.evaluate(()=>{window.fixtureRooms=[room];roomsFailure=false;});
  await page.locator('[data-msg="64"]').waitFor({state:'attached',timeout:11000});
  assert.equal(await page.evaluate(()=>seenEmpty),false);
});
test('persisted dark theme is applied by the production head before subsequent scripts and content',async t=>{
  const browser=await launch();t.after(()=>browser.close());const page=await browser.newPage();
  await page.addInitScript(()=>localStorage.setItem('wf_theme','dark'));
  const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),marker=source.indexOf('<script id="wf-initial-theme">');
  assert(marker>source.indexOf('id="wf-owner-activation-bootstrap"'));
  const head=source.slice(0,source.indexOf('</script>',marker)+9);
  await page.route('https://theme.test/',r=>r.fulfill({contentType:'text/html',body:head+'<script>window.beforeBody=[document.documentElement.dataset.theme,!!document.body];</script></head><body>Chat</body></html>'}));
  await page.goto('https://theme.test/');assert.deepEqual(await page.evaluate(()=>beforeBody),['dark',false]);
});
test('first native chat frame presents the themed loading surface before network and retains the conversation through a same-session check',async t=>{
  const browser=await launch();t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>{window.snapshots=[];window.MarkNativeChatPort={postMessage:raw=>snapshots.push(JSON.parse(raw))};});
  await prepare(page,{native:true,employee:true,lang:'ar',hold:true});
  await page.waitForFunction(()=>snapshots.some(s=>s.loading));
  const initial=await page.evaluate(()=>snapshots.filter(s=>s.screen!=='hide')[0]);
  assert.equal(initial.screen,'rooms');assert.equal(initial.loading,true);assert.equal(initial.dark,true);assert.equal(initial.rtl,true);assert.deepEqual(initial.items,[]);
  assert.equal(await page.locator('.wf-chat-filters').isVisible(),false);assert.equal(await page.locator('#bottomNav').isVisible(),false);
  await page.evaluate(()=>unlockNetwork());await page.waitForFunction(()=>snapshots.at(-1)?.screen==='thread'&&!snapshots.at(-1)?.loading);
  const changes=await page.evaluate(async()=>{
    const count=snapshots.length;window.checking=true;WFAccountAccess.isRevalidating=()=>checking;
    const can=WFAccountAccess.can;WFAccountAccess.can=p=>!checking&&can(p);dispatchEvent(new Event('wf-cloud-session-change'));
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
    checking=false;dispatchEvent(new Event('wf-account-access-change'));return snapshots.slice(count);
  });
  assert(!changes.some(s=>s.screen==='hide'||s.loading));assert.equal(await page.locator('#bottomNav').isVisible(),false);
});

test('an offline device without a saved inbox shows a connection instruction and no animated loading rows',async t=>{
  const browser=await launch();t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.addInitScript(()=>{Object.defineProperty(navigator,'onLine',{get:()=>false});window.roomsFailure=true;});
  await prepare(page,{employee:true});
  const list=page.locator('.wf-chat-rooms');
  await list.getByText('No conversations are saved on this device for this account. Connect to load them.').waitFor();
  assert.equal(await list.getAttribute('aria-busy'),'false');assert.equal(await list.locator('.wf-chat-skeleton-row').count(),0);
});


test('Android delegates a photo-bearing inbox to the authorized web list and keeps photo references off the native bridge',async t=>{
  const browser=await launch();t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>{
    window.snapshots=[];
    window.MarkNativeRoomsOnly={postMessage(){}};
    window.MarkNativeChatPort={postMessage:raw=>snapshots.push(JSON.parse(raw))};
    window.fixtureRooms=[{id:'00000000-0000-4000-8000-000000000002',kind:'group',name:'Photo Workshop',role:'owner',avatar:'private-inbox-avatar'}];
  });
  await prepare(page,{employee:true,native:true});await page.locator('.wf-chat-back').click();
  const row=page.locator('[data-room-id="00000000-0000-4000-8000-000000000002"]');
  await row.waitFor();
  await page.waitForFunction(()=>snapshots.at(-1)?.screen==='hide'&&!document.querySelector('[data-native-chat-presented]'));
  assert.equal(await page.evaluate(()=>JSON.stringify(snapshots).includes('private-inbox-avatar')),false);
  await row.click();await page.locator('.wf-chat-back').waitFor();
});

test('a deliberate leading-edge pull returns from a thread and keeps its draft, a reversal stays in the thread',{skip:webKit},async t=>{
 const browser=await launch();t.after(()=>browser.close());
 for(const lang of ['ar','en']){
  const page=await browser.newPage({viewport:{width:390,height:820},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(5000);
  await prepare(page,{lang,employee:true});
  const feed=page.locator('.wf-chat-feed'),draft=page.locator('.wf-chat-composer textarea');
  await feed.locator('[data-msg]').last().waitFor();await draft.fill('Keep this draft');
  const session=await page.context().newCDPSession(page);
  async function pull(distances){
   const box=await feed.boundingBox(),x=lang==='ar'?356:34,y=Math.round(box.y+box.height*.44);
   const send=(type,d)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+(lang==='ar'?-d:d),y}]});
   await send('touchStart',0);
   for(const d of distances)await send('touchMove',d);
   await send('touchEnd',0);
  }
  await pull([24,118,10]);assert(await draft.isVisible());
  await pull([26,60,145]);await page.locator('.wf-chat-back').waitFor({state:'hidden'});
  await page.locator('[data-room-id="00000000-0000-4000-8000-000000000002"]').tap();
  await draft.waitFor();assert.equal(await draft.inputValue(),'Keep this draft');
  await page.waitForFunction(()=>!document.querySelector('.wf-chat-composer').inert);
  assert.equal(await draft.inputValue(),'Keep this draft');
  await page.close();
 }
});
