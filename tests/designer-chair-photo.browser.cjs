'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {createReadStream}=require('node:fs');
const {createServer}=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const origin='https://designer-chair.test',web=path.resolve(__dirname,'../mark-designer/web');
const revision='6b7c523703ae26e39be4b03774966f8571c7f523';
async function open(t,analysis,weights){
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  if(weights){
    // Stream the optional 154 MB model directly. DevTools routes serialize whole responses.
    const server=createServer(async(req,res)=>{
      const name=new URL(req.url,'http://localhost').pathname,file=name==='/weights'?weights:path.resolve(web,'.'+name);
      if(file!==weights&&!file.startsWith(web+path.sep)){res.writeHead(404).end();return;}
      try{
        const stat=await fs.stat(file);
        const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
        res.writeHead(200,{'content-length':stat.size,'content-type':types[path.extname(file)]||'application/octet-stream'});
        createReadStream(file).on('error',()=>res.destroy()).pipe(res);
      }catch{res.writeHead(404).end();}
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
    await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
    await page.locator('#studioLanguage').selectOption('en');return page;
  }
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.startsWith('/api/')){
      if(!analysis)return route.fulfill({status:404,body:''});
      const json=url.pathname==='/api/analyze'?{analysis}:{jobs:[],examples:[],items:[]};
      return route.fulfill({json});
    }
    const file=path.resolve(web,'.'+url.pathname);
    if(!file.startsWith(web+path.sep))return route.abort();
    try{await fs.access(file);return route.fulfill({path:file,...(file.endsWith('.mjs')?{contentType:'text/javascript'}:{})});}
    catch{return route.fulfill({status:404,body:''});}
  });
  await page.goto(origin+'/index.html');
  await page.locator('#studioLanguage').selectOption('en');
  return page;
}
for(const suggested of [true,false])test('photo to editable armchair frame '+(suggested?'from a category suggestion':'by manual selection'),async t=>{
  const page=await open(t,suggested?{source:'local_ai',family:'armchair_frame',score:.71}:{source:'local_ai',family:'nested_tables',score:.33});
  const before=await page.locator('#parts').inputValue();
  const fixture=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=140;c.height=180;
    const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,140,180);g.fillStyle='gray';g.fillRect(28,55,55,72);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.locator('#file').setInputFiles({name:'frame.png',mimeType:'image/png',buffer:Buffer.from(fixture,'base64')});
  const chooser=page.locator('#matches select');await chooser.waitFor({state:'attached'});
  assert.equal(await chooser.inputValue(),suggested?'armchair_frame':'');
  if(!suggested)await chooser.selectOption('armchair_frame');
  assert.equal(await page.locator('#parts').inputValue(),before);
  await page.locator('#studioLanguage').selectOption('tr');
  assert.equal(await chooser.inputValue(),'armchair_frame');
  const card=page.locator('[data-photo-template]');
  assert.match(await card.innerText(),/720 × 760 × 830 mm/);
  await card.getByRole('button').click();
  await page.waitForFunction(()=>document.querySelector('#family').value==='armchair_frame'&&!document.querySelector('#planPane').hidden);
  const model=await page.evaluate(()=>model());
  assert.deepEqual([model.parameters.width,model.parameters.depth,model.parameters.height],[720,760,830]);
  assert.ok(model.parts.length>=8);assert.equal(model.hardware.length,0);
  assert.equal(await page.locator('#photo').evaluate(el=>el.naturalWidth),140);
  assert.equal(await page.locator('#review').isChecked(),false);
  await page.locator('#width').fill('780');await page.locator('#width').blur();
  assert.notDeepEqual(await page.evaluate(()=>model().parts),model.parts);
  page.once('dialog',dlg=>dlg.dismiss());await card.getByRole('button').click();
  assert.equal(await page.locator('#width').inputValue(),'780');
});

test('local visual cues follow the language while a partial view keeps the category open',async t=>{
  const page=await open(t,{family:'bed',source:'local_ai',score:.33,visual_review:{source:'local_qwen',family:'unknown',view:'partial',features:['seat_webbing','armrests']}});
  const image=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=c.height=70;c.getContext('2d').fillRect(2,5,30,40);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.locator('#file').setInputFiles({name:'partial.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});
  await page.locator('#matches select').waitFor({state:'attached'});
  assert.equal(await page.locator('#matches select').inputValue(),'');
  assert.match(await page.locator('#analysis').textContent(),/Local visual review · seat webbing, armrests/);
  await page.locator('#studioLanguage').selectOption('ar');
  assert.match(await page.locator('#analysis').textContent(),/أشرطة مقعد، مسندا ذراع/);
});

test('on-device CLIP suggestions on independently supplied chair photos',{skip:!process.env.DESIGNER_CHAIR_PHOTOS||!process.env.DESIGNER_CLIP_WEIGHTS},async t=>{
  const photos=JSON.parse(process.env.DESIGNER_CHAIR_PHOTOS);
  const page=await open(t,null,process.env.DESIGNER_CLIP_WEIGHTS);
  await page.evaluate(async revision=>{
    const cache=await caches.open('mark-designer-clip-'+revision);
    await cache.put('https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/'+revision+'/onnx/model_quantized.onnx',await fetch('/weights'));
  },revision);
  for(const [index,file] of photos.entries()){
    await page.locator('#file').setInputFiles(file);
    await page.waitForFunction(()=>analysis?.source==='local_ai'&&document.querySelector('#matches select'),{},{timeout:65000});
    const result=await page.evaluate(()=>({family:analysis.family,score:analysis.score,choice:document.querySelector('#matches select').value}));
    t.diagnostic('Image '+(index+1)+' '+JSON.stringify(result));
    if(index<2){assert.equal(result.family,'armchair_frame');assert.equal(result.choice,'armchair_frame');}
    else{assert.equal(result.choice,'');assert.ok(result.score<.5);}
    await page.evaluate(()=>{analysis=null;});
  }
});
