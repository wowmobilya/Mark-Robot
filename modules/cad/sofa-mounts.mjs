// EMAKS 2023, pp. 33 and 37. Dimensions on the fitting, never wood pilots.
// Separate from the Doctor Sofa catalogue. Neither name implies interchangeability.
export const mountSpecs={
  'EYS.1390':{name:'Miranda',source:'https://emaks.com.tr/emaks2023.pdf#page=37',
    heights:[140,150,170,200,250,275],width:55,pitch:42,diameter:6,round:false},
  'EYS.3510':{name:'Suit',source:'https://emaks.com.tr/emaks2023.pdf#page=33',
    heights:[160,230,410],width:70,pitch:25,diameter:5,round:true}
};

// Bottom and top skins, webbing allowance and 24 mm minimum space for a brace.
// The reserve is a design constraint and not a rating of the mounting system.
export const frameReserve=18+18+2+24;
export function availableHeights(u,code){
  return mountSpecs[code].heights.filter(h=>h+frameReserve+u.seatFoam<=u.seatHeight);
}
export function checkMounts(d,contour){
  if(d.mounts===undefined)return;
  if(!contour||!d.mounts||typeof d.mounts!=='object'||Array.isArray(d.mounts))throw Error('invalidProject');
  for(const [k,m] of Object.entries(d.mounts)){
    if(!Number.isSafeInteger(+k)||String(+k)!==k||+k<0||+k>=d.units.length||
      !m||Object.keys(m).length!==2||typeof m.code!=='string'||!Object.hasOwn(mountSpecs,m.code)||
      !d.units[k]||!availableHeights(d.units[k],m.code).includes(m.height))throw Error('badGeometry');
  }
}
export function plateShape(spec){
  const {round,width,pitch,diameter}=spec,holes=[];
  for(const i of [-1,1])for(const j of [-1,1])holes.push({x:(width+i*pitch)/2,y:(width+j*pitch)/2,diameter});
  return {...(round?{type:'circle',diameter:width}:{type:'panel',width,height:width}),holes};
}

// Fit the whole bearing rectangle against both sampled edges, including
// vertices between corners. Keep paired supports clear of the seat's fillets.
// These positions and the bearing count are proposals for workshop review.
export function mountSites(deck,spec){
  const radius=spec.width/2,margin=90,start=deck[0][0][0]+margin;
  const span=deck.at(-1)[0][0]-margin-start;
  if(!(span>2*radius))throw Error('badGeometry');
  const bays=Math.ceil(span/1050),sites=[];
  function at(x){
    const i=deck.findIndex(([p])=>p[0]>=x),a=deck[i-1],b=deck[i];
    const f=(x-a[0][0])/(b[0][0]-a[0][0]);
    return a.map((p,k)=>[x,p[1]+(b[k][1]-p[1])*f]);
  }
  for(let i=0;i<=bays;i++){
    const cx=start+span*i/bays;
    const run=[at(cx-radius),at(cx+radius),...deck.filter(([[x]])=>Math.abs(x-cx)<radius)];
    const front=Math.max(...run.map(([p])=>p[1]))+margin;
    const back=Math.min(...run.map(([,p])=>p[1]))-margin;
    if(back-front<2*radius+20)throw Error('badGeometry');
    for(const cy of [front,back])sites.push({cx,cy,side:i*2<bays?-1:1});
  }
  return sites;
}

// The reference plate thickness, simplified toe and splay are visual only.
// All mounting centres sit on the same XY as the manufacturer's pattern.
export function addMounts(add,deck,{code,height},tone){
  const spec=mountSpecs[code],r=spec.width/2,plate=2.5,shoe=spec.round?6:6.5;
  const props=color=>({finish:'brushed-aluminium',material:'EMAKS · '+spec.name+' '+code,
    faceColors:{top:color,bottom:color},fabrication:false});
  for(const [i,{cx,cy,side}] of mountSites(deck,spec).entries()){
    const fit=(name,shape,x,y,z,h,color)=>add('hardware-emaks-'+name+'-'+i,'sofaFoot',shape,x,y,z,h,props(color));
    fit('plate',plateShape(spec),cx-r,cy-r,height-plate,plate,tone);
    if(spec.round){
      // Slant mirrored across the part. This is a visual envelope, not a cutting blank.
      const shift=side*height*.28;
      fit('suit-'+(side<0?'l':'r'),{type:'circle',diameter:70},cx-35,cy-35,shoe,height-plate-shoe,'#393633');
      fit('toe',{type:'circle',diameter:42},cx+shift-21,cy-21,0,shoe,tone);
    }else{
      fit('stem',{type:'circle',diameter:25},cx-12.5,cy-12.5,shoe,height-plate-shoe,tone);
      fit('glide',{type:'circle',diameter:25},cx-12.5,cy-12.5,0,shoe,'#272726');
    }
  }
}
