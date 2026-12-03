const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const test = require('node:test');
const icons = require('../mark-section-icons.js');

const read = file => readFileSync(resolve(__dirname, '..', file), 'utf8');

test('covers the main route policy, the directory shortcuts, and native Admin destinations', () => {
  const policy = read('accounts-policy.js').match(/const routePermissions = Object\.freeze\(\{([\s\S]*?)\}\);/)[1];
  const policyKeys = [...policy.matchAll(/^\s*'?([\w-]+)'?:/gm)].map(match => match[1]);
  const directory = read('ui-navigation.js').match(/const directorySections=\{([\s\S]*?)\n  \};/)[1];
  const directoryKeys = [...directory.matchAll(/routes:\[([^\]]+)\]/g)]
    .flatMap(match => [...match[1].matchAll(/'([^']+)'/g)].map(entry => entry[1]));
  const adminKeys = ['home', 'companies', 'plans', 'calls', 'support', 'settings', 'server-guide', 'manufacturing'];
  const designerKeys = ['tool-photo', 'tool-plan', 'tool-zoom-in', 'tool-zoom-out', 'tool-reset-view', 'tool-image-export', 'tool-save-view'];
  assert.equal(policyKeys.length, 49);
  assert.equal(directoryKeys.length, 49);
  for (const key of new Set([...policyKeys, ...directoryKeys, ...adminKeys, ...designerKeys])) {
    const inline = icons.svg(key);
    assert.match(inline, /<svg .*aria-hidden="true".*viewBox="0 0 24 24".*stroke-width="1\.75"/, key);
    assert.doesNotMatch(inline, /<(?:script|style|foreignObject)|\son\w+=|\bhref=/i, key);
    const css = icons.mask(key);
    assert.match(css, /^url\("data:image\/svg\+xml,.*"\)$/, key);
    const decoded = decodeURIComponent(css.slice('url("data:image/svg+xml,'.length, -2));
    const body = inline.slice(inline.indexOf('>') + 1, -6);
    assert.ok(decoded.endsWith(body.replaceAll('currentColor', 'black') + '</svg>'), key);
    assert.equal(icons.mask(key), css);
  }
});

test('preserves the CAD and Designer home art and provides distinct primary destinations', () => {
  const index = read('index.html');
  for (const key of ['cad', 'mark-designer']) {
    const artwork = index.split('data-quick-route="' + key + '"')[1].match(/<svg[^>]*>([\s\S]*?)<\/svg>/)[1];
    const shape = artwork.replace(/>\s+</g, '><').trim();
    assert.ok(icons.svg(key).includes(shape), key);
  }
  const primary = ['dashboard', 'companies', 'invoices', 'products', 'quick-barcode', 'reports', 'cad', 'mark-designer', 'chat'];
  assert.equal(new Set(primary.map(icons.svg)).size, primary.length);
});

test('does not resolve inherited names or unregistered markup', () => {
  for (const reject of ['constructor', '__proto__', 'toString', '<svg onload="x">', '#cad', '', null, 7, ['dashboard']]) {
    assert.equal(icons.svg(reject), null);
    assert.equal(icons.mask(reject), null);
  }
});
