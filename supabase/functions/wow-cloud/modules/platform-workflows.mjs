import {createWorkflowService} from './visual-workflows.mjs';
import {uuid,demand} from './files.mjs';

// A founder uses an explicit target company. No tenant login, token or actor
// substitution is involved; PostgreSQL independently verifies this authority.
export function createPlatformWorkflowActions(deps){
  const methods=Object.keys(createWorkflowService(deps).actions);
  const actions={};
  for(const name of methods){
    actions['platform.'+name]=async({actor,body})=>{
      const workspace=uuid(body.workspaceId);
      await deps.requirePlatformFounder(actor);
      const {workspaceId,action,...data}=body;
      const service=createWorkflowService({...deps,
        workflowRpc:(current,method,payload)=>deps.platformWorkflowRpc(current,workspace,method,payload)
      });
      return service.actions[name]({actor,body:{action:name,...data}});
    };
  }
  actions['platform.workflow.context']=async({actor,body})=>{
    demand(body&&Object.keys(body).every(k=>['action','workspaceId','offset'].includes(k)));
    const workspace=uuid(body.workspaceId),offset=body.offset??0;
    demand(Number.isSafeInteger(offset)&&offset>=0&&offset<=10000);
    await deps.requirePlatformFounder(actor);
    return deps.platformWorkflowRpc(actor,workspace,'context',{offset});
  };
  return actions;
}
