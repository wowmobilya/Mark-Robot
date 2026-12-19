import test from 'node:test';
import assert from 'node:assert/strict';
import {createFinanceActions} from '../supabase/functions/wow-cloud/modules/finance.mjs';

const key=n=>'d099eafd-4000-4d25-9500-d0000000000'+n;
const actor={userId:key(1),sessionId:key(2)};
const employeeId=key(3),leaderId=key(4),period='2026-12',app='chat';
const entry={app,period,employeeId,version:key(5),commandId:key(6),day:'2026-12-18',note:'حساب الفريق'};
function mock(){
  const calls=[];
  const actions=createFinanceActions({moduleRpc:async(...args)=>{calls.push(args);return {ok:true};}});
  return {calls,run:(mode,b)=>actions['workerPiecework.'+mode]({body:{action:'workerPiecework.'+mode,...b},actor})};
}
test('Team reads forward only filters and authenticated session',async()=>{
  const {calls,run}=mock();
  for(const input of [{app,period},{app:'mark',period,employeeId,leaderId},{app:'showroom',period,employeeId},{app:'accounting',period}]){
    await run('team',input);
    assert.deepEqual(calls.pop(),['wow_finance_service','workerPiecework.team',{...input,...actor}]);
  }
  for(const invalid of [{period:'2025-13'},{leaderId:null},{employeeId:'bad'},{app:'management'},{readOnly:true},{sessionId:leaderId}]){
    await assert.rejects(run('team',{app,period,...invalid}),{status:422});
  }
  assert.equal(calls.length,0);
});
test('Leader records preserve exact rates, counts, payments and cancellation references',async()=>{
  const {calls,run}=mock();
  for(const details of [...['piece','monthly','daily'].map(model=>({kind:'rate',model,rate:'1.23'})),
    {kind:'earn',quantity:999999},{kind:'payment',amount:'12.01'},{kind:'advance',amount:'0.01'},{kind:'void',targetId:key(7)}]){
    await run('teamRecord',{...entry,...details});
    assert.deepEqual(calls.pop(),['wow_finance_service','workerPiecework.teamRecord',{...entry,...details,...actor}]);
  }
});
test('Team requests reject extra fields, wrong dates, identity substitution and invalid amounts before service',async()=>{
  const {calls,run}=mock();
  for(const invalid of [{amount:'-1'},{amount:'1.333'},{amount:1},{amount:'0'},{amount:'01.10'},
    {userId:leaderId},{leaderId},{version:'invalid'},{commandId:null},{note:'x'.repeat(501)},{period:'2026-11'},{day:'2026-12-32'},
    {kind:'earn',quantity:1},{kind:'rate',model:'piece',rate:'2'},{kind:'void',targetId:key(8)},{kind:'deduction'},{kind:'constructor'}]){
    await assert.rejects(run('teamRecord',{...entry,kind:'payment',amount:'9',...invalid}),{status:422});
  }
  for(const invalid of [{kind:'rate',model:'hourly',rate:'123'},{kind:'rate',model:'daily',rate:'0.00'},
    {kind:'earn',quantity:1.3},{kind:'earn',quantity:0},{kind:'earn',quantity:1000000},{kind:'void'}]){
    await assert.rejects(run('teamRecord',{...entry,...invalid}),{status:422});
  }
  assert.equal(calls.length,0);
});
