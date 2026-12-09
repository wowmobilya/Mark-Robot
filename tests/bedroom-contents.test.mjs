import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {rigidTransform} from '../cad-face-sketch.mjs';
import {buildWardrobe,defaultWardrobe,wardrobePlinth} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredWardrobe,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {gridLayoutById} from '../modules/cad/bedroom-module-library.mjs';
import {endSetback} from '../modules/cad/bedroom-end-angle.mjs';
import {planWardrobeContents,wardrobeContentTypes,wardrobeContentSizes,wardrobeContentSampleGlb} from '../modules/cad/bedroom-contents.mjs';

test('smart contents keep fixed sample sizes, avoid raised drawers and count both corner runs',()=>{
  const recipe=gridLayoutById('grid-hang-raised');
  const spec={...defaultWardrobe(),width:800,baseStyle:'recessed',returnWing:defaultReturnWing(),
    bays:[{weight:1,doors:2,shelves:recipe.shelves,rail:recipe.rail,drawers:recipe.drawers,moduleLayout:recipe.id}]};
  const parts=buildConfiguredWardrobe(spec),plan=planWardrobeContents(parts);
  assert.ok(plan.items.some(item=>item.run==='return'));
  assert.ok(plan.items.some(item=>item.kind==='hanging'));
  assert.equal(Object.values(plan.counts).reduce((a,b)=>a+b,0),plan.items.length);
  for(const item of plan.items.filter(item=>item.run==='main')){
    for(const drawer of parts.filter(part=>/^bay-1-drawer-\d+-front$/.test(part.id))){
      const bottom=drawer.pose.origin[2];
      assert.ok(item.z+item.height<bottom||item.z>=bottom+drawer.height);
    }
  }
  const shallow=planWardrobeContents(buildWardrobe({...defaultWardrobe(),depth:280}));
  assert.equal(shallow.counts.hanging,0);
  for(const kind of wardrobeContentTypes)assert.equal(new TextDecoder().decode(wardrobeContentSampleGlb(kind).slice(0,4)),'glTF');
});

test('recessed rail follows the real tapered front by a perpendicular setback on both hands',()=>{
  for(const endAngle of ['left','right'])for(const [width,depth] of [[250,280],[610,620],[4800,1000]]){
    const spec={...defaultWardrobe(),width,depth,endAngle,baseStyle:'recessed',
      bays:[{weight:1,doors:0,drawers:0,shelves:1,rail:false}]};
    const parts=buildWardrobe(spec),rail=parts.find(part=>part.id==='plinth-front'),base=parts.find(part=>part.id==='base');
    const transform=rigidTransform(rail.pose),slope=(endAngle==='left'?1:-1)*endSetback(spec)/width;
    const y=x=>Math.max(0,-slope*width)+slope*x;
    for(const x of [0,rail.width]){
      const [u,v]=transform.point([x,0,rail.thickness]);
      assert.ok(Math.abs((v-y(u))/Math.hypot(1,slope)-wardrobePlinth.frontSetback)<1e-8);
      assert.ok(u>=wardrobePlinth.sideSetback-1e-8&&u<=width-wardrobePlinth.sideSetback+1e-8);
    }
    assert.equal(base.pose.origin[2],wardrobePlinth.height);
    assert.equal(core.parseProject(core.exportProject({...core.emptyProject('Plinth'),parts})).parts.length,parts.length);
  }
});

test('each detailed preview fits the same storage envelope used by the capacity planner',()=>{
  for(const kind of wardrobeContentTypes){
    const glb=wardrobeContentSampleGlb(kind);
    const length=new DataView(glb.buffer,glb.byteOffset,glb.byteLength).getUint32(12,true);
    const model=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+length)));
    const mesh=model.meshes[0].primitives[0];
    const position=model.accessors[mesh.attributes.POSITION];
    const [width,depth,height]=wardrobeContentSizes[kind];
    const [w,d]=kind==='hanging'?[depth,width]:[width,depth];
    const lower=[-w/2000,0,-d/2000],upper=[w/2000,height/1000,d/2000];
    for(let i=0;i<3;i++){
      assert.ok(position.min[i]>=lower[i]-.0001,kind+' minimum '+i+' '+position.min[i]);
      assert.ok(position.max[i]<=upper[i]+.0001,kind+' maximum '+i+' '+position.max[i]);
    }
    assert.ok(position.count>400&&position.count<65536,kind);
  }
});
