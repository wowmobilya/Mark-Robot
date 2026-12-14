const test = require('node:test');
const assert = require('node:assert/strict');
const { summarize } = require('../modules/chat/prep-assistant.js');
test('priorities over the full order preserve ties, ignore complete lines and never read prices', () => {
  const rows = Array.from({ length: 251 }, (_, i) =>
    Object.freeze({
      key: String(i),
      name: 'p' + i,
      qty: 5,
      ready: i === 250 ? 4 : i === 1 ? 1 : 5,
      get priceUSD() {
        throw Error('private');
      },
    }),
  );
  const waiting = { key: 'w', qty: 12, ready: 0, name: 'shelf' };
  assert.deepEqual(summarize([...rows, waiting, { ...waiting, key: 'later' }]), {
    partial: 2,
    waiting: 2,
    finish: { key: '250', name: 'p250', left: 1 },
    largest: { key: 'w', name: 'shelf', left: 12 },
  });
});
test('a single incomplete line is highlighted once, invalid quantities give no advice', () => {
  const row = { key: 'a', name: 'chair', qty: 4, ready: 1 };
  assert.equal(summarize([row]).largest, null);
  assert.equal(summarize([{ ...row, ready: 5 }]), null);
  assert.equal(summarize([{ ...row, ready: NaN }]), null);
  assert.deepEqual(summarize([{ ...row, ready: 4 }]), {
    partial: 0,
    waiting: 0,
    finish: null,
    largest: null,
  });
});
