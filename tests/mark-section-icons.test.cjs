const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');
const test = require('node:test');
const icons = require('../mark-section-icons.js');

const read = file => readFileSync(resolve(__dirname, '..', file), 'utf8');
const colored = new Map([['cad','cad.webp'], ['mark-designer','designer.webp'], ['chat','chat.webp']]);

test('covers the main route policy, the directory shortcuts, and native Admin destinations', () => {
  const policy = read('accounts-policy.js').match(/const routePermissions = Object\.freeze\(\{([\s\S]*?)\}\);/)[1];
  const policyKeys = [...policy.matchAll(/^\s*'?([\w-]+)'?:/gm)].map(match => match[1]);
  const directory = read('ui-navigation.js').match(/const directorySections=\{([\s\S]*?)\n  \};/)[1];
  // The production section spreads a conditional array. Exercise both
  // directory variants instead of stopping at the first nested bracket.
  const routesFor = window => Object.values(runInNewContext('({' + directory + '})', { window }, { timeout: 1000 }))
    .flatMap(section => section.routes);
  const directoryKeys = routesFor({});
  const standalone = directoryKeys.filter(key => !['cad', 'mark-designer'].includes(key));
  assert.equal(standalone.length, 49);
  for (const edition of [{ WFMarkChatApp: true }, { WFBusinessApp: 'showroom' },
    { WFBusinessApp: 'accounting' }, { WFAndroidEdition: { management: true } }]) {
    assert.deepEqual(routesFor(edition), standalone);
  }
  const adminKeys = ['home', 'companies', 'plans', 'calls', 'support', 'settings', 'server-guide', 'manufacturing'];
  const designerKeys = ['tool-photo', 'tool-plan', 'tool-zoom-in', 'tool-zoom-out', 'tool-reset-view', 'tool-image-export', 'tool-save-view'];
  assert.equal(policyKeys.length, 49);
  assert.equal(directoryKeys.length, 51);
  assert.equal(new Set(directoryKeys).size, directoryKeys.length);
  assert.ok(standalone.includes('wfSidebarAppPermissions'));
  assert.equal(directoryKeys.filter(key => key === 'mark-device-tools').length, 1);
  assert.notEqual(icons.svg('files'), icons.svg('mark-device-tools'));
  for (const key of new Set([...policyKeys, ...directoryKeys, ...adminKeys, ...designerKeys])) {
    const inline = icons.svg(key);
    assert.match(inline, /<svg .*aria-hidden="true".*viewBox="0 0 24 24".*stroke-width="1\.75"/, key);
    assert.doesNotMatch(inline, /<(?:script|style|foreignObject)|\son\w+=/i, key);
    const css = icons.mask(key);
    assert.match(css, /^url\("data:image\/svg\+xml,.*"\)$/, key);
    const decoded = decodeURIComponent(css.slice('url("data:image/svg+xml,'.length, -2));
    if (!colored.has(key)) {
      assert.doesNotMatch(inline, /\bhref=/i, key);
      const body = inline.slice(inline.indexOf('>') + 1, -6);
      assert.ok(decoded.endsWith(body.replaceAll('currentColor', 'black') + '</svg>'), key);
    }
    assert.equal(icons.mask(key), css);
  }
});

test('maps the owner’s colored artwork to the correct three sections and retains outline masks', () => {
  const provenance = JSON.parse(read('assets/mark-section/PROVENANCE.json'));
  for (const [key,name] of colored) {
    const file = 'assets/mark-section/' + name;
    assert.equal(icons.artwork(key), file);
    assert.ok(icons.svg(key).includes('<image href="' + file + '" width="24" height="24"/>'));
    const bytes = readFileSync(resolve(__dirname, '..', file));
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    assert.equal(createHash('sha256').update(bytes).digest('hex'), provenance.assets[name].sha256);
    assert.doesNotMatch(decodeURIComponent(icons.mask(key)), /<image|href=/i);
  }
  assert.equal(icons.artwork('settings'), null);
  const primary = ['dashboard', 'companies', 'invoices', 'products', 'quick-barcode', 'reports', 'cad', 'mark-designer', 'chat'];
  assert.equal(new Set(primary.map(icons.svg)).size, primary.length);
});

test('does not resolve inherited names or unregistered markup', () => {
  for (const reject of ['constructor', '__proto__', 'toString', '<svg onload="x">', '#cad', '', null, 7, ['dashboard']]) {
    assert.equal(icons.svg(reject), null);
    assert.equal(icons.mask(reject), null);
    assert.equal(icons.artwork(reject), null);
  }
});
