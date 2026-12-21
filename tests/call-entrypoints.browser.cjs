const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

test('phone inbox and team pick a real peer before calling, while group and direct rooms keep their own call paths',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(5000);await page.route('https://calls.test/',r=>r.fulfill({contentType:'text/html',body:'<main id="chat"></main>'}));await page.goto('https://calls.test/');
 for(const name of ['files/core.js','chat/core.js','chat/call-ui.js','chat/call-directory.js','chat/settings.js','chat/workspace.js'])await page.addScriptTag({path:path.join(__dirname,'../modules',name)});
 await page.evaluate(()=>{
  const me={id:crypto.randomUUID(),name:'Owner',username:'owner',owner:true},other={id:crypto.randomUUID(),name:'Coworker',username:'coworker'};
  const team={id:crypto.randomUUID(),kind:'team',name:'Team'},group={id:crypto.randomUUID(),kind:'group',name:'Group'},direct={id:crypto.randomUUID(),kind:'direct',name:other.name,peer:other};
  window.calls=[];window.pair=false;window.directRoom=false;window.allow=true;window.canView=true;
  window.confirmationCount=0;window.WFDialog={confirm:async()=>{confirmationCount++;return false;}};
  window.WFPush={getSnapshot:()=>({status:'denied',canEnable:false}),subscribe:()=>()=>{}};
  window.showPage=id=>{window.visitedPage=id;};
  window.WFCallManager={create:hooks=>({start:async(r,k)=>calls.push([r.kind,k]),poll:async()=>{},selectRoom:async room=>hooks.onHistory(room?.kind==='direct'?[{id:crypto.randomUUID(),roomId:room.id,status:'missed',callerId:other.id,kind:'video',createdAt:new Date().toISOString()}]:[]),stop(){}})};
  const api={can:right=>right==='chat.view'?canView:allow,getSession:()=>({userId:me.id,role:'owner'}),request:async(a,p)=>{
   switch(a){
    case 'chat.init':return {me};
    case 'chat.rooms':return {rooms:directRoom?[team,group,direct]:[team,group]};
    case 'chat.members':return {members:[]};
    case 'chat.people':if(!p.staffOnly)throw Error('wrong search scope');return {people:pair?[me,other]:[me]};
    case 'chat.direct':if(!pair||p.targetId!==other.id)throw Error('wrong peer');directRoom=true;return {roomId:direct.id};
    case 'chat.feed':return {messages:[],prefs:{},typing:[]};
    default:return {};
   }
  }};
  window.mountFixture=()=>WFChat.mount({container:document.getElementById('chat'),api,lang:'ar'});window.app=mountFixture();
 });
 const inbox=page.locator('.wf-chat-side .wf-calling-picker'),head=page.locator('.wf-chat-head'),dialog=()=>page.locator('dialog[open]');
 await page.addScriptTag({path:path.join(__dirname,'../chat/app.js')});
 await page.evaluate(()=>{app.dispose();app=mountFixture();});
 await page.locator('.wf-chat-room').first().waitFor();
 await page.locator('.wf-chat-inbox-options > summary').click();
 await page.context().route('https://calls.test/chat/**',r=>r.fulfill({contentType:'text/html',body:'<title>WOW CHAT</title>'}));
 const popup=page.waitForEvent('popup');await page.getByRole('button',{name:'تثبيت واو شات'}).click();
 const installer=await popup;assert.match(installer.url(),/\/chat\/\?install=1$/);await installer.close();
 await inbox.getByRole('button',{name:'اتصال صوتي'}).click();
 assert.match(await dialog().locator('.wf-chat-call-empty').innerText(),/إعدادات الشركة/);assert.deepEqual(await page.evaluate(()=>calls),[]);
 await dialog().evaluate(d=>d.close());await page.evaluate(()=>{pair=true;});
 await page.getByRole('button',{name:'Team',exact:false}).click();
 await head.locator('.wf-calling-picker').getByRole('button',{name:'اتصال فيديو'}).click();
 await dialog().getByRole('button',{name:'Coworker',exact:true}).click();
 assert.equal(await page.evaluate(()=>calls.length),0,'selecting a recipient alone never starts the microphone');
 await dialog().getByRole('button',{name:'اتصال فيديو',exact:true}).click();
 await page.waitForFunction(()=>calls.length===1);
 assert.equal(await dialog().count(),0,'selecting the known person starts the call directly');
 assert.deepEqual(await page.evaluate(()=>calls),[['direct','video']]);
 const alerts=head.locator('[data-call-alerts]');await head.locator('.wf-chat-more-tools > summary').click();await alerts.click();assert.equal(await page.evaluate(()=>visitedPage),'notifications');
 const callback=page.locator('.wf-chat-call-chip').getByRole('button',{name:/معاودة الاتصال/});
 await callback.click();assert.equal(await page.evaluate(()=>calls.length),2);
 assert.equal(await page.evaluate(()=>confirmationCount),0,'the named call-back action needs one tap');
 await head.locator('.wf-calling-shortcuts').getByRole('button',{name:'اتصال صوتي'}).click();
 await page.locator('.wf-chat-room').filter({hasText:'Group'}).click();
 await head.locator('.wf-calling-shortcuts').getByRole('button',{name:'اتصال فيديو'}).click();
 assert.deepEqual(await page.evaluate(()=>calls),[['direct','video'],['direct','video'],['direct','audio'],['group','video']]);
 // A read-only member can browse the roster, but cannot start a call.
 await page.evaluate(()=>{app.dispose();allow=false;app=mountFixture();});
 const rooms=page.locator('.wf-chat-room');
 await rooms.first().waitFor();
 assert.equal(await rooms.count(),3);
 assert.equal(await inbox.getByRole('button').count(),0);
 await rooms.filter({hasText:'Group'}).click();
 assert.equal(await page.locator('.wf-calling-shortcuts button').count(),0);
 // A fully revoked viewer must also lose the roster and any visible call actions.
 await page.evaluate(()=>{canView=false;dispatchEvent(new Event('wf-account-access-change'));});
 assert.equal(await rooms.count(),0);
 assert.equal(await page.locator('.wf-calling-picker button,.wf-calling-shortcuts button').count(),0);
 assert.equal(await page.evaluate(()=>calls.length),4);
});

test('Calls has a distinct page, personal missed filter, safe one-tap redial and offline history states',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(5000);
 await page.route('https://calls.test/',r=>r.fulfill({contentType:'text/html',body:'<main id="page-chat"><div id="host"></div></main><button id="active-call">Active call</button>'}));await page.goto('https://calls.test/');
 for(const name of ['chat/styles.css','chat/call-directory.css'])await page.addStyleTag({path:path.join(__dirname,'../modules',name)});
 for(const name of ['files/core.js','chat/core.js','chat/call-directory.js','chat/settings.js','chat/workspace.js'])await page.addScriptTag({path:path.join(__dirname,'../modules',name)});
 await page.evaluate(()=>{
  const me={id:crypto.randomUUID(),name:'Owner',username:'owner'},peer={id:crypto.randomUUID(),name:'نور علي',username:'nour'};
  const room={id:crypto.randomUUID(),kind:'direct',name:peer.name,peer},group={id:crypto.randomUUID(),kind:'group',name:'Design team'};
  const start='2026-11-01T05:20:00.000Z',joined='2026-11-01T05:20:04.000Z',left='2026-11-01T05:21:09.000Z',end='2026-11-01T05:25:00.000Z';
  const row=(r,k,callerId,extra={})=>({roomId:r.id,id:crypto.randomUUID(),kind:k,callerId,createdAt:start,status:'completed',startedAt:start,endedAt:end,durationSeconds:300,...extra});
  const rows=[row(room,'audio',peer.id,{selfJoinedAt:joined,selfLeftAt:left,selfParticipantStatus:'left'}),row(room,'video',me.id,{status:'declined'}),row(room,'video',me.id,{status:'missed'}),row(group,'audio',peer.id,{selfJoinedAt:null,selfParticipantStatus:'left'})];
  window.fixture={mode:'live',allowed:true,scope:'owner',calls:[]};
  const api={getCacheIdentity:()=>fixture.scope,getSession:()=>({userId:me.id,currentAccount:me,role:'owner',authenticated:fixture.mode!=='offline',offlineVerified:fixture.mode==='offline'}),can:()=>fixture.allowed,
   callUi:{controls:()=>document.createElement('span'),attach:()=>()=>{},refresh:async()=>{},hasActiveCall:()=>false,startPrivate:(r,k)=>fixture.calls.push([r.peer.name,k])},
   request:async(action,p)=>{
    switch(action){
     case 'chat.init':return {me};
     case 'chat.rooms':return {rooms:[room,group],_sync:{stale:fixture.mode==='offline'}};
     case 'chat.call.history':
      if(fixture.mode==='wait')await new Promise(done=>{fixture.release=done;});
      if(fixture.mode==='error')throw Object.assign(Error('SERVICE_UNAVAILABLE'),{code:'SERVICE_UNAVAILABLE'});
      if(fixture.mode==='uncached')throw Object.assign(Error('OFFLINE_NOT_CACHED'),{code:'OFFLINE_NOT_CACHED'});
      return {history:fixture.mode==='empty'?[]:rows.filter(r=>r.roomId===p.roomId),_sync:{stale:fixture.mode==='offline'}};
     case 'chat.feed':return {messages:[],prefs:{},typing:[]};case 'chat.members':return {members:[]};default:return {};
    }
   }};
  window.callbackProbe=()=>{
   app.dispose();fixture.mode='live';fixture.allowed=true;fixture.scope='owner';
   let grant=true;
   window.WFPush={takeNativeCallback:id=>id==='fixture-action'&&grant?(grant=false,peer.id):null};
   window.app=WFChat.mount({container:document.querySelector('#host'),api,lang:'en',params:{roomId:group.id,nativeCallback:'fixture-action'}});
  };
  window.app=WFChat.mount({container:document.querySelector('#host'),api,lang:'en'});
 });
 const calls=page.getByRole('button',{name:'Calls',exact:true}),view=page.getByRole('region',{name:'Calls'}),rows=view.locator('.wf-directory-row');
 const dock=page.locator('.wf-chat-dock');
 const dockBounds=await dock.boundingBox();
 // The floating dock now sits two pixels from the edge, or above a larger OS inset.
 const expectedDockBottom=page.viewportSize().height-2;
 assert.ok(dockBounds&&Math.abs(dockBounds.y+dockBounds.height-expectedDockBottom)<=1);
 const device=await page.context().newCDPSession(page);
 await device.send('Emulation.setSafeAreaInsetsOverride',{insets:{bottom:24}});
 const insetDock=await dock.boundingBox();
 assert.ok(insetDock&&Math.abs(insetDock.y+insetDock.height-(page.viewportSize().height-24))<=1);
 await device.send('Emulation.setSafeAreaInsetsOverride',{insets:{bottom:0}});
 await device.detach();
 await dock.locator('[data-tab=more]').click();
 await page.locator('.wf-chat-settings-page').waitFor();assert.equal(await dock.locator('[data-tab=more]').getAttribute('aria-current'),'page');
 assert.deepEqual(await dock.boundingBox(),dockBounds);
 await dock.locator('[data-tab=rooms]').click();await page.locator('.wf-chat-settings-page').waitFor({state:'detached'});
 assert.equal(await dock.locator('[data-tab=rooms]').getAttribute('aria-current'),'page');
 await calls.click();await rows.nth(2).waitFor();assert.equal(await dock.locator('[data-tab=calls]').getAttribute('aria-current'),'page');assert.deepEqual(await dock.boundingBox(),dockBounds);assert.equal(await page.locator('dialog[open]').count(),0);
 assert.equal(await page.locator('.wf-chat-side').isVisible(),false);
 assert.match(await rows.filter({hasText:'1:05'}).innerText(),/نور علي/);
 assert.equal(await rows.filter({hasText:'5:00'}).count(),0,'participant duration excludes time spent before joining and after leaving');
 await view.getByRole('button',{name:'Voice call · نور علي'}).click();assert.deepEqual(await page.evaluate(()=>fixture.calls),[['نور علي','audio']]);
 const unanswered=rows.filter({hasText:'Outgoing · No answer'}),missed=rows.filter({hasText:'Incoming · Missed'});
 for(const record of [unanswered,missed]){
  assert.equal(await record.locator('strong').evaluate(e=>getComputedStyle(e).color),'rgb(163, 45, 61)');
 }
 assert.equal(await view.locator('[data-call-filter] svg').count(),5);
 await view.getByRole('button',{name:'No answer',exact:true}).click();
 assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/Outgoing · No answer/);
 await view.getByRole('button',{name:'Declined',exact:true}).click();
 assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/Outgoing · Declined/);
 await view.getByRole('button',{name:'Answered',exact:true}).click();
 assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/Incoming · Completed/);
 await view.getByRole('button',{name:'Missed',exact:true}).click();assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/Design team/);assert.equal(await rows.first().locator('button').count(),0);
 for(const [mode,message] of [['offline','Showing history saved'],['empty','No missed calls'],['error','Some calls could not'],['uncached','Some history is unavailable']]){
  await page.evaluate(m=>{fixture.mode=m;},mode);await view.getByRole('button',{name:'Refresh'}).click();
  await view.getByText(new RegExp(message)).waitFor();
 }
 await view.getByRole('button',{name:'Back to chats'}).click();assert.equal(await view.count(),0);assert.equal(await page.locator('.wf-chat-side').isVisible(),true);
 await page.evaluate(()=>{fixture.mode='wait';});await calls.click();await page.waitForFunction(()=>!!fixture.release);
 await page.evaluate(()=>{fixture.scope='other';fixture.allowed=false;dispatchEvent(new CustomEvent('wf-account-access-change'));fixture.release();});
 assert.equal(await view.count(),0);assert.equal(await page.locator('.wf-directory-row').count(),0);
 assert.equal(await page.locator('#active-call').count(),1);
 await page.evaluate(()=>callbackProbe());
 await page.waitForFunction(()=>fixture.calls.length===2);
 assert.deepEqual(await page.evaluate(()=>fixture.calls.at(-1)),['نور علي','audio']);
 await page.evaluate(()=>app.dispose());
});

test('selecting two real coworkers creates one authorized group and rings exactly its members',async t=>{
 const {createProviderTestDatabase}=await import('../supabase/testing/provider-fixtures.mjs'),{createChatActions}=await import('../supabase/functions/wow-cloud/modules/chat.mjs');
 const db=await createProviderTestDatabase();t.after(()=>db.close());const fs=require('node:fs/promises'),{randomUUID}=require('node:crypto');
 for(const file of ['files.sql','chat.sql','voice-calls.sql','call-history-participant.sql','call-people.sql'])await db.exec(await fs.readFile(path.join(__dirname,'../supabase/modules',file),'utf8'));
 const wid=randomUUID(),other=randomUUID();await db.query("insert into public.wow_workspaces(id,name) values($1,'Fixture'),($2,'Other')",[wid,other]);
 const actors=[];
 for(const [username,name,role,workspace] of [['owner','Owner fixture','owner',wid],['asma','أسماء محمود','sales',wid],['lin','Lin Chen','sales',wid],['dev','Devin Wang','sales',wid],['erin','Erin Lee','sales',wid],['reader','View Only User','sales',wid],['outsider','External person','owner',other]]){
  const userId=randomUUID(),sessionId=randomUUID();
  await db.query('insert into auth.users(id) values($1)',[userId]);await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
  await db.query('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$5,$6,$7)',[userId,workspace,username+'@fixture.invalid',username,name,role,username==='reader'?['chat.view']:['chat.view','chat.edit']]);
  await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);actors.push({userId,sessionId});
 }
 const actions=createChatActions({moduleRpc:async(fn,op,data)=>{
  assert.ok(['wow_chat_service','wow_voice_service'].includes(fn));
  return (await db.query('select public.'+fn+'($1,$2::jsonb) as value',[op,JSON.stringify(data)])).rows[0].value;
 },storage:{}}),ids=[];
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(5000);
 await page.exposeFunction('callRpc',async(action,body={})=>{
  const result=await actions[action]({actor:actors[0],body});
  if(action==='chat.call.start')ids.push(result.id);
  return result;
 });
 await page.route('https://callgroup.test/',r=>r.fulfill({contentType:'text/html',body:'<main id="chat"></main>'}));await page.goto('https://callgroup.test/');
 for(const name of ['files/core.js','chat/core.js','chat/call-directory.js','chat/call-ui.js','chat/workspace.js'])await page.addScriptTag({path:path.join(__dirname,'../modules',name)});
 await page.evaluate(userId=>{
  window.WFCallManager={create:()=>({start:async(room,kind)=>{await callRpc('chat.call.start',{roomId:room.id,kind});window.callStarted=true;},poll:async()=>{},selectRoom:async()=>{},stop(){}})};
  const api={request:callRpc,can:()=>true,getSession:()=>({userId,role:'owner',authenticated:true})};
  window.app=WFChat.mount({container:document.querySelector('#chat'),api,lang:'en'});
 },actors[0].userId);
 await page.locator('.wf-chat-room').first().waitFor();await page.locator('.wf-chat-side').getByRole('button',{name:'Video call',exact:true}).click();
 const picker=page.locator('dialog[open]');await picker.getByRole('button',{name:'أسماء محمود',exact:true}).click();await picker.getByRole('button',{name:'Lin Chen',exact:true}).click();
 assert.equal(await picker.locator('.wf-directory-chip').count(),2);await picker.getByRole('button',{name:'Devin Wang',exact:true}).click();
 assert.equal(await picker.getByRole('button',{name:'Erin Lee',exact:true}).isDisabled(),true,'four-person mesh includes caller');
 await picker.locator('.wf-directory-chip').filter({hasText:'Devin Wang'}).click();
 assert.equal(await picker.getByRole('button',{name:'External person',exact:true}).count(),0);
 assert.equal(await picker.getByRole('button',{name:'View Only User',exact:true}).count(),0);
 assert.ok((await actions['chat.people']({actor:actors[0],body:{staffOnly:true}})).people.some(p=>p.id===actors[5].userId),'general directory still includes permitted view-only staff');
 assert.deepEqual((await actions['chat.people']({actor:actors[5],body:{staffOnly:true,callableOnly:true}})).people,[],'a view-only caller receives no callable contacts');
 assert.throws(()=>actions['chat.people']({actor:actors[0],body:{callableOnly:'true'}}),/INVALID_REQUEST/);
 assert.deepEqual(ids,[]);
 await picker.getByRole('button',{name:'Video call',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
 await page.waitForFunction(()=>window.callStarted===true);
 const result=await db.query("select c.id,c.room_id,c.kind,c.status,array_agg(p.account_id order by p.account_id) as users from wow_voice.calls c join wow_voice.participants p on p.call_id=c.id group by c.id");
 assert.equal(result.rows.length,1);const call=result.rows[0];assert.equal(call.status,'ringing');assert.equal(call.kind,'video');
 assert.deepEqual(new Set(call.users),new Set(actors.slice(0,3).map(a=>a.userId)));assert.deepEqual(ids,[call.id]);
 const groups=await db.query("select count(*)::int as total from wow_collab.rooms where kind='group' and workspace_id=$1",[wid]);assert.equal(groups.rows[0].total,1);
 await page.evaluate(()=>app.dispose());
});

test('eligible saved call history paints before refresh and offline reopening makes no history request',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
 const p=await browser.newPage();await p.setContent('<main id="host"></main>');
 await p.addScriptTag({path:path.join(__dirname,'../modules/chat/call-directory.js')});
 await p.evaluate(()=>{
  const room={id:'room',kind:'direct',name:'Studio',peer:{id:'peer'}};
  const row={roomId:'room',id:'local',callerId:'peer',createdAt:'2026-12-01T07:00:00Z',kind:'audio',status:'missed'};
  window.historyReads=0;window.connected=true;
  window.directory=WFChatCallDirectory.create({host:document.querySelector('#host'),lang:()=>'en',allowed:()=>true,
   userId:()=>'owner',online:()=>connected,busy:()=>false,roomName:r=>r.name,addAvatar(){},currentRooms:()=>[room],
   readHistory:async()=>({history:[row]}),request:()=>{historyReads++;return new Promise(resolve=>window.resolveHistory=()=>resolve({history:[{...row,id:'fresh'}]}));}});
  directory.open();
 });
 await p.locator('[data-call-id="local"]').waitFor();
 await p.evaluate(()=>resolveHistory());await p.locator('[data-call-id="fresh"]').waitFor();
 assert.equal(await p.locator('[data-call-id="local"]').count(),0);
 await p.evaluate(()=>{directory.close();connected=false;directory.open();});
 await p.locator('[data-call-id="local"]').waitFor();assert.equal(await p.evaluate(()=>historyReads),1);
});
