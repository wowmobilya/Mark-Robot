import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {communicationsFixture} from './fixtures/communications.mjs';
import {legacyMailSender,mailSender} from '../supabase/functions/wow-cloud/modules/mail-provider.mjs';
import {mailFormat} from '../supabase/functions/wow-cloud/modules/email-template.mjs';
import {createStatementDelivery} from '../supabase/functions/wow-cloud/modules/statement-delivery.mjs';
import {createMarkInvoice} from '../supabase/functions/wow-cloud/modules/mark-invoice.mjs';

test('approved correspondence, statements and invoices retain their original sender and format across a rolling upgrade',async t=>{
 const f=await communicationsFixture({currentSender:true});t.after(()=>f.db.close());
 const install=async name=>f.db.exec(await readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8'));
 for(const name of ['platform-companies','tenant-limits','transactional-email','statement-delivery','mark-invoice'])await install(name);
 const rpc=async(fn,action,payload)=>(await f.db.query('select public.'+fn+'($1,$2) as value',[action,payload])).rows[0].value;
 const approve=(m,providerFrom)=>rpc('wow_communications_service','communications.send',{...f.owner,id:m.id,version:m.version,commandId:randomUUID(),providerFrom});
 const payload=async id=>(await f.db.query('select send_payload,send_digest,provider_id,status from wow_mail.messages where id=$1',[id])).rows[0];
 const before=await f.draft();await approve(before,legacyMailSender);const original=await payload(before.id);
 assert.equal(original.send_payload.format,'wow-mail-v1');
 const pdf=Buffer.from('%PDF-1.4\n%%EOF').toString('base64'),requests=[];
 const delivery=createStatementDelivery({moduleRpc:rpc,statementWorker:(a,p)=>rpc('wow_statement_worker',a,p),
  config:{emailKey:'fixture',emailEnabled:true,emailFrom:'info@wowfurniture.com.tr',emailWorkspace:f.workspace},
  fetch:async(_,request)=>{requests.push({key:request.headers['Idempotency-Key'],body:JSON.parse(request.body)});return Response.json({id:randomUUID()});}});
 const statement=id=>delivery.actions['statement.schedule']({actor:f.owner,body:{id,companyId:7,workspaceId:f.workspace,destination:f.company.email,
  channel:'email',consent:true,zone:'UTC',scheduledAt:new Date(Date.now()+3600000).toISOString(),label:'Account Statement',pdf}});
 const invoices=createMarkInvoice({moduleRpc:rpc,delivery,renderPdf:async()=>({label:'Invoice',message:'Reviewed invoice',language:'en',pdf})});
 async function invoice(id){
  const data={id,companyId:7,companyName:'Independent buyer',invNo:'I-'+id,grandTotal:2,items:[{name:'Sample',qty:1,priceUSD:2,totalUSD:2}]};
  await f.db.query("insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by) values($1,'invoices',$2,$3,1,$4)",
   [f.workspace,JSON.stringify(id),JSON.stringify(data),f.owner.userId]);
  await invoices.actions['markInvoice.send']({actor:f.owner,body:{workspaceId:f.workspace,companyId:7,invoiceId:id,companyRevision:1,invoiceRevision:1,number:data.invNo,total:2}});
 }
 const oldStatement=randomUUID(),newStatement=randomUUID();await statement(oldStatement);await invoice(8);
 await install('mark-mail-brand');await install('mark-mail-brand');
 assert.deepEqual(await payload(before.id),original);
 await statement(newStatement);await invoice(9);
 const after=await f.draft();
 await assert.rejects(approve(after,'Mark Robot <impostor@example.test>'),/INVALID_EMAIL_CONFIG/);
 await assert.rejects(approve(after,null),/INVALID_EMAIL_CONFIG/);
 await approve(after,mailSender);
 const approved=await payload(after.id);assert.equal(approved.send_payload.format,mailFormat);assert.equal(approved.send_payload.from,mailSender);
 assert.deepEqual(await f.workerRpc('claim',{id:after.id}),{jobs:[]});
 await f.service.process(before.id);await f.service.process(after.id);
 assert.deepEqual(f.sends.map(s=>s.payload.from),[legacyMailSender,mailSender]);
 assert.match(f.sends[0].payload.html,/>FURNITURE<\/span>/);assert.match(f.sends[1].payload.html,/>Robot<\/span>/);
 for(const [id,from,wrong] of [[before.id,legacyMailSender,mailSender],[after.id,mailSender,legacyMailSender]]){
  const r=await payload(id),event={id,to:f.company.email,workspace:f.workspace,digest:r.send_digest,providerId:r.provider_id,status:'delivered',at:new Date().toISOString()};
  const observe=sender=>f.workerRpc('event',{...event,eventId:randomUUID(),from:sender});
  await observe(wrong);assert.equal((await payload(id)).status,'accepted');
  await f.call('delete',{ids:[id],commandId:randomUUID()});await observe(wrong);assert.equal((await payload(id)).status,'accepted');
  await observe(from);assert.equal((await payload(id)).status,'delivered');
 }
 await f.db.query("update wow_mail.statements set scheduled_at=now()-interval '1 minute' where id in($1,$2)",[oldStatement,newStatement]);
 const stmt=(p)=>rpc('wow_statement_worker','claim',{channels:['email'],...p});
 const legacy=await stmt({});assert.equal(legacy.id,oldStatement);assert.equal(legacy.mailFormat,null);
 assert.deepEqual(await stmt({}),{});assert.deepEqual(await rpc('wow_mark_invoice','claim',{workspace:f.workspace,invoiceId:9}),{});
 await delivery.deliver(legacy);await delivery.process();await invoices.process({workspace:f.workspace,invoiceId:8});await invoices.process({workspace:f.workspace,invoiceId:9});
 assert.equal(requests.length,4);
 assert.deepEqual(requests.map(r=>r.body.from),['info@wowfurniture.com.tr',mailSender,'info@wowfurniture.com.tr',mailSender]);
 assert.deepEqual(requests.map(r=>r.body.attachments[0].filename),['statement.pdf','statement.pdf','invoice.pdf','invoice.pdf']);
 assert(requests.every(r=>r.body.attachments[0].content===pdf&&r.body.to[0]===f.company.email));
 for(const [i,r] of requests.entries())assert.match(r.body.html,i%2?/>Robot<\/span>/:/>FURNITURE<\/span>/);
});
