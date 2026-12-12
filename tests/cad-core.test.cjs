const test = require('node:test');
const assert = require('node:assert/strict');
const cad = require('../cad-core.js');

const panel = (patch = {}) => ({id:'p1',name:'Side panel',material:'Oak',type:'panel',x:-32.125,y:3,width:800,height:350,quantity:2,...patch});
const project = parts => ({format:'mark-furniture-cad',version:1,units:'mm',name:'Cabinet',parts});
test('D-end chair profiles keep one true semicircle in all orientations, nested sheets and extruded mesh',async()=>{
  const {planSheets,sheetDxf}=await import('../cad-sheet-layout.mjs');
  const {makeMaterialGlb}=await import('../cad-glb.mjs');
  for(const profile of ['dRight','dTop','dLeft','dBottom']){
    const horizontal=profile==='dRight'||profile==='dLeft';
    const p=cad.validatePart({...panel(),type:'rounded',profile,width:horizontal?650:220,height:horizontal?220:650,quantity:1,thickness:18,material:'MDF'});
    assert.equal(p.radius,110);assert.equal(cad.area(p),540*220+Math.PI*110**2/2);
    const dxf=cad.exportDxf(project([p]));
    assert.equal(dxf.split('\r\n42\r\n').length-1,2);
    const imported=cad.importDxf(dxf).parts[0];
    assert.equal(imported.profile,profile);
    assert.equal(cad.parseProject(cad.exportProject(project([p]))).parts[0].radius,110);
    assert.equal(cad.endCap(p).length,5);
    const glb=Buffer.from(makeMaterialGlb(cad.partVertices(p),18,'walnut',null));
    assert.equal(glb.readUInt32LE(0),0x46546c67);
    const sheetWidth=p.height+2,sheetHeight=p.width+2;
    const result=planSheets([p],{width:sheetWidth,height:sheetHeight,margin:1,kerf:0,rotateMdf:true},cad);
    const sheet=result[0],item=sheet.placements[0];
    assert.equal(item.rotated,true);
    const nested=cad.importDxf(sheetDxf(sheet,sheetWidth,sheetHeight,cad)).parts[1];
    assert.equal(nested.profile,{dRight:'dTop',dTop:'dLeft',dLeft:'dBottom',dBottom:'dRight'}[profile]);
  }
});
test('racetrack tops retain their exact semicircles across resizing, project save and CNC DXF roundtrip',()=>{
  const shape=cad.setBoardCorners(panel(),{style:'capsule',width:1200,height:600});
  for(const [width,height] of [[1200,600],[501,1011],[417,417]]){
    const p=cad.validatePart({...shape,width,height});
    assert.equal(p.radius,Math.min(width,height)/2);
    assert.equal(cad.boardCorners(p).style,'capsule');
    const drawing=project([p]);
    assert.equal(cad.parseProject(cad.exportProject(drawing)).parts[0].profile,'capsule');
    const dxf=cad.exportDxf(drawing);
    assert.match(dxf,/LWPOLYLINE/);
    assert.equal(dxf.split('\r\n42\r\n').length-1,4);
    const imported=cad.importDxf(dxf).parts[0];
    assert.equal(imported.type,'rounded');
    assert.equal(imported.radius,p.radius);
    assert.equal(cad.boardCorners(imported).style,'capsule');
    assert.ok(Math.abs(cad.area(p)-(Math.PI*p.radius**2+2*p.radius*Math.abs(width-height)))<1e-7);
  }
  assert.equal(cad.validatePart(cad.setBoardCorners(shape,{style:'rounded',width:1200,height:600,radius:22})).profile,undefined);
});
test('linear pattern makes independent editable parts with exact drawing gaps and rotated assembly placement',()=>{
  const faceSketches=[{face:'top',points:[[0.2,0.2],[0.4,0.2]]}];
  const source=panel({id:'part-1',type:'outline',points:[[0,0],[80,0],[80,30],[0,30]],thickness:18,
    pose:{origin:[10,20,40],rotation:[90,0,0]},finish:'walnut',faceColors:{top:'#abcdef'},faceSketches,edgeConstraints:[{edge:0,axis:'horizontal'}]});
  const original=cad.validateProject({...project([source,panel({id:'part-2'})]),joints:[
    {type:'dowel',ends:[{partId:'part-1',local:[5,0,0]},{partId:'part-2',local:[0,0,0]}]}]});
  const result=cad.linearPattern(original,'part-1',{count:2,axis:'y',gap:4.125});
  assert.equal(original.parts.length,2);assert.equal(result.parts.length,4);
  assert.equal(new Set(result.parts.map(p=>p.id)).size,4);assert.deepEqual(result.joints,original.joints);
  for(const [index,copy] of result.parts.slice(2).entries()){
    const d=(index+1)*34.125;
    assert.equal(copy.x,source.x);assert.equal(copy.y,source.y+d);
    assert.ok(Math.abs(copy.pose.origin[1]-20)<1e-8);assert.equal(copy.pose.origin[2],40+d);
    const edited={...copy,id:source.id,name:source.name,y:source.y,pose:source.pose};
    assert.deepEqual(edited,original.parts[0]);
    assert.notEqual(copy.faceSketches[0].points,original.parts[0].faceSketches[0].points);
  }
  assert.deepEqual(cad.parseProject(cad.exportProject(result)),result);
  const dxf=cad.importDxf(cad.exportDxf(result));
  assert.equal(dxf.ok,true);assert.deepEqual(dxf.parts.slice(2).map(p=>p.y),result.parts.slice(2).map(p=>p.y));
  const disk=project([panel({type:'circle',diameter:20})]),copies=cad.linearPattern(disk,'p1',{count:1,axis:'x',gap:0}).parts;
  assert.equal(copies[1].x,copies[0].x+20);assert.equal(copies[1].y,copies[0].y);
  assert.equal(copies[1].pose,undefined);
});
test('linear pattern rejects invalid values and complete-project limits atomically',()=>{
  const p=project([panel()]),settings={count:1,axis:'x',gap:2};
  for(const bad of [{count:0},{count:1.5},{count:256},{axis:'z'},{gap:-1},{gap:Infinity},{gap:NaN},{gap:1000000}]){
    assert.throws(()=>cad.linearPattern(p,'p1',{...settings,...bad}));
  }
  assert.throws(()=>cad.linearPattern(p,'absent',settings));
  assert.deepEqual(p,project([panel()]));
});
function source(entities,units=4) {
  const header = units === null ? '' : '0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n'+units+'\n0\nENDSEC\n';
  return header+'0\nSECTION\n2\nENTITIES\n'+entities+'0\nENDSEC\n0\nEOF\n';
}
const circleEntity = '0\nCIRCLE\n8\nTops\n10\n5\n20\n8\n40\n3.5\n';

test('validates dimensions, quantities, unique identities and simple closed geometry', () => {
  for(const bad of [{width:0},{width:NaN},{quantity:1.5},{quantity:0},{type:'rounded',radius:176}])
    assert.throws(()=>cad.validateProject(project([panel(bad)])));
  assert.throws(()=>cad.validateProject(project([panel(),panel()])));
  for(const points of [[[0,0],[80,70],[0,80],[80,0]],[[0,0],[1,0],[2,0]],[[0,0],[10,0],[5,0],[5,5],[0,5]]])
    assert.throws(()=>cad.makeOutline(points));
  const p=cad.makeOutline([[-2,-3],[18,-3],[18,7],[8,7],[8,17],[-2,17]]);
  assert.equal(p.x,-2);assert.equal(p.y,-3);assert.equal(cad.area(p),300);
  assert.deepEqual(cad.size(p),{width:20,height:20});
});
test('computes quantity-weighted net area by material including circles and round corners', () => {
  const parts=[panel(),panel({id:'p2',type:'circle',diameter:100,material:'Glass',quantity:1}),panel({id:'p3',type:'rounded',radius:20,quantity:1})];
  const rows=cad.summary(project(parts));
  assert.equal(rows.count,4);assert.equal(rows.materials.length,2);
  assert.ok(Math.abs(rows.totalMm2-(840000-(4-Math.PI)*400+2500*Math.PI))<1e-7);
  assert.deepEqual(cad.parseProject(cad.exportProject(project(parts))),cad.validateProject(project(parts)));
});
test('DXF round trip preserves nominal positions, exact circle and round-corner geometry', () => {
  const a=cad.makeOutline([[0,0],[50,0],[50,50],[20,50],[20,100],[0,100]]);
  const parts=[panel(),panel({type:'circle',id:'c',diameter:143.25}),panel({type:'rounded',id:'r',radius:13.625}),panel({type:'outline',id:'l',...a})];
  const data=cad.exportDxf(project(parts)); const read=cad.importDxf(data);
  assert.equal(read.ok,true,JSON.stringify(read.issues));assert.equal(read.unit,4);assert.equal(read.parts.length,4);
  for(let i=0;i<parts.length;i++) {
    assert.deepEqual(cad.size(read.parts[i]),cad.size(parts[i]));assert.equal(read.parts[i].x,parts[i].x);
    assert.equal(read.parts[i].y,parts[i].y);assert.ok(Math.abs(cad.area(read.parts[i])-cad.area(parts[i]))<1e-7);
  }
});
test('imports recognized dimensional units, asks before assuming missing units, refuses unknown units',()=>{
  assert.equal(cad.importDxf(source(circleEntity,1)).parts[0].diameter,177.8);
  assert.equal(cad.importDxf(source(circleEntity,null)).issues[0].code,'chooseUnits');
  assert.equal(cad.importDxf(source(circleEntity,0),{unit:5}).parts[0].diameter,70);
  assert.equal(cad.importDxf(source(circleEntity,22),{unit:4}).issues[0].code,'unsupportedUnits');
});
test('imports atomically and explicitly reports unsupported, open, curved, malformed and 3D entities',()=>{
  const open='0\nLWPOLYLINE\n90\n3\n70\n0\n10\n0\n20\n0\n10\n5\n20\n0\n10\n0\n20\n5\n';
  for(const [str,code] of [[circleEntity+'0\nINSERT\n2\nCABINET\n','unsupportedEntity'],[open,'openContour'],[open.replace('70\n0','70\n1')+'42\n1\n','unsupportedCurve'],[circleEntity+'210\n1\n','nonPlanar'],[circleEntity.replace('3.5',''),'badEntity']]){
    const result=cad.importDxf(source(str));assert.equal(result.ok,false);assert.deepEqual(result.parts,[]);assert.ok(result.issues.some(i=>i.code===code),JSON.stringify(result));
  }
  for(const str of ['',source(circleEntity).replace('0\nEOF',''), 'AutoCAD Binary DXF\r\n\x1a\0', '0\n'.repeat(1500000)])
    assert.equal(cad.importDxf(str).ok,false);
});
test('scope keys are unambiguous and require an explicitly authorized identity',()=>{
  assert.equal(cad.scopeKey(null),'');assert.equal(cad.scopeKey({userId:'u',companyId:'a',canEdit:false}),'');
  const key=(companyId,userId)=>cad.scopeKey({companyId,userId,canEdit:true});
  assert.notEqual(key('a:b','c'),key('a','b:c'));assert.notEqual(key('a','u'),key('b','u'));
});
test('templates have valid closed geometry and localization covers every interface term',()=>{
  const copy=require('../cad-copy.js');
  for(const name of ['shelf','desk','cabinet']){
    const p=project(cad.template(name,k=>k));assert.ok(cad.validateProject(p).parts.length>=2);
  }
  for(const lang of ['ar','tr','fr','ru'])assert.deepEqual(Object.keys(copy[lang]).sort(),Object.keys(copy.en).sort());
});
test('declines sub-resolution geometry whose nominal material area would underflow',()=>{
  assert.throws(()=>cad.validateProject(project([panel({width:1e-200,height:1e-200})])),/badGeometry/);
});
test('semicircular ends and square fillets at the maximum radius survive exchange',()=>{
  for(const [width,height,radius] of [[300,200,100],[200,300,100],[200,200,100]]) {
    const p=panel({id:'round',type:'rounded',width,height,radius});
    const back=cad.importDxf(cad.exportDxf(project([p])));assert.equal(back.ok,true);
    assert.equal(back.parts[0].radius,radius);assert.equal(cad.area(back.parts[0]),cad.area(p));
  }
});
test('all-or-nothing DXF is bounded by the part and vertex budgets',()=>{
  assert.equal(cad.importDxf(source(circleEntity.repeat(257))).issues[0].code,'tooLarge');
  const v='10\n1\n20\n1\n'.repeat(129);
  const result=cad.importDxf(source(circleEntity+'0\nLWPOLYLINE\n70\n1\n90\n129\n'+v));
  assert.equal(result.parts.length,0);assert.equal(result.issues[0].code,'tooLarge');
});

test('sofa template sizes the editable parts from the supplied dimensions',()=>{
  const parts=cad.template('sofa',key=>key,{width:2100,depth:850,arm:150,seatDepth:565});
  assert.deepEqual(parts.map(({width,height,quantity})=>[width,height,quantity]),[
    [1800,850,1],[1800,510,1],[850,150,2],[600,565,3],[600,460,3]
  ]);
  const validated=cad.validateProject(project(parts));
  assert.equal(cad.exportDxf(validated).match(/LWPOLYLINE/g).length,5);
  assert.throws(()=>cad.template('sofa',key=>key,{width:1000,arm:250}),/badGeometry/);
});

test('sofa cushion pairs account for seat count and gaps in the available span',()=>{
  const parts=cad.template('sofa',key=>key,{width:2100,arm:150,seats:2,gap:20});
  for(const pad of parts.filter(p=>p.type==='rounded')){
    assert.equal(pad.quantity,2);
    assert.equal(pad.width,890);
  }
  const single=cad.template('sofa',key=>key,{width:900,arm:150,seats:1,gap:50});
  assert.equal(single.find(p=>p.id==='seatPads').width,600);
  for(const dimensions of [{seats:0},{seats:7},{seats:2.5},{gap:-1},{gap:51},{seats:6,gap:1}]){
    assert.throws(()=>cad.template('sofa',key=>key,dimensions),/badGeometry/);
  }
});

test('square, rounded and angled corners keep editable millimetre geometry through project and DXF exports',()=>{
  const original=panel(),spec={width:800,height:350,style:'chamfer',run:40,angle:30};
  const shaped=cad.validatePart(cad.setBoardCorners(original,spec));
  const restored=cad.parseProject(cad.exportProject(project([shaped]))).parts[0];
  assert.equal(restored.type,'outline');assert.equal(restored.points.length,8);
  assert.equal(restored.quantity,original.quantity);assert.equal(restored.x,original.x);
  assert.ok(Math.abs(cad.boardCorners(restored).angle-30)<1e-8);
  assert.equal(cad.boardCorners(restored).run,40);
  const dxf=cad.importDxf(cad.exportDxf(project([restored])));
  assert.ok(dxf.ok);assert.equal(dxf.parts[0].points.length,8);
  const rounded=cad.validatePart(cad.setBoardCorners(restored,{...spec,style:'rounded',radius:27}));
  assert.equal(rounded.radius,27);
  assert.equal(cad.validatePart(cad.setBoardCorners(rounded,{...spec,style:'panel'})).type,'panel');
  for(const bad of [{run:400},{angle:90},{angle:85}])assert.throws(()=>cad.setBoardCorners(original,{...spec,...bad}));
  assert.throws(()=>cad.setBoardCorners({...original,faceSketches:[{face:'side:0',points:[[0,0],[1,1]]}]},spec),/cornerSketched/);
});

test('named face colors round-trip and reject invalid face references and CSS values',()=>{
  const faceColors={top:'#AABBCC','side:3':'#123456'};
  const saved=cad.parseProject(cad.exportProject(project([panel({faceColors})])));
  assert.deepEqual(saved.parts[0].faceColors,{top:'#aabbcc','side:3':'#123456'});
  for(const invalid of [null,[],{'side:4':'#123456'},{bottom:'red'},JSON.parse('{"__proto__":"#abcdef"}')]){
    assert.throws(()=>cad.validateProject(project([panel({faceColors:invalid})])));
  }
});
test('sofa seat frame preserves stock and quantities in the project and flat face sizes in DXF',()=>{
  const spec={width:2200,depth:950,stock:18,rail:120,braces:4,finish:'turkish-walnut'};
  const parts=cad.template('sofaFrame',key=>key,spec);
  assert.deepEqual(parts.map(p=>[p.width,p.height,p.thickness,p.quantity]),[[2200,120,18,2],[914,120,18,2],[914,120,18,4]]);
  assert.ok(parts.every(part=>part.finish==='turkish-walnut'));
  assert.deepEqual(cad.parseProject(cad.exportProject(project(parts))).parts,parts);
  const imported=cad.importDxf(cad.exportDxf(project(parts)));
  assert.equal(imported.ok,true);
  assert.deepEqual(imported.parts.map(p=>[p.width,p.height]),[[2200,120],[914,120],[914,120]]);
  assert.throws(()=>cad.template('sofaFrame',key=>key,{...spec,depth:30}));
  assert.throws(()=>cad.template('sofaFrame',key=>key,{...spec,braces:4.5}));
});

test('sofa frame plan fits the cut list and leaves equal clear openings between support faces',()=>{
  const cases=[
    {width:2200,depth:950,stock:18,rail:120,braces:4},
    {width:200,depth:101,stock:50,rail:50,braces:1},
    {width:130.25,depth:75.125,stock:10,rail:80.5,braces:10}
  ];
  for(const spec of cases){
    const plan=cad.sofaFramePlan(spec);
    const {width,depth,stock,braces}=spec;
    const cutParts=cad.template('sofaFrame',key=>key,spec);
    const longRails=plan.members.filter(member=>member.partId==='longRails');
    const crossMembers=plan.members.filter(member=>member.partId!=='longRails').sort((a,b)=>a.x-b.x);
    assert.deepEqual(longRails.map(member=>[member.x,member.y,member.width,member.depth]),[[0,0,width,stock],[0,depth-stock,width,stock]]);
    assert.equal(crossMembers.length,braces+2);
    assert.equal(crossMembers[0].x,0);
    assert.equal(crossMembers.at(-1).x+stock,width);
    assert.ok(plan.clearOpening>0);
    for(const [index,member] of crossMembers.entries()){
      assert.deepEqual([member.y,member.width,member.depth],[stock,stock,depth-2*stock]);
      if(index===0)continue;
      const opening=member.x-crossMembers[index-1].x-stock;
      assert.ok(Math.abs(opening-plan.clearOpening)<1e-9);
    }
    for(const part of cutParts){
      const members=plan.members.filter(member=>member.partId===part.id);
      assert.equal(part.quantity,members.length);
      assert.equal(part.height,plan.rail);
      assert.equal(part.finish,plan.finish);
      for(const member of members){
        assert.deepEqual([part.width,part.thickness],part.id==='longRails'?[member.width,member.depth]:[member.depth,member.width]);
      }
    }
  }
  const [spec]=cases;
  for(const overrides of [{width:100},{depth:36.0000001},{finish:'custom'}]){
    assert.throws(()=>cad.sofaFramePlan({...spec,...overrides}),/badGeometry/);
    assert.throws(()=>cad.template('sofaFrame',key=>key,{...spec,...overrides}),/badGeometry/);
  }
});

test('assembled seating derives brace spacing and exact mitred gussets from the chosen plan',()=>{
  const dims={width:2200,depth:880,seats:3,arm:150,seatDepth:740,stock:30,rail:150,opening:470,block:100};
  for(const width of [2000,2200,2700]){
    const {pieces,plan}=cad.seatingAssembly(x=>x,{...dims,width});
    assert.ok(plan.clearOpening<=dims.opening);
    const saved=cad.parseProject(cad.exportProject(project(pieces)));
    assert.ok(saved.parts.every(p=>p.quantity===1 && p.pose && p.thickness>0));
    const corners=saved.parts.filter(p=>p.type==='outline');
    assert.deepEqual(corners.map(p=>p.pose.rotation[2]),[0,90,180,270]);
    assert.ok(corners.every(p=>cad.area(p)===5000));
    assert.equal(saved.parts.filter(p=>p.name==='seatPad').length,3);
    const frame=cad.template('bergere',x=>x,{...dims,width:880,arm:100,seats:1,frameOnly:true});
    assert.ok(frame.every(p=>p.type==='outline'||p.type==='panel'));
  }
  assert.throws(()=>cad.seatingAssembly(x=>x,{...dims,width:700}));
});

test('walnut bergere preserves plywood and both foam thicknesses as individual cut stock',async()=>{
  const dims={width:880,depth:800,seats:1,arm:100,seatDepth:660,stock:30,rail:150,opening:470,block:100,
    frameFinish:'turkish-walnut',deckThickness:21,seatFoam:110,backFoam:80};
  const {pieces}=cad.seatingAssembly(x=>x,dims);
  const parts=cad.parseProject(cad.exportProject(project(pieces))).parts;
  assert.deepEqual(parts.filter(p=>p.finish==='foam').map(p=>p.thickness),[110,80]);
  assert.equal(parts.find(p=>p.finish==='plywood').thickness,21);
  assert.equal(parts.find(p=>p.name==='sofaFrameRails').finish,'turkish-walnut');
  const {planSheets}=await import('../cad-sheet-layout.mjs');
  const sheets=planSheets(parts,{width:2440,height:1220,kerf:3,margin:10},cad);
  assert.ok(sheets.every(sheet=>sheet.placements.every(({part})=>part.thickness===sheet.thickness)));
  assert.equal(sheets.filter(sheet=>sheet.material==='cushionBlank').length,2);
});

test('seating fit, square stock and room clearances use the same assembly dimensions',()=>{
  const spec={width:2200,depth:880,seats:3,arm:150,seatDepth:740,stock:30,rail:150,opening:470,block:100,
    coffeeTables:1,sideTables:2,tableClearance:615};
  assert.throws(()=>cad.seatingAssembly(x=>x,{...spec,backFoam:160}),/seatBackClearance/);
  const {pieces}=cad.seatingAssembly(x=>x,{...spec,backFoam:160,seatDepth:685});
  const feet=pieces.filter(p=>p.name==='sofaFoot');
  assert.ok(feet.every(p=>p.width===100&&p.height===60&&p.thickness===60&&p.pose.rotation[1]===-90));
  for(const table of cad.seatingTables(spec))assert.equal(table.y+table.depth,-615);
  const placed=cad.template('seatingSuite',key=>key,spec).filter(part=>part.id.endsWith('tableTop'));
  assert.deepEqual(placed.map(part=>part.pose.origin[1]),cad.seatingTables(spec).map(table=>table.y));
});

test('circular tabletop uses its diameter even when the unused depth field is empty',()=>{
  const parts=cad.template('coffeeTable',key=>key,{shape:'circle',width:850,depth:NaN});
  const cut=cad.importDxf(cad.exportDxf(project(parts)));
  assert.equal(cut.parts[0].diameter,850);
  for(const part of parts.slice(1)){
    for(const x of [part.pose.origin[0]-part.thickness,part.pose.origin[0]])
      for(const y of [part.pose.origin[1],part.pose.origin[1]+part.height])
        assert.ok(Math.hypot(x-425,y-425)<425);
  }
});

test('assembly X bounds include thickness for mirrored and rotated extrusions',async()=>{
  const {rigidTransform}=await import('../cad-face-sketch.mjs');
  for(const rotation of [[0,90,0],[33,-44,127],[0,0,90]]){
    const source=panel({width:100,height:65,thickness:19,pose:{origin:[200,0,40],rotation}});
    const transform=rigidTransform(source.pose);
    const corners=cad.partVertices(source).flatMap(([x,y])=>[0,source.thickness].map(z=>transform.point([x,y,z])[0]));
    const actual=cad.assemblyXRange(source);
    assert.ok(Math.abs(actual[0]-Math.min(...corners))<1e-9);
    assert.ok(Math.abs(actual[1]-Math.max(...corners))<1e-9);
  }
});

test('DXF reimport blocks face machining without mistaking reference geometry for machining',async()=>{
  const {planSheets,sheetDxf}=await import('../cad-sheet-layout.mjs');
  const stock={width:2100,height:2800,margin:10,kerf:3};
  for(const face of ['top','bottom']){
    const cut={face,edge:'xMax'};
    for(const feature of [
      {drilling:[{face,x:75,y:50,diameter:5,depth:10,hardware:'fixture',role:'shelf-pin'}]},
      {rearRebate:{...cut,recessMm:5,overlapMm:10}},
      {rearGroove:{...cut,grooveWidthMm:8.5,grooveDepthMm:10,rearLandMm:10}}
    ]){
      const piece=panel({quantity:1,thickness:18,...feature});
      const [sheet]=planSheets([piece],stock,cad);
      const read=side=>cad.importDxf(sheetDxf(sheet,stock.width,stock.height,cad,side));
      const blocked=read(face);
      assert.equal(blocked.ok,false);
      assert.deepEqual(blocked.parts,[]);
      assert.deepEqual(blocked.issues.map(issue=>issue.code),['drillingSetups']);
      if(feature.drilling){
        const dxf=sheetDxf(sheet,stock.width,stock.height,cad,face);
        const layer='MESAN_'+face.toUpperCase()+'_D5_Z10';
        assert.equal(cad.importDxf(dxf.replaceAll(layer,layer.toLowerCase())).ok,false);
        assert.equal(cad.importDxf(dxf.replaceAll(layer,'MESAN_TOP_DESIGN')).ok,true);
      }
      const plain=read(face==='top'?'bottom':'top');
      assert.equal(plain.ok,true);
      assert.equal(plain.parts.length,2);
    }
  }
});

test('sheet DXF omits display-only upholstery and exports repeated cut contours without sketch metadata',async()=>{
  const {planSheets,sheetDxf}=await import('../cad-sheet-layout.mjs');
  const traced=panel({id:'traced',width:100,height:100,quantity:65,thickness:18,
    faceSketches:[{face:'top',points:Array.from({length:128},(_,i)=>[i/127,i%2*.5])}]});
  const visual=panel({id:'arm',fabrication:false,width:900,height:240,quantity:2,thickness:508});
  const saved=cad.parseProject(cad.exportProject(project([traced,visual])));
  assert.equal(saved.parts[1].fabrication,false);
  const settings={width:2440,height:1220,kerf:3,margin:10};
  const sheets=planSheets(saved.parts,settings,cad);
  assert.equal(sheets.length,1);
  assert.equal(sheets[0].placements.length,65);
  const result=cad.importDxf(sheetDxf(sheets[0],settings.width,settings.height,cad));
  assert.equal(result.parts.length,66);
  assert.ok(result.parts.slice(1).every(part=>part.width===100&&part.height===100));
});

test('upholstery controls drive individual foam cuts and the arm height without changing the frame',()=>{
  const base={width:2200,depth:880,seats:3,arm:150,seatDepth:740,stock:30,rail:150,opening:470,block:100};
  const changed={...base,cushionGap:20,backCushionHeight:410,seatCornerRadius:0,backCornerRadius:45,armRise:150};
  const pieces=cad.template('sofaAssembly',x=>x,changed);
  const seats=pieces.filter(part=>part.name==='seatPad'),backs=pieces.filter(part=>part.name==='backPad');
  assert.equal(seats[0].width,620);
  assert.equal(seats[1].pose.origin[0]-seats[0].pose.origin[0]-seats[0].width,20);
  assert.ok(seats.every(part=>part.type==='panel'));
  assert.ok(backs.every(part=>part.height===410&&part.radius===45));
  assert.equal(pieces.find(part=>part.name==='leftSofaArm').thickness,seats[0].pose.origin[2]+seats[0].thickness+150);
  assert.deepEqual(cad.template('sofaAssembly',x=>x,{...base,frameOnly:true}),
    cad.template('sofaAssembly',x=>x,{...changed,frameOnly:true}));
  assert.throws(()=>cad.template('sofaAssembly',x=>x,{...changed,seatCornerRadius:320}),/cushionDimensionsInvalid/);
  const exportParts=cad.parseProject(cad.exportProject(project(pieces))).parts;
  const restored=cad.importDxf(cad.exportDxf(project(exportParts))).parts;
  assert.equal(restored[pieces.indexOf(backs[0])].radius,45);
});

test('panel-base table shelf meets its side supports and exports mixed stock',async()=>{
  const params={width:1050,depth:540,height:440,shape:'panel',baseStyle:'panels',supportSize:24,shelf:true,shelfHeight:140,
    finish:'turkish-walnut',baseFinish:'plywood'};
  const parts=cad.template('coffeeTable',key=>key,params),[top,left,right,shelf]=parts;
  for(const words of Object.values(require('../cad-copy'))){
    const localized=cad.template('coffeeTable',key=>words[key],params);
    assert.equal(cad.parseProject(cad.exportProject(project(localized))).parts.length,4);
  }
  assert.deepEqual(parts.map(p=>p.finish),['turkish-walnut','plywood','plywood','plywood']);
  const a=cad.tableSupportBounds(left),b=cad.tableSupportBounds(right);
  assert.equal(a.x+a.width,shelf.pose.origin[0]);
  assert.equal(shelf.pose.origin[0]+shelf.width,b.x);
  assert.equal(cad.size(shelf).height,a.depth);
  assert.equal(a.height,top.pose.origin[2]);
  const {rigidTransform}=await import('../cad-face-sketch.mjs');
  for(const part of [left,right]){
    const world=rigidTransform(part.pose);
    const x=world.point([0,0,part.thickness])[0];
    assert.ok(Math.abs(x-cad.tableSupportBounds(part).x-part.thickness)<1e-8);
  }
  assert.equal(cad.importDxf(cad.exportDxf(project(parts))).parts.length,4);
  assert.throws(()=>cad.template('coffeeTable',key=>key,{...params,shelfHeight:410}),/tableShelfFit/);
  assert.throws(()=>cad.template('sideTable',key=>key,{shape:'circle',width:350,inset:1,supportSize:60}),/tableSupportFit/);
});

test('automatic support inset fits round and compact square tops where the fixed inset does not',()=>{
  for(const [shape,width,supportSize] of [['circle',420,98],['panel',320,100]]){
    const [top,...legs]=cad.template('coffeeTable',key=>key,{shape,width,depth:width,supportSize,inset:0});
    const right=cad.tableSupportBounds(legs[2]),left=cad.tableSupportBounds(legs[0]);
    assert.ok(right.x-left.x-left.width>=100-1e-8);
    for(const leg of legs){
      const {x,y,width:w,depth:d}=cad.tableSupportBounds(leg);
      for(const a of [x,x+w])for(const b of [y,y+d]){
        assert.ok(a>=0&&b>=0&&a<=width&&b<=width);
        if(shape==='circle')assert.ok(Math.hypot(a-width/2,b-width/2)<=width/2+1e-6);
      }
    }
    assert.equal(cad.size(top).width,width);
  }
});

test('manual support inset accepts the same safe placement as automatic on a large round table',()=>{
  const base={width:1800,shape:'circle',supportSize:55};
  const auto=cad.template('coffeeTable',x=>x,base);
  const inset=cad.tableSupportBounds(auto[1]).x;
  assert.ok(inset>250);
  assert.deepEqual(cad.template('coffeeTable',x=>x,{...base,inset}),auto);
});

test('table descriptions distinguish overall height from shelf height and reject contradictory values',()=>{
  const data=cad.tableCommand('طاولة دائرية قطر ٨٥ سم وارتفاع ٤٢ سم من جوز مع رف ارتفاع الرف ١٤ سم، القاعدة من كونتره');
  assert.deepEqual(data,{shape:'circle',width:850,height:420,shelf:true,shelfHeight:140,finish:'turkish-walnut',baseStyle:'panels',baseFinish:'plywood'});
  const parts=cad.template('coffeeTable',x=>x,data);
  assert.equal(parts[0].diameter,850);
  assert.equal(parts.at(-1).pose.origin[2],140);
  assert.deepEqual(cad.tableCommand('مستطيلة 105 × 50 × 42 سم، أربع أرجل'),{shape:'panel',width:1050,depth:500,height:420,baseStyle:'legs'});
  assert.deepEqual(cad.tableCommand('width 1.1 m'),{width:1100});
  assert.throws(()=>cad.tableCommand('العرض ٨٠ سم، العرض ١٢٠ سم'),/conflictingTableCommand/);
  assert.throws(()=>cad.tableCommand('طاولة عائمة بلا مقاسات محددة'),/invalidTableCommand/);
});

test('table instructions in all five languages produce the same top, base and shelf',()=>{
  const commands=[
    'طاولة دائرية بقطر ٨٥ سم وارتفاعها ٤٢ سم، القاعدة من خشب البلوط والسطح من الجوز الأمريكي مع رف، ارتفاع الرف ١٤ سم',
    'Round table, diameter 85 cm, height 42 cm, base in oak and top in American walnut, with a shelf, shelf height 14 cm',
    'Yuvarlak sehpa, çap 85 cm, yükseklik 42 cm, meşe taban, Amerikan cevizi, raflı, raf yüksekliği 14 cm',
    'Table ronde, diamètre 85 cm, hauteur 42 cm, base en chêne et plateau en noyer américain, avec étagère, hauteur de l’étagère 14 cm',
    'Круглый столик, диаметр 85 см, высота 42 см, основание из дуба, столешница из американского ореха, с полкой, высота полки 14 см'
  ];
  for(const command of commands){
    const options=cad.tableCommand(command);
    assert.deepEqual(options,{shape:'circle',width:850,height:420,finish:'american-walnut',baseFinish:'oak',shelf:true,baseStyle:'panels',shelfHeight:140},command);
    const parts=cad.template('coffeeTable',part=>part,options);
    assert.equal(parts[0].diameter,850);
    assert.equal(parts[1].finish,'oak');
    assert.equal(parts.at(-1).pose.origin[2],140);
  }
});

test('table dimensions accept local decimal, metric and spoken word orders without changing other fields',()=>{
  for(const text of ['٨٥٫٥ سم عرضاً','85.5 cm wide','85,5 cm genişliğinde','85,5 centimètres de large','85,5 см в ширину']){
    assert.deepEqual(cad.tableCommand(text),{width:855},text);
  }
  assert.deepEqual(cad.tableCommand('عرض ۱٬۱۰۰ مم'),{width:1100});
  assert.deepEqual(cad.tableCommand('ширина 0,57 м, ширина 570 мм'),{width:570});
  assert.deepEqual(cad.tableCommand('1,05 m × 55 cm × 420 mm'),{width:1050,depth:550,height:420});
  assert.deepEqual(cad.tableCommand('105 х 55 х 42 см'),{width:1050,depth:550,height:420});
  assert.deepEqual(cad.tableCommand('نصف قطر الزاوية ٣ سم'),{radius:30,shape:'rounded'});
  assert.deepEqual(cad.tableCommand('base en chêne, sans étagère'),{baseFinish:'oak',shelf:false});
  assert.deepEqual(cad.tableCommand('oak base and walnut top'),{baseFinish:'oak',finish:'turkish-walnut'});
  assert.deepEqual(cad.tableCommand('table carrée, largeur 60 cm'),{width:600,depth:600,shape:'panel'});
});

test('table instructions reject conflicting geometry, finishes, shelves and unassigned measurements',()=>{
  for(const text of [
    'diamètre 85 cm, profondeur 50 cm','sans étagère, avec étagère',
    'rafsız, raf yüksekliği 12 cm','четыре ножки, с полкой','oak top and walnut top',
    'قاعدة من بلوط، قاعدة من جوز','85 × 50 × 42 cm, 90 × 50 × 42 cm','square, width 80 cm, depth 60 cm'
  ])assert.throws(()=>cad.tableCommand(text),/conflictingTableCommand/,text);
  for(const text of [
    'not a round table','noyer ou chêne','ширина 80 или 90 см','diameter 42 inches',
    'round table 40 × 50 cm','85 cm × 50 × 42 cm','عرض ٨٥ سم وعمق 40.2.3 سم',
    'round table with three legs','plateau en chêne, base en acier','طاولة بيضاوية عرضها ٨٥ سم'
  ])assert.throws(()=>cad.tableCommand(text),/invalidTableCommand/,text);
});

test('published sizing starting points stay within the entered table and sofa envelopes',()=>{
  const table={shape:'rounded',depth:550,radius:60};
  const room={sofaWidth:2280,seatHeight:450,availableWidth:1600,frontSpace:900,clearance:420};
  const suggestion=cad.suggestTableDimensions(table,room);
  assert.deepEqual(suggestion,{width:1520,depth:480,height:430,radius:60,inset:0});
  assert.equal(cad.suggestTableDimensions({...table,shape:'circle'},room).width,480);
  assert.throws(()=>cad.suggestTableDimensions(table,{...room,frontSpace:700}),/sizeGuideNoFit/);
  const frame={stock:30,rail:150,opening:470,block:100,deckThickness:18,seatFoam:125,backFoam:100};
  const seats=cad.suggestSeatingDimensions('sofaAssembly',frame,{availableWidth:2100,seats:3});
  assert.equal(seats.width,2100);
  const cushion=cad.template('sofaAssembly',key=>key,{...frame,...seats}).find(p=>p.name==='seatPad');
  assert.equal(cushion.pose.origin[2]+cushion.thickness,450);
  assert.throws(()=>cad.suggestSeatingDimensions('sofaAssembly',frame,{availableWidth:1300,seats:3}),/sizeGuideNoFit/);
});

test('storage casework fits the assembled envelope and exports its individual cuts',()=>{
  for(const [key,dims] of Object.entries(cad.storagePresets)){
    const parts=cad.template(key,x=>x,{finish:'oak'});
    assert.equal(parts.length,3+dims.bays+1+dims.bays*dims.shelves);
    const file=cad.parseProject(cad.exportProject(project(parts)));
    assert.equal(file.parts.length,parts.length);
    assert.equal(cad.importDxf(cad.exportDxf(file)).parts.length,parts.length);
    const range=parts.map(cad.assemblyXRange);
    assert.ok(Math.abs(Math.min(...range.map(r=>r[0])))<1e-8);
    assert.ok(Math.abs(Math.max(...range.map(r=>r[1]))-dims.width)<1e-8);
    const shelf=parts.find(p=>p.id.startsWith('shelf-'));
    assert.ok(Math.abs(shelf.width*dims.bays+(dims.bays+1)*18-dims.width)<1e-8);
    assert.equal(shelf.height+6,dims.depth);
    assert.equal(shelf.material,'caseOak');assert.equal(parts[0].material,'plywoodStock');
  }
  for(const bad of [{width:60},{bays:1.5},{height:NaN},{shelves:9},{finish:'bad'}]){
    assert.throws(()=>cad.template('mediaConsole',x=>x,bad));
  }
});

test('horseshoe console and oval wall mirror are independent templates with separate dimensions and cutting lists',async()=>{
  const {planSheets}=await import('../cad-sheet-layout.mjs');
  const console=cad.template('entryConsole',key=>key),top=console.find(p=>p.id==='console-top');
  assert.equal(top.width,1400);
  assert.equal(top.pose.origin[2]+top.thickness,900);
  assert.ok(console.every(p=>p.furnitureUnit.id==='console'));
  assert.equal(console.length,2);
  for(const width of [600,1400,1800]){
    const [slab,base]=cad.template('entryConsole',key=>key,{width});
    assert.equal(slab.width,width);
    assert.equal(slab.height,360);
    assert.equal(base.finish,'turkish-walnut');
    assert.equal(base.fabrication,false);
    const upper=base.points.filter(p=>Math.abs(p[1]-slab.pose.origin[2])<1e-8);
    assert.equal(upper.length,4);
    assert.equal(base.points.filter(p=>p[1]===0).length,2);
    assert.deepEqual(base.pose.rotation,[90,0,0]);
    assert.ok(base.thickness>0 && base.thickness<=slab.height);
  }
  const defaultGlass=cad.template('wallMirror',key=>key).find(p=>p.id==='mirror-glass');
  assert.deepEqual(cad.size(defaultGlass),{width:960-2*18,height:1050-2*18});
  assert.equal(defaultGlass.finish,'mirror');
  const legacy={...defaultGlass,id:'saved-part',material:'زجاج المرآة'};
  delete legacy.finish;
  assert.equal(cad.isMirrorGlass(cad.validatePart(legacy)),true);
  assert.equal(cad.isMirrorGlass({...legacy,material:'Other glass'}),false);
  const {makeMaterialGlb}=await import('../cad-glb.mjs');
  const file=makeMaterialGlb(cad.partVertices(defaultGlass),defaultGlass.thickness,defaultGlass.finish);
  const buffer=Buffer.from(file);
  const model=JSON.parse(buffer.toString('utf8',20,20+buffer.readUInt32LE(12)));
  const glass=model.materials[0].pbrMetallicRoughness;
  assert.equal(glass.metallicFactor,.98);
  assert.equal(glass.roughnessFactor,.08);
  for(const dims of [{width:960,mirrorHeight:1050},{width:800,mirrorHeight:800},{width:1400,mirrorHeight:350},{width:400,mirrorHeight:1200}]){
    const mirror=cad.template('wallMirror',key=>key,dims);
    assert.ok(mirror.every(p=>p.furnitureUnit.id==='mirror'));
    const rim=mirror.filter(p=>p.id.startsWith('mirror-rim-'));
    assert.equal(rim.length,4);
    assert.ok(rim.every(p=>p.finish==='turkish-walnut'));
    const profile=rim.flatMap(p=>p.points.map(([x,z])=>[p.pose.origin[0]+x,p.pose.origin[2]+z]));
    assert.equal(Math.max(...profile.map(p=>p[0])),dims.width);
    assert.equal(Math.max(...profile.map(p=>p[1])),dims.mirrorHeight);
    const plan=planSheets(mirror,{width:3000,height:2000,kerf:3,margin:10},cad);
    assert.equal(plan.flatMap(sheet=>sheet.placements).length,4);
    assert.ok(plan.every(sheet=>sheet.placements.every(item=>item.part.id!=='mirror-glass')));
  }
  assert.throws(()=>cad.template('entryConsole',key=>key,{width:0}));
  assert.throws(()=>cad.template('wallMirror',key=>key,{mirrorHeight:0}));
});

test('through bores use exact circle/fillet boundaries, concave profiles and positive web between bores',()=>{
  const cut=(shape,x,y,diameter)=>cad.validatePart({...panel(shape),holes:[{x,y,diameter}]});
  const circle={type:'circle',diameter:100},phi=Math.PI/64;
  assert.doesNotThrow(()=>cut(circle,50+48.99*Math.cos(phi),50+48.99*Math.sin(phi),2));
  assert.throws(()=>cut(circle,99,50,2));
  assert.doesNotThrow(()=>cut({type:'rounded',width:180,height:100,radius:25},9,9,4));
  assert.throws(()=>cut({type:'rounded',width:180,height:100,radius:25},6,6,4));
  for(const [profile,x,y] of [['dRight',156,64],['dLeft',4,64],['dTop',64,156],['dBottom',64,4]]){
    const horizontal=profile==='dRight'||profile==='dLeft';
    assert.throws(()=>cut({type:'rounded',profile,width:horizontal?160:80,height:horizontal?80:160},x,y,2));
  }
  const outline={type:'outline',points:[[0,0],[200,0],[200,35],[80,35],[80,100],[0,100]]};
  assert.throws(()=>cut(outline,95,55,5));assert.throws(()=>cut(outline,76,50,8));
  assert.doesNotThrow(()=>cut(outline,75.99,50,8));
  const holes=[{x:40,y:30,diameter:10},{x:50,y:30,diameter:10}];
  assert.throws(()=>cad.validatePart(panel({holes})));
  assert.throws(()=>cad.validatePart(panel({holes:Array(65).fill(holes[0])})));
});
test('project retains editable catalog identity, holes, joint glue and net material area',()=>{
  const recipe={id:'front-seat-rail',settings:{width:'800',height:350,thickness:18,profile:'notch',amount:'15',cutWidth:'40',offset:'20',mirror:false,grade:'MDF',quantity:2}};
  const first=panel({sofaCatalog:recipe,holes:[{x:42,y:32,diameter:8,kind:'dowel'}]});
  const adhesive={type:'pva',areaCm2:120,spreadGm2:180,sides:2,openMinutes:0,clampMinutes:45};
  const joint={type:'dowel',ends:[{partId:first.id,local:[42,32,0]},{partId:'other',local:[50,32,0]}],adhesive};
  const p={...project([first,panel({id:'other'})]),joints:[joint]};
  const saved=cad.parseProject(cad.exportProject(p));assert.deepEqual(saved,p);
  assert.equal(cad.validateProject({...p,joints:[{...joint,type:'adhesive'}]}).joints[0].adhesive.type,'pva');
  assert.throws(()=>cad.validateProject({...p,joints:[{type:'adhesive',ends:joint.ends}]}));
  assert.equal(cad.area(saved.parts[0]),800*350-Math.PI*16);
  for(const invalid of [{type:'organic'},{spreadGm2:0},{sides:3},{areaCm2:Infinity},{openMinutes:-1},{clampMinutes:10081}]){
    assert.throws(()=>cad.validateProject({...p,joints:[{...joint,adhesive:{...adhesive,...invalid}}]}));
  }
  assert.throws(()=>cad.validatePart({...first,sofaCatalog:{id:'bad/path',settings:{}}}));
});
test('DXF groups drill circles with their own contour even when ordinary pieces overlap',()=>{
  const holes=[{x:41.5,y:22,diameter:8,kind:'dowel'},{x:75,y:33,diameter:5,kind:'drill'},{x:110,y:54,diameter:9,kind:'bolt'}];
  const p=project([panel({holes}),panel({id:'other',holes:[holes[0]]}),panel({id:'ring',type:'circle',diameter:80})]);
  const dxf=cad.exportDxf(p),read=cad.importDxf(dxf);
  assert.deepEqual(read.issues,[]);assert.equal(read.parts.length,3);assert.deepEqual(read.parts[0].holes,holes);
  assert.deepEqual(read.parts[1].holes,[holes[0]]);assert.equal(read.parts[2].holes,undefined);
  assert.match(dxf,/MARK_HOLE_DOWEL_100/);assert.match(dxf,/MARK_HOLE_DOWEL_104/);
  const v=dxf.replaceAll('MARK_HOLE_DOWEL_104','MARK_HOLE_DOWEL_CAFE');
  assert.equal(cad.importDxf(v).ok,false);
  const reordered=dxf.replace(/(0\r\nLWPOLYLINE\r\n5\r\n100\r\n[\s\S]*?)(0\r\nCIRCLE\r\n5\r\n101\r\n[\s\S]*?)(?=0\r\nCIRCLE\r\n5\r\n102)/,'$2$1');
  assert.deepEqual(cad.importDxf(reordered).parts[0].holes,holes);
});
test('nested bore centres follow stock quarter-turns and retain unique owners across DXF batches',async()=>{
  const {planSheets,sheetDxf}=await import('../cad-sheet-layout.mjs');
  const rail=panel({material:'MDF',width:150,height:40,quantity:1,holes:[{x:22,y:15,diameter:6,kind:'bolt'}]});
  const [layout]=planSheets([rail],{width:60,height:180,kerf:3,margin:3,rotateMdf:true},cad);
  assert.equal(layout.placements[0].rotated,true);
  const dx=sheetDxf(layout,60,180,cad);assert.deepEqual(cad.importDxf(dx).parts[1].holes,[{x:25,y:22,diameter:6,kind:'bolt'}]);
  const many={material:'MDF',placements:Array.from({length:270},(_,i)=>({part:rail,x:i*160,y:0}))};
  const entities=sheetDxf(many,50000,200,cad).split('2\r\nENTITIES\r\n')[1];
  const handles=[...entities.matchAll(/\r\n5\r\n([A-F0-9]+)\r\n100\r\nAcDbEntity/g)].map(m=>m[1]);
  const owners=[...entities.matchAll(/MARK_HOLE_BOLT_([A-F0-9]+)/g)].map(m=>m[1]);
  assert.equal(handles.length,541);assert.equal(new Set(handles).size,541);assert.equal(new Set(owners).size,270);
  assert(owners.every(h=>handles.includes(h)));
});
