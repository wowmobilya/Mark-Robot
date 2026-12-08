// Dimensions in mm. The sloped front connects the two different side depths.
// The setback scales with the Mark design; it is not a manufacturer's drill datum.
export function endSetback(spec){
  return Math.min(spec.width*.7,spec.depth*.45);
}
export function validEndAngle(spec){
  if(spec.endAngle===undefined)return true;
  const bay=spec.bays?.[0];
  return ['left','right'].includes(spec.endAngle)&&!spec.returnWing&&spec.bays?.length===1&&bay?.doors===0&&bay.drawers===0&&
    (!spec.joinery||spec.joinery==='none');
}
export function shapeWardrobeEnd(parts,spec){
  if(!spec.endAngle)return;
  const offset=endSetback(spec);
  const front=x=>offset*(spec.endAngle==='right'?1-x/spec.width:x/spec.width);
  for(const part of parts){
    const origin=part.pose.origin;
    if(part.id==='base'||part.id==='top'||part.id.includes('-shelf-')){
      const a=front(origin[0]),b=front(origin[0]+part.width),shift=Math.min(a,b);
      origin[1]+=shift;part.height-=shift;
      part.type='outline';
      part.points=[[0,a-shift],[part.width,b-shift],[part.width,part.height],[0,part.height]];
    }else if(part.id.startsWith('upright-')||part.id.includes('-cubby-divider-')){
      const shift=Math.max(front(origin[0]),front(origin[0]+part.thickness));
      origin[1]+=shift;part.width-=shift;
    }else if(part.id.endsWith('-rail')){
      // Both sockets must land on the uprights shared depth, including the short end.
      origin[1]+=offset/2;
    }
  }
}
