'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const seen=require('./fixtures/seen-shell-prompts.cjs');

const root=path.resolve(__dirname,'..'),origin='https://markrobot.wowfurniture.com.tr';
const workspaceId='60000000-0000-4000-8000-000000000068';
const android='Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/133.0 Mobile Safari/537.36';
const englishBrand={chat:'WOW CHAT',management:'WOW Management',mark:'Mark Robot',
  accounting:'WOW Accounting',showroom:'WOW Sales',full:'WOW Full'};
const entries=[
  ['chat','/chat/'],
  ['management','/','MarkRobotAndroid/1.0.0 WowManagementAndroid/1'],
  ['mark','/?wf-cloud=employee&workspace='+workspaceId],
  ['accounting','/accounting/','MarkBusiness/1.1 AndroidBusiness/1'],
  ['showroom','/showroom/','MarkBusiness/1.1 AndroidBusiness/1'],
  ['full','/','MarkRobotAndroid/1.0.0 WowFullAndroid/1']
];

// Exercise the actual app loaders and shared document, never a live account.
async function localShell(route){
  const request=route.request(),url=new URL(request.url());
  if(url.origin!==origin)return route.abort();
  if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({
    contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({
      enabled:true,productionOrigin:origin,endpoint:origin+'/fixture',publishableKey:'test',workspaceId
    })
  });
  if(url.pathname==='/fixture')return route.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:false}});
  const file=path.resolve(root,'.'+url.pathname.replace(/\/$/,'/index.html'));
  if(request.method()!=='GET'||!file.startsWith(root+path.sep))return route.abort();
  try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
}

async function checkLayout(page,face,width,height,keyboard,compact){
  await page.setViewportSize({width,height});
  const gate=page.locator('#wfAccountLock');
  await page.waitForFunction(({width,height,keyboard})=>{
    const gate=document.querySelector('#wfAccountLock');
    return gate.style.getPropertyValue('--entry-vh')===height+'px'&&
      gate.style.getPropertyValue('--entry-vw')===width+'px'&&gate.dataset.entryKeyboard===String(keyboard);
  },{width,height,keyboard});
  const location=compact?'.wf-account-login-header':'.wf-login-hero';
  assert.equal(await gate.locator('.wf-login-face').count(),1);
  assert.ok(await gate.locator(location+'>.wf-login-face').evaluateAll((nodes,original)=>nodes[0]===original,face),
    'Keep the same face in '+location+' at '+width+'×'+height);
  const problems=await gate.evaluate(async lock=>{
    await document.fonts.ready;
    // WebKit can finish viewport reflow one frame after the resize handler.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const issues=[];
    if(lock.scrollWidth>lock.clientWidth+1)issues.push('Horizontal overflow');
    const form=lock.querySelector('#wfAccountLoginForm');
    for(const field of form.querySelectorAll('.wf-login-field-group')){
      if(field.clientWidth<form.clientWidth-1)issues.push('Narrow portrait credential field');
    }
    for(const selector of ['.wf-login-face','#wfAccountLoginTitle','#wfAccountLanguage','#wfAccountLoginUsername',
      '#wfAccountLoginPassword','#wfAccountLoginForm .wf-login-visibility','.wf-account-login-submit']){
      const node=lock.querySelector(selector),r=node.getBoundingClientRect();
      const control=node.matches('input,button');
      if(r.width<(control?44:1)||r.height<(control?44:1)||r.left< -1||r.top< -1||r.right>innerWidth+1||r.bottom>innerHeight+1||
        (control&&!node.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))))issues.push([selector,r.toJSON()]);
    }
    return issues;
  });
  assert.deepEqual(problems,[],width+'×'+height+' '+JSON.stringify(problems));
}

for(const engine of [chromium,webkit])test(engine.name()+' shared touch login',async t=>{
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  for(const [app,route,edition] of entries)await t.test(app,async t=>{
    const page=await browser.newPage({
      viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ar',reducedMotion:'reduce',
      userAgent:edition?android+' '+edition:undefined,colorScheme:engine===webkit?'dark':'light',serviceWorkers:'block'
    });
    t.after(()=>page.close());
    page.setDefaultTimeout(10000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await seen(page);
    await page.route('**/*',localShell);
    await page.goto(origin+route,{waitUntil:'domcontentloaded'});
    const user=page.locator('#wfAccountLoginUsername'),password=page.locator('#wfAccountLoginPassword');
    await user.waitFor();
    await page.locator('#wfStartupCover').waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>window.WFMarkChatApp?'chat':
      document.documentElement.dataset.wowEdition||window.WFWorkspaceUI),app);
    assert.equal(await page.evaluate(()=>document.activeElement.matches('input,textarea')),false);
    const face=await page.locator('#wfAccountLock .wf-login-face').elementHandle();
    if(['management','accounting','showroom','chat'].includes(app)){
      // A tablet may change orientation while a form is partly filled.
      await checkLayout(page,face,768,1024,false,false);
      const nameBox=await user.boundingBox();
      assert.ok(nameBox.width>=445&&nameBox.height>=52,app+' tablet field '+JSON.stringify(nameBox));
      await user.fill('qa_tablet');
      await user.evaluate(node=>node.blur());
      await checkLayout(page,face,1180,820,false,false);
      assert.equal(await user.inputValue(),'qa_tablet');
      await user.fill('');
      await user.evaluate(node=>node.blur());
    }
    await checkLayout(page,face,390,844,false,false);
    await page.locator('#wfAccountLoginForm [type=submit]').tap();
    await page.locator('#wfAccountLoginStatus:not(:empty)').waitFor();
    assert.equal(await user.getAttribute('aria-invalid'),'true');
    assert.equal(await user.evaluate(node=>node===document.activeElement),false);
    await user.fill('fixture_name');
    await user.press('Enter');
    assert.ok(await password.evaluate(node=>node===document.activeElement));
    await password.fill('fixture-only');
    for(const lang of ['en','ar']){
      await page.locator('#wfAccountLanguage').tap();
      await page.locator('#wfAccountLanguageDialog [data-lang="'+lang+'"]').tap();
      assert.equal(await page.locator('#wfAccountLock').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
      assert.equal(await page.locator('html').getAttribute('lang'),lang);
      if(lang==='en')assert.equal(await page.locator('.wf-login-brand-name').textContent(),englishBrand[app]);
      await checkLayout(page,face,320,520,false,true);
      // Simulate a software keyboard by shrinking the visible area with a focused field.
      await password.tap();
      await checkLayout(page,face,360,420,true,true);
      assert.ok(await password.evaluate(node=>node===document.activeElement));
      await checkLayout(page,face,390,844,false,false);
      assert.equal(await user.inputValue(),'fixture_name');
      assert.equal(await password.inputValue(),'fixture-only');
      assert.equal(await password.getAttribute('type'),'password');
    }
    await password.blur();
    await page.locator('#wowEntryOptions').tap();
    const join=page.locator('#wfEntrySheet-companyQr');
    await join.waitFor();
    assert.equal(await page.locator('#wfAccountLock [data-wf-app-permissions]').count(),0);
    await join.locator('.wf-entry-sheet-close').tap();
    await user.waitFor();
    assert.equal(await user.inputValue(),'fixture_name');
    assert.deepEqual(errors,[]);
  });
});
