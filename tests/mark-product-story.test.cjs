const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

test('the product story is available before DOM setup, normalized by locale and deeply immutable', () => {
  const world = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../mark-product-story.js'), 'utf8'), world);
  const api = world.WFMarkProductStory;
  assert.ok(Object.isFrozen(api));
  assert.equal(api.forLanguage('AR-SY'), api.forLanguage('ar'));
  for (const language of [null, 'zz', 'constructor', '__proto__']) {
    assert.equal(api.forLanguage(language), api.forLanguage('en'));
  }
  for (const language of ['ar','en','fr','tr','ru']) {
    const item = api.forLanguage(language);
    assert.deepEqual(Object.keys(item).sort(), Object.keys(api.forLanguage('en')).sort());
    assert.ok(Object.isFrozen(item) && Object.isFrozen(item.story) && Object.isFrozen(item.features));
    assert.equal(item.story.length, 3);
    assert.ok(item.features.length >= 3 && item.features.every(f => Object.isFrozen(f) && f.title && f.body));
    assert.match(item.credit, ({ar: /المهندس معتز بالله حاج شعبان/, ru: /Мутаз Биллах Хадж Шаабан/})[language] || /Mutez Billah Haj Shaban/);
    assert.ok(item.shortStory.trim() && item.shortStory.length <= 320);
    assert.match(JSON.stringify(item.features), /DXF/);
  }
  assert.ok(api.forLanguage('ar').shortStory.length <= 260);
  assert.match(api.forLanguage('ar').story.join(' '), /أكثر من ثماني سنوات/);
});
