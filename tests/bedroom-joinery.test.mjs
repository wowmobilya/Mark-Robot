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
  assert.deepEqual(by.get('base').drilling[0],{face:'top',x:9,y:80,diameter:3,depth:11,role:'minifix-pilot',hardware:'262.28.020'});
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
  assert.equal(minifix.bolt.pilotDiameterMm,3);
  assert.equal(strFromU8(zip['Minifix-assembly-map.csv']).trim().split(/\r?\n/).length,17);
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

test('the Zikon kit rebuilds machining and purchase quantities from the current wardrobe and is removable',()=>{
  const spec={...defaultWardrobe(),joinery:'zikon-808'};
  const pack=s=>unzipSync(workshopZip(core,buildWardrobe(s),s,'Resize'));
  const getPlan=s=>buildWardrobeHardware(s,buildWardrobe(s));
  const initial=getPlan(spec);
  const resized={...spec,width:2000,height:2400,depth:670};
  const updated=getPlan(resized);
  assert.deepEqual(initial.issues,[]);assert.deepEqual(updated.issues,[]);
  assert.equal(initial.edgeOperations.length,16);
  assert.equal(updated.edgeOperations.length,16);
  const maximum=(ops,id,axis)=>Math.max(...ops.filter(op=>op.partId===id).map(op=>op[axis]));
  assert.equal(maximum(updated.operations,'upright-1','y')-maximum(initial.operations,'upright-1','y'),200);
  assert.equal(maximum(updated.edgeOperations,'upright-1','x')-maximum(initial.edgeOperations,'upright-1','x'),70);
  assert.equal(maximum(updated.operations,'base','x')-maximum(initial.operations,'base','x'),200);
  const enabled=pack(resized),shopping=strFromU8(enabled['Shopping-list.csv']);
  assert.deepEqual(updated.items.map(i=>i.code).sort(),['ZIKON-808-CAM','ZIKON-808-CAP','ZIKON-808-INSERT','ZIKON-808-STUD']);
  for(const {code,quantity} of updated.items){
    assert.equal(quantity,16);assert.ok(shopping.includes(code+',,16,'));
  }
  assert.ok(enabled['CNC-Panels/upright-1-front.dxf']);assert.ok(enabled['Minifix-edge-bores.csv']);
  assert.ok(enabled['Zikon-808.json']);assert.ok(!enabled['Hafele-Minifix.json']);
  for(const clean of [defaultWardrobe(),{...resized,joinery:'none'}]){
    const disabled=getPlan(clean),zip=pack(clean);
    assert.deepEqual(disabled.operations,[]);assert.deepEqual(disabled.edgeOperations,[]);assert.deepEqual(disabled.items,[]);
    assert.ok(Object.keys(zip).every(name=>!/minifix|zikon/i.test(name)));
    assert.ok(!zip['Machining-setups.csv']);
    assert.ok(!strFromU8(zip['CNC-Panels/upright-1-front.dxf']).includes('MINIFIX_'));
  }
});

test('fixed Zikon shelf edge entries meet real insert centres on both supporting panels in sheet and workshop coordinates',()=>{
  const spec={...defaultWardrobe(),joinery:'zikon-808',joineryShelves:true};
  const parts=buildWardrobe(spec),by=ids(parts),plan=buildWardrobeHardware(spec,parts);
  assert.deepEqual(plan.issues,[]);
  const edges=plan.edgeOperations.filter(op=>op.edge==='xMin'||op.edge==='xMax');
  assert.ok(edges.length>0);assert.deepEqual(new Set(edges.map(op=>op.edge)),new Set(['xMin','xMax']));
  const exportParts=core.parseProject(core.exportProject({...core.emptyProject('808 shelves'),parts})).parts;
  assert.equal(exportParts.flatMap(p=>p.edgeDrilling||[]).filter(e=>['xMin','xMax'].includes(e.edge)).length,edges.length);
  const inserts=plan.operations.filter(op=>op.role==='minifix-insert');
  const used=new Set(),zip=unzipSync(workshopZip(core,parts,spec,'808'));
  const exportRows=strFromU8(zip['Minifix-edge-bores.csv']).trim().split(/\r?\n/).slice(1).map(row=>row.split(','));
  for(const edge of edges){
    const part=by.get(edge.partId),left=edge.edge==='xMin',localX=left?0:part.width;
    const world=rigidTransform(part.pose).point([localX,edge.y,edge.z]);
    assert.equal(edge.diameter,8);assert.ok(edge.depth>=28.272);
    const cam=part.drilling.find(op=>op.role==='minifix-cam'&&Math.abs(op.x-(localX+(left?1:-1)*28.272))<.002&&op.y===edge.y);
    assert.ok(cam);assert.equal(cam.diameter,15);assert.equal(cam.depth,13.5);
    assert.ok(Math.abs(edge.z-(cam.face==='bottom'?6.372:part.thickness-6.372))<.002);
    const mate=inserts.find(op=>{
      const upright=by.get(op.partId),entry=rigidTransform(upright.pose).point([op.x,op.y,op.face==='bottom'?0:upright.thickness]);
      return Math.hypot(...entry.map((value,i)=>value-world[i]))<.002;
    });
    assert.ok(mate);assert.ok(!used.has(mate));used.add(mate);
    assert.equal(mate.diameter,8);assert.equal(mate.depth,10);
    const csv=exportRows.find(r=>r[0]===part.id&&r[2]===edge.edge&&Number(r[4])===edge.y);
    assert.ok(csv);assert.deepEqual(csv.slice(3,9).map(Number),[localX,edge.y,edge.z,left?1:-1,0,0]);
  }
  const sheets=planSheets(exportParts,{width:2800,height:2440,kerf:6,margin:10,woodOnly:true},core);
  const scoped=[];let cncCircles=0;
  for(const [i,sheet] of sheets.entries()){
    if(!sheet.placements.some(p=>p.part.drilling?.length||p.part.edgeDrilling?.length))continue;
    const files=unzipSync(drillSheetPack(sheet,2800,2440,core,i+1));
    for(const [name,data] of Object.entries(files)){
      if(name.endsWith('.dxf'))cncCircles+=(strFromU8(data).match(/\r?\nCIRCLE\r?\n/g)||[]).length;
    }
    if(!files['edge-drilling.csv'])continue;
    const data=strFromU8(files['edge-drilling.csv']).trim().split(/\r?\n/).slice(1)
      .map(row=>row.split(',').map(value=>value.replace(/^"|"$/g,'')));
    for(const row of data.filter(r=>r[5]==='xMin'||r[5]==='xMax')){
      const p=by.get(row[1]),left=row[5]==='xMin';
      assert.equal(Number(row[6]),left?0:p.width);assert.equal(row[9].replace(/^'/,''),left?'+X':'-X');
      const op=edges.find(e=>e.partId===p.id&&e.edge===row[5]&&e.y===Number(row[7]));
      assert.ok(op);scoped.push(op);
    }
  }
  assert.equal(new Set(scoped).size,edges.length);
  assert.equal(cncCircles,plan.operations.length);
});

test('opposing ten-millimetre Zikon inserts on one eighteen-millimetre shared panel never break into each other',()=>{
  const bay={weight:1,shelves:3,drawers:0,doors:0,rail:false};
  const spec={...defaultWardrobe(),joinery:'zikon-808',joineryShelves:true,bays:[{...bay},{...bay}]};
  const parts=buildWardrobe(spec),plan=buildWardrobeHardware(spec,parts);
  assert.deepEqual(plan.issues,[]);
  const inserts=plan.operations.filter(o=>o.partId==='upright-2'&&o.role==='minifix-insert');
  const front=inserts.filter(o=>o.face==='top'),back=inserts.filter(o=>o.face==='bottom');
  assert.equal(front.length,6);assert.equal(back.length,6);
  for(const first of front)for(const second of back){
    assert.ok(Math.hypot(first.x-second.x,first.y-second.y)>(first.diameter+second.diameter)/2);
  }
  const unfixed={...spec,joineryShelves:false};
  const shell=buildWardrobeHardware(unfixed,buildWardrobe(unfixed));
  assert.equal(shell.edgeOperations.length,12);assert.ok(shell.edgeOperations.every(o=>o.partId.startsWith('upright-')));
});
test('automatic structural shelves stay flush after edits and use matched cams instead of lift-out pins',async()=>{
  const {resolveWardrobeFittings}=await import('../modules/cad/bedroom-fitting-assist.mjs');
  const {buildConfiguredWardrobe,buildConfiguredHardware}=await import('../modules/cad/bedroom-corner.mjs');
  const {wardrobeCatalogModels,wardrobeGalleryEntries,wardrobeGallerySpec}=await import('../modules/cad/bedroom-showroom.mjs');
  const bay={weight:1,shelves:3,drawers:0,rail:false,doors:0};
  const base={...defaultWardrobe(),width:900,bays:[bay],shelfConstruction:'auto'};
  for(const [height,width,count,back,fixed] of [[2200,900,3,true,1],[1750,720,5,true,1],[1300,600,3,true,0],[1100,700,3,false,1],[1800,800,0,true,0]]){
    const fitted=resolveWardrobeFittings({...base,height,width,back,bays:[{...bay,shelves:count}]});
    const parts=buildConfiguredWardrobe(fitted),plan=buildConfiguredHardware(fitted,parts);
    assert.deepEqual(plan.issues,[]);
    const shelves=parts.filter(p=>p.shelfRole),locked=shelves.filter(p=>p.shelfRole==='fixed');
    assert.equal(locked.length,fixed);
    assert.equal(plan.operations.filter(op=>op.role==='shelf-pin').length,4*(count-fixed));
    assert.equal(plan.joints.filter(j=>j.cam.partId.includes('-shelf-')).length,4*fixed);
    for(const shelf of shelves){
      assert.equal(shelf.width,width-36-(shelf.shelfRole==='fixed'?0:2));
      assert.equal((shelf.edgeDrilling||[]).length,shelf.shelfRole==='fixed'?4:0);
    }
    assert.equal(plan.items.find(it=>it.code==='ZIKON-808-CAP').quantity,8+4*fixed);
    assert.equal(parseWardrobeDesign(serializeWardrobeDesign(fitted)).shelfConstruction,'auto');
    if(count===5){
      const files=unzipSync(workshopZip(core,parts,fitted,'Shelves'));
      const schedule=JSON.parse(strFromU8(files['Shelf-assembly.json'])).shelves;
      assert.deepEqual(schedule.filter(row=>row.jointCount===4).map(row=>row.part),locked.map(p=>p.id));
      assert.equal(JSON.parse(strFromU8(files['MESAN-shelf-pins.json'])).quantity,16);
      for(const row of schedule){
        assert.equal(row.supportBores.length,row.role==='fixed'?0:4);
        assert.equal(row.joints.length,row.jointCount);
        assert.ok(row.supportBores.every(op=>op.shelfPartId===row.part&&op.diameter===5&&op.depth===8.2));
        assert.ok(row.joints.every(j=>j.cam.partId===row.part&&j.passage.partId===row.part&&j.receiver.partId.startsWith('upright-')));
      }
      const saved=core.parseProject(core.exportProject({...core.emptyProject('Shelf'),parts}));
      assert.deepEqual(saved.parts.filter(p=>p.shelfReason==='brace').map(p=>p.id),locked.map(p=>p.id));
    }
  }
  const legacy=resolveWardrobeFittings({...base,shelfConstruction:undefined});
  assert.equal(buildConfiguredWardrobe(legacy).filter(p=>p.shelfRole==='fixed').length,0);
  const review=resolveWardrobeFittings({...base,joinery:'none'});
  assert.ok(buildConfiguredHardware(review,buildConfiguredWardrobe(review)).manual.includes('shelfJointReview'));
  const entries=wardrobeGalleryEntries(wardrobeCatalogModels('en'));
  const guarded=new Set();
  for(const entry of entries){
    const source=wardrobeGallerySpec(entry);
    const spec=resolveWardrobeFittings({...source,shelfConstruction:'auto',
      bays:source.bays.map(b=>({...b,shelfConstruction:'movable'}))});
    const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
    assert.deepEqual(plan.issues,[],entry.code);
    for(const shelf of parts.filter(p=>['bridge','divider'].includes(p.shelfReason))){
      if(spec.atticRoof||spec.endAngle)continue;
      guarded.add(shelf.shelfReason);
      assert.equal(shelf.shelfRole,'fixed',entry.code);
      assert.equal(plan.joints.filter(j=>j.cam.partId===shelf.id).length,4,entry.code);
    }
  }
  assert.deepEqual(guarded,new Set(['bridge','divider']));
});

test('backless hanging bay exports the bracing note even without shelves',()=>{
  const spec={...defaultWardrobe(),width:900,back:false,shelfConstruction:'auto',
    bays:[{shelves:0,drawers:0,doors:0,rail:true}]};
  const zip=unzipSync(workshopZip(core,buildWardrobe(spec,'en'),spec,'Hanging'));
  const report=JSON.parse(strFromU8(zip['Shelf-assembly.json']));
  assert.deepEqual(report.shelves,[]);
  assert.equal(report.backPanel,false);
  assert.match(report.installation,/lateral bracing and wall fixings/);
});
