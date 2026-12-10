// MESAN 103-02-05, symmetric zinc-finished pin, from the manufacturer's drawing.
// The extra 0.2 mm of blind depth is a workshop allowance, not a pin dimension.
export const mesanShelfPin=Object.freeze({
  id:'mesan-103-02-05',code:'103-02-05',diameter:5,insertion:8,depth:8.2,
  collar:7,projection:9,stock:18,finish:'403 zinc',
  source:'https://mesan.com.tr/upload/product/pdf/product_pdf_metalrafpimi5mm03122025100637.pdf'
});

// These frames match the upright builder: X front to back, Y up, +Z toward
// the bay on the right. Both supports at each end share the same world height.
export function shelfPinStations(shelf,left,right,makeBore,blocked){
  const [sx,sy,sz]=shelf.pose.origin;
  const radius=mesanShelfPin.diameter/2;
  const leftGap=sx-left.pose.origin[0]-left.thickness;
  const rightGap=right.pose.origin[0]-sx-shelf.width;
  if([left,right].some(p=>p.thickness!==mesanShelfPin.stock)||
    [leftGap,rightGap].some(gap=>Math.abs(gap-1)>.001))return null;
  const faces=[[left,'top'],[right,'bottom']];
  const stations=[];
  for(const rear of [false,true]){
    let pair;
    // Start 37 mm into the common shelf / upright span. Slide away from an
    // existing fitting only if the steady support stays under the shelf.
    const frontY=Math.max(sy,left.pose.origin[1],right.pose.origin[1]);
    const rearY=Math.min(sy+shelf.height,left.pose.origin[1]+left.width,right.pose.origin[1]+right.width);
    for(const inset of [37,48,60,72,84,96]){
      const y=rear?rearY-inset:frontY+inset;
      if(Math.min(y-frontY,rearY-y)<=mesanShelfPin.collar/2||Math.abs(y-(frontY+rearY)/2)<18||
        (rear?y<=(frontY+rearY)/2:y>=(frontY+rearY)/2))continue;
      const trial=faces.map(([part,face])=>makeBore(part,face,y-part.pose.origin[1],sz-part.pose.origin[2]-radius,
        mesanShelfPin.diameter,mesanShelfPin.depth,mesanShelfPin.code,'shelf-pin'));
      if(!trial.some(blocked)){pair=trial;break;}
    }
    if(!pair)return null;
    stations.push(...pair);
  }
  return stations;
}
