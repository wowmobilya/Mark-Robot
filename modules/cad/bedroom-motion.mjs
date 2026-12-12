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
  function play(element,keyframes,{duration=320,delay=0,done,resume=false}={}){
    if(!element?.isConnected||!enabled()){stop(element);done?.();return null;}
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
      animation=win.Motion?.animate?.(element,keyframes,{duration:duration/1000,delay:delay/1000,ease});
    }catch{
      // Keep motion available if the app shell has not initialized Motion.
    }
    animation??=element.animate?.(keyframes,{duration,delay,easing:'cubic-bezier('+ease.join(',')+')',fill:'backwards'});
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
  return {enabled,play,stop,stopAll,reveal,feedback,destroy(){life.abort();observer.disconnect();stopAll();}};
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
