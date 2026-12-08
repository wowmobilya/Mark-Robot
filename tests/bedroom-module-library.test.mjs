import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {rigidTransform} from '../cad-face-sketch.mjs';
import {planSheets,sheetDxf} from '../cad-sheet-layout.mjs';
import {gridModuleLayouts,gridLayoutById,resolveWardrobeStations} from '../modules/cad/bedroom-module-library.mjs';
import {defaultWardrobe,buildWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredWardrobe,validateConfiguredPartCount} from '../modules/cad/bedroom-corner.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {buildWardrobeHardware} from '../modules/cad/bedroom-hardware.mjs';
import {wardrobeClearDimensions} from '../modules/cad/bedroom-viewport.mjs';

function bayFor(layout){
  const {shelves,drawers,rail,id}=layout;
  return {weight:1,shelves,drawers,rail,moduleLayout:id,doors:1};
}
function partBounds(part){
  const transform=rigidTransform(part.pose);
  const points=core.partVertices(part).flatMap(([x,y])=>[0,part.thickness].map(z=>transform.point([x,y,z])));
  return [0,1,2].map(axis=>[Math.min(...points.map(p=>p[axis])),Math.max(...points.map(p=>p[axis]))]);
}
test('all sixteen Grid choices produce disjoint, measurable, nestable real parts and stable IDs',()=>{
  assert.equal(gridModuleLayouts.length,16);
  assert.equal(gridModuleLayouts.filter(p=>p.external).length,4);
  for(const layout of gridModuleLayouts){
    const bay=bayFor(layout),spec={...defaultWardrobe(),width:800,bays:[bay]};
    const parts=buildWardrobe(spec),bounds=parts.map(partBounds);
    for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
      assert.ok(!bounds[i].every(([lo,hi],a)=>Math.min(hi,bounds[j][a][1])-Math.max(lo,bounds[j][a][0])>.001),
        [layout.id,parts[i].id,parts[j].id].join(' '));
    }
    assert.equal(parts.length,validateConfiguredPartCount(spec));
    assert.equal(parts.filter(p=>p.id.endsWith('-rail')).length,layout.rails);
    assert.equal(parts.filter(p=>p.id.includes('-shelf-')).length,layout.shelves);
    const measures=wardrobeClearDimensions(parts)[0].openings;
    assert.equal(measures.filter(m=>m.kind==='drawerInside').length,layout.drawers);
    assert.equal(measures.filter(m=>m.kind==='hanging').length,layout.rails);
    assert.ok(measures.every(m=>m.mm>0));
    const sheets=planSheets(parts,{width:2800,height:2440,kerf:6,margin:10,woodOnly:true},core);
    assert.deepEqual(sheets.flatMap(s=>s.placements.map(row=>row.part.id)).sort(),parts.filter(p=>p.fabrication!==false).map(p=>p.id).sort());
    for(const sheet of sheets)assert.match(sheetDxf(sheet,2800,2440,core),/LWPOLYLINE/);
  }
});
test('outside fronts clear the upper door, mixed drawers remain inset, and both arms survive file round trip',()=>{
  const main=bayFor(gridLayoutById('grid-outer-shelves-three')),wing=bayFor(gridLayoutById('grid-double-hang'));
  main.led=false;wing.led=true;
  const spec={...defaultWardrobe(),width:760,bays:[main],returnWing:{width:700,bays:[wing]}};
  assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
  const parts=buildConfiguredWardrobe(spec),by=id=>parts.find(p=>p.id===id);
  assert.equal(parts.length,validateConfiguredPartCount(spec));
  assert.ok(by('wing-bay-1-upper-rail'));
  const face=by('bay-1-drawer-2-front'),door=by('bay-1-door-1');
  assert.equal(face.pose.origin[1],door.pose.origin[1]);
  assert.ok(by('bay-1-drawer-3-front').pose.origin[1]>face.pose.origin[1]+face.thickness);
  assert.equal(door.pose.origin[2]-(face.pose.origin[2]+face.height),4);
  assert.equal(parts.filter(p=>p.previewExternalDrawer).length,2);
  main.moduleLayout='unknown';assert.throws(()=>serializeWardrobeDesign(spec));
});
test('grid stations follow resized heights, and Blum drilling follows each drawer bottom',()=>{
  const bay=bayFor(gridLayoutById('grid-shelves-raised'));bay.doors=0;bay.hardware={runner:'blum-230m4500',runnerPilotDepth:12};
  const spec={...defaultWardrobe(),bays:[bay]};
  for(const height of [1900,2500]){
    spec.height=height;
    const parts=buildWardrobe(spec),hardware=buildWardrobeHardware(spec,parts);
    assert.deepEqual(hardware.issues,[]);
    const row=hardware.operations.filter(op=>op.partId==='upright-1');
    for(const bottom of parts.filter(p=>p.id.endsWith('-bottom'))){
      const z=bottom.pose.origin[2]-18+14.5;assert.ok(row.some(op=>Math.abs(op.y-z)<.001));
    }
  }
  const ext=bayFor(gridLayoutById('grid-outer-hang'));
  ext.hardware={runner:'blum-230m4500',runnerPilotDepth:12,hinge:'blum-clip-110-inserta'};
  const extSpec={...defaultWardrobe(),width:570,bays:[ext]};
  const drawn=buildWardrobe(extSpec),report=buildWardrobeHardware(extSpec,drawn);
  assert.deepEqual(report.issues,[]);assert.ok(report.operations.some(op=>op.role==='hinge-cup'));
  assert.throws(()=>resolveWardrobeStations({...bay,shelves:0},2200));
  assert.throws(()=>resolveWardrobeStations(bayFor(gridLayoutById('grid-double-hang')),700),e=>e.code==='bayHeight');
});
