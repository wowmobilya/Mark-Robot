import {packRoomGlb} from '../../mark-designer/web/room-mesh-glb.mjs';
import {rigidTransform} from '../../cad-face-sketch.mjs?v=350';
import {wardrobeHangingBar} from './bedroom-rail-space.mjs?v=585';
import {partBackShoulder} from './bedroom-rebate.mjs?v=592';

const localId=part=>part.wardrobeLocalId||part.id;
const localPose=part=>part.wardrobeLocalPose||part.pose;
const prototypes={
  folded:{width:260,depth:220,height:78},
  box:{width:250,depth:265,height:145},
  hanging:{width:70,depth:420,height:680},
  shoes:{width:216,depth:298,height:103}
};
// All variants share the rail pitch and hanger depth. Length controls which
// pieces can sit above a drawer or a shelf in a shorter compartment.
const garmentLengths={shirt:680,knit:605,trousers:535};
const garmentOrder=Object.keys(garmentLengths);
export const wardrobeContentTypes=Object.keys(prototypes);
export const wardrobeContentSizes=Object.freeze(Object.fromEntries(
  Object.entries(prototypes).map(([kind,{width,depth,height}])=>[kind,Object.freeze([width,depth,height])])
));

export function planWardrobeContents(parts){
  const items=[],counts=Object.fromEntries(wardrobeContentTypes.map(key=>[key,0])),bays=[];
  for(const run of ['main','return']){
    const group=parts.filter(part=>(part.wardrobeRun||'main')===run),find=id=>group.find(part=>localId(part)===id);
    const base=find('base'),top=find('top');
    if(!base||!top)continue;
    for(let number=1;;number++){
      const left=find('upright-'+number),right=find('upright-'+(number+1));
      if(!left||!right)break;
      const prefix='bay-'+number+'-',rest=group.filter(part=>localId(part).startsWith(prefix));
      const [lx,ly]=localPose(left).origin,[rx,ry]=localPose(right).origin;
      const x0=lx+left.thickness+12,x1=rx-12,y0=Math.max(ly,ry)+25;
      const shoulder=partBackShoulder(base),backStop=shoulder?localPose(base).origin[1]+base.height-shoulder:Infinity;
      const y1=Math.min(ly+left.width,ry+right.width,backStop)-18;
      const surfaces=[base,...group.filter(part=>{
        if(!/^bay-\d+-shelf-\d+$/.test(localId(part)))return false;
        const [x]=localPose(part).origin;return x<x1&&x+part.width>x0;
      })]
        .sort((a,b)=>localPose(a).origin[2]-localPose(b).origin[2]);
      const rails=rest.filter(part=>/(?:-rail|-starax-lift)$/.test(localId(part))).map(wardrobeHangingBar);
      const lift=rails.find(rail=>rail.pullX!==undefined);
      const dividers=rest.filter(part=>localId(part).includes('-cubby-divider-'));
      const fronts=rest.filter(part=>/drawer-\d+-front$/.test(localId(part)));
      const drawerTop=Math.max(0,...fronts.map(part=>localPose(part).origin[2]+part.height));
      const overhead=find(prefix+'roof-cleat-1')||top;
      const topZ=localPose(overhead).origin[2],totals=Object.fromEntries(wardrobeContentTypes.map(key=>[key,0]));
      let liftClearanceMm;
      function store(kind,x,y,z,variant){
        items.push({kind,anchor:base.id,bay:number,run,x,y,z,...prototypes[kind],
          ...(variant?{variant,height:garmentLengths[variant]}:{})});
        counts[kind]++;totals[kind]++;
      }
      for(const [railIndex,rail] of rails.entries()){
        const {y}=rail,hanging=prototypes.hanging;
        const upper=rail===lift?rail.high+4:rail.center;
        const above=Math.min(topZ,...surfaces.map(s=>localPose(s).origin[2]).filter(z=>z>=rail.high));
        const lowerRails=rails.filter(other=>other.low<rail.low).map(other=>other.high);
        const lower=Math.max(drawerTop,...lowerRails,...surfaces.filter(s=>localPose(s).origin[2]<upper).map(s=>localPose(s).origin[2]+s.thickness));
        if(rail===lift)liftClearanceMm=Math.max(0,rail.low-lower);
        const available=garmentOrder.filter(key=>garmentLengths[key]+38<=upper-lower);
        if(!available.length||upper>above||y-hanging.depth/2<y0||y+hanging.depth/2>y1)continue;
        const start=Math.max(rail.start+16,x0),end=Math.min(rail.end-16,x1),pitch=hanging.width+20;
        // Leave the centre grip and side arms clear. Limit stock to the illustrative sample.
        const lanes=rail.pullX===undefined?[[start,end,5]]:[[start,rail.pullX-28,3],[rail.pullX+28,end,2]];
        let placed=0;
        for(const [lo,hi,limit] of lanes){
          const n=Math.min(limit,Math.floor((hi-lo)/pitch));
          for(let i=0;i<n;i++){
            const variant=available[(placed+number-1+railIndex+(run==='return'?1:0))%available.length];
            store('hanging',(lo+hi+(2*i-n+1)*pitch)/2,y,upper-garmentLengths[variant],variant);
            placed++;
          }
        }
      }
      for(const [index,part] of surfaces.entries()){
        const [x,y,z]=localPose(part).origin,bottom=z+part.thickness;
        if(fronts.some(drawer=>localPose(drawer).origin[2]+drawer.height>bottom&&localPose(drawer).origin[2]-6<bottom))continue;
        const next=surfaces[index+1];
        const ceiling=Math.min(next?localPose(next).origin[2]:topZ,lift&&bottom<lift.liftCeiling?lift.liftFloor:Infinity,
          ...fronts.map(drawer=>localPose(drawer).origin[2]-6).filter(z=>z>bottom));
        const front=Math.max(y0,y+Math.max(0,...(part.points||[]).slice(0,2).map(point=>point[1])))+12;
        const rear=Math.min(y1,y+part.height)-8;
        const start=Math.max(x0,x+8),end=Math.min(x1,x+part.width-8);
        const bins=dividers.reduce((free,divider)=>{
          const [dx,,dz]=localPose(divider).origin;
          if(dz>=ceiling||dz+divider.height<=bottom)return free;
          return free.flatMap(([lo,hi])=>[[lo,Math.min(hi,dx-10)],[Math.max(lo,dx+divider.thickness+10),hi]].filter(([a,b])=>b>a));
        },[[start,end]]);
        for(const [lo,hi] of bins){
          let leftEdge=lo;
          const order=bottom<=580?['shoes','folded','box']:bottom>=1450?['box','folded']:['folded','box'];
          for(const kind of order){
            const shape=prototypes[kind],centerY=(front+rear)/2;
            if(leftEdge+shape.width>hi||rear-front<shape.depth||bottom+shape.height+25>ceiling)continue;
            // Try the space alongside a hanging garment if the first position
            // overlaps it. Later, shorter items can still use the original gap.
            let edge=leftEdge;
            const blocked=items.filter(item=>item.kind==='hanging'&&item.anchor===base.id&&item.bay===number&&
              bottom+shape.height+18>item.z&&bottom<item.z+item.height&&Math.abs(centerY-item.y)<(item.depth+shape.depth)/2)
              .sort((a,b)=>a.x-b.x);
            for(const item of blocked){
              if(edge+shape.width<=item.x-item.width/2-10)break;
              edge=Math.max(edge,item.x+item.width/2+10);
            }
            if(edge+shape.width>hi)continue;
            store(kind,edge+shape.width/2,centerY,bottom+.2);leftEdge=edge+shape.width+24;
          }
        }
      }
      const hangerDepth=prototypes.hanging.depth;
      bays.push({run,number,counts:totals,...(lift?{liftClearanceMm,
        liftHangerFitsDepth:lift.y-hangerDepth/2>=y0&&lift.y+hangerDepth/2<=y1}: {})});
    }
  }
  return {items,counts,bays};
}

const clothColours=[[.55,.43,.34],[.73,.67,.56],[.29,.36,.33],[.37,.41,.47],[.58,.56,.51]];
const artwork={
  folded:[2.8,[[.0,.88,.9],[.11,1,1],[.85,1,1],[1,.85,.91]]],
  box:[7,[[0,.95,.96],[.045,1,1],[.96,1,1],[1,.97,.97]]],
  shirt:[2.4,[[0,.60,.88],[.025,.84,.95],[.20,.92,.96],[.47,1,.88],[.70,.86,.95],[.87,.88,1],[.92,.73,.90],[.97,.50,.57],[1,.35,.24]]],
  knit:[2.1,[[0,.82,.86],[.07,.85,.87],[.12,.97,.98],[.40,1,.94],[.72,.98,.96],[.86,.90,1],[.95,.68,.56],[1,.43,.32]]],
  trouserLeg:[2.2,[[0,.81,.68],[.025,.88,.68],[.40,.91,.80],[.71,.98,.91],[.94,1,1],[1,.94,.99]]],
  sleeve:[2.3,[[0,.75,.73],[.06,.92,.83],[.40,1,.94],[.83,.98,1],[.97,.53,.57],[1,.26,.25]]],
  collar:[2,[[0,1,1],[.55,.96,.98],[1,.75,.87]]],
  sole:[2.45,[[0,.92,.93],[.12,1,1],[.69,.96,.98],[1,.86,.87]]],
  shoe:[2.5,[[0,.85,.94],[.2,1,1],[.60,.93,.86],[.84,.79,.72],[1,.64,.48]]]
};
function volume(batch,{x,y,z,width,depth,height},kind,colour,transform){
  const [exponent,rings]=artwork[kind],steps=kind==='box'?28:kind==='collar'?16:24,start=batch.positions.length/3;
  const cloth=['shirt','knit','trouserLeg','sleeve','folded'].includes(kind);
  const signed=(value,power)=>Math.sign(value)*Math.abs(value)**power;
  for(const [level,sx,sy] of rings){
    for(let i=0;i<steps;i++){
      const a=i*Math.PI*2/steps,cos=Math.cos(a),sin=Math.sin(a);
      const dx=signed(cos,2/exponent),dy=signed(sin,2/exponent);
      const ripple=cloth?1+.055*Math.sin(5*a+level*18)+.027*Math.cos(9*a-level*10):1;
      const shoe=kind==='shoe';
      const shift=shoe?18*level:0;
      const rise=shoe?level*(.63+.37*dy):level;
      batch.positions.push(...transform.point([x+width/2*sx*dx*ripple,y+shift+depth/2*sy*dy*ripple,z+height*rise]));
      const tilt=level===0?-.62:level===1?.82:0;
      const nx=signed(dx,exponent-1)*depth,ny=signed(dy,exponent-1)*width;
      batch.normals.push(...transform.normal(unit([nx,ny,tilt*Math.hypot(nx,ny)])));
      const grain=cloth?.085*Math.sin(a*11+level*36)+.04*Math.cos(a*15-level*59):.02*Math.cos(a*7+level*35);
      batch.colors.push(...tint(colour,1+grain));
    }
  }
  const head=start+(rings.length-1)*steps;
  for(let i=0;i<steps;i++){
    for(let j=0;j<rings.length-1;j++){
      const a=start+j*steps+i,b=start+j*steps+(i+1)%steps;
      batch.indices.push(a,b,a+steps,b,b+steps,a+steps);
    }
    if(i>0&&i<steps-1)batch.indices.push(start,start+i+1,start+i,head,head+i,head+i+1);
  }
}


function trim(batch,path,radius,colour,transform){
  const sides=8,start=batch.positions.length/3;
  for(const [i,point] of path.entries()){
    const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
    const tangent=unit(b.map((v,j)=>v-a[j]));
    const reference=Math.abs(tangent[2])>.9?[0,1,0]:[0,0,1];
    const u=unit(cross(tangent,reference)),v=cross(tangent,u);
    for(let j=0;j<sides;j++){
      const angle=j*2*Math.PI/sides,normal=u.map((x,k)=>x*Math.cos(angle)+v[k]*Math.sin(angle));
      batch.positions.push(...transform.point(point.map((x,k)=>x+normal[k]*radius)));
      batch.normals.push(...transform.normal(normal));batch.colors.push(...colour);
      if(i+1<path.length){
        const p=start+i*sides+j,q=start+i*sides+(j+1)%sides;
        batch.indices.push(p,q,p+sides,q,q+sides,p+sides);
      }
    }
  }
}
const unit=v=>{const length=Math.hypot(...v)||1;return v.map(x=>x/length);};
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const tint=(colour,factor)=>colour.map(c=>Math.min(1,c*factor));

function foldedStack(batch,item,transform,index){
  for(let i=0;i<3;i++){
    const layer={...item,x:item.x+(i-1)*3,y:item.y+5*i,z:item.z+i*26,height:26,width:item.width-16-10*i,depth:item.depth-15-14*i};
    const fabric=clothColours[(index+i)%clothColours.length];
    volume(batch,layer,'folded',fabric,transform);
    const {x,y,z,width:w,depth:d}=layer;
    for(const h of [7,16]){
      trim(batch,[[x-w*.40,y-d*.39,z+h],[x-w*.26,y-d*.49,z+h+1],[x,y-d*.50,z+h],
        [x+w*.30,y-d*.485,z+h-1],[x+w*.42,y-d*.40,z+h]],1.2,tint(fabric,h===7?.67:1.1),transform);
    }
  }
}

function storageBox(batch,item,colour,transform){
  volume(batch,{...item,width:item.width-12,depth:item.depth-12,height:item.height-18},'box',colour,transform);
  volume(batch,{...item,z:item.z+item.height-18,height:18},'box',tint(colour,.70),transform);
  const {x,y,z,depth}=item,front=y-depth/2+5;
  volume(batch,{x,y:front,z:z+72,width:69,depth:3,height:28},'box',[.25,.20,.13],transform);
  volume(batch,{x,y:front-2,z:z+76,width:60,depth:2,height:20},'box',[.80,.75,.64],transform);
  trim(batch,[[x-16,front-3,z+85],[x+16,front-3,z+85]],.8,[.30,.26,.20],transform);
}

function sneakerPair(batch,item,transform){
  for(const side of [-1,1]){
    const x=item.x+side*54,y=item.y+side*4,z=item.z,sole={x,y,z,width:102,depth:275,height:22};
    volume(batch,sole,'sole',[.72,.68,.58],transform);
    volume(batch,{...sole,z:z+2,width:103,depth:277,height:5},'sole',[.15,.12,.085],transform);
    volume(batch,{...sole,z:z+18,width:99,depth:269,height:80},'shoe',[.13,.17,.16],transform);
    volume(batch,{x,y:y+96,z:z+84,width:62,depth:59,height:11},'sole',[.045,.042,.036],transform);
    for(let i=0;i<5;i++){
      const start=y-29+i*16,top=z+65+i*4;
      for(const diagonal of [-1,1])trim(batch,[[x-18,start-diagonal*7,top-3],[x,start,top+3],[x+18,start+diagonal*7,top-3]],1.9,[.76,.71,.59],transform);
    }
    trim(batch,[[x-43,y-70,z+34],[x-47,y-4,z+33],[x-46,y+45,z+41],[x-39,y+91,z+62]],1.3,[.39,.41,.34],transform);
  }
}

function hangingShirt(batch,item,colour,transform){
  const {x,y,z,height}=item,shoulder=height-95;
  volume(batch,{...item,width:58,depth:326,height:height-48},'shirt',colour,transform);
  for(const side of [-1,1]){
    const sleeveTransform={normal:n=>transform.normal(n),point:([a,b,c])=>
      transform.point([a,b+side*(z+shoulder-c)*.085,c])};
    volume(batch,{x,y:y+side*119,z:z+156,width:54,depth:98,height:shoulder-156},'sleeve',tint(colour,.94),sleeveTransform);
    volume(batch,{x,y:y+side*119,z:z+156,width:49,depth:81,height:22},'folded',tint(colour,.78),sleeveTransform);
  }
  const top=z+height;
  volume(batch,{x,y,z:top-83,width:43,depth:117,height:33},'collar',tint(colour,.84),transform);
  for(const side of [-1,1]){
    trim(batch,[[x-24,y+side*57,top-69],[x-32,y+side*33,top-106],[x-28,y+side*12,top-82]],2,tint(colour,1.20),transform);
  }
  trim(batch,[[x-27,y,top-93],[x-30,y+1,z+285],[x-26,y,z+9]],1.4,tint(colour,.76),transform);
  for(let i=0;i<7;i++){
    const level=z+91+i*69;
    trim(batch,[[-29,-2],[-31,-2],[-31,2],[-29,2]].map(([dx,dy])=>[x+dx,y+dy,level]),2.5,tint(colour,1.30),transform);
  }
}

function hangingKnit(batch,item,colour,transform){
  const {x,y,z,height}=item,top=z+height;
  volume(batch,{...item,width:59,depth:315,height:height-50},'knit',colour,transform);
  // Ribbed waist and cuffs, a rounded neckline and tapered full-length sleeves.
  for(const side of [-1,1]){
    const drape={normal:transform.normal,point:([a,b,c])=>transform.point([a,b+side*(top-96-c)*.065,c])};
    volume(batch,{x,y:y+side*130,z:z+51,width:49,depth:81,height:height-150},'sleeve',colour,drape);
    volume(batch,{x,y:y+side*130,z:z+51,width:43,depth:60,height:31},'collar',tint(colour,.81),drape);
  }
  for(const dz of [11,17,23]){
    trim(batch,[[x-19,y-103,z+dz],[x-26,y-44,z+dz-1],[x-26,y+44,z+dz],[x-19,y+103,z+dz]],1.4,tint(colour,.79),transform);
  }
  trim(batch,[[x-9,y-57,top-56],[x-19,y-39,top-76],[x-24,y,top-85],[x-19,y+39,top-76],[x-9,y+57,top-56]],4,tint(colour,.73),transform);
}

function hangingTrousers(batch,item,colour,transform){
  const {x,y,z,height}=item,top=z+height,barZ=top-92;
  // Two trouser legs hang over a wooden hanger bar, with creases and stitched hems.
  for(const side of [-1,1]){
    const legY=y+side*68,hem=z+(side+1)*6;
    volume(batch,{x,y:legY,z:hem,width:46,depth:134,height:barZ-hem},'trouserLeg',colour,transform);
    trim(batch,[[x-17,legY,hem+6],[x-22,legY-2,hem+140],[x-22,legY+3,barZ-6]],1.3,tint(colour,1.12),transform);
    trim(batch,[[x-10,legY-40,hem+8],[x-18,legY,hem+7],[x-10,legY+40,hem+8]],1.2,tint(colour,.76),transform);
  }
  trim(batch,[[x,y-159,barZ],[x,y+159,barZ]],4,[.45,.30,.15],transform);
}

function garmentHanger(batch,{x,y,z,height,depth},transform){
  const top=z+height;
  // The hook stays inside the garment envelope; its open end faces the door.
  const hook=[];
  for(let i=0;i<=16;i++){
    const theta=-1.25+i*4.05/16;
    hook.push([x,y+15*Math.cos(theta),top-17+14*Math.sin(theta)]);
  }
  trim(batch,[[x,y-1,top-62],...hook],2,[.49,.43,.32],transform);
  trim(batch,[[x,y-depth*.33,top-91],[x,y,top-58],[x,y+depth*.33,top-91]],3.2,[.45,.30,.15],transform);
}

export function addWardrobeContents(model,bin,parts,core,append){
  if(!parts.some(part=>part.previewContents))return;
  const {items}=planWardrobeContents(parts);
  if(!items.length)return;
  const material=model.materials.push(contentsMaterial)-1;
  for(const [index,part] of parts.entries()){
    const contents=items.filter(item=>item.anchor===part.id);
    if(!contents.length)continue;
    const mesh=model.meshes[index],accessor=model.accessors[mesh.primitives[0].attributes.POSITION],view=model.bufferViews[accessor.bufferView];
    const origin=new Float32Array(bin.buffer,bin.byteOffset+view.byteOffset+(accessor.byteOffset||0),3);
    const [x,y,z]=localPose(part).origin,[u,v]=core.partVertices(part)[0],pose=rigidTransform(part.pose);
    function normal(local){const [a,b,c]=pose.vector(local);return [a,c,-b];}
    const transform={normal,point:([a,b,c])=>normal([a-x-u,b-y-v,c-z]).map((n,i)=>origin[i]+n/1000)};
    mesh.primitives.push(contentsPrimitive(model,append,contents,transform,material));
  }
}

const contentsMaterial={name:'Mark wardrobe / Linen and storage',doubleSided:true,
    pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.83}};

function contentsPrimitive(model,append,contents,transform,material){
  const batch={positions:[],normals:[],colors:[],indices:[]};
  for(const [i,item] of contents.entries()){
    const colour=clothColours[i%clothColours.length];
    switch(item.kind){
      case 'folded':foldedStack(batch,item,transform,i);break;
      case 'box':storageBox(batch,item,colour,transform);break;
      case 'shoes':sneakerPair(batch,item,transform);break;
      case 'hanging':
        if(item.variant==='trousers')hangingTrousers(batch,item,tint(colour,.67),transform);
        else if(item.variant==='knit')hangingKnit(batch,item,colour,transform);
        else hangingShirt(batch,item,colour,transform);
        garmentHanger(batch,item,transform);
        break;
    }
  }
  const position=new Float32Array(batch.positions),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<position.length;i++){
    const axis=i%3;min[axis]=Math.min(min[axis],position[i]);max[axis]=Math.max(max[axis],position[i]);
  }
  const attribute=(array,type,count,componentType,extra={})=>model.accessors.push({
    bufferView:append(array,type==='SCALAR'?34963:34962),type,count,componentType,...extra
  })-1;
  const count=position.length/3;
  return {attributes:{POSITION:attribute(position,'VEC3',count,5126,{min,max}),
    NORMAL:attribute(new Float32Array(batch.normals),'VEC3',count,5126),
    COLOR_0:attribute(new Float32Array(batch.colors),'VEC3',count,5126)},
    indices:count>65535?attribute(new Uint32Array(batch.indices),'SCALAR',batch.indices.length,5125):
      attribute(new Uint16Array(batch.indices),'SCALAR',batch.indices.length,5123),material,
    extras:{accessory:'sized-wardrobe-contents'}};
}

export function wardrobeContentSampleGlb(kind){
  if(!Object.hasOwn(prototypes,kind))throw Error('WARDROBE_CONTENT_KIND');
  const model={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,scale:[1,1,-1]}],meshes:[],
    materials:[contentsMaterial],bufferViews:[],accessors:[]},chunks=[];
  let size=0;
  function append(array,target){
    const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength),offset=size;
    size+=Math.ceil(bytes.length/4)*4;chunks.push({offset,bytes});
    return model.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length,target})-1;
  }
  const normal=kind==='hanging'?([x,y,z])=>[-y,z,-x]:([x,y,z])=>[x,z,-y];
  const transform={normal,point:p=>normal(p).map(value=>value/1000)};
  model.meshes.push({primitives:[contentsPrimitive(model,append,[{kind,x:0,y:0,z:0,...prototypes[kind]}],transform,0)]});
  return packRoomGlb(model,chunks,size);
}
