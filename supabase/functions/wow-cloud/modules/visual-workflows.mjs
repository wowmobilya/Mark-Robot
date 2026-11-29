import * as graphModule from '../workflow-core.js';
import * as materialModule from '../workflow-materials-core.js';
import {failure} from '../core.mjs';
import {uuid,demand} from './files.mjs';

const graphCore=globalThis.WowWorkflowCore||graphModule.default;
const materialsCore=globalThis.WowWorkflowMaterialsCore||materialModule.default;
const keys={
  status:[],definitions:[],recipes:[],runs:['offset?'],run:['id'],inbox:['offset?'],materials:['runIds?'],
  'departments.save':['requestId','expectedRevision','departments'],
  'definition.save':['requestId','id','expectedRevision','title','graph'],
  'definition.publish':['requestId','id','expectedRevision'],
  'recipe.save':['requestId','expectedRevision','recipe'],
  'source.preview':['definitionId','sourceKind','sourceId'],
  'run.start':['requestId','definitionId','sourceKind','sourceId','sourceRevision','lines?','overrides?'],
  'run.cancel':['requestId','id','expectedRevision'],'task.complete':['requestId','id','expectedRevision']
};
const exact=(o,list)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&
  Object.keys(o).every(k=>list.includes(k)||list.includes(k+'?'))&&list.every(k=>k.endsWith('?')||Object.hasOwn(o,k));
const text=(v,max,empty=false)=>typeof v==='string'&&v.trim()===v&&(empty||v.length>0)&&v.length<=max&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(v);
const validId=materialsCore.isRecordId;
const integer=(v,min=0)=>Number.isSafeInteger(v)&&v>=min&&v<2147483647;
const quantity=v=>typeof v==='string'&&/^(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,6})?$/.test(v)&&/[1-9]/.test(v);
const unique=(xs,k)=>new Set(xs.map(k)).size===xs.length;
const recipeOK=r=>exact(r,['productId','variantKey','yieldQuantity','yieldUnit','components'])&&
  materialsCore.validateRecipe(r).ok&&r.components.every(c=>exact(c,['id','catalogId','label','quantity','unit'])&&text(c.label,160,true));
function validate(method,body){
  demand(exact(body,['action',...keys[method]]));
  const {action,...data}=body;
  for(const key of ['requestId','id','definitionId'])if(key in data)data[key]=uuid(data[key]);
  if('expectedRevision' in data)demand(integer(data.expectedRevision));
  if('offset' in data)demand(integer(data.offset));
  if('runIds' in data){
    demand(Array.isArray(data.runIds)&&data.runIds.length<=100);
    data.runIds=data.runIds.map(uuid);demand(unique(data.runIds,id=>id));
  }
  if(method==='departments.save'){
    const list=data.departments;
    demand(Array.isArray(list)&&list.length<=64&&list.every(d=>exact(d,['id','label','accountIds'])&&text(d.id,128)&&
      /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(d.id)&&text(d.label,160)&&Array.isArray(d.accountIds)&&d.accountIds.length<=200&&
      d.accountIds.every(id=>uuid(id)===id)&&unique(d.accountIds,id=>id))&&unique(list,d=>d.id));
  }
  if(method==='definition.save'){
    const g=data.graph;
    demand(text(data.title,160)&&exact(g,['trigger','nodes','edges','layout?'])&&Array.isArray(g.nodes)&&g.nodes.length>=2&&g.nodes.length<=64&&
      Array.isArray(g.edges)&&g.edges.length<=128&&g.nodes.every(n=>text(n?.label,160)));
    // Drafts may have incomplete routing. Nodes, selectors and stored fields still use the publish schema.
    const structural=new Set(['START_COUNT','FINISH_REQUIRED','START_HAS_INPUT','INVALID_OUTPUT','UNREACHABLE','CYCLE','INVALID_BRANCHES']);
    demand(graphCore.validateGraph(g).errors.every(e=>structural.has(e.code)));
  }
  if(method==='recipe.save')demand(recipeOK(data.recipe));
  if('sourceKind' in data){
    demand(validId(data.sourceId)&&graphCore.triggers.includes(data.sourceKind));
    if(data.sourceKind!=='invoiceTicket')data.sourceId=uuid(data.sourceId);
    if(method==='source.preview')demand(data.sourceKind!=='manual');
  }
  if(method==='run.start'){
    demand(integer(data.sourceRevision,1));
    if(data.sourceKind==='manual'){
      demand(data.sourceRevision===1&&Array.isArray(data.lines)&&data.lines.length<=500&&data.lines.every(l=>
        exact(l,['lineId','productId','variantKey','label','quantity','unit'])&&text(l.lineId,128)&&validId(l.productId)&&
        text(l.variantKey,128)&&text(l.label,160,true)&&text(l.unit,48)&&quantity(l.quantity))&&unique(data.lines,l=>l.lineId));
    }else demand(!('lines' in data));
    if('overrides' in data)demand(Array.isArray(data.overrides)&&data.overrides.length<=500&&data.overrides.every(o=>
      exact(o,['lineId','recipe'])&&text(o.lineId,128)&&recipeOK(o.recipe))&&unique(data.overrides,o=>o.lineId));
  }
  return data;
}

export function createWorkflowService({workflowRpc,workflowJobs,workflowReady}){
  async function process(workspaceId=null,id=null){
    const jobs=await workflowJobs(workspaceId,id);
    for(const job of jobs){
      let materials=null,path=null;
      try{
        // A large BOM repeated on many rows can expand past its input size. Send for review before projection.
        const sizes=new Map(job.input.recipes.map(r=>[JSON.stringify([r.productId,r.variantKey]),r.components.length]));
        const overrides=new Map(job.input.overrides.map(o=>[o.lineId,o.recipe.components.length]));
        const count=job.input.lines.reduce((n,l)=>n+(overrides.get(l.lineId)??sizes.get(JSON.stringify([l.productId,l.variantKey]))??0),0);
        if(count<=5000){
          const snapshot=materialsCore.snapshotOrder(job.input);
          const plan=graphCore.preview(job.graph,{hasMaterials:snapshot.requirements.length>0,materialsUnresolved:snapshot.unresolved.length>0});
          if(plan.ok&&JSON.stringify(snapshot).length<=2500000){materials=snapshot;path=plan.steps;}
        }
      }catch{ /* Persist a visible needs-review status for unsupported historical input. */ }
      await workflowReady(job.workspaceId,job.id,job.revision,materials,path);
    }
  }
  const actions={};
  for(const method of Object.keys(keys)){
    actions['workflow.'+method]=async({actor,body})=>{
      const data=validate(method,body);
      const call=(key,value)=>workflowRpc(actor,key,value);
      try{
        if(method==='definition.publish'){
          const prior=await call('draft',{id:data.id});
          if(prior.revision===data.expectedRevision){
            demand(graphCore.validateGraph(prior.graph).ok,'INVALID_WORKFLOW');
            data.verifiedGraph=prior.graph;
          }
        }
        if(['runs','run','inbox','materials'].includes(method)){
          const {workspaceId}=await call('scope',{});
          await process(workspaceId,method==='run'?data.id:null);
        }
        const result=await call(method,data);
        if(method==='run.start'){
          const {workspaceId}=await call('scope',{});
          await process(workspaceId,result.runId);
        }
        return method==='materials'?materialsCore.aggregateOrders(result.snapshots):result;
      }catch(e){
        if(e.code==='NOT_FOUND')throw failure(e.code,404);
        if(e.code==='PAYLOAD_TOO_LARGE')throw failure(e.code,413);
        throw e;
      }
    };
  }
  return {actions,process};
}
