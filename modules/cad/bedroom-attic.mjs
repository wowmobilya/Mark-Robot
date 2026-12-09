import {bridgedLoft} from './bedroom-straight-layouts.mjs?v=538';

export const atticCleatHeight=55;
export function validAttic(spec){
  if(spec.atticRoof===undefined)return true;
  const roof=spec.atticRoof;
  return roof&&['left','right'].includes(roof.lowSide)&&Number.isFinite(roof.lowHeight)&&roof.lowHeight>=600&&
    roof.lowHeight<=spec.height-50&&spec.height-roof.lowHeight<=spec.width-36&&
    !spec.endAngle&&!spec.returnWing&&(!spec.joinery||spec.joinery==='none')&&Array.isArray(spec.bays)&&
    !spec.bays.some((bay,index)=>bay&&bridgedLoft(spec.bays,index));
}

// The outside jambs are square-cut to the two submitted heights. The pitched
// panel fits BETWEEN them. Its underside bears on paired CNC-cut sloping cleats
// in each bay; the small seam at its square-cut ends accommodates assembly.
export function atticProfile(spec,gauge=18,lift=0){
  if(!spec.atticRoof)return null;
  const {width,height,atticRoof:{lowSide,lowHeight}}=spec;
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
  const a=profile.underside(start),b=profile.underside(start+width),bottom=Math.min(a,b)-atticCleatHeight;
  const points=[[0,a-bottom-atticCleatHeight],[width,b-bottom-atticCleatHeight],[width,b-bottom],[0,a-bottom]];
  for(const [i,y] of [faceY+gauge,faceY+bodyDepth].entries()){
    const p=addPanel(i,width,Math.max(a,b)-bottom,[start,y,bottom]);
    p.type='outline';p.points=points.map(pair=>pair.slice());
  }
}
