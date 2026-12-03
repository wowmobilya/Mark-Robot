const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright');
const repo=path.resolve(__dirname,'..');
test('both drawing apps open a chosen local manual page and playable video frame without uploading the source',async t=>{
  const posts=[];
  const server=http.createServer(async(req,res)=>{
    if(req.method==='POST')posts.push(req.url);
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(name==='/cad'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end('<meta name="viewport" content="width=device-width"><div id="cad"></div><script src="/cad-core.js"></script><script src="/cad-copy.js"></script><script src="/cad-workspace.js"></script><script>WFCadWorkspace.mount(document.querySelector("#cad"),{language:"en",adapter:{getScope:()=>"u",getWorkspaceId:()=>"company",subscribe:()=>()=>{}}});</script>');}
    const file=path.resolve(repo,'.'+name);if(!file.startsWith(repo+path.sep)){res.writeHead(404);return res.end();}
    try{const data=await fs.readFile(file);res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html;charset=utf-8','.css':'text/css','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream');res.end(data);}
    catch{res.writeHead(404);res.end();}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close();});
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});t.after(()=>browser.close());
  for(const app of ['cad','designer'])for(const kind of ['pdf','video']){
    const page=await browser.newPage();page.setDefaultTimeout(8000);
    await page.goto('http://127.0.0.1:'+server.address().port+(app==='cad'?'/cad':'/mark-designer/web/index.html'));
    const file=path.join(repo,'tests/fixtures',kind==='pdf'?'two-page-shapes.pdf':'one-second-pattern.webm');
    if(app==='cad'){
      await page.locator('[data-cad-action=photoTrace]').first().evaluate(b=>b.click());
      const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.locator('[data-cad-action=galleryPhoto]').click()]);await picker.setFiles(file);
    }else await page.locator('#file').setInputFiles(file);
    const dialog=page.locator('.mark-trace-source'),input=dialog.locator('input'),use=dialog.locator('button').first();
    await page.waitForFunction(()=>document.querySelector('.mark-trace-source input')?.disabled===false);
    if(kind==='pdf'){
      await input.fill('2');await page.waitForFunction(()=>document.querySelector('.mark-trace-source output')?.textContent==='2 / 2');
      assert.deepEqual(await dialog.locator('canvas').evaluate(c=>[...c.getContext('2d').getImageData(35,80,1,1).data]),[255,0,0,255]);
    }else{
      await input.fill('0.5');await page.waitForFunction(()=>{const v=document.querySelector('.mark-trace-source video');return v?.currentTime>=.49&&!v.seeking&&v.readyState>=2;});
    }
    await use.click();
    if(app==='cad')await page.locator('.cad-photo-flow canvas').first().waitFor();
    else{
      await page.locator('#drawUploadedPart').waitFor({state:'attached'});assert.match(await page.locator('#filename').textContent(),kind==='pdf'?/page-2\.png$/:/frame-500ms\.png$/);
      await page.locator('#drawUploadedPart').evaluate(b=>b.click());await page.locator('#photoMeasureCanvas').waitFor();
    }
    await page.close();
  }
  assert.ok(!posts.some(url=>/analyze|upload/.test(url)));
});
