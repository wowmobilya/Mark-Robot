'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright'),webKit=process.env.BROWSER_ENGINE==='webkit',repo=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(repo,'index.html'),'utf8');
const styles=[...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>|<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi)].map(m=>m[1]||(!m[2]?.includes(':')&&fs.existsSync(path.join(repo,m[2].split('?')[0]))?fs.readFileSync(path.join(repo,m[2].split('?')[0]),'utf8'):'')).join('\n');
const nav=source.match(/<nav class="navbar">[\s\S]*?<\/nav>/)[0];
test('Mark Chat header shortcut opens once, shows scoped message/missed-call alerts, and clears read or retired state',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});t.after(()=>browser.close());
  for(const [width,lang,theme] of [[320,'ar','light'],[390,'ar','dark'],[320,'tr','light'],[320,'fr','light'],[320,'ru','light'],[1280,'en','light']]){
    const page=await browser.newPage({viewport:{width,height:800},hasTouch:width<500});page.setDefaultTimeout(6000);
    await page.route('https://entry.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));await page.goto('https://entry.test/');
    await page.setContent('<html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'" data-theme="'+theme+'" class="wf-program-speech-enabled"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>'+nav+'<main id="mainContent"><section id="page-dashboard" class="page active">Dashboard</section><section id="page-chat" class="page wf-module-page wf-ops-page"><div class="wf-ops-body"></div></section></main></body></html>');
    await page.addStyleTag({content:styles});await page.addStyleTag({path:path.join(repo,'modules/chat/entry.css')});
    await page.evaluate(()=>{
      const speech=document.createElement('button');speech.id='wfProgramSpeechButton';speech.textContent='◖';speech.title='Read page';document.querySelector('.wf-header-controls').append(speech);
      document.querySelector('.wf-nav-wordmark').textContent='WOW · Mark Robot';
      const actor={id:crypto.randomUUID(),name:'Member',role:'custom',status:'active',sessionVersion:1};
      window.fixture={actor,allowed:false,entries:[],listeners:{access:[],cloud:[],push:[]},opened:[],requests:[],room:{id:crypto.randomUUID(),name:'Team',kind:'group',unread:1,last:{id:'5',text:'No private text in header'}}};
      const f=fixture;f.noticeOwner=actor.id;f.session=()=>({authenticated:true,mode:'remote',currentAccount:f.actor,userId:f.actor?.id,workspaceId:'00000000-0000-4000-8000-000000000001',sessionVersion:1,authGeneration:f.actor?.id});
      f.emit=key=>f.listeners[key].forEach(listener=>listener());
      window.WFAccountAccess={can:()=>f.allowed,actor:()=>f.actor,service:{getSnapshot:()=>({configured:true,currentAccount:f.actor}),subscribe:listener=>{f.listeners.access.push(listener);return ()=>{};}}};
      window.WFCloud={getSnapshot:f.session,subscribe:listener=>{f.listeners.cloud.push(listener);return ()=>{};}};
      window.WFPush={getSnapshot:()=>({bound:f.noticeOwner===f.actor?.id,entries:f.noticeOwner===f.actor?.id?f.entries:[]}),subscribe:listener=>{f.listeners.push.push(listener);return ()=>{};},async openEntry(id){const entry=f.entries.find(item=>item.eventId===id);if(!entry||!f.allowed)return false;entry.read=true;f.emit('push');await WFModules.open('chat',entry.params);return true;}};
      const api={can:()=>f.allowed,getSession:f.session,async request(action,data={}){f.requests.push(action);if(action==='chat.init')return {me:f.actor};if(action==='chat.rooms')return {rooms:[f.room]};if(action==='chat.members')return {members:[]};if(action==='chat.feed')return {messages:[{id:'5',roomId:f.room.id,author:'Other',authorId:'other',text:'Private fixture message',createdAt:new Date().toISOString()}],prefs:{readId:'0',wallpaper:'plain'}};return {};}};
      window.WFModules={register(){},async open(id,params={}){if(!f.allowed)return false;f.opened.push({id,params});document.querySelector('#page-dashboard').classList.remove('active');document.querySelector('#page-chat').classList.add('active');f.mount=WFChat.mount({container:document.querySelector('.wf-ops-body'),api,lang:document.documentElement.lang,params:{roomId:f.room.id,...params}});return true;}};
      f.back=()=>{f.mount?.dispose();document.querySelector('#page-chat').classList.remove('active');document.querySelector('#page-dashboard').classList.add('active');};
      f.add=(kind,id)=>f.entries.push({eventId:kind+'-'+id,kind,route:'chat',read:false,params:{roomId:f.room.id,...(kind==='chat'?{messageId:id}:{})}});
    });
    for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/workspace.js','modules/chat/entry.js'])await page.addScriptTag({path:path.join(repo,file)});
    const button=page.locator('#wfMarkChatButton'),badge=button.locator('.wf-chat-entry-badge');
    assert.equal(await button.isVisible(),false);await button.evaluate(node=>node.dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(await page.evaluate(()=>fixture.opened.length),0);
    await page.evaluate(()=>{fixture.allowed=true;fixture.emit('access');fixture.emit('push');});await button.waitFor();
    assert.equal(await button.locator('.wf-chat-entry-label').innerText(),lang==='ar'?'مارك شات':lang==='ru'?'Марк Чат':'Mark Chat');
    const geometry=await page.evaluate(()=>[...document.querySelectorAll('#desktopSidebarToggle,#wfProgramSpeechButton,#themeBtn,#wfMarkChatButton,#headerSettingsBtn')].map(node=>{const r=node.getBoundingClientRect();return {id:node.id,left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};}));
    for(const box of geometry)assert(box.left>=0&&box.right<=width&&box.width>=44&&box.height>=44,JSON.stringify(geometry));
    for(let i=0;i<geometry.length;i++)for(let j=i+1;j<geometry.length;j++)assert(geometry[i].right<=geometry[j].left+.5||geometry[j].right<=geometry[i].left+.5,JSON.stringify(geometry));
    assert.equal(await page.evaluate(()=>fixture.requests.length),0,'the header does not poll chat or fetch previews');
    const [oneAlert,twoAlerts]=await page.evaluate(locale=>{
      const numbers=new Intl.NumberFormat(locale,{numberingSystem:'latn'});return [numbers.format(1),numbers.format(2)];
    },lang);
    await page.evaluate(()=>{fixture.add('chat','5');fixture.add('call.missed','1');fixture.emit('push');});assert.equal(await button.getAttribute('data-missed'),'true');assert.equal(await badge.innerText(),oneAlert);
    assert.equal(await button.locator('[data-mark-chat-eye]').count(),2);
    assert.equal(await button.locator('.wf-chat-entry-icon [data-mark-chat-smile]').count(),1);
    assert.equal(await button.locator('.wf-chat-entry-missed [data-mark-chat-smile]').count(),0);
    assert.equal(await badge.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(180, 35, 55)');
    assert.equal(await button.locator('.wf-chat-entry-missed').isVisible(),true);
    const companyIcon=button.locator('.wf-chat-entry-icon [data-mark-chat-company]'),companyBox=await companyIcon.boundingBox();
    assert.equal(await companyIcon.evaluate(node=>node.ownerSVGElement.getAttribute('aria-hidden')),'true');
    const badgeBox=await badge.boundingBox(),buttonBox=await button.boundingBox();assert(badgeBox.x>=buttonBox.x-5&&badgeBox.x+badgeBox.width<=buttonBox.x+buttonBox.width+5,'the alert badge stays attached to the chat shortcut');
    const missedBox=await button.locator('.wf-chat-entry-missed').boundingBox();
    assert(companyBox.y+companyBox.height<=missedBox.y && (companyBox.x+companyBox.width<=badgeBox.x || badgeBox.x+badgeBox.width<=companyBox.x),'company logo stays clear of both indicators');
    assert.doesNotMatch(await button.innerText(),/private|fixture|Team/i);
    if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'header-chat-'+width+'-'+lang+'.png')});
    await button.click();await page.locator('[data-msg="5"]').waitFor();await page.waitForFunction(()=>fixture.requests.includes('chat.read'));
    assert.equal(await page.evaluate(()=>fixture.opened.length),1,'one tap follows the authorized missed-call notice into the existing chat module');
    assert.equal(await page.evaluate(()=>fixture.opened[0].id),'chat');assert.equal(await page.locator('.navbar').isVisible(),false,'the shortcut shares chat fullscreen chrome hiding');
    await page.waitForFunction(()=>document.querySelector('#wfMarkChatButton').dataset.unread==='false');await page.evaluate(()=>fixture.back());
    await page.evaluate(()=>{fixture.add('chat','6');fixture.emit('push');});assert.equal(await badge.innerText(),oneAlert);assert.equal(await button.getAttribute('data-missed'),'false');
    assert.equal(await button.locator('.wf-chat-entry-missed').isVisible(),false);
    await page.evaluate(()=>{fixture.entries.forEach(item=>item.read=true);fixture.emit('push');});assert.equal(await badge.isVisible(),false);
    await page.evaluate(()=>WFChatEntry.updateRooms(fixture.session(),[{id:fixture.room.id,unread:2,last:{id:'7'}}]));assert.equal(await badge.innerText(),twoAlerts);assert.equal(await badge.isVisible(),true);
    await page.evaluate(()=>WFChatEntry.acknowledgeRead(fixture.session(),fixture.room.id,'7'));assert.equal(await badge.isVisible(),false);
    await button.click();await page.locator('[data-msg="5"]').waitFor();assert.equal(await page.evaluate(()=>fixture.opened.length),2,'one normal tap opens the same chat module without a notice');await page.evaluate(()=>fixture.back());
    await page.evaluate(()=>{fixture.entries=[];for(let i=0;i<105;i++)fixture.add('chat',String(i+20));fixture.emit('push');});assert.equal(await badge.innerText(),'99+');
    await page.evaluate(()=>{fixture.oldSession=fixture.session();fixture.actor={...fixture.actor,id:crypto.randomUUID()};fixture.emit('access');});assert.equal(await badge.isVisible(),false,'changing account clears old alert and room state immediately');
    await page.evaluate(()=>WFChatEntry.updateRooms(fixture.oldSession,[{id:fixture.room.id,unread:3,last:{id:'99'}}]));assert.equal(await badge.isVisible(),false,'an old workspace cannot restore its indicator');
    await page.evaluate(()=>{fixture.allowed=false;fixture.emit('access');});await button.evaluate(node=>node.dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(await page.evaluate(()=>fixture.opened.length),2,'revoked permission cannot open chat through a stale button');
    await page.evaluate(()=>{fixture.actor=null;fixture.emit('cloud');});assert.equal(await button.isVisible(),false);
    await page.close();
  }
});

test('Home reveals the permitted quick tools together on the first ready frame',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});
  t.after(()=>browser.close());
  const quickTools=source.match(/<div id="wfHomeQuickTools"[\s\S]*?<\/div>/)[0];
  for(const [width,dir,allowed] of [[320,'rtl',true],[390,'ltr',true],[390,'rtl',false]]){
    const page=await browser.newPage({viewport:{width,height:800},hasTouch:true});
    await page.setContent('<html lang="'+(dir==='rtl'?'ar':'en')+'" dir="'+dir+'" data-wf-account-state="checking"><body>'+nav+
      '<main id="mainContent"><section id="page-dashboard" class="page active"><div class="wf-greeting-flip">'+quickTools+'</div></section></main></body></html>');
    await page.addStyleTag({content:styles});
    await page.evaluate(canChat=>{
      const actor={id:'current-account',status:'active',sessionVersion:1};
      window.startupOpened=[];
      window.WFAccountAccess={
        ready:Promise.resolve(),
        actor:()=>actor,
        can:permission=>permission!=='chat.view'||canChat,
        canRoute:route=>route!=='chat'||canChat
      };
      // Pending push setup and a missing network response never gate the shortcut.
      window.WFPush={ready:new Promise(()=>{})};
      window.WFModules={open:async route=>{startupOpened.push(route);return true;}};
    },allowed);
    const tools=page.locator('#wfHomeQuickTools'), chat=tools.locator('#wfMarkChatButton');
    const initialButton=await chat.elementHandle();
    assert.equal(await tools.isVisible(),false);
    for(const file of ['modules/chat/entry.js','home-quick-tools.js'])await page.addScriptTag({path:path.join(repo,file)});
    assert.equal(await tools.isVisible(),false,'checking hides the entire row');
    const visible=await tools.evaluate(async row=>{
      document.documentElement.dataset.wfAccountState='ready';
      await new Promise(requestAnimationFrame);
      return Array.from(row.querySelectorAll(':scope > button')).filter(button=>button.getBoundingClientRect().width>0)
        .map(button=>({route:button.dataset.quickRoute||button.dataset.quickDescription,x:button.getBoundingClientRect().x}));
    });
    assert.deepEqual(visible.map(row=>row.route),allowed?['cad','chat','mark-designer']:['cad','mark-designer']);
    assert.deepEqual(visible.map(row=>row.x),visible.map(row=>row.x).sort((a,b)=>dir==='rtl'?b-a:a-b));
    assert.ok(await initialButton.evaluate(node=>node===document.querySelector('#wfMarkChatButton')));
    await chat.evaluate(button=>button.dispatchEvent(new MouseEvent('click',{bubbles:true})));
    assert.deepEqual(await page.evaluate(()=>startupOpened),allowed?['chat']:[]);
    await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='locked';});
    await tools.waitFor({state:'hidden'});
    await page.close();
  }
});

test('dashboard alerts keep the launcher in place for messages and calls',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{headless:true}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});t.after(()=>browser.close());
  const quickTools=source.match(/<div id="wfHomeQuickTools"[\s\S]*?<\/div>/)[0];
  for(const [width,lang,theme,motion] of [[320,'ar','dark','reduce'],[1366,'en','light','no-preference']]){
    const page=await browser.newPage({viewport:{width,height:800},reducedMotion:motion});page.setDefaultTimeout(8000);
    await page.route('https://entry.test/assets/mark-section/*.webp',route=>
      route.fulfill({path:path.join(repo,new URL(route.request().url()).pathname)}));
    await page.route('https://entry.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));await page.goto('https://entry.test/');
    await page.clock.install({time:new Date('2026-12-03T10:00:00Z')});
    await page.setContent('<html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'" data-theme="'+theme+'" data-wf-account-state="ready"><meta name="viewport" content="width=device-width,initial-scale=1"><body>'+nav+'<main id="mainContent"><section id="page-dashboard" class="page active"><div class="wf-greeting-flip">'+quickTools+'</div></section><section id="page-chat" class="page">Chat</section></main></body></html>');
    await page.addStyleTag({content:styles});
    await page.evaluate(()=>{
      const actor={id:crypto.randomUUID(),status:'active',sessionVersion:1};
      const f=window.fixture={actor,allowed:true,read:false,bound:true,native:false,entries:[],rooms:[],messages:new Map(),opened:[],requests:[],listeners:{access:[],cloud:[],push:[]},roomId:crypto.randomUUID(),peer:crypto.randomUUID(),workspaceId:crypto.randomUUID()};
      f.session=()=>({authenticated:true,mode:'remote',currentAccount:f.actor,userId:f.actor.id,workspaceId:f.workspaceId,sessionVersion:1,authGeneration:f.actor.id});
      f.emit=key=>f.listeners[key].forEach(listener=>listener());
      f.subscribe=type=>listener=>{f.listeners[type].push(listener);return ()=>{};};
      f.add=(id,name,text,rest={})=>{
        f.messages.set(id,{id,roomId:f.roomId,author:name,authorId:f.peer,text,...rest});
        f.entries.unshift({eventId:'notice-'+id,kind:'chat',route:'chat',params:{messageId:id,roomId:f.roomId}});
      };
      window.WFAccountAccess={can:()=>f.allowed,canRoute:()=>true,actor:()=>f.actor,service:{getSnapshot:()=>({configured:true,currentAccount:f.actor}),subscribe:f.subscribe('access')}};
      window.WFCloud={getSnapshot:f.session,subscribe:f.subscribe('cloud'),async request(action,data,options){
        f.requests.push(action);options.assertAuthorized();
        if(action==='chat.rooms')return {rooms:f.rooms};
        const id=String(BigInt(data.before)-1n);
        if(f.waitId===id)await new Promise(resolve=>{f.resolveRequest=resolve;});
        options.assertAuthorized();return {messages:[f.messages.get(id)].filter(Boolean)};
      }};
      window.WFPush={getSnapshot:()=>({bound:f.bound,nativeRingtone:f.native,entries:f.entries}),subscribe:f.subscribe('push'),async openEntry(id){
        const entry=f.entries.find(row=>row.eventId===id);if(!entry||!f.allowed)return false;
        if(f.pushHold)await f.pushHold;
        entry.read=true;f.emit('push');return WFModules.open('chat',entry.params);
      }};
      window.WFModules={can:()=>f.allowed,async open(id,params){
        if(f.openHold)await f.openHold;
        if(!f.allowed)return false;
        f.opened.push({id,params});document.querySelector('#page-dashboard').classList.remove('active');document.querySelector('#page-chat').classList.add('active');
        if(params.callId)f.callView?.receiveInvitation(params);
        return true;
      }};
      f.back=()=>{document.querySelector('#page-chat').classList.remove('active');document.querySelector('#page-dashboard').classList.add('active');};
      window.RTCPeerConnection ||= class TestPeer {};
      if(!navigator.mediaDevices?.getUserMedia)Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{throw Error('Unexpected camera activation');}}});
      window.WFCallManager={create(options){
        f.showCall=call=>options.onState({call,busy:false});
        return {poll:async()=>{},notifyInvitation:async()=>{},stop(){}};
      }};
    });
    const files=['chat.webp','cad.webp','designer.webp'];
    const loaded=Promise.all(files.map(name=>page.waitForResponse(response=>
      response.url()==='https://entry.test/assets/mark-section/'+name&&response.ok())));
    for(const file of ['mark-section-icons.js','modules/chat/entry.js','home-quick-tools.js','modules/chat/call-ui.js'])await page.addScriptTag({path:path.join(repo,file)});
    await loaded;
    const tools=page.locator('#wfHomeQuickTools'),chat=tools.locator('#wfMarkChatButton'),cad=tools.locator('[data-quick-route=cad]');
    const alert=tools.locator('.wf-home-tool-alert'),sender=alert.locator('.wf-home-tool-alert-sender'),excerpt=alert.locator('.wf-home-tool-alert-excerpt');
    const show=alert.locator('.wf-home-tool-alert-open'),dismiss=alert.locator('.wf-home-tool-alert-close');
    await chat.waitFor();assert.equal(await cad.isVisible(),true);
    const designer=tools.locator('[data-quick-route=mark-designer]');
    const purposes=lang==='ar'?['محادثات ومكالمات الشركة','رسم هندسي','تصميم أثاث']:['Company chats and calls','Technical drawing','Furniture design'];
    assert.deepEqual(await tools.locator(':scope > button').evaluateAll(nodes=>nodes.map(node=>node.dataset.quickRoute||node.dataset.quickDescription)),['cad','chat','mark-designer']);
    const hint=tools.locator('.wf-quick-tool-hint');
    for(const [index,shortcut] of [chat,cad,designer].entries()){
      const purpose=purposes[index];
      assert.equal(await shortcut.locator('small').count(),0);
      await shortcut.focus();await page.keyboard.press('Shift+F10');
      assert.equal(await hint.innerText(),purpose);
      await page.keyboard.press('Escape');assert.equal(await hint.isVisible(),false);
      assert.equal(await shortcut.locator('svg.wf-mark-section-art image').getAttribute('href'),
        'https://entry.test/assets/mark-section/'+files[index]);
      const bounds=await shortcut.boundingBox();assert.ok(bounds.width>=44&&bounds.height>=44,JSON.stringify(bounds));
      assert.ok((await shortcut.locator('svg.wf-mark-section-art').boundingBox()).height>=54);
    }
    const chatBox=await chat.boundingBox();
    await page.mouse.move(chatBox.x+chatBox.width/2,chatBox.y+chatBox.height/2);
    await page.mouse.down();await page.clock.fastForward(570);await page.mouse.up();
    assert.equal(await hint.innerText(),purposes[0]);assert.equal(await page.evaluate(()=>fixture.opened.length),0);
    await page.keyboard.press('Escape');await chat.click();
    assert.equal(await page.evaluate(()=>fixture.opened.pop()?.id),'chat');
    await page.evaluate(()=>fixture.back());await cad.waitFor();
    assert.equal(await page.evaluate(()=>fixture.requests.length),0);
    const shortcutsBefore=await chat.boundingBox();
    await chat.focus();
    await page.evaluate(()=>{fixture.add('5','نور','موعد مراجعة الطلب الساعة ١١ <img src=x>');fixture.emit('push');});
    await alert.waitFor();assert.equal(await cad.isVisible(),true);assert.equal(await designer.isVisible(),true);
    assert.deepEqual(await chat.boundingBox(),shortcutsBefore,'the chat shortcut does not move when an alert appears');
    assert.equal(await chat.evaluate(node=>document.activeElement===node),true);
    assert.equal(await chat.evaluate(node=>{
      const rect=node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
    }),true,'the chat shortcut remains clickable');
    assert.ok((await alert.boundingBox()).y>=shortcutsBefore.y+shortcutsBefore.height);
    await page.keyboard.press('Shift+F10');
    assert.equal(await hint.innerText(),purposes[0]);
    await page.keyboard.press('Escape');
    assert.equal(await sender.innerText(),'نور');assert.match(await excerpt.innerText(),/موعد مراجعة الطلب/);assert.equal(await excerpt.locator('img').count(),0);
    assert.equal(await tools.evaluate(element=>element.scrollWidth<=element.clientWidth),true);
    assert.equal(await alert.evaluate(node=>getComputedStyle(node).animationName),motion==='reduce'?'none':'wf-home-tool-alert-in');
    for(const target of [show,dismiss]){const box=await target.boundingBox();assert.ok(box.width>=44&&box.height>=44,JSON.stringify(box));}
    await dismiss.focus();await page.keyboard.press('Enter');await cad.waitFor();
    assert.equal(await chat.evaluate(node=>document.activeElement===node),true);
    assert.equal(await page.evaluate(()=>fixture.entries[0].read),undefined,'dismiss restores shortcuts without marking the message read');
    await page.evaluate(()=>{fixture.add('6','ريم','الرسم جاهز.');fixture.emit('push');});
    await page.waitForFunction(()=>document.querySelector('.wf-home-tool-alert-sender').textContent==='ريم');
    if(process.env.CHAT_SCREENSHOT_DIR)await tools.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'home-chat-alert-'+width+'.png')});
    await page.evaluate(()=>{fixture.pushHold=new Promise(resolve=>{fixture.releasePush=resolve;});});
    await show.click();
    assert.equal(await chat.isDisabled(),true,'the tile waits for an alert open to finish');
    await chat.dispatchEvent('click');
    assert.equal(await page.evaluate(()=>fixture.opened.length),0);
    await page.evaluate(()=>{fixture.pushHold=null;fixture.releasePush();});
    await page.waitForFunction(()=>fixture.opened[0]?.params.messageId==='6');
    assert.equal(await page.evaluate(()=>fixture.opened.length),1);
    await page.evaluate(()=>fixture.back());await cad.waitFor();assert.equal(await alert.isVisible(),false);
    assert.deepEqual(await chat.boundingBox(),shortcutsBefore,'the chat shortcut stays aligned after returning home');
    await page.evaluate(()=>{fixture.add('7','سامر','تم تعديل المقاس');fixture.emit('push');});
    await alert.waitFor();
    await page.evaluate(()=>{fixture.openHold=new Promise(resolve=>{fixture.releaseOpen=resolve;});});
    await chat.click();
    assert.equal(await show.isDisabled(),true,'the alert waits for a tile open to finish');
    await show.dispatchEvent('click');
    assert.equal(await page.evaluate(()=>fixture.entries[0].read),undefined);
    await page.evaluate(()=>{fixture.openHold=null;fixture.releaseOpen();});
    await page.waitForFunction(()=>fixture.opened.length===2);
    assert.equal(await page.evaluate(()=>fixture.opened[1].params),undefined);
    await page.evaluate(()=>{fixture.back();WFChatEntry.acknowledgeRead(fixture.session(),fixture.roomId,'7');});
    await cad.waitFor();assert.equal(await alert.isVisible(),false);
    await page.evaluate(()=>{
      const f=fixture;
      f.call={id:crypto.randomUUID(),roomId:f.roomId,kind:'video',status:'ringing',callerId:f.peer,
        participants:[{id:f.actor.id,status:'invited'},{id:f.peer,name:'ياسمين'}],expiresAt:new Date(Date.now()+10000).toISOString()};
      f.callView=WFChatCallUI.mount({container:document.body,api:{getSession:f.session,can:()=>f.allowed}});
      f.showCall(f.call);
    });
    await alert.waitFor();assert.deepEqual(await chat.boundingBox(),shortcutsBefore);assert.equal(await alert.getAttribute('data-kind'),'video');assert.equal(await sender.innerText(),'ياسمين');
    const callDialog=page.locator('dialog.wf-calling-panel');
    assert.equal(await callDialog.evaluate(node=>node.open),false,'the inline offer leaves the dashboard interactive');
    await page.clock.fastForward(11000);await cad.waitFor();assert.equal(await alert.isVisible(),false);
    await page.evaluate(()=>{const f=fixture;f.call={...f.call,id:crypto.randomUUID(),expiresAt:new Date(Date.now()+20000).toISOString()};f.showCall(f.call);});
    await alert.waitFor();await show.click();
    assert.equal(await callDialog.evaluate(node=>node.open),true,'opening the offer reuses the actual call dialog');
    assert.equal(await page.evaluate(()=>fixture.opened.at(-1).params.callId===fixture.call.id),true);
    await page.evaluate(()=>{fixture.showCall(null);fixture.back();});await cad.waitFor();
    await page.evaluate(()=>{fixture.waitId='8';fixture.add('8','حساب قديم','محتوى لا يظهر بعد تغيير الحساب');fixture.emit('push');});
    await page.waitForFunction(()=>typeof fixture.resolveRequest==='function');
    await page.evaluate(()=>{fixture.actor={...fixture.actor,id:crypto.randomUUID()};fixture.entries=[];fixture.emit('access');fixture.resolveRequest();});
    await page.waitForFunction(()=>!document.querySelector('#wfHomeQuickTools').hasAttribute('data-quick-alert'));
    assert.doesNotMatch(await tools.innerText(),/حساب قديم|محتوى لا يظهر/);
    await page.evaluate(()=>{
      const f=fixture;f.native=true;f.messages.set('9',{id:'9',roomId:f.roomId,author:'رنا',authorId:f.peer,text:'معاينة عبر التطبيق'});
      f.rooms=[{id:f.roomId,unread:1,last:{id:'9',incoming:true,at:new Date().toISOString()}}];f.emit('push');
    });
    await page.clock.fastForward(5000);await alert.waitFor();assert.equal(await sender.innerText(),'رنا');
    await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='locked';});
    await alert.waitFor({state:'hidden'});assert.equal(await sender.textContent(),'');
    await page.close();
  }
});

test('Home never paints a two-button row while the authorised Chat entry is mounting',async t=>{
  const browser=await (webKit?webkit:chromium).launch(webKit?{}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:390,height:844}});
  const row=source.match(/<div id="wfHomeQuickTools"[\s\S]*?<\/div>/)[0];
  await p.setContent('<html data-wf-account-state="ready"><body>'+nav+'<section id="page-dashboard" class="active"><div class="wf-greeting-flip">'+row+'</div></section></body></html>');
  await p.evaluate(()=>{window.WFAccountAccess={actor:()=>({id:'user'}),can:()=>true,canRoute:()=>true};});
  await p.addScriptTag({path:path.join(repo,'home-quick-tools.js')});
  await p.evaluate(()=>new Promise(requestAnimationFrame));
  assert.equal(await p.locator('#wfHomeQuickTools').isVisible(),false);
  await p.addScriptTag({path:path.join(repo,'modules/chat/entry.js')});
  await p.locator('#wfHomeQuickTools').waitFor();
  assert.equal(await p.locator('#wfHomeQuickTools > button:visible').count(),3);
});
