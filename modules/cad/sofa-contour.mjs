// All lengths in mm. Style presets describe design envelopes, not supplier cut sheets.
export const collection=[
  ['pera','Pera','arc','tr',0,[[3,2350,900]]],
  ['venezia','Venezia','arc','it',1,[[3,2870,1170]]],
  ['bodrum','İnci','single','tr',0,[[1,840,810]]],
  ['capri','Capri','arc','it',2,[[2,1910,990]]],
  ['sedir','Sedir','suite','tr',0,[[3,2350,900],[2,1800,900],[1,840,810]]],
  ['riviera','Riviera','suite','it',3,[[3,2720,1080],[1,860,830],[1,860,830]]]
];
export function contourDefaults(id,seats){
  const chair=seats===1,deep=id==='venezia'||id==='riviera',small=id==='capri';
  return {curve:chair?35:deep?235:small?134:72,wrap:chair?138:small?205:deep?198:166,
    seatHeight:chair?425:deep?390:400,backHeight:chair?310:small?340:300,seatFoam:chair?96:138,
    metal:'gold',pillows:chair?0:seats===2?2:deep?3:4};
}
export function contourRanges(u){
  const n=u.seats,chair=n===1;
  return {width:chair?[765,1180]:n===2?[1630,2300]:[2150,3400],depth:chair?[760,1050]:[850,1470],
    curve:[20,Math.min(chair?115:450,u.depth-680)],wrap:chair?[105,155]:[135,225],
    seatHeight:chair?[400,490]:[360,500],backHeight:chair?[255,360]:[245,430],
    seatFoam:chair?[70,115]:[85,185],pillows:[0,chair?1:n===2?3:4]};
}
export const alloys={gold:'#c99c64',bronze:'#865739',nickel:'#c4c6c9'};
const sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
const band=sections=>[...sections.map(s=>s[0]),...sections.map(s=>s[1]).reverse()];
const pi=Math.PI;

// One swept back, a continuous bench and CNC outlines derived from the same sections.
export function contourParts(core,t,u,unit,offset){
  const {width:w,depth:d,seatHeight:seat,seatFoam,backHeight,seats:n,curve,wrap}=u;
  const chair=n===1,parts=[],{x,y,yaw,id}=unit,ca=Math.round(Math.cos(yaw*pi/180)),sa=Math.round(Math.sin(yaw*pi/180));
  const top=seat+backHeight,bottom=chair?seat+42:Math.max(130,seat-238),base=chair?seat-178:60;
  const tone=alloys[u.metal],metal={finish:'brushed-aluminium',faceColors:{top:tone,bottom:tone},fabrication:false};
  const furnitureUnit={id,seats:n,name:t(chair?'bergere':'sofaAssembly')+' '+(Number(id.split('-').at(-1))+1)};
  let row=0;
  function add(key,name,shape,px,py,z,thickness,props={},rotation=[0,0,0]){
    const [a,b,c]=rotation;
    const part=core.validatePart({id:id+'-'+key,name:t(name),material:t(props.finish==='plywood'?'plywoodStock':
      props.finish==='foam'?'cushionBlank':props.finish==='brushed-aluminium'?'contourFitting':'contourCover'),
      quantity:1,thickness,furnitureUnit,...shape,...props,x:offset,y:row,
      pose:{origin:[x+ca*px-sa*py,y+sa*px+ca*py,z],rotation:[a,b,c+yaw]}});
    row+=core.size(part).height+24;parts.push(part);
  }
  function outline(key,name,sections,z,h,extra){
    const shape=core.makeOutline(band(sections));
    add(key,name,shape,shape.x,shape.y,z,h,extra);
  }
  function post(key,cx,cy,diameter,h){
    add('foot-'+key,'sofaFoot',{type:'circle',diameter},cx-diameter/2,cy-diameter/2,0,h,metal);
  }
  // Arms return around tangent quarter-circles into the back.
  const edge=chair?17:4,r=wrap/2,turn=Math.max(r+60,Math.min(w*.225,chair?201:325));
  const c0=edge+r+turn,c1=w-c0,span=c1-c0;
  const rise=Math.min(curve*.52,span*.12),rear=d-r-rise,cy=rear-turn;
  const tip=Math.min(cy-34,chair?d*.19:d*.21+curve*.1);
  const pair=(x,y,vx,vy,q=r)=>[[x-vx*q,y-vy*q],[x+vx*q,y+vy*q]];
  function path(q){
    const left=sample(13,f=>{const a=(1-f)*pi/2;return pair(c0-turn*Math.sin(a),cy+turn*Math.cos(a),-Math.sin(a),Math.cos(a),q);});
    const across=sample(26,f=>pair(c0+span*f,rear+rise*Math.sin(pi*f)**2,0,1,q));
    return [pair(edge+r,tip,-1,0,q),...left,...across.slice(1),...left.slice(0,-1).reverse().map(s=>s.map(([a,b])=>[w-a,b])),pair(w-edge-r,tip,1,0,q)];
  }
  outline('skin-roll','arcBackShell',path(r),bottom,top-bottom,{fabrication:false});
  const railHeight=top-bottom;
  if(!chair)for(const sign of [-1,1]){
    const cx=sign<0?edge+r:w-edge-r;
    const ends=[tip-5,tip+5].map(yy=>pair(cx,yy,-1,0,r+edge));
    outline('skin-ring-'+(sign<0?'l':'r'),'contourTrim',ends,bottom,railHeight,metal);
  }
  const inset=chair?edge+17:wrap+edge+2,inner=w-2*inset;
  const retreat=chair?0:turn-r;
  const front=x=>curve*Math.sin(pi*(x-inset)/inner)**2;
  function rearEdge(x){
    if(chair)return d-40;
    const delta=Math.max(0,c0-x,x-c1);
    return delta>0?cy+Math.sqrt(Math.max(0,retreat*retreat-delta*delta))-2:
      rear-r+rise*Math.sin(pi*(x-c0)/span)**2-2;
  }
  const section=(a,b,margin=0,count=46)=>sample(count,f=>{
    const x=a+(b-a)*f;return [[x,front(x)+margin],[x,rearEdge(x)-margin]];
  });
  const shell={fabrication:false};
  outline('skin-seat','contourSeat',section(inset,w-inset),base,seat-base,shell);
  const ply={finish:'plywood'},z0=base+15,z1=seat-seatFoam-18;
  outline('core-seatDeck-0','seatDeck',section(inset+35,w-inset-35,32),z0,18,ply);
  if(z1>z0+18){
    outline('core-seatDeck-1','seatDeck',section(inset+35,w-inset-35,32),z1,18,ply);
    const divisions=Math.ceil((inner-170)/375);
    for(let j=0;j<=divisions;j++){
      const a=inset+85+(inner-170)*j/divisions;
      const y0=Math.max(front(a-9),front(a+9))+50,y1=Math.min(rearEdge(a-9),rearEdge(a+9))-50;
      add('core-rib-'+j,'sofaFrameBraces',{type:'panel',width:y1-y0,height:z1-z0-18},a-9,y0,z0+18,18,ply,[90,0,90]);
    }
  }
  for(let j=0;j<n;j++){
    const a=inset+22+j*(inner-44)/n,b=inset+22+(j+1)*(inner-44)/n;
    outline('core-seat-foam-'+j,'arcSeatFoam',section(a,b,20,20),seat-seatFoam,seatFoam,{finish:'foam'});
  }
  outline('core-back-shell','arcBackShell',path(12),bottom+42,railHeight-84,{finish:'plywood',fabrication:false});
  if(chair){
    for(let j=0;j<2;j++){
      const cx=j?w-12:12;
      for(const [k,yy] of [tip+58,cy-8].entries()){
        post(j+'-'+k,cx,yy,24,bottom+railHeight*.58);
        add('hardware-cross-'+j+'-'+k,'sofaFrameBraces',{type:'panel',width:155,height:24},j?w-167:12,yy-12,base+20,18,metal);
        add('hardware-pin-'+j+'-'+k,'contourPin',{type:'circle',diameter:16},j?w-78:12,yy-8,bottom+railHeight*.5+8,66,metal,[0,90,0]);
      }
    }
  }else{
    for(const j of [0,1]){
      const cx=inset+inner*(j?.79:.21);
      post(String(j),cx,(front(cx)+rearEdge(cx))/2,Math.min(390,inner*.27),base);
      const a=j?w-inset-105:inset-36;
      for(const [k,yy] of [tip+45,cy].entries())
        add('core-hardware-'+j+'-'+k,'sofaFrameBraces',{type:'panel',width:141,height:36},a,yy,bottom+20,12,metal);
    }
  }
  const pad=Math.min(340,backHeight-6,Math.floor((inner-80)/Math.max(1,u.pillows)));
  for(let j=0;j<u.pillows;j++){
    const side=j%2===0?1:-1,outer=Math.floor(j/2)===0;
    const width=outer?pad:Math.round(pad*.84);
    const cx=u.pillows===1||u.pillows===3&&j===2?w/2:w/2-side*(inner/2-60-pad*.53-(outer?0:pad*.83));
    // Keep loose cushions in front of the raised chair back as well.
    const stop=chair?d-wrap-rise:Math.min(rearEdge(cx-width*.50),rearEdge(cx+width*.50));
    const py=stop-6-(outer?0:92);
    add('throw-'+j,'contourThrow',{type:'rounded',width,height:width,radius:36},cx-width/2,py,seat,90,{finish:'foam'},[90,0,0]);
  }
  return parts;
}
