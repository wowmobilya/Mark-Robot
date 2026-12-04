'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const script = readFileSync(require.resolve('../daily-task-reminders.js'), 'utf8');

function fixture() {
  const timers = new Map(), requests = [], events = new Map();
  let pendingId = 0, interval, response = 'ready';
  const browser = {
    addEventListener(type, listener) {(events.get(type) || events.set(type, []).get(type)).push(listener);},
    dispatchEvent(event) {for (const listener of events.get(event.type) || []) listener(event);},
    WFAccountAccess:{can:() => true, actor:() => ({id:'fixture-worker'})},
    WFDailyTasksCore:{data:() => ({items:[]})},
    localStorage:{getItem:() => null},
    wfReadRaw:async () => ({})
  };
  browser.MarkDailyTasksPort = {
    postMessage(value) {
      const message = JSON.parse(value);
      requests.push(message);
      this.onmessage({data:JSON.stringify({id:message.id,status:response})});
    }
  };
  runInNewContext(script, {
    window:browser, document:{hidden:false, documentElement:{dataset:{}},addEventListener() {}},
    CustomEvent:class {constructor(type, options) {this.type=type;this.detail=options?.detail;}},
    MutationObserver:class {observe() {}},
    setTimeout(fn, delay) {const id=++pendingId;timers.set(id,{fn,delay});return id;},
    clearTimeout:id => timers.delete(id), setInterval(fn) {interval=fn;}
  });
  async function flush() {
    const debounce = [...timers.entries()].find(([,item]) => item.delay === 80);
    assert.ok(debounce,'a refresh was queued');
    timers.delete(debounce[0]);
    debounce[1].fn();
    await new Promise(resolve=>setImmediate(resolve));
  }
  return {browser,requests,flush,poll:()=>interval(),
    send:type=>browser.dispatchEvent({type}), respond:value=>{response=value;}};
}

test('returning from Android settings refreshes status even when daily task content stays the same', async () => {
  const app = fixture();
  await app.flush();
  assert.equal(app.browser.WFDailyTasksReminders.status(),'ready');
  app.respond('permission');
  app.send('wf-daily-task-reminders-status');
  app.send('wf-daily-tasks-change');
  await app.flush();
  assert.equal(app.requests.length,2,'a later task event must not discard the forced refresh');
  assert.equal(app.browser.WFDailyTasksReminders.status(),'permission');
});

test('an unavailable Android reply is retried without discarding the last confirmed device status', async () => {
  const app = fixture();
  await app.flush();
  app.respond('unavailable');
  app.send('wf-daily-task-reminders-status');
  await app.flush();
  assert.equal(app.browser.WFDailyTasksReminders.status(),'ready');
  app.respond('approximate');
  app.poll();
  await app.flush();
  assert.equal(app.requests.length,3);
  assert.equal(app.browser.WFDailyTasksReminders.status(),'approximate');
});
