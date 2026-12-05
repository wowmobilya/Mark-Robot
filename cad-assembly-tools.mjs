// Inspection anchors are local to their part so measurements follow its rigid pose.
import {mountJointAdhesive,adhesiveSummary} from './cad-joint-adhesive.mjs?v=524';
export function mountAssemblyTools({el,svg,btn,field,option,t,lang='en',geometry,part,pieces,project,preview,nav,
  pretty,scriptBase,render,selectPart,active,commit,poseCamera}) {
  const layer=svg('g',{'pointer-events':'none','data-assembly-annotations':''});
  const byId=new Map(pieces.map(piece=>[piece.source.id,piece]));
  const details=el('details','cad-face-paint'),tools=el('div','cad-view-controls');
  const points=[],result=el('output','cad-status');result.setAttribute('aria-live','polite');result.dir='auto';
  const current=field('assemblySelection',undefined,'select');
  for(const piece of pieces)current.input.append(option(piece.source.id,piece.source.name));
  current.input.value=part.id;current.input.onchange=()=>{if(!selectPart(current.input.value))current.input.value=part.id;};
  const view=field('workPlane',undefined,'select');
  for(const key of ['3D','XY','XZ','YZ'])view.input.append(option(key,key));
  view.input.onchange=()=>{
    const angles={'3D':[Math.PI/4,Math.PI/6],XY:[0,Math.PI/2],XZ:[0,0],YZ:[Math.PI/2,0]};
    poseCamera(...angles[view.input.value]);
  };
  let enabled=false;
  const measure=btn('measurePoints',()=>{
    if(!active())return;
    enabled=!enabled;measure.setAttribute('aria-pressed',String(enabled));
    if(enabled){details.open=true;result.textContent=points.length?describe():t('pickPointHelp');}
  });
  measure.setAttribute('aria-pressed','false');
  const vertexPart=field('anchorPart',undefined,'select'),vertex=field('anchorVertex',undefined,'select');
  for(const piece of pieces)vertexPart.input.append(option(piece.source.id,piece.source.name));
  vertexPart.input.value=part.id;
  function vertexOptions(){
    vertex.input.replaceChildren();
    const piece=byId.get(vertexPart.input.value);
    for(const [level,label] of [[0,'faceBottom'],[1,'faceTop']])piece.points.forEach((_,i)=>{
      vertex.input.append(option(level+','+i,t(label)+' · '+(i+1)));
      if(['panel','outline'].includes(piece.source.type))vertex.input.append(option(level+','+i+',mid',t(label)+' · '+t('edgeMidpoint')+' '+(i+1)));
    });
  }
  vertexPart.input.onchange=vertexOptions;vertexOptions();
  const add=btn('addAnchor',()=>{
    if(!active())return;
    const piece=byId.get(vertexPart.input.value),[level,index,kind]=vertex.input.value.split(',');
    const i=Number(index),a=piece.points[i],b=piece.points[(i+1)%piece.points.length];
    const xy=kind==='mid'?a.map((n,k)=>(n+b[k])/2):a;
    addPoint({partId:piece.source.id,local:[...xy,Number(level)*piece.depth]});
  });
  const anchors=el('details','cad-face-paint'),anchorFields=el('div','cad-view-controls');
  anchorFields.append(vertexPart.label,vertex.label,add);anchors.append(el('summary','cad-button',t('anchorVertex')),anchorFields);
  const world=end=>byId.get(end.partId).transform.point(end.local);
  function describe(){
    const coords=points.map(world),format=p=>p.map(n=>pretty(Math.abs(n)<1e-9?0:n)).join(', ');
    let message=coords.map((p,i)=>'AB'[i]+' ('+format(p)+') mm').join(' · ');
    if(coords.length===2){
      const delta=coords[1].map((n,i)=>n-coords[0][i]);
      message+=' · '+t('distance3d')+' '+pretty(Math.hypot(...delta))+' mm · ΔXYZ ('+format(delta)+') mm';
    }
    return message;
  }
  function addPoint(anchor){
    if(points.length===2)points.length=0;
    points.push(anchor);result.textContent=describe();sync();render();
  }
  function clear(){
    points.length=0;result.textContent='';sync();
  }
  function pick(faces,xy,radius){
    if(!active())return;
    const anchor=geometry.surfaceAnchor(faces,xy,radius);
    if(anchor)addPoint(anchor);
  }
  const reset=btn('clearAnchors',()=>{points.length=0;result.textContent=t('pickPointHelp');sync();render();});
  const mate=btn('mateAnchors',()=>{
    if(!active()||!pairOfParts())return;
    const [a,b]=points.map(world),moving=byId.get(points[0].partId).source,pose=geometry.partPose(moving);
    const next={...moving,pose:{...pose,origin:pose.origin.map((n,i)=>n+b[i]-a[i])}};
    commit({...project,parts:project.parts.map(p=>p.id===moving.id?next:p)},moving.id);
  });
  const fitting=field('jointType',undefined,'select');
  for(const key of ['minifix','zamak','dowel'])fitting.input.append(option(key,t(key)));
  const glueName={ar:'لصق فقط',en:'Glue bond',tr:'Tutkallı bağlantı',fr:'Assemblage collé',ru:'Клеевое соединение'}[lang]||'Glue bond';
  fitting.input.add(option('adhesive',glueName));
  const adhesiveHost=el('div'),adhesive=mountJointAdhesive(adhesiveHost,lang);
  const connect=btn('recordJoint',()=>{
    if(!active()||!pairOfParts())return;
    try{
      const glue=adhesive.read();
      if(fitting.input.value==='adhesive'&&!glue){
        const details=adhesiveHost.querySelector('details');details.open=true;details.querySelector('select').focus();return;
      }
      commit({...project,joints:[...(project.joints||[]),{type:fitting.input.value,ends:points.slice(),...(glue?{adhesive:glue}:{})}]});
    }catch(error){result.textContent=error.message;}
  });
  const pairOfParts=()=>points.length===2&&points[0].partId!==points[1].partId;
  function sync(){
    mate.disabled=connect.disabled=!pairOfParts()||points.some(end=>{const p=byId.get(end.partId);return p.depth!==(p.source.thickness??18);});
    reset.disabled=!points.length;
  }
  sync();
  const saved=el('ul','cad-muted');
  for(const [index,joint] of (project.joints||[]).entries()){
    const row=el('li'),caption=(joint.type==='adhesive'?glueName:t(joint.type))+' · '+joint.ends.map(e=>byId.get(e.partId).source.name).join(' ↔ ')+(joint.adhesive?' · '+adhesiveSummary(joint.adhesive,lang):'');
    const remove=btn('removeJoint',()=>{
      if(active())commit({...project,joints:project.joints.filter((_,i)=>i!==index)});
    });
    remove.setAttribute('aria-label',t('removeJoint')+' '+caption);row.append(document.createTextNode(caption+' '),remove);saved.append(row);
  }
  function paint(camera,span,isolatedId=null){
    if(!layer.parentNode)preview.append(layer);
    if(layer.childNodes.length)layer.replaceChildren();
    const ready=pieces.every(piece=>['panel','outline'].includes(piece.source.type)&&piece.source.thickness===piece.depth);
    exportStep.disabled=!ready;stepHint.hidden=ready;
    const draw=(ends,caption,color)=>{
      const screen=ends.map(end=>geometry.projectPoint(world(end),camera));
      if(screen.length===2)layer.append(svg('line',{x1:screen[0][0],y1:screen[0][1],x2:screen[1][0],y2:screen[1][1],stroke:color,'stroke-width':2,'vector-effect':'non-scaling-stroke'}));
      for(const [i,[x,y]] of screen.entries()){
        layer.append(svg('circle',{cx:x,cy:y,r:span*.005,fill:color,stroke:'white','stroke-width':1,'vector-effect':'non-scaling-stroke'}));
        const label=svg('text',{x:x+span*.008,y:y-span*.01,fill:color,stroke:'white','paint-order':'stroke','stroke-width':span*.004,'font-size':span*.02});
        label.textContent=caption||'AB'[i];if(!caption||i===0)layer.append(label);
      }
    };
    for(const joint of project.joints||[])if(!isolatedId||joint.ends.every(end=>end.partId===isolatedId))draw(joint.ends,joint.type==='adhesive'?glueName:t(joint.type),'#6f491d');
    const visiblePoints=isolatedId?points.filter(end=>end.partId===isolatedId):points;
    if(visiblePoints.length)draw(visiblePoints,'','#064e56');
  }
  const exportStep=btn('exportAssemblyStep',async()=>{
    if(!active()||exportStep.disabled)return;
    await import(new URL('mark-designer/web/step-browser.js?v=524',scriptBase));
    if(!active())return;
    const spec={name:project.name,parts:pieces.map(piece=>({
      id:piece.source.name,outline:piece.points,holes:piece.source.holes,origin:piece.pose.origin,plane:'xy',thickness:piece.depth,
      basis:[[1,0,0],[0,1,0],[0,0,1]].map(v=>piece.transform.vector(v))
    }))};
    const blob=new Blob([globalThis.MarkDesignerStep(spec)],{type:'application/step'});
    const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=(project.name.replace(/[\\/:*?"<>|]/g,'_')||'Mark CAD')+'.step';
    a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  const stepHint=el('small','cad-muted',t('stepPlanarOnly'));
  tools.append(current.label,view.label,measure,reset,mate,fitting.label,adhesiveHost,connect);
  details.append(el('summary','cad-button',t('assemblyInspection')),tools,el('p','cad-muted',t('pickPointHelp')),result,anchors,saved,exportStep,stepHint);
  nav.after(details);return {measuring:()=>enabled&&details.open,pick,paint,clear};
}
