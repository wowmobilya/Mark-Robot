(() => {
  "use strict";
  const stage = document.querySelector(".studio-stage");
  if (!stage || document.getElementById("stageMore")) return;
  const head = stage.querySelector(".section-head");
  const details = document.createElement("details");
  details.id = "stageMore"; details.hidden = true;
  const toggle = document.createElement("summary");
  toggle.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
  const menu = document.createElement("div"); menu.className = "stage-more-menu";
  details.append(toggle,menu); head.append(details);
  const labels = {ar:"خيارات الموديل",en:"Model options",tr:"Model seçenekleri",fr:"Options du modèle",ru:"Параметры модели"};
  const anchors = new Map();
  const compact = matchMedia("(max-width:760px), (max-height:480px) and (max-width:1000px)");
  function sync() {
    const mobile = compact.matches && !stage.classList.contains("immersive-stage");
    details.hidden = !mobile;
    toggle.title = labels[document.documentElement.lang] || labels.ar;
    toggle.setAttribute("aria-label",toggle.title);
    if (mobile) {
      for (const item of [stage.querySelector(".stage-commands"),document.getElementById("savePng"),document.getElementById("saveView")]) {
        if (!item || anchors.has(item)) continue;
        const anchor = document.createComment("stage-action"); item.before(anchor); anchors.set(item,anchor); menu.append(item);
      }
    } else {
      details.open = false;
      for (const [item,anchor] of anchors) anchor.replaceWith(item);
      anchors.clear();
    }
  }
  menu.addEventListener("click",event => {if(event.target.closest("button")) details.open=false;});
  document.addEventListener("pointerdown",event => {if(!details.contains(event.target)) details.open=false;});
  details.addEventListener("keydown",event => {if(event.key==="Escape"){details.open=false;toggle.focus();event.stopPropagation();}});
  compact.addEventListener("change",sync);
  new MutationObserver(sync).observe(stage,{attributes:true,attributeFilter:["class"]});
  new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  sync();
})();
