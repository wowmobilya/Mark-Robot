const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright'),{randomBytes,randomUUID}=require('node:crypto');
for(const [engine,app,width,height,review=false] of [[chromium,'management',390,844],[webkit,'management',375,812],
  [chromium,'mark',360,720],[webkit,'showroom',820,1180],[chromium,'chat',320,568],[chromium,'accounting',1366,768],
  [chromium,'management',390,844,true],[webkit,'chat',360,740,true]]){
test('Owner request resumes in '+app+' · '+engine.name()+(review?' · manual review':' · direct approval'),async t=>{
 const management=app==='management';
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
 t.after(()=>browser.close());
 const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:width<1000,
   ...(management?{userAgent:'MarkRobotAndroid/1 WowManagementAndroid/1'}:{}),serviceWorkers:'block',reducedMotion:'reduce'});
 const page=await ctx.newPage(),root=path.resolve(__dirname,'..'),workspaceId=randomUUID(),id=randomUUID();
 page.setDefaultTimeout(12000);
   const account={id,username:'test.owner',name:'Test Owner',role:'owner',status:'active',sessionVersion:1,permissions:['accounts.edit'],expiresAt:null};
  const identity={allowedApps:['mark','management','accounting','chat','showroom'],configured:true,currentAccount:account,accounts:[account],revision:1,audit:[]};
  const session={access_token:'fixture-access',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600};
  let approvalToken,approved=false;const actions=[];
  let application,phase='pending';
  const invite=randomBytes(32).toString('hex');
  const origin='https://markrobot.wowfurniture.com.tr';
  await page.addInitScript(()=>{localStorage.setItem('wf_lang','ar')});
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/functions/v1/wow-cloud',workspaceId:null,publishableKey:'test'})});
    if(req.method()==='POST'){
      const body=req.postDataJSON(),action=body.action;actions.push(action);let response={ok:true,workspaceId};
      if(action==='subscription.apply'||action==='subscription.reply'){
        assert.ok(url.pathname.endsWith('/mark-subscriptions'));
        assert.equal(req.headers().authorization,undefined);
        assert.match(body.replyToken,/^[a-f0-9]{64}$/);
        assert.equal(body.app,app);
        if(action==='subscription.apply'){assert.equal(application,undefined);application=body;}
        else{
          assert.equal(body.requestId,application.requestId);
          assert.equal(body.replyToken,application.replyToken);
          assert.deepEqual(Object.keys(body).sort(),['action','app','replyToken','requestId']);
        }
        response={ok:true,id:body.requestId,state:phase};
        if(phase==='approved')Object.assign(response,{workspaceId,expiresAt:new Date(Date.now()+3600000).toISOString(),setupToken:invite,...(review?{}:{ownerAuthorized:true,ownerName:application.name})});
        if(phase==='active')response.workspaceId=workspaceId;
      }else if(action==='auth.enrollOwner'){
        assert.equal(body.setupToken,invite);
        if(!review){
          assert.equal(body.name,application.name);
          assert.equal(body.applicationApp,application.app);
          assert.equal(body.applicationId,application.requestId);
          const receipt=require('node:crypto').createHmac('sha256',body.installationProof)
            .update('wow/company-reply/v1/'+app+'/'+application.requestId).digest('hex');
          assert.equal(receipt,application.replyToken);
          approved=true;phase='active';account.username=body.username;Object.assign(response,{session,identity});
        }else{
          phase='submitted';
          approvalToken=body.approvalToken;assert.match(approvalToken,/^[a-f0-9]{64}$/);response.pendingApproval=true;
        }
      }else if(action==='auth.ownerApprovalStatus'){
        assert.equal(body.approvalToken,approvalToken);response.state=approved?'approved':'pending';
      }else if(action==='auth.signIn'||action==='auth.refresh'){
        assert.equal(approved,true);if(action==='auth.refresh')assert.equal(body.refreshToken,session.refresh_token);
        Object.assign(response,{session,identity});
      }else if(action==='session.snapshot'||action==='session.touch'){response.identity=identity;}
      else if(action==='sync.pull'){Object.assign(response,{changes:[],cursor:0,hasMore:false});}
      return route.fulfill({headers:{'access-control-allow-origin':'*'},json:response});
    }
    if(url.origin!==origin)return route.abort();
    const file=path.join(root,url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname);
    return fs.existsSync(file)?route.fulfill({path:file}):route.fulfill({status:404,body:''});
  });
  const start=origin+(['mark','management'].includes(app)?'/?wf-cloud=employee':'/'+app+'/');
  await page.goto(start,{waitUntil:'domcontentloaded'});
  const notice=page.locator('#wfCompanyReply'),box=page.locator('#wfSubscriptionEntry');
  await page.locator('#wowEntryOptions').click();
  await page.locator('#wfSubscriptionTab').click();
  await box.locator('[name=companyName]').fill('My Workshop');
  await box.locator('[name=name]').fill('Test Owner');
  await box.locator('[name=contact]').fill('owner@example.org');
  await box.locator('button[type=submit]').click();
  await box.getByText('طلب الشركة قيد المراجعة').waitFor();
  await page.reload({waitUntil:'domcontentloaded'});
  await notice.filter({hasText:'قيد المراجعة'}).waitFor();
  assert.equal(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]).includes('owner@example.org')),false);
  await ctx.setOffline(true);
  phase='approved';
  await ctx.setOffline(false);
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await notice.filter({hasText:'اختيار اسم المستخدم'}).waitFor();
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  assert.ok(await notice.evaluate(n=>n.clientWidth>=n.scrollWidth-1&&n.getBoundingClientRect().top>=0&&n.getBoundingClientRect().bottom<=innerHeight));
  if(process.env.REPLY_PREVIEW)await page.screenshot({path:'tmp/admin360/bg15/'+app+'-reply716.png'});
  assert.equal(await page.evaluate(([a,b])=>[a,b].some(x=>JSON.stringify([sessionStorage,localStorage,location.href]).includes(x)),[application.replyToken,invite]),false);
  if(review)await notice.tap();
  const frame=page.locator('.wf-activation-dialog iframe');
  await frame.waitFor({state:'visible'});
  assert.equal((await frame.getAttribute('src')).includes('#invite'),false);
  const view=page.frameLocator('.wf-activation-dialog iframe');
  await view.locator('.platform-enrollment').waitFor();
  assert.equal(await view.locator('html').getAttribute('lang'),'ar');
  assert.equal(await view.locator('.platform-app-actions').isVisible(),false);
  if(!review){
    await view.getByText('تم قبول طلبك').waitFor();
    assert.equal(await view.locator('#owner-field-0').inputValue(),'');
    assert.equal(await view.locator('#owner-field-1').inputValue(),application.name);
    assert.match(await view.locator('#owner-field-2').inputValue(),/^test\.owner\.[0-9a-f]{5}$/);
    assert.equal(await view.locator('html').evaluate(el=>el.scrollWidth<=innerWidth+1),true);
    if(process.env.REPLY_PREVIEW)await page.screenshot({path:'tmp/admin360/bg15/'+app+'-direct716.png'});
    await view.locator('#owner-field-3').fill('Fixture-password-75');
    await view.locator('#owner-field-4').fill('Fixture-password-75');
    await view.locator('#owner-field-4').blur();
    await view.locator('.platform-enrollment button[type=submit]').click();
    await page.waitForURL(url=>url.searchParams.get('workspace')===workspaceId,{timeout:20000});
    assert.equal(new URL(page.url()).pathname,new URL(start).pathname);
    await page.locator('html[data-wf-account-state=ready]').waitFor({timeout:15000});
    assert.equal(await page.evaluate(()=>WFCloud.getSnapshot().currentAccount.id),id);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('wf.ownerActivation.handoff.v1')),null);
    assert.equal(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]).includes('Fixture-password-75')),false);
    assert.equal(await page.evaluate(app=>localStorage.getItem('wf.ownerRequest.v1.'+app),app),null);
    assert.equal(actions.filter(x=>x==='auth.refresh').length,1);
    assert.equal(actions.some(x=>x==='auth.ownerApprovalStatus'||x==='auth.signIn'),false);
    return;
  }
  if(app!=='management'){
    await page.locator('.wf-activation-dialog>button').click();
    await page.locator('.wf-activation-dialog').waitFor({state:'detached'});
    phase='expired';
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await notice.filter({hasText:'انتهت صلاحية الإعداد'}).waitFor();
    await notice.tap();
    await box.locator('.wf-request-invite').waitFor();
    await box.locator('.wf-request-clear').click();
    await box.locator('.wf-request-clear').click();
    await box.locator('input[name=name]').waitFor();
    assert.equal(await page.evaluate(app=>localStorage.getItem('wf.ownerRequest.v1.'+app),app),null);
    return;
  }
  for(const [i,value] of ['Test Owner',account.username,'Fixture-password-75','Fixture-password-75'].entries())await view.locator('#owner-field-'+(i+1)).fill(value);
  await view.locator('#owner-field-4').blur();
  if(process.env.REPLY_PREVIEW)await page.screenshot({path:'tmp/admin360/bg15/avd-form716.png'});
  await view.locator('.platform-enrollment button[type=submit]').click();
  await page.waitForResponse(res=>res.request().postDataJSON()?.action==='auth.ownerApprovalStatus');
  assert.equal(new URL(page.url()).pathname,management?'/':'/platform/');
  if(process.env.REPLY_PREVIEW)await page.screenshot({path:'tmp/admin360/bg15/avd-invite716.png'});
  await ctx.setOffline(true);
  await view.locator('.owner-receipt').waitFor({timeout:3000});
  assert.equal(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]).includes('Fixture-password-75')),false);
  approved=true;await ctx.setOffline(false);
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  // Read the animation while the visible notice is still attached. A second
  // round trip can outlive this four-second toast on a busy runner.
  const toast=await page.waitForFunction(()=>{
    for(const node of document.querySelectorAll('#toastBox .toast.ok')){
      if(!/تم تفعيل حسابك|Your account is active/.test(node.textContent))continue;
      const style=getComputedStyle(node);
      if(node.getClientRects().length&&style.visibility==='visible')return {animation:style.animationName};
    }
    return null;
  },undefined,{timeout:20000});
  assert.equal((await toast.jsonValue()).animation,'none');
  assert.equal(new URL(page.url()).searchParams.get('workspace'),workspaceId);
  assert.equal(await page.locator('html').getAttribute('data-wf-account-state'),'ready');
  assert.equal(await page.locator('#toastBox').getAttribute('role'),'status');
  assert.equal(await page.locator('#toastBox').getAttribute('aria-live'),'polite');
  assert.equal(await page.evaluate(()=>WFCloud.getSnapshot().currentAccount.id),id);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('wf.ownerActivation.handoff.v1')),null);
  assert.equal(actions.filter(action=>action==='auth.signIn').length,1);
});

}
