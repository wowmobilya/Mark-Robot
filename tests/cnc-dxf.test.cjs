'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const file=require.resolve('../modules/finance/cnc-dxf.js');
const source=fs.readFileSync(file,'utf8');
const ctx={};
vm.runInNewContext(source,ctx);
const {parse,create}=ctx.WOWCncDXF;
const pairs=(...items)=>items.flat(Infinity).join('\n')+'\n';
const section=(name,items)=>[0,'SECTION',2,name,...items,0,'ENDSEC'];
const dxf=(items,extra=[])=>pairs(extra,section('ENTITIES',items),0,'EOF');
const header=code=>section('HEADER',[9,'$INSUNITS',70,code]);
const line=[0,'LINE',10,-5,20,4,11,2,21,7];
const block=(name,items,x=0,y=0)=>[0,'BLOCK',2,name,10,x,20,y,items,0,'ENDBLK'];
const insert=[0,'INSERT',2,'b',10,0,20,0];
const check=(a,b,tolerance=1e-9)=>{
  assert.equal(a.length,b.length);
  a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<tolerance,'Expected '+b+', got '+a));
};
const throws=(s,code='DXF_INVALID')=>assert.throws(()=>parse(s),err=>err.code===code);

test('self-contained worker factory reads CRLF, comments, UTF-8 BOM and units',()=>{
  const isolated=vm.runInNewContext('('+String(create)+')()');
  const file='\ufeff'+dxf([line,8,'Cut',420,0x123456],[[999,'note'],header(4)]).replace(/\n/g,'\r\n');
  const result=isolated.parse(file);
  check(result.bounds,[-5,4,2,7]);
  assert.equal(result.paths[0].d,'M-5 4L2 7');
  assert.equal(result.paths[0].layer,'Cut');
  assert.equal(result.paths[0].color,'#123456');
  assert.equal(result.unit,'mm');
  assert.equal(result.mmPerUnit,1);
  assert.equal(parse(dxf(line,header(1))).mmPerUnit,25.4);
  assert.equal(parse(dxf(line,header(5))).mmPerUnit,10);
  assert.equal(parse(dxf(line)).mmPerUnit,null);
  assert.equal(parse(dxf(line,header(0))).unit,'');
  assert.equal(parse(dxf(line,header(99))).mmPerUnit,null);
});

test('bounds follow partial arcs across zero, circles and rotated ellipses',()=>{
  const arc=parse(dxf([0,'ARC',10,1,20,2,40,5,50,300,51,60]));
  check(arc.bounds,[3.5,2-5*Math.sqrt(3)/2,6,2+5*Math.sqrt(3)/2]);
  const circle=parse(dxf([0,'CIRCLE',10,1,20,2,40,5]));
  check(circle.bounds,[-4,-3,6,7]);
  assert.equal(circle.paths[0].d.match(/A/g).length,2);
  const ellipse=parse(dxf([0,'ELLIPSE',10,0,20,0,11,3,21,4,40,.5]));
  const x=Math.hypot(3,2),y=Math.hypot(4,1.5);
  check(ellipse.bounds,[-x,-y,x,y]);
  const mirror=parse(dxf([0,'ARC',10,1,20,2,40,5,50,0,51,90,230,-1]));
  check(mirror.bounds,[-6,2,-1,7]);
  assert.match(mirror.paths[0].d,/A5 5 0 0 0 /);
});

test('signed bulges, closing arc and legacy POLYLINE retain original paths',()=>{
  for(const b of [1,-1,2,-2]){
    const result=parse(dxf([0,'LWPOLYLINE',90,2,10,0,20,0,42,b,10,10,20,0]));
    check(result.bounds,[Math.abs(b)>1?-1.25:0,Math.min(0,-5*b),Math.abs(b)>1?11.25:10,Math.max(0,-5*b)]);
    assert.match(result.paths[0].d,/A/);
  }
  const closed=parse(dxf([0,'POLYLINE',70,1,0,'VERTEX',10,0,20,0,0,'VERTEX',10,10,20,0,42,1,0,'SEQEND']));
  check(closed.bounds,[0,0,10,5]);
  assert.match(closed.paths[0].d,/A.*Z$/);
  const solid=parse(dxf([0,'SOLID',10,0,20,0,11,5,21,0,12,0,22,5,13,5,23,5]));
  assert.equal(solid.paths[0].d,'M0 0L5 0L5 5L0 5Z');
  assert.equal(solid.paths[0].solid,true);
  const poly=parse(dxf([0,'POLYLINE',70,8,0,'VERTEX',10,1,20,1,30,2,0,'VERTEX',10,5,20,1,30,3,0,'SEQEND']));
  assert.deepEqual([...poly.unsupported],['3D']);
  check(poly.bounds,[1,1,5,1]);
});

test('nested block arrays use insertion base, rotation, layer 0 and signed scale',()=>{
  const blocks=section('BLOCKS',[
    block('B',[0,'CIRCLE',10,2,20,7,40,2],2,7),
    block('Parent',[insert,41,-2,42,3,50,90,70,2,44,20])
  ]);
  const table=section('TABLES',[0,'LAYER',2,'CUT',62,1,0,'LAYER',2,'Off',62,-1]);
  const doc=parse(dxf([0,'INSERT',2,'PARENT',8,'Cut',10,100,20,100,line,8,'Off'],[blocks,table]));
  check(doc.bounds,[94,96,106,124]);
  assert.equal(doc.paths.length,2);
  assert.equal(doc.paths[0].layer,'Cut');
  assert.equal(doc.paths[0].color,'#ff0000');
  assert.match(doc.paths[0].d,/A6 4 [^ ]+ 0 0 /);
});

test('MTEXT and TEXT preserve plain content, Unicode and rotation outside geometry bounds',()=>{
  const txt='Notes \\U+00B0\\P';
  const result=parse(dxf([line,8,'<abc>',0,'MTEXT',10,0,20,-45,40,12,71,1,
    3,txt,1,'<svg>',0,'TEXT',10,0,20,0,40,4,50,90,1,'عمق %%c8']));
  check(result.geometryBounds,[-5,4,2,7]);
  assert.ok(result.bounds[1]<-60);
  assert.equal(result.entityCount,3);
  assert.equal(result.texts[0].text,'Notes °');
  assert.equal(result.texts[1].text,'<svg>');
  assert.equal(result.texts[2].text,'عمق Ø8');
  assert.equal(result.texts[2].rotation,90);
  assert.equal(result.paths[0].layer,'<abc>');
  assert.match(result.paths[0].d,/^[MLAZ\d .+e-]+$/);
});

test('rational spline uses weights and knots instead of joining control points',()=>{
  const doc=parse(dxf([0,'SPLINE',71,2,72,6,73,3,40,0,40,0,40,0,40,1,40,1,40,1,
    41,1,41,.5,41,1,10,0,20,0,10,1,20,3,10,2,20,0]));
  check(doc.bounds,[0,0,2,1]);
  const fit=parse(dxf([line,0,'SPLINE',71,3,11,8,21,8]));
  assert.ok(fit.unsupported.includes('SPLINE'));
  assert.equal(fit.paths.length,1);
});

test('unsupported, missing references and non-model content never become fabricated paths',()=>{
  const result=parse(dxf([line,0,'HATCH',0,'DIMENSION',0,'HATCH',line,210,.1,line,67,1,insert]));
  assert.deepEqual([...result.unsupported],['HATCH','DIMENSION','EXTRUSION','PAPERSPACE','INSERT']);
  assert.equal(result.entityCount,1);
  assert.equal(result.paths.length,1);
  throws(dxf([0,'HATCH']),'DXF_EMPTY');
  throws(dxf([]),'DXF_EMPTY');
});

test('reject malformed, incomplete or binary files and hostile coordinates',()=>{
  for(const malformed of ['',null,{},'text',dxf(line).replace('0\nEOF',''),dxf(line).replace('0\nENDSEC',''),
    dxf(line)+'0\nEOF\n',dxf([0,'LINE',10,1,20,2,11,3]),dxf([0,'POLYLINE',0,'VERTEX',10,2,20,3]),
    dxf([0,'CIRCLE',10,1,20,1,40,-5]),dxf([0,'LWPOLYLINE',90,3,10,1,20,2,10,3,20,4])])throws(malformed);
  for(const bad of ['Infinity','NaN','0x25','7L0 4','1e9999'])throws(dxf([0,'LINE',10,bad,20,0,11,2,21,3]));
  throws('AutoCAD Binary DXF\r\n\x1a\0','DXF_BINARY');
  throws(dxf([0,'CIRCLE',10,'1e11',20,5,40,1]),'DXF_LIMIT');
});

test('limits bound recursion, repeated inserts and oversized input without retained state',()=>{
  throws(dxf(insert,section('BLOCKS',block('B',insert))));
  throws(dxf([insert,70,300,71,300],section('BLOCKS',block('B',line))),'DXF_LIMIT');
  throws('x'.repeat(12*1024*1024+1),'DXF_LIMIT');
  assert.equal(parse(dxf(line)).entityCount,1);
});
