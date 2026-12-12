'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');

test('Design overlaps the editor and photorealistic engine while keeping wardrobe controls live',async t=>{
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({...devices['iPhone 13'],reducedMotion:'no-preference'});
  const root=path.resolve(__dirname,'..'),errors=[],events=[];
  page.on('pageerror',e=>errors.push(e.message));
  let start=0,releaseEditor,releaseEngine;
  const editorGate=new Promise(resolve=>{releaseEditor=resolve;});
  const engineGate=new Promise(resolve=>{releaseEngine=resolve;});
  t.after(()=>{releaseEditor();releaseEngine();});
  function mark(id){events.push([id,Date.now()-start]);}
  await page.route('https://cad.invalid/**',async route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if(!name)return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="cad-workspace.css"><link rel="stylesheet" href="mark-section-motion.css"><body style="margin:0"><main class="active" id="page-cad"><div id="cad"></div></main>'+['mark-section-icons.js','cad-core.js','cad-copy.js','cad-workspace.js'].map(s=>'<script src="'+s+'"></script>').join('')});
    const file=path.resolve(root,name);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
    if(/\/(bedroom-studio\.mjs|model-viewer\.min\.js|bedroom-realistic\.mjs|bedroom-live-build-worker\.mjs|room-(?:honed-marble|limed-timber)\.jpg|.*\.hdr)$/.test(name)){
      const key=path.basename(name);mark(key);
      if(key==='bedroom-studio.mjs'||key==='model-viewer.min.js'){
        await (key==='bedroom-studio.mjs'?editorGate:engineGate);
        mark(key+' delivered');
      }
    }
    return route.fulfill({path:file,...(/\.(js|mjs)$/.test(name)?{contentType:'text/javascript'}:{})});
  });
  await page.goto('https://cad.invalid/');
  await page.evaluate(()=>window.space=WFCadWorkspace.mount(document.querySelector('#cad'),{language:'ar',adapter:{
    onBack:()=>{},getScope:()=>'owner',getWorkspaceId:()=>'aa',subscribe(){return()=>{};}
  }}));
  await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  await page.locator('[data-shape-browse=all]').tap();
  const studio=page.locator('[data-wardrobe-studio]'),first=page.locator('[data-showroom-design=custom]');
  await first.waitFor();
  assert.equal(await studio.count(),0);
  assert.deepEqual(events,[]);
  // Gate the response instead of testing an absolute latency threshold on CI.
  const requested=name=>page.waitForRequest(r=>new URL(r.url()).pathname.endsWith('/'+name),{timeout:10000});
  const imports=Promise.all(['bedroom-studio.mjs','bedroom-realistic.mjs','model-viewer.min.js'].map(requested));
  start=Date.now();
  for(const id of ['custom','twin']){
    mark('choose '+id);
    await page.locator('[data-showroom-design='+id+']').tap();
    if(id==='custom'){
      await imports;
      const assets=Promise.all(['bedroom-live-build-worker.mjs','room-limed-timber.jpg'].map(requested));
      releaseEditor();
      await assets;
    }
    await studio.waitFor();mark('controls');
    await studio.locator('[data-wardrobe-tab=layout]').tap();
    assert.equal(await studio.getAttribute('data-wardrobe-panel'),'layout');
    assert.equal(await studio.locator('canvas[data-wardrobe-preview]').isVisible(),false);
    if(id==='custom'){
      assert.equal(await studio.locator('[data-wardrobe-entry-photo]').isVisible(),true);
      assert.ok(await studio.locator('[data-wardrobe-progress]').isVisible());
      releaseEngine();
    }
    await studio.locator('[data-wardrobe-material-view][aria-busy=false] model-viewer[data-state=ready][data-room-preset=adaptive]').waitFor({timeout:40000});
    assert.ok(await studio.locator('[data-wardrobe-progress]').isHidden());
    mark('ready');
    if(id==='custom')await studio.locator('[data-wardrobe-gallery-toggle]').tap();
  }
  t.diagnostic(JSON.stringify(events));
  assert.equal(events.filter(([entry])=>entry==='model-viewer.min.js').length,1);
  assert.equal(events.filter(([entry])=>entry==='bedroom-live-build-worker.mjs').length,1);
  assert.deepEqual(errors,[]);
});
