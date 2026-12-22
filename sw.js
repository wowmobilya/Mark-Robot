importScripts('./install-identity.js?v=683');
importScripts('./modules/platform/push/wow-push-sw.js?v=691');
const CACHE_NAME = 'wow-furniture-v812-cloud';
const urlsToCache = [
  './accounts-access.css?v=799', './accounts-access.css?v=789', './accounts-access.css?v=788',
  './accounts-access.js?v=800', './accounts-access.js?v=799', './accounts-access.js?v=798', './accounts-access.js?v=795', './accounts-access.js?v=789', './accounts-access.js?v=788',
  './chat/brand.css?v=788',
  './subscription-workspace.css?v=788',
  './modules/platform/cloud/wow-cloud-client.js?v=804', './modules/platform/cloud/wow-cloud-client.js?v=803', './modules/platform/cloud/wow-cloud-client.js?v=800', './modules/platform/cloud/wow-cloud-client.js?v=789', './modules/platform/cloud/wow-cloud-client.js?v=788',
  './modules/business-apps/apps.css?v=793', './modules/business-apps/apps.css?v=788',
  './modules/customer-auth/workspace.js?v=792', './modules/customer-auth/workspace.js?v=788',
  './app-permissions.css?v=788',
  './app-permissions.js?v=788',
  './install-guide.js?v=811', './install-guide.js?v=810', './install-guide.js?v=807', './install-guide.js?v=806', './install-guide.js?v=804', './install-guide.js?v=800', './install-guide.js?v=799', './install-guide.js?v=798', './install-guide.js?v=797', './install-guide.js?v=796', './install-guide.js?v=793', './install-guide.js?v=792', './install-guide.js?v=791', './install-guide.js?v=790', './install-guide.js?v=789', './install-guide.js?v=788',
  './modules/chat/styles.css?v=812', './accounts-access.css?v=812', './account-statement.css?v=812', './management/dashboard.css?v=812', './app-updates.js?v=812', './release-notes-browser.js?v=812', './install-guide.js?v=812',
  './app-updates.js?v=811', './app-updates.js?v=810', './app-updates.js?v=809', './app-updates.js?v=808', './app-updates.js?v=807', './app-updates.js?v=806', './app-updates.js?v=805', './app-updates.js?v=804', './app-updates.js?v=803', './app-updates.js?v=802', './app-updates.js?v=801', './app-updates.js?v=800', './app-updates.js?v=799', './app-updates.js?v=798', './app-updates.js?v=797', './app-updates.js?v=796', './app-updates.js?v=795', './app-updates.js?v=794', './app-updates.js?v=793', './app-updates.js?v=792', './app-updates.js?v=791', './app-updates.js?v=790', './app-updates.js?v=789', './app-updates.js?v=788',
  './release-notes-browser.js?v=811', './release-notes-browser.js?v=810', './release-notes-browser.js?v=809', './release-notes-browser.js?v=808', './release-notes-browser.js?v=807', './release-notes-browser.js?v=806', './release-notes-browser.js?v=805', './release-notes-browser.js?v=804', './release-notes-browser.js?v=803', './release-notes-browser.js?v=802', './release-notes-browser.js?v=801', './release-notes-browser.js?v=800', './release-notes-browser.js?v=799', './release-notes-browser.js?v=798', './release-notes-browser.js?v=797', './release-notes-browser.js?v=796', './release-notes-browser.js?v=795', './release-notes-browser.js?v=794', './release-notes-browser.js?v=793', './release-notes-browser.js?v=792', './release-notes-browser.js?v=791', './release-notes-browser.js?v=790', './release-notes-browser.js?v=789', './release-notes-browser.js?v=788',
  './modules/account-recovery/dialog.css?v=788',
  './modules/account-recovery/dialog.js?v=790', './modules/account-recovery/dialog.js?v=788',
  './platform/login-experience.js?v=788',
  './platform/login-experience.css?v=789', './platform/login-experience.css?v=788',
  './platform/admin-icon-192.png',
  './platform/admin-icon-192.png?v=624',
  './digits.css?v=760',
  './wow-language.css?v=722', './wow-language.js?v=722',
  './context-nav.js?v=793', './context-nav.js?v=783', './context-nav.js?v=719', './modules/business-apps/navigation.css?v=793', './modules/business-apps/navigation.css?v=786', './modules/business-apps/navigation.css?v=783', './modules/business-apps/navigation.css?v=752',
  './management/status-settings.js?v=785', './management/status-settings.js?v=765.1', './management/status-settings.js?v=736',
  './chat/team-card.css?v=771', './chat/team-card.css?v=767', './chat/team-card.css?v=727', './modules/communications/customer-automation.js?v=738', './modules/communications/customer-automation.css?v=738', './modules/finance/piecework-scan.js?v=768', './modules/finance/production-sync.js?v=772', './modules/finance/production-sync.js?v=770', './modules/finance/team-ledger.js?v=772', './modules/finance/team-ledger.js?v=770', './modules/finance/team-ledger.js?v=769', './modules/finance/company-books.js?v=784', './modules/finance/company-books.js?v=780', './modules/finance/company-books.js?v=778', './modules/finance/company-books.js?v=776', './modules/finance/company-books.css?v=784', './modules/finance/company-books.css?v=780', './modules/finance/company-books.css?v=778', './modules/finance/company-books.css?v=776', './modules/finance/company-books-offline.js?v=779', './modules/finance/company-books-offline.js?v=778', './modules/finance/company-switch.js?v=779', './modules/finance/company-switch.js?v=778', './modules/finance/company-switch.js?v=776', './modules/finance/company-switch.css?v=776', './modules/finance/cnc-reader.css?v=775', './modules/finance/cnc-dxf.js?v=775', './modules/finance/cnc-reader.js?v=775', './modules/finance/piecework-worker.js?v=775', './modules/finance/piecework-worker.js?v=770', './modules/finance/piecework-worker.js?v=769', './modules/finance/piecework-worker.js?v=768', './modules/business-apps/robot.css?v=775', './modules/business-apps/robot.css?v=774', './modules/business-apps/furniture-fairs.css?v=786', './modules/business-apps/furniture-fairs.css?v=777', './modules/business-apps/furniture-fairs.css?v=775', './modules/business-apps/furniture-fairs.css?v=774', './modules/business-apps/furniture-fairs.js?v=786', './modules/business-apps/furniture-fairs.js?v=775', './modules/business-apps/furniture-fairs.js?v=774', './assets/noto-animated-emoji/thumbs-up.webp', './assets/noto-animated-emoji/red-heart.webp', './assets/noto-animated-emoji/tears-of-joy.webp', './assets/noto-animated-emoji/party-popper.webp', './modules/business-apps/robot.js?v=774', './modules/business-apps/robot-catalog.js?v=774', './subscription-workspace.js?v=794', './subscription-workspace.js?v=789', './subscription-workspace.js?v=785', './subscription-workspace.js?v=776', './subscription-workspace.js?v=774', './subscription-workspace.js?v=772', './subscription-workspace.js?v=771', './subscription-workspace.js?v=770', './subscription-workspace.js?v=768', './subscription-workspace.js?v=764', './subscription-workspace.js?v=763', './subscription-workspace.js?v=762', './subscription-workspace.js?v=760', './modules/finance/piecework-scan.css?v=768', './modules/finance/team-ledger.css?v=770', './modules/finance/team-ledger.css?v=769', './modules/finance/piecework-worker.css?v=770', './modules/finance/piecework-worker.css?v=768', './subscription-workspace.css?v=774', './subscription-workspace.css?v=773', './subscription-workspace.css?v=772', './subscription-workspace.css?v=771', './subscription-workspace.css?v=764', './subscription-workspace.css?v=763', './subscription-workspace.css?v=736',
  './modules/platform/cloud/wow-cloud-client.js?v=779', './modules/platform/cloud/wow-cloud-client.js?v=778', './modules/platform/cloud/wow-cloud-client.js?v=776', './modules/platform/cloud/wow-cloud-client.js?v=772', './modules/platform/cloud/wow-cloud-client.js?v=771', './modules/platform/cloud/wow-cloud-client.js?v=768', './modules/platform/cloud/wow-cloud-client.js?v=767', './modules/platform/cloud/wow-cloud-client.js?v=766', './modules/platform/cloud/wow-cloud-client.js?v=760', './modules/chat/status-transport.js?v=728', './modules/chat/status.js?v=763', './modules/chat/status.js?v=760', './modules/chat/status.css?v=738',
  './worker-rewards.js?v=760', './worker-rewards.css?v=738', './modules/chat/settings.js?v=774', './modules/chat/settings.js?v=768', './modules/chat/settings.js?v=765', './modules/chat/settings.js?v=757',
  './app-updates.js?v=787', './app-updates.js?v=786', './app-updates.js?v=785', './app-updates.js?v=784', './app-updates.js?v=783', './app-updates.js?v=782', './app-updates.js?v=781', './app-updates.js?v=780', './app-updates.js?v=779', './app-updates.js?v=778', './app-updates.js?v=777', './app-updates.js?v=776', './app-updates.js?v=775', './app-updates.js?v=774', './app-updates.js?v=773', './app-updates.js?v=772', './app-updates.js?v=771', './app-updates.js?v=770', './app-updates.js?v=769', './app-updates.js?v=768', './app-updates.js?v=767', './app-updates.js?v=766', './app-updates.js?v=765', './app-updates.js?v=764', './app-updates.js?v=763', './app-updates.js?v=762', './app-updates.js?v=761', './release-notes-browser.js?v=787', './release-notes-browser.js?v=786', './release-notes-browser.js?v=785', './release-notes-browser.js?v=784', './release-notes-browser.js?v=783', './release-notes-browser.js?v=782', './release-notes-browser.js?v=781', './release-notes-browser.js?v=780', './release-notes-browser.js?v=779', './release-notes-browser.js?v=778', './release-notes-browser.js?v=777', './release-notes-browser.js?v=776', './release-notes-browser.js?v=775', './release-notes-browser.js?v=774', './release-notes-browser.js?v=773', './release-notes-browser.js?v=772', './release-notes-browser.js?v=771', './release-notes-browser.js?v=770', './release-notes-browser.js?v=769', './release-notes-browser.js?v=768', './release-notes-browser.js?v=767', './release-notes-browser.js?v=766', './release-notes-browser.js?v=765', './release-notes-browser.js?v=764', './release-notes-browser.js?v=763', './release-notes-browser.js?v=762', './release-notes-browser.js?v=761', './app-updates.js?v=760', './release-notes-browser.js?v=760', './accounts-access.js?v=786', './accounts-access.js?v=785', './accounts-access.js?v=778', './accounts-access.js?v=776.1', './accounts-access.js?v=776', './accounts-access.js?v=774', './accounts-access.js?v=771', './accounts-access.js?v=760', './modules/chat/workspace.js?v=800', './modules/chat/workspace.js?v=796', './modules/chat/workspace.js?v=793', './modules/chat/workspace.js?v=789', './modules/chat/workspace.js?v=785', './modules/chat/workspace.js?v=783', './modules/chat/workspace.js?v=767', './modules/chat/workspace.js?v=766', './modules/chat/workspace.js?v=765', './modules/chat/workspace.js?v=764', './modules/chat/workspace.js?v=763', './modules/chat/workspace.js?v=760',
  './modules/chat/styles.css?v=793', './modules/chat/styles.css?v=789', './modules/chat/styles.css?v=774', './modules/chat/styles.css?v=768', './modules/chat/styles.css?v=767', './modules/chat/styles.css?v=766', './modules/chat/styles.css?v=764', './modules/chat/styles.css?v=757', './modules/chat/call-ui.js?v=760', './modules/chat/call-ui.css?v=768', './modules/chat/call-ui.css?v=764', './modules/chat/call-ui.css?v=723', './install-guide.js?v=787', './install-guide.js?v=786', './install-guide.js?v=785', './install-guide.js?v=784', './install-guide.js?v=783', './install-guide.js?v=781', './install-guide.js?v=780', './install-guide.js?v=779', './install-guide.js?v=778', './install-guide.js?v=777', './install-guide.js?v=776', './install-guide.js?v=775', './install-guide.js?v=774', './install-guide.js?v=773', './install-guide.js?v=772', './install-guide.js?v=771', './install-guide.js?v=770', './install-guide.js?v=769', './install-guide.js?v=768', './install-guide.js?v=767', './install-guide.js?v=766', './install-guide.js?v=765', './install-guide.js?v=764', './install-guide.js?v=763', './install-guide.js?v=762', './install-guide.js?v=761', './install-guide.js?v=760', './install-guide.js?v=728', './ui-motion.css?v=797', './ui-motion.css?v=789', './ui-motion.css?v=780', './ui-motion.css?v=764', './ui-motion.css?v=763', './ui-motion.css?v=760',
  './app-updates.js?v=718', './release-notes-browser.js?v=718', './subscription-entry.css?v=716', './modules/platform/cloud/wow-cloud-client.js?v=716', './owner-invite.js?v=771', './owner-invite.js?v=754', './subscription-entry.js?v=760', './accounts-access.js?v=716',
  './app-updates.js?v=715', './release-notes-browser.js?v=715', './accounts-access.css?v=787', './accounts-access.css?v=760', './owner-invite.js?v=713',
  './app-updates.js?v=712', './release-notes-browser.js?v=712',
  './modules/founder-contact/messages.css?v=760','./modules/founder-contact/calls.css?v=760','./modules/founder-contact/display.js?v=760','./modules/founder-contact/calls.js?v=760','./modules/founder-contact/messages.js?v=760',
  './modules/founder-contact/messages.css?v=725','./modules/founder-contact/calls.css?v=725','./modules/founder-contact/display.js?v=725','./modules/founder-contact/calls.js?v=725','./modules/founder-contact/messages.js?v=725',
  './management/dashboard.js?v=807', './management/dashboard.js?v=806', './management/dashboard.js?v=804', './management/dashboard.js?v=803', './management/dashboard.js?v=802', './management/dashboard.js?v=801', './management/dashboard.js?v=800', './management/dashboard.js?v=796', './management/dashboard.js?v=794', './management/dashboard.js?v=785', './management/dashboard.js?v=760', './management/dashboard.css?v=800', './management/dashboard.css?v=796', './management/dashboard.css?v=794', './management/dashboard.css?v=793', './management/dashboard.css?v=789', './management/dashboard.css?v=776', './management/dashboard.css?v=768', './management/dashboard.css?v=751',
  './management/icon-192.png', './android-updates/icon-192.png',
  './worker-devices.css?v=726', './worker-reward-entry.css?v=703', './worker-devices.js?v=771', './worker-devices.js?v=760', './worker-reward-entry.js?v=760',
  './modules/platform/offline/grant.js?v=779', './modules/platform/offline/grant.js?v=778', './modules/platform/offline/grant.js?v=687', './modules/platform/offline/transport.js?v=793', './modules/platform/offline/transport.js?v=773', './modules/platform/offline/transport.js?v=768', './modules/platform/offline/transport.js?v=767', './modules/platform/offline/transport.js?v=766', './modules/platform/offline/transport.js?v=765', './modules/platform/offline/transport.js?v=726', './app-updates.js?v=695', './release-notes-browser.js?v=695',
  './modules/platform/offline/grant.js?v=686', './modules/platform/cloud/wow-cloud-client.js?v=715', './accounts-access.js?v=709', './app-updates.js?v=686', './release-notes-browser.js?v=686',
  './accounts-access.css?v=688', './subscription-entry.css?v=685', './member-apps.css?v=685', './subscription-workspace.css?v=711', './modules/platform/cloud/wow-cloud-client.js?v=685', './owner-invite.js?v=685', './company-join.js?v=771', './company-join.js?v=767', './company-join.js?v=760', './subscription-entry.js?v=693', './accounts-access.js?v=685', './accounts-settings.js?v=789', './accounts-settings.js?v=774', './accounts-settings.js?v=772', './accounts-settings.js?v=771', './accounts-settings.js?v=762', './accounts-settings.js?v=760', './member-apps.js?v=685', './order-mail.js?v=711', './subscription-workspace.js?v=711', './modules/platform/cloud/wow-cloud-settings.js?v=760', './modules/chat/settings.js?v=693', './app-updates.js?v=685', './release-notes-browser.js?v=685',
  './app-updates.js?v=684', './release-notes-browser.js?v=684', './context-nav.js?v=682', './ui-navigation.js?v=798', './modules/business-apps/home.js?v=796', './modules/business-apps/home.js?v=793', './modules/business-apps/home.js?v=785', './modules/business-apps/home.js?v=783', './modules/business-apps/home.js?v=771', './modules/business-apps/home.js?v=764', './modules/business-apps/home.js?v=763', './modules/business-apps/home.js?v=762', './modules/business-apps/home.js?v=760', './modules/business-apps/navigation.css?v=659', './modules/business-apps/sections.css?v=784', './modules/business-apps/sections.css?v=768', './modules/business-apps/sections.css?v=764', './modules/business-apps/sections.css?v=756', './modules/business-apps/home-workspace.css?v=793', './modules/business-apps/home-workspace.css?v=784', './modules/business-apps/home-workspace.css?v=773', './modules/business-apps/home-workspace.css?v=768', './modules/business-apps/home-workspace.css?v=764', './modules/business-apps/home-workspace.css?v=763', './modules/business-apps/home-workspace.css?v=762', './modules/business-apps/home-workspace.css?v=756', './modules/business-apps/sections.js?v=785', './modules/business-apps/sections.js?v=784', './modules/business-apps/sections.js?v=783', './modules/business-apps/sections.js?v=756',
  './app-updates.js?v=641', './release-notes-browser.js?v=641', './accounts-access.js?v=682', './modules/business-apps/routes.js?v=785', './modules/business-apps/routes.js?v=771', './modules/business-apps/routes.js?v=709',
  './app-updates.js?v=639', './release-notes-browser.js?v=639',
  './modules/chat/sticker-catalog.js?v=646', './modules/chat/stickers.js?v=754',
  './modules/chat/stickers.css?v=646', './modules/chat/sticker-shell.svg?v=1',
  './modules/chat/prep-assistant.js?v=760', './modules/chat/prep-assistant.css?v=672',
  './modules/chat/proforma.js?v=760', './modules/chat/proforma.css?v=672',
  './chat-automation.js?v=666', './chat-automation.css?v=666',
  './modules/chat/phone-files.js?v=768', './modules/chat/phone-files.js?v=766', './modules/chat/phone-files.js?v=672', './modules/chat/camera.js?v=684', './modules/chat/camera.css?v=684', './modules/chat/workspace.js?v=709', './modules/chat/emoji-picker.js?v=774', './modules/chat/emoji-picker.js?v=760',
  './app-updates.js?v=637', './release-notes-browser.js?v=637', './accounts-access.js?v=637', './chat/brand.css?v=756',
  './accounts-access.js?v=636', './modules/business-apps/apps.css?v=768', './modules/business-apps/apps.css?v=764', './modules/business-apps/apps.css?v=747', './ui-navigation-motion.js?v=799', './ui-navigation-motion.js?v=797', './ui-navigation-motion.js?v=789', './ui-navigation-motion.js?v=786', './ui-navigation-motion.js?v=785', './ui-navigation-motion.js?v=784', './ui-navigation-motion.js?v=783', './ui-navigation-motion.js?v=781', './ui-navigation-motion.js?v=780', './ui-navigation-motion.js?v=764', './ui-navigation-motion.js?v=763', './ui-navigation-motion.js?v=760', './ui-motion.css?v=636', './greeting-carousel.js?v=771', './greeting-carousel.js?v=764', './greeting-carousel.js?v=760',
  './app-updates.js?v=636', './release-notes-browser.js?v=636', './modules/business-apps/launch.js?v=786', './modules/business-apps/launch.js?v=660', './modules/business-apps/launch.js?v=659',
  './app-updates.js?v=635', './release-notes-browser.js?v=635', './accounts-access.js?v=635', './chat/brand.css?v=635', './chat/login-sad.svg?v=1',
  './app-updates.js?v=633', './release-notes-browser.js?v=633',
  './modules/platform/cloud/wow-cloud-client.js?v=632', './modules/business-apps/apps.css?v=631', './modules/business-apps/routes.js?v=631', './accounts-access.css?v=682', './accounts-access.js?v=632', './company-join.js?v=682', './install-guide.js?v=718', './install-identity.js?v=683', './owner-invite.js?v=631', './wow-dialog.js?v=631', './chat/access.css?v=734', './chat/brand.css?v=631', './app-updates.css?v=785', './app-updates.css?v=631', './app-updates.js?v=632', './release-notes-browser.js?v=632', './modules/business-apps/launch.js?v=631', './accounting/icon-512.png', './showroom/icon-192.png?v=626', './showroom/icon-180.png?v=626',
  './app-updates.js?v=630', './release-notes-browser.js?v=630', './context-nav.js?v=619', './home-quick-tools.js?v=619',
  './modules/platform/cloud/wow-cloud-client.js?v=619',
  './modules/business-apps/routes.js?v=626', './modules/business-apps/ledger.js?v=771', './modules/business-apps/ledger.js?v=762', './modules/business-apps/ledger.js?v=732', './modules/business-apps/home.js?v=627', './modules/business-apps/apps.css?v=626',
  './modules/business-apps/launch.js', './company-install.js?v=619', './app-identity.js?v=764', './app-identity.js?v=754', './install-identity.js?v=624',
  './showroom/index.html', './showroom/manifest.webmanifest', './showroom/icon-180.png', './showroom/icon-192.png', './showroom/icon-512.png',
  './accounting/index.html', './accounting/manifest.webmanifest', './accounting/icon-180.png?v=626', './accounting/icon-192.png', './accounting/icon-192.png?v=626', './accounting/icon-512.png?v=626',
  './modules/cad/sofa-studio.mjs?v=614',
  './modules/cad/sofa-mounts.mjs?v=614',
  './modules/cad/sofa-mount-export.mjs?v=614',
  './modules/cad/sofa-mount-ui.mjs?v=614',
  './modules/cad/sofa-comfort-ui.mjs?v=614',
  './modules/cad/sofa-comfort.mjs?v=613',
  './modules/cad/sofa-supplies.mjs?v=610',
  './modules/cad/sofa-comfort.css?v=610',
  './assets/cad-home/sofas/elegant.webp?v=610',
  './assets/cad-home/sofas/elegant-mask.webp?v=610',
  './modules/cad/sofa-gallery.mjs?v=614',
  './modules/cad/sofa-tray.mjs?v=614',
  './modules/cad/sofa-editor.css?v=610',
  './modules/cad/sofa-fit-plan.mjs?v=610',
  './modules/cad/sofa-fit-glb.mjs?v=610',
  './modules/cad/sofa-fit-view.mjs?v=614',
  './modules/cad/sofa-fit-docs.mjs?v=610',
  './modules/cad/sofa-fitting-mesh.mjs?v=610',
  './modules/cad/sofa-process.mjs?v=614',
  './modules/cad/sofa-process.css?v=610',
  './modules/cad/sofa-motion.mjs?v=608',
  './modules/cad/sofa-scroll.mjs?v=608',
  './modules/cad/sofa-fittings.mjs?v=608',
  './modules/cad/sofa-picker.mjs?v=614',
  './modules/cad/sofa-fitting-art.mjs?v=614',
  './modules/cad/bedroom-motion.mjs?v=608',
  './modules/cad/sofa-contour.mjs?v=614',
  './modules/cad/sofa-sculpt.mjs?v=610',
  './assets/cad-home/sofas/pera.webp?v=606',
  './assets/cad-home/sofas/pera-mask.webp?v=606',
  './assets/cad-home/sofas/venezia.webp?v=606',
  './assets/cad-home/sofas/venezia-mask.webp?v=606',
  './assets/cad-home/sofas/bodrum.webp?v=606',
  './assets/cad-home/sofas/bodrum-mask.webp?v=606',
  './assets/cad-home/sofas/capri.webp?v=606',
  './assets/cad-home/sofas/capri-mask.webp?v=606',
  './assets/cad-home/sofas/sedir.webp?v=606',
  './assets/cad-home/sofas/sedir-mask.webp?v=606',
  './assets/cad-home/sofas/riviera.webp?v=606',
  './assets/cad-home/sofas/riviera-mask.webp?v=606',
  './modules/cad/sofa-studio.css?v=614',
  './modules/cad/sofa-labels.mjs?v=610',
  './modules/cad/sofa-ui.mjs?v=614',
  './modules/cad/sofa-design.mjs?v=614',
  './modules/cad/sofa-live.mjs?v=614',
  './modules/cad/sofa-line.mjs?v=614',
  './modules/cad/sofa-floor.mjs?v=614',
  './modules/cad/sofa-floor.css?v=604',
  './assets/cad-home/sofas/city-mask.webp?v=606',
  './assets/cad-home/sofas/city.webp?v=606',
  './assets/cad-home/sofas/curved-mask.webp?v=606',
  './assets/cad-home/sofas/curved.webp?v=606',
  './assets/cad-home/sofas/duo-mask.webp?v=606',
  './assets/cad-home/sofas/duo.webp?v=606',
  './assets/cad-home/sofas/facing-mask.webp?v=606',
  './assets/cad-home/sofas/facing.webp?v=606',
  './assets/cad-home/sofas/grand-mask.webp?v=606',
  './assets/cad-home/sofas/grand.webp?v=606',
  './assets/cad-home/sofas/left-mask.webp?v=606',
  './assets/cad-home/sofas/left.webp?v=606',
  './assets/cad-home/sofas/lounge-mask.webp?v=606',
  './assets/cad-home/sofas/lounge.webp?v=606',
  './assets/cad-home/sofas/love-mask.webp?v=606',
  './assets/cad-home/sofas/love.webp?v=606',
  './assets/cad-home/sofas/low-mask.webp?v=606',
  './assets/cad-home/sofas/low.webp?v=606',
  './assets/cad-home/sofas/right-mask.webp?v=606',
  './assets/cad-home/sofas/right.webp?v=606',
  './assets/cad-home/sofas/trio-mask.webp?v=606',
  './assets/cad-home/sofas/trio.webp?v=606',
  './assets/cad-home/sofas/u-mask.webp?v=606',
  './assets/cad-home/sofas/u.webp?v=606',
  './mark-designer/web/fabric-library/rough_linen-dye.jpg',
  './mark-designer/web/fabric-library/rough_linen-normal.jpg',
  './mark-designer/web/fabric-library/rough_linen-arm.jpg',
  './mark-designer/web/fabric-library/velour_velvet-dye.jpg',
  './mark-designer/web/fabric-library/velour_velvet-normal.jpg',
  './mark-designer/web/fabric-library/velour_velvet-arm.jpg',
  './mark-designer/web/fabric-library/leather_white-dye.jpg',
  './mark-designer/web/fabric-library/leather_white-normal.jpg',
  './mark-designer/web/fabric-library/leather_white-arm.jpg',
  './mark-designer/web/fabric-library/wool_boucle-dye.jpg',
  './mark-designer/web/fabric-library/wool_boucle-normal.jpg',
  './mark-designer/web/fabric-library/wool_boucle-arm.jpg',
  './mark-designer/web/vendor/model-viewer-4.4.0/model-viewer.min.js',
  './mark-designer/web/showroom-materials/studio_small_09_1k.hdr',
  './modules/cad/bedroom-factory-setup.mjs?v=596',
  './modules/cad/bedroom-factory-playback.mjs?v=596',
  './modules/cad/bedroom-door-clearance.mjs?v=595',
  './modules/cad/bedroom-sheet.mjs?v=595',
  './cad-core.js?v=610',
  './cad-sheet-layout.mjs?v=593',
  './cad-workspace.css?v=614',
  './cad-workspace.js?v=763', './cad-workspace.js?v=614',
  './modules/cad/bedroom-controls.css?v=596',
  './modules/cad/bedroom-design-file.mjs?v=599',
  './modules/cad/bedroom-factory-fit.mjs?v=595',
  './modules/cad/bedroom-factory-route.mjs?v=596',
  './modules/cad/bedroom-factory-workpiece.mjs?v=596',
  './modules/cad/bedroom-factory.css?v=595',
  './modules/cad/bedroom-factory.mjs?v=599',
  './modules/cad/bedroom-fitting-inspection.mjs?v=595',
  './modules/cad/bedroom-hardware.mjs?v=595',
  './modules/cad/bedroom-layout-assist.mjs?v=595',
  './modules/cad/bedroom-motion.mjs?v=596',
  './modules/cad/bedroom-photo-gallery.mjs?v=596',
  './modules/cad/bedroom-photo.mjs?v=599',
  './modules/cad/bedroom-realistic.mjs?v=596',
  './modules/cad/bedroom-selection.mjs?v=596',
  './modules/cad/bedroom-showroom.mjs?v=596',
  './modules/cad/bedroom-smart-room.mjs?v=595',
  './modules/cad/bedroom-studio.mjs?v=599',
  './modules/cad/bedroom-video.mjs?v=598',
  './modules/cad/bedroom-wardrobe.mjs?v=595',
  './modules/cad/bedroom-bay-fit.mjs?v=595',
  './app-updates.js?v=617',
  './release-notes-browser.js?v=617',
  './release-notes-browser.js?v=606',
  './modules/cad/bedroom-capacity-report.mjs?v=596',
  './modules/cad/bedroom-card-elevation.mjs?v=595',
  './modules/cad/bedroom-corner.mjs?v=595',
  './modules/cad/bedroom-cut-cards.mjs?v=595',
  './modules/cad/bedroom-drill-pack.mjs?v=593',
  './modules/cad/bedroom-edgeband.mjs?v=595',
  './modules/cad/bedroom-factory-auto.mjs?v=595',
  './modules/cad/bedroom-factory-supply.mjs?v=595',
  './modules/cad/bedroom-fitting-assist.mjs?v=595',
  './modules/cad/bedroom-live-build-worker.mjs?v=596',
  './modules/cad/bedroom-models.mjs?v=595',
  './modules/cad/bedroom-photo-ray.mjs?v=596',
  './modules/cad/bedroom-plan.mjs?v=595',
  './modules/cad/bedroom-production-line.mjs?v=596',
  './modules/cad/bedroom-room-ar.mjs?v=596',
  './modules/cad/bedroom-room.mjs?v=595',
  './modules/cad/bedroom-shape-starts.mjs?v=595',
  './modules/cad/bedroom-shop-plan.mjs?v=595',
  './modules/cad/bedroom-workshop-worker.mjs?v=596',
  './modules/cad/bedroom-workshop.mjs?v=596',
  './cad-design-command.mjs?v=593',
  './modules/cad/bedroom-workshop-export.mjs?v=596',
  './cad-core.js?v=592',
  './cad-glb.mjs?v=592',
  './cad-rear-rebate.mjs?v=592',
  './cad-sheet-layout.mjs?v=592',
  './cad-assembly-glb.mjs?v=592',
  './cad-design-command.mjs?v=592',
  './cad-workspace.js?v=592',
  './app-updates.js?v=592',
  './release-notes-browser.js?v=592',
  './modules/cad/bedroom-rebate.mjs?v=592',
  './modules/cad/bedroom-attic.mjs?v=592',
  './modules/cad/bedroom-concealed-runner.mjs?v=595',
  './modules/cad/bedroom-contents.mjs?v=592',
  './modules/cad/bedroom-joinery.mjs?v=592',
  './modules/cad/bedroom-rear-seam.mjs?v=592',
  './modules/cad/bedroom-assembly-order.mjs?v=592',
  './modules/cad/bedroom-back-decors.mjs?v=591',
  './modules/cad/bedroom-back-drawing.mjs?v=591',
  './modules/cad/bedroom-factory-profile.mjs?v=591',
  './cad-copy.js?v=591',
  './cad-materials.mjs?v=591',
  './cad-seating-preview.mjs?v=596',
  './cad-sheet-layout.mjs?v=591',
  './modules/cad/bedroom-viewport.mjs?v=591',
  './cad-assembly-glb.mjs?v=591',
  './cad-glb.mjs?v=591',
  './cad-workspace.css?v=591',
  './assets/cad-materials/wardrobe/back-starwood-ceviz.jpg',
  './assets/cad-materials/wardrobe/back-yildiz-avanos-ceviz.jpg',
  './assets/cad-materials/wardrobe/back-yildiz-safir-mese.jpg',
  './assets/cad-factory/wardrobe-line.jpg?v=596',
  './cad-core.js?v=591',
  './modules/cad/bedroom-fitting-cards.mjs?v=591',
  './modules/cad/bedroom-shelf-pin.mjs?v=591',
  './modules/cad/bedroom-turkish-manuals.mjs?v=591',
  './cad-design-command.mjs?v=591',
  './cad-workspace.js?v=591',
  './app-updates.js?v=591',
  './release-notes-browser.js?v=591',
  './cad-assembly-glb.mjs?v=590',
  './cad-core.js?v=590',
  './cad-glb.mjs?v=590',
  './cad-rear-rebate.mjs?v=590',
  './cad-sheet-layout.mjs?v=590',
  './cad-design-command.mjs?v=590',
  './app-updates.js?v=590',
  './release-notes-browser.js?v=590',
  './cad-rear-rebate.mjs?v=589',
  './modules/cad/bedroom-hinge-clearance.mjs?v=589',
  './cad-assembly-glb.mjs?v=589',
  './cad-core.js?v=589',
  './cad-glb.mjs?v=589',
  './cad-sheet-layout.mjs?v=589',
  './cad-design-command.mjs?v=589',
  './app-updates.js?v=589',
  './release-notes-browser.js?v=589',
  './cad-core.js?v=588',
  './app-updates.js?v=588',
  './release-notes-browser.js?v=588',
  './modules/cad/bedroom-rail-socket.mjs?v=587',
  './cad-workspace.css?v=587',
  './app-updates.js?v=587',
  './release-notes-browser.js?v=587',
  './app-updates.js?v=586',
  './release-notes-browser.js?v=586',
  './modules/cad/bedroom-rail-space.mjs?v=585',
  './modules/cad/bedroom-starax-lift.mjs?v=585',
  './modules/cad/bedroom-led-profiles.mjs?v=585',
  './modules/cad/bedroom-runner-catalog.mjs?v=585',
  './cad-core.js?v=585',
  './cad-workspace.css?v=585',
  './release-notes-browser.js?v=585',
  './app-updates.js?v=585',
  './cad-workspace.css?v=584',
  './cad-glb.mjs?v=584',
  './cad-assembly-glb.mjs?v=584',
  './release-notes-browser.js?v=584',
  './app-updates.js?v=584',
  './cad-bore-preview.mjs',
  './modules/cad/bedroom-fitting-inspection.mjs?v=583', './modules/cad/bedroom-realistic.mjs?v=582', './modules/cad/bedroom-live-build-worker.mjs?v=582',
  './cad-sheet-layout.mjs?v=573',
  './mark-designer/web/room-ar.js?v=573',
  './mark-designer/web/room-ar.js?v=572',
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
  './modules/cad/bedroom-stock-guide.mjs?v=570',
  './modules/cad/bedroom-zikon-meshes.mjs?v=570',
  './cad-assembly-glb.mjs?v=570',
  './cad-glb.mjs?v=570',
  './mark-designer/web/room-ar.js?v=566',
  './cad-assembly-glb.mjs?v=555',
  './cad-glb.mjs?v=555',
  './cad-materials.mjs?v=555',
  './cad-sheet-layout.mjs?v=558',
  './modules/cad/bedroom-card-art.mjs?v=555',
  './modules/cad/bedroom-modern-models.mjs?v=555',
  './modules/cad/bedroom-module-library.mjs?v=555',
  './modules/cad/bedroom-palettes.mjs?v=555',
  './modules/cad/bedroom-suppliers.mjs?v=555',
  './modules/cad/bedroom-type-picker.mjs?v=596',
  './modules/cad/bedroom-layout-assist.mjs?v=568', './modules/cad/bedroom-scroll-tools.mjs?v=567',
  './cad-room-ar.mjs?v=556',
  './cad-model-studio.mjs?v=556',
  './mark-designer/web/room-ar.js?v=558',
  './mark-designer/web/room-studio.mjs?v=556',
  './mark-designer/web/model-preview.js?v=785', './mark-designer/web/model-preview.js?v=556',
  './mark-designer/web/camera-room.mjs?v=556',
  './mark-designer/web/model-preview-language.js?v=556',
  './modules/cad/bedroom-showroom.mjs?v=567', './modules/cad/bedroom-motion.mjs?v=563', './modules/cad/bedroom-controls.css?v=568', './cad-workspace.css?v=582', './modules/cad/bedroom-photo.mjs?v=558', './modules/cad/bedroom-capacity-report.mjs?v=558', './release-notes-browser.js?v=583', './app-updates.js?v=583',
  './release-notes-browser.js?v=554',
  './app-updates.js?v=554',
  './app-updates.js?v=553',
  './release-notes-browser.js?v=553',
  './mark-designer/web/showroom-materials/marble_rock_02-color.jpg',
  './mark-designer/web/showroom-materials/marble_rock_02-normal.jpg',
  './mark-designer/web/showroom-materials/marble_rock_02-arm.jpg',
  './app-updates.js?v=552',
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
  './modules/cad/bedroom-panel-light.mjs?v=595',
  './modules/cad/bedroom-room-presets.mjs?v=551',
  './release-notes-browser.js?v=551',

  './modules/cad/bedroom-room-suite.mjs?v=540',
  './assets/cad-home/wardrobe-contents/box.webp',
  './assets/cad-home/wardrobe-contents/folded.webp',
  './assets/cad-home/wardrobe-contents/hanging.webp',
  './assets/cad-home/wardrobe-contents/shoes.webp',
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
  './modules/cad/bedroom-person-action.mjs?v=538',
  './modules/cad/bedroom-person-command.mjs?v=538',
  './modules/cad/bedroom-photo-worker.mjs?v=549',
  './modules/cad/bedroom-straight-layouts.mjs?v=538',
  './modules/cad/bedroom-type-picker.css?v=547',
  './modules/cad/bedroom-walk.mjs?v=538',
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
  './modules/cad/bedroom-person.mjs?v=538',
  './mark-section-motion.css?v=487',
  './assets/mark-section/cad.webp', './assets/mark-section/designer.webp', './assets/mark-section/chat.webp',
  './friday-sermon.css?v=445', './friday-sermon-sources.js?v=451', './friday-sermon.js?v=764', './friday-sermon.js?v=760',
  './mark-section-transition.js?v=487', './home-quick-tools.js?v=518', './home-quick-tools.css?v=469',
  './cad-catalog-image.mjs?v=390', './cad-seating-preview.mjs?v=470', './cad-seating-preview.mjs?v=499', './cad-turntable.mjs?v=596', './cad-sofa-workshop.mjs?v=392', './cad-sofa-workshop.mjs?v=499',
  './cad-materials.mjs', './cad-materials.mjs?v=442', './cad-materials.mjs?v=499', './cad-materials.mjs?v=546', './cad-custom-finish.mjs', './cad-furniture-finishes.mjs', './assets/cad-materials/american-walnut.jpg', './assets/cad-materials/marble-veneer.jpg', './assets/cad-materials/striped-veneer.jpg', './assets/cad-materials/travertine.jpg', './assets/cad-materials/turkish-walnut.jpg', './assets/cad-materials/veined-veneer.jpg',
  './cad-photo-pack.mjs', './cad-photo-extrusion.mjs', './cad-photo-main.mjs', './cad-photo-perspective.mjs', './cad-perspective-worker.js', './cad-vector-ui.mjs', './cad-vector-ui.css?v=326',
  './modules/platform/delta.js?v=765', './modules/platform/delta.js?v=1',
  './modules/platform/offline/store.js?v=793', './modules/platform/offline/store.js?v=779', './modules/platform/offline/store.js?v=770', './modules/platform/offline/store.js?v=768', './modules/platform/offline/store.js?v=766', './modules/platform/offline/store.js?v=765', './modules/platform/offline/store.js?v=300',
  './modules/platform/offline/grant.js?v=632',
  './modules/platform/offline/device-folder.js?v=282',
  './modules/platform/offline/transport.js?v=676',
  './modules/platform/offline/status.js?v=760',
  './modules/platform/offline/styles.css?v=282',
  './modules/customer-auth/workspace.js?v=760',
  './modules/customer-auth/styles.css?v=1',
  './modules/platform/registry.js?v=770', './modules/platform/registry.js?v=765', './modules/platform/registry.js?v=677',
  './modules/platform/styles.css?v=4',
  './modules/files/core.js?v=767', './modules/files/core.js?v=760',
  './modules/chat/core.js?v=609',
  './modules/gallery/core.js?v=760',
  './modules/cad/model-booklet.mjs?v=478', './modules/gallery/exports.js', './modules/gallery/exports.js?v=760', './modules/gallery/exports.js?v=282',
  './modules/gallery/public-share.js?v=1',
  './modules/gallery/music.js?v=1',
  './modules/gallery/legacy-layout.js?v=2',
  './modules/gallery/workspace.js?v=765', './modules/gallery/workspace.js?v=760',
  './assets/gallery/wow-ambient-v1.mp3',
  './modules/gallery/styles.css?v=765', './modules/gallery/styles.css?v=5',
  './modules/files/workspace.js?v=765', './modules/files/workspace.js?v=760', './modules/files/device-tools.js?v=398', './modules/files/device-tools.js?v=760', './modules/files/model-attachments.js?v=502', './modules/files/device-tools.css?v=396', './modules/files/device-tools.css?v=656',
  './modules/files/styles.css?v=2',
  './modules/chat/realtime-channel.js?v=267',
  './modules/chat/video-effects.js?v=624',
  './modules/chat/video-effects-worker.js?v=624',
  './assets/galeri-tr/tv-slide.webp',
  './assets/galeri-tr/orta-slide.webp',
  './assets/galeri-tr/inventory-3.webp',
  './assets/galeri-tr/dresuar-slide.webp',
  './assets/call-backgrounds/living.jpg',
  './assets/call-backgrounds/designer.jpg',
  './assets/call-backgrounds/historic.jpg',
  './modules/chat/call-manager.js?v=703',
  './modules/chat/call-ui.js?v=712',
  './modules/chat/call-directory.js?v=757',
  './mark-product-story.js?v=274',
  './modules/chat/production.js?v=760',
  './modules/chat/production.css?v=754',
  './modules/chat/private-pdf.js?v=760',
  './vendor/pdfjs/pdf.min.mjs',
  './vendor/pdfjs/pdf.worker.min.mjs',
  './modules/chat/voice-notes.js?v=760',
  './modules/chat/voice-notes.css?v=487',
  './modules/chat/location.js?v=760',
  './modules/chat/location.css?v=274',
  './modules/chat/report-contact.js?v=764', './modules/chat/report-contact.js?v=754',
  './modules/chat/mark-guide.js?v=764', './modules/chat/mark-guide.js?v=759',
  './modules/chat/mark-guide.css?v=274',
  './modules/chat/polls.js?v=760',
  './modules/chat/polls.css?v=298',
  './modules/chat/entry.js?v=771', './modules/chat/entry.js?v=764', './modules/chat/entry.js?v=760',
  './modules/chat/entry.css?v=463',
  './modules/chat/settings.js?v=457',
  './modules/chat/settings.css?v=765', './modules/chat/settings.css?v=457',
  './modules/chat/emoji-picker.js?v=459',
  './modules/chat/thread-reader.js?v=760', './modules/chat/composer-tools.js?v=760',
  './modules/chat/thread-reader.css?v=649', './modules/chat/composer-tools.css?v=487',
  './modules/chat/delivery.js?v=760',
  './modules/chat/styles.css?v=682',
  './modules/chat/smart-measures.js?v=611',
  './modules/chat/work-center.js?v=615', './modules/chat/work-center-view.js?v=764', './modules/chat/work-center-view.js?v=760', './modules/chat/work-center.css?v=617',
  './modules/chat/company-operations-view.js?v=764', './modules/chat/company-operations-view.js?v=760', './modules/chat/company-invoices.js?v=763', './modules/chat/company-invoices.js?v=762', './modules/chat/company-invoices.js?v=760', './modules/chat/company-operations.css?v=764', './modules/chat/company-operations.css?v=457',
  './modules/chat/cloud-bot-audio.js?v=457', './modules/chat/device-assistant.js?v=764', './modules/chat/device-assistant.js?v=760', './modules/chat/cloud-bot-view.js?v=764', './modules/chat/cloud-bot-view.js?v=760', './modules/chat/cloud-bot.css?v=617',
  './modules/chat/call-ui.css?v=712',
  './modules/chat/call-directory.css?v=751',
  './modules/communications/core.js?v=676',
  './modules/communications/whatsapp.js?v=738',
  './modules/communications/workspace.js?v=760',
  './modules/communications/styles.css?v=1',
  './modules/finance/entry.js?v=783', './modules/finance/entry.js?v=776', './modules/finance/entry.js?v=774', './modules/finance/entry.js?v=773', './modules/finance/entry.js?v=772', './modules/finance/entry.js?v=770', './modules/finance/entry.js?v=769', './modules/finance/entry.js?v=768', './modules/finance/entry.js?v=765', './modules/finance/entry.js?v=760',
  './modules/finance/core.js?v=783', './modules/finance/core.js?v=776', './modules/finance/core.js?v=760',
  './modules/finance/workspace.js?v=783', './modules/finance/workspace.js?v=776', './modules/finance/workspace.js?v=774', './modules/finance/workspace.js?v=773', './modules/finance/workspace.js?v=772', './modules/finance/workspace.js?v=770', './modules/finance/workspace.js?v=769', './modules/finance/workspace.js?v=768', './modules/finance/workspace.js?v=765', './modules/finance/workspace.js?v=760', './modules/finance/workspace.js?v=656',
  './modules/finance/styles.css?v=784', './modules/finance/styles.css?v=783', './modules/finance/styles.css?v=774', './modules/finance/styles.css?v=773', './modules/finance/styles.css?v=772', './modules/finance/styles.css?v=769', './modules/finance/styles.css?v=768', './modules/finance/styles.css?v=765', './modules/finance/styles.css?v=751',
  './modules/server/core.js?v=1',
  './modules/server/workspace.js?v=760',
  './modules/server/styles.css?v=1',
  './modules/assistant/core.js?v=760',
  './modules/assistant/workspace.js?v=760',
  './modules/assistant/styles.css?v=1',
  './invoice-preview.js?v=772', './invoice-preview.js?v=771', './invoice-preview.js?v=760',
  './proforma-tools.js?v=669', './modules/business-apps/date-fields.js?v=768',
  './invoice-preview.css?v=747',
  './proforma-tools.css?v=669', './modules/business-apps/date-fields.css?v=768',
  './label-reprint-history-core.js?v=1',
  './label-reprint-history.js?v=760',
  './label-reprint-history.css?v=1',
  './daily-tasks-core.js?v=495',
  './factory-core.js?v=669',
  './factory-orders.js?v=760',
  './daily-task-reminders.js?v=493', './daily-task-home.js?v=760', './daily-tasks.js?v=760',
  './daily-tasks.css?v=495',
  './purchase-planner-core.js?v=760',
  './purchase-planner.js?v=760',
  './procurement-followup-core.js?v=1',
  './procurement-followup.js?v=760',
  './procurement-followup.css?v=1',
  './purchase-planner.css?v=1',
  './review-center.js?v=760',
  './review-center.css?v=1',
  './global-search.js?v=771', './global-search.js?v=760',
  './global-search.css?v=495',
  './mark-section-icons.js?v=751', './operations-workspace.js?v=783', './operations-workspace.js?v=591',
  './operations-workspace.css?v=747',
  './package-label-core.js?v=732',
  './package-labels.js?v=732',
  './package-labels.css?v=5',
  './product-cost-core.js?v=2',
  './product-costs.js?v=760',
  './product-costs.css?v=3',
  './material-library-core.js?v=2',
  './material-library.js?v=760',
  './material-library.css?v=2',
  './manufacturing-core.js?v=667',
  './manufacturing.js?v=760',
  './manufacturing.css?v=2',
  './factory-orders.css?v=666',
  './cost-analysis-core.js?v=1',
  './cost-analysis.js?v=760',
  './cost-analysis.css?v=2',
  './invoice-archive-core.js?v=771', './invoice-archive-core.js?v=1',
  './invoice-archive.js?v=771', './invoice-archive.js?v=760',
  './invoice-archive.css?v=2',
  './workspace-surfaces.css?v=485', './mark-night.css?v=453', './company-sidebar.css?v=751',
  './context-nav.js?v=433',
  './context-nav.css?v=6',
  './settings-actions.js?v=3',
  './product-workspace.js?v=760',
  './vendor/JsBarcode.code128.min.js?v=3.11.5',
  './product-label-core.js?v=2',
  './product-labels.js?v=733',
  './product-labels.css?v=733',
  './business-workspace.js?v=784', './business-workspace.js?v=783',
  './internal-workspace.css?v=2',
  './notifications-workspace.js?v=798', './notifications-workspace.js?v=793', './notifications-workspace.js?v=674',
  './notifications-workspace.css?v=2',
  './unified-workspaces.css?v=747',
  './product-workspace.css?v=471',
  './business-workspace.css?v=783', './business-workspace.css?v=762', './business-workspace.css?v=751',
  './home-layout.js?v=2',
  './home-layout.css?v=3',
  './home-dock.js?v=740',
  './home-customizer.js?v=760',
  './home-customizer.css?v=5',
  './invoice-workspace.js?v=1',
  './invoice-workspace.css?v=773', './invoice-workspace.css?v=267',
  './barcode-workspace.js?v=1',
  './barcode-workspace.css?v=2',
  './wow-dialog.js?v=623',
  './wow-dialog.css?v=774', './wow-dialog.css?v=768', './wow-dialog.css?v=1',
  './platform/index.html',
  './platform/dashboard.js?v=800',
  './platform/assistant/guide-call.css?v=807',
  './platform/assistant/guide-help.js?v=804',
  './platform/assistant/guide-call.js?v=809',
  './platform/assistant/guide-call.js?v=807',
  './platform/commercial-insights.css?v=775',
  './mark-help-copy.js?v=326',
  './mark-help.js?v=405',
  './workflow-editor.js?v=271',
  './workflow-operations-ui.js?v=271',
  './voice-profile-settings.js?v=270',
  './workflow-copy.js?v=271',
  './release-notes-browser.js?v=750',
  './mark-section-icons.js?v=460',
  './owner-invite.js?v=716',
  './release-notes-browser.js?v=725',
  './release-notes-browser.js?v=724',
  './location-share.js?v=391',
  './release-notes-browser.js?v=716',
  './release-notes-browser.js?v=714',
  './app-permissions.js?v=396',
  './app-permissions.css?v=268',
  './release-notes-browser.js?v=700',
  './release-notes-browser.js?v=698',
  './release-notes-browser.js?v=696',
  './platform/billing-watch.css?v=696',
  './platform/billing-watch.js?v=698',
  './release-notes-browser.js?v=694',
  './platform/tilawa/console.js?v=689',
  './platform/tilawa/usage.js?v=694',
  './platform/tilawa/hub.js?v=689',
  './release-notes-browser.js?v=689',
  './platform/tilawa/usage.css?v=694',
  './platform/tilawa/console.css?v=689',
  './platform/tilawa/hub.css?v=689',
  './platform/subscription-requests.css?v=716',
  './platform/subscription-requests.js?v=716',
  './release-notes-browser.js?v=675',
  './platform/subscription-usage.css?v=675',
  './platform/subscription-usage.js?v=694',
  './platform/assistant/brain.js?v=655',
  './platform/assistant/commands.js?v=655',
  './platform/assistant/companies.js?v=655',
  './platform/assistant/services.js?v=655',
  './platform/assistant/editor.js?v=655',
  './platform/assistant/executor.js?v=655',
  './release-notes-browser.js?v=655',
  './platform/assistant/editor.css?v=655',
  './release-notes-browser.js?v=652',
  './platform/assistant/labels.js?v=675',
  './platform/assistant/understand.js?v=655',
  './platform/assistant/company-data.js?v=653',
  './platform/assistant/control.js?v=693',
  './platform/assistant/panel.js?v=693',
  './release-notes-browser.js?v=653',
  './platform/assistant/panel.css?v=655',
  './workflow-workspace.js?v=271',
  './platform/section-assistant.js?v=803',
  './platform/section-center.js?v=803', './platform/section-center.js?v=655',
  './release-notes-browser.js?v=648',
  './release-notes-browser.js?v=644',
  './release-notes-browser.js?v=642',
  './release-notes-browser.js?v=638',
  './release-notes-browser.js?v=634',
  './platform/admin-emoji.js?v=630',
  './platform/admin-controls.js?v=651',
  './platform/app-catalog.js?v=2797543883729319',
  './platform/app-center.js?v=693',
  './home-layout.js?v=624',
  './platform/smart-home.js?v=689',
  './platform/market.js?v=642',
  './platform/company-monitor.js?v=644',
  './release-notes-browser.js?v=625',
  './platform/app-center.css?v=644',
  './wow-dialog.css?v=625',
  './chat/brand.css?v=625',
  './platform/smart-home.css?v=625',
  './platform/support-tools.css?v=625',
  './platform/company-monitor.css?v=644',
  './platform/admin-emoji.css?v=630',
  './platform/admin-controls.css?v=793', './platform/admin-controls.css?v=789', './platform/admin-controls.css?v=651',
  './platform/operations-design.css?v=775',
  './platform/market.css?v=625',
  // Admin requests these shared resources by their own versioned URLs.
  './owner-invite.js?v=288',
  './release-notes-browser.js?v=599', './install-identity.js?v=282', './install-guide.js?v=282',
  './platform/company-create-plan.js?v=638',
  './platform/company-create-plan.css?v=244',
  './platform/login-experience.css?v=700',
  './platform/enrollment.css?v=716',
  './platform/invite-links.css?v=625',
  './platform/qr-invite.js?v=438',
  './platform/analytics.js?v=775',
  './platform/server-reader.css?v=442',
  './platform/server-reader.js?v=442',
  './platform/server-guide.css?v=276',
  './platform/server-guide.js?v=651',
  './platform/server-guide-speech.js?v=276',
  './platform/pricing-cards.js?v=651',
  './platform/admin-audio.js?v=276',
  './platform/subscription-clocks.js?v=785', './platform/subscription-clocks.js?v=625',
  './platform/login-experience.js?v=768', './platform/login-experience.js?v=700',
  './platform/developer-entry.js?v=234',
  './platform/install.js?v=714',
  './company-install.js?v=282',
  './platform/support.js?v=651',
  './platform/owner-alert-device.js?v=696',
  './platform/owner-alerts.js?v=276',
  './platform/owner-alerts.css?v=276',
  './platform/announcements.js?v=638',
  './platform/server-robot.css?v=625',
  './platform/robot-briefing.js?v=625',
  './platform/briefing-audio/ar.mp3',
  './platform/briefing-audio/en.mp3',
  './platform/briefing-audio/tr.mp3',
  './platform/briefing-audio/fr.mp3',
  './platform/briefing-audio/ru.mp3',
  './platform/server-robot.js?v=775',
  './platform/admin-shell.js?v=689',
  './platform/company-inspect.js?v=276',
  './platform/company-inspect.css?v=276',
  './platform/company-brand.css?v=625',
  './platform/company-brand.js?v=266',
  './platform/preferences.js?v=793', './platform/preferences.js?v=714',
  './platform/relay.js?v=689',
  './support-settings.js?v=760',
  './platform/manifest.webmanifest',
  './platform/manifest.webmanifest?v=282',
  './platform/account-password.css?v=267',
  './platform/account-password.js?v=638',
  './platform/dashboard.js?v=792', './platform/section-assistant.js?v=655',
  './platform/dashboard.js?v=789', './platform/dashboard.js?v=775',
  './platform/home-command-center.css?v=689',
  './platform/dashboard.css?v=767',
  './touch-keyboard.js?v=754',
  './touch-keyboard.css?v=273',
  './settings-actions.css?v=1',
  './',
  './bottomnav-fit.css?v=786', './bottomnav-fit.css?v=656',
  './bottomnav-fit.js?v=811', './bottomnav-fit.js?v=786', './bottomnav-fit.js?v=740',
  './index.html',
  './accounts-policy.js?v=450',
  './accounts-data-policy.js?v=1',
  './accounts-core.js?v=282',
  './accounts-local-provider.js?v=1',
  './modules/platform/cloud/wow-cloud-config.js?v=2',
  './modules/platform/cloud/installation.js?v=1',
  './modules/platform/cloud/wow-cloud-client.js?v=600',
  './modules/platform/cloud/wow-cloud-sync.js?v=779', './modules/platform/cloud/wow-cloud-sync.js?v=765', './modules/platform/cloud/wow-cloud-sync.js?v=761', './modules/platform/cloud/wow-cloud-sync.js?v=749',
  './modules/platform/cloud/wow-cloud-settings.js?v=282',
  './modules/platform/cloud/wow-cloud-settings.css?v=1',
  './modules/platform/push/wow-push-device.js?v=691',
  './modules/platform/push/wow-push-client.js?v=776', './modules/platform/push/wow-push-client.js?v=725',
  './modules/platform/push/wow-device-feedback.js?v=756',
  './modules/platform/push/wow-push-chat.js?v=275',
  './modules/platform/push/wow-push-settings.js?v=760',
  './modules/platform/push/wow-announcements.js?v=760',
  './modules/platform/push/wow-push-settings.css?v=2',
  './modules/platform/push/wow-push-sw.js?v=691',
  './owner-invite.js?v=607',
  './company-join.js?v=607',
  './accounts-access.js?v=624',
  './accounts-settings.js?v=276',
  './accounts-access.css?v=607',
  './accounts-settings.css?v=784', './accounts-settings.css?v=774', './accounts-settings.css?v=772', './accounts-settings.css?v=771', './accounts-settings.css?v=2',

  './developer-portrait.jpg',
  './business-ui.css?v=1',
  './settings-responsive.css?v=6',
  './smart-card-settings.js?v=760',
  './smart-card-settings.css?v=1',
  './ui-turn.js?v=785', './ui-turn.js?v=470',
  './settings-navigation.js?v=442',
  './dashboard-visuals.css?v=756',
  './rate-refresh.js?v=760',
  './cashboxes.mjs?v=760',
  './section-headings.css?v=7',
  './topbar-dock.css?v=442',
  './topbar-dock.js?v=721',
  './robot-expression.js?v=1',
  './mark-voice.js?v=295',
  './assets/robot-identity/report-greeting-hassan-ar.mp3',
  './mark-voice-profile.js?v=270',
  './voice-profile-settings.js?v=754',
  './assets/mark-face.svg', './assets/cad-mark-welcome.svg', './assets/cad-mark-welcome.svg?v=337', './assets/mark-update-installing.svg', './assets/mark-update-ready.svg', './assets/mark-update-blocked.svg',
  './assets/mark-chat-doodles.svg?v=293',
  './platform/manufacturing-control.css?v=271',
  './platform/manufacturing-control.js?v=480',
  './assets/mark-help/metadata.json?v=271',
  './assets/mark-help/ar-cad.mp3',
  './workflow-core.js?v=270',
  './workflow-materials-core.js?v=270',
  './workflow-copy.js?v=754',
  './workflow-editor.js?v=760',
  './workflow-operations-ui.js?v=760',
  './workflow-workspace.js?v=764', './workflow-workspace.js?v=650',
  './mark-help-copy.js?v=760',
  './mark-help.js?v=764', './mark-help.js?v=760',
  './mark-help-entry.js?v=764', './mark-help-entry.js?v=276',
  './workflow-workspace.css?v=271',
  './cad-core.js?v=442', './cad-core.js?v=497', './cad-core.js?v=499', './cad-sofa-part-editor.mjs?v=523', './cad-parts-catalog.mjs?v=523', './cad-design-command.mjs?v=523', './modules/cad/runtime-loader.mjs?v=480', './modules/cad/quick-tools.mjs?v=403', './modules/cad/advisor.mjs?v=422', './modules/cad/render-direction.mjs?v=401',
  './cad-recipe-core.js?v=271',
  './cad-glb.mjs', './cad-glb.mjs?v=442', './cad-glb.mjs?v=499', './cad-face-sketch.mjs', './cad-face-sketch.mjs?v=350', './cad-assembly-tools.mjs?v=384', './vendor/earcut/earcut.mjs', './assets/cad-wood-table.jpg', './cad-copy.js?v=483', './cad-copy.js?v=499', './cad-copy.js?v=500', './cad-copy.js?v=501', './cad-copy.js?v=502', './cad-copy.js?v=503', './cad-copy.js?v=504', './cad-copy.js?v=505',
  './cad-curved-suite.mjs?v=482', './cad-cushion-fabric.mjs?v=474', './cad-cushion-fabric-view.mjs?v=478',
  './cad-copy.js?v=522', './cad-workspace.css?v=523', './mark-designer/web/model-explode.mjs?v=523', './mark-designer/web/studio-fullscreen.js?v=522', './mark-designer/web/showroom-geometry.mjs?v=522', './mark-designer/web/showrooms.js?v=522', './mark-designer/web/model-preview.css?v=522', './cad-arc01.mjs?v=763', './cad-arc01.mjs?v=596', './cad-arc01-project.mjs?v=522', './modules/cad/arc-throw-pillows.mjs?v=522', './mark-designer/web/model-preview.js?v=523', './mark-designer/web/model-preview-language.js?v=522', './mark-designer/web/camera-reconstruction.js?v=523', './mark-designer/web/camera-reconstruction-worker.mjs?v=522', './mark-designer/web/neural-foreground.mjs?v=522', './mark-designer/web/neural-foreground-worker.mjs?v=522', './cad-workspace.css?v=521', './cad-copy.js?v=521', './cad-arc01.mjs?v=521', './cad-arc01-project.mjs?v=521', './mark-designer/web/model-preview.css?v=521', './mark-designer/web/model-preview.js?v=521', './mark-designer/web/model-explode.mjs?v=521', './assets/cad-home/arc-details.webp', './modules/cad/arc-foam-schedule.mjs?v=521', './modules/cad/foam-picker.mjs?v=521', './mark-designer/web/preview-embed.mjs?v=521', './mark-designer/web/studio-fullscreen.js?v=521', './mark-designer/web/studio-media-actions.js?v=521', './cad-arc01.mjs?v=518', './cad-arc01-project.mjs?v=518', './cad-arc01-editor-i18n.mjs', './cad-arc01-route-i18n.mjs', './modules/cad/sofa-workshop-tools.mjs', './modules/cad/sofa-frame-tools.mjs', './modules/cad/sofa-textile-tools.mjs', './modules/cad/sofa-padding-tools.mjs', './modules/cad/sofa-shop-records.mjs', './cad-arc01.mjs?v=511', './cad-arc01-project.mjs?v=511', './cad-arc01.mjs?v=510', './cad-arc01-project.mjs?v=510', './cad-arc01.mjs?v=501', './cad-arc01.mjs?v=502', './cad-arc01.mjs?v=503', './cad-arc01.mjs?v=504', './cad-arc01.mjs?v=505', './cad-arc01.mjs?v=506', './cad-arc01.mjs?v=507', './cad-arc01.mjs?v=508', './cad-arc01.mjs?v=509', './cad-arc01-project.mjs?v=504', './cad-arc01-project.mjs?v=505', './cad-arc01-project.mjs?v=506', './cad-arc01-project.mjs?v=507', './cad-arc01-project.mjs?v=508', './cad-arc01-project.mjs?v=509', './cad-arc01-sizes.mjs?v=509', './cad-home-motion.mjs?v=438', './cad-sheet-layout.mjs', './cad-sheet-layout.mjs?v=400',
  './modules/cad/photo-parts.mjs?v=530', './modules/cad/photo-parts-worker.mjs?v=530', './modules/cad/photo-casework.mjs?v=530', './modules/cad/photo-shape-reference.mjs?v=530',
  './cad-core.js?v=546', './cad-copy.js?v=537', './cad-workspace.css?v=550', './cad-seating-preview.mjs?v=524', './cad-assembly-video.mjs?v=596', './cad-turntable.mjs?v=524', './cad-assembly-tools.mjs?v=524', './cad-glb.mjs?v=524', './cad-assembly-glb.mjs?v=524', './cad-sheet-layout.mjs?v=524', './cad-sofa-piece-workshop.mjs?v=525', './cad-sofa-piece-joints.mjs?v=525', './cad-sofa-joint-fit.mjs?v=524', './cad-joint-adhesive.mjs?v=524', './cad-export-language.mjs?v=524', './cad-sofa-production-guide.mjs?v=524', './cad-sofa-production-pdf.mjs?v=524', './cad-assembly-voice.mjs?v=524', './mark-designer/web/room-ar.js?v=524', './mark-designer/web/step-browser.js?v=524', './release-notes-browser.js?v=550', './app-updates.js?v=550', './assets/country-flags/sy.svg', './assets/country-flags/gb.svg', './assets/country-flags/tr.svg', './assets/country-flags/fr.svg', './assets/country-flags/ru.svg', './cad-model-studio.mjs?v=524', './cad-arc01.mjs?v=524', './cad-arc01-project.mjs?v=763', './cad-arc01-project.mjs?v=524', './cad-arc01-editor-i18n.mjs?v=524', './modules/cad/arc-fabric-assignments.mjs?v=524', './mark-designer/web/model-preview.js?v=524', './mark-designer/web/model-colors.mjs?v=524', './mark-designer/web/model-fabrics.mjs?v=524', './mark-designer/web/fabric-catalog.mjs?v=524', './mark-designer/web/fabric-regions.mjs?v=524', './mark-designer/web/fabric-glb.mjs?v=524', './mark-designer/web/fabric-suppliers.mjs?v=524', './mark-designer/web/fabric-library.css?v=524', './assets/cad-home/arc-sofa.webp', './assets/cad-home/madar-sofa.webp', './mark-designer/web/model-colors.mjs?v=523', './assets/cad-home/sofa.webp', './assets/cad-home/bedroom.webp', './assets/cad-home/wardrobe-showroom.webp', './assets/cad-home/wardrobe-room.webp', './assets/cad-home/chairs.webp',
  './cad-sheet-layout.mjs?v=537', './cad-seating-preview.mjs?v=536', './modules/cad/bedroom-wardrobe.mjs?v=547', './modules/cad/bedroom-design-file.mjs?v=547', './modules/cad/bedroom-drill-pack.mjs?v=537', './modules/cad/bedroom-viewport.mjs?v=546', './modules/cad/bedroom-palettes.mjs?v=550', './modules/cad/bedroom-hardware.mjs?v=546',
  './modules/cad/bedroom-models.mjs?v=538', './modules/cad/bedroom-realistic.mjs?v=550', './assets/cad-materials/wardrobe/american-walnut-normal.jpg', './assets/cad-materials/wardrobe/american-walnut-orm.jpg', './assets/cad-materials/wardrobe/american-walnut.jpg', './assets/cad-materials/wardrobe/oak-normal.jpg', './assets/cad-materials/wardrobe/oak-orm.jpg', './assets/cad-materials/wardrobe/oak.jpg', './assets/cad-materials/wardrobe/plywood-normal.jpg', './assets/cad-materials/wardrobe/plywood-orm.jpg', './assets/cad-materials/wardrobe/plywood.jpg', './assets/cad-materials/wardrobe/turkish-walnut-normal.jpg', './assets/cad-materials/wardrobe/turkish-walnut-orm.jpg', './assets/cad-materials/wardrobe/turkish-walnut.jpg',
  './modules/cad/bedroom-wardrobe.mjs?v=547', './modules/cad/bedroom-design-file.mjs?v=547', './modules/cad/bedroom-workshop.mjs?v=547', './vendor/fflate/0.8.4/browser.mjs',
  './assets/cad-home/coffee-table.webp', './assets/cad-home/dresser.webp', './assets/cad-home/tv-stand.webp', './assets/cad-home/tv-200.markcad.json?v=531', './assets/cad-home/workspace-geometry.svg?v=453',
  './cad-cloud.js?v=272',
  './cad-entry.js?v=709', './cad-entry.js?v=522',
  './mark-designer-entry.js?v=709', './modules/cad/smart-studio-entry.js?v=709',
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
  './robot-face.js?v=754',
  './robot-face.css?v=10',
  './dialog-surfaces.css?v=774', './dialog-surfaces.css?v=751',
  './label-business-icons.js?v=269',
  './label-translation-core.js?v=269',
  './label-translation-ui.js?v=269',
  './label-translation-ui.css?v=269',
  './product-categories.js?v=751',
  './product-categories.css?v=1',
  './branding-settings.js?v=282',
  './branding-settings.css?v=1',
  './company-identity.js?v=771', './company-identity.js?v=282',
  './company-identity.css?v=5',
  './color-picker.js?v=2',
  './color-picker.css?v=1',
  './cart-page.js?v=793', './cart-page.js?v=760',
  './cart-page.css?v=793', './cart-page.css?v=1',
  './currency-bank-catalog.js?v=1',
  './currency-sources.js?v=3',
  './currency-sources.css?v=3',
  './business-overview.js?v=778', './business-overview.js?v=760',
  './business-overview.css?v=3',
  './vendor/adhan/adhan.umd.min.js?v=1',
  './vendor/tz-lookup/tz.js?v=1',
  './country-picker.css?v=771', './country-picker.css?v=659', './modules/cad/floating-picker.web.mjs?v=529', './country-picker.js?v=781', './country-picker.js?v=771', './country-picker.js?v=682',
  './location-data.js?v=772', './location-data.js?v=771', './turkey-cities.js?v=782', './turkey-cities.js?v=772', './turkey-cities.js?v=771', './turkey-address.css?v=771', './turkey-address.js?v=785', './turkey-address.js?v=782', './turkey-address.js?v=772', './turkey-address.js?v=771', './turkey-location-picker.js?v=785', './turkey-location-picker.js?v=772', './turkey-location-picker.js?v=771', './walk-in.css?v=772', './walk-in.css?v=771', './walk-in.js?v=782', './walk-in.js?v=781', './walk-in.js?v=772', './walk-in.js?v=771',
  './prayer-card.css?v=771', './prayer-card.css?v=490',
  './prayer-card.js?v=773', './prayer-card.js?v=771', './prayer-card.js?v=760',
  './turkey-calendar.js?v=768', './turkey-calendar.js?v=760',
  './turkey-calendar.css?v=768', './turkey-calendar.css?v=446',
  './platform/hosting-billing.js?v=673',
  './platform/hosting-billing.css?v=625',
  './shell-fullscreen.css?v=512', './shell-fullscreen.js?v=702', './greeting-carousel.js?v=626',
  './currency-calculator.css?v=656',
  './currency-calculator.js?v=760',
  './ui-i18n.js?v=773', './ui-i18n.js?v=760',
  './modern-ui.css?v=47',
  './ui-identity.css?v=750',
  './vendor/motion-15.0.2/dom-mini.js', './ui-navigation-motion.js?v=601',
  './ui-logo.js?v=4',
  './ui-settings.js?v=2',
  './vendor/civil-date-3.12.4.js', './modules/business-apps/date-chooser.js?v=774', './modules/business-apps/date-chooser.js?v=773', './modules/business-apps/date-chooser.css?v=774', './modules/business-apps/date-chooser.css?v=773',
  './smart-select.js?v=774', './smart-select.js?v=773', './smart-select.css?v=774', './smart-select.css?v=773',
  './ui-icons.js?v=773', './ui-icons.js?v=771', './ui-icons.js?v=731',
  './vendor/zxing-browser.min.js?v=26',
  './google-drive-config.js',
  './manifest.json',
  './manifest.json?v=6',
  './manifest.json?v=276',
  './install-identity.js?v=600',
  './chat/app.js?v=810', './chat/scroll-progress.js?v=609',
  './chat/index.html', './chat/brand.js?v=793', './chat/brand.js?v=786', './chat/brand.js?v=764', './chat/brand.js?v=754', './chat/brand.css?v=624',
  './chat/fonts/alexandria.woff2', './chat/fonts/manrope.woff2',
  './chat/manifest.webmanifest?v=624',
  './chat/icon-180.png?v=624',
  './chat/wow-faces.svg?v=610', './chat/icon-192.png?v=624',
  './chat/icon-512.png?v=624',
  './device-dialog.js?v=268',
  './install-guide.js?v=630',
  './install-guide.css?v=268',
  './app-permissions.js?v=723',
  './modules/platform/permission-welcome.js?v=703',
  './assets/wow-reward-50.jpg',
  './assets/wow-reward-100.jpg',
  './assets/wow-reward-ivory.webp',
  './app-permissions.css?v=703',
  './location-share.js?v=760',
  './location-share.css?v=391',
  './app-identity.js?v=600',
  './app-identity.css?v=2',
  './settings-unified.css?v=3',
  './vendor/animista/slide-bottom.css?v=487', './ui-animated-emoji.js?v=438',
  './annual-sales.js?v=760',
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
  './speech-controls.js?v=754',
  './speech-controls.css?v=3',
  './program-speech.css?v=5',
  './nabra-report-worker.js?v=3',
  './nabra-phonemizer.js?v=1',
  './robot-settings.js?v=760',
  './robot-settings.css?v=5',
  './robot-report.js?v=798', './robot-report.js?v=793', './robot-report.js?v=760',
  './robot-report.css?v=453',
  './developer-profile.js?v=487', './developer-profile.js?v=764', './developer-profile.js?v=754',
  './developer-profile.css?v=595', './developer-profile.css?v=656',
  './app-updates.js?v=523', './release-notes-browser.js?v=523', './release-notes-browser.js?v=495',
  './app-updates.css?v=603',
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
  './assets/wow-order-ivory.jpg',
  './assets/wow-mail-avatar.jpg',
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
  './account-statement-core.js?v=762', './account-statement-core.js?v=760',
  './account-statement.js?v=773', './account-statement.js?v=772', './account-statement.js?v=771', './account-statement.js?v=764', './account-statement.js?v=762', './account-statement.js?v=760',
  './statement-delivery.js?v=760',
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
  './account-statement.css?v=773', './account-statement.css?v=772', './account-statement.css?v=764', './account-statement.css?v=747',
  'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
  'https://h.top4top.io/p_3861refg81.png'
];
// Only the exact immutable code URLs belonging to this installed release use
// this fast path. HTML/configuration and authenticated requests stay fresh.
const VERSIONED_SHELL_URLS = new Set(urlsToCache.filter(value =>
  value.startsWith('./') && /[?&]v=/.test(value) && /\.(?:m?js|css)(?:\?|$)/.test(value) &&
  !/config[^/]*\.(?:m?js)(?:\?|$)/.test(value)
).map(value => new URL(value, self.location.href).href));
VERSIONED_SHELL_URLS.add(new URL('./vendor/motion-15.0.2/dom-mini.js',self.location.href).href);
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
  if(url.origin===self.location.origin&&url.pathname.startsWith('/wow/team/'))return;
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
    const businessEntry=/^\/(showroom|accounting)(?:\/index\.html|\/)?$/.test(url.pathname);
    if((mainEntry||businessEntry||url.pathname===chatPath||url.pathname===chatPath+'index.html')&&
        request.cache!=='no-store'&&!request.headers?.has?.('authorization')&&!request.headers?.has?.('apikey')){
      const shell=new URL('./index.html',self.location.href).href;
      // The installed generation owns this shell and its matching scripts.
      event.waitUntil?.(self.registration?.update?.().catch(()=>{}));
      event.respondWith(caches.match(shell,{cacheName:CACHE_NAME}).catch(()=>null).then(saved=>{
        if(saved?.ok)return saved;
        // Only the completed release install owns shared shell cache writes.
        // An evicted shell can fall back to the network without retaining a
        // response that might be private or belong to a newer generation.
        return fetch(shell,{cache:'no-cache',credentials:'same-origin'});
      }).catch(()=>Response.error()));return;
    }
  }
  // First start can race activation after the launcher has already loaded.
  if (request.method==='GET' && url.href===new URL('./index.html',self.location.href).href &&
      request.headers?.get?.('X-WOW-Business-Shell')==='1' && request.cache!=='no-store' &&
      !['authorization','apikey','range'].some(name=>request.headers.has(name))) {
    event.respondWith(caches.match(url.href,{cacheName:CACHE_NAME})
      .then(saved=>saved?.ok?saved:fetch(request),()=>fetch(request)));
    return;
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
  // The protected player caches authenticated ciphertext only after a deliberate tap.
  if (sameOrigin && url.pathname.startsWith('/chat/rewards-guide/')) {
    event.respondWith(request.mode === 'navigate' || !url.pathname.match(/^\/chat\/rewards-guide\/(?:728|732)\/(?:owner|employee)-(?:ar|en|tr|fr|ru)\.bin$/) || url.search
      ? Promise.resolve(new Response(null,{status:404})) : fetch(request));
    return;
  }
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
  // Public install pages must never open the signed-in workspace offline.
  // Keep just the canonical public HTML. Never cache queries, feeds or packages.
  if (sameOrigin && /^\/business-updates\/(accounting|showroom)\.json$/.test(url.pathname)) {
    event.respondWith(fetch(request,{cache:'no-store'}));return;
  }
  if (sameOrigin && request.mode==='navigate' && /^\/(wow|business-updates)(?:\/index\.html|\/)?$/.test(url.pathname)) {
    const key=new URL('/'+url.pathname.split('/')[1]+'/',url.origin).href;
    event.respondWith((async()=>{
      let response;
      try { response=await fetch(request,{cache:'no-cache'}); } catch {}
      if (response?.ok) {
        if (url.href===key && !response.redirected && response.status===200 &&
            /^text\/html\b/i.test(response.headers.get('content-type')||'') &&
            !/(?:no-store|private)/i.test(response.headers.get('cache-control')||'')) {
          try { await (await caches.open(CACHE_NAME)).put(key,response.clone()); } catch {}
        }
        return response;
      }
      if (response && response.status<500) return response;
      return (await caches.match(key,{cacheName:CACHE_NAME}))||response||Response.error();
    })());return;
  }
  // Never cache APKs or substitute the app shell for an offline download.
  if (sameOrigin && url.pathname.startsWith('/business-updates/releases/')) { event.respondWith(fetch(request)); return; }
  if (sameOrigin && /^\/(?:wow-chat-updates|wow-management-updates|android-updates)\/(?:releases\/|current\.json$)/.test(url.pathname)) {
    event.respondWith(fetch(request, {cache: 'no-store'}));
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

  const publicCityFile=/^\/data\/(?:cities\/[A-Z]{2}|walk-in-cities)\.json$/.test(url.pathname)&&['?v=771','?v=772'].includes(url.search);
  if (sameOrigin && request.mode !== 'navigate' && request.cache !== 'no-store' &&
      !request.headers?.has?.('range') && (publicCityFile || VERSIONED_SHELL_URLS.has(url.href) || SHELL_BRAND_URLS.has(url.href))) {
    event.respondWith(caches.match(request,{cacheName:CACHE_NAME}).then(async cached => {
      if (cached?.ok) return cached;
      const response = await fetch(request, {cache:'no-cache'});
      if (response?.ok && (!publicCityFile||/^application\/json\b/i.test(response.headers?.get?.('content-type')||'')) && !/(?:^|,)\s*(?:no-store|private)(?:\s|,|=|$)/i.test(response.headers?.get?.('cache-control') || '')) {
        try { await (await caches.open(CACHE_NAME)).put(request, response.clone()); } catch (_) {}
      }
      return response;
    }, () => fetch(request,{cache:'no-cache'})));
    return;
  }

  event.respondWith(
    fetch(request, sameOrigin && (request.mode === 'navigate' || /\.(?:m?js|css)$/.test(url.pathname)) ? {cache:'no-cache'} : {})
      .then(async response => {
        // Only the installed generation's public bootstrap config can cover
        // a transient failure. Never fall back for auth errors or API traffic.
        if (sameOrigin && url.href === new URL('./modules/platform/cloud/wow-cloud-config.js?v=2',self.location.href).href &&
            request.mode !== 'navigate' && !request.headers?.has?.('range') &&
            [408,429,500,502,503,504].includes(response?.status)) {
          const local=await caches.match(request,{cacheName:CACHE_NAME}).catch(()=>null);
          if(local?.ok)return local;
        }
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
