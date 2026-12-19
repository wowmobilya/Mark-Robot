'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),pw=require('playwright');
const base=path.resolve(__dirname,'../modules/business-apps')+'/';
const example={
 accounting:['بدي أعرف أجر ألواح CNC',0],management:['كم مقعد متاح للدعوات',0],showroom:['سعر القطع بعد الخصم',0],chat:['شو بدو الزبون الجديد',0]
};
for(const e of ['chromium','webkit'])test('WOW Robot Arabic intent search, exact estimates, drafts and session lock / '+e,async()=>{
 const b=await pw[e].launch();
 try{
 for(const app of Object.keys(example)){
 const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:320,height:680},reducedMotion:e==='webkit'?'reduce':'no-preference'});const errors=[];
 p.setDefaultTimeout(8000);p.on('pageerror',x=>errors.push(x.message));
 await p.route('**/*',r=>r.abort());
 await p.setContent('<html lang="ar" dir="rtl" data-wf-account-state="ready"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font-family:Arial}</style></html>');
 await p.evaluate(a=>{window.WFAndroidEdition={management:a==='management'};window.WFMarkChatApp=a==='chat';window.WFBusinessApp=a;window.WFAccountAccess={appAllowed:()=>true,can:()=>true,actor:()=>({id:'test'})}},app);
 await p.addStyleTag({path:base+'robot.css'});await p.addScriptTag({path:base+'robot.js'});
 await p.evaluate(()=>{const lib=window.WOWRobot;window.WOWRobot={...lib,register:(a,x)=>{window.testCatalog=x;lib.register(a,x);}};});
 await p.addScriptTag({path:base+'robot-catalog.js'});
 await p.evaluate(()=>WOWRobot.open());const page=p.locator('#wowRobot');
 assert(await page.isVisible());const rows=await p.evaluate(()=>window.testCatalog);
 const snap=async k=>{assert(await page.evaluate(el=>[el,...el.querySelectorAll('.wr-list,.wr-page')].every(n=>n.scrollWidth<=n.clientWidth+2)));if(process.env.WOW_ROBOT_SHOTS)await p.screenshot({path:process.env.WOW_ROBOT_SHOTS+'/robot-'+app+'-'+e+'-'+k+'.png'});};
 await snap('list');
 const search=p.locator('.wr-query');await search.fill(example[app][0]);await p.waitForTimeout(170);
 await p.waitForFunction(()=>document.querySelector('.wr-count').textContent.includes('اقتراحات'));
 assert.equal(await page.locator('.wr-card').first().getAttribute('data-tool'),String(example[app][1]));
 await search.fill(rows[0][0]);await p.waitForTimeout(125);await p.locator('[data-tool="0"]').tap();
 const fields=p.locator('.wr-field input');for(let i=0;i<await fields.count();i++)await fields.nth(i).fill(app==='chat'?'غرفة الجلوس':['١٢','٢٥','١','٢','٣'][i]);
 if(app==='accounting')assert.match(await p.locator('output').innerText(),/^300/);
 if(app==='chat')assert.match(await p.locator('output').innerText(),/غرفة الجلوس/);
 await snap('example');
 await p.keyboard.press('Escape');assert(await search.isVisible());await search.fill('');await p.waitForTimeout(80);
 await p.waitForFunction(()=>document.querySelector('.wr-count').textContent.includes('75'));
 const q=await p.evaluate(({rows,app})=>{
  let more;
  while(more=document.querySelector('.wr-more'))more.click();
  const cards=[...document.querySelectorAll('.wr-card')],missing=[];
  cards.forEach((c,i)=>{
   c.click();
   const values=[...document.querySelectorAll('.wr-field input')];
   values.forEach((v,j)=>{v.value=rows[i][5]==='مسودة'?'عرض <img>':'2';v.dispatchEvent(new Event('input'));});
   const output=document.querySelector('output'),a=output.textContent;
   const precise={accounting:{40:[100,99.9,.1,1],54:[1,99.9,1],75:[10,9.9,100]},showroom:{8:[10,9.9,.1]},management:{13:[10,9.9,0,.1]}};
   const args=precise[app]?.[i+1];
   if(args){
    values.forEach((v,j)=>{v.value=String(args[j]);v.dispatchEvent(new Event('input'));});
    if(!output.textContent.startsWith('1 '))missing.push([i+1,output.textContent]);
   }
   if(app==='management'&&[4,40,68].includes(i+1)){
    for(const v of values){v.value='0';v.dispatchEvent(new Event('input'));}
    if(!document.querySelector('.wr-copy').hidden)missing.push([i+1,'No data']);
   }
   if(values.length!==rows[i][3].split('|').length||/undefined|Infinity|NaN|\{[a-e]\}|أكمل/.test(a)||document.querySelector('output img'))missing.push(i);
   document.querySelector('.wr-icon').click();
  });
  return [cards.length,missing];
 },{rows,app});
 assert.deepEqual(q,[75,[]]);
 await search.fill('١٦');await p.evaluate(()=>{document.documentElement.dataset.wfAccountState='locked'});await page.waitFor({state:'detached'});await p.evaluate(()=>WOWRobot.open());assert.equal(await page.count(),0);assert.deepEqual(errors,[]);
 console.log('PASS',app,e,'75 detail forms, scope lock');await p.close();
 }
 }finally{await b.close();}
});