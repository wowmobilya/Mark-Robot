'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {createServer}=require('node:http');
const {chromium,webkit}=require('playwright');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;

test('photo rendering uses the calibrated contour, saved thickness and current material',async t=>{
  const web=path.resolve(__dirname,'../mark-designer/web');
  const server=createServer(async(req,res)=>{
    try{
      const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
      const file=path.resolve(web,name);
      if(!file.startsWith(web+path.sep))throw Error();
      const data=await fs.readFile(file);
      res.setHeader('content-type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'})[path.extname(file)]||'application/octet-stream');
      res.end(data);
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:412,height:850}});
  const local=process.env.DESIGNER_TEST_BLENDER_URL;
  if(local)assert.equal(new URL(local).hostname,'127.0.0.1');
  await page.goto(local||'http://127.0.0.1:'+server.address().port);
  const bytes=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=400;c.height=260;
    const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,400,260);g.fillStyle='#573c28';g.beginPath();
    [[40,40],[350,40],[350,130],[240,130],[240,210],[40,210]].forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    g.fill();return c.toDataURL('image/png').split(',')[1];
  });
  await page.locator('#file').setInputFiles({name:'L-panel.png',mimeType:'image/png',buffer:Buffer.from(bytes,'base64')});
  await page.waitForFunction(()=>document.getElementById('photo').naturalWidth===400);
  await page.locator('#photoModelFiles').click();
  assert.equal(await page.locator('#filesTool').getAttribute('aria-selected'),'false');
  await page.evaluate(()=>{
    MarkPhotoMeasure.drawPhoto();
    const snapshot=MarkPhotoMeasure.snapshot();
    snapshot.reference=[[40,40],[350,40]];snapshot.referenceMM=620;
    MarkPhotoMeasure.restore(snapshot);
  });
  await page.locator('#photoPanelThickness').fill('24');
  await page.locator('#photoMeasurePanel .pm-actions').last().locator('button').nth(1).click();
  await page.evaluate(()=>{
    document.getElementById('material').value='Oak';tab(false);
    document.addEventListener('designer-render-ready',async e=>{
      const {blob,spec}=e.detail,img=await createImageBitmap(blob);
      window.observedRender={width:img.width,height:img.height,material:spec.material,thickness:spec.parts[0].thickness,
        parts:spec.parts.length,corners:spec.parts[0].outline.length,source:spec.parts[0].photoReference.method};img.close();
    },{once:true});
  });
  await page.locator('#photoModelRender').click();
  await page.waitForFunction(()=>!!window.observedRender,null,{timeout:local?300000:90000});
  const result=await page.evaluate(()=>window.observedRender);
  assert.ok(result.corners>=5);assert.equal(result.parts,1);assert.equal(result.thickness,24);assert.equal(result.material,'Oak');
  await page.locator('#photoTab').click();
  await page.locator('#photoModelFiles').click();
  assert.equal(await page.locator('#filesTool').getAttribute('aria-selected'),'true');
  assert.equal(await page.locator('#review').isChecked(),false);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'review');
  assert.equal(result.source,'detected');assert.deepEqual([result.width,result.height],local?[1024,640]:[2048,1536]);
});
