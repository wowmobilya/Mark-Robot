const captions={
  en:['Enlarge preview','Balance preview and controls','Enlarge controls'],
  ar:['تكبير المعاينة','موازنة المعاينة والأدوات','تكبير لوحة الأدوات'],
  tr:['Önizlemeyi büyüt','Önizleme ve araçları dengele','Araç panelini büyüt'],
  fr:['Agrandir l’aperçu','Équilibrer l’aperçu et les outils','Agrandir les outils'],
  ru:['Увеличить просмотр','Сбалансировать просмотр и панель','Увеличить панель инструментов']
};
const modes=['preview','balanced','tools'];
const arrows=['M4 6h16M7 12l5 5 5-5','M4 12h16M9 7l3-3 3 3M9 17l3 3 3-3','M4 18h16M7 12l5-5 5 5'];

/** Resize once at release. The camera never follows individual drag frames. */
export function mountWardrobeSheet({root,controls,tabs,swipeHandle,lang,animateTool,personLife}){
  const doc=root.ownerDocument,life=new AbortController(),options={signal:life.signal};
  const labels=captions[lang]||captions.en;
  const toggle=doc.createElement('button');
  toggle.type='button';toggle.className='cad-button cad-wardrobe-sheet-toggle';
  toggle.dataset.wardrobeSheetToggle='';
  const originalId=controls.id;
  if(!originalId)controls.id=tabs.querySelector('[role=tab]').id+'-controls';
  toggle.setAttribute('aria-controls',controls.id);
  const graphic=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  const arrow=doc.createElementNS(graphic.namespaceURI,'path');
  graphic.setAttribute('viewBox','0 0 24 24');graphic.setAttribute('aria-hidden','true');
  graphic.append(arrow);toggle.append(graphic);
  root.querySelector('[data-wardrobe-bay-strip]').after(toggle);
  const grip=doc.createElement('span');swipeHandle.append(grip);
  let level=1,gesture=null,suppressClick=false,lastDrag=-Infinity,iconMotion,gripMotion;
  function update(){
    const next=(level+1)%modes.length;
    toggle.title=labels[next];toggle.setAttribute('aria-label',toggle.title);
    arrow.setAttribute('d',arrows[next]);root.dataset.wardrobeSheetMode=modes[level];
  }
  function change(requested,animate=true){
    const next=Math.max(0,Math.min(2,requested));
    if(next===level)return;
    const direction=next>level?1:-1;
    level=next;update();
    if(!animate)return;
    iconMotion=animateTool(graphic,{transform:['translateY('+(4*direction)+'px)','translateY(0)'],opacity:[.5,1]},{duration:190,resume:true});
    gripMotion=animateTool(grip,{transform:['scaleX(1.65)','scaleX(1)']},{duration:220,resume:true});
  }
  function onStage(){
    gesture=null;
    // A new model starts balanced. A tab chosen from preview should be editable.
    if(root.hidden||level===0)change(1,false);
  }
  function reset(){
    if(gesture)suppressClick=true;
    gesture=null;lastDrag=-Infinity;
    if(level===1)return false;
    change(1);return true;
  }
  update();
  toggle.addEventListener('click',()=>change((level+1)%modes.length),options);
  toggle.addEventListener('keydown',event=>{
    if(event.key==='ArrowUp')change(level+1);
    else if(event.key==='ArrowDown')change(level-1);
    else return;
    event.preventDefault();event.stopPropagation();
  },options);
  controls.addEventListener('focusin',event=>{
    if(level===0&&event.target.matches('input,select,textarea'))change(1,false);
  },options);
  // Restrict dragging to the tab strip and its adjacent switch. Native panel
  // scrolling and the studio's horizontal tab gestures retain their handlers.
  for(const target of [tabs,toggle]){
    target.addEventListener('pointerdown',event=>{
      suppressClick=false;gesture=null;
      if(event.button!==0||!event.isPrimary||!toggle.getClientRects().length)return;
      const rapidTap=event.pointerType==='touch'&&event.timeStamp-lastDrag<350;
      lastDrag=-Infinity;
      gesture={id:event.pointerId,x:event.clientX,y:event.clientY,rapidTap};
      if(event.pointerType==='mouse')event.target.setPointerCapture(event.pointerId);
    },options);
    target.addEventListener('pointermove',event=>{
      if(gesture?.id===event.pointerId&&Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>10)gesture.rapidTap=false;
    },options);
    target.addEventListener('pointercancel',()=>{gesture=null;},options);
    target.addEventListener('pointerup',event=>{
      if(gesture?.id!==event.pointerId)return;
      const {rapidTap}=gesture,dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
      gesture=null;
      // Chromium can omit the native click immediately after a flick. Forward
      // just the first stationary tap and consume its compatibility click.
      if(rapidTap&&Math.hypot(dx,dy)<=10){
        suppressClick=true;
        event.target.closest('button')?.click();
        return;
      }
      if(Math.abs(dy)<32||Math.abs(dy)<Math.abs(dx)*1.5)return;
      lastDrag=event.timeStamp;suppressClick=true;change(level-Math.sign(dy));
    },options);
    target.addEventListener('click',event=>{
      if(!suppressClick||!event.detail)return;
      suppressClick=false;event.preventDefault();event.stopImmediatePropagation();
    },{...options,capture:true});
  }
  function destroy(){
    life.abort();iconMotion?.cancel();gripMotion?.cancel();toggle.remove();grip.remove();
    delete root.dataset.wardrobeSheetMode;
    if(!originalId)controls.removeAttribute('id');
  }
  personLife.signal.addEventListener('abort',destroy,{once:true,signal:life.signal});
  return {onStage,reset,destroy};
}
