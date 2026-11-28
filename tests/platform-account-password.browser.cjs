'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const {randomUUID}=require('node:crypto');
const repo=path.resolve(__dirname,'..');
const engine=process.env.BROWSER_ENGINE==='webkit'?webkit:chromium;

async function fixture(browser,{language='en',width=390}={}){
  const page=await browser.newPage({viewport:{width,height:844},hasTouch:true});
  page.setDefaultTimeout(5000);
  const company={id:randomUUID(),name:'WOW Test Company'},actorId=randomUUID();
  const accounts=Array.from({length:45},(_,i)=>({id:randomUUID(),name:'Person '+i,username:'person.'+i,role:i===0?'owner':'worker',status:'active',expiresAt:null}));
  accounts[2]={...accounts[2],id:actorId};accounts[3].role='customer';
  const calls=[];let mode='success',pending;
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url());if(u.hostname!=='password.test')return route.abort();
    if(u.pathname==='/service'){
      const body=route.request().postDataJSON();calls.push(body);
      if(body.action==='company.inspect')return route.fulfill({json:{ok:true,readOnly:true,section:'accounts',workspace:company,offset:body.offset,total:accounts.length,items:accounts.slice(body.offset,body.offset+40)}});
      assert.equal(body.action,'company.setAccountPassword');
      if(mode==='deferred')await new Promise(resolve=>{pending=resolve;});
      if(mode==='uncertain')return route.fulfill({status:503,json:{ok:false,error:{code:'PASSWORD_RESET_UNCONFIRMED',sessionsRevoked:true}}});
      return route.fulfill({json:{ok:true,workspaceId:company.id,accountId:body.accountId,changed:true,sessionsRevoked:true}});
    }
    if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="'+language+'" dir="'+(language==='ar'?'rtl':'ltr')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="stylesheet" href="/ui-identity.css"><link rel="stylesheet" href="/platform/account-password.css"><script src="/platform/account-password.js" defer></script></head><body><button id="launcher">Manage</button><p id="result" role="status"></p></body></html>'});
    const file=path.join(repo,u.pathname.slice(1));
    if(!['/ui-identity.css','/platform/account-password.css','/platform/account-password.js'].includes(u.pathname)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
    return route.fulfill({path:file,contentType:u.pathname.endsWith('.css')?'text/css':'application/javascript'});
  });
  await page.addInitScript(()=>{window.clipboardWrites=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{if(window.rejectClipboard)throw Error('denied');window.clipboardWrites.push(value);}}});});
  await page.goto('https://password.test/');
  assert.equal(await page.evaluate(()=>typeof window.WFPlatformAccountPassword?.open),'function','password management exposes its real dialog');
  const open=()=>page.evaluate(({company,actorId,language})=>{
    const request=async(action,params)=>{const response=await fetch('/service',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params})});const result=await response.json();if(!response.ok)throw Object.assign(Error(),{publicCode:result.error.code,sessionsRevoked:result.error.sessionsRevoked===true});return result;};
    window.WFPlatformAccountPassword.open({company,actorId,language,trigger:document.querySelector('#launcher'),request,onSuccess:({username})=>{document.querySelector('#result').textContent='Updated '+username;}});
  },{company,actorId,language});
  await open();await page.locator('.platform-account-password-dialog select option').nth(1).waitFor({state:'attached'});
  return {page,company,accounts,actorId,calls,open,setMode:value=>{mode=value;},release:()=>pending?.()};
}

test('company account password reset requires a selected target, explicit confirmation, and keeps secrets transient',async()=>{
  const browser=await engine.launch(process.env.BROWSER_ENGINE==='webkit'?{headless:true}:{headless:true,executablePath:process.env.CHROMIUM_PATH});
  try{
    const f=await fixture(browser),{page,accounts,calls,company}=f;
    const dialog=page.locator('.platform-account-password-dialog'),select=dialog.locator('select'),inputs=dialog.locator('input[autocomplete="new-password"]');
    const submit=dialog.locator('button[type=submit]'),secret='new password '+randomUUID();
    assert.equal(await select.inputValue(),'');assert.equal(await submit.isDisabled(),true);
    await select.selectOption(accounts[0].id);
    await inputs.nth(0).fill(secret);await inputs.nth(1).fill(secret+' wrong');
    await dialog.locator('input[type=checkbox]').check();assert.equal(await submit.isDisabled(),true);
    await inputs.nth(1).fill(secret);assert.equal(await submit.isEnabled(),true);
    const toggles=dialog.locator('.platform-account-password-reveal');
    await toggles.first().click();assert.equal(await inputs.first().getAttribute('type'),'text');assert.equal(await toggles.first().getAttribute('aria-pressed'),'true');
    await toggles.first().click();assert.equal(await inputs.first().getAttribute('type'),'password');
    await dialog.locator('.platform-account-password-copy').click();assert.deepEqual(await page.evaluate(()=>clipboardWrites),[secret]);
    assert.equal(calls.filter(x=>x.action==='company.setAccountPassword').length,0);
    await submit.click();await dialog.waitFor({state:'detached'});
    const resets=calls.filter(x=>x.action==='company.setAccountPassword');assert.equal(resets.length,1);
    assert.deepEqual(resets[0],{action:'company.setAccountPassword',workspaceId:company.id,accountId:accounts[0].id,newPassword:secret,confirmed:true});
    assert.equal(await page.locator('#result').innerText(),'Updated person.0');
    assert.equal(await page.evaluate(secret=>JSON.stringify([Object.values(localStorage),Object.values(sessionStorage),location.href,document.body.innerHTML]).includes(secret),secret),false);
    await f.open();const next=page.locator('.platform-account-password-dialog');
    await next.locator('.platform-account-password-next').click();await next.locator('select option[value="'+accounts[44].id+'"]').waitFor({state:'attached'});
    await next.locator('select').selectOption(accounts[44].id);
    await next.locator('input[autocomplete="new-password"]').first().fill('😀'.repeat(12));
    await next.locator('input[autocomplete="new-password"]').last().fill('😀'.repeat(12));
    await next.locator('input[type=checkbox]').check();assert.equal(await next.locator('button[type=submit]').isEnabled(),true);
    await next.locator('.platform-account-password-previous').click();await next.locator('select option[value="'+accounts[0].id+'"]').waitFor({state:'attached'});
    assert.deepEqual(await next.locator('input[autocomplete="new-password"]').evaluateAll(nodes=>nodes.map(n=>n.value)),['','']);
    assert.equal(await next.locator('select').inputValue(),'');
    await page.keyboard.press('Escape');await next.waitFor({state:'detached'});assert.equal(await page.locator('#launcher').evaluate(el=>el===document.activeElement),true);
  }finally{await browser.close();}
});

test('unconfirmed resets clear secrets and require deliberate retry; dismissal ignores a late response',async()=>{
  const browser=await engine.launch(process.env.BROWSER_ENGINE==='webkit'?{headless:true}:{headless:true,executablePath:process.env.CHROMIUM_PATH});
  try{
    const f=await fixture(browser),{page,accounts}=f;f.setMode('uncertain');
    async function fill(){const d=page.locator('.platform-account-password-dialog');await d.locator('select').selectOption(accounts[0].id);for(const n of await d.locator('input[autocomplete="new-password"]').all())await n.fill('new private password');await d.locator('input[type=checkbox]').check();return d;}
    let d=await fill();await d.locator('button[type=submit]').click();
    await page.getByText(/could not confirm whether the password changed/i).waitFor();
    assert.deepEqual(await d.locator('input[autocomplete="new-password"]').evaluateAll(nodes=>nodes.map(n=>[n.type,n.value])),[['password',''],['password','']]);
    assert.equal(await d.locator('input[type=checkbox]').isChecked(),false);assert.equal(await d.locator('button[type=submit]').isDisabled(),true);
    f.setMode('deferred');d=await fill();await d.locator('button[type=submit]').click();
    await page.waitForFunction(()=>document.querySelector('.platform-account-password-dialog').getAttribute('aria-busy')==='true');
    assert.equal(await d.locator('.platform-account-password-cancel').isDisabled(),true,'a submitted change can no longer be cancelled');
    await page.keyboard.press('Escape');
    assert.equal(await d.isVisible(),true,'Escape must not dismiss the submitted change');
    await page.evaluate(()=>{location.hash='another-company';});await d.waitFor({state:'detached'});f.release();
    await page.waitForLoadState('networkidle');assert.equal(await page.locator('#result').innerText(),'');
    assert.equal(await page.evaluate(()=>JSON.stringify([Object.values(localStorage),Object.values(sessionStorage),document.body.innerHTML]).includes('new private password')),false);
  }finally{await browser.close();}
});

test('password controls fit narrow RTL and tablet/desktop layouts in every supported language',async()=>{
  const browser=await engine.launch(process.env.BROWSER_ENGINE==='webkit'?{headless:true}:{headless:true,executablePath:process.env.CHROMIUM_PATH});
  try{
    for(const [language,width] of [['ar',320],['en',390],['tr',768],['fr',390],['ru',1440]]){
      const {page,accounts}=await fixture(browser,{language,width}),d=page.locator('.platform-account-password-dialog');
      await d.locator('select').selectOption(accounts[0].id);await d.locator('input[autocomplete="new-password"]').first().fill('password clipboard test');
      await page.evaluate(()=>{rejectClipboard=true;});await d.locator('.platform-account-password-copy').click();
      assert.equal(await page.evaluate(()=>clipboardWrites.length),0);
      const metrics=await d.evaluate(node=>({left:node.getBoundingClientRect().left,right:node.getBoundingClientRect().right,viewport:innerWidth,overflow:node.scrollWidth>node.clientWidth+1,touch:[...node.querySelectorAll('button')].filter(n=>n.getClientRects().length).every(n=>n.getBoundingClientRect().height>=44)}));
      assert(metrics.left>=0&&metrics.right<=width&&!metrics.overflow&&metrics.touch,JSON.stringify(metrics));
      await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide')));await d.waitFor({state:'detached'});await page.close();
    }
  }finally{await browser.close();}
});


test('clipboard feedback for a previous target never describes the newly selected account',async()=>{
  const browser=await engine.launch(process.env.BROWSER_ENGINE==='webkit'?{headless:true}:{headless:true,executablePath:process.env.CHROMIUM_PATH});
  try{
    const {page,accounts}=await fixture(browser),dialog=page.locator('.platform-account-password-dialog');
    const select=dialog.locator('select'),firstField=dialog.locator('input[autocomplete="new-password"]').first();
    await select.selectOption(accounts[0].id);
    await firstField.fill('fixture value for the first account');
    await page.evaluate(()=>{navigator.clipboard.writeText=()=>new Promise(resolve=>{window.finishClipboard=resolve;});});
    await dialog.locator('.platform-account-password-copy').click();
    await select.selectOption(accounts[1].id);
    await firstField.fill('fixture value for the second account');
    await page.evaluate(()=>finishClipboard());
    assert.equal(await dialog.locator('.platform-account-password-notice').textContent(),'');
    assert.equal(await select.inputValue(),accounts[1].id);
  }finally{await browser.close();}
});
