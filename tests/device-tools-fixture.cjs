'use strict';
const path = require('node:path');
const {chromium,webkit} = require('playwright');
const base = path.resolve(__dirname,'..'), origin = 'https://device-tools.test';
const workspace = '22222222-2222-4222-8222-222222222222';
async function browser(t) {
  const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch(engine === chromium ? {executablePath:process.env.CHROMIUM_PATH} : {});
  t.after(() => browser.close());
  return browser;
}
async function fixture(browser,{ua='Fixture',platform='',touch=0,lang='en',url='/',setup,manifest,standalone=false}={}) {
  const page = await browser.newPage({viewport:{width:360,height:720},userAgent:ua});
  await page.addInitScript(({platform,touch,standalone}) => {
    Object.defineProperties(navigator,{platform:{value:platform},maxTouchPoints:{value:touch},standalone:{value:standalone},install:{value:undefined,configurable:true}});
  },{platform,touch,standalone});
  if (setup) await page.addInitScript(setup);
  const allowed = new Set(['company-install.js','install-identity.js','device-dialog.js','install-guide.js','modules/files/device-tools.js','app-permissions.js','install-guide.css','app-permissions.css','accounts-access.css','ui-identity.css','apple-touch-icon.png']);
  await page.route('**/*', async route => {
    const link = new URL(route.request().url());
    if (link.origin !== origin) return route.abort();
    if (link.pathname === '/fixture/company.webmanifest') return route.fulfill({json:manifest?.() || {}});
    if (link.pathname === '/' || link.pathname === '/platform/') {
      const scripts = ['company-install.js','install-identity.js','device-dialog.js','install-guide.js','modules/files/device-tools.js','app-permissions.js'];
      const styles = ['ui-identity.css','accounts-access.css','install-guide.css','app-permissions.css'];
      const admin = link.pathname === '/platform/', invite = link.searchParams.has('setup');
      const identity = invite ? '' : '<link rel="manifest" href="/public.webmanifest">';
      return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="'+lang+'" data-wf-account-state="locked"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+identity+'<meta name="apple-mobile-web-app-title" content="'+(admin?'WOW Admin':'Mark Robot')+'"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><script>window.WOW_CLOUD_CONFIG={endpoint:location.origin+"/fixture"}</script>'+styles.map(file=>'<link rel="stylesheet" href="/'+file+'">').join('')+scripts.map(file=>'<script defer src="/'+file+'"></script>').join('')+'</head><body><section id="wfAccountLock"><div><button data-wf-install-guide></button><button data-wf-app-permissions></button></div></section></body></html>'});
    }
    if (allowed.has(link.pathname.slice(1))) return route.fulfill({path:path.join(base,link.pathname.slice(1))});
    return route.fulfill({status:404,body:''});
  });
  await page.goto(origin+url);
  return page;
}
module.exports = {browser,fixture,origin,workspace};
