/* Per-dialog transaction boundary. A proposal is an opaque, single-use object.
   A re-read must produce the identical scoped diff before dispatch. */
(()=>{
  'use strict';
  const uuid=v=>typeof v==='string'&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(v);
  const safe=(v,n)=>typeof v==='string'&&v.trim()===v&&v.length>0&&Array.from(v).length<=n&&
    !/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/u.test(v);
  const normalized=v=>v.normalize('NFKC').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/\s+/g,' ').trim();
  const status=e=>e?.index===4||e?.index===3||['AUTH_REQUIRED','ACCESS_DENIED'].includes(e?.code)?'accessError':
    ['CONFLICT','INVALID_CONFIRMATION','IDEMPOTENCY_MISMATCH'].includes(e?.code)?'conflict':'uncertain';
  function create({access,data,language,active}){
    const {request}=access,api=window.WFMarkCommands,t=api.label(language);
    let pending=null,busy=false,generation=0;
    const stop=()=>{generation++;pending=null;};
    const issue=(problem,detail)=>({problem,detail});
    const alive=()=>active()&&!document.hidden&&navigator.onLine!==false;
    async function cases(company,get){
      if(!uuid(company?.id))return [];
      const r=await get('support.list',{});
      if(!Array.isArray(r.cases)||r.cases.length>30)return [];
      return r.cases.filter(c=>c?.workspaceId===company.id&&c.companyName===company.name&&uuid(c.id)&&
        safe(c.authorName,160)&&typeof c.text==='string'&&c.text.length<=500&&Number.isFinite(Date.parse(c.updatedAt)))
        .map(({id,authorName,text,updatedAt})=>({id,authorName,text,updatedAt}));
    }
    // Only the founder's dashboard knows the private setup code, never the model.
    async function prepare(cmd,c,guard){
      const {kind,value,requestId}=cmd,scope=api.scope(kind),workspaceId=c?.id;
      if(!scope||scope==='company'!==Boolean(c)||c&&(!uuid(workspaceId)||!safe(c.name,100)))return issue('invalid');
      const get=async(key,params)=>{
        if(!guard())throw Error();
        const r=await request(key,params,guard);
        if(!guard()||r?.ok!==true)throw Error();
        return r;
      };
      if(access.blocked?.(kind,c?.id))return issue('pending');
      if(['suspend','resume','rename','revoke','subscribe','extend','limit'].includes(kind)){
        return window.WFMarkCompanies.create({language,t,request:(k,p,check)=>check?request(k,p,check):get(k,p)}).prepare(cmd,c);
      }
      let revision;
      if(c){
        const r=await get('company.inspect',{workspaceId,section:'summary',offset:0});
        const target=r.workspace;
        if(!r.readOnly||target?.id!==workspaceId||target.name!==c.name||c.status!=='active'||target.status!==c.status||
            !Number.isSafeInteger(target.controlRevision)||!Number.isFinite(Date.parse(r.capturedAt))||
            Math.abs(Date.now()-Date.parse(r.capturedAt))>120000)return issue('conflict');
        revision=target.controlRevision;
      }
      const ready=(fields,stamp,execute)=>({fields,stamp:JSON.stringify([workspaceId,revision,kind,stamp]),execute});
      if(kind==='announce'){
        if(!safe(cmd.title,120)||cmd.title.includes('\n')||!safe(value,2500)||!uuid(requestId))return issue('invalid');
        const draft={workspaceId,requestId,title:cmd.title,text:value,category:'general',push:false};
        const {recipients,confirmation}=await get('announcement.preview',draft);
        if(!Number.isSafeInteger(recipients)||recipients<=0||!/^[\da-f]{64}$/.test(confirmation))return issue('unavailable');
        return ready([[cmd.title,'—',value],[t('recipients'),'—',String(recipients)]],[draft,confirmation],async check=>{
          const r=await request('announcement.send',{...draft,confirmation},check);
          return r?.ok===true&&uuid(r.id)&&r.recipients===recipients&&r.pushJobs===0?'saved':'uncertain';
        });
      }
      if(kind==='reply'){
        if(!uuid(cmd.caseId)||!safe(value,3000)||!uuid(requestId))return issue('invalid');
        const rows=(await cases(c,get)).filter(r=>r.id===cmd.caseId);
        if(rows.length!==1||cmd.caseStamp!==JSON.stringify(rows[0]))return issue('conflict');
        const {id,authorName,text}=rows[0];
        return ready([[authorName+' · '+id,text,value]],[rows[0],value,requestId],async check=>{
          const r=await request('support.reply',{caseId:id,requestId,text:value},check);
          return r?.ok===true&&r.caseId===id?'saved':'uncertain';
        });
      }
      if(kind==='create'){
        if(!safe(value,100)||/[<>\n]/u.test(value)||typeof access.create!=='function')return issue('invalid');
        const all=await directory(guard);
        if(!all||all.some(item=>normalized(item.name)===normalized(value)))return issue('duplicate');
        return ready([[t(kind),'—',value]],value,check=>access.create(value,check));
      }
      if(kind==='theme'||kind==='audio'){
        const theme=kind==='theme',pref=theme?window.WFPlatformPreferences:window.WFPlatformAudio;
        const read=()=>theme?pref.getAppearance().mode:String(pref.isEnabled());
        const current=read(),allowed=theme?['light','dark','system']:['true','false'];
        if(!allowed.includes(value)||!allowed.includes(current))return issue('invalid');
        if(current===value)return issue('unchanged');
        const show=s=>t(theme?s:s==='true'?'on':'off');
        return ready([[t(kind),show(current),show(value)]],[current,value],async check=>{
          if(!check()||read()!==current)return 'conflict';
          if(theme)pref.setTheme(value);else pref.setEnabled(value==='true');
          return read()===value?'saved':'uncertain';
        });
      }
      const result=await window.WFMarkServices.create({language,t,request:(k,p,check)=>check?request(k,p,check):get(k,p)}).prepare(cmd,c);
      return result?.problem?result:{...result,stamp:JSON.stringify([revision,result.stamp])};
    }
    async function directory(valid){
      let offset=0,total=null;
      const all=new Map();
      for(let page=0;page<4;page++){
        if(!valid())return null;
        const r=await data.list(offset);
        if(!valid()||total!==null&&total!==r.total)return null;
        total=r.total;
        for(const c of r.companies)all.set(c.id,c);
        offset=r.nextOffset;
        if(offset===null)return total===all.size?[...all.values()]:null;
      }
      return null;
    }
    async function review(command,company){
      if(busy||!alive())return issue('unavailable');
      stop();
      const key=generation,guard=()=>alive()&&key===generation;
      const c=company?Object.freeze({id:company.id,status:company.status,name:company.name}):null;
      const {kind,value,unit,field,title,caseId,caseStamp}=command;
      const cmd=Object.freeze({kind,value,unit,field,title,caseId,caseStamp,at:Date.now(),requestId:crypto.randomUUID()});
      try{
        const planned=await prepare(cmd,c,guard);
        if(!guard())return issue('expiredReview');
        if(planned.problem)return planned;
        if(!planned.fields?.length||typeof planned.stamp!=='string'||typeof planned.execute!=='function')return issue('unavailable');
        const fields=Object.freeze(planned.fields.map(row=>Object.freeze([...row])));
        const pricing=planned.pricing===true;
        if((kind==='relayOn')!==pricing)return issue('unavailable');
        const ticket=Object.freeze({kind,fields,pricing,when:Date.now()});
        pending={ticket,cmd,c,stamp:planned.stamp};
        return ticket;
      }catch(e){return issue(status(e)==='uncertain'?'unavailable':status(e));}
    }
    async function approve(ticket,consent=false){
      if(busy||!ticket||pending?.ticket!==ticket||ticket.pricing&&!consent)return 'expiredReview';
      const {cmd,c,stamp}=pending,key=generation;
      pending=null;busy=true;
      const valid=()=>alive()&&generation===key&&Date.now()>=ticket.when&&Date.now()-ticket.when<60000&&
        !access.blocked?.(cmd.kind,c?.id);
      let dispatched=false;
      try{
        if(!valid())return 'expiredReview';
        const current=await prepare(cmd,c,valid);
        if(!valid())return 'expiredReview';
        if(current.problem==='accessError')return 'accessError';
        if(current.problem||current.stamp!==stamp||Boolean(current.pricing)!==ticket.pricing||
            JSON.stringify(current.fields)!==JSON.stringify(ticket.fields))return 'conflict';
        dispatched=true;
        const result=await current.execute(valid,consent);
        return ['saved','uncertain','conflict','accessError','verifiedAfter'].includes(result)?result:'uncertain';
      }catch(e){return !dispatched&&status(e)==='uncertain'?'unavailable':status(e);}
      finally{busy=false;}
    }
    return Object.freeze({review,approve,stop,busy:()=>busy,directory,
      cases:(c,guard)=>cases(c,async(k,p)=>{if(!guard())throw Error();const r=await request(k,p,guard);if(!guard()||r.ok!==true)throw Error();return r;})});
  }
  window.WFMarkExecutor=Object.freeze({create});
})();
