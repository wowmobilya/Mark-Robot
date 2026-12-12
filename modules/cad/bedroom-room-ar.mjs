import {makeRealisticWardrobeGlb,wardrobeWoodKeys,loadWardrobeTextureSet} from './bedroom-realistic.mjs?v=593';
import {serializeWardrobeDesign,parseWardrobeDesign} from './bedroom-design-file.mjs?v=593';
import {buildConfiguredWardrobe} from './bedroom-corner.mjs?v=593';
import {roomGeometry,roomDataUrl} from '../../cad-room-ar.mjs?v=556';

export function wardrobeRoomLink(spec,base){
  // Only the validated editable design travels in the local fragment; no camera imagery or project name.
  return roomDataUrl({v:2,wardrobe:JSON.parse(serializeWardrobeDesign(spec))},base);
}
async function textureMaps(parts){
  const maps=await Promise.all(wardrobeWoodKeys(parts).map(async key=>[key,await loadWardrobeTextureSet(key)]));
  return new Map(maps);
}
export async function wardrobeRoomGlb(parts,core){
  // The assembly exporter uses metres and aligns the lowest fitted part with the floor.
  return makeRealisticWardrobeGlb(parts,core,await textureMaps(parts));
}
export async function restoreRoomWardrobe(document){
  const spec=parseWardrobeDesign(JSON.stringify(document));
  if(!globalThis.WFCadCore)await import('../../cad-core.js?v=593');
  const parts=buildConfiguredWardrobe(spec);
  const core=globalThis.WFCadCore,maps=await textureMaps(parts);
  const toFile=assembly=>new File([makeRealisticWardrobeGlb(assembly,core,maps)],'Mark-Wardrobe.glb',{type:'model/gltf-binary'});
  const file=toFile(parts);
  function spreadFile(meshParts,spread){
    const posed=parts.map((part,i)=>{
      const [x,y,z]=meshParts[i].offset;
      const pose=part.pose??{origin:[part.x,part.y,0],rotation:[0,0,0]};
      const [px,py,pz]=pose.origin;
      return {...part,pose:{...pose,origin:[px+x*spread,py-y*spread,pz+z*spread]}};
    });
    return toFile(posed);
  }
  return {geometry:roomGeometry(parts,core),file,spreadFile};
}
