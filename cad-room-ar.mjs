// CAD uses millimetres and a downward Y axis. Keep the complete posed assembly together.
import {partPose,rigidTransform} from './cad-face-sketch.mjs?v=350';
// Floor-space envelope in CAD millimetres, including tilted parts and their thickness.
export function seatingFootprint(parts,core){
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const part of parts){
    const transform=rigidTransform(partPose(part));
    for(const [x,y] of core.partVertices(part)){
      for(const z of [0,part.thickness??18]){
        const [px,py]=transform.point([x,y,z]);
        minX=Math.min(minX,px);maxX=Math.max(maxX,px);
        minY=Math.min(minY,py);maxY=Math.max(maxY,py);
      }
    }
  }
  return {width:maxX-minX,depth:maxY-minY};
}
export function roomGeometry(parts,core) {
  if(!parts.length||parts.length>256)throw Error('AR_PART_LIMIT');
  const outlines=[],bases=[],outlinesByKey=new Map(),basesByKey=new Map();
  function index(list,keys,value){
    const key=JSON.stringify(value);
    if(!keys.has(key)){keys.set(key,list.length);list.push(value);}
    return keys.get(key);
  }
  const mirror=([x,y,z])=>[x,-y,z];
  const items=[];
  for(const part of parts){
    const pose=partPose(part),transform=rigidTransform(pose);
    const basis=[[1,0,0],[0,1,0],[0,0,1]].map(axis=>mirror(transform.vector(axis)));
    const strap=part.finish==='webbing';
    const color=part.finishColor||part.faceColors?.front||(strap?'#4f6459':null);
    const outline=core.partVertices(part),thickness=part.thickness??18,basisIndex=index(bases,basesByKey,basis);
    function append(points,base,depth,finish,tint){
      if(items.length>=256)throw Error('AR_PART_LIMIT');
      items.push([index(outlines,outlinesByKey,points),basisIndex,mirror(transform.point([0,0,base])),depth,finish,tint]);
    }
    append(outline,0,thickness,strap?'upholstery':part.finish||part.material||(part.fabrication===false?'upholstery':'oak'),
      typeof color==='string'&&/^#[a-f0-9]{6}$/i.test(color)?color:null);
    if(!part.foamLayers?.length)continue;
    const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);
    const left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys);
    let stack=thickness;
    for(const [i,layer] of part.foamLayers.entries()){
      let footprint=outline;
      if(layer.shape==='rectangle')footprint=[[left,bottom],[right,bottom],[right,top],[left,top]];
      else if(layer.shape==='ellipse')footprint=Array.from({length:64},(_,k)=>{
        const a=k*Math.PI/32;
        return [(left+right+(right-left)*Math.cos(a))/2,(bottom+top+(top-bottom)*Math.sin(a))/2];
      });
      append(footprint,stack,layer.thickness,'foam',['#9cc2c2','#d1b087','#b0abcf','#a6bd91'][i%4]);
      stack+=layer.thickness;
    }
  }
  return {v:1,outlines,bases,items};
}
export function roomDataUrl(data,base){
  const bytes=new TextEncoder().encode(JSON.stringify(data));
  if(bytes.length>47000)throw Error('AR_SIZE_LIMIT');
  const url=new URL('mark-designer/web/room-ar.html',base);
  url.hash='model='+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  return url.href;
}
export function roomUrl(parts,core,base){return roomDataUrl(roomGeometry(parts,core),base);}
