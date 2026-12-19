'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const base=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png'};
// Full Chromium's PWA domain creates real profile installations and launches them by
// their saved manifest IDs. The lightweight headless shell only exposes parsed metadata.
async function verifyInstalledLaunches(origin,admin,headed){
  const os=require('node:os'),profile=fs.mkdtempSync(path.join(os.tmpdir(),'wf-pwa-'));
  let context;
  async function start(){
    context=await chromium.launchPersistentContext(profile,{headless:!headed,channel:'chromium',
      executablePath:process.env.CHROMIUM_PATH||undefined});
    await context.route('https://**/*',route=>route.abort());
    return context.browser().newBrowserCDPSession();
  }
  const ids=[origin+'/',admin,origin+'/chat/'];
  try{
    let browser=await start();
    for(const id of ids){
      const page=await context.newPage();
      try{
        await page.goto(id,{waitUntil:'domcontentloaded'});
        if(id===origin+'/chat/')await page.waitForFunction(()=>window.WFMarkChatApp===true&&document.documentElement.hasAttribute('data-wf-chat-app')&&document.querySelector('#mainContent'));
        await page.evaluate(()=>navigator.serviceWorker.ready);
        await page.waitForFunction(worker=>navigator.serviceWorker.controller?.scriptURL===worker,id===admin?origin+'/platform/sw.js':origin+'/sw.js');
        const pageCdp=await context.newCDPSession(page),manifest=await pageCdp.send('Page.getAppManifest');
        assert.deepEqual(manifest.errors,[]);
        assert.equal(manifest.manifest.id,id);assert.equal(manifest.manifest.startUrl,id);assert.equal(manifest.manifest.scope,id);
        assert.deepEqual((await pageCdp.send('Page.getInstallabilityErrors')).installabilityErrors,[]);
        // Without an install URL, the page-target command installs this checked
        // document instead of starting a second hidden chat bootstrap.
        await pageCdp.send('PWA.install',{manifestId:id});
        // Persist the same standalone preference as an accepted app installation.
        await browser.send('PWA.changeAppUserSettings',{manifestId:id,displayMode:'standalone'});
      }finally{await page.close();}
    }
    await context.close();context=null;browser=await start();
    for(const id of ids){
      const ready=context.waitForEvent('page');
      await browser.send('PWA.launch',{manifestId:id});
      const page=await ready;await page.waitForURL(url=>url.origin+url.pathname===id&&!url.search,{waitUntil:'domcontentloaded'});
      const isAdmin=id===admin,isChat=id===origin+'/chat/';
      if(isChat)await page.waitForFunction(()=>window.WFMarkChatApp===true&&document.querySelector('#mainContent'));
      assert.equal(await page.locator(isAdmin?'#installPlatform':'#mainContent').count(),1);
      assert.equal(await page.locator(isAdmin?'#mainContent':'#installPlatform').count(),0);
      assert(await page.evaluate(()=>matchMedia('(display-mode: standalone)').matches));
      await page.reload({waitUntil:'domcontentloaded'});
      assert.equal(page.url().split('#')[0],id);
      if(isChat){await page.waitForFunction(()=>document.documentElement.hasAttribute('data-wf-chat-app'));assert.equal(await page.locator('#page-dashboard').isVisible(),false);}
      assert.equal(await page.locator(isAdmin?'#installPlatform':'#mainContent').count(),1);
      await page.close();
    }
    for(const id of ids)await browser.send('PWA.uninstall',{manifestId:id});
  }finally{await context?.close();fs.rmSync(profile,{recursive:true,force:true});}
}
test('Mark Robot, Mark Admin and WOW CHAT have separate native identities and offline launch routes',async t=>{
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    const pathname=decodeURIComponent(url.pathname.replace(/\/$/,'/index.html'));
    if(pathname.endsWith('/wow-cloud-config.js')){
      res.writeHead(200,{'Content-Type':'application/javascript'});
      return res.end("window.WOW_CLOUD_CONFIG={enabled:true,endpoint:location.origin+'/fixture',publishableKey:'fixture'}");
    }
    const file=path.resolve(base,'.'+pathname);
    if(!file.startsWith(base+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end();
    res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const context=await chromium.launchPersistentContext('',{executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,viewport:{width:360,height:780},locale:'en'});
  try{
    const origin='http://127.0.0.1:'+server.address().port,admin=origin+'/platform/';

    const page=await context.newPage();await page.goto(admin);await page.evaluate(()=>navigator.serviceWorker.ready);
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/platform/sw.js'));
    const cdp=await context.newCDPSession(page);
    const manifest=await cdp.send('Page.getAppManifest');assert.deepEqual(manifest.errors,[]);
    const config=JSON.parse(manifest.data);
    assert.equal(config.name,'إدارة مارك');assert.equal(config.short_name,'إدارة مارك');
    for(const [locale,name] of Object.entries({ar:'إدارة مارك',en:'Mark Admin',tr:'Mark Yönetimi',fr:'Administration Mark',ru:'Администрирование Марк'})){
      assert.equal(config.name_localized[locale].value,name);assert.equal(config.short_name_localized[locale].value,name);
    }
    // Chromium resolves manifest IDs against the origin, independently of the manifest URL.
    assert.equal(manifest.manifest.id,admin);assert.equal(manifest.manifest.startUrl,admin);assert.equal(manifest.manifest.scope,admin);
    const check=await cdp.send('Page.getInstallabilityErrors');assert.deepEqual(check.installabilityErrors,[]);
    for(const icon of config.icons){const image=await page.request.get(new URL(icon.src,manifest.url).href);assert.equal(image.status(),200);assert.equal((await image.body()).readUInt32BE(16),Number(icon.sizes.split('x')[0]));}
    await page.evaluate(()=>WFPlatformPreferences.openLanguageDialog());await page.locator('[data-lang-choice="en"]').click();assert.equal(await page.locator('#backToWow').count(),0);
    assert.equal(await page.locator('#installPlatform').isVisible(),false);
    assert.equal(await page.locator('meta[name=apple-mobile-web-app-title]').getAttribute('content'),'Mark Admin');
    if(process.env.WF_BRAND_SCREENSHOTS){
      fs.mkdirSync(process.env.WF_BRAND_SCREENSHOTS,{recursive:true});await page.bringToFront();
      await page.locator('input[type=password]').waitFor();await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:path.join(process.env.WF_BRAND_SCREENSHOTS,'mark-admin.png')});
    }
    const desktop=process.env.WF_DESKTOP_APP_TEST==='1';
    const standalone=await chromium.launchPersistentContext('',{
      executablePath:process.env.CHROMIUM_PATH||undefined,headless:!desktop,
      ignoreDefaultArgs:desktop?['about:blank']:undefined,args:['--app='+admin]
    });
    try{
      const app=standalone.pages().find(page=>page.url()===admin)||standalone.pages()[0];
      // The standalone headless shell lacks desktop app windows. Full Chrome
      // still exercises the real --app launch. Local shell runs also exercise the iOS launch signal. CI requires the actual --app launch.
      const shell=(await cdp.send('Browser.getVersion')).product.startsWith('HeadlessChrome/');
      if(!desktop&&process.env.CI!=='true'&&shell&&app.url()==='about:blank'){
        t.diagnostic('Headless shell: exercising the iOS standalone launch signal on the real admin document.');
        await standalone.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
        await app.goto(admin);
      }else await app.waitForURL(admin);
      await app.waitForFunction(()=>(navigator.standalone===true||matchMedia('(display-mode: standalone)').matches)&&document.querySelector('#installPlatform')?.hidden);
      assert.equal(await app.locator('#installPlatform').isVisible(),false);
      assert.equal(await app.locator('input[type=password]').isVisible(),true);
      assert.equal(await app.locator('#backToWow').count(),0);
    }finally{await standalone.close();}
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(await page.evaluate(()=>caches.keys()),[]);
    await page.evaluate(()=>WFPlatformPreferences.openLanguageDialog());await page.locator('[data-lang-choice="tr"]').click();
    await page.evaluate(()=>WFPlatformPreferences.setTheme('dark'));
    await context.setOffline(true);await page.reload();
    assert.equal(await page.locator('html').getAttribute('lang'),'tr');
    assert.equal(await page.locator('html').evaluate(node=>node.style.colorScheme),'dark');
    assert.match(await page.locator('main').innerText(),/internet/i);assert.equal(await page.locator('input').count(),0);
    assert.equal(await page.locator('a[href="../"]').count(),0);
    await assert.rejects(()=>page.goto(admin+'?setup=test',{timeout:5000}));
    await context.setOffline(false);
    const chat=origin+'/chat/',first=await context.newPage();await first.goto(chat);await first.waitForFunction(()=>document.documentElement.hasAttribute('data-wf-chat-app')&&!!document.getElementById('mainContent'));
    const chatManifest=await (await context.newCDPSession(first)).send('Page.getAppManifest');
    assert.equal(JSON.parse(chatManifest.data).name,'WOW CHAT');
    await first.waitForFunction(()=>window.WFMarkChatInstall && document.readyState!=='loading');
    assert.equal(await first.evaluate(()=>document.documentElement.lang), 'tr');
    const chatLang=await first.evaluate(()=>document.documentElement.lang.split('-')[0]);
    const localized=JSON.parse(chatManifest.data).name_localized[chatLang].value;
    assert.equal(await first.title(),localized);
    assert.equal(await first.locator('meta[name=apple-mobile-web-app-title]').getAttribute('content'),localized);
    assert.deepEqual(chatManifest.errors,[]);assert.equal(chatManifest.manifest.id,chat);assert.equal(chatManifest.manifest.startUrl,chat);assert.equal(chatManifest.manifest.scope,chat);
    assert.equal(await first.locator('iframe[src="/"]').count(),0);assert.equal(await first.locator('#page-dashboard').isVisible(),false);
    // Fail promptly on a missed registration rather than stalling the whole fixture job.
    await first.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration('/')),{},{timeout:30000});
    await first.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:90000});
    await first.close();await context.setOffline(true);
    const offline=await context.newPage(),start=performance.now();await offline.goto(chat,{waitUntil:'domcontentloaded'});await offline.waitForFunction(()=>document.documentElement.hasAttribute('data-wf-chat-app')&&!!document.getElementById('page-chat'));
    t.diagnostic('Controlled offline new tab to parsed chat shell on loopback: '+Math.round(performance.now()-start)+' ms');
    await offline.evaluate(()=>window.showPage('dashboard'));assert.equal(await offline.locator('#page-dashboard').isVisible(),false);
    assert.equal(new URL(offline.url()).pathname,'/chat/');await offline.reload({waitUntil:'domcontentloaded'});assert.equal(new URL(offline.url()).pathname,'/chat/');
    assert.match(await offline.locator('link[rel=manifest]').getAttribute('href'),/chat\/manifest/);await offline.close();await context.setOffline(false);
    const userPage=await context.newPage();await userPage.goto(origin+'/',{waitUntil:'domcontentloaded'});
    const userCdp=await context.newCDPSession(userPage);
    const userManifest=await userCdp.send('Page.getAppManifest');
    assert.deepEqual(userManifest.errors,[]);assert.equal(userManifest.manifest.id,origin+'/');
    assert.equal(userManifest.manifest.startUrl,origin+'/');assert.equal(userManifest.manifest.scope,origin+'/');
    assert.equal(new Set([userManifest.manifest.id,manifest.manifest.id,chatManifest.manifest.id]).size,3);
    if(process.env.WF_BRAND_SCREENSHOTS){
      await userPage.bringToFront();await userPage.locator('#wfAccountLock:visible, #page-dashboard:visible').first().waitFor();
      await userPage.evaluate(()=>document.fonts.ready);
      await userPage.screenshot({path:path.join(process.env.WF_BRAND_SCREENSHOTS,'mark-robot.png')});
    }
    const brands=await userPage.evaluate(()=>{
      S.settings.companyName='WOW Furniture';S.settings.logo='data:image/png;base64,AAAA';
      S.settings.appIdentity={version:1,name:'Old Device Name',logo:'data:image/png;base64,AAAA'};
      return ['ar','en','tr','fr','ru'].map(lang=>{
        document.documentElement.lang=lang;WFAppIdentity.apply();
        return [document.title,WFAppIdentity.current().name,WFAppIdentity.sources().logo,S.settings.companyName,S.settings.appIdentity.name];
      });
    });
    for(const [i,brand] of brands.entries())assert.deepEqual(brand,[i===0?'مارك ربوت':'Mark Robot',i===0?'مارك ربوت':'Mark Robot','./assets/mark-robot-logo.svg','WOW Furniture','Old Device Name']);
    await userPage.close();
    if(desktop||process.env.WF_NATIVE_PWA_TEST==='1')await verifyInstalledLaunches(origin,admin,desktop);

  }finally{await context.close();await new Promise(resolve=>server.close(resolve));}
});
