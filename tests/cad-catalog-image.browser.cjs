'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const {chromium,webkit}=require('playwright');
const repo=path.resolve(__dirname,'..');
async function studio(t,width,height,lang,canvasRoute=false){
  const types={'.js':'text/javascript','.mjs':'text/javascript','.jpg':'image/jpeg','.css':'text/css','.svg':'image/svg+xml'};
  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/'){
      res.setHeader('Content-Type','text/html;charset=utf-8');
      res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/cad-workspace.css">'+(canvasRoute?'<main id="page-cad" class="active"><div id="cad"></div></main>':'<div id="cad"></div>')+'<script src="/cad-core.js"></script><script src="/cad-copy.js"></script><script src="/cad-workspace.js"></script>');return;
    }
    const file=path.resolve(repo,'.'+url.pathname);
    try{if(!file.startsWith(repo+path.sep))throw Error();const bytes=await fs.readFile(file);res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(bytes);}
    catch{res.writeHead(404);res.end();}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close();});
  const b=process.env.BROWSER_ENGINE==='webkit'?await webkit.launch():await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>b.close());const p=await b.newPage({viewport:{width,height},hasTouch:width<1025});
  p.setDefaultTimeout(7000);
  await p.goto('http://127.0.0.1:'+server.address().port+'/');
  await p.evaluate(language=>WFCadWorkspace.mount(document.querySelector('#cad'),{language,adapter:{getScope:()=>'owner',getWorkspaceId:()=>'workshop',subscribe:()=>()=>{}}})&&true,lang);
  const drawer=p.locator('.cad-command-drawer');
  if(!await drawer.evaluate(n=>n.open))await drawer.locator(':scope>summary').click();return p;
}
async function image(p,button,file){
  const [download]=await Promise.all([p.waitForEvent('download',{timeout:18000}),button.click()]);
  assert.match(download.suggestedFilename(),/-studio-1920x1080\.png$/);
  const bytes=await fs.readFile(await download.path());assert.equal(bytes.readUInt32BE(16),1920);assert.equal(bytes.readUInt32BE(20),1080);
  if(process.env.CAD_RENDER_DIRECTORY)await download.saveAs(path.join(process.env.CAD_RENDER_DIRECTORY,file+'.png'));
  return p.evaluate(async b64=>{
    const image=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob());
    const c=new OffscreenCanvas(160,90),ctx=c.getContext('2d');ctx.drawImage(image,0,0,160,90);
    const rgba=ctx.getImageData(0,0,160,90).data;
    const colors=new Set();let object=0;
    for(let i=0;i<rgba.length;i+=4){colors.add(rgba[i]*65536+rgba[i+1]*256+rgba[i+2]);if(Math.min(rgba[i],rgba[i+1],rgba[i+2])<145)object++;}
    return {rgb:[...rgba.filter((_,i)=>i%4!==3)],object,colors:colors.size};
  },bytes.toString('base64'));
}
function changed(a,b){let difference=0;for(let i=0;i<a.rgb.length;i+=3)if([0,1,2].some(k=>Math.abs(a.rgb[i+k]-b.rgb[i+k])>14))difference++;return difference;}
test('5D scene PNG preserves an imported material and responds to the current camera',async t=>{
  const p=await studio(t,390,844,'ar');
  await p.locator('[data-cad-action=panel]').first().click();
  const menu=p.locator('.cad-view-tools .cad-mode-switch');await menu.locator('summary').click();await menu.locator('[data-cad-action=realisticView]').click();
  const panel=p.locator('.cad-inline-preview'),button=panel.locator('[data-cad-action=catalogPng]');
  await panel.locator('[data-solid-face]').first().waitFor();
  assert.match(await button.innerText(),/صورة استوديو/);
  const a=await image(p,button,'mark-cad-wood-panel');
  assert.ok(a.object>100&&a.colors>100,JSON.stringify([a.object,a.colors]));
  const ourPhoto=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d');ctx.fillStyle='#dc3040';ctx.fillRect(0,0,64,64);return c.toDataURL('image/png').split(',')[1];});
  await panel.locator('[data-cad-field=finishImage]').setInputFiles({name:'local-finish.png',mimeType:'image/png',buffer:Buffer.from(ourPhoto,'base64')});
  await p.waitForFunction(()=>document.querySelector('.cad-inline-preview pattern image')?.getAttribute('href')?.startsWith('data:'));
  const b=await image(p,button,'mark-cad-custom-panel');assert.ok(changed(a,b)>300);
  await panel.locator('.cad-orbit-surface').focus();await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowRight');
  const c=await image(p,button,'mark-cad-rotated-panel');assert.ok(changed(b,c)>150);
});
test('seating Full HD image renders current 5D frame and upholstery as distinct geometry with varied tones',async t=>{
  const p=await studio(t,1200,860,'en');
  await p.locator('[data-cad-action=templates]').click();
  await p.locator('[data-cad-action=sofaAssembly]').click();
  const dialog=p.locator('dialog[open]'),button=dialog.locator('[data-cad-action=catalogPng]');
  await dialog.locator('[data-cad-action=seatingPreview5]').click();await dialog.locator('.cad-sofa-workshop [data-stage=cover]').waitFor();
  const upholstered=await image(p,button,'mark-cad-sofa-upholstered');
  assert.ok(upholstered.object>500&&upholstered.colors>200);
  const transfer=dialog.locator('[data-cad-action=designerStageFile]');assert.equal(await transfer.isVisible(),false);
  await dialog.locator('[data-stage=frame]').click();
  const frame=await image(p,button,'mark-cad-sofa-frame');assert.ok(changed(upholstered,frame)>1000);
  const [file]=await Promise.all([p.waitForEvent('download'),transfer.click()]);
  const raw=await fs.readFile(await file.path(),'utf8'),snapshot=JSON.parse(raw);
  assert.equal(snapshot.model.parameters.joint,'unspecified');assert.equal(snapshot.model.parameters.family,'sofa_frame');
  assert.ok(snapshot.model.parts.length>8);assert.ok(snapshot.model.parts.every(row=>['xy','xz','yz'].includes(row.plane)&&!!row.finish));
  if(process.env.CAD_RENDER_DIRECTORY)await file.saveAs(path.join(process.env.CAD_RENDER_DIRECTORY,'mark-cad-sofa-frame.mark.json'));
  await dialog.locator('[data-cad-action=seatingPreview2]').click();assert.equal(await button.isVisible(),false);
});
test('phone output stage renders the open model and previews its downloadable PNG',async t=>{
  const p=await studio(t,390,844,'ar',true),drawer=p.locator('.cad-command-drawer');
  const core=require('../cad-core.js'),model=core.emptyProject('طاولة وسط');
  model.parts=core.template('coffeeTable',key=>key,{shape:'rounded',radius:100,finish:'american-walnut'});
  await p.locator('[data-file=project]').setInputFiles({name:'table.markcad.json',mimeType:'application/json',buffer:Buffer.from(core.exportProject(model))});
  if(!await drawer.evaluate(n=>n.open))await drawer.locator(':scope > summary').tap();
  await drawer.locator('[data-cad-stage=output]').tap();
  await drawer.locator('[data-cad-action=stage-renderModel]').tap();
  const result=p.locator('dialog.cad-render-result[open]');
  await result.locator('img:not([hidden])').waitFor({timeout:20000});
  assert.deepEqual(await result.locator('img').evaluate(el=>[el.naturalWidth,el.naturalHeight]),[1920,1080]);
  if(process.env.CAD_RENDER_DIRECTORY)await p.screenshot({path:path.join(process.env.CAD_RENDER_DIRECTORY,'mark-cad-phone-render-result.png')});
  const [download]=await Promise.all([p.waitForEvent('download'),result.locator('[data-cad-action=renderSave]').tap()]);
  assert.match(download.suggestedFilename(),/studio-1920x1080\.png$/);
  assert.equal((await fs.readFile(await download.path())).readUInt32BE(16),1920);
  await result.locator('[data-cad-action=closeToolPanel]').tap();assert.equal(await result.count(),0);
});
