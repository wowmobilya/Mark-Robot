const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
const root=path.resolve(__dirname,'..');

async function setup(t) {
  const browser=await engine.launch(engine===webkit?{headless:true}:{headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.route('https://targets.test/',r=>r.fulfill({contentType:'text/html',body:'<main id="page-chat"><div id="app"></div></main>'}));
  await page.goto('https://targets.test/');
  for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(root,file)});
  await page.evaluate(()=>{
    const me={id:crypto.randomUUID(),role:'owner'},room={id:crypto.randomUUID(),kind:'group',role:'owner',name:'Workshop',groupType:'manufacturing',productionAllowed:true};
    window.fixture={me,room,manufacturing:true,rooms:0,reads:0,prefs:{wallpaper:'plain',draft:'',readId:'2',draftRevision:'0'},writes:[],copied:[],shared:[],rows:[{id:'1',roomId:room.id,author:'Worker',authorId:me.id,text:'Original normal text',createdAt:new Date().toISOString()},
      {id:'2',roomId:room.id,author:'Worker',authorId:me.id,text:'Secret order caption',production:{available:true,lines:[]},createdAt:new Date().toISOString()}]};
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>fixture.copied.push(text)}});
    Object.defineProperty(navigator,'share',{configurable:true,value:async data=>fixture.shared.push(data)});
    window.WFChatProduction={create:h=>{fixture.stage=(ref,label)=>h.stage({ref,label});return {
      choice:()=>null,render:()=>null,permissionsChanged(){},refresh(){},unavailableLabel:()=>'Production attachment',
      validateStaged:async()=>{fixture.stageChecks=(fixture.stageChecks||0)+1;return fixture.stagedCheck||{valid:true,label:'Synthetic line'};}
    };}};
    const api={can:key=>key!=='manufacturing.view'||fixture.manufacturing,getSession:()=>({currentAccount:me,authenticated:true,userId:me.id}),async request(a,data){
      if(a==='chat.init')return {me};
      if(a==='chat.rooms'){fixture.rooms++;return {rooms:[structuredClone(room)]};}
      if(a==='chat.members')return {members:structuredClone(fixture.members||[])};
      if(a==='chat.feed'){
        if(fixture.hold)await new Promise(resolve=>fixture.unblock=resolve);
        fixture.reads++;return {messages:structuredClone(fixture.rows),prefs:structuredClone(fixture.prefs),_sync:fixture.sync};
      }
      if(a==='chat.send'){
        fixture.writes.push([a,data]);if(fixture.sendError)throw Object.assign(Error(fixture.sendError),{code:fixture.sendError,status:fixture.sendError==='NETWORK'?0:422});
        fixture.rows.push({id:String(fixture.rows.length+1),roomId:room.id,authorId:me.id,author:'Worker',text:data.text,requestId:data.requestId,
          production:data.productionRef?{available:true,lines:[]}:null,createdAt:new Date().toISOString()});
        if(data.draftRevision===fixture.prefs.draftRevision){fixture.prefs.draft='';fixture.prefs.draftRevision=String(Number(fixture.prefs.draftRevision)+1);}
        if(fixture.loseAck)throw Object.assign(Error('NETWORK'),{code:'NETWORK'});return {id:fixture.rows.at(-1).id};
      }
      if(a==='chat.draft'){
        fixture.writes.push([a,data]);if(data.draftRevision!==fixture.prefs.draftRevision)return {saved:false};
        fixture.prefs.draft=data.text;fixture.prefs.draftRevision=String(Number(fixture.prefs.draftRevision)+1);return {saved:true,draftRevision:fixture.prefs.draftRevision};
      }
      if(a==='chat.info')return {readers:[],reactions:[]};
      fixture.writes.push([a,data]);return {};
    }};
    fixture.mount=WFChat.mount({container:document.querySelector('#app'),api,lang:'en',params:{roomId:room.id}});
  });
  await page.locator('[data-msg="2"]').waitFor();
  return page;
}
const actions=async(page,id,name)=>{await page.locator('[data-msg="'+id+'"] .wf-chat-menu').click();await page.getByRole('dialog').getByRole('button',{name,exact:true}).click();};
async function poll(page,fn){
  const count=await page.evaluate(()=>fixture.reads);
  await page.evaluate(fn);
  await page.evaluate(()=>dispatchEvent(new Event('online')));
  await page.waitForFunction(n=>fixture.reads>n,count);
}

test('posted production replies never quote captions and lose their target when authorization or the source changes',async t=>{
  const p=await setup(t),quote=p.locator('.wf-chat-draft-info');
  await actions(p,'2','Reply');
  assert.doesNotMatch(await quote.innerText(),/Secret order caption/);
  assert.match(await quote.innerText(),/Attachment/i);
  await poll(p,()=>{fixture.rows[1]={...fixture.rows[1],text:'',production:{available:false}};});
  assert.doesNotMatch(await quote.innerText(),/reply/i);
  await poll(p,()=>{fixture.rows[1]={...fixture.rows[1],text:'Refreshed caption',production:{available:true,lines:[]}};});
  await actions(p,'2','Reply');
  await p.evaluate(()=>{fixture.manufacturing=false;fixture.room.productionAllowed=false;fixture.hold=true;dispatchEvent(new Event('online'));});
  await p.waitForFunction(()=>!!fixture.unblock);
  assert.doesNotMatch(await p.locator('#app').innerText(),/Refreshed caption/);
  assert.doesNotMatch(await quote.innerText(),/reply/i);
  await p.evaluate(()=>{fixture.hold=false;fixture.unblock();});
});

test('selection, context actions and edit mode follow refreshed ordinary messages', async t=>{
  const p=await setup(t),draft=p.locator('.wf-chat-composer textarea'),quote=p.locator('.wf-chat-draft-info');
  await actions(p,'1','Select');
  await poll(p,()=>{fixture.rows[0].text='Updated ordinary text';});
  await p.locator('.wf-chat-selection').getByRole('button',{name:'Copy',exact:true}).click();
  assert.deepEqual(await p.evaluate(()=>fixture.copied),['Worker — Updated ordinary text']);
  await draft.fill('My unsent draft');
  await actions(p,'1','Edit');
  await poll(p,()=>{fixture.rows[0].text='Other device edit';fixture.rows[0].editedAt=new Date().toISOString();});
  assert.equal(await draft.inputValue(),'My unsent draft');
  assert.doesNotMatch(await quote.innerText(),/Edit/);
  await actions(p,'1','Reply');
  await p.locator('[data-msg="1"] .wf-chat-menu').click();
  await p.getByRole('dialog').getByRole('button',{name:'Share',exact:true}).evaluate(b=>window.oldShare=b);
  await poll(p,()=>{fixture.rows.shift();});
  await p.waitForFunction(()=>!document.querySelector('dialog[open]'));
  assert.equal(await p.locator('.wf-chat-selection').innerText(),'');
  assert.doesNotMatch(await quote.innerText(),/Reply|Other device edit/i);
  await p.evaluate(()=>window.oldShare.click());
  assert.deepEqual(await p.evaluate(()=>fixture.shared),[]);
});

test('local expiry removes reply, selection and open forward confirmation while refresh is blocked',async t=>{
  const p=await setup(t),quote=p.locator('.wf-chat-draft-info');
  await poll(p,()=>{fixture.rows[0].expiresAt=new Date(Date.now()+1800).toISOString();});
  await actions(p,'1','Reply');
  await actions(p,'1','Select');
  await p.locator('.wf-chat-selection').getByRole('button',{name:'Forward',exact:true}).click();
  await p.getByRole('dialog').getByRole('button',{name:'Forward',exact:true}).evaluate(b=>window.oldForward=b);
  await p.waitForFunction(()=>!document.querySelector('[data-msg="1"]'));
  assert.doesNotMatch(await quote.innerText(),/Reply|Original normal text/);
  assert.equal(await p.locator('.wf-chat-selection').innerText(),'');
  assert.equal(await p.locator('dialog[open]').count(),0);
  await p.evaluate(()=>window.oldForward.click());
  assert.equal(await p.evaluate(()=>fixture.writes.filter(([a])=>a==='chat.forward').length),0);
});

test('a lost production receipt clears the acknowledged order and preserves the newer unsent caption',async t=>{
  const p=await setup(t),draft=p.locator('.wf-chat-composer textarea'),send=p.getByRole('button',{name:'Send',exact:true});
  await p.evaluate(()=>{fixture.loseAck=true;fixture.stage({invoiceId:1,ticketId:'synthetic-ticket'},'Synthetic line');});
  await draft.fill('Original caption');await send.click();
  await draft.fill('New unrelated thought');
  await send.click();
  assert.equal(await p.evaluate(()=>fixture.writes.filter(([a])=>a==='chat.send').length),1);
  await poll(p,()=>{fixture.loseAck=false;});
  assert.equal(await draft.inputValue(),'New unrelated thought');
  assert.doesNotMatch(await p.locator('.wf-chat-draft-info').innerText(),/Synthetic line/);
  await send.click();
  assert.equal(await p.evaluate(()=>fixture.writes.filter(([a])=>a==='chat.send').length),1);
  await p.getByRole('button',{name:'Use as regular message',exact:true}).click();
  await send.click();
  const posts=await p.evaluate(()=>fixture.writes.filter(([a])=>a==='chat.send').map(([,data])=>data));
  assert.equal(posts.length,2);assert.equal(posts[1].productionRef,undefined);assert.equal(posts[1].text,'New unrelated thought');
});

test('a preserved remote draft is restored after send and dirty conflicts offer both recovery choices',async t=>{
  const p=await setup(t),draft=p.locator('.wf-chat-composer textarea');
  await draft.fill('Send this line');
  await p.evaluate(()=>{fixture.prefs.draft='Draft on second device';fixture.prefs.draftRevision='8';});
  await p.getByRole('button',{name:'Send',exact:true}).click();
  await p.waitForFunction(()=>document.querySelector('.wf-chat-composer textarea').value==='Draft on second device',{},{timeout:2000});
  await draft.fill('My newer local draft');
  await p.evaluate(()=>{fixture.prefs.draft='Remote retained';fixture.prefs.draftRevision='9';});
  const keep=p.getByRole('button',{name:'Keep my draft',exact:true});
  await keep.waitFor({timeout:2500});
  assert.equal(await draft.inputValue(),'My newer local draft');assert.equal(await p.evaluate(()=>fixture.prefs.draft),'Remote retained');
  await keep.click();await p.waitForFunction(()=>fixture.prefs.draft==='My newer local draft');
  await draft.fill('Temporary edit');
  await p.evaluate(()=>{fixture.prefs.draft='Choose this revision';fixture.prefs.draftRevision='12';});
  await p.getByRole('button',{name:'Use newer draft',exact:true}).click({timeout:2500});
  assert.equal(await draft.inputValue(),'Choose this revision');
});

test('mentions preserve the exact picked account and handle, including internal at signs, and exclude management-only members',async t=>{
  const p=await setup(t),draft=p.locator('.wf-chat-composer textarea');
  const id=await p.evaluate(()=>{
    const id=crypto.randomUUID();fixture.members=[{id,username:'ana@shop',name:'Fixture maker',state:'active',role:'member'},
      {id:crypto.randomUUID(),name:'Disabled colleague',state:'active',role:'member',eligible:false}];return id;
  });
  await p.locator('.wf-chat-attachments>summary').click();await p.getByRole('button',{name:'Mention a member'}).click();
  const dialog=p.getByRole('dialog');assert.equal(await dialog.getByText('Disabled colleague').count(),0);
  await dialog.getByRole('button',{name:/Fixture maker/}).click();
  assert.equal(await draft.inputValue(),'@ana@shop ');
  await draft.fill('@ana@shop please check');
  await p.waitForFunction(()=>fixture.writes.some(([a,p])=>a==='chat.draft'&&p.text==='@ana@shop please check'));
  await p.getByRole('button',{name:'Send',exact:true}).click();
  const pairs=await p.evaluate(()=>fixture.writes.filter(([a])=>a==='chat.send'||a==='chat.draft').map(([,p])=>p.mentionTargets));
  assert.ok(pairs.length>=2&&pairs.every(p=>JSON.stringify(p)===JSON.stringify([{id,username:'ana@shop'}])));
  await draft.fill('Contact test@ana@shop');assert.equal(await p.locator('.wf-chat-mentions button').count(),0);
  await p.locator('.wf-chat-head details>summary').click();
  await p.locator('.wf-chat-head').getByRole('button',{name:'Members',exact:true}).click();
  const row=dialog.locator('.wf-chat-person').filter({hasText:'Disabled colleague'});
  assert.doesNotMatch(await row.innerText(),/undefined/);
  assert.deepEqual(await row.locator('option').allTextContents(),['⋯','Remove member','Ban']);
});

test('an offline or newly invalid staged source conceals its label and preserves the independently typed draft',async t=>{
  const p=await setup(t),draft=p.locator('.wf-chat-composer textarea'),panel=p.locator('.wf-chat-draft-info');
  await p.evaluate(()=>fixture.stage({invoiceId:1,ticketId:'fixture-id'},'Private order reference'));
  await draft.fill('Independent draft text');
  await p.evaluate(()=>{dispatchEvent(new Event('offline'));});
  assert.doesNotMatch(await panel.innerText(),/Private order reference/);
  assert.match(await panel.innerText(),/Production attachment/);
  await poll(p,()=>{fixture.sync={source:'device',stale:false,cachedAt:new Date().toISOString()};fixture.stagedCheck={valid:true,label:'Server-verified label'};});
  await panel.getByText('Server-verified label',{exact:true}).waitFor();
  await poll(p,()=>{fixture.stagedCheck={valid:false};});
  assert.doesNotMatch(await panel.innerText(),/Private order reference/);
  assert.equal(await draft.inputValue(),'Independent draft text');
  await p.getByRole('button',{name:'Send',exact:true}).click();
  assert.equal(await p.evaluate(()=>fixture.writes.filter(([a])=>a==='chat.send').length),0);
  await panel.getByRole('button',{name:'Remove order',exact:true}).click();
  await p.getByRole('button',{name:'Send',exact:true}).click();
  const messages=await p.evaluate(()=>fixture.writes.filter(([a])=>a==='chat.send').map(([,b])=>b));
  assert.equal(messages.length,1);assert.equal(messages[0].text,'Independent draft text');assert.equal(messages[0].productionRef,undefined);
});

test('deleting the only picked handle leaves an ordinary draft and message accepted by the Edge',async t=>{
  const p=await setup(t),draft=p.locator('.wf-chat-composer textarea');
  await p.evaluate(()=>{fixture.members=[{id:crypto.randomUUID(),username:'fixture',name:'Pick then remove',state:'active',role:'member'}];});
  await p.locator('.wf-chat-attachments>summary').click();
  await p.getByRole('button',{name:'Mention a member'}).click();
  await p.getByRole('dialog').getByRole('button',{name:/Pick then remove/}).click();
  await draft.fill('Plain replacement');
  await p.waitForFunction(()=>fixture.writes.some(([a,b])=>a==='chat.draft'&&b.text==='Plain replacement'));
  await p.getByRole('button',{name:'Send',exact:true}).click();
  const captured=await p.evaluate(()=>fixture.writes.filter(([a,b])=>['chat.draft','chat.send'].includes(a)&&b.text==='Plain replacement'));
  const {createChatActions}=await import('../supabase/functions/wow-cloud/modules/chat.mjs');
  const {randomUUID}=require('node:crypto'),actor={userId:randomUUID(),sessionId:randomUUID()};
  const normalized=[],edge=createChatActions({moduleRpc:async(fn,a,b)=>{normalized.push([a,b]);return {};},storage:{}});
  for(const [action,body] of captured)await edge[action]({actor,body});
  assert.deepEqual(normalized.map(([action])=>action),['draft','send']);
  for(const [,body] of captured){assert.equal(Object.hasOwn(body,'mentionIds'),false);assert.equal(Object.hasOwn(body,'mentionTargets'),false);}
});

test('rights changes and send failures scrub the staged order label immediately, even with a blocked refresh',async t=>{
  const p=await setup(t),draft=p.locator('.wf-chat-composer textarea'),send=p.getByRole('button',{name:'Send',exact:true}),panel=p.locator('.wf-chat-draft-info');
  await p.evaluate(()=>{fixture.stage({invoiceId:1,ticketId:'ticket'},'Sensitive model label');fixture.sendError='NETWORK';});
  await draft.fill('Sensitive caption');await send.click();
  assert.doesNotMatch(await panel.innerText(),/Sensitive model label/);
  await p.evaluate(()=>fixture.sendError='INVALID_PRODUCTION_UNAVAILABLE');await send.click();
  assert.equal(await draft.inputValue(),'Sensitive caption');
  await panel.getByRole('button',{name:'Remove order',exact:true}).waitFor({timeout:1000});
  const requests=await p.evaluate(()=>fixture.writes.filter(([a])=>a==='chat.send'));
  assert.equal(requests.length,2);assert.equal(requests[0][1].requestId,requests[1][1].requestId);
  await p.evaluate(()=>{fixture.stage({invoiceId:2,ticketId:'ticket-new'},'Another sensitive model');fixture.manufacturing=false;fixture.hold=true;dispatchEvent(new Event('wf-account-access-change'));});
  assert.doesNotMatch(await panel.textContent(),/Another sensitive model/);
  await send.click();assert.equal(await p.evaluate(()=>fixture.writes.filter(([a])=>a==='chat.send').length),2);
});

test('a production caption stays out of ordinary draft autosave and room-exit writes, and returns with an explicitly blocked order',async t=>{
  const p=await setup(t),draft=p.locator('.wf-chat-composer textarea');
  await poll(p,()=>{fixture.prefs.draft='Earlier independent draft';fixture.prefs.draftRevision='4';});
  await p.evaluate(()=>fixture.stage({invoiceId:3,ticketId:'private-order'},'Do not persist this model'));
  await draft.fill('Caption for manufacturing only');
  await p.waitForTimeout(700);
  await p.locator('.wf-chat-head .wf-chat-back').click();
  assert.equal(await p.evaluate(()=>fixture.writes.some(([a])=>a==='chat.draft')),false);
  assert.equal(await p.evaluate(()=>fixture.prefs.draft),'Earlier independent draft');
  await p.locator('.wf-chat-rooms .wf-chat-room').first().click();
  await p.waitForFunction(()=>!!document.querySelector('[data-msg="1"]'));
  assert.equal(await draft.inputValue(),'Caption for manufacturing only');
  const info=p.locator('.wf-chat-draft-info');
  await info.getByRole('button',{name:'Remove order',exact:true}).waitFor();
  assert.doesNotMatch(await info.textContent(),/Do not persist this model/);
  await p.locator('[data-msg="1"] .wf-chat-menu').click();
  assert.equal(await p.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).count(),0);
  await p.getByRole('dialog').getByRole('button',{name:'Close'}).click();
  await p.locator('.wf-chat-attachments>summary').click();
  assert.equal(await p.locator('.wf-chat-attachments').getByRole('button',{name:'My files',exact:true}).count(),0);
  await p.locator('.wf-chat-attachments>summary').click();
  await p.locator('.wf-chat-composer input[type=file]').setInputFiles({name:'fixture.txt',mimeType:'text/plain',buffer:Buffer.from('test')});
  assert.equal(await info.getByRole('button',{name:'Remove order',exact:true}).count(),1);
  await p.getByRole('button',{name:'Send',exact:true}).click();
  assert.equal(await p.evaluate(()=>fixture.writes.filter(([a])=>a==='chat.send').length),0);
});

test('long-press a file then select other messages without opening the file or replacing timeline nodes',async t=>{
  const p=await setup(t);
  await poll(p,()=>{fixture.rows[1]={...fixture.rows[1],production:null,text:'',asset:{id:crypto.randomUUID(),name:'order.pdf',kind:'pdf',bytes:456}};});
  const pdf=p.locator('[data-msg="2"] .wf-chat-file');
  await pdf.evaluate(node=>{window.originalFileNode=node;});
  const touch={pointerType:'touch',pointerId:9,button:0,isPrimary:true,clientX:70,clientY:80};
  await pdf.dispatchEvent('pointerdown',touch);
  await p.waitForFunction(()=>document.querySelector('[data-msg="2"].chosen'));
  await pdf.dispatchEvent('pointerup',touch);await pdf.dispatchEvent('click');
  assert.equal(await p.locator('dialog[open]').count(),0);
  const line=p.locator('[data-msg="1"] .wf-chat-bubble p');await line.click();
  assert.equal(await p.locator('.wf-chat-line.chosen').count(),2);
  await pdf.click();assert.equal(await p.locator('.wf-chat-line.chosen').count(),1);
  assert.ok(await pdf.evaluate(el=>el===window.originalFileNode));assert.equal(await p.locator('dialog[open]').count(),0);
  await p.locator('.wf-chat-selection').getByRole('button',{name:'Cancel'}).click();
  await pdf.click();await p.getByRole('dialog').waitFor();
});

test('floating latest button moves to bottom and hides with reduced motion',async t=>{
  const p=await setup(t);await p.emulateMedia({reducedMotion:'reduce'});
  await p.addStyleTag({content:'.wf-chat-feed{height:100px;overflow:auto}.wf-chat-line{min-height:200px}'});
  const feed=p.locator('.wf-chat-feed'),jump=p.locator('.wf-chat-latest');
  await feed.evaluate(el=>{el.scrollTop=0;el.dispatchEvent(new Event('scroll'));});
  await jump.waitFor();assert.equal(await jump.getAttribute('aria-label'),'Latest');
  await jump.click();await jump.waitFor({state:'hidden'});
  assert.ok(await feed.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop<2));
});
