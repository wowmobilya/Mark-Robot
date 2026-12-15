'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto'),path=require('node:path');
const playwright=require('playwright');

test('founder home opens the Quran and lesson controls without transferring Mark access',async t=>{
  const engine=process.env.BROWSER_ENGINE||'chromium';
  const browser=await playwright[engine].launch(engine==='chromium'?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:320,height:760},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  context.setDefaultTimeout(6000);
  const page=await context.newPage(),origin='https://admin.fixture.test',base='https://wowmobilya.github.io/al-quran-al-karim/';
  const workspace=randomUUID(),outbound=[],errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const files=new Set(['platform/index.html','platform/dashboard.js','platform/dashboard.css','platform/admin-shell.js',
    'platform/preferences.js','platform/home-command-center.css','ui-motion.css','ui-identity.css','ui-navigation-motion.js']);
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.href.startsWith(base)){
      outbound.push(req);
      return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Fixture</title>'});
    }
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',
      body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({workspaceId:workspace,publishableKey:'fixture',endpoint:origin+'/api'})});
    if(url.pathname==='/api'){
      switch(req.postDataJSON().action){
        case 'auth.signIn':return route.fulfill({json:{ok:true,workspaceId:workspace,identity:{currentAccount:{id:randomUUID(),status:'active',sessionVersion:1}},
          session:{access_token:'fixture-access',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600}}});
        case 'platform.company.list':return route.fulfill({json:{ok:true,total:0,companies:[]}});
        default:return route.fulfill({json:{ok:true,cases:[],unreadCases:0}});
      }
    }
    const file=url.pathname==='/platform/'?'platform/index.html':url.pathname.slice(1);
    return files.has(file)?route.fulfill({path:path.join(__dirname,'..',file)}):route.abort();
  });
  await page.goto(origin+'/platform/#home');
  const card=page.locator('.platform-quran-program'),lang=page.locator('#lang');
  await lang.selectOption('en',{force:true});
  await page.getByLabel('Founder username').fill('fixture.admin');
  assert.equal(await card.count(),0);
  await page.getByLabel('Password',{exact:true}).fill('fixture-admin-only');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await card.waitFor();
  for(const [code,title,width] of [['en','Quran program',1366],['tr','Kur’an programı',768],['fr','Programme du Coran',390],['ru','Программа Корана',320],['ar','برنامج القرآن',320]]){
    await page.setViewportSize({width,height:760});
    await lang.selectOption(code,{force:true});
    await card.getByRole('heading',{name:title,exact:true}).waitFor();
    if(width>=768){
      const tops=await card.locator('.platform-quran-actions a').evaluateAll(links=>links.map(a=>a.getBoundingClientRect().top));
      assert.equal(tops[0],tops[1]);
    }
    assert.ok(await card.evaluate(node=>node.scrollWidth<=node.clientWidth&&[...node.querySelectorAll('a')].every(a=>{
      const r=a.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth;
    })),code);
  }
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  const dock=page.locator('.platform-section-menu');
  for(const id of ['companies','home','companies','home'])await dock.locator('a[href="#'+id+'"]').tap();
  await card.waitFor();
  assert.equal(outbound.length,0);
  for(const [name,destination] of [['إدارة الحلقة',base+'live/quran.html'],['فتح المصحف',base]]){
    const link=card.getByRole('link',{name:new RegExp(name)});
    const opening=context.waitForEvent('page');
    if(destination===base){await link.focus();await link.press('Enter');}else await link.tap();
    const popup=await opening;
    await popup.waitForURL(destination);
    assert.equal(await popup.evaluate(()=>window.opener===null&&document.referrer===''),true);
    await popup.close();
  }
  assert.equal(outbound.length,2);
  for(const req of outbound){
    assert.equal(req.method(),'GET');
    assert.equal(req.headers().authorization,undefined);
    assert.equal(req.headers().referer,undefined);
    assert.equal(req.postData(),null);
  }
  await page.evaluate(()=>{window.WFPlatformLogout();});
  await page.locator('.platform-signout-dialog button[value=confirm]').click();
  await page.locator('.platform-login').waitFor();
  assert.equal(await card.count(),0);
  assert.deepEqual(errors,[]);
});
