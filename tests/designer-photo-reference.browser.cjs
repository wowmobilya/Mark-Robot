'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium,webkit}=require('playwright');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
const root=path.resolve(__dirname,'../mark-designer/web');

async function openDesigner(t,workshop=false){
  const browser=await engine.launch(engine===chromium&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  page.setDefaultTimeout(6000);
  await page.route('https://designer.test/**',async route=>{
    const name=new URL(route.request().url()).pathname.slice(1)||'index.html';
    if(name.startsWith('api/')){
      if(!workshop)return route.fulfill({status:404,body:''});
      const result=name==='api/analyze'?{analysis:{family:'table',source:'local_ai',score:.99,reference_matches:[]}}:{jobs:[],examples:[],items:[]};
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
  assert.ok(await page.locator('#planPane').isVisible());
});
