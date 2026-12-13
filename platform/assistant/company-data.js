/* Ask Mark only reads the founder endpoints. No query text, member records or
   credentials enter the adapter, and no result is kept after the read settles. */
(()=>{
  'use strict';
  const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const isId=v=>typeof v==='string'&&uuid.test(v);
  const count=v=>Number.isSafeInteger(v)&&v>=0;
  const name=v=>typeof v==='string'&&v.trim()&&v.length<=200&&Array.from(v).length<=100;
  const date=v=>typeof v==='string'&&v.length<=40&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
  function check(ok,code='INVALID_RESPONSE'){
    if(!ok)throw Object.assign(new Error(code),{code});
  }
  function fresh(value){
    check(date(value));
    const age=Date.now()-Date.parse(value);
    check(age>=-60000&&age<=120000,'STALE_READING');
    return value;
  }
  function company(row,accounts){
    check(isId(row?.id)&&name(row.name)&&['active','suspended'].includes(row.status)&&count(accounts));
    return {id:row.id,name:row.name,status:row.status,accounts};
  }
  function summaryFor(response,id){
    check(response?.workspace?.id===id,'SCOPE_MISMATCH');
    check(response.readOnly===true&&(!Object.hasOwn(response,'section')||response.section==='summary'));
    const s=response.summary;
    const row=company(response.workspace,s?.accounts);
    const summary={};
    for(const field of ['registeredDevices','unclosedSessions','galleryOrders','files']){
      check(s[field]==null||count(s[field]));
      summary[field]=s[field]??null;
    }
    check(s.lastRecordUpdate==null||date(s.lastRecordUpdate));
    summary.lastRecordUpdate=s.lastRecordUpdate??null;
    return {company:row,summary,checkedAt:fresh(response.capturedAt)};
  }
  function subscriptionFor(response,id){
    const rows=response?.subscriptions;
    check(Array.isArray(rows)&&rows.length===1&&rows[0]?.workspaceId===id,'SCOPE_MISMATCH');
    const s=rows[0];
    check(typeof s.hasSubscription==='boolean'&&(s.planName==null||name(s.planName))&&
      (s.expiresAt==null||date(s.expiresAt))&&(s.subscriptionType==null||['trial','paid'].includes(s.subscriptionType)));
    return {workspaceId:id,hasSubscription:s.hasSubscription,planName:s.hasSubscription?s.planName??null:null,
      expiresAt:s.hasSubscription?s.expiresAt??null:null,subscriptionType:s.hasSubscription?s.subscriptionType??null:null,
      checkedAt:fresh(response.checkedAt)};
  }
  function create({request,live,validateApps}){
    const pending=new Map();
    const guard=()=>check(live(),'SESSION_CLOSED');
    // Do not share an apps-only recheck with an earlier multi-source read. It
    // might precede the user's approval or the write being reconciled.
    function once(key,run){
      guard();
      if(!pending.has(key)){
        const job=run().finally(()=>pending.delete(key));
        pending.set(key,job);
      }
      return pending.get(key);
    }
    async function get(action,params){
      guard();
      const response=await request(action,params);
      guard();
      check(response?.ok===true);
      return response;
    }
    async function list(offset=0){
      check(count(offset)&&offset<=2147483647,'INVALID_OFFSET');
      return once('list:'+offset,async()=>{
        const result=await get('company.list',{offset});
        const {total,companies}=result;
        check(count(total)&&Array.isArray(companies)&&companies.length<=50&&
          (!companies.length?offset>=total:offset+companies.length<=total));
        const rows=companies.map(row=>company(row,row?.accounts));
        check(new Set(rows.map(row=>row.id.toLowerCase())).size===rows.length);
        const end=offset+rows.length;
        return {companies:rows,total,offset,nextOffset:end<total?end:null};
      });
    }
    async function apps(workspaceId){
      check(isId(workspaceId),'INVALID_WORKSPACE');
      check(typeof validateApps==='function','MISSING_VALIDATOR');
      const result=await get('company.apps.get',{workspaceId});
      check(result.workspaceId===workspaceId,'SCOPE_MISMATCH');
      check(Array.isArray(result.apps)&&result.apps.length<=512&&result.apps.every(a=>Array.isArray(a?.history)&&a.history.length<=5));
      fresh(result.checkedAt);
      const validated=validateApps(result,workspaceId);
      check(validated?.workspaceId===workspaceId,'SCOPE_MISMATCH');
      return validated;
    }
    // The limits endpoint returns aggregate use only, without a sample time.
    // receivedAt is a local receipt, never a timestamp attributed to the server.
    async function limits(workspaceId){
      check(isId(workspaceId),'INVALID_WORKSPACE');
      const r=await get('limits.get',{workspaceId});
      check(r.workspaceId===workspaceId,'SCOPE_MISMATCH');
      check((r.planId==null||isId(r.planId))&&(r.expiresAt==null||date(r.expiresAt))&&
        (r.version==null||count(r.version))&&(r.plan?.id==null||r.plan.id===r.planId));
      const result={workspaceId,receivedAt:new Date().toISOString(),planId:r.planId??null,
        version:r.version??null,expiresAt:r.expiresAt??null};
      for(const key of ['usedUsers','usedDevices','usedBytes','effectiveDeviceLimit','effectiveStorageBytes',
        'effectiveVoiceMinutes','effectiveVideoMinutes','usedVoiceMinutes','usedVideoMinutes']){
        const n=r[key],decimal=key==='usedVoiceMinutes'||key==='usedVideoMinutes';
        check(n==null||count(n)||decimal&&Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER);
        result[key]=n??null;
      }
      return result;
    }
    // A transient optional-source outage may degrade one indicator. Never
    // convert a scope mismatch, denial or revoked session into a partial result.
    function optional(error){
      if(error?.sessionsRevoked||[-1,3,4].includes(error?.index)||[401,403].includes(error?.status)||
        ['HTTP 401','HTTP 403'].includes(error?.publicCode)||['ACCESS_DENIED','AUTH_REQUIRED'].includes(error?.code))throw error;
      if(error?.index===1||error?.index===2||error?.name==='AbortError'||error?.name==='TypeError'||
        ['SERVICE_UNAVAILABLE','RATE_LIMITED','STALE_READING'].includes(error?.code))return null;
      throw error;
    }
    async function read(workspaceId,{recheck=false}={}){
      check(isId(workspaceId),'INVALID_WORKSPACE');
      // Approval must not join a snapshot started before the review.
      return once(recheck?Symbol():('read:'+workspaceId),async()=>{
        const [profile,access,subscription]=await Promise.all([
          get('company.inspect',{workspaceId,section:'summary',offset:0}).then(r=>summaryFor(r,workspaceId)),
          apps(workspaceId).catch(optional),
          get('company.subscriptionSummaries',{workspaceIds:[workspaceId]}).then(r=>subscriptionFor(r,workspaceId)).catch(optional)
        ]);
        guard();
        check(!access||profile.company.status===access.status,'STATE_CHANGED');
        return {...profile,apps:access,subscription,partial:!subscription||!access};
      });
    }
    return Object.freeze({list,read,apps,limits});
  }
  window.WFMarkCompanyData=Object.freeze({create});
})();
