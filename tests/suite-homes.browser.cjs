'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='60000000-0000-4000-8000-000000000068';
const config=fs.readFileSync(path.join(root,'modules/platform/cloud/wow-cloud-config.js'),'utf8');
const fixture='window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,projectUrl:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'test'})+';';
const topics={
  accounting:['إضافة منتج للفاتورة','إضافة إلى الفاتورة'],
  showroom:['كيف أبحث عن موديل متوفر في المعرض؟','المتاح فقط'],
  chat:['كيف أراسل موظفًا على الخاص؟','محادثة خاصة']
};
function unpack(pack,lazy){
  const base=4+pack.readUInt32BE(),index=JSON.parse(pack.subarray(4,base));
  return key=>{
    if(!Object.hasOwn(index,key))return null;
    const [contentType,pos,len]=index[key];
    let body=typeof pos==='string'?lazy.get(pos):pack.subarray(base+pos,base+pos+len);
    assert.equal(body?.length,len,key);
    if(key==='/index.html'){
      assert(body.includes(config));
      body=body.toString().replace(config,()=>fixture);
    }
    return {contentType,body};
  };
}
test('WOW Robot on the three packaged Android home screens',async t=>{
  const {buildBusinessStartup}=await import('../scripts/build-business-startup.mjs');
  const build=chat=>{const lazy=new Map();return unpack(buildBusinessStartup(root,chat,lazy),lazy);};
  const business=build(false),chatPack=build(true);
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  // The workflow serializes files, but nested subtests can still compete for
  // the same Chromium process while each shell signs in and opens its store.
  for(const app of Object.keys(topics))for(const role of ['owner','custom'])await t.test(app+' '+role,async t=>{
    const chat=app==='chat',get=chat?chatPack:business;
    const userAgent='Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Chrome/125 Mobile Safari/537.36 '+
      (chat?'MarkRobotAndroid/1.0.77 WowChatAndroid/1 WowLocalChat/1':'MarkBusiness/1.1 AndroidBusiness/1');
    const page=await browser.newPage({userAgent,isMobile:true,hasTouch:true,locale:'ar',serviceWorkers:'block',
      viewport:{width:360,height:740},reducedMotion:'reduce'});
    t.after(()=>page.close());
    page.setDefaultTimeout(6500);
    const actor={id:'b50c7170-2922-423a-bdeb-7c3eddfd7c40',role,name:'Fixture',username:'fixture_login',status:'active',sessionVersion:1,
      permissions:['chat.view','chat.edit','invoices.view','products.view','finance.view','reports.view']};
    const customer={...actor,id:'b50c7170-2922-423a-bdeb-7c3eddfd7c42',role:'customer',name:'أحمد العلي',username:'ahmed22'};
    const identity={currentAccount:actor,accounts:[actor,customer],audit:[],revision:1,allowedApps:['management','chat','showroom','accounting']};
    const errors=[],misses=[],events=[];
    page.on('pageerror',err=>errors.push(err.message));
    await require('./fixtures/seen-shell-prompts.cjs')(page);
    await page.addInitScript(()=>{localStorage.setItem('wf_lang','ar');window.WowChatUpdatesPort={postMessage(){}};});
    await page.routeWebSocket('**/*',ws=>ws.close());
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin)return route.abort();
      if(req.method()==='POST'){
        const {action}=req.postDataJSON();events.push(action);
        const ok=data=>route.fulfill({json:{ok:true,...data}});
        if(['auth.signIn','session.snapshot','session.touch'].includes(action))
          return ok({workspaceId,identity,session:{access_token:'fixture',refresh_token:'fixture-refresh',expires_at:Date.now()/1000+3600}});
        if(action==='guide.owner'){assert.equal(url.pathname,'/mark-admin-guide');assert.equal(req.postDataJSON().workspaceId,workspaceId);return ok({answer:'جواب من الخدمة التجريبية'});}
        if(action==='chat.people')return ok({people:[{id:customer.id,username:customer.username,owner:false}]});
        if(action==='chat.direct')return ok({roomId:'00000000-0000-4000-8000-000000000003'});
        if(action==='chat.sendFile'){
          const file=req.postDataJSON();
          assert.equal(file.mime,'application/pdf');assert.match(file.name,/\.pdf$/i);
          assert.equal(Buffer.from(file.data,'base64').subarray(0,5).toString(),'%PDF-');
          return ok({id:'42'});
        }
        if(action==='chat.rooms')return ok({rooms:[{id:'00000000-0000-4000-8000-000000000002',kind:'group',role:'owner',name:'Fixture',unread:0}]});
        if(action==='subscription.status')return ok({subscription:{plan:'Fixture',active:true,hasAccess:true},requests:[]});
        return ok({workspaceId,changes:[],cursor:0,hasMore:false,me:actor,members:[actor],messages:[],items:[],history:[],contacts:[],total:0});
      }
      const key=url.pathname==='/'+app+'/'?'/index.html':url.pathname+url.search;
      const file=get(key);
      if(!file&&['script','stylesheet'].includes(req.resourceType()))misses.push(key);
      return file?route.fulfill(file):route.abort();
    });
    const entry=page.locator('.wow-suite-robot[data-wow-robot="'+app+'"]'),dialog=page.locator('#wowOwnerGuide');
    try{
      await page.goto(origin+'/'+app+'/',{waitUntil:'commit'});
      await page.locator('#wfAccountLoginUsername').fill(actor.username);
      assert.equal(await entry.count(),0);
      await page.locator('#wfAccountLoginPassword').fill('fixture-only');
      await page.locator('#wfAccountLoginForm [type=submit]').tap();
      await page.locator('html[data-wf-account-state=ready]:not(.wf-booting) .page.active').first().waitFor();
      await page.locator(chat?'#page-chat.active .wf-chat-sidebar-tools':'#page-dashboard.active #mkWork .mk-brief').first().waitFor();
      assert(events.includes('auth.signIn'));
      assert.equal(await page.evaluate(()=>window.WFCloud.getSnapshot().currentAccount.role),role);
      if(role!=='owner'){
        await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
        assert.equal(await entry.count(),0);
        assert.equal(await dialog.count(),0);
        assert.deepEqual(errors,[]);
        assert.deepEqual(misses,[]);
        return;
      }
      await entry.waitFor();
      const setup=page.locator('#wowSetupCard .wow-setup-dismiss');
      if(await setup.isVisible())await setup.tap();
      assert.equal(await entry.count(),1);
      await entry.locator('img').evaluate(img=>img.decode());
      if(process.env.WOW_SUITE_PROOFS)await page.screenshot({path:path.join(process.env.WOW_SUITE_PROOFS,app+'-home.png')});
      await entry.tap();
      await dialog.waitFor();
      const input=dialog.locator('.mg-input');
      await input.fill(topics[app][0]);await input.press('Enter');
      await dialog.locator('.mg-answer').filter({hasText:topics[app][1]}).waitFor();
      assert(!events.includes('guide.owner'));
      if(process.env.WOW_SUITE_PROOFS)await page.screenshot({path:path.join(process.env.WOW_SUITE_PROOFS,app+'-suite.png')});
      await input.fill('افتح بروفرما');await input.press('Enter');
      await dialog.locator('.mg-review').waitFor({timeout:3500});
      assert(!events.includes('guide.owner'));
      await dialog.locator('[data-guide=dismiss]').tap();
      assert.equal(await dialog.locator('a.wow-suite-talk').getAttribute('href'),'https://apps.wowfurniture.com.tr/open/management/?robot=1');
      await input.fill('جهز لي مسودة رسالة للزبون');await input.press('Enter');
      await dialog.locator('.mg-answer').filter({hasText:'جواب من الخدمة التجريبية'}).waitFor({timeout:4000});
      assert.equal(events.filter(x=>x==='guide.owner').length,1);
      await input.fill('جهز بروفرمة لأحمد فيها طاولتين بسعر ١٠٠ دولار');await input.press('Enter');
      await dialog.locator('.mg-destination').tap();
      const confirm=dialog.locator('[data-quote=send]');
      await confirm.waitFor();
      assert.equal(await dialog.locator('.mg-draft-total').innerText(),'200.00 USD');
      assert.equal(await dialog.locator('.mg-quote-name').innerText(),'أحمد العلي');
      assert(!events.some(x=>/^chat\.send/.test(x)));
      if(process.env.WOW_SUITE_PROOFS)await page.screenshot({path:path.join(process.env.WOW_SUITE_PROOFS,app+'-review.png')});
      await confirm.tap();
      await dialog.locator('.mg-quote').waitFor({state:'detached'});
      assert.equal(events.filter(x=>x==='chat.sendFile').length,1);
      assert(!events.includes('chat.send'));
      await input.fill('أوامر المحاسبة');await input.press('Enter');
      await dialog.locator('[data-ledger=menu]').waitFor();
      assert.equal(await dialog.locator('.mg-action-choices button').count(),6);
      await dialog.locator('[data-ledger-action=transfer]').tap();
      await dialog.locator('[data-ledger=transfer]').waitFor();
      await dialog.locator('[data-ledger-action=cancel]').tap();
      assert.equal(events.filter(x=>x==='guide.owner').length,1);
      assert.equal(events.filter(x=>x==='guide.owner').length,1);
      await page.context().setOffline(true);
      await dialog.waitFor({state:'detached'});
      await entry.waitFor({state:'detached'});
      assert.deepEqual(errors,[]);
      assert.deepEqual(misses,[]);
    }catch(e){
      const debug=await page.evaluate(()=>{
        const a=window.WFAccountAccess,s=window.WFCloud?.getSnapshot?.(),d=document.documentElement.dataset;
        return {app:window.WFBusinessApp,chat:window.WFMarkChatApp,edition:window.WFAndroidEdition,
          page:document.querySelector('.page.active')?.id,account:d.wfAccountState,mode:s?.mode,authenticated:s?.authenticated,
          owner:s?.currentAccount?.role,same:s?.currentAccount?.id===s?.userId,mgmt:a?.appAllowed?.('management'),
          validating:a?.isRevalidating?.(),slot:!!document.querySelector('#mkWork .mk-brief,.wf-chat-sidebar-tools'),
          guide:!!window.WFMarkGuide,local:!!window.WOWOwnerGuide,modal:[...document.querySelectorAll('dialog[open]')].map(x=>x.id),
          entry:document.querySelector('.wow-suite-robot')?.getBoundingClientRect()?.toJSON(),answer:document.querySelector('.mg-answer')?.textContent?.slice(0,100)};
      });
      t.diagnostic(JSON.stringify({app,debug,errors,misses,events:[...new Set(events)]}));throw e;
    }
  });
});
