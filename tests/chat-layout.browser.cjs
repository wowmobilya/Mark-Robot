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
test('room switches retain inbox rows and paint the authorized thread while the device draft loads',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:840},reducedMotion:'no-preference'});
  await page.route('https://room-navigation.test/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><main><section id="page-chat" class="page active"><div class="wf-ops-body"></div></section></main></html>'}));
  await page.goto('https://room-navigation.test/');await page.addStyleTag({content:styles});
  for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(repo,file)});
  await page.evaluate(()=>{
    const me={id:crypto.randomUUID(),name:'Worker',role:'owner'};
    const rooms=['First room','Slow room','Ready room'].map(name=>({id:crypto.randomUUID(),kind:'group',role:'owner',name}));
    const [first,slow,ready]=rooms;
    const response=id=>({messages:[{id:String(rooms.findIndex(room=>room.id===id)+1),roomId:id,authorId:me.id,author:me.name,text:'Timeline '+rooms.find(room=>room.id===id).name,createdAt:'2026-01-01T00:00:00Z'}],prefs:{draftRevision:'1',draft:id===ready.id?'Saved ready-room draft':''}});
    window.pendingNavigation={requests:[],replies:{},drafts:{},cacheRead:false};
    const state=window.pendingNavigation;
    WFChat.mount({lang:'ar',container:document.querySelector('.wf-ops-body'),params:{roomId:first.id},api:{
      can:()=>true,getSession:()=>({currentAccount:me}),
      localComposer:{get:id=>id===first.id?Promise.resolve(null):new Promise(resolve=>{state.drafts[id]=resolve;}),put:async()=>true},
      readCached:async(action,p)=>{
        if(action==='chat.feed'&&p.roomId===ready.id){state.cacheRead=true;return new Promise(resolve=>{state.resolveCache=resolve;});}
        return null;
      },
      async request(action,p){
        if(action==='chat.init')return {me};
        if(action==='chat.rooms')return {rooms};
        if(action==='chat.feed'){
          state.requests.push(p.roomId);
          if(p.roomId===slow.id)await new Promise(resolve=>{state.replies[p.roomId]=resolve;});
          return response(p.roomId);
        }
        return {};
      }
    }});
  });
  await page.getByText('Timeline First room',{exact:true}).waitFor();
  const slow=page.getByRole('button',{name:/Slow room/}),ready=page.getByRole('button',{name:/Ready room/});
  const slowId=await slow.getAttribute('data-room-id'),readyId=await ready.getAttribute('data-room-id');
  await page.evaluate(()=>{pendingNavigation.originalRows=[...document.querySelectorAll('.wf-chat-room')];});
  await slow.click();
  await page.waitForFunction(id=>pendingNavigation.requests.includes(id)&&pendingNavigation.drafts[id],slowId,{timeout:5000});
  await page.evaluate(id=>{
    const start=performance.now(),feed=document.querySelector('.wf-chat-feed');
    const observer=new MutationObserver(()=>{
      if(!feed.querySelector('[data-msg="3"]'))return;
      observer.disconnect();pendingNavigation.readyPaint=performance.now()-start;
    });
    observer.observe(feed,{childList:true,subtree:true});
    document.querySelector('[data-room-id="'+id+'"]').click();
  },readyId);
  await page.waitForFunction(()=>Number.isFinite(pendingNavigation.readyPaint),null,{timeout:5000});
  const readyPaint=await page.evaluate(()=>pendingNavigation.readyPaint);
  t.diagnostic('Ready thread reached the DOM in '+readyPaint.toFixed(1)+' ms from activation while its saved draft and cache read were held.');
  assert.equal(await ready.getAttribute('aria-current'),'page');
  assert.equal(await slow.getAttribute('aria-current'),'false');
  assert(await page.evaluate(()=>pendingNavigation.originalRows.every((row,index)=>row===document.querySelectorAll('.wf-chat-room')[index])));
  assert(await page.evaluate(()=>pendingNavigation.cacheRead));
  const draft=page.locator('.wf-chat-composer textarea');
  assert(await draft.isDisabled());
  await page.evaluate(({slowId,readyId})=>{
    pendingNavigation.replies[slowId]();
    pendingNavigation.drafts[slowId]({stamp:'slow',value:{kind:'edit',text:'Do not show in the ready room',revision:'1'}});
    pendingNavigation.resolveCache(null);
    pendingNavigation.drafts[readyId]({stamp:'ready',value:{kind:'edit',text:'Saved ready-room draft',revision:'1'}});
  },{slowId,readyId});
  await page.waitForFunction(()=>!document.querySelector('.wf-chat-composer textarea').disabled);
  assert.equal(await draft.inputValue(),'Saved ready-room draft');
  assert.equal(await page.getByText('Timeline Slow room',{exact:true}).count(),0);
  const before=await page.evaluate(id=>pendingNavigation.requests.filter(value=>value===id).length,readyId);
  await ready.click();
  assert.equal(await page.evaluate(id=>pendingNavigation.requests.filter(value=>value===id).length,readyId),before);

  await page.setViewportSize({width:390,height:844});
  // Record the actual content animations at creation. Waiting for an animated
  // parent here would miss fast finishes and reintroduce two overlapping fades.
  await page.evaluate(()=>{
    const animate=Element.prototype.animate;
    window.roomMotion=[];
    Element.prototype.animate=function(frames,options){
      const animation=animate.call(this,frames,options);
      if(this.matches('.wf-chat-thread,.wf-chat-rooms,.wf-chat-main,.wf-chat-side')){
        roomMotion.push({target:this.classList[0],from:parseFloat(frames.translate[0]),
          to:parseFloat(frames.translate[1]),duration:options.duration,animation});
      }
      return animation;
    };
  });
  const back=page.locator('.wf-chat-back');await back.focus();await back.press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset.roomId),readyId);
  const motions=()=>page.evaluate(()=>roomMotion.map(({target,from,to,duration})=>({target,from,to,duration})));
  const [out]=await motions();
  assert.equal(out.target,'wf-chat-rooms');assert.ok(out.from>0&&out.to===0&&out.duration>0&&out.duration<=180);
  assert.equal(await page.locator('.wf-chat-side').evaluate(node=>getComputedStyle(node).animationName),'none');
  await ready.press('Enter');
  const active=await motions();assert.equal(active.length,2);
  assert.equal(active[1].target,'wf-chat-thread');assert.ok(active[1].from<0&&active[1].to===0);
  assert.equal(await page.evaluate(()=>roomMotion[0].animation.playState),'idle');
  assert(await back.evaluate(node=>node===document.activeElement));
  // App preference and system preference each suppress both directions.
  await page.evaluate(()=>{document.documentElement.dataset.wfMotion='reduced';});
  await back.press('Enter');await ready.press('Enter');
  assert.deepEqual(await motions(),active);
  assert.equal(await page.locator('.wf-chat-main').evaluate(node=>getComputedStyle(node).animationName),'none');
  assert(await back.evaluate(node=>node===document.activeElement));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{delete document.documentElement.dataset.wfMotion;});
  await back.press('Enter');await ready.press('Enter');
  assert.deepEqual(await motions(),active);
  assert.equal(await page.locator('.wf-chat-main').evaluate(node=>getComputedStyle(node).animationName),'none');
});
test('room managers can replace the default team and group glyphs with scoped photos',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAARSURBVBhXY2BoaPiPgkkXAAAmeB/xMDgJowAAAABJRU5ErkJggg==','base64');
  await page.route('https://room-avatar.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><main id="mainContent" class="main"><section id="page-chat" class="page active"><div id="chat"></div></section></main></html>'}));
  await page.route('https://storage.test/**',r=>r.fulfill({contentType:'image/png',body:png}));
  await page.goto('https://room-avatar.test/');await page.addStyleTag({content:styles});
  for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(repo,file)});
  await page.evaluate(()=>{
    window.WOW_CLOUD_CONFIG={projectUrl:'https://storage.test'};
    const me={id:crypto.randomUUID(),name:'Admin',role:'owner'};
    const rooms=[
      {kind:'team',name:'Workshop Team',role:'owner'},
      {kind:'group',name:'Planning Group',role:'moderator'},
      {kind:'group',name:'Read Only Group',role:'member'}
    ].map(room=>({...room,id:crypto.randomUUID()}));
    window.roomAvatarRequests=[];
    const api={can:()=>true,getSession:()=>({authenticated:true,userId:me.id,currentAccount:me}),async request(action,p={}){
      roomAvatarRequests.push({action,p});
      const room=rooms.find(r=>r.id===p.roomId);
      if(action==='chat.init')return {me};
      if(action==='chat.rooms')return {rooms:structuredClone(rooms)};
      if(action==='chat.feed')return {messages:[],prefs:{wallpaper:'plain',readId:'0'}};
      if(action==='chat.upload')return {asset:{id:crypto.randomUUID()}};
      if(action==='chat.room.update'){room.avatar=p.assetId;return {};}
      if(action==='chat.asset')return {url:'https://storage.test/storage/v1/object/sign/mark-robot-private/room.png',expiresAt:new Date(Date.now()+60000).toISOString()};
      return {};
    }};
    window.roomAvatarChat=WFChat.mount({api,container:document.querySelector('#chat'),lang:'en'});
  });
  for(const [index,label] of ['Workshop Team','Planning Group','Read Only Group'].entries()){
    await page.getByRole('button',{name:new RegExp(label)}).click();
    const team=index===0,heading=page.locator('.wf-chat-head');
    const glyph=heading.locator('.wf-chat-room-glyph');
    await glyph.waitFor();
    await heading.getByRole('button',{name:'Conversation options'}).click();
    const manage=heading.getByRole('button',{name:team?'Manage team':'Manage group',exact:true});
    if(index===2){assert.equal(await manage.count(),0,'room members cannot open photo management');break;}
    await manage.click();
    const dialog=page.getByRole('dialog');
    await dialog.locator('.wf-chat-room-glyph').waitFor();
    await dialog.locator('input[type=file]').setInputFiles({name:'room.png',mimeType:'image/png',buffer:png});
    await dialog.locator('img').waitFor();
    assert.equal(await page.evaluate(()=>roomAvatarRequests.filter(row=>row.action==='chat.upload').length),index,'choosing an image only previews it');
    await dialog.getByRole('button',{name:'Save',exact:true}).click();
    await dialog.waitFor({state:'hidden'});
    const image=heading.locator('.wf-chat-avatar img[src]');
    await image.waitFor();await image.evaluate(img=>img.decode());
    assert.equal(await glyph.evaluate(icon=>getComputedStyle(icon).visibility),'hidden');
    const requests=await page.evaluate(()=>roomAvatarRequests);
    const update=requests.filter(row=>row.action==='chat.room.update').at(-1).p;
    assert.ok(update.assetId);
    assert(requests.some(row=>row.action==='chat.upload'&&row.p.roomId===update.roomId&&row.p.purpose==='room'));
    assert(requests.some(row=>row.action==='chat.asset'&&row.p.roomId===update.roomId&&row.p.purpose==='room'));
    await heading.getByRole('button',{name:'Conversations',exact:true}).click();
  }
});
test('chat shell keeps the composer within the viewport and gives the room list and history independent scrolling',async()=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});
  const dock=source.match(/<nav\b[^>]*\bid="bottomNav"[^>]*>[\s\S]*?<\/nav>/)[0];
  try{
    for(const [width,height,lang,theme='light'] of [[320,640,'ar'],[360,780,'ar'],[390,844,'ar'],[430,932,'ar','dark'],[667,375,'en'],[768,1024,'fr'],[1024,768,'tr'],[1280,800,'en','dark'],[1440,900,'ru']]){
      const dir=lang==='ar'?'rtl':'ltr';
      const page=await browser.newPage({viewport:{width,height},hasTouch:width<=1024,isMobile:width<=768});
      await page.route('https://chat.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));
      await page.goto('https://chat.test/');
      await page.setContent('<html class="wf-section-mode wf-context-nav-open" dir="'+dir+'" data-theme="'+theme+'"><head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body><nav class="navbar">WOW</nav><main id="mainContent" class="main"><section id="page-dashboard" class="page">Dashboard</section><section id="page-chat" class="page active wf-ops-page wf-module-page"><header class="sct-sticky-header wf-heading-row"><button class="sct-back-btn">←</button><div class="sct-sticky-title wf-centered-heading"><h1>Chat</h1></div></header><div class="wf-module-statusbar"><button class="wf-module-sync-trigger" data-sync-state="saved">●</button></div><div class="wf-ops-body"></div></section></main>'+dock+'<nav id="wfContextNav">Section actions</nav></body></html>');
      await page.addStyleTag({content:styles});
      await page.addScriptTag({path:path.join(repo,'context-nav.js')});
      for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/call-ui.js','modules/chat/call-directory.js','modules/chat/polls.js','modules/chat/settings.js','modules/chat/camera.js','modules/chat/workspace.js'])
        await page.addScriptTag({path:path.join(repo,file)});
      await page.evaluate((lang)=>{
        window.chatExits=0;document.querySelector('.sct-back-btn').onclick=()=>{chatExits++;document.querySelector('#page-chat').classList.remove('active');document.querySelector('#page-dashboard').classList.add('active');document.documentElement.classList.remove('wf-section-mode','wf-context-nav-open');};
        const me={id:'00000000-0000-4000-8000-000000000001',role:'owner'};
        const room={id:'00000000-0000-4000-8000-000000000002',kind:'team',name:'Workshop',unread:28,last:{id:'50',text:lang==='ar'?'تمام، نراجع القياسات ونرسل التحديث.':'Thanks, we will review the measurements.',at:new Date().toISOString()}};
        const group={...room,id:'00000000-0000-4000-8000-000000000003',kind:'group',name:'Support',unread:2,last:{id:'19',text:lang==='ar'?'هل يناسبك التسليم يوم الخميس؟':'Does delivery on Thursday work for you?',at:new Date(Date.now()-1200000).toISOString()}};
        const privateRoom={...room,id:'00000000-0000-4000-8000-000000000004',kind:'direct',name:'Service',unread:0,last:{id:'12',text:lang==='ar'?'شكراً، تم استلام الملف.':'Thanks, we received the file.',at:new Date(Date.now()-86400000).toISOString()}};
        window.readIds=[];window.messageCount=50;window.sentFiles=[];window.sentTexts=[];
        const api={can:()=>true,getSession:()=>({currentAccount:me}),async request(action,data){
          switch(action){
            case 'chat.init':return {me};
            case 'chat.rooms':return {rooms:[room,group,privateRoom]};
            case 'chat.members':return {members:[]};
            case 'chat.feed':
              if(window.sessionExpired)throw Object.assign(new Error('expired'),{code:'SESSION_EXPIRED',status:401});
              return {messages:Array.from({length:messageCount},(_,i)=>({
              id:String(i+1),roomId:room.id,authorId:i<22||i>44&&i%2===0?me.id:privateRoom.id,author:i<22||i>44&&i%2===0?'Me':'Ada',
              text:'Item '+i,createdAt:new Date(i*60000).toISOString()
            })).slice(-50),prefs:{wallpaper:'plain',readId:'22'},readByPeer:'20'};
            case 'chat.read':readIds.push(data.messageId);return {};
            case 'chat.sendFile':sentFiles.push(data);return {id:'51'};
            case 'chat.send':sentTexts.push(data);return {id:'52'};
            default:return {};
          }
        }};
        WFChat.mount({api,container:document.querySelector('.wf-ops-body'),lang,params:{roomId:room.id}});
      },lang);
      await page.locator('.wf-chat-line').first().waitFor();
      const immersive=await page.evaluate(()=>({top:document.querySelector('.wf-chat').getBoundingClientRect().top,bottom:document.querySelector('.wf-chat').getBoundingClientRect().bottom,width:document.querySelector('.wf-chat').getBoundingClientRect().width,chrome:['.navbar','#bottomNav','#wfContextNav','#page-chat>.wf-heading-row','#page-chat>.wf-module-statusbar'].map(s=>getComputedStyle(document.querySelector(s)).display)}));
      assert(immersive.top===0&&Math.abs(immersive.bottom-height)<=1&&immersive.width===width,JSON.stringify(immersive));
      assert(immersive.chrome.every(display=>display==='none'),'global chrome and duplicate section heading are hidden throughout chat');
      assert.equal(await page.locator('.wf-chat-room-search input').evaluate(node=>getComputedStyle(node).borderRadius),'28px','conversation search keeps its rounded shape in the app shell');
      const wallpaper=await page.locator('.wf-chat-side').evaluate(node=>{
        const surface=getComputedStyle(node),ink=getComputedStyle(node,'::before');
        return {ink:ink.backgroundColor,text:surface.color,mask:ink.maskImage,events:ink.pointerEvents,opacity:Number(ink.opacity),clip:ink.clipPath};
      });
      assert.match(wallpaper.mask,/mark-chat-doodles/);
      assert.equal(wallpaper.ink,wallpaper.text);
      assert.equal(wallpaper.events,'none');
      assert.match(wallpaper.clip,/^inset\(148px/,'inbox wallpaper begins below the main controls');
      assert.equal(wallpaper.opacity,theme==='dark'?.05:.035);
      assert.equal(await page.locator('.wf-chat-company-badge').count(),0);
      const unread=page.locator('.wf-chat-unread-marker'),feed=page.locator('.wf-chat-feed');
      assert.equal(await unread.count(),1,'marks the first unread incoming message');
      assert.equal(await unread.evaluate(node=>node.nextElementSibling.dataset.msg),'23');
      await page.waitForFunction(()=>document.querySelector('.wf-chat-feed').scrollTop>0 && readIds.includes('50'));
      assert.equal(await page.locator('[data-msg="24"]').getAttribute('data-continuation'),'true');
      assert.equal(await page.locator('[data-msg="23"]').getAttribute('data-continuation'),'false');
      const read=page.locator('[data-msg="18"] .wf-chat-receipt'),sent=page.locator('[data-msg="22"] .wf-chat-receipt');
      assert.notEqual(await read.locator('svg path').getAttribute('d'),await sent.locator('svg path').getAttribute('d'));
      assert.equal(await read.evaluate(el=>getComputedStyle(el).color),theme==='dark'?'rgb(112, 206, 255)':'rgb(8, 118, 162)');
      assert.notEqual(await page.locator('[data-msg="18"] .wf-chat-receipt').getAttribute('aria-label'),await page.locator('[data-msg="22"] .wf-chat-receipt').getAttribute('aria-label'));
      if(width===390){
        await feed.evaluate(node=>{node.scrollTop=node.querySelector('[data-msg="23"]').offsetTop-node.querySelector('[data-msg]').offsetTop;});
        const anchor=page.locator('[data-msg="23"]'),initialTop=(await anchor.boundingBox()).y;
        await page.evaluate(()=>{messageCount++;dispatchEvent(new Event('online'));});
        await page.locator('[data-msg="51"]').waitFor({state:'attached'});
        assert(Math.abs((await anchor.boundingBox()).y-initialTop)<=2,'incoming message keeps the current reading position');
      }
      const lastId=width===390?'51':'50';
      await feed.evaluate(node=>{node.scrollTop=node.scrollHeight;});
      await page.waitForFunction(id=>readIds.includes(id),lastId);
      const draft=page.locator('.wf-chat-composer textarea'),short=await draft.boundingBox();
      const compose=await page.evaluate(()=>{
        const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
        return {primary:box('.wf-chat-primary-action'),pill:box('.wf-chat-input-shell'),camera:box('.wf-chat-camera-trigger'),clip:box('.wf-chat-attachments>summary'),field:box('.wf-chat-composer textarea'),emoji:box('.wf-chat-emoji-picker>summary'),color:getComputedStyle(document.querySelector('.wf-chat-primary-action')).backgroundColor};
      });
      assert.equal(await page.locator('.wf-chat-trailing-tools>button').count(),1,'the idle composer has one exterior action slot');
      assert.equal(compose.primary.width,48);assert.equal(compose.primary.height,48);assert.equal(compose.pill.height,48);assert.equal(compose.color,theme==='dark'?'rgb(165, 205, 221)':'rgb(63, 124, 148)');
      const contrasts=await page.evaluate(()=>{
        const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
        function luminance(color){
          ctx.fillStyle=color;ctx.fillRect(0,0,1,1);
          const [r,g,b]=Array.from(ctx.getImageData(0,0,1,1).data).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
          return .2126*r+.7152*g+.0722*b;
        }
        function ratio(element,surface=element){
          const a=luminance(getComputedStyle(element).color),b=luminance(getComputedStyle(surface).backgroundColor);
          return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
        }
        const find=s=>document.querySelector(s),bubble=find('.wf-chat-line.own .wf-chat-bubble');
        return {send:ratio(find('.wf-chat-primary-action')),outgoing:ratio(bubble.querySelector('p'),bubble),
          filter:ratio(find('.wf-chat-filters button[aria-pressed=true]')),unread:ratio(find('.wf-chat-badge'))};
      });
      for(const [control,ratio] of Object.entries(contrasts))assert.ok(ratio>=4.5,theme+' '+control+' contrast '+ratio);
      if(process.env.CHAT_SCREENSHOT_DIR&&[390,430].includes(width)){
        await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'mark-thread-'+theme+'-'+width+'.png')});
      }
      if(dir==='rtl')assert(compose.primary.x<compose.pill.x&&compose.camera.x<compose.clip.x&&compose.clip.x<compose.field.x&&compose.field.x<compose.emoji.x,'RTL follows the supplied camera, clip, message, smile order');
      else assert(compose.primary.x>compose.pill.x&&compose.camera.x>compose.clip.x&&compose.clip.x>compose.field.x&&compose.field.x>compose.emoji.x,'LTR mirrors the composer controls logically');
      if(lang==='ar'){assert.equal(await draft.getAttribute('placeholder'),'الرسالة');assert.equal(await draft.evaluate(node=>getComputedStyle(node).direction),'rtl','the empty Arabic placeholder sits beside the smile control');}
      if(width===390&&process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'composer-empty-390-ar.png')});
      await draft.fill('line 1\nline 2\nline 3\nline 4\nline 5');
      const tall=await draft.boundingBox();assert(tall.height>short.height,'composer grows for a multiline draft');
      await draft.fill('');assert((await draft.boundingBox()).height<tall.height);
      if(width===390){
        await draft.fill('رسالة من الحقل نفسه');assert.equal(await page.locator('.wf-chat-primary-action').getAttribute('data-action'),'send');
        assert.equal(await draft.evaluate(node=>getComputedStyle(node).outlineStyle),'none','focus belongs to the whole composer shell, without a nested outlined editor');
        assert.equal(await page.locator('.wf-chat-trailing-tools>button').count(),1,'typing swaps the microphone for Send in the same action slot');
        if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'composer-typed-390-ar.png')});
        await draft.focus();
        await page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:innerHeight-300});visualViewport.dispatchEvent(new Event('resize'));});
        const keyboardFit=await page.evaluate(()=>({viewport:visualViewport.height,composer:document.querySelector('.wf-chat-composer').getBoundingClientRect().bottom,top:document.querySelector('.wf-chat-feed').scrollTop}));
        assert(keyboardFit.composer<=keyboardFit.viewport+1&&keyboardFit.top>0,JSON.stringify(keyboardFit));
        if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'composer-keyboard-390-ar.png')});
        await page.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});
        await draft.fill('');
      }
      // A fractional translation during the compact header entrance can report
      // 43.999992px for a 44px button. Measure the final hit area without rounding.
      await page.locator('.wf-chat-head').evaluate(head=>Promise.allSettled(head.getAnimations().map(a=>a.finished)));
      const callActions=await page.locator('.wf-chat-head [data-call-start]').evaluateAll(buttons=>buttons.map(control=>{
        const button=control.getBoundingClientRect();
        return {label:control.getAttribute('aria-label'),width:button.width,height:button.height,start:button.left,end:button.right};
      }));
      assert.equal(callActions.length,2,'Team room contains both accessible call actions');
      for(const action of callActions)assert(action.label&&action.width>=44&&action.height>=44&&action.start>=0&&action.end<=width,JSON.stringify(action));
      await page.locator('.wf-chat-attachments > summary').click();
      const menu=await page.locator('.wf-chat-attachments .wf-chat-more-menu').boundingBox();
      assert(menu&&menu.x>=0&&menu.x+menu.width<=width&&menu.y>=0,JSON.stringify({width,height,menu}));
      const sheetFit=await page.locator('.wf-chat-attachments .wf-chat-more-menu').evaluate(node=>({scroll:node.scrollHeight>node.clientHeight+1,gap:node.getBoundingClientRect().bottom-node.lastElementChild.getBoundingClientRect().bottom}));
      assert(sheetFit.scroll||sheetFit.gap<=24,'attachment sheet fits its content without an empty lower panel');
      assert.equal(await page.locator('.wf-chat-attachments [data-attachment] svg').count(),await page.locator('.wf-chat-attachments [data-attachment]').count(),'attachment choices use consistent vector icons');
      assert.equal(await page.locator('.wf-chat-sheet-dismiss').evaluate(node=>getComputedStyle(node).backgroundColor),'rgba(0, 0, 0, 0.24)','attachment backdrop keeps the conversation visible');
      if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'attachments-'+width+'-'+lang+'.png')});
      await page.locator('.wf-chat-sheet-close').click();
      assert.equal(await page.locator('.wf-chat-attachments').getAttribute('open'),null);
      assert.equal(await page.locator('.wf-chat-attachments > summary').evaluate(node=>document.activeElement===node),true,'sheet close restores focus to the attachment control');
      if(width===360){
        for(const [kind,accept,capture] of [['document','',null],['gallery','image/*,video/*',null]]){
          await page.locator('.wf-chat-attachments > summary').click();
          const chooserPromise=page.waitForEvent('filechooser');await page.locator('[data-attachment="'+kind+'"]').click();
          const chooser=await chooserPromise;
          assert.equal(await chooser.element().getAttribute('accept'),accept);
          assert.equal(await chooser.element().getAttribute('capture'),capture);
          await chooser.setFiles([]);
          assert.equal(await page.locator('.wf-chat-attachments').getAttribute('open'),null,'choosing a real picker dismisses the sheet');
        }
        await page.evaluate(()=>{
          const canvas=document.createElement('canvas');canvas.width=200;canvas.height=100;
          const ctx=canvas.getContext('2d');
          const paint=frame=>{ctx.fillStyle='#2a6680';ctx.fillRect(0,0,200,100);ctx.fillStyle=frame%2?'#ffc40c':'#eb6000';ctx.fillRect(5,5,20,20);};
          paint(0);
          if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{value:{}});
          navigator.mediaDevices.getUserMedia=async request=>{
            window.photoRequest=request;
            if(canvas.captureStream){
              // WebKit can attach the preview after the first frame. Supply a live source until capture stops.
              const stream=canvas.captureStream(12),track=stream.getVideoTracks()[0];window.photoTrack=track;
              let frame=0;const timer=setInterval(()=>{if(track.readyState==='ended')clearInterval(timer);else paint(++frame);},80);
              return stream;
            }
            // Playwright's Windows WebKit has no media-capture backend. Use a real canvas image
            // as the preview so the app still has to draw and encode its JPEG and release the input.
            const track={readyState:'live',stop(){this.readyState='ended';}};
            window.photoTrack=track;return {getTracks:()=>[track]};
          };
          if(!canvas.captureStream){
            const create=document.createElement.bind(document);
            document.createElement=(name,...args)=>{
              if(name!=='video')return create(name,...args);
              const preview=create('canvas');preview.width=canvas.width;preview.height=canvas.height;
              Object.defineProperty(preview,'srcObject',{set(stream){
                preview.videoWidth=stream?canvas.width:0;preview.videoHeight=stream?canvas.height:0;
                if(stream){preview.getContext('2d').drawImage(canvas,0,0);queueMicrotask(()=>preview.dispatchEvent(new Event('loadeddata')));}
              }});
              return preview;
            };
          }
        });
        await page.locator('.wf-chat-camera-trigger').click();
        const photo=page.locator('dialog[open]');
        await photo.locator('[data-camera=shutter]').click();
        await photo.locator('.wc-photo').waitFor({state:'visible'});
        await page.waitForFunction(()=>window.photoTrack?.readyState==='ended');
        assert.deepEqual(await page.evaluate(()=>window.photoRequest),{audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1080},height:{ideal:1920}}});
        await page.waitForFunction(()=>document.querySelector('.wc-photo')?.naturalHeight===100);
        const background=await photo.locator('.wc-photo').evaluate(image=>{
          if(image.naturalWidth!==Math.round(100*innerWidth/innerHeight)||!image.src.startsWith('blob:'))return null;
          const ctx=document.createElement('canvas').getContext('2d');ctx.drawImage(image,0,0);
          return Array.from(ctx.getImageData(Math.floor(image.naturalWidth/2),50,1,1).data);
        });
        assert(background&&Math.abs(background[0]-42)<12&&Math.abs(background[1]-102)<12&&Math.abs(background[2]-128)<12,'captured JPEG contains the camera frame');
        await photo.locator('[data-camera=use]').click();
        await photo.waitFor({state:'hidden'});
        await page.waitForFunction(()=>sentFiles.length&&document.querySelector('.wf-chat-composer textarea:enabled')&&!document.querySelector('.wf-chat-draft-info .wf-chat-draft-image'));
        assert.deepEqual(await page.evaluate(()=>sentFiles.map(f=>[f.name,f.mime])),[['photo.jpg','image/jpeg']]);
        const direct=page.locator('.wf-chat-composer textarea');
        await direct.fill('تجربة إرسال واحدة');
        await page.locator('.wf-chat-primary-action[data-action=send]').evaluate(b=>{b.click();b.click();});
        await page.waitForFunction(()=>sentTexts.length&&!document.querySelector('.wf-chat-composer textarea').value);
        assert.deepEqual(await page.evaluate(()=>sentTexts.map(f=>f.text)),['تجربة إرسال واحدة']);
        await page.locator('.wf-chat-attachments > summary').click();await page.keyboard.press('Escape');
        assert.equal(await page.locator('.wf-chat-attachments').getAttribute('open'),null,'Escape dismisses the attachment sheet');
        await page.locator('.wf-chat-attachments > summary').click();await page.mouse.click(8,120);
        assert.equal(await page.locator('.wf-chat-attachments').getAttribute('open'),null,'the backdrop dismisses the sheet without activating the conversation');
        await page.locator('.wf-chat-attachments > summary').click();await page.locator('.wf-chat-attachments [data-attachment]').last().focus();await page.keyboard.press('Tab');
        assert.equal(await page.locator('.wf-chat-attachments').getAttribute('open'),null,'tabbing beyond the attachment sheet dismisses it');
        assert.equal(await page.locator('.wf-chat-emoji-picker>summary svg').count(),1,'the emoji control uses the shared vector icon');
        await page.locator('.wf-chat-emoji-picker>summary').click();await page.locator('[data-emoji="👍"]').click();
        assert.equal(await draft.inputValue(),'👍');await draft.fill('');
      }
      const metrics=await page.evaluate(()=>{
        const get=s=>document.querySelector(s),measure=s=>get(s).getBoundingClientRect();
        return {bottom:measure('.wf-chat-composer').bottom,chatBottom:measure('.wf-chat').bottom,feed:measure('.wf-chat-feed').height,history:get('.wf-chat-feed').scrollHeight,
          horizontal:document.documentElement.scrollWidth,side:getComputedStyle(get('.wf-chat-side')).display,
          border:getComputedStyle(get('.wf-chat-head button')).borderTopWidth};
      });
      assert(metrics.feed>=45&&metrics.history>metrics.feed,JSON.stringify(metrics));
      assert(metrics.bottom<=metrics.chatBottom+1,JSON.stringify(metrics));
      assert(metrics.bottom<=height,JSON.stringify(metrics));assert(metrics.horizontal<=width,JSON.stringify(metrics));
      assert.equal(metrics.border,'1px');assert.equal(metrics.side,width<720?'none':'flex');
      if(width===320){
        const shared=page.locator('.wf-chat-dock');
        const shape=()=>shared.evaluate(el=>{
          const {x,y,width,height}=el.getBoundingClientRect(), box=getComputedStyle(el);
          return {x,y,width,height,radius:box.borderRadius};
        });
        assert.equal(await shared.isVisible(),false,'the dock is hidden inside a conversation');
        await page.locator('.wf-chat-back').click();
        await shared.waitFor();
        const inboxDock=await shape();
        assert.equal(inboxDock.radius,'20px');
        await shared.locator('[data-tab=calls]').click();
        await page.locator('.wf-call-directory-page').waitFor();
        assert.deepEqual(await shape(),inboxDock);
        assert.equal(await shared.locator('[aria-current=page]').getAttribute('data-tab'),'calls');
        await shared.locator('[data-tab=more]').click();
        await page.locator('.wf-chat-settings-page').waitFor();
        assert.deepEqual(await shape(),inboxDock);
        await page.locator('[data-setting=privacy]').click();
        await page.locator('.wf-chat-settings-panel').waitFor();
        assert.deepEqual(await shape(),inboxDock);
        await shared.locator('[data-tab=rooms]').click();
        await page.locator('.wf-chat-side').waitFor();
        assert.deepEqual(await shape(),inboxDock);
      }else if(width<720)await page.locator('.wf-chat-back').click();
      const inbox=page.locator('.wf-chat-sidebar-tools .wf-calling-picker .wf-calling-label-text');
      assert.equal(await inbox.count(),2,'Inbox contains both named call actions');
      for(const label of await inbox.all()){const box=await label.boundingBox();assert(box&&box.width>16&&box.x>=0&&box.x+box.width<=width);}
      if(lang==='ru'){
        const video=inbox.filter({hasText:'Видеозвонок'});
        assert.equal(await video.evaluate(label=>{const range=document.createRange();range.selectNodeContents(label);return range.getClientRects().length;}),1,'the Russian video-call label fits without splitting the word');
      }
      const rows=page.locator('.wf-chat-rooms .wf-chat-room'),filters=page.locator('.wf-chat-filters button');
      assert(await filters.evaluateAll(buttons=>buttons.every(button=>button.getBoundingClientRect().height>=44)),'inbox filters retain 44px touch targets');
      if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'inbox-'+width+'-'+lang+'.png')});
      assert.equal(await rows.first().locator('.wf-chat-avatar').evaluate(node=>getComputedStyle(node).borderRadius),'50%');
      const teamIcon=rows.filter({hasText:'Workshop'}).locator('.wf-chat-room-glyph path');
      const groupIcon=rows.filter({hasText:'Support'}).locator('.wf-chat-room-glyph path');
      const glyph=paths=>paths.evaluateAll(list=>list.map(p=>p.getAttribute('d')).join(' '));
      assert.ok(await teamIcon.count()&&await groupIcon.count());
      assert.notEqual(await glyph(teamIcon),await glyph(groupIcon),'team and group use distinct fallback icons');
      assert.equal(await rows.first().locator('.wf-chat-room-label strong').innerText(),'Workshop');
      assert.equal(await rows.first().locator('.wf-chat-room-label strong').evaluate(node=>getComputedStyle(node).textAlign),dir==='rtl'?'right':'left','mixed-language names keep the conversation list alignment');
      const search=page.locator('.wf-chat-sidebar-tools input[type=search]');
      await page.locator('[data-inbox-filter=unread]').click();assert.equal(await rows.count(),2);assert.match(await rows.last().innerText(),/Support/);
      await page.locator('[data-inbox-filter=groups]').click();assert.equal(await rows.count(),2);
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
      if(await page.locator('.wf-chat-back').isVisible())await page.locator('.wf-chat-back').click();
      await page.locator('.wf-chat-exit').click();
      assert.equal(await page.evaluate(()=>chatExits),1,'chat exit delegates to the real section back action');
      assert.equal(await page.locator('#page-dashboard').getAttribute('class'),'page active');
      assert.notEqual(await page.locator('.navbar').evaluate(node=>getComputedStyle(node).display),'none','app top navigation returns after leaving chat');
      const dashboardDock=page.locator('#bottomNav[data-section="dashboard"]');
      await dashboardDock.waitFor({state:'attached'});
      assert.equal(await dashboardDock.isVisible(),width<=1024,'dashboard restores its viewport-specific navigation');
      if(width<=1024)assert.equal(await dashboardDock.locator('button[data-page="dashboard"]').isVisible(),true);
      await page.close();
    }
  }finally{await browser.close();}
});

test('business chat inserts editable replies, keeps private stages and opens a fresh incoming notice once',async()=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('https://chat.test/',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><main id="page-chat" class="active wf-module-page"><div class="wf-ops-body"></div></main>'}));
    await page.route('**/assets/mark-chat-doodles.svg*',r=>r.fulfill({path:path.join(repo,'assets/mark-chat-doodles.svg'),contentType:'image/svg+xml'}));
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
    const searchMenu=page.locator('.wf-chat-head .wf-chat-more-tools > summary');
    const searchButton=page.locator('.wf-chat-head').getByRole('button',{name:'Search messages'});await searchMenu.click();await searchButton.click();
    await page.getByRole('searchbox',{name:'Search messages'}).fill('sofa');await link.locator('mark').waitFor();
    await page.getByRole('searchbox',{name:'Search messages'}).fill('');await page.waitForFunction(()=>!document.querySelector('[data-msg="1"] mark'));
    await searchMenu.click();await searchButton.click();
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
      let feedback;
      points.forEach(([x,y],i)=>{node.dispatchEvent(new PointerEvent(types[i],{pointerId:2,isPrimary:true,pointerType:'touch',button:0,clientX:x,clientY:y,bubbles:true}));if(i===1)feedback={ready:node.parentElement.dataset.replyReady,shift:node.style.getPropertyValue('--wf-chat-swipe'),transform:getComputedStyle(node).transform};});return feedback;
    },positions);
    for(const [end,dir] of [[210,'rtl'],[30,'ltr']]){
      await page.evaluate(dir=>{document.documentElement.dir=dir;},dir);
      const feedback=await swipe([[120,160],[end,160],[end,160]]);assert.equal(feedback.ready,'true');assert.equal(Math.sign(parseFloat(feedback.shift)),dir==='rtl'?1:-1);
      await page.locator('.wf-chat-draft-info').getByRole('button',{name:'Cancel'}).click();
    }
    await swipe([[120,160],[210,160],[210,160]]);assert.equal(await page.locator('.wf-chat-draft-info button').count(),0,'swiping opposite the language direction does not trigger a reply');
    await page.emulateMedia({reducedMotion:'reduce'});const still=await swipe([[120,160],[30,160],[30,160]]);assert.equal(still.transform,'none');await page.locator('.wf-chat-draft-info').getByRole('button',{name:'Cancel'}).click();await page.emulateMedia({reducedMotion:'no-preference'});
    await swipe([[120,160],[130,220],[220,165]]);
    assert.equal(await page.locator('.wf-chat-draft-info button').count(),0,'vertical scrolling must not arm reply');
    assert.equal(await page.evaluate(()=>requests.filter(r=>r.action==='chat.send').length),2,'gestures never transmit');
    await page.locator('.wf-chat-head .wf-chat-more-tools > summary').click();await page.getByRole('button',{name:'Room settings'}).click();
    await page.getByLabel('My follow-up stage').selectOption('approval');await page.getByLabel('Wallpaper').selectOption('markAuto');await page.getByRole('dialog').getByRole('button',{name:'Save'}).click();
    await page.waitForFunction(()=>document.querySelector('.wf-chat-feed').dataset.markPaper==='auto');
    const thread=page.locator('.wf-chat-thread');assert.match(await thread.evaluate(n=>getComputedStyle(n,'::before').backgroundImage),/mark-chat-doodles.svg/);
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

test('profile photos save explicitly, full names stay intact, and chat uses its native inline composer with real recording feedback',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});page.setDefaultTimeout(8000);
  const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAARSURBVBhXY2BoaPiPgkkXAAAmeB/xMDgJowAAAABJRU5ErkJggg==','base64');
  await page.route('https://profile.test/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><main id="mainContent" class="main"><section id="page-chat" class="page active wf-ops-page wf-module-page"><div class="wf-ops-body"></div></section></main></html>'}));
  await page.route('https://storage.test/**',route=>route.fulfill({contentType:'image/png',body:pixel}));await page.goto('https://profile.test/');await page.addStyleTag({content:styles});
  await page.evaluate(()=>{
    localStorage.setItem('wf_touch_keyboard_mode','wow');localStorage.setItem('wf-device-feedback-v1',JSON.stringify({sound:false,vibration:false,touch:false,haptics:true,volume:35}));
    window.pulses=[];Object.defineProperty(navigator,'vibrate',{configurable:true,value:value=>{pulses.push(value);return true;}});
  });
  for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/voice-notes.js','modules/platform/push/wow-device-feedback.js','touch-keyboard.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(repo,file)});
  await page.evaluate(()=>{
    window.me={id:crypto.randomUUID(),role:'owner',name:'حسن محمد الأحمد',username:'hasan.wow',status:''};
    window.peer={id:crypto.randomUUID(),name:'رنا الحداد',username:'rana',status:'متاحة للمراجعة',avatar:crypto.randomUUID(),owner:true};window.room={id:crypto.randomUUID(),kind:'direct',name:peer.name,peer};window.requests=[];
    window.WOW_CLOUD_CONFIG={projectUrl:'https://storage.test'};
    const api={can:()=>true,getSession:()=>({authenticated:true,userId:me.id,currentAccount:me}),async request(action,p={}){
      requests.push({action,p});
      if(action==='chat.init')return {me};if(action==='chat.rooms')return {rooms:[room]};if(action==='chat.members')return {members:[]};
      if(action==='chat.presence')return {enabled:true,lastSeenAt:null};
      if(action==='chat.feed')return {messages:[{id:'1',roomId:room.id,authorId:peer.id,author:peer.name,text:'مرحباً، هل نراجع القياسات؟',createdAt:new Date().toISOString()}],prefs:{wallpaper:'plain',readId:'1'}};
      if(action==='chat.upload')return {asset:{id:'11111111-1111-4111-8111-111111111111'}};
      if(action==='chat.profile'){Object.assign(me,{name:p.name,status:p.status,avatar:p.assetId});return {me};}
      if(action==='chat.asset')return {url:'https://storage.test/storage/v1/object/sign/mark-robot-private/avatar.png',expiresAt:new Date(Date.now()+60000).toISOString()};
      return {};
    }};
    window.chat=WFChat.mount({container:document.querySelector('.wf-ops-body'),api,lang:'ar',params:{roomId:room.id}});
  });
  await page.locator('[data-msg="1"]').waitFor();
  assert.equal(await page.locator('.wf-chat-head .wf-chat-avatar-name').innerText(),'رنا الحداد');
  const contactTrigger=page.getByRole('button',{name:/فتح الملف الشخصي.*رنا الحداد/});
  assert.equal(await contactTrigger.getByRole('img',{name:'صاحب الشركة'}).count(),1);
  const titlePaint=await contactTrigger.evaluate(node=>{
    const style=getComputedStyle(node);
    return [style.backgroundColor,style.borderTopWidth,style.boxShadow];
  });
  assert.deepEqual(titlePaint,['rgba(0, 0, 0, 0)','0px','none']);
  await contactTrigger.locator('.wf-chat-avatar').tap();
  const contact=page.getByRole('dialog',{name:'ملف الدردشة'});
  await contact.getByRole('heading',{name:'رنا الحداد'}).waitFor();
  await contact.getByText('متاحة للمراجعة',{exact:true}).waitFor();
  assert.equal(await contact.locator('.wf-chat-contact-seen').isVisible(),false,'a peer timestamp withheld by the service stays hidden');
  assert.equal(await contact.getByRole('img',{name:'صاحب الشركة'}).count(),1);
  const contactPhoto=contact.locator('.wf-chat-avatar img');
  await contactPhoto.waitFor();
  await contactPhoto.evaluate(img=>img.decode());
  assert((await contactPhoto.boundingBox()).width>=100,'the contact card displays the photo at profile scale');
  if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'contact-profile-390-ar.png')});
  const peerPhoto=await page.evaluate(()=>requests.find(row=>row.action==='chat.asset'&&row.p.targetId===peer.id)?.p);
  assert.equal(peerPhoto?.purpose,'profile','the peer photo uses the signed participant avatar scope');
  await contact.getByRole('button',{name:'إغلاق',exact:true}).tap();
  await contact.waitFor({state:'hidden'});
  assert(await contactTrigger.evaluate(node=>document.activeElement===node));
  await contactTrigger.locator('.wf-chat-room-title-name').tap();
  await contact.getByRole('heading',{name:'رنا الحداد'}).waitFor();
  await page.keyboard.press('Escape');
  await contact.waitFor({state:'hidden'});
  assert.deepEqual(await page.evaluate(()=>[WFChatCore.avatarName('  ','atelier_support'),WFChatCore.avatarName('حسن محمد الأحمد','unused')]),['atelier_support','حسن محمد الأحمد']);
  const headMenu=page.locator('.wf-chat-head .wf-chat-more-tools>summary');
  await headMenu.click();await page.getByRole('button',{name:'إعدادات المحادثة',exact:true}).click();await page.getByRole('button',{name:'ملف الدردشة',exact:true}).click();
  const profile=page.getByRole('dialog');assert.equal(await profile.locator('.wf-chat-avatar-name').innerText(),'حسن محمد الأحمد');
  assert(await profile.getByRole('button',{name:'حفظ',exact:true}).evaluate(node=>getComputedStyle(node).backgroundColor!==getComputedStyle(node).color),'profile Save remains visibly contrasted');
  if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'profile-390-ar.png')});
  const chooserPromise=page.waitForEvent('filechooser');await profile.getByRole('button',{name:'إضافة صورة',exact:true}).click();const chooser=await chooserPromise;
  await chooser.setFiles({name:'profile.png',mimeType:'image/png',buffer:pixel});await profile.locator('.wf-chat-profile-image').waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>requests.some(row=>row.action==='chat.upload')),false,'choosing a profile photo only stages a preview');
  await profile.getByRole('button',{name:'حفظ',exact:true}).click();await page.waitForFunction(()=>requests.some(row=>row.action==='chat.profile'));
  assert.equal(await page.evaluate(()=>requests.find(row=>row.action==='chat.upload').p.purpose),'profile');
  assert.equal(await page.evaluate(()=>requests.find(row=>row.action==='chat.profile').p.assetId),'11111111-1111-4111-8111-111111111111');
  await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
  const draft=page.locator('.wf-chat-composer textarea');await draft.fill('رسالة من الحقل نفسه');
  assert.equal(await draft.evaluate(node=>document.activeElement===node),true);assert.equal(await page.evaluate(()=>WFTouchKeyboard.isOpen),false);
  assert.equal(await page.locator('#wfTouchKeyboardEditor').count(),0,'the composer never gets a second mirrored editor');
  await page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:innerHeight-300});visualViewport.dispatchEvent(new Event('resize'));});
  assert(await page.evaluate(()=>document.querySelector('.wf-chat-composer').getBoundingClientRect().bottom<=visualViewport.height+1));
  assert.equal(await draft.inputValue(),'رسالة من الحقل نفسه');await page.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});
  await headMenu.click();await page.getByRole('button',{name:'إعدادات المحادثة',exact:true}).click();await page.getByRole('button',{name:'ملف الدردشة',exact:true}).click();
  await profile.getByLabel('الاسم المعروض',{exact:true}).click();assert.equal(await page.evaluate(()=>WFTouchKeyboard.isOpen),true,'the saved custom keyboard preference still applies to other fields');
  await page.evaluate(()=>WFTouchKeyboard.close('dismiss',false));await profile.getByRole('button',{name:'إغلاق',exact:true}).click();
  if(await page.evaluate(()=>typeof MediaRecorder==='function')){
    await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{const context=new AudioContext();window.fixtureContext=context;await context.resume();const out=context.createMediaStreamDestination(),tone=context.createOscillator(),gain=context.createGain();gain.gain.value=.02;tone.connect(gain).connect(out);tone.start();return out.stream;};});
    await draft.fill('');const normal=await page.locator('.wf-chat-primary-action').boundingBox();
    assert.equal(await page.locator('[data-attachment=voice]').count(),0,'only the bottom microphone starts a voice note');
    await page.waitForTimeout(140);await page.locator('.wf-chat-primary-action[data-action=voice]').click();await page.locator('.wf-chat-record-active').waitFor();
    const active=await page.locator('.wf-chat-record-active').boundingBox();assert(active.width>normal.width&&active.height>normal.height,'recording has a larger active microphone control');
    assert(await page.evaluate(()=>pulses.includes(22)),'the actual start tap uses opted-in device haptics');
    await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('.wf-chat-record-active').evaluate(node=>getComputedStyle(node).animationName),'none');await page.emulateMedia({reducedMotion:'no-preference'});
    await page.locator('.wf-voice-time').getByText('0:01',{exact:true}).waitFor();
    if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'recording-390-ar.png')});
    await page.locator('.wf-chat-record-active').click();await page.locator('.wf-chat-draft-info .wf-voice-note').waitFor();
    assert(await page.evaluate(()=>pulses.includes(16)),'the actual review tap uses the stop feedback');
    await draft.fill('رسالة من الحقل نفسه');assert.equal(await draft.inputValue(),'رسالة من الحقل نفسه');
    assert.equal(await page.evaluate(()=>requests.some(row=>['chat.send','chat.sendFile'].includes(row.action))),false,'recording review preserves the unsent draft');
    await page.locator('.wf-chat-draft-info').getByRole('button',{name:'إلغاء',exact:true}).click();await page.evaluate(()=>fixtureContext.close());
  }
  await page.evaluate(()=>chat.dispose());
});

test('profile image queue drains beyond six, fans out shared photos, and never replaces a newer local choice',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}});page.setDefaultTimeout(8000);
  const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j0xQAAAAASUVORK5CYII=','base64');
  await page.route('https://photos.test/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><main id="page-chat" class="active wf-module-page"><div class="wf-ops-body"></div></main>'}));
  await page.route('https://storage.test/**',route=>route.fulfill({contentType:'image/png',body:pixel}));await page.goto('https://photos.test/');await page.addStyleTag({content:styles});
  for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(repo,file)});
  await page.evaluate(()=>{
    window.actor={id:crypto.randomUUID(),role:'owner',name:'Registered Full Name',avatar:'self-photo'};
    window.rooms=Array.from({length:9},(_,i)=>({id:crypto.randomUUID(),kind:'group',name:'Group '+(i+1),avatar:'photo-'+i,role:'owner'}));
    window.assetStarts=[];window.pendingAssets=[];window.activeAssets=0;window.maxAssets=0;window.WOW_CLOUD_CONFIG={projectUrl:'https://storage.test'};
    window.releaseAssets=()=>{for(const pending of pendingAssets.splice(0))pending.resolve();};
    const api={can:()=>true,getSession:()=>({authenticated:true,currentAccount:actor}),async request(action,data={}){
      if(action==='chat.init')return {me:actor};if(action==='chat.rooms')return {rooms};if(action==='chat.members')return {members:[]};
      if(action==='chat.feed')return {messages:[],prefs:{wallpaper:'plain'}};
      if(action==='chat.asset'){
        assetStarts.push(data);activeAssets++;maxAssets=Math.max(maxAssets,activeAssets);
        return new Promise(resolve=>pendingAssets.push({data,resolve:()=>{activeAssets--;resolve({url:'https://storage.test/storage/v1/object/sign/mark-robot-private/'+(data.targetId||data.roomId)+'.png',expiresAt:new Date(Date.now()+60000).toISOString()});}}));
      }
      return {};
    }};
    window.chat=WFChat.mount({container:document.querySelector('.wf-ops-body'),api,lang:'en'});
  });
  await page.locator('.wf-chat-head .wf-chat-avatar img').waitFor({state:'attached'});
  await page.waitForFunction(()=>assetStarts.length===6);assert.equal(await page.evaluate(()=>pendingAssets.length),6);
  await page.evaluate(()=>releaseAssets());await page.waitForFunction(()=>assetStarts.length===9);await page.evaluate(()=>releaseAssets());
  await page.waitForFunction(()=>[...document.querySelectorAll('.wf-chat-rooms .wf-chat-avatar img,.wf-chat-head .wf-chat-avatar img')].length===10&&[...document.querySelectorAll('.wf-chat-rooms .wf-chat-avatar img,.wf-chat-head .wf-chat-avatar img')].every(img=>img.complete&&img.naturalWidth>0));
  assert.equal(await page.evaluate(()=>maxAssets),6,'the loader never exceeds six concurrent authorized requests');
  assert.equal(await page.evaluate(()=>assetStarts.filter(request=>request.roomId===rooms[0].id).length),1,'the room row and header share one request while both receive the photo');
  const inboxMenu=page.locator('.wf-chat-inbox-options>summary');
  async function openProfile(){await inboxMenu.click();await page.getByRole('button',{name:'Chat profile',exact:true}).click();await page.waitForFunction(()=>pendingAssets.length===1);}
  await openProfile();const profile=page.getByRole('dialog'),preview=profile.locator('.wf-chat-profile-image');
  await profile.locator('input[type=file]').setInputFiles({name:'new-photo.png',mimeType:'image/png',buffer:pixel});await page.waitForFunction(()=>document.querySelector('.wf-chat-profile-image')?.src.startsWith('data:image/png'));
  const localSrc=await preview.getAttribute('src');await page.evaluate(()=>releaseAssets());await page.waitForTimeout(50);
  assert.equal(await preview.getAttribute('src'),localSrc,'a delayed saved photo cannot overwrite a new local preview');
  await profile.getByRole('button',{name:'Close',exact:true}).click();await openProfile();
  await profile.getByLabel('Remove photo',{exact:true}).check();await page.evaluate(()=>releaseAssets());await page.waitForTimeout(50);
  assert.equal(await preview.getAttribute('src'),null,'a delayed saved photo cannot restore an explicitly removed preview');
  await profile.getByRole('button',{name:'Close',exact:true}).click();await openProfile();
  await page.evaluate(()=>{window.detachedPhoto=document.querySelector('.wf-chat-profile-image');chat.dispose();releaseAssets();});await page.waitForTimeout(50);
  assert.equal(await page.evaluate(()=>detachedPhoto.getAttribute('src')),null,'a disposed surface cannot receive a signed photo');
});
