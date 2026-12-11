import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWardrobeHardware} from '../modules/cad/bedroom-hardware.mjs';
import {buildWardrobe,defaultWardrobe} from '../modules/cad/bedroom-wardrobe.mjs';
import {buildConfiguredHardware,buildConfiguredWardrobe,buildConfiguredWardrobeRuns,defaultReturnWing} from '../modules/cad/bedroom-corner.mjs';
import {planWardrobeFittings,resolveWardrobeFittings,setWardrobeFittingMode,wardrobeFittingMode} from '../modules/cad/bedroom-fitting-assist.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {fittingInspectionTargets} from '../modules/cad/bedroom-fitting-inspection.mjs';
import {rigidTransform} from '../cad-face-sketch.mjs';
import {inspectBay} from '../modules/cad/bedroom-models.mjs';
import {wardrobeCatalogModels,wardrobeGalleryEntries,wardrobeGallerySpec} from '../modules/cad/bedroom-showroom.mjs';
import {wardrobeDoorScene} from '../modules/cad/bedroom-realistic.mjs';
import core from '../cad-core.js';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';

const hinge='blum-clip-110-inserta',runner='blum-230m4500';
function make(spec){
  const parts=buildWardrobe(spec),hardware=buildWardrobeHardware(spec,parts);
  const attached=parts.flatMap(p=>(p.drilling||[]).map(op=>({partId:p.id,...op})));
  assert.equal(attached.length,hardware.operations.length);
  return {parts,...hardware};
}
function newRunner(){
  const spec=defaultWardrobe();
  Object.assign(spec.bays[0],{doors:0,drawers:1,rail:false,hardware:{runner,runnerPilotDepth:12}});
  return spec;
}
test('validated shelf-edit assembly matches fresh panel drills, local runs and hardware on both walls',()=>{
  for(const corner of [false,true]){
    const initial=defaultWardrobe();
    if(corner)initial.returnWing=defaultReturnWing();
    const fitted=resolveWardrobeFittings(initial,'tr');
    for(const run of [fitted,...(corner?[fitted.returnWing]:[])]){
      run.bays[0]={...run.bays[0],shelves:4};
    }
    const stable=resolveWardrobeFittings(fitted,'tr');
    let assembly;
    const resolved=resolveWardrobeFittings(stable,'tr',checked=>{assembly=checked;});
    assert.equal(resolved,stable);
    const canonical=buildConfiguredWardrobeRuns(resolved,'tr');
    assert.deepEqual(assembly.localParts,canonical.localParts);
    assert.deepEqual(assembly.parts,canonical.parts);
    assert.deepEqual(assembly.hardware,buildConfiguredHardware(resolved,canonical.parts));
  }
});

test('enabling shelf pins cannot reuse panels drilled before that hardware selection',()=>{
  const spec=defaultWardrobe();
  spec.bays[0]={...spec.bays[0],shelves:4};
  const fitted=resolveWardrobeFittings(spec);
  const hasPins=fitted.bays.find(b=>b.hardware?.shelfSupport);
  assert.ok(hasPins);
  delete hasPins.hardware.shelfSupport;
  let assembly;
  const resolved=resolveWardrobeFittings(fitted,'en',checked=>{assembly=checked;});
  assert.notEqual(resolved,fitted);
  assert.equal(assembly,undefined);
  assert.ok(buildConfiguredWardrobe(resolved).some(p=>p.drilling?.length));
});

test('automatic hardware follows each wing, actual clear depth and shelf levels in BOM and CNC',()=>{
  const spec=defaultWardrobe();
  spec.returnWing=defaultReturnWing();
  Object.assign(spec.returnWing.bays[0],{doors:0,drawers:2});
  const initial=structuredClone(spec),fitted=resolveWardrobeFittings(spec);
  assert.deepEqual(initial,spec);
  assert.equal(fitted.joinery,'zikon-808');
  assert.equal(fitted.bays[0].hardware.hinge,hinge);
  assert.equal(fitted.returnWing.bays[0].hardware.runner,'samet-so-class-46-500');
  assert.equal(fitted.bays[1].hardware.runner,undefined,'concealed drawers behind a door require a different kit');
  assert.equal(fitted.bays[1].hardware.hinge,undefined);
  const edited=structuredClone(fitted);
  edited.depth=451;edited.returnWing.bays[0].shelves=1;
  const next=resolveWardrobeFittings(edited),parts=buildConfiguredWardrobe(next);
  const plan=buildConfiguredHardware(next,parts);
  assert.deepEqual(plan.issues,[]);
  assert.equal(next.returnWing.bays[0].hardware.runner,'samet-so-class-46-400');
  assert.ok(plan.items.some(({code,quantity})=>code==='11661454000'&&quantity===2));
  assert.ok(plan.runnerMounts.every(m=>m.run==='return'&&m.boxDepthMm===400));
  const beforeEdits=buildConfiguredHardware(fitted,buildConfiguredWardrobe(fitted));
  assert.equal(beforeEdits.operations.filter(op=>op.role==='shelf-pin').length-plan.operations.filter(op=>op.role==='shelf-pin').length,8);
  assert.ok(plan.operations.some(op=>op.partId==='wing-upright-1'&&op.role==='shelf-pin'));
  assert.ok(parts.find(p=>p.id==='wing-upright-1').drilling.some(op=>op.role==='shelf-pin'));
  assert.equal(resolveWardrobeFittings(next),next);
  const saved=parseWardrobeDesign(serializeWardrobeDesign(next));
  assert.equal(saved.returnWing.bays[0].fittingModes.runner,'auto');
  assert.equal(resolveWardrobeFittings(saved),saved);
});
test('explicit legacy choices and locked none survive edits, and individual groups can return to automatic',()=>{
  const spec=defaultWardrobe(),location={key:'runner',side:'main',index:0};
  spec.joinery='none';
  Object.assign(spec.bays[0],{doors:0,drawers:2,hardware:{runner:'samet-so-class-46-350',shelfSupport:'none'}});
  const fixed=resolveWardrobeFittings(spec);
  assert.equal(fixed.joinery,'none');
  assert.equal(wardrobeFittingMode(fixed,location),'manual');
  assert.deepEqual(fixed.bays[0].hardware,spec.bays[0].hardware);
  const original=structuredClone(fixed);
  const suggestion=planWardrobeFittings(fixed,{side:'main',index:0,lang:'en',parts:buildConfiguredWardrobe(fixed)});
  assert.deepEqual(suggestion.changes.map(c=>c.key),['joinery','shelfSupport']);
  assert.deepEqual(fixed,original);
  assert.deepEqual(suggestion.spec.bays[0].hardware.runner,spec.bays[0].hardware.runner);
  assert.equal(wardrobeFittingMode(suggestion.spec,{key:'shelfSupport',index:0}),'manual');
  const switched=resolveWardrobeFittings(setWardrobeFittingMode(fixed,location,'auto'));
  assert.equal(switched.bays[0].hardware.runner,'samet-so-class-46-500');
  const locked=setWardrobeFittingMode(switched,location,'manual');
  const resized=resolveWardrobeFittings({...locked,depth:451});
  assert.equal(resized.bays[0].hardware.runner,'samet-so-class-46-500');
  const plan=buildConfiguredHardware(resized,buildConfiguredWardrobe(resized));
  assert.ok(plan.issues.some(i=>i.code==='sametRunnerDepth'));
  assert.equal(plan.operations.length,0);
  const repaired=resolveWardrobeFittings(setWardrobeFittingMode(resized,location,'auto'));
  assert.equal(repaired.bays[0].hardware.runner,'samet-so-class-46-400');
  assert.deepEqual(buildConfiguredHardware(repaired,buildConfiguredWardrobe(repaired)).issues,[]);
  const noDrawers=structuredClone(repaired);noDrawers.bays[0].drawers=0;
  const cleared=resolveWardrobeFittings(noDrawers);
  assert.equal(cleared.bays[0].hardware.runner,'none');
  assert.equal(wardrobeFittingMode(cleared,location),'auto');
  assert.equal(cleared.bays[0].hardware.shelfSupport,'none');
});
test('automatic hardware removes wood hinges from unsupported leaves and uses structural shelf joints when selected',()=>{
  const basic=defaultWardrobe();
  const fitted=resolveWardrobeFittings(basic);
  assert.ok(fitted.bays[0].hardware.hinge);
  const changed=structuredClone(fitted);
  changed.bays[0].leafMaterials=['smoked-glass'];
  changed.bays[2].doors=2;changed.bays[2].doorMotion='bifold';
  changed.joineryShelves=true;
  const next=resolveWardrobeFittings(changed),plan=buildConfiguredHardware(next,buildConfiguredWardrobe(next));
  assert.deepEqual(plan.issues,[]);
  assert.equal(next.bays[0].hardware.hinge,'blum-clip-95-frame');
  assert.ok(next.bays.slice(1).every(b=>!b.hardware.hinge||b.hardware.hinge==='none'));
  assert.ok(plan.frameMounts.every(m=>m.partId==='bay-1-door-1'&&m.hardware==='71B950A'));
  assert.ok(plan.frameMounts.length>1);
  assert.ok(next.bays.every(b=>b.hardware.shelfSupport==='none'));
  assert.ok(plan.manual.includes('foldingKit'));
  assert.ok(plan.joints.some(j=>j.cam.partId.startsWith('bay-1-shelf')));
  assert.ok(!plan.operations.some(op=>op.role==='hinge-cup'||op.role==='shelf-pin'));
  const oversized={...basic,width:2400};
  assert.ok(!resolveWardrobeFittings(oversized).bays[0].hardware.hinge);
  const freshFixed=resolveWardrobeFittings({...basic,joineryShelves:true});
  assert.equal(freshFixed.joinery,'zikon-808');
  const fixedPlan=buildConfiguredHardware(freshFixed,buildConfiguredWardrobe(freshFixed));
  assert.deepEqual(fixedPlan.issues,[]);
  assert.ok(fixedPlan.joints.some(j=>j.cam.partId.startsWith('bay-1-shelf')));
});
test('every gallery starter resolves to a buildable workshop plan, including roofs and angled ends',()=>{
  const entries=wardrobeGalleryEntries(wardrobeCatalogModels('en'));
  for(const entry of entries){
    const spec=resolveWardrobeFittings(wardrobeGallerySpec(entry));
    const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
    assert.deepEqual(plan.issues,[],entry.code);
    if(!spec.atticRoof&&!spec.endAngle)continue;
    if(spec.atticRoof){
      assert.equal(spec.joinery,'zikon-808',entry.code);
      assert.equal(plan.joints.length,2*(spec.bays.length+1),entry.code);
      assert.ok(plan.joints.every(j=>j.receiver.partId==='base'&&j.passage.edge==='yMin'));
      continue;
    }
    assert.ok(!spec.joinery||spec.joinery==='none',entry.code);
    assert.deepEqual(plan.joints,[],entry.code);
    const suggestion=planWardrobeFittings(spec,{side:'main',index:0,lang:'en',parts});
    assert.ok(!suggestion.changes.some(change=>change.key==='joinery'),entry.code);
  }
});
test('switching a fixed-shelf cabinet to a roof keeps its base joints and restores compatible shelf supports',()=>{
  const flat=resolveWardrobeFittings({...defaultWardrobe(),joineryShelves:true});
  const roof=resolveWardrobeFittings({...flat,atticRoof:{lowSide:'left',lowHeight:1500}});
  assert.equal(roof.joinery,'zikon-808');
  assert.equal(wardrobeFittingMode(roof,{key:'joinery'}),'auto');
  assert.ok(roof.bays.some(b=>b.hardware.shelfSupport==='mesan-103-02-05'));
  const roofPlan=buildConfiguredHardware(roof,buildConfiguredWardrobe(roof));
  assert.deepEqual(roofPlan.issues,[]);
  assert.ok(roofPlan.operations.some(op=>op.role==='shelf-pin'));
  const restored=resolveWardrobeFittings({...roof,atticRoof:undefined});
  assert.equal(restored.joinery,'zikon-808');
  assert.ok(buildConfiguredHardware(restored,buildConfiguredWardrobe(restored)).joints.some(j=>j.cam.partId.includes('-shelf-')));
});
test('fitting suggestions use the actual clear depth and keep chosen parts and other bays intact',()=>{
  const spec=defaultWardrobe();
  spec.depth=451;
  Object.assign(spec.bays[0],{doors:0,drawers:2});
  const original=structuredClone(spec);
  const parts=buildConfiguredWardrobe(spec,'en');
  const result=planWardrobeFittings(spec,{side:'main',index:0,lang:'en',parts});
  assert.deepEqual(spec,original);
  assert.deepEqual(result.spec.bays[1],spec.bays[1]);
  assert.equal(result.spec.bays[0].hardware.runner,'samet-so-class-46-400');
  assert.deepEqual(result.additions.find(item=>item.code==='11661454000'),{code:'11661454000',quantity:2});
  assert.equal(result.plan.runnerMounts[0].boxDepthMm,400);
  assert.deepEqual(result.plan,buildConfiguredHardware(result.spec,buildConfiguredWardrobe(result.spec,'en')));
  const repeated=planWardrobeFittings(result.spec,{side:'main',index:0,lang:'en',parts:result.parts});
  assert.deepEqual(repeated.changes,[]);
  assert.deepEqual(repeated.additions,[]);
});
test('fitting suggestions explain a door conflict and apply per bay on the return wing',()=>{
  const spec=defaultWardrobe();
  spec.returnWing=defaultReturnWing();
  const parts=buildConfiguredWardrobe(spec,'en');
  const conflicted=planWardrobeFittings(spec,{side:'main',index:1,lang:'en',parts});
  assert.deepEqual(conflicted.unavailable.map(item=>item.issue.code),['hingeDrawer','runnerDoor']);
  const returned=planWardrobeFittings(spec,{side:'return',index:0,lang:'en',parts});
  assert.deepEqual(returned.spec.bays,spec.bays);
  assert.equal(returned.spec.returnWing.bays[0].hardware.hinge,hinge);
  assert.ok(returned.plan.operations.some(op=>op.partId.startsWith('wing-')&&op.role==='hinge-cup'));
});
test('Zikon section camera looks behind either cap and across the stud in both cabinet runs',()=>{
  const spec={...defaultWardrobe(),joinery:'zikon-808',returnWing:defaultReturnWing()};
  const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
  assert.deepEqual(plan.issues,[]);
  const unit=v=>v.map(value=>value/Math.hypot(...v));
  const difference=(a,b)=>a.map((n,i)=>n-b[i]);
  const dot=(a,b)=>a.reduce((total,n,i)=>total+n*b[i],0);
  for(const run of ['main','return']){
    const bays=run==='main'?spec.bays:spec.returnWing.bays;
    for(const side of ['left','right']){
      const bay=side==='left'?0:bays.length-1;
      const id=(run==='main'?'':'wing-')+'upright-'+(side==='left'?1:bays.length+1);
      // Exercise the right-hand fallback with the workshop's actual opposite-face joints.
      const joints=plan.joints.filter(j=>j.run===run&&j.cam.partId===id);
      const front=joints.find(j=>j.station==='front'&&j.passage.edge==='yMin');
      const rear=joints.find(j=>j.station==='rear'&&j.passage.edge==='yMin');
      assert.equal(front.cam.face,side==='left'?'top':'bottom');
      const target=fittingInspectionTargets(parts,{...plan,joints},new Map(),run,bay).joinery;
      const panel=parts.find(p=>p.id===id),world=rigidTransform(panel.pose);
      const capZ=front.cam.face==='top'?panel.thickness:0;
      const cap=world.point([front.cam.x,front.cam.y,capZ]);
      const stud=world.point([front.passage.x,front.cam.y,front.passage.z]);
      const entry=world.point([front.passage.x,0,front.passage.z]);
      const back=world.point([rear.cam.x,rear.cam.y,capZ]);
      const eye=unit(target.direction),label=run+' '+side;
      assert.ok(Math.hypot(...difference(target.position,cap))<.001,label+' camera target in mm');
      assert.deepEqual(target.section,[id,front.receiver.partId]);
      assert.ok(dot(eye,unit(difference(stud,cap)))>.25,label+' eye on the stud side of the cap');
      assert.ok(dot(eye,unit(difference(cap,back)))>.5,label+' visible from the front of the cabinet');
      assert.ok(Math.abs(dot(eye,unit(difference(stud,entry))))<.8,label+' see the stud across its axis');
    }
  }
});

test('actual outer INSERTA hinge and EXPANDO plate axes share the assembly datum',()=>{
  const spec=defaultWardrobe();spec.bays[0].hardware={hinge};
  const plan=make(spec);
  assert.deepEqual(plan.issues,[]);
  assert.equal(plan.operations.length,25);
  assert.deepEqual(plan.items,[{code:'71B3590',quantity:5},{code:'174H7100E',quantity:5}]);
  assert.deepEqual(plan.operations.slice(0,5).map(h=>[h.partId,h.face,h.x,h.y,h.diameter,h.depth]),[
    ['bay-1-door-1','bottom',22.5,100,35,13],['bay-1-door-1','bottom',32,77.5,8,13],
    ['bay-1-door-1','bottom',32,122.5,8,13],['upright-1','top',37,68,5,11.5],['upright-1','top',37,100,5,11.5]
  ]);
  assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
});
test('right-hand cranked leaves mirror correctly and safely stagger through-divider drilling',()=>{
  const spec=defaultWardrobe();
  Object.assign(spec.bays[0],{doors:2,hardware:{hinge}});
  Object.assign(spec.bays[1],{drawers:0,hardware:{hinge}});
  const plan=make(spec);assert.deepEqual(plan.issues,[]);
  const right=plan.parts.find(p=>p.id==='bay-1-door-2');
  const first=right.drilling[0];assert.equal(first.x,right.width-24);assert.equal(first.hardware,'71B3690');
  const board=plan.parts.find(p=>p.id==='upright-2');
  const sides=board.drilling.filter(h=>h.face==='top'),other=board.drilling.filter(h=>h.face==='bottom');
  assert.ok(sides.length&&other.length);
  assert.ok(sides.every(a=>other.every(b=>Math.abs(a.y-b.y)>5)));
});

test('single right-hand leaf pivots on its right edge, with matching cup and jamb drilling',()=>{
  const spec=defaultWardrobe();spec.width=590;spec.bays=[{weight:1,shelves:5,drawers:0,rail:false,doors:1,hingeSide:'right',hardware:{hinge}}];
  const plan=make(spec);assert.deepEqual(plan.issues,[]);
  const door=plan.parts.find(p=>p.id==='bay-1-door-1'),cups=door.drilling.filter(h=>h.role==='hinge-cup');
  assert.ok(cups.length>=2);assert.ok(cups.every(h=>h.x===door.width-22.5&&h.hardware==='71B3590'));
  const plates=plan.operations.filter(h=>h.role==='hinge-plate');
  assert.equal(plates.length,2*cups.length);assert.ok(plates.every(h=>h.partId==='upright-2'&&h.face==='bottom'));
  const opened=inspectBay(plan.parts,0,{doors:true}),posed=opened.find(p=>p.id===door.id);
  assert.equal(posed.pose.rotation[2],90);
  const scene=wardrobeDoorScene(opened);assert.ok(scene.leaves.get(door.id));
  assert.deepEqual(scene.closed.find(p=>p.id===door.id).pose,door.pose);
  assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
});
test('230M4500 adapts drawer geometry and uses a workshop-specified bore depth on each inside face',()=>{
  const spec=newRunner();const plan=make(spec);assert.deepEqual(plan.issues,[]);
  assert.deepEqual(plan.items,[{code:'230M4500',quantity:1},{code:'661.1450.HG',quantity:8},{code:'606N',quantity:8}]);
  const bottom=plan.parts.find(p=>p.id==='bay-1-drawer-1-bottom');
  assert.deepEqual([bottom.width,bottom.height,bottom.thickness],[576-25,450,16]);
  const holes=plan.operations;assert.equal(holes.length,8);
  assert.deepEqual(holes.map(h=>h.x),[59,187,283,411,59,187,283,411]);
  assert.ok(holes.every(h=>h.y===26.5&&h.depth===12&&h.diameter===5));
  assert.ok(holes.slice(0,4).every(h=>h.partId==='upright-1'&&h.face==='top'));
  assert.ok(holes.slice(4).every(h=>h.partId==='upright-2'&&h.face==='bottom'));
  assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
});
test('SAMET SO CLASS uses 13 mm side gaps and a 450 mm box with manual runner fastening',()=>{
  const spec=newRunner(),samet='samet-so-class-46-450';
  Object.assign(spec.bays[0],{drawers:2,hardware:{runner:samet}});
  // Mixed fronts reserve 20 mm for fascia, 6 mm for backing and 22 mm for the
  // inset front. The remaining 453 mm is the installation minimum.
  spec.depth=501;
  const plan=make(spec),bottom=plan.parts.find(p=>p.id==='bay-1-drawer-1-bottom');
  assert.deepEqual(plan.issues,[]);
  assert.deepEqual(plan.items,[{code:'11661455000',quantity:2}]);
  assert.deepEqual([bottom.pose.origin[0],bottom.width,bottom.height,bottom.previewDrawerTravel],[31,550,450,447]);
  assert.equal(plan.parts.find(p=>p.id==='bay-1-drawer-1-side-1').thickness,18);
  assert.deepEqual(plan.operations,[]);
  assert.ok(plan.manual.includes('sametRunnerTemplate'));
  assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
  const zip=unzipSync(workshopZip(core,plan.parts,spec,'Cabinet'));
  const note=JSON.parse(strFromU8(zip['SAMET-runners.json']));
  assert.equal(note.purchasedSets,2);assert.equal(note.minimumUsableDepthMm,453);
  assert.deepEqual(note.recommendedScrewMm,{diameter:3.5,length:16});
  assert.ok(!zip['Blum-hardware.json']);
  assert.ok(!zip['Machining-setups.csv']);
  assert.ok(!strFromU8(zip['CNC-Panels/bay-1-drawer-1-side-1-front.dxf']).includes('BLUM_'));
  assert.match(strFromU8(zip['Shopping-list.csv']),/11661455000,,2,/);
  assert.equal(make({...spec,depth:500}).issues[0].code,'sametRunnerDepth');
  spec.bays[0].doors=1;
  assert.equal(make(spec).issues[0].code,'runnerDoor');
});

test('all ten catalogue SAMET lengths dimension the drawer correctly and reject 1 mm below the clear depth',()=>{
  const spec=newRunner();
  for(const [index,length] of [250,300,350,400,450,500,550,600,650,700].entries()){
    spec.bays[0].hardware={runner:'samet-so-class-46-'+length};
    spec.depth=length+51;
    const plan=make(spec);
    assert.deepEqual(plan.issues,[]);
    const code='116614'+(51+index)+'000';
    assert.deepEqual(plan.items,[{code,quantity:1}]);
    assert.equal(plan.runnerMounts.length,1);
    const [{sku,boxWidthMm,clearWidthMm,boxDepthMm,availableDepthMm}]=plan.runnerMounts;
    assert.deepEqual([sku,boxWidthMm,clearWidthMm,boxDepthMm,availableDepthMm],[code,550,576,length,length+3]);
    assert.equal(parseWardrobeDesign(serializeWardrobeDesign(spec)).bays[0].hardware.runner,spec.bays[0].hardware.runner);
    const blocked=make({...spec,depth:spec.depth-1});
    assert.equal(blocked.issues[0].requiredMm,length+3);
    assert.equal(blocked.issues[0].availableMm,length+2);
    assert.deepEqual(blocked.runnerMounts,[]);
  }
});

test('mixed SAMET SKUs export separate quantities and return-wall panel codes',()=>{
  const spec=newRunner();
  spec.bays[0].hardware={runner:'samet-so-class-46-400'};
  spec.returnWing=defaultReturnWing();
  Object.assign(spec.returnWing.bays[0],{doors:0,drawers:1,rail:false,hardware:{runner:'samet-so-class-46-500'}});
  const parts=buildConfiguredWardrobe(spec),plan=buildConfiguredHardware(spec,parts);
  assert.deepEqual(plan.issues,[]);
  const zip=unzipSync(workshopZip(core,parts,spec,'Corner'));
  const json=JSON.parse(strFromU8(zip['SAMET-runners.json']));
  assert.deepEqual(json.profiles.map(p=>[p.sku,p.purchasedSets]),[['11661454000',1],['11661456000',1]]);
  assert.match(strFromU8(zip['SAMET-fitting-dimensions.csv']),/"return","1","1","wing-bay-1-drawer-1-bottom","wing-upright-1","wing-upright-2","11661456000"/);
  assert.ok(!zip['Machining-setups.csv']);
});

test('Mesan supports lift-out shelves on four exact aligned seats and export their own bore family',()=>{
  const spec=defaultWardrobe();
  spec.bays[0].hardware={shelfSupport:'mesan-103-02-05'};
  spec.bays[1].hardware={shelfSupport:'mesan-103-02-05'};
  const plan=make(spec);
  assert.deepEqual(plan.issues,[]);
  assert.equal(plan.items[0].code,'103-02-05');
  const shelves=plan.parts.filter(p=>/^bay-[12]-shelf-/.test(p.id));
  assert.equal(plan.operations.length,4*shelves.length);
  const first=plan.operations.slice(0,4),{parts}=plan;
  for(const [index,op] of first.entries()){
    const side=parts.find(p=>p.id===op.partId);
    assert.equal(side.pose.origin[2]+op.y,shelves[0].pose.origin[2]-2.5);
    assert.equal(side.pose.origin[1]+op.x,shelves[0].pose.origin[1]+(index<2?37:shelves[0].height-37));
    assert.deepEqual([op.face,op.diameter,op.depth],[index%2?'bottom':'top',5,8.2]);
    core.validatePart(side);
  }
  assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
  const files=unzipSync(workshopZip(core,parts,spec,'Pins','tr'));
  assert.equal(JSON.parse(strFromU8(files['MESAN-shelf-pins.json'])).quantity,4*shelves.length);
  assert.ok(!files['Blum-hardware.json']);
  assert.match(strFromU8(files['CNC-Panels/upright-2-back.dxf']),/MESAN_BOTTOM_D5_Z8\.2/);
  assert.match(strFromU8(files['Turkish-assembly-manuals.txt']),/STARAX/i);
  const supplierText=strFromU8(files['Turkish-assembly-manuals.txt']);
  for(const code of ['AYDR.E100017.BYZ','SYM.DUBEL.810','AYDR.A1810.13.BYZ','SYM.RAF.PIM.MET.BYZ','AYDR.D0711452','STMS.6203.G'])assert.ok(supplierText.includes(code));
  assert.equal(supplierText.match(/https:\/\/www\.starwoodyapimarket\.com\//g)?.length,6);
  const fixed=make({...spec,joinery:'zikon-808',joineryShelves:true});
  assert.ok(fixed.manual.includes('shelfPinFixed'));
  assert.ok(!fixed.items.some(item=>item.code==='103-02-05'));
});
test('cannot cut an unsupported selection or a shared-divider pair with colliding fixed runner rows',()=>{
  const cases=[
    [s=>{s.depth=360;},'runnerDepth'],
    [s=>{delete s.bays[0].hardware.runnerPilotDepth;},'runnerPilotDepth'],
    [s=>{s.bays[0].hardware.runnerPilotDepth=17;},'runnerPilotDepth'],
    [s=>{s.bays[0].drawers=0;},'noDrawer'],
    [s=>{s.bays[0].doors=1;},'runnerDoor'],
    [s=>{s.bays[0].hardware={hinge};},'noDoor'],
    [s=>{Object.assign(s.bays[1],{doors:0,hardware:{runner,runnerPilotDepth:3}});s.bays[0].hardware.runnerPilotDepth=3;},'drillConflict'],
    [s=>{Object.assign(s.bays[0],{doors:1,hardware:{hinge}});},'hingeDrawer'],
    [s=>{Object.assign(s.bays[0],{drawers:0,doors:1,hardware:{hinge}});s.width=2000;},'hingeSize']
  ];
  for(const [change,code] of cases){
    const spec=newRunner();change(spec);const plan=make(spec);
    assert.ok(plan.issues.some(i=>i.code===code),code);
    assert.deepEqual(plan.operations,[]);assert.deepEqual(plan.items,[]);
    assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
  }
});
test('existing designs retain their original dimensions; unsupported profiles and non-numeric depths rejected',()=>{
  const spec=defaultWardrobe();const plan=make(spec);assert.deepEqual(plan.operations,[]);
  const bottom=plan.parts.find(p=>p.id==='bay-2-drawer-1-bottom');
  assert.deepEqual([bottom.width,bottom.height,bottom.thickness],[550,532,6]);
  for(const bad of [{hinge:'other'},{runner:'other'},{handle:'unverified'},[],{runner,runnerPilotDepth:'12'}]){
    spec.bays[0].hardware=bad;assert.throws(()=>buildWardrobe(spec),RangeError);
  }
});

test('purchased leaf and LED choices persist, and timber cup drills cannot be exported on metal',()=>{
  const spec=defaultWardrobe();
  spec.led=true;spec.bays[0].doors=2;
  spec.bays[0].leafMaterials=['wood','aluminium'];
  spec.exteriorFinish='matte-sage';spec.interiorFinish='matte-rose';
  const restored=parseWardrobeDesign(serializeWardrobeDesign(spec));
  assert.deepEqual(restored.bays[0].leafMaterials,['wood','aluminium']);
  assert.equal(restored.led,true);
  const parts=buildWardrobe(restored);
  assert.deepEqual(parts.find(p=>p.id==='top').previewLedFixtures.map(item=>item.key),['top','top','top']);
  const right=parts.find(p=>p.id==='bay-1-door-2');
  assert.equal(right.fabrication,false);assert.equal(right.finish,'brushed-aluminium');
  restored.bays[0].hardware={hinge};
  const plan=buildWardrobeHardware(restored,buildWardrobe(restored));
  assert.ok(plan.issues.some(i=>i.code==='metalDoor'&&i.partId===right.id));
  assert.ok(!plan.operations.some(i=>i.partId===right.id));
});

test('each registered SO CLASS profile uses its catalogue travel and mounting clearance',async()=>{
  const {sideRunners,longestFittingRunner}=await import('../modules/cad/bedroom-runner-catalog.mjs');
  assert.equal(sideRunners.length,54);
  assert.equal(new Set(sideRunners.map(p=>p.code)).size,54);
  for(const profile of sideRunners){
    const spec=newRunner();spec.depth=profile.length+51;spec.bays[0].hardware={runner:profile.id};
    const plan=make(spec),bottom=plan.parts.find(p=>p.id==='bay-1-drawer-1-bottom');
    assert.deepEqual(plan.issues,[],profile.id);
    assert.equal(bottom.previewDrawerTravel,profile.travel);
    assert.equal(bottom.pose.origin[0]-18,profile.sideClearance);
    assert.ok(plan.items.some(item=>item.code===profile.code));
    assert.equal(make({...spec,depth:spec.depth-1}).issues[0]?.code,'sametRunnerDepth');
    assert.equal(longestFittingRunner(sideRunners.filter(r=>r.family===profile.family),profile.minDepth).id,profile.id);
  }
});
