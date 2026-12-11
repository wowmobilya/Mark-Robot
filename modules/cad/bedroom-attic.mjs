import {bridgedLoft} from './bedroom-straight-layouts.mjs?v=538';
import {wardrobeBackThickness} from './bedroom-rebate.mjs?v=591';

import {gridLayoutById} from './bedroom-module-library.mjs?v=555';

export const atticCleatHeight=55;
export function atticDepthwise(roof){return roof?.lowSide==='back'||roof?.lowSide==='front';}
export function atticLowLimit(spec){
  const fascia=Array.isArray(spec.bays)&&spec.bays.some(bay=>bay&&(bay.doors>0||gridLayoutById(bay.moduleLayout)?.external))?20:0;
  const run=atticDepthwise(spec.atticRoof)?spec.depth-fascia-(spec.back?wardrobeBackThickness(spec):0):spec.width-36;
  return Math.max(600,spec.height-run);
}
export function validAttic(spec){
  if(spec.atticRoof===undefined)return true;
  const roof=spec.atticRoof;
  return roof&&['left','right','back','front'].includes(roof.lowSide)&&Number.isFinite(roof.lowHeight)&&roof.lowHeight>=atticLowLimit(spec)&&
    roof.lowHeight<=spec.height-50&&
    !spec.endAngle&&!spec.returnWing&&(!spec.joinery||['none','zikon-808'].includes(spec.joinery))&&Array.isArray(spec.bays)&&
    !spec.bays.some((bay,index)=>bay&&bridgedLoft(spec.bays,index));
}

// The outside jambs are square-cut to the two submitted heights. The pitched
// panel fits BETWEEN them. Its underside bears on paired CNC-cut sloping cleats
// in each bay; the small seam at its square-cut ends accommodates assembly.
export function atticProfile(spec,gauge=18,lift=0,faceY=0,bodyDepth=spec.depth){
  if(!spec.atticRoof)return null;
  const {width,height,atticRoof:{lowSide,lowHeight}}=spec;
  if(atticDepthwise(spec.atticRoof)){
    const front=(lowSide==='front'?lowHeight:height)-lift,rear=(lowSide==='back'?lowHeight:height)-lift;
    const slope=(rear-front)/bodyDepth,scale=Math.hypot(1,slope),sin=slope/scale;
    const surface=y=>front+slope*(y-faceY),underside=y=>surface(y)-gauge*scale;
    // A square cut shifts the upper face of the cap along Y by -thickness*sin.
    const start=faceY+Math.max(0,gauge*sin),end=faceY+bodyDepth+Math.min(0,gauge*sin);
    const clear=()=>Math.min(underside(start),underside(end))-atticCleatHeight;
    return {depthwise:true,front,rear,slope,scale,sin,surface,underside,clear,start,end};
  }
  const left=(lowSide==='left'?lowHeight:height)-lift,right=(lowSide==='right'?lowHeight:height)-lift;
  const slope=(right-left)/(width-2*gauge),scale=Math.hypot(1,slope),sin=slope/scale;
  const surface=x=>left+slope*(x-gauge);
  const underside=x=>surface(x)-gauge*scale;
  const clear=(start,end)=>Math.min(underside(start),underside(end))-atticCleatHeight;
  return {left,right,slope,scale,sin,surface,underside,clear};
}

export function fitAtticCarcass(parts,spec,profile,gauge){
  if(!profile)return;
  const {left,right,slope,scale,sin,underside}=profile;
  const top=parts.find(p=>p.id==='top'),base=parts.find(p=>p.id==='base'),back=parts.find(p=>p.id==='back');
  if(profile.depthwise){
    const {front,rear,start,end}=profile;
    top.pose.origin=[gauge,start,underside(start)];
    top.pose.rotation=[Math.atan(slope)*180/Math.PI,0,0];
    top.width=spec.width-2*gauge;top.height=(end-start)*scale;
    if(back)back.height=rear;
    const sides=parts.filter(p=>/^upright-\d+$/.test(p.id));
    for(const [i,part] of sides.entries()){
      const [,y,z]=part.pose.origin,w=part.width,outer=i===0||i===sides.length-1;
      const a=(outer?front:underside(y))-z,b=(outer?rear:underside(y+w))-z;
      part.type='outline';part.points=[[0,0],[w,0],[w,b],[0,a]];part.height=Math.max(a,b);
    }
    return;
  }
  const x=gauge+Math.max(0,gauge*sin);
  top.pose.origin=[x,base.pose.origin[1],underside(x)];
  top.pose.rotation=[0,-Math.atan(slope)*180/Math.PI,0];
  top.width=(spec.width-2*gauge-gauge*Math.abs(sin))*scale;
  if(back){
    back.type='outline';
    back.points=[[0,0],[spec.width,0],[spec.width,right],[spec.width-gauge,right],[gauge,left],[0,left]];
  }
  const sides=parts.filter(p=>/^upright-\d+$/.test(p.id));
  for(const [i,side] of sides.entries()){
    const start=side.pose.origin[0];
    side.height=(i===0?left:i===sides.length-1?right:Math.min(underside(start),underside(start+gauge)))-side.pose.origin[2];
  }
}

// The bay cleat shares the roof angle but is cut from ordinary sheet stock
// in its broad face. Its upper edge has full contact across the cap depth at
// the front and back. No mitre tooling or angle-dependent bores are assumed.
export function addAtticCleats(profile,{start,width,bodyDepth,faceY,gauge},addPanel){
  if(!profile)return;
  if(profile.depthwise){
    const len=profile.end-profile.start,a=profile.underside(profile.start),b=profile.underside(profile.end);
    const bottom=profile.clear(),points=[[0,a-bottom-atticCleatHeight],[len,b-bottom-atticCleatHeight],[len,b-bottom],[0,a-bottom]];
    for(const [i,x] of [start,start+width-gauge].entries()){
      const p=addPanel(i,len,Math.max(a,b)-bottom,[x,profile.start,bottom]);
      p.pose.rotation=[90,0,90];p.type='outline';p.points=points.map(pair=>pair.slice());
    }
    return;
  }
  const a=profile.underside(start),b=profile.underside(start+width),bottom=Math.min(a,b)-atticCleatHeight;
  const points=[[0,a-bottom-atticCleatHeight],[width,b-bottom-atticCleatHeight],[width,b-bottom],[0,a-bottom]];
  for(const [i,y] of [faceY+gauge,faceY+bodyDepth].entries()){
    const p=addPanel(i,width,Math.max(a,b)-bottom,[start,y,bottom]);
    p.type='outline';p.points=points.map(pair=>pair.slice());
  }
}
