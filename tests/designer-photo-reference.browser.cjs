'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../mark-designer/web');

async function openDesigner(t,workshop=false,family="table"){
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  page.setDefaultTimeout(6000);
  await page.route('https://designer.test/**',async route=>{
    const name=new URL(route.request().url()).pathname.slice(1)||'index.html';
    if(name.startsWith('api/')){
      if(!workshop)return route.fulfill({status:404,body:''});
      const result=name==='api/analyze'?{analysis:{family,source:'local_ai',score:.99,reference_matches:[]}}:{jobs:[],examples:[],items:[]};
      return route.fulfill({json:result});
    }
    try{await fs.access(path.join(root,name));return route.fulfill({path:path.join(root,name)});}
    catch{return route.fulfill({status:404,body:''});}
  });
  await page.goto('https://designer.test/');
  return page;
}
for(const workshop of [false,true])test('image suggestions open the bundled project on '+(workshop?'workshop transport':'static hosting'),async t=>{
  const page=await openDesigner(t,workshop);
  const before=await page.locator('#parts').inputValue();
  await page.locator('#file').setInputFiles(path.join(root,'examples/collection-room-trio.jpg'));
  const card=page.locator('[data-photo-reference="collection-trio"]');await card.waitFor({state:'attached'});
  assert.equal(await page.locator('#parts').inputValue(),before);
  await card.locator('button').evaluate(b=>b.click());
  await page.waitForFunction(()=>JSON.parse(document.querySelector('#parts').value).some(p=>p.id==='Large-Inset'));
  assert.equal(await page.locator('#photo').evaluate(n=>!!n.src),true);
  assert.equal(await page.locator('#family').inputValue(),'nested_tables');
});

test('drawing a photographed L creates its detected, calibrated outline and entered thickness',async t=>{
  const page=await openDesigner(t);
  const encoded=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=300;c.height=200;
    const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,300,200);
    g.fillStyle='#245322';g.fillRect(50,40,50,120);g.fillRect(50,120,180,40);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.locator('#file').setInputFiles({name:'L.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')});
  await page.locator('#drawUploadedPart').waitFor({state:'attached'});
  assert.equal(await page.locator('[data-photo-reference]').count(),0);
  await page.locator('#drawUploadedPart').evaluate(b=>b.click());
  const canvas=page.locator('#photoMeasureCanvas');
  const snapshot=()=>page.evaluate(()=>MarkPhotoMeasure.snapshot());
  assert.equal((await snapshot()).method,'detected');
  assert.equal((await snapshot()).outline.length,6);
  await canvas.scrollIntoViewIfNeeded();
  for(const u of [.35,.65]){
    const box=await canvas.boundingBox();
    await page.touchscreen.tap(box.x+box.width*u,box.y+box.height*.5);
  }
  await page.locator('#photoRefLength').fill('120');
  const section=page.locator('#photoMeasurePanel');
  await section.locator('button').filter({hasText:/تثبيت المقياس|Set scale/}).click();
  await section.locator('button').nth(2).click();
  await canvas.scrollIntoViewIfNeeded();
  const before=await snapshot(),bounds=await canvas.boundingBox();
  const [w,h]=before.image,ratio=Math.min(bounds.width/w,bounds.height/h);
  const [px,py]=before.outline[0],x=bounds.x+(bounds.width-w*ratio)/2+px*ratio,y=bounds.y+(bounds.height-h*ratio)/2+py*ratio;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+3,y+4);await page.mouse.up();
  const edited=await snapshot();assert.equal(edited.outline.length,6);assert.notDeepEqual(edited.outline[0],before.outline[0]);
  await page.locator('#photoPanelThickness').fill('16');
  await section.locator('button').filter({hasText:/^(إنشاء|Create)$/}).click();
  assert.equal(await page.locator('#family').inputValue(),'photo_panel');
  const parts=JSON.parse(await page.locator('#parts').inputValue());
  assert.equal(parts.length,1);assert.equal(parts[0].outline.length,6);assert.equal(parts[0].thickness,16);
  const downloaded=page.waitForEvent('download');
  await page.locator('#traceExportCad').evaluate(b=>b.click());
  const file=await downloaded,bytes=await fs.readFile(await file.path());
  const cad=require('../cad-core.js'),doc=cad.parseProject(bytes.toString('utf8'));
  assert.equal(doc.parts[0].points.length,6);assert.equal(doc.parts[0].thickness,16);
  const reopened=cad.parseProject(cad.exportProject(doc));assert.deepEqual(reopened.parts,doc.parts);
  const editedCad={...reopened,parts:[{...reopened.parts[0],thickness:26}]};
  await page.locator('#traceImportCad + input').setInputFiles({name:'edited.markcad.json',mimeType:'application/json',buffer:Buffer.from(cad.exportProject(editedCad))});
  await page.waitForFunction(()=>!document.getElementById('traceUseCad').hidden);
  await page.locator('#traceUseCad').evaluate(b=>b.click());
  const restored=JSON.parse(await page.locator('#parts').inputValue())[0];
  assert.equal(restored.thickness,26);
  for(const [i,point] of restored.outline.entries())for(const axis of [0,1])assert.ok(Math.abs(point[axis]-parts[0].outline[i][axis])<1e-6);
  assert.ok(await page.locator('#planPane').isVisible());
});

test('a sofa suggestion preserves its photo while generating and reviewing the measured frame',async t=>{
  const page=await openDesigner(t,true,'sofa_frame');
  await page.locator('#file').setInputFiles(path.join(root,'examples/collection-room-trio.jpg'));
  await page.locator('#matches button').filter({hasText:'ابدأ مشروع كنبة من هذه الصورة'}).click();
  const project=page.locator('#sofaProject');
  await project.locator('input').first().fill('2300');
  await project.getByRole('button',{name:'إنشاء هيكل الكنبة'}).click();
  await page.waitForFunction(()=>document.querySelector('#family').value==='sofa_frame');
  assert.equal(await page.locator('#width').inputValue(),'2300');
  assert.equal(await page.locator('#file').evaluate(()=>sourceImage.name),'collection-room-trio.jpg');
  assert.equal(await page.evaluate(()=>model().parts.length),7);
  assert.match(await project.innerText(),/2264 × 782/);
  await project.getByRole('button',{name:'فتح ملفات التصنيع'}).click();
  assert.equal(await page.locator('#review').isChecked(),false);
});

test('a mobile archive renders grouped HEF cuts and downloads a CSV',async t=>{
  const page=await openDesigner(t);
  await page.locator('#filesTool').click();
  const archive=page.locator('#projectFiles');
  await archive.locator('summary').first().click();
  const hef=['Hyperwood Exchange Format','Version 1','https://hyperwood.org','Bench','{}',
    '{"x":0.06,"y":0.04,"z":0.06}','{}','1','Seat','0 0 0 10 0 0 0 0','0 2 0 10 0 0 2 0'].join('\n');
  await archive.locator('input[type=file]').setInputFiles({name:'bench.hef',mimeType:'text/plain',buffer:Buffer.from(hef)});
  await archive.getByRole('heading',{name:'Bench'}).waitFor();
  assert.deepEqual(await archive.locator('tbody td').allTextContents(),['Seat','660','2']);
  const completed=page.waitForEvent('download');
  await archive.getByRole('button',{name:'تنزيل قائمة القص CSV'}).click();
  const result=await completed;
  assert.equal(result.suggestedFilename(),'hyperwood-cut-list.csv');
});

test('Designer redirects unrelated briefs without changing geometry or calling the provider',async t=>{
  const page=await openDesigner(t);let calls=0;
  await page.route('**/api/brief',route=>{calls++;return route.fulfill({json:{family:'table',dimensions_mm:{width:730}}});});
  const before=await page.locator('#parts').inputValue();
  await page.locator('#brief').fill('ما حالة الطقس اليوم');
  await page.locator('#applyBrief').click();
  assert.match(await page.locator('#briefStatus').innerText(),/الأثاث/);
  assert.equal(calls,0);assert.equal(await page.locator('#parts').inputValue(),before);
  await page.locator('#brief').fill('طاولة بعرض ٧٣ سم');
  await page.locator('#applyBrief').click();await page.waitForFunction(()=>document.querySelector('#width').value==='730');
  assert.notEqual(await page.locator('#parts').inputValue(),before);
});

test('Designer routes explicit drawing and assembly guidance to the restricted original voice catalog',async t=>{
  const page=await openDesigner(t);
  await page.evaluate(()=>{window.guidance=[];window.WFMarkHelp={open:({topic,domain})=>{guidance.push([topic,domain]);return true;}};});
  await page.locator('#guideVoice').evaluate(n=>n.click());await page.locator('#materialGuideVoice').evaluate(n=>n.click());
  assert.deepEqual(await page.evaluate(()=>guidance),[['cad','furniture'],['materials','furniture']]);
});
