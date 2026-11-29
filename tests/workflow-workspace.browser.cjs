'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright'),root=path.resolve(__dirname,'..');
const scripts=['workflow-core.js','workflow-materials-core.js','workflow-copy.js','workflow-editor.js','workflow-operations-ui.js','workflow-workspace.js'];
async function fixture(t,{worker=false,lang='en',width=1024,touch=false,entry='/'}={}){
 const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium,browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width,height:850},hasTouch:touch,reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await page.route('**/*',route=>{const url=new URL(route.request().url()),file=url.pathname.slice(1);if(scripts.includes(file)||file==='workflow-workspace.css'||file==='assets/mark-face.svg')return route.fulfill({path:path.join(root,file)});
   if(file&&file!==entry.slice(1))return route.abort();return route.fulfill({contentType:'text/html',body:'<!DOCTYPE html><html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'" data-wf-account-state="ready"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/workflow-workspace.css"></head><body style="margin:0"><main id="fixture"></main>'+scripts.map(s=>'<script src="/'+s+'"></script>').join('')+'<script>window.workspace=WFFlowWorkspace.mount(document.querySelector("#fixture"));</script></body></html>'});});
 await page.addInitScript(({worker})=>{
   window.actor=worker?'worker':'owner';window.tenant='fixture-one';window.calls=[];window.defs=[];window.receipts=new Map();window.recipes=[];window.runRows=[];window.inboxRows=[];window.departments=[];window.deptRev=0;window.soundContexts=0;window.pendingGuard=null;window.pauseAction='';window.forceConflict=false;
   window.AudioContext=class{constructor(){window.soundContexts++;this.state='running';this.currentTime=0;}createOscillator(){return {frequency:{},connect(){},start(){},stop(){}};}createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}close(){return Promise.resolve();}};
   const acc=()=>({id:window.actor,name:'Fixture owner',role:window.actor==='owner'?'owner':'sales',status:'active',sessionVersion:1,permissions:[]});
   window.WFAccountAccess={isRemote:()=>true,service:{getSnapshot:()=>({configured:true,currentAccount:acc()})}};
   window.WFOperations={state:()=>({products:[{id:7,name:'Panel model',costing:{}}]})};
   window.WFCloud={getSnapshot:()=>({authenticated:true,workspaceId:window.tenant,userId:window.actor,role:acc().role,sessionVersion:1,currentAccount:acc(),authGeneration:1}),request:async(action,payload={},options={})=>{
     if(action===window.pauseAction)await new Promise(resolve=>{window.pendingGuard=resolve;});
     options.assertAuthorized?.();const a=action.replace(/^workflow\./,'');const owner=window.actor==='owner';window.calls.push({a,p:structuredClone(payload)});
     if(a==='status')return {workspaceId:window.tenant,canDesign:owner,canStart:owner,canViewRuns:owner,canViewMaterials:owner,canViewInbox:true,canEditTasks:owner,accounts:owner?[{id:'owner',name:'Fixture owner',role:'owner'},{id:'worker',name:'Fixture worker',role:'sales'}]:[],departments:structuredClone(departments),departmentRevision:window.deptRev,channels:{inApp:true,email:false,whatsapp:false,phone:false,push:false},backgroundConfigured:false};
     if(!owner&&a!=='inbox')throw Error('ACCESS_DENIED');
     if(a==='definitions')return {items:structuredClone(defs)};if(a==='recipes')return {items:structuredClone(recipes),catalog:[{id:'M-7',label:'Birch panel',unit:'m²'}]};
     if(a==='runs')return {items:structuredClone(runRows),hasMore:false};if(a==='inbox')return {items:owner?structuredClone(inboxRows):[{id:'task-a',label:'Inspect sample',title:'Worker task',state:'open',revision:1}],hasMore:false};
     if(a==='run')return {run:{...runRows.find(r=>r.id===payload.id),path:[],history:[]},materials:{requirements:[],unresolved:[{code:'MISSING_RECIPE',lineId:'unmapped'}],availability:'unknown'}};
     if(a==='materials')return {totals:[{catalogId:'M-7',label:'Birch panel',unit:'m²',quantity:'0.125001',sources:[]}],unresolved:[{code:'MISSING_RECIPE',lineId:'unmapped'}],availability:'unknown'};
     if(a==='source.preview')return {sourceKind:payload.sourceKind,sourceId:payload.sourceId,sourceRevision:3,lines:[{lineId:'captured',productId:7,variantKey:'base',label:'Panel model',quantity:'2',unit:'pc'}]};
     if(window.forceConflict)throw Object.assign(Error('CONFLICT'),{code:'CONFLICT'});
     if(!payload.requestId)throw Error('MISSING_REQUEST_ID');
     if(a==='departments.save'){window.deptRev++;window.departments=structuredClone(payload.departments);return {revision:deptRev};}
     if(a==='definition.save'){let d=defs.find(r=>r.id===payload.id);if(!d){d={id:payload.id,revision:0,publishedRevision:0};defs.push(d);}if(d.revision!==payload.expectedRevision)throw Error('CONFLICT');d.title=payload.title;d.graph=structuredClone(payload.graph);d.revision++;return {id:d.id,revision:d.revision,publishedRevision:d.publishedRevision};}
     if(a==='definition.publish'){const d=defs.find(r=>r.id===payload.id);if(!WowWorkflowCore.validateGraph(d.graph).ok)throw Error('INVALID_WORKFLOW');d.publishedRevision=d.revision;d.publishedTrigger=d.graph.trigger;d.publishedTitle=d.title;return {id:d.id,revision:d.revision,publishedRevision:d.revision};}
     if(a==='recipe.save'){recipes.push({...structuredClone(payload.recipe),revision:1});return {revision:1};}
     if(a==='run.start'){const id=crypto.randomUUID(),def=defs.find(d=>d.id===payload.definitionId);runRows.push({id,title:def.publishedTitle,sourceKind:payload.sourceKind,sourceId:payload.sourceId,definitionId:def.id,state:'active',revision:1,currentNode:{type:'task',label:'Inspect sample'}});inboxRows.push({id:'item-'+id,runId:id,title:def.publishedTitle,label:'Inspect sample',state:'open',revision:3});return {runId:id};}
     if(a==='task.complete'){const item=inboxRows.find(i=>i.id===payload.id);item.state='done';return {runId:item.runId};}
     throw Error('Unexpected '+a);
   }};
 },{worker});await page.goto('https://workflow.invalid'+entry);await page.waitForFunction(()=>!!document.querySelector('.ww-body .ww-section'));return page;
}
const key=(page,name)=>page.getByRole('button',{name,exact:true});
const tab=(page,id)=>page.locator('.ww-tabs button[data-tab="'+id+'"]').click();
async function select(page,caption,value){const p=page.locator('.ww-picker').filter({has:page.locator('summary[aria-label^="'+caption+' ·"]')}).first();await p.locator('summary').click();await p.locator('button').filter({hasText:value}).first().click();}
async function create(page,template='general'){await page.locator('[data-template="'+template+'"]').click();await key(page,'Create draft').click();await page.locator('.ww-board').waitFor();}
test('designer moves cards, connects actual stages by touch and keyboard list, saves and activates an authorized graph',async t=>{
 const page=await fixture(t,{width:1280,touch:true});assert.equal(await page.evaluate(()=>soundContexts),0);await create(page,'hardware');
 const card=page.locator('[data-stage-id="task-2"] .ww-node-main');await card.scrollIntoViewIfNeeded();const pos=await card.boundingBox();
 const drag={x:pos.x+28,y:pos.y+22};if(process.env.BROWSER_ENGINE!=='webkit'){
   const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[drag]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:drag.x+30,y:drag.y+25}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
 }else{await page.mouse.move(drag.x,drag.y);await page.mouse.down();await page.mouse.move(drag.x+30,drag.y+25,{steps:8});await page.mouse.up();}
 await key(page,'Save draft').click();await page.waitForFunction(()=>defs[0]?.graph.layout?.['task-2']);
 const layout=await page.evaluate(()=>defs[0].graph.layout);assert.ok(layout['task-2']);
 await page.locator('[data-stage-id="start"] .ww-port').click();await page.locator('[data-stage-id="task-2"] .ww-node-main').click();await key(page,'Save draft').click();
 const outgoing=await page.evaluate(()=>defs[0].graph.edges.find(e=>e.from==='start').to);assert.equal(outgoing,'task-2');await key(page,'Activate').click();await page.locator('.ww-errors').waitFor();assert.equal(await page.evaluate(()=>calls.some(c=>c.a==='definition.publish')),false);
 await key(page,'Undo').click();await key(page,'List').click();const move=page.locator('.ww-list-row[data-stage-id="task-2"]').getByRole('button',{name:'Move earlier'});await move.focus();await page.keyboard.press('Enter');await key(page,'Save draft').click();await key(page,'Activate').click();
 await page.waitForFunction(()=>defs[0].publishedRevision===defs[0].revision);assert.equal(await page.evaluate(()=>defs[0].graph.edges[0].to),'task-2');
 assert.equal(await page.evaluate(()=>soundContexts),0);await key(page,'Interface sounds').click();assert.equal(await page.evaluate(()=>soundContexts),1);
});
test('company workspace creates recipients, a reviewed model recipe and actual task completion without sending external messages',async t=>{
 const page=await fixture(t);await key(page,'Departments').click();await key(page,'Add').click();await page.getByLabel('Name',{exact:true}).fill('Joinery');await page.getByLabel('Fixture worker').check();await key(page,'Save changes').click();await page.waitForFunction(()=>departments.length===1);
 await create(page);await page.locator('[data-stage-id="task-1"] .ww-node-main').click();await page.getByLabel('Joinery').check();await page.getByLabel('Company owners').uncheck();await key(page,'Save draft').click();await key(page,'Activate').click();
 await tab(page,'recipes');await select(page,'Choose model','Panel model');await page.getByLabel('Variant key').fill('base');await page.getByLabel('Output quantity').fill('1');await page.getByLabel('Unit',{exact:true}).first().fill('pc');await key(page,'Component').click();
 await select(page,'Choose material','Birch panel');await page.getByLabel('Quantity',{exact:true}).fill('0.125001');await key(page,'Accept recipe').click();await page.waitForFunction(()=>recipes.length===1);
 await tab(page,'work');await select(page,'Choose active workflow','General business');await select(page,'Choose model','Panel model');await key(page,'Start work').click();await page.waitForFunction(()=>runRows.length===1);
 const sent=await page.evaluate(()=>calls.find(c=>c.a==='run.start').p);assert.equal(sent.lines[0].productId,7);assert.equal(sent.lines[0].quantity,'1');assert.ok(!JSON.stringify(sent).includes('price'));
 await tab(page,'inbox');await key(page,'Complete stage').click();await page.waitForFunction(()=>inboxRows[0].state==='done');assert.equal(await page.evaluate(()=>calls.find(c=>c.a==='task.complete').p.expectedRevision),3);
 await tab(page,'materials');await page.getByText('0.125001 m²',{exact:true}).waitFor();await page.getByText('Stock availability is unknown.').waitFor();await page.getByText('Unresolved material or unit').waitFor();
});
test('draft survives a revision conflict and linked scope is checked at the transport boundary before mutation',async t=>{
 const page=await fixture(t);await create(page);await page.getByLabel('Workflow name',{exact:true}).fill('Unsaved fixture');await page.evaluate(()=>{forceConflict=true;});await key(page,'Save draft').click();await page.getByText(/Another change was saved/).waitFor();assert.equal(await page.getByLabel('Workflow name',{exact:true}).inputValue(),'Unsaved fixture');
 await page.evaluate(()=>{forceConflict=false;pauseAction='workflow.definition.save';});await key(page,'Save draft').click();await page.waitForFunction(()=>!!pendingGuard);const before=await page.evaluate(()=>calls.filter(c=>c.a==='definition.save').length);
 await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='locked';window.dispatchEvent(new Event('wf-account-access-change'));pendingGuard();});
 await page.getByText('Connect with an authorized company account to open workflows.').waitFor();assert.equal(await page.evaluate(()=>calls.filter(c=>c.a==='definition.save').length),before);assert.equal(await page.getByText('Unsaved fixture').count(),0);
});
test('historical source import requires preview and sends the exact typed source ID and revision without replacement lines',async t=>{
 const page=await fixture(t);await create(page);await select(page,'Work begins with','Invoice manufacturing ticket');await key(page,'Save draft').click();await key(page,'Activate').click();await tab(page,'work');await select(page,'Choose active workflow','General business');
 await select(page,'Source ID format','Numeric ID');await page.getByLabel('Source record ID').fill('12');assert.equal(await key(page,'Start work').isDisabled(),true);
 await key(page,'Check source order').click();await page.locator('.ww-import-preview').waitFor();await key(page,'Start work').click();await page.waitForFunction(()=>runRows.length===1);
 const p=await page.evaluate(()=>calls.find(c=>c.a==='run.start').p);assert.equal(p.sourceId,12);assert.equal(p.sourceRevision,3);assert.equal(Object.hasOwn(p,'lines'),false);
});
test('task-only view cannot display owner actions and five interface languages fit mobile and desktop',async t=>{
 const page=await fixture(t,{worker:true,width:320});assert.equal(await page.locator('.ww-tabs button').count(),1);await page.getByText('Inspect sample',{exact:true}).waitFor();assert.equal(await key(page,'Complete stage').count(),0);assert.equal(await page.evaluate(()=>calls.some(c=>c.a==='recipes'||c.a==='definitions')),false);
 for(const [lang,width] of [['ar',320],['tr',390],['fr',768],['ru',1440],['en',320]]){await page.setViewportSize({width,height:640});await page.evaluate(lang=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';workspace.updateLanguage();},lang);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),lang);assert.equal(await page.locator('.ww-top .ww-brand strong').textContent(),await page.evaluate(()=>WFFlowCopy.word('workflows',document.documentElement.lang)));}
});

test('dragging a connection port edits the destination, preview is local and an uncertain mutation retry reuses its request ID',async t=>{
 const page=await fixture(t,{width:1440});await create(page,'hardware');
 const source=page.locator('[data-stage-id="start"] .ww-port'),destination=page.locator('[data-stage-id="task-2"] .ww-node-main');const a=await source.boundingBox(),b=await destination.boundingBox();
 await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:12});await page.mouse.up();
 await key(page,'Preview').click();assert.equal(await page.evaluate(()=>calls.filter(c=>c.a==='run.start'||c.a==='task.complete').length),0);
 await page.evaluate(()=>{const orig=WFCloud.request,ids=[];window.retryIds=ids;WFCloud.request=async(action,payload,opts)=>{if(action==='workflow.definition.save'){ids.push(payload.requestId);if(ids.length===1)throw Error('OFFLINE');}return orig(action,payload,opts);};});
 await key(page,'Save draft').click();await page.getByText('Could not complete this action. Your draft is retained.').waitFor();await key(page,'Save draft').click();
 await page.waitForFunction(()=>defs.length===1);const result=await page.evaluate(()=>({ids:retryIds,to:defs[0].graph.edges.find(e=>e.from==='start').to}));
 assert.equal(result.ids.length,2);assert.equal(result.ids[0],result.ids[1]);assert.equal(result.to,'task-2');
});
test('owner sees real channel availability, five-language card layout and text explanations at each width',async t=>{
 const page=await fixture(t,{width:390,lang:'ar'});await page.locator('[data-template="sofa"]').click();await page.getByRole('button',{name:'إنشاء مسودة',exact:true}).click();
 for(const [lang,width] of [['ar',320],['ar',390],['tr',390],['fr',768],['ru',1440],['en',1200]]){
   await page.setViewportSize({width,height:760});await page.evaluate(lang=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';workspace.updateLanguage();},lang);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await page.locator('.ww-board .ww-node').count(),6);
   assert.equal(await page.locator('.ww-lines').evaluate(svg=>getComputedStyle(svg.firstElementChild).animationName),'none');
 }
 await page.locator('[data-stage-id="notify"] .ww-node-main').click();await page.locator('.ww-inspector summary').filter({hasText:'Delivery channels'}).click();await page.getByText('Email · Unavailable').waitFor();await page.getByText('In-app inbox · Available').waitFor();
});

test('the company brand and dark surface apply to controls while the operational canvas stays white and Mark remains frameless',async t=>{
 const page=await fixture(t);await page.evaluate(()=>{const css=document.documentElement.style;for(const [k,v] of Object.entries({'--brand-primary':'#904b6e','--brand-on-primary':'#ffffff','--card':'#181c24','--text':'#eef2f7','--text2':'#b3bdca','--border':'#394250'}))css.setProperty(k,v);});await create(page);
 const colors=await page.evaluate(()=>({action:getComputedStyle(document.querySelector('.ww-primary')).backgroundColor,paper:getComputedStyle(document.querySelector('.ww-board')).backgroundColor,ink:getComputedStyle(document.querySelector('.ww-node-main')).color,shell:getComputedStyle(document.querySelector('.ww-shell')).backgroundColor,face:new URL(document.querySelector('.ww-brand img').src).pathname,frame:getComputedStyle(document.querySelector('.ww-brand img')).backgroundColor}));
 assert.deepEqual(colors,{action:'rgb(144, 75, 110)',paper:'rgb(255, 255, 255)',ink:'rgb(32, 40, 49)',shell:'rgb(24, 28, 36)',face:'/assets/mark-face.svg',frame:'rgba(0, 0, 0, 0)'});
});

test('operational sources keep opaque invoice IDs intact in the entry point, preview and start',async t=>{
 const page=await fixture(t);
 const accepted=await page.evaluate(()=>{
   WFOperations.open=()=>true;
   return [' A ',' ','x'.repeat(178)+'😀','x'.repeat(181),'x\ny',0,'0'].map(id=>WFFlowWorkspace.openSource({kind:'invoiceTicket',id}));
 });
 assert.deepEqual(accepted,[true,true,true,false,false,true,true]);
 await page.evaluate(()=>defs.push({id:'ticket',revision:1,publishedRevision:1,title:'Ticket',publishedTitle:'Ticket',publishedTrigger:'invoiceTicket',graph:{trigger:'invoiceTicket'}}));
 await tab(page,'work');await select(page,'Choose active workflow','Ticket');
 const source=page.getByLabel('Source record ID');assert.equal(await source.evaluate(n=>n.maxLength),180);
 await source.fill(' A ');await key(page,'Check source order').click();await page.locator('.ww-import-preview').waitFor();await key(page,'Start work').click();await page.waitForFunction(()=>runRows.length===1);
 assert.deepEqual(await page.evaluate(()=>calls.filter(c=>['source.preview','run.start'].includes(c.a)).map(c=>c.p.sourceId)),[' A ',' A ']);
});

test('new work follows the published trigger and title while held gallery work reopens its pinned source',async t=>{
 const page=await fixture(t),galleryId='9f2de103-90e5-480f-be56-6a26308d680d';
 await page.evaluate(galleryId=>{
   defs.push({id:'flow',title:'Private manual revision',revision:2,graph:{trigger:'manual'},publishedRevision:1,publishedTitle:'Approved showroom',publishedTrigger:'galleryAcceptance'});
   runRows.push({id:'held',title:'Earlier showroom run',definitionId:'flow',definitionRevision:1,sourceKind:'galleryAcceptance',sourceId:galleryId,state:'needsReview',reviewCode:'SOURCE_CHANGED',revision:3});
 },galleryId);
 await tab(page,'work');const choice=page.locator('.ww-picker').first();await choice.locator('summary').click();
 assert.deepEqual(await choice.locator('button').allTextContents(),['Approved showroom']);
 await key(page,'Approved showroom').click();await page.getByLabel('Source record ID').waitFor();await page.getByText('Accepted showroom order',{exact:true}).waitFor();
 await page.evaluate(()=>Object.assign(defs[0],{publishedRevision:2,publishedTitle:'Approved manual',publishedTrigger:'manual'}));await key(page,'Refresh').click();
 await key(page,'Earlier showroom run').click();await key(page,'Review changed order').click();
 assert.equal(await page.getByLabel('Source record ID').inputValue(),galleryId);assert.equal(await page.getByLabel('Source record ID').isEditable(),false);
 await key(page,'Check source order').click();await page.locator('.ww-import-preview').waitFor();await key(page,'Start work').click();await page.waitForFunction(()=>calls.some(c=>c.a==='run.start'));
 const payload=await page.evaluate(()=>calls.find(c=>c.a==='run.start').p);assert.deepEqual([payload.definitionId,payload.sourceKind,payload.sourceId,payload.sourceRevision],['flow','galleryAcceptance',galleryId,3]);
});

test('editing a reviewed recipe keeps its original identity when siblings have the same revision',async t=>{
 const page=await fixture(t);await page.evaluate(()=>{
   for(const [variantKey,quantity] of [['A','2'],['B','9']]) recipes.push({productId:7,variantKey,yieldQuantity:'1',yieldUnit:'pc',revision:1,components:[{id:'panel',catalogId:'M-7',label:'Birch panel',unit:'m²',quantity}]});
   const original=WFCloud.request;WFCloud.request=async(action,payload,options)=>{
     if(action!=='workflow.recipe.save')return original(action,payload,options);
     options.assertAuthorized();const recipe=payload.recipe,r=recipes.find(row=>row.productId===recipe.productId&&row.variantKey===recipe.variantKey);
     if(!r||r.revision!==payload.expectedRevision)throw Error('CONFLICT');
     Object.assign(r,structuredClone(recipe),{revision:r.revision+1});return {revision:r.revision};
   };
 });
 await tab(page,'recipes');await key(page,'Panel model · A · 1 pc').click();const variant=page.getByLabel('Variant key');
 assert.equal(await variant.isEditable(),false);
 await variant.evaluate(n=>{n.readOnly=false;n.value='B';n.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.getByLabel('Quantity',{exact:true}).fill('3');await key(page,'Accept recipe').click();await page.waitForFunction(()=>recipes.some(r=>r.revision===2));
 assert.deepEqual(await page.evaluate(()=>recipes.map(r=>[r.variantKey,r.components[0].quantity,r.revision])),[['A','3',2],['B','9',1]]);
});

test('a delayed selection cannot attach old material totals to newly checked orders',async t=>{
 const page=await fixture(t);await page.evaluate(()=>{
   runRows.push(...['A','B'].map(id=>({id,title:'Order '+id,sourceId:id,state:'active'})));
   const original=WFCloud.request;WFCloud.request=async(action,payload,opts)=>{
     if(action!=='workflow.materials'||!payload.runIds)return original(action,payload,opts);
     window.lastMaterialIds=payload.runIds.slice();
     if(payload.runIds.length===1)await new Promise(resolve=>window.releaseMaterial=resolve);
     return {totals:[{catalogId:'M-7',label:'Birch panel',unit:'m²',quantity:payload.runIds.length===1?'123.111111':'234.222222'}],unresolved:[],availability:'unknown'};
   };
 });
 await tab(page,'materials');await select(page,'Material demand','Selected orders');await page.getByLabel('Order A · A').check();await key(page,'Required materials').click();await page.waitForFunction(()=>typeof releaseMaterial==='function');
 await page.getByLabel('Order B · B').check();await page.evaluate(async()=>{releaseMaterial();await new Promise(r=>setTimeout(r,0));});
 assert.equal(await page.getByText('123.111111 m²',{exact:true}).count(),0);
 await key(page,'Required materials').click();await page.getByText('234.222222 m²',{exact:true}).waitFor();assert.deepEqual(await page.evaluate(()=>lastMaterialIds),['A','B']);
});

test('manual orders combine approved variants and unmapped models while preserving typed model IDs',async t=>{
 const page=await fixture(t);await page.evaluate(()=>{
   WFOperations.state=()=>({products:[{id:7,name:'Mapped panel'},{id:'7',name:'Unmapped bench'}]});
   defs.push({id:'manual',title:'Manual',revision:1,graph:{trigger:'manual'},publishedRevision:1,publishedTitle:'Manual',publishedTrigger:'manual'});
   recipes.push({productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',revision:1,components:[]});
 });
 await tab(page,'work');await select(page,'Choose active workflow','Manual');await select(page,'Choose model','Mapped panel');
 const picker=page.locator('.ww-picker').filter({has:page.locator('summary[aria-label^="Choose model ·"]')});await picker.locator('summary').click();
 assert.ok((await picker.locator('button').allTextContents()).some(label=>label.includes('Unmapped bench')));
 await picker.getByRole('button',{name:/Unmapped bench/}).click();await key(page,'Start work').click();await page.waitForFunction(()=>runRows.length===1);
 assert.deepEqual(await page.evaluate(()=>calls.find(c=>c.a==='run.start').p.lines.map(l=>[l.productId,l.variantKey,l.unit])),[[7,'base','pc'],['7','base','pc']]);
});

test('gallery amendment forms omit untouched overrides and submit only deliberately edited lines',async t=>{
 const page=await fixture(t),galleryId='b2622ac4-3213-4c99-80a6-8717f951807a';
 await page.evaluate(galleryId=>{
   defs.push({id:'flow',title:'Showroom',revision:1,graph:{trigger:'galleryAcceptance'},publishedRevision:1,publishedTitle:'Showroom',publishedTrigger:'galleryAcceptance'});
   runRows.push({id:'held',title:'Held gallery work',definitionId:'flow',definitionRevision:1,sourceKind:'galleryAcceptance',sourceId:galleryId,state:'needsReview',reviewCode:'SOURCE_CHANGED',revision:3});
   for(const productId of [70,80])recipes.push({productId,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',revision:1,components:[{id:'panel',catalogId:'M-7',label:'Birch panel',unit:'m²',quantity:'10'}]});
   const original=WFCloud.request;WFCloud.request=async(action,payload,options)=>{
     if(action!=='workflow.source.preview')return original(action,payload,options);
     options.assertAuthorized();return {sourceKind:payload.sourceKind,sourceId:payload.sourceId,sourceRevision:4,lines:[70,80].map(productId=>({lineId:'source-'+productId,productId,variantKey:'base',label:'Model '+productId,quantity:'2',unit:'pc'}))};
   };
 },galleryId);
 await tab(page,'work');
 const openAmendment=async()=>{
   await key(page,'Held gallery work').click();await key(page,'Review changed order').click();await key(page,'Check source order').click();await page.locator('.ww-import-preview').waitFor();
 };
 await openAmendment();await key(page,'Start work').click();await page.waitForFunction(()=>calls.filter(c=>c.a==='run.start').length===1);
 let sent=await page.evaluate(()=>calls.filter(c=>c.a==='run.start')[0].p);assert.equal(Object.hasOwn(sent,'overrides'),false);assert.equal(sent.sourceRevision,4);
 await openAmendment();await page.locator('.ww-import-preview').getByRole('button',{name:'Adjust for this order',exact:true}).first().click();
 await page.locator('.ww-import-preview').getByLabel('Quantity',{exact:true}).fill('4');await key(page,'Start work').click();await page.waitForFunction(()=>calls.filter(c=>c.a==='run.start').length===2);
 sent=await page.evaluate(()=>calls.filter(c=>c.a==='run.start')[1].p);assert.deepEqual(sent.overrides.map(o=>({lineId:o.lineId,productId:o.recipe.productId,quantity:o.recipe.components[0].quantity})),[{lineId:'source-70',productId:70,quantity:'4'}]);assert.equal(sent.sourceId,galleryId);assert.equal(sent.sourceRevision,4);
 await openAmendment();await page.locator('.ww-import-preview').getByRole('button',{name:'Adjust for this order',exact:true}).first().click();await key(page,'Restore recipe').click();
 await key(page,'Start work').click();await page.waitForFunction(()=>calls.filter(c=>c.a==='run.start').length===3);
 assert.equal(await page.evaluate(()=>Object.hasOwn(calls.filter(c=>c.a==='run.start')[2].p,'overrides')),false);
});

test('selecting a lower mobile stage preserves the canvas position and keyboard focus',async t=>{
 const page=await fixture(t,{width:390,touch:true});await create(page,'sofa');
 const stage=page.locator('[data-stage-id="notify"] .ww-node-main');await stage.scrollIntoViewIfNeeded();
 const before=await page.locator('.ww-viewport').evaluate(n=>n.scrollTop);assert.ok(before>100);
 await stage.focus();await page.keyboard.press('Enter');
 assert.ok(Math.abs(await page.locator('.ww-viewport').evaluate(n=>n.scrollTop)-before)<3,'selection must not reset the canvas');
 assert.equal(await page.evaluate(()=>document.activeElement?.closest('[data-stage-id]')?.dataset.stageId),'notify');
});

test('same-account disconnection retains the draft while a real account change clears it',async t=>{
 const page=await fixture(t);await create(page);await key(page,'Save draft').click();await page.waitForFunction(()=>defs.length===1);
 await page.getByLabel('Workflow name',{exact:true}).fill('Draft after a brief outage');
 await page.context().setOffline(true);await page.waitForFunction(()=>navigator.onLine===false);
 await page.context().setOffline(false);await page.waitForFunction(()=>navigator.onLine&&document.querySelector('.ww-design-head input'));
 assert.equal(await page.getByLabel('Workflow name',{exact:true}).inputValue(),'Draft after a brief outage');
 assert.equal(await page.evaluate(()=>workspace.hasUnsavedChanges()),true);
 await page.evaluate(()=>{actor='worker';window.dispatchEvent(new Event('wf-account-access-change'));});
 await page.waitForFunction(()=>!document.querySelector('.ww-design-head'));assert.equal(await page.getByText('Draft after a brief outage').count(),0);
});

test('zoom converts a dragged stage to board coordinates and fit does not rewrite the graph',async t=>{
 const page=await fixture(t,{width:1280});await create(page,'sofa');
 assert.equal(await key(page,'Zoom in').count(),1);await key(page,'Zoom in').click();
 const stage=page.locator('[data-stage-id="task-2"] .ww-node-main'),card=stage.locator('..');
 const original=await card.evaluate(n=>({x:parseFloat(n.style.left),y:parseFloat(n.style.top)}));
 const scale=await page.locator('.ww-board').evaluate(n=>Number(n.dataset.scale));assert.ok(scale>1);
 await stage.scrollIntoViewIfNeeded();const p=await stage.boundingBox();
 await page.mouse.move(p.x+p.width/2,p.y+p.height/2);await page.mouse.down();await page.mouse.move(p.x+p.width/2+60,p.y+p.height/2+30,{steps:8});await page.mouse.up();
 await key(page,'Save draft').click();await page.waitForFunction(()=>!!defs[0]?.graph.layout?.['task-2']);
 const position=await page.evaluate(()=>defs[0].graph.layout['task-2']);
 assert.ok(Math.abs(position.x-original.x-60/scale)<2);assert.ok(Math.abs(position.y-original.y-30/scale)<2);
 const graph=await page.evaluate(()=>JSON.stringify(defs[0].graph));await key(page,'Fit stages').click();
 assert.equal(await page.evaluate(()=>workspace.hasUnsavedChanges()),false);assert.equal(await page.evaluate(()=>JSON.stringify(defs[0].graph)),graph);
});

test('a live connector highlights its destination and Escape cancels without changing routes',async t=>{
 const page=await fixture(t,{width:1280});await create(page,'hardware');
 const port=page.locator('[data-stage-id="start"] .ww-port'),target=page.locator('[data-stage-id="task-2"] .ww-node-main');
 const a=await port.boundingBox(),b=await target.boundingBox();
 await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:6});
 assert.equal(await page.locator('.ww-live-line').count(),1);await page.waitForFunction(()=>document.querySelector('[data-stage-id="task-2"]').dataset.dropTarget==='valid');
 await page.keyboard.press('Escape');await page.mouse.up();await key(page,'Save draft').click();await page.waitForFunction(()=>defs.length===1);
 assert.equal(await page.evaluate(()=>defs[0].graph.edges.find(e=>e.from==='start').to),'materialReview');
 const aa=await port.boundingBox(),bb=await target.boundingBox();await page.mouse.move(aa.x+aa.width/2,aa.y+aa.height/2);await page.mouse.down();await page.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2,{steps:6});await page.mouse.up();
 await key(page,'Save draft').click();await page.waitForFunction(()=>defs[0].revision===2);
 assert.equal(await page.evaluate(()=>defs[0].graph.edges.find(e=>e.from==='start').to),'task-2');assert.equal(await page.locator('.ww-live-line').count(),0);
});

test('work and assigned tasks identify their captured model lines without commercial data',async t=>{
 const page=await fixture(t);await page.evaluate(()=>{
  const lines=[{lineId:'L-one',productId:7,variantKey:'oak',label:'Chair model',quantity:'2',unit:'pc'}];
  runRows.push({id:'run-A',title:'Joinery flow',sourceKind:'invoiceTicket',sourceId:'ORDER-A',sourceRevision:4,state:'active',revision:1,lines,lineCount:1,linesTruncated:false});
  inboxRows.push({id:'item-A',runId:'run-A',title:'Joinery flow',label:'Build frame',sourceKind:'invoiceTicket',sourceId:'ORDER-A',sourceRevision:4,state:'open',revision:1,lines,lineCount:1,linesTruncated:false});
 });await tab(page,'work');
 assert.match(await page.locator('.ww-record-row').textContent(),/ORDER-A/);assert.match(await page.locator('.ww-record-row').textContent(),/Chair model.*oak.*2 pc|Chair model.*2 pc.*oak/);
 await tab(page,'inbox');assert.match(await page.locator('.ww-body').textContent(),/ORDER-A/);assert.match(await page.locator('.ww-body').textContent(),/Chair model/);
});

test('captured material requirements show model, recipe yield and exact extended amounts',async t=>{
 const page=await fixture(t);await page.evaluate(()=>{
  runRows.push({id:'run-A',title:'Sofa flow',sourceKind:'invoiceTicket',sourceId:'ORDER-A',sourceRevision:4,state:'active',revision:1});
  const original=WFCloud.request;WFCloud.request=async(action,payload,opts)=>{
   if(action!=='workflow.run')return original(action,payload,opts);opts.assertAuthorized();
   return {run:runRows[0],materials:{lines:[{lineId:'sofa-line',productId:7,variantKey:'blue',label:'Blue sofa',quantity:'2',unit:'pc',recipe:{yieldQuantity:'1',yieldUnit:'pc',components:[{id:'fabric',catalogId:'F',label:'Linen',quantity:'6.5',unit:'m'}]}}],requirements:[{lineId:'sofa-line',productId:7,variantKey:'blue',componentId:'fabric',catalogId:'F',label:'Linen',quantity:'13',unit:'m'}],unresolved:[],availability:'unknown'}};
  };
 });await tab(page,'work');await key(page,'Sofa flow').click();
 const text=await page.locator('.ww-body').textContent();assert.match(text,/Blue sofa/);assert.match(text,/6\.5 m/);assert.match(text,/13 m/);assert.match(text,/2 pc/);
});

test('CAD recipe handoff opens an unsaved reviewed recipe without writing it',async t=>{
 const page=await fixture(t);assert.equal(await page.evaluate(()=>typeof workspace.openRecipeDraft),'function');
 assert.equal(await page.evaluate(()=>workspace.openRecipeDraft({productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',components:[{id:'cad-panel',catalogId:'M-7',label:'Birch panel',quantity:'0.125001',unit:'m²'}]})),true);
 await page.getByLabel('Variant key').waitFor();assert.equal(await page.getByLabel('Quantity',{exact:true}).inputValue(),'0.125001');
 assert.equal(await page.evaluate(()=>workspace.hasUnsavedChanges()),true);assert.equal(await page.evaluate(()=>calls.filter(c=>c.a==='recipe.save').length),0);
});

test('automatic showroom selection changes only after explicit save with its revision',async t=>{
 const page=await fixture(t);
 await page.evaluate(async()=>{
  const original=WFCloud.request;WFCloud.request=async(action,payload,opts)=>{
   if(action==='workflow.status')return {...await original(action,payload,opts),automation:{revision:2,galleryDefinitionId:null,galleryTitle:null}};
   if(action==='workflow.automation.save'){opts.assertAuthorized();calls.push({a:'automation.save',p:structuredClone(payload)});return {revision:3,galleryDefinitionId:payload.galleryDefinitionId,galleryTitle:'General business'};}
   return original(action,payload,opts);
  };await workspace.refresh();
 });
 await create(page);await select(page,'Work begins with','Accepted showroom order');await key(page,'Save draft').click();await key(page,'Activate').click();
 assert.equal(await page.locator('.ww-automation').count(),1);await page.locator('.ww-automation>summary').click();
 assert.equal(await page.locator('.ww-automation').getByRole('button',{name:'General business',exact:true,includeHidden:true}).count(),1,'a newly activated showroom flow must be available immediately');
 await select(page,'Automatic showroom start','General business');assert.equal(await page.evaluate(()=>calls.filter(c=>c.a==='automation.save').length),0);
 await key(page,'Save automatic start').click();await page.waitForFunction(()=>calls.some(c=>c.a==='automation.save'));
 const p=await page.evaluate(()=>calls.find(c=>c.a==='automation.save').p);assert.equal(p.expectedRevision,2);assert.equal(p.galleryDefinitionId,await page.evaluate(()=>defs[0].id));assert.equal(typeof p.requestId,'string');
});

test('material repair reviews captured lines and preserves existing overrides by omitting replacements',async t=>{
 const page=await fixture(t);await page.evaluate(()=>{
  const line={lineId:'missing-line',productId:7,variantKey:'base',label:'Panel model',quantity:'2',unit:'pc'};
  runRows.push({id:'repair-run',title:'Repair order',sourceKind:'invoiceTicket',sourceId:'ORDER-REPAIR',sourceRevision:4,state:'needsReview',reviewCode:'MATERIALS_UNRESOLVED',revision:5,lines:[line]});
  recipes.push({productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',revision:2,components:[{id:'panel',catalogId:'M-7',label:'Birch panel',unit:'m²',quantity:'0.125001'}]});
  const original=WFCloud.request;WFCloud.request=async(action,payload,opts)=>{
   if(action==='workflow.run'){opts.assertAuthorized();return {run:runRows[0],materials:{lines:[line],requirements:[],unresolved:[{code:'RECIPE_MISSING',lineId:line.lineId}],availability:'unknown'}};}
   if(action==='workflow.run.recalculate'){opts.assertAuthorized();calls.push({a:'run.recalculate',p:structuredClone(payload)});return {runId:'repair-run',revision:6};}
   return original(action,payload,opts);
  };
 });await tab(page,'work');await key(page,'Repair order').click();
 assert.equal(await key(page,'Review material repair').count(),1);await key(page,'Review material repair').click();
 assert.match(await page.locator('.ww-repair').textContent(),/2 pc/);assert.match(await page.locator('.ww-repair').textContent(),/0\.125001 m²/);
 await page.locator('.ww-repair').getByRole('button',{name:'Adjust for this order',exact:true}).click();await page.locator('.ww-repair').getByLabel('Quantity',{exact:true}).fill('0.333333');
 await page.context().setOffline(true);await page.waitForFunction(()=>navigator.onLine===false);await page.context().setOffline(false);await page.waitForFunction(()=>navigator.onLine);await page.evaluate(()=>workspace.refresh());
 assert.equal(await page.locator('.ww-repair').count(),1,'a reconnect must preserve the reviewed material draft');assert.equal(await page.locator('.ww-repair').getByLabel('Quantity',{exact:true}).inputValue(),'0.333333');
 await page.locator('.ww-repair').getByRole('button',{name:'Restore recipe',exact:true}).click();
 assert.equal(await page.evaluate(()=>calls.filter(c=>c.a==='run.recalculate').length),0);await key(page,'Apply reviewed material repair').click();
 await page.waitForFunction(()=>calls.some(c=>c.a==='run.recalculate'));const p=await page.evaluate(()=>calls.find(c=>c.a==='run.recalculate').p);
 assert.equal(p.id,'repair-run');assert.equal(p.expectedRevision,5);assert.equal(Object.hasOwn(p,'lineOverrides'),false);assert.equal(typeof p.requestId,'string');
});

test('an explicit founder adapter fences a pending write when the selected authority changes',async t=>{
 const page=await fixture(t);await page.evaluate(()=>{
  workspace.dispose();const request=WFCloud.request;window.adapterScope='founder:company-a:1';
  workspace=WFFlowWorkspace.mount(document.getElementById('fixture'),{adapter:{
   getScope:()=>adapterScope,getWorkspaceId:()=>tenant,getProducts:()=>[{id:7,name:'Founder product'}],getTickets:()=>[],
   request:(action,payload,opts)=>request(action,payload,opts),subscribe:fn=>{window.scopeChanged=fn;return ()=>{window.adapterUnsubscribed=true;};}
  }});
 });await page.locator('[data-template="general"]').waitFor();await create(page);await page.getByLabel('Workflow name',{exact:true}).fill('Founder pending draft');
 await page.evaluate(()=>{pauseAction='workflow.definition.save';});await key(page,'Save draft').click();await page.waitForFunction(()=>typeof pendingGuard==='function');
 const before=await page.evaluate(()=>calls.filter(c=>c.a==='definition.save').length);
 await page.evaluate(()=>{adapterScope='';scopeChanged();pendingGuard();});
 await page.getByText('Connect with an authorized company account to open workflows.').waitFor();
 assert.equal(await page.evaluate(()=>calls.filter(c=>c.a==='definition.save').length),before);assert.equal(await page.locator('.ww-design-head').count(),0);
 await page.evaluate(()=>workspace.dispose());assert.equal(await page.evaluate(()=>adapterUnsubscribed),true);
});

test('manager completion requires an explicit reason and the captured run revision',async t=>{
 const page=await fixture(t);await page.evaluate(()=>{
  runRows.push({id:'manager-run',title:'Manager order',sourceKind:'invoiceTicket',sourceId:'M-20',sourceRevision:1,state:'active',revision:7,currentNode:{id:'build',type:'task',label:'Build frame'}});
  const original=WFCloud.request;WFCloud.request=async(action,payload,opts)=>{
   if(action==='workflow.run.advance'){opts.assertAuthorized();calls.push({a:'run.advance',p:structuredClone(payload)});return {runId:'manager-run'};}
   return original(action,payload,opts);
  };
 });await tab(page,'work');await key(page,'Manager order').click();assert.equal(await key(page,'Complete as manager').count(),1);await key(page,'Complete as manager').click();
 assert.equal(await key(page,'Record stage completion').isDisabled(),true);await page.getByLabel('Completion reason',{exact:true}).fill('Inspected the finished frame');await key(page,'Record stage completion').click();
 await page.waitForFunction(()=>calls.some(c=>c.a==='run.advance'));const p=await page.evaluate(()=>calls.find(c=>c.a==='run.advance').p);
 assert.equal(p.reason,'Inspected the finished frame');assert.equal(p.expectedRevision,7);assert.equal(p.id,'manager-run');
});

test('device notifications require a ready transport and an explicit saved choice',async t=>{
 const page=await fixture(t);await page.evaluate(async()=>{
  const original=WFCloud.request;window.pushReady=false;
  WFCloud.request=async(action,payload,opts)=>{
   if(action==='workflow.status')return {...await original(action,payload,opts),automation:{revision:3,galleryDefinitionId:null,pushEnabled:false,pushReady}};
   if(action==='workflow.automation.save'){opts.assertAuthorized();calls.push({a:'automation.save',p:structuredClone(payload)});return {revision:4,galleryDefinitionId:null,pushEnabled:payload.pushEnabled,pushReady:true};}
   return original(action,payload,opts);
  };await workspace.refresh();
 });await page.locator('.ww-automation>summary').click();
 const toggle=page.getByLabel('Workflow device notifications',{exact:true});assert.equal(await toggle.count(),1);assert.equal(await toggle.isDisabled(),true);
 await page.evaluate(async()=>{pushReady=true;await workspace.refresh();});await page.locator('.ww-automation>summary').click();await toggle.check();
 assert.equal(await page.evaluate(()=>calls.some(c=>c.a==='automation.save')),false);await key(page,'Save automatic start').click();
 await page.waitForFunction(()=>calls.some(c=>c.a==='automation.save'));assert.equal(await page.evaluate(()=>calls.find(c=>c.a==='automation.save').p.pushEnabled),true);
});

test('the original Mark face resolves beside the script in an administration subdirectory',async t=>{
 const page=await fixture(t,{entry:'/platform/'});await create(page);await page.waitForFunction(()=>[...document.querySelectorAll('.ww-shell img')].every(n=>n.complete&&n.naturalWidth>0));
 assert.deepEqual(await page.locator('.ww-shell img').evaluateAll(nodes=>[...new Set(nodes.map(n=>new URL(n.src).pathname))]),['/assets/mark-face.svg']);
});

test('workspace readiness waits for authority and fails closed before accepting a CAD recipe',async t=>{
 const page=await fixture(t);await page.evaluate(()=>{
  workspace.dispose();const request=WFCloud.request;window.adapterScope='founder:one';
  workspace=WFFlowWorkspace.mount(document.getElementById('fixture'),{initialTab:'recipes',adapter:{
   getScope:()=>adapterScope,getWorkspaceId:()=>tenant,request:async(action,payload,opts)=>{
    if(action==='workflow.status')await new Promise(resolve=>{window.releaseAuthority=resolve;});return request(action,payload,opts);
   },getProducts:()=>[{id:7,name:'Panel model'}]
  }});
 });assert.equal(await page.evaluate(()=>typeof workspace.ready?.then),'function');
 await page.evaluate(()=>{window.readyResult='pending';workspace.ready.then(ok=>{readyResult=ok;});});assert.equal(await page.evaluate(()=>readyResult),'pending');
 assert.equal(await page.evaluate(()=>workspace.openRecipeDraft({productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',components:[]})),false);
 await page.evaluate(()=>releaseAuthority());await page.waitForFunction(()=>readyResult!=='pending');assert.equal(await page.evaluate(()=>readyResult),true);
 await page.evaluate(()=>workspace.dispose());
 await page.evaluate(()=>{workspace=WFFlowWorkspace.mount(document.getElementById('fixture'),{adapter:{getScope:()=>adapterScope,getWorkspaceId:()=>tenant,request:async()=>{throw Error('OFFLINE');}}});});
 assert.equal(await page.evaluate(()=>workspace.ready),false);assert.equal(await page.evaluate(()=>workspace.openRecipeDraft({productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',components:[]})),false);
});

test('a CAD draft requires explicit replacement of an existing recipe and pins its current revision',async t=>{
 const page=await fixture(t);await page.evaluate(()=>{
  recipes.push({productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',revision:3,components:[{id:'panel',catalogId:'M-7',label:'Birch panel',quantity:'4',unit:'m²'}]});
  const original=WFCloud.request;WFCloud.request=async(action,payload,opts)=>{
   if(action!=='workflow.recipe.save')return original(action,payload,opts);opts.assertAuthorized();
   if(payload.expectedRevision!==3)throw Error('CONFLICT');calls.push({a:'recipe.save',p:structuredClone(payload)});return {revision:4};
  };
  workspace.openRecipeDraft({productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',components:[{id:'cad-panel',catalogId:'M-7',label:'Birch panel',quantity:'0.125001',unit:'m²'}]});
 });await page.getByLabel('Quantity',{exact:true}).waitFor();assert.equal(await key(page,'Accept recipe').isDisabled(),true);
 assert.equal(await key(page,'Replace accepted recipe').count(),1);assert.match(await page.locator('.ww-recipe-review').textContent(),/4 m²/);
 await key(page,'Replace accepted recipe').click();assert.equal(await page.evaluate(()=>calls.some(c=>c.a==='recipe.save')),false);
 await key(page,'Accept recipe').click();await page.waitForFunction(()=>calls.some(c=>c.a==='recipe.save'));
 const p=await page.evaluate(()=>calls.find(c=>c.a==='recipe.save').p);assert.equal(p.expectedRevision,3);assert.equal(p.recipe.variantKey,'base');assert.equal(p.recipe.components[0].quantity,'0.125001');
});

test('a pending save cannot be replaced by a CAD handoff or abandoned through a route guard',async t=>{
 const page=await fixture(t);await create(page);await page.getByLabel('Workflow name',{exact:true}).fill('Save in progress');
 await page.evaluate(()=>{pauseAction='workflow.definition.save';window.confirm=()=>true;});await key(page,'Save draft').click();await page.waitForFunction(()=>!!pendingGuard);
 const result=await page.evaluate(()=>({leave:workspace.canLeave(),handoff:workspace.openRecipeDraft({productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',components:[]})}));
 assert.deepEqual(result,{leave:false,handoff:false});await page.evaluate(()=>{pauseAction='';pendingGuard();});await page.waitForFunction(()=>defs.length===1&&!document.querySelector('.ww-shell[aria-busy]'));
 assert.equal(await page.getByLabel('Workflow name',{exact:true}).inputValue(),'Save in progress');assert.equal(await page.locator('.ww-tabs [aria-current="page"]').getAttribute('data-tab'),'design');
});

test('pointer cancellation, a second pointer and canvas pan preserve the saved layout',async t=>{
 const page=await fixture(t,{width:390,touch:true});await create(page,'sofa');await key(page,'Save draft').click();await page.waitForFunction(()=>defs.length===1);
 const stage=page.locator('[data-stage-id="task-2"] .ww-node-main');await stage.scrollIntoViewIfNeeded();
 const original=await stage.locator('..').evaluate(n=>({x:n.style.left,y:n.style.top}));
 for(const cancellation of ['pointercancel','second-pointer']){
  const p=await stage.boundingBox();await page.mouse.move(p.x+p.width/2,p.y+30);await page.mouse.down();await page.mouse.move(p.x+p.width/2+35,p.y+65,{steps:8});
  await page.locator('.ww-viewport').evaluate((viewport,kind)=>{
   viewport.dispatchEvent(new PointerEvent(kind==='pointercancel'?'pointercancel':'pointerdown',{bubbles:true,pointerId:22,pointerType:'touch',button:0,clientX:20,clientY:20}));
   if(kind!=='pointercancel')viewport.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:22,pointerType:'touch'}));
  },cancellation);await page.mouse.up();
  assert.deepEqual(await stage.locator('..').evaluate(n=>({x:n.style.left,y:n.style.top})),original,cancellation);
  assert.equal(await page.evaluate(()=>workspace.hasUnsavedChanges()),false,cancellation);
 }
 await key(page,'Pan canvas').click();const viewport=page.locator('.ww-viewport'),bounds=await viewport.boundingBox(),before=await viewport.evaluate(n=>n.scrollTop);
 await page.mouse.move(bounds.x+12,bounds.y+bounds.height/2);await page.mouse.down();await page.mouse.move(bounds.x+12,bounds.y+bounds.height/2-85,{steps:8});await page.mouse.up();
 assert.ok(await viewport.evaluate(n=>n.scrollTop)>before+50);assert.equal(await page.evaluate(()=>workspace.hasUnsavedChanges()),false);
 assert.equal(await page.evaluate(()=>Object.hasOwn(defs[0].graph,'layout')),false);
});

test('decision routes show localized labels and reject a connection that would create a cycle',async t=>{
 const page=await fixture(t,{width:1280});await page.evaluate(async()=>{
  const graph=WowWorkflowCore.template('general');graph.nodes[1]={id:'task-1',type:'decision',label:'Choose material path'};
  graph.edges=[{from:'start',to:'task-1'},{from:'task-1',to:'notify',when:'materialsUnresolved'},{from:'task-1',to:'finish',when:'otherwise'},{from:'notify',to:'finish'}];
  defs.push({id:'fixture-branches',title:'Material paths',revision:1,graph});workspace.dispose();workspace=WFFlowWorkspace.mount(document.getElementById('fixture'));await workspace.ready;
 });assert.deepEqual(await page.locator('.ww-edge-label').allTextContents(),['Unresolved materials','Otherwise']);
 const port=page.locator('[data-stage-id="notify"] .ww-port'),target=page.locator('[data-stage-id="task-1"] .ww-node-main'),a=await port.boundingBox(),b=await target.boundingBox();
 await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2,b.y+30,{steps:8});
 await page.waitForFunction(()=>document.querySelector('[data-stage-id="task-1"]').dataset.dropTarget==='invalid');await page.mouse.up();
 assert.equal(await page.evaluate(()=>workspace.hasUnsavedChanges()),false);
 await page.evaluate(()=>{document.documentElement.lang='ar';document.documentElement.dir='rtl';workspace.updateLanguage();});
 assert.deepEqual(await page.locator('.ww-edge-label').allTextContents(),await page.evaluate(()=>['materialsUnresolved','otherwise'].map(key=>WFFlowCopy.word(key,'ar'))));
});

test('keyboard movement keeps the selected circle visible on a scrolled mobile canvas',async t=>{
 const page=await fixture(t,{width:390});await create(page,'sofa');const stage=page.locator('[data-stage-id="task-2"] .ww-node-main');
 await stage.scrollIntoViewIfNeeded();await stage.focus();for(let i=0;i<10;i++)await page.keyboard.press('Shift+ArrowDown');
 const viewport=await page.locator('.ww-viewport').boundingBox(),circle=await stage.locator('.ww-stage-symbol').boundingBox();
 assert.ok(circle.y>=viewport.y&&circle.y+circle.height<=viewport.y+viewport.height,'the selected circle must stay inside the canvas view');
 assert.equal(await page.evaluate(()=>document.activeElement?.closest('[data-stage-id]')?.dataset.stageId),'task-2');
});

test('design authority does not expose an inbox explicitly unavailable to the founder adapter',async t=>{
 const page=await fixture(t);await page.evaluate(async()=>{
  const original=WFCloud.request;WFCloud.request=async(action,payload,opts)=>action==='workflow.status'?{...await original(action,payload,opts),canViewInbox:false,canEditTasks:false}:original(action,payload,opts);
  await workspace.refresh();
 });assert.equal(await page.locator('.ww-tabs [data-tab="inbox"]').count(),0);
 await page.evaluate(()=>workspace.go('inbox'));assert.equal(await page.evaluate(()=>calls.some(c=>c.a==='inbox')),false);
});
