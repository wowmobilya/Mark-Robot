import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredWardrobe,buildConfiguredHardware} from '../modules/cad/bedroom-corner.mjs';
import {hingeBossScrews,screwHinge} from '../modules/cad/bedroom-hardware.mjs';
import {mountedHingeLinks} from '../modules/cad/bedroom-fitting-inspection.mjs';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';

function fixture(){
  const leaf=hingeSide=>({weight:1,shelves:1,drawers:0,rail:false,doors:1,hingeSide,hardware:{hinge:screwHinge}});
  const spec={...defaultWardrobe(),width:1480,height:1780,depth:600,interiorFinish:'matte-ivory',exteriorFinish:'matte-greige',
    bays:[leaf('left'),leaf('left'),leaf('right')],returnWing:{width:1000,bays:[leaf('right'),leaf('left')]}};
  const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
  assert.deepEqual(plan.issues,[]);
  return {spec,parts,plan};
}

test('automatic collision review removes every partial fixing on one leaf and retains the other',()=>{
  const spec={...defaultWardrobe(),width:1000,height:1780,bays:[{weight:1,shelves:0,drawers:0,doors:2,rail:false,
    hardware:{hinge:'blum-clip-110-inserta'},fittingModes:{hinge:'auto'}}]};
  const parts=buildConfiguredWardrobe(spec),upright=parts.find(p=>p.id==='upright-1');
  const baseline=buildConfiguredHardware(spec,parts),door=parts.find(p=>p.id==='bay-1-door-1');
  const cups=baseline.operations.filter(op=>op.role==='hinge-cup'&&op.partId===door.id);
  assert.ok(cups.length>=2);
  const mid=cups.at(-1).y+door.pose.origin[2]-upright.pose.origin[2];
  upright.holes=Array.from({length:17},(_,i)=>({x:37,y:mid-64+i*8,diameter:10}));
  const plan=buildConfiguredHardware(spec,parts);
  assert.deepEqual(plan.issues,[]);
  assert.ok(plan.hingeReviews.some(p=>p.code==='drillConflict'&&p.partId===door.id));
  assert.ok(!plan.operations.some(op=>op.partId===door.id||op.partId===upright.id));
  assert.equal(plan.operations.filter(op=>op.role==='hinge-cup'&&op.partId==='bay-1-door-2').length,cups.length);
  assert.equal(plan.items.find(p=>p.code==='174H7100E').quantity,cups.length);
});

test('drilling cup and INSERTA pockets cannot move the native hinge axis on either hand or corner wing',()=>{
  const {spec}=fixture();
  for(const bay of [...spec.bays,...spec.returnWing.bays])bay.hardware.hinge='blum-clip-110-inserta';
  const parts=buildConfiguredWardrobe(spec);
  function pivots(enabled){
    const bytes=makeRealisticWardrobeGlb(parts.map(p=>({...p,previewHardware:enabled})),core,new Map(),true);
    const length=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
    const model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+length)));
    return model.nodes.filter(n=>n.extras?.hingeSide).map(n=>[n.name,n.translation]);
  }
  const solid=pivots(false),drilled=pivots(true);
  assert.equal(solid.length,5);
  assert.deepEqual(drilled,solid);
});

test('screw-on full- and half-overlay candidates keep their own fasteners, safe template and mirrored manufacturing datums',()=>{
  const {spec,parts,plan}=fixture();
  assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
  const doors=new Map(parts.filter(p=>p.drilling?.some(h=>h.role==='hinge-cup')).map(p=>[p.id,p]));
  const cups=plan.operations.filter(op=>op.role==='hinge-cup');
  assert.deepEqual(new Set(cups.map(h=>h.hardware)),new Set(['71B3550','71B3650']));
  assert.equal(doors.size,5);
  assert.equal(plan.items.find(p=>p.code==='609.1500').quantity,cups.length*2);
  assert.equal(plan.items.find(p=>p.code==='174H7100E').quantity,cups.length);
  assert.equal(plan.operations.filter(op=>op.role==='hinge-inserta'||op.role==='hinge-boss-screw').length,0);
  const files=unzipSync(workshopZip(core,parts,spec,'Hinge fit'));
  const marks=strFromU8(files['Hinge-cup-screw-template.csv']).trim().split('\r\n').slice(1);
  assert.equal(marks.length,cups.length*2);
  for(const cup of cups){
    const width=doors.get(cup.partId).width;
    const screws=hingeBossScrews(cup,width);
    assert.equal(cup.diameter,35);assert.equal(cup.depth,13);
    assert.equal(screws[1].y-screws[0].y,45);
    for(const screw of screws){
      assert.equal(screw.x-cup.x,cup.x<width/2?9.5:-9.5);
      assert.deepEqual([screw.diameter,screw.depth],[3.5,15]);
      assert.ok(marks.some(row=>row.startsWith([screw.partId,'bottom',screw.x,screw.y,'609.1500',''].join(','))));
    }
  }
  const insert=structuredClone(spec);insert.bays[0].hardware.hinge='blum-clip-110-inserta';
  const mixed=buildConfiguredHardware(insert,buildConfiguredWardrobe(insert));
  assert.ok(mixed.operations.some(op=>op.role==='hinge-inserta'&&op.partId==='bay-1-door-1'&&op.diameter===8));
  assert.ok(cups.every(c=>hingeBossScrews({...c,hardware:'71B3590'},doors.get(c.partId).width).length===0));
});

test('each openable door on either corner run has a rigid clip, two skinned links and its own captive pin',()=>{
  const {parts,plan}=fixture(),links=mountedHingeLinks(parts,plan);
  const shift=[45,-18,27];
  function exportArms(detachedShift){
    const preview=parts.map(part=>({...part,previewHardware:true,previewHingeLinks:(links.get(part.id)||[])
      .map(link=>({...link,hingeCup:link.closedCup,doorId:link.cup.partId,detachedShift}))}));
    const bytes=makeRealisticWardrobeGlb(preview,core,new Map(),true);
    const length=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
    const model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+length)));
    const bytesAt=index=>{
      const view=model.bufferViews[model.accessors[index].bufferView];
      return bytes.subarray(28+length+view.byteOffset,28+length+view.byteOffset+view.byteLength);
    };
    return model.nodes.filter(n=>n.extras?.hingeArmDoor).map(n=>{
      const prim=model.meshes[n.mesh].primitives[0],fixed=n.extras.clipVertices;
      assert.equal(prim.extras.accessory,'hinge-arm');
      const bones=model.skins[n.skin].joints.map(i=>model.nodes[i].name);
      assert.deepEqual(bones,['Fixed hinge plates',n.extras.hingeArmDoor+'-hinge']);
      const joints=bytesAt(prim.attributes.JOINTS_0);
      assert.ok(fixed>30);
      assert.equal(joints.length/4-fixed,48);
      for(let i=0;i<joints.length/4;i++){
        const k=(i-fixed)%4;
        assert.equal(joints[i*4],i>=fixed&&(k===1||k===2)?1:0);
      }
      const xyz=bytesAt(prim.attributes.POSITION);
      return new Float32Array(xyz.buffer,xyz.byteOffset,xyz.byteLength/4);
    });
  }
  const mounted=exportArms([0,0,0]),removed=exportArms(shift);
  assert.equal(mounted.length,plan.operations.filter(op=>op.role==='hinge-cup').length);
  for(const [i,arm] of mounted.entries())for(let j=0;j<arm.length;j++){
    const delta=[shift[0],shift[2],-shift[1]][j%3];
    assert.ok(Math.abs((removed[i][j]-arm[j])*1000-delta)<.001,'unclipped hinge travels with the detached door');
  }
});
test('mixed doors order aluminium adapters per leaf and machine only the adjacent timber upright',async()=>{
  const {resolveWardrobeFittings}=await import('../modules/cad/bedroom-fitting-assist.mjs');
  const one={shelves:1,drawers:0,rail:false,doors:2,weight:1,leafMaterials:['smoked-glass','wood']};
  const spec=resolveWardrobeFittings({...defaultWardrobe(),interiorFinish:'matte-ivory',exteriorFinish:'matte-greige',width:1120,height:1780,
    bays:[one],returnWing:{width:1000,bays:[{...one,doors:1,leafMaterials:['smoked-glass'],hingeSide:'right'},
      {...one,doors:1,leafMaterials:['mirror']}]}});
  const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
  assert.deepEqual(plan.issues,[]);
  assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
  assert.deepEqual(new Set(plan.frameMounts.map(m=>m.hardware)),new Set(['71B950A','71B960A']));
  assert.ok(plan.hingeReviews.some(r=>r.partId==='wing-bay-2-door-1'&&r.code==='mirrorDoor'));
  assert.ok(plan.operations.some(op=>op.partId==='bay-1-door-2'&&op.role==='hinge-inserta'));
  const links=mountedHingeLinks(parts,plan);
  for(const mount of plan.frameMounts){
    const door=parts.find(p=>p.id===mount.partId);
    assert.ok(door.previewFrameMounts.some(m=>m.y===mount.y&&m.hardware===mount.hardware));
    assert.ok(!plan.operations.some(op=>op.partId===mount.partId));
    assert.ok(!door.drilling?.length);
    assert.ok([...links.values()].flat().some(l=>l.cup===mount));
    assert.ok(Math.abs(Math.min(mount.x,door.width-mount.x)-9.5)<.01);
  }
  const archive=unzipSync(workshopZip(core,parts,spec,'Mixed'));
  const supplier=JSON.parse(strFromU8(archive['Aluminium-frame-hinge-order.json']));
  assert.equal(supplier.mountHeights.length,plan.frameMounts.length);
  assert.ok(supplier.mountHeights.every(m=>m.fixingCentresMm===44));
  assert.match(strFromU8(archive['Door-hinge-review.csv']),/wing-bay-2-door-1,mirrorDoor/);
  for(const {partId} of plan.frameMounts)assert.ok(!archive['CNC-Panels/'+partId+'-back.dxf']);
  const rendered=parts.map(part=>({...part,previewHardware:true,previewHingeLinks:(links.get(part.id)||[])
    .map(link=>({...link,hingeCup:link.closedCup,doorId:link.cup.partId}))}));
  const bytes=makeRealisticWardrobeGlb(rendered,core,new Map(),true);
  const length=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
  const model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+length)));
  for(const {partId} of plan.frameMounts){
    const mesh=model.meshes[parts.findIndex(p=>p.id===partId)];
    assert.ok(mesh.primitives.some(p=>p.extras?.accessory==='glass-frame'));
    assert.ok(mesh.primitives.some(p=>p.extras?.accessory==='hinge-and-cam-seats'));
    assert.ok(model.nodes.some(n=>n.skin!==undefined&&n.extras?.hingeArmDoor===partId));
  }
});
