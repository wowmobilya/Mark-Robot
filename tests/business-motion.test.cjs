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

test('direct panel effects end together on hide or reduced motion and can resume',async()=>{
 let count=0;
 const f=fixture('chat',el=>{el.style.translate='55px';return {finished:new Promise(()=>{}),cancel(){count++}}});
 const play=el=>f.api.play(el,{translate:['55px','0px']},120,'easeOut');
 const left={style:{translate:'2px'}},right={style:{translate:''}};
 for(const key of ['hide','reduce']){
  const handles=[play(left),play(right)];
  assert.equal(f.timers.size,2);
  if(key==='hide'){f.document.hidden=true;f.document.visibilitychange();}
  else {f.media.matches=true;f.media.changed();}
  assert.equal(left.style.translate,'2px');assert.equal(right.style.translate,'');
  await Promise.all(handles.map(h=>h.finished));await play(left).finished;
  assert.equal(f.timers.size,0);assert.equal(left.style.translate,'2px');
  f.document.hidden=false;f.media.matches=false;
 }
 assert.equal(count,4);
});

test('repeated effects restore original styles and preserve independent tracks',async()=>{
  const calls=[];
  const f=fixture('management',(el,frames)=>{
    const key=Object.keys(frames)[0];
    el.style[key]=String(frames[key][0]);
    return {finished:new Promise(()=>{}),cancel(){calls.push(key);}};
  });
  const el=f.element;
  const first=f.api.play(el,{opacity:[.1,1]},120,'easeOut');
  const glyph=f.api.play(el,{transform:['scale(.9)','none']},90,'easeOut');
  const next=f.api.play(el,{opacity:[.2,1]},110,'easeOut');
  assert.deepEqual(calls,['opacity']);
  await first.finished;
  assert.equal(el.style.opacity,'0.2');
  assert.equal(f.timers.size,2);
  first.cancel();next.cancel();
  assert.equal(el.style.opacity,'.87');
  assert.equal(el.style.transform,'scale(.9)');
  glyph.cancel();
  assert.equal(el.style.transform,'scale(1)');
  assert.equal(f.timers.size,0);
});
