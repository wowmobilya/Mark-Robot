import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {validateFinanceAction} from '../supabase/functions/wow-cloud/modules/finance.mjs';

const worker=randomUUID();
const profile={name:'Test',model:'piece',cycleDay:10,rate:'12.50',currency:'USD',box:'main:USD'};
const employee=(version,p,id=worker)=>({id,version,profile:p});
const payment={employee:worker,cycleDay:10,box:'main:USD',expected:'40.00'};
const pay=rows=>({period:'2025-12',day:'2026-01-10',employees:rows});
const validate=(action,body)=>validateFinanceAction(action,{commandId:randomUUID(),...body});

test('cycles accept only integer days 1 to 31 and preserve legacy command identity',()=>{
 for(const cycleDay of [0,32,10.1,'10',null,true]){
  assert.throws(()=>validate('payroll.employee',employee(0,{...profile,cycleDay})));
  assert.throws(()=>validate('payroll.pay',pay([{...payment,cycleDay}])));
 }
 const {cycleDay,...old}=profile;
 assert.equal(Object.hasOwn(validate('payroll.employee',employee(0,old)).profile,'cycleDay'),false);
});

test('PostgreSQL splits adjacent cycles, retains historical piece pay and freezes the correct dates',async()=>{
 const db=await createProviderTestDatabase();
 const w=randomUUID(),userId=randomUUID(),sessionId=randomUUID();
 const rpc=async(action,body)=>{
  const data={userId,sessionId,...validate(action,body)};
  return (await db.query('select public.wow_finance_service($1,$2) as receipt',[action,JSON.stringify(data)])).rows[0].receipt;
 };
 const list=async(tab,options={})=>(await rpc('payroll.list',{tab,employee:worker,...options})).items;
 const slip=async period=>(await list('slips',{period}))[0];
 const record=(day,kind='piece',extra={})=>({day,kind,id:randomUUID(),version:0,employee:worker,quantity:'1',...extra});
 const post=(...rows)=>rpc('payroll.attendance',{rows});
 try{
  await db.exec(await readFile(new URL('../supabase/modules/finance.sql',import.meta.url),'utf8'));
  await db.exec(`
   insert into auth.users(id) values ('${userId}');
   insert into public.wow_workspaces(id,name) values ('${w}','Payroll test');
   insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values
    ('${userId}','${w}','payroll@wow.invalid','pay.owner','Test owner','owner','{}');
   insert into auth.sessions(id,user_id) values ('${sessionId}','${userId}');
   insert into public.wow_sessions(session_id,account_id,session_version) values ('${sessionId}','${userId}',1);`);
  await rpc('finance.transaction',{day:'2025-01-01',kind:'income',amount:'500',box:'main:USD',currency:'USD',description:'Opening test'});
  await rpc('payroll.employee',employee(0,profile));
  const original=record('2025-12-10','piece',{quantity:'3'}),legacy=record('2026-01-09');
  await post(record('2025-12-09'),original,legacy,record('2026-01-09','advance',{amount:'10'}),record('2026-01-10'));
  assert.equal((await slip('2025-11')).net,'12.50');
  assert.equal((await slip('2026-01')).net,'12.50');
  let s=await slip('2025-12');
  assert.deepEqual([s.cycleFrom,s.cycleTo,s.cycleDay,s.net,s.advances],['2025-12-10','2026-01-09',10,'40.00','10.00']);
  assert.equal(Number(s.breakdown.piece.quantity),4);
  assert.equal((await list('attendance',{period:s.period})).length,3);
  assert.equal((await list('attendance',{from:'2026-01-09',to:'2026-01-10'})).length,3);
  // Simulate a pre-migration attendance row and older client profile update.
  await db.query("update wow_fin.attendance set entry=entry-'unit' where id=$1",[legacy.id]);
  const {cycleDay,...oldProfile}=profile;
  await rpc('payroll.employee',employee(1,{...oldProfile,rate:'25'}));
  const resource=(await list('resources'))[0];
  assert.deepEqual([resource.cycleDay,resource.cycleLocked],[10,false]);
  await post({...original,version:1,note:'New note'},{...legacy,version:1,note:'Legacy note'});
  assert.equal((await slip('2025-12')).net,'40.00');
  assert.equal((await list('attendance',{period:s.period})).find(r=>r.id===original.id).unit,'12.50');
  await assert.rejects(post({...legacy,version:2,quantity:'2'}),/INVALID_ATTENDANCE/);
  await assert.rejects(rpc('payroll.pay',pay([{...payment,cycleDay:1}])),/CONFLICT/);
  await assert.rejects(rpc('payroll.pay',{...pay([payment]),day:'2025-12-09'}),/INVALID_PAY_DATE/);
  const first=await rpc('payroll.pay',pay([{...payment,amount:'15.00'}]));
  s=await slip('2025-12');
  assert.deepEqual([s.frozen,s.paid,s.remaining,s.cycleTo],[true,false,'25.00','2026-01-09']);
  assert.equal((await list('resources'))[0].cycleLocked,true);
  await assert.rejects(rpc('payroll.employee',employee(2,{...profile,cycleDay:3})),/INVALID_PAID_PERIOD/);
  await assert.rejects(post(record('2026-01-09')),/INVALID_PAID_PERIOD/);
  await assert.rejects(rpc('payroll.remove',{id:original.id,version:2}),/INVALID_PAID_PERIOD/);
  await post(record('2025-12-09'),record('2026-01-10'));
  const second=await rpc('payroll.pay',pay([{...payment,expected:'25.00'}]));
  assert.equal((await slip('2025-12')).paid,true);
  const reverse=result=>rpc('payroll.reverse',{day:'2026-01-11',id:result.payments[0],reason:'Test'});
  await reverse(first);
  assert.equal((await slip('2025-12')).remaining,'15.00');
  await assert.rejects(post(record('2026-01-09')),/INVALID_PAID_PERIOD/);
  await reverse(second);
  assert.equal((await slip('2025-12')).frozen,false);
  await post(record('2026-01-09'));
  await assert.rejects(rpc('payroll.employee',employee(2,{...profile,cycleDay:1})),/INVALID_PAID_PERIOD/);
  const monthEnd=randomUUID();
  await rpc('payroll.employee',employee(0,{...profile,cycleDay:31},monthEnd));
  for(const [period,start,end] of [['2024-01','2024-01-31','2024-02-28'],['2024-02','2024-02-29','2024-03-30'],['2025-02','2025-02-28','2025-03-30']]){
   const row=(await list('slips',{period,employee:monthEnd}))[0];
   assert.deepEqual([row.cycleFrom,row.cycleTo],[start,end]);
  }
  let version=2;
  for(const status of ['inactive','leave','terminated']){
   await rpc('payroll.employee',employee(version++,{...profile,status}));
   await assert.rejects(post(record('2026-01-11','advance',{amount:'10'})),/INVALID_EMPLOYEE/);
   await assert.rejects(post(record('2026-01-11')),/INVALID_EMPLOYEE/);
  }
  assert.equal((await db.query("select wow_fin.balance($1,'main:USD') as amount",[w])).rows[0].amount,'490.00');
 }finally{await db.close();}
});
