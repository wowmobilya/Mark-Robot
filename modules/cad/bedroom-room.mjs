// Metres in the assembled preview's world axes. The CAD root has a reflected Z
// basis. Architectural nodes belong to the world scene, outside that root.
const materialRoot=new URL('../../mark-designer/web/showroom-materials/',import.meta.url);
const surfaces={
  wall:['../../../assets/cad-materials/wardrobe/room-limewash.jpg','white_plaster_02-normal.jpg','white_plaster_02-arm.jpg'],
  floor:['../../../assets/cad-materials/wardrobe/room-limed-timber.jpg','wood_floor_deck_nor_gl_1k.jpg','../../../assets/cad-materials/wardrobe/room-limed-timber-orm.jpg']
};
export async function loadBedroomRoomMaps(signal){
  async function load(name){
    const response=await fetch(new URL(name,materialRoot),{signal,mode:'same-origin',redirect:'error'});
    if(!response.ok)throw Error('WARDROBE_ROOM_TEXTURE');
    return new Uint8Array(await response.arrayBuffer());
  }
  async function optionalGarden(){
    try{
      const pixels=await load('../../../assets/cad-materials/wardrobe/room-garden.jpg');
      // A damaged optional photo must not invalidate the wardrobe's entire GLB.
      const image=await createImageBitmap(new Blob([pixels],{type:'image/jpeg'}));
      image.close();
      return pixels;
    }catch(error){if(signal?.aborted)throw error;return null;}
  }
  const entries=Object.entries(surfaces).map(async([key,names])=>[key,await Promise.all(names.map(load))]);
  entries.push(optionalGarden().then(image=>['garden',image]));
  return Object.fromEntries(await Promise.all(entries));
}

const structural=p=>p&&/^(?:base|top|back|upright-\d+|corner-.+)$/.test(p.wardrobeLocalId||p.id);

// The generic export centres the union of everything, including pulled-out drawers.
// In a room the immovable carcass is the datum. Rebase every vertex buffer once,
// before hinge nodes and pulls are constructed; static architecture keeps its pose.
export function anchorBedroomFrame(model,bin,parts){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const [i,mesh] of model.meshes.entries()){
    if(!structural(parts[i]))continue;
    for(const primitive of mesh.primitives){
      const a=model.accessors[primitive.attributes.POSITION];
      for(let k=0;k<3;k++){min[k]=Math.min(min[k],a.min[k]);max[k]=Math.max(max[k],a.max[k]);}
    }
  }
  if(!min.every(Number.isFinite))return;
  const shift=[(min[0]+max[0])/2,min[1],(min[2]+max[2])/2],visited=new Set();
  for(const mesh of model.meshes)for(const primitive of mesh.primitives){
    const id=primitive.attributes.POSITION;if(visited.has(id))continue;visited.add(id);
    const attr=model.accessors[id],view=model.bufferViews[attr.bufferView];
    const data=new Float32Array(bin.buffer,bin.byteOffset+view.byteOffset+(attr.byteOffset||0),attr.count*3);
    for(let i=0;i<data.length;i++)data[i]-=shift[i%3];
    attr.min=attr.min.map((v,k)=>Math.fround(v-shift[k]));attr.max=attr.max.map((v,k)=>Math.fround(v-shift[k]));
  }
}

export function bedroomRoomBounds(model,parts=[]){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const boxes=new Map();
  for(const [i,mesh] of model.meshes.entries())for(const primitive of mesh.primitives){
    const a=model.accessors[primitive.attributes.POSITION];
    if(!parts.length||structural(parts[i])){
      for(let i=0;i<3;i++){min[i]=Math.min(min[i],a.min[i]);max[i]=Math.max(max[i],a.max[i]);}
    }
    const run=parts[i]?.wardrobeRun==='return'?'return':'main';
    if(!boxes.has(run))boxes.set(run,{minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity});
    const box=boxes.get(run);
    box.minX=Math.min(box.minX,a.min[0]);box.maxX=Math.max(box.maxX,a.max[0]);
    box.minZ=Math.min(box.minZ,-a.max[2]);box.maxZ=Math.max(box.maxZ,-a.min[2]);
  }
  const cabinet={minX:min[0],maxX:max[0],minZ:-max[2],maxZ:-min[2],height:max[1]};
  const w=max[0]-min[0],h=max[1],d=max[2]-min[2];
  const radius=Math.max(3.25,h*1.9+d*.46,w*1.55+d*.46);
  const half=Math.max(3.3,w/2+1.8,radius*.91+.45);
  const corner=boxes.has('return');
  return {left:-half,right:corner?cabinet.maxX:half,front:-radius*1.35-.5,back:cabinet.maxZ,height:Math.max(2.85,h+.58),
    radius,cabinet,corner,obstacles:[...boxes.values()]};
}

const roomPrefix='Mark room / ';

// Batch static faces by surface. The floor, rear wall and window share a real
// coordinate frame with the doors. Texture UVs use the measured repeat of the
// locally bundled CC0 surface scans. All six boundaries face INTO the room.
export function addBedroomRoom(model,append,appendMap,bounds,maps){
  const groups=new Map(),{left,right,front,back,height,cabinet}=bounds;
  function surface(name,tint,roughness,map,glow){
    const pbr={baseColorFactor:[...tint,1],roughnessFactor:roughness,metallicFactor:0};
    const m={name:roomPrefix+name,pbrMetallicRoughness:pbr};
    if(map){
      const [color,normal,orm]=maps[map].map(appendMap);
      pbr.baseColorTexture={index:color};pbr.metallicRoughnessTexture={index:orm};
      m.normalTexture={index:normal,scale:map==='wall'?.23:.34};m.occlusionTexture={index:orm,strength:.35};
    }
    if(glow)m.emissiveFactor=glow;
    const index=model.materials.push(m)-1;
    const batch={index,positions:[],normals:[],uv:[],colors:[],indices:[],repeat:map==='floor'?1.8:1};
    groups.set(index,batch);return batch;
  }
  const plaster=surface('Mineral plaster',[.87,.81,.71],.97,'wall');
  const oak=surface('Oak floor',[.86,.75,.60],1,'floor');
  const trim=surface('Painted trim',[.68,.63,.53],.67);
  const ceiling=surface('Ceiling',[.86,.84,.79],.97);
  const frame=surface('Window frame',[.30,.26,.20],.52);
  const glass=surface('Daylight glazing',[.81,.9,.98],.39,null,[.38,.44,.54]);
  const mount=surface('Canvas',[.8,.74,.61],.86);
  const ink=surface('Printed pigment',[.21,.26,.23],.91);
  function face(mat,points,normal,uv,shades){
    const offset=mat.positions.length/3;
    for(let i=0;i<points.length;i++){
      mat.positions.push(...points[i]);mat.normals.push(...normal);
      mat.uv.push(...uv[i].map(n=>n/mat.repeat));const v=shades?.[i]??1;
      mat.colors.push(v,v,v);
    }
    for(let i=1;i<points.length-1;i++)mat.indices.push(offset,offset+i,offset+i+1);
  }
  // World-coordinate rectangles in the three Cartesian planes.
  function panel(mat,axis,k,a,b,c,d,sign,shade){
    let uv=[[a,c],[b,c],[b,d],[a,d]];
    // X/Y -> +Z, Z/Y -> -X and X/Z -> -Y.
    if(sign!==(axis==='z'?1:-1))uv=uv.reverse();
    const coords=uv.map(([u,v])=>axis==='z'?[u,v,k]:axis==='x'?[k,v,u]:[u,k,v]);
    const normal=axis==='z'?[0,0,sign]:axis==='x'?[sign,0,0]:[0,sign,0];
    face(mat,coords,normal,uv,shade&&coords.map(p=>shade(...p)));
  }
  const x0=cabinet.minX,x1=cabinet.maxX;
  // Keep window furniture at the far end of the wall, clear of the wardrobe presentation.
  const windowLeft=bounds.corner?left+.18:right-1.56;
  const windowRight=windowLeft+1.38;
  const sill=.64,head=Math.min(height-.25,2.43);
  const middle=(windowLeft+windowRight)/2,slope=bounds.corner?.50:-.50;
  // A stationary daylight footprint follows the actual window and its mullions,
  // computed once in room space. It continues across the grain on camera turns.
  const ramp=n=>Math.max(0,Math.min(1,n));
  function floorShade(x,y,z){
    const dx=Math.max(0,x0-x,x-x1),dz=Math.max(0,cabinet.minZ-z,z-cabinet.maxZ);
    const ao=.35*Math.exp(-8*Math.hypot(dx,dz));
    const distance=back-z,u=x-distance*slope,v=distance/1.18;
    const opening=ramp(Math.min(u-windowLeft,windowRight-u,v-sill,head-v)/.14+.5);
    const bar=ramp(Math.min(Math.abs(u-middle),Math.abs(v-(head-.4)))/.085);
    return Math.min(1,.67+.10*Math.exp(-.44*Math.abs(x-middle))-.07*Math.exp(-7*distance)-ao+.30*opening*bar);
  }
  function samples(stops,lo,hi,start,end){
    for(let t=start;t<end+.11;t+=.11)stops.push(t);
    return [...new Set(stops.filter(t=>t>=lo&&t<=hi))].sort((a,b)=>a-b);
  }
  const xs=samples([left,x0-.25,x0,x1,x1+.25,windowRight,right],left,right,
    windowLeft+Math.min(0,slope)*head*1.18-.15,windowRight+Math.max(0,slope)*head*1.18+.15);
  const zs=samples([front,cabinet.minZ-.45,cabinet.minZ-.12,cabinet.minZ,back],front,back,back-head*1.18-.15,back-sill*1.18+.15);
  for(let x=1;x<xs.length;x++)for(let z=1;z<zs.length;z++){
    panel(oak,'y',0,xs[x-1],xs[x],zs[z-1],zs[z],1,floorShade);
  }
  const wallShade=(x,y,z)=>.84+.13*Math.min(y,1)+.03*Math.min(1,Math.abs(x)/2);
  panel(plaster,'z',back,left,windowLeft,0,height,-1,wallShade);
  panel(plaster,'z',back,windowRight,right,0,height,-1,wallShade);
  panel(plaster,'z',back,windowLeft,windowRight,0,sill,-1,wallShade);
  panel(plaster,'z',back,windowLeft,windowRight,head,height,-1,wallShade);
  panel(plaster,'z',front,left,right,0,height,1,wallShade);
  panel(plaster,'x',left,front,back,0,height,1,wallShade);
  panel(plaster,'x',right,front,back,0,height,-1,wallShade);
  panel(ceiling,'y',height,left,right,front,back,-1);
  panel(trim,'z',back-.016,left,x0,0,.09,-1);
  if(!bounds.corner)panel(trim,'z',back-.016,x1,right,0,.09,-1);
  panel(trim,'z',front+.016,left,right,0,.09,1);
  panel(trim,'x',left+.016,front,back,0,.09,1);
  panel(trim,'x',right-.016,front,bounds.corner?cabinet.minZ:back,0,.09,-1);
  // Deep reveals and the sill create visible parallax as the camera orbits.
  const inset=back+.16,trimZ=back-.012,bar=.028;
  panel(trim,'y',sill,windowLeft-.07,windowRight+.07,back-.09,inset,1);
  panel(trim,'y',head,windowLeft,windowRight,back,inset,-1);
  panel(trim,'x',windowLeft,back,inset,sill,head,1);panel(trim,'x',windowRight,back,inset,sill,head,-1);
  panel(glass,'z',inset,windowLeft,windowRight,sill,head,-1,(x,y)=>.69+.30*(y-sill)/(head-sill));
  if(maps.garden){
    // The glazing remains in its frame; the photographic horizon belongs to a
    // separate inward-facing hemisphere outside the room. The two depths give
    // lateral camera movement parallax without hard edges at oblique angles.
    const pane=model.materials[glass.index];
    pane.alphaMode='BLEND';pane.pbrMetallicRoughness.baseColorFactor[3]=.10;
    const landscape=surface('Garden beyond window',[1,1,1],1);
    const outdoors=model.materials[landscape.index];
    outdoors.pbrMetallicRoughness.baseColorTexture={index:appendMap(maps.garden)};
    outdoors.extensions={KHR_materials_unlit:{}};
    model.extensionsUsed=[...new Set([...(model.extensionsUsed||[]),'KHR_materials_unlit'])];
    const distance=2.7,elevation=1.52,columns=20,rows=12;
    function sample(i,j){
      const yaw=(i/columns-.5)*Math.PI,pitch=(j/rows-.5)*Math.PI;
      const dx=Math.sin(yaw)*Math.cos(pitch),dy=Math.sin(pitch),dz=Math.cos(yaw)*Math.cos(pitch);
      return {position:[middle+distance*dx,elevation+distance*dy,inset+.04+distance*dz],
        uv:[.78-yaw/(2*Math.PI),.5-pitch/Math.PI]};
    }
    for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
      const corners=[sample(i,j),sample(i,j+1),sample(i+1,j+1),sample(i+1,j)];
      face(landscape,corners.map(p=>p.position),[0,0,-1],corners.map(p=>p.uv));
    }
  }
  for(const x of [windowLeft,middle,windowRight])panel(frame,'z',trimZ,x-bar/2,x+bar/2,sill,head,-1);
  for(const y of [sill,head-.4,head])panel(frame,'z',trimZ,windowLeft,windowRight,y-bar/2,y+bar/2,-1);
  // Original framed geometric prints make the opposite wall legible during a full turn.
  const centerY=Math.min(1.55,height*.52),spacing=.77;
  for(const i of [-1,0,1]){
    const cx=i*spacing,z=front+.032,w=.54,h=.79;
    panel(frame,'z',z,cx-w/2-.022,cx+w/2+.022,centerY-h/2-.022,centerY+h/2+.022,1);
    panel(mount,'z',z+.002,cx-w/2,cx+w/2,centerY-h/2,centerY+h/2,1);
    const x=cx+.065*i,y=centerY+.07*i,r=.15,pts=[[x,y,z+.004]],uv=[[x,y]];
    for(let j=0;j<=24;j++){const a=j*Math.PI*2/24,u=x+r*Math.cos(a),v=y+r*1.32*Math.sin(a);pts.push([u,v,z+.004]);uv.push([u,v]);}
    face(ink,pts,[0,0,1],uv);
  }
  // Inset panelled room door with jambs and lever on the left return wall.
  const doorZ=front+Math.min(1.8,(back-front)*.25),doorH=Math.min(2.12,height-.26),leaf=surface('Interior door',[.48,.44,.35],.78);
  panel(frame,'x',left+.015,doorZ-.5,doorZ+.5,0,doorH+.046,1);
  panel(leaf,'x',left+.020,doorZ-.46,doorZ+.46,.012,doorH,1);
  panel(frame,'x',left+.036,doorZ+.22,doorZ+.40,.97,1,1);
  const attr=(data,type,count,min,max)=>model.accessors.push({bufferView:append(data,34962),componentType:5126,type,count,...(min?{min,max}:{})})-1;
  const primitives=[];
  for(const {index,positions,normals,uv,colors,indices} of groups.values()){
    const p=new Float32Array(positions),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    p.forEach((v,i)=>{const a=i%3;min[a]=Math.min(min[a],v);max[a]=Math.max(max[a],v);});
    const count=p.length/3;
    primitives.push({material:index,attributes:{POSITION:attr(p,'VEC3',count,min,max),NORMAL:attr(new Float32Array(normals),'VEC3',count),
      TEXCOORD_0:attr(new Float32Array(uv),'VEC2',count),COLOR_0:attr(new Float32Array(colors),'VEC3',count)},
      indices:model.accessors.push({bufferView:append(new Uint16Array(indices),34963),componentType:5123,type:'SCALAR',count:indices.length})-1});
  }
  const mesh=model.meshes.push({name:'Bedroom architecture',primitives,extras:{previewOnly:true}})-1;
  const node=model.nodes.push({name:'Fixed bedroom',mesh,extras:{previewOnly:true}})-1;
  model.scenes[model.scene||0].nodes.push(node);
}
