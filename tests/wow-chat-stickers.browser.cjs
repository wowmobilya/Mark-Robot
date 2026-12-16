'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const {prepare,screenshot,webKit}=require('./fixtures/chat-reentry.cjs');
const chat=path.join(__dirname,'..','modules','chat');
const stickerText='😍 [WOW]';
const draftText='مسودة لم أرسلها بعد';
const fallback='A note with '+stickerText+' is still text';
const invalid='🧩 [WOW]';
const draft='.wf-chat-composer textarea';
const face='.wf-chat-sticker[data-sticker="love"][role="img"]';

// The two pages use isolated browser storage. Only the chat.send payload crosses
// from the author's account to the other account's chat.feed response.
async function openChat(browser,{sender,wire,errors,lang=sender?'ar':'en'}){
  const page=await browser.newPage({viewport:{width:sender?320:390,height:sender?640:844},
    isMobile:true,hasTouch:true,reducedMotion:sender?'no-preference':'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(8000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>route.abort());
  page.once('domcontentloaded',()=>page.route('**/sticker-shell.svg*',route=>route.fulfill({path:path.join(chat,'sticker-shell.svg')})));
  if(sender)await page.addInitScript(()=>{
    window.WFMarkChatApp=true;
    document.addEventListener('DOMContentLoaded',()=>document.documentElement.dataset.wfChatApp='true');
  });
  await page.addInitScript({content:['sticker-catalog.js','stickers.js','emoji-picker.js']
    .map(file=>fs.readFileSync(path.join(chat,file),'utf8')).join('\n;\n')});
  const prefs={draft:sender?draftText:'',draftRevision:'8'};
  await page.exposeFunction('handoffServer',async(action,payload)=>{
    if(action==='chat.draft'){
      if(payload.draftRevision!==prefs.draftRevision)return {saved:false};
      prefs.draft=payload.text;
      prefs.draftRevision=String(Number(prefs.draftRevision)+1);
      return {saved:true,draftRevision:prefs.draftRevision};
    }
    if(action==='chat.send'){
      wire.push(payload);
      if(payload.draftRevision===prefs.draftRevision)prefs.draft='';
      return {id:String(66+wire.length)};
    }
    const roomId=payload.roomId;
    const messages=[fallback,invalid,...wire.map(item=>item.text)].map((text,index)=>({
      id:String(65+index),roomId,text,author:'Ada',createdAt:new Date().toISOString(),
      authorId:sender&&index>=2?'00000000-0000-4000-8000-000000000001':'00000000-0000-4000-8000-000000000003',
      requestId:sender?wire[index-2]?.requestId:undefined
    }));
    return {messages,prefs};
  });
  await prepare(page,{lang});
  if(sender)await page.addScriptTag({path:path.join(chat,'../../vendor/motion-15.0.2/dom-mini.js')});
  // The sticker panel must work even if the optional Unicode catalog fails.
  await page.route('**/modules/chat/emoji-data-18.json*',route=>route.fulfill({status:503,body:''}));
  await page.locator('[data-msg="66"]').waitFor();
  await page.locator(draft+':enabled').waitFor();
  await page.waitForFunction(({selector,value})=>document.querySelector(selector)?.value===value,{selector:draft,value:prefs.draft});
  return {page,prefs};
}

async function showStickers(page){
  await page.locator('.wf-chat-composer summary.wf-chat-emoji').tap();
  await page.locator('.wf-sticker-tab').tap();
  await page.locator('.wf-sticker-tray').waitFor();
}
const love='button[data-send-sticker="love"]';

test('WOW CHAT phone sends a face without consuming the draft and Mark shows it with reduced motion',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{}:{executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const wire=[],errors=[];
  const {page,prefs}=await openChat(browser,{sender:true,wire,errors});
  const editor=page.locator(draft);
  await showStickers(page);
  const choice=page.locator(love);
  const groups=page.locator('button[data-sticker-group]');
  const groupNames=await groups.evaluateAll(items=>items.map(item=>item.dataset.stickerGroup));
  assert.equal(new Set(groupNames).size,9);
  const ids=new Set();
  for(const name of groupNames){
    await page.locator('button[data-sticker-group="'+name+'"]').tap();
    const items=page.locator('.wf-sticker-tray button[data-send-sticker]:visible');
    const group=await items.evaluateAll(list=>list.map(el=>el.dataset.sendSticker));
    assert.equal(group.length,12,name);
    for(const sticker of group)ids.add(sticker);
  }
  assert.equal(ids.size,108);
  await groups.first().tap();
  const bounds=await choice.boundingBox();
  assert(bounds&&bounds.width>=44&&bounds.height>=44,'sticker needs a touch-sized target');
  assert(await page.locator('.wf-sticker-tray').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await screenshot(page,'wow-sticker-tray');
  await choice.focus();
  await page.keyboard.press('Escape');
  await page.locator('.wf-sticker-tray').waitFor({state:'hidden'});
  assert.equal(wire.length,0);
  assert.equal(await editor.inputValue(),draftText);
  await showStickers(page);
  await choice.tap();
  await page.locator('[data-msg="67"].own '+face).waitFor();
  assert.equal(wire.length,1);
  assert.equal(wire[0].text,stickerText);
  assert(wire[0].requestId);
  assert.equal(await editor.inputValue(),draftText);
  assert.equal(prefs.draft,draftText);
  assert.equal(await page.locator('.wf-sticker-tray').isVisible(),false);
  const replay=page.locator('[data-msg="67"] .wf-sticker-replay');
  await replay.tap();
  await page.waitForFunction(()=>document.querySelector('[data-msg="67"] .wf-chat-sticker')
    ?.getAnimations({subtree:true}).some(a=>a.playState==='running'),null,{timeout:3000});
  assert.equal(wire.length,1,'replay must not send a second message');
  assert.equal(await page.locator('[data-msg="67"] .wf-sticker-head').evaluate(el=>el.getAnimations().length>0),true);
  await screenshot(page,'wow-sticker-sent');

  const {page:peer}=await openChat(browser,{sender:false,wire,errors});
  const received=peer.locator('[data-msg="67"]:not(.own) '+face);
  await received.waitFor();
  assert((await received.getAttribute('aria-label'))?.trim());
  await peer.locator('[data-msg="67"] .wf-sticker-replay').tap();
  assert.equal(await received.evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.playState==='running').length),0);
  for(const [id,text] of [[65,fallback],[66,invalid]]){
    const line=peer.locator('[data-msg="'+id+'"]');
    assert.equal(await line.locator('.wf-chat-sticker').count(),0);
    assert((await line.textContent()).includes(text));
  }
  await screenshot(peer,'wow-sticker-received');
  assert.deepEqual(errors,[]);
});

test('a sticker queues offline without touching the draft, then arrives once after reconnect',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{}:{executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const wire=[],errors=[];
  const {page,prefs}=await openChat(browser,{sender:true,wire,errors});
  await page.context().setOffline(true);
  await page.locator('.wf-sticker-trigger').tap();
  await page.locator(love).tap();
  const pending=page.locator('[data-pending]');
  await pending.waitFor();
  const playback=await pending.locator('.wf-sticker-replay').elementHandle();
  const requestId=await pending.getAttribute('data-pending');
  assert(requestId);
  await page.waitForFunction(async id=>{
    const read=req=>new Promise((resolve,reject)=>{
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    const db=await read(indexedDB.open('MarkRobotPrivateModules_v1'));
    try{
      const tx=db.transaction(['jobs','payload'],'readonly');
      const [jobs,rows]=await Promise.all([read(tx.objectStore('jobs').getAll()),read(tx.objectStore('payload').getAll())]);
      return jobs.some(job=>job.commandKey===id&&job.status==='pending')&&
        rows.some(row=>row.value?.iv?.length===12&&row.value?.ciphertext?.byteLength>0);
    }finally{db.close();}
  },requestId,{timeout:5000});
  assert.equal(wire.length,0);
  assert.equal(await page.locator(draft).inputValue(),draftText);
  await pending.locator('.wf-outgoing-time [role=img] svg').waitFor({state:'attached'});
  assert.equal(await pending.getAttribute('data-receipt'),'pending');
  assert.equal(await page.locator('.wf-chat-draft-info button:visible').count(),0);
  assert.doesNotMatch(await page.locator('.wf-chat').innerText(),/Waiting for cloud|بانتظار المزامنة السحابية|Waiting to send/i);
  await page.context().setOffline(false);
  await page.locator('[data-msg="67"].own '+face).waitFor();
  await pending.waitFor({state:'detached'});
  assert(await playback.evaluate(el=>el===document.querySelector('[data-msg="67"] .wf-sticker-replay')),
    'reconciling a pending message should reuse the same sticker');
  assert.deepEqual(wire.map(row=>[row.requestId,row.text]),[[requestId,stickerText]]);
  assert.equal(await page.locator(draft).inputValue(),draftText);
  assert.equal(prefs.draft,draftText);
  assert.deepEqual(errors,[]);
});

test('a winking shortcut toggles the panel, keeps ordinary emoji accessible and sends exactly once',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{}:{executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const wire=[],errors=[];
  const {page}=await openChat(browser,{sender:true,wire,errors});
  const quick=page.locator('.wf-sticker-trigger'),tray=page.locator('.wf-sticker-tray');
  await screenshot(page,'wow-sticker-quick');
  const box=await quick.boundingBox();
  assert(box.width>=44&&box.height>=44,JSON.stringify(box));
  const width=await page.locator(draft).evaluate(el=>el.clientWidth);
  assert(width>=100,'draft width '+width);
  assert.equal(await page.locator('button[data-attachment="camera"]').count(),1);
  await quick.tap();
  await tray.waitFor();
  await page.locator(draft).tap();
  await tray.waitFor({state:'hidden'});
  await quick.tap();
  await tray.waitFor();
  await page.keyboard.press('Escape');
  await tray.waitFor({state:'hidden'});
  assert(await quick.evaluate(el=>el===document.activeElement));
  await quick.tap();
  await tray.waitFor();
  assert.equal(await quick.getAttribute('aria-expanded'),'true');
  await quick.tap();
  await tray.waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.querySelector('.wf-sticker-trigger').getAttribute('aria-expanded')==='false');
  await quick.tap();
  await page.locator('.wf-sticker-switch button:not(.wf-sticker-tab)').tap();
  await page.locator('.wf-chat-emoji-grid').waitFor();
  await quick.tap();
  await tray.waitFor();
  await page.locator('button[data-send-sticker="wink"]').tap();
  await page.locator('[data-msg="67"].own [data-sticker="wink"]').waitFor();
  assert.deepEqual(wire.map(item=>item.text),['😉 [WOW]']);
  assert.equal(await page.locator(draft).inputValue(),draftText);
  assert(await page.locator('[data-msg="67"] .wf-chat-receipt').isVisible());
  assert.deepEqual(errors,[]);
});

test('active sticker pack names stay whole across supported languages at phone widths',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{}:{executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  for(const lang of ['ar','en','tr','fr','ru']){
    const wire=[],errors=[];
    const {page}=await openChat(browser,{sender:true,wire,errors,lang});
    await page.locator('.wf-sticker-trigger').tap();
    await page.locator('.wf-sticker-grid button').first().waitFor();
    for(const width of [320,390,430]){
      await page.setViewportSize({width,height:740});
      const broken=await page.evaluate(()=>{
        const failures=[];
        for(let n=0;n<9;n++){
          const active=document.querySelector('[data-sticker-group][aria-pressed=true]');
          const title=active.querySelector('.wf-pack-name');
          const line=parseFloat(getComputedStyle(title).lineHeight);
          const rect=title.getBoundingClientRect(),strip=active.parentElement.getBoundingClientRect();
          if(rect.height>line+1||rect.left<strip.left-1||rect.right>strip.right+1||
             title.scrollWidth>title.clientWidth+1)failures.push(title.textContent);
          document.querySelector('.wf-sticker-step:last-child').click();
        }
        return failures;
      });
      assert.deepEqual(broken,[],lang+' at '+width+'px');
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(wire,[]);
    await page.close();
  }
});

test('sticker drawer stays still while switching packs, tabs, and closing rapidly',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{}:{executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const wire=[],errors=[];
  const {page}=await openChat(browser,{sender:true,wire,errors});
  const quick=page.locator('.wf-sticker-trigger'),menu=page.locator('.wf-wow-picker');
  await quick.tap();
  const grid=menu.locator('.wf-sticker-grid');
  const next=menu.locator('.wf-sticker-step').last();
  const previous=menu.locator('.wf-sticker-step').first();
  const dismiss=menu.locator('.wf-sticker-close');
  const first=grid.locator('button').first();
  await first.waitFor();
  const panel=await menu.boundingBox(),slot=await first.boundingBox(),close=await dismiss.boundingBox();
  assert(close.width>=44&&close.height>=44);
  const active=menu.locator('[data-sticker-group][aria-pressed="true"]');
  const seen=new Set();
  for(let n=0;n<9;n++){
    seen.add(await active.getAttribute('data-sticker-group'));
    assert.deepEqual(await menu.boundingBox(),panel);
    assert.deepEqual(await first.boundingBox(),slot);
    assert.deepEqual(await dismiss.boundingBox(),close);
    assert(await active.evaluate(node=>{
      const r=node.getBoundingClientRect(),p=node.parentElement.getBoundingClientRect();
      return r.left>=p.left-1&&r.right<=p.right+1;
    }));
    await next.tap();
  }
  assert.equal(seen.size,9);
  assert.equal(await active.getAttribute('data-sticker-group'),'daily');
  await previous.tap();
  assert.equal(await active.getAttribute('data-sticker-group'),'team');
  await first.focus();
  assert.deepEqual(await first.boundingBox(),slot);
  await page.waitForTimeout(550);
  const moving=await grid.evaluate(el=>[...el.querySelectorAll('.wf-sticker-head')]
    .filter(icon=>icon.getAnimations({subtree:true}).some(a=>a.playState==='running')).length);
  assert.equal(moving,0,'opening a pack must not start an animation wave');
  for(let n=0;n<3;n++){
    await menu.locator('.wf-sticker-switch button').first().tap();
    await menu.locator('.wf-chat-emoji-grid').waitFor();
    assert.deepEqual(await menu.boundingBox(),panel);
    assert.deepEqual(await dismiss.boundingBox(),close);
    await menu.locator('.wf-sticker-tab').tap();
    await first.waitFor();
    assert.deepEqual(await first.boundingBox(),slot);
  }
  await dismiss.tap();
  await menu.waitFor({state:'hidden'});
  assert(await quick.evaluate(el=>el===document.activeElement));
  assert.equal(wire.length,0);
  assert.equal(await page.locator(draft).inputValue(),draftText);
  assert.deepEqual(errors,[]);
});
