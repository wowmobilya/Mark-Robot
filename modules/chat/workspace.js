(function(root){
  'use strict';
  const C=root.WFFileCore,H=root.WFChatCore;if(!C||!H)return;
  const {el,button,field,input,options}=C,title={en:'Chat',ar:'الدردشة',tr:'Sohbet',fr:'Discussion',ru:'Чат'};
  const words={...C.errors,
    allChats:['All','الكل','Tümü','Toutes','Все'],groups:['Groups','المجموعات','Gruplar','Groupes','Группы'],
    groupChat:['Group chat','محادثة جماعية','Grup sohbeti','Discussion de groupe','Групповой чат'],
    sent:['Sent','تم الإرسال','Gönderildi','Envoyé','Отправлено'],
    read:['Read','تمت القراءة','Okundu','Lu','Прочитано'],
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
    profile:['Chat profile','ملف الدردشة','Sohbet profili','Profil de discussion','Профиль в чате'],name:['Display name','الاسم المعروض','Görünen ad','Nom affiché','Отображаемое имя'],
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
    add:['Add member','إضافة عضو','Üye ekle','Ajouter un membre','Добавить участника'],remove:['Remove member','إزالة عضو','Üyeyi çıkar','Retirer le membre','Удалить участника'],
    ban:['Ban','حظر','Engelle','Bannir','Заблокировать'],unban:['Unban','إلغاء الحظر','Engeli kaldır','Débannir','Разблокировать'],promote:['Make moderator','تعيين مشرف','Moderatör yap','Nommer modérateur','Назначить модератором'],demote:['Remove moderator role','إلغاء الإشراف','Moderatörlüğü kaldır','Retirer le rôle','Снять роль модератора'],
    owner:['Owner','المالك','Sahip','Propriétaire','Владелец'],moderator:['Moderator','مشرف','Moderatör','Modérateur','Модератор'],member:['Member','عضو','Üye','Membre','Участник'],banned:['Banned','محظور','Engellendi','Banni','Заблокирован'],
    choose:['Choose a conversation','اختر محادثة','Bir sohbet seçin','Choisissez une conversation','Выберите беседу'],none:['No messages.','لا توجد رسائل.','Mesaj yok.','Aucun message.','Нет сообщений.'],
    older:['Older','الأقدم','Daha eski','Plus anciens','Старее'],newer:['Newer','الأحدث','Daha yeni','Plus récents','Новее'],latest:['Latest','الأخيرة','En son','Derniers','Последние'],top:['Top','الأعلى','En üst','Haut','Вверх'],
    write:['Write a message','اكتب رسالة','Mesaj yaz','Écrire un message','Написать сообщение'],send:['Send','إرسال','Gönder','Envoyer','Отправить'],attach:['Attach','إرفاق','Dosya ekle','Joindre','Прикрепить'],
    voice:['Voice note','رسالة صوتية','Sesli mesaj','Message vocal','Голосовое сообщение'],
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
    queue:['Waiting to send. Keep chat open to retry when connected.','بانتظار الإرسال. أبقِ الدردشة مفتوحة لإعادة المحاولة عند الاتصال.','Gönderim bekliyor. Bağlantı gelene kadar sohbeti açık tutun.','Envoi en attente. Gardez la discussion ouverte pour réessayer à la reconnexion.','Ожидание отправки. Оставьте чат открытым до подключения.'],
    sessionNeeded:['Sign in again to open chat.','سجّل الدخول مجدداً لفتح الدردشة.','Sohbet için yeniden giriş yapın.','Reconnectez-vous pour ouvrir la discussion.','Войдите снова, чтобы открыть чат.'],
    initFailed:['Could not open chat.','تعذّر فتح الدردشة.','Sohbet açılamadı.','Impossible d’ouvrir la discussion.','Не удалось открыть чат.'],
    roomsFailed:['Could not load conversations.','تعذّر تحميل قائمة المحادثات.','Sohbetler yüklenemedi.','Impossible de charger les discussions.','Не удалось загрузить список чатов.'],
    feedFailed:['Could not load messages.','تعذّر تحميل الرسائل.','Mesajlar yüklenemedi.','Impossible de charger les messages.','Не удалось загрузить сообщения.'],
    membersFailed:['Could not load room members.','تعذّر تحميل أعضاء الغرفة.','Oda üyeleri yüklenemedi.','Impossible de charger les membres.','Не удалось загрузить участников.'],
    retry:['Retry','إعادة المحاولة','Yeniden dene','Réessayer','Повторить'],selected:['Selected','محدد','Seçili','Sélection','Выбрано'],back:['Conversations','المحادثات','Sohbetler','Conversations','Беседы'],
    created:['Group created','تم إنشاء المجموعة','Grup oluşturuldu','Groupe créé','Группа создана'],renamed:['Group updated','تم تعديل المجموعة','Grup güncellendi','Groupe modifié','Группа изменена'],
    unread:['Unread','غير مقروءة','Okunmadı','Non lus','Не прочитано'],preview:['Preview','معاينة','Önizleme','Aperçu','Просмотр'],nextMatch:['Next match','النتيجة التالية','Sonraki sonuç','Résultat suivant','Следующее совпадение'],
    videoNote:['Record video','تسجيل فيديو','Video kaydet','Enregistrer une vidéo','Записать видео'],
    captureFailed:['Recording unavailable. You can choose an existing file.','تعذّر التسجيل. يمكنك اختيار ملف من الجهاز.','Kayıt yapılamadı. Cihazdan bir dosya seçebilirsiniz.','Enregistrement indisponible. Vous pouvez choisir un fichier.','Запись недоступна. Можно выбрать файл с устройства.'],
    cameraPreview:['Camera preview','معاينة الكاميرا','Kamera önizlemesi','Aperçu de la caméra','Предпросмотр камеры'],
    supportUnavailable:['Company support chat is unavailable.','محادثة دعم الشركة غير متاحة.','Şirket destek sohbeti kullanılamıyor.','La discussion avec le support est indisponible.','Чат поддержки компании недоступен.'],
    newMessages:['New messages','رسائل جديدة','Yeni mesajlar','Nouveaux messages','Новые сообщения'],
    moreFiles:['More files','المزيد من الملفات','Daha fazla dosya','Plus de fichiers','Ещё файлы'],
    nativeFiles:['My files','ملفاتي','Dosyalarım','Mes fichiers','Мои файлы'],
    noFiles:['No files available.','لا توجد ملفات متاحة.','Kullanılabilir dosya yok.','Aucun fichier disponible.','Нет доступных файлов.'],
    loading:['Loading…','جار التحميل…','Yükleniyor…','Chargement…','Загрузка…']
  };
  function mount({container,api,lang,params={}}){
    let language=lang||'en',me=null,rooms=[],room=null,feed=null,members=[],generation=0,feedSeq=0,roomSeq=0,alive=true,polling=false;
    let filter='',query='',before=null,stack=[],archived=false,screen='rooms',selected=new Map(),lastFeed='',roomsView='',matchAt=0;
    let roomFilter='allChats',roomSearch='',pagingView='';
    let reportedRead='0',reportingRead=null,pendingIncoming=0,unreadStart=null;
    let reply=null,editing=null,attached=null,sending=false,recording=null,requestingCapture=false,recordRequest=0,lastTyping=0,draftTimer,searchTimer,expiryTimer,written=false;
    const retrySends=new Map(),durable=new Map(),drafts=new Map(),thumbs=new Map(),inflightThumbs=new Set(),ui=C.surface(container,api,()=>language,words),{t,run,dialog}=ui;
    const edit=()=>api.can('chat.edit'),del=()=>api.can('chat.delete');
    async function req(action,data={}){
      try{return await api.request('chat.'+action,data);}
      catch(error){throw Object.assign(new Error(error?.message||'CHAT_REQUEST_FAILED'),{code:error?.code,status:error?.status,action});}
    }
    const act=(label,fn,cls)=>button(label,run(fn),cls);
    const shapes={back:'M15 18l-6-6 6-6',search:'M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',direct:'M4 5h12M4 9h9M4 13h6M14 20l2.5-.5L22 14l-2-2-5.5 5.5z',group:'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M20 8v6m-3-3h6',profile:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',archive:'M3 4h18v4H3zM5 8v12h14V8M10 12h4',voice:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-3 0h6',send:'M22 2L9 15m13-13-7 20-4-9-9-4z',attach:'M21 11l-9 9a6 6 0 0 1-8-8L14 2a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8',more:'M4 12h1m6 0h1m6 0h1'};
    function glyph(key){
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
      for(const [name,value] of Object.entries({viewBox:'0 0 24 24',width:'21',height:'21',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(name,value);
      path.setAttribute('d',shapes[key]);svg.append(path);return svg;
    }
    function iconButton(key,label,fn,cls=''){
      const b=act('',fn,'wf-chat-icon '+cls);b.title=label;b.setAttribute('aria-label',label);b.append(glyph(key));return b;
    }
    function moreTools(key,label,cls=''){
      const group=el('details',null,'wf-chat-more-tools '+cls),summary=el('summary',null,'wf-chat-icon'),menu=el('div',null,'wf-chat-more-menu');
      summary.setAttribute('aria-label',label);summary.title=label;summary.append(glyph(key));group.append(summary,menu);
      menu.onclick=e=>{if(e.target.closest('button'))group.open=false;};group.onkeydown=e=>{if(e.key==='Escape'){group.open=false;summary.focus();}};return {group,menu};
    }
    const app=el('section',null,'wf-chat'),side=el('aside',null,'wf-chat-side'),sideTools=el('div',null,'wf-chat-sidebar-tools'),roomList=el('div',null,'wf-chat-rooms'),
      main=el('section',null,'wf-chat-main'),head=el('header',null,'wf-chat-head'),browse=el('div',null,'wf-chat-browse'),selection=el('div',null,'wf-chat-selection'),
      feedBox=el('div',null,'wf-chat-feed'),paging=el('div',null,'wf-chat-paging'),indicators=el('div',null,'wf-chat-indicators'),composer=el('div',null,'wf-chat-composer'),
      status=el('div',null,'wf-chat-status'),draft=el('textarea'),draftInfo=el('div',null,'wf-chat-draft-info'),mentions=el('div',null,'wf-chat-mentions'),sendTools=el('div',null,'wf-chat-send-tools');
    status.setAttribute('role','status');indicators.setAttribute('role','status');feedBox.setAttribute('role','log');feedBox.setAttribute('aria-live','off');
    const thread=el('div',null,'wf-chat-thread'),leadingTools=el('div',null,'wf-chat-leading-tools'),trailingTools=el('div',null,'wf-chat-trailing-tools');
    draft.maxLength=8000;draft.rows=1;draft.dir='auto';app.append(side,main);side.append(sideTools,roomList);main.append(head,browse,selection,thread,indicators,composer,status);thread.append(feedBox,paging);composer.append(draftInfo,mentions,sendTools);sendTools.append(leadingTools,draft,trailingTools);container.append(app);
    const picker=el('input');picker.type='file';picker.hidden=true;composer.append(picker);
    // Calls never start automatically: only a user tap requests the microphone.
    // Owner/customer/staff identity and chat membership remain server-authoritative.
    const callUI=root.WFChatCallUI?.mount?.({container:app,historyContainer:feedBox,api,lang:()=>language,invitation:params.callId?{roomId:params.roomId,callId:params.callId}:null});
    const roomName=r=>r?.kind==='team'&&!r.name?t('team'):(r?.name||t('direct'));
    const roomKind=r=>t(r.kind==='team'?'team':r.kind==='group'?'groupChat':'direct');
    const roomNow=id=>alive&&room?.id===id;
    function fitDraft(){
      if(composer.hidden||draft.hidden||!draft.clientWidth)return;
      const pinned=feed&&nearLatest();
      draft.style.height='auto';
      draft.style.height=(draft.scrollHeight+draft.offsetHeight-draft.clientHeight)+'px';
      if(pinned)feedBox.scrollTop=feedBox.scrollHeight;
    }
    const chatPage=container.closest('#page-chat'),viewport=root.visualViewport;
    function fitKeyboard(){
      if(!alive||!chatPage||!viewport)return;
      const inset=root.innerHeight-viewport.height;
      let available='';
      if(inset>100&&viewport.scale===1&&app.contains(document.activeElement)&&document.activeElement.matches('textarea,input')){
        const height=viewport.offsetTop+viewport.height-chatPage.getBoundingClientRect().top;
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
    function closeDialogs(){for(const d of container.querySelectorAll('dialog[open]'))d.close();}
    function showScreen(value){screen=value;app.dataset.screen=screen;(screen==='rooms'?side:main).append(status);}
    function actionStatus(error){
      if(!alive)return;
      const signIn=error?.status===401||['AUTH_REQUIRED','SESSION_EXPIRED','SESSION_REVOKED'].includes(error?.code);
      if(signIn||error?.code==='ACCESS_DENIED'||error?.code==='PERMISSION_DENIED'||error?.status===403){
        if(signIn){roomSeq++;me=null;rooms=[];drafts.clear();retrySends.clear();durable.clear();thumbs.clear();}
        else if(room){drafts.delete(room.id);rooms=rooms.filter(r=>r.id!==room.id);}
        leaveRoom(false);closeDialogs();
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
    function setPreviewImage(img,request,key){
      const cached=thumbs.get(key);if(cached&&cached.until>Date.now()+3000){img.src=cached.url;return;}
      if(inflightThumbs.has(key)||inflightThumbs.size>=6)return;
      inflightThumbs.add(key);
      req('asset',request).then(h=>{if(!alive||!me||!img.isConnected)return;const url=C.authorizedUrl(h.url);thumbs.set(key,{url,until:Date.parse(h.expiresAt)});img.src=url;}).catch(()=>{}).finally(()=>inflightThumbs.delete(key));
    }
    function addAvatar(where,r){
      const face=el('span',r.emoji||Array.from(roomName(r).trim())[0]||'','wf-chat-avatar');face.dataset.kind=r.kind;face.setAttribute('aria-hidden','true');where.append(face);
      if(r.avatar||r.peer?.avatar){const img=el('img');img.alt='';img.referrerPolicy='no-referrer';face.append(img);
        queueMicrotask(()=>{if(img.isConnected)setPreviewImage(img,r.avatar?{purpose:'room',roomId:r.id}:{purpose:'profile',targetId:r.peer.id},String(r.avatar||r.peer.avatar));});}
    }
    function sideHeader(){
      const heading=el('div',null,'wf-chat-inbox-heading'),controls=el('div',null,'wf-chat-chips wf-chat-side-actions');
      heading.append(el('h3',t(archived?'archived':'rooms')),controls);sideTools.replaceChildren(heading);
      const toggle=iconButton('archive',t(archived?'rooms':'archived'),()=>{archived=!archived;roomsView='';sideHeader();drawRooms();});toggle.setAttribute('aria-pressed',String(archived));controls.append(toggle);
      if(edit()){
        controls.append(iconButton('direct',t('direct'),()=>peopleDialog('direct')));
        if(api.getSession?.()?.role!=='customer')controls.append(iconButton('group',t('group'),groupDialog));
        controls.append(iconButton('profile',t('profile'),profileDialog));
      }
      if(edit()&&callUI)sideTools.append(callUI.controls(null,pickCallRecipient));
      const search=input(roomSearch,120);search.type='search';search.placeholder=t('searchRooms');search.setAttribute('aria-label',t('searchRooms'));
      search.oninput=()=>{roomSearch=search.value;drawRooms();};
      const filters=el('div',null,'wf-chat-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label',t('rooms'));
      for(const key of ['allChats','unread','groups']){
        const choice=button(t(key),()=>{roomFilter=key;for(const b of filters.children)b.setAttribute('aria-pressed',String(b===choice));drawRooms();});
        choice.setAttribute('aria-pressed',String(key===roomFilter));filters.append(choice);
      }
      sideTools.append(search,filters);
    }
    function drawRooms(){
      const signature=JSON.stringify([rooms,rooms.filter(r=>r.last?.expiresAt&&Date.parse(r.last.expiresAt)<=Date.now()).map(r=>r.id),room?.id,language,archived,roomSearch,roomFilter]);if(roomsView===signature)return;roomsView=signature;roomList.replaceChildren();
      const needle=roomSearch.trim().toLocaleLowerCase(language);
      const matches=rooms.filter(r=>!!r.archived===archived&&
        (roomFilter!=='unread'||Number(r.unread)>0)&&(roomFilter!=='groups'||['group','team'].includes(r.kind))&&
        [roomName(r),r.peer?.name,r.peer?.username].some(value=>value&&value.toLocaleLowerCase(language).includes(needle)));
      if(!matches.length&&(needle||roomFilter!=='allChats'))roomList.append(el('p',t('noRoomMatch'),'wf-chat-empty'));
      for(const r of matches){
        const b=act('',()=>openRoom(r.id),'wf-chat-room'+(room?.id===r.id?' active':''));b.setAttribute('aria-current',room?.id===r.id?'page':'false');addAvatar(b,r);
        const description=el('span',null,'wf-chat-room-label'),last=r.last?.expiresAt&&Date.parse(r.last.expiresAt)<=Date.now()?null:r.last;
        b.dataset.unread=String(Number(r.unread)>0);
        const name=el('strong',roomName(r)),preview=el('small',last?.event?t(last.event):last?.text||(last?.attachment?t('attachment'):r.description||roomKind(r)));
        name.dir='auto';preview.dir='auto';description.append(name,preview);b.append(description);
        const meta=el('span',null,'wf-chat-room-meta'),when=new Date(last?.at||'');
        if(Number.isFinite(when.getTime())){const today=when.toDateString()===new Date().toDateString();
          const clock=el('time',new Intl.DateTimeFormat(language,today?{hour:'2-digit',minute:'2-digit'}:{month:'short',day:'numeric'}).format(when),'wf-chat-room-time');
          clock.dateTime=when.toISOString();meta.append(clock);}
        if(r.unread){const count=el('span',String(r.unread),'wf-chat-badge');count.setAttribute('aria-label',r.unread+' '+t('unread'));meta.append(count);}b.append(meta);roomList.append(b);
      }
    }
    async function refreshRooms(){
      const seq=++roomSeq;let result;
      try{result=await req('rooms');}
      catch(error){if(alive&&seq===roomSeq&&(error.code==='ACCESS_DENIED'||error.status===401||error.status===403)){
        rooms=[];drafts.clear();thumbs.clear();durable.clear();retrySends.clear();leaveRoom(false);closeDialogs();}throw error;}
      if(!alive||seq!==roomSeq)return;
      rooms=result.rooms||[];if(room){const latest=rooms.find(r=>r.id===room.id);if(!latest){leaveRoom(false);closeDialogs();}else room=latest;}
      drawRooms();
    }
    function clearTimer(){clearTimeout(draftTimer);clearTimeout(searchTimer);clearTimeout(expiryTimer);}
    function stopRecord(accept=false){
      recordRequest++;requestingCapture=false;if(!recording)return;const rec=recording;rec.accept=accept;rec.finishToken=recordRequest;clearInterval(rec.clock);clearTimeout(rec.timeout);
      if(rec.device.state!=='inactive')rec.device.stop();for(const track of rec.stream.getTracks())track.stop();recording=null;
    }
    function leaveRoom(flush=true){
      if(flush&&room&&written&&!editing)saveDraft(room.id,draft.value);
      clearTimer();stopRecord();reportedRead='0';reportingRead=null;pendingIncoming=0;unreadStart=null;generation++;feedSeq++;room=null;feed=null;members=[];before=null;stack=[];filter='';query='';lastFeed='';written=false;
      callUI?.selectRoom?.(null)?.catch?.(()=>{});selected.clear();reply=null;editing=null;attached=null;draft.value='';mentions.replaceChildren();head.replaceChildren();browse.replaceChildren();selection.replaceChildren();feedBox.replaceChildren(el('p',t('choose'),'wf-collab-empty'));
      feedBox.style.removeProperty('background-image');feedBox.dataset.wallpaper='plain';pagingView='';paging.replaceChildren();indicators.replaceChildren();composer.hidden=true;status.textContent='';showScreen('rooms');drawRooms();
    }
    function openRoom(id){
      const next=rooms.find(r=>r.id===id);if(!next){status.textContent=t('denied');return;}
      leaveRoom();room=next;callUI?.selectRoom?.(next)?.catch?.(()=>{});const current=++generation;showScreen('room');draft.value=drafts.get(id)||'';drawRoomHead();drawComposer();drawRooms();status.textContent=t('loading');
      req('members',{roomId:id}).then(r=>{if(alive&&current===generation)members=r.members||[];}).catch(e=>{if(current===generation)actionStatus(e);});
      return loadFeed(true).catch(e=>{if(current===generation)actionStatus(e);});
    }
    function drawRoomHead(){
      if(!room)return;head.replaceChildren();head.append(iconButton('back',t('back'),()=>{leaveRoom();},'wf-chat-back'));const titleBox=el('div',null,'wf-chat-room-title');addAvatar(titleBox,room);
      const identity=el('div'),name=el('h3',roomName(room));name.dir='auto';identity.append(name,el('small',roomKind(room)));titleBox.append(identity);head.append(titleBox);
      if(edit()&&callUI)head.append(room.kind==='team'?callUI.controls(room,pickCallRecipient):callUI.controls(room));
      const tools=moreTools('more',t('actions'));
      tools.menu.append(act(t('members'),membersDialog),act(t('settings'),settingsDialog),act(t('top'),()=>{feedBox.scrollTop=0;}));browse.replaceChildren();
      browse.hidden=!(filter||query);
      const find=iconButton('search',t('search'),()=>{browse.hidden=!browse.hidden;find.setAttribute('aria-expanded',String(!browse.hidden));if(!browse.hidden)search.focus();});
      find.setAttribute('aria-expanded',String(!browse.hidden));head.append(find,tools.group);
      const search=input(query,160);search.type='search';search.placeholder=t('search');search.setAttribute('aria-label',t('search'));
      search.oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>applyFilter(filter,search.value),240);};
      const f=options(['','starred','mentioned','image','video','audio','files','links'].map(k=>[k,t(k||'messages')]),filter);f.setAttribute('aria-label',t('messages'));f.onchange=()=>applyFilter(f.value,search.value);
      browse.append(search,f,act(t('nextMatch'),()=>{const matches=Array.from(feedBox.querySelectorAll('mark'));if(matches.length)matches[(matchAt++)%matches.length].scrollIntoView({block:'center'});}));
      composer.hidden=!edit();
    }
    async function applyFilter(value,search){
      filter=value;query=search;before=null;stack=[];selected.clear();lastFeed='';matchAt=0;
      try{await loadFeed();}catch(e){actionStatus(e);}
    }
    async function wallpaper(id,prefs){
      const key=prefs.wallpaperAsset;feedBox.dataset.wallpaper=prefs.wallpaper||'plain';
      if(prefs.wallpaper!=='custom'||!key){feedBox.style.removeProperty('background-image');return;}
      const cached=thumbs.get(key);
      if(cached&&cached.until>Date.now()+3000){feedBox.style.backgroundImage='url("'+cached.url+'")';return;}
      const h=await req('asset',{roomId:id,purpose:'wallpaper'});if(!roomNow(id)||feed?.prefs?.wallpaperAsset!==key)return;
      const url=C.authorizedUrl(h.url);thumbs.set(key,{url,until:Date.parse(h.expiresAt)});feedBox.style.backgroundImage='url("'+url+'")';
    }
    async function loadFeed(first=false){
      if(!room)return;const id=room.id,seq=++feedSeq;
      const result=await req('feed',{roomId:id,before,query,starred:filter==='starred',mentioned:filter==='mentioned',kind:['image','video','audio','files','links'].includes(filter)?filter:null});
      if(!roomNow(id)||seq!==feedSeq)return;first=first||!feed;const previousTail=feed?.messages.at(-1)?.id;feed=result;
      if(!result._sync?.stale)for(const m of result.messages)if(m.requestId)durable.delete(m.requestId);
      if(first&&!written&&!drafts.has(id)){draft.value=result.prefs.draft||'';fitDraft();}
      if(first&&Number(room.unread)>0){
        unreadStart=result.messages.find(m=>m.authorId!==me.id&&H.after(m.id,result.prefs.readId)&&(!m.expiresAt||Date.parse(m.expiresAt)>Date.now()))?.id||null;
      }
      const signature=JSON.stringify([result.messages,result.readByPeer,before,query,language]);
      if(lastFeed!==signature){const bottom=nearLatest(),top=feedBox.getBoundingClientRect().top;
        const anchor=!first&&!bottom&&!before&&!filter&&!query&&Array.from(feedBox.querySelectorAll('[data-msg]')).find(row=>row.getBoundingClientRect().bottom>top);
        const offset=anchor?anchor.getBoundingClientRect().top-top:0;lastFeed=signature;
        const live=new Set(result.messages.map(m=>m.id));for(const key of selected.keys())if(!live.has(key))selected.delete(key);
        if(!first&&!bottom&&!before&&!query&&!filter&&previousTail)
          pendingIncoming+=result.messages.filter(m=>m.authorId!==me.id&&H.after(m.id,previousTail)).length;
        if(first||bottom||before||query||filter)pendingIncoming=0;
        drawMessages();drawPaging();
        const marker=first&&feedBox.querySelector('.wf-chat-unread-marker');
        if(marker)feedBox.scrollTop+=marker.getBoundingClientRect().top-top;
        else if((first||bottom)&&!before&&!query&&!filter)feedBox.scrollTop=feedBox.scrollHeight;
        else if(anchor){const retained=Array.from(feedBox.querySelectorAll('[data-msg]')).find(row=>row.dataset.msg===anchor.dataset.msg);
          if(retained)feedBox.scrollTop+=retained.getBoundingClientRect().top-top-offset;}
      }
      for(const d of container.querySelectorAll('dialog[data-message-id][open]'))if(!result.messages.some(m=>m.id===d.dataset.messageId&&(!m.expiresAt||Date.parse(m.expiresAt)>Date.now())))d.close();
      clearTimeout(expiryTimer);
      const upcoming=result.messages.flatMap(m=>[Date.parse(m.expiresAt),Date.parse(m.reply?.expiresAt)]).filter(time=>time>Date.now()).sort((a,b)=>a-b)[0];
      if(upcoming&&upcoming-Date.now()<2147483647)expiryTimer=setTimeout(()=>{if(roomNow(id)){lastFeed='';drawMessages();drawRooms();}},Math.max(0,upcoming-Date.now())+1);
      drawPaging();indicators.textContent=!result._sync?.stale&&result.typing?.length?result.typing.map(p=>p.name).join(language==='ar'?'، ':', ')+' · '+t('typing'):'';
      if(!durable.size)status.textContent=result._sync?.source==='device'?[t('device'),new Date(result._sync.cachedAt).toLocaleString(language)].filter(Boolean).join(' · '):'';wallpaper(id,result.prefs).catch(()=>{});
      acknowledgeVisible();
    }
    function nearLatest(){return feedBox.scrollHeight-feedBox.scrollTop-feedBox.clientHeight<24;}
    function acknowledgeVisible(){
      if(!room||!feed||before||filter||query||root.document.hidden||feed._sync?.stale||
         !feedBox.isConnected||feedBox.clientHeight===0||!nearLatest())return;
      if(pendingIncoming){pendingIncoming=0;drawPaging();}
      const latest=feed.messages.at(-1)?.id,id=room.id;
      if(!latest||reportingRead||!H.after(latest,feed.prefs.readId)||!H.after(latest,reportedRead))return;
      const receipt={};reportingRead=receipt;
      req('read',{roomId:id,messageId:latest}).then(()=>{if(roomNow(id)&&reportingRead===receipt)reportedRead=latest;}).catch(()=>{})
        .finally(()=>{if(reportingRead===receipt)reportingRead=null;});
    }
    function toggleLatest(){const latest=paging.querySelector('.wf-chat-latest');if(latest)latest.hidden=!before&&!pendingIncoming&&nearLatest();}
    feedBox.addEventListener('scroll',()=>{acknowledgeVisible();toggleLatest();},{passive:true});
    function drawPaging(){
      const signature=JSON.stringify([!!feed?.more,before,pendingIncoming,language]);
      if(pagingView===signature){toggleLatest();return;}
      pagingView=signature;
      paging.replaceChildren();
      if(feed?.more)paging.append(act(t('older'),async()=>{stack.push(before);before=feed.messages[0].id;lastFeed='';await loadFeed();feedBox.scrollTop=feedBox.scrollHeight;}));
      if(before)paging.append(act(t('newer'),async()=>{before=stack.pop()||null;lastFeed='';await loadFeed();}));
      const latest=act(pendingIncoming?t('newMessages')+' ('+pendingIncoming+')':t('latest'),async()=>{
        if(before){before=null;stack=[];lastFeed='';await loadFeed();}
        feedBox.scrollTop=feedBox.scrollHeight;acknowledgeVisible();
      },'wf-chat-latest');
      paging.append(latest);toggleLatest();
    }
    function quote(m){return m.text||m.asset?.name||t('attachment');}
    function setReply(m){if(!edit())return;editing=null;reply=m;drawComposer();draft.focus();}
    function setEdit(m){if(!edit())return;drafts.set(room.id,draft.value);editing=m;reply=null;attached=null;draft.value=m.text;drawComposer();draft.focus();}
    function clearComposeAction(){
      if(editing)draft.value=drafts.get(room.id)||'';editing=null;reply=null;attached=null;drawComposer();
    }
    function drawSelection(){
      selection.replaceChildren();if(!selected.size)return;
      const list=Array.from(selected.values());selection.append(el('b',t('selected')+' '+list.length),act(t('cancel'),()=>{selected.clear();drawMessages();}),act(t('copy'),()=>copy(list)),act(t('star'),async()=>{
        for(const m of list)await req('star',{roomId:m.roomId,messageId:m.id,active:true});selected.clear();await loadFeed();}));
      if(edit()&&list.every(m=>m.asset?.source!=='files'))selection.append(act(t('forward'),()=>forwardDialog(list)));
      if(list.every(canDeleteMessage))selection.append(act(t('delete'),()=>checkConfirm(t('delete'),async()=>{for(const m of list)await req('delete',{roomId:m.roomId,messageId:m.id});selected.clear();await loadFeed();})));
    }
    function toggleSelect(m){if(selected.has(m.id))selected.delete(m.id);else selected.set(m.id,m);drawMessages();}
    async function copy(list){
      const text=list.map(m=>m.author+' — '+quote(m)).join('\n');
      if(root.navigator.clipboard){await root.navigator.clipboard.writeText(text);api.notify?.(t('copied'),'success');}
      else {const {body}=dialog(t('copy')),a=el('textarea');a.readOnly=true;a.value=text;body.append(a);a.select();}
    }
    async function react(m,value){await req('react',{roomId:m.roomId,messageId:m.id,emoji:m.myReaction===value?'':value});await loadFeed();}
    function drawMessages(){
      feedBox.replaceChildren();drawSelection();if(!feed)return;
      if(!feed.messages.length)feedBox.append(el('p',t('none'),'wf-collab-empty'));
      let dayKey='',previous=null;
      for(const m of feed.messages){
        if(m.expiresAt&&Date.parse(m.expiresAt)<=Date.now())continue;
        const posted=new Date(m.createdAt);
        const dayChanged=posted.toDateString()!==dayKey;
        if(Number.isFinite(posted.getTime())&&dayChanged){
          dayKey=posted.toDateString();const date=el('time',new Intl.DateTimeFormat(language,{dateStyle:'medium'}).format(posted),'wf-chat-day');
          date.dateTime=posted.toISOString();feedBox.append(date);
        }
        const unreadBoundary=m.id===unreadStart&&!before&&!query&&!filter;
        if(unreadBoundary){const divider=el('div',t('newMessages'),'wf-chat-unread-marker');feedBox.append(divider);}
        const row=el('article',null,'wf-chat-line'+(m.authorId===me.id?' own':'')+(selected.has(m.id)?' chosen':''));row.dataset.msg=m.id;
        if(m.event){previous=null;row.classList.add('system');row.append(el('small',[m.author,t(m.event),m.text].filter(Boolean).join(' · ')));feedBox.append(row);continue;}
        const delta=posted.getTime()-Date.parse(previous?.createdAt);
        row.dataset.continuation=String(!dayChanged&&!unreadBoundary&&previous?.authorId===m.authorId&&delta>=0&&delta<=300000);
        previous=m;
        const bubble=el('div',null,'wf-chat-bubble'),by=el('div',null,'wf-chat-by');by.append(el('b',m.author));
        if(m.forwarded)by.append(el('small',t('forwarded')));by.append(act('⋯',()=>messageMenu(m),'wf-chat-menu'));by.lastChild.setAttribute('aria-label',t('actions'));bubble.append(by);
        if(m.reply&&(!m.reply.expiresAt||Date.parse(m.reply.expiresAt)>Date.now())){const q=act(m.reply.author+' · '+(m.reply.text||t('attachment')),async()=>{
          const here=Array.from(feedBox.querySelectorAll('[data-msg]')).find(n=>n.dataset.msg===m.reply.id);
          if(here){here.scrollIntoView({block:'center'});return;}stack.push(before);before=String(BigInt(m.reply.id)+1n);lastFeed='';await loadFeed();},'wf-chat-quote');bubble.append(q);}
        if(m.text){const p=el('p');p.dir='auto';for(const part of H.parts(m.text,query))p.append(part.match?el('mark',part.value):root.document.createTextNode(part.value));bubble.append(p);}
        if(filter==='links'){for(const href of H.links(m.text)){const a=el('a',href);a.href=href;a.target='_blank';a.rel='noopener noreferrer nofollow';bubble.append(a);}}
        if(m.asset){
          const kind=['image','video','audio','pdf'].includes(m.asset.kind)?m.asset.kind:'files';
          const symbol={image:'▧',video:'▶',audio:'◉',pdf:'▤',files:'▣'}[kind];
          const fileButton=act(symbol+'  '+m.asset.name+' · '+C.humanBytes(m.asset.bytes,language),()=>openAsset(m),'wf-chat-file wf-chat-file-'+kind);
          fileButton.setAttribute('aria-label',m.asset.name+' · '+t('play'));bubble.append(fileButton);
        }
        const meta=el('footer'),time=el('time',posted.toLocaleTimeString(language,{hour:'2-digit',minute:'2-digit'}));
        if(Number.isFinite(posted.getTime()))time.dateTime=posted.toISOString();meta.append(time);
        if(m.editedAt)meta.append(el('small',t('edited')));if(m.starred){const star=el('small','★');star.setAttribute('aria-label',t('starred'));meta.append(star);}
        if(m.authorId===me.id){const read=!H.after(m.id,feed.readByPeer),receipt=el('span',read?'✓✓':'✓','wf-chat-receipt');
          receipt.dataset.read=String(read);receipt.title=t(read?(room.kind==='direct'?'read':'readInGroup'):'sent');
          receipt.setAttribute('role','img');receipt.setAttribute('aria-label',receipt.title);meta.append(receipt);}
        for(const [e,n] of Object.entries(m.reactions||{}))meta.append(act(e+' '+n,()=>edit()?react(m,e):infoDialog(m)));bubble.append(meta);row.append(bubble);feedBox.append(row);
        let start=null,lastTap=0,hold=null,held=false;
        const clearHold=()=>{if(hold!==null){clearTimeout(hold);hold=null;}};
        bubble.onpointerdown=e=>{
          if(e.target.closest('button,a'))return;
          held=false;start={x:e.clientX,y:e.clientY};
          if(e.pointerType!=='mouse')hold=setTimeout(()=>{
            hold=null;if(start&&!selected.has(m.id)){held=true;toggleSelect(m);}
          },550);
        };
        bubble.onpointermove=e=>{if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>14)clearHold();};
        bubble.onpointercancel=()=>{clearHold();start=null;};
        bubble.oncontextmenu=e=>{if(!e.target.closest('button,a')){e.preventDefault();clearHold();start=null;toggleSelect(m);}};
        bubble.onpointerup=e=>{clearHold();if(held){held=false;start=null;return;}if(!start)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;
          if(Math.abs(dx)>65&&Math.abs(dy)<36){setReply(m);return;}
          if(Math.abs(dx)<8&&Math.abs(dy)<8){if(selected.size)toggleSelect(m);else if(Date.now()-lastTap<320&&edit()){run(()=>react(m,'❤️'))();lastTap=0;return;}lastTap=Date.now();}};
      }
      callUI?.renderHistoryInFeed?.();
    }
    function canEditMessage(m){return edit()&&m.authorId===me.id&&!m.forwarded&&(room.role!=='member'||Date.now()-Date.parse(m.createdAt)<=1800000);}
    function canDeleteMessage(m){return del()&&!m.event&&(room.role!=='member'||(m.authorId===me.id&&Date.now()-Date.parse(m.createdAt)<=3600000));}
    function messageMenu(m){
      const {d,body}=dialog(t('actions')),actions=el('div',null,'wf-chat-menu-actions');
      const item=(label,fn)=>actions.append(act(t(label),async()=>{d.close();await fn();}));
      if(edit()){const box=el('div',null,'wf-chat-chips');for(const emoji of H.reactions)box.append(act(emoji,async()=>{await react(m,emoji);d.close();}));body.append(box);
        item('reply',()=>setReply(m));if(m.asset?.source!=='files')item('forward',()=>forwardDialog([m]));}
      item('copy',()=>copy([m]));item(m.starred?'unstar':'star',async()=>{await req('star',{roomId:m.roomId,messageId:m.id,active:!m.starred});await loadFeed();});
      item('info',()=>infoDialog(m));item('select',()=>toggleSelect(m));
      if(root.navigator.share)item('share',()=>m.asset?openAsset(m):root.navigator.share({text:m.text}));
      if(canEditMessage(m))item('edit',()=>setEdit(m));
      item('hide',()=>checkConfirm(t('hide'),async()=>{await req('hide',{roomId:m.roomId,messageId:m.id});await loadFeed();}));
      if(canDeleteMessage(m))item('delete',()=>checkConfirm(t('delete'),async()=>{await req('delete',{roomId:m.roomId,messageId:m.id});await loadFeed();}));
      body.append(actions);
    }
    async function infoDialog(m){
      const {d,body}=dialog(t('info')),r=await req('info',{roomId:m.roomId,messageId:m.id});if(!d.open||!roomNow(m.roomId))return;
      body.append(el('h3',t('seen')));for(const p of r.readers)body.append(el('p',p.name+' · '+new Date(p.at).toLocaleString(language)));
      if(!r.readers.length)body.append(el('p','—'));body.append(el('h3',t('reactions')));for(const p of r.reactions)body.append(el('p',p.emoji+' '+p.name));if(!r.reactions.length)body.append(el('p','—'));
    }
    function forwardDialog(messages){
      const {d,body}=dialog(t('forward')),roomChoice=options(rooms.map(r=>[r.id,roomName(r)]),rooms.find(r=>r.id!==room?.id)?.id||room?.id);
      const jobs=messages.map(m=>({m,key:root.crypto.randomUUID(),sent:false}));let destination;
      const send=act(t('forward'),async()=>{send.disabled=true;destination=destination||roomChoice.value;roomChoice.disabled=true;
        try{for(const job of jobs){if(job.sent)continue;const ack=await req('forward',{roomId:destination,sourceRoomId:job.m.roomId,messageId:job.m.id,requestId:job.key});if(ack.queued)durable.set(job.key,{roomId:destination,text:quote(job.m)});job.sent=true;}
          d.close();selected.clear();await refreshRooms();await loadFeed();
        }finally{send.disabled=false;}},'wf-collab-primary');body.append(field(t('rooms'),roomChoice),send);
    }
    async function openAsset(m){
      const {d,body}=dialog(m.asset.name),id=m.roomId;
      d.dataset.messageId=m.id;
      const h=await req('asset',{roomId:id,messageId:m.id}),blob=await C.downloadBlob(h,ui.signal);
      if(!roomNow(id)||!d.open)return;const url=URL.createObjectURL(blob);let media;
      d.addEventListener('close',()=>{if(media){media.removeAttribute('src');if(typeof media.load==='function')media.load();}URL.revokeObjectURL(url);},{once:true});
      if(m.expiresAt){const ms=Date.parse(m.expiresAt)-Date.now();if(ms<=0){d.close();return;}if(ms<2147483647){const timer=setTimeout(()=>d.close(),ms);d.addEventListener('close',()=>clearTimeout(timer),{once:true});}}
      const tag=({image:'img',video:'video',audio:'audio',pdf:'iframe'})[m.asset.kind];
      if(tag){media=el(tag,null,'wf-chat-media');media.referrerPolicy='no-referrer';
        if(tag==='img')media.alt=m.asset.name;else if(tag==='iframe'){media.setAttribute('sandbox','');media.title=m.asset.name;}else {media.controls=true;media.preload='metadata';}
        media.src=url;body.append(media);
        if(tag==='img'||tag==='video')body.append(act(t('fullscreen'),async()=>{if(media.requestFullscreen)await media.requestFullscreen();else d.classList.toggle('expanded');}));
        if(tag==='audio'||tag==='video'){const speed=options(['0.75','1','1.25','1.5','2'].map(x=>[x,x+'×']),'1');speed.onchange=()=>{media.playbackRate=Number(speed.value);};body.append(field(t('speed'),speed));}
      }
      body.append(act(t('download'),()=>C.save(blob,m.asset.name)));
      const file=new File([blob],m.asset.name,{type:h.mime});if(root.navigator.canShare?.({files:[file]}))body.append(act(t('share'),()=>root.navigator.share({files:[file]})));
    }
    async function uploadFile(purpose,file,roomId,requestId=root.crypto.randomUUID()){
      if(!file?.size||file.size>C.maxBytes)throw Error('MEDIA_TOO_LARGE');
      const data=await C.base64(file);if(!alive)throw Error('ACCESS_DENIED');
      const value=await req('upload',{purpose,roomId,requestId,name:C.baseName(file.name),mime:file.type,data});return value.asset;
    }
    function avatarInput(label,current){
      const control=el('input');control.type='file';control.accept='image/png,image/jpeg,image/webp,image/gif,image/avif';
      const box=el('div',null,'wf-chat-avatar-control'),reset=el('input');reset.type='checkbox';box.append(field(label,control));
      if(current)box.append(field(t('removePhoto'),reset));
      return {box,id:async(purpose,id)=>control.files?.[0]?(await uploadFile(purpose,control.files[0],id)).id:reset.checked?null:current};
    }
    function profileDialog(){
      const {d,body}=dialog(t('profile')),n=input(me.name,100),s=input(me.status,160),photo=avatarInput(t('photo'),me.avatar);
      if(me.avatar){const img=el('img',null,'wf-chat-profile-image');img.alt=me.name;body.append(img);setPreviewImage(img,{purpose:'profile',targetId:me.id},me.avatar);}
      const save=act(t('save'),async()=>{save.disabled=true;try{const r=await req('profile',{name:n.value,status:s.value,assetId:await photo.id('profile')});me=r.me;d.close();await refreshRooms();await loadFeed();}finally{save.disabled=false;}},'wf-collab-primary');
      body.append(field(t('name'),n),field(t('status'),s),photo.box,save);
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
    function pickCallRecipient(kind){
      if(!alive||!me||!edit()||!callUI||callUI.hasActiveCall?.())return;
      const {d,body}=dialog(t('chooseCallPeer')),scope=generation,label=t(kind==='video'?'videoCall':'audioCall');
      let opening=false;
      personSearch(body,async person=>{
        if(opening||!d.open||!alive||generation!==scope||!edit()||person.id===me.id)return;
        opening=true;
        try{
          const result=await req('direct',{targetId:person.id});
          if(!d.open||!alive||scope!==generation)return;
          await refreshRooms();
          const direct=rooms.find(r=>r.id===result.roomId&&r.kind==='direct'&&r.peer?.id===person.id);
          if(!d.open||!alive||scope!==generation||!edit())return;
          if(!direct)throw Object.assign(Error('ACCESS_DENIED'),{code:'ACCESS_DENIED'});
          d.close();await openRoom(direct.id);
          if(!roomNow(direct.id)||!edit()||callUI.hasActiveCall?.())return;
          const confirm=dialog(label+' · '+roomName(direct));
          confirm.body.append(act(label,()=>{
            confirm.d.close();if(roomNow(direct.id)&&edit())return callUI.startPrivate(direct,kind);
          },'wf-collab-primary'));
        }finally{opening=false;}
      },new Set([me.id]),false,true,me.owner===true||me.role==='owner'||api.getSession?.()?.role==='owner'?'noCallOwner':'noCallPeer');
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
      const go=act(t('newGroup'),async()=>{if(!n.value.trim()){n.focus();return;}go.disabled=true;
        try{const r=await req('group',{name:n.value,description:description.value,emoji:emoji.value,members:[...picked]});d.close();await refreshRooms();await openRoom(r.roomId);}finally{go.disabled=false;}},'wf-collab-primary');
      body.append(go);
    }
    async function membersDialog(){
      if(!room)return;const id=room.id,{d,body}=dialog(t('members')),r=await req('members',{roomId:id});if(!roomNow(id)||!d.open)return;
      members=r.members||[];const manager=edit()&&room.kind!=='direct'&&['moderator','owner'].includes(room.role);
      if(manager)body.append(act(t('add'),()=>{d.close();peopleDialog('add');}));
      for(const p of members){const row=el('div',null,'wf-chat-person'),label=el('span');label.append(el('b',p.name),el('small','@'+p.username+' · '+t(p.state==='banned'?'banned':p.role)+(p.status?' · '+p.status:'')));
        if(p.avatar){const img=el('img',null,'wf-chat-person-avatar');img.alt='';row.append(img);queueMicrotask(()=>setPreviewImage(img,{purpose:'profile',targetId:p.id},p.avatar));}
        row.append(label);body.append(row);
        if(manager&&p.id!==me.id&&p.role!=='owner'&&(room.role==='owner'||p.role!=='moderator')){
          const actions=p.state==='banned'?['unban']:['remove','ban',...(room.role==='owner'?[p.role==='moderator'?'demote':'promote']:[])];
          const op=options([['','⋯'],...actions.map(v=>[v,t(v)])],'');op.setAttribute('aria-label',t('manage')+' '+p.name);
          op.onchange=()=>{const value=op.value;op.value='';if(value)checkConfirm(t(value)+' · '+p.name,async()=>{await req('member',{roomId:id,targetId:p.id,operation:value});d.close();await membersDialog();await loadFeed();});};row.append(op);
        }}
    }
    function manageDialog(){
      const r=room,{d,body}=dialog(t('manage')),n=input(roomName(r),100),desc=input(r.description||'',500),emoji=input(r.emoji||'',16),photo=avatarInput(t('photo'),r.avatar);
      const save=act(t('save'),async()=>{if(!n.value.trim()){n.focus();return;}save.disabled=true;
        try{await req('room.update',{roomId:r.id,name:n.value,description:desc.value,emoji:emoji.value,assetId:await photo.id('room',r.id)});d.close();await refreshRooms();drawRoomHead();await loadFeed();}finally{save.disabled=false;}},'wf-collab-primary');
      body.append(field(t('groupName'),n),field(t('description'),desc),field(t('icon'),emoji),photo.box,save);
      if(r.kind==='group'&&r.role==='owner'&&del())body.append(act(t('deleteGroup'),()=>checkConfirm(t('deleteGroup'),async()=>{await req('room.delete',{roomId:r.id});closeDialogs();leaveRoom(false);await refreshRooms();}),'wf-collab-danger'));
    }
    function settingsDialog(){
      if(!room||!feed)return;const id=room.id,{d,body}=dialog(t('settings')),prefs=feed.prefs;
      const mute=el('input'),archive=el('input');mute.type=archive.type='checkbox';mute.checked=prefs.muted;archive.checked=prefs.archived;
      const wp=options(['plain','warm','cool','custom'].map(k=>[k,t(k)]),prefs.wallpaper),picture=el('input');picture.type='file';picture.accept='image/png,image/jpeg,image/gif,image/webp,image/avif';
      wp.onchange=()=>picture.hidden=wp.value!=='custom';picture.hidden=wp.value!=='custom';
      const expire=options([['off',t('off')],['24h',t('day')],['7d',t('week')],['30d',t('month')]],prefs.disappearing);
      body.append(field(t('muted'),mute),field(t('archived'),archive),field(t('disappearing'),expire),field(t('wallpaper'),wp),picture);
      const save=act(t('save'),async()=>{save.disabled=true;try{
        const data={roomId:id,muted:mute.checked,archived:archive.checked,disappearing:expire.value,wallpaper:wp.value};
        if(wp.value==='custom'){data.assetId=picture.files?.[0]?(await uploadFile('wallpaper',picture.files[0],id)).id:prefs.wallpaperAsset;if(!data.assetId){picture.focus();return;}}
        await req('prefs',data);d.close();await refreshRooms();await loadFeed();}finally{save.disabled=false;}},'wf-collab-primary');body.append(save);
      if(edit()&&room.kind!=='direct'&&['owner','moderator'].includes(room.role))body.append(act(t('manage'),()=>{d.close();manageDialog();}));
      body.append(act(t('clear'),()=>checkConfirm(t('clearAsk'),async()=>{await req('clear',{roomId:id});drafts.delete(id);draft.value='';reply=null;editing=null;attached=null;d.close();await loadFeed();await refreshRooms();drawComposer();}),'wf-collab-danger'));
    }
    const draftWrites=new Map();
    function saveDraft(id,text){
      if(!edit()||!alive)return Promise.resolve();drafts.set(id,text);
      const pending=(draftWrites.get(id)||Promise.resolve()).catch(()=>{}).then(()=>alive?req('draft',{roomId:id,text}):undefined);
      draftWrites.set(id,pending);pending.catch(()=>{}).finally(()=>{if(draftWrites.get(id)===pending)draftWrites.delete(id);});return pending;
    }
    function pendingStatus(){if(durable.size)status.textContent=t('queued')+' ('+durable.size+')';}
    function attach(file){
      if(!file)return;if(!file.size||file.size>C.maxBytes){ui.notice(Error('MEDIA_TOO_LARGE'));return;}
      attached={file,requestId:root.crypto.randomUUID(),serverId:null};editing=null;drawComposer();
    }
    async function chooseNativeFile(){
      if(!room||!edit()||!api.can('files.view')||!api.can('files.export'))return;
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
          if(!roomNow(id)||!edit()||!api.can('files.export'))return;
          attached={nativeId:f.id,file:{name:f.name,size:f.bytes,type:f.mime},requestId:root.crypto.randomUUID()};editing=null;d.close();drawComposer();
        }));
        offset+=files.length;more.hidden=!files.length||offset>=result.count;
      }
      search.oninput=()=>{sequence++;clearTimeout(timer);timer=setTimeout(()=>run(()=>load())(),180);};
      d.addEventListener('close',()=>{clearTimeout(timer);sequence++;},{once:true});await load();
    }
    function drawComposer(){
      composer.hidden=!room||!edit();if(composer.hidden)return;draft.placeholder=t('write');draft.setAttribute('aria-label',t('write'));draft.disabled=sending;
      draft.hidden=!!recording;
      draftInfo.replaceChildren();if(editing||reply||attached){
        if(editing||reply)draftInfo.append(el('span',t(editing?'edit':'reply')+' · '+quote(editing||reply).slice(0,130)));
        if(attached){draftInfo.append(el('span',attached.file.name+' · '+C.humanBytes(attached.file.size,language)));
          const kind=attached.file.type.split('/')[0],tag={audio:'audio',video:'video',image:'img'}[kind];
          if(tag&&!attached.nativeId)draftInfo.append(act(t('preview'),()=>{const {d,body}=dialog(attached.file.name),media=el(tag,null,'wf-chat-media'),url=URL.createObjectURL(attached.file);
            if(tag==='img')media.alt=attached.file.name;else media.controls=true;media.src=url;body.append(media);
            d.addEventListener('close',()=>{media.removeAttribute('src');if(typeof media.load==='function')media.load();URL.revokeObjectURL(url);},{once:true});}));}
        draftInfo.append(act(t('cancel'),clearComposeAction));
      }
      if(recording?.kind==='video'){
        const preview=el('video',null,'wf-chat-camera-preview');preview.muted=true;preview.autoplay=true;preview.playsInline=true;preview.setAttribute('aria-label',t('cameraPreview'));preview.srcObject=recording.stream;draftInfo.append(preview);
      }
      leadingTools.replaceChildren();trailingTools.replaceChildren();
      const attachmentMenu=moreTools('attach',t('attach'),'wf-chat-attachments');
      if(!recording&&!requestingCapture){
        leadingTools.append(attachmentMenu.group);attachmentMenu.menu.append(act(t('attach'),()=>picker.click()));
        if(api.can('files.view')&&api.can('files.export'))attachmentMenu.menu.append(act(t('nativeFiles'),chooseNativeFile));
        const emoji=options([['',t('emoji')],...H.reactions.map(e=>[e,e])],'');emoji.setAttribute('aria-label',t('emoji'));attachmentMenu.menu.append(emoji);
        emoji.onchange=()=>{if(emoji.value){draft.setRangeText(emoji.value,draft.selectionStart,draft.selectionEnd,'end');emoji.value='';attachmentMenu.group.open=false;draft.dispatchEvent(new Event('input'));draft.focus();}};
      }
      if(recording){const time=el('span',t('recording'),'wf-chat-record-time');trailingTools.append(time,act(t(recording.kind==='audio'?'sendVoice':'stop'),()=>{stopRecord(true);drawComposer();}),act(t('cancel'),()=>{stopRecord();drawComposer();}));}
      else if(root.navigator.mediaDevices?.getUserMedia&&root.MediaRecorder&&!attached&&!editing&&!sending){
        for(const [kind,label] of [['audio','voice'],['video','videoNote']]){
          const recordButton=kind==='audio'?iconButton('voice',t(label),()=>startRecord(kind)):act(t(label),()=>startRecord(kind));recordButton.disabled=requestingCapture;(kind==='audio'?trailingTools:attachmentMenu.menu).append(recordButton);
        }
      }
      if(!recording){const sendBtn=iconButton('send',t(editing?'save':'send'),send,'wf-collab-primary');sendBtn.disabled=sending||requestingCapture;trailingTools.append(sendBtn);}
      if(durable.size&&api.syncNow)draftInfo.append(act(t('retry'),async()=>{await api.syncNow();await loadFeed();}));
      fitDraft();
    }
    async function startRecord(kind='audio'){
      if(requestingCapture||recording||attached||editing||sending||!room||!edit())return;
      const id=room.id,scope=generation,capture=++recordRequest,isVideo=kind==='video';
      let stream;requestingCapture=true;drawComposer();
      try{
        stream=await root.navigator.mediaDevices.getUserMedia({audio:true,video:isVideo?{
          facingMode:{ideal:'user'},width:{ideal:640,max:960},height:{ideal:360,max:540},frameRate:{ideal:15,max:24}
        }:false});
        if(!roomNow(id)||scope!==generation||capture!==recordRequest||attached||editing||root.document.hidden)return;
        const mime=H.recorderType(root.MediaRecorder,kind),device=new root.MediaRecorder(stream,{
          ...(mime?{mimeType:mime}:{}),audioBitsPerSecond:64000,...(isVideo?{videoBitsPerSecond:650000}:{})
        });
        const rec={device,stream,kind,started:Date.now(),accept:false,parts:[],bytes:0};recording=rec;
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
          if(!rec.accept||rec.finishToken!==recordRequest||rec.oversize||!roomNow(id)||scope!==generation||attached||!edit())return;
          if(!rec.parts.length){status.textContent=t('captureFailed');return;}
          const type=(device.mimeType||mime||rec.parts[0].type).split(';')[0];
          if(!type.startsWith(kind+'/')){status.textContent=t('captureFailed');return;}
          const extension=type.includes('mp4')?(isVideo?'mp4':'m4a'):type.includes('ogg')?'ogg':'webm';
          const file=new File(rec.parts,(isVideo?'video':'voice')+'-'+Date.now()+'.'+extension,{type});
          attach(file);
          // The finish button commits a voice note without asking for Send again.
          // Video retains the preview-before-send workflow.
          if(!isVideo&&roomNow(id)&&attached?.file===file)send().catch(actionStatus);
        };
        device.onerror=()=>{if(recording===rec){stopRecord();drawComposer();status.textContent=t('captureFailed');}};
        device.start(500);requestingCapture=false;drawComposer();
        rec.clock=setInterval(()=>{const d=sendTools.querySelector('.wf-chat-record-time');if(d)d.textContent=t('recording')+' '+Math.floor((Date.now()-rec.started)/1000)+' s';},500);
        rec.timeout=setTimeout(()=>{if(recording===rec){stopRecord(true);drawComposer();}},isVideo?60000:180000);
      }catch{
        if(recording&&recording.stream===stream)stopRecord();
        if(roomNow(id)&&scope===generation)status.textContent=t('captureFailed');
      }finally{
        if(stream&&recording?.stream!==stream)for(const track of stream.getTracks())track.stop();
        if(capture===recordRequest){requestingCapture=false;if(alive)drawComposer();}
      }
    }
    async function send(){
      if(sending||!room||!edit()||recording||requestingCapture)return;const id=room.id,text=draft.value.trim(),editMessage=editing,attachment=attached;
      if(!text&&!attachment&&!editMessage?.asset)return;clearTimeout(draftTimer);sending=true;drawComposer();
      try{
        await draftWrites.get(id)?.catch(()=>{});
        if(editMessage){await req('edit',{roomId:id,messageId:editMessage.id,text});}
        else {
          const signature=JSON.stringify([text,reply?.id,attachment?.requestId]),prior=retrySends.get(id);
          const requestId=attachment?.requestId||(prior?.signature===signature?prior.requestId:root.crypto.randomUUID());
          retrySends.set(id,{signature,requestId});
          const payload={roomId:id,text,requestId,replyId:reply?.id||null};
          if(attachment?.nativeId)payload.fileId=attachment.nativeId;
          else if(attachment)Object.assign(payload,{name:C.baseName(attachment.file.name),mime:attachment.file.type,data:await C.base64(attachment.file)});
          const receipt=await req(attachment&&!attachment.nativeId?'sendFile':'send',payload);retrySends.delete(id);
          if(receipt.queued)durable.set(payload.requestId,{roomId:id,text:text||attachment?.file.name});
        }
        if(roomNow(id)){draft.value=editMessage?(drafts.get(id)||''):'';if(!editMessage)drafts.delete(id);reply=null;editing=null;attached=null;written=false;mentions.replaceChildren();}
        await refreshRooms();if(roomNow(id)){before=null;stack=[];await loadFeed();feedBox.scrollTop=feedBox.scrollHeight;}
      }finally{sending=false;if(alive){drawComposer();pendingStatus();}}
    }
    draft.oninput=()=>{
      fitDraft();
      if(!room||sending)return;written=true;const id=room.id;
      if(!editing){drafts.set(id,draft.value);clearTimeout(draftTimer);draftTimer=setTimeout(()=>saveDraft(id,draft.value),550);}
      if(Date.now()-lastTyping>3200){lastTyping=Date.now();req('typing',{roomId:id,typing:!!draft.value}).catch(()=>{});}
      mentions.replaceChildren();const prefix=draft.value.slice(0,draft.selectionStart),tag=/(?:^|\s)@([\p{L}\p{N}_.-]*)$/u.exec(prefix);if(!tag)return;
      for(const m of members.filter(p=>p.id!==me.id&&p.state==='active'&&(p.username.toLowerCase().startsWith(tag[1].toLowerCase())||p.name.toLowerCase().includes(tag[1].toLowerCase()))).slice(0,6)){
        mentions.append(act('@'+m.username+' · '+m.name,()=>{const end=draft.selectionStart;draft.setRangeText('@'+m.username+' ',end-tag[1].length-1,end,'end');draft.dispatchEvent(new Event('input'));draft.focus();}));}
    };
    draft.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();run(send)();}};
    picker.onchange=()=>{attach(picker.files?.[0]);picker.value='';};
    async function poll(){
      if(polling||!alive||root.document.hidden||!me)return;polling=true;
      try{await refreshRooms();await loadFeed();await callUI?.refresh?.();pendingStatus();}
      catch(e){actionStatus(e);}finally{polling=false;}
    }
    async function init(){
      try{const r=await req('init');if(!alive)return;me=r.me;}
      catch(e){if(!['NETWORK','OFFLINE_NOT_CACHED'].includes(e?.code))throw e;me=api.getSession?.()?.currentAccount;if(!me)throw e;}
      await refreshRooms();if(!alive)return;await callUI?.refresh?.();
      if(params.ownerSupport===true){
        const support=rooms.find(r=>r.kind==='direct'&&r.peer?.owner===true);
        if(support)await openRoom(support.id);
        else status.textContent=t('supportUnavailable');
        return;
      }
      if(params.roomId&&H.validRoom(params.roomId)){
        await openRoom(params.roomId);
        const target=params.messageId;
        if(roomNow(params.roomId)&&typeof target==='string'&&/^[1-9]\d{0,18}$/.test(target)&&BigInt(target)<=9223372036854775807n){
          const find=()=>Array.from(feedBox.querySelectorAll('[data-msg]')).find(row=>row.dataset.msg===target);
          let row=find();
          if(!row&&BigInt(target)<9223372036854775807n){
            stack.push(before);before=String(BigInt(target)+1n);lastFeed='';await loadFeed();
            if(roomNow(params.roomId))row=find();
          }
          row?.scrollIntoView({block:'center'});
        }
        return;
      }
      if(root.matchMedia?.('(min-width: 720px) and (min-height: 501px), (min-width: 951px)').matches&&rooms.length)await openRoom(rooms.find(x=>!x.archived)?.id||rooms[0].id);
    }
    const stopCapture=()=>{if(recording||requestingCapture){stopRecord();drawComposer();}};
    const resume=()=>{if(root.document.hidden)stopCapture();else poll();};
    api.listOutbox?.().then(rows=>{if(!alive)return;for(const item of rows)if(item.requestId&&['chat.send','chat.sendFile','chat.forward'].includes(item.action)&&item.status==='pending')durable.set(item.requestId,{roomId:item.roomId});pendingStatus();}).catch(()=>{});
    const offReceipts=api.subscribeReceipts?.(receipt=>{
      if(!alive||!receipt?.requestId||!['chat.send','chat.sendFile','chat.forward'].includes(receipt.action))return;
      durable.delete(receipt.requestId);if(receipt.status==='posted'){poll();}else ui.notice({code:receipt.errorCode||'CONFLICT'});
    });
    sideHeader();leaveRoom(false);init().catch(actionStatus);
    let lastConnection=String(root.navigator.onLine);
    const unsubscribe=api.subscribeConnection?.(state=>{const marker=String(state?.online??state?.connection??state?.status??root.navigator.onLine);
      if(marker!==lastConnection){lastConnection=marker;if(alive&&me)poll();}});
    const clock=setInterval(poll,4400);root.addEventListener('online',resume);root.addEventListener('pagehide',stopCapture);root.document.addEventListener('visibilitychange',resume);
    return {dispose(){alive=false;unsubscribe?.();offReceipts?.();generation++;clearInterval(clock);clearTimer();stopRecord();root.removeEventListener('online',resume);root.removeEventListener('pagehide',stopCapture);root.document.removeEventListener('visibilitychange',resume);
      viewport?.removeEventListener('resize',fitKeyboard);viewport?.removeEventListener('scroll',fitKeyboard);root.removeEventListener('resize',fitDraft);chatPage?.style.removeProperty('--wf-chat-keyboard-space');
      callUI?.dispose?.();retrySends.clear();durable.clear();drafts.clear();thumbs.clear();members=[];rooms=[];feed=null;me=null;selected.clear();ui.dispose();app.remove();},
      updateLanguage(value){language=value;callUI?.updateLanguage?.();lastFeed='';roomsView='';sideHeader();drawRooms();if(room){drawRoomHead();drawMessages();drawPaging();drawComposer();}else leaveRoom(false);},
      hasUnsavedChanges:()=>!!(recording||attached||sending||written||callUI?.hasActiveCall?.())};
  }
  const definition={id:'chat',title,permission:'chat.view',icon:'message-circle',mount,openRoom:id=>H.validRoom(id)&&root.WFModules?.open('chat',{roomId:id})};
  root.WFChat=definition;root.WFModules?.register(definition);
})(globalThis);
