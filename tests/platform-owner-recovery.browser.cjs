const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const launch=()=>process.env.BROWSER_ENGINE==='webkit'?webkit.launch({headless:true}):chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium'});
async function fixture(t,uncertain=false){
 const browser=await launch();t.after(()=>browser.close());
 const context=await browser.newContext({locale:'en-US'}),page=await context.newPage();
 const requests=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.hostname!=='recovery.invalid')return route.abort();
  if(url.pathname==='/service'){
   requests.push(route.request().postDataJSON());
   return uncertain?route.abort('connectionreset'):route.fulfill({json:{ok:true,changed:true}});
  }
  if(url.pathname.endsWith('/wow-cloud-config.js'))return route.fulfill({contentType:'application/javascript',body:"window.WOW_CLOUD_CONFIG={endpoint:'/service',publishableKey:'local-fixture'}"});
  const file=url.pathname.slice(1);
  if(!['platform/recover.html','platform/recover.js','ui-identity.css','platform/dashboard.css'].includes(file))return route.abort();
  return route.fulfill({path:path.join(__dirname,'..',file)});
 });
 await page.goto('https://recovery.invalid/platform/recover.html?request=12345678-1234-4123-8123-123456789abc#token_hash=fixture-proof');
 assert.equal(page.url(),'https://recovery.invalid/platform/recover.html','proof leaves the address bar');
 await page.locator('#pass').fill('A-private-fixture-password');
 return {page,context,requests};
}
test('an offline owner recovery keeps the one-time proof and form until an explicit online submission',async t=>{
 const {page,context,requests}=await fixture(t);
 await context.setOffline(true);await page.locator('#save').click();
 assert.equal(await page.locator('#reset').isVisible(),true);
 assert.equal(await page.locator('#save').isEnabled(),true);
 assert.equal(await page.locator('#pass').inputValue(),'A-private-fixture-password');
 assert.equal(requests.length,0,'known offline input never begins a one-time password mutation');
 await context.setOffline(false);
 assert.equal(requests.length,0,'reconnection never submits without the user');
 await page.locator('#save').click();
 await page.getByText('Password changed. Sign in again.',{exact:true}).waitFor();
 assert.equal(requests.length,1);assert.equal(requests[0].action,'auth.platformOwnerRecovery');
 assert.equal(requests[0].tokenHash,'fixture-proof');
 assert.equal(await page.locator('#reset').isVisible(),false);
 assert.equal(await page.locator('#pass').inputValue(),'');
});
test('an uncertain owner recovery submission is not automatically replayed',async t=>{
 const {page,context,requests}=await fixture(t,true);
 await page.locator('#save').click();
 await page.getByText('Recovery failed. Request a new link.',{exact:true}).waitFor();
 assert.equal(await page.locator('#reset').isVisible(),false);assert.equal(requests.length,1);
 await context.setOffline(true);await context.setOffline(false);
 assert.equal(requests.length,1);assert.equal(await page.locator('#pass').inputValue(),'');
});
