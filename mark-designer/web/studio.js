"use strict";
(() => {
  const $=id=>document.getElementById(id);
  const form=$("design"), main=document.querySelector("main");
  const original=document.querySelector("header .identity img");
  const rail=document.createElement("aside");rail.className="studio-rail";
  const brand=document.createElement("div");brand.className="studio-brand";brand.append(original);
  const wordmark=document.createElement("div");wordmark.innerHTML="<b>مارك ديزاينر</b><small lang='en' dir='ltr'>MARK DESIGNER</small>";brand.append(wordmark);rail.append(brand);
  const nav=document.createElement("nav");nav.className="studio-tools";nav.setAttribute("aria-label","أدوات التصميم");rail.append(nav);
  nav.setAttribute("role","tablist");
  if(window===parent){
    const locale=document.createElement("select");locale.id="studioLanguage";locale.setAttribute("aria-label","لغة المصمم");
    for(const [code,name] of Object.entries(DesignerLanguage.languageNames)){
      const option=new Option(name,code);option.lang=code;locale.add(option);
    }
    locale.value=DesignerLanguage.current();locale.onchange=()=>DesignerLanguage.choose(locale.value);
    const switcher=document.createElement("label");switcher.className="studio-language";
    switcher.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c3 3 3.6 6 3.6 9s-.6 6-3.6 9c-3-3-3.6-6-3.6-9S9 6 12 3Z"/></svg>';
    switcher.append(locale);rail.append(switcher);
  }
  const frame=document.createElement("div");frame.className="studio-body";main.before(rail);main.append(frame);
  const stage=document.querySelector(".visual");stage.classList.add("studio-stage");
  const inspector=document.createElement("section");inspector.className="studio-inspector";
  // Keep every geometry control and the export button in their original form.
  form.append(stage,inspector);form.className="studio-layout";frame.append(form);
  const element=selector=>document.querySelector(selector);
  function group(label,...children){
    const fold=document.createElement("details"),heading=document.createElement("summary");
    heading.textContent=label;fold.className="studio-fold";fold.append(heading,...children);return fold;
  }
  const editor=$("pieceEditor").closest("details");
  const steps=$("steps").closest("label"),joint=$("joint").closest(".pair"),materials=$("material").closest(".pair");
  const assembly=group("الخامة وطريقة التجميع",joint,materials,steps);
  const ref=group("النماذج المعتمدة",element(".reference-select"));
  const imageResult=group("تحليل الصورة",element(".analysis"));
  $("file").addEventListener("change",()=>{imageResult.open=true;});
  $("cameraFile").addEventListener("change",()=>{imageResult.open=true;});
  const tabs=[
    ["model","التصميم","cube",[element(".brief"),element(".settings"),assembly,ref,imageResult]],
    ["hardware","القطع","nut",[editor,element(".hardware")]],
    ["files","الملفات","export",[element(".export"),$("geometryWarnings"),$("status"),element(".recent-jobs")]]
  ];
  const paths={cube:"m12 2 9 5v10l-9 5-9-5V7Zm-9 5 9 5 9-5m-9 5v10",spark:"m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6Z",nut:"m8 3 8 0 5 9-5 9H8l-5-9Zm7 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0",export:"M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",clock:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0m-9-5v6l4 2",exit:"m10 6 6 6-6 6M4 12h11",undo:"m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3"};
  function icon(key){
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");
    const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("d",paths[key]);svg.append(path);return svg;
  }
  const compact=matchMedia("(max-width: 760px)");
  const session=Math.random().toString(36).slice(2);
  const previous=document.createElement("button");previous.type="button";previous.className="studio-back studio-previous";
  previous.title="رجوع";
  previous.append(icon("undo"),document.createTextNode("رجوع"));previous.hidden=true;previous.onclick=()=>history.back();rail.append(previous);
  let tool="model",zone="preview",depth=0,restoring=false;
  function activeView(){
    return ["photo","plan","gallery"].find(key=>$(key+"Pane")&&!$(key+"Pane").hidden)||"plan";
  }
  function record(nextZone,replace=false){
    if(restoring||window.MarkDesignerImmersive?.isOpen())return;
    zone=nextZone;
    const old=history.state?.designerNav,view=activeView();
    if(old?.session===session&&old.tool===tool&&old.view===view&&old.zone===zone)return;
    const nextDepth=depth+(replace?0:1);
    try{
      history[replace?"replaceState":"pushState"]({...history.state,designerNav:{session,tool,view,zone,depth:nextDepth}},"",location.href);
      depth=nextDepth;previous.hidden=!depth;
    }catch{}
  }
  function reveal(target){
    target.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches||document.documentElement.dataset.wfMotion==="reduced"?"instant":"smooth"});
  }
  // The maker's signature belongs to the first view only, in the normal flow of the page.
  const signature=document.createElement("p");signature.className="studio-signature";
  for(const [tag,copy] of [["span","تطوير وبرمجة"],["b","م. معتز بالله حاج شعبان"]]){
    const part=document.createElement(tag);part.textContent=copy;signature.append(part," ");
  }
  const spark=document.createElement("i");spark.textContent="✨";spark.setAttribute("aria-hidden","true");signature.append(spark);
  const wide=matchMedia("(min-width: 1101px) and (min-height: 700px)");
  function placeSignature(){(wide.matches?rail:inspector).append(signature);}
  wide.addEventListener("change",placeSignature);
  function select(id,jump=false,remember=true){
    tool=id;signature.hidden=id!=="model";
    for(const [key] of tabs){
      const active=key===id,button=$(key+"Tool");
      button.setAttribute("aria-selected",String(active));button.tabIndex=active?0:-1;$(key+"Panel").hidden=!active;
    }
    if(remember)record("inspector");
    if(jump){const panel=$(id+"Panel");panel.focus({preventScroll:true});reveal(panel);}
  }
  for(const [id,label,key,children] of tabs){
    const button=document.createElement("button");button.type="button";button.id=id+"Tool";button.title=label;button.append(icon(key),document.createTextNode(label));nav.append(button);
    button.setAttribute("role","tab");
    const section=document.createElement("div");section.id=id+"Panel";section.className="studio-tool-panel";section.tabIndex=-1;section.setAttribute("role","tabpanel");section.setAttribute("aria-labelledby",button.id);
    const head=document.createElement("h2");head.className="studio-tool-title";head.textContent=label;
    const stepHead=document.createElement("div");stepHead.className="studio-step-head";
    const next=document.createElement("button");next.type="button";next.className="secondary studio-step-action";
    const stepAction={
      model:["مراجعة القطع","hardwarePanel",()=>select("hardware",true)],
      hardware:["مراجعة ملفات التصدير","filesPanel",()=>select("files",true)],
      files:["مراجعة الأبعاد والتجميع","review",()=>{
        const review=$("review");review.focus({preventScroll:true});reveal(review.closest("label"));
      }]
    }[id];
    next.textContent=stepAction[0];next.setAttribute("aria-controls",stepAction[1]);next.onclick=stepAction[2];
    stepHead.append(head,next);section.append(stepHead,...children);
    inspector.append(section);button.setAttribute("aria-controls",section.id);button.onclick=()=>select(id,compact.matches);
  }
  function orientTabs(){nav.setAttribute("aria-orientation",compact.matches?"horizontal":"vertical");}
  compact.addEventListener("change",orientTabs);orientTabs();
  nav.addEventListener("keydown",event=>{
    const index=tabs.findIndex(([key])=>$(key+"Tool")===event.target);
    if(index<0||event.altKey||event.ctrlKey||event.metaKey)return;
    let next=index;
    if(event.key==="Home")next=0;
    else if(event.key==="End")next=tabs.length-1;
    else if(compact.matches&&["ArrowRight","ArrowLeft"].includes(event.key)){
      next+=(event.key==="ArrowRight"?1:-1)*(document.documentElement.dir==="rtl"?-1:1);
    }else if(!compact.matches&&["ArrowDown","ArrowUp"].includes(event.key))next+=event.key==="ArrowDown"?1:-1;
    else return;
    event.preventDefault();const id=tabs[(next+tabs.length)%tabs.length][0];select(id);$(id+"Tool").focus();
  });
  window.mountCadReferences?.($("filesPanel"));
  const mark=element(".mark-job");mark.classList.add("studio-mark");inspector.prepend(mark);
  const notice=$("modeNotice");const preferences=group("خيارات مارك",element(".job-controls"),notice);mark.append(preferences);
  const previewButton=document.createElement("button");previewButton.type="button";previewButton.className="return-preview secondary";previewButton.textContent="الرجوع إلى المعاينة";
  previewButton.onclick=()=>{record("preview");$(activeView()+"Tab").focus({preventScroll:true});reveal(stage);};inspector.append(previewButton);
  const stageHead=stage.querySelector(".section-head h2");stageHead.textContent="معاينة الموديل";
  $("planTab").textContent="مجسّم 3D";$("photoTab").textContent="صورة المرجع";
  const details=document.createElement("div");details.className="stage-details";stage.querySelector(".section-head").before(details);
  const title=document.createElement("strong"),size=document.createElement("span");details.append(title,size);
  const displayUnit=document.createElement("select");displayUnit.id="displayUnit";displayUnit.setAttribute("aria-label","وحدة عرض الأبعاد");
  for(const unit of ["mm","cm"])displayUnit.add(new Option(unit,unit));
  size.after(displayUnit);displayUnit.addEventListener("change",update);
  const measurable=new Set(["width","height","depth","thickness","pieceW","pieceD","pieceT","pieceX","pieceY","pieceZ","sizeLimit"]);
  form.addEventListener("paste",event=>{
    if(!measurable.has(event.target.id))return;
    const text=event.clipboardData?.getData("text/plain")||"";
    const clean=text.trim().replace(/[٠-٩]/g,c=>"٠١٢٣٤٥٦٧٨٩".indexOf(c)).replace(/[۰-۹]/g,c=>"۰۱۲۳۴۵۶۷۸۹".indexOf(c)).replace(/[٫,]/g,".");
    const match=clean.match(/^([+-]?\d+(?:\.\d+)?)\s*(cm|mm|سم|مم|см|мм)$/i);
    if(!match)return;
    const mm=Number(match[1])*(/^(cm|سم|см)$/i.test(match[2])?10:1);
    if(!Number.isFinite(mm))return;
    event.preventDefault();event.target.value=Number(mm.toFixed(5));event.target.dispatchEvent(new Event("input",{bubbles:true}));
  });
  function update(){
    title.textContent=$("name").value.trim()||$("family").selectedOptions[0]?.textContent||"موديل جديد";
    size.textContent=[$("width"),$("depth"),$("height")].map(el=>Number.isFinite(el.valueAsNumber)?Number((el.valueAsNumber/(displayUnit.value==="cm"?10:1)).toFixed(4)):"—").join(" × ");
  }
  document.addEventListener("designer-model-updated",update);form.addEventListener("input",update);form.addEventListener("change",update);form.addEventListener("click",()=>setTimeout(update,0));
  form.addEventListener("invalid",event=>{const panel=event.target.closest(".studio-tool-panel");if(panel)select(panel.id.replace(/Panel$/,""));},true);
  function openFiles(){select("files",true);}
  $("viewJobResults").addEventListener("click",()=>{
    select("files");const list=element(".recent-jobs");list.tabIndex=-1;list.focus({preventScroll:true});reveal(list);
  });
  const jump=document.createElement("button");jump.type="button";jump.className="studio-export";jump.textContent="تصدير";jump.prepend(icon("export"));jump.onclick=openFiles;details.append(jump);
  const describe=document.createElement("button");
  describe.type="button";describe.id="describeCurrent";describe.className="secondary";
  describe.textContent="توجيه مارك";describe.setAttribute("aria-controls","brief");
  describe.onclick=()=>{select("model");const field=$("brief");field.scrollIntoView({block:"center"});field.focus({preventScroll:true});};
  const actions=document.createElement("div");actions.className="stage-commands";
  actions.append(describe,jump);details.append(actions);
  const back=document.createElement("button");back.type="button";back.className="studio-back";back.append(icon("exit"),document.createTextNode("العودة إلى مارك"));
  if(parent!==window){rail.append(back);back.onclick=()=>typeof window.exitMarkDesigner==="function"?window.exitMarkDesigner():parent.postMessage({type:"MARK_DESIGNER_EXIT"},location.origin);}
  placeSignature();
  const hw=element(".hardware>details");if(hw)hw.open=false;
  const now=element(".intro");if(now)now.remove();element("body>header")?.remove();element(".layout")?.remove();
  function syncIdentity(){
    try{
      if(parent===window)return;
      const host=parent.document.documentElement,css=parent.getComputedStyle(host);
      for(const key of ["bg","card","input","nav","text","text2","muted","border","gold","gold2","gold-light"]){
        const value=css.getPropertyValue("--"+key).trim();if(value)document.documentElement.style.setProperty("--mark-"+key,value);
      }
      document.documentElement.dataset.markTheme=host.getAttribute("data-theme")||parent.document.body.getAttribute("data-theme")||"light";
      document.documentElement.dataset.wfMotion=host.dataset.wfMotion||"";
      const font=parent.getComputedStyle(parent.document.body).fontFamily;
      if(font && css.getPropertyValue("--nav").trim())document.documentElement.style.setProperty("--studio-font",font);
    }catch{}
  }
  syncIdentity();
  if(parent!==window)try{
    const observer=new MutationObserver(syncIdentity);
    [parent.document.documentElement,parent.document.body].forEach(el=>observer.observe(el,{attributes:true,attributeFilter:["data-theme","data-wf-motion","class","style"]}));
    window.addEventListener("pagehide",()=>observer.disconnect(),{once:true});
  }catch{}
  select("model",false,false);update();$("planTab").click();record("preview",true);
  // Snapshot programmatic model/photo changes before the next navigation gesture.
  function snapshot(event){if(event.isTrusted)record(zone,true);}
  rail.addEventListener("click",snapshot,true);stage.addEventListener("click",snapshot,true);inspector.addEventListener("click",snapshot,true);nav.addEventListener("keydown",snapshot,true);
  stage.querySelector(".switch").addEventListener("click",event=>{
    if(event.isTrusted&&event.target.closest("button")?.id===activeView()+"Tab")record("preview");
  });
  inspector.addEventListener("click",event=>{
    if(event.isTrusted&&history.state?.designerNav?.view!==activeView())record("preview");
  });
  window.addEventListener("popstate",event=>{
    const route=event.state?.designerNav;
    if(route?.session!==session||window.MarkDesignerImmersive?.isOpen()||event.state?.markViewer)return;
    restoring=true;
    try{
      depth=route.depth;previous.hidden=!depth;zone=route.zone;select(route.tool,false,false);
      if(route.view!==activeView()){
        if(route.view==="gallery")window.MarkGallery?.resume();else $(route.view+"Tab")?.click();
      }
      const target=zone==="preview"?$(activeView()+"Tab"):$(route.tool+(compact.matches?"Panel":"Tool"));
      target.focus({preventScroll:true});if(compact.matches)reveal(zone==="preview"?stage:target);
    }finally{restoring=false;}
  });
  document.addEventListener("keydown",event=>{
    if(event.key!=="Escape"||event.defaultPrevented||!depth||window.MarkDesignerImmersive?.isOpen()||document.querySelector("dialog[open]"))return;
    event.preventDefault();history.back();
  });
  // Android sends Back to the shell's outer dialog. Resolve the active editor layer first.
  window.MarkDesignerNavigation = Object.freeze({back() {
    const dialog = [...document.querySelectorAll("dialog[open]")].reverse().find(el => el.getClientRects().length);
    if (dialog) {
      if (typeof dialog.requestClose === "function") dialog.requestClose();
      else if (dialog.dispatchEvent(new Event("cancel", {cancelable:true}))) dialog.close();
      return true;
    }
    if (window.MarkDesignerImmersive?.isOpen()) {
      window.MarkDesignerImmersive.exit();
      return true;
    }
    const menu = document.querySelector("#stageMore[open]");
    if (menu) {
      menu.open = false;
      menu.querySelector("summary")?.focus({preventScroll:true});
      return true;
    }
    if (!depth || history.state?.designerNav?.session !== session) return false;
    history.back();
    return true;
  }});
  document.body.classList.add("studio-ready");
})();



