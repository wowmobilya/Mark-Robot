'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const bytes = name => fs.readFileSync(path.join(__dirname, '..', name));
const source = name => bytes(name).toString('utf8');

test('WOW CHAT uses the same versioned icon at install, sign-in, in calls and offline', () => {
  const launcher = source('chat/index.html');
  const manifest = JSON.parse(source('chat/manifest.webmanifest'));
  const cache = source('sw.js');
  const sad = source('chat/brand.css').match(/url\("\.\/(login-sad\.svg\?v=\d+)"\)/);
  assert.ok(sad && cache.includes("'./chat/" + sad[1] + "'"));
  assert.ok(source('chat/login-sad.svg').includes('viewBox="0 0 192 192"'));
  const refs = new Set();
  for (const icon of manifest.icons) refs.add(icon.src);
  refs.add(launcher.match(/href="(\/chat\/icon-180\.png\?v=\d+)"/)[1]);
  assert.equal(refs.size, 3);
  for (const ref of refs) {
    const [,size] = ref.match(/^\/chat\/icon-(180|192|512)\.png\?v=\d+$/);
    const data = bytes(ref.split('?')[0].slice(1));
    assert.equal(data.readUInt32BE(16), Number(size));
    assert.equal(data.readUInt32BE(20), Number(size));
    assert.ok(cache.includes("'." + ref + "'"), ref);
  }
  for (const file of ['index.html','accounts-access.js','app-updates.js','chat/index.html',
    'chat/app.js','chat/brand.css','chat/brand.js','install-identity.js','modules/chat/call-ui.css',
    'modules/chat/cloud-bot-view.js','modules/chat/company-operations-view.js',
    'modules/chat/video-effects-worker.js','modules/chat/workspace.js','release-notes.js']) {
    const icons = source(file).match(/chat\/icon-\d+\.png(?:\?v=\d+)?/g);
    assert.ok(icons, file);
    for (const icon of icons) assert.ok(refs.has('/' + icon), file + ' contains a stale asset ' + icon);
  }
});

test('WOW CHAT direct Android download matches the published package metadata', () => {
  const meta = JSON.parse(source('wow-chat-updates/current.json'));
  const file = 'wow-chat-updates/releases/wow-chat-' + meta.versionCode + '.apk';
  const apk = bytes(file);
  assert.equal(apk.length, meta.size);
  assert.equal(createHash('sha256').update(apk).digest('hex'), meta.sha256);
  assert.equal(meta.packageName, 'tr.com.wowfurniture.wowchat');
  const guide = source('install-guide.js');
  assert.ok(guide.includes('/' + file));
  assert.ok(guide.includes('WOW-CHAT-' + meta.versionName + '.apk'));
  for (const page of ['wow/index.html', 'business-updates/index.html']) {
    const html = source(page);
    const chat = html.match(/<section data-app="chat"[\s\S]*?<\/section>/)?.[0];
    assert.ok(chat?.includes('data-version="' + meta.versionCode + '"'), page);
    assert.ok(chat.includes('data-sha256="' + meta.sha256 + '"'), page);
    assert.ok(chat.includes('/' + file), page);
    for (const [language, body] of Object.entries(meta.notes)) {
      assert.ok(html.includes(JSON.stringify(body)), page + ' offline call notes in ' + language);
    }
  }
});
