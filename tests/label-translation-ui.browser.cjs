'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
async function fixture(t,lang='en'){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:720},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',error=>errors.push(String(error)));t.after(()=>assert.deepEqual(errors,[]));
  const files=['label-business-icons.js','label-translation-core.js','label-translation-ui.js','product-categories.js','label-translation-ui.css'];
  await page.route('**/*',route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if(files.includes(name))return route.fulfill({path:path.join(root,name)});
    if(!name)return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'" data-wf-account-state="ready"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/label-translation-ui.css"></head><body><main id="page-settings" class="active"><div class="wf-settings-workspace"><div class="tabs"></div><div class="wf-settings-content"><section id="stab-language"></section></div></div></main><section id="admin"></section>'+files.filter(f=>f.endsWith('.js')).map(f=>'<script src="/'+f+'"></script>').join('')+'</body></html>'});
    return route.abort();
  });
  await page.addInitScript(({lang})=>{
    window.S={lang,products:[{id:'sku',type:'wfcat_seed',barcode:'SOURCE-123',name:'Original'}],invoices:[{id:'invoice',items:[{type:'wfcat_seed'}]}],settings:{}};
    window.WF_CATEGORY_IMAGES={};window.switchTab=()=>{};window.dbGet=async()=>window.S.settings;window.dbPut=async(_store,value)=>{window.S.settings=value;};
    window.actor='sample-user';window.workspace='sample-one';window.calls=[];window.config={revision:1,domain:'furniture-hardware',customDomainName:'',onlineEnabled:true,providerConfigured:true,glossary:[],protectedTerms:['KORA']};
    const account=()=>({id:window.actor,role:'owner',status:'active',sessionVersion:1});
    window.WFAccountAccess={can:()=>true,isRemote:()=>true,service:{getSnapshot:()=>({configured:true,currentAccount:account()})}};
    window.WFCloud={getSnapshot:()=>({authenticated:true,workspaceId:window.workspace,userId:window.actor,currentAccount:account(),sessionVersion:1,authGeneration:1}),request:async(action,payload)=>{
      window.calls.push({action,payload:structuredClone(payload)});
      if(action==='labels.status')return structuredClone(window.config);
      if(action==='labels.configure'){if(window.conflict)throw Error('CONFLICT');const {expectedRevision,...rest}=payload;return window.config={...window.config,...rest,revision:expectedRevision+1};}
      if(action==='labels.suggest')return new Promise(resolve=>{window.reply=()=>resolve({requestId:payload.requestId,revision:payload.revision,labels:Object.fromEntries(payload.targets.map(l=>[l,'sample result'])),origins:Object.fromEntries(payload.targets.map(l=>[l,'provider']))});});
      throw Error('Unknown action');
    }};
  },{lang});
  await page.goto('https://labels.test/');await page.waitForFunction(()=>!!window.WFProductCategories);return page;
}
test('source edits fill the four eligible slots, preserve manual and cleared slots on save and reopen',async t=>{
  const page=await fixture(t);await page.evaluate(()=>switchTab('product-categories'));
  const name=page.locator('#wfCategoryName'),lang=l=>page.locator('#stab-product-categories .wf-lt-languages button[data-lang="'+l+'"]');
  await name.fill('Hinge');await page.waitForFunction(()=>document.querySelector('.wf-category-translation')?.textContent.includes('Menteşe'));
  await lang('fr').click();await name.fill('Terme choisi');await lang('ru').click();await name.fill('');
  await lang('en').click();await name.fill('Drawer slide');await page.waitForTimeout(550);
  await page.locator('.wf-category-save').click();
  const saved=await page.evaluate(()=>S.settings.productCategories.categories[0]);
  assert.equal(saved.sourceLanguage,'en');assert.equal(saved.labels.en,'Drawer slide');assert.equal(saved.labels.fr,'Terme choisi');assert.equal(saved.origins.fr,'manual');assert.equal(saved.origins.ru,'manual');assert.equal(saved.labels.ru,undefined);assert.ok(saved.labels.ar);assert.equal(saved.origins.tr,'domain-glossary');
  assert.equal(await page.evaluate(()=>calls.some(c=>c.action==='labels.suggest')),false);
  await lang('ru').click();assert.equal(await name.inputValue(),'');assert.deepEqual(await page.evaluate(()=>[S.products[0].barcode,S.invoices[0].items[0].type]),['SOURCE-123','wfcat_seed']);
});
test('old provider results are discarded on a manual pin, account change and dismissed editor',async t=>{
  const page=await fixture(t);await page.evaluate(()=>switchTab('product-categories'));
  const name=page.locator('#wfCategoryName'),lang=l=>page.locator('#stab-product-categories .wf-lt-languages button[data-lang="'+l+'"]');
  await name.fill('Sample office furnishing');await page.waitForFunction(()=>!!window.reply);
  await lang('fr').click();await name.fill('Traduit à la main');await page.evaluate(()=>reply());
  await page.waitForFunction(()=>document.querySelector('.wf-category-translation')?.textContent.includes('sample result'));assert.equal(await name.inputValue(),'Traduit à la main');
  await lang('en').click();await page.evaluate(()=>{window.reply=null;});await name.fill('Sample office fixtures');await page.waitForFunction(()=>!!window.reply);
  await page.evaluate(()=>{window.workspace='sample-two';window.dispatchEvent(new Event('wf-cloud-session-change'));reply();});assert.equal(await name.inputValue(),'');
  await page.evaluate(()=>{window.reply=null;});await name.fill('Sample office fixture');await page.waitForFunction(()=>!!window.reply);
  await page.evaluate(()=>{switchTab('language');reply();});await page.waitForTimeout(30);
  assert.equal(await page.locator('.wf-category-translation').textContent().then(v=>v.includes('sample result')),false);
});
test('both controls use the actual scoped requests, preserve rejected edits and render five languages at 320px',async t=>{
  const page=await fixture(t);await page.locator('#stab-language .wf-lt-summary').click();
  const panel=page.locator('#stab-language .wf-lt-panel');
  await panel.locator('[data-domain="custom"]').click();await panel.getByLabel('Industry name',{exact:true}).fill('Public sample trade');
  await panel.locator('.wf-lt-glossary summary').click();await panel.getByText('Add term',{exact:true}).click();
  await panel.locator('.wf-lt-term input[lang="en"]').fill('Seat fabric');await panel.locator('.wf-lt-term input[lang="tr"]').fill('Döşemelik kumaş');
  await panel.getByLabel('Names to preserve',{exact:false}).fill('KORA\nSAMPLE');
  await page.evaluate(()=>{window.conflict=true;});await panel.getByText('Save settings',{exact:true}).click();await panel.getByText('Reload settings',{exact:true}).waitFor();
  assert.equal(await panel.getByLabel('Industry name',{exact:true}).inputValue(),'Public sample trade');
  await page.evaluate(()=>{window.conflict=false;});await panel.getByText('Save settings',{exact:true}).click();await panel.getByText('Translation settings saved.').waitFor();
  const payload=await page.evaluate(()=>calls.filter(c=>c.action==='labels.configure').at(-1).payload);assert.equal(payload.domain,'custom');assert.equal(payload.glossary[0].labels.tr,'Döşemelik kumaş');assert.equal(Object.hasOwn(payload,'workspaceId'),false);
  // Stale/unsupported provider cannot be invoked by ordinary gallery or material display.
  const count=await page.evaluate(()=>{let n=calls.length;WFLabelTranslationUI.display('galleryDescription','Sample office fixture','ar');WFLabelTranslationUI.display('invoice','100.00 USD','ar');return calls.length-n;});assert.equal(count,0);
  for(const lang of ['ar','en','tr','fr','ru']){
    await page.evaluate(lang=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';window.testAdminPanel?.dispose();window.testAdminPanel=WFLabelTranslationUI.mountAdmin(document.querySelector('#admin'),{workspaceId:'admin-company',scope:()=> 'founder/session/company',language:lang,request:(a,p)=>WFCloud.request(a,p)});},lang);
    const admin=page.locator('#admin .wf-lt-panel');await admin.locator('summary').first().click();await admin.locator('[data-domain="kitchens"]').waitFor();
    assert.equal(await admin.locator('.wf-lt-domains button').count(),7);assert.equal(await admin.locator('.wf-lt-domains svg').count(),7);
    await admin.locator('.wf-lt-preview summary').click();await admin.locator('.wf-lt-languages [data-lang="en"]').click();await admin.locator('.wf-lt-preview input').fill('Seat fabric');await admin.locator('.wf-lt-preview > button').click();
    await admin.getByText('Döşemelik kumaş',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,lang);
    assert.ok(await page.evaluate(()=>calls.some(c=>c.action==='labels.status'&&c.payload.workspaceId==='admin-company')));
  }
});

test('cold-start company glossary respects a target-language homograph and never sends descriptive fields online',async t=>{
  const page=await fixture(t);
  await page.evaluate(()=>{
    config.glossary=[
      {id:'01234567-89ab-4456-8cde-123456789010',labels:{fr:'coin',en:'corner'}},
      {id:'01234567-89ab-4456-8cde-123456789011',labels:{en:'coin',fr:'pièce'}}
    ];
    window.workspace='other-synthetic-company';window.dispatchEvent(new Event('wf-cloud-session-change'));
  });
  await page.waitForFunction(()=>WFLabelTranslationUI.display('materialCategory','pièce','en')==='coin');
  assert.equal(await page.evaluate(()=>WFLabelTranslationUI.display('galleryDescription','coin','en')),'coin');
  assert.deepEqual(await page.evaluate(()=>[WFLabelTranslationUI.display('invoice','pièce','en'),calls.filter(c=>c.action==='labels.suggest').length]),['pièce',0]);
});

test('immediate save flushes the same pending glossary lookup',async t=>{
  const page=await fixture(t);await page.evaluate(()=>{
    switchTab('product-categories');
    const field=document.querySelector('#wfCategoryName');field.value='Hinge';field.dispatchEvent(new Event('input'));
    document.querySelector('.wf-category-form').requestSubmit();
  });
  await page.waitForFunction(()=>S.settings.productCategories?.categories?.length===1);
  const record=await page.evaluate(()=>S.settings.productCategories.categories[0]);assert.equal(record.labels.tr,'Menteşeler');assert.equal(record.origins.tr,'domain-glossary');
});

test('an active company editor rechecks founder changes before saving generated labels while manual edits stay pinned',async t=>{
  const main=await fixture(t),founder=await fixture(t);
  let policy=await main.evaluate(()=>structuredClone(config));const requests=[];
  for(const [page,viewer] of [[main,'company'],[founder,'founder']]){
    await page.exposeFunction('policyRpc',async(action,payload)=>{
      requests.push({viewer,action,payload});if(action==='labels.status')return structuredClone(policy);
      if(action==='labels.configure'&&viewer==='founder'&&payload.workspaceId==='sample-one'&&payload.expectedRevision===policy.revision){
        const {expectedRevision,workspaceId,...updated}=payload;policy={...policy,...updated,revision:expectedRevision+1};return structuredClone(policy);
      }
      throw Error('unexpected request '+action);
    });
    await page.evaluate(()=>{WFCloud.request=(action,payload)=>policyRpc(action,payload);});
  }
  await main.evaluate(()=>switchTab('product-categories'));const field=main.locator('#wfCategoryName'),choose=l=>main.locator('#stab-product-categories button[data-lang="'+l+'"]').click();
  await field.fill('Hinge');await main.waitForFunction(()=>document.querySelector('.wf-category-translation').textContent.includes('Menteşeler'));
  await choose('fr');await field.fill('Ma traduction');await choose('ru');await field.fill('');await choose('en');
  await founder.evaluate(()=>WFLabelTranslationUI.mountAdmin(document.querySelector('#admin'),{workspaceId:'sample-one',scope:()=> 'founder/sample-one',language:'en',request:(action,payload)=>policyRpc(action,payload)}));
  const panel=founder.locator('#admin .wf-lt-panel');await panel.locator('summary').first().click();
  await panel.getByLabel('Names to preserve').fill('KORA\nHinge');await panel.locator('.wf-lt-primary').click();await panel.getByText('Translation settings saved.').waitFor();
  await main.locator('.wf-category-save').click();await main.waitForFunction(()=>S.settings.productCategories?.categories?.length);
  const saved=await main.evaluate(()=>S.settings.productCategories.categories[0]);
  assert.equal(saved.translationRevision,policy.revision);assert.equal(saved.labels.tr,'Hinge');assert.equal(saved.origins.tr,'preserved');
  assert.equal(saved.labels.fr,'Ma traduction');assert.equal(saved.origins.ru,'manual');assert.equal(saved.labels.ru,undefined);
  assert.equal(requests.some(c=>c.action==='labels.suggest'),false);assert.ok(requests.some(r=>r.viewer==='company'&&r.action==='labels.status'));
});

async function linkedClient(t){
  const page=await fixture(t);await page.addScriptTag({path:path.join(root,'modules/platform/cloud/wow-cloud-client.js')});
  await page.evaluate(async()=>{
    window.fakeClock=1_000_000;window.realCalls=[];window.resumeToken=null;
    const local={configured:true,currentAccount:{id:'fixture-owner',role:'owner',status:'active',sessionVersion:1}},remote={...local.currentAccount,id:'cloud-owner',permissions:['settings.edit'],name:'Owner',username:'owner'};
    const config={enabled:true,projectRef:'fixture',endpoint:'https://synthetic.test/functions/v1/wow-cloud',publishableKey:'fixture-public'};
    const auth=()=>({ok:true,workspaceId:'sample-one',identity:{configured:true,currentAccount:remote,revision:1,accounts:[remote],audit:[]},session:{access_token:'synthetic-access',refresh_token:'synthetic-refresh',expires_at:Math.floor(fakeClock/1000)+3600}});
    const response=body=>({ok:true,status:200,json:async()=>structuredClone(body)});
    const client=WFCloudClient.create({config,mode:'local',getLocalSnapshot:()=>local,now:()=>fakeClock,
      sessionStore:{read:()=>null,write(){},clear(){}},fetch:async(_url,options)=>{
        const body=JSON.parse(options.body);realCalls.push(body.action);
        if(body.action==='auth.signIn')return response(auth());
        if(body.action==='auth.refresh')return new Promise(resolve=>{window.resumeToken=()=>resolve(response(auth()));});
        if(body.action==='labels.status')return response({ok:true,...window.config});
        if(body.action==='labels.configure')return response({ok:true,...window.config,revision:2});
        if(body.action==='labels.suggest')return response({ok:true,...body,labels:{},origins:{},unresolved:body.targets});
        throw Error('Unexpected transport '+body.action);
      }});
    await client.ready;await client.signIn({username:'owner',password:'synthetic fixture password'});
    window.WFCloud=client;window.WFAccountAccess={can:()=>true,isRemote:()=>false,service:{getSnapshot:()=>local}};
    window.dispatchEvent(new Event('wf-cloud-session-change'));
  });
  const panel=page.locator('#stab-language .wf-lt-panel');await panel.locator('summary').first().click();await panel.locator('button[data-domain="general"]').waitFor();
  return {page,panel};
}
test('production cloud transport drops a queued founder-linked settings mutation if local access locks during token refresh',async t=>{
  const {page,panel}=await linkedClient(t);await page.evaluate(()=>{fakeClock+=3_580_000;});
  await panel.locator('button[data-domain="custom"]').click();await panel.getByLabel('Industry name').fill('Public fixture');
  await panel.locator('.wf-lt-primary').click();await page.waitForFunction(()=>typeof resumeToken==='function');
  await page.evaluate(()=>{document.documentElement.dataset.wfAccountState='locked';resumeToken();});
  await page.evaluate(()=>WFCloud.request('labels.status',{}));assert.deepEqual(await page.evaluate(()=>realCalls.filter(v=>v==='labels.configure')),[]);
});
test('production cloud transport drops a superseded label before POST when token refresh completes',async t=>{
  const {page,panel}=await linkedClient(t);await panel.locator('.wf-lt-preview summary').click();
  const field=panel.locator('.wf-lt-preview input');await field.fill('Synthetic display fixture');await page.evaluate(()=>{fakeClock+=3_580_000;});
  await panel.locator('.wf-lt-preview > button').click();await page.waitForFunction(()=>typeof resumeToken==='function');
  await field.fill('Newer fixture');await page.evaluate(()=>resumeToken());await page.evaluate(()=>WFCloud.request('labels.status',{}));
  assert.deepEqual(await page.evaluate(()=>realCalls.filter(v=>v==='labels.suggest')),[]);
});

test('offline save uses the known local terms, discloses that source and sends no translation requests',async t=>{
  const page=await fixture(t);await page.waitForFunction(()=>WFLabelTranslationUI.fallback().revision===1);
  const before=await page.evaluate(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,value:false});switchTab('product-categories');return calls.length;});
  await page.locator('#wfCategoryName').fill('Hinge');await page.locator('.wf-category-save').click();
  await page.getByText('Saved using the terminology available on this device.').waitFor();
  const state=await page.evaluate(()=>({row:S.settings.productCategories.categories[0],requests:calls.length}));
  assert.equal(state.row.labels.tr,'Menteşeler');assert.equal(state.requests,before);
});

test('a second founder policy change during save-time provider work keeps the draft open until a fresh save',async t=>{
  const company=await fixture(t),admin=await fixture(t);let policy=await company.evaluate(()=>structuredClone(config)),release;
  const pending=new Promise(resolve=>{release=resolve;});let started;const startedSuggestion=new Promise(resolve=>{started=resolve;});
  for(const [page,isAdmin] of [[company,false],[admin,true]]){
    await page.exposeFunction('sharedPolicy',async(action,payload)=>{
      if(action==='labels.status')return structuredClone(policy);
      if(isAdmin&&action==='labels.configure'){
        assert.equal(payload.workspaceId,'sample-one');assert.equal(payload.expectedRevision,policy.revision);
        const {expectedRevision,workspaceId,...next}=payload;policy={...policy,...next,revision:expectedRevision+1};return structuredClone(policy);
      }
      assert.equal(action,'labels.suggest');assert.equal(payload.revision,2);started();await pending;
      assert.equal(policy.revision,3);return {errorCode:'CONFLICT'};
    });
    await page.evaluate(()=>{WFCloud.request=async(action,payload)=>{const result=await sharedPolicy(action,payload);if(result.errorCode)throw Object.assign(Error(result.errorCode),{code:result.errorCode});return result;};});
  }
  await admin.evaluate(()=>WFLabelTranslationUI.mountAdmin(document.querySelector('#admin'),{workspaceId:'sample-one',scope:()=> 'reviewer/sample-one',language:'en',request:(action,payload)=>WFCloud.request(action,payload)}));
  const panel=admin.locator('#admin .wf-lt-panel');await panel.locator('summary').first().click();
  const name=company.locator('#wfCategoryName'),choose=l=>company.locator('#stab-product-categories button[data-lang="'+l+'"]').click();
  await company.evaluate(()=>switchTab('product-categories'));await name.fill('Drawer slide');
  await company.waitForFunction(()=>document.querySelector('.wf-category-translation').textContent.includes('Çekmece rayları'));
  await choose('fr');await name.fill('Terme manuel');await choose('en');
  await panel.locator('button[data-domain="general"]').click();await panel.locator('.wf-lt-primary').click();await panel.getByText('Translation settings saved.').waitFor();
  await company.locator('.wf-category-save').click();await startedSuggestion;
  await panel.getByLabel('Names to preserve').fill('Drawer slide');await panel.locator('.wf-lt-primary').click();await panel.getByText('Translation settings saved.').waitFor();
  release();await company.waitForFunction(()=>!document.querySelector('.wf-category-save').disabled);
  assert.equal(await company.evaluate(()=>S.settings.productCategories?.categories?.length||0),0);
  assert.equal(await name.inputValue(),'Drawer slide');assert.match(await company.locator('.wf-category-status').innerText(),/terminology changed/i);
  await company.locator('.wf-category-save').click();await company.waitForFunction(()=>S.settings.productCategories?.categories?.length===1);
  const saved=await company.evaluate(()=>S.settings.productCategories.categories[0]);assert.equal(saved.translationRevision,3);
  assert.equal(saved.labels.tr,'Drawer slide');assert.equal(saved.origins.tr,'preserved');assert.equal(saved.labels.fr,'Terme manuel');
});
