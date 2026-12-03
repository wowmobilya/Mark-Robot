'use strict';
// Run after flutter build web --output ../../device-tools-flutter from this package.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

async function main(){
  const root=path.resolve(__dirname,'../..');
  assert(fs.existsSync(path.join(root,'device-tools-flutter/main.dart.js')),'Build the Flutter bundle first.');
  const types={'.js':'text/javascript','.json':'application/json','.wasm':'application/wasm','.html':'text/html','.otf':'font/otf','.ttf':'font/ttf','.woff2':'font/woff2'};
  const server=http.createServer((req,res)=>{
    const name=new URL(req.url,'http://localhost').pathname;
    if(name==='/'){
      res.setHeader('Content-Type','text/html;charset=utf-8');
      return res.end('<!doctype html><html lang=en><body><script src="/modules/files/device-tools.js"></script></body></html>');
    }
    const file=path.join(root,name);
    if(file.startsWith(root+path.sep) && fs.statSync(file,{throwIfNoEntry:false})?.isFile()){
      res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
      return fs.createReadStream(file).pipe(res);
    }
    res.writeHead(404);res.end();
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--enable-unsafe-swiftshader']});
    const context=await browser.newContext({geolocation:{latitude:40.08,longitude:29.51,accuracy:25},permissions:['geolocation']});
    await context.route('https://www.google.com/maps/**',route=>route.fulfill({contentType:'text/html',body:'<title>Maps</title>'}));
    await context.addInitScript(()=>{
      // The picker itself belongs to the OS. Capture the payload crossing that boundary.
      Object.defineProperty(navigator,'canShare',{configurable:true,value:payload=>payload.files?.length===1});
      Object.defineProperty(navigator,'share',{configurable:true,value:async payload=>{
        const [file]=payload.files;
        window.testSharedFile={name:file.name,contents:await file.text()};
      }});
    });
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto('http://127.0.0.1:'+server.address().port);
    const start=performance.now();
    await page.getByRole('button',{name:'Files & location'}).click();
    await page.locator('#mark-device-panel[open]').waitFor();
    const basicMs=Math.round(performance.now()-start);
    const frame=page.frameLocator('#mark-device-panel iframe');
    await frame.locator('flutter-view').waitFor({timeout:25000});
    // Flutter exposes a native accessibility switch until semantics are requested.
    const semantics=frame.locator('flt-semantics-placeholder');
    if(await semantics.count())await semantics.evaluate(element=>element.click());
    await frame.getByRole('button',{name:'Choose file'}).waitFor();
    const flutterMs=Math.round(performance.now()-start);
    const [chooser]=await Promise.all([
      page.waitForEvent('filechooser'),
      frame.getByRole('button',{name:'Choose file'}).click(),
    ]);
    await chooser.setFiles({name:'model.step',mimeType:'application/octet-stream',buffer:Buffer.from('ISO-10303-21;')});
    const [download]=await Promise.all([
      page.waitForEvent('download'),
      frame.getByRole('button',{name:'Save a copy'}).click(),
    ]);
    assert.equal(download.suggestedFilename(),'model.step');
    await frame.getByRole('button',{name:'Share',exact:true}).click();
    await page.waitForFunction(()=>window.testSharedFile?.name==='model.step');
    assert.deepEqual(await page.evaluate(()=>window.testSharedFile),{name:'model.step',contents:'ISO-10303-21;'});
    await frame.getByRole('button',{name:'Find my location'}).click();
    await frame.getByRole('button',{name:'Open in Maps'}).waitFor();
    const mapPromise=context.waitForEvent('page');
    await frame.getByRole('button',{name:'Open in Maps'}).click();
    const map=await mapPromise;
    await map.waitForURL('https://www.google.com/maps/**');
    assert.equal(new URL(map.url()).searchParams.get('query'),'40.080000,29.510000');
    await map.close();
    const next=page.waitForEvent('filechooser');
    await frame.getByRole('button',{name:'Choose file'}).click();
    await (await next).setFiles({name:'note.txt',mimeType:'text/plain',buffer:Buffer.from('Mark file preview')});
    await frame.getByRole('button',{name:'Open',exact:true}).click();
    await page.getByText('Mark file preview',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Close',exact:true}).click();
    await page.locator('#mark-device-panel').waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('PASS compiled Flutter selected and downloaded a STEP, shared its bytes, opened the correct map coordinates, previewed text and closed the sheet');
    console.log(JSON.stringify({basicControlsMs:basicMs,flutterControlsMs:flutterMs,measurement:'cold localhost headless Chromium'}));
  }finally{
    await browser?.close();
    server.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
