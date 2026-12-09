import {packRoomGlb} from '../../mark-designer/web/room-mesh-glb.mjs';
import {rigidTransform} from '../../cad-face-sketch.mjs?v=350';

const localId=part=>part.wardrobeLocalId||part.id;
const localPose=part=>part.wardrobeLocalPose||part.pose;
const prototypes={
  folded:{width:260,depth:220,height:78},
  box:{width:250,depth:265,height:145},
  hanging:{width:70,depth:420,height:680},
  shoes:{width:216,depth:298,height:103}
};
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
      const x0=lx+left.thickness+12,x1=rx-12,y0=Math.max(ly,ry)+25,y1=Math.min(ly+left.width,ry+right.width)-18;
      const surfaces=[base,...group.filter(part=>{
        if(!/^bay-\d+-shelf-\d+$/.test(localId(part)))return false;
        const [x]=localPose(part).origin;return x<x1&&x+part.width>x0;
      })]
        .sort((a,b)=>localPose(a).origin[2]-localPose(b).origin[2]);
      const rails=rest.filter(part=>localId(part).endsWith('-rail'));
      const dividers=rest.filter(part=>localId(part).includes('-cubby-divider-'));
      const fronts=rest.filter(part=>/drawer-\d+-front$/.test(localId(part)));
      const drawerTop=Math.max(0,...fronts.map(part=>localPose(part).origin[2]+part.height));
      const topZ=localPose(top).origin[2],totals=Object.fromEntries(wardrobeContentTypes.map(key=>[key,0]));
      function store(kind,x,y,z){
        items.push({kind,anchor:base.id,bay:number,run,x,y,z,...prototypes[kind]});
        counts[kind]++;totals[kind]++;
      }
      for(const rail of rails){
        const [x,front,z]=localPose(rail).origin,half=rail.diameter/2;
        const y=front+half,upper=z+half,hanging=prototypes.hanging;
        const lower=Math.max(drawerTop,...surfaces.filter(s=>localPose(s).origin[2]<upper).map(s=>localPose(s).origin[2]+s.thickness));
        if(upper-lower<hanging.height+38||y-hanging.depth/2<y0||y+hanging.depth/2>y1)continue;
        const start=Math.max(x+16,x0),end=Math.min(x+rail.thickness-16,x1),pitch=hanging.width+20;
        const n=Math.min(5,Math.floor((end-start)/pitch));
        for(let i=0;i<n;i++)store('hanging',(start+end+(2*i-n+1)*pitch)/2,y,upper-hanging.height);
      }
      for(const [index,part] of surfaces.entries()){
        const [x,y,z]=localPose(part).origin,bottom=z+part.thickness;
        if(fronts.some(drawer=>localPose(drawer).origin[2]+drawer.height>bottom&&localPose(drawer).origin[2]-6<bottom))continue;
        const next=surfaces[index+1];
        const ceiling=Math.min(next?localPose(next).origin[2]:topZ,...fronts.map(drawer=>localPose(drawer).origin[2]-6).filter(z=>z>bottom));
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
            const shape=prototypes[kind],center=leftEdge+shape.width/2,centerY=(front+rear)/2;
            if(leftEdge+shape.width>hi||rear-front<shape.depth||bottom+shape.height+25>ceiling)continue;
            const collision=items.some(item=>item.kind==='hanging'&&item.anchor===base.id&&item.bay===number&&
              bottom+shape.height+18>item.z&&bottom<item.z+item.height&&
              Math.abs(center-item.x)<(item.width+shape.width)/2&&Math.abs(centerY-item.y)<(item.depth+shape.depth)/2);
            if(collision)continue;
            store(kind,center,centerY,bottom+.2);leftEdge+=shape.width+24;
          }
        }
      }
      bays.push({run,number,counts:totals});
    }
  }
  return {items,counts,bays};
}

const clothColours=[[.55,.43,.34],[.73,.67,.56],[.29,.36,.33],[.37,.41,.47],[.58,.56,.51]];
const artwork={
  folded:[2.8,[[.0,.88,.9],[.11,1,1],[.85,1,1],[1,.85,.91]]],
  box:[7,[[0,.95,.96],[.045,1,1],[.96,1,1],[1,.97,.97]]],
  hanging:[1.65,[[0,.54,.62],[.06,.76,.72],[.25,.88,.8],[.74,1,1],[.92,.65,.65],[1,.12,.15]]],
  shoe:[2.6,[[0,1,1],[.12,1,1],[.58,.98,.91],[.86,.77,.66],[1,.58,.46]]]
};
function volume(batch,{x,y,z,width,depth,height},kind,colour,transform){
  const [exponent,rings]=artwork[kind],steps=16,start=batch.positions.length/3;
  const signed=(value,power)=>Math.sign(value)*Math.abs(value)**power;
  for(const [level,sx,sy] of rings){
    for(let i=0;i<steps;i++){
      const a=i*Math.PI*2/steps,cos=Math.cos(a),sin=Math.sin(a);
      const dx=signed(cos,2/exponent),dy=signed(sin,2/exponent);
      batch.positions.push(...transform.point([x+width/2*sx*dx,y+depth/2*sy*dy,z+height*level]));
      const tilt=level===0?-.65:level===1?.75:0,n=Math.hypot(cos,sin,tilt);
      batch.normals.push(...transform.normal([cos/n,sin/n,tilt/n]));
      const tint=1+Math.cos(a*5+level*10)*(kind==='box'?.02:.065);
      batch.colors.push(...colour.map(c=>c*tint));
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
    if(item.kind==='folded'){
      for(let layer=0;layer<3;layer++){
        const local={...item,x:item.x+(layer-1)*3,z:item.z+layer*26,height:26,width:item.width-12*layer,depth:item.depth-layer*6};
        volume(batch,local,'folded',clothColours[(i+layer)%clothColours.length],transform);
      }
    }else if(item.kind==='box'){
      volume(batch,{...item,width:item.width-14,depth:item.depth-12,height:item.height-18},'box',colour,transform);
      volume(batch,{...item,z:item.z+item.height-18,height:18},'box',colour.map(c=>c*.81),transform);
    }else if(item.kind==='shoes'){
      for(const side of [-1,1]){
        const base={...item,x:item.x+side*56,width:95,depth:280,height:18};
        volume(batch,base,'shoe',[.55,.53,.48],transform);
        volume(batch,{...base,z:base.z+14,width:92,depth:272,height:78},'shoe',[.12,.145,.135],transform);
        volume(batch,{...base,y:base.y+50,z:base.z+47,width:67,depth:116,height:56},'shoe',[.126,.142,.136],transform);
      }
    }else{
      volume(batch,{...item,depth:item.depth*.76,height:item.height-27},'hanging',colour,transform);
      for(const side of [-1,1]){
        volume(batch,{...item,y:item.y+side*item.depth*.38,z:item.z+140,width:item.width*.8,depth:item.depth*.18,height:370},
          'folded',colour.map(c=>c*.94),transform);
      }
      volume(batch,{...item,z:item.z+item.height-27,width:13,depth:13,height:27},'box',[.27,.23,.17],transform);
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
    indices:attribute(new Uint16Array(batch.indices),'SCALAR',batch.indices.length,5123),material,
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
