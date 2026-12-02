'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const web=path.resolve(__dirname,'../mark-designer/web');
const record={systemNumber:'O123',accessionNumber:'W.12-1919',objectType:'Armchair',titles:[{title:'Oak armchair'}],
  dimensions:[{dimension:'Width',value:'53.4',unit:'cm',qualifier:'approx.',part:'seat',note:'between arms'}],
  materials:[{text:'oak'}],artistMakerPerson:[{name:{text:'Example maker'}}],productionDates:[{date:{text:'1919'}}]};
async function studio(t,width,height,answer){
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<=1024});
  page.setDefaultTimeout(5500);
  await page.route('https://museum-studio.test/**',async route=>{
    const file=path.resolve(web,'.'+new URL(route.request().url()).pathname);
    if(!file.startsWith(web+path.sep))return route.abort();
    try{await fs.access(file);return route.fulfill({path:file});}
    catch{return route.fulfill({status:404,body:''});}
  });
  await page.route('https://api.vam.ac.uk/**',answer);
  await page.goto('https://museum-studio.test/index.html');
  await page.locator('#studioLanguage').selectOption('en');
  await page.locator('#family').selectOption('armchair_frame');
  await page.locator('#filesTool').click();await page.locator('#workshopIdeas>summary').click();
  return page;
}
test('museum search uses only the furniture category and public record IDs, keeps original measures and localizes in place',async t=>{
  const requests=[];
  const page=await studio(t,1440,900,async route=>{
    const req=route.request(),url=new URL(req.url());requests.push(url);
    assert.equal(req.method(),'GET');assert.equal(req.postData(),null);assert.equal(req.headers().referer,undefined);
    if(url.pathname.endsWith('/search')){
      assert.deepEqual([...url.searchParams],[['q_object_name','armchair'],['page_size','3']]);
      return route.fulfill({json:{records:[{systemNumber:'O123',objectType:'Armchair'},{systemNumber:'O123',objectType:'Armchair'},{systemNumber:'O433',objectType:'Drawing'}]}});
    }
    assert.equal(url.pathname,'/v2/museumobject/O123');return route.fulfill({json:{record}});
  });
  const lookup=page.locator('#searchMuseumCatalog'),result=page.locator('#museumRecords');
  await page.locator('#workshopIdeasQuery').fill('private workshop photo name 784');
  assert.equal(requests.length,0);await lookup.click();await result.getByText('Oak armchair').waitFor();
  assert.equal(await result.locator('article').count(),1);assert.match(await result.innerText(),/Width approx. 53.4 cm seat between arms/);
  for(const value of ['oak','Example maker','1919','W.12-1919'])await result.getByText(value,{exact:true}).waitFor();
  assert.equal(await result.locator('a').getAttribute('href'),'https://collections.vam.ac.uk/item/O123/');
  for(const [lang,category] of [['ar','فئة البحث في المتحف'],['tr','Müze arama kategorisi'],['fr','Catégorie recherchée au musée'],['ru','Категория музейного поиска']]){
    await page.locator('#studioLanguage').selectOption(lang);
    assert.ok((await page.locator('#catalogueLookup').innerText()).includes(category));
    assert.match(await result.innerText(),/W.12-1919/);
  }
  await lookup.click();assert.equal(requests.length,2);
});
test('catalog retries failed lookups, filters incomplete material and never reuses a result from another family',async t=>{
  let attempt=0,resolveOld;
  const oldRequest=new Promise(r=>{resolveOld=r;});const topics=[];
  const page=await studio(t,390,844,async route=>{
    const url=new URL(route.request().url());
    if(url.pathname.endsWith('/search')){
      const q=url.searchParams.get('q_object_name');topics.push(q);
      if(q==='armchair'&&++attempt===1)return route.fulfill({status:503});
      if(q==='armchair'&&attempt===3)await oldRequest;
      return route.fulfill({json:{records:[{systemNumber:'O123',objectType:q}]}});
    }
    return route.fulfill({json:{record:{...record,materials:[]}}});
  });
  const button=page.locator('#searchMuseumCatalog'),status=page.locator('#catalogueLookup [role=status]');
  await button.click();await status.getByText(/Could not reach/).waitFor();
  await button.click();await status.getByText(/No furniture records/).waitFor();
  assert.equal(await page.locator('#museumRecords article').count(),0);
  assert.ok(await page.locator('#catalogueLookup').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await page.clock.install();await page.clock.fastForward(16*60*1000);
  await button.click();await status.getByText(/Searching/).waitFor();
  await page.locator('#modelTool').click();await page.locator('#family').selectOption('sofa_frame');await page.locator('#filesTool').click();
  await button.click();await status.getByText(/No furniture records/).waitFor();
  resolveOld();assert.deepEqual(topics,['armchair','armchair','armchair','sofa']);
  assert.match(await page.locator('#catalogueLookup').innerText(),/Museum search category · Sofa/);
});
