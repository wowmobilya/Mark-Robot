'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

test('native file tools save detached and connected downloads once, respect cancellation, share bytes and read location on demand',async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});
  try{
    const context=await browser.newContext({permissions:['geolocation'],geolocation:{latitude:40.08,longitude:29.51,accuracy:25}});
    const page=await context.newPage();
    await page.route('https://app.test/',route=>route.fulfill({contentType:'text/html',body:'<html lang="en"><body></body></html>'}));
    await page.route('https://app.test/device-tools-flutter/**',route=>route.fulfill({status:404,body:''}));
    await page.goto('https://app.test/');
    await page.evaluate(()=>{
      window.messages=[];
      window.MarkDeviceFiles={postMessage:value=>window.messages.push(JSON.parse(value))};
      Object.defineProperty(navigator,'canShare',{get:()=>()=>false,configurable:true});
    });
    await page.addScriptTag({path:path.join(__dirname,'../modules/files/device-tools.js')});
    await page.evaluate(()=>{
      for(const name of ['detached','connected','canceled']){
        const a=document.createElement('a');
        a.download=name+'.txt';a.href='data:text/plain;base64,bWFyaw==';
        if(name==='connected')document.body.append(a);
        if(name==='canceled')a.onclick=e=>e.preventDefault();
        a.click();a.remove();
      }
    });
    await page.waitForFunction(()=>messages.length===2);
    const downloads=await page.evaluate(()=>messages.filter(m=>m.action==='save'));
    assert.deepEqual(downloads.map(m=>m.name).sort(),['connected.txt','detached.txt']);
    assert(downloads.every(m=>m.bytes==='bWFyaw=='));
    await page.getByRole('button',{name:'Files & location'}).click();
    await page.locator('input[type=file]').setInputFiles({name:'report.txt',mimeType:'text/plain',buffer:Buffer.from('mark')});
    await page.getByRole('button',{name:'Share',exact:true}).click();
    await page.waitForFunction(()=>messages.some(m=>m.action==='share'&&m.bytes==='bWFyaw=='));
    await page.getByRole('button',{name:'Find my location'}).click();
    const link=page.getByRole('link',{name:'Open in Maps'});await link.waitFor();
    assert.match(await link.getAttribute('href'),/40\.080000%2C29\.510000/);
    await page.getByRole('button',{name:'Close',exact:true}).click();
    assert.equal(await link.count(),0);
  }finally{await browser.close();}
});
