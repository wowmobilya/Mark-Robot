import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {isWoodStock,planSheets,sheetStockKey,sheetDxf} from '../cad-sheet-layout.mjs';

const stock={width:2800,height:2100,margin:10,kerf:3};
const panel=(id,width,height,rest={})=>({id,name:id,type:'panel',x:0,y:0,width,height,thickness:18,quantity:1,material:'MDF',...rest});
function verify(sheets,options){
  for(const sheet of sheets)for(const [i,a] of sheet.placements.entries()){
    assert.equal(a.part.thickness,sheet.thickness);assert.equal(a.part.material,sheet.material);
    assert.ok(a.x>=options.margin&&a.y>=options.margin&&a.x+a.width<=options.width-options.margin&&a.y+a.height<=options.height-options.margin);
    for(const b of sheet.placements.slice(i+1))assert.ok(a.x+a.width+options.kerf<=b.x||b.x+b.width+options.kerf<=a.x||a.y+a.height+options.kerf<=b.y||b.y+b.height+options.kerf<=a.y);
  }
}

test('2800 × 2100 mm boards pool every physical copy across sets while preserving grain and exact stock gauges',()=>{
  const parts=[panel('a',900,650,{quantity:2}),panel('b',400,600),panel('deck',400,600,{material:'Plywood',finish:'plywood'}),panel('thin',400,600,{thickness:8}),panel('foam',300,300,{finish:'foam'}),panel('cloth',300,300,{material:'Fabric'}),panel('arm',2500,2000,{fabrication:false})];
  const sheets=planSheets(parts,{...stock,sets:2,woodOnly:true},core);verify(sheets,stock);
  assert.equal(sheets.length,3);assert.equal(sheets.flatMap(s=>s.placements).length,10);
  const mdf=sheets.find(s=>s.material==='MDF'&&s.thickness===18);
  assert.deepEqual(mdf.placements.map(p=>p.set).sort(),[1,1,1,2,2,2]);
  assert.equal(mdf.placements.filter(p=>p.part.id==='a').length,4);
  const only=planSheets(parts,{...stock,sets:2,woodOnly:true,stockKey:sheetStockKey(parts[2])},core);
  assert.equal(only.length,1);assert.ok(only[0].placements.every(p=>p.part.id==='deck'));
  for(const material of ['إسفنج','قماش','Sünger','tissu','Поролон','fabric on plywood'])assert.equal(isWoodStock(panel('soft',30,50,{material})),false);
});

test('quarter-turns only affect opted-in plain MDF and SVG geometry agrees with the exported turned outline',()=>{
  const triangle={...panel('triangle',1500,2500),type:'outline',points:[[0,0],[1500,0],[0,2500]]};
  assert.throws(()=>planSheets([triangle],stock,core),/badGeometry/);
  for(const patch of [{material:'Plywood'},{finish:'oak'},{material:'MDF veneer'}]){
    assert.throws(()=>planSheets([{...triangle,...patch}],{...stock,rotateMdf:true},core),/badGeometry/);
  }
  const result=planSheets([triangle],{...stock,rotateMdf:true},core);verify(result,stock);
  const placed=result[0].placements[0];assert.equal(placed.rotated,true);
  assert.deepEqual(triangle.points,[[0,0],[1500,0],[0,2500]]);
  const drawing=core.importDxf(sheetDxf(result[0],stock.width,stock.height,core));
  assert.equal(drawing.ok,true);assert.equal(drawing.unit,4);
  assert.match(drawing.parts[0].name,/STOCK_REFERENCE/);assert.match(drawing.parts[1].name,/CUT_PROFILES/);
  assert.deepEqual(drawing.parts[1].points,placed.part.points);
});

test('a DXF entity limit never forces the purchase of a second sheet; large cut batches retain distinct handles',()=>{
  const sheets=planSheets([panel('tab',30,30)],{...stock,sets:300},core);
  assert.equal(sheets.length,1);assert.equal(sheets[0].placements.length,300);
  const pairs=sheetDxf(sheets[0],stock.width,stock.height,core);
  const entities=[...pairs.matchAll(/\r\n5\r\n([A-F0-9]+)\r\n100\r\nAcDbEntity\r\n8\r\n(CUT_PROFILES|STOCK_REFERENCE)\r\n/g)];
  assert.equal(entities.length,301);assert.equal(new Set(entities.map(match=>match[1])).size,301);
  assert.throws(()=>planSheets([panel('tab',30,30)],{...stock,sets:4097},core),/tooLarge/);
  for(const sets of [0,-1,1.5,Infinity])assert.throws(()=>planSheets([panel('tab',30,30)],{...stock,sets},core),/badQuantity/);
});

test('rear-face DXF retains the closed panel at offsets equal to DXF group codes',()=>{
  for(const margin of [10,42]){
    const options={...stock,margin};
    const [sheet]=planSheets([panel('gate',100,120)],options,core);
    const drawing=core.importDxf(sheetDxf(sheet,options.width,options.height,core,'bottom'));
    assert.equal(drawing.ok,true);
    assert.equal(drawing.unit,4);
    const mirrored=drawing.parts.find(item=>item.name.includes('PIECE_REFERENCE'));
    assert.deepEqual(core.size(mirrored),{width:100,height:120});
    assert.equal(core.partVertices(mirrored).length,4);
    assert.equal(mirrored.x,options.width-margin-100);
    assert.equal(mirrored.y,margin);
  }
});
