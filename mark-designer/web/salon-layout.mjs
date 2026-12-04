import {partPose, rigidTransform} from '../../cad-face-sketch.mjs?v=350';

function envelope(parts, core) {
  const box = {left:Infinity, right:-Infinity, top:Infinity, bottom:-Infinity};
  for (const part of parts) {
    const transform = rigidTransform(partPose(part));
    for (const [x,y] of core.partVertices(part)) {
      for (const z of [0,part.thickness ?? 18]) {
        const [px,py] = transform.point([x,y,z]);
        box.left=Math.min(box.left,px); box.right=Math.max(box.right,px);
        box.top=Math.min(box.top,py); box.bottom=Math.max(box.bottom,py);
      }
    }
  }
  return box;
}
const panel = (id,w,d,h,finish,color) => ({id,name:id,type:'panel',width:w,height:d,thickness:h,x:0,y:0,
  quantity:1,finish,finishColor:color,pose:{origin:[0,0,0],rotation:[0,0,0]}});
export const accessoryNames = {coffee:'طاولة وسط',side:'طاولة خدمة',pouf:'بوف',tv:'وحدة تلفزيون',rug:'سجادة'};

export function furnishSalon(parts, core, selected) {
  const result=[...parts];
  if(!selected.length)return result;
  const room=envelope(parts,core),cx=(room.left+room.right)/2,cy=(room.top+room.bottom)/2;
  const groups=new Map();
  for(const part of parts){
    const key=part.furnitureUnit.id;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(part);
  }
  const occupied=Array.from(groups.values(),group=>envelope(group,core));
  for(const type of Object.keys(accessoryNames)){
    if(!selected.includes(type))continue;
    if(type==='rug'){
      const mat=panel('rug',room.right-room.left+200,room.bottom-room.top+200,5,'upholstery','#ad977f');
      mat.pose.origin=[room.left-100,room.top-100,-5];result.push(mat);continue;
    }
    let furniture;
    if(type==='pouf'){
      furniture=[{...panel('pouf',580,580,410,'upholstery','#aa7962'),type:'circle',diameter:580}];
    } else if(type==='tv') furniture=core.template('mediaConsole',s=>s);
    else furniture=core.template(type==='coffee'?'coffeeTable':'sideTable',s=>s,{shape:'rounded',radius:80});
    const size=envelope(furniture,core),w=size.right-size.left,d=size.bottom-size.top,gap=100;
    const target=type==='tv'?[cx,room.top-800]:type==='side'?[room.right+220,cy]:[cx,cy];
    const xs=[target[0]-w/2],ys=[target[1]-d/2];
    for(const b of occupied){
      xs.push(b.left-w-gap,b.right+gap);ys.push(b.top-d-gap,b.bottom+gap);
    }
    let best,score=Infinity;
    for(const x of xs)for(const y of ys){
      if(occupied.some(b=>x<b.right+gap-.001&&x+w>b.left-gap+.001&&y<b.bottom+gap-.001&&y+d>b.top-gap+.001))continue;
      const distance=Math.hypot(x+w/2-target[0],y+d/2-target[1]);
      if(distance<score){score=distance;best=[x,y];}
    }
    const [left,top]=best;
    occupied.push({left,top,right:left+w,bottom:top+d});
    for(const piece of furniture){
      const pose=partPose(piece),[x,y,z]=pose.origin;
      result.push({...piece,id:type+'-'+piece.id,pose:{...pose,origin:[x+left-size.left,y+top-size.top,z]}});
    }
  }
  return result;
}
