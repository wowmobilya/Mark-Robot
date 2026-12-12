import {rearSeamScrew} from './bedroom-rear-seam.mjs?v=592';
import {hafeleRailSocket,hafeleSocketFaces,socketFaces} from './bedroom-rail-socket.mjs?v=587';
import {staraxLiftGeometry} from './bedroom-starax-lift.mjs?v=585';
import {supplierFinishes} from './bedroom-suppliers.mjs?v=555';
import {wardrobeBackDecors} from './bedroom-back-decors.mjs?v=591';
import {ledSection} from './bedroom-led-profiles.mjs?v=585';
import {makeCadAssemblyGlb} from '../../cad-assembly-glb.mjs?v=592';
import {rigidTransform} from '../../cad-face-sketch.mjs?v=350';
import {addWardrobeContents} from './bedroom-contents.mjs?v=592';
import {isRightHinged} from './bedroom-hinge-side.mjs?v=538';
import {bifoldLeadAngle,bifoldSeamAngle} from './bedroom-bifold.mjs?v=538';
import {finishes} from '../../cad-materials.mjs?v=591';
import {packRoomGlb} from '../../mark-designer/web/room-mesh-glb.mjs';
import {addBedroomRoom,anchorBedroomFrame,bedroomRoomBounds,loadBedroomRoomMaps} from './bedroom-room.mjs?v=595';
import {wardrobeRoomPresetId} from './bedroom-room-presets.mjs?v=551';
import {adaptiveFloorMap,smartRoomAppearance,smartRoomLightProfile} from './bedroom-smart-room.mjs?v=595';
import {shadeWardrobePanels} from './bedroom-panel-light.mjs?v=595';
import {zikon808,edgeBoreFrame} from './bedroom-joinery.mjs?v=592';
import {zikon810Meshes} from './bedroom-zikon-meshes.mjs?v=570';
import {hingeBossScrews,glazedStileMm} from './bedroom-hardware.mjs?v=595';
import {ayderPinAppearance,ayderShelfPin,mesanShelfPin,symPinAppearance,symShelfPin} from './bedroom-shelf-pin.mjs?v=591';

const materialRoot=new URL('../../assets/cad-materials/wardrobe/',import.meta.url);
const studioLight=new URL('../../mark-designer/web/showroom-materials/studio_small_09_1k.hdr',import.meta.url).href;
const surfaceMaps={color:'',orm:'-orm',normal:'-normal'};
const zikonBore=hole=>hole.hardware===zikon808.housing||hole.hardware===zikon808.insert;
// Triangulation of the folded SO CLASS preview channel, including the bevels.
const slideEndTriangles=[[13,0,1],[13,1,2],[13,2,3],[3,4,5],[5,6,7],[5,7,8],
  [5,8,9],[5,9,10],[3,5,10],[3,10,11],[3,11,12],[3,12,13]];
const wood={
  'raw-mdf':{repeat:180,grain:'x'},
  plywood:{repeat:500,grain:'x'},
  oak:{repeat:1830,grain:'y'},
  'american-walnut':{repeat:1000,grain:'x'},
  'smoked-walnut':{repeat:1000,grain:'x'},
  'turkish-walnut':{repeat:1000,grain:'x'}
};
for(const [key,{grain}] of Object.entries(supplierFinishes)){
  if(grain)wood[key]=wood[grain];
}
for(const [key,{texture}] of Object.entries(wardrobeBackDecors)){
  if(texture)wood[key]=wood[texture];
}
function displayHex(linear){
  return '#'+linear.map(v=>{
    const srgb=v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
    return Math.min(255,Math.max(0,Math.round(255*srgb))).toString(16).padStart(2,'0');
  }).join('');
}
// Estimate the visible finish of each run from panel areas in the closed design.
export function roomFinishFromParts(parts){
  const runs=new Map(),areas=new Map();
  function add(key,area){
    if(finishes[key]&&area>0)areas.set(key,(areas.get(key)||0)+area);
  }
  for(const part of parts){
    const key=part.wardrobeRun||'main',id=localId(part);
    if(!runs.has(key))runs.set(key,{front:0,backs:[]});
    const run=runs.get(key),area=part.width*part.height;
    if(id==='base')run.base=part;
    if(id==='back'||part.backSegment)run.backs.push(part);
    if(doorId.test(id)||part.previewExternalDrawer){
      add(part.finish,area);
      run.front+=area;
    }
  }
  for(const {base,backs,front} of runs.values()){
    if(base)add(base.finish,base.width*base.height);
    const total=backs.reduce((sum,p)=>sum+p.width*p.height,0);
    if(total>0 && total-front>total*.04)
      for(const p of backs)add(p.finish,p.width*p.height*(1-front/total));
  }
  if(areas.size<2)return areas.keys().next().value;
  const linear=[0,0,0],total=[...areas.values()].reduce((a,b)=>a+b,0);
  for(const [key,area] of areas){
    const color=linearColor(finishes[key].color.slice(1));
    for(let i=0;i<3;i++)linear[i]+=color[i]*area/total;
  }
  return displayHex(linear);
}
export function wardrobeWoodKeys(parts){
  return [...new Set(parts.map(p=>p.finish).filter(key=>Object.hasOwn(wood,key)))];
}
export async function loadWardrobeTextureSet(key,signal){
  if(!Object.hasOwn(wood,key))throw Error('WARDROBE_TEXTURE');
  const entries=await Promise.all(Object.entries(surfaceMaps).map(async([slot,suffix])=>{
    const source=slot==='color'?key:(wardrobeBackDecors[key]?.texture||supplierFinishes[key]?.grain||key);
    const response=await fetch(new URL(source+suffix+'.jpg',materialRoot),{signal,mode:'same-origin',redirect:'error'});
    if(!response.ok)throw Error('WARDROBE_TEXTURE');
    return [slot,new Uint8Array(await response.arrayBuffer())];
  }));
  return Object.fromEntries(entries);
}
function linearColor(hex){
  return [0,2,4].map(i=>{
    const value=parseInt(hex.slice(i,i+2),16)/255;
    return value<=.04045?value/12.92:((value+.055)/1.055)**2.4;
  });
}
const orbit='155deg 77deg auto';
const labels=['Wardrobe in studio lighting','الخزانة بإضاءة الاستوديو','Stüdyo ışığında gardırop','Dressing sous éclairage studio','Шкаф при студийном освещении'];

// Treat a finish change as a material edit only when the complete board,
// fitting and pose graph matches. A shared GLB material cannot be split in
// place. In that case (or on a changed grain axis), use the worker as usual.
function finishEdits(item,closed,scope){
  if(!item||scope!==item.scope||item.closed.length!==closed.length||!item.viewer.model)return null;
  const changes=new Map(),used=new Set();
  for(let i=0;i<closed.length;i++){
    const {finish:old,material:oldLabel,...a}=item.closed[i];
    const {finish:next,material:newLabel,...b}=closed[i];
    if(a.id!==b.id||a.previewFittingSection||a.previewExplodedBores||JSON.stringify(a)!==JSON.stringify(b))return null;
    if(!old&&!next)continue;
    if(changes.has(old)){if(changes.get(old)!==next)return null;continue;}
    if(used.has(next))return null;
    changes.set(old,next);used.add(next);
  }
  const updates=[];
  for(const [from,to] of changes){
    if(from===to)continue;
    if(!liveFinish(from)||!liveFinish(to))return null;
    const origin=item.uv.get(from);
    if(wood[to]&&(!origin||origin!==wood[to]))return null;
    if(!!wardrobeBackDecors[from]!==!!wardrobeBackDecors[to])return null;
    const m=item.viewer.model.materials.find(m=>m.name===from);
    if(!m||!m.pbrMetallicRoughness?.baseColorTexture?.setTexture)return null;
    updates.push({from,to,m,origin});
  }
  return updates.length?updates:null;
}
const liveFinish=k=>!!finishes[k]&&(!!wood[k]||!!finishes[k].solid)&&
  !['raw-mdf','smoked-glass','mirror','brushed-aluminium'].includes(k)&&!finishes[k].metallic;
function assignMaps(material,maps){
  const pbr=material.pbrMetallicRoughness;
  pbr.baseColorTexture.setTexture(maps?.color??null);
  pbr.metallicRoughnessTexture.setTexture(maps?.orm??null);
  material.normalTexture.setTexture(maps?.normal??null);
  material.occlusionTexture.setTexture(maps?.orm??null);
}

function remapGrain(model,bin,primitive,part,profile,offset){
  const uv=model.accessors[primitive.attributes.TEXCOORD_0],view=model.bufferViews[uv.bufferView];
  const values=new Float32Array(bin.buffer,bin.byteOffset+view.byteOffset+(uv.byteOffset||0),uv.count*2);
  const [tileX,tileY]=finishes[part.finish].tile;
  let normals,out;
  if(part.previewBlindBores?.length||part.previewEdgeBores?.length){
    const attr=model.accessors[primitive.attributes.NORMAL],buffer=model.bufferViews[attr.bufferView];
    normals=new Float32Array(bin.buffer,bin.byteOffset+buffer.byteOffset,uv.count*3);
    const [x,y,z]=rigidTransform(part.pose).vector([0,0,1]);
    out=[x,z,-y];
  }
  // BuildMaterialMesh puts the two four-corner panel faces before the edge strips.
  // The grain follows the long direction on each face, and follows the perimeter on the edges.
  for(let i=0;i<uv.count;i++){
    let u=values[i*2]*tileX/profile.repeat,v=values[i*2+1]*tileY/profile.repeat;
    const edge=normals?Math.abs(out.reduce((sum,n,axis)=>sum+n*normals[3*i+axis],0))<.99:i>=8;
    const grainAlongU=edge||part.width>=part.height;
    if(grainAlongU===(profile.grain==='y'))[u,v]=[v,u];
    values[i*2]=u+offset*.173%1;
    values[i*2+1]=v+offset*.281%1;
  }
}

const glassFrameWidth=part=>Math.min(glazedStileMm,part.width*.2,part.height*.18);

// Resolve front-face axes from the actual CAD pose. Pocket rims and through holes
// can change mesh vertex order, even when the stock outline stays rectangular.
function doorFrontBasis(model,bin,part,panel){
  const pos=model.accessors[panel.attributes.POSITION],view=model.bufferViews[pos.bufferView];
  const xyz=new Float32Array(bin.buffer,bin.byteOffset+view.byteOffset+(pos.byteOffset||0),pos.count*3);
  const pose=rigidTransform(part.pose);
  const axis=vector=>{const [x,y,z]=pose.vector(vector);return [x,z,-y];};
  const u=axis([1,0,0]),v=axis([0,1,0]),out=axis([0,0,1]);
  let left=Infinity,bottom=Infinity,front=-Infinity;
  for(let i=0;i<xyz.length;i+=3){
    const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
    left=Math.min(left,x*u[0]+y*u[1]+z*u[2]);
    bottom=Math.min(bottom,x*v[0]+y*v[1]+z*v[2]);
    front=Math.max(front,x*out[0]+y*out[1]+z*out[2]);
  }
  const origin=u.map((n,i)=>n*left+v[i]*bottom+out[i]*front);
  return {u,v,out,origin,xyz,pos,front};
}
// Sweep one continuous satin-metal pull in the local coordinates of the door's outer face.
// Its axes come from the already posed CAD panel, including the module's display/explode transform.
function doorPull(model,bin,part,panel,metal,append){
  const {u,v,out,origin}=doorFrontBasis(model,bin,part,panel);
  const horizontal=part.previewExternalDrawer===true,width=horizontal?v:u,height=horizontal?u:v;
  const freeEdge=part.finish==='smoked-glass'?glassFrameWidth(part)*.52:Math.min(38,part.width*.2),x=horizontal?part.height*.5:isRightHinged(part)&&part.doorMotion!=='bifold'?freeEdge:part.width-freeEdge;
  const tall=part.pullStyle==='long-brass';
  const mid=horizontal?part.width*.5:Math.min(tall?1090:1050,part.height*.5);
  const half=horizontal?Math.min(80,part.width*.22):Math.min(tall?360:110,part.height*.23),bend=tall?15:12,radius=tall?8:6;
  const low=mid-half,high=mid+half,stand=tall?34:24;
  const path=[[low,-.35,0,1]];
  // [height, projection, tangent along height, tangent along projection] in mm.
  for(let step=0;step<=8;step++){
    const a=step*Math.PI/16;
    path.push([low+bend*(1-Math.cos(a)),stand+bend*Math.sin(a),Math.sin(a),Math.cos(a)]);
  }
  for(let step=0;step<=8;step++){
    const a=step*Math.PI/16;
    path.push([high-bend+bend*Math.sin(a),stand+bend*Math.cos(a),Math.cos(a),-Math.sin(a)]);
  }
  path.push([high,-.35,0,-1]);
  const positions=[],normals=[],colors=[],indices=[],rings=16;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const [r,[y,z,ty,tz]] of path.entries()){
    for(let j=0;j<rings;j++){
      const a=j*2*Math.PI/rings,ac=Math.cos(a),as=Math.sin(a);
      for(let axis=0;axis<3;axis++){
        const n=width[axis]*ac+(height[axis]*tz-out[axis]*ty)*as;
        const coord=origin[axis]+(x*width[axis]+y*height[axis]+z*out[axis]+n*radius)/1000;
        const rounded=Math.fround(coord);
        positions.push(rounded);normals.push(n);min[axis]=Math.min(min[axis],rounded);max[axis]=Math.max(max[axis],rounded);
      }
      if(tall)colors.push(238,171,83,255);else colors.push(106,80,57,255); // Linear vertex tint over the shared satin aluminium base.
      if(r<path.length-1){
        const p=r*rings+j,q=r*rings+(j+1)%rings;
        indices.push(p,q,p+rings,q,q+rings,p+rings);
      }
    }
  }
  function attribute(data,type,componentType,extra={}){
    return model.accessors.push({bufferView:append(data,34962),count:positions.length/3,type,componentType,...extra})-1;
  }
  const attributes={POSITION:attribute(new Float32Array(positions),'VEC3',5126,{min,max}),
    NORMAL:attribute(new Float32Array(normals),'VEC3',5126),
    COLOR_0:attribute(new Uint8Array(colors),'VEC4',5121,{normalized:true})};
  const index=model.accessors.push({bufferView:append(new Uint16Array(indices),34963),count:indices.length,type:'SCALAR',componentType:5123})-1;
  return {attributes,indices:index,material:metal,extras:{accessory:horizontal?'drawer-pull':'display-pull',partId:part.id}};
}

// Millimetre-scale half-round reeds share the panel's outer face and hinge transform.
function ribbedFace(model,bin,part,panel,append){
  const {u,v,out,origin}=doorFrontBasis(model,bin,part,panel);
  const positions=[],normals=[],uv=[],indices=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const count=9,pitch=Math.min(11.5,part.width*.32/count),radius=pitch*.36;
  for(let reed=0;reed<count;reed++){
    const inset=14+(reed+.5)*pitch,c=isRightHinged(part)?part.width-inset:inset;
    const start=positions.length/3;
    for(let segment=0;segment<=8;segment++){
      const angle=segment*Math.PI/8,cos=-Math.cos(angle),sin=Math.sin(angle),x=c+radius*cos;
      for(const y of [3,part.height-3]){
        for(let k=0;k<3;k++){
          const p=Math.fround(origin[k]+(x*u[k]+y*v[k]+(radius*sin+.08)*out[k])*.001);
          positions.push(p);min[k]=Math.min(p,min[k]);max[k]=Math.max(p,max[k]);normals.push(u[k]*cos+out[k]*sin);
        }
        uv.push(y*.001,x*.001);
      }
      if(segment<8){const j=start+2*segment;indices.push(j,j+2,j+1,j+1,j+2,j+3);}
    }
  }
  const attr=(arr,type,extra={})=>model.accessors.push({bufferView:append(new Float32Array(arr),34962),
    componentType:5126,type,count:positions.length/3,...extra})-1;
  return {attributes:{POSITION:attr(positions,'VEC3',{min,max}),NORMAL:attr(normals,'VEC3'),TEXCOORD_0:attr(uv,'VEC2')},
    indices:model.accessors.push({bufferView:append(new Uint16Array(indices),34963),componentType:5123,type:'SCALAR',count:indices.length})-1,
    material:panel.material,extras:{accessory:'reeded-front',reedCount:count}};
}

const doorId=/^bay-(\d+)-door-([12])$/;
function hingeClip(bay){return 'mark-hinge-'+bay;}
const localId=p=>p.wardrobeLocalId||p.id;
const localPose=p=>p.wardrobeLocalPose||p.pose;
const clipBay=(part,id)=>(part.wardrobeRun==='return'?'wing-':'')+id[1];

// Recover the assembled hinge datum from the two discrete poses supplied by inspectBay.
// This keeps layout, finishes and texture buffers unchanged for repeated door operations.
export function wardrobeDoorScene(parts){
  const states=new Map(),leaves=new Map();
  // For a fitting close-up retain the exact installed open poses of both mounting faces.
  if(parts.some(part=>part.previewInstalledHingePose))return {closed:parts,states,leaves};
  const closed=parts.map(part=>{
    if(part.previewExplodedBores)return part;
    const id=doorId.exec(localId(part));
    if(!id){
      if(!part.previewHingeLinks)return part;
      // Door movement uses the existing animation clip on a cached cabinet.
      return {...part,previewHingeLinks:part.previewHingeLinks.map(({closedCup,...link})=>({...link,hingeCup:closedCup??link.hingeCup}))};
    }
    const pose=localPose(part),right=isRightHinged(part),angle=pose.rotation[2];
    const bifold=part.doorMotion==='bifold',open=bifold?!!part.wardrobeClosedPose:angle===(right?90:-90);
    if(pose.rotation[0]!==90||pose.rotation[1]!==0||(!open&&angle!==0))return part;
    const [x,y,z]=pose.origin,w=right?part.width:0,t=part.thickness;
    states.set(clipBay(part,id),open||states.get(clipBay(part,id))===true);
    leaves.set(part.id,open);
    const origin=open?[x-w+(right?t:-t),y+t+w,z]:[x,y,z];
    const closed=bifold?(part.wardrobeClosedPose||pose):{origin:origin.map(n=>Math.round(n*1e7)/1e7),rotation:[90,0,0]};
    const {wardrobeClosedPose,...assembled}=part;
    if(part.wardrobeRun==='return'){
      const [wx,wy,wz]=part.wardrobeRunOrigin,[u,v,h]=closed.origin;
      return {...assembled,wardrobeLocalPose:closed,pose:{origin:[wx+v,wy-u,wz+h],rotation:[90,0,-90]}};
    }
    return {...assembled,pose:closed};
  });
  return {closed,states,leaves};
}
// The viewer animates a closed drawer along its own run. Keep cut dimensions
// and static photo/inspection poses in millimetres outside this live scene.
const drawerId=/^((?:wing-)?bay-\d+-drawer-\d+)-(.+)$/;
export function slidingDrawerScene(parts){
  const states=new Map(),travel=new Map();
  if(parts.some(p=>p.previewExplodedBores||p.previewInstalledHingePose||p.previewFittingSection))
    return {parts,states};
  for(const part of parts){
    const match=drawerId.exec(part.id);
    if(match?.[2]!=='bottom')continue;
    const stroke=part.previewDrawerTravel??part.height*.7;
    if(!(stroke>0&&Number.isFinite(stroke)))continue;
    travel.set(match[1],stroke);
    states.set(match[1],Boolean(part.previewDrawerExtension));
  }
  if(!travel.size)return {parts,states};
  const closed=parts.map(part=>{
    const id=drawerId.exec(part.id)?.[1],stroke=travel.get(id);
    if(!stroke)return part;
    const {previewDrawerExtension=0,...rest}=part;
    const unpose=(pose,k)=>({...pose,origin:pose.origin.map((n,i)=>i===k?Math.round((n+previewDrawerExtension)*1e7)/1e7:n)});
    const wing=part.wardrobeRun==='return';
    return {...rest,pose:unpose(part.pose,wing?0:1),
      ...(wing?{wardrobeLocalPose:unpose(part.wardrobeLocalPose,1)}:{}),previewSlide:{id,stroke,wing}};
  });
  return {parts:closed,states};
}
function addDrawerClips(model,parts,append){
  const clips=new Map(),byMesh=new Map();
  const accessor=(numbers,type,extra={})=>model.accessors.push({bufferView:append(new Float32Array(numbers)),componentType:5126,count:3,type,...extra})-1;
  let input;
  model.nodes.forEach((node,i)=>{if(node.mesh!==undefined)byMesh.set(node.mesh,i);});
  for(const [i,p] of parts.entries()){
    if(!p.previewSlide)continue;
    const {id,stroke,wing}=p.previewSlide;
    if(!clips.has(id))clips.set(id,{name:'mark-leaf-'+id,samplers:[],channels:[]});
    const clip=clips.get(id),mesh=model.meshes[i];
    function slide(node,ratio){
      input??=accessor([0,1,2],'SCALAR',{min:[0],max:[2]});
      const distance=ratio*stroke/1000;
      const vector=wing?[-distance,0,0]:[0,0,distance];
      const output=accessor([0,0,0,...vector,...vector],'VEC3');
      const sampler=clip.samplers.push({input,output,interpolation:'LINEAR'})-1;
      clip.channels.push({target:{node,path:'translation'},sampler});
    }
    slide(byMesh.get(i),1);
    // The intermediate channel telescopes at half travel. The carcass rail
    // remains on the side panel, and the inner rail moves with the box.
    const channels=mesh.primitives.filter(q=>q.extras?.telescoping);
    if(!channels.length)continue;
    mesh.primitives=mesh.primitives.filter(q=>!q.extras?.telescoping);
    const channel=model.meshes.push({name:p.id+'-carriage',primitives:channels})-1;
    const node=model.nodes.push({mesh:channel,name:p.id+'-carriage'})-1;
    model.nodes[0].children.push(node);
    slide(node,.5);
  }
  if(clips.size)(model.animations??=[]).push(...clips.values());
}
function addHingeClips(model,bin,parts,core,append){
  const clips=new Map(),outputs=new Map(),leaves=[];
  const folds=new Map(),nested=new Set();
  function accessor(numbers,type,count,min,max){
    return model.accessors.push({bufferView:append(new Float32Array(numbers)),componentType:5126,count,type,min,max})-1;
  }
  let input;
  for(const [i,part] of parts.entries()){
    const id=doorId.exec(localId(part));if(!id||localPose(part).rotation.join(',')!=='90,0,0')continue;
    const bay=clipBay(part,id);
    const hand=isRightHinged(part)?1:-1,nodeIndex=model.nodes[0].children[i];
    const pos=model.accessors[model.meshes[i].primitives[0].attributes.POSITION],view=model.bufferViews[pos.bufferView];
    const xyz=new Float32Array(bin.buffer,bin.byteOffset+view.byteOffset+(pos.byteOffset||0),pos.count*3);
    const [x0,y0]=core.partVertices(part)[0],frame=rigidTransform(part.pose);
    // Drilled faces append their pocket rims immediately after the outline. The
    // hinge axis is a stock datum, independent of GLB tessellation or machining.
    const datum=(u,v,w)=>{
      const [dx,dy,dz]=frame.vector([u-x0,v-y0,w]);
      return [xyz[0]+dx/1000,xyz[1]+dz/1000,xyz[2]-dy/1000];
    };
    const bifold=part.doorMotion==='bifold',follower=bifold&&id[2]==='2';
    const parent=folds.get(bay);
    const pivot=follower&&parent?datum(0,0,0).map((v,k)=>(v+parent.rearSeam[k])*.5):datum(!bifold&&hand===1?part.width:0,0,part.thickness);
    model.nodes[nodeIndex].translation=pivot.map(n=>-n);
    const node=model.nodes.push({name:part.id+'-hinge',translation:follower&&parent?pivot.map((v,k)=>v-parent.pivot[k]):pivot,
      children:[nodeIndex],extras:{hingeSide:bifold?'left':hand===1?'right':'left',...(bifold?{doorMotion:'bifold'}:{})}})-1;
    model.nodes[0].children[i]=node;
    if(bifold&&!follower)folds.set(bay,{node,pivot,rearSeam:datum(part.width,0,0)});
    if(follower&&parent){model.nodes[parent.node].children.push(node);nested.add(node);}
    if(input===undefined)input=accessor([0,1,2],'SCALAR',3,[0],[2]);
    const degrees=bifold?(follower?bifoldSeamAngle:bifoldLeadAngle):hand*90;
    if(!outputs.has(degrees)){
      const half=degrees*Math.PI/360,q=[0,Math.sin(half),0,Math.cos(half)];
      // Time 1 is fully open, held through 2 to avoid wrap at the clip boundary.
      outputs.set(degrees,accessor([0,0,0,1,...q,...q],'VEC4',3));
    }
    if(!clips.has(bay))clips.set(bay,{name:hingeClip(bay),samplers:[],channels:[]});
    const clip=clips.get(bay),sampler=clip.samplers.push({input,output:outputs.get(degrees),interpolation:'LINEAR'})-1;
    clip.channels.push({target:{node,path:'rotation'},sampler});
    leaves.push({name:'mark-leaf-'+part.id,samplers:[clip.samplers[sampler]],channels:[{target:{node,path:'rotation'},sampler:0}]});
  }
  bindHingeArms(model,append);
  if(nested.size)model.nodes[0].children=model.nodes[0].children.filter(node=>!nested.has(node));
  if(clips.size)model.animations=[...clips.values(),...leaves];
}
// Two rigid attachments: the plate end stays bolted to the side panel and
// the cup end follows the leaf pivot during native model-viewer animation.
function bindHingeArms(model,append){
  const arms=model.nodes.filter(node=>node.extras?.hingeArmDoor);
  if(!arms.length)return;
  const pivots=new Map(model.nodes.map((node,index)=>[node.name,index]));
  const skins=new Map();
  const fixed=model.nodes.push({name:'Fixed hinge plates'})-1;
  model.nodes[0].children.push(fixed);
  const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
  for(const arm of arms){
    const pivot=pivots.get(arm.extras.hingeArmDoor+'-hinge');
    if(pivot===undefined)continue;
    if(!skins.has(pivot)){
      const inverse=[...identity],origin=model.nodes[pivot].translation;
      for(let axis=0;axis<3;axis++)inverse[12+axis]=-origin[axis];
      const matrices=model.accessors.push({bufferView:append(new Float32Array([...identity,...inverse])),
        componentType:5126,count:2,type:'MAT4'})-1;
      model.skins??=[];
      skins.set(pivot,model.skins.push({joints:[fixed,pivot],inverseBindMatrices:matrices})-1);
    }
    arm.skin=skins.get(pivot);
    const primitive=model.meshes[arm.mesh].primitives[0],attrs=primitive.attributes,count=model.accessors[attrs.POSITION].count;
    const joints=new Uint8Array(count*4),weights=new Float32Array(count*4);
    for(let i=0;i<count;i++){
      // The clip housing stays rigid on its plate. Only the two short links span the joints.
      const linkIndex=i-arm.extras.clipVertices;
      joints[i*4]=linkIndex>=0&&(linkIndex%4===1||linkIndex%4===2)?1:0;
      weights[i*4]=1;
    }
    attrs.JOINTS_0=model.accessors.push({bufferView:append(joints,34962),componentType:5121,count,type:'VEC4'})-1;
    attrs.WEIGHTS_0=model.accessors.push({bufferView:append(weights,34962),componentType:5126,count,type:'VEC4'})-1;
  }
}
// A short, downward light pool makes the diffuser illuminate its own compartment.
// Linear RGB preview tints. Keep the existing 3000 K appearance for old designs.
const ledStyles={
  3000:{name:'Warm',light:[1,.77,.51],glow:[1,.78,.5],surface:[1,.92,.73,1]},
  4000:{name:'Neutral',light:[1,.88,.72],glow:[1,.89,.73],surface:[1,.97,.89,1]},
  5000:{name:'Cool white',light:[1,.96,.89],glow:[1,.96,.91],surface:[1,.99,.97,1]}
};
function addCompartmentLight(model,position,direction,width,reach,lightLimit,style){
  const extension='KHR_lights_punctual';
  model.extensions??={};
  if(!model.extensions[extension]){
    (model.extensionsUsed??=[]).push(extension);
    model.extensions[extension]={lights:[]};
  }
  const lights=model.extensions[extension].lights;
  // Keep the real-time spot count bounded on mobile GPUs. Every installed diffuser still emits.
  if(lights.length>=lightLimit)return;
  const cone=Math.min(.59,Math.atan(width/Math.max(.5,reach)));
  const light=lights.push({name:'Wardrobe '+style.name.toLowerCase()+' LED',type:'spot',color:style.light,
    intensity:reach<.8?3.4:6,range:reach,spot:{innerConeAngle:cone*.58,outerConeAngle:cone}})-1;
  // Quaternion rotating glTF's forward axis (-Z) toward the interior.
  const [dx,dy,dz]=direction,q=dz>1-1e-12?[0,1,0,0]:[dy,-dx,0,1-dz],length=Math.hypot(...q);
  const node=model.nodes.push({name:'Compartment LED',translation:position,rotation:q.map(v=>v/length),
    extensions:{[extension]:{light}}})-1;
  model.nodes[0].children.push(node);
}
function mountedLighting(model,part,panel,core,append,lightLimit,channelMaterial){
  const pos=model.accessors[panel.attributes.POSITION];
  // The export rotates the return run by -90° and reflects Z at the scene root.
  const angle=(part.wardrobeRunAngle??0)*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
  const vector=([x,y,z])=>[x*cos-y*sin,z,-x*sin-y*cos];
  const installed=rigidTransform(part.previewLightMountPose);
  const corners=core.partVertices(part).flatMap(([x,y])=>[0,part.thickness].map(z=>vector(installed.point([x,y,z]))));
  const datum=pos.min.map((n,i)=>n-Math.min(...corners.map(p=>p[i]))/1000);
  const point=value=>vector(value).map((n,i)=>datum[i]+n/1000);
  const groups=new Map();
  function face(material,points,normal){
    if(!groups.has(material))groups.set(material,{positions:[],normals:[],indices:[]});
    const g=groups.get(material),offset=g.positions.length/3;
    const direction=vector(normal);
    for(const p of points){g.positions.push(...p);g.normals.push(...direction);}
    // End-cap polygons can begin with collinear points on the lip.
    for(let i=1;i<points.length-1;i++){
      const a=points[i].map((n,k)=>n-points[0][k]),b=points[i+1].map((n,k)=>n-points[0][k]);
      const cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
      const facing=cross.reduce((sum,n,k)=>sum+n*direction[k],0);
      if(Math.abs(facing)>1e-14)g.indices.push(offset,offset+(facing>0?i:i+1),offset+(facing>0?i+1:i));
    }
  }
  for(const {center,axis,normal,length,reach,temperature,profile} of part.previewMountedLights){
    const style=ledStyles[temperature]??ledStyles[3000];
    // Project cabinet depth onto the mounting plane. The lens on an angled
    // profile must face the back of the bay on both jambs and on pitched tops.
    const across=axis.map((n,i)=>(i===1?1:0)-n*axis[1]-normal[i]*normal[1]);
    const distance=Math.hypot(...across);
    for(let i=0;i<3;i++)across[i]/=distance;
    const at=(end,[w,h])=>point(center.map((n,i)=>n+axis[i]*end*length/2+across[i]*w+normal[i]*(h-2)));
    const {outline,lens}=ledSection(profile);
    for(const [i,a] of outline.entries()){
      const b=outline[(i+1)%outline.length],dw=b[0]-a[0],dh=b[1]-a[1],norm=Math.hypot(dw,dh);
      const outward=normal.map((n,k)=>(across[k]*dh-n*dw)/norm);
      face(i===lens?style:null,[at(-1,a),at(1,a),at(1,b),at(-1,b)],outward);
      if(i===lens){
        const source=at(0,[(a[0]+b[0])/2,(a[1]+b[1])/2]);
        const direction=vector(outward);
        addCompartmentLight(model,source.map((v,k)=>v+.014*direction[k]),direction,length/1000,reach,lightLimit,style);
      }
    }
    for(const end of [-1,1])face(null,outline.map(p=>at(end,p)),axis.map(n=>end*n));
  }
  return [...groups].map(([style,{positions,normals,indices}])=>{
    const a=new Float32Array(positions),mins=[Infinity,Infinity,Infinity],maxs=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<a.length;i++){const j=i%3;mins[j]=Math.min(mins[j],a[i]);maxs[j]=Math.max(maxs[j],a[i]);}
    const attributes={POSITION:model.accessors.push({bufferView:append(a,34962),componentType:5126,count:a.length/3,type:'VEC3',min:mins,max:maxs})-1,
      NORMAL:model.accessors.push({bufferView:append(new Float32Array(normals),34962),componentType:5126,count:a.length/3,type:'VEC3'})-1};
    const idx=model.accessors.push({bufferView:append(new Uint16Array(indices),34963),componentType:5123,count:indices.length,type:'SCALAR'})-1;
    if(!style)return {attributes,indices:idx,material:channelMaterial,extras:{accessory:'led-profile'}};
    const name=style.name+' LED diffuser';
    let material=model.materials.findIndex(item=>item.name===name);
    if(material===-1)material=model.materials.push({name,doubleSided:true,emissiveFactor:style.glow,
      pbrMetallicRoughness:{baseColorFactor:style.surface,metallicFactor:0,roughnessFactor:.65}})-1;
    return {attributes,indices:idx,material,extras:{accessory:'display-led'}};
  });
}

// A silvered face and four ground bevels reflect the HDR environment. The exposed
// glass perimeter and opaque rear carrier have their own optical response.
function liftPrimitives(model,bin,part,panel,core,append,material){
  const attr=model.accessors[panel.attributes.POSITION],view=model.bufferViews[attr.bufferView];
  const origin=new Float32Array(bin.buffer,bin.byteOffset+view.byteOffset+(attr.byteOffset||0),3);
  const [x0,y0]=core.partVertices(part)[0],transform=rigidTransform(part.pose);
  const pools=new Map(),finish={metal:'Starax chromed steel',grey:'Starax grey',dark:'Starax dark grip'};
  for(const section of staraxLiftGeometry(part.width)){
    if(!pools.has(section.material))pools.set(section.material,{positions:[],normals:[],indices:[],components:[]});
    const p=pools.get(section.material),offset=p.positions.length/3;
    p.components.push(section.part);
    for(let i=0;i<section.positions.length;i+=3){
      const [x,y,z]=transform.vector([section.positions[i]-x0,section.positions[i+1]-y0,section.positions[i+2]]);
      const [nx,ny,nz]=transform.vector(section.normals.slice(i,i+3));
      p.positions.push(Math.fround(origin[0]+x/1000),Math.fround(origin[1]+z/1000),Math.fround(origin[2]-y/1000));
      p.normals.push(nx,nz,-ny);
    }
    for(const index of section.indices)p.indices.push(offset+index);
  }
  function attribute(data,extra={}){
    return model.accessors.push({bufferView:append(new Float32Array(data),34962),componentType:5126,type:'VEC3',count:data.length/3,...extra})-1;
  }
  return [...pools].map(([key,p])=>{
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(const [i,n] of p.positions.entries()){const k=i%3;min[k]=Math.min(n,min[k]);max[k]=Math.max(n,max[k]);}
    return {attributes:{POSITION:attribute(p.positions,{min,max}),NORMAL:attribute(p.normals)},
      indices:model.accessors.push({bufferView:append(new Uint16Array(p.indices),34963),componentType:5123,type:'SCALAR',count:p.indices.length})-1,
      material:material(finish[key]),extras:{accessory:'starax-lift',partId:part.id,components:p.components}};
  });
}

function silverMirror(model,bin,part,panel,append,material){
  const {u,v,out,origin,xyz,pos,front}=doorFrontBasis(model,bin,part,panel);
  const glass=Math.min(4,part.thickness/3);
  const bevel=Math.min(1.6,glass*.4,part.width/10,part.height/10);
  function ring(inset,depth){
    return [[inset,inset],[part.width-inset,inset],[part.width-inset,part.height-inset],[inset,part.height-inset]].map(([x,y])=>
      origin.map((value,i)=>value+(x*u[i]+y*v[i]-depth*out[i])/1000));
  }
  function bridge(lower,upper){
    return lower.map((p,i)=>[p,lower[(i+1)%4],upper[(i+1)%4],upper[i]]);
  }
  function surface(quads,key){
    const positions=[],normals=[],indices=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(const quad of quads){
      const a=quad[1].map((x,i)=>x-quad[0][i]),b=quad[2].map((x,i)=>x-quad[0][i]);
      const cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
      const normal=cross.map(n=>n/Math.hypot(...cross)),offset=positions.length/3;
      for(const point of quad){
        const vertex=point.map(Math.fround);positions.push(...vertex);normals.push(...normal);
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],vertex[i]);max[i]=Math.max(max[i],vertex[i]);}
      }
      indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
    }
    const attr=(data,extra={})=>model.accessors.push({bufferView:append(new Float32Array(data),34962),
      componentType:5126,type:'VEC3',count:data.length/3,...extra})-1;
    return {attributes:{POSITION:attr(positions,{min,max}),NORMAL:attr(normals)},
      indices:model.accessors.push({bufferView:append(new Uint16Array(indices),34963),componentType:5123,count:indices.length,type:'SCALAR'})-1,
      material:material(key)};
  }
  const face=ring(bevel,0),rim=ring(0,bevel),rear=ring(0,glass);
  // Shorten the original carrier only after the handle and animated hinge pivot are
  // located on the original front. The finished door retains its specified thickness.
  for(let i=0;i<pos.count;i++){
    const z=xyz[3*i]*out[0]+xyz[3*i+1]*out[1]+xyz[3*i+2]*out[2];
    if(Math.abs(z-front)<1e-6){
      for(let k=0;k<3;k++)xyz[3*i+k]-=glass*out[k]/1000;
    }
  }
  pos.min=[Infinity,Infinity,Infinity];pos.max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<xyz.length;i++){const k=i%3;pos.min[k]=Math.min(pos.min[k],xyz[i]);pos.max[k]=Math.max(pos.max[k],xyz[i]);}
  panel.material=material('Mirror backing');
  return [surface([face,...bridge(rim,face)],'mirror'),surface(bridge(rear,rim),'Polished glass edge')];
}

// The glass sits in a genuine opening. All three surfaces belong to the leaf mesh
// and inherit its hinge pose, including return wings and folding leaves.
function glazedLeaf(model,bin,part,panel,append,material){
  const {u,v,out,origin}=doorFrontBasis(model,bin,part,panel);
  const border=glassFrameWidth(part);
  const thick=part.thickness,bevel=Math.min(1.2,thick*.12),gasket=2.2;
  const aperture=border+gasket,paneDepth=thick*.45;
  const ring=(edge,depth)=>[[edge,edge],[part.width-edge,edge],[part.width-edge,part.height-edge],[edge,part.height-edge]]
    .map(([x,y])=>origin.map((val,i)=>val+(x*u[i]+y*v[i]-depth*out[i])/1000));
  const bridge=(a,b)=>a.map((p,i)=>[p,a[(i+1)%4],b[(i+1)%4],b[i]]);
  function surface(quads,key,kind){
    const vertices=[],normals=[],indices=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(const quad of quads){
      const a=quad[1].map((x,i)=>x-quad[0][i]),b=quad[2].map((x,i)=>x-quad[0][i]);
      const cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
      const normal=cross.map(x=>x/Math.hypot(...cross)),offset=vertices.length/3;
      for(const point of quad){
        const vertex=point.map(Math.fround);vertices.push(...vertex);normals.push(...normal);
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],vertex[i]);max[i]=Math.max(max[i],vertex[i]);}
      }
      indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
    }
    const attr=(items,bounds={})=>model.accessors.push({bufferView:append(new Float32Array(items),34962),componentType:5126,
      count:items.length/3,type:'VEC3',...bounds})-1;
    return {attributes:{POSITION:attr(vertices,{min,max}),NORMAL:attr(normals)},
      indices:model.accessors.push({bufferView:append(new Uint16Array(indices),34963),componentType:5123,count:indices.length,type:'SCALAR'})-1,
      material:material(key),extras:{accessory:kind}};
  }
  const front=ring(bevel,0),inside=ring(border-bevel,0),reveal=ring(border,bevel),back=ring(0,thick),innerBack=ring(border,thick);
  const frame=surface([...bridge(front,inside),...bridge(inside,reveal),...bridge(reveal,innerBack),
    ...bridge(innerBack,back),...bridge(back,ring(0,bevel)),...bridge(ring(0,bevel),front)],'Satin glazed-door aluminium','glass-frame');
  const seal=surface(bridge(ring(border,paneDepth),ring(aperture,paneDepth)),'Glazing gasket','glass-gasket');
  const glass=surface([ring(aperture,paneDepth)],'Smoked door glazing','smoked-glass');
  return [frame,seal,glass];
}

function addZikonMesh(model,append,material,library,key,center,basis,partId){
  let mesh=library.get(key);
  if(mesh===undefined){
    const unpack=(encoded,signed)=>{
      const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
      const view=new DataView(bytes.buffer);
      return signed?Float32Array.from({length:bytes.length/2},(_,i)=>view.getInt16(i*2,true)*1e-6):
        Uint16Array.from({length:bytes.length/2},(_,i)=>view.getUint16(i*2,true));
    };
    const [vertices,faces]=zikon810Meshes[key],positions=unpack(vertices,true),indices=unpack(faces,false);
    const normals=new Float32Array(positions.length),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
      const ab=[0,1,2].map(n=>positions[b+n]-positions[a+n]),ac=[0,1,2].map(n=>positions[c+n]-positions[a+n]);
      const cross=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
      for(const at of [a,b,c])for(let n=0;n<3;n++)normals[at+n]+=cross[n];
    }
    for(let i=0;i<positions.length;i+=3){
      const length=Math.hypot(normals[i],normals[i+1],normals[i+2]);
      for(let n=0;n<3;n++){
        min[n]=Math.min(min[n],positions[i+n]);max[n]=Math.max(max[n],positions[i+n]);
        normals[i+n]=length?normals[i+n]/length:Number(n===2);
      }
    }
    const attr=(array,type,count,componentType,target,extra={})=>model.accessors.push({
      bufferView:append(array,target),type,count,componentType,...extra
    })-1;
    const kind={insert:'Zikon ivory plastic insert',cap:'Zikon cream cover',cam:'Satin runner steel',stud:'Satin runner steel'};
    const primitive={attributes:{POSITION:attr(positions,'VEC3',positions.length/3,5126,34962,{min,max}),
      NORMAL:attr(normals,'VEC3',normals.length/3,5126,34962)},
      indices:attr(indices,'SCALAR',indices.length,5123,34963),material:material(kind[key])};
    if(key==='insert'){
      const sleeve=zikon808.sleeve;
      primitive.extras={accessory:'zikon-insert',component:zikon808.insert,partNumber:sleeve.partNumber,
        material:sleeve.material,sourcePart:sleeve.sourcePart,diameterMm:sleeve.modelDiameter,lengthMm:sleeve.length,
        seatDiameterMm:sleeve.seatDiameter};
    }
    mesh=model.meshes.push({name:'Zikon '+key,primitives:[primitive]})-1;
    library.set(key,mesh);
  }
  const matrix=[...basis.flatMap(column=>[...column,0]),...center,1];
  model.nodes[0].children.push(model.nodes.push({mesh,matrix,name:'Zikon '+key+' · '+partId,extras:{accessory:'zikon-'+key,partId}})-1);
}

import {drawSmartSlide,smartLocks} from './bedroom-concealed-runner.mjs?v=595';
import {starwoodSametListing} from './bedroom-runner-catalog.mjs?v=585';

function fittingGeometry(model,bin,part,panel,core,append,material,zikonLibrary){
  const faceHoles=[...(part.drilling??[]),...(part.previewHingeReference??[])],edgeHoles=part.edgeDrilling??[];
  const gap=part.previewExplodedBores?24:0;
  const faceZ=(face,height=0)=>face==='top'?part.thickness+gap+height:-gap-height;
  const accessor=model.accessors[panel.attributes.POSITION],view=model.bufferViews[accessor.bufferView];
  const origin=new Float32Array(bin.buffer,bin.byteOffset+view.byteOffset+(accessor.byteOffset||0),3);
  const [x0,y0]=core.partVertices(part)[0],transform=rigidTransform(part.pose);
  function direction(local){
    const [x,y,z]=transform.vector(local);
    return [x,z,-y];
  }
  const point=([x,y,z])=>direction([x-x0,y-y0,z]).map((n,i)=>origin[i]+n/1000);
  const primitive=(positions,normals,indices,key,accessory,hardwareCodes=[])=>{
    if(!indices.length)return null;
    const data=new Float32Array(positions),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<data.length;i++){const k=i%3;min[k]=Math.min(min[k],data[i]);max[k]=Math.max(max[k],data[i]);}
    const add=(values,type,count,componentType,target,extra={})=>model.accessors.push({
      bufferView:append(values,target),componentType,count,type,...extra
    })-1;
    const wide=data.length/3>65535;
    return {attributes:{
      POSITION:add(data,'VEC3',data.length/3,5126,34962,{min,max}),
      NORMAL:add(new Float32Array(normals),'VEC3',data.length/3,5126,34962)
    },indices:add(wide?new Uint32Array(indices):new Uint16Array(indices),'SCALAR',indices.length,wide?5125:5123,34963),
    material:material(key),extras:{accessory,partId:part.id,...(hardwareCodes.length?{
      products:[...new Set(hardwareCodes)].map(sku=>({sku,retailListing:starwoodSametListing(sku),...(sku===rearSeamScrew.code?{manufacturer:rearSeamScrew.source}:{})}))
    }:{})}};
  };
  const centers=[],normals=[],triangles=[];
  function mark(center,radius,axis,sign){
    const vector=[0,0,0];vector[axis]=sign;
    const start=centers.length/3,normal=direction(vector);
    centers.push(...point(center));normals.push(...normal);
    const segments=16;
    for(let i=0;i<segments;i++){
      const a=i*Math.PI*2/segments,dx=radius*Math.cos(a),dy=radius*Math.sin(a);
      const offset=axis===2?[dx,dy,0]:axis===1?[dx,0,dy]:[0,dx,dy];
      centers.push(...point(center.map((v,k)=>v+offset[k])));
      normals.push(...normal);
      triangles.push(start,start+i+1,start+(i+1)%segments+1);
    }
  }
  for(const hole of faceHoles){
    if(gap||zikonBore(hole)||hole.role==='hinge-cup'||hole.role==='hinge-inserta')continue;
    const top=hole.face==='top';
    mark([hole.x,hole.y,top?part.thickness+.14:-.14],hole.diameter/2,2,top?1:-1);
  }
  for(const hole of gap?[]:edgeHoles){
    const onX=hole.edge==='xMin'||hole.edge==='xMax',low=hole.edge==='xMin'||hole.edge==='yMin';
    const entry=onX?[low?-.14:part.width+.14,hole.y,hole.z]:[hole.x,low?-.14:part.height+.14,hole.z];
    mark(entry,hole.diameter/2,onX?0:1,low?-1:1);
  }
  const rows=new Map();
  for(const hole of faceHoles){
    if(hole.role!=='runner-system')continue;
    const key=hole.face+':'+hole.y;
    rows.set(key,Math.min(hole.x,rows.get(key)??Infinity));
  }
  const rails=[],railNormals=[],railTriangles=[];
  const smartSteel=[[],[],[]],smartLock=[[],[],[]],smartLever=[[],[],[]];
  const fittings=[],fittingNormals=[],fittingTriangles=[];
  const fasteners=[],fastenerNormals=[],fastenerTriangles=[];
  const plates=[],plateNormals=[],plateTriangles=[];
  const studs=[],studNormals=[],studTriangles=[];
  const pins=[],pinNormals=[],pinTriangles=[];
  const plasticPins=[[],[],[]];
  const symBarrels=[[],[],[]],symStems=[[],[],[]];
  function facePoint(hole,x,y,height){
    const z=faceZ(hole.face,height);
    return point([hole.x+x,hole.y+y,z]);
  }
  function faceQuad(hole,corners,positions,surfaceNormals,indices){
    const vertices=corners.map(([x,y,h])=>facePoint(hole,x,y,h));
    const [a,b,c]=vertices;
    const ab=b.map((n,i)=>n-a[i]),ac=c.map((n,i)=>n-a[i]);
    const normal=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
    const length=Math.hypot(...normal),sign=hole.face==='top'?1:-1;
    if(!length)return;
    const start=positions.length/3;
    for(const vertex of vertices){
      positions.push(...vertex);surfaceNormals.push(...normal.map(n=>sign*n/length));
    }
    for(let i=1;i<vertices.length-1;i++){
      if(sign===1)indices.push(start,start+i,start+i+1);
      else indices.push(start,start+i+1,start+i);
    }
  }
  // The pitch and position come exclusively from the active drilling plan.
  // Draw a shallow bevel and open cross recess rather than a painted cross.
  function driverHead(hole,radius,top,target=[fasteners,fastenerNormals,fastenerTriangles],closedRecess=false){
    const segments=24;
    function section(i){
      const angle=i*Math.PI*2/segments,c=Math.cos(angle),s=Math.sin(angle);
      const inner=Math.min(radius*.54,radius*.095/Math.max(.001,Math.min(Math.abs(c),Math.abs(s))));
      return [[radius*c,radius*s,top-.24],[radius*.90*c,radius*.90*s,top],
        [inner*c,inner*s,top],[inner*.77*c,inner*.77*s,top-.32]];
    }
    for(let i=0;i<segments;i++){
      const a=section(i),b=section(i+1);
      for(let j=0;j<3;j++)faceQuad(hole,[a[j],b[j],b[j+1],a[j+1]],...target);
      if(closedRecess)faceQuad(hole,[[0,0,top-.39],a[3],b[3]],...target);
    }
  }
  const sockets=[],socketNormals=[],socketIndices=[];
  const pinnedSockets=[[],[],[]];
  for(const socket of part.previewRailSockets||[]){
    if(socket.railSocket===hafeleRailSocket.id){
      for(const corners of hafeleSocketFaces)faceQuad(socket,corners,...pinnedSockets);
    }else{
      for(const corners of socketFaces)faceQuad(socket,corners,sockets,socketNormals,socketIndices);
      for(const y of [5.5,37.5])driverHead({...socket,y:socket.y+y},3.6,3.18);
    }
  }
  function turnedPart(hole,profile,positions,surfaceNormals,indices,sections=16){
    for(let i=0;i<sections;i++){
      const a=2*Math.PI*i/sections,b=2*Math.PI*(i+1)/sections;
      for(let j=1;j<profile.length;j++){
        const [r,h]=profile[j-1],[r2,h2]=profile[j];
        faceQuad(hole,[[r*Math.cos(a),r*Math.sin(a),h],[r*Math.cos(b),r*Math.sin(b),h],
          [r2*Math.cos(b),r2*Math.sin(b),h2],[r2*Math.cos(a),r2*Math.sin(a),h2]],positions,surfaceNormals,indices);
      }
    }
  }
  const rearScrews=[[],[],[]];
  for(const mount of part.previewRearSeamMounts||[]){
    const radius=rearSeamScrew.diameterMm/2,flange=rearSeamScrew.headDiameterMm/2;
    const tail=-rearSeamScrew.underHeadMm,crown=rearSeamScrew.lengthMm+tail;
    turnedPart(mount,[[.02,tail],[1.13,tail+3],[1.13,-1.5],[2.35,0],[flange,0],[flange,.65],[flange*.9,.85]],...rearScrews,24);
    // The integral bearing disc sits flat on both sheets. The cross-drive is narrower than the flange.
    turnedPart(mount,[[flange*.90,.85],[flange*.75,.85],[flange*.66,crown-.24]],...rearScrews,24);
    driverHead(mount,flange*.66,crown,rearScrews,true);
    if(gap){
      // In the exploded view the hidden thread becomes visible; only its small-scale profile is illustrative.
      const turns=12,segments=turns*12;
      const at=(k,r,offset)=>{
        const ratio=k/segments,angle=2*Math.PI*turns*ratio,h=tail+1+ratio*20;
        const taper=Math.min(1,(h-tail)/3);
        return [r*taper*Math.cos(angle),r*taper*Math.sin(angle),h+offset];
      };
      for(let k=0;k<segments;k++){
        faceQuad(mount,[at(k,1.12,-.43),at(k+1,1.12,-.43),at(k+1,radius,0),at(k,radius,0)],...rearScrews);
        faceQuad(mount,[at(k,radius,0),at(k+1,radius,0),at(k+1,1.12,.43),at(k,1.12,.43)],...rearScrews);
      }
    }
  }
  for(const mount of part.previewShelfMounts||[]){
    if(mount.hardware===symShelfPin.code){
      const {seatAboveAxis:r,projection,shank,stemRadius:s}=symPinAppearance;
      turnedPart(mount,[[0,-shank],[s*.83,-shank],[s,-shank+.35],[s,.12],[0,.12]],...symStems);
      turnedPart(mount,[[0,0],[r-.3,0],[r,.35],[r,projection-1.2],[r-.16,projection-.68],
        [r-.56,projection-.24],[r-1.35,projection],[0,projection]],...symBarrels,24);
      continue;
    }
    if(mount.hardware!==ayderShelfPin.code)continue;
    const {seatAboveAxis:seat,width,projection,shank}=ayderPinAppearance;
    const r=ayderShelfPin.diameter/2;
    turnedPart(mount,[[0,-shank],[r-.3,-shank],[r,-shank+.45],[r,.7]],...plasticPins);
    // Cross sections are listed from the wall outwards in (normal, vertical)
    // coordinates. Side faces follow the taper of the original moulded piece.
    const rib=(halfWidth,section)=>{
      const profile=section.map(([h,y])=>[-halfWidth,y,h]);
      const other=profile.map(([,y,h])=>[halfWidth,y,h]);
      faceQuad(mount,profile,...plasticPins);
      faceQuad(mount,[...other].reverse(),...plasticPins);
      for(let j=0;j<profile.length;j++){
        const next=(j+1)%profile.length;
        faceQuad(mount,[profile[next],profile[j],other[j],other[next]],...plasticPins);
      }
    };
    rib(width/2,[[0,seat],[0,-2.8],[.75,-2.8],[1.2,seat-1.35],[projection-.5,seat-1.35],[projection,seat-.85],[projection,seat]]);
    rib(1.05,[[.8,seat-1.25],[.8,-3.8],[1.65,-3.6],[2.45,-2.05],[3.6,-.55],[5,.52],[6.9,1.3],[projection-.55,1.8],[projection-.55,seat-1.25]]);
  }
  function placeZikon(key,hole,towardMate){
    const top=hole.face==='top',sign=top?1:-1;
    const along=towardMate||[0,sign,0];
    const basis=[[along[1]*sign,-along[0]*sign,0],along,[0,0,sign]].map(direction);
    const extra=gap&&(key==='stud'||key==='cap')?gap:0;
    addZikonMesh(model,append,material,zikonLibrary,key,point([hole.x,hole.y,faceZ(hole.face,extra)]),basis,part.id);
  }
  const bossScrews=faceHoles.flatMap(cup=>hingeBossScrews(cup,part.width));
  for(const hole of [...faceHoles,...bossScrews,...(part.previewFrameMounts||[])]){
    if(hole.role==='frame-hinge'){
      // Pressed, narrow frame adapter with included fixings at 44 mm centres.
      // Its mounting section stays inside the aluminium stile; the glass is uninterrupted.
      const face=corners=>faceQuad(hole,corners,fittings,fittingNormals,fittingTriangles);
      const rim=[[-8.9,-23],[-6.2,-27.5],[6.2,-27.5],[8.9,-23],[8.9,23],[6.2,27.5],[-6.2,27.5],[-8.9,23]];
      face(rim.map(([x,y])=>[x,y,1.2]));
      for(let i=0;i<rim.length;i++){
        const [x,y]=rim[i],[u,v]=rim[(i+1)%rim.length];face([[x,y,.04],[u,v,.04],[u,v,1.2],[x,y,1.2]]);
      }
      for(const sign of [-1,1]){
        driverHead({...hole,y:hole.y+22*sign},3,2.3);
        const wall=4.8*sign;
        face([[-7,wall,1.2],[6,wall,1.2],[4.5,wall,4.65],[-4.5,wall,4.65]]);
        face([[-4.5,wall,4.65],[4.5,wall,4.65],[4.5,wall+1.4*sign,4.65],[-4.5,wall+1.4*sign,4.65]]);
      }
      for(let i=0;i<16;i++){
        const at=(j,y)=>[1.8*Math.cos(j*Math.PI/8),y,3+1.8*Math.sin(j*Math.PI/8)];
        face([at(i,-6.5),at(i+1,-6.5),at(i+1,6.5),at(i,6.5)]);
      }
      continue;
    }
    if(hole.role==='shelf-pin'){
      const r=mesanShelfPin.diameter/2,c=mesanShelfPin.collar/2;
      turnedPart(hole,[[r-.22,-mesanShelfPin.insertion],[r,-mesanShelfPin.insertion+.3],[r,0],
        [c,0],[c,1],[r,1],[r,mesanShelfPin.projection-.3],[r-.22,mesanShelfPin.projection],
        [0,mesanShelfPin.projection]],pins,pinNormals,pinTriangles);
      continue;
    }
    if(hole.role==='minifix-cam'){
      if(hole.hardware===zikon808.housing){
        const passage=edgeHoles.find(op=>{
          if(op.hardware!==zikon808.bolt)return false;
          const {entry:[x,y],axis:[dx,dy]}=edgeBoreFrame(op,part);
          return Math.hypot(hole.x-x-dx*zikon808.offset,hole.y-y-dy*zikon808.offset)<.01;
        });
        if(passage){
          const towardMate=edgeBoreFrame(passage,part).axis.map(value=>-value);
          placeZikon('cam',hole,towardMate);
          if(part.previewJoineryCaps)placeZikon('cap',hole,towardMate);
        }
      }else driverHead(hole,hole.diameter*.49,.36);
      continue;
    }
    if(hole.role==='minifix-pilot'&&hole.hardware==='262.28.020'){
      // S100 B34, nominal 7 mm pin, 8 mm fixing thread.
      turnedPart(hole,[[1.8,-8],[2.5,-7],[2.5,-.2],[3.2,0],[3.2,1],
        [2.45,1.5],[2.45,27],[1.8,28],[1.8,30.9],[3.45,32],[3.4,34],[.1,34.8]],studs,studNormals,studTriangles);
      continue;
    }
    if(hole.role==='minifix-insert'&&hole.hardware===zikon808.insert){
      placeZikon('stud',hole);
      placeZikon('insert',hole);
      continue;
    }
    if(hole.role==='runner-system'||hole.role==='hinge-plate'){
      driverHead(hole,hole.diameter*.77,hole.role==='hinge-plate'?2.05:.90);
    }
    if(hole.role==='hinge-cup'){
      const r=hole.diameter/2;
      turnedPart(hole,[[0,-11.5],[r-2,-11.5],[r-.34,-9],[r-.15,-7.9],[r-.15,-.3],[r+2.58,.1],
        [r+2.75,.45],[r+2.6,.85],[r+2.25,.9],[r-1.5,.9],[r-1.7,-6.6],[r-2.4,-7.2],[0,-7.2]],
        fittings,fittingNormals,fittingTriangles,40);
      // The captured knuckle sits across the mouth. Its ears rise from the cup floor.
      const cupFace=corners=>faceQuad(hole,corners,fittings,fittingNormals,fittingTriangles);
      for(const h of [-6.9,5.9]){
        const ear=[[-3.6,h,-7.2],[3.6,h,-7.2],[2.1,h,3],[-2.1,h,3]];
        cupFace(ear);cupFace(ear.map(([x,y,z])=>[x,y+1,z]));
        for(const [j,a] of ear.entries()){
          const b=ear[(j+1)%ear.length];
          cupFace([a,b,[b[0],b[1]+1,b[2]],[a[0],a[1]+1,a[2]]]);
        }
      }
      for(let i=0;i<16;i++){
        const pos=(j,y)=>[2*Math.cos(j*Math.PI/8),y,3+2*Math.sin(j*Math.PI/8)];
        cupFace([pos(i,-7.2),pos(i+1,-7.2),pos(i+1,7.2),pos(i,7.2)]);
        for(const end of [-7.2,7.2])cupFace([[0,end,3],pos(i,end),pos(i+1,end)]);
      }
      continue;
    }
    if(hole.role==='hinge-inserta'||hole.role==='hinge-boss-screw'){
      const screwOn=hole.role==='hinge-boss-screw';
      const cup=faceHoles.find(op=>op.role==='hinge-cup'&&op.face===hole.face&&
        Math.abs(Math.abs(hole.y-op.y)-22.5)<.01&&Math.abs(Math.abs(hole.x-op.x)-9.5)<.01);
      if(cup){
        // The two stamped wings line up with the selected sleeve or screw centres.
        const hand=Math.sign(hole.x-cup.x),end=Math.sign(hole.y-cup.y);
        const ring=screwOn?[[-13,15],[-9.8,24],[-7.3,28.5],[7,28.5],[9,26],[9,15],[4,13]]:[[-13,15],[-8,25],[-5,28],[6,28],[9,25],[9,16],[4,13]];
        const orient=([x,y],h)=>[(9.5+x)*hand,y*end,h];
        const q=vertices=>faceQuad(cup,vertices,fittings,fittingNormals,fittingTriangles);
        for(let i=0;i<ring.length;i++){
          const a=ring[i],b=ring[(i+1)%ring.length];
          q([orient(a,.18),orient(b,.18),orient(b,.91),orient(a,.91)]);
          q([orient([0,21],.91),orient(a,.91),orient(b,.91)]);
        }
      }
      if(screwOn){
        driverHead(hole,3.2,3.2);
        if(gap){
          const shaft=[[0,-11.8],[1.25,-10],[1.3,.35],[2.8,2.45]];
          turnedPart(hole,shaft,fasteners,fastenerNormals,fastenerTriangles);
        }
        continue;
      }
      const r=hole.diameter/2;
      turnedPart(hole,[[0,-hole.depth],[r-.4,-hole.depth],[r-.15,-1],[r+.65,0],[r+.55,.8],[0,.8]],
        fittings,fittingNormals,fittingTriangles,24);
      continue;
    }
    if(hole.role!=='hinge-plate')continue;
    const sign=hole.face==='top'?1:-1,z=faceZ(hole.face);
    const inside=hole.diameter/2,outside=inside+1.2,start=fittings.length/3;
    const count=20;
    for(let i=0;i<count;i++){
      const angle=i*Math.PI*2/count;
      for(const radius of [inside,outside]){
        fittings.push(...point([hole.x+radius*Math.cos(angle),hole.y+radius*Math.sin(angle),z+sign*.85]));
        fittingNormals.push(...direction([0,0,sign]));
      }
      const a=start+i*2,b=start+(i+1)%count*2;
      fittingTriangles.push(a,b,a+1,b,b+1,a+1);
    }
  }
  // The CLIP plate bridges its own two 32 mm mounting centres. It follows
  // the face orientation even on the opposite hand and on a return wing.
  const hingeMounts=faceHoles.filter(h=>h.role==='hinge-plate');
  for(const hole of hingeMounts){
    if(!hingeMounts.some(h=>h.face===hole.face&&h.x===hole.x&&Math.abs(h.y-hole.y-32)<.01))continue;
    const sides=[[-8,0],[-5,-5],[5,-5],[8,0],[8,32],[5,37],[-5,37],[-8,32]];
    for(let i=0;i<sides.length;i++){
      const [x,y]=sides[i],[nextX,nextY]=sides[(i+1)%sides.length];
      faceQuad(hole,[[x,y,.18],[nextX,nextY,.18],[nextX,nextY,1.25],[x,y,1.25]],plates,plateNormals,plateTriangles);
    }
    for(const [start,end,halfStart,halfEnd] of [[-5,0,5,8],[0,32,8,8],[32,37,8,5]]){
      faceQuad(hole,[[-halfStart,start,1.25],[halfStart,start,1.25],[halfEnd,end,1.25],[-halfEnd,end,1.25]],plates,plateNormals,plateTriangles);
    }
    // Keep the specified 8.5 mm envelope of the 174H7100E clip-on seat.
    const seat=[[-5,8],[5,8],[5,24],[-5,24]];
    for(const [i,[x,y]] of seat.entries()){
      const [nx,ny]=seat[(i+1)%seat.length];
      faceQuad(hole,[[x,y,1.25],[nx,ny,1.25],[nx*.82,16+(ny-16)*.91,8.5],[x*.82,16+(y-16)*.91,8.5]],plates,plateNormals,plateTriangles);
    }
    faceQuad(hole,seat.map(([x,y])=>[x*.82,16+(y-16)*.91,8.5]),plates,plateNormals,plateTriangles);
  }
  for(const {face,plate,hingeCup,doorId,reference,detachedShift=[0,0,0]} of part.previewHingeLinks || []){
    const sign=face==='top'?1:-1;
    const [tx,ty,tz]=transform.point([x0,y0,0]);
    // Both the skin and the static preview use glTF world coordinates, including on the return run.
    const shift=[detachedShift[0],detachedShift[2],-detachedShift[1]].map(n=>n/1000);
    const mountedPoint=(depth,height,out)=>point([plate[0]+depth,plate[1]+height,(face==='top'?part.thickness:0)+out*sign])
      .map((n,i)=>n+shift[i]);
    const cup=[hingeCup[0]-tx,hingeCup[2]-tz,ty-hingeCup[1]].map((n,i)=>origin[i]+n/1000+shift[i]);
    const hingePin=mountedPoint(-31,0,10);
    const arm=[],armNormals=[],armTriangles=[];
    function quad(a,b,c,d){
      const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],mag=Math.hypot(...n);
      if(mag<1e-13)return;
      const k=arm.length/3;
      for(const vertex of d?[a,b,c,d]:[a,b,c]){arm.push(...vertex);armNormals.push(...n.map(x=>x/mag));}
      armTriangles.push(k,k+1,k+2);if(d)armTriangles.push(k,k+2,k+3);
    }
    function shell(lo,hi,halfHeight,inner,outer){
      const profile=[[-halfHeight,inner],[halfHeight,inner],[halfHeight,outer-.9],
        [halfHeight-.9,outer],[-halfHeight+.9,outer],[-halfHeight,outer-.9]];
      const at=(d,index)=>mountedPoint(d,...profile[index]);
      for(let j=0;j<profile.length;j++){
        const k=(j+1)%profile.length;
        quad(at(lo,j),at(hi,j),at(hi,k),at(lo,k));
      }
      for(const depth of [lo,hi]){
        for(let j=1;j<profile.length-1;j++)quad(at(depth,0),at(depth,j),at(depth,j+1));
      }
    }
    // Open-backed plated housing clips over the formed seat; the opening exposes the adjustment screw.
    for(const h of [-1,1]){
      const at=(d,y,z)=>mountedPoint(d,y*h,z);
      quad(at(-31,4.8,6),at(11,4.8,6),at(11,5.8,11.9),at(-31,5.8,11.9));
    }
    shell(-31,-7,5.7,8.15,12.7);shell(2,11,5.7,8.15,12.7);
    for(const depth of [-12,6]){
      // Recessed adjustment heads belong to the clip, not to the panel drilling plan.
      const ring=(radius,i,z)=>{const a=i*Math.PI/8;return mountedPoint(depth+radius*Math.cos(a),radius*Math.sin(a),z);};
      for(let i=0;i<16;i++){
        quad(ring(2.85,i,12.7),ring(2.85,i+1,12.7),ring(2.55,i+1,13.4),ring(2.55,i,13.4));
        quad(ring(2.55,i,13.4),ring(2.55,i+1,13.4),ring(1.0,i+1,13.4),ring(1.0,i,13.4));
      }
    }
    const clipVertices=arm.length/3;
    const dx=cup[0]-hingePin[0],dz=cup[2]-hingePin[2],distance=Math.hypot(dx,dz);
    if(distance<.0001)continue;
    const across=[-dz/distance,0,dx/distance];
    const linkPoint=(p,[w,h])=>p.map((n,i)=>n+across[i]*w*.001+(i===1?h*.001:0));
    // Form the upper link as a folded steel channel; the smaller return link nests below it.
    const linkProfiles=[
      [[-3.8,-1.8],[-3.8,4.4],[3.8,4.4],[3.8,-1.8],[2.65,-1.8],[2.65,3.2],[-2.65,3.2],[-2.65,-1.8]],
      [[-2.35,-4.6],[2.35,-4.6],[2.35,-2.25],[-2.35,-2.25]]
    ];
    for(const rim of linkProfiles){
      for(const [i,a] of rim.entries()){
        const b=rim[(i+1)%rim.length];
        quad(linkPoint(hingePin,a),linkPoint(cup,a),linkPoint(cup,b),linkPoint(hingePin,b));
      }
    }
    const mesh=model.meshes.push({primitives:[primitive(arm,armNormals,armTriangles,'Satin runner steel',reference?'reference-hinge-arm':'hinge-arm')]})-1;
    const armNode=model.nodes.push({name:doorId+'-arm-'+plate[1],mesh,extras:{hingeArmDoor:doorId,clipVertices}})-1;
    model.nodes[0].children.push(armNode);
  }
  for(const [key,minX] of rows){
    const [face,height]=key.split(':'),y=Number(height),sign=face==='top'?1:-1;
    const z=faceZ(face),x=minX-37;
    // Cabinet-side channel. The open center keeps its four drilling positions inspectable.
    const profile=[[3,.35],[3,8],[10,8],[10,.35],[-3,.35],[-3,8],[-10,8],[-10,.35]];
    for(const index of [0,1,2,4,5,6]){
      const [a,b]=profile[index],[c,d]=profile[index+1],start=rails.length/3;
      const length=Math.hypot(c-a,d-b),normal=direction([0,(d-b)/length,(a-c)*sign/length]);
      for(const [depth,offset,projection] of [[x,a,b],[x+450,a,b],[x+450,c,d],[x,c,d]]){
        rails.push(...point([depth,y+offset,z+projection*sign]));railNormals.push(...normal);
      }
      railTriangles.push(start,start+1,start+2,start,start+2,start+3);
    }
  }
  // Full-extension ball-bearing slides have a third channel between the fixed
  // and moving members. Its overlapping ends support the open drawer.
  const mainRail=[rails,railNormals,railTriangles],carriage=[[],[],[]];
  const railMembers=[];
  for(const rail of part.previewRunnerMembers || []){
    railMembers.push(rail);
    if(rail.member==='drawer'&&rail.family!=='concealed'&&rail.family!=='27-latch'){
      railMembers.push({...rail,member:'middle',start:rail.start+2+(part.previewDrawerExtension||0)/2,length:rail.length-4});
    }
  }
  for(const rail of railMembers){
    const [rails,railNormals,railTriangles]=part.previewSlide&&rail.member==='middle'?carriage:mainRail;
    if(rail.family==='concealed'){
      const hole={face:rail.face,x:rail.start,y:rail.center};
      drawSmartSlide(rail,part.previewDrawerExtension||0,(surface,corners,middle)=>
        faceQuad(hole,corners,...(part.previewSlide&&middle?carriage:surface==='steel'?smartSteel:surface==='lock'?smartLock:smartLever)));
      continue;
    }
    const sign=rail.face==='top'?1:-1,z=faceZ(rail.face);
    const middle=rail.member==='middle',half=rail.height*(middle?.41:rail.member==='cabinet'?.5:.34);
    const lip=1.4,offset=middle?rail.clearance*.34:0,depth=middle?rail.clearance*.29:rail.clearance*(rail.family==='27-latch'?.48:.32),bevel=.52;
    const profile=[[-half+bevel,depth],[-half,depth-bevel],[-half,.35+bevel],[-half+bevel,.35],
      [half-bevel,.35],[half,.35+bevel],[half,depth-bevel],[half-bevel,depth],
      [half-lip,depth],[half-lip,1.85],[half-lip-bevel,1.6],[-half+lip+bevel,1.6],[-half+lip,1.85],[-half+lip,depth]];
    for(const [i,[a,b]] of profile.entries()){
      const [c,d]=profile[(i+1)%profile.length],first=rails.length/3;
      const normal=direction([0,(d-b)/Math.hypot(c-a,d-b),(a-c)*sign/Math.hypot(c-a,d-b)]);
      for(const [x,y,v] of [[rail.start,a,b],[rail.start+rail.length,a,b],[rail.start+rail.length,c,d],[rail.start,c,d]]){
        rails.push(...point([x,rail.center+y,z+(offset+v)*sign]));railNormals.push(...normal);
      }
      railTriangles.push(first,first+1,first+2,first,first+2,first+3);
    }
    for(const end of [0,rail.length]){
      const first=rails.length/3,normal=direction([end?1:-1,0,0]);
      for(const [y,v] of profile){
        rails.push(...point([rail.start+end,rail.center+y,z+(offset+v)*sign]));railNormals.push(...normal);
      }
      for(const [a,b,c] of slideEndTriangles){
        if(Boolean(end)===(sign===1))railTriangles.push(first+a,first+b,first+c);
        else railTriangles.push(first+a,first+c,first+b);
      }
    }
  }
  const installed=part.previewRunnerMembers||[],concealed=installed.filter(rail=>rail.family==='concealed');
  const locks=concealed.filter(rail=>rail.member==='drawer').map(rail=>rail.face==='top'?smartLocks.left:smartLocks.right);
  return [
    primitive(centers,normals,triangles,'Machined drill locations','drill-locations'),
    primitive(rails,railNormals,railTriangles,'Satin runner steel','drawer-runners',installed.filter(rail=>rail.family!=='concealed'&&rail.sku).map(rail=>rail.sku)),
    carriage[0].length?{...primitive(...carriage,'Satin runner steel','drawer-runners'),extras:{accessory:'drawer-runners',telescoping:true,partId:part.id}}:null,
    primitive(...smartSteel,'Satin runner steel','smart-slide-under-runner',concealed.map(rail=>rail.sku).filter(Boolean)),
    primitive(...smartLock,'SmartLock black','smart-slide-lock',locks),
    primitive(...smartLever,'SmartLock lever','smart-slide-lever',locks),
    primitive(fittings,fittingNormals,fittingTriangles,'Satin runner steel',part.previewHingeReference?.some(h=>h.role==='hinge-cup'||h.role==='frame-hinge')?'reference-hinge-cup':'hinge-cup-seats'),
    primitive(fasteners,fastenerNormals,fastenerTriangles,'Satin runner steel','hinge-and-cam-seats'),
    primitive(...rearScrews,'Satin runner steel','rear-seam-screws',[rearSeamScrew.code]),
    primitive(plates,plateNormals,plateTriangles,'Satin runner steel','hinge-plates'),
    primitive(studs,studNormals,studTriangles,'Satin runner steel','minifix-studs'),
    primitive(sockets,socketNormals,socketIndices,'Satin runner steel','mesan-rail-sockets'),
    primitive(...pinnedSockets,'Häfele matt nickel','hafele-pinned-rail-sockets',[hafeleRailSocket.socket]),
    primitive(pins,pinNormals,pinTriangles,'Satin runner steel','mesan-shelf-pins'),
    primitive(...plasticPins,'Ayder white moulded plastic','ayder-shelf-pins'),
    primitive(...symBarrels,'SYM white bearing cap','sym-shelf-pin-caps'),
    primitive(...symStems,'Satin runner steel','sym-shelf-pin-stems')
  ].filter(Boolean);
}

// Keep actual CAD transforms, independent part meshes and metre units. Each photographed
// surface carries one shared set of embedded maps, regardless of the number of panels.
export function makeRealisticWardrobeGlb(parts,core,textures,animateDoors=false,room=null,{lightLimit=24,panelLighting=false}={}){
  parts=parts.map(part=>{
    if(part.previewExplodedBores){
      const previewEdgeBores=(part.edgeDrilling||[]).map(op=>({...edgeBoreFrame(op,part),diameter:op.diameter,depth:op.depth}));
      return {...part,previewBlindBores:part.drilling||[],previewEdgeBores};
    }
    const bores=part.previewHardware&&[...(part.drilling??[]),...(part.previewHingeReference??[])].filter(hole=>zikonBore(hole)||['hinge-cup','hinge-inserta'].includes(hole.role));
    return bores?.length?{...part,previewBlindBores:bores}:part;
  });
  const base=makeCadAssemblyGlb(parts,core),reader=new DataView(base.buffer,base.byteOffset,base.byteLength);
  const jsonSize=reader.getUint32(12,true);
  const model=JSON.parse(new TextDecoder().decode(base.subarray(20,20+jsonSize)));
  const bin=base.subarray(28+jsonSize);
  const chunks=[{offset:0,bytes:bin}];
  let size=bin.length;
  model.materials=[];model.images=[];model.textures=[];
  model.samplers=[{wrapS:10497,wrapT:10497,magFilter:9729,minFilter:9987}];
  const materialIndex=new Map(),zikonLibrary=new Map();
  function append(data,target){
    const bytes=new Uint8Array(data.buffer,data.byteOffset,data.byteLength);
    const id=model.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,...(target?{target}:{})})-1;
    chunks.push({offset:size,bytes});size+=Math.ceil(bytes.length/4)*4;return id;
  }
  function appendMap(bytes){
    if(!(bytes instanceof Uint8Array)||bytes.length<4||bytes[0]!==255||bytes[1]!==216)throw Error('WARDROBE_TEXTURE');
    const bufferView=append(bytes);
    const source=model.images.push({bufferView,mimeType:'image/jpeg'})-1;
    return model.textures.push({source,sampler:0})-1;
  }
  function material(key){
    if(materialIndex.has(key))return materialIndex.get(key);
    let item;
    if(key==='aluminium'){
      item={name:key,pbrMetallicRoughness:{baseColorFactor:[.67,.70,.74,1],metallicFactor:1,roughnessFactor:.29}};
    }else if(key.startsWith('Starax ')){
      const chrome=key==='Starax chromed steel',grey=key==='Starax grey';
      item={name:key,doubleSided:true,pbrMetallicRoughness:{
        baseColorFactor:chrome?[.75,.78,.8,1]:grey?[.27,.29,.30,1]:[.11,.12,.13,1],
        metallicFactor:chrome?1:grey?.29:0,roughnessFactor:chrome?.18:grey?.39:.58}};
    }else if(key==='Machined drill locations'||key==='Satin runner steel'){
      const steel=key==='Satin runner steel';
      item={name:key,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:steel?[.47,.48,.50,1]:[.022,.019,.017,1],
        metallicFactor:steel?.79:0,roughnessFactor:steel?.34:.89}};
    }else if(key==='Häfele matt nickel'){
      item={name:key,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[.56,.54,.49,1],metallicFactor:.88,roughnessFactor:.34}};
    }else if(key==='Ayder white moulded plastic'||key==='SYM white bearing cap'){
      item={name:key,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[.86,.85,.81,1],metallicFactor:0,roughnessFactor:.48}};
    }else if(key==='SmartLock black'||key==='SmartLock lever'){
      item={name:key,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:key==='SmartLock lever'?[.59,.032,.015,1]:[.048,.047,.044,1],metallicFactor:0,roughnessFactor:.47}};
    }else if(key==='Zikon ivory plastic insert'||key==='Zikon cream cover'){
      const sleeve=key==='Zikon ivory plastic insert';
      item={name:key,pbrMetallicRoughness:{baseColorFactor:sleeve?[.77,.71,.59,1]:[.86,.81,.71,1],
        metallicFactor:0,roughnessFactor:sleeve?.5:.66}};
    }else if(key==='Smoked door glazing'){
      const extension='KHR_materials_transmission';
      if(!(model.extensionsUsed??=[]).includes(extension))model.extensionsUsed.push(extension);
      item={name:key,doubleSided:true,extensions:{[extension]:{transmissionFactor:.91}},
        pbrMetallicRoughness:{baseColorFactor:[.65,.69,.71,1],metallicFactor:0,roughnessFactor:.12}};
    }else if(key==='Satin glazed-door aluminium'||key==='Glazing gasket'){
      const frame=key==='Satin glazed-door aluminium';
      item={name:key,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:frame?[.34,.32,.29,1]:[.035,.037,.038,1],
        metallicFactor:frame?.82:0,roughnessFactor:frame?.29:.78}};
    }else if(key==='Mirror backing'||key==='Polished glass edge'){
      const edge=key==='Polished glass edge';
      item={name:key,pbrMetallicRoughness:{baseColorFactor:edge?[.20,.36,.32,1]:[.13,.15,.15,1],
        metallicFactor:0,roughnessFactor:edge?.14:.73}};
    }else if(finishes[key]?.solid||key==='mirror'){
      item={name:key,pbrMetallicRoughness:{baseColorFactor:[...linearColor(finishes[key].color.slice(1)),1],metallicFactor:finishes[key].metallic??0,roughnessFactor:finishes[key].roughness}};
    }else{
      const maps=textures.get(key);
      if(!wood[key]||!maps)throw Error('WARDROBE_TEXTURE');
      const baseColorTexture={index:appendMap(maps.color)},orm=appendMap(maps.orm);
      item={name:key,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],baseColorTexture,
        metallicFactor:0,roughnessFactor:1,metallicRoughnessTexture:{index:orm}},
        occlusionTexture:{index:orm,strength:.6},normalTexture:{index:appendMap(maps.normal),scale:wardrobeBackDecors[key] ? .12 : .65}};
    }
    const index=model.materials.push(item)-1;
    materialIndex.set(key,index);
    return index;
  }
  if(room)anchorBedroomFrame(model,bin,parts);
  if(parts.some(part=>part.previewHardware)){
    const part=parts[0],point=core.partVertices(part)[0];
    const [x,y,z]=rigidTransform(part.pose).point([point[0],point[1],0]);
    const a=model.accessors[model.meshes[0].primitives[0].attributes.POSITION],view=model.bufferViews[a.bufferView];
    const [u,v,w]=new Float32Array(bin.buffer,bin.byteOffset+view.byteOffset+(a.byteOffset||0),3);
    model.extras={...model.extras,wardrobeFittingOrigin:[u-x/1000,v-z/1000,-w-y/1000]};
  }
  for(const [i,part] of parts.entries()){
    const mesh=model.meshes[i],key=part.finish||'aluminium';
    if(mesh?.primitives.length!==1)throw Error('WARDROBE_MESH');
    mesh.name=part.name;
    if(/^(?:wing-)?bay-\d+-starax-lift$/.test(part.id)){
      mesh.primitives=liftPrimitives(model,bin,part,mesh.primitives[0],core,append,material);
      continue;
    }
    const primitive=mesh.primitives[0];primitive.material=material(key);
    if(part.previewFittingSection){
      const finish=model.materials[primitive.material];
      primitive.material=model.materials.push({...finish,name:'Fitting section / '+key,alphaMode:'BLEND',extras:{...finish.extras,markFittingCutaway:true},
        pbrMetallicRoughness:{...finish.pbrMetallicRoughness,baseColorFactor:[...finish.pbrMetallicRoughness.baseColorFactor.slice(0,3),.16]}})-1;
    }
    if(wood[key])remapGrain(model,bin,primitive,part,wood[key],i);
    else if(animateDoors&&liveFinish(key))remapGrain(model,bin,primitive,part,wood['american-walnut'],i);
    if((doorId.test(localId(part))&&!(part.doorMotion==='bifold'&&localId(part).endsWith('-1')))||part.previewExternalDrawer)
      mesh.primitives.push(doorPull(model,bin,part,primitive,material('aluminium'),append));
    if(part.frontDetail==='ribbed')mesh.primitives.push(ribbedFace(model,bin,part,primitive,append));
    if(part.previewMountedLights?.length){
      mesh.primitives.push(...mountedLighting(model,part,primitive,core,append,lightLimit,material('aluminium')));
    }
    if(part.previewHardware&&(part.drilling?.length||part.previewHingeReference?.length||part.previewFrameMounts?.length||part.previewShelfMounts?.length||part.edgeDrilling?.length||part.previewRunnerMembers?.length||part.previewRailSockets?.length||part.previewRearSeamMounts?.length)){
      mesh.primitives.push(...fittingGeometry(model,bin,part,primitive,core,append,material,zikonLibrary));
    }
  }
  addWardrobeContents(model,bin,parts,core,append);
  if(animateDoors&&!parts.some(part=>part.previewExplodedBores||part.previewInstalledHingePose)){
    addHingeClips(model,bin,parts,core,append);
    if(parts.some(p=>p.previewSlide))addDrawerClips(model,parts,append);
  }
  for(const [i,part] of parts.entries()){
    if(part.finish==='smoked-glass'){
      const mesh=model.meshes[i],panel=mesh.primitives[0];
      mesh.primitives.splice(0,1,...glazedLeaf(model,bin,part,panel,append,material));
    }
    if(part.finish==='mirror'&&doorId.test(localId(part))){
      const mesh=model.meshes[i];mesh.primitives.push(...silverMirror(model,bin,part,mesh.primitives[0],append,material));
    }
  }
  if(room){
    room.bounds=bedroomRoomBounds(model,parts,room.preset);
    room.finish=room.preset==='adaptive'?roomFinishFromParts(parts):parts.find(p=>localId(p)==='base')?.finish;
    addBedroomRoom(model,append,appendMap,room.bounds,room.maps,room.preset,{finish:room.finish,period:room.period,colors:room.colors,interactive:animateDoors&&!!room.maps.floor});
  }
  if(panelLighting)shadeWardrobePanels(model,bin,parts,append);
  return packRoomGlb(model,chunks,size);
}

function reducedDoorMotion(viewer){
  return matchMedia('(prefers-reduced-motion: reduce)').matches||viewer.ownerDocument.documentElement.dataset.wfMotion==='reduced';
}
function motionValue(h,t){
  const q=h.duration?Math.min(1,Math.max(0,(t-h.start)/h.duration)):1;
  return h.from+(h.to-h.from)*(1-(1-q)**2);
}

// Match only inset fronts to the leaves covering them. Keep the wing prefix
// in the key so equal bay numbers on perpendicular walls remain independent.
export function wardrobeMotionPlanner(parts){
  const doorsByDrawer=new Map(),drawersByDoor=new Map();
  for(const part of parts){
    if(!part.previewSlide||part.previewExternalDrawer)continue;
    const {id}=part.previewSlide;
    if(part.id!==id+'-front')continue;
    const bay=id.slice(0,id.lastIndexOf('-drawer-'));
    const leaves=[bay+'-door-1',bay+'-door-2'];
    doorsByDrawer.set(id,leaves);
    for(const leaf of leaves){
      if(!drawersByDoor.has(leaf))drawersByDoor.set(leaf,[]);
      drawersByDoor.get(leaf).push(id);
    }
  }
  return {
    needsDoor(id,states){return drawersByDoor.get(id)?.some(drawer=>states.get(drawer))??false;},
    plan(states,hinges,now,snap=false,personDoor){
      // Compute every reversal from the same instant before assigning start
      // times. A second tap during a pending phase supersedes it immediately.
      const moves=new Map();
      for(const [id,open] of states){
        if(id===personDoor)continue;
        const blocked=doorsByDrawer.get(id)?.some(leaf=>states.get(leaf)===false);
        const to=Number(open&&!blocked),prior=hinges.get(id);
        if((prior?.to??0)===to&&!(snap&&prior?.moving))continue;
        const from=prior?motionValue(prior,now):0;
        moves.set(id,{from,to,start:now,duration:snap?0:210*Math.abs(to-from),moving:true});
      }
      if(!snap)for(const [id,move] of moves){
        if(!move.duration)continue;
        const blockers=move.to?doorsByDrawer.get(id):drawersByDoor.get(id);
        if(!blockers)continue;
        for(const other of blockers){
          const track=moves.get(other)??hinges.get(other);
          if(track?.moving)move.start=Math.max(move.start,track.start+track.duration);
        }
      }
      return moves;
    }
  };
}

function updateHinges(item,states,immediate=false){
  const {viewer,hinges}=item,now=performance.now(),snap=immediate||reducedDoorMotion(viewer);
  const planner=item.motionPlanner??=wardrobeMotionPlanner(item.closed);
  if(item.command){
    const id=item.command.partId;
    // Hand the person's currently sampled angle back to the normal hinge
    // track if a drawer now depends on that door reaching its open pose.
    if(!states.get(id)||planner.needsDoor(id,states))item.command.stop(false);
  }
  const moves=planner.plan(states,hinges,now,snap,item.command?.partId);
  if(!moves.size)return;
  for(const [id,move] of moves)hinges.set(id,move);
  cancelAnimationFrame(item.frame);
  function tick(time){
    let moving=false;
    for(const [bay,h] of hinges){
      if(!h.moving)continue;
      // Publish the initial pose once, then leave the clip idle until its turn.
      if(time<h.start&&time!==now){moving=true;continue;}
      const n=motionValue(h,time);
      viewer.appendAnimation('mark-leaf-'+bay,{time:n,timeScale:0,weight:1});
      h.moving=time<h.start+h.duration;moving||=h.moving;
    }
    viewer.dataset.doorMotion=moving?'moving':'idle';
    if(moving){item.frame=requestAnimationFrame(tick);return;}
    // Let the viewer evaluate the last pose, then stop its mixer while the display is at rest.
    item.frame=0;pauseWhenStill(item);
  }
  tick(now);
}

// The mixer is shared with the person's skeletal action. A door finishing must
// not pause an actively moving person, or leave the renderer running for a frozen pose.
function pauseWhenStill(item){
  cancelAnimationFrame(item.pauseFrame);
  item.pauseFrame=requestAnimationFrame(()=>{item.pauseFrame=requestAnimationFrame(()=>{
    if(!item.command&&!item.personPlaying&&![...item.hinges.values()].some(h=>h.moving))item.viewer.pause();
    item.pauseFrame=0;
  });});
}
function updatePersonPlayback(item,requested){
  if(!item||item.personKey==='off')return;
  const viewer=item.viewer,playing=!!requested&&!viewer.ownerDocument.hidden;
  if(item.personPlaying===playing)return;
  if(!viewer.availableAnimations.includes('mark-person-face'))throw Error('WARDROBE_PERSON_CLIP');
  const initial=item.personPlaying===undefined;
  item.personPlaying=playing;viewer.dataset.personPlaying=String(playing);
  viewer.appendAnimation('mark-person-face',{timeScale:playing?1:0,weight:1,...(initial?{time:0}:{})});
  if(playing)cancelAnimationFrame(item.pauseFrame);
  else pauseWhenStill(item);
}

function configureLighting(viewer,lighting){
  const soft=lighting==='soft';
  const studio=viewer.dataset.roomPreset==='studio';
  const daylight={walnut:1.05,travertine:.98,sage:1.03,loft:1.09}[viewer.dataset.roomPreset]??1;
  viewer.setAttribute('environment-image',soft?'neutral':studioLight);
  const exposure=soft?1.06:studio?0.9:1;
  viewer.setAttribute('exposure',String(exposure*daylight));
  viewer.setAttribute('shadow-intensity',soft?'.66':studio?'1.3':'1.05');
  viewer.setAttribute('shadow-softness',soft?'1':studio?'.58':'.72');
}

// Only one build runs and one newer edit can wait. Cache maps by identity in the
// worker so changing a shelf never resends every wood and architectural texture.
function liveMeshBuilder(){
  let worker=null,disabled=false,active=null,waiting=null,serial=0;
  const sent=new WeakMap();
  function unavailable(){
    disabled=true;worker?.terminate();worker=null;
    active?.resolve(null);waiting?.resolve(null);active=waiting=null;
  }
  function send(job){
    active=job;
    const newAssets=[];
    function register(bytes){
      if(!bytes)return null;
      if(!sent.has(bytes)){sent.set(bytes,++serial);newAssets.push([serial,bytes]);}
      return sent.get(bytes);
    }
    try{
      const textures=job.textures.map(([key,maps])=>[key,Object.fromEntries(Object.entries(maps).map(([slot,data])=>[slot,register(data)]))]);
      const room=job.room?{...job.room,maps:Object.fromEntries(Object.entries(job.room.maps)
        .map(([key,maps])=>[key,Array.isArray(maps)?maps.map(register):register(maps)]))}:null;
      worker.postMessage({parts:job.parts,textures,room,newAssets});
    }catch{unavailable();}
  }
  function prepare(){
    if(disabled||typeof Worker==='undefined')return;
    if(!worker){
      try{worker=new Worker(new URL('./bedroom-live-build-worker.mjs?v=596',import.meta.url),{type:'module'});}
      catch{unavailable();return;}
      worker.onerror=worker.onmessageerror=unavailable;
      worker.onmessage=({data})=>{
        if(!active)return;
        if(data.error){unavailable();return;}
        active.resolve(data);active=null;
        if(waiting){const job=waiting;waiting=null;send(job);}
      };
    }
  }
  return {prepare,build(parts,textures,room){
    if(!worker)return Promise.resolve(null);
    return new Promise(resolve=>{
      const job={parts,textures,room,resolve};
      if(active){waiting?.resolve(null);waiting=job;}else send(job);
    });
  },dispose:unavailable};
}

// Framing widths in millimetres. Broad meshes such as slides can contain
// several members; focus on the touched surface instead of their common centre.
const fittingLens={
  'rear-seam-screws':['rearSeamScrew',60],
  'zikon-cap':['fittingJoinery',65],'zikon-cam':['fittingJoinery',65],
  'zikon-stud':['fittingJoinery',70],'zikon-insert':['joinerySleeve',50],
  'minifix-studs':['fittingJoinery',75],'hinge-and-cam-seats':['fittings3d',65],
  'reference-hinge-arm':['referenceHinge',125],'reference-hinge-cup':['referenceHinge',125],
  'hinge-cup-seats':['fittingHinge',125],'hinge-arm':['fittingHinge',125],'hinge-plates':['fittingHinge',125],
  'drawer-runners':['fittingRunner',250],'smart-slide-under-runner':['fittingRunner',250],
  'smart-slide-lock':['fittingRunner',100],'smart-slide-lever':['fittingRunner',100],
  'mesan-rail-sockets':['socketChoice',95],'hafele-pinned-rail-sockets':['socketChoice',95],
  'mesan-shelf-pins':['shelfSupport',60],'ayder-shelf-pins':['shelfSupport',60],
  'sym-shelf-pin-caps':['shelfSupport',60],'sym-shelf-pin-stems':['shelfSupport',60],
  'starax-lift':['fittings3d',320],'display-pull':['fittings3d',200],'drawer-pull':['fittings3d',160],
  'led-profile':['fittings3d',140],'display-led':['fittings3d',140]
};

export function mountRealisticWardrobe(host,core,lang='en',engineRequest){
  const cache=new Map(),life=new AbortController();
  let lighting='studio',sequence=0,loaded=null,pending=null,stopWaiting=null,request=null;
  const activePointers=new Set(),window=host.ownerDocument.defaultView;
  let resumeSwap=null;
  const pointerEvents={capture:true,passive:true,signal:life.signal};
  host.addEventListener('pointerdown',event=>{
    if(loaded&&event.button===0&&event.composedPath().includes(loaded.viewer))activePointers.add(event.pointerId);
  },pointerEvents);
  function releasePointer(event){
    if(activePointers.delete(event.pointerId)&&!activePointers.size)resumeSwap?.();
  }
  function releasePointers(){
    activePointers.clear();
    resumeSwap?.();
  }
  window.addEventListener('pointerup',releasePointer,pointerEvents);
  window.addEventListener('pointercancel',releasePointer,pointerEvents);
  window.addEventListener('blur',releasePointers,pointerEvents);
  host.ownerDocument.addEventListener('visibilitychange',()=>{
    if(host.ownerDocument.hidden)releasePointers();
  },pointerEvents);
  const roomMaps=new Map(),builder=liveMeshBuilder();
  let roomPeriod='day',roomColors=null;
  let room=false,studio=false,roomPreset='linen',walking=false,inspectionPose=null,roomView='default';
  let fittingReturn=null,showFittingSection=true;
  let person={enabled:false,playing:false,side:'left',height:1750},latestParts=null;
  const personKey=p=>p.enabled?p.side+'-'+p.height:'off';
  function discard(item){
    if(!item)return;
    item.command?.stop(false);cancelAnimationFrame(item.frame);cancelAnimationFrame(item.pauseFrame);cancelAnimationFrame(item.lightFrame);item.viewer.remove();URL.revokeObjectURL(item.url);
  }
  function textureSet(key){
    if(!cache.has(key)){
      const request=loadWardrobeTextureSet(key,life.signal).catch(error=>{cache.delete(key);throw error;});
      if(cache.size>=6)cache.delete(cache.keys().next().value);
      cache.set(key,request);
    }
    return cache.get(key);
  }
  async function paintSurface(item,updates,closed,job,id){
    const {viewer}=item;
    const finish=item.day?roomFinishFromParts(closed):null;
    const floorKey=item.day?adaptiveFloorMap(finish):null;
    const changeFloor=item.day&&item.bounds.floorMaterial!==floorKey;
    const floor=changeFloor&&viewer.model.materials.find(m=>m.name==='Mark room / Honed marble');
    const seams=changeFloor&&viewer.model.materials.find(m=>m.name==='Mark room / Stone joints');
    if(changeFloor&&(!floor||!seams))return false;
    const pool=item.maps??=new Map();
    // The viewer owns GPU images. Once its small bank is full, let the normal
    // replacement path retire the entire scene and all its images together.
    const needed=updates.filter(u=>wood[u.to]&&!pool.has(u.to)).length+
      Number(changeFloor&&!pool.has('floor-'+floorKey));
    if(pool.size+needed>5)return false;
    function maps(key,read,scale=1){
      if(!pool.has(key))pool.set(key,(async()=>{
        const source=await read();
        if(life.signal.aborted||item!==loaded)return null;
        const entries=await Promise.all(Object.entries(source).map(async([kind,bytes])=>{
          const url=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
          try{
            const texture=await viewer.createTexture(url,'image/jpeg');
            texture.sampler.setWrapS(10497);texture.sampler.setWrapT(10497);
            if(scale!==1)texture.sampler.setScale({u:scale,v:scale});
            return [kind,texture];
          }finally{URL.revokeObjectURL(url);}
        }));
        return Object.fromEntries(entries);
      })().catch(error=>{pool.delete(key);throw error;}));
      return pool.get(key);
    }
    const layers=await Promise.all([
      ...updates.map(u=>wood[u.to]?maps(u.to,()=>textureSet(u.to)):null),
      changeFloor?maps('floor-'+floorKey,async()=>{
        const {floor:[color,normal,orm]}=await loadBedroomRoomMaps(life.signal,'adaptive',roomMaps,finish);
        return {color,normal,orm};
      },item.floorRepeat/(floorKey==='marble'?2.00208:1.8)):null
    ]);
    // One synchronous commit. An old decode must never overwrite a later tap.
    if(!current(id)||item!==loaded||request!==job)return false;
    for(const {from} of updates)item.uv.delete(from);
    for(const [i,{to,m,origin}] of updates.entries()){
      const pbr=m.pbrMetallicRoughness,solid=finishes[to].solid;
      if(layers[i]||pbr.baseColorTexture.texture)assignMaps(m,layers[i]);
      pbr.setBaseColorFactor(solid?[...linearColor(finishes[to].color.slice(1)),1]:[1,1,1,1]);
      pbr.setRoughnessFactor(solid?finishes[to].roughness:1);
      m.name=to;item.uv.set(to,origin);
    }
    if(changeFloor){
      assignMaps(floor,layers.at(-1));
      floor.pbrMetallicRoughness.setRoughnessFactor(floorKey==='marble'?.86:.82);
      seams.pbrMetallicRoughness.setBaseColorFactor([.19,.16,.13,floorKey==='marble'?1:0]);
      item.bounds.floorMaterial=floorKey;viewer.dataset.roomFloor=floorKey;
    }
    if(item.day){
      item.finish=finish;item.lightProfile=smartRoomLightProfile(finish);
      setRoomPalette(item);applyRoomPeriod(item,true);
    }
    item.closed=closed;item.signature=job.signature;
    updateHinges(item,job.states);
    return true;
  }
  function current(id){return !life.signal.aborted&&sequence===id&&host.isConnected;}
  function cancelPending(){
    if(!request)return;
    sequence++;
    stopWaiting?.();stopWaiting=null;discard(pending);pending=null;request=null;
  }
  function update(parts,backdrop,{settle=60}={}){
    if(life.signal.aborted||!host.isConnected)return Promise.resolve();
    if(backdrop){
      room=backdrop.room;studio=backdrop.studio;roomPreset=wardrobeRoomPresetId(backdrop.preset);
      if(backdrop.period)setRoomPeriod(backdrop.period);
      if(!room){walking=false;inspectionPose=null;}
    }
    latestParts=parts;
    const drawers=slidingDrawerScene(parts);
    const {closed,leaves:states}=wardrobeDoorScene(drawers.parts);
    for(const [key,open] of drawers.states)states.set(key,open);
    const layout=personKey(person),scope=(room?roomPreset:studio?'studio':'isolated')+'|'+layout;
    const signature=scope+'|'+JSON.stringify(closed);
    if(request?.signature===signature){request.states=states;return request.promise;}
    const id=++sequence;
    stopWaiting?.();stopWaiting=null;discard(pending);pending=null;request=null;
    if(loaded?.signature===signature){updateHinges(loaded,states);return Promise.resolve();}
    loaded?.command?.stop(true);
    const edits=finishEdits(loaded,closed,scope);
    const job={signature,states,room,studio,roomPreset,person:{...person}};request=job;
    job.promise=new Promise((resolve,reject)=>{
      let done=false,drawFrame=0,start,item;
      const park=loaded?'translateX(200vw)':'';
      function queueSwap(){
        if(!current(id)||pending!==item||done){finish();return;}
        if(activePointers.size){
          clearTimeout(timer);
          resumeSwap=queueSwap;
          return;
        }
        resumeSwap=null;
        if(park)item.viewer.style.transform='';
        drawFrame=requestAnimationFrame(()=>{drawFrame=requestAnimationFrame(present);});
      }
      function present(){
        if(!current(id)||pending!==item||done){finish();return;}
        if(activePointers.size){
          // The replacement is already loaded. Keep the canvas that owns the
          // touch gesture until release, even when the user holds to inspect.
          clearTimeout(timer);
          if(park&&loaded)item.viewer.style.transform=park;
          resumeSwap=queueSwap;
          return;
        }
        const viewer=item.viewer,hadFocus=loaded?.viewer===host.ownerDocument.activeElement;
        if(fittingReturn)allowFittingCamera(viewer);
        const keepRoom=item.bounds&&loaded?.bounds&&loaded.personKey===layout&&(walking||sameRoomFrame(item.bounds,loaded.bounds));
        const keepIsolated=loaded&&!loaded.bounds&&!item.bounds;
        let orbitScale;
        if(keepRoom){
          applyPose(viewer,cameraPose(loaded.viewer));viewer.jumpCameraToGoal();
          orbitScale=1;
        }else if(keepIsolated){
          orbitScale=keepIsolatedCamera(viewer,loaded.viewer);
        }
        if(orbitScale&&loaded.orbitGoal){
          // Transfer the visible frame first, then finish any toolbar movement
          // that was still easing when this material or shelf swap completed.
          const goal=loaded.orbitGoal;
          viewer.updateComplete.then(()=>{
            if(loaded===item&&!item.orbitGoal&&!activePointers.size)aimOrbit(item,goal.theta,goal.phi,goal.radius*orbitScale);
          });
        }
        if((keepRoom||keepIsolated)&&fittingReturn&&loaded?.fittingFocus&&item.fittingOrigin?.every((n,i)=>Math.abs(n-loaded.fittingOrigin[i])<.00001)){
          // The camera transferred above can include a user's orbit around the fitting.
          // Rebuilding the same focus target should keep that orbit; a new target will reframe.
          item.fittingFocus=loaded.fittingFocus;
          for(const key of ['fittingDetail','fittingAccessory']){
            if(loaded.viewer.dataset[key])viewer.dataset[key]=loaded.viewer.dataset[key];
          }
        }
        updatePersonPlayback(item,person.playing);updateHinges(item,job.states,true);applyFittingSection(item);discard(loaded);loaded=item;pending=null;
        viewer.style.opacity='1';viewer.style.pointerEvents='auto';viewer.tabIndex=0;viewer.dataset.state='ready';
        if(hadFocus)viewer.focus({preventScroll:true});
        finish();
      }
      function finish(error){
        if(done)return;
        done=true;clearTimeout(timer);clearTimeout(start);cancelAnimationFrame(drawFrame);
        if(resumeSwap===queueSwap)resumeSwap=null;
        if(sequence===id){stopWaiting=null;request=null;if(error){discard(pending);pending=null;}}
        if(error&&current(id))reject(error);else resolve();
      }
      const timer=setTimeout(()=>finish(Error('WARDROBE_RENDER_TIMEOUT')),30000);
      stopWaiting=()=>finish();
      start=setTimeout(async()=>{
        try{
          if(edits){
            try{
              if(await paintSurface(loaded,edits,closed,job,id)){finish();return;}
            }catch{/* An unsupported texture API can use the full GLB instead. */}
            if(done||!current(id)){finish();return;}
          }
          const keys=wardrobeWoodKeys(parts);
          // Loading the worker graph, fetching material maps and registering
          // model-viewer are independent. Only the mesh itself needs the maps.
          const useWorker=core===globalThis.WFCadCore;
          if(useWorker)builder.prepare();
          const mesh=Promise.all([
            Promise.all(keys.map(async k=>[k,await textureSet(k)])),
            job.room?loadBedroomRoomMaps(life.signal,job.roomPreset,roomMaps,roomFinishFromParts(closed)):null
          ]).then(async([textures,maps])=>{
            if(done||!current(id))return null;
            const architecture=job.studio?{maps:{},preset:'studio'}:maps?{maps,preset:job.roomPreset,period:roomPeriod,colors:roomColors}:null;
            const built=useWorker?await builder.build(closed,textures,architecture):null;
            return {textures,architecture,built};
          });
          const [,result]=await Promise.all([
            engineRequest??=import('../../mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js'),mesh
          ]);
          if(done||!current(id)){finish();return;}
          if(!customElements.get('model-viewer'))throw Error('WARDROBE_RENDER_ENGINE');
          const {textures,architecture,built}=result;
          if(architecture&&built){architecture.bounds=built.bounds;architecture.finish=built.finish;}
          let glb=built?.geometry??makeRealisticWardrobeGlb(closed,core,new Map(textures),true,architecture,{panelLighting:true});
          let startCommand;
          if(job.person.enabled){
            const {addPersonToGlb,startPersonDoorCommand}=await import('./bedroom-person.mjs?v=538');
            startCommand=startPersonDoorCommand;
            if(done||!current(id)){finish();return;}
            glb=await addPersonToGlb(glb,job.person,architecture?.bounds);
            if(done||!current(id)){finish();return;}
          }
          let fittingOrigin,fittingSurfaces;
          if(closed.some(part=>part.previewHardware)){
            const size=new DataView(glb.buffer,glb.byteOffset).getUint32(12,true);
            const model=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+size)));
            fittingOrigin=model.extras?.wardrobeFittingOrigin;
            // A shared Zikon mesh can occur at many joints. Keep only the primitive
            // identity here; get the installed instance's position at tap time.
            fittingSurfaces=model.meshes.map(mesh=>mesh.primitives.map(primitive=>
              primitive.extras?.accessory||(mesh.name?.startsWith('Zikon ')?'zikon-'+mesh.name.slice(6):'')));
          }
          const viewer=host.ownerDocument.createElement('model-viewer');
          viewer.dataset.wardrobeRenderer='';viewer.dataset.state='loading';viewer.dataset.meshBuild=built?'worker':'local';
          viewer.style.cssText='display:block;position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none;--poster-color:transparent;';
          // Opacity does not exclude a viewer from the shared render pass.
          // Preload outside the intersection until it is ready to replace the live one.
          if(park&&loaded)viewer.style.transform=park;
          for(const [k,v] of Object.entries({'camera-controls':'','loading':'eager','interaction-prompt':'none',
            'touch-action':'none','disable-tap':'','camera-orbit':orbit,'field-of-view':'30deg','min-camera-orbit':'auto 5deg 24%',
            'max-camera-orbit':'auto 175deg 300%','tone-mapping':'aces','alt':labels[Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang))]}))viewer.setAttribute(k,v);
          if(reducedDoorMotion(viewer))viewer.interpolationDecay=0;
          if(architecture)viewer.dataset.roomPreset=architecture.preset;
          configureLighting(viewer,lighting);
          viewer.dataset.doorMotion='idle';
          viewer.dataset.person=job.person.enabled?job.person.side:'off';viewer.dataset.personPlaying='false';viewer.dataset.personDoorAction='idle';
          const uv=new Map(closed.filter(p=>liveFinish(p.finish)).map(p=>[p.finish,wood[p.finish]||wood['american-walnut']]));
          item={viewer,signature,scope,closed,uv,startCommand,command:null,personKey:layout,person:job.person,studio:job.studio,bounds:architecture?.bounds,fittingOrigin,fittingSurfaces,partIds:closed.map(p=>p.id),hinges:new Map(),frame:0,pauseFrame:0,url:URL.createObjectURL(new Blob([glb],{type:'model/gltf-binary'}))};
          if(architecture?.preset==='adaptive'){
            viewer.dataset.roomFloor=item.bounds.floorMaterial;
            item.floorRepeat=item.bounds.floorMaterial==='marble'?2.00208:1.8;
            item.lightProfile=smartRoomLightProfile(architecture.finish);
            item.finish=architecture.finish;
            setRoomPalette(item);
            item.lightMix=architecture.period==='night'?1:0;
          }
          viewer.dataset.room=String(job.room);viewer.dataset.walk=String(!!item.bounds&&walking);
          if(item.bounds)configureRoomControls(item);
          pending=item;viewer.tabIndex=-1;
          viewer.addEventListener('camera-change',event=>{
            // Native drag, pinch, wheel and keyboard controls update the live
            // orbit without updating the cameraOrbit attribute.
            if(event.detail?.source!=='none')item.orbitGoal=null;
          });
          viewer.addEventListener('error',()=>{
            if(loaded===item&&!life.signal.aborted){loaded.viewer.dataset.state='error';host.dispatchEvent(new Event('wardrobe-preview-error'));}
            else if(pending===item)finish(Error('WARDROBE_RENDER_FAILED'));
          });
          viewer.addEventListener('load',()=>{
            if(!current(id)||pending!==item||done){finish();return;}
            try{updatePersonPlayback(item,person.playing);if(item.day)applyRoomPeriod(item,true);}catch(error){finish(error);return;}
            updateHinges(item,job.states,true);
            // Keep the inspection viewpoint through finish and layout edits. The
            // assembly exporter re-centres each model, so scale pan by the new extents.
            if(item.bounds){
              // Architectural extents never determine the framing of the cabinet.
              if(loaded?.bounds&&(walking||loaded.personKey===layout)){
                const previous=cameraPose(loaded.viewer),old=loaded.bounds,next=item.bounds;
                if(walking||sameRoomFrame(old,next))applyPose(viewer,previous);
                else frameRoom(item,previous.theta,previous.phi);
              }else frameRoom(item);
              viewer.jumpCameraToGoal();
            }else{
              item.defaultRadius=viewer.getCameraOrbit().radius;
              if(loaded&&!loaded.bounds)keepIsolatedCamera(viewer,loaded.viewer);
            }
            queueSwap();
          },{once:true});
          host.append(viewer);viewer.src=item.url;
        }catch(error){finish(error);}
      },loaded?(edits?Math.min(settle,48):settle):0);
    });
    return job.promise;
  }
  function openWithPerson(candidates){
    const item=loaded;
    if(!item?.startCommand||item.command||request||!person.enabled||item.personKey!==personKey(person))return null;
    const closed=candidates.filter(id=>item.partIds.includes(id)&&!item.hinges.get(id)?.to&&!item.hinges.get(id)?.moving);
    const command=item.startCommand(item.viewer,closed,{
      reduced:()=>reducedDoorMotion(item.viewer),
      onStop(id,value){
        item.hinges.set(id,{from:value,to:value,start:performance.now(),duration:0,moving:false});
        item.command=null;pauseWhenStill(item);
      }
    });
    if(command)item.command=command;
    return command;
  }
  function setPerson(settings={}){
    const next={enabled:!!settings.enabled,playing:!!settings.playing,side:settings.side==='right'?'right':'left',
      height:Number.isFinite(settings.height)?Math.min(2500,Math.max(500,settings.height)):1750};
    const oldKey=personKey(person);person=next;
    if(life.signal.aborted)return Promise.resolve();
    if(oldKey!==personKey(person)&&latestParts)return update(latestParts);
    if(loaded?.personKey===personKey(person))updatePersonPlayback(loaded,person.playing);
    return request?.promise??Promise.resolve();
  }
  host.ownerDocument.addEventListener('visibilitychange',()=>{
    if(loaded?.personKey===personKey(person))updatePersonPlayback(loaded,person.playing);
  },{signal:life.signal});
  function setLighting(mode){
    const next=mode==='soft'?'soft':'studio';
    if(lighting===next)return;
    lighting=next;
    for(const item of [loaded,pending])if(item){
      configureLighting(item.viewer,lighting);
      if(item.day&&item.viewer.model)applyRoomPeriod(item,true);
    }
  }
  function setRoomPalette(item){
    item.day=smartRoomAppearance(item.finish,'day',item.bounds,roomColors);
    item.night=smartRoomAppearance(item.finish,'night',item.bounds,roomColors);
    item.coatings=null;
  }
  function getAutoRoomColors(){
    const item=loaded?.day?loaded:pending;
    if(!item?.day)return null;
    const palette=smartRoomAppearance(item.finish,'day',item.bounds);
    return {wall:displayHex(palette['Mark room / Lime plaster'].color),
      floor:displayHex(palette['Mark room / Honed marble'].color),
      ceiling:displayHex(palette['Mark room / Tray ceiling'].color)};
  }
  function setRoomColors(value){
    const hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():null;
    const wall=hex(value?.wall),floor=hex(value?.floor),ceiling=hex(value?.ceiling);
    if((roomColors?.wall??null)===wall&&(roomColors?.floor??null)===floor&&(roomColors?.ceiling??null)===ceiling)return;
    roomColors=wall||floor||ceiling?{wall,floor,ceiling}:null;
    for(const item of [loaded,pending]){
      if(!item?.day)continue;
      setRoomPalette(item);
      applyRoomPeriod(item,true);
    }
  }
  function applyRoomPeriod(item,immediate=false){
    const v=item.viewer;
    if(!item.day||!v.model)return;
    const start=item.lightMix,target=roomPeriod==='night'?1:0,clock=performance.now();
    const coatings=item.coatings??=v.model.materials.filter(m=>Object.hasOwn(item.day,m.name)).map(material=>{
      const day=item.day[material.name],night=item.night[material.name];
      return {material,day,night,changeColor:day.color.some((x,i)=>x!==night.color[i]),
        changeGlow:day.glow.some((x,i)=>x!==night.glow[i])};
    });
    cancelAnimationFrame(item.lightFrame);v.dataset.roomTime=roomPeriod;
    const duration=immediate||reducedDoorMotion(v)?0:Math.round(300*Math.abs(start-target));
    const mix=(a,b,k)=>a.map((value,i)=>value+(b[i]-value)*k);
    function step(time){
      const t=duration?Math.min(1,(time-clock)/duration):1;
      const amount=start+(target-start)*(t*t*(3-2*t));item.lightMix=amount;
      for(const {material,day,night,changeColor,changeGlow} of coatings){
        if(immediate||changeColor)material.pbrMetallicRoughness.setBaseColorFactor([...mix(day.color,night.color,amount),1]);
        if(immediate||changeGlow)material.setEmissiveFactor(mix(day.glow,night.glow,amount));
      }
      const {dayExposure,nightExposure,dayShadow,nightShadow}=item.lightProfile;
      v.exposure=(lighting==='soft'?1.06:1)*(dayExposure+(nightExposure-dayExposure)*amount);
      v.shadowIntensity=(lighting==='soft'?.66:1)*(dayShadow+(nightShadow-dayShadow)*amount);
      v.dataset.roomLighting=t<1?'changing':'idle';
      if(t<1)item.lightFrame=requestAnimationFrame(step);
    }
    step(clock);
  }
  function setRoomPeriod(value){
    const next=value==='night'?'night':'day';
    if(roomPeriod===next)return;
    roomPeriod=next;
    for(const item of [loaded,pending])if(item)applyRoomPeriod(item);
  }
  function cameraPose(v){
    const {theta,phi,radius}=v.getCameraOrbit(),{x,y,z}=v.getCameraTarget();
    return {theta,phi,radius,target:[x,y,z],fov:v.getFieldOfView()};
  }
  function viewportAspect(viewer){
    // The renderer sizes its canvas from ResizeObserver.contentRect. Keeping
    // subpixel dimensions prevents cumulative zoom drift after room switches.
    const {width,height}=viewer.getBoundingClientRect();
    return Math.max(.01,width/Math.max(1,height));
  }
  function setVerticalFov(viewer,degrees){
    const aspect=viewportAspect(viewer);
    const correction=Math.max(1,viewer.getIdealAspect()/aspect);
    viewer.fieldOfView=2*Math.atan(Math.tan(degrees*Math.PI/360)/correction)*180/Math.PI+'deg';
  }
  function applyPose(v,pose){
    v.cameraTarget=pose.target.map(n=>n+'m').join(' ');
    v.cameraOrbit=pose.theta+'rad '+pose.phi+'rad '+pose.radius+'m';setVerticalFov(v,pose.fov);
  }
  const fittingLimits=['minCameraOrbit','maxCameraOrbit','minFieldOfView','maxFieldOfView'];
  function allowFittingCamera(viewer){
    viewer.minCameraOrbit='auto 15deg 0.10m';viewer.maxCameraOrbit='auto 160deg 20m';
    viewer.minFieldOfView='12deg';viewer.maxFieldOfView='85deg';
  }
  function prepareFittingFocus(){
    if(!fittingReturn&&loaded){
      const viewer=loaded.viewer;
      fittingReturn={pose:cameraPose(viewer),limits:fittingLimits.map(key=>viewer[key])};
    }
  }
  function applyFittingSection(item){
    const viewer=item?.viewer;
    if(!viewer?.model||item.sectionVisible===showFittingSection)return;
    const materials=item.sectionMaterials??=viewer.model.materials.filter(material=>material.name.startsWith('Fitting section /'));
    if(!materials.length)return;
    for(const material of materials){
      const pbr=material.pbrMetallicRoughness;
      material.setAlphaMode(showFittingSection?'BLEND':'OPAQUE');
      pbr.setBaseColorFactor([...pbr.baseColorFactor.slice(0,3),showFittingSection ? .16 : 1]);
    }
    item.sectionVisible=showFittingSection;
    viewer.dataset.fittingSection=String(showFittingSection);
  }
  function setFittingSection(value){
    showFittingSection=Boolean(value);applyFittingSection(loaded);
  }
  function focusFitting(target,{immediate=false}={}){
    const viewer=loaded?.viewer;
    if(!viewer)return;
    if(!target){
      if(!fittingReturn)return;
      fittingLimits.forEach((key,i)=>{viewer[key]=fittingReturn.limits[i];});
      applyPose(viewer,fittingReturn.pose);fittingReturn=null;delete viewer.dataset.fittingDetail;delete viewer.dataset.fittingAccessory;
    }else{
      if(!loaded.fittingOrigin)return;
      const key=JSON.stringify(target);
      if(loaded.fittingFocus===key)return;
      prepareFittingFocus();allowFittingCamera(viewer);
      const [x,y,z]=target.position;
      const direct=target.kind==='surface';
      const point=direct?target.position:[x,z,y].map((value,i)=>value/1000+loaded.fittingOrigin[i]);
      const [dx,dy,dz]=target.direction||[0,1,0];
      const phi=Math.acos(Math.max(-.98,Math.min(.98,dz/Math.hypot(dx,dy,dz))));
      const theta=Math.atan2(dx,dy);
      const halfWidth=Math.max(.42,Math.min(1,viewportAspect(viewer)));
      const halfSpan=target.span/2000/halfWidth;
      const radius=Math.max(.19,halfSpan/Math.tan(17*Math.PI/180));
      // Keep the lens outside the fitting and use optical zoom for small inserts.
      const fov=Math.max(12,Math.min(34,2*Math.atan(halfSpan/radius)*180/Math.PI));
      applyPose(viewer,{target:point,theta:direct?target.theta:theta,phi:direct?target.phi:phi,radius,fov});
      if(direct)viewer.dataset.fittingAccessory=target.accessory;else delete viewer.dataset.fittingAccessory;
      viewer.dataset.fittingDetail=target.kind;loaded.fittingFocus=key;
    }
    loaded.orbitGoal=null;
    if(!target)loaded.fittingFocus=null;
    if(immediate||reducedDoorMotion(viewer))viewer.jumpCameraToGoal();
  }
  function keepIsolatedCamera(viewer,prior){
    const {theta,phi,radius}=prior.getCameraOrbit(),target=prior.getCameraTarget();
    const before=prior.getDimensions(),after=viewer.getDimensions();
    const scale=Math.hypot(after.x,after.y,after.z)/Math.hypot(before.x,before.y,before.z);
    if(!Number.isFinite(scale)||scale<=0)return;
    viewer.cameraOrbit=theta+'rad '+phi+'rad '+radius*scale+'m';
    setVerticalFov(viewer,prior.getFieldOfView());
    const oldCenter=prior.getBoundingBoxCenter(),newCenter=viewer.getBoundingBoxCenter();
    viewer.cameraTarget=['x','y','z'].map(axis=>(newCenter[axis]+(target[axis]-oldCenter[axis])*after[axis]/before[axis])+'m').join(' ');
    viewer.jumpCameraToGoal();
    return scale;
  }
  const radians=degrees=>degrees*Math.PI/180;
  function sameRoomFrame(a,b){
    if(a.corner!==b.corner||Math.abs(a.radius-b.radius)>.00001)return false;
    // The room radius can stay at its minimum when a compact L changes height or width.
    return !a.corner||(a.returnSide===b.returnSide&&['height','minX','maxX','minZ','maxZ']
      .every(key=>Math.abs(a.cabinet[key]-b.cabinet[key])<.00001));
  }
  function inspectionRadius(b,targetHeight){
    // Leave enough height over a tall Grid cabinet to see its top without crossing the ceiling.
    if(roomView==='grid6'&&!b.corner)return Math.min(b.radius,(b.height-targetHeight-.19)/Math.cos(radians(60))/1.04);
    return b.radius;
  }
  function configureRoomControls(item){
    const {viewer:v,bounds:b}=item;
    v.dataset.walk=String(walking);
    v.toggleAttribute('camera-controls',!walking);v.toggleAttribute('disable-pan',walking);v.setAttribute('disable-tap','');
    v.setAttribute('touch-action','none');
    if(walking){
      v.minCameraOrbit='auto 8deg 0.08m';v.maxCameraOrbit='auto 172deg '+(2*b.radius)+'m';
      v.minFieldOfView='12deg';v.maxFieldOfView='95deg';
      return;
    }
    const targetHeight=Math.max(b.cabinet.height,item.person.enabled?item.person.height/1000:0)*.51;
    const maxRadius=(item.studio?b.radius:inspectionRadius(b,targetHeight))*1.04;
    // Limit elevation and orbit so the inspection camera stays indoors.
    const phi=Math.max(37,Math.acos(Math.min(.75,(b.height-targetHeight-.12)/maxRadius))*180/Math.PI);
    let minRadius=Math.max(.50,-b.cabinet.minZ+.20);
    if(roomView==='grid6'&&!item.studio&&!b.corner){
      const c=b.cabinet,targetZ=c.minZ*.45;
      const nearestFront=c.minZ-(c.maxX-c.minX)*.25-.12;
      const frontal=Math.sin(radians(phi))*Math.cos(radians(62));
      minRadius=Math.min(maxRadius,(targetZ-nearestFront)/frontal);
    }
    v.minCameraOrbit='auto '+phi+'deg '+minRadius+'m';
    v.maxCameraOrbit='auto 90deg '+maxRadius+'m';
    v.minFieldOfView='12deg';v.maxFieldOfView='85deg';
  }
  function frameCorner(viewer,bounds,theta,phi){
    const c=bounds.cabinet,aspect=viewportAspect(viewer),width=viewer.clientWidth;
    const radius=Math.min(bounds.radius,Math.max(2.05,1.55*c.height,
      1.62*(c.maxX-c.minX),1.62*(c.maxZ-c.minZ)));
    const st=Math.sin(theta),ct=Math.cos(theta),sp=Math.sin(phi),cp=Math.cos(phi);
    const target=[(c.minX+c.maxX)/2,c.height*.5,(c.minZ+c.maxZ)/2];
    // Fit the actual runs, excluding the empty aisle in their combined bounds.
    function project(){
      let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
      for(const run of bounds.footprints)for(const x of [run.minX,run.maxX])
        for(const z of [run.minZ,run.maxZ])for(const y of [0,c.height]){
          const dx=x-target[0],dy=y-target[1],dz=z-target[2],along=dx*st+dz*ct;
          const depth=Math.max(.1,radius-along*sp-dy*cp);
          const u=(dx*ct-dz*st)/depth,v=(dy*sp-along*cp)/depth;
          left=Math.min(left,u);right=Math.max(right,u);bottom=Math.min(bottom,v);top=Math.max(top,v);
        }
      return {left,right,bottom,top};
    }
    // Recenter the silhouette in the clear area beside the mobile view controls.
    const rail=width>0&&width<=600?Math.min(.32,120/width):0;
    const rightLimit=.94-rail,leftLimit=-.94;
    for(let i=0;i<3;i++){
      const {left,right,bottom,top}=project();
      const span=Math.max((right-left)/(aspect*(rightLimit-leftLimit)),(top-bottom)/1.59);
      const shiftX=radius*((right+left)/2-(rightLimit+leftLimit)*.5*aspect*span);
      const shiftY=radius*(top+bottom)*.5;
      target[0]+=shiftX*ct-shiftY*st*cp;target[1]+=shiftY*sp;target[2]-=shiftX*st+shiftY*ct*cp;
    }
    const {left,right,bottom,top}=project();
    const tangent=Math.max(left/(aspect*leftLimit),right/(aspect*rightLimit),top/.795,-bottom/.795);
    setVerticalFov(viewer,2*Math.atan(tangent)*180/Math.PI);
    viewer.cameraTarget=target.map(n=>n+'m').join(' ');
    viewer.cameraOrbit=theta+'rad '+phi+'rad '+radius+'m';
  }
  function frameRoom(item,theta,phi){
    item.orbitGoal=null;
    const {viewer:v,bounds:b,person:p}=item;
    const raised=roomView==='grid6'&&!item.studio&&!b.corner;
    if(b.corner&&!item.studio&&!p.enabled&&b.footprints?.length===2){
      return frameCorner(v,b,theta??radians(b.returnSide==='right'?214:146),phi??radians(b.cabinet.height<1.3?69:76));
    }
    theta??=radians(raised?213:b.corner?207:164);phi??=radians(raised?62:83);
    const c=b.cabinet,extra=p.enabled?.78:0,mid=(c.minX+c.maxX)/2+(p.enabled?(p.side==='right'?-1:1)*extra*.5:0);
    const height=Math.max(c.height,p.enabled?p.height/1000:0);
    const viewportWidth=v.clientWidth,railClearance=viewportWidth>0&&viewportWidth<=600?76:0;
    const aspect=Math.max(.35,viewportAspect(v)*(viewportWidth?(viewportWidth-railClearance)/viewportWidth:1));
    const radius=item.studio?b.radius:inspectionRadius(b,height*.51);
    const halfSize=Math.max(height*.59,(c.maxX-c.minX+extra)*.62/aspect);
    let halfAngle=halfSize/Math.max(.1,radius+.90*c.minZ);
    const targetZ=raised?c.minZ*.45:0;
    if(raised){
      // Project the open leaf envelope onto this oblique camera. Account for both aspect
      // and perspective so the outer handles and roof stay inside the inspection frame.
      const st=Math.sin(theta),ct=Math.cos(theta),sp=Math.sin(phi),cp=Math.cos(phi);
      const leafReach=(c.maxX-c.minX)*.25+.03;
      halfAngle=0;
      for(const x of [c.minX-extra,c.maxX+extra])for(const y of [0,height])for(const z of [c.minZ-leafReach,c.maxZ]){
        const dx=x-mid,dy=y-height*.51,dz=z-targetZ,along=dx*st+dz*ct;
        const depth=Math.max(.10,radius-(along*sp+dy*cp));
        halfAngle=Math.max(halfAngle,Math.abs(dx*ct-dz*st)/(depth*aspect),Math.abs(dy*sp-along*cp)/depth);
      }
      halfAngle*=1.10;
    }
    // model-viewer widens the requested field when its auto-framed whole scene
    // exceeds the viewport aspect. Undo that adaptation for the cabinet fit.
    setVerticalFov(v,2*Math.atan(halfAngle)*180/Math.PI);
    v.cameraTarget=mid+'m '+(height*.51)+'m '+targetZ+'m';
    v.cameraOrbit=theta+'rad '+phi+'rad '+radius+'m';
  }
  function setRoom(enabled,studioEnabled=false){
    const next=!!enabled;
    if(next===room&&studioEnabled===studio)return request?.promise??Promise.resolve();
    room=next;studio=studioEnabled;if(!room){walking=false;inspectionPose=null;}
    return latestParts?update(latestParts):Promise.resolve();
  }
  function setRoomPreset(value){
    const next=wardrobeRoomPresetId(value);
    if(next===roomPreset)return request?.promise??Promise.resolve();
    roomPreset=next;
    return room&&latestParts?update(latestParts):Promise.resolve();
  }
  function setRoomViewPreset(preset){
    roomView=preset==='grid6'?'grid6':'default';
    if(loaded?.bounds&&!walking){configureRoomControls(loaded);frameRoom(loaded);loaded.viewer.jumpCameraToGoal();}
  }
  function setWalkMode(enabled){
    const item=loaded;if(!item?.bounds||item.studio)return false;
    const next=!!enabled;
    if(next===walking)return true;
    item.orbitGoal=null;
    if(next)inspectionPose=cameraPose(item.viewer);
    walking=next;configureRoomControls(item);
    if(!walking){
      if(inspectionPose)applyPose(item.viewer,inspectionPose);else frameRoom(item);
      item.viewer.jumpCameraToGoal();inspectionPose=null;
    }
    return true;
  }
  function fit(){
    if(loaded)loaded.orbitGoal=null;
    if(loaded?.bounds&&!walking)frameRoom(loaded);
    else if(loaded&&!walking){loaded.viewer.cameraTarget='auto auto auto';loaded.viewer.cameraOrbit=orbit;loaded.viewer.fieldOfView='30deg';}
  }
  function aimOrbit(item,theta,phi,radius){
    const {viewer:v,defaultRadius}=item;
    // Clamp the goal as well as the displayed orbit. Otherwise an extra tap
    // against a zoom stop would swallow the user's next reverse step.
    const min=parseFloat(v.minCameraOrbit.split(' ')[2]),max=parseFloat(v.maxCameraOrbit.split(' ')[2]);
    // Isolated view uses model-viewer 4.4 percentage bases: 2.2 bounding
    // radii for min and the auto orbit (105% at 30° vertical FOV) for max.
    const minimum=v.minCameraOrbit.endsWith('%')?min*.01*2.2*defaultRadius*Math.sin(radians(15))/1.05:min;
    const maximum=v.maxCameraOrbit.endsWith('%')?max*.01*defaultRadius:max;
    radius=Math.max(minimum,Math.min(maximum,radius));
    item.orbitGoal={theta,phi,radius};
    v.cameraOrbit=theta+'rad '+phi+'rad '+radius+'m';
  }
  function turnCamera(degrees){
    if(!loaded||walking||!Number.isFinite(degrees))return;
    const {theta,phi,radius}=loaded.orbitGoal??loaded.viewer.getCameraOrbit();
    aimOrbit(loaded,theta+radians(degrees),phi,radius);
  }
  function pickCabinet(x,y){
    const v=loaded?.viewer;
    if(!v)return null;
    // model-viewer's public hotspot-surface descriptor begins with the glTF mesh
    // index. Our first meshes correspond 1:1 to the actual CAD parts. The room
    // and the skinned person are appended after them and cannot toggle a door.
    const surface=v.surfaceFromPoint(x,y);
    if(!surface)return null;
    const [mesh,primitive]=surface.split(' ',2).map(Number);
    const partId=loaded.partIds[mesh];
    const accessory=loaded.fittingSurfaces?.[mesh]?.[primitive];
    const lens=fittingLens[accessory];
    if(!partId&&!lens)return null;
    const point=v.positionAndNormalFromPoint(x,y);
    if(!point)return null;
    let fitting;
    if(lens){
      const {theta,phi}=v.getCameraOrbit(),{x,y,z}=point.position;
      fitting={kind:'surface',accessory,label:lens[0],span:lens[1],position:[x,y,z],theta,phi};
    }
    return {...point,partId,fitting};
  }
  function zoom(factor){
    const v=loaded?.viewer;if(!v||!Number.isFinite(factor)||factor<=0)return;
    const {theta,phi,radius}=loaded.orbitGoal??v.getCameraOrbit();
    aimOrbit(loaded,theta,phi,radius/factor);
  }
  return {update,cancelPending,setPerson,openWithPerson,settlePersonDoor:()=>loaded?.command?.stop(true),setLighting,setRoom,setRoomPreset,setRoomPeriod,setRoomColors,getAutoRoomColors,setRoomViewPreset,setWalkMode,fit,resetCamera:fit,turnCamera,zoom,pickCabinet,prepareFittingFocus,focusFitting,setFittingSection,getRoomBounds:()=>loaded?.studio?null:loaded?.bounds||null,destroy(){
    life.abort();sequence++;stopWaiting?.();stopWaiting=null;builder.dispose();
    discard(pending);discard(loaded);pending=loaded=request=null;inspectionPose=latestParts=null;roomMaps.clear();cache.clear();
  }};
}
