import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import core from '../cad-core.js';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {defaultReturnWing,buildConfiguredWardrobe,buildConfiguredHardware} from '../modules/cad/bedroom-corner.mjs';
import {defaultRearRebate,defaultRearGroove} from '../modules/cad/bedroom-rebate.mjs';
import {rearSeamSchedule,rearSeamScrew} from '../modules/cad/bedroom-rear-seam.mjs';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';

const spec=()=>({...defaultWardrobe(),backPanel:defaultRearRebate()});
const near=(a,b)=>assert.ok(Math.abs(a-b)<.005,a+' != '+b);
test('washer-faced Mesan rear screws centre on supported 1 mm seams on either wall, counted once each',()=>{
  const s={...spec(),returnWing:defaultReturnWing(),baseStyle:'recessed'};
  const parts=buildConfiguredWardrobe(s),plan=buildConfiguredHardware(s,parts);
  assert.deepEqual(plan.issues,[]);
  const rows=plan.rearSeamMounts;
  const ids=new Set(rows.map(m=>m.supportId));
  assert.deepEqual([...ids].sort(),['upright-2','upright-3','wing-upright-2']);
  const local=p=>(p.wardrobeLocalPose??p.pose).origin;
  for(const m of rows){
    const [x,y,z]=m.centerInRunMm;
    const [l,r,u]=[m.partId,m.adjacentPartId,m.supportId].map(id=>parts.find(p=>p.id===id));
    near(local(l)[0]+l.width,x-.5);near(local(r)[0],x+.5);near(local(l)[0]+m.x,x);
    near(local(u)[0]+u.thickness/2,x);
    near(local(u)[1]+u.width,y-l.thickness);near(local(l)[2]+m.y,z);
    near(m.embedMm,18.5);assert.ok(y-rearSeamScrew.underHeadMm>local(u)[1]);
    assert.equal(m.seamGapMm,1);assert.equal(m.headOverlapOnEachSheetMm,3.75);assert.equal(m.flangeOverhangBeyondThreadMm,2.5);assert.equal(m.hardware,'110-42-25');
  }
  assert.equal(plan.items.find(i=>i.code===rearSeamScrew.code).quantity,rows.length);
  const zip=unzipSync(workshopZip(core,parts,s,'Back'));
  const report=JSON.parse(strFromU8(zip['Rear-seam-fixings.json']));
  assert.equal(report.product.headDiameterMm,8.5);assert.equal(report.product.lengthMm,25);
  assert.deepEqual(report.stations,rows);assert.ok(report.setup.includes('No CNC pilot'));
  assert.match(strFromU8(zip['Shopping-list.csv']),new RegExp('110-42-25,,'+rows.length+','));
  assert.ok(!zip['Blum-hardware.json']);assert.ok(plan.operations.every(op=>op.hardware!==rearSeamScrew.code));
});
test('single sheets, a legacy exterior rebate, interior groove or applied back receive no seam hardware',()=>{
  const {splitMode,...legacy}=defaultRearRebate();
  for(const backPanel of [undefined,legacy,{...legacy,splitMode:'single'},{...legacy,splitMode:'manual',segmentCount:1},defaultRearGroove()]){
    const s={...spec(),backPanel},p=buildConfiguredWardrobe(s),plan=buildConfiguredHardware(s,p);
    assert.deepEqual(plan.rearSeamMounts,[]);assert.ok(!p.some(v=>v.previewRearSeamMounts));
  }
});
test('loss of real jamb bearing rejects a seam and existing rear-region machining moves a proposed station',()=>{
  const s=spec(),p=buildConfiguredWardrobe(s),support=p.find(v=>v.id==='upright-2');
  const schedule=(parts,ops)=>rearSeamSchedule(s,parts,ops);
  for(const invalid of [{...support,width:support.width-12},{...support,height:support.height-70}, {...support,pose:{...support.pose,origin:[support.pose.origin[0]+4,...support.pose.origin.slice(1)]}}]){
    const tested=schedule(p.map(v=>v===support?invalid:v));
    assert.ok(tested.issues.some(v=>v.code==='rearSeamSupport'));assert.ok(!tested.mounts.some(v=>v.supportId===support.id));
  }
  const before=schedule(p).mounts.find(m=>m.supportId===support.id);
  const drill={partId:support.id,x:support.width-10,y:before.centerInRunMm[2]-support.pose.origin[2],diameter:5};
  const after=schedule(p,[drill]);
  assert.deepEqual(after.issues,[]);
  assert.ok(!after.mounts.some(m=>m.supportId===support.id&&m.y===before.y));
});
test('installed and exploded GLBs put actual rear head width and screw length at the back face; hidden display omits them',()=>{
  const p=buildConfiguredWardrobe(spec());
  const texture=Object.fromEntries([['color',''],['orm','-orm'],['normal','-normal']].map(([key,suffix])=>
    [key,readFileSync(new URL('../assets/cad-materials/wardrobe/plywood'+suffix+'.jpg',import.meta.url))]));
  const maps=new Map([['plywood',texture]]),index=p.findIndex(v=>v.id==='back-1'),panel=p[index];
  for(const [shown,exploded] of [[false,false],[true,false],[true,true]]){
    const bytes=makeRealisticWardrobeGlb(p.map(v=>({...v,previewHardware:shown,previewExplodedBores:exploded})),core,maps);
    const size=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
    const model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+size))),mesh=model.meshes[index];
    const screw=mesh.primitives.find(v=>v.extras?.accessory==='rear-seam-screws');
    if(!shown){assert.equal(screw,undefined);continue;}
    assert.ok(screw.extras.products.some(v=>v.sku==='110-42-25'&&v.manufacturer===rearSeamScrew.source));
    const board=model.accessors[mesh.primitives[0].attributes.POSITION];
    const data=model.accessors[screw.attributes.POSITION],z=board.min[2],gap=exploded?24:0;
    near((data.max[0]-data.min[0])*1000,8.5);
    near((data.max[2]-data.min[2])*1000,25);
    near((z-data.min[2])*1000,2+gap);
    near((data.max[0]-board.max[0])*1000,4.75);
    near((board.max[0]-data.min[0])*1000,3.75);
    assert.equal(panel.previewRearSeamMounts.length,10);
  }
});
test('8 mm exterior sheets seat fully on both runs with exactly 15 mm of screw thread inside a real upright',()=>{
  const s={...spec(),backThicknessMm:8,backPanel:defaultRearRebate(18,8),returnWing:defaultReturnWing()};
  const parts=buildConfiguredWardrobe(s),plan=buildConfiguredHardware(s,parts);
  assert.deepEqual(plan.issues,[]);
  assert.deepEqual(new Set(plan.rearSeamMounts.map(m=>m.run)),new Set(['main','return']));
  const byId=new Map(parts.map(p=>[p.id,p]));
  for(const mount of plan.rearSeamMounts){
    const panel=byId.get(mount.partId),next=byId.get(mount.adjacentPartId),upright=byId.get(mount.supportId);
    assert.equal(panel.thickness,8);
    assert.equal(next.thickness,8);
    const local=p=>(p.wardrobeLocalPose??p.pose).origin;
    const [,headY]=mount.centerInRunMm;
    near(headY-local(upright)[1]-upright.width,8);
    near(mount.embedMm,15);
    near(local(upright)[1]+upright.width-(headY-rearSeamScrew.underHeadMm),15);
    near(mount.headOverlapOnEachSheetMm,3.75);
  }
  assert.equal(plan.items.find(i=>i.code===rearSeamScrew.code).quantity,plan.rearSeamMounts.length);
});
