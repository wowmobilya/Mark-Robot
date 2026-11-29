'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const scripts=['cad-core.js','cad-copy.js','cad-workspace.js'];
async function fixture(t,{width=1100,language='en',capability=false}={}){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:850},hasTouch:true,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
  await page.route('https://cad.invalid/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if([...scripts,'cad-workspace.css','assets/mark-face.svg'].includes(name))return route.fulfill({path:path.join(root,name)});
    if(name)return route.abort();
    return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="cad-workspace.css"></head><body style="margin:0"><div id="cad"></div>'+scripts.map(s=>'<script src="'+s+'"></script>').join('')+'</body></html>'});
  });
  await page.goto('https://cad.invalid/');
  await page.evaluate(({language,capability})=>{
    window.company='aa';window.scope='owner';window.payloads=[];
    window.space=WFCadWorkspace.mount(document.querySelector('#cad'),{language,adapter:{
      getScope:()=>window.scope,getWorkspaceId:()=>window.company,subscribe(fn){window.refresh=fn;return()=>{window.refresh=null;};},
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
  },{language,capability});
  return page;
}
const btn=(p,k)=>p.locator('[data-cad-action="'+k+'"]');
const field=(p,k)=>p.locator('[data-cad-field="'+k+'"]');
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
  await p.waitForFunction(()=>document.querySelector('.cad-status').textContent.includes('DXF'));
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
  await p.waitForFunction(()=>document.querySelector('.cad-status')?.textContent===WFCadCopy.en.failed&&document.querySelector('[data-cad-action="review"]')?.disabled===false);
  assert.equal(await field(p,'model').inputValue(),'0');assert.equal(await field(p,'catalog').inputValue(),'0');assert.equal(await p.evaluate(()=>payloads.length),0);
  await p.evaluate(()=>{space.updateLanguage('ar');refresh();});assert.equal(await field(p,'model').inputValue(),'0');assert.equal(await field(p,'catalog').inputValue(),'0');
  await p.evaluate(()=>{rejectHandoff=false;});await btn(p,'review').click();await p.waitForFunction(()=>payloads.length===1);
  assert.equal(await p.evaluate(()=>payloads[0].modelId),3);assert.deepEqual(await p.evaluate(()=>payloads[0].lines),[{materialId:'oak',parts:1,areaM2:'0.21'}]);
  await btn(p,'handoff').click();await field(p,'model').selectOption('0');await field(p,'catalog').selectOption('0');
  await p.evaluate(()=>{company='bb';refresh();});assert.equal(await field(p,'model').count(),0);assert.equal(await field(p,'catalog').count(),0);assert.equal(await p.locator('[data-cad-shape]').count(),0);
});
