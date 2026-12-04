export const curvedSuiteDefaults=Object.freeze({
  three:Object.freeze({width:2840,depth:1280,radius:2650}),
  two:Object.freeze({width:1940,depth:1080,radius:2150}),
  one:Object.freeze({width:1040,depth:970,radius:970}),
  oneRight:Object.freeze({width:1040,depth:970,radius:970}),
  seatHeight:435,backHeight:365,seatFoam:125,pillows:2,roomGap:750,layoutRotation:0,
  fabric:'soft',fabricColor:'#c7a78d',pillowColor:'#806755',finish:'turkish-walnut',scope:'suite',pairedChairs:true
});

const swatches={soft:'#c7a78d',woven:'#88958a',boucle:'#dfd4bf'};
const finishKeys=new Set(['oak','turkish-walnut','american-walnut']);
const unitKinds=[['three',3],['two',2],['one',1],['oneRight',1]];
const deg=Math.PI/180;
const hexColor=/^#[0-9a-f]{6}$/i;
const mmByUnit={mm:1,'مم':1,'ملم':1,'мм':1,cm:10,'سم':10,'см':10,m:1000,'م':1000,'متر':1000,'м':1000};

export function parseCurvedMeasure(input){
  const text=String(input??'').trim().toLowerCase()
    .replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)-(digit<'۰'?0x660:0x6f0)));
  const match=text.length<=30&&/^((?:\d{1,3}(?:٬\d{3})+|\d+)(?:[.,٫]\d{1,4})?)\s*(mm|cm|m|مم|ملم|سم|متر|م|мм|см|м)?$/u.exec(text);
  if(!match||!match[2]&&/^\d{1,3},\d{3}$/.test(match[1]))throw Error('arcInvalidDimensions');
  const amount=Number(match[1].replaceAll('٬','').replace(/[,٫]/,'.'))*mmByUnit[match[2]||'mm'];
  if(!Number.isFinite(amount))throw Error('arcInvalidDimensions');
  return Number(amount.toFixed(4));
}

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
  const color=fabric==='custom'?settings.fabricColor:swatches[fabric],seatBase=seatHeight-seatFoam;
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
  const accentColor=settings.pillowColor??curvedSuiteDefaults.pillowColor;
  const accent={top:accentColor,bottom:accentColor};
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

function curvedLayout(input){
  const {seatHeight,backHeight,seatFoam,pillows,roomGap,fabric,finish,scope,layoutRotation=0,pairedChairs=true}=input;
  bounded(seatHeight,370,550);bounded(backHeight,240,570);bounded(seatFoam,80,170);bounded(roomGap,250,1600);
  if(!Number.isInteger(pillows)||pillows<0||pillows>4||!(fabric==='custom'?hexColor.test(input.fabricColor):Object.hasOwn(swatches,fabric))||
     !hexColor.test(input.pillowColor??curvedSuiteDefaults.pillowColor)||!finishKeys.has(finish)||
     !['suite','three','two','one'].includes(scope)||![0,90].includes(layoutRotation)||typeof pairedChairs!=='boolean')
    throw Error('arcInvalidDimensions');
  const used=scope==='suite'?unitKinds.filter(([kind])=>!pairedChairs||kind!=='oneRight'):unitKinds.filter(([kind])=>kind===scope);
  const units=Object.fromEntries(used.map(([kind,seats])=>[kind,unitDimensions(input[kind],seats)]));
  if(scope!=='suite')return {units,layout:[[scope,0,0,0]]};
  const second=pairedChairs?'one':'oneRight';
  const aisle=Math.max(1600,Math.max(units.one.width,units[second].width)+roomGap*1.6);
  const center=Math.max(units.three.width,units.two.width)/2+roomGap;
  const layout=[['three',0,0,0],['two',0,-aisle,180],
    ['one',-(center+units.one.depth*.12),-aisle/2,90],[second,center+units[second].depth*.12,-aisle/2,-90]];
  return {units,layout:layoutRotation===90?layout.map(([kind,x,y,yaw])=>
    [kind,-y,x,yaw===180?-90:yaw+90]):layout};
}

// Nominal envelopes cover the backs, upholstery and supports as well as the base outlines.
function occupiedFloor({units,layout}){
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const [kind,x,y,yaw] of layout){
    const {width,depth}=units[kind],half=width/2;
    const [minX,maxX,minY,maxY]=yaw===0?[x-half,x+half,y,y+depth]:
      yaw===180?[x-half,x+half,y-depth,y]:yaw===90?[x-depth,x,y-half,y+half]:[x,x+depth,y-half,y+half];
    left=Math.min(left,minX);right=Math.max(right,maxX);top=Math.min(top,minY);bottom=Math.max(bottom,maxY);
  }
  return {left,top,width:right-left,depth:bottom-top};
}

export function buildCurvedSuite(core,t,input=curvedSuiteDefaults){
  const arrangement=curvedLayout(input),{units,layout}=arrangement;
  const parts=[],outlineParts=[];
  let offset=0;
  layout.forEach(([kind,x,y,yaw],index)=>{
    const dimensions=units[kind],unit=makeUnit(core,t,dimensions,input);
    const co=Math.cos(yaw*deg),si=Math.sin(yaw*deg);
    const name=t({three:'arcThree',two:'arcTwo',one:units.oneRight?'arcOneLeft':'arcOne',oneRight:'arcOneRight'}[kind]);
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
  return {parts,outlineParts,units,roomBounds:occupiedFloor(arrangement)};
}

export function fitCurvedRadius(width,depth,seats){
  bounded(width,630*seats,1350*seats);bounded(depth,730,2000);
  const half=width/2;
  const minRadius=Math.ceil(half+70),maxRadius=24000;
  const riseAt=radius=>radius-Math.sqrt(radius**2-half**2);
  const radiusFor=rise=>(half**2+rise**2)/(2*rise);
  const shallowest=riseAt(maxRadius),deepest=riseAt(minRadius);
  const minimumRise=Math.max(shallowest,depth-1300),maximumRise=Math.min(deepest,depth-660);
  if(minimumRise>maximumRise)throw Error('arcInsufficientDepth');
  const lower=Math.max(minRadius,Math.ceil(radiusFor(maximumRise)));
  const upper=Math.min(maxRadius,Math.floor(radiusFor(minimumRise)));
  if(lower>upper)throw Error('arcInsufficientDepth');
  const preferred=Math.max(minimumRise,Math.min(maximumRise,width*.15,depth-735));
  const radius=Math.min(upper,Math.max(lower,Math.round(radiusFor(preferred))));
  unitDimensions({width,depth,radius},seats);
  return radius;
}

export function curvedFloorPlan(core,outlineParts){
  const polygons=outlineParts.map(part=>{
    const [x,y]=part.pose.origin,angle=part.pose.rotation[2]*deg;
    const c=Math.cos(angle),s=Math.sin(angle);
    return core.partVertices(part).map(([u,v])=>[x+c*u-s*v,y+s*u+c*v]);
  });
  const points=polygons.flat(),xs=points.map(([x])=>x),ys=points.map(([,y])=>y);
  const left=Math.min(...xs),top=Math.min(...ys);
  return {polygons,left,top,width:Math.max(...xs)-left,depth:Math.max(...ys)-top};
}

export function recommendCurvedRoomFit(settings,room){
  const {width,depth,clearance}=room;
  bounded(width,1000,20000);bounded(depth,1000,20000);bounded(clearance,0,1500);
  if(settings.scope!=='suite')throw Error('arcInvalidDimensions');
  const original=curvedLayout(settings),orientation=settings.layoutRotation??0;
  const scaled=(factor,gap)=>{
    const dimensions=Object.fromEntries(Object.entries(original.units).map(([kind,current])=>{
      if(factor===1)return [kind,settings[kind]];
      const width=Math.max(630*current.seats,Math.floor(current.width*factor));
      const half=width/2;
      const minRise=24000-Math.sqrt(24000**2-half**2);
      const maxRise=Math.min(2000-Math.max(660,current.radialDepth*factor),(half+70)-Math.sqrt((half+70)**2-half**2));
      const rise=Math.min(maxRise,Math.max(minRise,current.rise*factor));
      const radius=Math.min(24000,Math.ceil((half**2+rise**2)/(2*rise)));
      const radialDepth=Math.max(660,current.radialDepth*factor);
      const depth=Math.min(2000,Math.max(730,Math.ceil(radialDepth+radius-Math.sqrt(radius**2-half**2))));
      return [kind,{width,depth,radius}];
    }));
    return {...settings,...dimensions,roomGap:gap};
  };
  function measure(factor,gap){
    const proposal={...scaled(factor,gap),layoutRotation:orientation};
    const plan=occupiedFloor(curvedLayout(proposal));
    const currentWidth=Math.ceil(plan.width),currentDepth=Math.ceil(plan.depth);
    const fits=(w,d)=>w+clearance*2<=width&&d+clearance*2<=depth;
    if(!fits(currentWidth,currentDepth)&&fits(currentDepth,currentWidth)){
      return {settings:{...proposal,layoutRotation:90-orientation},
        occupiedWidth:currentDepth,occupiedDepth:currentWidth,fits:true};
    }
    return {settings:proposal,occupiedWidth:currentWidth,occupiedDepth:currentDepth,fits:fits(currentWidth,currentDepth)};
  }
  const current=measure(1,settings.roomGap);
  if(current.fits)return {...current,kind:current.settings.layoutRotation===orientation?'current':'rotate'};
  const sameSize=measure(1,250);
  if(sameSize.fits){
    let best=sameSize,low=250,high=settings.roomGap;
    while(high-low>=1){
      const gap=Math.floor((low+high+1)/2),trial=measure(1,gap);
      if(trial.fits){best=trial;low=gap;}else high=gap-1;
    }
    return {...best,kind:'spacing'};
  }
  let best=measure(0,250);
  if(!best.fits)return {...best,kind:'unfit'};
  let low=0,high=1000;
  while(high-low>1){
    const step=Math.floor((low+high)/2),trial=measure(step/1000,250);
    if(trial.fits){best=trial;low=step;}else high=step;
  }
  return {...best,kind:'compact'};
}
