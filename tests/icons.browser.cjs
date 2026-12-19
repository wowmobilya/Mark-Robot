const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1280,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await require('./fixtures/seen-shell-prompts.cjs')(page);
 await page.goto(process.env.TEST_URL||'http://127.0.0.1:3010/',{waitUntil:'load'});await page.waitForTimeout(500);await page.evaluate(()=>{wfBackupCloseRestoreModal();showPage('dashboard')});await page.waitForTimeout(250);
 const verifyIcons=async (selector,min)=>{
  const counts=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>n.querySelectorAll('svg').length));
  assert(counts.length>=min,selector+' is missing controls');
  assert(counts.every(n=>n===1),selector+' must show exactly one icon per control');
 };
 await verifyIcons('#sidebar .nav-icon',51);await verifyIcons('.stat-icon',7);
 const pairs=await page.locator('.curr-item .curr-flag').evaluateAll(es=>es.map(e=>[e.closest('.curr-item').querySelector('.curr-label').textContent.trim(),e.querySelector('.wf-ui-icon').dataset.wfUiIcon]));
 assert.deepEqual(pairs.map(([pair])=>pair).sort(),['EUR → TRY','EUR → USD','TRY → EUR','TRY → USD','USD → EUR','USD → TRY']);
 for(const [pair,symbol] of pairs)assert.equal(symbol,({USD:'dollar-sign',EUR:'euro',TRY:'turkish-lira'})[pair.slice(0,3)]);
 for(const lang of ['ar','tr','en','fr','ru']){await page.evaluate(l=>setLang(l),lang);await page.waitForTimeout(100);await verifyIcons('#sidebar .nav-icon',51);assert.equal(await page.locator('.curr-flag svg').count(),6);assert.equal(await page.locator('.wf-language-card svg').count(),5);}
 await page.evaluate(()=>{S.products=[{id:10,name:'🛋️ Personal model',type:'coffee_table',priceUSD:10,priceA:10,priceB:8,priceC:7}];showPage('products')});await page.waitForTimeout(250);
 assert.equal(await page.evaluate(()=>S.products[0].name),'🛋️ Personal model');assert((await page.locator('#prGrid').innerText()).includes('🛋️ Personal model'));
 // The Mark shell exposes five illustrated actions and a text-only model files
 // command. Check the expanded card, including the actions hidden at rest.
 const toggle=page.locator('#prGrid .wow-product-actions');
 const tray=page.locator('#prGrid .pr-card-new-actions');
 assert.equal(await toggle.getAttribute('aria-controls'),await tray.getAttribute('id'));
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 await toggle.press('Enter');
 assert.equal(await toggle.getAttribute('aria-expanded'),'true');
 const actions=tray.locator('button');
 assert.equal(await actions.count(),6);
 assert.equal(await tray.getByRole('button',{name:/\p{L}/u}).count(),6,'all six product actions have accessible names');
 const files=tray.locator('button[data-model-files]');
 assert.match(await files.innerText(),/\p{L}/u,'model files must have a visible label');
 assert.equal(await files.locator('svg').count(),0);
 await verifyIcons('#prGrid .pr-card-new-actions button:not([data-model-files])',5);
 assert.equal(await tray.locator('button svg[aria-hidden="true"]:visible').count(),5);
 await files.press('Escape');
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 assert(await toggle.evaluate(el=>document.activeElement===el),'Escape returns focus to the product actions toggle');
 for(const v of [{width:1024,height:768},{width:390,height:844}]){await page.setViewportSize(v);await page.evaluate(()=>showPage('dashboard'));await page.waitForTimeout(300);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await page.locator('.bnav-icon svg').count(),5);}
 await page.evaluate(()=>toggleTheme());await page.waitForTimeout(200);assert.equal(await page.locator('#themeBtn svg').count(),1);await page.evaluate(()=>toggleTheme());
 assert.deepEqual(errors,[]);await browser.close();console.log('PASS navigation, currencies, five languages, saved product names, dark theme and mobile/tablet icons');
})().catch(e=>{console.error(e);process.exit(1)});
