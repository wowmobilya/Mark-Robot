'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const sandbox={module:{exports:{}},WFBusinessApp:'accounting'};
vm.runInNewContext(fs.readFileSync(require.resolve('../global-search.js'),'utf8'),sandbox);
const {buildSearchIndex,searchEntries}=sandbox.module.exports;
const ids=result=>Array.from(result.rows,r=>r.id);

test('accounting · Arabic spelling, compact names and reversed names find original records',()=>{
 const state={companies:[{id:'client',name:'مُؤَسَّسة كَرِيم',buyerName:'عبد الله العلي',city:'دمشق'}]};
 const before=JSON.stringify(state),index=buildSearchIndex(state);
 for(const query of ['موسسه کریم','كريم مؤسسه','عبدالله','العلي عبد','دمشق کریم']){
  const result=searchEntries(index,query);
  assert.deepEqual(ids(result),['client'],query);
  assert.equal(result.approximate,false);
 }
 assert.deepEqual(ids(searchEntries(index,'دمشق',{field:'name'})),[]);
 assert.equal(JSON.stringify(state),before);
 assert.equal(require('../global-search.js').normalizeSearch('کریمة'),'کریمة');
});

test('accounting · formatted Arabic numbers retain order and leading zeros in their field',()=>{
 const index=buildSearchIndex({companies:[
  {id:'international',name:'نور',phone:'+90 (532) 123 4567'},
  {id:'local',name:'نبيل',phone:'0532 123 4567'},
  {id:'swapped',name:'أحمد',phone:'0532 4567 123'}
 ],invoices:[{id:'archived',invNo:'WA-001-027',archived:true},{id:'reverse',invNo:'WA-027-001'}]});
 for(const query of ['۰۵۳۲ ١٢٣ ٤٥٦٧','+90 532 123 4567','0090-532-123-4567']){
  assert.deepEqual(ids(searchEntries(index,query,{field:'contact'})),['international','local'],query);
 }
 assert.deepEqual(ids(searchEntries(index,'نور ٠٥٣٢ ١٢٣٤٥٦٧')),['international']);
 assert.deepEqual(ids(searchEntries(index,'۰۵۳۲ ١٢٣ ٤٥٦٧',{field:'reference'})),[]);
 assert.deepEqual(ids(searchEntries(index,'WA ٠٠١ ۰۲۷')),['archived']);
 assert.deepEqual(ids(searchEntries(index,'WA ٠٠١ ۰۲۷',{archive:'active'})),[]);
 assert.deepEqual(ids(searchEntries(index,'WA 1 27')),[]);
 assert.deepEqual(ids(searchEntries(index,'WA-001-072')),[]);
});

test('accounting · public references and word boundaries outrank internal IDs, pages stay stable',()=>{
 const index=buildSearchIndex({companies:[
  {id:'علي',name:'محمد'},{id:'middle',name:'تعليم'},{id:'boundary',name:'فراس علي'},
  {id:'prefix',name:'علي حسن'},{id:'exact',name:'علي'},{id:'WA-001',name:'عباس'}
 ],invoices:[{id:'document',invNo:'WA-001'}]});
 const result=searchEntries(index,'علي');
 assert.deepEqual(ids(result),['exact','prefix','boundary','middle','علي']);
 assert.deepEqual(ids(searchEntries(index,'علي',{offset:2,size:2})),['boundary','middle']);
 assert.deepEqual(ids(searchEntries(index,'wa۰۰۱')),['document','WA-001']);
 assert.equal(result.total,5);
});
