import {isSupplierColor} from '../../mark-designer/web/fabric-suppliers.mjs?v=524';
// Persist textile assignments by manufacturing part name; node indices change between stage GLBs.
import {fabrics} from '../../mark-designer/web/fabric-catalog.mjs?v=524';
import {fabricRegions,readFabricDocument} from '../../mark-designer/web/fabric-regions.mjs?v=524';
const byId=new Map(fabrics.map(f=>[f.id,f]));
const faces={U01:['inner','outer','edge'],U02:['top','bottom','edge'],U03:['top','bottom','edge'],U04:['front','back','edge'],U05:['front','back','edge']};
const allowedNode=v=>typeof v==='string'&&/^(?:U0[1-7]|N0[1-3]|Throw pillow [1-4])$/.test(v);
export function fabricAssignments(rows){
  if(rows===undefined)return {};
  if(!Array.isArray(rows)||rows.length>48)throw Error('Invalid upholstery');
  const seen=new Set(),values=[];
  for(const r of rows){
    if(!r||!allowedNode(r.node)||r.face!=='all'&&!faces[r.node]?.includes(r.face)||!byId.has(r.fabric)||
      r.supplier!=null&&!isSupplierColor(r.supplier)||r.tint!=null&&!(typeof r.tint==='string'&&/^#[0-9a-f]{6}$/i.test(r.tint)))throw Error('Invalid upholstery');
    const key=r.node+':'+r.face;if(seen.has(key))throw Error('Duplicate upholstery');seen.add(key);
    values.push({node:r.node,face:r.face,fabric:r.fabric,tint:r.tint?.toLowerCase()||null,...(r.supplier?{supplier:r.supplier}:{})});
  }
  return values.length?{upholstery:values}:{};
}
export function mergeFabrics(previous,updated){
  const changes=fabricAssignments(updated).upholstery||[];
  const kept=(previous||[]).filter(r=>!changes.some(newer=>r.node===newer.node&&(newer.face==='all'||newer.face===r.face)));
  return fabricAssignments([...kept,...changes]);
}
export async function dressArcFile(blob,assignments,signal){
  const {fabricFile}=await import('../../mark-designer/web/fabric-glb.mjs?v=524');
  let file=new File([blob],'wow-sofa.glb',{type:'model/gltf-binary'}),doc=await readFabricDocument(file);
  const nodes=new Map(doc.nodes.map((n,i)=>[n.name,i])),imageCache=new Map();
  for(const assignment of fabricAssignments(assignments).upholstery||[]){
    signal?.throwIfAborted();
    const i=nodes.get(assignment.node),node=doc.nodes[i];if(!node||!doc.scenes[doc.scene||0].nodes.includes(i))continue;
    const mesh=doc.meshes[node.mesh],part=mesh.primitives.find(p=>!p.extras?.markUpholsteryFace||assignment.face==='all'||p.extras.markUpholsteryFace===assignment.face);
    if(!part)continue;
    const base=doc.materials[part.material].extras?.markFabricBase??part.material,region='n'+i+(assignment.face==='all'?'':':'+assignment.face);
    if(!fabricRegions(doc,base).some(o=>o.id===region))continue;
    file=await fabricFile(file,base,byId.get(assignment.fabric),async kind=>{
      const asset=assignment.fabric+'-'+kind+'.jpg';
      if(!imageCache.has(asset))imageCache.set(asset,fetch(new URL('../../mark-designer/web/fabric-library/'+asset,import.meta.url),{signal}).then(async response=>{
        if(!response.ok)throw Error('Fabric unavailable');return new Uint8Array(await response.arrayBuffer());
      }));
      return imageCache.get(asset);
    },{region,tint:assignment.tint,supplier:assignment.supplier});
    doc=await readFabricDocument(file);
  }
  return file;
}
