import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {rigidTransform} from '../cad-face-sketch.mjs';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {wardrobeJoinery} from '../modules/cad/bedroom-joinery.mjs';
import {buildWardrobeHardware} from '../modules/cad/bedroom-hardware.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {planSheets,sheetDrills} from '../cad-sheet-layout.mjs';
import {drillSheetPack} from '../modules/cad/bedroom-drill-pack.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';

const fixture=()=>({...defaultWardrobe(),joinery:'minifix-15',joineryPilotDepth:11});
const ids=parts=>new Map(parts.map(p=>[p.id,p]));
const samePoint=(a,b)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<.00001,JSON.stringify([a,b]));
test('each 18 mm Minifix screw axis connects the exact edge passage, housing axis and mate in assembled space',()=>{
  const spec=fixture(),parts=buildWardrobe(spec),by=ids(parts),plan=buildWardrobeHardware(spec,parts);
  assert.deepEqual(plan.issues,[]);assert.equal(plan.operations.length,32);assert.equal(plan.edgeOperations.length,16);
  assert.deepEqual(plan.items,[{code:'262.26.034',quantity:16},{code:'262.28.020',quantity:16}]);
  assert.deepEqual(by.get('upright-1').drilling[0],{face:'top',x:80,y:34,diameter:15,depth:13.5,role:'minifix-cam',hardware:'262.26.034'});
  assert.deepEqual(by.get('base').drilling[0],{face:'top',x:9,y:80,diameter:5,depth:11,role:'minifix-pilot',hardware:'262.28.020'});
  assert.ok(by.get('upright-4').drilling.every(op=>op.face==='bottom'));
  const mates=new Set();
  for(const op of plan.edgeOperations){
    const p=by.get(op.partId),upper=op.edge==='yMax',tf=rigidTransform(p.pose),y=upper?p.height:0;
    assert.equal(op.z,9);assert.equal(op.diameter,7);assert.equal(op.depth,34);
    const cam=p.drilling.find(c=>c.x===op.x&&Math.abs(c.y-y)===34);
    assert.ok(cam);assert.equal(cam.diameter,15);assert.equal(cam.depth,13.5);
    samePoint(tf.point([op.x,y+(upper?-op.depth:op.depth),op.z]),tf.point([cam.x,cam.y,9]));
    const mate=by.get(upper?'top':'base'),m=rigidTransform(mate.pose),entry=tf.point([op.x,y,9]);
    const pilot=mate.drilling.find(c=>{
      const world=m.point([c.x,c.y,c.face==='top'?mate.thickness:0]);
      return Math.hypot(...world.map((v,i)=>v-entry[i]))<.001;
    });
    assert.ok(pilot);assert.equal(pilot.face,upper?'bottom':'top');assert.equal(pilot.hardware,'262.28.020');
    assert.ok(!mates.has(pilot));mates.add(pilot);
  }
});
test('joinery remains optional and unsupported stock, unknown IDs, absent workshop depth and intersecting bores cannot be machined',()=>{
  assert.ok(buildWardrobe(defaultWardrobe()).every(p=>!p.drilling&&!p.edgeDrilling));
  assert.throws(()=>buildWardrobe({...fixture(),joinery:'unknown'}),RangeError);
  for(const depth of [undefined,7.9,17]){
    const s={...fixture(),joineryPilotDepth:depth},p=buildWardrobe(s),plan=buildWardrobeHardware(s,p);
    assert.equal(plan.issues[0].code,'joineryPilotDepth');assert.deepEqual(plan.edgeOperations,[]);assert.deepEqual(plan.operations,[]);
  }
  const s=fixture(),plain=buildWardrobe(defaultWardrobe());
  const changed=plain.map(p=>p.id==='upright-1'?{...p,thickness:16}:p);
  assert.equal(wardrobeJoinery(s,changed).issues[0].code,'joineryStock');
  const cross=plain.map(p=>p.id==='upright-1'?{...p,holes:[{x:80,y:14,diameter:5}]}:p);
  assert.equal(wardrobeJoinery(s,cross).issues[0].code,'drillConflict');
  Object.assign(s.bays[1],{doors:0,hardware:{runner:'blum-230m4500',runnerPilotDepth:11}});s.depth=517;
  const plan=buildWardrobeHardware(s,buildWardrobe(s));
  assert.ok(plan.issues.some(i=>i.code==='drillConflict'));assert.deepEqual(plan.operations,[]);assert.deepEqual(plan.edgeOperations,[]);
});
test('workshop ZIP separates Häfele edge setups from broad-face bores and other brands',()=>{
  const s=fixture();s.bays[0].hardware={hinge:'blum-clip-110-inserta'};
  const parts=buildWardrobe(s),plan=buildWardrobeHardware(s,parts);assert.deepEqual(plan.issues,[]);
  const zip=unzipSync(workshopZip(core,parts,s,'Cabinet'));
  const rows=strFromU8(zip['Minifix-edge-bores.csv']).trim().split(/\r?\n/);
  assert.equal(rows.length,17);assert.match(rows[1],/^upright-1,1,yMin,80,0,9,0,1,0,7,34,262\.28\.020/);
  assert.match(rows[2],/^upright-1,1,yMax,80,2164,9,0,-1,0,7,34,262\.28\.020/);
  const minifix=JSON.parse(strFromU8(zip['Hafele-Minifix.json'])),blum=JSON.parse(strFromU8(zip['Blum-hardware.json']));
  assert.equal(minifix.faceOperations.length,32);assert.equal(minifix.edgeOperations.length,16);
  assert.equal(blum.operations.length,25);assert.ok(blum.items.every(p=>!p.code.startsWith('262.')));
  assert.ok(strFromU8(zip['Shopping-list.csv']).includes('262.26.034,,16,'));
  assert.ok(minifix.sources.includes('https://files.hafele.co.uk/catalogfiles/www/14CFC299.pdf'));
});

test('editable records and actual nested sheet DXF packs preserve plate bores and separate edge setups',()=>{
  const spec=fixture();
  assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
  const parts=core.parseProject(core.exportProject({...core.emptyProject('Minifix'),parts:buildWardrobe(spec)})).parts;
  const total=parts.reduce((sum,p)=>sum+(p.edgeDrilling?.length||0),0);assert.equal(total,16);
  const width=2800,height=2440,sheets=planSheets(parts,{width,height,kerf:6,margin:10,woodOnly:true},core);
  let circles=0,edgeRows=0;
  for(const [i,sheet] of sheets.entries()){
    const face=sheetDrills(sheet,width);
    if(!face.length)continue;
    const files=unzipSync(drillSheetPack(sheet,width,height,core,i+1));
    for(const [file,bytes] of Object.entries(files)){
      if(file.endsWith('.dxf'))circles+=(strFromU8(bytes).match(/\r?\nCIRCLE\r?\n/g)||[]).length;
      if(file==='edge-drilling.csv')edgeRows+=strFromU8(bytes).trim().split(/\r?\n/).length-1;
    }
  }
  assert.equal(circles,32);assert.equal(edgeRows,16);
});
