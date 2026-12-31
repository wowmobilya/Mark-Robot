/* Shared Mark route artwork. Lucide-derived geometry is covered by vendor/LUCIDE-LICENSE.txt.
   Source artwork for the three colored section icons is recorded in assets/mark-section/PROVENANCE.json. */
(function(root) {
  'use strict';
  const glyphs = {
    "device-folder": "<path d=\"M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>",
    "camera": "<path d=\"M4.5 7h3L9 4h6l1.5 3h3A2.5 2.5 0 0 1 22 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 17.5v-8A2.5 2.5 0 0 1 4.5 7Z\"/><circle cx=\"12\" cy=\"13.5\" r=\"3.5\"/>",
    "fit-view": "<path d=\"M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3m0 8v3a2 2 0 0 1-2 2h-3m-8 0H5a2 2 0 0 1-2-2v-3M9 12h6m-3-3v6\"/>",
    "image-export": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><circle cx=\"8\" cy=\"8\" r=\"1.5\"/><path d=\"m3 17 5-5 3 3m4-5v8m-3-3 3 3 3-3\"/>",
    "save-view": "<path d=\"M4 4h13l3 3v13H4ZM8 4v5h8V4m-8 16v-6h8v6\"/>",
    "zoom-in": "<circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\"/><path d=\"m16 16 5 5m-13.5-10.5h6m-3-3v6\"/>",
    "zoom-out": "<circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\"/><path d=\"m16 16 5 5m-13.5-10.5h6\"/>",
    "archive": "<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\"/><path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8\"/><path d=\"M10 12h4\"/>",
    "arrow-left": "<path d=\"m12 19-7-7 7-7\"/><path d=\"M19 12H5\"/>",
    "arrow-left-right": "<path d=\"M8 3 4 7l4 4\"/><path d=\"M4 7h16\"/><path d=\"m16 21 4-4-4-4\"/><path d=\"M20 17H4\"/>",
    "assistant": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"15\" rx=\"4\"/><path d=\"M12 5V2M9 15q3 2 6 0\"/><g fill=\"currentColor\" stroke=\"none\"><ellipse cx=\"8\" cy=\"11\" rx=\"1.2\" ry=\"1.7\"/><ellipse cx=\"16\" cy=\"11\" rx=\"1.2\" ry=\"1.7\"/></g>",
    "bell": "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>",
    "cad": "<path d=\"M12 2.7 21 7.5v9L12 21.3l-9-4.8v-9ZM3 7.5l9 4.3 9-4.3\"/><g fill=\"currentColor\" stroke=\"none\"><ellipse cx=\"8.4\" cy=\"14.3\" rx=\"1\" ry=\"1.48\"/><ellipse cx=\"15.6\" cy=\"14.3\" rx=\"1\" ry=\"1.48\"/></g><path d=\"M10.5 16.6q1.5 1.2 3 0\" stroke-width=\"1.24\"/>",
    "calculator": "<rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\"/><line x1=\"8\" x2=\"16\" y1=\"6\" y2=\"6\"/><line x1=\"16\" x2=\"16\" y1=\"14\" y2=\"18\"/><path d=\"M16 10h.01\"/><path d=\"M12 10h.01\"/><path d=\"M8 10h.01\"/><path d=\"M12 14h.01\"/><path d=\"M8 14h.01\"/><path d=\"M12 18h.01\"/><path d=\"M8 18h.01\"/>",
    "calendar-days": "<path d=\"M8 2v3\"/><path d=\"M16 2v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M8 13h.01\"/><path d=\"M12 13h.01\"/><path d=\"M16 13h.01\"/><path d=\"M8 17h.01\"/><path d=\"M12 17h.01\"/><path d=\"M16 17h.01\"/>",
    "cashbox": "<rect x=\"3\" y=\"7\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M8 7V4h8v3M3 13h18m-10 1h2\"/>",
    "chart-column": "<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/><path d=\"M18 17V9\"/><path d=\"M13 17V5\"/><path d=\"M8 17v-3\"/>",
    "chart-no-axes-combined": "<path d=\"M12 16v5\"/><path d=\"M16 14.639V21\"/><path d=\"M20 10.656V21\"/><path d=\"m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15\"/><path d=\"M4 18.463V21\"/><path d=\"M8 14.656V21\"/>",
    "chat": "<path d=\"M3.1 21v-9.6c0-3.5 2.45-6.2 5.9-6.2h6.2a5.65 5.65 0 0 1 5.7 5.65v2.62a5.65 5.65 0 0 1-5.7 5.65H7L3.1 21Zm5.85-15.8V2.15h6.1V5.2\"/><g fill=\"currentColor\" stroke=\"none\"><ellipse cx=\"8.4\" cy=\"11\" rx=\"1.48\" ry=\"2.2\"/><ellipse cx=\"15.4\" cy=\"11\" rx=\"1.48\" ry=\"2.2\"/><path d=\"M8.6 14.35c2.25 1.12 4.65 1.22 6.86-.32-.2 2.08-1.64 3.42-3.43 3.42-1.66 0-2.92-1.14-3.43-3.1Z\"/></g>",
    "clipboard-list": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"M12 11h4\"/><path d=\"M12 16h4\"/><path d=\"M8 11h.01\"/><path d=\"M8 16h.01\"/>",
    "credit-card": "<rect width=\"20\" height=\"14\" x=\"2\" y=\"5\" rx=\"2\"/><line x1=\"2\" x2=\"22\" y1=\"10\" y2=\"10\"/><path d=\"M6 14h2\"/>",
    "design": "<path d=\"M4 4h16v16H4zM4 9h16M9 4v16m4-4 3-3m-3 0v3h3\"/>",
    "designer": "<rect x=\"3.2\" y=\"3\" width=\"17.6\" height=\"12.4\" rx=\"3\"/><path d=\"M5 17.7h14M7.5 20.9h9\"/><g fill=\"currentColor\" stroke=\"none\"><ellipse cx=\"8.4\" cy=\"8.6\" rx=\"1\" ry=\"1.48\"/><ellipse cx=\"15.6\" cy=\"8.6\" rx=\"1\" ry=\"1.48\"/></g><path d=\"M10.5 11.4q1.5 1.2 3 0\" stroke-width=\"1.24\"/>",
    "factory": "<path d=\"M3 21V10l6 4V9l6 4V4h4l2 17ZM7 17v1m5-1v1m5-1v1\"/>",
    "file-pen-line": "<path d=\"M14.364 13.634a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506l4.013-4.009a1 1 0 0 0-3.004-3.004z\"/><path d=\"M14.487 7.858A1 1 0 0 1 14 7V2\"/><path d=\"M20 19.645V20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l2.516 2.516\"/><path d=\"M8 18h1\"/>",
    "file-text": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/>",
    "files": "<path d=\"M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8\"/><path d=\"M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z\"/><path d=\"M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1\"/>",
    "folder-open": "<path d=\"m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2\"/>",
    "globe": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/><path d=\"M2 12h20\"/>",
    "headset": "<path d=\"M3 13v-1a9 9 0 1 1 18 0v1M3 12h3v6H3Zm15 0h3v6h-3Zm3 6a3 3 0 0 1-3 3h-3\"/>",
    "house": "<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>",
    "id-card": "<path d=\"M13 19a4 4 0 00-8 0\"/><path d=\"M16 10h2\"/><path d=\"M16 14h2\"/><circle cx=\"9\" cy=\"12\" r=\"3\"/><rect x=\"2\" y=\"5\" width=\"20\" height=\"14\" rx=\"2\"/>",
    "image": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/>",
    "info": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/>",
    "layers": "<path d=\"m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5\"/>",
    "metals": "<path d=\"m8 3-3 5h14l-3-5Zm-4 9-3 6h11l-3-6Zm11 0-3 6h11l-3-6Z\"/>",
    "my-orders": "<path d=\"m3 7 9-4 9 4v7M3 7v10l9 4v-10M3 7l9 4 9-4m-4 11 2 2 3-4\"/>",
    "package": "<path d=\"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z\"/><path d=\"M12 22V12\"/><polyline points=\"3.29 7 12 12 20.71 7\"/><path d=\"m7.5 4.27 9 5.15\"/>",
    "package-plus": "<path d=\"m3 7 9-4 9 4v5M3 7v10l9 4 3-1.3M3 7l9 4 9-4m-9 4v10M7.5 5l9 4m2 6v6m-3-3h6\"/>",
    "payroll": "<rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><circle cx=\"8\" cy=\"10\" r=\"2\"/><path d=\"M4.5 16a3.6 3.6 0 0 1 7 0M14 8h4m-4 4h4m-4 4h4\"/>",
    "phone": "<path d=\"M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384\"/>",
    "plans": "<rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M3 9h18m-12 5 2 2 4-4\"/>",
    "prayer": "<path d=\"M3 21h18M6 21v-7h12v7M7.5 14c0-4 2.5-4.5 4.5-8 2 3.5 4.5 4 4.5 8M10 21v-3a2 2 0 0 1 4 0v3M3 19v-8m18 8v-8m-18 0 1.4-2.7M21 11l-1.4-2.7M13.5 2.5a2 2 0 0 0 2.7 2.7 2.2 2.2 0 0 1-2.7-2.7Z\"/>",
    "print-history": "<path d=\"M7 8V3h10v5M7 17H3V9h18v7M7 14h6m-6 0v7h6\"/><circle cx=\"18\" cy=\"18\" r=\"4\"/><path d=\"M18 16v2l1 1\"/>",
    "purchase-orders": "<path d=\"m3 7 9-4 9 4v10l-9 4-9-4ZM3 7l9 4 9-4m-9 4v10m-4-8-2-1m12 1-2 1\"/>",
    "purchase-plan": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M8 3v4m8-4v4M3 10h18m-12 6 2 2 4-4\"/>",
    "receipt": "<path d=\"M12 17V7\"/><path d=\"M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8\"/><path d=\"M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z\"/>",
    "release-notes": "<path d=\"M14 3H5v18h14V8Zm0 0v5h5M8 11h8m-8 6 3-3 3 3m-3-3v5\"/>",
    "review": "<path d=\"M9 4h11M9 12h11M9 20h11M3 4l1 1 2-2m-3 9 1 1 2-2m-3 9 1 1 2-2\"/>",
    "scan-barcode": "<path d=\"M3 7V5a2 2 0 0 1 2-2h2\"/><path d=\"M17 3h2a2 2 0 0 1 2 2v2\"/><path d=\"M21 17v2a2 2 0 0 1-2 2h-2\"/><path d=\"M7 21H5a2 2 0 0 1-2-2v-2\"/><path d=\"M8 7v10\"/><path d=\"M12 7v10\"/><path d=\"M17 7v10\"/>",
    "scroll-text": "<path d=\"M15 12h-5\"/><path d=\"M15 8h-5\"/><path d=\"M19 17V5a2 2 0 0 0-2-2H4\"/><path d=\"M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3\"/>",
    "search": "<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>",
    "server": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"8\" rx=\"2\"/><rect x=\"3\" y=\"13\" width=\"18\" height=\"8\" rx=\"2\"/><path d=\"M7 7h.01M7 17h.01M12 7h5m-5 10h5\"/>",
    "server-guide": "<path d=\"M12 7a7 7 0 0 0-9-3v14a7 7 0 0 1 9 3 7 7 0 0 1 9-3V4a7 7 0 0 0-9 3Zm0 0v14M6 8h2M6 12h2m8-4h2m-2 4h2\"/>",
    "settings": "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
    "shield-check": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>",
    "shopping-cart": "<path d=\"m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18\"/><path d=\"M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25\"/><circle cx=\"18\" cy=\"20\" r=\"2\"/><circle cx=\"8\" cy=\"20\" r=\"2\"/>",
    "showroom-cards": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18M9 9v12m4-7h4m-4 3h4\"/>",
    "sparkles": "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/>",
    "store": "<path d=\"M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5\"/><path d=\"M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244\"/><path d=\"M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05\"/>",
    "tag": "<path d=\"M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z\"/><circle cx=\"7.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>",
    "truck": "<path d=\"M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2\"/><path d=\"M15 18H9\"/><path d=\"M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14\"/><circle cx=\"17\" cy=\"18\" r=\"2\"/><circle cx=\"7\" cy=\"18\" r=\"2\"/>",
    "user-plus": "<circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2m3-14v6m-3-3h6\"/>",
    "users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>",
    "wallet": "<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\"/><path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\"/>",
    "weather": "<path d=\"M8 3v2M3 8H1m2-5 1.5 1.5M12.5 5A4.5 4.5 0 0 0 5 11m2 7a4 4 0 1 1 .7-7.9 5.5 5.5 0 0 1 10.5 1.4A3.3 3.3 0 1 1 19 18H7Z\"/>",
    "workflow": "<circle cx=\"5\" cy=\"5\" r=\"2\"/><circle cx=\"19\" cy=\"12\" r=\"2\"/><circle cx=\"5\" cy=\"19\" r=\"2\"/><path d=\"M7 5h3c4 0 3 7 7 7M7 19h3c4 0 3-7 7-7\"/>"
  };
  const duo=(base,detail)=>'<path fill="currentColor" fill-opacity=".13" d="'+base+'"/><path d="'+detail+'"/>';
  // Time-sensitive actions keep distinct shapes in grayscale and in high contrast.
  const signals = {
    'order-late': duo('M16 19a9 9 0 1 1 4.8-9.8','M12 7v5l-3 2m11-1v4m0 3.5h.01'),
    'payment-due': duo('M10 18H4q-2 0-2-2V7q0-2 2-2h14q2 0 2 2v2M2 9h18','M5 14h3m4 2.5a5 5 0 1 0 10 0 5 5 0 0 0-10 0m5-2.5v2.5l1.5 1'),
    'dispatch-today': duo('M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Z','M7 3v4m10-4v4M3 10h18M8 15.5l2.6 2.5 5.4-5'),
    'price-missing': duo('M3 5q0-2 2-2h8l9 9-10 10-9-9Z','M7 7h.1m5.1 2v4m0 3h.01'),
    'receipts-today': duo('M3 13v6q0 2 2 2h14q2 0 2-2v-6h-4l-2 3H9l-2-3Z','M12 2v9m-4-4 4 4 4-4'),
    'customer-credit': duo('M5 6h14q2 0 2 2v10q0 2-2 2H5q-3 0-3-3V7q0-2 3-2l11-3v4Z','M7 13h6m-3-3v6m7-3h.2'),
    'brief-view': duo('M4 3h16q1 0 1 1v16q0 1-1 1H4q-1 0-1-1V4q0-1 1-1Z','M3 9h18M9 9v12m4-8h4m-4 4h2'),
    'focus-view': duo('M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3M3 16v3q0 2 2 2h3m8 0h3q2 0 2-2v-3','M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0')
  };
  Object.assign(glyphs,signals);
  const routes = {
    ...Object.fromEntries(Object.keys(signals).map(key=>[key,key])),
    "dashboard": "house",
    "holidays": "calendar-days",
    "friday-sermon": "scroll-text",
    "prayer-times": "prayer",
    "weather-day": "weather",
    "companies": "users",
    "products": "package",
    "cart": "shopping-cart",
    "invoices": "receipt",
    "add-company": "user-plus",
    "add-product": "package-plus",
    "create-invoice": "file-pen-line",
    "select-client-type": "id-card",
    "select-invoice-type": "files",
    "payment-management": "credit-card",
    "cashboxes": "cashbox",
    "reports": "chart-column",
    "exchange": "arrow-left-right",
    "settings": "settings",
    "quick-barcode": "scan-barcode",
    "notifications": "bell",
    "package-labels": "tag",
    "product-costs": "calculator",
    "invoice-archive": "archive",
    "manufacturing": "factory",
    "workflows": "workflow",
    "cad": "cad",
    "mark-designer": "designer",
    "smart-studio": "sparkles",
    "material-library": "layers",
    "cost-analysis": "chart-no-axes-combined",
    "print-history": "print-history",
    "review-center": "review",
    "daily-tasks": "clipboard-list",
    "global-search": "search",
    "purchase-planner": "purchase-plan",
    "purchase-followup": "truck",
    "gallery": "store",
    "gallery-orders": "purchase-orders",
    "my-orders": "my-orders",
    "gallery-studio": "image",
    "chat": "chat",
    "communications": "phone",
    "files": "folder-open",
    "mark-device-tools": "device-folder",
    "finance": "wallet",
    "payroll": "payroll",
    "metals": "metals",
    "assistant": "assistant",
    "server-admin": "server",
    "wfShowroomCardsNav": "showroom-cards",
    "wfAccountStatementNav": "file-text",
    "wfNotificationsNav": "bell",
    "wfMarkHelpNav": "info",
    "support": "headset",
    "website": "globe",
    "wfSidebarReleaseNotes": "release-notes",
    "wfSidebarAppPermissions": "shield-check",
    "wfEmployeeSupportNav": "shield-check",
    "home": "house",
    "plans": "plans",
    "calls": "phone",
    "server-guide": "server-guide",
    "calendar": "calendar-days",
    "clipboard-list": "clipboard-list",
    "package": "package",
    "design": "design",
    "cost": "calculator",
    "users": "users",
    "back": "arrow-left",
    "phone": "phone",
    "tool-photo": "camera",
    "tool-plan": "design",
    "tool-zoom-in": "zoom-in",
    "tool-zoom-out": "zoom-out",
    "tool-reset-view": "fit-view",
    "tool-image-export": "image-export",
    "tool-save-view": "save-view"
  };
  const attributes = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"';
  const images = Object.freeze({cad:'cad.webp','mark-designer':'designer.webp',chat:'chat.webp'});
  const base = root.document?.currentScript?.src || root.document?.baseURI;
  const cache = new Map();

  // Original WOW business artwork. The silhouette is shared by headings,
  // sidebar masks, shortcuts and the small, two-tone action tiles.
  const business = root.WFBusinessApp==='accounting'||root.WFBusinessApp==='showroom';
  if(business)Object.assign(glyphs,{
    house:duo('M3 10 12 3l9 7v9q0 2-2 2H5q-2 0-2-2Z','M9 21v-6q0-2 2-2h2q2 0 2 2v6'),
    users:duo('M4 20q-2 0-2-2 0-5 7-5t7 5q0 2-2 2Zm1-13a4 4 0 1 0 8 0 4 4 0 1 0-8 0','M16 4a3.5 3.5 0 0 1 0 7m2 3q4 .7 4 5h-3'),
    package:duo('m12 2 9 5v10l-9 5-9-5V7Z','m3 7 9 5 9-5m-9 5v10M7.5 4.5l9 5v4'),
    receipt:duo('M5 5q0-2 2-2h10q2 0 2 2v16l-3.5-2-3.5 2-3.5-2L5 21Z','M9 7h6M9 11h6m-6 4h3'),
    'shopping-cart':duo('M5 6h16l-1.8 8.2q-.2 1-1.5 1H9q-1.4 0-1.7-1.4Z','M5 6 4 3H2m7.2 16.5a1 1 0 1 0 2 0 1 1 0 1 0-2 0m7 0a1 1 0 1 0 2 0 1 1 0 1 0-2 0M10 10h6'),
    'credit-card':duo('M5 5h14q3 0 3 3v8q0 3-3 3H5q-3 0-3-3V8q0-3 3-3Z','M2 10h20M6 15h4m6 0h2'),
    wallet:duo('M5 6h14q2 0 2 2v10q0 2-2 2H5q-3 0-3-3V7q0-2 3-2l11-3v4Z','M21 10h-5a3 3 0 0 0 0 6h5m-4.6-3h.1'),
    cashbox:duo('M5 3h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Z','M6 20v1.5M18 20v1.5M6.5 11.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0m10.8-2v4m-7.3-2 2-2'),
    'chart-column':duo('M3 16h4v5H3Zm7-5h4v10h-4Zm7-4h4v14h-4Z','m3 9 5-5 4 2 5-4'),
    'arrow-left-right':duo('M3 7h17l-4-4m5 14H4l4 4','M20 7l-4 4M4 17l4-4'),
    calculator:duo('M7 2h10q3 0 3 3v14q0 3-3 3H7q-3 0-3-3V5q0-3 3-3Z','M8 7h8m-8 5h.2m3.7 0h.2m3.7 0h.2m-8 5h.2m3.7 0h.2m3.7 0h.2'),
    factory:duo('M3 20V9l6 4V9l5 3 1-9h4l2 17Z','M7 16v.6m4-.6v.6m4-.6v.6'),
    payroll:duo('M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2Z','M6.4 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 16q2.5-3 5 0m3-6h4m-4 4h3'),
    'file-text':duo('M5 5q0-2 2-2h7l5 5v11q0 2-2 2H7q-2 0-2-2Z','M14 3v5h5M9 12h6m-6 4h4'),
    'folder-open':duo('M3 19V6q0-2 2-2h5l2 3h6q2 0 2 2v2H7L4 19Z','M4 19h15l3-8h-3'),
    metals:duo('M9 4h6l2 6H7Zm-5 9h5l2 6H2Zm11 0h5l2 6h-9Z','M11 7h2'),
    'scan-barcode':duo('M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3M3 16v3q0 2 2 2h3m8 0h3q2 0 2-2v-3','M7 8v8m3-8v8m4-8v8m3-8v8'),
    bell:duo('M4 17q2-3 2-8a6 6 0 1 1 12 0q0 5 2 8Z','M10 20a2.6 2.6 0 0 0 4 0M12 2v1'),
    'calendar-days':duo('M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3Z','M8 3v4m8-4v4M3 10h18M8 14h.3m3.6 0h.3m3.6 0h.3M8 17h.3m3.6 0h.3'),
    store:duo('M5 4h14l3 7q-2 4-5 1-2.5 3-5 0-2.5 3-5 0-3 3-5-1Z','M4 14v6h16v-6m-10 6v-4h4v4'),
    layers:duo('M2 8 12 3l10 5-10 5Z','M3 12l9 5 9-5M3 16l9 5 9-5'),
    archive:duo('M4 9h16v9q0 2-2 2H6q-2 0-2-2Z','M3 4h18v5H3Zm7 9h4'),
    tag:duo('M3 5q0-2 2-2h8l9 9-10 10-9-9Z','M7 8a1 1 0 1 0 2 0 1 1 0 1 0-2 0'),
    'clipboard-list':duo('M8 5H6q-2 0-2 2v12q0 2 2 2h12q2 0 2-2V7q0-2-2-2h-2Z','M8 3h8v4H8Zm0 9 2 2 5-4m-7 7h8')
  });

  function lookup(key) {
    return typeof key === 'string' && Object.hasOwn(routes, key) ? glyphs[routes[key]] : null;
  }

  function outline(key) {
    const body = lookup(key);
    return body ? '<svg class="wf-mark-section-icon" aria-hidden="true" focusable="false" ' + attributes + ' stroke="currentColor">' + body + '</svg>' : null;
  }

  function artwork(key) {
    if (typeof key !== 'string' || !Object.hasOwn(images, key)) return null;
    const path = 'assets/mark-section/' + images[key];
    return base ? new URL(path, base).href : path;
  }

  function svg(key) {
    const image = artwork(key);
    if (!image) return outline(key);
    const href = image.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    return '<svg class="wf-mark-section-icon wf-mark-section-art" aria-hidden="true" focusable="false" ' + attributes +
      '><image href="' + href + '" width="24" height="24"/></svg>';
  }

  function mask(key) {
    const body = lookup(key);
    if (!body) return null;
    if (!cache.has(body)) {
      const markup = '<svg ' + attributes + ' stroke="black">' + body.replaceAll('currentColor', 'black') + '</svg>';
      cache.set(body, 'url("data:image/svg+xml,' + encodeURIComponent(markup) + '")');
    }
    return cache.get(body);
  }

  const api = Object.freeze({svg, mask, artwork});
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WFMarkSectionIcons = api;
})(globalThis);
