// MESAN 103-02-05, symmetric zinc-finished pin, from the manufacturer's drawing.
// The extra 0.2 mm of blind depth is a workshop allowance, not a pin dimension.
export const mesanShelfPin=Object.freeze({
  id:'mesan-103-02-05',code:'103-02-05',diameter:5,insertion:8,depth:8.2,
  collar:7,projection:9,stock:18,finish:'403 zinc',
  source:'https://mesan.com.tr/upload/product/pdf/product_pdf_metalrafpimi5mm03122025100637.pdf'
});

export const ayderShelfPin=Object.freeze({
  id:'ayder-a1810-white',code:'A1810',retailerSku:'AYDR.A1810.13.BYZ',barcode:'8699463234712',diameter:5,
  source:'https://ayderaksesuar.com.tr/project/plastik-dubelli-raf-pimi/',
  retailer:'https://www.starwoodyapimarket.com/ayder-raf-pimi-5mm-plastik-dubel',
  photograph:'https://ayderaksesuar.com.tr/wp-content/uploads/2019/11/plastik_dubelli_raf_pimi.jpg'
});
// Only the peg diameter is specified. These photo proportions are for rendering
// the flat bearing pad and moulded gusset; they must never become CNC dimensions.
export const ayderPinAppearance=Object.freeze({seatAboveAxis:3.6,width:8,projection:9,shank:7.8});

const symPage='https://www.starwoodyapimarket.com/sym-metal-raf-pimi-basli-beyaz';
export const symShelfPin=Object.freeze({
  id:'sym-white-headed-pin',code:'SYM.RAF.PIM.MET.BYZ',retailerSku:'SYM.RAF.PIM.MET.BYZ',barcode:'8699463066184',
  source:symPage,retailer:symPage,photograph:'https://www.starwoodyapimarket.com/sym-metal-raf-pimi-basli-beyaz-baglanti-aparati-sym-2792441-40-K.jpg'
});
// The listing has no dimensioned drawing. These proportions match the visible
// white bearing barrel and narrower metal stem; none is a workshop dimension.
export const symPinAppearance=Object.freeze({seatAboveAxis:3.8,width:7.6,projection:10.6,shank:9.4,stemRadius:2.1});

// These frames match the upright builder: X front to back, Y up, +Z toward
// the bay on the right. Both supports at each end share the same world height.
export function shelfPinStations(shelf,left,right,makeBore,blocked,pin=mesanShelfPin){
  const [sx,sy,sz]=shelf.pose.origin;
  const appearance=pin.id===symShelfPin.id?symPinAppearance:pin.id===ayderShelfPin.id?ayderPinAppearance:null;
  const seat=appearance?.seatAboveAxis??pin.diameter/2;
  const supportWidth=appearance?.width??pin.collar;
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
      if(Math.min(y-frontY,rearY-y)<=supportWidth/2||Math.abs(y-(frontY+rearY)/2)<18||
        (rear?y<=(frontY+rearY)/2:y>=(frontY+rearY)/2))continue;
      // An unknown insertion depth conservatively reserves the entire opposed
      // column for collision checks. The caller strips this envelope from the manual marks.
      const trial=faces.map(([part,face])=>makeBore(part,face,y-part.pose.origin[1],sz-part.pose.origin[2]-seat,
        pin.diameter??supportWidth,appearance?part.thickness-.001:pin.depth,pin.code,'shelf-pin'));
      if(!trial.some(blocked)){pair=trial;break;}
    }
    if(!pair)return null;
    stations.push(...pair);
  }
  return stations;
}
