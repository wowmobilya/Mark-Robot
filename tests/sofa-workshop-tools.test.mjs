import test from 'node:test';
import assert from 'node:assert/strict';
import {groups} from '../modules/cad/sofa-workshop-tools.mjs';
import {normalizeRecords} from '../modules/cad/sofa-shop-records.mjs';
test('54 distinct workshop tools have a valid example and five localized names',()=>{
 const all=groups.flat();assert.equal(new Set(all.map(x=>x.id)).size,54);
 for(const tool of all){
  assert.equal(tool.title.length,5);
  const example=Object.fromEntries(tool.inputs.map(([key,,,value])=>[key,value]));
  assert.ok(Number.isFinite(tool.calculate(example)),tool.id);
 }
 const get=id=>all.find(x=>x.id==='padding-'+id);
 assert.equal(get('block').calculate({a:600,b:500,h:100}),30);
 assert.equal(get('webcut').calculate({a:1080,stretch:8,tail:40}),1080);
 assert.ok(Number.isNaN(get('compression').calculate({h:50,loaded:70})));
});
test('inspection records survive serialization with input and legacy project limits',()=>{
 const initial={prototype:'Measured gap 2 mm',retest:'  Checked corner again  '};
 assert.deepEqual(normalizeRecords(JSON.parse(JSON.stringify(initial))).shopRecords,{prototype:initial.prototype,retest:initial.retest.trim()});
 assert.deepEqual(normalizeRecords(undefined),{});
 assert.throws(()=>normalizeRecords({other:'unknown'}));
 assert.throws(()=>normalizeRecords({brief:'a'.repeat(1501)}));
});

test('cross-webbing requires strips on both axes and includes each fixing tail',()=>{
 const grid=groups.flat().find(tool=>tool.id==='padding-grid');
 const inputs={a:200,b:100,s:50,gap:0,stretch:0,tail:10};
 assert.equal(grid.calculate(inputs),0.92);
 for(const axis of ['a','b'])assert.ok(Number.isNaN(grid.calculate({...inputs,[axis]:49})));
});
