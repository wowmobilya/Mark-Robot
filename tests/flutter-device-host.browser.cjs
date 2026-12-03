'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');

test('the active Flutter frame can pick a file, share bytes, locate and close the parent sheet', async () => {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});
  try {
    const context=await browser.newContext({permissions:['geolocation'],geolocation:{latitude:40.08,longitude:29.51,accuracy:25}});
    const page=await context.newPage();
    await page.route('https://mark.test/**', route => {
      const part=new URL(route.request().url()).pathname;
      if(part==='/')return route.fulfill({contentType:'text/html',body:'<html lang="ar"><body></body></html>'});
      if(part==='/modules/files/device-tools.js')return route.fulfill({contentType:'text/javascript',path:path.join(__dirname,'../modules/files/device-tools.js')});
      if(part==='/device-tools-flutter/index.html')return route.fulfill({contentType:'text/html',body:`<meta name="mark-device-screen" content="flutter"><button id="pick">choose</button>
        <script>const host=parent.MarkFlutterDeviceHost;
        host.ready(window);
        pick.onclick=async()=>{document.title=await host.run(window,'choose');};</script>`});
      return route.abort();
    });
    await page.goto('https://mark.test/');
    await page.evaluate(()=>{window.calls=[];window.MarkDeviceFiles={postMessage:value=>calls.push(JSON.parse(value))};});
    await page.addScriptTag({url:'https://mark.test/modules/files/device-tools.js'});
    await page.locator('#mark-device-tools').click();
    const embedded=page.frameLocator('#mark-device-panel iframe');
    const [picker]=await Promise.all([page.waitForEvent('filechooser'),embedded.locator('button').click()]);
    await picker.setFiles({name:'model.step',mimeType:'application/octet-stream',buffer:Buffer.from('mark')});
    const frame=page.frames().find(f=>f.url().endsWith('/device-tools-flutter/index.html'));
    await frame.waitForFunction(()=>document.title==='model.step');
    await frame.evaluate(()=>parent.MarkFlutterDeviceHost.run(window,'share'));
    assert.equal(await page.evaluate(()=>calls[0].bytes),'bWFyaw==');
    assert.match(await frame.evaluate(()=>parent.MarkFlutterDeviceHost.run(window,'locate')),/40\.080000,29\.510000/);
    assert.equal(await page.evaluate(async()=>{try{await MarkFlutterDeviceHost.run(window,'map');}catch(e){return e.message;}}),'Inactive screen');
    await frame.evaluate(()=>{void parent.MarkFlutterDeviceHost.run(window,'close');});
    await page.waitForFunction(()=>!document.querySelector('#mark-device-panel').open);
    await page.locator('#mark-device-panel iframe').waitFor({state:'detached'});
  } finally {await browser.close();}
});

test('choosing a file by keyboard while Flutter is loading keeps the selected file visible',async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});
  try {
    const page=await browser.newPage();
    await page.route('https://mark.test/**',route=>{
      const part=new URL(route.request().url()).pathname;
      if(part==='/')return route.fulfill({contentType:'text/html',body:'<html lang="en"><body><script src="/modules/files/device-tools.js"></script></body></html>'});
      if(part==='/modules/files/device-tools.js')return route.fulfill({path:path.join(__dirname,'../modules/files/device-tools.js'),contentType:'text/javascript'});
      if(part==='/device-tools-flutter/index.html')return route.fulfill({contentType:'text/html',body:'<meta name="mark-device-screen" content="flutter"><p>Loading</p>'});
      return route.abort();
    });
    await page.goto('https://mark.test/');
    await page.getByRole('button',{name:'Files & location'}).click();
    await page.locator('#mark-device-panel iframe').waitFor({state:'attached'});
    const input=page.locator('#mark-device-panel input[type=file]');
    await input.focus();
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),input.press('Enter')]);
    await chooser.setFiles({name:'808.step',mimeType:'application/octet-stream',buffer:Buffer.from('mark')});
    const frame=page.frames().find(f=>f.url().endsWith('/device-tools-flutter/index.html'));
    if(frame)await frame.evaluate(()=>parent.MarkFlutterDeviceHost.ready(window));
    assert.equal(await page.getByText('808.step',{exact:true}).isVisible(),true);
    assert.equal(await page.locator('#mark-device-panel iframe').count(),0);
  }finally{await browser.close();}
});
