'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
async function fixture(t){
 const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium,browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM_PATH}:{});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 const scripts=['cad-core.js','cad-copy.js','cad-recipe-core.js','platform/manufacturing-control.js'];
 const style='platform/manufacturing-control.css';
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<link rel="stylesheet" href="/'+style+'"></head><body style="margin:0"><div id="host"></div>'+
  scripts.map(src=>'<script src="/'+src+'"></script>').join('')+'</body></html>';
 await page.route('**/*',route=>{
  const file=new URL(route.request().url()).pathname.slice(1);
  if(!file)return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
  if(scripts.includes(file)||file===style||file==='assets/mark-face.svg')return route.fulfill({path:path.join(root,file)});
  return route.abort();
 });
 await page.goto('https://manufacturing.fixture.invalid/');
 await page.evaluate(({a,b})=>{
  window.authority='founder/session';window.calls=[];window.instances=[];window.dirty=false;window.pending=null;window.hold=false;
  window.WFFlowWorkspace={mount(host,opts){host.textContent='Workflow '+opts.adapter.getWorkspaceId();const instance={adapter:opts.adapter,disposed:false,ready:Promise.resolve(true),dispose(){instance.disposed=true;host.replaceChildren();},hasUnsavedChanges:()=>dirty,canLeave:()=>!dirty,updateLanguage(){},refresh(){},openRecipeDraft(recipe){window.recipeDraft=recipe;return true;},go(){}};instances.push(instance);return instance;}};
  window.WFCadWorkspace={mount(host,opts){host.textContent='CAD '+opts.adapter.getWorkspaceId();window.cadAdapter=opts.adapter;return {dispose(){host.replaceChildren();},hasUnsavedChanges:()=>dirty,canLeave:()=>!dirty,updateLanguage(){}};}};
  const request=async(action,payload={})=>{calls.push({action,payload});if(hold&&action==='workflow.context')await new Promise(r=>pending=r);if(action==='company.list')return {companies:[{id:a,name:'Company A',status:'active'},{id:b,name:'Company B',status:'active'}],total:2};if(action==='workflow.context')return {workspaceId:payload.workspaceId,name:payload.workspaceId===a?'Company A':'Company B',products:[{id:7,name:'Panel'}],hasMore:false};if(action==='workflow.recipes')return {items:[],catalog:[{id:'sheet',label:'MDF',unit:'m²'}]};return {ok:true};};
  window.control=WFPlatformManufacturing.mount({host:document.querySelector('#host'),language:'en',request,getScope:()=>authority,companies:[{id:a,name:'Company A',status:'active'},{id:b,name:'Company B',status:'active'}]});
 },{a,b});return page;
}
test('manufacturing administration selects an explicit company and preserves target scope',async t=>{
 const page=await fixture(t);assert.equal(await page.evaluate(()=>instances.length),0);
 await page.getByLabel('Company',{exact:true}).selectOption(a);await page.getByText('Workflow '+a,{exact:true}).waitFor();
 await page.evaluate(()=>instances[0].adapter.request('workflow.status',{},{}));
 assert.equal(await page.evaluate(()=>calls.at(-1).payload.workspaceId),a);
 await page.getByLabel('Company',{exact:true}).selectOption(b);await page.getByText('Workflow '+b,{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>instances[0].disposed),true);
 assert.equal(await page.evaluate(async()=>{try{await instances[0].adapter.request('workflow.run.cancel',{id:'irrelevant'},{});return false;}catch{return true;}}),true);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
});
test('authority lost during company loading never mounts or renders stale company context',async t=>{
 const page=await fixture(t);await page.evaluate(()=>hold=true);await page.getByLabel('Company',{exact:true}).selectOption(a);await page.waitForFunction(()=>pending);
 await page.evaluate(()=>{authority='';pending();});await page.waitForTimeout(20);
 assert.equal(await page.evaluate(()=>instances.length),0);assert.equal(await page.getByText('Workflow '+a,{exact:true}).count(),0);
});
test('CAD handoff becomes an explicit recipe draft for the same company and compatible unit',async t=>{
 const page=await fixture(t);await page.getByLabel('Company',{exact:true}).selectOption(a);await page.getByText('Workflow '+a,{exact:true}).waitFor();
 await page.getByRole('button',{name:'Mark CAD',exact:true}).click();await page.getByText('CAD '+a,{exact:true}).waitFor();
 assert.deepEqual(await page.evaluate(()=>cadAdapter.getProducts()),[{id:7,name:'Panel'}]);
 assert.deepEqual(await page.evaluate(()=>cadAdapter.getRecipeChoices()),{models:[{id:7,name:'Panel'}],materials:[{id:'sheet',name:'MDF',unit:'m²'}]});
 await page.evaluate(async()=>{await cadAdapter.onRecipeHandoff({modelId:7,projectName:'Panel design',lines:[{materialId:'sheet',areaM2:'0.5',parts:2}]},{assertAuthorized(){}});});
 assert.deepEqual(await page.evaluate(()=>recipeDraft),{productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',components:[{id:'cad-1',catalogId:'sheet',label:'MDF',unit:'m²',quantity:'0.5'}]});
 assert.equal(await page.evaluate(()=>calls.some(c=>c.action==='workflow.recipe.save')),false);
});
test('company switching does not silently discard an active draft',async t=>{
 const page=await fixture(t);await page.getByLabel('Company',{exact:true}).selectOption(a);await page.getByText('Workflow '+a,{exact:true}).waitFor();await page.evaluate(()=>dirty=true);
 await page.getByLabel('Company',{exact:true}).selectOption(b);
 assert.equal(await page.getByLabel('Company',{exact:true}).inputValue(),a);assert.equal(await page.evaluate(()=>instances.length),1);
});
