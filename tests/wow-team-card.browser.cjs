const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const local=file=>path.resolve(__dirname,'..',file);
for(const engine of [chromium,webkit])test(engine.name()+' Management employee sign-in uses one local QR for only the allowed apps and a single deliberate sharing gesture',async()=>{
 const browser=await engine.launch({...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(4500);
  let requests=0;
  await page.route('**/*',route=>{
   if(route.request().url()==='https://company.test/assets/wow-furniture-logo.svg')return route.fulfill({path:local('assets/wow-furniture-logo.svg')});
   if(route.request().isNavigationRequest())return route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><main class="wf-accounts"></main>'});
   requests++;return route.abort();
  });
  await page.goto('https://company.test/');
  for(const file of ['ui-identity.css','accounts-settings.css','chat/team-card.css'])await page.addStyleTag({path:local(file)});
  const fonts=fs.readFileSync(local('chat/brand.css'),'utf8').split('html[data-wf-chat-app]')[0].replace(/\.\/fonts\/([\w.]+)/g,(_,file)=>'data:font/woff2;base64,'+fs.readFileSync(local('chat/fonts/'+file)).toString('base64'));
  await page.addStyleTag({content:fonts});
  for(const file of ['vendor/zxing-browser.min.js','owner-invite.js','company-join.js'])await page.addScriptTag({path:local(file)});
  await page.evaluate(()=>{
   window.WFAndroidEdition={management:true};
   const main=document.querySelector('main'),member={name:'ليان أحمد',username:'layan',id:crypto.randomUUID(),role:'sales',status:'active',permissions:['read']};
   window.state={authenticated:true,workspaceId:crypto.randomUUID(),currentAccount:{id:crypto.randomUUID(),role:'owner',status:'active'},accounts:[member]};
   const tokenHash='ab'.repeat(32);
   window.fixture={workspaceId:state.workspaceId,companyName:'WOW Furniture',tokenHash,apps:['chat','accounting','showroom']};
   window.expected='https://apps.wowfurniture.com.tr/team/#'+tokenHash;
   window.shares=[];window.MarkDeviceFiles={postMessage:data=>shares.push(JSON.parse(data))};
   window.listeners=new Set();window.attempts=0;
   const client={getSnapshot:()=>state,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);},
    async issueTeamPairing(id){attempts++;if(id!==member.id)throw Error();if(window.rejectCode)throw Object.assign(Error('private details'),{code:window.rejectCode});if(window.slow)await new Promise(r=>window.done=r);return fixture;}};
   window.mount=(lang='ar',issueNow=false)=>{
    main.replaceChildren();document.documentElement.dir=lang==='ar'?'rtl':'ltr';member.name=lang==='ar'?'ليان أحمد':'Layan Ahmed';
    WFCompanyJoin.mountPairing({container:main,client,account:member,lang,issueNow});
   };
   mount();
  });
  const issue=page.locator('.wf-team-issue'),code=page.locator('.wf-team-qr svg'),actions=page.locator('.wf-team-actions button');
  const message=page.locator('.wf-team-card [role=status]');
  assert.match(await message.innerText(),/ثبّت/);
  assert.equal(await code.count(),0);await issue.tap();await code.waitFor();
  await page.locator('img.wf-team-logo').evaluate(logo=>logo.decode());
  assert(await code.evaluate(async svg=>{
   const image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));await image.decode();
   const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
   const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0);
   return new ZXingBrowser.BrowserQRCodeReader(new Map([[1,true]])).decodeFromCanvas(canvas).getText()===expected;
  }));
  assert(await page.evaluate(()=>!document.body.innerHTML.includes(expected)&&!document.body.innerText.includes('Mark')));
  await actions.first().evaluate(b=>b.click());assert.equal(await page.evaluate(()=>shares.length),0);
  await actions.first().tap();
  assert(await page.evaluate(()=>shares.length===1&&shares[0].action==='text'&&[expected,'ليان أحمد','@layan','WOW Furniture','المحاسبة','المعرض','الدردشة'].every(s=>shares[0].text.includes(s))));
  assert(await page.evaluate(()=>['رمز واحد','دقيقتين','الهاتف نفسه','10 دقائق','خاص','أندرويد'].every(s=>shares[0].text.includes(s))&&shares[0].text.endsWith(expected)));
  assert.equal(await actions.count(),3);
  const save=actions.nth(1);
  await save.evaluate(b=>b.click());assert.equal(await page.evaluate(()=>shares.length),1);
  await save.tap();await page.waitForFunction(()=>shares.length===2);
  assert(await page.evaluate(async()=>{
   const {action,name,type,bytes}=shares.pop();
   if(action!=='save'||name!=='WOW-Team-QR.png'||type!=='image/png')return false;
   const image=new Image();image.src='data:image/png;base64,'+bytes;await image.decode();
   const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
   canvas.getContext('2d').drawImage(image,0,0);
   return new ZXingBrowser.BrowserQRCodeReader().decodeFromCanvas(canvas).getText()===expected;
  }));
  await page.evaluate(()=>document.fonts.ready);
  for(const [width,height,lang,theme] of [[390,844,'ar','light'],[320,568,'fr','dark'],[768,1024,'tr','light'],[1280,800,'en','dark'],[390,844,'ru','dark']]){
   await page.setViewportSize({width,height});await page.evaluate(([lang,theme])=>{document.documentElement.dataset.theme=theme;mount(lang,true);},[lang,theme]);
   await code.waitFor();
   assert.equal(await code.getAttribute('role'),'img');
   assert.ok(await code.getAttribute('aria-label'));
   const steps=await page.locator('.wf-team-body p').innerText();
   assert.match(steps,/10/);
   assert.match(steps,lang==='ar'?/دقيقتين/:/2/);
   assert.equal(await page.locator('.wf-team-apps').getAttribute('role'),'group');
   assert.ok(await page.locator('.wf-team-apps').getAttribute('aria-label'));
   assert.match(await page.locator('.wf-team-body time').innerText(),/^[012]:[0-5][0-9]$/);
   assert.equal(await page.locator('.wf-team-apps svg[aria-hidden=true]').count(),3);
   // Decode actual rendered pixels including the surrounding scan frame, not just the source SVG.
   const pixels=await page.locator('.wf-team-qr').screenshot({animations:'disabled'});
   const decoded=await page.evaluate(async b64=>{
    const image=new Image();image.src='data:image/png;base64,'+b64;await image.decode();
    const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
    canvas.getContext('2d').drawImage(image,0,0);
    return new ZXingBrowser.BrowserQRCodeReader().decodeFromCanvas(canvas).getText()===expected;
   },pixels.toString('base64'));
   assert.equal(decoded,true,lang+' visible QR');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.wf-team-qr svg').clientWidth>=180&&
    [...document.querySelectorAll('.wf-team-actions button')].every(b=>b.offsetHeight>=44&&getComputedStyle(b).transitionDuration==='0s')));
   if(process.env.CHAT_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'team-'+(engine===chromium?'':'webkit-')+lang+'.png'),fullPage:true});
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.evaluate(()=>{mount('en',true);});
  await code.waitFor();
  assert(await code.evaluate(el=>!el.getAnimations({subtree:true}).length&&getComputedStyle(el).transform==='none'));
  await page.evaluate(()=>{document.documentElement.dataset.wfMotion='reduced';mount('en',true);});
  await code.waitFor();
  assert(await actions.first().evaluate(b=>getComputedStyle(b).transitionDuration==='0s'));
  await page.evaluate(()=>{state.accounts[0].permissions=[];listeners.forEach(fn=>fn());});
  assert.equal(await code.count(),0);
  await page.evaluate(()=>{slow=true;mount('en',true);state.authGeneration=2;listeners.forEach(fn=>fn());slow=false;done();});
  assert.equal(await actions.count(),0);
  const expectedErrors={APP_ACCESS_DENIED:'access',DEVICE_SINGLE_ONLY:'one device',DEVICE_LIMIT_REACHED:'limit',DEVICE_BLOCKED:'blocked',
   OWNER_REQUIRED:'Only the company owner',SESSION_REVOKED:'owner session ended',EMPLOYEE_DEVICE_BLOCKED:'View linked device',
   EMPLOYEE_INACTIVE:'inactive',EMPLOYEE_EXPIRED:'expiry date',EMPLOYEE_AUTH_UNAVAILABLE:'verified',MANAGEMENT_APP_REQUIRED:'Management app',
   AUTH_REQUIRED:'owner',ACCESS_DENIED:'employee status',SUBSCRIPTION_EXPIRED:'expired',RATE_LIMITED:'Wait',TEAM_BUSY:'in progress',
   CONFLICT:'pairing',SERVICE_UNAVAILABLE:'later',NETWORK:'before confirmation',UNKNOWN:'Check your connection'};
  const errors=await page.evaluate(async list=>{
   const result={};
   for(const code of list){
    window.rejectCode=code;mount('en',true);await Promise.resolve();
    result[code]=document.querySelector('.wf-team-card [role=status]').textContent;
    if(document.querySelector('.wf-team-issue').disabled||document.querySelector('.wf-team-qr'))throw Error('bad recovery');
   }
   delete window.rejectCode;
   return result;
  },Object.keys(expectedErrors));
  for(const [code,part] of Object.entries(expectedErrors)){
   assert.ok(errors[code].includes(part),code);assert.ok(!errors[code].includes('private details'));
  }
  const before=await page.evaluate(()=>{window.WFAccountAccess={isRevalidating:()=>true};mount('en',true);return attempts;});
  assert.match(await message.innerText(),/Checking the owner session/);
  await page.evaluate(()=>{delete window.WFAccountAccess;});
  await page.context().setOffline(true);
  await issue.tap();assert.match(await message.innerText(),/Offline/);
  await page.context().setOffline(false);
  assert.equal(await page.evaluate(()=>attempts),before);
  await page.evaluate(()=>{slow=true;});
  await issue.press('Enter');assert.equal(await issue.getAttribute('aria-busy'),'true');
  assert.equal(await issue.isDisabled(),true);
  await page.evaluate(()=>{mount('en',true);});
  assert.match(await message.innerText(),/in progress/);
  await issue.tap();
  await page.evaluate(()=>{slow=false;done();});
  assert.equal(await page.evaluate(()=>attempts),before+1);assert.equal(await code.count(),0);
  await issue.tap();await code.waitFor();
  assert.equal(await page.evaluate(()=>attempts),before+2);
  for(const [width,lang,theme] of [[320,'ar','dark'],[390,'fr','light'],[768,'ru','dark'],[1024,'tr','light'],[1280,'en','dark']]){
   await page.setViewportSize({width,height:720});
   await page.evaluate(([lang,theme])=>{document.documentElement.dataset.theme=theme;window.rejectCode='EMPLOYEE_DEVICE_BLOCKED';mount(lang,true);},[lang,theme]);
   assert.match(await message.innerText(),({ar:/محظور/,fr:/bloqué/,ru:/заблокировано/,tr:/engelli/,en:/blocked/})[lang]);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&!document.body.innerText.includes('private details')));
  }
  await page.evaluate(()=>{delete window.rejectCode;});
  await page.evaluate(()=>{fixture.apps=['unknown'];mount('en',true);});
  assert.equal(await code.count(),0);
  await page.evaluate(()=>{delete window.MarkDeviceFiles;fixture.apps=['chat'];Object.defineProperty(navigator,'share',{configurable:true,value:async data=>shares.push(data)});mount('en',true);});
  const png=page.waitForEvent('download');await save.tap();assert.equal((await png).suggestedFilename(),'WOW-Team-QR.png');
  await actions.first().press('Enter');assert(await page.evaluate(()=>shares.length===2&&shares[1].text.endsWith(expected)&&!shares[1].text.includes('Showroom')));
  assert.ok(await page.evaluate(()=>shares[1].text.includes('2 minutes')&&!shares[1].text.includes('10 minutes')));
  assert.doesNotMatch(await page.locator('.wf-team-body p').innerText(),/10 minutes/);
  await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:async data=>window.copied=data}});});
  await actions.last().tap();assert(await page.evaluate(()=>copied===expected));
  await page.evaluate(()=>{Object.defineProperty(navigator,'share',{configurable:true,value:undefined});mount('en',true);});
  const download=page.waitForEvent('download');await actions.first().tap();assert.equal((await download).suggestedFilename(),'WOW.txt');
  await page.evaluate(()=>{const now=Date.now();Date.now=()=>now+121000;});
  await actions.last().tap();assert.equal(await code.count(),0);assert(await issue.isVisible());
  assert.match(await message.innerText(),/new code/);
  await page.evaluate(()=>{document.querySelector('main').replaceChildren();});
  assert.equal(await page.evaluate(()=>listeners.size),0);
  assert.equal(requests,0);
 }finally{await browser.close();}
});


for(const engine of [chromium,webkit])test(engine.name()+' employee iPhone QR opens the chosen standalone entry once and rejects stale identity',async t=>{
 const browser=await engine.launch();
 t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2,serviceWorkers:'block'});
 const page=await context.newPage();
 page.setDefaultTimeout(6000);
 const bootstrap=fs.readFileSync(local('index.html'),'utf8').match(/<script id="wf-owner-activation-bootstrap">[\s\S]*?<\/script>/)[0];
 const origin='https://company.test';
 await page.context().route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin!==origin)return route.abort();
  if(u.pathname==='/assets/wow-furniture-logo.svg')return route.fulfill({path:local('assets/wow-furniture-logo.svg')});
  if(!route.request().isNavigationRequest())return route.abort();
  return route.fulfill({contentType:'text/html',body:u.pathname==='/'?'<meta name="viewport" content="width=device-width"><main></main>':bootstrap});
 });
 await page.goto(origin+'/');
 for(const file of ['ui-identity.css','accounts-settings.css','chat/team-card.css'])await page.addStyleTag({path:local(file)});
 for(const file of ['vendor/zxing-browser.min.js','owner-invite.js','company-join.js'])await page.addScriptTag({path:local(file)});
 await page.evaluate(()=>{
  const employee={id:crypto.randomUUID(),name:'موظف تجريبي',username:'staff_test',status:'active',role:'sales',sessionVersion:1};
  const owner={id:crypto.randomUUID(),role:'owner',status:'active'};
  const state={authenticated:true,workspaceId:crypto.randomUUID(),currentAccount:owner,accounts:[employee],allowedApps:['management','chat','showroom','accounting']};
  window.WFAndroidEdition={management:true};
  window.WFAccountAccess={employeeCanOpen:(id,app)=>id===employee.id&&state.allowedApps.includes(app)};
  window.issued=0;
  const client={getSnapshot:()=>state,issueTeamPairing:()=>{throw Error('Wrong platform');},
   async request(action,data,options){
    if(action!=='device.issuePairing'||data.accountId!==employee.id)throw Error('Wrong employee');
    options.assertAuthorized();issued++;
    const proof={workspaceId:state.workspaceId,userId:window.wrong?owner.id:employee.id,tokenHash:String(issued).repeat(64)};
    const encoded=btoa(JSON.stringify(proof)).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
    window.proof=proof;
    return {url:location.origin+'/?wf-cloud=employee&workspace='+state.workspaceId+'#wf-device-pair='+encoded};
   }};
  window.limit=()=>{state.allowedApps=['management'];dispatchEvent(new Event('wf-account-access-change'));};
  WFCompanyJoin.mountPairing({container:document.querySelector('main'),client,account:employee,lang:'ar'});
 });
 const iphone=page.locator('.wf-team-iphone'),qr=page.locator('.wf-team-qr');
 for(const [i,app] of ['chat','showroom','accounting'].entries()){
  await iphone.tap();
  assert.equal(await page.evaluate(()=>issued),i);
  await page.locator('[data-iphone-app='+app+']').tap();
  await qr.locator('svg').waitFor();
  assert.match(await page.locator('.wf-team-steps').innerText(),/Safari/);
  const pixels=await qr.screenshot({animations:'disabled'});
  const decoded=await page.evaluate(async b64=>{
   const image=new Image();image.src='data:image/png;base64,'+b64;await image.decode();
   const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
   canvas.getContext('2d').drawImage(image,0,0);
   // The screenshot contains only the QR and its plain white quiet zone.
   // Use ZXing's pure-barcode sampling so random data cannot mimic a finder.
   return new ZXingBrowser.BrowserQRCodeReader(new Map([[1,true]])).decodeFromCanvas(canvas).getText();
  },pixels.toString('base64'));
  const url=new URL(decoded);
  assert.equal(url.origin,origin);assert.equal(url.pathname,'/'+app+'/');
  const target=await page.context().newPage();
  await target.goto(decoded);
  assert.equal(new URL(target.url()).hash,'');
  assert.deepEqual(await target.evaluate(()=>[wfTakeOwnerActivation(),wfTakeOwnerActivation()]),[{paired:true,...await page.evaluate(()=>proof)},null]);
  await target.close();
  if(process.env.CHAT_SCREENSHOT_DIR&&app==='showroom')await page.screenshot({path:path.join(process.env.CHAT_SCREENSHOT_DIR,'iphone-'+engine.name()+'.png'),fullPage:true,scale:'css'});
 }
 await page.evaluate(()=>{window.wrong=true;});
 await iphone.tap();await page.locator('[data-iphone-app=chat]').tap();
 await page.waitForFunction(()=>issued===4&&!document.querySelector('.wf-team-iphone').disabled);
 assert.equal(await qr.count(),0);
 await page.evaluate(()=>limit());
 assert.equal(await iphone.count(),0);
});
