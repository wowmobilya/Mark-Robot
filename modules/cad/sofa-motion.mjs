// The studio and the production line share the same local Motion runtime,
// animation cancellation, visibility and reduced-motion policy as wardrobes.
import {createWardrobeMotion} from './bedroom-motion.mjs?v=608';

// Unit mass, k=420, c=40. Sample the unit-step response once rather than
// scheduling a JS loop during a WebGL render. Snap the last fraction to rest.
const travel=Array.from({length:23},(_,i)=>{
  if(i===22)return 0;
  const t=i/60,w=Math.sqrt(20);
  return Math.exp(-20*t)*(Math.cos(w*t)+20*Math.sin(w*t)/w);
});
const linear=[0,0,1,1];
export function createSofaMotion(doc){
  const motion=createWardrobeMotion(doc);
  const {play,enabled,stop}=motion;
  function enter(node,offset=18){
    play(node,{opacity:[.12,1],transform:['translateY('+offset+'px)','translateY(0px)']},{duration:400,resume:true});
  }
  // The ornament follows the active control. Neither the target nor its text
  // moves. Measure only on selection, never on scroll, animation or resize.
  function mark(next){
    if(!next?.isConnected)return;
    const row=next.parentNode,old=row.querySelector('.ss-cursor');
    if(old?.parentNode===next)return;
    const current=old&&enabled()?old.getBoundingClientRect():null;
    const dot=old??doc.createElement('i');
    if(old)stop(old);
    dot.className='ss-cursor';dot.setAttribute('aria-hidden','true');
    next.insertBefore(dot,next.lastChild);
    if(!enabled())return;
    if(!current){
      play(dot,{opacity:[0,1],transform:['scaleX(.1)','scaleX(1)']},{duration:280});
      return;
    }
    const target=dot.getBoundingClientRect();
    const dx=current.left+current.width/2-target.left-target.width/2;
    play(dot,{transform:travel.map(k=>'translateX('+(k*dx).toFixed(2)+'px)')},{duration:367,timing:linear});
  }
  function sheet(node){
    const sign=node.dir==='rtl'?1:-1;
    play(node,{transform:travel.map(k=>'translateX('+(k*100*sign).toFixed(3)+'%)')},{duration:367,timing:linear});
  }
  function leave(node,done){
    if(node.dataset.slideOut){
      const start=Number(node.dataset.slideOut);
      play(node,{opacity:[1,0],transform:['translateX('+start+'px)','translateX('+(start>0?100:-100)+'%)']},{duration:180,done});
      return;
    }
    play(node,{opacity:[1,0],transform:['translateY(0px)','translateY(-10px)']},
      {duration:180,resume:true,done});
  }
  function revealIcons(group){
    if(!enabled())return;
    let i=0;
    for(const icon of group.querySelectorAll('button > svg')){
      if(i>=8)break;
      play(icon,{transform:['translateY(10px) scale(.78)','translateY(0px) scale(1)'],opacity:[.12,1]},
        {delay:i++*40,duration:300});
    }
  }
  // Drag only the media title bar, preserving pinch, orbit, text selection
  // and ordinary vertical scrolling everywhere else.
  function dismissible(node,bar,close){
    let drag;
    const sign=node.dir==='rtl'?1:-1;
    bar.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||e.target.closest('button,a,input,select'))return;
      bar.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,delta:0};
    });
    bar.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      const x=(e.clientX-drag.x)*sign;
      if(x<7&&!drag.delta)return;
      if(!drag.delta&&Math.abs(e.clientY-drag.y)>x)return;
      if(!drag.delta)stop(node);
      drag.delta=Math.max(0,x);
      if(enabled())node.style.transform='translateX('+sign*drag.delta+'px)';
    });
    const finish=e=>{
      if(drag?.id!==e.pointerId)return;
      const {delta}=drag;drag=null;
      if(!delta)return;
      node.style.transform='';
      if(e.type==='pointerup'&&delta>=Math.min(100,node.clientWidth*.21)){
        node.dataset.slideOut=String(sign*delta);
        close();return;
      }
      play(node,{transform:travel.map(k=>'translateX('+(k*sign*delta).toFixed(2)+'px)')},{duration:367,timing:linear});
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture'])bar.addEventListener(type,finish);
  }
  return {...motion,enter,mark,sheet,leave,revealIcons,dismissible};
}
