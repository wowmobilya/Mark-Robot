// One UTC account total. The call type is a fixed public label, never a user,
// tenant, room or participant identifier. Video includes its accompanying audio.
export const callTag=kind=>kind==='audio'?'wow_audio':kind==='video'?'wow_video':undefined;

const group='callsTurnUsageAdaptiveGroups';
const row=kind=>(kind?kind+':':'')+group+'(limit:1,filter:{date_geq:$from,date_leq:$through'+
  (kind?',customIdentifier:"'+callTag(kind)+'"':'')+'}) { sum { egressBytes } }';
const body=(variables,split)=>JSON.stringify({variables,query:
  'query TurnUsage($account: string!, $from: Date, $through: Date) { viewer { accounts(filter:{accountTag:$account}) { '+
  [row(),...(split?[row('audio'),row('video')]:[])].join(' ')+' } } }'});
function counter(rows){
  const bytes=Array.isArray(rows)&&rows.length===1?rows[0]?.sum?.egressBytes:null;
  return Number.isSafeInteger(bytes)&&bytes>=0?bytes:null;
}
const missing={state:'unavailable',bytes:null,audioBytes:null,videoBytes:null};
function parse(reply,split){
  const {errors,data}=reply?.data??{};
  if(reply?.state==='denied')return {...missing,state:'denied'};
  if(reply?.state!=='current'||(errors!=null&&(!Array.isArray(errors)||errors.length)))return missing;
  const accounts=data?.viewer?.accounts;
  if(!Array.isArray(accounts)||accounts.length!==1)return missing;
  const [account]=accounts,rows=account?.[group],bytes=counter(rows);
  const a=split?counter(account?.audio):null,v=split?counter(account?.video):null;
  if(Array.isArray(rows)&&!rows.length&&a===null&&v===null)return {...missing,state:'no_samples'};
  if(bytes===null)return missing;
  // Do not manufacture a residual or present contradictory sampled counters.
  if((a??0)+(v??0)>bytes)return {...missing,state:'ok',bytes};
  return {state:'ok',bytes,audioBytes:a,videoBytes:v};
}
export async function readTurn(request,variables){
  try{
    const first=await request(body(variables,true));
    const errors=first?.data?.errors;
    if(first?.state==='current'&&Array.isArray(errors)&&errors.length){
      if(errors.some(e=>/forbidden|not authori[sz]ed|permission denied|access denied|authentication/i.test(e?.message)))
        return {...missing,state:'denied'};
      // Older schemas may support only the total. No retry on denial or outage.
      if(errors.every(e=>typeof e?.message==='string'&&/customIdentifier/i.test(e.message)&&
          /unknown|invalid filter|not (?:defined|found|supported)|does not exist/i.test(e.message))){
        return parse(await request(body(variables,false),true),false);
      }
    }
    return parse(first,true);
  }catch{return missing;}
}
