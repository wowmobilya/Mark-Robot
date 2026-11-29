import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createPlatformWorkflowActions} from '../supabase/functions/wow-cloud/modules/platform-workflows.mjs';

const actor={userId:randomUUID(),sessionId:randomUUID()},companyA=randomUUID(),companyB=randomUUID();
const graph={trigger:'manual',nodes:[{id:'s',type:'start',label:'Start'},{id:'e',type:'finish',label:'Finish'}],edges:[{from:'s',to:'e'}]};
function fixture({denied=false}={}){
  const calls=[];
  const actions=createPlatformWorkflowActions({
    requirePlatformFounder:async actual=>{assert.equal(actual,actor);calls.push({auth:true});if(denied)throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED',status:403});},
    platformWorkflowRpc:async(actual,workspace,method,data)=>{assert.equal(actual,actor);calls.push({workspace,method,data});return method==='scope'?{workspaceId:workspace}:{workspaceId:workspace,method};},
    workflowJobs:async(workspace,id)=>{calls.push({jobs:true,workspace,id});return [];},
    workflowReady:()=>assert.fail('No fixture work')
  });
  const call=(method,workspaceId,data={})=>actions['platform.workflow.'+method]({actor,body:{action:'platform.workflow.'+method,workspaceId,...data}});
  return {calls,call};
}
test('founder manufacturing requires a valid explicit target and fresh founder authority',async()=>{
  const {calls,call}=fixture();
  await assert.rejects(call('status',null));
  assert.equal(calls.length,0);
  await call('status',companyA);
  assert.deepEqual(calls,[{auth:true},{workspace:companyA,method:'status',data:{}}]);
  const denied=fixture({denied:true});await assert.rejects(denied.call('status',companyA),/ACCESS_DENIED/);
  assert.deepEqual(denied.calls,[{auth:true}]);
});
test('parallel founder workspaces cannot bleed target company across a request',async()=>{
  const {calls,call}=fixture();
  const responses=await Promise.all([call('status',companyA),call('runs',companyB)]);
  assert.deepEqual(responses.map(r=>r.workspaceId),[companyA,companyB]);
  assert.deepEqual(calls.filter(c=>c.jobs).map(c=>c.workspace),[companyB]);
  assert.equal(calls.filter(c=>c.auth).length,2);
  assert.ok(calls.filter(c=>c.method).every(c=>!Object.hasOwn(c.data,'workspaceId')));
});
test('founder edits reuse the company workflow graph schema and preserve actual actor',async()=>{
  const {calls,call}=fixture();const data={id:randomUUID(),requestId:randomUUID(),expectedRevision:0,title:'Assembly',graph};
  await call('definition.save',companyA,data);
  assert.deepEqual(calls.at(-1),{workspace:companyA,method:'definition.save',data});
  await assert.rejects(call('definition.save',companyA,{...data,actorId:randomUUID()}));
  await assert.rejects(call('definition.save',companyA,{...data,graph:{...graph,execute:'untrusted'}}));
  assert.equal(calls.filter(c=>c.method==='definition.save').length,1);
});
test('CAD context requests are bounded and contain no arbitrary selector',async()=>{
  const {calls,call}=fixture();await call('context',companyA,{offset:0});
  assert.deepEqual(calls.at(-1),{workspace:companyA,method:'context',data:{offset:0}});
  await assert.rejects(call('context',companyA,{offset:-1}));
  await assert.rejects(call('context',companyA,{offset:0,store:'payments'}));
});
