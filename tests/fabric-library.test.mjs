import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fabricFile} from '../mark-designer/web/fabric-glb.mjs';
import {fabrics,fabricTargets} from '../mark-designer/web/fabric-catalog.mjs';
const root=new URL('../',import.meta.url);
const manifest=async file=>{
  const bytes=Buffer.from(await file.arrayBuffer());
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  return JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
};
test('all fourteen scanned PBR materials have local JPEG maps, swatches and five localized names',async()=>{
  assert.equal(fabrics.length,14);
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
