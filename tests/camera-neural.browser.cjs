'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http');
const fs=require('node:fs'),path=require('node:path'),{chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'../mark-designer/web');
test('verified U2-NetP segments the catalogue sofa in a local worker and reuses only checked weights',async t=>{
  const requests=[];
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost'),name=url.pathname.slice(1);
    requests.push({method:req.method,name});
    if(!name){res.writeHead(200,{'content-type':'text/html'});return res.end('<title>Camera test</title>');}
    if(!/^(?:models\/u2netp\/u2netp\.onnx|runtime\/[\w.-]+|examples\/linen-sofa\.jpg|neural-foreground(?:-worker)?\.mjs)$/.test(name)){res.writeHead(404);return res.end();}
    const file=path.join(root,name),mime={'.mjs':'text/javascript','.wasm':'application/wasm','.jpg':'image/jpeg','.onnx':'application/octet-stream'};
    res.writeHead(200,{'content-type':mime[path.extname(name)],'content-length':fs.statSync(file).size});fs.createReadStream(file).pipe(res);
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close();});
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const b=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});t.after(()=>b.close());
  const page=await b.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
  const result=await page.evaluate(async()=>{
    const {neuralForeground}=await import('./neural-foreground.mjs');
    const image=new Image();image.src='./examples/linen-sofa.jpg';await image.decode();
    const c=document.createElement('canvas');c.width=224;c.height=Math.round(224*image.height/image.width);
    const ctx=c.getContext('2d');ctx.drawImage(image,0,0,c.width,c.height);const data=ctx.getImageData(0,0,c.width,c.height);
    const measure=mask=>({area:mask.reduce((a,b)=>a+b,0)/mask.length,corner:mask[0],middle:mask[Math.floor(c.height*.62)*c.width+Math.floor(c.width*.5)]});
    const first=measure((await neuralForeground(data)).mask),again=measure((await neuralForeground(data)).mask);
    const ctrl=new AbortController();const pending=neuralForeground(data,{signal:ctrl.signal});ctrl.abort();
    const keys=await caches.keys().catch(()=>[]),cacheName=keys.find(key=>key.startsWith('mark-u2netp-'));
    const cached=!!cacheName&&(await (await caches.open(cacheName)).keys()).some(key=>key.url.includes('u2netp.onnx'));
    return {first,again,cached,cancel:await pending.then(()=>'',e=>e.name)};
  });
  assert.ok(result.first.area>.07&&result.first.area<.85,JSON.stringify(result));assert.equal(result.first.corner,0);
  assert.equal(result.first.middle,1);assert.deepEqual(result.first,result.again);assert.equal(result.cancel,'AbortError');
  assert.equal(requests.filter(r=>r.name.endsWith('.onnx')).length,result.cached?1:2);assert.ok(requests.every(r=>r.method==='GET'));
});
