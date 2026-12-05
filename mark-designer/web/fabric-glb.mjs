/* Keep all source meshes, nodes, accessories and animations in the original GLB.
   Only the chosen material and any missing UV data for it are edited. */
export async function fabricFile(file,index,fabric,load){
  const bytes=new Uint8Array(await file.arrayBuffer()),head=new DataView(bytes.buffer);
  const jsonEnd=20+head.getUint32(12,true);
  const doc=JSON.parse(new TextDecoder().decode(bytes.subarray(20,jsonEnd)));
  const mat=doc.materials?.[index];
  if(!mat||!doc.buffers?.length)throw Error('material');
  if(doc.buffers[0].uri||jsonEnd+8>bytes.length||head.getUint32(jsonEnd+4,true)!==0x004e4942||
    doc.buffers[0].byteLength>bytes.length-jsonEnd-8)throw Error('uv');
  const data=bytes.subarray(jsonEnd+8,jsonEnd+8+doc.buffers[0].byteLength);
  let size=data.length;
  const chunks=[data];
  for(const name of ['images','textures','bufferViews','accessors'])doc[name]??=[];
  function append(chunk){
    const padding=(4-size%4)%4;chunks.push(new Uint8Array(padding));size+=padding;
    const bufferView=doc.bufferViews.push({buffer:0,byteOffset:size,byteLength:chunk.byteLength})-1;
    chunks.push(chunk);size+=chunk.byteLength;return bufferView;
  }
  function vectors(id){
    const a=doc.accessors[id],b=doc.bufferViews[a?.bufferView];
    if(!b||b.buffer!==0||a.sparse||b.extensions?.EXT_meshopt_compression||b.extensions?.KHR_meshopt_compression||a.type!=='VEC3'||a.componentType!==5126)throw Error('uv');
    const start=(b.byteOffset||0)+(a.byteOffset||0),stride=b.byteStride||12;
    const span=new DataView(data.buffer,data.byteOffset,data.byteLength);
    if(start+(a.count-1)*stride+12>data.length)throw Error('uv');
    return {count:a.count,read:(i,j)=>span.getFloat32(start+i*stride+j*4,true)};
  }
  const touched=doc.meshes.flatMap(mesh=>mesh.primitives.filter(p=>p.material===index));
  if(!touched.length)throw Error('material');
  for(const p of touched){
    if(p.attributes.TEXCOORD_0!==undefined)continue;
    if(p.extensions?.KHR_draco_mesh_compression)throw Error('uv');
    const points=vectors(p.attributes.POSITION), normal=p.attributes.NORMAL==null?null:vectors(p.attributes.NORMAL);
    const a=doc.accessors[p.attributes.POSITION],span=[0,1,2].map(j=>(a.max?.[j]??1)-(a.min?.[j]??0));
    const thin=span.indexOf(Math.min(...span));
    const uv=new Float32Array(points.count*2);
    for(let i=0;i<points.count;i++){
      let axis=thin;
      if(normal){const x=Math.abs(normal.read(i,0)),y=Math.abs(normal.read(i,1)),z=Math.abs(normal.read(i,2));axis=x>=y&&x>=z?0:y>=z?1:2;}
      uv[2*i]=points.read(i,axis===0?2:0);
      uv[2*i+1]=points.read(i,axis===1?2:1);
    }
    const view=append(new Uint8Array(uv.buffer));
    p.attributes.TEXCOORD_0=doc.accessors.push({bufferView:view,componentType:5126,count:points.count,type:'VEC2'})-1;
  }
  async function texture(kind){
    const name='Mark Â· '+fabric.id+'/'+kind;
    const existing=doc.textures.findIndex(t=>t.name===name);
    if(existing>=0)return existing;
    const image=await load(kind);
    const view=append(image);
    const source=doc.images.push({name,mimeType:'image/jpeg',bufferView:view})-1;
    return doc.textures.push({name,source})-1;
  }
  const [color,normal,arm]=await Promise.all(['color','normal','arm'].map(texture));
  doc.extensionsUsed??=[];
  if(!doc.extensionsUsed.includes('KHR_texture_transform'))doc.extensionsUsed.push('KHR_texture_transform');
  const textureInfo=index=>({index,extensions:{KHR_texture_transform:{scale:[1/fabric.width,1/fabric.height]}}});
  const pbr=mat.pbrMetallicRoughness??={};
  pbr.baseColorFactor=[1,1,1,pbr.baseColorFactor?.[3]??1];pbr.baseColorTexture=textureInfo(color);
  pbr.metallicFactor=0;pbr.roughnessFactor=.94;pbr.metallicRoughnessTexture=textureInfo(arm);
  mat.normalTexture={...textureInfo(normal),scale:.62};mat.occlusionTexture={...textureInfo(arm),strength:.7};
  if(mat.extensions)delete mat.extensions.KHR_materials_unlit;
  mat.extras={...mat.extras,markUpholstery:fabric.id};
  doc.buffers[0].byteLength=size;
  const json=new TextEncoder().encode(JSON.stringify(doc)),jsonSize=Math.ceil(json.length/4)*4,binSize=Math.ceil(size/4)*4;
  const header=new Uint32Array([0x46546c67,2,28+jsonSize+binSize,jsonSize,0x4e4f534a]);
  const result=new File([header,json,new Uint8Array(jsonSize-json.length).fill(32),new Uint32Array([binSize,0x004e4942]),...chunks,new Uint8Array(binSize-size)],
    file.name.replace(/(?:-finish)?\.glb$/i,'')+'-finish.glb',{type:'model/gltf-binary'});
  return result;
}
