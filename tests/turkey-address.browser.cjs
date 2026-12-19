const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(process.env.ADDRESS_INDEX||path.join(root,'index.html'),'utf8');
const fragment=(start,stop)=>html.slice(html.indexOf(start),html.indexOf(stop,html.indexOf(start)));

test('customer and company address picker keeps native data, drafts, phone and explicit location',async t=>{
  const browser=await (process.env.BROWSER_ENGINE==='webkit'?webkit:chromium).launch(process.env.BROWSER_ENGINE==='webkit'?{}:{executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:760},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(3500);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const real=process.env.ADDRESS_REAL!=='0';
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.host!=='address.invalid')return route.abort();
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html></html>'});
    if(/^\/data\/cities\/[A-Z]{2}\.json$/.test(url.pathname))return route.fulfill({contentType:'application/json',path:path.join(root,url.pathname)});
    return route.abort();
  });
  await page.goto('https://address.invalid/');
  await page.setContent('<!doctype html><html dir="rtl" lang="ar"><meta name="viewport" content="width=device-width"><style>*{box-sizing:border-box}.fg,.fgrid{display:grid;gap:6px;min-width:0}.fc{width:100%;min-width:0;min-height:44px}.fg{grid-template-columns:minmax(0,1fr)}</style>'+
    '<section id="page-add-company" class="active"><div id="addCoTypeBadge"></div>'+fragment('<div class="fgrid" id="coFormFields">','<div class="card" id="coLogoCard">')+
    '</section><div class="fg"><input id="stAddress" value="No 10, Shop"></div><input id="stPhone"><input id="stEmail"><input id="stWebsite"><input id="stCompanyName">');
  await page.addScriptTag({content:`
    window.S={companies:[],clientType:'external',lang:'ar',editCoId:null};
    window.wfEsc=x=>String(x);window.wfNewRecordId=()=>'customer';window.t=x=>x;
    window.showToast=window.updateDash=window.updateAddCoPageTexts=()=>{};
    window.showPage=id=>{if(id==='add-company'&&!S.editCoId)resetCoForm();};
    window.selClientType=tp=>{S.clientType=tp;updateCoFormFields(tp);};window.dbPut=async(_,record)=>window.saved=record;
    ${fragment('const TR_PROVINCES = [','function getClientFinancials(')}
    ${fragment('function selectTypeAndContinue(tp)','function selectInvTypeAndContinue(')}
    ${fragment('function updateAddCoTypeBadge(tp) {','const SIT_TEXTS=')}
    ${fragment('function editCo(id)','async function deleteCo(id)')}
  `});
  for(const name of ['country-picker.css','turkey-address.css'])await page.addStyleTag({path:path.join(root,name)});
  await page.addScriptTag({path:path.join(root,'country-picker.js')});
  if(real){
    for(const name of ['location-data.js','turkey-cities.js'])await page.addScriptTag({path:path.join(root,name)});
  }
  await page.evaluate(()=>{
    const list=[{province:'İstanbul',districts:['Kadıköy','Beşiktaş']},{province:'Ankara',districts:['Çankaya']}];
    const normalize=x=>x.normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').toLowerCase();
    const api=window.WFTurkeyCities||{normalize,list:()=>list,match:x=>list.find(p=>normalize(p.province)===normalize(x)),
      district:x=>list.flatMap(p=>p.districts.map(d=>({province:p.province,district:d}))).find(d=>normalize(d.district)===normalize(x)),
      cities:c=>c==='FR'?['Paris','Lyon']:[],dial:c=>({TR:'+90',FR:'+33'})[c]};
    window.requests=0;window.cityRequests=[];window.callbacks=[];
    let expanded=false;window.dropCities=()=>{expanded=false;};
    window.WFTurkeyCities={...api,
      cityOptions:code=>code==='DE'&&expanded?[{name:'Königsstadt',region:'Bayern',key:'konigsstadtbayernkingscity'}]:api.cityOptions?.(code),
      loadCities:code=>{
        cityRequests.push(code);
        if(code==='DE')return new Promise(resolve=>callbacks.push(()=>{expanded=true;resolve(true);}));
        if(code==='NL')return Promise.resolve(false);
        return api.loadCities?.(code)??Promise.resolve(false);
      },
      locate:()=>{window.requests++;return new Promise(ok=>window.done=()=>ok({country:'TR',province:'İstanbul',district:'Kadıköy'}));}};
  });
  await page.addScriptTag({path:path.join(root,'turkey-address.js')});
  const value=id=>page.locator('#'+id).inputValue();
  const select=type=>page.evaluate(tp=>selectTypeAndContinue(tp),type);
  const locate=page.locator('[data-wow-city-locate]');
  assert.deepEqual(await page.evaluate(()=>cityRequests),[]);
  for(const [id,mode] of Object.entries({coPhone:'tel',stPhone:'tel',coShowrooms:'numeric',coEmail:'email',stEmail:'email',coWebsite:'url',stWebsite:'url',coName:'text',buyerName:'text',stCompanyName:'text'})){
    assert.equal(await page.locator('#'+id).getAttribute('inputmode'),mode);
    assert.equal(await page.locator('#'+id).getAttribute('dir'),mode==='text'?'auto':'ltr');
  }
  await select('internal_retail');
  assert.equal(await page.locator('#coCity').getAttribute('aria-label'),'المدينة');
  assert.equal(await page.locator('#coFormFields label[for="coCity"] svg').count(),1);
  assert.match(await page.locator('#addCoTypeBadge').innerText(),/مفرق/);assert(await page.locator('#buyerName').evaluate(el=>el.required));
  assert.equal(await page.locator('#coName').isVisible(),false);
  assert.equal(await page.evaluate(()=>S.clientType),'internal_retail');assert.equal(await value('coPhone'),'+90 ');
  assert.equal(await page.evaluate(()=>requests),0);
  await locate.tap();assert.equal(await locate.getAttribute('data-location-action'),'capture');assert(await locate.isDisabled());
  await page.fill('#coCity','Custom street');
  await page.evaluate(()=>done());assert.equal(await value('coCity'),'Custom street');
  await page.fill('#coCity','');await locate.tap();await page.evaluate(()=>done());
  assert.equal(await value('coCity'),real?'كاديكوي':'Kadıköy');assert.equal(await value('coProvince'),'İstanbul');
  assert.equal(await locate.getAttribute('data-location-action'),null);
  await page.fill('#buyerName','Client');await page.evaluate(()=>saveCo());
  const first=await page.evaluate(()=>saved);assert.equal(first.phone,'');assert.equal(first.province,'İstanbul');assert.equal(first.city,'Kadıköy');
  await select('internal_wholesale');await page.fill('#coCity','cankaya');
  assert.match(await page.locator('#coCity-credit').innerText(),/OpenStreetMap/);
  assert.match(await page.locator('#addCoTypeBadge').innerText(),/جملة/);assert(await page.locator('#coName').evaluate(el=>el.required));
  assert.equal(await value('buyerName'),'');
  await page.locator('#coCity-options [role=option]').first().tap();
  assert.equal(await value('coCity'),real?'تشانكايا':'Çankaya');assert.equal(await value('coProvince'),'Ankara');
  await page.fill('#coShowrooms','٤۲');assert.equal(await value('coShowrooms'),'42');
  await page.fill('#coPhone','٠٥٣٢١٢٣٤٥٦٧');assert.equal(await value('coPhone'),'+90 5321234567');
  await page.fill('#coPhone','+90 ۰۵۳۲۱۲۳۴۵۶۷');assert.equal(await value('coPhone'),'+90 5321234567');
  await page.fill('#coPhone','+90 +447777777777');assert.equal(await value('coPhone'),'+447777777777');
  await page.fill('#coPhone','+905321234567');assert.equal(await value('coPhone'),'+905321234567');
  await page.fill('#coPhone','02121234567');assert.equal(await value('coPhone'),'+90 2121234567');
  await select('external');
  assert.match(await page.locator('#addCoTypeBadge').innerText(),/خارجي/);assert.equal(await value('coPhone'),'');assert.equal(await value('coProvince'),'');
  await page.selectOption('#coCountry','FR',{force:true});
  assert.equal(await value('coPhone'),'+33 ');assert.equal(await locate.isVisible(),false);
  await page.selectOption('#coCountry','TR',{force:true});
  assert.equal(await value('coPhone'),'+90 ');
  await page.selectOption('#coCountry','FR',{force:true});
  await page.fill('#coCity','Par');
  if(real){
    await page.waitForFunction(()=>document.querySelector('#coCity-options .wf-address-region'));
    assert.match(await page.locator('#coCity-credit').innerText(),/GeoNames/);
    assert.equal(await value('coCity'),'Par');
  }
  await page.locator('#coCity-options .wf-address-name').filter({hasText:real?/^باريس$/:/^Paris$/}).first().tap();
  if(real){
    for(const [lang,display] of [['ar','باريس'],['ru','Париж'],['fr','Paris'],['en','Paris'],['tr','Paris'],['ar','باريس']]){
      await page.evaluate(l=>{document.documentElement.lang=S.lang=l;WFTurkeyAddress.refresh();},lang);
      assert.equal(await value('coCity'),display);
      assert.equal(await page.evaluate(()=>WFTurkeyAddress.cityValue()),'Paris');
    }
    await page.fill('#coCity','Париж');
    assert.equal(await page.locator('#coCity-options .wf-address-name').first().innerText(),'باريس');
    await page.fill('#coCity','Private draft');
    await page.evaluate(()=>WFTurkeyAddress.refresh());
    assert.equal(await value('coCity'),'Private draft');
  }
  await page.selectOption('#coCountry','DE',{force:true});await page.fill('#coCity','kingscity');
  await page.selectOption('#coCountry','NL',{force:true});await page.fill('#coCity','Manual city');
  await page.evaluate(()=>{callbacks.shift()();dropCities();});assert.equal(await value('coCity'),'Manual city');
  assert.equal(await page.locator('#coCity-options [role=option]').count(),0);
  await page.selectOption('#coCountry','DE',{force:true});await page.fill('#coCity','kingscity');
  await page.evaluate(()=>callbacks.shift()());
  assert.equal(await value('coCity'),'kingscity');
  assert.equal(await page.locator('#coCity-options .wf-address-region').innerText(),'Bayern');
  await page.locator('#coCity-options [role=option]').first().tap();
  assert.equal(await value('coCity'),'Königsstadt');
  await page.fill('#coCity','Paris');
  await page.fill('#coPhone','+447777777777');await page.selectOption('#coCountry','TR',{force:true});
  assert.equal(await value('coPhone'),'+447777777777');assert.equal(await value('coCity'),'Paris');
  await page.evaluate(()=>{S.companies[0]={...S.companies[0],type:'internal_retail',city:'Legacy street 8',province:'Legacy region',address:'PO 54',phone:'05321234567'};editCo('customer');});
  await page.waitForFunction(()=>document.getElementById('coCity').value==='Legacy street 8');
  assert.equal(await locate.isVisible(),false);assert.equal(await value('coProvince'),'Legacy region');
  for(const lang of ['ar','tr','fr','en','ru'])await page.evaluate(l=>{
    document.documentElement.lang=S.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';
    buildProvinceSelect(coProvince,coProvince.value);WFTurkeyAddress.refresh();
  },lang);
  await page.evaluate(()=>saveCo());
  assert.equal(await page.evaluate(()=>saved.address),'PO 54');assert.equal(await page.evaluate(()=>saved.phone),'05321234567');
  assert.equal(await page.evaluate(()=>saved.province),'Legacy region');
  await page.locator('.wf-address-company summary').tap();
  await page.locator('.wf-address-fields select').first().selectOption('FR',{force:true});
  assert.equal(await value('stPhone'),'+33 ');assert.equal(await page.evaluate(()=>WFTurkeyAddress.phoneValue(stPhone)),'');
  await page.fill('#wfCompanyLocality','Paris');
  await page.locator('.wf-address-fields > button.btn').tap();
  assert.match(await value('stAddress'),/^No 10, Shop, Paris, /);
  await page.fill('#stPhone','+49 12345678');
  await page.locator('.wf-address-company summary').tap();
  await page.locator('.wf-address-fields select').first().selectOption('TR',{force:true});
  assert.equal(await value('stPhone'),'+49 12345678');
  await page.fill('#wfCompanyLocality','kadikoy');
  await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');
  assert.equal(await value('wfCompanyLocality'),real?'Кадыкёй':'Kadıköy');
  assert.equal(await page.locator('.wf-address-fields select').last().inputValue(),'İstanbul');
  assert.match(await value('stAddress'),/^No 10, Shop, Paris, /);
  assert.equal(await page.evaluate(()=>requests),2);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.setViewportSize({width:1060,height:760});
  await page.locator('.wf-address-fields select').first().selectOption('FR',{force:true});
  await page.locator('.wf-address-fields .wf-address-toggle').tap();
  assert.equal(await page.locator('#wfCompanyLocality-options').evaluate(el=>el.clientWidth>700),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);
});
