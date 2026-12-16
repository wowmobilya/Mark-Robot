'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const core=require('../account-statement-core.js');
const ledger=require('../modules/business-apps/ledger.js');

test('round decimal half cents consistently on original and legacy foreign receipts',()=>{
  for(const sign of [-1,1]){
    assert.equal(core.cents(sign*10.075),sign*1008);
    assert.equal(core.cents(sign*1.005),sign*101);
    assert.equal(core.paymentValue({currency:'TRY',amount:sign*403,usdTry:40}).cents,sign*1008);
    assert.equal(core.paymentValue({currency:'EUR',amount:sign*1.005,usdEur:1}).cents,sign*101);
  }
  for(const invalid of [null,undefined,'','4x',NaN,Infinity,1e25])assert.equal(core.cents(invalid),null);
});

test('settlement counts deposits once, preserves credit and never reports a missing FX rate as paid',()=>{
  const inv={grandTotal:100,depositUSD:10.075};
  const rows=[{isDeposit:true,amountUSD:10.075},{amountUSD:89.91}];
  const position=ledger.settlement(inv,rows,'ar');
  assert.equal(position.paid,99.99);
  assert.equal(position.dueUSD,.01);
  assert.equal(position.count,2);
  assert(position.progress<100);
  const over=ledger.settlement(inv,[...rows,{amountUSD:1.01}],'ar');
  assert.equal(over.credit,true);
  assert.equal(over.amountUSD,1);
  assert.equal(over.dueUSD,0);
  for(const bill of [inv,{...inv,usdTry:40}]){
    const missing=ledger.settlement(bill,[{currency:'TRY',amount:400}],'en');
    assert.equal(missing.review,true);
    assert.equal(missing.dueUSD,null);
    assert.equal(missing.paid,null);
  }
  assert.equal(ledger.pieces([{qty:3},{qty:'5'},{}]),9);
  assert.equal(ledger.pieces([{qty:-3}]),null);
});

test('cash transfer accepts Arabic and Persian decimal input, preserving two exact currency legs',async()=>{
  const {makeEntry,cashRows}=await import('../cashboxes.mjs');
  const entry=makeEntry({currency:'USD',type:'transfer',amount:'١٠٫٢٥',target:'TRY',received:'۴۰۰,۵۰'},'one','2026-12-01');
  assert.equal(cashRows([entry],[],'USD')[0].units,-1025);
  assert.equal(cashRows([entry],[],'TRY')[0].units,40050);
});
