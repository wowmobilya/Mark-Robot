import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {startSofa,buildSofa,models} from '../modules/cad/sofa-design.mjs';
import {processTitle,sofaProcess,processProgress} from '../modules/cad/sofa-process.mjs';

const build=design=>buildSofa(core,k=>k,design);

test('each model and unit retains only its own real parts, with separate templates for curves',()=>{
  for(const m of models){
    const design=startSofa(m.id),data=build(design);
    for(const [index,unit] of data.units.entries()){
      for(const lang of ['ar','tr','en','fr','ru']){
        const steps=sofaProcess(design,data,index,lang);
        assert.ok(processTitle(lang));
        assert.equal(steps[0].id,'design');
        assert.deepEqual(steps.slice(-2).map(s=>s.id),['inspect','pack']);
        assert.ok(steps.every(s=>s.description&&s.title&&s.icon&&s.parts.every(p=>p.furnitureUnit.id===unit.id&&data.parts.includes(p))));
        assert.equal(!!steps.find(s=>s.id==='frame').tip,m.contour||m.id==='curved');
        assert.equal(steps.some(s=>s.id==='verify'||s.id==='test'),false);
        assert.ok(steps.find(s=>s.id==='cut').parts.every(p=>p.fabrication!==false));
      }
    }
  }
});
test('fitting review is distinct from production holes and webbing changes the route',()=>{
  const d=startSofa('left');
  d.units[1].seatSupport='webbing';
  d.fittings={1:{293:2,359:1,377:4}};
  const data=build(d),route=sofaProcess(d,data,1,'en');
  const stage=id=>route.find(s=>s.id===id);
  assert.equal(stage('verify').rows.length,3);
  assert.match(stage('verify').description,/Never measure/);
  assert.deepEqual(stage('verify').parts,[]);
  assert.match(stage('test').tip,/mechanism.*cable.*Clips/);
  assert.match(stage('support').title,/webbing/i);
  assert.ok(stage('support').parts.some(p=>p.finish==='webbing'));
  assert.ok(route.indexOf(stage('test'))<route.indexOf(stage('foam')));
  assert.ok(!stage('drill')||stage('drill').parts.every(p=>p.holes?.length));
  assert.equal(sofaProcess(d,data,0,'en').some(s=>s.rows?.length),false);
  assert.throws(()=>sofaProcess(d,data,-1,'en'),/invalidProject/);
});
test('session progress survives reopening but stays isolated by CAD session, unit, configuration and selected product IDs',()=>{
  const session={},design=startSofa('trio');
  const mark=processProgress(session,design);
  mark[1].done.add('cover');
  assert.ok(processProgress(session,structuredClone(design))[1].done.has('cover'));
  assert.ok(!mark[0].done.has('cover'));
  assert.ok(!processProgress({},design)[1].done.size);
  design.units[1].width++;
  assert.ok(!processProgress(session,design)[1].done.size);
  design.units[1].width--;
  design.fittings={0:{351:1}};
  assert.ok(!processProgress(session,design)[1].done.size);
  delete design.fittings;
  assert.ok(processProgress(session,design)[1].done.has('cover'));
});
