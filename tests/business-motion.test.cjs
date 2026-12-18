'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../ui-navigation-motion.js'),'utf8');
function fixture(app,animate,legacyMedia=false){
  let now=0;
  const timers=new Set(),media={matches:false,addEventListener(type,cb){this.changed=cb;}};
  if(legacyMedia){
    delete media.addEventListener;
    media.addListener=cb=>{media.changed=cb;};
  }
  const document={documentElement:{dir:'rtl',dataset:{}},addEventListener(type,cb){this[type]=cb;}};
  const window={WFBusinessApp:app,WFMarkChatApp:app==='chat',WFAndroidEdition:{management:app==='management'},Motion:animate&&{animate}};
  vm.runInNewContext(source,{window,document,matchMedia:()=>media,performance:{now:()=>now},
    setTimeout:cb=>{timers.add(cb);return cb;},clearTimeout:cb=>timers.delete(cb),
    MutationObserver:class{observe(){}}});
  const flags=new Set(),native=[];
  const element={style:{opacity:'.87',transform:'scale(1)'},isConnected:true,
    toggleAttribute(name,on){if(on)flags.add(name);else flags.delete(name);},
    animate(frames,opts){native.push({frames,opts});return {finished:Promise.resolve(),cancel(){}};}};
  return {advance:ms=>{now+=ms;},api:window.WFNavigationMotion,timers,flags,element,native,media,document};
}
for(const app of ['accounting','showroom','chat','management']){
  test(app+' cancels route motion on a second tap without moving the target',()=>{
    const f=fixture(app);
    f.api.enterPage(f.element);
    assert.equal(f.native[0].opts.duration,170);
    assert.equal(f.native[0].opts.easing,'cubic-bezier(0.22,1,0.36,1)');
    assert.equal(f.native[0].frames.opacity[0],.94);
    for(let i=0;i<10;i++)f.api.enterPage(f.element);
    assert.equal(f.timers.size,0);assert.equal(f.native.length,1);
    assert(f.flags.has('data-wf-rapid-entry'));
    assert.equal(f.element.style.transform,'scale(1)');
  });
  test(app+' starts one fade per burst per surface and resumes after quiet',async()=>{
    const f=fixture(app);
    for(let i=0;i<20;i++){
      f.api.reveal(f.element,1);
      f.advance(35);
      await Promise.resolve();
    }
    assert.equal(f.native.length,1);
    assert.equal(f.timers.size,0);
    const sibling={...f.element,style:{}};
    f.api.reveal(sibling);
    assert.equal(f.native.length,2);
    f.advance(210);
    f.api.reveal(f.element);
    assert.equal(f.native.length,3);
    assert.equal(f.timers.size,2);
    await Promise.resolve();
    assert.equal(f.timers.size,0);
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

test('a same-task reduced-motion gesture releases the old track without redundant writes',async()=>{
  let writes=0,cancels=0;
  const f=fixture('chat',()=>({finished:new Promise(()=>{}),cancel(){cancels++;}}));
  const el={style:new Proxy({translate:''},{set(target,key,value){writes++;target[key]=value;return true;}})};
  const play=()=>f.api.play(el,{translate:['44px','0px']},115,'easeOut');
  const first=play();
  f.document.documentElement.dataset.wfMotion='reduced';
  const second=play();
  assert.equal(cancels,1);
  assert.equal(f.timers.size,0);
  assert.equal(writes,0);
  await Promise.all([first.finished,second.finished]);
});

test('legacy motion preference stops active navigation and clears the burst history',()=>{
  const f=fixture('chat',undefined,true);
  f.api.reveal(f.element);
  f.media.matches=true;f.media.changed();
  assert.equal(f.timers.size,0);
  f.media.matches=false;f.media.changed();
  f.api.reveal(f.element);
  assert.equal(f.native.length,2);
});

test('glyph handoff uses a single geometry read and ignores hidden icons',()=>{
  const f=fixture('management');
  let reads=0;
  const box={width:18,height:18};
  const icon={getBoundingClientRect(){reads++;return box;}};
  assert.equal(f.api.glyphBox(icon),box);
  box.width=0;
  assert.equal(f.api.glyphBox(icon),null);
  f.document.hidden=true;
  assert.equal(f.api.glyphBox(icon),null);
  assert.equal(reads,2);
});

test('an old native caption cannot replace a later selection, even after skip or reduced motion',async()=>{
  const f=fixture('accounting'),updates=[];
  let skipped=0;
  f.element.textContent='First';
  f.element.startViewTransition=update=>{
    updates.push(update);
    return {ready:Promise.resolve(),finished:new Promise(()=>{}),skipTransition(){skipped++;}};
  };
  f.api.turnCaption(f.element,'Next');
  f.api.turnCaption(f.element,'Last');
  updates[0]();
  assert.equal(f.element.textContent,'Last');
  assert.equal(skipped,1);
  f.api.turnCaption(f.element,'Active');
  f.media.matches=true;f.media.changed();
  assert.equal(f.element.textContent,'Active');
  f.api.turnCaption(f.element,'Quiet');updates[1]();
  assert.equal(f.element.textContent,'Quiet');
  assert.equal(skipped,2);
  f.media.matches=false;f.element.startViewTransition=()=>{throw Error('unsupported');};
  f.api.turnCaption(f.element,'Fallback');
  assert.equal(f.element.textContent,'Fallback');
});

test('a thenable motion provider settles without launching a duplicate native effect',async()=>{
 let release;
 const pending=new Promise(resolve=>{release=resolve});
 const f=fixture('chat',()=>({then:pending.then.bind(pending),cancel(){}}));
 const effect=f.api.play(f.element,{opacity:[.9,1]},160,[.22,1,.36,1]);
 assert.equal(f.native.length,0);
 release();await effect.finished;
 assert.equal(f.timers.size,0);
 assert.equal(f.element.style.opacity,'.87');
});
