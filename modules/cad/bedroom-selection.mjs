import {cornerClearance} from './bedroom-corner.mjs?v=586';
import {endSetback} from './bedroom-end-angle.mjs?v=538';

const ns='http://www.w3.org/2000/svg';
const names=[0,1,2,3].map(index=>'hotspot-wardrobe-selection-'+index);

export function baySelectionFace(spec,parts,index,wall){
  const run=wall==='return'?spec.returnWing:spec;
  const at=id=>parts.find(p=>p.id===id),left=at('upright-'+(index+1)),right=at('upright-'+(index+2)),base=at('base');
  if(!left||!right||!base||!run)return null;
  const start=left.pose.origin[0]+left.thickness,end=right.pose.origin[0],bottom=base.pose.origin[2]+base.thickness;
  const roof=spec.atticRoof;
  function height(x){
    if(!roof)return spec.height;
    if(roof.lowSide==='front')return roof.lowHeight;
    if(roof.lowSide==='back')return spec.height;
    const k=(x-18)/(spec.width-36);
    return roof.lowSide==='left'?roof.lowHeight+(spec.height-roof.lowHeight)*k:spec.height-(spec.height-roof.lowHeight)*k;
  }
  const depth=x=>spec.endAngle?endSetback(spec)*(spec.endAngle==='right'?1-x/spec.width:x/spec.width):0;
  const local=[[start,depth(start),bottom],[end,depth(end),bottom],[end,depth(end),height(end)-2],[start,depth(start),height(start)-2]];
  const cx=(spec.width+(spec.returnWing?cornerClearance+spec.depth:0))/2;
  const cy=(spec.depth-(spec.returnWing?cornerClearance+spec.returnWing.width:0))/2;
  const world=local.map(([x,y,z])=>{
    const wx=wall==='return'?spec.width+cornerClearance+y:x,wy=wall==='return'?-cornerClearance-x:y;
    return [(wx-cx)/1000,z/1000,(wy-cy)/1000];
  });
  return {local,world,normal:wall==='return'?'-1 0 0':'0 0 -1',key:wall+'-'+index};
}

function outline(){
  const polygon=document.createElementNS(ns,'polygon');
  polygon.setAttribute('class','cad-wardrobe-bay-guide');
  polygon.setAttribute('vector-effect','non-scaling-stroke');
  polygon.setAttribute('pointer-events','none');polygon.setAttribute('aria-hidden','true');
  return polygon;
}

export function drawSelectionElevation(svg,face){
  if(!face)return;
  const {cadLeft,cadBottom,cadScale}=svg.dataset,mark=outline();
  mark.dataset.wardrobeBayGuide=face.key;
  mark.setAttribute('points',face.local.map(([x,,z])=>[+cadLeft+x*cadScale,+cadBottom-z*cadScale].join(',')).join(' '));
  const dimensions=svg.querySelector('[data-wardrobe-measure]')?.parentElement;
  svg.insertBefore(mark,dimensions?.parentElement===svg?dimensions:null);
}

// Screen-space feedback is attached to the live editor only. Hotspots follow the
// same model camera as the product and do not enter glTF, AR or captured pixels.
export function liveBaySelection(){
  let viewer=null,layer=null,mark=null,frame=0,resize=null,anchors=[],signature='';
  function project(){
    frame=0;
    const points=names.map(name=>viewer?.queryHotspot?.(name));
    const visible=points.every(p=>p?.facingCamera&&p.canvasPosition.z>=-1&&p.canvasPosition.z<=1);
    layer.style.visibility=visible?'visible':'hidden';
    if(visible)mark.setAttribute('points',points.map(p=>p.canvasPosition.x+','+p.canvasPosition.y).join(' '));
  }
  function request(){if(!frame)frame=requestAnimationFrame(project);}
  function clear(){
    cancelAnimationFrame(frame);frame=0;
    viewer?.removeEventListener('camera-change',request);resize?.disconnect();resize=null;
    for(const anchor of anchors)anchor.remove();
    layer?.remove();anchors=[];layer=mark=viewer=null;signature='';
  }
  function update(next,face){
    if(!next||!face){clear();return;}
    const key=face.key+'|'+face.world.flat().join(',');
    if(viewer===next&&signature===key)return;
    if(next!==viewer){
      clear();viewer=next;
      layer=document.createElementNS(ns,'svg');layer.classList.add('cad-wardrobe-guide-overlay');layer.setAttribute('aria-hidden','true');layer.style.visibility='hidden';
      mark=outline();layer.append(mark);viewer.parentElement.append(layer);
      anchors=names.map(name=>{
        const anchor=document.createElement('span');anchor.slot=name;anchor.className='cad-wardrobe-guide-anchor';anchor.setAttribute('aria-hidden','true');
        return anchor;
      });
      viewer.addEventListener('camera-change',request);resize=new ResizeObserver(request);resize.observe(viewer);
    }
    mark.dataset.wardrobeBayGuide=face.key;signature=key;
    anchors.forEach((anchor,index)=>{
      const position=face.world[index].map(n=>n+'m').join(' ');
      anchor.dataset.position=position;anchor.dataset.normal=face.normal;
      if(anchor.parentElement!==viewer)viewer.append(anchor);
      viewer.updateHotspot({name:names[index],position,normal:face.normal});
    });
    cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(project);});
  }
  return {update,clear};
}
