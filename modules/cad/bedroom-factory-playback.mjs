import {packRoomGlb} from '../../mark-designer/web/room-mesh-glb.mjs';
import {factoryStations,routeForCard,stationJobs} from './bedroom-factory-route.mjs?v=595';
import {assessFactoryPart} from './bedroom-factory-fit.mjs?v=595';
import {recommendFactoryMachine} from './bedroom-factory-auto.mjs?v=595';
import {finishes} from '../../cad-materials.mjs?v=591';

// Local support surfaces, metres, matched to scripts/build-wardrobe-factory.py.
// Each shot follows a blank on its own bench. Never fly a panel through a
// machine or an operator to simulate the transfer between two stations.
const feed={
  stock:[[.23,.377,1.12],[.23,.377,1.24]],
  saw:[[-.22,.871,.96],[-.22,.871,.39]],
  edge:[[-.65,.902,.95],[.48,.902,.95]],
  router:[[-.48,.864,.18],[.02,.864,.18]],
  drill:[[-.42,.946,.13],[.04,.946,.13]],
  assembly:[[-.45,2.121,.10],[-.45,2.121,-.10]],
  quality:[[-.35,.966,.24],[-.35,.966,.01]],
  pack:[[-.39,.636,.12],[-.39,.636,0]]
};

export function factoryPlaybackRoute(card,profile){
  return routeForCard(card,profile).map(stage=>{
    const id=stage.id,models=factoryStations[id].models;
    const suggest=!stage.machine&&stage.mode!=='external'&&!!models?.length;
    const {machine,assessment}=suggest?recommendFactoryMachine(id,card,models):
      {machine:stage.machine,assessment:assessFactoryPart(id,stage.machine,card)};
    return {id,machine,suggested:suggest&&!!machine,status:assessment.status,external:stage.mode==='external',
      clipTime:Object.keys(feed).indexOf(id)*2,operations:stationJobs(id,card).length};
  });
}

export function factoryBlankColor(card){
  const hex=finishes[card.part.finish]?.color??'#c6a16f';
  return [1,3,5].map(i=>{
    const c=parseInt(hex.slice(i,i+2),16)/255;
    return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
  }).concat(1);
}

// One mesh and two scrubbed channels for the entire cut list. Keep the
// workers' original work-cycle and avoid a GLB reload for each selection.
export function factoryLineGlb(buffer,boards){
  const view=new DataView(buffer),size=view.getUint32(12,true);
  const model=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,size)));
  // These three isolated sample boards occupy the exact machine beds used
  // below. Preserve stock stacks, the inspection jig and the assembly bench.
  for(const node of model.nodes){
    if(!['saw','router','drill'].includes(node.name)||node.mesh===undefined)continue;
    const mesh=model.meshes[node.mesh];
    mesh.primitives=mesh.primitives.filter(p=>model.materials[p.material]?.name!=='oak'||
      model.accessors[p.attributes.POSITION].count!==24);
  }
  const binary=new Uint8Array(buffer,28+size);
  const chunks=[{bytes:binary,offset:0}];
  let offset=binary.length;
  function floats(values,type,limits={}){
    const bytes=new Uint8Array(new Float32Array(values).buffer);
    const bufferView=model.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length})-1;
    chunks.push({bytes,offset});offset+=bytes.length;
    return model.accessors.push({bufferView,type,componentType:5126,count:type==='SCALAR'?values.length:values.length/3,...limits})-1;
  }
  const positions=[],normals=[];
  for(const axis of [0,1,2])for(const sign of [-1,1]){
    const n=[0,0,0];n[axis]=sign;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      const p=n.slice();p[(axis+1)%3]=u;p[(axis+2)%3]=v*sign;
      positions.push(p[0]/2,(p[1]+1)/2,p[2]/2);normals.push(...n);
    }
  }
  const material=model.materials.push({name:'cut-list-blank',pbrMetallicRoughness:{
    baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.58}})-1;
  const attributes={POSITION:floats(positions,'VEC3',{min:[-.5,0,-.5],max:[.5,1,.5]}),NORMAL:floats(normals,'VEC3')};
  const mesh=model.meshes.push({primitives:[{material,attributes}]})-1;
  const node=model.nodes.push({mesh,name:'cut-list-blank',scale:[0,0,0]})-1;
  model.scenes[model.scene??0].nodes.push(node);
  function clip(path,keys,interpolation){
    keys.push(keys.at(-1));
    const times=keys.map((_,i)=>i);
    const input=floats(times,'SCALAR',{min:[0],max:[times.at(-1)]}),output=floats(keys.flat(),'VEC3');
    model.animations.push({name:'blank-'+path,samplers:[{input,output,interpolation}],channels:[{sampler:0,target:{node,path}}]});
  }
  clip('scale',[[0,0,0],...boards.map(({width,height,part})=>
    [Math.max(width,height)/1000,part.thickness/1000,Math.min(width,height)/1000])],'STEP');
  clip('translation',Object.entries(feed).flatMap(([id,positions])=>{
    const [x,,z]=factoryStations[id].position;
    return positions.map(([dx,y,dz])=>[x+dx,y,z+dz]);
  }),'LINEAR');
  return packRoomGlb(model,chunks,offset);
}
