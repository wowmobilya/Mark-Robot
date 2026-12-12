import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {adjustSofa,buildSofa,isCloth,ranges,startSofa} from '../modules/cad/sofa-design.mjs';
import {planFittings} from '../modules/cad/sofa-fit-plan.mjs';
import {planSofaLine} from '../modules/cad/sofa-line.mjs';
import {sculptMesh} from '../modules/cad/sofa-sculpt.mjs';

const build=d=>buildSofa(core,k=>k,d);

test('Elegant has two sculpted benches and two low upholstered chairs, with no unverified cut paths',()=>{
  const d=startSofa('elegant'),{units,parts}=build(d);
  assert.deepEqual(units.map(u=>[u.seats,u.width,u.depth]),[[3,2460,990],[3,2460,990],[1,920,875],[1,920,875]]);
  assert.ok(parts.every(p=>p.fabrication===false&&!p.holes&&!p.drilling));
  assert.ok(!planSofaLine(parts).stations.some(s=>s.id==='cut'));
  for(const [i,u] of units.entries()){
    const group=parts.filter(p=>p.furnitureUnit.id===u.id);
    const seat=group.find(p=>p.id.endsWith('-skin-seat')),roll=group.find(p=>p.id.endsWith('-skin-roll'));
    const feet=group.filter(p=>p.id.includes('-foot-'));
    const chair=u.seats===1;
    assert.equal(seat.channels,chair?0:9);
    assert.equal(roll.channels,chair?0:14);
    assert.equal(feet.length,chair?1:2);
    assert.ok(feet.every(p=>!isCloth(p)&&p.finish===d.finish&&p.pose.origin[2]===0&&p.thickness===seat.pose.origin[2]));
    assert.ok(group.every(p=>!p.id.includes('skin-ring')&&p.finish!=='brushed-aluminium'));
    assert.ok(roll.pose.origin[2]<u.seatHeight);
    assert.equal(roll.pose.origin[2]+roll.thickness,u.seatHeight+d.units[i].backHeight);
    if(chair){
      assert.equal(ranges(d,i).channels,undefined);
      assert.throws(()=>adjustSofa(d,i,'channels',7));
    }else{
      const ball=group.find(p=>p.id.endsWith('-throw-2'));
      assert.equal(ball.type,'outline');
      const {positions}=sculptMesh(ball),r=ball.thickness/2;
      for(let k=0;k<positions.length;k+=3){
        const radius=Math.hypot(positions[k]-r,positions[k+1]-r,positions[k+2]-r);
        assert.ok(radius>=r*.98&&radius<=r*1.001);
      }
    }
  }
});

test('each channel crease crosses the front edge and crown, buttons follow the crests after edits',()=>{
  const d=startSofa('elegant');
  d.fittings={0:{374:3}};
  for(const n of [6,9,12]){
    adjustSofa(d,0,'channels',n);
    const data=build(d),part=data.parts.find(p=>p.id==='unit-0-skin-seat');
    const {positions}=sculptMesh(part),pitch=core.size(part).width/n;
    const samples=Array.from({length:2*n+1},()=>({front:Infinity,top:0}));
    for(let i=0;i<positions.length;i+=3){
      const fraction=2*positions[i]/pitch;
      if(Math.abs(fraction-Math.round(fraction))>.0001)continue;
      const sample=samples[Math.round(fraction)];
      sample.front=Math.min(sample.front,positions[i+1]);
      sample.top=Math.max(sample.top,positions[i+2]);
    }
    for(let i=2;i<2*n;i+=2){
      const a=samples[i-1],b=samples[i],c=samples[i+1];
      assert.ok(b.front>Math.max(a.front,c.front)+10);
      assert.ok(b.top<Math.min(a.top,c.top)-10);
    }
    const {instances}=planFittings(d,data);
    assert.equal(instances.length,3);
    for(const p of instances){
      const x=(p.at[0]-part.pose.origin[0])/pitch;
      assert.ok(Math.abs(x-Math.floor(x)-.5)<1e-6);
    }
  }
});

test('minimum and maximum Elegant profiles have finite, normalized render meshes and round-trip from design',()=>{
  for(const limit of [0,1]){
    const d=startSofa('elegant');
    for(const i of [0,2])for(const field of Object.keys(ranges(d,i)))adjustSofa(d,i,field,ranges(d,i)[field][limit]);
    const {parts}=build(d);
    assert.deepEqual(build(JSON.parse(JSON.stringify(d))).parts,parts);
    for(const p of parts.filter(p=>/^unit-[02]-skin-/.test(p.id))){
      const {positions,normals,uv,indices}=sculptMesh(p);
      assert.ok(positions.length>0&&positions.every(Number.isFinite)&&uv.every(Number.isFinite));
      assert.ok(indices.every(i=>Number.isInteger(i)&&i>=0&&i<positions.length/3));
      assert.equal(positions.length,normals.length);
      for(let k=0;k<normals.length;k+=3)assert.ok(Math.abs(1-Math.hypot(normals[k],normals[k+1],normals[k+2]))<1e-6);
    }
  }
});
