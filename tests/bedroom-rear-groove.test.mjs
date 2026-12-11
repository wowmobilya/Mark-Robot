import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {sheetDxf,sheetGrooves,planSheets} from '../cad-sheet-layout.mjs';
import {defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {defaultRearGroove,defaultRearRebate,validBackMachining,partBackShoulder} from '../modules/cad/bedroom-rebate.mjs';
import {buildConfiguredWardrobe,buildConfiguredHardware,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {drillSheetPack} from '../modules/cad/bedroom-drill-pack.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';

const design=(settings={})=>({...defaultWardrobe(),backPanel:defaultRearGroove(),...settings});
test('captured sheet engages four inward faces on each wall, clears interior stock and preserves the specified rear lip',()=>{
  for(const corner of [false,true])for(const [grooveWidthMm,grooveDepthMm,rearLandMm] of [[5,10,10],[5.4,8,12]]){
    const spec=design({backPanel:{...defaultRearGroove(),grooveWidthMm,grooveDepthMm,rearLandMm},joinery:'zikon-808',baseStyle:'recessed'});
    if(corner)spec.returnWing=defaultReturnWing();
    const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
    assert.deepEqual(plan.issues,[]);
    for(const prefix of corner?['','wing-']:['']){
      const width=prefix?spec.returnWing.width:spec.width,get=id=>parts.find(p=>p.id===prefix+id);
      const pos=p=>(p.wardrobeLocalPose??p.pose).origin,back=get('back'),shoulder=rearLandMm+grooveWidthMm;
      assert.equal(partBackShoulder(get('base')),shoulder);
      assert.equal(back.thickness,4.5);assert.equal(back.width,width-2*(18-grooveDepthMm));
      assert.equal(back.height,spec.height-65-2*(18-grooveDepthMm));
      assert.deepEqual(pos(back),[18-grooveDepthMm,spec.depth-shoulder+4.5,65+18-grooveDepthMm]);
      const last='upright-'+((prefix?spec.returnWing:spec).bays.length+1);
      for(const [id,edge,face] of [['base','yMax','top'],['top','yMax','bottom'],['upright-1','xMax','top'],[last,'xMax','bottom']]){
        const p=get(id),cut=p.rearGroove;
        assert.deepEqual(cut,{edge,face,grooveWidthMm,grooveDepthMm,rearLandMm});
        assert.equal(p.rearRebate,undefined);assert.equal(p.thickness-grooveDepthMm,18-grooveDepthMm);
        assert.equal(pos(p)[1]+(edge==='xMax'?p.width:p.height),spec.depth);
      }
      for(const p of parts.filter(p=>p.id.startsWith(prefix+'bay-')&&p.id.includes('-shelf-')))assert.ok(pos(p)[1]+p.height<=spec.depth-shoulder);
    }
  }
});

test('groove cuts, rear retained strip and opposite-face web have distinct collision tests',()=>{
  const p=buildConfiguredWardrobe(design()).find(p=>p.id==='base');
  const boring=(offset,face='top',depth=6)=>({x:80,y:p.height-offset,diameter:3,depth,face,role:'trial',hardware:'trial'});
  for(const outside of [5,20])assert.doesNotThrow(()=>core.validatePart({...p,drilling:[boring(outside)]}));
  assert.throws(()=>core.validatePart({...p,drilling:[boring(12)]}));
  assert.doesNotThrow(()=>core.validatePart({...p,drilling:[boring(12,'bottom',7)]}));
  assert.throws(()=>core.validatePart({...p,drilling:[boring(12,'bottom',8)]}));
  const edge={edge:'yMax',x:80,z:12,diameter:3,depth:5,role:'trial',hardware:'trial'};
  assert.doesNotThrow(()=>core.validatePart({...p,edgeDrilling:[edge]}));
  assert.throws(()=>core.validatePart({...p,edgeDrilling:[{...edge,depth:11}]}));
  assert.throws(()=>core.validatePart({...p,rearRebate:{edge:'yMax',face:'top',recessMm:5,overlapMm:9}}));
  assert.ok(validBackMachining(design(),defaultRearRebate()));
  for(const patch of [{grooveWidthMm:4.4},{grooveDepthMm:0},{grooveDepthMm:18},{rearLandMm:0},{rearLandMm:400},{rearLandMm:NaN}]){
    const spec=design({backPanel:{...defaultRearGroove(),...patch}});assert.equal(validBackMachining(spec,spec.backPanel),false);
    assert.throws(()=>buildConfiguredWardrobe(spec));
  }
  assert.throws(()=>buildConfiguredWardrobe(design({atticRoof:{lowSide:'left',lowHeight:1450}})),/backRebate/);
});

test('native file, setup-specific DXFs, rotated-sheet guard, nesting and print all use the actual captured slot',()=>{
  const spec=design(),parts=buildConfiguredWardrobe(spec),zip=unzipSync(workshopZip(core,parts,spec,'Groove'));
  const text=file=>strFromU8(zip[file]),report=JSON.parse(text('Rear-groove.json'));
  assert.equal(zip['Rear-rebate.json'],undefined);assert.equal(report.facePockets.length,4);
  assert.equal(report.shoulderFromRearMm,15);assert.equal(report.installedBackSetbackMm,10.5);assert.equal(report.slotClearanceMm,.5);
  assert.ok(report.remainingStock.every(p=>p.webMm===8));assert.match(report.assembly,/before fitting the top/);
  const native=core.parseProject(text('Wardrobe.markcad.json')),hosts=native.parts.filter(p=>p.rearGroove);
  assert.equal(hosts.length,4);assert.throws(()=>core.exportDxf(native),/drillingSetups/);
  for(const p of hosts){
    const {edge,face}=p.rearGroove,back=face==='bottom',vertical=edge==='xMax';
    const slice={material:p.material,placements:[{part:p,x:30,y:40,set:1,copy:1}]};
    const op=sheetGrooves(slice,2800)[0],x1=vertical?30+p.width-15:30,x2=vertical?30+p.width-10:30+p.width;
    assert.equal(op.xMin,back?2800-x2:x1);assert.equal(op.xMax,back?2800-x1:x2);
    assert.equal(op.yMin,vertical?40:40+p.height-15);assert.equal(op.yMax,vertical?40+p.height:40+p.height-10);
    const layer='GROOVE_'+face.toUpperCase()+'_W5_Z10_L10';
    assert.ok(text('CNC-Panels/'+p.id+(back?'-back':'-front')+'.dxf').includes(layer));
    const packet=unzipSync(drillSheetPack(slice,2800,2440,core,1));
    assert.ok(strFromU8(packet[back?'sheet-1-back.dxf':'sheet-1-front.dxf']).includes(layer));
    assert.ok(packet['groove-pockets.csv']);assert.equal(packet['rebate-pockets.csv'],undefined);
    slice.placements[0].rotated=true;assert.throws(()=>sheetDxf(slice,2800,2440,core),/badGeometry/);
  }
  assert.equal((text('Workshop-cards.html').match(/class="shop-groove"/g)||[]).length,4);
  assert.match(text('Workshop-cards.html'),/Groove|groove/);assert.match(text('Workshop-cards.html'),/Rear land 10 mm/);
  assert.ok(planSheets(native.parts,{width:2800,height:2440,kerf:5,margin:10,woodOnly:true,rotateMdf:true},core).flatMap(s=>s.placements).filter(p=>p.part.rearGroove).every(p=>!p.rotated));
});
