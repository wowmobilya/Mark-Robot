/** Page through the current design panel or catalogue without moving the preview. */
export function mountWardrobeScrollTools(host,lang,scope,stickyHeader=null){
  const doc=host.ownerDocument;
  const names=({
    ar:['تمرير لأعلى','تمرير لأسفل'],en:['Scroll up','Scroll down'],tr:['Yukarı kaydır','Aşağı kaydır'],
    fr:['Défiler vers le haut','Défiler vers le bas'],ru:['Прокрутить вверх','Прокрутить вниз']
  })[lang]||['Scroll up','Scroll down'];
  const group=doc.createElement('div');
  group.className='cad-wardrobe-scroll-tools';group.dataset.wardrobeScrollTools=scope;group.hidden=true;
  const buttons=names.map((name,index)=>{
    const button=doc.createElement('button'),svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=doc.createElementNS(svg.namespaceURI,'path');
    button.type='button';button.title=name;button.setAttribute('aria-label',name);
    button.dataset.wardrobeScroll=index?'down':'up';
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',index?'m6 9 6 6 6-6':'m6 15 6-6 6 6');svg.append(path);button.append(svg);
    button.addEventListener('click',()=>{
      if(!target||button.getAttribute('aria-disabled')==='true')return;
      const reduced=doc.documentElement.dataset.wfMotion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
      const visible=target.clientHeight-(stickyHeader?.offsetHeight||0);
      const distance=Math.max(44,Math.floor(visible*.85));
      const start=destination??target.scrollTop;
      destination=Math.max(0,Math.min(target.scrollHeight-target.clientHeight,start+(index?distance:-distance)));
      target.scrollTo({top:destination,behavior:reduced?'instant':'smooth'});
      update();
    });
    group.append(button);return button;
  });
  host.append(group);
  let target=null,frame=0,destination=null,events=null;
  function update(){
    const height=target?.clientHeight||0,limit=height?target.scrollHeight-height:0;
    group.hidden=limit<=2;
    const top=target?.scrollTop||0;
    if(destination!==null&&Math.abs(top-Math.min(limit,destination))<=1)destination=null;
    buttons[0].setAttribute('aria-disabled',String(!height||Math.max(top,destination??top)<=1));
    buttons[1].setAttribute('aria-disabled',String(!height||Math.min(top,destination??top)>=limit-1));
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;update();});}
  const sizes=new ResizeObserver(schedule);
  function watchContent(){
    sizes.disconnect();
    if(target){
      sizes.observe(target);
      for(const child of target.children)sizes.observe(child);
    }
    schedule();
  }
  const children=new MutationObserver(watchContent);
  function bind(scroller){
    if(target===scroller){schedule();return;}
    events?.abort();children.disconnect();target=scroller;destination=null;
    if(target){
      events=new AbortController();
      const passive={passive:true,signal:events.signal};
      target.addEventListener('scroll',schedule,passive);
      const forgetDestination=()=>{destination=null;schedule();};
      for(const name of ['pointerdown','wheel','keydown'])target.addEventListener(name,event=>{
        if(!group.contains(event.target))forgetDestination();
      },passive);
      children.observe(target,{childList:true});
    }
    watchContent();
  }
  return {bind,destroy(){
    events?.abort();children.disconnect();sizes.disconnect();cancelAnimationFrame(frame);group.remove();target=null;
  }};
}
