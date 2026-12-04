const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const repo=path.resolve(__dirname,'..');
const story=require('../mark-product-story.js');
const sections=['profile','story','features','release'];

async function fixture(t,{admin=false,locale='ar'}={}){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const shell=fs.readFileSync(path.join(repo,admin?'platform/index.html':'index.html'),'utf8');
  const profile=shell.match(/<dialog\b[^>]*\bid="wfDevDialog"[^>]*>[\s\S]*?<\/dialog>/)[0];
  const releaseTag=shell.match(/<script\b[^>]*\bsrc="[^"]*release-notes(?:-browser)?\.js[^"]*"[^>]*>/)[0];
  const release=releaseTag.match(/data-release="(\d+)"/)[1];
  const origin='https://developer-profile.test',entry=admin?'/platform/':'/';
  const styles=['ui-identity.css',admin?'platform/dashboard.css':'workspace-surfaces.css','release-notes.css','developer-profile.css'];
  const front=admin?'<div id="content"><div class="platform-account-bar"></div><div id="platform-page-home"></div><div id="platform-page-settings"><section data-admin-app-settings></section></div></div>':
    '<section class="page active" id="page-dashboard"></section><button id="wfSidebarReleaseNotes"><span>Notes</span></button>';
  const html=`<!doctype html><html lang="${locale}" dir="${locale==='ar'?'rtl':'ltr'}" data-wf-account-state="ready">
    <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    ${styles.map(file=>`<link rel="stylesheet" href="/${file}">`).join('')}
    <script>window.WFAccountAccess={canRoute:()=>true,initialRoute:()=>'dashboard',service:{getSnapshot:()=>({configured:false})}};</script>
    <script src="/mark-product-story.js" defer></script><script src="/developer-profile.js" defer></script>
    ${admin?'<script src="/platform/developer-entry.js" defer></script>':''}
    ${releaseTag}</script></head>
    <body><button id="open-profile" type="button" onclick="${admin?"WFPlatformDeveloper.open()":"document.getElementById('wfDevDialog').showModal()"}">Developer</button>
    ${front}${profile}</body></html>`;
  await page.route('**/*',request=>{
    const url=new URL(request.request().url());
    if(url.origin!==origin)return request.abort();
    if(url.pathname===entry)return request.fulfill({contentType:'text/html; charset=utf-8',body:html});
    const file=path.join(repo,url.pathname.slice(1));
    if(!fs.existsSync(file)||!fs.statSync(file).isFile())return request.abort();
    const contentType={'.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png'}[path.extname(file)];
    return request.fulfill({path:file,contentType});
  });
  await page.goto(origin+entry);
  const open=page.locator('#open-profile');
  await open.focus();
  await open.press('Enter');
  const dialog=page.locator('#wfDevDialog');
  await dialog.waitFor();
  const tab=key=>dialog.locator('[data-dev-chapter="'+key+'"]');
  return {page,dialog,tab,release,open};
}

test('Arabic profile chapters fit ordinary phone heights and keep the controls reachable in landscape',async t=>{
  const {page,dialog,tab}=await fixture(t);
  assert.equal(await dialog.locator('#wfDevName').textContent(),'المهندس معتز بالله حاج شعبان');
  for(const [width,height] of [[390,844],[320,568],[680,360],[1024,768]]){
    await page.setViewportSize({width,height});
    for(const key of sections){
      await tab(key).tap();
      const layout=await dialog.evaluate(d=>{
        const body=d.querySelector('.wf-dev-body'),close=d.querySelector('[data-dialog-close]');
        const button=close.getBoundingClientRect();
        const selected=d.querySelector('[role="tabpanel"]:not([hidden])');
        return {horizontal:body.scrollWidth-body.clientWidth,vertical:body.scrollHeight-body.clientHeight,
          headerInside:button.top>=0&&button.bottom<=innerHeight&&button.left>=0&&button.right<=innerWidth+1,
          scrollTop:body.scrollTop,openPanels:d.querySelectorAll('[role="tabpanel"]:not([hidden])').length,
          selected:selected.getAttribute('aria-labelledby')};
      });
      assert.equal(layout.openPanels,1);
      assert.equal(layout.selected,'wf-dev-tab-'+key);
      assert.ok(layout.headerInside&&layout.horizontal<=1&&layout.scrollTop===0,JSON.stringify({key,width,height,layout}));
      assert.ok(layout.vertical<=1,JSON.stringify({key,width,height,layout}));
    }
  }
  await tab('story').focus();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await tab('features').getAttribute('aria-selected'),'true');
  assert.ok(await tab('features').evaluate(button=>button===document.activeElement));
  await page.keyboard.press('Home');
  assert.equal(await tab('profile').getAttribute('aria-selected'),'true');
});

test('Company and admin chapters show the running release and open the existing localized notes',async t=>{
  for(const admin of [false,true]){
    const {page,dialog,open,release,tab}=await fixture(t,{admin,locale:'fr'});
    await tab('release').tap();
    assert.equal(await dialog.locator('.wf-dev-version').textContent(),'v'+release);
    const notes=dialog.locator('.wf-dev-notes');
    assert.ok(await notes.isVisible());
    await notes.tap();
    const whatsNew=page.locator('dialog.wf-release-notes');
    assert.ok(await whatsNew.isVisible());
    assert.match(await whatsNew.locator('.wf-release-version').textContent(),new RegExp(release));
    await whatsNew.locator('.wf-release-done').tap();
    assert.equal(await tab('release').getAttribute('aria-selected'),'true');
    assert.ok(await dialog.isVisible());
    for(const locale of ['tr','ru','en','ar']){
      await page.evaluate(code=>{document.documentElement.lang=code;document.documentElement.dir=code==='ar'?'rtl':'ltr';},locale);
      assert.equal(await dialog.locator('#wfDevName').textContent(),story.forLanguage(locale).name);
      assert.equal(await tab('release').getAttribute('aria-selected'),'true');
      assert.equal(await dialog.locator('.wf-dev-version').textContent(),'v'+release);
    }
    if(admin){
      await dialog.locator('[data-dialog-close]').tap();
      await page.waitForFunction(id=>document.activeElement.id===id,await open.getAttribute('id'));
    }
    await page.close();
  }
});

test('large text can scroll inside a chapter while its tabs and close affordance stay in place',async t=>{
  const {page,dialog,tab}=await fixture(t);
  await page.setViewportSize({width:320,height:380});
  await page.addStyleTag({content:'html{font-size:24px!important;}'});
  await tab('story').tap();
  const body=dialog.locator('.wf-dev-body'),close=dialog.locator('[data-dialog-close]');
  const before=await close.boundingBox();
  const overflow=await body.evaluate(element=>{
    element.scrollTop=element.scrollHeight;
    return {horizontal:element.scrollWidth-element.clientWidth,position:element.scrollTop};
  });
  assert.ok(overflow.horizontal<=1&&overflow.position>20,JSON.stringify(overflow));
  assert.deepEqual(await close.boundingBox(),before);
  assert.ok(await dialog.getByRole('tablist').isVisible());
  await tab('profile').tap();
  assert.equal(await body.evaluate(element=>element.scrollTop),0);
});
