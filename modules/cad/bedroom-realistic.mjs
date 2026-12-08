import {makeCadAssemblyGlb} from '../../cad-assembly-glb.mjs?v=524';
import {finishes} from '../../cad-materials.mjs?v=535';
import {packRoomGlb} from '../../mark-designer/web/room-mesh-glb.mjs';

const materialRoot=new URL('../../assets/cad-materials/wardrobe/',import.meta.url);
const studioLight=new URL('../../mark-designer/web/showroom-materials/studio_small_09_1k.hdr',import.meta.url).href;
const surfaceMaps={color:'',orm:'-orm',normal:'-normal'};
const wood={
  plywood:{repeat:500,grain:'x'},
  oak:{repeat:1830,grain:'y'},
  'american-walnut':{repeat:1000,grain:'x'},
  'turkish-walnut':{repeat:1000,grain:'x'}
};
function linearColor(hex){
  return [0,2,4].map(i=>{
    const value=parseInt(hex.slice(i,i+2),16)/255;
    return value<=.04045?value/12.92:((value+.055)/1.055)**2.4;
  });
}
const orbit='155deg 77deg auto';
const labels=['Wardrobe in studio lighting','الخزانة بإضاءة الاستوديو','Stüdyo ışığında gardırop','Dressing sous éclairage studio','Шкаф при студийном освещении'];

function remapGrain(model,bin,primitive,part,profile,offset){
  const uv=model.accessors[primitive.attributes.TEXCOORD_0],view=model.bufferViews[uv.bufferView];
  const values=new Float32Array(bin.buffer,bin.byteOffset+view.byteOffset+(uv.byteOffset||0),uv.count*2);
  const [tileX,tileY]=finishes[part.finish].tile;
  // BuildMaterialMesh puts the two four-corner panel faces before the edge strips.
  // The grain follows the long direction on each face, and follows the perimeter on the edges.
  for(let i=0;i<uv.count;i++){
    let u=values[i*2]*tileX/profile.repeat,v=values[i*2+1]*tileY/profile.repeat;
    const grainAlongU=i>=8||part.width>=part.height;
    if(grainAlongU===(profile.grain==='y'))[u,v]=[v,u];
    values[i*2]=u+offset*.173%1;
    values[i*2+1]=v+offset*.281%1;
  }
}

// Sweep one continuous satin-metal pull in the local coordinates of the door's outer face.
// Its axes come from the already posed CAD panel, including the module's display/explode transform.
function doorPull(model,bin,part,panel,metal,append){
  const pos=model.accessors[panel.attributes.POSITION],view=model.bufferViews[pos.bufferView];
  const xyz=new Float32Array(bin.buffer,bin.byteOffset+view.byteOffset+(pos.byteOffset||0),pos.count*3);
  const corner=i=>Array.from(xyz.subarray(3*i,3*i+3));
  const origin=corner(4);
  function direction(a,b){
    const v=corner(b).map((n,i)=>n-xyz[a*3+i]),length=Math.hypot(...v);
    return v.map(n=>n/length);
  }
  const width=direction(4,5),height=direction(4,7),out=direction(0,4);
  const freeEdge=Math.min(38,part.width*.2),x=part.id.endsWith('-2')?freeEdge:part.width-freeEdge;
  const mid=Math.min(1050,part.height*.5),half=Math.min(110,part.height*.2),bend=12,radius=6;
  const low=mid-half,high=mid+half,stand=24;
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
      colors.push(106,80,57,255); // Linear vertex tint over the shared satin aluminium base.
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
  return {attributes,indices:index,material:metal,extras:{accessory:'display-pull',partId:part.id}};
}

// Keep actual CAD transforms, independent part meshes and metre units. Each photographed
// surface carries one shared set of embedded maps, regardless of the number of panels.
export function makeRealisticWardrobeGlb(parts,core,textures){
  const base=makeCadAssemblyGlb(parts,core),reader=new DataView(base.buffer,base.byteOffset,base.byteLength);
  const jsonSize=reader.getUint32(12,true);
  const model=JSON.parse(new TextDecoder().decode(base.subarray(20,20+jsonSize)));
  const bin=base.subarray(28+jsonSize);
  const chunks=[{offset:0,bytes:bin}];
  let size=bin.length;
  model.materials=[];model.images=[];model.textures=[];
  model.samplers=[{wrapS:10497,wrapT:10497,magFilter:9729,minFilter:9987}];
  const materialIndex=new Map();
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
    }else if(finishes[key]?.solid){
      item={name:key,pbrMetallicRoughness:{baseColorFactor:[...linearColor(finishes[key].color.slice(1)),1],metallicFactor:0,roughnessFactor:finishes[key].roughness}};
    }else{
      const maps=textures.get(key);
      if(!wood[key]||!maps)throw Error('WARDROBE_TEXTURE');
      const baseColorTexture={index:appendMap(maps.color)},orm=appendMap(maps.orm);
      item={name:key,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],baseColorTexture,
        metallicFactor:0,roughnessFactor:1,metallicRoughnessTexture:{index:orm}},
        occlusionTexture:{index:orm,strength:.6},normalTexture:{index:appendMap(maps.normal),scale:.65}};
    }
    const index=model.materials.push(item)-1;
    materialIndex.set(key,index);
    return index;
  }
  for(const [i,part] of parts.entries()){
    const mesh=model.meshes[i],key=part.finish||'aluminium';
    if(mesh?.primitives.length!==1)throw Error('WARDROBE_MESH');
    mesh.name=part.name;
    const primitive=mesh.primitives[0];primitive.material=material(key);
    if(wood[key])remapGrain(model,bin,primitive,part,wood[key],i);
    if(/^bay-\d+-door-[12]$/.test(part.id))mesh.primitives.push(doorPull(model,bin,part,primitive,material('aluminium'),append));
  }
  return packRoomGlb(model,chunks,size);
}

function configureLighting(viewer,lighting){
  const soft=lighting==='soft';
  viewer.setAttribute('environment-image',soft?'neutral':studioLight);
  viewer.setAttribute('exposure',soft?'1.06':'1');
  viewer.setAttribute('shadow-intensity',soft?'.66':'1.05');
  viewer.setAttribute('shadow-softness',soft?'1':'.72');
}

export function mountRealisticWardrobe(host,core,lang='en'){
  const cache=new Map(),life=new AbortController();
  let lighting='studio',sequence=0,loaded=null,pending=null,stopWaiting=null;
  function discard(item){
    if(!item)return;
    item.viewer.remove();URL.revokeObjectURL(item.url);
  }
  function textureSet(key){
    if(!wood[key])throw Error('WARDROBE_TEXTURE');
    if(!cache.has(key)){
      const request=Promise.all(Object.entries(surfaceMaps).map(async([slot,suffix])=>{
        const response=await fetch(new URL(key+suffix+'.jpg',materialRoot),{signal:life.signal,mode:'same-origin',redirect:'error'});
        if(!response.ok)throw Error('WARDROBE_TEXTURE');
        return [slot,new Uint8Array(await response.arrayBuffer())];
      })).then(Object.fromEntries).catch(error=>{cache.delete(key);throw error;});
      cache.set(key,request);
    }
    return cache.get(key);
  }
  function current(id){return !life.signal.aborted&&sequence===id&&host.isConnected;}
  function update(parts){
    const id=++sequence;
    stopWaiting?.();discard(pending);pending=null;
    if(!current(id))return Promise.resolve();
    const signature=JSON.stringify(parts);
    if(loaded?.signature===signature)return Promise.resolve();
    return new Promise((resolve,reject)=>{
      let done=false,drawFrame=0,start;
      function finish(error){
        if(done)return;
        done=true;clearTimeout(timer);clearTimeout(start);cancelAnimationFrame(drawFrame);
        if(sequence===id){stopWaiting=null;if(error){discard(pending);pending=null;}}
        if(error&&current(id))reject(error);else resolve();
      }
      const timer=setTimeout(()=>finish(Error('WARDROBE_RENDER_TIMEOUT')),30000);
      stopWaiting=()=>finish();
      start=setTimeout(async()=>{
        try{
          const keys=[...new Set(parts.map(p=>p.finish).filter(key=>Object.hasOwn(wood,key)))];
          const [,textures]=await Promise.all([
            import('../../mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js'),
            Promise.all(keys.map(async k=>[k,await textureSet(k)]))
          ]);
          if(done||!current(id)){finish();return;}
          const component=customElements.get('model-viewer');
          if(!component)throw Error('WARDROBE_RENDER_ENGINE');
          const glb=makeRealisticWardrobeGlb(parts,core,new Map(textures));
          const viewer=host.ownerDocument.createElement('model-viewer');
          viewer.dataset.wardrobeRenderer='';viewer.dataset.state='loading';
          viewer.style.cssText='display:block;position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none;--poster-color:transparent;';
          for(const [k,v] of Object.entries({'camera-controls':'','loading':'eager','interaction-prompt':'none',
            'touch-action':'pan-y','camera-orbit':orbit,'field-of-view':'30deg','min-camera-orbit':'auto 5deg 24%',
            'max-camera-orbit':'auto 175deg 300%','tone-mapping':'aces','alt':labels[Math.max(0,['en','ar','tr','fr','ru'].indexOf(lang))]}))viewer.setAttribute(k,v);
          if(matchMedia('(prefers-reduced-motion: reduce)').matches)viewer.interpolationDecay=0;
          configureLighting(viewer,lighting);
          const item={viewer,signature,url:URL.createObjectURL(new Blob([glb],{type:'model/gltf-binary'}))};
          pending=item;viewer.tabIndex=-1;
          viewer.addEventListener('error',()=>{
            if(loaded===item&&!life.signal.aborted){loaded.viewer.dataset.state='error';host.dispatchEvent(new Event('wardrobe-preview-error'));}
            else if(pending===item)finish(Error('WARDROBE_RENDER_FAILED'));
          });
          viewer.addEventListener('load',()=>{
            if(!current(id)||pending!==item||done){finish();return;}
            // Keep the inspection viewpoint through finish and layout edits. The
            // assembly exporter re-centres each model, so scale pan by the new extents.
            if(loaded){
              const prior=loaded.viewer,previous=prior.getCameraOrbit(),target=prior.getCameraTarget();
              const before=prior.getDimensions(),after=viewer.getDimensions();
              const scale=Math.hypot(after.x,after.y,after.z)/Math.hypot(before.x,before.y,before.z);
              if(Number.isFinite(scale)&&scale>0){
                viewer.cameraOrbit=previous.theta+'rad '+previous.phi+'rad '+previous.radius*scale+'m';
                viewer.fieldOfView=prior.getFieldOfView()+'deg';
                viewer.cameraTarget=['x','y','z'].map(axis=>target[axis]*after[axis]/before[axis]+'m').join(' ');
                viewer.jumpCameraToGoal();
              }
            }
            drawFrame=requestAnimationFrame(()=>{drawFrame=requestAnimationFrame(()=>{
              if(current(id)&&pending===item&&!done){
                discard(loaded);loaded=item;pending=null;
                viewer.style.opacity='1';viewer.style.pointerEvents='auto';viewer.tabIndex=0;viewer.dataset.state='ready';
              }
              finish();
            });});
          },{once:true});
          host.append(viewer);viewer.src=item.url;
        }catch(error){finish(error);}
      },loaded?60:0);
    });
  }
  function setLighting(mode){
    lighting=mode==='soft'?'soft':'studio';
    for(const item of [loaded,pending])if(item)configureLighting(item.viewer,lighting);
  }
  function fit(){
    if(loaded){loaded.viewer.cameraTarget='auto auto auto';loaded.viewer.cameraOrbit=orbit;loaded.viewer.fieldOfView='30deg';}
  }
  function zoom(factor){
    const v=loaded?.viewer;if(!v||!Number.isFinite(factor)||factor<=0)return;
    const {theta,phi,radius}=v.getCameraOrbit();
    v.cameraOrbit=theta+'rad '+phi+'rad '+radius/factor+'m';
  }
  return {update,setLighting,fit,zoom,destroy(){
    life.abort();sequence++;stopWaiting?.();stopWaiting=null;
    discard(pending);discard(loaded);pending=loaded=null;cache.clear();
  }};
}
