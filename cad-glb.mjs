import {cutRearRebate as cutBackPanelSeat} from './cad-rear-rebate.mjs?v=592';
import {finishes} from './cad-materials.mjs?v=591';
import {buildDrilledPanel} from './cad-bore-preview.mjs';
import earcut from './vendor/earcut/earcut.mjs';
import {sketchWorldPoints} from './cad-face-sketch.mjs';
import {packRoomGlb} from './mark-designer/web/room-mesh-glb.mjs';

// CAD coordinates are millimetres in the XY plane. glTF is Y-up in metres.
export function buildMaterialMesh(outline, thickness, material, textureBytes, faceSketches = [], faceColors = {}, foamLayers = [], baseTint, holes = [], blind = [], explodedEdges, backPanelSeat) {
  if (!Number.isFinite(thickness) || thickness <= 0) throw Error('Invalid thickness');
  const points = outline.filter((p, i) => !i || Math.hypot(p[0]-outline[i-1][0], p[1]-outline[i-1][1]) > 1e-8);
  if (points.length > 1 && Math.hypot(points[0][0]-points.at(-1)[0], points[0][1]-points.at(-1)[1]) < 1e-8) points.pop();
  const n = points.length;
  const area = points.reduce((sum,[x,y],i) => sum + x*points[(i+1)%n][1] - y*points[(i+1)%n][0], 0);
  if (n < 3 || !Number.isFinite(area) || !area) throw Error('Invalid outline');
  if (area < 0) points.reverse();
  const segments=48;
  const bores=holes.map(({x,y,diameter})=>{
    if(![x,y,diameter].every(Number.isFinite)||diameter<=0)throw Error('Invalid bore');
    // Clockwise interior loops give the cylindrical walls inward-facing normals.
    return Array.from({length:segments},(_,i)=>{
      const angle=-2*Math.PI*i/segments;
      return [x+diameter/2*Math.cos(angle),y+diameter/2*Math.sin(angle)];
    });
  });
  const rings=[points,...bores],capPoints=rings.flat(),capSize=capPoints.length;
  const caps = earcut(capPoints.flat(),bores.map((_,i)=>n+i*segments));
  if (!caps.length) throw Error('Invalid mesh');
  const finish=finishes[material]||finishes.oak,[tileWidth,tileHeight]=finish.tile;
  const needsDrilledFaces=explodedEdges&&(holes.length||blind.length||explodedEdges.length)||backPanelSeat&&blind.length;
  const drilled=needsDrilledFaces&&buildDrilledPanel(points,thickness,holes,blind,explodedEdges??[],[tileWidth,tileHeight]);
  const {positions,uv,normals,indices}=drilled||{positions:[],uv:[],normals:[],indices:[]};
  function flat(ring,z,sign){
    const start=positions.length/3;
    for(const [x,y] of ring){
      positions.push(x/1000,z/1000,-y/1000);uv.push(x/tileWidth,y/tileHeight);normals.push(0,sign,0);
    }
    return start;
  }
  const pockets=blind.map(op=>({...op,ring:Array.from({length:32},(_,i)=>{
    const angle=-2*Math.PI*i/32, radius=op.diameter/2;
    return [op.x+radius*Math.cos(angle),op.y+radius*Math.sin(angle)];
  })}));
  function cutFace(z,sign){
    const openings=pockets.filter(op=>op.face===(sign===1?'top':'bottom')).map(op=>op.ring);
    const face=capPoints.concat(...openings);
    const triangles=earcut(face.flat(),[...bores.map((_,i)=>n+i*segments),...openings.map((_,i)=>capSize+i*32)]);
    const start=flat(face,z,sign);
    for(let i=0;i<triangles.length;i+=3){
      const [a,b,c]=triangles.slice(i,i+3);
      indices.push(...(sign===1?[a,b,c]:[c,b,a]).map(index=>start+index));
    }
  }
  if(!drilled){
    if(pockets.length){
      cutFace(0,-1);cutFace(thickness,1);
    }else{
      flat(capPoints,0,-1);flat(capPoints,thickness,1);
      for(let i=0;i<caps.length;i+=3){
        const [a,b,c]=caps.slice(i,i+3);indices.push(c,b,a,a+capSize,b+capSize,c+capSize);
      }
    }
    function walls(ring,low,high){
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length],offset=positions.length/3;
        const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
        for(const [p,z,u] of [[a,low,0],[b,low,length],[b,high,length],[a,high,0]]){
          positions.push(p[0]/1000,z/1000,-p[1]/1000);uv.push(u/tileWidth,z/tileHeight);
          normals.push((b[1]-a[1])/length,0,(b[0]-a[0])/length);
        }
        indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
      }
    }
    for(const ring of rings)walls(ring,0,thickness);
    for(const op of pockets){
      const top=op.face==='top',floor=top?thickness-op.depth:op.depth;
      walls(op.ring,top?floor:0,top?thickness:floor);
      const start=flat(op.ring,floor,top?1:-1),floorIndices=earcut(op.ring.flat());
      for(let i=0;i<floorIndices.length;i+=3){
        const [a,b,c]=floorIndices.slice(i,i+3);
        indices.push(...(top?[a,b,c]:[c,b,a]).map(index=>start+index));
      }
    }
  }
  const machining=backPanelSeat?cutBackPanelSeat({positions,normals,uv,indices},points,thickness,backPanelSeat,[tileWidth,tileHeight]):null;
  const triangles=machining?.indices??indices;
  const chunks=[],views=[];let binSize=0;
  function append(array,target) {
    const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
    chunks.push({offset:binSize,bytes});
    views.push({buffer:0,byteOffset:binSize,byteLength:bytes.length,...(target?{target}:{})});
    binSize+=Math.ceil(bytes.length/4)*4;return views.length-1;
  }
  const pos=new Float32Array(positions),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  pos.forEach((v,i)=>{const axis=i%3;min[axis]=Math.min(min[axis],v);max[axis]=Math.max(max[axis],v);});
  const tint=/^#[a-f0-9]{6}$/i.test(baseTint)?baseTint:finish.color;
  const channel=i=>{const n=parseInt(tint.slice(i,i+2),16)/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;};
  const color=textureBytes?[1,1,1,1]:[channel(1),channel(3),channel(5),1];
  const pbr={baseColorFactor:color,metallicFactor:finish.metallic??0,roughnessFactor:finish.roughness};
  const gltf={asset:{version:'2.0',generator:'Mark CAD'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0,TEXCOORD_0:1},indices:2,material:0}]}],
    materials:[{name:material,pbrMetallicRoughness:pbr}],bufferViews:views,accessors:[
      {bufferView:append(pos,34962),componentType:5126,count:pos.length/3,type:'VEC3',min,max},
      {bufferView:append(new Float32Array(uv),34962),componentType:5126,count:uv.length/2,type:'VEC2'},
      {bufferView:append(new Uint32Array(triangles),34963),componentType:5125,count:triangles.length,type:'SCALAR'}]};
  gltf.meshes[0].primitives[0].attributes.NORMAL=gltf.accessors.length;
  gltf.accessors.push({bufferView:append(new Float32Array(normals),34962),componentType:5126,count:normals.length/3,type:'VEC3'});
  if (textureBytes) {
    gltf.images=[{bufferView:append(textureBytes),mimeType:'image/jpeg'}];gltf.textures=[{source:0}];pbr.baseColorTexture={index:0};
  }
  if(Object.keys(faceColors).length){
    const groups=new Map();
    function addTriangles(face,start,count){
      const color=faceColors[face]||'';
      if(!groups.has(color))groups.set(color,[]);
      const group=groups.get(color);
      const first=machining?machining.offsets[start/3]:start;
      const end=machining?machining.offsets[(start+count)/3]:start+count;
      for(let i=first;i<end;i++)group.push(triangles[i]);
    }
    if(drilled){
      for(const group of drilled.groups){
        let face=group.face;
        if(face.startsWith('side:')&&area<0){
          const edge=Number(face.slice(5));
          face='side:'+outline.indexOf(points[(edge+1)%n]);
        }
        addTriangles(face,group.start,group.count);
      }
    }else{
      for(let i=0;i<caps.length;i+=3){
        addTriangles('bottom',i*2,3);addTriangles('top',i*2+3,3);
      }
      for(let i=0;i<n;i++){
        const start=area<0?points[(i+1)%n]:points[i];
        let edge=outline.indexOf(start);
        while(Math.hypot(outline[(edge+1)%outline.length][0]-start[0],outline[(edge+1)%outline.length][1]-start[1])<=1e-8)edge=(edge+1)%outline.length;
        addTriangles('side:'+edge,caps.length*2+i*6,6);
      }
      // New interior walls show the cut core material, independently of paint on either cap.
      if(bores.length)addTriangles('bore',caps.length*2+n*6,bores.length*segments*6);
    }
    if(machining){
      const cutCore=groups.get('')||[];groups.set('',cutCore);
      cutCore.push(...triangles.slice(machining.offsets.at(-1)));
    }
    const attributes=gltf.meshes[0].primitives[0].attributes;
    gltf.meshes[0].primitives=[];
    for(const [hex,triangles] of groups){
      let materialIndex=0;
      if(hex){
        const linear=[1,3,5].map(i=>{
          const value=parseInt(hex.slice(i,i+2),16)/255;
          return value<=.04045?value/12.92:((value+.055)/1.055)**2.4;
        });
        materialIndex=gltf.materials.push({name:hex,pbrMetallicRoughness:{baseColorFactor:[...linear,1],metallicFactor:0,roughnessFactor:finish.roughness}})-1;
      }
      const accessor=gltf.accessors.push({bufferView:append(new Uint32Array(triangles),34963),componentType:5125,count:triangles.length,type:'SCALAR'})-1;
      gltf.meshes[0].primitives.push({attributes,indices:accessor,material:materialIndex});
    }
  }
  if(faceSketches.length){
    gltf.materials.push({name:'Surface sketch',pbrMetallicRoughness:{baseColorFactor:[0.12,0.23,0.25,1],metallicFactor:0,roughnessFactor:1}});
    for(const sketch of faceSketches){
      const line=sketchWorldPoints(sketch,outline,thickness).map(([x,y,z])=>[x/1000,z/1000,-y/1000]);
      const data=new Float32Array(line.flat());
      const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      data.forEach((n,i)=>{min[i%3]=Math.min(min[i%3],n);max[i%3]=Math.max(max[i%3],n);});
      const accessor=gltf.accessors.length;
      gltf.accessors.push({bufferView:append(data,34962),componentType:5126,count:line.length,type:'VEC3',min,max});
      gltf.meshes[0].primitives.push({attributes:{POSITION:accessor},mode:3,material:gltf.materials.length-1});
    }
  }
  // All foam plies lie in the local XY outline and stack above the core.
  let foamBase=thickness;
  for(const [i,layer] of foamLayers.entries()){
    const x0=min[0]*1000,x1=max[0]*1000,y0=-max[2]*1000,y1=-min[2]*1000;
    const shape=layer.shape==='part'?points:layer.shape==='rectangle'?[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]:
      Array.from({length:64},(_,k)=>{const angle=2*Math.PI*k/64;return [(x0+x1+(x1-x0)*Math.cos(angle))/2,(y0+y1+(y1-y0)*Math.sin(angle))/2];});
    const base=foamBase/1000,top=(foamBase+layer.thickness)/1000;
    const colors=[[0.61,0.76,0.76,1],[0.82,0.69,0.53,1],[0.69,0.67,0.81,1],[0.65,0.74,0.57,1]];
    const xyz=[],norm=[],cap=earcut(shape.flat());
    function vertex(idx,h,n){const [x,y]=shape[idx];xyz.push(x/1000,h,-y/1000);norm.push(...n);}
    for(let j=0;j<cap.length;j+=3){
      for(const k of [cap[j],cap[j+1],cap[j+2]])vertex(k,top,[0,1,0]);
      for(const k of [cap[j+2],cap[j+1],cap[j]])vertex(k,base,[0,-1,0]);
    }
    for(let j=0;j<shape.length;j++){
      const k=(j+1)%shape.length,dx=shape[k][0]-shape[j][0],dy=shape[k][1]-shape[j][1],d=Math.hypot(dx,dy);
      if(!d)continue;
      const n=[dy/d,0,dx/d];
      for(const [v,h] of [[j,base],[k,base],[k,top],[j,base],[k,top],[j,top]])vertex(v,h,n);
    }
    const positions=new Float32Array(xyz),normal=new Float32Array(norm),pMin=[Infinity,Infinity,Infinity],pMax=[-Infinity,-Infinity,-Infinity];
    positions.forEach((v,index)=>{const a=index%3;pMin[a]=Math.min(pMin[a],v);pMax[a]=Math.max(pMax[a],v);});
    const positionId=gltf.accessors.push({bufferView:append(positions,34962),componentType:5126,count:positions.length/3,type:'VEC3',min:pMin,max:pMax})-1;
    const normalId=gltf.accessors.push({bufferView:append(normal,34962),componentType:5126,count:normal.length/3,type:'VEC3'})-1;
    const materialId=gltf.materials.push({name:layer.material,pbrMetallicRoughness:{baseColorFactor:colors[i%colors.length],roughnessFactor:1,metallicFactor:0}})-1;
    const mesh=gltf.meshes.push({name:layer.material,primitives:[{attributes:{POSITION:positionId,NORMAL:normalId},material:materialId}]})-1;
    gltf.scenes[0].nodes.push(gltf.nodes.push({mesh,name:layer.material})-1);
    foamBase+=layer.thickness;
  }
  return {gltf,chunks,binSize};
}

export function makeMaterialGlb(...args) {
  const {gltf,chunks,binSize}=buildMaterialMesh(...args);
  return packRoomGlb(gltf,chunks,binSize);
}
