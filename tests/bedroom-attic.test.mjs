import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {rigidTransform} from '../cad-face-sketch.mjs';
import {makeCadAssemblyGlb} from '../cad-assembly-glb.mjs';
import {planSheets,sheetDxf} from '../cad-sheet-layout.mjs';
import {drillSheetPack} from '../modules/cad/bedroom-drill-pack.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate/0.8.4/browser.mjs';
import {shapeStarts} from '../modules/cad/bedroom-shape-starts.mjs';
import {buildConfiguredWardrobe,validateConfiguredPartCount} from '../modules/cad/bedroom-corner.mjs';
import {parseWardrobeDesign,serializeWardrobeDesign} from '../modules/cad/bedroom-design-file.mjs';
import {atticLowLimit} from '../modules/cad/bedroom-attic.mjs';
import {wardrobeLightMounts} from '../modules/cad/bedroom-wardrobe.mjs';
import {planWardrobeContents} from '../modules/cad/bedroom-contents.mjs';
import {wardrobeClearDimensions} from '../modules/cad/bedroom-viewport.mjs';
import {workshopZip} from '../modules/cad/bedroom-workshop.mjs';
import {wardrobeJoinery,zikon808} from '../modules/cad/bedroom-joinery.mjs';

const attic=side=>shapeStarts.find(e=>e.id==='attic-low-'+side).create();
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
function vertices(part){
  const tf=rigidTransform(part.pose);
  return core.partVertices(part).flatMap(([x,y])=>[0,part.thickness].map(z=>tf.point([x,y,z])));
}

test('left and right attic units keep pitched roof, shaped back and support rails tangent at both ends through resize, plinth and machining export',()=>{
  for(const side of ['left','right'])for(const style of ['straight','recessed']){
    const spec=attic(side);
    Object.assign(spec,{width:1820,height:2350,baseStyle:style});
    spec.atticRoof.lowHeight=1460;
    spec.bays[0].doors=1;
    assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
    const parts=buildConfiguredWardrobe(spec),p=id=>parts.find(e=>e.id===id),top=p('top');
    assert.equal(parts.length,validateConfiguredPartCount(spec));
    const surface=rigidTransform(top.pose);
    const [px,,pz]=surface.point([0,0,0]),[qx,,qz]=surface.point([top.width,0,0]);
    const slope=(qz-pz)/(qx-px),under=x=>pz+(x-px)*slope;
    near(slope,(side==='left'?1:-1)*(2350-1460)/(1820-36));
    near(p('upright-1').pose.origin[2]+p('upright-1').height,side==='left'?1460:2350);
    near(p('upright-3').pose.origin[2]+p('upright-3').height,side==='right'?1460:2350);
    const all=parts.flatMap(vertices);
    near(Math.min(...all.map(v=>v[0])),0);near(Math.min(...all.map(v=>v[2])),0);
    near(Math.max(...all.map(v=>v[0])),spec.width);near(Math.max(...all.map(v=>v[2])),spec.height);
    for(const cleat of parts.filter(e=>e.id.includes('roof-cleat'))){
      const tf=rigidTransform(cleat.pose);
      for(const [x,y] of cleat.points.slice(2)){
        const [wx,,wz]=tf.point([x,y,0]);near(wz,under(wx));
      }
    }
    for(const part of parts.filter(e=>e.id.includes('-shelf-')||e.id.endsWith('-rail'))){
      for(const [x,,z] of vertices(part))assert.ok(z<under(x)-54.99);
    }
    const door=p('bay-1-door-1'),doorZ=door.pose.origin[2]+door.height;
    for(const [x] of vertices(door))assert.ok(doorZ<under(x)+18*Math.hypot(1,slope));
    for(const bay of wardrobeClearDimensions(parts)){
      near(bay.openings.at(-1).high,p('bay-'+(bay.index+1)+'-roof-cleat-1').pose.origin[2]);
    }
    for(const item of planWardrobeContents(parts).items){
      const min=Math.min(under(item.x-item.width/2),under(item.x+item.width/2));
      assert.ok(item.z+item.height<min);
    }
    const glb=makeCadAssemblyGlb(parts,core);
    assert.ok(glb.length>1000);
    const zip=unzipSync(workshopZip(core,parts,spec,'Duplex'));
    const setup=JSON.parse(strFromU8(zip['Attic-assembly.json']));
    near(setup.capBlankLength,top.width);
    assert.equal(setup.lowSide,side);
    const exported=core.parseProject(strFromU8(zip['Wardrobe.markcad.json']));
    const backing=exported.parts.find(e=>e.id==='back');
    assert.equal(backing.type,'outline');
    const dxf=sheetDxf({material:backing.material,placements:[{part:backing,x:0,y:0,set:1,copy:1}]},spec.width,spec.height,core);
    assert.equal(core.importDxf(dxf).ok,true);
  }
});

test('attic validator excludes impossible pitches, mixed horizontal/vertical templates and auto-drilling of the roof assembly',()=>{
  for(const props of [{atticRoof:{lowSide:'other',lowHeight:1400}},{atticRoof:{lowSide:'left',lowHeight:2201}},
    {atticRoof:{lowSide:'right',lowHeight:130}},{width:480},{endAngle:'right'},
    {returnWing:{width:500,bays:attic('left').bays}},{joinery:'minifix-15'}]){
    assert.throws(()=>buildConfiguredWardrobe({...attic('left'),...props}),RangeError);
  }
});

test('each roof direction traces only the lower Zikon joint through real 18 mm stock and exports each edge once',()=>{
  for(const side of ['left','right','front','back'])for(const baseStyle of ['straight','recessed']){
    const spec={...attic(side),joinery:'zikon-808',joineryShelves:true,baseStyle};
    if(baseStyle==='recessed'){
      spec.width=side==='left'||side==='right'?1000:800;spec.depth=280;spec.height=1200;
      spec.atticRoof.lowHeight=atticLowLimit(spec);
    }
    const parts=buildConfiguredWardrobe(spec),by=new Map(parts.map(p=>[p.id,p])),base=by.get('base');
    const plan=wardrobeJoinery(spec,parts),count=2*(spec.bays.length+1);
    assert.deepEqual(plan.issues,[]);assert.ok(plan.manual.includes('atticTopJointReview'));
    assert.equal(plan.joints.length,count);assert.equal(plan.edgeOperations.length,count);
    for(const {cam,passage,receiver} of plan.joints){
      const upright=by.get(cam.partId),toWorld=rigidTransform(upright.pose),baseFrame=rigidTransform(base.pose);
      assert.match(upright.id,/^upright-\d+$/);assert.equal(receiver.partId,'base');
      assert.equal(passage.edge,'yMin');assert.equal(cam.partId,passage.partId);
      assert.equal(cam.y,zikon808.offset);assert.equal(cam.x,passage.x);
      assert.equal(receiver.face,'top');assert.equal(receiver.diameter,8);assert.equal(receiver.depth,10);
      const delta=toWorld.point([passage.x,0,passage.z]).map((v,i)=>v-baseFrame.point([receiver.x,receiver.y,base.thickness])[i]);
      assert.ok(Math.hypot(...delta)<.001);assert.ok(passage.z-passage.diameter/2>0&&passage.z+passage.diameter/2<upright.thickness);
      const strip=upright.type==='outline'?Math.min(upright.points[2][1],upright.points[3][1]):upright.height;
      assert.ok(cam.y+cam.diameter/2<strip&&passage.depth<strip);
    }
    assert.equal(parts.filter(p=>p.shelfRole==='fixed').length,0);
    assert.ok(parts.filter(p=>p.id==='top'||p.id.includes('roof-cleat')).every(p=>!p.drilling&&!p.edgeDrilling));
    const zip=unzipSync(workshopZip(core,parts,spec,'Duplex', 'en'));
    const json=JSON.parse(strFromU8(zip['Zikon-808.json']));
    assert.equal(json.jointScope,'upright-bottom-to-base');assert.equal(json.includesFixedShelves,false);
    assert.deepEqual(json.manual,['atticTopJointReview']);assert.equal(json.faceOperations.length,count*2);
    const csv=strFromU8(zip['Minifix-edge-bores.csv']).trim().split(/\r?\n/).slice(1);
    assert.equal(csv.length,count);assert.ok(csv.every(row=>row.includes(',yMin,')));
    assert.doesNotMatch(strFromU8(zip['Minifix-setup.txt']),/both ends/i);
    const cad=core.parseProject(strFromU8(zip['Wardrobe.markcad.json']));
    for(const p of cad.parts.filter(p=>/^upright-\d+$/.test(p.id))){
      assert.equal(p.edgeDrilling.length,2);assert.deepEqual(p.drillingStock,{...core.size(p),thickness:18});
    }
    const sheets=planSheets(cad.parts,{width:2800,height:2440,kerf:6,margin:10,woodOnly:true},core);
    let edgeBores=0,faceBores=0;
    for(const [i,sheet] of sheets.entries()){
      if(!sheet.placements.some(({part})=>part.edgeDrilling?.length||part.drilling?.length))continue;
      const pack=unzipSync(drillSheetPack(sheet,2800,2440,core,i+1));
      if(pack['edge-drilling.csv'])edgeBores+=strFromU8(pack['edge-drilling.csv']).trim().split(/\r?\n/).length-1;
      for(const [filename,data] of Object.entries(pack))if(filename.endsWith('.dxf'))faceBores+=(strFromU8(data).match(/\r?\nCIRCLE\r?\n/g)||[]).length;
    }
    assert.equal(edgeBores,count);assert.equal(faceBores,count*2);
    assert.ok(makeCadAssemblyGlb(parts,core).length>1000);
  }
});

test('roof joinery refuses a shared loft, notched or floating stock, a collision and an undersized edge land',()=>{
  const spec={...attic('front'),joinery:'zikon-808'},plain=buildConfiguredWardrobe({...spec,joinery:'none'});
  const bridged=structuredClone(spec);
  bridged.bays[0].moduleLayout='straight-long-shelves';bridged.bays[1].moduleLayout='straight-short-hang';
  assert.throws(()=>buildConfiguredWardrobe(bridged),RangeError);
  assert.equal(wardrobeJoinery(bridged,plain).joints.length,0);
  for(const [id,mutate] of [
    ['base',p=>p.pose.rotation[0]=1],['upright-1',p=>p.pose.origin[2]+=2],['upright-2',p=>p.thickness=16],
    ['upright-1',p=>p.points.splice(1,0,[80,16])],['upright-1',p=>p.points[3][1]=28],
    ['upright-1',p=>p.pose.origin[1]-=5],['upright-1',p=>p.holes=[{x:80,y:14,diameter:5}]]
  ]){
    const parts=structuredClone(plain);mutate(parts.find(p=>p.id===id));
    const plan=wardrobeJoinery(spec,parts);
    assert.ok(plan.issues.length,id);assert.deepEqual(plan.joints,[]);assert.deepEqual(plan.operations,[]);assert.deepEqual(plan.edgeOperations,[]);
  }
  const good=buildConfiguredWardrobe(spec).find(p=>p.id==='upright-1');
  function reject(change){
    const part=structuredClone(good);change(part);
    assert.throws(()=>core.exportProject({...core.emptyProject('Guard'),parts:[part]}));
  }
  reject(p=>p.edgeDrilling[0].edge='yMax');
  reject(p=>p.edgeDrilling[0].depth=Math.min(p.points[2][1],p.points[3][1]));
  reject(p=>p.points.splice(1,0,[80,12]));
});

test('front and rear roof planes constrain sides, cap, supports, lighting, rectangular doors and clear storage through configuration and CAD export',()=>{
  for(const side of ['front','back'])for(const style of ['straight','recessed'])for(const back of [false,true]){
    const spec=attic(side);Object.assign(spec,{width:1800,height:2350,depth:650,back,baseStyle:style});
    spec.atticRoof.lowHeight=1870;spec.bays[0].doors=1;
    assert.deepEqual(parseWardrobeDesign(serializeWardrobeDesign(spec)),spec);
    const parts=buildConfiguredWardrobe(spec),p=id=>parts.find(e=>e.id===id),top=p('top'),first=p('upright-1');
    assert.equal(parts.length,validateConfiguredPartCount(spec));
    const frontY=first.pose.origin[1],run=first.width,front=side==='front'?1870:2350,rear=side==='back'?1870:2350;
    const slope=(rear-front)/run,surface=y=>front+slope*(y-frontY),scale=Math.hypot(1,slope),under=y=>surface(y)-18*scale;
    const cap=rigidTransform(top.pose);
    for(const z of [0,18])for(const v of [[0,0,z],[0,top.height,z],[top.width,0,z],[top.width,top.height,z]]){
      const [x,y,h]=cap.point(v);near(h,z?surface(y):under(y));assert.ok(y>=frontY-1e-6&&y<=frontY+run+1e-6);assert.ok(x>=18-1e-6&&x<=spec.width-18+1e-6);
    }
    const sides=parts.filter(e=>/^upright-\d+$/.test(e.id));
    for(const [i,part] of sides.entries()){
      assert.equal(part.type,'outline');
      for(const [u,v] of part.points.slice(2)){
        const [,y,h]=rigidTransform(part.pose).point([u,v,0]);near(h,i===0||i===sides.length-1?surface(y):under(y));
      }
    }
    if(back){const panel=p('back');near(panel.pose.origin[2]+panel.height,rear);assert.equal(panel.type,'panel');}
    else assert.equal(p('back'),undefined);
    const door=p('bay-1-door-1');near(door.pose.origin[2]+door.height,front-2);assert.equal(door.type,'panel');
    for(const support of parts.filter(e=>e.id.includes('-roof-cleat-'))){
      const tf=rigidTransform(support.pose);
      for(const [u,v] of support.points.slice(2)){
        const [,y,h]=tf.point([u,v,0]);near(h,under(y));
      }
    }
    for(const [index,bay] of wardrobeClearDimensions(parts).entries()){
      const clear=p('bay-'+(index+1)+'-roof-cleat-1').pose.origin[2];
      near(bay.openings.at(-1).high,clear);
      const light=wardrobeLightMounts(parts,index).find(item=>item.key==='top');
      const [,y,z]=light.center;near((under(y)-z)/scale,2);near(light.normal[1],slope/scale);
    }
    for(const part of parts.filter(e=>e.id.includes('-shelf-')||e.id.endsWith('-rail'))){
      for(const [,y,h] of vertices(part))assert.ok(h<under(y));
    }
    for(const item of planWardrobeContents(parts).items)assert.ok(item.z+item.height<Math.min(under(frontY),under(frontY+run)));
    near(Math.max(...parts.flatMap(vertices).map(v=>v[2])),spec.height);
    const zip=unzipSync(workshopZip(core,parts,spec,'Roof'));
    const setup=JSON.parse(strFromU8(zip['Attic-assembly.json']));
    assert.equal(setup.slopeAxis,'depth');assert.equal(setup.lowSide,side);
    near(setup.pitchDegrees,Math.abs(Math.atan(slope)*180/Math.PI));near(setup.capBlankLength,top.height);near(setup.capBlankWidth,top.width);
    const exported=core.parseProject(strFromU8(zip['Wardrobe.markcad.json'])),sideBlank=exported.parts.find(e=>e.id==='upright-1');
    assert.deepEqual(sideBlank.points,first.points);
    const dxf=sheetDxf({material:first.material,placements:[{part:sideBlank,x:0,y:0,set:1,copy:1}]},first.width,first.height,core);
    assert.equal(core.importDxf(dxf).ok,true);
    assert.ok(makeCadAssemblyGlb(parts,core).length>1000);
    const limit=atticLowLimit(spec);spec.atticRoof.lowHeight=limit;assert.doesNotThrow(()=>buildConfiguredWardrobe(spec));
    spec.atticRoof.lowHeight=limit-1;assert.throws(()=>buildConfiguredWardrobe(spec),RangeError);
  }
});

test('editable CAD blanks use the finished size for every attic profile',()=>{
  for(const entry of shapeStarts.filter(entry=>entry.id.startsWith('attic-low-'))){
    const parts=buildConfiguredWardrobe(entry.create());
    for(let i=1;i<parts.length;i++){
      const prev=parts[i-1];assert.ok(prev.x+core.size(prev).width<=parts[i].x,entry.id+' '+prev.id+' / '+parts[i].id);
    }
  }
});

test('rear-slope cabinet hinges stay clear of the pitched cleat and traced cut edge at the maximum allowed slope',()=>{
  const spec=attic('back');
  Object.assign(spec,{width:600,height:2200,depth:600,back:true,bays:[{doors:1,shelves:2,drawers:0,rail:false,hardware:{hinge:'blum-clip-110-inserta'}}]});
  spec.atticRoof.lowHeight=atticLowLimit(spec);
  const parts=buildConfiguredWardrobe(spec),side=parts.find(p=>p.id==='upright-1'),cleat=parts.find(p=>p.id==='bay-1-roof-cleat-1');
  const holes=side.drilling.filter(op=>op.role==='hinge-plate');assert.ok(holes.length>=4);
  const tan=(cleat.points[1][1]-cleat.points[0][1])/cleat.width;
  for(const op of holes){
    const y=op.x+side.pose.origin[1]-cleat.pose.origin[1];
    const lower=cleat.pose.origin[2]+cleat.points[0][1]+tan*y;
    assert.ok(side.pose.origin[2]+op.y+op.diameter/2*Math.hypot(1,tan)<lower);
  }
  const project={...core.emptyProject('Roof hinge'),parts:[side]};
  const parsed=core.parseProject(core.exportProject(project));
  assert.deepEqual(parsed.parts[0].drillingStock,{...core.size(side),thickness:18});
  assert.deepEqual(parsed.parts[0].drilling,holes);
  const p=parsed.parts[0];p.drilling[0].x=p.points[1][0]-10;p.drilling[0].y=p.points[3][1]-50;
  assert.throws(()=>core.exportProject(parsed)); // Inside the rectangular blank but outside the cut trapezoid.
  p.drilling=holes;p.points[1][0]+=1;p.points[2][0]+=1;
  assert.throws(()=>core.exportProject(parsed)); // A different stock size needs new drilling.
});
