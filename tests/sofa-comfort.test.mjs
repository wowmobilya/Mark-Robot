import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {models,buildSofa,startSofa} from '../modules/cad/sofa-design.mjs';
import {planSofaLine} from '../modules/cad/sofa-line.mjs';
import {bandTypes,foamGrades,overlays,estimateComfort,comfortFor,chooseComfort} from '../modules/cad/sofa-comfort.mjs';
import {supplies} from '../modules/cad/sofa-supplies.mjs';
const build=d=>buildSofa(core,k=>k,d);
const station=(data,id)=>planSofaLine(data.parts).stations.find(s=>s.id===id)?.count||0;

test('Turkish catalog keeps grade, hardness, width and references distinct',()=>{
  assert.deepEqual([foamGrades.length,overlays.length-1,bandTypes.length-1,supplies.length],[10,3,22,9]);
  for(const list of [foamGrades,overlays,bandTypes,supplies])assert.equal(new Set(list.map(r=>r.id)).size,list.length);
  for(const f of [...foamGrades,...overlays.slice(1)]){
    assert.ok(f.density>0&&f.hardness[0]>0&&f.hardness[1]>f.hardness[0]);
    assert.match(f.source,/^https:/);
  }
  for(const b of bandTypes.slice(1))assert.ok([40,50,60,70,80].includes(b.width)&&b.source.startsWith('https:'));
  assert.equal(bandTypes.find(b=>b.id==='sf-206').width,60);
  assert.deepEqual(bandTypes.filter(b=>b.kind==='single60').map(b=>b.label),
    ['Si-Mi SF-1014','Si-Mi SF-1015','Si-Mi SF-1016','Si-Mi SF-1017','Si-Mi SF-1018']);
});

test('previous 60% selections keep their spans and export the supplier code',()=>{
  const d=startSofa('elegant');
  for(const n of [4,5,6,7,8]){
    d.comfort={0:{band:'sf-100'+n}};
    const prior=estimateComfort(d,0,build(d)),item=comfortFor(d,0).band;
    assert.equal(item.width,10*n);
    assert.equal(item.label,'Si-Mi SF-101'+n);
    chooseComfort(d,0,'band',item.id);
    assert.deepEqual(estimateComfort(d,0,build(d)),prior);
  }
});

test('Changing a layer preserves the outer cover count, seat volume, and adjacent pieces',()=>{
  for(const m of models.filter(m=>m.contour)){
    const d=startSofa(m.id),base=build(d),blank=estimateComfort(d,0,base);
    assert.ok(blank.volume>0&&blank.top===0);
    chooseComfort(d,0,'foam','high35');
    chooseComfort(d,0,'overlay','visco50');
    const updated=build(d),u=estimateComfort(d,0,updated);
    assert.ok(u.top>0&&Math.abs(u.volume+u.top-blank.volume)<1e-5,m.id);
    assert.equal(station(updated,'cover'),station(base,'cover'),m.id);
    assert.ok(station(updated,'foam')>station(base,'foam'));
    for(let i=1;i<d.units.length;i++){
      assert.equal(comfortFor(d,i).overlay.id,'none');
      assert.deepEqual(estimateComfort(d,i,updated),estimateComfort(d,i,base));
    }
    chooseComfort(d,0,'band','sf-206');
    const support=build(d),total=estimateComfort(d,0,support);
    assert.equal(total.count,station(support,'webbing'));
    assert.ok(total.count>0&&total.metres>0);
    chooseComfort(d,0,'band','deck');
    assert.equal(estimateComfort(d,0,build(d)).metres,0);
  }
});

test('reject unknown product codes, category mismatches and missing modules before building',()=>{
  const d=startSofa('elegant');
  for(const changes of [{comfort:{0:{foam:'invalid'}}},{comfort:{0:{band:'high35'}}},{comfort:{4:{foam:'high35'}}},
    {supplies:{0:{thread:'mak-metrelik'}}},{supplies:{'01':{zip:'mak-metrelik'}}}])
    assert.throws(()=>build({...d,...changes}),/invalidProject/);
  d.supplies={0:{zip:'mak-metrelik'}};
  assert.ok(build(d).parts.length>0);
});
