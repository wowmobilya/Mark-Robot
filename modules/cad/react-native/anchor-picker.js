import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom';

export function anchorPicker(trigger, dialog) {
  const wide = matchMedia('(min-width: 720px) and (min-height: 540px)');
  let cleanup, revision = 0;
  function reset() {
    revision++;
    cleanup?.();
    cleanup = undefined;
    for (const key of ['position','inset','margin','left','top']) dialog.style.removeProperty(key);
  }
  function layout() {
    reset();
    if (!wide.matches) return;
    dialog.style.position='fixed';
    dialog.style.inset='auto';
    dialog.style.margin='0';
    cleanup=autoUpdate(trigger,dialog,async()=>{
      const id=++revision;
      const {x,y}=await computePosition(trigger,dialog,{strategy:'fixed',placement:'bottom-start',
        middleware:[offset(6),flip({padding:10}),shift({padding:10,crossAxis:true})]});
      if(id===revision && dialog.open) Object.assign(dialog.style,{left:x+'px',top:y+'px'});
    });
  }
  wide.addEventListener('change',layout);
  layout();
  return ()=>{wide.removeEventListener('change',layout);reset();};
}
