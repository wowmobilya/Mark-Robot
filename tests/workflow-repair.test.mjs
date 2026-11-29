import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createWorkflowService} from '../supabase/functions/wow-cloud/modules/visual-workflows.mjs';

test('an explicit override replacing every matching line uses the reviewed catalog unit, not an unused pinned recipe unit',async()=>{
  const workspaceId=randomUUID(),runId=randomUUID(),sourceId=randomUUID();
  const recipe={workspaceId,productId:7,variantKey:'base',revision:1,yieldQuantity:'1',yieldUnit:'pc',
    components:[{id:'component',catalogId:'material',label:'Material',quantity:'2',unit:'m'}]};
  const prior={workspaceId,sourceKind:'manual',sourceId,sourceRevision:1,
    lines:[{lineId:'line-1',productId:7,variantKey:'base',label:'Model',quantity:'2',unit:'pc'}],
    recipes:[recipe],catalog:[{id:'material',label:'Material',unit:'m'}],overrides:[]};
  const latest={...prior,catalog:[{id:'material',label:'Material',unit:'m²'}]};
  const override={productId:7,variantKey:'base',yieldQuantity:'1',yieldUnit:'pc',
    components:[{id:'component',catalogId:'material',label:'Material',quantity:'0.5',unit:'m²'}]};
  const graph={trigger:'manual',nodes:[{id:'s',type:'start',label:'Start'},{id:'e',type:'finish',label:'Finish'}],edges:[{from:'s',to:'e'}]};
  let repaired,materials;
  const service=createWorkflowService({
    workflowRpc:async(_actor,action,data)=>{
      if(action==='recalculate.input')return {revision:3,input:prior,latest};
      if(action==='run.recalculate'){repaired=data.verifiedInput;return {runId};}
      if(action==='scope')return {workspaceId};
      assert.fail('Unexpected action '+action);
    },
    workflowJobs:async()=>[{workspaceId,id:runId,revision:4,input:repaired,graph}],
    workflowReady:async(_workspace,_id,_revision,result)=>{materials=result;}
  });
  await service.actions['workflow.run.recalculate']({actor:{userId:randomUUID(),sessionId:randomUUID()},body:{
    action:'workflow.run.recalculate',id:runId,expectedRevision:3,requestId:randomUUID(),lineOverrides:[{lineId:'line-1',recipe:override}]
  }});
  assert.deepEqual(materials.unresolved,[]);
  assert.equal(materials.requirements[0].quantity,'1');assert.equal(materials.requirements[0].unit,'m²');
  assert.equal(repaired.catalog[0].unit,'m²');assert.equal(repaired.sourceId,sourceId);assert.equal(repaired.sourceRevision,1);
  assert.equal(prior.catalog[0].unit,'m');assert.equal(prior.recipes[0].components[0].quantity,'2');
});
