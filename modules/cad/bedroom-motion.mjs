const ease=[.2,.72,.25,1];

export function createWardrobeMotion(doc){
  const win=doc.defaultView,query='(prefers-reduced-motion: reduce)';
  const preference=win.matchMedia(query);
  const running=new Map(),life=new AbortController();
  const enabled=()=>!doc.hidden&&!win.matchMedia(query).matches&&doc.documentElement.dataset.wfMotion!=='reduced';
  function stop(element){
    running.get(element)?.cancel();
  }
  function stopAll(){
    for(const handle of running.values())handle.cancel();
  }
  function play(element,keyframes,{duration=300,delay=0,done,resume=false}={}){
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
  return {enabled,play,stop,stopAll,destroy(){life.abort();observer.disconnect();stopAll();}};
}
