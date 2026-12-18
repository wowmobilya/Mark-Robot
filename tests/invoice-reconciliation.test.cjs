'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../account-statement-core.js');
const ledger = require('../modules/business-apps/ledger.js');

const first = '2026-01-31';
const next = '2026-02-01';
function invoice(fields = {}) {
  return { id: 'i', companyId: 'c', regDate: first, invNo: 'A5000', grandTotal: 40,
    currency: 'USD', payments: [], ...fields };
}
function payment(id, fields) {
  return { id, invoiceId: 'i', companyId: 'c', date: first, ...fields };
}
function state(invoices, payments = []) {
  return { companies: [{ id: 'c', name: 'Test' }], invoices, payments };
}

// All expected amounts come from independent integer-cent arithmetic.
function reconcile(model, opening, closing) {
  assert.equal(model.incomplete, false);
  const t = model.totals;
  assert.equal(t.opening, opening / 100);
  let debit = 0, credit = 0;
  for (const entry of model.entries) {
    debit += entry.debitCents;
    credit += entry.creditCents;
    assert.equal(entry.balance, (opening + debit - credit) / 100);
  }
  assert.equal(t.debit, debit / 100);
  assert.equal(t.creditMovement, credit / 100);
  assert.equal(opening + debit - credit, closing);
  assert.equal(t.closing, closing / 100);
  assert.equal(t.due, Math.max(0, closing) / 100);
  assert.equal(t.credit, Math.max(0, -closing) / 100);
}

test('A5000: 5000 received on a 40 sale leaves a 4960 customer credit', () => {
  const inv = invoice({ depositUSD: 5000, depositDate: first });
  const data = state([inv]);
  const model = core.build(data, 'c', { to: first });
  reconcile(model, 0, -496000);
  const t = model.totals;
  assert.deepEqual([t.invoiced, t.received, t.invoiceCount, t.paymentCount], [40, 5000, 1, 1]);
  const s = ledger.summary(data, first, true);
  assert.deepEqual([s.review, s.sales, s.received, s.due, s.credit], [false, 40, 5000, 0, 4960]);
  const p = ledger.settlement(inv, [], 'ar');
  assert.deepEqual([p.paid, p.amountUSD, p.credit, p.dueUSD], [5000, 4960, true, 0]);
});

test('a refund reduces customer credit while a credit note increases it', () => {
  const inv = invoice({ depositUSD: 5000, depositDate: first });
  const note = invoice({ id: 'n', invNo: 'CN1', regDate: next, grandTotal: -12.34 });
  const data = state([inv, note], [payment('refund', { amountUSD: -50, date: next })]);
  const model = core.build(data, 'c', { from: next, to: next });
  reconcile(model, -496000, -492234);
  const t = model.totals;
  assert.deepEqual([t.invoiced, t.creditNotes, t.received, t.refunded], [0, 12.34, 0, 50]);
  reconcile(core.build(data, 'c', { to: next }), 0, -492234);
});

test('half-cent tax rounds symmetrically and the credit reverses the full taxed sale', () => {
  for (const sign of [1, -1]) assert.equal(core.scaledCents(sign * 0.05, 10, 100), sign);
  const sale = core.invoiceTotals([{ totalUSD: 0.05 }], 0, true, 10);
  assert.equal(sale.kdvAmtUSD, 0.01);
  assert.equal(sale.grandUSD, 0.06);
  const data = state([invoice({ grandTotal: sale.grandUSD }),
    invoice({ id: 'n', invNo: 'CN1', regDate: next, grandTotal: -0.06 })]);
  reconcile(core.build(data, 'c', { from: next, to: next }), 6, 0);
});

test('mixed currency receipts use their historical rates, rounding each movement once', () => {
  const inv = invoice({ usdTry: 30, usdEur: 0.9 });
  const rows = [
    payment('try', { amount: 403, currency: 'TRY', usdTry: 40 }),
    payment('eur', { amount: 8, currency: 'EUR', usdEur: 0.8 }),
    payment('usd', { amountUSD: 2.01 }),
    payment('refund', { amount: -403, currency: 'TRY', usdTry: 40 })
  ];
  const model = core.build(state([inv], rows), 'c', { to: first });
  reconcile(model, 0, 2799);
  assert.equal(model.totals.received, 22.09);
  assert.equal(model.totals.refunded, 10.08);
  assert.equal(ledger.settlement(inv, rows, 'ar').dueUSD, 27.99);
});

test('every monthly cutoff carries forward the exact prior balance even with unsorted mirrored payments', () => {
  for (let i = 1; i <= 32; i++) {
    const sale = i * 197, receipt = 1000 + (i * 73) % 3111, refund = i * 7;
    const rows = [payment('b', { amountUSD: -refund / 100, date: next }),
      payment('a', { amountUSD: receipt / 100 })];
    const data = state([invoice({ grandTotal: sale / 100, payments: rows.map(r => ({ ...r })) })], rows);
    const carried = sale - receipt;
    reconcile(core.build(data, 'c', { to: first }), 0, carried);
    reconcile(core.build(data, 'c', { from: next, to: next }), carried, carried + refund);
    reconcile(core.build(data, 'c', { to: next }), 0, carried + refund);
  }
});

test('a stored tombstone suppresses just the deleted embedded payment', () => {
  const inv = invoice({ payments: [payment(7, { amountUSD: 25 }), payment(8, { amountUSD: 5 })] });
  const data = state([inv], [{ id: '7', invoiceId: 'i', deleted: true }]);
  const model = core.build(data, 'c', { to: first });
  assert.equal(model.totals.received, 5);
  assert.equal(model.totals.paymentCount, 1);
  reconcile(model, 0, 3500);
  assert.equal(ledger.summary(data, first, true).due, 35);
});

test('a payment explicitly naming another customer makes the statement incomplete', () => {
  const data = state([invoice()], [payment('wrong', { amountUSD: 9, companyId: 'other' })]);
  data.companies.push({ id: 'other', name: 'Other' });
  assert.equal(core.build(data, 'c', { to: first }).incomplete, true);
});

test('an explicitly cleared depositUSD overrides the legacy deposit field', () => {
  const legacy = invoice({ deposit: 20, depositDate: first });
  assert.equal(ledger.settlement(legacy, [], 'ar').paid, 20);
  reconcile(core.build(state([legacy]), 'c', { to: first }), 0, 2000);
  const inv = { ...legacy, depositUSD: null };
  const p = ledger.settlement(inv, [], 'ar');
  assert.deepEqual([p.paid, p.dueUSD], [0, 40]);
  reconcile(core.build(state([inv]), 'c', { to: first }), 0, 4000);
});

test('invoice position follows the statement cutoff without changing posted receipts',()=>{
 const bill=invoice({paymentDueDate:'2026-01-30',depositUSD:1.01,depositDate:next});
 const rows=[{amountUSD:20,date:first},{amountUSD:18.99,date:next}];
 assert.equal(ledger.positionAt(bill,rows,'ar',first).state,'overdue');
 assert.equal(ledger.positionAt(bill,rows,'ar',first).future,2);
 assert.equal(ledger.positionAt(bill,rows,'ar',first).dueUSD,20);
 assert.equal(ledger.positionAt(bill,rows,'ar',next).state,'paid');
 assert.equal(ledger.settlement(bill,rows,'ar').paid,40);
 assert.equal(ledger.positionAt({...bill,currency:'TRY'},rows,'ar',first).state,'review');
 assert.equal(ledger.positionAt(bill,[{amountUSD:8,isDeposit:true}],'ar',first).state,'review');
 assert.equal(ledger.positionAt(bill,rows,'ar',first,true).amountUSD,null);
});
test('Mark proposes exact single-invoice settlements only and identifies matching native receipts',()=>{
 const bill=invoice(),row={date:first,amountUSD:10,originalCurrency:'TRY',originalAmount:403,receiptType:'cash'};
 const input={date:first,amount:403,currency:'TRY',method:'cash',rates:{usdTry:40.3}};
 const check=(patch={},rows=[row],inv=bill)=>ledger.advice(inv,rows,{...input,...patch},first);
 assert.equal(check().suggestion,1209);
 assert.equal(check().duplicate,true);
 for(const patch of [{date:next},{method:'bank_transfer'},{currency:'USD'},{amount:400}])assert.equal(check(patch).duplicate,false);
 for(const patch of [{date:next},{date:'x'},{rates:{}},{onAccount:true}])assert.equal(check(patch).suggestion,null);
 assert.equal(check({},[row,{...row,date:next}]).suggestion,null);
 assert.equal(check({},[row],{...bill,voided:true}).suggestion,null);
 assert.equal(check({},[{amountUSD:5000}]).current.state,'credit');
 assert.equal(check({},[{amountUSD:5000}]).suggestion,null);
 assert.equal(check({currency:'EUR',rates:{usdEur:0.5}},[],{...bill,grandTotal:0.01}).suggestion,null);
 assert.equal(core.invoiceCurrencyAmount(10.075,{currency:'EUR',usdEur:0.8}),8.06);
 assert.equal(core.invoiceCurrencyAmount(-10.075,{currency:'EUR',usdEur:0.8}),-8.06);
});
