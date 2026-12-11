import test from 'node:test';
import {staraxLift,staraxLiftLayout} from '../modules/cad/bedroom-starax-lift.mjs';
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

test('lift sample keeps the grip clear, measures the raised rail and respects shallow bays on either wall',()=>{
  const bay={weight:1,doors:0,drawers:0,shelves:0,rail:true,railAccessory:staraxLift.id};
  const spec={...defaultWardrobe(),width:1000,depth:600,bays:[bay],returnWing:{width:1000,bays:[{...bay}]}};
  const parts=buildConfiguredWardrobe(spec),plan=planWardrobeContents(parts);
  for(const run of ['main','return']){
    const lift=parts.find(p=>(p.wardrobeRun||'main')===run&&p.id.endsWith('-starax-lift'));
    const [x,,z]=(lift.wardrobeLocalPose||lift.pose).origin,layout=staraxLiftLayout(lift.width);
    const center=x+layout.pull.start[0],bar=z+layout.rail.start[2];
    const base=parts.find(p=>p.id===(run==='main'?'base':'wing-base'));
    const floor=(base.wardrobeLocalPose||base.pose).origin[2]+base.thickness;
    assert.equal(plan.bays.find(b=>b.run===run).liftClearanceMm,bar-layout.rail.radius-floor);
    const garments=plan.items.filter(i=>i.run===run&&i.kind==='hanging');
    assert.ok(garments.some(i=>i.x<center)&&garments.some(i=>i.x>center));
    assert.ok(garments.every(i=>Math.abs(i.x-center)>=i.width/2+28&&i.z+i.height===bar+layout.rail.radius+4));
    assert.ok(plan.items.filter(i=>i.run===run&&i.kind!=='hanging').every(i=>i.z+i.height<z));
  }
  const shallow=planWardrobeContents(buildWardrobe({...spec,returnWing:undefined,depth:330}));
  assert.equal(shallow.counts.hanging,0);assert.equal(shallow.bays[0].liftHangerFitsDepth,false);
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

test('rail clearance selects stable garment silhouettes and shelf objects clear their true lengths',()=>{
  const parts=buildWardrobe({...defaultWardrobe(),width:900,bays:[{weight:1,doors:0,rail:true,drawers:0,shelves:0}]});
  const rail=parts.find(p=>p.id==='bay-1-rail'),base=parts.find(p=>p.id==='base');
  function contents(clearance){
    const upper=base.pose.origin[2]+base.thickness+clearance;
    const adjusted=parts.map(p=>p===rail?{...p,pose:{...p.pose,origin:[...p.pose.origin.slice(0,2),upper-p.height/2]}}:p);
    const plan=planWardrobeContents(adjusted);
    const garments=plan.items.filter(item=>item.kind==='hanging');
    for(const item of garments)assert.equal(item.z+item.height,upper);
    for(const other of plan.items.filter(item=>item.kind!=='hanging'))for(const item of garments){
      assert.ok(other.z+other.height<=item.z||Math.abs(other.x-item.x)>=(other.width+item.width)/2);
    }
    return [...new Set(garments.map(item=>item.variant))];
  }
  assert.deepEqual(contents(900),['shirt','knit','trousers']);
  assert.deepEqual(contents(650),['knit','trousers']);
  assert.deepEqual(contents(575),['trousers']);
  assert.deepEqual(contents(570),[]);
});
