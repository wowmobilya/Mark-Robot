'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='90000000-0000-4000-8000-000000000082';

for(const engine of [chromium,webkit])test(engine.name()+' Back respects employee landing permissions and owner navigation',async t=>{
 const browser=await engine.launch();t.after(()=>browser.close());
 for(const [name,permissions,requested,expected] of [
  ['payroll only',['payroll.view'],'payroll','drawer'],
  ['finance only',['finance.view'],'finance','drawer'],
  ['payroll and finance',['payroll.view','finance.view'],'payroll','finance'],
  ['dashboard allowed',['reports.view','payroll.view'],'payroll','dashboard'],
  ['management owner',[],'payroll','dashboard']
 ])await t.test(name,async t=>{
  const owner=name==='management owner';
  const p=await browser.newPage({viewport:{width:390,height:810},hasTouch:true,isMobile:true,locale:'ar',
   userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36 '+(owner?'MarkRobotAndroid/1.0.0 WowManagementAndroid/1':'AndroidBusiness/1'),
   reducedMotion:'reduce',serviceWorkers:'block'});
  t.after(()=>p.close());p.setDefaultTimeout(9000);
  const actor={id:'49d48a70-2922-423a-bdeb-7c3eddfd7c40',role:owner?'owner':'custom',name:'Fixture',username:'fixture_login',status:'active',permissions,sessionVersion:1};
  const identity={currentAccount:actor,accounts:[actor],revision:1,audit:[],allowedApps:owner?['management','accounting']:['accounting']};
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await seen(p);
  await p.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!==origin)return route.abort();
   if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
    body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
   if(['/wow-cloud','/mark-subscriptions'].includes(url.pathname)){
    const {action}=req.postDataJSON();
    if(['auth.signIn','session.snapshot','session.touch'].includes(action))return route.fulfill({json:{ok:true,workspaceId,identity,
     session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}}});
    if(action==='subscription.status')return route.fulfill({json:{ok:true,subscription:{plan:'Fixture',active:true,hasAccess:true},requests:[]}});
    if(/^(finance|payroll)\./.test(action)&&!action.endsWith('.list'))errors.push(action);
    return route.fulfill({json:{ok:true,workspaceId,changes:[],cursor:0,hasMore:false,rooms:[],me:actor,members:[],messages:[],items:[],contacts:[],total:0}});
   }
   const file=path.resolve(root,'.'+url.pathname.replace(/\/$/,'/index.html'));
   if(req.method()!=='GET'||!file.startsWith(root+path.sep))return route.abort();
   try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''}).catch(()=>{});}
  });
  await p.addInitScript(()=>localStorage.setItem('wf_lang','ar'));
  await p.goto(origin+(owner?'/':'/accounting/')+'?wf-cloud=employee&workspace='+workspaceId+'#'+requested,{waitUntil:'domcontentloaded'});
  await p.locator('#wfAccountLoginUsername').fill(actor.username);
  await p.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
  await p.locator('#wfAccountLoginForm [type=submit]').tap();
  const active=p.locator('#page-'+requested+'.active');
  await active.locator('[data-finance-desk] .wf-fin-actions').waitFor();
  assert.equal(await p.evaluate(()=>WFAccountAccess.canRoute('dashboard')),expected==='dashboard');
  await active.locator('.sct-back-btn:visible').first().tap();
  assert.equal(await p.getByText('هذا الإجراء غير متاح لصلاحيات حسابك.',{exact:false}).count(),0);
  if(expected==='drawer'){
   await p.locator('#sidebar.open #wfSidebarClose').waitFor();
   assert.equal(await p.evaluate(()=>getCurrentPage()),requested);
   await p.locator('#wfSidebarClose').tap();
   await p.locator('#sidebar.open').waitFor({state:'hidden'});
   assert.equal(await active.isVisible(),true);
  }else{
   await p.locator('#page-'+expected+'.active').waitFor();
   assert.equal(await p.evaluate(()=>location.hash),'#'+expected);
   if(expected==='finance')await p.locator('#page-finance.active [data-finance-desk]').waitFor();
  }
  assert.deepEqual(errors,[]);
 });
});
