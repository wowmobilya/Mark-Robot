'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const bank = require('../modules/finance/bank-reconciliation.js');

test('parses UTF-8, decimal and date settings, signed amounts and quoted cells', () => {
  const sample = '\uFEFFالتاريخ;المبلغ;العملة;المرجع;الوصف\r\n٢٤.١٢.٢٠٢٦;-١٥٠,٢٥;USD;P-01;"نقل; ""اختبار""\r\nبنك"\r\n25.12.2026;350,04;usd;P-02;دفعة';
  const rows = bank.parseStatement(sample, { dateFormat: 'dmy', decimal: ',' });
  assert.deepEqual(rows.map(({ date, minor, currency, line }) => ({ date, minor, currency, line })), [
    { date: '2026-12-24', minor: -15025, currency: 'USD', line: 2 },
    { date: '2026-12-25', minor: 35004, currency: 'USD', line: 4 }
  ]);
  assert.equal(rows[0].description, 'نقل; "اختبار"\nبنك');
  assert.deepEqual(bank.dateWindow(rows), { from: '2026-12-21', to: '2026-12-28' });
});

test('ambiguous formatting, invalid dates, absent currency, and malformed CSV report errors safely', () => {
  const top = 'date,amount,currency\n';
  for (const [source, code] of [
    ['date,amount\n2026-12-24,50', 'missingColumns'],
    [top + '2026-12-24,"1.000",USD', 'badRow'],
    [top + '2026-02-30,12,USD', 'badRow'],
    [top + '2026-12-24,0,USD', 'badRow'],
    [top + '2026-12-24,50,\$USD', 'badRow'],
    [top + '2026-12-24,50,"USD', 'badRow'],
    [top, 'empty'],
    [top + '2026-12-24,50,USD\n'.repeat(2001), 'fileError']
  ]) assert.throws(() => bank.parseStatement(source), error => error.code === code);
});

test('suggestions retain direction, date, currency, bank account and source duplicates', () => {
  const selected = { id: 'bank-a', currency: 'USD' };
  const rows = bank.parseStatement(
    'date,amount,currency,reference,description\n' +
    '2026-12-24,100.00,USD,transfer-a,incoming\n' +
    '2026-12-25,-100.00,USD,transfer-b,outgoing\n' +
    '2026-12-25,-50.00,USD,transfer-c,withdrawal\n' +
    '2026-12-26,76.00,USD,batch-7,bank\n' +
    '2026-12-26,76.00,USD,batch-7,bank\n' +
    '2026-12-26,71.00,USD,INV-71,partial invoice\n' +
    '2026-12-26,100.00,EUR,x,wrong currency\n' +
    '2026-12-26,51.00,USD,,ambiguous'
  );
  const record = (id, amount, values = {}) => ({
    id, amount, day: '2026-12-25', currency: 'USD', box: 'bank-a', ...values
  });
  const ledger = [
    record('L-a', '100.00', { reference: 'transfer-a' }),
    record('L-b', '-100.00', { reference: 'transfer-b' }),
    record('L-x', '50.00'),
    record('L-y', '-50.00', { box: 'bank-b' }),
    record('L-z', '-50.00', { reversed: true }),
    record('L-51-a', '51.00'),
    record('L-51-b', '51.00'),
    record('L-51-c', '51.00', { day: '2026-11-25' })
  ];
  const invoices = [
    { id: 'I-71', remaining: '90.00', status: 'pending', currency: 'USD', reference: 'INV-71' },
    { id: 'I-71-draft', remaining: '71.00', status: 'draft', currency: 'USD', reference: 'INV-71' }
  ];
  const results = bank.reconcile({ rows, ledger, invoices, bank: selected });
  assert.deepEqual(results.map(result => result.status),
    ['likely', 'likely', 'unmatched', 'duplicate', 'duplicate', 'invoice', 'mismatch', 'ambiguous']);
  assert.deepEqual(results.map(result => result.matches.map(row => row.id)),
    [['L-a'], ['L-b'], [], [], [], ['I-71'], [], ['L-51-a', 'L-51-b']]);
});

test('a single ledger candidate cannot be shown as unambiguous for two statement rows', () => {
  const selected = { id: 'bank-a', currency: 'USD' };
  const rows = bank.parseStatement('date,amount,currency,description\n2026-12-24,90,USD,first\n2026-12-25,90,USD,second');
  const ledger = [{ id: 'entry', amount: '90', currency: 'USD', box: 'bank-a', day: '2026-12-25' }];
  assert.deepEqual(bank.reconcile({ rows, ledger, invoices: [], bank: selected }).map(r => r.status), ['ambiguous', 'ambiguous']);
});

test('identity requires the active finance owner and selected work area', () => {
  const key = patch => bank.accountKey({
    can: permission => permission === 'finance.view',
    getSession: () => ({ currentAccount: { role: 'owner', id: 'owner' }, workspaceId: 'one', userId: 'owner', ...patch }),
    isRevalidating: () => false
  });
  assert.equal(key(), '["one","owner"]');
  assert.equal(key({ currentAccount: { role: 'staff', id: 'owner' } }), '');
  assert.equal(key({ userId: 'other' }), '');
  assert.equal(key({ workspaceId: null }), '');
  assert.notEqual(key({ workspaceId: 'two' }), key());
});
