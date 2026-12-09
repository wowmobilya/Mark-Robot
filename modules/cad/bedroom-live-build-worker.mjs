import '../../cad-core.js?v=551';
import {makeRealisticWardrobeGlb} from './bedroom-realistic.mjs?v=553';

const assets=new Map();
self.onmessage=({data:{parts,room,textures,newAssets}})=>{
  try{
    for(const [id,bytes] of newAssets)assets.set(id,bytes);
    const wood=new Map(textures.map(([key,slots])=>[key,Object.fromEntries(
      Object.entries(slots).map(([slot,id])=>[slot,assets.get(id)]))]));
    if(room)room.maps=Object.fromEntries(Object.entries(room.maps).map(([key,ids])=>
      [key,Array.isArray(ids)?ids.map(id=>assets.get(id)):assets.get(ids)??null]));
    const geometry=makeRealisticWardrobeGlb(parts,self.WFCadCore,wood,true,room,{panelLighting:true});
    self.postMessage({geometry,bounds:room?.bounds,finish:room?.finish},[geometry.buffer]);
  }catch(error){self.postMessage({error:error.message});}
};
