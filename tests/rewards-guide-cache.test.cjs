'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const origin = 'https://guide.test';
const guide = origin + '/chat/rewards-guide/';
function fixture(network, storage = true) {
  const handlers = {}, calls = [], saved = new Map(), tasks = [];
  const cache = {
    async match(key) { return saved.get(key.url)?.clone(); },
    async delete(key) { return saved.delete(key.url); },
    async put(key, response) {
      assert.equal(response.status, 200);
      assert.equal(response.headers.has('content-range'), false);
      saved.set(key.url, response.clone());
    }
  };
  const context = {
    importScripts(){}, URL, Request, Response, Headers, Uint8Array, TextDecoder,
    self:{location:new URL(origin + '/sw.js'), addEventListener(name, handler) { handlers[name] = handler; }},
    caches:{async open() { if (!storage) throw Error('storage denied'); return cache; }},
    async fetch(request) { calls.push(request); return network(request); }
  };
  vm.runInNewContext(source + '\nthis.shell=urlsToCache;', context);
  function get(url, headers = {}, options = {}) {
    let result;
    handlers.fetch({
      request:{url, headers:new Headers(headers), method:'GET', mode:'cors', ...options},
      respondWith(value) { result = value; },
      waitUntil(value) { tasks.push(value); }
    });
    return result;
  }
  return {calls, saved, get, tasks, shell:context.shell};
}

test('guide media never enters the shell, direct navigation and plaintext routes are refused',async()=>{
  const f=fixture(()=>new Response('opaque'));
  assert(!f.shell.some(file=>file.includes('rewards-guide')));
  const path=guide+'821/owner-ar.bin';
  for(const url of [guide+'ar.mp4',guide+'ar.vtt',path+'?url=1',guide+'732/guest-ar.bin']){
    assert.equal((await f.get(url)).status,404);
  }
  assert.equal((await f.get(path,{},{mode:'navigate'})).status,404);
  assert.equal(f.calls.length,0);
  for(const role of ['employee','owner'])for(const lang of ['ar','tr','ru','fr','en']){
    const response=await f.get(guide+'732/'+role+'-'+lang+'.bin');
    assert.equal(await response.text(),'opaque');
  }
  assert.equal(f.saved.size,0);
  assert.equal(f.calls.length,10);
  assert.equal((await f.get(guide+'728/employee-ar.bin')).status,200);
  assert.equal((await f.get(guide+'731/employee-ar.bin')).status,404);
});
