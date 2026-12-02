const test = require('node:test');
const assert = require('node:assert/strict');
const cad = require('../cad-core.js');

const panel = (patch = {}) => ({id:'p1',name:'Side panel',material:'Oak',type:'panel',x:-32.125,y:3,width:800,height:350,quantity:2,...patch});
const project = parts => ({format:'mark-furniture-cad',version:1,units:'mm',name:'Cabinet',parts});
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
