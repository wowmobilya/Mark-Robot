const path=require("node:path"),{randomUUID}=require("crypto"),{chromium,webkit}=require("playwright");
const test=require('node:test'),assert=require('node:assert/strict');
const {start,controls,companies,layout,origin}=require('./fixtures/admin-smart.cjs');
for(const [engine,width,lang] of [[chromium,1366,'ar'],[webkit,390,'ar'],[chromium,320,'fr'],[chromium,820,'en']]){
  test('app directory, switching, scoped drafts and safe confirmation '+engine.name()+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({serviceWorkers:'block',viewport:{width,height:900},hasTouch:true,reducedMotion:width<500?'reduce':'no-preference'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(5500);
    const api=controls(),shot=await start(page,lang,api.route),find=selector=>page.locator(selector);
    await find('.ac-issue').first().waitFor();await layout(page);
    if(process.env.ADMIN_PREVIEW){await page.waitForTimeout(450);await shot('home-'+width);}
    assert.equal(await find('.ac-launch-grid a[href*="/apps/"]').count()>=4,true);
    await page.keyboard.press('Control+k');
    const input=find('dialog[open] input[type=search]');await input.fill('واو chat');
    await input.press('Enter');
    const active=()=>find('.ac-tiles [aria-pressed=true]').getAttribute('data-app');
    const sales=find('.ac-editor [data-role=sales]'),refresh=find('.ac-workspace>.ac-head button');
    const company=find('.ac-workspace>.ac-head select'),review=find('.ac-editor .ac-primary');
    await sales.waitFor();assert.equal(await active(),'chat');await layout(page);
    const swap=async id=>{await company.selectOption(id);await page.waitForFunction(id=>document.querySelector('.ac-workspace[aria-busy=false]')?.dataset.workspace===id,id);};
    await sales.uncheck();assert.equal(await review.isDisabled(),false);
    assert.equal(await find('.ac-reach bdi').innerText(),[7,10].map(n=>n.toLocaleString(lang)).join(' / '));
    for(const id of ['accounting','showroom','mark','chat'])await find('.ac-tiles [data-app="'+id+'"]').tap();
    assert.equal(await sales.isChecked(),false);
    await swap(companies[1].id);assert.equal(await sales.isChecked(),true);assert.equal(await review.isDisabled(),true);
    await swap(companies[0].id);assert.equal(await sales.isChecked(),false);
    if(process.env.ADMIN_PREVIEW){
      await page.evaluate(()=>document.querySelector('.ac-workspace').scrollIntoView({block:'start',behavior:'instant'}));
      await page.waitForTimeout(450);await shot('company-'+width);
    }
    await review.click();const dialog=find('.ac-workspace dialog[open]');
    assert.match(await dialog.innerText(),/واو للأثاث/);
    assert.ok((await dialog.innerText()).includes(({ar:'واو شات',en:'WOW CHAT',fr:'WOW TCHAT'})[lang]));await layout(page);
    if(lang==='ar')assert.match(await dialog.innerText(),/المبيعات/);
    if(process.env.ADMIN_PREVIEW)await shot('review-'+width);
    await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});assert.equal(api.writes.length,0);
    api.drop=true;const prior=api.reads;
    await review.click();await dialog.locator('.ac-primary').click();
    // A dropped receipt is never a confirmed write. Preflight plus one scoped read.
    await find('.ac-notice[data-tone=warn]').waitFor();
    assert.match(await find('.ac-notice').innerText(),/لم يصل تأكيد|No save receipt|Enregistrement non confirmé/);
    assert.equal(api.writes.length,1);assert.equal(api.reads,prior+2);
    assert.equal(api.writes[0].workspaceId,companies[0].id);
    assert.deepEqual(api.writes[0].change,{enabled:true,blockedRoles:['sales'],revision:0,appId:'chat',confirmed:true});
    assert.equal(await find('.ac-history').count(),1);
    api.drop=false;api.conflict=true;
    await find('.ac-toggle').tap();await review.click();await dialog.locator('.ac-primary').click();
    await find('.ac-notice[data-tone=warn]').waitFor();
    assert.match(await find('.ac-notice').innerText(),/تغيّرت الصلاحيات|Access changed|Les droits ont changé/);
    assert.ok(await review.isDisabled());await find('.ac-editor .ac-buttons .ac-secondary').click();
    assert.ok(await sales.isChecked());assert.equal(await find('[data-role=manager]').isChecked(),false);
    api.wrong=true;await refresh.click();await find('.ac-editor input').first().waitFor({state:'detached'});
    assert.equal(await find('.ac-toggle').count(),0);
    assert.deepEqual(errors,[]);
  });
}


test('a cloud restriction locks open surfaces, leaves authorized routes available, and releases the gate only on revalidation',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  for(const surface of ['chat','showroom','accounting','mark']){
    const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,serviceWorkers:'block'});
    page.setDefaultTimeout(4500);
    const errors=[];page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html dir="rtl" lang="ar"><body><div class="page active" id="page-dashboard"></div></body></html>'}));
    await page.goto(origin+'/?wf-cloud=employee&proof=sensitive');
    await page.evaluate(({surface,workspaceId})=>{
      if(surface==='chat')window.WFMarkChatApp=true;
      else if(surface!=='mark')window.WFBusinessApp=surface;
      let state={authenticated:true,configured:true,workspaceId,restrictedApps:[surface],currentAccount:{id:'fixture',role:'owner',status:'active',sessionVersion:1,permissions:[]}};
      let send;
      window.changeAccess=restrictedApps=>send(state={...state,restrictedApps});
      window.WFCloudClient={isRemoteMode:()=>true,getClient:()=>({
        isConfigured:()=>true,touch:()=>true,ready:Promise.resolve(state),subscribe:f=>send=f,getSnapshot:()=>state,refresh:async()=>{send(state);return state;}
      })};
    },{surface,workspaceId:companies[0].id});
    const src=file=>path.resolve(__dirname,'..',file);
    for(const file of ['accounts-policy.js','accounts-data-policy.js','modules/business-apps/routes.js','accounts-access.js'])await page.addScriptTag({path:src(file)});
    await page.addStyleTag({path:src('accounts-access.css')});
    await page.evaluate(()=>{window.readyToUse=false;WFAccountAccess.beforeInit().then(()=>window.readyToUse=true);});
    const gate=page.locator('dialog.wf-app-restricted');
    await gate.waitFor();await layout(page);await page.keyboard.press('Escape');
    assert.equal(await gate.isVisible(),true);
    assert.equal(await page.evaluate(()=>readyToUse||WFAccountAccess.canRoute('dashboard')),false);
    for(const href of await gate.locator('a').evaluateAll(links=>links.map(a=>a.href))){
      const u=new URL(href);assert.equal(u.origin,origin);assert.equal(u.searchParams.get('workspace'),companies[0].id);
      assert.equal(u.searchParams.has('proof'),false);assert.notEqual(u.pathname,surface==='mark'?'/':'/'+surface+'/');
    }
    await page.evaluate(()=>changeAccess([]));await page.waitForFunction(()=>readyToUse);await gate.waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>WFAccountAccess.canRoute('dashboard')),true);
    if(surface==='mark'){
      const results=await page.evaluate(()=>{
        changeAccess(['chat','showroom','accounting']);
        return ['chat','finance','gallery','invoices','products','assistant','workflows'].map(WFAccountAccess.canRoute);
      });
      assert.deepEqual(results,[false,false,false,true,true,true,false]);
      await page.evaluate(()=>{changeAccess([]);document.querySelector('.page').id='page-chat';changeAccess(['chat']);});
      await gate.waitFor();assert.equal(await gate.locator('h2').innerText(),'WOW CHAT');
    }
    await page.evaluate(s=>changeAccess([s]),surface);await gate.waitFor();
    assert.deepEqual(errors,[]);await page.close();
  }
});


for(const [engine,width,lang] of [[webkit,390,'ar'],[chromium,1366,'en'],[chromium,320,'tr']]){
  test('admin smart cards, routing and local layout '+engine.name()+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const context=await browser.newContext({serviceWorkers:'block',viewport:{width,height:844},
      hasTouch:true,reducedMotion:'reduce',colorScheme:width===320?'light':'dark'});
    const errors=[],adminId=randomUUID(),key='wf.platform.home.v1.'+adminId;
    async function open(id){
      const page=await context.newPage();page.setDefaultTimeout(5500);
      page.on('pageerror',error=>errors.push(error.message));
      await start(page,lang,async(b,r)=>{
        if(b.action==='platform.company.ownerAlerts'){await r.fulfill({json:{ok:true,total:2,requests:[]}});return true;}
        if(b.action==='platform.support.list'){await r.fulfill({json:{ok:true,unreadCases:3,cases:[]}});return true;}
      },id);
      await page.waitForSelector('.sh-home .sh-mark');
      await layout(page);return page;
    }
    const page=await open(adminId);
    const home=page.locator('.sh-home'),dots=home.locator('.sh-dot');
    const editor=home.locator('.sh-customize'),edit=home.locator('.sh-edit');
    const first=p=>p.locator('.sh-home>[data-home-card]').first().getAttribute('data-home-card');
    await dots.nth(4).waitFor();
    assert.equal(await first(page),'welcome');
    assert.equal(await home.locator('.sh-pause').textContent(),'▶');
    assert.equal(await home.locator('.sh-mark').evaluate(n=>n.complete&&n.naturalWidth),512);
    for(const i of [2,1,4,2,1])await dots.nth(i).tap();
    assert.equal(await home.locator('.sh-value').innerText(),(2).toLocaleString(lang));
    await home.locator('.sh-action').tap();await page.waitForSelector('details.platform-owner-alerts[open]');
    await page.locator('.platform-owner-alerts summary').tap();
    await dots.nth(2).tap();
    assert.equal(await home.locator('.sh-value').innerText(),(3).toLocaleString(lang));
    await dots.nth(4).tap();
    assert.equal(await home.locator('.sh-value').innerText(),(6).toLocaleString(lang));
    assert.ok((await home.locator('.sh-desc').innerText()).includes((74).toLocaleString(lang)));
    await edit.tap();await editor.waitFor();await layout(page);
    const row=k=>editor.locator('[data-card="'+k+'"]');
    await row('metrics').locator('.sh-up').tap();
    await page.keyboard.press('Escape');await editor.waitFor({state:'hidden'});
    assert.equal(await first(page),'welcome');
    await edit.tap();await row('metrics').locator('.sh-up').tap();
    await row('metrics').locator('.sh-size').tap();await row('follow').locator('input').uncheck();
    await editor.locator('.ac-primary').tap();await editor.waitFor({state:'hidden'});
    assert.equal(await first(page),'metrics');
    assert.equal(await home.locator('[data-home-card=metrics]').getAttribute('data-home-size'),'wide');
    assert.equal(await home.locator('[data-home-card=follow]').isVisible(),false);
    assert.equal(await dots.count(),4);
    assert.equal(await dots.first().getAttribute('title'),await dots.first().getAttribute('aria-label'));
    assert.ok(!(await home.locator('.sh-view').innerText()).includes(companies[1].name));await layout(page);
    const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert.deepEqual(Object.keys(saved).sort(),['hidden','order','sizes','version']);
    assert.deepEqual(saved.hidden,['follow']);
    assert.ok(!JSON.stringify(saved).includes(companies[0].name));
    await dots.nth(2).tap();await home.locator('.sh-action').tap();await page.waitForURL('**/#support');
    await page.close();
    const other=await open(randomUUID());assert.equal(await first(other),'welcome');await other.close();
    const again=await open(adminId);assert.equal(await first(again),'metrics');
    await again.locator('.sh-edit').tap();await again.locator('.sh-customize .ac-secondary').first().tap();
    await again.locator('.sh-customize .ac-primary').tap();assert.equal(await first(again),'welcome');
    assert.equal(await again.locator('[data-home-card=follow]').isVisible(),true);
    assert.deepEqual(errors,[]);
  });
}


test('home shortcuts follow the selected company, all clears filters and only a reviewed draft can reapply past access',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const p=await browser.newPage({serviceWorkers:'block',hasTouch:true,reducedMotion:'reduce',colorScheme:'dark',viewport:{width:390,height:870}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
  const api=controls(),get=q=>p.locator(q);
  await start(p,'ar',api.route);
  assert.match(await get('.platform-language-settings-trigger').textContent(),/العربية/);
  assert.equal(await get('[data-admin-pref=theme] option:checked').textContent(),'حسب الجهاز');
  await get('.ac-issue').first().waitFor();
  const expand=get('.ac-expand');
  await expand.waitFor();
  assert.equal(await get('.ac-issue:visible').count(),3);
  await expand.tap();assert.ok(await get('.ac-issue:visible').count()>3);
  await expand.tap();assert.equal(await get('.ac-issue:visible').count(),3);
  await get('.ac-meter[data-tone=expired]').tap();
  await p.waitForURL('**/#companies');
  assert.equal(await get('.platform-overview-status select').inputValue(),'expired');
  await get('.platform-section-link[href="#home"]').tap();
  await get('.sh-dot').last().tap();await get('.sh-action').tap();
  await p.waitForURL('**/#companies');
  assert.equal(await get('.platform-overview-status select').inputValue(),'all');
  await get('#platform-page-companies>.platform-company-card').first().waitFor();
  assert.equal(await get('#platform-page-companies>.platform-company-card:visible').count(),companies.length);
  await get('.platform-section-link[href="#home"]').tap();
  await get('.ac-launch .ac-select').selectOption(companies[1].id);
  for(const a of await get('.ac-company-links a,.ac-launch-grid a').all()){
    assert.ok((await a.getAttribute('href')).startsWith('#company/'+companies[1].id));
  }
  await get('.ac-launch .ac-select').selectOption(companies[0].id);
  await get('.ac-launch-grid a[href$="/chat"]').tap();
  const sales=get('.ac-editor [data-role=sales]');await sales.uncheck();
  await get('.ac-tiles [data-app=mark]').tap();
  const history=api.values.get(companies[0].id).apps.find(a=>a.appId==='chat').history;
  history.push({at:new Date().toISOString(),enabled:true,blockedRoles:['manager']});
  await p.keyboard.press('Control+k');
  const search=get('dialog[open] input[type=search]');
  await search.fill('واو chat');await search.press('Enter');
  await get('.ac-tiles [data-app=chat][aria-pressed=true]').waitFor();
  assert.equal(await sales.isChecked(),false);
  await get('.ac-editor .ac-buttons .ac-secondary').tap();
  await get('.ac-history summary').tap();await get('.ac-restore').tap();
  assert.equal(await get('.ac-editor [data-role=manager]').isChecked(),false);
  assert.equal(await sales.isChecked(),true);
  assert.equal(api.writes.length,0);
  await get('.ac-editor .ac-primary').tap();
  assert.match(await get('.ac-workspace dialog').innerText(),/المدير/);
  await p.keyboard.press('Escape');assert.equal(api.writes.length,0);
  await get('.ac-editor .ac-primary').tap();await get('.ac-workspace dialog .ac-primary').tap();
  await get('.ac-notice[data-tone=ok]').waitFor();
  assert.deepEqual(api.writes.map(b=>[b.workspaceId,b.change.appId,b.change.blockedRoles,b.change.confirmed]),[[companies[0].id,'chat',['manager'],true]]);
  await get('.ac-workspace>.ac-head select').selectOption(companies[2].id);
  await get('.ac-workspace[data-workspace="'+companies[2].id+'"][aria-busy=false]').waitFor();
  await get('.platform-section-link[href="#home"]').tap();
  await get('.ac-launch .ac-select').waitFor();
  assert.equal(await get('.ac-launch .ac-select').inputValue(),companies[2].id);
  assert.ok((await get('.ac-launch-grid a').first().getAttribute('href')).includes(companies[2].id));
  assert.deepEqual(errors,[]);
});


test('support replaces stale counts with an unknown state and refreshes on re-entry',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  let fail=false,total=7;
  await start(page,'en',async(b,r)=>{
    if(b.action!=='platform.support.list')return;
    await r.fulfill(fail?{status:503,json:{ok:false}}:{json:{ok:true,cases:[],unreadCases:total}});return true;
  });
  const badge=page.locator('.platform-support-count'),card=page.locator('.ac-meter[data-tone=support]');
  await page.waitForFunction(()=>document.querySelector('.platform-support-count')?.dataset.unread==='7');
  fail=true;await card.tap();
  await page.waitForSelector('#platform-support-inbox button');
  await page.locator('.platform-section-link[href="#home"]').tap();await card.waitFor();
  assert.equal(await badge.getAttribute('data-unread'),null);assert.equal(await badge.textContent(),'');
  assert.equal(await card.locator('strong').textContent(),'—');
  fail=false;total=0;await card.tap();
  await page.waitForFunction(()=>document.querySelector('.platform-support-count')?.dataset.unread==='0');
  await page.locator('.platform-section-link[href="#home"]').tap();await card.waitFor();
  assert.equal(await card.locator('strong').textContent(),'0');
});

test('RTL carousel accepts a swipe, pauses while editing and respects live reduced motion changes',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({serviceWorkers:'block',hasTouch:true,reducedMotion:'no-preference',viewport:{width:390,height:844}});
  page.setDefaultTimeout(6000);
  await page.clock.install();
  await start(page,'ar');
  const card=page.locator('.sh-welcome'),dots=card.locator('.sh-dot'),pause=card.locator('.sh-pause');
  await dots.nth(4).waitFor();
  const selected=()=>dots.evaluateAll(items=>items.findIndex(b=>b.getAttribute('aria-pressed')==='true'));
  await dots.first().tap();
  for(const [type,clientX] of [['pointerdown',91],['pointerup',247]]){
    await card.dispatchEvent(type,{pointerType:'touch',isPrimary:true,clientX,clientY:210});
  }
  assert.equal(await selected(),1);assert.equal(await pause.textContent(),'▶');
  await pause.tap();assert.equal(await pause.textContent(),'Ⅱ');
  await page.clock.fastForward(10000);assert.equal(await selected(),2);
  await page.locator('.sh-edit').tap();await page.locator('dialog.sh-customize[open]').waitFor();
  await page.clock.fastForward(10000);assert.equal(await selected(),2);
  await page.keyboard.press('Escape');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.querySelector('.sh-pause')?.textContent==='▶');
  await page.clock.fastForward(11000);assert.equal(await selected(),2);
  for(const n of [3,4,0])await dots.nth(n).tap();
  assert.equal(await selected(),0);
});
