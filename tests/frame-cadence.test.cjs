'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
const js=fs.readFileSync(require.resolve('../ui-navigation-motion.js'),'utf8');
function screen(app,hz){
 let t=0,i=0;
 const listeners={},queue=new Map(),attributes=new Set();
 const html={dataset:{},hasAttribute:n=>attributes.has(n),removeAttribute:n=>attributes.delete(n),
  toggleAttribute:(n,on)=>on?attributes.add(n):attributes.delete(n)};
 const document={documentElement:html,addEventListener:(key,cb)=>(listeners[key]??=[]).push(cb)};
 const media={matches:false,addEventListener(){}};
 const window={WFBusinessApp:app,WFMarkChatApp:app==='chat',WFAndroidEdition:{management:app==='management'},
  requestAnimationFrame:f=>{queue.set(++i,f);return i;},cancelAnimationFrame:id=>queue.delete(id),addEventListener(){}};
 vm.runInNewContext(js,{window,document,performance:{now:()=>t},matchMedia:()=>media,
  setTimeout:()=>1,clearTimeout(){},MutationObserver:class{observe(){}}});
 const next=(delta=1000/hz)=>{t+=delta;const callbacks=[...queue.values()];queue.clear();callbacks.forEach(f=>f(t));};
 // Dispatch a normal button click to every capture listener, including the accounting back tracker.
 const button={matches:()=>false,closest:selector=>selector.includes('button:enabled')?button:null};
 const click=()=>{
  const event={type:'click',isTrusted:true,target:button};
  listeners.click.forEach(handler=>handler(event));
 };
 const hidden=()=>{document.hidden=true;listeners.visibilitychange.forEach(f=>f({type:'visibilitychange'}));};
 return {next,click,hidden,queue,attributes,media};
}
for(const app of ['management','chat','accounting','showroom'])for(const hz of [60,90,120]){
 test(app+' · reacts to sustained late input at a simulated '+hz+' Hz without polling when idle',()=>{
  const device=screen(app,hz);device.click();
  assert.equal(device.queue.size,1,'a trusted click schedules exactly one frame probe');
  for(let i=0;i<7;i++)device.next();
  assert.equal(device.queue.size,0);
  assert(!device.attributes.has('data-wf-calm'));
  device.next(200);device.click();device.next(42);
  assert.equal(device.attributes.has('data-wf-calm'),hz===120);
  if(hz!==120){device.next(195);device.click();device.next(56);assert.equal(device.attributes.has('data-wf-calm'),hz===90);}
  if(hz===60){device.next(195);device.click();device.next(79);assert(device.attributes.has('data-wf-calm'));}
  device.hidden();assert.equal(device.queue.size,0);
  assert(!device.attributes.has('data-wf-calm'));
 });
}
test('cadence sampling cancels when hidden and never starts for reduced motion',()=>{
 const device=screen('chat',120);
 device.media.matches=true;device.click();assert.equal(device.queue.size,0);
 device.media.matches=false;device.click();device.next();assert.equal(device.queue.size,1);
 device.hidden();assert.equal(device.queue.size,0);
});
