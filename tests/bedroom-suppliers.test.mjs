import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import core from '../cad-core.js';
import {isWoodStock} from '../cad-sheet-layout.mjs';
import {supplierFinishes,supplierNames} from '../modules/cad/bedroom-suppliers.mjs';
import {buildWardrobe,defaultWardrobe,wardrobeFinishes} from '../modules/cad/bedroom-wardrobe.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {loadWardrobeTextureSet,makeRealisticWardrobeGlb,wardrobeWoodKeys} from '../modules/cad/bedroom-realistic.mjs';
import {smartRoomAppearance} from '../modules/cad/bedroom-smart-room.mjs';
import {nextWardrobeMatch} from '../modules/cad/bedroom-palettes.mjs';

test('supplier decors retain identity through wardrobe and native CAD files, machining stock and both lighting periods',()=>{
  const entries=Object.entries(supplierFinishes);
  assert.equal(entries.length,9);
  assert.deepEqual(new Set(entries.map(([,f])=>f.supplier)),new Set(['starwood','yildiz']));
  for(const [i,[id,decor]] of entries.entries()){
    assert.ok(wardrobeFinishes.includes(id));
    assert.ok(isWoodStock({finish:id,material:decor.label}));
    const inside=entries[(i+1)%entries.length][0];
    const spec={...defaultWardrobe(),exteriorFinish:id,interiorFinish:inside,backFinish:inside,boardStock:'mdf'};
    assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec,'Wardrobe')),spec);
    const parts=buildWardrobe(spec,'ar');
    const native={...core.emptyProject('Test'),parts};
    assert.deepEqual(core.parseProject(core.exportProject(native)).parts,parts);
    const base=parts.find(p=>p.id==='base');
    assert.equal(base.finish,id);assert.equal(parts.find(p=>p.id==='back').finish,inside);
    assert.ok(base.material.includes(decor.code)&&base.material.includes(supplierNames[decor.supplier])&&base.material.includes('MDF'));
    assert.notEqual(nextWardrobeMatch(inside,id),inside);
    for(const period of ['day','night'])assert.deepEqual(smartRoomAppearance(id,period),smartRoomAppearance(decor.color,period));
  }
});

test('supplier GLBs use bundled wood albedo with matching normal/ORM or a sampled solid color',async t=>{
  const requested=[];
  t.mock.method(globalThis,'fetch',async url=>{
    requested.push(url.pathname.split('/').pop());
    return new Response(await readFile(url));
  });
  for(const [key,decor] of Object.entries(supplierFinishes)){
    const parts=buildWardrobe({...defaultWardrobe(),exteriorFinish:key,interiorFinish:key});
    const maps=new Map();requested.length=0;
    for(const id of wardrobeWoodKeys(parts))maps.set(id,await loadWardrobeTextureSet(id));
    const bytes=makeRealisticWardrobeGlb(parts,core,maps);
    const len=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
    const json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+len)));
    const mat=json.materials.find(m=>m.name===key);
    assert.ok(mat);
    if(decor.grain){
      assert.deepEqual(requested,[key+'.jpg',decor.grain+'-orm.jpg',decor.grain+'-normal.jpg']);
      assert.ok(mat.normalTexture&&mat.pbrMetallicRoughness.baseColorTexture&&mat.pbrMetallicRoughness.metallicRoughnessTexture);
    }else{
      assert.deepEqual(requested,[]);
      assert.ok(mat.pbrMetallicRoughness.baseColorFactor.every(value=>value>=0&&value<=1));
    }
  }
});
