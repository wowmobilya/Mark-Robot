"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {footprint,layout}=require("../mark-designer/web/room-fit-core.js");
const mesh={parts:[{center:[-300,400,10],half:[300,200,10]},{center:[150,450,300],half:[150,150,300]}]};
const room={width:1800,depth:1000,x:200,y:100,clearance:100,rotation:0};
test("uses committed geometry bounds including translated parts",()=>{
  const original=JSON.stringify(mesh),f=footprint(mesh);
  assert.deepEqual([f.width,f.depth],[900,400]);
  assert.deepEqual(f.boxes,[{x:0,y:0,width:600,depth:400},{x:600,y:100,width:300,depth:300}]);
  assert.equal(JSON.stringify(mesh),original);
});
test("keeps geometry fixed and rotates all projected boxes around its envelope",()=>{
  const f=footprint(mesh),original=JSON.stringify(f);
  for(const rotation of [0,90,180,270]){
    const r=layout(f,{...room,rotation});
    assert.deepEqual([r.width,r.depth],rotation%180?[400,900]:[900,400]);
    assert.equal(Math.min(...r.boxes.map(b=>b.x)),room.x);
    assert.equal(Math.min(...r.boxes.map(b=>b.y)),room.y);
    assert.equal(Math.max(...r.boxes.map(b=>b.x+b.width)),room.x+r.width);
    assert.equal(Math.max(...r.boxes.map(b=>b.y+b.depth)),room.y+r.depth);
  }
  assert.equal(JSON.stringify(f),original);
});
test("distinguishes fitting, touching, insufficient clearance, and overflow",()=>{
  const f=footprint(mesh);
  const good=layout(f,room);assert.equal(good.fits,true);assert.equal(good.clearanceOk,true);assert.equal(good.minimum,100);
  const touching=layout(f,{...room,x:0});assert.equal(touching.fits,true);assert.equal(touching.clearanceOk,false);
  const tooNarrow=layout(f,{...room,width:1000});assert.equal(tooNarrow.fits,false);assert.equal(tooNarrow.margins.right,-100);
  const rotated=layout(f,{...room,rotation:90});assert.equal(rotated.fits,true);assert.equal(rotated.clearanceOk,false);
});
test("rejects missing or invalid geometry and non-finite or unsupported room inputs",()=>{
  for(const m of [null,{parts:[]},{parts:[{center:[0,0,0],half:[0,2,3]}]}])assert.throws(()=>footprint(m));
  const f=footprint(mesh);
  for(const p of [{width:0},{depth:Infinity},{x:-1},{y:NaN},{clearance:-1},{rotation:45},{width:100001}])assert.throws(()=>layout(f,{...room,...p}));
});

const {centered,parseNumber}=require("../mark-designer/web/room-fit-core.js");
test("uses ring projections instead of rectangular silhouettes, including quarter-turns",()=>{
  const part={center:[50,50,9],half:[50,50,9],rings:[0,18].map(z=>[[0,0,z],[100,0,z],[50,100,z]])};
  const f=footprint({parts:[part]});
  assert.deepEqual(f.polygons,[[[0,0],[100,0],[50,100]]]);
  const r=layout(f,{width:1000,depth:1000,x:100,y:200,clearance:10,rotation:90});
  assert.deepEqual(r.polygons,[[[200,200],[200,300],[100,250]]]);
  assert.equal(r.fits,true);
});
test("centering and best orientation maximize minimum wall clearance without resizing",()=>{
  const f=footprint({parts:[{center:[500,150,200],half:[500,150,200]}]});
  const cfg={width:700,depth:1600,clearance:200,rotation:0};
  assert.equal(centered(f,cfg).fits,false);
  const best=centered(f,cfg,true);
  assert.equal(best.rotation,90);assert.equal(best.x,200);assert.equal(best.y,300);
  assert.equal(best.clearanceOk,true);assert.equal(best.minimum,200);
  assert.equal(centered(f,{...cfg,width:200,depth:200},true).fits,false);
});
test("accepts Arabic, Persian and decimal comma measurements but rejects ambiguous or non-decimal syntax",()=>{
  for(const s of ["١٢٠٠٫٥","۱۲۰۰,۵","1200,5","1200.5"])assert.equal(parseNumber(s),1200.5);
  for(const s of ["","0x10","2e3","1,000,000","-1","Infinity","12mm"])assert.equal(Number.isNaN(parseNumber(s)),true);
});
