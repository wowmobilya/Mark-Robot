import {sha256,failure,updatePasswordWithReceipt} from '../core.mjs';

export function createPlatformActions({platformRpc,storage,auth,requirePlatformFounder,manageDevices,inspectCompany,subscriptionSummaries,deviceObservations,ownerApprovalAlerts,accountPasswordReset,completePasswordReset,platformApps}){
  const handlers={'platform.identity':async({actor})=>{
    try{await requirePlatformFounder(actor);return {verifiedFounder:true};}
    catch(error){if(error?.code==='ACCESS_DENIED')return {verifiedFounder:false};throw error;}
  }};
  for(const op of ['get','set'])handlers['platform.company.apps.'+op]=async({actor,body})=>{
    const {workspaceId,change}=body;
    const keys=op==='get'?['action','workspaceId']:['action','workspaceId','change'];
    if(typeof workspaceId!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(workspaceId)
       ||Object.keys(body).some(k=>!keys.includes(k)))throw failure('INVALID_REQUEST',422);
    if(op==='set'){
      const roles=['owner','manager','sales','carpentry','assembly','warehouse','customer','custom'];
      if(!change||Object.keys(change).length!==5||change.confirmed!==true||typeof change.enabled!=='boolean'||
         typeof change.appId!=='string'||!/^[a-z][a-z0-9-]{0,39}$/.test(change.appId)||change.appId==='platform'||
         !Number.isSafeInteger(change.revision)||change.revision<0||change.revision>999999999||
         !Array.isArray(change.blockedRoles)||change.blockedRoles.length>roles.length||
         change.blockedRoles.some(r=>!roles.includes(r))||new Set(change.blockedRoles).size!==change.blockedRoles.length||
         (change.enabled&&change.blockedRoles.length===roles.length))throw failure('INVALID_REQUEST',422);
    }
    // Service-only SQL rechecks the live founder session before reading and at commit.
    const result=await platformApps(actor,workspaceId.toLowerCase(),change??null);
    if(result?.workspaceId!==workspaceId.toLowerCase()||!Array.isArray(result.apps))throw failure('SERVICE_UNAVAILABLE',503);
    return result;
  };
  handlers['platform.company.setAccountPassword']=async({actor,body})=>{
    const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
    if(typeof body.workspaceId!=='string'||!uuid.test(body.workspaceId)||typeof body.accountId!=='string'||
      !uuid.test(body.accountId)||body.confirmed!==true)throw failure('INVALID_REQUEST',422);
    if(typeof body.newPassword!=='string'||Array.from(body.newPassword).length<12||Array.from(body.newPassword).length>128)
      throw failure('INVALID_PASSWORD',422);
    if(typeof accountPasswordReset!=='function'||typeof completePasswordReset!=='function'||typeof auth?.updatePassword!=='function')throw failure('SERVICE_UNAVAILABLE',503);
    const workspaceId=body.workspaceId.toLowerCase(),accountId=body.accountId.toLowerCase();
    // SQL repeats founder/session checks, binds the tenant and revokes only this target.
    // The password stays solely in memory until sent to the Auth admin endpoint.
    const target=await accountPasswordReset(actor,workspaceId,accountId);
    return updatePasswordWithReceipt({actor,target,workspaceId,accountId,
      update:()=>auth.updatePassword(accountId,body.newPassword),complete:completePasswordReset});
  };
  handlers['platform.company.ownerAlerts']=async({actor,body})=>{
    const offset=body.offset??0;
    if(!Number.isSafeInteger(offset)||offset<0||offset>2147483647)throw failure('INVALID_REQUEST',422);
    return ownerApprovalAlerts(actor,offset);
  };
  const observationFields=['formFactor','platformName','browserName','userAgent','screenWidth','screenHeight',
    'model','platformVersion','browserVersion','viewportWidth','viewportHeight','pixelRatio','launchMode'];
  handlers['device.observe']=async({actor,body})=>deviceObservations(actor,'report',
    Object.fromEntries(observationFields.filter(field=>Object.hasOwn(body,field)).map(field=>[field,body[field]])));
  handlers['platform.company.inspect']=async({actor,body})=>{
    if(typeof body.workspaceId!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.workspaceId)||
      !['summary','accounts','companies','products','invoices','payments','settings','audit','gallery-orders','gallery-listings','files','storage','calls','devices','usage'].includes(body.section)||
      !Number.isSafeInteger(body.offset)||body.offset<0||body.offset>(body.section==='storage'?2147483600:10000))throw failure('INVALID_REQUEST',422);
    // Founder identity and company scope are reverified by the service-only PostgreSQL RPC.
    if(body.section!=='devices')return inspectCompany(actor,body.workspaceId,body.section,body.offset);
    const query={workspaceId:body.workspaceId,offset:body.offset};
    if(Object.hasOwn(body,'reference')){
      if(typeof body.reference!=='string'||!/^[0-9a-f]{32}$/.test(body.reference))throw failure('INVALID_REQUEST',422);
      query.reference=body.reference;
    }
    return deviceObservations(actor,'list',query);
  };
  handlers['platform.company.subscriptionSummaries']=async({actor,body})=>{
    const ids=body.workspaceIds;
    if(!Array.isArray(ids)||ids.length>50||ids.some(id=>typeof id!=='string'||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)))throw failure('INVALID_REQUEST',422);
    return subscriptionSummaries(actor,ids);
  };
  for(const action of ['company.list','company.rename','company.audit','company.status','company.create','company.deletePreview','company.deleteEmpty','limits.get','limits.set','plans.list','plans.save']){
    handlers['platform.'+action]=async({actor,body})=>{
      let data={...body};
      delete data.action;
      if(['company.deletePreview','company.deleteEmpty'].includes(action)){
        const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
        if(typeof body.workspaceId!=='string'||!uuid.test(body.workspaceId))throw failure('INVALID_REQUEST',422);
        if(action==='company.deleteEmpty' && (body.confirmed!==true||typeof body.confirmName!=='string'||body.confirmName.length>100||
          (body.confirmWord1!=='حذف'||(body.acceptsLinkedData===true&&body.confirmWord2!=='حذف'))||
          !Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0))throw failure('CONFIRMATION_REQUIRED',422);
        data={workspaceId:body.workspaceId,...(action==='company.deleteEmpty'?{confirmed:true,confirmName:body.confirmName,expectedRevision:body.expectedRevision,confirmWord1:body.confirmWord1,confirmWord2:body.confirmWord2,acceptsLinkedData:body.acceptsLinkedData===true}:{})};
      }
      if(action==='company.create'){
        if(typeof body.setupToken!=='string'||!/^[a-f0-9]{64}$/.test(body.setupToken))throw failure('INVALID_REQUEST',422);
        const choice=body.subscription;
        if(choice!==undefined&&(!choice||!['paid','trial'].includes(choice.mode)||typeof choice.planId!=='string'||
          !Number.isSafeInteger(choice.planVersion)||choice.planVersion<1||!Number.isSafeInteger(choice.durationDays)||
          choice.durationDays<1||choice.durationDays>36500))throw failure('INVALID_LIMITS',422);
        data={...(choice===undefined?{}:{subscription:{mode:choice.mode,planId:choice.planId,planVersion:choice.planVersion,durationDays:choice.durationDays}}),name:body.name,claimHash:await sha256(body.setupToken),expiresAt:new Date(Date.now()+3600000).toISOString()};
      }
      if(action==='company.deleteEmpty'){
        const deadline=Date.now()+25000;
        let result=await platformRpc(actor,action,data);
        while(result?.deleted===false){
          const batch=result.pendingStorage;
          if(result.workspaceId!==data.workspaceId||!Array.isArray(batch)||!batch.length||batch.length>20||
             batch.some(item=>item?.bucket!=='mark-robot-private'||!storage.ownsWorkspaceObject(data.workspaceId,item.path)))
            throw failure('INVALID_STORAGE_PATH',422);
          await storage.removeWorkspaceObjects(data.workspaceId,batch.map(item=>item.path));
          if(Date.now()>=deadline)return {workspaceId:data.workspaceId,deleted:false,cleanupPending:true};
          result=await platformRpc(actor,action,data);
        }
        if(result?.deleted!==true||result.workspaceId!==data.workspaceId)throw failure('SERVICE_UNAVAILABLE',503);
        return result;
      }
      return platformRpc(actor,action,data);
    };
  }
  for(const scope of ['accounts','company'])for(const name of ['devices','deviceStatus','releaseDevice']){
    const action=scope+'.'+name;
    handlers[(scope==='company'?'platform.':'')+action]=async({actor,body})=>manageDevices(actor,action,{
      workspaceId:body.workspaceId,accountId:body.accountId,offset:body.offset,expectedBoundAt:body.expectedBoundAt,confirmed:body.confirmed,blocked:body.blocked
    });
  }
  return handlers;
}
