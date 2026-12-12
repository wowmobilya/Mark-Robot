import {validateComfort,comfortFor,applyFoam} from './sofa-comfort.mjs?v=613';
import {fittingRows} from './sofa-fittings.mjs?v=608';
import {collection,contourDefaults,contourRanges,contourParts,alloys} from './sofa-contour.mjs?v=614';
import {buildCurvedSuite,curvedSuiteDefaults,fitCurvedRadius} from '../../cad-curved-suite.mjs?v=482';

export const palette=['#e3d5bf','#c6a488','#85927d','#94847b','#595855','#995c46','#526e7c','#c7b1a8'];
export const fabrics=['rough_linen','wool_boucle','velour_velvet','leather_white'];
export const timbers=['oak','turkish-walnut','american-walnut'];
// Dimensional starting points for original designs. Orientations describe the plan as seen from the front.
export const models=[
  ['city','Bursa','straight','tr',1,[[3,2200,880]]],
  ['curved','Como','arc','it',1,[[3,2840,1280]]],
  ['left','Bodrum','corner','tr',2,[[3,2200,880],[2,1660,880]]],
  ['right','Torino','corner','it',1,[[3,2200,880],[2,1660,880]]],
  ['lounge','Urla','single','tr',2,[[1,900,850]]],
  ['love','Parma','straight','it',0,[[2,1660,880]]],
  ['grand','Ankara','straight','tr',3,[[4,2860,920]]],
  ['low','Milano','straight','it',0,[[3,2500,960]]],
  ['facing','Verona','suite','it',0,[[3,2200,880],[2,1660,880]]],
  ['u','İzmir','corner','tr',3,[[3,2200,880],[1,900,850],[1,900,850]]],
  ['trio','Siena','suite','it',1,[[3,2200,880],[1,900,850],[1,900,850]]],
  ['duo','Antalya','suite','tr',2,[[2,1660,880],[2,1660,880],[1,900,850]]],
  ...collection
].map(([id,name,family,region,hue,units],i)=>({id,name,family,region,hue,units,contour:collection.some(([key])=>key===id),code:'SF-'+(101+i)}));
const contourIds=new Set(collection.map(([id])=>id));

export function startSofa(id){
  const m=models.find(m=>m.id===id);
  if(!m)throw Error('invalidProject');
  const low=id==='low',elegant=id==='elegant';
  return {schema:'mark-sofa/1',id,...(elegant?{layout:'salon',tones:{1:palette[0],2:palette[0],3:palette[0]}}:{}),gap:elegant?260:m.contour?620:m.family==='corner'?60:id==='trio'?160:850,color:palette[m.hue],
    pillowColor:elegant?'#eadfcc':m.contour?(m.hue===0?'#eee3d4':'#ddc9af'):m.hue===0?'#94847b':'#e3d5bf',fabric:fabrics[elegant?1:m.contour?(id==='capri'?2:0):m.hue===0?1:0],finish:timbers[1],accents:{},
    units:m.units.map(([seats,width,depth])=>({width,depth,seats,arm:seats===1?100:low?220:150,
      seatDepth:depth-140,stock:30,rail:150,opening:470,block:100,deckThickness:18,footHeight:low?65:100,
      seatFoam:125,backFoam:100,cushionGap:8,backCushionHeight:low?350:420,seatCornerRadius:32,backCornerRadius:30,
      armRise:low?75:115,seatSupport:'plywood',leftArmRadius:seats===1?48:25,rightArmRadius:seats===1?48:25,
      pillows:seats===1?1:2,radius:2650,seatHeight:435,backHeight:365,...(m.contour?contourDefaults(id,seats):{})}))};
}

// Keep this criterion in sync with seatingAssembly's two middle supports.
// Availability ignores the current height so a low frame can be raised first.
export function supportsCenterFeet(d,i){
  const u=d?.units?.[i];
  return !!u&&d.id!=='curved'&&models.some(m=>m.id===d.id&&!m.contour)&&u.width-2*u.arm>1500;
}

import {checkMounts,frameReserve} from './sofa-mounts.mjs?v=614';

export function ranges(d,i){
  const u=d.units[i],n=u.seats;
  if(contourIds.has(d.id)){
    const limits=contourRanges(u),mount=d.mounts?.[i];
    if(mount){
      const reserve=mount.height+frameReserve;
      limits.seatHeight[0]=Math.max(limits.seatHeight[0],reserve+u.seatFoam);
      limits.seatFoam[1]=Math.min(limits.seatFoam[1],u.seatHeight-reserve);
    }
    return limits;
  }
  if(d.id==='curved')return {width:[1890,4050],depth:[900,1650],seatHeight:[370,550],backHeight:[240,570],seatFoam:[80,170],pillows:[0,3]};
  const minSpan=Math.max(300*n+(n-1)*u.cushionGap,3*u.stock+2*u.block);
  return {width:[Math.max(640,2*u.arm+minSpan),Math.min(5000,2*u.arm+1400*n+(n-1)*u.cushionGap)],
    depth:[650,1400],seatDepth:[300,u.depth-Math.max(140,u.stock+u.backFoam)],seats:[1,6],
    arm:[Math.max(50,Math.ceil((u.width-1400*n-(n-1)*u.cushionGap)/2)),Math.min(400,Math.floor((u.width-minSpan)/2))],
    backCushionHeight:[230,650],footHeight:[d.fittings?.[i]?.['363']===2?140:60,200],seatFoam:[65,220],armRise:[30,280],pillows:[0,Math.min(3,n)],
    stock:[18,Math.min(45,Math.floor((u.width-2*u.arm-2*u.block)/3))],rail:[90,230],opening:[Math.max(200,Math.ceil((u.width-2*u.arm-u.stock)/11-u.stock)),750],deckThickness:[10,30],backFoam:[60,180],cushionGap:[0,35]};
}
export function adjustSofa(d,i,key,value){
  const u=d.units[i],bounds=ranges(d,i)[key];
  if(!bounds||!Number.isFinite(value))throw Error('badGeometry');
  const oldDepth=u.depth;
  u[key]=Math.max(bounds[0],Math.min(bounds[1],Math.round(value)));
  if(contourIds.has(d.id)){u.curve=Math.min(u.curve,contourRanges(u).curve[1]);return;}
  if(d.id==='curved'){
    if(key==='width'||key==='depth')u.radius=fitCurvedRadius(u.width,u.depth,3);
    return;
  }
  if(key==='depth')u.seatDepth+=u.depth-oldDepth;
  u.seatDepth=Math.max(300,Math.min(u.seatDepth,ranges(d,i).seatDepth[1]));
  u.leftArmRadius=Math.min(u.leftArmRadius,u.arm/2);
  u.rightArmRadius=Math.min(u.rightArmRadius,u.arm/2);
  if(key==='seats'||key==='cushionGap')adjustSofa(d,i,'width',u.width);
  u.opening=Math.max(u.opening,ranges(d,i).opening[0]);
  u.pillows=Math.min(u.pillows,u.seats);
}

function place(d){
  const [first,second]=d.units,w=first.width,g=d.gap;
  const straight=[0,0,0];
  // Optional corner coupling: the return's end meets the front of the
  // main unit over a finite edge. Never intersect the two arms of a U.
  const join=d.coupled===true&&g===0&&['left','right','u'].includes(d.id)&&
    d.units.slice(1).reduce((a,u)=>a+u.depth,0)<=w;
  const left=u=>[join?u.depth:-g,-u.width,90],right=[join?w-d.units.at(-1).depth:w+g,0,-90];
  const facing=[(w+(second?.width??w))/2,-g,180];
  switch(d.id){
    case 'elegant':{
      const [,,a,b]=d.units;
      if(d.layout==='parallel'){
        // Allow the second sofa to become wider than the first one.
        const edge=Math.max(w,facing[0]);
        return [straight,facing,[edge+g,a.width+g/2,-90],[edge+g,-g/2,-90]];
      }
      // Mirror the positions, not the unit IDs. The same edit and fitting
      // selection stays on the same piece when the room layout changes.
      return d.layout==='reverse'
        ?[straight,right,[-g,-a.width,90],[-g,-a.width-g-b.width,90]]
        :[straight,left(second),right,[w+g,-a.width-g,-90]];
    }
    case 'left':return [straight,left(second)];
    case 'right':return [straight,right];
    case 'facing':return [straight,facing];
    case 'trio':return [straight,[-g-second.width,0,0],[w+g,0,0]];
    case 'u':return [straight,left(second),right];
    case 'riviera':return [straight,[-g,-second.width,90],right];
    case 'sedir':
    case 'duo':return [straight,facing,[Math.min(0,facing[0]-second.width)-g,-(g+d.units[2].width)/2,90]];
    case 'curved':return [[-w/2,0,0]];
    default:return [straight];
  }
}

// Doctor Sofa DR-76 is listed at 140–250 mm. The frame limits this to 200.
// The stack is a visual reference only. Its sections and mounting plate are
// illustrative, never hole patterns or cutting instructions for the supplier.
function centerFeet(pieces,u,t,row){
  const cx=u.width/2, diameter=Math.min(36,u.stock);
  const middle=pieces.filter(p=>p.id.startsWith('sofaFoot-')&&p.pose.origin[0]-p.thickness/2===cx);
  const rails=pieces.filter(p=>p.id.startsWith('sofaFrameRails-'));
  if(middle.length!==2||rails.length!==2)throw Error('badGeometry');
  for(const p of middle)pieces.splice(pieces.indexOf(p),1);
  let x=0;
  for(const rail of rails){
    const cy=rail.pose.origin[1]-rail.thickness/2;
    let z=0;
    function layer(key,thickness,tone,width,depth){
      const shape=depth?{type:'rounded',width,height:depth,radius:3}:{type:'circle',diameter:width};
      pieces.push({id:'hardware-DR76-'+key,name:t('sofaFoot')+' · DR-76',material:t('contourFitting'),
        x,y:row,quantity:1,...shape,thickness,finish:'brushed-aluminium',fabrication:false,
        faceColors:{top:tone,bottom:tone},pose:{origin:[cx-width/2,cy-(depth??width)/2,z],rotation:[0,0,0]}});
      x+=width+32;z+=thickness;
    }
    layer('pad',8,'#363838',diameter);
    layer('stem',u.footHeight-120,'#c6c8cb',Math.min(16,diameter-6));
    layer('collar',8,'#979a9c',diameter);
    layer('sleeve',100,'#636365',diameter-2);
    layer('plate',4,'#adaca7',66,rail.thickness);
  }
}

const validColor=value=>typeof value==='string'&&/^#[\da-f]{6}$/i.test(value);
export const isPillow=p=>/pillow|throw/i.test(p.id);
export const isCloth=p=>p.finish==='foam'||(p.fabrication===false&&!p.finish);
export function buildSofa(core,t,d){
  const m=models.find(m=>m.id===d?.id);
  if(!m||d.schema!=='mark-sofa/1'||!Array.isArray(d.units)||d.units.length!==m.units.length||
    !timbers.includes(d.finish)||!fabrics.includes(d.fabric)||![d.color,d.pillowColor].every(validColor)||
    !Number.isInteger(d.gap)||d.gap<0||d.gap>2000||!d.accents||Array.isArray(d.accents)||typeof d.accents!=='object'||
    !Object.values(d.accents).every(validColor))throw Error('invalidProject');
  if(d.coupled!==undefined&&typeof d.coupled!=='boolean')throw Error('invalidProject');
  if(d.layout!==undefined&&(d.id!=='elegant'||!['salon','reverse','parallel'].includes(d.layout)))throw Error('invalidProject');
  if(d.tones!==undefined&&(!d.tones||typeof d.tones!=='object'||Array.isArray(d.tones)||
    Object.entries(d.tones).some(([k,v])=>!Number.isSafeInteger(+k)||String(+k)!==k||+k<0||+k>=m.units.length||!validColor(v))))throw Error('invalidProject');
  validateComfort(d,m.contour);
  checkMounts(d,m.contour);
  fittingRows(d);
  const poses=place(d),parts=[],units=[];
  let cut=0;
  const defaults=startSofa(d.id);
  d.units.forEach((u,i)=>{
    if(!u||Object.keys(u).length!==Object.keys(defaults.units[i]).length||
      Object.keys(defaults.units[i]).some(k=>k==='metal'?!Object.hasOwn(alloys,u.metal):k==='seatSupport'?!['webbing','plywood'].includes(u[k]):!Number.isFinite(u[k]))||
      Object.entries(ranges(d,i)).some(([k,[min,max]])=>u[k]<min||u[k]>max||!Number.isInteger(u[k])))throw Error('badGeometry');
    const adjustable=d.fittings?.[i]?.['363']??0;
    if(adjustable!==0&&(adjustable!==2||!supportsCenterFeet(d,i)))throw Error('badGeometry');
    const [tx,ty,yaw]=poses[i],co=Math.round(Math.cos(yaw*Math.PI/180)),si=Math.round(Math.sin(yaw*Math.PI/180));
    const {width:w,depth:h,seats}=u;
    const id=(d.id==='curved'?'arc-unit-':'unit-')+i;
    const dx=w*co-h*si,dy=w*si+h*co;
    const unit={id,x:tx,y:ty,yaw,width:w,depth:h,seats,left:Math.min(tx,tx+dx),right:Math.max(tx,tx+dx),
      bottom:Math.min(ty,ty+dy),top:Math.max(ty,ty+dy)};
    units.push(unit);
    if(m.contour){
      if(seats!==m.units[i][0]||typeof u.metal!=='string'||(d.id==='elegant'&&seats===1&&u.channels!==0))throw Error('badGeometry');
      unit.seatHeight=u.seatHeight;
      const choice=comfortFor(d,i),pieces=contourParts(core,t,u,unit,cut,choice.band,d.mounts?.[i]);
      applyFoam(core,pieces,choice);
      if(d.id==='elegant')for(const p of pieces)if(p.id.includes('-foot-'))p.finish=d.finish;
      cut+=Math.max(...pieces.map(p=>core.size(p).width))+60;
      parts.push(...pieces);return;
    }
    if(d.id==='curved'){
      if(u.seats!==3)throw Error('badGeometry');
      const {parts:arc}=buildCurvedSuite(core,t,{...curvedSuiteDefaults,scope:'three',three:{width:w,depth:h,radius:u.radius},
        seatHeight:u.seatHeight,seatFoam:u.seatFoam,backHeight:u.backHeight,pillows:u.pillows,
        fabric:'custom',fabricColor:d.color,pillowColor:d.pillowColor,finish:d.finish});
      parts.push(...arc);unit.seatHeight=u.seatHeight;
      return;
    }
    const {pieces}=core.seatingAssembly(t,{...u,frameFinish:d.finish});
    const pad=pieces.find(p=>p.id.startsWith('seatPad-'));
    const size=Math.min(390,u.backCushionHeight,Math.floor((w-2*u.arm)/Math.max(1,u.pillows))-16);
    unit.seatHeight=pad.pose.origin[2]+pad.thickness;
    // Extend the back foam down to the support rather than leaving it floating
    // behind the seat pad. Move flat blanks to a clean row for the added return.
    let cutY=Math.max(...pieces.map(p=>p.y+p.height))+40;
    let bx=0;
    for(const p of pieces.filter(p=>p.id.startsWith('backPad-'))){
      p.pose.origin[2]-=u.seatFoam;p.height+=u.seatFoam;
      p.x=bx;p.y=cutY;bx+=p.width+40;
    }
    cutY+=u.backCushionHeight+u.seatFoam+40;
    for(let p=0;p<u.pillows;p++){
      const inset=(w-2*u.arm-u.pillows*size)/(u.pillows===1?2:u.pillows-1);
      const x=u.arm+(u.pillows===1?inset:p*(size+inset));
      pieces.push({id:'decorative-pillow-'+p,name:t('cushionBlank')+' '+(p+1),type:'rounded',width:size,height:size,radius:40,
        x:p*(size+40),y:cutY,thickness:76,quantity:1,finish:'foam',material:t('cushionBlank'),
        pose:{origin:[x,Math.min(u.seatDepth,h-u.stock-u.backFoam)-4,unit.seatHeight],rotation:[90,0,0]}});
    }
    if(adjustable)centerFeet(pieces,u,t,cutY+size+40);
    // Keep the same upholstery selection when the brace or foot count changes.
    const index=new Map();
    for(const p of pieces){
      const kind=p.id.replace(/-\d+$/,'');
      const ordinal=index.get(kind)??0;index.set(kind,ordinal+1);
      const [x,y,z]=p.pose.origin,[a,b,c]=p.pose.rotation;
      const pose={origin:[tx+x*co-y*si,ty+x*si+y*co,z],rotation:[a,b,c+yaw]};
      parts.push(core.validatePart({...p,id:id+'-'+kind+'-'+ordinal,x:cut+p.x,pose,
        furnitureUnit:{id,name:t(seats===1?'bergere':'sofaAssembly')+' '+(i+1),seats}}));
    }
    cut+=Math.max(...pieces.map(p=>p.x+core.size(p).width))+100;
  });
  if(parts.length>core.limits.parts)throw Error('tooLarge');
  for(const p of parts)if(isCloth(p)){
    const color=d.accents[p.id]??(isPillow(p)?d.pillowColor:d.tones?.[p.furnitureUnit.id.split('-').at(-1)]??d.color);
    p.faceColors={top:color,bottom:color};
  }
  const left=Math.min(...units.map(u=>u.left)),right=Math.max(...units.map(u=>u.right));
  const bottom=Math.min(...units.map(u=>u.bottom)),top=Math.max(...units.map(u=>u.top));
  return {model:m,parts,units,bounds:{left,right,bottom,top,width:right-left,depth:top-bottom}};
}
