'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
for(const engine of [chromium,webkit])test(engine.name()+' direct redial needs a deliberate, current, authorized tap and preserves media',async t=>{
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:620},hasTouch:true,reducedMotion:'reduce'});
 page.setDefaultTimeout(4500);
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html dir="rtl" lang="ar" data-wf-chat-app><body><main id="chat"></main><section id="events"></section></body></html>'}));
 await page.goto('https://markrobot.wowfurniture.com.tr/chat/');
 for(const f of ['styles.css','call-ui.css','call-directory.css'])await page.addStyleTag({path:path.join(__dirname,'../modules/chat',f)});
 for(const f of ['call-ui.js','call-directory.js'])await page.addScriptTag({path:path.join(__dirname,'../modules/chat',f)});
 await page.evaluate(()=>{
  window.RTCPeerConnection??=class {};
  if(!navigator.mediaDevices?.getUserMedia)Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia(){throw Error('unexpected capture');}}});
  const room={id:'room',kind:'direct',peer:{id:'peer',name:'ليلى'}};
  const rows=['video','audio','video','audio'].map((kind,i)=>({id:'item'+i,roomId:'room',callerId:['peer','me','peer','wrong'][i],
   status:['missed','declined','completed','missed'][i],kind,createdAt:new Date(Date.now()-60000*i).toISOString()}));
  const s=window.fixture={allowed:true,online:true,actor:'me',rooms:[room],calls:[],lang:'ar',scope:'scope'};
  const dial=(r,k)=>{s.calls.push([r.peer.id,k]);return new Promise(resolve=>s.done=resolve);};
  const host=document.querySelector('main');
  s.directory=WFChatCallDirectory.create({host,lang:()=>s.lang,allowed:()=>s.allowed,userId:()=>s.actor,online:()=>s.online,
   currentRooms:()=>s.rooms,request:async()=>({history:rows}),roomName:r=>r.peer.name,
   addAvatar:row=>{const n=document.createElement('span');n.className='wf-chat-avatar';row.append(n);},busy:()=>false,redial:dial});
  s.directory.open();
  window.WFCallManager={create:h=>({start:dial,selectRoom:async()=>h.onHistory(rows),poll:async()=>{},stop(){}})};
  s.view=WFChatCallUI.mount({container:host,historyContainer:document.querySelector('#events'),lang:()=>s.lang,
    api:{can:()=>s.allowed,getSession:()=>({userId:s.actor,authenticated:s.online}),getCacheIdentity:()=>s.scope}});
  s.view.selectRoom(room);
 });
 const buttons=page.locator('.wf-directory-redial'),chip=page.locator('.wf-chat-call-chip .wf-call-redial');
 await buttons.first().waitFor();assert.equal(await buttons.count(),3);
 assert.deepEqual(await page.evaluate(()=>fixture.calls),[]);
 for(const [index,lang] of ['ar','tr','ru','fr','en'].entries()){
  await page.setViewportSize([{width:320,height:620},{width:740,height:360},{width:360,height:720},{width:820,height:1024},{width:1366,height:768}][index]);
  await page.evaluate(({index,lang})=>{document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.documentElement.dataset.theme=index%2?'dark':'light';fixture.lang=lang;fixture.directory.render();},{index,lang});
  assert.match(await buttons.first().innerText(),[/إعادة الاتصال/,/Tekrar ara/,/Перезвонить/,/Rappeler/,/Redial/][index]);
  assert.ok(await buttons.first().evaluate(b=>b.offsetHeight>=44&&b.offsetWidth>=44&&b.closest('article').scrollWidth<=b.closest('article').clientWidth+1));
 }
 await buttons.first().tap();
 await buttons.nth(1).evaluate(b=>b.click());
 assert.equal(await buttons.first().getAttribute('aria-busy'),'true');
 assert.deepEqual(await page.evaluate(()=>fixture.calls),[['peer','video']]);
 await page.evaluate(()=>fixture.done());
 await buttons.nth(1).press('Enter');
 assert.deepEqual(await page.evaluate(()=>fixture.calls.at(-1)),['peer','audio']);
 await page.evaluate(()=>fixture.done());
 await buttons.first().evaluate(b=>{
   const f=fixture,rooms=f.rooms;
   f.rooms=[];b.click();f.rooms=[{...rooms[0],peer:{id:'other'}}];b.click();f.rooms=rooms;
   f.actor='changed';b.click();f.actor='me';f.allowed=false;b.click();f.allowed=true;
   f.online=false;b.click();f.online=true;f.directory.close();b.click();
 });
 assert.equal(await page.evaluate(()=>fixture.calls.length),2);
 assert.equal(await chip.count(),3);
 await chip.first().evaluate(b=>{fixture.scope='changed';b.click();fixture.scope='scope';b.click();b.click();});
 assert.equal(await chip.first().getAttribute('aria-busy'),'true');
 assert.deepEqual(await page.evaluate(()=>fixture.calls),[['peer','video'],['peer','audio'],['peer','video']]);
 await page.evaluate(()=>{fixture.done();fixture.directory.dispose();fixture.view.dispose();});
});