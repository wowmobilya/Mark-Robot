import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {smartSlideRunners,smartLocks} from '../modules/cad/bedroom-concealed-runner.mjs';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredHardware,buildConfiguredWardrobe,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {sametPreviewMembers,fittingInspectionTargets} from '../modules/cad/bedroom-fitting-inspection.mjs';
import {inspectBay} from '../modules/cad/bedroom-models.mjs';
import {makeRealisticWardrobeGlb} from '../modules/cad/bedroom-realistic.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {strFromU8,unzipSync} from '../vendor/fflate/0.8.4/browser.mjs';

const bay=id=>({doors:0,drawers:2,shelves:0,rail:false,hardware:{runner:id}});
const design=p=>({...defaultWardrobe(),interiorFinish:'matte-ivory',exteriorFinish:'matte-ivory',width:650,depth:700,bays:[bay(p.id)]});
const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
test('Smart Slide family sizes the drawer from cabinet inside dimensions and purchases two handed locks per drawer',()=>{
  for(const p of smartSlideRunners){
    const spec=design(p),parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
    assert.deepEqual(plan.issues,[]);assert.equal(plan.operations.length,0);assert.equal(plan.edgeOperations.length,0);
    const quantities=Object.fromEntries(plan.items.map(e=>[e.code,e.quantity]));
    assert.deepEqual(quantities,{[p.code]:2,[smartLocks.left]:2,[smartLocks.right]:2});
    assert.equal(plan.runnerMounts.length,2);
    for(const mount of plan.runnerMounts){
      const prefix=mount.partId.slice(0,-6),get=id=>parts.find(part=>part.id===prefix+id);
      const bottom=get('bottom'),side=get('side-1');
      near(mount.boxDepthMm,p.length-10);near(bottom.width,mount.clearWidthMm-45);
      near(side.width,p.length-10);near(bottom.pose.origin[2]-side.pose.origin[2],12);
      near(bottom.width+36,mount.boxWidthMm);near(bottom.height+36,side.width);
      assert.ok(bottom.pose.origin[2]>=parts.find(p=>p.id==='base').thickness+41);
      near(get('back').pose.origin[1],side.pose.origin[1]+side.width);
    }
  }
  const p=smartSlideRunners.at(-1),spec={...design(p),depth:530};
  const blocked=buildConfiguredHardware(spec,buildConfiguredWardrobe(spec));
  assert.equal(blocked.issues[0].code,'sametRunnerDepth');assert.deepEqual(blocked.items,[]);
});

test('under-mounted channels, handed locks and the workshop package follow drawers and the return run',()=>{
  const p=smartSlideRunners[4],spec=design(p);spec.returnWing={...defaultReturnWing(),depth:680,bays:[bay(p.id)]};
  const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts),members=sametPreviewMembers(parts,plan,spec);
  assert.deepEqual(plan.issues,[]);assert.equal(plan.runnerMounts.length,4);
  const target=fittingInspectionTargets(parts,plan,members,'return',0);assert.equal(target.runner.code,'SAMET '+p.code);
  assert.ok(target.runner.section.includes('wing-bay-1-drawer-1-bottom'));
  const posed=inspectBay(parts,0,{drawers:true});
  const getRange=(parts,id,accessory)=>{
    const bytes=makeRealisticWardrobeGlb(parts.map(p=>({...p,previewHardware:true,previewRunnerMembers:members.get(p.id)})),core,new Map());
    const length=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true);
    const glb=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+length)));
    const primitive=glb.meshes.flatMap(m=>m.primitives).find(p=>p.extras?.accessory===accessory&&p.extras.partId===id);
    assert.ok(primitive,id+' / '+accessory);
    const sku=accessory==='smart-slide-lock'?(id.endsWith('side-1')?smartLocks.left:smartLocks.right):p.code;
    assert.equal(primitive.extras.products[0].sku,sku);
    assert.equal(primitive.extras.products[0].retailListing.code,'SMT.'+sku);
    return glb.accessors[primitive.attributes.POSITION];
  };
  for(const id of ['bay-1-drawer-1-side-1','bay-1-drawer-1-side-2']){
    const a=getRange(parts,id,'smart-slide-lock'),b=getRange(posed,id,'smart-slide-lock');
    near(b.min[2]-a.min[2],p.drawerDepth/1000);
  }
  const a=getRange(parts,'upright-1','smart-slide-under-runner'),b=getRange(posed,'upright-1','smart-slide-under-runner');
  near(a.min[2],b.min[2]);
  const zip=unzipSync(workshopZip(core,parts,spec,'Corner'));
  assert.ok(!zip['Blum-hardware.json']);const note=JSON.parse(strFromU8(zip['SAMET-Smart-Slide.json']));
  assert.equal(note.drawers.length,4);assert.equal(note.items.find(i=>i.code===smartLocks.left).quantity,4);
  assert.ok(note.items.every(it=>it.retailListing?.code==='SMT.'+it.code));
  assert.ok(note.items.find(it=>it.code===smartLocks.left).retailListing.url.endsWith('/samet-smart-slide-mandal-sol'));
  assert.ok(note.source.includes('samet.com.tr'));
  assert.equal(strFromU8(zip['SAMET-fitting-dimensions.csv']).match(/under-box-lock-fix-template/g).length,4);
  spec.returnWing.bays=[bay('samet-so-class-27-latch-374')];
  const mixed=unzipSync(workshopZip(core,buildConfiguredWardrobe(spec),spec,'Mixed'));
  assert.equal(JSON.parse(strFromU8(mixed['SAMET-runners.json'])).profile,'samet-so-class-27-latch-374');
  assert.equal(JSON.parse(strFromU8(mixed['SAMET-Smart-Slide.json'])).drawers.length,2);
  const rows=strFromU8(mixed['SAMET-fitting-dimensions.csv']).trim().split(/\r?\n/);
  assert.equal(rows.length,5);assert.equal(rows.filter(r=>r.includes('under-box-lock-fix-template')).length,2);
  assert.equal(rows.filter(r=>r.includes('rail-template')).length,2);
  assert.equal(JSON.parse(strFromU8(mixed['SAMET-runners.json'])).retailListing,undefined);
  spec.returnWing.bays=[bay('samet-so-class-43-500')];
  const listed=unzipSync(workshopZip(core,buildConfiguredWardrobe(spec),spec,'Retail'));
  const side=JSON.parse(strFromU8(listed['SAMET-runners.json']));
  assert.equal(side.retailListing.code,'SMT.11651456000');
  assert.equal(side.retailListing.url,'https://www.starwoodyapimarket.com/samet-teleskopik-bilyali-ray-43x500-galvaniz');
});
