'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const workspaceId='11111111-1111-4111-a111-111111111111',origin='https://company.invalid';
for(const [engine,width] of [[chromium,360],[webkit,820]])test('future application gates follow current company grants in '+engine.name(),async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:800},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(6000);
  let revision=1,allowedApps=['chat','showroom'],role='owner';
  await page.route('**/*',route=>{
    if(route.request().isNavigationRequest())return route.fulfill({contentType:'text/html',
      body:'<!doctype html><html lang="ar" dir="rtl"><body><main id="page-dashboard" class="page active"></main></body></html>'});
    if(route.request().url()!==origin+'/cloud')return route.abort();
    const account={id:'fixture',username:'user',role,status:'active',sessionVersion:1,
      permissions:role==='owner'?[]:['manufacturing.view','tasks.view']};
    return route.fulfill({json:{ok:true,workspaceId,identity:{revision,allowedApps,currentAccount:account,accounts:[account],audit:[]},
      session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}}});
  });
  async function open(app){
    await page.goto(origin+(app?'/'+app:'')+'/?wf-cloud=employee&workspace='+workspaceId);
    await page.evaluate(({origin,workspaceId,app})=>{
      if(app==='chat')window.WFMarkChatApp=true;
      else if(app)window.WFBusinessApp=app;
      window.WOW_CLOUD_CONFIG={enabled:true,endpoint:origin+'/cloud',publishableKey:'fixture',productionOrigin:origin,workspaceId};
    },{origin,workspaceId,app});
    const src=file=>path.resolve(__dirname,'..',file);
    for(const file of ['accounts-policy.js','accounts-data-policy.js','modules/platform/cloud/installation.js','modules/platform/cloud/wow-cloud-client.js','modules/business-apps/routes.js'])
      await page.addScriptTag({path:src(file)});
    await page.evaluate(async()=>{await WFCloud.signIn({username:'user',password:'fixture',rememberDevice:false});});
    await page.addScriptTag({path:src('accounts-access.js')});
    await page.addStyleTag({path:src('accounts-access.css')});
    await page.evaluate(()=>{WFAccountAccess.beforeInit().then(()=>window.started=true);});
  }
  await open('stock-v2');
  const gate=page.locator('dialog.wf-app-restricted');
  await gate.waitFor();
  for(let attempt=0;attempt<4;attempt++){
    await page.keyboard.press('Escape');
    assert.equal(await gate.evaluate(node=>node.matches(':modal')),true,'repeated back stays restricted');
  }
  // Simulate a host closing the top dialog without a cancelable DOM event.
  await gate.evaluate(node=>node.close());
  await page.locator('dialog.wf-app-restricted:modal').waitFor();
  assert.equal(await gate.locator('button:enabled').count(),2,'retry and sign out stay accessible');
  // Keep both actions reachable even when the device rotates while paused.
  for(const viewport of [{width:320,height:568},{width:568,height:320},{width,height:800}]){
    await page.setViewportSize(viewport);
    const box=await gate.boundingBox();
    assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=viewport.width&&box.y+box.height<=viewport.height);
    for(const action of await gate.locator('button:enabled').all()){
      await action.scrollIntoViewIfNeeded();
      const rect=await action.boundingBox();
      assert.ok(rect.height>=44&&rect.y>=0&&rect.y+rect.height<=viewport.height);
    }
  }
  const rights=()=>page.evaluate(()=>{
    const access=WFAccountAccess;let read=false,write=false;
    try{access.projectRead('products',[]);read=true;}catch{}
    try{access.finalizeWrite({store:'products',type:'put',value:{id:'p'}},null,{id:'p'});write=true;}catch{}
    return [access.appAllowed('stock-v2'),access.canRoute('dashboard'),access.canRoute('finance'),access.canRoute('chat'),read,write];
  });
  assert.deepEqual(await rights(),[false,false,false,false,false,false]);
  assert.deepEqual(await gate.locator('a').evaluateAll(links=>links.map(a=>a.pathname).sort()),['/chat/','/showroom/']);
  revision++;allowedApps=['stock-v2','chat'];await gate.locator('button').first().click();
  await page.waitForFunction(()=>window.started);await gate.waitFor({state:'detached'});
  assert.deepEqual(await rights(),[true,true,false,true,true,true]);
  revision++;allowedApps=['showroom'];await page.evaluate(()=>WFCloud.refresh());
  await gate.waitFor();assert.deepEqual(await rights(),[false,false,false,false,false,false]);
  role='carpentry';allowedApps=['mark'];await open('');
  await page.waitForFunction(()=>window.started);
  assert.equal(await page.evaluate(()=>WFAccountAccess.initialRoute('manufacturing')),'daily-tasks');
  role='owner';allowedApps=['mark','chat','showroom','accounting'];
  for(const app of ['accounting','showroom','chat','']){
    await open(app);await page.waitForFunction(()=>window.started);
    const business=app==='accounting'||app==='showroom';
    const result=await page.evaluate(async()=>{
      const access=WFAccountAccess;
      const controls=document.createElement('nav');
      controls.innerHTML='<button data-page="chat" data-wf-permission="chat.view"></button>'+
        '<button data-wf-module-route="chat"></button><button data-quick-route="#chat"></button>'+
        '<button onclick="showPage(\'chat\')"></button><a href="#chat">chat</a>';
      document.body.append(controls);
      let clicks=0;
      controls.addEventListener('click',event=>{clicks++;event.preventDefault();},true);
      window.showPage=()=>{};
      access.syncControls();await new Promise(requestAnimationFrame);
      for(const item of controls.children)item.click();
      return {grant:access.appAllowed('chat'),right:access.can('chat.view'),route:access.canRoute('chat'),
        hash:access.canRoute('#chat'),start:access.initialRoute('chat'),hashStart:access.initialRoute('#chat'),
        hidden:[...controls.children].filter(item=>getComputedStyle(item).display==='none').length,clicks};
    });
    assert.equal(result.grant,true);assert.equal(result.right,true);
    assert.equal(result.route,!business,app);assert.equal(result.hash,!business,app);
    assert.equal(result.start,business?'dashboard':'chat',app);
    assert.equal(result.hashStart,business?'dashboard':'#chat',app);
    assert.equal(result.hidden,business?5:0,app);assert.equal(result.clicks,business?0:5,app);
  }
  assert.deepEqual(errors,[]);
});
