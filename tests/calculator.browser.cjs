const {chromium,webkit}=require('playwright');
const path=require('node:path');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..');
async function check(engine,app){
 const browser=await engine.launch();
 try {
 const page=await browser.newPage({locale:'ar',serviceWorkers:'block',hasTouch:true,reducedMotion:app==='accounting'?'reduce':'no-preference'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(6000);
 if(!process.env.TEST_URL) await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!=='https://workspace.test') return route.abort();
   const file=path.resolve(base,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
   if(!file.startsWith(base+path.sep))return route.abort();
   try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
 });
 else await page.route('https://**/*',route=>new URL(route.request().url()).origin===new URL(process.env.TEST_URL).origin?route.continue():route.abort());
 await seen(page);
 await page.goto(process.env.TEST_URL||'https://workspace.test/'+app+'/');
 await page.locator('#mkWork').waitFor();
 await page.locator('#wfStartupCover').waitFor({state:'hidden'});
 await page.evaluate(()=>document.fonts.ready);
 await page.context().setOffline(true);
 await page.evaluate(()=>{S.usdTry=40;S.usdEur=.8;});
 for(const size of [[320,568],[390,844],[768,1024],[1280,800],[844,390],[667,375]]){
  await page.setViewportSize({width:size[0],height:size[1]});
  await page.evaluate(()=>openCurrCalc('usd-try'));await page.waitForTimeout(300);
  const metrics=await page.locator('.curr-calc-body').evaluate(el=>({sh:el.scrollHeight,ch:el.clientHeight,sw:el.scrollWidth,cw:el.clientWidth}));
  assert(metrics.sh<=metrics.ch+1,JSON.stringify({size,metrics}));assert(metrics.sw<=metrics.cw+1);
  const footer=await page.locator('.curr-calc-footer').boundingBox();assert(footer.y+footer.height<=size[1]);
  await page.locator('[data-key="1"]').tap();await page.locator('[data-key="00"]').click();
  assert.equal(await page.locator('#ccInput').inputValue(),'100');assert.equal(await page.locator('#ccResult').innerText(),'₺4,000.00');
  await page.locator('[data-key="."]').click();await page.locator('[data-key="5"]').click();
  assert.equal(await page.locator('#ccResult').innerText(),'₺4,020.00');
  await page.locator('[data-key="⌫"]').click();assert.equal(await page.locator('#ccInput').inputValue(),'100.');
  await page.locator('#ccInput').fill('1250');
  assert(await page.locator('#ccResult').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'clipped amount '+size);
  await page.keyboard.press('Escape');assert(!(await page.locator('#currCalcModal').getAttribute('class')).includes('open'));
 }
 for(const [key,expected] of [['usd-try','₺4,000.00'],['usd-eur','€80.0000'],['try-usd','$2.5000'],['eur-usd','$125.0000'],['eur-try','₺5,000.00'],['try-eur','€2.0000']]){
  await page.evaluate(k=>openCurrCalc(k),key);await page.locator('#ccInput').fill('100');assert.equal(await page.locator('#ccResult').innerText(),expected);
 }
 await page.locator('#ccInput').fill('٠');assert.equal(await page.locator('#ccResult').innerText(),'€0.0000');
 await page.locator('#ccInput').fill('12,5');assert.equal(await page.locator('#ccInput').inputValue(),'12.5');
 await page.locator('#ccInput').fill('NaN');assert.equal(await page.locator('#ccInput').inputValue(),'12.5');
 await page.evaluate(()=>{S.usdTry=0;calcCurrencyModal()});assert.equal(await page.locator('#ccResult').innerText(),'—');
 await page.evaluate(()=>{S.usdEur=null;S.usdTry=40;openCurrCalc('usd-try');});
 const amount=page.locator('#ccInput'), output=page.locator('#ccResult');
 for(const text of ['١٬٢٣٤٫٥٠','1.234,50','1,234.50','۱ ۲۳۴,۵۰']){
   await amount.fill(text);
   assert.equal(await output.innerText(),'₺49,380.00');
 }
 await page.locator('#cc-to').selectOption('EUR');
 assert.equal(await output.innerText(),'—');
 assert(await page.locator('.cc-copy-result').isDisabled());
 await page.evaluate(()=>{S.usdEur=.8;S.usdTry=null;calcCurrencyModal();});
 assert.equal(await output.innerText(),'€987.6000');
 await page.locator('#cc-from').selectOption('EUR');
 assert.equal(await amount.inputValue(),'1234.50');
 assert.equal(await output.innerText(),'$1,543.1250');
 await page.evaluate(()=>{for(let i=0;i<25;i++)document.querySelector('.cc-swap').click();});
 assert.equal(await output.innerText(),'€987.6000');
 await page.evaluate(()=>{S.usdTry=1.005;S.settings.manualUsdTry=1.005;openCurrCalc('usd-try');});
 await amount.fill('1');assert.equal(await output.innerText(),'₺1.01');
 await amount.fill('99999999999999.999999');assert.equal(await output.innerText(),'₺100,500,000,000,000.00');
 assert(await output.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'clipped long amount');
 assert.equal(await page.locator('.cc-rate-stamp').innerText(),'سعر يدوي');
 await page.locator('#ccQuickBtns button[data-amount="100"]').tap();
 assert.equal(await output.innerText(),'₺100.50');
 assert.equal(await page.locator('#ccQuickBtns [aria-pressed=true]').count(),1);
 await page.locator('.curr-calc-footer .btn-s').tap();
 assert.equal(await amount.inputValue(),'');assert(await page.locator('.cc-copy-result').isDisabled());
 await page.evaluate(()=>{S.settings.manualUsdTry=0;});
 await page.setViewportSize({width:320,height:568});
 for(const lang of ['ar','tr','en','fr','ru']){
   await page.evaluate(l=>{setLang(l);openCurrCalc('try-usd');setCCInput(100000)},lang);
   assert(await page.locator('[data-key="⌫"]').getAttribute('aria-label'));
   assert(await page.locator('#cc-from').getAttribute('aria-label'));
   assert(await page.locator('.curr-calc-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1),'overflow '+lang);
 }
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>{S.usdTry=40;setLang('ar');openCurrCalc('usd-try');setCCInput(1250)});await page.waitForTimeout(300);if(process.env.CALC_SCREENSHOTS)await page.screenshot({path:'work/calc-'+app+'.png'});
 await page.evaluate(()=>toggleTheme());if(process.env.CALC_SCREENSHOTS)await page.screenshot({path:'work/calc-dark-'+app+'.png'});
 assert.deepEqual(errors,[]);console.log('PASS',engine.name(),app,'offline, six sizes and pairs, quick swap, localized input, exact rounding, invalid rates, Escape, five languages and themes');
 } finally {await browser.close();}
}
Promise.all([check(chromium,'accounting'),check(webkit,'showroom')]).catch(e=>{console.error(e);process.exitCode=1;});
