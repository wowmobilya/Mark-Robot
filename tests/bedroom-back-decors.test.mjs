import test from 'node:test';
import assert from 'node:assert/strict';
import {backDecors,findBackDecor,wardrobeBackDecors} from '../modules/cad/bedroom-back-decors.mjs';
import {supplierFinishes} from '../modules/cad/bedroom-suppliers.mjs';

test('painted back decors have distinct keys, explicit provenance and no stock-thickness assumption',()=>{
  assert.equal(backDecors.length,8);
  assert.equal(Object.keys(wardrobeBackDecors).length,backDecors.length);
  for(const decor of backDecors){
    assert.equal(findBackDecor(decor.id),decor);
    assert.equal(supplierFinishes[decor.id],undefined);
    assert.ok(Object.isFrozen(decor));
    assert.equal(decor.surface,'painted');
    assert.equal(decor.colorAccuracy,'approximate');
    assert.match(decor.color,/^#[0-9a-f]{6}$/);
    assert.equal(decor.thickness,undefined);
    assert.equal(decor.label,decor.brand+' · '+decor.name);
    if(decor.supplier==='starwood'){
      assert.equal(decor.sku,null);
      assert.equal(decor.colorMethod,'illustrative');
      assert.match(decor.source,/starwood\.com\.tr.*sayfa=boyalilevha$/);
    }else{
      assert.equal(decor.supplier,'yildiz');
      const expected={'Avanos Ceviz':'275','Sis Gri':'828','Sedef Krem':'568','Safir Meşe':'539'};
      assert.equal(decor.sku,expected[decor.name]);
      assert.ok(decor.source.includes('/urunler/boyali-panel/')&&decor.source.endsWith('-'+decor.sku));
      assert.ok(decor.sampleSource.endsWith('/'+decor.sku+'.jpg'));
    }
  }
  for(const id of ['constructor','toString','ye-vt-275','',null])assert.equal(findBackDecor(id),null);
});
