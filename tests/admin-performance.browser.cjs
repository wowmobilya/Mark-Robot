'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const file=name=>path.resolve(__dirname,'..',name);

for(const engine of [chromium,webkit]){
  test('founder subscription clocks skip unchanged DOM while preserving expiry, retries and disposal '+engine.name(),async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    const page=await browser.newPage({serviceWorkers:'block'});
    await page.route('**/*',r=>r.abort());
    await page.addScriptTag({path:file('platform/subscription-clocks.js')});
    const result=await page.evaluate(async()=>{
      const cards=Array.from({length:12},(_,index)=>({id:'fixture-'+index,host:document.body.appendChild(document.createElement('article'))}));
      let now=Date.UTC(2027,0,1),reads=0,fail=false;
      const start=now;Date.now=()=>now;
      const clocks=WFPlatformSubscriptionClocks.mount({cards,language:'en',request:async(_,{workspaceIds})=>{
        reads++;
        if(fail)throw Error('Offline');
        return {checkedAt:new Date(now).toISOString(),subscriptions:workspaceIds.map(id=>{
          const i=cards.findIndex(c=>c.id===id);
          return {workspaceId:id,hasSubscription:i!==1,planName:'Example '+i,expiresAt:i===0?null:new Date(start+(i-2)*86400000).toISOString()};
        })};
      }});
      await Promise.resolve();
      const snapshot=()=>cards.slice(0,5).map(({host})=>host.querySelector('section').dataset.state);
      const initial=snapshot();
      const observer=new MutationObserver(()=>{});
      observer.observe(document.body,{attributes:true,childList:true,subtree:true,characterData:true});
      const tick=()=>document.dispatchEvent(new Event('visibilitychange'));
      for(let i=0;i<100;i++)tick();
      const idle=observer.takeRecords().length,backgroundReads=reads;
      now+=60000;tick();
      const changed=observer.takeRecords().map(m=>m.attributeName||m.target.className).sort();
      const text=cards[3].host.querySelector('.wf-subscription-value').textContent;
      now=start+86400000;tick();
      const expired=snapshot(),date=cards[3].host.querySelector('time').hasAttribute('datetime');
      fail=true;await clocks.refreshAll();const failed=snapshot();
      fail=false;await clocks.retryUnavailable();const recovered=snapshot();
      clocks.dispose();observer.takeRecords();now+=60000;tick();await clocks.refreshAll();
      return {initial,idle,backgroundReads,changed,text,expired,date,failed,recovered,reads,disposed:observer.takeRecords().length};
    });
    assert.deepEqual(result.initial,['undated','missing','expired','soon','soon']);
    assert.equal(result.idle,0);
    assert.equal(result.backgroundReads,1);
    // Nine live counters. Only the one exactly at the three-day boundary
    // should transition from active to soon and change its heading.
    assert.deepEqual(result.changed,['data-state','wf-subscription-head',...Array(9).fill('wf-subscription-value')]);
    assert.match(result.text,/23 hours.*59 minutes/);
    assert.equal(result.expired[3],'expired');assert.equal(result.date,false);
    assert.ok(result.failed.every(state=>state==='unavailable'));
    assert.deepEqual(result.recovered,result.expired);
    assert.equal(result.reads,3);assert.equal(result.disposed,0);
  });

  test('management permission editor bounds controls, searches all staff, and retains only confirmed changes '+engine.name(),async t=>{
    const browser=await engine.launch();t.after(()=>browser.close());
    for(const [width,lang] of (engine===chromium?[[320,'ar'],[820,'tr'],[1366,'fr']]:[[390,'en'],[768,'ru']])){
      const page=await browser.newPage({hasTouch:true,viewport:{width,height:850},locale:lang,
        colorScheme:width<500?'dark':'light',reducedMotion:width<500?'reduce':'no-preference',serviceWorkers:'block'});
      page.setDefaultTimeout(5500);
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',r=>r.abort());
      await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main id="wfSubscriptionDialog" class="wf-owner-section"></main>');
      await page.evaluate(language=>{
        document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';
        window.WFAndroidEdition={management:true};
      },lang);
      for(const css of ['ui-identity.css','subscription-workspace.css'])await page.addStyleTag({path:file(css)});
      await page.addScriptTag({path:file('management/status-settings.js')});
      await page.evaluate(language=>{
        const members=Array.from({length:2000},(_,i)=>({id:'member-'+i,name:i===1999?'آخر موظف':'Staff '+i,canView:true,canPost:true,canEdit:i!==1}));
        window.writes=[];window.authorized=true;
        const box=WOWStatusSettings.create({language,current:()=>true,signal:new AbortController().signal,
          requestRewards:async()=>({enabled:true,canManage:true}),
          request:async(action,data)=>{
            if(!window.authorized)throw Object.assign(Error(),{status:403});
            if(action==='settings')return {enabled:true,hours:24,staffPost:true,members};
            if(action==='restrict'){
              window.writes.push({action,data});
              return new Promise(resolve=>{window.complete=()=>resolve(data);});
            }
            throw Error('unexpected operation');
          }});
        document.getElementById('wfSubscriptionDialog').append(box);
      },lang);
      const get=s=>page.locator(s);
      const rows=get('.wsc-person'),pager=get('.wsc-member-page'),search=get('.wsc-panel input[type=search]');
      await get('summary').tap();await rows.first().waitFor();
      assert.ok(await rows.count()<=96);
      await pager.waitFor();
      if(lang==='ar'){
        assert.doesNotMatch(await pager.textContent(),/[٠-٩۰-۹]/,'Arabic pager digits must be ASCII');
        assert.match(await pager.locator('option').first().innerText(),/1\s*–\s*96/);
      }
      assert.ok(await pager.evaluate(e=>e.offsetHeight>=44&&e.scrollWidth<=e.clientWidth+1));
      assert.equal(await rows.nth(1).locator('option[value=both]').count(),0);
      await pager.selectOption({index:await pager.locator('option').count()-1});
      assert.equal(await rows.last().locator('bdi').textContent(),'آخر موظف');
      const last=rows.last().locator('select');
      await last.selectOption('none');
      assert.equal(await last.inputValue(),'both');
      assert.ok(await pager.isDisabled());assert.ok(await search.isDisabled());
      await page.evaluate(()=>window.complete());await page.waitForFunction(()=>!document.querySelector('.wsc-member-page').disabled);
      await search.fill('آخر');assert.equal(await rows.count(),1);
      assert.equal(await last.inputValue(),'none');assert.ok(await pager.isHidden());
      await search.fill('no such employee');assert.equal(await rows.count(),0);
      await search.fill('');await pager.waitFor();
      await search.focus();await search.pressSequentially('Staff 1000');
      assert.equal(await rows.count(),1);assert.equal(await rows.first().locator('bdi').textContent(),'Staff 1000');
      assert.equal(await last.inputValue(),'both');
      await search.fill('آخر');assert.equal(await last.inputValue(),'none');
      await search.fill('');await pager.waitFor();
      assert.deepEqual(await page.evaluate(()=>window.writes),[{action:'restrict',data:{id:'member-1999',canView:false,canPost:false}}]);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
      assert.ok(await pager.isDisabled());
      await page.evaluate(()=>{window.authorized=false;window.dispatchEvent(new Event('online'));});
      await get('.wsc-panel').waitFor({state:'hidden'});
      assert.equal(await rows.count(),0);assert.equal(await pager.locator('option').count(),0);
      assert.deepEqual(errors,[]);await page.close();
    }
  });
}
