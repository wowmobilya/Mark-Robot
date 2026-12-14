import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {communicationsFixture} from './fixtures/communications.mjs';

test('verified invoice + provider readings move atomically, privately and monotonically',async t=>{
  const {db}=await communicationsFixture();
  t.after(()=>db.close());
  await db.exec('create schema if not exists wow_limits');
  for(const name of ['platform-companies','provider-usage','hosting-billing','hosting-billing'])
    await db.exec(await readFile(new URL('../supabase/modules/'+name+'.sql',import.meta.url),'utf8'));
  const query=async(sql,args)=>(await db.query(sql,args)).rows[0];
  for(const role of ['anon','authenticated','service_role']){
    assert.equal((await query("select has_function_privilege($1,'wow_ops.record_provider_observation(date,date,timestamptz,jsonb,jsonb)','execute') allowed",[role])).allowed,false);
  }
  const date=days=>new Date(Date.now()+days*86400000).toISOString().slice(0,10);
  const data={plan:'Pro',dueDate:date(10),currency:'USD',subtotal:'10',estimatedTax:'2.4',amount:'12.40',spendCapEnabled:true};
  const metrics=Object.entries({egress_gb:'GB',file_storage_gb:'GB',edge_invocations:'requests',mau:'users',
     realtime_messages:'messages',realtime_peak_connections:'connections'}).map(([key,unit])=>({key,unit,scope:'organization',used:0,limit:10}));
  const save=async(at,overrides={},rows=metrics,start=date(-20))=>(await query(
    'select wow_ops.record_provider_observation($1,$2,$3,$4,$5) saved',
    [start,date(10),at,JSON.stringify({...data,...overrides}),JSON.stringify(rows)])).saved;
  const read=()=>query('select wow_ops.hosting_provider_projection(current_date) as bill, wow_limits.provider_usage_snapshot() as usage');
  const now=Date.now();
  assert.equal(await save(new Date(now-40000)),true);
  const first=await read();
  assert.equal(first.bill.amount,'12.4');
  assert.equal(first.bill.previousAmount,undefined);
  const rise={amount:13,subtotal:10.6,spendCapEnabled:false};
  for(const bad of [{currency:'usd'},{dueDate:date(11)},{estimatedTax:null},{subtotal:99},{plan:'<bad>'},{amount:'NaN'},{extra:1},{spendCapEnabled:'true'}])
    await assert.rejects(save(new Date(now-30000),bad),/INVALID_REQUEST/);
  for(const rows of [[],metrics.slice(1),[...metrics,metrics[0]],[...metrics,{key:'unknown'}]])
    await assert.rejects(save(new Date(now-30000),rise,rows),/INVALID_REQUEST/);
  for(const delta of [-7200000,600000])await assert.rejects(save(new Date(now+delta)),/INVALID_REQUEST/);
  assert.deepEqual(await read(),first);
  assert.equal(await save(new Date(now-20000),rise),true);
  assert.equal(await save(new Date(now-20000)),false);
  assert.equal(await save(new Date(now-30000)),false);
  assert.equal(await save(new Date(now-10000),rise),true);
  const second=await read();
  assert.equal(second.bill.amount,'13');
  assert.equal(second.bill.previousAmount,'12.4');
  assert.equal(second.bill.previousVerifiedAt,first.bill.verifiedAt);
  assert.equal(second.bill.spendCapEnabled,false);
  assert.equal(second.usage.verifiedAt,second.bill.verifiedAt);
  assert.equal((await query('select wow_ops.hosting_provider_projection(current_date+12) b')).b.previousAmount,undefined);
  assert.equal(await save(new Date(now-5000)),true);
  assert.equal((await read()).bill.previousAmount,undefined);
  assert.equal(await save(new Date(now),{...rise,currency:'TRY'}),true);
  assert.equal((await read()).bill.previousAmount,undefined);
  await query('select public.wow_record_provider_usage($1,$2,$3,$4)',[date(-20),date(10),new Date(now+3000),JSON.stringify(metrics)]);
  const fresh=await read();
  assert.equal(await save(new Date(now+2000)),false);
  assert.deepEqual(await read(),fresh);
});
