// Plan-view clearance in the same millimetre frame as inspectBay and
// placeReturnParts. The rendered leaf is a rigid box, including for glass.
import {cornerClearance} from './bedroom-corner.mjs?v=595';
import {isRightHinged} from './bedroom-hinge-side.mjs?v=538';
import {bifoldLeadAngle,bifoldSeamAngle} from './bedroom-bifold.mjs?v=538';
import {glazedStileMm} from './bedroom-hardware.mjs?v=595';

const radians=Math.PI/180;
function box(x,y,w,d,bottom,top){
  return {x,y,u:w/2,v:d/2,bottom,top,c:1,s:0};
}
function rotate(piece,x,y,c,s){
  const dx=piece.x-x,dy=piece.y-y;
  piece.cx=x+c*dx-s*dy;piece.cy=y+s*dx+c*dy;
  piece.c=c;piece.s=s;
}
function place(piece,wall,width){
  if(wall!=='return')return;
  const {cx,cy,c,s}=piece;
  piece.cx=width+cornerClearance+cy;piece.cy=-cornerClearance-cx;
  piece.c=s;piece.s=-c;
}

// Separating axes of the two footprints. A positive gap remains safe until
// at least gap / combined tip speed, even when the next pose rotates both.
function gap(a,b){
  if(a.top<=b.bottom||b.top<=a.bottom)return Infinity;
  const dx=a.cx-b.cx,dy=a.cy-b.cy;
  const c=Math.abs(a.c*b.c+a.s*b.s),s=Math.abs(a.s*b.c-a.c*b.s);
  return Math.max(
    Math.abs(dx*a.c+dy*a.s)-a.u-b.u*c-b.v*s,
    Math.abs(dy*a.c-dx*a.s)-a.v-b.u*s-b.v*c,
    Math.abs(dx*b.c+dy*b.s)-b.u-a.u*c-a.v*s,
    Math.abs(dy*b.c-dx*b.s)-b.v-a.u*s-a.v*c
  );
}

function leafGeometry(part,lead,wall,index,moving){
  const [x,y,z]=part.pose.origin,{width:w,height:h,thickness:t}=part;
  const folded=part.doorMotion==='bifold',right=!folded&&isRightHinged(part);
  const panels=[box(x+w/2,y-t/2,w,t,z,z+h)];
  // Match the two stand-offs and projected grip in bedroom-realistic doorPull.
  if(!folded||part!==lead){
    const tall=part.pullStyle==='long-brass',r=tall?8:6,bend=tall?15:12,stand=tall?34:24;
    const inset=part.finish==='smoked-glass'?Math.min(glazedStileMm,w*.2,h*.18)*.52:Math.min(38,w*.2);
    const grip=x+(right?inset:w-inset),mid=z+Math.min(tall?1090:1050,h*.5),half=Math.min(tall?360:110,h*.23);
    panels.push(box(grip,y-t-stand-bend,2*r,2*r,mid-half+bend-r,mid+half-bend+r));
    for(const base of [mid-half,mid+half])panels.push(box(grip,y-t-(stand+bend)/2,2*r,stand+bend,base-r,base+r));
  }
  const pivot=folded?lead:part;
  const [px,py]=pivot.pose.origin;
  const seam=folded&&part!==lead;
  const turn=(folded?bifoldLeadAngle:right?90:-90)*radians;
  const speed=moving?(Math.abs(turn)*(pivot.width+pivot.thickness+60)+
    (seam?Math.abs((bifoldLeadAngle+bifoldSeamAngle)*radians)*(w+t+60):0)):0;
  function pose(progress,width){
    const c=Math.cos(turn*progress),s=Math.sin(turn*progress);
    const hingeX=right?x+w:px,hingeY=py-pivot.thickness;
    const seamX=(px+pivot.width+x)/2,seamY=(py+y)/2;
    const angle=seam?(bifoldLeadAngle+bifoldSeamAngle)*radians*progress:turn*progress;
    const ca=seam?Math.cos(angle):c,sa=seam?Math.sin(angle):s;
    for(const piece of panels){
      if(seam){
        rotate(piece,seamX,seamY,ca,sa);
        const dx=seamX-hingeX,dy=seamY-hingeY;
        piece.cx+=(c-1)*dx-s*dy;piece.cy+=s*dx+(c-1)*dy;
      }else rotate(piece,hingeX,hingeY,c,s);
      place(piece,wall,width);
    }
  }
  return {wall,index,panels,pose,speed};
}

function sweep({spec,localParts,wall,index,openedByWall,allDoors},together){
  if(allDoors)return null;
  const fixed=[],moving=[];
  for(const side of ['main','return']){
    const run=side==='main'?spec:spec.returnWing,parts=localParts[side];
    if(!run||!parts?.length)continue;
    const byId=new Map(parts.map(p=>[p.id,p]));
    for(const [i,bay] of run.bays.entries()){
      const opened=openedByWall?.[side]?.has(i);
      const moves=!opened&&(together||side===wall&&i===index);
      const prefix='bay-'+(i+1)+'-door-',lead=byId.get(prefix+'1');
      for(let n=1;lead&&n<=bay.doors;n++){
        const part=byId.get(prefix+n);
        if(!part)continue;
        const leaf=leafGeometry(part,lead,side,i,moves);
        if(moves)moving.push(leaf);
        else {leaf.pose(opened?1:0,spec.width);fixed.push(leaf);}
      }
    }
    if(spec.returnWing){
      const front=byId.get('base')?.pose.origin[1]??0;
      const body=box(run.width/2,(spec.depth+front)/2,run.width,spec.depth-front,0,spec.height);
      rotate(body,0,0,1,0);place(body,side,spec.width);
      fixed.push({wall:side,index:side==='main'?run.bays.length-1:0,body:true,panels:[body],speed:0});
    }
  }
  if(!moving.length)return null;
  const pairs=[];
  for(const [i,a] of moving.entries()){
    for(const b of [...fixed,...moving.slice(i+1)]){
      if(a.wall===b.wall&&(b.body||a.index===b.index))continue;
      pairs.push([a,b,a.speed+b.speed]);
    }
  }
  // Conservative advancement, refined down to 0.25 mm of relative motion
  // near tangencies. Never rely on just the two endpoints of the animation.
  for(let step=0;;){
    for(const a of moving)a.pose(step,spec.width);
    let advance=1;
    for(const [a,b,speed] of pairs){
      let distance=Infinity;
      for(const pa of a.panels)for(const pb of b.panels)distance=Math.min(distance,gap(pa,pb));
      if(distance<-.001)return {wall:a.wall,index:a.index,otherWall:b.wall,otherIndex:b.index,reason:b.body?'carcass':'door'};
      advance=Math.min(advance,Math.max(.25,distance)/speed);
    }
    if(step===1||!(step+advance>step))return null;
    step=Math.min(1,step+advance);
  }
}

export function doorConflict(options){return sweep(options,false);}
export function allDoorsConflict(options){return sweep(options,true);}
