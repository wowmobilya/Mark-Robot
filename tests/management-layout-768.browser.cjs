'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='90000000-0000-4000-8000-000000000082';
for (const [engine,lang] of [[chromium,'ar'],[webkit,'ar'],[chromium,'fr'],[webkit,'ru']]) test('Management keeps words intact at increased text sizes '+engine.name()+' '+lang,async t=>{
  const browser=await engine.launch();t.after(()=>browser.close());
  const page=await browser.newPage({
    userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36 MarkRobotAndroid/1.0.0 WowManagementAndroid/1',
    viewport:{width:320,height:568},isMobile:true,hasTouch:true,serviceWorkers:'block',
    reducedMotion:lang==='ar'?'reduce':'no-preference',locale:lang});
  page.setDefaultTimeout(12000);
  await require('./fixtures/seen-shell-prompts.cjs')(page);
  const actor={id:'49d48a70-2922-423a-bdeb-7c3eddfd7c40',role:'owner',
    name:'مؤسسة الجيل الجديد للصناعات الخشبية والتصميم الداخلي للمكاتب والمنازل',username:'fixture_login',status:'active',sessionVersion:1,
    permissions:['chat.view','chat.edit','invoices.view','products.view','finance.view','reports.view']};
  const identity={currentAccount:actor,accounts:[actor],audit:[],revision:1,allowedApps:['management','accounting','showroom','chat']};
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,productionOrigin:origin,endpoint:origin+'/wow-cloud',workspaceId,publishableKey:'fixture'})});
    if(u.pathname==='/wow-chat-status')return route.fulfill({json:{ok:true,enabled:true,staffPost:true,hours:24,
      members:[]}});
    if(u.pathname==='/wow-cloud'||u.pathname==='/mark-subscriptions'){
      const {action}=req.postDataJSON();
      if(action==='auth.signIn'||action==='session.snapshot'||action==='session.touch')
        return route.fulfill({json:{ok:true,workspaceId,identity,session:{access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}}});
      if(action==='subscription.status')return route.fulfill({json:{ok:true,subscription:{plan:'Fixture',expiresAt:'2027-01-05T18:30:00Z',active:true,hasAccess:true},requests:[]}});
      return route.fulfill({json:{ok:true,workspaceId,changes:[],cursor:0,hasMore:false,rooms:[],me:actor,members:[],messages:[],items:[],contacts:[],total:0}});
    }
    const file=path.resolve(root,'.'+u.pathname.replace(/\/$/,'/index.html'));
    if(req.method()!=='GET'||!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''}).catch(()=>{});}
  });
  await page.addInitScript(lang=>{localStorage.setItem('wf_lang',lang);localStorage.setItem('wf_theme',lang==='ar'?'dark':'light');},lang);
  await page.goto(origin+'/?wf-cloud=employee&workspace='+workspaceId,{waitUntil:'domcontentloaded'});
  await page.locator('#wfAccountLoginUsername').fill('fixture_login');
  await page.locator('#wfAccountLoginPassword').fill('Fixture-only-secret');
  await page.locator('#wfAccountLoginForm [type=submit]').tap();
  await page.locator('html[data-owner-view=apps] #wfCompanyApps').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const title=page.locator('#mkWork .wf-owner-brand strong');
  await page.locator('#mkWork .wf-owner-brand strong[aria-expanded=false]').waitFor();
  await title.tap();
  assert.equal(await title.getAttribute('aria-expanded'),'true');
  assert.ok(await title.evaluate(el=>{
    const bar=el.closest('.wf-owner-bar');
    return el.clientWidth>bar.clientWidth*.65 && el.scrollHeight<=el.clientHeight+1 &&
      [...bar.querySelectorAll('button')].filter(b=>b.getClientRects().length).every(b=>b.getBoundingClientRect().top>=el.getBoundingClientRect().bottom);
  }),'expanded company name uses the row without overlaying shortcuts');
  await title.tap();
  assert.equal(await title.getAttribute('aria-expanded'),'false');
  await page.locator('[data-manage=chat]').tap();
  const section=page.locator('#wfSubscriptionDialog[open][data-app-manager]');
  await section.waitFor();
  await page.addStyleTag({content:'html{font-size:'+(lang==='fr'?150:200)+'%!important}'});
  await page.evaluate(()=>document.fonts.ready);
  // Measure each word, not the whole label. Wrapping between words is intentional.
  async function completeLabels(selector,count){
    const buttons=section.locator(selector+' button:visible');
    assert.equal(await buttons.count(),count);
    assert.deepEqual(await buttons.evaluateAll(nodes=>nodes.flatMap(b=>{
      const issues=[],box=b.getBoundingClientRect();
      if(box.width<44||box.height<44||box.x<0||box.right>innerWidth+1||
         b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1)issues.push(b.innerText+' bounds');
      const walker=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);
      for(let n=walker.nextNode();n;n=walker.nextNode()){
        for(const m of n.data.matchAll(/\p{L}[\p{L}\p{M}]*/gu)){
          const range=document.createRange();
          range.setStart(n,m.index);range.setEnd(n,m.index+m[0].length);
          const lines=[...range.getClientRects()].filter(r=>r.width>.5);
          if(lines.length&&lines.some(r=>Math.abs(r.top-lines[0].top)>2||r.left<box.left-1||r.right>box.right+1))
            issues.push(m[0]);
        }
      }
      return issues;
    })),[]);
  }
  await completeLabels('.wf-owner-jumps',3);
  await section.locator('[aria-controls=wfOwnerGroup-team]').tap();
  await completeLabels('#wfOwnerGroup-team .wf-sub-team',4);
  await section.locator('[aria-controls=wfOwnerGroup-plan]').tap();
  await completeLabels('.wf-sub-app-strip',3);
  await section.locator('[aria-controls=wfOwnerGroup-team]').tap();
  await section.locator('[data-command=add]').tap();
  await section.locator('#wfAccountEditor').waitFor();
  await page.setViewportSize({width:320,height:320});
  const back=section.locator('.wf-sub-head [data-command=back]');
  await back.tap();
  await section.locator('.wf-owner-jumps').waitFor();
});
