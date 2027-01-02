'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit,firefox}=require('playwright');
const {start,layout,origin}=require('./fixtures/admin-smart.cjs');

for(const [engine,width,lang] of [[chromium,390,'ar'],[webkit,320,'tr'],[firefox,820,'fr'],[chromium,1440,'en'],[webkit,375,'ru']]){
  test('Founder invoices use scoped RPC, suspend and recover · '+engine.name()+' '+lang+' '+width,async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const p=await browser.newPage({viewport:{width,height:890},serviceWorkers:'block',hasTouch:true,
      reducedMotion:width===320?'reduce':'no-preference',colorScheme:width===390||width===820?'dark':'light'});
    p.setDefaultTimeout(6000);
    const errors=[],calls=[];
    p.on('pageerror',e=>errors.push(e.message));
    const at=new Date().toISOString(),old=new Date(Date.now()-2*86400000).toISOString();
    const bill={provider:'supabase',issuedOn:'2026-11-21',dueDate:null,status:'paid',amount:35.42,currency:'USD'};
    const reset=new Date(Date.now()+86400000).toISOString();
    const daily={used:0,limit:null,resets_at:reset},monthly={used:50,limit:1200,resets_at:reset};
    const data={ok:true,checkedAt:at,lastRun:at,lastSent:at,mail:'sent',
      providers:[{provider:'supabase',state:'current',source:'dashboard',observedAt:at},
        {provider:'cloudflare',state:'denied',source:'api',observedAt:old}],
      invoices:[{...bill,amount:15.25,issuedOn:'2026-10-22',status:'open',dueDate:'2026-11-28'},bill],
      alerts:[{provider:'supabase',kind:'due',createdAt:at}],turn:{bytes:130445602,observedAt:old}};
    data.resend={observedAt:at,daily,monthly};
    const cf={provider:'cloudflare',product:'realtime',empty:true,observedAt:old,period:'2026-09-01',amount:0,
      usedGB:1.125,billableGB:0,includedGB:400,free:null,renewal:null,budget:20};
    const mailPlan={provider:'resend',product:'mail',empty:true,observedAt:at,period:null,amount:null,
      usedGB:null,billableGB:null,includedGB:null,free:true,renewal:'2026-11-20',budget:null};
    data.statements=[cf,mailPlan];
    let model=data;
    await start(p,lang);
    await p.route(origin+'/rest/v1/rpc/wow_billing_watch',async r=>{
      const req=r.request();
      calls.push({method:req.method(),body:req.postDataJSON(),auth:req.headers().authorization});
      await r.fulfill({json:model}).catch(()=>{});
    });
    const visit=async hash=>{await p.evaluate(key=>location.hash=key,hash);await p.locator('#platform-page-'+hash).waitFor();};
    const section=p.locator('.billing-watch'),value=section.locator('.bw-first .bw-value');
    const button=section.locator('.bw-bar button'),link=p.locator('.bw-link');
    await visit('settings');await value.waitFor();
    assert.deepEqual(calls,[{method:'POST',body:{},auth:'Bearer local'}]);
    assert.match(await value.innerText(),/USD/);
    assert.equal(await section.locator('.bw-first time').getAttribute('datetime'),bill.issuedOn);
    assert.equal(await section.locator('.bw-mail time').count(),2);
    await link.tap();await layout(p);
    await p.waitForFunction(()=>{
      const bar=document.querySelector('.bw-bar h4'),rect=bar.getBoundingClientRect();
      return document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)===bar;
    });
    if(process.env.MARK_BILLING_PREVIEW){
      await p.waitForFunction(()=>document.querySelector('.bw-bar h4').getBoundingClientRect().top<380);
      await p.screenshot({path:process.env.MARK_BILLING_PREVIEW+'/settings-'+width+'.png'});
    }
    const groups=section.locator('summary');
    await groups.nth(0).tap();await groups.nth(1).press('Enter');await groups.nth(2).tap();
    assert.equal(await section.locator('details[open]').count(),3);
    assert.equal(await section.locator('details[open]').last().locator('.bw-row').count(),6);
    assert.match(await section.locator('details[open]').last().innerText(),/TURN/);
    assert.equal(await section.locator('.bw-quota').count(),2);
    assert.equal(await section.locator('.bw-quota progress').getAttribute('value'),'50');
    const observations=section.locator('.bw-statement');
    assert.equal(await observations.count(),2);
    assert.equal(await observations.first().locator('.bw-warn').count(),1);
    assert.equal(await observations.last().locator('.bw-warn').count(),0);
    const cfRow=section.locator('.bw-row').filter({hasText:'Cloudflare'});
    const emailRow=section.locator('.bw-row').filter({hasText:'Resend'});
    assert.match(await cfRow.innerText(),/API/);
    assert.equal(await cfRow.locator('bdi').filter({hasText:'GB'}).count(),3);
    const costs=cfRow.locator('bdi').filter({hasText:'USD'});
    assert.equal(await costs.count(),2);
    assert.match(await costs.first().innerText(),/0[.,]00|٠٫٠٠/);
    assert.doesNotMatch(await emailRow.innerText(),/USD|GB/);
    assert.equal(await emailRow.locator('time[datetime="2026-11-20"]').count(),1);
    if(lang==='en'){
      assert.match(await emailRow.innerText(),/Free plan/);
      assert.match(await cfRow.innerText(),/September 2026/);
      assert.match(await cfRow.innerText(),/No invoices issued/);
      assert.doesNotMatch(await cfRow.innerText(),/Free plan/);
      assert.match(await cfRow.innerText(),/Alert threshold/);
    }
    await layout(p);
    if(process.env.MARK_BILLING_PREVIEW)await p.screenshot({path:process.env.MARK_BILLING_PREVIEW+'/watch-'+width+'.png'});
    await p.locator('[data-mc-group=billing] .mc-disclosure').tap();
    await value.waitFor({state:'detached'});await link.tap();await value.waitFor();
    model={...data,invoices:[],providers:[],alerts:[],mail:'failed',mailReason:'domain',lastRun:old,turn:null,resend:null,
      statements:[{...cf,amount:'0'},{...mailPlan,product:'realtime'}]};
    await button.tap();await section.locator('.bw-first p').waitFor();
    assert.equal(await section.locator('.bw-invoice').count(),0);
    assert.equal(await section.locator('.bw-mail .bw-warn').count(),3);
    assert.match(await section.locator('.bw-mail').innerText(),/Resend/);
    assert.equal(await observations.count(),0);
    assert.equal(await section.locator('details:visible').count(),1);
    await layout(p);
    model={...data,realtime:{state:'current',amount:1.25,checkedAt:at,period:at.slice(0,8)+'01'},turn:null,turnCheck:{state:'no_samples',checkedAt:at,audioBytes:null,videoBytes:null}};
    await button.tap();await value.waitFor();
    const sample=cfRow.locator('.bw-line').filter({hasText:'TURN'});
    assert.match(await sample.textContent(),/Cloudflare/);
    assert.equal(await sample.locator('time').getAttribute('datetime'),at);
    assert.match(await cfRow.locator('.bw-realtime').innerText(),/USD/);
    model={...data,realtime:{state:'no_samples',checkedAt:at}};
    await button.tap();await cfRow.locator('.bw-realtime').waitFor({state:'attached'});
    await p.waitForFunction(()=>{const node=document.querySelector('.bw-realtime');return node&&!node.textContent.includes('USD');});
    assert.equal(await cfRow.locator('.bw-realtime bdi').count(),0);
    model={...data,invoices:[{...bill,amount:null}]};
    await button.press('Enter');await section.locator('[role=status]:not(:empty)').waitFor();
    assert.equal(await section.locator('.bw-row').count(),0);
    model=data;
    await button.tap();await value.waitFor();
    await visit('home');await value.waitFor({state:'detached'});
    await visit('settings');await value.waitFor();await layout(p);
    assert.equal(await section.count(),1);assert.deepEqual(errors,[]);
  });
}
test('Leaving suspends the read, clears private data and ignores late replies',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:420,height:850},serviceWorkers:'block'});
  await p.clock.install();p.setDefaultTimeout(5000);
  await start(p,'en');
  let calls=0,resume;
  const held=new Promise(done=>resume=done);
  const checkedAt=new Date().toISOString();
  await p.route(origin+'/rest/v1/rpc/wow_billing_watch',async r=>{
    const id=++calls;
    if(id===1)await held;
    const invoice={provider:'github',issuedOn:'2026-11-20',dueDate:null,amount:id,currency:'EUR',status:'issued'};
    await r.fulfill({json:{ok:true,checkedAt,lastRun:null,lastSent:null,mail:'unavailable',providers:[],invoices:[invoice],turn:null,alerts:[]}}).catch(()=>{});
  });
  const show=async id=>{await p.evaluate(id=>location.hash=id,id);await p.locator('#platform-page-'+id).waitFor();};
  const value=p.locator('.bw-first .bw-value');
  const pending=p.waitForRequest(origin+'/rest/v1/rpc/wow_billing_watch');
  await show('settings');await pending;
  await show('home');resume();
  await p.locator('.billing-watch[aria-busy=false]').waitFor({state:'attached'});
  assert.equal(await value.count(),0);
  await p.clock.fastForward(305000);assert.equal(calls,1);
  await show('settings');
  await p.waitForFunction(()=>document.querySelector('.bw-first .bw-value')?.textContent.includes('2.00'));
  await p.clock.fastForward(305000);
  await p.waitForFunction(()=>document.querySelector('.bw-first .bw-value')?.textContent.includes('3.00'));
  assert.equal(calls,3);
  await p.context().setOffline(true);await value.waitFor({state:'detached'});
  await p.clock.fastForward(305000);assert.equal(calls,3);
  assert.equal(await p.locator('.bw-invoice').count(),0);
});

for(const [engine,lang,width] of [[chromium,'ar',320],[webkit,'en',820]]){
  test('Personal evidence stays separate, folded and cleared on hide · '+engine.name(),async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const p=await browser.newPage({hasTouch:true,serviceWorkers:'block',viewport:{width,height:850},reducedMotion:'reduce',
      colorScheme:lang==='ar'?'dark':'light'});
    p.setDefaultTimeout(6500);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await start(p,lang);
    const at=new Date().toISOString(),name='تجربة A'.padEnd(64,'ب');
    const sample={label:name,eventOn:'2026-01-11',status:'paid',amount:13.44,currency:'EUR',nextOn:'2026-02-11',observedAt:at};
    const history=['paid','review','failed','ending','ended','renewal'].map((status,i)=>({
      ...sample,status,eventOn:'2026-01-'+(21-i),...(i?{label:'Sample '+i}:{}),
      ...(i===1?{amount:null,currency:null}:{}),...(i===4?{nextOn:null}:{})
    }));
    let list=history;
    await p.route(origin+'/rest/v1/rpc/wow_billing_watch',r=>r.fulfill({json:{
      ok:true,checkedAt:at,lastRun:at,lastSent:null,mail:'ready',turn:null,personal:list,
      providers:[],invoices:[],alerts:['review','due'].map(kind=>({provider:'personal',kind,createdAt:at}))
    }}));
    const scope=p.locator('.billing-watch'),box=scope.locator('.bw-personal'),rows=scope.locator('.bw-evidence');
    const visit=async id=>{await p.evaluate(page=>location.hash=page,id);await p.locator('#platform-page-'+id).waitFor();};
    const checkClosed=async()=>{
      await box.waitFor();assert.equal(await box.getAttribute('open'),null);
      assert.equal(await rows.count(),0);assert.equal((await scope.textContent()).includes(name),false);
    };
    await visit('settings');await checkClosed();
    assert.equal(await scope.locator('.bw-group').nth(1).locator('.bw-row').count(),1);
    assert.equal(await scope.locator('.bw-group').nth(2).locator('.bw-row').count(),6);
    assert.equal(await scope.locator('.bw-invoice').count(),0);
    await box.locator('summary').tap();await rows.first().waitFor();
    assert.equal(await rows.count(),6);
    assert.equal(await rows.first().locator('bdi').first().textContent(),name);
    assert.match(await rows.first().innerText(),lang==='ar'?/التجديد غير مؤكد/:/renewal unconfirmed/);
    assert.match(await rows.nth(1).innerText(),lang==='ar'?/موعد المراجعة/:/Review date/);
    assert.match(await rows.nth(2).innerText(),lang==='ar'?/دون خصم/:/no charge/);
    assert.match(await rows.nth(3).innerText(),lang==='ar'?/تاريخ الإلغاء/:/Cancellation date/);
    assert.match(await rows.nth(5).innerText(),lang==='ar'?/موعد التجديد المُعلن/:/Announced renewal date/);
    assert.equal(await rows.nth(1).locator('time').nth(1).getAttribute('datetime'),sample.nextOn);
    assert.ok(!JSON.stringify(await p.context().storageState()).includes(name));await layout(p);
    await box.locator('summary').press('Enter');await rows.first().waitFor({state:'detached'});await checkClosed();
    await box.locator('summary').tap();await rows.first().waitFor();
    const original=await box.elementHandle();
    const visibility=hidden=>p.evaluate(value=>{
      Object.defineProperty(document,'hidden',{value,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    },hidden);
    await visibility(true);
    assert.equal(await original.evaluate(el=>!el.open&&!el.querySelector('.bw-evidence')),true);
    await visibility(false);
    await checkClosed();await box.locator('summary').tap();await rows.first().waitFor();
    await visit('home');assert.equal(await box.count(),0);await visit('settings');await checkClosed();
    const refresh=async()=>{
      await scope.locator('.bw-bar button').press('Enter');
      await p.waitForFunction(()=>document.querySelector('.billing-watch').getAttribute('aria-busy')==='false');
    };
    for(const invalid of [[],undefined,[{...sample,label:'x'.repeat(65)}],[{...sample,label:'fake\u202e123'}],
      [{...sample,label:'<svg onload=bad()>'}],[{...sample,label:'fake@example.test'}],Array(51).fill(sample)]){
      list=invalid;await refresh();assert.equal(await box.count(),0);
      assert.equal(await scope.locator('.bw-body').isVisible(),true);
    }
    list=history;await refresh();await checkClosed();
    await box.locator('summary').tap();await rows.first().waitFor();
    const last=await box.elementHandle();
    if(engine===chromium){
      await p.locator('.platform-signout-settings').tap();
      await p.locator('.platform-signout-dialog button[value=confirm]').tap();
    }else await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
    await scope.waitFor({state:'detached'});
    assert.equal(await last.evaluate(el=>!el.open&&!el.querySelector('.bw-evidence')),true);
    assert.deepEqual(errors,[]);
  });
}
