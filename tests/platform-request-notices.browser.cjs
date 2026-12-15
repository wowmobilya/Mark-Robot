'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {chromium,webkit}=require('playwright');
const {start,companies,layout}=require('./fixtures/admin-smart.cjs');
for(const [engine,width,lang] of [[chromium,360,'ar'],[webkit,820,'fr'],[chromium,1280,'ru']]){
  test('Founder request notices · '+engine.name()+' '+lang+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:815},isMobile:width<1000,hasTouch:true,serviceWorkers:'block',
      locale:lang,reducedMotion:lang==='ar'?'reduce':'no-preference',colorScheme:lang==='ar'?'dark':'light'});
    page.setDefaultTimeout(6500);
    const errors=[],writes=[],reads=[],admin=randomUUID();
    let deny=false;
    page.on('pageerror',e=>errors.push(e.message));
    const make=()=>({id:randomUUID(),kind:'new',state:'pending',app:'showroom',companyName:'Example',
      name:'Private Name',contact:'private@example.test',createdAt:new Date().toISOString()});
    const rows=[make()],approved={...make(),state:'approved',workspaceId:companies[0].id};
    await start(page,lang,async (b,r)=>{
      const ok=data=>r.fulfill({json:{ok:true,...data}}).then(()=>true);
      if(b.action==='auth.refresh')return ok({workspaceId:companies[0].id,identity:{currentAccount:{id:admin,name:'Admin',status:'active',sessionVersion:1}},
        session:{access_token:'refreshed',refresh_token:'fixture',expires_at:Date.now()/1000+3600}});
      if(b.action==='platform.company.ownerAlerts')return ok({total:0,requests:[]});
      if(b.action==='platform.support.list')return ok({cases:[],unreadCases:3});
      if(b.action==='platform.subscriptionRequests.list'){
        if(deny){await r.fulfill({status:403,json:{ok:false,error:{code:'ACCESS_DENIED'}}});return true;}
        reads.push(b);const data=b.state==='approved'?[approved]:b.state==='pending'?rows:[];
        return ok({total:data.length,requests:data.slice(b.offset,b.offset+30)});
      }
      if(b.action.startsWith('platform.subscriptionRequests.'))writes.push(b);
    },admin);
    const bell=page.locator('.platform-header-link[href="#support"]'),menu=page.locator('.sr-notices');
    const card=id=>page.locator('.sr-card[data-request="'+id+'"]');
    const count=async n=>page.waitForFunction(n=>document.querySelector('.sr-badge')?.textContent===n,n.toLocaleString(lang));
    const navigate=hash=>page.evaluate(hash=>{location.hash=hash;},hash);
    await count(1);await page.locator('.sr-shortcut').waitFor();await layout(page);
    if(process.env.ORDER_PREVIEW)await page.screenshot({path:process.env.ORDER_PREVIEW+'/requests-home-'+width+'.png'});
    await bell.tap();await menu.waitFor();await layout(page);
    assert.equal(await menu.locator('a[href="#requests"] bdi').textContent(),(1).toLocaleString(lang));
    assert.equal(await menu.locator('a[href="#home"] bdi').textContent(),(0).toLocaleString(lang));
    assert.equal(await menu.locator('a[href="#support"] bdi').textContent(),(3).toLocaleString(lang));
    assert.doesNotMatch(await menu.innerText(),/Private Name|private@example/);
    if(process.env.ORDER_PREVIEW)await page.screenshot({path:process.env.ORDER_PREVIEW+'/requests-'+width+'.png'});
    await page.keyboard.press('Escape');assert.ok(await bell.evaluate(el=>el===document.activeElement));
    await bell.tap();await menu.locator('a[href="#requests/'+rows[0].id+'"]').tap();
    await card(rows[0].id).locator('form').waitFor();
    assert.ok(await card(rows[0].id).locator('summary').evaluate(el=>document.activeElement===el));
    await card(rows[0].id).locator('.sr-reject').tap();
    const review=card(rows[0].id).locator('.sr-review .sr-primary');await review.waitFor();
    rows.push(make());await page.evaluate(()=>window.dispatchEvent(new Event('wow-subscription-changed')));
    await count(2);assert.ok(await review.isVisible());
    await navigate('#requests/'+rows[1].id);
    await page.locator('.sr-inbox:focus,.sr-card>summary:focus').first().waitFor();
    assert.ok(await review.isVisible());assert.deepEqual(writes,[]);
    await card(rows[0].id).locator('.sr-review button').first().tap();
    await card(rows[0].id).locator('summary').tap();
    await bell.tap();await menu.locator('a[href="#requests/approved"]').tap();
    await card(approved.id).locator('summary').tap();
    const activation=card(approved.id).locator('.sr-link');
    assert.equal(await activation.getAttribute('href'),'#company/'+companies[0].id+'/activation');
    assert.ok(await card(approved.id).locator('.sr-hint').isVisible());
    rows.push(make());await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await count(3);assert.ok(await activation.isVisible());
    await bell.tap();await menu.locator('a[href="#support"]').tap();
    await page.locator('#platform-page-support').waitFor();
    rows.push(...Array.from({length:28},make));await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await count(31);await navigate('#requests/'+rows[30].id);
    await card(rows[30].id).locator('form').waitFor();
    assert.ok(reads.some(b=>b.offset===30));await layout(page);
    await card(rows[30].id).locator('summary').tap();
    await navigate('#requests/'+randomUUID());
    await page.locator('.sr-inbox:focus').waitFor();
    assert.equal(await page.locator('.sr-card[open]').count(),0);
    deny=true;await page.evaluate(()=>window.dispatchEvent(new Event('wow-subscription-changed')));
    await page.locator('.sr-inbox').waitFor({state:'detached'});
    assert.equal(await page.locator('.sr-badge,.sr-shortcut,.sr-notices').count(),0);
    assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
  });
}
