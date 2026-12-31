"use strict";
/* Puts the side panel in working order for a beginner: describe or pick, size, material and joints.
   Every control keeps its element, id and handlers. Only its place in the document changes. */
(() => {
  const $ = id => document.getElementById(id);
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const present = list => list.filter(Boolean);

  function step(id, title, ...children) {
    const section = make("section", "panel-step"), heading = make("h3", "panel-step-title", title);
    section.id = id;
    heading.id = id + "Title";
    section.setAttribute("aria-labelledby", heading.id);
    section.append(heading, ...present(children));
    return section;
  }
  // Closed sections that belong together share one card. None is nested inside another fold.
  function group(id, title, ...folds) {
    const section = step(id, title), list = make("div", "panel-group");
    section.className = "panel-more";
    list.append(...present(folds));
    section.append(list);
    return section;
  }

  function arrangeModel(panel) {
    const brief = panel.querySelector(".brief"), settings = panel.querySelector(".settings");
    const head = panel.querySelector(".studio-step-head");
    const assembly = $("steps").closest("details"), stepsLabel = $("steps").closest("label");
    const image = $("analysis").closest("details"), approved = $("examples").closest("details");

    // 1. Describe the piece, or start from a ready template.
    const create = $("applyBrief"), actions = create.parentElement, launcher = $("openFurnitureTemplates");
    brief.classList.add("panel-step");
    brief.querySelector('label[for="brief"]').classList.add("panel-step-title");
    if (launcher) {
      const choose = make("button", "secondary", "اختيار قالب جاهز");
      choose.type = "button";
      choose.id = "briefTemplates";
      choose.setAttribute("aria-haspopup", "dialog");
      choose.onclick = () => launcher.click();
      actions.append(choose);
    }
    actions.classList.add("brief-actions");
    const briefFolds = make("div", "panel-group");
    briefFolds.append(...present([brief.querySelector(".designer-brief-guide"), $("designerVariants")]));
    brief.append(briefFolds);
    // The empty brief is explained in the status line; take the reader to the field as well.
    create.addEventListener("click", () => {
      if ($("brief").value.trim()) return;
      $("brief").setAttribute("aria-invalid", "true");
      $("brief").focus();
    });
    $("brief").addEventListener("input", () => $("brief").removeAttribute("aria-invalid"));

    // Answers belong directly under the button that asks for them.
    actions.after($("briefStatus"));

    // 2. The piece and its outside dimensions.
    const count = $("countWrap"), type = $("family").closest(".pair");
    type.after(count);
    const size = $("width").closest("fieldset");
    type.parentElement.insertBefore(size, $("sizeReferences"));
    const sizeFolds = make("div", "panel-group");
    sizeFolds.append(...present([$("sizeReferences"), $("designerRoomFit")]));
    size.after(sizeFolds);
    const picker = settings.querySelector(".board-pick");
    const sizing = step("sizeStep", "القطعة ومقاساتها", settings);

    // 3. Board, thickness and joints, followed by what they mean for drilling.
    const board = make("div", "fields");
    const pair = $("joint").closest(".pair"), material = $("material").closest("label"), oldPair = material.parentElement;
    board.append(...present([picker, material, pair]));
    if (!oldPair.childElementCount) oldPair.remove();
    if (assembly) {
      assembly.querySelector(":scope > summary").textContent = "خطوات التجميع";
      $("steps").setAttribute("aria-label", "خطوات التجميع");
      for (const node of [...stepsLabel.childNodes]) if (node.nodeType === Node.TEXT_NODE) node.textContent = "اكتب كل خطوة في سطر.";
    }
    const assemblyList = make("div", "panel-group");
    assemblyList.append(...present([assembly]));
    const joinery = step("materialStep", "الخامة والوصلات", board, $("joineryPanel"), assemblyList);

    const more = group("startStep", "طرق أخرى للبدء", image, approved, $("sofaProject"), $("referenceCollection"),
      $("armchairExample"), $("designInspiration"), $("commonsSearch")?.closest("details"));
    const tools = group("expertStep", "أدوات إضافية", $("workshopSkills"), $("learnedPreferences"), $("designerEngineStatus"));
    panel.prepend(...present([head, brief, sizing, joinery, more, tools]));
  }

  function arrangeHardware(panel) {
    const head = panel.querySelector(".studio-step-head"), list = make("div", "panel-group");
    const hint = make("p", "panel-hint", "اختر ما تريد تعديله. يتحدّث الرسم بعد تطبيق التعديل.");
    list.append(...present([$("pieceEditor").closest("details"), $("materialEditor"), panel.querySelector(".hardware"),
      $("bendingPanel"), panel.querySelector(".joinery-guide")]));
    panel.prepend(...present([head, hint, list]));
  }

  function arrangeFiles(panel) {
    const head = panel.querySelector(".studio-step-head"), exporter = panel.querySelector(".export");
    const hint = make("p", "panel-hint", "راجع المقاسات، ضع إشارة المراجعة، ثم نزّل الملفات.");
    const review = $("review").closest("label"), buttons = $("export").parentElement, cnc = $("cncReview");
    review.after(buttons);
    buttons.prepend($("export"));
    const checks = make("div", "panel-group");
    checks.append(cnc);
    buttons.after(checks);
    const jobs = panel.querySelector(".recent-jobs");
    const projects = $("projectFiles");
    const list = make("div", "panel-group");
    if (projects) list.append(projects);
    panel.prepend(...present([head, hint, exporter, $("geometryWarnings"), $("status"), jobs, list.childElementCount && list]));
    // Reference material stays last, in the order the modules added it.
    const rest = [...panel.children].filter(node => node.tagName === "DETAILS");
    if (rest.length) panel.append(group("libraryStep", "مراجع وأدوات إضافية", ...rest));
  }

  function mount() {
    const model = $("modelPanel"), hardware = $("hardwarePanel"), files = $("filesPanel");
    if (!model || !hardware || !files || $("sizeStep")) return;
    arrangeModel(model);
    arrangeHardware(hardware);
    arrangeFiles(files);
    // The untouched starting name reads in the reader's language; typed names are never translated.
    const name = $("name"), start = "طاولة وسط", local = window.translateDesignerCopy?.(start);
    if (local && local !== start && name.value === start) {
      name.value = local;
      document.dispatchEvent(new Event("designer-model-updated"));
    }
  }
  // Registered after every panel module, so their DOMContentLoaded sections already exist.
  if (document.readyState === "complete") mount();
  else document.addEventListener("DOMContentLoaded", mount, {once: true});
})();
