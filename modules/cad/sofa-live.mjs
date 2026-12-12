import {makeCadAssemblyGlb} from '../../cad-assembly-glb.mjs?v=592';
import {partPose,rigidTransform} from '../../cad-face-sketch.mjs?v=350';
import {packRoomGlb} from '../../mark-designer/web/room-mesh-glb.mjs';
import {upholsteryCollection} from '../../mark-designer/web/fabric-catalog.mjs?v=524';
import {addBedroomRoom,bedroomRoomBounds,loadBedroomRoomMaps} from './bedroom-room.mjs?v=595';
import {adaptiveFloorMap,smartRoomAppearance,smartRoomLightProfile} from './bedroom-smart-room.mjs?v=595';
import {sculptMesh} from './sofa-sculpt.mjs?v=610';

import {addFittingNodes,assemblyOrigin} from './sofa-fit-glb.mjs?v=610';

const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
const pillow=id=>/(?:throw|decorative-pillow)-/.test(id);
const metal=p=>p.finish==='brushed-aluminium';
const upholstered=p=>!metal(p)&&(p.finish==='foam'||pillow(p.id)||p.id.includes('-skin-')||/(?:SofaArm|sofaFrameRails|seatDeck|back|base|back-shell)(?:-\d+)?$/.test(p.id));
const wood=p=>['oak','turkish-walnut','american-walnut'].includes(p.finish);
const isColor=s=>/^#[0-9a-f]{6}$/i.test(s);
const linear=hex=>[1,3,5].map(i=>{
  const s=parseInt(hex.slice(i,i+2),16)/255;
  return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
});
const aliases={soft:'rough_linen',woven:'caban',boucle:'wool_boucle',velvet:'velour_velvet',leather:'leather_white'};
const fabricFor=id=>upholsteryCollection.find(f=>f.id===(aliases[id]||id))??upholsteryCollection[1];
const textureRoot=new URL('../../mark-designer/web/fabric-library/',import.meta.url);
const woodRoot=new URL('../../assets/cad-materials/wardrobe/',import.meta.url);
const environment=new URL('../../mark-designer/web/showroom-materials/studio_small_09_1k.hdr',import.meta.url).href;

function describe(parts,opts){
  const room=opts.room!==false,explode=clamp(Number(opts.explode)||0,0,1);
  const raw=!!opts.raw||!!explode,colors=new Map(),metals=new Map(),fabric=fabricFor(opts.fabric);
  const color=isColor(opts.color)?opts.color:parts.find(p=>upholstered(p)&&!pillow(p.id)&&isColor(p.faceColors?.top))?.faceColors.top??'#c7a78d';
  const frame=raw&&!explode&&opts.frameOnly!==false&&!opts.fittings?.instances?.length?parts.filter(p=>p.finish!=='foam'&&(p.finish!=='webbing'||p.id.includes('-core-band-'))&&
    (p.id.includes('-core-')||!/SofaArm|seatDeck|decorative-pillow|throw-|-skin-|(?:^|-)back-\d+$/.test(p.id))):[];
  // Hide the inner construction only when the matching continuous cover is
  // fitted. A single frame part in the workshop remains visible on its own.
  const shells=new Set(parts.filter(p=>p.id.includes('-skin-seat')).map(p=>p.id.split('-skin-')[0]));
  const visible=raw||!shells.size?parts:parts.filter(p=>!p.id.includes('-core-')||!shells.has(p.id.split('-core-')[0]));
  const backed=raw&&!explode&&opts.frameOnly!==false&&opts.fittings?.instances?.length?
    visible.filter(p=>p.finish!=='foam'&&(p.finish!=='webbing'||p.id.includes('-core-band-'))&&!p.id.includes('-skin-')):visible;
  const display=(frame.length?frame:backed).map(p=>{
    if(metal(p)&&isColor(p.faceColors?.top)){
      metals.set(p.id,p.faceColors.top);
      return {...p,faceColors:undefined};
    }
    if(raw||!upholstered(p))return p;
    const tint=p.faceColors?.top??(pillow(p.id)?opts.pillowColor:null);
    colors.set(p.id,isColor(tint)?tint:color);
    // Paint belongs to the removable cover. Keep CAD data immutable, including foam layers.
    return {...p,faceColors:undefined,foamLayers:undefined,finish:'foam',finishColor:undefined};
  });
  const fittings=opts.fittings?.instances?.length?opts.fittings:null;
  const seeThrough=!!opts.seeThrough;
  const geometry=JSON.stringify([room,explode,raw,display,fittings?.instances,fittings?.hidden,seeThrough]);
  const key=geometry+':'+(room&&adaptiveFloorMap(color))+':'+(raw?'':fabric.id);
  return {display,colors,metals,color,room,fabric,explode,geometry,key,fittings,seeThrough,modelId:opts.modelId,night:room&&!!opts.night};
}

// Visual envelope of the fluted, tapered SUİT body. The attachment face is
// separate CAD geometry so the pattern survives a change of leg height.
function flutedLeg(p){
  const positions=[],normals=[],indices=[],uv=[];
  const n=112,h=p.thickness,shift=(p.id.includes('-suit-l-')?-1:1)*(h+8.5)*.28;
  for(const t of [0,.16,.18,.97,1]){
    const row=positions.length/3;
    for(let j=0;j<=n;j++){
      const a=j*Math.PI*2/n,c=Math.cos(a),s=Math.sin(a);
      const f=t<.18?0:.65,dr=-28*f*Math.sin(28*a);
      const r=16+19*t+f*(Math.cos(28*a)-1);
      const x=c+dr/r*s,y=s-dr/r*c,z=(shift*x-19)/h;
      const l=Math.hypot(x,y,z);
      positions.push(35+shift*(1-t)+r*c,35+r*s,t*h);
      normals.push(x/l,y/l,z/l);uv.push(j/n,t);
      if(row&&j){
        const k=row+j;
        indices.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k);
      }
    }
  }
  for(const t of [0,1]){
    const start=positions.length/3;
    for(let i=0;i<n;i++){
      const k=(t*4*(n+1)+i)*3;
      positions.push(...positions.slice(k,k+3));normals.push(0,0,t?1:-1);uv.push(0,0);
      if(i>=2)indices.push(start,start+i-(t?1:0),start+i-(t?0:1));
    }
  }
  return {positions,normals,indices,uv};
}

// The accessory cushion has gathered seams, a soft centre and pinched corners.
// The ripple is deterministic so repeated colour edits keep the folds in place.
function loft(u,v){
  const a=Math.cos(23*u+3*v+Math.sin(12*u))*Math.exp(-9*(1-Math.abs(v)))*(1-Math.sin(7*u));
  const b=Math.sin(29*v+4*u+1.2*Math.sin(8*v+u))*Math.exp(-9*(1-Math.abs(u)))*(1+Math.sin(9*v-u));
  return Math.min(1,Math.sqrt(Math.max(0,(1-.96*u*u)*(1-.96*v*v)))*(1+.095*(a+b)-.045*Math.cos(3*u+4*v)));
}

// Upholstery is a preview skin constrained to the original part envelope. The
// exploded view uses the unmodified CAD mesh. Curved seats follow the two
// sampled boundaries of the actual arc instead of using flat bounding boxes.
function cover(model,append,primitive,p,fabric){
  const curved=p.type==='outline'&&/-(?:seat-foam|back-foam)-|-(?:base|back-shell)$/.test(p.id);
  const trim=/sofaFrameRails|seatDeck|(?:^|-)back-\d+$/.test(p.id);
  const throwPad=pillow(p.id);
  const loose=p.id.match(/^unit-\d+-throw-(\d+)$/);
  const lean=loose?(Number(loose[1])%2?1:-1)*(Number(loose[1])<2?.10:.15):0;
  const transform=rigidTransform(partPose(p));
  const source=model.accessors[primitive.attributes.POSITION];
  const centre=source.min.map((x,i)=>(x+source.max[i])/2);
  const vector=v=>{
    const [x,y,z]=transform.vector(v);
    return [x,z,-y];
  };
  const half=curved?p.points.length/2:0;
  const width=curved?p.points[half-1][0]-p.points[0][0]:p.width;
  const depth=curved?p.points.at(-1)[1]-p.points[0][1]:p.height;
  if(!(width>0&&depth>0&&p.thickness>0)||p.type==='outline'&&!curved)return;
  const dims=[width,depth,p.thickness].map(d=>d/2);
  const r=Math.min(...dims.map(d=>d*.86),trim?5:throwPad?8:curved?26:Math.max(3,p.radius??24));
  const coords=(d,i)=>{
    const edge=[0,.12,.32,.55,.79,1].map(s=>-d+r*s);
    const count=throwPad&&i!==2?28:Math.max(4,Math.min(34,Math.ceil((d-r)/36)));
    const middle=Array.from({length:count-1},(_,i)=>(d-r)*(2*(i+1)/count-1));
    return [...edge,...middle,...edge.slice().reverse().map(x=>-x)];
  };
  const grid=dims.map(coords);
  // A narrow welt around the boxing is part of the cushion surface. Model
  // the recessed stitch line at physical scale, keeping the outer size fixed.
  const seam=!trim&&/Pad|throw|decorative-pillow|seat-foam/.test(p.id)&&dims[2]-r>8;
  const offsetZ=throwPad?0:dims[2]-r-4;
  if(seam){
    const ridge=[-4,-1.8,0,1.8,4].map(q=>q+offsetZ);
    const outside=grid[2].filter(q=>Math.abs(Math.abs(q)-offsetZ)>5);
    grid[2]=[...new Set([...outside,...ridge,...ridge.map(q=>-q)])].sort((a,b)=>a-b);
  }
  const positions=[],normals=[],uv=[],colors=[],indices=[];
  const arc=curved?p.points.slice(0,half).map(([,y],i)=>[y,p.points.at(-1-i)[1]]):null;
  // Work relative to the original world bounding-box midpoint so the preview
  // remains aligned for translated and rotated units in a seating suite.
  const origin=[0,0,0];
  if(curved){
    const outline=p.points.map(([x,y])=>vector([x,y,dims[2]]));
    for(let i=0;i<3;i++){
      const a=outline.map(v=>v[i]);
      origin[i]=(Math.min(...a)+Math.max(...a))/2;
    }
  }
  const tile=[fabric.width*1000,fabric.height*1000];
  for(let axis=0;axis<3;axis++)for(const side of [-1,1]){
    const a=(axis+1)%3,b=(axis+2)%3,cols=grid[a].length,base=positions.length/3;
    for(const [row,v] of grid[b].entries())for(const [col,u] of grid[a].entries()){
      const box=[0,0,0];box[axis]=side*dims[axis];box[a]=u;box[b]=v;
      const core=box.map((q,i)=>clamp(q,-dims[i]+r,dims[i]-r)),offset=box.map((q,i)=>q-core[i]);
      const len=Math.hypot(...offset),n=offset.map(q=>q/len);
      const point=core.map((q,i)=>q+n[i]*r);
      // Crown the broad seat surfaces. A soft roll and seam shade where
      // adjacent cushions meet keep even a single-colour suite readable.
      const x=point[0]/dims[0],y=point[1]/dims[1],z=point[2]/dims[2];
      const crown=trim||throwPad?0:curved?.09:.18;
      const falloff=1-(1-x*x)*(1-y*y);
      const welt=seam?Math.abs(Math.abs(point[2])-offsetZ):Infinity;
      if(welt<4){
        const groove=.19*Math.cos(welt*Math.PI/8)**2;
        point[0]-=n[0]*groove;point[1]-=n[1]*groove;
        n[2]-=.058*Math.sign(point[2])*Math.sign(Math.abs(point[2])-offsetZ)*Math.sin(welt*Math.PI/4);
      }
      point[2]*=1-crown*falloff;
      n[0]+=n[2]*2*crown*x*(1-y*y)*z*dims[2]/dims[0];
      n[1]+=n[2]*2*crown*y*(1-x*x)*z*dims[2]/dims[1];
      if(throwPad){
        point[0]*=.90+.10*y*y;point[1]*=.91+.09*x*x;
        const h=.005;
        n[0]-=n[2]*point[2]*(loft(x+h,y)-loft(x-h,y))/(2*h*dims[0]);
        n[1]-=n[2]*point[2]*(loft(x,y+h)-loft(x,y-h))/(2*h*dims[1]);
        point[2]*=loft(x,y);
        if(lean){
          // Slouch against the back with a compressed toe. Keep the CAD blank
          // unskewed for cut lists, and transform normals by the inverse transpose.
          point[0]+=lean*point[1];
          point[2]-=.155*point[1];
          n[1]+=.155*n[2]-lean*n[0];
        }
      }
      if(curved){
        const t=(x+1)*.5*(half-1),i=clamp(Math.floor(t),0,half-2),s=t-i;
        const h=j=>arc[j][0]+(y+1)*.5*(arc[j][1]-arc[j][0]);
        point[0]+=dims[0]+p.points[0][0];point[1]=h(i)*(1-s)+h(i+1)*s;point[2]+=dims[2];
        n[0]-=n[1]*(h(i+1)-h(i))*(half-1)/width;
      }
      const mag=Math.hypot(...n);
      for(const [i,q] of vector(point).entries())positions.push(centre[i]+(q-origin[i])/1000);
      for(const q of vector(n))normals.push(q/mag);
      uv.push(u/tile[0],v/tile[1]);
      const shade=trim?.88:clamp(1-.27*falloff**4-.17*(1-z)*.5-.105*Math.exp(-((welt/2.1)**2)),.32,1);
      colors.push(shade,shade,shade);
      if(row&&col){
        const k=base+row*cols+col;
        if(side>0)indices.push(k-cols-1,k-cols,k,k-cols-1,k,k-1);
        else indices.push(k-cols-1,k,k-cols,k-cols-1,k-1,k);
      }
    }
  }
  setMesh(model,append,primitive,{positions,normals,uv,colors,indices});
}

function setMesh(model,append,primitive,{positions,normals,uv,colors,indices}){
  function attribute(array,stride,position=false){
    const data=stride===1?(positions.length/3>=65535?new Uint32Array(array):new Uint16Array(array)):new Float32Array(array);
    const entry={bufferView:append(data,stride===1?34963:34962),componentType:stride===1?(data.BYTES_PER_ELEMENT===4?5125:5123):5126,
      count:data.length/stride,type:stride===1?'SCALAR':'VEC'+stride};
    if(position){
      entry.min=[Infinity,Infinity,Infinity];entry.max=[-Infinity,-Infinity,-Infinity];
      data.forEach((v,i)=>{const k=i%3;entry.min[k]=Math.min(entry.min[k],v);entry.max[k]=Math.max(entry.max[k],v);});
    }
    return model.accessors.push(entry)-1;
  }
  primitive.attributes={POSITION:attribute(positions,3,true),NORMAL:attribute(normals,3),
    TEXCOORD_0:attribute(uv,2),COLOR_0:attribute(colors,3)};
  primitive.indices=attribute(indices,1);
}

// Align the shared profile with the CAD exporter, including its global
// recentering and any offset used for the exploded assembly.
function fitSculpt(model,append,primitive,p,fabric,skin,seat){
  const transform=rigidTransform(partPose(p));
  const vector=(x,y,z)=>{
    const q=transform.vector([x,y,z]);
    return [q[0],q[2],-q[1]];
  };
  const source=model.accessors[primitive.attributes.POSITION];
  const points=p.points??[[0,0],[p.diameter,p.diameter]];
  const vertices=points.flatMap(([x,y])=>[vector(x,y,0),vector(x,y,p.thickness)]);
  const offset=source.min.map((q,i)=>{
    const values=vertices.map(v=>v[i]);
    return (q+source.max[i])*.5-(Math.min(...values)+Math.max(...values))/2000;
  });
  const {positions,normals,uv}=skin,colors=[];
  const seam=seat?partPose(seat).origin[2]+seat.thickness-partPose(p).origin[2]:0;
  const half=points.length/2;
  for(let i=0;i<positions.length;i+=3){
    const point=vector(positions[i],positions[i+1],positions[i+2]);
    const normal=vector(normals[i],normals[i+1],normals[i+2]);
    let shade=metal(p)?1:.76+.24*Math.min(1,2*positions[i+2]/p.thickness);
    // Local ambient contact at the join between the cushion and the roll.
    // Keep the open gap under the raised arm of the armchair unshaded.
    if(seat===p&&normals[i+2]>0){
      const x=positions[i],end=p.points[half-1][0];
      const t=clamp((x-p.points[0][0])/(end-p.points[0][0])*(half-1),0,half-1);
      const k=Math.min(half-2,Math.floor(t));
      const rear=p.points.at(-1-k)[1]*(1-(t-k))+p.points.at(-2-k)[1]*(t-k);
      const gap=Math.max(0,Math.min(rear-positions[i+1],x-p.points[0][0],end-x));
      shade*=1-.42*normals[i+2]*Math.exp(-gap/70);
    }else if(seam>0&&!metal(p)){
      shade*=1-.28*Math.exp(-Math.abs(positions[i+2]-seam)/65);
    }
    colors.push(shade,shade,shade);
    for(let k=0;k<3;k++){
      positions[i+k]=point[k]/1000+offset[k];
      normals[i+k]=normal[k];
    }
  }
  for(let i=0;i<uv.length;i+=2){
    uv[i]/=fabric.width;uv[i+1]/=fabric.height;
  }
  setMesh(model,append,primitive,{...skin,colors});
}

export function buildSofaScene(core,parts,options={},maps={}){
  return assemble(core,describe(parts,options),maps);
}
function assemble(core,{display,room,color,fabric,colors,metals,explode,night,fittings,seeThrough},maps){
  const bytes=makeCadAssemblyGlb(display.map(p=>p.id.includes('-skin-')?{...p,faceColors:undefined}:p),core);
  const jsonSize=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
  const model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jsonSize)));
  // Looking towards the back of the sofa from -Z projects CAD +X to the
  // left. Reflect the product, keeping the room, 2D plan and gallery aligned.
  model.nodes[0].scale[0]=-1;
  const bin=bytes.subarray(28+jsonSize),chunks=[{offset:0,bytes:bin}];
  let size=bin.length;
  model.images=[];model.textures=[];model.samplers=[{wrapS:10497,wrapT:10497,magFilter:9729,minFilter:9987}];
  function append(data,target){
    const bytes=new Uint8Array(data.buffer,data.byteOffset,data.byteLength);
    const view=model.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,...(target?{target}:{})})-1;
    chunks.push({offset:size,bytes});size+=Math.ceil(bytes.length/4)*4;
    return view;
  }
  function appendMap(bytes){
    const source=model.images.push({bufferView:append(bytes),mimeType:'image/jpeg'})-1;
    return model.textures.push({source,sampler:0})-1;
  }
  const textures=new Map(),ids=[],surfaces=[],footprints=new Map();
  const pieces=display.flatMap(p=>Array(1+(p.foamLayers?.length??0)).fill(p));
  const bounds=bedroomRoomBounds(model,[],'adaptive');
  for(const [i,mesh] of model.meshes.entries()){
    const p=pieces[i],cloth=colors.has(p.id);
    ids.push(p.id);mesh.name=p.id;
    if(explode){
      const a=model.accessors[mesh.primitives[0].attributes.POSITION];
      const delta=a.min.map((min,k)=>(min+a.max[k])*.5*explode*(k===1?.87:.38));
      const visited=new Set();
      for(const {attributes} of mesh.primitives){
        if(visited.has(attributes.POSITION))continue;
        visited.add(attributes.POSITION);
        const attr=model.accessors[attributes.POSITION],view=model.bufferViews[attr.bufferView];
        const xyz=new Float32Array(bin.buffer,bin.byteOffset+view.byteOffset+(attr.byteOffset||0),attr.count*3);
        for(let j=0;j<xyz.length;j++)xyz[j]+=delta[j%3];
        for(let j=0;j<3;j++){attr.min[j]=Math.fround(attr.min[j]+delta[j]);attr.max[j]=Math.fround(attr.max[j]+delta[j]);}
      }
    }
    // Base the baked contact shadow on the individual seats. A single
    // bounding rectangle would darken the empty aisle of facing sets.
    const unit=p.furnitureUnit?.id??'main';
    if(!footprints.has(unit))footprints.set(unit,{minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity});
    const footprint=footprints.get(unit),position=model.accessors[mesh.primitives[0].attributes.POSITION];
    footprint.minX=Math.min(footprint.minX,-position.max[0]);footprint.maxX=Math.max(footprint.maxX,-position.min[0]);
    footprint.minZ=Math.min(footprint.minZ,-position.max[2]);footprint.maxZ=Math.max(footprint.maxZ,-position.min[2]);
    const fluted=p.id.includes('-hardware-emaks-suit-')&&p.type==='circle';
    const skin=fluted?flutedLeg(p):sculptMesh(p);
    if(skin){
      const seat=!explode&&display.find(q=>q.id.includes('-skin-seat')&&q.furnitureUnit?.id===p.furnitureUnit?.id);
      fitSculpt(model,append,mesh.primitives[0],p,fabric,skin,seat);
    }
    else if(cloth)cover(model,append,mesh.primitives[0],p,fabric);
    for(const primitive of mesh.primitives){
      const m=model.materials[primitive.material],pbr=m.pbrMetallicRoughness;
      if(!pbr)continue;
      const key=cloth?fabric.id:wood(p)?p.finish:null;
      if(cloth)pbr.baseColorFactor=[...linear(colors.get(p.id)),1];
      if(metal(p)){
        if(metals.has(p.id))pbr.baseColorFactor=[...linear(metals.get(p.id)),1];
        const polymer=fluted||p.id.includes('-hardware-emaks-glide-')||
          (p.id.includes('-hardware-emaks-plate-')&&p.type==='circle');
        pbr.metallicFactor=polymer?.04:.92;pbr.roughnessFactor=polymer?.52:.29;
      }
      if(key&&maps[key]&&primitive.attributes.TEXCOORD_0!=null){
        if(!textures.has(key))textures.set(key,maps[key].map(appendMap));
        const [albedo,normal,orm]=textures.get(key);
        pbr.baseColorTexture={index:albedo};
        pbr.metallicRoughnessTexture={index:orm};pbr.roughnessFactor=1;
        // Keep the boucle loops visible close up without deep pinpoints in a whole suite.
        const boucle=cloth&&fabric.id==='wool_boucle';
        m.normalTexture={index:normal,scale:boucle?.32:cloth?.68:.42};
        m.occlusionTexture={index:orm,strength:boucle?.24:.52};
        if(!cloth)pbr.baseColorFactor=p.finish==='turkish-walnut'?[.78,.49,.29,1]:[1,1,1,1];
      }
      const ghost=seeThrough&&!p.id.includes('hardware-DR76-')&&!p.id.includes('hardware-emaks-');
      if(ghost){m.alphaMode='BLEND';pbr.baseColorFactor[3]=.22;}
      surfaces[primitive.material]={id:p.id,color:pbr.baseColorFactor.slice(0,3),alpha:ghost?.22:1};
    }
  }
  const fitted=explode?bedroomRoomBounds(model,[],'adaptive'):bounds;
  if(fittings){
    const origin=assemblyOrigin(core,display);
    const root=model.nodes[0],hide=new Set(fittings.hidden);
    root.children=root.children.filter(k=>!hide.has(ids[model.nodes[k].mesh]));
    const placed=fittings.instances.map(p=>explode?{...p,at:p.at.map((v,k)=>v+(v-origin[k]-(k===1?bounds.cabinet.height*500:0))*(k===1?.87:.38)*explode)}:p);
    addFittingNodes(model,append,placed,origin,ids,surfaces);
  }
  // Locate small fittings in rendered coordinates, including the reflected CAD axes.
  const targets={};
  for(const child of model.nodes[0].children){
    const node=model.nodes[child],key=ids[node.mesh];
    const center=key?.match(/^unit-(\d+)-hardware-DR76-sleeve/);
    if(key?.includes('-hardware-emaks-plate-')){
      const a=model.accessors[model.meshes[node.mesh].primitives[0].attributes.POSITION];
      targets[key]={at:a.min.map((v,k)=>(v+a.max[k])*.5*model.nodes[0].scale[k]),size:.08,plate:true};
    }else if(center){
      const mesh=model.meshes[node.mesh],a=model.accessors[mesh.primitives[0].attributes.POSITION];
      targets['fit-'+center[1]+'-363']??={at:a.min.map((v,k)=>(v+a.max[k])*.5*model.nodes[0].scale[k]),size:.2};
    }else if(key?.startsWith('fit-')){
      targets[key]??={at:node.translation.map((v,k)=>v*model.nodes[0].scale[k]),size:Math.max(...node.scale)};
    }
  }
  fitted.footprints=[...footprints.values()];
  fitted.back+=.14;
  addBedroomRoom(model,append,appendMap,fitted,maps.room??{},room?'adaptive':'studio',
    {interactive:true,finish:color,period:night?'night':'day'});
  return {glb:packRoomGlb(model,chunks,size),bounds:fitted,ids,surfaces,targets};
}

// The same entry point runs as a dedicated geometry worker. Keep only one
// active build and the latest edit. The main thread still owns the viewer,
// texture pool, camera and tap targets. Fall back for WebViews without workers.
if(typeof DedicatedWorkerGlobalScope!=='undefined'&&globalThis instanceof DedicatedWorkerGlobalScope){
  globalThis.onmessage=async({data:{description,maps}})=>{
    try{
      await import('../../cad-core.js?v=610');
      const scene=assemble(globalThis.WFCadCore,description,maps);
      globalThis.postMessage(scene,[scene.glb.buffer]);
    }catch{globalThis.postMessage(null);}
  };
}

function sceneBuilder(){
  let worker,active,queued;
  function end(){
    worker?.terminate();worker=null;
    active?.resolve(null);queued?.resolve(null);active=queued=null;
  }
  function start(job){
    active=job;
    try{worker.postMessage(job.payload);}catch{end();}
  }
  try{
    worker=new Worker(import.meta.url,{type:'module'});
    worker.onerror=worker.onmessageerror=end;
    worker.onmessage=({data})=>{
      if(!data){end();return;}
      active.resolve(data);active=null;
      if(queued){start(queued);queued=null;}
    };
  }catch{end();}
  return {end,build(description,maps){
    if(!worker)return null;
    return new Promise(resolve=>{
      const job={resolve,payload:{description,maps}};
      if(!active)start(job);
      else{queued?.resolve(null);queued=job;}
    });
  }};
}

async function loadMaps(data,cache,signal){
  const maps={};
  function fetchImage(url){
    if(!cache.has(url.href)){
      cache.set(url.href,fetch(url,{signal,mode:'same-origin',redirect:'error'}).then(async r=>{
        if(!r.ok)throw Error('SOFA_TEXTURE');
        return new Uint8Array(await r.arrayBuffer());
      }).catch(e=>{cache.delete(url.href);throw e;}));
    }
    return cache.get(url.href);
  }
  const keys=new Set(data.display.filter(wood).map(p=>p.finish));
  if(data.colors.size)keys.add(data.fabric.id);
  const jobs=[...keys].map(async id=>{
    const fabric=id===data.fabric.id;
    const suffixes=fabric?['-dye','-normal','-arm']:['','-normal','-orm'];
    maps[id]=await Promise.all(suffixes.map(s=>fetchImage(new URL(id+s+'.jpg',fabric?textureRoot:woodRoot))));
  });
  if(data.room)jobs.push(loadBedroomRoomMaps(signal,'adaptive',cache,data.color).then(m=>{maps.room=m;}));
  // Missing optional scans still permit a colour-correct offline model.
  await Promise.allSettled(jobs);
  return maps;
}

const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const rad=Math.PI/180;
// Same front-facing viewpoints as the ray-traced gallery, with elevation
// limited by the real room ceiling for large multi-unit suites.
const cameraAngles=new Map(Object.entries({
  pera:[14,12],venezia:[-24,19],bodrum:[29,14],capri:[-28,18],sedir:[24,27],riviera:[8,25],elegant:[-8,24],
  lounge:[32,15],love:[-26,15],city:[24,14],grand:[-22,18],low:[29,18],curved:[17,22],
  left:[27,28],right:[-27,28],trio:[10,22],u:[12,26],duo:[103,31],facing:[108,32]
}));
const alt={ar:'كنبة ثلاثية الأبعاد. اسحب للدوران واستخدم إصبعين للتقريب والتحريك.',en:'3D sofa. Drag to orbit, use two fingers to pan and zoom.',
  tr:'3B koltuk. Döndürmek için sürükleyin, iki parmakla kaydırın ve yakınlaştırın.',
  fr:'Canapé 3D. Glissez pour tourner, utilisez deux doigts pour déplacer et zoomer.',
  ru:'Диван 3D. Вращайте одним пальцем, перемещайте и масштабируйте двумя.'};

function cameraState(item){
  const {viewer,fit}=item,{theta,phi,radius}=viewer.getCameraOrbit(),{x,y,z}=viewer.getCameraTarget();
  return {theta,phi,radius:radius/fit,target:[x,y-item.bounds.cabinet.height*.5,z],zoom:viewer.getFieldOfView()/item.fov};
}
function position(item,previous){
  const {viewer:v,bounds:b}=item,c=b.cabinet;
  const rect=v.getBoundingClientRect();
  const aspect=Math.max(.25,rect.width/Math.max(1,rect.height));
  const w=c.maxX-c.minX,d=c.maxZ-c.minZ,h=c.height;
  // Ignore the architectural shell in the fit. Preserve orbit, pan and relative
  // zoom through a rebuild, even when a new set of seats changes the footprint.
  const [yaw,elevation]=cameraAngles.get(item.data.modelId)??[20,21];
  const phi=Math.max((90-elevation)*rad,Math.acos(clamp((b.height-h*.5-.32)/b.radius,0,.8)));
  const theta=(180+yaw)*rad,st=Math.abs(Math.sin(theta)),ct=Math.abs(Math.cos(theta));
  let span=Math.max((w*ct+d*st)*1.19/aspect,(h*Math.sin(phi)+(w*st+d*ct)*Math.cos(phi))*1.37);
  const radius=Math.min(b.radius*1.02,Math.max(1.8,span*.5/Math.tan(16*rad)+d*.38+w*.12));
  // Near corners of deep sets can project much wider than their plan.
  // Test the occupied footprints rather than the empty room between units.
  for(const fp of b.footprints)for(const x of [fp.minX,fp.maxX])for(const z of [fp.minZ,fp.maxZ]){
    const along=x*Math.sin(theta)+z*Math.cos(theta);
    const across=x*Math.cos(theta)-z*Math.sin(theta);
    for(const y of [-h*.5,h*.5]){
      const distance=radius-along*Math.sin(phi)-y*Math.cos(phi);
      const vertical=y*Math.sin(phi)-along*Math.cos(phi);
      span=Math.max(span,2*radius*Math.max(Math.abs(across)/aspect,Math.abs(vertical))/(.85*Math.max(.1,distance)));
    }
  }
  item.fit=radius;
  const base=2*Math.atan(span*.5/radius/Math.max(1,v.getIdealAspect()/aspect))/rad;
  v.minFieldOfView=Math.min(5,base*.35)+'deg';v.maxFieldOfView='95deg';
  v.minCameraOrbit='auto 12deg 0.12m';v.maxCameraOrbit='auto '+(previous?.phi>Math.PI/2?104:90)+'deg '+(b.radius*1.16)+'m';
  // model-viewer returns the adjusted angle from getFieldOfView(), whereas
  // its setter accepts the unadjusted angle. Keep the two conventions apart.
  const fov=2*Math.atan(span*.5/radius)/rad;
  v.fieldOfView=(2*Math.atan(Math.tan(fov*(previous?.zoom??1)*rad/2)/Math.max(1,v.getIdealAspect()/aspect))/rad)+'deg';
  item.fov=fov;
  item.view=previous??{theta,phi,radius:1,target:[0,0,0],zoom:1};
  v.cameraTarget=(previous?.target??[0,0,0]).map((n,i)=>(n+(i===1?h*.5:0))+'m').join(' ');
  v.cameraOrbit=(previous?.theta??theta)+'rad '+(previous?.phi??phi)+'rad '+radius*(previous?.radius??1)+'m';
}

// Recolour and highlight the original materials in place. No GLB recompile,
// camera reset or image fetch is required when changing a colour or period.
function paint(item,data,selected,immediate=false){
  const {viewer:v,bounds,ids,surfaces}=item;
  const active=ids.some(id=>selected.has(id));
  const room=data.room?smartRoomAppearance(data.color,data.night?'night':'day',bounds):{};
  const changes=[];
  for(const [i,material] of v.model.materials.entries()){
    const surface=surfaces[i],coating=room[material.name];
    if(!surface&&!coating)continue;
    const pbr=material.pbrMetallicRoughness;
    const lit=surface&&selected.has(surface.id),dim=surface&&active&&!lit;
    const tint=surface&&(data.colors.get(surface.id)??data.metals.get(surface.id));
    const base=coating?.color??(tint?linear(tint):surface.color);
    const target=[...base.map(x=>x*(dim?.45:1)),surface?.alpha??1,...(coating?.glow??(lit?[.025,.14,.17]:[0,0,0]))];
    const start=[...pbr.baseColorFactor,...material.emissiveFactor];
    if(start.some((x,k)=>Math.abs(x-target[k])>.0001))changes.push({material,start,target});
  }
  const profile=smartRoomLightProfile(data.color);
  const exposure=data.night?profile.nightExposure*.88:profile.dayExposure;
  const startExposure=v.exposure;
  v.dataset.roomTime=data.night?'night':'day';
  v.shadowIntensity=data.night?profile.nightShadow:profile.dayShadow;
  cancelAnimationFrame(item.animation);
  const startTime=performance.now(),duration=immediate||reduced()||!changes.length?0:180;
  function draw(time){
    const t=duration?clamp((time-startTime)/duration,0,1):1;
    const mix=t*t*(3-2*t);
    for(const {material,start,target} of changes){
      const values=target.map((x,i)=>start[i]+(x-start[i])*mix);
      material.pbrMetallicRoughness.setBaseColorFactor(values.slice(0,4));
      material.setEmissiveFactor(values.slice(4));
    }
    v.exposure=startExposure+(exposure-startExposure)*mix;
    if(t<1)item.animation=requestAnimationFrame(draw);
  }
  draw(startTime);
}

function bindSelection(item,onSelect){
  const v=item.viewer,pointers=new Set();
  let tap;
  v.addEventListener('pointerdown',event=>{
    pointers.add(event.pointerId);
    tap=pointers.size===1&&event.button===0?{x:event.clientX,y:event.clientY}:null;
    item.dragging=true;
  },true);
  v.addEventListener('pointermove',e=>{
    if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>7)tap=null;
  },true);
  function release(e){
    pointers.delete(e.pointerId);item.dragging=!!pointers.size;
    if(e.type==='pointerup'&&tap&&!item.dragging){
      const hit=v.surfaceFromPoint(e.clientX,e.clientY);
      onSelect(hit?item.ids[Number(hit.split(' ',1)[0])]??null:null);
    }
    tap=null;
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])v.addEventListener(type,release,true);
}

async function retarget(item,data,maps,isCurrent){
  const {viewer:v,materials,original,pool}=item;
  const floorKey=data.room&&adaptiveFloorMap(data.color);
  const floor=floorKey!==item.bounds.floorMaterial&&data.room;
  const fabric=data.colors.size&&item.data.fabric.id!==data.fabric.id;
  const needed=Number(floor&&!pool.has(floorKey))+Number(fabric&&!pool.has(data.fabric.id));
  // When enough distinct scans have accumulated, retire the viewer as a
  // unit. Hold a bounded number of textures on the phone GPU at a time.
  if(pool.size+needed>5||!v.createTexture)return false;
  const flooring=materials.find(m=>m.name==='Mark room / Honed marble');
  const joints=materials.find(m=>m.name==='Mark room / Stone joints');
  if(floor&&(!flooring||!joints||!maps.room?.floor)||fabric&&!maps[data.fabric.id])return false;
  function triplet(key,bytes,u,vScale){
    if(!pool.has(key))pool.set(key,Promise.all(bytes.map(async pixels=>{
      const url=URL.createObjectURL(new Blob([pixels],{type:'image/jpeg'}));
      try{
        const texture=await v.createTexture(url,'image/jpeg');
        texture.sampler.setWrapS(10497);texture.sampler.setWrapT(10497);
        texture.sampler.setScale({u,v:vScale});
        return texture;
      }finally{URL.revokeObjectURL(url);}
    })).catch(error=>{pool.delete(key);throw error;}));
    return pool.get(key);
  }
  const repeat=key=>key==='marble'?2.00208:1.8;
  const scale=repeat(original.floor)/repeat(floorKey);
  const [textile,surface]=await Promise.all([
    fabric&&triplet(data.fabric.id,maps[data.fabric.id],original.fabric.width/data.fabric.width,original.fabric.height/data.fabric.height),
    floor&&triplet(floorKey,maps.room.floor,scale,scale)
  ]);
  if(!isCurrent())return false;
  function apply(m,[albedo,normal,orm]){
    m.pbrMetallicRoughness.baseColorTexture.setTexture(albedo);
    m.pbrMetallicRoughness.metallicRoughnessTexture.setTexture(orm);
    m.normalTexture.setTexture(normal);m.occlusionTexture.setTexture(orm);
  }
  if(textile)for(const [i,m] of materials.entries()){
    if(data.colors.has(item.surfaces[i]?.id))apply(m,textile);
  }
  if(surface){
    apply(flooring,surface);item.bounds.floorMaterial=floorKey;
    joints.pbrMetallicRoughness.setBaseColorFactor([.19,.16,.13,floorKey==='marble'?1:0]);
    flooring.pbrMetallicRoughness.setRoughnessFactor(floorKey==='marble'?.86:.82);
  }
  return true;
}

export function mountSofaLive({host,core=globalThis.WFCadCore,lang='ar',onSelect=()=>{},onStatus=()=>{}}){
  const cache=new Map(),resources=new AbortController(),builder=sceneBuilder();
  let current=null,waiting=null,selected=new Set(),closed=false,snapshot=false,recording;
  function dispose(item){
    if(!item)return;
    cancelAnimationFrame(item.animation);
    item.viewer.remove();item.viewer.removeAttribute('src');
    URL.revokeObjectURL(item.url);
  }
  function stopWaiting(){
    if(!waiting)return;
    const job=waiting;waiting=null;
    clearTimeout(job.timer);dispose(job.item);job.resolve(false);
  }
  function select(ids=[]){
    selected=new Set(ids??[]);
    if(current&&!snapshot)paint(current,current.data,selected);
  }
  function failed(job){
    if(waiting!==job)return;
    stopWaiting();onStatus('error');
  }
  async function build(job){
    try{
      const [,maps]=await Promise.all([
        import('../../mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js'),
        loadMaps(job.data,cache,resources.signal)
      ]);
      if(waiting!==job)return;
      if(current?.data.geometry===job.data.geometry){
        let done=false;
        try{done=await retarget(current,job.data,maps,()=>waiting===job);}
        catch{/* Older scene-viewer builds can load the same scans in a complete GLB. */}
        if(waiting!==job)return;
        if(done){
          current.data=job.data;paint(current,current.data,selected);
          waiting=null;job.resolve(true);onStatus('ready');
          return;
        }
      }
      const built=await builder.build(job.data,maps);
      if(waiting!==job)return;
      const {glb,...scene}=built??assemble(core,job.data,maps);
      const viewer=host.ownerDocument.createElement('model-viewer');
      viewer.dataset.meshBuild=built?'worker':'local';
      viewer.dataset.sofaRenderer='';viewer.dataset.state='loading';
      viewer.dataset.fittings=(job.data.fittings?.instances??[]).map(p=>p.id).join(',');
      viewer.dataset.inspect=String(job.data.seeThrough);
      viewer.style.cssText='display:block;position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none;touch-action:none;--poster-color:transparent;--progress-bar-height:0px;';
      for(const [key,value] of Object.entries({'camera-controls':'','touch-action':'none','disable-tap':'','orbit-sensitivity':'.64',
        'interaction-prompt':'none',loading:'eager','tone-mapping':'aces','environment-image':environment,
        'camera-orbit':'160deg 70deg 4m','shadow-softness':'.86',alt:alt[lang]??alt.en}))viewer.setAttribute(key,value);
      viewer.interpolationDecay=reduced()?0:55;
      const item=job.item={...scene,viewer,data:job.data,url:URL.createObjectURL(new Blob([glb],{type:'model/gltf-binary'}))};
      viewer.addEventListener('render-scale',event=>{item.rendered=event.detail;});
      viewer.addEventListener('error',()=>failed(job),{once:true});
      viewer.addEventListener('load',async()=>{
        try{
          if(waiting!==job)return;
          while(waiting===job&&(current?.dragging||snapshot))await frame();
          if(waiting!==job)return;
          position(item,current?.view);
          // Changes to the sheet also change the adjusted field of view.
          // Only an actual gesture should feed that value back into the fit.
          viewer.addEventListener('camera-change',e=>{
            if(current===item&&e.detail?.source==='user-interaction'&&!snapshot)
              item.view=cameraState(item);
          });
          paint(item,job.data,selected,true);
          viewer.jumpCameraToGoal();
          await frame();await frame();
          if(waiting!==job)return;
          item.data=job.data;
          item.materials=viewer.model.materials;
          item.pool=new Map();
          item.original={fabric:item.data.fabric,floor:item.bounds.floorMaterial};
          paint(item,item.data,selected,true);
          bindSelection(item,id=>{select(id?[id]:[]);onSelect(id);});
          viewer.style.opacity='1';viewer.style.pointerEvents='auto';viewer.dataset.state='ready';
          dispose(current);current=item;waiting=null;
          job.resolve(true);onStatus('ready');
        }catch{failed(job);}
      },{once:true});
      host.append(viewer);viewer.src=item.url;
    }catch{failed(job);}
  }
  function update(parts,options={}){
    if(closed)return Promise.resolve(false);
    recording?.abort();
    if(options.selectedIds!==undefined)selected=new Set(options.selectedIds??[]);
    const data=describe(parts,options);
    if(waiting?.data.key===data.key){
      waiting.data=data;
      return waiting.promise;
    }
    stopWaiting();
    if(current?.data.key===data.key){
      current.data=data;
      if(!snapshot)paint(current,data,selected);
      onStatus('ready');
      return Promise.resolve(true);
    }
    const job=waiting={data};
    job.promise=new Promise(resolve=>{job.resolve=resolve;});
    if(!current)onStatus('loading');
    job.timer=setTimeout(()=>build(job),current?60:0);
    return job.promise;
  }
  async function photo({signal}={}){
    if(waiting)await waiting.promise;
    signal?.throwIfAborted();
    if(!current||closed||snapshot)throw Error('SOFA_NOT_READY');
    snapshot=true;
    const item=current,v=item.viewer,Viewer=v.constructor;
    const original=v.style.cssText,minimum=Viewer.minimumRenderScale??.5;
    try{
      // Request a native still even if the preceding interaction caused
      // adaptive downscaling. Grow the drawing buffer without changing the
      // on-screen composition or the field of view chosen by the customer.
      const longest=Math.max(v.clientWidth,v.clientHeight)*(globalThis.devicePixelRatio||1);
      const scale=clamp(1600/Math.max(1,longest),1,4);
      v.style.right=v.style.bottom='auto';
      v.style.width=v.style.height=scale*100+'%';
      v.style.transformOrigin='top left';v.style.transform='scale('+(1/scale)+')';
      v.style.pointerEvents='none';
      Viewer.minimumRenderScale=1;
      paint(item,item.data,new Set(),true);
      await frame();await frame();
      // WebKit can expose a correctly sized transparent buffer for a frame
      // after resize. Verify the decoded image before offering it for sharing.
      const probe=v.ownerDocument.createElement('canvas');
      probe.width=probe.height=10;
      const ctx=probe.getContext('2d',{willReadFrequently:true});
      for(let attempt=0;attempt<3;attempt++){
        await frame();
        resources.signal.throwIfAborted();signal?.throwIfAborted();
        const image=await v.toBlob({mimeType:'image/png',idealAspect:false});
        resources.signal.throwIfAborted();signal?.throwIfAborted();
        if(!ctx||!globalThis.createImageBitmap)return image;
        const sample=await createImageBitmap(image);
        try{
          ctx.drawImage(sample,0,0,10,10);
          if(ctx.getImageData(0,0,10,10).data.some((x,i)=>i%4===3&&x>190))return image;
        }finally{sample.close();}
      }
      throw Error('PHOTO_EMPTY');
    }finally{
      Viewer.minimumRenderScale=minimum;
      v.style.cssText=original;
      snapshot=false;
      if(!closed)paint(item,item.data,selected,true);
    }
  }
  async function video({signal,onProgress=()=>{}}={}){
    if(waiting)await waiting.promise;
    signal?.throwIfAborted();
    if(!current||closed||snapshot)throw Error('SOFA_NOT_READY');
    const item=current,v=item.viewer,doc=v.ownerDocument,win=doc.defaultView;
    if(!win.HTMLCanvasElement.prototype.captureStream||!win.MediaRecorder)throw Error('VIDEO_UNAVAILABLE');
    const probe=doc.createElement('video');
    const types=['video/webm;codecs=vp8','video/webm;codecs=vp9','video/mp4','video/webm']
      .filter(t=>win.MediaRecorder.isTypeSupported(t)&&probe.canPlayType(t));
    if(!types.length)throw Error('VIDEO_UNAVAILABLE');
    const source=()=>[...v.shadowRoot.querySelectorAll('canvas')].find(c=>c.width&&c.height&&c.clientWidth);
    const first=source();
    if(!first)throw Error('VIDEO_UNAVAILABLE');
    const width=first.width+(first.width%2),height=first.height+(first.height%2);
    const {theta,phi,radius}=v.getCameraOrbit(),rest=v.style.pointerEvents;
    const controller=recording=new AbortController(),abort=()=>controller.abort();
    const stop=controller.signal,timeout=setTimeout(()=>controller.abort(Error('VIDEO_TIMEOUT')),16000);
    const orbit=angle=>{v.cameraOrbit=angle+'rad '+phi+'rad '+radius+'m';v.jumpCameraToGoal();};
    // Some encoders return a nonempty WebM header without a single frame.
    // Let the browser decode the first frame before offering the file.
    async function validate(blob){
      stop.throwIfAborted();
      const url=URL.createObjectURL(blob);
      let timer,cancel;
      try{
        await new Promise((resolve,reject)=>{
          const fail=()=>reject(Error('VIDEO_EMPTY'));
          cancel=()=>reject(stop.reason);
          timer=setTimeout(fail,2200);
          probe.onloadeddata=()=>probe.videoWidth&&probe.videoHeight?resolve():fail();
          probe.onerror=fail;
          probe.preload='auto';probe.muted=true;probe.playsInline=true;
          probe.src=url;probe.load();
          stop.addEventListener('abort',cancel,{once:true});
        });
        return blob;
      }finally{
        clearTimeout(timer);
        stop.removeEventListener('abort',cancel);
        probe.onloadeddata=probe.onerror=null;
        probe.removeAttribute('src');probe.load();URL.revokeObjectURL(url);
      }
    }
    async function record(type,retry){
      const canvas=doc.createElement('canvas');
      canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d',{alpha:false});
      if(!ctx)throw Error('VIDEO_UNAVAILABLE');
      const stream=canvas.captureStream(24),chunks=[];
      let recorder,animation,cancel;
      try{
        const track=stream.getVideoTracks()[0];
        recorder=new win.MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:6500000});
        return await new Promise((resolve,reject)=>{
          recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
          recorder.onerror=()=>reject(Error('VIDEO_RECORD'));
          // A cold WebM encoder can also stall mid-orbit and still return
          // a valid first frame. Retry once if it missed most of the slices.
          const sliced=!retry&&type.startsWith('video/webm');
          recorder.onstop=()=>chunks.length>=(sliced?6:1)
            ?resolve(new Blob(chunks,{type:type.split(';')[0]})):reject(Error('VIDEO_EMPTY'));
          cancel=()=>reject(stop.reason);
          stop.addEventListener('abort',cancel,{once:true});
          let start=0,warm=2,next=0;
          function draw(now){
            try{
              if(warm-- > 0||now<next){animation=requestAnimationFrame(draw);return;}
              if(!start){start=now;if(sliced)recorder.start(500);else recorder.start();}
              const elapsed=now-start,fraction=Math.min(1,elapsed/5000);
              // Throttle expensive copies on high-refresh screens. Skip missed
              // ticks rather than queueing frames when the renderer slows.
              next=start+(Math.floor(elapsed*24/1000)+1)*1000/24;
              // Sweep across the selected angle, then return without a seam.
              orbit(theta+32*rad*(1-Math.cos(Math.PI*2*fraction)));
              const frame=source();
              if(!frame)throw Error('VIDEO_SURFACE');
              ctx.fillStyle='#e6e4e0';ctx.fillRect(0,0,width,height);
              // During GPU throttling only the top-left rectangle of the
              // shared model-viewer canvas contains freshly rendered pixels.
              const sw=Math.min(frame.width,item.rendered?.pixelWidth??frame.width);
              const sh=Math.min(frame.height,item.rendered?.pixelHeight??frame.height);
              ctx.drawImage(frame,0,0,sw,sh,0,0,width,height);
              track.requestFrame?.();
              onProgress(Math.round(fraction*100));
              // Give the final frame a presentation tick before flushing.
              animation=requestAnimationFrame(fraction>=1?()=>{
                if(recorder.state==='recording')recorder.stop();
              }:draw);
            }catch(error){reject(error);}
          }
          animation=requestAnimationFrame(draw);
        });
      }finally{
        cancelAnimationFrame(animation);
        if(cancel)stop.removeEventListener('abort',cancel);
        if(recorder?.state==='recording')recorder.stop();
        stream.getTracks().forEach(track=>track.stop());
      }
    }
    snapshot=true;
    signal?.addEventListener('abort',abort,{once:true});
    try{
      v.style.pointerEvents='none';
      paint(item,item.data,new Set(),true);
      for(let attempt=0;;attempt++){
        try{
          const blob=await record(types[attempt]??types[0],attempt>0);
          return await validate(blob);
        }catch(error){
          stop.throwIfAborted();
          if(attempt||!['VIDEO_EMPTY','VIDEO_RECORD'].includes(error.message))throw error;
          orbit(theta);
        }
      }
    }finally{
      clearTimeout(timeout);
      signal?.removeEventListener('abort',abort);
      recording=null;snapshot=false;
      if(!closed){orbit(theta);v.style.pointerEvents=rest;paint(item,item.data,selected,true);}
    }
  }
  function focusFitting(id){
    const point=current?.targets[id];
    if(!point)return false;
    const v=current.viewer,[x,y,z]=point.at;
    const radius=point.plate?.38:Math.max(.64,point.size*4.8);
    const aspect=Math.max(.25,v.clientWidth/Math.max(1,v.clientHeight));
    if(point.plate)v.maxCameraOrbit='auto 104deg '+(current.bounds.radius*1.16)+'m';
    const phi=point.plate?104:y<.23?78:z>0?62:50;
    current.view={target:[x,y-current.bounds.cabinet.height*.5,z],theta:(x<0?204:156)*rad,
      phi:phi*rad,radius:radius/current.fit,zoom:2*Math.atan(.32)/rad/current.fov};
    v.cameraTarget=point.at.map(n=>n+'m').join(' ');
    v.cameraOrbit=(x<0?204:156)+'deg '+phi+'deg '+radius+'m';
    v.fieldOfView=2*Math.atan(.32/Math.max(1,v.getIdealAspect()/aspect))/rad+'deg';
    if(reduced())v.jumpCameraToGoal();
    return true;
  }
  function home(){
    if(!current)return;
    position(current);
    if(reduced())current.viewer.jumpCameraToGoal();
  }
  function move(degrees,factor){
    if(!current)return;
    const v=current.viewer,state=current.view;
    state.theta+=degrees*rad;
    state.radius=clamp(state.radius*current.fit/factor,.12,current.bounds.radius*1.16)/current.fit;
    v.cameraOrbit=state.theta+'rad '+state.phi+'rad '+state.radius*current.fit+'m';
  }
  const observer=new ResizeObserver(()=>{
    if(!current||!host.clientWidth||!host.clientHeight||snapshot)return;
    position(current,current.view);
    current.viewer.jumpCameraToGoal();
  });
  observer.observe(host);
  function destroy(){
    closed=true;recording?.abort();stopWaiting();resources.abort();cache.clear();
    builder.end();observer.disconnect();dispose(current);current=null;
  }
  return {update,select,home,focusFitting,turn:degrees=>move(degrees,1),zoom:factor=>move(0,clamp(factor,.1,10)),photo,video,destroy};
}
