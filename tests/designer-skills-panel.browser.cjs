'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://skills.test';
test('approve two models, get a sourced skill, edit, delete, restore, keep accounts apart',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',deviceScaleFactor:2}),errors=[];page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();
    if(url.pathname==='/host')return route.fulfill({contentType:'text/html',body:`<!doctype html><script>window.user='u1';WFCloud={getSnapshot:()=>({workspaceId:'w',userId:window.user})};WFCad={canOpen:()=>true};</script><iframe src="/mark-designer/web/index.html" style="width:370px;height:820px;border:0"></iframe>`});
    try{await route.fulfill({path:path.join(root,url.pathname)});}catch{await route.fulfill({status:404,body:''});}
  });
  await page.goto(origin+'/host');
  const frame=await (await page.waitForSelector('iframe')).contentFrame();await frame.waitForSelector('.studio-ready');
  const set=v=>frame.evaluate(v=>{for(const [id,x] of Object.entries(v)){const f=document.getElementById(id);f.value=x;f.dispatchEvent(new Event('input',{bubbles:true}));}},v);
  await frame.waitForSelector('.skill-seeds',{state:'attached'});
  await frame.evaluate(()=>{for(let n=document.getElementById('workshopSkills');n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;});
  const approve=frame.locator('.skill-approve'),row=k=>frame.locator(`[data-skill="cabinet|${k}"]`);
  await set({family:'cabinet',width:800,depth:400,height:900,thickness:18,joint:'dowels',material:'MDF'});
  await approve.click();assert.match(await row('thickness').innerText(),/اقتراح من موديل واحد/);
  await approve.click();assert.match(await row('thickness').innerText(),/اقتراح من موديل واحد/);
  await set({width:1000});await approve.click();
  const text=await row('joinery').innerText();assert.doesNotMatch(text,/اقتراح/);assert.match(text,/800×400×900.*1000×400×900/);
  assert.deepEqual(await frame.evaluate(()=>MarkSkills.suggest('cabinet')),{joint:'dowels',material:'MDF'});
  await row('thickness').getByText('تعديل').click();await row('thickness').locator('input').fill('25');await row('thickness').getByText('حفظ').click();
  await row('thickness').getByText('استعمل').click();assert.equal(await frame.evaluate(()=>document.getElementById('thickness').value),'25');
  await row('thickness').getByText('حذف').click();assert.equal(await row('thickness').count(),0);
  await frame.getByText('أعد المهارات المحذوفة').click();assert.equal(await row('thickness').count(),1);
  // A default name follows the chosen piece; a typed one stays.
  const name=()=>frame.evaluate(()=>[document.getElementById('name').value,document.getElementById('family').selectedOptions[0].textContent.trim()]);
  await set({name:'طاولة وسط'});await set({family:'console'});let [now,label]=await name();assert.equal(now,label);
  await set({name:'خزانة أبو علي'});await set({family:'cabinet'});assert.equal((await name())[0],'خزانة أبو علي');
  if(process.env.SHOT)await frame.locator('#workshopSkills').screenshot({path:process.env.SHOT});
  const wide=await frame.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.ok(wide<=0);
  await page.evaluate(()=>{window.user='u2';});await frame.waitForFunction(()=>!document.querySelector('[data-skill]'));
  await page.evaluate(()=>{window.user='u1';});await frame.waitForSelector('[data-skill]');
  assert.deepEqual(errors,[]);
});
