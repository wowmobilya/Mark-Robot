"use strict";
const activityByKind=new Map();
let currentActivity=null,activitySerial=0,voiceSequence=0,jobRows=[];
const jobWords={
  ar:["ar","د","ث","مضى","المدة","متبقٍ نحو","الوقت المتبقي قيد التقدير","بانتظار اكتمال المرحلة",name=>"اكتملت ملفات "+name+"، وهي متاحة ضمن أعمالي الأخيرة."],
  en:["en","min","s","Elapsed","Took","About","Estimating the time left","Finishing this stage",name=>"Files for "+name+" are ready in My recent jobs."],
  tr:["tr","dk","sn","Geçen","Süre","Yaklaşık","Kalan süre hesaplanıyor","Bu aşama tamamlanıyor",name=>name+" dosyaları hazır. Son işlerim bölümünde bulabilirsiniz."],
  fr:["fr","min","s","Écoulé","Durée","Environ","Temps restant en calcul","Fin de cette étape",name=>"Les fichiers de "+name+" sont prêts dans Mes derniers travaux."],
  ru:["ru","мин","с","Прошло","Время","Около","Время рассчитывается","Завершение этапа",name=>"Файлы «"+name+"» готовы в последних работах."]
};
const jobWord=()=>jobWords[window.DesignerLanguage?.current?.()]||jobWords.ar;
function loadUiPreference(key,fallback=null){
  try{return JSON.parse(localStorage.getItem("mark-designer.ui."+key))??fallback;}catch{return fallback;}
}
function saveUiPreference(key,value){try{localStorage.setItem("mark-designer.ui."+key,JSON.stringify(value));}catch{}}
let designerVoiceEnabled=loadUiPreference("voice",false),designerNotifyEnabled=loadUiPreference("notifications",false),designerBackgroundPush=loadUiPreference("backgroundPush",false);
function durationWords(seconds){
  const n=Math.max(0,Math.round(seconds)),m=Math.floor(n/60);
  const w=jobWord();return m?m+" "+w[1]+" "+n%60+" "+w[2]:n+" "+w[2];
}
function setVoiceButton(){
  $("voiceToggle").setAttribute("aria-pressed",String(designerVoiceEnabled));
  $("voiceToggle").textContent=designerVoiceEnabled?"كتم صوت مارك":"تفعيل صوت مارك";
}
function speakMark(cue){
  if(!designerVoiceEnabled||!window.MarkDesignerVoice?.hasStatusAudio)return;
  window.MarkDesignerVoice.play(cue).catch(()=>{});
}
function activityStart(kind,message,settings={}){
  const a={key:++activitySerial,kind,message,start:settings.start||Date.now(),eta:settings.eta??null,progress:settings.progress??null,spoken:settings.spoken!==false};
  activityByKind.set(kind,a);currentActivity=a;
  const card=document.querySelector(".mark-job");card.classList.remove("done","failed");card.classList.add("working");
  $("jobTitle").textContent="مارك عم يشتغل";$("jobMessage").textContent=message;$("jobMetrics").hidden=false;$("jobNotice").textContent="";
  if(kind==="export")$("viewJobResults").hidden=true;
  if(a.spoken)speakMark("working");activityTick();return a;
}
function activityTick(){
  const a=currentActivity;if(!a)return;
  const elapsed=Math.max(0,(Date.now()-a.start)/1000);$("jobElapsed").textContent=jobWord()[3]+" "+durationWords(elapsed);
  let remaining=Number.isFinite(a.eta)?Math.max(0,a.eta-(Date.now()-(a.etaAt||a.start))/1000):null;
  if(remaining===null){
    const history=loadUiPreference("timing."+a.kind,[]);
    if(history.length>=2){const sorted=[...history].sort((x,y)=>x-y);remaining=Math.max(0,sorted[Math.floor(sorted.length/2)]-elapsed);}
  }
  $("jobEstimate").textContent=remaining===null?jobWord()[6]:remaining>1?jobWord()[5]+" "+durationWords(remaining):jobWord()[7];
  if(Number.isFinite(a.progress))$("jobProgress").value=Math.min(100,Math.max(0,a.progress));else $("jobProgress").removeAttribute("value");
}
function activityUpdate(a,{message,eta,progress}){
  if(!a||activityByKind.get(a.kind)!==a)return;
  if(typeof message==="string"&&message){a.message=message;if(currentActivity===a)$("jobMessage").textContent=message;}
  if(Number.isFinite(eta)){a.eta=eta;a.etaAt=Date.now();}
  if(Number.isFinite(progress))a.progress=progress;
  if(currentActivity===a)activityTick();
}
function activityEnd(a,message,failed=false,{notify=false,foreground=false}={}){
  if(!a||activityByKind.get(a.kind)!==a)return;
  activityByKind.delete(a.kind);
  if(!failed){const old=loadUiPreference("timing."+a.kind,[]);saveUiPreference("timing."+a.kind,[...old.slice(-5),Math.max(.1,(Date.now()-a.start)/1000)]);}
  if(notify&&!failed)readyNotification(foreground);
  if(currentActivity!==a)return;
  const others=[...activityByKind.values()];
  if(others.length){currentActivity=others.at(-1);$("jobMessage").textContent=currentActivity.message;activityTick();return;}
  currentActivity=null;const card=document.querySelector(".mark-job");card.classList.remove("working","done","failed");card.classList.add(failed?"failed":"done");
  $("jobTitle").textContent=failed?"تعذّر إكمال العمل":"أنهى مارك العمل";$("jobMessage").textContent=message;
  $("jobMetrics").hidden=false;$("jobProgress").value=failed?0:100;$("jobElapsed").textContent=jobWord()[4]+" "+durationWords((Date.now()-a.start)/1000);$("jobEstimate").textContent="";
  if(!failed&&a.spoken)speakMark("ready");
}
async function readyNotification(foreground=false,body="حزمة الموديل جاهزة. افتح أعمالي الأخيرة لتنزيلها."){
  if(!designerNotifyEnabled||(designerBackgroundPush&&!foreground)||!("Notification" in window)||Notification.permission!=="granted")return;
  const title="مارك ديزاينر",options={body,data:{type:"designer-complete"},tag:"mark-designer-ready",icon:new URL("./mark-face.svg",location.href).href};
  try{
    const registration=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();
    if(registration)await registration.showNotification(title,options);
    else{const n=new Notification(title,options);n.onclick=()=>{window.focus();document.querySelector(".recent-jobs").scrollIntoView();};}
  }catch{$("jobNotice").textContent="حزمة الموديل متاحة ضمن أعمالي الأخيرة.";}
}
function setNotificationButton(){
  const on=designerNotifyEnabled&&"Notification" in window&&Notification.permission==="granted";
  $("notifyToggle").setAttribute("aria-pressed",String(on));$("notifyToggle").textContent=on?"إيقاف تنبيهات الإنجاز":"تنبيهات الإنجاز";
}
async function toggleNotifications(){
  if(designerNotifyEnabled&&"Notification" in window&&Notification.permission==="granted"){
    try{if(designerBackgroundPush||window.MarkDesignerStatic?.active){const ok=window.MarkDesignerStatic?.active?await window.MarkDesignerStatic.backgroundOptIn(false):await window.MarkDesignerPush?.disable();if(ok===false&&!window.MarkDesignerStatic?.active)throw Error();}}
    catch{$("jobNotice").textContent="تعذّر إيقاف تنبيه الخلفية. أعد المحاولة عند الاتصال.";return;}
    designerNotifyEnabled=designerBackgroundPush=false;saveUiPreference("notifications",false);saveUiPreference("backgroundPush",false);setNotificationButton();$("jobNotice").textContent="أُوقفت تنبيهات الإنجاز.";return;
  }
  try{
    if(!window.isSecureContext||!("Notification" in window)||typeof Notification.requestPermission!=="function"){
      const appleTouch=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
      throw Error(appleTouch?"التنبيهات غير متاحة هنا. أضف مارك إلى الشاشة الرئيسية، وافتحه منها ثم جرّب تفعيل التنبيهات. ستبقى حالة العمل ظاهرة داخل المصمّم.":"يعرض مارك حالة العمل داخل الصفحة. يحتاج تنبيه الجهاز إلى متصفح يدعم الإشعارات.");
    }
    const permission=await (window.parent.location.origin===location.origin?window.parent.Notification:Notification).requestPermission();
    if(permission!=="granted")throw Error(permission==="denied"?"تنبيهات الجهاز محجوبة. يمكنك تعديل الإذن من إعدادات المتصفح.":"يمكنك تفعيل تنبيهات الإنجاز لاحقاً.");
    designerNotifyEnabled=true;saveUiPreference("notifications",true);setNotificationButton();
    try{designerBackgroundPush=Boolean(window.MarkDesignerStatic?.active?await window.MarkDesignerStatic.backgroundOptIn(true):await window.MarkDesignerPush?.enable());}catch{designerBackgroundPush=false;}
    saveUiPreference("backgroundPush",designerBackgroundPush);
    $("jobNotice").textContent=designerBackgroundPush?(window.MarkDesignerStatic?.active?"سيعرض المتصفح تنبيه الإنجاز بعد إغلاق صفحة المصمّم إذا سمح النظام بإكمال العمل في الخلفية.":"فُعّلت تنبيهات اكتمال الموديل في الخلفية على هذا الجهاز."):"ستصلك تنبيهات الإنجاز أثناء تشغيل الصفحة.";
  }catch(e){$("jobNotice").textContent=e.message;}
}
function initActivity(){
  const voice=window.MarkDesignerVoice;
  $("voiceToggle").hidden=!voice?.hasStatusAudio;
  const guidance=$("guideVoice");guidance.hidden=false;
  const materials=document.createElement("button");materials.type="button";materials.className="secondary";materials.id="materialGuideVoice";
  const labels={ar:["دليل الرسم بصوت مارك","دليل مواد التجميع بصوت مارك","راجع أبعاد القطع بالمليمتر، ثم مواضعها وكميات المواد قبل التجميع. التسجيل غير متاح هنا."],en:["Drawing guide","Assembly materials guide","Review the part dimensions, positions and material quantities before assembly. The recording is unavailable here."]};
  const label=()=>labels[window.DesignerLanguage?.current?.()]||labels.en;
  function refreshLabels(){guidance.textContent=label()[0];materials.textContent=label()[1];}
  refreshLabels();guidance.after(materials);$("studioLanguage")?.addEventListener("change",refreshLabels);
  for(const [button,topic] of [[guidance,"cad"],[materials,"materials"]])button.onclick=async()=>{
    if(!await voice?.guide?.(topic))$("jobNotice").textContent=label()[2];
  };
  window.addEventListener("mark-designer-voice-start",()=>{document.querySelector(".mark-job").classList.add("speaking");$("guideVoice").textContent="إيقاف الدليل الصوتي";});
  window.addEventListener("mark-designer-voice-end",()=>{document.querySelector(".mark-job").classList.remove("speaking");$("guideVoice").textContent="دليل مارك الصوتي";});
  setVoiceButton();setNotificationButton();$("notifyToggle").onclick=async()=>{$("notifyToggle").disabled=true;try{await toggleNotifications();}finally{$("notifyToggle").disabled=false;}};
  $("voiceToggle").onclick=()=>{
    designerVoiceEnabled=!designerVoiceEnabled;saveUiPreference("voice",designerVoiceEnabled);setVoiceButton();
    if(!designerVoiceEnabled){window.MarkDesignerVoice?.stop?.();++voiceSequence;document.querySelector(".mark-job").classList.remove("speaking");}
    else{if(currentActivity)speakMark("working");$("jobNotice").textContent="سيستخدم مارك صوته المعتمد عند توفر التسجيل.";}
  };
  window.addEventListener("pagehide",()=>window.MarkDesignerVoice?.stop?.());
  setInterval(activityTick,1000);
}

const phases={cancelled:"أُلغي تجهيز الملفات",queued:"بانتظار بدء المعالجة",running:"جارٍ تجهيز ملفات الموديل",succeeded:"جاهز للتنزيل",failed:"تعذّر إكمال العمل",completed:"جاهز للتنزيل",processing:"جارٍ تجهيز ملفات الموديل"};
const finishedJob=j=>["succeeded","completed","ready","failed","error","cancelled"].includes(j.status);
let jobsTimer,jobWatch=null,refreshVersion=0;
function dateMs(value){
  if(typeof value==="number")return value<1e12?value*1000:value;
  if(typeof value!=="string")return NaN;
  return Date.parse(/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value)?value.replace(" ","T")+"Z":value);
}
function jobLabel(j){return j.name||j.label||j.model_name||"موديل الأثاث";}
function fileName(label){return (String(label).replace(/[\\/:*?"<>|]/g,"-").trim()||"Mark-Designer")+".zip";}
async function downloadJob(j){
  const scope=designerFilingScope();
  const res=await api("jobs/"+encodeURIComponent(j.id)+"/download"),bundle=await res.blob(),url=URL.createObjectURL(bundle),a=document.createElement("a");
  a.href=url;a.download=fileName(jobLabel(j));setTimeout(()=>URL.revokeObjectURL(url),30000);await downloadLink(a,jobLabel(j),bundle,scope);
}
// Deleting takes three deliberate steps: open the card options, choose delete, then confirm.
let jobRemoval=null;
function jobIcon(path){
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg"),line=document.createElementNS(svg.namespaceURI,"path");
  svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");line.setAttribute("d",path);svg.append(line);return svg;
}
function setJobRemoval(next,focus){
  jobRemoval=next;drawJobs();
  if(focus)[...$("jobList").querySelectorAll("[data-job-key]")].find(node=>node.dataset.jobKey===focus)?.focus({preventScroll:true});
}
function jobRemovalControls(j,row,download){
  const actions=document.createElement("div"),step=jobRemoval?.id===j.id?jobRemoval.step:"";
  actions.className="job-actions";actions.dataset.jobActions=j.id;row.classList.toggle("job-removing",step==="confirm");
  const button=(key,label,icon,action,text="")=>{
    const b=document.createElement("button");b.type="button";b.dataset.jobKey=j.id+":"+key;b.title=label;b.setAttribute("aria-label",label);
    b.className="secondary job-"+key+(text?"":" job-icon");b.append(text||jobIcon(icon));b.onclick=action;return b;
  };
  if(step==="confirm"){
    const ask=document.createElement("span");ask.className="job-ask";ask.setAttribute("role","status");ask.textContent="حذف العمل وملفاته نهائياً؟";
    // Cancel takes the place of the previous button, so a double tap can only cancel.
    const keep=button("keep","إلغاء الحذف","m6 6 12 12M18 6 6 18",()=>setJobRemoval(null,j.id+":more"));
    const yes=button("confirm","تأكيد الحذف","m5 13 4 4L19 7",()=>removeJob(j.id));
    keep.disabled=yes.disabled=!!jobRemoval.busy;actions.append(ask,keep,yes);return actions;
  }
  if(step==="offer")actions.append(button("delete","حذف","",()=>setJobRemoval({id:j.id,step:"confirm"},j.id+":keep"),"حذف"));
  else if(download)actions.append(download);
  const more=button("more","خيارات العمل","M5 12h.01M12 12h.01M19 12h.01",()=>setJobRemoval(step?null:{id:j.id,step:"offer"},j.id+(step?":more":":delete")));
  more.setAttribute("aria-expanded",String(!!step));actions.append(more);return actions;
}
async function removeJob(id){
  if(jobRemoval?.id!==id||jobRemoval.step!=="confirm"||jobRemoval.busy)return;
  setJobRemoval({...jobRemoval,busy:true});
  try{
    await api("jobs/"+encodeURIComponent(id)+"/delete",jsonPost({}));
    jobRows=jobRows.filter(row=>row.id!==id);$("jobNotice").textContent="حُذف العمل وملفاته.";
    setJobRemoval(null);$("refreshJobs").focus({preventScroll:true});
  }catch(e){$("jobNotice").textContent=e.status===404||e.status===409?e.message:"تعذّر حذف العمل. حدّث القائمة وأعد المحاولة.";setJobRemoval(null,id+":more");}
  await refreshJobs({resume:false});
}
function initJobRemoval(){
  document.addEventListener("click",e=>{
    if(!jobRemoval||jobRemoval.busy||e.target.closest?.("[data-job-actions]")?.dataset.jobActions===jobRemoval.id)return;
    setJobRemoval(null);
  });
  document.addEventListener("keydown",e=>{
    if(e.key!=="Escape"||!jobRemoval||jobRemoval.busy)return;
    e.preventDefault();e.stopImmediatePropagation();setJobRemoval(null,jobRemoval.id+":more");
  },true);
}
function drawJobs(){
  const list=$("jobList"),focused=list.contains(document.activeElement)?document.activeElement.dataset.jobKey:"";
  if(jobRemoval&&!jobRows.some(j=>j.id===jobRemoval.id&&finishedJob(j)))jobRemoval=null;
  drawJobRows(list);
  if(focused)[...list.querySelectorAll("[data-job-key]")].find(node=>node.dataset.jobKey===focused)?.focus({preventScroll:true});
}
function drawJobRows(list){
  list.replaceChildren();
  if(!jobRows.length){const p=document.createElement("p");p.className="job-empty";p.textContent="تظهر هنا ملفات الموديلات بعد إرسالها للتجهيز.";list.append(p);return;}
  for(const j of jobRows.slice(0,30)){
    const row=document.createElement("div"),info=document.createElement("div"),title=document.createElement("strong"),detail=document.createElement("small");
    row.className="job-row";title.textContent=jobLabel(j);
    const ts=dateMs(j.created_at),stamp=Number.isFinite(ts)?new Date(ts).toLocaleString(jobWord()[0],{dateStyle:"short",timeStyle:"short"}):"";
    // Separate text nodes, so the page translation finds each fixed phrase.
    [phases[j.status]||j.status,stamp,j.error].filter(Boolean).forEach((text,i)=>{if(i)detail.append(" · ");detail.append(text);});info.append(title,detail);row.append(info);
    if(!finishedJob(j)){
      const button=document.createElement("button");button.className="secondary";button.type="button";button.textContent="إلغاء";
      button.onclick=async()=>{button.disabled=true;try{await cancelDesignerExport(j.id);}catch(e){$("jobNotice").textContent=e.message;}finally{button.disabled=false;}};
      row.append(button);
    }
    let download=null;
    if(finishedJob(j)&&!["failed","error","cancelled"].includes(j.status)){
      const button=download=document.createElement("button");button.dataset.jobKey=j.id+":download";button.className="secondary";button.type="button";button.textContent="تنزيل ZIP";
      button.onclick=async()=>{button.disabled=true;try{await downloadJob(j);}catch(e){$("jobNotice").textContent=e.message;}finally{button.disabled=false;}};
    }
    if(finishedJob(j))row.append(jobRemovalControls(j,row,download));
    list.append(row);
  }
}
let exportOperation=null,exportLabel="";
function syncExportButton(){
  const b=$("export");if(!b)return;
  if(exportOperation?.run){b.disabled=false;return;}
  if(!exportLabel)exportLabel=b.textContent;
  b.textContent=exportOperation?(exportOperation.cancelling?"جارٍ الإلغاء…":"إلغاء تجهيز الملفات"):exportLabel;
  b.setAttribute("aria-pressed",String(!!exportOperation));b.disabled=!!exportOperation?.cancelling;
}
function beginExportOperation(id,a){
  const b=$("export");if(!exportLabel)exportLabel=b.textContent;
  const op={id,activity:a,sent:false,cancelling:false,run:null,started:false};
  if(window.MarkRun){
    op.run=MarkRun.start(b,{label:"export",confirmCancel:true,onCancel:async()=>{
      try{await cancelDesignerExport(id);}
      catch(error){op.run?.fail(error.message);op.run=null;syncExportButton();$("jobNotice").textContent=error.message;}
    }});
  }
  exportOperation=op;syncExportButton();return op;
}
function endedExport(id,state="end",message){
  if(exportOperation?.id===id){
    const handle=exportOperation.run;exportOperation=null;
    if(handle)handle[state](message);else syncExportButton();
  }
}
function showCancelled(a,id){
  if(jobWatch?.id===id)jobWatch=null;
  if(a&&activityByKind.get(a.kind)===a){
    activityByKind.delete(a.kind);
    if(currentActivity===a){
      currentActivity=null;const card=document.querySelector(".mark-job");card.classList.remove("working","done","failed");
      $("jobTitle").textContent="أُلغي العمل";$("jobMessage").textContent=phases.cancelled;$("jobMetrics").hidden=true;
    }
  }
  endedExport(id,"cancelled",phases.cancelled);$("status").textContent=phases.cancelled;
}
async function cancelDesignerExport(id=exportOperation?.id){
  if(!id)return;
  const op=exportOperation?.id===id?exportOperation:null;
  if(op?.cancelling)return;
  if(op){op.cancelling=true;syncExportButton();}
  try{
    const j=op&&!op.sent?{id,status:"cancelled"}:op?.stopLocal?(op.stopLocal(),{id,status:"cancelled"}):(await(await api("jobs/"+encodeURIComponent(id)+"/cancel",jsonPost({}))).json()).job;
    if(j?.status==="cancelled"){
      showCancelled(op?.activity||((jobWatch?.id===id)&&jobWatch.activity),id);
      DesignerLearning.settle([j]);jobRows=jobRows.map(row=>row.id===id?{...row,...j}:row);drawJobs();
    }else if(j&&(op||jobWatch?.id===id)){
      if(op){op.cancelling=false;if(!jobWatch||jobWatch.id!==id)jobWatch={id,activity:op.activity,download:true};}
      trackJob(j);
    }
    await refreshJobs({resume:false});
  }catch(e){if(op){op.cancelling=false;syncExportButton();}throw e;}
}
function trackJob(j,userInitiated=false,download=false){
  let a=jobWatch?.activity;
  if(!jobWatch||jobWatch.id!==j.id){
    const start=dateMs(j.started_at||j.created_at);
    a=activityStart("export",phases[j.status]||"جارٍ تجهيز الموديل",{start:Number.isFinite(start)?start:Date.now(),spoken:userInitiated});
    jobWatch={id:j.id,activity:a,download};
  }
  if(!finishedJob(j)&&!exportOperation){const resumed=beginExportOperation(j.id,a);resumed.sent=true;}
  if(j.status==="cancelled"){showCancelled(a,j.id);return;}
  const operation=exportOperation;
  if(operation?.id===j.id&&operation.run){
    if(!operation.started&&["running","processing","completed","succeeded"].includes(j.status)){operation.started=true;operation.run.started();}
    if(operation.started&&Number.isFinite(j.progress))operation.run.progress(j.progress,Number.isFinite(j.eta_seconds)?j.eta_seconds:undefined);
  }
  activityUpdate(a,{message:j.message||phases[j.status],progress:j.progress,eta:j.eta_seconds});
  if(!finishedJob(j))return;
  const failed=["failed","error"].includes(j.status),done=jobWatch;jobWatch=null;endedExport(j.id,failed?"fail":"end",failed?j.error:undefined);
  activityEnd(a,failed?(j.error||"تعذّر تجهيز ملفات الموديل."):jobWord()[8](jobLabel(j)),failed,{notify:!failed,foreground:j.runner==="document"});
  if(!failed)$("viewJobResults").hidden=false;
  if(!failed&&done.download)downloadJob(j).catch(()=>{$("jobNotice").textContent="يمكن تنزيل الحزمة من أعمالي الأخيرة.";});
}
async function refreshJobs({showError=false,resume=true}={}){
  const version=++refreshVersion;
  try{
    const data=await(await api("jobs")).json();
    if(version!==refreshVersion)return;
    jobRows=Array.isArray(data.jobs)?data.jobs:[];DesignerLearning.confirmWorkshop();DesignerLearning.settle(jobRows);drawJobs();
    if(jobWatch){
      const watched=jobRows.find(j=>j.id===jobWatch.id);
      if(watched)trackJob(watched);
      else{
        const watchedId=jobWatch.id;
        try{const response=await(await api("jobs/"+encodeURIComponent(watchedId))).json();if(version===refreshVersion&&response.job)trackJob(response.job);}
        catch(error){
          if(version===refreshVersion&&error.status===404&&jobWatch?.id===watchedId){
            const a=jobWatch.activity;jobWatch=null;endedExport(watchedId,"fail");activityEnd(a,"لم يُسجّل طلب التصدير. يمكنك إرساله مجددًا.",true);
          }else throw error;
        }
      }
    }else if(resume&&!exportOperation){
      const active=jobRows.find(j=>!finishedJob(j));
      if(active)trackJob(active);
    }
  }catch(e){
    if(version!==refreshVersion)return;
    if(showError||!jobRows.length){
      $("jobList").replaceChildren();const p=document.createElement("p");p.className="job-empty";
      p.textContent="تعذّر تحميل الأعمال. اضغط تحديث لإعادة الاتصال."; $("jobList").append(p);
    }
  }finally{
    if(version===refreshVersion){
      clearTimeout(jobsTimer);
      if(jobWatch||jobRows.some(j=>!finishedJob(j)))jobsTimer=setTimeout(()=>refreshJobs(),document.hidden?8000:1800);
    }
  }
}
async function queueExport(spec){
  if(window.MarkDesignerCNC)spec.cnc_review=MarkDesignerCNC.analyze(spec);
  if(exportOperation)throw Error("يوجد تصدير جارٍ.");
  const learningScope=DesignerLearning.scope();
  const a=activityStart("export","جارٍ إرسال الموديل للتجهيز.");
  document.querySelector(".mark-job").scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"instant":"smooth"});
  const op=beginExportOperation(crypto.randomUUID(),a);
  try{
    // Give the UI one event turn before enqueue; cancellation can win before any request leaves.
    await new Promise(resolve=>setTimeout(resolve,0));if(op.cancelling||exportOperation!==op)throw Error(phases.cancelled);
    op.sent=true;
    const payload=jsonPost({request_id:op.id,model:spec});
    let response;
    try{response=await(await api("jobs",payload)).json();}
    catch(error){
      if(error.status||op.cancelling||exportOperation!==op)throw error;
      // An interrupted POST may already be durable. The request ID makes retry idempotent.
      response=await(await api("jobs",payload)).json();
    }
    const j=response.job;
    if(!j?.id||j.id!==op.id)throw Error("تعذّر تأكيد معرّف العمل. حدّث قائمة الأعمال.");
    if(j.status==="cancelled"){showCancelled(a,op.id);throw Error(phases.cancelled);}
    if(op.cancelling||exportOperation!==op)throw Error(phases.cancelled);
    if(j.runner==="service")$("jobNotice").textContent="تسلّم المتصفح العمل في الخلفية. يمكنك مغادرة الصفحة. إذا أوقف النظام المتصفح، افتح مارك لاستئناف العمل.";
    if(j.runner==="document")$("jobNotice").textContent="أبقِ صفحة المصمّم مفتوحة أثناء التجهيز على هذا الجهاز.";
    DesignerLearning.remember(learningScope,j.id,spec);DesignerLearning.settle([j]);
    jobWatch={id:j.id,activity:a,download:true};
    jobRows=[j,...jobRows.filter(x=>x.id!==j.id)];drawJobs();trackJob(j);
    await refreshJobs();return true;
  }catch(e){
    if(op.cancelling||exportOperation!==op)throw e;
    if(e.status===404||e.status===405){return directExport(spec,a,learningScope,op);}
    // A lost response may mean the submission committed. Reconcile the same request ID.
    try{
      const j=(await(await api("jobs/"+op.id)).json()).job;
      if(j?.id===op.id){jobWatch={id:j.id,activity:a,download:true};trackJob(j);await refreshJobs();return true;}
    }catch{}
    if(!e.status&&op.sent){
      jobWatch={id:op.id,activity:a,download:true};
      activityUpdate(a,{message:"بانتظار الاتصال للتحقق من طلب التصدير."});
      refreshJobs();throw e;
    }
    activityEnd(a,e.message,true);endedExport(op.id,"fail",e.message);refreshJobs();throw e;
  }
}
async function directExport(spec,a,learningScope,op){
  const filingScope=designerFilingScope();
  let worker;
  try{
    worker=new Worker(new URL("./offline/export-worker.js",document.baseURI));op.run?.started();
    const blob=await new Promise((resolve,reject)=>{
      op.stopLocal=()=>{worker.terminate();reject(Error(phases.cancelled));};
      worker.onmessage=e=>{if(e.data.blob)resolve(e.data.blob);else if(e.data.error)reject(Error(e.data.error));else{activityUpdate(a,{progress:e.data.progress});op.run?.progress(e.data.progress);}};
      worker.onerror=()=>reject(Error("تعذّر تجهيز الحزمة."));worker.postMessage(spec);
    });
    if(op.cancelling)throw Error(phases.cancelled);
    const url=URL.createObjectURL(blob),link=document.createElement("a");
    DesignerLearning.remember(learningScope,op.id,spec);DesignerLearning.settle([{id:op.id,status:"succeeded"}]);
    link.href=url;link.download=fileName(spec.name);setTimeout(()=>URL.revokeObjectURL(url),30000);await downloadLink(link,spec.name,blob,filingScope);
    activityEnd(a,"اكتملت حزمة "+spec.name+" وبدأ تنزيلها.",false,{notify:true,foreground:true});return false;
  }catch(e){if(!op.cancelling){activityEnd(a,e.message,true);endedExport(op.id,"fail",e.message);}throw e;}
  finally{worker?.terminate();if(!op.cancelling)endedExport(op.id);}
}
function initJobs(){
  $("export").addEventListener("click",e=>{
    if(!exportOperation||exportOperation.run)return;e.preventDefault();e.stopImmediatePropagation();
    cancelDesignerExport().catch(err=>$("jobNotice").textContent=err.message);
  },true);
  window.addEventListener("mark-designer-static",async()=>{try{const pref=await window.MarkDesignerStatic.notificationPreferences();designerBackgroundPush=pref.background;designerNotifyEnabled=pref.enabled;setNotificationButton();}catch{}});
  initActivity();initJobRemoval();$("viewJobResults").onclick=()=>document.querySelector(".recent-jobs").scrollIntoView({block:"start"});$("refreshJobs").onclick=()=>refreshJobs({showError:true});
  window.addEventListener("pageshow",()=>refreshJobs());
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshJobs();});
  refreshJobs();
}








