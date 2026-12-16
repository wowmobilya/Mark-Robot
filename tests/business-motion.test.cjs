'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../ui-navigation-motion.js'),'utf8');
function fixture(app,animate){
  const timers=new Set(),media={matches:false,addEventListener(type,cb){this.changed=cb;}};
  const document={documentElement:{dir:'rtl',dataset:{}},addEventListener(type,cb){this[type]=cb;}};
  const window={WFBusinessApp:app,WFMarkChatApp:app==='chat',WFAndroidEdition:{management:app==='management'},Motion:animate&&{animate}};
  vm.runInNewContext(source,{window,document,matchMedia:()=>media,performance:{now:()=>0},
    setTimeout:cb=>{timers.add(cb);return cb;},clearTimeout:cb=>timers.delete(cb),
    MutationObserver:class{observe(){}}});
  const flags=new Set(),native=[];
  const element={style:{opacity:'.87',transform:'scale(1)'},isConnected:true,
    toggleAttribute(name,on){if(on)flags.add(name);else flags.delete(name);},
    animate(frames,opts){native.push({frames,opts});return {finished:Promise.resolve(),cancel(){}};}};
  return {api:window.WFNavigationMotion,timers,flags,element,native,media,document};
}
for(const app of ['accounting','showroom','chat','management']){
  test(app+' cancels route motion on a second tap without moving the target',()=>{
    const f=fixture(app);
    f.api.enterPage(f.element);
    assert.equal(f.native[0].opts.duration,90);
    assert.equal(f.native[0].frames.opacity[0],.94);
    for(let i=0;i<10;i++)f.api.enterPage(f.element);
    assert.equal(f.timers.size,0);assert.equal(f.native.length,1);
    assert(f.flags.has('data-wf-rapid-entry'));
    assert.equal(f.element.style.transform,'scale(1)');
  });
  test(app+' tolerates missing, throwing and rejected animation providers',async()=>{
    for(const provider of [undefined,el=>{el.style.opacity='0';throw Error('offline');},
      el=>{el.style.opacity='0';return {cancel(){throw Error('detached');},finished:Promise.reject(Error('cancelled'))};}]){
      const f=fixture(app,provider);
      f.api.enterPage(f.element);
      await Promise.resolve();
      assert.equal(f.element.style.opacity,'.87');
      assert.equal(f.timers.size,0);
      f.api.enterPage(f.element);
      assert(f.flags.has('data-wf-rapid-entry'));
      f.element.animate=()=>{throw Error('unsupported');};
      f.api.reveal(f.element,1);
      await Promise.resolve();
      assert.equal(f.element.style.transform,'scale(1)');
      assert.equal(f.timers.size,0);
    }
  });
  test(app+' releases stalled effects on interruption, reduced motion, background or timeout',()=>{
    const f=fixture(app,el=>{el.style.opacity='0';return {finished:new Promise(()=>{}),cancel(){throw Error('gone');}};});
    for(const stop of [()=>f.api.reveal(f.element),()=>{f.media.matches=true;f.media.changed();},
      ()=>{f.document.hidden=true;f.document.visibilitychange();},()=>{for(const cb of f.timers)cb();}]){
      f.media.matches=false;f.document.hidden=false;
      f.api.reveal(f.element);
      assert.equal(f.timers.size,1);
      stop();
      assert.equal(f.element.style.opacity,'.87');
      assert.equal(f.timers.size,0);
      f.media.matches=true;f.media.changed();f.api.reveal(f.element);
      assert.equal(f.timers.size,0);
    }
  });
}
