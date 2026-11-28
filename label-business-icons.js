/* Decorative local catalog glyphs for both Mark surfaces. Stock outlines use the
   existing ui-icons.js artwork. Product-specific outlines are authored for Mark. */
(function (root) {
  'use strict';
  const paths = Object.freeze({
    "languages": '<path d="M3 5h11m-6-3v3m4 0c-1 5-4 8-8 10m2-7c1 2 3 4 5 5m2 8 4-10 4 10m-6.5-4h5"/>',
    "archive": "<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\" /><path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8\" /><path d=\"M10 12h4\" />",
    "armchair": "<path d=\"M6 10V7a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3\"/><path fill=\"currentColor\" fill-opacity=\".1\" d=\"M7 13v-2a2 2 0 0 0-4 0v5a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-5a2 2 0 0 0-4 0v2Z\"/><path d=\"M7 13h10M6 19v2m12-2v2\"/>",
    "bed-double": "<path d=\"M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8\" /> <path d=\"M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4\" /> <path d=\"M12 4v6\" /> <path d=\"M2 18h20\" />",
    "building-2": "<path d=\"M10 12h4\" /><path d=\"M10 8h4\" /><path d=\"M14 21v-3a2 2 0 0 0-4 0v3\" /><path d=\"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2\" /><path d=\"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16\" />",
    "circle-check": "<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"m16 9-5.5 5.5L8 12\" />",
    "clipboard-list": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\" /><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\" /><path d=\"M12 11h4\" /><path d=\"M12 16h4\" /><path d=\"M8 11h.01\" /><path d=\"M8 16h.01\" />",
    "furniture-coffee-table": "<rect x=\"2.5\" y=\"9\" width=\"19\" height=\"4\" rx=\"2\" fill=\"currentColor\" fill-opacity=\".1\"/><path d=\"m6 13-1 6m13-6 1 6M6 17h12M9 9V6h4v3m0-3h1a1 1 0 0 1 0 2h-1\"/>",
    "furniture-console": "<rect x=\"3\" y=\"6\" width=\"18\" height=\"8\" rx=\"2\" fill=\"currentColor\" fill-opacity=\".1\"/><path d=\"M12 6v8M5 14v6m14-6v6M7 10h1m8 0h1M5 18h14\"/>",
    "furniture-desk": "<path d=\"M3 11h18M5 11v8m14-8v8M15 11v5h4\"/><rect x=\"8\" y=\"4\" width=\"8\" height=\"5\" rx=\"1\"/><path d=\"M12 9v2\"/>",
    "furniture-dining-table": "<rect x=\"3\" y=\"7\" width=\"18\" height=\"4\" rx=\"1\"/><path d=\"M5 11v8m14-8v8\"/>",
    "furniture-side-table": "<ellipse cx=\"12\" cy=\"8\" rx=\"8\" ry=\"3\" fill=\"currentColor\" fill-opacity=\".1\"/><path d=\"M4 8v2c0 1.7 3.6 3 8 3s8-1.3 8-3V8M7 12v8m10-8v8M7 17h10\"/>",
    "furniture-tv-console": "<rect x=\"5\" y=\"3\" width=\"14\" height=\"9\" rx=\"1.5\"/><path d=\"M12 12v3m-3 0h6\"/><rect x=\"2\" y=\"15\" width=\"20\" height=\"5\" rx=\"1.5\" fill=\"currentColor\" fill-opacity=\".1\"/><path d=\"M9 15v5m6-5v5M4 20v1m16-1v1\"/>",
    "house": "<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\" /><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\" />",
    "key-round": "<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\" /><circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" />",
    "link": "<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\" /><path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\" />",
    "message-circle": "<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\" />",
    "package": "<path d=\"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z\" /><path d=\"M12 22V12\" /><polyline points=\"3.29 7 12 12 20.71 7\" /><path d=\"m7.5 4.27 9 5.15\" />",
    "ruler": "<path d=\"M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z\" /><path d=\"m14.5 12.5 2-2\" /><path d=\"m11.5 9.5 2-2\" /><path d=\"m8.5 6.5 2-2\" /><path d=\"m17.5 15.5 2-2\" />",
    "settings": "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\" /><circle cx=\"12\" cy=\"12\" r=\"3\" />",
    "shopping-cart": "<path d=\"m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18\" /><path d=\"M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25\" /><circle cx=\"18\" cy=\"20\" r=\"2\" /><circle cx=\"8\" cy=\"20\" r=\"2\" />",
    "sofa": "<path d=\"M5 10V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v2M12 5v8\"/><path fill=\"currentColor\" fill-opacity=\".1\" d=\"M6 13v-1.5a2 2 0 0 0-4 0V17a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5.5a2 2 0 0 0-4 0V13Z\"/><path d=\"M6 13h12M6 19v2m12-2v2\"/>",
    "store": "<path d=\"M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5\" /><path d=\"M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244\" /><path d=\"M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05\" />",
    "tag": "<path d=\"M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z\" /><circle cx=\"7.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" />",
    "truck": "<path d=\"M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2\" /><path d=\"M15 18H9\" /><path d=\"M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14\" /><circle cx=\"17\" cy=\"18\" r=\"2\" /><circle cx=\"7\" cy=\"18\" r=\"2\" />",
    "warehouse": "<path d=\"M18 21V10a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v11\" />\n  <path d=\"M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 1.132-1.803l7.95-3.974a2 2 0 0 1 1.837 0l7.948 3.974A2 2 0 0 1 22 8z\" />\n  <path d=\"M6 13h12\" />\n  <path d=\"M6 17h12\" />",
    "hardware-hinge": "<path d=\"m3 5 7 2v10l-7 2Z M21 5l-7 2v10l7 2Z\"/><rect x=\"10\" y=\"4\" width=\"4\" height=\"16\" rx=\"1.6\"/><path d=\"M10 9h4m-4 6h4M6.5 9h.1m-.1 6h.1m10.9-6h.1m-.1 6h.1\"/>",
    "hardware-handle": "<path d=\"M4 16v-4a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v4h-3v-4a3 3 0 0 0-3-3h-4a3 3 0 0 0-3 3v4Z\"/><path d=\"M3 18h5m8 0h5\"/>",
    "drawer-slide": "<rect x=\"2.5\" y=\"6\" width=\"15\" height=\"6\" rx=\"1.3\"/><path d=\"M7 12v3h14v-5h-3.5M5.5 9h.1m3 0h.1m4 0h.1m5.5 3.5h.1M5 19h12m-2-2 2 2-2 2\"/>",
    "furniture-connector": "<path d=\"M3 5h5v9h11v5H3Z\"/><path d=\"M5.5 8v.1m0 7.5v.1m8.5.9h.1\"/><circle cx=\"17\" cy=\"7\" r=\"4\"/><path d=\"m15.5 8.5 3-3\"/>",
    "upholstery-fabric": "<path d=\"M4 8a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v2l-5 9H3l3-7\"/><circle cx=\"7\" cy=\"8\" r=\"3\"/><path d=\"M10 8h9M8 15l2-3m1 5 3-5m-7 2h8\"/>",
    "upholstery-foam": "<path d=\"m3 9 12-5 6 3v9l-12 5-6-3Zm0 0 6 3 12-5M9 12v9\"/><path d=\"M12.5 14.5h.1m3 1h.1m2.2-4.2h.1m-11.9 2.9h.1\"/>",
    "kitchen-cabinet": "<rect x=\"3\" y=\"4\" width=\"18\" height=\"15\" rx=\"1.3\"/><path d=\"M3 8h18m-9 0v11m-8 2h16m-11-10v2m6-2v2m-5-7h4\"/>",
    "kitchen-worktop": "<path d=\"m2 11 5-5h15l-5 5Zm0 0v3h15l5-5V6M5 14v5m9-5v5m5-7v4\"/><path d=\"M9 8.5h4\"/>",
    "bedroom-wardrobe": "<rect x=\"4\" y=\"3\" width=\"16\" height=\"17\" rx=\"1.2\"/><path d=\"M12 3v17m-3-9v2m6-2v2M6 20v1m12-1v1\"/>",
  });
  const added = Object.freeze(["hardware-hinge","hardware-handle","drawer-slide","furniture-connector","upholstery-fabric","upholstery-foam","kitchen-cabinet","kitchen-worktop","bedroom-wardrobe"]);
  function has(name) {
    return typeof name === 'string' && Object.prototype.hasOwnProperty.call(paths, name);
  }
  function svg(name) {
    const body = paths[has(name) ? name : 'tag'];
    return '<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
  }
  const api = Object.freeze({has, svg, added});
  root.WFLabelBusinessIcons = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
