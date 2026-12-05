import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../cad-core.js';
import {sofaProductionGuide,sofaPartStage} from '../cad-sofa-production-guide.mjs';
const units=[{name:'left',width:1700,depth:880,backCushionHeight:420},{name:'right',width:880,depth:800,backCushionHeight:400}];
function parts(support){return core.template('sofaSet',k=>k,{preset:'221',units:[units[0],{...units[0],name:'middle'},units[1]],seatSupport:support});}
test('all five workshop routes separate operations from the staged geometry of each chosen unit',()=>{
  for(const lang of ['ar','en','tr','fr','ru']){
    const source=parts('plywood'),guide=sofaProductionGuide(source,lang);
    assert.deepEqual(guide.map(r=>r.id),['design','cut','drill','frame','support','foam','padding','cover','finish','inspect']);
    const stage=id=>guide.find(s=>s.id===id);
    assert.equal(stage('support').parts.length,3);assert(stage('support').parts.every(p=>p.finish==='plywood'));
    assert(stage('foam').parts.every(p=>p.finish==='foam'));assert(stage('frame').parts.every(p=>p.finish==='oak'));
    assert.equal(stage('cover').parts.length,0);assert.equal(stage('padding').parts.length,0);assert.equal(stage('drill').parts.length,0);
    assert.deepEqual(stage('inspect').parts,source);
    assert.equal(source.filter(p=>sofaPartStage(p)).length,source.length);
  }
});
test('switching to webbing changes the real support parts and excludes them from the wood cut list',()=>{
  const source=parts('webbing'),guide=sofaProductionGuide(source,'en');
  const bands=source.filter(p=>p.finish==='webbing');
  assert(bands.length>2);assert.deepEqual(guide.find(s=>s.id==='support').parts,bands);
  assert(guide.find(s=>s.id==='cut').parts.every(p=>p.finish==='oak'));
});
test('configured joint contacts, bores and actual adhesive quantities are reported against the same parts',()=>{
  const source=parts('plywood');source[0].holes=[{x:30,y:30,diameter:6,kind:'dowel'}];
  const joints=[{ends:[{partId:source[1].id},{partId:source[2].id}],adhesive:{areaCm2:100,spreadGm2:150,sides:2}}];
  const guide=sofaProductionGuide(source,'en',joints);
  assert.deepEqual(guide.find(s=>s.id==='drill').parts,source.slice(0,3));assert.equal(guide.find(s=>s.id==='frame').glueGrams,3);
});
