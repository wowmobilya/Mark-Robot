"use strict";
(function(root){
  const pending=j=>j?.status==="queued"||j?.status==="running";
  const leaseMs=150000;
  function tx(db,names,mode,run){
    return new Promise((resolve,reject)=>{
      const t=db.transaction(names,mode);let value;
      const done=v=>{value=v;};t.oncomplete=()=>resolve(value);t.onerror=t.onabort=()=>reject(t.error||Error("تعذّر حفظ نتيجة العمل على الجهاز."));
      try{run(t,done);}catch(e){try{t.abort();}catch{}reject(e);}
    });
  }
  async function open(hash,create=true){
    if(!/^[a-f0-9]{64}$/.test(hash))throw Error("Invalid workspace");
    const db=await new Promise((resolve,reject)=>{
      const r=indexedDB.open("mark-designer-workspace-v1-"+hash,1);
      r.onupgradeneeded=()=>{if(!create){r.transaction.abort();return;}for(const name of ["hardware","examples","jobs","results"])r.result.createObjectStore(name,{keyPath:"id"});};
      r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error("تعذّر فتح مساحة العمل."));
    });
    const op=(table,method,...args)=>tx(db,[table],method==="put"?"readwrite":"readonly",(t,done)=>{
      const request=t.objectStore(table)[method](...args);request.onsuccess=()=>done(request.result);
    });
    function change(id,update,withResult=false){
      return tx(db,withResult?["jobs","results"]:["jobs"],"readwrite",(t,done)=>{
        const records=t.objectStore("jobs"),q=records.get(id);
        q.onsuccess=()=>{
          const r=q.result,response=update(r,t);if(response?.row)records.put(response.row);done(response?.value);
        };
      });
    }
    return {
      hash,close:()=>db.close(),onVersionChange(cb){db.onversionchange=()=>{db.close();cb?.();};},
      list:k=>op(k,"getAll"),get:(k,id)=>op(k,"get",id),put:(k,value)=>op(k,"put",value),
      create(row){
        return tx(db,["jobs","results"],"readwrite",(t,done)=>{
          const saved=t.objectStore("jobs"),q=saved.get(row.id);
          q.onsuccess=()=>{if(q.result){done(q.result);return;}
            const blocked=t.objectStore("results").get("cancel:"+row.id);
            blocked.onsuccess=()=>{if(blocked.result){done({...row,status:"cancelled"});return;}saved.add(row);done(row);};
          };
        });
      },
      cancel(id){
        return change(id,(r,t)=>{
          if(!r){t.objectStore("results").put({id:"cancel:"+id});return {value:{id,name:"",status:"cancelled"}};}
          if(!pending(r))return {value:r};
          const row={...r,status:"cancelled",progress:0,completed_at:new Date().toISOString()};delete row.token;delete row.leaseUntil;
          return {row,value:row};
        },true);
      },
      // A finished job and its package leave together. An active job is returned untouched.
      remove(id){
        return tx(db,["jobs","results"],"readwrite",(t,done)=>{
          const saved=t.objectStore("jobs"),q=saved.get(id);
          q.onsuccess=()=>{
            const r=q.result;if(!r){done("missing");return;}
            if(pending(r)){done("active");return;}
            saved.delete(id);t.objectStore("results").delete(id);done("removed");
          };
        });
      },
      claim(id,secret,runner,token,recoverDocument=false){
        return change(id,r=>{
          if(!r||r.handoff!==secret)return {value:{state:"rejected"}};
          if(!pending(r))return {value:{state:"finished"}};
          if(r.leaseUntil>Date.now()&&r.token!==token&&!(recoverDocument&&r.runner==="document"))return {value:{state:"busy",runner:r.runner}};
          const row={...r,token,runner,leaseUntil:Date.now()+leaseMs,status:"running",progress:5};
          return {row,value:{state:"accepted",row}};
        });
      },
      progress(id,token,progress){return change(id,r=>r?.token===token&&pending(r)?{row:{...r,progress,leaseUntil:Date.now()+leaseMs},value:true}:null);},
      complete(id,token,bytes,error){
        return change(id,(r,t)=>{
          if(r?.token!==token||!pending(r))return {value:false};
          const row={...r,status:error?"failed":"succeeded",progress:error?0:100,completed_at:new Date().toISOString(),error:error||""};
          delete row.token;delete row.leaseUntil;
          if(!error)t.objectStore("results").put({id,bytes});
          return {row,value:true};
        },true);
      },
      setOptIn:(enabled,background=enabled)=>op("results","put",{id:"local-notify-preference",enabled:!!enabled,background:!!background}),
      async preferences(){const p=await op("results","get","local-notify-preference");return {enabled:!!p?.enabled,background:!!p?.enabled&&(p.background??true)};},
      async optedIn(){return (await this.preferences()).background;}
    };
  }
  root.DesignerJobStore={open};
})(globalThis);


