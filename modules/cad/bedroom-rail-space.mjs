import {staraxLiftLayout} from './bedroom-starax-lift.mjs?v=585';

// Return-run parts retain the original cabinet coordinates for measuring and packing.
export function wardrobeHangingBar(part) {
  const [x,y,z]=(part.wardrobeLocalPose||part.pose).origin;
  const id=part.wardrobeLocalId||part.id;
  if(id.endsWith('-starax-lift')){
    const {rail,pull}=staraxLiftLayout(part.width);
    return {start:x+rail.start[0],end:x+rail.end[0],y:y+rail.start[1],
      center:z+rail.start[2],low:z+rail.start[2]-rail.radius,high:z+rail.start[2]+rail.radius,
      pullX:x+pull.start[0],liftFloor:z,liftCeiling:z+part.thickness};
  }
  const height=part.height??part.diameter;
  return {start:x,end:x+part.thickness,y:y+(part.width??part.diameter)/2,
    center:z+height/2,low:z,high:z+height};
}
