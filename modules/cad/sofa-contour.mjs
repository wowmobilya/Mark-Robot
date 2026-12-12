import {addMounts} from './sofa-mounts.mjs?v=614';

// All lengths in mm. Style presets describe design envelopes, not supplier cut sheets.
export const collection=[
  ['pera','Pera','arc','tr',0,[[3,2350,900]]],
  ['venezia','Venezia','arc','it',1,[[3,2870,1170]]],
  ['bodrum','İnci','single','tr',0,[[1,840,810]]],
  ['capri','Capri','arc','it',2,[[2,1910,990]]],
  ['sedir','Sedir','suite','tr',0,[[3,2350,900],[2,1800,900],[1,840,810]]],
  ['riviera','Riviera','suite','it',3,[[3,2720,1080],[1,860,830],[1,860,830]]],
  ['elegant','Elegant','suite','tr',6,[[3,2460,990],[3,2460,990],[1,920,875],[1,920,875]]]
];
export function contourDefaults(id,seats){
  const chair=seats===1,deep=id==='venezia'||id==='riviera',small=id==='capri';
  if(id==='elegant')return {curve:chair?34:25,wrap:chair?181:254,seatHeight:chair?420:410,
    backHeight:chair?276:342,seatFoam:chair?110:145,metal:'bronze',pillows:chair?1:4,channels:chair?0:9};
  return {curve:chair?35:deep?235:small?134:72,wrap:chair?138:small?205:deep?198:166,
    seatHeight:chair?425:deep?390:400,backHeight:chair?310:small?340:300,seatFoam:chair?96:138,
    metal:'gold',pillows:chair?0:seats===2?2:deep?3:4};
}
export function contourRanges(u){
  const n=u.seats,chair=n===1,elegant=Object.hasOwn(u,'channels');
  return {width:chair?[765,1180]:n===2?[1630,2300]:[2150,3400],depth:chair?[760,1050]:[850,1470],
    curve:[20,Math.min(chair?115:elegant?180:450,u.depth-680)],
    wrap:elegant?(chair?[145,205]:[200,295]):chair?[105,155]:[135,225],
    ...(!chair&&elegant?{channels:[6,12]}:{}),
    seatHeight:chair?[400,490]:[360,500],backHeight:chair?[255,360]:[245,430],
    seatFoam:chair?[70,115]:[85,185],pillows:[0,chair?1:n===2?3:4]};
}
export const alloys={gold:'#c99c64',bronze:'#865739',nickel:'#c4c6c9'};
const sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
const boundary=sections=>[...sections.map(s=>s[0]),...sections.map(s=>s[1]).reverse()];
const pi=Math.PI;

// Clip to the actual lower-deck polyline, including any intermediate vertex
// between the two sides of a strap. An endpoint-only test misses arc peaks.
function webSupport(deck,width,vertexLimit){
  if(![40,50,60,70,80].includes(width))throw Error('badGeometry');
  const rail=45,clearance=25,edge=30;
  const start=deck[0][0][0]+edge,span=deck.at(-1)[0][0]-edge-start;
  // Two paired stations per strap plus the projecting ends of each rail.
  const count=Math.min(Math.floor((vertexLimit-4)/4),Math.floor((span+clearance)/(width+clearance)));
  if(count<2)throw Error('badGeometry');
  const pitch=(span-width)/(count-1);
  function at(x){
    const j=deck.findIndex(([p])=>p[0]>=x),a=deck[j-1],b=deck[j];
    const f=(x-a[0][0])/(b[0][0]-a[0][0]);
    return a.map((p,k)=>[x,p[1]+(b[k][1]-p[1])*f]);
  }
  const front=[],rear=[],strips=[];
  function station([[x,a],[,b]],left=a,right=b){
    // Locally ease steep returns. Both corners of the straight strap must
    // bear on each 45 mm rail, even at the tightest part of a swept seat.
    const y0=Math.max(a,left-15),y1=Math.min(b,right+15);
    front.push([[x,y0],[x,y0+rail]]);
    rear.push([[x,y1-rail],[x,y1]]);
  }
  station(at(start-12));
  for(let i=0;i<count;i++){
    const x=start+i*pitch,p=at(x),q=at(x+width);
    const segment=[p,q,...deck.filter(([a])=>a[0]>x&&a[0]<x+width)];
    const lo=Math.max(...segment.map(([a])=>a[1])),hi=Math.min(...segment.map(([,b])=>b[1]));
    if(hi-lo<=2*rail)throw Error('badGeometry');
    station(p,lo,hi);station(q,lo,hi);
    strips.push({x,y:lo+5,length:hi-lo-10});
  }
  station(at(start+span+12));
  // Place braces directly beneath supported strips at both ends and keep
  // the intermediate span within the same nominal limit as the hard deck.
  const bays=Math.ceil((count-1)/Math.max(1,Math.floor(375/pitch)));
  const ribs=sample(bays,f=>strips[Math.round(f*(count-1))]);
  return {front,rear,strips,ribs};
}

// One swept back, a continuous bench and CNC outlines derived from the same sections.
export function contourParts(core,t,u,unit,offset,band,mount){
  const {width:w,depth:d,seatHeight:seat,seatFoam,backHeight,seats:n,curve,wrap}=u;
  const chair=n===1,parts=[],{x,y,yaw,id}=unit,ca=Math.round(Math.cos(yaw*pi/180)),sa=Math.round(Math.sin(yaw*pi/180));
  const elegant=Object.hasOwn(u,'channels');
  if(elegant&&chair&&u.channels!==0)throw Error('badGeometry');
  const top=seat+backHeight,bottom=elegant?seat-(chair?45:196):chair?seat+42:Math.max(130,seat-238);
  const base=mount?.height??(elegant?(chair?24:38):chair?seat-178:60);
  const tone=alloys[u.metal],metal={finish:'brushed-aluminium',faceColors:{top:tone,bottom:tone},fabrication:false};
  const furnitureUnit={id,seats:n,name:t(chair?'bergere':'sofaAssembly')+' '+(Number(id.split('-').at(-1))+1)};
  let row=0;
  function add(key,name,shape,px,py,z,thickness,props={},rotation=[0,0,0]){
    const [a,b,c]=rotation;
    const part=core.validatePart({id:id+'-'+key,name:t(name),material:t(props.finish==='turkish-walnut'?'sofaFoot':props.finish==='plywood'?'plywoodStock':
      props.finish==='foam'?'cushionBlank':props.finish==='brushed-aluminium'?'contourFitting':'contourCover'),
      quantity:1,thickness,furnitureUnit,...shape,...props,...(elegant?{fabrication:false}:{}),x:offset,y:row,
      pose:{origin:[x+ca*px-sa*py,y+sa*px+ca*py,z],rotation:[a,b,c+yaw]}});
    // Continue the seat's channel rhythm around both swept arm returns.
    if(elegant&&(key==='skin-seat'||key==='skin-roll'))part.channels=u.channels+(key==='skin-roll'&&!chair?5:0);
    row+=core.size(part).height+24;parts.push(part);
  }
  function outline(key,name,sections,z,h,extra){
    const shape=core.makeOutline(boundary(sections));
    add(key,name,shape,shape.x,shape.y,z,h,extra);
  }
  function post(key,cx,cy,diameter,h){
    add('foot-'+key,'sofaFoot',{type:'circle',diameter},cx-diameter/2,cy-diameter/2,0,h,metal);
  }
  // Arms return around tangent quarter-circles into the back.
  const edge=chair?17:elegant?8:4,r=wrap/2,turn=Math.max(r+60,Math.min(w*.225,chair?201:325));
  const c0=edge+r+turn,c1=w-c0,span=c1-c0;
  const rise=Math.min(curve*.52,span*.12),rear=d-r-rise,cy=rear-turn;
  const tip=Math.min(cy-34,elegant?(chair?d*.28:d*.16):chair?d*.19:d*.21+curve*.1);
  const pair=(x,y,vx,vy,q=r)=>[[x-vx*q,y-vy*q],[x+vx*q,y+vy*q]];
  function path(q){
    const left=sample(13,f=>{const a=(1-f)*pi/2;return pair(c0-turn*Math.sin(a),cy+turn*Math.cos(a),-Math.sin(a),Math.cos(a),q+(elegant&&!chair&&q===r?edge*(1-f):0));});
    const across=sample(26,f=>pair(c0+span*f,rear+rise*Math.sin(pi*f)**2,0,1,q));
    return [pair(edge+r,tip,-1,0,q),...left,...across.slice(1),...left.slice(0,-1).reverse().map(s=>s.map(([a,b])=>[w-a,b])),pair(w-edge-r,tip,1,0,q)];
  }
  outline('skin-roll','arcBackShell',path(r),bottom,top-bottom,{fabrication:false});
  const railHeight=top-bottom;
  if(!chair&&!elegant)for(const sign of [-1,1]){
    const cx=sign<0?edge+r:w-edge-r;
    const ends=[tip-5,tip+5].map(yy=>pair(cx,yy,-1,0,r+edge));
    outline('skin-ring-'+(sign<0?'l':'r'),'contourTrim',ends,bottom,railHeight,metal);
  }
  const inset=elegant?(chair?0:r+edge):chair?edge+17:wrap+edge+2,inner=w-2*inset;
  const retreat=chair?0:turn-r;
  const front=x=>curve*Math.sin(pi*(x-inset)/inner)**2;
  function rearEdge(x){
    if(elegant){
      const radius=chair?Math.min(w*.28,230):turn;
      const delta=Math.max(0,radius+inset-x,x+inset+radius-w);
      return d-(chair?22:r)-radius+Math.sqrt(Math.max(0,radius*radius-delta*delta));
    }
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
  const elastic=band&&band.id!=='deck',gauge=2;
  const ply=elastic?{finish:'plywood',fabrication:false}:{finish:'plywood'};
  const z0=mount?base:base+15,z1=seat-seatFoam-18-(elastic?gauge:0);
  const deck=section(inset+35,w-inset-35,32);
  outline('core-seatDeck-0','seatDeck',deck,z0,18,ply);
  if(elastic){
    if(z1<=z0+18)throw Error('badGeometry');
    const {width,label}=band;
    const {front,rear,strips,ribs}=webSupport(deck,width,core.limits.vertices);
    outline('core-webRail-front','sofaFrameRails',front,z1,18,ply);
    outline('core-webRail-rear','sofaFrameRails',rear,z1,18,ply);
    for(const [j,s] of ribs.entries()){
      add('core-rib-'+j,'sofaFrameBraces',{type:'panel',width:s.length,height:z1-z0-18},
        s.x+width/2-9,s.y,z0+18,18,ply,[90,0,90]);
    }
    for(const [j,s] of strips.entries()){
      add('core-band-'+j,'elasticWebbing',{type:'panel',width,height:s.length},s.x,s.y,z1+18,gauge,
        {finish:'webbing',material:label||t('elasticWebbing'),fabrication:false,
          webbing:{axis:'y',width,gap:0,endAllowance:0}});
    }
  }else if(z1>z0+18){
    outline('core-seatDeck-1','seatDeck',deck,z1,18,ply);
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
  if(mount)addMounts(add,deck,mount,tone);
  if(elegant&&!mount){
    const width=chair?w*.72:inner*.175;
    for(const [j,f] of (chair?[.5]:[.18,.82]).entries()){
      const cx=inset+inner*f;
      const start=curve+92,end=Math.min(rearEdge(cx-width/2),rearEdge(cx+width/2))-78;
      add('foot-'+j,'sofaFoot',{type:'rounded',width,height:end-start,radius:chair?110:20},
        cx-width/2,start,0,base,{finish:'turkish-walnut'});
    }
  }else if(chair&&!elegant){
    for(let j=0;j<2;j++){
      const cx=j?w-12:12;
      for(const [k,yy] of [tip+58,cy-8].entries()){
        if(mount)add('hardware-upright-'+j+'-'+k,'sofaFrameBraces',{type:'circle',diameter:24},
          cx-12,yy-12,base+20,bottom+railHeight*.58-base-20,metal);
        else post(j+'-'+k,cx,yy,24,bottom+railHeight*.58);
        add('hardware-cross-'+j+'-'+k,'sofaFrameBraces',{type:'panel',width:155,height:24},j?w-167:12,yy-12,base+20,18,metal);
        add('hardware-pin-'+j+'-'+k,'contourPin',{type:'circle',diameter:16},j?w-78:12,yy-8,bottom+railHeight*.5+8,66,metal,[0,90,0]);
      }
    }
  }else if(!elegant){
    for(const j of [0,1]){
      const cx=inset+inner*(j?.79:.21);
      if(!mount)post(String(j),cx,(front(cx)+rearEdge(cx))/2,Math.min(390,inner*.27),base);
      const a=j?w-inset-105:inset-36;
      for(const [k,yy] of [tip+45,cy].entries())
        add('core-hardware-'+j+'-'+k,'sofaFrameBraces',{type:'panel',width:141,height:36},a,yy,bottom+20,12,metal);
    }
  }
  if(elegant){
    const pad=Math.min(chair?315:380,backHeight+42,w-2*(edge+wrap+35));
    for(let j=0;j<u.pillows;j++){
      const side=j%2?1:-1,ball=j===2&&u.pillows===4;
      const width=ball?Math.min(213,pad*.69):j===3?pad*.91:pad;
      const cx=chair||u.pillows===1||j===2&&!ball?w/2:
        w/2+side*(w/2-edge-wrap-width*.55-(j<2?34:pad*.72));
      const rear=d-wrap-rise-(chair?24:82);
      if(ball){
        const radius=width/2,cy=rear-pad*.57-radius;
        outline('throw-'+j,'contourThrow',[[[cx-radius,cy-radius],[cx-radius,cy+radius]],
          [[cx+radius,cy-radius],[cx+radius,cy+radius]]],seat-15,width,{finish:'foam'});
      }else{
        const tilt=chair?0:side*(j<2?12:-5),theta=tilt*pi/180;
        add('throw-'+j,'contourThrow',{type:'rounded',width,height:chair?width*.68:width,radius:36},
          cx-width/2*Math.cos(theta),rear-width/2*Math.sin(theta)-(j>1?68:0),seat-13,
          chair?95:124,{finish:'foam'},[82,0,tilt]);
      }
    }
    return parts;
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
