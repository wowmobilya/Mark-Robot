const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {start,controls,companies,layout}=require('./fixtures/admin-smart.cjs');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function setup(t,engine,width,lang='ar',clock=false){
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width,height:width===320?660:850},serviceWorkers:'block',
    isMobile:width<550,hasTouch:true,colorScheme:width<600?'dark':'light',reducedMotion:width<500?'reduce':'no-preference'});
  const api=controls(),errors=[],sent=[];
  const state={api,p,sent,errors,drop:false,delay:0};
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(6500);
  if(clock)await p.clock.install();
  await start(p,lang,async(q,r)=>{
    const json=async data=>{await r.fulfill({json:{ok:true,...data}});return true;};
    sent.push(q);
    if(q.action==='platform.company.subscriptionSummaries'){
      if(state.drop)return json({subscriptions:null});
      // The device is four minutes behind the server.
      const now=Date.now()+240000;
      return json({checkedAt:new Date(now).toISOString(),subscriptions:companies.map(({id},i)=>({
        workspaceId:id,hasSubscription:i!==5,expiresAt:new Date(now+[25,-1,1,36,8,0][i]*86400000).toISOString()
      }))});
    }
    if(q.action==='platform.support.list'){
      if(state.delay)await sleep(state.delay);
      return json({unreadCases:1,cases:companies.slice(0,2).map((c,i)=>({
        workspaceId:c.id,id:c.id,unread:!i,authorName:'Test',companyName:c.name,text:'Test',createdAt:new Date().toISOString()
      }))});
    }
    if(q.action==='platform.plans.list'){
      if(state.delay)await sleep(state.delay);
      return json({plans:[{id:companies[0].id,name:'Pro',price:0,currency:'USD',userLimit:5,deviceLimit:8,storageBytes:1200000000,durationDays:30}]});
    }
    if(q.action==='platform.relay.get')return json({configured:true,enabled:false,active:false,provider:'coturn',
      calls:{activeAudio:2,activeVideo:1,ringing:3,audio24h:7,video24h:3,missed24h:2,capturedAt:new Date().toISOString()}});
    return api.route(q,r);
  });
  return state;
}
async function jump(p,id){
  await p.evaluate(k=>{location.hash=k;},id);
  const card=p.locator('#platform-page-'+id+':not([hidden]) .ms-brief');
  await card.waitFor();return card;
}

for(const [engine,width,lang,question] of [
  [chromium,320,'ar','مين اشتراكه منتهي؟'],[webkit,390,'ar','شو الاشتراكات المنتهية؟'],
  [chromium,820,'tr','Kimin aboneliği bitti?'],[chromium,1344,'en','Whose subscription expired?'],
  [webkit,1024,'ru','У кого истекла подписка?'],[chromium,390,'fr','Quels abonnements ont expiré ?']
]){
  test('section cards and local actions '+engine.name()+' '+lang+' '+width,async t=>{
    const {p,api,sent,errors}=await setup(t,engine,width,lang);
    await p.locator('.ms-home-ask').tap();
    const dialog=p.locator('.ms-dialog[open]'),field=dialog.locator('.ms-query');
    await dialog.waitFor();
    assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.ok(await dialog.locator('.ms-result').evaluateAll(rows=>rows.length>1&&rows.every(el=>el.scrollHeight<=el.clientHeight+2)));
    await field.fill(question);
    assert.equal(await dialog.locator('.ms-result').first().getAttribute('data-intent'),'expired');
    await field.press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.intent),'expired');
    await dialog.locator('[data-intent=expired]').tap();
    const filter='.platform-overview-status select';
    await p.waitForFunction(s=>document.querySelector(s)?.value==='expired',filter);
    assert.equal(await p.locator('.ms-query').inputValue(),'');
    await p.locator('.ms-value[data-metric=soon]').tap();
    assert.equal(await p.locator(filter).inputValue(),'soon');
    for(const [id,status] of Object.entries({companies:'ready',plans:'ready',support:'ready',calls:'ready',settings:'ready','server-guide':'ready',manufacturing:'local'})){
      const card=await jump(p,id);
      await p.waitForFunction(([id,status])=>document.querySelector('#platform-page-'+id+' .ms-brief')?.dataset.reading===status,[id,status]);
      await layout(p);
      assert.equal(await card.locator('.ms-value:enabled').count(),2,id);
      assert.ok(await card.locator('button:visible').evaluateAll(rows=>rows.every(el=>el.offsetHeight>=43&&el.offsetWidth>=43)),id);
      const val=k=>card.locator('[data-metric="'+k+'"] bdi').textContent();
      if(id==='companies')assert.equal(await val('expired'),(1).toLocaleString(lang));
      if(id==='plans')assert.equal(await val('priced'),(1).toLocaleString(lang));
      if(id==='calls'){
        assert.equal(await val('calls'),(3).toLocaleString(lang));
        await card.locator('[data-metric=video]').tap();await p.locator('.call-guide[open]').waitFor();
      }
      if(id==='settings')assert.equal(await val('updates'),await val('latest'));
      if(id==='server-guide')assert.equal(await val('relay'),({ar:'فعّال',fr:'Actif',tr:'Etkin',en:'Active',ru:'Активно'})[lang]);
      await card.locator('.ms-ask').tap();
      await dialog.waitFor();
      await dialog.locator('.ms-close').tap();
      await dialog.waitFor({state:'hidden'});
    }
    assert.equal(await p.evaluate(q=>JSON.stringify(localStorage).includes(q),question),false);
    assert.ok(!JSON.stringify(sent).includes(question));
    assert.equal(api.writes.length,0);assert.deepEqual(errors,[]);
  });
}
for(const engine of [chromium,webkit]){
  test('deferred actions, company permissions picker, hidden state and rapid navigation '+engine.name(),async t=>{
    const s=await setup(t,engine,390),{p,api,errors}=s;
    s.delay=380;
    await p.locator('.ms-home-ask').tap();
    await p.locator('.ms-query').fill('تحديث البرنامج');
    await p.locator('[data-intent=updates]').tap();
    await p.locator('#platform-page-settings:visible .mc-updates').waitFor();
    await p.locator('.ms-brief:visible .ms-ask').tap();
    await p.locator('[data-intent=support]').tap();
    await p.locator('.ps-read [data-filter=unread][aria-pressed=true]').waitFor();
    await p.locator('.ps-fields input').fill('no match');
    await p.locator('[data-metric=loaded]').tap();
    assert.equal(await p.locator('.ps-fields input').inputValue(),'');
    await p.locator('.ms-brief:visible .ms-ask').tap();
    await p.locator('[data-intent=plans]').tap();
    await jump(p,'companies');
    await sleep(470);
    assert.equal(await p.evaluate(()=>location.hash),'#companies');
    await p.locator('.ms-brief:visible .ms-ask').tap();
    await p.locator('[data-intent=apps]').tap();
    await p.locator('[data-intent="app-'+companies[2].id+'"]').tap();
    await p.locator('.platform-company-page:not([hidden]) .ms-profile-ask').waitFor();
    assert.equal(await p.evaluate(()=>location.hash),'#company/'+companies[2].id+'/apps');
    await p.locator('.ms-profile-ask').tap();
    await p.locator('.ms-options summary').tap();
    await p.locator('.ms-options input').first().uncheck();
    await p.locator('.ms-query').fill('video');
    await p.evaluate(()=>{document.querySelector('#content').inert=true;});
    await p.locator('.ms-dialog[open]').waitFor({state:'detached'});
    assert.equal(await p.locator('.ms-query').inputValue(),'');
    await p.evaluate(()=>{document.querySelector('#content').inert=false;location.hash='home';});
    await p.locator('#platform-page-home:not([hidden])').waitFor();
    assert.ok(await p.locator('.ms-home-ask').isHidden());
    assert.equal(api.writes.length,0);assert.deepEqual(errors,[]);
  });
}
test('visible subscription refresh, unavailable, recovery, offline and paused state',async t=>{
  const s=await setup(t,chromium,390,'ar',true),{p,sent,errors}=s;
  const card=await jump(p,'companies');
  const wait=state=>p.locator('.ms-brief:visible[data-reading='+state+']').waitFor();
  const reads=()=>sent.filter(x=>x.action==='platform.company.subscriptionSummaries').length;
  await wait('ready');const n=reads();
  s.drop=true;await p.clock.fastForward(61000);await wait('unavailable');
  assert.equal(reads(),n+1);assert.equal(await card.locator('bdi').first().innerText(),'—');
  s.drop=false;await card.locator('.ms-refresh').click();await wait('ready');
  await card.locator('.ms-ask').click();
  await p.context().setOffline(true);
  await p.locator('#content[hidden][inert]').waitFor({state:'attached'});
  assert.equal(await p.locator('.ms-dialog[open]').count(),0);
  const before=reads();
  await p.clock.fastForward(62000);assert.equal(reads(),before);assert.deepEqual(errors,[]);
});
