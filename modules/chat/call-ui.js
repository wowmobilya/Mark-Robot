/* WOW call UI: integrated audio/video calling and separate call-history lane.
   Text messages, chat storage, typing and attachments remain untouched. */
(function(root){
 'use strict';
  // Embedded inboxes share messages, but only the Chat app owns calls in this suite.
  if(root.WFAndroidEdition?.management===true || ['accounting','showroom'].includes(root.WFBusinessApp))return;
 if(root.WFChatCallUI)return;
 const locales=['ar','en','tr','fr','ru'];
 const text={
  teamCue:['إشارات الفريق','Team signals','Ekip işaretleri','Signaux d’équipe','Сигналы команды'],
  hand:['رفع اليد','Raise hand','El kaldır','Lever la main','Поднять руку'],
  askToSpeak:['رفع اليد لطلب الكلام','Raise hand to speak','Söz istemek için el kaldır','Lever la main pour parler','Поднять руку, чтобы выступить'],
  handRaised:['رفعت يدك لطلب الكلام','Your hand is raised','Söz istediniz','Vous avez levé la main','Вы подняли руку'],
  wantsToSpeak:['يطلب الكلام','would like to speak','söz istiyor','demande la parole','просит слова'],
  sendingHand:['جارٍ رفع اليد…','Raising hand…','El kaldırılıyor…','Demande en cours…','Поднимаем руку…'],
  cueFailed:['تعذّر إرسال الإشارة. حاول مجددًا.','Signal not sent. Try again.','İşaret gönderilemedi. Tekrar deneyin.','Signal non envoyé. Réessayez.','Сигнал не отправлен. Повторите попытку.'],
  repeat:['أعد من فضلك','Please repeat','Tekrar eder misiniz?','Répétez, merci','Повторите, пожалуйста'],
  unclear:['الصوت غير واضح','Audio unclear','Ses net değil','Son peu clair','Плохо слышно'],
  ready:['جاهز','Ready','Hazır','Prêt','Готово'],
  videoEffects:['مؤثرات الفيديو','Video effects','Video efektleri','Effets vidéo','Видеоэффекты'],
  background:['الخلفية','Background','Arka plan','Arrière-plan','Фон'],
  normalVideo:['الأصلية','Original','Orijinal','Original','Исходный'],
  softBackground:['تمويه','Blur','Bulanık','Flou','Размытие'],
  oasis:['فناء أخضر','Green courtyard','Yeşil avlu','Cour verte','Зелёный двор'],
  library:['مكتبة','Library','Kütüphane','Bibliothèque','Библиотека'],
  loft:['مكتب عصري','Modern office','Modern ofis','Bureau moderne','Современный офис'],
  coast:['ساحل','Coast','Sahil','Côte','Побережье'],
  closeEffects:['إغلاق المؤثرات','Close effects','Efektleri kapat','Fermer les effets','Закрыть эффекты'],
  faceSkin:['تنعيم بشرة الوجه','Face skin smoothing','Yüz cildini yumuşat','Adoucir la peau du visage','Сглаживание кожи лица'],
  effectsFailed:['تعذّر تشغيل المؤثرات على هذا الجهاز.','Video effects are unavailable on this device.','Bu cihazda video efektleri kullanılamıyor.','Les effets vidéo sont indisponibles sur cet appareil.','На этом устройстве видеоэффекты недоступны.'],
  audio:['اتصال صوتي','Voice call','Sesli ara','Appel vocal','Голосовой звонок'],
  video:['اتصال فيديو','Video call','Görüntülü ara','Appel vidéo','Видеозвонок'],
  replyCaller:['مراسلة','Message','Mesaj','Message','Написать'],
  swipeAnswer:['اسحب للأعلى للرد','Swipe up to answer','Yanıt için yukarı kaydır','Glisser pour répondre','Ответить свайпом вверх'],
  inbound:['مكالمة واردة','Incoming call','Gelen arama','Appel entrant','Входящий вызов'],
  ringing:['جارٍ الرنين…','Ringing…','Çalıyor…','Sonnerie…','Вызов…'],
  connected:['متصل','Connected','Bağlandı','Connecté','Соединено'],
  connecting:['جارٍ الاتصال…','Connecting…','Bağlanıyor…','Connexion…','Подключение…'],
  reconnecting:['انقطع الاتصال، جارٍ إعادة الاتصال…','Connection interrupted. Reconnecting…','Bağlantı kesildi. Yeniden bağlanıyor…','Connexion interrompue. Reconnexion…','Связь прервалась. Переподключение…'],
  lost:['انقطع الاتصال','Connection lost','Bağlantı koptu','Connexion perdue','Связь потеряна'],
  ended:['انتهت المكالمة','Call ended','Arama sona erdi','Appel terminé','Звонок завершён'],
  micUnavailable:['الميكروفون غير متاح','Microphone unavailable','Mikrofon kullanılamıyor','Micro indisponible','Микрофон недоступен'],
  retryMic:['إعادة توصيل الميكروفون','Reconnect microphone','Mikrofonu yeniden bağla','Reconnecter le micro','Подключить микрофон'],
  retryMicShort:['إعادة التوصيل','Reconnect','Yeniden bağla','Reconnecter','Подключить'],
  reconnectingMic:['جارٍ توصيل الميكروفون…','Reconnecting microphone…','Mikrofon yeniden bağlanıyor…','Reconnexion du micro…','Подключение микрофона…'],
  retryMicFailed:['تعذّر توصيل الميكروفون. افحص الجهاز وإذن الميكروفون ثم حاول مجدداً.','Could not reconnect the microphone. Check the device and microphone permission, then retry.','Mikrofon bağlanamadı. Cihazı ve mikrofon iznini kontrol edip tekrar deneyin.','Impossible de reconnecter le micro. Vérifiez le périphérique et son autorisation, puis réessayez.','Не удалось подключить микрофон. Проверьте устройство и разрешение на доступ, затем повторите попытку.'],
  micMuted:['الميكروفون مكتوم','Microphone muted','Mikrofon kapalı','Micro coupé','Микрофон выключен'],
  minutesUsed:['نفدت دقائق المكالمات المتاحة للشركة.','The company has used its available call minutes.','Şirketin arama dakikaları tükendi.','Les minutes d’appel disponibles de l’entreprise sont épuisées.','Доступные минуты звонков компании закончились.'],
  busy:['المكالمة مشغولة حالياً.','Another call is in progress.','Başka bir görüşme sürüyor.','Un autre appel est en cours.','Уже идёт другой звонок.'],
  unavailable:['هذا الاتصال غير متاح حالياً.','This call is currently unavailable.','Bu arama şu anda kullanılamıyor.','Cet appel est actuellement indisponible.','Этот звонок сейчас недоступен.'],
  answer:['قبول','Answer','Kabul et','Répondre','Ответить'],
  reject:['رفض','Decline','Reddet','Refuser','Отклонить'],
  end:['إنهاء','Hang up','Bitir','Terminer','Завершить'],
  mic:['كتم الصوت','Mute','Sessize al','Couper micro','Микрофон выкл.'],
  unmic:['تشغيل الميكروفون','Unmute','Mikrofonu aç','Activer micro','Микрофон вкл.'],
  camera:['تشغيل الكاميرا','Camera on','Kamerayı aç','Activer caméra','Камера вкл.'],
  nocamera:['إيقاف الكاميرا','Camera off','Kamerayı kapat','Couper caméra','Камера выкл.'],
  switchVideo:['التحويل إلى فيديو','Switch to video','Videoya geç','Passer en vidéo','Переключить на видео'],
  videoPending:['بانتظار الرد على طلب الفيديو','Waiting for a reply to the video request','Video isteğine yanıt bekleniyor','En attente d’une réponse à la demande vidéo','Ожидаем ответ на запрос видео'],
  videoOffer:['يرغب الطرف الآخر بالانتقال إلى الفيديو. يمكنك تشغيل كاميرتك بعد القبول.','Switch this call to video? You can turn on your camera after accepting.','Görüntülü aramaya geçilsin mi? Kabul ettikten sonra kameranızı açabilirsiniz.','Passer en vidéo ? Vous pourrez activer votre caméra après avoir accepté.','Перейти на видео? После принятия запроса вы сможете включить камеру.'],
  videoAccept:['قبول الفيديو','Accept video','Videoyu kabul et','Accepter la vidéo','Принять видео'],
  videoStay:['متابعة بالصوت','Stay on audio','Sesli devam et','Rester en audio','Остаться на аудио'],
  videoDeclined:['فضّل الطرف الآخر متابعة المكالمة الصوتية','The other person chose to stay on audio','Karşı taraf sesli devam etmeyi seçti','Votre interlocuteur préfère rester en audio','Собеседник предпочёл остаться на аудио'],
  videoExpired:['انتهت مهلة طلب الفيديو','The video request expired','Video isteğinin süresi doldu','La demande vidéo a expiré','Время запроса видео истекло'],
  switchAudio:['صوت فقط','Audio only','Sadece ses','Audio seul','Только аудио'],
  local:['أنت','You','Sen','Vous','Вы'],
  preview:['معاينة الكاميرا','Camera preview','Kamera önizlemesi','Aperçu de la caméra','Предпросмотр камеры'],
  cameraOffState:['الكاميرا متوقفة','Camera is off','Kamera kapalı','Caméra désactivée','Камера выключена'],
  cameraUnavailable:['الكاميرا غير متاحة حالياً','Camera temporarily unavailable','Kamera geçici olarak kullanılamıyor','Caméra temporairement indisponible','Камера временно недоступна'],
  retryCamera:['إعادة توصيل الكاميرا','Reconnect camera','Kamerayı yeniden bağla','Reconnecter la caméra','Подключить камеру'],
  cameraSwitchFailed:['تعذّر فتح كاميرا أخرى. تحقّق من الكاميرات المتاحة وأذونات الجهاز.','Could not switch cameras. Check the available cameras and device permissions.','Kamera değiştirilemedi. Kullanılabilir kameraları ve cihaz izinlerini kontrol edin.','Impossible de changer de caméra. Vérifiez les caméras disponibles et les autorisations.','Не удалось сменить камеру. Проверьте доступные камеры и разрешения устройства.'],
  videoCaptureFailed:['تعذّر فتح الكاميرا أو الميكروفون. تحقّق من أذونات المتصفح والأجهزة المتاحة.','Could not open the camera or microphone. Check browser permissions and available devices.','Kamera veya mikrofon açılamadı. Tarayıcı izinlerini ve kullanılabilir cihazları kontrol edin.','Impossible d’ouvrir la caméra ou le micro. Vérifiez les autorisations du navigateur et les appareils disponibles.','Не удалось открыть камеру или микрофон. Проверьте разрешения браузера и доступные устройства.'],
  cameraWaiting:['بانتظار صورة الكاميرا','Waiting for video','Video bekleniyor','En attente de la vidéo','Ожидание видео'],
  swapPreview:['تبديل الصورة الرئيسية والمعاينة','Swap main view and preview','Ana görüntü ile önizlemeyi değiştir','Permuter la vue principale et l’aperçu','Поменять основное видео и предпросмотр'],
  movePreview:['اسحب المعاينة لتحريكها، أو استخدم مفاتيح الأسهم.','Drag the preview or use arrow keys to move it.','Önizlemeyi sürükleyin veya ok tuşlarıyla taşıyın.','Déplacez l’aperçu par glissement ou avec les flèches.','Перетаскивайте предпросмотр или используйте клавиши со стрелками.'],
  swapPreviewHelp:['اضغط للتبديل. اسحب للتحريك، أو استخدم مفاتيح الأسهم.','Tap or press Enter to swap. Drag or use arrow keys to move.','Değiştirmek için dokunun veya Enter’a basın. Taşımak için sürükleyin ya da okları kullanın.','Touchez ou appuyez sur Entrée pour permuter. Déplacez avec les flèches ou par glissement.','Нажмите или используйте Enter для смены вида. Перемещайте мышью или стрелками.'],
  minimize:['تصغير المكالمة','Minimize call','Aramayı küçült','Réduire l’appel','Свернуть звонок'],
  restore:['فتح شاشة المكالمة','Return to call','Aramaya dön','Revenir à l’appel','Вернуться к звонку'],
  expandVideo:['تكبير فيديو المكالمة','Expand call video','Arama videosunu büyüt','Agrandir la vidéo de l’appel','Развернуть видео звонка'],
  systemVideo:['عرض الفيديو فوق التطبيقات','Show video over other apps','Videoyu diğer uygulamaların üzerinde göster','Afficher la vidéo au-dessus des autres applications','Показывать видео поверх других приложений'],
  videoWindowFailed:['تعذّر فتح النافذة الخارجية. الفيديو مستمر هنا.','Could not open a separate window. Video continues here.','Ayrı pencere açılamadı. Video burada devam ediyor.','Fenêtre externe indisponible. La vidéo continue ici.','Не удалось открыть отдельное окно. Видео продолжается здесь.'],
  joined:['انضمّ','Joined','Katıldı','En ligne','В звонке'],
  addPerson:['إضافة شخص','Add person','Kişi ekle','Ajouter une personne','Добавить участника'],
  findPerson:['ابحث بالاسم','Search by name','Ada göre ara','Rechercher par nom','Поиск по имени'],
  noPeople:['لا يوجد أشخاص متاحون','No available people','Uygun kişi yok','Aucune personne disponible','Нет доступных участников'],
  inviteError:['تعذّرت الدعوة. حاول مجددًا.','Could not invite. Try again.','Davet gönderilemedi. Tekrar deneyin.','Invitation impossible. Réessayez.','Не удалось пригласить. Повторите попытку.'],
  peopleError:['تعذّر تحميل الأشخاص','Could not load people','Kişiler yüklenemedi','Chargement impossible','Не удалось загрузить участников'],
  participants:['المشاركون','Participants','Katılımcılar','Participants','Участники'],
  history:['سجل المكالمات','Call history','Arama geçmişi','Historique des appels','История звонков'],
  historyIn:['واردة','Incoming','Gelen','Entrant','Входящий'],
  historyOut:['صادرة','Outgoing','Giden','Sortant','Исходящий'],
  missed:['مكالمة فائتة','Missed call','Cevapsız','Appel manqué','Пропущен'],
  declined:['مكالمة مرفوضة','Declined call','Reddedildi','Appel refusé','Отклонён'],
  completed:['مكالمة مكتملة','Completed call','Tamamlandı','Appel terminé','Завершён'],
  online:['متصل الآن','Online','Çevrimiçi','En ligne','В сети'],
  offline:['غير متصل','Offline','Çevrimdışı','Hors ligne','Не в сети'],
  failed:['تعذّر الاتصال، تحقّق من الشبكة وصلاحية الميكروفون.','Unable to connect. Check network and microphone permissions.',
    'Bağlantı kurulamadı. Ağ ve mikrofon izinlerini kontrol edin.',
    'Connexion impossible. Vérifiez le réseau et le microphone.','Нет связи. Проверьте сеть и микрофон.'],
  unsupported:['المكالمات تتطلب HTTPS ومتصفحًا يدعم WebRTC.','Calls require HTTPS and WebRTC support.',
    'Aramalar HTTPS ve WebRTC gerektirir.','HTTPS et WebRTC nécessaires.','Нужны HTTPS и WebRTC.'],
  group:['حد المكالمة الجماعية 4 أشخاص','Group calls support up to 4 people',
    'Grup aramaları en fazla 4 kişi','Appels de groupe : 4 personnes maximum','Групповой звонок до 4 человек'],
  play:['تشغيل الصوت','Play audio','Sesi aç','Activer le son','Включить звук'],
  callback:['معاودة الاتصال','Call back','Geri ara','Rappeler','Перезвонить'],
  alertOptions:['تنبيهات المكالمات على هذا الجهاز','Call alerts on this device','Bu cihazdaki arama bildirimleri','Alertes d’appel sur cet appareil','Уведомления о звонках на устройстве'],
  alerts:['تفعيل إشعار المكالمات','Enable call alerts','Arama bildirimlerini aç','Activer les alertes d’appel','Включить уведомления о звонках'],
  ringSound:['تشغيل نغمة الاتصال','Enable call ringtone','Arama sesini aç','Activer la sonnerie','Включить мелодию звонка'],
  remoteAudio:['كتم صوت الطرف الآخر','Mute incoming audio','Karşı tarafın sesini kapat','Couper le son reçu','Выключить звук собеседника'],
  unremoteAudio:['تشغيل صوت الطرف الآخر','Play incoming audio','Karşı tarafın sesini aç','Activer le son reçu','Включить звук собеседника'],
  incomingAudio:['صوت الطرف الآخر','Incoming audio','Gelen ses','Son reçu','Звук собеседника'],
  speakerAfterAnswer:['مكبر الصوت متاح بعد الرد','Speaker available after answer','Hoparlör yanıtlandıktan sonra kullanılabilir','Haut-parleur disponible après la réponse','Динамик доступен после ответа'],
  loudspeaker:['مكبر الصوت','Speaker','Hoparlör','Haut-parleur','Динамик'],
  callVideo:['فيديو','Video','Video','Vidéo','Видео'],
  moreTools:['المزيد','More','Diğer','Plus','Ещё'],
  shareScreen:['مشاركة الشاشة','Share screen','Ekranı paylaş','Partager l’écran','Показ экрана'],
  noVideoUpgrade:['لا يمكن إضافة فيديو إلى هذه المكالمة الصوتية','Video is unavailable in this audio call','Bu sesli aramaya video eklenemez','Vidéo indisponible pour cet appel audio','Видео недоступно в этом аудиозвонке'],
  noScreenShare:['مشاركة الشاشة غير متاحة في هذه المكالمة','Screen sharing is unavailable in this call','Bu aramada ekran paylaşımı kullanılamıyor','Partage d’écran indisponible pour cet appel','Показ экрана недоступен в этом звонке'],
  audioOutput:['اختيار مخرج الصوت','Choose audio output','Ses çıkışını seç','Choisir la sortie audio','Выбрать аудиовыход'],
  deviceOutput:['مخرج صوت الجهاز','Device audio output','Cihaz ses çıkışı','Sortie audio de l’appareil','Аудиовыход устройства'],
  outputHelp:['لتغيير السماعة أو سماعات الرأس، افتح خيارات إخراج الصوت في جهازك.','Use your device’s audio controls to choose a speaker or headphones.','Hoparlör veya kulaklık seçmek için cihazınızın ses çıkışı ayarlarını kullanın.','Sélectionnez un haut-parleur ou un casque dans les commandes audio de votre appareil.','Выберите динамик или наушники в настройках звука устройства.'],
  audioHeld:['الصوت متوقف. اختر مخرج الصوت قبل تشغيله.','Incoming audio is paused. Choose an audio output before playing it.','Gelen ses duraklatıldı. Çalmadan önce bir ses çıkışı seçin.','Le son reçu est en pause. Choisissez une sortie avant de l’activer.','Входящий звук приостановлен. Выберите аудиовыход перед воспроизведением.'],
  audioPaused:['الصوت متوقف','Audio paused','Ses duraklatıldı','Son en pause','Звук на паузе'],
  outputChanged:['تغيّر مخرج الصوت؛ توقف الصوت حتى تختاره مجدداً.','Audio output changed. Sound is paused until you choose it again.','Ses çıkışı değişti. Yeniden seçene kadar ses duraklatıldı.','La sortie audio a changé. Le son reste en pause jusqu’à votre nouveau choix.','Аудиовыход изменился. Звук приостановлен до повторного выбора.'],
  outputSwitchFailed:['تعذّر تبديل مخرج الصوت.','Could not switch the audio output.','Ses çıkışı değiştirilemedi.','Impossible de changer la sortie audio.','Не удалось переключить аудиовыход.'],
  outputFailed:['تعذّر تطبيق مخرج الصوت. بقي الصوت متوقفاً؛ اختره مجدداً.','The audio output could not be applied. Sound remains paused; choose it again.','Ses çıkışı uygulanamadı. Ses duraklatıldı; yeniden seçin.','La sortie audio n’a pas pu être appliquée. Le son reste en pause ; choisissez-la à nouveau.','Не удалось применить аудиовыход. Звук остаётся на паузе; выберите его снова.'],
  currentOutputHelp:['اختر سماعة الأذن أو سماعات الرأس أو مكبّر الصوت من إعدادات جهازك، ثم أكّد تشغيل الصوت من المخرج الحالي. لا يستطيع المتصفح التحقق من السماعة الفعلية.','Choose the earpiece, headphones or speaker in your device’s audio controls, then confirm to play through its current output. The browser cannot verify the physical speaker.','Cihazınızın ses ayarlarından ahizeyi, kulaklığı veya hoparlörü seçin, ardından mevcut çıkıştan oynatmayı onaylayın. Tarayıcı fiziksel hoparlörü doğrulayamaz.','Choisissez l’écouteur, un casque ou le haut-parleur dans les réglages audio de l’appareil, puis confirmez la lecture sur cette sortie. Le navigateur ne peut pas vérifier le haut-parleur physique.','Выберите разговорный динамик, наушники или громкую связь в настройках устройства, затем подтвердите воспроизведение через текущий выход. Браузер не может проверить физический динамик.'],
  confirmOutput:['تشغيل الصوت من المخرج الحالي للجهاز','Play through current device output','Mevcut cihaz çıkışından oynat','Activer la sortie actuelle de l’appareil','Воспроизводить через текущий выход устройства'],
  flipCamera:['تبديل الكاميرا','Flip camera','Kamerayı çevir','Changer de caméra','Сменить камеру'],
  relayUnavailable:['خادم عبور الشبكات غير متاح حالياً؛ قد تفشل المكالمات بين شبكتين مختلفتين.','Network relay unavailable; calls across different networks may fail.','Aktarma sunucusu kullanılamıyor; farklı ağlarda aramalar başarısız olabilir.','Relais indisponible ; les appels entre réseaux peuvent échouer.','Ретранслятор недоступен; звонки между сетями могут не пройти.'],
  encryptedMedia:['وسائط المكالمة مشفّرة','Encrypted call media','Şifreli arama medyası','Média de l’appel chiffré','Медиа звонка зашифрованы'],
  audioPriority:['أولوية الصوت','Audio first','Ses öncelikli','Priorité audio','Приоритет звука'],
  qualityGood:['إشارة قوية','Good signal','İyi bağlantı','Bon signal','Хороший сигнал'],
  qualityFair:['إشارة متوسطة','Fair signal','Orta bağlantı','Signal moyen','Средний сигнал'],
  qualityPoor:['إشارة ضعيفة','Weak signal','Zayıf bağlantı','Signal faible','Слабый сигнал'],
  weakNetwork:['الشبكة ضعيفة','Weak connection','Bağlantı zayıf','Connexion faible','Слабая связь'],
  steadyNetwork:['تحسّن الاتصال','Connection improved','Bağlantı düzeldi','Connexion rétablie','Связь улучшилась']
 };
 function mount({container,historyContainer,api,invitation,messageCaller,lang=()=>root.document?.documentElement.lang||'ar'}){
  const doc=container.ownerDocument||root.document;
  const layout=doc.createElement('section'),panel=doc.createElement('dialog'),head=doc.createElement('header');
  const avatar=doc.createElement('div'),kindLabel=doc.createElement('small'),stage=doc.createElement('div'),problem=doc.createElement('p');
  const title=doc.createElement('strong'),info=doc.createElement('span'),videos=doc.createElement('div'),actions=doc.createElement('div');
  const utilities=doc.createElement('div'),dock=doc.createElement('footer'),outputChoicesBox=doc.createElement('div');
  const note=doc.createElement('p'),history=doc.createElement('section'),historyTitle=doc.createElement('button'),historyList=doc.createElement('div');
  const selfCard=doc.createElement('div'),selfVideo=doc.createElement('video'),selfLabel=doc.createElement('small');
  const selfFace=doc.createElement('span'),selfPlaceholder=doc.createElement('div'),selfCameraStatus=doc.createElement('span'),pipArea=doc.createElement('div'),pipHelp=doc.createElement('p');
  info.className='wf-call-link-state';
  const networkNotice=doc.createElement('span');
  networkNotice.className='wf-call-mic-announcement';
  networkNotice.setAttribute('aria-live','polite');networkNotice.setAttribute('aria-atomic','true');
  let networkCall=null,weak=false,improvedUntil=0;
  kindLabel.className='wf-call-kind';
  const mark=doc.createElement('span'),kindText=doc.createElement('span');
  mark.className='wf-call-mark';mark.setAttribute('aria-hidden','true');kindLabel.append(mark,kindText);
  const security=doc.createElement('span');security.className='wf-call-media-security';security.hidden=true;
  security.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3m-12 0h14v11H5z"/></svg>';
  const securityLabel=doc.createElement('span');security.append(securityLabel);
  const remote=new Map();
  layout.className='wf-calling';panel.className='wf-calling-panel';head.className='wf-calling-header';
  videos.className='wf-calling-videos';actions.className='wf-calling-actions';note.className='wf-calling-notice';
  utilities.className='wf-call-utilities';dock.className='wf-call-dock';outputChoicesBox.className='wf-call-output-choices';outputChoicesBox.hidden=true;
  selfCard.className='wf-calling-tile wf-call-preview';selfVideo.autoplay=true;selfVideo.muted=true;selfVideo.playsInline=true;
  selfLabel.className='wf-calling-label';selfFace.className='wf-call-initial';selfPlaceholder.className='wf-call-camera-placeholder';selfCameraStatus.className='wf-call-camera-status';
  selfPlaceholder.append(selfFace,selfCameraStatus);selfCard.append(selfVideo,selfPlaceholder,selfLabel);
  pipArea.className='wf-call-pip-area';pipArea.setAttribute('aria-hidden','true');pipHelp.className='wf-call-pip-help';pipHelp.id='wf-call-pip-help';
  panel.setAttribute('aria-labelledby','wf-call-person');title.id='wf-call-person';
  let minimized=false,presentedId=null,silencedCallId=null;
  let previouslyConnected=false,connectionLost=false,endedTimer=null,pendingAttach=null;
  const collapse=doc.createElement('button'),bar=doc.createElement('section'),restore=doc.createElement('button'),compactMic=doc.createElement('button'),compactRetry=doc.createElement('button'),compactCamera=doc.createElement('button'),compactEnd=doc.createElement('button');
  const restoreName=doc.createElement('span'),restoreState=doc.createElement('span');restoreName.className='wf-call-restore-name';restoreState.className='wf-call-restore-state';restore.append(restoreName,restoreState);
  collapse.type=restore.type=compactMic.type=compactRetry.type=compactCamera.type=compactEnd.type='button';collapse.className='wf-call-collapse';bar.className='wf-call-restore';bar.hidden=true;
  compactRetry.dataset.callCompact='retryMic';compactMic.dataset.callCompact='mic';compactCamera.dataset.callCompact='camera';compactEnd.dataset.callCompact='end';
  const compactMicStatus=doc.createElement('span');compactMicStatus.className='wf-call-mic-announcement';compactMicStatus.setAttribute('role','status');
  const compactOutput=doc.createElement("button");compactOutput.type="button";compactOutput.dataset.callCompact="output";compactOutput.hidden=true;
  bar.append(restore,compactMicStatus,compactOutput,compactCamera,compactRetry,compactMic,compactEnd);
  collapse.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
  collapse.onclick=()=>{minimized=true;render();restore.focus({preventScroll:true});};
  restore.onclick=()=>{minimized=false;render();collapse.focus({preventScroll:true});};
  compactMic.onclick=()=>manager?.micToggle();
  compactRetry.onclick=()=>retryMicrophone(lastState?.call?.id);
  compactCamera.onclick=()=>changeCamera(lastState?.call?.id);
  compactEnd.onclick=()=>{const c=lastState?.call;if(!c)return;
   silenceCall();
   const invited=c.participants?.some(p=>p.id===api.getSession?.()?.userId&&p.status==='invited');
   Promise.resolve(invited?manager.decline():manager.finish(c.callerId===api.getSession?.()?.userId)).catch(reason=>reportError(reason,c.id));};
  panel.addEventListener('cancel',event=>{
   event.preventDefault();
   if(effectsPanel&&effectsEditor?.deck.isConnected)closeEffects();
   else collapse.click();
  });
  avatar.className='wf-call-avatar';avatar.setAttribute('aria-hidden','true');stage.className='wf-call-stage';
  problem.className='wf-calling-notice';problem.setAttribute('role','status');
  stage.append(avatar,videos,selfCard,pipArea,pipHelp);head.append(collapse,kindLabel,title,info,security,networkNotice);dock.append(problem,outputChoicesBox,actions);panel.append(stage,head,utilities,dock);
  note.setAttribute('role','status');
  history.className='wf-calling-history';historyTitle.className='wf-calling-history-title';
  historyTitle.type='button';historyList.className='wf-calling-history-list';
  historyTitle.setAttribute('aria-expanded','false');historyList.hidden=true;history.append(historyTitle,historyList);
  layout.append(panel,note,history);container.append(layout);doc.body.append(bar);
  let manager=null,lastState=null,historyRows=[],language='ar',error=null,shownRoom=null,presence=[],disposed=false;
  let remoteMuted=true,pausedByUser=false,outputDeviceId=null,outputHelp=false,choosingOutput=false,outputState='held',outputEpoch=0,outputReason='',controlsContainer=container,drawRoomAvatar=null;
  let outputChoices=[],enumeratingOutputs=false,nativePickerCall=null;
  const nativeAudio=root.top===root&&root.location.origin==='https://markrobot.wowfurniture.com.tr'&&
    typeof root.MarkCallAudioPort?.postMessage==='function'?root.MarkCallAudioPort:null;
  let nativeSeq=0,nativeRing=null,nativeVerified='',nativeRequested='',nativeRouteLabel='',nativeSpeaker=null;
  const nativeWait=new Map();
  function audioRequest(action,c){
    if(!nativeAudio||!c?.id||!c.roomId)return Promise.resolve(null);
    const id=String(++nativeSeq),deadline=Date.parse(c.expiresAt||'')||Date.parse(c.createdAt||'')+60000;
    return new Promise(resolve=>{
      const done=value=>{clearTimeout(timer);nativeWait.delete(id);resolve(value);};
      const timer=setTimeout(()=>done(null),4000);nativeWait.set(id,done);
      try{nativeAudio.postMessage(JSON.stringify({id,action,callId:c.id,roomId:c.roomId,media:c.kind,expiresAtMs:Number.isFinite(deadline)?deadline:Date.now()+45000}));}
      catch{done(null);}
    });
  }
  const nativeReply=e=>{try{const data=JSON.parse(e.data);nativeWait.get(data.id)?.(data.value);}catch{}};
  if(nativeAudio)nativeAudio.onmessage=nativeReply;
  function stopNativeRing(){const c=nativeRing;nativeRing=null;if(c)audioRequest('stopRing',c);}
  function ringNative(c,invited){
    if(!nativeAudio)return;
    if(nativeRing&&(!invited||nativeRing.id!==c?.id))stopNativeRing();
    if(invited&&!doc.hidden&&nativeRing?.id!==c.id){nativeRing=c;audioRequest('ring',c);}
  }
  function joinedForRoute(c){
    const session=api.getSession?.();
    return session?.authenticated===true&&c?.status==='active'&&c.participants?.some(p=>p.id===session.userId&&p.status==='joined');
  }
  async function nativeRoute(detail){
    const c=lastState?.call;if(!nativeAudio||disposed||!joinedForRoute(c)||detail?.callId!==c.id)return;
    nativeSpeaker=detail.ready===true&&typeof detail.speaker==='boolean'?detail.speaker:null;
    nativeRouteLabel=detail.ready===true&&typeof detail.label==='string'?detail.label.slice(0,80):'';
    if(detail.ready!==true){nativeVerified='';holdAudio('outputChanged');render();return;}
    if(nativeVerified===c.id){render();return;}nativeVerified=c.id;
    outputHelp=true;await acceptCurrentOutput(c.id);
  }
  const nativeChanged=e=>nativeRoute(e.detail);
  root.addEventListener('mark-native-call-route',nativeChanged);

  let photosRequestedFor=null;
  const callPhotos=new Map();
  let swapped=false,pipPosition=null,pipTarget=null,pipSwappable=false,drag=null,suppressTapUntil=0,pipFrame=null,layoutObserver=null,callClock=null;
  const selfUnit={card:selfCard,video:selfVideo,initial:selfFace,placeholder:selfPlaceholder,cameraStatus:selfCameraStatus};
  const renderedFaces=new WeakMap();
  // Original WOW ringtone: audio needs an unlocked AudioContext from a user gesture.
  // Vibration is best-effort and depends on browser/OS support and settings.
  const ringer=(()=>{
    let context=null,ownsContext=false,timer=null,active=false,resuming=null,nextPulseAt=0;
    const playing=new Map();
    const onAudioState=()=>{if(active&&context?.state==='running')pulse(false);};
    function useSharedContext(){
      if(context)return;
      context=root.WFDeviceFeedback?.getAudioContext?.()||null;
      context?.addEventListener?.('statechange',onAudioState);
    }
    function preferences(){
      let value=root.WFDeviceFeedback?.getPreferences?.();
      if(!value)try{value=JSON.parse(root.localStorage?.getItem('wf-device-feedback-v1'));}catch(_){}
      value=value||{};
      return {sound:value.sound!==false,vibration:value.vibration!==false,
        volume:Number.isFinite(value.volume)?Math.max(0,Math.min(100,value.volume))/100:.35};
    }
    function silence(){
      for(const [oscillator,gain] of playing){
        try{gain.gain.cancelScheduledValues(context.currentTime);gain.gain.setValueAtTime(0,context.currentTime);oscillator.stop(context.currentTime);}catch(_){}
      }
      playing.clear();
      try{root.navigator?.vibrate?.(0);}catch(_){}
    }
    function stop(){
      active=false;nextPulseAt=0;if(timer!==null){root.clearInterval(timer);timer=null;}
      silence();
    }
    function pulse(vibrate=true){
      if(!active||doc.visibilityState==='hidden')return;
      const feedback=preferences();
      if(active==='incoming'&&vibrate&&feedback.vibration)try{root.navigator?.vibrate?.([180,120,210,400,160]);}catch(_){}
      useSharedContext();
      if(!feedback.sound||!feedback.volume||!context||context.state!=='running')return;
      const now=context.currentTime;
      // Pointer, touch and click can unlock the same context in one gesture.
      // One bounded phrase at a time prevents their notes from stacking.
      if(now<nextPulseAt)return;nextPulseAt=now+2.6;
      // Original E–G / E–B double chime, with harmonics that carry on a phone.
      // Notes do not overlap; summed oscillator peaks are <= .56 at volume 100.
      const notes=active==='outgoing'
        ?[[0,440,.33],[.46,440,.33]]
        :[[0,659.25,.20],[.28,783.99,.26],[.68,659.25,.20],[.96,987.77,.34]];
      const harmonics=active==='outgoing'?[[1,.22],[2,.04]]:[[1,.36],[2,.14],[3,.06]];
      if(root.WFDeviceFeedback?.chime){
        root.WFDeviceFeedback.chime(context,active,feedback.volume,playing);return;
      }
      for(const [offset,hz,length] of notes){
        for(const [harmonic,level] of harmonics){
          const oscillator=context.createOscillator(),gain=context.createGain(),start=now+offset,end=start+length;
          oscillator.type='sine';oscillator.frequency.value=hz*harmonic;
          gain.gain.setValueAtTime(.0001,start);
          gain.gain.linearRampToValueAtTime(level*feedback.volume,start+.012);
          gain.gain.setValueAtTime(level*feedback.volume,end-.065);
          gain.gain.exponentialRampToValueAtTime(.0001,end);
          oscillator.connect(gain).connect(context.destination);
          oscillator.onended=()=>{playing.delete(oscillator);oscillator.disconnect();gain.disconnect();};
          playing.set(oscillator,gain);oscillator.start(start);oscillator.stop(end+.02);
        }
      }
    }
    function unlock(event){
      if(!event.isTrusted)return;
      useSharedContext();
      const Audio=root.AudioContext||root.webkitAudioContext;
      if(!Audio)return;
      try{if(!context){
          if(root.WFDeviceFeedback?.getAudioContext)return;
          context=new Audio();ownsContext=true;
        }
        if(context.state==='running'){if(active)pulse(false);return;}
        if(resuming)return resuming;
        resuming=Promise.resolve(context.resume()).then(()=>{resuming=null;if(active)pulse(false);})
          .catch(()=>{resuming=null;});
        return resuming;
      }catch(_){}
    }
    function sync(next){
      if(active===next)return;
      stop();if(!next)return;active=next;pulse();timer=root.setInterval(pulse,3100);
    }
    const onVisibility=()=>{if(doc.visibilityState==='hidden')sync(false);else render();};
    const onGesture=event=>{if(!context||context.state!=='running')unlock(event);};
    const onFeedback=()=>{if(active){silence();nextPulseAt=0;pulse();render();}};
    doc.addEventListener('click',onGesture,{capture:true});
    doc.addEventListener('pointerup',onGesture,{capture:true});
    doc.addEventListener('touchend',onGesture,{capture:true});
    doc.addEventListener('keydown',onGesture,{capture:true});
    doc.addEventListener('visibilitychange',onVisibility);
    root.addEventListener('wf-device-feedback',onFeedback);
    return {unlock,sync,stop,needsGesture:()=>{const p=preferences();return p.sound&&p.volume>0&&context?.state!=='running';},
      dispose(){stop();doc.removeEventListener('click',onGesture,true);
        doc.removeEventListener('pointerup',onGesture,true);doc.removeEventListener('touchend',onGesture,true);
        doc.removeEventListener('keydown',onGesture,true);doc.removeEventListener('visibilitychange',onVisibility);
        root.removeEventListener('wf-device-feedback',onFeedback);
        context?.removeEventListener?.('statechange',onAudioState);
        if(ownsContext)context?.close?.().catch?.(()=>{});}};
  })();
  // A platform answer, a pointer and the accessibility click can reach the
  // same invitation before the manager has published its busy state. Keep
  // permission prompts inside the original activation, and share only that call.
  let answering=null;
  async function answerOnce(id){
   if(disposed||!id||lastState?.call?.id!==id||lastState.busy)return;
   if(answering?.id===id)return;
   const pending=answering={id};
   const key=callControls.get('handset')?.b;
   key?.setAttribute('aria-busy','true');
   try{silenceCall();return await manager.accept();}
   finally{
    key?.removeAttribute('aria-busy');
    if(answering===pending)answering=null;
   }
  }
  function silenceCall(){silencedCallId=lastState?.call?.id||null;stopNativeRing();ringer.stop();}
  const locale=()=>{const v=typeof lang==='function'?lang():lang;return locales.includes(v)?v:'ar';};
  const t=key=>text[key][locales.indexOf(locale())];let ticking=null;
  function reportError(reason,callId=lastState?.call?.id||null){
   if(disposed||callId!==(lastState?.call?.id||null))return;
   const code=reason?.code||reason?.message||reason;
   const key={AUDIO_OUTPUT_UNAVAILABLE:'outputSwitchFailed',VIDEO_EFFECTS_UNAVAILABLE:'effectsFailed',VIDEO_CAPTURE_FAILED:'videoCaptureFailed',CAMERA_SWITCH_UNAVAILABLE:'cameraSwitchFailed',CAMERA_UNAVAILABLE:'cameraUnavailable',MICROPHONE_RETRY_FAILED:'retryMicFailed',VOICE_MINUTES_EXHAUSTED:'minutesUsed',VIDEO_MINUTES_EXHAUSTED:'minutesUsed',VOICE_BUSY:'busy',CALL_BUSY:'busy',
    VIDEO_UPGRADE_EXPIRED:'videoExpired',VIDEO_CALL_REQUIRED:'noVideoUpgrade',VOICE_PARTICIPANTS_UNAVAILABLE:'unavailable',VOICE_CALL_UNAVAILABLE:'unavailable',SERVICE_UNAVAILABLE:'unavailable',RATE_LIMITED:'unavailable',NETWORK:'offline',OFFLINE:'offline'}[code];
   error={key:key||'failed',callId,snapshot:lastState?.call,transient:['NETWORK','OFFLINE','SERVICE_UNAVAILABLE','RATE_LIMITED'].includes(code)};render();
  }
  async function changeCamera(callId,flip=false){
   if(!callId||lastState?.call?.id!==callId||lastState.call.kind!=='video')return;
   if(['cameraSwitchFailed','cameraUnavailable'].includes(error?.key)){error=null;render();}
   try{if(flip)await manager.switchCamera();else await manager.cameraToggle();}
   catch(reason){if(reason?.code!=='CALL_CANCELLED')reportError(reason,callId);}
  }
  async function retryMicrophone(callId){
   if(!callId||callId!==lastState?.call?.id||lastState.retryingMicrophone||lastState.localMicrophone!=='unavailable')return;
   if(error?.key==='retryMicFailed')error=null;
   try{await manager.retryMicrophone();}catch(reason){
    if(reason?.code!=='CALL_CANCELLED'&&lastState?.localMicrophone==='unavailable')reportError('MICROPHONE_RETRY_FAILED',callId);
   }
  }
  let playbackPending=null;
  function receiveState(next){
   if(error){
    const c=next.call,me=api.getSession?.()?.userId;
    const myStatus=row=>row?.participants?.find(p=>p.id===me)?.status;
    // The manager replaces the server snapshot after a successful status/heartbeat.
    // Local-only events such as microphone changes reuse the same snapshot.
    const networkRecovered=c&&error.transient&&c!==error.snapshot;
    const accepted=myStatus(lastState?.call)==='invited'&&myStatus(c)==='joined';
    if(error.callId!==(c?.id||null)||networkRecovered||accepted||error.key==='retryMicFailed'&&next.localMicrophone==='ready')error=null;
   }
   if(next.call?.id!==lastState?.call?.id){
    pausedByUser=false;sendingCue=null;cueFailure=null;root.clearTimeout(cueTimer);
   }
   if(next.call?.id!==lastState?.call?.id||next.call?.status!=='active')pendingAttach=null;
   lastState=next;render();
   if(pendingAttach&&mayResumeMedia())resumeAttachment();
   if(playbackPending){
    if(next.call?.id!==playbackPending||next.call.status!=='active'||api.getSession?.()?.authenticated!==true)playbackPending=null;
    else if(mayResumeMedia())restorePlayback();
   }
  }
  const button=(key,action,cls='')=>{
   const b=doc.createElement('button');b.type='button';b.className='btn wf-calling-button '+cls;b.textContent=t(key);
   // Permission requests must start from a trusted user gesture, not a timer.
   b.onclick=event=>{const callId=lastState?.call?.id||null;
    try{Promise.resolve(action(event)).catch(reason=>reportError(reason,callId));}
    catch(reason){reportError(reason,callId);}};return b;
  };
  const timestamp=value=>new Date(value||Date.now()).toLocaleString(locale(),{numberingSystem:'latn',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  let effectsPanel=false,moreTools=false;
  const glyphs={
   replyCaller:'<path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-8l-6 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z"/><path d="M7 9h10M7 13h6"/>',
   addPerson:'<circle cx="9" cy="7" r="3.5"/><path d="M2 20v-2a7 7 0 0 1 13-3m4-6v8m-4-4h8"/>',
   more:'<circle cx="4" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="20" cy="12" r="1.4" fill="currentColor"/>',
   hand:'<path stroke-width="1.65" d="M7 12V5.8a1.55 1.55 0 0 1 3.1 0v5.1-7.4a1.55 1.55 0 0 1 3.1 0v7.4-6.2a1.55 1.55 0 0 1 3.1 0v6.7-4a1.55 1.55 0 0 1 3.1 0v7.2a7.3 7.3 0 0 1-7.4 7.3c-3.3 0-5-1.6-6.5-4.2L3 13.3c-1-1.9 1.3-3.6 2.7-2L7 13z"/><path stroke-width="1.45" d="M7 13c3.2 0 4.8 1.4 5 3.5"/>',
   teamCue:'<path d="M5 18a8.5 8.5 0 1 1 4 2L3 21z"/><path d="M8 12h.1m3.9 0h.1m3.9 0h.1" stroke-width="2.6"/>',
   share:'<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8m-4-5V7m-4 4 4-4 4 4"/>',
   effects:'<path d="m12 3 2 6 6 2-6 2-2 6-2-6-6-2 6-2Zm7 12 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/>',
   handset:'<path d="M21 16.5v3a2 2 0 0 1-2.2 2A19.6 19.6 0 0 1 2.5 5.2 2 2 0 0 1 4.5 3h3a2 2 0 0 1 2 1.7l.4 2.5a2 2 0 0 1-.6 1.8l-1.5 1.5a16 16 0 0 0 5.7 5.7L15 14.7a2 2 0 0 1 1.8-.6l2.5.4a2 2 0 0 1 1.7 2Z"/>',
   hangup:'<path d="M21 16.5h-3a1 1 0 0 1-1-1V13a15 15 0 0 0-10 0v2.5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V13a2 2 0 0 1 .8-1.6 15.6 15.6 0 0 1 18.4 0A2 2 0 0 1 22 13v2.5a1 1 0 0 1-1 1Z"/>',
   retryMic:'<path d="M20 4v5h-5m5 0a8 8 0 1 0 .1 6"/><rect x="10.5" y="7.5" width="3" height="6" rx="1.5"/><path d="M8.5 12.5a3.5 3.5 0 0 0 7 0M12 16v2"/>',
   mic:'<rect x="8.5" y="2" width="7" height="12" rx="3.5"/><path d="M9 6h2m-2 3h2M5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-3 0h6"/>',
   camera:'<rect x="2" y="5.5" width="14" height="13" rx="3.5"/><path d="m16 10 5-3v10l-5-3"/><circle cx="6.5" cy="10" r="1" fill="currentColor" stroke="none"/>',
   play:'<path d="m8 5 11 7-11 7z"/>',
   speaker:'<path d="m11 5-5 4H3v6h3l5 4V5Z"/><path d="M16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>',
   flip:'<path d="m8 5 1.5-2h5L16 5h4a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h4Z"/><path d="M8.2 11a4 4 0 0 1 6.6-1l1.2 1m0-3v3h-3m2.8 3a4 4 0 0 1-6.6 1L8 14m0 3v-3h3"/>',
   earpiece:'<path d="M7 4H4a1 1 0 0 0-1 1c0 9 7 16 16 16a1 1 0 0 0 1-1v-3l-5-2-2 2a14 14 0 0 1-6-6l2-2Z"/>',
   output:'<path d="M5 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-1M7 21l5-7 5 7H7Z"/>'
  };
  function glyphSvg(symbol,off=false){
   const slash=off?'<path d="m3 3 18 18"/>':'';
   return '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round" stroke-linecap="round">'+glyphs[symbol]+slash+'</svg>';
  }
  const callControls=new Map();
  function writeAttribute(node,key,value){
   if(value==null){if(node.hasAttribute(key))node.removeAttribute(key);}
   else if(node.getAttribute(key)!==String(value))node.setAttribute(key,String(value));
  }
  function writeText(node,value){if(node.textContent!==value)node.textContent=value;}
  function control(key,action,glyph,{slot=glyph,symbol=glyph,cls='',off=false,name=t(key),caption=name,disabled=false,pressed,expanded,popup,ariaDisabled,device,confirm=false}={}){
   let item=callControls.get(slot);
   if(!item){
    const b=button(key,event=>item.action(event));
    const icon=doc.createElement('span'),label=doc.createElement('span');
    icon.className='wf-call-control-icon';label.className='wf-call-control-label';b.replaceChildren(icon,label);
    item={b,icon,label,art:''};callControls.set(slot,item);
   }
   const {b,icon,label}=item;item.action=action;
   const className=['wf-calling-button',cls,off?'wf-call-control-off':''].filter(Boolean).join(' '),art=symbol+':'+off;
   if(b.className!==className)b.className=className;
   if(item.art!==art){item.art=art;icon.innerHTML=glyphSvg(symbol,off);}
   if(b.disabled!==disabled)b.disabled=disabled;
   writeAttribute(b,'data-call-control',glyph);writeAttribute(b,'data-call-output-device',device);
   writeAttribute(b,'data-call-output-confirm',confirm?'':null);
   writeAttribute(b,'aria-label',name);writeAttribute(b,'title',name);writeAttribute(b,'aria-pressed',pressed);
   writeAttribute(b,'aria-expanded',expanded);writeAttribute(b,'aria-haspopup',popup);writeAttribute(b,'aria-disabled',ariaDisabled);
   writeText(label,caption);return b;
  }
  function updateControls(host,items){
   const retained=new Set(items);
   for(const node of [...host.children])if(!retained.has(node))node.remove();
   let cursor=host.firstElementChild;
   for(const node of items){
    if(node===cursor)cursor=cursor.nextElementSibling;
    else host.insertBefore(node,cursor);
   }
  }
  let effectsEditor=null;
  function closeEffects(){
   effectsPanel=false;
   if(effectsEditor)effectsEditor.adjusting=false;
   render();
   utilities.querySelector('[data-call-control=effects]')?.focus({preventScroll:true});
  }
  function effectControls(callId,settings){
   if(!effectsEditor){
    const deck=doc.createElement('section'),cards=doc.createElement('div'),skin=doc.createElement('input'),label=doc.createElement('label'),caption=doc.createElement('span');
    deck.className='wf-scene-deck';cards.className='wf-scene-cards';cards.setAttribute('role','group');
    const tools=doc.createElement('div'),close=doc.createElement('button');
    tools.className='wf-scene-tools';close.type='button';close.textContent='×';close.onclick=closeEffects;
    skin.type='range';skin.min='0';skin.max='100';skin.step='10';label.append(caption,skin);
    tools.append(label,close);deck.append(cards,tools);
    const editor={deck,cards,skin,caption,adjusting:false,busy:false,target:null};
    effectsEditor=editor;
    const current=()=>effectsEditor===editor&&lastState?.call?.id===callId&&!disposed;
    // Coalesce taps while the segmentation worker starts. Never transfer work to another call.
    async function apply(change){
     if(!current())return;
     editor.target={...(editor.target||lastState.effects||settings),...change};
     editor.paint();if(editor.busy)return;
     editor.busy=true;
     try{
      while(current()&&editor.target){
       const next=editor.target;
       if(error?.key==='effectsFailed'){error=null;render();}
       try{await manager.setEffects(next);}
       catch(e){
        if(!current()||e?.code==='CALL_CANCELLED')break;
        if(editor.target!==next)continue;
        reportError('VIDEO_EFFECTS_UNAVAILABLE',callId);
       }
       if(editor.target===next)editor.target=null;
      }
     }
     finally{editor.busy=false;editor.target=null;if(current())editor.paint();}
    }
    skin.oninput=()=>{editor.adjusting=true;};
    skin.onblur=()=>{editor.adjusting=false;};
    skin.onchange=()=>{editor.adjusting=false;apply({skin:Number(skin.value)});};
    const choices=[['normalVideo','off'],['softBackground','blur']];
    for(const id of ['oasis','library','loft','coast'])choices.push([id,id,'/assets/call-backgrounds/'+id+'-thumb.webp']);
    for(const [key,value,asset] of choices){
     const option=doc.createElement('button'),tile=doc.createElement('i'),name=doc.createElement('span');
     option.type='button';option.value=value;option.dataset.key=key;
     if(asset)tile.style.backgroundImage='url("'+asset+'")';
     tile.setAttribute('aria-hidden','true');option.append(tile,name);cards.append(option);
     option.onclick=()=>apply({background:option.value});
    }
    editor.paint=()=>{
     const actual=lastState?.effects||settings,shown=editor.target||actual;
     writeAttribute(deck,'aria-busy',!!editor.target||!!actual.changing);
     writeAttribute(cards,'aria-label',t('background'));writeText(caption,t('faceSkin'));
     writeAttribute(close,'aria-label',t('closeEffects'));
     for(const option of cards.children){
      writeText(option.lastChild,t(option.dataset.key));
      writeAttribute(option,'aria-pressed',option.value===shown.background);
     }
     if(!editor.adjusting&&skin.value!==String(shown.skin))skin.value=String(shown.skin);
    };
   }
   effectsEditor.paint();return [effectsEditor.deck];
  }
  const duration=seconds=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  // In-chat call events: separate visual chips, not synthetic text messages.
  // Existing message IDs, message pagination and chat tables remain unchanged.
  let redialPending=false;
  function callbackAction(card,item){
   const room=shownRoom,session=api.getSession?.(),userId=session?.userId,peer=room?.peer?.id,id=room?.id,kind=item.kind;
   if(!['missed','declined','completed'].includes(item.status)||!['video','audio'].includes(kind)||room?.kind!=='direct'||
      !id||item.roomId!==id||!peer||!userId||peer===userId||![peer,userId].includes(item.callerId)||!api.can?.('chat.edit'))return;
   const who=room.peer.name||room.name||'',workspace=session.workspaceId,version=session.sessionVersion,scope=api.getCacheIdentity?.();
   const description=[t('callback'),who,t(kind)].filter(Boolean).join(' · ');
   const compact=root.WFMarkChatApp&&card.classList.contains('wf-chat-call-chip');
   const control=button('callback',async()=>{
    if(disposed||redialPending||!manager||!enabled||!control.isConnected||!container.isConnected||doc.hidden||root.navigator.onLine===false)return;
    const current=api.getSession?.();
    if(!historyRows.includes(item)||!current||current.userId!==userId||current.workspaceId!==workspace||current.sessionVersion!==version||
       current.authenticated===false||api.getCacheIdentity?.()!==scope||api.isRevalidating?.()||root.WFAccountAccess?.isRevalidating?.()||
       !api.can?.('chat.view')||!api.can?.('chat.edit')||lastState?.busy||lastState?.call||
       shownRoom?.kind!=='direct'||shownRoom.id!==id||shownRoom.peer?.id!==peer||shownRoom.peer.status==='disabled'||
       shownRoom.callable===false||shownRoom.peer.callable===false||item.kind!==kind||item.roomId!==id||![peer,userId].includes(item.callerId))return;
    redialPending=true;control.disabled=true;control.setAttribute('aria-busy','true');if(!compact)control.textContent=t('connecting');
    try{await manager.start(shownRoom,kind);}
    finally{
     redialPending=false;
     control.removeAttribute('aria-busy');if(!compact)control.textContent=t('callback');
     control.disabled=!enabled||!!lastState?.busy||!!lastState?.call;
    }
   },'wf-call-redial');
   if(compact){
    control.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24">'+glyphs[kind==='video'?'camera':'handset']+'</svg>';
    control.title=description;card.dataset.redial='true';
   }
   control.setAttribute('aria-label',description);control.disabled=!enabled||!!lastState?.busy||!!lastState?.call;card.append(control);
  }
  const timelineRows=id=>id&&shownRoom?.id===id?historyRows.filter(item=>item.roomId===id):[];
  function historyIcon(item){
   const outgoing=item.callerId===api.getSession?.()?.userId;
   const icon=doc.createElement('span');
   icon.className='wf-history-icon';icon.dataset.missed=String(item.status==='missed');
   icon.setAttribute('role','img');icon.setAttribute('aria-label',t(outgoing?'historyOut':'historyIn')+' · '+t(item.kind==='video'?'video':'audio'));
   const arrow=outgoing?'m5 19 14-14m-9 0h9v9':'M19 5 5 19m0-9v9h9';
   icon.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24">'+glyphs[item.kind==='video'?'camera':'handset']+'</svg><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+arrow+'"/></svg>';
   return icon;
  }
  function timelineCard(item){
    if(!shownRoom||item.roomId!==shownRoom.id||!historyRows.includes(item))return null;
    const row=doc.createElement('div');row.className='wf-chat-line system wf-chat-call-event';
    const chip=doc.createElement('span');chip.className='wf-chat-call-chip';
    const icon=historyIcon(item);
    const name=doc.createElement('span');name.textContent=t(item.status==='completed'?'completed':item.status==='declined'?'declined':'missed');
    const time=doc.createElement('small');
    time.textContent=timestamp(item.endedAt||item.createdAt)+(item.status==='completed'?' · '+duration(item.durationSeconds||0):'');
    if(root.WFMarkChatApp){
     const when=new Date(item.endedAt||item.createdAt);
     if(Number.isFinite(when.getTime())){
      time.title=time.textContent;
      time.textContent=when.toLocaleTimeString(locale(),{numberingSystem:'latn',hour:'2-digit',minute:'2-digit'})+(item.status==='completed'?' · '+duration(item.durationSeconds||0):'');
     }
    }
    chip.append(icon,name,time);callbackAction(chip,item);row.append(chip);return row;
  }
  let lastHistoryFeed=null,historySignature='';
  function feedHistory(){
   if(!historyContainer)return;
   if(historyContainer.dataset?.chatTimeline==='room'){
    const signature=JSON.stringify([shownRoom?.id,language,enabled,!!lastState?.busy,!!lastState?.call,historyRows]);
    if(lastHistoryFeed!==historyContainer||signature!==historySignature){
     lastHistoryFeed=historyContainer;historySignature=signature;
     historyContainer.dispatchEvent(new Event('wf-chat-call-history'));
    }
    return;
   }
   historyContainer.querySelector?.('[data-wf-call-history]')?.remove();
   const section=doc.createElement('section');section.dataset.wfCallHistory='true';section.className='wf-chat-call-events';section.setAttribute('aria-label',t('history'));
   for(const item of timelineRows(shownRoom?.id).sort((a,b)=>Date.parse(a.endedAt||a.createdAt)-Date.parse(b.endedAt||b.createdAt)))section.append(timelineCard(item));
   if(section.childElementCount)historyContainer.append(section);
  }
  function displayHistory(){
   historyTitle.textContent=t('history')+' ('+historyRows.length+')';
   historyList.replaceChildren();
   for(const item of historyRows){
    const card=doc.createElement('div'),kind=item.kind==='video'?'video':'audio';
    card.className='wf-calling-history-row';
    const name=doc.createElement('strong');name.textContent=t(item.status==='completed'?'completed':item.status==='declined'?'declined':'missed')+' · '+t(kind);
    const when=doc.createElement('small');when.textContent=timestamp(item.createdAt)+' · '+duration(item.durationSeconds||0);
    card.append(historyIcon(item),name,when);callbackAction(card,item);historyList.append(card);
   }
   history.hidden=!historyRows.length;feedHistory();
  }
  historyTitle.addEventListener('click',()=>{
   historyList.hidden=!historyList.hidden;historyTitle.setAttribute('aria-expanded',String(!historyList.hidden));
  });
  function remoteUnit(uid){
   let unit=remote.get(uid);
   if(!unit){
    const card=doc.createElement('div'),video=doc.createElement('video'),audio=doc.createElement('audio'),label=doc.createElement('small'),initial=doc.createElement('span'),placeholder=doc.createElement('div'),cameraStatus=doc.createElement('span');
    card.className='wf-calling-tile';video.autoplay=true;video.muted=true;video.playsInline=true;label.className='wf-calling-label';
    initial.className='wf-call-initial';initial.setAttribute('aria-hidden','true');placeholder.className='wf-call-camera-placeholder';cameraStatus.className='wf-call-camera-status';
    // A hidden video may suspend its audio pipeline, particularly in an audio-only or minimized WebKit call.
    // Playback is started explicitly when the route is ready. Native autoplay can restart a paused stream on track recovery.
    audio.muted=true;
    placeholder.append(initial,cameraStatus);card.append(placeholder,video,audio,label);unit={card,video,audio,label,initial,placeholder,cameraStatus,routeReady:false,routeToken:0,playAttempt:0,audioPlaying:false};remote.set(uid,unit);
   }
   return unit;
  }
  function drawFace(node,name,person,c){
   const core=root.WFChatCore;
   const label=core?.avatarName?.(name,person?.username)||String(name||person?.username||'').trim();
   const direct=drawRoomAvatar&&person&&shownRoom?.id===c.roomId&&shownRoom.kind==='direct'&&shownRoom.peer?.id===person.id?shownRoom:null;
   const asset=direct?.avatar||direct?.peer?.avatar;
   const photo=person&&callPhotos.get(person.id);
   const key=JSON.stringify([c.id,label,asset||'',direct?.id||'',person?.id||'',photo||'']);
   if(renderedFaces.get(node)===key)return;
   renderedFaces.set(node,key);node.replaceChildren();
   const caption=doc.createElement('span');caption.dir='auto';caption.textContent=label;node.append(caption);
   node.dataset.avatarTone=String(core?.avatarTone?.(label)??0);
   node.dataset.avatarSize=core?.avatarNameSize?.(label)||'medium';
   if(asset&&!photo&&drawRoomAvatar(node,direct,person.id))return;
   if(photo){const img=doc.createElement('img');img.alt='';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();img.src=photo;node.append(img);}
  }
  function cameraView(stream,declared){
   if(declared==='off'||declared==='unavailable')return declared;
   const track=stream?.getVideoTracks?.().find(item=>item.readyState==='live');
   if(!track)return declared==='on'?'unavailable':'unknown';
   if(!track.enabled)return 'off';return track.muted?'unavailable':'on';
  }
  function watchVideo(unit,stream){
   if(unit.audio&&stream===unit.stream){
    // An incoming stream may arrive before its audio track. Attach the sound renderer only when it can play.
    const playable=stream?.getAudioTracks().some(track=>track.readyState==='live')?stream:null;
    if(unit.attachedAudio!==playable){
     unit.attachedAudio=playable;
     unit.audio.muted=true;unit.playAttempt++;unit.resumeOnReturn=false;unit.audioPlaying=false;unit.playBlocked=false;unit.audio.srcObject=playable;
     if(playable){
      if(unit.routeReady&&outputState!=='held'&&!remoteMuted){unit.audio.muted=false;playIncoming(unit);}
      else Promise.resolve(unit.audio.play()).catch(()=>{});
     }
    }
    const picture=stream?.getVideoTracks().some(track=>track.readyState==='live')?stream:null;
    if(unit.attachedVideo!==picture){
     unit.attachedVideo=picture;
     unit.video.muted=true;unit.video.srcObject=picture;
     if(picture)Promise.resolve(unit.video.play()).catch(()=>{});
    }
   }
   const tracks=(unit.audio?stream?.getTracks?.():stream?.getVideoTracks?.())||[];
   if(unit.watchedStream===stream&&tracks.length===unit.watchedTracks?.length&&tracks.every((track,i)=>track===unit.watchedTracks[i]))return;
   unit.stopWatch?.();unit.watchedStream=stream;unit.watchedTracks=tracks;
   const changed=event=>{
    if(disposed||unit.watchedStream!==stream)return;
    watchVideo(unit,stream);render();
    // A camera can unmute only after the document has already returned.
    if(event?.type==='unmute'&&event.target?.kind==='video'&&mayResumeMedia())resumePicture(unit);
    if(event?.type==='unmute'&&event.target?.kind==='audio'&&unit.audio)restorePlayback();
   };
   for(const track of tracks)for(const event of ['mute','unmute','ended'])track.addEventListener?.(event,changed);
   for(const event of ['addtrack','removetrack'])stream?.addEventListener?.(event,changed);
   unit.stopWatch=()=>{for(const track of tracks)for(const event of ['mute','unmute','ended'])track.removeEventListener?.(event,changed);for(const event of ['addtrack','removetrack'])stream?.removeEventListener?.(event,changed);};
  }
  function drawCamera(unit,state,videoCall){
   unit.card.dataset.cameraStatus=state;unit.video.hidden=state!=='on'||!videoCall;unit.placeholder.hidden=!unit.video.hidden;unit.cameraStatus.hidden=!videoCall;
   const key=state+':'+language;if(unit.cameraStatus.dataset.state===key)return;unit.cameraStatus.dataset.state=key;
   const label=t(state==='off'?'cameraOffState':state==='unavailable'?'cameraUnavailable':'cameraWaiting');
   unit.cameraStatus.innerHTML='<svg data-camera-icon aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+glyphs.camera+(state==='off'||state==='unavailable'?'<path d="m3 3 18 18"/>':'')+'</svg>';
   const caption=doc.createElement('span');caption.textContent=label;unit.cameraStatus.append(caption);unit.cameraStatus.title=label;
  }
  function cancelDrag(){
   const current=drag;drag=null;if(!current)return;current.card.removeAttribute('data-dragging');
   try{if(current.card.hasPointerCapture?.(current.id))current.card.releasePointerCapture(current.id);}catch(_){}
  }
  function resetPreview(){cancelDrag();swapped=false;pipPosition=null;pipTarget=null;pipSwappable=false;suppressTapUntil=0;
   for(const unit of [selfUnit,...remote.values()]){unit.card.classList.remove('wf-call-main','wf-call-pip');unit.card.removeAttribute('data-call-pip');unit.card.removeAttribute('data-call-view');unit.card.removeAttribute('role');unit.card.removeAttribute('tabindex');}
  }
  function pipGeometry(){
   if(!pipTarget||minimized||!panel.open||pipTarget.hidden)return null;
   const area=pipArea.getBoundingClientRect(),base=stage.getBoundingClientRect(),header=head.getBoundingClientRect(),footer=dock.getBoundingClientRect();
   const left=area.left-base.left,right=area.right-base.left,top=Math.max(area.top,header.bottom+10)-base.top,bottom=Math.min(area.bottom,footer.top-10)-base.top;
   if(bottom-top<44||right-left<44){pipTarget.style.visibility='hidden';return null;}pipTarget.style.removeProperty('visibility');
   const width=Math.min(148,Math.max(88,base.width*.24),Math.max(44,(bottom-top)*.75),Math.max(44,right-left)),height=Math.min(width*4/3,Math.max(44,bottom-top));
   pipTarget.style.setProperty('--wf-pip-width',width+'px');pipTarget.style.setProperty('--wf-pip-height',height+'px');
   return {left,right:Math.max(left,right-width),top,bottom:Math.max(top,bottom-height),width,height,base};
  }
  function placePip(x,y,geometry=pipGeometry()){
   if(!geometry||!pipTarget)return;const g=geometry;
   x=Math.min(g.right,Math.max(g.left,x));y=Math.min(g.bottom,Math.max(g.top,y));
   if(!utilities.hidden){
    const box=utilities.getBoundingClientRect(),obstacle={left:box.left-g.base.left-8,right:box.right-g.base.left+8,top:box.top-g.base.top-8,bottom:box.bottom-g.base.top+8};
    const intersects=(a,b)=>a<obstacle.right&&a+g.width>obstacle.left&&b<obstacle.bottom&&b+g.height>obstacle.top;
    if(intersects(x,y)){
     const candidates=[[obstacle.left-g.width,y],[obstacle.right,y],[x,obstacle.top-g.height],[x,obstacle.bottom]].filter(([a,b])=>a>=g.left&&a<=g.right&&b>=g.top&&b<=g.bottom&&!intersects(a,b));
     candidates.sort((a,b)=>(a[0]-x)**2+(a[1]-y)**2-((b[0]-x)**2+(b[1]-y)**2));if(candidates.length)[x,y]=candidates[0];
    }
   }
   pipTarget.style.setProperty('--wf-pip-x',x+'px');pipTarget.style.setProperty('--wf-pip-y',y+'px');
   pipPosition={x:g.right>g.left?(x-g.left)/(g.right-g.left):0,y:g.bottom>g.top?(y-g.top)/(g.bottom-g.top):0};
  }
  function fitPip(){
   pipFrame=null;updateCompactInset();moveFloating();const g=pipGeometry();if(!g)return;
   const position=pipPosition||{x:panel.dir==='rtl'?1:0,y:0};placePip(g.left+(g.right-g.left)*position.x,g.top+(g.bottom-g.top)*position.y,g);
  }
  function schedulePip(){if(!disposed&&pipFrame===null)pipFrame=root.requestAnimationFrame(fitPip);}
  function setViews(mainPeer,groupStage,localCanvas){
   const canSwap=!!mainPeer&&!groupStage&&!selfCard.hidden&&lastState?.call?.kind==='video';
   const selfMain=localCanvas||canSwap&&swapped,nextPip=groupStage?!selfCard.hidden&&selfCard:canSwap?(selfMain?mainPeer.card:selfCard):null;
   if(nextPip!==pipTarget)cancelDrag();pipTarget=nextPip||null;pipSwappable=canSwap;
   for(const unit of [selfUnit,...remote.values()]){
    const pip=unit.card===pipTarget,main=unit===selfUnit?selfMain:!groupStage&&unit===mainPeer&&!selfMain;
    unit.card.classList.toggle('wf-call-pip',pip);unit.card.classList.toggle('wf-call-main',!!main);unit.card.dataset.callView=pip?'pip':main?'main':'tile';
    if(pip){unit.card.dataset.callPip='true';unit.card.tabIndex=0;unit.card.setAttribute('role',canSwap?'button':'group');unit.card.setAttribute('aria-describedby',pipHelp.id);unit.card.setAttribute('aria-label',(canSwap?t('swapPreview')+' · ':'')+(unit===selfUnit?t('local'):unit.label.textContent)+(unit.card.dataset.cameraStatus!=='on'?' · '+unit.cameraStatus.title:''));}
    else{unit.card.style.removeProperty('visibility');unit.card.removeAttribute('data-call-pip');unit.card.removeAttribute('role');unit.card.removeAttribute('tabindex');unit.card.removeAttribute('aria-describedby');unit.card.removeAttribute('aria-label');}
   }
   pipHelp.textContent=t(canSwap?'swapPreviewHelp':'movePreview');panel.dataset.mainView=groupStage?'group':selfMain?'local':'remote';
   schedulePip();
  }
  function swapPreview(){if(!pipTarget||!pipSwappable||minimized)return;swapped=!swapped;render();pipTarget?.focus({preventScroll:true});}
  const pointerDown=event=>{
   if(!pipTarget||minimized||!pipTarget.contains(event.target)||event.isPrimary===false||event.button!==0)return;
   suppressTapUntil=0;
   const box=pipTarget.getBoundingClientRect(),base=stage.getBoundingClientRect();drag={id:event.pointerId,card:pipTarget,x:event.clientX,y:event.clientY,left:box.left-base.left,top:box.top-base.top,moved:false};
   pipTarget.focus({preventScroll:true});try{pipTarget.setPointerCapture(event.pointerId);}catch(_){}
  };
  const pointerMove=event=>{if(!drag||event.pointerId!==drag.id)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
   if(!drag.moved&&Math.hypot(dx,dy)<8)return;drag.moved=true;drag.card.dataset.dragging='true';event.preventDefault();placePip(drag.left+dx,drag.top+dy);
  };
  const pointerEnd=event=>{if(!drag||event.pointerId!==drag.id)return;if(drag.moved||event.type!=='pointerup'){suppressTapUntil=Date.now()+600;event.preventDefault();}cancelDrag();};
  const previewClick=event=>{if(!pipTarget?.contains(event.target))return;if(event.detail&&Date.now()<suppressTapUntil){event.preventDefault();return;}swapPreview();};
  const previewKey=event=>{if(!pipTarget||event.target!==pipTarget)return;
   if((event.key==='Enter'||event.key===' ')&&pipSwappable){event.preventDefault();swapPreview();return;}
   const delta={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[event.key];if(!delta)return;
   event.preventDefault();const box=pipTarget.getBoundingClientRect(),base=stage.getBoundingClientRect();placePip(box.left-base.left+delta[0],box.top-base.top+delta[1]);
  };
  stage.addEventListener('pointerdown',pointerDown);stage.addEventListener('pointermove',pointerMove);stage.addEventListener('pointerup',pointerEnd);stage.addEventListener('pointercancel',pointerEnd);stage.addEventListener('lostpointercapture',pointerEnd);stage.addEventListener('click',previewClick);stage.addEventListener('keydown',previewKey);
  // Keep the call manager and the routed audio element mounted. Only mirror
  // the remote video track, never the microphone or the local preview.
  const floating=doc.createElement('section'),expandVideo=doc.createElement('button'),miniVideo=doc.createElement('video');
  const systemVideo=doc.createElement('button'),windowStatus=doc.createElement('span');
  floating.className='wf-call-floating';floating.hidden=true;
  expandVideo.className='wf-call-floating-restore';expandVideo.type=systemVideo.type='button';
  expandVideo.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/></svg>';
  miniVideo.autoplay=true;miniVideo.muted=true;miniVideo.playsInline=true;miniVideo.setAttribute('aria-hidden','true');
  expandVideo.prepend(miniVideo);
  systemVideo.className='wf-call-floating-system';systemVideo.hidden=true;
  systemVideo.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><rect x="11" y="11" width="8" height="6" rx="1"/><path d="m6 8 2 2"/></svg>';
  windowStatus.setAttribute('role','status');windowStatus.hidden=true;
  floating.append(expandVideo,systemVideo,windowStatus);doc.body.append(floating);
  let miniPosition=null,miniDrag=null,skipClick=false,miniTrack=null,systemSource=null,autoPip=false,statusTimer=null;
  miniVideo.addEventListener('resize',schedulePip);
  function moveFloating(left,top){
   if(floating.hidden||doc.documentElement.hasAttribute('data-mark-native-pip'))return;
   const viewport=root.visualViewport,style=root.getComputedStyle(floating);
   const inset=side=>parseFloat(style.getPropertyValue('--wf-float-'+side))||0;
   const x=viewport?.offsetLeft||0,y=viewport?.offsetTop||0,w=viewport?.width||root.innerWidth,h=viewport?.height||root.innerHeight;
   const x0=x+inset('left')+10,y0=Math.max(y+inset('top'),bar.getBoundingClientRect().bottom)+10;
   const room=Math.max(0,y+h-y0-inset('bottom')-10);
   // Reserve the composer where there is room. Follow the visual viewport
   // when the keyboard opens without moving the chat or stealing focus.
   const height=room>230?room-82:room;
   const wide=miniVideo.videoWidth>miniVideo.videoHeight;
   const width=Math.min(Math.max(0,w-inset('left')-inset('right')-20),
    wide?Math.max(148,Math.min(w*.48,252)):Math.max(118,Math.min(w*.355,196)),height*(wide?1.65:.95));
   const size=Math.min(height,width*(wide?.64:1.35));
   const dx=Math.max(0,x+w-inset('right')-10-width-x0),dy=Math.max(0,y+h-inset('bottom')-10-size-y0);
   if(left!==undefined&&top!==undefined){
    const ratio=(offset,range,previous)=>range>0?Math.min(1,Math.max(0,offset/range)):previous;
    miniPosition={x:ratio(left-x0,dx,miniPosition?.x??1),y:ratio(top-y0,dy,miniPosition?.y??0)};
   }
   const px=value=>Math.round(value)+'px';
   floating.style.width=px(width);floating.style.height=px(size);
   floating.style.left=px(x0+(miniPosition?.x??(panel.dir==='rtl'?0:1))*dx);
   floating.style.top=px(y0+(miniPosition?.y??.65)*dy);
  }
  function stopMoving(event){
   if(!miniDrag||event&&event.pointerId!==miniDrag.id)return;
   const {id,moved}=miniDrag;miniDrag=null;skipClick=moved;
   floating.removeAttribute('data-dragging');
   if(expandVideo.hasPointerCapture?.(id))expandVideo.releasePointerCapture(id);
  }
  expandVideo.onpointerdown=event=>{
   if(event.isPrimary===false||event.button!==0||miniDrag)return;
   const box=floating.getBoundingClientRect();skipClick=false;
   miniDrag={id:event.pointerId,x:event.clientX,y:event.clientY,left:box.left,top:box.top,moved:false};
   expandVideo.setPointerCapture?.(event.pointerId);
  };
  expandVideo.onpointermove=event=>{
   if(event.pointerId!==miniDrag?.id)return;
   const dx=event.clientX-miniDrag.x,dy=event.clientY-miniDrag.y;
   if(!miniDrag.moved&&Math.hypot(dx,dy)<7)return;
   miniDrag.moved=true;floating.dataset.dragging='true';
   moveFloating(miniDrag.left+dx,miniDrag.top+dy);
  };
  expandVideo.onpointerup=expandVideo.onpointercancel=expandVideo.onlostpointercapture=stopMoving;
  expandVideo.onkeydown=event=>{
   const delta={ArrowDown:[0,24],ArrowUp:[0,-24],ArrowLeft:[-24,0],ArrowRight:[24,0]}[event.key];
   if(!delta)return;event.preventDefault();event.stopPropagation();
   const box=floating.getBoundingClientRect();moveFloating(box.left+delta[0],box.top+delta[1]);
  };
  expandVideo.onclick=event=>{
   if(event.detail&&skipClick){skipClick=false;return;}
   restore.click();
  };
  function browserCanFloat(video){
   if(!video||nativeAudio)return false;
   try{
    return !!((doc.pictureInPictureEnabled&&typeof video.requestPictureInPicture==='function')||
     (typeof video.webkitSetPresentationMode==='function'&&video.webkitSupportsPresentationMode?.('picture-in-picture')));
   }catch(_){return false;}
  }
  function closeSystemVideo(video){
   if(!video)return;
   try{
    if(doc.pictureInPictureElement===video)doc.exitPictureInPicture().catch(()=>{});
    else if(video.webkitPresentationMode==='picture-in-picture')video.webkitSetPresentationMode('inline');
   }catch(_){}
  }
  function canShowVideo(){
   const session=api.getSession?.(),call=lastState?.call;
   const account=doc.documentElement.dataset.wfAccountState;
   return !disposed&&(!account||account==='ready')&&session?.authenticated===true&&call?.kind==='video'&&
    call.status==='active'&&lastState.connected&&call.participants?.some(p=>p.id===session.userId&&p.status==='joined');
  }
  async function enterSystemVideo(){
   const video=systemSource;
   if(!canShowVideo()||!browserCanFloat(video)||doc.pictureInPictureElement===video)return;
   windowStatus.hidden=true;
   try{
    if(doc.pictureInPictureEnabled&&video.requestPictureInPicture)await video.requestPictureInPicture();
    else video.webkitSetPresentationMode('picture-in-picture');
    if(video!==systemSource||!canShowVideo())closeSystemVideo(video);
   }catch(_){
    if(video===systemSource&&!floating.hidden&&!doc.hidden){
     windowStatus.textContent=t('videoWindowFailed');windowStatus.hidden=false;
     root.clearTimeout(statusTimer);statusTimer=root.setTimeout(()=>{windowStatus.hidden=true;},3000);
    }
   }
  }
  systemVideo.onclick=enterSystemVideo;
  function setSystemSource(video){
   if(systemSource!==video){closeSystemVideo(systemSource);systemSource=video;root.clearTimeout(statusTimer);windowStatus.hidden=true;}
   const supported=!!browserCanFloat(video);
   systemVideo.hidden=floating.hidden||!supported;
   if(autoPip===supported||!root.navigator?.mediaSession?.setActionHandler)return;
   try{
    root.navigator.mediaSession.setActionHandler('enterpictureinpicture',supported?enterSystemVideo:null);
    autoPip=supported;
   }catch(_){/* This browser only offers explicit PiP, if available. */}
  }
  function syncFloating(peer){
   const video=peer?.video,track=minimized&&video?peer.stream?.getVideoTracks().find(t=>t.enabled&&!t.muted&&t.readyState==='live'):null;
   const active=!!track;
   panel.dataset.markMiniPip=nativeAudio&&active?'1':'0';
   floating.dataset.markMiniPip=panel.dataset.markMiniPip;
   if(!active){
    if(!floating.hidden){stopMoving();floating.hidden=true;miniVideo.pause();miniVideo.srcObject=null;miniTrack=null;}
    setSystemSource(video||null);return;
   }
   floating.hidden=false;floating.dir=panel.dir;
   writeAttribute(expandVideo,'aria-label',t('expandVideo')+' · '+peer.label.textContent);
   writeAttribute(expandVideo,'title',t('expandVideo')+' · '+t('movePreview'));
   writeAttribute(expandVideo,'aria-description',t('movePreview'));
   writeAttribute(systemVideo,'aria-label',t('systemVideo'));writeAttribute(systemVideo,'title',t('systemVideo'));
   if(track!==miniTrack){
    setSystemSource(null);miniTrack=track;miniVideo.muted=true;
    miniVideo.srcObject=new root.MediaStream([track]);
    Promise.resolve(miniVideo.play()).catch(()=>{});
   }
   setSystemSource(miniVideo);moveFloating();
  }
  miniVideo.addEventListener('loadedmetadata',()=>{if(systemSource===miniVideo)setSystemSource(miniVideo);});
  const accountObserver=new root.MutationObserver(()=>{if(!disposed&&lastState?.call)render();});
  accountObserver.observe(doc.documentElement,{attributes:true,attributeFilter:['data-wf-account-state']});
  function updateCompactInset(){
   const visible=[...doc.querySelectorAll('.wf-call-restore:not([hidden])')],bottom=Math.max(0,...visible.map(node=>node.getBoundingClientRect().bottom));
   doc.documentElement.classList.toggle('wf-call-minimized',bottom>0);
   if(bottom>0)doc.documentElement.style.setProperty('--wf-call-bar-space',Math.ceil(bottom)+'px');else doc.documentElement.style.removeProperty('--wf-call-bar-space');
  }
  function updateClock(){
   const state=lastState,c=state?.call;if(disposed||!c)return;
   const invited=c.participants?.some(p=>p.id===api.getSession?.()?.userId&&p.status==='invited');
   const link=invited||c.status==='ringing'?'ringing':state.connected?'connected':connectionLost?'lost':previouslyConnected?'reconnecting':'connecting';
   const indicator=link==='connected'&&{good:'qualityGood',fair:'qualityFair',poor:'qualityPoor'}[state.quality];
   for(const surface of [panel,bar]){
    writeAttribute(surface,'data-call-link',link);
    writeAttribute(surface,'data-call-quality',indicator?state.quality:null);
   }
   const started=Date.parse(c.startedAt),elapsed=c.status==='active'&&Number.isFinite(started)?duration(Math.max(0,Math.floor((Date.now()-started)/1000))):'';
   const protecting=link==='connected'&&state.audioPriority===true;
   if(networkCall!==c.id){networkCall=c.id;weak=false;improvedUntil=0;}
   if(link!=='connected'){weak=false;improvedUntil=0;}
   else if(state.quality==='poor'){weak=true;improvedUntil=0;}
   else if(weak&&state.quality==='good'){weak=false;improvedUntil=Date.now()+3500;}
   const alert=indicator&&state.quality==='poor'?t('weakNetwork'):
    indicator&&state.quality==='good'&&Date.now()<improvedUntil?t('steadyNetwork'):'';
   // Announce transitions, never elapsed seconds. Keep weak signal visible during audio priority.
   writeText(networkNotice,alert);
   const suffix=[protecting?t('audioPriority'):!alert&&indicator&&t(indicator),!invited&&state.muted&&t('micMuted')];
   const status=[alert||t(link),elapsed,...suffix].filter(Boolean).join(' · ');
   writeText(info,status);
   const microphoneStatus=!invited&&state.localMicrophone==='unavailable'?t(state.retryingMicrophone?'reconnectingMic':'micUnavailable'):'';
   const videoRequested=c.canUpgradeVideo&&c.videoUpgrade?.status==='pending'&&c.videoUpgrade.targetId===api.getSession?.()?.userId;
   const paused=c.status==='active'&&(remoteMuted||[...remote.values()].some(unit=>unit.playBlocked));
   const alerts=[videoRequested&&t('switchVideo'),microphoneStatus,paused&&t('audioPaused')].filter(Boolean);
   const interrupted=link==='lost'||link==='reconnecting';
   writeText(restoreName,title.textContent);
   writeText(restoreState,(interrupted?[status,...alerts]:[...alerts,status]).join(' · '));
   // Keep elapsed seconds out of the accessible name of the focused restore button.
   writeAttribute(restore,'aria-label',[t('restore'),title.textContent,alert||t(link),...alerts,...suffix].filter(Boolean).join(' · '));
   writeAttribute(restore,'title',[t('restore'),title.textContent,restoreState.textContent].join(' · '));
  }
  function syncClock(){
   const running=lastState?.call&&!doc.hidden;
   if(running&&!callClock)callClock=root.setInterval(updateClock,1000);
   else if(!running&&callClock){root.clearInterval(callClock);callClock=null;}
   updateClock();
  }
  function loadCallPhotos(c,others,invited){
   if(!api.getCallPhotos)return;
   // While ringing, a group invitation needs only the caller's profile.
   // On join, request remaining faces without refetching the caller.
   const requested=photosRequestedFor??=new Set();
   const participants=others.filter(p=>p.id&&(!invited||p.id===c.callerId)&&
    (p.status==='invited'||p.status==='joined')&&!requested.has(p.id)).map(p=>p.id);
   if(!participants.length)return;
   if(participants.length===1&&shownRoom?.id===c.roomId&&shownRoom.kind==='direct'&&
      shownRoom.peer?.id===participants[0]&&drawRoomAvatar&&avatar.querySelector('img'))return;
   const account=api.getSession?.()?.userId;
   const current=()=>{
    const session=api.getSession?.();
    return !disposed&&photosRequestedFor===requested&&lastState?.call?.id===c.id&&
     lastState.call.roomId===c.roomId&&session?.userId===account&&session.authenticated!==false&&api.can?.('chat.view')!==false;
   };
   if(!account||!current())return;
   for(const id of participants)requested.add(id);
   api.getCallPhotos(c.roomId,participants,current).then(photos=>{
    if(!current())return;
    for(const id of participants)if(photos.get(id))callPhotos.set(id,photos.get(id));
    render();
   }).catch(()=>{});
  }
  function detachRemote(unit){
   unit.stopWatch?.();unit.routeReady=false;unit.routeToken++;unit.playAttempt++;
   unit.stream=null;unit.audio.onpause=unit.audio.onplaying=null;
   for(const media of [unit.audio,unit.video]){media.muted=true;media.pause();media.srcObject=null;}
   unit.card.remove();
  }
  function updateRemote(uid,stream){
   if(disposed)return;
   if(!stream){const old=remote.get(uid);if(old){detachRemote(old);remote.delete(uid);}render();return;}
   const unit=remoteUnit(uid);
   if(unit.stream===stream){watchVideo(unit,stream);render();return;}
   unit.audio.muted=true;unit.routeReady=false;unit.audio.dataset.audioReady='false';unit.playAttempt++;unit.resumeOnReturn=false;unit.audioPlaying=false;unit.playBlocked=false;
   unit.stream=stream;watchVideo(unit,stream);
   if(outputState!=='held'){
    const cid=lastState?.call?.id,epoch=outputEpoch;
    applyOutput(unit,uid,cid,epoch).catch(()=>{if(!disposed&&lastState?.call?.id===cid&&outputEpoch===epoch&&remote.get(uid)===unit){holdAudio('outputFailed');render();}});
   }
   render();
  }
  function holdAudio(reason=''){
   outputEpoch++;outputState='held';outputDeviceId=null;remoteMuted=true;outputReason=reason;choosingOutput=false;enumeratingOutputs=false;outputChoices=[];
   for(const unit of remote.values()){unit.audio.muted=true;unit.routeReady=false;unit.routeToken++;unit.playAttempt++;unit.resumeOnReturn=false;unit.audioPlaying=false;unit.playBlocked=false;unit.audio.dataset.audioReady='false';}syncAudioState();
  }
  function syncAudioState(){
   panel.dataset.audioOutput=outputState;
   panel.dataset.audioPlaying=String(outputState!=='held'&&!remoteMuted&&[...remote.values()].some(unit=>
    unit.routeReady&&unit.audioPlaying&&!unit.audio.muted&&unit.audio.srcObject?.getAudioTracks().some(track=>track.readyState==='live'&&!track.muted)));
  }
  async function playIncoming(unit){
   const attempt=++unit.playAttempt,epoch=outputEpoch,cid=lastState?.call?.id;
   const current=()=>!!cid&&lastState?.call?.id===cid&&!disposed&&attempt===unit.playAttempt&&epoch===outputEpoch&&
    outputState!=='held'&&unit.audio.isConnected&&unit.routeReady&&!remoteMuted&&!unit.audio.muted&&!!unit.audio.srcObject;
   if(!current())return;
   if(manager?.canResumeMedia?.(cid)===false){
    unit.audio.muted=true;unit.resumeOnReturn=true;unit.deferredRoute=epoch;playbackPending=cid;
    return;
   }
   unit.deferredRoute=null;
   unit.resumeOnReturn=false;
   let played=false;
   try{await unit.audio.play();played=true;}catch(_){}
   if(!current())return;
   const wasBlocked=unit.playBlocked;
   unit.playBlocked=!played;unit.audioPlaying=played;syncAudioState();if(wasBlocked!==unit.playBlocked)render();
  }
  function setIncomingAudio(){
   for(const unit of remote.values()){
    const play=outputState!=='held'&&unit.routeReady&&!remoteMuted;unit.audio.muted=!play;
    if(play)playIncoming(unit);
    else{unit.playAttempt++;unit.resumeOnReturn=false;unit.audioPlaying=false;unit.playBlocked=false;}
   }syncAudioState();
  }
  async function applyOutput(unit,uid,cid,epoch){
   const token=++unit.routeToken,stream=unit.stream;unit.audio.muted=true;unit.routeReady=false;unit.audio.dataset.audioReady='false';
   if(outputState==='held')return false;
   const route=outputState,deviceId=route==='system'?'':outputDeviceId;
   const current=()=>!disposed&&lastState?.call?.id===cid&&epoch===outputEpoch&&remote.get(uid)===unit&&unit.routeToken===token&&unit.stream===stream&&outputState===route;
   const commit=Promise.resolve(unit.sinkQueue).catch(()=>{}).then(async()=>{
    if(!current())return false;
    if(typeof unit.audio.setSinkId==='function'){
     if(route!=='system'||unit.audio.sinkId!=='')await unit.audio.setSinkId(deviceId);
    }else if(route==='selected')throw Error('AUDIO_OUTPUT_UNAVAILABLE');
    return current();
   });
   unit.sinkQueue=commit.catch(()=>{});if(!await commit||!current())return false;
   unit.routeReady=true;unit.audio.dataset.audioReady='true';unit.audio.muted=remoteMuted;
   let pausedNatively=false;
   const authorized=()=>current()&&unit.routeReady&&!remoteMuted&&!unit.audio.muted&&
    stream?.getAudioTracks().some(track=>track.readyState==='live');
   unit.audio.onpause=()=>{
    if(!authorized()||!unit.audio.paused)return;
    if(unit.audioPlaying)unit.resumeOnReturn=true;
    pausedNatively=true;unit.playAttempt++;unit.audioPlaying=false;unit.playBlocked=true;syncAudioState();render();
   };
   unit.audio.onplaying=()=>{
    if(!pausedNatively||!authorized()||unit.audio.paused)return;
    unit.resumeOnReturn=false;pausedNatively=false;unit.audioPlaying=true;unit.playBlocked=false;syncAudioState();render();
   };
   if(!remoteMuted)playIncoming(unit);syncAudioState();return true;
  }
  const supportsSink=()=>typeof root.HTMLAudioElement?.prototype.setSinkId==='function';
  const canChooseOutput=()=>!!root.navigator?.mediaDevices?.selectAudioOutput&&supportsSink();
  async function askForOutput(cid,event){
   if(nativeAudio){
    if(!event?.isTrusted||lastState?.call?.id!==cid||!joinedForRoute(lastState.call))return;
    if(nativePickerCall===cid)return;
    if(error?.key==='outputSwitchFailed')error=null;
    nativePickerCall=cid;render();
    try{
     const result=await audioRequest('chooseOutput',lastState.call);
     if(disposed||lastState?.call?.id!==cid)return;
     if(result?.status==='handled')await nativeRoute({...result,callId:cid});
     else reportError('AUDIO_OUTPUT_UNAVAILABLE',cid);
    }finally{if(nativePickerCall===cid){nativePickerCall=null;render();}}
    return;
   }
   if(canChooseOutput())return chooseOutput(cid);
   holdAudio();outputHelp=true;const epoch=outputEpoch;
   const available=supportsSink()&&typeof root.navigator?.mediaDevices?.enumerateDevices==='function';
   enumeratingOutputs=available;render();if(!available)return;
   try{
    const devices=await root.navigator.mediaDevices.enumerateDevices();
    if(disposed||lastState?.call?.id!==cid||outputEpoch!==epoch)return;
    const seen=new Set();outputChoices=devices.filter(device=>device.kind==='audiooutput'&&device.deviceId&&!['default','communications'].includes(device.deviceId)&&!seen.has(device.deviceId)&&seen.add(device.deviceId));
   }catch(_){}finally{if(!disposed&&lastState?.call?.id===cid&&outputEpoch===epoch){enumeratingOutputs=false;render();}}
  }
  async function acceptCurrentOutput(cid){
   if(disposed||lastState?.call?.id!==cid||!outputHelp||choosingOutput)return;
   holdAudio();const epoch=outputEpoch;outputState='system';outputHelp=false;choosingOutput=true;render();
   try{await Promise.all([...remote].map(([uid,unit])=>applyOutput(unit,uid,cid,epoch)));
    if(disposed||lastState?.call?.id!==cid||epoch!==outputEpoch)return;remoteMuted=pausedByUser;setIncomingAudio();
   }catch(_){if(!disposed&&lastState?.call?.id===cid&&epoch===outputEpoch)holdAudio('outputFailed');}
   finally{if(!disposed&&lastState?.call?.id===cid){if(epoch===outputEpoch)choosingOutput=false;render();}}
  }
  async function selectListedOutput(deviceId,cid){
   if(disposed||lastState?.call?.id!==cid||!outputChoices.some(device=>device.deviceId===deviceId))return;
   holdAudio();const epoch=outputEpoch;choosingOutput=true;outputHelp=false;outputState='selected';outputDeviceId=deviceId;render();
   try{
    await Promise.all([...remote].map(([uid,unit])=>applyOutput(unit,uid,cid,epoch)));
    if(disposed||lastState?.call?.id!==cid||epoch!==outputEpoch)return;remoteMuted=pausedByUser;setIncomingAudio();
   }catch(_){if(!disposed&&lastState?.call?.id===cid&&epoch===outputEpoch)holdAudio('outputFailed');}
   finally{if(!disposed&&lastState?.call?.id===cid){if(epoch===outputEpoch)choosingOutput=false;render();}}
  }
  async function chooseOutput(cid){
   if(choosingOutput)return;
   holdAudio();choosingOutput=true;outputHelp=false;const epoch=outputEpoch;render();
   const current=()=>!disposed&&lastState?.call?.id===cid&&epoch===outputEpoch;
   try{
    const selected=await root.navigator.mediaDevices.selectAudioOutput();
    if(!current())return;
    if(typeof selected?.deviceId!=='string'||['','default'].includes(selected.deviceId)){outputHelp=true;return;}
    outputDeviceId=selected.deviceId;outputState='selected';
    const results=await Promise.allSettled([...remote].map(([uid,unit])=>applyOutput(unit,uid,cid,epoch)));
    if(results.some(result=>result.status==='rejected'))throw Error('AUDIO_OUTPUT_UNAVAILABLE');
    if(current()){outputHelp=false;remoteMuted=pausedByUser;setIncomingAudio();}
   }catch{
    if(current()){holdAudio('outputFailed');outputHelp=true;}
   }finally{if(!disposed&&lastState?.call?.id===cid){if(epoch===outputEpoch)choosingOutput=false;render();}}
  }
  const outputChanged=()=>{if(!nativeAudio&&lastState?.call){holdAudio('outputChanged');outputHelp=false;render();}};
  root.navigator?.mediaDevices?.addEventListener?.('devicechange',outputChanged);
  root.addEventListener('resize',schedulePip);root.addEventListener('orientationchange',schedulePip);root.visualViewport?.addEventListener('scroll',schedulePip);root.visualViewport?.addEventListener('resize',schedulePip);
  if(root.ResizeObserver){layoutObserver=new root.ResizeObserver(schedulePip);for(const node of [panel,head,dock,utilities,bar])layoutObserver.observe(node);}
  let inviteDialog=null,cueDialog=null;
  const cueStatus=doc.createElement('div'),symbols={hand:'✋',repeat:'↻',unclear:'〰',ready:'✓'};
  cueStatus.className='wf-team-cue-status';cueStatus.setAttribute('role','status');cueStatus.hidden=true;panel.append(cueStatus);
  let sendingCue=null,cueFailure=null,cueTimer=0;
  const hasCue=(id,key)=>lastState?.cues?.some(c=>c.id===id&&c.key===key);
  async function sendCue(id,key){
   const me=api.getSession?.()?.userId;
   if(disposed||!me||lastState?.call?.id!==id||lastState.call.status!=='active'||!lastState.connected||
      sendingCue||key==='hand'&&hasCue(me,key))return;
   const ticket={id,key};sendingCue=ticket;cueFailure=null;root.clearTimeout(cueTimer);render();
   // A transport may quietly decline a rate-limited signal. Only the manager's
   // own cue state confirms a local raise, never permission or remote receipt.
   try{await manager.teamCue(key);}
   catch{/* Recover below using the same state check as a declined broadcast. */}
   if(disposed||sendingCue!==ticket)return;
   sendingCue=null;
   if(lastState?.call?.id!==id||api.getSession?.()?.userId!==me)return;
   if(!hasCue(me,key)){
    cueFailure=id;
    cueTimer=root.setTimeout(()=>{cueFailure=null;if(!disposed&&lastState?.call?.id===id)render();},3800);
   }
   render();
  }
  function chooseCue(id){
   if(cueDialog?.open||lastState?.call?.id!==id||!lastState.connected)return;
   const d=doc.createElement('dialog');cueDialog=d;d.dir=panel.dir;d.dataset.callId=id;d.className='wf-voice-sheet wf-team-cue-sheet';
   const bar=doc.createElement('header'),title=doc.createElement('h2'),close=doc.createElement('button'),grid=doc.createElement('div');
   title.textContent=t('teamCue');d.setAttribute('aria-label',title.textContent);
   close.type='button';close.textContent='×';close.setAttribute('aria-label',({ar:'إغلاق',en:'Close',tr:'Kapat',fr:'Fermer',ru:'Закрыть'})[locale()]);
   close.onclick=()=>d.close();bar.append(title,close);d.append(bar,grid);
   for(const [key,icon] of Object.entries(symbols)){
    if(key==='hand')continue;
    const b=doc.createElement('button');b.type='button';b.textContent=icon+' '+t(key);b.dataset.teamCue=key;
    b.onclick=()=>{
     d.close();
     sendCue(id,key);
    };
    grid.append(b);
   }
   d.onclose=()=>{if(cueDialog===d)cueDialog=null;d.remove();};
   doc.body.append(d);d.showModal();root.WFNavigationMotion?.reveal(d);
  }
  const canInvite=c=>c?.status==='active'&&c.callOnly!==true&&api.getSession?.()?.role!=='customer'&&api.can?.('chat.edit')&&typeof manager?.invitePeople==='function'&&
   typeof manager.invitePerson==='function'&&c.participants?.some(p=>p.id===api.getSession?.()?.userId&&p.status==='joined')&&
   c.participants.filter(p=>['invited','joined'].includes(p.status)).length<4;
  function chooseInvite(c){
   if(inviteDialog||!canInvite(c)||lastState?.call?.id!==c.id)return;
   const sheet=doc.createElement('dialog'),head=doc.createElement('header'),heading=doc.createElement('h2');
   const close=doc.createElement('button'),search=doc.createElement('input'),status=doc.createElement('p'),list=doc.createElement('div');
   sheet.className='wf-voice-sheet wf-call-invite-sheet';sheet.dir=panel.dir;sheet.dataset.callId=c.id;inviteDialog=sheet;
   heading.textContent=t('addPerson');sheet.setAttribute('aria-label',heading.textContent);
   close.type='button';close.textContent='×';close.setAttribute('aria-label',({ar:'إغلاق',en:'Close',tr:'Kapat',fr:'Fermer',ru:'Закрыть'})[locale()]);close.onclick=()=>sheet.close();
   head.append(heading,close);search.type='search';search.maxLength=80;search.placeholder=t('findPerson');search.setAttribute('aria-label',search.placeholder);
   status.setAttribute('role','status');sheet.append(head,search,status,list);doc.body.append(sheet);sheet.showModal();root.WFNavigationMotion?.reveal(sheet);if(!root.WFChat?.needsFieldTap?.())search.focus();
   let revision=0,delay,sending=false;
   const live=()=>!disposed&&sheet.open&&lastState?.call?.id===c.id&&lastState.call.roomId===c.roomId&&canInvite(lastState.call);
   async function load(seq){
    if(!live()||seq!==revision)return;
    try{
     const people=await manager.invitePeople(search.value.trim());if(!live()||seq!==revision)return;
     const current=new Set(lastState.call.participants.filter(p=>['invited','joined'].includes(p.status)).map(p=>p.id));
     for(const person of people||[]){
      if(!person?.id||!person?.name||current.has(person.id))continue;
      const choice=doc.createElement('button');choice.type='button';choice.dir='auto';choice.textContent=person.name;
      choice.onclick=async()=>{
       if(!live()||seq!==revision||sending)return;
       sending=true;search.disabled=true;list.querySelectorAll('button').forEach(b=>b.disabled=true);
       try{await manager.invitePerson(person.id);if(sheet.open)sheet.close();}
       catch{if(live()){status.textContent=t('inviteError');sending=false;search.disabled=false;list.querySelectorAll('button').forEach(b=>b.disabled=false);}}
      };list.append(choice);current.add(person.id);
     }
     if(!list.childElementCount)status.textContent=t('noPeople');
    }catch{if(live()&&seq===revision)status.textContent=t('peopleError');}
   }
   search.oninput=()=>{clearTimeout(delay);const seq=++revision;list.replaceChildren();status.textContent='';delay=setTimeout(()=>load(seq),150);};
   sheet.addEventListener('close',()=>{revision++;clearTimeout(delay);sheet.remove();if(inviteDialog===sheet)inviteDialog=null;
    if(!disposed&&lastState?.call?.id===c.id)panel.querySelector('[data-call-control=addPerson]')?.focus({preventScroll:true});},{once:true});
   load(++revision);
  }
  let lastLease='',leaseFreshUntil=0;
  function render(){
   if(inviteDialog&&(inviteDialog.dataset.callId!==lastState?.call?.id||!canInvite(lastState?.call)))inviteDialog.close();
   if(cueDialog&&(cueDialog.dataset.callId!==lastState?.call?.id||!lastState?.connected))cueDialog.close();
   if(disposed)return;
   language=locale();displayHistory();const state=lastState;const c=state?.call;
   security.hidden=state?.mediaEncrypted!==true||c?.status!=='active';securityLabel.textContent=t('encryptedMedia');
   // A same-session check on wake is not a permission change. Never enable a disabled
   // dial control from cached grants. An actual call or media request still wins.
   const verifying=root.WFMarkChatApp&&root.WFAccountAccess?.isRevalidating?.();
   for(const start of controlsContainer.querySelectorAll('[data-call-start]')){
    if(!enabled||c||state?.busy)start.disabled=true;
    else if(!verifying)start.disabled=!api.can?.('chat.edit');
   }
   const ringing=!!c&&c.id!==silencedCallId&&['ringing','active'].includes(c.status)&&c.callerId!==api.getSession?.()?.userId&&
      c.participants?.some(p=>p.id===api.getSession?.()?.userId&&p.status==='invited');
   panel.dataset.markCallId=c?.id||'';panel.dataset.markRoomId=c?.roomId||'';panel.dataset.markIncoming=ringing?'1':'0';panel.dataset.markOutput=nativeAudio?'1':'0';
   const session=api.getSession?.();
   const inlineInvitation=root.WFChatEntry?.updateIncomingCall?.(session,ringing?c:null)===true;
   const joined=nativeAudio&&joinedForRoute(c);
   const cameraTrack=c?.kind==='video'&&state.localStream?.getVideoTracks().find(track=>track.enabled&&track.readyState==='live');
   // Only a new server lease renews the retained renderer, independent of the phone's wall clock.
   const serverLease=joined&&c.expiresAt?[c.id,session.userId,c.expiresAt].join('|'):'';
   if(lastLease!==serverLease){
    lastLease=serverLease;leaseFreshUntil=serverLease?root.performance.now()+65000:0;
   }
   panel.dataset.markAudioActive=joined?'1':'0';
   // The same call may be presented as either a dialog or a minimized bar.
   for(const surface of [panel,bar]){
    surface.dataset.markCallActive=joined?'1':'0';
    surface.dataset.markCameraActive=joined&&cameraTrack?'1':'0';
    surface.dataset.markCallId=c?.id||'';
    surface.dataset.markRoomId=c?.roomId||'';
    surface.dataset.markCallActor=joined?session.userId:'';
    surface.dataset.markLeaseFreshUntil=String(leaseFreshUntil);
   }
   ringNative(c,ringing);
   // A native invitation uses Android's call channel even when the push invitation arrived late.
   const outgoing=!!c&&c.id!==silencedCallId&&c.status==='ringing'&&c.callerId===api.getSession?.()?.userId;
   const webIncoming=ringing&&!nativeAudio&&root.WFPush?.getSnapshot?.()?.nativeRingtone!==true;
   ringer.sync(!doc.hidden&&(outgoing?'outgoing':webIncoming?'incoming':false));
   const routeRevision=joined?[c.id,session.userId,panel.dataset.markCameraActive].join('|'):'';
   if(routeRevision&&routeRevision!==nativeRequested){
    if(!nativeRequested||presentedId!==c.id){nativeSpeaker=null;nativeRouteLabel='';}
    nativeRequested=routeRevision;
    audioRequest('routeState',c).then(value=>{
     if(value?.status==='handled'&&nativeRequested===routeRevision)nativeRoute({...value,callId:c.id});
    });
   }else if(!joined){nativeRequested='';nativeVerified='';nativeRouteLabel='';nativeSpeaker=null;}
   if(!c&&presentedId){
    root.clearTimeout(endedTimer);endedTimer=root.setTimeout(()=>{endedTimer=null;render();},3500);
   }else if(endedTimer&&(c||state?.busy)){root.clearTimeout(endedTimer);endedTimer=null;}
   note.textContent=error?t(error.key):!c&&state?.busy?t('connecting'):endedTimer?t('ended'):'';note.hidden=!note.textContent||!!c;panel.hidden=!c;layout.classList.toggle('wf-calling-active',!!c||!note.hidden);
   if(!c||presentedId!==c.id){syncFloating(null);miniPosition=null;panel.dataset.markSystemPip='0';}
   if(!c){if(panel.open)panel.close();bar.hidden=true;presentedId=null;silencedCallId=null;minimized=false;holdAudio();resetPreview();selfUnit.stopWatch?.();selfUnit.watchedStream=null;selfVideo.srcObject=null;photosRequestedFor=null;callPhotos.clear();renderedFaces.delete(avatar);avatar.replaceChildren();for(const unit of remote.values())detachRemote(unit);remote.clear();callControls.clear();effectsEditor=null;actions.replaceChildren();utilities.replaceChildren();outputChoicesBox.replaceChildren();syncClock();updateCompactInset();return;}
   if(presentedId!==c.id){presentedId=c.id;effectsPanel=false;effectsEditor=null;callControls.clear();moreTools=false;minimized=false;holdAudio();resetPreview();outputHelp=false;previouslyConnected=false;connectionLost=false;photosRequestedFor=null;callPhotos.clear();}
   const invited=c.participants?.some(p=>p.id===api.getSession?.()?.userId&&p.status==='invited');
   const kind=t(c.kind==='video'?'video':'audio');
   const caller=invited&&c.participants?.find(p=>p.id===c.callerId);
   const others=(c.participants||[]).filter(p=>p.id!==api.getSession?.()?.userId);
   const roomName=shownRoom?.id===c.roomId&&shownRoom.name;
   const group=others.length>1||(shownRoom?.id===c.roomId&&shownRoom.kind==='group');
   panel.classList.toggle('wf-group-call',group);
   panel.classList.toggle('wf-video-call',c.kind==='video');
   panel.classList.toggle('wf-audio-call',c.kind!=='video');
   panel.classList.toggle('wf-call-incoming',!!invited);
   const person=invited?caller:(!group&&others[0]);
   title.textContent=invited?(caller?.name||caller?.username||t('inbound')):(person?.name||roomName||others.map(p=>p.name).filter(Boolean).join(' · ')||kind);
   drawFace(avatar,title.textContent,person,c);
   loadCallPhotos(c,others,invited);
   kindText.textContent=(invited?t('inbound')+' · '+kind:kind)+(group?' · '+t('participants')+' '+(c.participants||[]).filter(p=>p.status==='joined').length+'/'+c.participants.length:'');
   if(state.connected){previouslyConnected=true;connectionLost=false;}

   const localPicture=cameraView(state.localStream,state.localCamera);
   const cameraOn=localPicture==='on',cameraKey=cameraOn?'nocamera':localPicture==='unavailable'?'retryCamera':'camera';
   if(state.localStream&&c.kind==='video'){
    if(selfVideo.srcObject!==state.localStream)selfVideo.srcObject=state.localStream;
    selfVideo.muted=true;selfCard.hidden=false;
    selfCard.classList.toggle('wf-call-rear-camera',cameraTrack?.getSettings?.().facingMode==='environment');
   }else{selfCard.hidden=true;selfVideo.srcObject=null;}
   watchVideo(selfUnit,state.localStream);drawCamera(selfUnit,localPicture,c.kind==='video');
   const myself=c.participants?.find(p=>p.id===api.getSession?.()?.userId)||api.getSession?.()?.currentAccount;
   drawFace(selfFace,myself?.name||api.getSession?.()?.currentAccount?.name||t('local'),myself,c);
   const groupStage=group&&!invited&&c.status==='active';
   if(groupStage){for(const p of others)if(['joined','invited'].includes(p.status))remoteUnit(p.id);}
   else if(c.kind==='video'&&!invited&&c.status==='active')for(const p of others)if(state.remoteCameras?.[p.id]&&state.remoteCameras[p.id]!=='unknown')remoteUnit(p.id);
   for(const [uid,item] of remote){const member=others.find(p=>p.id===uid);
    const name=member?.name||t('participants');watchVideo(item,item.stream);drawCamera(item,cameraView(item.stream,state.remoteCameras?.[uid]),c.kind==='video');
    drawFace(item.initial,name,member,c);
    item.label.textContent=name+(groupStage&&member?.status==='invited'?' · '+t('ringing'):'');
    item.card.hidden=groupStage?!member||!['joined','invited'].includes(member.status):c.kind!=='video'||!member;
    if(item.card.parentNode!==videos)videos.append(item.card);}
   const hasRemoteVideo=[...remote.values()].some(item=>!item.card.hidden&&!item.video.hidden);
   const videoAllowed=canShowVideo();
   panel.dataset.markSystemPip=nativeAudio&&videoAllowed&&!minimized&&
     (hasRemoteVideo||!!cameraTrack)?'1':'0';
   const mainPeer=[...remote.values()].find(item=>!item.card.hidden),localCanvas=!selfCard.hidden&&!mainPeer&&!groupStage;
   panel.classList.toggle('wf-call-local-canvas',localCanvas);
   panel.classList.toggle('wf-call-has-video',hasRemoteVideo||localCanvas&&localPicture==='on');
   selfLabel.textContent=t(localCanvas?'preview':'local');
   selfVideo.setAttribute('aria-label',t(localCanvas?'preview':'local'));
   avatar.hidden=localCanvas||!!mainPeer;
   setViews(mainPeer,groupStage,localCanvas);
   const focused=doc.activeElement,focusedControl=panel.contains(focused)?focused.dataset?.callControl:null,focusedCompactRetry=focused===compactRetry;
   let dockItems=[];
   const utilityItems=[],outputItems=[];
   const myId=api.getSession?.()?.userId,micUnavailable=state.localMicrophone==='unavailable';
   const notices=[];
   for(const {id,key} of state.cues||[]){
    const person=c.participants?.find(p=>p.id===id&&p.status==='joined');
    if(!person||!Object.hasOwn(symbols,key))continue;
    const who=id===myId?t('local'):'\u2068'+(person.name||t('participants')).slice(0,24)+'\u2069';
    notices.push(symbols[key]+' '+(key==='hand'?(id===myId?t('handRaised'):who+' '+t('wantsToSpeak')):who+' · '+t(key)));
   }
   const raised=hasCue(myId,'hand'),raising=sendingCue?.key==='hand'&&!raised;
   if(raising)notices.unshift(t('sendingHand'));
   if(cueFailure===c.id)notices.unshift(t('cueFailed'));
   cueStatus.hidden=!notices.length;
   writeAttribute(cueStatus,'data-hand',state.cues?.some(row=>row.key==='hand')?'true':null);
   if(cueStatus.textContent!==notices.join('  /  ')){
    writeText(cueStatus,notices.join('  /  '));if(notices.length)root.WFNavigationMotion?.reveal(cueStatus);
   }
   const micKey=state.muted?'unmic':'mic';
   const blocked=[...remote.values()].filter(item=>item.playBlocked&&item.routeReady);
   const retryIncoming=blocked.length>0&&![...remote.values()].some(item=>item.audioPlaying);
   const ownsMicrophone=!invited&&(c.status==='active'||c.callerId===myId);
   const showRetry=ownsMicrophone&&micUnavailable;
   // An interrupted group can still carry the old microphone to some participants.
   const showMute=ownsMicrophone&&(!micUnavailable||state.localStream?.getAudioTracks().some(track=>track.readyState==='live'));
   if(invited){
    if(!state.busy && doc.visibilityState==='visible' && root.WFPush?.takeNativeAnswer?.(c.id,c.roomId,c.kind)) {
     const id=c.id;
     Promise.resolve().then(()=>{
      if(disposed||lastState?.call?.id!==id||!lastState.call.participants?.some(p=>p.id===api.getSession?.()?.userId&&p.status==='invited'))return;
      return answerOnce(id);
     }).catch(reason=>reportError(reason,id));
    }
    const direct=!!caller&&!group&&api.getSession?.()?.authenticated&&messageCaller?.(c.roomId,caller.id);
    const validInvite=()=>!disposed&&lastState?.call?.id===c.id&&lastState.call.participants?.some(p=>p.id===api.getSession?.()?.userId&&p.status==='invited');
    const reject=control('reject',()=>{silenceCall();return manager.decline();},'hangup',{cls:'wf-calling-danger'});
    const accept=control('answer',()=>{if(!validInvite())return;return answerOnce(c.id);},'handset',
      {cls:'wf-calling-accept',disabled:!!state.busy,caption:doc.documentElement.hasAttribute('data-wf-chat-app')?t('swipeAnswer'):t('answer')});
    if(!accept.onpointerdown&&doc.documentElement.hasAttribute('data-wf-chat-app')){
     let start=null,skipTimer;
     const clearSkip=()=>{root.clearTimeout(skipTimer);accept.removeEventListener('click',skip,true);};
     const skip=click=>{if(click.detail){click.preventDefault();click.stopImmediatePropagation();}};
     const release=()=>{
      start=null;accept.removeAttribute('data-dragging');accept.removeAttribute('data-ready');accept.style.removeProperty('--answer-lift');
     };
     accept.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||accept.disabled||start)return;
      clearSkip();
      start={id:e.pointerId,x:e.clientX,y:e.clientY,lift:0,max:0};
      try{accept.setPointerCapture?.(e.pointerId);}
      catch{release();} // Interrupted pointer. Keep ordinary taps usable.
     };
     accept.onpointermove=e=>{
      if(!start||start.id!==e.pointerId)return;
      const dy=start.y-e.clientY,dx=Math.abs(start.x-e.clientX),lift=Math.max(0,dy);
      start.max=Math.max(start.max,Math.abs(dy),dx);
      if(start.max<3)return;
      const ready=dy>=42&&dy>dx;
      if(accept.hasAttribute('data-ready')!==ready)accept.toggleAttribute('data-ready',ready);
      const y=Math.min(52,Math.round(lift*.85));
      if(y===start.lift)return;
      start.lift=y;
      if(!accept.hasAttribute('data-dragging'))accept.setAttribute('data-dragging','');
      accept.style.setProperty('--answer-lift',-y+'px');
     };
     accept.onpointercancel=accept.onlostpointercapture=e=>{if(start?.id===e.pointerId)release();};
     accept.onpointerup=e=>{
      if(!start||e.pointerId!==start.id)return;
      const dy=start.y-e.clientY,dx=Math.abs(start.x-e.clientX),max=start.max;release();
      // Dragging away and returning to the button is cancellation, not a tap.
      if(Math.max(max,dx,Math.abs(dy))<12)return;
      // A drag can also produce a click. Keep keyboard activation and the next tap available.
      accept.addEventListener('click',skip,true);
      skipTimer=root.setTimeout(clearSkip,320);
      if(dy>=42&&dy>dx&&validInvite()&&!accept.disabled)accept.click();
     };
    }
    if(direct){
     // A lock-screen reply only takes effect once the active account has loaded
     // the same direct room and the server has confirmed the invitation.
     const message=control('replyCaller',()=>{
      if(!validInvite()||!api.getSession?.()?.authenticated)return;
      const open=messageCaller?.(c.roomId,caller.id);if(!open)return;
      collapse.click();return open();
     },'replyCaller');
     if(!state.busy&&doc.visibilityState==='visible'&&root.WFPush?.takeNativeMessage?.(c.id,c.roomId)){
      Promise.resolve().then(()=>{
       if(!validInvite()||!message.isConnected||doc.visibilityState!=='visible')return;
       message.click();
      });
     }
     dockItems.push(reject,accept,message);
    }else dockItems.push(accept,reject);
    if(ringer.needsGesture()&&(root.AudioContext||root.webkitAudioContext))
      utilityItems.push(control('ringSound',event=>Promise.resolve(ringer.unlock(event)).then(render),'speaker'));
   }else{
    if(c.status==='active'){
     if(canInvite(c))utilityItems.push(control('addPerson',()=>chooseInvite(c),'addPerson',{popup:'dialog'}));
     const audioPaused=remoteMuted||retryIncoming;
     const incomingAudio=control(audioPaused?'unremoteAudio':'remoteAudio',event=>{
       if(disposed||lastState?.call?.id!==c.id)return;
       if(outputState==='held')return askForOutput(c.id,event);
       if(retryIncoming)return Promise.all(blocked.map(playIncoming));
       pausedByUser=!remoteMuted;remoteMuted=pausedByUser;setIncomingAudio();render();
     },'speaker',{symbol:retryIncoming?'play':'earpiece',off:audioPaused,caption:t('incomingAudio'),pressed:audioPaused,disabled:choosingOutput});
     utilityItems.push(incomingAudio);
     // Keep the action in place regardless of the current output. Only the
     // Android route confirmation can light the speaker, never the tap itself.
     const output=control(nativeAudio||canChooseOutput()?'audioOutput':'deviceOutput',event=>askForOutput(c.id,event),'output',{
      name:nativeAudio?[t('loudspeaker'),nativeRouteLabel].filter(Boolean).join(' · '):undefined,
      caption:t('loudspeaker'),symbol:'speaker',
      pressed:nativeAudio&&typeof nativeSpeaker==='boolean'?nativeSpeaker:undefined,
      disabled:!!(nativeAudio&&!joined||choosingOutput||enumeratingOutputs||nativePickerCall===c.id)
     });
     dockItems.push(output);
     if(outputHelp){
      for(const [index,device] of outputChoices.entries()){
       const name=device.label||t('audioOutput')+' '+(index+1);
       outputItems.push(control('audioOutput',()=>selectListedOutput(device.deviceId,c.id),'output',{slot:'device:'+device.deviceId,name,device:device.deviceId}));
      }
      outputItems.push(control('confirmOutput',()=>acceptCurrentOutput(c.id),'play',{slot:'confirmOutput',confirm:true,disabled:enumeratingOutputs}));
     }
    }
    if(ownsMicrophone&&c.kind==='video'&&state.localStream){
     dockItems.push(control(cameraKey,()=>changeCamera(c.id),'camera',{off:!cameraOn,pressed:cameraOn}));
     if(!cameraOn)effectsPanel=false;
     if(cameraOn&&root.WFCallVideoEffects?.supported()&&manager.setEffects){
      utilityItems.push(control('videoEffects',()=>{
       if(effectsPanel)return closeEffects();
       effectsPanel=true;render();utilities.scrollTop=0;
       const deck=effectsEditor?.deck;
       deck?.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
       if(deck)root.WFNavigationMotion?.reveal(deck);
      },'effects',{expanded:effectsPanel}));
      if(effectsPanel)utilityItems.unshift(...effectControls(c.id,state.effects||{background:'off',skin:0}));
     }
     if(cameraOn&&root.navigator?.mediaDevices?.getUserMedia&&typeof manager.switchCamera==='function')
      dockItems.push(control('flipCamera',()=>changeCamera(c.id,true),'flip'));
    }
    if(showMute){
     dockItems.push(control(micKey,()=>{if(lastState?.call?.id===c.id)manager.micToggle();},'mic',{slot:'microphone',off:!!state.muted,pressed:!!state.muted}));
    }
    if(showRetry){
     const retry=control('retryMic',()=>retryMicrophone(c.id),'retryMic',{slot:showMute?'retryMic':'microphone',caption:t('retryMicShort'),ariaDisabled:state.retryingMicrophone?true:undefined});
     (showMute?utilityItems:dockItems).push(retry);
    }
    dockItems.push(control('end',()=>{silenceCall();return manager.finish(c.callerId===myId);},'hangup',{cls:'wf-calling-danger'}));
   }
   if(blocked.length&&!remoteMuted&&!retryIncoming)utilityItems.push(control('play',()=>Promise.all(blocked.map(playIncoming)),'play'));
   const audioDock=c.kind==='audio'&&!invited,videoDock=c.kind==='video'&&!invited;
   const upgrade=audioDock?c.videoUpgrade:null,awaiting=upgrade?.status==='pending';
   const asked=awaiting&&c.canUpgradeVideo&&upgrade.targetId===myId;
   if(asked&&typeof manager.decideVideo==='function'){
    for(const [key,approve,glyph] of [['videoAccept',true,'camera'],['videoStay',false,'handset']]){
     outputItems.push(control(key,()=>manager.decideVideo(upgrade.id,approve),key,{symbol:glyph,disabled:!!state.upgradeBusy}));
    }
   }
   panel.classList.toggle('wf-call-six-dock',audioDock);
   panel.classList.toggle('wf-call-video-dock',videoDock);
   const findDock=(...kinds)=>dockItems.find(node=>kinds.includes(node.dataset.callControl));
   const disabledControl=(key,glyph,options={})=>control(key,()=>{},glyph,{...options,disabled:true});
   let handButton;
   if(typeof manager.teamCue==='function'&&!invited){
    const unavailable=!state.connected||c.status!=='active';
    handButton=control('hand',()=>sendCue(c.id,'hand'),'hand',{
     name:t(raised?'handRaised':raising?'sendingHand':'askToSpeak'),caption:t('hand'),
     pressed:!!raised,disabled:unavailable,ariaDisabled:raised||sendingCue?true:undefined
    });
    writeAttribute(handButton,'aria-busy',raising?'true':null);
    if(videoDock)utilityItems.splice(effectsPanel?1:0,0,handButton);
    utilityItems.push(control('teamCue',()=>chooseCue(c.id),'teamCue',{popup:'dialog',disabled:unavailable||!!sendingCue}));
   }
   if(audioDock){
    const output=findDock('output')||disabledControl('speakerAfterAnswer','output',{symbol:'speaker',caption:t('loudspeaker')});
    const video=c.canUpgradeVideo&&state.connected&&typeof manager.switchMode==='function'?
     control(awaiting?'videoPending':'switchVideo',()=>manager.switchMode('video'),'camera',{caption:t('callVideo'),disabled:!!(awaiting||state.upgradeBusy)}):
     disabledControl('noVideoUpgrade','camera',{caption:t('callVideo')});
    const mic=findDock('mic','retryMic')||disabledControl('mic','mic',{slot:'microphone'});
    const more=control('moreTools',()=>{moreTools=!moreTools;render();},'more',{disabled:!utilityItems.length,expanded:moreTools&&utilityItems.length>0});
    const share=disabledControl('noScreenShare','share',{caption:t('shareScreen')}),end=findDock('hangup');
    dockItems=[output,video,mic,more,handButton||share,end];
   }else if(videoDock){
    const output=findDock('output')||disabledControl('speakerAfterAnswer','output',{symbol:'speaker',caption:t('loudspeaker')});
    const camera=findDock('camera')||disabledControl('camera','camera',{off:true,pressed:false});
    const flip=findDock('flip')||disabledControl('flipCamera','flip');
    const mic=findDock('mic','retryMic')||disabledControl('mic','mic',{slot:'microphone'});
    dockItems=[output,camera,flip,mic,findDock('hangup')];
   }
   updateControls(actions,dockItems);updateControls(utilities,utilityItems);updateControls(outputChoicesBox,outputItems);
   const count=String(dockItems.length);
   if(actions.style.getPropertyValue('--call-control-count')!==count)actions.style.setProperty('--call-control-count',count);
   utilities.hidden=!utilityItems.length||audioDock&&!moreTools;
   outputChoicesBox.hidden=!outputItems.length;
   writeAttribute(outputChoicesBox,'aria-label',outputItems.length?t(outputHelp?'audioOutput':'videoOffer'):null);
   const notice=error?t(error.key):outputHelp?t('currentOutputHelp'):outputReason?t(outputReason):c.status==='active'&&outputState==='held'?t('audioHeld'):state.relayReady===false?t('relayUnavailable'):'';
   const micNotice=!invited&&micUnavailable&&error?.key!=='retryMicFailed'?t(state.retryingMicrophone?'reconnectingMic':'micUnavailable'):'';
   const upgradeNotice=asked?'videoOffer':awaiting?'videoPending':upgrade?.requestedBy===myId?
    (upgrade.status==='declined'?'videoDeclined':upgrade.status==='expired'?'videoExpired':''):'';
   const message=[micNotice,notice,upgradeNotice&&t(upgradeNotice)].filter(Boolean).join(' · ');
   if(problem.textContent!==message)problem.textContent=message;
   problem.hidden=!message;panel.dir=language==='ar'?'rtl':'ltr';
   collapse.setAttribute('aria-label',t('minimize'));collapse.title=t('minimize');
   bar.hidden=!minimized;bar.dir=panel.dir;
   const routeButton=findDock('output');
   compactOutput.hidden=!routeButton;
   if(routeButton){
    if(!compactOutput.firstChild)compactOutput.innerHTML=glyphSvg('speaker');
    compactOutput.disabled=routeButton.disabled;
    for(const attr of ['title','aria-label','aria-pressed'])writeAttribute(compactOutput,attr,routeButton.getAttribute(attr));
    compactOutput.onclick=event=>{
     if(!event.isTrusted||disposed||lastState?.call?.id!==c.id||routeButton.disabled||compactOutput.hidden)return;
     // Browser output confirmation lives in the full dialog. Android can
     // switch the route directly from the compact bar using this same gesture.
     if(!nativeAudio){minimized=false;render();routeButton.focus({preventScroll:true});}
     askForOutput(c.id,event).catch(reason=>reportError(reason,c.id));
    };
   }else compactOutput.onclick=null;
   compactMic.hidden=!showMute;compactRetry.hidden=!showRetry;
   compactCamera.hidden=!ownsMicrophone||c.kind!=='video'||!state.localStream;
   const compactStatus=minimized?(error?.key==='retryMicFailed'?t('retryMicFailed'):micNotice):'';
   if(compactMicStatus.textContent!==compactStatus)compactMicStatus.textContent=compactStatus;
   compactRetry.setAttribute('aria-disabled',String(!!state.retryingMicrophone));
   for(const [compact,key,glyph,off] of [[compactMic,micKey,'mic',!!state.muted],[compactRetry,'retryMic','retryMic',false],[compactCamera,cameraKey,'camera',!cameraOn],[compactEnd,invited?'reject':'end','hangup',false]]){
    writeAttribute(compact,'aria-label',t(key));writeAttribute(compact,'title',t(key));
    if(compact===compactMic||compact===compactCamera)writeAttribute(compact,'aria-pressed',compact===compactMic?!!state.muted:cameraOn);
    const art=glyph+':'+off;
    if(compact.dataset.art!==art){compact.dataset.art=art;compact.innerHTML=glyphSvg(glyph,off);}
   }
   if((minimized||inlineInvitation)&&panel.open)panel.close();
   if(!inlineInvitation&&!minimized&&!panel.open&&panel.isConnected){if(panel.showModal)panel.showModal();else panel.setAttribute('open','');}
   const livePeer=videoAllowed&&[...remote].find(([uid,item])=>!item.card.hidden&&!item.video.hidden&&
    others.some(p=>p.id===uid&&p.status==='joined'))?.[1];
   syncFloating(livePeer);
   if(minimized)cancelDrag();syncAudioState();syncClock();updateCompactInset();schedulePip();
   const focusControl=focusedControl==='retryMic'&&!showRetry&&showMute?'mic':focusedControl;
   if(focusControl&&doc.activeElement!==focused)panel.querySelector('[data-call-control="'+focusControl+'"]')?.focus({preventScroll:true});
   if(focusedCompactRetry&&compactRetry.hidden&&!compactMic.hidden)compactMic.focus({preventScroll:true});
  }
  let enabled=!!root.isSecureContext&&!!root.RTCPeerConnection&&!!root.navigator?.mediaDevices?.getUserMedia;
  try{
   if(enabled)manager=root.WFCallManager.create({api,invitation,
    onState:receiveState,
    onRemote:updateRemote,
    onPresence:values=>{presence=values;},
    onHistory:rows=>{historyRows=rows;displayHistory();},
    onError:code=>{if(lastState?.call){if(code==='CALL_CONNECTION_FAILED'){connectionLost=true;render();}else reportError(code);}}
   });
  }catch(_){enabled=false;}
  // Only the dedicated call renderer has this UA and signed-origin audio port.
  // Never serialize DOM, the local preview, a screen track, or other workspace data.
  let lockedCommand;
  if(manager&&nativeAudio&&root.WFMarkChatApp&&root.location.pathname==='/chat/'&&
     /(?:^|\s)WowLockedCall\/1(?:\s|$)/.test(root.navigator.userAgent)){
   let binding=null,canvas,ended=false,cameraPending=false;
   const scope=s=>JSON.stringify([s.userId,s.workspaceId,s.authGeneration,s.sessionId,s.sessionVersion,s.currentAccount?.sessionVersion]);
   const frameOf=c=>{
    const source=remote.get(c.callerId);
    const video=source?.video;
    if(c.kind!=='video'||!c.participants.some(p=>p.id===c.callerId&&p.status==='joined')||
       !source?.stream||!video||video.srcObject!==source.stream||video.readyState<2||
       !video.videoWidth||!video.videoHeight||source.stream.getVideoTracks().length!==1||!source.stream.getVideoTracks().some(track=>
        track.enabled&&!track.muted&&track.readyState==='live'&&!track.getSettings?.().displaySurface))return;
    try{
     canvas??=doc.createElement('canvas');
     const scale=Math.min(1,480/Math.max(video.videoWidth,video.videoHeight));
     const w=Math.max(1,Math.round(video.videoWidth*scale)),h=Math.max(1,Math.round(video.videoHeight*scale));
     if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
     canvas.getContext('2d',{alpha:false}).drawImage(video,0,0,w,h);
     const jpeg=canvas.toDataURL('image/jpeg',.68);
     if(jpeg.length<150000)return jpeg;
    }catch{/* A missing frame must not interrupt the audio or expose the page. */}
   };
   lockedCommand=message=>{
    const {op,eventId,callId,roomId,kind}=message||{};
    if(disposed||!['accept','sample','end','video','mic'].includes(op)||typeof eventId!=='string'||!eventId||eventId.length>160||
       !callId||!roomId||!['audio','video'].includes(kind))return null;
    const key=JSON.stringify([eventId,callId,roomId,kind]);
    if(binding&&binding.key!==key)return null;
    const c=lastState?.call,session=api.getSession?.();
    const done={callId,roomId,state:'ended',mic:false,video:false};
    if(ended)return done;
    if(!session?.authenticated||!session.userId||!session.workspaceId||!c||c.id!==callId||
       c.roomId!==roomId||c.kind!==kind||c.callerId===session.userId||
       !['ringing','active'].includes(c.status)||binding&&binding.scope!==scope(session)){
     if(!binding)return null;
     ended=true;return done;
    }
    if(binding&&(op==='end'||leaseFreshUntil>0&&root.performance.now()>=leaseFreshUntil)){
     ended=true;silenceCall();manager.finish(false).catch(()=>{});return done;
    }
    if(doc.visibilityState!=='visible'||root.WFAccountAccess?.isRevalidating?.()||!api.can?.('chat.edit'))return null;
    if(!binding){
     if(op!=='accept'||lastState.busy||!c.participants?.some(p=>p.id===session.userId&&p.status==='invited'))return null;
     binding={key,scope:scope(session)};
     answerOnce(c.id).catch(()=>{ended=true;});
    }
    const active=joinedForRoute(lastState?.call);
    if(active&&op==='mic')manager.micToggle();
    if(active&&op==='video'&&kind==='video'&&!cameraPending&&!lastState.busy){
     cameraPending=true;
     manager.cameraToggle().catch(()=>{}).finally(()=>{cameraPending=false;});
    }
    const live=tracks=>active&&!!tracks?.some(track=>track.enabled&&track.readyState==='live');
    const result={callId,roomId,state:active?'active':'joining',
     mic:!lastState.muted&&live(lastState.localStream?.getAudioTracks()),
     video:kind==='video'&&live(lastState.localStream?.getVideoTracks())};
    if(active&&op==='sample'&&kind==='video')result.frame=frameOf(c);
    return result;
   };
   root.WOWLockedCall=lockedCommand;
  }
  const showAlertOption=snapshot=>{
   for(const control of controlsContainer.querySelectorAll('[data-call-alerts]')){
    control.disabled=!!snapshot?.busy;
    control.setAttribute('aria-label',t(snapshot?.canEnable?'alerts':'alertOptions'));
    control.title=root.WFCallPushStatus?.describe(snapshot)||t('alertOptions');
    control.dataset.callAlerts=snapshot?.status||'';
   }
  };
  const unsubscribeAlerts=root.WFPush?.subscribe?.(showAlertOption);
  function controls(room,pickRecipient){
   const wrapper=doc.createElement('span');wrapper.className='wf-calling-shortcuts';
   const picker=typeof pickRecipient==='function'&&(!room||room.kind==='team');
   if(!api.can?.('chat.edit')||!picker&&(!room||!['direct','group'].includes(room.kind)))return wrapper;
   if(picker)wrapper.classList.add('wf-calling-picker');
   for(const kind of ['audio','video']){
    const key=kind==='video'?'video':'audio';
    const control=button(key,()=>{
     if(disposed||!enabled||lastState?.call||lastState?.busy)return;
     // Opening a recipient list is safe to defer. Never replay a dial or
     // microphone request when its original user gesture has expired.
     if(picker&&root.WFMarkChatApp&&root.WFAccountAccess?.isRevalidating?.())return pickRecipient(kind);
     if(!api.can?.('chat.edit'))return;
     error=null;return picker?pickRecipient(kind):manager.start(room,kind);
    },'wf-calling-start wf-calling-icon');
    control.textContent='';
    control.setAttribute('aria-label',t(key));
    control.innerHTML=glyphSvg(kind==='video'?'camera':'handset');
    const label=doc.createElement('span');label.className='wf-calling-label-text';label.textContent=t(key);control.append(label);
    control.dataset.callStart='';control.disabled=!enabled||!!lastState?.call||!!lastState?.busy;
    control.title=enabled?t(key):t('unsupported');wrapper.append(control);
   }
   const push=root.WFPush;
   if(push?.getSnapshot){
    const toggle=button('alertOptions',()=>root.WOWChatSetup?root.WOWChatSetup.open():push.getSnapshot().canEnable?push.enable():root.showPage?.('notifications'),'wf-calling-start wf-calling-icon');
    toggle.textContent='';toggle.setAttribute('aria-label',t('alerts'));toggle.title=t('alerts');
    toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4M12 2v2"/></svg>';
    const snapshot=push.getSnapshot();toggle.dataset.callAlerts=snapshot.status||'';
    toggle.setAttribute('aria-label',t(snapshot.canEnable?'alerts':'alertOptions'));toggle.disabled=!!snapshot.busy;
    toggle.title=root.WFCallPushStatus?.describe(snapshot)||t('alertOptions');wrapper.append(toggle);
   }
   return wrapper;
  }
  let historySelection=0;
  async function selectRoom(room){
   if(room&&shownRoom?.id===room.id){shownRoom=room;render();return;}
   const selection=++historySelection;
   shownRoom=room;if(!lastState?.call)error=null;historyRows=[];render();displayHistory();
   if(manager)await manager.selectRoom(room).catch(()=>{});
   else if(room&&api.can?.('chat.edit'))try{
    const result=await api.request('chat.call.history',{roomId:room.id});
    if(!disposed&&selection===historySelection&&api.can('chat.edit')&&Array.isArray(result.history)){historyRows=result.history;displayHistory();}
   }catch(_){}
  }
  let lastCallPoll=-Infinity,lastPollWall=-Infinity;
  const tick=()=>{
   if(doc.visibilityState==='visible'||lastState?.call?.status==='active'){
    lastCallPoll=root.performance.now();lastPollWall=Date.now();manager?.poll().catch(()=>{});
   }
  };
  // Android samples the retained renderer even when WebView page timers are suspended.
  const nativePulse=event=>{
   const d=event.detail;
   if(!nativeAudio||lastState?.call?.status!=='active'||d?.callId!==lastState.call.id)return;
   // Older signed clients only send callId. They may request a status read,
   // while transport recovery also requires the joined room and actor.
   if(d.roomId!==undefined||d.actorId!==undefined||d.networkChanged!==undefined){
    if(!matchesNativeCall(d))return;
    manager?.networkPulse?.(d.callId,d.networkChanged===true);
   }
   if(root.performance.now()-lastCallPoll>=3500||Date.now()-lastPollWall>=3500)tick();
  };
  const matchesNativeCall=d=>{
   const c=lastState?.call,session=api.getSession?.();
   return !!nativeAudio&&session?.authenticated===true&&c?.status==='active'&&
     d?.callId===c.id&&d.roomId===c.roomId&&d.actorId===session.userId;
  };
  const nativePresentation=event=>{
   if(!matchesNativeCall(event.detail))return;
   if(event.type==='mark-native-task-detached'){pendingAttach=null;manager.parkCamera?.();return;}
   if(event.type==='mark-native-task-attached')pendingAttach={...event.detail};
   if(doc.hidden)return;
   if(event.type==='mark-native-call-resumed'){restorePlayback();return;}
   if(event.type==='mark-native-task-attached'){
    resumeAttachment();
    restorePlayback();
   }else{minimized=false;render();}
  };
  function resumeAttachment(){
   const detail=pendingAttach;
   if(!detail||!matchesNativeCall(detail)){pendingAttach=null;return;}
   if(doc.hidden||detail.camera===true&&!mayResumeMedia())return;
   pendingAttach=null;
   manager.unparkCamera?.(detail.camera===true).catch(reason=>reportError(reason,detail.callId));
  }
  function mayResumeMedia(){
   const c=lastState?.call,session=api.getSession?.();
   return !disposed&&!doc.hidden&&c?.status==='active'&&session?.authenticated===true&&
    c.participants?.some(p=>p.id===session.userId&&p.status==='joined')&&manager?.canResumeMedia?.(c.id)!==false;
  }
  function resumePicture(unit){
   const video=unit.video,stream=unit===selfUnit?lastState.localStream:unit.stream;
   if(lastState.call.kind!=='video'||!video.isConnected||video.hidden||!video.paused||unit.card.hidden||
      !stream||video.srcObject!==stream||!stream.getVideoTracks().some(track=>track.enabled&&!track.muted&&track.readyState==='live'))return;
   // Replay the existing muted picture only. Never request capture or change the selected camera.
   video.muted=true;
   Promise.resolve(video.play()).catch(()=>{});
  }
  function restorePlayback(){
   if(!mayResumeMedia()){
    if(!doc.hidden&&lastState?.call?.status==='active')playbackPending=lastState.call.id;
    return;
   }
   playbackPending=null;
   if(!floating.hidden&&miniVideo.srcObject&&miniVideo.paused)Promise.resolve(miniVideo.play()).catch(()=>{});
   resumePicture(selfUnit);
   for(const unit of remote.values()){
    resumePicture(unit);
    // pause events can be delayed or dropped while the WebView is frozen.
    // A route accepted during a stale session stays muted until confirmation.
    const deferred=unit.deferredRoute===outputEpoch&&unit.resumeOnReturn;
    if(deferred&&unit.routeReady&&!remoteMuted&&!pausedByUser&&outputState!=='held'&&unit.audio.srcObject===unit.stream){
     unit.deferredRoute=null;unit.audio.muted=false;playIncoming(unit);continue;
    }
    const resume=unit.resumeOnReturn||unit.audioPlaying;
    unit.resumeOnReturn=false;
    if(!resume||!unit.audio.paused||!unit.routeReady||remoteMuted||pausedByUser||outputState==='held'||
       unit.audio.muted||unit.audio.srcObject!==unit.stream||!unit.stream?.getAudioTracks().some(track=>track.readyState==='live'))continue;
    unit.audioPlaying=false;syncAudioState();playIncoming(unit);
   }
  }
  // WebKit may resume its audio session after the visibility event.
  // Reuse the existing media only and respect the user's mute and output route.
  const audioSession=root.navigator?.audioSession;
  function onAudioSession(){
   if(audioSession?.state==='active')restorePlayback();
  }
  function onVisibility(){
   syncClock();
   if(!doc.hidden&&lastState?.call?.status==='active'){
    resumeAttachment();
    restorePlayback();
   }
   tick();
  }
  const presentationEvents=['mark-native-task-detached','mark-native-task-attached','mark-native-show-call','mark-native-call-resumed'];
  const nativeExpired=event=>{
   const d=event.detail,c=lastState?.call,session=api.getSession?.();
   if(nativeAudio&&c?.status==='active'&&session?.authenticated===true&&d?.callId===c.id&&
      d.roomId===c.roomId&&d.actorId===session.userId&&leaseFreshUntil>0&&root.performance.now()>=leaseFreshUntil)
    manager.finish().catch(reason=>reportError(reason,c.id));
  };
  const wake=event=>{
   const session=api.getSession?.();
   if(event.data?.type==='wf-incoming-call'&&event.data.userId===session?.userId&&event.data.workspaceId===session?.workspaceId)receiveInvitation(event.data);
  };
  const receiveInvitation=invitation=>{
   const current=lastState?.call;
   if(current&&current.id===invitation?.callId&&current.roomId===invitation.roomId){minimized=false;render();}
   else manager?.notifyInvitation(invitation).catch(()=>{});
  };
  if(manager){
   ticking=root.setInterval(tick,3500);tick();
   if(nativeAudio){for(const name of presentationEvents)root.addEventListener(name,nativePresentation);root.addEventListener('mark-native-call-pulse',nativePulse);root.addEventListener('mark-native-call-expired',nativeExpired);}
   audioSession?.addEventListener?.('statechange',onAudioSession);
   doc.addEventListener('visibilitychange',onVisibility);root.addEventListener('pageshow',onVisibility);root.addEventListener('online',tick);
   root.navigator?.serviceWorker?.addEventListener('message',wake);
  }
  render();
  function startRoom(room,kind){
   if(!enabled||lastState?.busy||lastState?.call||!api.can?.('chat.edit')||!['direct','group'].includes(room?.kind)||!['audio','video'].includes(kind))return;
   error=null;return Promise.resolve(manager.start(room,kind)).catch(reason=>reportError(reason,null));
  }
  const startPrivate=(room,kind)=>room?.kind==='direct'?startRoom(room,kind):undefined;
  return Object.freeze({controls,startRoom,startPrivate,selectRoom,timelineRows,timelineCard,renderHistoryInFeed:feedHistory,refresh:()=>manager?.poll(),
   hasActiveCall:()=>!!(lastState?.call||lastState?.busy),updateLanguage:render,receiveInvitation,
   attach(chatContainer,feed,drawAvatar,reply){
    messageCaller=reply;
    controlsContainer=chatContainer;historyContainer=feed;drawRoomAvatar=drawAvatar;chatContainer.append(history);
    return ()=>{
     if(historyContainer!==feed)return;
     feed.querySelector('[data-wf-call-history]')?.remove();
     controlsContainer=container;historyContainer=null;drawRoomAvatar=null;messageCaller=null;layout.append(history);
     selectRoom(null).catch(()=>{});
    };
   },
   dispose(){root.clearTimeout(cueTimer);sendingCue=null;if(lockedCommand&&root.WOWLockedCall===lockedCommand)delete root.WOWLockedCall;cueDialog?.close();inviteDialog?.close();stopNativeRing();if(nativeAudio?.onmessage===nativeReply)nativeAudio.onmessage=null;for(const done of nativeWait.values())done(null);root.removeEventListener('mark-native-call-route',nativeChanged);disposed=true;accountObserver.disconnect();syncFloating(null);floating.remove();holdAudio();cancelDrag();selfUnit.stopWatch?.();selfVideo.srcObject=null;for(const unit of remote.values())detachRemote(unit);remote.clear();
    if(callClock)root.clearInterval(callClock);if(pipFrame!==null)root.cancelAnimationFrame(pipFrame);layoutObserver?.disconnect();
    root.removeEventListener('resize',schedulePip);root.removeEventListener('orientationchange',schedulePip);root.visualViewport?.removeEventListener('scroll',schedulePip);root.visualViewport?.removeEventListener('resize',schedulePip);root.navigator?.mediaDevices?.removeEventListener?.('devicechange',outputChanged);
    stage.removeEventListener('pointerdown',pointerDown);stage.removeEventListener('pointermove',pointerMove);stage.removeEventListener('pointerup',pointerEnd);stage.removeEventListener('pointercancel',pointerEnd);stage.removeEventListener('lostpointercapture',pointerEnd);stage.removeEventListener('click',previewClick);stage.removeEventListener('keydown',previewKey);
    for(const name of presentationEvents)root.removeEventListener(name,nativePresentation);root.removeEventListener('mark-native-call-expired',nativeExpired);root.removeEventListener('mark-native-call-pulse',nativePulse);root.clearTimeout(endedTimer);audioSession?.removeEventListener?.('statechange',onAudioSession);doc.removeEventListener('visibilitychange',onVisibility);root.removeEventListener('pageshow',onVisibility);root.removeEventListener('online',tick);root.navigator?.serviceWorker?.removeEventListener('message',wake);ringer.dispose();unsubscribeAlerts?.();if(ticking)root.clearInterval(ticking);manager?.stop();bar.remove();updateCompactInset();historyContainer?.querySelector?.('[data-wf-call-history]')?.remove();layout.remove();}});
 }
 root.WFChatCallUI=Object.freeze({mount});
})(globalThis);
