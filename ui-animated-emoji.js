(function(root){
  'use strict';
  const document=root.document;
  const assets=new URL('assets/noto-animated-emoji/',document.currentScript.src);
  const files=Object.freeze({'👍':'thumbs-up','❤️':'red-heart','😂':'tears-of-joy','🎉':'party-popper'});
  const reduced=root.matchMedia('(prefers-reduced-motion: reduce)');
  const active=new WeakMap();
  function play(host,emoji,{overlay=false}={}){
    if(!host?.isConnected||!Object.hasOwn(files,emoji)||document.hidden||reduced.matches||
      document.documentElement.dataset.wfMotion==='reduced')return;
    active.get(host)?.();
    const image=document.createElement('img');
    image.alt='';image.setAttribute('aria-hidden','true');image.decoding='async';
    image.className='wf-animated-emoji';image.width=24;image.height=24;
    let timer;
    function stop(){
      root.clearTimeout(timer);
      image.onload=image.onerror=null;
      image.remove();
      if(overlay)host.removeAttribute('data-wf-emoji-playing');
      active.delete(host);
    }
    image.onload=()=>{
      if(!host.isConnected||document.hidden||reduced.matches||document.documentElement.dataset.wfMotion==='reduced'){stop();return;}
      if(overlay)host.dataset.wfEmojiPlaying='';
      host.append(image);
      root.clearTimeout(timer);
      timer=root.setTimeout(stop,1600);
    };
    image.onerror=stop;
    active.set(host,stop);
    timer=root.setTimeout(stop,3000);
    image.src=new URL(files[emoji]+'.webp',assets).href;
    return stop;
  }
  root.WFAnimatedEmoji=Object.freeze({play});
})(window);
