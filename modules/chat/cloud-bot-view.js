(function(root){
  'use strict';
  const words={
    route:['مكان المعالجة','Processing mode','İşleme modu','Mode de traitement','Режим обработки'],
    device:['على الجهاز','On device','Cihazda','Sur l’appareil','На устройстве'],
    cloud:['سحابي','Cloud','Bulut','En ligne','В облаке'],
    deviceIntro:['أحلّل النص الذي تكتبه هنا على جهازك فقط.','I work only with text you enter here, on your device.','Yalnızca buraya yazdığınız metni cihazınızda işlerim.','Je traite uniquement le texte saisi ici, sur votre appareil.','Обрабатываю только введённый здесь текст на вашем устройстве.'],
    deviceWelcome:['كيف أساعدك؟','How can I help?','Nasıl yardımcı olayım?','Comment vous aider ?','Чем могу помочь?'],
    deviceAsk:['سؤال أو نص للمراجعة','Ask or paste text','Soru veya metin','Question ou texte','Вопрос или текст'],
    deviceHelp:['حلّ مشكلة الصوت','Fix call audio','Arama sesini düzelt','Dépanner le son','Проблемы со звуком'],
    deviceHelpDraft:['ليش الصوت عم يقطع بالمكالمة؟','Why does call audio cut out?','Aramada ses neden kesiliyor?','Pourquoi le son se coupe pendant un appel ?','Почему пропадает звук при звонке?'],
    deviceMeasure:['تحويل المقاسات','Convert sizes','Ölçüleri dönüştür','Convertir les mesures','Перевести размеры'],
    deviceMeasureDraft:['حوّل 120 × 60 سم','Convert 120 × 60 cm','120 × 60 cm dönüştür','Convertis 120 × 60 cm','Переведи 120 × 60 см'],
    deviceSummary:['لخّص نصًا','Summarize text','Metni özetle','Résumer un texte','Сжать текст'],
    deviceSummaryDraft:['لخّص النص التالي','Summarize this text','Bu metni özetle','Résume ce texte','Сделай краткое резюме'],
    deviceTasks:['استخراج المهام','Extract tasks','Görevleri çıkar','Extraire les tâches','Выделить задачи'],
    deviceTasksDraft:['استخرج المهام','Extract tasks','Görevleri çıkar','Extrais les tâches','Выдели задачи'],
    deviceReply:['ردّ على الجهاز','On-device answer','Cihazdaki yanıt','Réponse sur l’appareil','Ответ на устройстве'],
    deviceFailed:['تعذّر تحليل هذا النص على الجهاز. جرّب نصًا أقصر.','Could not process this locally. Try a shorter text.','Metin cihazda işlenemedi. Daha kısa bir metin deneyin.','Traitement local impossible. Essayez un texte plus court.','Не удалось обработать запрос на устройстве. Сократите текст.'],
    title:['مارك الشخصي','Mark Personal','Kişisel Mark','Mark personnel','Личный Марк'],
    developer:['تطوير المهندس معتز بالله حاج شعبان','Developed by engineer Moataz Billah Haj Shaaban','Geliştiren mühendis Moataz Billah Haj Shaaban','Développé par l’ingénieur Moataz Billah Haj Shaaban','Разработчик инженер Моатаз Биллах Хадж Шаабан'],
    intro:['سياق المساعد يقتصر على هذه المحادثة الشخصية.','The assistant uses context from this personal conversation.','Asistan bağlamı bu kişisel sohbetten alır.','L’assistant utilise le contexte de cette conversation personnelle.','Помощник использует контекст этой личной беседы.'],
    options:['الخصوصية وخيارات المحادثة','Privacy and conversation options','Gizlilik ve sohbet seçenekleri','Confidentialité et options','Конфиденциальность и настройки'],
    image:['أرفق صورة','Attach an image','Görsel ekle','Joindre une image','Прикрепить фото'],
    settingsTitle:['إعدادات مارك الشخصي','Mark Personal settings','Mark Kişisel ayarları','Réglages de Mark Personnel','Настройки Личного Марка'],
    backToChat:['العودة إلى المحادثة','Back to conversation','Sohbete dön','Retour à la conversation','Вернуться к беседе'],
    readingVolume:['مستوى صوت القراءة','Reading volume','Okuma sesi düzeyi','Volume de lecture','Громкость чтения'],
    sampleListen:['استمع لعينة صوت مارك','Listen to Mark’s voice sample','Mark’ın ses örneğini dinle','Écouter un extrait de la voix de Mark','Послушать образец голоса Марка'],
    sampleDownload:['تنزيل العينة العربية لصوت مارك','Download Mark’s Arabic voice sample','Mark’ın Arapça ses örneğini indir','Télécharger l’extrait vocal arabe de Mark','Скачать арабский образец голоса Марка'],
    variant:['أنشئ صورة شبيهة','Create a similar image','Benzer görsel oluştur','Créer une image similaire','Создать похожее изображение'],
    photoLocal:['تحسين الإضاءة على الجهاز','Improve lighting on device','Işığı cihazda iyileştir','Améliorer la lumière sur l’appareil','Улучшить освещение на устройстве'],
    photoLocalReady:['نسخة بإضاءة محسّنة','Lighting-enhanced copy','Işığı iyileştirilmiş kopya','Copie à l’éclairage amélioré','Копия с улучшенным освещением'],
    photoOnDevice:['حُضّرت الصورة على جهازك.','Photo prepared on your device.','Fotoğraf cihazınızda hazırlandı.','Photo préparée sur votre appareil.','Фото подготовлено на вашем устройстве.'],
    photoCloudUnavailable:['إنشاء صور شبيهة بالذكاء الاصطناعي غير مفعّل لهذا الحساب.','AI image variations are unavailable for this account.','Yapay zekâ ile benzer görsel üretimi bu hesapta kullanılamıyor.','Les variantes par IA sont indisponibles pour ce compte.','Создание похожих изображений с ИИ недоступно для этого аккаунта.'],
    variantSave:['تنزيل الصورة','Download image','Görseli indir','Télécharger l’image','Скачать изображение'],
    variantReady:['صورة شبيهة من مارك','Similar image from Mark','Mark’tan benzer görsel','Image similaire de Mark','Похожее изображение от Марка'],
    variantWorking:['مارك ينشئ الصورة…','Mark is creating the image…','Mark görseli oluşturuyor…','Mark crée l’image…','Марк создаёт изображение…'],
    imageReady:['الصورة جاهزة للإرسال مع السؤال','Image ready to send with your question','Görsel sorunuzla gönderilmeye hazır','Image prête à être envoyée avec la question','Фото готово к отправке с вопросом'],
    imageAlt:['الصورة المرفقة','Attached image','Ekli görsel','Image jointe','Прикреплённое фото'],
    imageFailed:['تعذّر تجهيز الصورة. اختر صورة يدعمها جهازك، مثل JPEG أو PNG أو WebP.','Could not prepare the image. Choose a format your device supports, such as JPEG, PNG, or WebP.','Görsel hazırlanamadı. JPEG, PNG veya WebP seçin.','Impossible de préparer l’image. Choisissez JPEG, PNG ou WebP.','Не удалось подготовить фото. Выберите JPEG, PNG или WebP.'],
    imageConsent:['تُرسل الصورة المرفقة إلى Google عند إرسال السؤال.','An attached image is sent to Google when you send your question.','Ekli görsel, soruyu gönderdiğinizde Google’a iletilir.','L’image jointe est envoyée à Google avec la question.','При отправке вопроса фото передаётся в Google.'],
    imageRemove:['أزل الصورة','Remove image','Görseli kaldır','Retirer l’image','Удалить фото'],
    micStatus:['الصوت: التسجيل والتحويل إلى نص','Voice input: record and transcribe','Sesli giriş: kaydet ve yazıya dök','Entrée vocale : enregistrer et transcrire','Голосовой ввод: записать и расшифровать'],
    dictate:['إملاء على الجهاز','Dictate on device','Cihazda dikte et','Dicter sur l’appareil','Диктовать на устройстве'],
    updateVoiceTools:['حدّث تطبيق مارك لاستخدام أدوات الصوت المحلية على Android.','Update Mark to use local voice tools on Android.','Android’de yerel ses araçları için Mark’ı güncelleyin.','Mettez Mark à jour pour utiliser les outils vocaux locaux sur Android.','Обновите Марк для локальных голосовых функций Android.'],
    enableDictation:['فعّل الإملاء على الجهاز','Enable on-device dictation','Cihazda dikteyi etkinleştir','Activer la dictée locale','Включить локальную диктовку'],
    installingDictation:['يجهّز المتصفح حزمة الإملاء…','The browser is preparing the dictation package…','Tarayıcı dikte paketini hazırlıyor…','Le navigateur prépare le module de dictée…','Браузер подготавливает пакет диктовки…'],
    dictateUnavailable:['الإملاء على الجهاز غير متاح لهذه اللغة.','On-device dictation is unavailable for this language.','Bu dilde cihazda dikte kullanılamıyor.','La dictée locale est indisponible dans cette langue.','Диктовка на устройстве недоступна для этого языка.'],
    markVoiceUnavailable:['صوت مارك غير جاهز على هذا الجهاز.','Mark’s voice is unavailable on this device.','Mark’ın sesi bu cihazda hazır değil.','La voix de Mark est indisponible sur cet appareil.','Голос Марка недоступен на этом устройстве.'],
    todayTasks:['مهامي خلال الجلسة','My tasks for this session','Bu oturumdaki görevlerim','Mes tâches pour cette session','Мои задачи на эту сессию'],
    taskPlaceholder:['اكتب مهمة شخصية','Write a personal task','Kişisel bir görev yazın','Écrivez une tâche personnelle','Введите личную задачу'],
    taskAdd:['أضف مهمة','Add task','Görev ekle','Ajouter une tâche','Добавить задачу'],
    taskRemove:['حذف المهمة','Remove task','Görevi kaldır','Supprimer la tâche','Удалить задачу'],
    addReplyTasks:['أضف الخطوات إلى مهامي','Add steps to my tasks','Adımları görevlerime ekle','Ajouter les étapes à mes tâches','Добавить шаги в мои задачи'],
    replyTasksAdded:['أُضيفت الخطوات إلى مهام هذه الجلسة.','Added the steps to this session’s tasks.','Adımlar bu oturumun görevlerine eklendi.','Les étapes ont été ajoutées aux tâches de cette session.','Шаги добавлены в задачи этой сессии.'],
    replyTasksUnchanged:['الخطوات موجودة في مهامك أو القائمة ممتلئة.','The steps are already in your tasks or the list is full.','Adımlar zaten listede veya görev listesi dolu.','Les étapes sont déjà dans vos tâches ou la liste est pleine.','Эти шаги уже в задачах или список заполнен.'],
    model:['النموذج السحابي','Cloud model','Bulut modeli','Modèle cloud','Облачная модель'],
    textConsent:['يُرسل سؤالك والسياق الأخير لهذا النموذج إلى {provider}. أبقِ المعلومات الحسّاسة خارج السؤال.','Your question and this model’s recent context are sent to {provider}. Keep sensitive information out of your question.','Sorunuz ve bu modeldeki son bağlam {provider} hizmetine gönderilir. Sorunuzda hassas bilgi paylaşmayın.','Votre question et le contexte récent de ce modèle sont envoyés à {provider}. Évitez les informations sensibles.','Ваш вопрос и недавний контекст этой модели передаются в {provider}. Не указывайте конфиденциальные сведения.'],
    cloudProvider:['مزوّد الخدمة السحابية','the cloud service provider','bulut hizmeti sağlayıcısı','l’opérateur du service cloud','облачный сервис'],
    googleData:['قد تستخدم Google محتوى الخطة المجانية لتحسين خدماتها.','Google may use content from the free tier to improve its services.','Google, ücretsiz katmandaki içeriği hizmetlerini geliştirmek için kullanabilir.','Google peut utiliser les contenus de l’offre gratuite pour améliorer ses services.','Google может использовать контент бесплатного тарифа для улучшения сервисов.'],
    googleTerms:['شروط Gemini API','Gemini API terms','Gemini API şartları','Conditions de l’API Gemini','Условия Gemini API'],
    close:['إغلاق المساعد','Close assistant','Asistanı kapat','Fermer l’assistant','Закрыть помощника'],
    clear:['محادثة جديدة','New conversation','Yeni sohbet','Nouvelle conversation','Новая беседа'],
    copy:['نسخ المحادثة','Copy conversation','Sohbeti kopyala','Copier la conversation','Копировать беседу'],
    copied:['نُسخت المحادثة.','Conversation copied.','Sohbet kopyalandı.','Conversation copiée.','Беседа скопирована.'],
    copyAnswer:['انسخ الرد','Copy answer','Yanıtı kopyala','Copier la réponse','Скопировать ответ'],
    answerCopied:['نُسخ الرد.','Answer copied.','Yanıt kopyalandı.','Réponse copiée.','Ответ скопирован.'],
    copyFailed:['تعذّر النسخ. يمكنك تحديد النص ونسخه.','Could not copy. You can select and copy the text.','Kopyalanamadı. Metni seçip kopyalayabilirsiniz.','Impossible de copier. Vous pouvez sélectionner et copier le texte.','Не удалось скопировать. Вы можете выделить и скопировать текст.'],
    question:['سؤالك','Your question','Sorunuz','Votre question','Ваш вопрос'],
    starters:['ابدأ بسؤال','Start with a question','Bir soruyla başla','Commencez par une question','Начните с вопроса'],
    schedule:['ساعدني في ترتيب يومي','Help me plan my day','Günümü planlamama yardım et','Aidez-moi à organiser ma journée','Помогите спланировать мой день'],
    translation:['ساعدني في ترجمة عبارة','Help me translate a phrase','Bir ifadeyi çevirmeme yardım et','Aidez-moi à traduire une phrase','Помогите перевести фразу'],
    learn:['اشرح لي موضوعًا خطوة بخطوة','Explain a topic step by step','Bir konuyu adım adım açıkla','Expliquez-moi un sujet étape par étape','Объясните тему шаг за шагом'],
    write:['ساعدني في صياغة رسالة','Help me draft a message','Bir mesaj yazmama yardım et','Aidez-moi à rédiger un message','Помогите составить сообщение'],
    scheduleDraft:['ساعدني في ترتيب يومي. اسألني أولاً عن المهام والوقت المتاح، ثم اقترح خطة قصيرة مرتبة حسب الأولوية.','Help me plan my day. First ask about my tasks and available time, then suggest a short plan in priority order.','Günümü planlamama yardım et. Önce görevlerimi ve ayırabileceğim zamanı sor, sonra öncelik sırasına göre kısa bir plan öner.','Aidez-moi à organiser ma journée. Demandez-moi mes tâches et le temps disponible, puis proposez un plan court par ordre de priorité.','Помогите спланировать мой день. Сначала спросите о задачах и времени, затем предложите короткий план по приоритетам.'],
    translationDraft:['ساعدني في ترجمة عبارة. اسألني عن النص واللغة المطلوبة، ثم أعطني ترجمة طبيعية مع بديل رسمي عند الحاجة.','Help me translate a phrase. Ask for the text and target language, then give me a natural translation and a formal option if useful.','Bir ifadeyi çevirmeme yardım et. Metni ve hedef dili sor, ardından doğal bir çeviri ve gerekirse resmî bir seçenek ver.','Aidez-moi à traduire une phrase. Demandez-moi le texte et la langue cible, puis proposez une traduction naturelle et une variante formelle si utile.','Помогите перевести фразу. Спросите текст и язык перевода, затем предложите естественный и при необходимости официальный вариант.'],
    learnDraft:['اشرح لي موضوعًا خطوة بخطوة. اسألني عن الموضوع ومستواي، ثم ابدأ بمثال بسيط.','Explain a topic step by step. Ask which topic and what I already know, then start with a simple example.','Bir konuyu adım adım açıkla. Konuyu ve seviyemi sor, ardından basit bir örnekle başla.','Expliquez-moi un sujet étape par étape. Demandez-moi le sujet et mon niveau, puis commencez par un exemple simple.','Объясните тему шаг за шагом. Спросите тему и мой уровень, затем начните с простого примера.'],
    writeDraft:['ساعدني في صياغة رسالة قصيرة. اسألني لمَن أكتب وما الذي أريد قوله، ثم اقترح صياغة مناسبة.','Help me draft a short message. Ask who it is for and what I want to say, then suggest wording.','Kısa bir mesaj yazmama yardım et. Kime yazdığımı ve ne söylemek istediğimi sor, sonra bir taslak öner.','Aidez-moi à rédiger un message court. Demandez-moi à qui j’écris et ce que je veux dire, puis proposez une formulation.','Помогите составить короткое сообщение. Спросите, кому я пишу и что хочу сказать, затем предложите формулировку.'],
    ask:['اسأل مارك','Ask Mark','Mark’a sor','Demander à Mark','Спросить Марка'],
    you:['أنت','You','Siz','Vous','Вы'],
    mark:['مارك','Mark','Mark','Mark','Марк'],
    web:['ابحث على الإنترنت لهذا السؤال','Search the web for this question','Bu soru için internette ara','Chercher sur le Web pour cette question','Искать в интернете для этого вопроса'],
    webHint:['يستخدم البحث السؤال الحالي. أبقِ البيانات الخاصة خارج نص البحث.','Web search uses your current question. Keep private details out of the search text.','Web araması mevcut sorunuzu kullanır. Arama metnine özel bilgileri yazmayın.','La recherche utilise la question en cours. Évitez d’y inclure des informations privées.','Поиск использует текущий вопрос. Не добавляйте в поисковый запрос личные данные.'],
    webUnavailable:['البحث على الإنترنت غير مفعّل لهذا الحساب.','Web search is unavailable for this account.','Bu hesapta web araması kullanılamıyor.','La recherche Web est indisponible pour ce compte.','Веб-поиск недоступен для этого аккаунта.'],
    searched:['بحث مارك على الإنترنت','Mark searched the web','Mark internette aradı','Mark a cherché sur le Web','Марк выполнил поиск в интернете'],
    sources:['مصادر الويب','Web sources','Web kaynakları','Sources Web','Веб-источники'],
    unavailable:['خدمة المساعد غير متاحة لهذا الحساب الآن.','The assistant service is unavailable for this account right now.','Asistan hizmeti şu anda bu hesapta kullanılamıyor.','Le service est actuellement indisponible pour ce compte.','Служба помощника сейчас недоступна для этого аккаунта.'],
    modelInactive:['لم يُفعّل خادم مارك نموذج المساعد بعد. يمكنك متابعة كتابة سؤالك هنا.','The assistant model has not been activated on the Mark server yet. You can keep drafting your question here.','Asistan modeli Mark sunucusunda henüz etkinleştirilmedi. Sorunuzu burada yazmaya devam edebilirsiniz.','Le modèle de l’assistant n’est pas encore activé sur le serveur Mark. Vous pouvez continuer à rédiger votre question ici.','Модель помощника ещё не подключена на сервере Mark. Вы можете продолжать писать вопрос здесь.'],
    offline:['انقطع الاتصال. بقي سؤالك هنا ويمكنك إرساله بعد عودة الإنترنت.','Connection lost. Your question is still here. Send it when you are back online.','Bağlantı kesildi. Sorunuz burada. İnternet geldiğinde gönderebilirsiniz.','Connexion interrompue. Votre question est conservée ici. Envoyez-la à votre reconnexion.','Связь прервалась. Ваш вопрос остался здесь. Отправьте его после восстановления связи.'],
    retry:['تحقق مجددًا','Check again','Yeniden kontrol et','Vérifier à nouveau','Проверить снова'],
    failed:['تعذّر الحصول على رد. ما زال سؤالك هنا.','Could not get a reply. Your question is still here.','Yanıt alınamadı. Sorunuz burada kaldı.','Aucune réponse reçue. Votre question est toujours ici.','Ответ не получен. Ваш вопрос остался здесь.'],
    tooLong:['اختصر السؤال قبل إرساله.','Shorten the question before sending.','Göndermeden önce soruyu kısaltın.','Raccourcissez la question avant de l’envoyer.','Сократите вопрос перед отправкой.'],
    replying:['مارك يجهّز الرد…','Mark is preparing a reply…','Mark yanıt hazırlıyor…','Mark prépare une réponse…','Марк готовит ответ…'],
    stop:['إيقاف الطلب','Stop request','İsteği durdur','Arrêter la demande','Остановить запрос'],
    canceled:['توقفت متابعة الطلب.','Stopped waiting for the request.','İstek beklemesi durduruldu.','L’attente de la réponse a été interrompue.','Ожидание ответа остановлено.'],
    micPaused:['توقّف الميكروفون عند مغادرة الشاشة. اضغط زر الميكروفون لتسجيل سؤال جديد.','The microphone stopped when you left the screen. Tap the microphone to record a new question.','Ekrandan ayrıldığınızda mikrofon durdu. Yeni soru kaydetmek için mikrofona dokunun.','Le microphone s’est arrêté en quittant l’écran. Touchez le microphone pour enregistrer une nouvelle question.','Микрофон выключился при выходе с экрана. Нажмите на микрофон, чтобы записать новый вопрос.'],
    clipPaused:['التسجيل جاهز للمراجعة. اضغط «حوّل التسجيل إلى نص» عند المتابعة.','Your recording is ready to review. Select Transcribe recording when you continue.','Kaydınız incelemeye hazır. Devam ettiğinizde Kaydı yazıya dök seçeneğini seçin.','Votre enregistrement est prêt. Choisissez Transcrire l’enregistrement pour continuer.','Запись готова к проверке. Чтобы продолжить, выберите расшифровку записи.'],
    record:['سجّل سؤالًا','Record a question','Soru kaydet','Enregistrer une question','Записать вопрос'],
    recordStop:['أنهِ التسجيل','Stop recording','Kaydı durdur','Arrêter l’enregistrement','Остановить запись'],
    recordOpening:['بانتظار إذن الميكروفون…','Waiting for microphone permission…','Mikrofon izni bekleniyor…','En attente de l’autorisation du microphone…','Ожидаем разрешение на микрофон…'],
    recordActive:['جارٍ التسجيل من الميكروفون…','Recording from the microphone…','Mikrofondan kayıt yapılıyor…','Enregistrement depuis le microphone…','Идёт запись с микрофона…'],
    recordFailed:['تعذّر تسجيل الصوت. تحقق من إذن الميكروفون.','Could not record audio. Check the microphone permission.','Ses kaydedilemedi. Mikrofon iznini kontrol edin.','Enregistrement impossible. Vérifiez l’autorisation du microphone.','Не удалось записать звук. Проверьте разрешение на микрофон.'],
    recordUnavailable:['التسجيل الصوتي غير متاح هنا. يمكنك كتابة سؤالك.','Voice recording is unavailable here. You can type your question.','Ses kaydı burada kullanılamıyor. Sorunuzu yazabilirsiniz.','L’enregistrement vocal est indisponible ici. Vous pouvez écrire votre question.','Запись голоса здесь недоступна. Вы можете ввести вопрос текстом.'],
    review:['معاينة التسجيل','Recording preview','Kayıt önizlemesi','Aperçu de l’enregistrement','Прослушать запись'],
    discard:['احذف التسجيل','Discard recording','Kaydı sil','Supprimer l’enregistrement','Удалить запись'],
    transcribe:['حوّل التسجيل إلى نص','Transcribe recording','Kaydı metne dönüştür','Transcrire l’enregistrement','Расшифровать запись'],
    voiceConsent:['يُرسل التسجيل إلى {provider} عند اختيار التحويل إلى نص. تجنّب ذكر معلومات حسّاسة وراجع النص قبل إرساله.','Choosing Transcribe recording sends the clip to {provider}. Keep sensitive information out of the recording and review the transcript before sending.','Metne dönüştürme işlemi kaydı {provider} hizmetine gönderir. Kayda hassas bilgi eklemeyin ve göndermeden önce metni inceleyin.','La transcription envoie l’enregistrement à {provider}. Évitez les informations sensibles et relisez le texte avant de l’envoyer.','При расшифровке запись отправляется в {provider}. Не сообщайте конфиденциальные сведения и проверьте текст перед отправкой.'],
    spoken:['جهّز الرد بصوت مارك','Prepare a spoken reply in Mark’s voice','Mark’ın sesiyle yanıt hazırla','Préparer une réponse avec la voix de Mark','Подготовить голосовой ответ Марка'],
    spokenConsent:['عند الاستماع يُرسل نص الرد إلى ElevenLabs لإخراجه بصوت مارك.','Listening sends the reply text to ElevenLabs to play it in Mark’s voice.','Dinleme işlemi yanıt metnini Mark’ın sesi için ElevenLabs’a gönderir.','L’écoute envoie le texte à ElevenLabs pour le restituer avec la voix de Mark.','При прослушивании текст ответа передаётся в ElevenLabs для озвучивания голосом Марка.'],
    listen:['استمع بصوت مارك','Listen in Mark’s voice','Mark’ın sesiyle dinle','Écouter la voix de Mark','Прослушать голос Марка'],
    stopVoice:['أوقف الصوت','Stop voice','Sesi durdur','Arrêter la voix','Остановить голос'],
    readAloud:['اقرأ الرد بصوت الجهاز','Read aloud','Sesli oku','Lire à voix haute','Прочитать вслух'],
    stopReading:['أوقف القراءة','Stop reading','Okumayı durdur','Arrêter la lecture','Остановить чтение'],
    readFailed:['تعذّرت قراءة الرد بصوت الجهاز.','The device could not read this reply aloud.','Cihaz bu yanıtı sesli okuyamadı.','L’appareil n’a pas pu lire cette réponse à voix haute.','Устройство не смогло прочитать этот ответ вслух.'],
    readMuted:['القراءة الصوتية مكتومة في الإعدادات.','Spoken audio is muted in settings.','Sesli okuma ayarlarda kapalı.','L’audio est coupé dans les réglages.','Озвучивание отключено в настройках.'],
    voicePreparing:['يُحضّر مارك صوت الرد…','Preparing Mark’s voice…','Mark’ın sesi hazırlanıyor…','Préparation de la voix de Mark…','Подготавливается голос Марка…'],
    voiceMuted:['صوت مارك مكتوم في الإعدادات.','Mark’s voice is muted in settings.','Ayarlar’da Mark’ın sesi kapalı.','La voix de Mark est coupée dans les réglages.','Голос Марка отключён в настройках.'],
    playbackFailed:['تعذّر تشغيل صوت مارك. يمكنك قراءة الرد هنا.','Could not play Mark’s voice. The written reply is here.','Mark’ın sesi çalınamadı. Yazılı yanıt burada.','Impossible de lire la voix de Mark. La réponse écrite est disponible.','Не удалось воспроизвести голос Марка. Текст ответа доступен.'],
    transcribing:['جارٍ تحويل التسجيل إلى نص…','Transcribing the recording…','Kayıt metne dönüştürülüyor…','Transcription de l’enregistrement…','Расшифровываем запись…'],
    voiceFailed:['تعذّر تحويل التسجيل إلى نص.','Could not transcribe the recording.','Kayıt metne dönüştürülemedi.','Impossible de transcrire l’enregistrement.','Не удалось расшифровать запись.'],
    transcribed:['أضيف نص التسجيل إلى حقل السؤال للمراجعة.','The transcript is in the question field for review.','Kayıt metni, incelemeniz için soru alanında.','La transcription est dans le champ de question pour vérification.','Расшифровка добавлена в поле вопроса для проверки.']
  };
  const locales=['ar','en','tr','fr','ru'];
  root.WOWChatBrand?.localize?.(words);
  const text=(key,language)=>words[key][Math.max(0,locales.indexOf(String(language).split('-')[0]))];
  const vendorNames=new Map([['google','Google'],['openai','OpenAI']]);
  const googleTerms='https://ai.google.dev/gemini-api/terms#data-use-unpaid';
  const maxPrompt=1800,maxTurns=3,maxHistoryText=1000,maxRequestBytes=8192,maxRecordingBytes=2*1024*1024,maxRecordingMs=18000;
  const stopTracks=stream=>stream?.getTracks().forEach(track=>track.stop());
  const dictationLanguages={ar:'ar-SY',en:'en-US',tr:'tr-TR',fr:'fr-FR',ru:'ru-RU'};

  function create({host,language,allowed,signal,status,reply,variant,transcribe,speak,icon}){
    const doc=host.ownerDocument;
    const t=key=>text(key,language());
    const viewport=root.visualViewport;
    const androidHost=/\bMarkRobotAndroid\//.test(root.navigator.userAgent||'');
    const nativeSpeech=androidHost?root.MarkPersonalSpeechPort:null;
    const synthesis=androidHost?null:root.speechSynthesis;
    const Recognition=androidHost?null:root.SpeechRecognition||root.webkitSpeechRecognition;
    const locale=value=>String(value||'').toLowerCase().split('-')[0];
    const assistant=doc.documentElement.hasAttribute('data-wf-chat-app')&&root.WOWDeviceAssistant;
    const hasDevice=typeof assistant?.answer==='function';
    const deviceTurns=[],cloudTurns=[],tasks=[];
    let local=hasDevice,turns=local?deviceTurns:cloudTurns,deviceDraft='',cloudDraft='';
    let ui=null,disposed=false,opener=null,provider=null,statusRequest=null,request=null,attempt=null,voiceRequest=null;
    let draft='',useWeb=false,useVoice=false,clip=null,recorder=null,recordAttempt=null,speech=null,nativeTask=null;
    let readingVolume=1;
    let models=[],modelKey='',deviceVoice=null,image=null,imagePreview=null,imageWork=null,dictation=null,dictationLanguage=null,dictationSetup=null;
    const current=()=>!disposed&&!signal?.aborted&&!!ui?.dialog.open&&allowed();
    const online=()=>root.navigator.onLine!==false;
    const canRecord=()=>provider?.transcriptionConfigured===true&&!!transcribe&&!!root.MediaRecorder&&!!root.navigator.mediaDevices?.getUserMedia;
    const busy=()=>!!(request||voiceRequest||recordAttempt||recorder||speech||dictation||nativeTask);
    const offersVoice=()=>!!speak&&provider?.voiceConfigured===true&&String(language()).split('-')[0]==='ar';
    const canAnalyze=()=>provider?.imageConfigured===true;
    const canCreateVariant=()=>!!variant&&provider?.variantConfigured===true;
    const photoTypes=new Set(['image/jpeg','image/png','image/webp','image/avif','image/heic','image/heif']);
    const jpegPrefix='data:image/jpeg;base64,';
    const canAttach=()=>typeof root.URL?.createObjectURL==='function';
    const speechButtons=new WeakMap();
    function el(tag,value,cls){
      const node=doc.createElement(tag);
      if(value)node.textContent=value;
      if(cls)node.className=cls;
      return node;
    }
    function button(label,action,cls){
      const node=el('button',label,cls);node.type='button';node.addEventListener('click',action);return node;
    }
    function notice(message){
      if(current()&&(!nativeTask||nativeTask.started)){
        ui.feedback.textContent=message;
      }
    }
    function sendNative(task,action,volume){
      nativeSpeech.postMessage(JSON.stringify({id:task.id,action,lang:task.turn?.language||locale(language()),volume}));
    }
    function endNative(cancel=false){
      const task=nativeTask;
      if(!task)return;
      nativeTask=null;clearTimeout(task.timer);
      ui?.dialog.removeAttribute('aria-busy');
      if(cancel)try{sendNative(task,'cancel');}catch{}
    }
    function playOrListenNative(action,turn){
      if(!nativeSpeech||!current()||doc.hidden||clip)return;
      if(action==='read'&&nativeTask?.turn===turn){endNative(true);notice('');drawControls();return;}
      if(busy())return;
      const settings=action==='read'?root.WFVoiceLoudness?.markPreferences?.():null;
      if(action==='read'&&(!readingVolume||settings&&(!settings.speechEnabled||!settings.speechVolume))){notice(t('readMuted'));return;}
      const task={id:root.crypto.randomUUID(),action,turn,started:false};
      nativeTask=task;
      ui.dialog.setAttribute('aria-busy','true');
      task.timer=setTimeout(()=>{if(nativeTask===task){endNative(true);notice(t(action==='read'?'readFailed':'recordUnavailable'));drawControls();}},46000);
      // The phone checks the original touch position asynchronously before starting speech.
      // Keep the layout stable until its response so neither the microphone nor the reply can move.
      try{sendNative(task,action,action==='read'?(settings?.speechVolume??1)*readingVolume:undefined);}
      catch{endNative();notice(t(action==='read'?'readFailed':'recordUnavailable'));drawControls();}
    }
    function onNativeSpeech(event){
      let data;
      try{data=JSON.parse(event.data);}catch{return;}
      const task=nativeTask;
      if(!task||data?.id!==task.id)return;
      if(!current()||doc.hidden){endNative(true);return;}
      if(data.status==='started'){
        ui.dialog.removeAttribute('aria-busy');
        task.started=true;notice(task.action==='listen'?t('recordActive'):'');drawControls();return;
      }
      endNative();
      if(task.action==='listen'&&data.status==='result'&&typeof data.text==='string'&&data.text.trim())
        useTranscript(data.text.trim().slice(0,1000));
      else if(['done','cancelled'].includes(data.status))notice('');
      else notice(t(task.action==='read'?'readFailed':data.status==='no_match'?'voiceFailed':data.status==='denied'?'recordFailed':'recordUnavailable'));
      drawControls();
    }
    function finishMic(){
      if(nativeTask?.action==='listen'){
        try{sendNative(nativeTask,'stop');}catch{endNative();notice(t('recordFailed'));drawControls();}
      }else if(dictation)stopDictation(false);
      else finishRecording(true);
    }
    function clearClip(){if(clip){root.URL.revokeObjectURL(clip.url);clip=null;}}
    function clearImage(){
      if(attempt?.image)attempt=null;
      image=null;imagePreview=null;imageWork=null;
      if(ui)ui.imageFile.value='';
    }
    function loadPhoto(url){
      const photo=el('img');
      return new Promise((resolve,reject)=>{
        photo.onload=()=>resolve(photo);
        photo.onerror=()=>reject(Error());
        photo.src=url;
      });
    }
    async function decodePhoto(file){
      if(typeof root.createImageBitmap==='function'){
        try{return await root.createImageBitmap(file);}catch{/* Some native formats decode through the image element. */}
      }
      const url=root.URL.createObjectURL(file);
      try{return await loadPhoto(url);}finally{root.URL.revokeObjectURL(url);}
    }
    function photoJpeg(canvas,bitmap,edge,improve=false){
      const width=bitmap.naturalWidth||bitmap.width,height=bitmap.naturalHeight||bitmap.height;
      if(!width||!height)throw Error();
      const scale=Math.min(1,edge/Math.max(width,height));
      canvas.width=Math.max(1,Math.round(width*scale));
      canvas.height=Math.max(1,Math.round(height*scale));
      const context=canvas.getContext('2d',{alpha:false});
      context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(bitmap,0,0,canvas.width,canvas.height);
      if(improve){
        const frame=context.getImageData(0,0,canvas.width,canvas.height);
        // Lift dark midtones while retaining black and white points.
        const curve=Uint8Array.from({length:256},(_,value)=>Math.round(255*(value/255)**.82));
        for(let pixel=0;pixel<frame.data.length;pixel+=4){
          frame.data[pixel]=curve[frame.data[pixel]];
          frame.data[pixel+1]=curve[frame.data[pixel+1]];
          frame.data[pixel+2]=curve[frame.data[pixel+2]];
        }
        context.putImageData(frame,0,0);
      }
      return canvas.toDataURL('image/jpeg',.78);
    }
    async function attachImage(event){
      const file=event.target.files?.[0];
      event.target.value='';
      if(!file||!current()||!canAttach()||busy())return;
      const job={};imageWork=job;drawControls();
      let bitmap;
      try{
        const extension=file.name.split('.').pop()?.toLowerCase();
        const knownFile=photoTypes.has(file.type)||(!file.type&&['jpg','jpeg','png','webp','avif','heic','heif'].includes(extension));
        if(!knownFile||!file.size||file.size>12_000_000)throw Error();
        bitmap=await decodePhoto(file);
        if(!current()||imageWork!==job)return;
        const canvas=el('canvas');
        const raw=photoJpeg(canvas,bitmap,1024);
        if(!raw.startsWith(jpegPrefix)||raw.length-jpegPrefix.length>699052)throw Error();
        const thumbnail=photoJpeg(canvas,bitmap,224);
        if(attempt?.image)attempt=null;
        imagePreview=thumbnail.startsWith(jpegPrefix)&&thumbnail.length<=64_000?thumbnail:null;
        image={mimeType:'image/jpeg',data:raw.slice(jpegPrefix.length)};
        useWeb=false;notice('');
      }catch{if(current()&&imageWork===job)notice(t('imageFailed'));}
      finally{
        bitmap?.close?.();
        if(imageWork===job){imageWork=null;drawControls();}
      }
    }
    async function enhancePhoto(){
      if(!current()||!image||imageWork||busy())return;
      const original=image,job={};
      imageWork=job;drawControls();
      try{
        const photo=await loadPhoto(jpegPrefix+original.data);
        if(!current()||imageWork!==job||image!==original)return;
        const generatedImage=photoJpeg(el('canvas'),photo,1024,true);
        if(!generatedImage.startsWith(jpegPrefix))throw Error();
        addTurn({prompt:t('photoLocal'),text:t('photoLocalReady'),language:locale(language()),hasImage:true,
          imagePreview,generatedImage,imageAlt:'photoLocalReady'});
        notice('');
      }catch{if(current()&&imageWork===job)notice(t('imageFailed'));}
      finally{if(imageWork===job){imageWork=null;drawControls();}}
    }
    function drawTasks(){
      ui.tasksList.replaceChildren();
      for(const task of tasks){
        const row=el('li'),label=el('label'),check=el('input'),caption=el('span',task.text);
        check.type='checkbox';check.checked=task.done;caption.dir='auto';
        check.addEventListener('change',()=>{if(current())task.done=check.checked;});
        const remove=button('×',()=>{
          if(!current())return;
          tasks.splice(tasks.indexOf(task),1);drawTasks();if(!root.WFChat?.needsFieldTap?.())ui.taskInput.focus();
        });
        remove.setAttribute('aria-label',t('taskRemove')+' · '+task.text);
        label.append(check,caption);row.append(label,remove);ui.tasksList.append(row);
      }
      ui.taskInput.disabled=tasks.length>=40;
      ui.taskAdd.disabled=ui.taskInput.disabled;
    }
    function replySteps(text){
      const steps=[];
      for(const line of text.split('\n')){
        const value=line.match(/^\s*(?:[-*•]|[\p{Decimal_Number}]{1,2}[.)])\s+(.+)$/u)?.[1]?.trim();
        if(value&&value.length<=160)steps.push(value);
        if(steps.length===10)break;
      }
      return steps;
    }
    function addReplyTasks(steps){
      if(!current())return;
      const before=tasks.length;
      const key=value=>value.normalize('NFKC').toLowerCase();
      const known=new Set(tasks.map(task=>key(task.text)));
      for(const value of steps){
        if(tasks.length>=40)break;
        const id=key(value);
        if(known.has(id))continue;
        known.add(id);
        tasks.push({text:value,done:false});
      }
      if(tasks.length>before){
        drawTasks();ui.tasksPanel.open=true;ui.tasksPanel.firstElementChild.focus({preventScroll:true});
      }
      notice(t(tasks.length>before?'replyTasksAdded':'replyTasksUnchanged'));
    }
    async function checkDictation(){
      if(typeof Recognition?.available!=='function'||!('processLocally' in Recognition.prototype))return;
      const view=ui,lang=dictationLanguages[locale(language())];
      if(!lang)return;
      try{
        const availability=await Recognition.available({langs:[lang],processLocally:true,quality:'dictation'});
        if(!current()||ui!==view)return;
        dictationLanguage=availability==='available'?lang:null;
        view.dictationPackage=['downloadable','downloading'].includes(availability)?lang:null;
        drawControls();
      }catch{/* The browser does not expose a local language pack. */}
    }
    async function requestDictation(setup){
      if(!current()||doc.hidden||busy()||dictationSetup||clip)return;
      const view=ui;
      if(view.mayDictate){
        const token={};dictationSetup=token;drawControls();
        try{await checkDictation();}
        finally{if(dictationSetup===token)dictationSetup=null;}
        if(!current()||view!==ui)return;
        view.mayDictate=false;drawControls();
        if(doc.hidden||busy()||clip)return;
      }
      if(dictationLanguage){
        if(setup)notice(t('dictate'));
        else startDictation();
      }else if(view.dictationPackage&&typeof Recognition?.install==='function'){
        if(setup)await installDictation();
        else {view.openSettings(true);notice(t('enableDictation'));}
      }else notice(t('dictateUnavailable'));
    }
    async function installDictation(){
      if(!current()||doc.hidden||!ui.dictationPackage||busy()||dictationSetup||typeof Recognition?.install!=='function')return;
      const view=ui,operation={};dictationSetup=operation;
      notice(t('installingDictation'));drawControls();
      let available=false;
      try{
        available=await Recognition.install({langs:[view.dictationPackage],processLocally:true,quality:'dictation'});
        if(available&&current()&&ui===view)await checkDictation();
      }catch{/* The browser declined or could not install the package. */}
      finally{
        if(dictationSetup===operation){
          dictationSetup=null;
          if(current()&&ui===view){notice(dictationLanguage?'':t('dictateUnavailable'));drawControls();}
        }
      }
    }
    function stopDictation(discard){
      if(!dictation)return;
      const task=dictation;
      if(discard){dictation=null;clearTimeout(task.timer);try{task.recognition.abort();}catch{}}
      else if(!task.finishing){task.finishing=true;try{task.recognition.stop();}catch{stopDictation(true);drawControls();}}
    }
    function useTranscript(text){
      const combined=[draft.trim(),text].filter(Boolean).join('\n');
      if(combined.length>maxPrompt){notice(t('tooLong'));return false;}
      draft=combined;ui.question.value=draft;notice(t('transcribed'));if(!root.WFChat?.needsFieldTap?.())ui.question.focus();return true;
    }
    function startDictation(){
      if(!current()||doc.hidden||!dictationLanguage||busy()||clip)return;
      const recognition=new Recognition();
      recognition.lang=dictationLanguage;recognition.processLocally=true;
      recognition.continuous=true;recognition.interimResults=false;
      const task={recognition,text:'',timer:null,finishing:false};
      dictation=task;
      recognition.onresult=event=>{
        if(dictation!==task||!current())return;
        for(let index=event.resultIndex;index<event.results.length;index++){
          if(event.results[index].isFinal)task.text+=(task.text?' ':'')+event.results[index][0].transcript.trim();
        }
        if(task.text.length>=maxPrompt)stopDictation(false);
      };
      const finish=failed=>{
        if(dictation!==task)return;
        dictation=null;clearTimeout(task.timer);
        if(!current()||doc.hidden)return;
        if(!failed&&task.text.trim())useTranscript(task.text.trim());
        else notice(t(failed?'dictateUnavailable':'voiceFailed'));
        drawControls();
      };
      recognition.onerror=()=>finish(true);recognition.onend=()=>finish(false);
      try{recognition.start();task.timer=setTimeout(()=>stopDictation(false),maxRecordingMs);notice(t('recordActive'));drawControls();}
      catch{finish(true);}
    }
    function refreshModels(){
      const options=new Map();
      if(provider?.configured===true&&Array.isArray(provider.models))for(const entry of provider.models){
        if(typeof entry?.key!=='string'||!entry.key.trim()||entry.key.length>96||typeof entry.label!=='string'||!entry.label.trim()||options.has(entry.key))continue;
        options.set(entry.key,{key:entry.key,label:entry.label.trim().slice(0,120),vendor:entry.vendor||provider.vendor});
      }
      models=[...options.values()];
      if(!options.has(modelKey))modelKey=options.has(provider?.defaultModelKey)?provider.defaultModelKey:models[0]?.key||'';
      ui.modelSelect.replaceChildren(...models.map(model=>{
        const option=el('option',model.label);option.value=model.key;return option;
      }));
      ui.modelSelect.value=modelKey;
    }
    function disclosure(node,key,recipient,google){
      const message=t(key).replace('{provider}',()=>recipient)+(google?' '+t('googleData'):'');
      if(node.firstChild?.nodeType!==3||node.firstChild.data!==message){
        node.replaceChildren(message);
        if(google){
          const link=el('a',t('googleTerms'));link.href=googleTerms;link.target='_blank';link.rel='noopener noreferrer';
          node.append(' ',link);
        }
      }
    }
    function refreshDeviceVoice(){
      if(!current()||typeof root.SpeechSynthesisUtterance!=='function')return;
      const target=String(language()).toLowerCase();
      let voices;
      try{voices=Array.from(synthesis?.getVoices?.()||[]).filter(voice=>voice.localService===true&&locale(voice.lang)===locale(target));}
      catch{voices=[];}
      deviceVoice=voices.find(voice=>voice.lang.toLowerCase()===target)||voices.find(voice=>voice.default)||voices[0]||null;
      if(!deviceVoice&&speech?.kind==='device')stopSpeech();
      drawControls();
    }
    function drawControls(){
      if(!current()||nativeTask&&!nativeTask.started)return;
      if(!doc.hidden&&ui.historyOnResume){ui.historyOnResume=false;drawHistory();}
      const configured=!local&&provider?.configured===true;
      if(hasDevice){
        ui.dialog.dataset.assistantMode=local?'device':'cloud';
        ui.onDevice.setAttribute('aria-pressed',String(local));
        ui.inCloud.setAttribute('aria-pressed',String(!local));
        ui.onDevice.disabled=ui.inCloud.disabled=busy()||!!imageWork||!!clip||!!image;
      }
      const webReady=provider?.webSearchConfigured===true;
      const {question,submit,stop,web,webField,webHint,voice,start,finish,preview,transcript,discard,voiceUnavailable,reset,retry,suggestions,copy,voiceField,voiceOption}=ui;
      const model=models.find(item=>item.key===modelKey);
      const answerVendor=String(model?.vendor||'').toLowerCase();
      const vendorLabel=vendorNames.get(answerVendor);
      const recipient=vendorLabel&&!model.label.toLowerCase().includes(vendorLabel.toLowerCase())
        ?`${model.label} (${vendorLabel})`:model?.label||'OpenAI';
      const transcriptionVendor=String(provider?.transcriptionVendor??'openai').toLowerCase();
      ui.modelField.hidden=models.length<2;
      ui.modelSelect.disabled=!configured||!online()||busy();
      ui.textConsent.hidden=!configured;
      if(configured)disclosure(ui.textConsent,'textConsent',recipient,answerVendor==='google');
      if(clip)disclosure(ui.voiceConsent,'voiceConsent',vendorNames.get(transcriptionVendor)||t('cloudProvider'),false);
      const waiting=!!(request||voiceRequest);
      question.readOnly=!!(request||voiceRequest);
      const nativeListening=nativeTask?.action==='listen'&&nativeTask.started;
      ui.dialog.dataset.activity=recorder||dictation||nativeListening?'recording':voiceRequest?'transcribing':request?'replying':
        speech?.started||nativeTask?.started?'speaking':'idle';
      submit.disabled=(!local&&(!online()||!configured))||busy()||!draft.trim()||!!clip||!!imageWork||!!image&&!canAnalyze();
      submit.hidden=waiting;stop.hidden=!waiting;
      webField.hidden=!webReady;
      web.disabled=!webReady||busy()||!!image;web.checked=useWeb;
      webHint.textContent=t(webReady?'webHint':'webUnavailable');
      const localMic=!!nativeSpeech||!!dictationLanguage||!!ui.mayDictate&&!canRecord();
      voice.hidden=!configured&&!androidHost&&!dictationLanguage&&!ui.dictationPackage&&!ui.mayDictate;
      voiceField.hidden=!offersVoice();
      voiceOption.disabled=busy()||!online();voiceOption.checked=useVoice;
      voiceUnavailable.textContent=t(localMic?'dictate':canRecord()?'micStatus':androidHost?'updateVoiceTools':'recordUnavailable');
      ui.markVoiceStatus.hidden=local||offersVoice();
      start.hidden=(!canRecord()&&!localMic)||!!recorder||!!dictation||nativeListening||!!clip;
      start.lastElementChild.textContent=t(localMic?'dictate':'record');
      start.disabled=busy()||!!dictationSetup;
      finish.hidden=!recorder&&!dictation&&!nativeListening;
      ui.installDictation.hidden=!!dictationLanguage||(!ui.dictationPackage&&!ui.mayDictate)||typeof Recognition?.install!=='function';
      ui.installDictation.disabled=busy()||!!dictationSetup;
      reset.disabled=busy()||(!turns.length&&!draft&&!clip&&!image);
      copy.disabled=!turns.length;
      retry.hidden=local||!online()||!!statusRequest||configured;
      suggestions.hidden=!!turns.length||busy()||!!draft.trim()||!!clip;
      preview.hidden=!clip;
      ui.imagePick.hidden=local||!canAttach();
      ui.imagePick.disabled=busy()||!!imageWork;
      ui.imageReview.hidden=!image;
      ui.imagePreview.hidden=!imagePreview;
      if(imagePreview&&ui.imagePreview.getAttribute('src')!==imagePreview)ui.imagePreview.src=imagePreview;
      else if(!imagePreview)ui.imagePreview.removeAttribute('src');
      ui.imageRemove.disabled=busy()||!!imageWork;
      ui.imageCaption.textContent=t(canAnalyze()||canCreateVariant()?'imageReady':'photoOnDevice');
      ui.imageCloudNote.textContent=t(canAnalyze()||canCreateVariant()?'imageConsent':'photoCloudUnavailable');
      ui.enhance.disabled=busy()||!!imageWork;
      ui.enhance.hidden=!image;
      ui.makeVariant.hidden=!image||!canCreateVariant();
      ui.makeVariant.disabled=!online()||busy()||!!clip||!!imageWork;
      transcript.disabled=!online()||busy()||!canRecord();discard.disabled=!!voiceRequest;
      if(clip&&ui.audio.getAttribute('src')!==clip.url)ui.audio.src=clip.url;
      else if(!clip&&ui.audio.hasAttribute('src')){ui.audio.removeAttribute('src');ui.audio.load();}
      for(const button of ui.log.querySelectorAll('.wf-chat-cloud-listen')){
        const {turn,kind}=speechButtons.get(button);
        const device=kind==='device'||kind==='native',active=kind==='native'?nativeTask?.turn===turn:speech?.turn===turn&&speech.kind===kind;
        const available=device?!!(kind==='native'?nativeSpeech:deviceVoice)&&turn.language===locale(language()):
          online()&&provider?.voiceConfigured===true;
        button.hidden=!available&&!active;
        button.lastElementChild.textContent=t(device?(active?'stopReading':'readAloud'):
          active?'stopVoice':'listen');
        button.disabled=!active&&(!available||!!request||!!voiceRequest||!!recorder||!!recordAttempt||!!dictation||!!nativeTask);
      }
    }
    function safeSources(references){
      const urls=new Map(),ranges=[];
      for(const ref of (Array.isArray(references)?references:[]).slice(0,12)){
        try{
          const url=new URL(ref.url);
          if(url.protocol!=='https:'||url.username||url.password)continue;
          if(!urls.has(url.href))urls.set(url.href,{url:url.href,title:String(ref.title||url.hostname).slice(0,180),number:urls.size+1});
          ranges.push({source:urls.get(url.href),start:ref.startIndex,end:ref.endIndex});
        }catch{}
      }
      return {sources:[...urls.values()],ranges};
    }
    function sourceLink(source,inline){
      const number=new Intl.NumberFormat(language(),{numberingSystem:'latn'}).format(source.number);
      const link=el('a',inline?`[${number}]`:source.title,inline?'wf-chat-cloud-citation':'');
      link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';link.dir='auto';
      if(inline)link.setAttribute('aria-label',`${t('sources')} ${number} · ${source.title}`);
      return link;
    }
    function cite(passage,content,ranges){
      let cursor=0;
      passage.replaceChildren();
      for(const {source,start,end} of ranges.sort((a,b)=>a.end-b.end)){
        if(!Number.isInteger(start)||!Number.isInteger(end)||start<cursor||end<=start||end>content.length)continue;
        // Keep an annotation boundary from splitting a UTF-16 surrogate pair.
        if(content.charCodeAt(end-1)>=0xd800&&content.charCodeAt(end-1)<=0xdbff)continue;
        passage.append(content.slice(cursor,end),sourceLink(source,true));cursor=end;
      }
      passage.append(content.slice(cursor));
    }
    function appendTurn(turn,arrived=false){
      for(const [role,content] of [['you',turn.prompt],['mark',turn.text]]){
        const item=el('article',null,'wf-chat-cloud-message');item.dataset.role=role;
        if(arrived&&role==='mark')item.dataset.arrived='';
        const passage=el('p',content);passage.dir='auto';
        item.append(el('strong',t(turn.local&&role==='mark'?'deviceReply':role)),passage);
        if(role==='mark'&&turn.webSearched){
          const {sources,ranges}=safeSources(turn.references);
          item.append(el('small',t('searched')));
          if(sources.length){
            cite(passage,content,ranges);
            const list=el('ul');list.setAttribute('aria-label',t('sources'));
            for(const source of sources){const row=el('li');row.append(sourceLink(source,false));list.append(row);}
            item.append(list);
          }
        }
        if(role==='you'&&turn.hasImage){
          if(turn.imagePreview){
            const preview=el('img',null,'wf-chat-cloud-message-photo');
            preview.src=turn.imagePreview;preview.alt=t('imageAlt');preview.decoding='async';
            item.append(preview);
          }else item.append(el('small',t('imageAlt')));
        }
        if(role==='mark'&&turn.generatedImage){
          const preview=el('img',null,'wf-chat-cloud-message-photo');
          preview.src=turn.generatedImage;preview.alt=t(turn.imageAlt||'variantReady');preview.decoding='async';
          const download=el('a',t('variantSave'),'wf-chat-cloud-sample');
          download.href=turn.generatedImage;
          download.download=(root.WOWChatBrand?.standalone?'WOW-Robot':'Mark')+(turn.imageAlt==='photoLocalReady'?'-Personal-Lighting.jpg':'-Personal.jpg');
          item.append(preview,download);
        }
        if(role==='mark'&&!turn.generatedImage){
          const actions=el('div',null,'wf-chat-cloud-answer-actions');
          if(root.navigator.clipboard?.writeText){
            const copy=button(t('copyAnswer'),()=>copyText(turn.text,'answerCopied'));
            if(icon)copy.prepend(icon('document'));
            actions.append(copy);
          }
          const steps=turn.local&&!turn.checklist?[]:replySteps(turn.text);
          if(steps.length)actions.append(button(t('addReplyTasks'),()=>addReplyTasks(steps)));
          if(speak&&turn.speechCapability)actions.append(speechAction(turn,'mark','listen',listenTo));
          if(nativeSpeech){
            const read=speechAction(turn,'native','readAloud',item=>playOrListenNative('read',item));
            read.dataset.markPersonalRead='';actions.append(read);
          }else if(synthesis&&typeof root.SpeechSynthesisUtterance==='function'){
            const read=speechAction(turn,'device','readAloud',readReply);
            read.hidden=!deviceVoice||turn.language!==locale(language());actions.append(read);
          }
          if(actions.childElementCount)item.append(actions);
        }
        ui.log.append(item);
      }
    }
    function speechAction(turn,kind,label,run){
      const action=button('',()=>run(turn),'wf-chat-cloud-listen');
      if(icon)action.append(icon('voice'));
      action.append(el('span',t(label)));speechButtons.set(action,{turn,kind});return action;
    }
    function drawHistory(){
      ui.log.replaceChildren();
      for(const turn of turns)appendTurn(turn);
      ui.log.scrollTop=ui.log.scrollHeight;
    }
    async function checkStatus(){
      if(local||!current()||statusRequest)return;
      if(!online()){notice(t('offline'));drawControls();return;}
      const task=new AbortController();statusRequest=task;provider=null;notice('');drawControls();
      try{
        const result=await status(task.signal);
        if(!current()||statusRequest!==task)return;
        provider=result?.provider;refreshModels();
        if(!provider?.webSearchConfigured)useWeb=false;
        if(!provider?.voiceConfigured)useVoice=false;
        notice(provider?.configured===true?'':t(provider?.configured===false?'modelInactive':'unavailable'));
      }catch(error){if(current()&&statusRequest===task){refreshModels();notice(error?.message||t('unavailable'));}}
      finally{if(statusRequest===task){statusRequest=null;drawControls();}}
    }
    function addTurn(turn){
      turns.push(turn);
      const trimmed=turns.length>12;
      if(trimmed)turns.shift();
      if(doc.hidden)ui.historyOnResume=true;
      else{
        appendTurn(turn,true);
        if(trimmed){ui.log.firstElementChild.remove();ui.log.firstElementChild.remove();}
        ui.log.scrollTop=ui.log.scrollHeight;
      }
    }
    async function ask(event,makeVariant=false){
      event?.preventDefault();
      const prompt=draft.trim()||(makeVariant?t('variant'):'');
      if(!current()||doc.hidden||!prompt||busy()||clip||imageWork)return;
      if(local){
        if(makeVariant||image||!hasDevice)return;
        if(prompt.length>maxPrompt){notice(t('tooLong'));return;}
        try{
          const lang=locale(language());
          const value=assistant.answer(prompt,lang,root.WOWChatMeasures?.convert);
          if(typeof value!=='string'||!value.trim()||value.length>4800)throw Error();
          addTurn({prompt,text:value,local:true,language:lang,checklist:/^[-•] /mu.test(value)});
          draft='';ui.question.value='';notice('');drawControls();
        }catch{notice(t('deviceFailed'));}
        return;
      }
      if(!online())return;
      if(makeVariant?(!image||!canCreateVariant()):(provider?.configured!==true||image&&!canAnalyze()))return;
      const webSearch=provider.webSearchConfigured===true&&useWeb;
      const selectedModel=models.some(item=>item.key===modelKey)?modelKey:'';
      const boundary=turns.findLastIndex(turn=>!turn.generatedImage&&turn.modelKey!==selectedModel);
      const history=webSearch||makeVariant?[]:turns.slice(boundary+1).filter(turn=>!turn.generatedImage).slice(-maxTurns).flatMap(turn=>[
        {role:'user',text:turn.prompt.slice(0,maxHistoryText)},
        {role:'assistant',text:turn.text.slice(0,maxHistoryText)}
      ]);
      const payload={requestId:attempt?.id||root.crypto.randomUUID(),lang:String(language()).split('-')[0],message:prompt,history,webSearch};
      if(selectedModel)payload.modelKey=selectedModel;
      if(offersVoice()&&useVoice)payload.voiceReply=true;
      const encoder=new TextEncoder();
      while(history.length&&encoder.encode(JSON.stringify(payload)).byteLength>maxRequestBytes)history.splice(0,2);
      if(encoder.encode(JSON.stringify(payload)).byteLength>maxRequestBytes){notice(t('tooLong'));return;}
      if(image)payload.image=image;
      const signature=JSON.stringify([makeVariant,payload.lang,prompt,history,webSearch,!!payload.voiceReply,selectedModel]);
      if(attempt?.signature!==signature||attempt.image!==image)attempt={signature,image,id:root.crypto.randomUUID()};
      payload.requestId=attempt.id;
      const task=new AbortController();request=task;notice(t(makeVariant?'variantWorking':'replying'));drawControls();
      try{
        const {answer,speechCapability}=makeVariant
          ?await variant({requestId:payload.requestId,lang:payload.lang,message:prompt,image},task.signal)
          :await reply(payload,task.signal);
        if(!current()||request!==task)return;
        let generatedImage;
        if(makeVariant){
          const {mimeType,data}=answer??{};
          if(mimeType!=='image/jpeg'||typeof data!=='string'||data.length>699052||
             data.length%4!==0||!/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(data))throw Error(t('failed'));
          generatedImage='data:image/jpeg;base64,'+data;
        }else if(!answer?.text?.trim())throw Error(t('failed'));
        const turn={prompt,text:makeVariant?t('variantReady'):answer.text,language:payload.lang,modelKey:selectedModel,hasImage:!!payload.image,imagePreview:payload.image?imagePreview:null,
          generatedImage,webSearched:!makeVariant&&answer.webSearched===true,references:makeVariant?null:answer.references,
          speechCapability:typeof speechCapability==='string'&&speechCapability.length<=4096?speechCapability:null};
        addTurn(turn);
        draft='';useWeb=false;useVoice=false;attempt=null;clearImage();ui.question.value='';notice('');
        request=null;drawControls();
      }catch(error){
        if(current()&&request===task){
          if(root.WFChatWorkCenter?.isFinalProviderError(error?.code))attempt=null;
          notice(error?.message||t('failed'));
        }
      }
      finally{if(request===task){request=null;drawControls();}}
    }
    function stopWaiting(){
      const task=request||voiceRequest;request=null;voiceRequest=null;
      const restoreFocus=doc.activeElement===ui?.stop;
      task?.abort();notice(t('canceled'));drawControls();
      if(restoreFocus&&current()&&(!clip||!root.WFChat?.needsFieldTap?.()))(clip?ui.transcript:ui.submit).focus({preventScroll:true});
    }
    function reset(){
      if(!current()||busy())return;
      draft='';attempt=null;useWeb=false;useVoice=false;turns.length=0;clearClip();clearImage();
      ui.question.value='';notice('');drawHistory();drawControls();if(!root.WFChat?.needsFieldTap?.())ui.question.focus();
    }
    function copyConversation(){
      if(!current()||!turns.length||!root.navigator.clipboard?.writeText)return;
      const transcript=turns.map(turn=>[t('you'),turn.prompt,t('mark'),turn.text].join('\n')).join('\n\n');
      return copyText(transcript,'copied');
    }
    async function copyText(value,success){
      if(!current())return;
      const origin=ui;
      try{
        await root.navigator.clipboard.writeText(value);
        if(ui===origin)notice(t(success));
      }catch{if(ui===origin)notice(t('copyFailed'));}
    }
    function stopSpeech(){
      const old=speech;speech=null;
      if(old?.kind==='device')synthesis.cancel();else old?.controller.abort();
    }
    function readReply(turn){
      if(!current()||doc.hidden)return;
      if(speech?.kind==='device'&&speech.turn===turn){stopSpeech();notice('');drawControls();return;}
      if(!deviceVoice||turn.language!==locale(language())||request||voiceRequest||recorder||recordAttempt||dictation)return;
      const settings=root.WFVoiceLoudness?.markPreferences?.();
      if(!readingVolume||settings&&(!settings.speechEnabled||!settings.speechVolume)){notice(t('readMuted'));return;}
      stopSpeech();
      const utterance=new root.SpeechSynthesisUtterance(turn.text);
      utterance.voice=deviceVoice;utterance.lang=deviceVoice.lang;utterance.volume=(settings?.speechVolume??1)*readingVolume;
      const task={turn,kind:'device',utterance,started:false};speech=task;
      const finish=(failed=false)=>{
        if(speech!==task)return;
        speech=null;if(failed)notice(t('readFailed'));drawControls();
      };
      utterance.onstart=()=>{if(speech===task){task.started=true;drawControls();}};
      utterance.onend=()=>finish();utterance.onerror=()=>finish(true);
      notice('');drawControls();
      try{synthesis.speak(utterance);}catch{finish(true);}
    }
    async function listenTo(turn){
      if(!current()||doc.hidden||!speak||!turn.speechCapability)return;
      if(speech?.kind==='mark'&&speech.turn===turn){stopSpeech();notice('');drawControls();return;}
      if(!online()||provider?.voiceConfigured!==true||request||voiceRequest||recorder||recordAttempt||dictation)return;
      stopSpeech();
      const task={turn,kind:'mark',controller:new AbortController(),started:false};speech=task;
      notice(t('voicePreparing'));drawControls();
      try{
        await speak(turn.speechCapability,{signal:task.controller.signal,onStart:()=>{
          if(current()&&speech===task){task.started=true;notice('');drawControls();}
        }});
      }catch(error){
        if(current()&&speech===task)notice(t(error?.message==='VOICE_MUTED'?'voiceMuted':'playbackFailed'));
      }finally{if(speech===task){speech=null;drawControls();}}
    }
    function finishRecording(keep){
      if(!recorder)return;
      const item=recorder;
      item.keep=keep;clearTimeout(item.timer);
      if(!keep)recorder=null;
      if(item.device.state!=='inactive')item.device.stop();
      stopTracks(item.stream);
      drawControls();
    }
    async function startRecording(){
      if(!current()||doc.hidden||!canRecord()||busy()||clip)return;
      const attempt={},origin=ui;let stream;
      recordAttempt=attempt;notice(t('recordOpening'));drawControls();
      try{
        stream=await root.navigator.mediaDevices.getUserMedia({audio:true,video:false});
        if(!current()||recordAttempt!==attempt||doc.hidden)return;
        const mime=root.WFChatCore?.recorderType(root.MediaRecorder,'audio');
        const device=new root.MediaRecorder(stream,mime?{mimeType:mime,audioBitsPerSecond:48000}:{audioBitsPerSecond:48000});
        const item={device,stream,chunks:[],bytes:0,keep:false,timer:null};
        recorder=item;
        device.ondataavailable=({data})=>{
          if(recorder!==item||!data.size)return;
          item.bytes+=data.size;
          if(item.bytes>maxRecordingBytes){finishRecording(false);notice(t('recordFailed'));return;}
          item.chunks.push(data);
        };
        device.onstop=()=>{
          stopTracks(stream);clearTimeout(item.timer);
          if(recorder!==item)return;
          recorder=null;
          if(!current()||origin!==ui||!item.keep)return;
          const type=(device.mimeType||item.chunks[0]?.type||'').split(';')[0];
          if(!item.bytes||!['audio/webm','audio/mp4','audio/ogg'].includes(type))notice(t('recordFailed'));
          else{
            const blob=new Blob(item.chunks,{type});clip={blob,url:root.URL.createObjectURL(blob)};
            notice(doc.hidden?t('clipPaused'):'');
          }
          drawControls();
          if(clip&&!doc.hidden&&!root.WFChat?.needsFieldTap?.())ui.transcript.focus({preventScroll:true});
        };
        device.onerror=()=>{if(recorder===item){finishRecording(false);notice(t('recordFailed'));}};
        device.start(250);item.timer=setTimeout(()=>{if(recorder===item)finishRecording(true);},maxRecordingMs);
        notice(t('recordActive'));
      }catch{if(current()&&recordAttempt===attempt){finishRecording(false);notice(t('recordFailed'));}}
      finally{
        if(recorder?.stream!==stream)stopTracks(stream);
        if(recordAttempt===attempt){recordAttempt=null;drawControls();if(recorder)ui.finish.focus({preventScroll:true});}
      }
    }
    async function transcribeClip(){
      if(!current()||doc.hidden||!online()||!canRecord()||busy()||!clip)return;
      const raw=clip,task=new AbortController();voiceRequest=task;notice(t('transcribing'));drawControls();
      try{
        const result=raw.transcript||await transcribe(raw.blob,task.signal);
        if(!current()||voiceRequest!==task||clip!==raw)return;
        const transcript=result?.text?.trim();if(!transcript)throw Error(t('voiceFailed'));
        raw.transcript=result;
        if(!useTranscript(transcript))return;
        if(offersVoice())useVoice=true;
        clearClip();
      }catch(error){if(current()&&voiceRequest===task)notice(error?.message||t('voiceFailed'));}
      finally{if(voiceRequest===task){voiceRequest=null;drawControls();}}
    }
    function discardClip(){if(current()&&!voiceRequest){clearClip();notice('');drawControls();if(!root.WFChat?.needsFieldTap?.())ui.question.focus();}}
    function visibilityChanged(){
      if(!ui)return;
      if(!current()){unmount();return;}
      if(!doc.hidden){drawControls();return;}
      ui.samplePlayer.pause();
      ui.audio.pause();
      const micActive=recordAttempt||recorder&&!recorder.keep||dictation||nativeTask?.action==='listen';
      recordAttempt=null;
      endNative(true);
      stopDictation(true);
      if(!recorder?.keep)finishRecording(false);
      if(voiceRequest){voiceRequest.abort();voiceRequest=null;}
      stopSpeech();
      if(clip)notice(t('clipPaused'));
      else if(micActive)notice(t('micPaused'));
      drawControls();
    }
    function connectionChanged(){
      if(!current()||local)return;
      if(online()){checkStatus();return;}
      const pending=[statusRequest,request,voiceRequest];
      statusRequest=null;request=null;voiceRequest=null;
      for(const task of pending)task?.abort();
      if(!speech?.started&&speech?.kind!=='device')stopSpeech();
      notice(t('offline'));drawControls();
    }
    function unmount(keepConversation=false){
      if(!keepConversation){
        deviceTurns.length=cloudTurns.length=0;draft=deviceDraft=cloudDraft='';attempt=null;modelKey='';
        local=hasDevice;turns=local?deviceTurns:cloudTurns;
      }
      if(!ui)return;
      const {dialog,restoreUnderlay,samplePlayer}=ui;ui=null;
      endNative(true);
      if(nativeSpeech)nativeSpeech.onmessage=null;
      synthesis?.removeEventListener?.('voiceschanged',refreshDeviceVoice);deviceVoice=null;
      viewport?.removeEventListener('resize',fitKeyboard);viewport?.removeEventListener('scroll',fitKeyboard);
      statusRequest?.abort();statusRequest=null;request?.abort();request=null;voiceRequest?.abort();voiceRequest=null;
      samplePlayer.pause();
      recordAttempt=null;stopDictation(true);dictationLanguage=null;dictationSetup=null;finishRecording(false);stopSpeech();clearClip();clearImage();provider=null;models=[];useWeb=false;useVoice=false;
      if(dialog.open)dialog.close?.();dialog.remove();restoreUnderlay?.();
      if(opener?.isConnected)opener.focus({preventScroll:true});opener=null;
    }
    function close(){unmount();}
    function fitKeyboard(){
      if(!ui||!viewport)return;
      const keyboard=[ui.question,ui.taskInput].includes(doc.activeElement)&&viewport.scale===1&&root.innerHeight-viewport.height>100;
      for(const [property,value] of [['top',viewport.offsetTop],['height',Math.floor(viewport.height)]]){
        if(keyboard)ui.dialog.style.setProperty('--wf-chat-cloud-'+property,`${value}px`);
        else ui.dialog.style.removeProperty('--wf-chat-cloud-'+property);
      }
    }
    function showAssistant(dialog){
      if(!androidHost&&typeof dialog.showModal==='function'){
        try{dialog.showModal();return;}catch{/* Fall through if the native dialog cannot open. */}
      }
      // Android's native Back bridge recognizes dialog[open]. Keep that contract
      // while drawing this surface in the app's normal rendering layer.
      doc.body.append(dialog);
      const inerted=[];
      for(const sibling of doc.body.children){
        if(sibling===dialog||sibling.hasAttribute('inert'))continue;
        sibling.setAttribute('inert','');inerted.push(sibling);
      }
      ui.restoreUnderlay=()=>{for(const sibling of inerted)sibling.removeAttribute('inert');};
      dialog.dataset.embedded='';
      dialog.setAttribute('aria-modal','true');
      dialog.setAttribute('open','');
      dialog.addEventListener('keydown',event=>{
        if(event.defaultPrevented)return;
        if(event.key==='Escape'){event.preventDefault();if(ui.settingsVisible)ui.openSettings(false);else close();return;}
        if(event.key!=='Tab')return;
        const targets=Array.from(dialog.querySelectorAll('button,input,textarea,select,summary,[href],[tabindex]'))
          .filter(node=>node.tabIndex>=0&&!node.matches(':disabled')&&node.getClientRects().length);
        const first=targets[0],last=targets.at(-1);
        if(event.shiftKey&&doc.activeElement===first&&last){event.preventDefault();last.focus();}
        if(!event.shiftKey&&doc.activeElement===last&&first){event.preventDefault();first.focus();}
      });
    }
    function prepareVoiceTools(){
      if(!current()||doc.hidden||ui.voicePrepared)return;
      ui.voicePrepared=true;
      synthesis?.addEventListener?.('voiceschanged',refreshDeviceVoice);
      // Some embedded browsers expose a speech API without the device service.
      // Opening the assistant must not start a recognizer or query language packs.
      ui.mayDictate=typeof Recognition?.available==='function'&&!!Recognition.prototype&&
        'processLocally' in Recognition.prototype&&!!dictationLanguages[locale(language())];
      refreshDeviceVoice();drawControls();
    }
    function open(){
      if(disposed||signal?.aborted||!allowed()||!host.isConnected||!host.getClientRects().length)return false;
      if(ui?.dialog.open)return true;
      opener=doc.activeElement;
      const dialog=el('dialog',null,'wf-chat-cloud');dialog.setAttribute('aria-label',t('title'));dialog.dir=String(language()).split('-')[0]==='ar'?'rtl':'ltr';
      const header=el('header',null,'wf-chat-cloud-header');
      const face=el('img');face.src=root.WOWChatBrand?.icon||root.WFMarkSectionIcons?.artwork?.('chat')||'/assets/mark-face.svg';face.alt='';face.width=36;face.height=36;
      face.dataset.markMascot='chat';
      const heading=el('div',null,'wf-chat-cloud-heading');heading.append(el('h2',t('title')),el('p',t('developer')));
      const dismiss=button(icon?'':t('close'),close,'wf-chat-cloud-close');dismiss.setAttribute('aria-label',t('close'));if(icon)dismiss.append(icon('close'));
      const settingsButton=button(icon?'':'⚙',()=>openSettings(!ui.settingsVisible),'wf-chat-cloud-settings-button');
      settingsButton.setAttribute('aria-label',t('settingsTitle'));
      settingsButton.setAttribute('aria-expanded','false');
      settingsButton.setAttribute('aria-controls','wf-chat-cloud-settings');
      if(icon)settingsButton.append(icon('assistantSettings'));
      header.append(face,heading,settingsButton,dismiss);
      const intro=el('div',null,'wf-chat-cloud-intro');
      const tools=el('div',null,'wf-chat-cloud-conversation-tools');
      const resetButton=button(t('clear'),reset);
      const copy=button(t('copy'),copyConversation);copy.hidden=!root.navigator.clipboard?.writeText;
      if(icon){resetButton.prepend(icon('direct'));copy.prepend(icon('document'));}
      tools.append(resetButton,copy);
      const hint=el('p',t('intro'));hint.id='wf-chat-assistant-scope';
      const onDevice=button(t('device'),()=>chooseMode(true)),inCloud=button(t('cloud'),()=>chooseMode(false));
      if(hasDevice){
        const modes=el('div',null,'wow-assistant-modes');
        modes.setAttribute('role','group');modes.setAttribute('aria-label',t('route'));
        modes.append(onDevice,inCloud);intro.append(modes);
      }
      intro.append(hint);
      const conversation=el('div',null,'wf-chat-cloud-conversation');
      const log=el('div',null,'wf-chat-cloud-log');log.setAttribute('role','log');log.setAttribute('aria-label',t('title'));log.tabIndex=0;
      const suggestions=el('section',null,'wf-chat-cloud-suggestions');
      function showStarters(){
        hint.textContent=t(local?'deviceIntro':'intro');
        question.placeholder=local?t('deviceAsk'):'';
        question.spellcheck=!local;
        question.setAttribute('autocomplete',local?'off':'on');
        question.setAttribute('aria-describedby',local?hint.id:textConsent.id);
        suggestions.setAttribute('aria-label',t('starters'));
        const heading=el('h3',t(local?'deviceWelcome':'starters'));
        if(local){
          const badge=el('img');badge.src=root.WOWChatBrand?.icon||'/chat/icon-192.png?v=624';badge.alt='';badge.width=80;badge.height=80;
          heading.prepend(badge);
        }
        suggestions.replaceChildren(heading);
        const starters=local?[['deviceSummary','document'],['deviceTasks','sent'],['deviceMeasure','order'],['deviceHelp','voice']]:
          [['schedule','clock'],['translation','direct'],['learn','document'],['write','document']];
        for(const [key,shape] of starters){
          const suggestion=button(t(key),()=>{
            if(!current()||busy()||draft.trim())return;
            draft=t(key+'Draft')+(['deviceSummary','deviceTasks'].includes(key)?'\n':'');
            question.value=draft;if(!root.WFChat?.needsFieldTap?.())question.focus({preventScroll:true});drawControls();
          });
          if(icon)suggestion.prepend(icon(shape));
          suggestions.append(suggestion);
        }
      }
      function chooseMode(useDevice){
        if(!current()||local===useDevice||!hasDevice||busy()||clip||image||imageWork||doc.hidden)return;
        // Each mode owns its history and unsent text. Never forward a private draft on reconnect.
        if(local)deviceDraft=draft;else cloudDraft=draft;
        statusRequest?.abort();statusRequest=null;provider=null;models=[];useWeb=useVoice=false;
        local=useDevice;turns=local?deviceTurns:cloudTurns;draft=local?deviceDraft:cloudDraft;
        question.value=draft;notice('');showStarters();drawHistory();drawControls();
        if(!local)checkStatus();
      }
      const tasksPanel=el('details',null,'wf-chat-cloud-tasks');
      const taskForm=el('form'),taskInput=el('input'),tasksList=el('ul');
      taskInput.type='text';taskInput.dir='auto';taskInput.maxLength=160;
      taskInput.placeholder=t('taskPlaceholder');taskInput.setAttribute('aria-label',t('taskPlaceholder'));
      const taskAdd=el('button',t('taskAdd'));taskAdd.type='submit';
      taskForm.append(taskInput,taskAdd);
      taskForm.addEventListener('submit',event=>{
        event.preventDefault();
        const value=taskInput.value.trim();
        if(!current()||!value||tasks.length>=40)return;
        tasks.push({text:value,done:false});taskInput.value='';drawTasks();if(!root.WFChat?.needsFieldTap?.())taskInput.focus();
      });
      const tasksContent=el('div');tasksContent.append(taskForm,tasksList);
      tasksPanel.append(el('summary',t('todayTasks')),tasksContent);
      conversation.append(suggestions,log,tasksPanel);
      const form=el('form',null,'wf-chat-cloud-form');form.addEventListener('submit',ask);
      const modelField=el('label',null,'wf-chat-cloud-model'),modelSelect=el('select');
      modelField.hidden=true;modelField.append(el('span',t('model')),modelSelect);
      modelSelect.addEventListener('change',()=>{
        if(!current()||busy()||!models.some(item=>item.key===modelSelect.value))return;
        modelKey=modelSelect.value;drawControls();
      });
      const textConsent=el('p',null,'wf-chat-cloud-consent');textConsent.id='wf-chat-cloud-text-consent';textConsent.hidden=true;
      const label=el('label',null,'wf-chat-cloud-question');
      const question=el('textarea');question.maxLength=maxPrompt;question.rows=2;question.dir='auto';question.dataset.wfNativeKeyboard='';question.value=draft;
      question.setAttribute('aria-describedby',textConsent.id);
      label.append(el('span',t('question')),question);
      question.addEventListener('input',()=>{draft=question.value;drawControls();});
      const webField=el('div',null,'wf-chat-cloud-web-options'),webLabel=el('label',null,'wf-chat-cloud-web'),web=el('input');
      const webHint=el('p',t('webHint'),'wf-chat-cloud-web-hint');webHint.id='wf-chat-cloud-web-hint';
      web.type='checkbox';web.setAttribute('aria-describedby',webHint.id);webField.hidden=true;
      webLabel.append(web,el('span',t('web')));webField.append(webLabel,webHint);
      web.addEventListener('change',()=>{useWeb=web.checked;});
      const voiceField=el('div'),voiceLabel=el('label',null,'wf-chat-cloud-web'),voiceOption=el('input');
      const spokenHint=el('p',t('spokenConsent'),'wf-chat-cloud-web-hint');spokenHint.id='wf-chat-cloud-spoken-hint';
      voiceOption.type='checkbox';voiceOption.setAttribute('aria-describedby',spokenHint.id);
      voiceLabel.append(voiceOption,el('span',t('spoken')));voiceField.append(voiceLabel,spokenHint);voiceField.hidden=true;
      voiceOption.addEventListener('change',()=>{useVoice=voiceOption.checked;});
      const voice=el('div',null,'wf-chat-cloud-voice');
      const start=button('',()=>nativeSpeech?playOrListenNative('listen'):
        dictationLanguage||ui.mayDictate&&!canRecord()?requestDictation(false):startRecording(),'wf-chat-cloud-mic');
      if(nativeSpeech)start.dataset.markPersonalMic='';
      if(icon)start.append(icon('voice'));start.append(el('span',t('record')));
      const finish=button(t('recordStop'),finishMic,'wf-chat-cloud-mic-stop');if(icon)finish.prepend(icon('stop'));
      const voiceUnavailable=el('p',t('recordUnavailable'));
      const setupDictationButton=button(t('enableDictation'),()=>requestDictation(true));
      const preview=el('div',null,'wf-chat-cloud-preview');
      const audio=el('audio');audio.controls=true;audio.preload='metadata';audio.setAttribute('aria-label',t('review'));
      const transcript=button(t('transcribe'),transcribeClip),discard=button(t('discard'),discardClip);
      const voiceConsent=el('p',null,'wf-chat-cloud-consent');voiceConsent.id='wf-chat-cloud-recording-consent';
      transcript.setAttribute('aria-describedby',voiceConsent.id);
      if(icon){transcript.prepend(icon('document'));discard.prepend(icon('close'));}
      const reviewActions=el('div',null,'wf-chat-cloud-actions');reviewActions.append(transcript,discard);
      preview.append(audio,voiceConsent,reviewActions);voice.append(voiceUnavailable,setupDictationButton);
      const markVoiceStatus=el('p',t('markVoiceUnavailable'),'wf-chat-cloud-consent');
      const settings=el('section',null,'wf-chat-cloud-settings');
      settings.id='wf-chat-cloud-settings';settings.hidden=true;
      const settingsTitle=el('h3',t('settingsTitle'));
      settingsTitle.tabIndex=-1;
      const leaveSettings=button(t('backToChat'),()=>openSettings(false));
      const volume=el('label',null,'wf-chat-cloud-volume'),slider=el('input'),percent=el('output');
      slider.type='range';slider.min='0';slider.max='100';slider.step='5';slider.value=String(Math.round(readingVolume*100));
      percent.value=slider.value+'%';
      volume.append(el('span',t('readingVolume')),slider,percent);
      slider.addEventListener('input',()=>{
        readingVolume=Number(slider.value)/100;
        percent.value=slider.value+'%';
        syncSampleVolume();
        if(speech?.kind==='device'||nativeTask?.action==='read'){stopSpeech();endNative(true);notice('');drawControls();}
      });
      const profile=root.WFMarkVoiceProfile;
      const sample=el('a',t('sampleDownload'),'wf-chat-cloud-sample');
      const samplePlayer=el('audio');
      samplePlayer.className='wf-chat-cloud-sample-player';samplePlayer.controls=true;samplePlayer.preload='none';samplePlayer.volume=readingVolume;
      samplePlayer.setAttribute('aria-label',t('sampleListen'));
      samplePlayer.addEventListener('play',()=>{
        if(!current()||busy()){
          samplePlayer.pause();
          return;
        }
        syncSampleVolume();
      });
      function syncSampleVolume(){
        const preferences=root.WFVoiceLoudness?.markPreferences?.();
        samplePlayer.volume=(preferences?.speechVolume??1)*readingVolume;
        if(preferences?.speechEnabled===false||!samplePlayer.volume)samplePlayer.pause();
      }
      if(profile?.id==='mark-original-syrian-v1'&&profile.reference?.path==='assets/robot-identity/ar.mp3'){
        sample.href='/'+profile.reference.path;sample.download=root.WOWChatBrand?.standalone?'WOW-Robot-Voice-AR.mp3':'Mark-Voice-AR.mp3';
      }else sample.hidden=samplePlayer.hidden=true;
      if(!sample.hidden)samplePlayer.src=sample.href;
      settings.append(settingsTitle,modelField,volume,voiceField,voice,markVoiceStatus,samplePlayer,sample,webField,textConsent,tools,leaveSettings);
      function openSettings(show){
        if(!current())return;
        ui.settingsVisible=show;
        settings.hidden=!show;intro.hidden=conversation.hidden=form.hidden=show;
        if(show)settings.insertBefore(feedback,leaveSettings);
        else{samplePlayer.pause();form.append(feedback);}
        settingsButton.setAttribute('aria-expanded',String(show));
        if(show)settingsTitle.focus();else settingsButton.focus({preventScroll:true});
      }
      const imageFile=el('input');imageFile.type='file';imageFile.accept=[...photoTypes,'.heic','.heif'].join(',');imageFile.hidden=true;
      imageFile.addEventListener('change',attachImage);
      const imagePick=button(t('image'),()=>imageFile.click());
      if(icon)imagePick.prepend(icon('gallery'));
      const makeVariant=button(t('variant'),()=>ask(null,true));
      makeVariant.hidden=true;
      const imageReview=el('div',null,'wf-chat-cloud-attachment');
      const imageThumb=el('img');imageThumb.alt=t('imageAlt');imageThumb.decoding='async';
      const imageRemove=button(t('imageRemove'),()=>{clearImage();drawControls();if(!root.WFChat?.needsFieldTap?.())question.focus();});
      const imageNote=el('div'),imageCaption=el('strong'),imageCloudNote=el('p');
      imageNote.append(imageCaption,imageCloudNote);
      const enhance=button(t('photoLocal'),enhancePhoto);enhance.hidden=true;
      imageReview.append(imageThumb,imageNote,imageRemove);
      const actions=el('div',null,'wf-chat-cloud-actions'),slot=el('div',null,'wf-chat-cloud-submit-slot');
      const submit=el('button',t('ask'),'wf-chat-cloud-ask');submit.type='submit';
      const stop=button(t('stop'),stopWaiting),retry=button(t('retry'),checkStatus);
      if(icon){submit.prepend(icon('send'));stop.prepend(icon('stop'));retry.prepend(icon('retry'));}
      slot.append(submit,stop);actions.append(start,finish,imagePick,enhance,makeVariant,slot,retry);
      const feedback=el('p',null,'wf-chat-cloud-feedback');feedback.setAttribute('role','status');
      form.append(label,preview,imageFile,imageReview,actions,feedback);dialog.append(header,intro,conversation,form,settings);
      ui={dialog,onDevice,inCloud,openSettings,settingsVisible:false,samplePlayer,question,submit,stop,web,webField,webHint,log,voice,start,finish,preview,audio,transcript,discard,voiceUnavailable,
        reset:resetButton,retry,feedback,suggestions,copy,voiceField,voiceOption,modelField,modelSelect,textConsent,voiceConsent,
        markVoiceStatus,imageFile,imagePick,imageReview,imagePreview:imageThumb,imageRemove,imageCaption,imageCloudNote,enhance,makeVariant,tasksPanel,tasksList,taskInput,taskAdd,
        installDictation:setupDictationButton};
      if(nativeSpeech)nativeSpeech.onmessage=onNativeSpeech;
      dialog.addEventListener('cancel',event=>{event.preventDefault();if(ui.settingsVisible)openSettings(false);else close();});
      dialog.addEventListener('close',()=>{if(ui?.dialog===dialog)close();});
      host.append(dialog);showAssistant(dialog);dismiss.focus({preventScroll:true});
      viewport?.addEventListener('resize',fitKeyboard);viewport?.addEventListener('scroll',fitKeyboard);
      dialog.addEventListener('focusin',fitKeyboard);dialog.addEventListener('focusout',()=>queueMicrotask(fitKeyboard));
      showStarters();drawHistory();drawTasks();drawControls();
      checkStatus();if(!androidHost)prepareVoiceTools();
      return true;
    }
    function shortcut(event){
      if(event.defaultPrevented||event.repeat||!event.ctrlKey||event.altKey||event.shiftKey||event.metaKey||event.key.toLowerCase()!=='i'||!allowed())return;
      if(event.composedPath().some(node=>node.matches?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')))return;
      if(ui?.dialog.open){event.preventDefault();close();}
      else if(open())event.preventDefault();
    }
    function dispose(){
      if(disposed)return;disposed=true;close();turns.length=0;tasks.length=0;draft='';attempt=null;
      doc.removeEventListener('keydown',shortcut);doc.removeEventListener('visibilitychange',visibilityChanged);signal?.removeEventListener('abort',dispose);
      root.removeEventListener('online',connectionChanged);root.removeEventListener('offline',connectionChanged);
    }
    doc.addEventListener('keydown',shortcut);doc.addEventListener('visibilitychange',visibilityChanged);
    root.addEventListener('online',connectionChanged);root.addEventListener('offline',connectionChanged);
    signal?.addEventListener('abort',dispose,{once:true});
    if(signal?.aborted)dispose();
    return Object.freeze({open,close,isOpen:()=>!!ui?.dialog.open,refresh:drawControls,updateLanguage(){if(ui?.dialog.open){unmount(true);if(!open())close();}},dispose});
  }
  root.WFChatCloudBotView=Object.freeze({create,text});
})(globalThis);
