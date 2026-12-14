'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const action=(scope,name)=>scope.locator('[data-pf-action="'+name+'"]');
const lines=page=>page.locator('.wf-proforma tr.pf-line');
const prices=page=>page.locator('.wf-proforma .pf-price');

let browser;
test.before(async()=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
});
test.after(()=>browser?.close());

async function mount(t,{lang='en',owner=false}={}){
  const rtl=lang==='ar',viewport=rtl?{width:320,height:568}:{width:1366,height:800};
  const page=await browser.newPage({viewport,locale:lang,hasTouch:rtl,reducedMotion:rtl?'reduce':'no-preference'});
  t.after(()=>page.close());
  page.setDefaultTimeout(7000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));t.after(()=>assert.deepEqual(errors,[]));
  await page.route('https://chat-proforma.test/**',route=>{
    const asset=new URL(route.request().url()).pathname;
    if(/^\/fonts\/(alexandria|manrope)\.woff2$/.test(asset))return route.fulfill({path:path.join(root,'chat',asset)});
    if(asset!=='/')return route.abort();
    return route.fulfill({contentType:'text/html',body:`<!doctype html><html data-wf-chat-app lang="${lang}" dir="${rtl?'rtl':'ltr'}" data-theme="${rtl?'dark':'light'}">
      <head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><section id="page-chat"><div class="wf-chat"></div></section></body></html>`});
  });
  await page.goto('https://chat-proforma.test/');
  for(const file of ['mark-night.css','ui-identity.css','modules/chat/styles.css','modules/chat/settings.css',
    'modules/chat/company-operations.css','chat/brand.css','modules/chat/proforma.css']){
    await page.addStyleTag({path:path.join(root,file)});
  }
  for(const file of ['settings.js','proforma.js'])await page.addScriptTag({path:path.join(root,'modules/chat',file)});
  await page.evaluate(({lang,owner})=>{
    window.WFMarkChatApp=true;
    window.calls=[];
    const controller=new AbortController();
    const actor={role:owner?'owner':'custom',id:'00000000-0000-4000-8000-000000000004'};
    const session={authenticated:true,workspaceId:'00000000-0000-4000-8000-000000000001',userId:actor.id,currentAccount:actor};
    const api={getSession:()=>session,can:key=>actor.role==='owner'||(actor.role!=='customer'&&
      ['chat.view','chat.edit','manufacturing.view','manufacturing.edit','invoices.view'].includes(key))};
    const item=()=>WFChatProforma.item({
      api,language:()=>lang,panel:()=>panel,active:()=>panel.isOpen(),signal:controller.signal,
      glyph:()=>document.createElement('span'),
      request:(action,payload)=>new Promise((resolve,reject)=>calls.push({action,payload,resolve,reject}))
    });
    const panel=WFChatSettings.create({
      host:document.querySelector('.wf-chat'),title:()=>'WOW CHAT',back:()=>'Back',
      groups:()=>[{items:[item()]}],signal:controller.signal
    });
    window.revoke=()=>{
      actor.role='customer';
      dispatchEvent(new Event('wf-account-access-change'));
      return !!item();
    };
    window.closePanel=()=>panel.close();
    panel.open();
  },{lang,owner});
  await page.locator('button[data-setting="proforma"]').click();
  return page;
}

const order={id:'007',number:'PF-007',loadDate:'2026-11-30',lines:1,qty:5,ready:0};
const key='a'.repeat(64);
const list={orders:[order],more:false};
function detail({ready=0,revision=0,canEdit=true,showPrices=false}={}){
  return {id:order.id,number:order.number,loadDate:order.loadDate,canEdit,showPrices,lines:[{
    key,name:'Oak desk '+('A'.repeat(56)),color:'رمادي',dimensions:'180 × 90 × 72',qty:order.qty,ready,revision,
    by:revision?'Sam':'',at:revision?'2026-11-15T06:30:00Z':'',hasPhoto:false,
    ...(showPrices?{priceUSD:842.35,totalUSD:4211.75}:{})
  }]};
}

async function checkLayout(page,direction){
  const panel=page.locator('.wf-proforma');
  await panel.waitFor();
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await panel.evaluate(node=>getComputedStyle(node).direction),direction);
  const overflow=await page.evaluate(()=>{
    const containers=[document.documentElement,...document.querySelectorAll('.wf-chat-settings-content,.wf-chat-settings-form,.wf-proforma')];
    return containers.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.className,el.clientWidth,el.scrollWidth]);
  });
  assert.deepEqual(overflow,[]);
}

async function reply(page,action,result){
  await page.waitForFunction(()=>calls.length>0);
  const payload=await page.evaluate(result=>{
    const {action,payload,resolve}=calls.shift();resolve(result);return {action,payload};
  },result);
  assert.equal(payload.action,action);
  return payload.payload;
}

async function openDetail(page,record){
  assert.deepEqual(await reply(page,'list',list),{query:'',offset:0});
  await action(page,'order').click();
  assert.deepEqual(await reply(page,'detail',record),{invoiceId:order.id});
  await lines(page).first().waitFor();
  assert.match(await lines(page).first().textContent(),/Oak desk/);
}

test('Arabic pro forma at 320px keeps prices private and submits partial, complete and reset with the current revision',async t=>{
  const page=await mount(t,{lang:'ar'});
  await openDetail(page,detail());
  assert.equal(await action(page,'settings').count(),0);
  assert.equal(await prices(page).count(),0);
  await checkLayout(page,'rtl');
  await action(page,'adjust').tap();
  const quantity=page.locator('.wf-proforma input[name=ready]');
  await quantity.fill('6');
  assert.equal(await action(page,'apply').isDisabled(),true);
  await quantity.fill('2');
  await checkLayout(page,'rtl');
  await action(page,'apply').tap();
  for(const [revision,ready,next] of [[0,2,'complete'],[1,5,'reset'],[2,0,'adjust']]){
    const payload=await reply(page,'set',detail({ready,revision:revision+1}));
    assert.deepEqual(payload,{invoiceId:order.id,key,revision,ready});
    await action(page,next).waitFor();
    if(next!=='adjust')await action(page,next).tap();
  }
  await checkLayout(page,'rtl');
  assert.equal(await prices(page).count(),0);
  assert.equal(await page.evaluate(()=>calls.length),0);
});

test('English desktop shows authorized unit and line prices and removes them on a read-only refresh',async t=>{
  const page=await mount(t);
  await openDetail(page,detail({showPrices:true}));
  await checkLayout(page,'ltr');
  const visible=(await prices(page).allTextContents()).join(' ').replaceAll(',','');
  assert.match(visible,/842\.35/);
  assert.match(visible,/4211\.75/);
  await action(page,'refresh').click();
  await reply(page,'detail',detail({canEdit:false,showPrices:false}));
  await prices(page).first().waitFor({state:'detached'});
  assert.doesNotMatch(await page.locator('.wf-proforma').textContent(),/842|211\.75/);
  assert.equal(await page.locator('[data-pf-action="adjust"],[data-pf-action="complete"],[data-pf-action="reset"]').count(),0);
});

for(const event of ['close','offline','revoke'])test('pro forma drops sensitive details and ignores delayed refresh on '+event,async t=>{
  const page=await mount(t);
  await openDetail(page,detail({showPrices:true}));
  await prices(page).first().waitFor();
  await action(page,'refresh').click();
  await page.waitForFunction(()=>calls.length===1);
  if(event==='close')await page.evaluate(()=>closePanel());
  if(event==='offline')await page.context().setOffline(true);
  if(event==='revoke')assert.equal(await page.evaluate(()=>revoke()),false);
  await lines(page).first().waitFor({state:'detached'});
  const late=detail({showPrices:true});late.lines[0].name='Late data';
  await reply(page,'detail',late);
  assert.doesNotMatch(await page.locator('body').textContent(),/Oak desk|Late data|842\.35/);
  assert.equal(await prices(page).count(),0);
});

test('owner grants eligible staff only, then removes price and editing rights without removing viewing',async t=>{
  const page=await mount(t,{lang:'ar',owner:true});
  await reply(page,'list',list);
  await action(page,'settings').click();
  const staff={id:'00000000-0000-4000-8000-000000000002',name:'Sam',canEdit:true,canPrice:true,view:false,edit:false,prices:false};
  const observer={...staff,id:'00000000-0000-4000-8000-000000000003',name:'Alex',canEdit:false,canPrice:false};
  await reply(page,'settings',{revision:7,people:[staff,observer]});
  const person=name=>page.locator('.pf-person').filter({hasText:name});
  const box=name=>person('Sam').locator('input[type=checkbox][name="'+name+'"]');
  await person('Sam').waitFor();
  await checkLayout(page,'rtl');
  const observerView=person('Alex').locator('input[name=view]');
  await observerView.check();
  assert.equal(await person('Alex').locator('input[name=prices]:enabled,input[name=edit]:enabled').count(),0);
  await observerView.uncheck();
  await box('view').check();
  await box('edit').check();
  await box('prices').check();
  await action(page,'save').click();
  const granted={...staff,view:true,edit:true,prices:true};
  const first=await reply(page,'configure',{revision:8,people:[granted,observer]});
  assert.deepEqual(first,{revision:7,grants:[{id:staff.id,edit:true,prices:true}]});
  await action(page,'hidePrices').click();
  await action(page,'readOnly').click();
  assert.equal(await box('view').isChecked(),true);
  assert.equal(await box('edit').isChecked(),false);
  assert.equal(await box('prices').isChecked(),false);
  await action(page,'save').click();
  const second=await reply(page,'configure',{revision:9,people:[{...staff,view:true},observer]});
  assert.deepEqual(second,{revision:8,grants:[{id:staff.id,edit:false,prices:false}]});
});

test('pagination distinguishes numeric and text identifiers and rejects details for a different invoice',async t=>{
  const page=await mount(t);
  const numeric={...order,id:7,number:'PF-N'},text={...order,id:'7',number:'PF-S'};
  await reply(page,'list',{orders:[numeric],more:true});
  await action(page,'more').click();
  assert.deepEqual(await reply(page,'list',{orders:[numeric,text],more:false}),{query:'',offset:1});
  assert.equal(await action(page,'order').count(),2);
  await action(page,'order').filter({hasText:'PF-S'}).click();
  const wrong={...detail({showPrices:true}),id:7};
  assert.deepEqual(await reply(page,'detail',wrong),{invoiceId:'7'});
  await page.locator('.pf-status[data-state=failed]').waitFor();
  assert.equal(await lines(page).count(),0);
  assert.equal(await prices(page).count(),0);
});

test('a conflicting write drops stale prices and never replays the update',async t=>{
  const page=await mount(t);
  await openDetail(page,detail({showPrices:true}));
  await action(page,'complete').click();
  await page.waitForFunction(()=>calls.length>0);
  assert.equal(await page.evaluate(()=>{
    const call=calls.shift();call.reject({code:'CONFLICT',message:'internal fixture details'});return call.action;
  }),'set');
  await page.locator('.pf-status[role=status][data-state=conflict]').waitFor();
  assert.equal(await lines(page).count(),0);
  assert.doesNotMatch(await page.locator('body').textContent(),/internal fixture details|842\.35/);
  await action(page,'refresh').last().click();
  await reply(page,'detail',detail({ready:3,revision:1,canEdit:false}));
  await lines(page).first().waitFor();
  assert.equal(await page.evaluate(()=>calls.length),0);
});

test('permission loss scrubs the visible order and revokes both loaded and in-flight photo URLs',async t=>{
  const page=await mount(t);
  const record=detail({showPrices:true});
  record.lines[0].hasPhoto=true;
  record.lines.push({...record.lines[0],key:'b'.repeat(64),name:'Second model'});
  const images=await page.evaluate(async()=>{
    window.revoked=[];
    const revoke=URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL=url=>{revoked.push(url);revoke(url);};
    const canvas=document.createElement('canvas');canvas.width=canvas.height=2;
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    return [URL.createObjectURL(blob),URL.createObjectURL(blob)];
  });
  await openDetail(page,record);
  await page.waitForFunction(()=>calls.length===2);
  const first=await reply(page,'photo',{image:images[0]});
  assert.equal(first.invoiceId,order.id);
  await page.locator('.pf-photo img').first().waitFor();
  const zoom=page.locator('.pf-zoom').first();
  await zoom.click();assert.equal(await zoom.getAttribute('aria-expanded'),'true');
  await zoom.press('Escape');assert.equal(await zoom.getAttribute('aria-expanded'),'false');
  assert.equal(await prices(page).count(),2);
  assert.equal(await page.evaluate(()=>revoke()),false);
  assert.equal(await page.locator('.wf-proforma').count(),0);
  assert.deepEqual(await page.evaluate(()=>revoked),[images[0]]);
  const last=await reply(page,'photo',{image:images[1]});
  assert.equal(last.invoiceId,order.id);
  assert.deepEqual([first.key,last.key].sort(),record.lines.map(l=>l.key));
  assert.deepEqual(await page.evaluate(()=>revoked),images);
  assert.doesNotMatch(await page.locator('body').textContent(),/842\.35|Oak desk|Second model/);
});

test('a denied list request clears the search value and never exposes response internals',async t=>{
  const page=await mount(t);
  await reply(page,'list',list);
  const search=page.locator('.wf-proforma input[name=query]');
  await search.fill('PF-007');
  await search.press('Enter');
  await page.waitForFunction(()=>calls.length>0);
  const request=await page.evaluate(()=>{
    const {action,payload,reject}=calls.shift();
    reject({code:'ACCESS_DENIED',message:'internal fixture details'});
    return {action,payload};
  });
  assert.deepEqual(request,{action:'list',payload:{query:'PF-007',offset:0}});
  await page.locator('.pf-status[role=status][data-state=denied]').waitFor();
  assert.equal(await search.count(),0);
  assert.equal(await action(page,'order').count(),0);
  assert.doesNotMatch(await page.locator('body').textContent(),/PF-007|internal fixture details/);
});

test('foreground refresh follows team progress, protects in-progress input and withdraws price access',async t=>{
  const page=await mount(t);
  await page.evaluate(()=>{
    const delay=setTimeout;
    window.setTimeout=(fn,ms,...args)=>{
      if(ms===45000){window.runCheck=fn;return delay(()=>{},600000);}
      return delay(fn,ms,...args);
    };
  });
  await openDetail(page,detail({showPrices:true}));
  const check=async record=>{
    await page.evaluate(()=>{void runCheck();});
    await reply(page,'detail',record);
  };
  await check(detail({ready:1,revision:1,showPrices:true}));
  await page.locator('.pf-status[data-state=synced]').waitFor();
  assert.equal(await lines(page).locator('progress').evaluate(n=>n.value),1);
  await action(page,'adjust').click();
  const input=page.locator('input[name=ready]');await input.fill('4');
  await check(detail({ready:2,revision:2,showPrices:true}));
  await page.locator('.pf-status[data-state=review]').waitFor();
  assert.equal(await input.inputValue(),'4');
  await check(detail({ready:2,revision:2,canEdit:false,showPrices:false}));
  await page.locator('.pf-status[data-state=synced]').waitFor();
  assert.equal(await prices(page).count(),0);assert.equal(await input.count(),0);
  assert.equal(await action(page,'adjust').count(),0);
});

test('line filtering combines Arabic color and digits with remaining quantities',async t=>{
  const page=await mount(t,{lang:'ar'});
  const data=detail();
  for(let i=1;i<5;i++)data.lines.push({...data.lines[0],name:'قطعة '+i,key:'row'+i,color:'أزرق',dimensions:'180 × 90',ready:i<4?5:1});
  await openDetail(page,data);
  const search=page.locator('input[name=itemSearch]');
  await search.fill('ازرق ١٨٠');
  assert.equal(await page.locator('tr.pf-line:visible').count(),4);
  await action(page,'remaining').tap();
  assert.equal(await page.locator('tr.pf-line:visible').count(),1);
  await search.fill('missing');
  assert.equal(await page.locator('tr.pf-line:visible').count(),0);
  await search.fill('');
  assert.equal(await page.locator('tr.pf-line:visible').count(),2);
});
test('a filtered bulk view grant requires save and does not grant pricing or editing',async t=>{
  const page=await mount(t,{owner:true});
  await reply(page,'list',list);
  await action(page,'settings').click();
  const base={view:false,edit:false,prices:false,canEdit:true,canPrice:true};
  const people=['Sam','Ada','Sami'].map(name=>({...base,id:name,name}));
  await reply(page,'settings',{revision:2,people});
  await page.locator('input[name=teamSearch]').fill('sam');
  await action(page,'allowVisible').click();
  assert.equal(await page.locator('.pf-person input:checked').count(),2);
  assert.equal(await page.evaluate(()=>calls.length),0);
  await action(page,'blockVisible').click();
  assert.equal(await page.locator('.pf-person input:checked').count(),0);
  await action(page,'allowVisible').click();await action(page,'save').click();
  const payload=await reply(page,'configure',{revision:3,people});
  assert.deepEqual(payload,{revision:2,grants:['Sam','Sami'].map(id=>({id,edit:false,prices:false}))});
});

const teams={
  ar:['خالد · التنسيق','عمر · التجهيز','نور · المبيعات'],
  en:['Alex · Coordination','Sam · Warehouse','Drew · Sales'],
  tr:['Deniz · Koordinasyon','Emre · Depo','Can · Satış'],
  fr:['Alix · Coordination','Sam · Entrepôt','Lou · Ventes'],
  ru:['Саша · Координация','Максим · Склад','Дима · Продажи']
};
for(const [lang,names] of Object.entries(teams))test('owner can grant warehouse and sales different permissions across viewports in '+lang,async t=>{
  const page=await mount(t,{lang,owner:true});
  await reply(page,'list',list);
  await action(page,'settings').click();
  const people=names.map((name,i)=>({name,id:'00000000-0000-4000-8000-00000000000'+i,canEdit:i===1,canPrice:i===2,view:false,edit:false,prices:false}));
  await reply(page,'settings',{revision:7,people});
  const boxes=page.locator('.pf-person');
  await boxes.nth(2).waitFor();
  await action(page,'allowVisible').click();
  assert.equal(await boxes.locator('[name=view]:checked').count(),3);
  assert.equal(await boxes.locator('[name=prices]:checked, [name=edit]:checked').count(),0);
  await boxes.nth(1).locator('[name=edit]').check();
  await boxes.nth(2).locator('[name=prices]').check();
  for(const width of [320,390,844,1366]){
    await page.setViewportSize({width,height:width===320?568:width===390?844:830});
    await checkLayout(page,lang==='ar'?'rtl':'ltr');
  }
  await action(page,'save').click();
  const change=await reply(page,'configure',{revision:8,people});
  assert.deepEqual(change.grants,people.map((person,i)=>({id:person.id,edit:i===1,prices:i===2})));
});
