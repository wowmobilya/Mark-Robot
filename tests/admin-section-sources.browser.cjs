'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');

async function fixture(t,engine,route,lang){
  const browser=await engine.launch({headless:true,...(engine===chromium&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:760},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await page.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html',
    body:`<html lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}"><nav></nav><main id="content"><section id="platform-page-${route}"><div id="host"></div></section></main></html>`
  }):r.abort());
  await page.goto('https://fixture.test/platform/#'+route);
  await page.clock.install();
  await page.addScriptTag({path:path.resolve(__dirname,'../platform/'+(route==='support'?'support':'pricing-cards')+'.js')});
  await page.evaluate(()=>{
    window.section=document.querySelector('section');
    window.actions=[];window.readings=[];
    section.addEventListener('mark-section-reading',event=>readings.push(event.detail));
    window.refresh=()=>section.dispatchEvent(new Event('mark-section-refresh'));
    window.read=()=>JSON.parse(section.dataset.sectionReading);
    window.pauseRead=()=>{window.pending=new Promise(resolve=>{window.releaseRead=resolve;});};
  });
  return page;
}

for(const [engine,lang] of [[chromium,'ar'],[webkit,'en']]){
  test('plans poll saved prices, preserve drafts and versions, stop on logout '+engine.name(),async t=>{
    const page=await fixture(t,engine,'plans',lang);
    await page.evaluate(()=>{
      const host=document.getElementById('host'),tier=WFPlatformPricing.tiers[0];
      const plan={id:tier.id,name:'Private name',price:null,currency:null,durationDays:null,version:1};
      window.rows=[plan,{id:'free',name:'Other plan',price:'0',currency:'TRY',version:1}];
      window.response={plans:[{...plan,price:'12.5',currency:'USD',durationDays:30,version:2},rows[1],{id:'new',name:'New',version:1}]};
      host.innerHTML='<form class="platform-plan-editor"><select><option value="">+</option></select><input></form>';
      const pick=host.querySelector('select'),input=host.querySelector('input');
      rows.forEach(p=>pick.add(new Option(p.name,p.id)));pick.value=plan.id;
      pick.onchange=()=>{input.value=rows.find(p=>p.id===pick.value)?.price??'';};
      WFPlatformPricing.mount(host,rows,(tier,p)=>{pick.value=p?.id||'';pick.onchange();},async action=>{
        actions.push(action);
        if(action==='fx.get')return {available:false};
        if(action==='plans.list'){await window.pending;return response;}
        throw Error('Unexpected write');
      });
    });
    assert.ok(await page.evaluate(()=>WFPlatformPricing.valid(rows)&&!WFPlatformPricing.valid([rows[0],rows[0]])&&!WFPlatformPricing.valid(null)));
    const input=page.locator('input'),month=page.locator('[data-tier=month]');
    const first=await page.evaluate(()=>read());
    assert.deepEqual(first,{status:'ready',checkedAt:first.checkedAt,plans:2,priced:1});
    assert.ok(first.checkedAt>0);
    assert.equal(await month.locator('.platform-plan-price').innerText(),'—');
    assert.equal(await month.locator('.platform-plan-activate').count(),0);
    await input.fill('draft');
    await page.evaluate(()=>{document.getElementById('content').inert=true;refresh();});
    await page.clock.fastForward(61000);
    await page.evaluate(()=>{section.hidden=true;document.getElementById('content').inert=false;});
    await page.clock.fastForward(61000);
    assert.deepEqual(await page.evaluate(()=>actions),['fx.get']);
    await page.evaluate(()=>{pauseRead();section.hidden=false;});
    await page.waitForFunction(()=>read().status==='loading');
    await page.evaluate(()=>{refresh();refresh();releaseRead();});
    await page.waitForFunction(()=>read().status==='ready');
    assert.equal(await page.evaluate(()=>actions.filter(v=>v==='plans.list').length),1);
    assert.equal(await page.evaluate(()=>read().priced),2);
    assert.equal(await page.evaluate(()=>read().plans),3);
    assert.equal(await month.locator('.platform-plan-price').innerText(),'$12.5');
    assert.equal(await input.inputValue(),'draft');
    assert.equal(await page.evaluate(()=>rows[0].version),1);
    assert.equal(await page.locator('option').count(),4);
    assert.ok(await page.locator('.platform-plan-editor [role=status]').isVisible());
    await month.locator('.platform-plan-edit').tap();
    assert.equal(await input.inputValue(),'12.5');
    assert.equal(await page.evaluate(()=>rows[0].version),2);
    await page.evaluate(()=>{window.response={plans:[{}]};refresh();});
    await page.waitForFunction(()=>read().status==='unavailable');
    assert.equal(await page.evaluate(()=>read().plans),null);
    assert.equal(await input.inputValue(),'12.5');
    await page.evaluate(()=>{window.response={plans:[]};});
    await page.clock.fastForward(61000);
    await page.waitForFunction(()=>read().plans===0);
    assert.equal(await page.evaluate(()=>rows[0].version),2);
    assert.equal(await input.inputValue(),'12.5');
    const before=await page.evaluate(()=>{pauseRead();refresh();document.getElementById('content').replaceChildren();return [actions.length,readings.length];});
    await page.evaluate(()=>{releaseRead();refresh();});
    await page.clock.fastForward(61000);
    assert.deepEqual(await page.evaluate(()=>[actions.length,readings.length]),before);
    assert.ok(await page.evaluate(()=>actions.every(a=>a==='plans.list'||a==='fx.get')));
  });

  test('support polling updates visible rows without replacing filters or drafts '+engine.name(),async t=>{
    const page=await fixture(t,engine,'support',lang);
    await page.evaluate(()=>{
      const row={id:'private-id',workspaceId:'private-workspace',companyName:'Private company',authorName:'Private name',text:'Case one',createdAt:'2026-12-12',unread:true};
      window.response={cases:[row],unreadCases:5};
      window.inbox=WFPlatformSupport.mount({container:section,nav:document.querySelector('nav'),lang:document.documentElement.lang,async request(action){
        actions.push(action);
        if(action==='support.list'){await window.pending;return response;}
        if(action==='support.open')return {case:row,messages:[]};
        throw Error('Unexpected write');
      }});
    });
    const search=page.locator('input[type=search]');
    await search.fill('Case');
    await page.evaluate(()=>{response.cases.push({...response.cases[0],id:'second',text:'Case two'});response.unreadCases=6;});
    await page.clock.fastForward(61000);
    await page.waitForFunction(()=>read().loaded===2);
    const result=await page.evaluate(()=>read());
    assert.deepEqual(result,{status:'ready',checkedAt:result.checkedAt,loaded:2,unread:6});
    assert.equal(await page.locator('.ps-case').count(),2);
    assert.ok(await search.evaluate(e=>e===document.activeElement&&e.value==='Case'&&e.selectionStart===4));
    await page.evaluate(()=>{document.getElementById('content').inert=true;refresh();});
    await page.clock.fastForward(61000);
    assert.deepEqual(await page.evaluate(()=>actions),['support.list','support.list']);
    await page.evaluate(()=>{pauseRead();document.getElementById('content').inert=false;refresh();refresh();});
    assert.deepEqual(await page.evaluate(()=>actions),['support.list','support.list','support.list']);
    await page.evaluate(()=>{response.unreadCases=null;releaseRead();});
    await page.waitForFunction(()=>read().status==='unavailable');
    assert.equal(await page.evaluate(()=>read().unread),null);
    await page.evaluate(()=>{response.unreadCases=0;response.cases.forEach(item=>item.unread=false);refresh();});
    await page.waitForFunction(()=>read().unread===0);
    await page.locator('.platform-support-row').first().tap();
    const input=page.locator('textarea').first();
    await input.fill('draft');
    await page.clock.fastForward(61000);
    assert.equal(await input.inputValue(),'draft');
    assert.ok(await page.evaluate(()=>actions.filter(a=>a!=='support.list').join(',')==='support.open'));
    assert.ok(await page.evaluate(()=>read().loaded===null&&!JSON.stringify(readings).includes('private')));
    await page.evaluate(()=>{pauseRead();refresh();window.dispatchEvent(new Event('offline'));releaseRead();});
    assert.equal(await page.evaluate(()=>read().status),'unavailable');
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await page.waitForFunction(()=>read().status==='ready');
    assert.equal(await input.inputValue(),'draft');
    const before=await page.evaluate(()=>{pauseRead();refresh();inbox.dispose();releaseRead();return [readings.length,actions.length];});
    await page.clock.fastForward(61000);
    assert.deepEqual(await page.evaluate(()=>[readings.length,actions.length]),before);
    assert.equal(await page.evaluate(()=>section.dataset.sectionReading),undefined);
  });
}
