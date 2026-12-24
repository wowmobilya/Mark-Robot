/* Local presentation only. Business renderers retain their cards, data, handlers and access checks. */
(function(w,d){
 'use strict';
 if(w.WFBusinessApp!=='accounting'||w.WFAccountingCustomize)return;
 const by=id=>d.getElementById(id);
 const keys=['queue','stock','production','sales','metrics','rates','recent','insights'];
 const words={
  edit:['ترتيب البطاقات','Arrange cards','Kartları düzenle','Organiser les cartes','Настроить карточки'],
  save:['حفظ','Save','Kaydet','Enregistrer','Сохранить'],
  cancel:['إلغاء','Cancel','İptal','Annuler','Отмена'],
  reset:['الافتراضي','Reset','Sıfırla','Réinitialiser','Сбросить'],
  move:['اسحب أو استخدم الأسهم','Drag or use arrows','Sürükleyin veya okları kullanın','Glisser ou utiliser les flèches','Перетащите или используйте стрелки'],
  prev:['نقل للسابق','Move earlier','Öne taşı','Avancer','Переместить назад'],
  next:['نقل للتالي','Move later','Sona taşı','Reculer','Переместить вперёд'],
  wide:['توسيع','Expand','Genişlet','Agrandir','Расширить'],
  normal:['تصغير','Compact','Küçült','Réduire','Уменьшить'],
  error:['تعذّر حفظ الترتيب على هذا الجهاز','Could not save on this device','Bu cihaza kaydedilemedi','Échec de l’enregistrement local','Не удалось сохранить на устройстве']
 };
 const text=k=>words[k][Math.max(0,['ar','en','tr','fr','ru'].indexOf(d.documentElement.lang))];
 const paths={edit:'M3 4h7v7H3zM14 4h7v4h-7zM3 15h7v5H3zM14 12h7v8h-7z',
  move:'M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1',
  prev:'M6 14l6-6 6 6',next:'M6 10l6 6 6-6',
  wide:'M9 4H4v5M4 4l6 6M15 20h5v-5M20 20l-6-6',
  normal:'M10 5v5H5M10 10 4 4M14 19v-5h5M14 14l6 6'};
 let owner='',layout,button,editor,live,draft=null,baseline,format,reset=false,sorting=false;
 const sorters=new Map();
 function scope(){
  const access=w.WFAccountAccess;
  if(!access?.canRoute?.('dashboard')||access.isRevalidating?.())return '';
  const actor=access.actor?.()?.id||access.service?.getSnapshot?.()?.currentAccount?.id;
  const cloud=w.WFCloud?.getSnapshot?.(),workspace=access.service?.getSnapshot?.()?.workspaceId||cloud?.workspaceId;
  if((access.hasAccounts()&&!actor)||(access.isRemote()&&(!actor||!workspace||
    (cloud?.workspaceId&&workspace!==cloud.workspaceId)||(cloud?.userId&&String(cloud.userId)!==String(actor)))))return '';
  return 'wf.accounting.cards.v1.'+JSON.stringify([w.wfBusinessDBName?.()||'local',workspace||null,actor||null]);
 }
 function base(){
  const prefs=w.WFHomeLayout.get();
  return format.normalize({order:[...keys.slice(0,3),...prefs.order],sizes:prefs.sizes});
 }
 function read(){
  const initial=base();
  try{
   const saved=JSON.parse(localStorage.getItem(owner));
   if(saved?.prefs){
    const prefs=format.normalize(saved.prefs);
    // The existing visibility editor remains authoritative if it changed the lower layout.
    if(saved.base===JSON.stringify(initial))return prefs;
    initial.order.splice(0,3,...prefs.order.filter(k=>keys.indexOf(k)<3));
    for(const k of keys.slice(0,3))initial.sizes[k]=prefs.sizes[k];
   }
  }catch{}
  return initial;
 }
 function action(kind,run,name=''){
  const el=d.createElement('button');
  el.type='button';el.className='ac-btn ac-'+kind;
  el.title=text(kind)+(name?' · '+name:'');el.setAttribute('aria-label',el.title);
  if(paths[kind])el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(kind==='move'?3.5:2)+'" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[kind]+'"/></svg>';
  else el.textContent=text(kind);
  if(run)el.onclick=()=>{if(el.isConnected&&owner&&owner===scope())run()};
  return el;
 }
 const id=el=>el.dataset.homeSection||el.dataset.mkFold;
 const cards=host=>Array.from(host.children).filter(el=>keys.includes(id(el))&&!el.matches('[hidden],.dashboard-off,[inert],.sortable-fallback'));
 const title=el=>el.querySelector('.mk-fold-label,.mk-line h2')?.textContent.trim()||text('edit');
 function reorder(host){
  if(!draft||scope()!==owner)return;
  const list=cards(host),order=list.map(id);
  let i=0;draft.order=draft.order.map(key=>order.includes(key)?order[i++]:key);
  paint();
 }
 function move(card,sign){
  if(!draft||scope()!==owner)return;
  const host=card.parentElement,list=cards(host),other=list[list.indexOf(card)+sign];
  if(!other)return;
  host.insertBefore(card,sign<0?other:other.nextSibling);reorder(host);
  card.querySelector('.ac-move').focus({preventScroll:true});
  card.scrollIntoView({block:'nearest',behavior:'instant'});
  live.textContent=title(card)+' · '+(cards(host).indexOf(card)+1)+' / '+list.length;
 }
 function controls(card,first,last,wide){
  card.querySelector(':scope > .ac-controls')?.remove();
  const box=d.createElement('div'),name=title(card);
  box.className='ac-controls';box.setAttribute('role','group');box.setAttribute('aria-label',name);
  const grip=action('move',null,name);
  grip.onkeydown=e=>{
   const rtl=d.documentElement.dir==='rtl';
   const sign={ArrowDown:1,ArrowUp:-1,ArrowRight:rtl?-1:1,ArrowLeft:rtl?1:-1}[e.key];
   if(sign){e.preventDefault();e.stopPropagation();move(card,sign)}
  };
  const up=action('prev',()=>move(card,-1),name),down=action('next',()=>move(card,1),name);
  up.disabled=first;down.disabled=last;
  const size=action(wide?'normal':'wide',()=>{
   draft.sizes[id(card)]=wide?'normal':'wide';
   paint();card.querySelector('.ac-controls button:last-child').focus({preventScroll:true});
   live.textContent=name+' · '+text(wide?'normal':'wide');
  },name);
  // The same corner button accepts a tap, keyboard activation, or a deliberate resize drag.
  let origin;
  size.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return;
   origin={x:e.clientX,y:e.clientY,id:e.pointerId};
   size.setPointerCapture(e.pointerId);
  };
  const resizeDistance=e=>{
   const x=(e.clientX-origin.x)*(d.documentElement.dir==='rtl'?-1:1),y=e.clientY-origin.y;
   return (Math.abs(x)>Math.abs(y)?x:y)*(wide?-1:1);
  };
  size.onpointermove=e=>{
   if(origin?.id===e.pointerId)size.toggleAttribute('data-ac-ready',resizeDistance(e)>=26);
  };
  size.onlostpointercapture=size.onpointercancel=()=>{origin=null;size.removeAttribute('data-ac-ready')};
  size.onpointerup=e=>{
   if(origin?.id!==e.pointerId)return;
   const change=resizeDistance(e)>=26,dragged=Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>9;
   origin=null;size.removeAttribute('data-ac-ready');
   if(change)size.click();
   else if(dragged){
    const skip=event=>event.stopImmediatePropagation();
    size.addEventListener('click',skip,{once:true,capture:true});
    setTimeout(()=>size.removeEventListener('click',skip,true),100);
   }
  };
  box.append(grip,up,down,size);card.prepend(box);
 }
 function sorter(host){
  if(!w.Sortable||sorters.has(host))return;
  sorters.set(host,w.Sortable.create(host,{
   draggable:'>[data-ac-card]',handle:'.ac-move',forceFallback:true,fallbackTolerance:5,
   animation:matchMedia('(prefers-reduced-motion:reduce)').matches||d.documentElement.matches('[data-wf-calm],[data-wf-motion=reduced]')?0:145,
   ghostClass:'ac-ghost',fallbackClass:'ac-fallback',fallbackOnBody:true,scroll:true,
   direction(e,target,drag){
    // Sortable's horizontal edge tests assume LTR. In RTL use its cross-column detection.
    return d.documentElement.dir!=='rtl'&&target&&target!==host&&Math.abs(target.getBoundingClientRect().top-drag.getBoundingClientRect().top)<12?'horizontal':'vertical';
   },
   onStart(){sorting=true},
   onEnd(e){
    sorting=false;
    if(!draft||scope()!==owner)return;
    reorder(host);
    e.item.querySelector('.ac-move')?.focus({preventScroll:true});
    live.textContent=title(e.item)+' · '+(cards(host).indexOf(e.item)+1)+' / '+cards(host).length;
   }
  }));
 }
 // Pair equally sized neighbours only when both are folded or both open.
 // A single collapsed neighbour must not leave a whole empty half-row.
 function fit(list){
  const normal=list.filter(card=>card.dataset.acCard==='normal');
  for(let i=0;i<normal.length;i+=2){
   const first=normal[i],second=normal[i+1];
   const fill=!second||first.hasAttribute('data-mk-folded')!==second.hasAttribute('data-mk-folded');
   first.toggleAttribute('data-ac-fill',fill);
   second?.toggleAttribute('data-ac-fill',fill);
  }
 }
 function reflow(){
  if(!owner||!layout||sorting||w.WFHomeCustomizer?.isOpen())return;
  for(const host of [by('mkWork')?.querySelector('.mk-columns'),layout])if(host)fit(cards(host));
 }
 function paint(){
  if(!owner||sorting||w.WFHomeCustomizer?.isOpen())return;
  if(draft&&layout.firstElementChild!==editor)layout.prepend(editor);
  const prefs=draft||baseline;
  const hosts=[by('mkWork')?.querySelector('.mk-columns'),layout].filter(Boolean);
  for(const [host,instance] of sorters)if(!draft||!hosts.includes(host)){instance.destroy();sorters.delete(host)}
  for(const host of hosts){
   const list=cards(host),desired=list.slice().sort((a,b)=>prefs.order.indexOf(id(a))-prefs.order.indexOf(id(b)));
   for(const [i,card] of desired.entries()){
    if(list[i]!==card){host.insertBefore(card,list[i]);list.splice(list.indexOf(card),1);list.splice(i,0,card)}
    card.dataset.acCard=prefs.sizes[id(card)];
    card.removeAttribute('data-ac-fill');
    if(draft)controls(card,i===0,i===desired.length-1,card.dataset.acCard==='wide');
    else card.querySelector(':scope > .ac-controls')?.remove();
   }
   fit(desired);
   if(draft)sorter(host);
  }
 }
 function finish(){
  draft=null;reset=false;sorting=false;
  editor?.remove();editor=live=null;
  button?.setAttribute('aria-expanded','false');
  for(const instance of sorters.values())instance.destroy();
  sorters.clear();
  layout?.querySelectorAll('.ac-controls').forEach(el=>el.remove());
 }
 function close(save=false){
  if(!draft)return;
  if(save){
   try{localStorage.setItem(owner,JSON.stringify({base:JSON.stringify(base()),prefs:draft}))}
   catch{live.textContent=text('error');live.setAttribute('role','alert');return}
   baseline=draft;
  }
  const restore=save&&reset;
  finish();paint();
  if(restore)w.dispatchEvent(new Event('wf-accounting-layout-reset'));
  button?.focus({preventScroll:true});
 }
 function edit(){
  if(draft){close();return}
  if(w.WFHomeCustomizer?.isOpen())return;
  draft=format.normalize(baseline);reset=false;
  button.setAttribute('aria-expanded','true');
  editor=d.createElement('div');editor.className='ac-editor';editor.id='wfAccountingCardEditor';
  live=d.createElement('span');live.setAttribute('role','status');live.textContent=text('move');
  editor.append(live,action('reset',()=>{draft=format.defaults();reset=true;paint();live.textContent=text('reset')}),
   action('cancel',()=>close()),action('save',()=>close(true)));
  layout.prepend(editor);
  paint();
  const grip=layout.querySelector('.ac-move');grip?.focus({preventScroll:true});grip?.scrollIntoView({block:'center',behavior:'instant'});
 }
 function mount(){
  if(!w.WFCreateHomeLayout||!w.WFHomeLayout)return;
  layout=by('wfHomeLayout');
  const host=by('mkWork')?.querySelector('.mk-switches'),key=scope();
  if(key!==owner){
   finish();button?.remove();button=null;
   owner=key;
   if(!owner)return;
   format=w.WFCreateHomeLayout(keys,key,['insights']);baseline=read();
  }
  if(!host||!key||!layout||w.WFHomeCustomizer?.isOpen())return;
  if(button?.parentElement!==host||button.title!==text('edit')){
   button?.remove();button=action('edit',edit);host.append(button);
   button.setAttribute('aria-expanded',String(!!draft));
   if(draft)layout.prepend(editor);
  }
  paint();
 }
 w.WFAccountingCustomize=Object.freeze({mount,reflow});
 for(const event of ['load','wf-account-access-change','wf-cloud-session-change','wf-home-layout-ready'])w.addEventListener(event,mount);
 w.addEventListener('wf-home-layout-change',e=>{
  if(e.detail?.preview){if(draft)finish();return}
  requestAnimationFrame(()=>{if(owner&&owner===scope())baseline=read();mount()});
 });
 d.addEventListener('keydown',e=>{
  if(draft&&e.key==='Escape'&&by('page-dashboard')?.classList.contains('active')&&!sorting){
   e.stopPropagation();e.preventDefault();close();
  }
 },true);
 mount();
})(window,document);
