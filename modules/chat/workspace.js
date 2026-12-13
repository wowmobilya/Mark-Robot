(function(root){
  'use strict';
  const C=root.WFFileCore,H=root.WFChatCore;if(!C||!H)return;
  const {el,button,field,input,options}=C,title=root.WFMarkChatApp?(root.WOWChatBrand?.names||{en:'WOW CHAT'}):{en:'Mark Chat',ar:'مارك شات',tr:'Mark Sohbet',fr:'Discussion Mark',ru:'Чат Марка'};
  const modelViewerUrl=new URL('../../mark-designer/web/model-preview.html?source=chat',document.currentScript?.src||new URL('/modules/chat/workspace.js',location.href));
  const isModelAttachment=asset=>/\.glb$/i.test(asset?.name||'')&&['other','document','files'].includes(asset.kind);
  const words={...C.errors,
    viewModel:['View 3D model','عرض التصميم ثلاثي الأبعاد','3B modeli görüntüle','Voir le modèle 3D','Посмотреть 3D-модель'],
    modelUnavailable:['The model viewer could not open. You can download the file below.','تعذّر فتح عارض التصميم. يمكنك تنزيل الملف أدناه.','Model görüntüleyici açılamadı. Dosyayı aşağıdan indirebilirsiniz.','Impossible d’ouvrir la visionneuse. Vous pouvez télécharger le fichier ci-dessous.','Не удалось открыть просмотр модели. Файл можно скачать ниже.'],
    dockCalls:['Calls','المكالمات','Aramalar','Appels','Звонки'],
    dockMore:['More','المزيد','Diğer','Plus','Ещё'],
    nativeChat:['Open native chat','فتح الدردشة الأصلية','Yerel sohbeti aç','Ouvrir la discussion native','Открыть чат приложения'],
    followUp:['Follow-up','المتابعة','Takip','Suivi','Контроль'],
    followUpStage:['My follow-up stage','مرحلة متابعتي','Takip aşamam','Mon étape de suivi','Мой этап работы'],
    noStage:['No follow-up','بدون متابعة','Takip yok','Aucun suivi','Без отметки'],
    measurements:['Awaiting measurements','بانتظار القياسات','Ölçüler bekleniyor','Mesures attendues','Ждём размеры'],
    approval:['Awaiting approval','بانتظار الموافقة','Onay bekleniyor','Validation attendue','Ждём согласование'],
    production:['Checking production','متابعة التصنيع','Üretim takibi','Suivi de fabrication','Проверка изготовления'],
    delivery:['Arranging delivery','تنسيق التسليم','Teslimat planlama','Livraison à organiser','Подготовка доставки'],
    quickReplies:['Quick replies','ردود سريعة','Hızlı yanıtlar','Réponses rapides','Быстрые ответы'],
    measurementsTitle:['Measurements','القياسات','Ölçüler','Dimensions','Размеры'],
    approvalTitle:['Finish or fabric','التشطيب أو القماش','Kaplama veya kumaş','Finition ou tissu','Отделка или ткань'],
    productionTitle:['Production update','تحديث التصنيع','Üretim bilgisi','Point de fabrication','Ход изготовления'],
    deliveryTitle:['Delivery arrangements','ترتيبات التسليم','Teslimat planı','Préparer la livraison','Условия доставки'],
    measurementsReply:['Could you send the width, depth and height in centimetres, and a photo of the space?','ممكن تبعت العرض والعمق والارتفاع بالسنتيمتر، وصورة للمكان؟','Alanın enini, derinliğini ve yüksekliğini santimetre olarak, bir de fotoğrafını gönderebilir misiniz?','Pouvez-vous envoyer la largeur, la profondeur et la hauteur en centimètres, ainsi qu’une photo de l’espace ?','Пришлите, пожалуйста, ширину, глубину и высоту в сантиметрах и фотографию места.'],
    approvalReply:['Please confirm the fabric code or finish you chose before we proceed.','ممكن تأكّد كود القماش أو التشطيب اللي اخترته قبل ما نكمّل؟','Devam etmeden önce seçtiğiniz kumaş kodunu veya kaplamayı onaylar mısınız?','Pouvez-vous confirmer le code du tissu ou la finition choisie avant que nous poursuivions ?','Пожалуйста, подтвердите выбранный код ткани или вариант отделки, прежде чем мы продолжим.'],
    productionReply:['I’ll check with the workshop which items are complete and which are still in production, then send you an update.','رح أتأكّد من الورشة أي قطع خلصت وأي قطع لسه بالتصنيع، وبرجع بخبّرك.','Hangi parçaların tamamlandığını ve hangilerinin üretimde olduğunu atölyeye sorup size bilgi vereceğim.','Je vais vérifier avec l’atelier quelles pièces sont terminées et lesquelles sont encore en fabrication, puis je vous tiendrai au courant.','Я уточню в цехе, какие позиции готовы, а какие ещё в работе, и сообщу вам.'],
    deliveryReply:['Which delivery days work for you? Please confirm the floor, lift access and any narrow doorways.','أي أيام بتناسبك للتسليم؟ ممكن تأكّد الطابق وإذا في مصعد أو أبواب ضيّقة؟','Teslimat için hangi günler uygun? Katı, asansör durumunu ve dar kapı geçişlerini de bildirir misiniz?','Quels jours vous conviendraient pour la livraison ? Merci de préciser l’étage, la présence d’un ascenseur et les passages étroits.','В какие дни вам удобна доставка? Уточните, пожалуйста, этаж, наличие лифта и узких дверных проёмов.'],
    quickTooLong:['Make room in the draft before inserting this reply.','اختصر المسودة قبل إدراج الرد.','Bu yanıtı eklemeden önce taslağı kısaltın.','Raccourcissez le brouillon avant d’insérer cette réponse.','Сократите черновик перед вставкой ответа.'],
    draftConflict:['Another device saved a newer draft. Your text is still here.','جهاز آخر حفظ مسودة أحدث. النص اللي عم تكتبه لسه هون.','Başka bir cihaz daha yeni bir taslak kaydetti. Yazdığınız metin burada.','Un autre appareil a enregistré un brouillon plus récent. Votre texte est toujours ici.','На другом устройстве сохранён новый черновик. Ваш текст остался здесь.'],
    sentOrderDraft:['The earlier order was sent. Choose an order for your new text, or use it as a regular message.','أُرسل الطلب السابق. اختر طلباً لنصّك الجديد أو استخدمه كرسالة عادية.','Önceki sipariş gönderildi. Yeni metniniz için bir sipariş seçin veya normal mesaj olarak kullanın.','La commande précédente a été envoyée. Associez votre nouveau texte à une commande ou utilisez-le comme message ordinaire.','Предыдущий заказ отправлен. Прикрепите к новому тексту заказ или используйте его как обычное сообщение.'],
    sourceUnavailable:['The original message is unavailable. Choose another message or use this text on its own.','الرسالة الأصلية ما عادت متاحة. اختار رسالة تانية أو استخدم هالنص لحاله.','Önceki mesaj artık kullanılamıyor. Başka bir mesaj seçin veya bu metni tek başına kullanın.','Le message d’origine est indisponible. Choisissez un autre message ou utilisez ce texte seul.','Исходное сообщение недоступно. Выберите другое сообщение или используйте этот текст отдельно.'],
    releaseCaption:['Use as regular message','استخدم النص كرسالة عادية','Normal mesaj olarak kullan','Utiliser comme message ordinaire','Использовать как обычное сообщение'],
    blockedOrder:['This order is unavailable. Remove it or choose another order before sending.','طلب التصنيع غير متاح. احذفه من الرسالة أو اختر طلباً آخر قبل الإرسال.','Bu sipariş kullanılamıyor. Göndermeden önce kaldırın veya başka bir sipariş seçin.','Cette commande est indisponible. Retirez-la ou choisissez une autre commande avant l’envoi.','Заказ недоступен. Перед отправкой удалите вложение или выберите другой заказ.'],
    removeOrder:['Remove order','إزالة الطلب من الرسالة','Siparişi kaldır','Retirer la commande','Убрать заказ'],
    deviceDraftFailed:['This device could not save your draft. Keep this conversation open.','ما قدر هالجهاز يحفظ المسودة. خلّي المحادثة مفتوحة.','Bu cihaz taslağınızı kaydedemedi. Sohbeti açık tutun.','Cet appareil n’a pas pu enregistrer votre brouillon. Gardez cette conversation ouverte.','Не удалось сохранить черновик на этом устройстве. Оставьте чат открытым.'],
    keepDraft:['Keep my draft','احتفظ بمسودتي','Taslağımı koru','Garder mon brouillon','Оставить мой черновик'],
    useDraft:['Use newer draft','استخدم المسودة الأحدث','Yeni taslağı kullan','Utiliser le brouillon plus récent','Использовать новый черновик'],
    waitingReceipt:['The earlier order may have been sent. Its confirmation is pending. Your new text is still here.','قد يكون طلب التصنيع السابق قد أُرسل. ننتظر التأكيد، ونحتفظ بنصك الجديد هنا.','Önceki sipariş gönderilmiş olabilir. Onay bekleniyor. Yeni metniniz burada korunuyor.','L’envoi de la commande précédente reste à confirmer. Votre nouveau texte est conservé ici.','Предыдущий заказ мог быть отправлен. Ожидаем подтверждения. Новый текст сохранён здесь.'],
    mentionMember:['Mention a member','الإشارة لعضو','Üyeden bahset','Mentionner un membre','Упомянуть участника'],
    mentionedYou:['You were mentioned','تمت الإشارة إليك','Sizden bahsedildi','On vous a mentionné','Вас упомянули'],
    mentionChanged:['A mentioned member is unavailable. Remove their handle or choose them again before sending.','أحد الأعضاء المشار إليهم لم يعد متاحاً. احذف اسم المستخدم أو اختره مجدداً قبل الإرسال.','Bahsettiğiniz üyelerden biri artık mevcut değil. Göndermeden önce kullanıcı adını silin veya üyeyi yeniden seçin.','Un membre mentionné est indisponible. Supprimez son identifiant ou sélectionnez-le de nouveau avant l’envoi.','Один из упомянутых участников недоступен. Удалите его имя или выберите участника заново.'],
    markAuto:['Mark · Follow app theme','مارك · حسب مظهر التطبيق','Mark · Uygulama teması','Mark · Thème de l’application','Марк · Тема приложения'],
    markDay:['Mark · Day','مارك · نهاري','Mark · Gündüz','Mark · Jour','Марк · День'],
    markNight:['Mark · Night','مارك · ليلي','Mark · Gece','Mark · Nuit','Марк · Ночь'],
    audioDetails:['Audio file details','تفاصيل الملف الصوتي','Ses dosyası bilgileri','Détails du fichier audio','Сведения об аудиофайле'],
    newInRoom:['New message','رسالة جديدة','Yeni mesaj','Nouveau message','Новое сообщение'],
    dismiss:['Dismiss','إغلاق التنبيه','Kapat','Fermer','Закрыть'],
    noRooms:['No conversations yet.','لا توجد محادثات بعد.','Henüz sohbet yok.','Aucune discussion pour le moment.','Пока нет бесед.'],
    backToApp:['Back to Mark Robot','الرجوع إلى مارك ربوت','Mark Robot’a dön','Retour à Mark Robot','Вернуться в Mark Robot'],
    chatOptions:['Conversation options','خيارات المحادثات','Sohbet seçenekleri','Options des discussions','Параметры бесед'],
    syncStatus:['Connection and sync','الاتصال والمزامنة','Bağlantı ve eşitleme','Connexion et synchronisation','Подключение и синхронизация'],
    soundTouch:['Sound and touch','الصوت واللمس','Ses ve dokunma','Son et toucher','Звук и касания'],
    teamBrief:['Team brief','موجز الفريق','Ekip özeti','Point d’équipe','Обзор команды'],
    smartReplies:['Draft ideas on this device','اقتراحات للرد على هذا الجهاز','Cihazdaki yanıt önerileri','Suggestions de réponse sur cet appareil','Подсказки на устройстве'],
    callBrief:['Prepare for a call','حضّرني للمكالمة','Aramaya hazırlan','Préparer un appel','Подготовиться к звонку'],
    patternTitle:['WOW background','نقش واو','WOW arka planı','Motif WOW','Узор WOW'],
    patternNote:['For chats, calls and settings on this device. Your video and custom wallpapers stay unchanged.','للمحادثات والمكالمات والإعدادات على هذا الجهاز. لا يتغير الفيديو المرسل ولا خلفياتك الخاصة.','Bu cihazdaki sohbetler, aramalar ve ayarlar içindir. Gönderilen video ve özel duvar kâğıtları değişmez.','Pour les discussions, les appels et les réglages sur cet appareil. Vos vidéos et fonds personnalisés restent inchangés.','Для чатов, звонков и настроек на этом устройстве. Отправляемое видео и личные обои не изменятся.'],
    patternNone:['Off','بدون نقش','Kapalı','Aucun','Без узора'],
    patternSoft:['Subtle','خفيف','Hafif','Discret','Лёгкий'],
    patternNormal:['Balanced','متوازن','Dengeli','Équilibré','Средний'],
    patternBold:['Distinct','واضح','Belirgin','Marqué','Яркий'],
    patternSaved:['Saved on this device','حُفظ على هذا الجهاز','Bu cihaza kaydedildi','Enregistré sur cet appareil','Сохранено на этом устройстве'],
    patternTemporary:['Applies until you leave this session','يُطبّق في هذه الجلسة فقط','Yalnızca bu oturum için','Pour cette session uniquement','Только для этого сеанса'],
    chatSettings:['Chat settings','إعدادات الدردشة','Mark Sohbet ayarları','Réglages du chat','Настройки чата'],
    settingsAccount:['Your account','حسابك','Hesabınız','Votre compte','Ваша учётная запись'],
    settingsChats:['Chats and privacy','المحادثات والخصوصية','Sohbetler ve gizlilik','Discussions et confidentialité','Чаты и конфиденциальность'],
    settingsChatHint:['Wallpaper, muted conversations, archive and disappearing messages','الخلفية وكتم المحادثة والأرشيف والرسائل ذاتية الاختفاء','Duvar kâğıdı, sessize alma, arşiv ve kaybolan mesajlar','Fond d’écran, sourdine, archives et messages éphémères','Фон, отключение уведомлений, архив и исчезающие сообщения'],
    settingsNotifications:['Notifications, sound and touch','الإشعارات والصوت واللمس','Bildirimler, ses ve dokunma','Notifications, son et toucher','Уведомления, звук и касания'],
    settingsNotificationsHint:['Incoming alerts, volume and button feedback','التنبيهات الواردة ومستوى الصوت وتأثير الأزرار','Gelen uyarılar, ses düzeyi ve düğme geri bildirimi','Alertes, volume et retour des boutons','Входящие оповещения, громкость и отклик кнопок'],
    settingsStorage:['Storage and saved copies','التخزين والنسخ المحفوظة','Depolama ve kayıtlı kopyalar','Stockage et copies enregistrées','Хранилище и сохранённые копии'],
    settingsStorageHint:['Encrypted device copies, Mark Robot folder and synchronization','نسخ الجهاز المشفّرة ومجلد Mark Robot والمزامنة','Şifreli cihaz kopyaları, Mark Robot klasörü ve eşitleme','Copies chiffrées, dossier Mark Robot et synchronisation','Зашифрованные копии, папка Mark Robot и синхронизация'],
    openNotifications:['Open notification settings','فتح إعدادات الإشعارات','Bildirim ayarlarını aç','Ouvrir les réglages des notifications','Открыть настройки уведомлений'],
    enableNotifications:['Enable notifications','تفعيل الإشعارات','Bildirimleri etkinleştir','Activer les notifications','Включить уведомления'],
    callNotifications:['Call notifications','إشعارات المكالمات','Arama bildirimleri','Notifications d’appel','Уведомления о звонках'],
    document:['Document','مستند','Belge','Document','Документ'],
    gallery:['Gallery','المعرض','Galeri','Galerie','Галерея'],
    camera:['Camera','الكاميرا','Kamera','Appareil photo','Камера'],
    priority:['Priority','الأولوية','Öncelik','Priorité','Приоритет'],
    chatDrafts:['Drafts','المسودات','Taslaklar','Brouillons','Черновики'],
    replyQueue:['To reply','للردّ','Yanıtla','À répondre','Ответить'],
    replyScope:['Latest incoming direct messages and mentions','آخر رسالة واردة في الخاص أو فيها إشارة إليك','Son gelen özel mesajlar ve bahsetmeler','Derniers messages privés reçus et mentions','Последние входящие в личных чатах и упоминания'],
    filterPage:['More chat filters','بقية فلاتر المحادثات','Diğer sohbet filtreleri','Autres filtres','Другие фильтры'],
    clearInboxSearch:['Clear search','مسح البحث','Aramayı temizle','Effacer la recherche','Очистить поиск'],
    searchResults:['Results','نتائج البحث','Sonuçlar','Résultats','Результаты'],
    privateChats:['Direct','الخاصة','Özel','Privées','Личные'],
    pinnedChats:['Pinned','المثبّتة','Sabitlenenler','Épinglées','Закреплённые'],
    pinHere:['Pin on this device','تثبيت على هذا الجهاز','Bu cihazda sabitle','Épingler sur cet appareil','Закрепить на этом устройстве'],
    unpinHere:['Unpin on this device','إلغاء التثبيت على هذا الجهاز','Bu cihazda sabitlemeyi kaldır','Désépingler sur cet appareil','Открепить на этом устройстве'],
    pinUnavailable:['Could not save pins on this device.','تعذّر حفظ التثبيت على هذا الجهاز.','Sabitlenenler bu cihaza kaydedilemedi.','Enregistrement des épingles impossible sur cet appareil.','Не удалось сохранить закрепления на этом устройстве.'],
    resetChats:['Clear filters and search','مسح البحث والفلاتر','Aramayı ve filtreleri temizle','Effacer la recherche et les filtres','Сбросить поиск и фильтры'],
    draftLabel:['Draft','مسودة','Taslak','Brouillon','Черновик'],
    allChats:['All','الكل','Tümü','Toutes','Все'],groups:['Groups','المجموعات','Gruplar','Groupes','Группы'],
    groupChat:['Group chat','محادثة جماعية','Grup sohbeti','Discussion de groupe','Групповой чат'],
    sent:['Sent','تم الإرسال','Gönderildi','Envoyé','Отправлено'],
    sendingNote:['Sending…','جارٍ الإرسال…','Gönderiliyor…','Envoi…','Отправляется…'],
    read:['Read','تمت القراءة','Okundu','Lu','Прочитано'],
    delivered:['Delivered','تم التسليم','İletildi','Distribué','Доставлено'],
    deliveredInGroup:['Delivered to at least one member','تم التسليم لعضو واحد على الأقل','En az bir üyeye iletildi','Distribué à au moins un membre','Доставлено хотя бы одному участнику'],
    readInGroup:['Read by at least one member','قرأها عضو واحد على الأقل','En az bir üye okudu','Lu par au moins un membre','Прочитано хотя бы одним участником'],
    searchRooms:['Search conversations','بحث في المحادثات','Sohbetlerde ara','Rechercher une discussion','Поиск чатов'],
    noRoomMatch:['No matching conversations','لا توجد محادثات مطابقة','Eşleşen sohbet yok','Aucune discussion correspondante','Нет подходящих чатов'],
    fullscreen:['Full screen','ملء الشاشة','Tam ekran','Plein écran','На весь экран'],
    hide:['Delete for me','حذف لديّ','Benden sil','Supprimer pour moi','Удалить у меня'],
    removePhoto:['Remove photo','إزالة الصورة','Fotoğrafı kaldır','Supprimer la photo','Убрать фото'],previous:['Previous','السابق','Önceki','Précédent','Назад'],next:['Next','التالي','Sonraki','Suivant','Далее'],
    audioCall:['Voice call','اتصال صوتي','Sesli ara','Appel vocal','Голосовой звонок'],
    videoCall:['Video call','اتصال فيديو','Görüntülü ara','Appel vidéo','Видеозвонок'],
    chooseCallPeer:['Choose a person to call','اختر شخصاً للاتصال به','Aranacak kişiyi seçin','Choisir la personne à appeler','Выберите собеседника'],
    noCallOwner:['No other staff account is available for calls. Invite or approve another account in company settings, then grant chat access.','لا يوجد موظف آخر متاح للمكالمة. ادعُ أو وافق على حساب في إعدادات الشركة ثم امنحه صلاحية الدردشة.','Aranabilecek başka bir çalışan yok. Şirket ayarlarından bir hesap davet edin veya onaylayın ve sohbet izni verin.','Aucun autre employé disponible. Invitez ou approuvez un compte dans les paramètres de l’entreprise, puis autorisez la discussion.','Нет другого сотрудника для звонка. Пригласите или одобрите учётную запись в настройках компании и разрешите чат.'],
    noCallPeer:['No other staff account is available for calls. Contact your company administrator.','لا يوجد موظف آخر متاح للمكالمة. تواصل مع مسؤول شركتك.','Aranabilecek başka çalışan yok. Şirket yöneticinize danışın.','Aucun autre employé disponible. Contactez votre administrateur.','Нет другого сотрудника для звонка. Обратитесь к администратору.'],
    noCallMatch:['No matching people','لا يوجد شخص مطابق','Eşleşen kişi yok','Aucun résultat','Совпадений нет'],
    rooms:['Conversations','المحادثات','Sohbetler','Conversations','Беседы'],team:['Team','الفريق','Ekip','Équipe','Команда'],
    direct:['Direct message','محادثة خاصة','Özel mesaj','Message privé','Личное сообщение'],group:['New group','مجموعة جديدة','Yeni grup','Nouveau groupe','Новая группа'],
    companyOwnerBadge:['Company owner','صاحب الشركة','Şirket sahibi','Propriétaire de l’entreprise','Владелец компании'],
    profile:['Chat profile','ملف الدردشة','Sohbet profili','Profil de discussion','Профиль в чате'],name:['Display name','الاسم المعروض','Görünen ad','Nom affiché','Отображаемое имя'],
    openContactProfile:['Open profile for {name}','فتح الملف الشخصي لـ {name}','{name} profilini aç','Ouvrir le profil de {name}','Открыть профиль {name}'],
    addPhoto:['Add photo','إضافة صورة','Fotoğraf ekle','Ajouter une photo','Добавить фото'],
    changePhoto:['Change photo','تغيير الصورة','Fotoğrafı değiştir','Changer la photo','Изменить фото'],
    photoHint:['Choose a photo, then save your profile.','اختر صورة ثم احفظ ملفك الشخصي.','Bir fotoğraf seçin, ardından profilinizi kaydedin.','Choisissez une photo, puis enregistrez votre profil.','Выберите фото и сохраните профиль.'],
    status:['Status','الحالة','Durum','Statut','Статус'],photo:['Photo','الصورة','Fotoğraf','Photo','Фото'],save:['Save','حفظ','Kaydet','Enregistrer','Сохранить'],
    searchPeople:['Find a person','ابحث عن شخص','Kişi ara','Rechercher une personne','Найти участника'],members:['Members','الأعضاء','Üyeler','Membres','Участники'],
    description:['Description','الوصف','Açıklama','Description','Описание'],icon:['Group emoji','رمز المجموعة','Grup emojisi','Émoji du groupe','Эмодзи группы'],
    groupName:['Group name','اسم المجموعة','Grup adı','Nom du groupe','Название группы'],newGroup:['Create group','إنشاء مجموعة','Grup oluştur','Créer le groupe','Создать группу'],
    search:['Search messages','بحث في الرسائل','Mesajlarda ara','Rechercher des messages','Поиск сообщений'],messages:['Messages','الرسائل','Mesajlar','Messages','Сообщения'],
    image:['Images','الصور','Resimler','Images','Изображения'],video:['Videos','الفيديو','Videolar','Vidéos','Видео'],audio:['Audio','الصوت','Ses','Audio','Аудио'],
    files:['Files','الملفات','Dosyalar','Fichiers','Файлы'],links:['Links','الروابط','Bağlantılar','Liens','Ссылки'],starred:['Starred','المميزة','Yıldızlı','Favoris','Избранные'],
    mentioned:['Mentions','الإشارات','Bahsetmeler','Mentions','Упоминания'],settings:['Room settings','إعدادات المحادثة','Sohbet ayarları','Réglages de conversation','Настройки беседы'],
    archived:['Archived','المؤرشفة','Arşivlenen','Archivées','Архив'],muted:['Mute notifications','كتم الإشعارات','Bildirimleri sessize al','Couper les notifications','Отключить уведомления'],
    wallpaper:['Wallpaper','الخلفية','Duvar kâğıdı','Fond d’écran','Фон'],plain:['Default','الافتراضي','Varsayılan','Par défaut','Обычный'],warm:['Warm','دافئ','Sıcak','Chaud','Тёплый'],cool:['Cool','بارد','Soğuk','Froid','Холодный'],custom:['Custom image','صورة خاصة','Özel resim','Image personnelle','Своё изображение'],
    disappearing:['Delete my new messages after','حذف رسائلي الجديدة بعد','Yeni mesajlarımı silme süresi','Effacer mes nouveaux messages après','Удалять мои новые сообщения через'],
    off:['Keep messages','الاحتفاظ بالرسائل','Mesajları sakla','Conserver les messages','Хранить сообщения'],day:['24 hours','24 ساعة','24 saat','24 heures','24 часа'],
    week:['7 days','7 أيام','7 gün','7 jours','7 дней'],month:['30 days','30 يومًا','30 gün','30 jours','30 дней'],
    clear:['Clear for me','مسح لديّ','Benden temizle','Effacer pour moi','Очистить у меня'],clearAsk:['Clear your view of this conversation?','مسح هذه المحادثة من عرضك؟','Bu sohbet sizin için temizlensin mi?','Effacer cette conversation pour vous ?','Очистить эту беседу у себя?'],
    manage:['Manage group','إدارة المجموعة','Grubu yönet','Gérer le groupe','Управление группой'],deleteGroup:['Delete group','حذف المجموعة','Grubu sil','Supprimer le groupe','Удалить группу'],
    manageTeam:['Manage team','إدارة الفريق','Ekibi yönet','Gérer l’équipe','Управление командой'],
    add:['Add member','إضافة عضو','Üye ekle','Ajouter un membre','Добавить участника'],remove:['Remove member','إزالة عضو','Üyeyi çıkar','Retirer le membre','Удалить участника'],
    ban:['Ban','حظر','Engelle','Bannir','Заблокировать'],unban:['Unban','إلغاء الحظر','Engeli kaldır','Débannir','Разблокировать'],promote:['Make moderator','تعيين مشرف','Moderatör yap','Nommer modérateur','Назначить модератором'],demote:['Remove moderator role','إلغاء الإشراف','Moderatörlüğü kaldır','Retirer le rôle','Снять роль модератора'],
    owner:['Owner','المالك','Sahip','Propriétaire','Владелец'],moderator:['Moderator','مشرف','Moderatör','Modérateur','Модератор'],member:['Member','عضو','Üye','Membre','Участник'],banned:['Banned','محظور','Engellendi','Banni','Заблокирован'],
    choose:['Choose a conversation','اختر محادثة','Bir sohbet seçin','Choisissez une conversation','Выберите беседу'],none:['No messages.','لا توجد رسائل.','Mesaj yok.','Aucun message.','Нет сообщений.'],
    older:['Older','الأقدم','Daha eski','Plus anciens','Старее'],newer:['Newer','الأحدث','Daha yeni','Plus récents','Новее'],latest:['Latest','الأخيرة','En son','Derniers','Последние'],top:['Top','الأعلى','En üst','Haut','Вверх'],
    write:['Write a message','اكتب رسالة','Mesaj yaz','Écrire un message','Написать сообщение'],send:['Send','إرسال','Gönder','Envoyer','Отправить'],attach:['Attach','إرفاق','Dosya ekle','Joindre','Прикрепить'],
    messageField:['Message','الرسالة','Mesaj','Message','Сообщение'],
    voice:['Voice note','رسالة صوتية','Sesli mesaj','Message vocal','Голосовое сообщение'],
    slideCancel:['Slide to cancel','اسحب للإلغاء','İptal etmek için kaydırın','Glissez pour annuler','Сдвиньте для отмены'],
    holdHint:['Release to review · Slide up to lock','ارفع إصبعك للمراجعة · اسحب للأعلى للتثبيت','Dinlemek için bırakın · Kilitlemek için yukarı kaydırın','Relâchez pour réécouter · Glissez vers le haut pour verrouiller','Отпустите для прослушивания · Вверх для фиксации'],
    micHint:['Tap to record hands-free, or hold to record and release to review.','اضغط للتسجيل دون إمساك الزر، أو اضغط مطوّلًا ثم ارفع إصبعك لمراجعة التسجيل.','Eller serbest kayıt için dokunun veya basılı tutup dinlemek için bırakın.','Touchez pour enregistrer en mains libres, ou maintenez et relâchez pour réécouter.','Коснитесь для записи без удержания или удерживайте и отпустите для прослушивания.'],
    recordCanceled:['Recording canceled','أُلغي التسجيل','Kayıt iptal edildi','Enregistrement annulé','Запись отменена'],
    micPending:['Waiting for microphone…','بانتظار إذن الميكروفون…','Mikrofon bekleniyor…','En attente du micro…','Ожидание микрофона…'],
    handsFree:['Hands-free recording','التسجيل مستمر دون إمساك الزر','Eller serbest kayıt','Enregistrement mains libres','Запись без удержания'],
    sendVoice:['Send voice note','إرسال الرسالة الصوتية','Sesli mesajı gönder','Envoyer le message vocal','Отправить голосовое сообщение'],stop:['Finish recording','إنهاء التسجيل','Kaydı bitir','Terminer l’enregistrement','Завершить запись'],
    cancel:['Cancel','إلغاء','İptal','Annuler','Отмена'],recording:['Recording','جار التسجيل','Kaydediliyor','Enregistrement','Запись'],voiceFailed:['Microphone access is unavailable.','تعذر استخدام الميكروفون.','Mikrofon kullanılamıyor.','Le microphone est indisponible.','Микрофон недоступен.'],
    emoji:['Emoji','رمز تعبيري','Emoji','Émoji','Эмодзи'],reply:['Reply','رد','Yanıtla','Répondre','Ответить'],edit:['Edit','تعديل','Düzenle','Modifier','Изменить'],delete:['Delete','حذف','Sil','Supprimer','Удалить'],
    forward:['Forward','إعادة توجيه','İlet','Transférer','Переслать'],copy:['Copy','نسخ','Kopyala','Copier','Копировать'],copied:['Copied','تم النسخ','Kopyalandı','Copié','Скопировано'],
    share:['Share','مشاركة','Paylaş','Partager','Поделиться'],select:['Select','تحديد','Seç','Sélectionner','Выбрать'],info:['Message info','معلومات الرسالة','Mesaj bilgisi','Infos du message','Данные сообщения'],
    seen:['Read by','قرأها','Okuyanlar','Lu par','Прочитали'],reactions:['Reactions','التفاعلات','Tepkiler','Réactions','Реакции'],star:['Star','تمييز','Yıldızla','Ajouter aux favoris','В избранное'],unstar:['Unstar','إزالة التمييز','Yıldızı kaldır','Retirer des favoris','Убрать из избранного'],
    actions:['Message actions','إجراءات الرسالة','Mesaj işlemleri','Actions du message','Действия с сообщением'],attachment:['Attachment','مرفق','Ek','Pièce jointe','Вложение'],
    edited:['Edited','معدلة','Düzenlendi','Modifié','Изменено'],forwarded:['Forwarded','معاد توجيهها','İletildi','Transféré','Переслано'],
    typing:['Typing…','يكتب…','Yazıyor…','Écrit…','Печатает…'],download:['Download','تنزيل','İndir','Télécharger','Скачать'],play:['Open media','فتح الوسائط','Medyayı aç','Ouvrir le média','Открыть медиа'],
    speed:['Playback speed','سرعة التشغيل','Oynatma hızı','Vitesse de lecture','Скорость воспроизведения'],actionsConfirm:['Confirm this action?','هل تريد تأكيد الإجراء؟','İşlem onaylansın mı?','Confirmer cette action ?','Подтвердить действие?'],
    queue:['Waiting to send. Keep chat open to retry when connected.','بانتظار الاتصال. أبقِ المحادثة مفتوحة ليتمّ الإرسال.','Gönderim bekliyor. Bağlantı gelene kadar sohbeti açık tutun.','Envoi en attente. Gardez la discussion ouverte pour réessayer à la reconnexion.','Ожидание отправки. Оставьте чат открытым до подключения.'],
    sessionNeeded:['Sign in again to open chat.','سجّل الدخول مجدداً لفتح الدردشة.','Sohbet için yeniden giriş yapın.','Reconnectez-vous pour ouvrir la discussion.','Войдите снова, чтобы открыть чат.'],
    initFailed:['Could not open chat.','تعذّر فتح الدردشة.','Sohbet açılamadı.','Impossible d’ouvrir la discussion.','Не удалось открыть чат.'],
    roomsFailed:['Could not load conversations.','تعذّر تحميل قائمة المحادثات.','Sohbetler yüklenemedi.','Impossible de charger les discussions.','Не удалось загрузить список чатов.'],
    feedFailed:['Could not load messages.','تعذّر تحميل الرسائل.','Mesajlar yüklenemedi.','Impossible de charger les messages.','Не удалось загрузить сообщения.'],
    membersFailed:['Could not load room members.','تعذّر تحميل أعضاء الغرفة.','Oda üyeleri yüklenemedi.','Impossible de charger les membres.','Не удалось загрузить участников.'],
    sendFailed:['Couldn’t send','تعذّر الإرسال','Gönderilemedi','Échec de l’envoi','Не отправлено'],
    retry:['Retry','إعادة المحاولة','Yeniden dene','Réessayer','Повторить'],selected:['Selected','محدد','Seçili','Sélection','Выбрано'],back:['Conversations','المحادثات','Sohbetler','Conversations','Беседы'],
    created:['Group created','تم إنشاء المجموعة','Grup oluşturuldu','Groupe créé','Группа создана'],renamed:['Group updated','تم تعديل المجموعة','Grup güncellendi','Groupe modifié','Группа изменена'],
    unread:['Unread','غير مقروءة','Okunmadı','Non lus','Не прочитано'],preview:['Preview','معاينة','Önizleme','Aperçu','Просмотр'],nextMatch:['Next match','النتيجة التالية','Sonraki sonuç','Résultat suivant','Следующее совпадение'],
    previousMatch:['Previous match','النتيجة السابقة','Önceki sonuç','Résultat précédent','Предыдущее совпадение'],
    noMatches:['No matches on this page','ما في نتائج بهالصفحة','Bu sayfada eşleşme yok','Aucun résultat sur cette page','На этой странице совпадений нет'],
    clearSearch:['Clear search','مسح البحث','Aramayı temizle','Effacer la recherche','Очистить поиск'],
    jumpUnread:['Jump to unread messages','روح للرسائل غير المقروءة','Okunmamış mesajlara git','Aller aux messages non lus','К непрочитанным сообщениям'],
    noUnreadHere:['No unread marker on this page','ما في علامة رسائل غير مقروءة بهالصفحة','Bu sayfada okunmamış işareti yok','Aucun repère de messages non lus sur cette page','На этой странице нет отметки непрочитанных'],
    videoNote:['Record video','تسجيل فيديو','Video kaydet','Enregistrer une vidéo','Записать видео'],
    captureFailed:['Recording unavailable. You can choose an existing file.','تعذّر التسجيل. يمكنك اختيار ملف من الجهاز.','Kayıt yapılamadı. Cihazdan bir dosya seçebilirsiniz.','Enregistrement indisponible. Vous pouvez choisir un fichier.','Запись недоступна. Можно выбрать файл с устройства.'],
    cameraPreview:['Camera preview','معاينة الكاميرا','Kamera önizlemesi','Aperçu de la caméra','Предпросмотр камеры'],
    supportUnavailable:['Company support chat is unavailable.','محادثة دعم الشركة غير متاحة.','Şirket destek sohbeti kullanılamıyor.','La discussion avec le support est indisponible.','Чат поддержки компании недоступен.'],
    newMessages:['New messages','رسائل جديدة','Yeni mesajlar','Nouveaux messages','Новые сообщения'],
    moreFiles:['More files','المزيد من الملفات','Daha fazla dosya','Plus de fichiers','Ещё файлы'],
    nativeFiles:['My files','ملفاتي','Dosyalarım','Mes fichiers','Мои файлы'],
    noFiles:['No files available.','لا توجد ملفات متاحة.','Kullanılabilir dosya yok.','Aucun fichier disponible.','Нет доступных файлов.'],
    financeBook:['Open accounting in Mark Robot','فتح المحاسبة في مارك روبوت','Mark Robot’ta muhasebeyi aç','Ouvrir la comptabilité dans Mark Robot','Открыть учёт в Mark Robot'],
    invoiceBalances:['Invoice balances','أرصدة الفواتير','Fatura bakiyeleri','Soldes des factures','Остатки по счетам'],
    offlineMode:['Offline','دون اتصال','Çevrimdışı','Hors ligne','Нет сети'],
    pendingSync:['Waiting to send','بانتظار الإرسال','Gönderim bekliyor','En attente d’envoi','Ожидают отправки'],
    syncChat:['Sync now','زامن الآن','Şimdi eşitle','Synchroniser','Синхронизировать'],
    deviceFull:['Storage full','مساحة التخزين ممتلئة','Depolama dolu','Stockage plein','Хранилище заполнено'],
    offlineInbox:['No conversations are saved on this device for this account. Connect to load them.','لا توجد محادثات محفوظة لهذا الحساب على هذا الجهاز. اتصل بالإنترنت لتحميلها.','Bu hesap için cihazda kayıtlı sohbet yok. Yüklemek için bağlanın.','Aucune discussion de ce compte n’est enregistrée sur cet appareil. Connectez-vous pour les charger.','На устройстве нет сохранённых бесед этого аккаунта. Подключитесь к интернету, чтобы загрузить их.'],
    reconnectInbox:['Your conversations will appear when the connection returns.','ستظهر محادثاتك عند عودة الاتصال.','Bağlantı geri geldiğinde sohbetleriniz görüntülenir.','Vos discussions apparaîtront au retour de la connexion.','Ваши беседы появятся после восстановления связи.'],
    loading:['Loading…','جار التحميل…','Yükleniyor…','Chargement…','Загрузка…'],
    mediaOffline:['Connect to load this preview.','اتصل بالإنترنت لتحميل المعاينة.','Bu önizlemeyi yüklemek için bağlanın.','Connectez-vous pour charger cet aperçu.','Подключитесь для загрузки предпросмотра.'],
    mediaFailed:['Preview unavailable. Tap to open or retry.','المعاينة غير متاحة. اضغط لفتحها أو إعادة المحاولة.','Önizleme kullanılamıyor. Açmak veya yeniden denemek için dokunun.','Aperçu indisponible. Touchez pour ouvrir ou réessayer.','Предпросмотр недоступен. Нажмите, чтобы открыть или повторить.']
  };
  function mount({container,api,lang,params={},initialState=null}){
    let language=lang||'en',me=null,rooms=[],room=null,feed=null,members=[],generation=0,feedSeq=0,roomSeq=0,alive=true,polling=false;
    let filter='',query='',before=null,stack=[],archived=false,screen='rooms',selected=new Set(),lastFeed='',roomsView='',matchId=null;
    let roomFilter='allChats',roomSearch='',pagingView='';
    const stages=['measurements','approval','production','delivery'];
    const draftBases=new Map(),draftMentions=new Map(),noticeCursors=new Map(),draftConflicts=new Set();
    const identity=()=>{if(api.getCacheIdentity)return api.getCacheIdentity()||'';const s=api.getSession?.();return JSON.stringify([s?.currentAccount?.id,s?.workspaceId,s?.sessionVersion,s?.authGeneration]);};
    const mountedIdentity=identity();
    const roomViews=new Map();
    let restoredView=false,openingRoom=0,initializing=true,roomsLoaded=false,waitingForInbox=false;
    const boundDialogs=new Map();
    let editingMentions=new Map();
    let sheetObserver=null,fitSheet=()=>{},updateComposeAction=()=>{};
    let noticesReady=false,incomingNotice=null,targeting=null,noticeWatermark='0';
    const staff=()=>{const session=api.getSession?.(),role=session?.currentAccount?.role||session?.role;return !!role&&role!=='customer';};
    let memberLoad=null,memberRoom='';
    let reportedRead='0',reportingRead=null,pendingIncoming=0,unreadStart=null;
    let restoringComposer=null,enteringRoomDraft=null,reply=null,lostReply=false,contextOrigin=null,editing=null,attached=null,sending=false,recording=null,requestingCapture=false,recordRequest=0,lastTyping=0,draftTimer,searchTimer,expiryTimer,written=false;
    const retrySends=new Map(),durable=new Map(),drafts=new Map(),thumbs=new Map(),previewJobs=new Map(),previewQueue=[],previewTargets=new WeakMap(),ui=C.surface(container,api,()=>language,words),{t,run}=ui;
    let settingsPanel=null,smartPanel=null,workPanel=null,companyPanel=null,cloudBot=null,nativeChat=null;
    let workPanelAssistant=false,briefGuard=null;
    const workReceipts=new Map(),audioReceipts=new WeakMap();
    let activity=null, activityRoom=null, activityAt=0, activityBusy=false, activityRevision=0;
    let contactProfile=null;
    const presenceWords={ar:['آخر ظهور','إظهار آخر ظهور','نشط في المحادثات','إخفاء آخر ظهور','إظهار آخر ظهور'],en:['Last seen','Show last seen','Active in chats','Hide last seen','Show last seen'],tr:['Son görülme','Son görülmeyi göster','Sohbetlerde aktif','Son görülmeyi gizle','Son görülmeyi göster'],fr:['Vu pour la dernière fois','Afficher la dernière activité','Actif dans les discussions','Masquer la dernière activité','Afficher la dernière activité'],ru:['Последний раз','Показывать время посещения','В сети в чатах','Скрыть время посещения','Показывать время посещения']};
    const activityCopy=()=>presenceWords[language]||presenceWords.en;
    function dialog(caption){
      if(settingsPanel?.isOpen())return settingsPanel.dialog(caption);
      const panel=ui.dialog(caption);
      panel.d.setAttribute('aria-label',caption);
      return panel;
    }
    let previewActive=0;
    const stickers=root.WFChatStickers;
    const edit=()=>api.can('chat.edit'),del=()=>api.can('chat.delete');
    async function req(action,data={},options){
      try{return await api.request('chat.'+action,data,options);}
      catch(error){throw Object.assign(new Error(error?.message||'CHAT_REQUEST_FAILED'),{code:error?.code,status:error?.status,action});}
    }
    async function refreshActivity(force=false){
      if(!alive||!me||root.document.hidden||activityBusy||(!force&&Date.now()-activityAt<20000))return;
      const selected=room?.kind==='direct'?room.id:null,identityAtStart=identity(),revision=activityRevision;
      activityBusy=true;activityAt=Date.now();
      try{
        const result=await req('presence',selected?{roomId:selected}:{},{refresh:true});
        if(!alive||identity()!==identityAtStart||revision!==activityRevision)return;
        if(selected!==(room?.kind==='direct'?room.id:null)){activityAt=0;return;}
        activity={enabled:result.enabled===true,lastSeenAt:result.lastSeenAt||null};activityRoom=selected;
        if(selected&&room?.id===selected)drawRoomHead();
      }catch(_){}
      finally{activityBusy=false;if(alive&&!root.document.hidden&&room?.kind==='direct'&&room.id!==activityRoom&&activityAt===0)refreshActivity(true);}
    }
    function activityLabel(){
      if(!room||activityRoom!==room.id||!activity?.enabled||!activity.lastSeenAt)return '';
      const seen=new Date(activity.lastSeenAt);
      if(!Number.isFinite(seen.getTime())||seen.getTime()>Date.now()+60000)return '';
      return activityCopy()[0]+' · '+new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short'}).format(seen);
    }
    async function activitySettings(){
      const {d,body}=dialog(activityCopy()[1]);
      const hint={ar:'عند إخفاء آخر ظهورك، لن يظهر لك آخر ظهور الآخرين.',en:'When you hide your last seen, you cannot see others’ last seen.',tr:'Son görülmenizi gizlediğinizde başkalarının son görülmesini göremezsiniz.',fr:'Si vous masquez votre dernière activité, vous ne voyez pas celle des autres.',ru:'Если вы скрываете своё время посещения, время других пользователей не отображается.'};
      const label=el('p',hint[language]||hint.en), toggle=act('',async()=>{
        const enabled=!activity?.enabled;toggle.disabled=true;activityRevision++;
        try{
          const result=await req('presence',{enabled},{refresh:true});
          if(!alive||!d.open)return;
          activity={enabled:result.enabled===true,lastSeenAt:null};activityRoom=null;activityAt=0;
          draw();refreshActivity(true);
        }catch(error){actionStatus(error);}
        finally{toggle.disabled=false;}
      });
      function draw(){toggle.textContent=activity?.enabled?activityCopy()[3]:activityCopy()[4];toggle.setAttribute('aria-pressed',String(!!activity?.enabled));}
      body.append(label,toggle);draw();
      if(!activity){toggle.disabled=true;await refreshActivity(true);if(d.open){draw();toggle.disabled=!activity;}}
    }
    const feedQuery=()=>({roomId:room?.id,before,query,starred:filter==='starred',mentioned:filter==='mentioned',kind:['image','video','audio','files','links'].includes(filter)?filter:null});
    function savedProjection(action,value,p={}){
      if(!value)return null;
      const projected=root.WFModuleTransport?.projection?.('chat.'+action,value,p)||null;
      if(!projected)return null;
      try{const text=JSON.stringify(projected);return text.length<=1048576?JSON.parse(text):null;}catch(_){return null;}
    }
    const asPreview=value=>({...value,_sync:{source:'device',stale:true,cachedAt:value?._sync?.cachedAt||new Date().toISOString()}});
    const pageCeilings=new Map();
    let visibleReading=null,displayedQuery='';
    function readingPosition(){
      if(!feedBox.clientHeight&&visibleReading?.roomId===room?.id)return visibleReading;
      const top=feedBox.getBoundingClientRect().top;
      const anchor=Array.from(feedBox.querySelectorAll('[data-timeline-key]')).find(row=>row.getBoundingClientRect().bottom>top);
      const position={roomId:room?.id,scroll:feedBox.scrollTop,bottom:nearLatest(),anchor:anchor?.dataset.timelineKey||null,offset:anchor?anchor.getBoundingClientRect().top-top:0};
      if(room&&feedBox.clientHeight)visibleReading=position;
      return position;
    }
    function rememberRoom(){
      if(!room||!feed||!alive||identity()!==mountedIdentity||!api.can('chat.view'))return;
      const value=savedProjection('feed',feed,feedQuery());if(!value)return;
      const view={id:room.id,feed:value,members:savedProjection('members',{members})?.members||[],before,query,filter,stack:[...stack],
        until:pageCeilings.get(room.id+':'+before),...readingPosition()};
      roomViews.delete(room.id);roomViews.set(room.id,view);
      while(roomViews.size>8)roomViews.delete(roomViews.keys().next().value);
    }
    function restoreReading(view){
      if(!view)return;
      if(view.bottom&&!before&&!query&&!filter)feedBox.scrollTop=feedBox.scrollHeight;
      else{
        feedBox.scrollTop=view.scroll||0;
        const row=Array.from(feedBox.querySelectorAll('[data-timeline-key]')).find(item=>item.dataset.timelineKey===view.anchor||item.dataset.msg===view.anchor);
        if(row)feedBox.scrollTop+=row.getBoundingClientRect().top-feedBox.getBoundingClientRect().top-(view.offset||0);
      }
      toggleLatest();
    }
    function captureViewState(){
      if(!alive||!mountedIdentity||identity()!==mountedIdentity||!api.can('chat.view'))return null;
      rememberRoom();
      if(room&&written&&plainComposer()&&!sending)drafts.set(room.id,draft.value);
      const inbox=savedProjection('rooms',{rooms}),profile=savedProjection('init',{me});
      if(!inbox||!profile)return null;
      const state={identity:mountedIdentity,me:profile.me,rooms:inbox.rooms,roomId:screen==='room'?room?.id:null,roomFilter,roomSearch,archived,
        listScroll:roomList.scrollTop,views:[...roomViews],drafts:[...drafts].map(([id,text])=>{
          return [id,text,observedDraft(id,text)];
        }),draftBases:[...draftBases],draftConflicts:[...draftConflicts],
        draftMentions:[...draftMentions].map(([id,value])=>[id,[...value]])};
      try{if(JSON.stringify(state).length<=2097152)return state;state.views=[];return JSON.stringify(state).length<=2097152?state:null;}catch(_){return null;}
    }
    const act=(label,fn,cls)=>button(label,run(fn),cls);
    const shapes={packArrow:'M9 5l7 7-7 7',businessBadge:'M12 2l8 4v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6zM8 12l2.5 2.5L16 9',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',retry:'M20 7v5h-5 M20 12a8 8 0 1 0-2.4 5.7',back:'M19 12H5m6-6-6 6 6 6',search:'M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',direct:'M4 5h12M4 9h9M4 13h6M14 20l2.5-.5L22 14l-2-2-5.5 5.5z',group:'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M20 8v6m-3-3h6',profile:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',archive:'M3 4h18v4H3zM5 8v12h14V8M10 12h4',voice:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-3 0h6',send:'M22 2L9 15m13-13-7 20-4-9-9-4z',attach:'M17 7v10a5 5 0 0 1-10 0V5a3 3 0 0 1 6 0v12a1 1 0 0 1-2 0V6',more:'M12 4h.01M12 12h.01M12 20h.01',close:'M6 6l12 12M6 18 18 6',document:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',gallery:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 16l5-5 5 5 3-3 5 5M15 7h.01',camera:'M8 5l1-2h6l1 2h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',quick:'m13 2-9 12h7l-1 8 10-13h-7z',order:'M9 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-4M9 2h6v4H9zM7 11h10M7 16h7',location:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',folder:'M3 5h6l2 2h10v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 11h18',video:'M4 5h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM17 10l5-3v10l-5-3'};
    shapes.sent='m5 12 4 4L20 5'; shapes.read='m2 12 4 4L17 5m-5 10 2 2L24 6';
    shapes.dockRooms='M21 11a8 8 0 0 1-8 8H8l-5 3 1.5-5A8 8 0 0 1 3 12v-1a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8zM8 9h8m-8 4h5';
    shapes.dockCalls='M6 3h3l2 5-2 2a14 14 0 0 0 5 5l2-2 5 2v3a3 3 0 0 1-3 3C10 20 4 14 3 6a3 3 0 0 1 3-3z';
    shapes.latest='M5 9l7 7 7-7';
    shapes.poll='M4 3v17h17M8 15v-4m5 4V6m5 9V9';
    shapes.assistant='M13 4H9a6 6 0 0 0-6 6v2a6 6 0 0 0 6 6h2l4 3v-4a6 6 0 0 0 4-5v-1m-1-8 1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3M8 11h5';
    shapes.assistantSettings='M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4';
    shapes.stop='M7 7h10v10H7z';
    shapes.roomGroup='M12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM5.5 19v-1a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v1M5.9 7.2a2.4 2.4 0 0 0 0 4.6m12.2-4.6a2.4 2.4 0 0 1 0 4.6M4.7 14.5A3.5 3.5 0 0 0 2 18m17.3-3.5A3.5 3.5 0 0 1 22 18';
    shapes.roomTeam='M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M4 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm-2 6h20m-12 0v2h4v-2';
    // Two layers keep the identity legible both at dock size and in group avatars.
    const wowGlyphs=root.WFMarkChatApp?{
      dockRooms:['M4 6.5A4 4 0 0 1 8 2.5h9a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-7L4 22V6.5Z','M8 8h9m-9 4h6'],
      dockCalls:[shapes.dockCalls,'M15 3a7 7 0 0 1 6 6m-6-2.5a3.5 3.5 0 0 1 2.5 2.5'],
      dockMore:['M3 5a2 2 0 0 1 2-2h4v6H3ZM3 15h6v6H5a2 2 0 0 1-2-2ZM15 15h6v4a2 2 0 0 1-2 2h-4Z','M18 2.5v7m-3.5-3.5h7'],
      direct:['M13 4H7a4 4 0 0 0-4 4v9a4 4 0 0 0 4 4h9a4 4 0 0 0 4-4v-5','M9 15l1-4L18 3a2 2 0 1 1 3 3l-8 8Z'],
      roomGroup:['M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5.5 20v-1.5a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5V20Z','M5.5 6a3 3 0 0 0 0 6m13-6a3 3 0 0 1 0 6M4.5 14A4 4 0 0 0 2 18m17.5-4a4 4 0 0 1 2.5 4'],
      roomTeam:['M5 7h14a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3Z','M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 13h20m-12 0v2h4v-2'],
      pin:['M13 3l8 8-3.5 1.2-3.7 4.2.3 3.2-9.7-9.7 3.2.3 4.2-3.7Z','m9.3 14.7-6.1 6.1'],
      search:['M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z','m16 16 5 5'],
      camera:['M3 8a2 2 0 0 1 2-2h3l1-2h6l1 2h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z','M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z']
    }:null;
    function glyph(key){
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
      for(const [name,value] of Object.entries({viewBox:'0 0 24 24',width:'21',height:'21',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(name,value);
      svg.setAttribute('focusable','false');
      path.setAttribute('vector-effect','non-scaling-stroke');
      const layers=wowGlyphs?.[key];
      if(layers){
        svg.setAttribute('data-wow-glyph',key);
        path.setAttribute('d',layers[0]);path.setAttribute('fill','currentColor');path.setAttribute('fill-opacity','.15');
        const detail=document.createElementNS(svg.namespaceURI,'path');
        detail.setAttribute('d',layers[1]);detail.setAttribute('stroke-width','2');
        svg.append(path,detail);
        return svg;
      }
      path.setAttribute('d',key==='emoji'?'M14 21H9a6 6 0 0 1-6-6V9a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v5l-7 7ZM14 21v-4a3 3 0 0 1 3-3h4M8 9h.01M16 9h.01M8 14a4 4 0 0 0 5 2':key==='reply'?'M9 5 3 11l6 6M3 11h10a7 7 0 0 1 7 7v2':shapes[key]);svg.append(path);return svg;
    }
    function iconButton(key,label,fn,cls=''){
      const b=act('',fn,'wf-chat-icon '+cls);b.title=label;b.setAttribute('aria-label',label);b.append(glyph(key));return b;
    }
    function moreTools(key,label,cls=''){
      const group=el('details',null,'wf-chat-more-tools '+cls),summary=el('summary',null,'wf-chat-icon'),menu=el('div',null,'wf-chat-more-menu');
      summary.setAttribute('role','button');summary.setAttribute('aria-label',label);summary.setAttribute('aria-expanded','false');summary.title=label;summary.append(glyph(key));menu.setAttribute('aria-label',label);group.append(summary,menu);
      group.addEventListener('toggle',()=>{
        summary.setAttribute('aria-expanded',String(group.open));
        if(group.open)for(const other of app.querySelectorAll('.wf-chat-more-tools[open]'))if(other!==group)other.open=false;
      });
      group.addEventListener('focusout',event=>{if(group.open&&event.relatedTarget&&!group.contains(event.relatedTarget))group.open=false;});
      menu.onclick=e=>{if(e.target.closest('button'))group.open=false;};group.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();group.open=false;summary.focus();}};return {group,menu,summary};
    }
    const app=el('section',null,'wf-chat'),side=el('aside',null,'wf-chat-side'),sideTools=el('div',null,'wf-chat-sidebar-tools'),roomList=el('div',null,'wf-chat-rooms'),
      main=el('section',null,'wf-chat-main'),head=el('header',null,'wf-chat-head'),browse=el('div',null,'wf-chat-browse'),selection=el('div',null,'wf-chat-selection'),
      feedBox=el('div',null,'wf-chat-feed'),paging=el('div',null,'wf-chat-paging'),indicators=el('span',null,'wf-chat-indicators'),composer=el('div',null,'wf-chat-composer'),
      status=el('div',null,'wf-chat-status'),draft=el('textarea'),draftInfo=el('div',null,'wf-chat-draft-info'),mentions=el('div',null,'wf-chat-mentions'),sendTools=el('div',null,'wf-chat-send-tools');
    let typingIndicatorTimer=0;
    status.setAttribute('role','status');indicators.setAttribute('role','status');feedBox.setAttribute('role','log');feedBox.setAttribute('aria-live','off');
    const thread=el('div',null,'wf-chat-thread'),leadingTools=el('div',null,'wf-chat-leading-tools'),emojiTools=el('div',null,'wf-chat-emoji-tools'),trailingTools=el('div',null,'wf-chat-trailing-tools'),inputShell=el('div',null,'wf-chat-input-shell');
    draft.maxLength=8000;draft.rows=1;draft.dir='auto';draft.dataset.wfNativeKeyboard='';app.append(side,main);side.append(sideTools,roomList);main.append(head,browse,selection,thread,composer,status);thread.append(feedBox,paging);composer.append(draftInfo,mentions,sendTools);inputShell.append(emojiTools,draft,leadingTools);sendTools.append(inputShell,trailingTools);container.append(app);
    const scrollProgress=root.WFMarkChatApp&&root.WOWScrollProgress?
      [roomList,feedBox].map(view=>root.WOWScrollProgress.mount(view,()=>language)):[];
    const incoming=el('div',null,'wf-chat-incoming');
    const draftTools=root.WFChatComposerTools?.create({
      draft,lang:()=>language,dialog,scope:()=>room?`${room.id}:${generation}`:null,
      allowed:()=>!!room&&roomNow(room.id)&&edit()&&!sending&&!recording&&!requestingCapture&&!draft.hidden&&!draft.disabled&&restoringComposer!==generation
    });
    const reader=root.WFChatThreadReader?.create({
      lang:()=>language,
      snapshot:()=>room&&roomNow(room.id)?{roomId:room.id,messages:feed?.messages||[]}:null,
      jump:id=>jumpToVisibleMessage(id,{focus:true,defer:true})
    });
    feedBox.dataset.chatTimeline='room';
    feedBox.addEventListener('wf-chat-call-history',()=>{if(feed&&roomNow(room?.id))redrawTimeline();});
    const composerPrimary=iconButton('voice',t('voice'),()=>composerPrimary.dataset.action==='voice'?startRecord('audio'):send(),'wf-chat-primary-action');
    const micGesture=root.WFChatVoiceNotes?.bindMicrophone?.(composer,{
      start:()=>startRecord('audio'),isRecording:()=>recording?.kind==='audio',
      finish:keep=>{stopRecord(keep);drawComposer();if(!keep)status.textContent=t('recordCanceled');},
      lock:()=>{drawComposer();status.textContent=t('handsFree');}
    });
    incoming.hidden=true;incoming.setAttribute('aria-live','polite');
    let productionDraft=null,stageSerial=0,productionCheck=0;
    const heldCaptions=new Map();
    const production=root.WFChatProduction?.create({api,lang:()=>language,room:()=>room,me:()=>me,roomNow,dialog,t,notice:ui.notice,el,act,stage:descriptor=>{
      if(!room||!edit()||sending||restoringComposer===generation||!room.productionAllowed)return;
      beginContext();clearTimeout(draftTimer);productionDraft={...descriptor,key:++stageSerial};attached=null;editing=null;drawComposer();draft.focus();
    }});
    function currentAsset(message){
      return !document.hidden&&roomNow(message.roomId)&&identity()===mountedIdentity&&
       feed?.messages.some(row=>row.id===message.id&&row.asset?.id===message.asset?.id&&(!row.expiresAt||Date.parse(row.expiresAt)>Date.now()));
    }
    async function localAsset(message,signal){
      if(!currentAsset(message)||signal?.aborted)throw Error('ACCESS_DENIED');
      const cached=await api.localChatMedia?.get(message,feedQuery()).catch(()=>null);
      if(!currentAsset(message)||signal?.aborted)throw Error('ACCESS_DENIED');
      if(cached instanceof Blob&&cached.size)return cached;
      const handle=await req('asset',{roomId:message.roomId,messageId:message.id});
      if(!currentAsset(message)||signal?.aborted)throw Error('ACCESS_DENIED');
      const blob=await C.downloadBlob(handle,signal);
      if(!currentAsset(message)||signal?.aborted)throw Error('ACCESS_DENIED');return blob;
    }
    function keepOpenedAsset(message,blob){
      if(!message.expiresAt&&currentAsset(message))api.localChatMedia?.put(message,feedQuery(),blob).catch(()=>{});
    }
    const voiceNotes=root.WFChatVoiceNotes?.create({lang:()=>language,el,act,roomNow,isCapturing:()=>requestingCapture||!!recording,
      load:localAsset,remember:keepOpenedAsset});
    const chatLocation=root.WFChatLocation?.create({api,lang:()=>language,room:()=>room,roomNow,dialog,el,act,
      stage:({roomId,text})=>{
        if(!roomNow(roomId)||!edit()||sending||editing||recording||requestingCapture||productionDraft)return false;
        const value=draft.value+(draft.value&&!/\s$/u.test(draft.value)?'\n':'')+text;
        if(value.length>draft.maxLength)return false;
        draft.value=value;draft.dispatchEvent(new Event('input'));drawComposer();draft.focus();return true;
      }});
    const reportContact=root.WFCompanyReportContact?.create({api,displayName:()=>me?.name||me?.username||'',lang:()=>language,dialog,el,act});
    const guide=root.WFMarkChatGuide?.create({api,lang:()=>language,dialog,el,act,
      available:()=>({production:!!production&&api.can('manufacturing.view'),canEdit:edit(),mentions:staff(),voice:!!voiceNotes,location:!!chatLocation})});
    const picker=el('input');picker.type='file';picker.hidden=true;composer.append(picker);
    // Calls never start automatically: only a user tap requests the microphone.
    // Owner/customer/staff identity and chat membership remain server-authoritative.
    const callUI=api.callUi||root.WFChatCallUI?.mount?.({container:app,historyContainer:feedBox,api,lang:()=>language,invitation:params.callId?{roomId:params.roomId,callId:params.callId}:null});
    const detachCalls=api.callUi?.attach(app,feedBox,drawCallAvatar);
    if(params.callId)api.callUi?.receiveInvitation({roomId:params.roomId,callId:params.callId});
    const roomName=r=>H.avatarName(r?.name,H.avatarName(r?.peer?.name,r?.peer?.username||r?.username))||t(r?.kind==='team'?'team':r?.kind==='group'?'groupChat':'direct');
    const directory=root.WFChatCallDirectory?.create({reportContact,readHistory:api.readCached?roomId=>api.readCached('chat.call.history',{roomId}):null,currentRooms:()=>alive&&roomsLoaded&&identity()===mountedIdentity&&!api.isRevalidating?.()?rooms:null,host:app,lang:()=>language,
      request:(action,data,force)=>api.request('chat.'+action,data,{refresh:force===true}),
      allowed:()=>alive&&identity()===mountedIdentity&&api.can('chat.view')&&edit(),online:()=>pollOnline()&&api.getSession?.()?.authenticated!==false,
      userId:()=>api.getSession?.()?.userId||me?.id,roomName,addAvatar,personAvatar,staff,chatText:t,dialog,
      busy:()=>!callUI||callUI.hasActiveCall?.(),redial:(r,kind)=>callUI?.startPrivate(r,kind),resolveRoom:resolveCallRoom,
      start:(r,kind)=>{const entering=openRoom(r.id);
        const calling=roomNow(r.id)&&edit()&&!callUI?.hasActiveCall?.()?(r.kind==='direct'?callUI?.startPrivate(r,kind):callUI?.startRoom(r,kind)):null;
        return Promise.all([entering,calling]);}});
    function openCallHistory(){directory?.open();}
    const chatDock=el('nav',null,'wf-chat-dock');
    app.append(chatDock);
    function updateDock(){
      const current=app.dataset.callHistory==='open'?'calls':(settingsPanel?.isOpen()||smartPanel?.isOpen()||workPanel?.isOpen()||companyPanel?.isOpen())?'more':'rooms';
      if(wowGlyphs){
        const selected=chatDock.querySelector('[data-tab="'+current+'"]');
        const index=Array.prototype.indexOf.call(chatDock.children,selected);
        if(index>=0)chatDock.style.setProperty('--wow-index',String(index));
        chatDock.style.setProperty('--wow-tabs',String(chatDock.childElementCount));
        chatDock.dataset.active=current;
      }
      for(const b of chatDock.children){
        if(b.dataset.tab===current)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
      }
    }
    function renderDock(){
      chatDock.replaceChildren();chatDock.setAttribute('aria-label',title[language]||title.en);
      for(const [id,label,icon] of [['rooms','rooms','dockRooms'],['calls','dockCalls','dockCalls'],['more','dockMore','more']]){
        if(id==='calls'&&(!directory||!edit()))continue;
        const item=button('',()=>{
          if(!alive||identity()!==mountedIdentity||!api.can('chat.view'))return;
          workPanel?.close();
          companyPanel?.close();
          smartPanel?.close();
          if(id==='calls'){if(!edit())return;settingsPanel?.close();directory?.open();}
          else if(id==='more'){directory?.close();openChatSettings();}
          else {directory?.close();settingsPanel?.close();if(room)leaveRoom();nativeChat?.resume();}
          updateDock();
        });
        item.dataset.tab=id;item.append(glyph(wowGlyphs&&id==='more'?'dockMore':icon),el('span',t(label)));chatDock.append(item);
      }
      updateDock();
    }
    const dockObserver=new MutationObserver(updateDock);
    dockObserver.observe(app,{childList:true,attributes:true,attributeFilter:['data-call-history']});
    function personAvatar(where,person,current){
      const face=el('span',null,'wf-chat-avatar');face.setAttribute('aria-hidden','true');avatarLabel(face,person.name,person.username);where.append(face);
      if(!person.avatar)return;
      const img=el('img');img.alt='';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();face.append(img);
      queueMicrotask(()=>setPreviewImage(img,{purpose:'profile',targetId:person.id},person.avatar,()=>alive&&identity()===mountedIdentity&&edit()&&current()));
    }
    const roomKind=r=>t(r.kind==='team'?'team':r.kind==='group'?'groupChat':'direct');
    function roomNow(id){return alive&&room?.id===id&&identity()===mountedIdentity&&api.can('chat.view');}
    function fitDraft(){
      updateComposeAction();
      fitSheet();
      if(composer.hidden||draft.hidden||!draft.clientWidth)return;
      const pinned=feed&&nearLatest();
      draft.style.height='auto';
      draft.style.height=(draft.scrollHeight+draft.offsetHeight-draft.clientHeight)+'px';
      if(pinned)feedBox.scrollTop=feedBox.scrollHeight;
    }
    const chatPage=container.closest('#page-chat'),viewport=root.visualViewport;
    const compactChat=root.matchMedia?.('(max-width:719px), (max-width:950px) and (max-height:500px)');
    const dismissMenus=event=>{
      for(const group of app.querySelectorAll('.wf-chat-more-tools[open]')){
        if(group.contains(event.target))continue;
        if(group.classList.contains('wf-chat-emoji-picker')&&emojiTools.contains(event.target))continue;
        group.open=false;
      }
    };
    const escapeMenus=event=>{if(event.key!=='Escape')return;const group=app.querySelector('.wf-chat-more-tools[open]');if(group){event.preventDefault();group.open=false;group.querySelector('summary')?.focus();}};
    root.document.addEventListener('pointerdown',dismissMenus);root.document.addEventListener('focusin',dismissMenus);root.document.addEventListener('keydown',escapeMenus);
    function exitChat(){
      if(root.WFMarkChatApp)return;
      // Keep the shared navigation guard in charge of unsent text and media.
      const back=chatPage?.querySelector(':scope > .wf-heading-row .sct-back-btn');
      if(back)back.click();else if(api.open)api.open('dashboard');else root.showPage?.('dashboard');
    }
    function fitPicker(){
      const picker=emojiTools.querySelector('details[open] .wf-wow-picker');
      if(!picker||!alive)return;
      const top=Math.max(viewport?.offsetTop||0,app.getBoundingClientRect().top);
      const room=Math.floor(composer.getBoundingClientRect().top-top-12);
      picker.style.setProperty('--wf-chat-picker-space',Math.max(140,room)+'px');
    }
    function fitKeyboard(){
      if(!alive||!chatPage||!viewport)return;
      if(emojiTools.querySelector('details[open]'))root.requestAnimationFrame(fitPicker);
      const inset=root.innerHeight-viewport.height;
      let available='';
      if(inset>100&&viewport.scale===1&&app.contains(document.activeElement)&&document.activeElement.matches('textarea,input')){
        // Keep the last row clear of the keyboard even when the viewport and layout round independently.
        const keyboardClearance=4;
        const height=viewport.offsetTop+viewport.height-chatPage.getBoundingClientRect().top-keyboardClearance;
        available=Math.max(0,height)+'px';
      }
      if(chatPage.style.getPropertyValue('--wf-chat-keyboard-space')===available)return;
      const pinned=feed&&nearLatest();
      chatPage.style.setProperty('--wf-chat-keyboard-space',available);
      if(pinned)feedBox.scrollTop=feedBox.scrollHeight;
    }
    viewport?.addEventListener('resize',fitKeyboard);viewport?.addEventListener('scroll',fitKeyboard);
    app.addEventListener('focusin',fitKeyboard);app.addEventListener('focusout',()=>queueMicrotask(fitKeyboard));
    root.addEventListener('resize',fitDraft);
    function closeDialogs(){draftTools?.close();reader?.close();cloudBot?.close();companyPanel?.close();workPanel?.close();smartPanel?.close();settingsPanel?.close();for(const d of container.querySelectorAll('dialog[open]'))d.close();}
    let screenMotion;
    function showScreen(value){
      for(const group of app.querySelectorAll('.wf-chat-more-tools[open]'))group.open=false;
      const changed=screen!==value;
      screen=value;app.dataset.screen=screen;(screen==='rooms'?side:main).append(status);
      if(screen==='rooms')side.insertBefore(incoming,roomList);else main.insertBefore(incoming,browse);
      if(!changed)return;
      screenMotion?.cancel();screenMotion=null;
      if(!compactChat?.matches||root.document.hidden||root.matchMedia('(prefers-reduced-motion: reduce)').matches||
         root.document.documentElement.dataset.wfMotion==='reduced')return;
      if(root.WFMarkChatApp&&root.WFNavigationMotion?.reveal){
        root.WFNavigationMotion.reveal(screen==='room'?head:sideTools,screen==='room'?1:-1);return;
      }
      const direction=(root.getComputedStyle(app).direction==='rtl'?-1:1)*(screen==='room'?1:-1);
      screenMotion=(screen==='room'?head:sideTools).animate?.([
        {transform:`translateX(${direction*12}px)`,opacity:.6},
        {transform:'none',opacity:1}
      ],{duration:180,easing:'cubic-bezier(.22,.72,.25,1)'});
    }
    function drawNotice(){
      const eligible=rooms.find(r=>r.id===incomingNotice?.roomId&&r.id!==room?.id&&!r.muted&&!r.archived&&Number(r.unread)>0&&r.last?.id===incomingNotice.messageId&&(!r.last.expiresAt||Date.parse(r.last.expiresAt)>Date.now()));
      if(!eligible||!me?.id||(api.getSession?.()?.currentAccount?.id!==me.id||identity()!==mountedIdentity)){incomingNotice=null;incoming.hidden=true;incoming.replaceChildren();return;}
      const messageId=incomingNotice.messageId;
      const open=act('',()=>{
        if(identity()!==mountedIdentity||!api.can('chat.view')){incomingNotice=null;drawNotice();return;}
        return openRoom(eligible.id,messageId);
      },'wf-chat-incoming-open');
      open.append(el('span',t(eligible.last.mentionedMe?'mentionedYou':'newInRoom')),el('strong',roomName(eligible)));
      incoming.replaceChildren(open,act(t('dismiss'),()=>{incomingNotice=null;drawNotice();}));incoming.hidden=false;
    }
    function observeInbox(result){
      if(result._sync?.stale||result._sync?.source==='device'){drawNotice();return;}
      let newest=null;
      for(const r of rooms){
        const previous=noticeCursors.get(r.id),latest=r.last?.id;
        if(noticesReady&&latest&&H.after(latest,previous??noticeWatermark)&&r.last.incoming&&Number(r.unread)>0&&!r.muted&&!r.archived&&r.id!==room?.id&&(!r.last.expiresAt||Date.parse(r.last.expiresAt)>Date.now())&&(!newest||H.after(latest,newest.messageId)))
          newest={roomId:r.id,messageId:latest};
        if(previous===undefined||H.after(latest,previous))noticeCursors.set(r.id,latest||'0');
      }
      const authorized=new Set(rooms.map(r=>r.id));
      for(const id of noticeCursors.keys())if(!authorized.has(id))noticeCursors.delete(id);
      for(const r of rooms)if(H.after(r.last?.id,noticeWatermark))noticeWatermark=r.last.id;
      noticesReady=true;if(newest)incomingNotice=newest;drawNotice();
    }
    function actionStatus(error){
      if(!alive||error?.code==='SESSION_CHECKING')return;
      const signIn=error?.status===401||['AUTH_REQUIRED','SESSION_EXPIRED','SESSION_REVOKED'].includes(error?.code);
      if(signIn||error?.code==='ACCESS_DENIED'||error?.code==='PERMISSION_DENIED'||error?.status===403){
        incomingNotice=null;drawNotice();
        if(signIn){previewEpoch++;suspendedDrafts.clear();composers.clear();roomViews.clear();noticeCursors.clear();noticesReady=false;noticeWatermark='0';draftMentions.clear();draftBases.clear();draftConflicts.clear();heldCaptions.clear();roomSeq++;me=null;rooms=[];drafts.clear();draftRooms.clear();retrySends.clear();durable.clear();clearPreviewImages();}
        else if(room){suspendedDrafts.delete(room.id);composers.delete(room.id);roomViews.delete(room.id);drafts.delete(room.id);draftBases.delete(room.id);draftConflicts.delete(room.id);draftMentions.delete(room.id);retrySends.delete(room.id);
          for(const [key,item] of durable)if(item.roomId===room.id)durable.delete(key);rooms=rooms.filter(r=>r.id!==room.id);}
        leaveRoom(false);closeDialogs();if(signIn)sideHeader();
        status.textContent=t(signIn?'sessionNeeded':'denied');return;
      }
      const stage={init:'initFailed',rooms:'roomsFailed',feed:'feedFailed',members:'membersFailed'}[error?.action];
      const reason=error?.code==='OFFLINE_NOT_CACHED'?'uncached':error?.code==='NETWORK'?'offline':'';
      status.textContent=[stage&&t(stage),reason&&t(reason)].filter(Boolean).join(' ')||t('failed');
      if(stage&&['init','rooms','feed','members'].includes(error.action)){
        const retry=act(t('retry'),async()=>{
          retry.disabled=true;
          try{
            if(!me||error.action==='init')await init();
            else if(error.action==='members'&&room){const id=room.id,res=await req('members',{roomId:id});if(roomNow(id))members=res.members||[];await loadFeed();}
            else if(error.action==='feed'&&room)await loadFeed();
            else await init();
            if(retry.isConnected)status.replaceChildren();
          }catch(next){actionStatus(next);}
        });status.append(' ',retry);
      }
    }
    function checkConfirm(label,task){
      const {d,body}=dialog(label);body.append(el('p',t('actionsConfirm')),act(label,async()=>{await task();d.close();},'wf-collab-danger'));
    }
    const avatarUrls=new Map();
    function rememberAvatar(key,blob){
      const url=URL.createObjectURL(blob);
      if(avatarUrls.has(key))URL.revokeObjectURL(avatarUrls.get(key));
      avatarUrls.set(key,url);
      if(avatarUrls.size>16){const oldest=avatarUrls.keys().next().value;URL.revokeObjectURL(avatarUrls.get(oldest));avatarUrls.delete(oldest);}
      return url;
    }
    function clearPreviewImages(){
      for(const url of avatarUrls.values())URL.revokeObjectURL(url);avatarUrls.clear();
      thumbs.clear();previewQueue.length=0;for(const job of previewJobs.values())job.consumers.clear();previewJobs.clear();
    }
    function drainPreviewImages(){
      while(previewActive<6&&previewQueue.length){
        const job=previewQueue.shift();
        for(const consumer of job.consumers)if(!consumer.current())job.consumers.delete(consumer);
        if(!job.consumers.size){previewJobs.delete(job.key);continue;}
        previewActive++;
        const active=()=>[...job.consumers].some(consumer=>consumer.current());
        (async()=>{
          const avatars=job.inboxAvatar&&api.localChatAvatars;
          if(avatars){
            const cached=await avatars.get(job.request,job.asset).catch(()=>null);
            if(!active())return;
            if(cached instanceof Blob&&cached.size)return rememberAvatar(job.key,cached);
            if(!pollOnline())return;
          }
          const handle=await req('asset',job.request);if(!active())return;
          const url=C.authorizedUrl(handle.url);
          if(avatars&&handle.digest&&['image/jpeg','image/png','image/webp'].includes(handle.mime)){
            try{
              const blob=await C.downloadBlob(handle);if(!active())return;
              if(blob.size&&blob.size<=1024*1024&&blob.type===handle.mime){
                avatars.put(job.request,job.asset,blob).catch(()=>{});
                return rememberAvatar(job.key,blob);
              }
            }catch{}
          }
          if(active())thumbs.set(job.key,{url,until:Date.parse(handle.expiresAt)});return url;
        })().then(url=>{
          if(url)for(const consumer of job.consumers)if(consumer.current())consumer.img.src=url;
        }).catch(error=>{for(const consumer of job.consumers)if(consumer.current())consumer.failed?.(error);}).finally(()=>{
          if(previewJobs.get(job.key)===job)previewJobs.delete(job.key);
          job.consumers.clear();previewActive--;drainPreviewImages();
        });
      }
    }
    function setPreviewImage(img,request,asset,scope=()=>true,failed=null){
      const key='preview:'+JSON.stringify([request.purpose,request.roomId,request.targetId,request.messageId,String(asset)]);
      const consumer={img,failed,current:()=>alive&&!!me&&identity()===mountedIdentity&&api.can('chat.view')&&img.isConnected&&previewTargets.get(img)===consumer&&scope()};
      previewTargets.set(img,consumer);if(!consumer.current())return;
      const inboxAvatar=rooms.some(r=>request.purpose==='room'&&r.id===request.roomId&&r.avatar===asset||
        request.purpose==='profile'&&r.peer?.id===request.targetId&&r.peer?.avatar===asset);
      const local=inboxAvatar&&avatarUrls.get(key);if(local){img.src=local;return;}
      const cached=thumbs.get(key);if(pollOnline()&&cached&&cached.until>Date.now()+3000){img.src=cached.url;return;}
      let job=previewJobs.get(key);
      if(!job){job={key,asset,inboxAvatar,request:{...request},consumers:new Set()};previewJobs.set(key,job);previewQueue.push(job);}
      job.consumers.add(consumer);drainPreviewImages();
    }
    function roomAvatarCurrent(id,asset,profileId){
      const current=rooms.find(value=>value.id===id);
      return !!current&&(profileId?current.peer?.id===profileId&&String(current.peer?.avatar)===String(asset):String(current.avatar)===String(asset));
    }
    function avatarLabel(where,name,username,kind){
      const fullName=H.avatarName(name,username),label=el('span',fullName,'wf-chat-avatar-name');label.dir='auto';
      where.dataset.avatarTone=String(H.avatarTone(fullName));where.dataset.avatarSize=H.avatarNameSize(fullName);where.title=fullName;
      if(kind==='team'||kind==='group'){
        const icon=glyph(kind==='team'?'roomTeam':'roomGroup');
        icon.classList.add('wf-chat-room-glyph');where.append(icon);
      }else where.append(label);
      return label;
    }
    function setCompanyBadge(host,room){
      let badge=host.querySelector('.wf-chat-company-badge');
      if(room.kind!=='direct'||room.peer?.owner!==true){badge?.remove();return;}
      if(!badge){
        badge=el('span',null,'wf-chat-company-badge');
        badge.setAttribute('role','img');badge.append(glyph('businessBadge'));host.append(badge);
      }
      badge.title=t('companyOwnerBadge');badge.setAttribute('aria-label',badge.title);
    }
    function addAvatar(where,r,scope=()=>true){
      const face=el('span',null,'wf-chat-avatar');avatarLabel(face,roomName(r),null,r.kind);face.dataset.kind=r.kind;face.setAttribute('aria-hidden','true');where.append(face);
      if(r.emoji)face.append(el('span',r.emoji,'wf-chat-avatar-emoji'));
      if(r.avatar||r.peer?.avatar){const img=el('img');img.alt='';img.referrerPolicy='no-referrer';face.append(img);
        img.onerror=()=>img.remove();
        const asset=r.avatar||r.peer.avatar,profileId=r.avatar?null:r.peer.id;
        queueMicrotask(()=>setPreviewImage(img,profileId?{purpose:'profile',targetId:profileId}:{purpose:'room',roomId:r.id},asset,()=>scope()&&roomAvatarCurrent(r.id,asset,profileId)));}
    }
    function drawCallAvatar(where,requestedRoom,peerId){
      if(!alive||identity()!==mountedIdentity||!api.can('chat.view')||!where?.append)return false;
      const candidate=rooms.find(value=>value.id===(requestedRoom?.id||requestedRoom));
      if(!candidate||candidate.kind==='direct'&&peerId&&candidate.peer?.id!==peerId)return false;
      const key=candidate.avatar||candidate.kind==='direct'&&candidate.peer?.avatar;if(!key)return false;
      const img=el('img');img.alt=roomName(candidate);img.referrerPolicy='no-referrer';img.className='wf-chat-call-avatar-image';img.onerror=()=>img.remove();where.append(img);
      const profileId=candidate.avatar?null:candidate.peer.id;
      queueMicrotask(()=>setPreviewImage(img,profileId?{purpose:'profile',targetId:profileId}:{purpose:'room',roomId:candidate.id},key,()=>roomAvatarCurrent(candidate.id,key,profileId)));return true;
    }
    let introMascot=true;
    const connectionLine=el('div',null,'wf-chat-connection-line'),connectionCopy=el('span');
    connectionCopy.setAttribute('role','status');
    const syncNow=act('',async()=>{
      if(!alive||identity()!==mountedIdentity||!api.can('chat.view')||syncNow.disabled)return;
      syncNow.disabled=true;
      try{await api.syncNow();if(alive&&identity()===mountedIdentity)await poll();}
      finally{syncNow.disabled=false;updateConnection();}
    });
    connectionLine.append(connectionCopy,syncNow);
    function updateConnection(){
      if(!alive||identity()!==mountedIdentity)return;
      let state;try{state=api.getConnection?.();}catch{return;}
      const offline=root.navigator.onLine===false||state?.online===false||state?.offlineVerified;
      let count=0,failed=0;
      for(const item of durable.values()){
        if(!item.state||item.state==='queued')count++;
        if(item.state==='failed')failed++;
      }
      const text=[state?.storage==='full'?t('deviceFull'):'',offline?t('offlineMode'):'',
        count?t('pendingSync')+' · '+count:'',failed?t('sendFailed')+' · '+failed:''].filter(Boolean).join('  /  ');
      if(connectionCopy.textContent!==text)connectionCopy.textContent=text;
      connectionLine.hidden=!text;syncNow.hidden=!!offline||!api.syncNow||!count;syncNow.textContent=t('syncChat');
    }
    const wow=!!(root.WFMarkChatApp&&H.inboxKey);
    const patterns=['None','Soft','Normal','Bold'];
    const paperRoot=root.document.documentElement;
    const paperActive=()=>wow&&alive&&!!mountedIdentity&&identity()===mountedIdentity&&api.can('chat.view');
    let paperChoice='Normal',paperTouched=false;
    // Store the visual choice only. Never store an account name or a room identifier.
    async function patternKey(){
      const {workspaceId,userId,currentAccount}=api.getSession?.()||{};
      const actor=userId||currentAccount?.id;
      if(!workspaceId||!actor||!root.crypto?.subtle)return null;
      const bytes=new TextEncoder().encode(JSON.stringify(['wow-paper-v1',workspaceId,actor]));
      const digest=await root.crypto.subtle.digest('SHA-256',bytes);
      return 'wow_paper_'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    }
    const paperStorage=wow?patternKey().catch(()=>null):null;
    function applyPattern(choice){
      paperChoice=choice;
      paperRoot.dataset.wowPattern=choice.toLowerCase();
    }
    if(wow){
      applyPattern('Normal');
      paperStorage.then(key=>{
        if(!key||paperTouched||!paperActive())return;
        try{
          const value=root.localStorage.getItem(key);
          if(patterns.includes(value))applyPattern(value);
        }catch{/* Local preferences are optional. */}
      });
    }
    let unreadCount,pins,pinKey,refreshPinAction,inboxResultCount,clearInboxSearch;
    const filterButtons=new Map();
    if(wow){
      try{
        pins=H.devicePins(api.getSession?.(),id=>alive&&!!mountedIdentity&&identity()===mountedIdentity&&api.can('chat.view')&&
          (!id||rooms.some(r=>r.id===id)),root.localStorage,root.crypto?.subtle);
      }catch{/* The room list still works if device preferences are disabled. */}
    }
    function loadPins(){
      if(!pins)return;
      const key=JSON.stringify(rooms.map(r=>r.id));
      if(key===pinKey)return;
      pinKey=key;
      pins.load(new Set(rooms.map(r=>r.id))).then(()=>{
        if(alive&&key===pinKey&&identity()===mountedIdentity&&api.can('chat.view')){drawRooms();refreshPinAction?.();}
      }).catch(()=>{pinKey=null;});
    }
    function revealRoomFilter(choice){
      if(!choice?.isConnected||choice.hidden)return;
      const rail=choice.parentElement,edge=rail.getBoundingClientRect(),box=choice.getBoundingClientRect();
      if(box.left<edge.left-.5)rail.scrollLeft+=box.left-edge.left;
      else if(box.right>edge.right+.5)rail.scrollLeft+=box.right-edge.right;
    }
    function pageRoomFilters(rail){
      const buttons=Array.from(rail.children).filter(b=>!b.hidden);
      const rtl=language==='ar',bounds=rail.getBoundingClientRect();
      const next=buttons.find(b=>{
        const box=b.getBoundingClientRect();
        return rtl?box.left<bounds.left-1:box.right>bounds.right+1;
      })||buttons[0];
      if(!next)return;
      const r=next.getBoundingClientRect();
      rail.scrollLeft+=rtl?r.right-bounds.right:r.left-bounds.left;
    }
    function chooseRoomFilter(key){
      roomFilter=key;
      for(const [name,item] of filterButtons)item.setAttribute('aria-pressed',String(name===key));
      drawRooms();
      if(wow){
        roomList.scrollTop=0;
        revealRoomFilter(filterButtons.get(key));
        root.WFNavigationMotion?.reveal(roomList);
      }
    }
    function sideHeader(){
      filterButtons.clear();unreadCount=null;roomsView='';
      renderDock();
      const heading=el('div',null,'wf-chat-inbox-heading'),controls=el('div',null,'wf-chat-chips wf-chat-side-actions');
      const caption=el('div',null,'wf-chat-inbox-title');caption.append(el('small',title[language]||title.en,'wf-chat-brand'),el('h3',t(archived?'archived':'rooms')));
      if(root.WFMarkChatApp)root.WOWChatBrand?.paint(caption.firstElementChild,language);
      heading.append(iconButton('back',t('backToApp'),exitChat,'wf-chat-exit'));
      const artwork=root.WFMarkChatApp?'/chat/icon-192.png?v=624':root.WFMarkSectionIcons?.artwork('chat');
      if(artwork){
        const mascot=el('img',null,'wf-chat-inbox-mascot');
        mascot.src=artwork;mascot.alt='';mascot.width=28;mascot.height=28;mascot.dataset.markMascot='chat';
        if(introMascot){mascot.dataset.markMascotEntry='';introMascot=false;}
        heading.append(mascot);
      }
      // Keep the live search field mounted during connection and permission updates.
      const retainedSearch=wow?sideTools.querySelector('.wf-chat-room-search'):null;
      heading.append(caption,controls);
      if(retainedSearch){
        for(const node of [...sideTools.children])if(node!==retainedSearch)node.remove();
        sideTools.prepend(heading);
      }else sideTools.replaceChildren(heading);
      const tools=moreTools('more',t('chatOptions'),'wf-chat-inbox-options');
      if(nativeChat)tools.menu.prepend(act(t('nativeChat'),()=>nativeChat.resume()));
      if(canUseWorkCenter())tools.menu.append(act(workTitle(),()=>{tools.summary.focus();openWorkCenter();}));
      if(canUseCompanyPanel())tools.menu.append(act(companyTitle(),()=>{tools.summary.focus();openCompanyPanel();}));
      if(canUseCloudBot()){
        const trigger=iconButton('assistant',botTitle(),()=>{trigger.focus({preventScroll:true});openCloudBot();},'wf-chat-cloud-trigger');
        controls.append(trigger);
      }
      if(canSeeDeliveries())tools.menu.append(act(deliveryLabel('title'),openSmartMode));
      tools.menu.append(act(t('chatSettings'),()=>openChatSettings()));
      const toggle=act(t(archived?'rooms':'archived'),()=>{archived=!archived;roomsView='';sideHeader();drawRooms();});toggle.setAttribute('aria-pressed',String(archived));tools.menu.append(toggle);
      if(edit()){
        controls.append(iconButton('direct',t('direct'),()=>peopleDialog('direct')));
        if(staff())tools.menu.append(act(t('group'),groupDialog));
        tools.menu.append(act(t('profile'),()=>openChatSettings('profile')));
      }
      if(guide&&me?.id&&api.getSession?.()?.authenticated&&identity()===mountedIdentity)tools.menu.append(guide.button());
      const sync=chatPage?.querySelector('.wf-module-sync-trigger');if(sync)tools.menu.append(act(t('syncStatus'),()=>openChatSettings('storage')));
      if(root.WFDeviceFeedback?.mount)tools.menu.append(act(t('soundTouch'),()=>openChatSettings('notifications')));
      if(root.WFMarkChatApp&&root.WOWChatUpdates)tools.menu.append(act(root.WOWChatUpdates.label(language),()=>root.WOWChatUpdates.open()));
      if(root.WFMarkChatApp&&(root.WowChatUpdatesPort?.postMessage||root.WFAppUpdates?.checkFromUser)){
        const check={ar:'البحث عن تحديث',en:'Check for updates',fr:'Rechercher une mise à jour',tr:'Güncellemeleri denetle',ru:'Проверить обновления'};
        const version=root.WowChatUpdatesPort&&root.navigator?.userAgent?.match(/MarkRobotAndroid\/(\d+\.\d+\.\d+)/)?.[1];
        tools.menu.append(act((check[language]||check.en)+(version?' · \u2066'+version+'\u2069':''),()=>{
          tools.group.open=false;tools.summary.focus({preventScroll:true});
          if(root.WowChatUpdatesPort?.postMessage)return root.WowChatUpdatesPort.postMessage('check');
          return root.WFAppUpdates?.checkFromUser?.();
        },'wf-chat-check-updates'));
      }
      if(root.WOWChatSetup)tools.menu.append(act(root.WOWChatSetup.label(language),()=>root.WOWChatSetup.open()));
      if(root.WFMarkChatInstall)tools.menu.append(root.WFMarkChatInstall.button(language));
      if(root.WFMarkChatApp&&root.WFMarkChatInstall?.signOutLabel&&root.WFAccountAccess?.requestLock)
        tools.menu.append(act(root.WFMarkChatInstall.signOutLabel(language),()=>root.WFAccountAccess.requestLock()));
      controls.append(tools.group);
      if(edit()&&callUI){
        const calls=callUI.controls(null,pickCallRecipient),alerts=calls.querySelector('[data-call-alerts]');
        if(alerts&&root.WOWChatSetup)alerts.remove();else if(alerts){alerts.append(el('span',t('callNotifications')));tools.menu.append(alerts);}if(directory)calls.prepend(directory.entry());sideTools.insertBefore(calls,retainedSearch);
      }
      const search=retainedSearch?.querySelector('input')||input(roomSearch,120);
      if(!retainedSearch)search.type='search';
      if(search.value!==roomSearch)search.value=roomSearch;
      search.placeholder=t('searchRooms');search.setAttribute('aria-label',t('searchRooms'));
      search.oninput=()=>{roomSearch=search.value;drawRooms();if(wow)roomList.scrollTop=0;};
      if(!retainedSearch){
        const searchBox=el('div',null,'wf-chat-room-search');searchBox.append(glyph('search'),search);sideTools.append(searchBox);
        if(wow){
          search.enterKeyHint='search';
          inboxResultCount=el('span',null,'wow-match-count');
          inboxResultCount.setAttribute('role','status');inboxResultCount.setAttribute('aria-atomic','true');
          clearInboxSearch=iconButton('close',t('clearInboxSearch'),()=>{
            search.value='';search.oninput();search.focus({preventScroll:true});
          },'wow-search-reset');
          clearInboxSearch.hidden=inboxResultCount.hidden=true;
          searchBox.append(inboxResultCount,clearInboxSearch);
          search.onkeydown=event=>{
            if(event.isComposing||event.altKey||event.ctrlKey||event.metaKey)return;
            if(event.key==='Escape'&&search.value){
              event.preventDefault();event.stopPropagation();clearInboxSearch.click();return;
            }
            if(!['ArrowDown','ArrowUp','Enter'].includes(event.key))return;
            const row=event.key==='ArrowUp'?roomList.lastElementChild:roomList.firstElementChild;
            if(!row?.matches('.wf-chat-room'))return;
            event.preventDefault();
            if(event.key==='Enter'){
              if(!event.repeat&&roomSearch.trim())row.click();
            }else row.focus();
          };
          roomList.onkeydown=event=>{
            if(event.isComposing||!event.target.matches('.wf-chat-room')||event.altKey||event.ctrlKey||event.metaKey)return;
            const next=event.key==='ArrowDown'?event.target.nextElementSibling:
              event.key==='ArrowUp'?event.target.previousElementSibling||search:event.key==='Escape'?search:null;
            if(!next)return;
            event.preventDefault();event.stopPropagation();next.focus();
          };
        }
      }
      if(wow){
        clearInboxSearch.title=t('clearInboxSearch');clearInboxSearch.setAttribute('aria-label',clearInboxSearch.title);
      }
      const filters=el('div',null,'wf-chat-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label',t('rooms'));
      const rail=wow?el('div',null,'wow-filter-rail'):filters;
      if(wow){
        rail.lang=language;
        filters.append(rail,iconButton('packArrow',t('filterPage'),()=>pageRoomFilters(rail),'wow-filter-step'));
      }
      const keys=['allChats','unread',...(wow&&edit()?['replyQueue']:[]),...(pins?['pinnedChats']:[]),'groups','priority',...(staff()?['followUp']:[])];
      if(wow)keys.push('privateChats','mentioned',...(edit()?['chatDrafts']:[]));
      if(!keys.includes(roomFilter))roomFilter='allChats';
      for(const key of keys){
        const choice=button(t(key),()=>{if(roomFilter!==key)chooseRoomFilter(key);});
        filterButtons.set(key,choice);
        if(wow)choice.dataset.inboxFilter=key;
        if(wow&&key==='unread'){
          unreadCount=el('span',null,'wow-unread-count');unreadCount.hidden=true;choice.append(unreadCount);
        }
        if(key==='replyQueue'){choice.title=t('replyScope');choice.setAttribute('aria-description',choice.title);}
        choice.setAttribute('aria-pressed',String(key===roomFilter));rail.append(choice);
      }
      sideTools.append(filters,connectionLine);updateConnection();
      if(wow&&roomFilter!=='allChats')root.requestAnimationFrame(()=>revealRoomFilter(filterButtons.get(roomFilter)));
    }
    // Rows live only for this mounted account and the current authorized roster.
    // Moving a sibling must not interrupt keyboard focus or restart an avatar request.
    const roomRows=new Map(),rowPool=new Map(),searchKeys=new WeakMap();
    function matchRoom(r,needle,terms){
      const name=roomName(r),peer=r.peer,preview=r.last;
      const text=preview&&!preview.production&&!preview.expiresAt?preview.text:null;
      const sticker=stickerFor(preview);
      const label=sticker&&!preview.production&&!preview.expiresAt?stickers.title(sticker,language):'';
      const fields=[name,peer?.name,peer?.username,text,label];
      if(!terms)return fields.some(value=>typeof value==='string'&&value.toLocaleLowerCase(language).includes(needle));
      let entry=searchKeys.get(r);
      if(!entry||entry.lang!==language||fields.some((field,i)=>field!==entry.fields[i])){
        entry={lang:language,fields,key:H.inboxKey(fields.filter(Boolean).join(' '),language)};
        searchKeys.set(r,entry);
      }
      return !!terms.length&&terms.every(word=>entry.key.includes(word));
    }
    function reconcileRows(nodes){
      const wanted=new Set(nodes),focused=roomList.contains(document.activeElement)?document.activeElement:null;
      for(const child of Array.from(roomList.children))if(!wanted.has(child))child.remove();
      let anchor=roomList.firstElementChild;
      const tail=document.createDocumentFragment();
      for(const node of nodes){
        if(!anchor)tail.append(node);
        else if(node===anchor)anchor=anchor.nextElementSibling;
        else roomList.insertBefore(node,anchor);
      }
      if(tail.childNodes.length)roomList.append(tail);
      if(focused&&wanted.has(focused)&&document.activeElement!==focused)focused.focus({preventScroll:true});
    }
    let selectedRoomRow=null;
    function selectRoomRow(){
      const next=roomRows.get(room?.id)||null;
      if(next===selectedRoomRow)return;
      selectedRoomRow?.classList.remove('active');
      selectedRoomRow?.setAttribute('aria-current','false');
      selectedRoomRow=next;
      next?.classList.add('active');
      next?.setAttribute('aria-current','page');
    }
    // Rank only the rooms already returned to this identity. Keep message bodies out of the index.
    const draftRooms=new Set();
    function trackDraft(id,text){
      if(text?.trim())draftRooms.add(id);else draftRooms.delete(id);
    }
    const recentMention=r=>Number(r.unread)>0&&!!r.last?.mentionedMe&&(!r.last.expiresAt||Date.parse(r.last.expiresAt)>Date.now());
    function priority(r){
      const unread=Number(r.unread)>0;
      const ping=recentMention(r);
      return (ping?16:0)+(edit()&&draftRooms.has(r.id)?8:0)+(unread?4:0)+
        (staff()&&stages.includes(r.followUp)?2:0)+(unread&&r.kind==='direct'?1:0);
    }
    function drawRooms(){
      updateConnection();
      const offlineInbox=waitingForInbox&&root.navigator?.onLine===false;
      const pinned=pins?rooms.filter(r=>pins.has(r.id)).map(r=>r.id):[];
      const today=new Date().toDateString(),mayEdit=edit(),isStaff=staff();
      const signature=JSON.stringify([today,pinned,!!reportContact?.allowed(),roomsLoaded,waitingForInbox,offlineInbox,rooms,rooms.filter(r=>r.last?.expiresAt&&Date.parse(r.last.expiresAt)<=Date.now()).map(r=>r.id),language,archived,roomSearch,roomFilter,mayEdit,isStaff,[...draftRooms]]);
      if(roomsView===signature){selectRoomRow();return;}
      roomsView=signature;roomRows.clear();roomList.setAttribute('aria-busy',String(!roomsLoaded&&!offlineInbox));app.toggleAttribute('data-inbox-loading',!roomsLoaded&&!offlineInbox);
      if(!roomsLoaded){
        rowPool.clear();roomList.replaceChildren();selectRoomRow();
        const loading=el('div',null,'wf-chat-loading');
        if(offlineInbox||waitingForInbox){loading.setAttribute('role','status');loading.append(el('span',t(offlineInbox?'offlineInbox':'reconnectInbox')));}
        for(let i=0;!offlineInbox&&i<4;i++){const row=el('div',null,'wf-chat-skeleton-row');row.setAttribute('aria-hidden','true');row.append(el('i'),el('b'));loading.append(row);}
        roomList.append(loading);return;
      }
      const needle=roomSearch.trim().toLocaleLowerCase(language);
      const words=wow&&needle?H.inboxKey(needle,language).split(' ').filter(Boolean):null;
      // Count conversations in the current archive view. Never index transient or production previews.
      let unread=0;
      const matches=rooms.filter(r=>{
        if(!!r.archived!==archived)return false;
        if(needle&&!matchRoom(r,needle,words))return false;
        if(Number(r.unread)>0)unread++;
        switch(roomFilter){
          case 'replyQueue':return mayEdit&&r.last?.incoming===true&&!r.last.production&&!r.last.deleted&&
            !r.last.event&&!r.last.expiresAt&&(r.kind==='direct'||r.last.mentionedMe===true);
          case 'priority':return priority(r)>0;
          case 'followUp':return staff()&&stages.includes(r.followUp);
          case 'unread':return Number(r.unread)>0;
          case 'groups':return ['group','team'].includes(r.kind);
          case 'privateChats':return r.kind==='direct';
          case 'mentioned':return recentMention(r);
          case 'chatDrafts':return edit()&&draftRooms.has(r.id);
          case 'pinnedChats':return !!pins?.has(r.id);
          default:return true;
        }
      });
      const pinnedTab=filterButtons.get('pinnedChats');
      if(pinnedTab)pinnedTab.hidden=roomFilter!=='pinnedChats'&&!rooms.some(r=>pins.has(r.id)&&!!r.archived===archived);
      if(unreadCount){
        const label=unread>99?'99+':String(unread);
        unreadCount.hidden=!unread;
        if(unreadCount.textContent!==label)unreadCount.textContent=label;
      }
      if(roomFilter==='priority')matches.sort((a,b)=>priority(b)-priority(a));
      else if(pinned.length)matches.sort((a,b)=>Number(pins.has(b.id))-Number(pins.has(a.id)));
      const showReport=reportContact?.allowed()&&!archived&&roomFilter==='allChats'&&reportContact.matches(needle);
      const clockFormat=new Intl.DateTimeFormat(language,{hour:'2-digit',minute:'2-digit'}),dateFormat=new Intl.DateTimeFormat(language,{month:'short',day:'numeric'});
      if(wow){
        const total=matches.length+Number(!!showReport);
        const label=total>999?'999+':String(total);
        inboxResultCount.hidden=!needle;clearInboxSearch.hidden=!roomSearch;
        if(inboxResultCount.textContent!==label)inboxResultCount.textContent=label;
        inboxResultCount.setAttribute('aria-label',t('searchResults')+' · '+total);
      }
      const nodes=[],available=new Set(rooms.map(r=>r.id));
      for(const id of rowPool.keys())if(!available.has(id))rowPool.delete(id);
      let reportPlaced=false;
      if(!matches.length&&!showReport)nodes.push(el('p',t(needle||roomFilter!=='allChats'||archived?'noRoomMatch':'noRooms'),'wf-chat-empty'));
      if(wow&&!matches.length&&!showReport&&(needle||roomFilter!=='allChats')){
        nodes.push(act(t('resetChats'),()=>{
          roomSearch='';sideTools.querySelector('input[type=search]').value='';
          chooseRoomFilter('allChats');
          const all=filterButtons.get('allChats');all.parentElement.scrollLeft=0;all.focus({preventScroll:true});
        },'wow-clear-filters'));
      }
      for(const r of matches){
        const id=r.id,last=r.last?.expiresAt&&Date.parse(r.last.expiresAt)<=Date.now()?null:r.last;
        const previous=rowPool.get(id),isDraft=mayEdit&&draftRooms.has(id),pinnedRoom=!!pins?.has(id);
        const fingerprint=JSON.stringify([language,today,isDraft,pinnedRoom,isStaff,r,!!last]);
        const b=previous?.button||act('',event=>openRoom(id,null,event.currentTarget),'wf-chat-room');
        nodes.push(b);roomRows.set(id,b);
        if(showReport&&!reportPlaced&&r.kind==='team'){nodes.push(reportContact.button());reportPlaced=true;}
        if(previous?.fingerprint===fingerprint&&(b.isConnected||!r.avatar&&!r.peer?.avatar))continue;
        if(!previous){b.setAttribute('aria-current','false');b.dataset.roomId=id;}
        const avatarKey=JSON.stringify([language,r.kind,r.name,r.emoji,r.avatar,r.peer?.id,r.peer?.avatar,r.peer?.name,r.peer?.username,r.username]);
        if(previous?.avatarKey===avatarKey&&b.isConnected)b.replaceChildren(b.firstElementChild);
        else{b.replaceChildren();addAvatar(b,r);}
        rowPool.set(id,{button:b,fingerprint,avatarKey});
        const description=el('span',null,'wf-chat-room-label');
        b.dataset.unread=String(Number(r.unread)>0);
        const face=stickerFor(last);
        const name=el('strong',roomName(r)),preview=el('small',face?face.emoji+' '+stickers.title(face,language):last?.event?t(last.event):last?.text||((last?.attachment||last?.production)?t('attachment'):r.description||roomKind(r)));
        name.dir='auto';name.title=roomName(r);preview.dir='auto';
        const nameLine=el('span',null,'wf-chat-company-name');nameLine.append(name);setCompanyBadge(nameLine,r);
        if(pins?.has(r.id)){
          const pin=glyph('pin');pin.setAttribute('aria-hidden','false');pin.setAttribute('role','img');pin.setAttribute('aria-label',t('pinnedChats'));
          nameLine.prepend(pin);
        }
        if(isDraft){preview.textContent=t('draftLabel');if(wow)preview.classList.add('wow-draft');}
        description.append(nameLine,preview);
        if(staff()&&stages.includes(r.followUp))description.append(el('small',t(r.followUp),'wf-chat-stage'));b.append(description);
        const meta=el('span',null,'wf-chat-room-meta'),when=new Date(last?.at||'');
        if(Number.isFinite(when.getTime())){
          const clock=el('time',(when.toDateString()===today?clockFormat:dateFormat).format(when),'wf-chat-room-time');
          clock.dateTime=when.toISOString();meta.append(clock);}
        if(recentMention(r)){const ping=el('span','@','wf-chat-mention');ping.setAttribute('aria-label',t('mentionedYou'));meta.append(ping);}
        if(r.unread){const count=el('span',String(r.unread),'wf-chat-badge');count.setAttribute('aria-label',r.unread+' '+t('unread'));meta.append(count);}b.append(meta);
      }
      if(showReport&&!reportPlaced)nodes.push(reportContact.button());
      reconcileRows(nodes);selectRoomRow();
    }
    function accessRejected(error){
      return error?.status===401||error?.status===403||
        ['AUTH_REQUIRED','SESSION_EXPIRED','SESSION_REVOKED','ACCESS_DENIED','PERMISSION_DENIED'].includes(error?.code);
    }
    function retireInbox(){
      previewEpoch++;roomSeq++;rooms=[];me=null;roomsLoaded=false;waitingForInbox=false;roomsView='';
      for(const items of [rowPool,roomViews,suspendedDrafts,composers,drafts,draftRooms,draftBases,
        draftConflicts,heldCaptions,draftMentions,durable,retrySends,noticeCursors])items.clear();
      clearPreviewImages();noticesReady=false;noticeWatermark='0';incomingNotice=null;
      roomSearch='';roomFilter='allChats';archived=false;drawNotice();leaveRoom(false);closeDialogs();sideHeader();
    }
    async function refreshRooms(force=false){
      const seq=++roomSeq;let result;
      try{result=await api.request('chat.rooms',{},{refresh:force===true||!roomsLoaded});}
      catch(error){if(alive&&seq===roomSeq&&!roomsLoaded&&['NETWORK','OFFLINE_NOT_CACHED'].includes(error.code)){waitingForInbox=true;drawRooms();}
        if(alive&&seq===roomSeq&&accessRejected(error))retireInbox();
        throw error;
      }
      if(!alive||seq!==roomSeq||identity()!==mountedIdentity||api.isRevalidating?.()||!api.can('chat.view'))return;
      // Only a completed server response may confirm an empty inbox.
      if(!Array.isArray(result?.rooms))return;
      if(!result.rooms.length&&(result._sync?.stale||result._sync?.source==='device')){
        if(!roomsLoaded){waitingForInbox=!!result._sync?.stale;drawRooms();}return;
      }
      const roster=new Map(result.rooms.map(r=>[r.id,r]));
      if(!result._sync?.stale&&result._sync?.source!=='device'){
        for(const [key,item] of durable)if(!roster.has(item.roomId))durable.delete(key);
        // Match disk invalidation for removed/edited previews before a fast return.
        for(const previous of rooms){
          const old=previous.last,latest=roster.get(previous.id)?.last;
          if(!old||!roomViews.has(previous.id))continue;
          if(!latest||H.after(old.id,latest.id)||(latest.id===old.id&&
            (old.text!==latest.text||old.attachment!==latest.attachment||old.expiresAt!==latest.expiresAt)))roomViews.delete(previous.id);
        }
      }
      rooms=result.rooms;roomsLoaded=true;waitingForInbox=false;directory?.reconcile(rooms);scrubInbox();
      for(const collection of [roomViews,draftRooms,composers,drafts,suspendedDrafts,draftBases,draftConflicts,draftMentions,heldCaptions]){
        for(const id of collection.keys())if(!roster.has(id))collection.delete(id);
      }
      if(room){
        const latest=rooms.find(r=>r.id===room.id);
        if(!latest){leaveRoom(false);closeDialogs();}
        else{
          const changed=room.productionAllowed!==latest.productionAllowed||room.groupType!==latest.groupType;
          const roomIdentityChanged=room.role!==latest.role||room.name!==latest.name||room.emoji!==latest.emoji||
            room.avatar!==latest.avatar||room.peer?.id!==latest.peer?.id||room.peer?.owner!==latest.peer?.owner||
            room.peer?.avatar!==latest.peer?.avatar||room.peer?.name!==latest.peer?.name||room.peer?.username!==latest.peer?.username;
          room=latest;
          updateContactProfile();
          const redacted=redactProduction(),clearStage=!!productionDraft&&!productionDraft.blocked&&!productionAccess();
          if(changed||redacted||clearStage){
            if(!productionAccess()){blockStagedOrder();production?.permissionsChanged?.();}
            if(redacted){lastFeed='';drawMessages();}
            drawRoomHead();drawComposer();
          }else if(roomIdentityChanged)drawRoomHead();
        }
      }
      observeInbox(result);drawRooms();loadPins();root.WFChatEntry?.updateRooms(api.getSession?.(),rooms);
    }
    function clearTyping(){
      clearTimeout(typingIndicatorTimer);
      indicators.replaceChildren();indicators.removeAttribute('title');
    }
    function clearTimer(){clearTimeout(draftTimer);clearTimeout(searchTimer);clearTimeout(expiryTimer);clearTyping();}
    function stopRecord(accept=false,sendAfterStop=false){
      micGesture?.clear();
      recordRequest++;requestingCapture=false;if(!recording)return;const rec=recording;rec.accept=accept;rec.sendAfterStop=sendAfterStop;rec.finishToken=recordRequest;clearInterval(rec.clock);clearTimeout(rec.timeout);
      rec.duration=Math.max(0,(rec.pauseStarted||Date.now())-rec.started-rec.pausedDuration)/1000;
      if(rec.device.state!=='inactive')rec.device.stop();for(const track of rec.stream.getTracks())track.stop();recording=null;
    }
    function leaveRoom(flush=true,{switching=false,returnFocus=false}={}){
      const previousRoom=room?.id;
      if(briefGuard)workPanel?.close();
      if(flush)rememberRoom();
      draftTools?.close();reader?.close();matchId=null;
      chatLocation?.close();
      for(const d of boundDialogs.keys())d.close();boundDialogs.clear();
      production?.permissionsChanged?.();voiceNotes?.sync([],null);voiceNotes?.clearDraft?.();
      if(room&&productionDraft){
        if(flush)heldCaptions.set(room.id,{text:draft.value,key:productionDraft.key,settled:productionDraft.settled===true});
        else heldCaptions.delete(room.id);
      }else if(flush&&room&&written&&plainComposer()&&!sending&&restoringComposer!==generation)saveDraft(room.id,draft.value);
      clearTimer();stopRecord();feedBox.removeAttribute('aria-busy');targeting=null;openingRoom=0;restoringComposer=null;enteringRoomDraft=null;reportedRead='0';reportingRead=null;pendingIncoming=0;unreadStart=null;generation++;feedSeq++;room=null;feed=null;members=[];memberRoom='';memberLoad=null;before=null;stack=[];filter='';query='';lastFeed='';written=false;
      callUI?.selectRoom?.(null)?.catch?.(()=>{});selected.clear();reply=null;lostReply=false;contextOrigin=null;editing=null;attached=null;productionDraft=null;draft.value='';mentions.replaceChildren();head.replaceChildren();browse.replaceChildren();selection.replaceChildren();
      if(switching)feedBox.replaceChildren();else feedBox.replaceChildren(el('p',t('choose'),'wf-collab-empty'));
      feedBox.style.removeProperty('background-image');feedBox.dataset.wallpaper='plain';delete feedBox.dataset.markPaper;pagingView='';paging.replaceChildren();composer.hidden=true;status.textContent='';
      if(!switching){
        app.toggleAttribute('data-room-return',!!previousRoom&&flush);
        showScreen('rooms');drawRooms();
        if(returnFocus&&compactChat?.matches)(roomRows.get(previousRoom)||sideTools.querySelector('input[type=search]'))?.focus({preventScroll:true});
      }
    }
    async function openRoom(id,target,opener){
      if(room?.id!==id)workPanel?.close();
      if(!alive||identity()!==mountedIdentity||!api.can('chat.view'))return;
      const next=rooms.find(r=>r.id===id);if(!next){status.textContent=t('denied');return;}
      if(!target&&roomNow(id)&&(feed||openingRoom))return;
      const focusBack=compactChat?.matches&&opener===root.document.activeElement;
      leaveRoom(true,{switching:true});room=next;voiceNotes?.sync([],id);drawNotice();
      const current=++generation;openingRoom=current;restoringComposer=api.localComposer&&edit()?current:null;
      app.removeAttribute('data-room-return');showScreen('room');draft.value=drafts.get(id)||'';written=drafts.has(id);
      const held=heldCaptions.get(id);
      if(held){heldCaptions.delete(id);productionDraft={blocked:true,key:held.key,settled:held.settled};draft.value=held.text;written=true;}
      const anchored=typeof target==='string'&&/^[1-9]\d{0,18}$/.test(target)&&BigInt(target)<=9223372036854775807n;
      const saved=!anchored&&roomViews.get(id);
      if(saved){before=saved.before;query=saved.query;filter=saved.filter;stack=[...saved.stack];members=saved.members||[];if(before&&saved.until)pageCeilings.set(id+':'+before,saved.until);}
      drawRoomHead(true);drawComposer();drawRooms();feedBox.setAttribute('aria-busy','true');activityAt=0;refreshActivity(true);
      if(focusBack)head.querySelector('.wf-chat-back')?.focus({preventScroll:true});
      targeting=anchored?current:null;
      // Reading a timeline does not depend on unlocking or reconciling the draft.
      restoreComposer(id,current,true).finally(()=>{
        if(restoringComposer!==current)return;
        restoringComposer=null;
        if(!roomNow(id)||current!==generation)return;
        const pending=enteringRoomDraft;enteringRoomDraft=null;
        if(pending)reconcileFeedDraft(id,pending.result,pending.verified,pending.first);
        drawComposer();
      }).catch(error=>{if(current===generation&&roomNow(id))actionStatus(error);});
      try{
        const initialRequest=feedSeq,params=feedQuery(),request=req('feed',params);
        const noPreview=request.then(()=>null,()=>null);
        const preview=saved?.feed||(api.readCached&&await Promise.race([noPreview,Promise.resolve().then(()=>api.readCached('chat.feed',params)).catch(()=>null)]));
        if(current!==generation||!roomNow(id))return;
        if(initialRequest!==feedSeq)return;
        if(preview){await loadFeed(true,asPreview(preview));if(current!==generation||feedSeq!==initialRequest+1)return;restoreReading(saved);}
        if(preview)callUI?.selectRoom?.(next)?.catch?.(()=>{});
        await loadFeed(!feed,null,false,request);
        if(!preview&&current===generation&&roomNow(id))callUI?.selectRoom?.(next)?.catch?.(()=>{});
        if(!anchored||current!==generation)return;
        const find=()=>Array.from(feedBox.querySelectorAll('[data-msg]')).find(row=>row.dataset.msg===target);
        let row=find();
        if(!row&&BigInt(target)<9223372036854775807n){
          stack.push(before);before=String(BigInt(target)+1n);lastFeed='';await loadFeed();
          if(current!==generation)return;row=find();
        }
        if(row)jumpToVisibleMessage(target);
      }catch(error){if(current===generation)actionStatus(error);}
      finally{
        if(openingRoom===current){openingRoom=0;feedBox.removeAttribute('aria-busy');}
        if(targeting===current){targeting=null;acknowledgeVisible();}
      }
    }
    function openContactProfile(){
      const candidate=room,peer=candidate?.peer;
      if(candidate?.kind!=='direct'||!peer?.id||!roomNow(candidate.id)||contactProfile?.d.open)return;
      const {d,body}=dialog(t('profile'));
      d.setAttribute('aria-label',t('profile'));bindDialog(d,[]);
      const card=el('div',null,'wf-chat-contact-profile'),picture=el('div'),name=el('h4');
      name.dir='auto';
      const nameLine=el('div',null,'wf-chat-company-name');nameLine.append(name);
      const status=el('p',null,'wf-chat-contact-status'),seen=el('p',null,'wf-chat-contact-seen');
      const details=el('div',null,'wf-chat-contact-details');
      for(const [icon,text] of [['direct',status],['clock',seen]]){
        const row=el('div',null,'wf-chat-contact-detail');
        text.dir='auto';row.hidden=true;row.append(glyph(icon),text);details.append(row);
      }
      card.append(picture,nameLine,details);body.append(card);
      contactProfile={d,roomId:candidate.id,peerId:peer.id,picture,name,status,seen};
      updateContactProfile();
      d.addEventListener('close',()=>{
        if(contactProfile?.d!==d)return;
        contactProfile=null;
        if(roomNow(candidate.id)&&room.peer?.id===peer.id)head.querySelector('.wf-chat-contact-trigger')?.focus();
      },{once:true});
    }
    function updateContactProfile(){
      if(!contactProfile?.d.open)return;
      const {d,roomId,peerId,picture,name,status,seen}=contactProfile;
      if(!roomNow(roomId)||room.peer?.id!==peerId){d.close();return;}
      const peer=room.peer,displayName=H.avatarName(peer.name,peer.username)||roomName(room);
      if(name.textContent!==displayName||contactProfile.avatar!==peer.avatar){
        name.textContent=displayName;contactProfile.avatar=peer.avatar;
        picture.replaceChildren();
        addAvatar(picture,{...room,name:displayName,avatar:null,emoji:null},()=>d.open&&roomNow(roomId)&&room.peer?.id===peerId);
      }
      setCompanyBadge(name.parentElement,room);
      status.textContent=room.peer.status||'';status.parentElement.hidden=!status.textContent.trim();
      seen.textContent=activityLabel();seen.parentElement.hidden=!seen.textContent;
    }
    function jumpToRow(row,focus=false){
      if(!row||!feedBox.contains(row))return false;
      const lane=feedBox.getBoundingClientRect(),target=row.getBoundingClientRect();
      feedBox.scrollTop+=target.top-lane.top-(lane.height-target.height)/2;
      if(focus){row.tabIndex=-1;row.focus({preventScroll:true});}
      return true;
    }
    function jumpToVisibleMessage(id,{focus=false,defer=false}={}){
      const roomId=room?.id;
      if(!roomId||!currentMessage({roomId,id}))return false;
      const find=()=>Array.from(feedBox.querySelectorAll('[data-msg]')).find(row=>row.dataset.msg===id);
      if(!find())return false;
      const jump=()=>{
        if(!currentMessage({roomId,id}))return;
        const row=find();
        if(jumpToRow(row,focus)){
          feedBox.querySelector('[data-notice-target]')?.removeAttribute('data-notice-target');
          row.dataset.noticeTarget='true';
          toggleLatest();
        }
      };
      if(defer)root.requestAnimationFrame(jump);else jump();
      return true;
    }
    function searchRows(){
      return query?[...new Set(Array.from(feedBox.querySelectorAll('mark'),mark=>mark.closest('article[data-msg]')).filter(Boolean))]:[];
    }
    function updateSearchNav(){
      const nav=browse.querySelector('.wf-chat-match-nav');
      if(!nav)return;
      const rows=searchRows(),index=rows.findIndex(row=>row.dataset.msg===matchId);
      for(const button of nav.querySelectorAll('button'))button.disabled=!rows.length;
      const output=nav.querySelector('output');output.hidden=!query;
      const number=new Intl.NumberFormat(language);
      output.textContent=!rows.length?t('noMatches'):number.format(index+1)+' / '+number.format(rows.length);
    }
    function moveSearchMatch(direction){
      const rows=searchRows();
      if(!rows.length)return;
      const current=rows.findIndex(row=>row.dataset.msg===matchId);
      const index=current<0?(direction>0?0:rows.length-1):(current+direction+rows.length)%rows.length;
      const id=rows[index].dataset.msg;
      if(jumpToVisibleMessage(id)){matchId=id;updateSearchNav();}
    }
    function drawRoomHead(navigating=false){
      if(!room)return;
      const hadContactFocus=head.querySelector('.wf-chat-contact-trigger')===root.document.activeElement;
      const hadBackFocus=head.querySelector('.wf-chat-back')===root.document.activeElement;
      const back=iconButton('back',t('back'),()=>leaveRoom(true,{returnFocus:true}),'wf-chat-back');
      head.replaceChildren();head.append(back);
      if(hadBackFocus)back.focus({preventScroll:true});
      const canOpenProfile=room.kind==='direct'&&room.peer?.id;
      const titleBox=canOpenProfile?button(null,openContactProfile,'wf-chat-room-title wf-chat-contact-trigger'):el('div',null,'wf-chat-room-title');
      if(canOpenProfile){
        titleBox.setAttribute('aria-haspopup','dialog');
        titleBox.setAttribute('aria-label',t('openContactProfile').replace('{name}',()=>roomName(room)));
      }
      addAvatar(titleBox,room);
      if(navigating)titleBox.firstElementChild?.setAttribute('data-room-entry','');
      const titleText=el(canOpenProfile?'span':'div',null,'wf-chat-room-title-text'),name=el(canOpenProfile?'span':'h3',roomName(room),'wf-chat-room-title-name');
      name.dir='auto';name.title=roomName(room);
      const nameLine=el('span',null,'wf-chat-company-name');nameLine.append(name);setCompanyBadge(nameLine,room);nameLine.append(indicators);
      titleText.append(nameLine,el('small',activityLabel()||roomKind(room)));titleBox.append(titleText);head.append(titleBox);
      if(hadContactFocus&&canOpenProfile)titleBox.focus();
      updateContactProfile();
      const calls=edit()&&callUI?(room.kind==='team'?callUI.controls(room,pickCallRecipient):callUI.controls(room)):null;
      if(calls)head.append(calls);
      const tools=moreTools('more',t('chatOptions'));
      tools.menu.append(act(t('members'),membersDialog),act(t('chatSettings'),()=>openChatSettings()),act(t('settings'),()=>openChatSettings('chats')),act(t('top'),()=>{feedBox.scrollTop=0;}));browse.replaceChildren();
      if(pins){
        const id=room.id;
        const toggle=act('',async()=>{
          if(!roomNow(id)||toggle.disabled)return;
          toggle.disabled=true;
          try{
            if(await pins.set(id,!pins.has(id))&&alive&&identity()===mountedIdentity&&api.can('chat.view')){
              drawRooms();refreshPinAction?.();pinKey=null;loadPins();
            }
          }catch{if(roomNow(id))status.textContent=t('pinUnavailable');}
          finally{toggle.disabled=false;}
        },'wow-pin-action');
        refreshPinAction=()=>{
          if(!roomNow(id))return;
          toggle.replaceChildren(glyph('pin'),t(pins.has(id)?'unpinHere':'pinHere'));
        };
        refreshPinAction();tools.menu.prepend(toggle);
      }
      if(reader)tools.menu.prepend(act(reader.label(),()=>reader.open(tools.summary)));
      tools.menu.prepend(act(t('jumpUnread'),()=>{
        const mark=feedBox.querySelector('.wf-chat-unread-marker');
        if(!jumpToRow(mark,true))status.textContent=t('noUnreadHere');
      }));
      if(canUseWorkCenter())tools.menu.prepend(act(workTitle(),()=>{tools.summary.focus();openWorkCenter();}));
      if(wow&&canUseWorkCenter()&&api.can('assistant.view'))tools.menu.append(act(t('callBrief'),()=>{
        if(!room||!canUseWorkCenter()||!api.can('assistant.view'))return;
        tools.summary.focus();openWorkCenter('call-brief');
      }));
      if(canUseCompanyPanel())tools.menu.append(act(companyTitle(),()=>{tools.summary.focus();openCompanyPanel();}));
      if(canUseCloudBot())tools.menu.append(act(botTitle(),()=>{tools.summary.focus();openCloudBot();}));
      if(canManageRoom())tools.menu.prepend(act(manageRoomLabel(),manageDialog));
      const alerts=calls?.querySelector('[data-call-alerts]');if(alerts){alerts.append(el('span',t('callNotifications')));tools.menu.append(alerts);}
      browse.hidden=!(filter||query);
      const find=iconButton('search',t('search'),()=>{browse.hidden=!browse.hidden;find.setAttribute('aria-expanded',String(!browse.hidden));if(!browse.hidden)search.focus();});
      find.setAttribute('aria-expanded',String(!browse.hidden));find.classList.add('wf-chat-find');
      if(chatPage){find.append(el('span',t('search')));tools.menu.prepend(find);}else head.append(find);
      head.append(tools.group);
      const sync=chatPage?.querySelector('.wf-module-sync-trigger');if(sync)tools.menu.append(act(t('syncStatus'),()=>openChatSettings('storage')));
      if(nativeChat)tools.menu.prepend(act(t('nativeChat'),()=>nativeChat.resume()));
      tools.menu.append(act(t('backToApp'),exitChat));
      const search=input(query,160);search.type='search';search.placeholder=t('search');search.setAttribute('aria-label',t('search'));
      search.oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>applyFilter(filter,search.value),240);};
      const f=options(['','starred','mentioned','image','video','audio','files','links'].map(k=>[k,t(k||'messages')]),filter);f.setAttribute('aria-label',t('messages'));f.onchange=()=>applyFilter(f.value,search.value);
      const matchNav=el('div',null,'wf-chat-match-nav'),count=el('output');
      count.setAttribute('aria-live','polite');
      const previous=act(t('previousMatch'),()=>moveSearchMatch(-1));
      const next=act(t('nextMatch'),()=>moveSearchMatch(1));
      const clear=act(t('clearSearch'),()=>{
        clearTimeout(searchTimer);search.value='';void applyFilter('','');f.value='';search.focus();
      },'wf-chat-clear-search');
      matchNav.append(previous,count,next);
      search.addEventListener('keydown',event=>{
        if(event.key!=='Enter'||event.isComposing)return;
        event.preventDefault();
        const direction=event.shiftKey?-1:1;
        if(search.value===query){moveSearchMatch(direction);return;}
        clearTimeout(searchTimer);
        const epoch=generation,wanted=search.value;
        void applyFilter(f.value,wanted).then(()=>{if(epoch===generation&&query===wanted)moveSearchMatch(direction);});
      });
      browse.append(search,f,clear,matchNav);
      updateSearchNav();
      composer.hidden=!edit();
    }
    async function applyFilter(value,search){
      filter=value;query=search;before=null;stack=[];selected.clear();lastFeed='';matchId=null;
      try{await loadFeed();}catch(e){actionStatus(e);}
    }
    async function wallpaper(id,prefs){
      const key=prefs.wallpaperAsset;feedBox.dataset.wallpaper=prefs.wallpaper||'plain';
      if(prefs.wallpaper==='plain'&&['auto','day','night'].includes(prefs.markWallpaper))feedBox.dataset.markPaper=prefs.markWallpaper;
      else delete feedBox.dataset.markPaper;
      if(prefs.wallpaper!=='custom'||!key){feedBox.style.removeProperty('background-image');return;}
      const cached=thumbs.get(key);
      if(cached&&cached.until>Date.now()+3000){feedBox.style.backgroundImage='url("'+cached.url+'")';return;}
      const h=await req('asset',{roomId:id,purpose:'wallpaper'});if(!roomNow(id)||feed?.prefs?.wallpaperAsset!==key)return;
      const url=C.authorizedUrl(h.url);thumbs.set(key,{url,until:Date.parse(h.expiresAt)});feedBox.style.backgroundImage='url("'+url+'")';
    }
    async function loadFeed(first=false,preview=null,force=false,request=null){
      if(!room)return;const id=room.id,seq=++feedSeq,params=feedQuery(),key=JSON.stringify(params);
      let result;
      try{result=preview||await (request||req('feed',params,force?{refresh:true}:undefined));}
      catch(error){if(!roomNow(id)||seq!==feedSeq)return;throw error;}
      if(!roomNow(id)||seq!==feedSeq)return;
      if(feed&&key===displayedQuery&&result._sync?.source==='device'&&Date.parse(result._sync.cachedAt)<Date.parse(feed._sync?.cachedAt)){
        const safe=savedProjection('feed',feed,params);if(safe)result={...safe,_sync:{...result._sync,cachedAt:feed._sync.cachedAt}};
      }
      const continuingThread=key===displayedQuery&&!first&&!preview&&screen==='room'&&!root.document.hidden;
      first=first||!feed;const previous=feed,previousTail=previous?.messages.at(-1)?.id;feed=result;displayedQuery=key;
      redactProduction(!!result._sync?.stale||result._sync?.source==='device');if(reconcileTargets(previous))drawComposer();
      const verified=!result._sync?.stale&&result._sync?.source!=='device';
      if(verified)ackMessages('delivered',result.messages.map(m=>m.id));
      if(verified&&durable.size){
        const own=result.messages.filter(m=>m.authorId===me.id&&m.roomId===id),requests=new Set(own.map(m=>m.requestId)),ids=new Set(own.map(m=>m.id));
        const latest=!before&&!query&&!filter&&result.messages.at(-1)?.id;
        for(const [requestId,item] of durable)if(item.roomId===id&&(requests.has(requestId)||item.serverId&&
          (ids.has(item.serverId)||item.state==='sent'&&latest&&!H.after(item.serverId,latest)))){durable.delete(requestId);lastFeed='';}
      }
      if(first&&result._sync?.stale&&!preview)await pendingOutbox;
      if(!roomNow(id)||seq!==feedSeq)return;
      const attempt=retrySends.get(id);
      if(verified&&attempt?.stageKey&&result.messages.some(m=>m.authorId===me.id&&m.roomId===id&&m.requestId===attempt.requestId)){
        // The posted message also confirms an order whose original response was lost.
        if(attempt.intent){
          const {state,previous}=attempt.intent;
          await inComposerOrder(state,async()=>{
            const expected=await previous;
            if(expected!==undefined&&await api.localComposer.markSent(id,expected,attempt.requestId,attempt.draftRevision)){
              state.row=sentComposer(attempt.requestId,attempt.draftRevision);
            }
          });
          if(!roomNow(id)||seq!==feedSeq)return;
        }
        retrySends.delete(id);
        if(productionDraft?.key===attempt.stageKey){
          productionDraft=null;
          if(!editing&&draft.value===attempt.caption){
            clearTimeout(draftTimer);
            if(attempt.carriesOrdinary){draftRooms.delete(id);drafts.delete(id);draftBases.delete(id);draftConflicts.delete(id);draftMentions.delete(id);}
            draft.value=attempt.carriesOrdinary?'':(drafts.get(id)??contextOrigin?.text??result.prefs.draft??'');
            written=drafts.has(id);reply=null;
          }else productionDraft={blocked:true,key:attempt.stageKey,settled:true};
          drawComposer();
        }
      }
      reconcileFeedDraft(id,result,verified,first);
      if(first&&Number(room.unread)>0){
        unreadStart=result.messages.find(m=>m.authorId!==me.id&&H.after(m.id,result.prefs.readId)&&(!m.expiresAt||Date.parse(m.expiresAt)>Date.now()))?.id||null;
      }
      const signature=JSON.stringify([result.messages,result.readByPeer,before,query,language,pollOnline()]);
      if(lastFeed!==signature){const position=readingPosition(),bottom=position.bottom;lastFeed=signature;
        if(!first&&!bottom&&!before&&!query&&!filter&&previousTail)
          pendingIncoming+=result.messages.filter(m=>m.authorId!==me.id&&H.after(m.id,previousTail)).length;
        if(first||bottom||before||query||filter)pendingIncoming=0;
        drawMessages(previous?.messages,root.WFMarkChatApp&&continuingThread&&verified&&bottom&&!before&&!query&&!filter?previous:null);drawPaging();
        if((first||bottom)&&!before&&!query&&!filter)feedBox.scrollTop=feedBox.scrollHeight;
        else if(!first)restoreReading(position);
      }
      scheduleExpiry();
      drawPaging();
      const typing=verified&&pollOnline()&&!root.document.hidden&&result.typing?.length
        ?result.typing.map(p=>p.name).join(language==='ar'?'، ':', ')+' · '+t('typing'):'';
      clearTimeout(typingIndicatorTimer);
      if(indicators.textContent!==typing)indicators.textContent=typing;
      if(typing){
        indicators.title=typing;
        typingIndicatorTimer=setTimeout(clearTyping,7000);
      }else indicators.removeAttribute('title');
      if(durable.size)pendingStatus();
      else status.textContent='';wallpaper(id,result.prefs).catch(()=>{});
      acknowledgeVisible();
    }
    function reconcileFeedDraft(id,result,verified,first){
      if(restoringComposer===generation){
        enteringRoomDraft={result,verified,first:first||!!enteringRoomDraft?.first};
        return;
      }
      const pendingDraft=[...durable.values()].some(item=>item.roomId===id&&!['chat.forward','chat.poll'].includes(item.action));
      const checkpoint=composers.get(id)?.row?.value,revision=result.prefs.draftRevision??null;
      const sentFloor=checkpoint?.kind==='sent'&&(!verified||revision!==null&&!H.after(revision,checkpoint.revision)&&!!result.prefs.draft);
      if(!pendingDraft&&!sentFloor&&!composers.get(id)?.conflict&&plainComposer()&&!draftWrites.has(id)&&(verified||first)&&!H.after(draftBases.get(id),result.prefs.draftRevision)){
        const remote=result.prefs.draft||'',remoteMentions=result.prefs.draftMentions||[];
        const selected=mentionData(draftMentions.get(id),draft.value).mentionTargets||[];
        const matches=draft.value===remote&&sameMentions(selected,remoteMentions);
        if(!written&&!drafts.has(id)&&(!sending||!draftBases.has(id))){
          useServerDraft(id,result.prefs);
          if(verified&&checkpoint&&checkpoint.kind!=='edit'&&(checkpoint.kind==='sent'||checkpoint.revision!==revision))checkpointServer(id,result.prefs);
        }else if(!sending&&(matches||!draftBases.has(id)||draftBases.get(id)!==revision)){
          if(matches){
            draftBases.set(id,revision);if(draftConflicts.delete(id))drawComposer();
            if(verified&&checkpoint?.kind==='edit'){useServerDraft(id,result.prefs);checkpointServer(id,result.prefs);}
          }
          else if(verified){draftConflicts.add(id);drawComposer();}
        }else if(verified&&!sending&&checkpoint?.kind==='edit'&&checkpoint.revision===revision&&!matches&&!draftConflicts.has(id)){
          saveDraft(id,draft.value);
        }
      }
    }
    function scheduleExpiry(){
      clearTimeout(expiryTimer);
      const now=Date.now(),id=room?.id;
      const upcoming=feed?.messages.flatMap(m=>[Date.parse(m.expiresAt),Date.parse(m.reply?.expiresAt)]).filter(time=>time>now).sort((a,b)=>a-b)[0];
      if(upcoming)expiryTimer=setTimeout(()=>{
        if(!roomNow(id))return;
        lastFeed='';drawMessages();drawRooms();scheduleExpiry();
      },Math.min(2147483647,upcoming-now+1));
    }
    function nearLatest(){return feedBox.scrollHeight-feedBox.scrollTop-feedBox.clientHeight<24;}
    const acknowledged={delivered:new Set(),read:new Set()},inFlight=new Set();
    function incomingReceipt(id){
      const m=currentMessage({id,roomId:room?.id});return !!m&&m.authorId!==me?.id;
    }
    function ackMessages(state,ids){
      if(!alive||!room||!me||identity()!==mountedIdentity||!api.can('chat.view')||!feed||feed._sync?.stale||feed._sync?.source==='device')return;
      const batch=[...new Set(ids)].filter(id=>typeof id==='string'&&/^\d{1,19}$/.test(id)&&incomingReceipt(id)&&!acknowledged[state].has(id)&&!inFlight.has(state+id));
      for(let i=0;i<batch.length;i+=50){
        const part=batch.slice(i,i+50);part.forEach(id=>inFlight.add(state+id));
        req('receipts',{state,messageIds:part}).then(()=>{
          for(const id of part){acknowledged[state].add(id);if(state==='read')acknowledged.delivered.add(id);}
          for(const seen of Object.values(acknowledged))while(seen.size>1024)seen.delete(seen.values().next().value);
        }).catch(()=>{}).finally(()=>part.forEach(id=>inFlight.delete(state+id)));
      }
    }
    function acknowledgeVisible(nativeIds=null){
      if(!room||!feed||root.document.hidden||feed._sync?.stale||feed._sync?.source==='device')return;
      if(nativeIds){ackMessages('read',nativeIds);}
      else{
        if(nativeChat?.presenting()||(chatPage&&!chatPage.classList.contains('active'))||root.document.querySelector('dialog[open]'))return;
        if(root.document.hasFocus()){
          const bounds=feedBox.getBoundingClientRect();
          const visible=[...feedBox.querySelectorAll('[data-msg]')].filter(row=>{
            const pos=row.getBoundingClientRect();return pos.height>0&&Math.min(bounds.bottom,pos.bottom)-Math.max(bounds.top,pos.top)>=Math.min(32,pos.height/2);
          });
          ackMessages('read',visible.map(row=>row.dataset.msg));
        }
      }
      if(!room||!feed||targeting!==null||before||filter||query||root.document.hidden||feed._sync?.stale||
         !feedBox.isConnected||(nativeIds?!nativeIds.includes(feed.messages.filter(m=>incomingReceipt(m.id)).at(-1)?.id):feedBox.clientHeight===0||!nearLatest()))return;
      if(pendingIncoming){pendingIncoming=0;drawPaging();}
      const latest=feed.messages.at(-1)?.id,id=room.id;
      if(!latest||reportingRead||!H.after(latest,feed.prefs.readId)||!H.after(latest,reportedRead))return;
      const receipt={};reportingRead=receipt;
      req('read',{roomId:id,messageId:latest}).then(()=>{if(roomNow(id)&&reportingRead===receipt){reportedRead=latest;root.WFChatEntry?.acknowledgeRead(api.getSession?.(),id,latest);}}).catch(()=>{})
        .finally(()=>{if(reportingRead===receipt)reportingRead=null;});
    }
    function toggleLatest(){const latest=paging.querySelector('.wf-chat-latest');if(latest)latest.hidden=!before&&!pendingIncoming&&nearLatest();}
    feedBox.addEventListener('scroll',()=>{if(feedBox.clientHeight)readingPosition();acknowledgeVisible();toggleLatest();},{passive:true});
    function drawPaging(){
      const signature=JSON.stringify([!!feed?.more,before,pendingIncoming,language]);
      if(pagingView===signature){toggleLatest();return;}
      pagingView=signature;
      paging.replaceChildren();
      if(feed?.more)paging.append(act(t('older'),async()=>{const id=room.id,cursor=feed.messages[0];stack.push(before);before=cursor.id;
        pageCeilings.set(id+':'+before,Date.parse(cursor.createdAt));if(pageCeilings.size>80)pageCeilings.delete(pageCeilings.keys().next().value);
        lastFeed='';await loadFeed();if(roomNow(id)&&before===cursor.id)feedBox.scrollTop=feedBox.scrollHeight;}));
      if(before)paging.append(act(t('newer'),async()=>{before=stack.pop()||null;lastFeed='';await loadFeed();}));
      const latest=iconButton('latest',pendingIncoming?t('newMessages')+' ('+pendingIncoming+')':t('latest'),async()=>{
        const id=room?.id;if(!id)return;
        if(before){before=null;stack=[];lastFeed='';await loadFeed();}
        if(!roomNow(id))return;
        const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        feedBox.scrollTo({top:feedBox.scrollHeight,behavior:reduced?'instant':'smooth'});
        acknowledgeVisible();toggleLatest();
      },'wf-chat-latest');
      if(pendingIncoming){const badge=el('span',String(pendingIncoming),'wf-chat-latest-count');badge.setAttribute('aria-hidden','true');latest.append(badge);}
      if(wow)latest.toggleAttribute('data-jump-page',!!before);
      paging.append(latest);toggleLatest();
    }
    const reference=m=>({roomId:m.roomId,id:m.id});
    function blockStagedOrder(){
      if(!productionDraft||productionDraft.blocked)return;
      const attempt=retrySends.get(room?.id);
      if(attempt?.stageKey===productionDraft.key){
        retrySends.set(room.id,{requestId:attempt.requestId,stageKey:attempt.stageKey,caption:attempt.caption});
      }
      productionDraft={blocked:true,key:productionDraft.key};
    }
    function productionAccess(r=room){return r?.productionAllowed===true&&api.can('manufacturing.view');}
    function scrubInbox(){
      rooms=rooms.map(r=>r.last?.production&&!productionAccess(r)?{...r,last:{...r.last,text:'',incoming:false,mentionedMe:false}}:r);
      if(incomingNotice&&!rooms.some(r=>r.id===incomingNotice.roomId&&r.last?.incoming))incomingNotice=null;
    }
    function redactProduction(force=false){
      if(!feed)return false;
      let redacted=false;
      feed.messages=feed.messages.map(m=>{
        if(!m.production||(!force&&productionAccess()&&m.production.available))return m;
        if(!m.production.available&&!m.text&&!m.mentions?.length)return m;
        redacted=true;return {...m,text:'',mentions:[],production:{available:false}};
      });
      return redacted;
    }
    function currentMessage(ref){
      if(!ref||!roomNow(ref.roomId))return null;
      const m=feed?.messages.find(row=>row.roomId===ref.roomId&&row.id===ref.id);
      if(!m||m.event||m.deleted||(m.expiresAt&&!(Date.parse(m.expiresAt)>Date.now())))return null;
      return m.production&&(!m.production.available||!productionAccess())?null:m;
    }
    function currentList(refs){
      const rows=refs.map(currentMessage);
      return rows.every(Boolean)?rows:[];
    }
    function bindDialog(d,refs){
      boundDialogs.set(d,refs);
      if(refs.length===1)d.dataset.messageId=refs[0].id;
      d.addEventListener('close',()=>boundDialogs.delete(d),{once:true});
    }
    function sourceChanged(prev,next){
      return !prev||!next||next.text!==prev.text||next.editedAt!==prev.editedAt||next.author!==prev.author||
        next.asset?.id!==prev.asset?.id||next.asset?.name!==prev.asset?.name||!!next.production!==!!prev.production;
    }
    function hasReplyContent(){return !!(draft.value||attached||productionDraft||recording||requestingCapture);}
    function reconcileTargets(previous){
      if(briefGuard&&!briefGuard())workPanel?.close();
      const changed=ref=>previous&&sourceChanged(previous.messages.find(m=>m.id===ref.id),currentMessage(ref));
      let composerChanged=!!reply&&changed(reply);
      if(reply&&(!edit()||!currentMessage(reply))){lostReply=hasReplyContent();reply=null;composerChanged=true;}
      if(editing){
        const m=currentMessage(editing);
        if(!m||m.production||!canEditMessage(m)||changed(editing)){
          composerChanged=true;editing=null;editingMentions.clear();draft.value=drafts.get(room?.id)||'';mentions.replaceChildren();fitDraft();
        }
      }
      for(const id of selected)if(!currentMessage({id,roomId:room?.id}))selected.delete(id);
      for(const [d,refs] of boundDialogs)if(!d.open||refs.some(ref=>!currentMessage(ref)||changed(ref))){if(d.open)d.close();boundDialogs.delete(d);}
      return composerChanged;
    }
    function stickerFor(m){return m&&!m.attachment&&!m.asset&&!m.production&&!m.deleted&&!m.poll&&!m.event&&stickers?.find(m.text);}
    function quote(m){
      const face=stickerFor(m);
      return face?stickers.title(face,language):m.production?t('attachment'):(m.text||m.asset?.name||t('attachment'));
    }
    function setReply(ref,focus=true){
      const m=currentMessage(ref);if(!edit()||!m||restoringComposer===generation)return;
      beginContext();if(editing)draft.value=drafts.get(room.id)||'';
      editing=null;lostReply=false;reply=reference(m);drawComposer();if(focus)draft.focus();
    }
    function setEdit(ref){
      const m=currentMessage(ref);if(productionDraft||!m||!canEditMessage(m)||m.production||restoringComposer===generation)return;
      beginContext();editingMentions.clear();
      if(plainComposer())drafts.set(room.id,draft.value);
      editing=reference(m);reply=null;lostReply=false;attached=null;draft.value=m.text;drawComposer();draft.focus();
    }
    function clearComposeAction(){
      if(editing)draft.value=drafts.get(room.id)||'';
      const releasingOrder=!!productionDraft;
      if(!editing&&contextOrigin)draftMentions.set(room.id,contextOrigin.chosen);
      editing=null;reply=null;attached=null;productionDraft=null;
      if(lostReply&&!hasReplyContent())lostReply=false;
      if(releasingOrder&&room){written=true;drafts.set(room.id,draft.value);checkpointInput(room.id,draft.value);}
      drawComposer();
    }
    function drawSelection(){
      selection.replaceChildren();if(!selected.size)return;
      const refs=[...selected].map(id=>({id,roomId:room.id})),list=currentList(refs);
      if(!list.length)return;
      selection.append(el('b',t('selected')+' '+list.length),act(t('cancel'),()=>{selected.clear();syncChosen();}));
      if(canReview(list))selection.append(act(t('teamBrief'),()=>openTeamBrief(refs),'wow-review-open'));
      if(list.every(m=>!m.production))selection.append(act(t('copy'),()=>copy(refs)));
      selection.append(act(t('star'),async()=>{
        for(const ref of refs){if(!currentMessage(ref))return;await req('star',{roomId:ref.roomId,messageId:ref.id,active:true});}
        selected.clear();await loadFeed();}));
      if(edit()&&list.every(forwardable))selection.append(act(t('forward'),()=>forwardDialog(refs)));
      if(list.every(canDeleteMessage))selection.append(act(t('delete'),()=>confirmMessages('delete',refs)));
    }
    function syncChosen(){
      for(const row of feedBox.querySelectorAll('[data-msg]'))row.classList.toggle('chosen',selected.has(row.dataset.msg));
      drawSelection();
    }
    function toggleSelect(ref){if(!currentMessage(ref))return;if(selected.has(ref.id))selected.delete(ref.id);else selected.add(ref.id);syncChosen();}
    function confirmMessages(action,refs){
      if(!currentList(refs).length)return;
      const {d,body}=dialog(t(action));bindDialog(d,refs);
      body.append(el('p',t('actionsConfirm')),act(t(action),async()=>{
        if(!d.open)return;
        for(const ref of refs){
          const m=currentMessage(ref);if(!m||(action==='delete'&&!canDeleteMessage(m)))return;
          await req(action,{roomId:ref.roomId,messageId:ref.id});
        }
        d.close();selected.clear();await loadFeed();
      },'wf-collab-danger'));
    }
    async function copy(refs){
      const list=currentList(refs);if(!list.length||list.some(m=>m.production))return;
      const text=list.map(m=>m.author+' — '+quote(m)).join('\n');
      if(root.navigator.clipboard){await root.navigator.clipboard.writeText(text);api.notify?.(t('copied'),'success');}
      else {const {d,body}=dialog(t('copy'));bindDialog(d,refs);const a=el('textarea');a.readOnly=true;a.value=text;body.append(a);a.select();}
    }
    async function react(ref,value){
      const m=currentMessage(ref);if(!m||!edit())return;
      const emoji=m.myReaction===value?'':value;
      await req('react',{roomId:m.roomId,messageId:m.id,emoji});
      await loadFeed();
      if(!emoji||!roomNow(m.roomId)||!root.WFAnimatedEmoji)return;
      const row=Array.from(feedBox.querySelectorAll('[data-msg]')).find(node=>node.dataset.msg===m.id);
      const glyph=Array.from(row?.querySelectorAll('[data-emoji]')||[]).find(node=>node.dataset.emoji===emoji);
      root.WFAnimatedEmoji.play(glyph,emoji,{overlay:true});
    }
    function appendDay(posted){
      const date=el('time',new Intl.DateTimeFormat(language,{dateStyle:'medium'}).format(posted),'wf-chat-day');
      date.dateTime=posted.toISOString();feedBox.append(date);
    }
    const pendingLabel=item=>t(item.state==='sent'?'sent':item.state==='sending'?'sendingNote':item.state==='failed'?'sendFailed':'queued');
    function appendOutgoing(key,item,previous){
      const row=el('article',null,'wf-chat-line own'),bubble=el('div',null,'wf-chat-bubble');
      row.dataset.timelineKey='pending:'+key;row.dataset.pending=key;
      row.dataset.receipt=['sent','failed'].includes(item.state)?item.state:'pending';row.dataset.receiptLabel=pendingLabel(item);
      if(item.previewData){const picture=el('img',null,'wf-chat-draft-image');picture.src=item.previewData;picture.alt=item.fileName||t('attachment');bubble.append(picture);}
      const face=!item.fileName&&!item.production&&stickers?.find(item.text);
      if(face){row.dataset.stickerRoom=room.id;stickers.append(bubble,face,language,previous);}
      else bubble.append(el('p',item.text||t('attachment')));
      bubble.append(el('small',pendingLabel(item)));
      if(item.state==='failed'&&item.retry)bubble.append(iconButton('retry',t('retry'),item.retry),act(t('cancel'),()=>{
        if(durable.get(key)===item&&!item.running){durable.delete(key);redrawTimeline();}
      }));
      row.append(bubble);feedBox.append(row);
    }
    function receiptState(message,source){
      return ['read','delivered','sent'].includes(message.receipt)?message.receipt:(!H.after(message.id,source.readByPeer)?'read':'sent');
    }
    function drawMessages(priorMessages=[],previousFeed=null){
      // Preserve a sticker's playback state when receipts and pending rows are reconciled.
      const priorFaces=new Map();
      for(const button of feedBox.querySelectorAll('.wf-sticker-replay')){
        const row=button.closest('[data-timeline-key]');
        if(row?.dataset.stickerRoom===room?.id)priorFaces.set(row.dataset.timelineKey,button);
      }
      const priorPolls=new Map(priorMessages.filter(m=>m.poll).map(m=>[m.id,m.poll]));
      if(reconcileTargets())drawComposer();
      voiceNotes?.sync(feed?.messages.filter(m=>!m.expiresAt||Date.parse(m.expiresAt)>Date.now())||[],room?.id||null);
      feedBox.replaceChildren();drawSelection();if(!room)return;
      const visible=(feed?.messages||[]).filter(m=>!m.expiresAt||Date.parse(m.expiresAt)>Date.now());
      const own=visible.filter(m=>m.authorId===me?.id);
      // Only the newest outgoing receipt can pulse on a live advance. Never animate a history page.
      const latest=previousFeed&&own.at(-1);
      const prior=latest&&priorMessages.find(m=>m.id===latest.id&&m.authorId===me.id);
      const pending=[...durable].filter(([key,item])=>item.roomId===room.id&&item.createdAt&&(!item.production||productionAccess()&&pollOnline())&&
        !own.some(m=>m.requestId===key||m.id===item.serverId));
      const events=H.timeline(visible,query||filter?[]:callUI?.timelineRows?.(room.id)||[],query||filter?[]:pending,{
        before,more:feed?.more,until:pageCeilings.get(room.id+':'+before)});
      if(!events.length&&feed)feedBox.append(el('p',t('none'),'wf-collab-empty'));
      let dayKey='',previous=null;
      for(const event of events){
        const m=event.value,posted=new Date(event.at),key=event.kind+':'+event.key;
        const dayChanged=posted.toDateString()!==dayKey;
        if(Number.isFinite(posted.getTime())&&dayChanged){
          dayKey=posted.toDateString();appendDay(posted);
        }
        if(event.kind==='call'){
          const row=callUI.timelineCard(m);if(row){row.dataset.timelineKey=key;feedBox.append(row);}
          previous=null;continue;
        }
        if(event.kind==='pending'){
          appendOutgoing(event.key,m,priorFaces.get('pending:'+event.key));previous=null;continue;
        }
        const unreadBoundary=m.id===unreadStart&&!before&&!query&&!filter;
        if(unreadBoundary){const divider=el('div',t('newMessages'),'wf-chat-unread-marker');feedBox.append(divider);}
        const row=el('article',null,'wf-chat-line'+(m.authorId===me.id?' own':'')+(selected.has(m.id)?' chosen':''));row.dataset.msg=m.id;row.dataset.timelineKey=key;
        if(m.event){previous=null;row.classList.add('system');row.append(el('small',[m.author,t(m.event),m.text].filter(Boolean).join(' · ')));feedBox.append(row);continue;}
        const delta=posted.getTime()-Date.parse(previous?.createdAt);
        row.dataset.continuation=String(!dayChanged&&!unreadBoundary&&previous?.authorId===m.authorId&&delta>=0&&delta<=300000);
        previous=m;
        const bubble=el('div',null,'wf-chat-bubble'),by=el('div',null,'wf-chat-by');by.append(el('b',m.author));
        if(m.mentions?.includes(me.id)){const ping=el('small',t('mentionedYou'),'wf-chat-mention');by.append(ping);}
        if(m.forwarded)by.append(el('small',t('forwarded')));by.append(act('⋯',()=>messageMenu(m),'wf-chat-menu'));by.lastChild.setAttribute('aria-label',t('actions'));bubble.append(by);
        if(m.reply&&(!m.reply.expiresAt||Date.parse(m.reply.expiresAt)>Date.now())){const q=act(m.reply.author+' · '+quote(m.reply),async()=>{
          if(jumpToVisibleMessage(m.reply.id,{focus:true}))return;
          const epoch=generation,id=room?.id;
          stack.push(before);before=String(BigInt(m.reply.id)+1n);lastFeed='';await loadFeed();
          if(epoch===generation&&roomNow(id))jumpToVisibleMessage(m.reply.id,{focus:true});
        },'wf-chat-quote');bubble.append(q);}
        const sticker=stickerFor(m);
        const locationCard=!m.poll&&!m.production&&chatLocation?.render(m);
        if(m.poll&&root.WFChatPolls){
          const ref=reference(m);
          bubble.append(root.WFChatPolls.card({message:m,previous:priorPolls.get(m.id),lang:language,canVote:edit(),online:pollOnline(),
            vote:payload=>{if(!edit()||!currentMessage(ref)?.poll)throw Error('ACCESS_DENIED');return req('pollVote',payload);},
            refresh:()=>roomNow(ref.roomId)&&loadFeed()}));
        }else if(locationCard)bubble.append(locationCard);
        else if(sticker){
          row.dataset.stickerRoom=room.id;
          const existing=priorFaces.get(key)||(m.authorId===me.id&&m.requestId&&priorFaces.get('pending:'+m.requestId));
          stickers.append(bubble,sticker,language,existing);
        }
        else if(m.text&&(!m.production||(m.production.available&&productionAccess()))){
          const p=el('p');p.dir='auto';
          for(const run of H.content(m.text,query)){
            const parent=run.href?el('a'):p;
            if(run.href){parent.href=run.href;parent.target='_blank';parent.rel='noopener noreferrer nofollow';p.append(parent);}
            for(const part of run.parts)parent.append(part.match?el('mark',part.value):root.document.createTextNode(part.value));
          }
          bubble.append(p);
        }
        if(m.production){const card=production?.render(m);if(card)bubble.append(card);}
        const meta=el('footer');
        if(m.asset){
          const kind=['image','video','audio','pdf'].includes(m.asset.kind)?m.asset.kind:'files';
          const symbol={image:'▧',video:'▶',audio:'◉',pdf:'▤',files:'▣'}[kind];
          const action=t(isModelAttachment(m.asset)?'viewModel':'play');
          const fileButton=act(symbol+'  '+m.asset.name+' · '+C.humanBytes(m.asset.bytes,language),()=>openAsset(m),'wf-chat-file wf-chat-file-'+kind);
          if(isModelAttachment(m.asset))fileButton.append(el('small',action,'wf-chat-model-action'));
          fileButton.setAttribute('aria-label',m.asset.name+' · '+action);
          const player=kind==='audio'?voiceNotes?.player(m):null;
          if(player){
            bubble.append(player);
          }else if(kind==='image'||kind==='video'){
            const ref=reference(m),card=act('',()=>openAsset(m),'wf-chat-inline-media'),visual=el(kind==='image'?'img':'video'),hint=el('span',t('loading'),'wf-chat-media-hint');
            card.setAttribute('aria-label',m.asset.name+' · '+t('play'));card.dataset.mediaKind=kind;card.dataset.mediaState='loading';
            visual.referrerPolicy='no-referrer';visual.loading='lazy';visual.decoding='async';
            if(kind==='image')visual.alt=m.asset.name;else{visual.muted=true;visual.playsInline=true;visual.preload='metadata';visual.setAttribute('aria-label',m.asset.name);}
            const scope=()=>roomNow(ref.roomId)&&currentMessage(ref)?.asset?.id===m.asset.id;
            const failed=()=>{if(!scope()||!card.isConnected)return;card.dataset.mediaState=pollOnline()?'error':'offline';hint.textContent=t(pollOnline()?'mediaFailed':'mediaOffline');};
            const ready=()=>{if(scope()){card.dataset.mediaState='ready';hint.textContent='';}};
            if(kind==='image')visual.onload=ready;else visual.onloadedmetadata=ready;visual.onerror=failed;
            const mark=el('span',null,'wf-chat-media-mark');mark.append(glyph(kind==='image'?'gallery':'video'));mark.setAttribute('aria-hidden','true');
            card.append(visual,mark,hint,el('span',m.asset.name,'wf-chat-media-caption'));bubble.append(card);
            queueMicrotask(async()=>{
              if(!scope()||!card.isConnected)return;
              if(pollOnline()){setPreviewImage(visual,{roomId:ref.roomId,messageId:ref.id},m.asset.id,scope,failed);return;}
              const blob=await api.localChatMedia?.get(m,feedQuery()).catch(()=>null);
              if(!scope()||!card.isConnected||document.hidden)return;
              if(!blob){failed();return;}
              const url=URL.createObjectURL(blob),release=()=>URL.revokeObjectURL(url);
              visual.addEventListener(kind==='image'?'load':'loadedmetadata',release,{once:true});
              visual.addEventListener('error',release,{once:true});visual.src=url;
              // Browsers can omit a load event for a detached lazy image.
              setTimeout(release,10000);
            });
          }else bubble.append(fileButton);
        }
        const time=el('time',posted.toLocaleTimeString(language,{hour:'2-digit',minute:'2-digit'}));
        if(Number.isFinite(posted.getTime()))time.dateTime=posted.toISOString();meta.append(time);
        if(m.editedAt)meta.append(el('small',t('edited')));if(m.starred){const star=el('small','★');star.setAttribute('aria-label',t('starred'));meta.append(star);}
        if(m.authorId===me.id){
          const state=receiptState(m,feed);
          const receipt=el('span',null,'wf-chat-receipt');row.dataset.receipt=state;receipt.append(glyph(state==='sent'?'sent':'read'));
          if(m===latest&&prior){
            const from=receiptState(prior,previousFeed);
            if((from==='sent'&&state==='delivered')||(from!=='read'&&state==='read'))receipt.classList.add('wow-receipt-advanced');
          }
          receipt.dataset.read=String(state==='read');receipt.title=t(room.kind==='direct'||state==='sent'?state:state+'InGroup');row.dataset.receiptLabel=receipt.title;
          receipt.setAttribute('role','img');receipt.setAttribute('aria-label',receipt.title);meta.append(receipt);}
        for(const [e,n] of Object.entries(m.reactions||{})){
          const reaction=act(e+' '+n,()=>edit()?react(m,e):infoDialog(m));
          if(root.WFAnimatedEmoji){
            const marker=el('span',null,'wf-emoji-glyph');marker.dataset.emoji=e;
            marker.append(el('span',e));reaction.setAttribute('aria-label',e+' '+n);
            reaction.replaceChildren(marker,' '+n);
          }
          meta.append(reaction);
        }
        bubble.append(meta);
        const swipeHint=el('span',null,'wf-chat-swipe-reply');swipeHint.setAttribute('aria-hidden','true');swipeHint.append(glyph('reply'));row.append(swipeHint,bubble);feedBox.append(row);
        let start=null,lastTap=0,hold=null,held=false;
        const interactive=target=>target.closest('button,a,input,textarea,select,[contenteditable="true"],audio,video');
        const attachmentTarget=target=>target.closest('.wf-chat-file,.wf-chat-inline-media,.wf-voice-toggle');
        let blockAttachmentClick=false;
        bubble.addEventListener('click',e=>{
          if(!attachmentTarget(e.target)||(!blockAttachmentClick&&!selected.size))return;
          e.preventDefault();e.stopImmediatePropagation();
          if(!blockAttachmentClick)toggleSelect(m);
          blockAttachmentClick=false;
        },true);
        const selecting=()=>!!root.getSelection?.()?.toString();
        const clearHold=()=>{clearTimeout(hold);hold=null;};
        const reset=()=>{
          clearHold();const pointer=start?.id;start=null;bubble.style.removeProperty('--wf-chat-swipe');row.style.removeProperty('--wf-chat-reply-progress');delete row.dataset.swiping;delete row.dataset.replyReady;
          if(pointer!==undefined)try{if(bubble.hasPointerCapture?.(pointer))bubble.releasePointerCapture(pointer);}catch{}
        };
        const openActions=()=>{
          if(held||!bubble.isConnected||!roomNow(m.roomId)||selecting())return;
          held=true;const file=start?.file;reset();
          if(file){blockAttachmentClick=true;toggleSelect(m);}else messageMenu(m);
        };
        bubble.onpointerdown=e=>{
          const file=!!attachmentTarget(e.target);blockAttachmentClick=false;
          if((interactive(e.target)&&!file)||selecting()||e.button!==0||e.isPrimary===false)return;
          held=false;start={x:e.clientX,y:e.clientY,id:e.pointerId,file,direction:root.getComputedStyle(app).direction==='rtl'?1:-1};
          if(e.pointerType!=='mouse')hold=setTimeout(openActions,550);
        };
        bubble.onpointermove=e=>{
          if(!start||start.id!==e.pointerId)return;
          const dx=e.clientX-start.x,dy=e.clientY-start.y,distance=dx*start.direction;
          if(Math.abs(dy)>14&&Math.abs(dy)>=Math.abs(dx)){reset();return;}
          if(Math.abs(dx)>12)clearHold();
          if(distance>12&&!start.file&&!selected.size&&edit()&&!selecting()){
            start.swiping=true;row.dataset.swiping='true';row.dataset.replyReady=String(distance>65);
            row.style.setProperty('--wf-chat-reply-progress',String(Math.min(1,distance/65)));
            bubble.style.setProperty('--wf-chat-swipe',(Math.min(56,distance*.65)*start.direction)+'px');
            try{bubble.setPointerCapture?.(e.pointerId);}catch{}
          }else if(start.swiping){
            start.swiping=false;delete row.dataset.swiping;delete row.dataset.replyReady;
            bubble.style.removeProperty('--wf-chat-swipe');row.style.removeProperty('--wf-chat-reply-progress');
          }
        };
        bubble.onpointercancel=reset;bubble.onpointerleave=()=>{if(!start?.swiping)reset();};
        bubble.oncontextmenu=e=>{if(attachmentTarget(e.target)&&e.pointerType!=='mouse'&&(held||start?.file)){e.preventDefault();if(start?.file)openActions();return;}if(interactive(e.target)||selecting())return;e.preventDefault();if(e.pointerType==='mouse')held=false;openActions();};
        bubble.onpointerup=e=>{
          if(!start||start.id!==e.pointerId)return;
          const dx=e.clientX-start.x,dy=e.clientY-start.y,direction=start.direction,file=start.file;reset();if(file||held||selecting())return;
          if(!selected.size&&dx*direction>65&&Math.abs(dy)<36){setReply(m);return;}
          if(Math.abs(dx)<8&&Math.abs(dy)<8){if(selected.size)toggleSelect(m);else if(Date.now()-lastTap<320&&edit()){run(()=>react(m,'❤️'))();lastTap=0;return;}lastTap=Date.now();}
        };
      }
      if(!callUI?.timelineRows)callUI?.renderHistoryInFeed?.();
      updateSearchNav();reader?.refresh();
    }
    function redrawTimeline(follow=false){
      if(!room||!roomNow(room.id))return;
      const position=readingPosition();drawMessages();
      if(follow||position.bottom&&!before&&!query&&!filter)feedBox.scrollTop=feedBox.scrollHeight;
      else restoreReading(position);
      toggleLatest();
    }
    function canEditMessage(m){return edit()&&!stickerFor(m)&&!m.poll&&m.authorId===me.id&&!m.forwarded&&(room.role!=='member'||Date.now()-Date.parse(m.createdAt)<=1800000);}
    function canDeleteMessage(m){return del()&&!m.event&&(room.role!=='member'||(m.authorId===me.id&&Date.now()-Date.parse(m.createdAt)<=3600000));}
    function forwardable(m){return !m.poll&&!m.production&&m.asset?.source!=='files';}
    function messageMenu(source){
      const ref=reference(source),m=currentMessage(ref);if(!m)return;
      const {d,body}=dialog(t('actions')),actions=el('div',null,'wf-chat-menu-actions');bindDialog(d,[ref]);
      const item=(label,fn,style='')=>actions.append(act(t(label),async()=>{
        const latest=currentMessage(ref);if(!d.open||!latest)return;d.close();await fn(latest);
      },style));
      if(edit()){
        const box=el('div',null,'wf-chat-chips');box.setAttribute('role','group');box.setAttribute('aria-label',t('reactions'));
        for(const emoji of H.reactions)box.append(act(emoji,async()=>{if(!d.open)return;await react(ref,emoji);d.close();}));body.append(box);
        item('reply',setReply);
      }
      item('select',toggleSelect);
      if(canReview([m]))item('teamBrief',()=>openTeamBrief([ref]),'wow-review-open');
      if(!m.production)item('copy',()=>copy([ref]));
      if(edit()&&forwardable(m))item('forward',()=>forwardDialog([ref]));
      item(m.starred?'unstar':'star',async value=>{await req('star',{roomId:ref.roomId,messageId:ref.id,active:!value.starred});await loadFeed();});
      if(!m.production&&root.navigator.share)item('share',value=>{if(!value.production)return value.asset?openAsset(ref):root.navigator.share({text:value.text});});
      if(!productionDraft&&!m.production&&canEditMessage(m))item('edit',setEdit);
      if(m.asset?.kind==='audio')item('audioDetails',openAsset);
      item('info',()=>infoDialog(ref));
      item('hide',()=>confirmMessages('hide',[ref]));
      if(canDeleteMessage(m))item('delete',()=>confirmMessages('delete',[ref]),'wf-collab-danger');
      body.append(actions);
    }
    async function infoDialog(source){
      const ref=reference(source);if(!currentMessage(ref))return;
      const {d,body}=dialog(t('info'));bindDialog(d,[ref]);
      const r=await req('info',{roomId:ref.roomId,messageId:ref.id});if(!d.open||!currentMessage(ref))return;
      body.append(el('h3',t('seen')));for(const p of r.readers)body.append(el('p',p.name+' · '+new Date(p.at).toLocaleString(language)));
      if(!r.readers.length)body.append(el('p','—'));body.append(el('h3',t('reactions')));for(const p of r.reactions)body.append(el('p',p.emoji+' '+p.name));if(!r.reactions.length)body.append(el('p','—'));
    }
    function forwardDialog(refs){
      const list=currentList(refs);
      if(!edit()||!list.length||!list.every(forwardable))return;
      const {d,body}=dialog(t('forward')),roomChoice=options(rooms.map(r=>[r.id,roomName(r)]),rooms.find(r=>r.id!==room?.id)?.id||room?.id);
      bindDialog(d,refs);
      const jobs=refs.map(ref=>({ref,key:root.crypto.randomUUID(),sent:false}));let destination;
      const send=act(t('forward'),async()=>{
        if(!d.open||!edit())return;send.disabled=true;destination=destination||roomChoice.value;roomChoice.disabled=true;
        try{for(const job of jobs){
          if(job.sent)continue;
          const m=currentMessage(job.ref);if(!d.open||!edit()||!m||!forwardable(m)||!rooms.some(r=>r.id===destination))return;
          const ack=await req('forward',{roomId:destination,sourceRoomId:job.ref.roomId,messageId:job.ref.id,requestId:job.key});
          if(ack.queued)durable.set(job.key,{roomId:destination,action:'chat.forward'});job.sent=true;
        }
        d.close();selected.clear();await refreshRooms();await loadFeed();
        }finally{send.disabled=false;}},'wf-collab-primary');body.append(field(t('rooms'),roomChoice),send);
    }
    function showModelAttachment(d,body,file,allowed,signal){
      const frame=el('iframe',null,'wf-chat-model-frame'),notice=el('p',t('loading'));
      frame.title=t('viewModel');frame.referrerPolicy='no-referrer';
      frame.allow='camera; xr-spatial-tracking; fullscreen';
      notice.setAttribute('role','status');
      const unavailable=()=>{if(allowed())notice.textContent=t('modelUnavailable');};
      const timeout=setTimeout(unavailable,15000);
      const sendFile=event=>{
        if(event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.type!=='mark-model-preview-ready')return;
        if(!allowed()||signal.aborted||document.hidden)return;
        clearTimeout(timeout);
        // The authorized bytes stay in this dialog. Storage handles never cross the frame boundary.
        event.source.postMessage({type:'mark-model-preview-file',file},location.origin);
        root.removeEventListener('message',sendFile);notice.remove();
      };
      root.addEventListener('message',sendFile);
      signal.addEventListener('abort',()=>{
        clearTimeout(timeout);root.removeEventListener('message',sendFile);frame.remove();
      },{once:true});
      frame.onerror=unavailable;frame.src=modelViewerUrl.href;
      d.classList.add('wf-chat-model-dialog');body.append(notice,frame);
    }
    async function openAsset(source){
      const ref=reference(source),initial=currentMessage(ref);if(!initial?.asset)return;
      const asset=initial.asset,{d,body}=dialog(asset.name);bindDialog(d,[ref]);
      const allowed=()=>{const m=currentMessage(ref);return d.open&&m?.asset?.id===asset.id&&m?.asset?.name===asset.name;};
      const controller=new AbortController(),stop=()=>{controller.abort();d.close();};
      const visibility=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',visibility);
      d.addEventListener('close',()=>{controller.abort();document.removeEventListener('visibilitychange',visibility);},{once:true});
      const isModel=isModelAttachment(asset);
      const loading=isModel?el('p',t('loading')):null;
      if(loading){loading.setAttribute('role','status');body.append(loading);}
      let blob;
      try{blob=await localAsset(initial,controller.signal);}
      catch(error){
        if(!allowed()||controller.signal.aborted)return;
        if(!isModel)throw error;
        loading.textContent=t((error?.code||error?.message)==='ACCESS_DENIED'?'denied':'failed');return;
      }
      if(!allowed()||controller.signal.aborted)return;
      loading?.remove();
      keepOpenedAsset(initial,blob);
      if(asset.kind==='pdf'&&root.WFPrivatePdf?.render){
        await root.WFPrivatePdf.render({container:body,blob,signal:controller.signal,lang:language,title:asset.name});
        if(!allowed()||controller.signal.aborted)return;
      }
      const file=new File([blob],asset.name,{type:blob.type});
      if(isModel)showModelAttachment(d,body,file,allowed,controller.signal);
      const tag=({image:'img',video:'video',audio:'audio',pdf:root.WFPrivatePdf?.render?null:'iframe'})[asset.kind];
      if(tag){const url=URL.createObjectURL(blob),media=el(tag,null,'wf-chat-media');media.referrerPolicy='no-referrer';
        d.addEventListener('close',()=>{media.removeAttribute('src');if(typeof media.load==='function')media.load();URL.revokeObjectURL(url);},{once:true});
        if(tag==='img')media.alt=asset.name;else if(tag==='iframe'){media.setAttribute('sandbox','');media.title=asset.name;}else {media.controls=true;media.preload='metadata';}
        media.src=url;body.append(media);
        if(tag==='img'||tag==='video')body.append(act(t('fullscreen'),async()=>{if(!allowed())return;if(media.requestFullscreen)await media.requestFullscreen();else d.classList.toggle('expanded');}));
        if(tag==='audio'||tag==='video'){const speed=options(['0.75','1','1.25','1.5','2'].map(x=>[x,x+'×']),'1');speed.onchange=()=>{if(allowed())media.playbackRate=Number(speed.value);};body.append(field(t('speed'),speed));}
      }
      body.append(act(t('download'),()=>{if(allowed())C.save(blob,asset.name);}));
      if(root.navigator.canShare?.({files:[file]}))body.append(act(t('share'),()=>{if(allowed())return root.navigator.share({files:[file]});}));
    }
    async function uploadFile(purpose,file,roomId,requestId=root.crypto.randomUUID()){
      if(!file?.size||file.size>C.maxBytes)throw Error('MEDIA_TOO_LARGE');
      const data=await C.base64(file);if(!alive)throw Error('ACCESS_DENIED');
      const value=await req('upload',{purpose,roomId,requestId,name:C.baseName(file.name),mime:file.type,data});return value.asset;
    }
    async function compactProfilePhoto(file){
      if(file.type!=='image/jpeg'||file.size<192*1024||typeof createImageBitmap!=='function')return file;
      let image;
      try{
        image=await createImageBitmap(file);
        const ratio=Math.min(1,768/Math.max(image.width,image.height));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(image.width*ratio));
        canvas.height=Math.max(1,Math.round(image.height*ratio));
        const context=canvas.getContext('2d');
        if(!context)return file;
        context.drawImage(image,0,0,canvas.width,canvas.height);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.86));
        return blob&&blob.size<file.size?new File([blob],file.name,{type:blob.type}):file;
      }catch{return file;}finally{image?.close();}
    }
    function avatarInput(label,current,{name='',username='',request,kind}={}){
      let previewRevision=0;
      const control=el('input');control.type='file';control.accept='image/png,image/jpeg,image/webp,image/gif,image/avif';control.hidden=true;control.setAttribute('aria-label',label);
      const box=el('div',null,'wf-chat-avatar-control'),reset=el('input');reset.type='checkbox';
      const frame=el('div',null,'wf-chat-avatar-preview'),fallback=avatarLabel(frame,name,username,kind),preview=el('img',null,'wf-chat-profile-image');
      frame.setAttribute('role','img');frame.setAttribute('aria-label',H.avatarName(name,username));preview.alt='';preview.hidden=true;frame.append(preview);
      const pick=iconButton('camera',t(current?'changePhoto':'addPhoto'),()=>control.click(),'wf-chat-avatar-pick');pick.append(el('span',t(current?'changePhoto':'addPhoto')));
      const hint=el('small',t('photoHint'),'wf-chat-photo-hint');box.append(frame,pick,control,hint);
      preview.onload=()=>{preview.hidden=false;};preview.onerror=()=>{preview.hidden=true;preview.removeAttribute('src');};
      function savedImage(){
        const revision=++previewRevision;preview.hidden=true;preview.removeAttribute('src');
        if(current&&request)queueMicrotask(()=>setPreviewImage(preview,request,current,()=>revision===previewRevision&&!control.files?.length&&!reset.checked&&
          (request.purpose==='room'?roomAvatarCurrent(request.roomId,current):me?.id===request.targetId&&String(me.avatar)===String(current))));
      }
      savedImage();
      control.addEventListener('change',()=>{
        previewRevision++;
        const file=control.files?.[0];
        if(!file){savedImage();return;}
        if(!control.accept.split(',').includes(file.type)||!file.size||file.size>C.maxBytes){control.value='';savedImage();ui.notice(Error(file.size>C.maxBytes?'MEDIA_TOO_LARGE':'INVALID_MEDIA'));return;}
        reset.checked=false;preview.hidden=true;preview.removeAttribute('src');hint.textContent=C.baseName(file.name);
        const reader=new FileReader();
        reader.onload=()=>{if(box.isConnected&&control.files?.[0]===file)preview.src=reader.result;};reader.readAsDataURL(file);
      });
      if(current){box.append(field(t('removePhoto'),reset));reset.onchange=()=>{previewRevision++;control.value='';hint.textContent=t('photoHint');if(reset.checked){preview.hidden=true;preview.removeAttribute('src');}else savedImage();};}
      return {box,setName(value){const name=H.avatarName(value,username);fallback.textContent=name;frame.title=name;frame.setAttribute('aria-label',name);frame.dataset.avatarTone=String(H.avatarTone(name));frame.dataset.avatarSize=H.avatarNameSize(name);},
        id:async(purpose,id)=>control.files?.[0]?(await uploadFile(purpose,await compactProfilePhoto(control.files[0]),id)).id:reset.checked?null:current};
    }
    function canUseWorkCenter(){
      return alive&&!!mountedIdentity&&identity()===mountedIdentity&&staff()&&api.getSession?.()?.authenticated===true&&
        !api.isRevalidating?.()&&api.can('chat.view')&&!!root.WFChatWorkCenter&&!!root.WFChatWorkCenterView&&!!root.WFChatSettings;
    }
    function canUseCloudBot(){
      return canUseWorkCenter()&&api.can('assistant.view')&&!!root.WFChatCloudBotView;
    }
    const workTitle=()=>root.WFChatWorkCenterView.text('title',language);
    const botTitle=()=>root.WFChatCloudBotView.text('title',language);
    const companyTitle=()=>root.WFChatCompanyOperationsView.text('title',language);
    const financeAllowed=()=>canUseWorkCenter()&&api.can('finance.view');
    const manageAllowed=()=>canUseWorkCenter()&&api.can('accounts.edit')&&api.can('settings.view');
    const companyRoutes=[
      ['daily-tasks','tasks.view','poll',['المهام اليومية','Daily tasks','Günlük görevler','Tâches du jour','Ежедневные задачи']],
      ['workflows','tasks.view','group',['سير العمل','Workflows','İş akışları','Flux de travail','Рабочие процессы']],
      ['gallery-orders','orders.view','order',['طلبات المعرض','Showroom orders','Galeri siparişleri','Commandes du showroom','Заказы шоурума']],
      ['manufacturing','manufacturing.view','roomTeam',['الورشة والتصنيع','Workshop and production','Atölye ve üretim','Atelier et production','Цех и производство']],
      ['invoices','invoices.view','document',['الفواتير','Invoices','Faturalar','Factures','Счета']],
      ['purchase-followup','purchasing.view','clock',['متابعة المشتريات','Purchase follow-up','Satın alma takibi','Suivi des achats','Контроль закупок']],
      ['review-center','review.view','sent',['المراجعة','Review','İnceleme','Vérification','Проверка']],
      ['cad','manufacturing.view','document',['تصميم الأثاث','Furniture design','Mobilya tasarımı','Conception de meubles','Проектирование мебели']],
      ['purchase-planner','purchasing.view','clock',['تخطيط المشتريات','Purchase planning','Satın alma planı','Planification des achats','Планирование закупок']],
      ['cost-analysis','costs.view','document',['تحليل التكاليف','Cost analysis','Maliyet analizi','Analyse des coûts','Анализ затрат']],
      ['gallery-studio','gallery.edit','folder',['استوديو المعرض','Gallery studio','Galeri stüdyosu','Studio de la galerie','Студия галереи']],
      ['files','files.view','folder',['الملفات','Files','Dosyalar','Fichiers','Файлы']]
    ];
    // Use the same section grants and localized titles as the account editor.
    const policy=root.WFAccountPolicy;
    for(const id of ['companies','products','payment-management','reports','package-labels','product-costs',
      'invoice-archive','material-library','print-history','global-search','gallery','my-orders','finance',
      'payroll','metals','assistant','communications','server-admin','settings']){
      const permission=policy?.permissionForRoute?.(id);
      const names=policy?.sections?.find(item=>item.id===permission?.split('.')[0])?.titles;
      if(names&&permission)companyRoutes.push([id,permission,'folder',['ar','en','tr','fr','ru'].map(lang=>names[lang]||names.en)]);
    }
    const canReadInvoices=()=>!!root.WFChatCompanyInvoices&&financeAllowed()&&api.can('invoices.view')&&api.can('payments.view');
    function openInvoiceList(){
      if(!canReadInvoices()||!companyPanel?.isOpen())return;
      if(!pollOnline()){ui.notice({code:'NETWORK'});return;}
      const {d,body}=companyPanel.dialog(t('invoiceBalances'),'invoice-balances');
      const dispose=root.WFChatCompanyInvoices.mount({body,api,lang:()=>language,
        allowed:()=>d.open&&canReadInvoices()&&pollOnline(),signal:ui.signal});
      const close=()=>d.close();
      root.addEventListener('offline',close);
      d.addEventListener('close',()=>{root.removeEventListener('offline',close);dispose();},{once:true});
    }
    function companyLinks(){
      const items=companyRoutes.filter(([,permission])=>api.can(permission)).map(([id,permission,icon,labels])=>({
        id,icon,label:id==='finance'?t('financeBook'):labels[Math.max(0,['ar','en','tr','fr','ru'].indexOf(language))],open:()=>openMainRoute(id,permission)
      }));
      if(canReadInvoices())items.unshift({id:'invoice-balances',icon:'document',label:t('invoiceBalances'),open:openInvoiceList});
      return items;
    }
    function canUseCompanyPanel(){
      return canUseWorkCenter()&&!!root.WFChatCompanyOperationsView&&
        (canSeeDeliveries()||financeAllowed()||manageAllowed()||companyRoutes.some(([,permission])=>api.can(permission)));
    }
    function openMainRoute(id,permission){
      if(!canUseCompanyPanel()||!api.can(permission))return;
      if(root.WFMarkChatApp){
        const url=new URL('/',root.location.origin);
        const session=api.getSession?.();
        if(!session?.authenticated||!session.workspaceId||root.WFAccountAccess?.canRoute?.(id)===false)return;
        url.searchParams.set('wf-cloud',(session.currentAccount?.role||session.role)==='owner'?'owner':'employee');
        url.searchParams.set('workspace',session.workspaceId);
        if(id==='settings'&&manageAllowed())url.searchParams.set('wf-accounts','cloud');
        url.hash=id;root.open(url.href,'_blank','noopener');return;
      }
      companyPanel?.close();
      if(id==='settings')root.WFAccounts?.open();
      else api.open(id);
    }
    async function readCompanyFinance(period,signal){
      if(!financeAllowed())throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
      if(!/^[1-9]\d{3}-(?:0[1-9]|1[0-2])$/.test(period))throw Error('INVALID_PERIOD');
      const finance=root.WFFinanceCore||await root.WFFinanceEntry?.loadCore?.();
      if(!finance)throw Error('FINANCE_ASSET_UNAVAILABLE');
      const [year,month]=period.split('-').map(Number);
      const to=period+'-'+new Date(Date.UTC(year,month,0)).getUTCDate();
      const items=[];
      for(let request=0;request<5;request++){
        if(signal?.aborted||!financeAllowed())throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
        const result=await api.request('finance.list',{tab:'reports',from:period+'-01',to,offset:items.length,limit:200},{signal});
        if(signal?.aborted||!financeAllowed())throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
        if(!Array.isArray(result.items)||result.items.length>200||result.more&&!result.items.length)throw Error('INVALID_RESPONSE');
        items.push(...result.items);
        if(!result.more){
          const summary=finance.annualCashFlow(items,String(year)).map(group=>group.monthly[month-1]);
          return {items:summary.map(row=>({currency:row.currency,income:row.inflow,expense:row.outflow,net:row.net})),liveAt:new Date().toISOString()};
        }
      }
      throw Error('REPORT_SCOPE_TOO_LARGE');
    }
    function openCompanyPanel(){
      if(!canUseCompanyPanel())return;
      directory?.close();settingsPanel?.close();smartPanel?.close();workPanel?.close();cloudBot?.close();
      companyPanel ||= root.WFChatSettings.create({
        host:app,covered:[side,main],title:companyTitle,back:()=>t('back'),icon:glyph,signal:ui.signal,
        renderHome:host=>root.WFChatCompanyOperationsView.render(host,{
          lang:()=>language,signal:ui.signal,allowed:canUseCompanyPanel,icon:glyph,
          canOrders:canSeeDeliveries,canFinance:financeAllowed,canManage:manageAllowed,shortcuts:companyLinks,
          async readOrders(signal){
            if(signal?.aborted||!canSeeDeliveries())throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
            if(!pollOnline())throw Object.assign(Error('NETWORK'),{code:'NETWORK'});
            const invoices=root.WFOperations.state()?.invoices;
            if(!Array.isArray(invoices))throw Error('DATA_UNAVAILABLE');
            return {items:root.WFChatDelivery.pending(invoices,root.WFChatDelivery.civilDate(new Date()))};
          },
          readFinance:readCompanyFinance,
          formatAmount:root.WFFinanceCore?.amount,
          openOrder:id=>{if(canSeeDeliveries()){companyPanel.close();root.previewSaved?.(id);}},
          openFinance:()=>openMainRoute('finance','finance.view'),
          openAccess:()=>{if(manageAllowed())openMainRoute('settings','settings.view');}
        })
      });
      companyPanel.open();
    }
    async function assistantRequest(action,payload,signal){
      try{return await api.request(action,payload,{signal});}
      catch(error){
        const core=root.WFAssistantCore;
        const code=error?.code||error?.message;
        const explanation=core?.t(core.errorKey(code),language);
        throw Object.assign(Error(explanation||t('network')),{code});
      }
    }
    function canReview(rows){
      return wow&&!!root.WFChatWorkCenter?.review&&canUseWorkCenter()&&rows.length>0&&rows.length<=12&&
        rows.every(m=>m&&!m.event&&!m.deleted&&!m.production&&!m.poll&&!m.expiresAt&&typeof m.text==='string'&&m.text.trim());
    }
    function openTeamBrief(refs){
      const rows=currentList(refs);
      if(!canReview(rows))return;
      const snapshot=rows.map(reference)
        .sort((a,b)=>H.after(a.id,b.id)?1:H.after(b.id,a.id)?-1:0);
      openWorkCenter(null,snapshot);
    }
    function openWorkCenter(initialAction,reviewRows=null){
      if(!canUseWorkCenter())return;
      cloudBot?.close();workPanel?.dispose();directory?.close();settingsPanel?.close();smartPanel?.close();companyPanel?.close();
      const selected=room?.id,scopeName=room?roomName(room):'';
      workPanelAssistant=api.can('assistant.view');
      let briefSnapshot;
      function allowed(){
        if(!canUseWorkCenter()||(selected&&!roomNow(selected)))return false;
        if(!reviewRows)return true;
        const rows=currentList(reviewRows);
        return !!briefSnapshot&&canReview(rows)&&rows.every((m,i)=>m.text===briefSnapshot[i].text&&m.author===briefSnapshot[i].author&&m.editedAt===briefSnapshot[i].editedAt);
      }

      workPanel=root.WFChatSettings.create({
        host:app,covered:[side,main],title:reviewRows?()=>t('teamBrief'):workTitle,back:()=>t('back'),icon:glyph,
        renderHome:host=>{
          const lifecycle=new AbortController();
          if(reviewRows){
            briefSnapshot=currentList(reviewRows).map(({id,text,author,editedAt})=>({id,text,author,editedAt}));
            briefGuard=allowed;
          }
          const source=root.WFChatWorkCenter.createSource({
            roomId:selected,records:reviewRows?.map(m=>m.id),lang:()=>language,request:assistantRequest,
            allowed:()=>allowed()&&api.can('assistant.view'),signal:lifecycle.signal,receipts:workReceipts
          });
          const brief=reviewRows&&{
            rows:root.WFChatWorkCenter.review(briefSnapshot,language,root.WOWChatMeasures?.convert),
            mayAnalyze:workPanelAssistant,
            goTo:id=>{
              if(!allowed()||!reviewRows.some(item=>item.id===id))return;
              workPanel.close();jumpToVisibleMessage(id,{focus:true,defer:true});
            }
          };
          const dispose=root.WFChatWorkCenterView.render(host,{
            brief,
            lang:()=>language,signal:lifecycle.signal,roomName:scopeName,icon:glyph,allowed,
            actions:(wow&&root.WFChatWorkCenter.wowActions)||root.WFChatWorkCenter.actions,initialAction,load:source.load,analyze:source.analyze,invalidate:source.invalidate,
            prepare:id=>root.WFChatWorkCenter.prepare(id,language),
            applyDraft:selected&&edit()?text=>{
              if(!allowed()||!edit()||!plainComposer()||sending||requestingCapture||recording||
                 !feed||restoringComposer===generation||draftConflicts.has(selected)||!text?.trim())return false;
              const next=[draft.value,text].filter(Boolean).join('\n');
              if(next.length>draft.maxLength)return false;
              draft.value=next;draft.dispatchEvent(new Event('input'));drawComposer();
              workPanel.close();draft.focus();return true;
            }:null,
            openSource:ref=>{
              const target=source.reference(ref);
              if(!target||!allowed())return;
              workPanel.close();openRoom(selected,target).catch(actionStatus);
            }
          });
          return ()=>{
            lifecycle.abort();source.invalidate();dispose?.();
            briefSnapshot=null;if(briefGuard===allowed)briefGuard=null;
          };
        }
      });
      workPanel.open();
    }
    function createCloudBot(){
      return root.WFChatCloudBotView?.create({
        host:app,language:()=>language,
        allowed:()=>canUseCloudBot()&&!recording&&!requestingCapture&&!callUI?.hasActiveCall?.(),
        signal:ui.signal,icon:glyph,
        status:signal=>assistantRequest('assistant.botStatus',{},signal),
        reply:(payload,signal)=>assistantRequest('assistant.botReply',payload,signal),
        variant:(payload,signal)=>assistantRequest('assistant.botVariant',payload,signal),
        transcribe:root.WFChatCloudAudio?.supported()&&(async(blob,signal)=>{
          const audio=await root.WFChatCloudAudio.encode(blob,signal);
          const requestId=audioReceipts.get(blob)||root.crypto.randomUUID();
          audioReceipts.set(blob,requestId);
          try{return await assistantRequest('assistant.botTranscribe',{requestId,lang:language,audio},signal);}
          catch(error){
            if(root.WFChatWorkCenter.isFinalProviderError(error.code))audioReceipts.delete(blob);
            throw error;
          }
        })
      });
    }
    function openCloudBot(){if(canUseCloudBot())cloudBot?.open();}
    function canSeeDeliveries(){
      // Only the full application hydrates the local delivery ledger.
      return !root.WFMarkChatApp&&alive&&!!mountedIdentity&&identity()===mountedIdentity&&staff()&&api.getSession?.()?.authenticated===true&&
        !api.isRevalidating?.()&&api.can('chat.view')&&api.can('invoices.view')&&!!root.WFOperations&&!!root.WFChatDelivery&&!!root.WFChatSettings;
    }
    function deliveryLabel(key){return root.WFChatDelivery.text(key,language);}
    function openSmartMode(){
      if(!canSeeDeliveries())return;
      directory?.close();
      workPanel?.close();cloudBot?.close();companyPanel?.close();
      settingsPanel?.close();
      smartPanel ||= root.WFChatSettings.create({
        host:app,covered:[side,main],title:()=>deliveryLabel('title'),back:()=>t('back'),icon:glyph,signal:ui.signal,
        renderHome:host=>root.WFChatDelivery.render(host,{
          allowed:canSeeDeliveries,view:()=>host.isConnected,lang:()=>language,
          read:()=>root.WFOperations.state()?.invoices,
          open:id=>{if(canSeeDeliveries())root.previewSaved?.(id);}
        })
      });
      smartPanel.open();
    }
    function openChatSettings(section='home'){
      if(!alive||identity()!==mountedIdentity||!api.can('chat.view'))return;
      if(!root.WFChatSettings){
        if(section==='profile')profileDialog();else if(section==='notifications')feedbackDialog();
        else if(section==='storage')chatPage?.querySelector('.wf-module-sync-trigger')?.click();else settingsDialog();return;
      }
      smartPanel?.close();workPanel?.close();companyPanel?.close();cloudBot?.close();stopRecord(true);if(room)drawComposer();
      settingsPanel ||= root.WFChatSettings.create({host:app,covered:[side,main],title:()=>t('chatSettings'),back:()=>t('back'),icon:glyph,signal:ui.signal,
        groups:()=>[
          {title:t('settingsAccount'),items:[edit()&&{id:'profile',title:me?.name||me?.username||t('profile'),description:t('profile'),icon:'profile',onSelect:profileDialog}]},
          {title:t('chatSettings'),items:[
            canUseWorkCenter()&&{id:'work-center',title:workTitle(),icon:'order',onSelect:openWorkCenter},
            canUseCompanyPanel()&&{id:'company-operations',title:companyTitle(),icon:'roomTeam',onSelect:openCompanyPanel},
            canUseCloudBot()&&{id:'daily-life',title:botTitle(),icon:'assistant',onSelect:openCloudBot},
            canSeeDeliveries()&&{id:'smart',title:deliveryLabel('title'),description:deliveryLabel('deliveries'),icon:'folder',onSelect:openSmartMode},
            wow&&{id:'wow-pattern',title:t('patternTitle'),description:t('pattern'+paperChoice),icon:'assistantSettings',onSelect:patternSettings},
            {id:'privacy',title:activityCopy()[1],icon:'profile',onSelect:activitySettings},
            {id:'chats',title:t('settingsChats'),description:t('settingsChatHint'),icon:'direct',onSelect:chatPreferences},
            (root.WFPush||root.WFDeviceFeedback)&&{id:'notifications',title:t('settingsNotifications'),description:t('settingsNotificationsHint'),icon:'voice',onSelect:notificationSettings},
            api.mountSavedCopies&&{id:'storage',title:t('settingsStorage'),description:t('settingsStorageHint'),icon:'folder',onSelect:storageSettings}
          ]}
        ]});
      settingsPanel.open();
      if(section==='profile')profileDialog();else if(section==='chats')chatPreferences();else if(section==='notifications')notificationSettings();else if(section==='storage')storageSettings();
    }
    function patternSettings(){
      if(!paperActive())return;
      const {d,body}=settingsPanel.dialog(t('patternTitle'),'wow-pattern');
      const options=el('div',null,'wow-paper-options'),status=el('p',null,'wow-paper-status');
      options.setAttribute('role','group');options.setAttribute('aria-label',t('patternTitle'));
      status.setAttribute('role','status');
      const reflect=()=>{
        for(const option of options.children)option.setAttribute('aria-pressed',String(option.value===paperChoice));
      };
      for(const choice of patterns){
        const option=el('button'),sample=el('span',null,'wow-paper-sample');
        option.type='button';option.value=choice;sample.setAttribute('aria-hidden','true');
        option.append(sample,el('span',t('pattern'+choice)));options.append(option);
        option.onclick=async()=>{
          if(!d.open||!paperActive())return;
          paperTouched=true;applyPattern(choice);reflect();
          const key=await paperStorage;
          if(!paperActive()||paperChoice!==choice)return;
          let saved=false;
          if(key)try{root.localStorage.setItem(key,choice);saved=true;}catch{}
          if(d.open)status.textContent=t(saved?'patternSaved':'patternTemporary');
        };
      }
      reflect();body.append(options,el('p',t('patternNote')),status);
      paperStorage.then(()=>{if(d.open&&paperActive())reflect();});
    }
    function chatPreferences(){
      if(room&&feed){settingsDialog();return;}
      const {d,body}=dialog(t('settingsChats'));body.append(el('p',t('choose')));
      for(const value of rooms)body.append(act(roomName(value),async()=>{await openRoom(value.id);if(d.open&&roomNow(value.id)&&feed)settingsDialog();},'wf-chat-settings-room'));
    }
    function notificationSettings(){
      const {d,body}=dialog(t('settingsNotifications')),push=root.WFPush;
      if(push?.getSnapshot){
        const copy=root.WFCallPushStatus,label=el('p'),feedback=el('p');feedback.setAttribute('role','status');
        const current=()=>alive&&d.open&&body.isConnected&&identity()===mountedIdentity&&api.can('chat.view');
        let testing=false,result='';
        const control=act('',async()=>{
          if(!current())return;
          const state=push.getSnapshot();
          if(state.canEnable)await push.enable();
          else if(root.WOWChatSetup){d.close();root.WOWChatSetup.open();}
          else root.showPage?.('notifications');
        });
        const test=push.test&&copy?.text?act(copy.text('test',language),async()=>{
          if(!current()||testing||!push.getSnapshot().canTest)return;
          testing=true;result='';draw();
          try{
            await push.test();
            if(current())result=push.getSnapshot().feedback==='testQueued'?'testQueued':'failed';
          }catch(_){if(current())result='failed';}
          finally{testing=false;draw();}
        }):null;
        const draw=()=>{
          if(!current())return;
          const state=push.getSnapshot();
          label.textContent=[copy?.text?.(state.status,language)||copy?.describe?.(state)||t('settingsNotificationsHint'),
            test&&state.status==='enabled'?copy.text('callDelivery',language):''].filter(Boolean).join(' ');
          control.textContent=!state.canEnable&&root.WOWChatSetup?root.WOWChatSetup.label(language):t(state.canEnable?'enableNotifications':'openNotifications');control.disabled=!!state.busy||testing;
          if(test){test.hidden=state.status!=='enabled';test.disabled=testing||!state.canTest;}
          feedback.textContent=result?copy.text(result,language):'';feedback.hidden=!result;
        };
        body.append(label,control);if(test)body.append(test,feedback);
        draw();const off=push.subscribe?.(draw);d.addEventListener('close',()=>off?.(),{once:true});
      }
      const feedback=root.WFDeviceFeedback?.mount?.(body,()=>language);d.addEventListener('close',()=>feedback?.dispose?.(),{once:true});
    }
    function storageSettings(){
      const {d,body}=dialog(t('settingsStorage'));
      if(feed?._sync?.cachedAt)body.append(el('p',t('device')+' · '+new Date(feed._sync.cachedAt).toLocaleString(language),'wf-chat-saved-at'));
      const saved=api.mountSavedCopies?.(body);
      d.addEventListener('close',()=>saved?.dispose?.(),{once:true});
    }
    function profileDialog(){
      if(!me||!edit()||identity()!==mountedIdentity)return;
      const {d,body}=dialog(t('profile')),n=input(me.name,100),s=input(me.status,160),photo=avatarInput(t('photo'),me.avatar,{name:me.name,username:me.username,request:{purpose:'profile',targetId:me.id}});
      n.oninput=()=>photo.setName(n.value);
      const save=act(t('save'),async()=>{save.disabled=true;try{const r=await req('profile',{name:n.value,status:s.value,assetId:await photo.id('profile')});me=r.me;d.close();await refreshRooms();await loadFeed();}finally{save.disabled=false;}},'wf-collab-primary');
      body.append(photo.box,field(t('name'),n),field(t('status'),s),save);
    }
    function feedbackDialog(){
      if(!root.WFDeviceFeedback?.mount)return;
      const {d,body}=dialog(t('soundTouch')),settings=root.WFDeviceFeedback.mount(body,()=>language);
      d.addEventListener('close',()=>settings?.dispose?.(),{once:true});
    }
    function personSearch(body,choose,skip=new Set(),tick=false,staffOnly=false,emptyLabel=''){
      const search=input('',100),results=el('div',null,'wf-chat-people'),pagingBar=el('div',null,'wf-chat-chips');let number=0,timer,offset=0;
      search.type='search';search.placeholder=t('searchPeople');search.setAttribute('aria-label',t('searchPeople'));body.append(search,results,pagingBar);
      async function find(){
        const k=++number,r=await req('people',{query:search.value,offset,staffOnly});if(!body.isConnected||number!==k)return;
        const people=r.people.filter(x=>!skip.has(x.id));results.replaceChildren();
        if(emptyLabel&&!people.length&&r.people.length<100)results.append(el('p',t(search.value.trim()||offset?'noCallMatch':emptyLabel),'wf-chat-call-empty'));
        for(const p of people){const row=el('div',null,'wf-chat-person');const label=el('span');label.append(el('b',p.name),el('small','@'+p.username+(p.status?' · '+p.status:'')));
          if(tick){const ck=el('input');ck.type='checkbox';ck.checked=tick.has(p.id);ck.setAttribute('aria-label',p.name);ck.onchange=()=>ck.checked?tick.add(p.id):tick.delete(p.id);row.append(ck,label);}
          else row.append(label,act(t('select'),()=>choose(p)));results.append(row);}
        pagingBar.replaceChildren();if(offset) pagingBar.append(act(t('previous'),()=>{offset-=100;return find();}));
        if(r.people.length===100)pagingBar.append(act(t('next'),()=>{offset+=100;return find();}));
      }
      search.oninput=()=>{clearTimeout(timer);offset=0;timer=setTimeout(run(find),200);};run(find)();
    }
    async function resolveCallRoom(people,valid,previous,remember){
      if(!valid())return;
      const one=people.length===1;
      if(one){
        const direct=rooms.find(r=>r.kind==='direct'&&r.peer?.id===people[0].id);
        if(direct)return direct;
      }
      let id=previous();
      if(!id){
        const names=people.map(p=>H.avatarName(p.name,p.username)).join('، ');
        const result=one?await req('direct',{targetId:people[0].id}):
          await req('group',{name:names.slice(0,100).replace(/[\uD800-\uDBFF]$/u,''),members:people.map(p=>p.id)});
        if(!valid())return;id=result.roomId;remember(id);
      }
      await refreshRooms(true);if(!valid())return;
      const target=rooms.find(r=>r.id===id&&(one?r.kind==='direct'&&r.peer?.id===people[0].id:r.kind==='group'));
      if(!target)throw Error('ACCESS_DENIED');
      if(!one){
        const actual=await api.request('chat.members',{roomId:id},{refresh:true});if(!valid())return;
        const ids=new Set((actual.members||[]).filter(p=>p.state==='active'&&p.eligible!==false).map(p=>p.id));
        if(ids.size!==people.length+1||!ids.has(me.id)||people.some(p=>!ids.has(p.id)))throw Error('ACCESS_DENIED');
      }
      return target;
    }
    function pickCallRecipient(kind){
      if(!me)return;
      directory?.pick(kind,me.owner===true||me.role==='owner'||api.getSession?.()?.role==='owner'?'noCallOwner':'noCallPeer');
    }
    function peopleDialog(mode){
      const {d,body}=dialog(t(mode==='direct'?'direct':'add')),rid=room?.id;
      const skip=mode==='direct'?new Set([me.id]):new Set(members.filter(m=>m.state==='active'||m.state==='banned').map(m=>m.id));
      personSearch(body,async p=>{
        if(mode==='direct'){const r=await req('direct',{targetId:p.id});d.close();await refreshRooms();await openRoom(r.roomId);}
        else {await req('member',{roomId:rid,targetId:p.id,operation:'add'});d.close();await loadFeed();await membersDialog();}
      },skip,false,mode!=='direct');
    }
    function groupDialog(){
      const {d,body}=dialog(t('group')),n=input('',100),description=input('',500),emoji=input('',16),picked=new Set();
      body.append(field(t('groupName'),n),field(t('description'),description),field(t('icon'),emoji));personSearch(body,null,new Set([me.id]),picked,true);
      const groupConfig=production?.configureGroup(body,null);
      const go=act(t('newGroup'),async()=>{if(!n.value.trim()){n.focus();return;}go.disabled=true;
        try{const r=await req('group',{name:n.value,description:description.value,emoji:emoji.value,members:[...picked],...groupConfig?.()});d.close();await refreshRooms();await openRoom(r.roomId);}finally{go.disabled=false;}},'wf-collab-primary');
      body.append(go);
    }
    async function membersDialog(){
      if(!room)return;const id=room.id,{d,body}=dialog(t('members')),r=await req('members',{roomId:id});if(!roomNow(id)||!d.open)return;
      members=r.members||[];const manager=canManageRoom();
      if(manager)body.append(act(t('add'),()=>{d.close();peopleDialog('add');}));
      for(const p of members){const row=el('div',null,'wf-chat-person'),label=el('span');label.append(el('b',p.name),el('small',(p.username?'@'+p.username+' · ':'')+t(p.state==='banned'?'banned':p.role)+(p.status?' · '+p.status:'')));
        if(p.avatar){const img=el('img',null,'wf-chat-person-avatar');img.alt='';row.append(img);queueMicrotask(()=>setPreviewImage(img,{purpose:'profile',targetId:p.id},p.avatar,()=>roomNow(id)&&d.open&&members.some(value=>value.id===p.id&&value.avatar===p.avatar)));}
        row.append(label);body.append(row);
        if(manager&&p.id!==me.id&&p.role!=='owner'&&(room.role==='owner'||p.role!=='moderator')){
          const actions=p.eligible===false?['remove','ban']:p.state==='banned'?['unban']:['remove','ban',...(room.role==='owner'?[p.role==='moderator'?'demote':'promote']:[])];
          const op=options([['','⋯'],...actions.map(v=>[v,t(v)])],'');op.setAttribute('aria-label',t('manage')+' '+p.name);
          op.onchange=()=>{const value=op.value;op.value='';if(value)checkConfirm(t(value)+' · '+p.name,async()=>{await req('member',{roomId:id,targetId:p.id,operation:value});d.close();await membersDialog();await loadFeed();});};row.append(op);
        }}
    }
    function canManageRoom(){
      return !!room&&roomNow(room.id)&&edit()&&(room.kind==='team'||room.kind==='group')&&['owner','moderator'].includes(room.role);
    }
    function manageRoomLabel(){return t(room.kind==='team'?'manageTeam':'manage');}
    function manageDialog(){
      if(!canManageRoom())return;
      const r=room,{d,body}=dialog(manageRoomLabel()),n=input(roomName(r),100),desc=input(r.description||'',500),emoji=input(r.emoji||'',16),photo=avatarInput(t('photo'),r.avatar,{name:roomName(r),kind:r.kind,request:{purpose:'room',roomId:r.id}});
      bindDialog(d,[]);
      n.oninput=()=>photo.setName(n.value);
      const groupConfig=production?.configureGroup(body,r);
      const save=act(t('save'),async()=>{
        if(!roomNow(r.id)||!canManageRoom())return;
        if(!n.value.trim()){n.focus();return;}
        save.disabled=true;
        try{
          const assetId=await photo.id('room',r.id);
          if(!d.open||!roomNow(r.id)||!canManageRoom())return;
          await req('room.update',{roomId:r.id,name:n.value,description:desc.value,emoji:emoji.value,assetId,...groupConfig?.()});
          d.close();await refreshRooms();
          if(roomNow(r.id)){drawRoomHead();await loadFeed();}
        }finally{save.disabled=false;}
      },'wf-collab-primary');
      body.append(field(t('groupName'),n),field(t('description'),desc),field(t('icon'),emoji),photo.box,save);
      if(r.kind==='group'&&r.role==='owner'&&del())body.append(act(t('deleteGroup'),()=>checkConfirm(t('deleteGroup'),async()=>{await req('room.delete',{roomId:r.id});closeDialogs();leaveRoom(false);await refreshRooms();}),'wf-collab-danger'));
    }
    function settingsDialog(){
      if(!room||!feed)return;const id=room.id,{d,body}=dialog(t('settings')),prefs=feed.prefs;
      if(edit())body.append(act(t('profile'),()=>{d.close();profileDialog();},'wf-chat-profile-entry'));
      if(root.WFDeviceFeedback?.mount)body.append(act(t('soundTouch'),()=>{d.close();feedbackDialog();},'wf-chat-profile-entry'));
      const mute=el('input'),archive=el('input');mute.type=archive.type='checkbox';mute.checked=prefs.muted;archive.checked=prefs.archived;
      const papers={markAuto:'auto',markDay:'day',markNight:'night'};
      const currentPaper=Object.keys(papers).find(key=>papers[key]===prefs.markWallpaper)||prefs.wallpaper;
      const wp=options(['plain','warm','cool',...Object.keys(papers),'custom'].map(k=>[k,t(k)]),currentPaper),picture=el('input');picture.type='file';picture.accept='image/png,image/jpeg,image/gif,image/webp,image/avif';
      const preview=el('div',roomName(room),'wf-chat-feed wf-chat-wallpaper-preview');
      preview.setAttribute('aria-hidden','true');
      function previewWallpaper(){
        const selected=wp.value;
        picture.hidden=selected!=='custom';
        preview.hidden=selected==='custom';
        preview.dataset.wallpaper=papers[selected]?'plain':selected;
        if(papers[selected])preview.dataset.markPaper=papers[selected];
        else delete preview.dataset.markPaper;
      }
      wp.onchange=previewWallpaper;previewWallpaper();
      const expire=options([['off',t('off')],['24h',t('day')],['7d',t('week')],['30d',t('month')]],prefs.disappearing);
      body.append(field(t('muted'),mute),field(t('archived'),archive),field(t('disappearing'),expire),field(t('wallpaper'),wp),preview,picture);
      const stage=options([['none',t('noStage')],...stages.map(key=>[key,t(key)])],prefs.followUp||'none');
      if(staff())body.prepend(field(t('followUpStage'),stage));
      const save=act(t('save'),async()=>{save.disabled=true;try{
        const data={roomId:id,muted:mute.checked,archived:archive.checked,disappearing:expire.value,wallpaper:papers[wp.value]?'plain':wp.value};
        if(papers[wp.value])data.markWallpaper=papers[wp.value];
        if(staff()&&stage.value!==(prefs.followUp||'none'))data.followUp=stage.value;
        if(wp.value==='custom'){data.assetId=picture.files?.[0]?(await uploadFile('wallpaper',picture.files[0],id)).id:prefs.wallpaperAsset;if(!data.assetId){picture.focus();return;}}
        await req('prefs',data);d.close();await refreshRooms();await loadFeed();}finally{save.disabled=false;}},'wf-collab-primary');body.append(save);
      if(canManageRoom())body.append(act(manageRoomLabel(),()=>{d.close();manageDialog();}));
      body.append(act(t('clear'),()=>checkConfirm(t('clearAsk'),async()=>{await req('clear',{roomId:id});checkpointText(id,'','synced',draftBases.get(id));drafts.delete(id);draftBases.delete(id);draftConflicts.delete(id);draftMentions.delete(id);draft.value='';written=false;reply=null;editing=null;attached=null;d.close();await loadFeed();await refreshRooms();drawComposer();}),'wf-collab-danger'));
    }
    const draftWrites=new Map(),draftFlights=new Map(),draftEpochs=new Map(),composers=new Map(),suspendedDrafts=new Map();
    const plainComposer=()=>!editing&&!reply&&!lostReply&&!attached&&!productionDraft;
    function beginContext(){
      if(plainComposer())contextOrigin={text:draft.value,chosen:new Map(draftMentions.get(room.id))};
    }
    function sameMentions(a=[],b=[]){
      return a.length===b.length&&a.every(p=>b.some(other=>other.id===p.id&&other.username===p.username));
    }
    function matchesComposer(value,text,targets){
      return !!value&&value.kind!=='sent'&&value.text===text&&sameMentions((value.mentions||[]).map(([id,username])=>({id,username})),targets);
    }
    // Serialize only device work. An unanswered cloud autosave must never block a checkpoint.
    function composerState(id){
      if(!api.localComposer||!edit())return null;
      let state=composers.get(id);
      if(!state){
        state={row:null,ready:false,conflict:false,pending:null,edits:0};
        state.tail=api.localComposer.get(id).then(row=>{state.row=row;state.ready=true;}).catch(()=>{});
        composers.set(id,state);
      }
      return state;
    }
    function inComposerOrder(state,work){
      const result=state.tail.then(work);
      state.tail=result.catch(()=>{});return result;
    }
    function observedDraft(id,text){
      const state=composers.get(id),row=state?.row;
      if(!state?.ready)return suspendedDrafts.get(id);
      return {stamp:row?.stamp??null,stored:matchesComposer(row?.value,text,mentionData(draftMentions.get(id),text).mentionTargets),conflict:state.conflict};
    }
    async function restoreComposer(id,current,entering=false){
      const retained=composers.has(id),state=composerState(id);if(!state)return;
      const active=()=>current===generation&&roomNow(id)&&plainComposer();
      await inComposerOrder(state,async()=>{
        if(!active())return;
        const prior=suspendedDrafts.get(id)||(entering&&retained&&written?observedDraft(id,draft.value):null);
        if(entering&&retained){
          // A sibling may have edited or sent while this mounted workspace displayed the room list.
          let row;
          try{row=await api.localComposer.get(id);}
          catch(error){
            if(!String(error?.code).startsWith('DEVICE_STORAGE'))throw error;
            if(active()){if(prior)suspendedDrafts.set(id,prior);state.ready=false;state.failed=true;}
            return;
          }
          if(!active())return;
          state.row=row;state.ready=true;
        }
        if(!state.ready)return;
        suspendedDrafts.delete(id);
        if(prior&&written){
          const matches=matchesComposer(state.row?.value,draft.value,mentionData(draftMentions.get(id),draft.value).mentionTargets);
          if(!prior.stored&&!matches){
            if(prior.conflict||prior.stamp!==(state.row?.stamp??null)){state.conflict=true;draftConflicts.add(id);drawComposer();}
            else checkpointInput(id,draft.value);
            return;
          }
          written=false;drafts.delete(id);state.failed=false;
          if(!state.row){draft.value='';draftMentions.delete(id);draftBases.delete(id);}
        }
        if(written||!state.row)return;
        const {kind,text,mentions:chosen,revision}=state.row.value;
        if(kind==='edit'||kind==='synced')trackDraft(id,text);
        draftBases.set(id,revision);draftMentions.set(id,new Map(chosen||[]));
        draft.value=kind==='sent'?'':text;written=kind==='edit';
        if(written)drafts.set(id,text);fitDraft();updateComposeAction();
      });
    }
    function checkpoint(id,value){
      const state=composerState(id);if(!state)return;
      if(state.pending)state.pending.superseded=true;
      const entry={superseded:false,observed:state.ready};state.pending=entry;
      inComposerOrder(state,async()=>{
        if(entry.superseded||state.conflict)return;
        if(state.pending===entry)state.pending=null;
        if(!state.ready){state.row=await api.localComposer.get(id);state.ready=true;}
        const stamp=root.crypto.randomUUID();
        if((entry.observed||!state.row)&&await api.localComposer.put(id,state.row?.stamp??null,stamp,value)){
          state.row={stamp,value};
          if(state.failed){state.failed=false;if(roomNow(id))drawComposer();}
        }
        else{
          state.row=await api.localComposer.get(id);state.conflict=true;draftConflicts.add(id);
          if(roomNow(id))drawComposer();
        }
      }).catch(()=>{
        if(!state.failed){state.failed=true;if(roomNow(id))drawComposer();}
      });
    }
    function checkpointText(id,text,kind,revision,chosen){
      if(kind==='edit'||kind==='synced')trackDraft(id,text);
      checkpoint(id,{kind,text,revision:revision??null,mentions:chosen||[]});
    }
    function checkpointServer(id,prefs){
      checkpointText(id,prefs.draft||'','synced',prefs.draftRevision,(prefs.draftMentions||[]).map(p=>[p.id,p.username]));
    }
    function checkpointInput(id,text,kind='edit'){
      const targets=mentionData(draftMentions.get(id),text).mentionTargets||[];
      checkpointText(id,text,kind,draftBases.get(id),targets.map(p=>[p.id,p.username]));
    }
    function captureComposer(id,text,targets){
      const state=composerState(id);if(!state)return null;
      // Freeze this edit's slot. Later input may supersede only other, still-unsubmitted edits.
      state.pending=null;
      const previous=inComposerOrder(state,async()=>{
        if(!state.ready){
          try{state.row=await api.localComposer.get(id);state.ready=true;}
          catch(error){
            // Before admission, an unavailable device store still permits the authenticated online path.
            if(String(error?.code).startsWith('DEVICE_STORAGE'))return undefined;
            throw error;
          }
        }
        // A stale editor can send its own text but cannot consume a competing checkpoint.
        const value=state.row?.value;
        const mismatched=value&&value.kind!=='sent'&&!matchesComposer(value,text,targets);
        return state.conflict||mismatched?root.crypto.randomUUID():state.row?.stamp??null;
      });
      return {state,previous,edits:state.edits};
    }
    const sentComposer=(stamp,revision)=>({stamp,value:{kind:'sent',revision:revision??null}});
    function submitComposer(intent,action,payload,mode,permitted){
      if(!intent)return req(action,payload,mode);
      const {state,previous}=intent;
      return inComposerOrder(state,async()=>{
        const expected=await previous;
        if(!permitted())throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
        const receipt=await req(action,payload,{...mode,composer:{previous:expected??null}});
        requireSendReceipt(payload.requestId,receipt);
        if(!state.conflict&&(state.row?.stamp??null)===expected)state.row=sentComposer(payload.requestId,payload.draftRevision);
        return receipt;
      });
    }
    function useServerDraft(id,prefs){
      if(!roomNow(id))return;
      const wasConflicted=draftConflicts.delete(id);
      drafts.delete(id);written=false;
      draftBases.set(id,prefs.draftRevision??null);
      draftMentions.set(id,new Map((prefs.draftMentions||[]).map(p=>[p.id,p.username])));
      const text=prefs.draft||'';trackDraft(id,text);
      if(draft.value!==text){draft.value=text;mentions.replaceChildren();fitDraft();}
      if(wasConflicted)drawComposer();
    }
    function saveDraft(id,text){
      if(!edit()||!alive||draftConflicts.has(id)||(room?.id===id&&!plainComposer())||heldCaptions.has(id))return Promise.resolve();
      drafts.set(id,text);
      const picked=mentionData(draftMentions.get(id),text),epoch=draftEpochs.get(id),state=composers.get(id),editVersion=state?.edits;
      const pending=(draftWrites.get(id)||Promise.resolve()).catch(()=>{}).then(async()=>{
        await composers.get(id)?.tail;
        if(!alive||identity()!==mountedIdentity||draftEpochs.get(id)!==epoch||draftConflicts.has(id)||!draftBases.has(id)||(room?.id===id&&!plainComposer())||heldCaptions.has(id))return;
        const flight={draftRevision:draftBases.get(id),draftWriteId:root.crypto.randomUUID()};draftFlights.set(id,flight);
        let saved;
        try{saved=await req('draft',{roomId:id,text,...flight,...picked});}
        finally{if(draftFlights.get(id)===flight)draftFlights.delete(id);}
        if(!alive||identity()!==mountedIdentity)return;
        if(draftEpochs.get(id)!==epoch){
          if(saved.saved===true&&!H.after(draftBases.get(id),saved.draftRevision))draftBases.set(id,saved.draftRevision);
          return;
        }
        if(saved.saved===true){
          if(H.after(draftBases.get(id),saved.draftRevision))return;
          draftBases.set(id,saved.draftRevision);
          const latest=drafts.get(id);
          if(latest===text&&state?.edits===editVersion&&sameMentions(picked.mentionTargets,mentionData(draftMentions.get(id),latest).mentionTargets)){
            drafts.delete(id);if(roomNow(id)&&plainComposer()&&draft.value===text)written=false;
            checkpointInput(id,text,'synced');
          }else if(latest!==undefined){
            // This device advanced the server revision; a subsequent edit still needs its own save.
            checkpointInput(id,latest);
          }
        }else if(saved.saved===false){
          draftConflicts.add(id);
          if(roomNow(id)){drawComposer();await loadFeed();if(roomNow(id))drawComposer();}
        }
      });
      draftWrites.set(id,pending);pending.catch(()=>{}).finally(()=>{if(draftWrites.get(id)===pending)draftWrites.delete(id);});return pending;
    }
    function drawDraftConflict(){
      const id=room?.id;if(!id||!draftConflicts.has(id)||!plainComposer())return;
      const label=el('span',t('draftConflict'));draftInfo.append(label);
      const state=composers.get(id);
      const hasNewRevision=()=>state?.conflict||feed&&!feed._sync?.stale&&feed._sync?.source!=='device'&&
        (!draftBases.has(id)||H.after(feed.prefs.draftRevision,draftBases.get(id)));
      if(!hasNewRevision())return;
      const confirmed=()=>roomNow(id)&&edit()&&draftConflicts.has(id)&&!editing&&!sending&&hasNewRevision();
      draftInfo.append(act(t('useDraft'),async()=>{
        if(!confirmed())return;
        if(state?.conflict){
          const row=await api.localComposer.get(id);if(!confirmed())return;
          state.row=row;state.conflict=false;draftConflicts.delete(id);drafts.delete(id);written=false;
          if(row)await restoreComposer(id,generation);else useServerDraft(id,feed.prefs);
          drawComposer();return;
        }
        useServerDraft(id,feed.prefs);checkpointServer(id,feed.prefs);
      }),act(t('keepDraft'),async()=>{
        if(!confirmed())return;
        // Keep compares against the checkpoint that raised this conflict, even if another tab has written again.
        if(state?.conflict)state.conflict=false;
        else draftBases.set(id,feed.prefs.draftRevision??null);
        draftConflicts.delete(id);checkpointInput(id,draft.value);drawComposer();await saveDraft(id,draft.value);
      }));
    }
    function pollOnline(){return root.navigator.onLine!==false&&api.getSession?.()?.offlineVerified!==true;}
    function pendingStatus(){
      updateConnection();
      const queued=[...durable.values()].filter(item=>item.roomId===room?.id&&(!item.state||item.state==='queued'));
      if(!queued.length)return;
      const poll=queued.findLast(item=>item.action==='chat.poll'&&item.text);
      status.textContent=[t('queued')+' ('+queued.length+')',poll?.text].filter(Boolean).join(' · ');
    }
    async function openPhotoCamera(){
      if(!room||!edit()||productionDraft||sending)return;
      const id=room.id,scope=generation;
      const {d,body}=dialog(t('camera'));
      const preview=el('video',null,'wf-chat-camera-preview');
      preview.autoplay=true;preview.muted=true;preview.playsInline=true;
      preview.setAttribute('aria-label',t('cameraPreview'));
      const capture=act(t('camera'),takePhoto),cancel=act(t('close'),()=>d.close());
      const message=el('p');message.setAttribute('role','status');
      capture.disabled=true;body.append(preview,message,capture,cancel);
      let stream;
      const active=()=>d.open&&d.isConnected&&roomNow(id)&&generation===scope&&edit()&&!root.document.hidden;
      const stop=()=>{
        stream?.getTracks().forEach(track=>track.stop());
        preview.srcObject=null;
      };
      const close=()=>{stop();if(d.open)d.close();};
      const visibility=()=>{if(root.document.hidden)close();};
      d.addEventListener('close',()=>{
        stop();ui.signal?.removeEventListener('abort',close);
        root.document.removeEventListener('visibilitychange',visibility);
      },{once:true});
      ui.signal?.addEventListener('abort',close,{once:true});
      root.document.addEventListener('visibilitychange',visibility);
      preview.addEventListener('loadeddata',()=>{capture.disabled=!active()||!preview.videoWidth;});
      function takePhoto(){
        if(!active()||!preview.videoWidth||!preview.videoHeight)return;
        capture.disabled=true;
        const canvas=el('canvas'),scale=Math.min(1,1600/Math.max(preview.videoWidth,preview.videoHeight));
        canvas.width=Math.max(1,Math.round(preview.videoWidth*scale));
        canvas.height=Math.max(1,Math.round(preview.videoHeight*scale));
        const context=canvas.getContext('2d');
        if(!context){message.textContent=t('captureFailed');return;}
        context.drawImage(preview,0,0,canvas.width,canvas.height);
        canvas.toBlob(photo=>{
          if(!active())return;
          if(!photo){message.textContent=t('captureFailed');capture.disabled=false;return;}
          attach(new File([photo],'photo.jpg',{type:'image/jpeg'}));
          d.close();
        },'image/jpeg',.9);
      }
      try{
        stream=await root.navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'}}});
        if(active())preview.srcObject=stream;else stop();
      }catch{if(active())message.textContent=t('captureFailed');}
    }
    function attach(file,recordedDuration=0){
      if(productionDraft||!file)return;if(!file.size||file.size>C.maxBytes){ui.notice(Error('MEDIA_TOO_LARGE'));return;}
      beginContext();attached={file,recordedDuration,requestId:root.crypto.randomUUID(),serverId:null};editing=null;drawComposer();
    }
    async function chooseNativeFile(){
      if(productionDraft||!room||!edit()||!api.can('files.view')||!api.can('files.export'))return;
      const id=room.id,{d,body}=dialog(t('nativeFiles')),search=input('',160),list=el('div',null,'wf-chat-library'),more=act(t('moreFiles'),()=>load(true));
      let offset=0,sequence=0,timer;search.type='search';search.setAttribute('aria-label',t('search'));search.placeholder=t('search');
      body.append(search,list,more);more.hidden=true;
      async function load(append=false){
        const current=++sequence;if(!append){offset=0;list.replaceChildren();}more.hidden=true;
        const result=await api.request('files.list',{query:search.value,offset,sort:'name',archived:false});
        if(current!==sequence||!roomNow(id)||!d.open)return;
        const files=result.files||[];
        if(!files.length&&!offset)list.append(el('p',t('noFiles')));
        for(const f of files)list.append(act(f.name+' · '+C.humanBytes(f.bytes,language),()=>{
          if(productionDraft||!roomNow(id)||!edit()||!api.can('files.export'))return;
          beginContext();attached={nativeId:f.id,file:{name:f.name,size:f.bytes,type:f.mime},requestId:root.crypto.randomUUID()};editing=null;d.close();drawComposer();
        }));
        offset+=files.length;more.hidden=!files.length||offset>=result.count;
      }
      search.oninput=()=>{sequence++;clearTimeout(timer);timer=setTimeout(()=>run(()=>load())(),180);};
      d.addEventListener('close',()=>{clearTimeout(timer);sequence++;},{once:true});await load();
    }
    function mentionData(picked,text){
      const handles=new Set(Array.from(text.toLowerCase().matchAll(/(?:^|[^\p{L}\p{N}@_.-])@([\p{L}\p{N}@_.-]+)/gu),hit=>hit[1]));
      if(!picked?.size)return {};
      const targets=[...picked].filter(([,handle])=>handles.has(handle.toLowerCase())).map(([id,username])=>({id,username}));
      return targets.length?{mentionIds:targets.map(p=>p.id),mentionTargets:targets}:{};
    }
    function insertMention(person,start,end){
      if(!room||!edit()||sending)return;
      const before=draft.value.slice(0,start),insert=(before&&!/\s$/u.test(before)?' ':'')+'@'+person.username+' ';
      if(draft.value.length-end+start+insert.length>draft.maxLength){status.textContent=t('quickTooLong');return;}
      const picked=editing?editingMentions:(!plainComposer()&&contextOrigin?contextOrigin.chosen:draftMentions.get(room.id)||new Map());
      picked.set(person.id,person.username);if(plainComposer())draftMentions.set(room.id,picked);
      draft.setRangeText(insert,start,end,'end');draft.dispatchEvent(new Event('input'));draft.focus();
    }
    async function chooseMention(){
      if(!room||room.kind==='direct'||!edit()||sending)return;
      const id=room.id,from=draft.selectionStart,to=draft.selectionEnd,{d,body}=dialog(t('mentionMember'));
      const result=await req('members',{roomId:id});if(!d.open||!roomNow(id))return;
      members=result.members||[];
      const available=members.filter(p=>p.id!==me.id&&p.state==='active'&&p.eligible!==false&&p.username);
      const search=input('',100),list=el('div',null,'wf-chat-library');search.type='search';search.placeholder=t('searchPeople');search.setAttribute('aria-label',search.placeholder);body.append(search,list);
      const draw=()=>{const term=search.value.trim().toLocaleLowerCase(language);list.replaceChildren();
        for(const p of available.filter(p=>(p.name+' @'+p.username).toLocaleLowerCase(language).includes(term)))list.append(act(p.name+' · @'+p.username,()=>{
          if(!d.open||!roomNow(id)||!edit())return;d.close();insertMention(p,from,to);
        }));
        if(!list.children.length)list.append(el('p',t('noCallMatch')));
      };
      search.oninput=draw;draw();search.focus();
    }
    // Only look at the message explicitly chosen for Reply, never the rest of the thread.
    const ideas=el('div',null,'wow-draft-ideas');
    if(wow){ideas.setAttribute('role','group');composer.insertBefore(ideas,mentions);}
    function showIdeas(){
      if(!wow)return;
      ideas.replaceChildren();
      const ref=reply,target=currentMessage(ref);
      if(!target||target.authorId===me?.id||!target.text||target.production||target.poll||target.expiresAt||
          editing||attached||sending||recording||requestingCapture||productionDraft||draft.value||draft.hidden||draft.disabled||
          !edit()||!canUseWorkCenter())return;
      // Use the same SI symbols in the chip and editable draft to keep axis order in RTL text.
      const measure=root.WOWChatMeasures?.convert(target.text,language==='ar'?'en':language);
      const replies=root.WFChatWorkCenter.replyIdeas?.(target.text,language)||[];
      ideas.setAttribute('aria-label',t('smartReplies'));
      for(const value of [measure,...replies].filter(Boolean).slice(0,2)){
        const idea=act(value,()=>{
          if(!idea.isConnected||reply!==ref||sourceChanged(target,currentMessage(ref))||draft.value||!edit()||!canUseWorkCenter()||
              draft.disabled||draft.hidden||sending||recording||attached||productionDraft||requestingCapture||editing)return;
          draft.value=value;draft.dispatchEvent(new Event('input'));draft.focus({preventScroll:true});
        });
        idea.type='button';
        if(value===measure){
          idea.dir='ltr';idea.textContent=value.split(' = ').at(-1);
          idea.setAttribute('aria-label',value);idea.title=value;
        }
        else idea.prepend(glyph('quick'));
        ideas.append(idea);
      }
    }
    function quickReplies(){
      if(!room||!edit()||!staff()||editing||sending)return;
      const id=room.id,{d,body}=dialog(t('quickReplies')),list=el('div',null,'wf-chat-replies');
      const from=draft.selectionStart,to=draft.selectionEnd;body.append(list);
      for(const key of stages){
        const value=t(key+'Reply'),choice=act('',()=>{
          if(!roomNow(id)||!edit()||!staff()||sending)return;
          const before=draft.value.slice(0,from),after=draft.value.slice(to);
          const insert=(before&&!/\s$/u.test(before)?' ':'')+value+(after&&!/^\s/u.test(after)?' ':'');
          if(before.length+insert.length+after.length>draft.maxLength){status.textContent=t('quickTooLong');d.close();draft.focus();return;}
          draft.setRangeText(insert,from,to,'end');d.close();draft.dispatchEvent(new Event('input'));draft.focus();
        });
        choice.append(el('strong',t(key+'Title')),el('span',value));list.append(choice);
      }
    }
    function drawComposer(){
      sheetObserver?.disconnect();sheetObserver=null;fitSheet=()=>{};updateComposeAction=()=>{};composer.style.removeProperty('--chat-sheet-height');
      reconcileTargets();
      if(recording)composer.dataset.recording=recording.kind;else delete composer.dataset.recording;
      composer.toggleAttribute('data-capture-pending',requestingCapture);
      composer.inert=restoringComposer===generation;
      ideas.replaceChildren();composer.hidden=!room||!edit();if(composer.hidden){draftInfo.replaceChildren();mentions.replaceChildren();return;}draft.placeholder=t('messageField');draft.setAttribute('aria-label',t('write'));draft.disabled=sending||composer.inert;
      const heldMic=micGesture?.held();
      draft.hidden=!!(recording||heldMic);
      const localAudio=attached&&!attached.nativeId&&attached.file.type.startsWith('audio/');
      if(!localAudio)voiceNotes?.clearDraft?.();
      draftInfo.replaceChildren();if(editing||reply||attached||productionDraft){
        if(productionDraft)draftInfo.append(el('span',productionDraft.blocked?t(productionDraft.settled?'sentOrderDraft':'blockedOrder'):productionDraft.label));
        const target=currentMessage(editing||reply);
        if(target)draftInfo.append(el('span',t(editing?'edit':'reply')+' · '+quote(target).slice(0,130)));
        if(sending&&reply&&(before||query||filter))draftInfo.append(el('small',t('sendingNote')));
        if(attached){if(!localAudio||!voiceNotes?.draftPlayer)draftInfo.append(el('span',attached.file.name+' · '+C.humanBytes(attached.file.size,language)));
          const kind=attached.file.type.split('/')[0],tag={audio:'audio',video:'video',image:'img'}[kind];
          if(tag==='img'&&!attached.nativeId){
            const selection=attached,picture=el('img',null,'wf-chat-draft-image');picture.alt=selection.file.name;draftInfo.append(picture);
            if(selection.previewData)picture.src=selection.previewData;
            else {const reader=new FileReader();reader.onload=()=>{if(attached===selection&&picture.isConnected){selection.previewData=reader.result;picture.src=reader.result;}};reader.readAsDataURL(selection.file);}
          }
          const player=localAudio?voiceNotes?.draftPlayer?.(attached.file,attached.recordedDuration):null;
          if(player)draftInfo.append(player);else if(tag&&!attached.nativeId)draftInfo.append(act(t('preview'),()=>{const {d,body}=dialog(attached.file.name),media=el(tag,null,'wf-chat-media'),url=URL.createObjectURL(attached.file);
            if(tag==='img')media.alt=attached.file.name;else media.controls=true;media.src=url;body.append(media);
            d.addEventListener('close',()=>{media.removeAttribute('src');if(typeof media.load==='function')media.load();URL.revokeObjectURL(url);},{once:true});}));}
        draftInfo.append(act(t(productionDraft?(productionDraft.settled?'releaseCaption':'removeOrder'):'cancel'),clearComposeAction));
      }
      if(lostReply)draftInfo.append(el('span',t('sourceUnavailable')),act(t('releaseCaption'),()=>{
        lostReply=false;
        if(plainComposer()){if(contextOrigin)draftMentions.set(room.id,contextOrigin.chosen);written=true;drafts.set(room.id,draft.value);checkpointInput(room.id,draft.value);saveDraft(room.id,draft.value);}
        drawComposer();draft.focus();
      }));
      showIdeas();drawDraftConflict();
      if(plainComposer()&&composers.get(room.id)?.failed)draftInfo.append(el('span',t('deviceDraftFailed')));
      if(recording?.kind==='video'){
        const preview=el('video',null,'wf-chat-camera-preview');preview.muted=true;preview.autoplay=true;preview.playsInline=true;preview.setAttribute('aria-label',t('cameraPreview'));preview.srcObject=recording.stream;draftInfo.append(preview);
      }
      leadingTools.replaceChildren();emojiTools.replaceChildren();trailingTools.replaceChildren();
      const attachmentMenu=moreTools('attach',t('attach'),'wf-chat-attachments');
      const sheetHeading=el('div',null,'wf-chat-sheet-heading'),dismissSheet=()=>{attachmentMenu.group.open=false;attachmentMenu.summary.focus();};
      sheetHeading.append(el('strong',t('attach')),iconButton('close',t('close'),dismissSheet,'wf-chat-sheet-close'));attachmentMenu.menu.append(sheetHeading);
      const backdrop=act('',dismissSheet,'wf-chat-sheet-dismiss');backdrop.setAttribute('aria-label',t('close'));backdrop.tabIndex=-1;attachmentMenu.group.insertBefore(backdrop,attachmentMenu.menu);
      fitSheet=()=>{
        if(!attachmentMenu.group.open||!attachmentMenu.menu.isConnected)return;
        const height=Math.ceil(attachmentMenu.menu.getBoundingClientRect().height);
        if(height>0&&composer.style.getPropertyValue('--chat-sheet-height')!==height+'px')composer.style.setProperty('--chat-sheet-height',height+'px');
      };
      attachmentMenu.group.addEventListener('toggle',()=>{
        if(!attachmentMenu.group.isConnected)return;
        if(attachmentMenu.group.open)fitSheet();else composer.style.removeProperty('--chat-sheet-height');
      });
      if(root.ResizeObserver){sheetObserver=new root.ResizeObserver(fitSheet);sheetObserver.observe(attachmentMenu.menu);}
      function attachTile(button,key){
        const symbol=el('span',null,'wf-chat-attachment-icon');symbol.append(glyph(key));button.dataset.attachment=key;
        symbol.setAttribute('aria-hidden','true');button.prepend(symbol);
        attachmentMenu.menu.append(button);
      }
      function chooseDeviceFile(accept=''){
        if(productionDraft||sending)return;picker.accept=accept;
        picker.click();
      }
      if(!recording&&!requestingCapture){
        leadingTools.append(attachmentMenu.group);
        if(!productionDraft){
          const camera=iconButton('camera',t('camera'),openPhotoCamera,'wf-chat-camera-trigger');camera.disabled=sending;leadingTools.append(camera);
          attachTile(act(t('document'),()=>chooseDeviceFile()),'document');
          attachTile(act(t('gallery'),()=>chooseDeviceFile('image/*,video/*')),'gallery');
          attachTile(act(t('camera'),openPhotoCamera),'camera');
        }
        if(staff()&&!editing&&!sending)attachTile(act(t('quickReplies'),quickReplies),'quick');
        if(draftTools&&!sending)attachTile(act(draftTools.label(),draftTools.open),'document');
        if(room.kind!=='direct'&&!sending)attachTile(act(t('mentionMember'),chooseMention),'profile');
        if(root.WFChatPolls&&!editing&&!sending&&!productionDraft)attachTile(act(root.WFChatPolls.label(language),()=>{
          const id=room?.id;if(!id||!roomNow(id)||!edit())return;
          root.WFChatPolls.compose({lang:language,roomId:id,dialog,isCurrent:()=>roomNow(id)&&edit(),
            request:payload=>req('send',payload),onSent:async(receipt,requestId,text)=>{
              if(receipt.queued){durable.set(requestId,{roomId:id,action:'chat.poll',text});pendingStatus();return;}
              await refreshRooms();if(roomNow(id))await loadFeed();
            }});
        }),'poll');
        if(production&&!editing&&!sending){const choice=production.choice(room);if(choice)attachTile(choice,'order');}
        if(chatLocation&&!editing&&!sending&&!productionDraft){const choice=chatLocation.choice(room);if(choice)attachTile(choice,'location');}
        if(!productionDraft&&api.can('files.view')&&api.can('files.export'))attachTile(act(t('nativeFiles'),chooseNativeFile),'folder');
        const emoji=moreTools('emoji',t('emoji'),'wf-chat-emoji-picker');emoji.summary.classList.add('wf-chat-emoji');emoji.menu.classList.add('wf-chat-emoji-menu');
        if(sending){emoji.summary.setAttribute('aria-disabled','true');emoji.summary.onclick=event=>event.preventDefault();}
        const insertEmoji=value=>{
          if(sending||!room||!edit())return false;
          const start=draft.selectionStart,end=draft.selectionEnd;
          if(draft.value.length-end+start+value.length>draft.maxLength){status.textContent=t('quickTooLong');return false;}
          draft.setRangeText(value,start,end,'end');emoji.group.open=false;
          draft.dispatchEvent(new Event('input'));draft.focus();return true;
        };
        if(root.WFChatEmojiPicker){
          const packRoom=room.id,epoch=generation;
          const trigger=stickers&&plainComposer()?stickers.shortcut(draft.ownerDocument,language):null;
          if(trigger){trigger.disabled=sending;emojiTools.append(trigger);}
          const canSendSticker=()=>alive&&roomNow(packRoom)&&epoch===generation&&edit()&&identity()===mountedIdentity&&
            !sending&&!recording&&!requestingCapture&&restoringComposer!==generation&&plainComposer();
          root.WFChatEmojiPicker.attach({...emoji,owner:draft,fallback:H.reactions,locale:language,insert:insertEmoji,
            stickers:trigger?{trigger,
              emojiLabel:t('emoji'),closeLabel:t('close'),closeIcon:glyph('close'),arrow:glyph('packArrow'),fitPicker,
              context:()=>draft.value.trim()||feed?.messages?.findLast(m=>!m.deleted&&!m.event&&!m.production&&!m.expiresAt&&m.authorId!==me.id)?.text,
              send:text=>{
                if(!canSendSticker()||!stickers.find(text))return false;
                sendText(packRoom,text,true);return true;
              }
            }:null});
        }else for(const value of H.reactions){
          const choice=act(value,()=>insertEmoji(value));choice.dataset.emoji=value;emoji.menu.append(choice);
        }
        emojiTools.append(emoji.group);
      }
      if(heldMic){
        const info=el('div',null,'wf-chat-held-info');
        if(recording){
          const line=el('div',null,'wf-chat-held-line'),direction=el('span',null,'wf-chat-slide-hint');
          direction.dataset.inward=micGesture.inward()===1?'right':'left';direction.textContent=t('slideCancel');
          line.append(el('span',t('recording')+' 0:00','wf-chat-record-time'),direction);
          info.append(line,el('small',t('holdHint')));
        }else info.append(el('span',t('micPending')));
        heldMic.classList.add('wf-chat-held-mic');trailingTools.append(info,heldMic);
      }else if(recording?.kind==='audio'&&voiceNotes){
        const rec=recording,finish=(keep,send=false)=>{if(recording===rec){stopRecord(keep,send);drawComposer();}};
        const controls=voiceNotes.recordControls({
          elapsed:()=>Math.max(0,(rec.pauseStarted||Date.now())-rec.started-rec.pausedDuration),
          paused:()=>rec.device.state==='paused',canPause:typeof rec.device.pause==='function'&&typeof rec.device.resume==='function',
          togglePause:()=>{
            if(recording!==rec)return;
            if(rec.device.state==='recording'){rec.device.pause();rec.pauseStarted=Date.now();}
            else if(rec.device.state==='paused'){rec.device.resume();rec.pausedDuration+=Date.now()-rec.pauseStarted;rec.pauseStarted=0;}
          },review:()=>finish(true),send:()=>finish(true,true),cancel:()=>finish(false)
        });
        const review=controls.querySelector('.wf-voice-review');
        if(review){review.classList.add('wf-chat-record-active');review.dataset.wfHaptic='record-stop';review.querySelector('svg')?.replaceWith(glyph('voice'));}
        for(const button of [controls.querySelector('.wf-voice-send'),controls.querySelector('.wf-voice-record-icon')])if(button)button.dataset.wfHaptic='record-stop';
        trailingTools.append(controls);
      }else if(recording){const time=el('span',t('recording'),'wf-chat-record-time');trailingTools.append(time,iconButton('send',t(recording.kind==='audio'?'sendVoice':'send'),()=>{stopRecord(true,true);drawComposer();},'wf-collab-primary'));if(recording.kind==='video')trailingTools.append(act(t('stop'),()=>{stopRecord(true);drawComposer();}));trailingTools.append(act(t('cancel'),()=>{stopRecord();drawComposer();}));}
      else if(root.navigator.mediaDevices?.getUserMedia&&root.MediaRecorder&&!attached&&!productionDraft&&!editing&&!sending){
        const video=act(t('videoNote'),()=>startRecord('video'));video.dataset.wfHaptic='record-start';video.disabled=requestingCapture;attachTile(video,'video');
      }
      if(!recording&&!heldMic){
        const primary=composerPrimary;primary.classList.remove('wf-chat-held-mic');
        updateComposeAction=()=>{
          const hasContent=!!(draft.value.trim()||attached||productionDraft||editing),voice=!hasContent;
          const available=!!(root.navigator.mediaDevices?.getUserMedia&&root.MediaRecorder);
          const action=voice?'voice':'send',label=t(voice?(available?'voice':'voiceFailed'):editing?'save':'send');
          if(primary.dataset.action!==action){primary.dataset.action=action;primary.replaceChildren(glyph(action));}
          primary.classList.toggle('wf-chat-voice-trigger',voice);primary.classList.toggle('wf-collab-primary',!voice);
          primary.title=label;primary.setAttribute('aria-label',label);primary.disabled=lostReply||sending||restoringComposer===generation||requestingCapture||(voice&&!available);
          if(voice){primary.dataset.wfHaptic='record-start';primary.setAttribute('aria-description',t('micHint'));}else{delete primary.dataset.wfHaptic;primary.removeAttribute('aria-description');}
        };
        trailingTools.append(primary);updateComposeAction();
      }
      if(durable.size&&api.syncNow)draftInfo.append(iconButton('retry',t('retry'),async()=>{await api.syncNow();await loadFeed();}));
      fitDraft();
    }
    async function startRecord(kind='audio'){
      if(requestingCapture||recording||attached||productionDraft||editing||sending||!room||!edit())return;
      const id=room.id,scope=generation,capture=++recordRequest,isVideo=kind==='video';
      const focusReview=!isVideo&&!micGesture?.held()&&root.document.activeElement?.matches?.('.wf-chat-voice-trigger');
      let stream;requestingCapture=true;voiceNotes?.stopPlayback?.();status.textContent='';drawComposer();
      try{
        stream=await root.navigator.mediaDevices.getUserMedia({audio:true,video:isVideo?{
          facingMode:{ideal:'user'},width:{ideal:640,max:960},height:{ideal:360,max:540},frameRate:{ideal:15,max:24}
        }:false});
        if(!roomNow(id)||!edit()||scope!==generation||capture!==recordRequest||attached||productionDraft||editing||root.document.hidden)return;
        const mime=H.recorderType(root.MediaRecorder,kind),device=new root.MediaRecorder(stream,{
          ...(mime?{mimeType:mime}:{}),audioBitsPerSecond:64000,...(isVideo?{videoBitsPerSecond:650000}:{})
        });
        const rec={device,stream,kind,started:Date.now(),pausedDuration:0,pauseStarted:0,accept:false,parts:[],bytes:0};recording=rec;
        device.ondataavailable=e=>{
          if(!e.data?.size||rec.oversize)return;rec.bytes+=e.data.size;
          if(rec.bytes<=C.maxBytes){rec.parts.push(e.data);return;}
          rec.oversize=true;rec.parts=[];rec.accept=false;
          if(recording===rec)stopRecord();
          if(roomNow(id)&&scope===generation){drawComposer();ui.notice(Error('MEDIA_TOO_LARGE'));}
        };
        device.onstop=()=>{
          for(const track of stream.getTracks())track.stop();
          if(recording===rec){clearInterval(rec.clock);clearTimeout(rec.timeout);recording=null;drawComposer();}
          if(!rec.accept||rec.finishToken!==recordRequest||rec.oversize||!roomNow(id)||scope!==generation||attached||!edit()||root.document.hidden)return;
          if(!rec.parts.length){status.textContent=t('captureFailed');return;}
          const type=(device.mimeType||mime||rec.parts[0].type).split(';')[0];
          if(!type.startsWith(kind+'/')){status.textContent=t('captureFailed');return;}
          const extension=type.includes('mp4')?(isVideo?'mp4':'m4a'):type.includes('ogg')?'ogg':'webm';
          const file=new File(rec.parts,(isVideo?'video':'voice')+'-'+Date.now()+'.'+extension,{type});
          attach(file,rec.duration);
          // The time limit keeps a draft. An explicit Send tap transmits the recording.
          if(rec.sendAfterStop&&roomNow(id)&&attached?.file===file)send().catch(actionStatus);
        };
        device.onerror=()=>{if(recording===rec){stopRecord();drawComposer();status.textContent=t('captureFailed');}};
        device.start(500);requestingCapture=false;drawComposer();
        rec.clock=setInterval(()=>{const d=sendTools.querySelector('.wf-chat-record-time');if(!d)return;const n=Math.floor((Date.now()-rec.started)/1000);d.textContent=t('recording')+' '+Math.floor(n/60)+':'+String(n%60).padStart(2,'0');},500);
        rec.timeout=setTimeout(()=>{if(recording===rec){stopRecord(true);drawComposer();}},isVideo?60000:180000);
      }catch{
        if(capture===recordRequest)micGesture?.clear();
        if(recording&&recording.stream===stream)stopRecord();
        if(capture===recordRequest&&roomNow(id)&&scope===generation)status.textContent=t('captureFailed');
      }finally{
        if(stream&&recording?.stream!==stream)for(const track of stream.getTracks())track.stop();
        if(capture===recordRequest){
          requestingCapture=false;if(!recording)micGesture?.clear();
          if(alive){drawComposer();if(focusReview&&recording&&root.document.activeElement===root.document.body)trailingTools.querySelector('.wf-voice-review')?.focus();}
        }
      }
    }
    const textCommands=new Map();
    const uncertainText=()=>[...durable.values()].some(item=>item.state==='failed'&&item.retry);
    function leaveHistory(){
      clearTimeout(searchTimer);before=null;query='';filter='';stack=[];feed=null;lastFeed='';
      drawRoomHead();redrawTimeline(true);drawPaging();
    }
    function stageOutgoing(key,item,keepSource=false){
      // An unsynchronized device clock must not place a new local send before an event already visible.
      const latest=Math.max(Date.now(),...(feed?.messages||[]).map(m=>Date.parse(m.createdAt)||0),...(callUI?.timelineRows?.(item.roomId)||[]).map(c=>Date.parse(c.endedAt||c.createdAt)||0),
        ...[...durable.values()].filter(row=>row.roomId===item.roomId).map(row=>Date.parse(row.createdAt)||0));
      const replacing=durable.has(key),fromHistory=!!(before||query||filter);
      item.createdAt=new Date(latest).toISOString();item.state='sending';durable.set(key,item);
      // The historical page is the authority for a reply target until the transport accepts it.
      if(fromHistory&&keepSource)return;
      if(!keepSource)feedSeq++;
      if(fromHistory){leaveHistory();loadFeed(false,null,true).catch(actionStatus);}
      else if(replacing)redrawTimeline(true);
      else{
        if(!feedBox.querySelector('[data-timeline-key]'))feedBox.replaceChildren();
        const lastDay=feedBox.querySelector('.wf-chat-day:last-of-type'),posted=new Date(latest);
        if(!lastDay||new Date(lastDay.dateTime).toDateString()!==posted.toDateString())appendDay(posted);
        appendOutgoing(key,item);feedBox.scrollTop=feedBox.scrollHeight;
      }
      drawPaging();
    }
    function requireSendReceipt(key,receipt){
      const accepted=receipt?.queued?receipt.queued===true&&receipt.requestId===key&&H.validRoom(receipt.queueId):
        typeof receipt?.id==='string'&&/^[1-9]\d{0,18}$/.test(receipt.id)&&BigInt(receipt.id)<=9223372036854775807n;
      if(!accepted)throw Object.assign(Error('INVALID_RESPONSE'),{code:'INVALID_RESPONSE'});
    }
    function receiveOutgoing(key,receipt){
      const item=durable.get(key);if(!item)return;
      if(receipt?.queued&&item.state==='sent')return;
      item.state=receipt?.queued?'queued':'sent';item.serverId=receipt?.id||item.serverId;
      if(roomNow(item.roomId)){
        const row=Array.from(feedBox.querySelectorAll('[data-pending]')).find(r=>r.dataset.pending===key);
        if(row)row.querySelector('small').textContent=pendingLabel(item);
      }
    }
    function sendText(id,text,standaloneSticker=false){
      // A sticker is its own outbox command. Never claim or acknowledge the text draft.
      const original=standaloneSticker?null:draft.value;
      if(!standaloneSticker)for(const pending of durable.values())if(pending.roomId===id&&pending.original===original&&pending.retry&&(pending.running||pending.state==='failed'))return pending.retry();
      const key=root.crypto.randomUUID(),flight=!standaloneSticker&&draftFlights.get(id),draftRevision=standaloneSticker?null:draftBases.get(id)??null;
      const payload={roomId:id,text,requestId:key,replyId:null,draftRevision,...(flight&&flight.draftRevision===draftRevision?{draftWriteId:flight.draftWriteId}:{}),
        ...(standaloneSticker||room.kind==='direct'?{}:mentionData(draftMentions.get(id),text))};
      const intent=standaloneSticker?null:captureComposer(id,original,payload.mentionTargets),item={roomId:id,action:'chat.send',text,original};
      if(!standaloneSticker){clearTimeout(draftTimer);draftEpochs.set(id,(draftEpochs.get(id)||0)+1);}
      stageOutgoing(key,item);
      const submit=()=>{
        if(!alive||identity()!==mountedIdentity||!edit()||!rooms.some(r=>r.id===id)||durable.get(key)!==item||item.running)return;
        const retrying=item.state==='failed';item.state='sending';item.running=true;if(retrying&&roomNow(id))redrawTimeline();
        const run=async()=>{
          if(!alive||identity()!==mountedIdentity||!edit()||!rooms.some(r=>r.id===id))throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
          const result=await submitComposer(intent,'send',payload,{localTextReceipt:true},()=>alive&&identity()===mountedIdentity&&edit()&&rooms.some(r=>r.id===id));
          if(!alive||identity()!==mountedIdentity)return;
          requireSendReceipt(key,result);
          // A cleared field acknowledges only a committed encrypted outbox entry or a server receipt.
          // Keep any newer input, including an edit made while this device was writing.
          const sameEdit=!standaloneSticker&&(!intent||intent.edits===intent.state.edits);
          if(sameEdit&&drafts.get(id)===original){draftRooms.delete(id);drafts.delete(id);}
          if(sameEdit&&roomNow(id)&&plainComposer()&&draft.value===original){
            draftRooms.delete(id);draft.value='';written=false;draftMentions.delete(id);draftConflicts.delete(id);mentions.replaceChildren();drawComposer();
          }
          receiveOutgoing(key,result);
          if(!result?.queued&&roomNow(id))loadFeed(false,null,true).catch(actionStatus);
          if(!result?.queued)refreshRooms().catch(actionStatus);
        };
        const job=(textCommands.get(id)||Promise.resolve()).then(run).catch(error=>{
          if(durable.get(key)!==item||!alive)return;
          if(identity()!==mountedIdentity||['AUTH_REQUIRED','SESSION_REVOKED','ACCESS_DENIED','PERMISSION_DENIED'].includes(error?.code))durable.delete(key);
          else item.state='failed';
          if(roomNow(id)){redrawTimeline();actionStatus(error);}
        }).finally(()=>{item.running=false;if(textCommands.get(id)===job)textCommands.delete(id);});
        textCommands.set(id,job);return job;
      };
      item.retry=submit;return submit();
    }
    async function send(){
      if(sending||restoringComposer===generation||!room||!edit()||recording||requestingCapture)return;const id=room.id,started=generation,editRef=editing,replyRef=reply,editMessage=currentMessage(editRef),attachment=attached,staged=productionDraft;
      if(lostReply){status.textContent=t('sourceUnavailable');return;}
      const replySource=currentMessage(replyRef);
      if(staged?.blocked){status.textContent=t(staged.settled?'sentOrderDraft':'blockedOrder');return;}
      const live=()=>{
        const target=currentMessage(editRef);
        return roomNow(id)&&generation===started&&edit()&&attached===attachment&&(!editRef||(editing===editRef&&target&&canEditMessage(target)))&&
          (!replyRef||(reply===replyRef&&!sourceChanged(replySource,currentMessage(replyRef))))&&(!staged||(productionDraft===staged&&productionAccess()));
      };
      if(!live()){reconcileTargets();drawComposer();return;}
      const originalDraft=draft.value,text=originalDraft.trim(),origin=contextOrigin;
      if(!text&&!attachment&&!staged&&!editMessage?.asset)return;
      if(text&&!attachment&&!staged&&!editRef&&!replyRef)return sendText(id,text);
      let outgoingKey=null,accepted=false,carriesOrdinary=false;
      clearTimeout(draftTimer);sending=true;drawComposer();
      try{
        const picked=room.kind==='direct'?{}:mentionData(editMessage?editingMentions:origin?.chosen||draftMentions.get(id),text);
        const replyId=reply?.id||null;
        if(editMessage){await draftWrites.get(id)?.catch(()=>{});if(!live())return;await req('edit',{roomId:id,messageId:editMessage.id,text,...picked});}
        else {
          const signature=JSON.stringify([text,replyId,attachment?.requestId,picked.mentionTargets,staged?.ref]),prior=retrySends.get(id);
          if(staged&&prior?.stageKey===staged.key&&prior.signature!==signature){
            api.notify?.(t('waitingReceipt'),'info');status.textContent=t('waitingReceipt');return;
          }
          const requestId=prior?.signature===signature?prior.requestId:root.crypto.randomUUID();
          const retry=prior?.signature===signature;
          carriesOrdinary=retry?prior.carriesOrdinary:!!origin&&origin.text===originalDraft&&
            sameMentions(mentionData(draftMentions.get(id),text).mentionTargets,picked.mentionTargets);
          outgoingKey=requestId;stageOutgoing(requestId,{roomId:id,action:attachment&&!attachment.nativeId?'chat.sendFile':'chat.send',
            text:staged?t('attachment'):text||attachment?.file.name,production:!!staged,fileName:attachment?.file.name,previewData:attachment?.previewData},!!replyRef);
          await textCommands.get(id);await draftWrites.get(id)?.catch(()=>{});if(!live())return;
          const intent=retry?prior.intent:carriesOrdinary?captureComposer(id,originalDraft,picked.mentionTargets):null;
          const draftRevision=retry?prior.draftRevision:carriesOrdinary?(draftBases.get(id)??null):null;
          retrySends.set(id,{signature,requestId,draftRevision,intent,carriesOrdinary,...(staged?{stageKey:staged.key,caption:originalDraft}:{})});
          const payload={roomId:id,text,requestId,replyId,draftRevision,...picked};
          if(staged)payload.productionRef=staged.ref;
          if(attachment?.nativeId)payload.fileId=attachment.nativeId;
          else if(attachment)Object.assign(payload,{name:C.baseName(attachment.file.name),mime:attachment.file.type,data:await C.base64(attachment.file)});
          if(!live())return;
          const action=attachment&&!attachment.nativeId?'sendFile':'send';
          const receipt=await submitComposer(intent,action,payload,{},live);
          requireSendReceipt(requestId,receipt);accepted=true;retrySends.delete(id);
          receiveOutgoing(requestId,receipt);
        }
        if(roomNow(id)&&generation===started){
          if(productionDraft===staged)productionDraft=staged&&draft.value!==originalDraft?{blocked:true,key:staged.key,settled:true}:null;
          if(attached===attachment)attached=null;
          if(reply===replyRef)reply=null;
          if(editing===editRef&&draft.value===originalDraft){
            const restore=!!editMessage||!carriesOrdinary;
            draft.value=restore?(drafts.get(id)??origin?.text??''):'';
            if(!restore){draftRooms.delete(id);drafts.delete(id);draftBases.delete(id);draftConflicts.delete(id);draftMentions.delete(id);}
            if(replyRef&&!reply)lostReply=false;
            editing=null;written=restore&&drafts.has(id);mentions.replaceChildren();
          }
        }
        if(roomNow(id)&&generation===started){if(before||query||filter)leaveHistory();await loadFeed(false,null,true);}
        if(alive)await refreshRooms();
      }catch(error){
        if(staged&&productionDraft===staged&&roomNow(id)){
          if(['INVALID_PRODUCTION_UNAVAILABLE','ACCESS_DENIED','PERMISSION_DENIED'].includes(error.code))blockStagedOrder();
          else if(error.code==='NETWORK'||error.code==='OFFLINE_NOT_CACHED'||error.status>=500)staged.label=production?.unavailableLabel?.()||t('attachment');
          drawComposer();
        }
        const message=staged&&roomNow(id)&&production?.sendError?.(error);
        if(staged&&error.status>=400&&error.status<500&&![408,429].includes(error.status))retrySends.delete(id);
        if(message){status.textContent=message;api.notify?.(message,'error');}
        else if(roomNow(id)&&error.code==='INVALID_MENTION')status.textContent=t('mentionChanged');
        else throw error;
      }
      finally{sending=false;if(outgoingKey&&!accepted){durable.delete(outgoingKey);if(roomNow(id))redrawTimeline();}if(alive){drawComposer();pendingStatus();}}
    }
    draft.oninput=()=>{
      fitDraft();if(feedBox.clientHeight)readingPosition();
      if(!room||sending)return;written=true;const id=room.id;
      if(wow&&reply){
        if(!draft.value)showIdeas();
        else if(ideas.childElementCount)ideas.replaceChildren();
      }
      if(lostReply&&!hasReplyContent()){lostReply=false;drawComposer();}
      if(plainComposer()){
        const state=composerState(id);if(state)state.edits++;
        const text=draft.value;drafts.set(id,text);checkpointInput(id,text);
        clearTimeout(draftTimer);draftTimer=setTimeout(()=>saveDraft(id,text),550);
      }
      if(Date.now()-lastTyping>3200){lastTyping=Date.now();req('typing',{roomId:id,typing:!!draft.value}).catch(()=>{});}
      void mentionSuggestions(id);
    };
    let mentionRequest=0;
    function dismissMentions(){mentionRequest++;mentions.replaceChildren();}
    async function mentionSuggestions(id){
      const ticket=++mentionRequest;
      mentions.replaceChildren();const prefix=draft.value.slice(0,draft.selectionStart),tag=/(?:^|\s)@([\p{L}\p{N}@_.-]*)$/u.exec(prefix);if(!tag)return;
      mentions.setAttribute('role','group');mentions.setAttribute('aria-label',t('mentionMember'));
      if(memberRoom!==id){
        const epoch=generation;
        const request=memberLoad||(memberLoad=req('members',{roomId:id}));
        try{
          const result=await request;if(epoch!==generation||!roomNow(id))return;
          members=result.members||[];memberRoom=id;
        }catch(error){
          if(epoch===generation&&roomNow(id)){members=[];if(error.status!==403&&!['PERMISSION_DENIED','ACCESS_DENIED'].includes(error.code))actionStatus(error);}return;
        }finally{if(memberLoad===request)memberLoad=null;}
        if(ticket!==mentionRequest||draft.value.slice(0,draft.selectionStart)!==prefix)return;
      }
      for(const m of members.filter(p=>p.id!==me.id&&p.state==='active'&&p.eligible!==false&&p.username&&(p.username.toLowerCase().startsWith(tag[1].toLowerCase())||p.name.toLowerCase().includes(tag[1].toLowerCase()))).slice(0,6)){
        mentions.append(act('@'+m.username+' · '+m.name,()=>{
          if(!roomNow(id)||draft.value.slice(0,draft.selectionStart)!==prefix){dismissMentions();draft.focus();return;}
          insertMention(m,prefix.length-tag[1].length-1,prefix.length);
        }));}
    }
    mentions.onkeydown=e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismissMentions();draft.focus();return;}
      if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
      const options=[...mentions.children],index=options.indexOf(e.target);if(index<0)return;
      e.preventDefault();(options[index+(e.key==='ArrowDown'?1:-1)]||draft).focus();
    };
    draft.onkeydown=e=>{
      if(e.isComposing||e.keyCode===229)return;
      if(e.key==='Escape'&&(mentions.childElementCount||memberLoad)){e.preventDefault();e.stopPropagation();dismissMentions();return;}
      if(e.key==='ArrowDown'&&mentions.firstElementChild&&!e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
        e.preventDefault();mentions.firstElementChild.focus();return;
      }
      if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(!e.repeat)run(send)();}
    };
    picker.onchange=()=>{attach(picker.files?.[0]);picker.value='';};
    function refreshProduction(online){
      const seq=++productionCheck,id=room?.id,staged=productionDraft;
      Promise.resolve(production?.refresh?.({online})).catch(()=>{});
      if(!online&&redactProduction(true)){lastFeed='';drawMessages();}
      if(!staged||staged.blocked||!roomNow(id))return;
      const generic=()=>production?.unavailableLabel?.()||t('attachment');
      const setLabel=value=>{if(staged.label!==value){staged.label=value;drawComposer();}};
      if(!online){setLabel(generic());return;}
      if(!production?.validateStaged)return;
      const apply=result=>{
        if(seq!==productionCheck||!roomNow(id)||productionDraft!==staged)return;
        if(result?.valid===false){blockStagedOrder();drawComposer();return;}
        setLabel(result?.valid&&result.label?result.label:generic());
      };
      Promise.resolve(production.validateStaged(id,staged)).then(apply,()=>apply({unknown:true}));
    }
    function offlineProduction(){
      clearTyping();
      refreshProduction(false);
      rooms=rooms.map(r=>r.last?.production?{...r,last:{...r.last,text:'',incoming:false,mentionedMe:false}}:r);
      scrubInbox();drawNotice();drawRooms();
    }
    async function poll(){
      if(polling||initializing||!alive||root.document.hidden||api.isRevalidating?.())return;polling=true;
      try{
        if(!me||!roomsLoaded){await init();return;}
        refreshActivity();await refreshRooms();if(!openingRoom)await loadFeed();
        refreshProduction(root.navigator.onLine!==false&&!api.getConnection?.()?.offlineVerified&&!feed?._sync?.stale);
        pendingStatus();
      }catch(e){refreshProduction(false);actionStatus(e);}finally{polling=false;}
    }
    function restoreView(saved){
      if(!saved||saved.identity!==mountedIdentity||identity()!==mountedIdentity||!api.can('chat.view')||!saved.me||!Array.isArray(saved.rooms))return false;
      me=saved.me;rooms=saved.rooms;roomsLoaded=rooms.length>0;scrubInbox();restoredView=true;
      const available=new Set(rooms.map(r=>r.id));
      for(const [id,value] of saved.views||[])if(available.has(id)&&value?.feed)roomViews.set(id,value);
      for(const [id,value,observed] of saved.drafts||[])if(available.has(id)&&typeof value==='string'){
        drafts.set(id,value.slice(0,8000));suspendedDrafts.set(id,observed||{stamp:null,stored:false});
      }
      for(const [id,value] of saved.draftBases||[])if(available.has(id))draftBases.set(id,value);
      for(const id of saved.draftConflicts||[])if(available.has(id))draftConflicts.add(id);
      for(const [id,value] of saved.draftMentions||[])if(available.has(id))draftMentions.set(id,new Map(value));
      for(const [id,text] of drafts)trackDraft(id,text);
      roomFilter=saved.roomFilter||'allChats';roomSearch=saved.roomSearch||'';archived=!!saved.archived;
      sideHeader();drawRooms();loadPins();roomList.scrollTop=saved.listScroll||0;
      const requested=params.ownerSupport?rooms.find(r=>r.kind==='direct'&&r.peer?.owner)?.id:params.roomId||saved.roomId;
      if(requested&&available.has(requested))openRoom(requested,params.messageId);
      return true;
    }
    // The encrypted inbox preview and account initialization are independent.
    // Once a live roster wins, no late disk read may replace it or navigate back.
    let previewEpoch=0;
    async function restoreDeviceView(epoch){
      if(restoredView||roomsLoaded||!api.readCached||!mountedIdentity)return;
      const inbox=await api.readCached('chat.rooms');
      if(!alive||epoch!==previewEpoch||roomsLoaded||restoredView||!inbox?.rooms?.length||
        identity()!==mountedIdentity||api.isRevalidating?.()||!api.can('chat.view'))return;
      const session=api.getSession?.(),account=me||session?.currentAccount;
      if(!session?.authenticated||!account?.id||session.userId&&account.id!==session.userId)return;
      restoreView({identity:mountedIdentity,me:account,rooms:inbox.rooms});
    }
    async function init(){
      initializing=true;
      const epoch=++previewEpoch,atStart=generation;
      try{
      const initial=req('init');
      restoreDeviceView(epoch).catch(()=>{}); // A failed preview never blocks the live request.
      try{
        const r=await initial;
        if(!alive||epoch!==previewEpoch||identity()!==mountedIdentity||api.isRevalidating?.()||!api.can('chat.view'))return;
        me=r.me;
      }catch(e){
        if(!alive||epoch!==previewEpoch)return;
        // The transport may already have quarantined the identity before rejecting.
        if(accessRejected(e)){retireInbox();throw e;}
        if(identity()!==mountedIdentity)return;
        if(!['NETWORK','OFFLINE_NOT_CACHED'].includes(e?.code))throw e;
        me=api.getSession?.()?.currentAccount;if(!me)throw e;
      }
      sideHeader();await refreshRooms();
      if(!alive||epoch!==previewEpoch||identity()!==mountedIdentity||!roomsLoaded)return;
      if(params.nativeCallback){
        const peerId=root.WFPush?.takeNativeCallback?.(params.nativeCallback);
        const valid=()=>alive && me && api.getSession?.()?.authenticated && identity()===mountedIdentity &&
          root.document.visibilityState==='visible' && edit() && !!callUI && !callUI.hasActiveCall();
        if(peerId && valid()){
          const direct=await resolveCallRoom([{id:peerId}],valid,()=>null,()=>{});
          if(direct?.kind==='direct' && direct.peer?.id===peerId && valid()){
            await openRoom(direct.id);
            if(valid())await callUI.startPrivate(direct,'audio');
            return;
          }
        }
      }
      if(me&&api.getSession?.()?.authenticated&&identity()===mountedIdentity){
        const deepLink=!!(params.roomId||params.callId||params.ownerSupport);
        if(!root.WFMarkChatApp)guide?.maybeOpen({deepLink});
        if(!deepLink&&!callUI?.hasActiveCall?.())root.WOWChatSetup?.offer(roomList);
      }
      if(generation!==atStart||restoredView&&(openingRoom||room||!params.roomId&&!params.ownerSupport))return;
      if(params.ownerSupport===true){
        const support=rooms.find(r=>r.kind==='direct'&&r.peer?.owner===true);
        if(support)await openRoom(support.id);
        else status.textContent=t('supportUnavailable');
        return;
      }
      if(params.roomId&&H.validRoom(params.roomId)){
        await openRoom(params.roomId,params.messageId);
        return;
      }
      if(root.matchMedia?.('(min-width: 720px) and (min-height: 501px), (min-width: 951px)').matches&&rooms.length)await openRoom(rooms.find(x=>!x.archived)?.id||rooms[0].id);
      }finally{if(epoch===previewEpoch)previewEpoch++;initializing=false;}
    }
    const rightsChanged=()=>{
      reportContact?.check();
      if(smartPanel?.isOpen()&&!canSeeDeliveries())smartPanel.close();
      if(workPanel?.isOpen()&&(!canUseWorkCenter()||workPanelAssistant!==api.can('assistant.view')))workPanel.close();
      if(companyPanel?.isOpen()&&!canUseCompanyPanel())companyPanel.close();
      if(!alive||api.isRevalidating?.())return;directory?.checkAccess();
      if(cloudBot?.isOpen()){
        if(canUseCloudBot())cloudBot.refresh();
        else cloudBot.close();
      }
      if(identity()!==mountedIdentity||!api.can('chat.view')){actionStatus({code:'SESSION_REVOKED',status:401});return;}
      if(room&&!roomNow(room.id)){actionStatus({code:'ACCESS_DENIED'});return;}
      scrubInbox();drawNotice();sideHeader();drawRooms();
      if(!edit()&&(requestingCapture||recording))stopRecord();
      if(!productionAccess()||!edit()){blockStagedOrder();production?.permissionsChanged?.();redactProduction();}
      if(room){lastFeed='';drawMessages();drawRoomHead();drawComposer();}poll();
    };
    const rightsEvents=['wf-cloud-session-change','wf-account-access-change'];
    for(const event of rightsEvents)root.addEventListener(event,rightsChanged);
    const stopCapture=()=>{if(recording||requestingCapture){stopRecord();drawComposer();}};
    const blurMic=()=>{if(micGesture?.held())stopCapture();else micGesture?.clear();};
    root.addEventListener('blur',blurMic);
    const conceal=()=>{reportContact?.close();companyPanel?.close();workPanel?.close();micGesture?.clear();stopCapture();offlineProduction();};
    const leavePage=()=>{conceal();cloudBot?.close();};
    // A retained row with an offline avatar miss will not be rebuilt by a normal poll.
    // Reuse the bounded image queue only for visible list entries with a missing source.
    let lastAvatarRetry=-Infinity;
    function retryMissingAvatars(){
      if(!alive||!roomsLoaded||!pollOnline()||root.document.hidden||api.isRevalidating?.()||
        identity()!==mountedIdentity||!api.can('chat.view')||Date.now()-lastAvatarRetry<10000)return;
      lastAvatarRetry=Date.now();
      for(const r of rooms){
        const row=roomRows.get(r.id);
        if(!row||!r.avatar&&!r.peer?.avatar||row.querySelector('.wf-chat-avatar img[src]'))continue;
        const old=row.querySelector('.wf-chat-avatar');
        if(!old)continue;
        const avatar=document.createDocumentFragment();
        addAvatar(avatar,r);old.replaceWith(avatar);
      }
    }
    const resume=()=>{updateConnection();if(root.document.hidden)conceal();else{retryMissingAvatars();poll();}};
    let outboxReady=!api.listOutbox;
    const pendingOutbox=api.listOutbox?.().then(async rows=>{
      if(!alive)return;
      await Promise.all(rows.filter(item=>item.requestId&&['chat.send','chat.sendFile','chat.forward'].includes(item.action)&&item.status==='pending').map(async item=>{
        if(durable.has(item.requestId))return;
        const preview={roomId:item.roomId,action:item.poll?'chat.poll':item.action,createdAt:item.createdAt,state:'queued',text:item.fileName};durable.set(item.requestId,preview);
        if(item.action==='chat.send'&&api.getDraft){
          const draft=await api.getDraft(item.queueId).catch(()=>null);
          if(alive&&durable.get(item.requestId)===preview&&typeof draft?.payload?.text==='string')preview.text=draft.payload.text;
        }
      }));
      if(alive){pendingStatus();if(feed&&roomNow(room?.id))redrawTimeline();}
    }).then(()=>{outboxReady=true;}).catch(()=>{});
    const offReceipts=api.subscribeReceipts?.(receipt=>{
      if(!alive||!receipt?.requestId||!['chat.send','chat.sendFile','chat.forward'].includes(receipt.action))return;
      if(receipt.status==='posted'){
        receiveOutgoing(receipt.requestId,receipt.result);
        if(roomNow(receipt.roomId))loadFeed(false,null,true).catch(actionStatus);
      }else{
        const item=durable.get(receipt.requestId);if(item){item.state='failed';if(roomNow(item.roomId))redrawTimeline();}
        ui.notice({code:receipt.errorCode||'CONFLICT'});
      }
      updateConnection();
    });
    nativeChat=root.WFNativeChatAdapter?.mount({app,page:chatPage,feed:feedBox,list:roomList,draft,t,language:()=>language,
      hasInboxPhotos:()=>rooms.some(r=>r.avatar||r.peer?.avatar),room:()=>room,name:roomName,loaded:()=>roomsLoaded,feedReady:()=>!!feed,open:id=>id==='mark:company-report'?reportContact?.open():openRoom(id),leave:leaveRoom,exit:exitChat,send,
      checking:()=>api.isRevalidating?.()===true,loadingText:()=>waitingForInbox?t('reconnectInbox'):'',
      canShowShell:()=>alive&&!!mountedIdentity&&identity()===mountedIdentity&&api.getSession?.()?.authenticated&&api.can('chat.view'),
      authorized:()=>alive&&!!mountedIdentity&&identity()===mountedIdentity&&api.getSession?.()?.authenticated&&me?.id===api.getSession().userId&&api.can('chat.view'),
      covered:()=>!!(callUI?.hasActiveCall?.()||settingsPanel?.isOpen()||smartPanel?.isOpen()||workPanel?.isOpen()||companyPanel?.isOpen()||cloudBot?.isOpen()||app.dataset.callHistory==='open'||attached||editing||lostReply||productionDraft||requestingCapture||recording),
      message:id=>currentMessage({roomId:room?.id,id}),emoji:value=>H.reactions.includes(value),
      react:(m,emoji)=>react(reference(m),emoji),reply:m=>setReply(reference(m),false),cancelReply:clearComposeAction,
      quote:()=>{const m=currentMessage(reply);return m?{id:m.id,title:m.author,text:quote(m).slice(0,300)}:null;},
      seen:ids=>acknowledgeVisible(ids),canEdit:edit,draftReady:()=>restoringComposer!==generation,
      canCompose:()=>!!feed&&edit()&&!editing&&!attached&&!productionDraft&&!lostReply&&!draft.disabled&&!draftConflicts.has(room?.id),
      calls:()=>directory?.open(),more:()=>{const menu=(room?head:sideTools).querySelector('.wf-chat-more-tools');if(menu)menu.open=true;}});
    cloudBot=createCloudBot();
    sideHeader();leaveRoom(false);restoreView(initialState);init().catch(actionStatus);
    let lastConnection=String(root.navigator.onLine);
    const unsubscribe=api.subscribeConnection?.(state=>{updateConnection();const marker=String(state?.online??state?.connection??state?.status??root.navigator.onLine);
      if(marker!==lastConnection){lastConnection=marker;if(alive&&me){if(state?.online===false)offlineProduction();else retryMissingAvatars();poll();}}});
    const clock=setInterval(poll,4400);root.addEventListener('online',resume);root.addEventListener('offline',offlineProduction);root.addEventListener('pagehide',leavePage);root.document.addEventListener('visibilitychange',resume);
    function canAutoUpdateInbox(){
      return alive&&!!me&&!!mountedIdentity&&identity()===mountedIdentity&&api.getSession?.()?.authenticated===true&&
        api.can('chat.view')&&!api.isRevalidating?.()&&screen==='rooms'&&!room&&roomsLoaded&&outboxReady&&
        !initializing&&!openingRoom&&!written&&!drafts.size&&!draftWrites.size&&!draftFlights.size&&!draftConflicts.size&&
        !heldCaptions.size&&!textCommands.size&&!uncertainText()&&!durable.size&&!sending&&!editing&&!attached&&!productionDraft&&
        !recording&&!requestingCapture&&!restoringComposer&&!callUI?.hasActiveCall?.()&&
        !settingsPanel?.isOpen()&&!smartPanel?.isOpen()&&!workPanel?.isOpen()&&!companyPanel?.isOpen()&&!cloudBot?.isOpen()&&
        app.dataset.callHistory!=='open'&&!app.querySelector('.wf-chat-more-tools[open],dialog[open]');
    }
    return {captureViewState,canAutoUpdateInbox,canSuspend:()=>!!(detachCalls||!callUI?.hasActiveCall?.())&&!!api.getCacheIdentity&&!!root.WFModuleTransport?.projection&&!recording&&!requestingCapture&&!attached&&!productionDraft&&!sending&&!editing&&!textCommands.size&&!uncertainText(),
      dispose(){alive=false;rowPool.clear();roomRows.clear();if(wow)delete paperRoot.dataset.wowPattern;workPanel?.dispose();companyPanel?.dispose();cloudBot?.dispose();workReceipts.clear();dockObserver.disconnect();nativeChat?.dispose();for(const event of rightsEvents)root.removeEventListener(event,rightsChanged);boundDialogs.clear();unsubscribe?.();offReceipts?.();generation++;clearInterval(clock);clearTimer();stopRecord();root.removeEventListener('online',resume);root.removeEventListener('offline',offlineProduction);root.removeEventListener('pagehide',leavePage);root.document.removeEventListener('visibilitychange',resume);
      viewport?.removeEventListener('resize',fitKeyboard);viewport?.removeEventListener('scroll',fitKeyboard);root.removeEventListener('resize',fitDraft);root.document.removeEventListener('pointerdown',dismissMenus);root.document.removeEventListener('focusin',dismissMenus);root.document.removeEventListener('keydown',escapeMenus);sheetObserver?.disconnect();chatPage?.style.removeProperty('--wf-chat-keyboard-space');
      root.removeEventListener('blur',blurMic);micGesture?.dispose();
      for(const control of scrollProgress)control.dispose();
      draftTools?.dispose();reader?.dispose();screenMotion?.cancel();
      reportContact?.close();directory?.dispose();guide?.dispose();chatLocation?.dispose();voiceNotes?.dispose();production?.dispose?.();if(detachCalls)detachCalls();else callUI?.dispose?.();roomViews.clear();noticeCursors.clear();draftMentions.clear();draftBases.clear();draftConflicts.clear();heldCaptions.clear();retrySends.clear();durable.clear();drafts.clear();draftRooms.clear();clearPreviewImages();members=[];rooms=[];feed=null;me=null;selected.clear();ui.dispose();app.remove();},
      updateLanguage(value){reportContact?.close();language=value;settingsPanel?.updateLanguage();smartPanel?.updateLanguage();workPanel?.updateLanguage();companyPanel?.updateLanguage();cloudBot?.updateLanguage();directory?.render();guide?.updateLanguage();drawNotice();callUI?.updateLanguage?.();lastFeed='';roomsView='';sideHeader();drawRooms();if(room){drawRoomHead();drawMessages();drawPaging();drawComposer();}else leaveRoom(false);},
      hasUnsavedChanges:()=>!!(textCommands.size||uncertainText()||requestingCapture||recording||attached||productionDraft||sending||written||cloudBot?.isOpen()||(!detachCalls&&callUI?.hasActiveCall?.()))};
  }
  const definition={id:'chat',title,permission:'chat.view',icon:'message-circle',mount,openRoom:id=>H.validRoom(id)&&root.WFModules?.open('chat',{roomId:id})};
  root.WFChat=definition;root.WFModules?.register(definition);
})(globalThis);
