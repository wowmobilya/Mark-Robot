'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const web=path.resolve(__dirname,'../mark-designer/web');

test('isolated PNG preserves openings and stale photo or account work cannot republish it',async t=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(6000);
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://cutout.test')return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({status:404,body:''});
    const file=path.resolve(web,'.'+url.pathname);
    if(!file.startsWith(web+path.sep))return route.abort();
    try{await fs.access(file);return route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
  });
  await page.goto('https://cutout.test/index.html');
  await page.locator('#studioLanguage').selectOption('en');
  const data=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
    const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,96,96);
    ctx.fillStyle='#984';ctx.fillRect(12,12,70,70);ctx.clearRect(40,40,12,12);
    const real=window.MarkDesignerMask;
    window.MarkDesignerMask={cutout:real.cutout,async segment(){
      if(window.holdIsolation)await new Promise(resolve=>window.finishIsolation=resolve);
      const mask=document.createElement('canvas');mask.width=mask.height=96;const m=mask.getContext('2d');
      m.fillStyle='black';m.fillRect(0,0,96,96);m.fillStyle='white';m.fillRect(12,12,70,70);
      if(!window.solidMask){m.fillStyle='black';m.fillRect(40,40,12,12);}
      return mask;
    }};
    return canvas.toDataURL().split(',')[1];
  });
  const file={name:'frame.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')};
  await page.locator('#cameraFile').setInputFiles(file);
  await page.waitForFunction(()=>document.querySelector('#photo').naturalWidth===96);
  const before=await page.locator('#parts').inputValue();
  const trace=page.locator('details.trace');
  await trace.locator('summary').click();
  await page.locator('#traceMask').click();
  const link=page.locator('#traceCutout a');
  await page.waitForFunction(()=>document.querySelector('#traceCutout a').hasAttribute('href'));
  assert.match(await page.locator('#traceStatus').textContent(),/without holes/);
  assert.equal(await page.locator('#traceApply').evaluate(el=>el.hidden),true);
  assert.equal(await page.locator('#parts').inputValue(),before);
  const alpha=await page.locator('#traceCutout img').evaluate(async img=>{
    await img.decode();const c=document.createElement('canvas');c.width=c.height=96;
    const g=c.getContext('2d');g.drawImage(img,0,0);return [0,20,45].map(n=>g.getImageData(n,n,1,1).data[3]);
  });
  assert.deepEqual(alpha,[0,255,0]);
  const [download]=await Promise.all([page.waitForEvent('download'),link.click()]);assert.equal(download.suggestedFilename(),'Mark-cutout.png');
  for(const [lang,label] of [['ar','تنزيل الصورة المعزولة (PNG)'],['tr','Arka plansız resmi indir (PNG)'],['fr','Télécharger l’image détourée (PNG)'],['ru','Скачать объект без фона (PNG)']]){
    await page.locator('#studioLanguage').selectOption(lang);assert.equal(await link.textContent(),label);
  }
  await page.evaluate(()=>{window.holdIsolation=true;document.querySelector('#traceMask').click();});
  await page.waitForFunction(()=>!!window.finishIsolation);
  await page.locator('#file').setInputFiles({...file,name:'replacement.png'});
  await page.evaluate(()=>{window.finishIsolation();window.finishIsolation=null;});
  assert.equal(await link.getAttribute('href'),null);
  await page.evaluate(()=>document.querySelector('#traceMask').click());
  await page.waitForFunction(()=>!!window.finishIsolation);
  await page.evaluate(()=>{document.dispatchEvent(new Event('designer-scope-change'));window.finishIsolation();window.holdIsolation=false;window.solidMask=true;});
  assert.equal(await link.getAttribute('href'),null);
  await page.locator('#traceMask').evaluate(el=>el.click());
  await page.waitForFunction(()=>!document.querySelector('#traceCalibration').hidden);
  assert.equal(await page.locator('#parts').inputValue(),before);
  assert.ok(await link.getAttribute('href'));
});
