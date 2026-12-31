(() => {
  "use strict";
  const stage = document.querySelector(".studio-stage");
  if (!stage || document.getElementById("stageMore")) return;
  const byId = id => document.getElementById(id);
  const make = (tag,className) => {const node = document.createElement(tag); if (className) node.className = className; return node;};
  function setIcon(node,key,mask) {
    if (!node || !mask) return false;
    node.dataset.wfToolIcon = key; node.style.setProperty("--wf-tool-mask",mask);
    return true;
  }
  const drawn = {
    ask:"M4 5h16v11h-8l-5 4v-4H4ZM8 9h8M8 12h5",
    trace:"M4 17 9 5l10 3-3 11ZM4 17l12 2M7 5h4M17 8h4M2 17h4M14 19h4",
    measure:"M3 8h18v8H3ZM7 8v3m4-3v4m4-4v3m4-3v4",
    render:"M12 3l2.4 6.1L20.5 12l-6.1 2.4L12 20.5l-2.4-6.1L3.5 12l6.1-2.9Z",
    room:"M4 21V4h16v17M4 17h16M8 17v-4h8v4M8 8h3",
    video:"M4 6h11v12H4Zm11 4 5-3v10l-5-3",
    file:"m12 3 8 4.5v9L12 21l-8-4.5v-9ZM4 7.5l8 4.5 8-4.5M12 12v9",
    sofa:"M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3M3 11h3v4h12v-4h3v7H3Zm2 7v2m14-2v2",
    layout:"M4 4h16v16H4Zm3 3h6v4H7Zm9 0h1v4h-1Zm-9 8h10v2H7Z",
    guide:"M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14",
    photos:"M7 7h14v13H7ZM3 16V3h14M10 17l4-4 4 4M11 10.5h.1"
  };
  const icon = (node,key) => setIcon(node,"stage-"+key,'url("data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="' + drawn[key] + '"/></svg>') + '")');
  for (const [id,key] of Object.entries({
    photoTab:'tool-photo',planTab:'tool-plan',zoomIn:'tool-zoom-in',zoomOut:'tool-zoom-out',
    orbitReset:'tool-reset-view',savePng:'tool-image-export',saveView:'tool-save-view'
  })) {
    // The magnifier already carries its own plus or minus. The spoken name stays on the button.
    if (setIcon(byId(id),key,window.WFMarkSectionIcons?.mask(key)) && id.startsWith("zoom")) byId(id).textContent = "";
  }

  const words = {
    ar:["المزيد من الأدوات","هذا الموديل","أدوات ومراجع","رسم المحيط","التحكم بالمنظور"],
    en:["More tools","This model","Tools and references","Trace outline","View controls"],
    tr:["Diğer araçlar","Bu model","Araçlar ve kaynaklar","Kesiti çiz","Görünüm denetimleri"],
    fr:["Plus d’outils","Ce modèle","Outils et références","Tracer le contour","Commandes de vue"],
    ru:["Другие инструменты","Эта модель","Инструменты и справочники","Обвести контур","Управление видом"]
  };

  // One toolbar under the model: what you look at first, what you produce from it second.
  const bar = stage.querySelector("#planPane .orbitbar"), output = bar.querySelector(".buttons");
  const view = make("div","orbit-view"); view.setAttribute("role","group");
  view.append(...["zoomOut","zoomIn","orbitReset","modelMeasureToggle"].map(byId).filter(Boolean));
  const explode = byId("explode").closest("label"); explode.classList.add("orbit-explode");
  bar.prepend(view,explode,...[byId("modelMeasurePanel")].filter(Boolean));
  output.classList.add("orbit-output"); bar.append(output);
  icon(byId("describeCurrent"),"ask");
  icon(byId("modelMeasureToggle"),"measure");
  icon(byId("studioRender2K"),"render");
  icon(output.querySelector("[data-room-start]"),"room");
  icon(output.querySelector("[data-action=assembly-video]"),"video");

  // Secondary actions open in the page, between the header and the model. Nothing is laid over the drawing.
  const head = stage.querySelector(".section-head");
  const details = make("details"); details.id = "stageMore";
  const toggle = make("summary");
  toggle.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
  details.append(toggle); head.append(details);
  const menu = make("div","stage-more-menu"); menu.id = "stageMorePanel"; menu.hidden = true;
  toggle.setAttribute("aria-controls",menu.id);
  function group(items) {
    const box = make("section","stage-more-group"), title = make("h3"); title.id = "stageMoreTitle"+menu.childElementCount;
    box.setAttribute("aria-labelledby",title.id); box.append(title,...items); menu.append(box);
    return {box,title};
  }
  const trace = make("button","secondary"); trace.id = "stageTrace"; trace.type = "button"; icon(trace,"trace");
  const commands = make("div","stage-more-items"); commands.append(trace);
  const links = stage.querySelector(".designer-display-links"); links.classList.add("stage-more-items");
  ["file","sofa","layout","guide","photos"].forEach((key,index) => icon(links.children[index],key));
  const current = group([commands]), library = group([links]);
  head.after(menu);

  const tracePanel = byId("tracePart").closest("details");
  if (!tracePanel.id) tracePanel.id = "stageTracePanel";
  trace.setAttribute("aria-controls",tracePanel.id);
  trace.onclick = () => {
    byId("photoTab").click();
    tracePanel.open = true;
    tracePanel.querySelector("summary").focus({preventScroll:true});
    tracePanel.scrollIntoView({block:"nearest"});
  };
  const updateTrace = () => trace.setAttribute("aria-expanded",String(tracePanel.open && !byId("photoPane").hidden));
  tracePanel.addEventListener("toggle",updateTrace);
  new MutationObserver(updateTrace).observe(byId("photoPane"),{attributes:true,attributeFilter:["hidden"]});
  updateTrace();

  const anchors = new Map();
  const compact = matchMedia("(max-width:1100px)");
  function sync() {
    const immersive = stage.classList.contains("immersive-stage"), mobile = compact.matches && !immersive;
    details.hidden = immersive;
    if (immersive) details.open = false;
    if (mobile) {
      for (const item of [stage.querySelector(".stage-commands"),byId("savePng"),byId("saveView")]) {
        if (!item || anchors.has(item)) continue;
        const anchor = document.createComment("stage-action"); item.before(anchor); anchors.set(item,anchor); commands.insertBefore(item,trace);
      }
    } else {
      for (const [item,anchor] of anchors) anchor.replaceWith(item);
      anchors.clear();
    }
  }
  function translate() {
    const copy = words[document.documentElement.lang] || words.ar;
    toggle.title = copy[0]; toggle.setAttribute("aria-label",copy[0]);
    current.title.textContent = copy[1]; library.title.textContent = copy[2];
    trace.textContent = copy[3]; view.setAttribute("aria-label",copy[4]);
  }
  const reveal = () => {menu.hidden = !details.open;};
  function close(focus) {details.open = false; reveal(); if (focus) toggle.focus({preventScroll:true});}
  details.addEventListener("toggle",reveal);
  menu.addEventListener("click",event => {if (event.target.closest("button,a")) close(false);});
  for (const part of [details,menu]) part.addEventListener("keydown",event => {
    if (event.key === "Escape" && details.open) {close(true); event.preventDefault(); event.stopPropagation();}
  });
  compact.addEventListener("change",sync);
  new MutationObserver(sync).observe(stage,{attributes:true,attributeFilter:["class"]});
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  sync(); translate();
})();
