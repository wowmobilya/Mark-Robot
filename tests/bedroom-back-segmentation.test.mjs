import {test} from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {backSegmentation,defaultRearRebate,defaultRearGroove} from '../modules/cad/bedroom-rebate.mjs';
import {buildConfiguredWardrobe,validateConfiguredPartCount,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {serializeWardrobeDesign,parseWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {gridLayoutById} from '../modules/cad/bedroom-module-library.mjs';

const spec=()=>({...defaultWardrobe(),backPanel:defaultRearRebate()});
const bay=weight=>({weight,shelves:0,drawers:0,rail:false,doors:0});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} ≠ ${b}`);
function verifyRun(parts,s,prefix=''){
  const backs=parts.filter(p=>p.id.startsWith(prefix+'back')&&p.backSegment);
  assert.ok(backs.length);
  const pos=p=>(p.wardrobeLocalPose??p.pose).origin,frontShoulder=s.depth-s.backPanel.recessMm;
  const byId=id=>parts.find(p=>p.id===prefix+id);
  for(const [i,b] of backs.entries()){
    const meta=b.backSegment;
    assert.deepEqual(core.validatePart(b).backSegment,meta);
    near(pos(b)[0],meta.leftMm);near(pos(b)[0]+b.width,meta.rightMm);near(pos(b)[1]-b.thickness,frontShoulder);
    near(s.depth-pos(b)[1],.5);
    if(i){
      const previous=backs[i-1],jamb=byId(meta.leftSupportId);
      assert.equal(previous.backSegment.rightSupportId,meta.leftSupportId);
      const axis=pos(jamb)[0]+jamb.thickness/2;
      near(meta.leftMm-previous.backSegment.rightMm,1);
      near(previous.backSegment.rightMm,axis-.5);near(meta.leftMm,axis+.5);
      near(pos(jamb)[1]+jamb.width,frontShoulder);near(jamb.height,byId('top').pose.origin[2]-pos(jamb)[2]);
    }
  }
  const runWidth=prefix?s.returnWing.width:s.width,rim=18-s.backPanel.overlapMm;
  near(backs[0].backSegment.leftMm,rim);near(backs.at(-1).backSegment.rightMm,runWidth-rim);
  near(backs.reduce((sum,p)=>sum+p.width,0)+(backs.length-1),runWidth-2*rim);
  return backs;
}
test('1800 mm exterior back preserves perimeter seats and two 1 mm gaps on upright centrelines',()=>{
  const s=spec(),parts=buildConfiguredWardrobe(s),backs=verifyRun(parts,s);
  assert.deepEqual(backs.map(p=>p.width),[594.5,593,594.5]);assert.ok(backs.every(p=>p.height===2184&&p.thickness===4.5));
  assert.deepEqual(backs.map(p=>p.id),['back-1','back-2','back-3']);assert.ok(!parts.some(p=>p.id==='back'));
  assert.deepEqual(backs.map(p=>p.backSegment.rightMm),[602.5,1196.5,1792]);
  assert.equal(validateConfiguredPartCount(s),parts.length);
});
test('recalculates unequal generated blanks at every supported junction and transforms each independent wing',()=>{
  for(const width of [1600,2103.75,4800]){
    const s={...spec(),width,bays:[bay(.5),bay(1.2),bay(2),bay(.66)],returnWing:{...defaultReturnWing(),width:1275}};
    const parts=buildConfiguredWardrobe(s),primary=verifyRun(parts,s),wing=verifyRun(parts,s,'wing-');
    assert.equal(primary.length,4);assert.equal(wing.length,2);
    assert.ok(primary[0].width<primary[2].width);assert.ok(primary[3].width<primary[1].width);
    assert.ok(wing.every(p=>p.pose.rotation[2]===-90));assert.equal(validateConfiguredPartCount(s),parts.length);
  }
});
test('shared loft cannot form a seam: manual choices use continuous real dividers and clamp after reducing bays',()=>{
  const s={...spec(),width:2200,bays:['straight-long-shelves','straight-short-hang'].map(moduleLayout=>{
    const {shelves,drawers,rail}=gridLayoutById(moduleLayout);
    return {...bay(1),moduleLayout,shelves,drawers,rail};
  }).concat([bay(1),bay(1)])};
  let backs=verifyRun(buildConfiguredWardrobe(s),s);
  assert.deepEqual(backs.map(b=>[b.backSegment.firstBay,b.backSegment.lastBay]),[[1,2],[3,3],[4,4]]);
  assert.equal(backSegmentation(s).availableCount,3);
  s.backPanel={...s.backPanel,splitMode:'manual',segmentCount:2};
  backs=verifyRun(buildConfiguredWardrobe(s),s);
  assert.deepEqual(backs.map(b=>b.backSegment.rightSupportId),['upright-3','upright-5']);
  s.bays=[bay(1)];backs=verifyRun(buildConfiguredWardrobe(s),s);
  assert.equal(backs.length,1);assert.equal(backs[0].id,'back');assert.equal(backSegmentation(s).requestedCount,2);
});
test('exterior choice and prior unsplit jobs round-trip while captured, angled and unbacked remain independent',()=>{
  for(const config of [{type:'melamine-rebate-4.5',recessMm:5,overlapMm:9},{...defaultRearRebate(),splitMode:'single'},defaultRearRebate(),
    {...defaultRearRebate(),splitMode:'manual',segmentCount:2},defaultRearGroove()]){
    const s={...spec(),backPanel:config},restored=parseWardrobeDesign(serializeWardrobeDesign(s,'Case'));
    assert.deepEqual(restored.backPanel,config);
    const parts=buildConfiguredWardrobe(restored),count=config.splitMode==='auto'?3:config.segmentCount??1;
    assert.equal(parts.filter(p=>/^back(?:-\d+)?$/.test(p.id)).length,count);
    if(!config.splitMode)assert.ok(parts.some(p=>p.id==='back'&&!p.backSegment));
  }
  const s=spec();
  for(const patch of [{splitMode:'floating'},{splitMode:'manual',segmentCount:0},{splitMode:'manual',segmentCount:7},{segmentCount:3}])
    assert.throws(()=>buildConfiguredWardrobe({...s,backPanel:{...s.backPanel,...patch}}));
  assert.throws(()=>buildConfiguredWardrobe({...s,backPanel:{...defaultRearGroove(),splitMode:'auto'}}));
  assert.throws(()=>buildConfiguredWardrobe({...s,endAngle:'left'}));
  assert.throws(()=>buildConfiguredWardrobe({...s,atticRoof:{lowSide:'left',lowHeight:1200}}));
  assert.ok(!buildConfiguredWardrobe({...defaultWardrobe(),back:false}).some(p=>/^back(?:-\d+)?$/.test(p.id)));
});
