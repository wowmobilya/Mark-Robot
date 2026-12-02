"use strict";
(() => {
  const host = $("modelPanel");
  if (!host) return;
  function element(tag, text = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }
  function action(text, run, kind = "secondary") {
    const button = element("button", text);
    button.type = "button";
    button.className = kind;
    button.onclick = run;
    return button;
  }
  const panel = element("details"), summary = element("summary", "مشروع كنبة");
  const setup = element("div"), fields = element("div"), stages = element("ol"), status = element("p");
  panel.className = "studio-fold";
  panel.id = "sofaProject";
  fields.className = "pair";
  status.setAttribute("role", "status");
  const defs = [
    ["width", "عرض الهيكل (مم)", 2000],
    ["depth", "عمق الهيكل (مم)", 800],
    ["height", "ارتفاع الهيكل (مم)", 780],
    ["thickness", "سماكة الخشب (مم)", 18]
  ];
  const inputs = new Map();
  for (const [key, caption, value] of defs) {
    const label = element("label", caption), input = element("input");
    input.type = "number";
    input.min = "1";
    input.max = "100000";
    input.step = "any";
    input.value = value;
    input.setAttribute("form", "sofaProjectMeasurements");
    label.append(input);
    fields.append(label);
    inputs.set(key, input);
  }
  let checkpoint = null;
  let referenceGuard = null;
  let busy = false;
  const undo = action("استرجاع المشروع السابق", async () => {
    if (!checkpoint || busy) return;
    busy = true;
    try {
      await MarkDesignerProjects.restoreSnapshot(checkpoint);
      checkpoint = null;
      undo.hidden = true;
      status.textContent = "استُرجع المشروع السابق.";
    } catch (error) { status.textContent = error.message; }
    finally { busy = false; }
  });
  undo.hidden = true;
  const build = action("إنشاء هيكل الكنبة", async () => {
    if (busy) return;
    busy = true;
    build.disabled = true;
    try {
      const guard = referenceGuard || (() => true);
      if (!guard()) throw Error("اختَر الصورة الحالية من جديد.");
      const dimensions = Object.fromEntries([...inputs].map(([key, input]) => [key, input.valueAsNumber]));
      const p = { ...dimensions, name: "مشروع كنبة", family: "sofa_frame", shape: "rectangular", count: 2, material: "Birch plywood", joint: "unspecified" };
      const parts = geometry(p);
      const spec = { name: p.name, parameters: p, material: p.material, parts, assembly: instructions(p).split("\n"), hardware: [], cnc: MarkDesignerCNC.settings() };
      const previous = await MarkDesignerProjects.captureCurrent();
      if (referenceGuard) await MarkDesignerProjects.openPhotoTemplate(spec, guard);
      else await MarkDesignerProjects.openModel(spec, { parametric: true });
      checkpoint = previous;
      undo.hidden = false;
      referenceGuard = null;
      status.textContent = "تولّد الهيكل المبدئي. راجع أبعاده وقطعه قبل تجهيز الملفات.";
    } catch (error) { status.textContent = error.message; }
    finally { busy = false; build.disabled = false; }
  }, "primary");

  function stage(title, body, button) {
    const item = element("li");
    item.append(element("strong", title), element("p", body));
    if (button) item.append(button);
    stages.append(item);
    return item;
  }
  setup.append(element("p", "قِس المساحة المتاحة ثم أدخل المقاسات الفعلية للهيكل الخشبي."), fields, build, undo);
  stage("مقاسات الهيكل", "").append(setup);
  stage("مراجعة القطع والوصلات", "راجع مساند الذراع والظهر وارتفاع المقعد. حدّد نوع الخشب والوصلات والدعامات حسب الحمل المتوقع.",
    action("فتح محرّر القطع", () => {
      $("hardwareTool").click();
      $("pieceEditor").closest("details").open = true;
    }));
  const upholstery = stage("التنجيد والتجميع", "بعد تركيب الهيكل، قِس منطقة الجلوس بين الذراعين والظهر، وحدّد سماكة الإسفنج والخياطة بناءً على عيّنة التنجيد.");
  const deck = element("p");
  upholstery.append(deck);
  stage("مراجعة التصنيع والتصدير", "راجع تداخل القطع ومسارات CNC، ثم اعتمد المقاسات وصدّر الملفات من تبويب الملفات.",
    action("فتح ملفات التصنيع", () => $("filesTool").click()));
  panel.append(summary, stages, status);
  host.prepend(panel);
  function refresh() {
    deck.textContent = "";
    if ($("family").value !== "sofa_frame") return;
    try {
      const seat = model().parts.find(part => part.id === "Seat-deck");
      if (!seat || seat.plane !== "xy") return;
      const span = axis => Math.max(...seat.outline.map(p => p[axis])) - Math.min(...seat.outline.map(p => p[axis]));
      deck.textContent = "سطح المقعد في الموديل الحالي: " + [span(0), span(1)].map(n => Number(n.toFixed(2))).join(" × ") + " مم.";
    } catch {}
  }
  panel.addEventListener("toggle", refresh);
  document.addEventListener("designer-model-updated", refresh);
  document.addEventListener("designer-scope-change", () => {
    referenceGuard = checkpoint = null;
    undo.hidden = true;
    status.textContent = "";
  });
  window.MarkSofaProject = {
    fromPhoto(active) {
      if (!active()) return;
      referenceGuard = active;
      $("modelTool").click();
      panel.open = true;
      status.textContent = "ستبقى الصورة مرجعًا للمشروع. أدخل المقاسات الحقيقية قبل إنشاء الهيكل.";
      inputs.get("width").focus();
    }
  };
})();
