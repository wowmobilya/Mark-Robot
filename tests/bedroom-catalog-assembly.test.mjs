import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';
import {wardrobeCatalogModels,wardrobeGalleryEntries,wardrobeGallerySpec} from '../modules/cad/bedroom-showroom.mjs';
import {resolveWardrobeFittings} from '../modules/cad/bedroom-fitting-assist.mjs';
import {buildConfiguredWardrobe,buildConfiguredHardware} from '../modules/cad/bedroom-corner.mjs';
import {wardrobeHingeCount} from '../modules/cad/bedroom-hardware.mjs';
import {bridgedLoft} from '../modules/cad/bedroom-straight-layouts.mjs';
import {mountedHingeLinks,sametPreviewMembers} from '../modules/cad/bedroom-fitting-inspection.mjs';
import {wardrobeRailSockets,ovalRail} from '../modules/cad/bedroom-rail-socket.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';

const entries=wardrobeGalleryEntries(wardrobeCatalogModels('en'));
const keyCount=(records,key)=>records.reduce((counts,row)=>counts.set(row[key],(counts.get(row[key])||0)+1),new Map());
const zero=(counts,key)=>counts.get(key)||0;

for(const entry of entries)test(entry.code+' '+entry.id+' resolves mounted fittings, panel hosts and workshop quantities',()=>{
  // This is the default policy applied to newly opened cards in initializeFittingDesign.
  const spec=resolveWardrobeFittings({shelfConstruction:'auto',...wardrobeGallerySpec(entry)});
  const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
  assert.deepEqual(plan.issues,[]);
  const byId=new Map(parts.map(p=>[p.id,p]));
  assert.equal(byId.size,parts.length,'duplicate fabrication/preview host');
  const pack=unzipSync(workshopZip(core,parts,spec,entry.code));
  const text=name=>pack[name]?strFromU8(pack[name]):'';
  const purchased=JSON.parse(text('Purchased-accessories.json')||'[]');
  const shelfRows=new Map((JSON.parse(text('Shelf-assembly.json')||'{"shelves":[]}').shelves).map(row=>[row.part,row]));
  const doorReviews=new Map(plan.hingeReviews.map(row=>[row.partId,row.code]));
  const mounted=new Map();
  const cupRows=[...plan.frameMounts,...plan.operations.filter(op=>op.role==='hinge-cup')];
  for(const [panel,links] of mountedHingeLinks(parts,plan))for(const link of links){
    assert.ok(byId.has(panel));assert.ok(link.closedCup.every(Number.isFinite));
    mounted.set(link.cup.partId,(mounted.get(link.cup.partId)||0)+1);
  }
  const members=sametPreviewMembers(parts,plan,spec);
  const renderedMemberCount=[...members.values()].flat().length;
  assert.equal(renderedMemberCount,4*plan.runnerMounts.length,'two side rails, each with cabinet and drawer member');
  const socketCount=[...wardrobeRailSockets(parts).values()].flat().length;
  assert.equal(socketCount,parts.filter(part=>part.id.endsWith('-rail')).length*2);

  for(const op of plan.operations){
    const p=byId.get(op.partId);
    assert.ok(p&&p.fabrication!==false,op.partId+' machinable host');
    const r=op.diameter/2;
    assert.ok(r>0&&op.depth>0&&op.depth<p.thickness,op.partId+' blind depth');
    assert.ok(op.x>=r&&op.y>=r&&op.x<=p.width-r+.001&&op.y<=p.height-r+.001,op.partId+' bore bounds');
  }
  for(const joint of plan.joints){
    assert.equal(joint.cam.partId,joint.passage.partId);
    for(const op of [joint.cam,joint.receiver,joint.passage])assert.ok(byId.has(op.partId),op.partId);
    assert.notEqual(joint.cam.partId,joint.receiver.partId);
  }
  if(spec.atticRoof){
    assert.ok(plan.manual.includes('atticTopJointReview'));
    for(const p of parts.filter(p=>/^upright-\d+$/.test(p.id))){
      const joints=plan.joints.filter(j=>j.cam.partId===p.id);
      assert.deepEqual(joints.map(j=>j.station).sort(),['front','rear'],p.id+' supported lower edge');
      assert.ok(joints.every(j=>j.receiver.partId==='base'&&j.passage.edge==='yMin'),p.id+' stock base only');
    }
  }else if(spec.endAngle){
    assert.equal(plan.joints.length,0,'angled ends need a dedicated fixture');
  }else{
    for(const p of parts.filter(p=>/^(wing-)?upright-\d+$/.test(p.id))){
      assert.equal(plan.joints.filter(j=>j.cam.partId===p.id).length,4,p.id+' two bottom, two upper joints');
    }
  }
  const counts=new Map(plan.items.map(({code,quantity})=>[code,quantity]));
  for(const code of ['ZIKON-808-CAM','ZIKON-808-STUD','ZIKON-808-INSERT','ZIKON-808-CAP']){
    assert.equal(zero(counts,code),plan.joints.length,code+' one per real joint');
  }
  for(const [code,count] of keyCount(cupRows,'hardware'))assert.equal(counts.get(code),count);
  assert.equal(zero(counts,'174H7100E'),cupRows.length,'one plate per hinge');
  for(const [code,count] of keyCount(plan.runnerMounts,'sku'))assert.equal(counts.get(code),count);

  for(const [wing,run] of [['',spec],['wing-',spec.returnWing]]){
    if(!run)continue;
    for(const [i,bay] of run.bays.entries()){
      const n=i+1,prefix=wing+'bay-'+n+'-',left=wing+'upright-'+n,right=wing+'upright-'+(n+1);
      for(let k=1;k<=bay.doors;k++){
        const id=prefix+'door-'+k,p=byId.get(id);
        assert.ok(p,id);
        const review=doorReviews.get(id),leafRows=cupRows.filter(row=>row.partId===id);
        if(review){
          assert.equal(leafRows.length,0,id+' partial hinge');
          assert.ok(text('Door-hinge-review.csv').includes(id+','+review),id+' unresolved leaf must be disclosed');
        }else{
          assert.ok(leafRows.length>0,id+' missing hinge and review');
          assert.equal(leafRows.length,wardrobeHingeCount(p),id+' complete set');
          assert.equal(mounted.get(id),leafRows.length,id+' physically matched plates');
          if(p.fabrication===false){
            assert.ok(leafRows.every(op=>op.role==='frame-hinge'));
            assert.ok(text('Aluminium-frame-hinge-order.json').includes(id));
          }
        }
      }
      for(let k=1;k<=bay.drawers;k++){
        const id=prefix+'drawer-'+k+'-bottom',mount=plan.runnerMounts.find(row=>row.partId===id);
        assert.ok(byId.has(id));
        if(!mount){
          const obstructed=bay.doors&&Array.from({length:bay.drawers},(_,j)=>byId.get(prefix+'drawer-'+(j+1)+'-front')).some(front=>!front.previewExternalDrawer);
          assert.ok(obstructed,id+' drawer without runner or known clearance restriction');
          continue;
        }
        assert.equal(mount.leftPanel,left);assert.equal(mount.rightPanel,right);
        assert.equal(byId.get(id).height,mount.boxDepthMm);
        assert.ok(mount.availableDepthMm>=mount.boxDepthMm);
        assert.ok(text('SAMET-fitting-dimensions.csv').includes(id));
        for(const side of ['side-1','side-2'])assert.ok(members.get(id.replace('bottom',side))?.some(member=>member.member==='drawer'&&member.sku===mount.sku));
      }
      for(let k=1;k<=bay.shelves;k++){
        const id=prefix+'shelf-'+k,p=byId.get(id),row=shelfRows.get(id);
        if(k===bay.shelves&&bridgedLoft(run.bays,i-1)){
          assert.equal(p,undefined,'one continuous loft shelf spans these two bays');
          assert.ok(byId.has(wing+'bay-'+i+'-shelf-'+run.bays[i-1].shelves));continue;
        }
        assert.equal(row?.role,p.shelfRole,id+' shelf schedule');
        const pins=plan.operations.filter(op=>op.shelfPartId===id);
        if(p.shelfRole==='fixed'){
          assert.equal(row.jointCount,4,id+' two cam fixings per side');
          assert.equal(pins.length,0);
        }else{
          assert.equal(row.jointCount,0);
          if(!pins.length){assert.ok(p.shelfRole==='review'||spec.endAngle||['front','back'].includes(spec.atticRoof?.lowSide),id+' ordinary shelf lacks four supports');continue;}
          assert.equal(pins.length,4);
          for(const [host,face] of [[left,'top'],[right,'bottom']]){
            assert.equal(pins.filter(op=>op.partId===host&&op.face===face).length,2,id+' pair on inner mounting face');
          }
        }
      }
      for(const id of [prefix+'rail',prefix+'upper-rail']){
        if(!byId.has(id))continue;
        assert.equal(purchased.find(row=>row.item===ovalRail.socket&&row.partId===id)?.quantity,2,id+' end supports');
      }
    }
  }
});
