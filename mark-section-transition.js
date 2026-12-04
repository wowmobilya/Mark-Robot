/* A decorative round trip from the real Home artwork, independent of navigation. */
(() => {
  'use strict';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const root=document.documentElement;
  let pending,entered,playing,frame=0;
  const enabled=()=>!document.hidden&&!reduced.matches&&root.dataset.wfMotion!=='reduced'&&typeof Element.prototype.animate==='function';
  const rect=icon=>icon?.isConnected&&icon.getClientRects().length?icon.getBoundingClientRect():null;
  function cancel(){
    cancelAnimationFrame(frame);frame=0;
    playing?.remove();playing=null;
  }
  function capture(route,icon){
    if(!enabled())return;
    const box=rect(icon),asset=window.WFMarkSectionIcons?.artwork?.(route);
    if(!box?.width||!box.height||!asset)return;
    pending={route,icon,box,asset,at:performance.now()};
  }
  function play(entry,returning){
    if(!enabled())return;
    const box=returning?rect(entry.icon):entry.box;
    if(!box?.width||!box.height)return;
    const width=document.documentElement.clientWidth,height=document.documentElement.clientHeight;
    const size=Math.max(box.width,box.height);
    const large=Math.min(480,width*.76,height*.56);
    if(!size||large<size*1.25)return;
    const layer=document.createElement('div'),art=document.createElement('img');
    layer.className='wf-section-flight';layer.dataset.route=entry.route;layer.dataset.phase=returning?'return':'enter';
    layer.inert=true;layer.setAttribute('aria-hidden','true');
    if(typeof layer.showPopover==='function')layer.setAttribute('popover','manual');
    art.alt='';art.src=entry.asset;
    art.style.cssText=`inline-size:${size}px;block-size:${size}px;left:${box.left+(box.width-size)/2}px;top:${box.top+(box.height-size)/2}px`;
    layer.append(art);document.body.append(layer);
    if(layer.hasAttribute('popover')){
      try{layer.showPopover();}catch{layer.removeAttribute('popover');}
    }
    playing=layer;
    const center=`translate(${width/2-box.left-box.width/2}px,${height/2-box.top-box.height/2}px) scale(${large/size})`;
    const artwork=returning
      ?[{transform:center,opacity:0},{transform:center,opacity:.98,offset:.22},{transform:'none',opacity:.9,offset:.86},{transform:'none',opacity:0}]
      :[{transform:'none',opacity:1},{transform:center,opacity:1,offset:.66},{transform:center,opacity:0}];
    const duration=returning?390:420;
    const artworkMotion=art.animate(artwork,{duration,easing:'cubic-bezier(.25,.74,.3,1)'});
    const surfaceMotion=layer.animate([{opacity:.15},{opacity:1,offset:.48},{opacity:0}],{duration,easing:'ease-out'});
    Promise.allSettled([artworkMotion.finished,surfaceMotion.finished]).then(()=>{
      if(playing===layer){playing=null;layer.remove();}
    });
  }
  const navigate=window.showPage;
  if(typeof navigate!=='function')return;
  window.showPage=function(route,...args){
    const result=navigate.call(this,route,...args);
    if(result===false){if(pending?.route===route)pending=null;return result;}
    if(!(entered||pending||playing))return result;
    if(!document.getElementById('page-'+route)?.classList.contains('active'))return result;
    if(pending?.route===route&&performance.now()-pending.at<3500){
      cancel();entered=pending;pending=null;
      const origin=entered;
      frame=requestAnimationFrame(()=>{frame=0;if(entered===origin)play(origin,false);});
    }else if(entered&&route==='dashboard'){
      cancel();const origin=entered;entered=null;pending=null;
      frame=requestAnimationFrame(()=>{frame=0;if(!entered)play(origin,true);});
    }else if(route!==entered?.route){
      cancel();pending=null;entered=null;
    }
    return result;
  };
  function reset(){cancel();entered=null;pending=null;}
  reduced.addEventListener('change',()=>{if(!enabled())reset();});
  document.addEventListener('visibilitychange',()=>{if(!enabled())reset();});
  new MutationObserver(()=>{if(!enabled()||root.dataset.wfAccountState!=='ready')reset();})
    .observe(root,{attributes:true,attributeFilter:['data-wf-motion','data-wf-account-state']});
  window.addEventListener('resize',cancel,{passive:true});
  window.WFMarkSectionTransition=Object.freeze({capture});
})();
