'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path'),fs=require('node:fs');
const seen=require('./fixtures/seen-shell-prompts.cjs');
const root=path.resolve(__dirname,'..');
const origin='https://workspace.test';
const source=fs.readFileSync(path.join(root,'index.html'),'utf8');
const hook='const dbGetAll=async s=>{';
assert.equal(source.split(hook).length,2);
const html=source.replace(hook,hook+'if(window.fixtureRead)return window.fixtureRead(s);');

for(const engine of [chromium,webkit])test('Accounting · invoice focus, permissions and overlapping projections · '+engine.name(),async t=>{
  const browser=await engine.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'ar',
    serviceWorkers:'block',reducedMotion:engine===webkit?'reduce':'no-preference'});
  p.setDefaultTimeout(12000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep))return route.abort();
    if(file===path.join(root,'index.html'))return route.fulfill({body:html,contentType:'text/html; charset=utf-8'});
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:''});}
  });
  await seen(p);
  await p.goto(origin+'/accounting/');
  await p.locator('#wfStartupCover').waitFor({state:'hidden'});
  await p.locator('#wowHomeDock').waitFor();
  await p.evaluate(()=>{
    S.companies=[{id:'a',name:'A',type:'external'},{id:'b',name:'B',type:'external'}];
    S.invoices=Array.from({length:14},(_,i)=>({id:'i'+i,companyId:'a',invNo:'WA-'+i,companyName:'A',
      date:'2026-01-10',companyType:'external',currency:'USD',grandTotal:750,remainingUSD:750,items:[]}));
    S.payments=[];
    const host=document.getElementById('invListContainer');
    window.card=(i=0)=>host.children[i];
    window.project=(...stores)=>{
      for(const store of stores)WF_CLOUD_REFRESH_STORES.add(store);
      return wfRefreshCloudView();
    };
    window.redraw=(mutate,...stores)=>{
      const copy=Object.fromEntries(stores.map(store=>[store,structuredClone(S[store])]));
      mutate(copy);
      window.fixtureRead=k=>copy[k];
      return project(...stores);
    };
    showPage('invoices');
  });
  const details=p.locator('#invListContainer .wow-invoice-details').first();
  await details.tap();
  await details.focus();
  const summary=await p.evaluate(async()=>{
    const first=card(),second=card(1),focus=document.activeElement;
    await redraw(s=>{s.invoices[0].invNo='OFF-SCREEN';s.companies[0].email='a@example.invalid';},'invoices','companies');
    const retained=card()===first&&card(1)===second&&document.activeElement===focus;
    await redraw(s=>s.payments.push({id:'p',companyId:'a',invoiceId:'i12',date:WOWStatementCore.today(),
      amount:90,amountUSD:90,receiptType:'cash'}),'payments');
    return {retained,paid:card(1)!==second&&card(1).querySelector('.inv-card-pay-footer').textContent.includes('90.00'),
      stable:card()===first&&document.activeElement===focus&&focus.getAttribute('aria-expanded')==='true',
      sends:first.querySelectorAll('.inv-card-actions .wf-mark-invoice').length,
      misplaced:!!first.querySelector('.inv-card-body .wf-mark-invoice')};
  });
  assert.deepEqual(summary,{retained:true,paid:true,stable:true,sends:1,misplaced:false});

  // Delay a mixed projection until after a newer invoice read. The latest
  // commit must include the remaining store without replaying the old values.
  const order=await p.evaluate(async()=>{
    const events=[],old=structuredClone(S.invoices);
    old.at(-1).invNo='STALE';
    const record=e=>events.push([...e.detail.stores].sort());
    window.addEventListener('wf-cloud-data-change',record);
    let release;
    window.fixtureRead=k=>k==='invoices'?new Promise(done=>{release=()=>done(old);}):structuredClone(S[k]);
    const pending=project('invoices','companies');
    const fresh=structuredClone(S.invoices),buyers=structuredClone(S.companies);
    fresh.at(-1).invNo='LATEST';buyers[0].name='CURRENT';
    window.fixtureRead=k=>k==='invoices'?fresh:buyers;
    await project('invoices');
    release();await pending;
    window.removeEventListener('wf-cloud-data-change',record);
    return {events,buyer:S.companies[0].name,number:S.invoices.at(-1).invNo,shown:card().textContent.includes('LATEST')};
  });
  assert.deepEqual(order,{events:[['companies','invoices']],buyer:'CURRENT',number:'LATEST',shown:true});

  // The latest read fails. The superseded projection must still be ignored
  // and every store must be retried against a fresh snapshot.
  const failure=await p.evaluate(async()=>{
    let release;
    const old=structuredClone(S.invoices);old.at(-1).invNo='OBSOLETE';
    window.fixtureRead=k=>k==='invoices'?new Promise(done=>{release=()=>done(old);}):structuredClone(S[k]);
    const pending=project('invoices','payments');
    window.fixtureRead=()=>Promise.reject(new Error('fixture offline'));
    const reason=await project('invoices').then(()=>'',error=>error.message);
    const queued=[...WF_CLOUD_REFRESH_STORES].sort();
    clearTimeout(WF_CLOUD_REFRESH_TIMER);WF_CLOUD_REFRESH_TIMER=null;
    release();await pending;
    const before=S.invoices.at(-1).invNo;
    window.fixtureRead=k=>{const rows=structuredClone(S[k]);if(k==='invoices')rows.at(-1).invNo='RECOVERED';return rows;};
    await wfRefreshCloudView();
    return {reason,queued,before,after:S.invoices.at(-1).invNo};
  });
  assert.deepEqual(failure,{reason:'fixture offline',queued:['invoices','payments'],before:'LATEST',after:'RECOVERED'});

  const access=await p.evaluate(async()=>{
    const first=card();
    await redraw(s=>{s.invoices.at(-1).companyId='b';s.invoices.at(-1).companyName='B';},'invoices');
    const moved=first!==card()&&card().querySelector('[data-wf-statement-client]')?.dataset.wfStatementClient==='b';
    const current=card();
    await redraw(s=>{s.invoices.at(-1).status='draft';},'invoices');
    const draft=current!==card()&&!card().querySelector('.wf-mark-invoice');
    const access=window.WFAccountAccess;
    try{
      const target=card();
      window.WFAccountAccess={...access,can:k=>!k.startsWith('payments.')&&access.can(k)};
      await redraw(()=>{},'invoices');
      return {moved,draft,revoked:target!==card()&&!card().querySelector('.inv-card-pay,[onclick^="openPaymentMgmt("]')};
    }finally{window.WFAccountAccess=access;}
  });
  assert.deepEqual(access,{moved:true,draft:true,revoked:true});

  // A projection opened before a local commit must not replace the saved
  // row, nor drop a second store that arrived in the same sync batch.
  const saved=await p.evaluate(async()=>{
    const old=structuredClone(S.companies);
    let release;
    window.fixtureRead=key=>key==='companies'?new Promise(done=>{release=()=>done(old);}):structuredClone(S[key]);
    const pending=project('companies','invoices');
    const company={id:'locally-saved',name:'Committed customer',type:'external'};
    await dbPut('companies',company);
    S.companies.push(company);
    release();await pending;
    const retained=S.companies.some(row=>row.id===company.id);
    const queued=[...WF_CLOUD_REFRESH_STORES].sort();
    clearTimeout(WF_CLOUD_REFRESH_TIMER);WF_CLOUD_REFRESH_TIMER=null;
    window.fixtureRead=key=>structuredClone(S[key]);
    await wfRefreshCloudView();
    return {retained,queued,stillPresent:S.companies.some(row=>row.id===company.id)};
  });
  assert.deepEqual(saved,{retained:true,queued:['companies','invoices'],stillPresent:true});

  const switched=await p.evaluate(async()=>{
    let done;
    const stale=structuredClone(S.invoices);stale.at(-1).invNo='PREVIOUS-BOOK';
    window.fixtureRead=()=>new Promise(resolve=>{done=()=>resolve(stale);});
    const pending=project('invoices'),access=window.WFAccountAccess;
    try{
      window.WFAccountAccess={...access,cartKey:()=> 'another-accounting-book'};
      done();await pending;
      return S.invoices.at(-1).invNo;
    }finally{window.WFAccountAccess=access;}
  });
  assert.equal(switched,'RECOVERED');
  const reads=await p.evaluate(async()=>{
    const original=window.wfBusinessOverviewSnapshot;
    let count=0;
    window.wfBusinessOverviewSnapshot=async(...args)=>{count++;return original(...args);};
    updateDash();
    await new Promise(resolve=>setTimeout(resolve,20));
    const whileEditing=count;
    showPage('dashboard');
    await new Promise(resolve=>setTimeout(resolve,80));
    window.wfBusinessOverviewSnapshot=original;
    return {whileEditing,refreshed:count>0};
  });
  assert.deepEqual(reads,{whileEditing:0,refreshed:true});

  // A stalled overview gets an explicit retry state. The late result cannot
  // replace a newer snapshot, including when recovering on the online event.
  const recovery=await p.evaluate(async()=>{
    const original=window.wfBusinessOverviewSnapshot;
    const now=WOWStatementCore.today(),small=WFBusinessOverview.build({companies:[],products:[],invoices:[],payments:[]},{date:now});
    const find=sel=>document.querySelector('#dashIntelligence .wf-business-overview '+sel);
    const tick=()=>new Promise(resolve=>setTimeout(resolve,40));
    const originalTimeout=window.setTimeout;
    let finish;
    try{
      window.setTimeout=(fn,delay,...rest)=>originalTimeout(fn,delay===12000?5:delay,...rest);
      window.wfBusinessOverviewSnapshot=()=>new Promise(resolve=>{finish=resolve;});
      find('[data-business-action=refresh]').click();
      await tick();
      const unavailable=!!find('.wf-business-note')&&!find('.wf-business-primary-metrics')&&
        document.getElementById('s-total').textContent==='—';
      window.wfBusinessOverviewSnapshot=async()=>({...small,locale:'en',balances:{...small.balances,receivables:125}});
      window.dispatchEvent(new Event('online'));
      await tick();
      const current=find('.wf-business-emphasis dd')?.textContent;
      finish({...small,locale:'en',balances:{...small.balances,receivables:999}});
      await tick();
      return {unavailable,current,after:find('.wf-business-emphasis dd')?.textContent};
    }finally{window.wfBusinessOverviewSnapshot=original;window.setTimeout=originalTimeout;}
  });
  assert.deepEqual(recovery,{unavailable:true,current:'$125.00',after:'$125.00'});
  assert.deepEqual(errors,[]);
});
