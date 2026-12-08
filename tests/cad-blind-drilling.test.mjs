import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {planSheets,sheetDrills,sheetDxf} from '../cad-sheet-layout.mjs';
import {drillSheetPack} from '../modules/cad/bedroom-drill-pack.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';
const top={x:21,y:74,face:'top',diameter:35,depth:13,hardware:'fixture',role:'cup'};
const bottom={x:16,y:110,face:'bottom',diameter:5,depth:11.5,hardware:'fixture',role:'mount'};
const p={id:'a',name:'A',material:'MDF',type:'panel',x:0,y:0,width:90,height:175,thickness:18,quantity:1,drilling:[top,bottom]};
test('native blind machining stays face-specific and rejects through cuts, collisions and resizing',()=>{
  const pack=core.parseProject(core.exportProject({...core.emptyProject('test'),parts:[p]}));
  assert.deepEqual(pack.parts[0].drilling,p.drilling);
  for(const patch of [{drilling:[{...top,depth:18}]},{drilling:[top,{...top,face:'bottom'}]},{width:150}])
    assert.throws(()=>core.validatePart({...pack.parts[0],...patch}));
  assert.throws(()=>core.exportDxf(pack),/drillingSetups/);
});
test('rotated repeated panels flip about whole sheet for reverse-face bore; back contains references only',()=>{
  const w=400,h=120;
  const sheets=planSheets([p],{width:w,height:h,margin:10,kerf:4,sets:2,rotateMdf:true},core);
  assert.equal(sheets.length,1);
  const sheet=sheets[0],ops=sheetDrills(sheet,w);
  for(const [i,v] of sheet.placements.entries()){
    assert.equal(v.rotated,true);
    assert.equal(ops[i*2].setupX,v.x+175-74);
    assert.equal(ops[i*2+1].setupX,w-v.x-(175-110));
    assert.equal(ops[i*2+1].setupY,v.y+16);
  }
  const files=unzipSync(drillSheetPack(sheet,w,h,core,3));
  assert.match(strFromU8(files['sheet-3-front.dxf']),/BLUM_TOP_D35_Z13/);
  const reverse=strFromU8(files['sheet-3-back.dxf']);
  assert.match(reverse,/BLUM_BOTTOM_D5_Z11.5/);
  assert.doesNotMatch(reverse,/CUT_PROFILES|BLUM_TOP/);
  assert.equal(core.importDxf(sheetDxf(sheet,w,h,core)).ok,false);
  assert.equal(strFromU8(files['drilling.csv']).trim().split('\r\n').length,5);
});
