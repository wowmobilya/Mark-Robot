'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'../mark-designer/web');

async function openDesigner(t,workshop=false,family="table"){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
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
  // WebKit can dispatch the file change before the details toggle. Wait
  // for the archive to initialize its selection and reset the preview.
  await archive.locator(':scope > select > option').first().waitFor({state:'attached'});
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

test('a curved sofa brief previews five stages, round trips and exports measured curved cushion templates',async t=>{
  const page=await openDesigner(t);
  const panel=page.locator('#sofaProject');
  await panel.locator(':scope > summary').click();
  const original=await page.locator('#parts').inputValue();
  let briefPosts=0;
  page.on('request',request=>{if(request.url().endsWith('/api/brief')&&request.method()==='POST')briefPosts++;});
  await panel.getByLabel('صف الكنبة أو التعديل').fill('طقم ٢ + ٢ + ١');
  await panel.getByRole('button',{name:'معاينة الوصف'}).click();
  assert.equal(await panel.getByRole('link').getAttribute('href'),'https://designer.test/room-ar.html?salon=facing&set=221');
  assert.equal(await page.locator('#parts').inputValue(),original);
  await panel.getByLabel('صف الكنبة أو التعديل').fill('كنبة هلالية عرض ٣٠٠ سم عمق ١٢٠ سم نصف قطر ٢٢٠ سم بثلاث وحدات');
  await panel.getByRole('button',{name:'معاينة الوصف'}).click();
  assert.equal(await panel.getByLabel('عرض الهيكل (مم)').inputValue(),'3000');
  assert.equal(await panel.getByLabel('عدد الوحدات القوسية').inputValue(),'3');
  assert.equal(briefPosts,0);
  assert.equal(await page.locator('#parts').inputValue(),original);
  const images=new Set();
  for(let i=0;i<5;i++){
    const img=panel.locator('figure img');await img.waitFor();images.add(await img.getAttribute('src'));
    if(i<4)await panel.getByRole('button',{name:'التالي',exact:true}).click();
  }
  assert.equal(images.size,5);
  const assembled=await panel.locator('figure img').getAttribute('src');
  await panel.getByRole('button',{name:'فصل القطع'}).click();
  assert.notEqual(await panel.locator('figure img').getAttribute('src'),assembled);
  await panel.getByRole('button',{name:'جمع القطع'}).click();
  assert.equal(await panel.locator('figure img').getAttribute('src'),assembled);
  await panel.getByRole('button',{name:'إنشاء هيكل الكنبة'}).click();
  await page.waitForFunction(()=>document.querySelector('#family').value==='sofa_frame');
  const actual=await page.evaluate(()=>({model:model(),warnings:inspectDesignerAssembly(model().parts)}));
  assert.equal(actual.model.parts.length,21);assert.equal(actual.model.parameters.sofaCurve.modules,3);
  assert.equal(actual.warnings.overlaps.length,0);
  const wrapped=await page.evaluate(()=>MarkSofaProject.catalogModel(model()));
  const skins=wrapped.parts.filter(p=>p.sofaCoverVisual);
  assert.equal(skins.filter(p=>p.id.endsWith('-Back')).length,3);
  for(let n=1;n<=3;n++){
    const base=actual.model.parts.find(p=>p.id==='Arc-'+n+'-Base'), back=skins.find(p=>p.id==='Cover-Arc-'+n+'-Back');
    assert.deepEqual(back.outline.slice(0,base.outline.length/2),base.outline.slice(0,base.outline.length/2));
    assert.deepEqual(back.origin,base.origin);assert.equal(back.origin[2]+back.thickness,actual.model.parameters.height);
  }
  assert.equal(skins.filter(p=>p.id.endsWith('-Left')||p.id.endsWith('-Right')).length,2);
  assert.equal(actual.model.parts.some(p=>p.sofaCoverVisual),false);
  await panel.getByLabel('نصف قطر الحافة الخلفية (مم)').fill('50');
  await panel.getByRole('button',{name:'إنشاء هيكل الكنبة'}).click();
  assert.deepEqual(await page.evaluate(()=>model().parts),actual.model.parts);
  await panel.getByLabel('نصف قطر الحافة الخلفية (مم)').fill('2200');
  await panel.getByText('قوالب الإسفنج والتنجيد',{exact:true}).click();
  const pattern=panel.getByRole('button',{name:/تنزيل قالب القوس/});
  assert.equal(await pattern.isDisabled(),true);
  for(const [key,value] of Object.entries({inner:1580,outer:1940,sweep:24,innerDelta:-3,outerDelta:4,angleDelta:0,foamHeight:0,height:100,seam:12,zip:16}))
    await page.locator('#sofa-shop-'+key).fill(String(value));
  await panel.locator('input[type=checkbox]').check();
  assert.equal(await pattern.isEnabled(),true);
  const downloaded=page.waitForEvent('download');await pattern.click();
  const result=await downloaded;assert.equal(result.suggestedFilename(),'curved-cushion-pattern.svg');
  const svg=await fs.readFile(await result.path(),'utf8');assert.match(svg,/width="[\d.]+mm"/);assert.match(svg,/FOAM × 3/);
  assert.match(svg,/A1952,1952/);assert.match(svg,/A1940,1940/);assert.match(svg,/A1944,1944/);
  const reopen=await page.evaluate(async()=>{
    const snap=await MarkDesignerProjects.captureCurrent();await MarkDesignerProjects.restoreSnapshot(snap);return model();
  });
  assert.deepEqual(reopen.parts,actual.model.parts);assert.equal(reopen.sofaMeasurements.outerDelta,4);
  assert.equal(await pattern.isDisabled(),true);
  await panel.getByRole('button',{name:'معاينة برجيه مفرد'}).click();
  assert.equal(await page.evaluate(()=>model().parts.length),21);
  await panel.getByRole('button',{name:'إنشاء هيكل الكنبة'}).click();
  await page.waitForFunction(()=>model().parts.length===7);
  assert.equal(await page.evaluate(()=>model().parameters.sofaCurve.modules),1);
  await panel.getByRole('button',{name:'استرجاع المشروع السابق'}).click();
  await page.waitForFunction(()=>model().parts.length===21);
});

test('rectangular box cushion sheet uses per-edge seam and signed foam fit, then invalidates review after edits',async t=>{
  const page=await openDesigner(t),panel=page.locator('#sofaProject');
  await panel.locator(':scope > summary').click();
  await panel.getByRole('button',{name:'إنشاء هيكل الكنبة'}).click();
  await page.waitForFunction(()=>document.querySelector('#family').value==='sofa_frame');
  await panel.getByText('قوالب الإسفنج والتنجيد',{exact:true}).click();
  for(const [key,value] of Object.entries({clearWidth:1600,depth:620,quantity:2,gap:20,height:105,foamWidth:2,foamDepth:3,foamHeight:-1,seam:12,zip:15}))
    await page.locator('#sofa-shop-'+key).fill(String(value));
  const button=panel.getByRole('button',{name:'تنزيل بطاقة الورشة'});assert.equal(await button.isDisabled(),true);
  await panel.locator('input[type=checkbox]').check();
  const downloaded=page.waitForEvent('download');await button.click();const file=await downloaded;
  const card=await fs.readFile(await file.path(),'utf8');assert.match(card,/792 × 623 × 104/);assert.match(card,/814 × 644/);assert.match(card,/814 × 79.5/);
  await page.locator('#sofa-shop-gap').fill('30');assert.equal(await button.isDisabled(),true);
  await panel.locator('input[type=checkbox]').check();await page.locator('#width').fill('1920');assert.equal(await button.isDisabled(),true);
});

test('suspension, ordered foams, supplier mechanism and arranged pillows survive reopening and reach the workshop sheet',async t=>{
  const page=await openDesigner(t),panel=page.locator('#sofaProject'),craft=page.locator('#sofaBuildUp');
  await panel.locator(':scope > summary').click();await craft.locator(':scope > summary').click();
  await craft.getByLabel('تعليق المقعد فوق الكاسة (القاعدة)').selectOption('webbing');
  await craft.getByLabel('مرجع خامة التعليق وطريقة التثبيت').fill('Workshop webbing sample W4');
  await craft.getByLabel('الميكانيزما',{exact:true}).selectOption('sleeper');
  await craft.getByLabel('الشركة ورمز الآلية').fill('Workshop fixture A17');
  for(const [label,value] of [['عرض الآلية مغلقة',800],['ارتفاع الآلية مغلقة',150],['عمق الآلية مغلقة',300],['مشوار الفتح',560],['الخلوص المتاح للفتح',610]])
    await craft.getByLabel(label,{exact:false}).fill(String(value));
  await craft.getByLabel('طابقت المقاسات والحركة مع مخطط المورّد').check();
  await craft.getByLabel('قماش التنجيد',{exact:true}).selectOption('boucle');
  await craft.getByLabel('لون قماش المقعد',{exact:true}).fill('#b87a42');
  for(const [kind,thickness,density] of [['hr',80,38],['batting',20,12]]){
    await craft.getByRole('button',{name:'إضافة طبقة'}).click();
    const row=craft.locator('fieldset').last();await row.getByLabel('نوع الحشوة').selectOption(kind);
    await row.getByLabel('سماكة الطبقة (مم)').fill(String(thickness));
    await row.getByLabel(/الكثافة من/).fill(String(density));
  }
  await craft.locator('fieldset').nth(1).getByRole('button',{name:'نقل للأسفل'}).click();
  for(const size of [400,500]){
    await craft.getByRole('button',{name:'إضافة وسادة'}).click();const row=craft.locator('fieldset').last();
    await row.getByLabel('عرض الوسادة (مم)').fill(String(size));await row.getByLabel('ارتفاع الوسادة (مم)').fill('380');await row.getByLabel('سماكة الوسادة (مم)').fill('115');
  }
  await craft.getByRole('button',{name:'رتّب الوسائد'}).click();
  await panel.getByRole('button',{name:'إنشاء هيكل الكنبة'}).click();await page.waitForFunction(()=>model().parameters.seatSupport==='webbing');
  let spec=await page.evaluate(()=>model());assert.equal(spec.parts.some(p=>p.id==='Seat-deck'),false);
  assert.equal(spec.parts.filter(p=>p.id.startsWith('Seat-rim')).length,4);
  assert.deepEqual(spec.sofaBuildUp.layers.map(x=>x.type),['batting','hr']);
  assert.ok(spec.sofaBuildUp.pillows[0].position<spec.sofaBuildUp.pillows[1].position);
  const preview=await page.evaluate(()=>MarkSofaProject.catalogModel(model()));
  assert.equal(preview.parts.filter(p=>p.id.startsWith('Pillow-')).length,2);
  assert.ok(preview.parts.some(p=>p.catalogSoft&&p.finish==='boucle'&&p.finishColor==='#b87a42'&&p.thickness===100));
  assert.equal(preview.parts.filter(p=>p.catalogSoft&&!p.sofaCoverVisual).length,3);assert.equal(spec.parts.some(p=>p.catalogSoft),false);
  const cover=preview.parts.find(p=>p.id==='Cover-Back-frame'),back=spec.parts.find(p=>p.id==='Back-frame');
  assert.deepEqual(cover.outline,back.outline);assert.equal(cover.origin[1]+cover.thickness,back.origin[1]+back.thickness);
  assert.equal(cover.finish,'boucle');assert.equal(cover.finishColor,'#b87a42');
  assert.equal(preview.parts.find(p=>p.id==='Cover-Arm-L').origin[0],0);
  const right=preview.parts.find(p=>p.id==='Cover-Arm-R');assert.equal(right.origin[0]+right.thickness,spec.parameters.width);
  const restored=await page.evaluate(async()=>{const snap=await MarkDesignerProjects.captureCurrent();await MarkDesignerProjects.restoreSnapshot(snap);return model();});
  assert.deepEqual(restored.sofaBuildUp,spec.sofaBuildUp);
  await panel.getByText('قوالب الإسفنج والتنجيد',{exact:true}).click();
  for(const [k,v] of Object.entries({clearWidth:1600,depth:600,quantity:2,gap:0,height:100,foamWidth:0,foamDepth:0,foamHeight:0,seam:12,zip:15}))
    await page.locator('#sofa-shop-'+k).fill(String(v));
  await panel.getByLabel(/راجعت الفتحة بعد/).check();
  const dl=page.waitForEvent('download');await panel.getByRole('button',{name:'تنزيل بطاقة الورشة'}).click();
  const sheet=await fs.readFile(await(await dl).path(),'utf8');
  for(const item of ['Workshop fixture A17','لباد بوليستر','HR','800 × 600 × 20','800 × 600 × 80','38 كغ/م³','وسادة ظهر 2','أشرطة مطاطية'])assert.ok(sheet.includes(item),item);
  await page.locator('#sofa-shop-height').fill('110');await panel.getByLabel(/راجعت الفتحة بعد/).click();
  assert.equal(await panel.getByRole('button',{name:'تنزيل بطاقة الورشة'}).isDisabled(),true);
  await craft.getByRole('button',{name:'حذف الوسادة'}).last().click();
  await panel.getByRole('button',{name:'إنشاء هيكل الكنبة'}).click();
  await page.waitForFunction(()=>model().sofaBuildUp.pillows.length===1);
  const after=await page.evaluate(()=>MarkSofaProject.catalogModel(model()));
  assert.equal(after.parts.filter(p=>p.id.startsWith('Pillow-')).length,1);
  assert.equal(after.parts.filter(p=>p.catalogSoft).length,preview.parts.filter(p=>p.catalogSoft).length-1);
  await craft.getByLabel('مظهر الهيكل في التجميع').selectOption('exposed');
  await panel.getByRole('button',{name:'إنشاء هيكل الكنبة'}).click();
  await page.waitForFunction(()=>model().sofaBuildUp.frameCover==='exposed');
  const open=await page.evaluate(()=>({cad:model().parts,visual:MarkSofaProject.catalogModel(model()).parts}));
  assert.deepEqual(open.cad,spec.parts);assert.equal(open.visual.some(p=>p.sofaCoverVisual),false);
  assert.ok(open.visual.some(p=>p.id==='Back-frame'));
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
