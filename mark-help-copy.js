/* Static teaching copy. No account, order, message or recording data is read here. */
(function(root,factory){
  'use strict';
  if(typeof module==='object' && module.exports) module.exports=factory();
  else root.WFMarkHelpCopy=factory();
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const locales=['ar','en','tr','fr','ru'];
  // Title, purpose, explanation, next step. Each row is a complete locale.
  const guides={
    onboarding:[
      ['أول خطوة','شو بدك تعمل اليوم؟ اختار موضوع من الدليل لتشوف من وين تبلّش.','المالك بيضبط إعدادات الشركة، وكل موظف بيشوف الأقسام المسموحة لحسابه.','إذا وصل طلب جديد، جهّز الموديل والكمية قبل ما تفتح الطلب.'],
      ['Getting started','Choose the job you want to do from the topic list.','The owner sets up the workspace. Each worker sees the sections their account can use.','For a new order, have the model and requested quantity ready.'],
      ['İlk adım','Konu listesinden yapmak istediğiniz işi seçin.','İşletme sahibi çalışma alanını kurar. Her çalışan yetkili olduğu bölümleri görür.','Yeni sipariş için modeli ve istenen miktarı hazırlayın.'],
      ['Premiers pas','Choisissez dans la liste le travail que vous souhaitez accomplir.','Le propriétaire configure l’espace de travail. Chaque personne voit les rubriques accessibles avec son compte.','Pour une nouvelle commande, préparez le modèle et la quantité demandée.'],
      ['С чего начать','Выберите в списке то, что хотите сделать.','Владелец настраивает рабочее пространство. Сотрудник видит разделы, доступные его аккаунту.','Для нового заказа подготовьте модель и нужное количество.']
    ],
    cad:[
      ['تصميم الأثاث','ارسم لوح أو دائرة أو محيط مغلق، أو بلّش بقالب أثاث. حرّك القطعة بإيدك أو اكتب مكانها وأبعادها بالملّيمتر.','حدّد الكمية والمادة لكل قطعة. ملف المشروع بيحفظ هالتفاصيل، وملف DXF بيتبادل شكل كل قطعة. إذا ملف الاستيراد بلا وحدة، اختار وحدته الأصلية.','راجع مساحة كل مادة. إذا عندك صلاحية تجهيز وصفة الموديل، اختار الموديل والمواد وافتح الوصفة للمراجعة.'],
      ['Furniture CAD','Draw a panel, circle or closed outline, or start from a furniture template. Drag a part or enter its position and dimensions in millimetres.','Set each part’s quantity and material. Save the editable project to keep those details. DXF exchanges one outline per distinct part. Choose the source unit when importing a unitless file.','Review the area for each material. If you can prepare recipes, choose the model and catalog materials, then open the recipe for review.'],
      ['Mobilya CAD','Panel, daire veya kapalı kontur çizin ya da bir mobilya şablonuyla başlayın. Parçayı sürükleyin veya konumunu ve ölçülerini milimetre olarak girin.','Her parçanın adet ve malzemesini belirtin. Bu bilgileri düzenlenebilir proje dosyasında saklayın. DXF her farklı parçanın konturunu aktarır. Dosyada birim yoksa kaynak birimini seçin.','Malzemelerin alanlarını inceleyin. Reçete hazırlama yetkiniz varsa modeli ve katalog malzemelerini seçip reçeteyi incelemeye açın.'],
      ['CAO mobilier','Dessinez un panneau, un cercle ou un contour fermé, ou partez d’un modèle de mobilier. Déplacez une pièce ou saisissez sa position et ses dimensions en millimètres.','Indiquez la quantité et le matériau de chaque pièce. Enregistrez le projet modifiable pour les conserver. Le DXF échange un contour par pièce distincte. Précisez l’unité source si le fichier importé n’en indique aucune.','Vérifiez la surface par matériau. Si vous pouvez préparer une nomenclature, choisissez le modèle et les matériaux du catalogue, puis ouvrez la nomenclature pour vérification.'],
      ['САПР мебели','Начните с шаблона мебели или начертите панель, круг или замкнутый контур. Переместите деталь или введите положение и размеры в миллиметрах.','Задайте количество и материал для каждой детали и сохраните редактируемый проект. DXF передаёт по одному контуру каждого вида детали. Если в исходном файле отсутствуют единицы, укажите их при импорте.','Проверьте расход по каждому материалу. Если у вас есть право готовить спецификации, выберите модель и материалы каталога и откройте спецификацию на проверку.']
    ],
    workflowDesign:[
      ['رسم سير العمل','رتّب مين بيعمل شو من وقت وصول الطلب لحدّ نهاية الشغل.','لكل مرحلة اسم ومسؤول. حرّكها على اللوحة أو استعمل القائمة. الأسهم هي اللي بتحدّد ترتيب التنفيذ.','اختَر حدث البداية، وصّل المراحل، وجرّب المعاينة قبل النشر.'],
      ['Design a workflow','Map who does what from the moment an order arrives.','Give each task a name and a recipient. Move stages on the canvas or use the list. Arrows set the order of work.','Choose the start event, connect the stages and preview the path before publishing.'],
      ['İş akışı tasarlama','Sipariş geldiğinde kimin hangi işi yapacağını belirleyin.','Her göreve bir ad ve alıcı verin. Aşamaları tuvalde taşıyabilir veya listeyi kullanabilirsiniz. Yön okları iş sırasını belirler.','Başlangıç olayını seçin, aşamaları bağlayın ve yayımlamadan önce önizleyin.'],
      ['Concevoir un processus','Indiquez qui fait quoi dès la réception d’une commande.','Nommez chaque tâche et choisissez son destinataire. Déplacez les étapes sur le canevas ou dans la liste. Les flèches fixent leur ordre.','Choisissez le déclencheur, reliez les étapes et vérifiez le parcours en aperçu avant de publier.'],
      ['Настройка процесса','Укажите, кто и что делает после поступления заказа.','Назовите задачи и выберите исполнителей. Этапы можно перемещать на схеме или менять через список. Стрелки задают порядок работы.','Выберите событие запуска, соедините этапы и проверьте путь в предпросмотре перед публикацией.']
    ],
    workflowRules:[
      ['قواعد القرار','مرحلة القرار بتختار طريق واحد حسب حالة المواد.','الشروط بتتنفّذ بالترتيب. فيك تحوّل الطلب للمراجعة إذا في مادة معلّقة، وتترك آخر طريق للحالات الباقية.','جرّب حالة فيها مواد معلّقة وحالة موادها مكتملة، وتتبّع السهم بكل معاينة.'],
      ['Decision rules','A decision sends work down one path based on material facts.','The first matching condition wins. For example, send incomplete material mappings to a reviewer. Put the remaining cases on the final fallback path.','Preview an order with a missing material link and one with complete materials. Follow each path.'],
      ['Karar kuralları','Bir karar, malzeme durumuna göre işi tek bir yola yönlendirir.','İlk eşleşen koşul uygulanır. Eksik malzeme bağlantılarını incelemeye gönderin. Kalan durumlar için son bir yol bırakın.','Bağlantısı eksik ve malzemeleri tam iki örneği önizleyip yolları izleyin.'],
      ['Règles de décision','Une décision oriente le travail selon l’état des matières.','La première condition remplie détermine le chemin. Envoyez par exemple un lien matière manquant en révision et gardez le dernier chemin pour les autres cas.','Prévisualisez une commande incomplète puis une commande complète et suivez chaque parcours.'],
      ['Правила перехода','Решение выбирает один путь по состоянию материалов.','Срабатывает первое выполненное условие. Например, направьте заказ с непривязанным материалом на проверку. Последний путь оставьте для остальных случаев.','Проверьте два примера в предпросмотре — с пропущенной и с заполненной привязкой.']
    ],
    materials:[
      ['وصفة الموديل','الوصفة بتحدّد المواد اللازمة لإنتاج كمية معلومة من موديل معيّن.','حدّد النسخة والناتج ووحدته، واربط كل مكوّن بمادة من الدليل بنفس الوحدة. ممكن تخصّص وصفة لسطر واحد من الطلب.','راجع كمية كل مكوّن واعتمد الوصفة بعد ما تتأكد من الناتج.'],
      ['Model recipes','A recipe lists the materials needed to produce a known quantity of one model.','Choose the variant, yield and yield unit. Link each component to its catalog material in the same unit. An order-specific recipe can apply to a single line.','Check the component quantities and yield before accepting the recipe.'],
      ['Model reçeteleri','Reçete, belirli miktarda model üretmek için gereken malzemeleri gösterir.','Varyantı, üretim miktarını ve birimini seçin. Her bileşeni aynı birimde katalog malzemesine bağlayın. Siparişe özel reçete tek satıra uygulanabilir.','Reçeteyi onaylamadan önce bileşen miktarlarını ve çıktıyı kontrol edin.'],
      ['Recettes de modèle','Une recette indique les matières nécessaires à une quantité donnée d’un modèle.','Choisissez la variante, le rendement et son unité. Reliez chaque composant à une matière du catalogue dans la même unité. Une recette spéciale peut viser une seule ligne de commande.','Vérifiez les quantités et le rendement avant de valider la recette.'],
      ['Рецептура модели','Рецептура задаёт расход материалов на указанное количество изделий одной модели.','Выберите вариант, объём выпуска и единицу. Свяжите каждый компонент с материалом каталога в той же единице. Особую рецептуру можно применить к одной строке заказа.','Проверьте расход и объём выпуска перед утверждением.']
    ],
    materialTotals:[
      ['إجمالي المواد','شوف قديش بدك من كل مادة للطلبات المحددة.','كنبتين بستة أمتار ونص لكل وحدة وموديل بتمان أمتار من نفس القماش بيحتاجوا ٢١ متر. كل سطر بيبيّن حصته من الإجمالي.','راجع المواد المعلّقة لحالها. التوفّر بيضل مجهول إذا ما في رصيد مواد موثوق.'],
      ['Material totals','See how much of each material the selected orders require.','Two sofas at 6.5 m each and another model at 8 m need 21 m of the same fabric. Each source line shows its share.','Review unresolved lines separately. Availability stays unknown without a verified raw-material balance.'],
      ['Malzeme toplamları','Seçilen siparişlerin her malzemeden ne kadar gerektirdiğini görün.','Aynı kumaştan 6,5’er metre kullanan iki kanepe ve 8 metre kullanan bir model toplam 21 metre gerektirir. Her satırın payı görünür.','Çözümlenmemiş satırları inceleyin. Doğrulanmış hammadde bakiyesi yoksa kullanılabilir miktar bilinmez.'],
      ['Totaux des matières','Consultez les quantités nécessaires aux commandes sélectionnées.','Deux canapés à 6,5 m chacun et un modèle à 8 m demandent 21 m du même tissu. Chaque ligne garde sa part du total.','Vérifiez les lignes en suspens. La disponibilité reste inconnue sans solde de matières vérifié.'],
      ['Общие потребности','Посмотрите, сколько каждого материала нужно для выбранных заказов.','Два дивана по 6,5 м и ещё одна модель на 8 м требуют 21 м одной ткани. Видно, сколько приходится на каждую строку.','Проверьте неразрешённые строки. Без подтверждённого остатка сырья доступное количество неизвестно.']
    ],
    runs:[
      ['المهام ومتابعة الشغل','صندوق المهام بيعرض الشغل الموجّه لحسابك.','المهمة بتنتظر إكمالها، أما الإشعار فهو للعلم. إكمال المهمة بينقل سير العمل للخطوة التالية. الدفع والتسليم إلهم إجراءات مستقلة.','افتح المهمة، اقرأ المطلوب، واضغط إكمال بعد تنفيذ الشغل.'],
      ['Runs and inbox','Your inbox shows the workflow items addressed to you.','A task waits for completion. A notice is informational. Completing a task advances the workflow. Invoice payment and delivery have their own actions.','Open the task, read the request and mark it complete when the work is done.'],
      ['İşler ve gelen kutusu','Gelen kutunuz size yönlendirilen işleri gösterir.','Görev tamamlanmayı bekler. Bildirim bilgi verir. Görevi tamamlamak akışı ilerletir. Fatura ödemesi ve teslimat ayrı işlemlerdir.','Görevi açıp isteneni okuyun. İşi bitirdiğinizde tamamlayın.'],
      ['Suivi et boîte de réception','Votre boîte de réception affiche les éléments qui vous sont destinés.','Une tâche attend une action. Un avis informe. Terminer une tâche fait avancer le processus. Le paiement et la livraison ont leurs propres opérations.','Ouvrez la tâche, lisez la demande et terminez-la une fois le travail effectué.'],
      ['Процессы и входящие','Во входящих видны адресованные вам задачи и уведомления.','Задача ожидает выполнения. Уведомление служит для сведения. Завершение задачи продвигает процесс. Для оплаты и доставки есть отдельные действия.','Откройте задачу, прочитайте поручение и отметьте выполнение после окончания работы.']
    ],
    translation:[
      ['ترجمة أسماء الأقسام','اختَر مجال الشركة حتى تكون ترجمة اسم القسم مناسبة لمعناه.','المعاينة بتعرض التسمية لكل لغة ومصدرها. الاقتراحات الآلية بتعتمد على إعدادات المزوّد.','جرّب اسم قسم قصير وحدّد لغته الأصلية، وبعدين راجع النتيجة بكل لغة.'],
      ['Category translations','Choose the industry so a category name is translated in context.','The preview shows each language and the source of its label. Online suggestions depend on the configured provider.','Try one short category name, choose its source language and review the results.'],
      ['Kategori çevirileri','Kategori adının bağlama uygun çevrilmesi için sektörü seçin.','Önizleme her dilde etiketi ve kaynağını gösterir. Çevrimiçi öneriler yapılandırılmış sağlayıcıya bağlıdır.','Kısa bir kategori adı girin, kaynak dili seçin ve sonuçları inceleyin.'],
      ['Traduction des catégories','Choisissez le secteur pour traduire le nom d’une catégorie en contexte.','L’aperçu présente chaque langue et la provenance du libellé. Les suggestions en ligne dépendent du fournisseur configuré.','Testez un nom court, choisissez sa langue d’origine et vérifiez les résultats.'],
      ['Перевод категорий','Выберите отрасль, чтобы учесть контекст названия категории.','Предпросмотр показывает подпись на каждом языке и её источник. Сетевые предложения зависят от настройки сервиса.','Введите короткое название, выберите исходный язык и проверьте результаты.']
    ],
    invoices:[
      ['الفواتير والدفعات','الفاتورة بتجمع أصناف الطلب وكمياتها بحساب واحد.','حالة التصنيع مرتبطة بالشغل الفعلي، والدفعات بتنحفظ من إجراءات الدفع. راجع كل حالة من شاشتها.','قبل الحفظ تأكّد من الحساب والموديل والكمية والعملة.'],
      ['Invoices and payments','An invoice records the items and quantities for an account.','Manufacturing tracks the physical work. Payment actions record money received. Check each status in its own screen.','Before saving, verify the account, model, quantity and currency.'],
      ['Faturalar ve ödemeler','Fatura bir hesabın ürünlerini ve miktarlarını kaydeder.','Üretim fiziksel işi izler. Ödeme işlemleri tahsilatı kaydeder. Her durumu kendi ekranından kontrol edin.','Kaydetmeden önce hesabı, modeli, miktarı ve para birimini doğrulayın.'],
      ['Factures et paiements','Une facture enregistre les articles et quantités pour un compte.','La fabrication suit le travail physique. Les opérations de paiement enregistrent les sommes reçues. Chaque état se vérifie dans son écran.','Avant de sauvegarder, vérifiez le compte, le modèle, la quantité et la devise.'],
      ['Счета и платежи','В счёте фиксируют позиции и количества по контрагенту.','Производство отслеживает фактическую работу. Операции оплаты фиксируют поступление денег. Каждый статус проверяется в своём разделе.','Перед сохранением проверьте контрагента, модель, количество и валюту.']
    ],
    chat:[
      ['المحادثات','اختَر الغرفة أو المحادثة المناسبة قبل كتابة رسالتك.','الرسالة بتوصل ضمن المحادثة المختارة. الدعوة لمكالمة داخل البرنامج بتحتاج تجاوب الطرف التاني.','تأكّد من المشاركين وراجع نصّك قبل الإرسال.'],
      ['Chat and calls','Choose the intended room or conversation before composing.','A message belongs to the selected conversation. An in-app call invitation needs the other person to answer.','Check the participants and review your message before sending.'],
      ['Sohbet ve aramalar','Yazmadan önce doğru odayı veya konuşmayı seçin.','Mesaj seçilen konuşmaya gider. Uygulama içi aramada karşı tarafın daveti yanıtlaması gerekir.','Göndermeden önce katılımcıları ve mesajı kontrol edin.'],
      ['Discussions et appels','Choisissez la bonne conversation avant de rédiger.','Un message est destiné à la conversation sélectionnée. Un appel dans l’application demande une réponse de l’autre personne.','Vérifiez les participants et relisez votre message avant l’envoi.'],
      ['Чаты и звонки','Перед набором сообщения выберите нужную комнату или диалог.','Сообщение относится к выбранной беседе. На приглашение в звонок внутри программы должен ответить собеседник.','Проверьте участников и перечитайте сообщение перед отправкой.']
    ],
    devicePermissions:[
      ['أذونات الجهاز','المتصفح بيطلب إذنك لما تستخدم ميزة بدها كاميرا أو ميكروفون.','اسم الإذن مرتبط بالميزة اللي فتحتها. فيك تراجع الأذونات من إعدادات الموقع بالمتصفح.','ارجع للميزة واطلب الكاميرا أو الميكروفون بس لما تحتاجه.'],
      ['Device permissions','Your browser asks for permission when a feature needs the camera or microphone.','The requested device follows the feature you opened. Review permissions in the browser’s site settings.','Return to the feature and request the device when you need it.'],
      ['Cihaz izinleri','Bir özellik kamera veya mikrofon istediğinde tarayıcı izin sorar.','İstenen cihaz açılan özelliğe bağlıdır. İzinleri tarayıcının site ayarlarından inceleyin.','Özelliğe dönüp cihazı gerektiğinde isteyin.'],
      ['Autorisations de l’appareil','Votre navigateur demande une autorisation pour utiliser la caméra ou le microphone.','L’appareil demandé dépend de la fonction choisie. Vérifiez les autorisations dans les paramètres du site du navigateur.','Revenez à la fonction et demandez l’appareil au moment de l’utiliser.'],
      ['Разрешения устройства','Браузер запрашивает разрешение, когда функции нужна камера или микрофон.','Запрашиваемое устройство зависит от функции. Разрешения доступны в настройках сайта в браузере.','Вернитесь к функции и запросите устройство, когда оно понадобится.']
    ]
  };
  // Short guides also support permanent entry points outside the workflow workspace.
  Object.assign(guides,{
    platform:[
      ['إدارة المنصّة','من تطبيق الإدارة فيك تراجع الشركات وأوضاع الاشتراكات حسب صلاحيتك.','افتح الشركة المقصودة وتحقّق من هويتها قبل أي تعديل إداري.'],
      ['Platform administration','The administration app shows companies and subscription status according to your access.','Open the intended company and verify its identity before making an administrative change.'],
      ['Platform yönetimi','Yönetim uygulamasında yetkinize göre şirketleri ve abonelik durumlarını görürsünüz.','Yönetim değişikliği yapmadan önce ilgili şirketi açıp kimliğini doğrulayın.'],
      ['Administration de la plateforme','L’application d’administration affiche les sociétés et l’état des abonnements selon vos droits.','Ouvrez la société concernée et vérifiez son identité avant toute modification administrative.'],
      ['Управление платформой','Приложение администратора показывает компании и состояния подписок согласно вашим правам.','Перед изменением откройте нужную компанию и проверьте её данные.']
    ],
    manufacturing:[
      ['بطاقة التصنيع','البطاقة بتحفظ سطور الفاتورة وقت إرسالها للتصنيع.','افتح سطر الموديل وحدّث حالته حسب التقدّم الفعلي بالورشة.'],
      ['Manufacturing tickets','A ticket keeps the invoice lines as they were captured for the workshop.','Open the model line and update its status to reflect the actual physical work.'],
      ['Üretim kartları','Kart, atölyeye aktarıldığı andaki fatura satırlarını saklar.','Model satırını açıp fiilî üretim durumunu girin.'],
      ['Fiches de fabrication','La fiche conserve les lignes de facture telles qu’elles ont été transmises à l’atelier.','Ouvrez la ligne du modèle et indiquez l’avancement réel de la fabrication.'],
      ['Производственные задания','Задание сохраняет строки счёта на момент передачи в цех.','Откройте строку модели и укажите фактическое состояние работ.']
    ],
    dailyTasks:[
      ['المهام اليومية','سجّل شو ناوي تنجز وحدّد اليوم المناسب للمهمة.','راجع قائمة اليوم وعلّم المهمة لما تخلّصها.'],
      ['Daily tasks','Write down what you plan to do and choose its planned day.','Review the day’s list and mark each task when you finish it.'],
      ['Günlük görevler','Yapacağınız işi yazıp planlanan günü seçin.','Günün listesini gözden geçirin ve biten görevi işaretleyin.'],
      ['Tâches quotidiennes','Notez le travail prévu et choisissez le jour correspondant.','Consultez la liste du jour et marquez la tâche une fois terminée.'],
      ['Ежедневные задачи','Запишите запланированную работу и выберите день.','Проверьте список на сегодня и отметьте выполненные задачи.']
    ],
    notifications:[
      ['الإشعارات','راجع التنبيهات المتاحة لحسابك ضمن البرنامج.','اقرأ عنوان الإشعار وافتح المصدر المرتبط فيه إذا كان متاح.'],
      ['Notifications','Review the alerts available to your account in the app.','Read the alert title and open its linked source when available.'],
      ['Bildirimler','Uygulamada hesabınıza ait bildirimleri inceleyin.','Başlığı okuyun ve bağlantı varsa kaynağını açın.'],
      ['Notifications','Consultez les alertes accessibles à votre compte dans l’application.','Lisez l’intitulé, puis ouvrez la source si un lien est disponible.'],
      ['Уведомления','Проверьте доступные вашему аккаунту оповещения в программе.','Прочитайте заголовок и откройте источник, если есть ссылка.']
    ],
    search:[
      ['البحث','اكتب اسم أو رقم من السجل اللي عم تدور عليه.','راجع نوع النتيجة قبل ما تفتحها، مثل منتج أو فاتورة.'],
      ['Workspace search','Enter a name or number from the record you are trying to find.','Check the result type, such as product or invoice, before opening it.'],
      ['Çalışma alanında arama','Aradığınız kayıttan bir ad veya numara girin.','Açmadan önce sonucun ürün mü fatura mı olduğunu kontrol edin.'],
      ['Recherche dans l’espace','Saisissez un nom ou un numéro figurant dans la fiche recherchée.','Vérifiez le type de résultat, par exemple produit ou facture, avant de l’ouvrir.'],
      ['Поиск по рабочему пространству','Введите имя или номер из нужной записи.','Проверьте тип результата, например товар или счёт, прежде чем его открыть.']
    ],
    products:[
      ['المنتجات والتكلفة','افتح بطاقة الموديل لتراجع الاسم والمواصفات والمتغيّرات.','راجع وحدة كل مادة قبل تحديث تكلفة الموديل.'],
      ['Products and costing','Open a model to check its name, specifications and variants.','Check the unit of each material before updating the model cost.'],
      ['Ürünler ve maliyet','Adı, özellikleri ve varyantları incelemek için modeli açın.','Maliyeti güncellemeden önce her malzemenin birimini kontrol edin.'],
      ['Produits et coûts','Ouvrez un modèle pour vérifier son nom, ses caractéristiques et ses variantes.','Contrôlez l’unité de chaque matière avant de mettre le coût à jour.'],
      ['Товары и себестоимость','Откройте модель и проверьте её название, характеристики и варианты.','Уточните единицы материалов перед обновлением себестоимости.']
    ],
    accounts:[
      ['الشركات وكشف الحساب','اختَر حساب العميل أو المورّد حتى تشوف سجلاته.','تأكّد من اسم الحساب والفترة قبل مراجعة الحركات.'],
      ['Companies and statements','Choose the customer or supplier account whose records you need.','Confirm the account and period before reviewing its entries.'],
      ['Firmalar ve ekstreler','Kayıtlarını görmek istediğiniz müşteri veya tedarikçiyi seçin.','Hareketleri incelemeden önce hesabı ve dönemi kontrol edin.'],
      ['Sociétés et relevés','Choisissez le compte client ou fournisseur à consulter.','Vérifiez le compte et la période avant d’examiner les écritures.'],
      ['Компании и выписки','Выберите нужного покупателя или поставщика.','Проверьте счёт и период перед просмотром операций.']
    ],
    reports:[
      ['التقارير والمراجعة','راجع الفترة والعملة لما تقرأ رقم من التقرير.','افتح السجل المرتبط بالرقم لتراجع مصدره إذا ظهر رابط.'],
      ['Reports and review','Check the reporting period and currency when reading a figure.','Open its underlying record when a drill-down is available.'],
      ['Raporlar ve inceleme','Bir değeri okurken dönemi ve para birimini kontrol edin.','Bağlantı varsa kaynak kaydı açın.'],
      ['Rapports et vérification','Vérifiez la période et la devise du chiffre consulté.','Ouvrez la pièce d’origine lorsqu’un lien est proposé.'],
      ['Отчёты и проверка','При просмотре показателя проверьте период и валюту.','Если есть ссылка на исходную запись, откройте её.']
    ],
    purchasing:[
      ['تخطيط الشراء والاستلام','خطّة الشراء بتتابع الموديلات والمتغيّرات المطلوبة.','قبل تسجيل الاستلام تأكّد من المتغيّر والعدد اللي وصلك فعلاً.'],
      ['Purchasing and receipts','The purchase planner tracks requested models and variants.','Check the variant and the quantity physically received before recording a receipt.'],
      ['Satın alma ve teslim alma','Satın alma planı istenen model ve varyantları izler.','Teslim almadan önce varyantı ve fiilen gelen adedi kontrol edin.'],
      ['Achats et réceptions','Le plan d’achat suit les modèles et variantes demandés.','Vérifiez la variante et la quantité réellement reçue avant de saisir la réception.'],
      ['Закупки и приёмка','План закупок отслеживает запрошенные модели и варианты.','Перед оформлением приёмки проверьте вариант и фактическое количество.']
    ],
    gallery:[
      ['المعرض والطلبات','بطاقة العرض بتبيّن الموديل المعروض للبيع.','اختَر الموديل والكمية وراجع حالة الطلب قبل متابعته.'],
      ['Gallery and orders','A gallery listing identifies the model offered for sale.','Select the model and quantity, then check the order status before following up.'],
      ['Galeri ve siparişler','Galeri ilanı satılan modeli gösterir.','Modeli ve miktarı seçip takipten önce sipariş durumuna bakın.'],
      ['Galerie et commandes','Une fiche de galerie identifie le modèle proposé à la vente.','Choisissez le modèle et la quantité puis vérifiez l’état de la commande.'],
      ['Галерея и заказы','Карточка в галерее показывает выставленную на продажу модель.','Выберите модель и количество, затем проверьте статус заказа.']
    ],
    finance:[
      ['المالية والصرف','اختَر الحساب والعملة المرتبطين بالحركة.','راجع المبلغ والتاريخ وسعر الصرف المعروض قبل اعتماد الحركة.'],
      ['Finance and exchange','Choose the account and currency for the transaction.','Review the amount, date and displayed exchange rate before confirming.'],
      ['Finans ve döviz','İşlem için hesabı ve para birimini seçin.','Onaylamadan önce tutarı, tarihi ve gösterilen kuru kontrol edin.'],
      ['Finances et change','Choisissez le compte et la devise de l’opération.','Vérifiez le montant, la date et le taux affiché avant de confirmer.'],
      ['Финансы и обмен','Выберите счёт и валюту операции.','До подтверждения проверьте сумму, дату и указанный курс.']
    ],
    labels:[
      ['الباركود والملصقات','الملصق بيساعد على التعرّف على المنتج أو الطرد.','راجع الموديل وعدد النسخ بالمعاينة قبل الطباعة.'],
      ['Barcodes and labels','A label identifies an item or a package.','Check the model and number of copies in the preview before printing.'],
      ['Barkodlar ve etiketler','Etiket bir ürünü veya paketi tanımlar.','Yazdırmadan önce önizlemede modeli ve kopya sayısını kontrol edin.'],
      ['Codes-barres et étiquettes','Une étiquette identifie un article ou un colis.','Vérifiez le modèle et le nombre de copies dans l’aperçu avant d’imprimer.'],
      ['Штрихкоды и этикетки','Этикетка помогает определить товар или упаковку.','Перед печатью проверьте модель и число копий в предпросмотре.']
    ],
    files:[
      ['الملفات','افتح الملف المطلوب من مساحة الملفات المتاحة لحسابك.','تحقّق من اسم الملف ووجهته قبل مشاركته.'],
      ['Files','Open the file you need from the workspace available to your account.','Check the filename and destination before sharing.'],
      ['Dosyalar','Hesabınıza açık alanda gereken dosyayı bulun.','Paylaşmadan önce dosya adını ve hedefini kontrol edin.'],
      ['Fichiers','Ouvrez le fichier voulu dans l’espace accessible à votre compte.','Vérifiez le nom du fichier et sa destination avant le partage.'],
      ['Файлы','Найдите нужный файл в доступном вашему аккаунту пространстве.','Перед передачей проверьте имя файла и получателя.']
    ],
    settings:[
      ['الإعدادات والصلاحيات','من الإعدادات فيك تراجع الخيارات المتاحة لحسابك.','إذا خيار إدارة الشركة مو ظاهر، اطلب من المالك يراجع صلاحية حسابك.'],
      ['Settings and access','Use settings to review the options available to your account.','If a workspace administration option is missing, ask the owner to check your access.'],
      ['Ayarlar ve erişim','Hesabınıza açık seçenekleri ayarlardan inceleyin.','Bir yönetim seçeneği görünmüyorsa işletme sahibinden yetkinizi kontrol etmesini isteyin.'],
      ['Réglages et accès','Consultez dans les réglages les options disponibles pour votre compte.','Si une option d’administration manque, demandez au propriétaire de vérifier vos droits.'],
      ['Настройки и доступ','В настройках можно проверить параметры, доступные вашему аккаунту.','Если пункт управления скрыт, попросите владельца проверить ваши права.']
    ]
  });
  const groups={
    start:['خلّينا نختار نقطة البداية، ونوصلها بأول مرحلة، وبعدين نجرّب المعاينة.','Keep one start and connect it to the first stage.','Tek bir başlangıç bırakıp ilk aşamaya bağlayın.','Gardez un seul départ et reliez-le à la première étape.','Оставьте один старт и соедините его с первым этапом.'],
    path:['خلّينا نمشي مع الأسهم من البداية للنهاية. إذا في مرحلة لحالها، وصّلها. وإذا سهم رجّعك لنفس المرحلة، غيّر وجهته وجرّب المعاينة.','Trace the arrows from start to finish. Connect each stage and remove any arrow that leads back around a cycle.','Okları baştan sona izleyin. Her aşamayı bağlayıp döngüye yol açan oku kaldırın.','Suivez les flèches du départ à la fin. Reliez chaque étape et enlevez toute flèche qui forme une boucle.','Проследите путь от старта до конца. Соедините этапы и уберите стрелки, образующие цикл.'],
    branch:['اختَر شرط مختلف لكل فرع، وحطّ خيار الحالات الباقية بالآخر.','Choose distinct conditions and put the fallback for remaining cases last.','Her dal için ayrı koşul seçip kalan durumları en sona koyun.','Choisissez des conditions distinctes et placez le chemin par défaut en dernier.','Задайте разные условия и поставьте путь для остальных случаев последним.'],
    recipient:['اختَر مسؤول للمهمة من لائحة الحسابات أو الأقسام، أو حدّد أصحاب الشركة.','Select a recipient from the account or department list, or choose the workspace owners.','Listeden bir hesap, bölüm veya işletme sahiplerini seçin.','Choisissez un compte, un service ou les propriétaires de l’espace.','Выберите аккаунт, отдел или владельцев пространства из списка.'],
    mapping:['افتح وصفة الموديل واختَر المادة المقصودة من الدليل. هيك منعرف لأي مادة نضيف كمية هالمكوّن.','Open the model recipe and choose the intended catalog material. This gives the component quantity a place in the total.','Model reçetesinde doğru katalog malzemesini seçin. Böylece bileşenin miktarı o malzemenin toplamına eklenebilir.','Ouvrez la recette et choisissez la matière voulue dans le catalogue. La quantité pourra ainsi être comptée avec cette matière.','Откройте рецептуру и выберите нужный материал из каталога. Так количество компонента можно учесть в итоге по материалу.'],
    quantity:['أدخل كمية موجبة، وبحد أقصى ست خانات بعد الفاصلة. راجع كمية الناتج كمان.','Enter a positive quantity with up to six decimal places. Check the recipe yield too.','En çok altı ondalık basamaklı pozitif miktar girin. Reçete çıktısını da kontrol edin.','Saisissez une quantité positive avec six décimales au maximum. Vérifiez aussi le rendement.','Введите положительное количество, до шести знаков после запятой. Проверьте объём выпуска.'],
    unit:['طابق وحدة المكوّن مع وحدة المادة بالدليل، ووحدة الطلب مع وحدة ناتج الوصفة.','Match the component unit to the catalog material and the order unit to the recipe yield unit.','Bileşen birimini katalog malzemesiyle, sipariş birimini reçete çıktı birimiyle eşleştirin.','Alignez l’unité du composant sur celle du catalogue et celle de la commande sur celle du rendement.','Сопоставьте единицы компонента и материала, а также единицы заказа и выпуска.'],
    recipe:['بلّش بالموديل والمتغيّر وتأكد أي وصفة معتمدة إلهم. لما تربط السطر بالوصفة المناسبة، فيك تراجع حصته بالإجمالي.','Check the model, variant and accepted recipe. Review unresolved rows before relying on the total.','Modeli, varyantı ve onaylı reçeteyi kontrol edin. Toplamı kullanmadan önce bekleyen satırları inceleyin.','Vérifiez le modèle, la variante et la recette validée. Consultez les lignes en suspens avant d’utiliser le total.','Проверьте модель, вариант и утверждённую рецептуру. Разберите проблемные строки до использования итога.'],
    conflict:['ممكن زميلك يكون سبقك بخطوة. حدّث القائمة وشوف آخر تعديل، وبعدها كمّل من مطرح ما وصل الشغل.','Refresh the list and read the latest saved state before editing again.','Listeyi yenileyip düzenlemeden önce son kayıtlı durumu inceleyin.','Actualisez la liste et vérifiez le dernier état enregistré avant de reprendre.','Обновите список и проверьте последнее сохранённое состояние перед правкой.'],
    access:['خلّينا نتأكّد إنك بحسابك وبمساحة الشركة المطلوبة. إذا بعده الخيار مو ظاهر، المالك فيّه يراجع صلاحيتك.','Check the active account and workspace. Ask the owner to review access if needed.','Etkin hesabı ve çalışma alanını kontrol edin. Gerekirse sahibinden yetki incelemesi isteyin.','Vérifiez le compte et l’espace actifs. Demandez au propriétaire de vérifier vos droits au besoin.','Проверьте активный аккаунт и рабочее пространство. При необходимости обратитесь к владельцу.'],
    duplicates:['خلّينا نراجع السطر اللي ظهر مرتين. تأكد من معرّف السطر أو المكوّن حتى نحسب الكمية مرة وحدة.','Check for duplicate line or component IDs before counting the quantities.','Miktarları saymadan önce yinelenen satır veya bileşen kimliklerini kontrol edin.','Vérifiez les identifiants de ligne ou de composant en double avant de compter les quantités.','Перед подсчётом проверьте повторяющиеся идентификаторы строк или компонентов.'],
    size:['قلّل عدد العناصر المحدّدة وجرّب المعاينة مرة تانية.','Reduce the selection size and preview again.','Seçimi küçültüp yeniden önizleyin.','Réduisez la sélection et relancez l’aperçu.','Уменьшите выборку и повторите предпросмотр.'],
    graph:['راجع أسماء المراحل والوصلات من القائمة، وبعدين أعد المعاينة.','Review stage names and connections in the list, then preview again.','Listede aşama adlarını ve bağlantıları kontrol edip yeniden önizleyin.','Vérifiez les noms et les liens des étapes dans la liste, puis relancez l’aperçu.','Проверьте названия и связи этапов в списке, затем повторите предпросмотр.'],
    device:['افتح أذونات الموقع بالمتصفح وراجع إذن الميكروفون أو الكاميرا للميزة المطلوبة.','Open the browser’s site permissions and check the camera or microphone setting for this feature.','Tarayıcının site izinlerinde bu özelliğin kamera veya mikrofon ayarını kontrol edin.','Vérifiez les autorisations de caméra ou de microphone de ce site dans le navigateur.','Проверьте разрешения сайта на камеру или микрофон в настройках браузера.'],
    hardware:['تأكّد إنو الجهاز موصول ومتاح للمتصفح، وبعدين جرّب الميزة مرة تانية.','Check that the device is connected and available to your browser, then try the feature again.','Cihazın bağlı ve tarayıcıda kullanılabilir olduğunu kontrol edip yeniden deneyin.','Vérifiez que l’appareil est branché et accessible au navigateur, puis réessayez.','Проверьте подключение устройства и его доступность в браузере, затем повторите попытку.'],
    connection:['راجع الاتصال بالإنترنت وحالة المكالمة، وبعدين جرّب من جديد لما يرجع الاتصال.','Check the network connection and current call state. Retry when the connection is available.','Ağ bağlantısını ve arama durumunu kontrol edin. Bağlantı geri gelince yeniden deneyin.','Vérifiez le réseau et l’état de l’appel. Réessayez après le rétablissement de la connexion.','Проверьте сеть и состояние звонка. Повторите попытку после восстановления связи.'],
    limit:['استنّى شوي قبل ما تعيد طلب الاقتراحات.','Wait before requesting suggestions again.','Yeniden öneri istemeden önce biraz bekleyin.','Attendez avant de demander de nouvelles suggestions.','Подождите, прежде чем снова запрашивать варианты.'],
    pending:['حدّث المتابعة حتى تشوف آخر حالة للمعالجة. إذا بقي الطلب معلّق، اطلب من المالك مراجعته.','Refresh to see the latest processing state. Ask the owner to review an order that remains pending.','Son durumu görmek için yenileyin. Bekleyen siparişi sahibine inceletin.','Actualisez pour voir le dernier état. Demandez au propriétaire de vérifier une commande toujours en attente.','Обновите состояние обработки. Если заказ остаётся в ожидании, попросите владельца проверить его.']
  };
  const codes={};
  for(const [group,names] of Object.entries({
    start:'START_COUNT START_HAS_INPUT',path:'CYCLE UNREACHABLE INVALID_OUTPUT FINISH_REQUIRED INVALID_EDGE',branch:'INVALID_BRANCHES MISSING_BRANCH_FACT',
    recipient:'INVALID_RECIPIENTS',mapping:'CATALOG_LINK_REQUIRED CATALOG_MATERIAL_MISSING AMBIGUOUS_CATALOG_LINK',
    quantity:'INVALID_LINE_QUANTITY INVALID_COMPONENT_QUANTITY INVALID_YIELD',unit:'LINE_UNIT_REQUIRED YIELD_UNIT_REQUIRED COMPONENT_UNIT_REQUIRED INCOMPATIBLE_MATERIAL_UNIT INCOMPATIBLE_YIELD_UNIT',
    recipe:'RECIPE_MISSING AMBIGUOUS_RECIPE OVERRIDE_MISMATCH AMBIGUOUS_OVERRIDE UNKNOWN_OVERRIDE_LINE INVALID_RECIPE_REVISION MODEL_OR_VARIANT_REQUIRED INVALID_REQUIREMENT COMPONENT_ID_REQUIRED LINE_ID_REQUIRED INVALID_COMPONENT_COUNT',
    conflict:'CONFLICT IDEMPOTENCY_MISMATCH SOURCE_REVISION_CONFLICT',access:'ACCESS_DENIED AUTH_REQUIRED CALLS_AUTH_REQUIRED SESSION_EXPIRED SESSION_REVOKED',device:'NotAllowedError SecurityError MICROPHONE_UNAVAILABLE',hardware:'NotFoundError DevicesNotFoundError NotReadableError',connection:'CALL_CONNECTION_FAILED REALTIME_ACK_TIMEOUT REALTIME_CONNECTION_FAILED REALTIME_DISCONNECTED REALTIME_JOIN_TIMEOUT',limit:'RATE_LIMITED',duplicates:'DUPLICATE_LINE DUPLICATE_COMPONENT DUPLICATE_REQUIREMENT',
    size:'GRAPH_SIZE PAYLOAD_TOO_LARGE',graph:'INVALID_NODE DUPLICATE_NODE INVALID_GRAPH INVALID_WORKFLOW INVALID_LAYOUT',pending:'WORKFLOW_PREPARING SNAPSHOT_NEEDS_REVIEW'
  }))for(const code of names.split(' ')) codes[code]=group;
  const strings={
    guide:['دليل مارك','Mark’s guide','Mark rehberi','Guide de Mark','Справка Марка'],
    topic:['موضوع المساعدة','Help topic','Yardım konusu','Sujet d’aide','Тема справки'],
    next:['الخطوة الجاية','Next step','Sonraki adım','Étape suivante','Следующий шаг'],
    fix:['شو فينا نعمل هلّق؟','What you can do next','Şimdi ne yapabilirsiniz?','Comment continuer','Что можно сделать дальше'],
    close:['إغلاق','Close','Kapat','Fermer','Закрыть'],
    listen:['اسمع شرح مارك للموضوع','Listen to Mark’s topic guide','Konuyu Mark’tan dinle','Écouter Mark présenter le sujet','Послушать объяснение темы от Марка'],
    volume:['مستوى صوت مارك','Mark volume','Mark ses düzeyi','Volume de Mark','Громкость Марка'],
    volumeSettings:['ضبط صوت مارك','Adjust Mark volume','Mark sesini ayarla','Régler le volume de Mark','Настроить громкость Марка'],
    pause:['إيقاف مؤقت','Pause','Duraklat','Pause','Пауза'],
    resume:['تابع الاستماع','Resume','Devam et','Reprendre','Продолжить'],
    stop:['أوقف الصوت','Stop audio','Sesi durdur','Arrêter la lecture','Остановить звук'],
    loading:['عم نجهّز التسجيل…','Preparing recording…','Kayıt hazırlanıyor…','Préparation de l’enregistrement…','Подготовка записи…'],
    unavailable:['الشرح المكتوب متاح. تسجيل مارك الأصلي لهالموضوع غير متاح بهاللغة حالياً.','The written guide is available. An original Mark recording for this topic is unavailable in this language.','Yazılı rehber hazır. Bu konuda bu dilde özgün Mark kaydı yok.','Le guide écrit est disponible. Aucun enregistrement original de Mark n’est disponible dans cette langue pour ce sujet.','Текст справки доступен. Для этой темы пока нет оригинальной записи Марка на этом языке.'],
    muted:['الصوت متوقف بإعدادات مارك.','Audio is muted or disabled in Mark’s settings.','Mark ayarlarında ses kapalı veya sessizde.','Le son est coupé ou désactivé dans les réglages de Mark.','Звук отключён в настройках Марка.'],
    busy:['في قراءة شغّالة. أوقفها أول إذا بدك تسمع هالشرح.','Another reading is active. Stop it first to listen to this guide.','Başka bir okuma etkin. Rehberi dinlemek için önce onu durdurun.','Une autre lecture est active. Arrêtez-la avant d’écouter ce guide.','Уже идёт озвучивание. Остановите его, чтобы послушать справку.'],
    script:['نص التسجيل','Recording transcript','Kayıt metni','Texte de l’enregistrement','Текст записи']
  };
  const topicKeys=Object.freeze(Object.keys(guides));
  const locale=value=>{const key=String(value||'').toLowerCase().split(/[-_]/)[0];return locales.includes(key)?key:'en';};
  const index=language=>locales.indexOf(locale(language));
  function guide(topic,language,code){
    const selected=topicKeys.includes(topic)?topic:'onboarding',row=guides[selected][index(language)];
    const help=typeof code==='string' && Object.hasOwn(codes,code)?groups[codes[code]][index(language)]:null;
    return {topic:selected,title:row[0],summary:row[1],detail:row.length===4?row[2]:'',next:row.at(-1),recovery:help};
  }
  const routes={};
  for(const [topic,names] of Object.entries({
    onboarding:'dashboard home assistant',cad:'cad',workflowDesign:'workflows',products:'products add-product product-costs cost-analysis material-library',
    manufacturing:'manufacturing',dailyTasks:'daily-tasks',notifications:'notifications',search:'global-search',
    accounts:'companies add-company select-client-type',invoices:'invoices cart select-invoice-type create-invoice payment-management',
    reports:'reports annual-sales review-center',finance:'exchange cashboxes finance payroll metals',
    labels:'package-labels print-history quick-barcode',purchasing:'purchase-planner purchase-followup',
    gallery:'gallery gallery-orders my-orders gallery-studio',files:'files',chat:'chat',settings:'settings server-admin'
  }))for(const name of names.split(' '))routes[name]=topic;
  function topicForPage(pageId){
    if(typeof pageId!=='string')return 'onboarding';
    const key=pageId.replace(/^page-/,'');return Object.hasOwn(routes,key)?routes[key]:'onboarding';
  }
  return Object.freeze({topics:topicKeys,locale,guide,topicForPage,string:(key,l)=>Object.hasOwn(strings,key)?strings[key][index(l)]:''});
});
