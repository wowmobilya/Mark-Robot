import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {assembleConfiguredWardrobe,returnSpec} from '../modules/cad/bedroom-corner.mjs';
import {inspectBay} from '../modules/cad/bedroom-models.mjs';
import {makeRealisticWardrobeGlb,wardrobeDoorScene} from '../modules/cad/bedroom-realistic.mjs';
import {bifoldLeadAngle,bifoldSeamAngle} from '../modules/cad/bedroom-bifold.mjs';

function asset(parts,animate){
  const bytes=makeRealisticWardrobeGlb(parts,core,new Map(),animate);
  const size=new DataView(bytes.buffer).getUint32(12,true),model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+size)));
  function floats(id){
    const a=model.accessors[id],v=model.bufferViews[a.bufferView];
    return new Float32Array(bytes.buffer,bytes.byteOffset+28+size+(a.byteOffset||0)+v.byteOffset,a.count*({SCALAR:1,VEC3:3,VEC4:4}[a.type]));
  }
  return {model,floats};
}
const bay={doors:2,shelves:2,drawers:0,rail:false,weight:1,doorMotion:'bifold',leafMaterials:['wood','mirror']};
for(const width of [1500,2000])test('linked bifold GLB matches the posed CAD vertices for width '+width+' and perpendicular return',()=>{
  const spec={...defaultWardrobe(),width,exteriorFinish:'matte-greige',interiorFinish:'matte-ivory',bays:[bay,{doors:1,shelves:1,drawers:0,rail:false}],returnWing:{width:1450,bays:[bay]}};
  const main=buildWardrobe(spec),wing=buildWardrobe(returnSpec(spec)),assembled=assembleConfiguredWardrobe(spec,'en',main,wing);
  const posed=assembleConfiguredWardrobe(spec,'en',inspectBay(main,0,{doors:true}),inspectBay(wing,0,{doors:true}));
  const scene=wardrobeDoorScene(posed),stock=wardrobeDoorScene(assembled);
  assert.deepEqual(scene.closed,stock.closed,'opening must reuse the assembled model byte signature');
  const animated=asset(scene.closed,true),shot=asset(posed,false);
  const root=animated.model.nodes[0];
  function vertex(a,mesh,vi){
    const p=a.model.meshes[mesh].primitives[0],xyz=a.floats(p.attributes.POSITION);return Array.from(xyz.slice(vi*3,vi*3+3));
  }
  const base=assembled.findIndex(p=>p.id==='base'),offset=vertex(animated,base,0).map((v,i)=>v-vertex(shot,base,0)[i]);
  function transform(point,node,degrees){
    const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a),[x,y,z]=point,[dx,dy,dz]=node.translation;
    return [c*x+s*z+dx,y+dy,-s*x+c*z+dz];
  }
  for(const prefix of ['','wing-']){
    const id=prefix+'bay-1-door-';
    const lead=animated.model.nodes.findIndex(n=>n.name===id+'1-hinge'),follower=animated.model.nodes.findIndex(n=>n.name===id+'2-hinge');
    assert.ok(root.children.includes(lead)&&!root.children.includes(follower));
    assert.ok(animated.model.nodes[lead].children.includes(follower));
    for(const [i,index] of [lead,follower].entries()){
      const partId=id+(i+1),part=assembled.findIndex(p=>p.id===partId),node=animated.model.nodes[index];
      assert.equal(node.extras.doorMotion,'bifold');assert.equal(scene.leaves.get(partId),true);
      const body=animated.model.nodes[node.children[0]],mesh=animated.model.meshes[part];
      assert.equal(mesh.primitives.some(p=>p.extras?.accessory==='display-pull'),i===1);
      if(i===1)assert.ok(mesh.primitives.some(p=>animated.model.materials[p.material].name==='mirror'));
      const clip=animated.model.animations.find(c=>c.name==='mark-leaf-'+partId),values=animated.floats(clip.samplers[0].output);
      const angle=2*Math.atan2(values[5],values[7])*180/Math.PI;
      assert.ok(Math.abs(angle-(i?bifoldSeamAngle:bifoldLeadAngle))<.00001);
      for(let corner=0;corner<8;corner++){
        let result=transform(vertex(animated,part,corner),body,0);
        result=transform(result,node,angle);
        if(i)result=transform(result,animated.model.nodes[lead],bifoldLeadAngle);
        const expected=vertex(shot,part,corner).map((v,k)=>v+offset[k]);
        assert.ok(Math.hypot(...result.map((n,k)=>n-expected[k]))<.00001,partId+' should coincide with posed CAD corner '+corner);
      }
    }
  }
  assert.equal(scene.leaves.get('bay-2-door-1'),false,'adjacent regular door remains closed');
});
