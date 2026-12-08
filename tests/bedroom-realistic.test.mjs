import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import core from '../cad-core.js';
import {makeCadAssemblyGlb} from '../cad-assembly-glb.mjs';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';
import {defaultWardrobe,buildWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';

function maps(keys){
  return new Map(keys.map(key=>[key,Object.fromEntries([['color',''],['orm','-orm'],['normal','-normal']].map(([slot,suffix])=>
    [slot,readFileSync(new URL('../assets/cad-materials/wardrobe/'+key+suffix+'.jpg',import.meta.url))]))]));
}
function unpack(bytes){
  const jsonLength=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(12,true);
  return {model:JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jsonLength))),bin:bytes.subarray(28+jsonLength)};
}
function data(asset,accessor){
  const a=asset.model.accessors[accessor],v=asset.model.bufferViews[a.bufferView];
  return asset.bin.subarray(v.byteOffset,v.byteOffset+v.byteLength);
}
test('real wardrobe uses registered PBR surface maps once per finish and exact native poses/geometry',()=>{
  for(const pair of [['plywood','oak'],['american-walnut','turkish-walnut']]){
    const spec={...defaultWardrobe(),interiorFinish:pair[0],exteriorFinish:pair[1]};
    const parts=buildWardrobe(spec);
    const textures=maps(pair),real=unpack(makeRealisticWardrobeGlb(parts,core,textures));
    const base=unpack(makeCadAssemblyGlb(parts,core));
    assert.equal(real.model.images.length,6);
    assert.equal(real.model.materials.length,3);
    assert.equal(real.model.meshes.length,parts.length);
    for(const [i,part] of parts.entries()){
      const mesh=real.model.meshes[i],p=mesh.primitives[0],baseP=base.model.meshes[i].primitives[0];
      assert.deepEqual(data(real,p.attributes.POSITION),data(base,baseP.attributes.POSITION));
      assert.deepEqual(data(real,p.attributes.NORMAL),data(base,baseP.attributes.NORMAL));
      assert.equal(mesh.name,part.name);
      const mat=real.model.materials[p.material],pbr=mat.pbrMetallicRoughness;
      if(part.fabrication===false){
        assert.equal(mat.name,'aluminium');assert.equal(pbr.metallicFactor,1);
        assert.equal(pbr.baseColorTexture,undefined);
      }else{
        assert.equal(mat.name,part.finish);
        assert.deepEqual(pbr.baseColorFactor,[1,1,1,1]);assert.equal(pbr.metallicFactor,0);
        for(const [slot,ref] of [['color',pbr.baseColorTexture],['orm',pbr.metallicRoughnessTexture],['normal',mat.normalTexture]]){
          const map=real.model.images[real.model.textures[ref.index].source];
          const v=real.model.bufferViews[map.bufferView];
          assert.equal(map.mimeType,'image/jpeg');
          assert.equal(Buffer.compare(real.bin.subarray(v.byteOffset,v.byteOffset+v.byteLength),textures.get(mat.name)[slot]),0);
        }
        assert.equal(mat.occlusionTexture.index,pbr.metallicRoughnessTexture.index);
      }
    }
  }
});
test('texture grain follows the long face axis and photographs repeat at nominal physical size',()=>{
  for(const [finish,repeat,grain] of [['oak',1830,1],['plywood',500,0],['american-walnut',1000,0],['turkish-walnut',1000,0]]){
    const parts=buildWardrobe({...defaultWardrobe(),interiorFinish:finish,exteriorFinish:finish});
    const real=unpack(makeRealisticWardrobeGlb(parts,core,maps([finish])));
    for(const id of ['top','bay-1-door-1']){
      const index=parts.findIndex(p=>p.id===id),p=parts[index];
      const uvBytes=data(real,real.model.meshes[index].primitives[0].attributes.TEXCOORD_0);
      const uv=new Float32Array(uvBytes.buffer,uvBytes.byteOffset,uvBytes.byteLength/4);
      const along=p.width>p.height?1:3;
      assert.ok(Math.abs(Math.abs(uv[along*2+grain]-uv[grain])-Math.max(p.width,p.height)/repeat)<1e-5);
      assert.ok(Math.abs(uv[along*2+1-grain]-uv[1-grain])<1e-6);
    }
  }
});
test('missing or malformed material maps fail instead of silently replacing a wood finish',()=>{
  const parts=buildWardrobe({...defaultWardrobe(),exteriorFinish:'oak'}),textures=maps(['plywood','oak']);
  assert.throws(()=>makeRealisticWardrobeGlb(parts,core,new Map()),/WARDROBE_TEXTURE/);
  textures.get('oak').normal=new Uint8Array(4);
  assert.throws(()=>makeRealisticWardrobeGlb(parts,core,textures),/WARDROBE_TEXTURE/);
});
