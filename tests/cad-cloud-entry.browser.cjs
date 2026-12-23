'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const app='https://cad-company.fixture.invalid',project='https://cad-storage.fixture.invalid';
const endpoint=project+'/functions/v1/wow-cloud',signingPath='/storage/v1/object/sign/mark-robot-private/';
const scripts=['accounts-policy.js','modules/platform/cloud/installation.js','modules/platform/cloud/wow-cloud-client.js','operations-workspace.js',
  'cad-core.js','cad-recipe-core.js','cad-copy.js','cad-workspace.js','cad-cloud.js','cad-entry.js'];
const styles=['ui-identity.css','operations-workspace.css','cad-workspace.css'];
const grants=['manufacturing.view','files.view','files.edit','files.export'];
const cors={'access-control-allow-origin':app,'access-control-allow-methods':'GET, POST, OPTIONS',
  'access-control-allow-headers':'content-type, apikey, authorization'};
let db,browser,createFilesActions;
before(async()=>{
  const {createProviderTestDatabase}=await import('../supabase/testing/provider-fixtures.mjs');
  ({createFilesActions}=await import('../supabase/functions/wow-cloud/modules/files.mjs'));
  db=await createProviderTestDatabase();
  await db.exec(await readFile(path.join(root,'supabase/modules/files.sql'),'utf8'));
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
});
after(async()=>{await browser?.close();await db?.close();});

const button=(page,action)=>page.locator('[data-cad-action="'+action+'"]');
const field=(page,key)=>page.locator('[data-cad-field="'+key+'"]');
const cloudFile=(page,name)=>page.locator('.cad-cloud-file').filter({has:page.getByText(name,{exact:true})});
async function openSofaWorkshop(page){
  await button(page,'templates').click();
  await page.locator('dialog.cad-catalog-picker[open] [data-cad-action=sofaAssembly]').click();
  await page.locator('dialog.cad-seating-config[open]').waitFor();
}
async function openDrawer(page){
  const drawer=page.locator('.cad-command-drawer');
  if(!await drawer.evaluate(node=>node.open))await drawer.locator('summary').first().click();
}
async function openDrawingTools(page){
  await openDrawer(page);
  const draw=page.locator('.cad-command-drawer [data-cad-stage=draw]');
  if(await draw.count())await draw.click();
}
async function openProjectFiles(page){
  await openDrawer(page);
  const output=page.locator('.cad-command-drawer [data-cad-stage=output]');
  if(await output.count())await output.click();
  const files=button(page,'files');
  if(await files.getAttribute('aria-expanded')!=='true')await files.click();
  await page.locator('.cad-file-actions').waitFor();
}
async function chooseSeatingPreview(page){
  const tab=page.locator('dialog.cad-seating-config[open] [data-seating-tab=preview]');
  if(await tab.isVisible())await tab.click();
}
async function setLocal(page,patch){
  await page.evaluate(p=>{Object.assign(window.localActor,p);dispatchEvent(new Event('wf-account-access-change'));},patch);
}
async function fixture(t,{linked=false,shortToken=false,originPage='dashboard',viewport={width:320,height:850}}={}){
  const workspaceId=randomUUID(),people=new Map(),objects=new Map(),calls=[],reads=[],errors=[];
  await db.query('insert into public.wow_workspaces(id,name) values($1,$2)',[workspaceId,'Fixture furniture']);
  async function newAccount(username,role='custom'){
    const id=randomUUID(),sessionId=randomUUID(),permissions=[...grants];
    await db.query('insert into auth.users(id) values($1)',[id]);
    await db.query('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values($1,$2,$3,$4,$4,$5,$6::text[])',
      [id,workspaceId,id+'@fixture.invalid',username,role,permissions]);
    await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,id]);
    await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,id]);
    const account={sessionId,actor:{id,name:username,role,permissions,status:'active',sessionVersion:1}};
    people.set(username,account);return account;
  }
  const alice=await newAccount('designer',linked?'owner':'custom');
  const local=linked?{...alice.actor,id:'device-owner'}:alice.actor;
  const actions=createFilesActions({
    async moduleRpc(fn,act,payload){
      assert.equal(fn,'wow_files_service');
      return (await db.query('select public.wow_files_service($1,$2::jsonb) as value',[act,JSON.stringify(payload)])).rows[0].value;
    },
    storage:{
      async put(key,bytes){objects.set(key,Buffer.from(bytes));},
      async sign(key,ttl){
        assert.equal(ttl,60);assert.ok(objects.has(key));
        return project+signingPath+'companies/fixture-studio--'+workspaceId+'/'+key+'?token=synthetic-signature';
      }
    }
  });
  const context=await browser.newContext({viewport,hasTouch:true,serviceWorkers:'block'});
  const page=await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(e.message));
  t.after(async()=>{await context.close();assert.deepEqual(errors,[]);});
  await page.addInitScript(({endpoint,workspaceId,local,linked})=>{
    window.WOW_CLOUD_CONFIG={enabled:true,endpoint,workspaceId,publishableKey:'fixture-only'};
    window.localActor=local;
    window.S={products:[],invoices:[],lang:'en'};
    window.WFAccountAccess={isRemote:()=>!linked,can:key=>WFAccountPolicy.can(localActor,key),
      canRoute:route=>WFAccountPolicy.canRoute(localActor,route),service:{getSnapshot:()=>({configured:true,currentAccount:localActor})}};
    window.showPage=(id,push=true)=>{
      if(!WFAccountAccess.canRoute(id))return false;
      for(const node of document.querySelectorAll('.page'))node.classList.toggle('active',node.id==='page-'+id);
      if(push)history.pushState({page:id},'','#'+id);return true;
    };
    window.prompts=[];window.confirm=message=>{prompts.push(message);return true;};
  },{endpoint,workspaceId,local,linked});
  const state={corrupt:false,hold:null};
  function delayNext(action){
    const entered=Promise.withResolvers(),released=Promise.withResolvers();
    state.hold={action,entered:entered.resolve,wait:released.promise};
    t.after(released.resolve);
    return {entered:entered.promise,release:released.resolve};
  }
  async function act(user,action,body){
    return actions[action]({actor:{userId:user.actor.id,sessionId:user.sessionId},body});
  }
  async function seed(user,name,text){
    return (await act(user,'files.upload',{name,mime:'text/plain',data:Buffer.from(text).toString('base64'),requestId:randomUUID()})).file;
  }
  const html='<!doctype html><html lang="en" data-wf-account-state="ready"><head><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1">'+styles.map(s=>'<link rel="stylesheet" href="/'+s+'">').join('')+
    '<style>.page:not(.active){display:none}body{margin:0}</style></head><body><nav id="wf-nav-main"></nav>'+
    '<main id="mainContent"><section class="page active" id="page-dashboard"></section><section class="page" id="page-settings"></section></main>'+
    scripts.map(s=>'<script src="/'+s+'"></script>').join('')+'</body></html>';
  await context.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin===app){
      const file=url.pathname.slice(1);
      if(!file)return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
      if(/^cad-[a-z0-9-]+\.mjs$/.test(file))return route.fulfill({contentType:'text/javascript',path:path.join(root,file)});
      if(file==='modules/cad/advisor.mjs')return route.fulfill({contentType:'text/javascript',path:path.join(root,file)});
      if(scripts.includes(file)||styles.includes(file)||['assets/mark-face.svg','assets/mark-section/cad.webp'].includes(file))return route.fulfill({path:path.join(root,file)});
      return route.abort();
    }
    if(url.origin!==project)return route.abort();
    if(request.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    if(url.href===endpoint&&request.method()==='POST'){
      const body=request.postDataJSON(),action=body.action;
      calls.push(body);
      const user=action==='auth.signIn'?people.get(body.username):[...people.values()].find(person=>
        action==='auth.refresh'?body.refreshToken===person.sessionId:request.headers().authorization==='Bearer '+person.sessionId);
      let result;
      try{
        assert.ok(user,'synthetic session required');
        if(['auth.signIn','auth.refresh','session.snapshot'].includes(action)){
          result={workspaceId,identity:{currentAccount:user.actor,accounts:[user.actor],audit:[]},
            session:{access_token:user.sessionId,refresh_token:user.sessionId,
              expires_at:Math.floor(Date.now()/1000)+(shortToken&&action==='auth.signIn'?10:3600)}};
        }else if(action==='cad.aiStatus'&&user.actor.role==='owner')result={configured:true};
        else if(action==='cad.ask'&&user.actor.role==='owner')result={answer:'Begin with a template.'};
        else if(['files.upload','files.list','files.open'].includes(action))result=await act(user,action,body);
        else assert.fail('Unexpected action '+action);
      }catch(e){
        errors.push(action+' '+e.message);return route.fulfill({headers:cors,status:500,json:{ok:false,error:{code:'FIXTURE_ERROR'}}});
      }
      const response=JSON.stringify({ok:true,...result}),hold=state.hold;
      if(hold?.action===action){state.hold=null;hold.entered();await hold.wait;}
      return route.fulfill({headers:cors,contentType:'application/json',body:response});
    }
    if(url.pathname.startsWith(signingPath)&&request.method()==='GET'){
      reads.push(url);
      const prefix=signingPath+'companies/fixture-studio--'+workspaceId+'/';
      const bytes=url.pathname.startsWith(prefix)&&objects.get(url.pathname.slice(prefix.length));
      if(!bytes||url.searchParams.get('token')!=='synthetic-signature')return route.abort();
      const body=Buffer.from(bytes);if(state.corrupt)body[body.length-1]^=1;
      return route.fulfill({headers:cors,contentType:'text/plain; charset=utf-8',body});
    }
    return route.abort();
  });
  await page.goto(app+'/'+(linked?'':'?wf-cloud=employee&workspace='+workspaceId)+'#dashboard');
  await page.evaluate(async name=>{WFCloud.localIdentityChanged();await WFCloud.signIn({username:name,password:'fixture-only'});},alice.actor.name);
  if(originPage!=='dashboard')await page.evaluate(id=>showPage(id),originPage);
  await page.getByRole('button',{name:'Mark CAD',exact:true}).click();
  const drawer=page.locator('.cad-command-drawer');await drawer.waitFor({state:'attached'});
  if(!await drawer.evaluate(node=>node.open))await drawer.locator('summary').first().click();
  await button(page,'panel').waitFor();
  return {workspaceId,page,alice,objects,calls,reads,state,newAccount,delayNext,seed};
}

test('persisted pagehide and pageshow retain the active CAD workspace and edited draft',async t=>{
  const {page}=await fixture(t,{linked:true});
  await button(page,'panel').click();
  const width=field(page,'width');await width.fill('987');
  await page.locator('.cad-inspector [data-cad-action=apply]').click();
  await page.evaluate(()=>{
    window.retainedCad=document.querySelector('.wf-cad');
    window.retainedBoard=document.querySelector('.cad-board');
    dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
    dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
  });
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.ok(await page.evaluate(()=>retainedCad===document.querySelector('.wf-cad')&&retainedBoard===document.querySelector('.cad-board')));
  assert.equal(await width.inputValue(),'987');
  assert.equal(await page.locator('.cad-board [data-cad-shape]').count(),1);
  assert.equal(await page.locator('.cad-doc-state').getAttribute('data-dirty'),'true');
  await width.fill('1001');await page.locator('.cad-inspector [data-cad-action=apply]').click();
  assert.equal(await width.inputValue(),'1001');
});
test('browser Back unwinds category details and a recipe to the inline page, then its home card',async t=>{
  const {page}=await fixture(t,{linked:true,viewport:{width:390,height:844}});
  await page.locator('.cad-drawer-header [data-cad-action=closeToolPanel]').click();
  const card=page.locator('.cad-category-card[data-cad-category=dresser]');
  await card.tap();
  const section=page.locator('section.cad-category-page[data-cad-category=dresser]');
  assert.equal(await page.locator('dialog[open]').count(),0);
  const cut=section.locator('[data-catalog-id=console-skirt]');
  await cut.tap();
  const width=section.locator('[data-cad-field=catalog-width]');
  await width.waitFor();
  await page.goBack();await cut.waitFor();
  assert.equal(new URL(page.url()).hash,'#cad');
  const recipe=section.locator('[data-cad-action=entryConsole]');
  await recipe.tap();
  const editor=page.locator('dialog.cad-sheet-dialog[open]');
  await editor.locator('[data-cad-field=width]').fill('1430');
  await page.goBack();await recipe.waitFor();
  assert.equal(await page.locator('dialog[open]').count(),0);
  await recipe.tap();
  assert.equal(await editor.locator('[data-cad-field=width]').inputValue(),'1430');
  await page.goBack();await recipe.waitFor();
  await page.goBack();await card.waitFor();
  assert.equal(new URL(page.url()).hash,'#cad');
  await page.waitForFunction(()=>document.activeElement?.dataset.cadCategory==='dresser');
  assert.equal(await page.locator('.cad-exit-dialog').count(),0);
  await openDrawer(page);
  await button(page,'templates').click();await page.locator('dialog.cad-catalog-picker[open]').waitFor();
});
test('production CAD adapter checks company availability and reuses the reviewed question receipt',async t=>{
  const {page,calls}=await fixture(t,{linked:true,viewport:{width:1024,height:768}});
  await button(page,'stageAdvisor').click();
  const dialog=page.getByRole('dialog',{name:'Design stage assistant'}),draft=dialog.locator('textarea');
  await draft.fill('Which tool starts my drawing?');
  for(let i=0;i<2;i++){
    await dialog.getByRole('button',{name:'Send question'}).click();
    await dialog.getByText('Begin with a template.').waitFor();
  }
  const sent=calls.filter(r=>r.action==='cad.ask');
  assert.equal(calls.filter(r=>r.action==='cad.aiStatus').length,1);
  assert.equal(sent.length,2);assert.equal(sent[0].requestId,sent[1].requestId);
  assert.deepEqual(Object.keys(sent[0]).sort(),['action','context','lang','question','requestId']);
});
test('linked owner saves a private CAD copy to their real account and reopens its exact UTF-8 drawing through My Files',async t=>{
  const {workspaceId,page,alice,objects,calls,reads}=await fixture(t,{linked:true});
  const title='طاولة Atelier';
  await openProjectFiles(page);
  await field(page,'name').fill(title);await field(page,'name').press('Tab');
  await openDrawingTools(page);
  await button(page,'panel').tap();await field(page,'width').fill('875.125');await button(page,'apply').tap();
  await openProjectFiles(page);
  assert.equal(await button(page,'cloudSave').getAttribute('aria-label'),'Save private cloud copy');
  assert.equal(await button(page,'cloudOpen').getAttribute('aria-label'),'Open from My Files');
  await page.getByText('Each save adds a separate copy to My Files in your company account.',{exact:true}).waitFor();
  for(const control of ['cloudSave','cloudOpen']){
    const box=await button(page,control).boundingBox();assert.ok(box.x>=0&&box.x+box.width<=321&&box.height>=44);
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(calls.map(c=>c.action),['auth.signIn']);
  await button(page,'cloudSave').tap();
  await page.getByText('Private copy saved in My Files.',{exact:true}).waitFor();
  assert.equal(await page.locator('.cad-doc-state').getAttribute('data-dirty'),'false');
  const upload=calls.find(c=>c.action==='files.upload');
  assert.match(upload.requestId,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  const bytes=Buffer.from(upload.data,'base64'),drawing=JSON.parse(bytes.toString('utf8'));
  assert.equal(drawing.name,title);assert.equal(drawing.parts[0].width,875.125);assert.equal(upload.originalBytes,bytes.length);
  const digest=createHash('sha256').update(bytes).digest('hex');
  const stored=(await db.query('select id,owner_id,request_id,digest from wow_collab.files where workspace_id=$1',[workspaceId])).rows;
  assert.equal(stored.length,1);
  const id=stored[0].id,key=['files',workspaceId,alice.actor.id,id,digest].join('/');
  assert.deepEqual(stored[0],{id,owner_id:alice.actor.id,request_id:upload.requestId,digest});
  assert.deepEqual(objects.get(key),bytes);
  await openDrawingTools(page);await button(page,'circle').tap();assert.equal(await page.locator('[data-cad-shape]').count(),2);
  await openProjectFiles(page);await button(page,'cloudOpen').tap();
  const row=cloudFile(page,upload.name);await row.waitFor();assert.ok((await row.boundingBox()).height>=44);
  assert.equal(reads.length,0);await row.tap();
  await page.locator('.cad-doc-state[data-dirty="false"]').waitFor();
  assert.equal(await field(page,'width').inputValue(),'875.125');assert.equal(await field(page,'name').inputValue(),title);
  assert.equal(await page.locator('[data-cad-shape]').count(),1);assert.equal(await page.evaluate(()=>prompts.length),1);
  assert.deepEqual(calls.map(c=>c.action),['auth.signIn','files.upload','files.list','files.open']);
  assert.deepEqual(calls.at(-1),{action:'files.open',fileId:id,download:true});
  assert.equal(reads[0].pathname,signingPath+'companies/fixture-studio--'+workspaceId+'/'+key);
  assert.equal(reads[0].searchParams.get('download'),upload.name);
});

test('signed bytes with a bad digest or a valid digest but invalid CAD geometry preserve the edited drawing',async t=>{
  const {page,alice,calls,reads,state,seed}=await fixture(t);
  const valid={format:'mark-furniture-cad',version:1,units:'mm',name:'Stored design',parts:[]};
  await seed(alice,'Valid.markcad.json',JSON.stringify(valid));
  const impossibleCircle={type:'circle',id:'hole',name:'Hole',x:0,y:0,quantity:1,material:'',diameter:-40};
  await seed(alice,'Invalid.markcad.json',JSON.stringify({...valid,parts:[impossibleCircle]}));
  await button(page,'panel').click();await field(page,'width').fill('743.25');await button(page,'apply').click();
  await openProjectFiles(page);await button(page,'cloudOpen').click();
  for(const name of ['Valid.markcad.json','Invalid.markcad.json']){
    state.corrupt=name.startsWith('Valid');
    await cloudFile(page,name).click();
    await page.waitForFunction(key=>document.querySelector('.cad-cloud-status')?.textContent===WFCadCopy.en[key]&&
      !document.querySelector('[data-cad-action="cloudSave"]').disabled,state.corrupt?'invalidProject':'badGeometry');
    assert.equal(await field(page,'width').inputValue(),'743.25');
    assert.equal(await page.locator('[data-cad-shape]').count(),1);
    assert.equal(await page.locator('.cad-doc-state').getAttribute('data-dirty'),'true');
    assert.equal(await page.evaluate(()=>prompts.length),0);
  }
  assert.equal(reads.length,2);assert.deepEqual(calls.map(c=>c.action),['auth.signIn','files.list','files.open','files.open']);
});

test('company CAD requires both permission snapshots for each private action and current CAD authority',async t=>{
  const {page,alice,calls}=await fixture(t);
  for(const [local,cloud,save,open] of [
    [grants,['manufacturing.view','files.view','files.export'],false,true],
    [['manufacturing.view','files.view','files.edit'],grants,true,false],
    [grants,['manufacturing.view','files.edit','files.export'],false,false],
    [['manufacturing.view','files.edit','files.export'],grants,false,false],
    [grants,grants,true,true]
  ]){
    alice.actor.permissions=cloud;
    await page.evaluate(()=>WFCloud.refresh());
    await setLocal(page,{permissions:local});
    await openProjectFiles(page);
    assert.equal(await button(page,'cloudSave').isVisible(),save);assert.equal(await button(page,'cloudOpen').isVisible(),open);
    assert.ok(await button(page,'save').isVisible());assert.ok(await button(page,'open').isVisible());
  }
  alice.actor.permissions=['files.view','files.edit','files.export'];await page.evaluate(()=>WFCloud.refresh());
  await page.locator('.cad-locked').waitFor();
  assert.equal(await button(page,'cloudSave').count(),0);assert.equal(await button(page,'cloudOpen').count(),0);
  assert.ok(calls.every(c=>['auth.signIn','session.snapshot'].includes(c.action)));
});

test('a real token refresh that revokes cloud upload permission stops the send and retains the same actor’s edits',{timeout:30000},async t=>{
  const {page,alice,calls,delayNext}=await fixture(t,{shortToken:true});
  await button(page,'panel').click();await field(page,'width').fill('529.5');await button(page,'apply').click();
  await openProjectFiles(page);
  const gate=delayNext('auth.refresh');
  alice.actor.permissions=grants.filter(p=>p!=='files.edit');
  await button(page,'cloudSave').click();await gate.entered;
  const finished=page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON().action==='auth.refresh');
  gate.release();await (await finished).finished();
  // Drain promises queued by the refresh before checking the absence of a send.
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.deepEqual(calls.map(c=>c.action),['auth.signIn','auth.refresh']);
  assert.equal(await field(page,'width').inputValue(),'529.5');assert.equal(await page.locator('.cad-doc-state').getAttribute('data-dirty'),'true');
  assert.equal(await button(page,'cloudSave').count(),0);
});

test('switching account while files.open is in flight fences the old signed download and private list',{timeout:30000},async t=>{
  const {page,alice,calls,reads,newAccount,delayNext,seed}=await fixture(t);
  const bob=await newAccount('second-designer');
  await seed(alice,'First account only.markcad.json',JSON.stringify({format:'mark-furniture-cad',version:1,units:'mm',name:'Private project',parts:[]}));
  await openProjectFiles(page);await button(page,'cloudOpen').click();
  const gate=delayNext('files.open');await cloudFile(page,'First account only.markcad.json').click();await gate.entered;
  await page.evaluate(async account=>{
    window.localActor=account;await WFCloud.signIn({username:account.name,password:'fixture-only'});
  },bob.actor);
  await openDrawingTools(page);await button(page,'circle').click();
  const finished=page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON().action==='files.open');
  gate.release();await (await finished).finished();
  await openProjectFiles(page);await button(page,'cloudOpen').click();
  await page.getByText('No CAD copies on this page.',{exact:true}).waitFor();
  assert.equal(await page.locator('[data-cad-shape="circle"]').count(),1);
  assert.equal(await page.locator('.cad-doc-state').getAttribute('data-dirty'),'true');
  assert.ok(!(await page.locator('body').innerText()).includes('First account only'));
  assert.equal(reads.length,0);
  assert.deepEqual(calls.map(c=>c.action),['auth.signIn','files.list','files.open','auth.signIn','files.list']);
});

test('CAD back preserves the current drawing on Escape and confirms a dirty browser Back',async t=>{
  const {page}=await fixture(t,{linked:true});
  const back=page.locator('#page-cad [data-cad-action="backToMain"]');
  await openProjectFiles(page);await button(page,'files').click();
  await field(page,'name').fill('Desk draft');
  await page.locator('.cad-drawer-header [data-cad-action=closeToolPanel]').click();
  await back.click();
  const dialog=page.getByRole('dialog',{name:'Leave the drawing workspace?'});
  await dialog.waitFor();
  assert.equal(await dialog.getByRole('button',{name:'Continue drawing'}).evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'detached'});
  assert.equal(await back.evaluate(el=>el===document.activeElement),true);
  await openProjectFiles(page);await button(page,'files').click();
  await field(page,'name').fill('Unfinished desk');
  await page.goBack();await page.locator('.cad-command-drawer:not([open])').waitFor({state:'attached'});
  await page.goBack();
  await dialog.getByText('Your unsaved changes will be lost if you leave now.').waitFor();
  await page.evaluate(()=>window.addEventListener('click',()=>{window.cadRouteAfterDecision=location.hash;},{once:true}));
  await dialog.getByRole('button',{name:'Continue drawing'}).click();
  assert.equal(await page.evaluate(()=>window.cadRouteAfterDecision),'#cad','resuming the drawing restores its route during the decision');
  assert.equal(await field(page,'name').inputValue(),'Unfinished desk');
  assert.equal(new URL(page.url()).hash,'#cad');
  await page.goBack();
  await dialog.getByRole('button',{name:'Leave without saving'}).click();
  await page.locator('#page-dashboard.active').waitFor({state:'attached'});
  assert.equal(await page.evaluate(()=>prompts.length),0);
});

test('browser and visible Back unwind nested workshop views and retain pending measurements',async t=>{
  const {page}=await fixture(t,{linked:true});
  await openSofaWorkshop(page);
  const sofa=page.locator('dialog.cad-seating-config[open]');
  await sofa.locator('[data-cad-field="sofaWidth"]').fill('2375');
  await chooseSeatingPreview(page);
  await sofa.locator('[data-cad-action="seatingPreview5"]').click();
  await sofa.locator('[data-workshop-nest]').click();
  const sheet=page.locator('dialog[open]').filter({has:field(page,'sheetKerf')});
  await sheet.locator('[data-cad-field="sheetKerf"]').fill('4.25');
  await page.goBack();
  await sheet.waitFor({state:'detached'});
  assert.equal(await sofa.getAttribute('data-seating-view'),'5');
  assert.equal(await sofa.locator('[data-cad-field="sofaWidth"]').inputValue(),'2375');
  assert.equal(new URL(page.url()).hash,'#cad');
  await sofa.locator('[data-workshop-nest]').click();
  assert.equal(await sheet.locator('[data-cad-field="sheetKerf"]').inputValue(),'4.25');
  await sheet.locator('[data-cad-action="stepBack"]').click();
  await sofa.locator('[data-cad-action="stepBack"]').click();
  assert.equal(await sofa.getAttribute('data-seating-view'),'2');
  await page.goBack();
  await sofa.waitFor({state:'detached'});
  await openDrawer(page);await openSofaWorkshop(page);
  assert.equal(await sofa.locator('[data-cad-field="sofaWidth"]').inputValue(),'2375');
  await sofa.locator('[data-cad-action="cancel"]').click();
  await openDrawer(page);await openSofaWorkshop(page);
  assert.equal(await sofa.locator('[data-cad-field="sofaWidth"]').inputValue(),'2200');
  await sofa.locator('[data-cad-action="cancel"]').click();
  assert.equal(await page.locator('.cad-exit-dialog').count(),0);
});

test('browser Back leaves the compact model inspector and 3D before asking to leave a drawing',async t=>{
  const {page}=await fixture(t,{linked:true});
  await button(page,'panel').click();
  await button(page,'modelTree').click();
  await field(page,'width').fill('913.25');
  await page.goBack();
  assert.equal(await field(page,'width').inputValue(),'913.25');
  assert.equal(await page.locator('.cad-inspecting').count(),0);
  await button(page,'modelTree').click();await button(page,'apply').click();
  if(await page.locator('.cad-inspecting').count())await button(page,'returnCanvas').click();
  await page.locator('.cad-mode-switch [data-cad-action=photo3d]').click();
  await page.locator('.wf-cad[data-view="3"]').waitFor();
  await page.goBack();
  await page.locator('.wf-cad[data-view="2"]').waitFor();
  assert.equal(await page.locator('.cad-exit-dialog').count(),0);
  await page.goBack();
  await page.getByRole('button',{name:'Continue drawing'}).click();
  assert.equal(await field(page,'width').inputValue(),'913.25');
  assert.equal(new URL(page.url()).hash,'#cad');
});

test('an unfinished 3D drawing survives phone browser Back, resume and the exit guard',async t=>{
  const {page}=await fixture(t,{linked:true});
  await page.locator('.cad-drawer-header [data-cad-action=closeToolPanel]').click();
  await page.locator('.cad-mode-switch [data-cad-action=photo3d]').click();
  await button(page,'drawPlane').click();
  const points='0, 0\n240, 0\n240, 120';
  await field(page,'planeVertices').fill(points);await field(page,'previewThickness').fill('22.75');
  await page.goBack();await page.locator('.wf-cad[data-view="2"]').waitFor();
  await page.goBack();
  await page.getByRole('button',{name:'Continue drawing'}).click();
  await button(page,'resumePlane').click();
  assert.equal(await field(page,'planeVertices').inputValue(),points);
  assert.equal(await field(page,'previewThickness').inputValue(),'22.75');
  await button(page,'backToMain').click();
  await page.locator('.cad-mode-switch [data-cad-action=photo3d]').click();
  assert.equal(await field(page,'planeVertices').inputValue(),points);
  await page.locator('.cad-plane-controls [data-cad-action="cancel"]').click();
  await button(page,'backToMain').click();
  await button(page,'backToMain').click();
  assert.equal(await page.locator('.cad-exit-dialog').count(),0);
  await page.locator('#page-dashboard.active').waitFor({state:'attached'});
});

test('desktop toolbar leaves dirty CAD for the dashboard after confirmation, even when opened from settings',async t=>{
  const {page}=await fixture(t,{linked:true,originPage:'settings'});
  await page.setViewportSize({width:1280,height:850});
  await button(page,'panel').click();
  await button(page,'modelTree').click();
  await page.goBack();assert.equal(await page.locator('.cad-board').evaluate(node=>node===document.activeElement),true);
  await openProjectFiles(page);
  await button(page,'backToMain').click();assert.equal(await page.locator('.cad-file-actions').isVisible(),false);
  await button(page,'backToMain').click();assert.equal(await page.locator('.cad-command-drawer').evaluate(n=>n.open),false);
  await button(page,'backToMain').click();
  await page.locator('.cad-exit-dialog').getByRole('button',{name:'Leave without saving',exact:true}).click();
  await page.locator('#page-dashboard.active').waitFor({state:'attached'});
});

test('quick dimensions and unfinished 2D outlines survive Back and explicit discard remains available',async t=>{
  const {page}=await fixture(t,{linked:true,viewport:{width:1280,height:850}});
  await button(page,'panel').click();
  const width=page.locator('.cad-board [data-dimension="width"]').first();
  await width.click();
  await field(page,'quickDimension').fill('827.125');
  await page.goBack();
  await page.locator('.cad-dimension-dialog').waitFor({state:'detached'});
  await width.click({trial:true});
  await width.press('Enter');
  assert.equal(await field(page,'quickDimension').inputValue(),'827.125');
  await page.locator('.cad-dimension-dialog [data-cad-action="apply"]').click();
  assert.equal(await field(page,'width').inputValue(),'827.125');
  await openDrawer(page);await button(page,'outline').click();
  const points='0, 0\n400, 0\n400, 275';
  await field(page,'vertices').fill(points);
  await page.locator('.cad-board').focus();await page.keyboard.press('Escape');
  assert.equal(await field(page,'vertices').inputValue(),points);
  await page.goBack();await page.getByRole('button',{name:'Continue drawing'}).click();
  assert.equal(await field(page,'vertices').inputValue(),points);
  await page.locator('.cad-trace-actions [data-cad-action="cancel"]').click();
  assert.equal(await page.locator('.cad-board [data-cad-shape="outline"]').count(),0);
});

test('phone sofa exports a decodable moving turntable without changing the live camera',t=>checkPhoneTurntable(t,false));
test('phone turntable moves from the start even when the recorder start notification is delayed',t=>checkPhoneTurntable(t,true));
async function checkPhoneTurntable(t,delayStart){
  const {page}=await fixture(t,{linked:true}),requests=[],downloads=[];
  const canRecord=await page.evaluate(()=>!!HTMLCanvasElement.prototype.captureStream&&['video/mp4;codecs=avc1.42E01E','video/webm;codecs=vp8','video/mp4','video/webm'].some(type=>globalThis.MediaRecorder?.isTypeSupported?.(type)));
  if(!canRecord){t.skip('No native canvas video encoder on this browser');return;}
  // Delay only the notification. The real encoder starts capturing immediately.
  if(delayStart)await page.evaluate(()=>{
    window.MediaRecorder=class extends MediaRecorder{
      constructor(...args){
        super(...args);
        this.addEventListener('start',event=>{
          event.stopImmediatePropagation();
          setTimeout(()=>this.dispatchEvent(new Event('start')),3400);
        },{once:true});
      }
    };
  });
  page.on('request',r=>requests.push(r.url()));page.on('download',d=>downloads.push(d));
  await openSofaWorkshop(page);
  assert.equal(requests.some(url=>url.includes('cad-turntable.mjs')),false);
  await chooseSeatingPreview(page);
  await button(page,'seatingPreview3').tap();
  const preview=page.locator('dialog.cad-seating-config[open] .cad-seating-preview-options');
  const art=page.locator('.cad-seating-solid'),videoButton=preview.getByRole('button',{name:/^360° video · (MP4|WEBM)$/});
  await videoButton.waitFor();
  await art.press('ArrowRight');await art.press('+');
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const snapshot=()=>art.evaluate(canvas=>({angle:canvas.dataset.orbitAngle,pixels:canvas.toDataURL()}));
  const before=await snapshot();
  // Both native codecs can take a cold-start interval before their four-second recording.
  const [file]=await Promise.all([page.waitForEvent('download',{timeout:30000}),videoButton.tap()]).catch(async error=>{
    throw Error(error.message+' · '+await preview.locator('.cad-status').innerText());
  });
  assert.match(file.suggestedFilename(),/-360\.(mp4|webm)$/);
  const bytes=await readFile(await file.path());assert.ok(bytes.length>8000);
  if(process.env.CAD_TURNTABLE_SAMPLE)await file.saveAs(process.env.CAD_TURNTABLE_SAMPLE+(delayStart?'-delayed':'')+'.'+file.suggestedFilename().split('.').at(-1));
  const decoded=await page.evaluate(async ({base64,extension})=>{
    const video=document.createElement('video');video.muted=true;video.playsInline=true;
    const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],{type:'video/'+extension}));
    const surface=document.createElement('canvas');surface.width=96;surface.height=54;
    const ctx=surface.getContext('2d',{willReadFrequently:true});
    function decodedEvent(event,action){
      return new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>finish(Error('Video '+event+' timed out at '+video.currentTime+'s')),10000);
        const ready=()=>finish(),failed=()=>finish(Error(video.error?.message||'Video decode failed'));
        function finish(error){
          clearTimeout(timeout);video.removeEventListener(event,ready);video.removeEventListener('error',failed);
          if(error)reject(error);else resolve();
        }
        video.addEventListener(event,ready);video.addEventListener('error',failed);action();
      });
    }
    async function frame(at){
      await decodedEvent('seeked',()=>{video.currentTime=at;});
      ctx.drawImage(video,0,0,96,54);return ctx.getImageData(0,0,96,54).data;
    }
    try{
      await decodedEvent('loadeddata',()=>{video.src=url;});
      // A cold encoder can repeat the opening pose. Check movement throughout
      // the four-second clip and require two distinct changes of a visible sofa.
      let a;
      const moving=[],foreground=[];
      for(const at of [.1,1.2,2.2,3.2]){
        const b=await frame(at);
        let changed=0,visible=0;
        for(let i=0;i<b.length;i+=4){
          if(a&&Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])>35)changed++;
          if(b[i]<211&&b[i+1]<220)visible++;
        }
        if(a)moving.push(changed);
        foreground.push(visible);a=b;
      }
      return {width:video.videoWidth,height:video.videoHeight,moving,foreground};
    }finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url);}
  },{base64:bytes.toString('base64'),extension:file.suggestedFilename().split('.').at(-1)});
  assert.equal(decoded.width,960);assert.equal(decoded.height,540);
  assert.ok(decoded.moving.filter(count=>count>150).length>=2&&decoded.foreground.every(count=>count>200),JSON.stringify(decoded));
  assert.deepEqual(await snapshot(),before);
  const saveLink=preview.getByRole('link',{name:/^(MP4|WEBM) · 960 × 540$/});
  const [retry]=await Promise.all([page.waitForEvent('download'),saveLink.tap()]);
  assert.deepEqual(await readFile(await retry.path()),bytes);
  await videoButton.tap();await preview.getByRole('button',{name:'Cancel video',exact:true}).tap();
  await videoButton.waitFor();
  assert.equal(downloads.length,2);assert.deepEqual(await snapshot(),before);
}

test('a phone without a video encoder keeps the seating preview and omits its export action',async t=>{
  const {page}=await fixture(t,{linked:true});
  await page.evaluate(()=>Object.defineProperty(window,'MediaRecorder',{value:undefined}));
  await openSofaWorkshop(page);await chooseSeatingPreview(page);await button(page,'seatingPreview3').click();
  await page.waitForFunction(()=>Number(document.querySelector('.cad-seating-solid').dataset.renderedParts)>0);
  assert.equal(await button(page,'turntableVideo').isVisible(),false);
});

test('WebM exports the displayed upholstered stage when the device has no MP4 recorder',async t=>{
  const {page}=await fixture(t,{linked:true});
  const supported=await page.evaluate(()=>{
    if(!globalThis.MediaRecorder?.isTypeSupported||!HTMLCanvasElement.prototype.captureStream)return false;
    const supports=MediaRecorder.isTypeSupported.bind(MediaRecorder);
    MediaRecorder.isTypeSupported=type=>type.startsWith('video/webm')&&supports(type);
    return MediaRecorder.isTypeSupported('video/webm;codecs=vp8');
  });
  if(!supported){t.skip('No native VP8 recorder on this browser');return;}
  await openSofaWorkshop(page);await field(page,'sofaWidth').fill('2450');
  await chooseSeatingPreview(page);
  await button(page,'seatingPreview5').click();await page.locator('[data-stage="cover"]').click();
  const control=page.getByRole('button',{name:'360° video · WEBM'});
  const [file]=await Promise.all([page.waitForEvent('download',{timeout:18000}),control.click()]);
  assert.match(file.suggestedFilename(),/-360\.webm$/);
  const bytes=await readFile(await file.path());assert.equal(bytes.subarray(0,4).toString('hex'),'1a45dfa3');
  if(process.env.CAD_TURNTABLE_SAMPLE)await file.saveAs(process.env.CAD_TURNTABLE_SAMPLE+'-upholstery.webm');
  assert.equal(await page.locator('[data-stage="cover"]').getAttribute('aria-pressed'),'true');
  assert.equal(await field(page,'sofaWidth').inputValue(),'2450');
});

test('turntable recovers when MP4 is reported available but its encoder fails to start',async t=>{
  const {page}=await fixture(t,{linked:true});
  const usable=await page.evaluate(()=>{
    const Actual=globalThis.MediaRecorder;
    if(!Actual?.isTypeSupported('video/webm;codecs=vp8'))return false;
    window.MediaRecorder=class extends Actual{
      static isTypeSupported(type){return type.startsWith('video/mp4')||Actual.isTypeSupported(type);}
      constructor(stream,options){
        if(options.mimeType.startsWith('video/mp4'))throw new DOMException('Codec unavailable','NotSupportedError');
        super(stream,options);
      }
    };return true;
  });
  if(!usable){t.skip('VP8 encoder unavailable');return;}
  await openSofaWorkshop(page);await chooseSeatingPreview(page);await button(page,'seatingPreview3').click();
  const [file]=await Promise.all([page.waitForEvent('download',{timeout:24000}),button(page,'turntableVideo').click()]);
  assert.match(file.suggestedFilename(),/\.webm$/);assert.equal((await readFile(await file.path())).subarray(0,4).toString('hex'),'1a45dfa3');
  await page.getByRole('link',{name:'WEBM · 960 × 540'}).waitFor();
});
