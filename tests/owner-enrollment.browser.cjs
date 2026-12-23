const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{randomBytes,randomUUID}=require('node:crypto');
test('Android invitation keeps its proof through explicit browser continuation and hides the handoff inside the native app',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});t.after(()=>browser.close());
  const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
  const workspace='11111111-2222-4333-8444-555555555555',proof='a'.repeat(64);
  const app=origin+'/platform/index.html?setup='+workspace+'#invite='+proof;
  const web=origin+'/platform/?setup='+workspace+'#invite='+proof;
  const android='Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
  for(const language of ['ar','en','tr','fr','ru','native']){
    const context=await browser.newContext({viewport:{width:320,height:740},locale:'ar',serviceWorkers:'block',userAgent:android+(language==='native'?' MarkRobotAndroid/0.5.0':'')});
    const page=await context.newPage();let navigations=0,posts=0;
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(request.method()==='POST'){posts++;return route.abort();}
      if(url.origin!==origin)return route.abort();
      if(request.isNavigationRequest())navigations++;
      const file=path.resolve(root,'.'+url.pathname.replace(/\/$/,'/index.html'));
      if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return route.fulfill({status:404,body:''});
      return route.fulfill({path:file});
    });
    await page.goto(app);await page.locator('#owner-field-1').waitFor();
    if(language!=='native')await page.selectOption('#lang',language,{force:true});
    assert.equal(new URL(page.url()).hash,'');
    assert.equal(await page.locator('#owner-field-0').inputValue(),proof);
    const panel=page.locator('.platform-invite-open');
    if(language==='native'){assert.equal(await panel.count(),0);await context.close();continue;}
    await panel.waitFor();
    const intent=await panel.locator('a').getAttribute('href');
    assert.equal(intent,'intent:'+app.slice('https:'.length)+'#Intent;scheme=https;package=tr.com.wowfurniture.markrobot;S.browser_fallback_url='+encodeURIComponent(web)+';end');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.locator('#owner-field-1').fill('Fixture owner draft');
    const before=navigations;await panel.locator('button').click();
    assert.equal(new URL(page.url()).pathname,'/platform/');assert.equal(new URL(page.url()).hash,'');
    assert.equal(await page.locator('#owner-field-1').inputValue(),'Fixture owner draft');
    assert.equal(await page.locator('#owner-field-0').inputValue(),proof);
    assert.equal(await panel.count(),0);assert.equal(navigations,before);assert.equal(posts,0);
    assert.equal(await page.evaluate(p=>[...Object.values(localStorage),...Object.values(sessionStorage)].some(value=>value.includes(p)),proof),false);
    await context.close();
  }
});
test('invited owner gets field-specific corrections and a confirmed pending receipt',async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const root=path.resolve(__dirname,'..'),workspaceId=randomUUID(),invite=randomBytes(32).toString('hex');
  try{
    for(const [width,height] of [[320,680],[390,844],[768,1024],[1440,900]]){
      const ctx=await browser.newContext({locale:'ar',viewport:{width,height},serviceWorkers:'block'});
      const page=await ctx.newPage();let submissions=0;
      await page.route('**/*',async route=>{
        const req=route.request(),url=new URL(req.url());
        if(req.method()==='POST'){
          submissions++;const body=req.postDataJSON();assert.equal(body.workspaceId,workspaceId);assert.equal(body.setupToken,invite);
          assert.equal(body.action,'auth.enrollOwner');assert.equal('confirmPassword' in body,false);
          return route.fulfill({status:submissions===1?409:200,headers:{'access-control-allow-origin':'*'},json:submissions===1?{ok:false,error:{code:'USERNAME_TAKEN'}}:{ok:true,pendingApproval:true,workspaceId}});
        }
        if(url.hostname!=='enroll.test')return route.abort();
        const file=path.join(root,url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname);
        if(!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({path:file});
      });
      await page.goto('https://enroll.test/platform/?setup='+workspaceId+'#invite='+invite);
      const field=i=>page.locator('#owner-field-'+i),submit=page.locator('.platform-enrollment button[type=submit]');
      assert.equal(await field(0).isVisible(),false);
      await field(1).fill('مالك الشركة');await field(2).fill('مالك الشركة');await field(3).fill('Example-test-75');await field(4).fill('other');await submit.click();
      assert.equal(await field(4).getAttribute('aria-invalid'),'true');await field(4).fill('Example-test-75');await submit.click();
      assert.equal(await field(2).getAttribute('aria-invalid'),'true');assert.equal(submissions,0);await field(2).fill('مالك.الشركة');
      await submit.click();await page.getByText(/USERNAME_TAKEN/).waitFor();assert(await field(2).evaluate(el=>el===document.activeElement));
      await field(2).fill('مالك.الشركة2');await submit.click();await page.getByText(/وصل طلبك إلى لوحة تحكم الأدمن/).waitFor();
      await page.locator('#lang').selectOption('en',{force:true});await page.getByText(/Your request is in the admin panel/).waitFor();
      assert.equal(submissions,2);assert.equal(await page.locator('.platform-enrollment input').count(),0);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await ctx.close();
    }
  }finally{await browser.close();}
});

for(const management of [false,true])test('approval opens the verified company after reconnection · '+(management?'WOW Management':'browser'),async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const ctx=await browser.newContext({viewport:{width:390,height:844},...(management?{userAgent:'MarkRobotAndroid/1 WowManagementAndroid/1'}:{}),serviceWorkers:'block',reducedMotion:'reduce'});
  const page=await ctx.newPage(),root=path.resolve(__dirname,'..'),workspaceId=randomUUID(),id=randomUUID();
  const account={id,username:'test.owner',name:'Test Owner',role:'owner',status:'active',sessionVersion:1,permissions:['accounts.edit'],expiresAt:null};
  const identity={...(management?{allowedApps:['management','accounting','chat','showroom']}:{}),configured:true,currentAccount:account,accounts:[account],revision:1,audit:[]};
  const session={access_token:'fixture-access',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600};
  let approvalToken,approved=false;const actions=[];
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(req.method()==='POST'){
      const body=req.postDataJSON(),action=body.action;actions.push(action);let response={ok:true,workspaceId};
      if(action==='auth.enrollOwner'){
        approvalToken=body.approvalToken;assert.match(approvalToken,/^[a-f0-9]{64}$/);response.pendingApproval=true;
      }else if(action==='auth.ownerApprovalStatus'){
        assert.equal(body.approvalToken,approvalToken);response.state=approved?'approved':'pending';
      }else if(action==='auth.signIn'||action==='auth.refresh'){
        assert.equal(approved,true);if(action==='auth.refresh')assert.equal(body.refreshToken,session.refresh_token);
        Object.assign(response,{session,identity});
      }else if(action==='session.snapshot'||action==='session.touch'){response.identity=identity;}
      else if(action==='sync.pull'){Object.assign(response,{changes:[],cursor:0,hasMore:false});}
      return route.fulfill({headers:{'access-control-allow-origin':'*'},json:response});
    }
    if(url.hostname!=='enroll.test')return route.abort();
    const file=path.join(root,url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname);
    return fs.existsSync(file)?route.fulfill({path:file}):route.fulfill({status:404,body:''});
  });
  const invitation='https://enroll.test/platform/?setup='+workspaceId+'#invite='+randomBytes(32).toString('hex');
  let view=page;
  if(management){
    await page.goto('https://enroll.test/?wf-cloud=employee');
    const scanner=page.locator('.wf-company-join-applicant').first();
    await page.locator('#wowEntryOptions').click();
    await page.locator('#wfEntrySheet-companyQr .wf-entry-modes button').first().click();
    const input=scanner.locator('input[type=url]');
    await input.fill(invitation);await input.press('Enter');
    const frame=page.locator('.wf-activation-dialog iframe');
    await frame.waitFor({state:'visible',timeout:5000});
    assert.equal((await frame.getAttribute('src')).includes('#invite'),false);
    view=page.frameLocator('.wf-activation-dialog iframe');
    await view.locator('.platform-enrollment').waitFor();
    assert.equal(await view.locator('html').getAttribute('lang'),await page.locator('html').getAttribute('lang'));
    assert.equal(await view.locator('html').getAttribute('dir'),await page.locator('html').getAttribute('dir'));
    assert.equal(await view.locator('.platform-app-actions').isVisible(),false);
    assert.equal(new URL(page.url()).pathname,'/');
  }else await page.goto(invitation);
  for(const [i,value] of ['Test Owner',account.username,'Fixture-password-75','Fixture-password-75'].entries())await view.locator('#owner-field-'+(i+1)).fill(value);
  await view.locator('.platform-enrollment button[type=submit]').click();
  await page.waitForResponse(res=>res.request().postDataJSON()?.action==='auth.ownerApprovalStatus');
  assert.equal(new URL(page.url()).pathname,management?'/':'/platform/');
  await ctx.setOffline(true);
  await view.locator('.owner-receipt').waitFor({timeout:3000});
  assert.equal(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]).includes('Fixture-password-75')),false);
  approved=true;await ctx.setOffline(false);
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  // Read the animation while the visible notice is still attached. A second
  // round trip can outlive this four-second toast on a busy runner.
  const notice=await page.waitForFunction(()=>{
    for(const node of document.querySelectorAll('#toastBox .toast.ok')){
      const messages={ar:'تم تفعيل حسابك',en:'Your account is active',tr:'Hesabınız etkinleştirildi',fr:'Votre compte est activé',ru:'Ваш аккаунт активирован'};
      const expected=messages[document.documentElement.lang.split('-')[0]];
      if(!expected||!node.textContent.includes(expected))continue;
      const style=getComputedStyle(node);
      if(node.getClientRects().length&&style.visibility==='visible')return {animation:style.animationName};
    }
    return null;
  },undefined,{timeout:20000});
  assert.equal((await notice.jsonValue()).animation,'none');
  assert.equal(new URL(page.url()).searchParams.get('workspace'),workspaceId);
  assert.equal(await page.locator('html').getAttribute('data-wf-account-state'),'ready');
  assert.equal(await page.locator('#toastBox').getAttribute('role'),'status');
  assert.equal(await page.locator('#toastBox').getAttribute('aria-live'),'polite');
  assert.equal(await page.evaluate(()=>WFCloud.getSnapshot().currentAccount.id),id);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('wf.ownerActivation.handoff.v1')),null);
  assert.equal(actions.filter(action=>action==='auth.signIn').length,1);
});
