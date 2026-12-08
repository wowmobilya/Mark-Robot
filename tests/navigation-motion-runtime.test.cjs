const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('the offline Motion runtime and its license match the installed release', () => {
  const root = path.resolve(__dirname, '..');
  const version = require('../package.json').dependencies.motion;
  const distribution = path.dirname(require.resolve('framer-motion/package.json'));
  const vendor = path.join(root, 'vendor', 'motion-' + version);
  for (const [source, asset] of [['dist/dom-mini.js', 'dom-mini.js'], ['LICENSE.md', 'LICENSE.md']]) {
    const read = filename => fs.readFileSync(filename, 'utf8').replace(/\r\n/g, '\n');
    assert.equal(read(path.join(vendor, asset)), read(path.join(distribution, source)));
  }
  for (const file of ['index.html', 'platform/index.html', 'sw.js']) {
    assert.ok(fs.readFileSync(path.join(root, file), 'utf8').includes('vendor/motion-' + version + '/dom-mini.js'));
  }
});
