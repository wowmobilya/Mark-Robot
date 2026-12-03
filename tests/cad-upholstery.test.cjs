const {test}=require('node:test'),assert=require('node:assert/strict');
const core=require('../cad-core.js');
test('3D foam cross-sections preserve the separate material and local height of each ply',async()=>{
  const {makeMaterialGlb}=await import('../cad-glb.mjs');
  const layers=[{material:'HR45',thickness:45,shape:'part'},{material:'Soft',thickness:12.5,shape:'ellipse'}];
  const bytes=makeMaterialGlb([[0,0],[400,0],[400,300],[0,300]],18,'oak',null,[],{},layers);
  const gltf=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+new DataView(bytes.buffer).getUint32(12,true))));
  assert.equal(gltf.scenes[0].nodes.length,3);
  for(const [i,[lo,hi]] of [[0,[.018,.063]],[1,[.063,.0755]]]){
    const mesh=gltf.meshes[gltf.nodes[i+1].mesh],prim=mesh.primitives[0],p=gltf.accessors[prim.attributes.POSITION];
    assert.equal(gltf.materials[prim.material].name,layers[i].material);
    assert.ok(Math.abs(p.min[1]-lo)<1e-6&&Math.abs(p.max[1]-hi)<1e-6);
  }
});
test('invalid foam and webbing specifications are rejected from project imports',()=>{
  const p={id:'seat',name:'Seat',type:'panel',width:600,height:400,x:0,y:0,quantity:1,material:'ply'};
  for(const v of [{foamLayers:[{material:'foam',thickness:-3,shape:'part'}]},{foamLayers:[{material:'foam',thickness:5,shape:'invalid'}]},
    {webbing:{axis:'z',width:50,gap:20,endAllowance:0}},{webbing:{axis:'x',width:50,gap:-1,endAllowance:0}}])
    assert.throws(()=>core.validatePart({...p,...v}));
  assert.equal(core.validatePart(p).foamLayers,undefined);
});
