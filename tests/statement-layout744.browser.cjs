// Run with node tests/statement-layout744.browser.cjs. No network or customer records.
const engine=process.env.WOW_ENGINE||'chromium',chromium=require('playwright')[engine];
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
function section(a,b){const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i,a);return html.slice(i,j);}
const scripts=[
 section('<script id="wf-qr-bundled">','</script>').split('>').slice(1).join('>'),
 section('const WF_EXCEL_MIME=','const WF_EXCEL_TEXT='),section('function wfExcelXml','function wfMakeExcelWorkbook'),
 section('const WF_PDF_VERSION=','let _pdfFileCache'),
 section('function wfLoadImage','async function wfInlineImage'),
 section('const WF_QR_CACHE','function wfCompanyLogo'),
 section('function wfQrObject','function renderQrHtmlSync'),
 section('async function wfRasterizePage','async function wfExportSnapshot')
];
(async()=>{
 const browser=await chromium.launch({executablePath:engine==='chromium'?process.env.CHROMIUM_PATH||undefined:undefined});
 try{
 const page=await browser.newPage({viewport:{width:360,height:800},hasTouch:true});
 page.setDefaultTimeout(3500);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><body style="margin:0"></body></html>'}));
 await page.goto('https://statement.invalid/');
 await page.addScriptTag({content:scripts.join('\n')});
 for(const f of ['account-statement-core','account-statement'])await page.addScriptTag({path:path.join(root,f+'.js')});
 for(const css of ['account-statement.css','modern-ui.css','ui-identity.css','ui-motion.css'])await page.addStyleTag({path:path.join(root,css)});
 assert.deepEqual(errors,[]);
 await page.evaluate(()=>{
  window.fixture=(count=1,items=1,payments=1,long=false)=>{
   const logo=(text,color)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="312" height="123"><text x="156" y="78" fill="'+color+'" text-anchor="middle" font-family="Arial" font-size="68" font-weight="bold">'+text+'</text></svg>');
   const companies=[{id:'c',name:'دار الأثاث · نموذج تجريبي',logo:logo('DEMO','#634838')}];
   const settings={companyName:'WOW FURNITURE',website:'example.test',email:'info@example.test',phone:'+00 000 000',logo:logo('WOW','#934127')};
   const invoices=Array.from({length:count},(_,i)=>({id:'i'+i,companyId:'c',invNo:'A'+(5100+i),date:'2026-11-01',regDate:'2026-11-01',currency:'USD',grandTotal:180*Math.max(1,items),notes:long?'ملاحظة للتجربة\n'.repeat(70):'',items:Array.from({length:items},(_,j)=>({name:'W'+(410+j)+' · طاولة جانبية',qty:2,priceUSD:90,totalUSD:180,dimensions:'48 × 45 × 55',packets:1,cbm:0.09,weight:4.5,color:'جوز',image:logo('W'+(410+j),'#87523b')}))}));
   const pays=Array.from({length:payments},(_,i)=>({invoiceId:count?'i'+(i%count):'',companyId:'c',amount:50+i,amountUSD:50+i,date:'2026-11-06',currency:'USD',reference:'REF-'+i,note:'دفعة رقم '+i+(long?'\n'.repeat(40)+'test'.repeat(90):'')}));
   return {companies,settings,invoices,payments:pays,lang:'ar'};
  };
  window.S=fixture();window.WFAccountAccess={cartKey:()=>window.currentScope||'operator',syncControls:()=>{},allow:()=>true};
  window.model=(...args)=>WOWStatementCore.build(fixture(...args),'c',{to:'2026-12-16'});
  window.args=(spec)=>[model(...spec.counts),spec.lang||'ar',spec.details!==false,spec.layout||'reference',spec.blank?'':'سامر ناصر',{ink:spec.ink||'original',executive:spec.blank?'':'أحمد محمود'}];
 });
 for(const spec of [
  {id:'short',counts:[1,1,1],one:true,pdf:true},
  {id:'empty',counts:[0,0,0],one:true,blank:true},
  {id:'deposits',counts:[2,1,2],lang:'tr',ink:'#ffff00',layout:'compact'},
  {id:'medium',counts:[2,3,3],ink:'smart',pdf:true},
  {id:'notes',counts:[1,0,3,true],lang:'fr'},
  {id:'en',counts:[3,6,6],lang:'en',pdf:true},
  {id:'ru',counts:[1,45,1],lang:'ru',ink:'forest'},
  {id:'ledger',counts:[10,2,48],details:false},
  {id:'many',counts:[15,7,23],ink:'slate'},
  {id:'credit',counts:[0,0,4],blank:true}
 ]){
  const result=await page.evaluate(async spec=>{
   const a=args(spec),m=a[0],ui=WOWStatementUI;
   const set=await ui.buildPrintPages(...a);
   try{
    const pages=set.pages,rows=pages.flatMap(p=>[...p.querySelectorAll('[data-wsa-row]')].map(e=>e.dataset.wsaRow));
    const links=pages.flatMap(p=>[...p.querySelectorAll('.ref')].map(e=>parseInt(e.textContent.replace(/\D/g,''))));
    const want=m.entries.length+(a[2]?m.invoices.reduce((n,i)=>n+i.items.length,0)+m.payments.length:0);
    const sig=pages.map(p=>p.querySelectorAll('.signature').length);
    const valid=pages.every((p,i)=>{
     const b=p.querySelector('main');
     return b.scrollHeight<=b.clientHeight+1&&b.scrollWidth<=b.clientWidth+1&&
       !!b.querySelector('.unit')&&p.querySelector('.folio span').textContent===String(i+1).padStart(2,'0')+' / '+String(pages.length).padStart(2,'0');
    });
    const ok=links.every((n,i)=>{
     const e=m.entries[i];
     return pages[n-1]&&[...pages[n-1].querySelectorAll('[data-wsa-row]')].some(v=>e.kind==='invoice'?v.dataset.wsaRow==='item:'+e.invoiceId+':1':v.dataset.wsaRow==='receipt:'+e.id) || (e.kind==='invoice'&&!m.invoices[0].items.length&&pages[n-1].innerText.includes(e.invNo));
    });
    return {num:pages.length,rows:rows.length,want,valid,ok,unique:new Set(rows).size,links:links.length,wantLinks:a[2]?m.entries.length:0,sig,ink:pages[0].style.getPropertyValue('--ink')};
   }finally{set.dispose()}
  },spec);
  console.log(spec.id,result.num,result.rows,result.ink);
  assert.equal(result.rows,result.want);assert.equal(result.unique,result.rows);assert(result.valid&&result.ok,spec.id);
  assert.equal(result.links,result.wantLinks);assert.deepEqual(result.sig,[...Array(result.num-1).fill(0),2]);if(spec.one)assert.equal(result.num,1);
  if(spec.ink)assert(result.ink);
  if(spec.pdf&&(process.env.WOW_STATEMENT_QA||spec.one)){
   const data=await page.evaluate(async spec=>{
    const blob=await WOWStatementUI.makePDF(...args(spec));return new Promise(r=>{const reader=new FileReader();reader.onload=()=>r(reader.result.split(',')[1]);reader.readAsDataURL(blob)});
   },spec);
   const pdf=Buffer.from(data,'base64');assert(pdf.toString('ascii',0,5)==='%PDF-');
   if(process.env.WOW_STATEMENT_QA)fs.writeFileSync(path.join(process.env.WOW_STATEMENT_QA,spec.id+'.pdf'),pdf);
  }
 }
 await page.evaluate(async()=>{
  const ui=WOWStatementUI,core=WOWStatementCore;
  const check=(truth,msg)=>{if(!truth)throw Error(msg)};
  const source=fixture(2,1,2);
  source.invoices[0].depositUSD=25;
  source.payments.push({...source.payments[1],id:'deposit-i0',reference:'REAL-ID'});
  const m=core.build(source,'c',{to:'2026-12-16'});
  check(new Set(m.entries.map(e=>e.id)).size===6,'duplicate legacy or deposit ID');
  check(m.totals.closing===183,'ledger changed');
  const p=await ui.buildPrintPages(m,'ar');
  const receipts=p.pages.flatMap(el=>[...el.querySelectorAll('.pay')].map(n=>n.textContent));
  check(receipts.length===4&&['REF-0','REF-1','REAL-ID'].every(id=>receipts.filter(v=>v.includes(id)).length===1),'duplicated receipt');
  p.dispose();
  let last='';
  for(const total of [70,120]){
   const state=fixture(1,1,0);state.invoices[0].grandTotal=total;
   const m=core.build(state,'c',{from:'2026-12-01',to:'2026-12-16'});
   const p=await ui.buildPrintPages(m,'en',false);
   const code=p.pages[0].querySelector('.serial').innerText;
   check(!m.entries.length&&m.totals.opening===total&&last!==code,'opening balance reference');
   last=code;p.dispose();
  }
  const a=fixture(1,1,1);a.settings.authPerson=37;a.settings.logo='';a.companies[0].logo='';
  a.invoices[0].items[0].name='اسم منتج طويل '.repeat(28);
  a.invoices[0].grandTotal=-550;a.invoices[0].notes='ملاحظات\n'.repeat(88);
  a.payments[0].note='test\n'.repeat(37);
  a.payments[0].date='';a.payments[0].reference='<tag>&"';
  const rev=core.build(a,'c',{to:'2026-12-16'});
  const p2=await ui.buildPrintPages(rev,'ar',true,'reference','',{ink:'smart'});
  check(!p2.pages.some(n=>n.querySelector('tag')),'unsafe content');
  check(!p2.pages[0].style.getPropertyValue('--ink'),'logo fallback');
  check(p2.pages.at(-1).querySelector('.signature>b').textContent==='37','representative unavailable');
  if(rev.incomplete||rev.estimated)check(p2.pages.every(p=>p.querySelector('main>.warn')),'missing warnings');
  p2.dispose();
  const m2=model(1,3,2),book=await ui.illustratedWorkbook(m2,'en',true,'compact','Accountant',true,{ink:'copper'});
  check(book.size>20000,'missing illustrated workbook');
  const c=await ui.buildPrintPages(m2,'en',true,'classic');check(c.pages.length>0,'classic');c.dispose();
 });
 for(const [app,lang,width,height] of [['accounting','ar',360,800],['showroom','tr',320,700],['showroom','en',820,960],['accounting','fr',1366,900],['showroom','ru',412,780]]){
  await page.setViewportSize({width,height});await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(([app,lang])=>{
   document.documentElement.dataset.markApp=window.WFBusinessApp=app;
   document.documentElement.lang=S.lang=lang;
   document.documentElement.dir=lang==='ar'?'rtl':'ltr';
   WOWStatementUI.open('c');
  },[app,lang]);
  assert.equal(await page.locator('#wfsaInk').inputValue(),'original');
  if(process.env.WOW_STATEMENT_QA)await page.screenshot({path:path.join(process.env.WOW_STATEMENT_QA,'head-'+lang+'.png')});
  if(!await page.locator('#wfsaInk').isVisible())await page.locator('.wsa-print-options > summary').click();
  if(app==='accounting')await page.locator('.wsa-advanced > summary').click();
  await page.locator('#wfsaInk').selectOption('custom');
  await page.locator('#wfsaCustom').fill('#82321a');
  await page.locator('#wfsaInk').selectOption('smart');
  await page.waitForFunction(()=>document.querySelector('#wfsaPaper').style.getPropertyValue('--ink'));
  await page.locator('[data-paper-form="0"]').tap();
  assert.equal(await page.locator('[data-paper-form="0"]').getAttribute('aria-pressed'),'true');
  await page.locator('[data-paper-form="1"]').tap();
  await page.locator('#wfsaExecutive').fill('Example');await page.locator('#wfsaContact').fill('Accountant');
  await page.locator('#wfsaContact').blur();
  const w=await page.locator('.wsa-print-options').evaluate(e=>e.scrollWidth-e.clientWidth);
  assert(w<2,'settings overflow '+lang+': '+w);
  if(process.env.WOW_STATEMENT_QA)await page.locator('.wsa-print-options').screenshot({path:path.join(process.env.WOW_STATEMENT_QA,'settings-'+lang+'.png')});
  await page.locator('#wfsa [data-action=close]').click();
  await page.evaluate(()=>WOWStatementUI.open('c'));
  assert.equal(await page.locator('#wfsaInk').inputValue(),'smart');
  await page.evaluate(()=>{window.currentScope='other';WOWStatementUI.open('c')});
  assert.equal(await page.locator('#wfsaInk').inputValue(),'original');
  await page.locator('#wfsa [data-action=close]').click();
  await page.evaluate(()=>{localStorage.clear();delete window.currentScope;});
 }
 // A pre-period payment does not change the ledger if only its reference
 // changes, but the reference is still printed on the workbook payment sheet.
 await page.setViewportSize({width:390,height:740});
 await page.evaluate(()=>{
  S=fixture(1,1,0);
  S.payments=[{id:'prior',companyId:'c',date:'2026-10-01',amount:11,amountUSD:11,currency:'USD',method:'cash',reference:'R-10'}];
  window.handoffs=0;window.WFBusinessFileShare={canShare:()=>true,handoff:async()=>{window.handoffs++;return true;}};
  window.currentScope='first';
  WOWStatementUI.open('c');
 });
 const dialog=page.locator('#wfsa');
 if(!await dialog.locator('#wfsaFrom').isVisible())await dialog.locator('#wfsaRange').tap();
 await dialog.locator('#wfsaFrom').fill('2026-11-01');await dialog.locator('#wfsaFrom').blur();
 if(!await dialog.locator('.wsa-print-options').evaluate(el=>el.open))await dialog.locator('.wsa-print-options > summary').tap();
 const prepare=async()=>{
  await dialog.locator('[data-action=shareExcel]').tap();
  await dialog.locator('[data-action=shareReady]').waitFor({timeout:10000});
 };
 await prepare();
 await page.evaluate(()=>{S.payments[0].reference='R-11'});
 await dialog.locator('[data-tab=payments]').tap();
 await dialog.locator('[data-action=shareReady]').tap();
 assert.equal(await page.evaluate(()=>window.handoffs),0);
 assert.equal(await dialog.locator('#wfsaMessage').innerText(),await page.evaluate(()=>WOWStatementUI.text.ar.newRevision));
 await prepare();
 await dialog.locator('[data-action=shareReady]').tap();
 assert.equal(await page.evaluate(()=>window.handoffs),1);
 await page.evaluate(()=>{window.currentScope='second'});
 await dialog.locator('[data-action=shareReady]').tap();
 assert.equal(await page.evaluate(()=>window.handoffs),1);
 assert(await dialog.isHidden());
 assert.equal(await page.locator('iframe').count(),0);
 assert.deepEqual(errors,[]);
 console.log('Statement composition passed',browser.version());
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
