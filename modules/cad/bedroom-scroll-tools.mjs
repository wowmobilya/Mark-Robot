/** Page through the current design panel or catalogue without moving the preview. */
export function mountWardrobeScrollTools(host,lang,scope,stickyHeader=null){
  const doc=host.ownerDocument;
  const names=({
    ar:['تمرير لأعلى','تمرير لأسفل'],en:['Scroll up','Scroll down'],tr:['Yukarı kaydır','Aşağı kaydır'],
    fr:['Défiler vers le haut','Défiler vers le bas'],ru:['Прокрутить вверх','Прокрутить вниз']
  })[lang]||['Scroll up','Scroll down'];
  const group=doc.createElement('div');
  group.className='cad-wardrobe-scroll-tools';group.dataset.wardrobeScrollTools=scope;group.hidden=true;
  const button=doc.createElement('button'),svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=doc.createElementNS(svg.namespaceURI,'path');
  button.type='button';
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d','m6 9 6 6 6-6');svg.append(path);button.append(svg);
  group.append(button);host.append(group);
  let target=null,frame=0,destination=null,events=null,goingUp=false,lastTop=0;
  button.addEventListener('click',()=>{
    if(!target||group.hidden)return;
    const reduced=doc.documentElement.dataset.wfMotion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
    const visible=target.clientHeight-(stickyHeader?.offsetHeight||0);
    const distance=Math.max(44,Math.floor(visible*.85));
    const limit=target.scrollHeight-target.clientHeight;
    destination=Math.max(0,Math.min(limit,(destination??target.scrollTop)+(goingUp?-distance:distance)));
    target.scrollTo({top:destination,behavior:reduced?'instant':'smooth'});
    schedule();
  });
  function update(){
    const height=target?.clientHeight||0,limit=height?target.scrollHeight-height:0;
    if(target&&!height)return;
    // When the gallery dock has a row of its own, use the space the list would
    // regain if the dock disappeared. Deck content that fits should keep it hidden.
    const ownSpace=scope==='gallery'&&!group.hidden?group.offsetHeight:0;
    group.hidden=limit-ownSpace<=2;
    const top=target?.scrollTop||0;
    if(destination!==null&&Math.abs(top-Math.min(limit,destination))<=1)destination=null;
    if(top<=1)goingUp=false;
    else if(top>=limit-1)goingUp=true;
    else if(destination===null&&Math.abs(lastTop-top)>1)goingUp=top<lastTop;
    lastTop=top;
    button.dataset.wardrobeScroll=goingUp?'up':'down';
    button.title=goingUp?names[0]:names[1];button.setAttribute('aria-label',button.title);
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
    events?.abort();children.disconnect();target=scroller;destination=null;lastTop=scroller?.scrollTop||0;goingUp=false;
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
