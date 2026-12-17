'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const repo=path.resolve(__dirname,'..'),useWebkit=process.env.BROWSER_ENGINE==='webkit';
test('production picker stages a line or complete order, renders live work, and preserves explicit send after failure',async()=>{
 const browser=await (useWebkit?webkit:chromium).launch(useWebkit?{headless:true}:{headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 try{
  for(const [width,height,lang] of [[360,720,'ar'],[1120,800,'en']]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:width<500});
   await page.route('https://company.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width"><main id="chat"></main>'}));
   await page.goto('https://company.test/');
   for(const file of ['modules/files/styles.css','modules/chat/styles.css','modules/chat/production.css'])await page.addStyleTag({path:path.join(repo,file)});
   for(const file of ['modules/files/core.js','modules/chat/core.js','modules/chat/production.js','modules/chat/workspace.js'])await page.addScriptTag({path:path.join(repo,file)});
   await page.evaluate(lang=>{
    document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
    const me={id:crypto.randomUUID(),name:'Test worker',owner:true},room={id:crypto.randomUUID(),name:'Workshop',kind:'group',role:'owner',unread:0,groupType:'manufacturing',productionAllowed:true};
    window.fixture={sent:[],errors:[],lines:[{id:'line-1',model:'Oak desk',qty:2,status:'completed'},{id:'line-2',model:'Beech shelf',qty:1,status:'in_progress'},{id:'line-3',model:'Chair',qty:4,status:'pending'}],room};
    const ref={invoiceId:7,ticketId:'original-ticket'};
    const project=(id,ids=false)=>({available:true,number:'W-78',scope:id?'line':'order',lines:fixture.lines.filter(l=>!id||l.id===id).map(({id,...line})=>ids?{id,...line}:line)});
    const api={can:()=>true,notify:s=>fixture.errors.push(s),getSession:()=>({currentAccount:me}),request:async(action,p)=>{
     switch(action){
      case 'chat.init':return {me};
      case 'chat.rooms':return {rooms:[{...room}]};
      case 'chat.members':return {members:[]};
      case 'chat.feed':return {messages:[{id:'1',authorId:me.id,roomId:room.id,author:'Test worker',createdAt:'2026-01-01T00:00:00Z',text:'',production:room.productionAllowed&&!fixture.archived?project(null):{available:false}}],prefs:{readId:'1',draftRevision:'0'},readByPeer:'0'};
      case 'chat.production.orders':return {orders:fixture.archived||p.query&&!('W-78'.includes(p.query))?[]:[{number:'W-78',ref}],more:false};
      case 'chat.production.order':if(fixture.offline)throw Object.assign(Error('NETWORK'),{code:'NETWORK'});if(fixture.wait)await new Promise(resolve=>fixture.resolve=resolve);if(fixture.archived)throw Object.assign(Error('INVALID_PRODUCTION_UNAVAILABLE'),{code:'INVALID_PRODUCTION_UNAVAILABLE'});return project(p.ref.lineId,true);
      case 'chat.send':fixture.sent.push(p);if(fixture.offline)throw Object.assign(Error('NETWORK'),{code:'NETWORK'});return {id:'2'};
      case 'chat.draft':return {saved:true,draftRevision:'1'};
      default:return {};
     }
    }};
    fixture.mount=WFChat.mount({container:document.querySelector('#chat'),api,lang,params:{roomId:room.id}});
   },lang);
   const groupSettings=await page.evaluate(()=>{
    const me={owner:true},body=document.createElement('div');
    const config=WFChatProduction.create({api:{can:()=>true},lang:()=>document.documentElement.lang,me:()=>me,el:WFFileCore.el});
    const read=config.configureGroup(body,null);body.querySelector('select').value='manufacturing';const purpose=read();
    me.owner=false;const hidden=document.createElement('div');const denied=config.configureGroup(hidden,null)();
    config.dispose();return {purpose,denied,controls:hidden.childElementCount};
   });
   assert.deepEqual(groupSettings,{purpose:{groupType:'manufacturing'},denied:{},controls:0});
   const card=page.locator('.wf-production-card'),menu=page.locator('.wf-chat-attachments>summary'),label=lang==='ar'?'طلب تصنيع':'Production order';
   await card.getByText('Oak desk').waitFor();
   await card.getByRole('combobox').selectOption('pending');assert.equal(await card.locator('tbody tr').count(),1);assert.match(await card.locator('tbody').innerText(),/Chair/);
   await page.evaluate(()=>{fixture.lines[2].status='completed';dispatchEvent(new Event('online'));});
   await page.waitForFunction(()=>document.querySelector('.wf-production-card select')?.value==='pending'&&!document.querySelector('.wf-production-card tbody')?.textContent.includes('Chair'));
   await card.getByRole('combobox').selectOption('all');assert.equal(await card.locator('tbody tr').count(),3);
   const open=async()=>{await menu.click();await page.getByRole('button',{name:label,exact:true}).click();};
   await open();
   const dlg=page.getByRole('dialog');await dlg.getByRole('button',{name:'W-78',exact:true}).click();
   await dlg.getByRole('combobox').selectOption('in_progress');
   await dlg.getByRole('row',{name:/Beech shelf/}).getByRole('button').click();
   const draftInfo=page.locator('.wf-chat-draft-info');await draftInfo.getByText(/Beech shelf/).waitFor();
   assert.equal(await page.evaluate(()=>fixture.sent.length),0);
   await page.locator('.wf-chat-composer textarea').fill('Workshop question');
   await page.evaluate(()=>fixture.offline=true);await page.locator('.wf-chat-trailing-tools .wf-collab-primary').click();
   await page.waitForFunction(()=>fixture.sent.length===1&&fixture.errors.length>0);
   assert.match(await page.evaluate(()=>fixture.errors.at(-1)),lang==='ar'?/مسودتك/:/Your draft/);
   assert.equal(await page.locator('.wf-chat-composer textarea').inputValue(),'Workshop question');
   const hiddenDraft=await draftInfo.innerText();assert.doesNotMatch(hiddenDraft,/W-78|Beech shelf/);assert.match(hiddenDraft,lang==='ar'?/غير متاحة/:/unavailable/i);
   await page.evaluate(()=>fixture.offline=false);await page.locator('.wf-chat-trailing-tools .wf-collab-primary').click();
   await page.waitForFunction(()=>fixture.sent.length===2&&document.querySelector('.wf-chat-composer textarea').value==='');
   const sent=await page.evaluate(()=>fixture.sent);assert.equal(sent[0].requestId,sent[1].requestId);assert.deepEqual(sent[1].productionRef,{invoiceId:7,ticketId:'original-ticket',lineId:'line-2'});
   assert.doesNotMatch(JSON.stringify(sent),/Beech shelf|Workshop question.*unitPrice/);
   await open();await dlg.getByRole('button',{name:'W-78',exact:true}).click();
   const order=dlg.getByRole('button',{name:lang==='ar'?'إرفاق الطلب كامل':'Attach whole order',exact:true});
   assert(await dlg.evaluate(d=>d.scrollWidth<=d.clientWidth+1));await order.click();
   await page.locator('.wf-chat-trailing-tools .wf-collab-primary').click();await page.waitForFunction(()=>fixture.sent.length===3);
   assert.deepEqual(await page.evaluate(()=>fixture.sent[2].productionRef),{invoiceId:7,ticketId:'original-ticket'});
   await open();await dlg.getByRole('button',{name:'W-78',exact:true}).click();await dlg.getByText('Oak desk',{exact:true}).waitFor();
   await page.evaluate(()=>{fixture.archived=true;dispatchEvent(new Event('online'));});
   await page.waitForFunction(()=>document.querySelector('dialog[open]')&&!document.querySelector('dialog[open]').textContent.includes('W-78'));
   assert.doesNotMatch(await dlg.innerText(),/Oak desk|Beech shelf/);
   await page.keyboard.press('Escape');await page.evaluate(()=>{fixture.archived=false;dispatchEvent(new Event('online'));});
   await open();await page.evaluate(()=>fixture.wait=true);await dlg.getByRole('button',{name:'W-78',exact:true}).click();
   await page.waitForFunction(()=>!!fixture.resolve);await page.evaluate(()=>{fixture.room.productionAllowed=false;dispatchEvent(new Event('online'));});
   await page.waitForFunction(()=>!document.querySelector('dialog[open]'));await page.evaluate(()=>fixture.resolve());
   await page.waitForFunction(()=>!document.querySelector('.wf-production-card')?.textContent.includes('Oak desk'));
   assert.equal(await page.evaluate(()=>fixture.sent.length),3);
   await page.evaluate(()=>fixture.mount.dispose());assert.equal(await page.locator('.wf-production-card,dialog[open]').count(),0);await page.close();
  }
 }finally{await browser.close();}
});

test('an open order revalidates source changes, scrubs the picker offline, and rechecks a line at insertion',async t=>{
 const browser=await (useWebkit?webkit:chromium).launch(useWebkit?{headless:true}:{headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:360,height:720}});page.setDefaultTimeout(4000);
 await page.goto('about:blank');await page.setContent('<main></main>');
 for(const file of ['modules/files/core.js','modules/chat/production.js'])await page.addScriptTag({path:path.join(repo,file)});
 await page.evaluate(()=>{
  const C=WFFileCore,host=document.querySelector('main'),r={id:'room',kind:'group',productionAllowed:true};
  window.ref={invoiceId:'7',ticketId:'T'};window.source={available:true,number:'ORDER-SENTINEL',lines:[{id:'L',model:'MODEL-SENTINEL',qty:1,status:'pending'}]};window.staged=[];
  const api={can:()=>true,async request(action,p){
    if(action==='chat.production.orders')return {orders:source.available?[{number:source.number,ref}]:[],more:false};
    if(window.fail==='network')throw Object.assign(Error('NETWORK'),{code:'NETWORK'});
    if(!source.available)throw Object.assign(Error('INVALID_PRODUCTION_UNAVAILABLE'),{code:'INVALID_PRODUCTION_UNAVAILABLE'});
    return structuredClone({...source,scope:p.ref.lineId?'line':'order'});
  }};
  const ui=C.surface(host,api,()=> 'en',{close:['Close']});
  window.controller=WFChatProduction.create({room:()=>r,roomNow:id=>r.id===id,lang:()=> 'en',me:()=>({owner:true}),api,el:C.el,act:C.button,dialog:ui.dialog,stage:d=>staged.push(d)});
  host.append(controller.choice(r));
 });
 const open=page.getByRole('button',{name:'Production order'}),d=page.getByRole('dialog');
 await open.click();await d.getByRole('button',{name:'ORDER-SENTINEL'}).click();await d.getByRole('row',{name:/MODEL-SENTINEL/}).waitFor();
 await page.evaluate(()=>{source.lines[0].status='completed';return controller.refresh({online:true});});
 assert.match(await d.locator('tbody').innerText(),/Completed/);
 await page.evaluate(()=>{source.available=false;return controller.refresh({online:true});});
 assert.doesNotMatch(await d.innerText(),/MODEL-SENTINEL|ORDER-SENTINEL/);
 assert.deepEqual(await page.evaluate(()=>controller.validateStaged('room',{ref})),{valid:false});
 await page.evaluate(()=>{window.fail='network';return controller.refresh({online:false});});
 assert.deepEqual(await page.evaluate(()=>controller.validateStaged('room',{ref})),{unknown:true});
 await page.keyboard.press('Escape');await page.evaluate(()=>{window.fail='';source.available=true;});
 await open.click();await d.getByRole('button',{name:'ORDER-SENTINEL'}).click();await d.getByRole('row',{name:/MODEL-SENTINEL/}).waitFor();
 await page.evaluate(()=>source.available=false);await d.getByRole('row',{name:/MODEL-SENTINEL/}).getByRole('button').click();
 await d.getByText('Production details unavailable.').waitFor();
 assert.deepEqual(await page.evaluate(()=>staged),[]);await page.evaluate(()=>controller.dispose());
});

test('model selection is local, exact totals span pages, authorized photos expand and revoke, ambiguous matches stay blank',async t=>{
 const browser=await (useWebkit?webkit:chromium).launch(useWebkit?{}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:320,height:710},hasTouch:true,reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<html lang="ar" dir="rtl"><body><main id="page-chat" class="active"><div class="wf-chat"><div class="wf-chat-line own"><article class="wf-chat-bubble"></article></div></div></main></body></html>');
 for(const file of ['modules/files/styles.css','modules/chat/styles.css','modules/chat/production.css'])await page.addStyleTag({path:path.join(repo,file)});
 await page.addStyleTag({content:':root{--card:white;--text:#203349;--text2:#465669;--brand-primary:#116b66;--border:#dde3ea}body{margin:10px;font-family:Arial}'});
 for(const file of ['modules/files/core.js','modules/chat/production.js'])await page.addScriptTag({path:path.join(repo,file)});
 await page.evaluate(()=>{
   const C=WFFileCore,r={id:'room',productionAllowed:true},host=document.querySelector('article');
   const src=document.createElement('canvas');src.width=32;src.height=24;
   const ctx=src.getContext('2d');ctx.fillStyle='teal';ctx.fillRect(0,0,32,24);
   window.sent=[];window.revoked=[];window.seen=[];
   const revoke=URL.revokeObjectURL.bind(URL);URL.revokeObjectURL=u=>{revoked.push(u);revoke(u);};
   const lines=Array.from({length:7},(_,i)=>({model:'W50'+i,qty:i+1,status:i===0?'pending':'in_progress'}));
   window.message={id:'9',roomId:'room',production:{available:true,scope:'order',number:'a5000',lines}};
   const api={can:()=>true,request:(...args)=>sent.push(args)};
   const proforma=async(action,payload)=>{
     seen.push([action,payload]);
     if(action==='list')return {more:false,orders:[{id:7,number:'a5000'}]};
     if(action==='detail')return {id:7,number:'a5000',lines:[...lines,lines[1]].map((l,i)=>({
       name:l.model,qty:l.qty,key:'key-'+i,hasPhoto:true,mediaVersion:'a'.repeat(64),priceUSD:7654321,dimensions:'130 × 85 × 42',color:'Walnut'
     }))};
     if(action==='photo'){
       if(payload.key==='key-2')await new Promise(resolve=>window.finish=resolve);
       if(payload.key==='key-3')throw Error('ACCESS_DENIED');
       const image=URL.createObjectURL(await new Promise(resolve=>src.toBlob(resolve)));
       if(payload.key==='key-2')window.late=image;
       return {image};
     }
     throw Error('unexpected');
   };
   window.controller=WFChatProduction.create({room:()=>r,roomNow:id=>id===r.id,lang:()=>'ar',me:()=>({owner:true}),api,el:C.el,act:C.button,proforma});
   host.append(controller.render(message));
 });
 const card=page.locator('.wf-production-card'),rows=card.locator('.wf-prod-model-button');
 await card.locator('.wf-prod-photo img').first().waitFor();
 await card.locator('.wf-prod-photo').first().tap();
 assert.equal(await card.locator('.wf-prod-photo.is-large').count(),1);
 await page.keyboard.press('Escape');
 assert.equal(await card.locator('.wf-prod-photo.is-large').count(),0);
 assert.equal(await rows.count(),3);
 const mode=card.locator('.wf-prod-mode'),height=await card.evaluate(c=>c.clientHeight);
 await mode.tap();await card.getByText('Walnut',{exact:true}).first().waitFor();
 assert.match(await rows.first().innerText(),/130 × 85 × 42/);
 assert.doesNotMatch(await rows.nth(1).innerText(),/Walnut/);
 await mode.tap();assert.equal(await card.evaluate(c=>c.clientHeight),height);
 await page.waitForFunction(()=>!!window.finish);
 assert(!(await page.evaluate(()=>seen.some(([,p])=>p.key==='key-1'))));
 assert.doesNotMatch(await card.innerHTML(),/7654321|key-[0-9]/);
 await rows.first().tap();await card.locator('.wf-prod-next').tap();await rows.nth(1).tap();
 const tray=card.locator('.wf-prod-selection');
 assert.match(await tray.innerText(),/٦|6/);
 await tray.locator('button').first().tap();assert.equal(await rows.count(),2);
 assert.deepEqual(await card.locator('.wf-prod-model').allTextContents(),['W500','W504']);
 await tray.locator('button').last().tap();
 await card.getByRole('searchbox').fill('w506');assert.equal(await rows.count(),1);
 assert.equal(await card.locator('.wf-prod-model').textContent(),'W506');
 assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await page.evaluate(()=>{finish();dispatchEvent(new Event('offline'));});
 await page.waitForFunction(()=>window.late&&revoked.includes(late));
 assert.equal(await card.locator('img').count(),0);
 assert.deepEqual(await page.evaluate(()=>sent),[]);
 await page.evaluate(()=>controller.dispose());assert.deepEqual(errors,[]);
});
