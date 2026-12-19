const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');

const dart = readFileSync(join(__dirname, '../../lib/src/document_share.dart'), 'utf8');
const guard = dart.match(/const _shareGuard = r'''([\s\S]+?)''';/)[1];

function fixture(main = true) {
  let handler, now = 0;
  const window = {};
  const document = {
    hidden: false,
    addEventListener(type, listener, capture) {
      assert.equal(type, 'click');
      assert.equal(capture, true);
      handler = listener;
    },
  };
  runInNewContext(guard, {window, top: main ? window : {}, document, performance: {now: () => now}});
  return {
    document, consume: window.__wowShareTap, tick(ms) { now += ms; },
    click(dataset, overrides = {}, isTrusted = true) {
      const button = {
        dataset, isConnected: true, hasAttribute: name => name === 'data-wow-print' && 'wowPrint' in dataset,
        getAttribute: () => null, getClientRects: () => [{}], closest: () => null, matches: () => false,
        ...overrides,
      };
      handler({isTrusted, target: {closest: name => name === 'button' ? button : null}});
    },
  };
}

test('One genuine print tap allows exactly one matching permission within its short activation window', () => {
  assert.equal(fixture(false).consume, undefined);
  const f = fixture();
  for (const grant of ['invoices.print', 'payments.print']) {
    f.click({wowPrint: grant});
    assert.equal(f.consume(grant), true);
    assert.equal(f.consume(grant), false);
    f.click({wowPrint: grant});
    f.tick(4500);
    assert.equal(f.consume(grant), false);
  }
});

test('Print and file sharing cannot borrow one another’s approvals or use other roles', () => {
  const f = fixture();
  f.click({wowPrint: 'invoices.print'});
  assert.equal(f.consume('payments.print'), false);
  assert.equal(f.consume('invoices.print'), false);
  f.click({wowPrint: 'invoices.export'});
  assert.equal(f.consume('invoices.export'), false);
  f.click({wowShare: 'invoices.print'});
  assert.equal(f.consume('invoices.print'), false);
  f.click({wowShare: 'invoices.export'});
  assert.equal(f.consume('invoices.export'), true);
  assert.equal(f.consume('invoices.export'), false);
});

test('Synthetic clicks and disabled, disconnected, hidden or blocked buttons cannot grant printing', () => {
  const f = fixture();
  const tap = {wowPrint: 'invoices.print'};
  f.click(tap, {}, false);
  assert.equal(f.consume(tap.wowPrint), false);
  for (const state of [
    {disabled: true}, {getAttribute: () => 'true'}, {isConnected: false}, {checkVisibility: () => false},
    {closest: () => ({})}, {getClientRects: () => []},
  ]) {
    f.click(tap);
    f.click(tap, state);
    assert.equal(f.consume(tap.wowPrint), false);
  }
  f.document.hidden = true;
  f.click(tap);
  assert.equal(f.consume(tap.wowPrint), false);
});
