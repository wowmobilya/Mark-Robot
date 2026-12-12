import test from 'node:test';
import assert from 'node:assert/strict';
import {wardrobeGalleryEntries,wardrobeCatalogModels,wardrobeGallerySpec} from '../modules/cad/bedroom-showroom.mjs';
import {buildConfiguredWardrobe,buildConfiguredHardware} from '../modules/cad/bedroom-corner.mjs';
import {resolveWardrobeFittings} from '../modules/cad/bedroom-fitting-assist.mjs';
import {referenceHingeParts,mountedHingeLinks} from '../modules/cad/bedroom-fitting-inspection.mjs';
import {hingeObstacles,insetDrawerAtJamb} from '../modules/cad/bedroom-hinge-clearance.mjs';
import {wardrobeHingeCount} from '../modules/cad/bedroom-hardware.mjs';
import {startWithFittedBack} from '../modules/cad/bedroom-rebate.mjs';

const original=wardrobeGalleryEntries(wardrobeCatalogModels('en')).find(e=>e.code==='MK-01');
function build(input){
  const spec=resolveWardrobeFittings(input),parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
  return {parts,plan};
}

test('MK-18 distributes every preview plate above the drawer bank without manufacturing an unapproved hinge',()=>{
  const entry=wardrobeGalleryEntries(wardrobeCatalogModels('en')).find(e=>e.code==='MK-18');
  const {parts,plan}=build(startWithFittedBack({shelfConstruction:'auto',...wardrobeGallerySpec(entry)}));
  const id='bay-2-door-1',door=parts.find(p=>p.id===id),side=parts.find(p=>p.id==='upright-3');
  const row=plan.hingeReviews.find(r=>r.partId===id);
  assert.equal(row.code,'hingeDrawer');
  assert.equal(row.reference.frame,true);
  assert.equal(row.reference.stations.length,5);
  const blocked=hingeObstacles(parts,side,row.reference.face,'bay-2-');
  for(const [i,s] of row.reference.stations.entries()){
    assert.equal(blocked(s.y+door.pose.origin[2]),false);
    if(i)assert.ok(s.y-row.reference.stations[i-1].y>=90);
  }
  assert.equal(plan.frameMounts.some(op=>op.partId===id),false);
  assert.equal(plan.items.some(item=>item.code===row.reference.profile),false);
});

test('switching wood and glass preserves every matching hinge arm including fractional drawer datums',()=>{
  for(const entry of wardrobeGalleryEntries(wardrobeCatalogModels('en'))){
    let spec=startWithFittedBack({shelfConstruction:'auto',...wardrobeGallerySpec(entry)});
    for(const finish of ['wood','smoked-glass','wood']){
      const change=run=>({...run,bays:run.bays.map(b=>({...b,leafMaterials:Array(b.doors).fill(finish)}))});
      spec=resolveWardrobeFittings({...change(spec),...(spec.returnWing?{returnWing:change(spec.returnWing)}:{})});
      const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
      assert.deepEqual(plan.issues,[],entry.code);
      const links=[...mountedHingeLinks(parts,plan).values()].flat();
      for(const door of parts.filter(p=>p.id.includes('-door-')&&!p.doorMotion)){
        const row=plan.hingeReviews.find(r=>r.partId===door.id);
        const count=wardrobeHingeCount(door)||Math.max(2,Math.min(5,Math.ceil(door.height/520)));
        const arms=links.filter(l=>l.cup.partId===door.id);
        const label=entry.code+' '+door.id+' '+finish;
        assert.equal(arms.length,count,label);
        for(const arm of arms){
          assert.equal(Boolean(arm.cup.reference),Boolean(row),label);
          assert.equal(arm.cup.role,finish==='wood'?'hinge-cup':'frame-hinge',label);
        }
      }
    }
  }
});
test('original middle leaf shows physically connected reference hardware clear of its inner drawers, without drilling or ordering',()=>{
  const s={shelfConstruction:'auto',...wardrobeGallerySpec(original)};
  const {parts,plan}=build(s),id='bay-2-door-1',side=parts.find(p=>p.id==='upright-2'),door=parts.find(p=>p.id===id);
  const row=plan.hingeReviews.find(p=>p.partId===id);
  assert.equal(row.code,'hingeDrawer');
  assert.equal(row.reference.profile,'71B7650');
  const occupied=hingeObstacles(parts,side,'top','bay-2-');
  assert.ok(row.reference.stations.length>=2);
  for(const s of row.reference.stations)assert.equal(occupied(s.y+door.pose.origin[2]),false);
  const links=mountedHingeLinks(parts,plan).get(side.id).filter(l=>l.cup.partId===id);
  assert.equal(links.length,row.reference.stations.length);assert.ok(links.every(l=>l.cup.reference));
  assert.equal(plan.operations.some(op=>op.partId===id&&op.role.startsWith('hinge')),false);
  assert.equal(plan.items.some(row=>row.code==='71B7650'),false);
  assert.ok(referenceHingeParts(parts,plan).get(id).some(r=>r.role==='hinge-cup'));
  s.bays=s.bays.map((b,i)=>i===1?{...b,fittingModes:{...b.fittingModes,hinge:'manual'},hardware:{...b.hardware,hinge:'none'}}:b);
  const off=build(s);assert.equal(referenceHingeParts(off.parts,off.plan).has(id),false);
});
test('a side LED removes only overlapping stations; drawer clearance is checked at the actual mounting jamb',()=>{
  const base=wardrobeGallerySpec(original);
  const spec={...base,width:1000,height:1900,bays:[{weight:1,doors:2,shelves:0,drawers:0,rail:false,led:true,ledMounts:['left'],ledProfile:'surface'}]};
  const {parts,plan}=build(spec),left=parts.find(p=>p.id==='upright-1'),right=parts.find(p=>p.id==='upright-2');
  assert.deepEqual(plan.issues,[]);assert.ok(left.previewMountedLights?.length);
  const blocked=hingeObstacles(parts,left,'top','bay-1-'),f=left.previewMountedLights[0];assert.equal(blocked(f.center[2]),true);
  const links=mountedHingeLinks(parts,plan).get(left.id);assert.ok(links.length>=2);
  for(const l of links)assert.equal(blocked(l.plate[1]+left.pose.origin[2]),false);
  const fronts=[{pose:{origin:[650,40,120]},width:330}];
  assert.equal(insetDrawerAtJamb(fronts,left,'top'),false);
  assert.equal(insetDrawerAtJamb(fronts,right,'bottom'),true);
});

test('opposite-side lighting stays in its own compartment and a rotated return keeps the original local hinge stations',()=>{
  const bays=Array.from({length:2},(_,i)=>({weight:1,doors:1,shelves:0,drawers:0,rail:false,hingeSide:i===0?'right':'left',
    led:i===0,ledMounts:['right'],ledProfile:'surface'}));
  const spec={...wardrobeGallerySpec(original),width:980,height:1900,bays};
  const standalone=build(spec),corner=build({...spec,bays:[{weight:1,doors:0,shelves:1,drawers:0,rail:false}],returnWing:{width:980,bays}});
  const side=standalone.parts.find(p=>p.id==='upright-2');
  assert.equal(side.previewMountedLights.length,1);
  const height=side.previewMountedLights[0].center[2];
  assert.equal(hingeObstacles(standalone.parts,side,'bottom','bay-1-')(height),true);
  assert.equal(hingeObstacles(standalone.parts,side,'top','bay-2-')(height),false);
  assert.deepEqual(standalone.plan.issues,[]);assert.deepEqual(corner.plan.issues,[]);
  const source=mountedHingeLinks(standalone.parts,standalone.plan).get('upright-2'),
    wing=mountedHingeLinks(corner.parts,corner.plan).get('wing-upright-2');
  assert.ok(wing.length>=4);assert.deepEqual(wing.map(r=>[r.plate,r.face]),source.map(r=>[r.plate,r.face]));
  const datum=corner.parts.find(p=>p.id==='wing-upright-2').wardrobeRunOrigin;
  for(const [i,l] of wing.entries()){
    const [x,y,z]=source[i].closedCup;
    const expected=[datum[0]+y,datum[1]-x,datum[2]+z];assert.ok(l.closedCup.every((v,k)=>Math.abs(v-expected[k])<.001));
  }
});
