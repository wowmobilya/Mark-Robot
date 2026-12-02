"use strict";
(() => {
  const $=id=>document.getElementById(id);
  const form=$("design"), main=document.querySelector("main");
  const original=document.querySelector("header .identity img");
  const rail=document.createElement("aside");rail.className="studio-rail";
  const brand=document.createElement("div");brand.className="studio-brand";brand.append(original);
  const wordmark=document.createElement("div");wordmark.innerHTML="<b>مارك ديزاينر</b><small lang='en' dir='ltr'>MARK DESIGNER</small>";brand.append(wordmark);rail.append(brand);
  const nav=document.createElement("nav");nav.className="studio-tools";nav.setAttribute("aria-label","أدوات التصميم");rail.append(nav);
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
  const paths={cube:"m12 2 9 5v10l-9 5-9-5V7Zm-9 5 9 5 9-5m-9 5v10",spark:"m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6Z",nut:"m8 3 8 0 5 9-5 9H8l-5-9Zm7 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0",export:"M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",clock:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0m-9-5v6l4 2",exit:"m10 6 6 6-6 6M4 12h11"};
  function icon(key){
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");
    const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("d",paths[key]);svg.append(path);return svg;
  }
  function select(id,focus=false){
    for(const [key] of tabs){const active=key===id;$(key+"Tool").setAttribute("aria-pressed",String(active));$(key+"Panel").hidden=!active;}
    if(focus&&matchMedia("(max-width: 760px)").matches)inspector.scrollIntoView({block:"start",behavior:"smooth"});
  }
  for(const [id,label,key,children] of tabs){
    const button=document.createElement("button");button.type="button";button.id=id+"Tool";button.title=label;button.append(icon(key),document.createTextNode(label));nav.append(button);
    const section=document.createElement("div");section.id=id+"Panel";section.className="studio-tool-panel";section.setAttribute("aria-label",label);
    const head=document.createElement("h2");head.className="studio-tool-title";head.textContent=label;section.append(head,...children);
    inspector.append(section);button.setAttribute("aria-controls",section.id);button.onclick=()=>select(id,true);
  }
  window.mountCadReferences?.($("filesPanel"));
  const mark=element(".mark-job");mark.classList.add("studio-mark");inspector.prepend(mark);
  const notice=$("modeNotice");const preferences=group("خيارات مارك",element(".job-controls"),notice);mark.append(preferences);
  const previewButton=document.createElement("button");previewButton.type="button";previewButton.className="return-preview secondary";previewButton.textContent="الرجوع إلى المعاينة";previewButton.onclick=()=>{tab(true);stage.scrollIntoView({block:"start",behavior:"smooth"});};inspector.append(previewButton);
  const stageHead=stage.querySelector(".section-head h2");stageHead.textContent="معاينة الموديل";
  $("planTab").textContent="مجسّم 3D";$("photoTab").textContent="صورة المرجع";
  const details=document.createElement("div");details.className="stage-details";stage.querySelector(".section-head").after(details);
  const title=document.createElement("strong"),size=document.createElement("span");details.append(title,size);
  const displayUnit=document.createElement("select");displayUnit.id="displayUnit";displayUnit.setAttribute("aria-label","وحدة عرض الأبعاد");
  for(const unit of ["mm","cm"])displayUnit.add(new Option(unit,unit));
  displayUnit.style.cssText="width:auto;min-width:52px;align-self:center;min-height:36px;padding:4px;font:inherit";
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
  $("viewJobResults").addEventListener("click",()=>select("files",true));
  const jump=document.createElement("button");jump.type="button";jump.className="studio-export";jump.textContent="تصدير";jump.prepend(icon("export"));jump.onclick=()=>select("files",true);details.append(jump);
  const describe=document.createElement("button");
  describe.type="button";describe.id="describeCurrent";describe.className="secondary";
  describe.textContent="توجيه مارك";describe.setAttribute("aria-controls","brief");
  describe.onclick=()=>{select("model");const field=$("brief");field.scrollIntoView({block:"center"});field.focus({preventScroll:true});};
  const actions=document.createElement("div");actions.className="stage-commands";actions.style.cssText="display:flex;gap:6px;flex-wrap:wrap;align-items:center";
  actions.append(describe,jump);details.append(actions);
  const back=document.createElement("button");back.type="button";back.className="studio-back";back.append(icon("exit"),document.createTextNode("العودة إلى مارك"));
  if(parent!==window){rail.append(back);back.onclick=()=>typeof window.exitMarkDesigner==="function"?window.exitMarkDesigner():parent.postMessage({type:"MARK_DESIGNER_EXIT"},location.origin);}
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
      const font=parent.getComputedStyle(parent.document.body).fontFamily;
      if(font && css.getPropertyValue("--nav").trim())document.documentElement.style.setProperty("--studio-font",font);
    }catch{}
  }
  syncIdentity();
  if(parent!==window)try{
    const observer=new MutationObserver(syncIdentity);
    [parent.document.documentElement,parent.document.body].forEach(el=>observer.observe(el,{attributes:true,attributeFilter:["data-theme","class","style"]}));
    window.addEventListener("pagehide",()=>observer.disconnect(),{once:true});
  }catch{}
  select("model");update();$("planTab").click();document.body.classList.add("studio-ready");
})();



