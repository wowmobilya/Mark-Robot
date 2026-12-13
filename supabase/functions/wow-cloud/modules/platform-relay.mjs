import {failure} from '../core.mjs';

const billingUrl='https://dash.cloudflare.com/?to=/:account/billing';
const query=`query TurnUsage($account: string!, $from: Date, $through: Date) {
  viewer { accounts(filter:{accountTag:$account}) {
    callsTurnUsageAdaptiveGroups(limit:1,filter:{date_geq:$from,date_leq:$through}) { sum { egressBytes } }
  } }
}`;

const counters=['activeAudio','activeVideo','ringing','audio24h','video24h','missed24h'];
function callTotals(data){
  if(typeof data?.capturedAt!=='string'||!Number.isFinite(Date.parse(data.capturedAt))||
    !counters.every(key=>Number.isSafeInteger(data[key])&&data[key]>=0))return null;
  // Allow-list fields even when a newer RPC revision is already deployed.
  return {capturedAt:new Date(data.capturedAt).toISOString(),...Object.fromEntries(counters.map(key=>[key,data[key]]))};
}

export function createRelayActions({platformRelay,platformCallMetrics,managed,coturn=false,accountId,analyticsToken,fetchImpl=fetch,now=()=>new Date()}){
  const canMeasure=!coturn&&Boolean(accountId&&/^[a-f0-9]{32}$/i.test(accountId)&&analyticsToken);
  let cached=null,pending=null;
  async function readUsage(from,through,time){
    try{
      const result=await fetchImpl('https://api.cloudflare.com/client/v4/graphql',{method:'POST',
        redirect:'error',signal:AbortSignal.timeout(4000),headers:{Authorization:'Bearer '+analyticsToken,'Content-Type':'application/json'},
        body:JSON.stringify({query,variables:{account:accountId,from,through}})});
      if(!result.ok)return null;
      const response=await result.json();
      if(response.errors?.length)return null;
      const accounts=response.data?.viewer?.accounts;
      if(!Array.isArray(accounts)||accounts.length!==1)return null;
      const groups=accounts[0]?.callsTurnUsageAdaptiveGroups;
      if(!Array.isArray(groups)||groups.length!==1)return null;
      const bytes=groups[0]?.sum?.egressBytes;
      if(!Number.isSafeInteger(bytes)||bytes<0)return null;
      cached={from,through,time,bytes};
      return cached;
    }catch{return null;}
  }
  function usage(from,through,time){
    if(!canMeasure)return null;
    if(cached?.from===from&&cached.through===through&&time>=cached.time&&time-cached.time<60000)return cached;
    if(pending?.through===through)return pending.promise;
    const promise=readUsage(from,through,time).finally(()=>{if(pending?.promise===promise)pending=null;});
    pending={through,promise};
    return promise;
  }
  async function status(actor,requested=null,accept=false){
    // The snapshot RPC verifies the founder itself, including for cached usage.
    // Never replay a settings mutation if a separate metrics read fails.
    let enabled=requested===null?null:await platformRelay(actor,requested,accept);
    let calls=null;
    if(platformCallMetrics){
      try{
        const snapshot=await platformCallMetrics(actor);
        if(typeof snapshot?.enabled==='boolean'){
          enabled=snapshot.enabled;
          calls=callTotals(snapshot.calls);
        }
      }catch(error){
        if(error?.status!==503)throw error;
      }
    }
    if(requested===null&&enabled===null)enabled=await platformRelay(actor,null,false);
    if(typeof enabled!=='boolean')throw failure('SERVICE_UNAVAILABLE',503);
    const active=enabled&&managed===true&&!coturn;
    const date=now(),usageThrough=date.toISOString().slice(0,10),usageFrom=usageThrough.slice(0,8)+'01';
    const reading=await usage(usageFrom,usageThrough,date.getTime());
    // The Cloudflare free allowance is shared with other Realtime services.
    // TURN-only usage cannot establish the actual remaining allowance.
    return {enabled,configured:managed===true,active,provider:coturn?'coturn':active?'cloudflare':null,calls,
      includedGb:coturn?null:1000,overageUsdPerGb:coturn?null:0.05,remainingGb:null,usageScope:'turn_only',
      usageStatus:reading?'ok':canMeasure?'unavailable':'unconfigured',usageCheckedAt:reading?new Date(reading.time).toISOString():null,
      turnEgressBytes:reading?.bytes??null,usageFrom,usageThrough,billingUrl};
  }
  return {
    'platform.relay.get':({actor})=>status(actor),
    'platform.relay.set':async({actor,body})=>{
      if(typeof body.enabled!=='boolean'||(body.enabled&&body.acceptPricing!==true))throw failure('INVALID_REQUEST',422);
      if(body.enabled&&(!managed||coturn)){await platformRelay(actor,null,false);throw failure('SERVER_CONFIGURATION',503);}
      return status(actor,body.enabled,body.acceptPricing===true);
    }
  };
}
