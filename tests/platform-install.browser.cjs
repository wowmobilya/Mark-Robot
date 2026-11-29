'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const base=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png'};
test('direct admin install is separate from WOW and offline launch keeps reconnect inside the admin app',async t=>{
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
    for(const key of ['id','start_url','scope'])assert.equal(new URL(config[key],manifest.url).href,admin);
    const check=await cdp.send('Page.getInstallabilityErrors');assert.deepEqual(check.installabilityErrors,[]);
    for(const icon of config.icons){const image=await page.request.get(new URL(icon.src,manifest.url).href);assert.equal(image.status(),200);assert.equal((await image.body()).readUInt32BE(16),Number(icon.sizes.split('x')[0]));}
    await page.evaluate(()=>WFPlatformPreferences.openLanguageDialog());await page.locator('[data-lang-choice="en"]').click();assert.equal(await page.locator('#backToWow').count(),0);
    await page.locator('#installPlatform').click();await page.getByRole('dialog',{name:'Install admin app'}).waitFor();
    assert.equal(await page.locator('#wfInstallGuide .wf-install-identity strong').innerText(),'Mark Admin');await page.keyboard.press('Escape');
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

  }finally{await context.close();await new Promise(resolve=>server.close(resolve));}
});
