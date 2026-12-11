importScripts('./install-identity.js?v=282');
importScripts('./modules/platform/push/wow-push-sw.js?v=283');
const CACHE_NAME = 'wow-furniture-v591-cloud';
const urlsToCache = [
  './modules/cad/bedroom-factory-workpiece.mjs?v=591',
  './modules/cad/bedroom-factory-auto.mjs?v=591',
  './modules/cad/bedroom-factory-supply.mjs?v=591',
  './modules/cad/bedroom-back-decors.mjs?v=591',
  './modules/cad/bedroom-back-drawing.mjs?v=591',
  './modules/cad/bedroom-factory-fit.mjs?v=591',
  './modules/cad/bedroom-factory-profile.mjs?v=591',
  './modules/cad/bedroom-factory-route.mjs?v=591',
  './modules/cad/bedroom-factory.css?v=591',
  './modules/cad/bedroom-factory.mjs?v=591',
  './modules/cad/bedroom-production-line.mjs?v=591',
  './cad-copy.js?v=591',
  './cad-materials.mjs?v=591',
  './cad-seating-preview.mjs?v=591',
  './cad-sheet-layout.mjs?v=591',
  './modules/cad/bedroom-attic.mjs?v=591',
  './modules/cad/bedroom-controls.css?v=591',
  './modules/cad/bedroom-viewport.mjs?v=591',
  './modules/cad/bedroom-room.mjs?v=591',
  './modules/cad/bedroom-smart-room.mjs?v=591',
  './cad-assembly-glb.mjs?v=591',
  './cad-glb.mjs?v=591',
  './cad-workspace.css?v=591',
  './assets/cad-materials/wardrobe/back-starwood-ceviz.jpg',
  './assets/cad-materials/wardrobe/back-yildiz-avanos-ceviz.jpg',
  './assets/cad-materials/wardrobe/back-yildiz-safir-mese.jpg',
  './assets/cad-factory/wardrobe-line.jpg',
  './modules/cad/bedroom-rear-seam.mjs?v=591',
  './cad-core.js?v=591',
  './modules/cad/bedroom-assembly-order.mjs?v=591',
  './modules/cad/bedroom-corner.mjs?v=591',
  './modules/cad/bedroom-cut-cards.mjs?v=591',
  './modules/cad/bedroom-design-file.mjs?v=591',
  './modules/cad/bedroom-fitting-cards.mjs?v=591',
  './modules/cad/bedroom-fitting-inspection.mjs?v=591',
  './modules/cad/bedroom-hardware.mjs?v=591',
  './modules/cad/bedroom-realistic.mjs?v=591',
  './modules/cad/bedroom-rebate.mjs?v=591',
  './modules/cad/bedroom-shelf-pin.mjs?v=591',
  './modules/cad/bedroom-studio.mjs?v=591',
  './modules/cad/bedroom-turkish-manuals.mjs?v=591',
  './modules/cad/bedroom-wardrobe.mjs?v=591',
  './modules/cad/bedroom-workshop.mjs?v=591',
  './modules/cad/bedroom-capacity-report.mjs?v=591',
  './modules/cad/bedroom-card-elevation.mjs?v=591',
  './modules/cad/bedroom-concealed-runner.mjs?v=591',
  './modules/cad/bedroom-contents.mjs?v=591',
  './modules/cad/bedroom-drill-pack.mjs?v=591',
  './modules/cad/bedroom-edgeband.mjs?v=591',
  './modules/cad/bedroom-fitting-assist.mjs?v=591',
  './modules/cad/bedroom-joinery.mjs?v=591',
  './modules/cad/bedroom-layout-assist.mjs?v=591',
  './modules/cad/bedroom-live-build-worker.mjs?v=591',
  './modules/cad/bedroom-models.mjs?v=591',
  './modules/cad/bedroom-photo-ray.mjs?v=591',
  './modules/cad/bedroom-photo.mjs?v=591',
  './modules/cad/bedroom-plan.mjs?v=591',
  './modules/cad/bedroom-room-ar.mjs?v=591',
  './modules/cad/bedroom-selection.mjs?v=591',
  './modules/cad/bedroom-shape-starts.mjs?v=591',
  './modules/cad/bedroom-shop-plan.mjs?v=591',
  './modules/cad/bedroom-showroom.mjs?v=591',
  './modules/cad/bedroom-video.mjs?v=591',
  './cad-design-command.mjs?v=591',
  './cad-workspace.js?v=591',
  './app-updates.js?v=591',
  './release-notes-browser.js?v=591',
  './cad-assembly-glb.mjs?v=590',
  './cad-core.js?v=590',
  './cad-glb.mjs?v=590',
  './cad-rear-rebate.mjs?v=590',
  './cad-sheet-layout.mjs?v=590',
  './modules/cad/bedroom-assembly-order.mjs?v=590',
  './modules/cad/bedroom-contents.mjs?v=590',
  './modules/cad/bedroom-cut-cards.mjs?v=590',
  './modules/cad/bedroom-design-file.mjs?v=590',
  './modules/cad/bedroom-drill-pack.mjs?v=590',
  './modules/cad/bedroom-joinery.mjs?v=590',
  './modules/cad/bedroom-layout-assist.mjs?v=590',
  './modules/cad/bedroom-rebate.mjs?v=590',
  './modules/cad/bedroom-studio.mjs?v=590',
  './modules/cad/bedroom-wardrobe.mjs?v=590',
  './modules/cad/bedroom-workshop.mjs?v=590',
  './modules/cad/bedroom-capacity-report.mjs?v=590',
  './modules/cad/bedroom-card-elevation.mjs?v=590',
  './modules/cad/bedroom-concealed-runner.mjs?v=590',
  './modules/cad/bedroom-corner.mjs?v=590',
  './modules/cad/bedroom-edgeband.mjs?v=590',
  './modules/cad/bedroom-fitting-assist.mjs?v=590',
  './modules/cad/bedroom-fitting-inspection.mjs?v=590',
  './modules/cad/bedroom-hardware.mjs?v=590',
  './modules/cad/bedroom-live-build-worker.mjs?v=590',
  './modules/cad/bedroom-models.mjs?v=590',
  './modules/cad/bedroom-photo-ray.mjs?v=590',
  './modules/cad/bedroom-photo.mjs?v=590',
  './modules/cad/bedroom-plan.mjs?v=590',
  './modules/cad/bedroom-realistic.mjs?v=590',
  './modules/cad/bedroom-room-ar.mjs?v=590',
  './modules/cad/bedroom-selection.mjs?v=590',
  './modules/cad/bedroom-shape-starts.mjs?v=590',
  './modules/cad/bedroom-shop-plan.mjs?v=590',
  './modules/cad/bedroom-showroom.mjs?v=590',
  './modules/cad/bedroom-video.mjs?v=590',
  './cad-design-command.mjs?v=590',
  './cad-workspace.js?v=590',
  './app-updates.js?v=590',
  './release-notes-browser.js?v=590',
  './cad-rear-rebate.mjs?v=589',
  './modules/cad/bedroom-hinge-clearance.mjs?v=589',
  './modules/cad/bedroom-rebate.mjs?v=589',
  './cad-assembly-glb.mjs?v=589',
  './cad-core.js?v=589',
  './cad-glb.mjs?v=589',
  './cad-sheet-layout.mjs?v=589',
  './modules/cad/bedroom-assembly-order.mjs?v=589',
  './modules/cad/bedroom-concealed-runner.mjs?v=589',
  './modules/cad/bedroom-contents.mjs?v=589',
  './modules/cad/bedroom-design-file.mjs?v=589',
  './modules/cad/bedroom-drill-pack.mjs?v=589',
  './modules/cad/bedroom-fitting-assist.mjs?v=589',
  './modules/cad/bedroom-fitting-inspection.mjs?v=589',
  './modules/cad/bedroom-hardware.mjs?v=589',
  './modules/cad/bedroom-joinery.mjs?v=589',
  './modules/cad/bedroom-layout-assist.mjs?v=589',
  './modules/cad/bedroom-realistic.mjs?v=589',
  './modules/cad/bedroom-studio.mjs?v=589',
  './modules/cad/bedroom-wardrobe.mjs?v=589',
  './modules/cad/bedroom-workshop.mjs?v=589',
  './modules/cad/bedroom-capacity-report.mjs?v=589',
  './modules/cad/bedroom-card-elevation.mjs?v=589',
  './modules/cad/bedroom-corner.mjs?v=589',
  './modules/cad/bedroom-cut-cards.mjs?v=589',
  './modules/cad/bedroom-edgeband.mjs?v=589',
  './modules/cad/bedroom-live-build-worker.mjs?v=589',
  './modules/cad/bedroom-models.mjs?v=589',
  './modules/cad/bedroom-photo-ray.mjs?v=589',
  './modules/cad/bedroom-photo.mjs?v=589',
  './modules/cad/bedroom-plan.mjs?v=589',
  './modules/cad/bedroom-room-ar.mjs?v=589',
  './modules/cad/bedroom-selection.mjs?v=589',
  './modules/cad/bedroom-shape-starts.mjs?v=589',
  './modules/cad/bedroom-shop-plan.mjs?v=589',
  './modules/cad/bedroom-showroom.mjs?v=589',
  './modules/cad/bedroom-video.mjs?v=589',
  './cad-design-command.mjs?v=589',
  './cad-workspace.js?v=589',
  './app-updates.js?v=589',
  './release-notes-browser.js?v=589',
  './modules/cad/bedroom-assembly-order.mjs?v=588',
  './cad-core.js?v=588',
  './modules/cad/bedroom-attic.mjs?v=588',
  './modules/cad/bedroom-fitting-assist.mjs?v=588',
  './modules/cad/bedroom-joinery.mjs?v=588',
  './modules/cad/bedroom-realistic.mjs?v=588',
  './modules/cad/bedroom-studio.mjs?v=588',
  './modules/cad/bedroom-wardrobe.mjs?v=588',
  './modules/cad/bedroom-workshop.mjs?v=588',
  './modules/cad/bedroom-capacity-report.mjs?v=588',
  './modules/cad/bedroom-card-elevation.mjs?v=588',
  './modules/cad/bedroom-corner.mjs?v=588',
  './modules/cad/bedroom-cut-cards.mjs?v=588',
  './modules/cad/bedroom-design-file.mjs?v=588',
  './modules/cad/bedroom-drill-pack.mjs?v=588',
  './modules/cad/bedroom-edgeband.mjs?v=588',
  './modules/cad/bedroom-fitting-inspection.mjs?v=588',
  './modules/cad/bedroom-hardware.mjs?v=588',
  './modules/cad/bedroom-layout-assist.mjs?v=588',
  './modules/cad/bedroom-live-build-worker.mjs?v=588',
  './modules/cad/bedroom-models.mjs?v=588',
  './modules/cad/bedroom-photo-ray.mjs?v=588',
  './modules/cad/bedroom-photo.mjs?v=588',
  './modules/cad/bedroom-plan.mjs?v=588',
  './modules/cad/bedroom-room-ar.mjs?v=588',
  './modules/cad/bedroom-selection.mjs?v=588',
  './modules/cad/bedroom-shape-starts.mjs?v=588',
  './modules/cad/bedroom-shop-plan.mjs?v=588',
  './modules/cad/bedroom-showroom.mjs?v=588',
  './modules/cad/bedroom-video.mjs?v=588',
  './cad-workspace.js?v=588',
  './app-updates.js?v=588',
  './release-notes-browser.js?v=588',
  './modules/cad/bedroom-controls.css?v=587',
  './modules/cad/bedroom-fitting-inspection.mjs?v=587',
  './modules/cad/bedroom-rail-socket.mjs?v=587',
  './modules/cad/bedroom-realistic.mjs?v=587',
  './modules/cad/bedroom-studio.mjs?v=587',
  './modules/cad/bedroom-capacity-report.mjs?v=587',
  './modules/cad/bedroom-card-elevation.mjs?v=587',
  './modules/cad/bedroom-corner.mjs?v=587',
  './modules/cad/bedroom-cut-cards.mjs?v=587',
  './modules/cad/bedroom-design-file.mjs?v=587',
  './modules/cad/bedroom-edgeband.mjs?v=587',
  './modules/cad/bedroom-fitting-assist.mjs?v=587',
  './modules/cad/bedroom-layout-assist.mjs?v=587',
  './modules/cad/bedroom-live-build-worker.mjs?v=587',
  './modules/cad/bedroom-models.mjs?v=587',
  './modules/cad/bedroom-photo-ray.mjs?v=587',
  './modules/cad/bedroom-photo.mjs?v=587',
  './modules/cad/bedroom-plan.mjs?v=587',
  './modules/cad/bedroom-room-ar.mjs?v=587',
  './modules/cad/bedroom-selection.mjs?v=587',
  './modules/cad/bedroom-shape-starts.mjs?v=587',
  './modules/cad/bedroom-shop-plan.mjs?v=587',
  './modules/cad/bedroom-showroom.mjs?v=587',
  './modules/cad/bedroom-video.mjs?v=587',
  './modules/cad/bedroom-wardrobe.mjs?v=587',
  './modules/cad/bedroom-workshop.mjs?v=587',
  './cad-workspace.js?v=587',
  './cad-workspace.css?v=587',
  './app-updates.js?v=587',
  './release-notes-browser.js?v=587',
  './modules/cad/bedroom-corner.mjs?v=586',
  './modules/cad/bedroom-design-file.mjs?v=586',
  './modules/cad/bedroom-fitting-cards.mjs?v=586',
  './modules/cad/bedroom-fitting-inspection.mjs?v=586',
  './modules/cad/bedroom-hardware.mjs?v=586',
  './modules/cad/bedroom-joinery.mjs?v=586',
  './modules/cad/bedroom-rail-socket.mjs?v=586',
  './modules/cad/bedroom-realistic.mjs?v=586',
  './modules/cad/bedroom-shelf-pin.mjs?v=586',
  './modules/cad/bedroom-studio.mjs?v=586',
  './modules/cad/bedroom-turkish-manuals.mjs?v=586',
  './modules/cad/bedroom-wardrobe.mjs?v=586',
  './modules/cad/bedroom-capacity-report.mjs?v=586',
  './modules/cad/bedroom-card-elevation.mjs?v=586',
  './modules/cad/bedroom-cut-cards.mjs?v=586',
  './modules/cad/bedroom-drill-pack.mjs?v=586',
  './modules/cad/bedroom-edgeband.mjs?v=586',
  './modules/cad/bedroom-fitting-assist.mjs?v=586',
  './modules/cad/bedroom-layout-assist.mjs?v=586',
  './modules/cad/bedroom-live-build-worker.mjs?v=586',
  './modules/cad/bedroom-models.mjs?v=586',
  './modules/cad/bedroom-photo-ray.mjs?v=586',
  './modules/cad/bedroom-photo.mjs?v=586',
  './modules/cad/bedroom-plan.mjs?v=586',
  './modules/cad/bedroom-room-ar.mjs?v=586',
  './modules/cad/bedroom-selection.mjs?v=586',
  './modules/cad/bedroom-shape-starts.mjs?v=586',
  './modules/cad/bedroom-shop-plan.mjs?v=586',
  './modules/cad/bedroom-showroom.mjs?v=586',
  './modules/cad/bedroom-video.mjs?v=586',
  './modules/cad/bedroom-workshop.mjs?v=586',
  './cad-workspace.js?v=586',
  './app-updates.js?v=586',
  './release-notes-browser.js?v=586',
  './modules/cad/bedroom-rail-space.mjs?v=585',
  './modules/cad/bedroom-starax-lift.mjs?v=585',
  './modules/cad/bedroom-turkish-manuals.mjs?v=585',
  './modules/cad/bedroom-concealed-runner.mjs?v=585',
  './modules/cad/bedroom-led-profiles.mjs?v=585',
  './modules/cad/bedroom-rail-socket.mjs?v=585',
  './modules/cad/bedroom-runner-catalog.mjs?v=585',
  './cad-core.js?v=585',
  './modules/cad/bedroom-contents.mjs?v=585',
  './modules/cad/bedroom-controls.css?v=585',
  './modules/cad/bedroom-corner.mjs?v=585',
  './modules/cad/bedroom-design-file.mjs?v=585',
  './modules/cad/bedroom-fitting-cards.mjs?v=585',
  './modules/cad/bedroom-fitting-inspection.mjs?v=585',
  './modules/cad/bedroom-hardware.mjs?v=585',
  './modules/cad/bedroom-joinery.mjs?v=585',
  './modules/cad/bedroom-models.mjs?v=585',
  './modules/cad/bedroom-realistic.mjs?v=585',
  './modules/cad/bedroom-viewport.mjs?v=585',
  './modules/cad/bedroom-wardrobe.mjs?v=585',
  './modules/cad/bedroom-workshop.mjs?v=585',
  './modules/cad/bedroom-capacity-report.mjs?v=585',
  './modules/cad/bedroom-card-elevation.mjs?v=585',
  './modules/cad/bedroom-cut-cards.mjs?v=585',
  './modules/cad/bedroom-drill-pack.mjs?v=585',
  './modules/cad/bedroom-edgeband.mjs?v=585',
  './modules/cad/bedroom-layout-assist.mjs?v=585',
  './modules/cad/bedroom-live-build-worker.mjs?v=585',
  './modules/cad/bedroom-photo-ray.mjs?v=585',
  './modules/cad/bedroom-photo.mjs?v=585',
  './modules/cad/bedroom-plan.mjs?v=585',
  './modules/cad/bedroom-room-ar.mjs?v=585',
  './modules/cad/bedroom-selection.mjs?v=585',
  './modules/cad/bedroom-shape-starts.mjs?v=585',
  './modules/cad/bedroom-shop-plan.mjs?v=585',
  './modules/cad/bedroom-showroom.mjs?v=585',
  './modules/cad/bedroom-video.mjs?v=585',
  './cad-workspace.css?v=585',
  './cad-workspace.js?v=585',
  './modules/cad/bedroom-studio.mjs?v=585',
  './modules/cad/bedroom-fitting-assist.mjs?v=585',
  './release-notes-browser.js?v=585',
  './app-updates.js?v=585',
  './modules/cad/bedroom-studio.mjs?v=584',
  './modules/cad/bedroom-controls.css?v=584',
  './modules/cad/bedroom-fitting-assist.mjs?v=584',
  './modules/cad/bedroom-hardware.mjs?v=584',
  './modules/cad/bedroom-design-file.mjs?v=584',
  './modules/cad/bedroom-realistic.mjs?v=584',
  './modules/cad/bedroom-live-build-worker.mjs?v=584',
  './modules/cad/bedroom-photo.mjs?v=584',
  './modules/cad/bedroom-photo-ray.mjs?v=584',
  './modules/cad/bedroom-showroom.mjs?v=584',
  './modules/cad/bedroom-room-ar.mjs?v=584',
  './modules/cad/bedroom-video.mjs?v=584',
  './modules/cad/bedroom-capacity-report.mjs?v=584',
  './modules/cad/bedroom-workshop.mjs?v=584',
  './cad-workspace.js?v=584',
  './cad-workspace.css?v=584',
  './cad-glb.mjs?v=584',
  './cad-assembly-glb.mjs?v=584',
  './release-notes-browser.js?v=584',
  './app-updates.js?v=584',
  './cad-bore-preview.mjs',
  './modules/cad/bedroom-photo-ray.mjs?v=582',
  './modules/cad/bedroom-photo.mjs?v=582',
  './modules/cad/bedroom-room-ar.mjs?v=582',
  './modules/cad/bedroom-showroom.mjs?v=582',
  './modules/cad/bedroom-video.mjs?v=582',
  './modules/cad/bedroom-capacity-report.mjs?v=582',
  './modules/cad/bedroom-studio.mjs?v=583', './modules/cad/bedroom-fitting-assist.mjs?v=580',
  './modules/cad/bedroom-fitting-cards.mjs?v=582',
  './modules/cad/bedroom-fitting-inspection.mjs?v=583', './modules/cad/bedroom-realistic.mjs?v=582', './modules/cad/bedroom-live-build-worker.mjs?v=582',
  './modules/cad/bedroom-workshop.mjs?v=574',
  './modules/cad/bedroom-turkish-manuals.mjs?v=574',
  './modules/cad/bedroom-controls.css?v=582',
  './modules/cad/bedroom-studio.mjs?v=573',
  './modules/cad/bedroom-corner.mjs?v=573',
  './modules/cad/bedroom-wardrobe.mjs?v=573',
  './modules/cad/bedroom-drill-pack.mjs?v=573',
  './modules/cad/bedroom-workshop.mjs?v=573',
  './modules/cad/bedroom-shop-plan.mjs?v=573',
  './modules/cad/bedroom-cut-cards.mjs?v=573',
  './modules/cad/bedroom-showroom.mjs?v=573',
  './modules/cad/bedroom-card-elevation.mjs?v=573',
  './modules/cad/bedroom-design-file.mjs?v=573',
  './modules/cad/bedroom-room-ar.mjs?v=573',
  './modules/cad/bedroom-realistic.mjs?v=573',
  './modules/cad/bedroom-photo.mjs?v=573',
  './modules/cad/bedroom-photo-ray.mjs?v=573',
  './modules/cad/bedroom-live-build-worker.mjs?v=573',
  './modules/cad/bedroom-hardware.mjs?v=573',
  './modules/cad/bedroom-shelf-pin.mjs?v=573',
  './modules/cad/bedroom-turkish-manuals.mjs?v=573',
  './cad-sheet-layout.mjs?v=573',
  './mark-designer/web/room-ar.js?v=573',
  './modules/cad/bedroom-studio.mjs?v=572',
  './modules/cad/bedroom-workshop.mjs?v=572',
  './modules/cad/bedroom-shop-plan.mjs?v=572',
  './modules/cad/bedroom-cut-cards.mjs?v=572',
  './modules/cad/bedroom-corner.mjs?v=572',
  './modules/cad/bedroom-wardrobe.mjs?v=572',
  './modules/cad/bedroom-hardware.mjs?v=572',
  './modules/cad/bedroom-design-file.mjs?v=572',
  './modules/cad/bedroom-room-ar.mjs?v=572',
  './modules/cad/bedroom-showroom.mjs?v=572',
  './modules/cad/bedroom-card-elevation.mjs?v=572',
  './modules/cad/bedroom-controls.css?v=572',
  './mark-designer/web/room-ar.js?v=572',
  './modules/cad/bedroom-studio.mjs?v=571',
  './modules/cad/bedroom-workshop.mjs?v=571',
  './modules/cad/bedroom-shop-plan.mjs?v=571',
  './modules/cad/bedroom-cut-cards.mjs?v=571',
  './modules/cad/bedroom-controls.css?v=571',
  './cad-sheet-layout.mjs?v=571',
  './assets/cad-home/wardrobes/gallery-shape-attic-low-front-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-attic-low-back-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-attic-low-right-dressing-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-attic-low-right-library-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-attic-low-left-dressing-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-attic-low-left-library-matte-greige.webp?v=550',
  './assets/cad-materials/wardrobe/raw-mdf-normal.jpg',
  './assets/cad-materials/wardrobe/raw-mdf-orm.jpg',
  './assets/cad-materials/wardrobe/room-honed-marble.jpg',
  './assets/cad-materials/wardrobe/room-honed-marble-normal.jpg',
  './assets/cad-materials/wardrobe/room-honed-marble-orm.jpg',
  './assets/cad-home/wardrobes/gallery-shape-attic-low-left-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-attic-low-right-matte-greige.webp?v=550',
  './assets/cad-materials/wardrobe/raw-mdf.jpg',
  './assets/cad-materials/wardrobe/sw-102.jpg',
  './assets/cad-materials/wardrobe/sw-28.jpg',
  './assets/cad-materials/wardrobe/sw-53.jpg',
  './assets/cad-materials/wardrobe/sw-72.jpg',
  './assets/cad-materials/wardrobe/ye-vt-014.jpg',
  './assets/cad-materials/wardrobe/ye-vt-275.jpg',
  './assets/cad-materials/wardrobe/ye-vt-302.jpg',
  './assets/cad-home/wardrobes/gallery-mark-modern-alcove-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-archive-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-atelier-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-ballet-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-boutique-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-capsule-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-collector-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-dress-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-duet-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-linen-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-loft-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-open-wall-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-panorama-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-passage-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-shirts-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-shoes-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-suite-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-travel-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-valet-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-modern-weekend-matte-greige.webp?v=550',
  './cad-core.js?v=556',
  './modules/cad/bedroom-capacity-report.mjs?v=570',
  './modules/cad/bedroom-corner.mjs?v=570',
  './modules/cad/bedroom-design-file.mjs?v=570',
  './modules/cad/bedroom-hardware.mjs?v=570',
  './modules/cad/bedroom-joinery.mjs?v=570',
  './modules/cad/bedroom-live-build-worker.mjs?v=570',
  './modules/cad/bedroom-models.mjs?v=570',
  './modules/cad/bedroom-photo.mjs?v=570',
  './modules/cad/bedroom-photo-ray.mjs?v=570',
  './modules/cad/bedroom-realistic.mjs?v=570',
  './modules/cad/bedroom-room-ar.mjs?v=570',
  './modules/cad/bedroom-showroom.mjs?v=570',
  './modules/cad/bedroom-stock-guide.mjs?v=570',
  './modules/cad/bedroom-studio.mjs?v=570',
  './modules/cad/bedroom-video.mjs?v=570',
  './modules/cad/bedroom-wardrobe.mjs?v=570',
  './modules/cad/bedroom-workshop.mjs?v=570',
  './modules/cad/bedroom-zikon-meshes.mjs?v=570',
  './modules/cad/bedroom-controls.css?v=570',
  './cad-assembly-glb.mjs?v=570',
  './cad-glb.mjs?v=570',
  './modules/cad/bedroom-wardrobe.mjs?v=566',
  './modules/cad/bedroom-corner.mjs?v=566',
  './modules/cad/bedroom-card-elevation.mjs?v=566',
  './modules/cad/bedroom-room-ar.mjs?v=566',
  './mark-designer/web/room-ar.js?v=566',
  './modules/cad/bedroom-card-elevation.mjs?v=558',
  './modules/cad/bedroom-corner.mjs?v=558',
  './modules/cad/bedroom-cut-cards.mjs?v=555',
  './modules/cad/bedroom-design-file.mjs?v=558',
  './modules/cad/bedroom-drill-pack.mjs?v=558',
  './modules/cad/bedroom-hardware.mjs?v=556',
  './modules/cad/bedroom-joinery.mjs?v=555',
  './modules/cad/bedroom-live-build-worker.mjs?v=555',
  './modules/cad/bedroom-models.mjs?v=558',
  './modules/cad/bedroom-photo-ray.mjs?v=555',
  './modules/cad/bedroom-plan.mjs?v=558',
  './modules/cad/bedroom-realistic.mjs?v=569',
  './modules/cad/bedroom-realistic.mjs?v=555',
  './modules/cad/bedroom-shape-starts.mjs?v=558',
  './modules/cad/bedroom-wardrobe.mjs?v=558',
  './modules/cad/bedroom-workshop.mjs?v=558',
  './cad-assembly-glb.mjs?v=555',
  './cad-glb.mjs?v=555',
  './cad-materials.mjs?v=555',
  './cad-sheet-layout.mjs?v=558',
  './modules/cad/bedroom-card-art.mjs?v=555',
  './modules/cad/bedroom-modern-models.mjs?v=555',
  './modules/cad/bedroom-module-library.mjs?v=555',
  './modules/cad/bedroom-palettes.mjs?v=555',
  './modules/cad/bedroom-room.mjs?v=555',
  './modules/cad/bedroom-smart-room.mjs?v=555',
  './modules/cad/bedroom-suppliers.mjs?v=555',
  './modules/cad/bedroom-type-picker.mjs?v=555',
  './modules/cad/bedroom-viewport.mjs?v=555',
  './modules/cad/bedroom-attic.mjs?v=556',
  './modules/cad/bedroom-contents.mjs?v=555',
  './modules/cad/bedroom-edgeband.mjs?v=558',
  './modules/cad/bedroom-layout-assist.mjs?v=568', './modules/cad/bedroom-scroll-tools.mjs?v=567',
  './modules/cad/bedroom-selection.mjs?v=558',
  './modules/cad/bedroom-room-ar.mjs?v=558',
  './cad-room-ar.mjs?v=556',
  './cad-model-studio.mjs?v=556',
  './mark-designer/web/room-ar.js?v=558',
  './mark-designer/web/room-studio.mjs?v=556',
  './mark-designer/web/model-preview.js?v=556',
  './mark-designer/web/camera-room.mjs?v=556',
  './mark-designer/web/model-preview-language.js?v=556',
  './modules/cad/bedroom-video.mjs?v=558',
  './modules/cad/bedroom-photo-gallery.mjs?v=558',
  './modules/cad/bedroom-showroom.mjs?v=567', './modules/cad/bedroom-motion.mjs?v=563', './modules/cad/bedroom-controls.css?v=568', './cad-workspace.css?v=582', './modules/cad/bedroom-photo.mjs?v=558', './modules/cad/bedroom-capacity-report.mjs?v=558', './modules/cad/bedroom-studio.mjs?v=569', './cad-workspace.js?v=583', './release-notes-browser.js?v=583', './app-updates.js?v=583',
  './modules/cad/bedroom-workshop.mjs?v=554',
  './modules/cad/bedroom-design-file.mjs?v=554',
  './modules/cad/bedroom-smart-room.mjs?v=554',
  './modules/cad/bedroom-room.mjs?v=554',
  './modules/cad/bedroom-realistic.mjs?v=554',
  './modules/cad/bedroom-live-build-worker.mjs?v=554',
  './modules/cad/bedroom-photo-ray.mjs?v=554',
  './modules/cad/bedroom-photo.mjs?v=554',
  './modules/cad/bedroom-capacity-report.mjs?v=554',
  './modules/cad/bedroom-studio.mjs?v=554',
  './modules/cad/bedroom-contents.mjs?v=554',
  './cad-workspace.js?v=554',
  './release-notes-browser.js?v=554',
  './app-updates.js?v=554',
  './modules/cad/bedroom-smart-room.mjs?v=553',
  './modules/cad/bedroom-room.mjs?v=553',
  './modules/cad/bedroom-realistic.mjs?v=553',
  './modules/cad/bedroom-live-build-worker.mjs?v=553',
  './modules/cad/bedroom-photo-ray.mjs?v=553',
  './modules/cad/bedroom-photo.mjs?v=553',
  './modules/cad/bedroom-capacity-report.mjs?v=553',
  './modules/cad/bedroom-studio.mjs?v=553',
  './app-updates.js?v=553',
  './cad-workspace.js?v=553',
  './release-notes-browser.js?v=553',
  './mark-designer/web/showroom-materials/marble_rock_02-color.jpg',
  './mark-designer/web/showroom-materials/marble_rock_02-normal.jpg',
  './mark-designer/web/showroom-materials/marble_rock_02-arm.jpg',
  './modules/cad/bedroom-capacity-report.mjs?v=552',
  './modules/cad/bedroom-contents.mjs?v=552',
  './modules/cad/bedroom-photo-ray.mjs?v=552',
  './modules/cad/bedroom-photo.mjs?v=552',
  './modules/cad/bedroom-live-build-worker.mjs?v=552',
  './modules/cad/bedroom-realistic.mjs?v=552',
  './modules/cad/bedroom-studio.mjs?v=552',
  './app-updates.js?v=552',
  './cad-workspace.js?v=552',
  './release-notes-browser.js?v=552',
  './assets/cad-home/wardrobe-contents/box.webp?v=552',
  './assets/cad-home/wardrobe-contents/folded.webp?v=552',
  './assets/cad-home/wardrobe-contents/hanging.webp?v=552',
  './assets/cad-home/wardrobe-contents/shoes.webp?v=552',
  './app-updates.js?v=551',
  './assets/cad-home/wardrobes/gallery-mark-riwaq-smoked-walnut.webp?v=550',
  './assets/cad-home/wardrobes/room-adaptive.webp',
  './assets/cad-materials/wardrobe/smoked-walnut-normal.jpg',
  './assets/cad-materials/wardrobe/smoked-walnut-orm.jpg',
  './assets/cad-materials/wardrobe/smoked-walnut.jpg',
  './cad-assembly-glb.mjs?v=551',
  './cad-copy.js?v=551',
  './cad-core.js?v=551',
  './cad-glb.mjs?v=551',
  './cad-materials.mjs?v=551',
  './cad-workspace.css?v=551',
  './cad-workspace.js?v=551',
  './modules/cad/bedroom-capacity-report.mjs?v=551',
  './modules/cad/bedroom-card-elevation.mjs?v=551',
  './modules/cad/bedroom-corner.mjs?v=551',
  './modules/cad/bedroom-design-file.mjs?v=551',
  './modules/cad/bedroom-live-build-worker.mjs?v=551',
  './modules/cad/bedroom-models.mjs?v=551',
  './modules/cad/bedroom-module-library.mjs?v=551',
  './modules/cad/bedroom-palettes.mjs?v=551',
  './modules/cad/bedroom-panel-light.mjs?v=551',
  './modules/cad/bedroom-photo-ray.mjs?v=551',
  './modules/cad/bedroom-photo.mjs?v=551',
  './modules/cad/bedroom-plan.mjs?v=551',
  './modules/cad/bedroom-realistic.mjs?v=551',
  './modules/cad/bedroom-room-presets.mjs?v=551',
  './modules/cad/bedroom-room.mjs?v=551',
  './modules/cad/bedroom-shape-starts.mjs?v=551',
  './modules/cad/bedroom-showroom.mjs?v=551',
  './modules/cad/bedroom-smart-room.mjs?v=551',
  './modules/cad/bedroom-studio.mjs?v=551',
  './modules/cad/bedroom-viewport.mjs?v=551',
  './modules/cad/bedroom-wardrobe.mjs?v=551',
  './modules/cad/bedroom-workshop.mjs?v=551',
  './release-notes-browser.js?v=551',

  './modules/cad/bedroom-room-presets.mjs?v=540',
  './modules/cad/bedroom-room-suite.mjs?v=540',
  './assets/cad-home/wardrobe-contents/box.webp',
  './assets/cad-home/wardrobe-contents/folded.webp',
  './assets/cad-home/wardrobe-contents/hanging.webp',
  './assets/cad-home/wardrobe-contents/shoes.webp',
  './modules/cad/bedroom-card-art.mjs?v=547',
  './modules/cad/bedroom-contents.mjs?v=547',
  './modules/cad/bedroom-capacity-report.mjs?v=550',
  './assets/cad-home/wardrobes/room-linen.webp',
  './assets/cad-home/wardrobes/room-walnut.webp',
  './assets/cad-home/wardrobes/room-travertine.webp',
  './assets/cad-home/wardrobes/room-sage.webp',
  './assets/cad-home/wardrobes/room-loft.webp',
  // Cache the default wardrobe previews at card resolution.
  './assets/cad-home/wardrobes/gallery-grid-display-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-grid-entry-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-grid-grid-7-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-grid-linen-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-grid-open-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-grid-twin-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-compact-100-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-custom-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-display-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-entry-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-everyday-150-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-family-200-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-linen-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-open-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-twin-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-walkin-400-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-mark-wall-260-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-accordion-150-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-accordion-200-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-angled-left-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-angled-right-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-corner-accordion-four-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-corner-one-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-corner-two-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-expand-core-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-shape-expand-custom-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-straight-25-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-straight-35-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-straight-50-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-straight-v1-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-straight-v2-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-straight-v3-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-straight-v4-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-straight-v5-matte-greige.webp?v=550',
  './assets/cad-home/wardrobes/gallery-straight-v6-matte-greige.webp?v=550',
  './modules/cad/bedroom-end-angle.mjs?v=538',
  './modules/cad/bedroom-bifold.mjs?v=538',
  './modules/cad/bedroom-hinge-side.mjs?v=538',
  './modules/cad/bedroom-module-library.mjs?v=538',
  './modules/cad/bedroom-person-action.mjs?v=538',
  './modules/cad/bedroom-person-command.mjs?v=538',
  './modules/cad/bedroom-photo-ray.mjs?v=550',
  './modules/cad/bedroom-photo-worker.mjs?v=549',
  './modules/cad/bedroom-shape-starts.mjs?v=538',
  './modules/cad/bedroom-straight-layouts.mjs?v=538',
  './modules/cad/bedroom-photo.mjs?v=550',
  './modules/cad/bedroom-type-picker.mjs?v=547',
  './modules/cad/bedroom-type-picker.css?v=547',
  './modules/cad/bedroom-corner.mjs?v=547',
  './modules/cad/bedroom-plan.mjs?v=538',
  './modules/cad/bedroom-walk.mjs?v=538',
  './modules/cad/bedroom-room.mjs?v=546',
  './mark-designer/web/showroom-materials/white_plaster_02-normal.jpg',
  './mark-designer/web/showroom-materials/white_plaster_02-arm.jpg',
  './mark-designer/web/showroom-materials/wood_floor_deck_nor_gl_1k.jpg',
  './assets/cad-home/wardrobe-corner-cutout.webp',
  './assets/cad-materials/wardrobe/room-porcelain.jpg',
  './assets/cad-materials/wardrobe/room-garden.jpg',
  './assets/cad-home/wardrobe-entry.webp',
  './assets/cad-home/wardrobe-cutout.webp',
  './assets/cad-materials/wardrobe/room-limewash.jpg',
  './assets/cad-materials/wardrobe/room-limed-timber.jpg',
  './assets/cad-materials/wardrobe/room-limed-timber-orm.jpg',
  './modules/cad/bedroom-showroom.mjs?v=550',
  './modules/cad/bedroom-person.mjs?v=538',
  './modules/cad/bedroom-joinery.mjs?v=538',
  './mark-section-motion.css?v=487',
  './assets/mark-section/cad.webp', './assets/mark-section/designer.webp', './assets/mark-section/chat.webp',
  './friday-sermon.css?v=445', './friday-sermon-sources.js?v=451', './friday-sermon.js?v=445',
  './mark-section-transition.js?v=487', './home-quick-tools.js?v=518', './home-quick-tools.css?v=469',
  './cad-catalog-image.mjs?v=390', './cad-seating-preview.mjs?v=470', './cad-seating-preview.mjs?v=499', './cad-turntable.mjs?v=426', './cad-sofa-workshop.mjs?v=392', './cad-sofa-workshop.mjs?v=499',
  './cad-materials.mjs', './cad-materials.mjs?v=442', './cad-materials.mjs?v=499', './cad-materials.mjs?v=546', './cad-custom-finish.mjs', './cad-furniture-finishes.mjs', './assets/cad-materials/american-walnut.jpg', './assets/cad-materials/marble-veneer.jpg', './assets/cad-materials/striped-veneer.jpg', './assets/cad-materials/travertine.jpg', './assets/cad-materials/turkish-walnut.jpg', './assets/cad-materials/veined-veneer.jpg',
  './cad-photo-pack.mjs', './cad-photo-extrusion.mjs', './cad-photo-main.mjs', './cad-photo-perspective.mjs', './cad-perspective-worker.js', './cad-vector-ui.mjs', './cad-vector-ui.css?v=326',
  './modules/platform/delta.js?v=1',
  './modules/platform/offline/store.js?v=300',
  './modules/platform/offline/grant.js?v=281',
  './modules/platform/offline/device-folder.js?v=282',
  './modules/platform/offline/transport.js?v=346',
  './modules/platform/offline/status.js?v=282',
  './modules/platform/offline/styles.css?v=282',
  './modules/customer-auth/workspace.js?v=5',
  './modules/customer-auth/styles.css?v=1',
  './modules/platform/registry.js?v=467',
  './modules/platform/styles.css?v=4',
  './modules/files/core.js?v=1',
  './modules/chat/core.js?v=282',
  './modules/gallery/core.js?v=282',
  './modules/cad/model-booklet.mjs?v=478', './modules/gallery/exports.js', './modules/gallery/exports.js?v=557', './modules/gallery/exports.js?v=282',
  './modules/gallery/public-share.js?v=1',
  './modules/gallery/music.js?v=1',
  './modules/gallery/legacy-layout.js?v=2',
  './modules/gallery/workspace.js?v=282',
  './assets/gallery/wow-ambient-v1.mp3',
  './modules/gallery/styles.css?v=5',
  './modules/files/workspace.js?v=397', './modules/files/device-tools.js?v=398', './modules/files/model-attachments.js?v=502', './modules/files/device-tools.css?v=396',
  './modules/files/styles.css?v=2',
  './modules/chat/realtime-channel.js?v=267',
  './modules/chat/video-effects.js?v=305',
  './modules/chat/video-effects-worker.js?v=305',
  './assets/galeri-tr/tv-slide.webp',
  './assets/galeri-tr/orta-slide.webp',
  './assets/galeri-tr/inventory-3.webp',
  './assets/galeri-tr/dresuar-slide.webp',
  './assets/call-backgrounds/living.jpg',
  './assets/call-backgrounds/designer.jpg',
  './assets/call-backgrounds/historic.jpg',
  './modules/chat/call-manager.js?v=364',
  './modules/chat/call-ui.js?v=457',
  './modules/chat/call-directory.js?v=346',
  './mark-product-story.js?v=274',
  './modules/chat/production.js?v=274',
  './modules/chat/production.css?v=274',
  './modules/chat/private-pdf.js?v=300',
  './vendor/pdfjs/pdf.min.mjs',
  './vendor/pdfjs/pdf.worker.min.mjs',
  './modules/chat/voice-notes.js?v=487',
  './modules/chat/voice-notes.css?v=487',
  './modules/chat/location.js?v=274',
  './modules/chat/location.css?v=274',
  './modules/chat/report-contact.js?v=303',
  './modules/chat/mark-guide.js?v=276',
  './modules/chat/mark-guide.css?v=274',
  './modules/chat/polls.js?v=281',
  './modules/chat/polls.css?v=298',
  './modules/chat/entry.js?v=518',
  './modules/chat/entry.css?v=463',
  './modules/chat/settings.js?v=457',
  './modules/chat/settings.css?v=457',
  './modules/chat/emoji-picker.js?v=459',
  './modules/chat/thread-reader.js?v=495', './modules/chat/composer-tools.js?v=487',
  './modules/chat/thread-reader.css?v=495', './modules/chat/composer-tools.css?v=487',
  './modules/chat/workspace.js?v=511', './modules/chat/delivery.js?v=457',
  './modules/chat/styles.css?v=497',
  './modules/chat/work-center.js?v=456', './modules/chat/work-center-view.js?v=456', './modules/chat/work-center.css?v=457',
  './modules/chat/company-operations-view.js?v=457', './modules/chat/company-operations.css?v=457',
  './modules/chat/cloud-bot-audio.js?v=457', './modules/chat/cloud-bot-view.js?v=479', './modules/chat/cloud-bot.css?v=467',
  './modules/chat/call-ui.css?v=457',
  './modules/chat/call-directory.css?v=345',
  './modules/communications/core.js?v=282',
  './modules/communications/workspace.js?v=1',
  './modules/communications/styles.css?v=1',
  './modules/finance/entry.js?v=457',
  './modules/finance/core.js?v=2',
  './modules/finance/workspace.js?v=282',
  './modules/finance/styles.css?v=1',
  './modules/server/core.js?v=1',
  './modules/server/workspace.js?v=1',
  './modules/server/styles.css?v=1',
  './modules/assistant/core.js?v=2',
  './modules/assistant/workspace.js?v=2',
  './modules/assistant/styles.css?v=1',
  './invoice-preview.js?v=495',
  './invoice-preview.css?v=495',
  './label-reprint-history-core.js?v=1',
  './label-reprint-history.js?v=2',
  './label-reprint-history.css?v=1',
  './daily-tasks-core.js?v=495',
  './daily-task-reminders.js?v=493', './daily-task-home.js?v=494', './daily-tasks.js?v=495',
  './daily-tasks.css?v=495',
  './purchase-planner-core.js?v=2',
  './purchase-planner.js?v=282',
  './procurement-followup-core.js?v=1',
  './procurement-followup.js?v=2',
  './procurement-followup.css?v=1',
  './purchase-planner.css?v=1',
  './review-center.js?v=2',
  './review-center.css?v=1',
  './global-search.js?v=496',
  './global-search.css?v=495',
  './mark-section-icons.js?v=460', './operations-workspace.js?v=591',
  './operations-workspace.css?v=3',
  './package-label-core.js?v=6',
  './package-labels.js?v=8',
  './package-labels.css?v=5',
  './product-cost-core.js?v=2',
  './product-costs.js?v=3',
  './product-costs.css?v=3',
  './material-library-core.js?v=2',
  './material-library.js?v=269',
  './material-library.css?v=2',
  './manufacturing-core.js?v=1',
  './manufacturing.js?v=270',
  './manufacturing.css?v=2',
  './cost-analysis-core.js?v=1',
  './cost-analysis.js?v=2',
  './cost-analysis.css?v=2',
  './invoice-archive-core.js?v=1',
  './invoice-archive.js?v=282',
  './invoice-archive.css?v=2',
  './workspace-surfaces.css?v=485', './mark-night.css?v=453', './company-sidebar.css?v=529',
  './context-nav.js?v=433',
  './context-nav.css?v=6',
  './settings-actions.js?v=3',
  './product-workspace.js?v=397',
  './vendor/JsBarcode.code128.min.js?v=3.11.5',
  './product-label-core.js?v=2',
  './product-labels.js?v=4',
  './product-labels.css?v=3',
  './business-workspace.js?v=1',
  './internal-workspace.css?v=2',
  './notifications-workspace.js?v=2',
  './notifications-workspace.css?v=2',
  './unified-workspaces.css?v=2',
  './product-workspace.css?v=471',
  './business-workspace.css?v=1',
  './home-layout.js?v=2',
  './home-layout.css?v=3',
  './home-dock.js?v=2',
  './home-customizer.js?v=4',
  './home-customizer.css?v=5',
  './invoice-workspace.js?v=1',
  './invoice-workspace.css?v=267',
  './barcode-workspace.js?v=1',
  './barcode-workspace.css?v=2',
  './wow-dialog.js?v=1',
  './wow-dialog.css?v=1',
  './platform/index.html',
  './platform/company-create-plan.js?v=244',
  './platform/company-create-plan.css?v=244',
  './platform/login-experience.css?v=282',
  './platform/enrollment.css?v=266',
  './platform/invite-links.css?v=285',
  './platform/qr-invite.js?v=438',
  './platform/analytics.js?v=276',
  './platform/server-reader.css?v=442',
  './platform/server-reader.js?v=442',
  './platform/server-guide.css?v=276',
  './platform/server-guide.js?v=276',
  './platform/server-guide-speech.js?v=276',
  './platform/pricing-cards.js?v=282',
  './platform/admin-audio.js?v=276',
  './platform/subscription-clocks.js?v=244',
  './platform/login-experience.js?v=282',
  './platform/developer-entry.js?v=234',
  './platform/install.js?v=276',
  './company-install.js?v=282',
  './platform/support.js?v=276',
  './platform/owner-alert-device.js?v=276',
  './platform/owner-alerts.js?v=276',
  './platform/owner-alerts.css?v=276',
  './platform/announcements.js?v=276',
  './platform/server-robot.css?v=268',
  './platform/robot-briefing.js?v=270',
  './platform/briefing-audio/ar.mp3',
  './platform/briefing-audio/en.mp3',
  './platform/briefing-audio/tr.mp3',
  './platform/briefing-audio/fr.mp3',
  './platform/briefing-audio/ru.mp3',
  './platform/server-robot.js?v=276',
  './platform/admin-shell.js?v=486',
  './platform/company-inspect.js?v=276',
  './platform/company-inspect.css?v=276',
  './platform/company-brand.css?v=233',
  './platform/company-brand.js?v=266',
  './platform/preferences.js?v=445',
  './platform/relay.js?v=283',
  './support-settings.js?v=390',
  './platform/manifest.webmanifest',
  './platform/manifest.webmanifest?v=282',
  './platform/account-password.css?v=267',
  './platform/account-password.js?v=267',
  './platform/dashboard.js?v=528',
  './platform/home-command-center.css?v=442',
  './platform/dashboard.css?v=453',
  './touch-keyboard.js?v=484',
  './touch-keyboard.css?v=273',
  './settings-actions.css?v=1',
  './',
  './bottomnav-fit.css?v=487',
  './bottomnav-fit.js?v=488',
  './index.html',
  './accounts-policy.js?v=450',
  './accounts-data-policy.js?v=1',
  './accounts-core.js?v=282',
  './accounts-local-provider.js?v=1',
  './modules/platform/cloud/wow-cloud-config.js?v=2',
  './modules/platform/cloud/installation.js?v=1',
  './modules/platform/cloud/wow-cloud-client.js?v=456',
  './modules/platform/cloud/wow-cloud-sync.js?v=281',
  './modules/platform/cloud/wow-cloud-settings.js?v=282',
  './modules/platform/cloud/wow-cloud-settings.css?v=1',
  './modules/platform/push/wow-push-device.js?v=274',
  './modules/platform/push/wow-push-client.js?v=293',
  './modules/platform/push/wow-device-feedback.js?v=282',
  './modules/platform/push/wow-push-chat.js?v=275',
  './modules/platform/push/wow-push-settings.js?v=283',
  './modules/platform/push/wow-announcements.js?v=276',
  './modules/platform/push/wow-push-settings.css?v=2',
  './modules/platform/push/wow-push-sw.js?v=283',
  './owner-invite.js?v=288',
  './company-join.js?v=268',
  './accounts-access.js?v=433',
  './accounts-settings.js?v=276',
  './accounts-access.css?v=429',
  './accounts-settings.css?v=2',

  './developer-portrait.jpg',
  './business-ui.css?v=1',
  './settings-responsive.css?v=6',
  './smart-card-settings.js?v=511',
  './smart-card-settings.css?v=1',
  './ui-turn.js?v=470',
  './settings-navigation.js?v=442',
  './dashboard-visuals.css?v=491',
  './rate-refresh.js?v=9',
  './cashboxes.mjs?v=2',
  './section-headings.css?v=7',
  './topbar-dock.css?v=442',
  './topbar-dock.js?v=576',
  './robot-expression.js?v=1',
  './mark-voice.js?v=295',
  './assets/robot-identity/report-greeting-hassan-ar.mp3',
  './mark-voice-profile.js?v=270',
  './voice-profile-settings.js?v=270',
  './assets/mark-face.svg', './assets/cad-mark-welcome.svg', './assets/cad-mark-welcome.svg?v=337', './assets/mark-update-installing.svg', './assets/mark-update-ready.svg', './assets/mark-update-blocked.svg',
  './assets/mark-chat-doodles.svg?v=293',
  './platform/manufacturing-control.css?v=271',
  './platform/manufacturing-control.js?v=480',
  './assets/mark-help/metadata.json?v=271',
  './assets/mark-help/ar-cad.mp3',
  './workflow-core.js?v=270',
  './workflow-materials-core.js?v=270',
  './workflow-copy.js?v=271',
  './workflow-editor.js?v=271',
  './workflow-operations-ui.js?v=271',
  './workflow-workspace.js?v=271',
  './mark-help-copy.js?v=326',
  './mark-help.js?v=405',
  './mark-help-entry.js?v=276',
  './workflow-workspace.css?v=271',
  './cad-core.js?v=442', './cad-core.js?v=497', './cad-core.js?v=499', './cad-sofa-part-editor.mjs?v=523', './cad-parts-catalog.mjs?v=523', './cad-design-command.mjs?v=523', './modules/cad/runtime-loader.mjs?v=480', './modules/cad/quick-tools.mjs?v=403', './modules/cad/advisor.mjs?v=422', './modules/cad/render-direction.mjs?v=401',
  './cad-recipe-core.js?v=271',
  './cad-glb.mjs', './cad-glb.mjs?v=442', './cad-glb.mjs?v=499', './cad-face-sketch.mjs', './cad-face-sketch.mjs?v=350', './cad-assembly-tools.mjs?v=384', './vendor/earcut/earcut.mjs', './assets/cad-wood-table.jpg', './cad-copy.js?v=483', './cad-copy.js?v=499', './cad-copy.js?v=500', './cad-copy.js?v=501', './cad-copy.js?v=502', './cad-copy.js?v=503', './cad-copy.js?v=504', './cad-copy.js?v=505',
  './cad-curved-suite.mjs?v=482', './cad-cushion-fabric.mjs?v=474', './cad-cushion-fabric-view.mjs?v=478',
  './cad-copy.js?v=522', './cad-workspace.css?v=523', './mark-designer/web/model-explode.mjs?v=523', './mark-designer/web/studio-fullscreen.js?v=522', './mark-designer/web/showroom-geometry.mjs?v=522', './mark-designer/web/showrooms.js?v=522', './mark-designer/web/model-preview.css?v=522', './cad-arc01.mjs?v=522', './cad-arc01-project.mjs?v=522', './modules/cad/arc-throw-pillows.mjs?v=522', './cad-workspace.js?v=523', './mark-designer/web/model-preview.js?v=523', './mark-designer/web/model-preview-language.js?v=522', './mark-designer/web/camera-reconstruction.js?v=523', './mark-designer/web/camera-reconstruction-worker.mjs?v=522', './mark-designer/web/neural-foreground.mjs?v=522', './mark-designer/web/neural-foreground-worker.mjs?v=522', './cad-workspace.js?v=521', './cad-workspace.css?v=521', './cad-copy.js?v=521', './cad-arc01.mjs?v=521', './cad-arc01-project.mjs?v=521', './mark-designer/web/model-preview.css?v=521', './mark-designer/web/model-preview.js?v=521', './mark-designer/web/model-explode.mjs?v=521', './assets/cad-home/arc-details.webp', './modules/cad/arc-foam-schedule.mjs?v=521', './modules/cad/foam-picker.mjs?v=521', './mark-designer/web/preview-embed.mjs?v=521', './mark-designer/web/studio-fullscreen.js?v=521', './mark-designer/web/studio-media-actions.js?v=521', './cad-workspace.js?v=495', './cad-workspace.js?v=497', './cad-workspace.js?v=499', './cad-workspace.js?v=500', './cad-workspace.js?v=501', './cad-workspace.js?v=502', './cad-workspace.js?v=503', './cad-workspace.js?v=504', './cad-workspace.js?v=505', './cad-workspace.js?v=506', './cad-workspace.js?v=507', './cad-workspace.js?v=508', './cad-workspace.js?v=509', './cad-workspace.js?v=518', './cad-arc01.mjs?v=518', './cad-arc01-project.mjs?v=518', './cad-arc01-editor-i18n.mjs', './cad-arc01-route-i18n.mjs', './modules/cad/sofa-workshop-tools.mjs', './modules/cad/sofa-frame-tools.mjs', './modules/cad/sofa-textile-tools.mjs', './modules/cad/sofa-padding-tools.mjs', './modules/cad/sofa-shop-records.mjs', './cad-arc01.mjs?v=511', './cad-arc01-project.mjs?v=511', './cad-arc01.mjs?v=510', './cad-arc01-project.mjs?v=510', './cad-arc01.mjs?v=501', './cad-arc01.mjs?v=502', './cad-arc01.mjs?v=503', './cad-arc01.mjs?v=504', './cad-arc01.mjs?v=505', './cad-arc01.mjs?v=506', './cad-arc01.mjs?v=507', './cad-arc01.mjs?v=508', './cad-arc01.mjs?v=509', './cad-arc01-project.mjs?v=504', './cad-arc01-project.mjs?v=505', './cad-arc01-project.mjs?v=506', './cad-arc01-project.mjs?v=507', './cad-arc01-project.mjs?v=508', './cad-arc01-project.mjs?v=509', './cad-arc01-sizes.mjs?v=509', './cad-home-motion.mjs?v=438', './cad-sheet-layout.mjs', './cad-sheet-layout.mjs?v=400',
  './modules/cad/photo-parts.mjs?v=530', './modules/cad/photo-parts-worker.mjs?v=530', './modules/cad/photo-casework.mjs?v=530', './modules/cad/photo-shape-reference.mjs?v=530',
  './cad-core.js?v=546', './cad-copy.js?v=537', './cad-workspace.css?v=550', './cad-workspace.js?v=550', './cad-seating-preview.mjs?v=524', './cad-assembly-video.mjs?v=524', './cad-turntable.mjs?v=524', './cad-assembly-tools.mjs?v=524', './cad-glb.mjs?v=524', './cad-assembly-glb.mjs?v=524', './cad-sheet-layout.mjs?v=524', './cad-sofa-piece-workshop.mjs?v=525', './cad-sofa-piece-joints.mjs?v=525', './cad-sofa-joint-fit.mjs?v=524', './cad-joint-adhesive.mjs?v=524', './cad-export-language.mjs?v=524', './cad-sofa-production-guide.mjs?v=524', './cad-sofa-production-pdf.mjs?v=524', './cad-assembly-voice.mjs?v=524', './mark-designer/web/room-ar.js?v=524', './mark-designer/web/step-browser.js?v=524', './release-notes-browser.js?v=550', './app-updates.js?v=550', './assets/country-flags/sy.svg', './assets/country-flags/gb.svg', './assets/country-flags/tr.svg', './assets/country-flags/fr.svg', './assets/country-flags/ru.svg', './cad-model-studio.mjs?v=524', './cad-arc01.mjs?v=524', './cad-arc01-project.mjs?v=524', './cad-arc01-editor-i18n.mjs?v=524', './modules/cad/arc-fabric-assignments.mjs?v=524', './mark-designer/web/model-preview.js?v=524', './mark-designer/web/model-colors.mjs?v=524', './mark-designer/web/model-fabrics.mjs?v=524', './mark-designer/web/fabric-catalog.mjs?v=524', './mark-designer/web/fabric-regions.mjs?v=524', './mark-designer/web/fabric-glb.mjs?v=524', './mark-designer/web/fabric-suppliers.mjs?v=524', './mark-designer/web/fabric-library.css?v=524', './assets/cad-home/arc-sofa.webp', './assets/cad-home/madar-sofa.webp', './mark-designer/web/model-colors.mjs?v=523', './assets/cad-home/sofa.webp', './assets/cad-home/bedroom.webp', './assets/cad-home/wardrobe-showroom.webp', './assets/cad-home/wardrobe-room.webp', './assets/cad-home/chairs.webp',
  './cad-sheet-layout.mjs?v=537', './cad-seating-preview.mjs?v=536', './modules/cad/bedroom-wardrobe.mjs?v=547', './modules/cad/bedroom-design-file.mjs?v=547', './modules/cad/bedroom-drill-pack.mjs?v=537', './modules/cad/bedroom-viewport.mjs?v=546', './modules/cad/bedroom-palettes.mjs?v=550', './modules/cad/bedroom-hardware.mjs?v=546',
  './modules/cad/bedroom-models.mjs?v=538', './modules/cad/bedroom-realistic.mjs?v=550', './assets/cad-materials/wardrobe/american-walnut-normal.jpg', './assets/cad-materials/wardrobe/american-walnut-orm.jpg', './assets/cad-materials/wardrobe/american-walnut.jpg', './assets/cad-materials/wardrobe/oak-normal.jpg', './assets/cad-materials/wardrobe/oak-orm.jpg', './assets/cad-materials/wardrobe/oak.jpg', './assets/cad-materials/wardrobe/plywood-normal.jpg', './assets/cad-materials/wardrobe/plywood-orm.jpg', './assets/cad-materials/wardrobe/plywood.jpg', './assets/cad-materials/wardrobe/turkish-walnut-normal.jpg', './assets/cad-materials/wardrobe/turkish-walnut-orm.jpg', './assets/cad-materials/wardrobe/turkish-walnut.jpg',
  './modules/cad/bedroom-studio.mjs?v=550', './modules/cad/bedroom-wardrobe.mjs?v=547', './modules/cad/bedroom-design-file.mjs?v=547', './modules/cad/bedroom-workshop.mjs?v=547', './vendor/fflate/0.8.4/browser.mjs',
  './assets/cad-home/coffee-table.webp', './assets/cad-home/dresser.webp', './assets/cad-home/tv-stand.webp', './assets/cad-home/tv-200.markcad.json?v=531', './assets/cad-home/workspace-geometry.svg?v=453',
  './cad-cloud.js?v=272',
  './cad-entry.js?v=591', './cad-entry.js?v=522',
  './mark-designer-entry.js?v=498', './modules/cad/smart-studio-entry.js?v=444',
  './mark-designer/web/gallery.js',
  './mark-designer/web/immersive.css',
  './mark-designer/web/immersive.js',
  './cad-model-studio.mjs?v=511', './cad-assembly-glb.mjs?v=523', './cad-glb.mjs?v=511', './mark-designer/web/room-studio.mjs?v=511', './mark-designer/web/room-mesh-glb.mjs', './mark-designer/web/room-ar.js?v=511', './mark-designer/web/room-ar.js', './mark-designer/web/room-ar.js?v=406', './mark-designer/web/room-ar.js?v=497', './cad-room-ar.mjs', './cad-room-ar.mjs?v=426', './cad-room-ar.mjs?v=499',
  './mark-designer/web/room-ar.html', './mark-designer/web/interaction-motion.css?v=497', './mark-designer/web/salon-layout.mjs',
  './mark-designer/web/vendor/zxing-browser.min.js?v=26', './mark-designer/web/room-appearance.css?v=497', './mark-designer/web/room-appearance.js?v=453',
  './mark-designer/web/joinery-guide.css',
  './mark-designer/web/joinery-guide.js',
  './mark-designer/web/measure.css', './mark-designer/web/measure.css?v=441',
  './mark-designer/web/measure.js',
  './mark-designer/web/photo-measure.css',
  './mark-designer/web/photo-measure.js',
  './mark-designer/web/run-feedback.js',
  './mark-designer/web/stage-tools.css',
  './mark-designer/web/stage-tools.js?v=452',
  './mark-designer/web/technical-hardware.json',
  './mark-designer/web/variants.js?v=427',
  './mark-designer/web/advisor-public.js',
  './mark-designer/web/timber-plan.js',
  './mark-designer/web/workshop-ideas.js',
  './mark-designer/web/workshop-ideas.json',
  './mark-designer/web/advisor.js',
  './mark-designer/web/catalog-render.js',
  './mark-designer/web/collection-layout.js',
  './mark-designer/web/engine-status.js',
  './mark-designer/web/reference-collection.js',
  './mark-designer/web/reference-panel.js',
  './mark-designer/web/bend-commands.js',
  './mark-designer/web/bending.js',
  './mark-designer/web/material-editor.js?v=427', './mark-designer/web/material-editor.js?v=497',
  './mark-designer/web/camera.js',
  './mark-designer/web/cnc.js',
  './mark-designer/web/commons.js',
  './mark-designer/web/edit-commands.js', './mark-designer/web/edit-commands.js?v=497',
  './mark-designer/web/inspiration.js',
  './mark-designer/web/language-ui.js?v=426',
  './mark-designer/web/language.js',
  './mark-designer/web/learning.js',
  './mark-designer/web/hyperwood.js',
  './mark-designer/web/project-files.js',
  './mark-designer/web/sofa-project.js', './mark-designer/web/sofa-project.js?v=498',
  './mark-designer/web/sizes.js',
  './mark-designer/web/studio-render.js',
  './mark-designer/web/auto-outline.js',
  './mark-designer/web/cad-references.js',
  './mark-designer/web/mask.js',
  './mark-designer/web/offline/export-archive.js',
  './mark-designer/web/offline/job-store.js',
  './mark-designer/web/offline/worker-client.js',
  './mark-designer/web/studio.css?v=497',
  './mark-designer/web/studio.js', './mark-designer/web/studio.js?v=463',
  './mark-designer/web/app.js',
  './mark-designer/web/clip-prompts.json',
  './mark-designer/web/clip-web.js', './mark-designer/web/clip-web.js?v=434',
  './mark-designer/web/designer-push-sw.js',
  './mark-designer/web/examples/berjer-finished.webp', './mark-designer/web/examples/berjer-layers.webp',
  './mark-designer/web/examples/berjer-frame.mark.json',
  './mark-designer/web/template-finder.js', './mark-designer/web/catalogue-lookup.js',
  './mark-designer/web/furniture.js',
  './mark-designer/web/geometry-check.js',
  './mark-designer/web/room-fit-core.js',
  './mark-designer/web/room-fit-ui.js',
  './mark-designer/web/hardware.js',
  './mark-designer/web/index.html', './mark-designer/web/index.html?v=487', './mark-designer/web/index.html?v=487&collection=1', './mark-designer/web/index.html?v=498', './mark-designer/web/index.html?v=498&collection=1', './mark-designer/web/production-estimate.js', './mark-designer/web/sofa-build-up.js', './mark-designer/web/sofa-build-up.js?v=498', './mark-designer/web/local-photo-shape.js',
  './mark-designer/web/brief-guide.js?v=407',
  './mark-designer/web/brief-guide.css?v=427',
  './mark-designer/web/designer-dialogs.css?v=441',
  './mark-designer/web/jobs.js',
  './mark-designer/web/mark-face.svg', './mark-designer/web/mark-robot-logo.svg', './mark-designer/web/mark-cad-studio.webp', './mark-designer/web/studio-fullscreen.js?v=512',
  './mark-designer/web/mark-voice-bridge.js',
  './mark-designer/web/offline/export-worker.js',
  './mark-designer/web/offline/static-host.js',

  './mark-designer/web/offline/tools.js?v=427',
  './mark-designer/web/orbit.js', './mark-designer/web/orbit.js?v=408', './mark-designer/web/orbit.js?v=497',
  './mark-designer/web/pieces.js',
  './mark-designer/web/push-client.js',
  './mark-designer/web/step-browser.js', './mark-designer/web/step-browser.js?v=350',
  './mark-designer/web/styles.css', './mark-designer/web/styles.css?v=463',
  './mark-designer/web/trace.js', './cad-assembly-video.mjs?v=426', './mark-designer/web/trace-source.mjs?v=405', './mark-designer/web/photo-cad-profile.js?v=405',
  './modules/files/model-attachments.js?v=397', './cad-workspace.css?v=495', './cad-workspace.css?v=518', './cad-photo-ui.css?v=441',
  './mark-help.css?v=270',
  './mark-help-entry.css?v=270',
  './robot-face.js?v=487',
  './robot-face.css?v=10',
  './dialog-surfaces.css?v=487',
  './label-business-icons.js?v=269',
  './label-translation-core.js?v=269',
  './label-translation-ui.js?v=269',
  './label-translation-ui.css?v=269',
  './product-categories.js?v=269',
  './product-categories.css?v=1',
  './branding-settings.js?v=282',
  './branding-settings.css?v=1',
  './company-identity.js?v=282',
  './company-identity.css?v=5',
  './color-picker.js?v=1',
  './color-picker.css?v=1',
  './cart-page.js?v=1',
  './cart-page.css?v=1',
  './currency-bank-catalog.js?v=1',
  './currency-sources.js?v=3',
  './currency-sources.css?v=3',
  './business-overview.js?v=491',
  './business-overview.css?v=3',
  './vendor/adhan/adhan.umd.min.js?v=1',
  './vendor/tz-lookup/tz.js?v=1',
  './country-picker.css?v=446', './modules/cad/floating-picker.web.mjs?v=529', './country-picker.js?v=529',
  './prayer-card.css?v=490',
  './prayer-card.js?v=490',
  './turkey-calendar.js?v=446',
  './turkey-calendar.css?v=446',
  './platform/hosting-billing.js?v=276',
  './platform/hosting-billing.css?v=276',
  './shell-fullscreen.css?v=512', './shell-fullscreen.js?v=512', './greeting-carousel.js?v=529',
  './currency-calculator.css?v=11',
  './currency-calculator.js?v=8',
  './ui-i18n.js?v=282',
  './modern-ui.css?v=47',
  './ui-identity.css?v=460',
  './ui-navigation.js?v=529', './vendor/motion-15.0.2/dom-mini.js', './ui-navigation-motion.js?v=528',
  './ui-logo.js?v=4',
  './ui-settings.js?v=2',
  './ui-icons.js?v=452',
  './vendor/zxing-browser.min.js?v=26',
  './google-drive-config.js',
  './manifest.json',
  './manifest.json?v=6',
  './manifest.json?v=276',
  './install-identity.js?v=282',
  './chat/app.js?v=282',
  './chat/index.html',
  './chat/manifest.webmanifest?v=282',
  './chat/icon-180.png',
  './chat/icon-192.png',
  './chat/icon-512.png',
  './device-dialog.js?v=268',
  './install-guide.js?v=282',
  './install-guide.css?v=268',
  './app-permissions.js?v=396',
  './app-permissions.css?v=268',
  './location-share.js?v=391',
  './location-share.css?v=391',
  './app-identity.js?v=282',
  './app-identity.css?v=2',
  './settings-unified.css?v=3',
  './vendor/animista/slide-bottom.css?v=487', './ui-motion.css?v=528', './ui-animated-emoji.js?v=438',
  './annual-sales.js?v=2',
  './annual-sales.css?v=1',
  './voice-loudness.js?v=270',
  './offline-voice.js?v=12',
  './offline-voice-worker.js?v=5',
  './reference-voice-assets.js?v=1',
  // Older installed speech workers still import these compatibility URLs.
  './reference-voice.js?v=1',
  './reference-voice.js?v=2',
  './reference-voice.js?v=4',
  './reference-voice.js?v=5',
  './reference-voice.js?v=268',
  './reference-voice-engine.js?v=3',
  './reference-voice-host.js?v=6',
  './reference-voice-engine.js?v=268',
  './reference-voice-host.js?v=268',
  './arabic-report-speech.js?v=270',
  './turkish-report-speech.js?v=1',
  './program-speech.js?v=268',
  './screen-awake.js?v=2',
  './speech-media.js?v=276',
  './speech-controls.js?v=276',
  './speech-controls.css?v=3',
  './program-speech.css?v=5',
  './nabra-report-worker.js?v=3',
  './nabra-phonemizer.js?v=1',
  './robot-settings.js?v=276',
  './robot-settings.css?v=5',
  './robot-report.js?v=446',
  './robot-report.css?v=453',
  './developer-profile.js?v=487',
  './developer-profile.css?v=487',
  './app-updates.js?v=523', './release-notes-browser.js?v=523', './release-notes-browser.js?v=495',
  './app-updates.css?v=521',
  './release-notes.js?v=442', './release-notes.js?v=444', './release-notes.js?v=445', './release-notes.js?v=446', './release-notes.js?v=447', './release-notes.js?v=448', './release-notes.js?v=449', './release-notes.js?v=450', './release-notes.js?v=451', './release-notes.js?v=452', './release-notes.js?v=453', './release-notes.js?v=454', './release-notes.js?v=455',
  './release-notes.css?v=521',
  './assets/robot-identity/ar.mp3?v=3',
  './assets/robot-identity/ar-EG.mp3?v=1',
  './assets/robot-identity/tr.mp3?v=2',
  './assets/robot-identity/en.mp3?v=2',
  './assets/robot-identity/fr.mp3?v=2',
  './assets/robot-identity/ru.mp3?v=2',
  './assets/wow-furniture-logo.svg',
  './assets/mark-robot-logo.svg',
  './assets/mark-robot-badge.png?v=224',
  './assets/wow-furniture-logo.png',
  './app-icon-maskable-512.png?v=198',
  './app-icon-maskable-512.png?v=224',
  './apple-touch-icon.png?v=198',
  './apple-touch-icon.png?v=224',
  './favicon-32.png?v=198',
  './favicon-32.png?v=224',
  './app-icon-192.png?v=198',
  './app-icon-512.png?v=198',
  './app-icon-192.png?v=224',
  './app-icon-512.png?v=224',
  './app-icon-192.png',
  './app-icon-512.png',
  './account-statement-core.js?v=25',
  './account-statement.js?v=282',
  './statement-delivery.js?v=1',
  './mark-invoice.js?v=267',
  './assets/prayer/makkah-sai-excerpt.mp3',
  './assets/prayer/makkah-haram-clear.mp3',
  './assets/prayer/damascus-old-city.mp3',
  './assets/prayer/istanbul-mosques.mp3',
  './assets/prayer/cairo-morning.mp3',
  './assets/galeri-tr/inventory-3.webp',
  './assets/galeri-tr/tv-card.webp',
  './assets/galeri-tr/orta-card.webp',
  './assets/galeri-tr/orders-card.webp',
  './assets/galeri-tr/dresuar-card.webp',
  './assets/galeri-tr/tv-slide.webp',
  './assets/galeri-tr/orta-slide.webp',
  './assets/galeri-tr/dresuar-slide.webp',
  './account-statement.css?v=26',
  'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
  'https://h.top4top.io/p_3861refg81.png'
];
// Only the exact immutable code URLs belonging to this installed release use
// this fast path. HTML/configuration and authenticated requests stay fresh.
const VERSIONED_SHELL_URLS = new Set(urlsToCache.filter(value =>
  value.startsWith('./') && /[?&]v=/.test(value) && /\.(?:m?js|css)(?:\?|$)/.test(value) &&
  !/config[^/]*\.(?:m?js)(?:\?|$)/.test(value)
).map(value => new URL(value, self.location.href).href));
// These bundled images are refreshed during every install. Render the active
// release's own branding immediately, including on a stalled connection.
const SHELL_BRAND_URLS = new Set([
  './assets/mark-face.svg', './assets/mark-robot-logo.svg', './assets/wow-furniture-logo.svg'
].map(value => new URL(value, self.location.href).href));
// This versioned filename is the only audio asset using this cache-first path.
// Keep a full, bounded representation: media elements commonly request ranges.
const GALLERY_MUSIC_URL = new URL('./assets/gallery/wow-ambient-v1.mp3', self.location.href).href;
const GALLERY_MUSIC_MAX_BYTES = 200 * 1024;
const GALLERY_MUSIC_BYTES = 128832;
const GALLERY_MUSIC_SHA256 = '7f82a2f73c58741b44fd63f966f36d93cbc05883c4d22c1ac3fab2f03a9719eb';
let galleryMusicLoad = null;
function wfCancelMusicBody(body) {
  // A cached Response may be a tee branch; cancelling must not wait for an
  // unrelated branch to be consumed before returning the failed media request.
  try { body?.cancel().catch(() => {}); } catch (_) {}
}
async function wfReadGalleryMusic(response) {
  if (response?.status !== 200 || response.headers.has('content-range') ||
      Number(response.headers.get('content-length')) > GALLERY_MUSIC_MAX_BYTES || !response.body?.getReader) {
    wfCancelMusicBody(response?.body);
    throw new Error('INVALID_MUSIC_RESPONSE');
  }
  const reader = response.body.getReader(), chunks = [];
  let length = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > GALLERY_MUSIC_MAX_BYTES) {
        reader.cancel().catch(() => {});
        throw new Error('MUSIC_RESPONSE_TOO_LARGE');
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  if (length !== GALLERY_MUSIC_BYTES) throw new Error('INVALID_MUSIC_LENGTH');
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  // A 200 HTML hosting fallback, truncated download or poisoned old cache must
  // never become an immutable audio hit. This digest belongs to this filename.
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  if (Array.from(digest, value => value.toString(16).padStart(2, '0')).join('') !== GALLERY_MUSIC_SHA256)
    throw new Error('INVALID_MUSIC_DIGEST');
  const cacheControl = response.headers.get('cache-control') || '';
  return {bytes, cacheControl, cacheable:!/(?:^|,)\s*(?:no-store|private)(?:\s|,|=|$)/i.test(cacheControl)};
}
function wfGalleryMusicResponse(asset, request) {
  const length = asset.bytes.byteLength;
  // Fetch/CacheStorage bodies are decoded. Do not copy stale Content-Encoding,
  // Transfer-Encoding or Content-Length from the source response.
  const headers = new Headers({'Content-Type':'audio/mpeg', 'Content-Length':String(length), 'Accept-Ranges':'bytes'});
  if (asset.cacheControl) headers.set('Cache-Control', asset.cacheControl);
  const range = request?.headers?.get?.('range');
  // RFC 9110 permits ignoring unsupported units, malformed/multipart ranges,
  // and Range itself. Conditional ranges are conservatively answered in full.
  const match = typeof range === 'string' && range.length <= 128 && !request.headers.has('if-range') &&
    /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (!match || (!match[1] && !match[2])) return new Response(asset.bytes, {status:200, headers});
  const total = BigInt(length);
  let start, end;
  if (match[1]) {
    start = BigInt(match[1]); end = match[2] ? BigInt(match[2]) : total - 1n;
  } else {
    const suffix = BigInt(match[2]);
    start = suffix >= total ? 0n : total - suffix; end = total - 1n;
  }
  if (start >= total || end < start) {
    headers.set('Content-Range', 'bytes */' + length); headers.set('Content-Length', '0');
    return new Response(null, {status:416, headers});
  }
  end = end < total ? end : total - 1n;
  const first = Number(start), last = Number(end);
  headers.set('Content-Range', 'bytes ' + first + '-' + last + '/' + length);
  headers.set('Content-Length', String(last - first + 1));
  return new Response(asset.bytes.slice(first, last + 1), {status:206, headers});
}
async function wfLoadGalleryMusic() {
  if (galleryMusicLoad) return galleryMusicLoad;
  const pending = (async () => {
    const cache = await caches.open(CACHE_NAME);
    const request = new Request(GALLERY_MUSIC_URL, {cache:'no-cache', credentials:'same-origin', redirect:'error'});
    const cached = await cache.match(request);
    if (cached) {
      try {
        const asset = await wfReadGalleryMusic(cached);
        if (asset.cacheable) return asset;
      } catch (_) {}
      // Earlier workers could store an unusable partial response at this key.
      try { await cache.delete(request); } catch (_) {}
    }
    // Never forward Range or If-Range: only a full 200 can populate the cache.
    const asset = await wfReadGalleryMusic(await fetch(request));
    if (asset.cacheable) {
      try { await cache.put(request, wfGalleryMusicResponse(asset)); } catch (_) {}
    }
    return asset;
  })();
  galleryMusicLoad = pending;
  try { return await pending; }
  finally { if (galleryMusicLoad === pending) galleryMusicLoad = null; }
}
// A page opened during installation can request the latest real count.
let wfInstallProgress=null;
self.addEventListener('message',event=>{
  if(event.data?.type==='wf-shell-progress-request'&&event.source?.type==='window'&&wfInstallProgress)
    event.source.postMessage(wfInstallProgress);
});
async function wfPrecacheShell() {
  const cache = await caches.open(CACHE_NAME);
  const priorNames = (await caches.keys()).filter(name => name !== CACHE_NAME && name.startsWith('wow-furniture-'));
  const prior = await Promise.all(priorNames.map(name => caches.open(name)));
  // An unchanged versioned URL has unchanged content. Reuse its existing bytes;
  // always fetch HTML and unversioned configuration so updates cannot go stale.
  const assets = [...new Set(urlsToCache.filter(url => url.startsWith('./') && url !== './'))];
  let next = 0, requiredFailure = null;
  async function copy(url) {
    // Initial install often follows a page load of the same versioned files.
    // Honor their HTTP freshness; mutable HTML/config still needs fresh bytes.
    const address = new URL(url, self.location.href).href;
    const request = new Request(url, {cache:VERSIONED_SHELL_URLS.has(address) ? 'default' : 'reload'});
    try {
      if (address === GALLERY_MUSIC_URL) {
        await wfLoadGalleryMusic();
        return;
      }
      let cached;
      if (/[?&]v=/.test(url) || url.startsWith('./assets/prayer/')) {
        for (const previous of prior) {
          cached = await previous.match(request);
          if (cached?.ok) break;
        }
      }
      if (cached?.ok) await cache.put(request, cached);
      else await cache.add(request);
    } catch (error) {
      // Never activate a partial application shell. Optional images/audio can
      // retry on use without preventing a complete code update from installing.
      if (url === './index.html' || /\.(?:m?js|css)(?:\?|$)/.test(url)) requiredFailure ||= error;
    }
  }
  let checked=0,lastReport=0;
  const recipients=()=>self.clients?.matchAll?.({type:'window',includeUncontrolled:true});
  function report(){
    wfInstallProgress={type:'wf-shell-precache',checked,total:assets.length};
    const now=Date.now();
    if(checked!==assets.length&&now-lastReport<400)return;
    lastReport=now;
    const message=wfInstallProgress;
    recipients()?.then(clients=>clients.forEach(client=>client.postMessage(message))).catch(()=>{});
  }
  async function worker() {
    while(next<assets.length){
      await copy(assets[next++]);checked++;report();
    }
  }
  // Bound startup network and parsing pressure on mobile connections.
  await Promise.all(Array.from({length:Math.min(6, assets.length)}, worker));
  if (requiredFailure) throw requiredFailure;
  const index = await cache.match('./index.html');
  if (!index?.ok) throw new Error('OFFLINE_SHELL_INCOMPLETE');
  await cache.put('./', index);
}
self.addEventListener('install', event => {
  event.waitUntil(wfPrecacheShell().then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.map(name => name === CACHE_NAME || !name.startsWith('wow-furniture-') ? null : caches.delete(name))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  // Revocable publications and authentication callbacks must never fall back to
  // a saved page, even when an older worker cached the URL before this release.
  const noCacheCallback = [...url.searchParams.keys()].some(key =>
    ['token_hash','access_token','refresh_token','id_token','code','token','challenge','proof','wf-customer'].includes(key.toLowerCase()));
  const revocableShare = url.origin === self.location.origin && /^\/share(?:\/|$)/.test(url.pathname);
  const platformPath=new URL('./platform/',self.location.href).pathname;
  const platformEntry=url.origin===self.location.origin&&(url.pathname===platformPath||url.pathname===platformPath+'index.html');
  const ownerProof=url.origin===self.location.origin&&(url.pathname===platformPath+'recover.html'||platformEntry&&url.searchParams.has('setup'));
  if (noCacheCallback || revocableShare || ownerProof) {
    event.respondWith(fetch(request, {cache:'no-store'}).catch(() => Response.error()));
    return;
  }
  // Preserve the admin shell's directory base on a bare admin link, even offline.
  if (request.method === 'GET' && request.mode === 'navigate' && url.origin === self.location.origin && url.pathname+'/' === platformPath) {
    url.pathname=platformPath;
    event.respondWith(Response.redirect(url.href,302));return;
  }
  const chatPath=new URL('./chat/',self.location.href).pathname;
  if (request.method==='GET'&&request.mode==='navigate'&&url.origin===self.location.origin) {
    if(url.pathname+'/'===chatPath){url.pathname=chatPath;event.respondWith(Response.redirect(url.href,302));return;}
    const mainPath=new URL('./',self.location.href).pathname;
    const mainEntry=url.pathname===mainPath||url.pathname===mainPath+'index.html';
    if((mainEntry||url.pathname===chatPath||url.pathname===chatPath+'index.html')&&
        request.cache!=='no-store'&&!request.headers?.has?.('authorization')&&!request.headers?.has?.('apikey')){
      const shell=new URL('./index.html',self.location.href).href;
      // The installed generation owns this shell and its matching scripts.
      event.waitUntil?.(self.registration?.update?.().catch(()=>{}));
      event.respondWith(caches.match(shell,{cacheName:CACHE_NAME}).then(saved=>{
        if(saved?.ok)return saved;
        // Only the completed release install owns shared shell cache writes.
        // An evicted shell can fall back to the network without retaining a
        // response that might be private or belong to a newer generation.
        return fetch(shell,{cache:'no-cache',credentials:'same-origin'});
      }).catch(()=>Response.error()));return;
    }
  }
  const identityResponse = self.wfInstallIdentityWorker?.respond(request);
  if (identityResponse) { event.respondWith(identityResponse); return; }
  const privateGoogle = url.hostname === 'accounts.google.com' ||
    url.hostname === 'oauth2.googleapis.com' ||
    url.hostname === 'www.googleapis.com' ||
    url.hostname.endsWith('.googleapis.com') ||
    url.hostname === 'wow-background-backup-iay1ii.v2.appdeploy.ai' ||
    url.hostname === 'api-v2.appdeploy.ai';

  if (request.method !== 'GET' || privateGoogle || request.cache === 'no-store' ||
      request.headers?.has?.('authorization') || request.headers?.has?.('apikey')) {
    event.respondWith(fetch(request));
    return;
  }

  const sameOrigin = url.origin === self.location.origin;
  if (sameOrigin && request.mode !== 'navigate' && url.href === GALLERY_MUSIC_URL) {
    event.respondWith(wfLoadGalleryMusic().then(asset => wfGalleryMusicResponse(asset, request)).catch(() => Response.error()));
    return;
  }
  const wardrobePhoto = sameOrigin && request.method === 'GET' && request.mode !== 'navigate' &&
    request.cache !== 'no-store' && !request.headers.has('range') &&
    url.search === '?v=550' && /\/assets\/cad-home\/wardrobes\/(?:hd\/)?gallery-[a-z0-9-]+\.webp$/.test(url.pathname);
  if (wardrobePhoto) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const saved = await cache.match(request);
      if (saved?.ok) return saved;
      try {
        const response = await fetch(request);
        if (response.ok && /^image\/webp(?:;|$)/i.test(response.headers?.get?.('content-type') || '')) {
          if (!/(?:^|,)\s*(?:no-store|private)(?:\s|,|=|$)/i.test(response.headers.get('cache-control') || '')) {
            try { await cache.put(request, response.clone()); } catch (_) {}
          }
          return response;
        }
      } catch (_) {}
      const standard = new URL(url.href);
      standard.pathname = standard.pathname.replace('/wardrobes/hd/', '/wardrobes/');
      return (await cache.match(standard.href)) || Response.error();
    })());
    return;
  }
  // Keep the pinned vision assets available across shell updates after first use.
  const cadPath=url.pathname.replace(/\/{2,}/g,'/');
  const cadVisionAsset = sameOrigin && request.method === 'GET' && request.mode !== 'navigate' &&
    !request.headers.has('authorization') && !request.headers.has('range') &&
    (/\/vendor\/mediapipe-interactive\/(?:interactive_segmentation\.task|package\/(?:vision_bundle\.m?js|wasm\/vision_wasm_[a-z_]+\.(?:js|wasm)))$/.test(cadPath) ||
     /\/vendor\/opencv-4\.10\/opencv\.js$/.test(cadPath) ||
     /\/(?:cad-vector-worker\.js|cad-photo-worker\.js|cad-photo-contour\.mjs|cad-photo-extrusion\.mjs)$/.test(cadPath));
  if (cadVisionAsset) {
    event.respondWith((async () => {
      const normalized=new URL(request.url);normalized.pathname=cadPath;
      const activePack='mark-cad-pack-3-7a9a3e1d-d6e8027a-ae142b37-9c2d4373-2aa5fd3f-225bc06c-d2999624-a269e84b-38431bc6-77a82775-e9aa9515';
      const names=(await caches.keys()).filter(name=>name===activePack);
      const marker=new URL('cad-photo-pack-ready.json',self.registration.scope).href;
      for(const name of names){
        const pack=await caches.open(name);
        if(!(await pack.match(marker)))continue;
        const entry=await pack.match(normalized.href);
        if(entry?.ok)return entry;
      }
      if(cadPath.endsWith('/cad-photo-extrusion.mjs')){const shell=await caches.open(CACHE_NAME);const saved=await shell.match(normalized.href);if(saved?.ok)return saved;}
      if(/\/(?:cad-photo-worker\.js|cad-photo-contour\.mjs|cad-photo-extrusion\.mjs)$/.test(cadPath))return fetch(request);
      const cache = await caches.open('mark-cad-vision-1.2.3');
      const cached = await cache.match(request);
      if (cached?.ok) return cached;
      const response = await fetch(request);
      if (response.ok) {
        try { await cache.put(request, response.clone()); } catch (_) {}
      }
      return response;
    })());
    return;
  }
  // The reference installer is the only network path for its runtime modules.
  // Worker imports then stay offline too; a missing module is a failed pack,
  // never a reason to fetch a different engine or silently change the voice.
  const referenceRuntime = sameOrigin &&
    url.pathname.includes('/vendor/zonos3/') && /\.(?:m?js|json|bin|gguf)$/.test(url.pathname);
  if (referenceRuntime && request.mode !== 'navigate') {
    event.respondWith(request.cache === 'no-store' ? fetch(request) :
      caches.open('infinity-offline-voice-v1').then(cache => cache.match(request)).then(response => response || Response.error()));
    return;
  }
  // The explicit voice installer verifies and owns these downloads in its own cache.
  // Avoid a duplicate runtime or a large source archive in the application cache.
  if (sameOrigin && url.pathname.includes('/vendor/nabra/')) { event.respondWith(fetch(request)); return; }
  if (sameOrigin && url.pathname === '/workshop-models/MUATAZ-ARC-01/MUATAZ-ARC-01-complete-package.zip') { event.respondWith(fetch(request)); return; }
  const safeExternal = url.hostname === 'cdnjs.cloudflare.com' || url.hostname === 'h.top4top.io';
  if (!sameOrigin && !safeExternal) {
    event.respondWith(fetch(request));
    return;
  }

  if (sameOrigin && request.mode !== 'navigate' && request.cache !== 'no-store' &&
      !request.headers?.has?.('range') && (VERSIONED_SHELL_URLS.has(url.href) || SHELL_BRAND_URLS.has(url.href))) {
    event.respondWith(caches.match(request,{cacheName:CACHE_NAME}).then(async cached => {
      if (cached?.ok) return cached;
      const response = await fetch(request, {cache:'no-cache'});
      if (response?.ok && !/(?:^|,)\s*(?:no-store|private)(?:\s|,|=|$)/i.test(response.headers?.get?.('cache-control') || '')) {
        try { await (await caches.open(CACHE_NAME)).put(request, response.clone()); } catch (_) {}
      }
      return response;
    }, () => fetch(request,{cache:'no-cache'})));
    return;
  }

  event.respondWith(
    fetch(request, sameOrigin && (request.mode === 'navigate' || /\.(?:m?js|css)$/.test(url.pathname)) ? {cache:'no-cache'} : {})
      .then(response => {
        if (response && response.ok && !/(?:^|,)\s*(?:no-store|private)(?:\s|,|=|$)/i.test(response.headers?.get?.('cache-control') || '')) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, clone)).catch(() => {});
        }
        return response;
      })
      .catch(async () => (sameOrigin ? await (await caches.open(CACHE_NAME)).match(request) : undefined) ||
        (await caches.match(request)) ||
        (sameOrigin && request.mode === 'navigate' ? await (await caches.open(CACHE_NAME)).match(platformEntry?'./platform/index.html':'./index.html') : undefined) || Response.error())
  );
});
