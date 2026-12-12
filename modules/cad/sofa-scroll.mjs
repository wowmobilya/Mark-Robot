// Scroll Progress Button · طريق الدين
// The button is a sibling of the viewport, so it cannot change its scroll range.
const titles={
  ar:['الانتقال إلى الأسفل','العودة إلى الأعلى'],en:['Scroll to bottom','Back to top'],
  tr:['En alta git','Başa dön'],fr:['Aller en bas','Retour en haut'],ru:['Вниз','Наверх']
};
export function scrollProgressButton(area,lang,motion){
  const doc=area.ownerDocument,win=doc.defaultView,container=area.parentElement;
  const make=(tag,attrs)=>{
    const node=doc.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    return node;
  };
  const footer=container.querySelector(':scope > .ss-footer,:scope > .ss-kit-foot');
  const button=doc.createElement('button');
  button.type='button';button.className='ss-progress';button.hidden=true;
  const svg=make('svg',{viewBox:'0 0 44 44',fill:'none','aria-hidden':'true'});
  const arc=make('circle',{cx:22,cy:22,r:19,pathLength:100,'stroke-dasharray':'100 100',transform:'rotate(-90 22 22)'});
  const arrow=make('path',{d:'M22 13v17m-7-7 7 7 7-7'});
  svg.append(make('circle',{cx:22,cy:22,r:19,opacity:.16}),arc,arrow);
  button.append(svg);container.append(button);
  let raf=0,reposition=true,up,limit=0;
  function update(){
    raf=0;
    if(reposition){
      reposition=false;
      const height=area.clientHeight;
      // Count only real content. A clearance spacer must never create
      // an unnecessary scrollbar or keep a stale arrow after filtering.
      const reserve=Number.parseFloat(win.getComputedStyle(area).getPropertyValue('--ss-reserve'))||0;
      limit=area.scrollHeight-height;
      const hide=limit<=reserve+4||height<90||!area.clientWidth;
      if(button.hidden!==hide){
        button.hidden=hide;
        if(!hide){reposition=true;schedule();}
      }
      if(hide)return;
      button.style.left=(area.offsetLeft+8)+'px';
      button.style.top=(footer?footer.offsetTop+6:area.offsetTop+area.offsetHeight-54)+'px';
    }
    if(button.hidden)return;
    const ratio=Math.max(0,Math.min(1,area.scrollTop/limit));
    arc.setAttribute('stroke-dashoffset',(100-100*ratio).toFixed(2));
    const direction=ratio>=.5;
    if(up===direction)return;
    const first=up===undefined;
    up=direction;
    button.dataset.direction=up?'up':'down';
    button.title=(titles[lang]||titles.en)[Number(up)];button.setAttribute('aria-label',button.title);
    motion.stop(arrow);
    arrow.style.transform='rotate('+(up?180:0)+'deg)';
    if(first)motion.enter(button,8);
    else motion.play(arrow,{transform:up?['rotate(0deg)','rotate(180deg)']:['rotate(180deg)','rotate(0deg)']},{duration:275,resume:true});
  }
  function schedule(){if(!raf)raf=win.requestAnimationFrame(update);}
  function measure(){reposition=true;schedule();}
  button.onclick=()=>{
    area.scrollTo({top:up?0:area.scrollHeight,behavior:motion.enabled()?'smooth':'auto'});
  };
  const resize=new win.ResizeObserver(measure);
  resize.observe(area);resize.observe(container);
  const changes=new win.MutationObserver(measure);
  changes.observe(area,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open']});
  area.addEventListener('scroll',schedule,{passive:true});
  area.addEventListener('load',measure,true);
  doc.fonts?.addEventListener?.('loadingdone',measure);
  measure();
  return ()=>{
    resize.disconnect();changes.disconnect();win.cancelAnimationFrame(raf);
    area.removeEventListener('scroll',schedule);area.removeEventListener('load',measure,true);
    doc.fonts?.removeEventListener?.('loadingdone',measure);
    motion.stop(button);motion.stop(arrow);button.remove();
  };
}
