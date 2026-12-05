const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),entry='/mark-designer/web/model-preview.html';

test('shared preview selects the app language, localizes tools and feedback, and retains model data',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});t.after(()=>browser.close());
  const server=http.createServer((req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(pathname==='/host'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end('<html lang="tr"><iframe src="'+entry+'"></iframe></html>');}
    const file=path.resolve(root,'.'+pathname);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
    const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.webp':'image/webp'};
    res.writeHead(200,{'Content-Type':(types[path.extname(file)]||'application/octet-stream')});fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>{server.closeAllConnections();server.close();});
  const base='http://127.0.0.1:'+server.address().port,page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const [language,open,studio] of [['ar','فتح ملف GLB','استوديو فارغ'],['en','Open GLB file','Empty studio'],['tr','GLB dosyası aç','Boş stüdyo'],['fr','Ouvrir un fichier GLB','Studio vide'],['ru','Открыть файл GLB','Пустая студия']]){
    await page.goto(base+entry+(language==='ar'?'':'?lang='+language));
    assert.equal(await page.locator('html').getAttribute('dir'),language==='ar'?'rtl':'ltr');
    assert.equal(await page.locator('html').getAttribute('lang'),language);
    assert.equal(await page.locator('#pick-file').textContent(),open);
    assert.ok((await page.locator('#showroom option[value=studio]').textContent()).startsWith(studio));
    const leak=await page.locator('main').evaluate(el=>/[\u0600-\u06ff]/.test(el.innerText));
    if(language!=='ar')assert.equal(leak,false);
    await page.locator('#file').setInputFiles({name:'broken.glb',mimeType:'model/gltf-binary',buffer:Buffer.from('invalid')});
    await page.waitForFunction(()=>document.querySelector('#feedback').textContent!==window.MarkPreviewI18n.t('يُفتح الملف على جهازك.')&&document.querySelector('#feedback').textContent!==window.MarkPreviewI18n.t('جارٍ تجهيز المجسّم…'));
    const error=await page.locator('#feedback').textContent();assert.equal(/[\u0600-\u06ff]/.test(error),language==='ar');
  }
  await page.goto(base+'/host');
  assert.equal(await page.frameLocator('iframe').locator('#pick-file').textContent(),'GLB dosyası aç');
  await page.goto(base+entry);await page.evaluate(()=>localStorage.setItem('mark-designer.language','fr-FR'));await page.reload();
  assert.equal(await page.locator('html').getAttribute('lang'),'fr');
  const name='عرض المقاعد.glb';
  await page.locator('#file').setInputFiles({name,mimeType:'model/gltf-binary',buffer:fs.readFileSync(path.join(root,'flutter/smart_studio/assets/console.glb'))});
  await page.locator('#tools:visible').waitFor({timeout:45000});
  assert.equal(await page.locator('#filename').textContent(),name);
  assert.match(await page.locator('#width').textContent(),/cm$/);
  await page.locator('#scene-options summary').click();await page.selectOption('#showroom','studio');
  await page.locator('#showroom-download:visible').waitFor({timeout:45000});
  assert.match(await page.locator('#showroom-download').textContent(),/^Télécharger la pièce GLB/);
  assert.equal(await page.locator('#showroom-snapshot').textContent(),'Prendre une photo de mon modèle');
  await page.locator('#showroom-photo').click();assert.equal(await page.locator('#showroom-photo').textContent(),'Retour au modèle');
  assert.deepEqual(errors,[]);
});
