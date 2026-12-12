import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {startSofa,models,ranges,buildSofa} from '../modules/cad/sofa-design.mjs';
import {availableHeights,mountSpecs} from '../modules/cad/sofa-mounts.mjs';
import {buildSofaScene} from '../modules/cad/sofa-live.mjs';

const build=d=>buildSofa(core,k=>k,d);
test('EMAKS faces fit the sampled deck at both limits and the standard size of every collection',()=>{
  for(const m of models.filter(m=>m.contour))for(const code of Object.keys(mountSpecs))for(const extreme of [null,0,1]){
    const d=startSofa(m.id),spec=mountSpecs[code];
    d.mounts={};
    for(const [i,u] of d.units.entries()){
      if(extreme!==null)for(const k of ['width','depth','curve','wrap'])u[k]=ranges(d,i)[k][extreme];
      d.mounts[i]={code,height:availableHeights(u,code).at(-1)};
    }
    const {parts,units}=build(d);
    for(const unit of units){
      const deck=parts.find(p=>p.id===unit.id+'-core-seatDeck-0');
      const plates=parts.filter(p=>p.id.startsWith(unit.id+'-hardware-emaks-plate-'));
      assert.ok(plates.length>=4&&plates.length%2===0);
      const [ox,oy]=deck.pose.origin,c=Math.round(Math.cos(unit.yaw*Math.PI/180)),s=Math.round(Math.sin(unit.yaw*Math.PI/180));
      for(const p of plates){
        const [px,py,z]=p.pose.origin;
        assert.equal(z+p.thickness,deck.pose.origin[2]);
        assert.equal(p.fabrication,false);
        assert.equal(p.holes.length,4);
        const x0=(px-ox)*c+(py-oy)*s,y0=(py-oy)*c-(px-ox)*s;
        for(const h of p.holes){
          assert.equal(h.diameter,code==='EYS.1390'?6:5);
          assert.equal(Math.abs(h.x-spec.width/2),code==='EYS.1390'?21:12.5);
          assert.equal(Math.abs(h.y-spec.width/2),code==='EYS.1390'?21:12.5);
        }
        // Includes clearance to every edge and intermediate vertex.
        const holes=[{x:x0+spec.width/2,y:y0+spec.width/2,diameter:Math.SQRT2*spec.width}];
        assert.doesNotThrow(()=>core.validatePart({...deck,holes}));
        assert.ok(!deck.holes&&!deck.drilling);
      }
    }
  }
});
test('No unlisted or oversize legs, foreign units, fake codes or accidental change of saved designs',()=>{
  const d=startSofa('pera'),original=build(d);
  const fit={code:'EYS.1390',height:150};
  for(const mounts of [null,[],{0:null},{1:fit},{0:{...fit,height:151}},{0:{...fit,height:275}},{0:{...fit,code:'constructor'}},{0:{...fit,holes:[]}}])
    assert.throws(()=>build({...d,mounts}));
  assert.deepEqual(original,build({...d,mounts:{}}));
});
test('Both plates remain in the GLB and addressable in frame, upholstery and exploded views',()=>{
  const d=startSofa('sedir');
  d.mounts={0:{code:'EYS.1390',height:140},1:{code:'EYS.3510',height:160}};
  const {parts}=build(d);
  for(const opts of [{},{raw:true},{explode:1}]){
    const sc=buildSofaScene(core,parts,opts);
    for(const p of parts.filter(p=>p.holes)){
      assert.ok(sc.ids.includes(p.id));
      assert.ok(sc.targets[p.id].at.every(Number.isFinite));
    }
  }
});
