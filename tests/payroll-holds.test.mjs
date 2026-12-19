import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createFinanceActions,validateFinanceAction} from '../supabase/functions/wow-cloud/modules/finance.mjs';

const validate=(action,body)=>validateFinanceAction(action,{commandId:randomUUID(),...body});
const hold=(employee,overrides={})=>({
  commandId:randomUUID(),employee,period:'2025-12',cycleDay:10,currency:'USD',
  expected:'2600.00',amount:'125.00',day:'2026-01-09',note:'Reservation',...overrides
});
const release=(employee,heldVersion,overrides={})=>({
  commandId:randomUUID(),employee,heldVersion,box:'main:USD',day:'2026-02-10',
  expected:'275.00',reason:'resigned',confirmed:true,note:'Settlement',...overrides
});

test('Edge requires exact positive hold amounts, valid day rates and explicit settlement consent',()=>{
  const employee=randomUUID(),reserve=hold(employee),payout=release(employee,randomUUID());
  const days={...reserve,days:'1.25',dailyRate:'100.00'};
  assert.equal(validate('payroll.hold',reserve).amount,'125.00');
  assert.equal(validate('payroll.hold',days).days,'1.25');
  for(const reason of ['resigned','terminated','other']){
    const valid=validate('payroll.releaseHold',{...payout,reason});
    assert.equal(valid.heldVersion,payout.heldVersion);
    assert.equal(valid.confirmed,true);
    assert.equal(valid.reason,reason);
  }
  for(const bad of [{amount:125},{amount:'2600.01'},{box:'main:USD'},{amount:'125.01'},{amount:'0'},{amount:'-1'},{amount:'1.005'},{expected:'-1'},
    {cycleDay:0},{cycleDay:32},{day:'2026-02-29'},{period:'2026-13'},{currency:'not-money'},
    {days:'0'},{days:'31.01'},{days:'1.251'},{dailyRate:'1.00001'},{dailyRate:'0'},
    {dailyRate:undefined},{days:undefined},{note:'x'.repeat(501)}]){
    assert.throws(()=>validate('payroll.hold',{...days,...bad}),{code:'INVALID_FINANCE_INPUT'},JSON.stringify(bad));
  }
  for(const bad of [{employee:''},{heldVersion:undefined},{confirmed:false},{confirmed:'true'},
    {confirmed:undefined},{reason:'duplicate'},{amount:'275.00'},{box:'cash'},{expected:'0'},{note:'x'.repeat(501)}]){
    assert.throws(()=>validate('payroll.releaseHold',{...payout,...bad}),{code:'INVALID_FINANCE_INPUT'},JSON.stringify(bad));
  }
});

async function fixture(t){
  const db=await createProviderTestDatabase();
  t.after(()=>db.close());
  const module=await readFile(new URL('../supabase/modules/finance.sql',import.meta.url),'utf8');
  await db.exec(module);
  const workspace=randomUUID();
  await db.query("insert into public.wow_workspaces(id,name) values($1,'Payroll holds')",[workspace]);
  async function actor(username,role,permissions){
    const userId=randomUUID(),sessionId=randomUUID();
    await db.query('insert into auth.users(id) values($1)',[userId]);
    await db.query('insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values ($1,$2,$3,$4,$5,$6,$7)',
      [userId,workspace,username+'@wow.invalid',username,username,role,permissions]);
    await db.query('insert into auth.sessions(id,user_id) values ($1,$2)',[sessionId,userId]);
    await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values ($1,$2,1)',[sessionId,userId]);
    return {userId,sessionId};
  }
  const owner=await actor('hold.owner','owner','{}');
  const sql=async(action,data)=>(await db.query('select public.wow_finance_service($1,$2) as receipt',
    [action,JSON.stringify(data)])).rows[0].receipt;
  const api=createFinanceActions({moduleRpc:(name,action,data)=>{
    assert.equal(name,'wow_finance_service');
    return sql(action,data);
  }});
  const rpc=(action,body,as=owner)=>api[action]({body:{commandId:randomUUID(),...body},actor:as});
  const direct=(action,body)=>sql(action,{...owner,...body});
  const balance=async()=>(await db.query("select wow_fin.balance($1,'main:USD') as balance",[workspace])).rows[0].balance;
  const slip=async(employee,period='2025-12')=>(await rpc('payroll.list',{tab:'slips',employee,period})).items[0];
  const save=(id,version,extra={})=>rpc('payroll.employee',{id,version,profile:{
    name:'Worker',model:'monthly',rate:'2600',currency:'USD',days:26,box:'main:USD',cycleDay:10,...extra
  }});
  return {db,module,workspace,rpc,direct,actor,slip,balance,save};
}

test('PostgreSQL reserves two pay cycles without cash, pays only the available salary and releases once after termination',async t=>{
  const {db,module,workspace,rpc,direct,actor,slip,balance,save}=await fixture(t);
  const viewer=await actor('hold.viewer','custom','{payroll.view}');
  const employee=randomUUID();
  const first=hold(employee);
  const second=hold(employee,{period:'2026-01',day:'2026-02-09',amount:'150.00',days:'1.5',dailyRate:'100.00'});
  const pay=(cycle,expected,extra={})=>rpc('payroll.pay',{period:cycle.period,day:cycle.day,
    employees:[{employee,cycleDay:10,box:'main:USD',expected,...extra}]});
  const reverse=id=>rpc('payroll.reverse',{id,day:'2026-02-11',reason:'Test reversal'});
  const summary=async cycle=>{
    const row=await slip(employee,cycle.period);
    return [row.net,row.held,row.heldTotal,row.paidAmount,row.remaining==='0'?'0.00':row.remaining,row.released,row.paid,row.frozen];
  };
  await save(employee,0);
  await rpc('finance.transaction',{day:'2025-01-01',kind:'income',amount:'5000',box:'main:USD',currency:'USD',description:'Opening'});
  await assert.rejects(rpc('payroll.hold',first,viewer),/ACCESS_DENIED/);
  await assert.rejects(rpc('payroll.hold',{...first,cycleDay:1}),/CONFLICT/);
  await assert.rejects(rpc('payroll.hold',{...first,expected:'2599'}),/CONFLICT/);
  await assert.rejects(rpc('payroll.hold',{...first,currency:'TRY'}),/INVALID_CURRENCY/);
  await assert.rejects(rpc('payroll.hold',{...first,day:'2025-12-09'}),/INVALID_PAY_DATE/);
  await assert.rejects(rpc('payroll.hold',{...first,day:'2099-01-01'}),/INVALID_PAY_DATE/);
  await assert.rejects(direct('payroll.hold',{...first,amount:'2600.01'}),/INVALID_SALARY_AMOUNT/);
  await assert.rejects(direct('payroll.hold',{...second,dailyRate:'1.00'}),/INVALID_SALARY_AMOUNT/);
  const receipt=await rpc('payroll.hold',first);
  assert.equal(receipt.id,first.commandId);
  assert.deepEqual(await rpc('payroll.hold',first),receipt);
  await assert.rejects(rpc('payroll.hold',{...first,amount:'126.00'}),/IDEMPOTENCY_MISMATCH/);
  await assert.rejects(reverse(receipt.id),/INVALID_REVERSAL/);
  assert.deepEqual(await summary(first),['2600.00','125.00','125.00','0.00','2475.00','0.00',false,true]);
  await rpc('payroll.hold',second);
  assert.equal(await balance(),'5000.00');
  assert.equal((await db.query("select count(*)::int as n from wow_fin.legs where workspace=$1 and entry in ($2,$3)",
    [workspace,first.commandId,second.commandId])).rows[0].n,0);
  // A schema refresh must not lose allocations or invalidate an outstanding settlement.
  await db.exec(module);
  const resource=(await rpc('payroll.list',{tab:'resources'})).items[0];
  assert.deepEqual([resource.heldTotal,resource.heldThrough,resource.heldVersion],['275.00',second.day,second.commandId]);
  assert.deepEqual(await summary(first),['2600.00','125.00','275.00','0.00','2475.00','0.00',false,true]);
  assert.deepEqual(await summary(second),['2600.00','150.00','275.00','0.00','2450.00','0.00',false,true]);
  await assert.rejects(pay(first,'2600.00'),/CONFLICT/);
  await assert.rejects(pay(first,'2475.00',{amount:'2475.01'}),/INVALID_SALARY_AMOUNT/);
  const paid=await pay(first,'2475.00');
  assert.deepEqual(await summary(first),['2600.00','125.00','275.00','2475.00','0.00','0.00',false,true]);
  await reverse(paid.payments[0]);
  assert.deepEqual(await summary(first),['2600.00','125.00','275.00','0.00','2475.00','0.00',false,true]);
  await pay(first,'2475.00');
  await pay(second,'2450.00');
  assert.equal(await balance(),'75.00');
  const payout=release(employee,resource.heldVersion);
  await assert.rejects(direct('payroll.releaseHold',{...payout,confirmed:false}),/INVALID_FINANCE_INPUT/);
  await assert.rejects(rpc('payroll.releaseHold',payout,viewer),/ACCESS_DENIED/);
  await assert.rejects(rpc('payroll.releaseHold',{...payout,expected:'274.99'}),/CONFLICT/);
  await assert.rejects(rpc('payroll.releaseHold',{...payout,heldVersion:first.commandId}),/CONFLICT/);
  await assert.rejects(rpc('payroll.releaseHold',{...payout,box:'main:TRY'}),/INVALID_CURRENCY/);
  await assert.rejects(rpc('payroll.releaseHold',{...payout,day:'2026-02-08'}),/INVALID_PAY_DATE/);
  await assert.rejects(rpc('payroll.releaseHold',{...payout,day:'2099-01-01'}),/INVALID_PAY_DATE/);
  await assert.rejects(rpc('payroll.releaseHold',payout),/INVALID_INSUFFICIENT_BALANCE/);
  assert.equal(await balance(),'75.00');
  assert.equal((await slip(employee)).heldTotal,'275.00');
  await save(employee,1,{status:'terminated',active:false});
  await assert.rejects(rpc('payroll.hold',hold(employee,{period:'2026-02',day:'2026-02-11'})),/INVALID_SALARY/);
  await rpc('finance.transaction',{day:'2026-02-10',kind:'income',amount:'200',box:'main:USD',currency:'USD',description:'Funding'});
  const result=await rpc('payroll.releaseHold',payout);
  assert.equal(result.id,payout.commandId);
  assert.deepEqual(await rpc('payroll.releaseHold',payout),result);
  await assert.rejects(rpc('payroll.releaseHold',{...payout,commandId:randomUUID()}),/CONFLICT/);
  await assert.rejects(reverse(result.id),/INVALID_REVERSAL/);
  assert.equal(await balance(),'0.00');
  for(const cycle of [first,second]){
    assert.deepEqual(await summary(cycle),['2600.00','0.00','0.00','2600.00','0.00',cycle.amount,true,true]);
    await assert.rejects(pay(cycle,cycle.amount),/INVALID_PAID_PERIOD/);
  }
});

test('Payroll editors cannot settle themselves or reuse an old confirmation for another equal balance',async t=>{
  const {rpc,actor,slip,balance,save}=await fixture(t);
  const editor=await actor('hold.editor','custom','{payroll.view,payroll.edit}');
  const employee=randomUUID();
  await save(employee,0,{rewardAccountId:editor.userId});
  await rpc('finance.transaction',{day:'2025-01-01',kind:'income',amount:'500',box:'main:USD',currency:'USD',description:'Opening'});
  const first=hold(employee);
  await assert.rejects(rpc('payroll.hold',first,editor),/ACCESS_DENIED/);
  await rpc('payroll.hold',first);
  const payout=release(employee,first.commandId,{expected:first.amount,reason:'other'});
  await assert.rejects(rpc('payroll.releaseHold',payout,editor),/ACCESS_DENIED/);
  await rpc('payroll.releaseHold',payout);
  assert.equal((await slip(employee)).remaining,'2475.00');
  const next=hold(employee,{expected:'2475.00',day:'2026-02-10'});
  await rpc('payroll.hold',next);
  await assert.rejects(rpc('payroll.releaseHold',{...payout,commandId:randomUUID()}),/CONFLICT/);
  await rpc('payroll.releaseHold',payout);
  const row=await slip(employee);
  assert.deepEqual([row.heldVersion,row.heldTotal,row.released,row.paidAmount,row.remaining],
    [next.commandId,'125.00','125.00','125.00','2350.00']);
  assert.equal(await balance(),'375.00');
});

test('An owner archive replays a salary advance, partial payment and held wages exactly once',async t=>{
  const {db,rpc,workspace,save,slip,balance}=await fixture(t);
  const employee=randomUUID();
  const read=async()=>{
    const row=await slip(employee);
    return [row.advances,row.net,row.held,row.released,row.paidAmount,row.remaining,await balance()];
  };
  await db.exec('begin');
  await save(employee,0);
  await rpc('finance.transaction',{day:'2025-01-01',kind:'income',amount:'3000',box:'main:USD',currency:'USD',description:'Opening'});
  await rpc('payroll.attendance',{rows:[{id:randomUUID(),version:0,employee,kind:'advance',day:'2025-12-11',amount:'100.50',box:'main:USD'}]});
  await rpc('payroll.pay',{period:'2025-12',day:'2025-12-12',employees:[{employee,cycleDay:10,box:'main:USD',expected:'2499.50',amount:'399.50'}]});
  const first=hold(employee,{amount:'40.50',expected:'2100.00'});
  const second=hold(employee,{amount:'100',expected:'2059.50',days:'1',dailyRate:'100.0000'});
  await rpc('payroll.hold',first);
  await rpc('payroll.hold',second);
  assert.deepEqual(await read(),['100.50','2499.50','140.50','0.00','399.50','1959.50','2500.00']);
  await rpc('payroll.releaseHold',release(employee,second.commandId,{expected:'140.50'}));
  const final=['100.50','2499.50','0.00','140.50','540.00','1959.50','2359.50'];
  assert.deepEqual(await read(),final);
  const {commands}=await rpc('finance.archive',{scope:'all'});
  assert.equal(commands.length,7);
  // Undo the fixture writes, then exercise both the Edge importer and real SQL replay path.
  await db.exec('rollback');
  const restore=preview=>rpc('finance.restore',{workspace,commands,scope:'all',preview});
  assert.deepEqual(await restore(true),{new:7,existing:0,preview:true});
  assert.equal(await slip(employee),undefined);
  assert.deepEqual(await restore(false),{new:7,existing:0,preview:false});
  assert.deepEqual(await read(),final);
  assert.deepEqual(await restore(false),{new:0,existing:7,preview:false});
  assert.deepEqual(await read(),final);
});
