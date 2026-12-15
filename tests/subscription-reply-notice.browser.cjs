'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash,randomBytes,randomUUID}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');
const origin='https://markrobot.wowfurniture.com.tr';

async function applicant(t,mode){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
    userAgent:'MarkRobotAndroid/1.0.4 WowManagementAndroid/1',serviceWorkers:'block',reducedMotion:'reduce'});
  const page=await ctx.newPage(),token='fixture:'+randomBytes(84).toString('hex');
  const posts=[],errors=[],workspaceId=randomUUID(),setupToken=randomBytes(32).toString('hex');
  let state='pending';
  page.setDefaultTimeout(15000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(({mode,token})=>{
    localStorage.setItem('wf_lang','ar');
    window.nativeCalls=[];
    if(mode==='upgrade'&&!sessionStorage.getItem('fixture-updated'))return;
    window.WowOwnerReplyPort={
      postMessage(raw){
        const msg=JSON.parse(raw);
        window.nativeCalls.push(msg);
        if(msg.action!=='track')return;
        const {action,requestId,tag}=msg;
        const respond=overrides=>this.onmessage?.({data:JSON.stringify({action,requestId,tag,token,...overrides})});
        if(mode==='late'){
          window.releaseToken=()=>respond({});
          return;
        }
        queueMicrotask(()=>{
          if(mode==='mismatch'){
            respond({requestId:crypto.randomUUID()});
            respond({tag:tag.replace(/^./,c=>c==='0'?'1':'0')});
          }else respond(mode==='denied'?{token:''}:{});
        });
      }
    };
  },{mode,token});
  // Serve only the local build. No device registration, company or network write.
  await ctx.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/functions/v1/wow-cloud',workspaceId:null,publishableKey:'fixture'})});
    if(req.method()==='POST'){
      const body=req.postDataJSON();
      posts.push({body,path:url.pathname,authorization:req.headers().authorization});
      if(body.action==='subscription.apply')return route.fulfill({json:{ok:true,id:body.requestId,state:'pending'}});
      if(body.action==='subscription.reply'){
        const reply={ok:true,id:body.requestId,state};
        if(state==='approved')Object.assign(reply,{workspaceId,setupToken,expiresAt:new Date(Date.now()+3600000).toISOString(),
          ownerName:'Test Owner',ownerAuthorized:true});
        return route.fulfill({json:reply});
      }
      return route.fulfill({json:{ok:true}});
    }
    const file=path.join(root,url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname);
    if(req.method()!=='GET'||!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file});
  });
  await page.goto(origin+'/?wf-cloud=employee',{waitUntil:'domcontentloaded'});
  const box=page.locator('#wfSubscriptionEntry');
  await page.locator('#wowEntryOptions').tap();
  await page.locator('#wfSubscriptionTab').tap();
  await box.locator('[name=companyName]').fill('Test Workshop');
  await box.locator('[name=name]').fill('Test Owner');
  await box.locator('[name=contact]').fill('owner@example.test');
  await box.locator('button[type=submit]').tap();
  await box.locator('form[aria-busy=false][hidden]').waitFor({state:'attached'});
  const applies=posts.filter(p=>p.body.action==='subscription.apply');
  assert.equal(applies.length,1);
  const {body,path:api,authorization}=applies[0];
  assert.equal(api,'/functions/v1/mark-subscriptions');
  assert.equal(authorization,undefined);
  assert.equal(body.app,'management');
  assert.match(body.replyToken,/^[0-9a-f]{64}$/);
  const {requestId}=body;
  const tag=createHash('sha256').update('wow/notice/v1/'+body.replyToken).digest('hex');
  let calls=await page.evaluate(()=>window.nativeCalls);
  if(mode==='upgrade'){
    // An older install saved the pending nonce before the notification bridge was available.
    assert.deepEqual(calls,[]);
    await page.evaluate(()=>sessionStorage.setItem('fixture-updated','yes'));
    const registered=page.waitForResponse(res=>res.request().method()==='POST'&&
      res.request().postDataJSON()?.action==='subscription.reply'&&res.request().postDataJSON()?.pushToken===token);
    await page.reload({waitUntil:'domcontentloaded'});
    const fresh=await registered;
    assert.deepEqual(fresh.request().postDataJSON(),{action:'subscription.reply',app:'management',requestId,replyToken:body.replyToken,pushToken:token});
    assert.equal(fresh.request().headers().authorization,undefined);
    assert.equal((await fresh.json()).state,'pending');
    await page.locator('#wfCompanyReply[data-state=pending]').waitFor();
    calls=await page.evaluate(()=>window.nativeCalls);
  }
  assert.deepEqual(calls.filter(c=>c.action==='track'),[{action:'track',requestId,tag,language:'ar'}]);
  if(mode==='ready')assert.equal(body.pushToken,token);
  else assert.equal(Object.hasOwn(body,'pushToken'),false);
  if(mode==='late')await page.evaluate(()=>window.releaseToken());
  async function tapNotification(next){
    // A suspended activity has no running poll. Only a notification tap can wake this check.
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    state=next;
    const read=page.waitForResponse(res=>res.request().method()==='POST'&&
      res.request().postDataJSON()?.action==='subscription.reply'&&res.ok());
    await page.evaluate(()=>window.dispatchEvent(new Event('wf-open-owner-reply')));
    const response=await read;
    assert.equal((await response.json()).state,next);
    assert.deepEqual(response.request().postDataJSON(),{action:'subscription.reply',app:'management',requestId,replyToken:body.replyToken});
    assert.equal(response.request().headers().authorization,undefined);
  }
  async function checkPrivacy(){
    assert.equal(posts.filter(p=>p.body.action==='subscription.apply').length,1);
    const tokenRequests=posts.filter(p=>JSON.stringify(p.body).includes(token));
    assert.deepEqual(tokenRequests.map(p=>p.body.action),mode==='upgrade'?['subscription.reply']:mode==='ready'?['subscription.apply']:[]);
    assert.equal(await page.evaluate(values=>{
      const visible=JSON.stringify([localStorage,sessionStorage,location.href,document.documentElement.innerHTML,window.nativeCalls]);
      return values.some(raw=>visible.includes(raw));
    },[token,body.replyToken,setupToken]),false);
    assert.deepEqual(errors,[]);
  }
  return {page,box,requestId,tag,tapNotification,checkPrivacy};
}

for(const mode of ['ready','upgrade']){
  test('Management notification tap verifies the current receipt before opening owner setup · '+mode,async t=>{
    const {page,tapNotification,checkPrivacy}=await applicant(t,mode);
    assert.equal(await page.locator('.wf-activation-dialog iframe').count(),0);
    await tapNotification('approved');
    const frame=page.frameLocator('.wf-activation-dialog iframe');
    await frame.locator('.platform-enrollment.owner-approved').waitFor();
    assert.equal(await frame.locator('#owner-field-1').inputValue(),'Test Owner');
    assert.equal(await frame.locator('#owner-field-3').isVisible(),true);
    await checkPrivacy();
  });
}

test('Clearing a pending request after an offline restart cancels its original native notification',async t=>{
  const {page,box,requestId,tag,checkPrivacy}=await applicant(t,'ready');
  // Reload the local shell without a connection or an in-memory copy of the tag.
  await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>false}));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#wfCompanyReply').tap();
  await box.locator('.wf-request-clear').tap();
  await box.locator('.wf-request-clear').tap();
  await box.locator('input[name=name]').waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('wf.ownerRequest.v1.management')),null);
  await page.waitForFunction(()=>window.nativeCalls.some(c=>c.action==='clear'));
  assert.deepEqual(await page.evaluate(()=>window.nativeCalls),[{action:'clear',requestId,tag}]);
  await checkPrivacy();
});

for(const mode of ['denied','late','mismatch']){
  test('Management owner application still works with an unavailable notification token · '+mode,async t=>{
    const {page,box,requestId,tag,tapNotification,checkPrivacy}=await applicant(t,mode);
    await tapNotification('rejected');
    const notice=page.locator('#wfCompanyReply[data-state=rejected]');
    await notice.waitFor({state:'attached'});
    assert.equal(await page.locator('.wf-activation-dialog iframe').count(),0);
    if(!await box.isVisible())await notice.tap();
    await box.locator('.wf-request-clear').tap();
    await box.locator('.wf-request-clear').tap();
    await box.locator('input[name=name]').waitFor();
    await page.waitForFunction(()=>window.nativeCalls.some(c=>c.action==='clear'));
    const cleared=await page.evaluate(()=>window.nativeCalls.filter(c=>c.action==='clear'));
    assert.ok(cleared.length>0);
    for(const entry of cleared)assert.deepEqual(entry,{action:'clear',requestId,tag});
    assert.equal(await page.evaluate(()=>localStorage.getItem('wf.ownerRequest.v1.management')),null);
    await checkPrivacy();
  });
}
