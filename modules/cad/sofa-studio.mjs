import {estimateCushionFabric} from '../../cad-cushion-fabric.mjs?v=474';
import {shapeCards,galleryControls} from './sofa-gallery.mjs?v=614';
import {mountSofaTray} from './sofa-tray.mjs?v=614';
import {palette,fabrics,timbers,startSofa,ranges,adjustSofa,buildSofa,isCloth,supportsCenterFeet} from './sofa-design.mjs?v=614';
import {el,svg,symbol,pressed,createButtons,measure,dimensions,cardUrl,sofaPlan,visibleName} from './sofa-ui.mjs?v=614';
import {mountComfort,mountSupplies} from './sofa-comfort-ui.mjs?v=614';
import {comfortFor,estimateComfort} from './sofa-comfort.mjs?v=613';
import {alloys} from './sofa-contour.mjs?v=614';
import {sofaLabels} from './sofa-labels.mjs?v=610';
import {createWardrobeReveals} from './bedroom-motion.mjs?v=608';
import {createSofaMotion} from './sofa-motion.mjs?v=608';
import {planSofaLine} from './sofa-line.mjs?v=614';
import {scrollProgressButton} from './sofa-scroll.mjs?v=608';
import {fittingRows} from './sofa-fittings.mjs?v=608';
import {mountSofaProcess,processTitle,sofaProcess,processProgress} from './sofa-process.mjs?v=614';
import {planFittings,applyKit} from './sofa-fit-plan.mjs?v=610';
import {viewLabel,fitStatus} from './sofa-fit-view.mjs?v=614';
import {mountFittings,fittingReport,fittingText} from './sofa-picker.mjs?v=614';

import {mountLegCards,showPlate} from './sofa-mount-ui.mjs?v=614';

const steps=['sizes','layout','cover','comfort','frame','details'];
const glyphs=['ruler','layouts','palette','comfort','sofaFrame','details'];
const clone=obj=>JSON.parse(JSON.stringify(obj));
const isolate=s=>'\u2066'+s+'\u2069';
const nameOf=m=>m.code+' · '+m.name;
const titleOf=m=>m.name+' '+m.units.map(u=>u[0]).join(' + ');
const loadLive=()=>import('./sofa-live.mjs?v=614');
const loadFloor=()=>import('./sofa-floor.mjs?v=614');

export function mountSofaStudio({host,core,lang,t,icon,guard,onExit,apply,cut,roomControl,draft}){
  const l=sofaLabels(lang),motion=createSofaMotion(document);
  const partLabel=key=>key.startsWith('contour')?l(key):t(key);
  const build=d=>{
    const model=buildSofa(core,partLabel,d);
    model.kit=planFittings(d,model);
    return model;
  };
  const root=el('section','ss-root'),toast=el('span','ss-toast');
  toast.setAttribute('role','status');toast.hidden=true;
  root.setAttribute('aria-label',l('studio'));root.dir=lang==='ar'?'rtl':'ltr';
  host.append(root,toast);motion.bind(root);
  const browse={family:null,region:'all',query:''};
  let alive=true,screen='shapes',scroll=0,rendered=false,overlay=null,cleanup=null,job=0,timer;
  let design=draft??null,data=null,editor=null,reveals=null,focusCard=null;
  let turntable=null;
  let unit=0,step=0,groupPick=false,selected=null,metric='mm',room=true,night=false,raw=false,explode=false,plan=false;
  let inspect=false,live=null,frame=0,machines={},stock,roll={rollWidth:1400,seamAllowance:15},collapsed=false;
  const history=[],future=[],cardState=new Map(),valid=()=>alive&&guard();
  const button=createButtons(icon,l,valid);
  function message(text){
    clearTimeout(timer);toast.textContent=text;toast.hidden=false;timer=setTimeout(()=>toast.hidden=true,3800);
  }
  let leaving=null,stopScroll=null;
  function clearOverlay(animate=false){
    if(leaving)motion.stop(leaving);
    if(!overlay)return;
    job++;
    const pane=overlay,dispose=cleanup;
    overlay=cleanup=null;
    pane.inert=true;root.inert=false;
    if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
    const finish=()=>{dispose?.();pane.remove();leaving=null;};
    if(animate===true&&alive&&motion.enabled()){
      leaving=pane;motion.leave(pane,finish);
    }else finish();
  }
  let lastFocus;
  function layer(){
    clearOverlay();lastFocus=document.activeElement;root.inert=true;
    overlay=el('section','ss-overlay');overlay.dir=root.dir;host.append(overlay);
    overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
    overlay.tabIndex=-1;overlay.focus({preventScroll:true});overlay.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!e.defaultPrevented&&overlay===e.currentTarget){
        e.stopPropagation();e.preventDefault();back();
      }
    });
    motion.sheet(overlay);return overlay;
  }
  function stop(){
    stopScroll?.();stopScroll=null;turntable?.stop();clearOverlay();job++;cancelAnimationFrame(frame);frame=0;live?.destroy();live=null;
    editor?.stopTray?.();editor=null;reveals?.destroy();reveals=null;motion.stopAll();root.replaceChildren();toast.hidden=true;
  }
  function destroy(){
    if(!alive)return;alive=false;stop();clearTimeout(timer);motion.destroy();host.replaceChildren();
  }
  function back(){
    if(overlay){clearOverlay(true);return true;}
    if(turntable){turntable.stop();return true;}
    if(collapsed){collapse(false);return true;}
    if(screen==='editor'){browse.family?gallery():shapes();return true;}
    if(screen==='gallery'){shapes();return true;}
    onExit();return true;
  }
  function bar(title){
    const header=el('div','ss-bar'),h=el('strong','',title);
    const b=button('back','browseBack',back,l('back'),'ss-icon');
    header.append(b,h);return header;
  }
  const iconBtn=(id,icon,run,title=l(id))=>button(id,icon,run,title,'ss-icon');
  function swatches(chosen,items,set){
    const row=el('div','ss-swatches');row.dir='ltr';
    for(const color of items){
      const b=button('tint',null,()=>{choose(color);set(color);},color,'ss-icon ss-swatch');
      b.style.setProperty('--tint',color);b.dataset.color=color;row.append(b);
    }
    function choose(color){for(const b of row.children)pressed(b,b.dataset.color===color);}
    choose(chosen);return row;
  }
  function fileButton(){
    const input=el('input');input.type='file';input.accept='.json,application/json';
    const open=iconBtn('open','files',()=>input.click());
    input.onchange=async()=>{
      const file=input.files?.[0];if(!file)return;
      const token=job;
      try{
        if(file.size>80000)throw Error();
        const d=JSON.parse(await file.text());
        if(valid()&&token===job)edit(d);
      }catch{message(l('invalid'));}
    };
    return open;
  }
  function shapes(){
    stop();screen=root.dataset.screen='shapes';
    const header=bar(l('studio'));
    if(design)header.append(button('resume','drawFace',()=>edit(design),l('resume'),'ss-primary'));
    header.append(fileButton());
    const list=shapeCards({root,header,l,lang,button,icon,motion,previous:browse.family,choose:family=>{
      Object.assign(browse,{family,region:'all',query:''});scroll=0;focusCard=null;gallery();
    }});
    stopScroll=scrollProgressButton(list,lang,motion);
    loadLive().catch(()=>{});
  }
  function gallery(){
    stop();screen='gallery';root.dataset.screen=screen;
    const header=bar(l('studio')),filters=el('div','ss-filters'),grid=el('div','ss-grid'),list=el('div','ss-list');
    if(design)header.append(button('resume','drawFace',()=>edit(design),l('resume'),'ss-primary'));
    header.append(fileButton());
    const title=el('div','ss-title'),count=el('b');
    filters.classList.add('ss-gallery-filters');
    const catalog=galleryControls({filters,count,l,lang,button,state:browse,change:()=>{
      scroll=0;focusCard=null;draw();
    }});
    title.append(button('shapes','layouts',shapes,l('shape')),count);
    list.append(title,grid,catalog.empty);root.append(header,filters,list);
    reveals=createWardrobeReveals(list,{offsetHeight:0},motion);
    function card(m){
      if(!cardState.has(m.id))cardState.set(m.id,{d:startSofa(m.id),flat:false});
      const s=cardState.get(m.id),model=build(s.d);
      const article=el('article','ss-card'),art=el('div','ss-art'),copy=el('div','ss-copy'),row=el('div','ss-row');
      article.dataset.sofaModelId=m.id;
      const photo=el('img');photo.alt=titleOf(m);photo.src=cardUrl(m.id);photo.width=800;photo.height=560;
      photo.decoding='async';photo.loading=grid.childElementCount<3?'eager':'lazy';photo.draggable=false;
      photo.onerror=()=>{s.flat=true;refresh();};
      const toggle=button('plan',null,()=>{turntable?.stop();s.flat=!s.flat;refresh();},'2D','ss-toggle');
      const rotate=button('rotate','photoRotate',()=>spin(),l('rotate'),'ss-spin');
      let start=null;
      art.onpointerdown=e=>{if(e.target===photo)start=[e.clientX,e.clientY];};
      art.onpointermove=e=>{
        if(!start||turntable?.art===art)return;
        const dx=e.clientX-start[0],dy=e.clientY-start[1];
        if(Math.abs(dy)>10){start=null;return;}
        if(Math.abs(dx)>22){start=null;spin(Math.sign(dx)*32);}
      };
      art.onpointercancel=art.onpointerup=()=>start=null;
      async function spin(degrees=24){
        if(!valid()||s.flat)return;
        if(turntable?.art===art){turntable.stop();return;}
        turntable?.stop();
        const canvas=el('div','ss-card-live');let view;
        const turn=turntable={art,stop(){
          view?.destroy();canvas.remove();turntable=null;rotate.replaceChildren(symbol(icon,'photoRotate'),el('span','',l('rotate')));
          rotate.removeAttribute('aria-busy');rotate.setAttribute('aria-label',l('rotate'));rotate.title=l('rotate');pressed(rotate,false);
        },update:()=>view?.update(build(s.d).parts,{room:false,modelId:m.id,color:s.d.color,fabric:s.d.fabric})};
        rotate.setAttribute('aria-busy','true');rotate.lastChild.textContent=l('loading');art.insertBefore(canvas,code);
        try{
          const {mountSofaLive}=await loadLive();
          if(!valid()||turntable!==turn)return;
          view=mountSofaLive({host:canvas,core,lang,onStatus:state=>{
            if(turntable!==turn)return;
            if(state==='error'){turn.stop();message(l('unavailable'));return;}
            if(state==='ready'){
              rotate.removeAttribute('aria-busy');pressed(rotate,true);
              rotate.setAttribute('aria-label',l('close'));rotate.title=l('close');
              rotate.replaceChildren(symbol(icon,'close'),el('span','','3D'));
            }
          }});
          if(await turn.update()&&motion.enabled()&&turntable===turn)view.turn(degrees);
        }catch{if(turntable===turn){turn.stop();message(l('unavailable'));}}
      }
      const code=el('b','ss-code',m.code);code.dir='ltr';
      function refresh(){
        const artNode=s.flat?sofaPlan(model,s.d,null):photo;
        art.replaceChildren(artNode,code,toggle);if(!s.flat)art.append(rotate);
        if(!s.flat&&s.d.color!==palette[m.hue])tintPreview(art,photo,m,s.d.color);
        toggle.firstChild.textContent=s.flat?'3D':'2D';toggle.title=toggle.firstChild.textContent;
        toggle.setAttribute('aria-label',toggle.title);pressed(toggle,s.flat);
      }
      refresh();
      const label=el('div','ss-label'),name=el('strong','',titleOf(m));name.dir='ltr';
      label.append(name,el('small','',l(m.region)+' · '+l(m.family)));
      const dims=el('span','ss-dims',dimensions(model.bounds));dims.dir='ltr';
      row.append(label,dims);
      const foot=el('div','ss-row ss-choose');
      const enter=button('design','drawFace',()=>{
        scroll=list.scrollTop;focusCard=m.id;edit(clone(s.d));
      },l('design'),'ss-primary');
      enter.setAttribute('aria-label',l('design')+' '+m.name);
      const colors=swatches(s.d.color,(m.id==='elegant'?[palette[m.hue],...palette.slice(0,4)]:palette.slice(0,5)),color=>{
        s.d.color=color;
        if(turntable?.art===art)turntable.update();
        if(s.flat)refresh();
        else tintPreview(art,photo,m,color);
      });
      foot.append(colors,enter);copy.append(row,foot);article.append(art,copy);grid.append(article);
      if(!s.flat&&s.d.color!==palette[m.hue])tintPreview(art,photo,m,s.d.color);
    }
    function draw(){
      turntable?.stop();
      grid.replaceChildren();catalog.results().forEach(card);
      list.scrollTop=scroll;reveals.replace([...grid.querySelectorAll('.ss-copy')]);
      const active=filters.querySelector('[aria-pressed=true]');
      if(active)motion.mark(active);
      motion.play(grid,{opacity:[.45,1]},{duration:265,resume:true});
    }
    draw();stopScroll=scrollProgressButton(list,lang,motion);motion.enter(header);motion.revealIcons(filters);
    if(focusCard)grid.querySelector('[data-sofa-model-id="'+focusCard+'"] [data-sofa-action=design]')?.focus({preventScroll:true});
    else header.firstChild.focus({preventScroll:true});
    loadLive().catch(()=>{});
  }

  function edit(next){
    const model=build(next);
    stop();screen='editor';root.dataset.screen=screen;design=clone(next);data=model;unit=step=0;
    selected=null;groupPick=false;collapsed=raw=inspect=explode=plan=false;history.length=future.length=0;
    const stage=el('div','ss-stage'),view=el('div','ss-live'),paper=el('div','ss-paper'),cover=el('img','ss-poster');
    cover.src=cardUrl(design.id);cover.alt='';paper.hidden=true;
    const header=bar(nameOf(data.model)),tools=el('div','ss-tools'),dock=el('div','ss-dock'),status=el('div','ss-status',l('loading'));
    status.setAttribute('role','status');
    const planBtn=button('plan',null,()=>{plan=!plan;drawPreview();},'2D','ss-icon');
    const roomBtn=iconBtn('room','room',()=>{room=!room;drawPreview();});
    const nightBtn=iconBtn('night','night',()=>{room=true;night=!night;drawPreview();});
    const fullBtn=iconBtn('full','fullscreen',()=>collapse(!collapsed));
    const shot=iconBtn('photo','photoTrace',()=>capture('photo'));
    header.append(shot,fullBtn);
    const explodeBtn=iconBtn('explode','explode',()=>{raw=false;explode=!explode;drawPreview();});
    const home=iconBtn('home','fit',()=>live?.home());
    tools.append(planBtn,home,explodeBtn,roomBtn,nightBtn);tools.setAttribute('role','group');
    const badge=el('div','ss-badge');
    const show=iconBtn('show','show',()=>collapse(false));
    show.hidden=true;stage.append(view,paper,cover,header,tools,status,badge,show);
    const tabs=el('div','ss-tabs'),controls=el('div','ss-controls'),footer=el('div','ss-footer'),units=el('div','ss-units');
    const undo=iconBtn('undo','undo',()=>travel(history,future)),redo=iconBtn('redo','redo',()=>travel(future,history));
    const forward=button('next','next',()=>step===5?factory():toStep(step+1),l('next'),'ss-primary ss-forward');
    const prev=iconBtn('back','browseBack',()=>step?toStep(step-1):back());
    for(const [i,key] of steps.entries()){
      const b=button(key,glyphs[i],()=>toStep(i),l(key),'ss-tab');tabs.append(b);
    }
    footer.append(iconBtn('hide','hide',()=>collapse(true)),prev,undo,redo,forward);
    dock.append(units,tabs,controls,footer);root.append(stage,dock);stopScroll=scrollProgressButton(controls,lang,motion);
    editor={view,stage,paper,status,cover,tools,header,tabs,units,controls,dock,undo,redo,forward,badge,
      planBtn,roomBtn,nightBtn,fullBtn,show,explodeBtn,home,shot};
    editor.stopTray=mountSofaTray({root,stage,dock,tabs,units,lang,motion});
    rendered=false;toStep(0);drawPreview();motion.enter(header);motion.enter(dock);motion.revealIcons(tools);
    header.firstChild.focus({preventScroll:true});
    const token=job;
    loadLive().then(({mountSofaLive})=>{
      if(!valid()||!editor||editor.view!==view)return;
      live=mountSofaLive({host:view,core,lang,onSelect:id=>{if(valid()&&!overlay)pick(id);},onStatus:s=>{
        if(!editor||editor.view!==view)return;
        rendered=s==='ready';status.hidden=plan||rendered;cover.hidden=plan||rendered;
        status.textContent=l(s==='error'?'unavailable':'loading');shot.disabled=plan||!rendered;
        if(s==='error'){status.onclick=()=>drawPreview();}
      }});
      drawPreview();
    }).catch(()=>{if(alive&&job===token)status.textContent=l('unavailable');});
  }
  function collapse(on){
    if(!editor)return;
    collapsed=on;root.classList.toggle('ss-full',on);editor.dock.hidden=on;editor.show.hidden=!on;
    editor.tools.hidden=on;editor.header.hidden=on;editor.badge.hidden=on;
    motion.reveal(on?[editor.show]:[editor.dock,editor.header,editor.tools]);
    (on?editor.show:editor.fullBtn).focus({preventScroll:true});
  }
  function options(){
    return {room,night,raw,explode,fittings:data.kit,seeThrough:inspect&&!!data.kit.rows.some(r=>r.shown),modelId:design.id,color:design.color,pillowColor:design.pillowColor,fabric:design.fabric,
      selectedIds:selected?.includes('-hardware-DR76-')?data.parts.filter(p=>p.id.startsWith('unit-'+unit+'-hardware-DR76-')).map(p=>p.id):
        selected?[selected]:groupPick?data.parts.filter(p=>p.furnitureUnit.id===data.units[unit].id).map(p=>p.id):[]};
  }
  function drawPreview(){
    if(!editor)return;
    const e=editor;
    pressed(e.planBtn,plan);e.planBtn.firstChild.textContent=plan?'3D':'2D';
    e.planBtn.setAttribute('aria-label',e.planBtn.firstChild.textContent);
    e.paper.hidden=!plan;e.status.hidden=plan||rendered;e.cover.hidden=plan||rendered;
    for(const b of [e.roomBtn,e.nightBtn,e.home,e.explodeBtn])b.hidden=plan;
    pressed(e.roomBtn,room);pressed(e.explodeBtn,explode);pressed(e.nightBtn,night&&room);
    e.nightBtn.replaceChildren(symbol(icon,night&&room?'day':'night'));
    e.nightBtn.title=l(night&&room?'day':'night');e.nightBtn.setAttribute('aria-label',e.nightBtn.title);
    e.shot.disabled=plan||!rendered;
    e.undo.disabled=!history.length;e.redo.disabled=!future.length;
    const target=data.parts.find(p=>p.id===selected);
    if(!target)selected=null;
    if(groupPick)e.badge.replaceChildren(button('clear','close',()=>pick(null),l('unit')+' '+(unit+1)));
    else if(target)e.badge.replaceChildren(button('clear','close',()=>pick(null),selected.includes('-hardware-DR76-')?'DR-76 × 2':visibleName(target,l)));
    else e.badge.replaceChildren(el('span','',plan?dimensions(data.bounds,'cm'):l('hint')));
    if(step===1&&e.controls.querySelector('.ss-map'))e.controls.querySelector('.ss-map').replaceChildren(sofaPlan(data,design,unit,'cm',chooseUnit));
    if(plan)e.paper.replaceChildren(sofaPlan(data,design,unit,'cm',chooseUnit));
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{frame=0;if(valid()&&live&&!plan)live.update(data.parts,options());});
  }
  function pick(id){
    if(id?.includes('-hardware-emaks-')){
      const p=data.parts.find(p=>p.id===id);
      if(p){unit=data.units.findIndex(u=>u.id===p.furnitureUnit.id);toStep(4);focusPlate(p.furnitureUnit.id+'-hardware-emaks-plate-'+id.split('-').at(-1));return;}
    }
    const center=id?.match(/^unit-(\d+)-hardware-DR76-/);
    if(center)id='fit-'+center[1]+'-363';
    if(id?.startsWith('fit-')){
      const [owner,product]=id.slice(4).split('-').map(Number);
      const row=data.kit.rows.find(r=>r.unit===owner+1&&r.id===product&&r.shown);
      if(row){unit=row.unit-1;selected=null;groupPick=false;panel(true);openFittings(product);return;}
    }
    const p=data.parts.find(part=>part.id===id);
    groupPick=false;selected=p?.id??null;
    if(p)unit=data.units.findIndex(u=>u.id===p.furnitureUnit.id);
    live?.select(selected?[selected]:[]);
    panel(true);drawPreview();
  }
  function openPlate(plate,s,label){
    const pane=layer(),title=label('holes')+' · '+s.name;
    pane.setAttribute('aria-label',title);pane.classList.add('ss-plate');
    pane.append(bar(title));
    cleanup=showPlate({host:pane,plate,s,l:label,core});
  }
  async function focusPlate(id){
    if(!live)return;
    selected=null;groupPick=false;plan=false;
    drawPreview();
    const viewer=live,model=data;
    if(await viewer.update(model.parts,options())&&valid()&&viewer===live&&model===data&&!plan&&step===4){
      viewer.focusFitting(id);
    }
  }
  function chooseUnit(i){
    unit=i;groupPick=true;selected=null;panel();drawPreview();motion.reveal([...editor.controls.children]);
    live?.select(data.parts.filter(p=>p.furnitureUnit.id===data.units[i].id).map(p=>p.id));
  }
  function travel(from,to){
    if(!from.length)return;
    to.push(design);design=from.pop();data=build(design);selected=null;panel(true);drawPreview();
  }
  function change(fn,{coalesce=false,refresh=true}={}){
    try{
      const next=clone(design);fn(next,next.units[unit]);
      if(JSON.stringify(design)===JSON.stringify(next))return true;
      const removed=next.fittings?.[unit]?.[363]&&!supportsCenterFeet(next,unit);
      if(removed)delete next.fittings[unit][363];
      const nextModel=build(next);
      if(removed)message(fittingText(lang,'reset'));
      if(!coalesce){history.push(design);if(history.length>50)history.shift();}
      future.length=0;design=next;data=nextModel;
      drawPreview();if(refresh)panel(true);return true;
    }catch{message(l('invalid'));return false;}
  }
  function toStep(n){
    step=n;
    if(n!==4&&(raw||inspect)){inspect=raw=false;drawPreview();}
    const {tabs,forward,controls}=editor;
    [...tabs.children].forEach((b,i)=>pressed(b,n===i));
    forward.lastChild.textContent=n===5?l('floor'):l('next')+' · '+l(steps[n+1]);
    forward.setAttribute('aria-label',forward.lastChild.textContent);forward.title=forward.lastChild.textContent;
    motion.mark(tabs.children[n]);panel();motion.reveal([...controls.children]);motion.feedback(tabs.children[n].firstChild);
    if(n===5)loadFloor().catch(()=>{});
  }

  function tintPreview(art,photo,m,color){
    let mask=art.querySelector('.ss-tint');
    if(color===palette[m.hue]){mask?.remove();return;}
    if(!mask){
      mask=el('div','ss-tint');
      const url='url("'+cardUrl(m.id+'-mask')+'")';
      mask.style.maskImage=mask.style.webkitMaskImage=url;
      photo.after(mask);
    }
    mask.style.backgroundColor=color;
  }
  function panel(keep=false){
    const {controls:c,units:selector}=editor;
    const y=keep?c.scrollTop:0;
    const focused=c.contains(document.activeElement)?document.activeElement:null;
    const marker=focused?.dataset?.sofaAction;
    selector.replaceChildren();selector.hidden=data.units.length<2;
    for(const [i,u] of data.units.entries()){
      const b=button('unit','sofa',()=>chooseUnit(i),(i+1)+' · '+measure(u.width,'cm'));
      b.dataset.unit=i;selector.append(pressed(b,i===unit));
    }
    const u=design.units[unit],contour=data.model.contour,isArc=contour||design.id==='curved',limits=ranges(design,unit);
    const estimate=el('div','ss-note');
    function estimateRoll(){
      const groups=new Map();let incomplete=false;
      for(const p of data.parts)if(p.finish==='foam'){
        if(!['panel','rounded'].includes(p.type)||p.profile){incomplete=true;continue;}
        const k=p.faceColors?.top;
        if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p);
      }
      const lengths=Array.from(groups.values(),items=>estimateCushionFabric(items,roll).rollLength);
      estimate.replaceChildren();
      if(lengths.includes(null))estimate.append(el('div','ss-warning',l('rollError')));
      else if(lengths.length)estimate.append(el('strong','',l('clothLength')+' · '+isolate((lengths.reduce((a,b)=>a+b,0)/1000).toFixed(2)+' m')));
      if(incomplete)estimate.append(el('div','ss-warning',l('pattern')));
    }
    const warning=el('div','ss-warning'),info=el('span','ss-dims'),summary=el('div','ss-row ss-summary');
    function stats(){
      const s=design.units[unit];
      info.textContent=isolate(dimensions(s,metric))+'  ·  '+l('seatHeight')+' '+isolate(measure(data.units[unit].seatHeight,metric));
      warning.hidden=isArc||(s.width-2*s.arm-(s.seats-1)*s.cushionGap)/s.seats>=450;
      warning.textContent=l('narrow');
      [...selector.children].forEach((b,i)=>b.lastChild.textContent=(i+1)+' · '+measure(design.units[i].width,'cm'));
    }
    c.replaceChildren();stats();
    summary.append(info,button('metric',null,()=>{metric=metric==='mm'?'cm':'mm';panel(true);},metric.toUpperCase()));
    if(step!==5)c.append(summary,warning);
    const group=(name,...buttons)=>{
      const section=el('div','ss-group'),row=el('div','ss-options');
      if(name)section.append(el('strong','',l(name)));
      row.append(...buttons);section.append(row);c.append(section);return row;
    };
    const field=(key,custom=null)=>{
      const [min,max]=custom?.bounds??limits[key];
      const count=['pillows','seats','channels'].includes(key),factor=!count&&metric==='cm'?10:1;
      const fallback=key==='backCushionHeight'?'backHeight':key;
      const val=()=>custom?custom.read():design.units[unit][key];
      const box=el('div','ss-field'),row=el('div','ss-row'),slider=el('input'),input=el('input');
      const text=l(fallback)+(count?'':' · '+metric);
      box.dataset.sofaField=key;
      row.append(el('strong','',text));
      input.type='number';slider.type='range';input.inputMode=factor===10?'decimal':'numeric';
      slider.dir='ltr';
      for(const ctrl of [slider,input]){
        ctrl.setAttribute('aria-label',text);ctrl.min=min/factor;ctrl.max=max/factor;ctrl.step=1/factor;
      }
      let started=false;
      const sync=()=>{
        slider.value=input.value=String(val()/factor);dec.disabled=val()<=min;inc.disabled=val()>=max;stats();
      };
      function set(n,finish=true){
        if(!valid())return;
        n=Math.max(min,Math.min(max,Math.round(n)));
        if(Number.isFinite(n)&&n!==val()){
          const ok=custom?.save?custom.save(n):change(d=>adjustSofa(d,unit,key,n),{coalesce:started,refresh:false});
          if(ok)started=true;
        }
        sync();
        if(finish){
          started=false;
          if(['seats','depth','arm','stock','backFoam','seatFoam','seatHeight','cushionGap','width'].includes(key))panel(true);
        }
      }
      const by=count?1:5;
      const dec=iconBtn(key+'-minus','zoomOut',()=>set(val()-by),'− '+text);
      const inc=iconBtn(key+'-plus','zoomIn',()=>set(val()+by),'+ '+text);
      input.onchange=()=>set(input.value===''?val():Number(input.value)*factor);
      input.onkeydown=e=>{if(e.key==='Enter')input.blur();};
      slider.oninput=()=>set(slider.valueAsNumber*factor,false);
      slider.onchange=()=>set(slider.valueAsNumber*factor);
      const values=el('div','ss-stepper');values.dir='ltr';values.append(dec,input,inc);row.append(values);
      box.append(row,slider);c.append(box);sync();
    };
    if(step===0){
      if(design.id==='elegant')c.append(el('div','ss-note',l('refDims')));
      field('width');field('depth');if(!isArc){field('seatDepth');field('arm');}
      let available=u.width;
      field('available',{bounds:[450,5500],read:()=>available,save:n=>{available=n;return true;}});
      c.append(button('fit','fit',()=>change((d,s)=>{
        if(isArc||s.seats>3){
          if(available<limits.width[0])throw Error();
          adjustSofa(d,unit,'width',available);return;
        }
        const rec=core.suggestSeatingDimensions(s.seats===1?'bergere':'sofaAssembly',s,{availableWidth:available,seats:s.seats});
        Object.assign(s,rec,{footHeight:Math.min(200,Math.max(limits.footHeight[0],rec.footHeight))});
      }),l('fit'),'ss-wide'));
    }else if(step===1){
      const diagram=el('div','ss-map');
      diagram.append(sofaPlan(data,design,unit,'cm',chooseUnit));c.append(diagram);
      if(design.id==='elegant')group('seatingPlan',...['salon','reverse','parallel'].map(key=>
        pressed(button(key,'layouts',()=>change(d=>d.layout=key)),design.layout===key)));
      if(data.units.length>1)field('gap',{bounds:[0,2000],read:()=>design.gap,save:n=>change(d=>d.gap=n,{refresh:false})});
      if(contour){
        if(limits.channels)field('channels');
        else if(design.id!=='elegant')c.append(el('div','ss-note',l('continuous')));
        field('curve');field('wrap');
      }
      if(!isArc){field('seats');field('cushionGap');}
      field('pillows');
    }else if(step===2){
      const types=fabrics.map(key=>{
        const b=button(key,null,()=>change(d=>d.fabric=key));
        const img=el('img');img.alt='';img.src=new URL('../../mark-designer/web/fabric-library/'+key+'-dye.jpg',import.meta.url).href;
        b.prepend(img);return pressed(b,key===design.fabric);
      });
      group('fabric',...types).classList.add('ss-fabrics');
      const swatchGroup=(key,color,fn)=>{
        const input=el('input');input.type='color';input.value=color;input.setAttribute('aria-label',l('custom')+' · '+l(key));
        input.onchange=()=>change(d=>fn(d,input.value));
        group(key,swatches(color,palette,v=>change(d=>fn(d,v))),input).classList.add('ss-color-row');
      };
      const part=data.parts.find(p=>p.id===selected);
      if(part&&isCloth(part))swatchGroup('selected',part.faceColors.top,(d,color)=>d.accents[selected]=color);
      if(data.units.length>1)swatchGroup('oneTone',design.tones?.[unit]??design.color,(d,color)=>{
        (d.tones??={})[unit]=color;
        for(const p of data.parts)if(p.furnitureUnit.id===data.units[unit].id&&!/pillow|throw/i.test(p.id))delete d.accents[p.id];
      });
      swatchGroup('body',design.color,(d,color)=>{
        d.color=color;delete d.tones;
        for(const id of Object.keys(d.accents))if(!/pillow|throw/i.test(id))delete d.accents[id];
      });
      swatchGroup('accent',design.pillowColor,(d,color)=>{
        d.pillowColor=color;for(const id of Object.keys(d.accents))if(/pillow|throw/i.test(id))delete d.accents[id];
      });
    }else if(step===3){
      if(contour){
        group('',pressed(button('support-view','sofaFrame',()=>{
          raw=!raw;inspect=explode=plan=groupPick=false;selected=null;drawPreview();panel(true);
        },l(raw?'upholsteredView':'supportView')),raw));
        mountComfort({c,design,data,unit,lang,change:fn=>{
          const next=clone(design);fn(next);
          const show=comfortFor(design,unit).band.id!==comfortFor(next,unit).band.id;
          const previous={raw,plan,inspect,explode,selected,groupPick};
          if(show){raw=true;inspect=explode=plan=groupPick=false;selected=null;}
          if(!change(fn)&&show)({raw,plan,inspect,explode,selected,groupPick}=previous);
        },button,motion});
      }
      field('seatFoam');field(isArc?'backHeight':'backCushionHeight');
      if(isArc)field('seatHeight');else{field('backFoam');field('armRise');field('footHeight');}
    }else if(step===4){
      const count=Object.values(design.fittings?.[unit]||{}).reduce((a,b)=>a+b,0);
      group('',button('fittings','sofaFrame',openFittings,fittingText(lang,'title')+' · Doctor Sofa'+(count?' · '+count:''),'ss-primary'));
      const shown=data.kit.rows.some(r=>r.shown);
      if(shown)group('',pressed(button('inspect-kit','sofaFrame',()=>{
        inspect=!inspect;plan=explode=raw=groupPick=false;selected=null;drawPreview();panel(true);
      },viewLabel(lang,'inspect')),inspect));
      group('',pressed(button('raw','sofaFrame',()=>{raw=!raw;inspect=explode=false;plan=false;selected=null;drawPreview();panel(true);}),raw),
        pressed(button('explode','explode',()=>{explode=!explode;raw=false;plan=false;drawPreview();panel(true);}),explode));
      if(contour)mountLegCards({c,design,data,unit,lang,button,open:openPlate,focus:focusPlate,change:fn=>{
        const prior=[plan,selected,groupPick];plan=false;selected=null;groupPick=false;
        if(!change(fn))[plan,selected,groupPick]=prior;
        else if(prior.some(Boolean)){drawPreview();panel(true);}
        if(!design.mounts?.[unit]&&live)live.home();
      }});
      if(contour)mountSupplies({c,design,unit,lang,change,button,motion});
      if(contour&&design.id!=='elegant')group('metal',...Object.entries(alloys).map(([id,tint])=>{
        const b=button(id,null,()=>change((d,s)=>s.metal=id),l(id));
        const dot=el('i');dot.style.background=tint;b.prepend(dot);return pressed(b,id===u.metal);
      }));
      else group('timber',...timbers.map((id,i)=>{
        const b=button(id,null,()=>change(d=>d.finish=id),l(['oak','walnut','american'][i]));
        const dot=el('i');dot.style.background=['#ba9365','#7a5136','#523529'][i];b.prepend(dot);return pressed(b,id===design.finish);
      }));
      if(!isArc){
        group('',...['plywood','webbing'].map((key,i)=>pressed(button(key,i?'sofaFrame':'panel',()=>change((d,s)=>s.seatSupport=key)),u.seatSupport===key)));
        for(const key of ['stock','rail','opening'])field(key);
        if(u.seatSupport==='plywood')field('deckThickness');
      }
    }else{
      const line=planSofaLine(data.parts),label=el('div','ss-summary ss-row');
      label.append(el('strong','',dimensions(data.bounds,'cm')),el('span','',line.count+' '+l('parts')));c.append(label);
      const ar=roomControl(()=>data.parts,toast,()=>alive&&screen==='editor'&&!overlay);
      ar.classList.add('ss-btn');ar.addEventListener('click',()=>{toast.hidden=false;toast.textContent='';});
      group('',button('report','details',()=>capture('report')),button('photo','photoTrace',()=>capture('photo')),
        button('video','video',()=>capture('video')),ar,button('save','save',()=>downloadDesign()),button('apply','handoff',()=>{try{apply(data.parts,nameOf(data.model));}catch{message(t('tooLarge'));}}));
      group('',button('process','details',openProcess,processTitle(lang),'ss-primary'));
      group('floor',button('floor','floor',factory),button('archive','download',archive),
        ...(line.stations.some(s=>s.id==='cut')?[button('cut','sofaFrame',()=>cut(data.parts))]:[]));
      for(const key of ['rollWidth','seamAllowance'])field(key,{bounds:key==='rollWidth'?[600,4000]:[0,100],read:()=>roll[key],save:n=>{roll[key]=n;estimateRoll();return true;}});
      estimateRoll();c.append(estimate,el('p','ss-note',l('review')));
    }
    c.scrollTop=y;
    if(marker){
      const next=[...c.querySelectorAll('button')].find(b=>b.dataset.sofaAction===marker&&(!focused.dataset.color||b.dataset.color===focused.dataset.color));
      next?.focus({preventScroll:true});
    }
  }


  function saveBlob(blob,name){
    if(!valid())return;
    const a=el('a'),url=URL.createObjectURL(blob);
    a.href=url;a.download=name;host.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function downloadDesign(){
    saveBlob(new Blob([JSON.stringify(design,null,2)],{type:'application/json'}),data.model.code+'.sofa.json');
  }
  async function archive(b){
    const token=job;
    b.disabled=true;b.lastChild.textContent=l('loading');
    try{
      const state=processProgress(host,design);
      const route=data.units.flatMap((u,i)=>sofaProcess(design,data,i,lang).map((s,k)=>[
        i+1,k+1,s.id,s.title,s.description,s.tip,state[i].done.has(s.id)?'reviewed':'pending',s.source?.[1]
      ]));
      const snapshot={parts:data.parts,core,lang,name:nameOf(data.model),design,machines,fabric:{...roll},stock,route};
      const {exportSofaLine}=await import('./sofa-line.mjs?v=614');
      const blob=await exportSofaLine(snapshot);
      if(token===job&&valid())saveBlob(blob,snapshot.design.id+'-atelier.zip');
    }catch{if(token===job)message(l('invalid'));}
    finally{b.disabled=false;b.lastChild.textContent=l('archive');}
  }
  function openProcess(){
    const pane=layer(),header=bar(processTitle(lang));
    cleanup=mountSofaProcess({pane,header,design,data,index:unit,lang,motion,button});
  }
  function openFittings(product){
    const pane=layer(),header=bar(fittingText(lang,'title'));
    cleanup=mountFittings({design,index:unit,pane,header,motion,button,lang,core,build,initial:typeof product==='number'?product:null,save:choices=>{
      if(!valid()||overlay!==pane)return;
      const installed=choices[363]&&!design.fittings?.[unit]?.[363];
      const ok=change(d=>applyKit(d,unit,choices));
      if(!ok)return;
      const issue=data.kit.rows.find(r=>r.unit===unit+1&&r.shown<r.qty);
      if(issue)message(fitStatus(lang,issue));
      if(!data.kit.rows.some(r=>r.shown))inspect=false;
      if(installed){
        inspect=false;
        raw=true;explode=plan=false;groupPick=false;
        selected=data.parts.find(p=>p.id.startsWith('unit-'+unit+'-hardware-DR76-sleeve'))?.id??null;
        panel(true);drawPreview();
      }
      lastFocus=editor.controls.querySelector('[data-sofa-action=fittings]');
      back();
    }});
  }
  async function factory(){
    const layerHost=layer(),token=job;
    layerHost.setAttribute('aria-label',l('floor'));layerHost.append(bar(l('loading')));
    try{
      const {mountSofaFloor}=await loadFloor();
      if(!valid()||token!==job)return;
      layerHost.replaceChildren();
      const floor=mountSofaFloor({host:layerHost,lang,parts:data.parts,core,icon,onClose:()=>clearOverlay(true),
        onMachines:m=>machines=m,onStock:s=>stock=s,machines,stock,options:options()});
      cleanup=()=>floor.destroy();
    }catch{if(token===job){clearOverlay();message(l('unavailable'));}}
  }
  function report(image){
    const out=el('article','ss-report');
    out.append(el('h2','',nameOf(data.model)),el('p','',isolate(dimensions(data.bounds))+' · '+l(design.fabric)+' · '+isolate(design.color)));
    const visual=el('div','ss-pair');
    visual.append(image,sofaPlan(data,design,null));out.append(visual);
    for(const [i,u] of data.units.entries()){
      const s=design.units[i];
      const row=el('div','ss-report-row');
      row.append(el('strong','',l('unit')+' '+(i+1)+' · '+isolate(dimensions(u))),
        el('span','',l('seats')+' '+u.seats+' · '+l('pillows')+' '+s.pillows),
        el('span','',l('seatHeight')+' '+isolate(measure(u.seatHeight))),
        el('span','',l('seatFoam')+' '+isolate(measure(s.seatFoam))));
      if(data.model.contour){
        const {foam,band,overlay}=comfortFor(design,i),q=estimateComfort(design,i,data);
        row.append(el('bdi','',foam.label+' · ≈ '+q.volume.toFixed(1)+' L'));
        if(q.top)row.append(el('bdi','',overlay.label+' · ≈ '+q.top.toFixed(1)+' L'));
        if(q.count)row.append(el('bdi','',band.label+' · '+q.count+' · ≈ '+q.metres.toFixed(2)+' m'));
      }
      if(s.channels)row.append(el('span','',l('channels')+' '+s.channels));
      if(data.model.contour)row.append(
        el('span','',l('totalHeight')+' '+isolate(measure(s.seatHeight+s.backHeight))+(design.id==='elegant'?'': ' · '+l(s.metal))),
        el('span','',l('curve')+' '+isolate(measure(s.curve))+' · '+l('wrap')+' '+isolate(measure(s.wrap))));
      out.append(row);
    }
    if(design.id==='elegant')out.append(el('small','',l('refDims')));
    out.append(el('p','',l('parts')+' · '+planSofaLine(data.parts).count+' · '+l(data.model.contour?'plywood':['oak','walnut','american'][timbers.indexOf(design.finish)])),el('small','',l('review')));
    if(fittingRows(design).length)out.append(fittingReport(design,lang,data.kit));
    return out;
  }
  async function capture(kind){
    const pane=layer(),head=bar(l(kind)),body=el('div','ss-media'),status=el('span','',l('loading'));
    const token=job,abort=new AbortController();
    pane.setAttribute('aria-label',l(kind));pane.classList.add('ss-capture');
    pane.append(head,body);body.append(status);motion.bind(pane);motion.dismissible(pane,head,back);
    let url=null,endScroll;
    cleanup=()=>{endScroll?.();abort.abort();if(url)URL.revokeObjectURL(url);};
    const movie=kind==='video';
    try{
      if(!live||!await live.update(data.parts,options())||token!==job)throw Error();
      const blob=movie?await live.video({signal:abort.signal,onProgress:n=>status.textContent=l('loading')+' '+n+'%'}):await live.photo();
      if(token!==job||!valid())return;
      const fileName=data.model.code+(movie?(blob.type.includes('mp4')?'.mp4':'.webm'):'.png');
      const media=el(movie?'video':'img','ss-shot');
      if(movie){media.controls=true;media.playsInline=true;}else media.alt=data.model.name;
      media.src=url=URL.createObjectURL(blob);
      if(kind==='report'){
        body.replaceChildren(report(media));endScroll=scrollProgressButton(body,lang,motion);
        head.append(button('print','print',()=>window.print()));
      }else{
        body.replaceChildren(media);
        if(!movie)media.onclick=()=>body.classList.toggle('ss-magnify');
      }
      const file=new File([blob],fileName,{type:blob.type});
      if(navigator.canShare?.({files:[file]}))head.append(iconBtn('share','share',()=>navigator.share({files:[file],title:data.model.name}).catch(()=>{})));
      head.append(iconBtn('download','download',()=>saveBlob(blob,fileName)));
      if(kind!=='report')motion.enter(media,12);
      motion.revealIcons(head);
    }catch(e){
      if(job===token){clearOverlay();message(l(e?.message==='VIDEO_UNAVAILABLE'?'videoUnavailable':'unavailable'));}
    }
  }
  shapes();
  return {destroy,back,draft:()=>design&&clone(design)};
}
