import {mountWardrobeSheet} from './bedroom-sheet.mjs?v=595';
import {el} from './sofa-ui.mjs?v=613';

let nextId=0;

// Reuse the wardrobe switch, drag arbitration, translations and reduced motion.
// Only the row receiving the gesture changes. The 3D surface keeps both fingers.
export function mountSofaTray({root,stage,dock,tabs,units,lang,motion}){
  const life=new AbortController(),options={signal:life.signal};
  const rail=el('div','ss-step-rail'),grip=el('div','ss-step-grip');
  grip.setAttribute('aria-hidden','true');
  tabs.before(rail);rail.append(grip,tabs);
  dock.id='ss-panel-'+(++nextId);
  units.dataset.wardrobeBayStrip='';
  const sheet=mountWardrobeSheet({root,controls:dock,tabs:rail,swipeHandle:grip,lang,
    animateTool:motion.play,personLife:life});
  delete units.dataset.wardrobeBayStrip;
  const toggle=dock.querySelector('[data-wardrobe-sheet-toggle]');
  toggle.dataset.sofaAction='resize';
  stage.append(toggle);

  function layout({width,height}){
    const compact=width<640||width<=800&&width<=height;
    const stacked=compact&&(width<590||height>=480);
    root.dataset.sofaLayout=stacked?'stack':'side';
    root.toggleAttribute('data-sofa-small',height<490);
    root.toggleAttribute('data-sofa-narrow',width<740);
    if(!stacked||height<490)sheet.reset();
  }
  layout(root.getBoundingClientRect());
  const observer=new ResizeObserver(([entry])=>layout(entry.contentRect));
  observer.observe(root);

  // Clicking a tab in preview mode should make the chosen fields editable.
  tabs.addEventListener('click',sheet.onStage,options);
  tabs.addEventListener('keydown',event=>{
    const all=[...tabs.children],i=all.indexOf(event.target);
    if(i<0||event.altKey||event.ctrlKey||event.metaKey)return;
    const dir=lang==='ar'?-1:1;
    const key=event.key;
    const j=key==='ArrowLeft'?i-dir:key==='ArrowRight'?i+dir:key==='Home'?0:key==='End'?all.length-1:null;
    if(j===null)return;
    event.preventDefault();event.stopPropagation();
    const step=all[(j+all.length)%all.length];
    step.focus({preventScroll:true});step.click();
  },options);
  return ()=>{
    observer.disconnect();life.abort();rail.replaceWith(tabs);
    delete root.dataset.sofaLayout;
    root.removeAttribute('data-sofa-small');root.removeAttribute('data-sofa-narrow');
  };
}
