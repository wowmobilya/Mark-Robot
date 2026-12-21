'use strict';

const {readFileSync} = require('node:fs');
const {seenKey} = require('../../release-notes.js');
const shell = readFileSync(require.resolve('../../index.html'), 'utf8');
const release = shell.match(/data-surface="main" data-release="(\d+)"/)[1];

// Simulate an existing installation in tests that need the unobstructed shell.
// Keep every application dialog, route and account check enabled.
module.exports = function markShellPromptsSeen(target) {
  return target.addInitScript(key => {
    if(window.top!==window)return;
    localStorage.setItem('wf_drive_setup_seen_v21', '1');
    localStorage.setItem(key, '1');
  }, seenKey('main', release));
};
