import {addSuiteFurniture,suiteObstacle} from './bedroom-room-suite.mjs?v=540';
import {adaptiveFloorMap,addAdaptiveRoom,addAdaptiveRoomLights} from './bedroom-smart-room.mjs?v=595';
import {wardrobeRoomPresetId} from './bedroom-room-presets.mjs?v=551';

// Metres in the assembled preview's world axes. The CAD root has a reflected Z
// basis. Architectural nodes belong to the world scene, outside that root.
const materialRoot=new URL('../../mark-designer/web/showroom-materials/',import.meta.url);
const surfaces={
  wall:['../../../assets/cad-materials/wardrobe/room-limewash.jpg','white_plaster_02-normal.jpg','white_plaster_02-arm.jpg'],
  floor:['../../../assets/cad-materials/wardrobe/room-limed-timber.jpg','wood_floor_deck_nor_gl_1k.jpg','../../../assets/cad-materials/wardrobe/room-limed-timber-orm.jpg']
};
const variantMaps={
  walnut:['american-walnut.jpg','american-walnut-normal.jpg','american-walnut-orm.jpg'].map(name=>'../../../assets/cad-materials/wardrobe/'+name),
  stone:['../../../assets/cad-materials/travertine.jpg']
};
const honedMarble=['room-honed-marble.jpg','room-honed-marble-normal.jpg','room-honed-marble-orm.jpg'].map(name=>'../../../assets/cad-materials/wardrobe/'+name);
export async function loadBedroomRoomMaps(signal,preset='linen',cache=new Map(),finish){
  function cached(key,read){
    if(!cache.has(key))cache.set(key,read().catch(error=>{cache.delete(key);throw error;}));
    return cache.get(key);
  }
  function load(name){
    return cached(name,async()=>{
      const response=await fetch(new URL(name,materialRoot),{signal,mode:'same-origin',redirect:'error'});
      if(!response.ok)throw Error('WARDROBE_ROOM_TEXTURE');
      return new Uint8Array(await response.arrayBuffer());
    });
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
  const required={...surfaces};
  if(preset==='adaptive'&&adaptiveFloorMap(finish)==='marble')required.floor=honedMarble;
  if(preset==='linen')required.floor=['../../../assets/cad-materials/wardrobe/room-porcelain.jpg'];
  if(preset==='walnut')required.walnut=variantMaps.walnut;
  if(preset==='travertine')required.stone=variantMaps.stone;
  const entries=Object.entries(required).map(async([key,names])=>[key,await Promise.all(names.map(load))]);
  if(preset!=='adaptive')entries.push(cached('decoded-garden',optionalGarden).then(image=>['garden',image]));
  return Object.fromEntries(await Promise.all(entries));
}

const structural=p=>p&&/^(?:base|top|back|upright-\d+|plinth-.+|corner-.+)$/.test(p.wardrobeLocalId||p.id);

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

export function bedroomRoomBounds(model,parts=[],preset='linen'){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const boxes=new Map(),runs=new Map();
  for(const [i,mesh] of model.meshes.entries())for(const primitive of mesh.primitives){
    const a=model.accessors[primitive.attributes.POSITION];
    if(!parts.length||structural(parts[i])){
      for(let i=0;i<3;i++){min[i]=Math.min(min[i],a.min[i]);max[i]=Math.max(max[i],a.max[i]);}
    }
    const run=parts[i]?.wardrobeRun==='return'?'return':'main';
    if(!boxes.has(run))boxes.set(run,{minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity});
    if(structural(parts[i])){
      const footprint=runs.get(run)??{minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};
      footprint.minX=Math.min(footprint.minX,a.min[0]);footprint.maxX=Math.max(footprint.maxX,a.max[0]);
      footprint.minZ=Math.min(footprint.minZ,-a.max[2]);footprint.maxZ=Math.max(footprint.maxZ,-a.min[2]);
      runs.set(run,footprint);
    }
    const box=boxes.get(run);
    box.minX=Math.min(box.minX,a.min[0]);box.maxX=Math.max(box.maxX,a.max[0]);
    box.minZ=Math.min(box.minZ,-a.max[2]);box.maxZ=Math.max(box.maxZ,-a.min[2]);
  }
  const cabinet={minX:min[0],maxX:max[0],minZ:-max[2],maxZ:-min[2],height:max[1]};
  const w=max[0]-min[0],h=max[1],d=max[2]-min[2];
  const radius=Math.max(3.25,h*1.9+d*.46,w*1.55+d*.46);
  const half=Math.max(3.3,w/2+3.12,radius*.91+.45);
  const corner=boxes.has('return');
  const main=runs.get('main')??cabinet,wing=runs.get('return');
  const returnSide=wing&&wing.minX+wing.maxX<main.minX+main.maxX?'left':'right';
  const footprints=wing?[main,wing]:[main];
  const bounds={left:corner&&returnSide==='left'?cabinet.minX:-half,right:corner&&returnSide==='right'?cabinet.maxX:half,front:-radius*1.35-.5,back:cabinet.maxZ,height:Math.max(2.85,h+.58),
    radius,cabinet,corner,returnSide,footprints,obstacles:[...boxes.values()]};
  const suite=preset==='adaptive'?null:suiteObstacle(bounds);
  if(suite)bounds.obstacles.push(suite);
  return bounds;
}

const roomPrefix='Mark room / ';

// Batch static faces by surface. The floor, rear wall and window share a real
// coordinate frame with the doors. Texture UVs use the measured repeat of the
// locally bundled CC0 surface scans. All six boundaries face INTO the room.
const finishes={
  linen:{wall:[.87,.80,.69],floor:[.9,.86,.8],sill:.09,width:1.53,columns:2},
  walnut:{wall:[.79,.73,.65],floor:[.78,.64,.49],sill:.28,width:1.5,columns:2},
  travertine:{wall:[.91,.85,.75],floor:[.97,.90,.78],sill:.18,width:1.49,columns:1},
  sage:{wall:[.86,.87,.79],floor:[.88,.77,.60],sill:.84,width:1.27,columns:2},
  loft:{wall:[.74,.72,.68],floor:[.64,.62,.58],sill:.38,width:1.57,columns:4}
};
export function addBedroomRoom(model,append,appendMap,bounds,maps,preset='linen',settings={}){
  if(preset!=='studio')preset=wardrobeRoomPresetId(preset);
  const finish=finishes[preset],textures=new Map();
  const groups=new Map(),{left,right,front,back,height,cabinet}=bounds;
  function texture(bytes){
    if(!textures.has(bytes))textures.set(bytes,appendMap(bytes));
    return textures.get(bytes);
  }
  function surface(name,tint,roughness,map,glow){
    const pbr={baseColorFactor:[...tint,1],roughnessFactor:roughness,metallicFactor:0};
    const m={name:(preset==='studio'?'Mark studio / ':roomPrefix)+name,pbrMetallicRoughness:pbr};
    if(map&&maps[map]){
      const [color,normal,orm]=maps[map].map(texture);
      pbr.baseColorTexture={index:color};
      if(normal!==undefined)m.normalTexture={index:normal,scale:map==='wall'?.23:.34};
      if(orm!==undefined){pbr.metallicRoughnessTexture={index:orm};m.occlusionTexture={index:orm,strength:.35};}
    }
    if(name==='Stone joints'){m.alphaMode='MASK';m.alphaCutoff=.5;pbr.baseColorFactor[3]=bounds.floorMaterial==='marble'?1:0;}
    if(glow)m.emissiveFactor=glow;
    const index=model.materials.push(m)-1;
    const marble=preset==='adaptive'&&bounds.floorMaterial==='marble';
    if(preset==='adaptive'&&map==='floor')m.extras={floorMaterial:bounds.floorMaterial};
    const batch={index,positions:[],normals:[],uv:[],colors:[],indices:[],repeat:map==='floor'?(marble?2.00208:1.8):1};
    groups.set(index,batch);return batch;
  }
  // Shared 32-by-1 grayscale PNG with a quadratic light falloff. A second UV
  // channel preserves the physical scale of the plaster's scanned textures.
  let falloffTexture;
  function lightWash(mat,coordinate){
    if(falloffTexture===undefined){
      const pixels=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAACAAAAABCAAAAACa4fO7AAAAKklEQVR4nGNgYGTlEZVV0zd38AyMSs4uqW3rm75gxcZdh05fufP03bf/AJ7dDyfqQVwGAAAAAElFTkSuQmCC'),ch=>ch.charCodeAt(0));
      const source=model.images.push({bufferView:append(pixels),mimeType:'image/png'})-1;
      const sampler=model.samplers.push({wrapS:33071,wrapT:33071,magFilter:9729,minFilter:9729})-1;
      falloffTexture=model.textures.push({source,sampler})-1;
    }
    model.materials[mat.index].emissiveTexture={index:falloffTexture,texCoord:1};
    mat.lightCoordinate=coordinate;mat.lightUV=[];
  }
  function face(mat,points,normal,uv,shades){
    const offset=mat.positions.length/3;
    for(let i=0;i<points.length;i++){
      mat.positions.push(...points[i]);mat.normals.push(...normal);
      if(mat.lightUV){
        const strength=mat.lightCoordinate(...points[i]);
        mat.lightUV.push((.5+31*strength)/32,.5);
      }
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
  if(preset==='adaptive'){
    const fixtures=addAdaptiveRoom({bounds,surface,panel,face,lightWash,interactive:settings.interactive,finish:settings.finish,period:settings.period,colors:settings.colors});
    addAdaptiveRoomLights(model,appendArchitecture(),fixtures,height);
    return;
  }
  if(preset==='studio'){
    const floor=surface('Floor',[.63,.62,.60],.92);
    const wall=surface('Wall',[.85,.84,.82],.96);
    const fade=(distance,radius)=>Math.max(0,1-distance/radius)**2;
    const spread=.34;
    const {minX,maxX,minZ,height:caseHeight}=cabinet;
    const xCuts=[Math.min(left,minX-spread-.01),minX-spread,minX,maxX,maxX+spread,Math.max(-left,right,maxX+spread+.01)];
    const zCuts=[front,minZ-spread,minZ,back,back+spread,back+bounds.radius*1.5];
    const yCuts=[0,caseHeight,caseHeight+spread,height];
    const across=x=>Math.max(minX-x,0,x-maxX);
    const floorShade=(x,y,z)=>1-.32*fade(Math.hypot(across(x),Math.max(0,minZ-z,z-back)),spread);
    const wallShade=(x,y)=>1-.22*fade(Math.hypot(across(x),Math.max(0,y-caseHeight)),spread);
    for(let x=1;x<xCuts.length;x++){
      for(let z=1;z<zCuts.length;z++)panel(floor,'y',0,xCuts[x-1],xCuts[x],zCuts[z-1],zCuts[z],1,floorShade);
      for(let y=1;y<yCuts.length;y++)panel(wall,'z',back+.012,xCuts[x-1],xCuts[x],yCuts[y-1],yCuts[y],-1,wallShade);
    }
    appendArchitecture();
    return;
  }
  const plaster=surface('Mineral plaster',finish.wall,.97,'wall');
  const floor=preset==='linen'?surface('Porcelain floor',finish.floor,.62,'floor'):
    preset==='travertine'?surface('Honed travertine',finish.floor,.59,'stone'):
    preset==='loft'?surface('Microcement floor',finish.floor,.74,'wall'):surface('Oak floor',finish.floor,1,'floor');
  const trim=surface('Painted trim',[.68,.63,.53],.67);
  const ceiling=surface('Ceiling',[.86,.84,.79],.97);
  const frame=surface('Window frame',preset==='linen'?[.12,.10,.075]:[.30,.26,.20],.52);
  const glass=surface('Daylight glazing',[.81,.9,.98],.39,null,[.38,.44,.54]);
  const mount=surface('Canvas',[.8,.74,.61],.86);
  const ink=surface('Printed pigment',[.21,.26,.23],.91);
  const x0=cabinet.minX,x1=cabinet.maxX;
  // Keep window furniture at the far end of the wall, clear of the wardrobe presentation.
  const windowLeft=bounds.corner?left+.18:right-.18-finish.width;
  const windowRight=windowLeft+finish.width;
  const sill=finish.sill,head=Math.min(height-.15,preset==='linen'?2.75:2.61);
  const middle=(windowLeft+windowRight)/2,slope=bounds.corner?.50:-.50;
  const jambs=Array.from({length:finish.columns+1},(_,i)=>windowLeft+finish.width*i/finish.columns);
  const transoms=preset==='loft'?[sill,sill+(head-sill)*.42,sill+(head-sill)*.77,head]:
    (preset==='travertine'||preset==='linen')?[sill,head]:[sill,head-.4,head];
  // A stationary daylight footprint follows the actual window and its mullions,
  // computed once in room space. It continues across the grain on camera turns.
  const ramp=n=>Math.max(0,Math.min(1,n));
  function floorShade(x,y,z){
    const dx=Math.max(0,x0-x,x-x1),dz=Math.max(0,cabinet.minZ-z,z-cabinet.maxZ);
    const ao=.35*Math.exp(-8*Math.hypot(dx,dz));
    const distance=back-z,u=x-distance*slope,v=distance/1.18;
    const opening=ramp(Math.min(u-windowLeft,windowRight-u,v-sill,head-v)/.14+.5);
    const bar=ramp(Math.min(...jambs.map(x=>Math.abs(u-x)),...transoms.map(y=>Math.abs(v-y)))/.085);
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
    panel(floor,'y',0,xs[x-1],xs[x],zs[z-1],zs[z],1,floorShade);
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
  const skirting=preset==='linen'?.018:.09;
  panel(trim,'z',back-.016,left,x0,0,skirting,-1);
  if(!bounds.corner)panel(trim,'z',back-.016,x1,right,0,skirting,-1);
  panel(trim,'z',front+.016,left,right,0,skirting,1);
  panel(trim,'x',left+.016,front,back,0,skirting,1);
  panel(trim,'x',right-.016,front,bounds.corner?cabinet.minZ:back,0,skirting,-1);
  // These surfaces belong to the architecture. Feature walls stop at the two
  // door jambs and both cabinet sides, even on a corner installation.
  const bands=[];
  let cursor=left;
  for(const [lo,hi] of [[x0-.025,x1+.025],[windowLeft-.07,windowRight+.07]].sort((a,b)=>a[0]-b[0])){
    if(lo>cursor)bands.push([cursor,lo]);cursor=Math.max(cursor,hi);
  }
  if(cursor<right)bands.push([cursor,right]);
  const aboveCabinet=cabinet.height+.035;
  if(preset==='linen'){
    const reveal=surface('Recessed porcelain joints',[.36,.32,.27],.94);
    const warmCove=surface('Warm recessed cove',[.97,.89,.76],.74,null,[.72,.55,.35]);
    const bronze=surface('Brushed bronze reveal',[.36,.27,.19],.52);
    model.materials[bronze.index].pbrMetallicRoughness.metallicFactor=.48;
    const cornice=height-.085;
    panel(ceiling,'y',cornice,left,right,back-.19,back-.06,-1);
    panel(warmCove,'z',back-.061,left,right,cornice+.006,cornice+.026,-1);
    panel(ceiling,'z',back-.19,left,right,cornice,height,-1);
    for(const [lo,hi] of bands){
      for(let x=lo+1.08;x<hi-.01;x+=1.08)
        panel(bronze,'z',back-.002,x,x+.002,.022,cornice,-1);
    }
    for(let x=left+1.18;x<right-.003;x+=1.18)
      panel(reveal,'y',.00024,x,x+.0025,front,x>=x0&&x<=x1?cabinet.minZ:back,1);
    for(let z=front+.88;z<back-.003;z+=.88)
      panel(reveal,'y',.00024,left,right,z,z+.0025,1);
  }else if(preset==='walnut'){
    const timber=surface('Fluted walnut',[.86,.74,.61],.72,'walnut');
    // Each batten has a true face and two side returns, so its shadow changes with angle.
    function battens(lo,hi,z,sign,lower=.096){
      for(let x=lo+.018;x+.041<=hi;x+=.069){
        const tip=z+sign*.033,edge=x+.041;
        panel(timber,'z',tip,x,edge,lower,height-.028,sign);
        panel(timber,'x',x,Math.min(z,tip),Math.max(z,tip),lower,height-.028,-1);
        panel(timber,'x',edge,Math.min(z,tip),Math.max(z,tip),lower,height-.028,1);
      }
    }
    for(const [lo,hi] of bands)battens(lo,hi,back,-1);
    battens(x0,x1,back,-1,aboveCabinet);
    battens(left+.04,right-.04,front,1);
  }else if(preset==='travertine'){
    const slab=surface('Vein-cut limestone cladding',[.91,.88,.80],.68,'stone');
    const joint=surface('Recessed stone joints',[.42,.37,.29],.9);
    function cladding(lo,hi,z,sign,lower=.10){
      for(let x=lo;x<hi-.004;x+=.94)for(let y=lower;y<height-.004;y+=.7){
        panel(slab,'z',z+sign*.014,x,Math.min(hi,x+.936),y,Math.min(height,y+.696),sign);
      }
    }
    for(const [lo,hi] of bands)cladding(lo,hi,back,-1);
    cladding(x0,x1,back,-1,aboveCabinet);
    cladding(left,right,front,1);
    // Meter-format sawn slabs with flush, 3 mm grout. Keep joints off the cabinet footprint.
    for(let x=left+.93;x<right-.003;x+=.93)
      panel(joint,'y',.0003,x,x+.003,front,x>=x0&&x<=x1?cabinet.minZ:back,1);
    for(let z=front+.62;z<back-.003;z+=.62){
      if(z<cabinet.minZ)panel(joint,'y',.0003,left,right,z,z+.003,1);
      else for(const [lo,hi] of [[left,x0],[x1,right]])if(hi>lo)panel(joint,'y',.0003,lo,hi,z,z+.003,1);
    }
  }else if(preset==='sage'){
    const paint=surface('Sage wall panelling',[.39,.48,.34],.77,'wall');
    const bead=surface('Sage moulding',[.47,.55,.40],.65);
    function dado(lo,hi,z,sign){
      panel(paint,'z',z+sign*.014,lo,hi,.09,1.24,sign);
      panel(bead,'z',z+sign*.032,lo,hi,1.20,1.25,sign);
      panel(bead,'y',1.25,lo,hi,Math.min(z,z+sign*.032),Math.max(z,z+sign*.032),1);
      const count=Math.max(1,Math.round((hi-lo)/.73)),step=(hi-lo)/count;
      if(step<.15)return;
      for(let i=0;i<count;i++){
        const l=lo+i*step+.054,r=l+step-.108,k=z+sign*.025;
        panel(bead,'z',k,l,r,.21,.234,sign);panel(bead,'z',k,l,r,1.08,1.104,sign);
        panel(bead,'z',k,l,l+.024,.234,1.08,sign);panel(bead,'z',k,r-.024,r,.234,1.08,sign);
      }
    }
    for(const [lo,hi] of bands)dado(lo,hi,back,-1);
    dado(left,right,front,1);
  }else if(preset==='loft'){
    const brick=surface('Loft brickwork',[.58,.38,.28],.95,'wall');
    const steel=surface('Oxidised roof steel',[.15,.15,.14],.54);
    model.materials[steel.index].pbrMetallicRoughness.metallicFactor=.68;
    function bricks(lo,hi,z,sign,lower=0){
      const width=.46,row=.12,gap=.009;
      for(let course=0;course*row<height-gap;course++){
        const y0=Math.max(lower,course*row+gap/2),y1=Math.min(height,(course+1)*row-gap/2);
        if(y1<=y0)continue;
        for(let i=0,x=lo-(course%2)*width/2;x<hi-gap;i++,x+=width){
          const l=Math.max(lo,x+gap/2),r=Math.min(hi,x+width-gap/2);
          const tint=.84+.16*Math.abs(Math.sin(i*71.3+course*18.2));
          if(r>l)panel(brick,'z',z+sign*.012,l,r,y0,y1,sign,()=>tint);
        }
      }
    }
    for(const [lo,hi] of bands)bricks(lo,hi,back,-1);
    bricks(x0,x1,back,-1,aboveCabinet);
    bricks(left,right,front,1);
    for(let z=front+.62;z<back-.2;z+=1.65){
      panel(steel,'y',height-.13,left,right,z-.052,z+.052,-1);
      panel(steel,'z',z,left,right,height-.13,height,-1);
      panel(steel,'z',z+.008,left,right,height-.13,height,1);
    }
  }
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
  for(const x of jambs)panel(frame,'z',trimZ,x-bar/2,x+bar/2,sill,head,-1);
  for(const y of transoms)panel(frame,'z',trimZ,windowLeft,windowRight,y-bar/2,y+bar/2,-1);
  if(preset!=='loft'){
    const linen=surface('Sheer curtain',[.95,.91,.80],.97);
    const cloth=model.materials[linen.index];cloth.doubleSided=true;
    cloth.alphaMode='BLEND';cloth.pbrMetallicRoughness.baseColorFactor[3]=.76;
    for(const side of [-1,1]){
      const jamb=side<0?windowLeft:windowRight;
      function fold(u,v){
        const ripple=Math.sin(u*Math.PI*9+.28*v);
        return [jamb+side*((u-.65)*(.32+.036*v)),.025+(head+.07-.025)*v,
          back-.115-.028*ripple-.014*(1-v)*Math.sin(5*u)];
      }
      for(let i=0;i<32;i++)for(let j=0;j<5;j++){
        const u=i/32,v=j/5,pts=[fold(u,v),fold(u+1/32,v),fold(u+1/32,v+.2),fold(u,v+.2)];
        const a=pts[1][0]-pts[0][0],b=pts[1][2]-pts[0][2],len=Math.hypot(a,b);
        face(linen,pts,[b/len*side,0,-a/len*side],[[u,v],[u+1/32,v],[u+1/32,v+.2],[u,v+.2]]);
      }
    }
  }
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
  addSuiteFurniture({surface,panel,bounds,preset});
  appendArchitecture();
  function appendArchitecture(){
    const attr=(data,type,count,min,max)=>model.accessors.push({bufferView:append(data,34962),componentType:5126,type,count,...(min?{min,max}:{})})-1;
    const primitives=[];
    for(const {index,positions,normals,uv,lightUV,colors,indices} of groups.values()){
      const p=new Float32Array(positions),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      p.forEach((v,i)=>{const a=i%3;min[a]=Math.min(min[a],v);max[a]=Math.max(max[a],v);});
      const count=p.length/3;
      primitives.push({material:index,attributes:{POSITION:attr(p,'VEC3',count,min,max),NORMAL:attr(new Float32Array(normals),'VEC3',count),
        TEXCOORD_0:attr(new Float32Array(uv),'VEC2',count),
        ...(lightUV?{TEXCOORD_1:attr(new Float32Array(lightUV),'VEC2',count)}:{}),COLOR_0:attr(new Float32Array(colors),'VEC3',count)},
        indices:model.accessors.push({bufferView:append(new Uint16Array(indices),34963),componentType:5123,type:'SCALAR',count:indices.length})-1});
    }
    const mesh=model.meshes.push({name:preset==='studio'?'Studio architecture':'Bedroom architecture',primitives,extras:{previewOnly:true,roomPreset:preset}})-1;
    const node=model.nodes.push({name:preset==='studio'?'Fixed studio':'Fixed bedroom',mesh,extras:{previewOnly:true,roomPreset:preset}})-1;
    model.scenes[model.scene||0].nodes.push(node);
    return node;
  }
}
