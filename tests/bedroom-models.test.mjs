import test from 'node:test';
import assert from 'node:assert/strict';
import {wardrobeModels,inspectBay} from '../modules/cad/bedroom-models.mjs';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredWardrobe,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {wardrobeGalleryEntries,wardrobeGallerySpec} from '../modules/cad/bedroom-showroom.mjs';
import {serializeWardrobeDesign,parseWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';

test('raw and faced board stock survives reopening on both corner runs while preserving purchased doors and rails',()=>{
  const base={...defaultWardrobe(),returnWing:defaultReturnWing(),interiorFinish:'oak',exteriorFinish:'american-walnut'};
  base.bays[0].leafMaterials=['smoked-glass'];base.returnWing.bays[0].leafMaterials=['mirror'];
  const original=buildConfiguredWardrobe(base);
  for(const boardStock of ['raw-mdf','mdf','particleboard']){
    const reopened=parseWardrobeDesign(serializeWardrobeDesign({...base,boardStock}));
    assert.equal(reopened.boardStock,boardStock);assert.equal(reopened.interiorFinish,'oak');assert.equal(reopened.exteriorFinish,'american-walnut');
    const updated=buildConfiguredWardrobe(reopened);
    assert.equal(updated.length,original.length);
    for(const [index,p] of updated.entries()){
      const before=original[index];assert.equal(p.id,before.id);assert.deepEqual(p.pose,before.pose);
      if(['oak','american-walnut'].includes(before.finish)){
        assert.equal(p.finish,boardStock==='raw-mdf'?'raw-mdf':before.finish,p.id);
        assert.match(p.material,boardStock==='raw-mdf'?/^Raw MDF$/:boardStock==='mdf'?/^MDF · /:/^Particleboard · /,p.id);
      }else{
        assert.equal(p.finish,before.finish,p.id);assert.equal(p.material,before.material,p.id);
      }
    }
  }
});

test('MK-13 through MK-32 are independently editable models with distinct interiors, fronts and catalogue codes',()=>{
  const entries=wardrobeGalleryEntries(wardrobeModels).filter(m=>m.id.startsWith('modern-'));
  assert.deepEqual(entries.map(m=>m.code),Array.from({length:20},(_,i)=>'MK-'+(i+13)));
  const layouts=new Set();
  for(const entry of entries){
    const shape=entry.spec.bays.map(({moduleLayout,doors,leafMaterials,weight})=>[moduleLayout,doors,leafMaterials,weight]);
    const signature=JSON.stringify(shape);assert.ok(!layouts.has(signature),entry.code);layouts.add(signature);
    const original=structuredClone(entry.spec.bays),design=wardrobeGallerySpec(entry,'american-walnut');
    const saved=parseWardrobeDesign(serializeWardrobeDesign(design));
    assert.equal(saved.exteriorFinish,'american-walnut');assert.deepEqual(saved.bays,entry.spec.bays);
    const baseline=buildWardrobe(design),resized=buildWardrobe({...saved,width:saved.width+50});
    assert.equal(resized.find(p=>p.id==='base').width-baseline.find(p=>p.id==='base').width,50);
    saved.bays[0].weight+=.1;assert.deepEqual(entry.spec.bays,original);
  }
});

test('each wardrobe starting model builds in each language',()=>{
  for(const model of wardrobeModels){
    for(const [lang,name] of Object.entries(model.name)){
      assert.ok(name);assert.ok(buildWardrobe(model.spec,lang).length>3);
    }
  }
});
test('paired doors rotate in opposing directions and drawers travel together in preview only',()=>{
  const spec=structuredClone(wardrobeModels.find(m=>m.id==='twin').spec);
  spec.bays[1].doors=2;
  const parts=buildWardrobe(spec);
  const original=structuredClone(parts);
  const view=inspectBay(parts,1,{doors:true,drawers:true});
  const door=id=>view.find(p=>p.id==='bay-2-door-'+id);
  assert.equal(door(1).pose.rotation[2],-90);
  assert.equal(door(2).pose.rotation[2],90);
  const travel=parts.find(p=>p.id==='bay-2-drawer-1-bottom').height*.7;
  for(const [i,p] of parts.entries()){
    if(p.id.startsWith('bay-2-drawer-'))assert.equal(view[i].pose.origin[1],p.pose.origin[1]-travel);
    if(!p.id.startsWith('bay-2-'))assert.equal(view[i],p);
  }
  assert.deepEqual(parts,original);
});
