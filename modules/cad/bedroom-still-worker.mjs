// Build a static photo model without blocking input or the cancel button.
import '../../cad-core.js?v=610';
import {makeRealisticWardrobeGlb} from './bedroom-realistic.mjs?v=596';

self.onmessage=({data:{parts,maps,room}})=>{
  try{
    const geometry=makeRealisticWardrobeGlb(parts,self.WFCadCore,new Map(maps),false,room,{panelLighting:!!room});
    self.postMessage({geometry,bounds:room?.bounds,finish:room?.finish},[geometry.buffer]);
  }catch{
    self.postMessage({error:true});
  }
};
