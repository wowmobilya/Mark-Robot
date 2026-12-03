import assert from 'node:assert/strict';
import test from 'node:test';
import {requestTopic,stageSummary} from '../modules/cad/advisor.mjs';
test('stage follows current drawing and sends only numeric design evidence',()=>{
 const part={id:'private',name:'private',material:'oak',thickness:18};
 assert.equal(stageSummary([],2).stage,'draw');
 assert.deepEqual(stageSummary([part,{name:'private',material:' '}],3,[40,50,18]),{
  stage:'edit',partCount:2,missingThickness:1,missingMaterial:1,selectedDimensionsMm:[40,50,18],view:3});
 assert.equal(stageSummary([part],2).stage,'view');
 assert.equal(stageSummary([part],3).stage,'output');
});
test('only the approved topic is sent; links must be DOI references',async()=>{
 let calls=0;
 const results=await requestTopic('nesting','public',undefined,async(url,opts)=>{
  calls++;assert.equal(new URL(url).search,'?topic=nesting');assert.equal(opts.body,undefined);
  assert.equal(opts.credentials,'omit');return Response.json({topic:'nesting',research:{status:'ok',items:[{title:'Referenced paper',url:'https://doi.org/10.1/sample'},{title:'Other',url:'https://example.org'}]}});
 });
 assert.equal(calls,1);assert.equal(results.length,1);
 assert.throws(()=>requestTopic('private project name','public'));
});
test('offline, upstream and wrong-topic responses are reported unavailable',async()=>{
 for(const send of [async()=>{throw TypeError('offline');},async()=>Response.json({topic:'nesting',research:{status:'unavailable',items:[]}}),async()=>Response.json({topic:'other',research:{status:'ok',items:[]}})])
  await assert.rejects(requestTopic('nesting','public',undefined,send));
});
