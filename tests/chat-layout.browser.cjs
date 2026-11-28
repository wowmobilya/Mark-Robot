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
