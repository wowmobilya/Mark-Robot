'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const webKit=process.env.BROWSER_ENGINE==='webkit';
const repo=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(repo,'index.html'),'utf8');
const styles=[...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>|<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi)]
  .map(match=>match[1]||(!match[2]?.includes(':')&&fs.existsSync(path.join(repo,match[2].split('?')[0]))?fs.readFileSync(path.join(repo,match[2].split('?')[0]),'utf8'):'')).join('\n');
test('chat shell keeps the composer above the dock and gives the room list and history independent scrolling',async()=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});
  try{
    for(const [width,height,lang] of [[320,640,'ar'],[390,844,'ar'],[667,375,'en'],[768,1024,'fr'],[1024,768,'tr'],[1440,900,'ru']]){
      const dir=lang==='ar'?'rtl':'ltr';
      const page=await browser.newPage({viewport:{width,height},hasTouch:width<=1024,isMobile:width<=768});
      await page.route('https://chat.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));
      await page.goto('https://chat.test/');
      await page.setContent('<html class="wf-section-mode" dir="'+dir+'"><head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body><main id="mainContent" class="main"><section id="page-chat" class="page active wf-ops-page wf-module-page"><header class="sct-sticky-header wf-heading-row"><button class="sct-back-btn">←</button><div class="sct-sticky-title wf-centered-heading"><h1>Chat</h1></div></header><div class="wf-module-statusbar"><button class="wf-module-sync-trigger" data-sync-state="saved">●</button></div><div class="wf-ops-body"></div></section></main></body></html>');
      await page.addStyleTag({content:styles});
      for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/call-ui.js','modules/chat/workspace.js'])
        await page.addScriptTag({path:path.join(repo,file)});
      await page.evaluate((lang)=>{
        const me={id:'00000000-0000-4000-8000-000000000001',role:'owner'};
        const room={id:'00000000-0000-4000-8000-000000000002',kind:'team',name:'Workshop',unread:28};
        const group={...room,id:'00000000-0000-4000-8000-000000000003',kind:'group',name:'Support',unread:2};
        const privateRoom={...room,id:'00000000-0000-4000-8000-000000000004',kind:'direct',name:'Service',unread:0};
        window.readIds=[];window.messageCount=50;
        const api={can:()=>true,getSession:()=>({currentAccount:me}),async request(action,data){
          switch(action){
            case 'chat.init':return {me};
            case 'chat.rooms':return {rooms:[room,group,privateRoom]};
            case 'chat.members':return {members:[]};
            case 'chat.feed':
              if(window.sessionExpired)throw Object.assign(new Error('expired'),{code:'SESSION_EXPIRED',status:401});
              return {messages:Array.from({length:messageCount},(_,i)=>({
              id:String(i+1),roomId:room.id,authorId:i<22?me.id:privateRoom.id,author:i<22?'Me':'Ada',
              text:'Item '+i,createdAt:new Date(i*60000).toISOString()
            })).slice(-50),prefs:{wallpaper:'plain',readId:'22'},readByPeer:'20'};
            case 'chat.read':readIds.push(data.messageId);return {};
            default:return {};
          }
        }};
        WFChat.mount({api,container:document.querySelector('.wf-ops-body'),lang,params:{roomId:room.id}});
      },lang);
      await page.locator('.wf-chat-line').first().waitFor();
      const unread=page.locator('.wf-chat-unread-marker'),feed=page.locator('.wf-chat-feed');
      assert.equal(await unread.count(),1,'opens at the first unread incoming message');
      assert.equal(await unread.evaluate(node=>node.nextElementSibling.dataset.msg),'23');
      assert.equal(await unread.evaluate(node=>{
        const box=node.getBoundingClientRect(),view=node.parentElement.getBoundingClientRect();
        return box.top>=view.top-2&&box.bottom<=view.bottom+2;
      }),true,'unread divider is in view');
      assert.equal(await page.evaluate(()=>readIds.includes('50')),false,'opening a long unread run must not mark the latest message read');
      assert.equal(await page.locator('[data-msg="24"]').getAttribute('data-continuation'),'true');
      assert.equal(await page.locator('[data-msg="23"]').getAttribute('data-continuation'),'false');
      assert.notEqual(await page.locator('[data-msg="18"] .wf-chat-receipt').getAttribute('aria-label'),await page.locator('[data-msg="22"] .wf-chat-receipt').getAttribute('aria-label'));
      if(width===390){
        const anchor=page.locator('[data-msg="23"]'),initialTop=(await anchor.boundingBox()).y;
        await page.evaluate(()=>{messageCount++;dispatchEvent(new Event('online'));});
        await page.locator('[data-msg="51"]').waitFor({state:'attached'});
        assert(Math.abs((await anchor.boundingBox()).y-initialTop)<=2,'incoming message keeps the current reading position');
      }
      const lastId=width===390?'51':'50';
      await feed.evaluate(node=>{node.scrollTop=node.scrollHeight;});
      await page.waitForFunction(id=>readIds.includes(id),lastId);
      const draft=page.locator('.wf-chat-composer textarea'),short=await draft.boundingBox();
      await draft.fill('line 1\nline 2\nline 3\nline 4\nline 5');
      const tall=await draft.boundingBox();assert(tall.height>short.height,'composer grows for a multiline draft');
      await draft.fill('');assert((await draft.boundingBox()).height<tall.height);
      if(width===390){
        await draft.focus();
        await page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:innerHeight-300});visualViewport.dispatchEvent(new Event('resize'));});
        const keyboardFit=await page.evaluate(()=>({viewport:visualViewport.height,composer:document.querySelector('.wf-chat-composer').getBoundingClientRect().bottom,top:document.querySelector('.wf-chat-feed').scrollTop}));
        assert(keyboardFit.composer<=keyboardFit.viewport+1&&keyboardFit.top>0,JSON.stringify(keyboardFit));
        await page.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});
      }
      const callActions=await page.locator('.wf-chat-head .wf-calling-label-text').evaluateAll(labels=>labels.map(label=>{
        const box=label.getBoundingClientRect(),button=label.closest('button').getBoundingClientRect();
        return {label:label.textContent.trim(),width:box.width,height:button.height,start:button.left,end:button.right};
      }));
      assert.equal(callActions.length,2,'Team room contains both named call actions');
      for(const action of callActions)assert(action.label&&action.width>16&&action.height>=44&&action.start>=0&&action.end<=width,JSON.stringify(action));
      await page.locator('.wf-chat-attachments > summary').click();
      const menu=await page.locator('.wf-chat-attachments .wf-chat-more-menu').boundingBox();
      assert(menu&&menu.x>=0&&menu.x+menu.width<=width&&menu.y>=0,JSON.stringify({width,height,menu}));
      await page.locator('.wf-chat-attachments > summary').click();
      const metrics=await page.evaluate(()=>{
        const get=s=>document.querySelector(s),measure=s=>get(s).getBoundingClientRect();
        return {bottom:measure('.wf-chat-composer').bottom,chatBottom:measure('.wf-chat').bottom,feed:measure('.wf-chat-feed').height,history:get('.wf-chat-feed').scrollHeight,
          horizontal:document.documentElement.scrollWidth,side:getComputedStyle(get('.wf-chat-side')).display,
          border:getComputedStyle(get('.wf-chat-head button')).borderTopWidth};
      });
      assert(metrics.feed>=45&&metrics.history>metrics.feed,JSON.stringify(metrics));
      assert(metrics.bottom<=metrics.chatBottom+1,JSON.stringify(metrics));
      assert(metrics.bottom<=height-(width<=1024?66:0),JSON.stringify(metrics));assert(metrics.horizontal<=width,JSON.stringify(metrics));
      assert.equal(metrics.border,'1px');assert.equal(metrics.side,width<720?'none':'flex');
      if(width<720)await page.locator('.wf-chat-back').click();
      const inbox=page.locator('.wf-chat-sidebar-tools .wf-calling-picker .wf-calling-label-text');
      assert.equal(await inbox.count(),2,'Inbox contains both named call actions');
      for(const label of await inbox.all()){const box=await label.boundingBox();assert(box&&box.width>16&&box.x>=0&&box.x+box.width<=width);}
      if(lang==='ru'){
        const video=inbox.filter({hasText:'Видеозвонок'});
        assert.equal(await video.evaluate(label=>{const range=document.createRange();range.selectNodeContents(label);return range.getClientRects().length;}),1,'the Russian video-call label fits without splitting the word');
      }
      const rows=page.locator('.wf-chat-rooms .wf-chat-room'),filters=page.locator('.wf-chat-filters button');
      const search=page.locator('.wf-chat-sidebar-tools input[type=search]');
      await filters.nth(1).click();assert.equal(await rows.count(),2);assert.match(await rows.last().innerText(),/Support/);
      await filters.nth(2).click();assert.equal(await rows.count(),2);
      await search.fill('sup');assert.equal(await rows.count(),1);
      await search.fill('nothing');assert.equal(await rows.count(),0);assert(await page.locator('.wf-chat-empty').isVisible());
      await search.fill('');await filters.first().click();assert.equal(await rows.count(),3);
      if(width<720)await rows.first().click();
      if(process.env.CHAT_SCREENSHOT_DIR){
        await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'chat-'+width+'-'+lang+'.png')});
      }
      if(width===390){
        await page.locator('[data-msg="50"]').waitFor({state:'attached'});
        await page.evaluate(()=>{window.sessionExpired=true;dispatchEvent(new Event('online'));});
        await page.locator('.wf-chat-side .wf-chat-status').getByText('سجّل الدخول مجدداً لفتح الدردشة.').waitFor();
        assert.equal(await rows.count(),0);
        assert.equal(await page.locator('[data-msg]').count(),0);
      }
      await page.close();
    }
  }finally{await browser.close();}
});

test('business chat inserts editable replies, keeps private stages and opens a fresh incoming notice once',async()=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('https://chat.test/',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><main id="page-chat" class="active wf-module-page"><div class="wf-ops-body"></div></main>'}));
    await page.route('**/assets/mark-face.svg',r=>r.fulfill({path:path.join(repo,'assets/mark-face.svg'),contentType:'image/svg+xml'}));
    await page.goto('https://chat.test/');await page.addStyleTag({content:styles});
    for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(repo,file)});
    await page.evaluate(()=>{
      const owner={id:crypto.randomUUID(),role:'owner'},peer=crypto.randomUUID();
      window.rooms=['Showroom','Upholstery','Warehouse'].map(name=>({kind:'group',id:crypto.randomUUID(),role:'owner',name,followUp:'none',unread:0,muted:false}));
      window.peer=peer;window.requests=[];window.revision=0;window.savedDraft='';window.actor=owner;window.messages=[];
      const api={can:()=>true,getSession:()=>({authenticated:true,userId:actor.id,currentAccount:actor}),async request(action,p){
        requests.push({action,p});
        if(window.deny)throw Object.assign(new Error('session'),{status:401,code:'SESSION_EXPIRED'});
        if(action==='chat.init')return {me:owner};
        if(action==='chat.rooms')return {rooms:structuredClone(rooms)};
        if(action==='chat.members')return {members:[{id:peer,name:'Fixture upholsterer',username:'craft',state:'active'},{id:crypto.randomUUID(),name:'Former staff',username:'former',state:'banned'}]};
        const room=rooms.find(r=>r.id===p.roomId);
        if(action==='chat.feed'){
          const rows=room===rooms[0]?[{id:'1',text:'Model https://example.test/sofa. Check javascript:bad and https://name:pass@example.test/',authorId:owner.id},...messages.map((text,i)=>({id:String(i+2),text,authorId:owner.id}))]:room.last?[{id:room.last.id,text:'Fixture incoming',authorId:peer}]:[];
          return {messages:rows.map(row=>({...row,author:'Fixture',roomId:room.id,createdAt:new Date(0).toISOString()})),prefs:{readId:'1',draft:room===rooms[0]?savedDraft:'',draftRevision:String(revision),followUp:room.followUp,wallpaper:'plain',markWallpaper:room.markWallpaper||'off'},readByPeer:'0'};
        }
        if(action==='chat.draft'){if(p.draftRevision!==String(revision))return {saved:false};savedDraft=p.text;return {saved:true,draftRevision:String(++revision)};}
        if(action==='chat.send'){
          if(p.draftRevision===String(revision)){savedDraft='';revision++;}messages.push(p.text);return {id:String(messages.length+1)};
        }
        if(action==='chat.prefs'){room.followUp=p.followUp||room.followUp;room.markWallpaper=p.markWallpaper||'off';}
        return {};
      }};
      window.WFChatProduction={create(hooks){assertHooks(hooks);return {choice:()=>null,render:()=>null,configureGroup:()=>()=>({}),dispose(){}};}};
      function assertHooks(hooks){if(typeof hooks.roomNow!=='function')throw Error('Missing bound room predicate');}
      window.WFChatVoiceNotes={create(hooks){assertHooks(hooks);return {sync(){},dispose(){},clearDraft(){}};}};
      window.mounted=()=>WFChat.mount({container:document.querySelector('.wf-ops-body'),api,lang:'en',params:{roomId:rooms[0].id}});
      window.chat=mounted();
      window.incoming=(i,id,muted=false)=>{Object.assign(rooms[i],{unread:1,muted,last:{id:String(id),incoming:true,text:'Private fixture preview',at:new Date().toISOString()}});dispatchEvent(new Event('online'));};
    });
    const link=page.locator('[data-msg="1"] p a');
    await page.locator('[data-msg="1"]').waitFor();assert.equal(await link.count(),1,'ordinary safe links work in the unfiltered thread');
    assert.equal(await link.getAttribute('href'),'https://example.test/sofa');
    const searchButton=page.locator('.wf-chat-head').getByRole('button',{name:'Search messages'});await searchButton.click();
    await page.getByRole('searchbox',{name:'Search messages'}).fill('sofa');await link.locator('mark').waitFor();
    await page.getByRole('searchbox',{name:'Search messages'}).fill('');await page.waitForFunction(()=>!document.querySelector('[data-msg="1"] mark'));
    await searchButton.click();
    const draft=page.locator('.wf-chat-composer textarea'),send=page.locator('.wf-chat-composer').getByRole('button',{name:'Send',exact:true});
    await draft.fill('Hello! ');await page.waitForFunction(()=>savedDraft==='Hello! ');
    await page.locator('.wf-chat-attachments > summary').click();await page.getByRole('button',{name:'Quick replies'}).click();
    await page.getByRole('dialog').getByRole('button',{name:/Measurements/}).click();
    assert.match(await draft.inputValue(),/^Hello! .*width/si);
    assert.equal(await page.evaluate(()=>requests.filter(r=>r.action==='chat.send').length),0);
    await draft.fill('Fixture completed measurements');await send.click();await page.waitForFunction(()=>messages.length===1);
    assert.equal(await page.evaluate(()=>savedDraft),'');assert.equal(await page.evaluate(()=>requests.find(r=>r.action==='chat.send').p.draftRevision),'1');
    await page.evaluate(()=>{chat.dispose();chat=mounted();});await page.locator('[data-msg="2"]').waitFor();
    assert.equal(await draft.inputValue(),'');
    await page.locator('.wf-chat-attachments > summary').click();await page.getByRole('button',{name:'Mention a member'}).click();
    const chooser=page.getByRole('dialog');await chooser.getByRole('button',{name:/Fixture upholsterer/}).waitFor();
    assert.equal(await chooser.getByText('Former staff').count(),0);await chooser.getByRole('button',{name:/Fixture upholsterer/}).click();
    assert.equal(await draft.inputValue(),'@craft ');await send.click();await page.waitForFunction(()=>messages.length===2);
    assert.deepEqual(await page.evaluate(()=>requests.filter(r=>r.action==='chat.send').at(-1).p.mentionIds),[await page.evaluate(()=>peer)]);
    const bubble=page.locator('[data-msg="1"] .wf-chat-bubble');
    const pointer=(event,x,y)=>bubble.dispatchEvent(event,{pointerId:1,isPrimary:true,pointerType:'touch',button:0,clientX:x,clientY:y,bubbles:true});
    await pointer('pointerdown',120,160);await page.getByRole('dialog').getByRole('button',{name:'Reply',exact:true}).waitFor();await pointer('pointerup',120,160);await page.getByRole('dialog').getByRole('button',{name:'Close'}).click();
    await page.waitForFunction(()=>document.querySelectorAll('[data-msg]').length===3&&!document.querySelector('dialog[open]'));
    const swipe=(positions)=>bubble.evaluate((node,points)=>{
      const types=['pointerdown','pointermove','pointerup'];
      points.forEach(([x,y],i)=>node.dispatchEvent(new PointerEvent(types[i],{pointerId:2,isPrimary:true,pointerType:'touch',button:0,clientX:x,clientY:y,bubbles:true})));
    },positions);
    for(const [end,dir] of [[210,'rtl'],[30,'ltr']]){
      await page.evaluate(dir=>{document.documentElement.dir=dir;},dir);
      await swipe([[120,160],[end,160],[end,160]]);
      await page.locator('.wf-chat-draft-info').getByRole('button',{name:'Cancel'}).click();
    }
    await swipe([[120,160],[130,220],[220,165]]);
    assert.equal(await page.locator('.wf-chat-draft-info button').count(),0,'vertical scrolling must not arm reply');
    assert.equal(await page.evaluate(()=>requests.filter(r=>r.action==='chat.send').length),2,'gestures never transmit');
    await page.locator('.wf-chat-head .wf-chat-more-tools > summary').click();await page.getByRole('button',{name:'Room settings'}).click();
    await page.getByLabel('My follow-up stage').selectOption('approval');await page.getByLabel('Wallpaper').selectOption('markAuto');await page.getByRole('dialog').getByRole('button',{name:'Save'}).click();
    await page.waitForFunction(()=>document.querySelector('.wf-chat-feed').dataset.markPaper==='auto');
    const thread=page.locator('.wf-chat-thread');assert.match(await thread.evaluate(n=>getComputedStyle(n,'::before').backgroundImage),/mark-face.svg/);
    const day=await thread.evaluate(n=>getComputedStyle(n).backgroundColor);
    await page.evaluate(()=>document.documentElement.dataset.theme='dark');assert.notEqual(await thread.evaluate(n=>getComputedStyle(n).backgroundColor),day,'the original Mark paper follows the active app theme');
    assert.equal(await page.evaluate(()=>rooms[0].followUp),'approval');await page.locator('.wf-chat-back').click();
    const follows=page.locator('.wf-chat-filters').getByRole('button',{name:'Follow-up'});await follows.click();
    const rows=page.locator('.wf-chat-rooms .wf-chat-room');assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/Awaiting approval/);await rows.first().click();
    const notice=page.locator('.wf-chat-incoming');
    async function refresh(fn,arg){const count=await page.evaluate(()=>requests.filter(r=>r.action==='chat.feed').length);await page.evaluate(fn,arg);await page.waitForFunction(n=>requests.filter(r=>r.action==='chat.feed').length>n,count);}
    await refresh(()=>incoming(0,3));assert.equal(await notice.isVisible(),false,'current room stays quiet');
    await refresh(()=>incoming(2,4,true));assert.equal(await notice.isVisible(),false,'muted room stays quiet');
    await refresh(()=>incoming(1,5));await notice.getByRole('button',{name:/Upholstery/}).waitFor();
    assert.doesNotMatch(await notice.innerText(),/Private fixture preview/);
    await notice.getByRole('button',{name:'Dismiss'}).click();await refresh(()=>dispatchEvent(new Event('online')));
    assert.equal(await notice.isVisible(),false,'a repeated snapshot cannot replay a dismissed banner');
    await refresh(()=>incoming(1,6));await notice.getByRole('button',{name:/Upholstery/}).click();
    await page.locator('[data-msg="6"]').waitFor();assert.equal(await page.locator('.wf-chat-room-title h3').innerText(),'Upholstery');
    await refresh(()=>incoming(0,7));await notice.getByRole('button',{name:/Showroom/}).waitFor();
    const beforeSwitch=await page.evaluate(()=>requests.length);
    await page.evaluate(()=>{window.actor={id:crypto.randomUUID(),role:'owner'};});
    await notice.getByRole('button',{name:/Showroom/}).click();
    assert.equal(await notice.isVisible(),false);assert.equal(await page.evaluate(()=>requests.length),beforeSwitch,'a replaced account cannot open the former account’s notice');
    await page.evaluate(()=>{window.deny=true;dispatchEvent(new Event('online'));});
    await page.getByText('Sign in again to open chat.').waitFor();assert.equal(await notice.isVisible(),false);assert.equal(await rows.count(),0);
  }finally{await browser.close();}
});
