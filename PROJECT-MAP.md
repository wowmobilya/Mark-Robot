# دليل مشروع مارك روبوت

افتح هذا المجلد كاملاً في محرر الكود. الجدول يوصلك إلى مصدر كل قسم.

| القسم | مكان التعديل |
|---|---|
| مصمّم خزائن غرف النوم | [واجهة التحكم](modules/cad/bedroom-studio.mjs) · [مساعد التوزيع والإضاءة](modules/cad/bedroom-layout-assist.mjs) · [ترتيب تركيب الخزانة](modules/cad/bedroom-assembly-order.mjs) · [وصلات وخريطة تجميع](modules/cad/bedroom-joinery.mjs) · [دليل سماكات الألواح](modules/cad/bedroom-stock-guide.mjs) · [حركة المعرض والمحرّر](modules/cad/bedroom-motion.mjs) · [معرض الموديلات وأكوادها](modules/cad/bedroom-showroom.mjs) · [توليد صور المعرض في الاستوديو](scripts/render-wardrobe-gallery.cjs) · [إضاءة الاستوديو والتصيير](scripts/render-wardrobe-studio.py) · [صور الويب الخفيفة والعالية الدقة](scripts/pack-wardrobe-gallery.py) · [تقسيمات الخانات](modules/cad/bedroom-module-library.mjs) · [مواضع إنارة الخانات والرفوف](modules/cad/bedroom-wardrobe.mjs) · [أشكال الخزائن](modules/cad/bedroom-shape-starts.mjs) · [تنسيق الألوان](modules/cad/bedroom-palettes.mjs) · [قياس الفتحات](modules/cad/bedroom-viewport.mjs) · [المعاينة الواقعية](modules/cad/bedroom-realistic.mjs) · [غرفة المعاينة](modules/cad/bedroom-room.mjs) · [كاميرا الجولة](modules/cad/bedroom-walk.mjs) · [صورة الاستوديو](modules/cad/bedroom-photo.mjs) · [إعادة توليد صور بطاقات الخزانة](scripts/render-wardrobe-cards.cjs) · [تجميع خزانة الزاوية](modules/cad/bedroom-corner.mjs) · [مصادر خامات الخشب](assets/cad-materials/wardrobe/SOURCES.md) · [هندسة القطع](modules/cad/bedroom-wardrobe.mjs) · [حفظ التصميم](modules/cad/bedroom-design-file.mjs) · [بيانات القص والتجميع](modules/cad/bedroom-shop-plan.mjs) · [بطاقات القطع](modules/cad/bedroom-cut-cards.mjs) · [حزمة الورشة](modules/cad/bedroom-workshop.mjs) · [تقرير السعة وPDF](modules/cad/bedroom-capacity-report.mjs) · [هندسة تعبئة الخزانة](modules/cad/bedroom-contents.mjs) · [رسومات بطاقات الاختيار](modules/cad/bedroom-card-art.mjs) · [توليد صور الأغراض](scripts/render-wardrobe-contents.cjs) · [قناة الظهر الداخلية والفرزة المفتوحة](modules/cad/bedroom-rebate.mjs) · [خلوص المفصلة والإنارة](modules/cad/bedroom-hinge-clearance.mjs) · [المفصلات والعُدّة](modules/cad/bedroom-hardware.mjs) · [سكك SAMET وأكواد ستاروود](modules/cad/bedroom-runner-catalog.mjs) · [رافعة ملابس STARAX](modules/cad/bedroom-starax-lift.mjs) · [قواعد قضيب التعليق MESAN وHäfele](modules/cad/bedroom-rail-socket.mjs) · [حاملات الرف المتحرّك](modules/cad/bedroom-shelf-pin.mjs) · [تقريب عُدّة التجميع](modules/cad/bedroom-fitting-inspection.mjs) · [بروفيلات الإنارة](modules/cad/bedroom-led-profiles.mjs) · [ملفات وجهي اللوح](modules/cad/bedroom-drill-pack.mjs) |
| واجهة التطبيق الرئيسية | [صفحة البداية](index.html) |
| رموز الأقسام وأدوات الواجهة | [كتالوج رموز مارك](mark-section-icons.js) · [الحجم واللون وحركة الواجهة](ui-identity.css) · [ربط القائمة والبحث والعناوين](ui-navigation.js) |
| تطبيق أندرويد الأساسي | [مشروع أندرويد](android/) · [المصدر والموارد](android/app/src/main/) |
| واجهة إدارة الشركات على الويب | [منصة الإدارة](platform/) |
| مارك كاد والرسم ثنائي الأبعاد | [مساحة الرسم وأدوات التحرير](cad-workspace.js) · [محرك الأجزاء](cad-core.js) · [كتالوج قطع الرسم](cad-parts-catalog.mjs) · [أدوات الرسم السريع](modules/cad/quick-tools.mjs) · [مساعدة التصميم والمراجع](modules/cad/advisor.mjs) · [عرض الطقم في الغرفة](cad-room-ar.mjs) · [تصدير الطبقات ثلاثية الأبعاد](cad-glb.mjs) · [اختبارات أدوات الرسم](tests/cad-workspace.browser.cjs) |
| الغرف المفروشة ومعاينة القطعة | [العارض الموحّد](mark-designer/web/model-preview.html) · [هندسة الغرف الست والاستوديو الفارغ](mark-designer/web/showroom-geometry.mjs) · [نقل مجسّم المشروع](cad-model-studio.mjs) |
| تصنيع موديل ARC 01 | [مدخل ARC 01 من محرر الكنب](cad-workspace.js) · [عارض مراحل التصنيع](cad-arc01.mjs) · [محرّر قطع المراحل](cad-arc01-project.mjs) · [مولّد STEP وDXF وفحوص التركيب](tools/Build-MarkArc01Production.py) · [معاينة ملفات STEP المفحوصة](tools/Build-MarkArc01ProductionPreview.py) |
| تعديل قطع الكنب ووثائق التصنيع | [تعديل الشكل والثقوب باللمس](cad-sofa-piece-workshop.mjs) · [فحص الوصلات](cad-sofa-joint-fit.mjs) · [بيانات الغراء](cad-joint-adhesive.mjs) · [مراحل التجميع](cad-sofa-production-guide.mjs) · [الكتالوج وتقرير الخامات](cad-sofa-production-pdf.mjs) · [فيديو الطقم](cad-assembly-video.mjs) |
| أقمشة موديل wow sofa | [مكتبة الخامات ومصادرها](mark-designer/web/fabric-library/README.md) · [مناطق التنجيد](mark-designer/web/fabric-regions.mjs) · [حفظ توزيع الأقمشة في المشروع](modules/cad/arc-fabric-assignments.mjs) |
| رندر موديلات مارك كاد | [الصورة من المجسّم](cad-catalog-image.mjs) · [اقتراح زاوية التصوير](modules/cad/render-direction.mjs) |
| دليل اختصارات كاد | [مكوّن React Native](modules/cad/react-native/shortcut-guide.jsx) · [بناء نسخة الويب](modules/cad/react-native/build.mjs) · تُحمّل نسخة الويب عند فتح دليل الاختصارات. |
| مارك ديزاينر | [واجهة التصميم](mark-designer/web/) · [محرك النمذجة](mark-designer/engine/) |
| الملفات والتنزيل والمشاركة | [قسم الملفات](modules/files/) |
| نافذة الملفات والموقع | [واجهة الويب وربط أندرويد](modules/files/device-tools.js) · [تنسيق الواجهة](modules/files/device-tools.css) · [شاشة الأذونات](app-permissions.js) |
| ملفات كل موديل ومرفقات بطاقة المنتج | [حفظ المرفقات وفتحها](modules/files/model-attachments.js) · [بطاقة المنتج](index.html) · [اختبار مرفقات الموديل](tests/model-attachments.browser.cjs) |
| شاشة Flutter للملفات والموقع | [مصدر Dart](flutter/device_tools/lib/) · [تعريف البناء](flutter/device_tools/pubspec.yaml) · [اختبارات الشاشة](flutter/device_tools/test/) |
| استوديو مارك للأثاث والمهام الذكية | [تطبيق Flutter](flutter/smart_studio/) · [مدخل مارك](modules/cad/smart-studio-entry.js) · [SQL](supabase/modules/smart-tasks.sql) · [عامل التنفيذ](supabase/functions/smart-task-worker/) |
| ماسح الأثاث ثلاثي الأبعاد | [الالتقاط](flutter/smart_studio/lib/screens/furniture_capture.dart) · [المعالجة في الاستوديو](flutter/smart_studio/lib/services/furniture_scanner_service.dart) · [SQL](supabase/modules/furniture-scanner.sql) · [العامل ومزوّد GPU](supabase/functions/universal-3d-scanner/) |
| موديلات ديزاينر من صورة | [تحليل الصورة في الورشة](mark-designer/photo_vision.py) · [توليد البدائل وتعديلها](mark-designer/web/variants.js) · [اختبار مسار الصورة](tests/designer-photo-variants.browser.cjs) |
| عرض موديلات الأثاث بالواقع المعزز | [هندسة العرض والتفاعل](mark-designer/web/room-ar.js) · [عارض الغرفة](mark-designer/web/room-ar.html) · [معاينة ملفات GLB ومرفقات الشات](mark-designer/web/model-preview.html) · [دليل الكنب وأدوات الورشة](mark-designer/web/seating-library.html) · [ربط مارك ديزاينر بالتطبيق](mark-designer-entry.js) |
| صور القطعة والتصيير | [مراجعة الزوايا والعزل](mark-designer/web/camera-reconstruction.html) · [إعداد TripoSR المحلي](mark-designer/prepare_photo_shape.py) · [رندر GLB في الورشة](mark-designer/glb_catalog.py) · [مشهد الكتان النهاري](mark-designer/engine/build_linen_example.py) |
| المحادثات والمكالمات | [المحادثات](modules/chat/) · [منتقي الإيموجي](modules/chat/emoji-picker.js) · [متابعة التسليم](modules/chat/delivery.js) · [مركز متابعة العمل](modules/chat/work-center.js) · [عمليات الشركة](modules/chat/company-operations-view.js) · [مساعد الحياة اليومية](modules/chat/cloud-bot-view.js) · [تشغيل صوت مارك](docs/assistant.md) · [الاتصالات](modules/communications/) |
| المهام اليومية | [الواجهة](daily-tasks.js) · [الفرز والفلاتر والتعديل الجماعي](daily-tasks-core.js) · [التذكيرات](daily-task-reminders.js) |
| محتويات المحادثة | [بحث الرسائل وتصفيتها](modules/chat/thread-reader.js) · [اختبار المحادثة](tests/chat-thread-reader.browser.cjs) |
| الفواتير | [أدوات معاينة الصفحات](invoice-preview.js) · [اختبار المعاينة](tests/invoice-dialog-polish.browser.cjs) |
| البحث الشامل | [الترتيب والفلاتر والبحث المحفوظ](global-search.js) · [اختبار مسار البحث](tests/global-search.browser.cjs) |
| الحسابات والمالية | [المالية](modules/finance/) · [دخول العملاء](modules/customer-auth/) |
| معرض المنتجات | [المعرض](modules/gallery/) |
| الخادم وقاعدة البيانات | [Supabase](supabase/) · [الدوال](supabase/functions/) |
| اختبارات المشروع | [الاختبارات](tests/) |
| أدوات البناء والتحقق | [الأدوات](tools/) · [السكربتات](scripts/) |
| تحديثات الهاتف الجاهزة | [الأساسي](android-updates/) · [الإدارة](android-admin-updates/) |
| تعليمات الصيانة الثابتة | [تعليمات المشروع](AGENTS.md) |

**عند تسليم تعديل** شغّل [مزامنة المشاريع](tools/Sync-MarkProjects.ps1) باستخدام PowerShell 7، ثم راجع نتيجة النسخ. مصدر تطبيق الإدارة الأصلي في `D:\Mark-Robot-Admin`، والنسخة الاحتياطية في `D:\Mark-Robot-Backup`.

يراقب [مراقب الحفظ المحلي](tools/Watch-MarkProjects.ps1) ملفات المصدر في المشروعين أثناء تسجيل الدخول إلى ويندوز. يجمع التعديلات المتقاربة ثم يحدّث النسخة الاحتياطية. آخر مزامنة ناجحة مسجلة في `D:\Mark-Robot-Backup\project-sync.json`.

**بناء Flutter** افتح [مشروع أدوات الجهاز](flutter/device_tools/pubspec.yaml). مجلد [واجهة Flutter الجاهزة](device-tools-flutter/) هو ناتج البناء. يتحقق [فحص Flutter](.github/workflows/flutter-device-tools.yml) من السورس والاختبارات ويبني حزمة بموارد عرض محلية.
