'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
const common=['workflow-core.js','workflow-materials-core.js','workflow-copy.js','workflow-editor.js','workflow-operations-ui.js','workflow-workspace.js','cad-core.js','cad-recipe-core.js','cad-copy.js','cad-workspace.js'];
const cadStyles=['cad-workspace.css','cad-photo-ui.css','cad-vector-ui.css'];
const style=['ui-identity.css','workflow-workspace.css',...cadStyles,'operations-workspace.css','platform/dashboard.css','platform/manufacturing-control.css','platform/home-command-center.css'];
async function fixture(t,{platform=false,hash,width=390,lazyCad=false}={}){
 const shell=lazyCad?await require('node:fs/promises').readFile(path.join(root,'index.html'),'utf8'):'';
 const runtimeTags=lazyCad?shell.match(/<template id="cad-runtime-scripts">[\s\S]*?<\/template>/)[0]:'';
 const routeChrome=lazyCad?shell.match(/<style id="cad-route-chrome">[\s\S]*?<\/style>/)[0]:'';
 const startup=lazyCad?common.filter(file=>!file.startsWith('cad-')):common;
 const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium,browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width,height:900},hasTouch:true}),errors=[],calls=[],assets=new Map();
 page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 page.on('request',request=>{const filename=new URL(request.url()).pathname.slice(1);assets.set(filename,(assets.get(filename)||0)+1);});
 page.setDefaultTimeout(8000);
 const state={hold:null,pending:null,denied:false,statusDenied:false,statusUnavailable:false,listUnavailable:false,listDenied:false,listHold:false,listPending:[],listName:'Company A'};
 await page.addInitScript(({platform,a})=>{
  if(platform)return;
  window.person={id:'owner',role:'owner',permissions:[],status:'active',sessionVersion:1};window.generation=1;window.tenant=a;
  window.S={products:[{id:7,name:'Panel model'}],invoices:[],lang:'en'};
  window.WFAccountAccess={isRemote:()=>true,can:key=>WFAccountPolicy.can(person,key),canRoute:route=>WFAccountPolicy.canRoute(person,route),service:{getSnapshot:()=>({configured:true,currentAccount:person})}};
  window.WFCloud={getSnapshot:()=>({authenticated:true,workspaceId:tenant,userId:person.id,role:person.role,sessionVersion:person.sessionVersion,authGeneration:generation,currentAccount:person}),request:async(action,payload={},opts={})=>{
   opts.assertAuthorized?.();const response=await fetch('/service',{method:'POST',body:JSON.stringify({action,...payload})}),result=await response.json();opts.assertAuthorized?.();if(!response.ok)throw Object.assign(Error(result.error.code),{code:result.error.code});return result;
  }};
  window.showPage=function(id,push=true){if(!WFAccountAccess.canRoute(id))return false;for(const p of document.querySelectorAll('.page'))p.classList.toggle('active',p.id==='page-'+id);if(push)history.pushState({page:id},'','#'+id);return true;};
 },{platform,a});
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url()),file=u.pathname.slice(1);if(u.hostname!=='manufacturing-entry.fixture.invalid')return route.abort();
  if(file==='service'){
   const data=route.request().postDataJSON();calls.push(data);
   const op=data.action.replace(/^platform\./,'');let result={};
   if(op==='auth.signIn')result={session:{access_token:'fixture-founder',expires_at:Math.floor(Date.now()/1000)+3600},identity:{currentAccount:{id:'founder',name:'Founder',status:'active',sessionVersion:1}}};
   else if(op==='company.list'){
    const name=state.listName;if(state.listHold)await new Promise(resolve=>state.listPending.push(resolve));
    if(state.listDenied)return route.fulfill({status:403,json:{ok:false,error:{code:'ACCESS_DENIED'}}});
    if(state.listUnavailable)return route.fulfill({status:503,json:{ok:false,error:{code:'SERVICE_UNAVAILABLE'}}});
    result={companies:[{id:a,name,status:'active',accounts:1},{id:b,name:'Company B',status:'active',accounts:1}],total:2};
   }
   else if(op==='company.activation')result={state:'active',canRecover:false};
   else if(op==='workflow.context'){
    if(state.hold)await new Promise(r=>state.pending=r);
    if(state.denied)return route.fulfill({status:403,json:{ok:false,error:{code:'ACCESS_DENIED'}}});
    result={workspaceId:data.workspaceId,name:data.workspaceId===a?'Company A':'Company B',products:[{id:7,name:'Panel model'}],hasMore:false};
   }else if(op==='workflow.status'){
    if(state.statusUnavailable)return route.fulfill({status:503,json:{ok:false,error:{code:'SERVICE_UNAVAILABLE'}}});
    if(state.statusDenied)return route.fulfill({status:403,json:{ok:false,error:{code:'ACCESS_DENIED'}}});
    result={workspaceId:data.workspaceId||a,canDesign:true,canStart:true,canViewRuns:true,canViewMaterials:true,canViewInbox:!platform,canEditTasks:!platform,accounts:[{id:'owner',name:'Company owner',role:'owner'}],departments:[],departmentRevision:0,channels:{inApp:true,push:false,email:false,whatsapp:false,phone:false},automation:{revision:0,galleryDefinitionId:null,galleryTitle:null,pushEnabled:false,pushReady:false}};
   }else if(op==='workflow.recipes')result={items:[],catalog:[{id:'sheet',label:'MDF',unit:'m²'}]};
   else if(['workflow.definitions','workflow.runs','workflow.inbox'].includes(op))result={items:[],hasMore:false};
   else if(op==='workflow.materials')result={totals:[],unresolved:[],availability:'unknown'};
   else assert.fail('Unexpected operation '+op);
   return route.fulfill({json:{ok:true,...result}});
  }
  if(file.endsWith('wow-cloud-config.js'))return route.fulfill({contentType:'application/javascript',body:"window.WOW_CLOUD_CONFIG={workspaceId:'home',endpoint:'/service',publishableKey:'fixture'}"});
  if(file==='platform/'&&platform)return route.fulfill({path:path.join(root,'platform/index.html'),contentType:'text/html; charset=utf-8'});
  if(!file&&!platform)return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="en" data-wf-account-state="ready"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+style.filter(s=>!s.startsWith('platform')&&(!lazyCad||!cadStyles.includes(s))).map(s=>'<link rel="stylesheet" href="/'+s+'">').join('')+routeChrome+'<style>.page:not(.active){display:none}body{margin:0}</style>'+runtimeTags+'</head><body><nav class="navbar">Navigation</nav><nav id="bottomNav">Bottom</nav><aside class="sidebar"><nav id="wf-nav-main"></nav></aside><main id="mainContent"><section class="page active" id="page-dashboard"></section></main>'+['accounts-policy.js','operations-workspace.js',...startup,'cad-entry.js'].map(s=>'<script src="/'+s+'"></script>').join('')+'</body></html>'});
  if([...common,...style,'modules/cad/bedroom-controls.css','modules/cad/bedroom-type-picker.css','cad-cloud.js','accounts-policy.js','operations-workspace.js','cad-entry.js','platform/dashboard.js','platform/manufacturing-control.js','assets/mark-face.svg'].includes(file))return route.fulfill({path:path.join(root,file)});
  if(['cad-face-sketch.mjs','cad-materials.mjs','cad-assembly-tools.mjs','cad-joint-adhesive.mjs',
   'modules/cad/bedroom-suppliers.mjs','modules/cad/bedroom-back-decors.mjs','modules/cad/runtime-loader.mjs'].includes(file))return route.fulfill({path:path.join(root,file),contentType:'text/javascript'});
  return route.abort();
 });
 await page.goto('https://manufacturing-entry.fixture.invalid/'+(platform?'platform/':'')+(hash||'#dashboard'));
 if(platform){await page.locator('#lang').selectOption('en');await page.getByLabel('Founder username').fill('fixture');await page.getByLabel('Password',{exact:true}).fill('synthetic-password');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.locator('.platform-account-bar').waitFor();}
 return {page,calls,state,assets};
}
const cad=(p,key)=>p.locator('[data-cad-action="'+key+'"]');
test('company and founder open the local React Native shortcut guide and invoke the original pan command',async t=>{
 for(const platform of [false,true]){
  const {page}=await fixture(t,{platform,hash:platform?'#manufacturing':'#dashboard',width:platform?1024:320});
  let requests=0,flutter=0;
  await page.route('**/modules/cad/shortcut-guide.web.mjs*',route=>{
    requests++;return route.fulfill({path:path.join(root,'modules/cad/shortcut-guide.web.mjs'),contentType:'text/javascript'});
  });
  page.on('request',request=>{if(request.url().includes('device-tools-flutter'))flutter++;});
  if(platform){
   await page.getByLabel('Company',{exact:true}).selectOption(a);
   await page.getByRole('button',{name:'Mark CAD',exact:true}).click();
  }else await page.locator('[data-page=cad]').click();
  await openCommands(page);
  assert.equal(requests,0);
  await openShortcuts(page);
  const guide=page.locator('.cad-shortcut-browser');
  const search=guide.getByRole('textbox');
  await search.fill('pan');
  assert.equal(await guide.getByRole('button',{name:/Pan.*H/i}).count(),1);
  const trigger=guide.getByRole('button',{name:'Open shortcut palette'});
  for(let i=0;i<4;i++){
   await trigger.tap();
   const palette=page.getByRole('dialog',{name:'Drawing shortcuts'});
   await palette.waitFor();
   await page.keyboard.press('Escape');
   await palette.waitFor({state:'hidden'});
   // Radix restores focus after the dialog has unmounted. Observe the actual
   // return to the same trigger instead of sampling the gap after Escape.
   await trigger.and(page.locator(':focus')).waitFor({state:'visible',timeout:1000});
   assert.equal(await trigger.evaluate(el=>el===document.activeElement),true);
  }
  await page.context().setOffline(true);
  await trigger.tap();
  const palette=page.getByRole('dialog',{name:'Drawing shortcuts'});
  await palette.getByRole('textbox').fill('pan');
  await palette.getByRole('button',{name:/Pan.*H/i}).tap();
  await page.waitForFunction(()=>document.querySelector('.wf-cad').dataset.tool==='pan');
  assert.equal(requests,1);assert.equal(flutter,0);
 }
});
test('localized shortcut list remains available when the optional React asset is unavailable',async t=>{
 const {page}=await fixture(t,{width:390});
 let fail;
 const failed=new Promise(resolve=>fail=resolve);
 await page.route('**/modules/cad/shortcut-guide.web.mjs*',route=>{fail();return route.abort();});
 await page.locator('[data-page=cad]').click();await openCommands(page);
 await openShortcuts(page);await failed;
 assert.ok(await page.locator('.cad-key-guide dl').isVisible());
 assert.equal(await page.locator('.cad-key-guide dt').count(),9);
 assert.equal(await page.locator('.cad-shortcut-browser input').count(),0);
});
test('CAD runtime stays off the dashboard and retries a failed dependency on demand',async t=>{
 const {page}=await fixture(t,{lazyCad:true});
 assert.equal(await page.evaluate(()=>typeof WFCadWorkspace),'undefined');
 const counts=new Map();
 page.on('request',request=>{
   const file=new URL(request.url()).pathname.slice(1);
   counts.set(file,(counts.get(file)||0)+1);
 });
 await page.route('**/cad-copy.js*',route=>route.abort(),{times:1});
 await page.route('**/modules/cad/runtime-loader.mjs*',route=>route.abort(),{times:1});
 await page.locator('[data-page="cad"]').click();
 const retry=page.getByRole('button',{name:'Retry',exact:true});await retry.waitFor();
 assert.equal(await page.locator('.cad-board').count(),0);
 await Promise.all([page.waitForRequest('**/cad-copy.js*'),retry.click()]);await retry.waitFor();
 await retry.click();await page.locator('.cad-category-card[data-cad-category=sofa]').waitFor();
 assert.equal(counts.get('cad-core.js'),1);assert.equal(counts.get('cad-copy.js'),2);
 await openCommands(page);await cad(page,'panel').click();await page.locator('.cad-board [data-cad-shape=panel]').waitFor();
});
test('CAD styles stay off the company and founder start screens and retry before mounting a drawing',async t=>{
 for(const platform of [false,true]){
  const {page,assets}=await fixture(t,{platform,lazyCad:!platform,hash:platform?'#manufacturing':'#dashboard'});
  assert.ok(cadStyles.every(name=>!assets.has(name)));
  await page.route('**/cad-workspace.css*',route=>route.abort(),{times:1});
  if(platform){
   await page.getByLabel('Company',{exact:true}).selectOption(a);
   await page.getByRole('button',{name:'Mark CAD',exact:true}).click();
  }else await page.locator('[data-page="cad"]').click();
  const retry=page.getByRole('button',{name:'Retry',exact:true});
  await retry.waitFor();
  assert.equal(await page.locator('.cad-board').count(),0);
  if(!platform){
   assert.equal(await page.locator('.navbar').isVisible(),false);
   assert.equal(await page.locator('#bottomNav').isVisible(),false);
   assert.equal(await page.locator('.sidebar').isVisible(),false);
   assert.equal(await page.locator('.wf-cad-route-title').evaluate(title=>title.getBoundingClientRect().height),1);
  }
  assert.equal(await page.evaluate(()=>typeof WFCadWorkspace),'object');
  await retry.click();
  if(platform)await page.locator('.pm-workspace .wf-cad').waitFor();
  else await page.locator('.cad-category-card[data-cad-category=sofa]').waitFor();
  assert.equal(assets.get('cad-workspace.css'),2);
  assert.equal(assets.get('cad-photo-ui.css'),1);
  assert.equal(assets.get('cad-vector-ui.css'),platform?undefined:1);
  assert.deepEqual(await page.evaluate(()=>Array.from(document.styleSheets).filter(sheet=>/\/cad-(workspace|photo-ui|vector-ui)\.css\?/.test(sheet.href||'')).map(sheet=>new URL(sheet.href).pathname)),
    platform?['/cad-workspace.css','/cad-photo-ui.css']:['/cad-workspace.css','/cad-photo-ui.css','/cad-vector-ui.css']);
 }
});
test('leaving or losing authorization while delayed CAD loads never opens a stale drawing',async t=>{
 const {page}=await fixture(t,{lazyCad:true});
 let start,release;const started=new Promise(r=>{start=r;}),gate=new Promise(r=>{release=r;});
 await page.route('**/cad-workspace.js*',async route=>{start();await gate;await route.fallback();});
 await page.locator('[data-page="cad"]').click();await started;
 await page.getByRole('button',{name:'Back',exact:true}).click();
 await page.locator('#page-dashboard.active').waitFor({state:'attached'});
 release();await page.waitForFunction(()=>typeof WFCadWorkspace!=='undefined');
 assert.equal(await page.locator('.cad-board').count(),0);
 await page.evaluate(()=>document.documentElement.dataset.wfAccountState='locked');
 await page.locator('[data-page="cad"]').click();await page.locator('.cad-locked').waitFor();
 assert.equal(await page.locator('.cad-board').count(),0);
 await page.evaluate(()=>document.documentElement.dataset.wfAccountState='ready');
 await page.locator('.cad-category-card[data-cad-category=sofa]').waitFor();
});
async function openShortcuts(page){
 const jump=page.locator('.cad-command-drawer .cad-section-jump');
 if(await jump.count())await jump.selectOption('shortcutHelp');
 const guide=page.locator('.cad-key-guide');
 if(!await guide.evaluate(node=>node.open))await guide.locator(':scope > summary').click();
}
async function openCommands(page){const drawer=page.locator('.cad-command-drawer');await drawer.waitFor({state:'attached'});if(!await drawer.evaluate(node=>node.open))await drawer.locator('summary').first().click();}
async function leaveCleanDrawing(page){
 await cad(page,'backToMain').click();
 await page.locator('#page-dashboard.active').waitFor({state:'attached'});
 assert.equal(await page.locator('.cad-exit-dialog').count(),0,'an unchanged drawing returns directly to the dashboard');
}
test('CAD canvas shortcuts, history and model properties survive rotation and fullscreen fallback',async t=>{
 const {page}=await fixture(t,{width:390});
 await page.locator('[data-page="cad"]').click();await openCommands(page);await cad(page,'panel').click();
 const board=page.locator('.cad-board'),aside=page.locator('.cad-aside'),row=aside.locator('.cad-part-row[aria-pressed="true"]');
 await board.focus();await page.keyboard.press('h');assert.equal(await page.locator('.wf-cad').getAttribute('data-tool'),'pan');
 await page.keyboard.press('v');assert.equal(await page.locator('.wf-cad').getAttribute('data-tool'),'select');
 await page.keyboard.press('Control+z');assert.equal(await row.count(),0);
 await page.keyboard.press('Control+y');assert.equal(await row.count(),1);
 for(const size of [{width:390,height:844},{width:844,height:390},{width:768,height:1024},{width:1366,height:768}]){
   await page.setViewportSize(size);
   const rect=await board.boundingBox();
   assert.ok(rect.width>=size.width*.55&&rect.height>=size.height*.66,JSON.stringify({size,rect}));
   await cad(page,'modelTree').click();
   assert.equal(await row.evaluate(el=>el===document.activeElement),true);
   const width=aside.locator('[data-cad-field="width"]');
   await width.fill(String(size.width));await cad(page,'apply').click();
   assert.equal(await width.inputValue(),String(size.width));
   if(await cad(page,'returnCanvas').isVisible())await cad(page,'returnCanvas').click();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 }
 await board.focus();await page.keyboard.press('s');
 assert.equal(await page.locator('.wf-cad').getAttribute('data-tool'),'outline');
 await page.keyboard.press('Escape');assert.equal(await page.locator('.wf-cad').getAttribute('data-tool'),'select');
 if(await page.evaluate(()=>document.fullscreenEnabled)){
   await cad(page,'fullscreen').click();await page.waitForFunction(()=>document.fullscreenElement?.classList.contains('wf-cad'));
   const drawing=page.locator('.cad-board.cad-presentation-visual'),exit=page.locator('.cad-presentation-exit');
   await drawing.tap();await exit.tap();await page.waitForFunction(()=>!document.fullscreenElement);
   await exit.waitFor({state:'detached'});
   assert.equal(await cad(page,'fullscreen').getAttribute('aria-pressed'),'false');
 }
 await page.evaluate(()=>Object.defineProperty(document.querySelector('.wf-cad'),'requestFullscreen',{value:()=>Promise.reject(new Error('unsupported'))}));
 await cad(page,'fullscreen').click();assert.equal(await cad(page,'fullscreen').getAttribute('aria-pressed'),'true');
 await page.keyboard.press('Escape');assert.equal(await cad(page,'fullscreen').getAttribute('aria-pressed'),'false');
});
test('CAD route uses a compact back button and restores navigation on return',async t=>{
 const {page}=await fixture(t);assert.equal(await page.locator('.navbar').isVisible(),true);assert.equal(await page.locator('#bottomNav').isVisible(),true);
 await page.locator('[data-page="cad"]').click();
 assert.equal(await page.locator('.navbar').isVisible(),false);assert.equal(await page.locator('#bottomNav').isVisible(),false);
 assert.equal(await page.locator('#page-cad > .wf-heading-row').isVisible(),false);
 const drawing=await page.locator('.cad-board').boundingBox();assert.ok(drawing.height>=720,`Expected at least 80% of 900px viewport, got ${drawing.height}`);
 await page.screenshot({path:path.join(root,'..','cad-route-phone.png')});
 assert.equal(await cad(page,'fullscreen').count(),1);assert.equal(await cad(page,'fullscreen').innerText(),'');
 await leaveCleanDrawing(page);
 assert.equal(await page.locator('.navbar').isVisible(),true);assert.equal(await page.locator('#bottomNav').isVisible(),true);
});
test('Arabic phone CAD shows a template and its drawer without app navigation',async t=>{
 const {page}=await fixture(t);await page.evaluate(()=>{S.lang='ar';document.documentElement.lang='ar';document.documentElement.dir='rtl';});
 await page.locator('[data-page="cad"]').click();
 assert.equal(await page.locator('.cad-quick-tools [data-cad-action=coffeeQuick],.cad-quick-tools [data-cad-action=seatingQuick]').count(),0);
 await page.locator('.cad-category-card[data-cad-category=coffee-table]').click();
 await page.locator('section.cad-category-page [data-cad-action=coffeeTable]').click();
 const table=page.locator('.cad-table-workbench[open]');
 await table.locator('[data-cad-field=tableProfile]').selectOption('circle');
 await table.locator('[data-cad-field=sofaWidth]').fill('850');
 assert.equal(await table.locator('[data-table-support]').count(),4);
 await table.locator('details').filter({has:page.locator('[data-cad-action=exportDxf]')}).locator('summary').click();
 const [file]=await Promise.all([page.waitForEvent('download'),table.locator('[data-cad-action=exportDxf]').click()]);
 const dxf=await require('node:fs/promises').readFile(await file.path(),'utf8');
 const result=require('../cad-core').importDxf(dxf);
 assert.equal(result.parts.length,5);
 assert.equal(result.parts[0].diameter,850);
 await table.locator('[data-cad-action=applySeating3d]').click();
 const preview=page.locator('.cad-inline-preview');
 await preview.locator('[data-solid-face]').first().waitFor();
 assert.equal(await preview.locator('[data-scene-part]').evaluateAll(nodes=>new Set(nodes.map(n=>n.dataset.scenePart)).size),5);
 await page.locator('.cad-mode-switch [data-cad-action=drawingView]').click();
 assert.equal(await page.locator('[data-cad-shape]').count(),5);
 await openCommands(page);await cad(page,'templates').click();await cad(page,'shelf').click();
 assert.ok(await page.locator('[data-cad-shape]').count()>0);assert.equal(await page.locator('.navbar').isVisible(),false);assert.equal(await page.locator('#bottomNav').isVisible(),false);
 await page.screenshot({path:path.join(root,'..','cad-route-ar-phone.png')});
 await openCommands(page);await page.screenshot({path:path.join(root,'..','cad-route-ar-drawer.png')});
});
test('Admin CAD responds to the dashboard theme while a company drawing stays mounted',async t=>{
 const {page}=await fixture(t,{platform:true,hash:'#manufacturing/'+a+'/cad',width:390});
 const cad=page.locator('.wf-cad');await cad.waitFor();
 const paint=()=>cad.evaluate(n=>[getComputedStyle(n).color,getComputedStyle(n).backgroundColor]);
 await page.evaluate(()=>document.documentElement.dataset.theme='light');
 const light=await paint();
 await page.evaluate(()=>document.documentElement.dataset.theme='dark');
 assert.notDeepEqual(await paint(),light,JSON.stringify(await cad.evaluate(n=>{
   const parents=[];for(let at=n;at;at=at.parentElement)parents.push([at.tagName,at.id,at.className]);
   return {parents,theme:document.documentElement.dataset.theme,background:getComputedStyle(n).getPropertyValue('--bg')};
 })));
 assert.ok((await cad.evaluate(n=>getComputedStyle(n).colorScheme)).includes('dark'));
 await page.evaluate(()=>document.documentElement.dataset.theme='light');
 assert.deepEqual(await paint(),light);
});
test('floating CAD controls respect interface direction and remain reachable',async t=>{
 for(const lang of ['ar','en'])for(const width of [320,360,768,1440]){
  const {page}=await fixture(t,{width});await page.evaluate(lang=>{S.lang=lang;document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';},lang);
  await page.locator('[data-page="cad"]').click();
  const rectangles=await page.evaluate(()=>{
   const rect=s=>{const b=document.querySelector(s).getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom};};
   return {back:rect('[data-cad-action="backToMain"]'),drawer:rect('.cad-command-drawer > summary'),mode:rect('.cad-view-tools > .cad-mode-switch'),full:rect('[data-cad-action="fullscreen"]')};
  });
  for(const [name,r] of Object.entries(rectangles))assert.ok(r.left>=0&&r.right<=width&&r.top>=0&&r.bottom<=900,`${lang} ${width} ${name}: ${JSON.stringify(r)}`);
  assert.equal(rectangles.back.left>width/2,lang==='ar',`${lang} ${width} back position`);
  const overlap=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
  assert.equal(overlap(rectangles.drawer,rectangles.mode),false);assert.equal(overlap(rectangles.drawer,rectangles.full),false);
  const drawer=page.locator('.cad-command-drawer'),board=page.locator('.cad-board');
  if(await drawer.evaluate(node=>node.open))await drawer.locator('.cad-drawer-header [data-cad-action=closeToolPanel]').click();
  const closed=await board.boundingBox();
  await openCommands(page);const panel=await page.locator('.cad-command-panel').boundingBox();
  const upper=await board.boundingBox();
  assert.ok(upper.height<closed.height&&upper.y+upper.height<=panel.y+2&&panel.width>=upper.width*.95,JSON.stringify({width,closed,upper,panel}));
  // Both controls share a moving drawer. Sequential browser round trips can
  // compare different frames of its entrance and report a false 4px gap.
  const row=await page.locator('.cad-command-panel').evaluate(panel=>{
   const measure=key=>{
    const {y,height}=panel.querySelector('[data-cad-action="'+key+'"]').getBoundingClientRect();
    return {y,height};
   };
   return {shape:measure('panel'),rounded:measure('rounded')};
  });
  const {shape,rounded}=row;
  assert.ok(Math.abs(shape.y-rounded.y)<=3&&shape.height>=44&&rounded.height>=44,JSON.stringify({lang,width,...row}));
  await cad(page,'outline').click();assert.equal(await drawer.evaluate(node=>node.open),false);
  assert.deepEqual(await board.boundingBox(),closed);
  assert.ok(panel.x>=0&&panel.x+panel.width<=width+1,`${lang} ${width} command panel`);
 }
});
async function waitForList(state,count=1){
 const deadline=Date.now()+5000;
 while(state.listPending.length<count){assert.ok(Date.now()<deadline,'the directory request must reach its controlled response');await new Promise(resolve=>setTimeout(resolve,10));}
}

test('company CAD is a real route; cancelled browser Back keeps one prompt, matching URL and drawing',async t=>{
 const {page}=await fixture(t);await page.evaluate(()=>history.replaceState({page:'dashboard'},'','#dashboard'));
 await page.locator('[data-page="cad"]').click();await openCommands(page);await cad(page,'panel').click();assert.equal(await page.locator('[data-cad-shape]').count(),1);
 await page.goBack();const confirmation=page.locator('.cad-exit-dialog[open]');await confirmation.waitFor();
 await confirmation.getByRole('button',{name:'Continue drawing'}).click();await confirmation.waitFor({state:'detached'});
 await page.waitForURL('**/#cad');assert.equal(await page.locator('#page-cad.active').count(),1);assert.equal(await page.locator('[data-cad-shape]').count(),1);
 await page.context().setOffline(true);await page.locator('[data-cad-field="width"]').fill('512');await cad(page,'apply').click();await page.context().setOffline(false);
 assert.equal(await page.locator('[data-cad-field="width"]').inputValue(),'512');
 await page.evaluate(()=>{person={...person,sessionVersion:2};generation++;dispatchEvent(new Event('wf-cloud-session-change'));});
 assert.equal(await page.locator('[data-cad-shape]').count(),0);
});

test('founder CAD starts only after context authorization and keeps the same drawing through offline and language changes',async t=>{
 const {page,state,calls}=await fixture(t,{platform:true,hash:'#manufacturing'});
 assert.equal(await page.locator('.platform-section-menu > a').count(),6);
 state.hold=true;await page.getByLabel('Company',{exact:true}).selectOption(a);await page.waitForTimeout(20);
 assert.equal(await page.getByRole('button',{name:'Mark CAD',exact:true}).isDisabled(),true);assert.equal(await page.locator('.wf-cad').count(),0);
 state.hold=false;state.pending();await page.getByRole('button',{name:'Mark CAD',exact:true}).click();await openCommands(page);await cad(page,'panel').click();
 await page.context().setOffline(true);assert.equal(await page.locator('[data-cad-shape]').count(),1);
 await page.locator('[data-cad-field="width"]').fill('734.5');await cad(page,'apply').click();
 let prompts=0;page.on('dialog',dialog=>{prompts++;void dialog.dismiss();});await page.locator('#lang').selectOption('ar');
 assert.equal(prompts,0);assert.equal(await page.locator('.wf-cad').getAttribute('dir'),'rtl');assert.equal(await page.locator('[data-cad-field="width"]').inputValue(),'734.5');
 await page.context().setOffline(false);await page.waitForTimeout(150);
 assert.equal(await page.locator('[data-cad-field="width"]').inputValue(),'734.5');assert.equal(await page.locator('[data-cad-shape]').count(),1);
 assert.equal(calls.some(c=>c.action.endsWith('recipe.save')),false);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
});
test('founder loads CAD on demand, retries a failed script and preserves a dirty drawing when switching is cancelled',async t=>{
 const {page}=await fixture(t,{platform:true,hash:'#manufacturing'});
 assert.equal(await page.evaluate(()=>typeof WFCadWorkspace),'undefined');
 await page.getByLabel('Company',{exact:true}).selectOption(a);
 await page.locator('.ww-tabs').waitFor();assert.equal(await page.evaluate(()=>typeof WFCadWorkspace),'undefined');
 await page.route('**/cad-copy.js*',route=>route.abort(),{times:1});
 await page.getByRole('button',{name:'Mark CAD',exact:true}).click();
 await page.locator('.pm-workspace').getByRole('button',{name:'Retry',exact:true}).click();
 await openCommands(page);await cad(page,'panel').click();
 page.once('dialog',dialog=>dialog.dismiss());
 await page.getByLabel('Company',{exact:true}).selectOption(b);
 assert.equal(await page.getByLabel('Company',{exact:true}).inputValue(),a);
 assert.equal(await page.locator('.cad-board [data-cad-shape]').count(),1);
});
test('delayed CAD assets cannot reopen an abandoned founder view or company',async t=>{
 const {page,calls}=await fixture(t,{platform:true,hash:'#manufacturing'});
 let start,release;const started=new Promise(r=>{start=r;}),gate=new Promise(r=>{release=r;});
 await page.route('**/cad-workspace.js*',async route=>{start();await gate;await route.fallback();});
 const company=page.getByLabel('Company',{exact:true});
 await company.selectOption(a);await page.getByRole('button',{name:'Mark CAD',exact:true}).click();await started;
 await company.selectOption(b);await page.getByRole('button',{name:'Workflows & production',exact:true}).click();
 await page.locator('.ww-tabs').waitFor();release();await page.waitForFunction(()=>typeof WFCadWorkspace!=='undefined');
 assert.equal(await page.locator('.cad-board').count(),0);assert.equal(await company.inputValue(),b);
 await page.getByRole('button',{name:'Mark CAD',exact:true}).click();await openCommands(page);await cad(page,'panel').click();
 await cad(page,'handoff').click();await page.locator('[data-cad-field=model]').waitFor();
 assert.equal(calls.filter(c=>c.action==='platform.workflow.recipes').at(-1).workspaceId,b);
});

test('founder CAD handoff opens an authorized real recipe draft and preserves the drawing when destination loading fails',async t=>{
 const {page,state,calls}=await fixture(t,{platform:true,hash:'#manufacturing/'+a+'/cad',width:1200});
 await openCommands(page);await cad(page,'panel').click();await page.locator('[data-cad-field="width"]').fill('1000');await page.locator('[data-cad-field="height"]').fill('500');await cad(page,'apply').click();
 await openCommands(page);const [download]=await Promise.all([page.waitForEvent('download'),cad(page,'save').click()]);assert.match(download.suggestedFilename(),/markcad\.json$/);
 await cad(page,'handoff').click();await page.locator('[data-cad-field="model"]').selectOption('0');await page.locator('[data-cad-field="catalog"]').selectOption('0');
 state.statusUnavailable=true;await cad(page,'review').click();await page.waitForFunction(()=>document.querySelector('.wf-cad > .cad-status')?.textContent===WFCadCopy.en.failed&&document.querySelector('[data-cad-action="review"]')?.disabled===false);
 assert.equal(await page.locator('[data-cad-shape]').count(),1);assert.equal(await page.locator('[data-cad-field="width"]').inputValue(),'1000');
 assert.equal(await page.locator('[data-cad-field="model"]').inputValue(),'0');assert.equal(await page.locator('[data-cad-field="catalog"]').inputValue(),'0');assert.equal(await page.locator('.ww-shell').count(),0);
 state.statusUnavailable=false;await cad(page,'review').click();
 await page.locator('.ww-tabs [data-tab="recipes"][aria-current="page"]').waitFor();await page.getByRole('button',{name:'Accept recipe',exact:true}).waitFor();
 assert.equal(await page.getByLabel('Quantity',{exact:true}).inputValue(),'0.5');
 assert.equal(calls.some(c=>c.action.endsWith('recipe.save')),false);assert.equal(await page.locator('.wf-cad').count(),0);
});

test('a founder can leave a translated CAD view offline and refresh the visible destination on reconnect',async t=>{
 const {page,state,calls}=await fixture(t,{platform:true,hash:'#manufacturing/'+a+'/cad'});await openCommands(page);await cad(page,'panel').click();await page.locator('#lang').selectOption('ar');
 await page.context().setOffline(true);let prompts=0;page.on('dialog',dialog=>{prompts++;void dialog.accept();});
 await page.locator('.platform-section-menu > a[href="#home"]').click();await page.waitForFunction(()=>location.hash==='#home');
 await page.locator('#platform-page-home').waitFor({state:'visible'});
 assert.equal(await page.locator('#platform-page-home').isVisible(),true);assert.equal(await page.locator('#platform-page-manufacturing').isVisible(),false);assert.equal(prompts,1);
 const before=calls.filter(c=>c.action==='platform.company.list').length;state.listUnavailable=true;await page.context().setOffline(false);
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('SERVICE_UNAVAILABLE'));
 assert.equal(calls.filter(c=>c.action==='platform.company.list').length,before+1);assert.equal(await page.locator('#platform-page-home').isVisible(),true);assert.equal(new URL(page.url()).hash,'#home');
 await page.evaluate(()=>{window.retainedHome=document.querySelector('#platform-page-home');});state.listUnavailable=false;await page.evaluate(()=>dispatchEvent(new Event('online')));
 await page.waitForFunction(()=>!retainedHome.isConnected&&document.querySelector('#platform-page-home')?.hidden===false);
 assert.equal(await page.locator('html').getAttribute('lang'),'ar');assert.equal(await page.locator('#status').textContent(),'');assert.equal(prompts,1);
});

test('a transient directory failure retains the rendered founder authority for a new manufacturing view',async t=>{
 const {page,state}=await fixture(t,{platform:true,hash:'#home',width:1200});state.listUnavailable=true;await page.locator('#lang').selectOption('ar');
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('SERVICE_UNAVAILABLE'));
 assert.equal(await page.locator('#platform-page-home').isVisible(),true);
 await page.locator('#platform-page-home a.pm-entry').click();await page.locator('.pm-company select').waitFor();
 assert.equal(await page.locator('.pm-company select').isEnabled(),true);await page.locator('.pm-company select').selectOption(a);
 await page.locator('.ww-tabs').waitFor();await page.locator('.pm-modes button').nth(1).click();await openCommands(page);await cad(page,'panel').click();assert.equal(await page.locator('[data-cad-shape]').count(),1);
});

test('a delayed directory refresh cannot replace a newer founder drawing or ask again to discard it',async t=>{
 const {page,state}=await fixture(t,{platform:true,hash:'#home',width:1200});state.listHold=true;await page.locator('#lang').selectOption('ar');
 await page.waitForFunction(()=>document.documentElement.lang==='ar');await waitForList(state);
 await page.locator('#platform-page-home a.pm-entry').click();await page.locator('.pm-company select').waitFor();assert.equal(await page.locator('.pm-company select').isEnabled(),true);
 await page.locator('.pm-company select').selectOption(a);await page.locator('.ww-tabs').waitFor();await page.locator('.pm-modes button').nth(1).click();await openCommands(page);await cad(page,'panel').click();
 await page.locator('[data-cad-field="width"]').fill('812.125');await cad(page,'apply').click();let prompts=0;page.on('dialog',dialog=>{prompts++;void dialog.dismiss();});
 const response=page.waitForResponse(r=>r.url().endsWith('/service')&&r.request().postDataJSON().action==='platform.company.list');state.listHold=false;state.listPending.shift()();await (await response).finished();await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.equal(await page.locator('[data-cad-shape]').count(),1);assert.equal(await page.locator('[data-cad-field="width"]').inputValue(),'812.125');assert.equal(prompts,0);assert.equal(new URL(page.url()).hash,'#manufacturing');
});

test('only the latest directory response may replace the founder shell and old authority cannot restore it',async t=>{
 const {page,state}=await fixture(t,{platform:true,hash:'#home',width:1200});state.listHold=true;state.listName='Older directory';await page.locator('#lang').selectOption('ar');
 await waitForList(state);state.listName='Latest directory';await page.locator('#lang').selectOption('tr');
 await waitForList(state,2);
 const settle=async release=>{const response=page.waitForResponse(r=>r.url().endsWith('/service')&&r.request().postDataJSON().action==='platform.company.list');release();await (await response).finished();await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));};
 await settle(state.listPending[1]);assert.equal(await page.getByText('Latest directory',{exact:true}).count()>0,true);await settle(state.listPending[0]);
 assert.equal(await page.getByText('Older directory',{exact:true}).count(),0);assert.equal(await page.locator('html').getAttribute('lang'),'tr');
 state.listPending=[];await page.locator('#lang').selectOption('fr');await waitForList(state);
 await page.evaluate(()=>dispatchEvent(new Event('pagehide')));await settle(state.listPending[0]);assert.equal(await page.locator('.platform-account-bar').count(),0);assert.equal(await page.locator('.platform-company-card').count(),0);
});

test('a directory authorization rejection still clears the founder session and explains the required access',async t=>{
 const {page,state}=await fixture(t,{platform:true,hash:'#home'});state.listDenied=true;await page.locator('#lang').selectOption('ar');
 await page.locator('.platform-login').waitFor();assert.equal(await page.locator('.platform-account-bar').count(),0);assert.match(await page.locator('#status').textContent(),/صلاحية مؤسس المنصة/);
});

test('a successful directory refresh respects a clean workspace that temporarily blocks departure',async t=>{
 const {page,state}=await fixture(t,{platform:true,hash:'#home',width:1200});await page.evaluate(id=>{
  const service=WFPlatformManufacturing;window.pendingWorkflowSave=false;
  window.WFPlatformManufacturing={...service,mount(options){const instance=service.mount(options),leave=instance.canLeave;instance.canLeave=()=>!pendingWorkflowSave&&leave();window.trackedManufacturing=instance;return instance;}};
  location.hash='#manufacturing/'+id+'/cad';
 },a);await openCommands(page);await cad(page,'panel').click();await openCommands(page);await Promise.all([page.waitForEvent('download'),cad(page,'save').click()]);assert.equal(await page.evaluate(()=>trackedManufacturing.hasUnsavedChanges()),false);
 state.listHold=true;await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await waitForList(state);await page.evaluate(()=>{pendingWorkflowSave=true;});
 const response=page.waitForResponse(r=>r.url().endsWith('/service')&&r.request().postDataJSON().action==='platform.company.list');state.listHold=false;state.listPending.shift()();await (await response).finished();await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.equal(await page.locator('[data-cad-shape]').count(),1);assert.equal(await page.evaluate(()=>trackedManufacturing.canLeave()),false);
});

test('CAD tool tab docks to a new edge without opening and remembers the position',async t=>{
 const {page}=await fixture(t,{width:390});
 await page.locator('[data-page="cad"]').click();
 const handle=page.locator('.cad-command-drawer > summary'),drawer=page.locator('.cad-command-drawer');
 const box=await handle.boundingBox(),end=box.x<195?385:5;
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
 await page.mouse.move(end,320,{steps:12});await page.mouse.up();
 assert.equal(await drawer.evaluate(e=>e.open),false);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('mark-cad.tool-dock.v1')));
 assert.equal(saved.edge,end===385?'right':'left');
 await handle.click();assert.equal(await drawer.evaluate(e=>e.open),true);
 const panel=await page.locator('.cad-command-panel').boundingBox();
 assert.ok(panel.width>=390*.9&&panel.width<=391);
});

test('route dock follows the grab point freely, then snaps, persists and keeps native keyboard toggling',async t=>{
 const {page}=await fixture(t,{width:390});await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('[data-page="cad"]').click();
 const stage=page.locator('#page-cad.active .cad-stage'),handle=stage.locator('.cad-command-drawer > summary');
 const rect=await stage.boundingBox(),start=await handle.boundingBox();
 const grabX=start.width*.32,grabY=start.height*.67,x=rect.x+rect.width*.62,y=rect.y+rect.height*.4;
 await page.mouse.move(start.x+grabX,start.y+grabY);await page.mouse.down();await page.mouse.move(x,y,{steps:8});
 const mid=await handle.boundingBox();
 assert.ok(Math.abs(mid.x+grabX-x)<2&&Math.abs(mid.y+grabY-y)<2,JSON.stringify({rect,mid,x,y}));
 assert.equal(await page.evaluate(()=>localStorage.getItem('mark-cad.tool-dock.v1')),null);
 await handle.evaluate(node=>node.addEventListener('pointerup',()=>{window.snapAnimations=node.getAnimations().length;},{once:true}));
 await page.mouse.up();
 assert.ok(await page.evaluate(()=>window.snapAnimations>0));
 await handle.evaluate(node=>Promise.all(node.getAnimations().map(animation=>animation.finished)));
 const end=await handle.boundingBox();assert.ok(Math.abs(end.x+end.width-rect.x-rect.width)<2);
 assert.equal(await handle.evaluate(n=>n.parentElement.open),false);
 await handle.focus();await page.keyboard.press('Enter');assert.equal(await handle.evaluate(n=>n.parentElement.open),true);
 await page.keyboard.press('Space');assert.equal(await handle.evaluate(n=>n.parentElement.open),false);
 await leaveCleanDrawing(page);
 await page.locator('[data-page="cad"]').click();
 const reopened=await handle.boundingBox();assert.ok(Math.abs(reopened.x-end.x)<2&&Math.abs(reopened.y-end.y)<2);
});

test('RTL route dock cancels a drag and uses no snap animation with reduced motion',async t=>{
 const {page}=await fixture(t,{width:360});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(()=>{S.lang='ar';document.documentElement.lang='ar';document.documentElement.dir='rtl';});
 await page.locator('[data-page="cad"]').click();
 const stage=page.locator('#page-cad.active .cad-stage'),handle=stage.locator('.cad-command-drawer > summary');
 const rect=await stage.boundingBox(),start=await handle.boundingBox();
 const startX=start.x+start.width/2,startY=start.y+start.height/2;
 await page.mouse.move(startX,startY);await page.mouse.down();await page.mouse.move(rect.x+50,rect.y+60,{steps:8});
 await handle.evaluate(node=>node.dispatchEvent(new PointerEvent('pointercancel',{pointerId:1,bubbles:true})));
 await page.mouse.up();
 assert.equal(await handle.evaluate(n=>n.parentElement.open),false);assert.equal(await page.evaluate(()=>localStorage.getItem('mark-cad.tool-dock.v1')),null);
 const cancelled=await handle.boundingBox();assert.ok(Math.abs(cancelled.x-start.x)<2&&Math.abs(cancelled.y-start.y)<2);
 await page.mouse.move(startX,startY);await page.mouse.down();await page.mouse.move(rect.x+rect.width*.55,rect.y+54,{steps:6});await page.mouse.up();
 assert.equal(await handle.evaluate(n=>n.getAnimations().length),0);
 const settled=await handle.boundingBox();assert.ok(Math.abs(settled.y-rect.y)<2);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('mark-cad.tool-dock.v1')).edge),'top');
 await handle.tap();assert.equal(await handle.evaluate(n=>n.parentElement.open),true);
});
