'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const base=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
for(const engine of [chromium,webkit])test('companies in the signed app shell · '+engine.name(),async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 for(const mode of ['second','both','management','owner','first'])await t.test(mode,async t=>{
  const management=mode==='management',owner=management||mode==='owner',primary=mode!=='second';
  const companyId=crypto.randomUUID(),workspaceId=crypto.randomUUID(),actor={id:crypto.randomUUID(),role:owner?'owner':'custom',name:'موظف تجريبي',username:'fixture_login',
    status:'active',sessionVersion:2,permissions:primary?['finance.view','finance.edit','reports.view']:[],...(owner||mode==='first'?{}:{bookAccess:mode})};
  const identity={currentAccount:actor,accounts:[actor],revision:2,audit:[],allowedApps:management?['management','accounting','showroom','chat']:['accounting']};
  const page=await browser.newPage({viewport:{width:360,height:720},isMobile:true,hasTouch:true,reducedMotion:'reduce',locale:'ar',serviceWorkers:'block',
   ...(management?{userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36 MarkRobotAndroid/1.0.0 WowManagementAndroid/1'}:{})});
  t.after(()=>page.close());page.setDefaultTimeout(12000);
  let muted=false,unread=2,hold=false,pending,freed;
  const calls=[],issues=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
  await require('./fixtures/seen-shell-prompts.cjs')(page);
  await page.addInitScript(()=>{localStorage.setItem('wf_lang','ar');localStorage.setItem('wf_theme','light');});
  if(management)await page.addInitScript(()=>{
    window.fixtureOnline=false;
    Object.defineProperty(navigator,'onLine',{get:()=>window.fixtureOnline,configurable:true});
  });
  await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.protocol==='blob:')return route.continue();
   if(url.origin!==origin)return route.abort();
   if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
   if(req.method()==='POST'){
    const body=req.postDataJSON(),{action}=body;calls.push(action);
    const ok=data=>route.fulfill({json:{ok:true,...data}});
    if(['auth.signIn','session.snapshot','session.touch'].includes(action))return ok({workspaceId,identity,session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}});
    if(action==='books.read'){
     if(!!body.manageOnly!==management||body.expectedSessionVersion!==2)issues.push('scope');
     return ok({first:primary,owner,second:true,company:{id:companyId,name:'WOW SEHPA',logo:'',version:1,hidden:false},boxes:[],firstBoxes:[],entries:[],members:[],writeSecond:true,transfer:false});
    }
    if(['books.badge','books.alerts','books.seen','books.mute'].includes(action)){
     if(management||mode==='first'||body.expectedSessionVersion!==2||body.companyId)issues.push('notice scope');
     if(action==='books.seen'){if(body.through!=='2')issues.push('cursor');unread=0;}
     if(action==='books.mute')muted=body.muted;
     if(hold&&action==='books.badge'){
      hold=false;pending();
      await new Promise(resolve=>{freed=resolve;});
      return ok({companyId,name:'stale-view',latest:'99',unread:99,items:[],muted:false}).catch(()=>{});
     }
     const stamp=new Date().toISOString();
     return ok({companyId,name:'WOW SEHPA',latest:'2',unread,muted,items:action==='books.badge'?[]:[
       {id:'2',at:stamp,action:'books.sale',trade:false},{id:'1',at:stamp,action:'books.purchase',trade:false}]});
    }
    if(action==='subscription.status')return ok({subscription:{plan:'Fixture',expiresAt:'2027-12-31T12:00:00Z',active:true,hasAccess:true},requests:[]});
    return ok({workspaceId,enabled:false,changes:[],cursor:0,hasMore:false,rooms:[],me:actor,members:[],messages:[],items:[],contacts:[],requests:[],total:0});
   }
   const file=path.resolve(base,'.'+url.pathname.replace(/\/$/,'/index.html'));
   if(!file.startsWith(base+path.sep)||req.method()!=='GET')return route.abort();
   try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''}).catch(()=>{});}
  });
  const capture=async suffix=>{if(process.env.BOOK_SHOTS)await page.screenshot({path:path.join(process.env.BOOK_SHOTS,engine.name()+'-'+mode+'-'+suffix+'.png')}).catch(()=>{});};
  try{
   await page.goto(origin+(management?'/':'/accounting/')+'?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
   const user=page.locator('#wfAccountLoginUsername');
   await user.waitFor();
   if(management){
    const status=page.locator('#wfAccountLoginStatus');
    const connection=(online,event=online?'online':'offline')=>page.evaluate(([on,type])=>{
      window.fixtureOnline=on;window.dispatchEvent(new Event(type));
    },[online,event]);
    assert.match(await status.textContent(),/غير متصل/);
    await user.fill('fixture_login');await connection(true);
    assert.equal(await status.textContent(),'');
    await connection(false);assert.match(await status.textContent(),/غير متصل/);
    await connection(true,'pageshow');assert.equal(await status.textContent(),'');
    assert.equal(await user.inputValue(),'fixture_login');
    await page.locator('#wfAccountLoginForm [type=submit]').tap();
    const error=await status.textContent();assert.ok(error);assert.equal(await status.getAttribute('data-tone'),'error');
    await connection(false);await connection(true);assert.equal(await status.textContent(),error);
    assert(!calls.includes('auth.signIn'));
   }else await user.fill('fixture_login');
   await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
   await page.locator('#wfAccountLoginForm [type=submit]').tap();await page.locator('html[data-wf-account-state=ready]').waitFor();
   if(mode==='first'){await page.waitForTimeout(600);assert.equal(await page.locator('.wf-books-launch').count(),0);assert(!calls.includes('books.read'));return;}
   if(primary){
    await page.locator('.wf-books-launch').waitFor();await capture('start');await page.locator('.wf-books-launch').tap();
   }
   const box=page.locator('#page-company-books.page.active');
   await box.locator('.cb-page').waitFor();await capture('inside');
   assert.match(await box.innerText(),/WOW SEHPA/);
   assert.equal(await box.evaluate(a=>a.scrollWidth<=a.clientWidth+1),true);
   assert.equal(await box.locator('[data-cb=profile]').count(),owner?1:0);
   assert.equal(await box.locator('[data-cb=box]').count(),management?0:1);
   if(management)assert.equal(await box.locator('.cb-bell').count(),0);
   else{
    const badge=box.locator('.cb-count');
    await badge.waitFor();assert.equal(await badge.innerText(),'2');
    await box.locator('[data-cb=alerts]').tap();await box.locator('.cb-event').first().waitFor();
    assert.equal(await box.locator('.cb-unread').count(),2);await capture('inbox');
    await box.locator('[data-cb=mute]').tap();
    await box.locator('[data-cb=mute]').filter({hasText:'تشغيل'}).waitFor();
    await box.locator('[data-cb=seen]').tap();await box.locator('.cb-unread').first().waitFor({state:'detached'});
    await box.locator('[data-cb=back]').tap();await box.locator('.cb-bell').waitFor();assert(await badge.isHidden());
    if(mode==='both'){
      hold=true;
      const started=new Promise(resolve=>{pending=resolve;});
      await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
      await Promise.race([started,page.waitForTimeout(5000).then(()=>{throw Error('No badge refresh');})]);
      await page.keyboard.press('Escape');await box.waitFor({state:'detached'});
      await page.locator('.wf-books-launch').tap();await box.locator('.cb-bell').waitFor();
      freed();await page.waitForTimeout(180);
      assert(await badge.isHidden());assert.doesNotMatch(await box.innerText(),/stale-view/);
      assert.equal(await page.locator('.wf-book-signal').count(),0);
    }
   }
   assert.deepEqual(issues,[]);
   if(!primary){
    assert.equal(await page.locator('.page.active').count(),1);
    assert.equal(await page.evaluate(()=>WFAccountAccess.can('finance.view')),false);
    assert(!calls.some(a=>/^(sync\.|finance\.|offline\.|workerPiecework\.|app\.accounting|subscription\.)/.test(a)),calls.join(','));
    assert.equal(await page.evaluate(()=>!!document.documentElement.dataset.wfStartup),false);
   }else{
    await page.keyboard.press('Escape');await box.waitFor({state:'detached'});
    await page.locator('.wf-books-launch').waitFor();
   }
   assert.deepEqual(errors,[]);
  }catch(e){await capture('failure');console.log(mode,calls.slice(-13),errors.slice(0,3),await page.evaluate(()=>[document.documentElement.dataset.wfAccountState,window.WFBusinessApp,document.querySelector('.page.active')?.id,!!document.querySelector('#mkWork'),document.querySelector('#page-company-books')?.textContent?.slice(0,102)]));throw e;}
 });
});
