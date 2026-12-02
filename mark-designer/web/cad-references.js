"use strict";
window.mountCadReferences = function mountCadReferences(panel) {
  const el = (tag, text) => Object.assign(document.createElement(tag), {textContent:text || ""});
  const section = el("details"), summary = el("summary", "مراجع CAD الأصلية"), list = el("ul");
  const note = el("p", "افتح ملف STEP الأصلي للمراجعة. تأكد من مقاسات القطع والإكسسوارات بالقياس قبل اعتمادها للتصنيع.");
  const local = el("div"), picker = el("input"), status = el("p"), quota = el("p");
  status.setAttribute("role","status");
  const importLabel = el("label","حفظ نسخة من مرجع STEP في حسابي على هذا الجهاز");
  picker.type="file";picker.accept=".step,.stp";picker.id="cadReferenceFile";importLabel.append(picker);
  const persist = el("button","طلب الاحتفاظ بالملفات على الجهاز");persist.type="button";persist.className="secondary";
  local.append(importLabel,persist,quota);local.hidden=true;
  section.append(summary,note,list,local,status);panel.append(section);
  const account = () => {
    if (parent===window) return null;
    try {
      const snapshot=parent.WFCloud?.getSnapshot?.();
      return parent.WFCad?.canOpen?.() && snapshot?.workspaceId && snapshot?.userId
        ? JSON.stringify([snapshot.workspaceId,snapshot.userId]) : null;
    } catch {return null;}
  };
  const assertAccount = scope => {
    if (!scope || scope!==account()) throw Error("افتح حساب مارك المصرّح له للوصول إلى المراجع.");
  };
  async function database(scope) {
    assertAccount(scope);
    const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(scope));
    const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open("mark-designer-cad-refs-"+hash,1);
      req.onupgradeneeded=()=>{for(const k of ["details","files"]) req.result.createObjectStore(k,{keyPath:"id"});};
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
  }
  async function transact(scope,stores,write,callback) {
    const db=await database(scope);
    try {
      assertAccount(scope);
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction(stores,write?"readwrite":"readonly");
        const request=callback(tx);
        tx.oncomplete=()=>resolve(request.result);
        tx.onabort=()=>reject(tx.error || Error("تعذر حفظ المرجع."));
      });
    } finally {db.close();}
  }
  const fmt = bytes=>new Intl.NumberFormat("ar",{maximumFractionDigits:2}).format(bytes/1048576)+" م.ب.";
  async function showQuota() {
    const storage=navigator.storage;
    const [space,kept]=await Promise.all([storage?.estimate?.(),storage?.persisted?.()]).catch(()=>[]);
    quota.textContent=(kept?"التخزين الدائم مفعّل. ":"قد يمسح المتصفح الملفات عند نقص المساحة. ")+(space?.quota?"المتاح لهذا الموقع تقريبًا "+fmt(Math.max(0,space.quota-(space.usage||0)))+". ":"")+"احتفظ بنسخة من المصدر.";
    persist.hidden=!!kept||!storage?.persist;
  }
  persist.onclick=async()=>{
    try {await navigator.storage.persist();await showQuota();}catch {status.textContent="تعذر تغيير إذن الاحتفاظ بالملفات.";}
  };
  const report=e=>{status.textContent=e?.name==="QuotaExceededError"?"مساحة التخزين لا تكفي لحفظ هذا المرجع.":e.message || "تعذر فتح المرجع.";};
  let revision=0, displayedScope=null;
  async function refresh() {
    const rev=++revision, scope=account();displayedScope=scope;list.replaceChildren();local.hidden=true;status.textContent="";
    if(!section.open)return;
    try {
      const response=await window.MarkDesignerStatic.request("cad-references",{cache:"no-store",credentials:"same-origin"});
      const isLocal=window.MarkDesignerStatic.active;
      if(rev!==revision||scope!==account())return;
      let items;
      if(isLocal){
        assertAccount(scope);local.hidden=false;await showQuota();
        items=await transact(scope,["details"],false,tx=>tx.objectStore("details").getAll());
      }else{
        if(!response.ok)throw Error("تعذر تحميل قائمة مراجع الورشة.");
        items=(await response.json()).items;
      }
      if(rev!==revision||scope!==account())return;
      for(const row of items){
        const li=el("li"), link=el("a",row.label || row.filename);
        link.download=row.filename;
        if(isLocal){
          link.href="#";
          link.onclick=async event=>{
            event.preventDefault();
            try {
              const file=await transact(scope,["files"],false,tx=>tx.objectStore("files").get(row.id));assertAccount(scope);
              const url=URL.createObjectURL(file.blob || new Blob([file.data],{type:"application/step"})),a=el("a");a.href=url;a.download=row.filename;
              document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
            }catch(e){report(e);}
          };
        }else link.href="api/cad-references/"+encodeURIComponent(row.id)+"/download";
        li.append(link,el("small"," · "+fmt(row.bytes)));if(row.detail)li.append(el("p",row.detail));list.append(li);
      }
      if(!items.length)status.textContent="لا توجد مراجع محفوظة بعد.";
    }catch(e){if(rev===revision)report(e);}
  }
  picker.onchange=async()=>{
    const file=picker.files[0],scope=account();picker.value="";if(!file)return;
    try{
      assertAccount(scope);
      if(!/\.(step|stp)$/i.test(file.name)||!/^\s*(?:\uFEFF)?ISO-10303-21\s*;/i.test(await file.slice(0,2048).text()))throw Error("اختر ملف STEP بصيغة ISO-10303-21.");
      const id=crypto.randomUUID();
      const save=payload=>transact(scope,["details","files"],true,tx=>{
        tx.objectStore("files").put({id,...payload});
        return tx.objectStore("details").put({id,filename:file.name,label:file.name,bytes:file.size});
      });
      try {await save({blob:file});}
      catch(e){
        if(e.name==="QuotaExceededError" || !/blob|clone/i.test(e.message))throw e;
        await save({data:await file.arrayBuffer()});
      }
      assertAccount(scope);await refresh();
    }catch(e){report(e);}
  };
  section.ontoggle=refresh;
  setInterval(()=>{if(section.open&&displayedScope!==account())refresh();},300);
};
