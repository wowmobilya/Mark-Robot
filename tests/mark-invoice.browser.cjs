const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const source=fs.readFileSync(path.join(__dirname,'../mark-invoice.js'),'utf8');
const app=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),acorn=require('acorn');
const formatterAt=app.indexOf('const WF_CURRENCY_NUMBER_FORMAT=');
assert.ok(formatterAt>=0);
const rendering=app.slice(formatterAt,app.indexOf(';',formatterAt)+1)+'\n'+
  ['wfAccountingDisplayDigits','wfEsc','wfJsArg','wfRecordAttribute','wfCollectionText','symOf','wfCompanyCategory','wfInvoiceCategory','wfCategoryLabel','wfPrintText','wfInvoiceBalanceLabel','renderInvList'].map(name=>{
  const start=app.indexOf('function '+name+'(');
  assert.ok(start>=0,'Missing invoice renderer dependency: '+name);
  return app.slice(start,acorn.parseExpressionAt(app,start,{ecmaVersion:'latest'}).end);
}).join('\n');
const css=fs.readFileSync(path.join(__dirname,'../invoice-workspace.css'),'utf8');
test('card tap sends once, exposes channel results and stays usable in all supported languages',async t=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  t.after(()=>browser.close());
  for(const [lang,width,label] of [['ar',390,'أرسل عبر مارك'],['tr',360,'Mark ile gönder'],['fr',768,'Envoyer avec Mark'],['ru',1280,'Отправить через Марка'],['en',1440,'Send with Mark']]){
    const page=await browser.newPage({viewport:{width,height:780}});let external=0;
    await page.route('**/*',route=>{if(route.request().url()!=='https://invoice-fixture.invalid/'){external++;return route.abort();}
      return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width"><main id="invListContainer"></main>'});});
    await page.goto('https://invoice-fixture.invalid/');
    await page.addScriptTag({path:path.join(__dirname,'../account-statement-core.js')});
    await page.addScriptTag({path:path.join(__dirname,'../account-statement.js')});
    await page.addScriptTag({path:path.join(__dirname,'../modules/business-apps/ledger.js')});
    await page.addScriptTag({content:source});await page.addScriptTag({content:rendering});await page.addStyleTag({content:css});
    await page.evaluate(lang=>{
      document.documentElement.dir=lang==='ar'?'rtl':'ltr';
      window.seen=[];window.auth=1;window.allow=true;window.firstResponse=new Promise(resolve=>window.releaseFirst=resolve);
      window.firstStatus=new Promise(resolve=>window.releaseStatus=resolve);
      window.WFAccountAccess={can:()=>allow};
      window.WFCloudSyncEngine={confirmedRevisions:async refs=>{if(refs[0].id!==7||refs[1].id!=='buyer-7')throw Error();return [4,5];}};
      window.WFCloud={getSnapshot:()=>({authenticated:true,workspaceId:'d6989975-ae83-4d42-8880-6fab5a61c487',userId:'author',authGeneration:auth}),can:()=>true,
        request:async(action,body,{assertAuthorized})=>{seen.push({action,body});assertAuthorized();await (action==='markInvoice.send'?firstResponse:firstStatus);assertAuthorized();
        return {channels:{email:action==='markInvoice.send'?'queued':'accepted',whatsapp:'unconfigured'}};}};
      window.wfCancelPendingRender=()=>{};window.fmtCurr=value=>String(value);window.wfUiText=value=>value;window.t=value=>value;
      window.PAY_METHOD_LABELS={en:{}};window.getDeliveryInfo=()=>null;
      window.S={lang,invTabFilter:'all',companies:[{id:'buyer-7',name:'Fixture buyer'}],payments:[],
        invoices:[{id:7,companyId:'buyer-7',companyName:'Fixture buyer',invNo:'F-07',grandTotal:75}]};
      renderInvList();
    },lang);
    const button=page.getByRole('button',{name:label,exact:true});
    await button.focus();await page.keyboard.press('Enter');
    const cardButton=page.locator('.wf-mark-invoice button');
    await page.waitForFunction(()=>window.seen.length===1);await cardButton.evaluate(b=>b.click());
    assert(await cardButton.isDisabled());await page.evaluate(()=>releaseFirst());
    await page.waitForFunction(label=>document.querySelector('.wf-mark-invoice button').textContent!==label,label);
    // A second tap after queue acknowledgement is read-only, even on a fast device.
    await cardButton.click();await page.waitForFunction(()=>window.seen.some(s=>s.action==='markInvoice.status'));await page.evaluate(()=>releaseStatus());
    assert.equal(await page.evaluate(()=>seen.filter(s=>s.action==='markInvoice.send').length),1);
    const args=await page.evaluate(()=>seen[0].body);
    assert.equal(args.invoiceRevision,4);assert.equal(args.companyRevision,5);assert.equal(args.total,75);assert.equal(args.invoiceId,7);assert(!('pdf' in args));
    const status=page.getByRole('status');await status.waitFor();assert((await status.textContent()).trim().length>12);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(external,0);
    await page.evaluate(()=>{
      window.uncertainChecks=[];window.failOnce=true;
      WFCloud.request=async(action,body,options)=>{
        options.assertAuthorized();uncertainChecks.push(action);
        if(failOnce){failOnce=false;throw Object.assign(Error('lost request'),{code:'NETWORK'});}
        return {channels:{email:'ready',whatsapp:'unconfigured'}};
      };
    });
    await button.click();await page.waitForFunction(()=>window.uncertainChecks?.length===1);
    const verify=page.locator('.wf-mark-invoice button');assert.notEqual(await verify.textContent(),label);
    await verify.click();await page.waitForFunction(()=>window.uncertainChecks?.length===2);
    assert.deepEqual(await page.evaluate(()=>uncertainChecks),['markInvoice.send','markInvoice.status']);
    assert.equal(await verify.textContent(),label);
    await page.evaluate(()=>{auth++;allow=false;dispatchEvent(new Event('wf-cloud-session-change'));});
    assert(!await button.isVisible());await page.close();
  }
});
