"use strict";
(function(root){
  let probePromise,mode="pending",guestNotices=false;
  const guest=crypto.randomUUID(),contexts=new Map(),work=new Map(),documents=new Set();
  const response=(body,code=200,mime="application/json")=>new Response(mime==="application/json"?JSON.stringify(body):body,{status:code,headers:{"content-type":mime,"cache-control":"no-store"}});
  const scopedError=()=>Error("تحتاج هذه المساحة إلى جلسة شركة فعالة وصلاحية التصميم.");
  function owner(){
    if(window.parent===window)return "guest:"+guest;
    try{
      const p=window.parent,s=p.WFCloud?.getSnapshot?.();
      if(!p.WFCad?.canOpen?.()||!s?.workspaceId||!s?.userId)throw scopedError();
      return JSON.stringify([s.workspaceId,s.userId]);
    }catch{throw scopedError();}
  }
  const toHex=buffer=>Array.from(new Uint8Array(buffer),v=>v.toString(16).padStart(2,"0")).join("");
  async function getStore(identity){
    if(contexts.has(identity))return contexts.get(identity);
    const promise=(async()=>{
      if(identity.startsWith("guest:")){
        const stores=Object.fromEntries(["hardware","examples","jobs","results"].map(k=>[k,new Map()]));
        return {list:async k=>[...stores[k].values()],get:async(k,id)=>stores[k].get(id),put:async(k,v)=>stores[k].set(v.id,v)};
      }
      const hash=toHex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(identity)));
      const store=await DesignerJobStore.open(hash);store.onVersionChange(()=>contexts.delete(identity));return store;
    })();contexts.set(identity,promise);
    try{return await promise;}catch(e){contexts.delete(identity);throw e;}
  }
  function setMode(value){
    mode=value;
    if(mode!=="static")return;
    const notice=document.getElementById("modeNotice");
    if(notice){
      notice.hidden=false;
      notice.textContent=window.parent===window?"مساحة مؤقتة على هذا الجهاز. افتح مارك ديزاينر من حساب الشركة للاحتفاظ بأعمالك بعد إغلاق الصفحة.":"تُجهّز الملفات على هذا الجهاز وتُحفظ ضمن حسابك في هذا المتصفح. يستأنف مارك الأعمال المعلّقة عند إعادة فتحه.";
    }
    window.dispatchEvent(new Event("mark-designer-static"));
  }
  async function probe(){
    if(mode!=="pending")return mode;
    if(!probePromise)probePromise=(async()=>{
      try{
        const res=await fetch("api/jobs",{credentials:"same-origin",cache:"no-store"});
        const html=(res.headers.get("content-type")||"").includes("text/html");
        if(!res.redirected&&(res.status===404||res.status===405||(res.ok&&html))){setMode("static");return mode;}
        setMode("hosted");return mode;
      }catch(e){
        if(!navigator.onLine&&window.parent!==window&&/\/mark-designer\/web\//.test(location.pathname)){owner();setMode("static");return mode;}
        throw e;
      }finally{probePromise=null;}
    })();
    return probePromise;
  }
  function publicJob(row){const {model,handoff,token,leaseUntil,...out}=row;return out;}
  async function runJob(identity,store,job){
    const key=identity+":"+job.id;
    if(documents.has(key))return "document";
    if(work.has(key))return work.get(key);
    const launch=(async()=>{
      if(owner()!==identity)throw scopedError();
      const latest=await store.get("jobs",job.id);
      if(!latest||!(latest.status==="queued"||latest.status==="running"))return latest?.runner;
      let acknowledgement;
      if(store.hash&&latest.handoff){
        if(latest.runner==="service"&&latest.leaseUntil>Date.now())return "service";
        acknowledgement=await MarkDesignerLocalWorker.handoff(store.hash,job.id,latest.handoff);
        if(acknowledgement.state==="accepted"||acknowledgement.state==="busy"||acknowledgement.state==="finished")return acknowledgement.runner||"service";
      }
      let ack;
      const accepted=new Promise(resolve=>{ack=resolve;});
      const run=async recover=>{
        const token=crypto.randomUUID();let record=latest,worker;
        try{
          if(store.claim){
            const claim=await store.claim(job.id,latest.handoff,"document",token,recover);
            if(claim.state!=="accepted"){ack(claim.runner||"document");return;}
            record=claim.row;
          }else{record={...latest,runner:"document",status:"running",progress:5};await store.put("jobs",record);}
          documents.add(key);worker=new Worker(new URL("./offline/export-worker.js",document.baseURI));
          const finished=new Promise((resolve,reject)=>{
            worker.onmessage=e=>{
              if(e.data.blob)resolve(e.data.blob);
              else if(e.data.error)reject(Error(e.data.error));
              else if(Number.isFinite(e.data.progress)){
                if(store.progress)store.progress(job.id,token,e.data.progress).catch(()=>{});
                else store.put("jobs",{...record,progress:e.data.progress}).catch(()=>{});
              }
            };
            worker.onerror=()=>reject(Error("تعذّر تشغيل محرّك التصدير على الجهاز."));worker.postMessage(record.model);
          });
          ack("document");
          const bytes=await(await finished).arrayBuffer();
          if(store.complete)await store.complete(job.id,token,bytes,null);
          else{await store.put("results",{id:job.id,bytes});await store.put("jobs",{...record,status:"succeeded",progress:100,completed_at:new Date().toISOString()});}
        }catch(e){
          ack("document");if(store.complete)await store.complete(job.id,token,null,e.message);
          else await store.put("jobs",{...record,status:"failed",error:e.message});
        }finally{documents.delete(key);worker?.terminate();}
      };
      if(navigator.locks?.request){
        navigator.locks.request("mark-designer-export-"+job.id,{ifAvailable:true},async lock=>{if(lock)await run(true);else ack("document");}).catch(()=>ack("document"));
      }else run(false).catch(()=>ack("document"));
      return accepted;
    })();
    work.set(key,launch);try{return await launch;}finally{work.delete(key);}
  }
  const byTime=(a,b)=>b.created_at.localeCompare(a.created_at);
  function hardware(body){
    if(body.approved!==true||!body.label?.trim()||!body.kind?.trim()||!body.reference?.trim())throw Error("أدخل الاسم والنوع ومرجع الإكسسوار وأكّد القياسات.");
    const d=Object.entries(body.measurements_mm||{});if(!d.length||d.length>60||d.some(([k,v])=>!k.trim()||!Number.isFinite(v)||v<=0||v>10000))throw Error("راجع قياسات الإكسسوار بالملّيمتر.");
    return {id:crypto.randomUUID(),created_at:new Date().toISOString(),label:body.label.trim(),kind:body.kind.trim(),reference:body.reference.trim(),manufacturer:String(body.manufacturer||""),measurements_mm:Object.fromEntries(d),approved:true};
  }
  async function photoSignature(file){
    const digest=toHex(await crypto.subtle.digest("SHA-256",await file.arrayBuffer()));
    let source,url;
    try{
      if(typeof createImageBitmap==="function")source=await createImageBitmap(file);
      else{source=new Image();url=URL.createObjectURL(file);source.src=url;await source.decode();}
      if(source.width*source.height>24000000)return digest;
      const canvas=document.createElement("canvas");canvas.width=9;canvas.height=8;
      const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.fillStyle="#fff";ctx.fillRect(0,0,9,8);ctx.drawImage(source,0,0,9,8);
      const rgb=ctx.getImageData(0,0,9,8).data,gray=[];
      for(let i=0;i<rgb.length;i+=4)gray.push(rgb[i]*.299+rgb[i+1]*.587+rgb[i+2]*.114);
      const avg=gray.reduce((n,x)=>n+x,0)/gray.length;
      if(gray.reduce((n,x)=>n+(x-avg)**2,0)/gray.length<180)return digest;
      let bits="";for(let y=0;y<8;y++)for(let x=0;x<8;x++)bits+=gray[y*9+x]>gray[y*9+x+1]?"1":"0";
      if(bits.split("1").length<7||bits.split("0").length<7)return digest;
      return digest+":"+bits.match(/.{4}/g).map(n=>parseInt(n,2).toString(16)).join("");
    }catch{return digest;}finally{source?.close?.();if(url)URL.revokeObjectURL(url);}
  }
  function referenceScore(sample,known){
    if(typeof known!=="string")return 0;
    const [sha,hash]=sample.split(":"),[other,key]=known.split(":");
    if(sha===other)return 1;
    if(!hash||!key||hash.length!==16||key.length!==16)return 0;
    let distance=0;
    for(let i=0;i<16;i++){let n=parseInt(hash[i],16)^parseInt(key[i],16);while(n){distance++;n&=n-1;}}
    return distance<=6?Math.min(.985,1-distance/64):0;
  }
  async function handle(path,init){
    const identity=owner(),store=await getStore(identity),post=init?.method==="POST";
    let out;
    if(owner()!==identity)throw scopedError();
    if(path==="analyze"&&post){
      const file=init.body.get("image");if(!file||!file.size||file.size>20*1024*1024)throw Error("اختر صورة حجمها أقل من 20 ميغابايت.");
      const fingerprint=await photoSignature(file);
      let detected;
      try{if(root.MarkDesignerLocalAI&&await root.MarkDesignerLocalAI.hasModel())detected=await root.MarkDesignerLocalAI.classify(file);}catch{detected=null;}
      const matches=(await store.list("examples")).map(x=>({id:x.id,label:x.label,similarity:referenceScore(fingerprint,x.fingerprint)})).filter(m=>m.similarity>0).sort((a,b)=>b.similarity-a.similarity).slice(0,5);
      out=response({analysis:{source:"manual",family:"unknown",shape:"unknown",...detected,fingerprint,reference_matches:matches,notes:detected?["راجع الاقتراح وأدخل المقاسات الفعلية."]:["يمكن تحديد النوع يدوياً أو تثبيت نموذج تحليل الصور على هذا الجهاز."]}});
    }else{
      const body=post?JSON.parse(init.body||"{}"):{};
      if(path==="brief"&&post)out=response(DesignerOfflineTools.brief(body.text));
      else if(path==="render"&&post)out=response(DesignerOfflineTools.svg(DesignerOfflineTools.validate(body)),200,"image/svg+xml");
      else if(path==="examples"&&!post)out=response({examples:(await store.list("examples")).sort(byTime)});
      else if(path==="hardware"&&!post)out=response({items:(await store.list("hardware")).sort(byTime)});
      else if(path==="hardware"&&post){const item=hardware(body);await store.put("hardware",item);out=response({item});}
      else if(path==="learn"&&post){
        if(body.approved!==true)throw Error("أكّد مراجعة الموديل قبل حفظه.");
        const model=DesignerOfflineTools.validate(body.model),row={id:crypto.randomUUID(),created_at:new Date().toISOString(),label:String(body.label||model.name),fingerprint:String(body.fingerprint||""),model};
        await store.put("examples",row);out=response({id:row.id,saved:true});
      }else if(path==="jobs"&&post){
        const model=DesignerOfflineTools.validate(body.model||body),row={id:crypto.randomUUID(),name:model.name,model,handoff:crypto.randomUUID(),status:"queued",progress:0,created_at:new Date().toISOString()};
        await store.put("jobs",row);const runner=await runJob(identity,store,row);out=response({job:{...publicJob(await store.get("jobs",row.id)),runner}},202);
      }else if(path==="jobs"&&!post){
        const rows=(await store.list("jobs")).sort(byTime);for(const row of rows.filter(x=>x.status==="queued"||x.status==="running"))runJob(identity,store,row).catch(()=>{});
        out=response({jobs:rows.slice(0,100).map(publicJob)});
      }else if(path.startsWith("jobs/")&&!post){
        const [,id,suffix]=path.split("/"),job=await store.get("jobs",id);
        if(!job)out=response({error:"لم يُعثر على العمل."},404);
        else if(suffix==="download"){const result=await store.get("results",id);out=result?response(result.bytes,200,"application/zip"):response({error:"الملف قيد التجهيز."},409);}
        else out=response({job:publicJob(job)});
      }else out=response({error:"العملية غير متاحة في هذه المساحة."},404);
    }
    if(identity!==owner())throw scopedError();
    return out;
  }
  root.MarkDesignerStatic={
    get active(){return mode==="static";},
    async backgroundOptIn(enabled){
      const identity=owner(),store=await getStore(identity);
      if(!store.setOptIn){guestNotices=enabled;return false;}
      if(!enabled){await store.setOptIn(false);return true;}
      const worker=await MarkDesignerLocalWorker.active();
      if(owner()!==identity)return false;
      await store.setOptIn(true,!!worker);return !!worker;
    },
    async notificationPreferences(){const store=await getStore(owner());return store.preferences?store.preferences():{enabled:guestNotices,background:false};},
    async backgroundEnabled(){
      const store=await getStore(owner());return !!(store.optedIn&&await store.optedIn());
    },
    async request(path,init){
      if(await probe()!=="static")return fetch("api/"+path,init);
      try{return await handle(path,init);}
      catch(e){return response({error:e.message||"تعذّر إكمال الطلب على الجهاز."},400);}
    }
  };
})(window);








