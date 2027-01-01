/* WOW CHAT · scroll position for a bounded, independently scrolling pane. */
(function(root){
  'use strict';
  const titles={
    ar:['الانتقال إلى الأسفل','الانتقال إلى الأعلى'],en:['Scroll to bottom','Scroll to top'],
    tr:['En alta git','En üste git'],fr:['Aller en bas','Aller en haut'],ru:['Прокрутить вниз','Прокрутить вверх']
  };
  function mount(view,language=()=>document.documentElement.lang){
    const host=view.parentElement,button=document.createElement('button');
    button.type='button';button.className='wow-progress';button.hidden=true;
    button.innerHTML='<svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><circle cx="24" cy="24" r="21" opacity=".18" stroke-width="3"/><circle class="wow-ring" cx="24" cy="24" r="21" stroke-width="3" pathLength="100" stroke-dasharray="100 100" transform="rotate(-90 24 24)"/><path d="M24 15v17m-8-7.5 8 8 8-8" stroke-width="2.8" stroke-linejoin="round"/></svg>';
    const ring=button.querySelector('.wow-ring');
    let frame=0,wasUp=null,title='',last=-1,disposed=false;
    function paint(){
      frame=0;
      if(disposed)return;
      const height=view.clientHeight;
      // A covered pane has no box. Retain its scroll anchor and padding.
      if(!height)return;
      const range=view.scrollHeight-height,top=view.scrollTop;
      const shown=height>=80&&range>(button.hidden?8:64);
      if(button.hidden===shown){
        const atEnd=range-top<=1;
        button.hidden=!shown;
        view.toggleAttribute('data-wow-scroll',shown);
        // Clamp to the end without measuring the new padding synchronously.
        if(shown&&atEnd)view.scrollTop=2147483647;
        if(shown)refresh();
      }
      if(!shown)return;
      const fraction=Math.max(0,Math.min(1,top/Math.max(1,range)));
      const up=fraction>=.5,percent=Math.round(fraction*1000)/10;
      if(last!==percent){ring.setAttribute('stroke-dashoffset',String(100-percent));last=percent;}
      if(up!==wasUp){button.dataset.direction=up?'up':'down';wasUp=up;}
      const label=(titles[language()?.slice(0,2)]||titles.en)[Number(up)];
      if(label!==title){button.setAttribute('aria-label',label);button.title=label;title=label;}
    }
    function refresh(){if(!disposed&&!frame)frame=root.requestAnimationFrame(paint);}
    button.onclick=()=>{
      const reduced=root.matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.wfMotion==='reduced';
      const end=view.scrollHeight,limit=end-view.clientHeight;
      view.scrollTo({top:view.scrollTop>=limit/2?0:end,behavior:reduced?'instant':'smooth'});
    };
    host.append(button);
    const resize=new ResizeObserver(refresh),content=new MutationObserver(refresh);
    resize.observe(view);
    content.observe(view,{childList:true,subtree:true,characterData:true});
    view.addEventListener('scroll',refresh,{passive:true});
    view.addEventListener('load',refresh,true);
    view.addEventListener('loadedmetadata',refresh,true);
    document.fonts?.addEventListener('loadingdone',refresh);
    refresh();
    return {refresh,dispose(){
      if(disposed)return;
      disposed=true;button.onclick=null;
      resize.disconnect();content.disconnect();root.cancelAnimationFrame(frame);
      view.removeEventListener('scroll',refresh);view.removeEventListener('load',refresh,true);
      view.removeEventListener('loadedmetadata',refresh,true);
      document.fonts?.removeEventListener('loadingdone',refresh);
      button.remove();view.removeAttribute('data-wow-scroll');
    }};
  }
  root.WOWScrollProgress={mount};
})(globalThis);
