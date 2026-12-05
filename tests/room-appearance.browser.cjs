const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const { handoff } = require('../mark-designer/web/room-ar.js');

const viewer = path.resolve(__dirname, '../mark-designer/web');
const origin = 'https://room-preview.test';
const spec = {parts: [{plane:'xy', origin:[0,0,0], outline:[[0,0],[400,0],[400,400],[0,400]], thickness:22, finish:'oak'}]};

test('room appearance follows system or workspace without a second theme control', async t => {
  const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch(engine === chromium ? {executablePath:process.env.CHROMIUM_PATH} : {});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:360,height:780}, colorScheme:'dark'});
  await page.route(origin + '/**', route => {
    const pathname=new URL(route.request().url()).pathname;
    const filename=path.basename(pathname);
    if (filename === 'workspace.html') {
      const src=handoff(spec, origin + '/');
      return route.fulfill({body:`<!doctype html><html data-theme="dark"><iframe src="${src}"></iframe></html>`,contentType:'text/html'});
    }
    if (filename === 'mark-night.css') return route.fulfill({path:path.resolve(viewer, '../../mark-night.css')});
    if (filename === 'mark-face.svg') return route.fulfill({path:path.resolve(viewer, '../../assets/mark-face.svg')});
    const file=filename==='cad-arc01-sizes.mjs'?path.join(viewer,'../..',filename):path.resolve(viewer,'.'+pathname);
    if(!require('fs').existsSync(file))return route.fulfill({status:404,body:''});
    return route.fulfill({path:file,...(/\.m?js$/.test(file)?{contentType:'text/javascript'}:{})});
  });
  const url = handoff(spec, origin + '/');
  await page.goto(url);
  assert.equal(await page.locator('#room-appearance').count(), 0);
  assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).colorScheme), 'dark');
  await page.evaluate(()=>localStorage.setItem('wf_theme','light'));
  await page.reload();
  assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).colorScheme), 'light');
  await page.evaluate(()=>localStorage.removeItem('wf_theme'));
  await page.reload();
  await page.emulateMedia({colorScheme:'light'});
  assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).colorScheme), 'light');
  await page.emulateMedia({colorScheme:'dark'});
  assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).colorScheme), 'dark');
  const share = page.getByRole('button',{name:'مشاركة القطعة',exact:true});
  await share.click();
  assert.equal(await page.locator('#room-share-panel').evaluate(panel=>panel.open), true);
  assert.equal(await page.locator('#room-qr').evaluate(el=>el.children.length), 0);
  const recipient = await page.locator('#room-share-link').inputValue();
  assert.equal(new URL(recipient).searchParams.get('guest'), '1');
  await page.goto(recipient);
  assert.equal(await page.locator('#room-header-share').isVisible(), false);
  assert.equal(await page.locator('#room-share-panel').isVisible(), false);
  assert.equal(await page.locator('#room-appearance').count(), 0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), true);
  await page.goto(origin+'/workspace.html');
  const framed=page.frameLocator('iframe');
  const mode=()=>framed.locator('html').evaluate(node=>[
    getComputedStyle(node).colorScheme,getComputedStyle(node).getPropertyValue('--paper').trim(),
    getComputedStyle(node).getPropertyValue('--surface').trim()
  ]);
  await framed.locator('html[data-theme="dark"]').waitFor({state:'attached'});
  assert.deepEqual(await mode(),['dark','#000','#15191e']);
  await page.evaluate(()=>{document.documentElement.dataset.theme='light';});
  await framed.locator('html[data-theme="light"]').waitFor({state:'attached'});
  assert.deepEqual(await mode(),['light','#f5f6f8','#fff']);
});
