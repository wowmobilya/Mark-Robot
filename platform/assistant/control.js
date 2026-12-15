/* No text, DOM values or records choose a write path. Only a one-use review can do so. */
(()=>{
  'use strict';
  const equal=(a,b)=>a?.enabled===b.enabled&&a.blockedRoles.length===b.blockedRoles.length&&
    a.blockedRoles.every(r=>b.blockedRoles.includes(r));
  function create({request,live,data,hasDraft,changed,apps}){
    const {roles,validated}=apps;
    const at=(snapshot,id)=>snapshot?.apps?.apps.find(r=>r.appId===id);
    let pending=null,busy=false;
    const cancel=()=>{pending=null;};
    const valid=(review)=>pending===review&&live()&&navigator.onLine!==false&&
      Date.now()>=review.when&&Date.now()-review.when<60000&&!hasDraft(review.id,review.appId);
    function plan(snapshot,appId,command,role){
      cancel();
      const row=at(snapshot,appId),id=snapshot?.company?.id;
      if(busy||!live()||!row||snapshot.apps.workspaceId!==id||snapshot.apps.status!==snapshot.company.status||
        !['enable','disable','allow','block'].includes(command))return {problem:'unavailable'};
      if(hasDraft(id,appId))return {problem:'pending'};
      if(snapshot.company.status!=='active')return {problem:'paused'};
      if(appId==='management'&&(command==='allow'||command==='block')&&role!=='owner')return {problem:'unavailable'};
      const firstUse=!row.enabled&&row.revision===0&&!row.blockedRoles.length;
      if(firstUse&&(command!=='allow'||!roles.includes(role)))return {problem:'firstUse'};
      const before={enabled:row.enabled,blockedRoles:[...row.blockedRoles]};
      const after={enabled:row.enabled,blockedRoles:[...row.blockedRoles]};
      if(command==='enable'||command==='disable'){
        if(role!=null)return {problem:'unavailable'};
        after.enabled=command==='enable';
      }else{
        if(!roles.includes(role))return {problem:'unavailable'};
        if(firstUse){
          // Grant only the explicitly selected role on first enrollment.
          after.enabled=true;after.blockedRoles=roles.filter(r=>r!==role);
        }else{
          if(!row.enabled)return {problem:'off'};
          after.blockedRoles=roles.filter(r=>r===role?command==='block':row.blockedRoles.includes(r));
        }
      }
      if(appId==='management'){
        if(command==='block')return {problem:'pick'};
        after.blockedRoles=after.enabled?roles.filter(r=>r!=='owner'):[];
      }
      if(equal(after,before))return {problem:'unchanged'};
      if(after.enabled&&after.blockedRoles.length===roles.length)return {problem:'pick'};
      const access=(r,s)=>s.enabled&&!s.blockedRoles.includes(r);
      const impact=roles.filter(r=>access(r,before)!==access(r,after));
      const counts=impact.map(r=>snapshot.apps.roles[r]??0);
      for(const item of [before,after]){Object.freeze(item.blockedRoles);Object.freeze(item);}
      pending=Object.freeze({id,appId,command,role,name:snapshot.company.name,before,after,
        revision:row.revision,when:Date.now(),impact:Object.freeze(impact),counts:Object.freeze(counts)});
      return pending;
    }
    // Compare the exact access delta and affected role counts on the server before dispatch.
    async function approve(review){
      if(busy||!review||pending!==review||!valid(review))return 'expiredReview';
      busy=true;
      const {id,appId,name,before,after,revision,impact,counts}=review;
      try{
        const fresh=await data.read(id,{recheck:true});
        if(!valid(review))return 'expiredReview';
        const current=at(fresh,appId);
        if(!current||fresh.company.id!==id||fresh.company.name!==name||fresh.company.status!=='active'||
          fresh.apps.workspaceId!==id||fresh.apps.status!=='active'||current.revision!==revision||
          !equal(current,before)||impact.some((r,i)=>(fresh.apps.roles[r]??0)!==counts[i]))return 'conflict';
        let result,uncertain=false;
        const change={appId,enabled:after.enabled,blockedRoles:[...after.blockedRoles],revision,confirmed:true};
        try{
          result=validated(await request('company.apps.set',{workspaceId:id,change},()=>valid(review)),id);
        }catch(error){
          if(error?.code==='CONFLICT')return 'conflict';
          if(error?.code==='ACCESS_DENIED'||error?.index===4)return 'accessError';
          if(error?.index===-1||!live())return 'uncertain';
          // One scoped read only. A timeout may have happened after commit.
          uncertain=true;
          try{result=await data.apps(id);}catch{return 'uncertain';}
        }
        if(!live())return 'uncertain';
        const saved=result.apps.find(row=>row.appId===appId);
        if(!saved||saved.revision!==revision+1||!equal(saved,after))return 'uncertain';
        return uncertain?'verifiedAfter':'saved';
      }catch{return 'accessError';}
      finally{
        if(pending===review)cancel();
        busy=false;
        if(live())changed(id);
      }
    }
    return Object.freeze({plan,approve,cancel,isBusy:()=>busy});
  }
  window.WFMarkApproval=Object.freeze({create});
})();
