// All chunks start on four-byte boundaries, including the final embedded buffer.
export function packRoomGlb(model,chunks,byteLength) {
  model.buffers=[{byteLength}];
  const json=new TextEncoder().encode(JSON.stringify(model)),padded=Math.ceil(json.length/4)*4;
  const bytes=new Uint8Array(28+padded+byteLength),header=new DataView(bytes.buffer);
  header.setUint32(0,0x46546c67,true);header.setUint32(4,2,true);header.setUint32(8,bytes.length,true);
  header.setUint32(12,padded,true);header.setUint32(16,0x4e4f534a,true);
  bytes.fill(32,20,20+padded);bytes.set(json,20);
  header.setUint32(20+padded,byteLength,true);header.setUint32(24+padded,0x004e4942,true);
  for(const chunk of chunks)bytes.set(chunk.bytes,28+padded+chunk.offset);
  return bytes;
}

// Reuse the room view's triangulation, physical metre coordinates and resolved finishes.
export function makeRoomMeshGlb(parts,names=[]) {
  if(!Array.isArray(parts)||!parts.length||parts.length>256)throw Error('Invalid room assembly');
  const model={asset:{version:'2.0',generator:'Mark Designer'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],
    materials:[],accessors:[],bufferViews:[]};
  let offset=0;
  const chunks=[];
  for(const [i,part] of parts.entries()){
    const raw=part.vertices;
    if(!(raw instanceof Float32Array)||!raw.length||raw.length%18||offset+raw.byteLength>56*1024*1024)throw Error('Invalid room mesh');
    const data=raw.slice(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let j=0;j<data.length;j+=18){
      // Orbit uses both triangle windings. Align each cap with its outward normal for glTF.
      const ax=data[j+6]-data[j],ay=data[j+7]-data[j+1],az=data[j+8]-data[j+2];
      const bx=data[j+12]-data[j],by=data[j+13]-data[j+1],bz=data[j+14]-data[j+2];
      if((ay*bz-az*by)*data[j+3]+(az*bx-ax*bz)*data[j+4]+(ax*by-ay*bx)*data[j+5]<0){
        for(let k=0;k<6;k++){const tmp=data[j+6+k];data[j+6+k]=data[j+12+k];data[j+12+k]=tmp;}
      }
      for(let n=j;n<j+18;n+=6)for(let axis=0;axis<3;axis++){
        min[axis]=Math.min(min[axis],data[n+axis]);max[axis]=Math.max(max[axis],data[n+axis]);
      }
    }
    if(!min.every(Number.isFinite)||!max.every(Number.isFinite))throw Error('Invalid room bounds');
    const bufferView=model.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.byteLength,byteStride:24,target:34962})-1;
    chunks.push({offset,bytes:new Uint8Array(data.buffer)});offset+=data.byteLength;
    const accessor={bufferView,componentType:5126,count:data.length/6,type:'VEC3'};
    const position=model.accessors.push({...accessor,min,max})-1,normal=model.accessors.push({...accessor,byteOffset:12})-1;
    const color=part.color.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    model.materials.push({name:part.finish.kind,pbrMetallicRoughness:{baseColorFactor:[...color,1],metallicFactor:0,roughnessFactor:0.75}});
    model.meshes.push({primitives:[{attributes:{POSITION:position,NORMAL:normal},material:i}]});
    model.nodes.push({mesh:i,name:names[i]||'Part '+(i+1)});model.scenes[0].nodes.push(i);
  }
  return packRoomGlb(model,chunks,offset);
}
