export const curvedSuiteDefaults=Object.freeze({
  three:Object.freeze({width:2840,depth:1280,radius:2650}),
  two:Object.freeze({width:1940,depth:1080,radius:2150}),
  one:Object.freeze({width:1040,depth:970,radius:970}),
  seatHeight:435,backHeight:365,seatFoam:125,pillows:2,roomGap:750,fabric:'soft',finish:'turkish-walnut',scope:'suite'
});

const swatches={soft:'#c7a78d',woven:'#88958a',boucle:'#dfd4bf'};
const finishKeys=new Set(['oak','turkish-walnut','american-walnut']);
const unitKinds=[['three',3],['two',2],['one',1]];
const deg=Math.PI/180;

function bounded(value,min,max){
  if(!Number.isFinite(value)||value<min||value>max)throw Error('arcInvalidDimensions');
  return value;
}

function unitDimensions(input,seats){
  const width=bounded(input?.width,630*seats,1350*seats);
  const depth=bounded(input?.depth,730,2000);
  const radius=bounded(input?.radius,width/2+70,24000);
  const edge=Math.sqrt(radius*radius-(width/2)**2);
  const rise=radius-edge,radialDepth=depth-rise;
  if(radialDepth<660||radialDepth>1300)throw Error('arcInsufficientDepth');
  return {width,depth,radius,edge,rise,radialDepth,seats,angle:2*Math.asin(width/(2*radius))/deg};
}

function makeUnit(core,t,dimensions,settings){
  const {width,radius,edge,seats,radialDepth}=dimensions;
  const {seatHeight,backHeight,seatFoam,pillows,fabric,finish}=settings;
  const color=swatches[fabric],seatBase=seatHeight-seatFoam;
  const pointsY=x=>Math.sqrt(radius*radius-(x-width/2)**2)-edge;
  const roundedEnd=110;
  const endScale=x=>Math.max(0,1-Math.min(x,width-x)/roundedEnd)**2;
  const band=(x0,x1,a,b,round=0)=>{
    const count=Math.min(52,Math.max(12,Math.ceil((x1-x0)/65)+1));
    const xs=Array.from({length:count},(_,i)=>x0+(x1-x0)*i/(count-1));
    return [...xs.map(x=>[x,pointsY(x)+a+round*endScale(x)]),
      ...xs.reverse().map(x=>[x,pointsY(x)+b-round*endScale(x)])];
  };
  const parts=[];
  function add(id,label,outline,z,thickness,extra={},yaw=0){
    const shape=core.makeOutline(outline);
    parts.push(core.validatePart({id,name:t(label),type:'outline',quantity:1,
      points:shape.points,x:shape.x,y:shape.y,thickness,
      pose:{origin:[shape.x,shape.y,z],rotation:[0,0,yaw]},material:t('upholsteredVolume'),fabrication:false,...extra}));
  }
  const tint={top:color,bottom:color};
  const backThickness=radialDepth>=820?170:145;
  const backFrom=radialDepth-backThickness;
  for(const [column,cx] of [width*.24,width*.76].entries())for(const [row,cy] of [120,radialDepth-135].entries()){
    const x=cx-29,y=pointsY(cx)+cy-29;
    parts.push(core.validatePart({id:'foot-'+column+'-'+row,name:t('sofaFoot'),type:'circle',diameter:58,
      material:t('material_'+finish),x,y,quantity:1,thickness:30,finish,fabrication:false,
      pose:{origin:[x,y,0],rotation:[0,0,0]}}));
  }
  add('plinth','arcPlinth',band(60,width-60,62,radialDepth-35,20),30,75,{finish,material:t('material_'+finish)});
  add('base','arcBase',band(8,width-8,8,radialDepth-8,54),105,seatBase-105,{faceColors:tint});
  add('back-shell','arcBackShell',band(8,width-8,backFrom+26,radialDepth-5,25),seatBase,backHeight+seatFoam,{faceColors:tint});
  const padding=64,interval=(width-2*padding)/seats;
  for(let seat=0;seat<seats;seat++){
    const a=padding+interval*seat+6,b=padding+interval*(seat+1)-6;
    add('seat-foam-'+seat,'arcSeatFoam',band(a,b,27,backFrom+22,42),seatBase,seatFoam,
      {fabrication:true,finish:'foam',material:t('cushionBlank'),faceColors:tint});
    add('back-foam-'+seat,'arcBackFoam',band(a,b,backFrom-32,radialDepth-45,20),seatHeight,backHeight-22,
      {fabrication:true,finish:'foam',material:t('cushionBlank'),faceColors:tint});
  }
  const accent={top:'#806755',bottom:'#806755'};
  const cushionSize=Math.min(360,backHeight-30,interval-32);
  const throwCount=seats===1?Math.min(1,pillows):Math.min(seats,pillows);
  for(let i=0;i<throwCount;i++){
    const center=padding+(width-2*padding)*(i+.5)/throwCount;
    const x=center-cushionSize/2,y=pointsY(center)+backFrom-55;
    parts.push(core.validatePart({id:'throw-'+i,name:t('throwPillow'),type:'rounded',quantity:1,
      width:cushionSize,height:cushionSize,radius:Math.min(47,cushionSize/4),material:t('cushionBlank'),
      finish:'foam',thickness:76,x,y,pose:{origin:[x,y,seatHeight],rotation:[90,0,0]},faceColors:accent}));
  }
  return parts;
}

export function buildCurvedSuite(core,t,input=curvedSuiteDefaults){
  const {seatHeight,backHeight,seatFoam,pillows,roomGap,fabric,finish,scope}=input;
  bounded(seatHeight,370,550);bounded(backHeight,240,570);bounded(seatFoam,80,170);bounded(roomGap,250,1600);
  if(!Number.isInteger(pillows)||pillows<0||pillows>4||!Object.hasOwn(swatches,fabric)||!finishKeys.has(finish)||
     !['suite','three','two','one'].includes(scope))throw Error('arcInvalidDimensions');
  const used=scope==='suite'?unitKinds:unitKinds.filter(([kind])=>kind===scope);
  const units=Object.fromEntries(used.map(([kind,seats])=>[kind,unitDimensions(input[kind],seats)]));
  const aisle=scope==='suite'?Math.max(1600,units.one.width+roomGap*1.6):0;
  const sides=scope==='suite'?units.three.width/2+roomGap+units.one.depth*.12:0;
  const layout=scope==='suite'?[['three',0,0,0],['two',0,-aisle,180],['one',-sides,-aisle/2,90],['one',sides,-aisle/2,-90]]:[[scope,0,0,0]];
  const parts=[],outlineParts=[];
  let offset=0;
  layout.forEach(([kind,x,y,yaw],index)=>{
    const dimensions=units[kind],unit=makeUnit(core,t,dimensions,input);
    const co=Math.cos(yaw*deg),si=Math.sin(yaw*deg);
    const name=t({three:'arcThree',two:'arcTwo',one:'arcOne'}[kind]);
    for(const part of unit){
      const [u,v,z]=part.pose.origin,local=u-dimensions.width/2;
      const pose={origin:[x+local*co-v*si,y+local*si+v*co,z],rotation:[...part.pose.rotation.slice(0,2),yaw]};
      const placed=core.validatePart({...part,id:'arc-'+index+'-'+part.id,x:offset+part.x,pose,
        furnitureUnit:{id:'arc-unit-'+index,name,seats:dimensions.seats}});
      parts.push(placed);
      if(placed.id.endsWith('-base'))outlineParts.push(placed);
    }
    offset+=dimensions.width+100;
  });
  return {parts,outlineParts,units};
}

export function fitCurvedRadius(width,depth,seats){
  bounded(width,630*seats,1350*seats);bounded(depth,790,2000);
  const rise=Math.max(35,Math.min(width*.15,depth-735));
  const half=width/2;
  return Math.ceil(Math.max(half+70,(half*half+rise*rise)/(2*rise)));
}
