import {packRoomGlb} from '../../mark-designer/web/room-mesh-glb.mjs';

// Rest-pose world bounds measured from all skinned vertices, their inverse bind
// matrices and joint weights in the licensed casual-walker asset.
const sourceHeight=1.78760081,sourceFloor=-.00002113;
const source=new URL('../../assets/cad-people/scale-person.glb',import.meta.url);
const align=n=>Math.ceil(n/4)*4;
let actorAsset;

function unpack(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),size=v.getUint32(12,true);
  if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(20+size+4,true)!==0x004e4942)throw Error('INVALID_PERSON_SCENE');
  const model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+size)));
  return {model,bin:bytes.subarray(28+size,28+size+v.getUint32(20+size,true))};
}
async function fetchActor(){
  const response=await fetch(source,{mode:'same-origin',redirect:'error'});
  if(!response.ok)throw Error('WARDROBE_PERSON_ASSET');
  return unpack(new Uint8Array(await response.arrayBuffer()));
}
function rebaseMaterials(materials,textureOffset){
  for(const m of materials){
    const p=m.pbrMetallicRoughness||{};
    for(const info of [p.baseColorTexture,p.metallicRoughnessTexture,m.normalTexture,m.occlusionTexture,m.emissiveTexture])if(info)info.index+=textureOffset;
  }
}
function rebasePrimitives(meshes,accessorOffset,materialOffset){
  for(const mesh of meshes)for(const primitive of mesh.primitives){
    for(const attrs of [primitive.attributes,...(primitive.targets||[])])for(const k of Object.keys(attrs))attrs[k]+=accessorOffset;
    if(primitive.indices!==undefined)primitive.indices+=accessorOffset;
    if(primitive.material!==undefined)primitive.material+=materialOffset;
  }
}

// Compose the preview in a single scene. Furniture picking, the environment,
// real perspective and the shadow floor are shared by the person and cabinet.
export async function addPersonToGlb(wardrobeBytes,{height=1750,side='left'}={}){
  actorAsset??=fetchActor().catch(error=>{actorAsset=null;throw error;});
  const {model:actorSource,bin:personBin}=await actorAsset,{model,bin}=unpack(wardrobeBytes);
  const actor=structuredClone(actorSource),keys=['nodes','meshes','skins','materials','textures','samplers','images','accessors','bufferViews','animations'];
  const offset=Object.fromEntries(keys.map(k=>[k,(model[k]??=[]).length]));
  const binOffset=align(bin.byteLength);
  // This asset is packaged for offline use, with all resources in one BIN chunk.
  if(actor.buffers.length!==1||actor.images?.some(image=>image.uri))throw Error('UNPACKED_PERSON_ASSET_REQUIRED');
  for(const view of actor.bufferViews){view.byteOffset=binOffset+(view.byteOffset||0);}
  for(const a of actor.accessors){
    if(a.bufferView!==undefined)a.bufferView+=offset.bufferViews;
    if(a.sparse){a.sparse.indices.bufferView+=offset.bufferViews;a.sparse.values.bufferView+=offset.bufferViews;}
  }
  for(const image of actor.images||[])image.bufferView+=offset.bufferViews;
  for(const t of actor.textures||[]){
    if(t.source!==undefined)t.source+=offset.images;
    if(t.sampler!==undefined)t.sampler+=offset.samplers;
  }
  rebaseMaterials(actor.materials||[],offset.textures);
  rebasePrimitives(actor.meshes,offset.accessors,offset.materials);
  for(const n of actor.nodes){
    if(n.mesh!==undefined)n.mesh+=offset.meshes;
    if(n.skin!==undefined)n.skin+=offset.skins;
    if(n.children)n.children=n.children.map(i=>i+offset.nodes);
  }
  for(const skin of actor.skins||[]){
    skin.joints=skin.joints.map(i=>i+offset.nodes);
    if(skin.inverseBindMatrices!==undefined)skin.inverseBindMatrices+=offset.accessors;
    if(skin.skeleton!==undefined)skin.skeleton+=offset.nodes;
  }
  const wave=actor.animations.find(a=>a.name==='wave');
  if(!wave)throw Error('PERSON_WAVE_MISSING');
  wave.name='mark-person-wave';
  for(const sampler of wave.samplers){sampler.input+=offset.accessors;sampler.output+=offset.accessors;}
  for(const channel of wave.channels)channel.target.node+=offset.nodes;
  actor.animations=[wave];
  let low=Infinity,high=-Infinity;
  for(const {primitives} of model.meshes)for(const p of primitives){
    const bounds=model.accessors[p.attributes.POSITION];
    if(bounds.min&&bounds.max){low=Math.min(low,bounds.min[0]);high=Math.max(high,bounds.max[0]);}
  }
  if(!Number.isFinite(low+high))throw Error('WARDROBE_PERSON_BOUNDS');
  const heightMm=Math.min(2500,Math.max(500,Number(height)||1750)),scale=heightMm/(1000*sourceHeight);
  // Mark CAD's front faces negative Z. From this view, +X is the user's left.
  const clearance=.15+.32*scale;
  const x=side==='right'?low-clearance:high+clearance;
  for(const k of keys)model[k].push(...(actor[k]||[]));
  const person=model.nodes.push({name:'Mark scale person',extras:{height_mm:heightMm,side},
    children:actor.scenes[actor.scene||0].nodes.map(i=>i+offset.nodes),
    translation:[x,-sourceFloor*scale,0],rotation:[0,1,0,0],scale:[scale,scale,scale]})-1;
  model.scenes[model.scene||0].nodes.push(person);
  for(const k of ['extensionsUsed','extensionsRequired'])if(actor[k])model[k]=[...new Set([...(model[k]||[]),...actor[k]])];
  return packRoomGlb(model,[{bytes:bin,offset:0},{bytes:personBin,offset:binOffset}],align(binOffset+personBin.byteLength));
}
