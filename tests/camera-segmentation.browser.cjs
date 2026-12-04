"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium,webkit}=require("playwright");
const root=path.resolve(__dirname,"..");
test("lazy local GrabCut isolates a sofa, supports a point and region, and cancels work",async t=>{
  const engine=process.env.BROWSER_ENGINE==="webkit"?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());const page=await browser.newPage();
  const origin="https://camera-segment.test",external=[],requests=[];
  await page.route("**/*",async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin){external.push(url.href);return route.abort();}
    requests.push(url.pathname);
    if(url.pathname==="/")return route.fulfill({contentType:"text/html",body:"<html></html>"});
    const file=path.resolve(root,"."+url.pathname);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:""});
    return route.fulfill({path:file,contentType:/\.(mjs|js)$/.test(file)?"text/javascript":undefined});
  });
  await page.goto(origin);
  await page.evaluate(async()=>{window.seg=await import('/mark-designer/web/camera-segmentation.mjs');});
  assert.ok(!requests.includes('/vendor/opencv-4.10/opencv.js'));
  const result=await page.evaluate(async()=>{
    const width=192,height=144,image=new ImageData(width,height),truth=new Uint8Array(width*height);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=y*width+x;
      const sofa=(x>=47&&x<141&&y>=48&&y<87)||(x>=36&&x<154&&y>=69&&y<100)||
        (x>=42&&x<50&&y>=99&&y<114)||(x>=139&&x<147&&y>=99&&y<114);
      truth[i]=sofa?1:0;
      const grain=(x*3+y*7)%13;
      image.data.set(sofa?[87+grain,48+grain,35,255]:[210+grain,221,215+grain,255],i*4);
    }
    const start=performance.now();
    const first=await seg.segmentForeground(image);
    const cold=Math.round(performance.now()-start);
    const warmStart=performance.now();
    const second=await seg.segmentForeground(image,{point:{x:86,y:77},rect:{x:28,y:35,width:135,height:90}});
    const warm=Math.round(performance.now()-warmStart);
    const iou=r=>{let common=0,either=0;for(let i=0;i<truth.length;i++){if(truth[i]&&r.mask[i])common++;if(truth[i]||r.mask[i])either++;}return common/either;};
    const controller=new AbortController(),pending=seg.segmentForeground(image,{signal:controller.signal});
    controller.abort();
    let aborted=false;try{await pending;}catch(e){aborted=e.name==='AbortError';}
    seg.closeSegmentation();
    return {iou:iou(first),refined:iou(second),bounds:first.bounds,cold,warm,aborted,original:image.data.byteLength,method:first.method};
  });
  assert.equal(result.method,"grabcut");assert.ok(result.iou>.96,JSON.stringify(result));assert.ok(result.refined>.96);
  assert.equal(result.aborted,true);assert.equal(result.original,192*144*4);assert.deepEqual(external,[]);
  assert.equal(requests.filter(file=>file==="/vendor/opencv-4.10/opencv.js").length,1);
  t.diagnostic(JSON.stringify(result));
});
