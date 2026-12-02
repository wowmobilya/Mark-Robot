'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://mark-workshop.test';

test('workshop lookup, idea reuse and private notes work inside the real designer',async t=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  const requests=[];page.on('request',request=>requests.push([request.url(),request.postData()]));
  await page.route(origin+'/**',async route=>{
    const pathname=new URL(route.request().url()).pathname;
    if(pathname==='/host')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"><body><script>window.user="one";window.WFOperations={locale:()=>document.documentElement.lang};window.WFCad={canOpen:()=>!!window.user};window.WFCloud={getSnapshot:()=>({workspaceId:"shop",userId:window.user})};</script><iframe style="width:100%;height:760px;border:0" src="/mark-designer/web/index.html"></iframe></body></html>'});
    const file=path.resolve(root,'.'+pathname);
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await fs.access(file);return route.fulfill({path:file});}catch{return route.fulfill({status:404,body:''});}
  });
  await page.goto(origin+'/host');
  const studio=page.frameLocator('iframe'),box=studio.locator('#workshopIdeas');
  async function library(){
    await studio.locator('#filesTool').click();
    await box.locator(':scope > summary').click();
  }
  await studio.locator('#family').selectOption('armchair_frame');
  await library();
  const review=studio.locator('#review'),brief=studio.locator('#brief');
  await review.check();
  await studio.locator('#modelTool').click();await brief.fill('Keep my armchair brief');
  await studio.locator('#filesTool').click();
  await box.getByRole('heading',{name:'References for the current wooden armchair frame'}).waitFor();
  assert.match(await box.locator('details summary').first().innerText(),/Exposed sawn/);
  const search=studio.locator('#workshopIdeasQuery'),draft=studio.locator('#workshopIdeaNote');
  await search.pressSequentially('IFD');
  assert.equal(await search.inputValue(),'IFD');
  assert.equal(await brief.inputValue(),'Keep my armchair brief');
  assert.equal(await review.isChecked(),true);
  await box.getByText('Seat foam density and firmness',{exact:true}).click();
  await box.getByRole('button',{name:'Add to assembly steps'}).click();
  assert.match(await studio.locator('#steps').inputValue(),/PFA/);
  assert.equal(await review.isChecked(),false);
  await review.check();
  await box.getByRole('button',{name:'Use idea in a note'}).click();
  assert.match(await draft.inputValue(),/pfa.org/);
  await draft.fill('Workshop private fixture 492');
  await box.getByRole('button',{name:/Save note to/}).click();
  assert.equal(await review.isChecked(),true);
  await page.reload();await library();
  await box.getByText('Workshop private fixture 492',{exact:true}).waitFor();
  await search.fill('fixture 492');await box.getByRole('button',{name:'Remove'}).waitFor();
  await page.evaluate(()=>{window.user='two';});
  await box.getByText('Workshop private fixture 492',{exact:true}).waitFor({state:'detached'});
  await page.evaluate(()=>{window.user='one';});
  await box.getByRole('button',{name:'Remove'}).click();
  await box.getByText('Workshop private fixture 492',{exact:true}).waitFor({state:'detached'});
  assert.equal(requests.some(r=>r.some(v=>v?.includes('fixture 492'))),false);
  const guide=box.getByRole('link',{name:'Workshop guide on GitHub'});
  assert.match(await guide.getAttribute('href'),/\/docs\/workshop-ideas\.md$/);
  for(const [width,height,language,title] of [[1280,900,'fr','Bibliothèque d’idées d’atelier'],[1024,768,'ar','مكتبة أفكار الورشة'],[390,844,'tr','Atölye fikir kütüphanesi']]){
    await page.setViewportSize({width,height});
    await page.evaluate(lang=>{
      document.documentElement.lang=lang;
      const doc=document.querySelector('iframe').contentDocument;
      doc.dispatchEvent(new Event('designer-language-change'));
    },language);
    await box.locator(':scope > summary').filter({hasText:title}).waitFor();
    assert.ok(await box.evaluate(node=>node.getBoundingClientRect().width>0&&node.scrollWidth<=node.clientWidth+1));
  }
  await page.evaluate(()=>{window.user=null;});
  await draft.waitFor({state:'hidden'});
});
