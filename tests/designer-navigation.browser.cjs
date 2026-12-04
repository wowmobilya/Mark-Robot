'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://designer-navigation.test';
async function setup(t,viewport,embedded=false){
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport,hasTouch:viewport.width<800,reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  await page.route(origin+'/**',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/host')return route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="en"><body>
      <section id="entry" class="active"><div></div></section><script>
      window.WFCad={canOpen:()=>true};window.WFCloud={getSnapshot:()=>({workspaceId:'fixture',userId:'fixture'})};
      window.WFOperations={locale:()=>document.documentElement.lang,register(config){const page=document.querySelector('#entry');
        window.refresh=config.onLanguage;queueMicrotask(config.onEnter);return {page,body:page.firstElementChild};}};
      window.showPage=name=>document.body.dataset.route=name;</script><script src="/mark-designer-entry.js"></script></body></html>`});
    const file=path.resolve(root,'.'+url.pathname);
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await fs.access(file);return route.fulfill({path:file});}
    catch{return route.fulfill({status:404,body:''});}
  });
  await page.goto(origin+(embedded?'/host':'/mark-designer/web/index.html'));
  const studio=embedded?page.frameLocator('iframe'):page;
  await studio.locator('.studio-ready').waitFor();
  await studio.locator('#photoTab[data-wf-tool-icon=tool-photo]').waitFor({state:'attached'});
  return {page,studio};
}
test('Designer Files exports the current product booklet with its own part geometry',async t=>{
  const {page,studio}=await setup(t,{width:1440,height:900},true);
  await studio.getByRole('tab',{name:'Files'}).click();
  await studio.locator('#modelBooklet').click();
  const dialog=studio.locator('dialog[data-model-booklet]');
  const product=await studio.locator('#name').inputValue();
  assert.equal(await dialog.locator('p').first().textContent(),product);
  await dialog.locator('textarea').fill('Workshop-confirmed sequence');
  const [file]=await Promise.all([page.waitForEvent('download'),dialog.getByRole('button',{name:'Download PDF'}).click()]);
  assert.ok(file.suggestedFilename().includes(product));assert.match(file.suggestedFilename(),/\.pdf$/);
  const raw=await fs.readFile(await file.path());assert.match(raw.toString('latin1'),/\/Type \/Page\b/);
});
test('an active Designer frame sends a validated room model to the native browser bridge',async t=>{
  const {page,studio}=await setup(t,{width:390,height:844},true);
  await page.evaluate(()=>{window.MarkDeviceFiles={postMessage:value=>{window.nativeRoom=JSON.parse(value);}};});
  const trigger=studio.getByRole('button',{name:'Open test room',exact:true});
  await studio.locator('body').evaluate(body=>{
    const button=document.createElement('button');
    button.type='button';button.textContent='Open test room';
    button.onclick=()=>{
      const local=new URL('./room-ar.html#model=YWJj',location.href).href;
      window.rejectedRoom=WFOpenRoomInBrowser('https://example.com/mark-designer/web/room-ar.html#model=YWJj');
      WFOpenRoomInBrowser(local);
    };
    Object.assign(button.style,{position:'fixed',top:'8px',right:'8px',zIndex:'2147483647'});
    body.append(button);
  });
  await trigger.click();
  assert.equal(await studio.locator('body').evaluate(()=>window.rejectedRoom),false);
  assert.deepEqual(await page.evaluate(()=>window.nativeRoom),{
    action:'roomAR',url:origin+'/mark-designer/web/room-ar.html#model=YWJj'
  });
});
test('host language, keyboard tabs, back and forward preserve the draft and chosen preview',async t=>{
  const {page,studio}=await setup(t,{width:1440,height:900},true);
  assert.equal(await studio.locator('#studioLanguage').count(),0);
  const design=studio.getByRole('tab',{name:'Design',exact:true});
  await design.click();
  await studio.locator('#brief').fill('Customer draft');
  await design.focus();await design.press('ArrowDown');
  const parts=studio.getByRole('tab',{name:'Parts'});
  assert.equal(await parts.getAttribute('aria-selected'),'true');
  await parts.press('End');await studio.getByRole('tabpanel',{name:'Files'}).waitFor();
  await studio.getByRole('button',{name:'Reference photo'}).click();
  await studio.getByRole('button',{name:'Back',exact:true}).click();
  await studio.locator('#planPane').waitFor();await studio.getByRole('tabpanel',{name:'Files'}).waitFor();
  await page.evaluate(()=>history.back());await studio.getByRole('tabpanel',{name:'Parts'}).waitFor();
  await page.evaluate(()=>history.forward());await studio.getByRole('tabpanel',{name:'Files'}).waitFor();
  await studio.getByRole('tab',{name:'Files'}).press('Escape');
  await studio.getByRole('tabpanel',{name:'Parts'}).waitFor();
  await studio.getByRole('tab',{name:'Files'}).click();
  for(const [code,label] of [['tr','Dosyalar'],['fr','Fichiers'],['ru','Файлы'],['ar','الملفات']]){
    await page.evaluate(lang=>{document.documentElement.lang=lang;window.refresh();},code);
    await studio.getByRole('tab',{name:label,selected:true}).waitFor();
  }
  assert.equal(await studio.locator('html').getAttribute('dir'),'rtl');
  await studio.getByRole('tab',{name:'التصميم'}).click();
  assert.equal(await studio.locator('#brief').inputValue(),'Customer draft');
  await studio.getByRole('button',{name:'العودة إلى مارك'}).click();
  await page.waitForFunction(()=>document.body.dataset.route==='dashboard'&&!document.querySelector('iframe'));
});
test('phone and tablet navigation preserves the preview and standalone language',async t=>{
  const {page,studio}=await setup(t,{width:390,height:844});
  await studio.locator('#studioLanguage').selectOption('tr');
  await page.getByRole('button',{name:'Referans fotoğrafı'}).click();
  const jump=page.locator('#stageMore>summary');
  await jump.click();await page.getByRole('button',{name:'Dışa aktar',exact:true}).click();
  await page.getByRole('tabpanel',{name:'Dosyalar'}).waitFor();
  assert.equal(await page.evaluate(()=>document.activeElement.id),'filesPanel');
  await page.getByRole('button',{name:'Önizlemeye dön'}).click();
  assert.equal(await page.evaluate(()=>document.activeElement.id),'photoTab');
  assert.equal(await page.locator('#photoPane').isVisible(),true);
  await page.locator('#studioLanguage').selectOption('ar');
  const model=page.getByRole('tab',{name:'التصميم'});
  await model.click();await model.press('ArrowLeft');await page.getByRole('tab',{name:'القطع',selected:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('#studioLanguage').selectOption('fr');
  await page.reload();await page.getByRole('tab',{name:'Conception',selected:true}).waitFor();
  await page.setViewportSize({width:1024,height:768});
  await page.getByRole('tab',{name:'Conception'}).press('ArrowDown');
  await page.getByRole('tab',{name:'Pièces',selected:true}).waitFor();
  await page.getByRole('button',{name:'Photo de référence'}).click();
  await page.evaluate(()=>document.dispatchEvent(new Event('designer-model-updated')));
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#photoPane').isVisible(),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
});

test('reference gallery and fullscreen return to the same slide and view',async t=>{
  const {page}=await setup(t,{width:800,height:1024});
  await page.locator('#studioLanguage').selectOption('en');
  await page.getByText('Organic furniture collection',{exact:true}).click();
  await page.locator('a:has(img[src*="collection-room-trio"])').click();
  const image=page.locator('#galleryPane img');
  await image.waitFor();
  const source=await image.getAttribute('src');
  assert.match(source,/collection-room-trio\.jpg$/);
  const surface=page.locator('#galleryPane .gallery-surface');
  await page.getByRole('button',{name:'Zoom in',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.gallery-zoomed img')?.style.transform.includes('1.35'));
  const box=await surface.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+60,y, {steps:4});await page.mouse.up();
  await page.waitForFunction(()=>new DOMMatrix(getComputedStyle(document.querySelector('.gallery-surface img')).transform).e>10);
  await surface.press('0');
  await page.waitForFunction(()=>!document.querySelector('.gallery-zoomed'));
  const touch=await page.context().newCDPSession(page);
  await touch.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
  const points=(distance)=>[{x:x-distance,y,id:1},{x:x+distance,y,id:2}];
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(28)});
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(62)});
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>new DOMMatrix(getComputedStyle(document.querySelector('.gallery-surface img')).transform).a>1.7);
  await page.getByRole('button',{name:'Fit image',exact:true}).click();await page.mouse.move(x,y);
  await page.mouse.wheel(0,-180);
  await page.waitForFunction(()=>document.querySelector('.gallery-zoomed'));
  await page.getByRole('button',{name:'Reference photo'}).click();
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await image.waitFor();assert.equal(await image.getAttribute('src'),source);
  assert.equal(await surface.evaluate(stage=>stage.classList.contains('gallery-zoomed')),false);
  const count=await page.evaluate(()=>history.state.designerNav.depth);
  await page.getByRole('button',{name:'Fullscreen preview'}).click();
  await page.getByRole('button',{name:'View tools'}).click();
  await page.getByRole('button',{name:'Reference photo'}).click();
  await page.getByRole('button',{name:'Return to studio'}).click();
  await image.waitFor();
  assert.equal(await image.getAttribute('src'),source);
  assert.equal(await page.evaluate(()=>history.state.designerNav.depth),count);
});
test('Android back closes the current Designer action and retains the draft until the studio root is closed', async t=>{
  const {page,studio}=await setup(t,{width:1100,height:850},true);
  const hostBack=()=>page.locator('body > dialog').evaluate(dialog=>dialog.requestClose());
  await studio.getByRole('tab',{name:'Design',exact:true}).click();
  await studio.locator('#brief').fill('Keep my model');
  await studio.getByRole('tab',{name:'Parts',exact:true}).click();
  await studio.locator('#studioCamera').click();
  await studio.locator('#cameraDialog[open]').waitFor();
  await hostBack();
  await studio.locator('#cameraDialog[open]').waitFor({state:'hidden'});
  assert.equal(await page.locator('iframe').count(),1);
  await studio.getByRole('tab',{name:'Parts',selected:true}).waitFor();
  await hostBack();
  await studio.getByRole('tab',{name:'Design',selected:true}).waitFor();
  assert.equal(await studio.locator('#brief').inputValue(),'Keep my model');
  await studio.locator('#immersiveOpen').click();
  await hostBack();
  await studio.locator('.immersive-stage').waitFor({state:'hidden'});
  assert.equal(await page.locator('iframe').count(),1);
  await studio.getByRole('button',{name:'Back to Mark',exact:true}).click();
  await page.waitForFunction(()=>document.body.dataset.route==='dashboard'&&!document.querySelector('iframe'));
});
