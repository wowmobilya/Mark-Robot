import '../label-translation-core.js';
import {failure} from '../core.mjs';
import {digest} from '../push-security.mjs';
import {uuid} from './files.mjs';

const configKeys=['domain','customDomainName','onlineEnabled','glossary','protectedTerms'];
const statuses={AI_IN_PROGRESS:409,AI_RECEIPT_EXPIRED:410,AI_PROVIDER_TIMEOUT:504,AI_PROVIDER_OUTPUT:502,AI_PROVIDER_UNAVAILABLE:503,AI_PROVIDER_REFUSAL:422,AI_RESULT_UNAVAILABLE:503};
const limits={maxLabelLength:80,maxGlossaryEntries:32,maxProtectedTerms:32,accountPerDay:10,workspacePerDay:20};
const own=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k);
const plain=obj=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj);
const exact=(obj,names)=>plain(obj)&&Object.keys(obj).length===names.length&&names.every(key=>own(obj,key));
const revision=value=>Number.isSafeInteger(value)&&value>=0;
const invalid=()=>failure('INVALID_REQUEST',422);
const badProvider=()=>failure('AI_PROVIDER_OUTPUT',502);
const providerErrors=new Set(['AI_PROVIDER_TIMEOUT','AI_PROVIDER_OUTPUT','AI_PROVIDER_UNAVAILABLE','AI_PROVIDER_REFUSAL','AI_RESULT_UNAVAILABLE']);
const sensitive=/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069<>@]|(?:https?:\/\/|www\.|data:|bearer\s|api[_ -]?key\s*[:=]|token\s*[:=]|(?:sk|ghp|sb_secret)[-_])|\p{Nd}{5}|\p{Nd}+[.,]\p{Nd}+\s*[,;،]\s*[-+]?\p{Nd}+[.,]\p{Nd}+|\p{Sc}\s*\p{Nd}|\p{Nd}\s*\p{Sc}/iu;
function safeLabel(core,value){
  return typeof value==='string'&&value.length>0&&value.length<=80&&value.trim()===value&&
    core.isSafeLabel(value)&&/\p{L}/u.test(value)&&!sensitive.test(value);
}

export function createLabelActions({labelRpc,provider,core=globalThis.WFLabelTranslationCore}){
  async function rpc(actor,platform,operation,data,workspaceId){
    try{return await labelRpc(actor,(platform?'platform.':'')+operation,platform?{...data,workspaceId}:data);}
    catch(error){if(own(statuses,error.code))throw failure(error.code,statuses[error.code]);throw error;}
  }
  function publicStatus(packet){
    if(!plain(packet)||!revision(packet.revision)||!core.validateSettings(packet.config))throw failure('INVALID_RESPONSE',503);
    return {revision:packet.revision,...packet.config,providerConfigured:provider?.configured===true,limits};
  }
  function applyAnswer(base,raw,targets){
    if(!exact(raw,targets))throw badProvider();
    const labels={...base.labels},origins={...base.origins},unresolved=[];
    for(const target of targets){
      const value=raw[target];
      if(value===null){unresolved.push(target);continue;}
      if(!safeLabel(core,value)||/\p{N}/u.test(value))throw badProvider();
      labels[target]=value;origins[target]='provider';
    }
    return {...base,labels,origins,unresolved};
  }

  async function action({body,actor},platform,method){
    const expected=method==='configure'?['expectedRevision',...configKeys]:method==='suggest'?['requestId','revision','field','sourceLanguage','text','targets']:[];
    if(!exact(body,['action',...(platform?['workspaceId']:[]),...expected]))throw invalid();
    const workspaceId=platform?uuid(body.workspaceId):undefined;
    const call=(operation,data={})=>rpc(actor,platform,operation,data,workspaceId);
    if(method==='status')return publicStatus(await call('status'));
    if(method==='configure'){
      const config=Object.fromEntries(configKeys.map(key=>[key,body[key]]));
      if(!revision(body.expectedRevision)||!core.validateSettings(config))throw invalid();
      return publicStatus(await call('configure',{revision:body.expectedRevision,config}));
    }
    const {sourceLanguage,text,targets,field}=body,requestId=uuid(body.requestId),rev=body.revision;
    if(field!=='categoryName'||!revision(rev)||!core.LANGUAGES.includes(sourceLanguage)||!safeLabel(core,text)||
       !Array.isArray(targets)||!targets.length||targets.length>4||new Set(targets).size!==targets.length||
       targets.some(key=>key===sourceLanguage||!core.LANGUAGES.includes(key)))throw invalid();
    const snapshot=await call('status');
    const settings=publicStatus(snapshot);
    if(settings.revision!==rev)throw failure('CONFLICT',409);
    const ordered=[...targets].sort();
    const local=core.resolve({settings:snapshot.config,sourceLanguage,text,targets:ordered});
    const result={requestId,revision:rev,labels:local.labels,origins:local.origins,unresolved:local.unresolved};
    const charge=Boolean(local.unresolved.length&&settings.providerConfigured&&settings.onlineEnabled&&
      core.canSendOnline({settings:snapshot.config,sourceLanguage,text,targets:local.unresolved}));
    // The hash is scoped to tenant and actor. SQL never receives the source label or translated plaintext.
    const tenant=uuid(snapshot.workspaceId);
    const requestHash=await digest(JSON.stringify([tenant,actor.userId,field,rev,sourceLanguage,text,targets]));
    const args={requestId,requestHash,revision:rev};
    const reserved=await call('reserve',{...args,charge});
    if(reserved.state==='local')return result;
    const binding=JSON.stringify(['category-label-v1',tenant,actor.userId,actor.sessionId,platform,requestId,rev,requestHash]);
    if(reserved.state==='reserved'){
      if(!charge)throw failure('INVALID_RESPONSE',503);
      const lease=uuid(reserved.lease);
      let sealed;
      try{
        const {answer}=await provider.translateLabel({domain:settings.domain,sourceLanguage,text,targets:local.unresolved});
        applyAnswer(result,answer,local.unresolved);
        sealed=await provider.seal(answer,binding);
      }catch(error){
        const code=providerErrors.has(error?.code)?error.code:'AI_PROVIDER_UNAVAILABLE';
        await call('settle',{...args,lease,errorCode:code});
        throw failure(code,statuses[code]);
      }
      await call('settle',{...args,lease,sealed});
    }else if(reserved.state==='failed'&&providerErrors.has(reserved.errorCode)){
      throw failure(reserved.errorCode,statuses[reserved.errorCode]);
    }else if(reserved.state!=='cached')throw failure('INVALID_RESPONSE',503);
    // Recheck membership, founder access, session, tenant and revision immediately before delivery.
    const released=await call('release',args);
    if(released.state!=='cached')throw failure('AI_RESULT_UNAVAILABLE',503);
    return applyAnswer(result,await provider.open(released.sealed,binding),local.unresolved);
  }
  const actions={};
  for(const platform of [false,true])for(const method of ['status','configure','suggest']){
    actions[(platform?'platform.':'')+'labels.'+method]=context=>action(context,platform,method);
  }
  return actions;
}
