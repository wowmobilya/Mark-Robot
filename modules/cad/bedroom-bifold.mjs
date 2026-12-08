// Angles are in degrees in the local CAD elevation. Keeping the pair just short of a
// flat 180° fold provides clearance for real panel thickness and an exterior handle.
export const bifoldLeadAngle=-85.5;
export const bifoldSeamAngle=167.5;

function around([x,y],center,degrees){
  const rad=degrees*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),dx=x-center[0],dy=y-center[1];
  return [center[0]+dx*c-dy*s,center[1]+dx*s+dy*c];
}

export function openBifoldPair(lead,leaf){
  const [x,y]=lead.pose.origin,outer=[x,y-lead.thickness];
  const seam=[(x+lead.width+leaf.pose.origin[0])/2,(y+leaf.pose.origin[1])/2];
  function opened(part,follower){
    const point=follower?around(part.pose.origin,seam,bifoldSeamAngle):part.pose.origin;
    return {...part,wardrobeClosedPose:part.pose,pose:{
      origin:[...around(point,outer,bifoldLeadAngle),part.pose.origin[2]],
      rotation:[90,0,bifoldLeadAngle+(follower?bifoldSeamAngle:0)]
    }};
  }
  return new Map([[lead.id,opened(lead,false)],[leaf.id,opened(leaf,true)]]);
}
