const test=require('node:test'),assert=require('node:assert/strict'),core=require('../cad-recipe-core.js');
const products=[{id:7,name:'Panel'}],catalog=[{id:'sheet',label:'MDF',unit:'m²'},{id:'fabric',label:'Fabric',unit:'m'}];
test('CAD handoff sums exact square metres without float drift or commercial fields',()=>{
 const drawing={modelId:7,price:100,lines:[{materialId:'sheet',areaM2:'0.1'},{materialId:'sheet',areaM2:'0.2'},{materialId:'sheet',areaM2:'0.000001'}]};
 assert.deepEqual(core.build(drawing,products,catalog),{productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',components:[{id:'cad-1',catalogId:'sheet',label:'MDF',unit:'m²',quantity:'0.300001'}]});
 assert.equal(core.build({modelId:7,lines:[{materialId:'sheet',areaM2:'10'}]},products,catalog).components[0].quantity,'10');
});
test('CAD cannot turn area into length, conflate model IDs or accept malformed quantities',()=>{
 for(const drawing of [{modelId:'7',lines:[{materialId:'sheet',areaM2:'1'}]},
  {modelId:7,lines:[{materialId:'fabric',areaM2:'1'}]},
  ...['0','-1','1e3','0.0000001',1].map(areaM2=>({modelId:7,lines:[{materialId:'sheet',areaM2}]}))]){
  assert.throws(()=>core.build(drawing,products,catalog),/INVALID_RECIPE/);
 }
 assert.throws(()=>core.build({modelId:7,lines:[{materialId:'sheet',areaM2:'1'}]},products,[...catalog,catalog[0]]),/INVALID_RECIPE/);
});
