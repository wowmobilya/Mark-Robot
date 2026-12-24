'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');

test('cash card currency formatting keeps exact cents, signs, and two digits', async () => {
  const { formatCashboxBalance } = await import('../cashboxes.mjs');
  assert.equal(formatCashboxBalance(125040, 'en'), '1,250.40');
  assert.equal(formatCashboxBalance(-253, 'en'), '-2.53');
  assert.equal(formatCashboxBalance(-1, 'en'), '-0.01');
  assert.equal(formatCashboxBalance(Number.MAX_SAFE_INTEGER, 'en'), '90,071,992,547,409.91');
  assert.equal(formatCashboxBalance(Number.MAX_SAFE_INTEGER - 1, 'en'), '90,071,992,547,409.90');
  assert.equal(formatCashboxBalance(-Number.MAX_SAFE_INTEGER, 'en'), '-90,071,992,547,409.91');
  assert.equal(formatCashboxBalance(-1, 'en', 'USD'), '-$0.01');
  assert.equal(formatCashboxBalance(4509, 'ar'), '45.09');
  assert.equal(formatCashboxBalance(Number.MAX_SAFE_INTEGER + 1, 'en'), '—');
});
