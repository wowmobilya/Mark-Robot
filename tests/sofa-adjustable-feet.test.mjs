import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {rigidTransform} from '../cad-face-sketch.mjs';
import {startSofa,adjustSofa,ranges,buildSofa,supportsCenterFeet} from '../modules/cad/sofa-design.mjs';
import {planSofaLine} from '../modules/cad/sofa-line.mjs';
import {buildSofaScene} from '../modules/cad/sofa-live.mjs';

const build=d=>buildSofa(core,k=>k,d);
const dr=p=>p.id.includes('-hardware-DR76-');
const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,`${a} / ${b}`);
function extents(p){
  const frame=rigidTransform(p.pose);
  const corners=core.partVertices(p).flatMap(v=>[frame.point([...v,0]),frame.point([...v,p.thickness])]);
  return [0,1,2].map(i=>{
    const axis=corners.map(v=>v[i]);
    return [Math.min(...axis),Math.max(...axis)];
  });
}

test('DR-76 is restricted to a supported frame with two central contacts',()=>{
  for(const id of ['pera','curved','love','lounge']){
    const d=startSofa(id);
    assert.equal(supportsCenterFeet(d,0),false);
    d.units[0].footHeight=150;
    d.fittings={0:{363:2}};
    assert.throws(()=>build(d),/badGeometry/);
  }
  const d=startSofa('city'),u=d.units[0];
  const original=build(d);
  assert.equal(supportsCenterFeet(d,0),true);
  d.fittings={0:{363:2}};
  assert.throws(()=>build(d),/badGeometry/);
  assert.deepEqual(ranges(d,0).footHeight,[140,200]);
  adjustSofa(d,0,'footHeight',100);
  assert.equal(u.footHeight,140);
  u.width=1500+2*u.arm;
  assert.equal(supportsCenterFeet(d,0),false);
  assert.throws(()=>build(d),/badGeometry/);
  u.width++;
  assert.equal(supportsCenterFeet(d,0),true);
  assert.equal(build(d).parts.filter(dr).length,10);
  d.fittings[0][363]=1;
  assert.throws(()=>build(d),/invalidProject/);
  delete d.fittings[0][363];
  Object.assign(u,startSofa('city').units[0]);
  assert.deepEqual(build(d),original);
});

test('adjustable feet contact the floor and opposite rails for all yaw angles, independent of frame thickness',()=>{
  for(const [id,i] of [['city',0],['left',1],['right',1],['facing',1]]){
    for(const [stock,footHeight] of [[18,140],[31,163],[45,200]]){
      const d=startSofa(id),u=d.units[i];
      Object.assign(u,{width:2151,depth:943,stock,footHeight});
      d.fittings={[i]:{363:2}};
      const snapshot=structuredClone(d),{parts,units}=build(d),unit=units[i];
      assert.deepEqual(d,snapshot);
      const refs=parts.filter(dr),mine=parts.filter(p=>p.furnitureUnit.id===unit.id);
      assert.equal(refs.length,10);
      assert.equal(mine.filter(p=>p.id.includes('-sofaFoot-')).length,4);
      assert.ok(refs.every(p=>p.fabrication===false&&p.finish==='brushed-aluminium'&&mine.includes(p)));
      const rails=mine.filter(p=>p.id.includes('-sofaFrameRails-')).map(extents);
      for(const [side,rail] of rails.entries()){
        const stack=refs.filter(p=>p.id.endsWith('-'+side)).map(extents);
        assert.equal(stack.length,5);
        let top=0;
        for(const box of stack){
          for(const axis of [0,1]){
            const [lo,hi]=box[axis],[left,right]=rail[axis];
            near((lo+hi)/2,(left+right)/2);
            assert.ok(lo>=left-.001&&hi<=right+.001);
          }
          near(box[2][0],top);
          top=box[2][1];
        }
        near(top,footHeight);
        near(top,rail[2][0]);
      }
      const {stations}=planSofaLine(parts);
      assert.equal(stations.find(s=>s.id==='hardware').parts.filter(dr).length,10);
      assert.equal(stations.find(s=>s.id==='cut').parts.filter(dr).length,0);
      if(stock===31){
        for(const raw of [true,false]){
          const scene=buildSofaScene(core,parts,{...d,raw});
          assert.ok(refs.every(p=>scene.ids.includes(p.id)));
        }
      }
    }
  }
});
