import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {createProviderTestDatabase} from '../supabase/testing/provider-fixtures.mjs';
import {createFinanceActions,validateFinanceAction} from '../supabase/functions/wow-cloud/modules/finance.mjs';

const C=createRequire(import.meta.url)('../modules/finance/core.js');
const day='2025-06-05';
const box=(currency,opening='0',name='Bank')=>({
  commandId:randomUUID(),id:randomUUID(),kind:'box',profile:{name,currency},opening,day
});

test('Edge negotiates ISO support with PostgreSQL and preserves the four main cashbox IDs',async()=>{
  const list=async response=>createFinanceActions({moduleRpc:async()=>response})['finance.list']({body:{tab:'boxes'},actor:{}});
  const old={items:[],more:false};
  assert.deepEqual(await list(old),old);
  const {currencyCodes}=await list({...old,isoCash:true});
  assert.equal(currencyCodes.length,155);
  assert.equal(new Set(currencyCodes).size,currencyCodes.length);
  assert.deepEqual(currencyCodes.slice(0,4),['USD','TRY','EUR','SYP']);
  for(const code of currencyCodes){
    assert.equal(validateFinanceAction('finance.resource',box(code)).profile.currency,code);
    assert.ok(C.currencyName(code,'ar').startsWith(code));
  }
  for(const c of ['BTC','XTS','XXX','XAU','usd','TL',' ',false,null,'XYZ']){
    assert.throws(()=>validateFinanceAction('finance.resource',box(c)));
    assert.throws(()=>validateFinanceAction('finance.quote.manual',{commandId:randomUUID(),base:'USD',counter:c,at:day+'T00:00Z',source:'test',rate:'1'}));
  }
  assert.throws(()=>validateFinanceAction('finance.resource',box('KWD','1.234')));
  assert.throws(()=>validateFinanceAction('finance.list',{tab:'ledger',box:'main:AED'}));
});

test('existing and new finance ledgers keep custom bank balances and mirror only compatible legs',async t=>{
  const db=await createProviderTestDatabase();t.after(()=>db.close());
  const sql=await readFile(new URL('../supabase/modules/finance.sql',import.meta.url),'utf8');
  await db.exec(sql);
  const userId=randomUUID(),sessionId=randomUUID(),w=randomUUID(),actor={userId,sessionId};
  await db.query('insert into auth.users(id) values($1)',[userId]);
  await db.query("insert into public.wow_workspaces(id,name) values($1,'Currency test')",[w]);
  await db.query("insert into public.wow_accounts(id,workspace_id,login_email,username,name,role) values($1,$2,'fx@wow.invalid','finance.fx','Owner','owner')",[userId,w]);
  await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,userId]);
  await db.query('insert into public.wow_sessions(session_id,account_id,session_version) values($1,$2,1)',[sessionId,userId]);
  const rpc=async(_,act,b)=>(await db.query('select public.wow_finance_service($1,$2::jsonb) r',[act,JSON.stringify(b)])).rows[0].r;
  const api=createFinanceActions({moduleRpc:rpc});
  const send=(action,body)=>api[action]({body,actor});
  const boxes=()=>send('finance.list',{tab:'boxes'});
  const balance=async id=>C.units((await boxes()).items.find(b=>b.id===id).balance);
  const mirrors=async()=> (await db.query("select payload from public.wow_records where workspace_id=$1 and store='settings' and (record_id#>>'{}') like 'cashbox-entry/finance/%'",[w])).rows.map(r=>r.payload);
  const main='main:USD';
  await send('finance.transaction',{commandId:randomUUID(),currency:'USD',amount:'15.00',kind:'income',box:main,day,description:'Old balance'});
  await db.exec("alter table wow_fin.legs drop constraint legs_iso4217_currency, add constraint legs_currency_check check(currency in ('USD','EUR','TRY','SYP'));");
  await db.exec(sql);
  assert.equal(await balance(main),1500n);
  const {items,currencyCodes}=await boxes();
  assert.equal(items.length,4);
  const accepted=(await db.query("select code from unnest($1::text[]) as code where wow_fin.cash_currency(code)",[[...currencyCodes,'XYZ','XXX','XAU','XTS','usd','TL']])).rows.map(r=>r.code);
  assert.deepEqual(accepted.sort(),[...currencyCodes].sort());
  await assert.rejects(()=>rpc(null,'finance.resource',{...actor,...box('XXX'),version:0}),/INVALID_CURRENCY/);
  const a=box('AED','200','First'),b=box('AED','25.01','Second'),c=box('SAR');
  a.profile.accountKind='bank';
  for(const saved of [a,b,c])await send('finance.resource',saved);
  const olderClient={...a,version:1,commandId:randomUUID(),opening:'0',profile:{...a.profile}};
  delete olderClient.profile.accountKind;
  await send('finance.resource',olderClient);
  assert.equal((await boxes()).items.find(x=>x.id===a.id).accountKind,'bank');
  await assert.rejects(()=>send('finance.resource',{...box('SAR'),id:a.id,version:2}),/INVALID_OPENING_BALANCE/);
  const swap={commandId:randomUUID(),fromBox:a.id,toBox:b.id,day,amount:'5.01'};
  await send('finance.transfer',swap);
  await send('finance.transfer',swap);
  assert.equal(await balance(a.id),19499n);
  assert.equal(await balance(b.id),3002n);
  await assert.rejects(()=>send('finance.transfer',{...swap,commandId:randomUUID(),amount:'195'}),/INVALID_INSUFFICIENT_BALANCE/);
  const transfer={...swap,commandId:randomUUID(),toBox:c.id,amount:'9.00'};
  await assert.rejects(()=>send('finance.transfer',transfer),/INVALID_QUOTE/);
  const quote=async counter=>(await send('finance.quote.manual',{commandId:randomUUID(),base:'AED',counter,at:day+'T00:00:00Z',source:'Fixture',rate:'0.25'})).id;
  await send('finance.transfer',{...transfer,quote:await quote('SAR')});
  assert.equal(await balance(c.id),225n);
  assert.equal((await mirrors()).length,1);
  await send('finance.transfer',{...transfer,commandId:randomUUID(),toBox:main,quote:await quote('USD')});
  assert.equal(await balance(main),1725n);
  const mirror=await mirrors();
  assert.equal(mirror.length,2);
  assert.ok(mirror.every(record=>record.legs.length===1&&record.legs[0].currency==='USD'));
  assert.ok(mirror.some(record=>record.legs[0].units===225));
  const report=await send('finance.list',{tab:'statement',box:a.id});
  assert.equal(C.units(report.items.at(-1).balance),17699n);
  assert.ok(report.items.every(line=>line.currency==='AED'));
  await db.exec(sql);
  assert.equal(await balance(a.id),17699n);
});
