'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'../mark-designer/web');
const analysis={source:'ollama_local',model:'fixture-vision',family:'coffee_table',
  view:'recognizable',shape:'rounded',style:'traditional',features:['tabletop','shelves']};

async function designer(t){
  const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  const files=[];
  await page.route('https://designer.test/**',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/api/photo-vision'){
      files.push(route.request().postDataBuffer());
      return route.fulfill({json:{analysis}});
    }
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{jobs:[],items:[],examples:[]}});
    try{return await route.fulfill({path:path.join(root,url.pathname==='/'?'index.html':url.pathname.slice(1))});}
    catch{return route.fulfill({status:404,body:''});}
  });
  await page.goto('https://designer.test/');
  return {page,files};
}

test('photo evidence produces editable shelves and seat cushions, with typed geometry overriding inferred shape',async t=>{
  const {page}=await designer(t);
  const result=await page.evaluate(hints=>{
    const build=(family,i,brief,evidence)=>MarkDesignerVariants.build(family,i,{dimensions_mm:{},assembly:[],...brief},evidence);
    const a=build('coffee_table',0,{},hints),b=build('coffee_table',1,{},hints);
    const explicit=build('coffee_table',0,{shape:'oval',instructions:'بدون رفوف',dimensions_mm:{width:1320,depth:620}},hints);
    const seat=build('sofa_frame',0,{}, {...hints,family:'sofa_frame',features:['cushions','multiple_seats']});
    const unknown=build('coffee_table',0,{}, {...hints,view:'unclear'});
    const top=model=>model.parts.find(part=>part.id==='Top-1');
    const shelf=model=>model.parts.find(part=>part.id==='Open-shelf-1');
    return {shape:a.parameters.shape,shelf:shelf(a),different:shelf(b).origin[2]!==shelf(a).origin[2],
      explicit:[explicit.parameters.width,explicit.parameters.depth,top(explicit).outline.length,!!shelf(explicit)],
      cushions:seat.parts.filter(part=>part.id.startsWith('Seat-cushion-')).map(part=>part.thickness),
      unknown:[unknown.parameters.shape,!!shelf(unknown)]};
  },analysis);
  assert.equal(result.shape,'rounded_rectangle');assert.ok(result.shelf.outline.length>=4);
  assert.ok(result.different);assert.deepEqual(result.explicit,[1320,620,64,false]);
  assert.ok(result.cushions.length>=2&&result.cushions.every(n=>n>0));
  assert.deepEqual(result.unknown,['rectangular',false]);
});

for(const analyze of [true,false])test('photo to editable drawing with '+(analyze?'workshop vision results':'local pixels and manual settings'),async t=>{
  const {page,files}=await designer(t);
  const image=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=160;c.height=100;
    const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,160,100);
    g.fillStyle='#296582';g.fillRect(25,22,110,18);g.fillRect(32,40,10,38);g.fillRect(118,40,10,38);
    return c.toDataURL().split(',')[1];
  });
  await page.locator('#designerVariants').evaluate(fold=>{for(let n=fold;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;});
  const before=await page.locator('#parts').inputValue();
  await page.locator('#variantReference').setInputFiles({name:'reference.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});
  if(!analyze)await page.locator('#variantFamily').selectOption('coffee_table');
  await page.locator('#variantCount').fill('2');
  await page.locator('#variantBrief').fill('عرض 1320 مم عمق 620 مم ارتفاع 450 مم مع رف');
  await page.locator('#generateVariants').evaluate(b=>b.click());
  const cards=page.locator('#variantResults article');
  await cards.nth(1).waitFor({state:'attached'});
  assert.equal(await cards.count(),2);
  if(analyze)assert.ok(files[0].includes(Buffer.from('reference.png')));
  const link=await cards.first().locator('.variant-room-link').getAttribute('href');
  const url=new URL(link);
  assert.equal(url.origin,'https://designer.test');
  assert.equal(url.pathname,'/room-ar.html');
  const roomParts=JSON.parse(Buffer.from(url.hash.slice(7),'base64url').toString('utf8'));
  assert.ok(roomParts.some(part=>part.finishColor==='#296582'),'viewer carries the selected finish');
  assert.equal(await page.locator('#parts').inputValue(),before);
  assert.ok(await cards.first().locator('polygon[fill="#296582"]').count()>0);
  await cards.first().locator('button').last().evaluate(b=>b.click());
  await page.waitForFunction(()=>JSON.parse(document.querySelector('#parts').value).some(p=>p.id==='Open-shelf-1'));
  assert.equal(await page.locator('#width').inputValue(),'1320');assert.equal(await page.locator('#depth').inputValue(),'620');
  const parts=JSON.parse(await page.locator('#parts').inputValue());
  assert.equal(parts.find(p=>p.id==='Top-1').finishColor,'#296582');
  parts.find(p=>p.id==='Open-shelf-1').origin[2]+=35;
  await page.locator('#parts').evaluate((field,value)=>{field.value=value;},JSON.stringify(parts));
  await page.locator('#applyParts').evaluate(b=>b.click());
  assert.deepEqual(await page.evaluate(()=>model().parts),parts);
  assert.equal(files.length,analyze?1:0);
});
