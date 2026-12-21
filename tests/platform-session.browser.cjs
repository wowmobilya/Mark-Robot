const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright'),{mkdtemp,rm}=require('node:fs/promises'),{tmpdir}=require('node:os'),path=require('node:path'),{randomUUID}=require('node:crypto');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
const launchOptions={headless:true,...(engine===chromium&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})};
const origin='https://founder-continuation.test',delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const deferred=()=>{let resolve;const promise=new Promise(done=>{resolve=done;});return {promise,resolve};};
const files=new Set(['platform/dashboard.js','platform/dashboard.css','platform/admin-shell.js','platform/preferences.js','platform/account-password.js','platform/account-password.css','platform/company-inspect.js','platform/company-inspect.css','ui-identity.css']);
async function fixture(context,{locks=false}={}){
  const state={workspace:randomUUID(),founder:randomUUID(),version:1,status:'active',refresh:'',access:'',revision:0,events:[],inFlight:0,maxInFlight:0,permitted:true,revoked:false,lifetime:3600,refreshHook:null,probeHook:null,transient:false};
  const install=async target=>{
    await target.addInitScript(({locks})=>{if(!locks)Object.defineProperty(Navigator.prototype,'locks',{configurable:true,get:()=>undefined});try{localStorage.setItem('wf_lang','en');}catch{}},{locks});
    await target.route('**/*',async route=>{
      const url=new URL(route.request().url()),file=url.pathname.slice(1);
      if(url.origin!==origin)return route.abort();
      if(file.endsWith('wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({endpoint:origin+'/api',workspaceId:state.workspace,publishableKey:'public-fixture'})});
      if(file==='api'){
        const body=route.request().postDataJSON();state.events.push({action:body.action,refresh:body.refreshToken,authorization:route.request().headers().authorization});
        const send=options=>route.fulfill(options).catch(()=>{});
        if(['auth.signIn','auth.refresh'].includes(body.action)){
          if(body.action==='auth.signIn')assert.equal(body.founderOnly,true);
          if(body.action==='auth.refresh'){
            state.inFlight++;state.maxInFlight=Math.max(state.maxInFlight,state.inFlight);
            try{
              if(state.refreshHook)await state.refreshHook(body);
              if(state.transient)return await send({status:503,json:{ok:false}});
              if(state.revoked||body.refreshToken!==state.refresh)return await send({status:401,json:{ok:false}});
            }finally{state.inFlight--;}
          }
          state.refresh=randomUUID();state.access='fixture-access-'+(++state.revision);
          return send({json:{ok:true,workspaceId:state.workspace,identity:{currentAccount:{id:state.founder,name:'Verified Founder',status:state.status,sessionVersion:state.version}},
            session:{access_token:state.access,refresh_token:state.refresh,expires_at:Math.floor((state.now??Date.now())/1000)+state.lifetime}}});
        }
        if(body.action==='platform.company.list'){
          if(state.probeHook)await state.probeHook(body);
          return send({status:state.permitted?200:403,json:state.permitted?{ok:true,total:0,companies:[]}:{ok:false,error:{code:'ACCESS_DENIED'}}});
        }
        if(body.action==='platform.company.create'&&state.createHook)return state.createHook(route,body);
        if(body.action==='accounts.changePassword'&&state.passwordHook)return state.passwordHook(route,body);
        if(body.action==='auth.signOut'){state.refresh='';return send({json:{ok:true}});}
        return send({json:{ok:true,plans:[],cases:[],unreadCases:0}});
      }
      if(file==='platform/'||file==='platform/index.html')return route.fulfill({path:path.join(__dirname,'../platform/index.html')});
      if(files.has(file))return route.fulfill({path:path.join(__dirname,'..',file)});
      return route.abort();
    });
  };
  await install(context);return {state,install};
}
async function open(context){const page=await context.newPage();page.setDefaultTimeout(6000);await page.goto(origin+'/platform/');await page.locator('#lang').selectOption('en',{force:true});return page;}
async function signIn(page,remember=true){
  await page.getByLabel('Founder username').fill('founder.fixture');await page.getByLabel('Password',{exact:true}).fill('fixture-password-only');
  const choice=page.locator('.platform-remember input');await choice.setChecked(remember);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.locator('.wf-founder-check').waitFor();
}
const continuation=page=>page.evaluate(()=>{const key=Object.keys(localStorage).find(key=>key.startsWith('wow.platform.remember.v1:'));return key?{key,value:JSON.parse(localStorage.getItem(key))}:null;});
async function signOut(page){
  await page.evaluate(()=>{void WFPlatformLogout();});await page.locator('.platform-signout-dialog button[value="confirm"]').click();await page.locator('.platform-login').waitFor();
}
test('founder continuation survives a real browser process restart without Web Locks and still requires a live founder gate',async()=>{
  const profile=await mkdtemp(path.join(tmpdir(),'mark-founder-session-'));let context;
  try{
    context=await engine.launchPersistentContext(profile,{...launchOptions,serviceWorkers:'block'});const f=await fixture(context),page=await open(context);
    assert.equal(await page.locator('.platform-remember input').isChecked(),true);
    assert.equal(await page.evaluate(()=>typeof navigator.locks),'undefined');await signIn(page);
    const first=await continuation(page);assert(first&&first.value.refresh);assert.equal(first.value.until,undefined);
    assert.deepEqual(Object.keys(first.value).sort(),['id','refresh','userId','verifiedAt','version']);
    assert.equal(await page.evaluate(()=>JSON.stringify([Object.values(localStorage),Object.values(sessionStorage)]).includes('fixture-password-only')),false);
    assert.equal(await page.evaluate(()=>Object.values(localStorage).join().includes('fixture-access-')),false);
    // Migrate a still-valid provider continuation from the old seven-day envelope.
    await page.evaluate(({key,value})=>{delete value.verifiedAt;value.until=Date.now()-8*86400000;localStorage.setItem(key,JSON.stringify(value));},first);
    await context.close();context=null;
    const gate=deferred();f.state.probeHook=()=>gate.promise;
    context=await engine.launchPersistentContext(profile,{...launchOptions,serviceWorkers:'block'});await f.install(context);
    const reopened=await context.newPage();await reopened.goto(origin+'/platform/');
    await reopened.waitForFunction(()=>document.querySelector('.platform-server-startup'));
    assert.equal(await reopened.locator('.wf-founder-check').count(),0,'saved bytes alone do not authorize a founder screen');
    for(let i=0;i<100&&!f.state.events.some(row=>row.action==='auth.refresh');i++)await delay(20);
    assert(f.state.events.some(row=>row.action==='auth.refresh'));gate.resolve();await reopened.locator('.wf-founder-check').waitFor();
    const restored=await continuation(reopened);assert.equal(restored.value.id,first.value.id);assert.notEqual(restored.value.refresh,first.value.refresh);
    assert.equal(restored.value.userId,f.state.founder);assert.equal(restored.value.until,undefined);assert(restored.value.verifiedAt>0);
  }finally{await context?.close();await rm(profile,{recursive:true,force:true});}
});
test('the IndexedDB fallback serializes two founder rotations and a late reply cannot undo explicit sign-out',async()=>{
  const browser=await engine.launch(launchOptions);try{
    const context=await browser.newContext({serviceWorkers:'block'}),f=await fixture(context),main=await open(context);await signIn(main);
    const held=deferred(),entered=deferred();let starts=0;
    f.state.refreshHook=async()=>{starts++;if(starts===1){entered.resolve();await held.promise;}else await delay(50);};
    const [a,b]=await Promise.all([context.newPage(),context.newPage()]);
    await Promise.all([a.goto(origin+'/platform/'),b.goto(origin+'/platform/')]);await entered.promise;await delay(250);
    assert.equal(starts,1,'a second tab cannot submit the same single-use refresh token');held.resolve();
    await Promise.all([a.locator('.wf-founder-check').waitFor(),b.locator('.wf-founder-check').waitFor()]);
    assert.equal(starts,2);assert.equal(f.state.maxInFlight,1);
    const pending=deferred(),pendingEntered=deferred();f.state.refreshHook=async()=>{pendingEntered.resolve();await pending.promise;};
    const last=await context.newPage();await last.goto(origin+'/platform/');await pendingEntered.promise;
    await signOut(main);await Promise.all([a.locator('.platform-login').waitFor(),b.locator('.platform-login').waitFor(),last.locator('.platform-login').waitFor()]);
    pending.resolve();await delay(150);assert.equal(await continuation(main),null);
    for(const page of [main,a,b,last])assert.equal(await page.locator('.wf-founder-check').count(),0);
    assert(f.state.events.some(row=>row.action==='auth.signOut'));
  }finally{await browser.close();}
});
test('renewal keeps the actual dirty form, pauses expired authority on a transient failure and resumes in place',async()=>{
  const browser=await engine.launch(launchOptions);try{
    const context=await browser.newContext({serviceWorkers:'block'}),f=await fixture(context,{locks:true}),page=await context.newPage();
    f.state.now=Date.now();f.state.lifetime=90;await page.clock.install({time:new Date(f.state.now)});await page.goto(origin+'/platform/');await page.locator('#lang').selectOption('en',{force:true});await signIn(page);
    await page.evaluate(()=>{location.hash='companies';});await page.locator('.platform-create-panel>summary').click();const input=page.getByLabel('Company name',{exact:true});await input.fill('Unsent company draft');
    await input.evaluate(node=>{window.originalFounderDraft=node;});
    f.state.now+=61000;await page.clock.fastForward(61000);
    await page.waitForFunction(()=>{const key=Object.keys(localStorage).find(k=>k.startsWith('wow.platform.remember.v1:'));return JSON.parse(localStorage.getItem(key)).verifiedAt>Date.now()-2000;});
    assert.equal(await input.inputValue(),'Unsent company draft');assert.equal(await input.evaluate(node=>node===window.originalFounderDraft),true);
    const lastGood=await continuation(page);
    await page.evaluate(({actor,companyId,accountId})=>{
      const company={id:companyId,name:'Private modal company'};
      WFPlatformCompanyInspector.open({company,language:'en',request:async()=>({readOnly:true,workspace:company,section:'summary',offset:0,total:0,items:[],summary:{recordsByType:{},accounts:1,registeredDevices:0,unclosedSessions:0,galleryOrders:0,files:0}})});
      WFPlatformAccountPassword.open({company,actorId:actor,language:'en',request:async()=>({readOnly:true,workspace:company,section:'accounts',offset:0,total:1,items:[{id:accountId,name:'Private employee',username:'private.employee',role:'worker',status:'active'}]})});
    },{actor:f.state.founder,companyId:randomUUID(),accountId:randomUUID()});
    const external=page.locator('.platform-account-password-dialog');await external.locator('select option').nth(1).waitFor({state:'attached'});
    await external.locator('select').selectOption({index:1});await external.locator('input[autocomplete="new-password"]').first().fill('private modal draft');
    assert.equal(await external.evaluate(node=>node.parentNode===document.body),true);
    assert.equal(await page.locator('body > .wf-inspect').count(),1);
    f.state.transient=true;f.state.now+=61000;await page.clock.fastForward(61000);
    await page.getByText('Could not reach the server. Check your network and try again.',{exact:true}).waitFor();
    assert.equal(await input.inputValue(),'Unsent company draft');assert.equal(await input.isVisible(),true,'the still-valid session remains usable while its next renewal retries');
    f.state.now+=31000;await page.clock.fastForward(31000);assert.equal(await page.locator('#content').getAttribute('data-session-state'),'verifying');assert.equal(await input.isVisible(),false);
    assert.equal(await external.count(),0,'expiry closes the genuine password dialog outside #content');assert.equal(await page.locator('body > .wf-inspect').count(),0);
    assert.equal(await input.inputValue(),'Unsent company draft');assert.equal(await page.locator('.platform-login').count(),0,'a transient network issue does not discard the live form or ask for a password');
    assert.equal((await continuation(page)).value.id,lastGood.value.id);
    f.state.transient=false;await page.evaluate(()=>dispatchEvent(new Event('online')));await page.waitForFunction(()=>!document.querySelector('#content').hidden);
    assert.equal(await input.inputValue(),'Unsent company draft');assert.equal(await input.evaluate(node=>node===window.originalFounderDraft),true);assert.equal(await page.locator('.wf-founder-check').isVisible(),true);
  }finally{await browser.close();}
});
test('a delayed old-bearer authorization denial cannot retire a freshly verified founder continuation',async()=>{
  const browser=await engine.launch(launchOptions);try{
    const context=await browser.newContext({serviceWorkers:'block'}),f=await fixture(context),page=await open(context);await signIn(page);
    await page.evaluate(()=>{location.hash='companies';});await page.locator('.platform-create-panel>summary').click();const name=page.getByLabel('Company name',{exact:true});await name.fill('Unsent company draft');
    await name.evaluate(node=>{window.originalFounderDraft=node;});
    const entered=deferred(),release=deferred();f.state.createHook=async route=>{entered.resolve();await release.promise;await route.fulfill({status:401,json:{ok:false}});};
    await page.getByRole('button',{name:'Create company',exact:true}).click();await entered.promise;
    const previous=await continuation(page);await page.evaluate(()=>dispatchEvent(new Event('online')));
    await page.waitForFunction(previous=>{const key=Object.keys(localStorage).find(k=>k.startsWith('wow.platform.remember.v1:'));return JSON.parse(localStorage.getItem(key)).refresh!==previous;},previous.value.refresh);
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='');await delay(50);
    const fresh=await continuation(page);release.resolve();await page.getByRole('button',{name:'Create company',exact:true}).waitFor();
    await page.waitForFunction(()=>!document.querySelector('.platform-create-form button[type=submit]').disabled);
    assert.equal((await continuation(page)).value.refresh,fresh.value.refresh);assert.equal(await page.locator('.wf-founder-check').isVisible(),true);
    assert.equal(await name.inputValue(),'Unsent company draft');assert.equal(await name.evaluate(node=>node===window.originalFounderDraft),true);
    assert.equal(f.state.events.filter(row=>row.action==='platform.company.create').length,1,'the mutation is never replayed');
  }finally{await browser.close();}
});
for(const mode of ['in-flight company mutation','already superseded company bearer','founder password'])test('a sibling-tab rotation survives a stale denial: '+mode,async()=>{
  const browser=await engine.launch(launchOptions);try{
    const context=await browser.newContext({serviceWorkers:'block'}),f=await fixture(context),page=await open(context);await signIn(page);
    const password=mode==='founder password';let input,submit;
    if(password){
      await page.evaluate(()=>{location.hash='settings';});const form=page.locator('.platform-password-settings');await form.locator('summary').click();
      await form.getByLabel('Current password',{exact:true}).fill('fixture-password-only');input=form.getByLabel('New password (12–128 characters)',{exact:true});await input.fill('Unsent-private-password');
      await form.getByLabel('Confirm new password',{exact:true}).fill('Unsent-private-password');submit=form.getByRole('button',{name:'Change password',exact:true});
    }else{
      await page.evaluate(()=>{location.hash='companies';});await page.locator('.platform-create-panel>summary').click();input=page.getByLabel('Company name',{exact:true});await input.fill('Unsent company draft');submit=page.getByRole('button',{name:'Create company',exact:true});
    }
    const draft=await input.inputValue();await input.evaluate(node=>{window.originalFounderDraft=node;});
    const entered=deferred(),release=deferred(),hook=async route=>{entered.resolve();await release.promise;await route.fulfill({status:401,json:{ok:false}});};
    if(password)f.state.passwordHook=hook;else f.state.createHook=hook;
    const before=await continuation(page);let peer;
    const rotatePeer=async()=>{peer=await context.newPage();await peer.goto(origin+'/platform/');await peer.locator('.wf-founder-check').waitFor();};
    if(mode==='already superseded company bearer')await rotatePeer();
    await submit.click();await entered.promise;
    if(!peer)await rotatePeer();
    const winning=await continuation(peer);assert.notEqual(winning.value.refresh,before.value.refresh);
    const reverify=deferred(),reverifyEntered=deferred();f.state.refreshHook=async body=>{assert.equal(body.refreshToken,winning.value.refresh);reverifyEntered.resolve();await reverify.promise;};
    release.resolve();await reverifyEntered.promise;
    assert.equal((await continuation(peer)).value.refresh,winning.value.refresh,'A must never erase or replace the newer continuation before verification');
    assert.equal(await page.locator('#content').getAttribute('data-session-state'),'verifying');assert.equal(await input.isVisible(),false);
    assert.equal(await peer.locator('.wf-founder-check').isVisible(),true,'B stays authenticated');
    reverify.resolve();await page.waitForFunction(()=>!document.querySelector('#content').hidden);
    assert.equal(await input.inputValue(),draft);assert.equal(await input.evaluate(node=>node===window.originalFounderDraft),true);
    const renewed=await continuation(page);assert.equal(renewed.value.id,winning.value.id);assert.notEqual(renewed.value.refresh,winning.value.refresh);assert.equal((await continuation(peer)).value.refresh,renewed.value.refresh);
    await page.evaluate(()=>{location.hash='plans';});await page.locator('.platform-plan-editor').waitFor();
    const read=f.state.events.filter(row=>row.action==='platform.plans.list').at(-1);assert(read);assert.equal(read.authorization,'Bearer '+f.state.access,'a subsequent safe read uses A’s newly verified bearer');
    assert.equal(f.state.events.filter(row=>row.action===(password?'accounts.changePassword':'platform.company.create')).length,1,'the original mutation is never replayed');
  }finally{await browser.close();}
});
test('conditional retirement waits for an in-progress sibling rotation before comparing the winning stamp',async()=>{
  const browser=await engine.launch(launchOptions);try{
    const context=await browser.newContext({serviceWorkers:'block'}),f=await fixture(context),page=await open(context);await signIn(page);
    await page.evaluate(()=>{location.hash='companies';});await page.locator('.platform-create-panel>summary').click();const input=page.getByLabel('Company name',{exact:true});await input.fill('Pending retirement draft');
    const sent=deferred(),denied=deferred();f.state.createHook=async route=>{sent.resolve();await denied.promise;await route.fulfill({status:401,json:{ok:false}});};
    await page.getByRole('button',{name:'Create company',exact:true}).click();await sent.promise;
    const bStarted=deferred(),releaseB=deferred(),aStarted=deferred(),releaseA=deferred();let rotations=0;
    f.state.refreshHook=async body=>{assert.equal(body.refreshToken,f.state.refresh);if(++rotations===1){bStarted.resolve();await releaseB.promise;}else{aStarted.resolve();await releaseA.promise;}};
    const peer=await context.newPage();await peer.goto(origin+'/platform/');await bStarted.promise;
    const initial=await continuation(page);denied.resolve();await page.waitForFunction(()=>document.querySelector('#content').dataset.sessionState==='verifying');
    assert.equal((await continuation(page)).value.refresh,initial.value.refresh,'retirement does not erase a credential while its rotation owns the lock');
    releaseB.resolve();await peer.locator('.wf-founder-check').waitFor();await aStarted.promise;
    const winning=await continuation(peer);assert.notEqual(winning.value.refresh,initial.value.refresh);assert.equal(winning.value.id,initial.value.id);
    releaseA.resolve();await page.waitForFunction(()=>!document.querySelector('#content').hidden);assert.equal(await input.inputValue(),'Pending retirement draft');
    await page.evaluate(()=>{location.hash='plans';});await page.locator('.platform-plan-editor').waitFor();
    assert.equal(f.state.events.filter(row=>row.action==='platform.plans.list').at(-1).authorization,'Bearer '+f.state.access);
    assert.equal(f.state.events.filter(row=>row.action==='platform.company.create').length,1);assert.equal(await peer.locator('.wf-founder-check').isVisible(),true);
  }finally{await browser.close();}
});
test('provider revocation, changed identity or session epoch, suspension and loss of founder permission never restore admin data',async()=>{
  const browser=await engine.launch(launchOptions);try{
    for(const mode of ['revoked','identity','epoch','suspended','founder']){
      const context=await browser.newContext({serviceWorkers:'block'}),f=await fixture(context),page=await open(context);await signIn(page);
      if(mode==='revoked')f.state.revoked=true;
      if(mode==='identity')f.state.founder=randomUUID();
      if(mode==='epoch')f.state.version++;
      if(mode==='suspended')f.state.status='suspended';
      if(mode==='founder')f.state.permitted=false;
      await page.reload();await page.locator('.platform-login').waitFor();assert.equal(await continuation(page),null,mode);assert.equal(await page.locator('.wf-founder-check').count(),0,mode);
      await context.close();
    }
  }finally{await browser.close();}
});
test('a suspended tab that missed storage delivery cannot adopt a replacement account into its old private view',async()=>{
  const browser=await engine.launch(launchOptions);try{
    const context=await browser.newContext({serviceWorkers:'block'}),f=await fixture(context),page=await context.newPage();
    // Simulate a suspended page that observes connectivity before its queued
    // storage notification; the resume path must independently check its scope.
    await page.addInitScript(()=>{const add=window.addEventListener;window.addEventListener=function(type,...args){if(type!=='storage')return add.call(this,type,...args);};});
    await page.goto(origin+'/platform/');await page.locator('#lang').selectOption('en',{force:true});await signIn(page);
    await page.evaluate(()=>{location.hash='companies';});await page.locator('.platform-create-panel>summary').click();await page.getByLabel('Company name',{exact:true}).fill('Account A private draft');
    const peer=await context.newPage();await peer.goto(origin+'/platform/');await peer.locator('.wf-founder-check').waitFor();await signOut(peer);
    f.state.founder=randomUUID();await signIn(peer);const replacement=await continuation(peer),refreshes=f.state.events.filter(row=>row.action==='auth.refresh').length;
    await page.evaluate(()=>dispatchEvent(new Event('online')));await page.locator('.platform-login').waitFor();
    assert.equal(await page.locator('.wf-founder-check').count(),0);assert.doesNotMatch(await page.locator('body').innerText(),/Account A private draft/);
    assert.equal((await continuation(peer)).value.id,replacement.value.id);assert.equal(await peer.locator('.wf-founder-check').isVisible(),true);
    assert.equal(f.state.events.filter(row=>row.action==='auth.refresh').length,refreshes,'a warm A view never silently adopts the unrelated B continuation');
  }finally{await browser.close();}
});
test('a deliberate founder remember opt-out persists as a preference and never writes a restart credential',async()=>{
  const browser=await engine.launch(launchOptions);try{
    const context=await browser.newContext({serviceWorkers:'block'}),f=await fixture(context),page=await open(context);await signIn(page,false);
    assert.equal(await continuation(page),null);await page.reload();await page.locator('.platform-login').waitFor();
    assert.equal(await page.locator('.platform-remember input').isChecked(),false);assert.equal(f.state.events.some(row=>row.action==='auth.refresh'),false);
  }finally{await browser.close();}
});

for(const reply of ['dropped','unconfirmed','malformed'])test('founder password save returns to sign-in once when '+reply,async()=>{
  const browser=await engine.launch(launchOptions);
  try{
    const context=await browser.newContext({serviceWorkers:'block'}),f=await fixture(context),page=await open(context);
    await signIn(page);
    f.state.passwordHook=route=>reply==='dropped'?route.abort():reply==='unconfirmed'?
      route.fulfill({status:503,json:{ok:false,error:{code:'PASSWORD_RESET_UNCONFIRMED'}}}):
      route.fulfill({status:200,contentType:'application/json',body:'null'});
    await page.evaluate(()=>{location.hash='settings';});
    const form=page.locator('.platform-password-settings');
    await form.locator('summary').click();
    await form.getByLabel('Current password',{exact:true}).fill('fixture-password-only');
    await form.getByLabel('New password (12–128 characters)',{exact:true}).fill('fixture-test-new-password');
    await form.getByLabel('Confirm new password',{exact:true}).fill('fixture-test-new-password');
    const secrets=await form.locator('input[type=password]').elementHandles();
    assert.equal(secrets.length,3);
    await form.getByRole('button',{name:'Change password',exact:true}).click();
    await page.locator('.platform-login').waitFor();
    for(const handle of secrets)assert.equal(await handle.evaluate(n=>n.value===''&&!n.isConnected),true);
    assert.equal(await continuation(page),null);
    assert.match(await page.locator('#status').innerText(),/Save not confirmed/);
    assert.equal(f.state.events.filter(row=>row.action==='accounts.changePassword').length,1);
  }finally{await browser.close();}
});
