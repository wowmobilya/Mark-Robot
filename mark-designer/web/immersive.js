(() => {
  "use strict";
  const stage = document.querySelector(".studio-stage");
  if (!stage || document.getElementById("immersiveOpen")) return;
  const svg = {
    expand: "M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6",
    close: "m6 6 12 12M6 18 18 6",
    tools: "M3 6h18M3 12h18M3 18h18M8 3v6m8 0v6m-8 0v6"
  };
  function button(id, label, icon) {
    const node = document.createElement("button");
    node.id = id; node.type = "button"; node.className = "immersive-icon";
    node.title = label; node.setAttribute("aria-label",label);
    node.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + svg[icon] + '"/></svg>';
    return node;
  }
  const open = button("immersiveOpen","عرض بملء الشاشة","expand");
  stage.querySelector(".section-head").append(open);
  const bar = document.createElement("div");
  bar.className = "immersive-bar"; bar.hidden = true;
  const exit = button("immersiveExit","العودة إلى الاستوديو","close");
  const exitLabel = document.createElement("span"); exit.append(exitLabel);
  const tools = button("immersiveTools","أدوات العرض","tools");
  const labels = {
    ar:["عرض بملء الشاشة","العودة إلى الاستوديو","أدوات العرض"],
    en:["Fullscreen preview","Return to studio","View tools"],
    tr:["Tam ekran önizleme","Stüdyoya dön","Görünüm araçları"],
    fr:["Aperçu plein écran","Retour au studio","Outils de vue"],
    ru:["Полноэкранный просмотр","Назад в студию","Инструменты просмотра"]
  };
  function translate() {
    const words = labels[window.DesignerLanguage?.current?.() || document.documentElement.lang] || labels.ar;
    [open,exit,tools].forEach((el,index) => {
      el.title = words[index]; el.setAttribute("aria-label",words[index]);
    });
    exitLabel.textContent = words[1];
  }
  translate();
  window.addEventListener("designer-language-change",translate);
  document.addEventListener("designer-language-change",translate);
  tools.setAttribute("aria-expanded","false");
  bar.append(tools,exit); stage.prepend(bar);
  let state = null;
  const views = ["photo","plan","gallery"];
  function activeView() {
    return views.find(view => {
      const pane = document.getElementById(view+"Pane");
      return pane && !pane.hidden && getComputedStyle(pane).display !== "none";
    });
  }
  function toolbox(on) {
    stage.classList.toggle("immersive-with-tools",on);
    tools.setAttribute("aria-expanded",String(on));
  }
  tools.onclick = () => toolbox(!stage.classList.contains("immersive-with-tools"));
  function enter() {
    if (state) return;
    const previous = document.activeElement;
    const inerted = [];
    for (let target = stage; target && target !== document.body; target = target.parentElement) {
      for (const peer of target.parentElement.children) {
        if (peer !== target && !peer.inert && !["SCRIPT","STYLE","LINK"].includes(peer.tagName)) {
          peer.inert = true; inerted.push(peer);
        }
      }
    }
    const token = Date.now()+"-"+Math.random();
    state = {previous,inerted,token,view:activeView(),x:scrollX,y:scrollY,history:false};
    try {
      history.pushState({...history.state,markViewer:token},"",location.href);
      state.history = true;
    } catch {}
    document.documentElement.classList.add("immersive-document");
    stage.classList.add("immersive-stage"); bar.hidden = false;
    exit.focus({preventScroll:true});
    if (stage.requestFullscreen && document.fullscreenEnabled) {
      stage.requestFullscreen().then(() => {
        if (!state && document.fullscreenElement === stage) document.exitFullscreen().catch(() => {});
      }).catch(() => {});
    }
    window.dispatchEvent(new Event("resize"));
  }
  function leave(fromHistory = false) {
    if (!state) return;
    const prior = state; state = null;
    if (document.fullscreenElement === stage) document.exitFullscreen().catch(() => {});
    toolbox(false); stage.classList.remove("immersive-stage"); bar.hidden = true;
    document.documentElement.classList.remove("immersive-document");
    prior.inerted.forEach(el => el.inert = false);
    if(prior.view&&prior.view!==activeView()){
      if(prior.view==="gallery")window.MarkGallery?.resume();else document.getElementById(prior.view+"Tab")?.click();
    }
    if (!fromHistory && prior.history && history.state?.markViewer === prior.token) history.back();
    prior.previous?.focus?.({preventScroll:true});
    window.scrollTo(prior.x,prior.y); window.dispatchEvent(new Event("resize"));
  }
  open.onclick = enter; exit.onclick = () => leave();
  document.addEventListener("fullscreenchange",() => {
    if (state && !document.fullscreenElement) leave();
  });
  window.addEventListener("popstate",event => {
    if (state && event.state?.markViewer !== state.token) leave(true);
  });
  document.addEventListener("keydown",event => {
    if (!state || event.defaultPrevented || document.querySelector("dialog[open]")) return;
    if (event.key === "Escape") {
      event.preventDefault(); event.stopImmediatePropagation(); leave();
    }
  },true);
  window.MarkDesignerImmersive = Object.freeze({enter,exit:() => leave(),isOpen:() => !!state});
})();
