import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {communicationsFixture} from './fixtures/communications.mjs';
import {createMarkInvoice} from '../supabase/functions/wow-cloud/modules/mark-invoice.mjs';
import {createStatementDelivery} from '../supabase/functions/wow-cloud/modules/statement-delivery.mjs';
import {renderInvoicePdf} from '../supabase/functions/wow-cloud/modules/mark-invoice-pdf.mjs';

const require=createRequire(new URL('../supabase/package.json',import.meta.url));
const {jsPDF}=require('jspdf'),{encryptPDF}=require('@pdfsmaller/pdf-encrypt');
const renderPdf=invoice=>renderInvoicePdf(invoice,jsPDF,encryptPDF);
const pdfText=bytes=>execFileSync('python',['-c',`
import io,sys
from pypdf import PdfReader
r=PdfReader(io.BytesIO(sys.stdin.buffer.read()),strict=True)
assert r.is_encrypted and r.decrypt('')
assert r.trailer['/Encrypt']['/R']==6 and r.trailer['/Encrypt']['/P']==-1340
print('\\n'.join(p.extract_text() for p in r.pages))
`],{input:Buffer.from(bytes,'base64'),encoding:'utf8'});

test('one explicit invoice command scopes the attachment, buyer, grants and independent channel receipts',async t=>{
 const f=await communicationsFixture();t.after(()=>f.db.close());
 for(const name of ['platform-companies','tenant-limits','statement-delivery','mark-invoice']){
   await f.db.exec(await readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8'));
 }
 const invoice={id:502,invNo:'PRO-502',companyId:7,companyName:'Buyer Trading',buyerName:'Buyer',currency:'EUR',usdEur:.85,
   items:[{name:'Blue chair',priceUSD:12.5,qty:2,totalUSD:25,unitCost:9000}],subtotalUSD:25,discountUSD:0,kdvAmtUSD:0,grandTotal:25,regDate:'2026-11-20',printLang:'en'};
 const insert=async (id,changes={})=>f.db.query("insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by) values($1,'invoices',$2,$3,1,$4)",[f.workspace,JSON.stringify(id),JSON.stringify({...invoice,id,invNo:'PRO-'+id,...changes}),f.owner.userId]);
 await insert(502);
 const rpc=async(name,a,p)=>(await f.db.query('select public.'+name+'($1,$2::jsonb) result',[a,JSON.stringify(p)])).rows[0].result;
 const config={emailEnabled:true,emailFrom:'info@wowfurniture.com.tr',emailWorkspace:f.workspace,emailKey:'fixture',waEnabled:true,waPhone:'1234',waVersion:'v22.0',waLocale:'en',waTemplate:'statement',waInvoiceTemplate:'buyer_invoice',waWorkspace:f.workspace,waToken:'fixture'};
 const sent=[],attachments=[];
 const delivery=createStatementDelivery({moduleRpc:rpc,statementWorker:(a,p)=>rpc('wow_statement_worker',a,p),config,fetch:async(url,req)=>{
   sent.push(url);
   if(url.endsWith('/emails')){const body=JSON.parse(req.body);assert.deepEqual(body.to,[f.company.email]);assert.match(body.subject,/PRO-502/);assert.equal(body.attachments[0].filename,'invoice.pdf');attachments.push(body.attachments[0].content);return Response.json({id:'resend-fixture'});}
   if(url.endsWith('/media')){attachments.push(Buffer.from(await req.body.get('file').arrayBuffer()).toString('base64'));return Response.json({id:'12345'});}
   assert.equal(JSON.parse(req.body).template.name,'buyer_invoice');assert.equal(JSON.parse(req.body).to,'+905551234567');return Response.json({messages:[{id:'wamid.fixture'}]});
 }});
 const service=createMarkInvoice({moduleRpc:rpc,delivery,renderPdf});
 const proof={invoiceId:502,workspaceId:f.workspace,invoiceRevision:1,companyRevision:1,companyId:7,number:invoice.invNo,total:25};
 const act=(name,body=proof,actor=f.owner)=>service.actions['markInvoice.'+name]({actor,body});
 await assert.rejects(act('send',proof,f.staff),/ACCESS_DENIED/);
 await assert.rejects(act('send',proof,f.foreign),/ACCESS_DENIED/);
 await assert.rejects(act('send',{...proof,total:42}),/CONFLICT/);
 await assert.rejects(act('send',{...proof,companyId:99}),/CONFLICT/);
 await assert.rejects(act('send',{...proof,companyRevision:2}),/CONFLICT/);
 await assert.rejects(act('send',{...proof,pdf:'FAKE',destination:'wrong@example.test'}),/INVALID_REQUEST/);
 assert.equal(sent.length,0);
 const [a,b]=await Promise.all([act('send'),act('send')]);
 assert.deepEqual(a.channels,{email:'queued',whatsapp:'queued'});assert.deepEqual(a,b);
 await Promise.all([service.process(),service.process()]);await service.process();
 assert.deepEqual((await act('send')).channels,{email:'accepted',whatsapp:'accepted'});
 assert.equal(sent.length,3);assert.equal(attachments.length,2);assert.notEqual(attachments[0],attachments[1]);
 const pdf=pdfText(attachments[0]);assert.equal(pdf,pdfText(attachments[1]));assert.match(pdf,/PRO-502/);assert.match(pdf,/Blue chair/);
 assert.match(pdf,/EUR 21.25/);assert(!pdf.includes('9000'));
 await insert(503);const another={...proof,invoiceId:503,number:'PRO-503'};await act('send',another);
 await f.db.query("update public.wow_records set payload=jsonb_set(payload,'{email}','\"replacement@example.test\"'),revision=2 where workspace_id=$1 and store='companies'",[f.workspace]);
 await service.process();await service.process();
 assert.deepEqual((await act('status',another)).channels,{email:'cancelled',whatsapp:'cancelled'});assert.equal(sent.length,3);
 await insert(504);const last={...proof,invoiceId:504,number:'PRO-504',companyRevision:2};await act('send',last);
 await f.db.query("update public.wow_records set revision=2 where workspace_id=$1 and store='invoices' and record_id='504'::jsonb",[f.workspace]);
 await service.process();await service.process();assert.equal(sent.length,3);
 await insert(505);const limitedProvider=createStatementDelivery({moduleRpc:rpc,statementWorker:(a,p)=>rpc('wow_statement_worker',a,p),config:{...config,waInvoiceTemplate:''},fetch:async()=>{throw Error('simulated lost acknowledgement');}});
 const s=createMarkInvoice({moduleRpc:rpc,delivery:limitedProvider,renderPdf});const input={actor:f.owner,body:{...proof,companyRevision:2,invoiceId:505,number:'PRO-505'}};
 assert.deepEqual((await s.actions['markInvoice.send'](input)).channels,{email:'queued',whatsapp:'unconfigured'});
 await s.process();assert.deepEqual((await s.actions['markInvoice.send'](input)).channels,{email:'uncertain',whatsapp:'unconfigured'});
 // A fresh explicit action may recover a pre-provider cancellation. An
 // already accepted channel never sends again after any buyer revision.
 const oldIds=(await f.db.query("select id from wow_mail.invoice_deliveries where invoice_id='503'::jsonb")).rows.map(row=>row.id);
 assert.deepEqual((await act('send',{...another,companyRevision:2})).channels,{email:'queued',whatsapp:'queued'});
 const freshIds=(await f.db.query("select id from wow_mail.invoice_deliveries where invoice_id='503'::jsonb")).rows.map(row=>row.id);
 assert(freshIds.every(id=>!oldIds.includes(id)));
 const before=sent.length;
 const movingBuyer=createStatementDelivery({moduleRpc:rpc,statementWorker:(a,p)=>rpc('wow_statement_worker',a,p),config,fetch:async(url)=>{
   sent.push(url);
   // Only the new attempt owns this sending row, even if a previous provider
   // call finishes late after a safe cancellation and an explicit rearm.
   for(const id of oldIds)await rpc('wow_mark_invoice','finish',{id,status:'cancelled'});
   assert((await f.db.query("select count(*)::int n from wow_mail.invoice_deliveries where invoice_id='503'::jsonb and status='sending'")).rows[0].n>0);
   if(url.endsWith('/media')){
     await f.db.query("update public.wow_records set revision=3 where workspace_id=$1 and store='companies'",[f.workspace]);
     return Response.json({id:'5555'});
   }
   if(url.endsWith('/messages'))throw Error('changed recipient must never receive a message');
   return Response.json({id:'email-503'});
 }});
 const moveService=createMarkInvoice({moduleRpc:rpc,delivery:movingBuyer,renderPdf});
 await moveService.process();await moveService.process();
 assert(!sent.slice(before).some(url=>url.endsWith('/messages')));
 assert.equal((await act('status',another)).channels.whatsapp,'cancelled');
 assert.deepEqual((await act('send',{...proof,companyRevision:3})).channels,{email:'accepted',whatsapp:'accepted'});
 await insert(506,{status:'draft'});await assert.rejects(act('send',{...proof,invoiceId:506,number:'PRO-506',companyRevision:3}),/INVALID_INVOICE/);
 await insert('old-508',{currency:'EUR',usdEur:null});
 const unavailable=createMarkInvoice({moduleRpc:rpc,delivery:createStatementDelivery({moduleRpc:rpc,config:{}}),renderPdf});
 const legacy={...proof,invoiceId:'old-508',number:'PRO-old-508',companyRevision:3};
 assert.deepEqual((await unavailable.actions['markInvoice.send']({actor:f.owner,body:legacy})).channels,{email:'unconfigured',whatsapp:'unconfigured'});
 assert.equal((await f.db.query("select count(*)::int n from wow_mail.invoice_deliveries where invoice_id=to_jsonb('old-508'::text)")).rows[0].n,0);
 await act('send',legacy);await service.process();await service.process();
 assert.deepEqual((await act('send',legacy)).channels,{email:'prepare_failed',whatsapp:'prepare_failed'});
 await f.db.query("update public.wow_records set revision=2,payload=jsonb_set(payload,'{usdEur}','0.85') where workspace_id=$1 and store='invoices' and record_id=to_jsonb('old-508'::text)",[f.workspace]);
 assert.deepEqual((await act('send',{...legacy,invoiceRevision:2})).channels,{email:'queued',whatsapp:'queued'});
 const rejectProvider=createStatementDelivery({moduleRpc:rpc,config,fetch:async()=>new Response(null,{status:400})});
 const rejected=createMarkInvoice({moduleRpc:rpc,delivery:rejectProvider,renderPdf});
 await rejected.process();await rejected.process();assert.deepEqual((await act('status',legacy)).channels,{email:'failed',whatsapp:'failed'});
 await insert(507);const revoked={...proof,invoiceId:507,number:'PRO-507',companyRevision:3};await act('send',revoked);
 const count=sent.length;
 await f.db.query('update public.wow_accounts set session_version=session_version+1 where id=$1',[f.owner.userId]);
 await moveService.process();await moveService.process();assert.equal(sent.length,count);
 const statuses=await f.db.query("select status from wow_mail.invoice_deliveries where invoice_id='507'::jsonb");
 assert.deepEqual(statuses.rows.map(row=>row.status),['cancelled','cancelled']);
});

test('a pro forma attachment shows actual excess, full or partial payment, without adding the deposit twice',async()=>{
 const base={number:'TEST-OVERPAY',date:'2026-12-16',buyer:'Buyer',issuer:'Seller',currency:'USD',language:'en',rate:1,issuedAt:'2026-12-16T09:00:00Z',
   lines:[{name:'Table',qty:5,priceUSD:10,totalUSD:50}],subtotal:50,discount:10,tax:0,total:40,balance:0};
 for(const [paid,expected,label] of [[5000,'4,960.00','Customer credit'],[40,'0.00','Balance due'],[39.99,'0.01','Balance due'],[40.01,'0.01','Customer credit']]){
   const text=pdfText((await renderPdf({...base,deposit:paid,paid})).pdf);
   assert.ok(text.includes(label)&&text.includes('USD '+expected),text);
   if(paid>40)assert.doesNotMatch(text,/Balance due/);
 }
 const eur=pdfText((await renderPdf({...base,deposit:5000,paid:5000,rate:.92,currency:'EUR'})).pdf);
 assert.match(eur,/EUR 4,563\.20/);
});
