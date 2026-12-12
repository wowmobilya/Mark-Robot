import {fittingMesh,fittingSize} from './sofa-fitting-mesh.mjs?v=610';
import {packRoomGlb} from '../../mark-designer/web/room-mesh-glb.mjs';
import {rigidTransform} from '../../cad-face-sketch.mjs?v=350';

const color=hex=>[1,3,5].map(i=>{
  const x=parseInt(hex.slice(i,i+2),16)/255;
  return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
});

// Keep meshes in their own nodes. Local transforms mirror the CAD assembly
// root, and multiple instances of one product share buffers and finishes.
export function addFittingNodes(model,append,instances,origin,ids,surfaces){
  const cache=new Map();
  for(const p of instances){
    const key='fit-'+(p.unit??0)+'-'+p.id;
    let index=cache.get(key);
    if(index===undefined){
      const primitives=[];
      for(const a of fittingMesh(p.id)){
        const material=model.materials.push({name:'Doctor Sofa / '+p.id+' / '+a.color,doubleSided:true,
          pbrMetallicRoughness:{baseColorFactor:[...color(a.color),1],metallicFactor:a.metallic,roughnessFactor:a.roughness}})-1;
        const accessor=(array,element=false,extra={})=>model.accessors.push({
          bufferView:append(array,element?34963:34962),componentType:element?5125:5126,
          count:array.length/(element?1:3),type:element?'SCALAR':'VEC3',...extra})-1;
        const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
        for(let j=0;j<a.positions.length;j++){
          const axis=j%3,v=a.positions[j];
          min[axis]=Math.min(min[axis],v);max[axis]=Math.max(max[axis],v);
        }
        primitives.push({attributes:{POSITION:accessor(a.positions,false,{min,max}),NORMAL:accessor(a.normals)},
          indices:accessor(a.indices,true),material});
        surfaces[material]={id:key,color:color(a.color)};
      }
      index=model.meshes.push({name:key,primitives})-1;cache.set(key,index);
      ids[index]=key;
    }
    const half=p.angle*Math.PI/360;
    const translation=[(p.at[0]-origin[0])/1000,(p.at[1]-origin[1])/1000,(origin[2]-p.at[2])/1000];
    const node=model.nodes.push({mesh:index,name:p.key,translation,scale:p.size.map(mm=>mm/1000),
      rotation:[0,Math.sin(half),0,Math.cos(half)]})-1;
    model.nodes[0].children.push(node);
  }
}

// Recover the same center that makeCadAssemblyGlb subtracted, including when
// the user hides upholstery, explodes a unit or opens a rotated corner.
export function assemblyOrigin(core,display){
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v);
  for(const p of display){
    const tr=rigidTransform(p.pose);
    for(const xy of core.partVertices(p))for(const h of [0,p.thickness]){
      const [x,y,z]=tr.point([...xy,h]);
      for(const [i,v] of [x,z,y].entries()){
        lo[i]=Math.min(lo[i],v);hi[i]=Math.max(hi[i],v);
      }
    }
  }
  return [(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2];
}

export function partGlb(id){
  const model={asset:{version:'2.0',generator:'Mark CAD · visual reference'},scene:0,scenes:[{nodes:[0]}],
    nodes:[{children:[]}],meshes:[],materials:[],accessors:[],bufferViews:[]};
  let size=0;
  const chunks=[];
  const append=(array,target)=>{
    const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
    const index=model.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,target})-1;
    chunks.push({offset:size,bytes});size+=Math.ceil(bytes.length/4)*4;return index;
  };
  addFittingNodes(model,append,[{id,at:[0,0,0],size:fittingSize(id),angle:0,key:'fit-'+id}],[0,0,0],[],[]);
  return packRoomGlb(model,chunks,size);
}
