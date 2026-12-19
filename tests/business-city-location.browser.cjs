'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {chromium,webkit}=require('playwright');
const dart=readFileSync(resolve(__dirname,'../flutter/mark_business/lib/mark_business.dart'),'utf8');
const guard=dart.split("const _locationGuard = r'''")[1].split("'''")[0];

for(const engine of [chromium,webkit])test(engine.name()+' foreground city detection requires the same trusted tap through both permission checks',async()=>{
 const browser=await engine.launch();
 try{
  const page=await browser.newPage({hasTouch:true,viewport:{width:390,height:780}});
  page.setDefaultTimeout(12000);
  await page.route('**/*',route=>route.abort());
  await page.setContent('<html dir="rtl" data-wf-account-state="ready"><body>'+
   '<button data-wow-city-locate><span>تحديد المدينة</span></button>'+
   '<button data-device-action="location" id="outside">Outside</button>'+
   '<dialog id="mark-device-panel"><button data-device-action="location" id="tools">Tools</button></dialog></body></html>');
  await page.evaluate(()=>{
   window.clock=0;
   Object.defineProperty(performance,'now',{value:()=>window.clock});
   window.session={userId:'fixture',workspaceId:'test',authGeneration:1};
   window.WFAccountAccess={isRevalidating:()=>window.revalidating,service:{getSnapshot:()=>window.session}};
   window.city=document.querySelector('[data-wow-city-locate]');
   window.panel=document.querySelector('dialog');
   document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    b.disabled=true;
    if(b===city)b.dataset.locationAction='capture';
   });
  });
  await page.addScriptTag({content:guard});
  for(const app of ['accounting','showroom']){
   const reset=()=>page.evaluate(app=>{
    document.documentElement.dataset.markApp=app;
    document.documentElement.dataset.wfAccountState='ready';
    window.revalidating=false;
    window.clock=0;
    city.style.cssText='';
    city.disabled=false;
    delete city.dataset.locationAction;
   },app);
   const check=(finish,which=app)=>page.evaluate(([id,done])=>window.__wowLocationTap(id,done),[which,finish]);
   const tap=async()=>{await reset();await page.locator('[data-wow-city-locate] span').tap();};
   await reset();
   await page.evaluate(()=>city.click());
   assert.equal(await check(false),false,'synthetic click');
   await tap();
   assert.equal(await check(false),true);
   assert.equal(await check(true),true);
   assert.equal(await check(true),false,'replay');
   await tap();
   assert.equal(await check(false,'chat'),false);
   for(const invalidate of [
    ()=>city.disabled=false,()=>delete city.dataset.locationAction,()=>city.style.visibility='hidden',
    ()=>city.style.opacity='0',()=>document.documentElement.dataset.wfAccountState='locked',
    ()=>window.revalidating=true,()=>window.session.authGeneration++,()=>window.clock=20001
   ]){
    await tap();assert.equal(await check(false),true);
    await page.evaluate(invalidate);
    assert.equal(await check(true),false,String(invalidate));
   }
   await tap();await page.evaluate(()=>window.clock=3001);
   assert.equal(await check(false),false);
   await reset();
   await page.evaluate(()=>document.querySelector('#outside').disabled=false);
   await page.locator('#outside').tap();
   assert.equal(await check(false),false,'device tool outside its dialog');
   await page.evaluate(()=>{document.querySelector('#tools').disabled=false;panel.showModal();});
   await page.locator('#tools').tap();
   assert.equal(await check(false),true);
   assert.equal(await check(true),true);
   await page.evaluate(()=>panel.close());
  }
 }finally{await browser.close();}
});
