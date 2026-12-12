// Supplier images establish part families. These envelopes are only for visual
// review. They never become holes, CAM features, or measured shop dimensions.
import {fittingRows} from './sofa-fittings.mjs?v=608';
import {fittingSize} from './sofa-fitting-mesh.mjs?v=610';

export function site(id){
  if(id===363)return 'center';
  if([364,367,368].includes(id))return 'feet';
  if([314,315,316,318,365,366,369].includes(id))return 'base';
  if(id===287)return 'bed';
  if([288,289,291,372,373].includes(id))return 'recline';
  if(id===290)return 'front';
  if(id===370)return 'piston';
  if([296,302,303,304,305,317,325,326,327,339,340,341].includes(id))return 'slide';
  if(id<=312)return 'head';
  if(id===313)return 'chain';
  if(id<=329||id===335||id===336)return 'arm';
  if(id===330)return 'table';
  if(id<=342)return 'back';
  if(id<=350)return 'joint';
  if([351,354,358,359,360,371].includes(id))return 'console';
  if(id===352||id===353)return 'tray';
  if(id===355)return 'lamp';
  if([356,357,378].includes(id))return 'audio';
  if(id===361)return 'massage';
  if(id===362)return 'lift';
  return ({374:'button',375:'strip',376:'staples',377:'clip'})[id];
}
// A new choice replaces an alternative, but never discard another saved line on load.
export function alternate(id,other){
  if(id===other)return false;
  const a=site(id),b=site(other);
  if(a===b)return true;
  return [['recline','bed','base','slide'],['feet','base'],['center','base'],['tray','console']].some(group=>group.includes(a)&&group.includes(b));
}
export function preselect(d,i,id){
  if(id===363)return 2;
  return site(id)==='feet'&&d.id!=='curved'&&!d.units[i].wrap?4:1;
}
export const canCouple=d=>['left','right','u'].includes(d.id)&&
  d.units.slice(1).reduce((a,u)=>a+u.depth,0)<=d.units[0].width;
export function applyKit(d,i,choices){
  const u=d.units[i],old=d.fittings?.[i]||{};
  if(Object.keys(choices).length){
    (d.fittings??={})[i]={...choices};
    if(canCouple(d)&&Object.keys(choices).some(k=>site(+k)==='joint'&&!old[k])){
      d.coupled=true;d.gap=0;
    }
    if(choices[363])u.footHeight=Math.max(140,u.footHeight);
    if(!u.wrap&&d.id!=='curved'&&[364,367,368].some(k=>choices[k]&&!old[k])){
      u.footHeight=choices[368]&&u.footHeight===200?200:160;
    }
  }else if(d.fittings){
    delete d.fittings[i];if(!Object.keys(d.fittings).length)delete d.fittings;
  }
}
const overlaps=(a,b)=>a.at.every((v,i)=>Math.abs(v-b.at[i])<(a.size[i]+b.size[i])*.5-.01);
function localBase(part,unit){
  const [x,y,z]=part.pose.origin,angle=unit.yaw*Math.PI/180;
  const c=Math.round(Math.cos(angle)),s=Math.round(Math.sin(angle));
  return [c*(x-unit.x)+s*(y-unit.y),c*(y-unit.y)-s*(x-unit.x),z];
}

// Use the same paired outline as sculptMesh. Its straight arms terminate at
// the tangent to the turn, and the centre run follows the actual back curve.
// Work in unit space even on rotated chairs in multi-piece arrangements.
function rollProfile(parts,unit){
  const shell=parts.find(p=>p.id===unit.id+'-skin-roll');
  if(!shell||!parts.some(p=>p.id===unit.id+'-core-back-shell'))return;
  const [left,tip,bottom]=localBase(shell,unit);
  const stations=shell.points.slice(0,shell.points.length/2).map(([a,b],i)=>{
    const [q,r]=shell.points.at(-i-1);
    return {x:left+(a+q)/2,z:tip+(b+r)/2,width:Math.hypot(a-q,b-r),back:Math.abs(a-q)<.001};
  });
  const back=stations.filter(p=>p.back);
  if(back.length<2)return;
  let length=0;
  if(shell.channels)for(const [i,p] of stations.entries()){
    if(i)length+=Math.hypot(p.x-stations[i-1].x,p.z-stations[i-1].z);
  }
  const pitch=shell.channels?length/shell.channels:0;
  return {bottom,top:bottom+shell.thickness,tip,end:stations[1].z,pitch,
    radius:shell.channels===undefined?0:Math.min(shell.thickness*.44,stations[0].width*.47,pitch?pitch*.47:Infinity),
    x:stations[0].x,width:stations[0].width,back};
}
function onRoll(roll,u,kind,id,size,qty,add){
  if(!roll)return;
  const [w,h,d]=size,{top,bottom,back}=roll;
  if(['arm','console','audio','tray','lamp'].includes(kind)){
    // Keep the footprint clear of the decorative end ring and curved return.
    const start=roll.tip+10,end=roll.end-5;
    const side=kind==='audio'&&id!==378;
    const rotate=side||w>roll.width||kind==='arm'&&w>d;
    const across=rotate?d:w,along=rotate?w:d;
    if(across>roll.width||along>end-start||h>top-bottom-84)return;
    let z=(start+end)/2;
    // The top of a channelled arm is locally flat only at the crests.
    // Centre accessories there instead of bridging a recessed seam.
    if(roll.pitch&&kind!=='arm'&&!side){
      const min=Math.max(roll.tip+roll.radius,start+along/2);
      const n=Math.max(0,Math.ceil((min-roll.tip)/roll.pitch-.5));
      z=roll.tip+(n+.5)*roll.pitch;
      if(z+along/2>end||along>=roll.pitch)return;
    }else if(z-roll.tip<roll.radius)return;
    for(const right of [true,false]){
      const inset=side?roll.x-roll.width/2+across/2:roll.x;
      const y=kind==='arm'||side?(bottom+top)/2:
        kind==='console'||id===378?top-h/2+3:top+h/2;
      add(right?u.width-inset:inset,y,z,[across,h,along],rotate?(right?90:-90):right?0:180);
    }
    return;
  }
  if(!['head','chain','back','massage'].includes(kind)||h>top-bottom||d>roll.width)return;
  const first=back[0].x,last=back.at(-1).x;
  const count=Math.min(qty,u.seats*(kind==='head'?2:1),Math.floor((last-first)/w));
  for(let j=0;j<count;j++){
    const x=first+(last-first)*(j+.5)/count;
    const k=back.findIndex(p=>p.x>=x),a=back[k-1],b=back[k];
    const slope=(b.z-a.z)/(b.x-a.x),z=a.z+slope*(x-a.x);
    const turn=Math.atan(slope),c=Math.cos(turn),s=Math.abs(Math.sin(turn));
    const extent=[c*w+s*d,h,s*w+c*d];
    if(x-extent[0]/2<first||x+extent[0]/2>last)continue;
    const y=kind==='head'||kind==='chain'?top-42-h/2:kind==='massage'?(top+u.seatHeight)/2:bottom+42+h/2;
    if(y+h/2>top||y-h/2<bottom)continue;
    const face=kind==='massage'?12+d/2:0;
    if(face+d/2>roll.width/2)continue;
    add(x+Math.sin(turn)*face,y,z-c*face,extent,turn*180/Math.PI);
  }
}
// Local coordinates: left to right, floor up, front towards the back.
// The same poses used by the editor turn these into world coordinates.
function onSeat(parts,unit,kind,size,qty,add){
  // Tufting buttons sit on the centre of a seat section, while the fabric
  // profile follows the underside of the lower deck, clear of its front edge.
  const button=kind==='button';
  const part=parts.find(p=>p.id===unit.id+(button?'-skin-seat':'-core-seatDeck-0'));
  if(!part?.points)return;
  const [left,front,bottom]=localBase(part,unit);
  const [w,h,d]=size,half=part.points.length/2;
  const path=part.points.slice(0,half),width=path.at(-1)[0];
  const count=Math.min(unit.seats,qty,Math.floor(width/w));
  for(let j=0;j<count;j++){
    const f=(j+.5)/count;
    let fraction=f;
    if(button&&part.channels){
      const crest=f>.5?Math.ceil(f*part.channels)-1:Math.floor(f*part.channels);
      fraction=(crest+.5)/part.channels;
    }
    const index=fraction*(half-1),k=part.channels?Math.floor(index):Math.round(index);
    const t=part.channels?index-k:0;
    const lerp=(a,b)=>a+(b-a)*t;
    const next=path[Math.min(k+1,half-1)];
    const x=lerp(path[k][0],next[0]),a=lerp(path[k][1],next[1]);
    const b=lerp(part.points.at(-k-1)[1],part.points.at(-k-2)[1]);
    if(x<w/2||x+w/2>width)continue;
    if(button){
      const sag=Math.min(11,part.thickness*.0425)*.65*(2*x/width-1)**4;
      add(left+x,bottom+part.thickness-sag+h/2,front+(a+b)/2);
    }else{
      // Include neighbouring stations so the entire straight strip rests on the panel.
      const pad=w/2+width/(half-1);
      const along=path.filter(([px])=>Math.abs(px-x)<=pad);
      const min=Math.max(...along.map(p=>p[1]))+5;
      if(min+d<=b)add(left+x,bottom-h/2,front+min+d/2);
    }
  }
}
export function planFittings(design,data){
  const instances=[],rows=[],hidden=[],occupied=new Map(),profiles=new Map();
  for(const f of fittingRows(design)){
    const i=f.unit-1,u=design.units[i],unit=data.units[i],id=f.id,kind=site(id);
    const {width:w,depth:d,arm,rail,stock,seats:n,footHeight:leg}=u;
    const curve=!!u.wrap,arc=design.id==='curved',standard=!arc&&!curve;
    const span=standard?w-2*arm:w-(curve?2*u.wrap:200);
    const seat=unit.seatHeight,top=seat+(standard?u.backCushionHeight:u.backHeight);

    const row={id,unit:i+1,qty:f.qty,site:kind,shown:0,status:'preview',drilling:'no-template'};
    rows.push(row);
    if(kind==='center'){row.shown=2;continue;}
    const slots=occupied.get(i)??[];occupied.set(i,slots);
    if(rows.some(r=>r.unit===f.unit&&r.shown&&alternate(id,r.id))){row.status='conflict';continue;}
    const size=fittingSize(id).slice(),[W,H,D]=size;
    if(kind==='joint'){
      if(!design.coupled||design.gap!==0||!canCouple(design)){row.status='standalone';continue;}
      for(const [k,wing] of data.units.entries()){
        if(!k||i&&k!==i||wing.top!==data.units[0].bottom)continue;
        const edge=Math.max(wing.left,data.units[0].left);
        const length=Math.min(wing.right,data.units[0].right)-edge;
        if(length<Math.max(2*D,120))continue;
        const y=Math.min(leg,design.units[0].footHeight,design.units[k].footHeight)+H/2;
        for(const fraction of [.32,.68]){
          if(row.shown>=f.qty)break;
          const at=[edge+length*fraction,y,wing.top];
          if(instances.some(p=>p.seam===k&&Math.abs(at[0]-p.at[0])<D))continue;
          instances.push({key:'fit-'+i+'-'+id+'-'+row.shown,id,unit:i,seam:k,angle:90,at,size});
          row.shown++;
        }
      }
      if(row.shown<f.qty)row.status=row.shown?'partial':'conflict';
      continue;
    }
    const slot=(j,max,start,end)=>start+(end-start)*(j+.5)/Math.min(max,f.qty);
    const bay=j=>slot(j,n,(w-span)/2,(w+span)/2);
    const positions=[];
    function add(x,y,z,extent=size,turn=0,replace=[]){
      if(positions.length>=f.qty)return;
      const [a,b,c]=extent;
      if(![x,y,z,turn,...extent].every(Number.isFinite)||extent.some(v=>!(v>0))||y<b/2-.1||x-a/2<-.1||x+a/2>w+.1||z-c/2<-.1||z+c/2>d+.1)return;
      const p={at:[x,y,z],size:extent};
      if([...slots,...positions].some(q=>overlaps(q,p))){row.status='conflict';return;}
      positions.push({...p,turn,replace});
    }
    const x=w/2,z=d/2,base=leg+rail;
    const rear=standard?d-stock:d-60;
    const armH=seat+u.armRise;
    if(curve&&(kind==='button'||kind==='strip')){
      onSeat(data.parts,unit,kind,size,f.qty,add);
    }else if(curve){
      if(!profiles.has(i))profiles.set(i,rollProfile(data.parts,unit));
      onRoll(profiles.get(i),u,kind,id,size,f.qty,add);
      if(positions.length)row.requiresSubstrate=true;
    }else switch(kind){
      case 'feet':{
        if(!standard||![160,...(id===368?[200]:[])].includes(leg))break;
        const feet=data.parts.filter(p=>p.id.startsWith(unit.id+'-sofaFoot-'));
        const edge=feet.slice(0,2).concat(feet.slice(-2));
        if(edge.length!==4)break;
        for(let k=0;k<4;k++){
          const right=k>=2,back=k%2;
          const ax=(right?w-arm:arm)+(right?-1:1)*Math.max(W/2,stock/2);
          const az=back?d-D/2:D/2;
          add(ax,leg/2,az,[W,leg,D],back?180:0,[edge[k].id]);
        }
        break;
      }
      case 'base':{
        if(!standard||n!==1||W>span||D>d)break;
        const stand=[365,366,369].includes(id);
        const feet=data.parts.filter(p=>p.id.startsWith(unit.id+'-sofaFoot-')).map(p=>p.id);
        if(stand)add(x,leg/2,z,[W,leg,D],0,feet);
        else if(H<=leg)add(x,leg-H/2,z);
        break;
      }
      case 'bed': // DR-01 requires a dedicated fold-out chassis, not an upholstered fixed deck.
      case 'lift': // A separate TV cabinet is required.
      case 'staples': // A coil is a consumable, not an installed assembly.
      case 'clip': // A zig-zag spring frame is distinct from plywood and elastic webbing.
        break;
      case 'recline':case 'piston':
        if(standard&&n===1&&W<=span&&D<d)add(x,leg+H/2,z);
        break;
      case 'front':
        if(standard&&W<=span)add(x,Math.max(H/2,base-H/2),D/2);
        break;
      case 'table':case 'slide':
        if(standard&&W<=span)for(let j=0;j<n;j++)add(bay(j),base-H/2,stock+D/2);
        break;
      case 'head':case 'chain':case 'back':case 'massage':{
        const max=kind==='head'?2*n:n;
        for(let j=0;j<Math.min(f.qty,max);j++){
          const a=slot(j,max,(w-span)/2,(w+span)/2);
          const rise=(2*a/w-1)**2;
          const line=rear-(arc?(d*.48)*rise:0);
          if(kind==='head'||kind==='chain')add(a,top-H*.32,line-D/2);
          else if(kind==='massage')add(a,(top+seat)/2,line-u.backFoam/2);
          else add(a,(standard?base:seat)+H/2,line-D/2);
        }
        break;
      }
      case 'arm':case 'console':case 'tray':case 'audio':case 'lamp':{
        if(!standard||D>d-stock*2)break;
        if(W>arm&&['arm','audio','lamp'].includes(kind)&&D<=arm&&W<d-2*stock){
          for(let j=0;j<Math.min(f.qty,2);j++){
            const px=j?arm/2:w-arm/2;
            const py=kind==='arm'?base+H/2:kind==='audio'?armH-H/2-24:armH+H/2;
            add(px,py,z,[D,H,W],j?90:-90);
          }
          break;
        }
        if(W>arm)break;
        for(let j=0;j<2;j++){
          const a=j?arm/2:w-arm/2;
          if(kind==='arm')add(a,base+H/2,d*.56,size,j?180:0);
          else if(kind==='audio')add(a,armH-H/2-24,d*.55,size,j?180:0);
          else if(kind==='console')add(a,armH-H/2+3,Math.max(D/2+stock,d*.25));
          else add(a,armH+H/2,kind==='lamp'?d*.74:z,size,j?180:0);
        }
        break;
      }
      case 'button':case 'strip':
        for(let j=0;j<n;j++)add(bay(j),kind==='button'?seat+u.backCushionHeight*.45:seat-u.seatFoam,
          kind==='button'?rear-u.backFoam:Math.max(D/2,arc?d*.32:stock));
        break;
    }
    for(const [j,p] of positions.entries()){
      const angle=unit.yaw*Math.PI/180,co=Math.round(Math.cos(angle)),si=Math.round(Math.sin(angle));
      const [a,b,c]=p.at;
      instances.push({key:'fit-'+i+'-'+id+'-'+j,id,unit:i,angle:unit.yaw+p.turn,
        at:[unit.x+co*a-si*c,b,unit.y+si*a+co*c],size:p.turn?size:p.size});
      slots.push(p);hidden.push(...p.replace);
    }
    row.shown=positions.length;
    if(row.shown<row.qty)row.status=row.shown?'partial':row.status==='conflict'?'conflict':'standalone';
  }
  return {instances,rows,hidden};
}
