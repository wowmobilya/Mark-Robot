"use strict";
let tracedPoints=[];
let autoTraceActive=false;
let isolationVersion=0,cutoutUrl="";

function clearCutout(){
  isolationVersion++;
  if(cutoutUrl)URL.revokeObjectURL(cutoutUrl);
  cutoutUrl="";
  const preview=$("traceCutout");
  if(preview){preview.hidden=true;preview.querySelector("img").removeAttribute("src");preview.querySelector("a").removeAttribute("href");}
  for(const id of ["traceMask","traceAuto"])if($(id))$(id).disabled=false;
}

function setupAutoOutline(){
  const button=document.createElement("button");
  button.id="traceAuto";button.type="button";button.className="secondary";
  button.textContent="استخراج حدود القطعة";$("traceStart").before(button);
  const ai=button.cloneNode(false);ai.id="traceMask";ai.textContent="عزل القطعة بالذكاء";ai.title="ينزّل نموذج عزل بحجم 4.6 ميغابايت عند أول استخدام";button.after(ai);
  const size=document.createElement("fieldset");size.id="traceCalibration";size.hidden=true;
  const legend=document.createElement("legend");legend.textContent="أدخل القياس الحقيقي للقطعة بعد مراجعة المحيط";size.append(legend);
  for(const [id,title] of [["traceWidth","العرض بالملّيمتر"],["traceLength","الطول بالملّيمتر"]]){
    const label=document.createElement("label"),input=document.createElement("input");
    input.type="number";input.id=id;input.step="any";input.min=".01";input.max="100000";label.textContent=title;
    label.append(input);size.append(label);
  }
  const depthLabel=document.createElement("label"),depth=document.createElement("input");
  depthLabel.textContent="سماكة أو عمق البثق المقاس (مم)";depth.id="traceDepth";depth.type="number";depth.min=".01";depth.step="any";
  depthLabel.append(depth);size.append(depthLabel);
  legend.textContent="أدخل العرض الحقيقي والسماكة. اترك الارتفاع فارغاً للحفاظ على تناسب الصورة. الصورة ترسم المحيط الظاهر فقط.";
  $("traceStatus").before(size);
  const preview=document.createElement("figure"),cutoutImage=document.createElement("img"),save=document.createElement("a");
  preview.id="traceCutout";preview.hidden=true;preview.style.margin="0";
  cutoutImage.alt="القطعة بعد إزالة الخلفية";cutoutImage.style.cssText="display:block;max-inline-size:100%;max-block-size:34vh;object-fit:contain;margin-inline:auto";
  save.className="text-button";save.textContent="تنزيل الصورة المعزولة (PNG)";save.download="Mark-cutout.png";
  preview.append(cutoutImage,save);$("traceStatus").after(preview);
  setupCadProfileTransfer();
  $("tracePart").addEventListener("change",resetTrace);
  document.addEventListener("designer-scope-change",resetTrace);
  window.addEventListener("pagehide",clearCutout);
  let publishedFor=null;
  save.addEventListener("click",async event=>{
    event.preventDefault();
    if(!publishedFor?.()){clearCutout();return;}
    try{await downloadLink(save,$("name").value);}catch(error){$("traceStatus").textContent=error.message;}
  });
  async function detect(useModel){
    const image=$("photo"),source=image.currentSrc||image.src,selected=$("tracePart").value;
    clearCutout();const version=isolationVersion,actor=window.DesignerLearning?.scope?.(),photoVersion=selectionVersion;
    const samePhoto=()=>version===isolationVersion&&photoVersion===selectionVersion&&actor===window.DesignerLearning?.scope?.()&&image.isConnected&&source===(image.currentSrc||image.src);
    const current=()=>samePhoto()&&selected===$("tracePart").value&&!$("traceStart").hidden;
    try {
      if(!image.naturalWidth || (!useModel&&!selected))throw Error("أضف صورة أمامية لقطعة واحدة وحدّد القطعة أولاً.");
      let outline;
      if(useModel){
        if(typeof globalThis.MarkDesignerMask?.segment!=="function")throw Error("نموذج العزل غير متاح. استخدم استخراج الحدود أو التتبّع اليدوي.");
        ai.disabled=true;button.disabled=true;$("traceStatus").textContent="جارٍ عزل القطعة على الجهاز…";
        const mask=await globalThis.MarkDesignerMask.segment(image);
        if(!current())return;
        const blob=await globalThis.MarkDesignerMask.cutout(image,mask);
        if(!current())return;
        publishedFor=samePhoto;cutoutUrl=URL.createObjectURL(blob);cutoutImage.src=cutoutUrl;save.href=cutoutUrl;preview.hidden=false;
        if(!selected){$("traceStatus").textContent="الصورة المعزولة جاهزة. اختر قطعة لتتبّع محيطها.";return;}
        try{outline=MarkAutoOutline.fromMask(mask);}
        catch{
          $("traceStatus").textContent="الصورة المعزولة جاهزة. يحتاج رسم القطعة إلى محيط واحد مغلق بلا ثقوب. يمكنك بدء التتبّع اليدوي.";
          return;
        }
      }else outline=MarkAutoOutline.fromImage(image);
      $("traceStart").click();autoTraceActive=true;tracedPoints=outline;
      size.hidden=false;button.hidden=true;ai.hidden=true;$("traceUndo").hidden=true;
      $("traceWidth").value="";$("traceLength").value="";paintTrace();
    } catch(error) { if(current())$("traceStatus").textContent=error.message; }
    finally{if(version===isolationVersion){ai.disabled=false;button.disabled=false;}}
  }
  button.onclick=()=>detect(false);ai.onclick=()=>detect(true);
}
function setupCadProfileTransfer(){
  const button=(id,text)=>{const b=document.createElement("button");b.type="button";b.id=id;b.className="secondary";b.textContent=text;return b;};
  const output=button("traceExportCad","تصدير محيط القطعة المحددة إلى Mark CAD");
  const select=button("traceImportCad","استيراد محيط من ملف Mark CAD"),file=document.createElement("input");
  file.type="file";file.accept=".markcad.json,.json";file.hidden=true;
  const choice=document.createElement("select"),apply=button("traceUseCad","تطبيق المحيط على القطعة المحددة");
  choice.setAttribute("aria-label","المحيط المستورد");choice.hidden=apply.hidden=true;
  let pending=[],revision=0;
  const clear=()=>{revision++;pending=[];choice.replaceChildren();choice.hidden=apply.hidden=true;file.value="";};
  document.addEventListener("designer-scope-change",clear);window.addEventListener("pagehide",clear);
  output.onclick=async()=>{
    try{
      const part=model().parts.find(p=>p.id===$("pieceId").value);
      const data=MarkPhotoCad.project(part,$("name").value),blob=new Blob([JSON.stringify(data)],{type:"application/json"});
      const link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download="photo-profile.markcad.json";
      try{await downloadLink(link,data.name,blob);}finally{setTimeout(()=>URL.revokeObjectURL(link.href),30000);}
    }catch(e){$("pieceStatus").textContent=e.message;}
  };
  select.onclick=()=>{clear();file.click();};
  file.onchange=async()=>{
    const picked=file.files[0],version=revision;if(!picked)return;
    try{
      if(picked.size>2000000)throw Error("ملف CAD أكبر من الحد المسموح.");
      const imported=MarkPhotoCad.profiles(JSON.parse(await picked.text()));
      if(version!==revision)return;
      if(!imported.length)throw Error("الملف لا يحتوي على محيط قابل للنقل.");
      pending=imported;for(const [i,p] of pending.entries())choice.add(new Option(p.name+" · "+p.thickness+" مم",String(i)));
      choice.hidden=apply.hidden=false;
    }catch(e){if(version===revision)$("pieceStatus").textContent=e.message;}
  };
  apply.onclick=()=>{
    const profile=pending[Number(choice.value)],parts=structuredClone(model().parts),part=parts.find(p=>p.id===$("pieceId").value);
    if(!part||!profile)return;
    const x=Math.min(...part.outline.map(p=>p[0])),y=Math.min(...part.outline.map(p=>p[1]));
    part.outline=profile.outline.map(([u,v])=>[x+u,y+v]);part.thickness=profile.thickness;
    customParts=parts;clear();updateGeometry(true);$("review").checked=false;tab(true);
  };
  $("pieceStatus").before(output,select,file,choice,apply);
}
function resetTrace(){
  clearCutout();
  autoTraceActive=false;
  if($("traceCalibration"))$("traceCalibration").hidden=true;
  if($("traceAuto"))$("traceAuto").hidden=false;
  if($("traceMask"))$("traceMask").hidden=false;
  tracedPoints=[];$("traceCanvas").hidden=true;
  for(const k of ["traceUndo","traceCancel","traceApply"])$(k).hidden=true;
  $("tracePart").disabled=false;$("traceStart").hidden=false;$("traceStatus").textContent="";
}
function traceList(parts){
  resetTrace();const selected=$("tracePart").value;
  $("tracePart").replaceChildren(...parts.map(item=>new Option(item.id,item.id)));
  if(parts.some(item=>item.id===selected))$("tracePart").value=selected;
}
function paintTrace(){
  const canvas=$("traceCanvas");if(canvas.hidden)return;
  const {width,height}=canvas.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  const ctx=canvas.getContext("2d");ctx.scale(dpr,dpr);ctx.strokeStyle="#e6bc75";ctx.lineWidth=2;ctx.fillStyle="#e6bc75";
  const box=imageBox(width,height);
  const pts=tracedPoints.map(([x,y])=>[box.x+x*box.w,box.y+y*box.h]);
  if(pts.length){ctx.beginPath();ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);if(autoTraceActive)ctx.closePath();ctx.stroke();}
  for(const p of pts){ctx.beginPath();ctx.arc(...p,4,0,Math.PI*2);ctx.fill();}
  $("traceStatus").textContent=autoTraceActive ? "عاين الحدّ المستخرج على الصورة وأدخل القياسين الفعليين، ثم اضغط تطبيق المحيط." : "عدد نقاط المحيط: "+pts.length;
}
function imageBox(width,height){
  const picture=$("photo"),scale=Math.min(width/picture.naturalWidth,height/picture.naturalHeight);
  const w=picture.naturalWidth*scale,h=picture.naturalHeight*scale;
  return {x:(width-w)/2,y:(height-h)/2,w,h};
}
function traceInit(){
  setupAutoOutline();
  $("traceStart").onclick=()=>{
    if(!$("photo").naturalWidth||!$("tracePart").value){$("traceStatus").textContent="أضف الصورة وحدّد القطعة أولاً.";return;}
    $("traceAuto").hidden=true;$("traceMask").hidden=true;tracedPoints=[];$("traceCanvas").hidden=false;$("tracePart").disabled=true;$("traceStart").hidden=true;
    for(const k of ["traceUndo","traceCancel","traceApply"])$(k).hidden=false;
    $("traceCalibration").hidden=false;for(const id of ["traceWidth","traceLength","traceDepth"])$(id).value="";
    paintTrace();
  };
  $("traceCanvas").onpointerdown=e=>{
    if(autoTraceActive)return;
    const rect=e.currentTarget.getBoundingClientRect(),box=imageBox(rect.width,rect.height);
    const x=(e.clientX-rect.left-box.x)/box.w,y=(e.clientY-rect.top-box.y)/box.h;
    if(x>=0&&x<=1&&y>=0&&y<=1&&tracedPoints.length<512){tracedPoints.push([x,y]);paintTrace();}
  };
  $("traceUndo").onclick=()=>{tracedPoints.pop();paintTrace();};$("traceCancel").onclick=resetTrace;
  window.addEventListener("resize",paintTrace);
  $("traceApply").onclick=()=>{
    try{
      if(tracedPoints.length<3)throw Error("حدّد ثلاث نقاط على الأقل.");
      const bounds=pts=>({lo:[0,1].map(i=>Math.min(...pts.map(v=>v[i]))),hi:[0,1].map(i=>Math.max(...pts.map(v=>v[i])))});
      const orig=bounds(tracedPoints),parts=structuredClone(model().parts),part=parts.find(v=>v.id===$("tracePart").value),target=bounds(part.outline);
      if(orig.hi.some((v,i)=>v-orig.lo[i]<.001))throw Error("يجب أن يحيط المسار بمساحة قابلة للقياس.");
      const width=$("traceWidth").valueAsNumber,depth=$("traceDepth").valueAsNumber;
      const height=$("traceLength").value===""?width*(orig.hi[1]-orig.lo[1])*$("photo").naturalHeight/((orig.hi[0]-orig.lo[0])*$("photo").naturalWidth):$("traceLength").valueAsNumber;
      if([width,height,depth].some(mm=>!Number.isFinite(mm)||mm<.01||mm>100000))throw Error("أدخل العرض الحقيقي والسماكة المقاسة بالمليمتر.");
      target.hi=[target.lo[0]+width,target.lo[1]+height];part.thickness=depth;
      part.outline=tracedPoints.map(pt=>pt.map((v,i)=>{
        const u=(v-orig.lo[i])/(orig.hi[i]-orig.lo[i]);
        return Number((target.lo[i]+(target.hi[i]-target.lo[i])*(i===1?1-u:u)).toFixed(4));
      }));
      customParts=parts;updateGeometry(true);$("review").checked=false;tab(true);$("status").textContent="طُبّق محيط الصورة على القطعة. راجع المنظور وأبعاد القطع المتصلة.";
    }catch(e){$("traceStatus").textContent=e.message;}
  };
}

