const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const markShellPromptsSeen=require('./fixtures/seen-shell-prompts.cjs');

for(const engine of [chromium,webkit])test(engine.name()+' commits the toolbar once, skips scrolling at the top and resets a scrolled page',async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block',locale:'ar'});
  const root=path.resolve(__dirname,'..');
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await markShellPromptsSeen(page);
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://card.test')return route.abort();
    const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{return await route.fulfill({path:file});}
    catch{return route.fulfill({status:404,body:''});}
  });
  await page.goto('https://card.test/',{waitUntil:'domcontentloaded'});
  await page.locator('#wfStartupCover').waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.querySelector('#wfNotificationsButton')&&typeof window.showPage==='function');
  const measured=await page.evaluate(async()=>{
    const frame=()=>new Promise(done=>requestAnimationFrame(done));
    const original=window.scrollTo,rects=Element.prototype.getClientRects;
    const viewed=[],attempts=[];
    window.showPage('dashboard');
    await frame();await frame();
    original.call(window,0,0);
    window.scrollTo=function(...args){attempts.push(args[0]);return original.apply(this,args);};
    Element.prototype.getClientRects=function(){
      if(this.matches('.wf-heading-row,.wf-label-toolbar'))viewed.push(this.closest('.page')?.id);
      return rects.call(this);
    };
    const states=[];
    for(const route of ['companies','products','dashboard','products']){
      window.showPage(route);
      states.push(document.querySelector('.page.active')?.id);
    }
    const count=attempts.length;
    const early=viewed.slice();
    Element.prototype.getClientRects=rects;
    window.scrollTo=original;
    await frame();await frame();
    const bell=document.querySelector('#wfNotificationsButton');
    const toolbar=bell?.closest('.page')?.id;
    const page=document.querySelector('.page.active');
    page.style.minHeight='3000px';
    original.call(window,0,550);
    await frame();
    const y=window.scrollY;
    window.showPage('dashboard');
    await frame();await frame();
    return {states,count,early,toolbar,y,top:window.scrollY,home:bell?.dataset.location,buttons:document.querySelectorAll('#wfNotificationsButton').length};
  });
  assert.deepEqual(measured.states,['page-companies','page-products','page-dashboard','page-products']);
  assert.equal(measured.count,0,JSON.stringify(measured));
  assert.deepEqual(measured.early,[],JSON.stringify(measured));
  assert.equal(measured.toolbar,'page-products',JSON.stringify(measured));
  assert(measured.y>0,JSON.stringify(measured));
  assert.equal(measured.top,0);
  assert.equal(measured.home,'dashboard');
  assert.equal(measured.buttons,1);
  assert.deepEqual(errors,[]);
});
