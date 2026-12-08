import test from 'node:test';
import assert from 'node:assert/strict';
import {wardrobeModels,inspectBay} from '../modules/cad/bedroom-models.mjs';
import {buildWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';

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
