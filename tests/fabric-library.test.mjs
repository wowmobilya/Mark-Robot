import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fabricFile} from '../mark-designer/web/fabric-glb.mjs';
import {fabrics,upholsteryCollection,fabricTargets} from '../mark-designer/web/fabric-catalog.mjs';
const root=new URL('../',import.meta.url);
const manifest=async file=>{
  const bytes=Buffer.from(await file.arrayBuffer());
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  return JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
};
test('all twenty scanned PBR materials have local JPEG maps, swatches and five localized names',async()=>{
  assert.equal(fabrics.length,20);assert.equal(upholsteryCollection.length,13);
  for(const f of fabrics){
    assert.deepEqual(Object.keys(f.names),['ar','en','tr','fr','ru']);
    assert.ok(f.width>0&&f.height>0);
    for(const kind of ['color','arm','normal','swatch']){
      const data=await readFile(new URL('mark-designer/web/fabric-library/'+f.id+'-'+kind+'.jpg',root));
      assert.equal(data.readUInt16BE(0),0xffd8);
    }
  }
});
test('only the chosen material receives maps, its geometry remains intact and repeat applies once',async()=>{
  for(const [path,index] of [['mark-designer/web/examples/linen-sofa.glb',0],['workshop-models/MUATAZ-ARC-01/preview/muataz-arc-01.glb',4]]){
    const bytes=await readFile(new URL(path,root)),source=new File([bytes],'design.glb');
    const original=await manifest(source);
    const fabric=fabrics.find(f=>f.id==='gingham_check');
    const load=async kind=>new Uint8Array(await readFile(new URL('mark-designer/web/fabric-library/'+fabric.id+'-'+kind+'.jpg',root)));
    const changed=await fabricFile(source,index,fabric,load),d=await manifest(changed);
    const again=await fabricFile(changed,index,fabric,()=>{throw Error('duplicate texture load');});
    assert.equal(again.size,changed.size);assert.equal(again.name,'design-finish.glb');
    assert.deepEqual(original.nodes,d.nodes);
    const b=Buffer.from(await changed.arrayBuffer()),sourcePos=28+bytes.readUInt32LE(12),pos=28+b.readUInt32LE(12);
    assert.ok(b.subarray(pos,pos+original.buffers[0].byteLength).equals(bytes.subarray(sourcePos,sourcePos+original.buffers[0].byteLength)));
    for(const [i,m] of d.materials.entries())if(i!==index)assert.deepEqual(m,original.materials[i]);
    for(const mesh of d.meshes)for(const p of mesh.primitives)if(p.material===index)assert.notEqual(p.attributes.TEXCOORD_0,undefined);
  }
});
test('timber/metal are excluded from upholstery choices, and unlocked generic materials remain available',()=>{
 const materials=['Walnut','powder-coated steel','ivory_fabric','Material_1'].map(name=>({name,isActive:true,isLoaded:true}));
 assert.deepEqual(fabricTargets(materials).map(m=>m.index),[2,3]);
});
test('ARC shell inner and outer triangles retain independent dyes and cloth without changing topology or other panel surfaces',async()=>{
  const {fabricRegions,activeRegionFinish}=await import('../mark-designer/web/fabric-regions.mjs');
  const bytes=await readFile(new URL('workshop-models/MUATAZ-ARC-01/preview/muataz-arc-01.glb',root));
  const initial=new File([bytes],'ARC.glb'),original=await manifest(initial),source=4;
  const inner=fabricRegions(original,source,'ar').find(o=>o.name.includes('الوجه الداخلي'));
  const outer=fabricRegions(original,source,'tr').find(o=>o.name.includes('Dış yüz'));
  assert.ok(inner&&outer);
  const apply=(file,area,id,tint)=>fabricFile(file,source,fabrics.find(f=>f.id===id),
    async kind=>new Uint8Array(await readFile(new URL('mark-designer/web/fabric-library/'+id+'-'+kind+'.jpg',root))),{region:area.id,tint});
  const first=await apply(initial,outer,'polar_fleece','#405040'),second=await apply(first,inner,'curly_teddy_natural','#b8a693'),out=await manifest(second);
  const shell=out.meshes[12].primitives;
  assert.equal(shell.length,3);assert.equal(shell.reduce((sum,p)=>sum+out.accessors[p.indices].count,0),original.accessors[original.meshes[12].primitives[0].indices].count);
  const face=k=>out.materials[shell.find(p=>p.extras.markUpholsteryFace===k).material];
  assert.equal(face('outer').extras.markUpholstery,'polar_fleece');assert.equal(face('inner').extras.markDye,'#b8a693');
  assert.deepEqual(face('edge'),original.materials[source]);
  assert.deepEqual(out.meshes[13],original.meshes[13]);assert.deepEqual(out.nodes,original.nodes);
  assert.notDeepEqual(face('outer').pbrMetallicRoughness.baseColorFactor,face('inner').pbrMetallicRoughness.baseColorFactor);
  assert.equal(out.images.length-(original.images||[]).length,6);
  const refreshed=await apply(second,inner,'curly_teddy_natural','#303040'),redyed=await manifest(refreshed);
  assert.equal(redyed.images.length,out.images.length);assert.equal(redyed.materials.length,out.materials.length);
  assert.deepEqual(redyed.meshes,out.meshes);
  const reset=await apply(refreshed,{id:'n12'},'polar_fleece','#d8cdc0'),flat=await manifest(reset);
  assert.equal(activeRegionFinish(flat,source,inner.id).markDye,'#d8cdc0');
  assert.equal(activeRegionFinish(flat,source,outer.id).markDye,'#d8cdc0');

});
