"use strict";
(()=>{
  const panel=document.getElementById("filesPanel");if(!panel)return;
  const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text||""});
  function button(label,fn){const b=el("button",label);b.type="button";b.className="secondary";b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){status.textContent=e.message||"تعذّر تنفيذ العملية.";}finally{b.disabled=false;}};return b;}
  const group=el("details"),summary=el("summary","أرشيف المشاريع والملفات"),actions=el("div"),select=el("select"),status=el("p"),inspect=el("div"),input=el("input"),label=el("label","فتح مشروع JSON أو ZIP أو HEF من الجهاز");
  group.id="projectFiles";group.append(summary,actions,label,select,inspect,status);panel.append(group);status.setAttribute("role","status");actions.className="buttons";select.setAttribute("aria-label","اختيار نسخة مشروع محفوظة");
  input.type="file";input.accept=".json,.zip,.hef,application/json,application/zip";label.append(input);
  let current=null,owner=null,rev=0;
  const scope=()=>window.DesignerLearning.scope(),ids=["name","family","shape","width","depth","height","thickness","joint","material","count"];
  const fail=()=>{throw Error("تعذّر قراءة المشروع. تحقّق من إصدار الملف وبيانات القطع.");};
  const string=(v,n)=>typeof v==="string"&&v.length<=n;
  function check(data){
    if(!data||typeof data!=="object"||(data.version!==undefined&&(data.version!==1||data.format!=="mark-designer-project")))fail();
    const m=data.model||data,p=m.parameters;
    if(!p||!Object.hasOwn(families,p.family)||!Object.hasOwn(shapes,p.shape)||!Object.hasOwn(joints,p.joint)||!string(m.name,80)||!m.name.trim()||!string(p.material,120))fail();
    for(const k of ["width","depth","height","thickness"])if(!Number.isFinite(p[k])||(p.family==="photo_panel"?p[k]<=0:p[k]<1)||p[k]>100000)fail();
    if(!Number.isInteger(p.count)||p.count<2||p.count>6||!Array.isArray(m.parts)||m.parts.length>256||!Array.isArray(m.assembly)||m.assembly.some(x=>!string(x,4000))||m.assembly.join("\n").length>4000)fail();
    if(m.parts.some(part=>!part||!string(part.id,120)||!Array.isArray(part.outline)||part.outline.length>512)||m.parts.reduce((n,part)=>n+part.outline.length,0)>16000)fail();
    if(!Array.isArray(m.hardware)||m.hardware.length>256||m.hardware.some(x=>!x||!string(x.label,120)||["manufacturer","reference","kind","id"].some(k=>x[k]!=null&&!string(x[k],250))))fail();
    if(m.inspiration&&["source","page","url","license_url","source_url"].some(k=>m.inspiration[k]&&!/^https:\/\//i.test(m.inspiration[k])))fail();
    window.MarkCollectionLayout?.verify(m);window.MarkSofaProject?.verify(m.sofaMeasurements);window.MarkSofaLayers?.verify(m.sofaBuildUp);DesignerOfflineTools.validate(m);MarkDesignerCNC.analyze(m);const generated=geometry(p);
    for(const part of m.parts)if(part.thickness>100000||part.origin.some(x=>Math.abs(x)>1e6)||part.outline.some(pt=>pt.some(x=>Math.abs(x)>1e6)))fail();
    if(data.photo&&(!string(data.photo.name,255)||!string(data.photo.data,28e6)||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/i.test(data.photo.data)))fail();
    if(data.brief!=null&&!string(data.brief,4000))fail();
    return {format:"mark-designer-project",version:1,model:m,brief:data.brief||"",photo:data.photo||null,overrides:data.overrides!==false||JSON.stringify(generated)!==JSON.stringify(m.parts)};
  }
  async function snapshot(){
    const file=sourceImage;
    if(file?.size>20*1024*1024)throw Error("صورة المرجع أكبر من 20 م.ب. اختر نسخة أصغر لحفظ المشروع معها.");
    const snap={format:"mark-designer-project",version:1,model:model(),brief:$("brief").value,overrides:!!customParts,photo:null};
    if(file)snap.photo={name:file.name,data:await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);})};
    return check(snap);
  }
  function download(blob,name,modelName){const a=el("a");a.href=URL.createObjectURL(blob);a.download=name;setTimeout(()=>URL.revokeObjectURL(a.href),30000);return downloadLink(a,modelName,blob);}
  const filename=spec=>spec.name.replace(/[\\/:*?"<>|]/g,"-");
  async function store(s,op){
    if(!s||scope()!==s)throw Error("افتح حساب مارك لحفظ المشاريع على هذا الجهاز.");
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,"0")).join("");
    const db=await new Promise((ok,no)=>{const r=indexedDB.open("mark-projects-"+hash,1);r.onupgradeneeded=()=>{r.result.createObjectStore("list",{keyPath:"id"});r.result.createObjectStore("data",{keyPath:"id"});};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
    try{if(scope()!==s)throw Error("تغير الحساب.");return await new Promise((ok,no)=>{const tx=db.transaction(["list","data"],"readwrite"),r=op(tx);tx.oncomplete=()=>ok(r.result);tx.onabort=()=>no(tx.error);});}finally{db.close();}
  }
  async function refresh(){
    const v=++rev,s=scope();owner=s;current=null;inspect.replaceChildren();select.replaceChildren(new Option("اختر نسخة محفوظة…",""));if(!s)return;
    const rows=await store(s,tx=>tx.objectStore("list").getAll());if(v!==rev||s!==scope())return;
    for(const x of rows.sort((a,b)=>b.time-a.time))select.add(new Option(x.name+" · "+new Date(x.time).toLocaleString("ar"),x.id));
  }
  function renderPng(m){
    const cv=el("canvas"),stage=el("canvas"),shadow=el("canvas");for(const c of [cv,stage,shadow]){c.width=640;c.height=440;}
    const mesh=orbitMesh(m),camera={basis:orbitBasis(-.95,.4),scale:[.65,.94],explode:0};
    orbitSoftware(stage)(mesh,camera,orbitFinish(m.material||m.parameters.material));orbitShadowCanvas(shadow,mesh,camera);
    const ctx=cv.getContext("2d");ctx.fillStyle="#f1eee7";ctx.fillRect(0,0,640,440);ctx.drawImage(shadow,0,0);ctx.drawImage(stage,0,0);cv.style.width="100%";return cv;
  }
  function bundle(m){
    return new Promise((ok,no)=>{const w=new Worker("./offline/export-worker.js");w.onmessage=e=>{if(e.data.blob||e.data.error){w.terminate();if(e.data.error)no(Error(e.data.error));else ok(e.data.blob);}};w.onerror=()=>{w.terminate();no(Error("تعذّر تجهيز الحزمة."));};w.postMessage(m);});
  }
  const limits={zip:128*1024*1024,entry:64*1024*1024,json:32*1024*1024};
  const decoder=new TextDecoder("utf-8",{fatal:true}),enc=new TextEncoder();
  const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let b=0;b<8;b++)i=i&1?(i>>>1)^0xedb88320:i>>>1;return i;});
  function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=(c>>>8)^crcTable[(c^b)&255];return (c^0xffffffff)>>>0;}
  function entries(buffer){
    if(buffer.byteLength>limits.zip||buffer.byteLength<22)fail();
    const bytes=new Uint8Array(buffer),v=new DataView(buffer),end=bytes.length-22;
    const d=i=>v.getUint32(i,true),w=i=>v.getUint16(i,true);
    if(d(end)!==0x06054b50||w(end+4)||w(end+6)||w(end+20)||w(end+8)!==w(end+10))fail();
    const count=w(end+10),start=d(end+16),size=d(end+12);
    if(count>512||start+size!==end)fail();
    const list=[],names=new Set(),ranges=[];let pos=start,total=0;
    for(let i=0;i<count;i++){
      if(pos+46>end||d(pos)!==0x02014b50)fail();
      const flags=w(pos+8),method=w(pos+10),crc=d(pos+16),packed=d(pos+20),length=d(pos+24),n=w(pos+28),extra=w(pos+30),comment=w(pos+32),loc=d(pos+42);
      if(!n||n>1024||pos+46+n+extra+comment>end||loc+30>start||d(loc)!==0x04034b50||w(pos+34)||flags&~0x0800||![0,8].includes(method)||length>limits.entry)fail();
      const name=decoder.decode(bytes.subarray(pos+46,pos+46+n));
      if(/[\\:\x00-\x1f]/.test(name)||name.split("/").some(s=>!s||s==="."||s==="..")||names.has(name.toLowerCase()))fail();
      names.add(name.toLowerCase());
      const offset=loc+30+w(loc+26)+w(loc+28);
      if(offset+packed>start||w(loc+6)!==flags||w(loc+8)!==method||d(loc+14)!==crc||d(loc+18)!==packed||d(loc+22)!==length||decoder.decode(bytes.subarray(loc+30,loc+30+w(loc+26)))!==name||(method===0&&packed!==length))fail();
      ranges.push([loc,offset+packed]);total+=length;if(total>limits.zip)fail();
      list.push({name,length,method,crc,offset,packed});pos+=46+n+extra+comment;
    }
    ranges.sort((a,b)=>a[0]-b[0]);if(pos!==end||ranges.some((v,i)=>i&&ranges[i-1][1]>v[0]))fail();
    return {list,bytes,start,end};
  }
  async function contents(pack,item,max){
    if(item.length>max)fail();
    const payload=pack.bytes.subarray(item.offset,item.offset+item.packed);let bytes=payload;
    if(item.method===8){
      const reader=new Blob([payload]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
      bytes=new Uint8Array(item.length);let offset=0;
      try{while(true){const {value,done}=await reader.read();if(done)break;if(offset+value.length>bytes.length)fail();bytes.set(value,offset);offset+=value.length;}if(offset!==item.length)fail();}
      finally{await reader.cancel().catch(()=>{});}
    }
    if(crc32(bytes)!==item.crc)fail();return bytes;
  }
  async function projectZip(snap){
    const generated=await bundle(snap.model),pack=entries(await generated.arrayBuffer()),name=enc.encode("project.mark.json"),content=enc.encode(JSON.stringify(snap));
    if(content.length>limits.json||generated.size+content.length+256>limits.zip)fail();
    const local=new Uint8Array(30+name.length),central=new Uint8Array(46+name.length),end=new Uint8Array(22);
    const l=new DataView(local.buffer),c=new DataView(central.buffer),e=new DataView(end.buffer),crc=crc32(content);
    l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x0800,true);l.setUint32(14,crc,true);
    l.setUint32(18,content.length,true);l.setUint32(22,content.length,true);l.setUint16(26,name.length,true);local.set(name,30);
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);central.set(local.subarray(4,28),6);c.setUint32(42,pack.start,true);central.set(name,46);
    e.setUint32(0,0x06054b50,true);e.setUint16(8,pack.list.length+1,true);e.setUint16(10,pack.list.length+1,true);
    e.setUint32(12,pack.end-pack.start+central.length,true);e.setUint32(16,pack.start+local.length+content.length,true);
    return new File([pack.bytes.subarray(0,pack.start),local,content,pack.bytes.subarray(pack.start,pack.end),central,end],filename(snap.model)+".zip",{type:"application/zip"});
  }
  function listFiles(pack,m){
    const wrap=el("details"),sel=el("select"),pre=el("pre");sel.setAttribute("aria-label","اختر ملفاً للمعاينة");pre.dir="ltr";pre.style.cssText="max-height:15rem;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere";
    wrap.append(el("summary","الملفات داخل الحزمة"),sel,pre);
    for(const f of pack.list)sel.add(new Option(f.name+" · "+Math.ceil(f.length/1024)+" KB",f.name));
    let request=0;
    const preview=async()=>{const n=++request,item=pack.list[sel.selectedIndex];pre.textContent="";
      try{if(!item)return;
        let text=item.name+" · "+item.length+" bytes";
        if(item.name==="project.mark.json"||item.name==="design.json")text=JSON.stringify({name:m.name,parameters:m.parameters,parts:m.parts.map(x=>x.id)},null,2);
        else if(/\.(step|stp|dxf|csv|json|txt|html)$/i.test(item.name)){
          // Only stored members permit safe direct prefix reads without inflating an entire file.
          const bytes=item.method===0?pack.bytes.subarray(item.offset,item.offset+Math.min(item.length,12000)):
            item.length<=256*1024?(await contents(pack,item,256*1024)).subarray(0,12000):null;
          if(bytes)text=new TextDecoder().decode(bytes)+(item.length>12000?"…":"");
        }
        if(n===request)pre.textContent=text;
      }catch(err){if(n===request)pre.textContent=err.message;}
    };sel.onchange=preview;preview();return wrap;
  }
  function show(snap,s,imported){
    current=snap;inspect.replaceChildren();const m=snap.model,heading=el("h3",m.name),png=renderPng(m),bom=el("details"),json=el("details"),pre=el("pre"),table=el("table");
    const row=values=>{const tr=el("tr");for(const value of values)tr.append(el("td",String(value)));table.append(tr);};
    row(["القطعة","العرض × العمق × السماكة (مم)"]);
    for(const p of m.parts){const extent=k=>{const v=p.outline.map(pt=>pt[k]);return Number((Math.max(...v)-Math.min(...v)).toFixed(2));};row([p.id,[extent(0),extent(1),p.thickness].join(" × ")]);}
    bom.append(el("summary","قائمة القطع ("+m.parts.length+")"),table);pre.dir="ltr";pre.style.cssText="max-height:14rem;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere";json.append(el("summary","بيانات الموديل JSON"),pre);json.ontoggle=()=>{pre.textContent=json.open?JSON.stringify(m,null,2):"";};
    const guard=()=>{if(current!==snap||scope()!==s)throw Error("أعد فتح المشروع من الحساب الحالي.");};
    const buttons=el("div");buttons.className="buttons";
    buttons.append(button("فتح للتحرير",async()=>{guard();await restore(snap,guard);status.textContent="فُتح المشروع للتحرير.";}),
      button("تنزيل المشروع JSON",()=>{guard();return download(new Blob([JSON.stringify(snap)],{type:"application/json"}),filename(m)+".mark.json",m.name);}),
      button("تنزيل المعاينة PNG",async()=>{guard();const b=await new Promise(ok=>png.toBlob(ok));guard();return download(b,filename(m)+".png",m.name);}),
      button("تنزيل حزمة المشروع والتصنيع ZIP",async()=>{guard();const f=await prepare();guard();return download(f,f.name,m.name);}));
    let pending=null,listed=!!imported;
    const prepare=async()=>{
      pending??=projectZip(snap).catch(err=>{pending=null;throw err;});
      const file=await pending;guard();
      if(!listed){const parsed=entries(await file.arrayBuffer());guard();if(!listed){inspect.append(listFiles(parsed,m));listed=true;}}
      return file;
    };
    if(navigator.canShare&&navigator.share){
      let prepared=null;
      const share=button("تجهيز الحزمة للمشاركة",async()=>{
        guard();
        if(!prepared){prepared=await prepare();guard();if(!navigator.canShare({files:[prepared]})){await download(prepared,prepared.name,m.name);status.textContent="نُزّلت الحزمة على الجهاز.";return;}
          share.textContent="مشاركة الحزمة";status.textContent="حُضّرت الحزمة للمشاركة.";return;}
        try{await navigator.share({files:[prepared],title:m.name});}catch(err){if(err.name==="AbortError")return;await download(prepared,prepared.name,m.name);}
      });buttons.append(share);
    }
    inspect.append(heading,png,bom,json,buttons);if(imported)inspect.append(listFiles(imported,m));
  }
  async function restore(snap,guard,keepPhoto=false){
    const m=snap.model,p=m.parameters;let file=null;
    if(snap.photo){const blob=await(await fetch(snap.photo.data)).blob();file=new File([blob],snap.photo.name,{type:blob.type});const probe=new Image(),url=URL.createObjectURL(file);try{probe.src=url;await probe.decode();}finally{URL.revokeObjectURL(url);}}
    guard();document.dispatchEvent(new Event("designer-photo-unlinked"));if(!keepPhoto){
    ++selectionVersion;++photoRequest;resetTrace();analysis=null;sourceImage=file;
    if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=file?URL.createObjectURL(file):null;
    if(photoUrl)$("photo").src=photoUrl;else $("photo").removeAttribute("src");$("photo").hidden=!file;$("drop").classList.toggle("has-photo",!!file);$("filename").textContent=file?.name||"لم تُضف صورة بعد";$("analysis").textContent="";
    $("matches").replaceChildren();
    }
    for(const k of ids)$(k).value=k==="name"?m.name:p[k];
    window.MarkSofaProject?.restoreMeasurements(m.sofaMeasurements,p.sofaCurve,p,m.sofaBuildUp);
    for(const k of ["joint","material"])DesignerLearning.protect(k);
    for(const [k,v] of Object.entries(MarkDesignerCNC.analyze(m).settings)){const f=$("cnc-"+k);if(f)f.value=v;}
    if(!keepPhoto)window.MarkPhotoMeasure?.restore(m.photoMeasurement);window.designerInspirationCredit=m.inspiration||null;restoreHardware(m.hardware);userEditedModel=true;customParts=snap.overrides?m.parts:null;window.MarkCollectionLayout?.restore(m);
    updateGeometry(true);$("steps").value=m.assembly.join("\n");$("brief").value=snap.brief;$("review").checked=false;tab(true);document.dispatchEvent(new Event("designer-model-updated"));
    if(!keepPhoto&&file&&m.parts.some(part=>part.photoReference?.filename===file.name))document.dispatchEvent(new Event("designer-photo-applied"));
  }
  actions.append(button("حفظ نسخة في الأرشيف",async()=>{const s=scope(),snap=await snapshot(),id=crypto.randomUUID();await store(s,tx=>{tx.objectStore("data").put({id,snap});return tx.objectStore("list").put({id,name:snap.model.name,time:Date.now()});});await refresh();if(scope()===s){select.value=id;show(snap,s);status.textContent="حُفظت النسخة على هذا الجهاز.";}}),
    button("مراجعة ملفات الموديل الحالي",async()=>{const s=scope(),snap=await snapshot();if(s===scope())show(snap,s);}));
  select.onchange=async()=>{const id=select.value,s=scope(),v=++rev;inspect.replaceChildren();current=null;if(!id)return;try{const row=await store(s,tx=>tx.objectStore("data").get(id));if(s===scope()&&v===rev)show(check(row.snap),s);}catch(e){status.textContent=e.message;}};
  function showHyperwood(data,stillCurrent){
    current=null;select.value="";inspect.replaceChildren();
    const table=el("table"),head=el("thead"),body=el("tbody");
    function row(parent,tag,values){
      const tr=el("tr");
      for(const value of values)tr.append(el(tag,String(value)));
      parent.append(tr);
    }
    row(head,"th",["القطعة","الطول (مم)","العدد"]);
    for(const cut of data.cuts)row(body,"td",[cut.name,cut.length,cut.quantity]);
    table.append(head,body);
    inspect.append(el("h3",data.model),el("p",data.slats.length+" عود في قائمة قصّ Hyperwood"),table,
      button("تنزيل قائمة القص CSV",()=>{
        if(!stillCurrent())return;
        return download(new Blob([MarkDesignerHyperwood.csv(data.cuts)],{type:"text/csv;charset=utf-8"}),"hyperwood-cut-list.csv",data.model);
      }));
  }
  input.onchange=async()=>{const file=input.files[0],s=scope(),v=++rev;input.value="";if(!file)return;try{
      if(/\.hef$/i.test(file.name)){
        if(file.size>1024*1024)throw Error("ملف HEF أكبر من 1 م.ب.");
        const data=MarkDesignerHyperwood.parse(await file.text()),stillCurrent=()=>v===rev&&s===scope();
        if(stillCurrent()){showHyperwood(data,stillCurrent);status.textContent="قائمة القص جاهزة للمراجعة والتنزيل.";}
        return;
      }
      const zipped=/\.zip$/i.test(file.name);if(file.size>(zipped?limits.zip:limits.json))fail();
      let text,pack;if(zipped){pack=entries(await file.arrayBuffer());const matches=pack.list.filter(x=>/^[^/]+\.mark\.json$/i.test(x.name));if(matches.length!==1)fail();text=decoder.decode(await contents(pack,matches[0],limits.json));}else text=await file.text();
      const snap=check(JSON.parse(text,(k,val)=>{if(["__proto__","prototype","constructor"].includes(k))fail();return val;}));if(v===rev&&s===scope()){show(snap,s,pack);status.textContent="راجع الملف ثم اضغط فتح للتحرير.";}}catch(e){status.textContent=e.message;}};
  group.ontoggle=()=>{if(group.open)refresh().catch(e=>{status.textContent=e.message;});};
  const checkpointOwners=new WeakMap();
  window.MarkDesignerProjects={
    async openCatalogue(id,stillCurrent){
      if(!["studio-table","collection-trio","collection-media"].includes(id))fail();
      const account=scope(),guard=()=>{if(!stillCurrent()||scope()!==account)fail();};
      guard();const res=await fetch("./examples/"+id+".mark.zip",{credentials:"same-origin"});
      if(!res.ok)fail();
      const pack=entries(await res.arrayBuffer()),item=pack.list.find(x=>x.name==="project.mark.json");
      if(!item)fail();
      const snap=check(JSON.parse(decoder.decode(await contents(pack,item,limits.json))));
      guard();await restore(snap,guard,true);
    },
    async captureCurrent(){
      const owner=scope(),snap=await snapshot();if(owner!==scope())throw Error("تغيّر الحساب.");
      checkpointOwners.set(snap,owner);return snap;
    },
    async restoreSnapshot(snap,stillCurrent=()=>true){
      if(!checkpointOwners.has(snap)||checkpointOwners.get(snap)!==scope())throw Error("تغيّر الحساب.");
      const owner=scope();await restore(check(snap),()=>{if(owner!==scope()||!stillCurrent())throw Error("تغيّر الحساب.");});
    },
    async openModel(spec,{parametric=false}={}){
      const account=scope(),snap=check({format:"mark-designer-project",version:1,model:spec,overrides:!parametric});
      await restore(snap,()=>{if(scope()!==account)throw Error("تغيّر الحساب.");});
    },
    async openPhotoTemplate(spec,stillCurrent){
      const account=scope(),snap=check({model:spec,overrides:false,brief:$("brief").value});
      await restore(snap,()=>{if(!stillCurrent()||scope()!==account)fail();},true);
    },
    async downloadCurrent(){
      const account=scope(),snap=await snapshot();if(scope()!==account)throw Error("تغيّر الحساب.");
      await download(new Blob([JSON.stringify(snap)],{type:"application/json"}),filename(snap.model)+".mark.json",snap.model.name);
    }
  };
  setInterval(()=>{if(owner!==scope()){owner=scope();++rev;current=null;inspect.replaceChildren();select.replaceChildren();status.textContent="";if(group.open)refresh().catch(()=>{});}},350);
})();
