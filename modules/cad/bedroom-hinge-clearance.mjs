import {ledSection} from './bedroom-led-profiles.mjs?v=585';

// Conservative occupied space of the plate, arm and cup in front of the jamb.
// Positions are world millimetres in the unrotated cabinet run.
export function hingeObstacles(parts,side,face,prefix){
  const [sx,sy]=side.pose.origin;
  const jamb=face==='top'?sx+side.thickness:sx;
  const sign=face==='top'?1:-1;
  const x=[jamb-sign*3,jamb+sign*36].sort((a,b)=>a-b);
  const y=[sy-28,sy+55];
  const overlaps=(a,b,lo,hi)=>a<=hi&&b>=lo;
  const ranges=[];
  for(const p of parts){
    // The fit uses physically overlapping shelf, drawer front and lighting volumes.
    if(/^bay-\d+-shelf-\d+$/.test(p.id)){
      const [px,py,pz]=p.pose.origin;
      if(overlaps(...x,px,px+p.width)&&overlaps(...y,py,py+p.height))ranges.push([pz-31,pz+p.thickness+31]);
    }else if(p.id.startsWith(prefix+'drawer-')&&/-front$/.test(p.id)&&!p.previewExternalDrawer){
      const [px,py,pz]=p.pose.origin;
      if(overlaps(...x,px,px+p.width)&&overlaps(...y,py-p.thickness,py))ranges.push([pz-30,pz+p.height+30]);
    }
    for(const light of p.previewMountedLights||[]){
      // Use the same pitched cross-section and face datum as the visible extrusion.
      // A strip on the far face of a shared upright must not obstruct this bay.
      const {axis,normal,center,length}=light;
      const across=axis.map((a,k)=>(k===1?1:0)-a*axis[1]-normal[k]*normal[1]);
      const magnitude=Math.hypot(...across);
      const outline=ledSection(light.profile).outline;
      const bounds=center.map((c,k)=>{
        const offsets=outline.map(([w,h])=>across[k]/magnitude*w+normal[k]*(h-2));
        const end=Math.abs(axis[k])*length/2;
        return [c+Math.min(...offsets)-end-1,c+Math.max(...offsets)+end+1];
      });
      if(overlaps(...x,...bounds[0])&&overlaps(...y,...bounds[1]))ranges.push([bounds[2][0]-27,bounds[2][1]+27]);
    }
  }
  return height=>ranges.some(([low,high])=>height>=low&&height<=high);
}

// The drawer must move past the open leaf as well as the stationary hinge arm.
// On a shared divider test only the jamb belonging to this leaf.
export function insetDrawerAtJamb(fronts,side,face){
  if(!side)return true;
  const origin=part=>(part.wardrobeLocalPose??part.pose).origin;
  const jamb=origin(side)[0]+(face==='top'?side.thickness:0);
  return fronts.some(front=>{
    if(!front||front.previewExternalDrawer)return false;
    const [left]=origin(front),right=left+front.width;
    return face==='top'?right>jamb&&left<jamb+55:left<jamb&&right>jamb-55;
  });
}

export function hingeStationOffsets(count,height,reference=false){
  const spacing=(height-200)/(count-1);
  const reach=reference?Math.max(48,spacing*.93):48;
  const shifts=[0];
  for(let delta=8;delta<=reach;delta+=8)shifts.push(delta,-delta);
  return shifts;
}
