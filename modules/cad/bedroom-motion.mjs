const ease=[.22,1,.36,1];
const entrance={transform:['translateY(12px)','translateY(0)'],opacity:[.24,1]};

export function createWardrobeMotion(doc){
  const win=doc.defaultView,query='(prefers-reduced-motion: reduce)';
  const preference=win.matchMedia(query);
  const running=new Map(),life=new AbortController();
  const enabled=()=>!doc.hidden&&!preference.matches&&doc.documentElement.dataset.wfMotion!=='reduced';
  function stop(element){
    running.get(element)?.cancel();
  }
  function stopAll(){
    for(const handle of running.values())handle.cancel();
  }
  function play(element,keyframes,{duration=320,delay=0,done,resume=false,timing=ease}={}){
    // WebKit can expose the new preference before delivering the change
    // event. Cancel the previous tab's artwork in this same turn.
    if(!enabled()){stopAll();done?.();return null;}
    if(!element?.isConnected){stop(element);done?.();return null;}
    if(resume&&running.has(element)){
      const current=win.getComputedStyle(element);
      keyframes=Object.fromEntries(Object.entries(keyframes).map(([key,values])=>
        [key,[current[key],...values.slice(1)]]));
      delay=0;
    }
    stop(element);
    const original=Object.keys(keyframes).map(key=>[key,element.style[key]]);
    let animation;
    try{
      animation=win.Motion?.animate?.(element,keyframes,{duration:duration/1000,delay:delay/1000,ease:timing});
    }catch{
      // Keep motion available if the app shell has not initialized Motion.
    }
    animation??=element.animate?.(keyframes,{duration,delay,easing:'cubic-bezier('+timing.join(',')+')',fill:'backwards'});
    if(!animation){done?.();return null;}
    const handle={cancel(){finish(true);}};
    function finish(cancel=false){
      if(running.get(element)!==handle)return;
      running.delete(element);
      if(cancel)animation.cancel();
      for(const [key,value] of original)element.style[key]=value;
      done?.();
    }
    running.set(element,handle);
    animation.finished.then(()=>finish(),()=>finish());
    return handle;
  }
  function stopIfReduced(){
    if(!enabled())stopAll();
  }
  const observer=new win.MutationObserver(stopIfReduced);
  observer.observe(doc.documentElement,{attributes:true,attributeFilter:['data-wf-motion']});
  preference.addEventListener('change',stopIfReduced,{signal:life.signal});
  doc.addEventListener('visibilitychange',stopIfReduced,{signal:life.signal});
  // Keep the button itself stationary while its content responds to a tap.
  function reveal(items){
    let i=0;
    for(const item of items){
      if(i===8||!enabled())break;
      play(item,entrance,{duration:300,delay:Math.min(i++,4)*40,resume:true});
    }
  }
  function feedback(icon){
    if(icon)play(icon,{transform:['scale(.88)','scale(1.06)','scale(1)']},{duration:255,resume:true});
  }
  // Animate only the artwork. Buttons, product images and focus targets stay
  // fixed. Delegation covers controls added later (e.g. a new shop station).
  const scopes=new WeakSet();
  function activate(control){
    if(!enabled()||!control?.isConnected||control.matches('[aria-disabled=true]'))return;
    const data=control.dataset,tab=data.wardrobeTab,tool=data.wardrobeTool;
    if(control.matches('[data-showroom-swatch],[data-wardrobe-module],.cad-wardrobe-light-card,[data-wardrobe-swatch],[data-wardrobe-adjust-step],[data-location],[data-wardrobe-step],[data-wardrobe-tool],[data-wardrobe-tab],[data-wardrobe-room-period]')){
      // The ink is positioned by CSS. No pointer geometry or forced layout
      // reads are needed during bursts, even when the list is being scrolled.
      control.setAttribute('data-wardrobe-ink','');
    }
    const svg=control.querySelector('svg:not(.cad-wardrobe-product-plan)');
    const icon=svg??control.querySelector('.cad-wardrobe-tool-glyph,.cad-wardrobe-chip-sample,.cad-wardrobe-card-art,.cad-step-symbol,.cad-wardrobe-type-check');
    if(!icon)return;
    const kind=svg?.dataset.wardrobeIcon||data.wardrobeRoomPeriod||tool||tab;
    const stroke=svg?.querySelector('[data-moving-part]');
    const on=control.getAttribute('aria-pressed')!=='false';
    const run=(node,transform,duration=310)=>node&&play(node,{transform},{duration});
    // Keyframes start from an intentional pose so retriggering never has to
    // sample computed styles after a panel change or a quick succession of taps.
    if(data.location==='external'){
      run(icon,['translateX(-4px)','translateX(2px)','translateX(0px)']);
    }else if(kind==='door'&&stroke){
      const closed='scaleX(1) skewY(0deg)',open='scaleX(.48) skewY(-5deg)';
      const toggle=tool==='doors'||data.wardrobeInspect==='doors';
      if(toggle&&control.closest('[data-wardrobe-studio]')?.querySelector('.cad-wardrobe-warning:not([hidden])'))return;
      const pressed=toggle?control.getAttribute('aria-pressed'):null;
      run(stroke,pressed==='true'?[closed,'scaleX(.22) skewY(-7deg)',open]:
        pressed==='mixed'?[closed,open,'scaleX(.72) skewY(-3deg)']:[open,'scaleX(1.04) skewY(0deg)',closed],360);
    }else if(kind==='drawer'&&stroke){
      const extended=data.wardrobeInspect==='drawers'&&control.getAttribute('aria-pressed')==='true';
      run(stroke,extended?['translateY(0px)','translateY(3.3px)','translateY(2.4px)']:
        ['translateY(2.4px)','translateY(-.4px)','translateY(0px)'],360);
    }else if(kind==='sections'&&stroke){
      run(stroke,['translateY(-3px)','translateY(.6px)','translateY(0px)']);
    }else if(kind==='explode'&&stroke){
      run(stroke,['translateX(-3px)','translateX(1px)','translateX(0px)']);
      run(svg.firstElementChild,['translateX(2px)','translateX(-1px)','translateX(0px)']);
    }else if(kind==='light'){
      const rays=icon.querySelector('.cad-wardrobe-led-rays')||icon.querySelector('.cad-symbol-wash');
      if(rays)play(rays,{opacity:on?[.15,1,.7,1]:[1,0]},{duration:345});
      run(icon,['scale(.8)','scale(1.1)','scale(1)']);
    }else if(kind==='day'||kind==='night'){
      run(icon,[kind==='day'?'rotate(-65deg) scale(.68)':'rotate(30deg) scale(.74)','rotate(-4deg) scale(1.08)','rotate(0deg) scale(1)'],375);
      const star=icon.querySelector('.cad-symbol-detail');
      if(star)play(star,{opacity:[0,1,.4,1]},{duration:370});
    }else if(kind==='palette'||kind==='workshop'||kind==='compass'||kind==='measure'||kind==='fittings'){
      const angle=kind==='compass'?55:kind==='palette'?-26:22;
      run(icon,['rotate('+angle+'deg)','rotate('+(-angle*.25)+'deg)','rotate(0deg)'],345);
    }else if(kind==='report'||kind==='download'||kind==='file'||kind==='open'){
      run(icon,['translateY(-3px)','translateY(1px)','translateY(0px)']);
    }else if(data.wardrobeAdjustStep){
      const delta=data.wardrobeAdjustStep==='1'?-3:3;
      run(icon,['translateY('+delta+'px) scale(.76)','translateY(0px) scale(1.14)','translateY(0px) scale(1)'],240);
    }else if(data.wardrobeStep||data.wardrobeHistory||icon.classList.contains('cad-wardrobe-flipped-icon')){
      const sign=data.wardrobeStep==='previous'||data.wardrobeHistory==='undo'?-1:1;
      run(icon.querySelector('path'),['translateX(0px)','translateX('+(sign*3)+'px)','translateX(0px)']);
    }else{
      run(icon,['scale(.8)','scale(1.1)','scale(1)'],265);
    }
    // Keep the selected tab's outer SVG in motion even for articulated icons.
    if(stroke&&tab)run(icon,['scale(.86)','scale(1.05)','scale(1)'],295);
  }
  function bind(scope){
    if(!scope||scopes.has(scope))return;
    scopes.add(scope);
    const clearInk=event=>{
      if(event.animationName==='ward-touch-ink')event.target.removeAttribute('data-wardrobe-ink');
    };
    for(const type of ['animationend','animationcancel'])scope.addEventListener(type,clearInk,{signal:life.signal});
    const respond=event=>{
      const control=event.target.closest?.('button,summary,a[download],.cad-wardrobe-type-card');
      if(event.type==='click'&&control?.hasAttribute('data-wardrobe-gesture'))return;
      if(!control||!scope.contains(control)||event.defaultPrevented)return;
      // These have change callbacks shared by touch, swipe and keyboard.
      if(control.matches('[data-wardrobe-tab],[data-wardrobe-tool=led],[data-wardrobe-rail-toggle],[data-showroom-filter]'))return;
      if(control.matches('label')&&event.target.tagName!=='INPUT')return;
      activate(control);
    };
    for(const type of ['click','wardrobegesture'])scope.addEventListener(type,respond,{signal:life.signal});
  }
  return {enabled,play,stop,stopAll,reveal,feedback,activate,bind,destroy(){life.abort();observer.disconnect();stopAll();}};
}

/** Reveal each caption as it enters this scrollport. The image and its hit
 * area are never animated, and content stays visible without observation. */
export function createWardrobeReveals(root,header,motion){
  const win=root.ownerDocument.defaultView;
  const active=new Set();
  let pending=new Set();
  let observer;
  function pause(){
    observer?.disconnect();
    observer=null;
  }
  function resume(){
    pause();
    if(!pending.size||!motion.enabled()||!win.IntersectionObserver)return;
    const current=new win.IntersectionObserver(entries=>{
      if(observer!==current)return;
      let stagger=0;
      for(const {target,isIntersecting,intersectionRatio} of entries){
        if(!isIntersecting||intersectionRatio<.2||!pending.delete(target))continue;
        current.unobserve(target);
        const handle=motion.play(target,entrance,{
          delay:Math.min(stagger++,3)*40,resume:true,done:()=>active.delete(target)
        });
        if(handle)active.add(target);
      }
      if(!pending.size)pause();
    },{root,rootMargin:`-${header.offsetHeight}px 0px 0px`,threshold:.2});
    observer=current;
    for(const target of pending)current.observe(target);
  }
  return {
    replace(targets){
      pending=new Set(targets);
      for(const target of active)if(!pending.has(target))motion.stop(target);
      resume();
    },
    resume,pause,
    destroy(){pause();pending.clear();}
  };
}
