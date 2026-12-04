'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

const root=path.resolve(__dirname,'..');
const origin='https://designer-startup.test';
const entry='/mark-designer/web/index.html';
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;

async function setup(t,{javaScriptEnabled=true,intercept=()=>false}={}){
  const browser=await engine.launch(engine===chromium&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:680},hasTouch:true,reducedMotion:'no-preference',
    colorScheme:'light',javaScriptEnabled,serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname==='/host'){
      return route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="fr" data-theme="dark" data-wf-motion="reduced">
        <style>body{margin:0}iframe{display:block;width:100vw;height:100vh;border:0}</style><body><iframe src="${entry}"></iframe></body></html>`});
    }
    if(await intercept(route,url))return;
    const file=path.resolve(root,'.'+url.pathname);
    if(!file.startsWith(root+path.sep))return route.abort();
    try{return await route.fulfill({path:file});}
    catch{return route.fulfill({status:404,body:''});}
  });
  return page;
}

test('embedded Designer paints a themed loading shell while the actual Studio script is delayed',async t=>{
  let release;
  const delay=new Promise(resolve=>{release=resolve;});
  const page=await setup(t,{intercept:async(_route,url)=>{
    if(!url.pathname.endsWith('/studio.js'))return false;
    await delay;return false;
  }});
  t.after(release);
  await page.goto(origin+'/host',{waitUntil:'commit'});
  const studio=page.frameLocator('iframe');
  const cover=studio.locator('#designerStartup');
  await cover.getByText('Préparation de l’espace de conception…',{exact:true}).waitFor();
  assert.equal(await cover.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(17, 25, 35)');
  assert.equal(await cover.locator('.designer-start-pulse').evaluate(node=>node.getAnimations({subtree:true}).length),0);
  const pending=await studio.locator('body').evaluate(body=>{
    const controls=body.querySelector('#name');
    const surfaces=[...body.querySelectorAll(':scope > header,:scope > main')];
    return {ready:body.classList.contains('studio-ready'),surfaces:surfaces.map(node=>{
      const style=getComputedStyle(node);
      return [style.visibility,style.opacity,style.pointerEvents,node.getBoundingClientRect().width>0];
    }),legacyFocusable:controls===document.activeElement,legacyExists:!!controls};
  });
  assert.deepEqual(pending,{ready:false,surfaces:[['hidden','0','none',true],['hidden','0','none',true]],legacyFocusable:false,legacyExists:true});
  assert.equal(await cover.locator('#designerStartupRetry').isVisible(),false);
  release();
  await studio.locator('body.studio-ready').waitFor({state:'attached'});
  await cover.waitFor({state:'hidden'});
  await studio.getByRole('tab',{name:'Conception',exact:true}).waitFor();
  assert.equal(await studio.locator('.studio-stage').isVisible(),true);
});

test('a failed Studio request keeps legacy controls hidden and retry opens the original URL',async t=>{
  let failing=true, denied=0, succeeded=0;
  const page=await setup(t,{intercept:async(route,url)=>{
    if(!url.pathname.endsWith('/studio.js'))return false;
    if(!failing){succeeded++;return false;}
    denied++;
    await route.fulfill({status:404,contentType:'text/plain',body:'Studio unavailable'});return true;
  }});
  await page.addInitScript(()=>localStorage.setItem('mark-designer.language','en'));
  await page.goto(origin+entry+'?fixture=retry',{waitUntil:'commit'});
  const cover=page.locator('#designerStartup');
  await cover.getByText('The design workspace could not open.',{exact:true}).waitFor().catch(async error=>{
    throw Error(error.message+' · '+await page.evaluate(()=>JSON.stringify({
      ready:document.readyState,locale:document.documentElement.lang,failure:document.documentElement.dataset.designerStartup,
      message:document.getElementById('designerStartupMessage')?.textContent,body:document.body.className,
      saved:localStorage.getItem('mark-designer.language')
    })));
  });
  assert.equal(await page.locator('body > main').isVisible(),false);
  assert.equal(await cover.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(245, 246, 248)');
  failing=false;
  await cover.getByRole('button',{name:'Try again',exact:true}).click();
  await page.locator('body.studio-ready').waitFor({state:'attached'});
  await cover.waitFor({state:'hidden'});
  assert.equal(new URL(page.url()).search,'?fixture=retry');
  assert.ok(denied>=1&&succeeded>=1);
});

test('a late successful Studio load recovers after offering Retry',async t=>{
  let release;
  const delay=new Promise(resolve=>{release=resolve;});
  const page=await setup(t,{intercept:async(_route,url)=>{
    if(!url.pathname.endsWith('/studio.js'))return false;
    await delay;return false;
  }});
  t.after(release);
  await page.addInitScript(()=>{
    const schedule=window.setTimeout;
    window.setTimeout=(handler,ms,...args)=>schedule(handler,ms===15000?200:ms,...args);
  });
  await page.goto(origin+entry,{waitUntil:'commit'});
  const cover=page.locator('#designerStartup');
  await cover.locator('#designerStartupRetry').waitFor();
  release();
  await cover.waitFor({state:'hidden'});
  await page.locator('.studio-stage').waitFor();
});

test('Designer without JavaScript explains the requirement without exposing form controls',async t=>{
  const page=await setup(t,{javaScriptEnabled:false});
  await page.goto(origin+entry);
  await page.getByText('فعّل JavaScript ثم أعد تحميل الصفحة لفتح مساحة التصميم.',{exact:true}).waitFor();
  assert.equal(await page.locator('#designerStartupMessage').isVisible(),false);
  assert.equal(await page.locator('body > main').isVisible(),false);
  assert.equal(await page.locator('#designerStartupRetry').isVisible(),false);
});

test('missing Studio CSS leaves the startup gate in place even when Studio JavaScript finishes',async t=>{
  let release;
  const delay=new Promise(resolve=>{release=resolve;});
  const page=await setup(t,{intercept:async(route,url)=>{
    if(!url.pathname.endsWith('/studio.css'))return false;
    await delay;
    await route.fulfill({status:404,contentType:'text/plain',body:'CSS unavailable'});return true;
  }});
  t.after(release);
  await page.goto(origin+entry,{waitUntil:'commit'});
  const legacy=page.locator('body > main[inert][data-designer-gated]');
  await legacy.waitFor({state:'attached'});
  const gate=await legacy.evaluate(node=>[node.style.visibility,node.style.opacity,node.style.pointerEvents]);
  assert.deepEqual(gate,['hidden','0','none']);
  release();
  await page.locator('body.studio-ready').waitFor({state:'attached'});
  await page.locator('#designerStartupRetry').waitFor();
  assert.equal(await page.locator('body > main').isVisible(),false);
});
