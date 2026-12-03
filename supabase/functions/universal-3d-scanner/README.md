# ماسح الأثاث ثلاثي الأبعاد

يحوّل صورة JPEG أو PNG أو WebP إلى مجسّم GLB داخل استوديو مارك. يقبل الملف حتى 8 ميبيبايت وبحد أقصى 4096 بكسل لكل ضلع. لا يعطي النموذج الناتج قياسات تصنيع من صورة واحدة.

## Supabase

1. طبّق `supabase/wow-schema.sql` ثم `supabase/modules/smart-tasks.sql` ثم `supabase/modules/furniture-scanner.sql` على بيئة اختبار مماثلة لمشروع `sldthbnigivpsqixccah`.
2. انشر `universal-3d-scanner` من `supabase/config.toml`. ضَع `FURNITURE_SCANNER_WORKER_SECRET` في أسرار Edge، والقيمة نفسها في Vault باسم `furniture_scanner_worker_secret`. يشغّل طلب قاعدة البيانات العامل فور إدراج المهمة، وتتابعها Cron عند التأخير أو انقطاع الاستدعاء.
3. حدّد `FURNITURE_HF_SPACE_URL` بعنوان HTTPS لمساحة GPU **خاصة** على `hf.space` و`FURNITURE_HF_TOKEN` برمز قراءة محدود لهذه المساحة. استخدم `FURNITURE_PROVIDER_SECRET` إذا نشرت موائم TRELLIS أدناه وضعه أيضًا في أسرار المساحة. لا تضع أيًا من هذه الأسرار في Flutter.
4. حاويتا `raw-captures` و`furniture-models` خاصتان. احجز بـ `reserve_furniture_scan`، ارفع إلى `capture_path` بدون `upsert`، وأرسل عبر `submit_furniture_scan`. يستمع Flutter إلى `furniture_products` ويطلب رابطًا موقّعًا قصير العمر لـ `model_path` بعد الاكتمال. يبقى مفتاح النتيجة في الجدول. ينظّف العامل الصورة بعد النجاح أو الفشل المؤكد متى استطاع الوصول إلى Storage. ضع سياسة احتفاظ تشغيلية للصور المتروكة وملفات محاولات الرفع التي انقطع الاتصال أثناء تثبيتها.
5. تنتقل صورة الأثاث فقط إلى مزوّد التحويل. لا تختبر بخادم عام أو صور عملاء. اعرض للمستخدم جهة المعالجة قبل الإرسال. يحتاج نموذج GPU المخصص إلى موارد ووقت تشغيل. لا توجد حصة مجانية مضمونة لمعالجة الطلبات.

## مزوّد Hunyuan3D-2.1

يدعم العامل مباشرة واجهة Tencent الرسمية `POST /send` ثم `GET /status/{uid}` على نسخة منشورة في Docker Space خاصة. جهّز GPU حسب تعليمات المزوّد وشغّل `api_server.py --host 0.0.0.0 --port 7860 --limit-model-concurrency 1` من الإصدار المثبّت. اضبط مسار `--cache-path` على وحدة تخزين خاصة مستمرة. امسح ملفات المدخلات والمخرجات في المزود حسب سياسة الاحتفاظ بالحساب.

إصدار المرجع `82920d643c0dc2f7bfd7255f45f62d386edfe60c`. راجع ترخيص Tencent قبل تمكينه تجاريًا. شروطه تقصر الترخيص على مناطق معينة، وتستثني الاتحاد الأوروبي والمملكة المتحدة وكوريا الجنوبية. [واجهة API الرسمية](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1/blob/82920d643c0dc2f7bfd7255f45f62d386edfe60c/API_DOCUMENTATION.md) [ترخيص Tencent](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1/blob/82920d643c0dc2f7bfd7255f45f62d386edfe60c/LICENSE)

## مزوّد TRELLIS.2

بدل الاعتماد على إعادة الاتصال ببث Gradio العام، يشغّل `provider/trellis_api.py` الواجهة نفسها داخل مساحة Docker خاصة مع عامل GPU واحد. ثبّت بيئة Microsoft CUDA الأصلية عند المرجع `75fbf0183001ed9876c8dbb35de6b68552ee08bd`. استخدم إصدار FastAPI وUvicorn الموافقين للبيئة، واضبط `MARK_SCANNER_DIR` على مجلد في وحدة التخزين الخاصة و`HF_TOKEN` لخدمة تحميل الأوزان. جهّز وصولًا مرخّصًا لأوزان DINOv3 ونموذج إزالة الخلفية المحدد في ملف إعداد الأوزان. يمكنك تحديد مجلد أوزان TRELLIS المحلي عبر `TRELLIS_MODEL_DIR`.

```bash
python -m uvicorn trellis_api:app --app-dir /opt/mark-provider --host 0.0.0.0 --port 7860
```

انسخ `trellis_api.py` إلى `/opt/mark-provider` في صورة Docker المبنية من بيئة Microsoft. استخدم عامل Uvicorn واحدًا ووحدة GPU مخصصة. يحفظ الموائم المعالجة على وحدة التخزين لاستعادة الطلب عند إعادة تشغيل مساحة GPU، وينظّف ملفات المحاولات المؤقتة القديمة عند بدء الخدمة وتلقي الطلبات. [إعداد Microsoft GPU](https://github.com/microsoft/TRELLIS.2/tree/75fbf0183001ed9876c8dbb35de6b68552ee08bd) [Docker Spaces](https://huggingface.co/docs/hub/spaces-sdks-docker)

## التحقق المحلي

```powershell
node --test tests/furniture-scanner.test.mjs
deno check supabase/functions/universal-3d-scanner/index.ts
deno lint supabase/functions/universal-3d-scanner
```

تستخدم الاختبارات قاعدة PGlite مؤقتة ومزوّدًا محاكى للتحقق من العزل، وإعادة استخدام معرّف المهمة، والتحقق من حاوية GLB. يجب اختبار توليد نموذج فعلي من قطعة موبيليا على مساحة GPU الخاصة قبل إتاحة الميزة للعملاء.
