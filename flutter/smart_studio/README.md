# استوديو مارك

قسم Flutter ضمن مشروع مارك روبوت لعرض موديلات الأثاث وتقديم طلبات التصميم الذكي. يستخدم Flutter 3.50.1 وDart 3.14.0، مع نفس ألوان مارك وعرض RTL.

## التشغيل المحلي

من هذا المجلد بعد ربط Flutter وChrome:

```powershell
flutter pub get
flutter analyze
flutter test
flutter run -d chrome
```

تعمل معاينة الدرسوار التجريبي من الحزمة قبل تسجيل الدخول. لتشغيل المهام عبر إعداد السيرفر، مرّر مفتاح المشروع العام أثناء البناء أو التشغيل باستخدام `--dart-define=MARK_SUPABASE_PUBLISHABLE_KEY=...`. يستخدم تسجيل الدخول حساب مارك الحالي عبر `wow-cloud`، ويحفظ إثبات الجهاز فقط. تختلف قدرة الواقع المعزز حسب المتصفح والجهاز. يستخدم التطبيق عارض مارك في المتصفح كمسار احتياط للهاتف.

لبناء أندرويد استخدم `flutter build apk`. يحتاج Windows إلى Visual Studio وWebView2، ويحتاج iOS وmacOS إلى Xcode على macOS. يستخدم عارض Windows وmacOS مكوّن Google Model Viewer داخل WebView النظام، وتستخدم نسخ Android وiOS والويب `model_viewer_plus`. يضم المشروع نفس موديل مارك كاد الجوزي في `assets/console.glb` و`assets/console.usdz`. أعِد توليدهما عند تغيير الهندسة باستخدام `node tool/build_demo.mjs`.

## إعداد السيرفر

المشروع المقصود `sldthbnigivpsqixccah` ويشترط مخطط Mark Robot الحالي وحسابًا فعّالًا يملك صلاحية التصميم والمساعد. طبّق [SQL المهام](../../supabase/modules/smart-tasks.sql) على بيئة اختبار مماثلة قبل تفعيلها. ينشئ SQL الجدول والسياسات والحاوية الخاصة والمنشور ويضبط Webhook مجدولًا باستخدام Vault. ثبّت دالة [smart-task-worker](../../supabase/functions/smart-task-worker/index.ts) باستخدام إعدادها في `supabase/config.toml`.

ضع `HF_TOKEN` و`SMART_WORKER_SECRET` في أسرار Edge. ضع نفس سر العامل في Vault باسم `smart_tasks_worker_secret`، وعنوان الدالة المثبتة باسم `smart_tasks_worker_url`. الحد الأدنى لمسار الاختبار هو مستخدمان من مساحتي عمل مختلفتين، ومهمتا صورة ونص، ثم التأكد من عدم تمكن الحساب الآخر من قراءة سجل المهمة أو رابط الصورة. نافذة Realtime تُجدّد قائمة المهام بصلاحية الجلسة، مع استعلام دوري عند تعطل اتصال Socket.

ينتج طلب الصورة تصورًا من وصف نصي عبر FLUX. ينتج طلب الديكور اقتراحًا نصيًا. تعتمد التكلفة والتوافر على مزوّد Hugging Face. استخدام صورة الغرفة مع ControlNet يحتاج مزوّدًا يدعم هذا المسار.

## التقاط قطعة أثاث وتحويلها إلى GLB

تفتح بطاقة الالتقاط معاينة الكاميرا مع دليل لزاوية ٤٥°، أو تختار صورة JPEG أو PNG أو WebP حتى ٨ ميبيبايت. يدعم عارض الملفات سحب الصور على الكمبيوتر والويب. يتوقف وصول الكاميرا عند إغلاق المعاينة أو انتقال التطبيق إلى الخلفية. ترفع الخدمة الصورة إلى حاوية خاصة وتعرض مباشرةً حالة التحويل من `furniture_products`. عندما يكون قسم الالتقاط مفتوحًا في المقدمة، ينتقل إلى المجسم تلقائيًا عند اكتمال المهمة.

احتجنا إلى `camera` للمعاينة داخل Flutter و`camera_desktop` لتسجيل الكاميرا على Windows وmacOS، بجانب `image_picker` و`file_picker` و`desktop_drop`. يحتاج الويب إلى HTTPS أو `localhost` وإذن كاميرا من المستخدم. صُمّمت كاميرا التطبيق لالتقاط الصور فقط. عارض GLB يعطي مقاسات تقريبية، وتختلف إتاحة وضع الغرفة وQuick Look بحسب الجهاز.

طبّق [مخطط ماسح الأثاث](../../supabase/modules/furniture-scanner.sql) بعد `smart-tasks.sql`. راجع [نشر العامل وتهيئة مساحة GPU الخاصة](../../supabase/functions/universal-3d-scanner/README.md) قبل تمكينه. لمفاتيح ومسارات البناء على ويندوز، اختصر مجلدي SDK والمشروع إلى مسارات فعلية بأحرف لاتينية إذا ظهر خطأ `JdkImageTransform` من أدوات Android.

## عرض الاستوديو داخل مارك روبوت

بعد اختبار السيرفر، ابنِ الويب بالأمر التالي وانشر **محتويات** المخرجات في `/smart-studio-flutter/` على نطاق التطبيق نفسه. اجعل `smartStudioEnabled: true` في إعداد مارك العام بعد اكتمال نشر الحزمة والسيرفر.

```powershell
flutter build web --release --no-web-resources-cdn --base-href /smart-studio-flutter/
```

يظهر القسم في قائمة التصميم والإنتاج. يمنح المضيف المضمّن رمز وصول قصير الأجل بعد التحقق من أصل الإطار وصلاحية الحساب. لا تخزّن مفتاح service role أو سر Webhook في Flutter أو ملفات الويب.

## المصادر

- [Flutter](https://github.com/flutter/flutter) و[حزم الحركة الرسمية](https://github.com/flutter/packages/tree/main/packages/animations)
- [Supabase Flutter](https://github.com/supabase/supabase-flutter) و[Database Webhooks](https://supabase.com/docs/guides/database/webhooks)
- [Google Model Viewer](https://github.com/google/model-viewer) و[دعم المنصات في model_viewer_plus](https://pub.dev/packages/model_viewer_plus)
- [Hugging Face Inference Providers](https://huggingface.co/docs/inference-providers/) و[الأرصدة](https://huggingface.co/docs/inference-providers/pricing)
