"use strict";
(function (root) {
  const axes = ["x", "y", "z"];
  function parse(text) {
    const lines = text.replace(/^\uFEFF/, "").trimEnd().split(/\r?\n/);
    if (lines[0] !== "Hyperwood Exchange Format" || lines[1] !== "Version 1") throw Error("إصدار ملف HEF غير مدعوم.");
    const invalid = () => { throw Error("بيانات ملف HEF غير صالحة."); };
    const json = i => {
      try {
        const value = JSON.parse(lines[i]);
        if (value && typeof value === "object" && !Array.isArray(value)) return value;
      } catch {}
      return invalid();
    };
    const model = lines[3]?.trim();
    json(4);
    const variant = json(5);
    json(6);
    const scale = axes.map(axis => variant[axis] * 1000);
    if (!model || model.length > 120 || axes.some(axis => typeof variant[axis] !== "number") ||
        scale.some(n => !Number.isFinite(n) || n <= 0)) invalid();
    const count = Number(lines[7]);
    if (!Number.isInteger(count) || count < 1 || count > 1000 || lines.length <= 8 + count) invalid();
    const names = lines.slice(8, 8 + count).map(name => name.trim());
    if (names.some(name => !name || name.length > 32) || lines.length - count - 8 > 10000) invalid();
    const slats = lines.slice(8 + count).map(line => {
      const fields = line.trim().split(/\s+/);
      if (fields.length !== 8 || fields.some(field => !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(field))) invalid();
      const values = fields.map(Number);
      const vector = values.slice(3, 6);
      const [layer, part] = values.slice(6);
      const steps = Math.hypot(...vector);
      if (!values.every(Number.isFinite) || !steps || !Number.isSafeInteger(layer) || !Number.isInteger(part) || !names[part]) invalid();
      const length = Math.hypot(...vector.map((n, i) => n * scale[i])) * (1 + 1 / steps);
      if (!Number.isFinite(length) || length <= 0) invalid();
      return { name: names[part], layer, length };
    });
    const grouped = new Map();
    for (const slat of slats) {
      const length = Number(slat.length.toFixed(3));
      const key = JSON.stringify([slat.name, length]);
      if (!grouped.has(key)) grouped.set(key, { name: slat.name, length, quantity: 0 });
      grouped.get(key).quantity++;
    }
    return { model, slats, cuts: [...grouped.values()] };
  }
  function csv(cuts) {
    const quote = name => '"' + (/^[=+\-@]/.test(name) ? "'" : "") + name.replaceAll('"', '""') + '"';
    return "\uFEFFالقطعة,الطول (مم),العدد\r\n" +
      cuts.map(cut => [quote(cut.name), cut.length, cut.quantity].join(",")).join("\r\n");
  }
  if (typeof module !== "undefined" && module.exports) module.exports = { parse, csv };
  else root.MarkDesignerHyperwood = { parse, csv };
})(globalThis);
