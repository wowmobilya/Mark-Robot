const test=require('node:test'),assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');

test('going back restores the edited GLB download and exploded view from the browser cache',async t=>{
  const server=http.createServer((req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(pathname==='/next'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<title>Next</title>');return;}
    const file=path.resolve(root,'.'+pathname);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
    const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.webp':'image/webp'};
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>{server.closeAllConnections();server.close();});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,ignoreDefaultArgs:['--disable-back-forward-cache'],
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  // Chromium excludes pages that have contacted an XR device. Exercise the eligible camera-fallback path.
  await page.addInitScript(()=>Object.defineProperty(navigator,'xr',{get:()=>undefined}));
  const host='http://127.0.0.1:'+server.address().port;
  await page.goto(host+'/mark-designer/web/model-preview.html?example=linen&lang=en');
  const editor=page.locator('#model-colors'),link=editor.locator('a[download]'),explode=page.locator('#explode-view'),slider=page.locator('#explode-range');
  await editor.locator('summary').click();await editor.locator('input[type=color]').fill('#40715c');await editor.locator('button').click();
  await link.waitFor({state:'visible'});await explode.locator('summary').click();await slider.fill('68');
  await page.waitForFunction(()=>document.querySelector('#explode-value').textContent==='68%');
  const href=await link.getAttribute('href');
  const metadata=()=>link.evaluate(async a=>{
    const bytes=await (await fetch(a.href)).arrayBuffer();
    return [bytes.byteLength,new DataView(bytes).getUint32(0,true)];
  });
  const before=await metadata();assert.equal(before[1],0x46546c67);
  await page.evaluate(()=>{
    addEventListener('pageshow',event=>{window.restored=event.persisted;});
    location.assign('/next');
  });
  await page.waitForURL('**/next');await page.goBack({waitUntil:'commit'});
  await page.waitForFunction(()=>window.restored===true,null,{timeout:7000}).catch(async err=>{
    throw Error('Browser did not restore from bfcache: '+JSON.stringify(await page.evaluate(()=>performance.getEntriesByType('navigation')[0]?.notRestoredReasons))+' '+err.message);
  });
  assert.ok(await link.isVisible());assert.equal(await link.getAttribute('href'),href);assert.deepEqual(await metadata(),before);
  assert.equal(await slider.inputValue(),'68');assert.equal(await explode.locator('output').textContent(),'68%');
  await slider.fill('0');await page.waitForFunction(()=>document.querySelector('#explode-value').textContent==='0%');
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false})));
  assert.ok(await link.isHidden());assert.equal(await link.getAttribute('href'),null);assert.ok(await page.evaluate(async u=>{try{await fetch(u);return false;}catch{return true;}},href));
});
