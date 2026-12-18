'use strict';
const {test:register}=require('node:test');
// Node's --test-shard distributes files. These scenarios share a single
// fixture module, so split only their top-level registrations in CI.
function sceneRegistrar(shard){
  if(!shard)return register;
  const [number,count]=shard.split('/').map(Number);
  if(!/^[1-9]\d*\/[1-9]\d*$/.test(shard)||number>count)throw Error('Invalid CAD_SCENE_SHARD');
  let index=0;
  return (...args)=>{if(index++%count===number-1)return register(...args);};
}
const test=sceneRegistrar(process.env.CAD_SCENE_SHARD);
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,firefox,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const scripts=['mark-section-icons.js','cad-core.js','cad-copy.js','cad-workspace.js'];
async function fixture(t,{width=1100,height=850,language='en',capability=false,cloud=false,drawerOpen=true,canvasRoute=false,companyAi=false,chooseAllShapes=true}={}){
  const engine={chromium,firefox,webkit}[process.env.BROWSER_ENGINE||'chromium'];
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'});
  if(process.env.CAD_FAST_TIMEOUT)page.setDefaultTimeout(4000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
  await page.route('https://cad.invalid/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if(/^modules\/cad\/sofa-[a-z-]+\.(mjs|css)$/.test(name))return route.fulfill({path:path.join(root,name),contentType:name.endsWith('.css')?'text/css':'text/javascript'});
    if(/^assets\/cad-home\/sofas\/[a-z-]+\.webp$/.test(name))return route.fulfill({path:path.join(root,name),contentType:'image/webp'});
    if(name==='cad-bore-preview.mjs'||name==='cad-rear-rebate.mjs')return route.fulfill({path:path.join(root,name),contentType:'text/javascript'});
    if(name==='assets/cad-home/tv-200.markcad.json')return route.fulfill({path:path.join(root,name)});
    if(/^assets\/cad-home\/[a-z-]+\.webp$/.test(name)||name==='assets/cad-home/workspace-geometry.svg')return route.fulfill({path:path.join(root,name)});
    if(name==='assets/mark-section/cad.webp'||name==='mark-section-motion.css')return route.fulfill({path:path.join(root,name)});
    if(/^modules\/cad\/bedroom-[a-z-]+\.(mjs|css)$/.test(name)&&require('node:fs').existsSync(path.join(root,name)))return route.fulfill({path:path.join(root,name),contentType:name.endsWith('.css')?'text/css':'text/javascript'});
    if(/^assets\/cad-home\/wardrobes\/(?:hd\/)?[a-z0-9-]+\.webp$/.test(name))return route.fulfill({path:path.join(root,name),contentType:'image/webp'});
    if(/^assets\/cad-home\/wardrobe-(?:cards|contents)\/[a-z0-9-]+\.webp$/.test(name))return route.fulfill({path:path.join(root,name),contentType:'image/webp'});
    if(name==='assets/cad-factory/wardrobe-line.glb'||name==='assets/cad-factory/wardrobe-line.jpg')return route.fulfill({path:path.join(root,name),contentType:name.endsWith('.glb')?'model/gltf-binary':'image/jpeg'});
    if(name==='assets/cad-people/scale-person-face.glb')return route.fulfill({path:path.join(root,name),contentType:'model/gltf-binary'});
    if(/^assets\/cad-materials\/(?:wardrobe\/)?[a-z-]+\.jpg$/.test(name))return route.fulfill({path:path.join(root,name)});
    if(/^mark-designer\/web\/[a-z0-9./_-]+\.(?:js|mjs|html|css|svg|jpg|hdr|webp)$/.test(name)&&require('node:fs').existsSync(path.join(root,name))){
      return route.fulfill({path:path.join(root,name),...(/\.(?:js|mjs)$/.test(name)?{contentType:'text/javascript'}:{})});
    }
    if([...scripts,'modules/cad/bedroom-studio.mjs','modules/cad/bedroom-viewport.mjs','modules/cad/bedroom-hardware.mjs','modules/cad/bedroom-drill-pack.mjs','modules/cad/bedroom-realistic.mjs','modules/cad/bedroom-models.mjs','modules/cad/bedroom-wardrobe.mjs','modules/cad/bedroom-workshop.mjs','modules/cad/bedroom-design-file.mjs','vendor/fflate/0.8.4/browser.mjs','modules/cad/photo-casework.mjs','modules/cad/photo-parts.mjs','modules/cad/photo-parts-worker.mjs','cad-photo-contour.mjs','modules/files/model-attachments.js','modules/cad/foam-picker.mjs','cad-assembly-glb.mjs','cad-model-studio.mjs','cad-arc01-sizes.mjs','ui-identity.css','cad-room-ar.mjs','modules/cad/render-direction.mjs','cad-entry.js','cad-assembly-tools.mjs','cad-sofa-part-editor.mjs','cad-sofa-piece-workshop.mjs','cad-sofa-piece-joints.mjs','cad-sofa-joint-fit.mjs','cad-joint-adhesive.mjs','cad-sofa-production-guide.mjs','cad-sofa-production-pdf.mjs','cad-export-language.mjs','modules/gallery/exports.js','cad-seating-preview.mjs','cad-turntable.mjs','cad-sofa-workshop.mjs','cad-curved-suite.mjs','cad-cushion-fabric.mjs','cad-cushion-fabric-view.mjs','mark-designer/web/step-browser.js','mark-designer/web/catalogue-lookup.js','cad-workspace.css','cad-photo-ui.css','cad-face-sketch.mjs','cad-custom-finish.mjs','cad-furniture-finishes.mjs','cad-materials.mjs','cad-sheet-layout.mjs','cad-photo-extrusion.mjs','cad-photo-perspective.mjs','cad-perspective-worker.js','cad-parts-catalog.mjs','cad-design-command.mjs','cad-vector-ui.mjs','cad-vector-worker.js','cad-vector-ui.css','vendor/opencv-4.10/opencv.js','assets/mark-face.svg','assets/cad-mark-welcome.svg','assets/cad-wood-table.jpg','cad-glb.mjs','vendor/earcut/earcut.mjs'].includes(name))return route.fulfill({path:path.join(root,name),...(/\.(mjs|js)$/.test(name)?{contentType:'text/javascript'}:{})});
    if(name)return route.abort();
    return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="cad-workspace.css"><link rel="stylesheet" href="cad-photo-ui.css"><link rel="stylesheet" href="cad-vector-ui.css"><link rel="stylesheet" href="mark-section-motion.css"></head><body style="margin:0"><div id="cad"></div>'+scripts.map(s=>'<script src="'+s+'"></script>').join('')+'</body></html>'});
  });
  await page.goto('https://cad.invalid/');
  await page.evaluate(({language,capability,cloud,canvasRoute,companyAi})=>{
    window.company='aa';window.scope='owner';window.payloads=[];
    window.stubPhotoWorker=Mock=>{
      const Native=window.Worker;
      window.Worker=class {
        constructor(url,options){
          return new URL(url,document.baseURI).pathname.endsWith('/cad-photo-worker.js')
            ?new Mock():new Native(url,options);
        }
      };
    };
    window.cloudCalls=[];
    async function cloudCall(kind,payload,guard){
      guard.assertAuthorized();cloudCalls.push({kind,payload});
      if(window.holdCloud===kind)await new Promise(resolve=>window.releaseCloud=resolve);
      if(window.failCloud===kind)throw Error(window.cloudError||'NETWORK');
      guard.assertAuthorized();
    }
    const host=document.querySelector('#cad');
    if(canvasRoute){
      const page=document.createElement('main');page.id='page-cad';page.className='active';
      host.replaceWith(page);page.append(host);
    }
    window.space=WFCadWorkspace.mount(host,{language,adapter:{
      ...(companyAi?{askCompany:async({question,lang,context})=>{
        window.payloads.push({question,lang,context});return 'Check the selected thickness.';
      }}:{}),
      ...(canvasRoute?{onBack:()=>{window.leftDrawing=true;}}:{}),
      getScope:()=>window.scope,getWorkspaceId:()=>window.company,subscribe(fn){window.refresh=fn;return()=>{window.refresh=null;};},
      ...(cloud?{privateCopies:{
        canSave:()=>window.cloudSaveAllowed!==false,canOpen:()=>window.cloudOpenAllowed!==false,
        async save(payload,guard){
          await cloudCall('save',payload,guard);window.cloudReceipts=(window.cloudReceipts||0)+1;return {id:'one',name:payload.name,createdAt:'2026-01-01T12:00:00Z'};
        },
        async list(payload,guard){
          await cloudCall('list',payload,guard);return payload.offset===0&&window.firstPageEmpty?{files:[],nextOffset:60}:
            {files:[{id:'one',name:'Top.markcad.json',bytes:512,createdAt:'2026-01-01T12:00:00Z'}],nextOffset:null};
        },
        async read(payload,guard){
          await cloudCall('read',payload,guard);return {name:'Top.markcad.json',text:window.cloudText||'invalid'};
        }
      }}:{}),
      ...(capability?{canPrepareRecipe:()=>window.recipeAllowed===true}:{}),
      getRecipeChoices:async()=>{
        window.choiceCalls=(window.choiceCalls||0)+1;
        if(window.holdChoices)await new Promise(resolve=>window.releaseChoices=resolve);
        return {models:[{id:3,name:'Bookcase K'}],materials:[{id:'oak',name:'Oak panel'}]};
      },
      onRecipeHandoff:async(value,guard)=>{
        guard.assertAuthorized();
        if(window.holdHandoff)await new Promise(resolve=>window.releaseHandoff=resolve);
        if(window.rejectHandoff)throw Error('failed');
        guard.assertAuthorized();window.payloads.push(value);
      }
    }});
  },{language,capability,cloud,canvasRoute,companyAi});
  if(drawerOpen&&!await page.locator('.cad-command-drawer').evaluate(node=>node.open))await page.locator('.cad-command-drawer > summary').click();
  if(chooseAllShapes){
    const all=page.locator('[data-shape-browse="all"]');
    await page.addLocatorHandler(all,()=>all.click());
  }
  return page;
}
async function openProjectReview(page){
  const core=require('../cad-core.js');
  const model={...core.emptyProject('Studio sample'),parts:[
    {id:'seat',name:'Seat',type:'panel',width:600,height:450,thickness:18,quantity:2,material:'Cérusé oak',x:0,y:0},
    {id:'rail',name:'Rail',type:'panel',width:450,height:75,quantity:4,material:'',x:0,y:525},
    {id:'back',name:'Back',type:'panel',width:550,height:380,thickness:12,quantity:1,material:'',x:0,y:650},
    {id:'reference',name:'Reference',type:'panel',width:110,height:110,quantity:1,material:'',x:700,y:0,fabrication:false}
  ]};
  await page.locator('input[data-file=project]').setInputFiles({
    name:'review.markcad.json',mimeType:'application/json',buffer:Buffer.from(core.exportProject(model))
  });
  await page.locator('.cad-board [data-cad-shape]').first().waitFor();
  if(!await page.locator('.cad-command-drawer').evaluate(drawer=>drawer.open))await page.locator('.cad-command-drawer > summary').click();
  await page.locator('[data-cad-stage=output]').click();
  await btn(page,'projectReview').click();
  return page.locator('dialog[data-cad-project-review]');
}
test('CAD project review searches parts, isolates missing details, compares dimensions and copies the displayed list without editing',async t=>{
  const p=await fixture(t,{canvasRoute:true});
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async text=>{window.copiedReview=text;}
  }}));
  const dialog=await openProjectReview(p),list=dialog.getByRole('list',{name:'Show parts'}),search=dialog.getByRole('searchbox');
  const filter=dialog.getByRole('combobox',{name:'Show parts'});
  assert.equal(await list.getByRole('listitem').count(),4);
  assert.match(await list.innerText(),/Reference only/);
  await search.fill('ceruse');
  assert.equal(await list.getByRole('listitem').count(),1);
  assert.match(await list.innerText(),/Seat/);
  await search.clear();
  await filter.selectOption('reviewMaterial');
  assert.equal(await list.getByRole('listitem').count(),2);
  assert.doesNotMatch(await list.innerText(),/Reference/);
  await filter.selectOption('reviewThickness');
  assert.equal(await list.getByRole('listitem').count(),1);
  assert.match(await list.innerText(),/Rail/);

  await dialog.getByText('Compare two parts',{exact:true}).click();
  const first=dialog.getByRole('combobox',{name:'First part'}),second=dialog.getByRole('combobox',{name:'Second part'});
  await first.selectOption('seat');
  assert.equal(await second.locator('option[value=seat]').isDisabled(),true);
  await second.selectOption('back');
  assert.deepEqual(await dialog.getByRole('row',{name:/Width/}).getByRole('cell').allTextContents(),['600 mm','550 mm','50 mm']);
  assert.deepEqual(await dialog.getByRole('row',{name:/Thickness/}).getByRole('cell').allTextContents(),['18 mm','12 mm','6 mm']);
  assert.equal(await p.evaluate(()=>window.copiedReview),undefined);
  await dialog.getByRole('button',{name:'Copy displayed list'}).click();
  await dialog.getByText('List copied.').waitFor();
  const copied=await p.evaluate(()=>window.copiedReview);
  assert.match(copied,/Studio sample[\s\S]+Rail/);
  assert.doesNotMatch(copied,/Seat|Back|Reference/);
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),false);

  await search.fill('does not exist');
  await dialog.getByText('No matching parts.').waitFor();
  assert.equal(await dialog.getByRole('button',{name:'Copy displayed list'}).isDisabled(),true);
  await search.clear();
  await dialog.getByRole('button',{name:/Show in drawing.*Rail/}).click();
  await dialog.waitFor({state:'detached'});
  assert.equal(await p.locator('.cad-board').evaluate(board=>board===document.activeElement),true);
  assert.equal(await p.locator('.cad-board .cad-part.is-active').getAttribute('data-part-id'),'rail');
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),false);
});
test('CAD project review fits a narrow Arabic screen and clears results on account change',async t=>{
  const p=await fixture(t,{canvasRoute:true,language:'ar',width:360,height:640});
  const dialog=await openProjectReview(p);
  assert.equal(await dialog.getByRole('searchbox').evaluate(node=>node===document.activeElement),true);
  assert.equal(await dialog.evaluate(node=>getComputedStyle(node).direction),'rtl');
  assert.equal(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth+1),true);
  await p.keyboard.press('Escape');
  await dialog.waitFor({state:'detached'});
  assert.equal(await btn(p,'projectReview').evaluate(node=>node===document.activeElement),true);
  await btn(p,'projectReview').click();
  await dialog.waitFor();
  await p.evaluate(()=>{window.company='other-company';window.refresh();});
  await dialog.waitFor({state:'detached'});
  assert.equal(await p.getByText('Studio sample',{exact:true}).count(),0);
});
test('quick drawing commands work immediately while Flutter is unavailable',async t=>{
  const p=await fixture(t,{canvasRoute:true,width:390,height:844});
  await p.route('**/modules/cad/quick-tools.mjs*',route=>route.fulfill({path:path.join(root,'modules/cad/quick-tools.mjs'),contentType:'text/javascript'}));
  await p.route('**/device-tools-flutter/cad.html',route=>route.fulfill({status:404,body:''}));
  await btn(p,'quickDrawingTools').click();
  const dialog=p.locator('[data-cad-quick-tools]');
  await dialog.getByRole('button',{name:await btn(p,'circle').first().getAttribute('aria-label'),exact:true}).click();
  await p.locator('.cad-board [data-cad-shape=circle]').waitFor();
  assert.equal(await p.locator('.cad-board [data-cad-shape]').count(),1);
});
test('CAD stage assistant routes an Arabic phone draft to its first missing property',async t=>{
  const p=await fixture(t,{width:390,height:844,canvasRoute:true,language:'ar'});
  await p.route('**/modules/cad/advisor.mjs*',r=>r.fulfill({path:path.join(root,'modules/cad/advisor.mjs'),contentType:'text/javascript'}));
  await btn(p,'stageAdvisor').click();
  const dialog=p.getByRole('dialog',{name:'مساعد مراحل التصميم'});
  assert.match(await dialog.innerText(),/ابدأ برسم قطعة/);
  assert.equal(await dialog.locator('textarea').isDisabled(),true);
  await dialog.getByRole('button',{name:'إغلاق'}).click();
  await btn(p,'panel').first().click();
  const drawer=p.locator('.cad-command-drawer');
  if(!await drawer.evaluate(n=>n.open))await drawer.locator(':scope > summary').click();
  await btn(p,'stageAdvisor').click();
  assert.match(await dialog.innerText(),/أكمل سماكة القطع/);
  await dialog.getByRole('button',{name:'فتح خصائص القطعة'}).click();
  assert.equal(await p.locator('[data-cad-field=thickness]').evaluate(el=>el===document.activeElement),true);
});
test('CAD stage assistant sends a reviewed question only to the company adapter',async t=>{
  const p=await fixture(t,{width:1024,height:768,companyAi:true});
  await p.route('**/modules/cad/advisor.mjs*',r=>r.fulfill({path:path.join(root,'modules/cad/advisor.mjs'),contentType:'text/javascript'}));
  await btn(p,'panel').first().click();
  await btn(p,'designHelp').click();
  const dialog=p.getByRole('dialog',{name:'Design stage assistant'});
  await dialog.getByLabel('Ask company AI about the drawing').fill('What is missing?');
  assert.deepEqual(await p.evaluate(()=>payloads),[]);
  await dialog.getByRole('button',{name:'Send question'}).click();
  await dialog.getByText('Check the selected thickness.').waitFor();
  const [request]=await p.evaluate(()=>payloads);
  assert.equal(request.question,'What is missing?');assert.equal(request.lang,'en');
  assert.deepEqual(Object.keys(request.context).sort(),['missingMaterial','missingThickness','partCount','selectedDimensionsMm','stage','view']);
  assert.equal(request.context.stage,'edit');assert.equal(request.context.partCount,1);
});
test('CAD downloads a paginated Arabic model booklet with model dimensions and authored instructions',async t=>{
  const p=await fixture(t,{language:'ar'});
  for(const name of ['modules/cad/model-booklet.mjs','modules/gallery/exports.js']){
    await p.route('**/'+name+'*',r=>r.fulfill({path:path.join(root,name),contentType:'text/javascript'}));
  }
  await p.evaluate(()=>{
    window.drawn=[];
    const original=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(value,...args){
      if(this.canvas.width===900&&this.canvas.height===1273)drawn.push([value,this.direction]);
      return original.call(this,value,...args);
    };
  });
  await btn(p,'circle').first().click();await btn(p,'files').click();await btn(p,'modelBooklet').click();
  const dialog=p.locator('dialog[data-model-booklet]');
  await dialog.locator('textarea').fill(Array.from({length:40},(_,i)=>'تعليمات الورشة '+i).join('\n'));
  const [file]=await Promise.all([p.waitForEvent('download'),dialog.getByRole('button',{name:'تنزيل PDF'}).click()]);
  const bytes=await require('node:fs/promises').readFile(await file.path());
  assert.match(bytes.toString('latin1'),/\/Count [2-9]/);assert.match(file.suggestedFilename(),/\.pdf$/);
  assert.ok(await p.evaluate(()=>drawn.some(([s,d])=>s.includes('أبعاد المسقط')&&s.includes('mm')&&d==='rtl')));
  assert.ok(await p.evaluate(()=>drawn.some(([s])=>s==='تعليمات الورشة 39')));
  if(process.env.BOOKLET_PDF_OUTPUT)await file.saveAs(process.env.BOOKLET_PDF_OUTPUT);
});
test('compiled quick drawing picker loads on demand and invokes a native CAD command',async t=>{
  if(process.env.BROWSER_ENGINE==='webkit')return t.skip('Release bundle benchmark uses Chromium software WebGL');
  if(!require('node:fs').existsSync(path.join(root,'device-tools-flutter/cad.html')))return t.skip('Build the matching Dart bundle first');
  const p=await fixture(t,{canvasRoute:true,width:390,height:844,language:'ar'});
  let assets=0;
  await p.route('**/modules/cad/quick-tools.mjs*',route=>route.fulfill({path:path.join(root,'modules/cad/quick-tools.mjs'),contentType:'text/javascript'}));
  await p.route('**/device-tools-flutter/**',async route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    assets++;
    const file=path.join(root,name);
    if(!require('node:fs').existsSync(file))return route.abort();
    const types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.wasm':'application/wasm','.json':'application/json','.otf':'font/otf','.ttf':'font/ttf'};
    await route.fulfill({path:file,contentType:types[path.extname(file)]||'application/octet-stream'});
  });
  assert.equal(assets,0);
  const before=performance.now(),ruler=await btn(p,'ruler').first().getAttribute('aria-label');
  await btn(p,'quickDrawingTools').click();
  await p.locator('dialog[data-cad-quick-tools][open]').waitFor();
  const initial=Math.round(performance.now()-before);
  const iframe=p.frameLocator('[data-cad-quick-tools] iframe');
  await iframe.locator('flutter-view').waitFor({timeout:20000});
  await iframe.locator('flt-semantics-placeholder').evaluate(n=>n.click());
  const tile=iframe.getByText(ruler,{exact:true});await tile.waitFor();
  const loaded=Math.round(performance.now()-before);
  await tile.click();
  await p.locator('.wf-cad[data-tool=ruler]').waitFor();
  await p.locator('dialog[data-cad-quick-tools]').waitFor({state:'detached'});
  t.diagnostic('Cold simulated mobile: HTML '+initial+' ms, compiled Flutter '+loaded+' ms');
});
test('holding a drawing icon reveals its accessible label without activating it; a subsequent tap acts once',async t=>{
  if(process.env.BROWSER_ENGINE==='webkit')return t.skip('Chromium CDP provides native long-press input');
  const p=await fixture(t,{canvasRoute:true,width:390,height:844});
  await btn(p,'panel').first().click();
  const undo=p.locator('.cad-quick-tools [data-cad-action=undo]'),rect=await undo.boundingBox();
  const cdp=await p.context().newCDPSession(p);
  const xy={id:1,x:rect.x+rect.width/2,y:rect.y+rect.height/2};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[xy]});
  await p.getByRole('tooltip').waitFor();
  assert.equal(await p.getByRole('tooltip').textContent(),await undo.getAttribute('aria-label'));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await p.locator('[data-cad-shape]').count(),1);
  await undo.tap();assert.equal(await p.locator('[data-cad-shape]').count(),0);
});
test('render direction locally recommends a shot and changes the live camera and light only after Apply',async t=>{
  const p=await fixture(t);
  await btn(p,'circle').first().click();await chooseView(p,'realisticView');
  const light=field(p,'previewLight');
  const initial=await light.inputValue();
  const face=p.locator('polygon[data-solid-face]').first();
  await face.waitFor();const points=await face.getAttribute('points');
  await p.evaluate(()=>Object.defineProperty(window,'LanguageModel',{configurable:true,value:undefined}));
  await btn(p,'renderDirector').click();
  const dialog=p.locator('[data-render-director]');
  await dialog.getByRole('textbox').fill('Highlight the grain on the surface');
  await dialog.getByRole('button',{name:'Suggest settings'}).click();
  await dialog.getByText(/Local preset.*Surface detail/).waitFor();
  assert.equal(await light.inputValue(),initial);
  await dialog.getByRole('button',{name:'Apply to preview'}).click();
  assert.equal(await light.inputValue(),'74');
  await p.waitForFunction(previous=>document.querySelector('polygon[data-solid-face]')?.getAttribute('points')!==previous,points);
  await dialog.waitFor({state:'detached'});
});
test('chair arm and back buttons create editable semicircular outlines with a square opposite end',async t=>{
  const p=await fixture(t),drawer=p.locator('.cad-command-drawer');
  await btn(p,'dEnd').click();
  const shape=p.locator('.cad-board .cad-part.is-active path[data-cad-shape=rounded]');
  assert.match(await shape.getAttribute('d'),/ A 110 110 /);
  const inspector=p.locator('.cad-inspector');
  await inspector.locator('[data-cad-field=height]').fill('240');
  await inspector.locator('[data-cad-action=apply]').click();
  assert.match(await shape.getAttribute('d'),/ A 120 120 /);
  if(!await drawer.evaluate(n=>n.open))await drawer.locator('summary').first().click();
  await btn(p,'dBack').click();
  assert.equal(await inspector.locator('[data-cad-field=cornerStyle]').inputValue(),'dTop');
  assert.match(await shape.getAttribute('d'),/ A 260 260 /);
  await inspector.locator('[data-cad-field=cornerStyle]').selectOption('dBottom');
  await inspector.locator('[data-cad-action=apply]').click();
  assert.equal(await inspector.locator('[data-cad-field=cornerStyle]').inputValue(),'dBottom');
});
test('racetrack resizing preserves tangent arcs and the two-point ruler measures exact snapped endpoints',async t=>{
  const p=await fixture(t);
  await p.locator('[data-cad-action="capsule"]').click();
  const part=p.locator('.cad-board [data-cad-shape=rounded]');
  assert.equal(await part.getAttribute('rx'),'300');
  const inspector=p.locator('.cad-inspector');
  await inspector.locator('[data-cad-field=height]').fill('480');
  await inspector.locator('[data-cad-action=apply]').click();
  assert.equal(await part.getAttribute('rx'),'240');
  const drawer=p.locator('.cad-command-drawer');
  if(!await drawer.evaluate(el=>el.open))await drawer.locator('summary').first().click();
  await p.locator('[data-cad-action=ruler]').click();
  const taps=await part.evaluate(element=>{
    const box=element.getBBox(),mat=element.getScreenCTM();
    return [box.x,box.x+box.width].map(x=>{
      const point=new DOMPoint(x,box.y+box.height/2).matrixTransform(mat);return [point.x+2,point.y+1];
    });
  });
  for(const [x,y] of taps)await p.mouse.click(x,y);
  assert.equal(await p.locator('[data-cad-ruler] text').textContent(),'1,200 mm');
  assert.equal(await part.getAttribute('width'),'1200');
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('[data-cad-ruler]').count(),0);
});
test('camera fills phone viewport, previews a live test stream and captures a frame',async t=>{
  const p=await fixture(t,{language:'ar',width:390});
  if(!await p.evaluate(()=>!!navigator.mediaDevices&&typeof HTMLCanvasElement.prototype.captureStream==='function'))return t.skip('Camera capture unavailable in this browser runtime');
  await p.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const source=document.createElement('canvas');source.width=640;source.height=480;
      const stream=source.captureStream(10);window.testCameraStream=stream;
      const ctx=source.getContext('2d');let color=false;
      const feed=setInterval(()=>{
        if(stream.getTracks().every(track=>track.readyState==='ended')){clearInterval(feed);return;}
        ctx.fillStyle=(color=!color)?'#777':'#888';ctx.fillRect(0,0,640,480);
      },40);
      return stream;
    };
  });
  await p.locator('[data-cad-action="scanFromModes"]').click();
  const camera=p.locator('.cad-camera[open]');
  assert.ok((await camera.boundingBox()).height>=840);
  assert.ok((await camera.locator('video').boundingBox()).height>600);
  const fit=camera.locator('[data-cad-action="cameraFit"]'),video=camera.locator('video');
  assert.equal(await video.evaluate(n=>getComputedStyle(n).objectFit),'cover');
  await fit.click();
  assert.equal(await fit.getAttribute('aria-pressed'),'true');
  assert.equal(await video.evaluate(n=>getComputedStyle(n).objectFit),'contain');
  await fit.click();
  assert.equal(await fit.getAttribute('aria-pressed'),'false');
  await camera.locator('[data-cad-action="takePhoto"]').click({timeout:8000});
  await p.locator('dialog[open] canvas').waitFor();
  assert.equal(await p.evaluate(()=>window.testCameraStream.getTracks()[0].readyState),'ended');
});
function buttonLocator(page,locator){
  return new Proxy(locator,{get(target,key){
    if(key==='click'||key==='tap')return async (...args)=>{
      const node=target.first();
      if(await node.count()&&!await node.isVisible()){
        const drawer=page.locator('.cad-command-drawer');
        if(await node.evaluate(el=>!!el.closest('.cad-command-drawer'))&&!await drawer.evaluate(el=>el.open))await drawer.locator('summary').first().click();
        if(await node.evaluate(el=>!!el.closest('dialog.cad-catalog-picker:not([open])')))await drawer.locator('[data-cad-action=templates]').click();
      }
      return target[key](...args);
    };
    if(['first','last','nth'].includes(key))return (...args)=>buttonLocator(page,target[key](...args));
    const value=target[key];return typeof value==='function'?value.bind(target):value;
  }});
}
const btn=(p,k)=>buttonLocator(p,p.locator('[data-cad-action="'+k+'"]'));
async function openCanvasTools(page,section){
  const drawer=page.locator('.cad-command-drawer');
  if(!await drawer.evaluate(n=>n.open))await drawer.locator(':scope > summary').tap();
  await drawer.locator('.cad-section-jump').selectOption(section);
  return drawer;
}
async function addCanvasPanel(page){
  const drawer=await openCanvasTools(page,'draw');
  await drawer.locator('[data-cad-action=panel]').tap();
  if(await drawer.evaluate(n=>n.open))await drawer.locator('.cad-drawer-header [data-cad-action=closeToolPanel]').tap();
}
async function openAllTemplates(page){
  const drawer=await openCanvasTools(page,'templates');
  await drawer.locator('[data-cad-action=templates]').tap();
}
async function openSofaTemplates(page){
  if(await page.locator('#page-cad').count())await openAllTemplates(page);
  else await btn(page,'templates').click();
  await page.locator('.cad-catalog-picker[open] [data-cad-action=sofaTemplates]').tap();
}
const field=(p,k)=>p.locator('[data-cad-field="'+k+'"]');
async function chooseSeatingFamily(page,key){
  const pick=page.locator('dialog[open] [data-seating-family]');
  if(await pick.inputValue()!==key)await pick.selectOption(key);
  await page.waitForFunction(k=>document.querySelector('dialog[open] [data-seating-family]')?.value===k,key);
}
async function openSeatingFamily(page,key){
  await btn(page,'sofaAssembly').click();
  await chooseSeatingFamily(page,key);
}
async function chooseSeatingPage(page,key){
  await page.locator('dialog[open] [data-seating-tab="'+key+'"]').click();
}
test('assembly measurements, placement, joint records and STEP use common millimetres',async t=>{
  const p=await fixture(t,{width:1100});
  const core=require('../cad-core.js'),project=core.emptyProject('Test assembly');
  const panel={type:'panel',width:100,height:60,thickness:18,quantity:1,material:'',x:0,y:0};
  project.parts=[{...panel,id:'a',name:'Board A'},{...panel,id:'b',name:'Board B',x:400,pose:{origin:[0,200,0],rotation:[90,0,0]}}];
  await p.locator('[data-file="project"]').setInputFiles({name:'assembly.markcad.json',mimeType:'application/json',buffer:Buffer.from(core.exportProject(project))});
  await chooseView(p,'photo3d');
  const preview=p.locator('.cad-inline-preview');
  const orbit=preview.locator('.cad-orbit-surface');
  await orbit.locator('[data-solid-face]').first().waitFor();
  const span=()=>orbit.evaluate(n=>n.viewBox.baseVal.width);
  const initialSpan=await span();
  await orbit.press('ArrowRight');
  assert.equal(await span(),initialSpan);
  const anchor=await orbit.evaluate(n=>{
    const r=n.getBoundingClientRect(),x=r.left+r.width*.7,y=r.top+r.height*.4;
    const p=new DOMPoint(x,y).matrixTransform(n.getScreenCTM().inverse());
    return {x,y,u:p.x,v:p.y};
  });
  await p.mouse.move(anchor.x,anchor.y);await p.mouse.wheel(0,-100);
  await p.waitForFunction(initial=>document.querySelector('.cad-orbit-surface').viewBox.baseVal.width<initial,initialSpan);
  const screen=await orbit.evaluate((n,{u,v})=>{
    const p=new DOMPoint(u,v).matrixTransform(n.getScreenCTM());return [p.x,p.y];
  },anchor);
  assert.ok(Math.hypot(screen[0]-anchor.x,screen[1]-anchor.y)<1);
  await orbit.press('Home');
  const inspect=()=>preview.getByText('Measure and assemble',{exact:true}).click();
  async function setPoints(){
    await inspect();await preview.getByText('Choose a vertex',{exact:true}).first().click();
    await field(p,'anchorPart').selectOption('a');await field(p,'anchorVertex').selectOption('0,0,mid');await btn(p,'addAnchor').click();
    await field(p,'anchorPart').selectOption('b');await field(p,'anchorVertex').selectOption('0,0,mid');await btn(p,'addAnchor').click();
  }
  await setPoints();assert.match(await preview.locator('output.cad-status').innerText(),/Distance 200 mm/);
  await field(p,'jointType').selectOption('dowel');await btn(p,'recordJoint').click();
  await setPoints();assert.match(await preview.locator('li').innerText(),/Wooden dowel.*Board A.*Board B/);
  await btn(p,'mateAnchors').click();await setPoints();
  assert.match(await preview.locator('output.cad-status').innerText(),/Distance 0 mm/);
  const [file]=await Promise.all([p.waitForEvent('download'),btn(p,'exportAssemblyStep').click()]);
  const step=await require('node:fs/promises').readFile(await file.path(),'utf8');
  assert.equal((step.match(/MANIFOLD_SOLID_BREP\(/g)||[]).length,2);
  assert.equal((step.match(/CLOSED_SHELL\(/g)||[]).length,2);
  await btn(p,'clearAnchors').click();await btn(p,'measurePoints').click();
  const top=preview.locator('[data-scene-part="a"] [data-solid-face="top"]');
  await top.scrollIntoViewIfNeeded();
  const pointer=await top.evaluate(node=>{const box=node.getBBox(),p=new DOMPoint(box.x+box.width/2,box.y+box.height/2).matrixTransform(node.getScreenCTM());return [p.x,p.y];});
  await p.mouse.click(...pointer);assert.match(await preview.locator('output.cad-status').innerText(),/^A \(/);
});
test('perspective correction preserves reference and outline across restore',async t=>{
  const p=await fixture(t,{language:'en',width:390});
  const encoded=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=300;c.height=200;const g=c.getContext('2d');g.fillStyle='#abc';g.fillRect(0,0,300,200);return c.toDataURL('image/png').split(',')[1];});
  await btn(p,'photoTrace').click();const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').click()]);
  await chooser.setFiles({name:'piece.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')});
  const dialog=p.locator('.cad-photo-flow[open]'),canvas=dialog.locator('canvas');await canvas.waitFor();
  async function tap(x,y){await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();await p.mouse.click(box.x+x/300*box.width,box.y+y/200*box.height);}
  for(const point of [[70,50],[170,50],[80,70],[180,70],[180,130],[80,130]])await tap(...point);
  await dialog.locator('[data-cad-field="photoDistance"]').fill('100');
  const original=await dialog.locator('.cad-photo-measurement').textContent();
  const panel=dialog.locator('details:has([data-cad-action="perspectiveMark"])');await panel.locator('summary').click();
  await panel.locator('[data-cad-field="perspectiveWidth"]').fill('290');await panel.locator('[data-cad-field="perspectiveHeight"]').fill('190');
  await panel.locator('[data-cad-action="perspectiveMark"]').click();for(const corner of [[5,5],[295,5],[295,195],[5,195]])await tap(...corner);
  await panel.locator('[data-cad-action="perspectiveApply"]').click();await panel.locator('[data-cad-action="perspectiveReset"]').waitFor();
  assert.equal(await dialog.locator('[data-cad-field="photoDistance"]').inputValue(),'100');
  assert.ok(await canvas.evaluate(node=>node.width===300&&node.height===197));
  await panel.locator('[data-cad-action="perspectiveReset"]').click();
  await p.waitForFunction(()=>document.querySelector('.cad-photo-flow canvas')?.height===200);
  assert.equal(await dialog.locator('[data-cad-field="photoDistance"]').inputValue(),'100');
  assert.equal(await dialog.locator('.cad-photo-measurement').textContent(),original);
  await dialog.locator('[data-cad-field="photoThickness"]').fill('18');
  await dialog.locator('[data-cad-action="photoApply"]').click();assert.equal(await p.locator('[data-cad-shape="outline"]').count(),1);
  const values=(await field(p,'vertices').inputValue()).split('\n').map(line=>line.split(',').map(Number));
  const width=Math.max(...values.map(q=>q[0]))-Math.min(...values.map(q=>q[0])),height=Math.max(...values.map(q=>q[1]))-Math.min(...values.map(q=>q[1]));
  assert.ok(Math.abs(width-100)<1&&Math.abs(height-60)<1,`restored size ${width} × ${height}`);
});
test('invalid perspective selections never replace the photo or its reference',async t=>{
  const p=await fixture(t,{language:'en',width:390});
  const encoded=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=300;c.height=200;return c.toDataURL('image/png').split(',')[1];});
  await btn(p,'photoTrace').click();const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').click()]);
  await chooser.setFiles({name:'piece.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')});
  const dialog=p.locator('.cad-photo-flow[open]'),canvas=dialog.locator('canvas');await canvas.waitFor();
  async function tap(x,y){await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();await p.mouse.click(box.x+x/300*box.width,box.y+y/200*box.height);}
  await tap(20,20);await tap(280,180);await dialog.locator('[data-cad-field="photoDistance"]').fill('100');
  const panel=dialog.locator('details:has([data-cad-action="perspectiveMark"])');await panel.locator('summary').click();
  await panel.locator('[data-cad-field="perspectiveWidth"]').fill('200');await panel.locator('[data-cad-field="perspectiveHeight"]').fill('100');
  await panel.locator('[data-cad-action="perspectiveMark"]').click();for(const corner of [[5,5],[295,195],[295,5],[5,195]])await tap(...corner);
  await panel.locator('[data-cad-action="perspectiveApply"]').click();await panel.getByText(/Correction failed/).waitFor();
  assert.ok(await canvas.evaluate(node=>node.width===300&&node.height===200));assert.equal(await dialog.locator('[data-cad-field="photoDistance"]').inputValue(),'100');
  await panel.locator('[data-cad-action="perspectiveMark"]').click();for(const corner of [[50,50],[250,50],[250,150],[50,150]])await tap(...corner);
  await panel.locator('[data-cad-action="perspectiveApply"]').click();await panel.getByText(/must contain the existing outline/).waitFor();
  assert.ok(await canvas.evaluate(node=>node.width===300&&node.height===200));assert.equal(await dialog.locator('[data-cad-field="photoDistance"]').inputValue(),'100');
});
test('corrected photo can be segmented, calibrated and exported as DXF',async t=>{
  const p=await fixture(t,{language:'en',width:390});
  await p.evaluate(()=>{
    if(typeof window.OffscreenCanvas==='undefined')window.OffscreenCanvas=class{};
    window.stubPhotoWorker(class{
      postMessage(data){const w=data.image.width,h=data.image.height;data.image.close();setTimeout(()=>this.onmessage({data:{width:w,height:h,boundary:[[w*.2,h*.2],[w*.8,h*.2],[w*.8,h*.8],[w*.2,h*.8]]}}),0);}
      terminate(){}
    });
  });
  const encoded=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=300;c.height=200;const g=c.getContext('2d');g.fillStyle='#ddd';g.fillRect(0,0,300,200);return c.toDataURL('image/png').split(',')[1];});
  await btn(p,'photoTrace').click();const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').click()]);
  await chooser.setFiles({name:'piece.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')});
  const dialog=p.locator('.cad-photo-flow[open]'),canvas=dialog.locator('canvas');await canvas.waitFor();
  const panel=dialog.locator('details:has([data-cad-action="perspectiveMark"])');await panel.locator('summary').click();
  await panel.locator('[data-cad-field="perspectiveWidth"]').fill('290');await panel.locator('[data-cad-field="perspectiveHeight"]').fill('190');
  await panel.locator('[data-cad-action="perspectiveMark"]').click();
  for(const [x,y] of [[5,5],[295,5],[295,195],[5,195]]){await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();await p.mouse.click(box.x+x/300*box.width,box.y+y/200*box.height);}
  await panel.locator('[data-cad-action="perspectiveApply"]').click();await panel.locator('[data-cad-action="perspectiveReset"]').waitFor();
  await dialog.locator('[data-cad-action="photoAiAuto"]').click();await p.waitForFunction(()=>document.querySelector('.cad-photo-flow .cad-status')?.textContent.includes('outer outline'));
  await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();await p.mouse.click(box.x+box.width*.25,box.y+box.height*.5);await p.mouse.click(box.x+box.width*.75,box.y+box.height*.5);
  await dialog.locator('[data-cad-field="photoThickness"]').fill('18');
  await dialog.locator('[data-cad-field="photoDistance"]').fill('100');await dialog.locator('[data-cad-action="photoApply"]').click();
  assert.equal(await p.locator('[data-cad-shape="outline"]').count(),1);
  await btn(p,'files').click();const [download]=await Promise.all([p.waitForEvent('download'),btn(p,'exportDxf').click()]);
  assert.match(download.suggestedFilename(),/\.dxf$/i);const content=await require('node:fs/promises').readFile(await download.path(),'utf8');assert.match(content,/LWPOLYLINE/);
});
test('photo detection uses compatible canvas when OffscreenCanvas is unavailable',async t=>{
  const p=await fixture(t,{language:'en',width:390});
  await p.route('**/cad-photo-main.mjs',route=>route.fulfill({contentType:'text/javascript',body:`
    export async function detectPhotoOnMain(image,options){
      options.checkCancelled();
      const width=image.width,height=image.height;
      const isolated=await createImageBitmap(image);
      return {width,height,isolated,boundary:[[10,10],[width-10,10],[width-10,height-10],[10,height-10]]};
    }
  `}));
  await p.evaluate(()=>{window.OffscreenCanvas=undefined;window.stubPhotoWorker(class{constructor(){throw Error('Worker must not be used');}});});
  await btn(p,'photoTrace').click();
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').click()]);
  await chooser.setFiles(path.join(root,'assets/galeri-tr/tv-card.webp'));
  const dialog=p.locator('dialog.cad-photo-flow');await dialog.locator('canvas').waitFor();
  await dialog.locator('[data-cad-action="photoAiAuto"]').click();
  await dialog.locator('[data-cad-action="photoRestore"]').waitFor();
  assert.equal(await dialog.locator('[data-cad-action="photoAiAuto"]').isEnabled(),true);
});
test('precise touch drag retains its grab offset and scene nodes, snaps, cancels and undoes in one step',async t=>{
  if(process.env.BROWSER_ENGINE==='webkit')return t.skip('Real touch input uses Chromium CDP');
  const p=await fixture(t,{width:390,height:844});
  await btn(p,'panel').click();
  const drawer=p.locator('.cad-command-drawer');
  if(!await drawer.evaluate(n=>n.open))await drawer.locator('summary').first().click();
  await field(p,'dragIncrement').selectOption('5');
  if(await drawer.evaluate(n=>n.open))await drawer.locator('summary').first().click();
  const board=p.locator('.cad-board');await board.scrollIntoViewIfNeeded();
  const start=await board.evaluate(b=>{
    const shape=b.querySelector('[data-cad-shape]'),box=shape.getBBox(),m=b.getScreenCTM();
    const at=new DOMPoint(box.x+box.width*.37,box.y+box.height*.57).matrixTransform(m);
    window.dragBench={original:shape,rebuilds:0};
    window.dragWatch=new MutationObserver(rows=>{dragBench.rebuilds+=rows.length;});
    dragWatch.observe(b,{childList:true});
    return {x:at.x,y:at.y,scale:m.a,origX:box.x};
  });
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{id:1,x,y,radiusX:5,radiusY:5,force:1}]});
  await touch('touchStart',start.x,start.y);
  for(let i=1;i<=8;i++)await touch('touchMove',start.x+5*i,start.y);
  const sampled=await board.evaluate(async b=>{
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
    const g=b.querySelector('[data-part-id]');
    return {rebuilds:dragBench.rebuilds,same:dragBench.original===b.querySelector('[data-cad-shape]'),x:g.transform.baseVal[0].matrix.e};
  });
  const expected=Math.round((40/start.scale)/5)*5;
  assert.equal(sampled.rebuilds,0);assert.equal(sampled.same,true);assert.equal(sampled.x,expected);
  await touch('touchCancel');
  assert.equal(Number(await field(p,'x').inputValue()),start.origX);
  await touch('touchStart',start.x,start.y);
  await touch('touchMove',start.x+40,start.y);
  await touch('touchEnd');
  assert.equal(Number(await field(p,'x').inputValue()),start.origX+expected);
  await field(p,'x').fill('52.375');
  await p.locator('.cad-inspector [data-cad-action="apply"]').click();
  assert.equal(Number(await field(p,'x').inputValue()),52.375);
  if(!await drawer.evaluate(n=>n.open))await drawer.locator('summary').first().click();
  await btn(p,'undo').click();assert.equal(Number(await field(p,'x').inputValue()),start.origX+expected);
  await btn(p,'undo').click();assert.equal(Number(await field(p,'x').inputValue()),start.origX);
});
test('two-finger pinch and pan preserve drawing, undo and scroll mode',async t=>{
  if(process.env.BROWSER_ENGINE==='webkit')return t.skip('Real two-contact injection uses Chromium CDP');
  const p=await fixture(t,{language:'en',width:390});await btn(p,'panel').click();
  const index=require('fs').readFileSync(path.join(root,'index.html'),'utf8');
  const handlers=index.match(/document\.addEventListener\('gesturestart',[\s\S]*?\}, \{ passive: false \}\);/)?.[0];assert.ok(handlers);
  await p.evaluate(code=>{const host=document.querySelector('#cad');host.id='page-cad';host.classList.add('active');(0,eval)(code);},handlers);
  const board=p.locator('.cad-board');await board.scrollIntoViewIfNeeded();
  const rect=await board.boundingBox(),cx=rect.x+rect.width*.5,cy=Math.min(700,rect.y+rect.height*.45);
  const cdp=await p.context().newCDPSession(p),touch=(id,x,y)=>({id,x,y,radiusX:5,radiusY:5,force:1});
  async function start(){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch(1,cx-40,cy)]});await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch(1,cx-40,cy),touch(2,cx+40,cy)]});}
  async function move(){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[touch(1,cx-60,cy+20),touch(2,cx+80,cy+20)]});await p.waitForTimeout(50);}
  const before=await board.getAttribute('viewBox'),x=await field(p,'x').inputValue();
  await start();await move();await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const after=await board.getAttribute('viewBox');assert.notEqual(after,before);
  assert.ok(Number(after.split(' ')[2])<Number(before.split(' ')[2]));assert.equal(await field(p,'x').inputValue(),x);
  assert.equal(await p.locator('[data-cad-shape]').count(),1);
  await start();await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[touch(1,cx-25,cy+20),touch(2,cx+55,cy+20)]});await p.waitForTimeout(50);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});const panned=await board.getAttribute('viewBox');
  assert.notEqual(panned,after);assert.ok(Math.abs(Number(panned.split(' ')[2])-Number(after.split(' ')[2]))<1e-6);
  await start();await move();await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await p.waitForTimeout(30);
  assert.equal(await board.getAttribute('viewBox'),panned);
  await btn(p,'outline').click();await p.touchscreen.tap(cx,cy);const draft=await field(p,'vertices').inputValue();
  await start();await move();await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await field(p,'vertices').inputValue(),draft);await p.locator('.cad-trace-actions [data-cad-action="cancel"]').click();
  await btn(p,'undo').click();assert.equal(await p.locator('[data-cad-shape]').count(),0);
  await btn(p,'scroll').click();assert.match(await board.evaluate(el=>getComputedStyle(el).touchAction),/pan-y/);
  const scrollBefore=await board.getAttribute('viewBox');await start();await move();await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await board.getAttribute('viewBox'),scrollBefore);
});
test('starting a two-finger gesture over another part retains the previous selection',async t=>{
  if(process.env.BROWSER_ENGINE==='webkit')return t.skip('Real two-contact injection uses Chromium CDP');
  const p=await fixture(t,{language:'en',width:1100});await btn(p,'panel').click();await btn(p,'panel').click();
  const shapes=p.locator('[data-cad-shape="panel"]');await shapes.first().click();
  const selected=await p.locator('.cad-part.is-active').getAttribute('data-part-id');
  const box=await shapes.nth(1).boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2;
  const cdp=await p.context().newCDPSession(p),point=(id,x,y)=>({id,x,y,radiusX:5,radiusY:5,force:1});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(1,cx,cy)]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(1,cx,cy),point(2,cx+20,cy+20)]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(1,cx-10,cy),point(2,cx+30,cy+20)]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await p.locator('.cad-part.is-active').getAttribute('data-part-id'),selected);
  assert.equal(await shapes.count(),2);
});
test('outline angle preview preserves its edge length and supports apply and undo',async t=>{
  const p=await fixture(t,{language:'en',width:1100});
  await btn(p,'outline').click();await field(p,'vertices').fill('0, 0\n300, 0\n300, 200\n0, 200');
  await p.locator('.cad-inspector [data-cad-action="closeOutline"]').click();
  const angle=field(p,'interiorAngle');assert.equal(await angle.inputValue(),'90');
  await angle.fill('60');await btn(p,'anglePreview').click();
  const preview=(await field(p,'vertices').inputValue()).split('\n').map(row=>row.split(',').map(Number));
  assert.ok(Math.abs(Math.hypot(preview[1][0]-preview[0][0],preview[1][1]-preview[0][1])-300)<1e-7);
  assert.deepEqual(preview[2],[300,200]);assert.deepEqual(preview[3],[0,200]);
  await p.locator('.cad-inspector [data-cad-action="apply"]').click();
  assert.ok(Math.abs(Number(await field(p,'interiorAngle').inputValue())-60)<.001);
  await btn(p,'undo').click();assert.equal(await field(p,'interiorAngle').inputValue(),'90');
  const before=await field(p,'vertices').inputValue();await field(p,'interiorAngle').fill('180');await btn(p,'anglePreview').click();
  assert.equal(await field(p,'vertices').inputValue(),before);
  await field(p,'interiorAngle').fill('270');await btn(p,'anglePreview').click();
  assert.equal(await field(p,'vertices').inputValue(),before);
  await field(p,'vertices').fill('0, 0\n0, 200\n300, 200\n300, 0');await p.locator('.cad-inspector [data-cad-action="apply"]').click();
  await field(p,'interiorAngle').fill('60');await btn(p,'anglePreview').click();
  const reversed=(await field(p,'vertices').inputValue()).split('\n').map(row=>row.split(',').map(Number));
  assert.ok(Math.abs(Math.hypot(...reversed[1])-200)<1e-7);assert.deepEqual(reversed[2],[300,200]);
});
async function chooseView(p,key){
  const menu=p.locator('.cad-view-tools .cad-mode-switch');
  await menu.locator('[data-cad-action="'+key+'"]').click();
}
test('on-canvas sketch tools constrain and undo real points, stay compact, and save the resulting outline',async t=>{
  const p=await fixture(t,{width:320,height:640,language:'ar',canvasRoute:true,drawerOpen:false});
  await btn(p,'sketcher').click();
  const palette=p.locator('.cad-sketch-palette'),board=p.locator('.cad-board'),options=palette.locator('.cad-sketch-options');
  const tool=key=>palette.locator('[data-cad-action="'+key+'"]');
  assert.equal(await options.isVisible(),false);
  await tool('sketchPalette').click();
  assert.equal(await options.isVisible(),true);
  if(process.env.CAD_SKETCH_CAPTURE)await p.screenshot({path:path.join(process.env.CAD_SKETCH_CAPTURE,'sketch-tools-phone.png')});
  const fits=async()=>{
    const [b,s]=await Promise.all([board.boundingBox(),palette.boundingBox()]);
    assert.ok(s.width>0&&s.x>=-1&&s.x+s.width<=await p.evaluate(()=>innerWidth)+1);
    assert.ok(s.width*s.height<b.width*b.height*.62,'Most of the drawing remains visible');
    const handle=await p.locator('.cad-command-drawer > summary').boundingBox();
    assert.ok(handle.x+handle.width<=s.x||s.x+s.width<=handle.x||handle.y+handle.height<=s.y||s.y+s.height<=handle.y,'Main tool handle stays outside the expanded palette');
    for(const button of await palette.locator('.cad-sketch-bar button').all())assert.ok((await button.boundingBox()).height>=44);
  };
  await fits();
  const at=async(x,y)=>{
    await field(p,'sketchPointX').fill(String(x));await field(p,'sketchPointY').fill(String(y));await tool('sketchAddPoint').click();
  };
  await at(0,0);
  await tool('sketchHorizontal').click();await field(p,'sketchPaletteLength').fill('100');
  await at(125,0);
  assert.equal(await field(p,'vertices').inputValue(),'0, 0');
  await at(100,0);await field(p,'sketchPaletteLength').fill('');
  await tool('sketchVertical').click();await at(100,100);
  await tool('sketchPaletteSnap').click();assert.equal(await tool('sketchPaletteSnap').getAttribute('aria-pressed'),'true');
  await tool('sketchLastPoint').click();assert.equal((await field(p,'vertices').inputValue()).split('\n').length,2);
  await p.setViewportSize({width:844,height:390});await fits();
  await at(100,80);await tool('sketchFree').click();await at(0,80);
  await board.focus();await p.keyboard.press('Escape');assert.equal(await options.isVisible(),false);
  await board.focus();await p.keyboard.press('Escape');
  assert.equal(await p.locator('.wf-cad').getAttribute('data-tool'),'outline');
  assert.equal((await field(p,'vertices').inputValue()).split('\n').length,4);
  await board.focus();await p.keyboard.press('Enter');
  assert.equal(await palette.isVisible(),false);
  const result=p.locator('[data-cad-shape="outline"]');await result.waitFor();
  const coordinates=await field(p,'vertices').inputValue();
  assert.match(coordinates,/100, 80/);
  assert.match(coordinates,/0, 80/);
});

test('Arabic phone repeats a selected part, rejects invalid and pending edits, and undoes the whole pattern',async t=>{
  const p=await fixture(t,{width:320,height:740,language:'ar',canvasRoute:true,drawerOpen:false});
  await addCanvasPanel(p);await btn(p,'modelTree').tap();
  const pattern=p.locator('.cad-linear-pattern'),heading=pattern.locator('summary');
  await heading.tap();assert.equal(await heading.innerText(),'تكرار خطي');
  const create=btn(p,'patternCreate'),shapes=p.locator('.cad-board [data-cad-shape]');
  const w=Number(await field(p,'width').inputValue()),x=Number(await field(p,'x').inputValue());
  await field(p,'patternCount').fill('0');await create.tap();assert.equal(await shapes.count(),1);
  await field(p,'patternCount').fill('2');await field(p,'patternGap').fill('12.5');
  await field(p,'partName').fill('مسودة');await create.tap();assert.equal(await shapes.count(),1);
  assert.equal(await field(p,'partName').inputValue(),'مسودة');
  await p.locator('.cad-edit-actions [data-cad-action="cancel"]').tap();await heading.tap();
  await field(p,'patternCount').fill('2');await field(p,'patternGap').fill('12.5');await create.tap();
  assert.equal(await shapes.count(),3);
  const xs=await shapes.evaluateAll(nodes=>nodes.map(node=>Number(node.getAttribute('x'))));
  assert.deepEqual(xs,[x,x+w+12.5,x+(w+12.5)*2]);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await btn(p,'returnCanvas').tap();await p.locator('.cad-board').focus();await p.keyboard.press('Control+z');
  assert.equal(await shapes.count(),1);
  await p.keyboard.press('Control+y');assert.equal(await shapes.count(),3);
});

test('sketch rectangle turns two canvas taps into four orthogonal vertices and persists their constraints',async t=>{
  const p=await fixture(t,{width:1100,height:800,language:'fr',canvasRoute:true,drawerOpen:false});
  await btn(p,'sketcher').click();
  const board=p.locator('.cad-board'),palette=p.locator('.cad-sketch-palette'),vertices=field(p,'vertices');
  await board.focus();await p.keyboard.press('r');
  await btn(p,'sketchPalette').click();
  assert.equal(await btn(p,'sketchRectangle').getAttribute('aria-pressed'),'true');
  if(process.env.CAD_SKETCH_CAPTURE)await p.screenshot({path:path.join(process.env.CAD_SKETCH_CAPTURE,'sketch-tools-desktop.png')});
  await btn(p,'sketchPalette').click();
  const box=await board.boundingBox(),tap=async(fx,fy)=>board.tap({position:{x:box.width*fx,y:box.height*fy}});
  await tap(.24,.25);await tap(.68,.55);
  const v=(await vertices.inputValue()).split('\n').map(line=>line.split(',').map(Number));
  assert.equal(v.length,4);assert.ok(v[0][0]!==v[2][0]&&v[0][1]!==v[2][1]);
  assert.deepEqual(v[1],[v[2][0],v[0][1]]);assert.deepEqual(v[3],[v[0][0],v[2][1]]);
  await board.focus();await p.keyboard.press('Enter');
  assert.equal(await palette.isVisible(),false);
  await openCanvasTools(p,'files');const pending=p.waitForEvent('download');await btn(p,'save').click();
  const result=JSON.parse(await require('node:fs/promises').readFile(await (await pending).path(),'utf8'));
  assert.deepEqual(result.parts[0].edgeConstraints,[{edge:0,axis:'horizontal'},{edge:1,axis:'vertical'},{edge:2,axis:'horizontal'}]);
});

test('phone command drawer starts folded and retains state across language and size changes',async t=>{
  const p=await fixture(t,{language:'ar',width:360,drawerOpen:false});
  let drawer=p.locator('.cad-command-drawer');assert.equal(await drawer.evaluate(node=>node.open),false);
  const board=p.locator('.cad-board');assert.ok(await board.isVisible());const before=await board.boundingBox();
  await drawer.locator('summary').first().click();const after=await board.boundingBox();assert.equal(after.y,before.y);
  await btn(p,'panel').click();assert.equal(await p.locator('[data-cad-shape="panel"]').count(),1);await drawer.locator('summary').first().click();
  await p.setViewportSize({width:768,height:850});assert.equal(await drawer.evaluate(node=>node.open),true);
  await p.evaluate(()=>space.updateLanguage('en'));drawer=p.locator('.cad-command-drawer');
  assert.equal(await drawer.evaluate(node=>node.open),true);await drawer.locator('summary').first().click();
  await p.setViewportSize({width:360,height:850});await p.evaluate(()=>space.updateLanguage('ar'));drawer=p.locator('.cad-command-drawer');
  assert.equal(await drawer.evaluate(node=>node.open),false);assert.equal(await p.locator('[data-cad-shape="panel"]').count(),1);
});
test('CAD dialogs remain usable across phone, landscape, tablet and zoomed layouts',async t=>{
  for(const {width,height,zoom} of [{width:320,height:680,zoom:1},{width:360,height:740,zoom:1},{width:740,height:360,zoom:1},{width:768,height:1024,zoom:1},{width:1440,height:900,zoom:1},{width:360,height:740,zoom:2}]){
    const p=await fixture(t,{language:'ar',width,height});
    if(zoom!==1)await p.addStyleTag({content:'.wf-cad :is(button, input, select, textarea, p, summary, h3, label, span) {font-size:28px !important}'});
    async function check(dialog){
      await dialog.waitFor();
      const box=await dialog.evaluate(node=>{const b=node.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:innerWidth,height:innerHeight,overflow:node.scrollWidth-node.clientWidth};});
      assert.ok(box.left>=-1&&box.right<=width+1&&box.top>=-1&&box.bottom<=height+1&&box.overflow<=2,`${width}×${height} zoom ${zoom} ${JSON.stringify(box)}`);
      const cancel=dialog.locator('[data-cad-action="cancel"]');await cancel.scrollIntoViewIfNeeded();assert.ok(await cancel.isVisible());
    }
    await btn(p,'photoTrace').click();let dialog=p.locator('dialog.cad-camera[open]');await check(dialog);
    const [chooser]=await Promise.all([p.waitForEvent('filechooser'),dialog.locator('[data-cad-action="galleryPhoto"]').click()]);
    await chooser.setFiles(path.join(root,'assets/galeri-tr/tv-card.webp'));dialog=p.locator('dialog.cad-photo-flow[open]');await check(dialog);
    await dialog.locator('[data-cad-action="cancel"]').click();await btn(p,'panel').click();
    const target=p.locator('[data-dimension="width"]');await target.scrollIntoViewIfNeeded();
    const point=await target.boundingBox();await p.mouse.move(point.x+point.width/2,point.y+point.height/2);
    await p.mouse.down();await p.waitForTimeout(600);await p.mouse.up();
    dialog=p.locator('dialog[open]').filter({has:p.locator('[data-cad-field="quickDimension"]')});await check(dialog);await dialog.locator('[data-cad-action="cancel"]').click();
    await chooseView(p,'photo3d');await p.locator('.cad-inline-preview svg polygon').first().waitFor();await chooseView(p,'drawingView');
    await btn(p,'sheetLayout').first().click();dialog=p.locator('dialog.cad-sheet-dialog[open]');await check(dialog);await dialog.locator('[data-cad-action="cancel"]').click();
  }
});
test('real CAD exit dialog fits RTL viewports and large text',async t=>{
  for(const [width,height,large] of [[320,680,false],[360,740,false],[740,360,false],[768,1024,false],[1440,900,false],[360,740,true]]){
    const p=await fixture(t,{language:'ar',width,height});
    if(large)await p.evaluate(()=>{const style=document.createElement('style');style.textContent='.wf-cad :is(h2,p,button){font-size:28px!important}';document.head.append(style);});
    await p.evaluate(()=>{
      document.documentElement.dataset.wfAccountState='ready';const actor={id:'x',status:'active',role:'owner',sessionVersion:1,permissions:[]};
      window.WFAccountAccess={service:{getSnapshot:()=>({currentAccount:actor})},isRemote:()=>true};
      window.WFAccountPolicy={canRoute:()=>true,can:()=>true};
      window.WFCloud={getSnapshot:()=>({authenticated:true,workspaceId:'one',userId:'x',currentAccount:actor,sessionVersion:1,authGeneration:1,role:'owner'}),getConfig:()=>({endpoint:'https://example.invalid'})};
      const host=document.querySelector('#cad');host.classList.add('active');
      window.WFCadWorkspace={mount:()=>({hasUnsavedChanges:()=>true,refreshScope(){},dispose(){}})};
      window.WFOperations={locale:()=>'ar',state:()=>({products:[]}),register:options=>{window.enterCad=options.onEnter;return {page:host,body:host};}};
      window.showPage=()=>true;
    });
    await p.addScriptTag({url:'https://cad.invalid/cad-entry.js'});await p.evaluate(()=>{enterCad();showPage('dashboard');});
    const dialog=p.locator('dialog.cad-exit-dialog[open]');await dialog.waitFor();
    const box=await dialog.evaluate(node=>{const b=node.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,overflow:node.scrollWidth-node.clientWidth};});
    assert.ok(box.left>=-1&&box.right<=width+1&&box.top>=-1&&box.bottom<=height+1&&box.overflow<=2,`${width}×${height} ${JSON.stringify(box)}`);
    const buttons=dialog.locator('button');for(let i=0;i<2;i++){await buttons.nth(i).scrollIntoViewIfNeeded();assert.ok(await buttons.nth(i).isVisible());}
  }
});
test('tall photo canvas keeps its image aspect ratio under the height limit',async t=>{
  const p=await fixture(t,{language:'ar',width:360});
  const encoded=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=300;c.height=1200;return c.toDataURL('image/png').split(',')[1];});
  await btn(p,'photoTrace').click();
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').click()]);
  await chooser.setFiles({name:'portrait.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')});
  const canvas=p.locator('dialog.cad-photo-flow canvas');await canvas.waitFor();
  const ratio=await canvas.evaluate(node=>({natural:node.width/node.height,display:node.getBoundingClientRect().width/node.getBoundingClientRect().height}));
  assert.ok(Math.abs(ratio.natural-ratio.display)<0.01,JSON.stringify(ratio));
});
test('2D ignores a delayed 3D load after switching back',async t=>{
  const p=await fixture(t,{language:'en',width:390});
  const kit=p.locator('.cad-view-tools .cad-mode-switch');
  assert.equal(await kit.locator('[data-cad-action="linearView"]').count(),0);
  assert.equal(await kit.locator('[data-cad-action="realisticView"]').isDisabled(),true);
  assert.equal(await kit.locator('[data-cad-action="photo3d"]').isEnabled(),true);
  assert.equal(await kit.locator('[data-cad-action="drawingView"]').isEnabled(),true);
  let started,release;const requestStarted=new Promise(resolve=>{started=resolve;});
  const hold=new Promise(resolve=>{release=resolve;});
  await p.route(/\/cad-face-sketch\.mjs(?:\?.*)?$/,async route=>{
    started();await hold;await route.fulfill({path:path.join(root,'cad-face-sketch.mjs'),contentType:'text/javascript'});
  });
  await btn(p,'panel').click();
  await chooseView(p,'photo3d');await requestStarted;
  await chooseView(p,'drawingView');release();await p.waitForTimeout(100);
  assert.equal(await kit.locator('[data-cad-action="drawingView"]').getAttribute('aria-pressed'),'true');
  assert.equal(await p.locator('.cad-inline-preview svg[aria-label="3D preview"] polygon').count(),0);
});
test('drawing workspace fits phone, tablet and desktop in Arabic and English',async t=>{
  for(const language of ['ar','en'])for(const width of [360,768,1440]){
    const p=await fixture(t,{language,width});await btn(p,'panel').click();
    const sizes=await p.evaluate(()=>{
      const surface=document.querySelector('.wf-cad'),drawing=surface.querySelector('.cad-drawing');
      return {overflow:surface.scrollWidth-surface.clientWidth,drawing:drawing.getBoundingClientRect().width,board:surface.querySelector('.cad-board').getBoundingClientRect().width};
    });
    assert.ok(sizes.overflow<=2,`${language} ${width} overflow ${sizes.overflow}`);
    assert.ok(sizes.drawing>250&&sizes.board>250);
    assert.ok(await p.locator('.cad-mode-switch [aria-pressed=true]').isVisible());
  }
});
test('photo flow fits Arabic phone and desktop with detection available immediately',async t=>{
  for(const width of [360,1100]){
    const p=await fixture(t,{language:'ar',width});
    await btn(p,'photoTrace').click();
    const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').click()]);
    await chooser.setFiles(path.join(root,'assets/galeri-tr/tv-card.webp'));
    const dialog=p.locator('dialog.cad-photo-flow');
    await dialog.locator('canvas').waitFor();
    assert.equal(await dialog.locator('.cad-photo-steps [aria-current="step"]').innerText(),'تحديد القطعة');
    assert.ok(await dialog.locator('[data-cad-action="photoAiAuto"]').isVisible());
    assert.ok(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
    assert.equal(await dialog.locator('.cad-photo-extra').count(),3);
  }
});
test('automatic photo outline can precede calibration and can be reset or edited',async t=>{
  const p=await fixture(t,{language:'en',width:390});
  await p.route('https://cad.invalid/cad-photo-main.mjs', route=>route.fulfill({
    contentType:'text/javascript',body:`export async function detectPhotoOnMain(image) {
      const {width:w,height:h}=image;
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d');ctx.drawImage(image,w*.2,h*.2,w*.6,h*.6,w*.2,h*.2,w*.6,h*.6);
      ctx.clearRect(w*.45,h*.45,w*.1,h*.1);
      return {width:w,height:h,isolated:await createImageBitmap(canvas),boundary:[[w*.2,h*.2],[w*.8,h*.2],[w*.8,h*.8],[w*.2,h*.8]]};
    }`
  }));
  await p.evaluate(()=>{
    window.stubPhotoWorker(class{
      async postMessage(data){
        if(data.image){this.image=data.image;window.encodedImages=(window.encodedImages||0)+1;}
        const w=this.image.width,h=this.image.height;
        const masked=document.createElement('canvas');masked.width=w;masked.height=h;
        const ctx=masked.getContext('2d');
        ctx.drawImage(this.image,0,0);
        ctx.clearRect(0,0,w*.2,h);ctx.clearRect(w*.8,0,w*.2,h);
        ctx.clearRect(0,0,w,h*.2);ctx.clearRect(0,h*.8,w,h*.2);
        ctx.clearRect(w*.45,h*.45,w*.1,h*.1);
        const isolated=await createImageBitmap(masked);
        setTimeout(()=>this.onmessage({data:{width:w,height:h,isolated,boundary:[[w*.2,h*.2],[w*.8,h*.2],[w*.8,h*.8],[w*.2,h*.8]]}}),0);
      }
      terminate(){this.image?.close();window.closedPhotoWorker=true;}
    });
  });
  await btn(p,'photoTrace').click();
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').click()]);
  await chooser.setFiles(path.join(root,'assets/galeri-tr/tv-card.webp'));
  const dialog=p.locator('dialog.cad-photo-dialog'),canvas=dialog.locator('canvas');
  await canvas.waitFor();
  await dialog.locator('[data-cad-action="photoAiAuto"]').click();
  await p.waitForFunction(()=>document.querySelector('dialog.cad-photo-dialog .cad-status')?.textContent.includes('Review'));
  const indicative=dialog.locator('.cad-photo-visual svg[data-geometry="indicative"]');
  await indicative.locator('polygon').first().waitFor();
  assert.equal(await dialog.locator('[aria-current=step]').innerText(),'Approximate 3D');
  assert.equal(await canvas.isVisible(),true);
  assert.match(await dialog.locator('.cad-photo-visual p').innerText(),/depth is illustrative/);
  assert.ok(await dialog.locator('[data-cad-action="photoRotate"]').isVisible());
  assert.equal(await p.locator('.cad-board [data-cad-shape]').count(),0);
  assert.equal(await canvas.evaluate(node=>node.getContext('2d').getImageData(1,1,1,1).data[3]),0);
  assert.equal(await canvas.evaluate(node=>node.getContext('2d').getImageData(Math.floor(node.width/2),Math.floor(node.height/2),1,1).data[3]),0);
  const [png]=await Promise.all([p.waitForEvent('download'),dialog.locator('[data-cad-action="exportCutout"]').click()]);
  const data=require('node:fs').readFileSync(await png.path()).toString('base64');
  const alpha=await p.evaluate(async data=>{
    const img=await createImageBitmap(await (await fetch('data:image/png;base64,'+data)).blob());
    const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0);img.close();
    return ctx.getImageData(1,1,1,1).data[3];
  },data);
  assert.equal(alpha,0);
  await dialog.locator('[data-cad-action="photoRestore"]').click();
  assert.equal(await canvas.evaluate(node=>node.getContext('2d').getImageData(1,1,1,1).data[3]),255);
  assert.equal(await canvas.evaluate(node=>node.getContext('2d').getImageData(Math.floor(node.width/2),Math.floor(node.height/2),1,1).data[3]),255);
  await dialog.locator('[data-cad-action="photoIsolate"]').click();
  await dialog.locator('.cad-photo-extra summary').first().click();
  await dialog.locator('[data-cad-action="photoResetOutline"]').click();
  await dialog.locator('[data-cad-action="photoAiAuto"]').click();
  await p.waitForFunction(()=>document.querySelector('dialog.cad-photo-dialog .cad-status')?.textContent.includes('Review'));
  await canvas.scrollIntoViewIfNeeded();
  let box=await canvas.boundingBox();
  await p.mouse.move(box.x+box.width*.2,box.y+box.height*.2);await p.mouse.down();
  await p.mouse.move(box.x+box.width*.3,box.y+box.height*.3,{steps:4});await p.mouse.up();
  await canvas.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await canvas.evaluate(node=>node.getContext('2d').getImageData(Math.floor(node.width/2),Math.floor(node.height/2),1,1).data[3]),255);
  await p.mouse.click(box.x+box.width*.1,box.y+box.height*.1);
  await p.mouse.click(box.x+box.width*.9,box.y+box.height*.1);
  await dialog.locator('[data-cad-field="photoDistance"]').fill('800');
  await dialog.locator('[data-cad-field="photoThickness"]').fill('18');
  const measurement=dialog.locator('.cad-photo-measurement');
  assert.match(await measurement.innerText(),/Estimated bounds.*mm/);
  await dialog.locator('[data-cad-action="photoRecalibrate"]').click();
  assert.equal(await measurement.isVisible(),false);
  await canvas.scrollIntoViewIfNeeded();box=await canvas.boundingBox();
  await p.mouse.click(box.x+box.width*.1,box.y+box.height*.1);
  await p.mouse.click(box.x+box.width*.1+1,box.y+box.height*.1);
  await dialog.locator('[data-cad-action="photoApply"]').click();
  assert.match(await dialog.locator('.cad-status').first().innerText(),/farther apart/);
  await dialog.locator('[data-cad-action="photoRecalibrate"]').click();
  await canvas.scrollIntoViewIfNeeded();box=await canvas.boundingBox();
  await p.mouse.click(box.x+box.width*.1,box.y+box.height*.1);
  await p.mouse.click(box.x+box.width*.9,box.y+box.height*.1);
  await dialog.locator('[data-cad-action="photoApply"]').click();
  await p.waitForFunction(()=>document.querySelectorAll('[data-cad-shape="outline"]').length===1);
  const vertices=(await field(p,'vertices').inputValue()).split('\n');
  if(await p.evaluate(()=>typeof OffscreenCanvas!=='undefined')){
    assert.equal(await p.evaluate(()=>window.encodedImages),1);
    await p.waitForFunction(()=>window.closedPhotoWorker);
  }
  assert.ok(vertices.length>=4);
  assert.ok(vertices[0].split(',').map(Number).every(value=>value>0));
});

test('a detected hole blocks adding a filled piece',async t=>{
  const p=await fixture(t,{language:'en',width:390});
  await p.evaluate(()=>{
    // This synthetic worker supplies its own detection result, including on WebKit without worker canvas support.
    window.OffscreenCanvas??=class {};
    window.stubPhotoWorker(class {
      postMessage(data){const w=data.image.width,h=data.image.height;data.image.close();setTimeout(()=>this.onmessage({data:{width:w,height:h,hasInteriorRings:true,boundary:[[20,20],[w-20,20],[w-20,h-20],[20,h-20]]}}),0);}
      terminate(){}
    });
  });
  await btn(p,'photoTrace').click();
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').click()]);
  await chooser.setFiles(path.join(root,'assets/galeri-tr/tv-card.webp'));
  const dialog=p.locator('dialog.cad-photo-flow'),canvas=dialog.locator('canvas');await canvas.waitFor();
  await dialog.locator('[data-cad-action="photoAiAuto"]').click();
  await p.waitForFunction(()=>document.querySelector('dialog.cad-photo-flow .cad-status')?.textContent.includes('holes'));
  await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();
  await p.mouse.click(box.x+box.width*.1,box.y+box.height*.1);await p.mouse.click(box.x+box.width*.9,box.y+box.height*.1);
  await dialog.locator('[data-cad-field="photoDistance"]').fill('800');
  await dialog.locator('[data-cad-action="photoApply"]').click();
  assert.equal(await p.locator('[data-cad-shape="outline"]').count(),0);
  assert.equal(await dialog.getByRole('status').filter({hasText:/holes/}).count(),1);
});
test('cancelling detection terminates the worker and makes detection available again',async t=>{
  const p=await fixture(t,{language:'en',width:390});
  await p.evaluate(()=>{
    window.OffscreenCanvas??=class {};
    window.stubPhotoWorker(class{postMessage(data){data.image.close();window.workerStarted=true;}terminate(){window.workerStopped=true;}});
  });
  await btn(p,'photoTrace').click();
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').click()]);
  await chooser.setFiles(path.join(root,'assets/galeri-tr/tv-card.webp'));
  const dialog=p.locator('dialog.cad-photo-flow');await dialog.locator('canvas').waitFor();
  await dialog.locator('[data-cad-action="photoAiAuto"]').click();
  await p.waitForFunction(()=>window.workerStarted===true);
  assert.ok(await dialog.locator('canvas').isVisible());assert.ok(await dialog.locator('.cad-photo-detect-overlay').isVisible());
  assert.ok((await dialog.locator('.cad-photo-detect-overlay p').textContent()).length>0);
  await dialog.locator('[data-cad-action="photoCancelDetection"]').click();
  await p.waitForFunction(()=>window.workerStopped===true);
  assert.equal(await dialog.locator('[data-cad-action="photoAiAuto"]').isEnabled(),true);
});
test('main-thread fallback paints photo and stop overlay before detection starts',async t=>{
  const p=await fixture(t,{language:'en',width:390});
  await p.route('**/cad-photo-main.mjs',route=>route.fulfill({contentType:'text/javascript',body:'export async function detectPhotoOnMain(){window.mainStarted=true;return new Promise(()=>{});}'}));
  await p.evaluate(()=>{window.OffscreenCanvas=undefined;});
  await btn(p,'photoTrace').click();const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').click()]);
  await chooser.setFiles(path.join(root,'assets/galeri-tr/tv-card.webp'));
  const dialog=p.locator('.cad-photo-flow');await dialog.locator('canvas').waitFor();await dialog.locator('[data-cad-action="photoAiAuto"]').click();
  await p.waitForFunction(()=>window.mainStarted===true);
  assert.ok(await dialog.locator('canvas').isVisible());assert.ok(await dialog.locator('.cad-photo-detect-overlay').isVisible());
  await dialog.locator('[data-cad-action="photoCancelDetection"]').click();
  await dialog.locator('.cad-photo-detect-overlay').waitFor({state:'hidden'});
  assert.ok(await dialog.locator('[data-cad-action="photoAiAuto"]').isEnabled());
});
test('photo detection timeout stops stalled worker and permits retry',async t=>{
  const p=await fixture(t,{language:'en',width:390});
  await p.evaluate(()=>{
    window.OffscreenCanvas??=class {};
    const nativeTimeout=window.setTimeout.bind(window);
    window.setTimeout=(fn,ms,...args)=>nativeTimeout(fn,ms===25000?150:ms,...args);
    window.stubPhotoWorker(class{postMessage(data){data.image?.close();window.workerStarted=true;}terminate(){window.workerStopped=true;}});
  });
  await btn(p,'photoTrace').click();
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').click()]);
  await chooser.setFiles(path.join(root,'assets/galeri-tr/tv-card.webp'));
  const dialog=p.locator('dialog.cad-photo-flow');await dialog.locator('canvas').waitFor();
  await dialog.locator('[data-cad-action="photoAiAuto"]').click();
  await p.waitForFunction(()=>window.workerStarted&&window.workerStopped);
  await dialog.locator('.cad-photo-detect-overlay').waitFor({state:'hidden'});
  assert.ok(await dialog.locator('[data-cad-action="photoAiAuto"]').isEnabled());
  assert.ok((await dialog.locator('.cad-status').first().innerText()).length>0);
});
test('realistic preview changes material, lighting and rotation and returns to drawing',async t=>{
  const p=await fixture(t,{language:'ar',width:390});
  await btn(p,'panel').first().click();
  const before=await p.locator('.cad-board').getAttribute('viewBox');
  await chooseView(p,'realisticView');
  const panel=p.locator('.cad-inline-preview');
  const surface=panel.locator('svg [data-surface]');await surface.waitFor();
  assert.equal(await panel.locator('svg pattern image').count(),1);
  const [model]=await Promise.all([p.waitForEvent('download'),panel.locator('[data-cad-action="exportGlb"]').click()]);
  const bytes=require('node:fs').readFileSync(await model.path());
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  assert.equal(gltf.images[0].mimeType,'image/jpeg');
  assert.ok(Math.abs(gltf.accessors[0].max[0]-0.6)<0.000001);
  const [look]=await Promise.all([p.waitForEvent('download'),panel.locator('[data-cad-action="exportLook"]').click()]);
  assert.match(look.suggestedFilename(),/\.svg$/);
  const svgFile=require('node:fs').readFileSync(await look.path(),'utf8');
  assert.match(svgFile,/data:image\/jpeg;base64/);
  if(process.env.CAD_CAPTURE)await p.screenshot({path:process.env.CAD_CAPTURE});
  const initialPoints=await surface.getAttribute('points');
  await panel.locator('[data-cad-field="previewMaterial"]').selectOption('walnut');
  assert.equal(await panel.locator('svg pattern image').count(),0);
  const opacity=await panel.locator('linearGradient stop').first().getAttribute('stop-opacity');
  await panel.locator('[data-cad-field="previewLight"]').fill('90');
  assert.notEqual(await panel.locator('linearGradient stop').first().getAttribute('stop-opacity'),opacity);
  await panel.locator('[data-cad-action="photoRotate"]').click();assert.notEqual(await surface.getAttribute('points'),initialPoints);
  await chooseView(p,'photo3d');
  await panel.locator('svg polygon').first().waitFor();
  const [solid]=await Promise.all([p.waitForEvent('download'),panel.locator('[data-cad-action="exportSolid"]').click()]);
  const obj=require('node:fs').readFileSync(await solid.path(),'utf8');
  assert.equal(obj.split('\n').filter(line=>line.startsWith('v ')).length,8);
  assert.equal(obj.split('\n').filter(line=>line.startsWith('f ')).length,6);
  await chooseView(p,'drawingView');
  assert.equal(await field(p,'width').inputValue(),'600');
  assert.equal(await p.locator('.cad-board').getAttribute('viewBox'),before);
});
test('one accessible view control remains available while folded and supports keyboard',async t=>{
  const p=await fixture(t,{language:'ar',width:360});
  await btn(p,'panel').first().click();
  const drawer=p.locator('.cad-command-drawer');if(await drawer.evaluate(node=>node.open))await drawer.locator('summary').first().click();
  const menu=p.locator('.cad-mode-switch');assert.equal(await menu.getAttribute('role'),'group');
  assert.equal(await menu.locator('summary').count(),0);
  const solid=menu.locator('[data-cad-action=photo3d]');await solid.focus();await p.keyboard.press('Enter');
  await chooseView(p,'photo3d');await p.locator('.cad-inline-preview svg polygon').first().waitFor();
  assert.equal(await p.locator('dialog[open]').count(),0);assert.equal(await menu.locator('[aria-pressed=true]').innerText(),'3D');
});
test('photo precision nudges a selected point by one image pixel and exports its corrected outline',async t=>{
  const page=await fixture(t,{language:'en',width:390,height:790});
  await btn(page,'photoTrace').click();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),btn(page,'galleryPhoto').click()]);
  await chooser.setFiles(path.join(root,'assets/galeri-tr/tv-card.webp'));
  const dialog=page.locator('.cad-photo-flow'),image=dialog.locator('canvas');
  const stage=dialog.locator('[aria-current="step"]');
  await image.waitFor();assert.equal(await stage.innerText(),'Detect the piece');
  const box=await image.boundingBox(),tap=(x,y)=>image.tap({position:{x:box.width*x,y:box.height*y}});
  await tap(.12,.14);await tap(.45,.14);await tap(.2,.35);await tap(.73,.38);await tap(.38,.78);
  assert.equal(await stage.innerText(),'Set the scale');
  await field(page,'photoDistance').fill('500');assert.equal(await stage.innerText(),'Review and add');
  await dialog.locator('details').filter({has:field(page,'photoPrecisionPoint')}).locator('summary').click();
  const choice=field(page,'photoPrecisionPoint');await choice.selectOption('c1');
  const position=dialog.locator('.cad-photo-precision output');
  const coordinates=async()=>((await position.textContent()).match(/[\d,.]+/g)||[]).map(x=>Number(x.replaceAll(',','')));
  const before=await coordinates();
  await btn(page,'photoPointRight').click();await btn(page,'photoPointUp').click();
  const after=await coordinates();assert.equal(after[0]-before[0],1);assert.equal(before[1]-after[1],1);
  const measurement=await dialog.locator('.cad-photo-measurement').innerText();
  const width=Number(measurement.match(/([\d,.]+)\s*×/)[1].replaceAll(',',''));
  await btn(page,'photoApply').click();
  assert.match(await dialog.locator('.cad-status').first().innerText(),/measured thickness/);
  await dialog.locator('[data-cad-field="photoThickness"]').fill('18');
  await btn(page,'photoApply').click();await dialog.waitFor({state:'detached'});
  const [file]=await Promise.all([page.waitForEvent('download'),btn(page,'save').click()]);
  const project=JSON.parse(require('node:fs').readFileSync(await file.path(),'utf8'));
  const xs=project.parts[0].points.map(([x])=>x);
  assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-width)<.11);
});

test('photo detection keeps the whole image unobstructed and shows one cancellable progress line',async t=>{
  const page=await fixture(t,{language:'ar',width:390,height:780});
  await page.route('**/cad-photo-main.mjs',route=>route.fulfill({contentType:'text/javascript',body:
    'export async function detectPhotoOnMain(image,{checkCancelled}){for(;;){await new Promise(resolve=>setTimeout(resolve,30));checkCancelled();}}'}));
  await page.evaluate(()=>{window.stubPhotoWorker(class{postMessage({image}){this.image=image;}terminate(){this.image?.close();}});});
  await btn(page,'photoTrace').click();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),btn(page,'galleryPhoto').click()]);
  await chooser.setFiles(path.join(root,'assets/galeri-tr/tv-card.webp'));
  const dialog=page.locator('.cad-photo-flow'),image=dialog.locator('canvas'),progress=dialog.locator('.cad-photo-detect-overlay');
  await btn(page,'photoAiAuto').click();await progress.waitFor();
  for(const [width,height] of [[320,640],[390,780],[844,390],[1280,850]]){
    await page.setViewportSize({width,height});
    const [photo,strip,stop]=await Promise.all([image.boundingBox(),progress.boundingBox(),btn(page,'photoCancelDetection').boundingBox()]);
    assert.ok(strip.y>=photo.y+photo.height-1&&strip.height<=92,JSON.stringify({width,photo,strip}));
    assert.ok(stop.width>=44&&stop.height>=44);
    assert.equal(await dialog.getByText(await progress.locator('p').innerText(),{exact:true}).count(),1);
    assert.equal(await dialog.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
    if(process.env.MARK_CAD_PHOTO_QA_DIR&&(width===390||width===1280))await page.screenshot({path:path.join(process.env.MARK_CAD_PHOTO_QA_DIR,'mark-cad-photo-trace-'+width+'.png')});
  }
  await btn(page,'photoCancelDetection').click();await progress.waitFor({state:'hidden'});
  assert.equal(await dialog.locator('[aria-current="step"]').innerText(),'تحديد القطعة');
});

test('view choices have localized visible names and Back returns through the inspector and preview',async t=>{
  const page=await fixture(t,{width:320,height:690,language:'ar',canvasRoute:true,drawerOpen:false});
  const menu=page.locator('.cad-mode-switch'),drawer=page.locator('.cad-command-drawer');
  const back=btn(page,'backToMain');
  await btn(page,'panel').click();
  await drawer.locator('summary').first().click();
  await drawer.locator('.cad-drawer-header [data-cad-action=closeToolPanel]').click();
  assert.equal(await drawer.evaluate(node=>node.open),false);
  for(const key of ['drawingView','photo3d','realisticView','scanFromModes']){
    const action=btn(page,key),label=await action.getAttribute('aria-label');
    assert.ok(label.length>2);
    if(key!=='scanFromModes')assert.ok(label.includes((await action.innerText()).trim()));
    const box=await action.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=320&&box.height>=44);
  }
  await btn(page,'photo3d').click();
  await page.locator('.cad-orbit-surface [data-solid-face]').first().waitFor();
  assert.equal(await back.getAttribute('aria-label'),'العودة إلى الرسم ثنائي الأبعاد');
  const preview=await page.locator('.cad-orbit-surface').elementHandle();
  await btn(page,'modelTree').click();assert.equal(await back.getAttribute('aria-label'),'العودة إلى الرسم');
  await back.click();assert.ok(await preview.evaluate(node=>node.isConnected));
  await back.click();assert.equal(await page.locator('.wf-cad').getAttribute('data-view'),'2');
  assert.equal(await page.locator('.cad-board [data-cad-shape]').count(),1);
  assert.equal(await page.evaluate(()=>!!window.leftDrawing),false);
  await back.click();assert.equal(await page.evaluate(()=>window.leftDrawing),true);
});
test('starting a new project from a solid view clears the old preview and restores the drawing controls',async t=>{
  const p=await fixture(t);
  await btn(p,'panel').click();await chooseView(p,'photo3d');await p.locator('[data-solid-face]').first().waitFor();
  await btn(p,'files').click();p.once('dialog',dialog=>dialog.accept());await btn(p,'newProject').click();
  assert.ok(await p.locator('.cad-board').isVisible());
  assert.equal(await p.locator('[data-solid-face]').count(),0);
  assert.equal(await p.locator('.cad-mode-switch [aria-pressed=true]').innerText(),'2D');
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),false);
});
test('3D construction plane maps points correctly through every quarter-turn and commits undoable parts',async t=>{
  for(let turns=0;turns<4;turns++){
    const p=await fixture(t,{language:'en',width:900});await btn(p,'panel').first().click();
    await chooseView(p,'photo3d');const panel=p.locator('.cad-inline-preview'),view=panel.locator('svg[aria-label="3D preview"]');
    await view.locator('polygon').first().waitFor();
    for(let i=0;i<turns;i++)await panel.locator('[data-cad-action="photoRotate"]').click();
    await panel.locator('[data-cad-field="previewThickness"]').fill('24');
    await panel.locator('[data-cad-action="drawPlane"]').click();
    assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);
    await view.scrollIntoViewIfNeeded();
    const expectedScreen=[];
    for(const [x,y] of [[40,40],[160,40],[160,130]]){
      const screen=await view.evaluate((svg,{x,y,turns})=>{
        const [rx,ry]=[[x,y],[-y,x],[-x,-y],[y,-x]][turns];
        const point=svg.createSVGPoint();point.x=(rx-ry)*Math.sqrt(3)/2;point.y=(rx+ry)/2;
        const screen=point.matrixTransform(svg.getScreenCTM());return {x:screen.x,y:screen.y};
      },{x,y,turns});
      expectedScreen.push(screen);await p.mouse.click(screen.x,screen.y);
    }
    const value=await panel.locator('[data-cad-field="planeVertices"]').inputValue();
    const pts=value.split('\n').map(line=>line.split(',').map(Number));
    assert.equal(pts.length,3);
    for(let i=0;i<pts.length;i++){
      const actual=await view.evaluate((svg,{point,turns})=>{
        const [x,y]=point,[rx,ry]=[[x,y],[-y,x],[-x,-y],[y,-x]][turns],p=svg.createSVGPoint();
        p.x=(rx-ry)*Math.sqrt(3)/2;p.y=(rx+ry)/2;const screen=p.matrixTransform(svg.getScreenCTM());return {x:screen.x,y:screen.y};
      },{point:pts[i],turns});
      assert.ok(Math.hypot(actual.x-expectedScreen[i].x,actual.y-expectedScreen[i].y)<2,JSON.stringify({turns,actual,expected:expectedScreen[i]}));
    }
    await panel.locator('[data-cad-action="closeOutline"]').click();
    await chooseView(p,'drawingView');
    assert.equal(await p.locator('[data-cad-shape="outline"]').count(),1);
    assert.equal(await field(p,'thickness').inputValue(),'24');
    await p.locator('.cad-board').focus();await p.keyboard.press('Control+z');assert.equal(await p.locator('[data-cad-shape="outline"]').count(),0);
  }
});
test('empty workspace can create a measured part on the 3D construction plane',async t=>{
  const p=await fixture(t,{language:'ar',width:390});await chooseView(p,'photo3d');
  const panel=p.locator('.cad-inline-preview');
  await panel.locator('[data-plane]').waitFor();assert.equal(await panel.locator('svg[aria-label="معاينة ثلاثية الأبعاد"] polygon:not([data-plane])').count(),0);
  await panel.locator('[data-cad-action="drawPlane"]').click();
  await panel.locator('[data-cad-field="planeVertices"]').fill('0, 0\n100, 0\n100, 50');
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);
  await chooseView(p,'drawingView');
  assert.ok(await panel.locator('[data-cad-field="planeVertices"]').isVisible());
  assert.match(await panel.locator('[data-cad-field="planeVertices"]').inputValue(),/100, 50/);
  await panel.locator('.cad-plane-controls [data-cad-action="cancel"]').click();
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),false);
  await panel.locator('[data-cad-action="drawPlane"]').click();
  await panel.locator('[data-cad-field="planeVertices"]').fill('0, 0\n240, 0\n240, 120\n0, 120');
  await panel.locator('[data-cad-field="previewThickness"]').fill('16');
  await panel.locator('[data-cad-action="closeOutline"]').click();await chooseView(p,'drawingView');
  assert.equal(await p.locator('[data-cad-shape="outline"]').count(),1);
  assert.equal(await field(p,'thickness').inputValue(),'16');
});
test('selected pieces open an editable-thickness 3D preview on a phone',async t=>{
  const p=await fixture(t,{language:'ar',width:390});
  for(const kind of ['panel','rounded','circle','outline']){
    await btn(p,kind).first().click();
    if(kind==='outline'){
      await field(p,'vertices').fill('0, 0\n300, 0\n300, 200\n0, 200');
      await p.locator('.cad-inspector [data-cad-action="closeOutline"]').click();
    }
    await chooseView(p,'photo3d');
    const dialog=p.locator('.cad-inline-preview'),depth=dialog.locator('[data-cad-field="previewThickness"]');
    await depth.waitFor();assert.equal(await depth.inputValue(),'18');
    const polygons=dialog.locator('svg polygon');await polygons.first().waitFor();
    await depth.fill('22');
    const before=await polygons.last().getAttribute('points');await dialog.locator('[data-cad-action="photoRotate"]').click();
    assert.notEqual(await polygons.last().getAttribute('points'),before);
    assert.equal(await depth.inputValue(),'22');await chooseView(p,'drawingView');
  }
});
test('intersection snap is optional and places an exact corner',async t=>{
  const p=await fixture(t,{language:'en',width:1100});
  await btn(p,'panel').click();
  assert.equal(await btn(p,'intersectionSnap').getAttribute('aria-pressed'),'false');
  await btn(p,'intersectionSnap').click();await btn(p,'outline').click();
  const corner=await p.locator('[data-cad-shape="panel"]').evaluate(shape=>{
    const box=shape.getBBox(),point=shape.ownerSVGElement.createSVGPoint();point.x=box.x;point.y=box.y;
    const screen=point.matrixTransform(shape.getScreenCTM());return {x:screen.x,y:screen.y,worldX:box.x,worldY:-box.y};
  });
  const passes=await p.locator('.cad-board').evaluate(async(board,{x,y})=>{
    const read=board.getScreenCTM;let reads=0;
    board.getScreenCTM=function(){reads++;return read.call(this);};
    for(let i=30;i>=0;i--)board.dispatchEvent(new PointerEvent('pointermove',{clientX:x+3+i,clientY:y+3}));
    await new Promise(requestAnimationFrame);delete board.getScreenCTM;
    return reads;
  },corner);
  assert.equal(passes,1);
  assert.equal(await p.locator('[data-intersection-marker]').count(),1);
  await p.mouse.click(corner.x+3,corner.y+3);
  const value=await field(p,'vertices').inputValue();
  const values=value.split(',').map(Number);
  assert.ok(Math.abs(values[0]-corner.worldX)<0.001&&Math.abs(values[1]-corner.worldY)<0.001);
});
test('3D preview rotates through four views without changing dimensions',async t=>{
  const p=await fixture(t,{language:'en',width:900});
  if(!await p.evaluate(()=>!!navigator.mediaDevices&&typeof HTMLCanvasElement.prototype.captureStream==='function'))return t.skip('Camera capture unavailable in this browser runtime');
  await p.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{
    const source=document.createElement('canvas');source.width=640;source.height=480;
    const stream=source.captureStream(10);const ctx=source.getContext('2d');let color=false;
      const feed=setInterval(()=>{
        if(stream.getTracks().every(track=>track.readyState==='ended')){clearInterval(feed);return;}
        ctx.fillStyle=(color=!color)?'#777':'#888';ctx.fillRect(0,0,640,480);
      },40);return stream;
  };});
  await btn(p,'photoTrace').click();await btn(p,'takePhoto').click({timeout:8000});
  const dialog=p.locator('.cad-photo-dialog[open]'),canvas=dialog.locator('canvas');
  await canvas.waitFor();
  for(const [x,y] of [[30,30],[200,30],[60,60],[260,60],[260,200],[60,200]])await canvas.click({position:{x,y}});
  await dialog.locator('[data-cad-field="photoDistance"]').fill('170');
  await dialog.locator('[data-cad-field="photoThickness"]').fill('18');
  await dialog.locator('[data-cad-action="photo3d"]').click();
  const preview=dialog.locator('svg[role="img"]');await preview.locator('polygon').first().waitFor();
  const first=await preview.locator('polygon').last().getAttribute('points');
  await dialog.locator('[data-cad-action="photoRotate"]').click();
  await p.waitForFunction(value=>document.querySelector('.cad-photo-dialog svg polygon:last-child')?.getAttribute('points')!==value,first);
  for(let i=0;i<3;i++) { await dialog.locator('[data-cad-action="photoRotate"]').click(); await p.waitForTimeout(50); }
  assert.equal(await preview.locator('polygon').last().getAttribute('points'),first);
  assert.equal(await dialog.locator('[data-cad-field="photoThickness"]').inputValue(),'18');
});
test('long press edits dimensions and supports cancel and undo for panel, circle and outline',async t=>{
  const p=await fixture(t,{language:'ar',width:390});
  async function open(axis){
    await p.locator('[data-dimension="'+axis+'"]').scrollIntoViewIfNeeded();
    const box=await p.locator('[data-dimension="'+axis+'"]').boundingBox();
    assert.ok(box);await p.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await p.mouse.down();await p.waitForTimeout(650);await p.mouse.up();
    await p.locator('dialog [data-cad-field="quickDimension"]').waitFor();
  }
  await btn(p,'panel').click();
  await p.locator('[data-dimension="width"]').click();
  const slider=p.locator('dialog [data-cad-field="quickDimensionSlider"]');
  await slider.fill('750');assert.equal(await field(p,'quickDimension').inputValue(),'750');
  await field(p,'quickDimension').fill('1500');assert.equal(await slider.inputValue(),'1500');
  await p.locator('dialog [data-cad-action="cancel"]').click();
  await open('width');
  await p.locator('dialog [data-cad-field="quickDimension"]').fill('825');
  await p.locator('dialog [data-cad-action="apply"]').click();
  assert.equal(await field(p,'width').inputValue(),'825');
  await btn(p,'undo').click();assert.equal(await field(p,'width').inputValue(),'600');
  await open('width');await p.locator('dialog [data-cad-field="quickDimension"]').fill('900');
  await p.locator('dialog [data-cad-action="cancel"]').click();assert.equal(await field(p,'width').inputValue(),'600');
  await btn(p,'circle').click();await open('width');
  await p.locator('dialog [data-cad-field="quickDimension"]').fill('500');
  await p.locator('dialog [data-cad-action="apply"]').click();assert.equal(await field(p,'diameter').inputValue(),'500');
  await btn(p,'outline').click();await field(p,'vertices').fill('0, 0\n300, 0\n300, 200\n0, 200');
  await p.locator('.cad-inspector [data-cad-action="closeOutline"]').click();await open('width');
  await p.locator('dialog [data-cad-field="quickDimension"]').fill('600');
  await p.locator('dialog [data-cad-action="apply"]').click();assert.match(await field(p,'vertices').inputValue(),/600/);
});
test('sheet layout shows planned pieces and exports a per-sheet DXF',async t=>{
  const p=await fixture(t,{language:'ar',width:390});await btn(p,'panel').click();
  await field(p,'quantity').fill('3');await btn(p,'apply').click();
  await btn(p,'sheetLayout').first().click();
  await p.locator('dialog [data-cad-action="sheetLayout"]').click();
  await p.waitForSelector('.cad-sheet-preview svg');
  assert.equal(await p.locator('.cad-sheet-preview rect').count(),3);
  const [download]=await Promise.all([p.waitForEvent('download'),p.locator('dialog [data-cad-action="exportDxf"]').first().click()]);
  assert.match(download.suggestedFilename(),/sheet-1\.dxf$/);
  const preview=p.locator('.cad-sheet-preview');
  await preview.locator('ol button').nth(1).click();
  assert.equal(await preview.locator('svg .cad-sheet-piece.is-selected').count(),1);
  assert.equal(await preview.locator('ol button').nth(1).getAttribute('aria-pressed'),'true');
  await preview.locator('svg .cad-sheet-piece').nth(0).click();
  assert.equal(await preview.locator('ol button').nth(0).getAttribute('aria-pressed'),'true');
  const [csv]=await Promise.all([p.waitForEvent('download'),preview.locator('[data-cad-action=sheetExportCsv]').click()]);
  const read=async file=>require('node:fs/promises').readFile(await file.path(),'utf8');
  const rows=(await read(csv)).trim().split('\r\n');
  const dxfParts=require('../cad-core').importDxf(await read(download)).parts.slice(1);
  assert.equal(rows.length,dxfParts.length+1);
  for(const [i,part] of dxfParts.entries()){
    assert.match(rows[i+1],new RegExp('"'+part.x+'","'+part.y+'"$'));
  }
  await field(p,'sheetWidth').fill('2500');
  assert.equal(await preview.count(),0);
});
test('5D nests two complete sofas on Turkish sheet stock, filters plywood gauge, and downloads the exact preview',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar'});
  await btn(p,'sofaAssembly').click();
  const sofa=p.locator('.cad-seating-config');
  await chooseSeatingPage(p,'preview');
  await sofa.locator('[data-cad-action=seatingPreview5]').click();await sofa.locator('[data-workshop-nest]').click();
  const sheet=p.locator('dialog.cad-sheet-dialog').filter({has:p.locator('[data-cad-field=completeSets]')});
  const f=key=>sheet.locator('[data-cad-field="'+key+'"]');
  await sheet.locator('.cad-sheet-preview').first().waitFor();
  assert.equal(await f('sheetWidth').inputValue(),'2800');assert.equal(await f('sheetHeight').inputValue(),'2100');
  assert.equal(await f('sheetScope').inputValue(),'wood');
  assert.ok(!(await f('sheetStockFilter').innerText()).includes('إسفنج'));
  const stock=await f('sheetStockFilter').locator('option').evaluateAll(options=>options.map(o=>o.value).filter(Boolean).find(v=>{
    const [material,gauge,finish]=JSON.parse(v);return finish==='plywood'&&gauge===18;
  }));
  assert.ok(stock);await f('sheetStockFilter').selectOption(stock);await f('completeSets').fill('2');
  assert.equal(await sheet.locator('.cad-sheet-preview').count(),0);
  await sheet.locator('[data-cad-action=sheetLayout]').click();
  const preview=sheet.locator('.cad-sheet-preview');await preview.waitFor();
  assert.equal(await preview.locator('.cad-sheet-piece').count(),2);
  const coordinates=await preview.locator('.cad-sheet-piece').evaluateAll(nodes=>nodes.map(n=>[Number(n.getAttribute('x')),Number(n.getAttribute('y')),Number(n.getAttribute('width')),Number(n.getAttribute('height'))]));
  const pending=p.waitForEvent('download');await preview.locator('[data-cad-action=exportDxf]').click();
  const content=await require('node:fs/promises').readFile(await (await pending).path(),'utf8');
  const imported=require('../cad-core').importDxf(content);assert.ok(imported.ok);
  assert.match(imported.parts[0].name,/STOCK_REFERENCE/);
  assert.deepEqual(imported.parts.slice(1).map(({x,y,width,height})=>[x,y,width,height]),coordinates);
  await f('completeSets').fill('999999');await sheet.locator('[data-cad-action=sheetLayout]').click();
  await sheet.getByRole('status').filter({hasText:'الحد الأقصى'}).waitFor();
  assert.equal(await sheet.locator('.cad-sheet-preview').count(),0);
  await sheet.locator('[data-cad-action=cancel]').click();assert.equal(await sofa.isVisible(),true);
  await sofa.locator('[data-cad-action=cancel]').click();assert.equal(await p.locator('svg [data-part-id]').count(),0);
});

test('draw, dimension, drag in zoomed view, undo, save and open a scoped editable project',async t=>{
  const p=await fixture(t);await btn(p,'panel').click();await field(p,'width').fill('824.125');await field(p,'quantity').fill('3');
  await field(p,'material').fill('Oak');await btn(p,'apply').click();
  assert.ok((await p.locator('.cad-takeoff').innerText()).includes('Oak'));
  await btn(p,'zoomIn').click();const b=await p.locator('[data-cad-shape]').first().boundingBox();
  const start={x:b.x+b.width/2,y:b.y+b.height/2};const x=Number(await field(p,'x').inputValue());
  await p.mouse.move(start.x,start.y);await p.mouse.down();await p.mouse.move(start.x+30,start.y+20,{steps:4});await p.mouse.up();
  assert.ok(Number(await field(p,'x').inputValue())>x);await btn(p,'undo').click();assert.equal(Number(await field(p,'x').inputValue()),x);
  const [download]=await Promise.all([p.waitForEvent('download'),btn(p,'save').click()]);
  assert.match(download.suggestedFilename(),/\.markcad\.json$/);assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),false);
  const fs=require('node:fs/promises'),data=await fs.readFile(await download.path());
  await btn(p,'files').click();await btn(p,'newProject').click();assert.equal(await p.locator('[data-cad-shape]').count(),0);
  await p.locator('input[data-file="project"]').setInputFiles({name:'drawing.markcad.json',mimeType:'application/json',buffer:data});
  await p.waitForFunction(()=>!!document.querySelector('[data-cad-shape]'));assert.equal(await field(p,'width').inputValue(),'824.125');
});
test('phone Arabic RTL draws closed outlines, preserves failed import, and fences scope and handoff',async t=>{
  const p=await fixture(t,{width:320,language:'ar'});await btn(p,'outline').click();
  await field(p,'vertices').fill('0, 0\n300, 0\n300, 200\n0, 200');await p.locator('.cad-inspector [data-cad-action="closeOutline"]').click();
  assert.equal(await p.locator('.wf-cad').getAttribute('dir'),'rtl');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.evaluate(()=>space.updateLanguage('en'));await btn(p,'handoff').click();
  await field(p,'model').selectOption('0');await field(p,'catalog').selectOption('0');await btn(p,'review').click();
  const payload=await p.evaluate(()=>payloads[0]);assert.equal(payload.modelId,3);assert.equal(payload.lines[0].areaM2,'0.06');
  await p.locator('input[data-file="dxf"]').setInputFiles({name:'broken.dxf',mimeType:'text/plain',buffer:Buffer.from('broken')});
  await p.waitForFunction(()=>document.querySelector('.wf-cad > .cad-status').textContent.includes('DXF'));
  assert.equal(await p.locator('[data-cad-shape]').count(),1);
  await p.evaluate(()=>{window.company='bb';refresh();});assert.equal(await p.locator('[data-cad-shape]').count(),0);
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),false);
  await p.evaluate(()=>{window.scope='';refresh();});assert.ok(await p.getByText('An authorized workspace is required to open this drawing.').isVisible());
});
test('an import finishing after identity changes cannot expose the earlier drawing',async t=>{
  const p=await fixture(t);await p.evaluate(()=>{window.releaseRead=null;const read=File.prototype.text;File.prototype.text=async function(){const value=await read.call(this);await new Promise(r=>window.releaseRead=r);return value;};});
  const data=require('../cad-core.js');const example={...data.emptyProject('Secret design'),parts:data.template('desk',k=>k)};
  await p.locator('input[data-file="project"]').setInputFiles({name:'old.markcad.json',mimeType:'application/json',buffer:Buffer.from(data.exportProject(example))});
  await p.waitForFunction(()=>!!window.releaseRead);await p.evaluate(()=>{window.company='new';refresh();releaseRead();});
  await p.waitForTimeout(100);assert.equal(await p.locator('[data-cad-shape]').count(),0);
  assert.equal(await p.evaluate(()=>document.body.textContent.includes('Secret design')),false);
});
test('a picker opened under the old scope cannot import after switching companies',async t=>{
  const p=await fixture(t);
  await p.evaluate(()=>{
    window.oldPicker=document.querySelector('[data-file="project"]');
    window.company='bb';refresh();
    const c=WFCadCore,data=c.exportProject({...c.emptyProject('Previous tenant'),parts:c.template('cabinet',k=>k)});
    const transfer=new DataTransfer();transfer.items.add(new File([data],'old.markcad.json',{type:'application/json'}));
    oldPicker.files=transfer.files;oldPicker.dispatchEvent(new Event('change'));
  });
  await p.waitForTimeout(100);assert.equal(await p.locator('[data-cad-shape]').count(),0);
});
test('a selected list row preserves uncommitted exact dimensions; unitless DXF requires explicit source unit',async t=>{
  const p=await fixture(t);await btn(p,'circle').click();await field(p,'diameter').fill('125.75');
  await p.locator('.cad-part-row[aria-pressed="true"]').click();assert.equal(await field(p,'diameter').inputValue(),'125.75');
  await btn(p,'apply').click();const text='0\nSECTION\n2\nENTITIES\n0\nCIRCLE\n10\n1\n20\n1\n40\n2\n0\nENDSEC\n0\nEOF\n';
  await p.locator('input[data-file="dxf"]').setInputFiles({name:'unitless.dxf',mimeType:'text/plain',buffer:Buffer.from(text)});
  await field(p,'unit').waitFor();assert.equal(await p.locator('[data-cad-shape]').count(),1);
  await p.evaluate(()=>space.updateLanguage('fr'));await field(p,'unit').selectOption('1');await btn(p,'retry').click();
  assert.equal(await p.locator('[data-cad-shape]').count(),2);assert.equal(await field(p,'diameter').inputValue(),'101.6');
});
test('canvas taps build a polygon; zoom, pan, fit, keyboard movement and same-scope refresh retain the part',async t=>{
  const p=await fixture(t,{width:720});
  await btn(p,'outline').tap();const box=await p.locator('.cad-board').boundingBox();
  const point=(x,y)=>[Math.round(box.x+box.width*x),Math.round(box.y+box.height*y)];
  for(const xy of [[0.2,0.3],[0.7,0.3],[0.55,0.7]])await p.touchscreen.tap(...point(...xy));
  assert.equal((await field(p,'vertices').inputValue()).split('\n').length,3);
  await p.locator('.cad-trace-actions [data-cad-action="closeOutline"]').tap();
  const board=p.locator('.cad-board'),initial=await board.getAttribute('viewBox'),x=Number(await field(p,'x').inputValue());
  await btn(p,'zoomIn').tap();assert.notEqual(await board.getAttribute('viewBox'),initial);
  await btn(p,'pan').tap();const zoomed=await board.getAttribute('viewBox');
  await p.mouse.move(...point(0.6,0.5));await p.mouse.down();await p.mouse.move(...point(0.7,0.55));await p.mouse.up();
  assert.notEqual(await board.getAttribute('viewBox'),zoomed);assert.equal(Number(await field(p,'x').inputValue()),x);
  await btn(p,'fit').tap();assert.equal(await board.getAttribute('viewBox'),initial);
  await btn(p,'select').tap();await board.focus();await p.keyboard.press('ArrowRight');assert.equal(Number(await field(p,'x').inputValue()),x+1);
  await p.evaluate(()=>{window.dispatchEvent(new Event('offline'));refresh();window.dispatchEvent(new Event('online'));refresh();});
  assert.equal(Number(await field(p,'x').inputValue()),x+1);assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);
});

test('recipe capability may be granted or revoked without discarding the same user drawing',async t=>{
  const p=await fixture(t,{capability:true});await btn(p,'panel').click();
  assert.equal(await btn(p,'handoff').count(),0);
  await p.evaluate(()=>{recipeAllowed=true;refresh();holdChoices=true;});
  await btn(p,'handoff').click();await p.waitForFunction(()=>!!window.releaseChoices);
  await p.evaluate(()=>{recipeAllowed=false;refresh();releaseChoices();});
  await p.waitForTimeout(30);assert.equal(await btn(p,'handoff').count(),0);assert.equal(await field(p,'model').count(),0);
  assert.equal(await p.locator('[data-cad-shape]').count(),1);assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);
  await p.evaluate(()=>{recipeAllowed=true;holdChoices=false;refresh();});
  // A permission change can precede its UI notification.
  await p.evaluate(()=>{recipeAllowed=false;document.querySelector('[data-cad-action="handoff"]').click();});
  assert.equal(await p.evaluate(()=>choiceCalls),1);assert.equal(await btn(p,'handoff').count(),0);
  await p.evaluate(()=>{recipeAllowed=true;refresh();});
  await btn(p,'handoff').click();await field(p,'model').selectOption('0');await field(p,'catalog').selectOption('0');
  await p.evaluate(()=>{recipeAllowed=false;document.querySelector('[data-cad-action="review"]').click();});
  assert.equal(await p.evaluate(()=>payloads.length),0);assert.equal(await field(p,'catalog').count(),0);
  await p.evaluate(()=>{recipeAllowed=true;holdHandoff=true;refresh();});
  await btn(p,'handoff').click();await field(p,'model').selectOption('0');await field(p,'catalog').selectOption('0');
  await btn(p,'review').click();await p.waitForFunction(()=>!!window.releaseHandoff);
  await p.evaluate(()=>{recipeAllowed=false;refresh();recipeAllowed=true;refresh();releaseHandoff();});
  await p.waitForTimeout(30);assert.equal(await p.evaluate(()=>payloads.length),0);
  assert.equal(await p.locator('[data-cad-shape]').count(),1);assert.equal(await btn(p,'handoff').isEnabled(),true);
});
test('Save project and open recipe downloads edited geometry before handing off',async t=>{
  const p=await fixture(t,{capability:true});await p.evaluate(()=>{recipeAllowed=true;refresh();});
  await btn(p,'rounded').click();await field(p,'width').fill('910.125');await field(p,'height').fill('420.5');
  await field(p,'radius').fill('25.75');await field(p,'partName').fill('Worktop');await field(p,'material').fill('Oak');
  await field(p,'quantity').fill('2');await btn(p,'apply').click();await btn(p,'handoff').click();
  assert.equal(await btn(p,'review').getAttribute('aria-label'),'Save project and open recipe');
  await p.evaluate(()=>{
    window.downloadAttempts=0;const click=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){if(this.download)downloadAttempts++;return click.call(this);};
    const record=window.payloads.push.bind(window.payloads);
    window.payloads.push=value=>{window.handoffCheck={downloads:downloadAttempts,dirty:space.hasUnsavedChanges(),company};return record(value);};
  });
  await btn(p,'review').click();assert.equal(await p.evaluate(()=>downloadAttempts),0);
  await field(p,'model').selectOption('0');await field(p,'catalog').selectOption('0');
  const [download]=await Promise.all([p.waitForEvent('download'),btn(p,'review').click()]);
  assert.match(download.suggestedFilename(),/\.markcad\.json$/);
  const json=JSON.parse(await require('node:fs/promises').readFile(await download.path(),'utf8'));
  assert.deepEqual(json.parts,[{id:'part-1',name:'Worktop',type:'rounded',x:0,y:0,quantity:2,material:'Oak',width:910.125,height:420.5,radius:25.75}]);
  assert.deepEqual(await p.evaluate(()=>handoffCheck),{downloads:1,dirty:false,company:'aa'});
  await btn(p,'handoff').click();assert.equal(await btn(p,'review').getAttribute('aria-label'),'Open recipe for review');
  await field(p,'model').selectOption('0');await field(p,'catalog').selectOption('0');await btn(p,'review').click();
  assert.equal(await p.evaluate(()=>downloadAttempts),1);
  await p.evaluate(()=>{window.company='bb';refresh();});assert.equal(await p.locator('[data-cad-shape]').count(),0);
});

test('a failed recipe handoff retains model and material choices for retry but clears them on authority change',async t=>{
  const p=await fixture(t,{width:390});await btn(p,'panel').click();await btn(p,'handoff').click();
  await field(p,'model').selectOption('0');await field(p,'catalog').selectOption('0');await p.evaluate(()=>{rejectHandoff=true;});await btn(p,'review').click();
  await p.waitForFunction(()=>document.querySelector('.wf-cad > .cad-status')?.textContent===WFCadCopy.en.failed&&document.querySelector('[data-cad-action="review"]')?.disabled===false);
  assert.equal(await field(p,'model').inputValue(),'0');assert.equal(await field(p,'catalog').inputValue(),'0');assert.equal(await p.evaluate(()=>payloads.length),0);
  await p.evaluate(()=>{space.updateLanguage('ar');refresh();});assert.equal(await field(p,'model').inputValue(),'0');assert.equal(await field(p,'catalog').inputValue(),'0');
  await p.evaluate(()=>{rejectHandoff=false;});await btn(p,'review').click();await p.waitForFunction(()=>payloads.length===1);
  assert.equal(await p.evaluate(()=>payloads[0].modelId),3);assert.deepEqual(await p.evaluate(()=>payloads[0].lines),[{materialId:'oak',parts:1,areaM2:'0.21'}]);
  await btn(p,'handoff').click();await field(p,'model').selectOption('0');await field(p,'catalog').selectOption('0');
  await p.evaluate(()=>{company='bb';refresh();});assert.equal(await field(p,'model').count(),0);assert.equal(await field(p,'catalog').count(),0);assert.equal(await p.locator('[data-cad-shape]').count(),0);
});

test('private copy saves explicitly, retries exact bytes and UUID, and keeps later edits dirty',async t=>{
  const p=await fixture(t,{cloud:true,width:390});await btn(p,'rounded').click();
  await field(p,'width').fill('850.125');await field(p,'quantity').fill('3');await btn(p,'apply').click();
  await btn(p,'files').click();assert.equal(await p.evaluate(()=>cloudCalls.length),0);
  await p.evaluate(()=>{window.failCloud='save';});await btn(p,'cloudSave').click();
  await p.waitForFunction(()=>cloudCalls.length===1&&!document.querySelector('[data-cad-action="cloudSave"]').disabled);
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);
  const first=await p.evaluate(()=>cloudCalls[0].payload);assert.match(first.name,/\.markcad\.json$/);
  assert.match(first.requestId,/^[0-9a-f-]{36}$/);assert.equal(JSON.parse(first.text).parts[0].width,850.125);
  await p.evaluate(()=>{window.cloudSaveAllowed=false;refresh();space.updateLanguage('fr');window.cloudSaveAllowed=true;refresh();
    failCloud='';window.holdCloud='save';});await btn(p,'cloudSave').click();
  await p.waitForFunction(()=>typeof window.releaseCloud==='function');
  assert.deepEqual(await p.evaluate(()=>cloudCalls[1].payload),first);
  await btn(p,'circle').click();await p.evaluate(()=>{window.holdCloud='';releaseCloud();});
  await p.waitForFunction(()=>!document.querySelector('[data-cad-action="cloudSave"]').disabled);
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);assert.equal(await p.locator('[data-cad-shape]').count(),2);
  assert.equal(await p.evaluate(()=>cloudReceipts),1);assert.equal(await p.locator('.cad-cloud-status').textContent(),await p.evaluate(()=>WFCadCopy.fr.cloudSavedEarlier));
  await btn(p,'cloudSave').click();await p.waitForFunction(()=>!space.hasUnsavedChanges());
  const last=await p.evaluate(()=>cloudCalls[2].payload);assert.notEqual(last.requestId,first.requestId);
  assert.equal(JSON.parse(last.text).parts.length,2);assert.equal(await p.evaluate(()=>cloudCalls.length),3);
});

test('My Files pages through filtered snapshots, checks geometry, and confirms before replacing a dirty drawing',async t=>{
  const p=await fixture(t,{cloud:true,width:320,language:'ar'});await btn(p,'panel').tap();
  await p.evaluate(()=>{window.firstPageEmpty=true;window.confirmations=0;window.allowDiscard=false;
    window.confirm=()=>{confirmations++;return allowDiscard;};});
  await btn(p,'files').tap();await btn(p,'cloudOpen').tap();await btn(p,'cloudNext').tap();
  assert.deepEqual(await p.evaluate(()=>cloudCalls.map(c=>c.payload.offset)),[0,60]);
  const file=p.getByRole('button',{name:/Top\.markcad\.json/});
  assert.ok((await file.boundingBox()).height>=44);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await file.tap();await p.waitForFunction(()=>document.body.innerText.includes(WFCadCopy.ar.invalidProject));
  assert.equal(await p.evaluate(()=>confirmations),0);assert.equal(await p.locator('[data-cad-shape]').count(),1);
  await p.evaluate(()=>{window.cloudText=WFCadCore.exportProject({...WFCadCore.emptyProject('Private cabinet'),parts:WFCadCore.template('cabinet',k=>k)});});
  await file.tap();await p.waitForFunction(()=>confirmations===1);
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);assert.equal(await p.locator('[data-cad-shape]').count(),1);
  await p.evaluate(()=>{window.allowDiscard=true;});await file.tap();await p.waitForFunction(()=>!space.hasUnsavedChanges());
  assert.equal(await field(p,'name').inputValue(),'Private cabinet');
  assert.equal(await p.evaluate(()=>confirmations),2);assert.ok(await p.locator('[data-cad-shape]').count()>1);
});

test('private copy permissions, dirty forms, and scope changes fence late reads and file names',async t=>{
  const p=await fixture(t,{cloud:true});await btn(p,'panel').click();await btn(p,'files').click();await btn(p,'cloudOpen').click();
  const file=p.getByRole('button',{name:/Top\.markcad\.json/});
  await p.evaluate(()=>{window.holdCloud='read';window.cloudText=WFCadCore.exportProject(WFCadCore.emptyProject('Old company'));});
  await file.click();await p.waitForFunction(()=>!!window.releaseCloud);await field(p,'width').fill('799');
  await p.evaluate(()=>{releaseCloud();window.holdCloud='';});
  await p.waitForFunction(()=>!document.querySelector('[data-cad-action="cloudSave"]').disabled);
  assert.equal(await field(p,'width').inputValue(),'799');assert.equal(await p.locator('[data-cad-shape]').count(),1);
  await btn(p,'apply').click();await p.evaluate(()=>{window.holdCloud='read';window.releaseCloud=null;});
  await file.click();await p.waitForFunction(()=>!!window.releaseCloud);
  await p.evaluate(()=>{window.cloudOpenAllowed=false;refresh();window.cloudOpenAllowed=true;refresh();releaseCloud();});
  assert.equal(await file.count(),0);assert.equal(await field(p,'width').inputValue(),'799');
  await p.evaluate(()=>{window.holdCloud='list';window.releaseCloud=null;});await btn(p,'cloudOpen').click();
  await p.waitForFunction(()=>!!window.releaseCloud);await p.evaluate(()=>{window.company='other';refresh();releaseCloud();});
  assert.equal(await p.locator('[data-cad-shape]').count(),0);assert.equal(await file.count(),0);
  assert.equal(await p.evaluate(()=>document.body.textContent.includes('Old company')),false);
  await p.evaluate(()=>{window.cloudSaveAllowed=false;window.cloudOpenAllowed=false;refresh();});
  assert.equal(await btn(p,'cloudSave').count(),0);assert.equal(await btn(p,'cloudOpen').count(),0);
  assert.equal(await btn(p,'save').count(),1);assert.equal(await btn(p,'open').count(),1);
});

test('a cloud read completing during a drag or after a cancelled form edit preserves the edited drawing',async t=>{
  const p=await fixture(t,{cloud:true});await btn(p,'panel').click();await btn(p,'files').click();await btn(p,'cloudOpen').click();
  const file=p.getByRole('button',{name:/Top\.markcad\.json/});
  await p.evaluate(()=>{window.holdCloud='read';window.confirmations=0;window.confirm=()=>{confirmations++;return true;};
    window.cloudText=WFCadCore.exportProject(WFCadCore.emptyProject('Different drawing'));});
  await file.click();await p.waitForFunction(()=>!!window.releaseCloud);
  await p.locator('.cad-command-drawer > summary').click();
  const part=p.locator('[data-cad-shape]');await part.scrollIntoViewIfNeeded();
  const shape=await part.boundingBox(),x=shape.x+shape.width/2,y=shape.y+shape.height/2;
  assert.ok(await p.evaluate(([x,y])=>!!document.elementFromPoint(x,y)?.closest('[data-cad-shape]'),[x,y]),JSON.stringify({x,y,hit:await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.outerHTML?.slice(0,250),[x,y])}));
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+12,y+7);
  await p.evaluate(()=>{releaseCloud();});await p.waitForFunction(()=>!document.querySelector('[data-cad-action="cloudSave"]').disabled);
  await p.mouse.up();assert.ok(Number(await field(p,'x').inputValue())>0);
  await p.evaluate(()=>{releaseCloud=null;});await p.locator('.cad-command-drawer > summary').click();await file.click();await p.waitForFunction(()=>!!window.releaseCloud);
  await field(p,'width').fill('987');await p.locator('.cad-inspector [data-cad-action="cancel"]').click();await p.evaluate(()=>{releaseCloud();});
  await p.waitForFunction(()=>!document.querySelector('[data-cad-action="cloudSave"]').disabled);
  assert.equal(await field(p,'width').inputValue(),'600');assert.equal(await p.evaluate(()=>confirmations),0);
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);
});

test('server-side access denial removes private file names and preserves geometry when local permissions lag',async t=>{
  const p=await fixture(t,{cloud:true});await btn(p,'panel').click();await btn(p,'files').click();await btn(p,'cloudOpen').click();
  const file=p.getByRole('button',{name:/Top\.markcad\.json/});
  await p.evaluate(()=>{window.failCloud='read';window.cloudError='ACCESS_DENIED';});await file.click();
  await p.waitForFunction(()=>document.body.textContent.includes(WFCadCopy.en.cloudDenied));
  assert.equal(await p.evaluate(()=>document.body.textContent.includes('Top.markcad.json')),false);
  assert.equal(await p.locator('[data-cad-shape]').count(),1);assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);
});

test('the local-only host has no cloud controls and private file actions fit all five languages on a phone',async t=>{
  const local=await fixture(t);await btn(local,'files').click();
  assert.equal(await btn(local,'cloudSave').count(),0);assert.equal(await btn(local,'cloudOpen').count(),0);
  const p=await fixture(t,{cloud:true,width:320});await btn(p,'files').click();
  for(const lang of ['en','ar','tr','fr','ru']){
    await p.evaluate(l=>space.updateLanguage(l),lang);
    for(const key of ['cloudSave','cloudOpen']){
      assert.equal(await btn(p,key).textContent(),await p.evaluate(([l,k])=>WFCadCopy[l][k],[lang,key]));
      const box=await btn(p,key).boundingBox();assert.ok(box.height>=44&&box.width>=44);
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.equal(await p.evaluate(()=>cloudCalls.length),0);
});

test('after an unconfirmed upload, saving changed bytes requires a fresh explicit copy and an independent UUID',async t=>{
  const p=await fixture(t,{cloud:true});await btn(p,'panel').click();await btn(p,'files').click();
  await p.evaluate(()=>{window.failCloud='save';window.allowNew=false;window.prompts=[];window.confirm=prompt=>{prompts.push(prompt);return allowNew;};});
  await btn(p,'cloudSave').click();await p.waitForFunction(()=>!document.querySelector('[data-cad-action="cloudSave"]').disabled);
  await btn(p,'circle').click();await p.evaluate(()=>{window.failCloud='';});await btn(p,'cloudSave').click();
  assert.equal(await p.evaluate(()=>cloudCalls.length),1);assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);
  assert.deepEqual(await p.evaluate(()=>prompts),[await p.evaluate(()=>WFCadCopy.en.cloudNewCopy)]);
  await p.evaluate(()=>{allowNew=true;});await btn(p,'cloudSave').click();await p.waitForFunction(()=>!space.hasUnsavedChanges());
  const [a,b]=await p.evaluate(()=>cloudCalls.map(c=>c.payload));assert.notEqual(a.requestId,b.requestId);
  assert.equal(JSON.parse(a.text).parts.length,1);assert.equal(JSON.parse(b.text).parts.length,2);
});

test('a retired cloud save attempt offers an explicit new copy without losing the current drawing',async t=>{
  const p=await fixture(t,{cloud:true});await btn(p,'panel').click();await btn(p,'files').click();
  await p.evaluate(()=>{window.failCloud='save';window.allowNew=false;window.prompts=[];window.confirm=prompt=>{prompts.push(prompt);return allowNew;};});
  await btn(p,'cloudSave').click();await p.waitForFunction(()=>!document.querySelector('[data-cad-action="cloudSave"]').disabled);
  await p.evaluate(()=>{window.cloudError='IDEMPOTENCY_MISMATCH';});await btn(p,'cloudSave').click();
  await p.waitForFunction(()=>!document.querySelector('[data-cad-action="cloudSave"]').disabled);
  assert.equal(await p.locator('.cad-cloud-status').textContent(),await p.evaluate(()=>WFCadCopy.en.cloudRetryRetired));
  const attempts=await p.evaluate(()=>cloudCalls.map(c=>c.payload));assert.equal(attempts.length,2);assert.deepEqual(attempts[0],attempts[1]);
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);assert.equal(await p.locator('[data-cad-shape]').count(),1);
  await p.evaluate(()=>{window.failCloud='';});await btn(p,'cloudSave').click();
  await p.waitForFunction(()=>!document.querySelector('[data-cad-action="cloudSave"]').disabled);
  assert.equal(await p.evaluate(()=>cloudCalls.length),2);
  assert.deepEqual(await p.evaluate(()=>prompts),[await p.evaluate(()=>WFCadCopy.en.cloudRetryNewCopy)]);
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);
  await p.evaluate(()=>{allowNew=true;});await btn(p,'cloudSave').click();await p.waitForFunction(()=>!space.hasUnsavedChanges());
  const last=await p.evaluate(()=>cloudCalls.at(-1).payload);assert.notEqual(last.requestId,attempts[0].requestId);
  assert.equal(last.name,attempts[0].name);assert.equal(last.text,attempts[0].text);assert.equal(await p.evaluate(()=>cloudReceipts),1);
});

test('both storage quota errors keep the drawing editable and expose the storage message',async t=>{
  const p=await fixture(t,{cloud:true});await btn(p,'panel').click();await btn(p,'files').click();
  for(const code of ['STORAGE_LIMIT_REACHED','INVALID_STORAGE_QUOTA']){
    await p.evaluate(value=>{window.failCloud='save';window.cloudError=value;},code);await btn(p,'cloudSave').click();
    await p.waitForFunction(()=>!document.querySelector('[data-cad-action="cloudSave"]').disabled);
    assert.equal(await p.locator('.cad-cloud-status').textContent(),await p.evaluate(()=>WFCadCopy.en.cloudQuota));
    assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);assert.equal(await p.locator('[data-cad-shape]').count(),1);
    assert.equal(await btn(p,'save').isEnabled(),true);assert.equal(await p.evaluate(()=>window.cloudReceipts||0),0);
  }
  await field(p,'width').fill('903');await btn(p,'apply').click();assert.equal(await field(p,'width').inputValue(),'903');
});
test('calibrated line drawing converts selected contours into editable DXF',async t=>{
  const p=await fixture(t,{language:'en',width:390});
  const encoded=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=400;c.height=300;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,400,300);g.strokeStyle='black';g.lineWidth=3;g.strokeRect(20,20,120,80);g.strokeRect(200,100,120,100);return c.toDataURL().split(',')[1];});
  await btn(p,'photoTrace').click();const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').click()]);
  await chooser.setFiles({name:'drawing.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')});
  const dialog=p.locator('.cad-photo-flow[open]'),canvas=dialog.locator('canvas');await canvas.waitFor();
  const box=await canvas.boundingBox();await p.mouse.click(box.x+box.width*.1,box.y+box.height*.7);await p.mouse.click(box.x+box.width*.6,box.y+box.height*.7);
  await dialog.locator('[data-cad-field="photoDistance"]').fill('400');await dialog.locator('[data-cad-field="photoThickness"]').fill('18');
  await dialog.locator('[data-cad-action="photoVector"]').click();const vector=p.locator('.cad-vector-dialog[open]');
  await vector.locator('.cad-vector-list input').nth(3).waitFor({timeout:30000});await vector.locator('.cad-vector-list input').nth(0).check();await vector.locator('.cad-vector-list input').nth(2).check();
  await vector.getByRole('button',{name:'Add selected to drawing'}).click();assert.equal(await p.locator('[data-cad-shape="outline"]').count(),2);
  await btn(p,'files').click();const [download]=await Promise.all([p.waitForEvent('download'),btn(p,'exportDxf').click()]);
  const content=await require('node:fs/promises').readFile(await download.path(),'utf8');const result=await p.evaluate(data=>WFCadCore.importDxf(data),content);assert.equal(result.ok,true);assert.equal(result.parts.length,2);
});

test('company drawing opens properties for existing parts and restores home focus after removal',async t=>{
  for(const [width,height,language] of [[320,568,'ar'],[768,1024,'tr'],[1366,768,'en']]){
    const p=await fixture(t,{width,height,language,drawerOpen:false,canvasRoute:true});
    const aside=p.locator('.cad-aside');
    assert.equal(await aside.isVisible(),false);
    await addCanvasPanel(p);
    assert.equal(await p.locator('[data-cad-shape="panel"]').count(),1);
    await btn(p,'modelTree').tap();assert.equal(await aside.locator('.cad-part-row').evaluate(n=>n===document.activeElement),true);
    const position=aside.locator('.cad-drawing-position'),materials=aside.locator('.cad-material-group');
    assert.equal(await position.evaluate(n=>n.open),false);assert.equal(await materials.evaluate(n=>n.open),false);
    await position.locator('summary').click();await field(p,'x').fill('20');
    await field(p,'width').fill('1000');await field(p,'material').fill('Oak');await field(p,'quantity').fill('2');
    await aside.locator('[data-cad-action="apply"]').click();
    assert.equal(await field(p,'x').inputValue(),'20');assert.equal(await position.evaluate(n=>n.open),true);
    await materials.locator('summary').click();assert.match(await materials.locator('.cad-material-line').innerText(),/Oak/);
    assert.equal(await materials.locator('.cad-material-total strong').innerText(),await p.evaluate(lang=>new Intl.NumberFormat(lang).format(2),language));
    await aside.locator('[data-cad-action="remove"]').click();assert.equal(await aside.isVisible(),false);
    assert.equal(await p.locator('.cad-category-card').first().evaluate(n=>n===document.activeElement),true);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  }
});

test('empty drawing greets with Mark and clears the face as soon as sketching starts',async t=>{
  const page=await fixture(t,{width:390,language:'ar'});
  const face=page.locator('.cad-welcome-face');
  const title=page.locator('.cad-welcome-title');
  assert.equal(await title.innerText(),await page.evaluate(()=>WFCadCopy.ar.title));
  assert.equal(await title.locator('svg').count(),0);
  assert.equal(await page.locator('.cad-welcome-brand .cad-welcome-face').count(),1);
  assert.ok(await face.isVisible());
  assert.equal(new URL(await face.getAttribute('src')).pathname,'/assets/mark-section/cad.webp');
  assert.equal(await face.getAttribute('data-mark-mascot'),'cad');
  const help=page.locator('.cad-help img');
  assert.equal(await help.getAttribute('src'),await face.getAttribute('src'));
  assert.equal(await help.getAttribute('width'),'32');
  assert.equal(await help.getAttribute('height'),'32');
  const size=await face.boundingBox();assert.ok(size.width>=150 && size.width<=260);
  for(const [width,height] of [[320,568],[740,360],[1024,768]]){
    await page.setViewportSize({width,height});
    const stage=await page.locator('.cad-stage').boundingBox(),box=await face.boundingBox();
    assert.ok(box.width>110 && box.width<=256);
    assert.ok(box.x>=stage.x && box.y>=stage.y && box.y+box.height<=stage.y+stage.height);
  }
  assert.ok(await face.evaluate(img=>img.complete && img.naturalWidth>0));
  assert.equal(await face.evaluate(img=>getComputedStyle(img).animationName),'none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await face.evaluate(img=>getComputedStyle(img).animationName),'mark-section-cad');
  await page.evaluate(()=>{document.documentElement.dataset.wfMotion='reduced';});
  assert.equal(await face.evaluate(img=>getComputedStyle(img).animationName),'none');
  await btn(page,'outline').first().click();
  assert.equal(await face.isVisible(),false);
  assert.equal(await title.isVisible(),false);
});

test('a finger selects a face plane and an exact segment follows a touch drag',async t=>{
  if(process.env.BROWSER_ENGINE==='webkit')return t.skip('CDP touch input requires Chromium');
  const page=await fixture(t,{width:390,language:'ar'});
  await btn(page,'panel').first().click();await chooseView(page,'photo3d');
  const panel=page.locator('.cad-inline-preview'),view=panel.locator('.cad-orbit-surface');
  await panel.locator('[data-cad-action="drawFace"]').click();
  const top=view.locator('[data-solid-face="top"]');
  const uvScreen=(poly,uv)=>{
    const pts=Array.from(poly.points),x=pts[0].x+uv[0]*(pts[1].x-pts[0].x)+uv[1]*(pts[3].x-pts[0].x);
    const y=pts[0].y+uv[0]*(pts[1].y-pts[0].y)+uv[1]*(pts[3].y-pts[0].y);
    const p=new DOMPoint(x,y).matrixTransform(poly.getScreenCTM());return [p.x,p.y];
  };
  await page.touchscreen.tap(...await top.evaluate(uvScreen,[.25,.35]));
  await view.locator('[data-sketch-plane="top"]').waitFor();
  const tools=panel.locator('.cad-view-controls').filter({has:page.locator('[data-cad-action="finishSketch"]')});
  await tools.locator('summary').click();
  await tools.locator('[data-cad-field="sketchAxis"]').selectOption('horizontal');
  await tools.locator('[data-cad-field="sketchLength"]').fill('75');
  await view.scrollIntoViewIfNeeded();
  const start=await top.evaluate(uvScreen,[.45,.4]),end=await top.evaluate(uvScreen,[.58,.6]);
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start[0],y:start[1]}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:end[0],y:end[1]}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await tools.locator('[data-cad-action="finishSketch"]').click();
  const stroke=view.locator('[data-face-sketch="top"]');
  await stroke.waitFor();
  const uv=await stroke.evaluate(n=>Array.from(n.points,p=>[p.x,p.y]));
  assert.equal(uv.length,2);
  assert.ok(Math.abs(uv[1][1]-uv[0][1])<1e-6);
  assert.ok(Math.abs((uv[1][0]-uv[0][0])*600-75)<1e-4);
});

test('corner edits in the solid view reshape the plan and can be undone',async t=>{
  const page=await fixture(t,{width:900});
  await btn(page,'panel').first().click();await chooseView(page,'photo3d');
  const panel=page.locator('.cad-inline-preview'),view=panel.locator('.cad-orbit-surface');
  const section=panel.locator('details').filter({has:page.locator('[data-cad-field="solidCorner"]')});
  await section.locator('summary').click();await view.scrollIntoViewIfNeeded();
  const handle=view.locator('[data-solid-corner="1"]').last(),box=await handle.boundingBox();
  assert.ok(box);
  const x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+20,y+8,{steps:4});await page.mouse.up();
  await page.waitForFunction(()=>document.querySelector('[data-cad-shape="outline"]'));
  await section.locator('[data-cad-field="sketchSetback"]').fill('10');
  await section.locator('[data-cad-action="sketchChamfer"]').click();
  assert.equal(await view.locator('[data-solid-face="top"]').evaluate(n=>n.points.length),5);
  await chooseView(page,'drawingView');await btn(page,'undo').click();
  assert.equal(await page.locator('[data-cad-shape="outline"]').evaluate(n=>n.points.length),4);
});

test('touch orbit and pinch-pan reset independently of a saved sketch on a part',async t=>{
  if(process.env.BROWSER_ENGINE==='webkit')return t.skip('CDP touch input requires Chromium');
  const page=await fixture(t,{width:390,language:'ar'});
  await btn(page,'panel').first().click();
  await chooseView(page,'photo3d');
  const panel=page.locator('.cad-inline-preview'),view=panel.locator('svg[role="img"]').first();
  const top=view.locator('polygon[data-surface]').first();
  await top.waitFor();await view.scrollIntoViewIfNeeded();
  const box=await view.boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2;
  const session=await page.context().newCDPSession(page);
  const touch=(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([id,x,y])=>({id,x,y}))});
  const initialProjection=await top.getAttribute('points');
  const initialBox=await view.getAttribute('viewBox');
  await touch('touchStart',[[1,cx,cy]]);
  await touch('touchMove',[[1,cx+35,cy-12]]);await touch('touchEnd',[]);
  await page.waitForFunction(before=>document.querySelector('.cad-inline-preview [data-surface]')?.getAttribute('points')!==before,initialProjection);
  const rotatedBox=await view.getAttribute('viewBox');
  await touch('touchStart',[[1,cx-18,cy],[2,cx+18,cy]]);
  await touch('touchMove',[[1,cx-25,cy+10],[2,cx+45,cy+10]]);await touch('touchEnd',[]);
  assert.ok(Number((await view.getAttribute('viewBox')).split(' ')[2])<Number(rotatedBox.split(' ')[2]));
  await panel.locator('[data-cad-action="fit"]').click();
  assert.equal(await view.getAttribute('viewBox'),initialBox);
  await panel.locator('[data-cad-action="drawFace"]').click();
  const samples=await top.evaluate(poly=>{
    const pts=Array.from(poly.points),matrix=poly.getScreenCTM();
    const center={x:pts.reduce((s,v)=>s+v.x,0)/pts.length,y:pts.reduce((s,v)=>s+v.y,0)/pts.length};
    return pts.slice(0,2).map(v=>{
      const p=new DOMPoint(center.x*.75+v.x*.25,center.y*.75+v.y*.25).matrixTransform(matrix);
      return [p.x,p.y];
    });
  });
  assert.ok(await page.evaluate(points=>points.every(([x,y])=>document.elementFromPoint(x,y)?.closest('.cad-orbit-surface')),samples),'Sketch points must be visible and reachable after entering face drawing');
  for(const [x,y] of samples)await page.touchscreen.tap(x,y);
  await panel.locator('[data-cad-action="finishSketch"]').click();
  await panel.locator('[data-face-sketch="top"]').first().waitFor();
  await chooseView(page,'drawingView');
  const drawer=page.locator('.cad-command-drawer');
  if(!await drawer.evaluate(el=>el.open))await drawer.locator('summary').first().click();
  const [download]=await Promise.all([page.waitForEvent('download'),btn(page,'save').click()]);
  const project=JSON.parse(await require('node:fs/promises').readFile(await download.path(),'utf8'));
  assert.equal(project.parts.length,1);assert.equal(project.parts[0].faceSketches[0].face,'top');
  assert.ok(project.parts[0].faceSketches[0].points.length>=2);
});

test('photo finish import stays local, resizes photos and rejects non-images',async t=>{
  const page=await fixture(t);
  const outcome=await page.evaluate(async()=>{
    const {readCustomFinish}=await import('/cad-custom-finish.mjs');
    const c=document.createElement('canvas');c.width=1200;c.height=800;
    const ctx=c.getContext('2d');ctx.fillStyle='#904922';ctx.fillRect(0,0,c.width,c.height);
    const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
    const data=await readCustomFinish(new File([blob],'walnut.png',{type:'image/png'}));
    const img=new Image();img.src=data;await img.decode();
    let rejected=false;try{await readCustomFinish(new File(['<svg/>'],'image.png',{type:'image/png'}));}catch{rejected=true;}
    const base={...WFCadCore.emptyProject('Custom finish'),parts:[{id:'one',name:'Panel',type:'panel',width:100,height:80,x:0,y:0,quantity:1,material:'',finish:'custom',finishImage:data}]};
    const saved=WFCadCore.parseProject(WFCadCore.exportProject(base));
    return {width:img.naturalWidth,height:img.naturalHeight,rejected,saved:saved.parts[0].finishImage===data};
  });
  assert.deepEqual(outcome,{width:512,height:341,rejected:true,saved:true});
});

test('5D walnut and a personal photo survive orbit, project save and textured GLB export',async t=>{
  const page=await fixture(t,{width:390,language:'ar'});
  await btn(page,'panel').first().click();
  await chooseView(page,'realisticView');
  const panel=page.locator('.cad-inline-preview');
  await panel.locator('[data-finish-key="american-walnut"]').click();
  await panel.locator('[data-cad-action="applyFinish"]').click();
  const preview=panel.locator('svg[role="img"]').first();
  const cap=preview.locator('polygon[data-surface]').first();
  await cap.waitFor();
  assert.equal(await panel.locator('[data-cad-field="previewMaterial"]').inputValue(),'american-walnut');
  const before=await cap.getAttribute('points');
  if(process.env.BROWSER_ENGINE==='webkit'){
    await preview.focus();await page.keyboard.press('ArrowRight');
  }else{
    await preview.scrollIntoViewIfNeeded();
    const box=await preview.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
    const session=await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+25,y:y-10}]});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await page.waitForFunction(points=>document.querySelector('.cad-inline-preview polygon[data-surface]')?.getAttribute('points')!==points,before);
  const bytes=await require('node:fs/promises').readFile(path.join(root,'assets/cad-materials/travertine.jpg'));
  await panel.locator('[data-cad-field="finishImage"]').setInputFiles({name:'shop.jpg',mimeType:'image/jpeg',buffer:bytes});
  await page.waitForFunction(()=>document.querySelector('[data-cad-field="previewMaterial"]').value==='custom');
  await panel.locator('[data-cad-action="applyFinish"]').click();
  const [glb]=await Promise.all([page.waitForEvent('download'),panel.locator('[data-cad-action="exportGlb"]').click()]);
  const model=await require('node:fs/promises').readFile(await glb.path());
  const gltf=JSON.parse(model.toString('utf8',20,20+model.readUInt32LE(12)));
  assert.equal(gltf.images[0].mimeType,'image/jpeg');
  await chooseView(page,'drawingView');
  const drawer=page.locator('.cad-command-drawer');
  if(!await drawer.evaluate(el=>el.open))await drawer.locator('summary').first().click();
  const [projectFile]=await Promise.all([page.waitForEvent('download'),btn(page,'save').click()]);
  const project=JSON.parse(await require('node:fs/promises').readFile(await projectFile.path(),'utf8'));
  assert.equal(project.parts[0].finish,'custom');
  const image=Buffer.from(project.parts[0].finishImage.split(',')[1],'base64');
  const offset=20+model.readUInt32LE(12)+8+gltf.bufferViews[gltf.images[0].bufferView].byteOffset;
  assert.deepEqual(model.subarray(offset,offset+image.length),image);
});

test('orbit keeps the same texture and cap nodes; zoom updates only the viewport',async t=>{
  const page=await fixture(t,{width:390,language:'ar'});
  await btn(page,'circle').first().click();await chooseView(page,'realisticView');
  const preview=page.locator('.cad-inline-preview svg[role="img"]');
  await preview.locator('pattern image').first().waitFor({state:'attached'});
  const result=await preview.evaluate(svg=>{
    const image=svg.querySelector('pattern image'),top=svg.querySelector('[data-solid-face="top"]');
    const initialPoints=top.getAttribute('points'),inc=key=>svg.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
    const watch=new MutationObserver(()=>{});
    watch.observe(svg,{subtree:true,attributes:true,childList:true});
    const started=performance.now();
    for(let i=0;i<25;i++)inc('ArrowRight');
    const elapsed=performance.now()-started,orbitRecords=watch.takeRecords();
    const addedImages=orbitRecords.flatMap(r=>Array.from(r.addedNodes)).filter(n=>n.nodeName==='image'||n.querySelector?.('image')).length;
    const beforeZoom=svg.getAttribute('viewBox');
    for(let i=0;i<4;i++)inc('+');
    const zoomRecords=watch.takeRecords();watch.disconnect();
    return {sameImage:image===svg.querySelector('pattern image'),sameCap:top===svg.querySelector('[data-solid-face="top"]'),
      changed:initialPoints!==top.getAttribute('points'),zoomed:beforeZoom!==svg.getAttribute('viewBox'),addedImages,
      zoomMutations:zoomRecords.filter(r=>r.target!==svg||r.attributeName!=='viewBox').length,elapsed};
  });
  assert.equal(result.sameImage,true);assert.equal(result.sameCap,true);assert.equal(result.changed,true);
  assert.equal(result.zoomed,true);assert.equal(result.addedImages,0);assert.equal(result.zoomMutations,0);
  t.diagnostic('25 orbit updates on a 64-edge solid: '+result.elapsed.toFixed(1)+' ms JS/DOM time');
});

test('an open 335 tab can paint every face with the unversioned materials module',async t=>{
  const page=await fixture(t,{width:390});
  const result=await page.evaluate(async()=>{
    const {paintMaterialFaces}=await import('/cad-materials.mjs');
    const {buildFaces}=await import('/cad-face-sketch.mjs');
    const defs=document.createElementNS('http://www.w3.org/2000/svg','defs'),vertices=[[0,0],[600,0],[600,300],[0,300]];
    const faces=buildFaces(vertices,18,{yaw:Math.PI/4,pitch:Math.PI/6});
    const old=paintMaterialFaces(defs,{prefix:'cad-335',key:'walnut',image:null,vertices,width:600,height:300,depth:18,faces,light:65});
    return {applied:faces.every(face=>defs.querySelector(old.fills.get(face.id).slice(4,-1))),lighting:!!defs.querySelector(old.lighting.slice(4,-1))};
  });
  assert.deepEqual(result,{applied:true,lighting:true});
});

test('Mark glances, winks and smiles with animated motion and holds still with reduced motion',async t=>{
  const page=await fixture(t);
  await page.goto('https://cad.invalid/assets/cad-mark-welcome.svg?v=337');
  await page.emulateMedia({reducedMotion:'no-preference'});
  const expressions=await page.evaluate(()=>{
    const samples=[['.gaze',3200],['.wink',1080],['.smile',1300]];
    return samples.map(([selector,ms])=>{
      const element=document.querySelector(selector);
      const animation=element.getAnimations()[0];
      animation.pause();animation.currentTime=ms;
      const matrix=new DOMMatrix(getComputedStyle(element).transform);
      return [matrix.a,matrix.d,matrix.e];
    });
  });
  assert.ok(expressions[0][2]>4 && expressions[1][1]<.2 && expressions[2][0]>1.2);
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.evaluate(()=>document.getAnimations().length),0);
});

test('Arabic phone sofa template rejects incompatible dimensions and creates editable outlines',async t=>{
  const p=await fixture(t,{width:360,language:'ar'});
  await openSeatingFamily(p,'sofa');
  const dialog=p.getByRole('dialog',{name:'مخطط كنبة'});
  await dialog.locator('[data-cad-field="sofaWidth"]').fill('1000');
  await dialog.locator('[data-cad-action="apply"]').click();
  assert.match(await dialog.getByRole('status').textContent(),/300 مم/);
  await dialog.locator('[data-cad-field="sofaWidth"]').fill('2100');
  await dialog.locator('[data-cad-field="sofaArmWidth"]').fill('150');
  await dialog.locator('[data-cad-field="sofaSeats"]').fill('2');
  await dialog.locator('[data-cad-field="sofaGap"]').fill('20');
  await dialog.locator('[data-cad-action="apply"]').click();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await p.locator('.cad-board [data-cad-shape]').count(),5);
});

test('3D and 5D frame every positioned component while keeping each finish on its own piece',async t=>{
  const p=await fixture(t,{language:'en',width:768});
  await btn(p,'panel').first().click();await btn(p,'circle').first().click();
  for(const mode of ['photo3d','realisticView']){
    await chooseView(p,mode);
    const preview=p.locator('.cad-inline-preview svg.cad-orbit-surface');
    await preview.locator('[data-solid-face]').first().waitFor();
    const count=await preview.evaluate(view=>new Set([...view.querySelectorAll('[data-scene-part]')].map(n=>n.dataset.scenePart)).size);
    assert.equal(count,2);
    if(mode==='realisticView')assert.equal(await preview.locator('pattern image').count(),2);
  }
});

test('sofa diagram tracks manual dimensions and applies proportional seat suggestions only on request',async t=>{
  const p=await fixture(t,{language:'ar',width:390});
  await openSeatingFamily(p,'sofa');
  const dialog=p.locator('dialog.cad-plan-workbench[open]'),field=name=>dialog.locator('[data-cad-field="sofa'+name+'"]');
  const seats=dialog.locator('[data-sofa-component="seat"]');
  assert.equal(await seats.count(),3);
  assert.equal(await dialog.locator('[data-sofa-component="arm"]').count(),2);
  await field('Width').fill('3200');await field('Depth').fill('1100');
  assert.equal(await seats.count(),3);
  await dialog.locator('[data-cad-action="sofaSuggest"]').click();
  assert.equal(await seats.count(),5);assert.equal(await field('SeatDepth').inputValue(),'720');
  await field('Seats').fill('4');assert.equal(await seats.count(),4);
  await field('ArmWidth').fill('170');await field('Gap').fill('15');
  assert.equal(await field('ArmWidth').inputValue(),'170');assert.equal(await seats.count(),4);
  assert.equal(await dialog.locator('[data-sofa-component="back-pad"]').count(),4);
  assert.match(await dialog.locator('figcaption').innerText(),/mm/);
});

test('board corners can switch between rounded, angled and straight through the inspector',async t=>{
  const p=await fixture(t,{language:'ar',width:390});await btn(p,'panel').first().click();
  const prop=key=>p.locator('.cad-inspector [data-cad-field="'+key+'"]');
  await prop('cornerStyle').selectOption('rounded');await prop('radius').fill('23');
  await btn(p,'apply').first().click();assert.equal(await prop('radius').inputValue(),'23');
  await prop('cornerStyle').selectOption('chamfer');await prop('chamferRun').fill('35');await prop('chamferAngle').fill('30');
  await btn(p,'apply').first().click();assert.equal(await prop('cornerStyle').inputValue(),'chamfer');
  assert.equal((await prop('vertices').inputValue()).split('\n').length,8);
  await prop('cornerStyle').selectOption('panel');await btn(p,'apply').first().click();
  assert.equal(await prop('cornerStyle').inputValue(),'panel');assert.equal(await prop('vertices').count(),0);
});

test('paint multiple visible faces across 3D and 5D and undo one change',async t=>{
  const p=await fixture(t,{width:390,language:'ar'});
  await btn(p,'panel').first().click();await chooseView(p,'photo3d');
  const panel=p.locator('.cad-inline-preview'),tools=panel.locator('.cad-face-paint:has(input[type=color])');
  const face=tools.locator('select'),color=tools.locator('input[type=color]');
  await tools.locator('summary').click();await face.selectOption('top');
  await color.fill('#af1839');await tools.locator('[data-cad-action=apply]').click();
  const top=panel.locator('[data-solid-face=top]');
  await p.waitForFunction(()=>document.querySelector('[data-solid-face=top]')?.getAttribute('fill')==='#af1839');
  const side=await face.locator('option[value^="side:"]').first().getAttribute('value');
  await face.selectOption(side);await color.fill('#2255cc');await tools.locator('[data-cad-action=apply]').click();
  await chooseView(p,'realisticView');await top.waitFor();
  assert.equal(await top.getAttribute('fill'),'#af1839');
  const edge=panel.locator('[data-solid-face="'+side+'"]');
  assert.equal(await edge.getAttribute('fill'),'#2255cc');
  await tools.locator('summary').click();await face.selectOption(side);
  await tools.locator('[data-cad-action=clearFaceColor]').click();await edge.waitFor();
  assert.notEqual(await edge.getAttribute('fill'),'#2255cc');
  await chooseView(p,'drawingView');await btn(p,'undo').click();
  await chooseView(p,'photo3d');await edge.waitFor();
  assert.equal(await edge.getAttribute('fill'),'#2255cc');assert.equal(await top.getAttribute('fill'),'#af1839');
});
test('one seating workbench opens every design and keeps each draft until Apply or Cancel',async t=>{
  const p=await fixture(t,{canvasRoute:true,width:390,height:844,language:'ar'});
  const tools=p.locator('.cad-command-drawer');
  await openAllTemplates(p);
  const catalog=p.locator('dialog.cad-catalog-picker');
  assert.equal(await catalog.locator('[data-cad-action=sofaAssembly]').count(),1);
  assert.equal(await tools.locator('[data-cad-action=sofaFrame],[data-cad-action=sofa],[data-cad-action=bergere],[data-cad-action=seatingSuite],[data-cad-action=sofaSet]').count(),0);
  await btn(p,'sofaAssembly').click();
  const dialog=p.locator('dialog[open]'),pick=dialog.locator('[data-seating-family]');
  assert.deepEqual(await pick.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value)),['arc01','sofaAssembly','bergere','sofaSet','seatingSuite','sofaFrame','sofa']);
  await chooseSeatingPage(p,'dimensions');
  await dialog.locator('[data-cad-field=sofaWidth]').fill('2380');
  await chooseSeatingPage(p,'preview');
  await chooseSeatingFamily(p,'bergere');await chooseSeatingPage(p,'dimensions');await dialog.locator('[data-cad-field=sofaWidth]').fill('885');
  await chooseSeatingPage(p,'preview');
  await chooseSeatingFamily(p,'seatingSuite');
  await chooseSeatingFamily(p,'sofa');await dialog.locator('[data-cad-field=sofaSeats]').fill('4');
  await chooseSeatingFamily(p,'sofaFrame');await dialog.locator('[data-cad-field=sofaBraces]').fill('5');
  await chooseSeatingFamily(p,'bergere');assert.equal(await dialog.locator('[data-cad-field=sofaWidth]').inputValue(),'885');
  await chooseSeatingFamily(p,'sofaAssembly');assert.equal(await dialog.locator('[data-cad-field=sofaWidth]').inputValue(),'2380');
  await chooseSeatingFamily(p,'sofa');assert.equal(await dialog.locator('[data-cad-field=sofaSeats]').inputValue(),'4');
  assert.equal(await dialog.count(),1);assert.equal(await p.locator('svg [data-part-id]').count(),0);
  await dialog.locator('[data-cad-action=stepBack]').click();assert.equal(await pick.inputValue(),'sofaAssembly');
  await p.keyboard.press('Escape');await p.waitForFunction(()=>document.querySelector('dialog[open] [data-seating-family]')?.value==='bergere');
  for(const family of ['sofaFrame','sofa','seatingSuite','bergere','sofaAssembly']){
    const page=await dialog.getAttribute('data-seating-page-active');
    if(page&&page!=='preview'){
      const before=await pick.inputValue();
      assert.equal(await p.evaluate(()=>space.stepBack()),true);
      assert.equal(await dialog.getAttribute('data-seating-page-active'),'preview');
      assert.equal(await pick.inputValue(),before);
    }
    assert.equal(await p.evaluate(()=>space.stepBack()),true);assert.equal(await pick.inputValue(),family);
  }
  await dialog.locator('[data-cad-action=stepBack]').click();await dialog.waitFor({state:'hidden'});
  assert.equal(await tools.evaluate(el=>el.open),true);
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.cadAction),'templates');
  await tools.locator('.cad-drawer-header [data-cad-action=closeToolPanel]').click();
  await openAllTemplates(p);await catalog.locator('[data-cad-action=sofaAssembly]').click();assert.equal(await pick.inputValue(),'sofaAssembly');
  await chooseSeatingPage(p,'preview');
  await dialog.locator('[data-cad-action=stepBack]').click();await dialog.waitFor({state:'hidden'});
  assert.equal(await tools.evaluate(el=>el.open),true);
  await openAllTemplates(p);await catalog.locator('[data-cad-action=sofaAssembly]').click();
  await chooseSeatingFamily(p,'sofa');assert.equal(await dialog.locator('[data-cad-field=sofaSeats]').inputValue(),'4');
  await chooseSeatingFamily(p,'sofaFrame');assert.equal(await dialog.locator('[data-cad-field=sofaBraces]').inputValue(),'5');
  await dialog.locator('[data-cad-action=apply]').click();await dialog.waitFor({state:'hidden'});
  assert.equal(await p.locator('svg [data-part-id]').count(),3);
  await openAllTemplates(p);await catalog.locator('[data-cad-action=sofaAssembly]').click();assert.equal(await pick.inputValue(),'sofaAssembly');
  await chooseSeatingFamily(p,'sofa');assert.equal(await dialog.locator('[data-cad-field=sofaSeats]').inputValue(),'3');
  await dialog.locator('[data-cad-action=cancel]').click();
});
test('seating family navigation respects language changes, cancellation and company scope',async t=>{
  const p=await fixture(t,{canvasRoute:true,width:1100});
  await openSeatingFamily(p,'sofa');
  const dlg=p.locator('dialog[open]'),pick=dlg.locator('[data-seating-family]');
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),false);
  await dlg.locator('[data-cad-field=sofaWidth]').fill('2430');
  await chooseSeatingFamily(p,'sofaFrame');await dlg.locator('[data-cad-field=sofaBraces]').fill('6');
  await p.evaluate(()=>space.updateLanguage('tr'));
  assert.equal(await pick.inputValue(),'sofaFrame');
  assert.equal(await dlg.locator('[data-cad-field=sofaBraces]').inputValue(),'6');
  await chooseSeatingFamily(p,'sofa');assert.equal(await dlg.locator('[data-cad-field=sofaWidth]').inputValue(),'2430');
  await dlg.locator('[data-cad-action=cancel]').click();await dlg.waitFor({state:'hidden'});
  assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),false);
  await openSeatingFamily(p,'sofa');assert.equal(await dlg.locator('[data-cad-field=sofaWidth]').inputValue(),'2280');
  await dlg.locator('[data-cad-field=sofaWidth]').fill('2700');
  await chooseSeatingFamily(p,'seatingSuite');
  await p.evaluate(()=>{window.company='bb';window.refresh();});
  assert.equal(await dlg.count(),0);assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),false);
  await openSeatingFamily(p,'sofa');assert.equal(await dlg.locator('[data-cad-field=sofaWidth]').inputValue(),'2280');
});
test('sofa frame previews measured cross braces and inserts cut parts on a narrow Arabic phone',async t=>{
  const p=await fixture(t,{language:'ar',width:360});
  await openSeatingFamily(p,'sofaFrame');
  const dialog=p.locator('dialog[open]');
  await dialog.locator('[data-cad-field=sofaBraces]').fill('5');
  await dialog.locator('[data-cad-field=frameFinish]').selectOption('turkish-walnut');
  assert.equal(await dialog.locator('[data-sofa-component=seat]').count(),5);
  assert.match(await dialog.locator('.cad-sofa-cut-list').innerText(),/914|٩١٤/);
  assert.match(await dialog.locator('.cad-sofa-figure figcaption').innerText(),/359|٣٥٩/);
  assert.equal(await dialog.locator('.cad-sofa-cut-row').count(),3);
  await dialog.locator('[data-cad-action=apply]').click();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await p.locator('svg [data-part-id]').count(),3);
});

test('bergere on a portrait phone previews corner cuts and inserts the structural assembly',async t=>{
  const p=await fixture(t,{language:'ar',width:390,height:844});
  await openSeatingFamily(p,'bergere');
  const dlg=p.locator('dialog[open]');
  assert.equal(await dlg.locator('polygon').count(),4);
  await chooseSeatingPage(p,'dimensions');
  await dlg.locator('[data-cad-field=assemblyParts]').selectOption('frame');
  await chooseSeatingPage(p,'tools');
  await dlg.locator('details').filter({has:p.locator('.cad-sofa-cut-list')}).locator('summary').click();
  await dlg.locator('.cad-sofa-cut-row').first().waitFor();
  assert.match(await dlg.locator('ul').innerText(),/٤٥/);
  await dlg.locator('[data-cad-action=apply]').click();
  await dlg.waitFor({state:'hidden'});
  assert.ok(await p.locator('svg [data-part-id]').count()>=14);
});

test('seating tabs preserve edits and keep the heading, Apply and page navigation fixed',async t=>{
  const p=await fixture(t,{width:320,height:568,language:'ar'});
  await btn(p,'sofaAssembly').click();
  const dialog=p.locator('.cad-seating-config[open]'),tabs=dialog.getByRole('tablist');
  const panel=name=>dialog.locator('[data-seating-page="'+name+'"]');
  const viewBar=dialog.locator('.cad-seating-preview-bar');
  const actions=dialog.locator('.cad-photo-actions');
  const header=dialog.locator('.cad-seating-header');
  const scroller=dialog.locator('.cad-seating-controls');
  const positions=async()=>Promise.all([header,actions,tabs].map(n=>n.boundingBox()));
  const before=await positions();
  assert.ok(before.every(rect=>rect&&rect.y>=0&&rect.y+rect.height<=568));
  assert.equal(await panel('preview').isVisible(),false);
  assert.equal(await panel('dimensions').isVisible(),true);
  await field(p,'sofaWidth').fill('2360');
  await scroller.evaluate(node=>node.scrollTop=node.scrollHeight);
  assert.ok(await scroller.evaluate(node=>node.scrollTop>0));
  assert.deepEqual(await positions(),before);
  assert.equal(await dialog.evaluate(node=>node.scrollTop),0);
  await chooseSeatingPage(p,'materials');
  await field(p,'timberChoice').selectOption('turkish-walnut');
  await tabs.getByRole('tab',{selected:true}).press('ArrowRight');
  assert.equal(await panel('dimensions').isVisible(),true);
  assert.equal(await field(p,'sofaWidth').inputValue(),'2360');
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.cadField),'seatSupport');
  await p.keyboard.press('Escape');
  assert.equal(await panel('preview').isVisible(),true);
  await btn(p,'seatingPreview5').click();
  await dialog.locator('.cad-sofa-workshop').waitFor();
  const barBefore=await viewBar.boundingBox();
  await scroller.evaluate(node=>node.scrollTop=node.scrollHeight);
  assert.deepEqual(await positions(),before);
  assert.equal((await viewBar.boundingBox()).y,barBefore.y);
  await p.setViewportSize({width:1024,height:768});
  assert.equal(await tabs.isVisible(),false);
  assert.equal(await panel('preview').isVisible(),true);
  assert.equal(await panel('dimensions').isVisible(),true);
  assert.equal(await field(p,'timberChoice').inputValue(),'turkish-walnut');
  await dialog.locator('[data-cad-action=apply]').click();
  await dialog.waitFor({state:'hidden'});
  assert.ok(await p.locator('svg [data-part-id]').count()>0);
});

test('seating workbench updates its scaled drawing and suggested cut sizes in landscape',async t=>{
  const p=await fixture(t,{width:844,height:390});
  await btn(p,'sofaAssembly').click();
  const dialog=p.locator('dialog[open]');
  await chooseSeatingPage(p,'dimensions');
  await dialog.locator('[data-cad-field=sofaWidth]').fill('2800');
  await dialog.locator('[data-cad-action=sofaSuggest]').click();
  assert.equal(await dialog.locator('[data-cad-field=sofaSeats]').inputValue(),'4');
  assert.equal(await dialog.locator('[data-sofa-component=seat]').count(),4);
  assert.match(await dialog.locator('svg text').first().textContent(),/2,800 mm/);
  await chooseSeatingPage(p,'preview');
  const grip=dialog.locator('[data-seating-axis=width]');
  await grip.scrollIntoViewIfNeeded();
  const box=await grip.boundingBox();
  await p.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await p.mouse.down();
  await p.mouse.move(box.x+box.width/2+8,box.y+box.height/2,{steps:4});
  await p.mouse.up();
  const resized=Number(await dialog.locator('[data-cad-field=sofaWidth]').inputValue());
  assert.ok(resized>2800&&resized%5===0);
  const plan=dialog.locator('.cad-sofa-plan');
  const handleBox=await grip.boundingBox();
  await p.mouse.move(handleBox.x+handleBox.width/2,handleBox.y+handleBox.height/2);
  await p.mouse.down();
  await p.mouse.move(handleBox.x+handleBox.width/2+12,handleBox.y+handleBox.height/2,{steps:4});
  await p.waitForFunction(previous=>Number(document.querySelector('dialog[open] [data-cad-field=sofaWidth]').value)!==previous,resized);
  await plan.evaluate(svg=>svg.dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:1,bubbles:true})));
  await p.mouse.up();
  assert.equal(Number(await dialog.locator('[data-cad-field=sofaWidth]').inputValue()),resized);
  const viewWidth=()=>plan.evaluate(svg=>svg.viewBox.baseVal.width);
  await dialog.locator('.cad-seating-viewport [data-cad-action=zoomIn]').click();
  assert.equal(await viewWidth(),384);
  await dialog.locator('.cad-seating-viewport [data-cad-action=fit]').click();
  assert.equal(await viewWidth(),480);
  if(process.env.BROWSER_ENGINE!=='webkit'){
    await plan.scrollIntoViewIfNeeded();
    const r=await plan.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
    const session=await p.context().newCDPSession(p);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:x-22,y},{id:2,x:x+22,y}]});
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:x-45,y},{id:2,x:x+45,y}]});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.ok(await viewWidth()<480);
    assert.equal(Number(await field(p,'sofaWidth').inputValue()),resized);
  }

  await chooseSeatingPage(p,'dimensions');
  await dialog.locator('[data-cad-field=assemblyParts]').selectOption('frame');
  assert.equal(await dialog.locator('[data-sofa-component=seat]').count(),0);
  await dialog.locator('[data-cad-action=cancel]').click();
  assert.equal(await p.locator('svg [data-part-id]').count(),0);
});

test('seating support renders the woven straps, restores its draft and round-trips portable templates',async t=>{
  const p=await fixture(t,{width:1100,height:850,language:'ar'});
  await openSeatingFamily(p,'sofaAssembly');
  const dialog=p.locator('dialog.cad-seating-workbench[open]'),support=field(dialog,'seatSupport');
  assert.equal(await support.isVisible(),true);
  assert.equal(await support.inputValue(),'plywood');
  assert.equal(await support.locator('option[value=webbing]').innerText(),'أحزمة المقعد المطاطية');
  await support.selectOption('webbing');
  assert.equal(await field(dialog,'deckThickness').isVisible(),false);
  await field(dialog,'assemblyParts').selectOption('frame');
  const bands=dialog.locator('[data-sofa-component=webbing]');
  assert.equal(await bands.count(),25);
  const orientations=await bands.evaluateAll(nodes=>nodes.map(n=>+n.getAttribute('width')>+n.getAttribute('height')));
  assert.ok(orientations.includes(true)&&orientations.includes(false));
  await dialog.locator('[data-cad-action=stepBack]').click();
  await openSeatingFamily(p,'sofaAssembly');
  assert.equal(await support.inputValue(),'webbing');
  assert.equal(await bands.count(),25);
  await dialog.locator('[data-cad-action=seatingPreview5]').click();
  const panel=dialog.locator('.cad-sofa-workshop');
  await panel.locator('[data-stage=webbing]').click();
  await panel.locator('.cad-workshop-isolate input').check();
  await p.waitForFunction(()=>document.querySelector('.cad-seating-solid')?.dataset.renderedParts==='25');
  assert.equal(await panel.locator('[data-stage=webbing]').getAttribute('aria-pressed'),'true');
  const [saved]=await Promise.all([p.waitForEvent('download'),btn(p,'saveSeatingTemplate').click()]);
  const template=JSON.parse(await require('node:fs/promises').readFile(await saved.path(),'utf8'));
  assert.equal(template.dimensions.seatSupport,'webbing');
  const load=async doc=>dialog.locator('input[type=file]').setInputFiles({name:'sofa.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  const legacy=structuredClone(template);delete legacy.dimensions.seatSupport;
  await load(legacy);
  await p.waitForFunction(()=>document.querySelector('[data-cad-field=seatSupport]').value==='plywood');
  assert.equal(await bands.count(),0);
  await load(template);
  await p.waitForFunction(()=>document.querySelector('[data-cad-field=seatSupport]').value==='webbing');
  assert.equal(await bands.count(),25);
  await dialog.locator('[data-cad-action=apply]').click();
  await dialog.waitFor({state:'hidden'});
  assert.ok(await p.locator('svg [data-part-id]').count()>=25);
});

test('seating support checks remaining project capacity before inserting a webbed suite',async t=>{
  const p=await fixture(t,{width:1100,height:850}),core=require('../cad-core.js');
  const project=core.emptyProject('Existing project');
  project.parts=Array.from({length:150},(_,n)=>({id:'board-'+n,name:'Board '+n,type:'panel',width:100,height:100,thickness:18,x:n*110,y:0,quantity:1,material:''}));
  await p.locator('[data-file=project]').setInputFiles({name:'existing.markcad.json',mimeType:'application/json',buffer:Buffer.from(core.exportProject(project))});
  await p.waitForFunction(()=>document.querySelectorAll('svg [data-part-id]').length>=150);
  await openSeatingFamily(p,'seatingSuite');
  const dialog=p.locator('dialog.cad-seating-workbench[open]'),apply=dialog.locator('[data-cad-action=apply]');
  const support=field(dialog,'seatSupport');
  assert.equal(await apply.isEnabled(),true);
  await support.selectOption('webbing');
  assert.equal(await apply.isEnabled(),false);
  assert.equal(await dialog.locator('[data-cad-action=applySeating3d]').isEnabled(),false);
  assert.match(await dialog.locator('.cad-status').allTextContents().then(lines=>lines.join(' ')),/geometry limits/i);
  await support.selectOption('plywood');
  assert.equal(await apply.isEnabled(),true);
});

test('5D seating workshop isolates real solids and recomputes optional unit prices without adding the model',async t=>{
  const p=await fixture(t,{width:1180,height:840});
  await btn(p,'sofaAssembly').click();
  const dialog=p.locator('dialog[open]'),model=dialog.locator('.cad-seating-solid'),panel=dialog.locator('.cad-sofa-workshop');
  await dialog.locator('[data-cad-action=seatingPreview5]').click();await panel.waitFor();
  const stage=id=>panel.locator('[data-stage="'+id+'"]');
  assert.equal(await stage('cover').getAttribute('aria-pressed'),'true');
  await stage('foam').click();await panel.locator('.cad-workshop-isolate input').check();
  await p.waitForFunction(()=>document.querySelector('.cad-seating-solid').dataset.renderedParts==='6');
  await stage('cover').click();await p.waitForFunction(()=>document.querySelector('.cad-seating-solid').dataset.renderedParts==='8');
  await panel.locator('.cad-workshop-cnc summary').click();
  const dxf=panel.locator('[data-workshop-export=dxf]');assert.equal(await dxf.isDisabled(),true);
  await stage('frame').click();
  const batch=panel.locator('.cad-workshop-stock select');
  await batch.selectOption({index:1});
  const pending=p.waitForEvent('download');await dxf.click();const exported=await pending;
  assert.equal(exported.suggestedFilename(),'markcad-frame-profiles-mm.dxf');
  const raw=await require('node:fs/promises').readFile(await exported.path(),'utf8');
  const parsed=await p.evaluate(data=>WFCadCore.importDxf(data),raw);
  assert.equal(parsed.ok,true);assert.equal(parsed.unit,4);assert.ok(parsed.parts.length>3);
  await panel.locator('.cad-workshop-cnc summary').click();
  await panel.locator('.cad-workshop-costs summary').click();
  const currency=panel.locator('.cad-workshop-currency select'),rate=panel.locator('[data-material-rate="fabric"]');
  const total=panel.locator('.cad-workshop-total');
  assert.equal(await rate.inputValue(),'');assert.match(await total.innerText(),/Enter a unit price/);
  await currency.selectOption('USD');await rate.fill('12.5');
  assert.match(await total.innerText(),/Subtotal.*\$/);
  const before=await total.innerText();await dialog.locator('[data-cad-field=sofaWidth]').fill('2350');
  await p.waitForFunction(previous=>document.querySelector('.cad-workshop-total').innerText!==previous,before);
  assert.equal(await rate.inputValue(),'12.5');
  await currency.selectOption('TRY');assert.equal(await rate.inputValue(),'');
  await currency.selectOption('USD');assert.equal(await rate.inputValue(),'12.5');
  for(const field of await panel.locator('[data-material-rate]').all())await field.fill('0');
  assert.match(await total.innerText(),/Estimated material total.*\$0\.00/);
  await dialog.locator('[data-cad-field=assemblyParts]').selectOption('frame');
  assert.equal(await panel.locator('[data-stage=cover]').count(),0);assert.equal(await rate.count(),0);
  assert.equal(await model.isVisible(),true);
  await dialog.locator('[data-cad-action=cancel]').click();assert.equal(await p.locator('svg [data-part-id]').count(),0);
});

test('inline seating preview orbits the current draft and cancels without adding pieces on a small phone',async t=>{
  const p=await fixture(t,{width:320,height:640,language:'ar'});
  await btn(p,'sofaAssembly').click();
  const dialog=p.locator('dialog[open]'),canvas=dialog.locator('canvas.cad-seating-solid');
  assert.equal(await dialog.getAttribute('data-seating-view'),'2');
  await btn(p,'seatingPreview3').click();
  const painted=()=>p.waitForFunction(()=>Number(document.querySelector('.cad-seating-solid')?.dataset.renderedParts)>0);
  await painted();
  const count=Number(await canvas.getAttribute('data-rendered-parts'));
  assert.ok(count>12);
  if(process.env.CAD_SEATING_CAPTURE)await p.screenshot({path:path.join(process.env.CAD_SEATING_CAPTURE,'seating-phone-3d.png')});
  const startAngle=await canvas.getAttribute('data-orbit-angle');
  await canvas.focus();await p.keyboard.press('ArrowRight');
  await p.waitForFunction(start=>document.querySelector('.cad-seating-solid').dataset.orbitAngle!==start,startAngle);
  await p.keyboard.press('Home');
  await p.waitForFunction(start=>document.querySelector('.cad-seating-solid').dataset.orbitAngle===start,startAngle);
  const box=await canvas.boundingBox();
  await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();
  await p.mouse.move(box.x+box.width/2+24,box.y+box.height/2+6,{steps:3});await p.mouse.up();
  await p.waitForFunction(start=>document.querySelector('.cad-seating-solid').dataset.orbitAngle!==start,startAngle);
  assert.ok(await canvas.evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0)));
  await chooseSeatingPage(p,'dimensions');await field(p,'assemblyParts').selectOption('frame');
  await chooseSeatingPage(p,'preview');await painted();
  assert.ok(Number(await canvas.getAttribute('data-rendered-parts'))<count);
  await chooseSeatingPage(p,'dimensions');
  await field(p,'sofaWidth').fill('0');
  await p.waitForFunction(()=>document.querySelector('dialog[open] .cad-seating-solid')?.dataset.renderedParts==='0');
  assert.equal(await dialog.locator('[data-cad-action=apply]').isDisabled(),true);
  await field(p,'sofaWidth').fill('2400');await chooseSeatingPage(p,'preview');await painted();
  await btn(p,'seatingPreview2').click();
  assert.equal(await canvas.isVisible(),false);
  assert.equal(await dialog.locator('.cad-sofa-plan').isVisible(),true);
  assert.match(await dialog.locator('.cad-sofa-plan text').first().textContent(),/٢٬٤٠٠|2,400/);
  assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  assert.ok((await dialog.locator('.cad-photo-actions').boundingBox()).y<640);
  await dialog.locator('[data-cad-action=cancel]').click();
  assert.equal(await p.locator('svg [data-part-id]').count(),0);
});

test('seating 5D separates real parts visually and restores the original assembly on a tablet',async t=>{
  const p=await fixture(t,{width:1024,height:768,language:'ar'});
  await openSeatingFamily(p,'seatingSuite');
  const dialog=p.locator('dialog[open]'),canvas=dialog.locator('canvas.cad-seating-solid');
  await btn(p,'seatingPreview5').click();
  await p.waitForFunction(()=>Number(document.querySelector('.cad-seating-solid')?.dataset.renderedParts)>20);
  const count=await canvas.getAttribute('data-rendered-parts'),base=await canvas.evaluate(c=>c.toDataURL());
  const separation=field(p,'seatingSeparation');
  await separation.focus();await separation.press('End');
  await p.waitForFunction(base=>document.querySelector('.cad-seating-solid').toDataURL()!==base,base);
  assert.equal(await canvas.getAttribute('data-rendered-parts'),count);
  if(process.env.CAD_SEATING_CAPTURE)await p.screenshot({path:path.join(process.env.CAD_SEATING_CAPTURE,'seating-tablet-5d.png')});
  await separation.press('Home');
  await p.waitForFunction(base=>document.querySelector('.cad-seating-solid').toDataURL()===base,base);
  assert.equal(await field(p,'sofaWidth').inputValue(),'2200');
  assert.equal(await dialog.locator('[data-cad-action=apply]').isEnabled(),true);
  await dialog.locator('[data-cad-action=cancel]').click();
  assert.equal(await p.locator('svg [data-part-id]').count(),0);
});

test('asymmetric arm presets persist exact corner radii through portable template files',async t=>{
  const p=await fixture(t,{width:390,height:844});
  await btn(p,'sofaAssembly').click();
  const dialog=p.locator('dialog[open]');
  await chooseSeatingPage(p,'dimensions');
  await field(p,'armProfiles').selectOption('0,50');
  const arms=dialog.locator('[data-sofa-component=arm]');
  assert.equal(await arms.nth(0).getAttribute('rx'),'0');
  assert.ok(Number(await arms.nth(1).getAttribute('rx'))>0);
  await chooseSeatingPage(p,'tools');
  const [download]=await Promise.all([p.waitForEvent('download'),btn(p,'saveSeatingTemplate').click()]);
  const file=await require('node:fs/promises').readFile(await download.path());
  assert.equal(JSON.parse(file).dimensions.rightArmRadius,50);
  await chooseSeatingPage(p,'dimensions');
  await field(p,'armProfiles').selectOption('0,0');
  await dialog.locator('input[type=file]').setInputFiles({name:'sofa.json',mimeType:'application/json',buffer:file});
  await p.waitForFunction(()=>+[...document.querySelectorAll('dialog [data-sofa-component=arm]')][1]?.getAttribute('rx')>0);
  assert.equal(await field(p,'leftSofaArm').inputValue(),'straight');
  assert.equal(await field(p,'rightSofaArm').inputValue(),'rounded');
});

test('editable seating suite applies numeric commands and exports each cut part',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar'});
  await openSeatingFamily(p,'seatingSuite');
  const dialog=p.locator('dialog[open]');
  assert.equal(await dialog.locator('[data-suite-unit]').count(),3);
  await chooseSeatingPage(p,'dimensions');
  await field(p,'coffeeTable').selectOption('1');
  await field(p,'sideTable').selectOption('2');
  assert.equal(await dialog.locator('[data-suite-table]').count(),3);
  const arrangement=dialog.locator('.cad-suite-plan');
  const beforeClearance=await arrangement.locator('text').textContent();
  await field(p,'tableClearance').fill('615');
  await p.waitForFunction(previous=>document.querySelector('dialog[open] .cad-suite-plan text')?.textContent!==previous,beforeClearance);
  assert.match(await arrangement.locator('text').textContent(),/٢٬٠٤٥|2045|2,045/);
  await chooseSeatingPage(p,'materials');
  const stock=dialog.locator('details').filter({has:p.locator('[data-cad-field=backFoam]')});
  await stock.locator('summary').click();
  await field(p,'backFoam').fill('160');
  await p.waitForFunction(()=>document.querySelector('dialog[open] [data-cad-action=applySeating3d]').disabled);
  await field(p,'backFoam').fill('100');
  await p.waitForFunction(()=>!document.querySelector('dialog[open] [data-cad-action=applySeating3d]').disabled);
  await chooseSeatingPage(p,'tools');
  await dialog.locator('details').filter({has:p.locator('[data-cad-field=seatingVoiceCommand]')}).locator('summary').click();
  await field(p,'seatingVoiceCommand').fill('العرض ٢٤٠ سم، المسافة ١٥ سم');
  await btn(p,'applySeatingCommand').click();
  assert.equal(await field(p,'sofaWidth').inputValue(),'2400');
  assert.equal(await field(p,'suiteGap').inputValue(),'150');
  await chooseSeatingPage(p,'tools');
  await dialog.locator('details').filter({has:p.locator('.cad-sofa-cut-list')}).locator('summary').click();
  const [csv]=await Promise.all([p.waitForEvent('download'),dialog.locator('[data-cad-action=exportCutsCsv]').click()]);
  const [dxf]=await Promise.all([p.waitForEvent('download'),dialog.locator('[data-cad-action=exportDxf]').click()]);
  const read=async file=>require('node:fs/promises').readFile(await file.path(),'utf8');
  const rows=(await read(csv)).trim().split('\r\n');
  assert.match(rows[0],/Thickness \(mm\)/);
  const cutCount=rows.slice(1).reduce((sum,row)=>sum+Number(row.match(/,"(\d+)"$/)[1]),0);
  const cutParts=require('../cad-core').importDxf(await read(dxf)).parts;
  assert.equal(cutParts.length,cutCount);
  assert.equal(cutCount,75);

  await chooseSeatingPage(p,'tools');
  await dialog.locator('[data-cad-action=createFromSeatingCommand]').click();
  await dialog.waitFor({state:'hidden'});
  await p.locator('.cad-inline-preview [data-solid-face]').first().waitFor();
  assert.ok(await p.locator('.cad-inline-preview [data-scene-part]').count()>50);
  const core=require('../cad-core'),dims={width:2400,depth:880,seats:3,arm:150,seatDepth:740,stock:30,rail:150,opening:470,block:100,chairWidth:880,suiteGap:150};
  const project=core.emptyProject('Suite');project.parts=core.template('seatingSuite',x=>x,dims);
  assert.equal(core.importDxf(core.exportDxf(project)).parts.length,project.parts.length);
  const saved=core.parseProject(core.exportProject(project));
  assert.ok(saved.parts.every(part=>part.pose));
});

test('dragging a part on the 3D floor changes its saved pose without moving the flat cut',async t=>{
  const p=await fixture(t,{width:950,height:840});
  await btn(p,'panel').first().click();
  await chooseView(p,'photo3d');
  const face=p.locator('.cad-inline-preview [data-solid-face=top]').first();
  await face.waitFor();
  await btn(p,'moveAssemblyPart').click();
  await face.scrollIntoViewIfNeeded();
  const at=await face.evaluate(node=>{
    const points=Array.from(node.points);
    const center=new DOMPoint(points.reduce((a,b)=>a+b.x,0)/points.length,points.reduce((a,b)=>a+b.y,0)/points.length);
    const target=center.matrixTransform(node.getScreenCTM());return [target.x,target.y];
  });
  if(process.env.BROWSER_ENGINE==='webkit'){
    await p.mouse.move(...at);await p.mouse.down();await p.mouse.move(at[0]+32,at[1]+20,{steps:4});await p.mouse.up();
  }else{
    const session=await p.context().newCDPSession(p),[x,y]=at;
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+32,y:y+20}]});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await chooseView(p,'drawingView');
  const [file]=await Promise.all([p.waitForEvent('download'),btn(p,'save').click()]);
  const model=JSON.parse(await require('node:fs/promises').readFile(await file.path(),'utf8'));
  const part=model.parts[0];assert.deepEqual([part.x,part.y],[0,0]);
  assert.ok(Math.hypot(...part.pose.origin)>1);
  assert.equal(part.pose.origin[2],0);
});

test('large textured seating assembly retains material and stroke through camera movement',async t=>{
  const p=await fixture(t,{width:844,height:390});
  const core=require('../cad-core.js'),design=core.emptyProject('Walnut seating');
  design.parts=core.template('seatingSuite',key=>key,{width:2400,depth:880,seats:3,arm:150,seatDepth:740,
    stock:30,rail:150,opening:470,block:100,frameFinish:'turkish-walnut',coffeeTables:1,sideTables:2});
  await p.locator('[data-file=project]').setInputFiles({name:'suite.markcad.json',mimeType:'application/json',buffer:Buffer.from(core.exportProject(design))});
  await chooseView(p,'realisticView');
  const scene=p.locator('.cad-orbit-surface');
  await scene.locator('[data-solid-face]').first().waitFor();
  const result=await scene.evaluate(svg=>{
    const observer=new MutationObserver(()=>{});
    observer.observe(svg,{attributes:true,subtree:true,attributeFilter:['fill','stroke-width','patternTransform']});
    const start=performance.now();
    for(let i=0;i<25;i++)svg.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
    const elapsed=performance.now()-start,records=observer.takeRecords(),textureWrites=records.filter(r=>r.attributeName==='patternTransform').length;
    observer.disconnect();
    return {elapsed,writes:records.length-textureWrites,textureWrites,faces:svg.querySelectorAll('[data-solid-face]').length,
      plainFoam:svg.querySelectorAll('[data-solid-face][fill="#dadeae"]').length};
  });
  assert.ok(result.faces>100);
  assert.ok(result.plainFoam>0&&result.textureWrites>0&&result.textureWrites<25*result.faces*.8,
    'The complete suite must keep its wood grain without remapping flat foam as a texture');
  assert.ok(result.writes<5000, 'Fixed face attributes should only be applied to newly visible faces');
  t.diagnostic(JSON.stringify(result));
});

test('adding a table beside a rotated assembly uses assembly bounds independently of the cut layout',async t=>{
  const p=await fixture(t,{width:950,height:840}),core=require('../cad-core');
  const project=core.emptyProject('Separated views');
  project.parts=[{id:'board',name:'Board',material:'',type:'panel',quantity:1,x:9000,y:0,
    width:300,height:150,thickness:18,pose:{origin:[100,20,0],rotation:[0,0,90]}}];
  await p.locator('[data-file=project]').setInputFiles({name:'room.markcad.json',mimeType:'application/json',buffer:Buffer.from(core.exportProject(project))});
  await btn(p,'coffeeTable').click();
  await p.locator('.cad-table-workbench [data-cad-action=applySeating3d]').click();
  await p.locator('.cad-inline-preview [data-solid-face]').first().waitFor();
  await chooseView(p,'drawingView');
  const [file]=await Promise.all([p.waitForEvent('download'),btn(p,'save').click()]);
  const saved=core.parseProject(await require('node:fs/promises').readFile(await file.path(),'utf8'));
  const top=saved.parts[1];
  assert.equal(top.x,9400);
  assert.ok(Math.abs(top.pose.origin[0]-200)<1e-8);
  assert.ok(core.assemblyXRange(top)[0]-core.assemblyXRange(saved.parts[0])[1]>=99.999);
});

test('frame-only seating templates save and reopen with inactive upholstery dimensions',async t=>{
  const p=await fixture(t,{width:390,height:844});
  await btn(p,'sofaAssembly').click();
  const dialog=p.locator('dialog[open]');
  await chooseSeatingPage(p,'materials');
  await dialog.locator('details').filter({has:p.locator('[data-cad-field=backFoam]')}).locator('summary').click();
  await field(p,'backFoam').fill('160');
  await chooseSeatingPage(p,'dimensions');
  await field(p,'assemblyParts').selectOption('frame');
  await chooseSeatingPage(p,'tools');
  const [file]=await Promise.all([p.waitForEvent('download'),btn(p,'saveSeatingTemplate').click()]);
  const bytes=await require('node:fs/promises').readFile(await file.path());
  assert.equal(JSON.parse(bytes).dimensions.frameOnly,true);
  await chooseSeatingPage(p,'dimensions');
  await field(p,'assemblyParts').selectOption('all');
  await chooseSeatingPage(p,'materials');
  await field(p,'backFoam').fill('100');
  await dialog.locator('input[type=file]').setInputFiles({name:'frame.json',mimeType:'application/json',buffer:bytes});
  await p.waitForFunction(()=>document.querySelector('dialog [data-cad-field=assemblyParts]').value==='frame');
  assert.equal(await field(p,'backFoam').inputValue(),'160');
  assert.equal(await dialog.locator('[data-cad-action=apply]').isEnabled(),true);
});

test('changing sheet size while the planner loads discards the stale preview',async t=>{
  const p=await fixture(t,{width:390});
  const source=await require('node:fs/promises').readFile(path.join(root,'cad-sheet-layout.mjs'),'utf8');
  let releaseModule,markRequested;
  const requested=new Promise(resolve=>{markRequested=resolve;});
  const gate=new Promise(resolve=>{releaseModule=resolve;});
  await p.route('https://cad.invalid/cad-sheet-layout.mjs?*',async route=>{
    markRequested();
    await gate;
    await route.fulfill({contentType:'text/javascript',body:source});
  });
  await btn(p,'panel').click();
  await btn(p,'sheetLayout').first().click();
  await requested;
  await field(p,'sheetWidth').fill('2500');
  const loaded=p.waitForResponse(response=>response.url().includes('cad-sheet-layout.mjs'));
  releaseModule();
  await loaded;
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await p.locator('.cad-sheet-preview svg').count(),0);
  const plan=p.locator('dialog [data-cad-action=sheetLayout]');
  await plan.click();
  const view=p.locator('.cad-sheet-preview svg');
  await view.waitFor();
  assert.equal(await view.getAttribute('viewBox'),'0 0 2500 2100');
});

test('isolating a textured part restores the assembly camera and leaves the saved project intact',async t=>{
  const p=await fixture(t,{width:390,height:844}),core=require('../cad-core');
  const design=core.emptyProject('Isolate table');
  design.parts=core.template('coffeeTable',key=>key,{shape:'rounded',radius:120});
  await p.locator('[data-file=project]').setInputFiles({name:'table.markcad.json',mimeType:'application/json',buffer:Buffer.from(core.exportProject(design))});
  await chooseView(p,'realisticView');
  const scene=p.locator('.cad-orbit-surface');
  const distinct=()=>scene.evaluate(svg=>new Set([...svg.querySelectorAll('[data-scene-part]')].map(n=>n.dataset.scenePart)).size);
  await scene.locator('[data-solid-face]').first().waitFor();
  await scene.press('ArrowRight');
  const initial=await scene.getAttribute('viewBox');
  assert.ok(await distinct()>1);
  await btn(p,'isolateAssemblyPart').click();
  assert.equal(await distinct(),1);
  assert.equal(await btn(p,'isolateAssemblyPart').getAttribute('aria-pressed'),'true');
  await scene.press('+');await scene.press('ArrowRight');
  await btn(p,'isolateAssemblyPart').click();
  assert.equal(await scene.getAttribute('viewBox'),initial);
  assert.ok(await distinct()>1);
  await chooseView(p,'drawingView');
  const [download]=await Promise.all([p.waitForEvent('download'),btn(p,'save').click()]);
  assert.deepEqual(core.parseProject(await require('node:fs/promises').readFile(await download.path(),'utf8')),core.validateProject(design));
});

test('upholstery measurements update the real seat and back outlines in the sofa dialog',async t=>{
  const p=await fixture(t,{width:390,height:844});
  await btn(p,'sofaAssembly').click();
  const dlg=p.locator('dialog[open]');
  await chooseSeatingPage(p,'materials');
  const upholstery=dlg.locator('details').filter({has:p.locator('[data-cad-field=cushionGap]')});
  await upholstery.locator('summary').click();
  const first=dlg.locator('[data-sofa-component=seat]').first();
  const oldWidth=Number(await first.getAttribute('width'));
  await field(p,'cushionGap').fill('25');
  await p.waitForFunction(width=>Number(document.querySelector('[data-sofa-component=seat]').getAttribute('width'))<width,oldWidth);
  await field(p,'seatCornerRadius').fill('0');
  await p.waitForFunction(()=>document.querySelector('[data-sofa-component=seat]').getAttribute('rx')==='0');
  assert.equal(await dlg.locator('[data-sofa-component=back-pad]').count(),3);
  assert.match(await upholstery.locator('[role=status]').textContent(),/ L$/);
  await field(p,'seatCornerRadius').fill('999');
  await dlg.locator('[data-cad-action=apply]:disabled').waitFor();
  await field(p,'seatCornerRadius').fill('15');
  await dlg.locator('[data-cad-action=apply]:enabled').waitFor();
});

test('table studio saves its shelf and separate finishes and exports the four built parts',async t=>{
  const p=await fixture(t,{width:390,height:844});
  await btn(p,'coffeeTable').click();
  const dialog=p.locator('.cad-table-workbench[open]');
  await p.setViewportSize({width:667,height:375});
  assert.ok((await dialog.locator('.cad-seating-controls').boundingBox()).height>140);
  assert.match(await btn(p,'resetTableSettings').innerText(),/Reset/);
  await field(p,'tablePresets').selectOption('storage');
  const base=dialog.locator('details').filter({has:p.locator('[data-cad-field=tableBaseFinish]')});
  await base.locator('summary').click();
  await field(p,'tableBaseFinish').selectOption('plywood');
  assert.equal(await dialog.locator('[data-table-support]').count(),2);
  assert.equal(await dialog.locator('[data-table-shelf]').count(),1);
  await field(p,'tableShelfHeight').fill('420');
  assert.equal(await dialog.locator('[data-cad-action=applySeating3d]').isDisabled(),true);
  await btn(p,'tableAutoFit').click();
  assert.equal(await dialog.locator('[data-cad-action=applySeating3d]').isEnabled(),true);
  const [saved]=await Promise.all([p.waitForEvent('download'),btn(p,'saveSeatingTemplate').click()]);
  const bytes=await require('node:fs/promises').readFile(await saved.path());
  const stored=JSON.parse(bytes);
  assert.equal(stored.dimensions.shelf,true);
  assert.equal(stored.dimensions.baseFinish,'plywood');
  await field(p,'tablePresets').selectOption('compact');
  await dialog.locator('input[type=file]').setInputFiles({name:'table.json',mimeType:'application/json',buffer:bytes});
  await dialog.locator('[data-table-shelf]').waitFor();
  await btn(p,'tableElevation').click();
  assert.equal(await dialog.locator('.cad-table-plan').getAttribute('viewBox'),'0 177 460 53');
  await dialog.locator('details').filter({has:p.locator('[data-cad-action=exportCutsCsv]')}).locator('summary').click();
  const [csv]=await Promise.all([p.waitForEvent('download'),btn(p,'exportCutsCsv').click()]);
  assert.equal((await require('node:fs/promises').readFile(await csv.path(),'utf8')).trim().split('\r\n').length,5);
  await field(p,'tableBaseFinish').selectOption('');
  const [inherited]=await Promise.all([p.waitForEvent('download'),btn(p,'saveSeatingTemplate').click()]);
  const inheriting=await require('node:fs/promises').readFile(await inherited.path());
  assert.equal(JSON.parse(inheriting).dimensions.baseFinish,undefined);
  await field(p,'tableBaseFinish').selectOption('plywood');
  await dialog.locator('input[type=file]').setInputFiles({name:'same-finish.json',mimeType:'application/json',buffer:inheriting});
  await p.waitForFunction(()=>document.querySelector('dialog [data-cad-field=tableBaseFinish]').value==='');

});

test('dictated table text previews editable dimensions before insertion and rejects conflicts',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar'});
  const prompt='طاولة دائرية قطر ٨٥ سم وارتفاع ٤٢ سم جوز مع رف ارتفاع الرف ١٤ سم، القاعدة من كونتره';
  await p.evaluate(text=>{
    window.SpeechRecognition=class {
      start(){queueMicrotask(()=>{this.onresult({results:[[{transcript:text}]]});this.onend();});}
      abort(){}
      stop(){}
    };
  },prompt);
  await btn(p,'coffeeTable').click();
  const dlg=p.locator('.cad-table-workbench[open]');
  await dlg.locator('details').filter({has:p.locator('[data-cad-field=tableInstruction]')}).locator('summary').click();
  await btn(p,'dictateSeating').click();
  assert.equal(await field(p,'tableInstruction').inputValue(),prompt);
  await btn(p,'tableInterpret').click();
  assert.equal(await field(p,'sofaWidth').inputValue(),'850');
  assert.equal(await field(p,'tableHeight').inputValue(),'420');
  assert.equal(await field(p,'tableBaseFinish').inputValue(),'plywood');
  assert.equal(await dlg.locator('[data-table-shelf]').count(),1);
  assert.equal(await p.locator('.cad-board [data-cad-shape]').count(),0);
  await field(p,'tableInstruction').fill('العرض ٧٠ سم، العرض ٩٠ سم');
  await btn(p,'tableInterpret').click();
  assert.match(await dlg.locator('.cad-status').textContent(),/متعارضة/);
  assert.equal(await field(p,'sofaWidth').inputValue(),'850');
  await dlg.locator('[data-cad-action=applySeating3d]').click();
  await p.locator('.cad-inline-preview [data-solid-face]').first().waitFor();
});

test('table and seating dictation use the chosen language and preview the localized examples',async t=>{
  const p=await fixture(t,{width:390});
  await p.evaluate(()=>{
    window.SpeechRecognition=class {
      start(){
        window.recognitionLocale=this.lang;
        const input=document.querySelector('dialog[open] [data-cad-field="tableInstruction"], dialog[open] [data-cad-field="seatingVoiceCommand"]');
        this.onresult({results:[[{transcript:input.placeholder}]]});this.onend();
      }
      abort(){} stop(){}
    };
  });
  for(const [language,locale] of [['tr','tr-TR'],['fr','fr-FR'],['ru','ru-RU']]){
    await p.evaluate(lang=>space.updateLanguage(lang),language);
    for(const [action,inputKey,interpret] of [['coffeeTable','tableInstruction','tableInterpret'],['sofaAssembly','seatingVoiceCommand','applySeatingCommand']]){
      await btn(p,action).click();
      const dialog=p.locator('dialog[open]'),input=field(p,inputKey);
      if(action==='sofaAssembly'){
        await chooseSeatingPage(p,'dimensions');
        await field(p,'sofaWidth').fill('2360');await field(p,'sofaDepth').fill('920');await field(p,'sofaSeats').fill('2');
        await chooseSeatingPage(p,'tools');
      }
      await dialog.locator('details').filter({has:input}).locator('summary').click();
      await btn(p,'dictateSeating').click();assert.equal(await p.evaluate(()=>window.recognitionLocale),locale);
      assert.equal(await input.inputValue(),await input.getAttribute('placeholder'));
      await btn(p,interpret).click();
      assert.equal(await field(p,'sofaWidth').inputValue(),action==='coffeeTable'?'850':'2200');
      if(action==='coffeeTable'){
        assert.equal(await field(p,'tableHeight').inputValue(),'420');
        assert.equal(await dialog.locator('[data-table-shelf]').count(),1);
      }else{
        assert.equal(await field(p,'sofaDepth').inputValue(),'880');
        assert.equal(await field(p,'sofaSeats').inputValue(),'3');
      }
      await dialog.locator('[data-cad-action="cancel"]').last().click();
      assert.equal(await p.locator('.cad-board [data-cad-shape]').count(),0);
    }
  }
});

test('Mark sizing guide applies a room-aware table size and retains it when later inputs cannot fit',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar'});
  await btn(p,'coffeeTable').click();
  const dlg=p.locator('.cad-table-workbench[open]');
  const guide=dlg.locator('details').filter({has:p.locator('[data-cad-field=guideFrontSpace]')});
  await guide.locator('summary').click();
  await field(p,'guideFrontSpace').fill('900');
  await btn(p,'applyMarkGuidance').click();
  assert.equal(await field(p,'sofaWidth').inputValue(),'1520');
  assert.equal(await field(p,'sofaDepth').inputValue(),'480');
  assert.equal(await field(p,'tableHeight').inputValue(),'430');
  await field(p,'guideFrontSpace').fill('700');
  await btn(p,'applyMarkGuidance').click();
  assert.match(await dlg.locator('.cad-status').textContent(),/لا تناسب/);
  assert.equal(await field(p,'sofaDepth').inputValue(),'480');
  await dlg.locator('[data-cad-action=cancel]').click();
  await btn(p,'sofaAssembly').click();
  const sofa=p.locator('.cad-seating-workbench[open]');
  await chooseSeatingPage(p,'dimensions');
  await sofa.locator('details').filter({has:p.locator('[data-cad-field=guideSeatReference]')}).locator('summary').click();
  await field(p,'guideAvailableWidth').fill('2100');
  await btn(p,'applyMarkGuidance').click();
  assert.equal(await field(p,'sofaWidth').inputValue(),'2100');
  assert.equal(await field(p,'sofaSeatDepth').inputValue(),'600');
  assert.equal(await field(p,'seatingFootHeight').inputValue(),'157');
});

test('storage furniture previews exact cuts and rejects impossible bays before inserting',async t=>{
  const p=await fixture(t,{width:390,height:844});
  await btn(p,'storageStudio').click();
  const dialog=p.locator('dialog[open]'),apply=dialog.locator('[data-cad-action=apply]');
  await dialog.locator('[data-cad-field=storageFamily]').selectOption('mediaConsole');
  assert.equal(await dialog.locator('svg rect').count(),10);
  await dialog.locator('[data-cad-field=width]').fill('60');
  assert.equal(await apply.isEnabled(),false);
  await dialog.locator('[data-cad-field=width]').fill('1440');
  await dialog.locator('[data-cad-field=caseFinish]').selectOption('oak');
  await apply.click();
  const [file]=await Promise.all([p.waitForEvent('download'),btn(p,'save').click()]);
  const saved=require('../cad-core').parseProject(await require('node:fs/promises').readFile(await file.path(),'utf8'));
  assert.equal(saved.parts.length,10);assert.equal(saved.parts[0].width,1440);
  assert.equal(saved.parts[1].material,'Oak');
});

test('drawing focus and resizable tools keep the model visible across phone rotation with its finish',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true}),core=require('../cad-core');
  const project=core.emptyProject('Media');project.parts=core.template('mediaConsole',key=>key,{finish:'american-walnut'});
  await p.locator('[data-file=project]').setInputFiles({name:'Media.markcad.json',mimeType:'application/json',buffer:Buffer.from(core.exportProject(project))});
  await p.locator('.cad-finished-part [fill="#715040"]').first().waitFor({state:'attached'});
  const drawer=p.locator('.cad-command-drawer');
  if(await drawer.getAttribute('open')!==null)await drawer.locator('.cad-drawer-header [data-cad-action=closeToolPanel]').click();
  await chooseView(p,'photo3d');
  const panel=p.locator('.cad-inline-preview'),scene=panel.locator('.cad-orbit-surface'),tools=panel.locator('.cad-model-inspector');
  await scene.locator('[data-solid-face]').first().waitFor();
  await panel.locator('[data-cad-action=focusModel]').click();
  assert.equal(await tools.isVisible(),false);
  const expanded=await scene.boundingBox();
  await panel.locator('[data-cad-action=focusModel]').click();
  assert.ok((await scene.boundingBox()).height < expanded.height);
  await panel.locator('.cad-model-size summary').click();await panel.locator('[data-cad-field=viewportShare]').fill('60');
  await p.setViewportSize({width:844,height:390});
  const before=await scene.boundingBox();
  await tools.evaluate(el=>el.scrollTop=el.scrollHeight);
  const after=await scene.boundingBox();assert.ok(Math.abs(before.y-after.y)<1);
  const zone=await tools.boundingBox();
  assert.ok(after.x+after.width<=zone.x+1||zone.x+zone.width<=after.x+1);
});

test('modern sofa suite creates a fabric preview, decorative cushions and a production handoff',async t=>{
  const p=await fixture(t,{width:390,height:844});
  await openSeatingFamily(p,'seatingSuite');
  const dialog=p.locator('.cad-seating-config[open]');
  await btn(dialog,'modernSofaSuite').click();
  assert.equal(await field(p,'sofaWidth').inputValue(),'2340');
  assert.equal(await field(p,'coffeeTable').inputValue(),'1');
  assert.equal(await field(p,'sideTable').inputValue(),'2');
  assert.equal(await dialog.locator('[data-sofa-component=pillow]').count(),2);
  await chooseSeatingPage(p,'materials');
  const upholstery=dialog.locator('details').filter({has:field(p,'throwPillowCount')});
  await upholstery.locator('summary').click();
  assert.equal(await field(p,'seatingFabric').inputValue(),'soft');
  assert.equal(await field(p,'throwPillowCount').inputValue(),'2');
  await field(p,'seatingFabric').selectOption('woven');
  await p.waitForFunction(()=>document.querySelector('dialog[open] [data-sofa-component=seat]').style.fill==='rgb(135, 148, 127)');
  await chooseSeatingPage(p,'tools');
  const production=dialog.locator('.cad-seating-production');
  assert.match(await production.innerText(),/Cut pieces/);
  await production.locator('details').filter({has:p.locator('.cad-sofa-cut-list')}).locator('summary').click();
  assert.equal(await dialog.getAttribute('data-seating-page-active'),'tools');
  await dialog.locator('.cad-sofa-cut-row').first().waitFor();
  assert.match(await dialog.locator('.cad-sofa-cut-list').innerText(),/2 × Decorative cushion blank/);
  const rows=dialog.locator('.cad-sofa-cut-list [data-quantity]');
  assert.equal(await rows.evaluateAll(items=>items.reduce((sum,row)=>sum+Number(row.dataset.quantity),0)),77);
  const stock=field(p,'seatingCutStock');
  const thinFoam=await stock.locator('option').evaluateAll(options=>options.find(option=>option.textContent==='Foam blank · 90 mm')?.value);
  assert.ok(thinFoam);
  await stock.selectOption(thinFoam);
  assert.equal(await rows.count(),1);
  const read=require('node:fs/promises').readFile;
  const [csvFile]=await Promise.all([p.waitForEvent('download'),btn(dialog,'exportCutsCsv').click()]);
  const csv=await read(await csvFile.path(),'utf8');
  assert.match(csv,/"Decorative cushion blank","Foam blank","rounded","385","385","90","48","2"/);
  const [dxfFile]=await Promise.all([p.waitForEvent('download'),btn(dialog,'exportDxf').click()]);
  const selectedDxf=await read(await dxfFile.path(),'utf8');
  const recovered=await p.evaluate(data=>WFCadCore.importDxf(data),selectedDxf);
  assert.equal(recovered.ok,true);assert.equal(recovered.parts.length,2);
  await stock.selectOption('*');
  await chooseSeatingPage(p,'tools');
  await btn(production,'seatingStages').click();
  await p.waitForFunction(()=>Number(document.querySelector('dialog[open] .cad-seating-solid')?.dataset.renderedParts)>0);
  await btn(dialog,'seatingTopView').click();
  await p.waitForFunction(()=>Number(document.querySelector('dialog[open] .cad-seating-solid')?.dataset.orbitElevation)>1.55);
  await chooseSeatingPage(p,'tools');
  const [download]=await Promise.all([p.waitForEvent('download'),btn(dialog,'saveSeatingTemplate').click()]);
  const model=JSON.parse(await require('node:fs/promises').readFile(await download.path(),'utf8'));
  assert.equal(model.key,'seatingSuite');
  assert.equal(model.dimensions.fabricPreview,'woven');
  assert.equal(model.dimensions.throwPillows,2);
});

test('Studio render keeps the cloth colour for the finished sofa and leaves raw foam unpainted',async t=>{
  const p=await fixture(t);
  const exports=await p.evaluate(async()=>{
    const {createSeatingPreview}=await import('/cad-seating-preview.mjs?v=470');
    const canvas=document.createElement('canvas'),preview=createSeatingPreview({element:canvas,core:WFCadCore});
    const sample={id:'foam',name:'Foam',x:0,y:0,type:'panel',width:400,height:400,thickness:90,material:'Foam',
      quantity:1,finish:'foam',faceColors:{top:'#c6a488'}};
    const scenes=[undefined,'foam','cover'].map(stage=>{
      preview.setParts([sample],stage);return preview.catalogScene().spec.parts[0];
    });
    preview.destroy();
    return scenes.map(({finish,finishColor})=>[finish,finishColor??null]);
  });
  assert.deepEqual(exports,[['upholstery','#c6a488'],['foam',null],['upholstery','#c6a488']]);
});

test('curved sofa suite can be resized, recoloured and saved with no tables, with a fabric rollout preview',async t=>{
  const p=await fixture(t,{width:390,height:844,canvasRoute:true,drawerOpen:false});
  await openSofaTemplates(p);
  await p.locator('[data-sofa-browse=next]').click();
  await btn(p,'arcSuite').click();
  const dialog=p.locator('.cad-arc-workspace[open]');
  await dialog.locator('.cad-arc-plan polygon').first().waitFor();
  assert.equal(await dialog.locator('.cad-arc-plan polygon').count(),4);
  const original=await dialog.locator('.cad-arc-plan polygon').first().getAttribute('points');
  await field(p,'arc-three-width').fill('');
  await dialog.getByText('Showing the last valid dimensions').waitFor();
  assert.equal(await dialog.locator('.cad-arc-plan polygon').first().getAttribute('points'),original);
  assert.equal(await field(p,'arc-three-width').getAttribute('aria-invalid'),'true');
  assert.equal(await btn(dialog,'arcSaveModel').isDisabled(),true);
  await field(p,'arc-three-width').fill('3000');
  await field(p,'arc-three-radius').fill('1600');
  await p.waitForFunction(()=>document.querySelector('.cad-arc-workspace [data-cad-action=arcSaveModel]').disabled);
  await dialog.locator('[data-arc-fit=three]').click();
  assert.notEqual(await field(p,'arc-three-radius').inputValue(),'2650');
  await field(p,'seatingFabric').selectOption('woven');
  await field(p,'throwPillowCount').selectOption('0');
  const cloth=dialog.locator('.cad-cushion-fabric');
  await cloth.locator('summary').click();
  await cloth.locator('.cad-cushion-roll-plan rect').first().waitFor();
  assert.equal(await cloth.locator('.cad-cushion-roll-plan rect').count(),84);
  await cloth.locator('[data-fabric-field=reservePercent]').fill('18');
  const [order]=await Promise.all([p.waitForEvent('download'),cloth.locator('[data-fabric-export]').click()]);
  const orderText=await require('node:fs/promises').readFile(await order.path(),'utf8');
  assert.match(orderText,/"Fabric reserve \(%\)","18"/);
  assert.match(orderText,/"Panel width \(mm\)","Panel length \(mm\)"/);
  assert.match(orderText,/"Purchase estimate with reserve \(m\)","\d/);
  await cloth.locator('[data-fabric-field=rollWidth]').fill('300');
  await p.waitForFunction(()=>document.querySelector('.cad-cushion-fabric [role=status]')?.textContent.includes('wider'));
  assert.equal(await cloth.locator('[data-fabric-export]').isDisabled(),true);
  await cloth.locator('summary').click();
  await btn(dialog,'seatingPreview3').click();
  await p.waitForFunction(()=>Number(document.querySelector('.cad-arc-workspace canvas')?.dataset.renderedParts)>0);
  await btn(dialog,'seatingTopView').click();
  assert.equal(await dialog.locator('canvas').isVisible(),false);
  assert.equal(await dialog.locator('.cad-arc-plan').isVisible(),true);
  const [download]=await Promise.all([p.waitForEvent('download'),btn(dialog,'arcSaveModel').click()]);
  const saved=JSON.parse(await require('node:fs/promises').readFile(await download.path(),'utf8'));
  const units=new Map(saved.parts.map(part=>[part.furnitureUnit.id,part.furnitureUnit.seats]));
  assert.deepEqual([...units.values()],[3,2,1,1]);
  assert.equal(saved.parts.some(part=>/table|throw/i.test(part.id)),false);
  assert.ok(saved.parts.some(part=>part.faceColors?.top==='#88958a'));
  const [foam]=await Promise.all([p.waitForEvent('download'),btn(dialog,'arcFoamDxf').click()]);
  const foamText=await require('node:fs/promises').readFile(await foam.path(),'utf8');
  const foamParts=require('../cad-core').importDxf(foamText).parts;
  assert.equal(foamParts.length,14);
  await field(p,'arcScope').selectOption('two');
  await p.waitForFunction(()=>document.querySelectorAll('.cad-arc-plan polygon').length===1);
  assert.ok(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
});

test('Arabic curved suite proposes room fit and changes dimensions only after applying the proposal',async t=>{
  const p=await fixture(t,{width:350,height:760,language:'ar',canvasRoute:true,drawerOpen:false});
  await openSofaTemplates(p);
  await p.locator('[data-sofa-browse=next]').click();
  await btn(p,'arcSuite').click();
  const dialog=p.locator('.cad-arc-workspace[open]'),room=dialog.locator('.cad-arc-room-fit');
  await room.locator('summary').click();
  assert.equal(await room.locator('summary').textContent(),'اضبط الطقم على الغرفة');
  await field(p,'arcFitRoomWidth').fill('٥٫٤ م');
  const status=room.locator('[role=status]');
  await field(p,'arcFitRoomDepth').fill('۷۲۰ سم');
  await btn(room,'arcFitFind').click();
  assert.match(await status.textContent(),/دوّر الطقم/);
  assert.equal(await field(p,'arcRoomOrientation').inputValue(),'0');
  await btn(room,'arcFitUse').click();
  assert.equal(await field(p,'arcRoomOrientation').inputValue(),'90');
  assert.equal(await field(p,'arc-three-width').inputValue(),'2840');
  await field(p,'arcRoomOrientation').selectOption('0');
  await field(p,'arcFitRoomDepth').fill('3950');
  await field(p,'arcFitWallClearance').fill('200');
  await btn(room,'arcFitFind').click();
  assert.match(await status.textContent(),/مقاسات أصغر/);
  assert.equal(await dialog.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(255, 255, 255)');
  assert.ok(await status.evaluate(node=>node.getBoundingClientRect().bottom<=node.closest('.cad-arc-controls').getBoundingClientRect().bottom+1));
  assert.equal(await field(p,'arc-three-width').inputValue(),'2840');
  await field(p,'arcFitRoomWidth').fill('3000');
  assert.equal(await btn(room,'arcFitUse').isVisible(),false);
  await btn(room,'arcFitFind').click();
  assert.match(await status.textContent(),/أكبر من المساحة/);
  await field(p,'arcFitRoomWidth').fill('5400');
  await btn(room,'arcFitFind').click();
  await btn(room,'arcFitUse').click();
  assert.equal(await field(p,'arc-three-width').inputValue(),'2343');
  assert.match(await status.textContent(),/تم اعتماد المقاسات/);
  assert.ok(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
});

test('curved suite lets the two lounge chairs have different sizes without changing the standalone chair',async t=>{
  const p=await fixture(t,{width:320,height:700,language:'ar',canvasRoute:true,drawerOpen:false});
  await openSofaTemplates(p);
  await p.locator('[data-sofa-browse=next]').click();
  await btn(p,'arcSuite').click();
  const dialog=p.locator('.cad-arc-workspace[open]'),second=dialog.locator('[data-arc-unit=oneRight]');
  await second.waitFor({state:'attached'});
  assert.equal(await second.isVisible(),false);
  await field(p,'arcChairSizes').selectOption('independent');
  assert.equal(await second.isVisible(),true);
  await field(p,'arc-oneRight-width').fill('١٢٠ سم');
  await second.locator('[data-arc-fit=oneRight]').click();
  await field(p,'seatingFabric').selectOption('custom');
  await field(p,'arcCustomFabricColor').fill('#327b75');
  await field(p,'arcPillowColor').fill('#bf8646');
  const core=require('../cad-core');
  const [separate]=await Promise.all([p.waitForEvent('download'),btn(dialog,'arcSaveModel').click()]);
  const drawing=core.parseProject(await require('node:fs/promises').readFile(await separate.path(),'utf8'));
  const names=drawing.parts.filter(part=>part.id.endsWith('-base')).map(part=>part.furnitureUnit.name);
  assert.deepEqual(names.slice(-2),['الكرسي المفرد الأول','الكرسي المفرد الثاني']);
  const bases=drawing.parts.filter(part=>part.id.endsWith('-base')).slice(-2);
  assert.ok(core.size(bases[1]).width-core.size(bases[0]).width>150);
  assert.equal(bases[0].faceColors.top,'#327b75');
  assert.equal(drawing.parts.find(part=>part.id.includes('-throw-')).faceColors.top,'#bf8646');
  await field(p,'arcScope').selectOption('one');
  assert.equal(await second.isVisible(),false);
  assert.equal(await field(p,'arc-one-width').inputValue(),'1040');
  assert.ok(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
});

test('curved suite workshop booklet downloads the edited dimensions, plan, foam list and sewing notes',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  for(const name of ['modules/cad/model-booklet.mjs','modules/gallery/exports.js','modules/files/core.js']){
    await p.route('**/'+name+'*',r=>r.fulfill({path:path.join(root,name),contentType:'text/javascript'}));
  }
  await p.evaluate(()=>{
    window.bookletText=[];window.bookletPlans=0;
    const ctx=CanvasRenderingContext2D.prototype,text=ctx.fillText,frame=ctx.strokeRect;
    ctx.fillText=function(value,...args){
      if(this.canvas.width===900&&this.canvas.height===1273)bookletText.push(value);
      return text.call(this,value,...args);
    };
    ctx.strokeRect=function(...args){
      if(this.canvas.width===900&&this.canvas.height===1273)bookletPlans++;
      return frame.call(this,...args);
    };
  });
  await openSofaTemplates(p);
  await p.locator('[data-sofa-browse=next]').click();
  await btn(p,'arcSuite').click();
  await field(p,'arc-three-width').fill('3000');
  await p.locator('[data-arc-fit=three]').click();
  await btn(p,'arcBooklet').click();
  const report=p.locator('dialog[data-model-booklet][open]');
  await report.locator('textarea').fill('فحص النموذج التجريبي قبل بدء القص');
  const [file]=await Promise.all([p.waitForEvent('download'),report.getByRole('button',{name:'تنزيل PDF'}).click()]);
  const bytes=await require('node:fs/promises').readFile(await file.path());
  assert.match(bytes.toString('latin1'),/^%PDF/);
  const snapshot=await p.evaluate(()=>({lines:bookletText,plans:bookletPlans,expected:new Intl.NumberFormat('ar').format(3000)}));
  assert.equal(snapshot.plans,1);
  assert.ok(snapshot.lines.some(line=>line.includes('كنبة ثلاثية')&&line.includes(snapshot.expected)));
  assert.ok(snapshot.lines.some(line=>line.includes('قماش')&&line.includes('نقشة')));
  assert.ok(snapshot.lines.includes('فحص النموذج التجريبي قبل بدء القص'));
  if(process.env.CURVED_BOOKLET_OUTPUT)await file.saveAs(process.env.CURVED_BOOKLET_OUTPUT);
  const cloth=p.locator('.cad-arc-workspace .cad-cushion-fabric');
  async function packageFiles(){
    await btn(p,'arcBooklet').click();
    const [zip]=await Promise.all([p.waitForEvent('download'),report.getByRole('button',{name:'تنزيل حزمة الورشة ZIP'}).click()]);
    assert.equal(zip.suggestedFilename(),'Orbit-workshop.zip');
    const archive=await require('node:fs/promises').readFile(await zip.path());
    const entries=new Map(),{crc32}=require('../modules/files/core.js');
    let offset=0;
    while(archive.readUInt32LE(offset)===0x04034b50){
      const nameLength=archive.readUInt16LE(offset+26),extra=archive.readUInt16LE(offset+28),length=archive.readUInt32LE(offset+18);
      const name=archive.toString('utf8',offset+30,offset+30+nameLength),start=offset+30+nameLength+extra;
      const payload=archive.subarray(start,start+length);assert.equal(crc32(payload),archive.readUInt32LE(offset+14));
      entries.set(name,payload);offset=start+length;
    }
    assert.equal(archive.readUInt32LE(offset),0x02014b50);
    return entries;
  }
  await cloth.locator('summary').click();
  await cloth.locator('[data-fabric-field=reservePercent]').fill('18');
  await cloth.locator('summary').click();
  const files=await packageFiles();
  assert.deepEqual([...files.keys()],['Orbit.markcad.json','Orbit-cushions.dxf','Orbit-workshop.pdf','Orbit-fabric.csv']);
  const core=require('../cad-core'),model=core.parseProject(files.get('Orbit.markcad.json').toString('utf8'));
  assert.equal(model.parts.length,48);
  assert.equal(core.importDxf(files.get('Orbit-cushions.dxf').toString('utf8')).parts.length,20);
  assert.match(files.get('Orbit-workshop.pdf').toString('latin1'),/^%PDF/);
  assert.match(files.get('Orbit-fabric.csv').toString('utf8'),/"احتياط القماش \(%\)","18"/);
  await cloth.locator('summary').click();
  await cloth.locator('[data-fabric-field=rollWidth]').fill('300');
  await cloth.locator('summary').click();
  const partial=await packageFiles();
  assert.ok(!partial.has('Orbit-fabric.csv'));
  assert.match(partial.get('Orbit-fabric-review.txt').toString('utf8'),/تتجاوز العرض/);
});

test('seating tools keep the preview while retrieving a public reference and exporting the actual assembly booklet',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar'});
  let searches=0;
  await p.route('https://api.vam.ac.uk/**',async route=>{
    if(route.request().url().includes('objects/search')){
      searches++;return route.fulfill({json:{records:[{objectType:'Sofa',systemNumber:'O44'}]}});
    }
    return route.fulfill({json:{record:{objectType:'Sofa',systemNumber:'O44',accessionNumber:'F-19',
      dimensions:[{dimension:'Width',value:'215',unit:'cm'}],materials:[{text:'walnut'}]}}});
  });
  await btn(p,'sofaAssembly').click();
  const dialog=p.locator('.cad-seating-config[open]'),jump=dialog.locator('[data-cad-field=seatingToolbox]');
  await chooseSeatingPage(p,'tools');
  await jump.selectOption('seatingReferences');
  const search=dialog.locator('.catalogue-lookup button');await search.waitFor();assert.equal(searches,0);
  await search.click();await dialog.locator('.catalogue-lookup a[href$="/O44/"]').waitFor();
  assert.match(await dialog.locator('.catalogue-lookup').innerText(),/215 cm/);
  await dialog.locator('.catalogue-lookup article button').click();
  await chooseSeatingPage(p,'preview');assert.ok(await dialog.locator('.cad-sofa-plan').isVisible());
  await chooseSeatingPage(p,'tools');
  await jump.selectOption('seatingSize');await field(p,'sofaWidth').fill('2230');
  await chooseSeatingPage(p,'preview');
  await btn(p,'seatingPreview5').click();
  const [file]=await Promise.all([p.waitForEvent('download'),dialog.locator('[data-workshop-booklet]').click()]);
  const source=await require('node:fs/promises').readFile(await file.path(),'utf8');
  assert.equal(file.suggestedFilename(),'MarkCAD-assembly-ar.html');
  assert.match(source,/تجميع الهيكل/);assert.match(source,/إسفنج/);assert.match(source,/<table>/);assert.match(source,/dir="rtl"/);
  assert.doesNotMatch(source,/<script/);assert.match(source,/<polygon[^>]+points=/);assert.match(source,/collections.vam.ac.uk\/item\/O44/);
  await btn(p,'cancel').last().click();
  await btn(p,'sofaAssembly').click();await chooseSeatingPage(p,'tools');await jump.selectOption('seatingReferences');
  await dialog.locator('.catalogue-lookup a[href$="/O44/"]').waitFor();assert.equal(searches,1);
});

test('furniture home cards show transparent photos over workspace geometry and open full category pages',async t=>{
  const ids=['sofa','bedroom','chairs','coffee-table','dresser','tv-stand'];
  const example={sofa:'arm-foam',chairs:'back-splat','coffee-table':'table-apron',dresser:'console-skirt','tv-stand':'cable-comb'};
  const localizedSofa={ar:'كنب',en:'Sofas',tr:'Kanepeler',fr:'Canapés',ru:'Диваны'};
  for(const [width,height,language] of [[320,568,'ar'],[390,844,'ar'],[844,390,'ar'],[844,390,'tr'],[1024,768,'en'],[1366,768,'fr'],[768,1024,'ru']]){
    // Exercise both levels of bedroom navigation. The automatic "all shapes"
    // handler would immediately re-enter the gallery after the first Back.
    const page=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false,chooseAllShapes:false});
    await serveArc01(page);
    const cards=page.locator('button.cad-category-card');
    assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.cadCategory)),ids);
    assert.deepEqual(await page.locator('.cad-empty [data-cad-action]').evaluateAll(nodes=>nodes.map(n=>n.dataset.cadAction)),['homeOpenProject','homeImportDxf']);
    assert.equal(await page.locator('.cad-quick-tools [data-cad-action=seatingQuick],.cad-quick-tools [data-cad-action=coffeeQuick]').count(),0);
    const bounds=await page.locator('.cad-empty').evaluate(n=>[n.clientHeight,n.scrollHeight,n.clientWidth,n.scrollWidth]);
    assert.ok(bounds[1]<=bounds[0]+1&&bounds[3]<=bounds[2]+1,JSON.stringify({width,height,bounds}));
    const home=await page.locator('.cad-empty').evaluate(el=>{
      const box=n=>{const r=n.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height};};
      return {face:box(el.querySelector('.cad-welcome-face')),title:parseFloat(getComputedStyle(el.querySelector('.cad-welcome-title')).fontSize),
        controls:[...el.querySelectorAll('button')].map(box)};
    });
    assert.ok(home.face.height>=48&&home.title>=24,JSON.stringify({width,height,home}));
    assert.ok(home.controls.every(b=>b.top>=0&&b.bottom<=height+1&&b.left>=-1&&b.right<=width+1&&b.height>=44),JSON.stringify({width,height,home}));
    if(process.env.CAD_HOME_CAPTURE){
      await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'home-'+width+'-'+language+'.png')});
      console.log(JSON.stringify({width,height,language,face:home.face.height,title:home.title,scroll:bounds,buttons:home.controls.length}));
    }
    const labels=await cards.allInnerTexts();
    assert.equal(labels[0],localizedSofa[language]);
    assert.equal(new Set(labels.map(label=>label.trim()).filter(Boolean)).size,6);
    const wardrobe=cards.locator('..').first().locator('[data-cad-category=bedroom]');
    await wardrobe.locator('img').evaluate(async img=>{
      await img.decode();
      if(!img.src.endsWith('/wardrobe-entry.webp'))throw Error('Unexpected wardrobe entry image');
      const canvas=img.ownerDocument.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
      const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
      if(ctx.getImageData(0,0,1,1).data[3]!==0||ctx.getImageData(312,208,1,1).data[3]<240)throw Error('Wardrobe cutout alpha mismatch');
    });
    assert.equal(await wardrobe.locator('.cad-wardrobe-entry-guides[aria-hidden=true]').count(),1);
    assert.equal(await wardrobe.locator('.cad-wardrobe-entry-adjust[aria-hidden=true]').count(),1);
    if(language==='ar')assert.ok(labels.every(label=>/[\u0600-\u06ff]/.test(label)));
    assert.equal(await cards.first().evaluate(n=>getComputedStyle(n).direction),language==='ar'?'rtl':'ltr');
    await page.addStyleTag({url:'https://cad.invalid/ui-identity.css'});
    const paint=()=>cards.first().evaluate(n=>[getComputedStyle(n).color,getComputedStyle(n).backgroundColor]);
    async function assertTransparentPhotos(){
      const images=await page.locator('.cad-category-card,.cad-category-art').evaluateAll(nodes=>nodes.map(n=>{
        const style=getComputedStyle(n);
        return [style.backgroundColor,style.backgroundImage];
      }));
      assert.ok(images.every(([color,image])=>color==='rgba(0, 0, 0, 0)'&&image==='none'));
      const geometry=await page.locator('.cad-stage').evaluate(node=>{
        const style=getComputedStyle(node,'::before');
        return [style.maskImage||style.webkitMaskImage,style.opacity];
      });
      assert.match(geometry[0],/workspace-geometry\.svg/);
      assert.ok(Number(geometry[1])>0);
      const edges=await cards.locator('.cad-category-caption').evaluateAll(nodes=>nodes.map(n=>{
        const style=getComputedStyle(n);
        return [style.borderInlineStartWidth,style.borderInlineEndWidth,getComputedStyle(n,'::before').content];
      }));
      assert.ok(edges.every(([start,end,stripe])=>start===end&&(stripe==='none'||stripe==='normal')));
    }
    await assertTransparentPhotos();
    const light=await paint();
    await page.evaluate(()=>document.documentElement.dataset.theme='dark');
    assert.notDeepEqual(await paint(),light);await assertTransparentPhotos();
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--card').trim()),'#15191e');
    for(const id of ids){
      const card=page.locator('button.cad-category-card[data-cad-category="'+id+'"]');
      await card.scrollIntoViewIfNeeded();
      const box=await card.boundingBox();
      const overlaps=await card.evaluate(n=>{
        const r=n.getBoundingClientRect(),clip=n.closest('.cad-empty').getBoundingClientRect();
        const top=Math.max(r.top,clip.top),bottom=Math.min(r.bottom,clip.bottom);
        const controls=n.closest('.cad-stage').querySelectorAll('.cad-command-drawer > summary,.cad-mode-switch,[data-cad-action=fullscreen],[data-cad-action=backToMain]');
        return [...controls].filter(control=>{
          const c=control.getBoundingClientRect();
          return c.width&&c.height&&r.left<c.right&&r.right>c.left&&top<c.bottom&&bottom>c.top;
        }).map(control=>control.getAttribute('aria-label'));
      });
      assert.deepEqual(overlaps,[],JSON.stringify({width,height,id,overlaps}));
      assert.ok(box.height>=44&&box.width>=44&&box.x>=-1&&box.x+box.width<=width+1,JSON.stringify({width,id,box}));
      assert.ok(await card.evaluate(node=>{
        const r=node.getBoundingClientRect(),left=Math.max(0,r.left),right=Math.min(innerWidth,r.right);
        const top=Math.max(0,r.top),bottom=Math.min(innerHeight,r.bottom);
        return [.16,.5,.84].every(f=>node.contains(document.elementFromPoint(left+(right-left)*f,top+(bottom-top)*.5)));
      }),id+' hit testing at '+width);
      await card.tap();
      const picker=page.locator('section.cad-category-page[data-cad-category="'+id+'"]');
      await picker.waitFor();
      assert.equal(await page.locator('dialog[open]').count(),0);
      if(id==='bedroom'){
        const showroom=picker.locator('[data-wardrobe-showroom]');
        const all=showroom.locator('[data-shape-browse=all]'),design=showroom.locator('[data-showroom-design=custom]');
        const back=picker.locator('[data-cad-action=categoryBack]');
        await all.tap();await design.waitFor();
        assert.equal(await picker.locator('[data-catalog-id]:visible,.cad-family-buttons button:visible').count(),0);
        await back.tap();await all.waitFor();
        assert.equal(await design.isVisible(),false);
        await back.tap();
        await picker.waitFor({state:'hidden'});
        await page.waitForFunction(()=>document.activeElement?.dataset.cadCategory==='bedroom');
        continue;
      }
      if(id==='sofa'){
        await picker.locator('.cad-sofa-studio [data-sofa-action=back]').first().waitFor();
        assert.equal(await picker.locator('.cad-category-hero').count(),0);
        await picker.locator('.cad-sofa-studio [data-sofa-action=back]').first().tap();
        await picker.waitFor({state:'hidden'});
        await page.waitForFunction(()=>document.activeElement?.dataset.cadCategory==='sofa');
        await openSofaTemplates(page);await picker.waitFor();
        const surface=()=>picker.evaluate(n=>[getComputedStyle(n).color,getComputedStyle(n).backgroundColor]);
        const dark=await surface();
        await page.evaluate(()=>document.documentElement.dataset.theme='light');
        assert.notDeepEqual(await surface(),dark);
        await page.evaluate(()=>document.documentElement.dataset.theme='dark');
        await picker.locator('button[data-sofa-mode=assemblies]').tap();
        assert.ok(await picker.locator('.cad-family-buttons button:visible').count()>0);
        await picker.locator('button[data-sofa-mode=library]').tap();
      }
      const hero=picker.locator('.cad-category-hero > img');
      if(id==='sofa')assert.match(await hero.getAttribute('src'),/arc-sofa\.webp$/);
      else assert.equal(await hero.getAttribute('src'),await card.locator('img').getAttribute('src'));
      await hero.evaluate(img=>img.decode());
      const rows=await picker.evaluate(n=>['header','.cad-category-hero','.cad-catalog-selectors','.cad-catalog-results'].map(selector=>{
        const r=n.querySelector(selector).getBoundingClientRect();return [r.top,r.bottom];
      }));
      assert.ok(rows.every(([top,bottom],i)=>bottom>top&&(!i||top>=rows[i-1][1]-1)),JSON.stringify({width,height,rows}));
      const item=picker.locator('[data-catalog-id="'+example[id]+'"]');
      await item.waitFor();
      assert.ok(await picker.locator('[data-catalog-id]').count()>0);
      if(id!=='sofa')assert.ok(await picker.locator('.cad-family-buttons button:visible').count()>0,id+' ready templates');
      assert.equal(await picker.getByRole('heading').first().innerText(),labels[ids.indexOf(id)]);
      const pageBox=await picker.boundingBox();
      const workspaceBox=await page.locator('.wf-cad').boundingBox();
      assert.ok(pageBox.width>=Math.min(workspaceBox.width,1100)*.95&&pageBox.height>=height*.72,JSON.stringify({id,width,height,pageBox,workspaceBox}));
      await item.tap();
      await picker.locator('[data-cad-action=catalogBack]').tap();
      await item.waitFor();
      await picker.locator('[data-cad-action=categoryBack]').tap();await picker.waitFor({state:'hidden'});
      await page.waitForFunction(key=>document.activeElement?.dataset.cadCategory===key,id);
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
});

test('category photo flies from the card, releases on Back and honors reduced motion',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const card=page.locator('.cad-category-card[data-cad-category=dresser]');
  await card.locator('img').evaluate(img=>img.decode());
  await page.emulateMedia({reducedMotion:'no-preference'});
  const during=await card.evaluate(n=>{
    n.click();
    const flight=document.querySelector('.cad-category-flight');
    const snapshot=flight&&[flight.inert,getComputedStyle(flight).pointerEvents,flight.src===n.querySelector('img').src];
    document.querySelector('.cad-category-page [data-cad-action=categoryBack]').click();
    return {snapshot,cleared:!document.querySelector('.cad-category-flight'),focused:document.activeElement===n};
  });
  assert.deepEqual(during,{snapshot:[true,'none',true],cleared:true,focused:true});
  await card.tap();
  const hero=page.locator('.cad-category-page:not([hidden]) .cad-category-hero img');
  await hero.waitFor();
  assert.equal(await page.locator('.cad-category-flight').count(),0);
  const back=page.locator('.cad-category-page [data-cad-action=categoryBack]');
  const returning=await back.evaluate(button=>{
    button.click();
    const card=document.activeElement,flight=document.querySelector('.wf-cad > .cad-category-flight');
    return [card?.dataset.cadCategory,flight?.inert,flight?.src===card?.querySelector('img')?.src];
  });
  assert.deepEqual(returning,['dresser',true,true]);
  await page.locator('.cad-category-flight').waitFor({state:'detached'});
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await card.evaluate(n=>{n.click();return !!document.querySelector('.cad-category-flight');}),false);
  await hero.waitFor();
  assert.equal(await back.evaluate(button=>{button.click();return !!document.querySelector('.cad-category-flight');}),false);
});

test('dresser section opens separate editors for a 1400 by 900 mm console and a wall mirror',async t=>{
  for(const key of ['entryConsole','wallMirror']){
    const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
    await page.locator('.cad-category-card[data-cad-category=dresser]').tap();
    const picker=page.locator('section.cad-category-page[data-cad-category=dresser]');
    const choices=picker.locator('.cad-family-buttons [data-cad-action]:visible');
    assert.deepEqual(await choices.evaluateAll(nodes=>nodes.map(n=>n.dataset.cadAction)),['entryConsole','wallMirror']);
    await picker.locator('[data-cad-action='+key+']').tap();
    const editor=page.locator('dialog.cad-sheet-dialog[open]');
    if(key==='entryConsole'){
      assert.equal(await editor.locator('[data-cad-field=width]').inputValue(),'1400');
      assert.equal(await editor.locator('[data-cad-field=height]').inputValue(),'900');
      assert.equal(await editor.locator('[data-cad-field=mirrorHeight]').count(),0);
    }else{
      assert.equal(await editor.locator('[data-cad-field=depth]').count(),0);
      assert.equal(await editor.locator('[data-cad-field=width]').inputValue(),'960');
      assert.equal(await editor.locator('[data-cad-field=mirrorHeight]').inputValue(),'1050');
      await editor.locator('[data-cad-field=mirrorHeight]').fill('700');
    }
    await editor.locator('[data-cad-action=apply]').tap();
    await editor.waitFor({state:'hidden'});
    assert.ok(await page.locator('.cad-board [data-cad-shape]').count()>1);
    assert.equal(await page.locator('.cad-category-grid').isVisible(),false);
    if(key==='entryConsole'&&process.env.CAD_CONSOLE_SAMPLE){
      await chooseView(page,'photo3d');
      await page.locator('.cad-inline-preview [data-scene-part]').first().waitFor();
      await page.locator('#page-cad').screenshot({path:process.env.CAD_CONSOLE_SAMPLE});
    }
  }
});

test('the wall mirror retains its frame and shows a studio reflection that follows the 3D camera',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.addStyleTag({url:'https://cad.invalid/ui-identity.css'});
  await page.locator('.cad-category-card[data-cad-category=dresser]').tap();
  await page.locator('.cad-category-page:not([hidden]) [data-cad-action=wallMirror]').tap();
  const dialog=page.locator('dialog[open]');
  const thumb=dialog.locator('[data-furniture-preview=wallMirror] canvas');
  await thumb.locator('..').waitFor();
  await page.waitForFunction(()=>document.querySelector('dialog[open] [data-furniture-preview=wallMirror] canvas')?.dataset.renderedParts==='5');
  const thumbnail=await thumb.evaluate(canvas=>{
    const rgba=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    let bright=0,silver=0,walnut=0;
    for(let i=0;i<rgba.length;i+=4){
      const [r,g,b,a]=rgba.subarray(i,i+4);
      if(a!==255)continue;
      if(b>g&&g>r){silver++;if(r>200)bright++;}
      if(r>g+16&&g>b+12)walnut++;
    }
    return {bright,silver,walnut};
  });
  assert.ok(thumbnail.silver>800&&thumbnail.bright>80&&thumbnail.walnut>300,JSON.stringify(thumbnail));
  if(process.env.CAD_MIRROR_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_MIRROR_CAPTURE,'markcad-mirror-dimensions-390.png')});
  await dialog.locator('[data-cad-action=apply]').tap();
  const scene=page.locator('.cad-orbit-surface'),glass=scene.locator('[data-mirror-surface]');
  const structure=()=>scene.evaluate(svg=>new Set([...svg.querySelectorAll('[data-scene-part]')].map(group=>group.dataset.scenePart)).size);
  await chooseView(page,'photo3d');
  await glass.waitFor();
  assert.equal(await structure(),5);
  assert.equal(await glass.getAttribute('data-solid-face'),'top');
  const spot=()=>scene.locator('pattern[id*="-mirror-"] > g').getAttribute('transform');
  const front=await spot();
  assert.equal(await glass.count(),1);
  assert.match(await glass.getAttribute('fill'),/^url\(#.*-mirror-/);
  const painted=await glass.screenshot();
  const reflectedTones=await glass.evaluate(async (_,encoded)=>{
    const image=new Image();image.src='data:image/png;base64,'+encoded;await image.decode();
    const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
    const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
    return [.22,.5,.77].map(y=>ctx.getImageData(Math.round(image.width*.51),Math.round(image.height*y),1,1).data[0]);
  },painted.toString('base64'));
  assert.ok(Math.max(...reflectedTones)-Math.min(...reflectedTones)>45,JSON.stringify(reflectedTones));
  await scene.press('ArrowRight');
  assert.notEqual(await spot(),front);
  await scene.press('Home');
  assert.equal(await spot(),front);
  for(let i=0;i<8;i++)await scene.press('ArrowRight');
  assert.equal(await glass.count(),0);
  await scene.press('Home');
  assert.equal(await glass.count(),1);
  if(process.env.CAD_MIRROR_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_MIRROR_CAPTURE,'markcad-mirror-3d-390.png')});
  await chooseView(page,'realisticView');
  await glass.waitFor();
  assert.equal(await structure(),5);
  assert.equal(await glass.locator('..').locator('[data-light]').getAttribute('fill'),'none');
  if(process.env.CAD_MIRROR_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_MIRROR_CAPTURE,'markcad-mirror-studio-390.png')});
});

test('six furniture home photographs decode with opaque subjects and transparent surrounds',async t=>{
  const page=await fixture(t,{canvasRoute:true,drawerOpen:false});
  const cards=await page.locator('button.cad-category-card').all();
  assert.equal(cards.length,6);
  for(const card of cards){
      assert.equal(await card.locator('img').evaluate(async img=>{
        await img.decode();
        const cv=document.createElement('canvas');cv.width=cv.height=64;
        const ctx=cv.getContext('2d');ctx.drawImage(img,0,0,64,64);
        const data=ctx.getImageData(0,0,64,64).data;
        let clear=0,solid=0;
        for(let i=3;i<data.length;i+=4){if(data[i]===0)clear++;if(data[i]>=250)solid++;}
        return clear>10&&solid>10;
      }),true,await card.getAttribute('data-cad-category'));
  }
});

test('phone tool sections and sofa plan keep the canvas visible and apply edited dimensions',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const sample=process.env.CAD_UI_SAMPLES;
  await openAllTemplates(page);
  await page.locator('.cad-catalog-picker[open] [data-cad-action=closeToolPanel]').click();
  const toolbox=page.locator('.cad-command-panel'),stage=page.locator('.cad-stage');
  const panel=await toolbox.boundingBox(),canvas=await stage.boundingBox();
  assert.ok(panel.height<=canvas.height*.7 && panel.y>canvas.y+8,JSON.stringify({panel,canvas}));
  const jump=toolbox.locator('.cad-section-jump');
  assert.equal(await jump.inputValue(),'templates');
  await jump.selectOption('draw');await jump.selectOption('templates');
  if(sample)await page.screenshot({path:path.join(sample,'MarkCAD-tools-phone.png')});
  await toolbox.locator('[data-cad-action=templates]').click();
  await page.locator('dialog.cad-catalog-picker[open] [data-cad-action=sofaAssembly]').click();
  await page.locator('dialog[open] [data-seating-family]').selectOption('sofa');
  const dialog=page.locator('.cad-plan-workbench[open]'),figure=dialog.locator('figure');
  const form=dialog.locator('.cad-plan-settings');
  const widthInput=dialog.locator('input').first();
  await figure.getByRole('button').first().focus();
  await page.keyboard.press('Enter');assert.ok(await widthInput.evaluate(e=>e===document.activeElement));
  await widthInput.fill('2370');
  for(const [width,height] of [[390,844],[320,568],[844,390],[1024,768]]){
    await page.setViewportSize({width,height});
    const before=await figure.boundingBox();await form.evaluate(e=>e.scrollTop=e.scrollHeight);
    const after=await figure.boundingBox(),apply=await dialog.locator('[data-cad-action=apply]').boundingBox();
    assert.ok(Math.abs(after.y-before.y)<1&&before.height>=48);
    assert.ok(apply.y>=0&&apply.y+apply.height<=height&&apply.x>=0&&apply.x+apply.width<=width);
    assert.match(await figure.innerText(),/2[,.٬ ]?370|٢[,.٬ ]?٣٧٠/);
    if(sample&&width===390)await page.screenshot({path:path.join(sample,'MarkCAD-sofa-plan-phone.png')});
  }
  await dialog.locator('[data-cad-action=apply]').click();
  assert.equal(await dialog.count(),0);
});
test('outline redo restores exact points and constraints without touching the project history',async t=>{
  const p=await fixture(t),board=p.locator('.cad-board'),palette=p.locator('.cad-sketch-palette');
  const tool=name=>palette.locator('[data-cad-action="'+name+'"]');
  await btn(p,'sketcher').click();await tool('sketchPalette').click();
  async function at(x,y){await field(p,'sketchPointX').fill(String(x));await field(p,'sketchPointY').fill(String(y));await tool('sketchAddPoint').click();}
  await at(0,0);await tool('sketchHorizontal').click();await at(180,0);await tool('sketchVertical').click();await at(180,90);
  const points=await field(p,'vertices').inputValue();
  await board.focus();await board.press('Control+z');await board.press('Control+Shift+z');
  assert.equal(await field(p,'vertices').inputValue(),points);
  await board.press('Control+z');await tool('sketchRedoPoint').click();
  assert.equal(await field(p,'vertices').inputValue(),points);
  await tool('sketchLastPoint').click();await at(180,120);
  assert.equal(await tool('sketchRedoPoint').isDisabled(),true);
  await tool('closeOutline').click();
  const pending=p.waitForEvent('download');await btn(p,'save').click();
  const {parts:[part]}=JSON.parse(await require('node:fs/promises').readFile(await (await pending).path(),'utf8'));
  assert.deepEqual(part.edgeConstraints.map(rule=>rule.axis),['horizontal','vertical']);
});
test('Delete on the 2D drawing removes only the selected panel and Ctrl+Z restores it',async t=>{
  const p=await fixture(t);
  await btn(p,'panel').click();
  const board=p.locator('.cad-board');
  const before=await p.locator('[data-cad-shape]').first().getAttribute('data-cad-shape');
  await board.focus();await board.press('Delete');
  assert.equal(await p.locator('[data-cad-shape]').count(),0);
  await board.press('Control+z');
  assert.equal(await p.locator('[data-cad-shape]').count(),1);
  assert.equal(await p.locator('[data-cad-shape]').first().getAttribute('data-cad-shape'),before);
});
test('CAD tool sections expose file and shortcut controls in portrait RTL and landscape LTR while leaving the board usable',async t=>{
  for(const [width,height,language] of [[390,844,'ar'],[844,390,'en']]){
    const page=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false});
    await addCanvasPanel(page);
    const drawer=page.locator('.cad-command-drawer'),panel=drawer.locator('.cad-sectioned-tools');
    await drawer.locator(':scope > summary').tap();
    const section=panel.locator('.cad-section-jump');
    await section.selectOption('files');
    assert.equal(await panel.locator('[data-cad-action=files]').getAttribute('aria-expanded'),'true');
    assert.ok(await panel.locator('[data-cad-action=open]').isVisible());
    await section.selectOption('shortcutHelp');
    assert.ok(await panel.locator('.cad-key-guide').evaluate(el=>el.open));
    await section.selectOption('draw');
    const button=panel.locator('[data-cad-action=circle]');
    assert.ok(await button.evaluate(el=>el.getBoundingClientRect().height>=44));
    const [visible,board]=await Promise.all([panel.boundingBox(),page.locator('.cad-board').boundingBox()]);
    assert.ok(visible.x>=0&&visible.y>=0&&visible.x+visible.width<=width+1&&visible.y+visible.height<=height+1,JSON.stringify(visible));
    assert.ok(visible.y>=board.y+board.height-2&&visible.width>=board.width*.95,JSON.stringify({visible,board}));
    if(process.env.CAD_LAYOUT_SCREENSHOTS)await page.screenshot({path:path.join(process.env.CAD_LAYOUT_SCREENSHOTS,`cad-tools-${language}-${width}.png`)});
    await button.tap();
    assert.ok(await page.locator('[data-cad-shape=circle]').count()>0);
  }
});
test('all drawing stages and panel controls fit without horizontal scrolling',async t=>{
  for(const [width,height,language] of [[320,568,'ar'],[760,390,'fr'],[1024,768,'ru'],[1440,900,'en']]){
    const page=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false});
    const drawer=page.locator('.cad-command-drawer'),handle=drawer.locator(':scope > summary');
    await handle.click();
    const panel=drawer.locator('.cad-command-panel');
    for(const selector of ['.cad-workflow-stages','.cad-drawer-header']){
      const row=panel.locator(selector);
      const visible=await row.evaluate(el=>{
        const bounds=el.getBoundingClientRect();
        return el.scrollWidth<=el.clientWidth+1&&[...el.querySelectorAll('button')].every(button=>{
          const box=button.getBoundingClientRect();
          if(!box.width&&!box.height)return true;
          return box.left>=bounds.left-1&&box.right<=bounds.right+1&&box.height>=44;
        });
      });
      assert.ok(visible,selector+' '+width);
    }
    const placed=await panel.boundingBox();
    assert.ok(placed.x>=0&&placed.y>=0&&placed.x+placed.width<=width+1&&placed.y+placed.height<=height+1,JSON.stringify(placed));
    await panel.locator('.cad-drawer-header [data-cad-action=closeToolPanel]').click();
    assert.ok(await handle.evaluate(e=>document.activeElement===e));
  }
});
test('CAD foam layers and elastic belt cuts survive project download and reopen',async t=>{
  const p=await fixture(t);
  await btn(p,'panel').click();
  const editor=p.locator('.cad-upholstery');
  await editor.locator(':scope > summary').click();
  await btn(p,'upholsteryFoam').click();
  await btn(p,'addFoam').click();await btn(p,'addFoam').click();
  const rows=editor.locator('.cad-foam-row');
  await rows.nth(0).locator('[data-cad-field=foamThickness]').fill('45');
  await rows.nth(0).locator('[data-cad-field=foamMaterial]').fill('HR 35');
  await rows.nth(1).locator('.cad-foam-picker summary').click();
  assert.equal(await rows.nth(1).locator('.cad-foam-choices button svg').count(),7);
  await rows.nth(1).locator('[data-foam-kind=VISCO]').click();
  assert.equal(await rows.nth(1).locator('[data-cad-field=foamMaterial]').inputValue(),'VISCO');
  await rows.nth(1).locator('[data-cad-field=foamThickness]').fill('12.5');
  await rows.nth(1).locator('[data-cad-field=foamShape]').selectOption('ellipse');
  await rows.nth(1).locator('[data-cad-action=layerUp]').click();
  assert.match(await editor.locator('output:visible').innerText(),/57.5 mm/);
  await btn(p,'upholsteryStraps').click();
  await btn(p,'webMilano').click();
  assert.equal(await field(p,'webWidth').inputValue(),'70');
  assert.equal(await field(p,'webGap').inputValue(),'40');
  assert.ok(await editor.locator('.cad-webbing-cuts svg line').count()>0);
  await field(p,'webWidth').fill('50');await field(p,'webGap').fill('30');
  await field(p,'webAxis').selectOption('both');await field(p,'webAllowance').fill('25');
  assert.equal(await editor.locator('.cad-webbing-cuts p').count(),2);
  await btn(p,'apply').click();
  const pending=p.waitForEvent('download');await btn(p,'save').click();
  const raw=await require('node:fs/promises').readFile(await (await pending).path(),'utf8');
  const part=JSON.parse(raw).parts[0];
  assert.deepEqual(part.foamLayers.map(l=>[l.thickness,l.shape]),[[12.5,'ellipse'],[45,'part']]);
  assert.equal(part.foamLayers[1].material,'HR 35');assert.equal(part.webbing.endAllowance,25);
  const core=require('../cad-core.js'),cuts=core.webbingCuts(part);
  assert.equal(cuts[0].count,Math.floor((part.height+30)/80));assert.equal(cuts[0].cutLength,part.width+50);
  assert.deepEqual(core.webbingCuts({...part,type:'outline'}),[]);
  await p.locator('[data-file=project]').setInputFiles({name:'cushion.markcad.json',mimeType:'application/json',buffer:Buffer.from(raw)});
  await p.locator('.cad-part-row').first().click();
  if(!await editor.evaluate(el=>el.open))await editor.locator(':scope > summary').click();
  assert.equal(await rows.count(),2);assert.equal(await field(p,'webAllowance').inputValue(),'25');
  await btn(p,'upholsteryFoam').click();
  assert.match(await rows.first().locator('.cad-foam-picker summary').innerText(),/Memory foam/);
  assert.equal(await rows.nth(1).locator('[data-cad-field=foamMaterial]').inputValue(),'HR 35');
});
test('measured salon chooses a fitting sofa layout without resizing the set',async t=>{
  const p=await fixture(t,{width:390,height:844});
  await openSeatingFamily(p,'sofaSet');
  const dialog=p.locator('.cad-sofa-set[open]'),fit=dialog.locator('details').filter({has:p.locator('[data-cad-action=fitArrangement]')});
  await dialog.locator('[data-cad-field=setLayout]').selectOption('line');
  await fit.locator('summary').click();
  const width=fit.locator('[data-cad-field=roomClearWidth]'),depth=fit.locator('[data-cad-field=roomClearDepth]');
  await width.fill('6000');await depth.fill('3500');await fit.locator('button').click();
  await p.waitForFunction(()=>document.querySelector('.cad-sofa-set [data-cad-field=setLayout]').value==='facing');
  assert.match(await fit.locator('output').innerText(),/footprint/);
  const choices=dialog.locator('[data-cad-field=setLayout] option');
  assert.equal(await choices.count(),5);
  assert.match(await choices.filter({hasText:'Left corner'}).innerText(),/\d+.*\d+/);
  assert.equal(await dialog.locator('[data-cad-field=setGap]').inputValue(),'600');
  assert.equal(await dialog.locator('[data-cad-field=sofaWidth]').first().inputValue(),'2100');
  await width.fill('500');await fit.locator('button').click();await fit.getByText('No arrangement fits the measured space.').waitFor();
  assert.equal(await dialog.locator('[data-cad-field=setLayout]').inputValue(),'facing');
});
for(const preset of ['3321','4321'])test('four separate sofas preserve the '+preset+' arrangement and custom dimensions after reopening',async t=>{
  const p=await fixture(t,{width:860,height:900});
  await openSeatingFamily(p,'sofaSet');
  const dialog=p.locator('.cad-sofa-set[open]'),control=(key,i=0)=>dialog.locator('[data-cad-field="'+key+'"]').nth(i);
  await control('setPreset').selectOption(preset);await control('unitName').fill('WOW main');
  await control('sofaWidth').fill('2680');await control('sofaDepth').fill('925');await control('backCushionHeight').fill('450');
  const apply=dialog.locator('[data-cad-action=apply]');
  assert.equal(await dialog.locator('[data-set-preview] rect').count(),[...preset].reduce((s,n)=>s+Number(n),0));
  await control('unitName',1).fill('WOW main');assert.equal(await apply.isDisabled(),true);
  await control('unitName',1).fill('WOW partner');
  await apply.click();await p.locator('.cad-orbit-surface').first().waitFor({state:'attached'});
  const save=async()=>{const [f]=await Promise.all([p.waitForEvent('download'),btn(p,'save').click()]);return require('node:fs/promises').readFile(await f.path(),'utf8');};
  const text=await save(),project=JSON.parse(text),groups=new Map();
  for(const part of project.parts){const {id}=part.furnitureUnit;groups.set(id,[...(groups.get(id)||[]),part]);}
  assert.equal(groups.size,4);
  const all=[...groups.values()],w=all[0];
  assert.equal(w[0].furnitureUnit.name,'WOW main');
  assert.deepEqual(all.map(pieces=>pieces[0].furnitureUnit.seats),[...preset].map(Number));
  assert.deepEqual(all.map(pieces=>pieces.filter(part=>part.name.includes('Seat cushion')).length),[...preset].map(Number));
  const xr=require('../cad-core').assemblyXRange, extent=w.map(xr);assert.equal(Math.round(Math.max(...extent.map(r=>r[1]))-Math.min(...extent.map(r=>r[0]))),2680);
  assert.ok(all[2].some(part=>part.pose.rotation[2]===180));assert.ok(w.some(part=>part.height===925 || part.width===925));
  const fresh=await fixture(t,{width:700});
  assert.equal(await fresh.locator('[data-cad-shape]').count(),0);
  await fresh.locator('[data-file=project]').setInputFiles({name:'Set.markcad.json',mimeType:'application/json',buffer:Buffer.from(text)});
  await fresh.locator('[data-cad-shape]').first().waitFor({state:'attached'});
  const [roundTrip]=await Promise.all([fresh.waitForEvent('download'),btn(fresh,'save').click()]);
  const reopened=JSON.parse(await require('node:fs/promises').readFile(await roundTrip.path(),'utf8'));
  assert.deepEqual(reopened.parts,project.parts);
  const placement=fresh.locator('.cad-unit-placement');await placement.locator('summary').click();
  await placement.locator('[data-cad-field=unitMoveX]').fill('125');
  await placement.locator('[data-cad-action=setMove]').click();
  const [movedFile]=await Promise.all([fresh.waitForEvent('download'),btn(fresh,'save').click()]);
  const moved=JSON.parse(await require('node:fs/promises').readFile(await movedFile.path(),'utf8'));
  const groupId=project.parts[0].furnitureUnit.id;
  for(let i=0;i<project.parts.length;i++){
    const source=project.parts[i],result=moved.parts[i];
    assert.equal(result.x,source.x);assert.equal(result.y,source.y);
    const dx=source.furnitureUnit.id===groupId?125:0;
    assert.deepEqual(result.pose.origin,[source.pose.origin[0]+dx,source.pose.origin[1],source.pose.origin[2]]);
  }
  if(preset==='4321'){
    await placement.locator('summary').click();await placement.locator('[data-cad-field=unitTurn]').selectOption('90');
    await placement.locator('[data-cad-action=setMove]').click();
    const [rotatedFile]=await Promise.all([fresh.waitForEvent('download'),btn(fresh,'save').click()]);
    const rotated=JSON.parse(await require('node:fs/promises').readFile(await rotatedFile.path(),'utf8'));
    const members=rotated.parts.filter(p=>p.furnitureUnit.id===groupId),ranges=members.map(xr);
    assert.ok(Math.abs(Math.max(...ranges.map(r=>r[1]))-Math.min(...ranges.map(r=>r[0]))-925)<1e-6);
    for(let i=0;i<rotated.parts.length;i++){
      if(rotated.parts[i].furnitureUnit.id!==groupId)assert.deepEqual(rotated.parts[i],moved.parts[i]);
    }
  }
});
test('three named nesting tables validate clearance and preserve geometry, poses and units on disk',async t=>{
  const p=await fixture(t,{width:700});await btn(p,'nestingSet').click();
  const d=p.locator('.cad-nesting-set[open]'),apply=d.locator('[data-cad-action=apply]');
  const widths=d.locator('[data-cad-field=sofaWidth]');await widths.nth(1).fill('570');assert.equal(await apply.isDisabled(),true);
  await widths.nth(1).fill('510');await d.locator('[data-cad-field=setUnitName]').nth(1).fill('Middle 809');
  assert.equal(await d.locator('[data-set-preview] rect').count(),9);await apply.click();
  const [f]=await Promise.all([p.waitForEvent('download'),btn(p,'save').click()]);
  const project=JSON.parse(await require('node:fs/promises').readFile(await f.path(),'utf8'));assert.equal(project.parts.length,9);
  const middle=project.parts.filter(p=>p.furnitureUnit.name==='Middle 809');assert.equal(middle.length,3);assert.equal(middle[0].width,510);
  assert.equal(middle[0].pose.origin[0],35);assert.equal(new Set(project.parts.map(p=>p.furnitureUnit.id)).size,3);
});
test('Mark CAD drawing stages expose the selected profile and output controls on touch screens',async t=>{
  for(const [width,height,language] of [[390,844,'ar'],[844,390,'en']]){
    const p=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false});
    const drawer=p.locator('.cad-command-drawer'),toggle=drawer.locator(':scope > summary');
    await toggle.tap();
    const edit=drawer.locator('[data-cad-stage=edit]');
    assert.ok(await edit.isDisabled());
    await drawer.locator('[data-cad-stage=draw]').tap();
    assert.equal(await drawer.locator('[data-cad-action=save]').isVisible(),false);
    await drawer.locator('[data-cad-action=rounded]').tap();
    if(!await drawer.evaluate(e=>e.open))await toggle.tap();
    await edit.tap();
    assert.equal(await drawer.locator('[data-cad-action=stage-radius]').isVisible(),true);
    assert.equal(await drawer.locator('[data-cad-action=stage-editAngle]').count(),0);
    if(process.env.CAD_LAYOUT_SCREENSHOTS)await p.screenshot({path:path.join(process.env.CAD_LAYOUT_SCREENSHOTS,`cad-stages-${language}-${width}.png`)});
    await drawer.locator('[data-cad-action=stage-properties]').tap();
    assert.equal(await drawer.evaluate(e=>e.open),false);
    assert.ok(await p.locator('[data-cad-field=width]').first().isVisible());
    await p.locator('[data-cad-action=returnCanvas]').first().click();
    await toggle.tap();await drawer.locator('[data-cad-stage=output]').tap();
    assert.ok(await drawer.locator('[data-cad-action=stage-sheetLayout]').isVisible());
    assert.ok(await drawer.locator('[data-cad-action=exportDxf]').isVisible());
  }
});
test('outline inspector accepts Arabic and Persian coordinate input from phone keyboards',async t=>{
  const p=await fixture(t,{language:'ar'});
  await btn(p,'outline').click();
  await field(p,'vertices').fill('٠، ٠\n٣٠٠٫٥، ٠\n۳۰۰٫۵؛ ۲۰۰\n٠، ٢٠٠');
  await p.locator('.cad-inspector [data-cad-action="closeOutline"]').click();
  assert.equal(await p.locator('[data-tool]').first().getAttribute('data-tool'),'select');
  const points=(await field(p,'vertices').inputValue()).split('\n').map(row=>row.split(',').map(Number));
  assert.deepEqual(points,[[0,0],[300.5,0],[300.5,200],[0,200]]);
});
test('compact CAD templates picker searches editable catalog parts and inserts the configured shape at real size',async t=>{
  for(const [width,height,language] of [[390,844,'ar'],[844,390,'en']]){
    const p=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false});
    await openAllTemplates(p);
    const picker=p.locator('.cad-catalog-picker[open]');
    await picker.locator('[data-catalog-id]').first().waitFor();
    assert.equal(await picker.locator('.cad-family-buttons [data-cad-action=sofaAssembly]').count(),1);
    const search=picker.locator('input[type=search]'),group=picker.locator('[data-cad-field=catalogGroup]');
    await group.selectOption('upholstery');await search.fill('arm-foam');
    const item=picker.locator('[data-catalog-id=arm-foam]');assert.equal(await picker.locator('[data-catalog-id]').count(),1);
    await item.tap();await picker.locator('[data-cad-field=catalog-width]').fill('720');
    assert.ok(await picker.locator('.cad-catalog-drawing polygon').getAttribute('points'));
    if(process.env.CAD_LAYOUT_SCREENSHOTS)await p.screenshot({path:path.join(process.env.CAD_LAYOUT_SCREENSHOTS,`cad-picker-${language}-${width}.png`)});
    await picker.locator('[data-cad-action=catalogInsert]').tap();assert.equal(await picker.count(),0);
    const {parts:[cut]}=await p.evaluate(async()=>{
      const save=document.querySelector('[data-cad-action=save]');
      const result=new Promise(resolve=>{const click=HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click=function(){HTMLAnchorElement.prototype.click=click;fetch(this.href).then(response=>response.json()).then(resolve);};});
      save.click();return result;
    });
    assert.equal(cut.type,'outline');assert.equal(Math.round(Math.max(...cut.points.map(v=>v[0]))),720);
  }
});
test('drawer animation keeps controls interactive and skips decorative motion when reduced',async t=>{
  const page=await fixture(t,{width:390,height:844,canvasRoute:true,drawerOpen:false});
  const drawer=page.locator('.cad-command-drawer');
  await page.evaluate(()=>{
    window.morphs=[];
    new MutationObserver(entries=>{
      for(const e of entries)for(const n of e.addedNodes)if(n.matches?.('.cad-tool-morph')){
        morphs.push([n.inert,getComputedStyle(n).pointerEvents]);
      }
    }).observe(document.querySelector('.wf-cad'),{childList:true});
  });
  await page.emulateMedia({reducedMotion:'no-preference'});
  await drawer.locator(':scope > summary').tap();
  await page.waitForFunction(()=>morphs.length===1);
  assert.ok(await drawer.evaluate(n=>n.open));
  await drawer.locator('.cad-drawer-header [data-cad-action=closeToolPanel]').tap();
  await page.waitForFunction(()=>morphs.length===2);
  assert.deepEqual(await page.evaluate(()=>morphs),[[true,'none'],[true,'none']]);
  await page.emulateMedia({reducedMotion:'reduce'});
  await drawer.locator(':scope > summary').tap();
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await page.evaluate(()=>morphs.length),2);
  assert.ok(await drawer.evaluate(n=>n.open));
});

test('drawing tools reserve a lower tabbed pane and closing restores the full canvas',async t=>{
  for(const [width,height,language] of [[390,844,'ar'],[844,390,'en'],[1440,900,'ar']]){
    const page=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false});
    await page.addStyleTag({url:'https://cad.invalid/ui-identity.css'});
    await page.evaluate(()=>document.documentElement.dataset.theme='dark');
    await page.locator('.cad-category-card[data-cad-category=dresser]').tap();
    await page.locator('section.cad-category-page [data-cad-action=entryConsole]').tap();
    await page.locator('dialog[open] [data-cad-action=apply]').tap();
    const board=page.locator('.cad-board'),drawer=page.locator('.cad-command-drawer');
    const full=await board.boundingBox();
    await drawer.locator(':scope > summary').tap();
    const panel=drawer.locator('.cad-command-panel');
    const upper=await board.boundingBox(),lower=await panel.boundingBox();
    assert.ok(upper.height>=full.height*.42&&upper.height<=full.height*.65,JSON.stringify({full,upper}));
    assert.ok(lower.y>=upper.y+upper.height-2&&lower.width>=upper.width*.95,JSON.stringify({upper,lower}));
    assert.equal(await board.evaluate(n=>{
      const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.45));
    }),true);
    for(const id of ['measure','view']){
      const tab=panel.locator('[data-cad-stage='+id+']');await tab.tap();
      assert.equal(await tab.getAttribute('aria-pressed'),'true');
      assert.equal(await panel.locator('.cad-tool-page').getAttribute('data-cad-page'),id);
    }
    for(const [key,value] of [['photo3d','3'],['realisticView','5']]){
      await panel.locator('[data-cad-action=palette-'+key+']').tap();
      assert.equal(await page.locator('.wf-cad').getAttribute('data-view'),value);
      assert.ok(await drawer.evaluate(n=>n.open));
      const preview=page.locator('.cad-view-preview');
      const viewBox=await preview.boundingBox(),toolsBox=await panel.boundingBox();
      assert.ok(viewBox&&viewBox.y+viewBox.height<=toolsBox.y+2,JSON.stringify({viewBox,toolsBox}));
      await preview.locator('[data-scene-part]').first().waitFor();
      await panel.locator('[data-cad-stage=measure]').tap();
      assert.equal(await page.locator('.wf-cad').getAttribute('data-view'),value);
      await panel.locator('[data-cad-stage=view]').tap();
    }
    if(process.env.CAD_SPLIT_SAMPLES)await page.screenshot({path:path.join(process.env.CAD_SPLIT_SAMPLES,'markcad-tools-'+width+'.png')});
    await panel.locator('[data-cad-action=palette-drawingView]').tap();
    await panel.locator('.cad-drawer-header [data-cad-action=closeToolPanel]').tap();
    const restored=await board.boundingBox();
    assert.ok(Math.abs(restored.height-full.height)<=1);
    assert.equal(await panel.isVisible(),false);
  }
});
test('main CAD action opens the selected panel dimensions from the Arabic phone canvas',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const action=p.locator('[data-cad-action=canvasNext]');
  assert.equal(await action.isVisible(),false);
  await addCanvasPanel(p);
  await action.tap();
  assert.ok(await p.locator('[data-cad-field=width]').first().isVisible());
  assert.equal(await action.isVisible(),false);
});

test('each furniture category offers an inline request and keeps the phone drawing editable',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await openAllTemplates(p);
  const picker=p.locator('.cad-catalog-picker[open]'),group=picker.locator('[data-cad-field=catalogGroup]');
  await picker.locator('[data-catalog-id]').first().waitFor();
  const categories=await group.locator('option').evaluateAll(nodes=>nodes.map(node=>node.value).filter(id=>id&&id!=='assemblies'));
  assert.equal(categories.length,10);
  for(const id of categories){
    await group.selectOption(id);
    const action=picker.locator('[data-design-group="'+id+'"] button').first();
    await action.click();
    const input=picker.locator('[data-cad-field=designRequest]');
    assert.equal(await input.evaluate(node=>node.matches(':focus')),true);
    assert.equal(await p.locator('dialog[open]').count(),1);
    assert.ok(await input.evaluate(node=>node.getBoundingClientRect().right<=innerWidth));
    await input.press('Escape');
    assert.equal(await action.getAttribute('aria-expanded'),'false');
  }
  await group.selectOption('storage');await picker.locator('[data-design-group=storage] button').click();
  const input=picker.locator('[data-cad-field=designRequest]');
  await input.fill('adjustable shelf 60 × 40 × 2 cm');await input.press('Enter');
  await picker.locator('.cad-design-composer .cad-sheet-controls button').first().click();
  assert.deepEqual(await Promise.all(['width','height','thickness'].map(key=>field(p,'catalog-'+key).inputValue())),['600','400','20']);
  await picker.locator('[data-cad-action=catalogInsert]').click();assert.equal(await picker.count(),0);
});

test('Arabic written requests preview the sofa preset or catalog dimensions before insertion',async t=>{
  const p=await fixture(t,{canvasRoute:true,drawerOpen:false,width:390,height:844,language:'ar'});
  // Warm the two local modules as the installed shell would, then block every network request.
  const workspaceSource=await require('node:fs/promises').readFile(path.join(root,'cad-workspace.js'),'utf8');
  const urls=['cad-parts-catalog.mjs','cad-design-command.mjs'].map(name=>workspaceSource.match(new RegExp(name+'\\?v=\\d+'))[0]);
  await p.evaluate(urls=>Promise.all(urls.map(url=>import('/'+url))),urls);
  await p.context().setOffline(true);
  await p.route('**/*',route=>route.abort('internetdisconnected'));
  const dialog=p.locator('dialog[open]');
  await openCanvasTools(p,'draw');
  await p.locator('.cad-command-drawer [data-cad-action=designCommand]').click();
  await field(p,'designRequest').fill('صمم طقم كنب ٤+٣+٢+١ بعرض 400');
  await btn(p,'designPreview').click();
  await p.waitForFunction(()=>document.querySelector('dialog[open] output')?.textContent.includes('الكتالوج'));
  await field(p,'designRequest').fill('طقم كنب');
  await btn(p,'designPreview').click();
  await dialog.getByRole('button',{name:/3 \+ 3/}).first().waitFor();
  await field(p,'designRequest').fill('صمم طقم كنب ٤+٣+٢+١');
  await btn(p,'designPreview').click();
  await dialog.getByRole('button',{name:/4 \+ 3/}).click();
  assert.equal(await field(p,'setPreset').inputValue(),'4321');
  await dialog.locator('[data-cad-action=cancel]').click();
  await openCanvasTools(p,'draw');
  await p.locator('.cad-command-drawer [data-cad-action=designCommand]').click();
  await field(p,'designRequest').fill('ابحث عن قاعدة المقعد');
  await btn(p,'designPreview').click();
  await dialog.getByRole('button',{name:/قاعدة المقعد/}).click();
  await field(p,'catalog-width').fill('635');
  await btn(p,'catalogInsert').click();
  await p.waitForFunction(()=>!document.querySelector('dialog[open]'));
  await btn(p,'undo').click();
  assert.equal(await p.locator('[data-cad-shape]').count(),0);
  const drawer=p.locator('.cad-command-drawer[open] .cad-drawer-header [data-cad-action=closeToolPanel]');
  if(await drawer.count())await drawer.click();
  await p.locator('.cad-category-card[data-cad-category=sofa]').waitFor({state:'visible'});
});
test('Arabic CAD welcome uses the Mark CAD name and emblem and About credits Mark Robot',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const welcome=p.locator('.cad-empty .cad-welcome-title');
  assert.equal(await welcome.innerText(),'مارك كاد');
  assert.equal(await welcome.locator('svg.wf-mark-section-icon').count(),0);
  const logo=p.locator('.cad-welcome-brand .cad-welcome-face');
  for(const [width,height,minimum] of [[320,640,44],[390,844,58],[740,360,36],[1200,800,55]]){
    await p.setViewportSize({width,height});
    const [name,art,stage]=await Promise.all([welcome.boundingBox(),logo.boundingBox(),p.locator('.cad-stage').boundingBox()]);
    assert.ok(art.width>=minimum,JSON.stringify({width,art}));
    assert.ok(art.x>name.x&&Math.min(art.y+art.height,name.y+name.height)>Math.max(art.y,name.y));
    assert.ok(name.x>=stage.x&&art.x+art.width<=stage.x+stage.width+1);
  }
  await p.setViewportSize({width:390,height:844});
  const centerTables=p.locator('.cad-category-card[data-cad-category=coffee-table]');
  assert.equal(await centerTables.locator('.cad-category-name').innerText(),'طاولات وسط');
  await openCanvasTools(p,'shortcutHelp');
  const about=p.locator('.cad-about');
  await about.locator('summary').tap();
  assert.equal(await about.locator('p').innerText(),'مالك ومؤسّس مارك روبوت: المهندس معتز بالله حاج شعبان. جميع حقوق مارك روبوت محفوظة للمهندس معتز بالله حاج شعبان.');
  assert.equal(await about.evaluate(n=>getComputedStyle(n).direction),'rtl');
});
test('CAD welcome places the compact emblem next to the localized name in LTR',async t=>{
  const p=await fixture(t,{width:320,height:640,language:'en',canvasRoute:true,drawerOpen:false});
  const brand=p.locator('.cad-welcome-brand');
  const title=brand.getByRole('heading',{name:'Mark CAD',exact:true});
  const logo=brand.locator('img');
  assert.equal(await logo.count(),1);
  const [name,art]=await Promise.all([title.boundingBox(),logo.boundingBox()]);
  const bounds=await brand.boundingBox();
  assert.ok(art.width>=60&&art.x>=bounds.x-1&&art.x+art.width<=name.x&&name.x+name.width<=bounds.x+bounds.width+1);
  await p.locator('.cad-category-card[data-cad-category=sofa]').click();
  assert.equal(await p.locator('.cad-category-page:not([hidden])').isVisible(),true);
});
test('sofa category opens custom dimensions, builds from written measurements and expands its existing preview',async t=>{
  const p=await fixture(t,{width:320,height:640,language:'ar',canvasRoute:true,drawerOpen:false});
  for(const [action,suffix] of [['homeOpenProject','.markcad.json'],['homeImportDxf','.dxf']]){
    const command=btn(p,action),glyph=command.locator('svg.cad-icon');
    assert.equal(await glyph.getAttribute('aria-hidden'),'true');assert.ok(await glyph.locator('path').getAttribute('d'));
    const box=await command.boundingBox();assert.ok(box.height>=44&&box.x>=0&&box.x+box.width<=320);
    const [chooser]=await Promise.all([p.waitForEvent('filechooser'),command.tap()]);
    assert.ok((await chooser.element().getAttribute('accept')).includes(suffix));
    await command.focus();
    const [keyboard]=await Promise.all([p.waitForEvent('filechooser'),command.press('Enter')]);
    assert.ok((await keyboard.element().getAttribute('accept')).includes(suffix));
  }
  await openSofaTemplates(p);
  const category=p.locator('.cad-category-page:not([hidden])');
  await btn(category,'customSeating').tap();
  const editor=p.locator('.cad-seating-config[open]');
  assert.equal(await editor.getAttribute('data-seating-page-active'),'dimensions');
  await btn(editor,'cancel').tap();
  await btn(category,'smartSeating').tap();
  const request=editor.locator('[data-cad-field=seatingVoiceCommand]');
  assert.equal(await request.evaluate(input=>input===document.activeElement),true);
  await request.fill('العرض ٢٤٠ سم، العمق ٩٠ سم، ٣ مقاعد');
  await btn(editor,'applySeatingCommand').tap();
  assert.deepEqual(await Promise.all(['sofaWidth','sofaDepth','sofaSeats'].map(key=>editor.locator('[data-cad-field='+key+']').inputValue())),['2400','900','3']);
  await editor.locator('[data-seating-tab=preview]').tap();
  await btn(editor,'roomAR').tap();
  const room=p.locator('.cad-room-viewer[open]');
  await room.waitFor();
  const roomUrl=new URL(await room.locator('iframe').getAttribute('src'));
  assert.equal(roomUrl.pathname,'/mark-designer/web/model-preview.html');
  assert.equal(roomUrl.searchParams.get('source'),'cad');
  await btn(room,'closeToolPanel').tap();
  await room.waitFor({state:'hidden'});
  const mode=btn(editor,'seatingPreview2');
  await mode.tap();
  assert.equal(await editor.getAttribute('data-preview-expanded'),'');
  assert.equal(await editor.locator('.cad-seating-tabs').isVisible(),false);
  await editor.locator('.cad-presentation-visual').press('Escape');
  assert.equal(await editor.getAttribute('data-preview-expanded'),null);
  assert.equal(await editor.getAttribute('data-seating-view'),'2');
  await btn(editor,'cancel').tap();
  await btn(category,'freeSeatingOutline').tap();
  assert.equal(await p.locator('.wf-cad').getAttribute('data-tool'),'outline');
  assert.equal(await category.isVisible(),false);
});
test('the selected workspace view button expands and restores the same mode',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const surface=p.locator('.wf-cad');
  await surface.evaluate(node=>{node.requestFullscreen=()=>Promise.reject(new Error('test fallback'));});
  await chooseView(p,'drawingView');
  await p.waitForFunction(()=>document.querySelector('.wf-cad').classList.contains('cad-expanded'));
  assert.equal(await surface.locator('.cad-mode-switch').isVisible(),false);
  const exit=surface.locator('.cad-presentation-exit');
  const drawing=surface.locator('.cad-presentation-visual');
  assert.equal(await exit.evaluate(n=>getComputedStyle(n).opacity),'0');
  const bounds=await drawing.boundingBox();
  assert.ok(bounds.height>=842&&bounds.width>=388,JSON.stringify(bounds));
  await drawing.tap();await exit.tap();
  assert.equal(await surface.evaluate(node=>node.classList.contains('cad-expanded')),false);
  await chooseView(p,'photo3d');
  await p.locator('.cad-inline-preview').waitFor();
  await p.locator('.cad-inline-preview').evaluate(node=>{node.dataset.testScene='same';});
  await chooseView(p,'photo3d');
  await p.waitForFunction(()=>document.querySelector('.wf-cad').classList.contains('cad-expanded'));
  assert.equal(await p.locator('.cad-inline-preview').getAttribute('data-test-scene'),'same');
  const solid=surface.locator('.cad-presentation-visual');
  assert.ok((await solid.boundingBox()).height>=842);
  await solid.press('Escape');
  assert.equal(await surface.getAttribute('data-view'),'3');
  assert.equal(await surface.evaluate(node=>node.classList.contains('cad-expanded')),false);
});
test('offline catalog remembers successful insertions for this account, survives remount and clears history',async t=>{
  const p=await fixture(t);
  const picker=p.locator('.cad-catalog-picker');
  await btn(p,'templates').click();
  const first=picker.locator('[data-catalog-id]').first();await first.waitFor();
  const id=await first.getAttribute('data-catalog-id');
  await p.context().setOffline(true);
  await first.click();await picker.locator('[data-cad-action=catalogBack]').click();
  assert.equal(await picker.locator('[data-cad-suggestion]').count(),0);
  await first.click();await picker.locator('[data-cad-action=catalogInsert]').click();
  await btn(p,'templates').click();await picker.locator('[data-cad-suggestion="part/'+id+'"]').waitFor();
  await picker.locator('[data-cad-action=closeToolPanel]').click();
  await p.evaluate(()=>{scope='another-account';refresh();});
  await btn(p,'templates').click();await picker.locator('[data-catalog-id]').first().waitFor();
  assert.equal(await picker.locator('[data-cad-suggestion]').count(),0);
  await p.evaluate(()=>{scope='owner';refresh();});
  await btn(p,'templates').click();
  const suggestion=picker.locator('[data-cad-suggestion="part/'+id+'"]');await suggestion.click();
  assert.equal(await picker.locator('[data-cad-action=catalogInsert]').isVisible(),true);
  await picker.locator('[data-cad-action=catalogBack]').click();
  await picker.getByRole('button',{name:'Clear usage history'}).click();
  assert.equal(await picker.locator('[data-cad-suggestion]').count(),0);
  assert.equal(await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('mark.cad.template-usage')).length),0);
});
test('mobile furniture picker and edited models draw their own geometry in the current language',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar'});
  await btn(p,'templates').click();
  const picker=p.locator('dialog.cad-catalog-picker[open]');
  const reference=picker.locator('[data-furniture-preview] canvas[data-rendered-parts]');
  await p.waitForFunction(()=>document.querySelectorAll('.cad-catalog-picker canvas[data-rendered-parts]').length===4);
  const pixels=await reference.evaluateAll(list=>list.map(c=>c.toDataURL()));
  assert.equal(new Set(pixels).size,4);
  await picker.locator('[data-cad-action=coffeeTable]').click();
  const table=p.locator('dialog[open] [data-furniture-preview=coffeeTable]'),photo=table.locator('canvas[data-rendered-parts]');
  await photo.waitFor();
  const initial=await photo.evaluate(canvas=>canvas.toDataURL());
  await p.locator('dialog[open] [data-cad-field=sofaWidth]').fill('1520');
  await p.waitForFunction(before=>document.querySelector('dialog[open] [data-furniture-preview=coffeeTable] canvas').toDataURL()!==before,initial);
  await p.keyboard.press('Escape');
  await p.evaluate(()=>space.updateLanguage('en'));
  await btn(p,'templates').click();await p.locator('dialog[open] [data-cad-action=sofaAssembly]').click();
  await chooseSeatingFamily(p,'bergere');
  const chair=p.locator('dialog[open] [data-furniture-preview=bergere]');
  await chair.locator('canvas[data-rendered-parts]').waitFor({state:'attached'});
  assert.equal(await chair.locator('figcaption').textContent(),'Preview of current dimensions');
  const one=await chair.locator('canvas').evaluate(c=>c.toDataURL());
  await chooseSeatingFamily(p,'sofaAssembly');
  const sofa=p.locator('dialog[open] [data-furniture-preview=sofaAssembly] canvas[data-rendered-parts]');
  await sofa.waitFor({state:'attached'});
  assert.notEqual(await sofa.evaluate(c=>c.toDataURL()),one);
});
test('assembly video edits the current model order and exports a decodable progressive model',async t=>{
  const p=await fixture(t,{width:390,height:844});
  await p.route('**/cad-assembly-video.mjs*',r=>r.fulfill({path:path.join(root,'cad-assembly-video.mjs'),contentType:'text/javascript'}));
  for(const file of ['cad-assembly-voice.mjs','cad-sofa-production-guide.mjs','cad-export-language.mjs'])
    await p.route('**/'+file+'*',r=>r.fulfill({path:path.join(root,file),contentType:'text/javascript'}));
  await p.route('**/assets/country-flags/*.svg',r=>r.fulfill({path:path.join(root,new URL(r.request().url()).pathname.slice(1)),contentType:'image/svg+xml'}));
  await btn(p,'panel').first().click();await btn(p,'circle').first().click();await chooseView(p,'photo3d');
  await p.locator('[data-cad-action=assemblyVideo]').click();
  const dialog=p.locator('dialog.mark-assembly-video[open]'),steps=dialog.locator('[data-assembly-step]');
  await steps.waitFor();assert.equal(await steps.locator('option').count(),2);
  await steps.selectOption('1');await dialog.getByRole('button',{name:'Up',exact:true}).click();
  await dialog.locator('[data-assembly-caption]').fill('Fit circle');assert.match(await steps.locator('option').first().textContent(),/Fit circle/);
  const exportButton=dialog.getByRole('button',{name:/Export video/});
  if(!await p.evaluate(()=>typeof MediaRecorder!=='undefined'&&!!HTMLCanvasElement.prototype.captureStream)){
    assert.equal(await exportButton.isDisabled(),true);
    assert.match(await dialog.getByRole('status').innerText(),/recording is unavailable/i);
    return;
  }
  const locale=dialog.locator('[data-assembly-language]'),mode=dialog.locator('[data-assembly-voice]');
  assert.deepEqual(await locale.locator('option').evaluateAll(opts=>opts.map(o=>o.value)),['ar','en','tr','fr','ru']);
  await dialog.getByRole('radio',{name:'Türkçe'}).check();assert.notEqual(await dialog.locator('[data-assembly-caption]').inputValue(),'Fit circle');
  await dialog.getByRole('radio',{name:'English'}).check();assert.equal(await dialog.locator('[data-assembly-caption]').inputValue(),'Fit circle');
  await mode.selectOption('file');await exportButton.click();
  await dialog.getByRole('status').filter({hasText:'The selected narration could not load'}).waitFor();
  const sampleRate=16000,seconds=3,wav=Buffer.alloc(44+sampleRate*seconds*2);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(sampleRate,24);wav.writeUInt32LE(sampleRate*2,28);
  wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
  for(let i=0;i<sampleRate*seconds;i++)wav.writeInt16LE(Math.round(Math.sin(2*Math.PI*330*i/sampleRate)*12000),44+2*i);
  await dialog.locator('[data-assembly-audio]').setInputFiles({name:'narration.wav',mimeType:'audio/wav',buffer:wav});
  await p.evaluate(()=>{
    Object.defineProperty(navigator,'canShare',{configurable:true,value:({files})=>files.length===1&&files[0] instanceof File});
    Object.defineProperty(navigator,'share',{configurable:true,value:async({files})=>{
      const file=files[0];window.sharedVideo={name:file.name,type:file.type,bytes:[...new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))]};
    }});
  });
  const [download]=await Promise.all([p.waitForEvent('download',{timeout:35000}),exportButton.click()]);
  assert.match(download.suggestedFilename(),/-assembly\.(mp4|webm)$/);
  const bytes=await require('node:fs/promises').readFile(await download.path());assert.ok(bytes.length>2048);
  await dialog.getByRole('button',{name:'Share video…'}).click();await p.waitForFunction(()=>!!window.sharedVideo);
  const sent=await p.evaluate(()=>window.sharedVideo);assert.equal(sent.name,download.suggestedFilename());
  assert.deepEqual(sent.bytes,[...require('node:crypto').createHash('sha256').update(bytes).digest()]);
  assert.ok(await dialog.locator('video[controls]').isVisible());
  const decoded=await p.evaluate(async({data,type})=>{
    const video=document.createElement('video');video.muted=true;
    video.src=URL.createObjectURL(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type}));
    try{
      await video.play();const canvas=document.createElement('canvas');canvas.width=96;canvas.height=42;
      const ctx=canvas.getContext('2d');
      function sample(){ctx.drawImage(video,0,0,video.videoWidth,video.videoHeight*.82,0,0,96,42);return canvas.toDataURL();}
      const first=sample();await new Promise(resolve=>video.onended=resolve);
      const context=new AudioContext();
      try{
        const sound=await context.decodeAudioData(await (await fetch(video.src)).arrayBuffer());
        const channel=sound.getChannelData(0);let energy=0;for(let i=0;i<channel.length;i+=32)energy+=channel[i]**2;
        return [video.videoWidth,video.videoHeight,video.currentTime,first!==sample(),Math.sqrt(energy*32/channel.length)];
      }finally{await context.close();}
    }finally{URL.revokeObjectURL(video.src);}
  },{data:bytes.toString('base64'),type:download.suggestedFilename().endsWith('.mp4')?'video/mp4':'video/webm'});
  assert.deepEqual(decoded.slice(0,2),[1920,1080]);assert.ok(decoded[2]>=3);assert.equal(decoded[3],true);assert.ok(decoded[4]>.05,'Encoded audio must be audible');
});
test('smart design reviews a spoken or typed furniture request before inserting a measured model',async t=>{
  const page=await fixture(t,{canvasRoute:true,drawerOpen:false,width:390,height:844,language:'ar'});
  await page.evaluate(()=>{
    Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:undefined});
    Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,value:undefined});
    window.spoken=[];
    window.WFProgramSpeech={speak(...args){window.spoken.push(args.length);return true;}};
  });
  for(const [phrase,expected] of [['درسوار جوزي بطول 140 سم وارتفاع 90 سم','entryConsole'],['مرآة مستقلة','wallMirror']]){
    const drawer=await openCanvasTools(page,'draw');
    await drawer.locator('[data-cad-action=designCommand]').click();
    const command=page.locator('dialog.cad-design-dialog[open]');
    const mic=command.locator('[data-cad-action=dictateDesign]');
    assert.ok(await mic.isVisible());assert.ok(await mic.isDisabled());
    await command.locator('[data-cad-field=designRequest]').fill(phrase);
    const speechCount=await page.evaluate(()=>spoken.length);
    await command.locator('[data-cad-action=designPreview]').tap();
    const result=command.locator('.cad-sheet-controls button');
    await result.first().waitFor();assert.equal(await result.count(),1);
    assert.equal(await page.evaluate(()=>spoken.length),speechCount);
    await command.locator('[data-cad-action=listenDesign]').tap();
    assert.equal(await page.evaluate(()=>spoken.length),speechCount+1);
    await result.tap();
    const editor=page.locator('dialog.cad-sheet-dialog[open]');
    assert.equal(await editor.locator('[data-cad-field=width]').inputValue(),expected==='entryConsole'?'1400':'960');
    if(expected==='entryConsole')assert.equal(await editor.locator('[data-cad-field=height]').inputValue(),'900');
    assert.equal(await page.locator('.cad-board [data-cad-shape]').count(),0);
    if(expected==='wallMirror'){
      await editor.locator('[data-cad-action=apply]').tap();
      await page.locator('.cad-board [data-cad-shape]').first().waitFor();
    }else await editor.locator('[data-cad-action=cancel]').tap();
  }
});

test('CAD dictation keeps out-of-domain requests in a draft and previews an allowed sofa set',async t=>{
  const p=await fixture(t,{canvasRoute:true,drawerOpen:false,width:390,height:844,language:'ar'});
  await p.evaluate(()=>{window.SpeechRecognition=class {
    start(){window.dictationLanguage=this.lang;this.onresult({results:[[{transcript:window.testPhrase}]]});this.onend();}
    stop(){this.onend();}abort(){}
  };window.testPhrase='كيف الطقس اليوم';});
  await btn(p,'designCommand').click();
  await btn(p,'dictateDesign').click();
  assert.equal(await p.evaluate(()=>dictationLanguage),'ar-SY');
  await btn(p,'designPreview').click();
  await p.waitForFunction(()=>document.querySelector('dialog[open] output')?.textContent.includes('الكتالوج'));
  await p.evaluate(()=>{window.testPhrase='طقم كنب ٤+٣+٢+١';});
  await btn(p,'dictateDesign').click();await btn(p,'designPreview').click();
  await p.locator('dialog[open]').getByRole('button',{name:/4 \+ 3/}).waitFor();
  assert.equal(await p.locator('dialog[open] [data-cad-field=setPreset]').count(),0);
});
test('each category opens its room model and measured editors only preview valid current geometry',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await serveArc01(page);
  for(const name of ['mark-designer/web/room-ar.html','mark-designer/web/room-ar.js','mark-designer/web/orbit.js']){
    await page.route('**/'+name+'*',r=>r.fulfill({path:path.join(root,name),contentType:name.endsWith('.html')?'text/html':'text/javascript'}));
  }
  await page.addStyleTag({url:'https://cad.invalid/ui-identity.css'});
  const section=page.locator('section.cad-category-page:not([hidden])');
  const viewer=page.locator('dialog.cad-room-viewer[open]');
  let verifyViewerTheme=true;
  async function readModel(button,catalog=false){
    await button.tap();
    await viewer.frameLocator('iframe').locator('#tools:not([hidden])').waitFor();
    if(verifyViewerTheme&&!catalog){
      verifyViewerTheme=false;
      const paint=()=>viewer.locator('.cad-room-toolbar').evaluate(n=>[getComputedStyle(n).color,getComputedStyle(n).backgroundColor]);
      const day=await paint();
      await page.evaluate(()=>document.documentElement.dataset.theme='dark');
      assert.notDeepEqual(await paint(),day);
      assert.ok((await viewer.evaluate(n=>getComputedStyle(n).colorScheme)).includes('dark'));
      await page.evaluate(()=>document.documentElement.dataset.theme='light');
      assert.deepEqual(await paint(),day);
    }
    const src=new URL(await viewer.locator('iframe').getAttribute('src'));
    assert.equal(src.origin,new URL(page.url()).origin);
    assert.equal(src.pathname,'/mark-designer/web/model-preview.html');assert.equal(src.searchParams.get(catalog?'example':'source'),catalog?'arc01':'cad');
    const scene=await viewer.frameLocator('iframe').locator('#stage model-viewer').evaluate(async el=>{
      const bytes=await (await fetch(el.src)).arrayBuffer();
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
    });
    await viewer.locator('[data-cad-action=closeToolPanel]').tap();await viewer.waitFor({state:'hidden'});
    return scene;
  }
  const ids=['sofa','bedroom','chairs','coffee-table','dresser','tv-stand'],models=new Set();
  for(const id of ids){
    if(id==='sofa')await openSofaTemplates(page);
    else await page.locator('.cad-category-card[data-cad-category="'+id+'"]').tap();
    if(id==='sofa'){
      const room=section.locator('[data-cad-action=sofaRoom]'),hero=section.locator('[data-sofa-model]');
      await hero.locator('img').evaluate(img=>img.decode());
      if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'sofa-catalog-arc.png')});
      const arcScene=await readModel(room,true);models.add(JSON.stringify(arcScene));
      await section.locator('[data-sofa-browse=next]').tap();assert.equal(await hero.getAttribute('data-sofa-model'),'madar');
      await hero.locator('img').evaluate(img=>img.decode());
      if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'sofa-catalog-madar.png')});
      assert.notDeepEqual(await readModel(room),arcScene);
      await section.locator('[data-sofa-browse=prev]').tap();assert.equal(await hero.getAttribute('data-sofa-model'),'arc01');
      await section.locator('[data-cad-action=categoryBack]').tap();continue;
    }
    if(id==='bedroom'){await section.locator('[data-showroom-design=custom]').tap();await section.locator('[data-wardrobe-tab=review]').tap();}
    const room=id==='bedroom'?section.locator('[data-wardrobe-studio] [data-cad-action=categoryRoomAR]'):section.getByRole('button',{name:'جرّب نموذجًا في غرفتك',exact:true});
    assert.equal(await room.getAttribute('data-cad-action'),'categoryRoomAR');
    models.add(JSON.stringify(await readModel(room)));
    if(id==='bedroom')await leaveWardrobe(page);
    else await section.locator('[data-cad-action=categoryBack]').tap();
  }
  assert.equal(models.size,ids.length);
  await page.locator('.cad-category-card[data-cad-category=dresser]').tap();
  for(const [key,dimensions] of [['entryConsole',{width:1475,depth:360,height:900}],['wallMirror',{width:775,mirrorHeight:1050}]]){
    await section.locator('[data-cad-action='+key+']').tap();
    const editor=page.locator('dialog.cad-sheet-dialog[open]');
    const width=editor.locator('[data-cad-field=width]'),room=editor.locator('[data-cad-action=roomAR]');
    await width.fill('0');assert.ok(await room.isDisabled());
    await width.fill(String(dimensions.width));assert.ok(await room.isEnabled());
    const actual=await readModel(room);
    const expected=await page.evaluate(async({key,dimensions})=>{
      const module=await import('/cad-assembly-glb.mjs?v=511');
      const parts=WFCadCore.template(key,k=>WFCadCopy.ar[k]||k,dimensions);
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',module.makeCadAssemblyGlb(parts,WFCadCore))));
    },{key,dimensions});
    assert.deepEqual(actual,expected);
    assert.equal(await page.locator('.cad-board [data-cad-shape]').count(),0);
    await editor.locator('[data-cad-action=cancel]').tap();
  }
});

test('owner downloads the furnished CAD showroom at its exact size; Android uses the main frame and guests have no room export',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar'});
  await btn(p,'panel').first().click();await chooseView(p,'photo3d');await btn(p,'roomAR').click();
  const frame=p.frameLocator('.cad-room-viewer iframe');
  await frame.locator('#tools:not([hidden])').waitFor();
  await frame.locator('#scene-options summary').click();
  await frame.locator('#showroom').selectOption('nordic');
  const download=frame.locator('#showroom-download:visible');
  await download.waitFor({timeout:45000});
  const room=await frame.locator('#showroom-stage model-viewer').evaluate(async el=>{
    const bytes=await (await fetch(el.src)).arrayBuffer();
    return {size:bytes.byteLength,hash:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)))};
  });
  const digits=await download.evaluate((b,size)=>b.textContent.includes(new Intl.NumberFormat(document.documentElement.lang).format(size)),room.size);
  assert.equal(digits,true);
  const [file]=await Promise.all([p.waitForEvent('download'),download.tap()]);
  assert.equal(file.suggestedFilename(),'Mark-nordic.glb');
  const hash=require('node:crypto').createHash('sha256').update(await require('node:fs/promises').readFile(await file.path())).digest();
  assert.deepEqual([...hash],room.hash);
  await p.evaluate(()=>{window.MarkModelFiles={postMessage(message){
    const request=JSON.parse(message);window.savedRoom={name:request.name,size:atob(request.bytes).length};
    this.onmessage({data:JSON.stringify({requestId:request.requestId,ok:true,path:'Download/Mark Robot/Models/Mark Showrooms/'+request.name})});
  }};});
  await download.tap();await frame.locator('#showroom-actions output').filter({hasText:'Download/Mark Robot'}).waitFor();
  assert.deepEqual(await p.evaluate(()=>window.savedRoom),{name:'Mark-nordic.glb',size:room.size});
  await p.goto('https://cad.invalid/mark-designer/web/model-preview.html?source=cad&mode=room&guest=1&show=export');
  await p.locator('#showroom-dialog').waitFor({state:'attached'});
  await p.evaluate(()=>document.dispatchEvent(new CustomEvent('mark-showroom-ready',{detail:{blob:new Blob(['guest']),name:'guest.glb'}})));
  assert.equal(await p.locator('#showroom-download').count(),0);
});
test('room viewer keeps the model visible on unsupported devices and offers a deliberate tracked browser handoff',async t=>{
  const p=await fixture(t,{width:390,height:844});
  for(const name of ['cad-room-ar.mjs','mark-designer/web/room-ar.html','mark-designer/web/room-ar.js','mark-designer/web/orbit.js']){
    await p.route('**/'+name+'*',r=>r.fulfill({path:path.join(root,name),contentType:name.endsWith('.html')?'text/html':'text/javascript'}));
  }
  await p.evaluate(()=>{window.externalRoomCalls=[];window.MarkDeviceFiles={postMessage:s=>externalRoomCalls.push(s)};});
  await btn(p,'panel').first().click();await chooseView(p,'photo3d');await btn(p,'roomAR').click();
  const viewer=p.frameLocator('.cad-room-viewer iframe');
  await viewer.locator('#tools:not([hidden])').waitFor();
  assert.equal(await viewer.locator('#camera-fallback').count(),1);
  assert.deepEqual(await p.evaluate(()=>externalRoomCalls),[]);assert.equal(p.context().pages().length,1);
  const tracked=p.locator('[data-cad-action=roomTrackedBrowser]');
  await tracked.evaluate(button=>button.click());
  assert.equal(await p.evaluate(()=>externalRoomCalls.length),0);
  await tracked.tap();
  const handoff=await p.evaluate(()=>JSON.parse(externalRoomCalls[0]));
  assert.equal(handoff.action,'roomAR');
  const url=new URL(handoff.url);
  assert.equal(url.origin,new URL(p.url()).origin);assert.equal(url.pathname,'/mark-designer/web/room-ar.html');
  assert.equal(url.search,'');assert.match(url.hash,/^#model=[A-Za-z0-9_-]+$/);
  const model=await viewer.locator('#stage model-viewer').evaluate(el=>[el.loaded,el.getDimensions().x]);
  assert.equal(model[0],true);assert.ok(model[1]>0);

  await p.locator('.cad-room-viewer [data-cad-action=closeToolPanel]').click();await p.locator('.cad-room-viewer').waitFor({state:'detached'});
});

test('measurement and view controls form distinct tool families with localized accessible names',async t=>{
  for(const [width,height,language] of [[390,844,'ar'],[844,390,'tr']]){
    const p=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false});
    const drawer=p.locator('.cad-command-drawer');
    await drawer.locator(':scope > summary').tap();
    await drawer.locator('[data-cad-stage=measure]').tap();
    assert.equal(await drawer.locator('[data-cad-action=ruler]').isVisible(),true);
    assert.equal(await drawer.locator('[data-cad-field=dragIncrement]').isVisible(),true);
    assert.equal(await drawer.locator('[data-cad-action=pan]').isVisible(),false);
    await drawer.locator('[data-cad-stage=view]').tap();
    assert.equal(await drawer.locator('[data-cad-action=ruler]').isVisible(),false);
    for(const key of ['pan','select','scroll','zoomIn','zoomOut','fit']){
      const action=drawer.locator('[data-cad-action='+key+']');
      assert.ok(await action.isVisible());
      assert.ok(await action.getAttribute('aria-label'));
    }
  }
});

async function serveArc01(p){
  for(const file of ['cad-arc01.mjs','cad-arc01-project.mjs','cad-arc01-sizes.mjs','cad-arc01-editor-i18n.mjs','cad-arc01-route-i18n.mjs','modules/cad/arc-fabric-assignments.mjs','modules/cad/arc-foam-schedule.mjs','modules/cad/arc-throw-pillows.mjs','modules/cad/foam-picker.mjs']){
    await p.route('https://cad.invalid/'+file+'*',route=>route.fulfill({path:path.join(root,file),contentType:'text/javascript'}));
  }
  await p.route('https://cad.invalid/modules/cad/sofa-*.mjs*',route=>route.fulfill({path:path.join(root,new URL(route.request().url()).pathname.slice(1)),contentType:'text/javascript'}));
  await p.route('**/model-viewer-4.4.0/model-viewer.min.js',route=>route.fulfill({path:path.join(root,'mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js'),contentType:'text/javascript'}));
  await p.route('https://cad.invalid/workshop-models/MUATAZ-ARC-01/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    return route.fulfill({path:path.join(root,name)});
  });
}
async function visibleArcParts(viewer){
  return viewer.evaluate(async el=>{
    const bytes=await (await fetch(el.src)).arrayBuffer();
    const length=new DataView(bytes).getUint32(12,true);
    const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length)));
    return gltf.scenes[gltf.scene].nodes.map(i=>gltf.nodes[i].name).sort();
  });
}
test('ARC-01 opens from the phone seating editor and returns to the same draft',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true});
  await serveArc01(p);
  await openAllTemplates(p);
  await btn(p,'sofaAssembly').click();
  await chooseSeatingPage(p,'dimensions');
  const original=p.locator('dialog[open]:has([data-seating-family])');
  const width=original.locator('[data-cad-field=sofaWidth]');
  await width.fill('2370');
  const picker=original.locator('[data-seating-family]');
  await picker.selectOption('arc01');
  const arc=p.locator('section[data-arc-workspace]');
  const dimension=arc.locator('[data-arc-dimension=width]');
  await dimension.waitFor({timeout:45000});
  assert.equal(await dimension.inputValue(),'2700');
  assert.equal(await p.locator('dialog:modal').count(),0);
  assert.equal(await original.count(),0);
  await dimension.fill('2750');
  await arc.locator('[data-arc-back]').click();
  const prompt=arc.locator('[data-arc-exit]');
  await prompt.locator('[data-arc-exit-action=stay]').click();
  assert.equal(await dimension.inputValue(),'2750');
  await dimension.press('Escape');
  await prompt.locator('[data-arc-exit-action=discard]').click();
  await arc.waitFor({state:'hidden'});
  assert.equal(await width.inputValue(),'2370');
  assert.equal(await picker.inputValue(),'sofaAssembly');
  assert.equal(await picker.evaluate(el=>el===document.activeElement),true);
});
test('wow sofa saves and reopens the ordered foam recipe for its selected ARC foam part',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await serveArc01(p);
  await openSofaTemplates(p);await btn(p,'arc01Model').tap();
  const arc=p.locator('[data-arc-workspace]'),parts=arc.locator('[data-arc-part]');
  await parts.waitFor({timeout:45000});
  const stage=id=>arc.locator('[data-arc-stage="'+id+'"]');
  const recipe=arc.locator('.cad-arc-foam'),rows=recipe.locator('fieldset');
  async function selectFoam(){
    await stage('04_foam').click();await parts.selectOption('F01L');
    if(!await recipe.evaluate(r=>r.open))await recipe.locator(':scope > summary').click();
  }
  await selectFoam();
  await recipe.getByRole('button',{name:'Add layer'}).click();
  await recipe.getByRole('button',{name:'Add layer'}).click();
  await rows.nth(0).locator('.cad-foam-picker summary').click();
  await rows.nth(0).locator('[data-foam-kind=VISCO]').click();
  await rows.nth(0).getByLabel('Thickness (mm)').fill('21.5');
  await rows.nth(1).getByLabel('Foam type').fill('Supplier HR-41');
  await rows.nth(1).getByLabel('Thickness (mm)').fill('42');
  await rows.nth(1).getByRole('button',{name:'Move toward base'}).click();
  assert.match(await recipe.locator('output').innerText(),/63.5 mm/);
  await stage('01_wood_parts').click();
  assert.equal(await recipe.isHidden(),true);
  await selectFoam();
  assert.equal(await rows.first().getByLabel('Foam type').inputValue(),'Supplier HR-41');
  const [download]=await Promise.all([p.waitForEvent('download'),arc.locator('[data-arc-save]').click()]);
  const raw=await require('node:fs/promises').readFile(await download.path());
  assert.deepEqual(JSON.parse(raw).foamRecipes.F01L,[{material:'Supplier HR-41',mm:42},{material:'VISCO',mm:21.5}]);
  await arc.locator('[data-arc-back]').click();await arc.waitFor({state:'hidden'});
  await p.locator('[data-file=project]').setInputFiles({name:'foam.markcad.json',mimeType:'application/json',buffer:raw});
  await parts.waitFor({timeout:45000});await selectFoam();
  assert.equal(await rows.count(),2);
  assert.equal(await rows.nth(1).getByLabel('Thickness (mm)').inputValue(),'21.5');
  assert.match(await rows.nth(1).locator('.cad-foam-picker summary').innerText(),/Memory foam/);
  assert.match(await recipe.locator('output').innerText(),/63.5 mm/);
});
test('ARC-01 keeps invalid drafts open and saves the corrected project before exiting',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await serveArc01(p);
  await openSofaTemplates(p);
  await btn(p,'arc01Model').tap();
  const arc=p.locator('[data-arc-workspace]'),width=arc.locator('[data-arc-dimension=width]');
  await width.waitFor({timeout:45000});await width.fill('1');await arc.locator('[data-arc-back]').tap();
  const prompt=arc.locator('[data-arc-exit]');
  async function assertCentered(){
    const view=p.viewportSize();
    // Resizing the page can finish before visualViewport delivers its resize to the dialog.
    await p.waitForFunction(({width,height})=>{
      const dialog=document.querySelector('[data-arc-exit][open]');
      return dialog&&visualViewport.width===width&&visualViewport.height===height&&
        parseFloat(dialog.style.getPropertyValue('--arc-visible-width'))===width&&
        parseFloat(dialog.style.getPropertyValue('--arc-visible-height'))===height;
    },view,{polling:'raf',timeout:5000});
    const box=await prompt.boundingBox();
    assert(box.width>0&&box.width<=view.width&&box.height>0&&box.height<=view.height,JSON.stringify({box,view}));
    assert(Math.abs(box.x+box.width/2-view.width/2)<2&&Math.abs(box.y+box.height/2-view.height/2)<2,JSON.stringify({box,view}));
    assert.equal(await prompt.locator('button').count(),3);
    for(const action of await prompt.locator('button').all()){
      const b=await action.boundingBox();assert(b.height>=44&&b.y>=0&&b.y+b.height<=view.height);
      assert.equal(await action.locator('svg[aria-hidden=true]').count(),1);
    }
  }
  await assertCentered();assert.equal(await prompt.locator('[data-arc-exit-action=stay]').evaluate(n=>n===document.activeElement),true);
  await p.setViewportSize({width:844,height:390});await assertCentered();
  await p.setViewportSize({width:390,height:320});await assertCentered();
  await p.setViewportSize({width:390,height:844});await assertCentered();
  await prompt.locator('button').first().tap();
  assert.ok(await prompt.isVisible());assert.ok(await prompt.locator('[role=status]').textContent());
  await prompt.locator('button').last().tap();await width.fill('2750');await arc.locator('[data-arc-back]').tap();
  const [download]=await Promise.all([p.waitForEvent('download'),prompt.locator('button').first().tap()]);
  const file=JSON.parse(await require('node:fs/promises').readFile(await download.path(),'utf8'));
  assert.equal(file.dimensions[0],2750);await arc.waitFor({state:'hidden'});
});
test('ARC-01 retries the model and keeps the stage chosen during a failed load',async t=>{
  const p=await fixture(t,{width:1024,height:768,language:'ar',canvasRoute:true,drawerOpen:false});
  await serveArc01(p);
  let requests=0;
  await p.route('**/muataz-arc-01-project.glb',r=>++requests===1?r.fulfill({status:503}):r.fallback());
  await openSofaTemplates(p);
  await btn(p,'arc01Model').tap();
  const dialog=p.locator('section[data-arc-workspace]');
  const retry=dialog.getByRole('button',{name:'إعادة تحميل المجسّم'});
  await retry.waitFor();
  await dialog.locator('button[data-arc-stage="04_foam"]').tap();
  await retry.tap();
  const editor=dialog.locator('[data-arc-editor]');
  const viewer=editor.locator('model-viewer');
  await viewer.waitFor({timeout:45000});
  assert.equal(requests,2);
  assert.equal(await editor.count(),1);
  assert.equal(await retry.isHidden(),true);
  const ids=await visibleArcParts(viewer);
  assert.ok(ids.includes('F01L'));
  assert.ok(!ids.includes('W01'));
});
test('ARC-01 presents the actual package stages and workshop checks on the phone layout',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await serveArc01(p);
  await openSofaTemplates(p);
  await btn(p,'arc01Model').tap();
  const dialog=p.locator('section[data-arc-workspace]');
  await dialog.waitFor();
  assert.equal(await p.locator('dialog:modal').count(),0);
  assert.equal(await p.locator('.cad-category-page:visible').count(),0);
  assert.match(await dialog.innerText(),/2700 × 1020 × 780 mm/);
  const picker=dialog.locator('button[data-arc-stage]');
  const editor=dialog.locator('[data-arc-editor]');
  const viewer3d=editor.locator('model-viewer');
  await viewer3d.waitFor({timeout:45000});
  const arcTools=editor.locator('.cad-arc-tool-pane'),topBox=await viewer3d.boundingBox();
  const paneBox=await arcTools.boundingBox();
  assert.ok(paneBox.y+paneBox.height>=820&&paneBox.y+paneBox.height<=844,JSON.stringify(paneBox));
  await arcTools.evaluate(el=>{el.scrollTop=el.scrollHeight;});
  assert.ok(await arcTools.evaluate(el=>el.scrollTop>150));assert.deepEqual(await viewer3d.boundingBox(),topBox);
  await arcTools.evaluate(el=>{el.scrollTop=0;});
  const manifest=require('../workshop-models/MUATAZ-ARC-01/data/manifest.json');
  const routeSpec=require('../workshop-models/MUATAZ-ARC-01/data/manufacturing_route.json');
  assert.equal(await picker.count(),manifest.stages.length);
  const stageButton=id=>dialog.locator('button[data-arc-stage="'+id+'"]');
  for(const stage of manifest.stages){
    await stageButton(stage.id).tap();
    assert.equal(await stageButton(stage.id).getAttribute('aria-pressed'),'true');
    assert.equal(await dialog.locator('button[data-arc-stage][aria-pressed=true]').count(),1);
    const ids=manifest.parts.filter(piece=>stage.visible_groups.includes(piece.group)).map(piece=>piece.part_id).sort();
    assert.deepEqual(await editor.locator('[data-arc-part] option').evaluateAll(nodes=>nodes.map(n=>n.value).sort()),ids);
    assert.deepEqual(await visibleArcParts(viewer3d),ids,stage.id);
  }
  await stageButton('01_wood_parts').tap();
  const rail=editor.locator('.cad-arc-view-rail'),modelField=editor.locator('.cad-arc-model-field');
  const srcBefore=await viewer3d.evaluate(n=>n.src);
  async function assertRailOutsideModel(){
    const v=await viewer3d.boundingBox(),r=await rail.boundingBox();
    assert(v&&r&&r.y>=v.y+v.height-1&&v.height>65,JSON.stringify({v,r}));
    assert(r.x>=v.x-1&&r.x+r.width<=v.x+v.width+1);
  }
  await assertRailOutsideModel();
  await rail.locator('[data-arc-view=in]').tap();await rail.locator('[data-arc-view=fit]').tap();
  await modelField.evaluate(n=>{n.requestFullscreen=()=>Promise.reject(new Error('Page mode'));});
  await rail.locator('[data-arc-view=fullscreen]').tap();
  await p.waitForFunction(()=>document.querySelector('.cad-arc-model-field')?.hasAttribute('data-arc-expanded'));
  assert.equal(await rail.isVisible(),false);
  assert.ok((await viewer3d.boundingBox()).height>=842);
  await viewer3d.tap();await assertRailOutsideModel();
  await rail.locator('[data-arc-view=fullscreen]').tap();
  assert.equal(await modelField.getAttribute('data-arc-expanded'),null);
  assert.equal(await viewer3d.evaluate(n=>n.src),srcBefore);
  await p.setViewportSize({width:844,height:390});await assertRailOutsideModel();
  await p.setViewportSize({width:390,height:844});
  const spacing=editor.locator('.cad-arc-explode'),slider=spacing.locator('[data-arc-explode]');
  await spacing.locator('summary').tap();await assertRailOutsideModel();await slider.fill('75');
  await p.waitForFunction(()=>document.querySelector('.cad-arc-explode output')?.textContent===new Intl.NumberFormat('ar',{style:'percent'}).format(.75));
  const offsets=await viewer3d.evaluate(view=>{
    const scene=view[Object.getOwnPropertySymbols(view).find(key=>key.description==='scene')];
    let moved=false,restored=true;
    scene.model.traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      const baseline=mesh.matrixWorld.clone();mesh.onBeforeRender();
      moved ||= !baseline.equals(mesh.matrixWorld);mesh.onAfterRender();
      restored &&= baseline.equals(mesh.matrixWorld);
    });
    return {moved,restored,src:view.src,dimensions:view.getDimensions()};
  });
  assert.equal(offsets.moved,true);assert.equal(offsets.restored,true);
  await slider.fill('0');
  await p.waitForFunction(()=>document.querySelector('.cad-arc-explode output')?.textContent===new Intl.NumberFormat('ar',{style:'percent'}).format(0));
  assert.equal(await viewer3d.evaluate(v=>v.src),offsets.src);
  assert.deepEqual(await viewer3d.evaluate(v=>v.getDimensions()),offsets.dimensions);
  await slider.fill('50');
  await stageButton('04_foam').tap();assert.equal(await slider.inputValue(),'0');
  await stageButton('01_wood_parts').tap();
  const isolate=editor.locator('[data-arc-isolate]');
  await editor.locator('[data-arc-part]').selectOption('W01');
  await isolate.tap();
  assert.deepEqual(await visibleArcParts(viewer3d),['W01']);
  assert.equal(await spacing.isHidden(),true);
  const studio=p.locator('dialog[data-cad-model-studio][open]');
  await editor.locator('[data-arc-studio]').tap();
  const stageViewer=studio.frameLocator('iframe');
  await stageViewer.locator('#tools:not([hidden])').waitFor({timeout:45000});
  assert.deepEqual(await visibleArcParts(stageViewer.locator('#stage model-viewer')),['W01']);
  await studio.locator('.cad-room-toolbar button').first().tap();
  await isolate.tap();
  assert.equal(await dialog.locator('[data-arc-original-dxf] a[download][href$=".dxf"]').count(),3);
  assert.equal(await dialog.locator('.cad-arc-support a[download][href$=".dxf"]').count(),3);
  const route=dialog.locator('[data-arc-route] > details');
  await route.locator(':scope > summary').tap();
  const scoped=routeSpec.operations.filter(op=>op.related_stage_ids.includes('01_wood_parts'));
  assert.equal(await route.locator('details:visible').count(),scoped.length);
  await dialog.locator('[data-arc-all-operations]').tap();
  assert.equal(await route.locator('details:visible').count(),routeSpec.operations.length);
  await route.locator('summary').filter({hasText:'OP10'}).tap();
  assert.match(await route.locator('details[open]').innerText(),/بعد التنفيذ/);
  const viewer=dialog.locator('a[href$="model-preview.html?example=arc01"]');
  assert.equal(await viewer.count(),1);
  await p.route('**/MUATAZ-ARC-01-complete-package.zip',r=>r.fulfill({status:503}));
  await dialog.locator('[data-arc-download]').tap();
  const download=p.locator('.cad-arc01-download[open]');
  await download.locator('button').filter({hasText:'إعادة المحاولة'}).waitFor();
  assert.equal(await download.locator('progress').getAttribute('max'),'95926744');
  await download.getByRole('button',{name:'إغلاق',exact:true}).tap();
  await download.waitFor({state:'hidden'});
  assert.equal(await p.locator('[data-cad-action=milanoDraft]').count(),0);
  const local=dialog.locator('[data-arc-package]');
  await local.setInputFiles({name:'unrelated.zip',mimeType:'application/zip',buffer:Buffer.from('other package')});
  await dialog.getByText('اختر ملف ZIP الكامل', {exact:false}).waitFor();
  await p.route('**/model-preview.html?example=arc01',route=>route.fulfill({status:200,contentType:'text/html',body:'<title>ARC 01</title>'}));
  await local.setInputFiles(path.join(root,'workshop-models/MUATAZ-ARC-01/MUATAZ-ARC-01-complete-package.zip'));
  assert.equal(await editor.count(),1);
  await editor.locator('[data-arc-dimension=width]').waitFor({timeout:45000});
  assert.equal(await editor.locator('[data-arc-part] option').count(),31);
  await p.waitForFunction(()=>document.querySelector('[data-arc-editor] model-viewer')?.loaded,null,{timeout:45000});
  const before=await editor.locator('model-viewer').evaluate(viewer=>viewer.getDimensions().x);
  const production=editor.locator('details').filter({has:p.locator('[data-arc-production-preview]')});
  await production.locator('summary').click();
  const files=production.locator('[data-arc-production-download]');
  const widths=production.locator('[data-arc-production-width]');
  await widths.selectOption('2675-D1040-H800');
  assert.match(await files.getAttribute('href'),/W2675-D1040-H800[.]zip$/);
  const combinedLink=production.locator('[data-arc-production-preview]');
  assert.match(await combinedLink.getAttribute('href'),/width=2675&depth=1040&height=800$/);
  assert.equal(await editor.locator('[data-arc-dimension=depth]').inputValue(),'1040');
  assert.equal(await editor.locator('[data-arc-dimension=height]').inputValue(),'800');
  await stageButton('06_finished').tap();
  await editor.locator('[data-arc-studio]').tap();
  const exact=new URL(await studio.locator('iframe').getAttribute('src'));
  assert.deepEqual(['example','width','depth','height'].map(k=>exact.searchParams.get(k)),['arc01','2675','1040','800']);
  await stageViewer.locator('#tools:not([hidden])').waitFor({timeout:45000});
  const actualSize=await stageViewer.locator('#stage model-viewer').evaluate(el=>{const {x,y,z}=el.getDimensions();return [x,y,z];});
  for(const [axis,want] of [2.675,.8,1.04].entries())assert.ok(Math.abs(actualSize[axis]-want)<.001);
  await studio.locator('.cad-room-toolbar button').first().tap();
  await stageButton('01_wood_parts').tap();
  await widths.selectOption('2675');
  assert.match(await files.getAttribute('href'),/W2675[.]zip$/);
  const matchingPreview=production.locator('[data-arc-production-preview]');
  assert.match(await matchingPreview.getAttribute('href'),/example=arc01&width=2675$/);
  const report=production.locator('[data-arc-production-report]');
  await report.getByText('116',{exact:true}).waitFor();
  assert.equal(await report.getByText('51',{exact:true}).count(),1);
  await widths.selectOption('2800');
  assert.match(await files.getAttribute('href'),/W2800[.]zip$/);
  await editor.locator('model-viewer').scrollIntoViewIfNeeded();
  await p.waitForFunction(before=>document.querySelector('[data-arc-editor] model-viewer').getDimensions().x>before,before,{timeout:15000});
  await editor.locator('[data-arc-dimension=height]').fill('800');
  assert.equal(await files.isHidden(),true);
  assert.equal(await report.isHidden(),true);
  assert.equal(await matchingPreview.isHidden(),true);
  const [requestFile]=await Promise.all([p.waitForEvent('download'),production.locator('[data-arc-production-request]').click()]);
  const request=JSON.parse(await require('node:fs/promises').readFile(await requestFile.path(),'utf8'));
  assert.deepEqual(request,{format:'markcad-arc01-production-request',source:'P01',units:'mm',width:2800,depth:1020,height:800});
  assert.match(await production.locator('ul').innerText(),/الارتفاع المحدد غير مفحوص لهذا العرض/);
  await editor.locator('[data-arc-dimension=height]').fill('780');
  assert.equal(await files.isVisible(),true);
  await editor.locator('[data-arc-part]').selectOption('W01');
  await editor.locator('[data-arc-part-size=height]').fill('145');
  await editor.locator('[data-arc-material]').fill('Oak');
  assert.equal(await files.isHidden(),true);
  const [saved]=await Promise.all([p.waitForEvent('download'),editor.locator('[data-arc-save]').click()]);
  const file=JSON.parse(await require('node:fs/promises').readFile(await saved.path(),'utf8'));
  assert.equal(file.format,'markcad-arc01');
  assert.equal(file.dimensions[0],2800);
  assert.equal(file.stage,'01_wood_parts');

  assert.equal(file.edits.W01.material,'Oak');
  assert.equal(file.edits.W01.size[1],145);
  await dialog.locator('header button').click();
  await dialog.waitFor({state:'hidden'});
  await p.locator('[data-file=project]').setInputFiles({name:'arc.markcad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))});
  await editor.locator('[data-arc-dimension=width]').waitFor({timeout:45000});
  assert.equal(await editor.locator('[data-arc-dimension=width]').inputValue(),'2800');
  assert.equal(await stageButton('01_wood_parts').getAttribute('aria-pressed'),'true');
  await editor.locator('[data-arc-part]').selectOption('W01');
  assert.equal(await editor.locator('[data-arc-part-size=height]').inputValue(),'145');
});
test('sofa set presets resize editable unit rows, preserve custom dimensions and insert one matching chair',async t=>{
  const p=await fixture(t,{width:390,height:844});
  await openSeatingFamily(p,'sofaSet');
  const dialog=p.locator('.cad-sofa-set[open]'),preset=dialog.locator('[data-cad-field=setPreset]');
  for(const key of ['221','2211','3311','331','321','3211','1']){
    await preset.selectOption(key);
    assert.equal(await dialog.locator('[data-cad-field=unitName]:visible').count(),key.length);
    assert.equal(await dialog.locator('[data-set-preview] rect').count(),[...key].reduce((n,s)=>n+Number(s),0));
  }
  await dialog.locator('[data-cad-field=unitName]:visible').fill('My armchair');
  await dialog.locator('[data-cad-field=sofaWidth]:visible').fill('950');
  await preset.selectOption('3211');
  await preset.selectOption('1');
  assert.equal(await dialog.locator('[data-cad-field=sofaWidth]:visible').inputValue(),'950');
  await dialog.locator('[data-cad-action=apply]').click();
  await p.locator('.cad-orbit-surface').first().waitFor({state:'attached'});
  const [file]=await Promise.all([p.waitForEvent('download'),btn(p,'save').click()]);
  const data=JSON.parse(await require('node:fs/promises').readFile(await file.path(),'utf8'));
  assert.ok(data.parts.length>1);assert.ok(data.parts.every(part=>part.furnitureUnit.name==='My armchair'&&part.furnitureUnit.seats===1));
});

test('category item back restores filtered result, focus and scroll and clears item-only validation',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  const section=page.locator('.cad-category-page');
  for(const id of ['sofa','chairs','coffee-table','dresser','tv-stand']){
    const card=page.locator('[data-cad-category="'+id+'"].cad-category-card');
    if(id==='sofa')await openSofaTemplates(page);else await card.click();
    if(id==='sofa')await section.locator('button[data-sofa-mode=library]').tap();
    const item=section.locator('[data-catalog-id]').first();await item.waitFor();
    const name=await item.locator('span').textContent();
    const search=section.locator('input[type=search]');await search.fill(name);
    await item.click();const width=section.locator('[data-cad-field=catalog-width]');
    await width.fill('-1');await page.keyboard.press('Escape');
    assert.equal(await search.inputValue(),name);
    assert.equal(await section.locator('.cad-status').textContent(),'');
    assert.equal(await item.evaluate(e=>e===document.activeElement),true);
    await item.click();assert.equal(await width.inputValue(),'-1');
    await section.locator('[data-cad-action=catalogBack]').click();
    await section.locator('[data-cad-action=categoryBack]').click();
    assert.equal(await card.evaluate(e=>e===document.activeElement),true);
  }
});
test('catalog Escape from item returns to filtered list before closing',async t=>{
  const page=await fixture(t);await btn(page,'templates').click();
  const modal=page.locator('.cad-catalog-picker'),item=modal.locator('[data-catalog-id]').first();
  await item.click();await page.keyboard.press('Escape');
  await item.waitFor();assert.ok(await item.evaluate(e=>e===document.activeElement));
  await page.keyboard.press('Escape');await modal.waitFor({state:'hidden'});
});

test('category result scrolling preserves Back and the filter while keeping each field touch sized',async t=>{
  for(const [width,height] of [[390,720],[900,600],[1280,800]]){
    const page=await fixture(t,{width,height,language:'ar',canvasRoute:true,drawerOpen:false});
    await openSofaTemplates(page);
    const category=page.locator('.cad-category-page:not([hidden])');
    const back=category.locator('[data-cad-action=categoryBack]');
    const result=category.locator('.cad-catalog-results');
    await category.locator('button[data-sofa-mode=library]').tap();
    await category.locator('[data-catalog-id]').first().waitFor();
    const y=(await back.boundingBox()).y;
    await result.evaluate(e=>{e.scrollTop=e.scrollHeight;});
    assert.equal((await back.boundingBox()).y,y);
    assert.ok(await category.locator('.cad-catalog-selectors :is(input,select):visible').evaluateAll(els=>els.length>0&&els.every(e=>e.getBoundingClientRect().height>=44)));
    assert.ok(await category.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await back.tap();await category.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>document.activeElement?.dataset.cadCategory),'sofa');
  }
});

test('exit copy downloads committed geometry but refuses to omit pending properties',async t=>{
  const p=await fixture(t);
  assert.equal(await p.evaluate(()=>space.canDownloadExitCopy()),false);
  await btn(p,'panel').first().click();
  assert.equal(await p.evaluate(()=>space.canDownloadExitCopy()),true);
  const result=p.waitForEvent('download');assert.equal(await p.evaluate(()=>space.downloadExitCopy()),true);
  const copy=await result;
  assert.match(copy.suggestedFilename(),/\.markcad\.json$/);
  const data=JSON.parse(require('node:fs').readFileSync(await copy.path(),'utf8'));
  assert.equal(data.parts.length,1);assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),false);
  await field(p,'width').fill('222');
  assert.equal(await p.evaluate(()=>space.canDownloadExitCopy()),false);
  assert.equal(await p.evaluate(()=>space.downloadExitCopy()),false);
  assert.equal(await field(p,'width').inputValue(),'222');
});

test('opening an empty outline is clean, invalid text and entered geometry count as work',async t=>{
 const p=await fixture(t);
 await btn(p,'outline').first().click();
 assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),false);
 await field(p,'vertices').fill('unfinished');
 assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);
});

test('confirmed save streams project before marking it saved; cancellation retains edits',async t=>{
 const p=await fixture(t);await btn(p,'panel').first().click();
 await p.evaluate(()=>{window.showSaveFilePicker=async()=>{throw new DOMException('dismissed','AbortError')};});
 assert.equal(await p.evaluate(()=>space.saveExitFile().catch(e=>e.name)),'AbortError');
 assert.equal(await p.evaluate(()=>space.hasUnsavedChanges()),true);
 await p.evaluate(()=>{window.showSaveFilePicker=async()=>({createWritable:async()=>({write:async text=>{window.savedDrawing=JSON.parse(text)},close:async()=>{window.savedClosed=true}})});});
 assert.ok(await p.evaluate(()=>space.saveExitFile()));
 assert.deepEqual(await p.evaluate(()=>[savedClosed,savedDrawing.parts.length,space.hasUnsavedChanges()]),[true,1,false]);
});

async function installCadNavigation(p){
 await p.evaluate(()=>{
  const host=document.querySelector('#cad');host.classList.add('active');
  const actor={id:'x',status:'active',role:'owner',sessionVersion:1,permissions:[]};
  document.documentElement.dataset.wfAccountState='ready';
  window.WFAccountAccess={service:{getSnapshot:()=>({currentAccount:actor})},isRemote:()=>true};
  window.WFAccountPolicy={canRoute:()=>true,can:()=>true};
  window.WFCloud={getSnapshot:()=>({authenticated:true,workspaceId:'one',userId:'x',currentAccount:actor,sessionVersion:1,authGeneration:1,role:'owner'}),getConfig:()=>({endpoint:'https://example.invalid'})};
  window.WFCadWorkspace={mount:()=>window.space};
  window.WFOperations={locale:()=>'en',state:()=>({products:[]}),register:options=>{window.enterCad=options.onEnter;return {page:host,body:host}}};
  window.showPage=id=>{window.returnedTo=id};
  window.showSaveFilePicker=async()=>({createWritable:async()=>({write:async text=>{window.receivedParts=JSON.parse(text).parts.length},close:async()=>{window.closedFile=true}})});
 });
 await p.addScriptTag({url:'https://cad.invalid/cad-entry.js'});
 await p.evaluate(()=>enterCad());
}
test('dirty ARC offers save, discard or stay when leaving directly for another Mark section',async t=>{
 const p=await fixture(t,{language:'en',width:390,height:844,canvasRoute:true,drawerOpen:false});
 await serveArc01(p);await installCadNavigation(p);
 await openSofaTemplates(p);await btn(p,'arc01Model').tap();
 const width=p.locator('[data-arc-dimension=width]');await width.fill('2750');
 const prompt=p.locator('[data-arc-exit]'),frame=p.locator('.cad-arc-model-field');
 await frame.evaluate(n=>{n.requestFullscreen=()=>new Promise((_,reject)=>{window.rejectPendingFullscreen=()=>reject(new Error('Dismissed fullscreen'));});});
 await frame.locator('[data-arc-view=fullscreen]').tap();
 await p.evaluate(()=>{showPage('dashboard');rejectPendingFullscreen();});await prompt.waitFor();
 assert.equal(await frame.getAttribute('data-arc-expanded'),null);
 const stay=prompt.getByRole('button',{name:'Continue editing'});
 // Ask for another route in the same event turn, before the native close event.
 await stay.evaluate(button=>button.addEventListener('click',()=>{
   showPage('products');
   window.exitPromptCounts=[document.querySelectorAll('[data-arc-exit][open]').length,document.querySelectorAll('#cad-arc-exit-title').length];
 },{once:true}));
 await stay.click();
 assert.deepEqual(await p.evaluate(()=>window.exitPromptCounts),[1,1]);
 assert.equal(await p.evaluate(()=>window.returnedTo),undefined);assert.equal(await width.inputValue(),'2750');
 const [download]=await Promise.all([p.waitForEvent('download'),prompt.getByRole('button',{name:'Save and leave project'}).click()]);
 assert.equal(JSON.parse(await require('node:fs/promises').readFile(await download.path(),'utf8')).dimensions[0],2750);
 await p.waitForFunction(()=>window.returnedTo==='products');
});
test('confirmed file write returns from the main exit dialog to Mark Robot dashboard',async t=>{
 const p=await fixture(t);await btn(p,'panel').first().click();await installCadNavigation(p);
 await p.evaluate(()=>showPage('dashboard'));
 const dialog=p.locator('.cad-exit-dialog[open]');
 await dialog.getByRole('button',{name:'Save and leave drawing'}).click();
 await p.waitForFunction(()=>window.returnedTo==='dashboard');
 assert.deepEqual(await p.evaluate(()=>[receivedParts,closedFile,returnedTo]),[1,true,'dashboard']);
 assert.equal(await dialog.count(),0);
});

test('sofa production cards have distinct diagrams, optional motion and a direct camera return',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await openSofaTemplates(p);
  const category=p.locator('.cad-category-page[data-cad-category=sofa]');
  await category.locator('button[data-sofa-mode=workshop]').tap();
  const capture=category.getByRole('button',{name:'تصوير قطعة',exact:true});
  const cnc=category.locator('[data-cad-action=sofaCnc]');
  const art=capture.locator('svg');
  await capture.waitFor();
  assert.equal(await capture.count(),1);
  assert.equal(await capture.getAttribute('aria-haspopup'),'dialog');
  assert.notEqual(await art.innerHTML(),await cnc.locator('svg').innerHTML());
  const cards=category.locator('.cad-sofa-action-grid button');
  const artwork=await cards.evaluateAll(nodes=>nodes.map(n=>{
    const thumb=n.querySelector(':scope > [aria-hidden=true]');
    return thumb?.outerHTML;
  }));
  assert.match(await category.locator('.cad-arc-raster').first().evaluate(n=>getComputedStyle(n).backgroundImage),/arc-details\.webp/);
  assert.ok(artwork.every(Boolean));
  assert.equal(new Set(artwork).size,artwork.length);
  await p.keyboard.press('Tab');
  await capture.focus();
  assert.equal(await art.evaluate(n=>getComputedStyle(n).animationName),'none');
  await p.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await art.evaluate(n=>getComputedStyle(n).animationName),'cad-sofa-vibrate-3');
  assert.equal(await art.evaluate(n=>getComputedStyle(n).animationIterationCount),'1');
  await p.evaluate(()=>document.documentElement.dataset.wfMotion='reduced');
  assert.equal(await art.evaluate(n=>getComputedStyle(n).animationName),'none');
  for(const [width,height] of [[390,844],[768,1024],[1366,900]]){
    await p.setViewportSize({width,height});
    const box=await capture.boundingBox();
    assert.ok(box.width>=44&&box.height>=44&&box.x>=-1&&box.x+box.width<=width+1);
    assert.ok(await category.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    if(process.env.CAD_SOFA_SCREENSHOT&&width===390){
      await category.locator('.cad-sofa-action-grid:visible').scrollIntoViewIfNeeded();
      await p.screenshot({path:process.env.CAD_SOFA_SCREENSHOT});
    }
  }
  await capture.tap();
  await p.locator('dialog.cad-camera[open] video').waitFor();
  assert.ok(await p.evaluate(()=>window.space.stepBack()));
  await p.locator('dialog.cad-camera').waitFor({state:'detached'});
  assert.ok(await capture.evaluate(n=>n===document.activeElement));
  assert.ok(await category.isVisible());
  await capture.tap();
  await p.locator('.cad-camera [data-cad-action=cancel]').tap();
  assert.ok(await capture.evaluate(n=>n===document.activeElement));
  assert.equal(await p.evaluate(()=>window.space.hasUnsavedChanges()),false);
});

test('a photographed sofa part enters the active CAD drawing at its calibrated size',async t=>{
  const p=await fixture(t,{language:'ar',width:390,height:844,drawerOpen:false,canvasRoute:true});
  const image=await p.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=300;canvas.height=200;
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await openSofaTemplates(p);
  const category=p.locator('.cad-category-page[data-cad-category=sofa]');
  await category.locator('button[data-sofa-mode=workshop]').tap();
  await category.locator('[data-cad-action=sofaCapture]').tap();
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.locator('.cad-camera [data-cad-action=galleryPhoto]').tap()]);
  await chooser.setFiles({name:'test-panel.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});
  const editor=p.locator('.cad-photo-flow[open]'),canvas=editor.locator('canvas');
  await canvas.waitFor();
  for(const [x,y] of [[70,50],[170,50],[80,70],[180,70],[180,130],[80,130]]){
    await canvas.scrollIntoViewIfNeeded();
    const box=await canvas.boundingBox();
    await p.mouse.click(box.x+x/300*box.width,box.y+y/200*box.height);
  }
  await editor.locator('[data-cad-field=photoDistance]').fill('100');
  await editor.locator('[data-cad-field=photoThickness]').fill('18');
  await editor.locator('[data-cad-action=photoApply]').tap();
  await p.locator('.cad-board [data-cad-shape=outline]').waitFor();
  assert.equal(await category.isVisible(),false);
  const vertices=(await field(p,'vertices').inputValue()).split('\n').map(line=>line.split(',').map(Number));
  const span=i=>Math.max(...vertices.map(v=>v[i]))-Math.min(...vertices.map(v=>v[i]));
  assert.ok(Math.abs(span(0)-100)<1&&Math.abs(span(1)-60)<1);
  assert.ok(await p.evaluate(()=>window.space.hasUnsavedChanges()));
});

test('ARC throw pillows persist, render with the edited project and disappear from fabrication stages',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await serveArc01(p);await openSofaTemplates(p);await btn(p,'arc01Model').tap();
  const arc=p.locator('[data-arc-workspace]'),panel=arc.locator('[data-arc-pillows]'),viewer=arc.locator('model-viewer');
  await panel.locator('summary').tap({timeout:45000});
  const add=panel.locator('[data-arc-pillow-add]'),remove=panel.locator('[data-arc-pillow-remove]');
  assert.ok(await remove.isDisabled());await add.tap();await add.tap();
  await panel.locator('select').nth(0).selectOption('450');await panel.locator('select').nth(1).selectOption('clay');
  const count=async v=>(await visibleArcParts(v)).filter(name=>name.startsWith('Throw pillow')).length;
  assert.equal(await count(viewer),2);
  await arc.locator('[data-arc-stage="01_wood_parts"]').tap();assert.ok(await panel.isHidden());assert.equal(await count(viewer),0);
  await arc.locator('[data-arc-stage="06_finished"]').tap();assert.equal(await count(viewer),2);
  const [saved]=await Promise.all([p.waitForEvent('download'),arc.locator('[data-arc-save]').tap()]);
  const data=JSON.parse(await require('node:fs/promises').readFile(await saved.path(),'utf8'));
  assert.deepEqual(data.throwPillows,{count:2,size:450,finish:'clay'});
  await arc.locator('header button').click();await arc.waitFor({state:'hidden'});
  await p.locator('[data-file=project]').setInputFiles({name:'pillows.markcad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await panel.locator('summary').tap({timeout:45000});assert.equal(await panel.locator('select').last().inputValue(),'clay');
  await arc.locator('[data-arc-studio]').tap();
  const studio=p.locator('dialog[data-cad-model-studio][open]'),room=studio.frameLocator('iframe');
  await room.locator('#tools:not([hidden])').waitFor({timeout:45000});
  assert.equal(await count(room.locator('#stage model-viewer')),2);
  assert.doesNotMatch(await room.locator('html').evaluate(()=>location.search),/example=arc01/);
  await studio.locator('.cad-room-toolbar button').first().tap();
  await remove.tap();await remove.tap();assert.ok(await remove.isDisabled());assert.equal(await count(viewer),0);
});
test('sofa manufacturing selections keep their native picker, pressed state and themed focus',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await p.addStyleTag({url:'/ui-identity.css'});
  await openSofaTemplates(p);
  const category=p.locator('.cad-category-page[data-cad-category=sofa]');
  const arc=p.locator('[data-arc-workspace]');
  await serveArc01(p);
  await category.locator('[data-cad-action=arc01Model]').tap();
  const stages=arc.locator('[data-arc-stage]');
  await stages.nth(2).tap();
  assert.equal(await stages.nth(2).getAttribute('aria-current'),'step');
  const part=arc.locator('select[data-arc-part]');
  await part.selectOption({index:1});
  const isolate=arc.locator('[data-arc-isolate]');
  await isolate.tap();
  assert.equal(await isolate.getAttribute('aria-pressed'),'true');
  for(const theme of ['light','dark']){
    await p.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
    const pressed=await isolate.evaluate(n=>getComputedStyle(n).backgroundColor);
    assert.equal(await stages.nth(2).evaluate(n=>getComputedStyle(n).backgroundColor),pressed);
    assert.notEqual(await stages.first().evaluate(n=>getComputedStyle(n).backgroundColor),pressed);
    assert.ok((await part.boundingBox()).height>=44);
    if(theme==='dark'){
      assert.equal(await part.evaluate(n=>getComputedStyle(n).colorScheme),'dark');
      assert.notEqual(await part.evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(255, 255, 255)');
    }
  }
  await part.focus();await p.keyboard.press('ArrowDown');
  assert.equal(await part.evaluate(n=>n===document.activeElement),true);
});
test('the product-first sofa studio swipes actual models and preserves the active tool mode',async t=>{
  for(const language of ['ar','en']){
    const p=await fixture(t,{width:390,height:844,language,canvasRoute:true,drawerOpen:false});
    await serveArc01(p);
    await openSofaTemplates(p);
    const category=p.locator('.cad-category-page[data-cad-category=sofa]');
    const hero=category.locator('.cad-category-hero'),img=hero.locator(':scope>img');
    await img.evaluate(n=>n.decode());
    assert.ok((await hero.boundingBox()).height>350);
    assert.equal(await category.locator('[data-catalog-id]:visible').count(),0);
    assert.equal(await hero.getAttribute('data-sofa-model'),'arc01');
    const modes=category.locator('button[data-sofa-mode]');
    assert.deepEqual(await modes.evaluateAll(ns=>ns.map(n=>n.dataset.sofaMode)),['design','workshop','assemblies','library']);
    await modes.nth(1).tap();
    const next=hero.locator('button[data-sofa-browse=next]'),prev=hero.locator('button[data-sofa-browse=prev]');
    await next.tap();assert.equal(await hero.getAttribute('data-sofa-model'),'madar');
    await prev.tap();assert.equal(await hero.getAttribute('data-sofa-model'),'arc01');
    if(process.env.BROWSER_ENGINE!=='webkit'){
      const cdp=await p.context().newCDPSession(p),box=await img.boundingBox();
      async function swipe(dx,dy){
        const x=box.x+box.width/2,y=box.y+box.height/2;
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
        for(let i=1;i<=4;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+i*dx/4,y:y+i*dy/4}]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }
      await swipe(4,75);assert.equal(await hero.getAttribute('data-sofa-model'),'arc01');
      await swipe(language==='ar'?90:-90,2);assert.equal(await hero.getAttribute('data-sofa-model'),'madar');
      await swipe(language==='ar'?-90:90,1);assert.equal(await hero.getAttribute('data-sofa-model'),'arc01');
      await cdp.detach();
    }
    await next.click();
    await img.evaluate(n=>n.decode());
    assert.match(await img.getAttribute('src'),/madar-sofa\.webp$/);
    assert.ok(await hero.locator('[data-cad-action=arcSuite]').isVisible());
    assert.equal(await category.locator('[data-cad-action=sofaCnc]').isVisible(),false);
    assert.equal(await modes.nth(1).getAttribute('aria-pressed'),'true');
    await hero.locator('[data-cad-action=sofaRoom]').click();
    const room=p.locator('.cad-room-viewer[open]');await room.waitFor();
    assert.equal(new URL(await room.locator('iframe').getAttribute('src')).searchParams.get('source'),'cad');
    await room.locator('[data-cad-action=closeToolPanel]').click();await room.waitFor({state:'hidden'});
    await prev.click();
    await hero.press(language==='ar'?'ArrowLeft':'ArrowRight');assert.equal(await hero.getAttribute('data-sofa-model'),'madar');
    await hero.press(language==='ar'?'ArrowRight':'ArrowLeft');assert.equal(await hero.getAttribute('data-sofa-model'),'arc01');
    await modes.nth(2).click();assert.equal(await category.locator('.cad-family-buttons button:visible').count(),1);
    assert.equal(await category.locator('[data-catalog-id]:visible').count(),0);
    await modes.nth(3).click();assert.ok(await category.locator('[data-catalog-id]:visible').count()>0);
    assert.equal(await category.locator('.cad-family-buttons button:visible').count(),0);
  }
});

test('phone sofa part editor previews a real notch, restores its draft and saves the machined rail',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await openSofaTemplates(p);
  const pane=p.locator('.cad-category-page'),item=pane.locator('[data-catalog-id=front-seat-rail]');
  await pane.locator('button[data-sofa-mode=library]').tap();await item.tap();
  const details=pane.locator('[data-sofa-part-editor]'),param=k=>details.locator('[data-sofa-param="'+k+'"]');
  const insert=pane.locator('[data-cad-action=catalogInsert]');
  await details.locator('summary').tap();
  assert.equal(await details.locator('summary').textContent(),'تشكيل القطعة');
  await pane.locator('[data-cad-field=catalog-width]').fill('800');
  await param('profile').selectOption('notch');
  await param('cutWidth').fill('60');await param('amount').fill('22');await param('offset').fill('765');
  assert.equal(await insert.isDisabled(),true);
  await param('offset').fill('100');await param('quantity').fill('3');await param('finish').selectOption('plywood');
  assert.equal(await insert.isEnabled(),true);
  const outline=await pane.locator('.cad-catalog-drawing polygon').getAttribute('points');
  assert.match(outline,/100,22 160,22/);
  await pane.locator('[data-cad-action=catalogBack]').tap();await item.tap();
  await details.locator('summary').tap();assert.equal(await param('offset').inputValue(),'100');
  assert.equal(await param('quantity').inputValue(),'3');
  await insert.tap();await openCanvasTools(p,'files');
  const [file]=await Promise.all([p.waitForEvent('download'),btn(p,'save').click()]);
  const project=JSON.parse(await require('node:fs/promises').readFile(await file.path(),'utf8'));
  assert.equal(project.parts[0].quantity,3);assert.equal(project.parts[0].finish,'plywood');
  assert(project.parts[0].points.some(([x,y])=>x===160&&y===22));
  assert.equal(project.parts[0].sofaCatalog.id,'front-seat-rail');
  const drawer=p.locator('.cad-command-drawer');await drawer.locator('[data-cad-action=closeToolPanel]').tap();
  const shortcut=p.locator('.cad-stage>.cad-piece-shortcut');
  await shortcut.waitFor();
  assert.equal(await shortcut.evaluate(node=>{
    const a=node.getBoundingClientRect();
    return [...document.querySelectorAll('.cad-view-tools>[data-cad-action=backToMain],.wf-cad>.cad-status:not(:empty)')].some(other=>{
      const b=other.getBoundingClientRect();
      return a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
    });
  }),false,'The phone Edit shortcut must stay clear of Back and the save notice');
  await shortcut.tap();
  const work=p.locator('dialog[data-piece-workshop][open]');
  await work.locator('[data-sofa-part-editor] summary').tap();
  const set=k=>work.locator('[data-sofa-param="'+k+'"]');
  assert.equal(await set('profile').inputValue(),'notch');assert.equal(await set('offset').inputValue(),'100');
  await set('cutWidth').fill('90');await work.locator('[data-piece-action=apply]').tap();
  await work.waitFor({state:'detached'});await openCanvasTools(p,'files');
  const [again]=await Promise.all([p.waitForEvent('download'),btn(p,'save').click()]);
  const restored=JSON.parse(await require('node:fs/promises').readFile(await again.path(),'utf8')).parts[0];
  assert.equal(restored.id,project.parts[0].id);assert.equal(restored.sofaCatalog.settings.cutWidth,'90');
  assert(restored.points.some(([x,y])=>x===190&&y===22));

});

test('sofa parts have 22 measured silhouettes and the library exposes them on the phone',async t=>{
  const p=await fixture(t,{width:360,height:740,language:'ar',canvasRoute:true,drawerOpen:false});
  await openSofaTemplates(p);
  const section=p.locator('.cad-category-page[data-cad-category=sofa]');
  await section.locator('button[data-sofa-mode=library]').tap();
  const rows=section.locator('.cad-catalog-item[data-catalog-id]');
  await rows.first().waitFor();
  const parts=await rows.evaluateAll(ns=>ns.map(n=>({
    id:n.dataset.catalogId,
    profile:n.querySelector('.cad-sofa-part-profile polygon')?.getAttribute('points'),
    width:n.getBoundingClientRect().width,
    clipped:n.scrollWidth>n.clientWidth+1
  })));
  assert.equal(parts.length,22);
  assert.ok(parts.every(part=>part.width>44&&part.profile&&!part.clipped));
  assert.notEqual(parts.find(p=>p.id==='arm-cheek').profile,parts.find(p=>p.id==='rear-seat-rail').profile);
});

test('full set guide follows the selected support and keeps physical inspections as workshop operations',async t=>{
  const p=await fixture(t,{language:'ar',width:390,height:844});
  await openSeatingFamily(p,'sofaSet');
  const panel=p.locator('.cad-sofa-set[open]'),guide=panel.locator('[data-set-guide]');
  await guide.locator(':scope>summary').click();await guide.locator('ol>li').first().waitFor();
  assert.equal(await guide.locator('ol>li').count(),10);
  const support=guide.locator('ol>li').nth(4),content=async()=>support.textContent();
  assert.match(await content(),/خشب معاكس/);
  await panel.locator('[data-cad-field=seatSupport]').selectOption('webbing');
  assert.match(await content(),/أحزمة المقعد المطاطية/);
  assert(!/خشب معاكس/.test(await content()));
  assert.equal(await guide.locator('ol>li').nth(7).locator('small').textContent(),'عملية ورشة');
  assert.equal(await guide.locator('a[href^="https://"]').count(),3);
});

test('phone reopens a machined sofa part, moves bores, records a measured joint and exports the current cut',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  const core=require('../cad-core.js'),fs=require('node:fs/promises');
  const design=core.emptyProject('Fit drawing'),hole={x:45,y:30,diameter:8,kind:'dowel'};
  const base={type:'panel',width:200,height:100,thickness:18,quantity:1,material:'Custom stock',holes:[hole]};
  design.parts=[
    {...base,id:'ra',name:'Rail A',x:10,y:20,pose:{origin:[0,0,0],rotation:[0,0,0]}},
    {...base,id:'rb',name:'Rail B',x:240,y:20,pose:{origin:[0,0,18],rotation:[0,0,0]}}
  ];
  const load=async data=>p.locator('input[data-file=project]').setInputFiles({name:'fit.markcad.json',mimeType:'application/json',buffer:Buffer.from(data)});
  await load(core.exportProject(design));
  const shortcut=p.locator('[data-cad-action=editPieceWorkshop]'),panel=p.locator('dialog[data-piece-workshop][open]');
  const action=k=>panel.locator('[data-piece-action="'+k+'"]'),input=k=>panel.locator('[data-piece-field="'+k+'"]');
  await p.locator('.cad-board [data-part-id=ra] [data-cad-shape]').tap();
  await shortcut.tap();await panel.waitFor();
  await p.evaluate(()=>document.documentElement.dataset.theme='dark');
  for(const [w,h] of [[320,690],[844,390],[1024,768],[390,844]]){
    await p.setViewportSize({width:w,height:h});
    const view=await panel.evaluate(d=>{
      const footer=d.querySelector('footer').getBoundingClientRect(),body=d.getBoundingClientRect();
      return {color:getComputedStyle(d).backgroundColor,ink:getComputedStyle(d).color,footer:footer.bottom<=body.bottom+.5,inside:d.scrollWidth<=d.clientWidth+1};
    });
    assert.deepEqual(view,{color:'rgb(255, 255, 255)',ink:'rgb(24, 45, 56)',footer:true,inside:true});
  }
  await input('width').fill('220');await action('holes').tap();await action('addBore').tap();
  await input('x').fill('110');await input('y').fill('45');await input('diameter').fill('12');await panel.locator('[data-piece-pane=holes] [data-piece-field=kind]').selectOption('bolt');
  await input('x').fill('0');assert.equal(await action('apply').isDisabled(),true);
  assert.equal(await panel.locator('[data-piece-dxf]').getAttribute('href'),null);
  await input('x').fill('120');
  const [file]=await Promise.all([p.waitForEvent('download'),panel.locator('[data-piece-dxf]').tap()]);
  const dxf=await fs.readFile(await file.path(),'utf8');
  assert.match(dxf,/CIRCLE/);assert.match(dxf,/120\s+20\s+45\s+30\s+0\s+40\s+6/);
  await action('joints').tap();await input('first').selectOption('0');
  await panel.locator('[data-mating-bore="0"]').tap();
  assert.match(await panel.locator('[data-piece-pane=joints]').innerText(),/Aligned within tolerance/);
  const jointType=panel.locator('[data-piece-pane=joints] [data-piece-field=kind]');
  await jointType.selectOption('minifix');await action('cancelJoint').tap();
  assert.equal(await jointType.inputValue(),'dowel');
  const glue=panel.locator('details:has([data-adhesive=type])');await glue.locator('summary').tap();
  await glue.locator('[data-adhesive=type]').selectOption('pva');await glue.locator('[data-adhesive=areaCm2]').fill('50');await glue.locator('[data-adhesive=spreadGm2]').fill('100');
  await action('saveJoint').tap();await action('apply').tap();await panel.waitFor({state:'detached'});
  await openCanvasTools(p,'files');const [saved]=await Promise.all([p.waitForEvent('download'),btn(p,'save').click()]);
  const text=await fs.readFile(await saved.path(),'utf8'),out=core.parseProject(text);
  assert.equal(out.parts[0].width,220);assert.deepEqual(out.parts[0].pose,design.parts[0].pose);
  assert.equal(out.parts[0].holes[1].x,120);assert.equal(out.parts[0].material,'Custom stock');
  assert.deepEqual(out.joints[0].ends,[{partId:'ra',local:[45,30,18]},{partId:'rb',local:[45,30,0]}]);assert.equal(out.joints[0].adhesive.type,'pva');
  await btn(p,'undo').click();assert.equal(await p.locator('[data-part-id=ra] .cad-drawing-bore').count(),1);
  p.once('dialog',d=>d.accept());await load(text);await p.waitForFunction(()=>document.querySelectorAll('[data-part-id=ra] .cad-drawing-bore').length===2);
  const drawer=p.locator('.cad-command-drawer');if(await drawer.evaluate(n=>n.open))await drawer.locator('[data-cad-action=closeToolPanel]').tap();
  await shortcut.tap();await action('joints').tap();await input('connection').selectOption('0');await action('removeJoint').tap();
  await action('holes').tap();await input('bore').selectOption('1');await action('removeBore').tap();await action('apply').tap();
  assert.equal(await p.locator('[data-part-id=ra] .cad-drawing-bore').count(),1);
});

test('production PDF switches language and report, previews pages, downloads and shares the same PDF file',async t=>{
  const p=await fixture(t,{language:'ar',width:390,height:844});
  await p.evaluate(()=>{
    Object.defineProperty(navigator,'canShare',{configurable:true,value:data=>data.files[0]?.type==='application/pdf'});
    Object.defineProperty(navigator,'share',{configurable:true,value:async({files})=>{window.sharedProduction=files[0];}});
  });
  await openSeatingFamily(p,'sofaSet');
  const set=p.locator('.cad-sofa-set[open]');await set.locator('[data-cad-field=setPreset]').selectOption('1');
  await set.locator('[data-set-pdf]').click();
  const dialog=p.locator('[data-production-pdf][open]'),page=dialog.locator('[data-production-page]');
  await dialog.locator('input[type=radio]').first().waitFor({state:'attached'});assert.equal(await dialog.locator('input[type=radio]').count(),5);
  assert.equal(await dialog.getAttribute('dir'),'rtl');assert.match(await page.textContent(),/كتالوج تصنيع/);
  const old=await page.textContent();await dialog.getByRole('button',{name:'التالية',exact:true}).click();assert.notEqual(await page.textContent(),old);
  const pick=dialog.locator('label').filter({hasText:'Français'});await pick.click();
  await dialog.locator('[data-production-report]').selectOption('materials');
  await p.waitForFunction(()=>document.querySelector('[data-production-download]')?.disabled===false);
  assert.equal(await dialog.getAttribute('lang'),'fr');assert.match(await page.textContent(),/Rapport des matières/);
  const [download]=await Promise.all([p.waitForEvent('download'),dialog.locator('[data-production-download]').click()]);
  const bytes=await require('node:fs/promises').readFile(await download.path());
  assert.equal(bytes.subarray(0,8).toString(),'%PDF-1.4');assert.match(bytes.toString('latin1'),/\/Type \/Page\b/);assert.match(download.suggestedFilename(),/materials-fr\.pdf$/);
  await dialog.locator('[data-production-share]').click();
  const shared=await p.evaluate(async()=>{
    const file=window.sharedProduction;
    return {name:file.name,type:file.type,digest:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())))};
  });
  // Linux WebKit can replace spaces with underscores in the suggested download name.
  assert.ok([shared.name,shared.name.replaceAll(' ','_')].includes(download.suggestedFilename()));
  assert.equal(shared.type,'application/pdf');
  assert.deepEqual(shared.digest,Array.from(require('node:crypto').createHash('sha256').update(bytes).digest()));
  await dialog.locator('details>summary').click();const src=await dialog.locator('iframe').getAttribute('src');assert.match(src,/^blob:/);
  await dialog.getByRole('button',{name:'Fermer',exact:true}).click();assert.equal(await dialog.count(),0);assert.ok(await set.isVisible());
});

test('ARC phone studio applies an area textile and saves it into the reopened editable CAD project',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});await serveArc01(p);
  await openSofaTemplates(p);await btn(p,'arc01Model').tap();
  const arc=p.locator('[data-arc-workspace]');await arc.locator('[data-arc-part]').waitFor({timeout:45000});
  await arc.locator('[data-arc-stage="06_finished"]').tap();await arc.locator('[data-arc-studio]').tap();
  const studio=p.locator('dialog[data-cad-model-studio][open]'),room=studio.frameLocator('iframe');
  await room.locator('#tools:visible').waitFor({timeout:45000});
  const fabrics=room.locator('#model-fabrics');
  await fabrics.locator(':scope > summary').tap();
  const source=fabrics.locator('select:not([data-fabric-area]):not([data-fabric-supplier])');
  const mat=await source.locator('option').evaluateAll(list=>list.find(o=>o.textContent==='ivory_fabric').value);
  await source.selectOption(mat);await fabrics.locator('[data-fabric-area] option[value="n12:inner"]').waitFor({state:'attached'});
  await fabrics.locator('[data-fabric-area]').selectOption('n12:inner');
  await fabrics.locator('[data-fabric=polar_fleece]').tap();await fabrics.locator('[data-fabric-dye]').check();await fabrics.locator('[data-fabric-color]').fill('#638471');await fabrics.locator('[data-fabric-supplier]').selectOption('ahsen-02');
  await fabrics.locator('[data-apply-fabric]').tap();
  await room.locator('#model-colors a[download]:not([hidden])').waitFor({timeout:45000,state:'attached'});
  await studio.locator('.cad-room-toolbar button').first().tap();
  const [download]=await Promise.all([p.waitForEvent('download'),arc.locator('[data-arc-save]').tap()]);
  const data=await require('node:fs/promises').readFile(await download.path(),'utf8');
  assert.deepEqual(JSON.parse(data).upholstery,[{node:'U01',face:'inner',fabric:'polar_fleece',tint:'#638471',supplier:'ahsen-02'}]);
  await arc.locator('header button').first().tap();await arc.waitFor({state:'hidden'});
  await p.locator('[data-file=project]').setInputFiles({name:'finished.markcad.json',mimeType:'application/json',buffer:Buffer.from(data)});
  const viewer=arc.locator('model-viewer');await arc.waitFor({state:'visible',timeout:30000});await viewer.waitFor({state:'attached',timeout:30000});
  await p.waitForFunction(async()=>{
    const view=document.querySelector('[data-arc-workspace] model-viewer');if(!view?.src)return false;
    const b=await (await fetch(view.src)).arrayBuffer(),j=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,new DataView(b).getUint32(12,true))));
    return j.materials.some(m=>m.extras?.markDye==='#638471'&&m.extras?.markUpholstery==='polar_fleece'&&m.extras?.markSupplierColor==='ahsen-02');
  },null,{timeout:30000});
  assert.equal(await viewer.count(),1);
});

test('ARC textile PDF uses the reopened face assignments, supplier references and saved digital dyes',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});await serveArc01(p);
  const {defaults}=await import('../cad-arc01-project.mjs');
  const manifest=require('../workshop-models/MUATAZ-ARC-01/data/manifest.json');
  const project={...defaults(manifest),name:'ARC upholstered',upholstery:[
    {node:'U01',face:'all',fabric:'rough_linen',tint:null},
    {node:'U01',face:'inner',fabric:'polar_fleece',tint:'#638471',supplier:'ahsen-01'},
    {node:'Throw pillow 2',face:'all',fabric:'wool_boucle',tint:'#aabbcc'}
  ]};
  await p.locator('[data-file=project]').setInputFiles({name:'reopened.markcad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  const arc=p.locator('[data-arc-workspace]');await arc.locator('[data-arc-textile-pdf]').tap();
  const dialog=arc.locator('[data-production-pdf][open]'),preview=dialog.locator('[data-production-page]');
  assert.equal(await dialog.locator('[data-production-report]').isVisible(),false);
  const text=await preview.textContent();assert.match(text,/U01 · Whole part/);assert.match(text,/U01 · Inner face/);
  for(const word of ['rough_linen','polar_fleece','wool_boucle','BY Anadolu / Ahsen / 01','Roll width','140 cm','Stored assignment'])assert.ok(text.includes(word),word);
  assert.equal(await preview.locator('rect[fill="#638471"]').count(),1);assert.equal(await preview.locator('rect[fill="#AABBCC"]').count(),1);
  await dialog.locator('label').filter({hasText:'العربية'}).click();
  await p.waitForFunction(()=>document.querySelector('[data-production-download]')?.disabled===false);
  assert.match(await preview.textContent(),/الوجه الداخلي/);assert.equal(await dialog.getAttribute('dir'),'rtl');
  const [result]=await Promise.all([p.waitForEvent('download'),dialog.locator('[data-production-download]').click()]);
  const file=await require('node:fs/promises').readFile(await result.path());
  assert.equal(file.subarray(0,8).toString(),'%PDF-1.4');assert.match(result.suggestedFilename(),/textiles-ar\.pdf$/);
});

test('phone gallery photo yields separately editable calibrated pieces and a nested sheet DXF',async t=>{
  const p=await fixture(t,{width:390,height:844});
  const sample=await p.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=500;canvas.height=320;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,500,320);
    ctx.fillStyle='#222';ctx.fillRect(42,50,160,80);ctx.fillRect(295,70,80,125);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await btn(p,'photoTrace').tap();
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').tap()]);
  await chooser.setFiles({name:'separated-panels.png',mimeType:'image/png',buffer:Buffer.from(sample,'base64')});
  const source=p.locator('.cad-photo-flow[open]'),panel=p.locator('.cad-photo-parts[open]');
  const openParts=async()=>{
    await source.locator('[data-cad-action=photoParts]').tap();
    const choices=panel.locator('.cad-vector-list input[type=checkbox]');
    await choices.nth(1).waitFor();
    assert.equal(await choices.count(),2);
    assert.ok(await choices.first().isChecked());assert.ok(await choices.nth(1).isChecked());
    return choices;
  };
  const choices=await openParts();
  await choices.last().uncheck();
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.cad-board [data-cad-shape]').count(),0);
  await openParts();
  const referenceWidth=panel.locator('[data-photo-width]');
  await referenceWidth.fill('0');
  await panel.locator('[data-cad-action=applyPhotoParts]').tap();
  assert.ok(await panel.isVisible());
  assert.equal(await referenceWidth.evaluate(input=>input.validity.rangeUnderflow),true);
  await panel.locator('.cad-vector-list input[type=text]').first().fill('Left side panel');
  await referenceWidth.fill('320');
  await panel.locator('[data-photo-thickness]').fill('18');
  await panel.locator('[data-cad-action=applyPhotoParts]').tap();
  await panel.waitFor({state:'detached'});
  assert.equal(await p.locator('.cad-board [data-cad-shape=outline]').count(),2);
  async function save(){
    const [file]=await Promise.all([p.waitForEvent('download'),btn(p,'save').tap()]);
    return JSON.parse(await require('node:fs/promises').readFile(await file.path(),'utf8')).parts;
  }
  const bounds=part=>{
    const axis=i=>Math.max(...part.points.map(point=>point[i]))-Math.min(...part.points.map(point=>point[i]));
    return [axis(0),axis(1)];
  };
  const pieces=await save(),widths=pieces.map(part=>bounds(part)[0]).sort((a,b)=>a-b);
  assert.ok(pieces.some(part=>part.name==='Left side panel'));
  assert.ok(pieces.every(part=>part.thickness===18&&part.quantity===1&&part.fabrication!==false));
  assert.ok(widths.some(width=>Math.abs(width-320)<1));
  assert.ok(Math.abs(widths[1]/widths[0]-2)<.05);
  const drawer=p.locator('.cad-command-drawer');
  if(await drawer.evaluate(node=>node.open))await drawer.locator(':scope > summary').tap();
  await p.locator('[data-dimension=width]').tap();
  await p.locator('dialog[open] [data-cad-field=quickDimension]').fill('420');
  await p.locator('dialog[open] [data-cad-action=apply]').tap();
  const edited=await save(),changed=edited.filter(part=>Math.abs(bounds(part)[0]-420)<.1);
  assert.equal(changed.length,1);
  const other=edited.find(part=>part.id!==changed[0].id);
  assert.deepEqual(other.points,pieces.find(part=>part.id===other.id).points);
  await btn(p,'sheetLayout').first().tap();
  await p.locator('dialog[open] [data-cad-action=sheetLayout]').tap();
  const preview=p.locator('.cad-sheet-preview');
  await preview.locator('svg').first().waitFor();
  assert.equal(await preview.locator('.cad-sheet-piece').count(),2);
  const [file]=await Promise.all([p.waitForEvent('download'),preview.locator('[data-cad-action=exportDxf]').first().tap()]);
  assert.match(file.suggestedFilename(),/sheet-1\.dxf$/);
  const dxf=await require('node:fs/promises').readFile(await file.path(),'utf8');
  const core=require('../cad-core'),drawing=core.importDxf(dxf);
  assert.equal(drawing.ok,true);assert.equal(drawing.unit,4);
  const [stock,...placed]=drawing.parts;
  assert.equal(placed.length,2);
  const dimensions=parts=>parts.map(part=>{
    const {width,height}=core.size(part);
    return [width,height].sort((a,b)=>a-b).map(x=>Math.round(x*100)/100).join('x');
  }).sort();
  assert.deepEqual(dimensions(placed),dimensions(edited));
  const sheet=core.size(stock),boxes=placed.map(part=>({...core.size(part),x:part.x,y:part.y}));
  for(const box of boxes)assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=sheet.width&&box.y+box.height<=sheet.height);
  const [a,b]=boxes;
  assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y);
});

test('phone frontal shelf photo opens an editable carcass proposal gated on measured width and depth',async t=>{
  const p=await fixture(t,{width:390,height:844});
  const encoded=await p.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=160;canvas.height=150;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fcfcfc';ctx.fillRect(0,0,160,150);
    ctx.fillStyle='#282828';
    for(const x of [20,79,138])ctx.fillRect(x,15,3,121);
    for(const y of [15,54,94,133])ctx.fillRect(20,y,121,3);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await btn(p,'photoTrace').tap();
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),btn(p,'galleryPhoto').tap()]);
  await chooser.setFiles({name:'front-bookcase.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')});
  await p.locator('.cad-photo-flow [data-cad-action=photoCasework]').tap();
  const dialog=p.locator('dialog[open]:has([data-cad-field=storageFamily])');
  const f=key=>dialog.locator('[data-cad-field="'+key+'"]'),apply=dialog.locator('[data-cad-action=apply]');
  assert.equal(await f('width').inputValue(),'');assert.equal(await f('depth').inputValue(),'');
  assert.equal(await f('bays').inputValue(),'2');assert.equal(await f('shelves').inputValue(),'2');
  assert.ok(await apply.isDisabled());
  await f('width').fill('900');
  assert.ok(Math.abs(Number(await f('height').inputValue())-900)<45);
  await f('height').fill('860');await f('width').fill('1060');
  assert.equal(await f('height').inputValue(),'860');assert.ok(await apply.isDisabled());
  await f('depth').fill('385');assert.ok(await apply.isEnabled());
  await apply.tap();
  const [file]=await Promise.all([p.waitForEvent('download'),btn(p,'save').tap()]);
  const core=require('../cad-core'),project=core.parseProject(await require('node:fs/promises').readFile(await file.path(),'utf8'));
  const expected=core.template('openBookcase',key=>key,{width:1060,height:860,depth:385,bays:2,shelves:2,thickness:18,backThickness:6,finish:'plywood'});
  const cut=part=>({width:part.width,height:part.height,thickness:part.thickness,pose:part.pose});
  assert.deepEqual(project.parts.map(cut),expected.map(cut));
  assert.equal(expected.filter(part=>part.id.startsWith('shelf-')).length,4);
});

test('TV 200 opens with sixteen editable parts and downloads its native project',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const fs=require('node:fs'),core=require('../cad-core.js');
  await page.locator('.cad-category-card[data-cad-category=tv-stand]').tap();
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('[data-cad-action=downloadTv200]').tap()]);
  assert.equal(file.suggestedFilename(),'TV-200.markcad.json');
  const model=core.parseProject(fs.readFileSync(await file.path(),'utf8'));
  assert.equal(model.name,'TV 200');
  assert.equal(model.parts.length,16);
  await page.locator('[data-cad-action=openTv200]').tap();
  await page.locator('.cad-inline-preview [data-solid-face]').first().waitFor();
  assert.equal(await page.locator('.cad-board [data-cad-shape]').count(),16);
});

async function selectDoorOption(studio,key,value){
  const section=studio.locator('[data-wardrobe-door-section=configuration]');
  if(!await section.evaluate(el=>el.open))await section.locator('summary').tap();
  await studio.locator('[data-wardrobe-field='+key+']').selectOption(value);
}
async function chooseWardrobeFitting(studio,kind,value){
  const group=studio.locator('[data-wardrobe-fitting-cards='+kind+']');
  if(value.startsWith('samet-so-class')){
    const lengths=group.locator('[data-wardrobe-runner-lengths]');
    if(!await lengths.evaluate(el=>el.open))await lengths.locator('summary').tap();
  }
  const card=group.locator('[data-wardrobe-fitting-option='+value+']');
  await card.tap();
  assert.equal(await card.getAttribute('aria-pressed'),'true');
}

async function enterWardrobe(page){
  await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  const shapes=page.locator('[data-shape-browse=all]');
  await page.locator('[data-wardrobe-showroom]').waitFor();
  if(await shapes.isVisible())await shapes.evaluate(button=>button.click());
  await page.locator('[data-showroom-design=custom]').tap();
  await page.locator('[data-wardrobe-studio]').waitFor();
}
async function leaveWardrobe(page){
  await page.removeLocatorHandler(page.locator('[data-shape-browse="all"]'));
  const back=page.locator('[data-cad-action=categoryBack]:visible');
  // This helper exits the editor regardless of the stages the test visited.
  await page.locator('[data-wardrobe-gallery-toggle]:visible').tap();
  const gallery=page.locator('[data-wardrobe-showroom]');
  await gallery.waitFor();await back.tap();
  await gallery.locator('[data-shape-browse=all]').waitFor();await back.evaluate(b=>b.click());
}

async function waitForWardrobeFittingMeshes(page,{present=[],absent=[],nodeCounts={},previousSrc=null}){
  await page.waitForFunction(async ({present,absent,nodeCounts,previousSrc})=>{
    const viewer=document.querySelector('model-viewer[data-wardrobe-renderer][data-state=ready]');
    const src=viewer?.src;
    if(!viewer?.loaded||!src?.startsWith('blob:')||src===previousSrc)return false;
    try{
      const bytes=await (await fetch(src)).arrayBuffer();
      const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,new DataView(bytes).getUint32(12,true))));
      const accessories=new Set([...gltf.nodes.map(n=>n.extras?.accessory),
        ...gltf.meshes.flatMap(m=>m.primitives.map(p=>p.extras?.accessory))]);
      const countsMatch=Object.entries(nodeCounts).every(([kind,count])=>
        gltf.nodes.filter(n=>n.extras?.accessory===kind).length===count);
      return viewer.src===src&&countsMatch&&present.every(key=>accessories.has(key))&&absent.every(key=>!accessories.has(key));
    }catch{return false;}
  },{present,absent,nodeCounts,previousSrc},{timeout:45000,polling:180});
}

async function activateWardrobeTool(studio,selector,activate=control=>control.tap()){
  const target=studio.locator(selector),more=studio.locator('[data-wardrobe-more]');
  await target.waitFor({state:'attached'});
  if(!await target.isVisible())await more.tap();
  await activate(target);
  if(await more.isVisible()&&await more.getAttribute('aria-expanded')==='true')await more.tap();
}

async function useFastWardrobeDrawing(studio){
  await activateWardrobeTool(studio,'[data-wardrobe-realistic][aria-pressed=true]');
  await studio.locator('canvas[data-wardrobe-preview]').waitFor();
}

test('bedroom showroom opens before the 3D engine, presents complete model cards and applies swatches while keeping an editable draft on return',async t=>{
  for(const [width,height,language] of [[320,740,'ar'],[390,844,'ar'],[820,900,'en'],[1366,768,'en']]){
    const page=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false,chooseAllShapes:false});
    const loaded=[];page.on('request',req=>loaded.push(new URL(req.url()).pathname));
    assert.match(await page.locator('.cad-category-card[data-cad-category=bedroom]').innerText(),language==='ar'?/خزائن الملابس/:/Wardrobes/);
    await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
    const showroom=page.locator('[data-wardrobe-showroom]');
    await showroom.waitFor();await showroom.locator('[data-shape-browse=all]').tap();
    assert.equal(await showroom.locator('header h3').textContent(),language==='ar'?'موديلات خزائن الملابس':'Wardrobe collection');
    const cards=showroom.locator('[data-showroom-model]'),card=showroom.locator('[data-showroom-model=twin]');
    const visible=showroom.locator('[data-showroom-family]:visible');
    assert.equal(await visible.count(),64);
    const leading=await visible.evaluateAll(nodes=>nodes.slice(0,2).map(n=>{
      const r=n.querySelector('img').getBoundingClientRect();return {family:n.dataset.showroomFamily,x:r.x,y:r.y,w:r.width,h:r.height};
    }));
    assert.deepEqual(leading.map(x=>x.family),['mark','shape']);
    if(width<560){
      assert.ok(leading[0].w>width*.78&&leading[0].y+leading[0].h<=height,'first product is a full-width phone preview');
      assert.ok(leading[1].y>leading[0].y+leading[0].h&&Math.abs(leading[0].x-leading[1].x)<2,'phone cards stack vertically');
    }else assert.ok(Math.abs(leading[0].y-leading[1].y)<2&&leading.every(x=>x.w>=112&&x.y+x.h<=height),JSON.stringify(leading));
    await visible.first().locator('img').evaluate(img=>img.decode());
    await visible.nth(1).locator('img').evaluate(img=>img.decode());
    const codeBox=await visible.first().locator('.cad-wardrobe-product-code').boundingBox();
    const planBox=await visible.first().locator('[data-showroom-plan]').boundingBox();
    assert.ok(codeBox.x+codeBox.width<=planBox.x||planBox.x+planBox.width<=codeBox.x,'model code and 2D action have separate space');
    const swatches=await visible.first().locator('[data-showroom-swatch]').evaluateAll(nodes=>{
      const r=nodes[0].closest('article').getBoundingClientRect();
      return nodes.map(n=>{const b=n.getBoundingClientRect();return {width:b.width,height:b.height,contained:b.x>=r.x-1&&b.right<=r.right+1,label:n.getAttribute('aria-label')};});
    });
    assert.equal(swatches.length,7);
    assert.ok(swatches.every(b=>b.width>=44&&b.height>=44&&b.contained&&b.label),'seven labelled, complete touch targets');
    if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-550-catalog-'+width+'.png')});
    for(const [key,count] of [['shape',17],['straight',9],['grid',6],['mark',32],['all',64]]){
      const choice=showroom.locator('[data-showroom-filter='+key+']');await choice.tap();
      assert.equal(await choice.getAttribute('aria-pressed'),'true');assert.equal(await visible.count(),count);
      assert.equal(await showroom.locator('[data-showroom-filter][aria-pressed=true]').count(),1);
    }
    await showroom.locator('[data-showroom-filter=mark]').tap();
    assert.equal(await cards.count(),32);
    await card.scrollIntoViewIfNeeded();
    const photo=card.locator('.cad-wardrobe-product-photo');
    await page.waitForFunction(el=>el.complete&&el.naturalWidth>0,await photo.elementHandle());
    const clipping=await cards.evaluateAll(els=>els.map(el=>{
      const r=el.getBoundingClientRect();
      return el.scrollWidth>el.clientWidth+1||r.left<-.75||r.right>innerWidth+.75;
    }));
    assert.ok(clipping.every(v=>!v));
    assert.ok(!loaded.some(name=>/bedroom-realistic|scale-person-face\.glb/.test(name)),JSON.stringify(loaded));
    assert.equal(await page.evaluate(()=>Boolean(customElements.get('model-viewer'))),false,'the low-priority module preload must not start the 3D engine');
    const swatch=card.locator('[data-showroom-swatch=turkish-walnut]');
    await swatch.click();
    await showroom.locator('[data-showroom-model=twin][data-showroom-rendered=turkish-walnut]').waitFor();
    assert.match(await card.locator('img').getAttribute('src'),/gallery-mark-twin-turkish-walnut\.webp\?v=550$/);
    await card.locator('[data-showroom-design=twin]').click();
    const studio=page.locator('[data-wardrobe-studio]');
    await studio.locator('[data-wardrobe-tab=finishes]').click();
    assert.equal(await studio.locator('[data-wardrobe-field=exteriorFinish]').inputValue(),'turkish-walnut');
    await studio.locator('[data-wardrobe-tab=dimensions]').click();
    const field=studio.locator('[data-wardrobe-field=width]');
    await field.fill('1900');
    await studio.locator('[data-wardrobe-gallery-toggle]').click();
    await showroom.waitFor();
    assert.equal(await showroom.locator('[data-showroom-filter=mark]').getAttribute('aria-pressed'),'true');
    assert.equal(await swatch.getAttribute('aria-pressed'),'true');
    await showroom.locator('[data-showroom-resume]').click();
    assert.equal(await field.inputValue(),'1900');
  }
});

test('bedroom wardrobe supports keyboard and touch configuration, validation and native project output',async t=>{
  const core=require('../cad-core.js');
  for(const viewport of [{width:390,height:844,language:'ar'},{width:1366,height:768,language:'en'}]){
    const page=await fixture(t,{...viewport,canvasRoute:true,drawerOpen:false,chooseAllShapes:false});
    const tap=viewport.language==='ar';
    const activate=async control=>{
      if(tap)await control.tap();
      else{await control.focus();await page.keyboard.press('Enter');}
    };
    const card=page.locator('button.cad-category-card[data-cad-category=bedroom]');
    const section=page.locator('.cad-category-page[data-cad-category=bedroom]');
    const back=section.locator('[data-cad-action=categoryBack]');
    await activate(card);await page.locator('[data-wardrobe-showroom]').waitFor();
    await back.evaluate(b=>b.click());await card.waitFor();
    assert.equal(await card.evaluate(node=>node===document.activeElement),true);
    await activate(card);await activate(section.locator('[data-shape-browse=all]'));await activate(section.locator('[data-showroom-design=custom]'));
    const studio=section.locator('[data-wardrobe-studio]');
    const setting=key=>studio.locator('[data-wardrobe-field='+key+']');
    const tab=key=>studio.locator('[data-wardrobe-tab='+key+']');
    const apply=studio.locator('[data-cad-action=applyWardrobe]');
    await useFastWardrobeDrawing(studio);
    const preview=studio.locator('canvas[data-wardrobe-preview]');
    await preview.waitFor();
    await page.waitForFunction(()=>Number(document.querySelector('[data-wardrobe-preview]')?.dataset.renderedParts)>0);
    await activateWardrobeTool(studio,'[data-wardrobe-view=interior]',activate);
    await preview.evaluate(()=>new Promise(requestAnimationFrame));
    const interiorCount=Number(await preview.getAttribute('data-rendered-parts'));
    await activateWardrobeTool(studio,'[data-wardrobe-view=exterior]',activate);
    await page.waitForFunction(count=>Number(document.querySelector('[data-wardrobe-preview]').dataset.renderedParts)>count,interiorCount);
    await activateWardrobeTool(studio,'[data-wardrobe-view=interior]',activate);
    if(!tap){
      const yaw=await preview.getAttribute('data-orbit-angle');
      await preview.focus();await page.keyboard.press('ArrowRight');
      await page.waitForFunction(before=>document.querySelector('[data-wardrobe-preview]').dataset.orbitAngle!==before,yaw);
    }
    await setting('width').fill('0');
    await page.waitForFunction(()=>document.querySelector('[data-cad-action=applyWardrobe]')?.disabled);
    await setting('width').fill('2230');
    await activate(tab('layout'));
    async function setCount(key,value){
      const control=setting(key);
      if(await control.evaluate(n=>n.tagName==='SELECT'))await control.selectOption(String(value));
      else await control.fill(String(value));
    }
    await setCount('shelves',2);await setCount('drawers',1);await setCount('doors',2);
    await activate(tab('finishes'));
    const exterior=setting('exteriorFinish');
    const expectedFinish=await exterior.locator('option').last().getAttribute('value');
    await exterior.selectOption(expectedFinish);
    await activate(tab('review'));
    const overflow=await section.evaluate(node=>node.scrollWidth-node.clientWidth);
    assert.ok(overflow<=1,JSON.stringify({...viewport,overflow}));
    await activate(apply);await section.waitFor({state:'hidden'});
    await openCanvasTools(page,'files');
    const [download]=await Promise.all([page.waitForEvent('download'),btn(page,'save').click()]);
    const project=core.parseProject(await require('node:fs/promises').readFile(await download.path(),'utf8'));
    assert.ok(project.parts.length>10);
    assert.ok(project.parts.every(part=>part.pose&&part.furnitureUnit));
    assert.ok(project.parts.some(part=>part.finish===expectedFinish));
    for(const name of tap?['خانة 1 · باب 2','خانة 1 · درج 1 · قاع الدرج','خانة 1 · رف 2']:['Bay 1 · Door 2','Bay 1 · Drawer 1 · Drawer bottom','Bay 1 · Shelf 2']){
      assert.ok(project.parts.some(part=>part.name===name),name);
    }
    const spans=project.parts.map(core.assemblyXRange);
    const span=Math.max(...spans.map(x=>x[1]))-Math.min(...spans.map(x=>x[0]));
    assert.ok(Math.abs(span-2230)<1e-5,'export width '+span);
    assert.equal(await page.locator('.cad-board [data-cad-shape]').count(),project.parts.length);
  }
});

test('leaving Bedrooms while the wardrobe studio loads cannot mount it into another category',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false,chooseAllShapes:false});
  let resume,seen;
  const pending=new Promise(resolve=>{seen=resolve;});
  const gate=new Promise(resolve=>{resume=resolve;});
  await page.route('**/modules/cad/bedroom-studio.mjs*',async route=>{
    seen();await gate;await route.fallback();
  });
  let editorFetches=0;
  page.on('request',request=>{if(request.url().includes('bedroom-studio.mjs'))editorFetches++;});
  await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  const gallery=page.locator('[data-wardrobe-showroom]');
  const design=gallery.locator('[data-showroom-design=custom]');
  await gallery.locator('[data-shape-browse=all]').tap();await design.waitFor();
  assert.equal(editorFetches,0,'the gallery and its product cards do not wait for the editor module');
  assert.equal(await page.locator('[data-wardrobe-studio]').count(),0);
  await design.tap();await pending;
  assert.equal(await design.getAttribute('aria-busy'),'true');
  const section=page.locator('.cad-category-page');
  await section.locator('[data-cad-action=categoryBack]').tap();
  await gallery.locator('[data-shape-browse=all]').waitFor();
  await section.locator('[data-cad-action=categoryBack]').evaluate(b=>b.click());
  await page.locator('.cad-category-card[data-cad-category=tv-stand]').tap();
  const received=page.waitForResponse(response=>response.url().includes('bedroom-studio.mjs'));
  resume();await received;
  await section.locator('[data-cad-action=openTv200]').waitFor();
  assert.equal(await page.locator('[data-wardrobe-studio]').count(),0);
  await section.locator('[data-cad-action=categoryBack]').tap();
  await enterWardrobe(page);
  await section.locator('[data-wardrobe-field=width]').waitFor();
});

test('bedroom workshop downloads editable settings and a consistent project pack and exposes the CNC layout',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const core=require('../cad-core.js');
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const read=file=>file.path().then(path=>require('node:fs/promises').readFile(path));
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const dimensions=studio.locator('[data-wardrobe-tab=dimensions]');
  const review=studio.locator('[data-wardrobe-tab=review]');
  const width=studio.locator('[data-wardrobe-field=width]');
  const original=await width.inputValue();
  const apply=studio.locator('[data-cad-action=applyWardrobe]'),room=studio.locator('[data-cad-action=categoryRoomAR]');
  assert.equal(await apply.isVisible(),false);
  assert.equal(await room.isVisible(),false);
  const remaining=await studio.evaluate(el=>{
    const sheet=el.querySelector('.cad-wardrobe-controls'),panel=el.querySelector('[data-wardrobe-sheet="'+el.dataset.wardrobePanel+'"]');
    const travel=sheet.querySelector('.cad-wardrobe-stepbar').getBoundingClientRect().height;
    return sheet.getBoundingClientRect().bottom-panel.getBoundingClientRect().bottom-travel;
  });
  assert.ok(remaining<35,'unused bottom margin in size panel: '+remaining);
  await review.tap();
  const name=studio.locator('[data-wardrobe-name]'),projectName='غرفة ليان';
  // Linux WebKit substitutes underscores in the suggested download name.
  // The JSON and the reopened editor must still retain the original spaces.
  const downloadName=process.platform==='linux'&&process.env.BROWSER_ENGINE==='webkit'?projectName.replaceAll(' ','_'):projectName;
  assert.equal(await apply.evaluate(el=>el.closest('[role=tabpanel]')?.contains(el)),true);
  assert.equal(await room.evaluate(el=>el.closest('[role=tabpanel]')?.contains(el)),true);
  await name.fill(projectName);
  const [saved]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-wardrobe-file=save]').tap()]);
  const file=await read(saved);
  assert.equal(saved.suggestedFilename(),downloadName+'.markwardrobe.json');
  assert.equal(JSON.parse(file).name,projectName);
  assert.equal(JSON.parse(file).spec.width,Number(original));
  await name.fill('مؤقت');
  await dimensions.tap();await width.fill('2110');await review.tap();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await chooser.setFiles({name:saved.suggestedFilename(),mimeType:'application/json',buffer:file});
  await studio.getByText('تم فتح تصميم الخزانة.',{exact:true}).waitFor();
  assert.equal(await name.inputValue(),projectName);
  await dimensions.tap();assert.equal(await width.inputValue(),original);
  await review.tap();
  const [packed]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  assert.equal(packed.suggestedFilename(),downloadName+'.zip');
  const archive=unzipSync(await read(packed));
  assert.equal(JSON.parse(strFromU8(archive['Wardrobe.markwardrobe.json'])).name,projectName);
  assert.equal(JSON.parse(strFromU8(archive['Wardrobe.markwardrobe.json'])).spec.width,Number(original));
  const project=core.parseProject(strFromU8(archive['Wardrobe.markcad.json']));
  assert.ok(project.parts.length>10);
  const csv=strFromU8(archive['Parts.csv']).trim().split('\r\n');
  assert.equal(csv.length,project.parts.length+1);
  await studio.locator('[data-cad-action=wardrobeCnc]').tap();
  const dialog=page.locator('dialog.cad-sheet-dialog[open]');
  await dialog.locator('[data-cad-action=sheetLayout]').tap();
  await dialog.locator('.cad-sheet-preview svg').first().waitFor();
  const [cut]=await Promise.all([page.waitForEvent('download'),dialog.locator('[data-cad-action=exportDxf]').first().tap()]);
  assert.ok(core.importDxf((await read(cut)).toString('utf8')).parts.length>1);
});

async function waitForAdaptiveRoom(studio){
  // Preset changes can leave the previous model visible while the new GLB loads.
  // Start the camera checks only when the new host has committed its revision.
  const room=studio.locator('[data-wardrobe-material-view][aria-busy=false][aria-hidden=false] model-viewer[data-state=ready][data-room-preset=adaptive]');
  const failed=studio.locator('[data-wardrobe-realistic][aria-pressed=false]');
  await room.or(failed).waitFor({state:'attached',timeout:process.env.CI?90000:45000});
  assert.equal(await failed.count(),0,'adaptive room renderer reverted to the drawing');
  await room.waitFor({state:'visible'});
  return studio.locator('model-viewer[data-state=ready][data-room-preset=adaptive]');
}

async function saveWardrobePreview(page,trigger){
  const modal=page.locator('[data-wardrobe-still-gallery][open]');
  const premature=[];const track=download=>premature.push(download);
  page.on('download',track);
  // Wait for the review panel to settle and verify the touch hits the actual
  // command, not the fixed footer. Report a failed render as soon as it ends.
  await trigger.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await trigger.evaluate(el=>el.addEventListener('click',()=>{el.dataset.testCaptured='1';},{once:true}));
  await trigger.tap();
  await page.waitForFunction(el=>el.dataset.testCaptured==='1',await trigger.elementHandle(),{timeout:5000});
  await page.waitForFunction(el=>!el.hasAttribute('aria-busy'),await trigger.elementHandle(),{timeout:process.env.CI?150000:130000});
  const failure=await trigger.evaluate(el=>[el.dataset.captureError,el.parentElement.querySelector('[role=status]')?.textContent,innerWidth,innerHeight]);
  assert.ok(await modal.isVisible(),'still preview did not open '+JSON.stringify(failure));
  await modal.locator('img').evaluate(img=>img.decode());
  page.off('download',track);assert.equal(premature.length,0);
  const [download]=await Promise.all([page.waitForEvent('download'),modal.locator('[data-still-action=save]').tap()]);
  await modal.locator('[data-still-action=close]').tap();
  await modal.waitFor({state:'hidden'});
  return download;
}

test('bedroom Details downloads a named 1440 by 1200 studio PNG and the same wardrobe remains editable',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),details=studio.locator('[data-wardrobe-tab=review]');
  await details.tap();
  const name=studio.locator('[data-wardrobe-name]'),projectName='خزانة رنا';
  const downloadName=process.platform==='linux'&&process.env.BROWSER_ENGINE==='webkit'?projectName.replaceAll(' ','_'):projectName;
  await name.fill(projectName);
  const photo=studio.locator('[data-wardrobe-photo]');
  const download=await saveWardrobePreview(page,photo);
  assert.equal(download.suggestedFilename(),downloadName+'-studio.png');
  const bytes=await require('node:fs/promises').readFile(await download.path());
  assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  assert.equal(bytes.toString('ascii',12,16),'IHDR');
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[1440,1200]);
  if(process.env.CAD_HOME_CAPTURE)await download.saveAs(path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-538-studio-photo.png'));
  await studio.getByText(/صورة الاستوديو جاهزة/).waitFor();
  const dimensions=studio.locator('[data-wardrobe-tab=dimensions]');
  await dimensions.tap();
  const width=studio.locator('[data-wardrobe-field=width]');
  await width.fill('1950');await width.press('Tab');
  await details.tap();assert.equal(await name.inputValue(),projectName);
  await dimensions.tap();assert.equal(await width.inputValue(),'1950');
  assert.equal(await page.locator('[data-wardrobe-photo-renderer]').count(),0);
});

test('wardrobe realistic materials render on the actual model and support phone orbit, pinch and rapid finish changes',async t=>{
  if(process.env.BROWSER_ENGINE&&process.env.BROWSER_ENGINE!=='chromium')return t.skip('CDP touch events require Chromium');
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const missing=[];page.on('requestfailed',req=>missing.push(new URL(req.url()).pathname));
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  // No user interaction after entering the bedroom section: its first resolved render must be PBR.
  const viewer=studio.locator('model-viewer[data-wardrobe-renderer][data-state=ready]');
  await page.waitForFunction(()=>{
    const v=document.querySelector('model-viewer[data-wardrobe-renderer]');
    return v?.loaded&&v.dataset.state==='ready'&&v.model?.materials.length;
  },null,{timeout:20000}).catch(async error=>{
    throw new Error(JSON.stringify({reason:error.message,missing,message:await studio.locator('.cad-wardrobe-render-status').textContent()}));
  });
  assert.equal(await studio.getAttribute('data-wardrobe-renderer'),'realistic');
  const surface=await viewer.evaluate(v=>({
    name:v.model.materials.map(m=>m.name),textured:v.model.materials.some(m=>!!m.pbrMetallicRoughness.baseColorTexture?.texture),
    size:v.getDimensions(),pixels:v.shadowRoot.querySelector('canvas')?.width
  }));
  assert.ok(surface.size.x>1&&surface.size.y>1&&surface.textured&&surface.pixels>0,JSON.stringify(surface));
  const stageSize=()=>viewer.evaluate(v=>[v.offsetWidth,v.offsetHeight]);
  const initialStageSize=await stageSize();
  const layoutPanel=studio.locator('[data-wardrobe-sheet=layout]');
  assert.equal(await layoutPanel.isVisible(),false);
  for(const tab of ['layout','doors','finishes','dimensions']){
    await studio.locator('[data-wardrobe-tab='+tab+']').tap();
    assert.deepEqual(await stageSize(),initialStageSize,'tab switches reuse the same view dimensions');
    assert.equal(await layoutPanel.isVisible(),tab==='layout');
  }
  await viewer.scrollIntoViewIfNeeded();
  const rect=await viewer.boundingBox();
  assert.ok(rect.width>=180&&rect.height>=100,JSON.stringify(rect));
  const cx=Math.round(rect.x+rect.width/2),cy=Math.round(rect.y+rect.height/2);
  const initialBays=await studio.getAttribute('data-wardrobe-open-bays');
  const hit=await viewer.evaluate((v,[x,y])=>Boolean(v.positionAndNormalFromPoint(x,y)),[cx,cy]);
  assert.ok(hit,'the centre of the loaded model hits a real rendered surface');
  const visiblePulls=()=>viewer.evaluate(async v=>{
    const bytes=await (await fetch(v.src)).arrayBuffer(),length=new DataView(bytes).getUint32(12,true);
    const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length)));
    return Object.fromEntries(gltf.meshes.flatMap(mesh=>mesh.primitives.filter(p=>p.extras?.accessory==='display-pull').map(p=>[
      p.extras.partId,gltf.accessors[p.attributes.POSITION].min
    ])));
  });
  const initialPulls=await visiblePulls();
  assert.ok(Object.keys(initialPulls).length>=2,'loaded GLB contains independent, door-mounted pulls');
  const initialZ=await viewer.evaluate((v,[x,y])=>{
    window.originalWardrobeViewer=v;v.jumpCameraToGoal();
    return v.positionAndNormalFromPoint(x,y).position.z;
  },[cx,cy]);
  const oldSrc=await viewer.evaluate(v=>v.src);
  const waitForDoorDepth=restored=>page.waitForFunction(({x,y,z,restored})=>{
    const v=document.querySelector('model-viewer[data-wardrobe-renderer][data-state=ready]');
    const hit=v?.positionAndNormalFromPoint(x,y);
    if(!hit||v.dataset.doorMotion!=='idle')return false;
    const delta=Math.abs(hit.position.z-z);
    return restored?delta<.012:delta>.035;
  },{x:cx,y:cy,z:initialZ,restored});
  await page.touchscreen.tap(cx,cy);
  await page.waitForFunction(before=>document.querySelector('[data-wardrobe-studio]').dataset.wardrobeOpenBays!==before,initialBays);
  await waitForDoorDepth(false);
  await page.touchscreen.tap(cx,cy);
  await page.waitForFunction(before=>document.querySelector('[data-wardrobe-studio]').dataset.wardrobeOpenBays===before,initialBays);
  await waitForDoorDepth(true);
  assert.equal(await viewer.evaluate(v=>v===window.originalWardrobeViewer),true);
  assert.equal(await viewer.evaluate(v=>v.src),oldSrc,'hinges reuse the loaded scene');
  assert.ok(await viewer.evaluate(v=>v.availableAnimations.some(name=>name.startsWith('mark-hinge-'))));
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.touchscreen.tap(cx,cy);
  await page.waitForFunction(()=>window.originalWardrobeViewer.dataset.doorMotion==='moving');
  await page.touchscreen.tap(cx,cy);
  await waitForDoorDepth(true);
  assert.equal(await studio.getAttribute('data-wardrobe-open-bays'),initialBays);
  await page.emulateMedia({reducedMotion:'reduce'});
  const session=await page.context().newCDPSession(page);
  const touch=(type,pts)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([id,x,y])=>({id,x,y,radiusX:5,radiusY:5,force:1}))});
  const orbit=await viewer.evaluate(v=>v.getCameraOrbit().theta);
  await touch('touchStart',[[1,cx-32,cy]]);
  for(let i=1;i<=6;i++)await touch('touchMove',[[1,cx-32+10*i,cy-i]]);
  await touch('touchEnd',[]);
  await page.waitForFunction(start=>Math.abs(document.querySelector('model-viewer[data-wardrobe-renderer]').getCameraOrbit().theta-start)>.025,orbit);
  const zoom=await viewer.evaluate(v=>[v.getCameraOrbit().radius,v.getFieldOfView()]);
  await touch('touchStart',[[1,cx-15,cy],[2,cx+15,cy]]);
  for(let i=1;i<=6;i++)await touch('touchMove',[[1,cx-15-5*i,cy],[2,cx+15+5*i,cy]]);
  await touch('touchEnd',[]);
  await page.waitForFunction(([radius,fov])=>{
    const m=document.querySelector('model-viewer[data-wardrobe-renderer]');
    return Math.abs(m.getCameraOrbit().radius-radius)>.01||Math.abs(m.getFieldOfView()-fov)>.25;
  },zoom);
  await studio.locator('[data-wardrobe-tab=finishes]').tap();
  await activateWardrobeTool(studio,'[data-wardrobe-lighting]',light=>light.selectOption('soft'));
  assert.equal(await viewer.getAttribute('environment-image'),'neutral');
  await activateWardrobeTool(studio,'[data-wardrobe-lighting]',light=>light.selectOption('studio'));
  assert.match(await viewer.getAttribute('environment-image'),/studio_small_09_1k[.]hdr$/);
  const inspected=await viewer.evaluate(async v=>{
    // Wait for the simulated pinch to settle before using its zoom as the comparison baseline.
    let last=0,stable=0;
    for(let i=0;i<120&&stable<4;i++){
      await new Promise(requestAnimationFrame);const r=v.getCameraOrbit().radius;
      stable=Math.abs(last-r)<1e-5?stable+1:0;last=r;
    }
    return [v.getCameraOrbit().radius,v.getFieldOfView()];
  });
  const pick=finish=>studio.locator('[data-wardrobe-surface=exteriorFinish][data-wardrobe-swatch='+finish+']');
  await pick('turkish-walnut').tap();await pick('oak').tap();await pick('american-walnut').tap();
  await page.waitForFunction(()=>{
    const v=document.querySelector('model-viewer[data-wardrobe-renderer]');
    return v?.loaded&&v.dataset.state==='ready'&&v.model.materials.some(m=>m.name==='american-walnut'&&m.pbrMetallicRoughness.baseColorTexture?.texture);
  },null,{timeout:45000});
  const afterSwatch=await viewer.evaluate(v=>[v.getCameraOrbit().radius,v.getFieldOfView()]);
  assert.ok(afterSwatch.every((value,i)=>Math.abs(value-inspected[i])<.05),JSON.stringify({inspected,afterSwatch}));
  await pick('matte-greige').tap();
  await page.waitForFunction(()=>{
    const v=document.querySelector('model-viewer[data-wardrobe-renderer][data-state=ready]');
    return v?.loaded&&v.model.materials.some(m=>m.name==='matte-greige'&&!m.pbrMetallicRoughness.baseColorTexture?.texture);
  },null,{timeout:45000});
  const beforeDrag=await viewer.evaluate(v=>v.src);
  await pick('oak').tap();
  const box=await viewer.boundingBox(),x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
  await touch('touchStart',[[1,x-24,y]]);
  try{
    await touch('touchMove',[[1,x-5,y]]);
    await page.waitForFunction(()=>document.querySelector('model-viewer[data-wardrobe-renderer][data-state=loading]')?.loaded);
    await touch('touchMove',[[1,x+20,y]]);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await viewer.evaluate(v=>v.src),beforeDrag,'a ready replacement must wait for the orbit gesture to finish');
  }finally{await touch('touchEnd',[]);}
  await page.waitForFunction(source=>{
    const v=document.querySelector('model-viewer[data-wardrobe-renderer][data-state=ready]');
    return v?.loaded&&v.src!==source&&v.model.materials.some(m=>m.name==='oak');
  },beforeDrag);
  await leaveWardrobe(page);
  await page.locator('.cad-category-card[data-cad-category=tv-stand]').tap();
  await page.locator('[data-cad-action=openTv200]').waitFor();
  assert.equal(await page.locator('model-viewer[data-wardrobe-renderer]').count(),0);
});

test('bedroom shape picker confirms a corner, restores its saved return wing and preserves the main run when switching back',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  const dialog=page.locator('[data-wardrobe-type-picker]');
  const galleryShape=page.locator('[data-showroom-type]');
  const choose=key=>dialog.locator('[data-wardrobe-type-option='+key+']');
  await galleryShape.tap();
  assert.equal(await dialog.evaluate(d=>d.matches(':modal')),true);
  await dialog.locator('img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
  await choose('corner').check();
  await dialog.locator('[data-wardrobe-type-close]').tap();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await galleryShape.evaluate(button=>button===document.activeElement),true);
  await galleryShape.tap();
  assert.equal(await choose('straight').isChecked(),true);
  await choose('corner').check();
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-538-type-picker-390.png')});
  await dialog.locator('[data-wardrobe-type-confirm]').tap();
  const studio=page.locator('[data-wardrobe-studio][data-wardrobe-type=corner]');
  const review=page.locator('[data-wardrobe-tab=review]'),dimensions=page.locator('[data-wardrobe-tab=dimensions]');
  const width=page.locator('[data-wardrobe-field=width]'),shape=page.locator('[data-wardrobe-type-trigger]');
  await studio.waitFor();
  const initial=await width.inputValue();
  await studio.locator('button[data-wardrobe-wall=return]').tap();
  await width.fill('1650');await width.press('Tab');
  await studio.locator('button[data-wardrobe-wall=main]').tap();
  assert.equal(await width.inputValue(),initial);
  await review.tap();
  const [saved]=await Promise.all([page.waitForEvent('download'),page.locator('[data-wardrobe-file=save]').tap()]);
  const bytes=require('node:fs').readFileSync(await saved.path()),spec=JSON.parse(bytes).spec;
  assert.equal(spec.returnWing.width,1650);assert.equal(spec.width,Number(initial));
  await dimensions.tap();await shape.tap();
  await choose('straight').check();
  assert.equal(await dialog.locator('[role=status]').isVisible(),true);
  await page.keyboard.press('Escape');
  assert.equal(await shape.evaluate(b=>b===document.activeElement),true);
  assert.equal(await studio.count(),1,'Escape keeps the return wing');
  await shape.tap();await choose('straight').check();
  await dialog.locator('[data-wardrobe-type-confirm]').tap();
  assert.equal(await studio.count(),0);
  assert.equal(await width.inputValue(),initial);
  await review.tap();
  const [upload]=await Promise.all([page.waitForEvent('filechooser'),page.locator('[data-wardrobe-file=open]').tap()]);
  await upload.setFiles({name:saved.suggestedFilename(),mimeType:'application/json',buffer:bytes});
  await studio.waitFor();await dimensions.tap();
  await studio.locator('button[data-wardrobe-wall=return]').tap();
  assert.equal(await width.inputValue(),'1650');
  await studio.locator('model-viewer[data-state=ready][data-room=true]').waitFor({timeout:30000});
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-538-corner-390.png')});
  await studio.locator('[data-wardrobe-tool=projection]').tap();
  const drawing=studio.locator('[data-wardrobe-elevation]');
  await drawing.waitFor();
  assert.equal(await drawing.locator('g[data-bedroom-wall=return]').count(),spec.returnWing.bays.length);
  assert.equal(await drawing.locator('g[data-bedroom-wall=main]').count(),spec.bays.length);
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-538-corner-plan-390.png')});
});

test('bedroom shape picker shows both illustrated plans and full actions on phones, landscape and desktop',async t=>{
  for(const [width,height,language] of [[320,640,'ar'],[390,844,'ar'],[740,360,'en'],[1366,768,'en']]){
    const page=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false});
    await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
    await page.locator('[data-showroom-type]').tap();
    const dialog=page.locator('[data-wardrobe-type-picker]');
    const geometry=await dialog.evaluate(async el=>{
      const images=[...el.querySelectorAll('svg[data-wardrobe-card-art=shape]')];
      return {
        plans:images.map(image=>image.querySelector('[data-wardrobe-art-detail=footprint]').tagName.toLowerCase()),
        fitted:images.every(image=>{
          const frame=image.parentElement.getBoundingClientRect(),rect=image.getBoundingClientRect(),style=getComputedStyle(image);
          return rect.width>100&&Math.abs(rect.width-frame.width)<1&&Math.abs(rect.height-frame.height)<1&&parseFloat(style.paddingLeft)>=7;
        }),
        compactChecks:[...el.querySelectorAll('label')].every(label=>{
          const check=label.querySelector('.cad-wardrobe-type-check').getBoundingClientRect(),title=label.querySelector('strong').getBoundingClientRect();
          const radio=label.querySelector('input');
          return check.width<=20&&check.height<=20&&check.top<title.bottom&&check.bottom>title.top&&getComputedStyle(radio).opacity==='0';
        }),
        fullButtons:[...el.querySelectorAll('button')].every(button=>{
          const r=button.getBoundingClientRect();
          return r.height>=44&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;
        }),
        overflow:el.scrollWidth>el.clientWidth
      };
    });
    assert.deepEqual(geometry.plans,['rect','path']);
    assert.ok(geometry.fitted);assert.ok(geometry.compactChecks);assert.ok(geometry.fullButtons);assert.equal(geometry.overflow,false);
    await dialog.locator('[data-wardrobe-type-option=corner]').check();
    if(process.env.CAD_TYPE_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_TYPE_CAPTURE,'Wardrobe-Shape-'+(process.env.BROWSER_ENGINE||'edge')+'-'+width+'.png')});
    if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-538-type-picker-'+width+'.png')});
    await dialog.locator('[data-wardrobe-type-cancel]').tap();
    await page.close();
  }
});

test('new MARK wardrobes open an interactive room after a 2D draft, and studio supports touch pitch',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),gallery=page.locator('[data-wardrobe-showroom]');
  const viewer=studio.locator('model-viewer[data-state=ready]');
  await viewer.waitFor({timeout:40000});
  assert.equal(await viewer.getAttribute('data-room'),'true');
  const isChromium=!process.env.BROWSER_ENGINE||process.env.BROWSER_ENGINE==='chromium';
  const client=isChromium?await page.context().newCDPSession(page):null;
  async function drag(dx,dy){
    const r=await viewer.boundingBox(),x=r.x+r.width*.48,y=r.y+r.height*.42;
    for(let i=0;i<=5;i++){
      await client.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{id:1,x:x+i*dx/5,y:y+i*dy/5}]});
      await page.evaluate(()=>new Promise(requestAnimationFrame));
    }
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  async function angle(axis){return viewer.evaluate((v,a)=>v.getCameraOrbit()[a],axis);}
  if(client){
    const initial=await angle('theta');await drag(65,0);
    await page.waitForFunction(a=>Math.abs(document.querySelector('model-viewer[data-state=ready]').getCameraOrbit().theta-a)>.03,initial);
  }

  async function checkRearOrbit(){
    await viewer.evaluate(v=>{
      const {phi,radius}=v.getCameraOrbit();
      v.cameraOrbit='375deg '+phi+'rad '+radius+'m';
    });
    await page.waitForFunction(()=>Math.cos(document.querySelector('model-viewer[data-state=ready]').getCameraOrbit().theta)>.95);
    const hit=await viewer.evaluate(v=>{
      const rect=v.getBoundingClientRect();
      const hit=v.positionAndNormalFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
      return {normal:hit?.normal.z,z:hit?.position.z};
    });
    assert.ok(hit.normal>.9&&hit.z>0&&hit.z<.5,JSON.stringify(hit));
  }
  await checkRearOrbit();
  await activateWardrobeTool(studio,'[data-wardrobe-backdrop-select]',el=>el.selectOption('studio'));
  await studio.locator('model-viewer[data-state=ready][data-room=false]').waitFor({timeout:30000});
  assert.equal(await viewer.getAttribute('touch-action'),'none');
  assert.ok(await viewer.evaluate(v=>v.model.materials.some(m=>m.name==='Mark studio / Floor')));
  await checkRearOrbit();
  if(client){
    const before=await angle('phi');await drag(0,60);
    await page.waitForFunction(a=>Math.abs(document.querySelector('model-viewer[data-state=ready]').getCameraOrbit().phi-a)>.03,before);
  }
  await activateWardrobeTool(studio,'[data-wardrobe-tool=projection]');
  await page.locator('[data-wardrobe-studio][data-wardrobe-projection="2d"]').waitFor({timeout:3500});
  assert.equal(await studio.getAttribute('data-wardrobe-projection'),'2d');
  await studio.locator('[data-wardrobe-gallery-toggle]').tap();await gallery.locator('[data-showroom-resume]').tap();
  assert.equal(await studio.getAttribute('data-wardrobe-projection'),'2d');
  await studio.locator('[data-wardrobe-gallery-toggle]').tap();await gallery.locator('[data-showroom-design=custom]').tap();
  assert.equal(await studio.getAttribute('data-wardrobe-projection'),'3d');
  await studio.locator('model-viewer[data-state=ready][data-room=true]').waitFor({timeout:30000});
  assert.equal(await viewer.evaluate(v=>Boolean(v.closest('[inert]'))),false);
});

test('bedroom room camera keeps the wardrobe anchored and separates door taps, retraced drags and two-finger zoom',async t=>{
  if(process.env.BROWSER_ENGINE&&process.env.BROWSER_ENGINE!=='chromium')return t.skip('CDP touch events require Chromium');
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  // The porcelain floor and mineral plaster belong to the linen room.
  await page.evaluate(()=>localStorage.setItem('markcad.wardrobe.room','linen'));
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const viewer=studio.locator('model-viewer[data-wardrobe-renderer][data-state=ready]');
  await viewer.waitFor({timeout:30000});
  const camera=key=>activateWardrobeTool(studio,'[data-wardrobe-camera="'+key+'"]');
  const bays=()=>studio.getAttribute('data-wardrobe-open-bays');
  const roomMode=value=>activateWardrobeTool(studio,'[data-wardrobe-backdrop-select]',control=>control.selectOption(value));
  const roomState=value=>studio.locator('model-viewer[data-state=ready][data-room="'+value+'"]').waitFor();
  const readCamera=()=>viewer.evaluate(async element=>{
    element.jumpCameraToGoal();
    await new Promise(requestAnimationFrame);
    const {theta,phi,radius}=element.getCameraOrbit(),{x,y,z}=element.getCameraTarget();
    return {theta,phi,radius,x,y,z,fov:element.getFieldOfView()};
  });
  await camera('fit');
  await roomState(true);
  const start=await readCamera(),selected=await bays(),source=await viewer.evaluate(v=>v.src);
  const materials=await viewer.evaluate(v=>v.model.materials.map(material=>material.name));
  assert.ok(materials.includes('Mark room / Porcelain floor')&&materials.includes('Mark room / Mineral plaster'),'floor and wall are part of the loaded 3D scene');
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-538-room-front-390.png')});
  await camera('left');
  const side=await readCamera();
  assert.ok(Math.abs(start.theta-side.theta)>.15,'side view changes the camera azimuth');
  for(const axis of ['x','y','z'])assert.ok(Math.abs(side[axis]-start[axis])<.001,'orbit preserves the focal point');
  assert.equal(await viewer.evaluate(v=>v.src),source,'a camera button reuses the mounted model');
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-538-room-side-390.png')});
  await camera('right');
  await camera('fit');
  const restored=await readCamera();
  for(const key of Object.keys(start))assert.ok(Math.abs(start[key]-restored[key])<.01,'fit restores '+key);
  await viewer.scrollIntoViewIfNeeded();
  const rect=await viewer.boundingBox(),cx=Math.round(rect.x+rect.width/2),cy=Math.round(rect.y+rect.height/2);
  const roomHit=await viewer.evaluate(v=>{
    const r=v.getBoundingClientRect();
    // Probe above and beneath the cabinet at the centre of its bay. Without the
    // room hit filter, the wall/floor x-coordinate alone would toggle that bay.
    for(const left of [.5,.42,.58])for(const top of [.02,.98,.06,.94,.11,.87]){
      const x=Math.round(r.x+left*r.width),y=Math.round(r.y+top*r.height);
      if(document.elementFromPoint(x,y)!==v)continue;
      const material=v.materialFromPoint(x,y)?.name;
      if(material?.startsWith('Mark room / '))return {x,y,material};
    }
    return null;
  });
  assert.ok(roomHit,'a room surface is visible behind or below a bay');
  await page.touchscreen.tap(roomHit.x,roomHit.y);
  assert.equal(await bays(),selected,'touching the room does not actuate the door');
  const session=await page.context().newCDPSession(page);
  async function touch(type,points){
    await session.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([id,x,y])=>({id,x,y,radiusX:4,radiusY:4,force:1}))});
    await page.evaluate(()=>new Promise(requestAnimationFrame));
  }
  await touch('touchStart',[[1,cx,cy]]);
  for(const offset of [14,30,52,30,14,0])await touch('touchMove',[[1,cx+offset,cy]]);
  await touch('touchEnd',[]);
  assert.equal(await bays(),selected,'a drag that returns to the same pixel never toggles a door');
  await camera('fit');await readCamera();
  await touch('touchStart',[[1,cx-20,cy]]);
  await touch('touchStart',[[1,cx-20,cy],[2,cx+20,cy]]);
  for(const spread of [26,34,46])await touch('touchMove',[[1,cx-spread,cy],[2,cx+spread,cy]]);
  await touch('touchEnd',[]);
  const zoomed=await readCamera();
  assert.ok(Math.abs(zoomed.radius-start.radius)>.005||Math.abs(zoomed.fov-start.fov)>.1,'pinch changes the actual camera zoom');
  assert.equal(await bays(),selected,'a two-finger gesture leaves all doors in place');
  await camera('fit');await readCamera();
  const tour=studio.locator('[data-wardrobe-tour]');
  const walk=direction=>studio.locator('[data-wardrobe-walk="'+direction+'"]');
  const eye=({x,y,z,theta,phi,radius})=>[x+radius*Math.sin(phi)*Math.sin(theta),y+radius*Math.cos(phi),z+radius*Math.sin(phi)*Math.cos(theta)];
  await tour.tap();
  await page.waitForFunction(()=>document.querySelector('[data-wardrobe-studio]').dataset.wardrobeNavigation==='walk');
  const entry=await readCamera();
  await walk('forward').tap();
  const advanced=await readCamera();
  assert.ok(Math.hypot(...eye(advanced).map((coordinate,i)=>coordinate-eye(entry)[i]))>.05,'walking translates the camera in the world');
  assert.ok(Math.abs(eye(advanced)[1]-eye(entry)[1])<.02,'walking preserves eye height');
  await walk('right').tap();
  const turned=await readCamera();
  assert.ok(Math.abs(turned.theta-advanced.theta)>.08,'turning looks around');
  assert.ok(Math.hypot(...eye(turned).map((coordinate,i)=>coordinate-eye(advanced)[i]))<.03,'looking around keeps both feet planted');
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-538-room-walk-390.png')});
  await walk('forward').evaluate(button=>{for(let i=0;i<100;i++)button.click();});
  const limit=await readCamera();
  await walk('forward').tap();
  const afterLimit=await readCamera();
  assert.ok(Math.hypot(...eye(afterLimit).map((coordinate,i)=>coordinate-eye(limit)[i]))<.01,'walking into a boundary stops the camera');
  assert.equal(await viewer.evaluate(v=>v.src),source,'walking and turning preserve all scene geometry');
  assert.equal(await bays(),selected,'walking never actuates a door');
  await tour.tap();
  const returned=await readCamera();
  for(const key of Object.keys(start))assert.ok(Math.abs(start[key]-returned[key])<.015,'exiting the tour restores inspection '+key);
  const projection=studio.locator('[data-wardrobe-tool=projection]');
  await tour.tap();
  await projection.tap();await studio.locator('[data-wardrobe-elevation]').waitFor();
  assert.equal(await studio.getAttribute('data-wardrobe-navigation'),'orbit');
  await projection.tap();await viewer.waitFor();
  assert.equal(await viewer.evaluate(v=>v.src),source,'changing projection preserves the model');
  assert.equal(await bays(),selected);
  await tour.tap();await roomMode('studio');await roomState(false);
  assert.equal(await studio.getAttribute('data-wardrobe-navigation'),'orbit');
  assert.ok(await viewer.evaluate(v=>v.model.materials.every(material=>!material.name.startsWith('Mark room / '))));
  await roomMode('room');await roomState(true);
  assert.equal(await bays(),selected);
  t.diagnostic(JSON.stringify({initial:start,side,zoomed,roomHit,walkStart:eye(entry),walkStop:eye(limit)}));
});

test('bedroom window shows its photographed exterior at a separate depth and keeps daylight glazing if the photo cannot load',async t=>{
  for(const withPhoto of [true,false]){
    const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
    await page.evaluate(()=>localStorage.setItem('markcad.wardrobe.room','linen'));
    if(!withPhoto)await page.route('**/room-garden.jpg',r=>r.fulfill({contentType:'image/jpeg',body:Buffer.from('damaged photograph')}));
    await enterWardrobe(page);
    const studio=page.locator('[data-wardrobe-studio]'),viewer=studio.locator('model-viewer[data-state=ready][data-room=true]');
    await viewer.waitFor({timeout:30000});
    const scene=await viewer.evaluate(async v=>{
      const bytes=await (await fetch(v.src)).arrayBuffer(),n=new DataView(bytes).getUint32(12,true);
      const g=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
      const room=g.meshes.find(m=>m.name==='Bedroom architecture');
      const bounds=title=>{
        const prim=room.primitives.find(p=>g.materials[p.material].name===title);
        return prim?g.accessors[prim.attributes.POSITION]:null;
      };
      return {glass:bounds('Mark room / Daylight glazing'),garden:bounds('Mark room / Garden beyond window')};
    });
    assert.ok(scene.glass);
    if(withPhoto)assert.ok(scene.garden.max[2]-scene.glass.max[2]>2);
    else assert.equal(scene.garden,null);
    await studio.locator('[data-wardrobe-tour]').tap();await studio.locator('[data-wardrobe-walk=left]').tap();
    if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-538-window-'+(withPhoto?'garden':'glazing')+'-390.png')});
    await page.close();
  }
});

test('bedroom room tour controls remain reachable on a narrow phone, tablet and desktop',async t=>{
  for(const [width,height,language] of [[360,640,'ar'],[820,1180,'ar'],[1366,768,'en']]){
    const page=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false});
    await enterWardrobe(page);
    const studio=page.locator('[data-wardrobe-studio]'),viewer=studio.locator('model-viewer[data-state=ready][data-room=true]');
    await viewer.waitFor({timeout:30000});
    const tour=studio.locator('[data-wardrobe-tour]');
    await tour.focus();await tour.press('Enter');
    for(const direction of ['forward','back','left','right']){
      const button=studio.locator('[data-wardrobe-walk="'+direction+'"]');
      assert.ok(await button.isVisible());
      const usable=await button.evaluate(el=>{
        const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return r.x>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&el.contains(hit);
      });
      assert.ok(usable,'entire '+direction+' control reachable at '+width);
    }
    const left=studio.locator('[data-wardrobe-walk=left]');
    await left.focus();await left.press('Enter');
    if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-538-tour-'+width+'.png')});
    await tour.focus();await tour.press('Enter');
    await leaveWardrobe(page);
    assert.equal(await page.locator('model-viewer[data-wardrobe-renderer]').count(),0);
    await page.close();
  }
});

test('bedroom person reaches and opens only one selected leaf, ignores repeated activation and cancels when the view changes',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const {personDoorDuration}=await import('../modules/cad/bedroom-person-action.mjs');
  await page.clock.install();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-tab=doors]').tap();
  // Leave room for the right-hand leaf when the test later opens all doors together.
  await studio.locator('[data-wardrobe-bay="1"]').tap();
  await selectDoorOption(studio,'doorLeaves','0');
  await studio.locator('[data-wardrobe-bay="0"]').tap();
  await selectDoorOption(studio,'doorLeaves','2');
  const actor=(key,fn)=>activateWardrobeTool(studio,'[data-wardrobe-person='+key+']',fn);
  await actor('enabled',input=>input.check());
  const viewer=studio.locator('model-viewer[data-state=ready][data-person]:not([data-person=off])');
  await viewer.waitFor({timeout:30000});
  // The public camera ray can hit the person's shirt in front of the handle.
  // Sample the actual rendered hinge and upper-arm objects independently instead.
  await viewer.evaluate(v=>{
    const scene=v[Object.getOwnPropertySymbols(v).find(key=>key.description==='scene')];
    const leaves=[1,2].map(i=>scene.getObjectByName('bay-1-door-'+i+'-hinge'));
    const arms=['upperarm_L','upperarm_R'].map(id=>scene.getObjectByName(id));
    if([...leaves,...arms].some(n=>!n))throw Error('Double-door hinges or articulated arms missing from rendered model');
    const rounded=q=>q.toArray().map(v=>v.toFixed(3)).join(',');
    window.recordDoor=()=>{
      const samples=[];let last=-Infinity;
      function frame(time){
        if(time-last>=12){
          samples.push({angles:leaves.map(n=>Math.abs(n.quaternion.y)),arms:arms.map(n=>rounded(n.quaternion)).join('|')});last=time;
        }
        if(v.isConnected&&v.dataset.personDoorAction==='opening')requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      return samples;
    };
    window.leafPose=()=>leaves.map(n=>Math.abs(n.quaternion.y));
  });
  const command=studio.locator('[data-wardrobe-person=open]');
  // On software WebGL a single dropped frame can span the whole hinge swing.
  // Step the real animation and sample its scene graph on the same browser clock.
  const pauseBeforeAction=async()=>page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+3000));
  await actor('open',async button=>{
    await pauseBeforeAction();
    await button.tap();
    await viewer.evaluate(v=>{if(v.dataset.personDoorAction!=='opening')throw Error('Person did not start');window.doorSamples=window.recordDoor();});
    // Force an overlap while the first command is active, even when the UI uses native disabled.
    await button.evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));
  });
  const stepMs=250;
  for(let frame=0;frame<=Math.ceil(personDoorDuration*1000/stepMs);frame++)await page.clock.fastForward(stepMs);
  await page.clock.resume();
  await page.waitForFunction(()=>document.querySelector('model-viewer[data-state=ready]')?.dataset.personDoorAction==='idle',null,{timeout:16000});
  const opened=(await studio.getAttribute('data-wardrobe-person-opened')||'').split(',').filter(Boolean);
  assert.equal(opened.length,1);
  assert.match(opened[0],/^bay-1-door-[12]$/);
  const side=Number(opened[0].at(-1))-1;
  const samples=await page.evaluate(()=>window.doorSamples),angles=await page.evaluate(()=>window.leafPose());
  const motionEvidence={opened,angles,frames:samples.length,maxYaw:[0,1].map(i=>Math.max(...samples.map(s=>s.angles[i]))),armPoses:new Set(samples.map(s=>s.arms)).size};
  assert.ok(samples.some(s=>s.angles[side]>.06&&s.angles[side]<.65),'selected hinge passes through an intermediate angle '+JSON.stringify(motionEvidence));
  assert.ok(angles[side]>.69&&angles[1-side]<.001,'opened leaf remains open and its mate stays closed');
  assert.ok(samples.every(s=>s.angles[1-side]<.001));
  assert.ok(new Set(samples.map(s=>s.arms)).size>5,'actual upper arm bones articulate through more than five sampled poses');
  await actor('open',async button=>{await pauseBeforeAction();await button.tap()});
  await page.clock.fastForward(stepMs);
  assert.equal(await viewer.getAttribute('data-person-door-action'),'opening');
  await studio.locator('[data-wardrobe-tool=projection]').tap();
  await page.clock.resume();
  await studio.locator('[data-wardrobe-elevation]').waitFor();
  await page.waitForFunction(()=>!document.querySelector('model-viewer[data-person-door-action=opening]'));
  assert.deepEqual((await studio.getAttribute('data-wardrobe-person-opened')||'').split(',').filter(Boolean).sort(),['bay-1-door-1','bay-1-door-2']);
  await studio.locator('[data-wardrobe-tool=projection]').tap();
  await page.emulateMedia({reducedMotion:'reduce'});
  const allDoors=studio.locator('[data-wardrobe-tool=doors]');
  await allDoors.tap();assert.equal(await allDoors.getAttribute('aria-pressed'),'true');
  await allDoors.tap();assert.equal(await allDoors.getAttribute('aria-pressed'),'false');
  assert.equal(await studio.getAttribute('data-wardrobe-person-opened'),'');
  await actor('open',async button=>{
    // A reduced-motion action should settle in a microtask without a tracking gesture.
    await button.tap();
    assert.equal(await viewer.getAttribute('data-person-door-action'),'idle');
  });
  assert.deepEqual((await studio.getAttribute('data-wardrobe-person-opened')||'').split(',').filter(Boolean),opened);
  const still=await viewer.evaluate(async v=>{
    const group=v[Object.getOwnPropertySymbols(v).find(key=>key.description==='scene')];
    const leftArm=group.getObjectByName('upperarm_L'),rightArm=group.getObjectByName('upperarm_R');
    const sample=()=>[...leftArm.quaternion.toArray(),...rightArm.quaternion.toArray()];
    await new Promise(requestAnimationFrame);const initial=sample();
    await new Promise(resolve=>setTimeout(resolve,120));return [initial,sample()];
  });
  assert.deepEqual(still[0],still[1],'reduced motion leaves the rendered arms stationary');
  assert.equal(await viewer.getAttribute('data-person-playing'),'false');
  assert.equal(await studio.locator('[data-wardrobe-person=enabled]').isChecked(),true);
  assert.equal(await studio.locator('[data-wardrobe-person=play]').getAttribute('aria-pressed'),'false');
  assert.equal(await command.count(),1);
});

test('bedroom human scale reference loads on demand, animates the rendered wardrobe scene and supports pause, side, size and hide',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.emulateMedia({reducedMotion:'no-preference'});
  const assetRequests=[];page.on('request',req=>{if(new URL(req.url()).pathname.endsWith('/scale-person-face.glb'))assetRequests.push(req.url());});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const viewer=studio.locator('model-viewer[data-wardrobe-renderer][data-state=ready]');
  await viewer.waitFor({timeout:30000});
  assert.equal(assetRequests.length,0);
  const tool=(key,fn)=>activateWardrobeTool(studio,'[data-wardrobe-person='+key+']',fn);
  await tool('enabled',c=>c.check());
  const waitForPerson=async (side,height)=>{
    await page.waitForFunction(s=>document.querySelector('model-viewer[data-wardrobe-renderer][data-state=ready]')?.dataset.person===s,side,{timeout:30000});
    await viewer.evaluate(async(v,{side,height})=>{
      const deadline=performance.now()+20000;
      while(performance.now()<deadline){
        v=document.querySelector('model-viewer[data-wardrobe-renderer][data-state=ready]');
        if(v?.loaded&&v.dataset.person===side){
          // Changing height can replace the side preview and revoke its blob
          // while WebKit reads it. Only retry a superseded render.
          const src=v.src;
          let b;
          try{b=await (await fetch(src)).arrayBuffer();}
          catch(error){
            if(v.isConnected&&v.src===src)throw error;
            continue;
          }
          if(!v.isConnected||v.src!==src)continue;
          const len=new DataView(b).getUint32(12,true);
          const g=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,len))),node=g.nodes.find(n=>n.name==='Mark scale person');
          if(node?.extras?.height_mm===height&&node.extras.side===side&&g.skins?.length&&v.availableAnimations.includes('mark-person-face'))return;
        }
        await new Promise(resolve=>setTimeout(resolve,80));
      }
      throw new Error('Expected a loaded and correctly scaled figure on '+side+' at '+height+' mm');
    },{side,height});
  };
  const waitForPresent=()=>page.waitForFunction(()=>{
    const v=document.querySelector('model-viewer[data-wardrobe-renderer][data-state=ready]');
    return v?.loaded&&['left','right'].includes(v.dataset.person);
  },null,{timeout:30000});
  await waitForPresent();
  const initial=await viewer.getAttribute('data-person'),other=initial==='left'?'right':'left';
  await waitForPerson(initial,1750);
  const transform=()=>viewer.evaluate(async v=>{
    const b=await (await fetch(v.src)).arrayBuffer(),n=new DataView(b).getUint32(12,true);
    const g=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,n)));
    const {translation,scale}=g.nodes.find(node=>node.name==='Mark scale person');return {translation,scale};
  });
  const original=await transform();
  assert.equal(assetRequests.length,1);
  // A slow WebGL frame can postpone the compatibility click beyond the former
  // 800 ms guard. Deliver it separately and check the menu after both events.
  const more=studio.locator('[data-wardrobe-more]');
  const expanded=await more.evaluate(async button=>{
    const rect=button.getBoundingClientRect(),states=[button.getAttribute('aria-expanded')];
    const point={bubbles:true,cancelable:true,pointerType:'touch',pointerId:7,isPrimary:true,
      clientX:rect.x+rect.width/2,clientY:rect.y+rect.height/2};
    for(const type of ['pointerdown','pointerup'])button.dispatchEvent(new PointerEvent(type,point));
    states.push(button.getAttribute('aria-expanded'));
    await new Promise(resolve=>setTimeout(resolve,950));
    button.dispatchEvent(new MouseEvent('click',{...point,detail:1}));
    return [...states,button.getAttribute('aria-expanded')];
  });
  assert.deepEqual(expanded,['false','true','true'],'a delayed touch click must not close the person controls');
  await tool('side',c=>c.selectOption(other));
  await tool('height',async c=>{await c.fill('185');await c.press('Tab');});
  await waitForPerson(other,1850);
  const changed=await transform();
  assert.ok(Math.abs(changed.translation[0]-original.translation[0])>1&&changed.translation[0]*original.translation[0]<0,JSON.stringify({original,changed}));
  assert.ok(Math.abs(changed.scale[1]/original.scale[1]-185/175)<.001,'reference height scales the skinned mesh');
  const ref=await viewer.evaluate(v=>{window.personViewer=v;return v.src;});
  const play=studio.locator('[data-wardrobe-person=play]');
  if(await play.getAttribute('aria-pressed')!=='true')await tool('play',c=>c.tap());
  await page.waitForFunction(()=>window.personViewer.dataset.personPlaying==='true');
  // Compare exported RGB frames of the actual WebGL scene with a stationary camera.
  const changingFrames=()=>viewer.evaluate(async v=>{
    // A natural glance holds its pose between eye movements.
    const frames=new Set(),end=performance.now()+(v.dataset.personPlaying==='true'?2600:450);
    do{
      frames.add(v.toDataURL('image/png'));
      if(frames.size>1)break;
      await new Promise(resolve=>setTimeout(resolve,90));
    }while(performance.now()<end);
    return frames.size;
  });
  assert.ok(await changingFrames()>1,'the figure moves in the renderer output');
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-538-person-room.png')});
  await tool('play',c=>c.tap());
  await page.waitForFunction(()=>window.personViewer.dataset.personPlaying==='false');
  await viewer.evaluate(async()=>{for(let i=0;i<5;i++)await new Promise(requestAnimationFrame);});
  assert.equal(await changingFrames(),1,'holding the wardrobe and figure still produces the same output');
  assert.equal(await viewer.evaluate(v=>v===window.personViewer&&v.src),ref);
  await tool('play',c=>c.tap());
  await studio.locator('[data-wardrobe-tool=projection]').tap();await studio.locator('[data-wardrobe-elevation]').waitFor();
  await page.waitForFunction(()=>window.personViewer.dataset.personPlaying==='false');
  await studio.locator('[data-wardrobe-tool=projection]').tap();await waitForPresent();
  await page.waitForFunction(()=>window.personViewer.dataset.personPlaying==='true');
  await page.evaluate(()=>{document.documentElement.dataset.wfMotion='reduced';});
  await page.waitForFunction(()=>window.personViewer.dataset.personPlaying==='false');
  assert.equal(await play.getAttribute('aria-pressed'),'false');
  await page.evaluate(()=>{delete document.documentElement.dataset.wfMotion;});
  await tool('enabled',c=>c.uncheck());
  await page.waitForFunction(()=>document.querySelector('model-viewer[data-wardrobe-renderer][data-state=ready]')?.dataset.person==='off');
  await page.emulateMedia({reducedMotion:'reduce'});
  await tool('enabled',c=>c.check());await waitForPresent();
  assert.equal(await viewer.getAttribute('data-person-playing'),'false');
  await leaveWardrobe(page);
  assert.equal(await page.locator('model-viewer[data-wardrobe-renderer]').count(),0);
});

test('cold wardrobe entry displays the selected finish photograph up to the first live 3D frame',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  let release,requested;
  const gate=new Promise(resolve=>{release=resolve;});
  const started=new Promise(resolve=>{requested=resolve;});
  await page.route('**/bedroom-realistic.mjs*',async route=>{
    requested();await gate;await route.fallback();
  });
  await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  const gallery=page.locator('[data-wardrobe-showroom]'),card=gallery.locator('[data-showroom-model=twin]');
  await card.locator('[data-showroom-swatch=turkish-walnut]').tap();
  await gallery.locator('[data-showroom-model=twin][data-showroom-rendered=turkish-walnut]').waitFor();
  const selected=await card.locator('img').evaluate(async img=>{await img.decode();return img.currentSrc;});
  assert.match(selected,/gallery-mark-twin-turkish-walnut\.webp/);
  const studio=page.locator('[data-wardrobe-studio]'),photo=studio.locator('img[data-wardrobe-entry-photo]');
  try{
    await card.locator('[data-showroom-design=twin]').tap();await started;
    await photo.waitFor({timeout:8000});
    assert.equal(await photo.evaluate(async img=>{await img.decode();return img.currentSrc;}),selected);
    assert.equal(await studio.locator('canvas[data-wardrobe-preview]').isVisible(),false);
  }finally{release();}
  await studio.locator('model-viewer[data-state=ready]').waitFor({timeout:40000});
  await photo.waitFor({state:'hidden',timeout:5000});
  await studio.locator('[data-wardrobe-tab=finishes]').tap();
  assert.equal(await studio.locator('[data-wardrobe-field=exteriorFinish]').inputValue(),'turkish-walnut');
});

test('wardrobe retains its CAD preview and editable dimensions if realistic preview cannot load',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  const failed=page.waitForEvent('requestfailed',r=>r.url().includes('/bedroom-realistic.mjs'));
  await page.route('**/bedroom-realistic.mjs*',r=>r.abort());
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  await failed;
  await studio.locator('canvas[data-wardrobe-preview]').waitFor();
  await studio.locator('[data-wardrobe-field=width]').fill('1950');
  await studio.locator('[data-wardrobe-tab=review]').tap();
  assert.equal(await studio.locator('[data-cad-action=applyWardrobe]').isEnabled(),true);
  assert.equal(await studio.getAttribute('data-wardrobe-renderer'),'drawing');
});

test('closing Bedrooms before the realistic renderer loads cannot attach it to a later design',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const section=page.locator('.cad-category-page');
  let begin,release;
  const start=new Promise(resolve=>{begin=resolve;});
  const pause=new Promise(resolve=>{release=resolve;});
  await page.route('**/bedroom-realistic.mjs*',async route=>{begin();await pause;await route.fallback();});
  await enterWardrobe(page);await start;
  await leaveWardrobe(page);await enterWardrobe(page);
  await useFastWardrobeDrawing(section.locator('[data-wardrobe-studio]'));
  const incoming=page.waitForResponse(response=>response.url().includes('/bedroom-realistic.mjs'));
  release();await incoming;
  await section.locator('[data-wardrobe-field=width]').fill('2000');
  assert.equal(await section.locator('[data-wardrobe-studio]').getAttribute('data-wardrobe-renderer'),'drawing');
  assert.equal(await section.locator('model-viewer[data-wardrobe-renderer]').count(),0);
  assert.equal(await section.locator('[data-wardrobe-realistic]').getAttribute('aria-pressed'),'false');
});

test('wardrobe catalogue templates apply their real dimensions and can be restored after a custom edit',async t=>{
  const page=await fixture(t,{width:1024,height:768,language:'tr',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const model=studio.locator('[data-wardrobe-model]');
  await model.waitFor();const ids=await model.locator('option').evaluateAll(opts=>opts.map(o=>o.value).filter(Boolean));
  assert.ok(ids.length>=2);
  const width=studio.locator('[data-wardrobe-field=width]');
  const widthOf=new Map();
  for(const id of ids){
    await model.selectOption(id);
    widthOf.set(id,await width.inputValue());
    assert.equal(await studio.locator('[data-cad-action=applyWardrobe]').isEnabled(),true,id);
  }
  assert.ok(new Set(widthOf.values()).size>1);
  await width.fill('2022');
  assert.equal(await model.inputValue(),'');
  await model.selectOption(ids[0]);assert.equal(await width.inputValue(),widthOf.get(ids[0]));
});

test('opening a wardrobe compartment and pulling its drawers changes only the inspection view',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),canvas=studio.locator('canvas[data-wardrobe-preview]');
  await useFastWardrobeDrawing(studio);
  // Gallery starters include a fitted, segmented back and automatic fittings.
  // Snapshot the actual design before touching any inspection controls.
  const review=studio.locator('[data-wardrobe-tab=review]');
  await review.tap();
  const [saved]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-wardrobe-file=save]').tap()]);
  // Workshop files exclude the room's appearance, which belongs to the preview.
  const {adaptiveRoom,...initial}=JSON.parse(await require('node:fs/promises').readFile(await saved.path(),'utf8')).spec;
  await activateWardrobeTool(studio,'[data-wardrobe-view=exterior]');
  // Exercise the all-doors control before inspecting a single compartment.
  const allDoors=studio.locator('[data-wardrobe-tool=doors]');
  if(await allDoors.getAttribute('aria-pressed')!=='true')await allDoors.tap();
  await allDoors.tap();assert.equal(await studio.getAttribute('data-wardrobe-open-bays'),'');
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  if(await studio.getAttribute('data-wardrobe-projection')==='2d')await studio.locator('[data-wardrobe-tool=projection]').tap();
  if(await allDoors.getAttribute('aria-pressed')==='true')await allDoors.tap();
  await studio.locator('[data-wardrobe-field=bay]').selectOption('1');
  const door=studio.locator('[data-wardrobe-inspect=doors]'),drawer=studio.locator('[data-wardrobe-inspect=drawers]');
  const image=()=>canvas.evaluate(async el=>{await new Promise(requestAnimationFrame);return el.toDataURL();});
  const closed=await image();await door.tap();
  assert.equal(await door.getAttribute('aria-pressed'),'true');
  const open=await image();assert.notEqual(open,closed);
  await drawer.tap();assert.equal(await drawer.getAttribute('aria-pressed'),'true');
  assert.notEqual(await image(),open);
  await door.tap();
  assert.equal(await studio.locator('.cad-wardrobe-warning[data-reason=drawer]').isVisible(),true);
  assert.equal(await drawer.getAttribute('aria-pressed'),'false','retract the obstructing drawer automatically');
  assert.equal(await door.getAttribute('aria-pressed'),'false','then close the door');
  await drawer.tap();
  assert.equal(await door.getAttribute('aria-pressed'),'true','clear the door path before extending an inset drawer');
  assert.equal(await drawer.getAttribute('aria-pressed'),'true');
  await review.tap();
  const [packed]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const files=unzipSync(await require('node:fs/promises').readFile(await packed.path()));
  const actual=JSON.parse(strFromU8(files['Wardrobe.markcad.json']));
  assert.deepEqual(JSON.parse(strFromU8(files['Wardrobe.markwardrobe.json'])).spec,initial);
  const {buildWardrobe}=await import('../modules/cad/bedroom-wardrobe.mjs');
  const expected=buildWardrobe(initial);
  assert.deepEqual(actual.parts.map(part=>part.id).sort(),expected.map(part=>part.id).sort());
  for(const part of actual.parts){
    const source=expected.find(p=>p.id===part.id);assert.ok(source,part.id);
    assert.deepEqual(part.pose,source.pose,part.id);
  }
});

test('an older bedroom design opens with no hardware and keeps hardware drill files out of its CNC plan',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const core=require('../cad-core.js');
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const design={
    format:'mark-wardrobe-design',version:1,units:'mm',
    spec:{width:590,height:2200,depth:450,back:true,interiorFinish:'plywood',exteriorFinish:'oak',
      bays:[{weight:1,shelves:2,drawers:1,doors:1,rail:false}]}
  };
  await studio.locator('[data-wardrobe-tab=review]').tap();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await chooser.setFiles({name:'previous.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(design))});
  await studio.getByText('تم فتح تصميم الخزانة.',{exact:true}).waitFor();
  await studio.locator('[data-cad-action=wardrobeCnc]').tap();
  const dialog=page.locator('dialog.cad-sheet-dialog[open]');
  await dialog.locator('[data-cad-action=sheetLayout]').tap();
  await dialog.locator('.cad-sheet-preview').first().waitFor();
  assert.equal(await dialog.locator('[data-cad-action=blumSheetPack]:visible').count(),0);
  const [dxf]=await Promise.all([page.waitForEvent('download'),dialog.locator('[data-cad-action=exportDxf]').first().tap()]);
  const source=await require('node:fs/promises').readFile(await dxf.path(),'utf8');
  assert.ok(core.importDxf(source).ok);
  assert.doesNotMatch(source,/BLUM_(TOP|BOTTOM)_D/);
});

function rawDxfEntities(source){
  const groups=source.trim().split(/\r?\n/),records=[];
  let entities=false,current=null;
  for(let i=0;i<groups.length;i+=2){
    const code=Number(groups[i]),value=groups[i+1];
    if(!entities){if(code===2&&value==='ENTITIES')entities=true;continue;}
    if(code===0&&value==='ENDSEC')break;
    if(code===0){current={kind:value};records.push(current);}
    else if(current)current[code]=value;
  }
  return records;
}

test('Blum hinge CNC package carries independently located blind cup and plate holes on the correct sheet faces',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  const core=require('../cad-core.js');
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-tab=review]').tap();
  await studio.locator('[data-wardrobe-tab=hardware]').tap();
  await chooseWardrobeFitting(studio,'hinge','blum-clip-110-screw');
  assert.equal(await studio.locator('[data-wardrobe-fitting-option=blum-clip-110-screw]').getAttribute('aria-pressed'),'true');
  assert.ok(await studio.locator('.cad-wardrobe-list bdi').filter({hasText:'609.1500'}).count());
  await chooseWardrobeFitting(studio,'hinge','none');await chooseWardrobeFitting(studio,'hinge','blum-clip-110-inserta');
  await studio.locator('[data-wardrobe-drill-part]').selectOption('bay-1-door-1|bottom');
  const boreView=studio.locator('[data-wardrobe-drill-preview]');
  await boreView.waitFor();
  assert.ok(await boreView.locator('circle').count()>=6);
  await studio.locator('[data-wardrobe-drill-part]').selectOption('upright-1|top');
  assert.ok(await boreView.locator('circle').count()>=4);
  const supported=studio.locator('[data-cad-action=wardrobeHardwareCnc]');
  assert.equal(await supported.isEnabled(),true);
  await studio.locator('[data-wardrobe-tab=review]').tap();
  await studio.locator('[data-cad-action=wardrobeCnc]').tap();
  const dialog=page.locator('dialog.cad-sheet-dialog[open]');
  await dialog.locator('[data-cad-action=sheetLayout]').tap();
  await dialog.locator('[data-cad-action=blumSheetPack]').first().waitFor();
  const sheetWidth=Number(await dialog.locator('[data-cad-field=sheetWidth]').inputValue());
  const sections=dialog.locator('.cad-sheet-preview:has([data-cad-action=blumSheetPack])');
  let checkedCup=false,checkedPlate=false;
  for(const section of await sections.all()){
    const positions=await section.locator('svg rect.cad-sheet-piece').evaluateAll(nodes=>nodes.map(n=>({
      name:n.querySelector('title').textContent.split(' · ').slice(0,-1).join(' · '),
      x:Number(n.getAttribute('x')),y:Number(n.getAttribute('y'))
    })));
    const [zip]=await Promise.all([page.waitForEvent('download'),section.locator('[data-cad-action=blumSheetPack]').tap()]);
    const bytes=await require('node:fs/promises').readFile(await zip.path());
    if(process.env.CAD_SETUP_CAPTURE)await require('node:fs/promises').writeFile(path.join(process.env.CAD_SETUP_CAPTURE,zip.suggestedFilename()),bytes);
    const archive=unzipSync(bytes);
    const file=(pattern)=>{const key=Object.keys(archive).find(k=>pattern.test(k));return key?strFromU8(archive[key]):'';};
    const csv=file(/drilling\.csv$/).trim().split('\r\n');
    const decode=line=>line.split(',').map(cell=>cell.replace(/^"|"$/g,''));
    const headers=decode(csv[0]);
    assert.deepEqual(headers,['piece','part_id','part_name','set','copy','hardware','role','face','panel_x_mm','panel_y_mm','setup_x_mm','setup_y_mm','diameter_mm','depth_mm']);
    const rows=csv.slice(1).map(line=>Object.fromEntries(decode(line).map((value,i)=>[headers[i],value])));
    assert.ok(rows.every(op=>op.hardware&&op.role&&Number(op.depth_mm)>0));
    assert.ok(file(/setup\.txt$/).length>0);
    function readSetup(pattern){
      const text=file(pattern);assert.ok(text,pattern);
      // The sketch importer must not flatten a blind CAM bore into a through-cut.
      const imported=core.importDxf(text);
      assert.equal(imported.unit,4);
      if(text.includes('\r\nBLUM_'))assert.ok(!imported.ok&&imported.issues.some(issue=>issue.code==='drillingSetups'));
      // Independently decode the ENTITIES section of the delivered NC drawing.
      return rawDxfEntities(text).map(record=>{
        const radius=Number(record[40]);
        return {name:record[8]+' entity',type:record.kind.toLowerCase(),diameter:2*radius,
          x:Number(record[10])-radius,y:Number(record[20])-radius};
      });
    }
    const front=readSetup(/-front\.dxf$/);
    const back=file(/-back\.dxf$/)?readSetup(/-back\.dxf$/):[];
    assert.ok(!back.some(p=>p.name.startsWith('CUT_PROFILES ')));
    function hasBore(parts,layer,fittedX,fittedY,diameter){
      return parts.some(p=>p.name.startsWith(layer+' ')&&p.type==='circle'&&p.diameter===diameter&&
        Math.abs(p.x+p.diameter/2-fittedX)<.002&&Math.abs(p.y+p.diameter/2-fittedY)<.002);
    }
    for(const {name,x,y} of positions){
      if(name==='Bay 1 · Door 1'){
        // Door is drilled on the rear. A full-sheet X flip relocates its 35 mm cup.
        assert.ok(hasBore(back,'BLUM_BOTTOM_D35_Z13',sheetWidth-(x+22.5),y+100,35));
        // Blum TD-032/EN: 45 mm between the two INSERTA bores, with a 9.5 mm setback from the cup axis.
        for(const dy of [-22.5,22.5]){
          const dowel=back.find(p=>p.type==='circle'&&p.diameter===8&&p.name.startsWith('BLUM_BOTTOM_D8_Z')&&
            Math.abs(p.x+4-sheetWidth+x+32)<.002&&Math.abs(p.y+4-y-100-dy)<.002);
          assert.ok(dowel,'missing rear INSERTA fixing bore '+dy);
        }
        assert.ok(!front.some(p=>p.name.startsWith('BLUM_BOTTOM_')));
        assert.ok(rows.some(op=>op.part_id==='bay-1-door-1'&&op.face==='bottom'&&
          Number(op.panel_x_mm)===22.5&&Number(op.panel_y_mm)===100&&Number(op.depth_mm)===13&&
          Math.abs(Number(op.setup_x_mm)-sheetWidth+x+22.5)<.002));
        checkedCup=true;
      }
      if(name==='Side panel 1'){
        // Door starts 2 mm above floor; upright starts at 18. The 32 mm pair straddles the cup centre.
        const firstAxis=y+100+2-18;
        const holes=front.filter(p=>p.type==='circle'&&p.name.startsWith('BLUM_TOP_D5_Z11.5 '));
        for(const expectedY of [firstAxis-16,firstAxis+16]){
          assert.ok(holes.some(p=>Math.abs(p.x+2.5-x-37)<.002&&Math.abs(p.y+2.5-expectedY)<.002));
        }
        checkedPlate=true;
      }
    }
  }
  assert.ok(checkedCup&&checkedPlate,JSON.stringify({checkedCup,checkedPlate}));
});

test('Zikon assembly guide and illustrated stock choices keep preview and machining distinct on touch',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=k=>studio.locator('[data-wardrobe-tab='+k+']');
  await tab('review').tap();await tab('hardware').tap();
  const stock=studio.locator('[data-wardrobe-stock-guide]');
  await stock.locator('summary').tap();
  assert.equal(await stock.locator('[data-wardrobe-stock-measure="18"]').getAttribute('aria-pressed'),'true');
  await stock.locator('[data-wardrobe-stock-measure="12"]').tap();
  assert.match(await stock.innerText(),/Reference only/);
  await stock.locator('summary').tap();
  await chooseWardrobeFitting(studio,'joinery','zikon-808');
  assert.equal(await studio.locator('[data-wardrobe-field=joineryShelves]').isChecked(),false);
  const guide=studio.locator('[data-wardrobe-assembly-guide]');
  await guide.locator(':scope > summary').tap();
  const map=guide.locator('[data-wardrobe-assembly-map]');
  await map.locator('summary').tap();
  await map.getByRole('listitem').first().waitFor();
  assert.match(await map.innerText(),/80/);
  const caps=studio.locator('[data-wardrobe-joinery-caps]');
  assert.equal(await caps.getAttribute('aria-pressed'),'true');
  await caps.tap();
  await waitForWardrobeFittingMeshes(page,{present:['zikon-cam'],absent:['zikon-cap']});
  await caps.tap();
  await waitForWardrobeFittingMeshes(page,{nodeCounts:{
    'zikon-cam':28,'zikon-stud':28,'zikon-insert':28,'zikon-cap':28
  }});
});

test('Zikon selection on a phone preserves fixed shelves on reopening and removes all kit purchases and holes when disabled',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=k=>studio.locator('[data-wardrobe-tab='+k+']');
  const kit=studio.locator('[data-wardrobe-hardware=joinery]'),shelves=studio.locator('[data-wardrobe-field=joineryShelves]');
  const read=async control=>{
    const [file]=await Promise.all([page.waitForEvent('download'),control.tap()]);
    return require('node:fs/promises').readFile(await file.path());
  };
  await tab('review').tap();await tab('hardware').tap();
  assert.equal(await kit.inputValue(),'zikon-808');assert.equal(await shelves.isVisible(),true);
  await chooseWardrobeFitting(studio,'joinery','zikon-808');assert.equal(await shelves.isChecked(),false);
  assert.equal(await studio.locator('[data-wardrobe-joinery-pilot]').isVisible(),false);
  const preview=studio.locator('[data-wardrobe-hardware-preview]');
  assert.equal(await preview.getAttribute('aria-pressed'),'true');
  await shelves.check();await preview.tap();
  assert.equal(await preview.getAttribute('aria-pressed'),'false');
  await tab('review').tap();
  const saved=await read(studio.locator('[data-wardrobe-file=save]'));
  const stored=JSON.parse(saved).spec;assert.equal(stored.joinery,'zikon-808');assert.equal(stored.joineryShelves,true);
  await tab('hardware').tap();await chooseWardrobeFitting(studio,'joinery','none');await tab('review').tap();
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const empty=unzipSync(await read(studio.locator('[data-cad-action=wardrobePack]')));
  assert.ok(Object.keys(empty).every(n=>!/zikon|minifix/i.test(n)));
  assert.ok(!strFromU8(empty['Shopping-list.csv']||new Uint8Array()).includes('ZIKON-808'));
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await chooser.setFiles({name:'808.markwardrobe.json',mimeType:'application/json',buffer:saved});
  await studio.getByText('Design opened.',{exact:true}).waitFor();await tab('hardware').tap();
  assert.equal(await kit.inputValue(),'zikon-808');assert.ok(await shelves.isChecked());
  assert.equal(await preview.getAttribute('aria-pressed'),'true');
  await waitForWardrobeFittingMeshes(page,{present:['zikon-cam','zikon-stud','zikon-insert','zikon-cap']});
  await tab('review').tap();
  const machined=unzipSync(await read(studio.locator('[data-cad-action=wardrobePack]')));
  assert.ok(machined['Zikon-808.json']);
  assert.match(strFromU8(machined['Minifix-edge-bores.csv']),/bay-\d+-shelf-\d+,1,xMax,/);
  await tab('hardware').tap();await preview.tap();await tab('review').tap();
  const hidden=unzipSync(await read(studio.locator('[data-cad-action=wardrobePack]')));
  for(const name of ['Shopping-list.csv','Minifix-edge-bores.csv','Zikon-808.json']){
    assert.ok(machined[name],name);
    assert.deepEqual(hidden[name],machined[name],name);
  }
});

test('wardrobe workshop cards filter by drill setup, expose mating codes and keep cut-only panels in the bundle',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=k=>studio.locator('[data-wardrobe-tab='+k+']');
  await tab('review').tap();await tab('hardware').tap();
  await chooseWardrobeFitting(studio,'joinery','zikon-808');
  await tab('review').tap();await studio.locator('.cad-wardrobe-parts-details > summary').tap();
  await studio.locator('[data-wardrobe-cut-filter=bore]').tap();
  const search=studio.locator('[data-wardrobe-cut-search]');
  await search.fill('upright-4');
  const card=studio.locator('[data-wardrobe-cut-part=upright-4]');
  await card.locator('summary').tap();
  await card.locator('[data-wardrobe-cut-setup=back]').waitFor();
  await card.locator('[data-wardrobe-cut-setup=edge]').waitFor();
  assert.match(await card.locator('[data-wardrobe-cut-mates]').innerText(),/base/);
  await card.locator('[data-wardrobe-cut-inspection] > summary').tap();
  assert.equal(await card.locator('[data-wardrobe-cut-inspection] svg line').count(),2);
  await search.fill('');await studio.locator('[data-wardrobe-cut-filter=supply]').tap();
  assert.ok(await studio.locator('[data-wardrobe-purchased=true]:visible').count()>0);
  assert.equal(await studio.locator('[data-wardrobe-purchased=false]:visible').count(),0);
  await tab('dimensions').tap();await tab('review').tap();
  assert.equal(await studio.locator('[data-wardrobe-cut-filter=supply]').getAttribute('aria-pressed'),'true');
  const [download]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const files=unzipSync(await require('node:fs/promises').readFile(await download.path()));
  const rearBlanks=JSON.parse(strFromU8(files['Rear-rebate.json'])).blanks;
  assert.deepEqual(rearBlanks.map(blank=>blank.partId),['back-1','back-2','back-3']);
  for(const blank of rearBlanks)assert.ok(files['CNC-Panels/'+blank.partId+'-front.dxf']);
  assert.match(strFromU8(files['Cut-inspection.csv']),/rectangular_diagonal_mm/);
  assert.match(strFromU8(files['Workshop-cards.html']),/lang="ar" dir="rtl"/);
  await studio.locator('[data-cad-action=wardrobeCnc]').tap();
  const dialog=page.locator('dialog.cad-sheet-dialog[open]');
  await dialog.locator('[data-wardrobe-sheet-offcuts]').first().waitFor();
  assert.ok(await dialog.locator('.cad-wardrobe-cut-code').count()>0);
});

test('wardrobe fitting and manual cards stay reachable on a narrow Arabic touch screen',async t=>{
  const page=await fixture(t,{width:320,height:780,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=k=>studio.locator('[data-wardrobe-tab='+k+']');
  await tab('review').tap();await tab('hardware').tap();
  const assembly=studio.locator('[data-wardrobe-shelf-assembly]');
  assert.equal(await assembly.locator('[data-wardrobe-shelf-policy=auto]').getAttribute('aria-pressed'),'true');
  await assembly.locator('[data-wardrobe-shelf-policy=movable]').tap();
  assert.equal(await assembly.locator('[data-wardrobe-shelf-policy=movable]').getAttribute('aria-pressed'),'true');
  await chooseWardrobeFitting(studio,'shelf','mesan-103-02-05');
  const selected=studio.locator('[data-wardrobe-fitting-option=mesan-103-02-05]');
  assert.equal(await selected.locator('svg').count(),1);
  assert.ok((await selected.boundingBox()).height>=44);
  const shelfCards=await selected.evaluate(card=>{
    const group=card.closest('fieldset');
    return {
      display:getComputedStyle(card).display,
      groupWidth:group.clientWidth,
      panelWidth:group.closest('.cad-wardrobe-panel').clientWidth,
      cardsOnFirstRow:[...card.parentElement.children].filter(option=>Math.abs(option.offsetTop-card.parentElement.firstElementChild.offsetTop)<1).length
    };
  });
  assert.equal(shelfCards.display,'grid');
  assert.ok(shelfCards.groupWidth>=shelfCards.panelWidth*.88);
  assert.equal(shelfCards.cardsOnFirstRow,2);
  const guide=studio.locator('[data-wardrobe-turkish-manuals]');
  await guide.locator(':scope > summary').tap();
  const supplier=guide.locator('[data-wardrobe-supplier=starwood]');
  await supplier.locator(':scope > summary').tap();
  const shelfFilter=guide.locator('[data-wardrobe-manual-filter=shelves]');
  await shelfFilter.tap();
  assert.deepEqual(await supplier.locator('a:visible bdi').allTextContents(),['SYM.RAF.PIM.MET.BYZ','AYDR.A1810.13.BYZ']);
  await guide.locator('[data-wardrobe-manual-filter=storage]').tap();
  assert.deepEqual(await supplier.locator('a:visible bdi').allTextContents(),['AYDR.D0711452','STMS.6203.G']);
  const lighting=guide.locator('[data-wardrobe-manual-filter=lighting]');
  await lighting.tap();await lighting.press('Enter');
  assert.equal(await lighting.getAttribute('aria-pressed'),'true');
  assert.equal(await supplier.isVisible(),false);
  assert.equal(await lighting.evaluate(el=>getComputedStyle(el).display),'grid');
  assert.deepEqual(await guide.locator('[data-wardrobe-manual-card]:visible').evaluateAll(cards=>cards.map(c=>c.dataset.wardrobeManualCategory)),['lighting','lighting']);
  assert.equal(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  await guide.locator('[data-wardrobe-manual-filter=all]').tap();
  assert.equal(await guide.locator('[data-wardrobe-manual-card]:visible').count(),15);
  await tab('review').tap();await tab('hardware').tap();
  assert.equal(await selected.getAttribute('aria-pressed'),'true');
});

test('wardrobe SAMET setup shows the actual drawer size and blocks a rail that is too deep on touch',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=k=>studio.locator('[data-wardrobe-tab='+k+']');
  const {defaultWardrobe}=await import('../modules/cad/bedroom-wardrobe.mjs');
  const {serializeWardrobeDesign}=await import('../modules/cad/bedroom-design-file.mjs');
  const spec=defaultWardrobe();spec.depth=451;
  Object.assign(spec.bays[0],{doors:0,drawers:1,rail:false});
  await tab('review').tap();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await chooser.setFiles({name:'SAMET.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(serializeWardrobeDesign(spec))});
  await studio.getByText('Design opened.',{exact:true}).waitFor();
  await tab('hardware').tap();
  const runner=studio.locator('[data-wardrobe-hardware=runners]');
  assert.equal(await runner.locator('option[value^=samet-so-class-46-]:not([value*=soft])').count(),10);
  const family=id=>studio.locator('[data-wardrobe-runner-family="'+id+'"]');
  await family('concealed').tap();assert.equal(await runner.inputValue(),'samet-smart-slide-400');
  assert.match(await studio.locator('[data-wardrobe-runner-boxes]').innerText(),/567 × 390 mm/);
  assert.match(await studio.locator('.cad-wardrobe-hardware-status').innerText(),/SmartLock/);
  assert.equal(await family('concealed').getAttribute('aria-pressed'),'true');
  await family('46-soft').tap();assert.equal(await runner.inputValue(),'samet-so-class-46-soft-400');
  await family('27-latch').tap();assert.equal(await runner.inputValue(),'samet-so-class-27-latch-374');
  await family('46').tap();
  await chooseWardrobeFitting(studio,'runner','samet-so-class-46-500');
  assert.match(await studio.locator('.cad-wardrobe-hardware-status').innerText(),/Available 403 mm.*Required 503 mm/);
  assert.ok(await studio.locator('[data-cad-action=wardrobeHardwareCnc]').isDisabled());
  const suggest=studio.locator('[data-wardrobe-suggest-fittings]'),apply=studio.locator('[data-wardrobe-apply-fittings]');
  await suggest.tap();
  assert.equal(await apply.isVisible(),false);
  await chooseWardrobeFitting(studio,'runner','none');
  await suggest.tap();
  assert.equal(await runner.inputValue(),'none');
  assert.match(await studio.locator('.cad-wardrobe-fitting-assist').innerText(),/46 × 400 mm/);
  assert.ok((await apply.boundingBox()).height>=44);
  await apply.tap();
  assert.equal(await runner.inputValue(),'samet-so-class-46-400');
  assert.match(await studio.locator('.cad-wardrobe-fitting-assist').innerText(),/Fittings applied/);
  assert.match(await studio.locator('[data-wardrobe-runner-boxes]').innerText(),/550 × 400 mm/);
  assert.ok(await studio.locator('[data-cad-action=wardrobeHardwareCnc]').isEnabled());
  await activateWardrobeTool(studio,'[data-wardrobe-tool=fittings]');
  assert.ok(await studio.locator('[data-wardrobe-fitting-focus=runner]').isVisible());
  await tab('review').tap();
  const [download]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const files=unzipSync(await require('node:fs/promises').readFile(await download.path()));
  assert.match(strFromU8(files['SAMET-fitting-dimensions.csv']),/"11661454000","576","550","400","403","rail-template"/);
  await activateWardrobeTool(studio,'[data-wardrobe-change-fittings]');
  assert.equal(await tab('hardware').getAttribute('aria-selected'),'true');
  const jumps=studio.locator('[data-wardrobe-fitting-jump]');
  assert.deepEqual(await jumps.evaluateAll(links=>links.map(link=>link.dataset.wardrobeFittingJump)),['joinery','hinge','runner','shelf']);
  const viewer=studio.locator('model-viewer[data-wardrobe-renderer][data-state=ready]');
  const pose=()=>viewer.evaluate(v=>{const {theta,phi,radius}=v.getCameraOrbit();return [theta,phi,radius];});
  const beforeJump=await pose();
  for(const kind of ['joinery','hinge','shelf','runner']){
    const jump=studio.locator('[data-wardrobe-fitting-jump='+kind+']');
    assert.ok((await jump.boundingBox()).height>=44);
    await jump.tap();
    assert.ok(await studio.locator('[data-wardrobe-fitting-cards='+kind+']').evaluate(el=>el===document.activeElement));
  }
  assert.equal(await runner.inputValue(),'samet-so-class-46-400');
  for(const [i,n] of (await pose()).entries())assert.ok(Math.abs(n-beforeJump[i])<.027);
  await chooseWardrobeFitting(studio,'runner','samet-so-class-46-350');
  assert.equal(await runner.inputValue(),'samet-so-class-46-350');
  assert.match(await studio.locator('[data-wardrobe-runner-boxes]').innerText(),/550 × 350 mm/);
  assert.ok(await studio.locator('[data-cad-action=wardrobeHardwareCnc]').isEnabled());
});

test('fitting close-ups locate Zikon, Blum hinge and SAMET rail on a touch viewport and restore the camera',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const {defaultWardrobe}=await import('../modules/cad/bedroom-wardrobe.mjs');
  const {serializeWardrobeDesign}=await import('../modules/cad/bedroom-design-file.mjs');
  const spec=defaultWardrobe();spec.joinery='zikon-808';
  spec.bays[0].hardware={hinge:'blum-clip-110-inserta'};
  spec.bays[1].doors=0;spec.bays[1].hardware={runner:'samet-so-class-46-400'};
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-tab=review]').tap();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await chooser.setFiles({name:'Fittings.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(serializeWardrobeDesign(spec))});
  const quick='[data-wardrobe-tool=fittings]',viewerSelector='model-viewer[data-wardrobe-renderer][data-state=ready]';
  const viewer=studio.locator(viewerSelector);
  await page.waitForFunction(()=>document.querySelector('[data-wardrobe-tool=fittings]')?.getAttribute('aria-label')==='العُدّة 3D');
  const readGlb=()=>viewer.evaluate(async v=>{
    const bytes=await (await fetch(v.src)).arrayBuffer();
    return JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,new DataView(bytes).getUint32(12,true))));
  });
  await waitForWardrobeFittingMeshes(page,{present:['zikon-cam','zikon-stud','zikon-insert','zikon-cap','hinge-plates','hinge-arm','drawer-runners']});
  const initialAssembly=await readGlb();
  const arms=initialAssembly.nodes.filter(node=>node.extras?.hingeArmDoor);
  assert.equal(arms.length,5,'Five specified Blum hinges on the first leaf');
  for(const arm of arms){
    assert.equal(arm.extras.hingeArmDoor,'bay-1-door-1');
    const {joints}=initialAssembly.skins[arm.skin];
    assert.deepEqual(joints.map(index=>initialAssembly.nodes[index].name),['Fixed hinge plates','bay-1-door-1-hinge']);
  }
  assert.equal(await studio.locator(quick).getAttribute('aria-pressed'),'false');
  assert.ok(await viewer.evaluate(v=>!v.dataset.fittingDetail&&!v.model.materials.some(m=>m.name.startsWith('Fitting section /'))));
  await activateWardrobeTool(studio,quick);
  await viewer.waitFor({timeout:45000});
  const snap=()=>viewer.evaluate(v=>{const {theta,phi,radius}=v.getCameraOrbit(),{x,y,z}=v.getCameraTarget();return [theta,phi,radius,x,y,z];});
  const overview=await snap();
  const focus=async kind=>{
    const target=studio.locator('[data-wardrobe-fitting-focus='+kind+']');
    assert.ok((await target.boundingBox()).height>=44);
    await target.tap();
    await studio.locator(viewerSelector+'[data-fitting-detail='+kind+']').waitFor({timeout:45000});
    return snap();
  };
  const closeJoinery=await focus('joinery');
  assert.ok(closeJoinery[2]<overview[2]*.5);
  const joinery=await readGlb();
  for(const kind of ['cam','stud','insert','cap'])assert.ok(joinery.nodes.some(n=>n.extras?.accessory==='zikon-'+kind),kind);
  assert.ok(joinery.materials.some(m=>m.alphaMode==='BLEND'&&m.name.startsWith('Fitting section /')));
  const expectedJoinery=[.018,.046272,.100].map((n,i)=>n+joinery.extras.wardrobeFittingOrigin[i]);
  for(const [i,n] of expectedJoinery.entries())assert.ok(Math.abs(closeJoinery[i+3]-n)<.002);
  const section=studio.locator('[data-wardrobe-fitting-section]');
  const meshSource=await viewer.getAttribute('src');
  await section.tap();assert.equal(await section.getAttribute('aria-pressed'),'false');
  await studio.locator(viewerSelector+'[data-fitting-detail=joinery][data-fitting-section=false]').waitFor();
  assert.equal(await viewer.getAttribute('src'),meshSource);
  assert.ok(await viewer.evaluate(v=>v.model.materials.filter(m=>m.name.startsWith('Fitting section /'))
    .every(m=>m.getAlphaMode()==='OPAQUE'&&m.pbrMetallicRoughness.baseColorFactor[3]===1)));
  const assembled=await snap();
  for(const [i,n] of assembled.entries())assert.ok(Math.abs(n-closeJoinery[i])<.027);
  await section.tap();assert.equal(await section.getAttribute('aria-pressed'),'true');
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'wardrobe-joinery-closeup.png')});
  const closeHinge=await focus('hinge');
  assert.ok(Math.hypot(...closeHinge.slice(3).map((n,i)=>n-closeJoinery[i+3]))>.075);
  const installed=await readGlb();
  assert.equal(await section.getAttribute('aria-pressed'),'false','show the installed metal on opaque wood');
  assert.ok(installed.meshes.some(m=>m.primitives.some(p=>p.extras?.accessory==='hinge-plates')));
  assert.ok(installed.nodes.some(n=>n.extras?.hingeArmDoor==='bay-1-door-1'&&n.skin===undefined));
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'wardrobe-hinge-closeup.png')});
  const choose=kind=>studio.locator('[data-wardrobe-fitting-focus='+kind+']');
  for(const kind of ['joinery','hinge','joinery','hinge']){
    await choose(kind).tap();
    assert.equal(await choose(kind).getAttribute('aria-pressed'),'true');
  }
  await studio.locator(viewerSelector+'[data-fitting-detail=hinge]').waitFor();
  await studio.locator('[data-wardrobe-fitting-back]').tap();
  await viewer.locator('xpath=.').waitFor();
  await page.waitForFunction(selector=>!document.querySelector(selector)?.dataset.fittingDetail,viewerSelector);
  const back=await snap();
  for(const [i,n] of back.entries())assert.ok(Math.abs(n-overview[i])<.027,JSON.stringify({index:i,back,overview}));
  assert.ok((await readGlb()).nodes.some(n=>n.extras?.hingeArmDoor==='bay-1-door-1'&&n.skin!==undefined));
  await studio.locator('[data-wardrobe-bay="1"]').tap();
  await focus('runner');
  const rail=await readGlb();
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'wardrobe-runner-closeup.png')});
  const elongated=rail.meshes.flatMap(m=>m.primitives).filter(p=>p.extras?.accessory==='drawer-runners');
  assert.ok(elongated.some(p=>{
    const a=rail.accessors[p.attributes.POSITION];
    return Math.abs(a.max[2]-a.min[2]-.4)<.001;
  }));
  assert.ok(elongated.length>=4,'cabinet and drawer members are rendered');
});

test('installed Minifix visibility survives touch edits and inspection restores the customer view and orbit',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const quick='[data-wardrobe-tool=fittings]',viewerSelector='model-viewer[data-wardrobe-renderer][data-state=ready]';
  const control=studio.locator(quick),viewer=studio.locator(viewerSelector);
  await waitForWardrobeFittingMeshes(page,{present:['zikon-cam'],absent:['minifix-studs']});
  await studio.locator('[data-wardrobe-tab=hardware]').tap();
  assert.equal(await studio.getAttribute('data-wardrobe-panel'),'hardware');
  assert.equal(await studio.locator('[data-wardrobe-fitting-cards=joinery] [data-wardrobe-fitting-mode=auto]').getAttribute('aria-pressed'),'true');
  await chooseWardrobeFitting(studio,'joinery','minifix-15');
  await studio.locator('[data-wardrobe-joinery-pilot]').fill('11');
  await viewer.waitFor({timeout:45000});
  const orbit=()=>viewer.evaluate(model=>{
    const {theta,phi}=model.getCameraOrbit();return [theta,phi];
  });
  const firstOrbit=await orbit();
  await activateWardrobeTool(studio,'[data-wardrobe-camera=right]');
  await page.waitForFunction(({viewerSelector,theta})=>Math.abs(document.querySelector(viewerSelector).getCameraOrbit().theta-theta)>.25,
    {viewerSelector,theta:firstOrbit[0]});
  const before=await viewer.evaluate(model=>{model.jumpCameraToGoal();const {theta,phi}=model.getCameraOrbit();return [theta,phi];});
  const waitForMinifix=on=>waitForWardrobeFittingMeshes(page,on?{present:['minifix-studs','hinge-and-cam-seats']}:{absent:['minifix-studs']});
  await waitForMinifix(true);
  const openBays=await studio.getAttribute('data-wardrobe-open-bays');
  await activateWardrobeTool(studio,quick);
  assert.equal(await control.getAttribute('aria-pressed'),'true');
  await waitForMinifix(true);
  const inspection=await orbit();
  await activateWardrobeTool(studio,quick);
  await waitForMinifix(true);
  assert.equal(await control.getAttribute('aria-pressed'),'false');
  assert.equal(await studio.getAttribute('data-wardrobe-open-bays'),openBays);
  for(const after of [inspection,await orbit()])for(const [i,angle] of after.entries())assert.ok(Math.abs(angle-before[i])<.02);
  const preview=studio.locator('[data-wardrobe-hardware-preview]');
  await preview.tap();await waitForMinifix(false);
  await activateWardrobeTool(studio,quick);await waitForMinifix(true);
  await activateWardrobeTool(studio,quick);await waitForMinifix(false);
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  const prior=await viewer.getAttribute('src');
  const shelves=studio.locator('[data-wardrobe-adjust=shelves]');
  const plus=shelves.locator('[data-wardrobe-adjust-step="1"]'),minus=shelves.locator('[data-wardrobe-adjust-step="-1"]');
  await plus.tap();await minus.tap();await plus.tap();
  await waitForWardrobeFittingMeshes(page,{absent:['minifix-studs'],previousSrc:prior});
  await studio.locator('[data-wardrobe-tab=hardware]').tap();
  assert.equal(await preview.getAttribute('aria-pressed'),'false');
  await preview.tap();await waitForMinifix(true);
});

test('bedroom Minifix plan reopens with its workshop pilot and separates nested blind face holes from horizontal edge boring',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=k=>studio.locator('[data-wardrobe-tab='+k+']');
  const joinery=studio.locator('[data-wardrobe-hardware=joinery]'),pilot=studio.locator('[data-wardrobe-joinery-pilot]');
  await tab('review').tap();await tab('hardware').tap();
  await chooseWardrobeFitting(studio,'joinery','minifix-15');
  await studio.locator('[data-wardrobe-edge-setup]').waitFor();
  await pilot.fill('11');
  const preview=studio.locator('[data-wardrobe-hardware-preview]');
  assert.equal(await preview.getAttribute('aria-pressed'),'true');
  const projection=studio.locator('[data-wardrobe-tool=projection]');
  await projection.tap();
  assert.equal(await preview.getAttribute('aria-pressed'),'false');
  assert.equal(await studio.locator('[data-wardrobe-fittings] circle').count(),0);
  await preview.tap();
  assert.ok(await studio.locator('[data-wardrobe-fittings] circle').count()>0);
  await preview.tap();
  assert.equal(await preview.getAttribute('aria-pressed'),'false');
  await tab('review').tap();
  assert.equal(await studio.locator('[data-wardrobe-fittings]').count(),0);
  await studio.locator('.cad-wardrobe-parts-details > summary').tap();
  await studio.locator('[data-wardrobe-cut-part]').first().waitFor();
  assert.ok(await studio.locator('[data-wardrobe-cut-part] .cad-wardrobe-cut-drawing circle').count()>0);
  const fetchDownload=async click=>{
    const [download]=await Promise.all([page.waitForEvent('download'),click()]);
    return require('node:fs/promises').readFile(await download.path());
  };
  const design=await fetchDownload(()=>studio.locator('[data-wardrobe-file=save]').tap());
  const spec=JSON.parse(design).spec;assert.equal(spec.joinery,'minifix-15');assert.equal(spec.joineryPilotDepth,11);
  await tab('hardware').tap();await chooseWardrobeFitting(studio,'joinery','none');await tab('review').tap();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await chooser.setFiles({name:'Minifix.markwardrobe.json',mimeType:'application/json',buffer:design});
  await studio.getByText('Design opened.',{exact:true}).waitFor();await tab('hardware').tap();
  assert.equal(await joinery.inputValue(),'minifix-15');assert.equal(await pilot.inputValue(),'11');
  await tab('review').tap();
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const pack=unzipSync(await fetchDownload(()=>studio.locator('[data-cad-action=wardrobePack]').tap()));
  const edgeCsv=strFromU8(pack['Minifix-edge-bores.csv']).trim().split(/\r?\n/);
  const singlePanel=rawDxfEntities(strFromU8(pack['CNC-Panels/upright-1-front.dxf']));
  assert.ok(singlePanel.some(e=>e.kind==='CIRCLE'&&e[8]==='MINIFIX_TOP_D15_Z13.5'&&Number(e[10])===80&&Number(e[20])===34));
  assert.ok(!singlePanel.some(e=>e.kind==='CIRCLE'&&Number(e[40])===3.5));
  assert.equal(edgeCsv.length,17,'four uprights × two ends × two drilling stations');
  const decodeCsv=rows=>{
    const cells=row=>row.replace(/^\uFEFF/,'').split(',').map(value=>value.replace(/^"|"$/g,''));
    const header=cells(rows[0]);return rows.slice(1).map(row=>Object.fromEntries(cells(row).map((v,i)=>[header[i],v])));
  };
  const edges=decodeCsv(edgeCsv);
  const edge=edges.find(e=>e.part_id==='upright-1'&&e.entry_edge==='yMin'&&e.local_x_mm==='80');
  assert.ok(edge);
  assert.deepEqual([edge.local_y_mm,edge.local_z_mm,edge.local_axis_x,edge.local_axis_y,edge.local_axis_z,edge.diameter_mm,edge.depth_mm],['0','9','0','1','0','7','34']);
  await studio.locator('[data-cad-action=wardrobeCnc]').tap();
  const dialog=page.locator('dialog.cad-sheet-dialog[open]');
  await dialog.locator('[data-cad-action=sheetLayout]').tap();
  const packages=dialog.locator('.cad-sheet-preview:has([data-cad-action=blumSheetPack])');
  await packages.first().waitFor();
  let cam=false,faceTotal=0,edgeTotal=0;
  for(const section of await packages.all()){
    const bytes=await fetchDownload(()=>section.locator('[data-cad-action=blumSheetPack]').tap());
    const archive=unzipSync(bytes);
    if(archive['edge-drilling.csv']){
      const schedule=decodeCsv(strFromU8(archive['edge-drilling.csv']).trim().split(/\r?\n/));
      edgeTotal+=schedule.length;assert.ok(archive['edge-setup.txt']);
      const row=schedule.find(r=>r.part_id==='upright-1'&&r.edge==='yMin'&&r.entry_x_panel_mm==='80');
      if(row)assert.deepEqual([row.entry_y_panel_mm,row.entry_z_panel_mm,row.axis_inward.replace(/^'/,''),row.diameter_mm,row.depth_mm],['0','9','+Y','7','34']);
    }
    const rows=decodeCsv(strFromU8(archive['drilling.csv']).trim().split(/\r?\n/));
    faceTotal+=rows.filter(row=>row.role==='minifix-cam'||row.role==='minifix-pilot').length;
    const file=Object.keys(archive).find(name=>name.endsWith('-front.dxf'));
    if(process.env.CAD_SETUP_CAPTURE)await require('node:fs/promises').writeFile(path.join(process.env.CAD_SETUP_CAPTURE,'Minifix-'+file.replace('-front.dxf','.zip')),bytes);
    const entities=rawDxfEntities(strFromU8(archive[file]));
    const spec=rows.find(row=>row.part_id==='upright-1'&&row.face==='top'&&row.panel_x_mm==='80'&&row.panel_y_mm==='34');
    if(spec){
      const placed=await section.locator('rect.cad-sheet-piece').evaluateAll(rects=>{
        const r=rects.find(rect=>rect.querySelector('title')?.textContent.startsWith('Side panel 1 · '));
        return r&&[Number(r.getAttribute('x')),Number(r.getAttribute('y'))];
      });
      assert.ok(placed);
      const x=placed[0]+80,y=placed[1]+34;
      assert.equal(spec.diameter_mm,'15');assert.equal(spec.depth_mm,'13.5');
      assert.ok(Math.abs(Number(spec.setup_x_mm)-x)<.002&&Math.abs(Number(spec.setup_y_mm)-y)<.002);
      assert.ok(entities.some(e=>e.kind==='CIRCLE'&&e[8]==='MINIFIX_TOP_D15_Z13.5'&&Number(e[40])===7.5&&
        Math.abs(Number(e[10])-x)<.002&&Math.abs(Number(e[20])-y)<.002));
      cam=true;
    }
    assert.ok(!rows.some(row=>row.diameter_mm==='7'),'horizontal bores must remain in the independent edge setup');
  }
  assert.ok(cam);assert.equal(faceTotal,32);assert.equal(edgeTotal,16);
});

test('phone bedroom workspace keeps the model and editing tabs above the fold and changes projection, units, dimensions and doors',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const model=studio.locator('canvas[data-wardrobe-preview]');
  await page.waitForFunction(()=>document.querySelector('model-viewer[data-state=ready]')?.loaded,null,{timeout:45000});
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-537.png')});
  await useFastWardrobeDrawing(studio);
  await page.waitForFunction(()=>Number(document.querySelector('[data-wardrobe-preview]')?.dataset.renderedParts)>0);
  const bounds=await studio.evaluate(host=>{
    const rect=n=>{const {x,y,width,height,bottom,right}=n.getBoundingClientRect();return {x,y,width,height,bottom,right};};
    return {canvas:rect(host.querySelector('[data-wardrobe-preview]')),tabs:rect(host.querySelector('[role=tablist]')),
      width:host.scrollWidth,client:host.clientWidth,outer:document.documentElement.scrollWidth};
  });
  assert.ok(bounds.canvas.y>=0&&bounds.canvas.height>=180&&bounds.canvas.bottom<844,JSON.stringify(bounds));
  assert.ok(bounds.tabs.y>=bounds.canvas.bottom-2&&bounds.tabs.bottom<=844,JSON.stringify(bounds));
  assert.ok(bounds.width<=bounds.client+1&&bounds.outer<=391,JSON.stringify(bounds));
  const tool=key=>studio.locator('[data-wardrobe-tool='+key+']');
  const before=model.evaluate(async c=>{await new Promise(requestAnimationFrame);return c.toDataURL();});
  const old=await before;await tool('doors').tap();
  assert.notEqual(await model.evaluate(async c=>{await new Promise(requestAnimationFrame);return c.toDataURL();}),old);
  await tool('projection').tap();
  const elevation=studio.locator('[data-wardrobe-elevation]');
  await elevation.waitFor();assert.ok(await elevation.locator('path,rect,polygon,line').count()>0);
  await tool('dimensions').tap();
  const mm=await elevation.textContent();assert.match(mm,/mm/);
  await tool('units').tap();const cm=await elevation.textContent();assert.match(cm,/cm/);
  assert.notEqual(mm,cm);
  await tool('units').tap();assert.match(await elevation.textContent(),/in/);
  await tool('units').tap();assert.equal(await elevation.textContent(),mm);
  await tool('projection').tap();await model.waitFor();
  const ruler=studio.locator('[data-wardrobe-dimensions]');
  await ruler.waitFor();assert.match(await ruler.textContent(),/mm/);
  await tool('dimensions').tap();await ruler.waitFor({state:'hidden'});
  await studio.locator('[data-wardrobe-height="2000"]').tap();
  await studio.locator('[data-wardrobe-height="2200"]').tap();
  const action=studio.locator('[data-cad-action=applyWardrobe]');
  assert.ok(await action.isEnabled());
});

test('bedroom modules update only the selected bay and its cut parts, and preserve canonical measurements when switching to inches',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=k=>studio.locator('[data-wardrobe-tab='+k+']');
  const module=k=>studio.locator('[data-wardrobe-module='+k+']');
  await tab('layout').tap();
    await studio.locator('[data-wardrobe-module-family=grid]').tap();
  assert.equal(await studio.getAttribute('data-wardrobe-projection'),'3d');
  assert.equal(await studio.getAttribute('data-wardrobe-open-bays'),'0,1,2');
  await studio.locator('[data-wardrobe-tool=projection]').tap();
  const elevation=studio.locator('[data-wardrobe-elevation]');
  await elevation.waitFor();
  await studio.locator('[data-wardrobe-bay="0"]').tap();
  const next=studio.locator('[data-wardrobe-module-page=next]');
  const activeModules=()=>studio.locator('[data-wardrobe-module][aria-pressed=true]').evaluateAll(els=>els.map(el=>el.dataset.wardrobeModule));
  const before=await activeModules();await next.tap();
  assert.deepEqual(await activeModules(),before,'paging the options must not alter the design');
  await studio.locator('[data-wardrobe-module-page=prev]').tap();
  await module('shelves').tap();
  assert.deepEqual(await activeModules(),['shelves']);
  const widthMeasure=elevation.locator('[data-wardrobe-measure=bayWidth][data-bay-index="0"]').first();
  assert.equal(Number(await widthMeasure.getAttribute('data-mm')),576);
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-537-layout.png')});
  const openings=elevation.locator('[data-wardrobe-measure=opening][data-bay-index="0"]');
  assert.ok(await openings.count()>0,'actual interior shelf openings are annotated');
  assert.ok(Math.abs(Number(await openings.first().getAttribute('data-mm'))-(2200-2*18-4*18)/5)<1e-6);
  const units=studio.locator('[data-wardrobe-tool=units]');
  await units.tap();await units.tap();
  const displayedInches=Number.parseFloat(await widthMeasure.locator('text').first().textContent());
  assert.ok(Math.abs(displayedInches-576/25.4)<.01);
  assert.match(await widthMeasure.textContent(),/in/);
  assert.equal(Number(await widthMeasure.getAttribute('data-mm')),576);
  await studio.locator('[data-wardrobe-bay="1"]').tap();
  await module('drawer-stack').tap();
  assert.deepEqual(await activeModules(),['drawer-stack']);
  await studio.locator('[data-wardrobe-bay="0"]').tap();
  assert.deepEqual(await activeModules(),['shelves'],'adjacent bay edits preserve its shelves');
  await tab('review').tap();
  const [download]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const files=unzipSync(await require('node:fs/promises').readFile(await download.path()));
  const design=JSON.parse(strFromU8(files['Wardrobe.markwardrobe.json'])),project=JSON.parse(strFromU8(files['Wardrobe.markcad.json']));
  assert.deepEqual([design.spec.width,design.spec.height,design.spec.depth],[1800,2200,600]);
  assert.deepEqual(design.spec.bays.slice(0,2).map(b=>[b.shelves,b.drawers,b.rail]),[[4,0,false],[1,4,false]]);
  const shelves=project.parts.filter(p=>p.id.startsWith('bay-1-shelf-'));
  assert.equal(shelves.length,4);
  // The starter's fitted back takes a 5 mm shoulder, with a 20 mm face and 12 mm shelf inset.
  // The automatic central brace spans the full opening. Movable shelves allow 1 mm each side.
  assert.equal(design.spec.shelfConstruction,'auto');
  for(const p of shelves)assert.deepEqual([p.width,p.height,p.thickness],[p.id==='bay-1-shelf-3'?576:574,600-20-5-12,18],p.id);
  const csv=strFromU8(files['Parts.csv']);
  assert.equal(csv.split('\r\n').filter(l=>l.startsWith('"bay-1-shelf-')).length,4);
  assert.equal(csv.split('\r\n').filter(l=>/^"bay-2-drawer-\d+-bottom"/.test(l)).length,4);
  assert.doesNotMatch(csv,/"bay-1-(drawer|rail)/);
});

test('bedroom layout cards track RTL and LTR touch drags, preserve selection and support keyboard and mouse',async t=>{
  if(process.env.BROWSER_ENGINE&&process.env.BROWSER_ENGINE!=='chromium')return t.skip('CDP touch injection requires Chromium');
  for(const [width,language] of [[360,'en'],[390,'ar'],[1100,'en']]){
    const page=await fixture(t,{width,height:844,language,canvasRoute:true,drawerOpen:false});
    await enterWardrobe(page);
    const studio=page.locator('[data-wardrobe-studio]');
    await studio.locator('[data-wardrobe-tab=layout]').tap();
    const strip=studio.locator('[data-wardrobe-module-strip]'),cards=strip.locator('[data-wardrobe-module]');
    const prev=studio.locator('[data-wardrobe-module-page=prev]'),next=studio.locator('[data-wardrobe-module-page=next]');
    const offset=()=>strip.evaluate(el=>Math.abs(el.scrollLeft));
    // Native flings, scroll snapping and Home can all queue a later scrollend.
    const settle=()=>strip.evaluate(async el=>{
      let previous=el.scrollLeft,stable=0;
      const limit=performance.now()+5000;
      while(stable<4){
        await new Promise(requestAnimationFrame);
        stable=previous===el.scrollLeft?stable+1:0;previous=el.scrollLeft;
        if(performance.now()>limit)throw Error('Layout rail still moving at '+previous);
      }
    });
    await cards.first().tap();
    const picked=await strip.locator('[aria-pressed=true]').getAttribute('data-wardrobe-module');
    assert.ok(await cards.count()>6);
    await next.tap();assert.ok(await offset()>30);
    await prev.tap();assert.ok(await offset()<2);
    const client=await page.context().newCDPSession(page);
    const direction=language==='ar'?1:-1;
    async function swipe(forward){
      const p=await strip.boundingBox(),initial=await offset();
      const dx=Math.min(130,p.width*.55)*direction*(forward?1:-1);
      const x=p.x+p.width/2-dx/2,y=p.y+p.height*.45;
      const send=(type,at)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:1,x:at,y}]});
      await send('touchStart',x);
      for(let i=1;i<=8;i++)await send('touchMove',x+dx*i/8);
      assert.ok((await offset()-initial)*(forward?1:-1)>15,'cards move before touch release');
      await send('touchEnd');
      await settle();
    }
    await swipe(true);
    await swipe(false);
    assert.equal(await strip.locator('[aria-pressed=true]').getAttribute('data-wardrobe-module'),picked);
    await cards.first().focus();
    await page.keyboard.press('End');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.wardrobeModule),await cards.last().getAttribute('data-wardrobe-module'));
    await page.waitForFunction(()=>document.querySelector('[data-wardrobe-module-page=next]').getAttribute('aria-disabled')==='true');
    await page.keyboard.press('Home');assert.ok(await offset()<2);
    const box=await strip.boundingBox(),delta=direction*100;
    const x=box.x+box.width/2-delta/2,y=box.y+box.height*.45;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+delta,y,{steps:6});
    assert.ok(await offset()>30);await page.mouse.up();
    assert.equal(await strip.locator('[aria-pressed=true]').getAttribute('data-wardrobe-module'),picked);
    assert.equal(await studio.locator('[data-wardrobe-tab=layout]').getAttribute('aria-selected'),'true');
    assert.ok(await cards.first().locator('.cad-wardrobe-layout-art').evaluate(art=>getComputedStyle(art).transitionDuration==='0s'));
    await page.emulateMedia({reducedMotion:'no-preference'});
    assert.ok(await cards.first().locator('.cad-wardrobe-layout-art').evaluate(art=>getComputedStyle(art).transitionDuration!=='0s'));
    if(width===1100){
      await settle();
      await cards.first().focus();await page.keyboard.press('Home');await settle();
      assert.ok(await offset()<2);
      const movement=await next.evaluate(async arrow=>{
        const rail=arrow.parentElement.querySelector('[data-wardrobe-module-strip]');
        const start=rail.scrollLeft;
        const finished=new Promise((resolve,reject)=>{
          const limit=setTimeout(()=>reject(Error('Next did not settle, offset '+rail.scrollLeft)),5000);
          function onEnd(){
            if(rail.scrollLeft===start)return;
            rail.removeEventListener('scrollend',onEnd);clearTimeout(limit);resolve();
          }
          rail.addEventListener('scrollend',onEnd);
        });
        arrow.click();
        const immediate=rail.scrollLeft;
        await finished;
        return {start,immediate,end:rail.scrollLeft};
      });
      assert.equal(movement.immediate,movement.start);
      assert.ok(movement.end>movement.start+40);
    }
    if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Wardrobe-layout-'+width+'.png')});
    await page.close();
  }
});

test('wardrobe preview rail prioritizes the LED toggle and only lights the selected compartment',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),led=studio.locator('[data-wardrobe-tool=led]');
  const ready=studio.locator('model-viewer[data-state=ready]');
  await ready.waitFor({timeout:30000});
  const rail=studio.locator('.cad-wardrobe-stage-tools');
  assert.deepEqual(await rail.locator('[data-wardrobe-tool]').evaluateAll(controls=>controls.slice(0,3).map(b=>b.dataset.wardrobeTool)),['doors','led','dimensions']);
  async function waitForLight(expected){
    await page.waitForFunction(count=>{
      const viewer=document.querySelector('model-viewer[data-state=ready]');
      const world=viewer?.[Object.getOwnPropertySymbols(viewer).find(key=>key.description==='scene')];
      if(!world)return false;
      let spots=0;world.traverse(node=>{if(node.isSpotLight&&node.name==='Compartment_LED')spots++;});
      return spots===count&&(viewer.model.materials.some(m=>m.name==='Warm LED diffuser')===(count>0));
    },expected);
  }
  await studio.locator('[data-wardrobe-bay="0"]').tap();
  assert.equal(await led.getAttribute('aria-pressed'),'false');
  await led.tap();assert.equal(await led.getAttribute('aria-pressed'),'true');
  assert.ok((await studio.getAttribute('data-wardrobe-open-bays')).split(',').includes('0'));
  await waitForLight(1);
  await studio.locator('[data-wardrobe-bay="1"]').tap();
  assert.equal(await led.getAttribute('aria-pressed'),'false');
  await studio.locator('[data-wardrobe-bay="0"]').tap();
  await led.tap();assert.equal(await led.getAttribute('aria-pressed'),'false');
  await waitForLight(0);
  await page.setViewportSize({width:390,height:570});
  await page.waitForFunction(()=>!document.querySelector('.cad-wardrobe-extra-tools').hidden);
  await page.addScriptTag({path:path.join(root,'vendor/motion-15.0.2/dom-mini.js')});
  await page.emulateMedia({reducedMotion:'no-preference',colorScheme:'dark'});
  const more=studio.locator('[data-wardrobe-more]');
  const animated=await more.evaluate(async btn=>{
    btn.click();
    const panel=document.getElementById(btn.getAttribute('aria-controls'));
    await new Promise(requestAnimationFrame);
    return panel.getAnimations().some(a=>a.effect.getKeyframes().some(k=>k.transform?.includes('translateY')));
  });
  assert.ok(animated);
  assert.equal(await more.getAttribute('aria-expanded'),'true');
  assert.ok(await studio.locator('.cad-wardrobe-extra-tools .cad-wardrobe-tool-caption:visible').count()>0);
  await page.keyboard.press('Escape');
  assert.equal(await more.getAttribute('aria-expanded'),'false');
  assert.ok(await more.evaluate(el=>el===document.activeElement));
});

test('illustrated lighting cards install independent lights under real shelves and preserve their bay on reload',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const tab=key=>studio.locator('[data-wardrobe-tab='+key+']');
  const bay=index=>studio.locator('[data-wardrobe-bay="'+index+'"]');
  const card=key=>studio.locator('[data-wardrobe-led-mount='+key+']');
  const ready=studio.locator('model-viewer[data-state=ready]');
  await tab('layout').tap();await bay(0).focus();
  const key=await bay(0).evaluate(el=>getComputedStyle(el.parentElement).direction==='rtl'?'ArrowLeft':'ArrowRight');
  await page.keyboard.press(key);
  assert.equal(await bay(1).getAttribute('aria-pressed'),'true');
  assert.ok(await bay(1).evaluate(el=>el===document.activeElement));
  assert.ok(await studio.locator('.cad-wardrobe-bay-light').isVisible());
  assert.equal(await studio.locator('[data-wardrobe-led-mount^=shelf-]').count(),3);
  const profile=key=>studio.locator('[data-wardrobe-led-profile='+key+']');
  assert.equal(await profile('auto').getAttribute('aria-pressed'),'true');
  await card('shelf-1').tap();await card('shelf-2').tap();
  await profile('recessed').tap();await profile('surface').tap();await profile('angled').tap();
  assert.equal(await profile('angled').getAttribute('aria-pressed'),'true');
  assert.equal(await card('shelf-1').getAttribute('aria-pressed'),'true');
  assert.equal(await card('top').getAttribute('aria-pressed'),'false');
  await ready.waitFor();
  await page.waitForFunction(()=>{
    const v=document.querySelector('model-viewer[data-state=ready]');
    const world=v?.[Object.getOwnPropertySymbols(v).find(key=>key.description==='scene')];
    const positions=[];world?.traverse(o=>{if(o.isSpotLight&&o.name.startsWith('Compartment_LED'))positions.push(o.position.y);});
    return positions.length===2&&Math.abs(positions[0]-positions[1])>.1;
  });
  await bay(2).tap();
  assert.equal(await card('none').getAttribute('aria-pressed'),'true');
  await bay(1).tap();await card('allShelves').tap();
  assert.equal(await card('shelf-3').getAttribute('aria-pressed'),'true');
  await tab('review').tap();
  const [file]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-wardrobe-file=save]').tap()]);
  const json=await require('node:fs/promises').readFile(await file.path());
  const saved=JSON.parse(json).spec;
  assert.deepEqual(saved.bays[1].ledMounts,['shelf-1','shelf-2','shelf-3']);
  assert.equal(saved.bays[1].ledProfile,'angled');
  assert.equal(saved.bays[0].ledMounts,undefined);
  const [archive]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const files=unzipSync(await require('node:fs/promises').readFile(await archive.path()));
  const purchased=JSON.parse(strFromU8(files['Purchased-accessories.json']));
  assert.deepEqual(purchased.filter(item=>item.item==='warm-led-strip').map(item=>[item.location,item.bays]),
    [['shelf-1',[2]],['shelf-2',[2]],['shelf-3',[2]]]);
  assert.deepEqual(purchased.filter(item=>item.item==='led-aluminium-profile').map(item=>item.code),Array(3).fill('DL1616'));
  await tab('layout').tap();await card('none').tap();await tab('review').tap();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await chooser.setFiles({name:'lights.markwardrobe.json',mimeType:'application/json',buffer:json});
  await studio.getByText('Design opened.',{exact:true}).waitFor();
  await tab('layout').tap();await bay(1).tap();
  assert.equal(await card('allShelves').getAttribute('aria-pressed'),'true');
  assert.equal(await profile('angled').getAttribute('aria-pressed'),'true');
  if(process.env.CAD_HOME_CAPTURE){
    await studio.locator('[data-wardrobe-light-strip]').scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Wardrobe-shelf-light-cards.png')});
  }
});

test('mobile wardrobe keeps the recessed base and real glazed leaf through design, preview, download and reopening',async t=>{
  const page=await fixture(t,{width:360,height:780,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=key=>studio.locator('[data-wardrobe-tab='+key+']');
  const next=studio.locator('[data-wardrobe-step=next]');
  await studio.locator('[data-wardrobe-size-step=width-up]').tap();
  const recessed=studio.locator('[data-wardrobe-base=recessed]');
  await recessed.tap();
  assert.equal(await recessed.locator('[data-wardrobe-art-detail=plinth]').count(),1);
  await next.tap();
  const layout=studio.locator('[data-wardrobe-module=grid-five-shelves]');
  await layout.tap();assert.equal(await layout.getAttribute('aria-pressed'),'true');
  await next.tap();
  await studio.locator('[data-wardrobe-surface=exteriorFinish][data-wardrobe-swatch=matte-ivory]').tap();
  await next.tap();
  await studio.locator('[data-wardrobe-door-count="2"]').tap();
  const glass=studio.locator('[data-wardrobe-leaf="1"] [data-wardrobe-door-material=smoked-glass]');
  await glass.tap();assert.equal(await glass.getAttribute('aria-checked'),'true');
  assert.equal(await glass.locator('.ward-art-glass').count(),1);
  const live=studio.locator('model-viewer[data-state=ready]');
  await page.waitForFunction(()=>{
    const v=document.querySelector('model-viewer[data-state=ready]');
    return v?.model.materials.some(m=>m.name==='Smoked door glazing');
  });
  const preview=studio.locator('[data-wardrobe-preview-door]');
  const wasOpen=await preview.getAttribute('aria-pressed');
  await preview.tap();assert.notEqual(await preview.getAttribute('aria-pressed'),wasOpen);
  assert.ok(await live.evaluate(v=>v.availableAnimations.some(name=>name==='mark-leaf-bay-1-door-1')));
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Wardrobe-glass-and-recessed-base.png')});
  await studio.locator('[data-wardrobe-bay="2"]').tap();await studio.locator('[data-wardrobe-door-count="0"]').tap();
  assert.equal(await studio.locator('[data-wardrobe-door-count="0"]').getAttribute('aria-pressed'),'true');
  assert.ok(await studio.locator('[data-wardrobe-door-section=materials]').isHidden());
  await next.tap();
  assert.equal(await tab('hardware').getAttribute('aria-selected'),'true');
  await next.tap();
  assert.equal(await tab('review').getAttribute('aria-selected'),'true');
  const [download]=await Promise.all([page.waitForEvent('download'),next.tap()]);
  const data=await require('node:fs/promises').readFile(await download.path()),saved=JSON.parse(data).spec;
  assert.equal(saved.baseStyle,'recessed');assert.equal(saved.width,1810);
  assert.equal(saved.exteriorFinish,'matte-ivory');assert.equal(saved.bays[0].leafMaterials[0],'smoked-glass');
  assert.equal(saved.bays[2].doors,0);
  await tab('dimensions').tap();await studio.locator('[data-wardrobe-base=straight]').tap();
  await tab('review').tap();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await chooser.setFiles({name:'mobile.markwardrobe.json',mimeType:'application/json',buffer:data});
  await studio.getByText('تم فتح تصميم الخزانة.',{exact:true}).waitFor();
  await tab('dimensions').tap();
  assert.equal(await studio.locator('[data-wardrobe-base=recessed]').getAttribute('aria-pressed'),'true');
  await tab('doors').tap();assert.equal(await glass.getAttribute('aria-checked'),'true');
  await studio.locator('[data-wardrobe-door-section=configuration] summary').tap();
  await studio.locator('[data-wardrobe-open-cabinet]').tap();
  await studio.locator('[data-wardrobe-bay="1"]').tap();
  assert.equal(await studio.locator('[data-wardrobe-door-count="0"]').getAttribute('aria-pressed'),'true');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
});

test('wardrobe step bar guides all six sections and undoes edits without leaving the current section',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),step=key=>studio.locator('[data-wardrobe-step='+key+']');
  const history=key=>studio.locator('[data-wardrobe-history='+key+']'),tab=key=>studio.locator('[data-wardrobe-tab='+key+']');
  await tab('dimensions').tap();
  const width=studio.locator('[data-wardrobe-field=width]');
  assert.equal(await history('undo').getAttribute('aria-disabled'),'true');
  await width.fill('1805');await width.fill('1820');
  await step('next').tap();assert.equal(await tab('layout').getAttribute('aria-selected'),'true');
  const rail=studio.locator('[data-wardrobe-module-strip]'),choice=rail.locator('[data-wardrobe-module=grid-five-shelves]');
  await choice.tap();assert.equal(await choice.getAttribute('aria-pressed'),'true');
  await history('undo').tap();assert.equal(await choice.getAttribute('aria-pressed'),'false');
  assert.equal(await tab('layout').getAttribute('aria-selected'),'true');
  await history('redo').tap();assert.equal(await choice.getAttribute('aria-pressed'),'true');
  await step('next').tap();assert.equal(await tab('finishes').getAttribute('aria-selected'),'true');
  await step('next').tap();assert.equal(await tab('doors').getAttribute('aria-selected'),'true');
  await step('next').tap();assert.equal(await tab('hardware').getAttribute('aria-selected'),'true');
  await step('next').tap();assert.equal(await tab('review').getAttribute('aria-selected'),'true');
  const [savedByFooter]=await Promise.all([page.waitForEvent('download'),step('next').tap()]);
  assert.match(savedByFooter.suggestedFilename(),/\.markwardrobe\.json$/);
  await tab('dimensions').tap();
  await width.fill('100');assert.equal(await width.getAttribute('aria-invalid'),'true');
  await history('undo').tap();assert.equal(await width.inputValue(),'1820');
  await history('undo').tap(); // Layout only.
  assert.equal(await width.inputValue(),'1820');
  await history('undo').tap();assert.equal(await width.inputValue(),'1800');
  await history('redo').tap();assert.equal(await width.inputValue(),'1820');
  await width.fill('1840');
  assert.equal(await history('redo').getAttribute('aria-disabled'),'true');
  const targets=await studio.locator('.cad-wardrobe-stepbar button:visible').evaluateAll(nodes=>nodes.map(el=>{
    const r=el.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;
  }));
  assert.ok(targets.every(Boolean));
});

test('mobile capacity report follows the configured wardrobe, shows original renders and downloads and shares a PDF',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-room-picker]').tap();
  await page.locator('button[data-wardrobe-room-preset=adaptive]').tap();
  await studio.locator('[data-wardrobe-field=bays]').selectOption('6',{force:true});
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  const filled=studio.locator('[data-wardrobe-contents=filled]'),empty=studio.locator('[data-wardrobe-contents=empty]');
  await filled.tap();
  await page.waitForFunction(()=>document.querySelector('model-viewer[data-state=ready]')?.model.materials.some(m=>m.name==='Mark wardrobe / Linen and storage'),null,{timeout:90000});
  assert.equal(await filled.getAttribute('aria-pressed'),'true');
  await empty.tap();
  await page.waitForFunction(()=>{
    const model=document.querySelector('model-viewer[data-state=ready]')?.model;
    return !!model&&!model.materials.some(m=>m.name==='Mark wardrobe / Linen and storage');
  },null,{timeout:90000});
  await studio.locator('[data-wardrobe-capacity-open]').tap();
  const report=studio.locator('[data-wardrobe-capacity-report][open]');
  const hdrRequest='**/studio_small_09_1k.hdr*';
  const blocked=route=>route.abort();
  await page.route(hdrRequest,blocked);
  await report.evaluate(el=>{el.close();document.querySelector('[data-wardrobe-capacity-open]').click();});
  const retry=report.locator('[data-wardrobe-capacity-retry]');
  await retry.waitFor({timeout:15000});
  assert.equal(await report.locator('[data-wardrobe-capacity-pdf]').isDisabled(),true);
  assert.equal(await report.locator('[data-wardrobe-capacity-share]').isDisabled(),true);
  assert.equal(await report.locator('[data-wardrobe-capacity-summary]').isEnabled(),true);
  await page.unroute(hdrRequest,blocked);await retry.tap();
  const mainPhoto=report.locator('.cad-wardrobe-capacity-photo');
  await mainPhoto.waitFor({timeout:process.env.CI?150000:55000});
  await mainPhoto.evaluate(img=>img.decode());
  assert.equal(await mainPhoto.evaluate(image=>image.naturalWidth),960);
  assert.equal(await report.locator('.cad-wardrobe-capacity-sample').evaluateAll(images=>images.every(image=>image.naturalWidth===640&&image.naturalHeight===500)),true);
  assert.equal(await report.locator('.cad-wardrobe-capacity-sample').count(),4);
  assert.equal(await report.locator('.cad-wardrobe-capacity-bays li').count(),6);
  const variants=report.locator('[data-wardrobe-capacity-garments] [data-wardrobe-garment-style]');
  assert.deepEqual(await variants.evaluateAll(nodes=>[...new Set(nodes.map(n=>n.dataset.wardrobeGarmentStyle))].sort()),['knit','shirt','trousers']);
  const summary=report.locator('[data-wardrobe-capacity-summary]');
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.nativeSummary=data;}});
    Object.defineProperty(navigator,'canShare',{configurable:true,value:payload=>typeof payload.text==='string'});
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.copiedSummary=value;}}});
  });
  await summary.tap();
  const message=await page.evaluate(()=>window.nativeSummary);
  assert.ok(message?.title&&message.text);
  for(const variant of await variants.allTextContents())assert.ok(message.text.includes(variant.trim()),variant);
  await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:undefined}));
  await summary.tap();
  assert.equal(await page.evaluate(()=>window.copiedSummary),message.text);
  assert.ok(await report.evaluate(el=>el.clientWidth===innerWidth&&el.clientHeight===innerHeight));
  // The room photo precedes the full-size detail sheets. Start the download
  // clock only once the file exists, or surface a failed capture immediately.
  await report.locator('[data-wardrobe-capacity-pdf]:enabled, [data-wardrobe-capacity-retry]:visible').waitFor({timeout:process.env.CI?150000:90000});
  assert.equal(await retry.isVisible(),false,'detail capture failed after the room photo');
  assert.ok(await report.locator('[data-wardrobe-capacity-share]').isEnabled());
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Mark-Wardrobe-Capacity-Mobile.png')});
  const [pdf]=await Promise.all([page.waitForEvent('download'),report.locator('[data-wardrobe-capacity-pdf]').tap()]);
  assert.match(pdf.suggestedFilename(),/-capacity\.pdf$/);
  const bytes=await require('node:fs/promises').readFile(await pdf.path());
  assert.equal(bytes.subarray(0,8).toString(),'%PDF-1.4');assert.ok(bytes.length>20000);
  const pdfSource=bytes.toString('latin1');
  const pageCount=Number(/\/Type \/Pages \/Count (\d+)/.exec(pdfSource)?.[1]);
  const photographs=report.locator('[data-wardrobe-report-photo]');
  const groups=report.locator('[data-wardrobe-report-photo=bays]');
  assert.equal(await groups.count(),3);
  assert.equal(pageCount,2+await photographs.count(),'each rendered photograph has a dedicated page');
  const photoSizes=await photographs.locator('img').evaluateAll(async images=>Promise.all(images.map(async image=>{
    const fullSize=new Image();fullSize.src=image.currentSrc||image.src;await fullSize.decode();
    return Math.max(fullSize.naturalWidth,fullSize.naturalHeight);
  })));
  assert.ok(photoSizes.every(size=>size>=1600),photoSizes.join(', '));
  await groups.first().tap();
  const zoom=page.locator('.cad-wardrobe-report-zoom[open]');
  await zoom.waitFor();await page.keyboard.press('Escape');
  assert.ok(await report.isVisible());
  const highResSheets=[...pdfSource.matchAll(/\/Subtype \/Image[^>]*?\/Width (\d+) \/Height (\d+)/g)]
    .filter(([,w,h])=>Math.max(Number(w),Number(h))>=1600);
  assert.ok(highResSheets.length>=3,'full-resolution detail sheets survive PDF export');
  if(process.env.CAD_HOME_CAPTURE){
    await pdf.saveAs(path.join(process.env.CAD_HOME_CAPTURE,'Wardrobe-interior-report-557-ar.pdf'));
    const stream=/\/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/.exec(bytes.toString('latin1'));
    const first=stream.index+stream[0].length;
    await require('node:fs/promises').writeFile(path.join(process.env.CAD_HOME_CAPTURE,'Wardrobe-interior-report-557-ar-cover.jpg'),
      bytes.subarray(first,first+Number(stream[1])));
  }
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'canShare',{configurable:true,value:data=>data.files.length===1});
    Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.sharedCapacity=data.files[0].type;}});
  });
  await report.locator('[data-wardrobe-capacity-share]').tap();
  assert.equal(await page.evaluate(()=>window.sharedCapacity),'application/pdf');
  await report.getByRole('button',{name:'إغلاق',exact:true}).tap();
  await report.waitFor({state:'detached'});
  assert.ok(await studio.locator('[data-wardrobe-capacity-open]').evaluate(el=>document.activeElement===el));
});

test('wardrobe mobile sheet keeps six tabs and bays usable across preview, balanced and tools modes',async t=>{
  const page=await fixture(t,{width:320,height:640,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),toggle=studio.locator('[data-wardrobe-sheet-toggle]');
  const stage=studio.locator('.cad-wardrobe-stage'),field=studio.locator('[data-wardrobe-field=bays]');
  const mode=()=>studio.getAttribute('data-wardrobe-sheet-mode');
  const tab=key=>studio.locator('[data-wardrobe-tab='+key+']');
  const height=async()=>(await stage.boundingBox()).height;
  const balanced=await height();
  assert.equal(await mode(),'balanced');
  await field.selectOption('1',{force:true});
  await toggle.tap();assert.equal(await mode(),'tools');assert.ok(await height()<balanced);
  await field.selectOption('6',{force:true});
  for(const key of ['layout','finishes','doors','hardware','review','dimensions']){
    await tab(key).tap();assert.equal(await mode(),'tools');
    const hit=await studio.locator('[data-wardrobe-bay],[data-wardrobe-sheet-toggle],[data-wardrobe-tab]').evaluateAll(nodes=>nodes.map(n=>{
      const r=n.getBoundingClientRect();
      return r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
    assert.equal(hit.length,13);assert.ok(hit.every(Boolean),key+' '+JSON.stringify(hit));
  }
  await toggle.tap();assert.equal(await mode(),'preview');assert.ok(await height()>balanced);
  await tab('layout').tap();assert.equal(await mode(),'balanced');assert.equal(await height(),balanced);
  await toggle.focus();await page.keyboard.press('ArrowDown');assert.equal(await mode(),'preview');
  await page.keyboard.press('Escape');assert.equal(await mode(),'balanced');
  assert.ok(await tab('layout').evaluate(n=>document.activeElement===n));
  await toggle.focus();
  await page.keyboard.press('ArrowUp');assert.equal(await mode(),'tools');
  assert.ok(await toggle.evaluate(n=>document.activeElement===n));
  await page.setViewportSize({width:1024,height:820});
  await toggle.waitFor({state:'hidden'});
  assert.equal(await tab('layout').getAttribute('aria-selected'),'true');
});

test('wardrobe vertical sheet drag changes size only on release and does not activate the underlying tab',async t=>{
  if(process.env.BROWSER_ENGINE&&process.env.BROWSER_ENGINE!=='chromium')return t.skip('CDP touch injection requires Chromium');
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.addScriptTag({path:path.join(root,'vendor/motion-15.0.2/dom-mini.js')});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),client=await page.context().newCDPSession(page);
  const stage=studio.locator('.cad-wardrobe-stage');
  async function drag(selector,dy,expected){
    const before=await stage.boundingBox(),r=await studio.locator(selector).boundingBox();
    const x=r.x+r.width/2,y=r.y+r.height/2;
    const dispatch=(type,offset=0)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:1,x,y:y+offset,radiusX:3,radiusY:3,force:1}]});
    await dispatch('touchStart');
    for(let i=1;i<=6;i++)await dispatch('touchMove',dy*i/6);
    assert.deepEqual(await stage.boundingBox(),before);
    await dispatch('touchEnd');
    await page.waitForFunction(mode=>document.querySelector('[data-wardrobe-studio]').dataset.wardrobeSheetMode===mode,expected,{timeout:2500});
    assert.equal(await studio.getAttribute('data-wardrobe-panel'),'dimensions');
  }
  await drag('[data-wardrobe-tab=doors]',-70,'tools');
  await drag('[data-wardrobe-swipe-handle]',68,'balanced');
  await drag('[data-wardrobe-tab=layout]',65,'preview');
  await page.emulateMedia({reducedMotion:'reduce'});
  await drag('[data-wardrobe-sheet-toggle]',-65,'balanced');
  await studio.locator('[data-wardrobe-tab=doors]').tap();
  assert.equal(await studio.getAttribute('data-wardrobe-panel'),'doors');
});

test('bedroom RTL phone panel swipes switch tabs and vertical gestures scroll the active panel independently',async t=>{
  if(process.env.BROWSER_ENGINE&&process.env.BROWSER_ENGINE!=='chromium')return t.skip('CDP touch injection requires Chromium');
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),panel=studio.locator('[role=tabpanel]:visible');
  const client=await page.context().newCDPSession(page);
  async function swipe(dx,dy,useHandle=false){
    const pos=useHandle?await studio.locator('[data-wardrobe-swipe-handle]').evaluate(el=>{
      const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};
    }):await panel.evaluate((el,[dx,dy])=>{
      const r=el.getBoundingClientRect();
      if(dy){
        // A vertical drag on a real card should scroll the panel without applying it.
        // No strip of empty space is required for native touch scrolling.
        for(const card of el.querySelectorAll('[data-wardrobe-module]:not([hidden])')){
          const box=card.getBoundingClientRect(),x=box.left+box.width/2,y=Math.min(box.bottom-6,r.bottom-8,innerHeight-8);
          if(y<box.top+5||y+dy<r.top+4||!card.contains(document.elementFromPoint(x,y)))continue;
          return {x,y};
        }
        return;
      }
      const noSwipe='input,select,textarea,button,a,summary,[data-wardrobe-module-strip]';
      for(let y=Math.ceil(r.top+12);y<Math.min(r.bottom,innerHeight)-10;y+=4){
        for(let x=Math.ceil(r.left+12);x<r.right-10;x+=4){
          if(x+dx<r.left+3||x+dx>r.right-3||y+dy<r.top+3||y+dy>r.bottom-3)continue;
          // Chromium expands nearby buttons for a finger. Require an exposed
          // touch footprint, including the edges, rather than a single pixel.
          const exposed=([ox,oy])=>{
            const target=document.elementFromPoint(x+ox,y+oy);
            return target&&el.contains(target)&&!target.closest(noSwipe);
          };
          if([[0,0],[0,-12],[0,12],[-12,0],[12,0]].every(exposed))return {x,y};
        }
      }
    },[dx,dy]);
    assert.ok(pos,dy?'visible module card permits vertical scrolling':'exposed panel permits horizontal paging');
    const dispatch=(type,x,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:1,x,y,radiusX:4,radiusY:4,force:1}]});
    await dispatch('touchStart',pos.x,pos.y);
    for(let i=1;i<=8;i++)await dispatch('touchMove',pos.x+dx*i/8,pos.y+dy*i/8);
    await dispatch('touchEnd');
  }
  assert.equal(await studio.getAttribute('data-wardrobe-panel'),'dimensions');
  await swipe(100,0);
  await studio.locator('[data-wardrobe-tab=layout][aria-selected=true]').waitFor();
  assert.equal(await studio.getAttribute('data-wardrobe-projection'),'3d');
  await swipe(-100,0,true);
  await studio.locator('[data-wardrobe-tab=dimensions][aria-selected=true]').waitFor();
  assert.equal(await studio.getAttribute('data-wardrobe-projection'),'3d');
  assert.equal(await studio.locator('[data-wardrobe-field=width]').inputValue(),'1800');
  await swipe(100,0);
  await studio.locator('[data-wardrobe-tab=layout][aria-selected=true]').waitFor();
  const pressed=()=>panel.locator('[data-wardrobe-module][aria-pressed=true]').evaluateAll(nodes=>nodes.map(n=>n.dataset.wardrobeModule));
  const scrollLeft=()=>studio.locator('[data-wardrobe-module-strip]').evaluate(rail=>rail.scrollLeft);
  const before=await pressed(),start=await scrollLeft();
  await swipe(0,-95);
  await page.waitForFunction(()=>document.querySelector('[data-wardrobe-sheet=layout]').scrollTop>0);
  assert.equal(await studio.getAttribute('data-wardrobe-panel'),'layout');
  assert.deepEqual(await pressed(),before);
  assert.equal(await scrollLeft(),start);
});

test('Arabic phone renders raw MDF from its own fibre map and undo restores the selected board finish',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=k=>studio.locator('[data-wardrobe-tab='+k+']');
  await tab('finishes').tap();
  const stock=studio.locator('[data-wardrobe-field=boardStock]'),undo=studio.locator('[data-wardrobe-history=undo]');
  const original=await stock.inputValue();await stock.selectOption('raw-mdf');
  await page.waitForFunction(()=>document.querySelector('model-viewer[data-state=ready]')?.model?.materials.some(m=>m.name==='raw-mdf'),null,{timeout:45000});
  const result=await studio.locator('model-viewer[data-state=ready]').evaluate(async v=>{
    const bytes=new Uint8Array(await (await fetch(v.src)).arrayBuffer());
    const size=new DataView(bytes.buffer).getUint32(12,true);
    const doc=JSON.parse(new TextDecoder().decode(bytes.slice(20,20+size)));
    const material=doc.materials.find(m=>m.name==='raw-mdf');
    const texture=doc.textures[material.pbrMetallicRoughness.baseColorTexture.index],view=doc.bufferViews[doc.images[texture.source].bufferView];
    const offset=28+size+(view.byteOffset||0),embedded=bytes.slice(offset,offset+view.byteLength);
    const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/raw-mdf.jpg'))?.name;
    const source=new Uint8Array(await (await fetch(url)).arrayBuffer());
    return {same:embedded.length===source.length&&embedded.every((b,i)=>b===source[i]),wood:doc.materials.some(m=>['oak','plywood','american-walnut'].includes(m.name))};
  });
  assert.deepEqual(result,{same:true,wood:false});
  await undo.tap();assert.equal(await stock.inputValue(),original);
  await page.waitForFunction(()=>{const m=document.querySelector('model-viewer[data-state=ready]')?.model?.materials;return m?.length&&!m.some(v=>v.name==='raw-mdf');},null,{timeout:45000});
});

test('supplier finish pickers apply nine independent swatches to both wardrobe surfaces on Arabic mobile',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');await studio.locator('[data-wardrobe-tab=finishes]').tap();
  const groups={starwood:['sw-102','sw-72','sw-53','sw-28'],yildiz:['ye-vt-014','ye-vt-275','ye-vt-302','ye-vt-068','ye-yt-10v']};
  for(const [surface,other] of [['interiorFinish','exteriorFinish'],['exteriorFinish','interiorFinish']]){
    const picker=studio.locator('[data-wardrobe-supplier='+surface+']'),field=key=>studio.locator('[data-wardrobe-field='+key+']');
    const previous=await field(other).inputValue();
    for(const [supplier,ids] of Object.entries(groups)){
      await picker.selectOption(supplier);
      for(const id of ids){
        const chip=studio.locator('[data-wardrobe-surface='+surface+'][data-wardrobe-swatch='+id+']');
        await chip.tap();assert.equal(await field(surface).inputValue(),id);assert.equal(await chip.getAttribute('aria-pressed'),'true');
        assert.equal(await field(other).inputValue(),previous);
      }
    }
    await picker.selectOption('mark');assert.equal(await field(surface).inputValue(),groups.yildiz.at(-1));
  }
});

test('bedroom color palettes set both live finishes and swap their roles',async t=>{
  const page=await fixture(t,{width:1024,height:768,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-tab=finishes]').click();
  const read=()=>studio.locator('[data-wardrobe-field=interiorFinish],[data-wardrobe-field=exteriorFinish]').evaluateAll(els=>
    Object.fromEntries(els.map(el=>[el.dataset.wardrobeField,el.value])));
  await studio.locator('[data-wardrobe-palette=dark]').click();
  const chosen=await read();
  assert.deepEqual(chosen,{interiorFinish:'american-walnut',exteriorFinish:'matte-graphite'});
  await studio.locator('[data-wardrobe-swap]').click();
  assert.deepEqual(await read(),{interiorFinish:chosen.exteriorFinish,exteriorFinish:chosen.interiorFinish});
  for(const role of ['interiorFinish','exteriorFinish']){
    const chip=studio.locator('[data-wardrobe-surface='+role+'][aria-pressed=true]');
    assert.equal(await chip.getAttribute('data-wardrobe-swatch'),(await read())[role]);
  }
});

test('bedroom mixed aluminium leaves and interior LED persist through reload and keep purchased leaves off wooden CNC sheets',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=k=>studio.locator('[data-wardrobe-tab='+k+']');
  await tab('doors').tap();
  await selectDoorOption(studio,'doorLeaves','2');
  const material=(leaf,finish)=>studio.locator('[data-wardrobe-leaf="'+leaf+'"] [data-wardrobe-door-material='+finish+']');
  await material(2,'aluminium').tap();
  await studio.locator('[data-wardrobe-bay="1"]').tap();
  await material(1,'mirror').tap();
  await tab('review').tap();await tab('hardware').tap();
  await studio.locator('[data-wardrobe-field=hardwareBay]').selectOption('2');
  await chooseWardrobeFitting(studio,'hinge','blum-clip-110-inserta');
  await tab('review').tap();await studio.locator('[data-wardrobe-led]').check();
  await page.waitForFunction(()=>{
    const v=document.querySelector('model-viewer[data-wardrobe-renderer][data-state=ready]');
    const materials=v?.model?.materials??[];
    return materials.some(m=>m.name==='brushed-aluminium'&&m.pbrMetallicRoughness.metallicFactor>.5)&&
      materials.some(m=>m.name==='mirror'&&m.pbrMetallicRoughness.metallicFactor>.9&&m.pbrMetallicRoughness.roughnessFactor<.15)&&
      materials.some(m=>m.name==='Warm LED diffuser'&&m.emissiveFactor[0]>0);
  },null,{timeout:20000});
  const [download]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const files=unzipSync(await require('node:fs/promises').readFile(await download.path()));
  const design=strFromU8(files['Wardrobe.markwardrobe.json']),settings=JSON.parse(design).spec;
  assert.deepEqual(settings.bays[0].leafMaterials,['wood','aluminium']);assert.equal(settings.led,true);
  assert.deepEqual(settings.bays[1].leafMaterials,['mirror']);
  const parts=JSON.parse(strFromU8(files['Wardrobe.markcad.json'])).parts;
  assert.equal(parts.find(p=>p.id==='bay-1-door-2').fabrication,false);
  assert.equal(parts.find(p=>p.id==='bay-2-door-1').fabrication,false);
  assert.notEqual(parts.find(p=>p.id==='bay-1-door-1').fabrication,false);
  const line=strFromU8(files['Parts.csv']).split('\r\n').find(l=>l.startsWith('"bay-1-door-2"'));
  assert.match(line,/"false"$/);
  const shopping=strFromU8(files['Shopping-list.csv']).split('\r\n').slice(1);
  for(const row of ['mirrored-door-assembly,bay-2-door-1,1,592,2196','aluminium-front,bay-1-door-2,1,299,2196',
    'hanging-rail,bay-1-rail,1,568,','105-51-04,bay-1-rail,2,,','rail-socket-fixing-screw,bay-1-rail,4,,','warm-led-strip,,1,,','71B3590,,5,,','71B3690,,5,,','174H7100E,,10,,']){
    assert.ok(shopping.includes(row),JSON.stringify({row,shopping}));
  }
  await studio.locator('[data-wardrobe-led]').uncheck();
  await tab('doors').tap();await studio.locator('[data-wardrobe-bay="0"]').tap();await material(2,'wood').tap();
  await tab('review').tap();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await chooser.setFiles({name:'wardrobe.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(design)});
  await studio.getByText('Design opened.',{exact:true}).waitFor();
  assert.equal(await studio.locator('[data-wardrobe-led]').isChecked(),true);
  await tab('doors').tap();assert.equal(await material(2,'aluminium').getAttribute('aria-checked'),'true');
  await tab('review').tap();await tab('hardware').tap();
  await chooseWardrobeFitting(studio,'hinge','blum-clip-110-inserta');
  assert.equal(await studio.locator('[data-cad-action=wardrobeHardwareCnc]').isDisabled(),true);
});

test('the 450 mm drawer runner is blocked on a closed bay and a shallow carcass and restores when a compatible open bay is chosen',async t=>{
  const page=await fixture(t,{width:1024,height:768,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const tab=name=>studio.locator('[data-wardrobe-tab='+name+']');
  // Isolate the runner so automatic hinge and connector holes cannot keep the drill preview alive.
  const {defaultWardrobe}=await import('../modules/cad/bedroom-wardrobe.mjs');
  const {serializeWardrobeDesign}=await import('../modules/cad/bedroom-design-file.mjs');
  await tab('review').click();
  const [file]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').click()]);
  await file.setFiles({name:'runner.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(serializeWardrobeDesign(defaultWardrobe()))});
  await studio.getByText('Design opened.',{exact:true}).waitFor();
  async function tools(){await tab('review').click();await tab('hardware').click();}
  await tools();
  const runner=studio.locator('[data-wardrobe-hardware=runners]');
  assert.equal(await runner.isDisabled(),true); // the first default compartment has no drawers
  await studio.locator('[data-wardrobe-field=hardwareBay]').selectOption('1');
  await chooseWardrobeFitting(studio,'runner','blum-230m4500');
  const cut=studio.locator('[data-cad-action=wardrobeHardwareCnc]');
  assert.equal(await cut.isDisabled(),true);
  assert.ok((await studio.locator('[data-wardrobe-hardware-status]').innerText()).length>0);
  await tab('layout').click();await studio.locator('[data-wardrobe-field=doors]').selectOption('0');
  await tools();assert.equal(await cut.isDisabled(),true);
  await studio.locator('[data-wardrobe-field=runnerPilotDepth]').fill('12');
  assert.equal(await cut.isEnabled(),true);
  assert.ok(await studio.locator('[data-wardrobe-drill-part] option').count()>=2);
  await tab('dimensions').click();await studio.locator('[data-wardrobe-field=depth]').fill('320');
  await tools();assert.equal(await cut.isDisabled(),true);
  await tab('dimensions').click();await studio.locator('[data-wardrobe-field=depth]').fill('600');
  await tools();assert.equal(await cut.isEnabled(),true);
  // Open drawer bay 2: the second/right divider is drilled on its back face.
  await cut.click();
  const dialog=page.locator('dialog.cad-sheet-dialog[open]');
  await dialog.locator('[data-cad-action=sheetLayout]').click();
  const packages=dialog.locator('[data-cad-action=blumSheetPack]');
  await packages.first().waitFor();
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const runnerHoles=[];
  for(const button of await packages.all()){
    const [pack]=await Promise.all([page.waitForEvent('download'),button.click()]);
    const bytes=await require('node:fs/promises').readFile(await pack.path());
    if(process.env.CAD_SETUP_CAPTURE)await require('node:fs/promises').writeFile(path.join(process.env.CAD_SETUP_CAPTURE,'Runner-'+pack.suggestedFilename()),bytes);
    const archive=unzipSync(bytes);
    const [columns,...values]=strFromU8(archive['drilling.csv']).trim().split('\r\n').map(l=>l.split(',').map(v=>v.replace(/^"|"$/g,'')));
    for(const row of values)runnerHoles.push(Object.fromEntries(columns.map((key,i)=>[key,row[i]])));
  }
  for(const [id,face] of [['upright-2','top'],['upright-3','bottom']]){
    const ops=runnerHoles.filter(r=>r.hardware==='230M4500'&&r.part_id===id&&r.face===face&&Number(r.panel_y_mm)===26.5);
    assert.deepEqual(ops.map(r=>Number(r.panel_x_mm)).sort((a,b)=>a-b),[59,187,283,411]);
    assert.ok(ops.every(r=>r.diameter_mm==='5'&&r.depth_mm==='12'));
  }
  await dialog.locator('[data-cad-action=cancel]').click();
  await chooseWardrobeFitting(studio,'runner','none');assert.equal(await studio.locator('[data-wardrobe-drill-preview]').count(),0);
});

test('phone taps open and close a compartment directly in the model and the front elevation',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),canvas=studio.locator('[data-wardrobe-preview]');
  await useFastWardrobeDrawing(studio);
  await page.waitForFunction(()=>Number(document.querySelector('[data-wardrobe-preview]')?.dataset.renderedParts)>0);
  const state=()=>studio.getAttribute('data-wardrobe-open-bays');
  const baseline=await state();
  const rect=await canvas.boundingBox(),x=Math.round(rect.x+rect.width*.5),y=Math.round(rect.y+rect.height*.56);
  await page.touchscreen.tap(x,y);
  const opened=await state();assert.notEqual(opened,baseline,'native model hit test');
  await page.touchscreen.tap(x,y);assert.equal(await state(),baseline,'second touch closes the same compartment');
  await studio.locator('[data-wardrobe-tool=projection]').tap();
  const elevation=studio.locator('[data-wardrobe-elevation]');
  async function hitBay(index,doorOnly=false){
    const point=await elevation.evaluate((svg,{index,doorOnly})=>{
      const selector='[data-bedroom-bay="'+index+'"]'+(doorOnly?'[data-bedroom-door]':'');
      for(const poly of svg.querySelectorAll(selector)){
        const r=poly.getBoundingClientRect();
        if(r.width<1||r.height<1)continue;
        const x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
        if(document.elementFromPoint(x,y)?.closest(selector))return [x,y];
      }
      return null;
    },{index,doorOnly});
    assert.ok(point,'touchable projected compartment '+index);await page.touchscreen.tap(...point);
  }
  await hitBay(0,true);assert.notEqual(await state(),baseline);
  await hitBay(0);assert.equal(await state(),baseline);
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  await studio.locator('[data-wardrobe-bay="1"]').tap();
  if(!await elevation.isVisible())await studio.locator('[data-wardrobe-tool=projection]').tap();
  const layoutOpened=await state();
  const interior=await elevation.evaluate(svg=>{
    const {cadLeft,cadBottom,cadScale}=svg.dataset;
    const p=new DOMPoint(+cadLeft+220*cadScale,+cadBottom-850*cadScale).matrixTransform(svg.getScreenCTM());
    return [Math.round(p.x),Math.round(p.y)];
  });
  await page.touchscreen.tap(...interior);
  assert.equal(await studio.getAttribute('data-wardrobe-selected-bay'),'0');
  assert.equal(await state(),layoutOpened,'editing selects the compartment without swinging its door');
  await studio.locator('[data-wardrobe-tool=projection]').tap();
  if(process.env.CAD_HOME_CAPTURE){
    if(!(await state()))await page.touchscreen.tap(x,y);
    await activateWardrobeTool(studio,'[data-wardrobe-realistic]');
    await page.waitForFunction(()=>document.querySelector('model-viewer[data-state=ready]')?.loaded,null,{timeout:45000});
    await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-537-open.png')});
  }
});

test('mobile Grid quick selection opens and downloads six Grid and nine straight editable wardrobes',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  const showroom=page.locator('[data-wardrobe-showroom]'),studio=page.locator('[data-wardrobe-studio]');
  await showroom.locator('[data-showroom-filter=grid]').tap();
  const cases=[
    ['linen',2,[59,220,45],[[2,2,0,true]]],
    ['open',3,[59,220,40],[[5,0,1,false]]],
    ['entry',4,[49,235,59],[[6,0,1,false]]],
    ['display',5,[151,230,40],[[6,0,0,false],[5,0,0,false]]],
    ['twin',6,[124,255,70],[[2,2,2,true],[2,0,2,true]]],
    ['grid-7',7,[59,240,69],[[1,0,1,true]]]
  ];
  async function readCurrent(){
    await studio.locator('[data-wardrobe-tab=review]').tap();
    const [file]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-wardrobe-file=save]').tap()]);
    return JSON.parse(await require('node:fs/promises').readFile(await file.path(),'utf8'));
  }
  assert.equal(await showroom.locator('[data-showroom-quick]').count(),cases.length);
  const sortedWidths=await showroom.locator('[data-showroom-family=grid]:visible').evaluateAll(cards=>cards.map(card=>Number(card.dataset.showroomWidth)));
  assert.deepEqual(sortedWidths,[490,590,590,590,1240,1510]);
  for(const [id,series,size,modules] of cases){
    const button=showroom.locator('[data-showroom-quick='+id+']'),title=['تعليق وأدراج','رفوف عمودية','رفوف للمساحات الضيقة','رفوف مفتوحة بخانتين','خزانة تعليق مزدوجة','تعليق للملابس الطويلة'][series-2],label=title+' · '+size.join(' × ')+' cm';
    const product=button.locator('xpath=ancestor::article[1]');
    assert.equal(await product.locator('.cad-wardrobe-product-name').textContent(),title);
    assert.equal(await product.locator('.cad-wardrobe-product-measure bdi').textContent(),size.join(' × ')+' cm');
    assert.equal(await product.locator('.cad-wardrobe-product-code').textContent(),'GR-'+String(series).padStart(2,'0'));
    await button.tap();
    const {spec,name}=await readCurrent();assert.equal(name,label);
    assert.deepEqual([spec.width,spec.height,spec.depth],size.map(cm=>cm*10));
    assert.equal(spec.interiorFinish,'plywood');assert.equal(spec.exteriorFinish,'matte-greige');
    assert.deepEqual(spec.bays.map(b=>[b.shelves,b.drawers,b.doors,b.rail]),modules);
    if(id==='twin')assert.deepEqual(spec.bays.map(b=>b.moduleLayout),['grid-hang-two','grid-double-hang']);
    if(id==='open'||id==='entry'){
      assert.equal(spec.bays[0].hingeSide,'right');
      await studio.locator('[data-wardrobe-tab=doors]').tap();
      const sense=studio.locator('[data-wardrobe-field=hingeSide]');assert.equal(await sense.inputValue(),'right');
      await selectDoorOption(studio,'hingeSide','left');assert.equal((await readCurrent()).spec.bays[0].hingeSide,'left');
    }
    if(id==='display'){
      assert.equal(spec.bays[0].weight,spec.bays[1].weight);
      await studio.locator('[data-wardrobe-tab=dimensions]').tap();
      await studio.locator('[data-wardrobe-field=width]').fill('1600');
    }
    await studio.locator('[data-wardrobe-gallery-toggle]').tap();
  }
  await showroom.locator('[data-showroom-quick=display]').tap();
  assert.equal(await studio.locator('[data-wardrobe-field=width]').inputValue(),'1510');
  await studio.locator('[data-wardrobe-gallery-toggle]').tap();
  await showroom.locator('[data-showroom-filter=mark]').tap();
  await showroom.locator('[data-showroom-design=display]').tap();
  const legacy=await readCurrent();assert.equal(legacy.spec.bays.length,3);assert.equal(legacy.spec.bays[1].drawers,2);
  await studio.locator('[data-wardrobe-gallery-toggle]').tap();
  await showroom.locator('[data-showroom-filter=straight]').tap();
  const ids=['25','35','50','v1','v2','v3','v4','v5','v6'];
  assert.deepEqual(await showroom.locator('[data-showroom-straight]').evaluateAll(els=>els.map(el=>el.dataset.showroomStraight)),ids);
  for(const id of ids){
    await showroom.locator('[data-showroom-straight="'+id+'"]').tap();
    const {spec}=await readCurrent();assert.deepEqual([spec.width,spec.height,spec.depth],[id.startsWith('v')?1000:Number(id)*10,2250,600]);
    assert.ok(spec.bays.every(b=>b.moduleLayout.startsWith('straight-')));
    assert.equal(spec.interiorFinish,'plywood');assert.equal(spec.exteriorFinish,'matte-greige');
    assert.equal(spec.bays.length,['v2','v3','v4'].includes(id)?2:1);
    await studio.locator('[data-wardrobe-gallery-toggle]').tap();
  }
});

test('Grid module library starts with 36 directly tappable pictures and filters real internal and external furniture per selected bay, preserves raised drawers in files and workshop exports',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=key=>studio.locator('[data-wardrobe-tab='+key+']');
  await tab('layout').tap();
  assert.equal(await studio.locator('[data-wardrobe-module-family]').getAttribute('data-wardrobe-module-family'),'grid');
  const filter=value=>studio.locator('[data-wardrobe-drawer-layout='+value+']').tap(),cards=studio.locator('[data-wardrobe-module]');
  const strip=studio.locator('[data-wardrobe-module-strip]');
  assert.equal(await strip.locator('svg.cad-wardrobe-layout-art').count(),36);
  assert.ok(await strip.locator('svg.cad-wardrobe-layout-art').evaluateAll(art=>art.every(svg=>svg.childElementCount>0)));
  assert.equal(await strip.locator('button>.cad-wardrobe-layout-name').count(),36);
  const frame=await strip.boundingBox(),switcher=await studio.locator('[data-wardrobe-module-family]').boundingBox();
  assert.ok(frame&&switcher&&switcher.y>=frame.y+frame.height,'pictures appear before auxiliary controls');
  assert.ok((await strip.locator('button').evaluateAll(nodes=>nodes.map(b=>b.getAttribute('aria-label')))).every(Boolean));
  assert.equal(await cards.count(),36);await filter('internal');assert.equal(await cards.count(),27);
  await studio.locator('[data-wardrobe-module=grid-double-hang]').tap();
  await studio.locator('[data-wardrobe-bay="1"]').tap();await filter('external');assert.equal(await cards.count(),9);
  await studio.locator('[data-wardrobe-module]:visible').first().focus();await page.keyboard.press('End');
  const last=studio.locator('[data-wardrobe-module=grid-outer-shelves-three]');
  await last.tap();assert.equal(await last.getAttribute('aria-pressed'),'true');
  const width=await page.evaluate(()=>document.documentElement.scrollWidth);
  assert.ok(width<=391);
  await page.waitForFunction(async()=>{
    const viewer=document.querySelector('model-viewer[data-state=ready]');if(!viewer?.src)return false;
    try{const buffer=await (await fetch(viewer.src)).arrayBuffer();
      const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,new DataView(buffer).getUint32(12,true))));
      return json.nodes.some(n=>n.name?.includes('bay-2-drawer-5'));
    }catch{return false;}
  },null,{timeout:45000});
  if(process.env.CAD_GRID_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_GRID_CAPTURE,'Wardrobe-Grid-Phone.png')});
  await tab('review').tap();
  const [dl]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const archive=unzipSync(await require('node:fs/promises').readFile(await dl.path()));
  const saved=JSON.parse(strFromU8(archive['Wardrobe.markwardrobe.json'])).spec;
  assert.deepEqual(saved.bays.map(b=>b.moduleLayout),['grid-double-hang','grid-outer-shelves-three',undefined]);
  const parts=JSON.parse(strFromU8(archive['Wardrobe.markcad.json'])).parts;
  assert.ok(parts.some(p=>p.id==='bay-1-upper-rail'));
  const door=parts.find(p=>p.id==='bay-2-door-1'),outside=parts.find(p=>p.id==='bay-2-drawer-2-front');
  assert.equal(door.pose.origin[2]-outside.pose.origin[2]-outside.height,4);
  await studio.locator('[data-cad-action=wardrobeCnc]').tap();
  const dialog=page.locator('dialog.cad-sheet-dialog[open]');
  await dialog.locator('[data-cad-action=sheetLayout]').tap();
  const [dxf]=await Promise.all([page.waitForEvent('download'),dialog.locator('[data-cad-action=exportDxf]').first().tap()]);
  assert.ok(require('../cad-core.js').importDxf(await require('node:fs/promises').readFile(await dxf.path(),'utf8')).ok);
});

test('wardrobe oak and walnut cards open the chosen finish and reversed compartments retain their own layouts and lighting',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  const gallery=page.locator('[data-wardrobe-showroom]'),card=gallery.locator('[data-showroom-model=custom]');
  const studio=page.locator('[data-wardrobe-studio]'),tab=id=>studio.locator('[data-wardrobe-tab='+id+']');
  await card.locator('img').evaluate(el=>el.decode());
  assert.match(await card.locator('img').getAttribute('src'),/gallery-mark-custom-matte-greige\.webp\?v=550$/);
  await card.locator('[data-showroom-swatch=american-walnut]').tap();
  await gallery.locator('[data-showroom-model=custom][data-showroom-rendered=american-walnut]').waitFor();
  assert.match(await card.locator('img').getAttribute('src'),/custom-american-walnut\.webp\?v=550$/);
  await card.locator('[data-showroom-design]').tap();
  await tab('layout').tap();assert.equal(await studio.locator('[data-wardrobe-module-family]').getAttribute('data-wardrobe-module-family'),'grid');
  await studio.locator('[data-wardrobe-module=grid-long-hang]').tap();
  await studio.locator('[data-wardrobe-bay-light=internal]').tap();
  await studio.locator('[data-wardrobe-flip-bays]').tap();
  assert.equal(await studio.locator('[data-wardrobe-bay="2"]').getAttribute('aria-pressed'),'true');
  for(let i=0;i<2;i++)await studio.locator('[data-wardrobe-flip-bays]').tap();
  await tab('review').tap();
  const [file]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-wardrobe-file=save]').tap()]);
  const {spec}=JSON.parse(await require('node:fs/promises').readFile(await file.path(),'utf8'));
  assert.equal(spec.exteriorFinish,'american-walnut');
  assert.equal(spec.bays.at(-1).moduleLayout,'grid-long-hang');assert.equal(spec.bays.at(-1).led,true);
  assert.equal(spec.bays[0].led,undefined);
});

test('wardrobe specialty shapes are editable across runs, and change to ordinary doors resets the folding mechanism',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  const gallery=page.locator('[data-wardrobe-showroom]'),studio=page.locator('[data-wardrobe-studio]');
  await gallery.locator('[data-showroom-filter=shape]').tap();
  assert.equal(await gallery.locator('[data-showroom-shape]').count(),17);
  await gallery.locator('[data-showroom-shape=corner-accordion-four]').tap();
  await studio.locator('[data-wardrobe-tab=doors]').tap();
  assert.equal(await studio.locator('[data-wardrobe-field=doorMotion]').inputValue(),'bifold');
  await selectDoorOption(studio,'doorLeaves','1');
  await studio.locator('[data-wardrobe-tab=review]').tap();
  const [dl]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-wardrobe-file=save]').tap()]);
  const {spec}=JSON.parse(await require('node:fs/promises').readFile(await dl.path(),'utf8'));
  assert.equal(spec.bays[0].doors,1);assert.equal(spec.bays[0].doorMotion,undefined);
  assert.equal(spec.interiorFinish,'plywood');assert.equal(spec.exteriorFinish,'matte-greige');
  assert.equal(spec.returnWing.bays[0].doorMotion,'bifold');
});
test('touching either panel of a bifold pair drives both physical hinges and preserves the loaded scene',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.emulateMedia({reducedMotion:'no-preference'});await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-tab=doors]').tap();
  await studio.locator('[data-wardrobe-bay="0"]').tap();
  await selectDoorOption(studio,'doorLeaves','2');
  await selectDoorOption(studio,'doorMotion','bifold');
  await page.waitForFunction(()=>{
    const v=document.querySelector('model-viewer[data-state=ready]');if(!v)return false;
    const scene=v[Object.getOwnPropertySymbols(v).find(s=>s.description==='scene')];
    const parent=scene?.getObjectByName('bay-1-door-1-hinge'),child=scene?.getObjectByName('bay-1-door-2-hinge');
    return !!parent&&child?.parent===parent;
  },null,{timeout:45000});
  const viewer=studio.locator('model-viewer[data-state=ready]');
  const initial=await viewer.evaluate(async v=>{
    const scene=v[Object.getOwnPropertySymbols(v).find(s=>s.description==='scene')];
    const nodes=[1,2].map(i=>scene.getObjectByName('bay-1-door-'+i+'-hinge'));
    const bytes=await(await fetch(v.src)).arrayBuffer(),len=new DataView(bytes).getUint32(12,true),model=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,len)));
    const hinges=[1,2].map(i=>model.nodes.find(node=>node.name==='bay-1-door-'+i+'-hinge'));
    if(hinges.some(n=>!n)||nodes.some(n=>!n))throw Error('Both loaded bifold hinge nodes are required');
    const indices=hinges.map(n=>model.nodes[n.children[0]].mesh);
    window.bifoldAngles=()=>nodes.map(n=>n.quaternion.y);
    window.bifoldHit=(which)=>{
      const r=v.getBoundingClientRect(),hits=[];
      for(let y=r.top+20;y<r.bottom-20;y+=4)for(let x=r.left+12;x<r.right-12;x+=4){
        if(document.elementFromPoint(x,y)!==v)continue;
        const h=v.surfaceFromPoint(x,y);
        if(h&&Number(h.split(' ',1)[0])===indices[which])hits.push([x,y]);
      }
      return hits[Math.floor(hits.length/2)];
    };
    return {src:v.src,angles:window.bifoldAngles(),target:window.bifoldHit(1)};
  });
  assert.deepEqual(initial.angles,[0,0]);assert.ok(initial.target,'the trailing panel is touchable');
  await page.touchscreen.tap(...initial.target);
  await page.waitForFunction(()=>Math.abs(window.bifoldAngles()[1]-Math.sin(167.5*Math.PI/360))<.00005);
  assert.ok(Math.abs((await page.evaluate(()=>window.bifoldAngles()))[0]+Math.sin(85.5*Math.PI/360))<.006);
  assert.equal(await viewer.evaluate(v=>v.src),initial.src);
  if(process.env.CAD_STUDIO_CAPTURE_DIR)await page.screenshot({path:path.join(process.env.CAD_STUDIO_CAPTURE_DIR,'Bedroom-bifold-touch-390.png')});
  // From the starting room angle the folded leaf is edge-on behind the phone toolbar.
  // Orbit to expose its actual surface, then touch the leaf to close the pair.
  for(let turn=0;turn<2;turn++){
    const before=await viewer.evaluate(v=>v.getCameraOrbit().theta);
    await activateWardrobeTool(studio,'[data-wardrobe-camera=right]');
    await page.waitForFunction(before=>{
      const theta=document.querySelector('model-viewer[data-state=ready]').getCameraOrbit().theta;
      const turn=Math.atan2(Math.sin(theta-before),Math.cos(theta-before));
      return Math.abs(turn-Math.PI/8)<.015;
    },before);
  }
  const lead=await page.evaluate(()=>window.bifoldHit(0));assert.ok(lead,'the pinned folded panel can be picked to close both');
  await page.touchscreen.tap(...lead);await page.waitForFunction(()=>window.bifoldAngles().every(v=>Math.abs(v)<.001));
  assert.equal(await viewer.evaluate(v=>v.src),initial.src);
  await activateWardrobeTool(studio,'[data-wardrobe-person=enabled]',el=>el.check());
  const actorViewer=studio.locator('model-viewer[data-state=ready][data-person]:not([data-person=off])');await actorViewer.waitFor({timeout:30000});
  assert.equal(await actorViewer.evaluate(v=>v.availableAnimations.some(name=>/^mark-person-open-bay-1-door-[12]$/.test(name))),false);
});

test('angular 50 cm end loads as a splayed single open module on touch, displays its footprint and returns to an ordinary straight carcass',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=k=>studio.locator('[data-wardrobe-tab='+k+']');
  const {defaultWardrobe}=await import('../modules/cad/bedroom-wardrobe.mjs');
  const {serializeWardrobeDesign}=await import('../modules/cad/bedroom-design-file.mjs');
  const spec={...defaultWardrobe(),endAngle:'right',width:500,bays:[{shelves:2,drawers:0,doors:0,weight:1,rail:true,moduleLayout:'grid-hang-shoe'}]};
  await tab('review').tap();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await chooser.setFiles({name:'end.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(serializeWardrobeDesign(spec))});
  await studio.getByText('Design opened.',{exact:true}).waitFor();
  await tab('layout').tap();await studio.locator('[data-wardrobe-angle-hint]').waitFor();
  assert.equal(await studio.locator('[data-wardrobe-field=drawers]').isDisabled(),true);
  assert.equal(await studio.locator('[data-wardrobe-module=grid-outer-hang]').count(),0);
  assert.equal(await studio.locator('[data-wardrobe-module=grid-hang-shoe]').getAttribute('aria-pressed'),'true');
  const projection=studio.locator('[data-wardrobe-tool=projection]');await projection.tap();
  const poly=studio.locator('[data-wardrobe-elevation] [data-bedroom-wall=main] polygon');
  await poly.waitFor();
  const ends=await poly.evaluate(el=>[el.points[2].y,el.points[3].y]);assert.ok(ends[0]>ends[1]);
  assert.match(await studio.locator('[data-wardrobe-elevation]').textContent(),/330 mm/);
  await projection.tap();await tab('dimensions').tap();await studio.locator('[data-wardrobe-type-trigger]').tap();
  const picker=page.locator('[data-wardrobe-type-picker]');await picker.locator('[data-wardrobe-type-option=straight]').tap();await picker.locator('[data-wardrobe-type-confirm]').tap();
  assert.equal(await studio.locator('[data-wardrobe-field=bays]').isDisabled(),false);
  await tab('layout').tap();assert.equal(await studio.locator('[data-wardrobe-angle-hint]').isHidden(),true);
  assert.equal(await studio.locator('[data-wardrobe-field=drawers]').isDisabled(),false);
});

test('Grid 6 enters its doorless two-bay CM module inspection and preserves a touch orbit while switching bays',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const studio=page.locator('[data-wardrobe-studio]'),gallery=page.locator('[data-wardrobe-showroom]');
  await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  await gallery.locator('[data-showroom-filter=grid]').tap();
  const grid6=gallery.locator('[data-showroom-quick=twin]');assert.match(await grid6.getAttribute('aria-label'),/خزانة تعليق مزدوجة/);
  await grid6.tap();
  assert.equal(await studio.getAttribute('data-wardrobe-panel'),'layout');
  // The middle handles collide if both pairs swing open. Show the interior without moving the leaves.
  const interior=studio.locator('[data-wardrobe-view=interior]');
  assert.equal(await studio.getAttribute('data-wardrobe-open-bays'),'');
  assert.equal(await interior.getAttribute('aria-pressed'),'true');
  assert.equal(await studio.getAttribute('data-wardrobe-selected-bay'),'0');
  assert.equal(await studio.locator('[data-wardrobe-module^="grid-"]').count(),36);
  await studio.locator('[data-wardrobe-module=grid-hang-two]:visible').waitFor();
  const unit=studio.locator('[data-wardrobe-tool=units]');assert.equal(await unit.locator('bdi').textContent(),'CM');
  const viewer=studio.locator('model-viewer[data-state=ready][data-room=true]');await viewer.waitFor({timeout:40000});
  const scene=await viewer.evaluate(async v=>{
    const bytes=await (await fetch(v.src)).arrayBuffer(),length=new DataView(bytes).getUint32(12,true);
    const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length)));
    return gltf.nodes.map(n=>n.name).filter(Boolean);
  });
  assert.ok(scene.includes('خانة 1 · رف 1')&&scene.includes('خانة 2 · رف 1'),'the interior exposes both bays');
  assert.ok(!scene.some(name=>/^bay-\d+-door-|باب/.test(name)),'the inspection model omits both sets of doors');
  const orbit=()=>viewer.evaluate(async v=>{
    await v.updateComplete;v.jumpCameraToGoal();await new Promise(requestAnimationFrame);
    const {theta,phi,radius}=v.getCameraOrbit(),p=v.getCameraTarget();
    const angle=theta*180/Math.PI;
    return {theta:(angle%360+360)%360,phi:phi*180/Math.PI,eyeY:p.y+radius*Math.cos(phi),url:v.src};
  });
  const start=await orbit();t.diagnostic(JSON.stringify(start));
  assert.ok(Math.abs(start.theta-213)<.5&&Math.abs(start.phi-62)<.5,'right exterior panel and roof visible');
  assert.ok(start.eyeY>2.55&&start.eyeY<3.13-.1,'eye above cabinet roof, below the ceiling');
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-539-grid6-390.png')});
  if(!process.env.BROWSER_ENGINE||process.env.BROWSER_ENGINE==='chromium'){
    const box=await viewer.boundingBox(),client=await page.context().newCDPSession(page);
    const x=box.x+box.width*.42,y=box.y+box.height*.4;
    for(let i=0;i<=5;i++)await client.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:x+i*9,y,id:1}]});
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await client.detach();
    await page.waitForFunction(()=>{
      const theta=document.querySelector('model-viewer[data-state=ready]').getCameraOrbit().theta*180/Math.PI;
      return Math.abs((theta%360+360)%360-213)>1;
    });
  }
  await viewer.evaluate(async v=>{for(let i=0;i<12;i++)await new Promise(requestAnimationFrame);v.jumpCameraToGoal();});
  const rotated=await orbit();
  for(const i of [1,0,1,0])await studio.locator('[data-wardrobe-bay="'+i+'"]').tap();
  const end=await orbit();assert.equal(end.url,start.url);assert.ok(Math.abs(end.theta-rotated.theta)<.2);
  assert.equal(await studio.getAttribute('data-wardrobe-open-bays'),'');
  assert.equal(await interior.getAttribute('aria-pressed'),'true');
  await studio.locator('[data-wardrobe-gallery-toggle]').tap();await gallery.locator('[data-showroom-quick=display]').tap();
  assert.equal(await studio.getAttribute('data-wardrobe-panel'),'dimensions');assert.equal(await unit.locator('bdi').textContent(),'MM');
  await studio.locator('[data-wardrobe-gallery-toggle]').tap();await grid6.tap();
  await activateWardrobeTool(studio,'[data-wardrobe-tool=units]');assert.equal(await unit.locator('bdi').textContent(),'IN');
  await studio.locator('[data-wardrobe-bay="1"]').tap();assert.equal(await unit.locator('bdi').textContent(),'IN');
  await studio.locator('[data-wardrobe-tab=review]').tap();
  const [saved]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-wardrobe-file=save]').tap()]);
  assert.deepEqual(JSON.parse(require('node:fs').readFileSync(await saved.path(),'utf8')).spec.bays.map(b=>b.doors),[2,2]);
  const [picker]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await picker.setFiles({name:saved.suggestedFilename(),mimeType:'application/json',buffer:require('node:fs').readFileSync(await saved.path())});
  await studio.getByText('تم فتح تصميم الخزانة.',{exact:true}).waitFor();
  assert.equal(await studio.getAttribute('data-wardrobe-panel'),'review');assert.equal(await unit.locator('bdi').textContent(),'IN');
  assert.equal(await studio.getAttribute('data-wardrobe-open-bays'),'');
});

test('door dock keeps numbered bays above tabs and provides separate complete keyboard and touch material controls per leaf',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=k=>studio.locator('[data-wardrobe-tab='+k+']');
  const {defaultWardrobe}=await import('../modules/cad/bedroom-wardrobe.mjs');
  const {serializeWardrobeDesign}=await import('../modules/cad/bedroom-design-file.mjs');
  const spec=defaultWardrobe();spec.width=1500;spec.bays=spec.bays.slice(0,2);spec.bays.forEach(b=>b.doors=2);
  spec.exteriorFinish='matte-greige';spec.interiorFinish='oak';
  await tab('review').tap();const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await chooser.setFiles({name:'walk-in.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(serializeWardrobeDesign(spec))});
  await studio.getByText('تم فتح تصميم الخزانة.',{exact:true}).waitFor();
  await tab('doors').tap();
  const stage=studio.locator('[data-wardrobe-bay-strip]'),config=studio.locator('[data-wardrobe-door-section=configuration]');
  const materials=studio.locator('[data-wardrobe-door-section=materials]'),bay=n=>stage.locator('[data-wardrobe-bay="'+n+'"]');
  const radio=(leaf,key)=>materials.locator('[data-wardrobe-leaf="'+leaf+'"] [data-wardrobe-door-material='+key+']');
  assert.equal(await config.evaluate(el=>el.open),false);assert.equal(await materials.evaluate(el=>el.open),true);
  assert.equal(await materials.getByRole('radiogroup').count(),2);
  const left=radio(1,'aluminium'),right=radio(2,'mirror');await left.tap();await right.tap();
  assert.equal(await left.getAttribute('aria-checked'),'true');assert.equal(await right.getAttribute('aria-checked'),'true');
  await bay(1).tap();assert.equal(await radio(1,'wood').getAttribute('aria-checked'),'true');
  await bay(0).tap();assert.equal(await right.getAttribute('aria-checked'),'true');
  await left.focus();await page.keyboard.press('ArrowRight');assert.equal(await radio(1,'smoked-glass').getAttribute('aria-checked'),'true');
  const panel=studio.locator('[role=tabpanel]:visible');
  await studio.locator('[data-wardrobe-sheet-toggle]').tap();
  assert.equal(await studio.getAttribute('data-wardrobe-sheet-mode'),'tools');
  await materials.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
  const b=await stage.boundingBox(),tabs=await studio.locator('[role=tablist]').boundingBox();assert.ok(b.y+b.height<=tabs.y+2);
  for(const btn of await materials.getByRole('radio').all()){
    const r=await btn.boundingBox();assert.ok(r.height>=44&&r.width>=44&&r.x>=0&&r.x+r.width<=391);
  }
  const appearance=await radio(1,'wood').evaluate(el=>[el,el.nextElementSibling].map(n=>{
    const style=getComputedStyle(n);return style.backgroundColor+'/'+style.borderColor;
  }));
  assert.notEqual(appearance[0],appearance[1],'selected material needs an independent visible treatment');
  const panelBox=await panel.boundingBox();
  for(const group of await materials.getByRole('radiogroup').all()){
    const row=await group.boundingBox();
    assert.ok(row.y>=panelBox.y-1&&row.y+row.height<=panelBox.y+panelBox.height+1,'both material groups fit in the expanded panel: '+JSON.stringify({panelBox,row}));
  }
  if(process.env.CAD_DOORS_CAPTURE){
    await page.waitForFunction(()=>document.querySelector('model-viewer[data-state=ready]')?.model?.materials.some(m=>m.name==='mirror'),null,{timeout:45000});
    await page.screenshot({path:path.join(process.env.CAD_DOORS_CAPTURE,'Wardrobe-Doors-'+(process.env.BROWSER_ENGINE||'edge')+'-390.png')});
  }
  await selectDoorOption(studio,'doorLeaves','0');
  assert.equal(await materials.getByRole('radiogroup').count(),0);assert.match(await config.locator('summary').innerText(),/خانة مفتوحة/);
  await selectDoorOption(studio,'doorLeaves','2');await selectDoorOption(studio,'doorMotion','bifold');
  assert.match(await config.locator('summary').innerText(),/أكورديون/);
  await selectDoorOption(studio,'doorLeaves','1');await selectDoorOption(studio,'hingeSide','right');
  assert.equal(await materials.getByRole('radiogroup').count(),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.setViewportSize({width:1280,height:800});
  await selectDoorOption(studio,'doorLeaves','2');await config.locator('summary').tap();
  await radio(2,'aluminium').click();assert.equal(await radio(2,'aluminium').getAttribute('aria-checked'),'true');
  for(const el of [materials,stage]){
    const r=await el.boundingBox();assert.ok(r.x>=0&&r.x+r.width<=1281&&r.y>=0&&r.y+r.height<=801);
  }
  if(process.env.CAD_DOORS_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_DOORS_CAPTURE,'Wardrobe-Doors-'+(process.env.BROWSER_ENGINE||'edge')+'-1280.png')});
});

test('wardrobe six-tab sheet keeps all labels, touch targets and editable measurements in view',async t=>{
  for(const [width,height,language] of [[320,640,'ar'],[390,844,'ar'],[820,1024,'tr'],[1366,820,'en']]){
    await t.test(width+'px '+language,async t=>{
      const page=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false});await enterWardrobe(page);
      const studio=page.locator('[data-wardrobe-studio]'),tabs=studio.getByRole('tablist'),tools=tabs.getByRole('tab');
      assert.equal(await tools.count(),6);
      const data=await tools.evaluateAll(list=>list.map(el=>{
        const r=el.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(el);
        const text=range.getBoundingClientRect();return {w:r.width,h:r.height,textFits:text.left>=r.left-1&&text.right<=r.right+1&&text.top>=r.top-1&&text.bottom<=r.bottom+1,
          x:r.left,right:r.right,nowrap:el.scrollWidth<=el.clientWidth+1};
      }));
      for(const b of data)assert.ok(b.w>=44&&b.h>=44&&b.textFits&&b.nowrap&&b.x>=0&&b.right<=width,JSON.stringify(b));
      const panels=studio.getByRole('tabpanel');
      for(const key of ['layout','finishes','doors','hardware','review','dimensions']){
        const tab=tabs.locator('[data-wardrobe-tab='+key+']');await tab.tap();assert.equal(await tab.getAttribute('aria-selected'),'true');
        assert.equal(await panels.count(),1);
      }
      const dimension=studio.locator('[data-wardrobe-field=width]');
      await dimension.fill('1700');assert.equal(await dimension.inputValue(),'1700');
      const sliders=studio.locator('[data-wardrobe-size-slider]');
      assert.deepEqual(await sliders.evaluateAll(fields=>fields.map(e=>e.dataset.wardrobeSizeSlider)),['width','height','depth']);
      assert.equal(await sliders.first().inputValue(),'1700');
      await studio.locator('[data-wardrobe-size-step=width-up]').tap();
      assert.equal(await dimension.inputValue(),'1710');
      await sliders.first().press('ArrowUp');assert.equal(await dimension.inputValue(),'1711');
      const stage=await studio.locator('.cad-wardrobe-stage').boundingBox();
      if(width<500)assert.ok(stage.height/height>.5,'camera stage must keep at least half of the mobile viewport');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await tabs.locator('[data-wardrobe-tab=dimensions]').focus();
      await page.keyboard.press(language==='ar'?'ArrowLeft':'ArrowRight');
      assert.equal(await tabs.locator('[data-wardrobe-tab=layout]').getAttribute('aria-selected'),'true');
      t.diagnostic('tabs '+Math.round(data[0].w)+' × '+Math.round(data[0].h)+' px, stage '+Math.round(stage.width)+' × '+Math.round(stage.height)+' px');
    });
  }
});

test('all 36 wardrobe pictures apply directly by touch and the final bay choice survives rapid taps',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  const strip=studio.locator('[data-wardrobe-module-strip]'),pictures=strip.locator('[data-wardrobe-module]');
  const ids=await pictures.evaluateAll(cards=>cards.map(card=>card.dataset.wardrobeModule));assert.equal(ids.length,36);
  const next=studio.locator('[data-wardrobe-module-page=next]');
  for(const id of ids){
    const target=strip.locator('[data-wardrobe-module="'+id+'"]');
    if(!await target.isVisible())await next.tap();
    await target.tap();assert.equal(await target.getAttribute('aria-pressed'),'true');
    assert.equal(await pictures.locator('svg.cad-wardrobe-layout-art').count(),36);
  }
  const visible=pictures.filter({visible:true}),first=visible.first(),last=visible.last();
  for(const target of [first,last,first,last])await target.tap();
  const expected=await last.getAttribute('data-wardrobe-module');
  await studio.locator('[data-wardrobe-tab=review]').tap();
  const [file]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-wardrobe-file=save]').tap()]);
  const {spec}=JSON.parse(await require('node:fs/promises').readFile(await file.path(),'utf8'));
  assert.equal(spec.bays[0].moduleLayout,expected);assert.equal(spec.bays[1].moduleLayout,undefined);
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  await studio.locator('[data-wardrobe-module=grid-divided-linen]').tap();
  const shelves=studio.locator('[data-wardrobe-adjust=shelves] select');
  const shelfCount=Number(await shelves.inputValue())-1;await shelves.selectOption(String(shelfCount));
  await studio.locator('[data-wardrobe-module=grid-divided-linen][aria-pressed=false]').waitFor();
  await studio.locator('[data-wardrobe-tab=review]').tap();
  const [pack]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const files=unzipSync(await require('node:fs/promises').readFile(await pack.path()));
  const saved=JSON.parse(strFromU8(files['Wardrobe.markwardrobe.json'])).spec;
  assert.equal(saved.bays[0].moduleLayout,undefined);assert.equal(saved.bays[0].shelves,shelfCount);
  assert.deepEqual(saved.bays.slice(1),spec.bays.slice(1));
  const {parts}=JSON.parse(strFromU8(files['Wardrobe.markcad.json']));
  assert.ok(!parts.some(p=>p.id.startsWith('bay-1-cubby-divider-')));
  assert.equal(parts.filter(p=>p.id.startsWith('bay-1-shelf-')).length,shelfCount);
});

test('interactive bedroom rooms preserve the customized cabinet, open hinge and inspection camera across all six environments',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.evaluate(()=>localStorage.setItem('markcad.wardrobe.room','linen'));
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),picker=studio.locator('[data-wardrobe-room-picker]');
  const dialog=page.locator('[data-wardrobe-room-dialog]'),choices=dialog.locator('[data-wardrobe-room-preset]');
  const option=key=>dialog.locator('[data-wardrobe-room-preset="'+key+'"]');
  const viewer=studio.locator('model-viewer[data-room=true][data-state=ready]');
  const ready=key=>studio.locator('model-viewer[data-state=ready][data-room-preset="'+key+'"]').waitFor({timeout:45000});
  const select=async key=>{await picker.tap();await option(key).tap();await dialog.waitFor({state:'hidden'});};
  const camera=key=>activateWardrobeTool(studio,'[data-wardrobe-camera="'+key+'"]');
  async function read(element=viewer){
    return element.evaluate(async v=>{
      await v.updateComplete;v.jumpCameraToGoal();await new Promise(requestAnimationFrame);
      const world=v[Object.getOwnPropertySymbols(v).find(key=>key.description==='scene')];
      const hinged=world.getObjectByName('bay-1-door-1-hinge');
      const {theta,phi,radius}=v.getCameraOrbit(),{x,y,z}=v.getCameraTarget(),surfaces=[];
      world.traverse(object=>{
        if(!object.isMesh)return;
        for(const m of Array.isArray(object.material)?object.material:[object.material]){
          if(m.name?.startsWith('Mark room / '))surfaces.push([m.name,m.color.getHexString(),object.geometry.attributes.position.count]);
        }
      });
      return {pose:[theta,phi,radius,x,y,z,v.getFieldOfView()],hinge:hinged?.quaternion.toArray(),
        position:hinged?.position.toArray(),surfaces:surfaces.sort(),open:v.closest('[data-wardrobe-studio]').dataset.wardrobeOpenBays};
    });
  }
  await ready('linen');
  const width=studio.locator('[data-wardrobe-field=width]');
  const originalModel=await viewer.evaluate(v=>v.src);
  await width.fill('1770');await width.press('Tab');
  await page.waitForFunction(previous=>{
    const model=document.querySelector('model-viewer[data-room-preset=linen][data-state=ready]');
    return model?.loaded&&model.src!==previous;
  },originalModel,{timeout:45000});
  const doors=studio.locator('[data-wardrobe-tool=doors]');
  if(await doors.getAttribute('aria-pressed')!=='true')await doors.tap();
  await camera('left');await camera('zoomIn');
  await page.waitForFunction(()=>{
    const v=document.querySelector('model-viewer[data-state=ready][data-room-preset=linen]');if(!v)return false;
    const scene=v[Object.getOwnPropertySymbols(v).find(k=>k.description==='scene')];
    return Math.abs(scene.getObjectByName('bay-1-door-1-hinge')?.quaternion.y)>.25;
  },null,{timeout:45000});
  const before=await read(),roomFeatures={linen:'Porcelain floor',walnut:'Fluted walnut',travertine:'Honed travertine',sage:'Sage wall panelling',loft:'Loft brickwork',adaptive:'Lime plaster'};
  const rooms=Object.keys(roomFeatures),signatures=new Set();
  await picker.tap();
  assert.equal(await dialog.evaluate(d=>d.matches(':modal')),true);
  assert.equal(await picker.getAttribute('aria-expanded'),'true');
  assert.deepEqual(await choices.evaluateAll(nodes=>nodes.map(n=>n.dataset.wardrobeRoomPreset)),['studio','adaptive',...rooms.filter(r=>r!=='adaptive')]);
  await choices.locator('img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
  assert.equal(await option('linen').evaluate(b=>b===document.activeElement),true);
  for(const size of [{width:320,height:640},{width:390,height:844}]){
    await page.setViewportSize(size);
    for(const card of await choices.all()){
      assert.ok((await card.getAttribute('aria-label')||await card.innerText()).trim(),'each room has an accessible name');
      await card.scrollIntoViewIfNeeded();const r=await card.boundingBox();
      assert.ok(r.width>=44&&r.height>=44&&r.x>=0&&r.x+r.width<=size.width+1&&r.y>=0&&r.y+r.height<=size.height+1,'complete selectable room card at '+size.width);
    }
    assert.equal(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1),true);
  }
  await option('linen').scrollIntoViewIfNeeded();
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-540-room-picker-390.png')});
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
  await studio.locator('[data-wardrobe-room-picker][aria-expanded=false]').waitFor();
  assert.equal(await picker.evaluate(b=>b===document.activeElement),true);
  for(const key of rooms){
    if(key!=='linen')await select(key);
    await ready(key);const state=await read();
    assert.ok(state.surfaces.length>=5,'real PBR architectural meshes exist in '+key);
    assert.ok(state.surfaces.some(([name])=>name==='Mark room / '+roomFeatures[key]),'live scene includes '+roomFeatures[key]);
    signatures.add(JSON.stringify(state.surfaces));
    assert.deepEqual(state.hinge,before.hinge,'settled physical hinge angle in '+key);
    assert.deepEqual(state.position,before.position,'same cabinet geometry in '+key);
    assert.equal(state.open,before.open);
    assert.equal(await width.inputValue(),'1770');
    state.pose.forEach((value,i)=>assert.ok(Math.abs(value-before.pose[i])<.018,'camera component '+i+' in '+key+' '+JSON.stringify([state.pose,before.pose])));
    await picker.tap();
    assert.equal(await dialog.locator('[aria-pressed=true][data-wardrobe-room-preset]').getAttribute('data-wardrobe-room-preset'),key);
    await page.keyboard.press('Escape');
  }
  assert.equal(signatures.size,6,'each selection puts a distinct material/geometry combination in the live 3D scene');
  await select('studio');await ready('studio');
  const studioView=studio.locator('model-viewer[data-state=ready][data-room-preset=studio]');
  const product=await read(studioView);
  assert.equal(await studioView.getAttribute('shadow-intensity'),'1.3');
  assert.deepEqual(product.hinge,before.hinge);
  assert.deepEqual(product.position,before.position);
  product.pose.forEach((value,i)=>assert.ok(Math.abs(value-before.pose[i])<.018,'camera component '+i+' in studio'));
  await select('loft');await ready('loft');
  // Deliberately select again before prior models have finished decoding.
  await page.evaluate(()=>{
    window.roomSwapFrames=[];
    function frame(){
      const v=document.querySelector('model-viewer[data-room=true][data-state=ready]');
      window.roomSwapFrames.push(v?.loaded&&Number(getComputedStyle(v).opacity)>.95?v.getCameraOrbit().theta:null);
      window.roomSwapFrame=requestAnimationFrame(frame);
    }
    frame();
  });
  for(const key of ['sage','linen','walnut'])await select(key);
  await ready('walnut');
  const angles=await page.evaluate(()=>{cancelAnimationFrame(window.roomSwapFrame);return window.roomSwapFrames;});
  assert.ok(angles.length>1&&angles.every(a=>a!==null&&Math.abs(a-before.pose[0])<.018),'continuous visible camera during rapid swaps');
  await camera('right');const after=await read();
  assert.ok(Math.abs(after.pose[0]-before.pose[0])>.1,'camera controls move the final live model');
  assert.deepEqual(after.hinge,before.hinge);
  if(process.env.CAD_HOME_CAPTURE){
    await camera('fit');await camera('zoomOut');await read();
    await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-540-walnut-390.png')});
  }
});

test('Details exports the selected live bedroom as a nonempty 3840 by 2160 PNG',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('model-viewer[data-state=ready][data-room=true]').waitFor({timeout:45000});
  await studio.locator('[data-wardrobe-room-picker]').tap();
  await page.locator('[data-wardrobe-room-preset=sage]').tap();
  await studio.locator('model-viewer[data-state=ready][data-room-preset=sage]').waitFor({timeout:45000});
  await studio.locator('[data-wardrobe-tab=review]').tap();
  const download=await saveWardrobePreview(page,studio.locator('[data-wardrobe-room-photo]'));
  assert.match(download.suggestedFilename(),/-room-sage-4k\.png$/i);
  const bytes=await require('node:fs/promises').readFile(await download.path());
  assert.equal(bytes.readUInt32BE(16),3840);assert.equal(bytes.readUInt32BE(20),2160);
  if(process.env.CAD_HOME_CAPTURE)await download.saveAs(path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-540-sage-4k.png'));
  const image=await page.evaluate(async data=>{
    const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=80;canvas.height=45;
    // Sample actual pixels, not 48 x 48 averages. Neutral wall, timber and
    // floor tones can be closer than one 4-bit step on software WebGL.
    const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(img,0,0,80,45);
    const pixels=c.getImageData(0,0,80,45).data,tones=new Set();let opaque=0,dark=255,bright=0;
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i+3]<=224)continue;opaque++;
      tones.add((pixels[i]>>3)*1024+(pixels[i+1]>>3)*32+(pixels[i+2]>>3));
      dark=Math.min(dark,pixels[i+1]);bright=Math.max(bright,pixels[i+1]);
    }
    return {tones:tones.size,opaque,contrast:bright-dark};
  },bytes.toString('base64'));
  assert.ok(image.opaque>3200&&image.tones>12&&image.contrast>36,'rendered room contains opaque material and light variation '+JSON.stringify(image));
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  assert.equal(await studio.getAttribute('data-wardrobe-panel'),'layout');
});

test('wardrobe gallery supplies seven distinct decoded finish pictures for each of 64 models and opens the chosen native finish',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  const gallery=page.locator('[data-wardrobe-showroom]'),studio=page.locator('[data-wardrobe-studio]');
  const items=gallery.locator('[data-showroom-family]');
  await items.first().waitFor();
  assert.equal(await items.locator('[data-showroom-swatch=matte-greige][aria-pressed=true]').count(),63);
  const codes=await items.locator('.cad-wardrobe-product-code').allTextContents();
  assert.equal(new Set(codes).size,64);assert.ok(['GR-06','MK-01','SH-01','SH-16','SH-17'].every(code=>codes.includes(code)));
  for(let number=13;number<=32;number++)assert.ok(codes.includes('MK-'+number));
  const finishes=['matte-greige','matte-ivory','matte-rose','oak','turkish-walnut','american-walnut','smoked-walnut'];
  // Read the card's decoded product pixels, before the clear selection outline is drawn by CSS.
  const variants=await items.evaluateAll(async cards=>{
    const thumb=document.createElement('canvas');thumb.width=40;thumb.height=30;
    const ctx=thumb.getContext('2d',{willReadFrequently:true}),result=[];
    for(const card of cards){
      const img=card.querySelector('img');card.scrollIntoView({block:'center'});img.loading='eager';
      const previews=[];
      for(const swatch of card.querySelectorAll('[data-showroom-swatch]')){
        const finish=swatch.dataset.showroomSwatch;
        swatch.click();
        if(card.dataset.showroomRendered!==finish)await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>{observer.disconnect();reject(Error('Render did not change to '+finish));},3500);
          const observer=new MutationObserver(()=>{
            if(card.dataset.showroomRendered===finish){clearTimeout(timer);observer.disconnect();resolve();}
          });
          observer.observe(card,{attributeFilter:['data-showroom-rendered']});
        });
        await img.decode();ctx.drawImage(img,0,0,thumb.width,thumb.height);
        const bytes=ctx.getImageData(0,0,thumb.width,thumb.height).data;
        let hash=2166136261;for(const byte of bytes)hash=Math.imul(hash^byte,16777619);
        previews.push({finish:swatch.dataset.showroomSwatch,picture:new URL(img.currentSrc).pathname.split('/').pop(),
          width:img.naturalWidth,height:img.naturalHeight,hash,active:swatch.getAttribute('aria-pressed')});
      }
      result.push({family:card.dataset.showroomFamily,id:card.dataset.showroomId,previews});
    }
    return result;
  });
  assert.equal(variants.length,64);
  const newModels=variants.filter(v=>v.id.startsWith('modern-'));
  assert.equal(newModels.length,20);
  for(const finish of finishes){
    const pictures=newModels.map(v=>v.previews.find(p=>p.finish===finish).hash);
    assert.equal(new Set(pictures).size,20,finish+' shows twenty distinct models');
  }
  const files=new Set();
  for(const {family,id,previews} of variants){
    assert.deepEqual(previews.map(p=>p.finish),finishes,family+'/'+id);
    assert.equal(new Set(previews.map(p=>p.hash)).size,7,'seven different rendered finishes for '+family+'/'+id);
    for(const p of previews){
      assert.equal(p.active,'true');
      assert.ok(p.width>=320&&Math.abs(p.height/p.width-.7)<.01,'responsive preview retains the native aspect ratio');
      assert.equal(p.picture,'gallery-'+family+'-'+id+'-'+p.finish+'.webp');files.add(p.picture);
    }
  }
  assert.equal(files.size,variants.length*finishes.length);
  const seenFamilies=new Set();
  for(const [index,{family,id}] of variants.entries()){
    const finish=finishes[index%finishes.length],card=gallery.locator('[data-showroom-family="'+family+'"][data-showroom-id="'+id+'"]');
    const swatch=card.locator('[data-showroom-swatch="'+finish+'"]');
    await swatch.tap();await card.locator('.cad-wardrobe-product-open').tap();
    assert.equal(await studio.locator('[data-wardrobe-field=exteriorFinish]').inputValue(),finish,family+'/'+id);
    if(id==='modern-valet'||id==='modern-linen'){
      await studio.locator('[data-wardrobe-tab=dimensions]').tap();
      const field=studio.locator('[data-wardrobe-field=width]');
      const expected=id==='modern-valet'?950:1250;
      assert.equal(Number(await field.inputValue()),expected);
      await field.fill(String(expected+75));await field.press('Tab');
    }
    if(!seenFamilies.has(family)){
      await page.waitForFunction(material=>{
        const v=document.querySelector('model-viewer[data-state=ready]');
        return v?.loaded&&v.model.materials.some(m=>m.name===material);
      },finish,{timeout:45000});
      seenFamilies.add(family);
    }
    await studio.locator('[data-wardrobe-gallery-toggle]').tap();
    assert.equal(await swatch.getAttribute('aria-pressed'),'true');
  }
  assert.equal(seenFamilies.size,4);
});

test('phone can scroll the complete wardrobe gallery by dragging its images and returns to the last edited card',async t=>{
  if(process.env.BROWSER_ENGINE&&process.env.BROWSER_ENGINE!=='chromium')return t.skip('Native touch input is delivered over Chromium CDP');
  for(const width of [320,390]){
    const page=await fixture(t,{width,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
    await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
    const gallery=page.locator('[data-wardrobe-showroom]'),studio=page.locator('[data-wardrobe-studio]');
    const first=gallery.locator('[data-showroom-family]').first(),last=gallery.locator('[data-showroom-family]').last();
    await first.locator('img').evaluate(img=>img.decode());
    const session=await page.context().newCDPSession(page);
    const position=()=>gallery.evaluate(g=>({scroll:g.scrollTop,maximum:g.scrollHeight-g.clientHeight,outer:document.scrollingElement.scrollTop}));
    const origin=await position();assert.ok(origin.maximum>4000);
    async function drag(distance){
      const hit=await gallery.evaluate((g,d)=>{
        const b=g.getBoundingClientRect(),x=b.x+b.width*.51;
        const low=Math.max(8,b.top+8),high=Math.min(b.bottom-8,innerHeight-8);
        for(let i=0;i<high-low;i+=6){
          const y=d<0?high-i:low+i;
          if((d<0&&y<low+80)||(d>0&&y>high-80))continue;
          const el=document.elementFromPoint(x,y);
          if(el?.matches('img')&&g.contains(el))return {x,y,delta:Math.sign(d)*Math.min(Math.abs(d),d<0?y-low:high-y)};
        }
        return null;
      },distance);
      assert.ok(hit,'gesture starts on the actual product photograph');
      const {x,y,delta}=hit;
      const finger=(type,at)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:at===undefined?[]:[{x,y:at,radiusX:5,radiusY:5,id:1}]});
      await finger('touchStart',y);
      for(const fraction of [.14,.38,.68,1])await finger('touchMove',y+fraction*delta);
      await finger('touchEnd');
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    }
    await drag(-340);const moved=await position();
    assert.ok(moved.scroll-origin.scroll>120&&moved.outer===origin.outer,'the finger scrolls the catalog itself');
    let bottom=moved;
    for(let swipes=0;swipes<60&&bottom.maximum-bottom.scroll>3;swipes++){
      await drag(-600);bottom=await position();
    }
    assert.ok(bottom.maximum-bottom.scroll<=3,'last product is reachable with a native scroll');
    const option=last.locator('[data-showroom-swatch=matte-rose]');await option.tap();
    const saved=await position();assert.equal(await option.getAttribute('aria-pressed'),'true');
    const target=await last.locator('.cad-wardrobe-product-open').evaluate(b=>{
      const r=b.getBoundingClientRect(),x=Math.round(r.x+r.width*.5);
      for(let y=Math.max(8,Math.ceil(r.top)+8);y<Math.min(innerHeight-8,r.bottom-8);y+=8)if(b.contains(document.elementFromPoint(x,y)))return {x,y};
      return null;
    });
    assert.ok(target);await page.touchscreen.tap(target.x,target.y);
    await studio.waitFor();assert.equal(await studio.locator('[data-wardrobe-field=exteriorFinish]').inputValue(),'matte-rose');
    await studio.locator('[data-wardrobe-gallery-toggle]').tap();await gallery.waitFor();
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    const restored=await position();assert.ok(Math.abs(restored.scroll-saved.scroll)<=3,'gallery restores the previous scroll position '+JSON.stringify({saved,restored}));
    assert.equal(await option.getAttribute('aria-pressed'),'true');await drag(340);
    assert.ok(restored.scroll-(await position()).scroll>120,'the gallery continues to respond after returning from the editor');
    await session.detach();
  }
});

async function openFullArabicWardrobeApp(t,{reducedMotion='reduce',blockMotion=false,stayAtHome=false}={}){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});
  t.after(()=>browser.close());
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion,serviceWorkers:'block'});
  const origin='https://mark-cad.test',fs=require('node:fs');
  const workspace='60000000-0000-4000-8000-000000000068';
  const actor={id:'b50c7170-2922-423a-bdeb-7c3eddfd7c40',role:'custom',name:'مصمم تجريبي',username:'wardrobe_inspector',status:'active',sessionVersion:1,permissions:['reports.view','manufacturing.view','invoices.view']};
  await ctx.route('**/*',route=>{
    const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();
    if(blockMotion&&url.pathname.endsWith('/dom-mini.js'))return route.abort();
    if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'text/javascript',body:'window.WOW_CLOUD_CONFIG='+JSON.stringify({enabled:true,endpoint:origin+'/service',workspaceId:workspace,publishableKey:'fixture'})});
    if(url.pathname==='/service'){
      const action=route.request().postDataJSON()?.action;
      if(['auth.signIn','auth.refresh','session.snapshot','session.touch'].includes(action))return route.fulfill({json:{ok:true,workspaceId:workspace,identity:{currentAccount:actor,accounts:[actor],audit:[]},session:{access_token:'fixture-access',refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600}}});
      if(action==='sync.pull')return route.fulfill({json:{ok:true,workspaceId:workspace,changes:[],cursor:0,hasMore:false}});
      return route.fulfill({json:{ok:true,registrationEnabled:false,recoveryEnabled:false}});
    }
    const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
    if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return route.fulfill({status:404,body:''});
    return route.fulfill({path:file,...(file.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
  });
  const release=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/data-surface="main" data-release="(\d+)"/)[1];
  await ctx.addInitScript(key=>{localStorage.setItem(key,'1');localStorage.setItem('wf_theme','light');},require('../release-notes.js').seenKey('main',release));
  const page=await ctx.newPage();await page.goto(origin+'/?wf-cloud=employee&workspace='+workspace,{waitUntil:'domcontentloaded'});
  await page.locator('#wfAccountLoginUsername').fill(actor.username);await page.locator('#wfAccountLoginPassword').fill('Wardrobe-Fixture-540');
  await page.locator('#wfAccountLoginForm [type=submit]').click();
  await page.waitForFunction(()=>window.WFCad?.canOpen());
  await page.evaluate(()=>{setLang('ar');wfBackupCloseRestoreModal?.();});
  await page.evaluate(()=>WFOperations.open('cad'));
  const route=page.locator('#page-cad.active');
  if(stayAtHome)return {page,route};
  await route.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  const gallery=route.locator('[data-wardrobe-showroom]'),studio=route.locator('[data-wardrobe-studio]');
  await gallery.waitFor();await gallery.locator('[data-shape-browse=all]').tap();return {page,route,gallery,studio};
}

test('wardrobe motion loads in the real app and product photographs stay still',async t=>{
  for(const blockMotion of [false,true])await t.test(blockMotion?'native fallback':'bundled Motion',async t=>{
    const {page,gallery,studio}=await openFullArabicWardrobeApp(t,{reducedMotion:'no-preference',blockMotion});
    assert.equal(await page.evaluate(()=>typeof window.Motion?.animate==='function'),!blockMotion);
    // The initial collection and the filtered collection can share cards.
    // Let the initial entrances finish so this checks a fresh, not resumed, reveal.
    await gallery.evaluate(async el=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      await Promise.allSettled(el.getAnimations({subtree:true})
        .filter(a=>a.effect.target.matches('.cad-wardrobe-product-info')).map(a=>a.finished));
    });
    // Both Motion and the native fallback start a real Web Animation. Record
    // its actual keyframes at creation, before a busy runner can miss it.
    await gallery.evaluate(el=>{
      const probe=el.revealProbe={captions:[],photos:0};
      const nodes=el.querySelectorAll('.cad-wardrobe-product-info,.cad-wardrobe-product-photo');
      probe.restore=()=>{for(const node of nodes)delete node.animate;delete el.revealProbe;};
      el.querySelector('[data-showroom-filter=mark]').addEventListener('click',()=>{
        for(const node of nodes){
          const animate=node.animate;
          node.animate=function(...args){
            const animation=animate.apply(this,args);
            if(this.matches('.cad-wardrobe-product-photo'))probe.photos++;
            else probe.captions.push({target:this,frames:animation.effect.getKeyframes()});
            return animation;
          };
        }
      },{once:true,capture:true});
    });
    await gallery.locator('[data-showroom-filter=mark]').tap();
    await page.waitForFunction(el=>el.revealProbe.captions.some(c=>/12px/.test(c.frames[0].transform)),
      await gallery.elementHandle());
    const result=await gallery.evaluate(el=>({
      captions:el.revealProbe.captions.map(c=>c.frames[0].transform),
      photos:el.revealProbe.photos+el.getAnimations({subtree:true}).filter(a=>
        a.effect.target.matches('.cad-wardrobe-product-photo')).length
    }));
    assert.ok(result.captions.some(transform=>/12px/.test(transform)));
    assert.equal(result.photos,0);
    const laterCaption=gallery.locator('.cad-wardrobe-product:not([hidden]) .cad-wardrobe-product-info').nth(5);
    const offscreenReveal=await laterCaption.evaluate(el=>{
      const before=el.getAnimations().length;
      el.closest('[data-wardrobe-showroom]').revealProbe.captions.length=0;
      el.scrollIntoView({block:'center',behavior:'instant'});
      return before;
    });
    assert.equal(offscreenReveal,0);
    await page.waitForFunction(el=>el.closest('[data-wardrobe-showroom]').revealProbe.captions
      .some(c=>c.target===el&&c.frames.some(frame=>/12px/.test(frame.transform))),await laterCaption.elementHandle());
    await gallery.evaluate(el=>el.revealProbe.restore());
    await laterCaption.evaluate(el=>Promise.all(el.getAnimations().map(animation=>animation.finished)));
    const playedAgain=await laterCaption.evaluate(async el=>{
      const list=el.closest('[data-wardrobe-showroom]');
      const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      list.scrollTo({top:0,behavior:'instant'});
      await paint();
      el.scrollIntoView({block:'center',behavior:'instant'});
      await paint();
      return el.getAnimations().length;
    });
    assert.equal(playedAgain,0);
    const repeat=await gallery.evaluate(el=>{
      const filter=el.querySelector('[data-showroom-filter=mark]');
      const captions=()=>el.getAnimations({subtree:true}).filter(animation=>
        animation.effect.target.matches('.cad-wardrobe-product-info'));
      for(const animation of captions())animation.finish();
      el.scrollTop=36;
      const before=el.scrollTop;
      filter.click();
      return {before,after:el.scrollTop,restarted:captions().some(animation=>animation.playState==='running')};
    });
    assert.deepEqual(repeat,{before:36,after:36,restarted:false});
    const chosen=gallery.locator('article[data-showroom-model=custom]'),photo=chosen.locator('img.cad-wardrobe-product-photo');
    const swatch=key=>chosen.locator('[data-showroom-swatch='+key+']');
    await swatch('matte-rose').scrollIntoViewIfNeeded();
    await photo.evaluate(image=>image.decode());
    let unpause;
    const delayed=new Promise(resolve=>{unpause=resolve;});
    await page.route('**/gallery-mark-custom-matte-rose.webp*',async route=>{
      await delayed;
      await route.fallback();
    });
    function photoPosition(el){
      const image=el.getBoundingClientRect(),stage=el.parentElement.getBoundingClientRect();
      return [image.x-stage.x,image.y-stage.y,image.width,image.height,getComputedStyle(el).transform];
    }
    const before=await photo.evaluate(photoPosition);
    try{
      for(const color of ['matte-rose','oak','matte-ivory','turkish-walnut']){
        await swatch(color).tap();
        assert.deepEqual(await photo.evaluate(photoPosition),before);
      }
      await gallery.locator('[data-showroom-model=custom][data-showroom-rendered=turkish-walnut]').waitFor();
    }finally{unpause();}
    assert.equal(await swatch('turkish-walnut').getAttribute('aria-pressed'),'true');
    assert.deepEqual(await photo.evaluate(photoPosition),before);
    await chosen.locator('[data-showroom-design]').tap();
    await studio.locator('[data-wardrobe-tab=finishes]').waitFor();
    assert.ok(await studio.evaluate(el=>{
      el.querySelector('[data-wardrobe-tab=finishes]').click();
      return el.querySelector('[data-wardrobe-tab=finishes] svg').getAnimations().length>0;
    }));
    for(const [name,part] of [['layout','sections'],['doors','door']]){
      const button=studio.locator('[data-wardrobe-tab='+name+']');
      // Observe the real touch in the same turn as the studio's handler.
      // A loaded runner may receive the next protocol command after 310 ms.
      await button.evaluate(b=>b.addEventListener('click',()=>{
        const moving=b.querySelector('[data-moving-part]');
        b.tapFeedback=[moving.dataset.movingPart,moving.getAnimations().some(a=>a.effect.getKeyframes().some(k=>k.transform)),b.getBoundingClientRect().height];
      },{once:true}));
      await button.tap();
      const state=await button.evaluate(b=>b.tapFeedback);
      assert.deepEqual(state.slice(0,2),[part,true]);assert.ok(state[2]>=44);
    }
    await studio.locator('[data-wardrobe-tab=review]').tap();
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
    assert.equal(await studio.evaluate(el=>{
      const tab=el.querySelector('[data-wardrobe-tab=doors]');
      tab.click();
      const panel=el.querySelector('#'+tab.getAttribute('aria-controls'));
      return [...panel.getAnimations(),...tab.querySelector('svg').getAnimations({subtree:true})].filter(animation=>
        animation.effect.getKeyframes().some(frame=>frame.transform!==undefined)).length;
    }),0);
  });
});

test('real Arabic application keeps illustrated layout cards tappable on both walls of a corner wardrobe',async t=>{
  const {page,gallery,studio}=await openFullArabicWardrobeApp(t);
  await gallery.locator('[data-showroom-shape=expand-core]').tap();
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  const strip=studio.locator('[data-wardrobe-module-strip]'),carousel=strip.locator('..');
  const filter=key=>studio.locator('[data-wardrobe-drawer-layout='+key+']'),arrow=key=>carousel.locator('[data-wardrobe-module-page='+key+']');
  async function checkArtwork(){
    const shot=await strip.screenshot({animations:'disabled'});
    return strip.evaluate(async (rail,encoded)=>{
      const img=new Image();img.src='data:image/png;base64,'+encoded;await img.decode();
      const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
      const c=canvas.getContext('2d');c.drawImage(img,0,0);
      const frame=rail.getBoundingClientRect(),sx=img.width/frame.width,sy=img.height/frame.height;
      return [...rail.querySelectorAll('button')].filter(b=>{
        const r=b.getBoundingClientRect();return r.left>=frame.left-1&&r.right<=frame.right+1;
      }).map(b=>{
        const art=b.querySelector('svg.cad-wardrobe-layout-art'),r=b.getBoundingClientRect(),a=art?.getBoundingClientRect();
        const label=b.querySelector('.cad-wardrobe-layout-name'),text=label?.innerText.trim();
        const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        let opacity=1;for(let n=art;n&&n!==rail;n=n.parentElement)opacity*=Number(getComputedStyle(n).opacity);
        let dark=0,light=0;
        if(a&&a.width>6&&a.height>12){
          const x=(a.x-frame.x+a.width*.18)*sx,y=(a.y-frame.y+a.height*.09)*sy;
          const pixels=c.getImageData(x,y,a.width*.64*sx,a.height*.82*sy).data;
          for(let i=0;i<pixels.length;i+=4){
            const l=(pixels[i]*.21+pixels[i+1]*.72+pixels[i+2]*.07)/255;
            if(l<.58)dark++;if(l>.72)light++;
          }
        }
        return {id:b.dataset.wardrobeModule,width:a?.width||0,height:a?.height||0,opacity,painted:dark>8&&light>50,hit:b.contains(hit),label:text&&label.getBoundingClientRect().height>8,dark,light};
      });
    },shot.toString('base64'));
  }
  for(const wall of ['return','main']){
    await studio.locator('[data-wardrobe-wall='+wall+']').tap();await filter('all').tap();
    const visited=new Set();
    for(let p=0;p<36;p++){
      const artwork=await checkArtwork();
      assert.ok(artwork.length>0&&artwork.every(a=>a.width>=40&&a.height>=75&&a.opacity>.9&&a.painted&&a.hit&&a.label),'illustrated area and hit targets for '+wall+': '+JSON.stringify(artwork));
      artwork.forEach(a=>visited.add(a.id));
      if(wall==='return'&&p===0&&process.env.CAD_HOME_CAPTURE)
        await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-540-corner-return-layout-390.png')});
      if(await arrow('next').getAttribute('aria-disabled')==='true')break;
      await arrow('next').tap();
    }
    assert.equal(visited.size,36,'all 36 painted layouts available on '+wall);
    await arrow('prev').tap();
    const selected=strip.locator('button:visible').first();await selected.tap();assert.equal(await selected.getAttribute('aria-pressed'),'true');
    for(const [key,count] of [['internal',27],['external',9]]){
      await filter(key).tap();assert.equal(await strip.locator('button').count(),count);
      const artwork=await checkArtwork();assert.ok(artwork.length&&artwork.every(a=>a.painted&&a.hit));
    }
  }
});

test('the full wardrobe gallery and editor use the mobile viewport and allow native scrolling from content and gutters',async t=>{
  const {page,route,gallery,studio}=await openFullArabicWardrobeApp(t);
  const chromiumInput=!process.env.BROWSER_ENGINE||process.env.BROWSER_ENGINE==='chromium';
  const cdp=chromiumInput?await page.context().newCDPSession(page):null;
  async function touchDrag(x,y,dx,dy){
    const send=(type,f)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:f===undefined?[]:[{x:x+dx*f,y:y+dy*f,id:1,radiusX:4,radiusY:4}]});
    await send('touchStart',0);
    for(const f of [.12,.37,.68,1]){
      await page.waitForTimeout(22);await send('touchMove',f);
    }
    // Lift a resting finger so the next deliberate tap does not simply cancel an inertial fling.
    await page.waitForTimeout(130);await send('touchEnd');
  }
  async function fullSize(l){
    await page.waitForFunction(el=>{
      const b=el.getBoundingClientRect();
      return Math.abs(b.x)<=2&&Math.abs(b.y)<=2&&Math.abs(b.right-innerWidth)<=2&&Math.abs(b.bottom-innerHeight)<=2;
    },await l.elementHandle(),{timeout:3500});
    assert.equal(await route.locator(':scope > .wf-heading-row').isVisible(),false,'main CAD masthead stays collapsed');
  }
  async function drag(scroller,from){
    if(!cdp)return;
    const original=await scroller.evaluate(el=>el.scrollTop);
    const p=await scroller.evaluate((el,from)=>{
      const r=el.getBoundingClientRect(),top=Math.max(2,r.top+2),bottom=Math.min(innerHeight-2,r.bottom-2);
      const xs=from==='gutter'?[r.left+2,r.right-2,r.left+5,r.right-5]:[r.x+r.width*.51,r.x+r.width*.34];
      for(let y=bottom-4;y>top+26;y-=5)for(const x of xs){
        const hit=document.elementFromPoint(x,y);if(!hit||!el.contains(hit))continue;
        if(from==='card'&&!hit.closest('.cad-wardrobe-product-stage'))continue;
        if(from==='gutter'&&hit.closest('article,button,input,svg,img'))continue;
        return {x,y,distance:Math.min(180,y-top-2)};
      }
    },from);
    assert.ok(p,'a real scroll start exists in '+from);
    await touchDrag(p.x,p.y,0,-p.distance);
    await page.waitForFunction(({el,original})=>el.scrollTop>original+14,{el:await scroller.elementHandle(),original},{timeout:4500});
  }
  await fullSize(page.locator('.cad-wardrobe-showroom-shell'));
  const firstCard=gallery.locator('[data-showroom-code=MK-01]');
  const image=firstCard.locator('img');
  await image.evaluate(el=>el.decode());
  const firstFrame=await image.boundingBox();
  const highResolution=await image.evaluate(async el=>{
    const url=el.srcset.match(/,\s*(.+) 1600w$/)[1];
    const img=await createImageBitmap(await (await fetch(url)).blob());
    const size=[img.width,img.height];img.close();return size;
  });
  assert.deepEqual(highResolution,[1600,1120]);
  await page.emulateMedia({reducedMotion:'no-preference'});
  const layer=firstCard.locator('.cad-wardrobe-previous-photo');
  // Arm the check before tapping. The 240 ms crossfade can finish before
  // Playwright regains control on a busy runner.
  await Promise.all([
    page.waitForFunction(el=>el.getAnimations().some(animation=>animation.playState==='running'),await layer.elementHandle(),{timeout:5000}),
    firstCard.locator('[data-showroom-swatch=turkish-walnut]').tap()
  ]);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/gallery-mark-custom-matte-rose.webp*',async route=>{await new Promise(resolve=>setTimeout(resolve,270));await route.fallback();});
  await firstCard.locator('[data-showroom-swatch=matte-rose]').tap();
  await firstCard.locator('[data-showroom-swatch=oak]').tap();
  await firstCard.locator('[data-showroom-swatch=matte-greige]').tap();
  await gallery.locator('[data-showroom-code=MK-01][data-showroom-rendered=matte-greige]').waitFor();
  assert.equal(await layer.isHidden(),true);
  assert.deepEqual(await image.boundingBox(),firstFrame);
  const plan=firstCard.locator('[data-showroom-plan]');
  await plan.tap();
  const diagram=firstCard.locator('.cad-wardrobe-card-elevation');
  const labels=await diagram.evaluate(async img=>{
    if(!img.complete)await new Promise((resolve,reject)=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',reject,{once:true});});
    const doc=new DOMParser().parseFromString(decodeURIComponent(img.src.split(',')[1]),'image/svg+xml');
    return {width:img.naturalWidth,text:doc.documentElement.textContent};
  });
  assert.equal(labels.width,1600);assert.match(labels.text,/cm/);assert.doesNotMatch(labels.text,/\bmm\b/);
  await diagram.tap();assert.ok(await gallery.isVisible());assert.equal(await plan.getAttribute('aria-pressed'),'true');
  if(process.env.CAD_551_CAPTURE)await firstCard.screenshot({path:path.join(process.env.CAD_551_CAPTURE,'Wardrobe-CM.png')});
  await plan.tap();assert.equal(await diagram.count(),0);
  if(process.env.CAD_HOME_CAPTURE){
    await gallery.locator('article img').first().evaluate(img=>img.decode());
    await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-550-full-bleed-gallery-390.png')});
  }
  if(cdp){
    const rail=gallery.locator('.cad-wardrobe-collection-filters');
    const start=await rail.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return {x:r.left+r.width*.33,y:r.top+r.height*.5,scroll:el.scrollLeft};
    });
    await touchDrag(start.x,start.y,75,0);
    assert.ok(Math.abs((await rail.evaluate(el=>el.scrollLeft))-start.scroll)>16,'swiping the filter buttons scrolls the horizontal rail');
  }
  await drag(gallery,'card');await drag(gallery,'gutter');
  if(cdp)await gallery.evaluate(el=>new Promise(resolve=>{
    let frame,last=el.scrollTop,stillSince=performance.now();
    function settled(now){
      if(el.scrollTop!==last){last=el.scrollTop;stillSince=now;}
      if(now-stillSince>=120){cancelAnimationFrame(frame);resolve();return;}
      frame=requestAnimationFrame(settled);
    }
    frame=requestAnimationFrame(settled);
  }));
  await gallery.locator('[data-showroom-shape=expand-core]').tap();
  await studio.locator('[data-wardrobe-tab=layout]').tap();await studio.locator('[data-wardrobe-wall=return]').tap();
  const panel=studio.locator('[role=tabpanel]:visible');
  if(cdp){
    const view=studio.locator('model-viewer[data-state=ready]');await view.waitFor({timeout:45000});
    const initial=await view.evaluate(v=>{
      const r=v.getBoundingClientRect(),x=r.x+r.width*.4,y=r.y+r.height*.55;
      return {x,y,orbit:v.getCameraOrbit().theta,hit:document.elementFromPoint(x,y)===v};
    });
    assert.ok(initial.hit);const doors=await studio.getAttribute('data-wardrobe-open-bays');
    await touchDrag(initial.x,initial.y,56,3);
    await page.waitForFunction(a=>Math.abs(document.querySelector('model-viewer[data-state=ready]').getCameraOrbit().theta-a)>.025,initial.orbit);
    assert.equal(await studio.getAttribute('data-wardrobe-open-bays'),doors,'dragging the model orbits without moving its doors');
  }
  for(const size of [{width:390,height:844},{width:360,height:620},{width:740,height:360}]){
    await page.setViewportSize(size);await fullSize(studio);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await panel.evaluate(el=>{el.scrollTop=0;});
    const area=await panel.boundingBox();assert.ok(area.height>=80,'editable panel retains usable scroll space');
    if(process.env.CAD_HOME_CAPTURE&&size.width===390){
      await studio.locator('model-viewer[data-state=ready]').waitFor({timeout:45000});
      await panel.locator('[data-wardrobe-module]:visible img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
      await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Bedroom-540-full-bleed-layout-390.png')});
    }
    await drag(panel,'gutter');
    await panel.locator('[data-wardrobe-bay-light=internal]').scrollIntoViewIfNeeded();
    assert.ok(await panel.locator('[data-wardrobe-bay-light=internal]').isVisible());
    assert.equal(await studio.getAttribute('data-wardrobe-panel'),'layout');
  }
  await studio.locator('[data-wardrobe-gallery-toggle]').tap();await gallery.waitFor();
  await route.locator('.cad-category-page[data-cad-category=bedroom] [data-cad-action=categoryBack]:visible').tap();
  await gallery.locator('[data-shape-browse=all]').waitFor();
  await route.locator('[data-cad-action=categoryBack]:visible').tap();
  await route.locator('.cad-category-card[data-cad-category=bedroom]').waitFor();
  assert.equal(await route.locator('.cad-category-page[data-cad-category=bedroom]:not([hidden])').count(),0);
  await cdp?.detach();
});

test('corner catalogue picture labels both walls in centimetres and Riwaq opens independently',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.locator('[data-cad-category=bedroom]').tap();
  const gallery=page.locator('[data-wardrobe-showroom]');
  const card=gallery.locator('[data-showroom-id=expand-core]');
  await card.locator('[data-showroom-plan]').tap();
  const diagram=card.locator('.cad-wardrobe-card-elevation');
  await page.waitForFunction(img=>img.complete&&img.naturalWidth===1600,await diagram.elementHandle());
  const labels=await diagram.evaluate(img=>new DOMParser().parseFromString(decodeURIComponent(img.src.split(',')[1]),'image/svg+xml').documentElement.textContent);
  assert.match(labels,/الجدار الأول/);assert.match(labels,/الجدار الثاني/);assert.match(labels,/cm/);
  const riwaq=gallery.locator('[data-showroom-id=riwaq]');
  assert.equal(await riwaq.locator('[data-showroom-swatch=smoked-walnut]').getAttribute('aria-pressed'),'true');
  await riwaq.locator('[data-showroom-design]').tap();
  const studio=page.locator('[data-wardrobe-studio]');
  assert.equal(await studio.locator('[data-wardrobe-field=width]').inputValue(),'2400');
  assert.equal(await studio.locator('[data-wardrobe-field=interiorFinish]').inputValue(),'smoked-walnut');
});

test('manual room paint reaches 4K and capacity photographs, persists, and restores automatic coatings',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),mode='[data-wardrobe-room-color-mode]';
  await studio.locator('[data-wardrobe-room-picker]').tap();
  await page.locator('button[data-wardrobe-room-preset=adaptive]').tap();
  const viewer=studio.locator('model-viewer[data-state=ready][data-room-preset=adaptive]');
  await viewer.waitFor({timeout:45000});
  const wall=()=>viewer.evaluate(v=>Array.from(v.model.materials.find(m=>m.name==='Mark room / Lime plaster').pbrMetallicRoughness.baseColorFactor));
  const original=await wall();
  await activateWardrobeTool(studio,mode,m=>m.selectOption('manual'));
  for(const [surface,color] of [['wall','#228844'],['floor','#804444'],['ceiling','#315ea0']]){
    await activateWardrobeTool(studio,'[data-wardrobe-room-color='+surface+']',c=>c.fill(color));
  }
  const painted=await wall();
  assert.ok(painted[1]>painted[0]*2);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('markcad.wardrobe.room-colors'))),{wall:'#228844',floor:'#804444',ceiling:'#315ea0'});
  await page.evaluate(()=>{
    const create=URL.createObjectURL.bind(URL);window.exportPaint=[];
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
      if(image?.classList?.contains('cad-wardrobe-capacity-photo')&&this.canvas.width===900)window.reportPhotoRect=args.slice(-4);
      return draw.call(this,image,...args);
    };
    URL.createObjectURL=function(blob){
      if(blob.type==='model/gltf-binary')blob.arrayBuffer().then(buf=>{
        const model=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,new DataView(buf).getUint32(12,true))));
        const color=name=>model.materials.find(m=>m.name==='Mark room / '+name)?.pbrMetallicRoughness.baseColorFactor;
        if(color('Lime plaster'))exportPaint.push([color('Lime plaster'),color('Honed marble'),color('Tray ceiling')]);
      });
      return create(blob);
    };
  });
  await studio.locator('[data-wardrobe-tab=review]').tap();
  const download=await saveWardrobePreview(page,studio.locator('[data-wardrobe-room-photo]'));
  const bytes=await require('node:fs/promises').readFile(await download.path());
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[3840,2160]);
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  await studio.locator('[data-wardrobe-capacity-open]').tap();
  const report=studio.locator('[data-wardrobe-capacity-report][open]');
  await report.locator('.cad-wardrobe-capacity-photo').waitFor({timeout:55000});
  assert.equal(await report.locator('.cad-wardrobe-capacity-photo').evaluate(img=>img.naturalWidth),960);
  // The cover is ready before the per-bay print photographs have finished.
  const save=report.locator('[data-wardrobe-capacity-pdf]');
  await report.locator('[data-wardrobe-capacity-pdf]:enabled').waitFor({timeout:90000});
  const [pdf]=await Promise.all([page.waitForEvent('download'),save.tap()]);
  const pdfBytes=await require('node:fs/promises').readFile(await pdf.path());
  const header=/\/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/.exec(pdfBytes.toString('latin1'));
  assert.ok(header,'PDF contains an encoded cover image');
  const firstByte=header.index+header[0].length;
  const cover=pdfBytes.subarray(firstByte,firstByte+Number(header[1])).toString('base64');
  if(process.env.CAD_HOME_CAPTURE){
    await pdf.saveAs(path.join(process.env.CAD_HOME_CAPTURE,'Wardrobe-capacity-room-557.pdf'));
    await require('node:fs/promises').writeFile(path.join(process.env.CAD_HOME_CAPTURE,'Wardrobe-capacity-room-557-cover.jpg'),Buffer.from(cover,'base64'));
  }
  const meanError=await report.locator('.cad-wardrobe-capacity-photo').evaluate(async(photo,data)=>{
    const image=new Image();image.src='data:image/jpeg;base64,'+data;await image.decode();
    const canvas=document.createElement('canvas');canvas.width=32;canvas.height=26;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(photo,0,0,32,26);const expected=ctx.getImageData(0,0,32,26).data;
    ctx.drawImage(image,...window.reportPhotoRect,0,0,32,26);const actual=ctx.getImageData(0,0,32,26).data;
    return expected.reduce((sum,c,i)=>sum+Math.abs(c-actual[i]),0)/expected.length;
  },cover);
  assert.ok(meanError<6,'PDF cover reproduces the selected room photo: '+meanError);
  const captures=await page.evaluate(()=>window.exportPaint);
  assert.ok(captures.length>=2);
  for(const [walls,floor,ceiling] of [captures[0],captures.at(-1)]){
    assert.ok(ceiling[2]>ceiling[0]*3);
    assert.ok(Math.abs(walls[1]-painted[1])<.00001);
    assert.ok(floor[0]>floor[1]*2);
  }
  await report.evaluate(el=>el.close());
  await activateWardrobeTool(studio,mode,m=>m.selectOption('auto'));
  assert.deepEqual(await wall(),original);
  assert.equal(await page.evaluate(()=>localStorage.getItem('markcad.wardrobe.room-colors')),null);
});
test('compartment adjustment cards accept consecutive taps and keyboard changes on a phone layout',async t=>{
  const page=await fixture(t,{width:360,height:780,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.locator('[data-cad-category=bedroom]').tap();
  await page.locator('[data-showroom-model=custom] [data-showroom-design]').tap();
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  const card=key=>studio.locator('[data-wardrobe-adjust="'+key+'"]');
  assert.equal(await studio.locator('[data-wardrobe-adjust]').count(),6);
  await card('weight').locator('select').selectOption('1.5');
  assert.equal(await studio.locator('[data-wardrobe-bay="0"]').evaluate(el=>el.style.flexGrow),'1.5');
  await studio.locator('[data-wardrobe-tab=doors]').tap();
  const openAll=studio.locator('[data-wardrobe-open-cabinet]');
  await openAll.locator('xpath=ancestor::details').evaluate(el=>{el.open=true;});
  await openAll.tap();
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  assert.equal(await card('doors').locator('select').inputValue(),'0');
  assert.equal(await card('doors').locator('[data-wardrobe-adjust-step="-1"]').isDisabled(),true);
  const shelves=card('shelves').locator('select');
  const plus=card('shelves').locator('[data-wardrobe-adjust-step="1"]');
  await shelves.selectOption('2');await plus.tap();await plus.tap();assert.equal(await shelves.inputValue(),'4');
  await plus.focus();await page.keyboard.press('Enter');assert.equal(await shelves.inputValue(),'5');
  const rail=card('rail').locator('input'),checked=await rail.isChecked();
  await card('rail').locator('label').tap();assert.equal(await rail.isChecked(),!checked);
  await card('bay').locator('select').selectOption('1');await card('bay').locator('select').selectOption('0');
  assert.equal(await shelves.inputValue(),'5');assert.equal(await rail.isChecked(),!checked);
  await shelves.selectOption('8');assert.equal(await plus.isDisabled(),true);
  await shelves.selectOption('0');assert.equal(await card('shelves').locator('[data-wardrobe-adjust-step="-1"]').isDisabled(),true);
  const dims=await plus.boundingBox();assert.ok(dims.width>=44 && dims.height>=44);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
});

test('wardrobe entry filters real model cards by selected shape on RTL and LTR touch screens',async t=>{
  for(const width of [320,390,820])for(const language of ['ar','en']){
    const page=await fixture(t,{width,height:width===820?1000:844,language,canvasRoute:true,drawerOpen:false,chooseAllShapes:false});
    await page.emulateMedia({reducedMotion:width===390?'no-preference':'reduce'});
    await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
    const gallery=page.locator('[data-wardrobe-showroom]'),chooser=gallery.locator('[data-wardrobe-shape-entry]');
    await chooser.waitFor();
    assert.equal(await gallery.locator('[data-showroom-family]:visible').count(),0);
    assert.equal(await chooser.locator('h3').innerText(),language==='ar'?'اختر شكل خزانتك':'Choose your wardrobe shape');
    await chooser.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
    const pictureSizes=await chooser.locator('[data-shape-browse] img').evaluateAll(imgs=>imgs.map(i=>[i.naturalWidth,i.naturalHeight,i.parentElement.getBoundingClientRect().height]));
    assert.equal(pictureSizes.length,5);assert.ok(pictureSizes.every(([w,h,hit])=>w>=320&&h>=220&&hit>=44));
    if(process.env.CAD_HOME_CAPTURE&&width===390&&language==='ar')await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Wardrobe-shape-chooser-ar.png')});
    for(const key of ['corner','folding','attic','straight','angled','all']){
      await chooser.locator('[data-shape-browse="'+key+'"]').tap();
      const cards=gallery.locator('[data-showroom-family]:visible');
      const shown=await cards.evaluateAll(nodes=>nodes.map(card=>card.dataset.shapeGroups.split(' ')));
      assert.ok(shown.length>0&&shown.every(groups=>key==='all'||groups.includes(key)));
      if(key==='attic'){
        assert.equal(shown.length,8);
        assert.equal(await gallery.locator('[data-showroom-filter=shape]').innerText(),language==='ar'?'أشكال خاصة':'Special shapes');
        if(process.env.CAD_HOME_CAPTURE&&width===390&&language==='ar'){
          await cards.first().locator('img').evaluate(i=>i.decode());
          await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Wardrobe-attic-gallery-ar.png')});
        }
      }
      if(key==='straight')assert.equal(await gallery.locator('[data-showroom-filter=mark]').innerText(),language==='ar'?'خزائن متكاملة':'Wardrobe sets');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await gallery.locator('[data-wardrobe-choose-shape]').tap();
      assert.equal(await chooser.isVisible(),true);
      assert.ok(await chooser.locator('h3').evaluate(el=>{
        const bounds=el.getBoundingClientRect();
        return document.activeElement===el&&bounds.top>=0&&bounds.bottom<=innerHeight;
      }),'focus returns to the visible shape heading');
    }
    await page.close();
  }
});

for(const edge of ['left','back','front'])test('Arabic phone opens duplex attic '+edge+', edits low height, displays the centimetre elevation and downloads the actual pitched assembly',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  const gallery=page.locator('[data-wardrobe-showroom]'),studio=page.locator('[data-wardrobe-studio]');
  await gallery.locator('[data-showroom-filter=shape]').tap();
  await gallery.locator('[data-showroom-shape=attic-low-'+edge+']').tap();
  const low=studio.locator('[data-wardrobe-field=atticLowHeight]');
  const expected=edge==='left'?1480:1780;
  await low.waitFor();assert.equal(await low.inputValue(),edge==='left'?'1350':'1850');
  if(edge!=='left')assert.match(await low.locator('..').innerText(),new RegExp(edge==='front'?'ارتفاع الواجهة':'ارتفاع الظهر'));
  await low.fill(String(expected));await low.press('Tab');
  assert.equal(await low.getAttribute('aria-invalid'),'false');
  await studio.locator('[data-wardrobe-tool=units]').tap();
  assert.equal(await low.inputValue(),String(expected/10));
  await studio.locator('[data-wardrobe-tool=projection]').tap();
  assert.ok(await studio.locator('svg polygon').count()>8);
  await studio.locator('[data-wardrobe-tab=review]').tap();
  const [download]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const zip=unzipSync(await require('node:fs/promises').readFile(await download.path()));
  assert.deepEqual(JSON.parse(strFromU8(zip['Wardrobe.markwardrobe.json'])).spec.atticRoof,{lowSide:edge,lowHeight:expected});
  const assembly=JSON.parse(strFromU8(zip['Attic-assembly.json']));
  assert.equal(assembly.slopeAxis,edge==='left'?'width':'depth');assert.ok(assembly.pitchDegrees>24);
});

test('adaptive room night lighting reduces rendered marble luminance on a touch phone and manual paint can return to automatic',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-room-picker]').tap();
  await page.locator('button[data-wardrobe-room-preset=adaptive]').tap();
  const viewer=studio.locator('model-viewer[data-state=ready][data-room-preset=adaptive]');
  await viewer.waitFor({timeout:45000});
  const colors=()=>viewer.evaluate(v=>Array.from(v.model.materials.find(m=>m.name==='Mark room / Honed marble').pbrMetallicRoughness.baseColorFactor));
  const sample=async()=>viewer.evaluate(async v=>{
    const image=new Image();image.src=v.toDataURL('image/png');await image.decode();
    const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
    const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
    // Bottom corners are unobstructed floor on both sides of a centred freestanding wardrobe.
    const samples=[];
    for(const fx of [.08,.17,.83,.92])for(const fy of [.88,.94]){
      const data=ctx.getImageData(Math.round(c.width*fx),Math.round(c.height*fy),3,3).data;
      let lum=0;for(let i=0;i<data.length;i+=4)lum+=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
      samples.push(lum/9);
    }
    return samples.sort((a,b)=>a-b)[4];
  });
  const period=k=>studio.locator('[data-wardrobe-room-period='+k+']');
  const dayPaint=await colors(),day=await sample();
  await period('night').tap();
  await page.waitForFunction(v=>v.dataset.roomTime==='night'&&v.dataset.roomLighting==='idle',await viewer.elementHandle());
  await page.waitForFunction(v=>v.loaded&&v.model.materials.find(m=>m.name==='Mark room / Honed marble').pbrMetallicRoughness.baseColorFactor[0]>0,await viewer.elementHandle());
  // The WebKit compositor can hand back an empty frame while replacing
  // the surface. Require an illuminated floor as well as a change in luma.
  let night=await sample();
  for(let i=0;i<10&&(night<=3||night>=day*.93);i++){
    await viewer.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    night=await sample();
  }
  t.diagnostic('Floor sample luma (0–255) day '+day.toFixed(1)+' / night '+night.toFixed(1));
  assert.ok(night<day*.93&&night>3);
  if(process.env.CAD_HOME_CAPTURE){
    await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Wardrobe-adaptive-night-ar.png')});
    const image=await viewer.evaluate(v=>v.toDataURL('image/png'));
    await require('node:fs/promises').writeFile(path.join(process.env.CAD_HOME_CAPTURE,'Wardrobe-adaptive-night-render.png'),Buffer.from(image.split(',')[1],'base64'));
  }
  const mode='[data-wardrobe-room-color-mode]';
  await activateWardrobeTool(studio,mode,m=>m.selectOption('manual'));
  await activateWardrobeTool(studio,'[data-wardrobe-room-color=floor]',c=>c.fill('#38764b'));
  await period('day').tap();
  const manual=await colors();assert.ok(manual[1]>manual[0]*1.5);
  await activateWardrobeTool(studio,mode,m=>m.selectOption('auto'));
  const restored=await colors();restored.forEach((v,i)=>assert.ok(Math.abs(v-dayPaint[i])<.015));
});

test('wardrobe upper and lower controls remain unobstructed and usable in every panel on touch phones and tablet',async t=>{
  for(const [width,height,language] of [[320,700,'ar'],[390,844,'ar'],[390,844,'en'],[820,1024,'en']]){
    const page=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false});await enterWardrobe(page);
    const studio=page.locator('[data-wardrobe-studio]'),bars=studio.locator('.cad-wardrobe-scene-bar');
    if(await bars.isVisible()){
      assert.equal(await bars.locator('[data-wardrobe-more],[data-wardrobe-gallery-toggle],[data-wardrobe-tour]').count(),3);
      await bars.locator('[data-wardrobe-more]').tap();assert.equal(await bars.locator('[data-wardrobe-more]').getAttribute('aria-expanded'),'true');
      await bars.locator('[data-wardrobe-more]').tap();
    }
    const selectors=['.cad-wardrobe-scene-bar button','.cad-wardrobe-room-dock button','.cad-wardrobe-stepbar button','[role=tablist] [role=tab]','[data-cad-action=categoryBack]'];
    const visible=page.locator(selectors.join(',')).filter({visible:true});
    for(const key of ['dimensions','layout','finishes','doors','hardware','review']){
      const tab=studio.locator('[data-wardrobe-tab='+key+']');await tab.tap();
      assert.equal(await tab.getAttribute('aria-selected'),'true');
      const problems=await visible.evaluateAll(nodes=>{
        const controls=nodes.filter(n=>n.getClientRects().length).map(n=>({n,r:n.getBoundingClientRect(),name:n.getAttribute('aria-label')||n.title||n.innerText}));
        const bad=[];
        for(const [i,{n,r,name}] of controls.entries()){
          const x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);
          if(r.width<40||r.height<40||r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5)bad.push([name,'size or clipping',Math.round(r.width),Math.round(r.height),Math.round(r.top)]);
          if(!n.disabled&&!n.contains(hit))bad.push([name,'covered',hit?.outerHTML.slice(0,140)]);
          for(const other of controls.slice(i+1)){
            const overlapX=Math.min(r.right,other.r.right)-Math.max(r.left,other.r.left),overlapY=Math.min(r.bottom,other.r.bottom)-Math.max(r.top,other.r.top);
            if(overlapX>1&&overlapY>1)bad.push([name,'overlaps',other.name,overlapX,overlapY]);
          }
        }
        return bad;
      });
      assert.deepEqual(problems,[],[width,language,key,JSON.stringify(problems)].join(' '));
      if(key==='dimensions'){
        await studio.locator('[data-wardrobe-step=next]').tap();
        await studio.locator('[data-wardrobe-step=previous]').tap();
        assert.equal(await tab.getAttribute('aria-selected'),'true');
      }
    }
    await page.close();
  }
});

test('full-screen wardrobe preview fills the viewport and restores the working design with native and denied fullscreen',async t=>{
  for(const [width,height,language] of [[390,844,'ar'],[1366,768,'en']]){
    const page=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false});
    await enterWardrobe(page);
    const studio=page.locator('[data-wardrobe-studio]'),surface=studio.locator('.cad-wardrobe-viewport');
    const more=studio.locator('[data-wardrobe-more]'),enter=studio.locator('[data-wardrobe-fullscreen=enter]'),exit=surface.locator('[data-wardrobe-fullscreen=exit]');
    const dimension=studio.locator('[data-wardrobe-tool=dimensions]'),tab=studio.locator('[data-wardrobe-tab=doors]');
    await dimension.tap();await tab.tap();
    const original=await dimension.getAttribute('aria-pressed');
    for(const deny of [false,true]){
      if(deny)await surface.evaluate(s=>{s.requestFullscreen=()=>Promise.reject(new DOMException('Fullscreen denied','NotAllowedError'));});
      for(const closeWith of deny?['button','escape']:['button','escape','browser']){
        await more.tap();await enter.tap();
        await exit.waitFor({state:'visible'});
        if(!deny)await page.waitForFunction(()=>document.fullscreenElement?.classList.contains('cad-wardrobe-viewport'));
        else assert.equal(await page.evaluate(()=>document.fullscreenElement),null);
        const rect=await surface.boundingBox(),viewport=await page.evaluate(()=>({w:innerWidth,h:innerHeight}));
        assert.ok(Math.abs(rect.x)<2&&Math.abs(rect.y)<2&&Math.abs(rect.width-viewport.w)<2&&Math.abs(rect.height-viewport.h)<2,JSON.stringify({width,deny,rect,viewport}));
        assert.equal(await more.isVisible(),false);
        assert.equal(await dimension.isVisible(),false);
        assert.equal(await tab.isVisible(),false);
        assert.equal(await exit.evaluate(e=>e===document.activeElement),true);
        if(closeWith==='button')await exit.tap();
        else if(closeWith==='browser')await page.evaluate(()=>document.exitFullscreen());
        else await page.keyboard.press('Escape');
        await exit.waitFor({state:'hidden'});
        await page.waitForFunction(()=>!document.fullscreenElement);
        await more.waitFor({state:'visible'});await dimension.waitFor({state:'visible'});
        assert.equal(await tab.getAttribute('aria-selected'),'true');
        assert.equal(await dimension.getAttribute('aria-pressed'),original);
        await page.waitForFunction(()=>document.activeElement?.hasAttribute('data-wardrobe-more'));
      }
    }
    await page.close();
  }
});
test('wardrobe catalogue touch rotates one real model and leaves the centimetre elevation static',async t=>{
  if(process.env.BROWSER_ENGINE&&process.env.BROWSER_ENGINE!=='chromium')return t.skip('uses native Chrome touch events');
  for(const [width,language] of [[320,'ar'],[390,'en']]){
    const page=await fixture(t,{width,height:844,language,canvasRoute:true,drawerOpen:false,chooseAllShapes:false});
    await page.locator('[data-cad-category=bedroom]').tap();
    const gallery=page.locator('[data-wardrobe-showroom]'),studio=page.locator('[data-wardrobe-studio]');
    await gallery.locator('[data-shape-browse=straight]').tap();
    const cards=gallery.locator('article[data-showroom-id]:visible'),first=cards.nth(0),second=cards.nth(1);
    const viewerSelector='[data-showroom-turntable] model-viewer[data-state=ready]';
    const cdp=await page.context().newCDPSession(page);
    async function swipe(stage,dx,dy){
      await stage.scrollIntoViewIfNeeded();
      const {x,y}=await stage.evaluate(el=>{
        const r=el.getBoundingClientRect();return {x:r.x+r.width*.44,y:r.y+r.height*.58};
      });
      for(let i=0;i<=6;i++){
        await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{id:1,x:x+i*dx/6,y:y+i*dy/6,radiusX:4,radiusY:4}]});
        await page.waitForTimeout(22);
      }
      await page.waitForTimeout(100);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }
    const stage=first.locator('.cad-wardrobe-product-stage'),plan=first.locator('[data-showroom-plan]');
    const active=first.locator(viewerSelector);
    assert.equal(await gallery.locator('model-viewer').count(),0);
    await swipe(stage,64,2);
    await active.waitFor({timeout:20000});
    assert.ok(await gallery.isVisible());
    assert.equal(await studio.isVisible(),false);
    assert.ok(await active.evaluate(v=>Boolean(v.model?.materials?.length)));
    const theta=await active.evaluate(v=>v.getCameraOrbit().theta);
    await swipe(stage,66,1);
    await page.waitForFunction(([v,old])=>Math.abs(v.getCameraOrbit().theta-old)>.05,[await active.elementHandle(),theta],{timeout:4500});
    const right=first.locator('[data-showroom-rotate=right]');
    const arrowAngle=await active.evaluate(v=>v.getCameraOrbit().theta);
    await right.tap();
    await page.waitForFunction(([v,old])=>Math.abs(v.getCameraOrbit().theta-old)>.02,[await active.elementHandle(),arrowAngle],{timeout:4500});
    assert.equal(await studio.isVisible(),false);
    await plan.tap();
    const image=first.locator('img.cad-wardrobe-card-elevation');
    await image.evaluate(img=>img.decode());
    const sheet=await image.evaluate(img=>({width:img.naturalWidth,uri:img.src,text:new DOMParser().parseFromString(decodeURIComponent(img.src.split(',')[1]),'image/svg+xml').documentElement.textContent}));
    assert.equal(sheet.width,1600);assert.match(sheet.text,/cm/);
    assert.equal(await active.isVisible(),false);
    assert.equal(await right.isVisible(),false);
    await swipe(stage,56,1);
    assert.equal(await image.getAttribute('src'),sheet.uri);
    assert.equal(await active.isVisible(),false);
    assert.ok(await gallery.isVisible());
    await plan.tap();await first.locator('[data-showroom-rotate=left]').tap();await active.waitFor();
    await second.locator('[data-showroom-rotate=left]').tap();await second.locator(viewerSelector).waitFor();
    assert.equal(await gallery.locator('model-viewer').count(),1);
    for(const key of ['matte-rose','turkish-walnut','oak'])await second.locator('[data-showroom-swatch='+key+']').tap();
    await page.waitForFunction(el=>{
      const v=el.querySelector('[data-showroom-turntable] model-viewer[data-state=ready]');
      return el.dataset.showroomFinish==='oak'&&v?.loaded&&v.model.materials.some(m=>m.name==='oak'&&m.pbrMetallicRoughness.baseColorTexture?.texture);
    },await second.elementHandle(),{timeout:20000});
    await second.locator('.cad-wardrobe-product-name').tap();assert.equal(await studio.isVisible(),false);
    await second.locator('.cad-wardrobe-product-action').tap();await studio.waitFor();
    assert.equal(await studio.locator('[data-wardrobe-field=interiorFinish]').inputValue(),'oak');
    assert.equal(await gallery.locator('model-viewer').count(),0);
    await cdp.detach();await page.close();
  }
});
test('Arabic showroom allows the browser to magnify cards during a two-finger pinch',async t=>{
  if(process.env.BROWSER_ENGINE&&process.env.BROWSER_ENGINE!=='chromium')return t.skip('requires Chrome touch input');
  const {page,gallery,studio}=await openFullArabicWardrobeApp(t);
  const image=gallery.locator('[data-showroom-code=MK-01] .cad-wardrobe-product-stage');
  await image.scrollIntoViewIfNeeded();
  const rect=await image.boundingBox(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
  const cdp=await page.context().newCDPSession(page);
  const initial=await page.evaluate(()=>visualViewport.scale);
  for(let i=0;i<=9;i++){
    const radius=16+i*7;
    await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:x-radius,y,id:1},{x:x+radius,y,id:2}]});
    await page.waitForTimeout(20);
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(before=>visualViewport.scale>before+.15,initial,{timeout:2200});
  t.diagnostic('Native gallery zoom '+initial.toFixed(2)+' → '+(await page.evaluate(()=>visualViewport.scale)).toFixed(2));
  assert.equal(await gallery.locator('model-viewer').count(),0);
  assert.equal(await studio.isVisible(),false);
  await cdp.detach();
});

test('wardrobe scroll arrows page only the active gallery or panel and preserve the preview and footer',async t=>{
  for(const [width,height,language] of [[320,740,'ar'],[390,844,'ar'],[1366,768,'en']]){
    const page=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false});
    await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
    const gallery=page.locator('[data-wardrobe-showroom]');
    const galleryArrows=page.locator('[data-wardrobe-scroll-tools=gallery]');
    const direction=(group,dir)=>group.locator('[data-wardrobe-scroll='+dir+']');
    async function exercise(scroller,group){
      await scroller.evaluate(s=>s.scrollTop=0);
      const down=direction(group,'down'),up=direction(group,'up');
      await down.waitFor();
      const box=await down.boundingBox();
      assert.ok(box&&box.width>=44&&box.height>=44&&box.x>=-1&&box.x+box.width<=width+1);
      assert.equal(await group.locator('button').count(),1);
      await down.tap();
      await scroller.evaluate(s=>new Promise((resolve,reject)=>{
        let frames=0;
        function check(){if(s.scrollTop>5)return resolve();if(++frames>120)return reject(Error('Scroll did not advance'));requestAnimationFrame(check);}
        check();
      }));
      await scroller.evaluate(s=>s.scrollTop=s.scrollHeight);
      await up.waitFor();
      await up.tap();
      await scroller.evaluate(s=>new Promise((resolve,reject)=>{
        let frames=0;
        function check(){if(s.scrollTop<s.scrollHeight-s.clientHeight-5)return resolve();if(++frames>120)return reject(Error('Scroll did not reverse'));requestAnimationFrame(check);}
        check();
      }));
      await scroller.evaluate(s=>s.scrollTop=0);
      await down.waitFor();
    }
    const firstCard=gallery.locator('article:visible').first();
    await firstCard.locator('.cad-wardrobe-product-photo').tap();
    await firstCard.locator('.cad-wardrobe-product-name').tap();
    assert.ok(await gallery.isVisible(),'preview and caption keep the catalogue open');
    assert.equal(await page.locator('[data-wardrobe-studio]').isVisible(),false);
    const header=gallery.locator(':scope > header');
    assert.equal(await header.locator('[data-wardrobe-scroll-tools=gallery]').count(),1);
    const scrollButton=galleryArrows.locator('button');
    await scrollButton.waitFor();
    const [listBox,headerBox,buttonBox]=await Promise.all([gallery.boundingBox(),header.boundingBox(),scrollButton.boundingBox()]);
    assert.ok(listBox&&headerBox&&buttonBox&&buttonBox.y>=headerBox.y&&buttonBox.y+buttonBox.height<=headerBox.y+headerBox.height);
    const corner=language==='ar'?buttonBox.x-listBox.x:listBox.x+listBox.width-buttonBox.x-buttonBox.width;
    assert.ok(corner>=0&&corner<=25,'scroll control stays in the header corner');
    assert.ok(await scrollButton.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
    await galleryArrows.evaluate(el=>el.hidden=true);
    assert.equal((await gallery.boundingBox()).height,listBox.height,'gallery keeps all available height');
    assert.equal((await header.boundingBox()).height,headerBox.height,'no extra toolbar row');
    await galleryArrows.evaluate(el=>el.hidden=false);
    await exercise(gallery,galleryArrows);
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.ok(await gallery.evaluate(s=>s.scrollWidth<=s.clientWidth+1));
    await gallery.locator('[data-showroom-design=custom]').tap();
    const studio=page.locator('[data-wardrobe-studio]'),surface=studio.locator('.cad-wardrobe-viewport');
    const footer=studio.locator('.cad-wardrobe-stepbar'),panel=studio.locator('[role=tabpanel]:visible');
    const arrows=footer.locator('[data-wardrobe-scroll-tools=panel]');
    await studio.locator('[data-wardrobe-tab=finishes]').tap();await arrows.waitFor();
    const before={surface:await surface.boundingBox(),footer:await footer.boundingBox()};
    await arrows.evaluate(el=>el.hidden=true);
    const baseline={surface:await surface.boundingBox(),footer:await footer.boundingBox()};
    await arrows.evaluate(el=>el.hidden=false);
    assert.deepEqual(before,baseline,'arrows must fit the existing footer height and preserve the scene at '+width);
    assert.ok(await footer.evaluate(n=>n.scrollWidth<=n.clientWidth+1),'footer overflows at '+width);
    await exercise(panel,arrows);
    assert.deepEqual(await surface.boundingBox(),before.surface);
    assert.deepEqual(await footer.boundingBox(),before.footer);
    await panel.evaluate(n=>n.scrollTop=n.scrollHeight);
    await page.setViewportSize({width,height:height-90});
    await page.waitForFunction(()=>{
      const studio=document.querySelector('[data-wardrobe-studio]');
      const n=studio.querySelector('[data-wardrobe-sheet="'+studio.dataset.wardrobePanel+'"]');
      return n.scrollTop<n.scrollHeight-n.clientHeight-1||!!document.querySelector('[data-wardrobe-scroll-tools=panel] [data-wardrobe-scroll=up]');
    });
    await page.setViewportSize({width,height});
    await studio.locator('[data-wardrobe-tab=review]').tap();
    const overflow=await panel.evaluate(n=>n.scrollHeight>n.clientHeight+2);
    if(overflow)await exercise(panel,arrows);else await arrows.waitFor({state:'hidden'});
    const more=studio.locator('[data-wardrobe-more]');await more.tap();
    await studio.locator('[data-wardrobe-fullscreen=enter]').tap();await arrows.waitFor({state:'hidden'});
    await studio.locator('[data-wardrobe-fullscreen=exit]').tap();
    await page.close();
  }
});
test('still gallery reuses a real room PNG for pinch, full screen, download and file sharing',async t=>{
  if(process.env.BROWSER_ENGINE&&process.env.BROWSER_ENGINE!=='chromium')return t.skip('native multi-touch and fullscreen checked in Chrome');
  for(const [width,height,language] of [[390,844,'ar'],[1366,768,'en']]){
    const page=await fixture(t,{width,height,language,canvasRoute:true,drawerOpen:false});
    await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
    // Keep the full night scene and stale canvas recovery on mobile. Use a
    // smaller daytime wardrobe on desktop so software WebGL still exercises
    // a second real 4K capture within the production timeout.
    const model=width===390?'riwaq':'entry';
    await page.locator('[data-showroom-design='+model+']').tap();
    const studio=page.locator('[data-wardrobe-studio]');
    await studio.locator('[data-wardrobe-room-picker]').tap();await page.locator('button[data-wardrobe-room-preset=adaptive]').tap();
    const view=await waitForAdaptiveRoom(studio);
    if(width===390){
      await studio.locator('[data-wardrobe-room-period=night]').tap();
      await page.waitForFunction(v=>v.dataset.roomTime==='night',await view.elementHandle());
    }
    await studio.locator('[data-wardrobe-tab=review]').tap();
    const selectedCamera=await view.evaluate(v=>{
      const orbit=v.getCameraOrbit();v.cameraOrbit=(orbit.theta+.14)+'rad '+orbit.phi+'rad '+orbit.radius+'m';v.jumpCameraToGoal();
      const observer=new MutationObserver(changes=>{
        for(const change of changes)for(const node of change.addedNodes)if(node.matches?.('[data-wardrobe-photo-renderer]')){
          node.addEventListener('load',()=>{window.stillPhotoOrbit=node.cameraOrbit;},{once:true});
          // Simulate a single stale canvas on the mobile path. All exported
          // pixels still come from the real model-viewer at the selected pose.
          if(innerWidth===390){
            const render=node.toBlob.bind(node);
            node.toBlob=options=>{
              node.toBlob=render;
              window.staleRoomCanvas=true;
              return new Promise(resolve=>document.createElement('canvas').toBlob(resolve,'image/png'));
            };
          }
          observer.disconnect();
        }
      });
      observer.observe(document.body,{childList:true});return orbit.theta+.14;
    });
    const gallery=studio.locator('[data-still-action=gallery]');
    assert.equal(await gallery.isHidden(),true);
    const original=await saveWardrobePreview(page,studio.locator('[data-wardrobe-room-photo]'));
    const fs=require('node:fs/promises'),png=await fs.readFile(await original.path());
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[3840,2160]);
    if(width===390)assert.equal(await page.evaluate(()=>window.staleRoomCanvas),true);
    const capturedCamera=await page.evaluate(()=>window.stillPhotoOrbit);
    assert.ok(Math.abs(parseFloat(capturedCamera)-selectedCamera)<.01,JSON.stringify({selectedCamera,capturedCamera}));
    if(width===390&&process.env.CAD_HOME_CAPTURE)await original.saveAs(path.join(process.env.CAD_HOME_CAPTURE,'wardrobe-room-4k.png'));
    await gallery.tap();const modal=page.locator('[data-wardrobe-still-gallery][open]'),frame=modal.locator('.cad-still-frame');
    const cmd=key=>modal.locator('[data-still-action='+key+']');
    await modal.locator('img').evaluate(i=>i.decode());await page.waitForFunction(el=>el.dataset.zoom==='1',await frame.elementHandle());
    const originalBytes=await modal.locator('img').evaluate(async i=>(await (await fetch(i.src)).blob()).size);
    assert.equal(originalBytes,png.length);
    if(width===390){
      const r=await frame.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2,cdp=await page.context().newCDPSession(page);
      for(let i=0;i<6;i++){
        const d=15+i*6;await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{id:1,x:x-d,y},{id:2,x:x+d,y}]});await page.waitForTimeout(20);
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
    }else{
      await frame.hover();await page.mouse.wheel(0,-220);
    }
    await page.waitForFunction(el=>Number(el.dataset.zoom)>1.25,await frame.elementHandle());
    await cmd('fit').tap();await cmd('zoom-in').tap();assert.equal(Number(await frame.getAttribute('data-zoom')),1.5);
    await cmd('fullscreen').tap();
    await page.waitForFunction(el=>el.hasAttribute('data-immersive'),await modal.elementHandle());
    const rect=await modal.locator('.cad-still-shell').boundingBox();
    assert.ok(Math.abs(rect.width-width)<3&&Math.abs(rect.height-height)<3,JSON.stringify(rect));
    await cmd('fullscreen').tap();
    await page.evaluate(()=>{
      const nav=navigator;
      Object.defineProperty(nav,'canShare',{configurable:true,value:()=>true});
      Object.defineProperty(nav,'share',{configurable:true,value:async data=>{window.lastStillShare={size:data.files[0].size,filename:data.files[0].name,mime:data.files[0].type};}});
    });
    await cmd('share').tap();assert.deepEqual(await page.evaluate(()=>window.lastStillShare),{size:png.length,filename:original.suggestedFilename(),mime:'image/png'});
    await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false}));
    await cmd('share').tap();await modal.getByRole('status').waitFor();
    const [copy]=await Promise.all([page.waitForEvent('download'),cmd('save').tap()]);
    assert.deepEqual(await fs.readFile(await copy.path()),png);assert.equal(copy.suggestedFilename(),original.suggestedFilename());
    assert.equal(await page.locator('[data-wardrobe-photo-renderer]').count(),0);
    await cmd('close').tap();await modal.waitFor({state:'hidden'});assert.ok(await gallery.evaluate(b=>b===document.activeElement));
    if(width===390){
      await studio.locator('[data-wardrobe-photo]').tap();await modal.waitFor({timeout:60000});
      await modal.locator('img').evaluate(i=>i.decode());
      assert.equal(await modal.locator('img').evaluate(i=>i.naturalWidth),1440);
      await cmd('next').tap();await modal.locator('img').evaluate(i=>i.decode());
      assert.equal(await modal.locator('img').evaluate(i=>i.naturalWidth),3840);
      await cmd('prev').tap();await modal.locator('img').evaluate(i=>i.decode());
      assert.equal(await modal.locator('img').evaluate(i=>i.naturalWidth),1440);
      await cmd('close').tap();
    }
    // Release the browser's GPU process before launching the next fixture.
    await page.context().browser().close();
  }
});

test('wardrobe 4K video decodes moving furniture, preserves camera, reopens and retains last clip after cancellation',async t=>{
  if(process.env.BROWSER_ENGINE && process.env.BROWSER_ENGINE!=='chromium')return t.skip('native Chromium video encoder');
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false,chooseAllShapes:false});
  await page.locator('[data-cad-category=bedroom]').tap();
  const gallery=page.locator('[data-wardrobe-showroom]'),studio=page.locator('[data-wardrobe-studio]');
  await gallery.locator('[data-shape-browse=all]').tap();
  const card=gallery.locator('[data-showroom-model=custom]');
  await card.locator('[data-showroom-swatch=turkish-walnut]').tap();await card.locator('[data-showroom-design]').tap();
  const editor=studio.locator('model-viewer[data-state=ready]');await editor.waitFor();
  const launch=studio.locator('[data-wardrobe-video]'),dialog=page.locator('.cad-wardrobe-video-dialog');
  await studio.locator('[data-wardrobe-tab=review]').tap();await launch.tap();
  const editorPose=()=>editor.evaluate(v=>{const p=v.getCameraOrbit(),c=v.getCameraTarget();return [p.theta,p.phi,p.radius,c.x,c.y,c.z];});
  const pose=await editorPose();
  await dialog.locator('[data-video-field=environment]').selectOption('studio');
  await dialog.locator('[data-video-field=angle]').selectOption('three');
  const videoDownloads=[];page.on('download',file=>videoDownloads.push(file));
  await dialog.locator('[data-video-render]').tap();
  // Software WebGL can take minutes to produce 96 UHD frames. Allow the
  // renderer's ten-minute ceiling plus cleanup, but surface a failed job now.
  const video=dialog.locator('[data-video-preview]');
  await page.waitForFunction(el=>!el.hasAttribute('data-busy')&&!!el.querySelector('[role=status]').textContent.trim(),
    await dialog.elementHandle(),{timeout:630000,polling:250});
  assert.ok(await video.isVisible(),'4K render ended without a preview: '+await dialog.locator('[role=status]').textContent());
  await page.waitForFunction(v=>v.readyState>=1||!!v.error,await video.elementHandle());
  const result=await video.evaluate(async v=>{
    if(v.error)throw Error('4K preview decode failed: '+v.error.message);
    const frames=[];
    for(const time of [.25,1.25,2.25]){
      const seek=new Promise(resolve=>v.addEventListener('seeked',resolve,{once:true}));v.currentTime=time;await seek;
      const c=document.createElement('canvas');c.width=120;c.height=68;
      const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(v,0,0,c.width,c.height);
      frames.push(ctx.getImageData(0,0,c.width,c.height).data);
    }
    let changed=0;for(let i=0;i<frames[0].length;i+=4){
      if(Math.abs(frames[0][i]-frames[1][i])>20||Math.abs(frames[1][i]-frames[2][i])>20)changed++;
    }
    return {width:v.videoWidth,height:v.videoHeight,duration:v.duration,changed,url:v.src};
  });
  assert.deepEqual([result.width,result.height,result.duration],[3840,2160,4]);assert.ok(result.changed>240);
  assert.deepEqual(await editorPose(),pose);
  assert.equal(videoDownloads.length,0);
  const [clip]=await Promise.all([page.waitForEvent('download'),dialog.locator('[data-video-download]').tap()]);
  assert.match(clip.suggestedFilename(),/-3840x2160\.webm$/);
  assert.equal((await require('node:fs/promises').stat(await clip.path())).size,await video.evaluate(async v=>(await (await fetch(v.src)).blob()).size));
  await dialog.locator('[data-video-adjust]').tap();
  await dialog.locator('[data-video-field=quality]').selectOption('1920');
  assert.match(await dialog.locator('figcaption strong').textContent(),/آخر فيديو/);
  assert.match(await dialog.locator('figcaption bdi').textContent(),/3840 × 2160/,'the visible finished clip keeps its actual resolution');
  await dialog.locator('[data-video-field=quality]').selectOption('3840');
  await dialog.locator('header button').tap();await launch.tap();
  assert.equal(await video.getAttribute('src'),result.url);
  await dialog.locator('[data-video-adjust]').tap();
  await dialog.locator('[data-video-render]').tap();await dialog.locator('[data-video-cancel]').tap();
  await page.waitForFunction(()=>!document.querySelector('[data-video-render]').disabled);
  assert.equal(await video.getAttribute('src'),result.url);assert.deepEqual(await editorPose(),pose);
  await page.evaluate(()=>Object.defineProperty(window,'VideoEncoder',{configurable:true,value:undefined}));
  await dialog.locator('[data-video-render]').tap();
  await page.waitForFunction(()=>document.querySelector('.cad-wardrobe-video-dialog [role=status]').textContent.includes('1080p'));
  assert.equal(await video.getAttribute('src'),result.url);
  assert.equal(await page.locator('[data-wardrobe-photo-renderer]').count(),0);
});
test('preview-first Arabic video studio displays the selected design and responds to the shot on phone and desktop',async t=>{
  for(const [width,height] of [[390,844],[1366,768],[320,568]]){
    const page=await fixture(t,{width,height,language:'ar',canvasRoute:true,drawerOpen:false});
    await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
    await page.locator('[data-showroom-design=riwaq]').tap();
    const studio=page.locator('[data-wardrobe-studio]');
    await studio.locator('[data-wardrobe-room-picker]').tap();await page.locator('button[data-wardrobe-room-preset=adaptive]').tap();
    await waitForAdaptiveRoom(studio);
    await studio.locator('[data-wardrobe-tab=review]').tap();await studio.locator('[data-wardrobe-video]').tap();
    const dialog=page.locator('.cad-wardrobe-video-dialog[open]'),poster=dialog.locator('.cad-video-poster');
    // Each angle builds a separate room scene. Allow the room photo render budget
    // on software WebGL, and exclude both the gallery fallback and the prior shot.
    async function waitForShot(prior=''){
      await page.waitForFunction(([img,previous])=>img.closest('[data-opening-frame]')&&
        img.src.startsWith('blob:')&&img.src!==previous&&img.complete&&img.naturalWidth>0&&img.naturalHeight>0,
      [await poster.elementHandle(),prior],{timeout:120000});
      await poster.waitFor({state:'visible'});
      await poster.evaluate(img=>img.decode());
      return poster.getAttribute('src');
    }
    const initial=await waitForShot();
    assert.ok(initial.startsWith('blob:'));
    const frame=await poster.boundingBox(),settings=await dialog.locator('.cad-video-settings-panel').boundingBox();
    if(width<680)assert.ok(settings.y>=frame.y+frame.height,'preview comes first visually');
    const button=dialog.locator('[data-video-render]');
    assert.ok(await button.evaluate(b=>{const r=b.getBoundingClientRect();return r.height>=44&&r.y>=0&&r.bottom<=innerHeight&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
    assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    assert.ok(await dialog.evaluate(el=>el.getBoundingClientRect().bottom-el.querySelector('footer').getBoundingClientRect().bottom<5),'dialog finishes immediately below the action row');
    if(process.env.CAD_HOME_CAPTURE&&width!==320)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'wardrobe-video-studio-'+width+'-ar.png')});
    await dialog.locator('[data-video-field=angle]').selectOption('front');
    assert.notEqual(await waitForShot(initial),initial);
    assert.equal(await dialog.locator('[data-video-field=angle]').inputValue(),'front');
    await dialog.locator('[data-video-field=quality]').selectOption('1920');
    assert.match(await dialog.locator('figcaption bdi').textContent(),/1920 × 1080/);
    await dialog.locator('header button').tap();await dialog.waitFor({state:'hidden'});
    await page.waitForFunction(()=>!document.querySelector('[data-wardrobe-photo-renderer]'));await page.close();
  }
});

test('rapid wardrobe shelf taps keep the realistic camera and commit the latest geometry across a tab switch',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const viewer=studio.locator('model-viewer[data-wardrobe-renderer][data-state=ready]');
  await viewer.waitFor({timeout:45000});
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  await viewer.evaluate(v=>{v.cameraOrbit='42deg 80deg auto';v.jumpCameraToGoal();});
  const before=await viewer.evaluate(v=>({src:v.src,orbit:v.getCameraOrbit(),target:v.getCameraTarget(),dimensions:[v.offsetWidth,v.offsetHeight]}));
  const shelf=studio.locator('[data-wardrobe-adjust=shelves]');
  const plus=shelf.locator('[data-wardrobe-adjust-step="1"]'),minus=shelf.locator('[data-wardrobe-adjust-step="-1"]');
  const select=shelf.locator('select'), tap=async control=>{
    const box=await control.boundingBox();
    assert.ok(box);
    await page.touchscreen.tap(Math.round(box.x+box.width/2),Math.round(box.y+box.height/2));
  };
  await plus.scrollIntoViewIfNeeded();
  const initial=Number(await select.inputValue());
  const lens=await page.evaluateHandle(()=>{
    const studio=document.querySelector('[data-wardrobe-studio]');
    const trace={missing:0,frame:0};
    function watch(){
      if(studio.dataset.wardrobeRenderer!=='realistic'||!studio.querySelector('model-viewer[data-state=ready]')?.loaded)trace.missing++;
      trace.frame=requestAnimationFrame(watch);
    }
    trace.frame=requestAnimationFrame(watch);
    return trace;
  });
  for(const control of [plus,plus,minus,plus,plus])await tap(control);
  assert.equal(await select.inputValue(),String(initial+3));
  await studio.locator('[data-wardrobe-tab=dimensions]').tap();
  await page.waitForFunction(src=>document.querySelector('model-viewer[data-wardrobe-renderer][data-state=ready]')?.src!==src,before.src);
  const after=await viewer.evaluate(async v=>{
    const bytes=await (await fetch(v.src)).arrayBuffer();
    const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,new DataView(bytes).getUint32(12,true))));
    return {orbit:v.getCameraOrbit(),target:v.getCameraTarget(),dimensions:[v.offsetWidth,v.offsetHeight],
      shelves:gltf.meshes.filter(m=>m.name?.startsWith('خانة 1 · رف ')).length,
      textured:v.model.materials.some(m=>m.pbrMetallicRoughness.baseColorTexture?.texture)};
  });
  assert.equal(await lens.evaluate(trace=>{cancelAnimationFrame(trace.frame);return trace.missing;}),0);
  assert.equal(after.shelves,initial+3);
  assert.equal(after.textured,true);
  assert.deepEqual(after.dimensions,before.dimensions);
  for(const key of ['theta','phi','radius'])assert.ok(Math.abs(after.orbit[key]-before.orbit[key])<.025,key);
  for(const key of ['x','y','z'])assert.ok(Math.abs(after.target[key]-before.target[key])<.025,key);
});

test('wardrobe tools fold and reopen without shifting the live adaptive view in RTL',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.addScriptTag({path:path.join(root,'vendor/motion-15.0.2/dom-mini.js')});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),toggle=studio.locator('[data-wardrobe-rail-toggle]');
  const viewer=studio.locator('model-viewer[data-state=ready][data-room-preset=adaptive]');
  await viewer.waitFor({timeout:35000});
  const before=await viewer.boundingBox(),src=await viewer.getAttribute('src');
  const rail=studio.locator('.cad-wardrobe-stage-tools');
  await toggle.tap();await toggle.tap();await toggle.tap();
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.cad-wardrobe-stage-tools')).opacity==='0');
  assert.ok(await rail.evaluate(n=>n.inert));
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  assert.deepEqual(await viewer.boundingBox(),before);
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'wardrobe-clear-'+process.env.BROWSER_ENGINE+'.png')});
  await toggle.tap();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  assert.equal(await rail.evaluate(n=>n.inert),false);
  assert.equal(await viewer.getAttribute('src'),src);
  await page.emulateMedia({reducedMotion:'reduce'});
  await toggle.tap();
  assert.equal(await rail.evaluate(n=>getComputedStyle(n).opacity),'0');
  await toggle.focus();await page.keyboard.press('Escape');
  assert.equal(await rail.evaluate(n=>getComputedStyle(n).opacity),'1');
  assert.equal(await viewer.getAttribute('src'),src);
});

test('wardrobe opening width previews and commits only valid clear spans by touch in RTL',async t=>{
  const page=await fixture(t,{width:390,height:664,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const sheet=studio.locator('.cad-wardrobe-controls');
  const stages=sheet.locator('.cad-wardrobe-tabs');
  assert.equal(await stages.locator('button[role=tab]>svg.cad-wardrobe-symbol[aria-hidden=true] .cad-symbol-wash').count(),6);
  const pinned=async()=>{
    assert.equal(await sheet.evaluate(el=>el.scrollTop),0);
    assert.ok((await stages.boundingBox()).y>=(await sheet.boundingBox()).y);
    assert.ok(await stages.evaluate(el=>{
      const b=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
    }));
  };
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  const card=studio.locator('[data-wardrobe-bay-fit]'),input=card.locator('[data-bay-measure]');
  await card.locator('summary').tap();
  await input.waitFor();assert.equal(await input.inputValue(),'576');
  await pinned();
  assert.equal(await card.locator('[data-bay-preview] [data-wardrobe-card-art=layout]').count(),3);
  const apply=card.locator('[data-bay-apply]');
  await input.fill('١٢٠');assert.ok(await apply.isDisabled());
  assert.equal(await input.getAttribute('aria-invalid'),'true');
  await input.fill('٧٠٠');
  // The browser and the Node runner may use different Arabic numbering systems.
  const [remainingWidth,appliedWidth]=await page.evaluate(()=>[514,700].map(mm=>new Intl.NumberFormat('ar').format(mm)+' mm'));
  assert.equal(await card.locator('[data-bay-preview="1"] bdi').textContent(),remainingWidth);
  assert.equal(await studio.locator('[data-wardrobe-field=weight]').inputValue(),'1');
  await apply.tap();
  assert.equal(await input.inputValue(),'700');
  assert.ok(await apply.isDisabled());
  assert.equal(await studio.locator('[data-wardrobe-field=width]').inputValue(),'1800');
  await card.locator('[data-bay-preview="1"]').tap();
  assert.equal(await input.inputValue(),'514');
  await pinned();
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'wardrobe-fit-'+process.env.BROWSER_ENGINE+'.png')});
  await card.locator('[data-bay-equal]').tap();assert.equal(await input.inputValue(),'576');
  await studio.locator('[data-wardrobe-history=undo]').tap();
  assert.equal(await card.locator('[data-bay-preview="0"] bdi').textContent(),appliedWidth);
  await activateWardrobeTool(studio,'[data-wardrobe-tool=units]');
  await card.locator('[data-bay-preview="0"]').tap();
  assert.equal(await input.inputValue(),'70');
  await input.fill('٦٨٫٥');await input.press('Enter');
  assert.equal(await input.inputValue(),'68.5');
  assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
});

test('wardrobe layout assist lets a beginner measure, save, copy and batch light bays on a touch phone',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  const studio=page.locator('[data-wardrobe-studio]');
  await enterWardrobe(page);
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  const values=studio.locator('[data-wardrobe-space] dd');
  await values.first().waitFor();
  assert.equal(await values.count(),3);
  assert.match(await values.first().innerText(),/mm/);
  assert.ok(await studio.getByText('Clear hanging height',{exact:true}).isVisible());
  const shelves=studio.locator('[data-wardrobe-adjust=shelves] select');
  await shelves.selectOption('8');
  await studio.locator('[data-wardrobe-shelf-warning]').waitFor();
  const templates=studio.locator('[data-wardrobe-layout-assist=templates]');
  await templates.locator('summary').tap();
  const name=templates.locator('[data-wardrobe-template-name]');
  await name.fill('Eight shelves');
  await templates.getByRole('button',{name:'Save template',exact:true}).tap();
  assert.match(await templates.getByRole('status').innerText(),/saved on this device/);
  const destination=templates.locator('[data-wardrobe-copy-target]');
  await destination.selectOption('main-2');
  await templates.getByRole('button',{name:'Copy layout',exact:true}).tap();
  assert.match(await templates.getByRole('status').innerText(),/Layout copied/);
  await studio.locator('[data-wardrobe-bay="2"]').tap();
  assert.equal(await shelves.inputValue(),'8');
  await shelves.selectOption('2');
  await templates.locator('[data-wardrobe-template]').selectOption('0');
  await templates.getByRole('button',{name:'Apply to this compartment'}).tap();
  assert.equal(await shelves.inputValue(),'8');

  const lighting=studio.locator('[data-wardrobe-layout-assist=lighting]');
  const tones=studio.locator('[data-wardrobe-led-temperature]');
  assert.equal(await tones.count(),3);
  assert.equal(await studio.locator('[data-wardrobe-led-temperature="3000"]').getAttribute('aria-pressed'),'true');
  const cool=studio.locator('[data-wardrobe-led-temperature="5000"]');
  await cool.tap();
  assert.equal(await cool.getAttribute('aria-pressed'),'true');
  assert.equal(await studio.locator('[data-wardrobe-led-mount=none]').getAttribute('aria-pressed'),'true');
  await studio.locator('[data-wardrobe-led-mount=top]').tap();
  await page.waitForFunction(()=>document.querySelector('model-viewer[data-state=ready]')?.model.materials.some(
    material=>material.name==='Cool white LED diffuser'&&material.emissiveFactor[2]>.9));
  await lighting.locator('summary').tap();
  await lighting.locator('input[value=main-0]').tap();
  await lighting.locator('input[value=main-1]').tap();
  await lighting.getByRole('button',{name:'Apply lighting',exact:true}).tap();
  assert.match(await lighting.getByRole('status').innerText(),/updated: 2/);
  for(const index of [0,1]){
    await studio.locator('[data-wardrobe-bay="'+index+'"]').tap();
    assert.equal(await studio.locator('[data-wardrobe-led-mount=top]').getAttribute('aria-pressed'),'true');
    assert.equal(await cool.getAttribute('aria-pressed'),'true');
  }
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('mark-wardrobe-layout-templates-v1')));
  assert.equal(stored[0].name,'Eight shelves');
});

test('bay guide follows editable compartments in 3D and 2D, and its switch persists on a touch phone',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const studio=page.locator('[data-wardrobe-studio]');
  await enterWardrobe(page);
  const viewer=studio.locator('model-viewer[data-state=ready]');
  const guide=studio.locator('.cad-wardrobe-guide-overlay polygon');
  const bay=i=>studio.locator('[data-wardrobe-bay="'+i+'"]');
  const selected=async key=>page.waitForFunction(key=>{
    const p=document.querySelector('.cad-wardrobe-guide-overlay polygon');
    return p?.dataset.wardrobeBayGuide===key&&p.getAttribute('points')?.split(' ').length===4&&getComputedStyle(p).visibility==='visible';
  },key,{timeout:12000});
  await viewer.waitFor({timeout:45000});
  assert.equal(await guide.count(),0,'preview opens without a selection mark');
  await studio.locator('[data-wardrobe-tab=layout]').tap();await selected('main-0');
  const shade=studio.locator('.cad-wardrobe-guide-shade');
  assert.equal(await shade.getAttribute('fill-rule'),'evenodd');
  assert.equal((await shade.getAttribute('d')).split('M').length,3,'projected opening is cut out of the shaded scene');
  await viewer.evaluate(v=>{
    v.dispatchEvent(new PointerEvent('pointerdown',{isPrimary:true,pointerId:55,clientX:81,clientY:163,bubbles:true}));
    v.dispatchEvent(new PointerEvent('pointermove',{isPrimary:true,pointerId:55,clientX:135,clientY:151,bubbles:true}));
    v.dispatchEvent(new PointerEvent('pointercancel',{pointerId:55,bubbles:true}));
    v.dispatchEvent(new WheelEvent('wheel',{deltaY:2,bubbles:true}));
  });
  await selected('main-0');
  await studio.locator('[data-wardrobe-tab=dimensions]').tap();
  await bay(0).tap();await selected('main-0');
  const first=await guide.getAttribute('points');
  await bay(1).tap();await selected('main-1');
  await page.waitForFunction(points=>document.querySelector('.cad-wardrobe-guide-overlay polygon')?.getAttribute('points')!==points,first);
  const empty=await viewer.evaluate(v=>{
    const r=v.getBoundingClientRect();
    for(const fx of [.15,.2,.3,.7,.8,.85])for(const fy of [.75,.65,.35,.2]){
      const x=Math.round(r.left+r.width*fx),y=Math.round(r.top+r.height*fy);
      if(document.elementFromPoint(x,y)===v&&(!v.surfaceFromPoint(x,y)||v.materialFromPoint(x,y)?.name?.startsWith('Mark room /')))return [x,y];
    }
    return null;
  });
  assert.ok(empty,'found floor or wall outside the wardrobe');
  await page.touchscreen.tap(...empty);
  assert.equal(await guide.count(),0,'touching the room dismisses the marker');
  assert.equal(await bay(1).getAttribute('aria-pressed'),'true');
  await bay(1).tap();await selected('main-1');
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'wardrobe-bay-guide-390-ar.png')});
  const toggle=()=>activateWardrobeTool(studio,'[data-wardrobe-selection-toggle]');
  await toggle();assert.equal(await guide.count(),0);assert.equal(await bay(1).getAttribute('aria-pressed'),'true');
  await studio.locator('[data-wardrobe-tool=projection]').tap();
  const flat=studio.locator('[data-wardrobe-elevation] [data-wardrobe-bay-guide]');
  assert.equal(await flat.count(),0);await toggle();await flat.waitFor();assert.equal(await flat.getAttribute('data-wardrobe-bay-guide'),'main-1');
  await bay(0).tap();await bay(1).tap();await bay(0).tap();assert.equal(await flat.getAttribute('data-wardrobe-bay-guide'),'main-0');
  await toggle();await leaveWardrobe(page);await enterWardrobe(page);await viewer.waitFor({timeout:45000});
  assert.equal(await guide.count(),0);assert.equal(await studio.locator('[data-wardrobe-selection-toggle]').getAttribute('aria-pressed'),'false');
  await toggle();await selected('main-0');
});

test('return-wing bay guide projects from the actual L-shaped face and switches instantly on the plan',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  await page.locator('[data-showroom-type]').tap();
  const picker=page.locator('[data-wardrobe-type-picker]');
  await picker.locator('[data-wardrobe-type-option=corner]').check();await picker.locator('[data-wardrobe-type-confirm]').tap();
  const studio=page.locator('[data-wardrobe-studio]'),viewer=studio.locator('model-viewer[data-state=ready]');
  await viewer.waitFor({timeout:45000});const bay=i=>studio.locator('[data-wardrobe-bay="'+i+'"]');
  await studio.locator('button[data-wardrobe-wall=return]').tap();await bay(1).tap();
  await viewer.evaluate(v=>{const o=v.getCameraOrbit();v.cameraOrbit='-105deg 77deg '+o.radius+'m';v.jumpCameraToGoal();});
  const marker=studio.locator('.cad-wardrobe-guide-overlay polygon[data-wardrobe-bay-guide=return-1]');
  await page.waitForFunction(()=>{const p=document.querySelector('.cad-wardrobe-guide-overlay polygon[data-wardrobe-bay-guide=return-1]');return p&&p.getAttribute('points')&&getComputedStyle(p).visibility==='visible';});
  const data=await viewer.evaluate(v=>Array.from({length:4},(_,i)=>v.queryHotspot('hotspot-wardrobe-selection-'+i).position));
  assert.equal(data[0].x,data[1].x);assert.ok(Math.abs(data[1].z-data[0].z)>.2);
  assert.ok(await marker.getAttribute('points'));
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'wardrobe-return-bay-guide-390-ar.png')});
  await studio.locator('[data-wardrobe-tool=projection]').tap();
  assert.equal(await studio.locator('[data-wardrobe-elevation] [data-wardrobe-bay-guide=return-1]').count(),1);
  await studio.locator('button[data-wardrobe-wall=main]').tap();
  assert.equal(await studio.locator('[data-wardrobe-elevation] [data-wardrobe-bay-guide=main-0]').count(),1);
  await activateWardrobeTool(studio,'[data-wardrobe-selection-toggle]');
  assert.equal(await studio.locator('[data-wardrobe-elevation] [data-wardrobe-bay-guide]').count(),0);
});


test('corner capacity photographs each wing front-on at print resolution',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await page.locator('[data-cad-category=bedroom]').tap();
  await page.locator('[data-showroom-type]').tap();
  const picker=page.locator('[data-wardrobe-type-picker]');
  await picker.locator('[data-wardrobe-type-option=corner]').check();
  await picker.locator('[data-wardrobe-type-confirm]').tap();
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  await studio.locator('[data-wardrobe-capacity-open]').tap();
  const report=studio.locator('[data-wardrobe-capacity-report][open]');
  // The room, both wings and final print file are rendered sequentially.
  // Match the renderer's per-stage watchdog instead of timing the whole job
  // as a single frame. Surface an actual capture failure immediately.
  for(const target of ['.cad-wardrobe-capacity-photo','[data-wardrobe-report-photo=overview][data-report-wing=main]',
    '[data-wardrobe-report-photo=overview][data-report-wing=return]','[data-wardrobe-capacity-pdf]:enabled']){
    await report.locator(target+':visible, [data-wardrobe-capacity-retry]:visible').first().waitFor({timeout:150000});
    assert.equal(await report.locator('[data-wardrobe-capacity-retry]').isVisible(),false,
      'capture failed waiting for '+target+' · '+await report.locator('footer [role=status]').textContent());
  }
  assert.ok(await report.locator('[data-wardrobe-capacity-pdf]').isEnabled());
  const wings=report.locator('[data-wardrobe-report-photo=overview]');
  assert.deepEqual(await wings.evaluateAll(cards=>cards.map(card=>card.dataset.reportWing)),['main','return']);
  // The PDF is built from blobs. Its off-screen previews load lazily and
  // WebKit can still report zero natural dimensions when the PDF is ready.
  assert.equal(await wings.locator('img').count(),2);
  for(const wing of ['main','return']){
    const selector='[data-wardrobe-capacity-report][open] [data-wardrobe-report-photo=overview][data-report-wing='+wing+'] img';
    await page.locator(selector).scrollIntoViewIfNeeded();
    await page.waitForFunction(selector=>{
      const img=document.querySelector(selector);
      return img?.complete&&img.currentSrc;
    },selector);
  }
  const images=await wings.locator('img').evaluateAll(images=>images.map(img=>[img.naturalWidth,img.naturalHeight,img.currentSrc]));
  assert.ok(images.every(([w,h])=>w>=1600&&h>=1600));
  assert.notEqual(images[0][2],images[1][2]);
  if(process.env.CAD_HOME_CAPTURE)await report.locator('[data-wardrobe-report-photo=overview][data-report-wing=return]').screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'Wardrobe-interior-return-557.png')});
});

test('front-on report photos frame actual bays and packed items on a local return elevation without moving the editor camera',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const v=page.locator('[data-wardrobe-studio] model-viewer[data-state=ready]');await v.waitFor({timeout:45000});
  const result=await page.evaluate(async()=>{
    const {defaultWardrobe,buildWardrobe}=await import('/modules/cad/bedroom-wardrobe.mjs');
    const {renderWardrobeDetails}=await import('/modules/cad/bedroom-photo.mjs');
    const {planWardrobeContents}=await import('/modules/cad/bedroom-contents.mjs');
    const live=document.querySelector('[data-wardrobe-studio] model-viewer[data-state=ready]');
    const camera=JSON.stringify(live.getCameraOrbit());
    const parts=buildWardrobe(defaultWardrobe()).map(p=>({...p,wardrobeRun:'return'}));
    const {items}=planWardrobeContents(parts),item=items.find(i=>i.bay===1&&i.kind==='hanging');
    const ctrl=new AbortController(),room={key:'adaptive',period:'day',colors:null,lighting:{},fov:38};
    const blobs=await renderWardrobeDetails(parts,window.WFCadCore,document,ctrl.signal,room,[{run:'return'},{firstBay:2,lastBay:3},{bay:1,item}],{width:1600,height:1600});
    const sheet=document.createElement('canvas');sheet.width=960;sheet.height=320;const ctx=sheet.getContext('2d');
    const sizes=[],signatures=[];
    for(const [i,blob] of blobs.entries()){
      const image=await createImageBitmap(blob);sizes.push([image.width,image.height]);const w=320*image.width/image.height;ctx.fillStyle="#f5f4f1";ctx.fillRect(i*320,0,320,320);ctx.drawImage(image,i*320+(320-w)/2,0,w,320);image.close();
      const d=ctx.getImageData(i*320+80,50,130,175).data;let signature=0;for(let k=0;k<d.length;k+=4)signature+=d[k]*3+d[k+1]+d[k+2]*2;
      signatures.push(signature);
    }
    return {sizes,signatures,data:sheet.toDataURL('image/jpeg',.9),unchanged:camera===JSON.stringify(live.getCameraOrbit()),leases:document.querySelectorAll('[data-wardrobe-photo-renderer]').length};
  });
  assert.deepEqual(result.sizes[0],[1600,1600]);assert.ok(result.sizes[1][0]>600&&result.sizes[1][0]<1100);assert.equal(result.sizes[1][1],1600);assert.deepEqual(result.sizes[2],[1600,1600]);assert.equal(result.leases,0);assert.ok(result.unchanged);
  assert.equal(new Set(result.signatures).size,3);
  if(process.env.CAD_HOME_CAPTURE)await require('node:fs/promises').writeFile(path.join(process.env.CAD_HOME_CAPTURE,'wardrobe-report-photographs.jpg'),Buffer.from(result.data.split(',')[1],'base64'));
});


test('wardrobe keeps workshop keyboard focus and prevents saving invalid dimensions',async t=>{
  const page=await fixture(t,{width:360,height:780,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const review=studio.locator('[data-wardrobe-tab=review]');
  const hardware=studio.locator('[data-wardrobe-tab=hardware]');
  await review.tap();
  await hardware.focus();
  await page.keyboard.press('Enter');
  const stageOrder=await studio.getByRole('tablist').getByRole('tab').evaluateAll(tabs=>tabs.map(tab=>tab.dataset.wardrobeTab));
  assert.deepEqual(stageOrder,['dimensions','layout','finishes','doors','hardware','review']);
  assert.equal(await hardware.getAttribute('aria-selected'),'true');
  assert.ok(await studio.locator('[data-wardrobe-sheet=hardware][role=tabpanel]').isVisible());
  await page.keyboard.press('ArrowLeft');
  assert.equal(await review.getAttribute('aria-selected'),'true');
  assert.ok(await review.evaluate(el=>el===document.activeElement));
  await studio.locator('[data-wardrobe-step=previous]').tap();
  assert.ok(await hardware.evaluate(el=>el===document.activeElement));
  const widthTab=studio.locator('[data-wardrobe-tab=dimensions]');
  await widthTab.tap();
  const width=studio.locator('[data-wardrobe-field=width]');
  await width.fill('1');
  await review.tap();
  const footerSave=studio.locator('[data-wardrobe-step=next]');
  assert.ok(await footerSave.isDisabled());
  assert.ok(await studio.locator('[data-wardrobe-file=save]').isDisabled());
  await widthTab.tap();
  await width.fill('1800');
  await review.tap();
  const [file]=await Promise.all([page.waitForEvent('download'),footerSave.tap()]);
  assert.match(file.suggestedFilename(),/\.markwardrobe\.json$/);
  assert.equal(await studio.locator('[data-wardrobe-file-status]').textContent(),'بدأ تنزيل تصميم الخزانة.');
});


test('wardrobe capacity report preserves completed photographs when a later capture fails',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-field=bays]').selectOption('6',{force:true});
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  await page.waitForFunction(()=>customElements.get('model-viewer'));
  await page.evaluate(()=>{
    const prototype=customElements.get('model-viewer').prototype,original=prototype.toBlob;
    prototype.toBlob=function(...args){
      // Fail the first detail after the overview is committed. The renderer
      // may make multiple attempts to obtain one print-resolution photograph.
      if(this.hasAttribute('data-wardrobe-photo-renderer')&&!window.failWardrobePhoto&&
        document.querySelector('[data-wardrobe-capacity-report][open] [data-wardrobe-report-photo=overview] img')){
        return new Promise((resolve,reject)=>{window.failWardrobePhoto=()=>reject(Error('SIMULATED_CAPTURE_FAILURE'));});
      }
      return original.apply(this,args);
    };
  });
  await studio.locator('[data-wardrobe-capacity-open]').tap();
  const dialog=studio.locator('[data-wardrobe-capacity-report][open]');
  const retry=dialog.locator('[data-wardrobe-capacity-retry]');
  // The room and printable overview use separate renderers. Only the next
  // detail invokes the failure hook. Surface an earlier render error directly.
  async function waitForCapture(selector){
    await dialog.locator(selector+':visible, [data-wardrobe-capacity-retry]:visible').first().waitFor({timeout:process.env.CI?150000:90000});
    assert.equal(await retry.isVisible(),false,'unexpected report failure waiting for '+selector);
  }
  await waitForCapture('.cad-wardrobe-capacity-photo');
  await waitForCapture('[data-wardrobe-report-photo=overview] img');
  await page.waitForFunction(()=>typeof window.failWardrobePhoto==='function',null,{timeout:50000});
  const overview=dialog.locator('[data-wardrobe-report-photo=overview] img');
  assert.equal(await overview.count(),1);
  const photograph=await overview.getAttribute('src');
  assert.match(photograph,/^blob:/);
  await page.evaluate(()=>window.failWardrobePhoto());
  await retry.waitFor({timeout:15000});
  assert.ok(await dialog.locator('[data-wardrobe-capacity-pdf]').isDisabled());
  assert.equal(await overview.getAttribute('src'),photograph);
  await retry.tap();
  await retry.waitFor({state:'hidden'});
  await waitForCapture('[data-wardrobe-capacity-pdf]:enabled');
  assert.equal(await overview.getAttribute('src'),photograph);
  assert.equal(await dialog.locator('[data-wardrobe-report-photo=bays]').count(),3);
});

test('automatic wardrobe fittings resize on touch and a fixed runner or empty choice survives resizing and reopening',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'en',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=name=>studio.locator('[data-wardrobe-tab='+name+']');
  const bay=studio.locator('[data-wardrobe-bay="1"]'),runner=studio.locator('[data-wardrobe-fitting-cards=runner]');
  const mode=(group,id)=>group.locator('[data-wardrobe-fitting-mode='+id+']');
  const current=()=>studio.locator('[data-wardrobe-hardware=runners]').inputValue();
  const pressed=async control=>assert.equal(await control.getAttribute('aria-pressed'),'true');
  const sku=length=>'samet-so-class-46-'+length;
  const viewer=studio.locator('[data-wardrobe-material-view][aria-busy=false] model-viewer[data-state=ready]');
  const orbit=()=>viewer.evaluate(v=>{const o=v.getCameraOrbit();return [o.theta,o.phi,o.radius];});
  const changeDepth=async value=>{
    await tab('dimensions').tap();await studio.locator('[data-wardrobe-field=depth]').fill(String(value));await tab('hardware').tap();
  };
  await tab('hardware').tap();
  const connector=studio.locator('[data-wardrobe-fitting-cards=joinery]');
  await pressed(mode(connector,'auto'));
  await pressed(connector.locator('[data-wardrobe-fitting-option=zikon-808]'));
  await tab('layout').tap();await bay.tap();await studio.locator('[data-wardrobe-field=doors]').selectOption('0');await tab('hardware').tap();
  await pressed(mode(runner,'auto'));assert.equal(await current(),sku(550));
  await changeDepth(451);assert.equal(await current(),sku(400));
  await changeDepth(600);assert.equal(await current(),sku(550));
  await viewer.waitFor({timeout:45000});
  await waitForWardrobeFittingMeshes(page,{present:['drawer-runners']});
  const beforeSrc=await viewer.getAttribute('src');
  await viewer.evaluate(v=>{const o=v.getCameraOrbit();v.cameraOrbit='-105deg 77deg '+o.radius+'m';v.jumpCameraToGoal();});
  await page.waitForFunction(()=>{const o=document.querySelector('model-viewer[data-state=ready]')?.getCameraOrbit();return o&&Math.abs(o.theta+105*Math.PI/180)<.005&&Math.abs(o.phi-77*Math.PI/180)<.005;});
  const before=await orbit();
  await chooseWardrobeFitting(studio,'runner',sku(350));await pressed(mode(runner,'manual'));
  await waitForWardrobeFittingMeshes(page,{present:['drawer-runners'],previousSrc:beforeSrc});
  (await orbit()).forEach((value,i)=>assert.ok(Math.abs(value-before[i])<.02,'Camera component '+i+' moved from '+before[i]+' to '+value+' after choosing a runner'));
  await changeDepth(451);assert.equal(await current(),sku(350));
  await chooseWardrobeFitting(studio,'runner','none');await changeDepth(600);
  await pressed(mode(runner,'manual'));assert.equal(await current(),'none');
  await tab('review').tap();
  const [download]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-wardrobe-file=save]').tap()]);
  const buffer=await require('node:fs/promises').readFile(await download.path());
  const saved=JSON.parse(buffer).spec;
  assert.equal(saved.bays[1].fittingModes.runner,'manual');assert.equal(saved.bays[1].hardware.runner,'none');
  await tab('hardware').tap();await mode(runner,'auto').tap();
  assert.equal(await current(),sku(550));await pressed(mode(runner,'auto'));
  await tab('review').tap();
  const [file]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await file.setFiles({name:download.suggestedFilename(),mimeType:'application/json',buffer});
  await studio.getByText('Design opened.',{exact:true}).waitFor();
  await tab('hardware').tap();await bay.tap();await pressed(mode(runner,'manual'));assert.equal(await current(),'none');
  await mode(runner,'auto').tap();assert.equal(await current(),sku(550));await pressed(mode(runner,'auto'));
});
test('touch hardware view identifies frame hinges and keeps a neighbouring wood leaf fitted',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const {defaultWardrobe}=await import('../modules/cad/bedroom-wardrobe.mjs');
  const {serializeWardrobeDesign}=await import('../modules/cad/bedroom-design-file.mjs');
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=k=>studio.locator('[data-wardrobe-tab='+k+']');
  const spec={...defaultWardrobe(),width:1100,height:1780,bays:[{weight:1,shelves:1,drawers:0,doors:2,rail:false,leafMaterials:['smoked-glass','wood'],fittingModes:{hinge:'auto'}}]};
  await tab('review').tap();
  const [load]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await load.setFiles({name:'framed.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(serializeWardrobeDesign(spec))});
  await tab('hardware').tap();
  const frame=studio.locator('[data-wardrobe-fitting-option=blum-clip-95-frame]');
  await frame.waitFor();
  assert.equal(await frame.getAttribute('aria-pressed'),'true');
  for(const code of ['71B950A','71B3590','174H7100E']){
    await studio.locator('.cad-wardrobe-list bdi').filter({hasText:code}).first().waitFor();
  }
  assert.ok(await studio.locator('[data-cad-action=wardrobeHardwareCnc]').isEnabled());
});

test('touch buyer swaps the fixed oval rail for the documented STARAX lift and back',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const {defaultWardrobe}=await import('../modules/cad/bedroom-wardrobe.mjs');
  const {serializeWardrobeDesign}=await import('../modules/cad/bedroom-design-file.mjs');
  const {staraxLift}=await import('../modules/cad/bedroom-starax-lift.mjs');
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=key=>studio.locator('[data-wardrobe-tab='+key+']');
  const spec={...defaultWardrobe(),width:1000,height:2200,depth:600,bays:[{weight:1,shelves:1,drawers:0,doors:0,rail:true}]};
  await tab('review').tap();
  const [load]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await load.setFiles({name:'open-bay.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(serializeWardrobeDesign(spec))});
  await tab('hardware').tap();
  const fixed=studio.locator('[data-wardrobe-rod-type=fixed]'),lift=studio.locator('[data-wardrobe-rod-type=starax-6014-g]');
  const source=studio.locator('a[href="'+staraxLift.retailer+'"]').first();
  assert.equal(await fixed.getAttribute('aria-pressed'),'true');
  assert.equal(await source.isVisible(),false);
  assert.ok(await lift.isEnabled());
  await lift.tap();
  assert.equal(await lift.getAttribute('aria-pressed'),'true');
  await source.waitFor();
  assert.match(await source.innerText(),/S-6014-G/);
  await waitForWardrobeFittingMeshes(page,{present:['starax-lift']});
  await fixed.tap();assert.equal(await fixed.getAttribute('aria-pressed'),'true');
  assert.equal(await source.isVisible(),false);
  await waitForWardrobeFittingMeshes(page,{present:['mesan-rail-sockets'],absent:['starax-lift']});
});

test('touch buyer inspects the original plastic sleeve and equips an open bay with AYDER pins and pegged sockets',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const {defaultWardrobe}=await import('../modules/cad/bedroom-wardrobe.mjs');
  const {serializeWardrobeDesign}=await import('../modules/cad/bedroom-design-file.mjs');
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=key=>studio.locator('[data-wardrobe-tab='+key+']');
  const spec={...defaultWardrobe(),width:800,height:2200,depth:600,joinery:'zikon-808',
    bays:[{weight:1,shelves:1,drawers:0,doors:0,rail:true}]};
  await tab('review').tap();
  const [load]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await load.setFiles({name:'assembly.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(serializeWardrobeDesign(spec))});
  await tab('hardware').tap();
  await studio.locator('[data-wardrobe-shelf-policy=movable]').tap();
  await chooseWardrobeFitting(studio,'shelf','ayder-a1810-white');
  const socket=studio.locator('[data-wardrobe-rail-socket=hafele-803-05-640]');
  await socket.tap();assert.equal(await socket.getAttribute('aria-pressed'),'true');
  await waitForWardrobeFittingMeshes(page,{present:['ayder-shelf-pins','zikon-insert','hafele-pinned-rail-sockets'],
    absent:['mesan-shelf-pins','mesan-rail-sockets']});
  await activateWardrobeTool(studio,'[data-wardrobe-tool=fittings]');
  const focus=studio.locator('[data-wardrobe-fitting-focus=sleeve]');
  await focus.tap();
  const viewer=studio.locator('model-viewer[data-wardrobe-renderer][data-state=ready][data-fitting-detail=sleeve]');
  await viewer.waitFor({timeout:45000});
  const sleeve=await viewer.evaluate(async el=>{
    const bytes=await (await fetch(el.src)).arrayBuffer();
    const glb=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,new DataView(bytes).getUint32(12,true))));
    const component=glb.meshes.flatMap(mesh=>mesh.primitives).find(p=>p.extras?.component==='ZIKON-808-INSERT');
    return {props:component.extras,metal:glb.materials[component.material].pbrMetallicRoughness.metallicFactor};
  });
  assert.equal(sleeve.props.partNumber,3);assert.equal(sleeve.props.diameterMm,7.8);assert.equal(sleeve.props.lengthMm,10);
  assert.equal(sleeve.metal,0);
  const pinFocus=studio.locator('[data-wardrobe-fitting-focus=shelfPin]');
  await pinFocus.tap();assert.equal(await pinFocus.getAttribute('aria-pressed'),'true');
  await studio.locator('model-viewer[data-wardrobe-renderer][data-state=ready][data-fitting-detail=shelfPin]').waitFor({timeout:45000});
  await waitForWardrobeFittingMeshes(page,{present:['ayder-shelf-pins'],absent:['mesan-shelf-pins']});
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'wardrobe-ayder-shelf-pin-touch-390-ar.png')});
  const socketFocus=studio.locator('[data-wardrobe-fitting-focus=railSocket]');
  await socketFocus.tap();assert.equal(await socketFocus.getAttribute('aria-pressed'),'true');
  await studio.locator('model-viewer[data-wardrobe-renderer][data-state=ready][data-fitting-detail=railSocket]').waitFor({timeout:45000});
  assert.equal(await studio.locator('.cad-wardrobe-fitting-caption bdi').innerText(),'Häfele 803.05.640');
  if(process.env.CAD_HOME_CAPTURE)await page.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'wardrobe-pegged-socket-touch-390-ar.png')});
  await tab('review').tap();
  const [download]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const files=unzipSync(await require('node:fs/promises').readFile(await download.path()));
  const list=strFromU8(files['Shopping-list.csv']),saved=JSON.parse(strFromU8(files['Wardrobe.markwardrobe.json'])).spec;
  assert.match(list,/A1810,,4,/);assert.match(list,/803\.05\.640,bay-1-rail,2,/);
  assert.equal(saved.bays[0].hardware.shelfSupport,'ayder-a1810-white');
  assert.equal(saved.bays[0].railSocket,'hafele-803-05-640');
});

test('wardrobe assembly order opens on touch and stays in step with the selected fittings',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-tab=hardware]').tap();
  const order=studio.locator('[data-wardrobe-assembly-order]'),steps=order.locator('[data-wardrobe-assembly-step]');
  assert.equal(await steps.count(),0);
  await order.locator('summary').tap();
  await steps.first().waitFor();
  assert.match(await steps.first().innerText(),/[\u0600-\u06ff]/);
  const rail=order.locator('[data-wardrobe-assembly-step=rail]');
  assert.match(await rail.innerText(),/105-51-04/);
  await studio.locator('[data-wardrobe-rail-socket=hafele-803-05-640]').tap();
  assert.match(await rail.innerText(),/803\.05\.640/);
  const {defaultWardrobe}=await import('../modules/cad/bedroom-wardrobe.mjs');
  const {serializeWardrobeDesign}=await import('../modules/cad/bedroom-design-file.mjs');
  const empty={...defaultWardrobe(),back:false,bays:[{weight:1,shelves:0,drawers:0,doors:0,rail:false}]};
  const review=studio.locator('[data-wardrobe-tab=review]');
  await review.tap();
  const [load]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await load.setFiles({name:'empty.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(serializeWardrobeDesign(empty))});
  await studio.locator('[data-wardrobe-tab=hardware]').tap();
  assert.deepEqual(await steps.evaluateAll(items=>items.map(item=>item.dataset.wardrobeAssemblyStep)),['body','square']);
  const uiLines=await steps.evaluateAll(items=>items.flatMap((item,i)=>[(i+1)+'. '+item.querySelector('strong').textContent,item.querySelector('p').textContent]));
  await order.locator('summary').tap();
  assert.equal(await steps.first().isVisible(),false);
  await review.tap();
  const [download]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const files=unzipSync(await require('node:fs/promises').readFile(await download.path()));
  assert.deepEqual(strFromU8(files['Assembly-order.txt']).split(/\r?\n/).filter(Boolean),uiLines);
});

test('mobile orbit, two-axis pan, pinch and tapping actual wardrobe hardware reuse the mounted scene',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const {defaultWardrobe}=await import('../modules/cad/bedroom-wardrobe.mjs');
  const {serializeWardrobeDesign}=await import('../modules/cad/bedroom-design-file.mjs');
  const spec=defaultWardrobe();
  spec.fittingModes={joinery:'auto'};spec.shelfConstruction='auto';spec.joinery='zikon-808';
  spec.bays[0]={...spec.bays[0],doors:1,shelves:4,drawers:0,rail:false};
  spec.bays[1]={...spec.bays[1],doors:0,shelves:1,drawers:2,rail:false};
  spec.bays[2]={...spec.bays[2],doors:0,shelves:0,drawers:0,rail:true};
  await studio.locator('[data-wardrobe-tab=review]').tap();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await chooser.setFiles({name:'hardware.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(serializeWardrobeDesign(spec))});
  const tools=studio.locator('[data-wardrobe-tab=hardware]');await tools.tap();
  await waitForWardrobeFittingMeshes(page,{present:['display-pull','zikon-insert','mesan-shelf-pins']});
  const selector='model-viewer[data-wardrobe-renderer][data-state=ready]',viewer=studio.locator(selector);
  const original=await viewer.elementHandle(),src=await viewer.getAttribute('src'),doors=await studio.getAttribute('data-wardrobe-open-bays');
  const camera=()=>viewer.evaluate(async v=>{
    v.jumpCameraToGoal();await new Promise(requestAnimationFrame);
    const {theta,phi,radius}=v.getCameraOrbit(),{x,y,z}=v.getCameraTarget();return {theta,phi,radius,x,y,z,fov:v.getFieldOfView()};
  });
  const rect=await viewer.boundingBox(),cx=Math.round(rect.x+rect.width*.54),cy=Math.round(rect.y+rect.height*.55);
  const chromium=page.context().browser().browserType().name()==='chromium';
  const cdp=chromium?await page.context().newCDPSession(page):null;
  async function gesture(paths,expectedDoors=doors){
    if(cdp){
      const send=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],i)=>({id:i+1,x,y,radiusX:5,radiusY:5,force:1}))});
      await send('touchStart',paths.map(p=>p[0]));
      for(let i=1;i<=8;i++){
        await send('touchMove',paths.map(([[x,y],[u,v]])=>[x+(u-x)*i/8,y+(v-y)*i/8]));await page.waitForTimeout(18);
      }
      await send('touchEnd',[]);
    }else{
      // Playwright WebKit exposes tap, but no OS-level multi-touch injection.
      // Exercise the same viewer pointer pipeline through its public simulation.
      await viewer.evaluate(async(v,paths)=>{
        const r=v.getBoundingClientRect();
        const axis=(a,b)=>({initialValue:a,keyframes:[{frames:1,value:b}]});
        const ready=new Promise(ok=>v.addEventListener('interact-stopped',ok,{once:true}));
        v.interact(220,...paths.map(([[x,y],[u,w]])=>({x:axis((x-r.x)/r.width,(u-r.x)/r.width),y:axis((y-r.y)/r.height,(w-r.y)/r.height)})));
        await ready;
      },paths);
    }
    await page.waitForTimeout(150);
    assert.equal(await studio.getAttribute('data-wardrobe-open-bays'),expectedDoors);
  }
  const initial=await camera();
  await gesture([[[cx-25,cy],[cx+35,cy+4]]]);
  assert.ok(Math.abs((await camera()).theta-initial.theta)>.05);
  for(const [dx,dy] of [[28,0],[0,28]]){
    const start=await camera();
    await gesture([[[cx-22,cy],[cx-22+dx,cy+dy]],[[cx+22,cy],[cx+22+dx,cy+dy]]]);
    const after=await camera();assert.ok(Math.hypot(after.x-start.x,after.y-start.y,after.z-start.z)>.002,'two fingers pan on either axis');
  }
  const pre=await camera();await gesture([[[cx-18,cy],[cx-42,cy]],[[cx+18,cy],[cx+42,cy]]]);
  const post=await camera();assert.ok(Math.abs(pre.fov-post.fov)>.02||Math.abs(pre.radius-post.radius)>.005,'pinch changes actual lens');
  // Return to the original front camera and independently raycast the visible handle.
  const hit=await viewer.evaluate(async(v,c)=>{
    v.cameraOrbit=c.theta+'rad '+c.phi+'rad '+c.radius+'m';v.fieldOfView=c.fov+'deg';v.cameraTarget=[c.x,c.y,c.z].map(n=>n+'m').join(' ');
    await v.updateComplete;v.jumpCameraToGoal();await new Promise(requestAnimationFrame);
    const b=await(await fetch(v.src)).arrayBuffer(),g=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,new DataView(b).getUint32(12,true))));
    const r=v.getBoundingClientRect();
    for(const step of [10,3])for(let y=Math.ceil(r.y+54);y<r.bottom-42;y+=step)for(let x=Math.ceil(r.x+12);x<r.right-55;x+=step){
      if(document.elementFromPoint(x,y)!==v)continue;
      const surface=v.surfaceFromPoint(x,y);if(!surface)continue;
      const [mesh,primitive]=surface.split(' ').map(Number);
      if(g.meshes[mesh]?.primitives[primitive]?.extras?.accessory!=='display-pull')continue;
      const p=v.positionAndNormalFromPoint(x,y).position;return {x,y,point:[p.x,p.y,p.z]};
    }
  },initial);
  assert.ok(hit,'a real visible handle in the image');
  await page.touchscreen.tap(hit.x,hit.y);
  await studio.locator(selector+'[data-fitting-detail=surface][data-fitting-accessory=display-pull]').waitFor();
  const focus=await camera();assert.ok(Math.hypot(focus.x-hit.point[0],focus.y-hit.point[1],focus.z-hit.point[2])<.003,'target is the point touched in viewer coordinates');
  assert.equal(await viewer.evaluate((v,prior)=>v===prior,original),true);assert.equal(await viewer.getAttribute('src'),src);
  assert.equal(await studio.getAttribute('data-wardrobe-open-bays'),doors);
  await studio.locator('[data-wardrobe-fitting-back]').tap();
  await studio.locator('[data-wardrobe-fitting-back]').waitFor({state:'hidden'});

  // A fitting close-up belongs to its inspection. Subsequent shelf edits must inherit the user's new orbit.
  await activateWardrobeTool(studio,'[data-wardrobe-tool=fittings]');
  await studio.locator('[data-wardrobe-fitting-focus=sleeve]').tap();
  await studio.locator(selector+'[data-fitting-detail=sleeve]').waitFor();
  await studio.locator('[data-wardrobe-tab=layout]').tap();
  await studio.locator('[data-wardrobe-fitting-back]').waitFor({state:'hidden'});
  await page.waitForFunction(selector=>{
    const v=document.querySelector(selector);
    return v?.loaded&&!v.dataset.fittingDetail&&v.parentElement.getAttribute('aria-busy')==='false';
  },selector);
  const layoutDoors=await studio.getAttribute('data-wardrobe-open-bays'),startOrbit=await camera();
  const area=await viewer.boundingBox(),x=area.x+area.width*.43,y=area.y+area.height*.48;
  await gesture([[[x,y],[x+64,y+5]]],layoutDoors);
  const editPose=await camera(),beforeSrc=await viewer.getAttribute('src');
  assert.ok(Math.abs(editPose.theta-startOrbit.theta)>.05,'shelf editing uses a fresh user-selected orbit');
  const adjust=studio.locator('[data-wardrobe-adjust=shelves]');
  const up=adjust.locator('[data-wardrobe-adjust-step="1"]'),down=adjust.locator('[data-wardrobe-adjust-step="-1"]');
  const initialCount=Number(await adjust.locator('select').inputValue());
  for(const control of [up,up,down,up])await control.tap();
  assert.equal(Number(await adjust.locator('select').inputValue()),initialCount+2);
  await studio.locator('[data-wardrobe-tab=dimensions]').tap();
  await waitForWardrobeFittingMeshes(page,{present:['mesan-shelf-pins'],previousSrc:beforeSrc});
  await page.waitForFunction(selector=>document.querySelector(selector)?.parentElement.getAttribute('aria-busy')==='false',selector);
  // Allow deferred camera goals to settle before checking; a first-frame-only check misses a snap back.
  const finalPose=await camera();
  assert.ok(Math.abs(finalPose.theta-editPose.theta)<.003,'the settled rebuilt GLB keeps the last edited angle');
  assert.equal(await viewer.getAttribute('data-fitting-detail'),null);
  if(cdp)await cdp.detach();
});

test('touch selects the open rear rebate, edits its dimensions and reopens the saved wardrobe',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),dimensions=studio.locator('[data-wardrobe-tab=dimensions]');
  const mode=key=>studio.locator('[data-wardrobe-back-mode='+key+']');
  const size=key=>studio.locator('[data-wardrobe-back-dimension='+key+']');
  const change=async(key,value)=>{const input=size(key);await input.fill(String(value));await input.blur();};
  const back=studio.locator('[data-wardrobe-field=back]'),review=studio.locator('[data-wardrobe-tab=review]');
  const {defaultWardrobe}=await import('../modules/cad/bedroom-wardrobe.mjs');
  const {serializeWardrobeDesign}=await import('../modules/cad/bedroom-design-file.mjs');
  const legacy=defaultWardrobe();delete legacy.backPanel;delete legacy.backThicknessMm;
  await review.tap();
  const [legacyPicker]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await legacyPicker.setFiles({name:'legacy-surface.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(serializeWardrobeDesign(legacy,'Legacy'))});
  await studio.getByText('تم فتح تصميم الخزانة.',{exact:true}).waitFor();
  await dimensions.tap();
  assert.equal(await mode('surface').getAttribute('aria-pressed'),'true');
  await mode('rebate').tap();
  assert.equal(await size('overlapMm').inputValue(),'10');assert.equal(await size('recessMm').inputValue(),'5');
  const hint=mode('rebate').locator('xpath=ancestor::section[1]').getByRole('status');
  assert.match(await hint.innerText(),/تراجع وجه الظهر عن الحافة (?:٠٫٥|0[.,]5) مم.*دخول الظهر في الجنب (?:١٠|10) مم/);
  await change('overlapMm',18);assert.equal(await size('overlapMm').inputValue(),'10');
  await change('overlapMm',8);await change('recessMm',5.5);
  await review.tap();
  const [save]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-wardrobe-file=save]').tap()]);
  const bytes=await require('node:fs/promises').readFile(await save.path());
  assert.deepEqual(JSON.parse(bytes).spec.backPanel,{type:'melamine-rebate-4.5',recessMm:5.5,overlapMm:8,splitMode:'auto'});
  await dimensions.tap();await back.tap();assert.equal(await mode('rebate').isVisible(),false);
  await back.tap();assert.equal(await mode('rebate').getAttribute('aria-pressed'),'true');
  await review.tap();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await chooser.setFiles({name:'rebated.markwardrobe.json',mimeType:'application/json',buffer:bytes});
  await dimensions.tap();
  assert.equal(await mode('rebate').getAttribute('aria-pressed'),'true');
  assert.equal(await size('overlapMm').inputValue(),'8');assert.equal(await size('recessMm').inputValue(),'5.5');
  await studio.locator('[data-wardrobe-tab=hardware]').tap();
  const order=studio.locator('[data-wardrobe-assembly-order]');await order.locator('summary').tap();
  assert.match(await order.locator('[data-wardrobe-assembly-step=square]').innerText(),/5\.5 مم.*8 مم/);
});

test('touch buyer configures a closed back groove and reopens its exact shop settings',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=id=>studio.locator('[data-wardrobe-tab='+id+']');
  const mode=id=>studio.locator('[data-wardrobe-back-mode='+id+']'),field=id=>studio.locator('[data-wardrobe-back-dimension='+id+']');
  const change=async(key,n)=>{const input=field(key);await input.fill(String(n));await input.blur();};
  await tab('dimensions').tap();await mode('groove').tap();
  assert.equal(await mode('groove').getAttribute('aria-pressed'),'true');assert.equal(await field('recessMm').isVisible(),false);
  for(const [key,value] of [['grooveWidthMm',5],['grooveDepthMm',10],['rearLandMm',10]])assert.equal(await field(key).inputValue(),String(value));
  await change('grooveWidthMm',3);assert.equal(await field('grooveWidthMm').inputValue(),'5');
  await change('rearLandMm',12);await change('grooveDepthMm',9.5);
  await tab('hardware').tap();
  const order=studio.locator('[data-wardrobe-assembly-order]');await order.locator('summary').tap();
  assert.match(await order.locator('[data-wardrobe-assembly-step=body]').innerText(),/قبل إغلاق الهيكل.*5 مم.*9.5 مم.*12 مم/);
  await tab('review').tap();
  const [download]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const files=unzipSync(await require('node:fs/promises').readFile(await download.path()));
  const packet=JSON.parse(strFromU8(files['Rear-groove.json']));
  assert.deepEqual([packet.sheetThicknessMm,packet.grooveWidthMm,packet.depthIntoFaceMm,packet.intactRearLandMm,packet.installedBackSetbackMm],[4.5,5,9.5,12,12.5]);
  assert.equal(files['Rear-rebate.json'],undefined);assert.match(strFromU8(files['Assembly-order.txt']),/قبل إغلاق الهيكل/);
  await tab('dimensions').tap();await mode('rebate').tap();assert.equal(await field('rearLandMm').isVisible(),false);
  assert.equal(await field('recessMm').inputValue(),'5');await mode('surface').tap();
  await tab('review').tap();
  const [load]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await load.setFiles({name:'grooved.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(files['Wardrobe.markwardrobe.json'])});
  await tab('dimensions').tap();assert.equal(await mode('groove').getAttribute('aria-pressed'),'true');
  assert.equal(await field('rearLandMm').inputValue(),'12');assert.equal(await field('grooveDepthMm').inputValue(),'9.5');
});


test('buyer selects supported external back sheets by touch and exports matching blanks',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=key=>studio.locator('[data-wardrobe-tab='+key+']');
  const split=key=>studio.locator('[data-wardrobe-back-split='+key+']'),count=studio.locator('[data-wardrobe-back-sheets]');
  const summary=studio.locator('[data-wardrobe-back-summary]');
  await tab('dimensions').tap();
  await studio.locator('[data-wardrobe-back-mode=rebate]').tap();
  assert.equal(await split('auto').getAttribute('aria-pressed'),'true');
  assert.match(await summary.innerText(),/الألواح المركّبة/);
  await tab('hardware').tap();await activateWardrobeTool(studio,'[data-wardrobe-tool=fittings]');
  const rearFocus=studio.locator('[data-wardrobe-fitting-focus=rearScrew]');
  await rearFocus.tap();await studio.locator('model-viewer[data-state=ready][data-fitting-detail=rearScrew]').waitFor({timeout:45000});
  assert.equal(await studio.locator('.cad-wardrobe-fitting-caption bdi').innerText(),'MESAN 110-42-25');
  await waitForWardrobeFittingMeshes(page,{present:['rear-seam-screws']});
  await tab('dimensions').tap();
  await split('single').tap();assert.equal(await split('single').getAttribute('aria-pressed'),'true');
  await split('manual').tap();assert.equal(await count.isVisible(),true);
  assert.ok(await count.locator('option').count()>=2);await count.selectOption('2');
  const displayed=await summary.innerText();
  await tab('review').tap();
  const download=async locator=>{
    const [result]=await Promise.all([page.waitForEvent('download'),locator.tap()]);
    return require('node:fs/promises').readFile(await result.path());
  };
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const zip=unzipSync(await download(studio.locator('[data-cad-action=wardrobePack]')));
  const plan=JSON.parse(strFromU8(zip['Rear-rebate.json'])),design=JSON.parse(strFromU8(zip['Wardrobe.markwardrobe.json']));
  assert.equal(plan.splitMode,'manual');assert.equal(plan.sheetCount,2);
  assert.deepEqual(plan.blanks.map(p=>p.partId),['back-1','back-2']);
  assert.equal(plan.blanks[0].supportSpan.rightSupportId,plan.blanks[1].supportSpan.leftSupportId);
  assert.equal(plan.blanks[1].supportSpan.leftMm-plan.blanks[0].supportSpan.rightMm,1);
  assert.deepEqual(plan.seamGaps,[{leftPartId:'back-1',rightPartId:'back-2',supportId:plan.blanks[1].supportSpan.leftSupportId,clearanceMm:1}]);
  assert.match(displayed,/الفراغ بين الألواح (?:١|1) مم/);
  assert.ok(plan.blanks.every(p=>p.widthMm>0&&p.heightMm>0&&p.thicknessMm===4.5));
  const dimensions=await page.evaluate(blanks=>{
    const fmt=new Intl.NumberFormat('ar',{maximumFractionDigits:3});
    return blanks.map(blank=>fmt.format(blank.widthMm)+' × '+fmt.format(blank.heightMm)).join(' / ');
  },plan.blanks);
  assert.ok(displayed.includes(dimensions),JSON.stringify({displayed,dimensions}));
  const cards=strFromU8(zip['Workshop-cards.html']);
  for(const p of plan.blanks)assert.ok(cards.includes('<bdi>'+p.partId+'</bdi>'));
  await tab('dimensions').tap();await split('auto').tap();
  const restore=async data=>{
    await tab('review').tap();
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
    await chooser.setFiles({name:'back.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
    await tab('dimensions').tap();
  };
  await restore(design);assert.equal(await count.inputValue(),'2');assert.equal(await split('manual').getAttribute('aria-pressed'),'true');
  delete design.spec.backPanel.splitMode;delete design.spec.backPanel.segmentCount;
  await restore(design);assert.equal(await split('single').getAttribute('aria-pressed'),'true');
  assert.equal(await count.isVisible(),false);
});


test('buyer selects the illustrated SYM shelf pin by touch and sees the same part in 3D and workshop files',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  const {defaultWardrobe}=await import('../modules/cad/bedroom-wardrobe.mjs');
  const {serializeWardrobeDesign}=await import('../modules/cad/bedroom-design-file.mjs');
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const spec={...defaultWardrobe(),width:800,height:2000,depth:600,bays:[{weight:1,shelves:1,drawers:0,doors:0,rail:false}]};
  await enterWardrobe(page);const studio=page.locator('[data-wardrobe-studio]'),tab=id=>studio.locator('[data-wardrobe-tab='+id+']');
  await tab('review').tap();
  const [load]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await load.setFiles({name:'shelf.markwardrobe.json',mimeType:'application/json',buffer:Buffer.from(serializeWardrobeDesign(spec))});
  await tab('hardware').tap();await studio.locator('[data-wardrobe-shelf-policy=movable]').tap();
  await chooseWardrobeFitting(studio,'shelf','sym-white-headed-pin');
  const card=studio.locator('[data-wardrobe-fitting-option=sym-white-headed-pin]');assert.ok(await card.locator('svg').count());
  await waitForWardrobeFittingMeshes(page,{present:['sym-shelf-pin-caps','sym-shelf-pin-stems'],absent:['ayder-shelf-pins','mesan-shelf-pins']});
  await activateWardrobeTool(studio,'[data-wardrobe-tool=fittings]');await studio.locator('[data-wardrobe-fitting-focus=shelfPin]').tap();
  await studio.locator('model-viewer[data-state=ready][data-fitting-detail=shelfPin]').waitFor({timeout:45000});
  assert.match(await studio.locator('.cad-wardrobe-fitting-caption bdi').innerText(),/SYM\.RAF\.PIM\.MET\.BYZ/);
  await tab('review').tap();
  const [file]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const zip=unzipSync(await require('node:fs/promises').readFile(await file.path()));
  assert.equal(JSON.parse(strFromU8(zip['Wardrobe.markwardrobe.json'])).spec.bays[0].hardware.shelfSupport,'sym-white-headed-pin');
  assert.match(strFromU8(zip['Shopping-list.csv']),/SYM\.RAF\.PIM\.MET\.BYZ,,4,/);
});


test('workshop production cards open real cut plans, CAM files and a touch factory tour',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-tab=review]').tap();
  const area=studio.getByRole('region',{name:'خط الإنتاج'}),card=key=>area.locator('[data-wardrobe-production='+key+']');
  await area.locator('.cad-wardrobe-parts-details > summary').tap();
  await area.locator('[data-wardrobe-cut-part]').first().waitFor();
  const read=async trigger=>{
    const [file]=await Promise.all([page.waitForEvent('download'),trigger.tap()]);
    return {data:await require('node:fs/promises').readFile(await file.path()),name:file.suggestedFilename()};
  };
  const saw=await read(card('saw')),pack=await read(card('zip'));
  assert.match(saw.name,/-Ebatlama\.csv$/);
  assert.deepEqual([...saw.data.subarray(0,3)],[239,187,191]);
  assert.match(saw.data.toString('utf8'),/Parça ID/);
  const {unzipSync}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const archive=unzipSync(pack.data);assert.deepEqual(Buffer.from(archive['Uretim/Ebatlama.csv']),saw.data);
  assert.ok(archive['Uretim/CNC-isleri.csv']);assert.ok(archive['CNC-Panels/base-front.dxf']);
  await card('tour').tap();
  const tour=page.locator('dialog[data-wardrobe-factory][open]');
  assert.equal(await tour.locator('[data-factory-previous]').isDisabled(),true);
  await tour.locator('[data-factory-next]').tap();
  assert.equal(await tour.locator('[data-factory-station=saw]').getAttribute('aria-pressed'),'true');
  assert.match(await tour.locator('.wf-factory-jobs').innerText(),/Turanlar T-PE/);
  await tour.locator('[data-factory-station=assembly]').tap();
  await tour.locator('.wf-factory-supplies summary').tap();
  assert.ok(await tour.locator('.wf-factory-supplies li').count()>1);
  await tour.locator('[data-factory-station=router]').tap();
  await tour.locator('[data-factory-close]').tap();
  assert.ok(await card('tour').evaluate(button=>document.activeElement===button));
  await card('layout').tap();await page.locator('dialog.cad-sheet-dialog[open]').waitFor();
});

test('back colours stay independent on touch with a white default and verified Turkish supplier links',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=key=>studio.locator('[data-wardrobe-tab='+key+']');
  const group=studio.locator('[data-wardrobe-back-finish]'),chip=key=>group.locator('[data-wardrobe-swatch="'+key+'"]');
  const colour=async key=>{
    await page.waitForFunction(async key=>{
      const view=document.querySelector('model-viewer[data-wardrobe-renderer][data-state=ready]');
      if(!view?.loaded)return false;
      try{
        const src=view.src,bytes=await (await fetch(src)).arrayBuffer();
        const glb=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,new DataView(bytes).getUint32(12,true))));
        const backs=glb.meshes.filter(m=>/^لوح خلفي [123]$/.test(m.name));
        return view.src===src&&backs.length===3&&backs.every(m=>glb.materials[m.primitives[0].material].name===key);
      }catch{return false;}
    },key,{timeout:45000});
  };
  await tab('finishes').tap();
  assert.equal(await chip('melamine-white').getAttribute('aria-pressed'),'true');await colour('melamine-white');
  const suppliers=group.locator('[data-wardrobe-supplier]'),source=group.getByRole('link');
  const inside=studio.locator('[data-wardrobe-field=interiorFinish]'),outside=studio.locator('[data-wardrobe-field=exteriorFinish]');
  const original=[await inside.inputValue(),await outside.inputValue()];
  for(const [supplier,code,host] of [['starwood','back-starwood-antrasit-gri','starwood.com.tr'],['starwood','back-starwood-beyaz','starwood.com.tr'],
    ['yildiz','back-yildiz-sedef-krem','yildizentegre.com'],['yildiz','back-yildiz-avanos-ceviz','yildizentegre.com']]){
    await suppliers.selectOption(supplier);await chip(code).tap();assert.equal(await chip(code).getAttribute('aria-pressed'),'true');
    assert.ok(new URL(await source.getAttribute('href')).hostname.endsWith(host));
  }
  await colour('back-yildiz-avanos-ceviz');assert.deepEqual([await inside.inputValue(),await outside.inputValue()],original);
  await tab('dimensions').tap();const back=studio.locator('[data-wardrobe-field=back]');await back.tap();
  await tab('finishes').tap();assert.equal(await group.isVisible(),false);
  await tab('dimensions').tap();await back.tap();await tab('finishes').tap();
  assert.equal(await chip('back-yildiz-avanos-ceviz').getAttribute('aria-pressed'),'true');
  await tab('review').tap();
  const [save]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-wardrobe-file=save]').tap()]);
  const bytes=await require('node:fs/promises').readFile(await save.path());assert.equal(JSON.parse(bytes).spec.backFinish,'back-yildiz-avanos-ceviz');
  await tab('finishes').tap();await suppliers.selectOption('mark');await chip('melamine-white').tap();await colour('melamine-white');
  await tab('review').tap();const [picker]=await Promise.all([page.waitForEvent('filechooser'),studio.locator('[data-wardrobe-file=open]').tap()]);
  await picker.setFiles({name:'back-colour.markwardrobe.json',mimeType:'application/json',buffer:bytes});
  await tab('finishes').tap();assert.equal(await chip('back-yildiz-avanos-ceviz').getAttribute('aria-pressed'),'true');await colour('back-yildiz-avanos-ceviz');
});


test('touch buyer changes rear stock to 8 mm while preserving face inset and custom groove clearance',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=key=>studio.locator('[data-wardrobe-tab='+key+']');
  const stock=mm=>studio.locator('[data-wardrobe-back-thickness="'+mm+'"]'),mode=key=>studio.locator('[data-wardrobe-back-mode='+key+']');
  const field=key=>studio.locator('[data-wardrobe-back-dimension='+key+']');
  await tab('dimensions').tap();assert.equal(await stock(4.5).getAttribute('aria-pressed'),'true');
  assert.equal(await mode('rebate').getAttribute('aria-pressed'),'true');
  await mode('rebate').tap();await stock(8).tap();assert.equal(await stock(8).getAttribute('aria-pressed'),'true');
  assert.equal(await field('recessMm').inputValue(),'8.5');assert.equal(await stock(6).isVisible(),false);
  const status=mode('rebate').locator('xpath=ancestor::section[1]').getByRole('status');
  assert.match(await status.innerText(),/تراجع وجه الظهر عن الحافة (?:٠٫٥|0[.,]5) مم/);
  await tab('review').tap();
  const [file]=await Promise.all([page.waitForEvent('download'),studio.locator('[data-cad-action=wardrobePack]').tap()]);
  const {unzipSync,strFromU8}=await import('../vendor/fflate/0.8.4/browser.mjs');
  const zip=unzipSync(await require('node:fs/promises').readFile(await file.path()));
  const panel=JSON.parse(strFromU8(zip['Rear-rebate.json'])),saved=JSON.parse(strFromU8(zip['Wardrobe.markwardrobe.json']));
  assert.equal(panel.sheetThicknessMm,8);assert.equal(panel.installedBackSetbackMm,.5);assert.equal(saved.spec.backThicknessMm,8);
  assert.ok(panel.blanks.length&&panel.blanks.every(b=>b.thicknessMm===8));
  await tab('dimensions').tap();await mode('groove').tap();assert.equal(await field('grooveWidthMm').inputValue(),'8.5');
  await stock(4.5).tap();await field('grooveWidthMm').fill('6');await field('grooveWidthMm').blur();
  await stock(8).tap();assert.equal(await stock(4.5).getAttribute('aria-pressed'),'true');
  await field('grooveWidthMm').fill('5.25');await field('grooveWidthMm').blur();
  await stock(8).tap();assert.equal(await field('grooveWidthMm').inputValue(),'8.75');
  await mode('surface').tap();assert.equal(await stock(8).getAttribute('aria-pressed'),'true');
  await stock(6).tap();assert.equal(await stock(6).getAttribute('aria-pressed'),'true');
});

test('a cabinet opened from the gallery has a closed middle leaf until the buyer opens it by touch',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  const viewer=studio.locator('model-viewer[data-wardrobe-renderer][data-state=ready]');
  await viewer.waitFor({timeout:45000});
  const expectMiddleLeaf=async(open)=>{
    assert.equal(await studio.getAttribute('data-wardrobe-open-bays'),open?'1':'');
    // Check the pose actually rendered in the GLB, including after the transition.
    await page.waitForFunction(expected=>{
      const v=document.querySelector('model-viewer[data-wardrobe-renderer][data-state=ready]');
      if(!v?.loaded)return false;
      const scene=v[Object.getOwnPropertySymbols(v).find(key=>key.description==='scene')];
      const hinge=scene.getObjectByName('bay-2-door-1-hinge');
      if(!hinge)return false;
      const angle=2*Math.acos(Math.min(1,Math.abs(hinge.quaternion.w)));
      return expected?angle>1.4:angle<.01;
    },open,{timeout:15000});
  };
  await expectMiddleLeaf(false);
  await studio.locator('[data-wardrobe-tab=doors]').tap();
  await studio.locator('[data-wardrobe-bay="1"]').tap();
  const toggle=studio.locator('[data-wardrobe-preview-door]');
  await toggle.tap();await expectMiddleLeaf(true);
  await toggle.tap();await expectMiddleLeaf(false);
});

test('sofa phone Back keeps the editor, gallery and shape chooser in CAD without a legacy landing page',async t=>{
  const {page,route}=await openFullArabicWardrobeApp(t,{stayAtHome:true});
  const back=()=>page.evaluate(()=>history.back());
  const card=route.locator('.cad-category-card[data-cad-category=sofa]');
  const section=route.locator('.cad-category-page[data-cad-category=sofa]');
  const shapes=section.locator('.ss-shapes [data-sofa-browse=all]');
  const design=section.locator('.ss-card [data-sofa-action=design]').first();
  const legacy=section.locator('.cad-category-hero,[data-sofa-mode],[data-cad-action=sofaStudio]');
  await card.tap();await shapes.waitFor();
  assert.equal(await legacy.count(),0);
  await shapes.tap();await design.tap();await section.locator('.ss-stage').waitFor();
  const command=id=>section.locator('[data-sofa-action="'+id+'"]').first();
  await command('frame').tap();
  await command('mount-EYS.1390').tap();await command('mount-EYS.3510').tap();
  assert.equal(await command('mount-EYS.3510').getAttribute('aria-pressed'),'true');
  await command('mount-holes').tap();
  const detail=section.locator('.ss-plate');
  assert.equal(await detail.locator('.ss-plate-view svg circle').count(),5);
  assert.match(await detail.textContent(),/25 mm/);
  await back();await detail.waitFor({state:'detached'});
  assert.equal(await command('mount-EYS.3510').getAttribute('aria-pressed'),'true');
  await command('undo').tap();
  assert.equal(await command('mount-EYS.1390').getAttribute('aria-pressed'),'true');
  await command('mount-original').tap();
  assert.equal(await section.locator('[data-sofa-action=mount-holes]').count(),0);
  await back();await design.waitFor();
  await back();await shapes.waitFor();
  assert.equal(await legacy.count(),0);
  await back();await card.waitFor();
  assert.equal(await page.evaluate(()=>location.hash),'#cad');
  await card.tap();await shapes.waitFor();
  await section.locator('.cad-sofa-studio [data-sofa-action=back]').first().tap();
  await card.waitFor();await page.waitForFunction(()=>!history.state?.wfWardrobe);
  await back();await page.locator('#page-dashboard.active').waitFor();
});

test('sofa entry can be cancelled mid-load and retried after stylesheet failure',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false,chooseAllShapes:false});
  await serveArc01(page);
  const card=page.locator('.cad-category-card[data-cad-category=sofa]');
  const section=page.locator('.cad-category-page[data-cad-category=sofa]');
  const hold=pattern=>new Promise(resolve=>page.route(pattern,route=>resolve(route),{times:1}));
  const css=hold('**/modules/cad/sofa-studio.css*'),js=hold('**/modules/cad/sofa-studio.mjs*');
  await card.tap();const [held,script]=await Promise.all([css,js]);
  assert.equal(await section.locator('.cad-category-hero').count(),0);
  const previews=section.locator('.cad-sofa-arrivals img');
  const status=section.locator(':scope > .cad-status');
  assert.equal(await previews.count(),3);
  await previews.evaluateAll(photos=>Promise.all(photos.map(image=>image.decode())));
  assert.ok(await status.evaluate(n=>getComputedStyle(n).backgroundColor==='rgba(0, 0, 0, 0)'&&
    n.scrollWidth<=n.clientWidth+1&&n.offsetHeight<n.parentElement.clientHeight*.8));
  assert.equal(await status.locator('.cad-sofa-pending').evaluate(n=>getComputedStyle(n,'::before').animationName),'none');
  await section.locator('[data-cad-action=categoryBack]').tap();await card.waitFor();
  assert.equal(await page.locator('.cad-sofa-arrivals').count(),0);
  await script.fallback();
  await card.tap();await held.abort();
  const retry=section.locator('.cad-status [data-cad-action=open]');
  await retry.waitFor();
  assert.equal(await status.evaluate(n=>getComputedStyle(n).backgroundColor),'rgba(0, 0, 0, 0)');
  assert.equal(await previews.count(),0);
  assert.equal(await section.locator('.cad-category-hero').count(),0);
  await retry.tap();await section.locator('.ss-shapes [data-sofa-browse=all]').waitFor();
  assert.equal(await previews.count(),0);
  assert.equal(await section.locator('.cad-sofa-studio').count(),1);
});

test('wardrobe phone Back unwinds workpiece, workshop, editor, collection and shape picker one at a time',async t=>{
  const {page,route,gallery,studio}=await openFullArabicWardrobeApp(t);
  const back=()=>page.evaluate(()=>history.back());
  const design=gallery.locator('[data-showroom-design=custom]');
  await design.tap();
  const width=studio.locator('[data-wardrobe-field=width]');await width.fill('2070');
  const review=studio.locator('[data-wardrobe-tab=review]');
  await review.tap();
  const factoryCard=studio.locator('[data-wardrobe-production=tour]');
  await factoryCard.tap();
  const workshop=route.locator('dialog[data-wardrobe-factory][open]');
  await workshop.locator('[data-factory-station=assembly]').tap();
  const part=workshop.locator('[data-factory-assembly]');
  await part.tap();
  const sheet=workshop.locator('dialog[data-factory-workpiece]');
  await sheet.waitFor();
  await back();await sheet.waitFor({state:'detached'});
  assert.equal(await workshop.locator('[data-factory-station=assembly]').getAttribute('aria-pressed'),'true');
  assert.ok(await part.evaluate(b=>document.activeElement===b));
  await back();await workshop.waitFor({state:'detached'});
  assert.equal(await review.getAttribute('aria-selected'),'true');
  assert.ok(await factoryCard.evaluate(b=>document.activeElement===b));
  await back();await width.waitFor();
  assert.equal(await width.inputValue(),'2070');
  assert.equal(await gallery.isVisible(),false);
  await review.tap();
  // The explicit Models action bypasses the trail, preserving it for Resume.
  await studio.locator('[data-wardrobe-gallery-toggle]').tap();await gallery.waitFor();await design.waitFor();
  assert.ok(await design.evaluate(b=>document.activeElement===b));
  await back();await gallery.locator('[data-shape-browse=all]').waitFor();
  assert.equal(await design.isVisible(),false);
  await back();await route.locator('.cad-category-card[data-cad-category=bedroom]').waitFor();
  assert.equal(await page.evaluate(()=>location.hash),'#cad');
  // Mixing the arrow and native Back does not accumulate a second CAD entry.
  await route.locator('.cad-category-card[data-cad-category=bedroom]').tap();
  await gallery.waitFor();await gallery.locator('[data-showroom-resume]').tap();
  await studio.waitFor();assert.equal(await width.inputValue(),'2070');
  assert.equal(await review.getAttribute('aria-selected'),'true');
  await page.evaluate(()=>goBack());await width.waitFor();
  assert.equal(await width.inputValue(),'2070');
  await page.evaluate(()=>goBack());await gallery.waitFor();
  await route.locator('[data-cad-action=categoryBack]:visible').tap();
  await page.waitForFunction(()=>!history.state?.wfWardrobe);
  await back();await page.locator('#page-dashboard.active').waitFor();
});

test('wardrobe Back closes preview and either sheet size before unwinding the visited stages exactly once',async t=>{
  const {page,route,gallery,studio}=await openFullArabicWardrobeApp(t,{reducedMotion:'no-preference'});
  const tab=key=>studio.locator('[data-wardrobe-tab='+key+']');
  const arrow=route.locator('[data-cad-action=categoryBack]:visible');
  const toggle=studio.locator('[data-wardrobe-sheet-toggle]');
  const current=async(key,mode='balanced')=>{
    await studio.locator('[data-wardrobe-tab='+key+'][aria-selected=true]').waitFor();
    assert.equal(await studio.getAttribute('data-wardrobe-sheet-mode'),mode);
    assert.equal(await gallery.isVisible(),false);
  };
  await gallery.locator('[data-showroom-design=custom]').tap();
  await tab('doors').tap();await tab('layout').tap();await tab('doors').tap();
  await tab('review').tap();await tab('review').tap();
  await toggle.tap();await current('review','tools');
  const surface=studio.locator('.cad-wardrobe-viewport');
  await surface.evaluate(node=>{node.requestFullscreen=()=>Promise.reject(new DOMException('Not available','NotAllowedError'));});
  await studio.locator('[data-wardrobe-more]').tap();
  await studio.locator('[data-wardrobe-fullscreen=enter]').tap();
  const exit=studio.locator('[data-wardrobe-fullscreen=exit]');
  await exit.waitFor();
  await page.evaluate(()=>history.back());await exit.waitFor({state:'hidden'});
  await current('review','tools');
  await arrow.tap();await current('review');
  await toggle.press('ArrowDown');await current('review','preview');
  await page.keyboard.press('Escape');await current('review');
  await arrow.tap();await current('doors');
  assert.ok(await tab('doors').evaluate(node=>node===document.activeElement));
  await page.keyboard.press('Escape');await current('dimensions');
  await page.evaluate(()=>history.back());await gallery.waitFor();
  await gallery.locator('[data-showroom-design=custom]').tap();await current('dimensions');
  await arrow.tap();await gallery.waitFor();
});

test('wardrobe CNC touch sheet cards preserve the chosen axes, reject blank allowances and navigate complete sheet plans',async t=>{
  const page=await fixture(t,{width:320,height:740,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]');
  await studio.locator('[data-wardrobe-tab=review]').tap();
  const open=studio.locator('[data-cad-action=wardrobeCnc]');
  await open.tap();
  const dialog=page.locator('dialog.cad-cnc-dialog[open]');
  const input=key=>dialog.locator('[data-cad-field="'+key+'"]');
  const action=key=>dialog.locator('[data-cad-action="'+key+'"]');
  const selected=dialog.locator('[data-sheet-size][aria-pressed=true]');
  const view=dialog.locator('.cad-sheet-preview > svg').first();
  await view.waitFor();
  assert.equal(await selected.getAttribute('data-sheet-size'),'2100x2800');
  await action('sheetFullscreen').tap();
  const checkFit=async()=>{
    const metrics=await dialog.evaluate(d=>({width:d.clientWidth,height:d.clientHeight,x:d.scrollWidth-d.clientWidth}));
    const {width,height}=page.viewportSize();
    assert.ok(metrics.width>=width-3&&metrics.height>=height-3&&metrics.x<=2,JSON.stringify(metrics));
  };
  await checkFit();
  await action('swapSheetAxes').tap();
  assert.equal(await input('sheetWidth').inputValue(),'2800');
  assert.equal(await input('sheetHeight').inputValue(),'2100');
  await action('swapSheetAxes').tap();
  await dialog.locator('[data-sheet-size="1250x2500"]').tap();
  await dialog.locator('[data-sheet-size="1220x2440"]').tap();
  assert.equal(await selected.getAttribute('data-sheet-size'),'1220x2440');
  assert.match(await selected.textContent(),/يتّسع/);
  assert.equal(await view.count(),0);
  await dialog.locator('[data-sheet-size="2100x2800"]').tap();
  assert.equal(await view.getAttribute('viewBox'),'0 0 2100 2800');
  await input('sheetKerf').fill('');
  await action('sheetLayout').tap();
  assert.equal(await view.count(),0);
  assert.match(await dialog.locator('.cad-status').textContent(),/تعذّر/);
  await input('sheetKerf').fill('3');
  await input('sheetWidth').fill('1990');
  assert.equal(await selected.count(),0);
  await action('sheetLayout').tap();
  assert.equal(await view.getAttribute('viewBox'),'0 0 1990 2800');
  const jump=dialog.locator('.cad-cnc-jump select');
  const last=await jump.locator('option').count()-1;
  assert.ok(last>0);
  await jump.selectOption(String(last));
  const chosen=dialog.locator('[data-sheet-index="'+last+'"]');
  assert.ok(await chosen.evaluate(el=>document.activeElement===el));
  await page.setViewportSize({width:1120,height:810});await checkFit();
  await action('stepBack').tap();
  assert.equal(await action('sheetFullscreen').getAttribute('aria-pressed'),'false');
  await action('sheetFullscreen').tap();
  await page.keyboard.press('Escape');
  await dialog.locator('[data-cad-action=sheetFullscreen][aria-pressed=false]').waitFor();
  await action('stepBack').tap();await open.tap();
  assert.equal(await view.getAttribute('viewBox'),'0 0 1990 2800');
  await action('cancel').tap();assert.ok(await studio.isVisible());
});

test('wardrobe CNC keeps stock through repeated Back with invalid dimensions and blocks missing stock after edits',async t=>{
  const page=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await enterWardrobe(page);
  const studio=page.locator('[data-wardrobe-studio]'),tab=key=>studio.locator('[data-wardrobe-tab='+key+']');
  const open=studio.locator('[data-cad-action=wardrobeCnc]');
  const dialog=page.locator('dialog.cad-cnc-dialog[open]');
  const width=dialog.locator('[data-cad-field=sheetWidth]'),stock=dialog.locator('[data-cad-field=sheetStockFilter]');
  const back=dialog.locator('[data-cad-action=stepBack]'),preview=dialog.locator('.cad-sheet-preview');
  const calculate=dialog.locator('[data-cad-action=sheetLayout]');
  await tab('review').tap();await open.tap();await preview.first().waitFor();
  const rear=await stock.locator('option').evaluateAll(options=>options.map(o=>o.value).find(value=>value&&JSON.parse(value)[1]===4.5));
  assert.ok(rear);
  await stock.selectOption(rear);await width.fill('');
  for(let i=0;i<2;i++){
    await back.tap();await open.tap();
    assert.equal(await width.inputValue(),'');assert.equal(await stock.inputValue(),rear);
    assert.equal(await preview.count(),0);
  }
  await width.fill('2100');await calculate.tap();await preview.first().waitFor();
  assert.equal(await stock.inputValue(),rear);
  assert.equal(await stock.evaluate(s=>s.selectedOptions[0].disabled),false);
  await back.tap();await tab('dimensions').tap();
  await studio.locator('[data-wardrobe-back-thickness="8"]').tap();
  await tab('review').tap();await open.tap();
  await dialog.locator('.cad-status:not(:empty)').waitFor();
  assert.equal(await stock.inputValue(),rear);
  assert.equal(await stock.evaluate(s=>s.selectedOptions[0].disabled),true);
  assert.equal(await preview.count(),0);
  await stock.selectOption('');await calculate.tap();await preview.first().waitFor();
  assert.ok(await preview.count()>1);
});

async function openSavedSofa(page,action,id){
  const {startSofa}=await import('../modules/cad/sofa-design.mjs');
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),action('open').tap()]);
  await chooser.setFiles({name:id+'.sofa.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(startSofa(id)))});
  await action('frame').waitFor();
}

test('sofa motion uses local Motion, stable photos, product identities and an interruptible touch sheet',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await serveArc01(p);await p.emulateMedia({reducedMotion:'no-preference'});
  await p.addScriptTag({path:path.join(root,'vendor/motion-15.0.2/dom-mini.js')});
  await p.evaluate(()=>{window.artRuns=0;const play=window.Motion.animate;window.Motion.animate=(...args)=>{window.artRuns++;return play(...args);};});
  await p.locator('.cad-category-card[data-cad-category=sofa]').tap();
  await p.locator('.ss-shapes [data-sofa-browse=all]').tap();
  const host=p.locator('.cad-sofa-studio'),act=id=>host.locator('[data-sofa-action="'+id+'"]:visible').first();
  await act('shapes').waitFor();
  const ring=host.locator('.ss-root > .ss-progress');
  await ring.waitFor();
  assert.equal(await ring.getAttribute('data-direction'),'down');
  assert.ok((await ring.boundingBox()).x<32);
  await ring.tap();
  await p.waitForFunction(()=>document.querySelector('.ss-list').scrollTop+document.querySelector('.ss-list').clientHeight>=document.querySelector('.ss-list').scrollHeight-2);
  assert.equal(await ring.getAttribute('data-direction'),'up');
  await ring.tap();await p.waitForFunction(()=>document.querySelector('.ss-list').scrollTop<2);
  await act('it').tap();await act('tr').tap();
  assert.equal(await act('tr').locator('.ss-cursor').count(),1);
  assert.ok(await p.evaluate(()=>window.artRuns)>0);
  const modern=host.locator('[data-sofa-model-id=pera]'),img=modern.locator('.ss-art img').first();
  const pos=await img.boundingBox();
  for(const i of [1,3,0,2])await modern.locator('.ss-swatch').nth(i).tap();
  assert.deepEqual(await img.boundingBox(),pos);
  assert.equal(await host.locator('[data-sofa-model-id=city]').count(),0);
  await openSavedSofa(p,act,'city');await act('layout').tap();await act('frame').tap();
  await act('fittings').tap();
  const panel=host.locator('.ss-kit'),search=panel.locator('input[type=search]'),item=id=>panel.locator('[data-product="'+id+'"]');
  await item(363).waitFor();
  assert.ok(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth));
  await item(363).locator('.ss-kit-pick').tap();
  await search.fill('DR-17');assert.equal(await panel.locator('[data-product]').count(),2);
  await item(304).locator('.ss-kit-pick').tap();await item(304).locator('[data-sofa-action=kit-plus]').tap();
  assert.equal(await item(304).locator('.ss-kit-change b').textContent(),'2');
  await search.fill('');await act('kit-chosen').tap();assert.equal(await panel.locator('[data-product]').count(),2);
  await panel.locator('.ss-progress').waitFor({state:'hidden'});
  if(process.env.CAD_HOME_CAPTURE)await p.waitForTimeout(600);
  if(process.env.CAD_HOME_CAPTURE)await p.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'sofa-hardware-'+(process.env.BROWSER_ENGINE||'chrome')+'.png')});
  await act('confirm-fittings').tap();await panel.waitFor({state:'detached'});
  assert.equal(await act('raw').getAttribute('aria-pressed'),'true');
  assert.match(await host.locator('.ss-badge').textContent(),/DR-76/);
  await act('comfort').tap();
  assert.equal(await host.locator('[data-sofa-field=footHeight] input[type=number]').inputValue(),'140');
  await act('undo').tap();
  assert.equal(await host.locator('[data-sofa-field=footHeight] input[type=number]').inputValue(),'100');
  await act('redo').tap();await p.emulateMedia({reducedMotion:'reduce'});
  await act('frame').tap();await act('fittings').tap();await act('kit-chosen').tap();
  assert.equal(await panel.locator('[data-product]').count(),2);
  assert.equal(await panel.evaluate(e=>e.getAnimations({subtree:true}).filter(a=>a.playState==='running').length),0);
  await p.keyboard.press('Escape');await panel.waitFor({state:'detached'});
  assert.equal(await host.locator('.ss-root').evaluate(e=>e.inert),false);
  await act('details').tap();await act('floor').tap();await host.locator('.sf-rail').waitFor();
  await p.keyboard.press('Escape');await host.locator('.ss-overlay').waitFor({state:'detached'});
  assert.equal(await act('details').getAttribute('aria-pressed'),'true');
});

test('smart sofa designer keeps one editable assembly from touch cards to factory and back',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await serveArc01(p);
  await p.route('**/vendor/fflate/0.8.4/browser.mjs',route=>route.fulfill({path:path.join(root,'vendor/fflate/0.8.4/browser.mjs'),contentType:'text/javascript'}));
  await p.emulateMedia({reducedMotion:'no-preference'});
  const capture=async name=>{
    if(process.env.CAD_HOME_CAPTURE)await p.screenshot({path:path.join(process.env.CAD_HOME_CAPTURE,'sofa-smart-'+name+'.png')});
  };
  if(process.env.CAD_HOME_CAPTURE){
    p.on('requestfailed',r=>console.warn('failed',r.url().slice(0,95)));
    p.on('pageerror',e=>console.warn(e.stack?.slice(0,230)));
  }
  await p.locator('.cad-category-card[data-cad-category=sofa]').tap();
  await p.locator('.ss-shapes [data-sofa-browse=all]').tap();
  const host=p.locator('.cad-sofa-studio'),act=id=>host.locator('[data-sofa-action="'+id+'"]:visible').first();
  await act('shapes').waitFor();
  assert.equal(await host.locator('.ss-card').count(),7);
  assert.equal(await host.locator('.ss-card').first().getAttribute('data-sofa-model-id'),'pera');
  await act('plan').tap();await host.locator('.ss-card').first().locator('svg.ss-plan polygon').first().waitFor();
  await act('design').tap();await act('layout').tap();
  await act('curve-plus').tap();await act('wrap-minus').tap();
  for(const [key,n] of [['curve','77'],['wrap','161']])
    assert.equal(await host.locator('[data-sofa-field='+key+'] input[type=number]').inputValue(),n);
  await act('frame').tap();await act('bronze').tap();
  assert.equal(await act('bronze').getAttribute('aria-pressed'),'true');
  await host.locator('.ss-stage [data-sofa-action=back]').tap();
  await act('shapes').tap();await act('shape-arc').tap();
  assert.equal(await host.locator('.ss-card').count(),3);
  await act('shapes').tap();await act('all').tap();
  assert.deepEqual(await host.locator('.ss-card').evaluateAll(a=>a.map(e=>e.dataset.sofaModelId)),['pera','venezia','bodrum','capri','sedir','riviera','elegant']);
  const query=host.locator('.ss-gallery-query');
  await query.fill('SF101');assert.equal(await host.locator('.ss-card').count(),0);
  await query.fill('sf 113');assert.equal(await host.locator('.ss-card').count(),1);await query.fill('');
  const art=host.locator('.ss-art').first();
  // Returning to a previously viewed model preserves its 2D view across filters.
  await art.locator('svg.ss-plan').waitFor();await act('plan').tap();
  await art.locator('img').evaluate(n=>n.decode());await art.tap();
  assert.equal(await host.locator('.ss-stage').count(),0);
  await act('plan').tap();await art.locator('svg').waitFor();await act('plan').tap();
  const before=await art.boundingBox();
  for(const i of [1,2,3,0])await host.locator('.ss-card').first().locator('.ss-swatch').nth(i).tap();
  const after=await art.boundingBox();assert.equal(before.width,after.width);assert.equal(before.height,after.height);
  await capture('gallery');await openSavedSofa(p,act,'city');
  await act('layout').tap();await act('seats-plus').tap();await act('seats-minus').tap();
  await act('sizes').tap();await act('width-plus').tap();
  assert.equal(await host.locator('[data-sofa-field=width] input[type=number]').inputValue(),'2205');
  await act('undo').tap();await act('redo').tap();
  await act('cover').tap();await act('wool_boucle').tap();await act('rough_linen').tap();
  await act('night').tap();await act('night').tap();
  await capture('loading');
  const gpu=await p.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'));
  if(gpu){
  await host.locator('.ss-live model-viewer').first().waitFor({timeout:24000});
  await host.locator('.ss-poster').waitFor({state:'hidden',timeout:18000});
  await capture('edit');await act('full').tap();await act('show').tap();
  await act('plan').tap();await host.locator('.ss-paper svg').waitFor();await act('plan').tap();
  await act('details').tap();await act('report').tap();
  await host.locator('.ss-report img').waitFor({timeout:16000});await capture('report');
  // The main shell ordinarily hides every page except its invoice when printing.
  const invoiceRule=await p.addStyleTag({content:'@media print{body>*:not(#print-area){display:none!important}#print-area{display:block!important}}'});
  try{
    await p.emulateMedia({media:'print'});
    assert.ok(await host.locator('.ss-report img').evaluate(node=>{
      if(!node.offsetWidth||!node.offsetHeight)return false;
      for(let el=node;el;el=el.parentElement)if(getComputedStyle(el).opacity!=='1')return false;
      return true;
    }),'the room image must print even during the opening transition');
    assert.ok(await host.locator('.ss-report svg.ss-plan').isVisible(),'the measured plan must print with the report');
    assert.equal(await host.locator('.ss-overlay [data-sofa-action=back]').isVisible(),false);
  }finally{
    await p.emulateMedia({media:'screen'});
    await invoiceRule.evaluate(el=>el.remove());
  }
  await host.locator('.ss-overlay [data-sofa-action=back]').tap();
  }else await act('details').tap();
  await act('floor').tap();await host.locator('.sf-rail').waitFor();
  await capture('floor');await host.locator('.sf-rail button').first().focus();await p.keyboard.press('Escape');
  await host.locator('.ss-overlay').waitFor({state:'detached'});
  const [download]=await Promise.all([p.waitForEvent('download',{timeout:12000}),act('archive').tap()]);
  assert.match(download.suggestedFilename(),/atelier\.zip$/);
  await host.locator('.ss-stage [data-sofa-action=back]').tap();await act('resume').tap();
  assert.equal(await host.locator('[data-sofa-field=width] input[type=number]').inputValue(),'2205');
  await host.locator('.ss-stage [data-sofa-action=back]').tap();await act('back').tap();
  await host.locator('.ss-shapes').waitFor();await act('back').tap();
  await p.locator('.cad-category-card[data-cad-category=sofa]').waitFor();
});

test('sofa cards allow in-place orbit, reversible sizing and a separate CAD handoff in Turkish',async t=>{
  const p=await fixture(t,{width:1250,height:820,language:'tr',canvasRoute:true,drawerOpen:false});
  await serveArc01(p);
  await p.locator('.cad-category-card[data-cad-category=sofa]').tap();
  await p.locator('.ss-shapes [data-sofa-browse=all]').tap();
  const host=p.locator('.cad-sofa-studio'),act=id=>host.locator('[data-sofa-action="'+id+'"]:visible').first();
  await act('shapes').tap();await act('shape-suite').tap();await act('rotate').tap();
  if(await p.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'))){
    await host.locator('.ss-card-live model-viewer[data-state=ready]').waitFor({timeout:24000});
    assert.equal(await host.locator('.ss-stage').count(),0);
    await act('rotate').tap();
  }
  await act('design').tap();
  const units=host.locator('.ss-units button');
  assert.equal(await units.count(),3);
  await host.locator('.ss-stage [data-sofa-action=back]').tap();
  await openSavedSofa(p,act,'left');
  assert.equal(await units.count(),2);
  await units.last().tap();
  await act('width-plus').tap();await act('frame').tap();await act('webbing').tap();
  await act('raw').tap();await act('explode').tap();await act('details').tap();
  assert.equal(await host.locator('.ss-controls').evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
  const [file]=await Promise.all([p.waitForEvent('download'),act('save').tap()]);
  const d=JSON.parse(require('node:fs').readFileSync(await file.path(),'utf8'));
  assert.equal(d.units[1].width,1665);assert.equal(d.units[1].seatSupport,'webbing');
  assert.equal(d.units[0].seatSupport,'plywood');
  await host.locator('.ss-stage [data-sofa-action=back]').tap();
  const [picker]=await Promise.all([p.waitForEvent('filechooser'),act('open').tap()]);
  await picker.setFiles(await file.path());await units.last().tap();
  assert.equal(await host.locator('[data-sofa-field=width] input[type=number]').inputValue(),'1665');
  await act('details').tap();await act('apply').tap();await host.waitFor({state:'detached'});
});

test('ARC-01 keeps the touched Arabic stage anchored while its model loads',async t=>{
  const p=await fixture(t,{width:390,height:844,language:'ar',canvasRoute:true,drawerOpen:false});
  await serveArc01(p);
  // Hold the geometry request until there is an actual contact on the stage.
  let resume;
  const gate=new Promise(resolve=>{resume=resolve;});
  await p.route('**/muataz-arc-01-project.glb',async route=>{await gate;await route.fallback();});
  await openSofaTemplates(p);
  await btn(p,'arc01Model').tap();
  const arc=p.locator('[data-arc-workspace]'),stage=arc.locator('[data-arc-stage="02_frame"]');
  const parts=arc.locator('select[data-arc-part]');
  const chromiumTouch=p.context().browser().browserType().name()==='chromium';
  let client,before;
  try{
    await stage.scrollIntoViewIfNeeded();
    await stage.focus();
    before=await stage.boundingBox();
    assert.ok(before);
    assert.equal(await parts.count(),0);
    if(chromiumTouch){
      client=await p.context().newCDPSession(p);
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
        {x:before.x+before.width/2,y:before.y+before.height/2}
      ]});
    }
  }finally{resume();}
  await parts.waitFor({timeout:45000});
  const after=await stage.boundingBox();
  assert.ok(after&&Math.abs(after.x-before.x)<1&&Math.abs(after.y-before.y)<1,JSON.stringify({before,after}));
  assert.equal(await stage.evaluate(button=>document.activeElement===button),true);
  if(client){
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
    await p.touchscreen.tap(before.x+before.width/2,before.y+before.height/2);
  }
  assert.equal(await stage.getAttribute('aria-current'),'step');
  assert.equal(await stage.getAttribute('aria-pressed'),'true');
  assert.equal(await stage.locator('.cad-arc-step-number').textContent(),'3');
  assert.equal(await arc.locator('[aria-current=step]').count(),1);
});
