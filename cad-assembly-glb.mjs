import {buildMaterialMesh} from './cad-glb.mjs?v=590';
import {partPose,rigidTransform} from './cad-face-sketch.mjs?v=350';
import {packRoomGlb} from './mark-designer/web/room-mesh-glb.mjs';

// Keep the same local geometry as the part exporter, including face paint, sketches and foam.
export function makeCadAssemblyGlb(parts,core){
  if(!parts.length||parts.length>core.limits.parts)throw Error('AR_PART_LIMIT');
  const assembly={asset:{version:'2.0',generator:'Mark CAD'},scene:0,scenes:[{nodes:[0]}],
    nodes:[{name:'Mark CAD',children:[],scale:[1,1,-1]}],meshes:[],materials:[],accessors:[],bufferViews:[]};
  const binary=[],positions=[];
  const minimum=[Infinity,Infinity,Infinity],maximum=[-Infinity,-Infinity,-Infinity];
  let bytes=0;
  for(const part of parts){
    const material=part.finish||(core.isMirrorGlass?.(part)?'mirror':part.fabrication===false?'upholstery':'oak');
    const tint=part.finishColor||(material==='upholstery'?'#a8c5c4':null);
    const {gltf,chunks,binSize}=buildMaterialMesh(core.partVertices(part),part.thickness??18,
      material,null,part.faceSketches,part.faceColors,part.foamLayers,tint,part.holes,part.previewBlindBores,part.previewEdgeBores,part.rearGroove??part.rearRebate);
    if(bytes+binSize>56*1024*1024)throw Error('AR_SIZE_LIMIT');
    const pose=partPose(part),transform=rigidTransform(pose),seen=new Set();
    const viewOffset=assembly.bufferViews.length,accessorOffset=assembly.accessors.length,materialOffset=assembly.materials.length;
    for(const material of gltf.materials)assembly.materials.push(material);
    for(const mesh of gltf.meshes){
      for(const primitive of mesh.primitives){
        // Painted face groups share a source attribute map. Remap each primitive from its local IDs.
        const attributes={};
        for(const [kind,id] of Object.entries(primitive.attributes)){
          if((kind==='POSITION'||kind==='NORMAL')&&!seen.has(id)){
            seen.add(id);
            const accessor=gltf.accessors[id],chunk=chunks[accessor.bufferView].bytes;
            const numbers=new Float32Array(chunk.buffer,chunk.byteOffset,chunk.byteLength/4);
            const point=kind==='POSITION';
            if(point)positions.push({numbers,accessor});
            for(let i=0;i<numbers.length;i+=3){
              // Invert the local glTF basis to apply the CAD transform, then convert back.
              const local=[numbers[i],-numbers[i+2],numbers[i+1]],result=transform.vector(local);
              if(point)for(let a=0;a<3;a++)result[a]+=pose.origin[a]/1000;
              numbers[i]=result[0];numbers[i+1]=result[2];numbers[i+2]=-result[1];
              if(point)for(let a=0;a<3;a++){
                minimum[a]=Math.min(minimum[a],numbers[i+a]);maximum[a]=Math.max(maximum[a],numbers[i+a]);
              }
            }
          }
          attributes[kind]=id+accessorOffset;
        }
        primitive.attributes=attributes;
        if(primitive.indices!==undefined)primitive.indices+=accessorOffset;
        primitive.material+=materialOffset;
      }
      const index=assembly.meshes.push(mesh)-1;
      assembly.nodes[0].children.push(assembly.nodes.push({mesh:index,name:mesh.name||part.name||part.id})-1);
    }
    for(const accessor of gltf.accessors){accessor.bufferView+=viewOffset;assembly.accessors.push(accessor);}
    for(const view of gltf.bufferViews){view.byteOffset+=bytes;assembly.bufferViews.push(view);}
    for(const chunk of chunks)binary.push({bytes:chunk.bytes,offset:chunk.offset+bytes});
    bytes+=binSize;
  }
  if(!minimum.every(Number.isFinite)||!maximum.every(Number.isFinite))throw Error('Invalid CAD bounds');
  // Floor at Y=0, centre horizontally, and use actual transformed vertices for the displayed dimensions.
  const origin=[(minimum[0]+maximum[0])/2,minimum[1],(minimum[2]+maximum[2])/2];
  for(const {numbers,accessor} of positions){
    accessor.min=[Infinity,Infinity,Infinity];accessor.max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<numbers.length;i++){
      const axis=i%3,value=numbers[i]-origin[axis];numbers[i]=value;
      accessor.min[axis]=Math.min(accessor.min[axis],numbers[i]);accessor.max[axis]=Math.max(accessor.max[axis],numbers[i]);
    }
  }
  return packRoomGlb(assembly,binary,bytes);
}
