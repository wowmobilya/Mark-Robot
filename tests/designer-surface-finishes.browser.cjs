'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const origin='https://finish.test',root=path.resolve(__dirname,'..');

test('Designer applies independent wood and textile finishes, renders distinct weaves and reopens the exported file',async t=>{
  const browser=process.env.BROWSER_ENGINE==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1100,height:850},reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  await page.route(origin+'/**',async route=>{
    const url=new URL(route.request().url()),file=path.resolve(root,'.'+url.pathname);
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await fs.access(file);return await route.fulfill({path:file});}
    catch{return route.fulfill({status:404,body:''});}
  });
  await page.goto(origin+'/mark-designer/web/index.html');
  await page.locator('.studio-ready').waitFor();
  const [seat,frame]=await page.evaluate(()=>model().parts.slice(0,2).map(p=>p.id));
  await page.locator('#hardwareTool').click();
  await page.locator('#materialEditor > summary').click();
  await page.locator('#finishTarget').selectOption('piece:'+seat);
  await page.locator('#finishChoice').selectOption('boucle');
  const swatch=page.locator('#finishSwatches [data-color="#6c7d69"]');
  await swatch.click();
  assert.equal(await swatch.getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#finishGrain').isVisible(),false);
  await page.locator('#applySurfaceFinish').click();
  await page.locator('#modelTool').click();
  await page.locator('#brief').fill('غير '+frame+' إلى بلوط مدخن #604737');
  await page.locator('#applyBrief').click();
  const details=()=>page.evaluate(()=>model().parts.slice(0,2).map(p=>[p.finish,p.finishColor]));
  const expected=[['boucle','#6c7d69'],['smoked_oak','#604737']];
  assert.deepEqual(await details(),expected);
  const textures=await page.evaluate(async()=>{
    const keys=['boucle','linen','twill','chenille','velvet','microfiber','american_walnut','turkish_walnut','oak','smoked_oak','beech','ash','maple','birch_plywood'];
    const fingerprints=await Promise.all(keys.map(async key=>{
      const finish=orbitFinish(key,'#6c7d69');
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',orbitTexture(finish.kind)))).join(',');
    }));
    const surfaces=orbitMesh(model()).parts.slice(0,2).map(p=>[p.finish.kind,p.finish.color.map(x=>Math.round(x*255))]);
    return {fingerprints,surfaces};
  });
  assert.equal(new Set(textures.fingerprints).size,14);
  assert.deepEqual(textures.surfaces,[['boucle',[108,125,105]],['smoked_oak',[96,71,55]]]);
  await page.locator('#brief').fill('set '+seat+' velvet transverse');await page.locator('#applyBrief').click();
  assert.deepEqual(await details(),expected);
  await page.locator('#brief').fill('set '+frame+' maple #12345');await page.locator('#applyBrief').click();
  assert.deepEqual(await details(),expected);
  await page.locator('#filesTool').click();await page.locator('#projectFiles > summary').click();
  const files=page.locator('#projectFiles');
  await files.getByRole('button',{name:'مراجعة ملفات الموديل الحالي'}).click();
  const [download]=await Promise.all([page.waitForEvent('download'),files.getByRole('button',{name:'تنزيل المشروع JSON'}).click()]);
  const buffer=await fs.readFile(await download.path());
  const project=JSON.parse(buffer);
  assert.equal(project.overrides,true);
  assert.deepEqual(project.model.parts.slice(0,2).map(p=>[p.finish,p.finishColor]),expected);
  await page.evaluate(id=>window.MarkDesignerEdit.apply('set '+id+' velvet #010203'),seat);
  assert.notDeepEqual(await details(),expected);
  await files.locator('input[type=file]').setInputFiles({name:'finished.mark.json',mimeType:'application/json',buffer});
  await files.getByText('راجع الملف ثم اضغط فتح للتحرير.').waitFor();
  await files.getByRole('button',{name:'فتح للتحرير'}).click();
  await page.waitForFunction(()=>model().parts[0].finish==='boucle');
  assert.deepEqual(await details(),expected);
  const multilingual=await page.evaluate(id=>{
    const words=['كتان','بوكليه','Şönil','Velours','Саржа','Microfiber','زان','Frêne','Akçaağaç','كونتر بتولا','Копчёный дуб'];
    return words.map(word=>{MarkDesignerEdit.apply('set '+id+' '+word);return model().parts[0].finish;});
  },seat);
  assert.deepEqual(multilingual,['linen','boucle','chenille','velvet','twill','microfiber','beech','ash','maple','birch_plywood','smoked_oak']);
});
