/* One private activity view and a minimal public score board, shared across WOW apps. */
(function(root){
  'use strict';
  const doc=root.document;
  // Only the mounted Chat workspace resolves private image handles. Neither
  // the standings response nor a URL supplied by a row is an image source.
  let avatarSource=null;
  function bindChatAvatars(load){
    const source={load,stop:new AbortController()};
    avatarSource?.stop.abort();avatarSource=source;
    return ()=>{source.stop.abort();if(avatarSource===source)avatarSource=null;};
  }
  const copy={
    moreWorkers:'عرض المزيد من الأسماء|Show more people|Daha fazla kişi göster|Afficher plus de personnes|Показать больше участников',
    standings:'الترتيب|Standings|Sıralama|Classement|Рейтинг',
    mine:'ملفي|My profile|Profilim|Mon profil|Мой профиль',
    myDetails:'التفاصيل والسجل|Details & history|Ayrıntılar ve geçmiş|Détails et historique|Детали и история',
    availablePoints:'نقاطي المتاحة|Available points|Kullanılabilir puan|Points disponibles|Свободные баллы',
    bestReward:'أعلى مكافأة متاحة|Top reward available|En yüksek ödül|Prime disponible|Доступная награда',
    requestedReward:'طلبك مع الراتب|Requested for payday|Maaşla talep edilen|Demandé avec la paie|Заявка к зарплате',
    untilReward:'باقي {n} لتحصل على {amount}|{n} more for {amount}|{amount} için {n} daha|Encore {n} pour {amount}|Ещё {n} до {amount}',
    payrollNote:'التسليم مع الراتب بعد تأكيد المحاسبة|Paid with your salary once Accounting confirms|Muhasebe onayından sonra maaşla ödenir|Versée avec la paie après validation comptable|С зарплатой после подтверждения бухгалтерии',
    amountsHidden:'الرصيد مخفي|Balance hidden|Bakiye gizli|Solde masqué|Баланс скрыт',
    ideaLink:'شارك فكرتك مع الفريق|Share an idea with the team|Ekiple fikir paylaş|Proposer une idée à l’équipe|Предложить идею команде',
    scoring:'يمنحك صاحب الشركة أو من يفوّضه نقاطًا مقابل عملك. راجع أسباب الإضافات والخصومات في سجلّك.|The owner or their delegate awards points for your work. Your history explains additions and deductions.|Şirket sahibi veya yetkilendirdiği kişi çalışman için puan verir. Eklenen ve düşülen puanların nedenlerini geçmişinde görebilirsin.|Le propriétaire ou son délégué vous attribue des points pour votre travail. L’historique indique les motifs des ajouts et des retraits.|Владелец компании или его представитель начисляет баллы за работу. Причины начислений и списаний указаны в истории.',
    ownerGuide:'حساب صاحب الشركة خارج ترتيب الفريق. اختر موظفًا من الترتيب لمنحه نقاطًا أو مراجعة سجلّه.|Owners are outside the team standings. Select an employee in Standings to award points or review their history.|Şirket sahibi sıralamaya dahil değildir. Puan vermek veya geçmişini incelemek için sıralamadan bir çalışan seçin.|Le propriétaire est hors classement. Sélectionnez un employé dans le classement pour attribuer des points ou consulter son historique.|Владелец не входит в рейтинг команды. Выберите сотрудника в рейтинге, чтобы начислить баллы или посмотреть историю.',
    totalDue:'قيمة المكافأة الحالية|Current reward value|Güncel ödül|Valeur actuelle|Текущая награда',
    settled:'لا توجد مكافأة متاحة الآن|No reward currently available|Şu an ödül yok|Aucune prime disponible|Сейчас нет доступной награды',
    envelope:'ظرف المكافأة|Reward envelope|Ödül zarfı|Enveloppe de récompense|Конверт с наградой',
    left:'متبقّي|Remaining|Kalan|Reste|Осталось',
    vault:'أوسمة الإنجاز|Achievement badges|Başarı rozetleri|Badges de réussite|Знаки отличия',
    start:'أول 10 نقاط|First 10 points|İlk 10 puan|10 premiers points|Первые 10 баллов',
    hundred:'نادي المئة|Hundred club|Yüzler kulübü|Club des cent|Клуб ста',
    thousand:'نخبة الألف|Thousand club|Binler kulübü|Club des mille|Клуб тысячи',
    unlocked:'مكتسب|Earned|Kazanıldı|Obtenu|Получено',
    tied:'مركز مشترك|Shared rank|Ortak sıra|Ex æquo|Общее место',
    rank:'المركز|Rank|Sıra|Rang|Место',
    hide:'إخفاء التفاصيل الخاصة|Hide private details|Özel bilgileri gizle|Masquer les détails privés|Скрыть личные данные',
    reveal:'عرض التفاصيل الخاصة|Show private details|Özel bilgileri göster|Afficher les détails privés|Показать личные данные',
    simulation:'احسب تقدّمي|Explore my progress|İlerlememi hesapla|Simuler ma progression|Рассчитать прогресс',
    simulate:'جرّب إضافة نقاط دون تغيير رصيدك|Try adding points without changing your balance|Bakiyenizi değiştirmeden puan eklemeyi deneyin|Simulez un gain de points sans modifier votre solde|Примерьте баллы без изменения баланса',
    forecast:'الرصيد المتوقع|Projected balance|Tahmini bakiye|Solde prévu|Прогноз баланса',
    nextRank:'المركز المتوقع|Projected rank|Tahmini sıra|Rang prévu|Ожидаемое место',
    newAward:'مكافأة جديدة|New reward|Yeni ödül|Nouvelle prime|Новая награда',
    newLevel:'ترقية جديدة|New promotion|Yeni terfi|Nouvelle promotion|Новое повышение',
    recovery:'النقاط المحجوزة محفوظة حتى التسليم أو سحب الطلب.|Points are reserved until payment or withdrawal of the request.|Puanlar ödeme veya talep iptaline kadar ayrılır.|Points réservés jusqu’au versement ou à l’annulation.|Баллы в резерве до выплаты или отмены заявки.',
    grant:'منح نقاط|Give points|Puan ver|Attribuer des points|Начислить баллы',
    grantHint:'اختر شخصًا لمنحه نقاطًا|Choose a teammate to reward|Ödüllendirmek için birini seçin|Choisissez un bénéficiaire|Выберите получателя награды',
    manage:'إدارة|Manage|Yönet|Gérer|Управление',
    reviewGain:'مراجعة المنح|Review award|Ödülü gözden geçir|Vérifier le gain|Проверить начисление',
    reviewLoss:'مراجعة الخصم|Review deduction|Kesintiyi gözden geçir|Vérifier le retrait|Проверить списание',
    reasonHint:'اختر سببًا أو اكتب سببك|Choose a reason or add your own|Bir neden seçin veya yazın|Choisissez un motif ou indiquez le vôtre|Выберите причину или укажите свою',
    quick:'قيم سريعة|Quick amounts|Hızlı değerler|Valeurs rapides|Быстрый выбор',
    suggestions:'اقتراحات للسبب|Suggested reasons|Neden önerileri|Motifs suggérés|Варианты причины',
    quality:'جودة عمل مميزة|Excellent craftsmanship|Üstün işçilik|Travail de qualité|Отличное качество работы',
    help:'مساندة الفريق|Helping the team|Ekip desteği|Soutien à l’équipe|Помощь команде',
    delivery:'تسليم مبكر|Early delivery|Erken teslim|Livraison anticipée|Досрочная сдача',
    correction:'تصحيح نقاط سابقة|Correction of previous points|Önceki puanların düzeltilmesi|Correction de points précédents|Корректировка баллов',
    earnCard:'بطاقة تقدير|Recognition card|Takdir kartı|Carte de félicitations|Благодарность',
    payoutCard:'سجل دفعة|Payment record|Ödeme kaydı|Paiement enregistré|Запись о выплате',
    deductionCard:'تفاصيل الخصم|Deduction details|Kesinti ayrıntıları|Détail du retrait|Сведения о списании',
    balanceAfter:'الرصيد بعدها|Balance after|Sonraki bakiye|Solde après|Баланс после',
    replay:'إعادة الاحتفال|Replay celebration|Kutlamayı tekrarla|Revoir la célébration|Повторить анимацию',
    overview:'العودة إلى الملف|Back to profile|Profile dön|Retour au profil|Вернуться в профиль',
    viewActivity:'عرض السجل|View history|Geçmişi gör|Voir l’historique|Открыть историю',
    milestone:'استحقاق مميّز|Reward milestone|Ödül eşiği|Palier atteint|Рубеж награды',
    group:'تصفية الفريق|Filter team|Ekibi filtrele|Filtrer l’équipe|Фильтр команды',
    allTeam:'الجميع|Everyone|Tümü|Tous|Все',
    podium:'أول 3 مراكز|Top 3 ranks|İlk 3 sıra|Trois premiers rangs|Первые три места',
    recoveryGroup:'أقل من صفر|Below zero|Sıfırın altı|Sous zéro|Ниже нуля',
    reset:'مسح الفلاتر|Reset filters|Filtreleri temizle|Réinitialiser les filtres|Сбросить фильтры',
    title:'مكافآت الفريق|Team rewards|Ekip ödülleri|Récompenses d’équipe|Награды команды',
    close:'إغلاق|Close|Kapat|Fermer|Закрыть',
    back:'رجوع|Back|Geri|Retour|Назад',
    refresh:'تحديث|Refresh|Yenile|Actualiser|Обновить',
    saving:'جارٍ تأكيد العملية…|Confirming changes…|İşlem doğrulanıyor…|Confirmation en cours…|Подтверждение изменений…',
    guide:'كيف تُحتسب المكافآت؟|How rewards work|Ödüller nasıl hesaplanır?|Comment fonctionnent les récompenses ?|Как начисляются награды',
    video:'فيديو|Video|Video|Vidéo|Видео',
    teamIdea:'افتح مجموعة الفريق|Open the team group|Ekip grubunu aç|Ouvrir le groupe de l’équipe|Открыть группу команды',
    ideaPrompt:'عندك فكرة؟ اكتب ملاحظتك والحل المقترح والنتيجة المتوقعة في مجموعة الفريق.|Got an idea? Tell the team what you noticed, your solution and its expected impact.|Bir fikrin mi var? Gözlemini, önerini ve beklediğin sonucu ekibinle paylaş.|Une idée ? Indiquez à l’équipe le problème, la solution et le résultat attendu.|Есть идея? Опишите команде проблему, решение и ожидаемый результат.',
    videoGuide:'شاهد شرح المكافآت|Watch the rewards guide|Ödül rehberini izle|Voir le guide des récompenses|Посмотреть видео о наградах',
    videoLanguage:'العربية|English|Türkçe|Français|Русский',
    noCaptions:'تعذّر تحميل النص المصاحب.|Captions could not load.|Altyazılar yüklenemedi.|Sous-titres indisponibles.|Не удалось загрузить субтитры.',
    videoError:'تعذّر تشغيل الفيديو. تحقّق من اتصالك وحاول مجددًا.|Couldn’t play the video. Check your connection and try again.|Video oynatılamadı. Bağlantınızı kontrol edip tekrar deneyin.|Lecture impossible. Vérifiez votre connexion et réessayez.|Не удалось воспроизвести видео. Проверьте соединение и повторите попытку.',
    retryVideo:'إعادة المحاولة|Try again|Tekrar dene|Réessayer|Повторить',
    playVideo:'تشغيل الفيديو|Play video|Videoyu oynat|Lire la vidéo|Воспроизвести видео',
    loadingVideo:'جارٍ تحميل الفيديو…|Loading video…|Video yükleniyor…|Chargement de la vidéo…|Загрузка видео…',
    ownerVideo:'المكافآت لصاحب الشركة|Rewards for owners|İşveren için ödül rehberi|Primes · Propriétaire|Награды для владельца',
    employeeVideo:'المكافآت للموظف|Rewards for employees|Çalışan için ödül rehberi|Primes · Employé|Награды для сотрудника',
    videoDenied:'لا يملك حسابك صلاحية مشاهدة هذا الفيديو.|Your account cannot view this video.|Hesabınız bu videoyu izleyemez.|Votre compte ne permet pas de voir cette vidéo.|Вашему аккаунту недоступно это видео.',
    pauseVideo:'إيقاف مؤقت|Pause|Duraklat|Mettre en pause|Пауза',
    replayVideo:'إعادة تشغيل الفيديو|Replay video|Tekrar oynat|Revoir la vidéo|Посмотреть снова',
    resumeGuide:'متابعة|Resume|Sürdür|Reprendre|Продолжить',
    watched:'تمت المشاهدة|Watched|İzlendi|Visionné|Просмотрено',
    replayGuide:'إعادة|Replay|Tekrar|Revoir|Повтор',
    bestScore:'أعلى رصيد|Top score|En yüksek puan|Meilleur score|Лучший результат',
    averageScore:'متوسط الفريق|Team average|Ekip ortalaması|Moyenne d’équipe|Среднее по команде',
    matches:'نتائج البحث والتصفية|Matching results|Eşleşen sonuçlar|Résultats filtrés|Найдено',
    muteVideo:'كتم الصوت|Mute|Sesi kapat|Couper le son|Выключить звук',
    soundVideo:'تشغيل الصوت|Unmute|Sesi aç|Activer le son|Включить звук',
    standingsAt:'آخر ترتيب مؤكّد|Last verified standings|Son doğrulanmış sıralama|Dernier classement vérifié|Последний подтверждённый рейтинг',
    offline:'بدون اتصال. تتحدّث النتائج عند عودة الشبكة.|Offline. Results refresh when you reconnect.|Çevrimdışısınız. Bağlanınca sonuçlar yenilenir.|Hors ligne. Les résultats seront actualisés à la reconnexion.|Нет сети. Результаты обновятся после подключения.',
    offlineEdit:'اتصل بالإنترنت لتأكيد التغييرات.|Connect to confirm changes.|Değişiklikleri doğrulamak için bağlanın.|Connectez-vous pour confirmer les modifications.|Подключитесь к сети для подтверждения изменений.',
    retry:'تعذّر التحميل. جرّب التحديث.|Could not load. Try refreshing.|Yüklenemedi. Yenilemeyi deneyin.|Impossible de charger. Actualisez la page.|Не удалось загрузить. Обновите страницу.',
    off:'مكافآت الفريق متوقفة|Team rewards are paused|Ekip ödülleri duraklatıldı|Récompenses suspendues|Награды приостановлены',
    enable:'تفعيل المكافآت|Enable rewards|Ödülleri aç|Activer les récompenses|Включить награды',
    disable:'إيقاف المكافآت|Pause rewards|Ödülleri duraklat|Suspendre les récompenses|Приостановить награды',
    delegate:'تحديث التفويض|Update delegation|Yetkiyi güncelle|Modifier la délégation|Изменить полномочия',
    assistant:'مساعد إدارة النقاط|Points assistant|Puan asistanı|Assistant pour les points|Помощник по баллам',
    inactive:'مساعد غير نشط|Inactive assistant|Etkin olmayan asistan|Assistant inactif|Неактивный помощник',
    plus:'إضافة نقاط|Add points|Puan ekle|Ajouter des points|Добавить баллы',
    minus:'خصم نقاط|Deduct points|Puan düş|Retirer des points|Списать баллы',
    nobody:'بدون مساعد|No assistant|Asistan yok|Aucun assistant|Без помощника',
    scope:'يمكن لمساعد واحد تعديل نقاط الآخرين فقط. تصرف المحاسبة المكافآت مع الرواتب.|One assistant can adjust others’ points. Accounting pays rewards with salaries.|Bir yardımcı başkalarının puanını düzenleyebilir. Ödülleri muhasebe maaşla öder.|Un assistant peut ajuster les points des autres. La comptabilité verse les primes avec le salaire.|Один помощник может менять баллы других. Бухгалтерия выдаёт награды с зарплатой.',
    board:'ترتيب الفريق|Team standings|Ekip sıralaması|Classement de l’équipe|Рейтинг команды',
    points:'نقطة|points|puan|points|баллов',
    search:'ابحث بالاسم|Search by name|Ada göre ara|Chercher par nom|Поиск по имени',
    order:'عرض الترتيب|Sort standings|Sıralama|Trier le classement|Порядок',
    high:'الأعلى نقاطًا|Highest points|En yüksek puan|Points décroissants|По убыванию',
    low:'الأقل نقاطًا|Lowest points|En düşük puan|Points croissants|По возрастанию',
    near:'حول ترتيبي|Near my rank|Sırama yakın|Autour de mon rang|Рядом со мной',
    none:'لا توجد نتائج|No results|Sonuç yok|Aucun résultat|Нет результатов',
    me:'أنت|You|Siz|Vous|Вы',
    profile:'ملفي ومكافآتي|My rewards|Ödüllerim|Mes récompenses|Мои награды',
    current:'ترتيبك|Your rank|Sıranız|Votre rang|Ваше место',
    gap:'لبلوغ المركز التالي|to reach the next rank|sonraki sıraya ulaşmak için|pour atteindre le rang suivant|до следующего места',
    first:'أنت في الصدارة|You’re in the lead|Lider sizsiniz|Vous êtes en tête|Вы в лидерах',
    team:'أعضاء الفريق|Team members|Ekip üyeleri|Membres|В команде',
    earned:'أعلى خيار متاح|Best available tier|En yüksek seçenek|Meilleur palier disponible|Высший доступный уровень',
    paidTitle:'المدفوع|Paid|Ödenen|Versé|Выплачено',
    pending:'قيد الطلب|Requested|Talep edilen|Demandé|Запрошено',
    promotions:'الترقيات|Promotions|Terfiler|Promotions|Повышения',
    history:'سجل النقاط والمكافآت|Points & rewards history|Puan ve ödül geçmişi|Historique des points et récompenses|История баллов и наград',
    rules:'اختر مكافأة عند 100 أو 150 أو 250 نقطة، أو واصل جمع النقاط. كل 1000 نقطة تمنحك ترقية.|Choose a reward at 100, 150 or 250 points, or keep saving. Every 1,000 points earns a promotion.|100, 150 veya 250 puanda bir ödül seç veya biriktirmeye devam et. Her 1.000 puanda terfi kazanırsın.|Choisissez une récompense à 100, 150 ou 250 points ou continuez à cumuler. Chaque tranche de 1 000 points donne une promotion.|Выберите награду за 100, 150 или 250 баллов или копите дальше. За каждые 1 000 баллов вы получаете повышение.',
    next:'المكافأة التالية|Next reward|Sonraki ödül|Prochaine récompense|Следующая награда',
    promotion:'الترقية التالية|Next promotion|Sonraki terfi|Prochaine promotion|Следующее повышение',
    award:'تعديل النقاط|Adjust points|Puanları düzenle|Modifier les points|Изменить баллы',
    delta:'النقاط من ‎−1000 إلى ‎+1000|Points from −1,000 to +1,000|−1.000 ile +1.000 arası puan|Points de −1 000 à +1 000|Баллы от −1 000 до +1 000',
    note:'سبب التعديل|Reason for adjustment|Değişiklik nedeni|Motif de modification|Причина изменения',
    claim:'طلب صرف|Request payout|Ödeme talep et|Demander le versement|Запросить выплату',
    sendClaim:'إرسال للمحاسبة|Send to Accounting|Muhasebeye gönder|Envoyer à la comptabilité|Отправить в бухгалтерию',
    requestedOn:'تاريخ الطلب|Requested on|Talep tarihi|Date de la demande|Дата заявки',
    payoutPreview:'مع الراتب بعد اعتماد الطلب|With your salary once approved|Onaylandıktan sonra maaşla|Avec la paie après validation|С зарплатой после подтверждения',
    rankPoints:'نقاط الترتيب|Ranking points|Sıralama puanı|Points de classement|Баллы рейтинга',
    afterCancel:'رصيدك بعد سحب الطلب|Balance after withdrawal|İptal sonrası bakiye|Solde après annulation|Остаток после отмены',
    holdLimit:'هذا الخصم يمسّ نقاطًا محجوزة لطلب قائم. اختر خصمًا أصغر.|This would use points held for an open request. Choose a smaller deduction.|Bu kesinti bekleyen talebin puanlarını kullanır. Daha düşük bir tutar seçin.|Cette déduction toucherait des points réservés. Réduisez-la.|Списание затронет зарезервированные баллы. Уменьшите сумму списания.',
    updatedBalance:'تغيّر رصيدك. اختر المكافأة من جديد.|Your balance changed. Choose a reward again.|Bakiyen değişti. Tekrar ödül seç.|Votre solde a changé. Choisissez à nouveau.|Баланс изменился. Выберите награду заново.',
    withdraw:'سحب الطلب|Withdraw request|Talebi geri çek|Annuler la demande|Отозвать заявку',
    payday:'تستلم المكافأة مع الراتب فقط بعد تأكيد المحاسبة. تبقى النقاط الزائدة بحسابك وترتيبك محفوظ.|Accounting pays only with your salary. Extra points carry over and you keep your rank.|Ödül yalnızca maaşla, muhasebe onayıyla ödenir. Fazla puanlar ve sıralaman korunur.|Versement uniquement avec le salaire après validation comptable. Les points restants et votre rang sont conservés.|Выплата только с зарплатой после подтверждения бухгалтерии. Лишние баллы и место в рейтинге сохраняются.',
    inQueue:'بانتظار تسليم الراتب|Awaiting payday|Maaş günü bekleniyor|En attente de la paie|До выплаты зарплаты',
    carry:'يبقى بعد التسليم|After payout|Ödemeden sonra|Après versement|После выплаты',
    cycle:'رصيد المكافآت|Reward points|Ödül puanı|Points de prime|Баллы для наград',
    reserved:'نقاط محجوزة|Reserved points|Ayrılan puan|Points réservés|Баллы в резерве',
    legacyDue:'استحقاق سابق|Previous entitlement|Önceki hak ediş|Droits antérieurs|Прежнее начисление',
    chooseTier:'اختر مكافأتك|Choose a reward|Ödülünü seç|Choisissez une prime|Выберите награду',
    used:'نقاط صُرفت|Redeemed points|Kullanılan puan|Points utilisés|Списанные баллы',
    confirm:'تأكيد|Confirm|Onayla|Confirmer|Подтвердить',
    cancel:'إلغاء|Cancel|İptal|Annuler|Отмена',
    saved:'تم الحفظ|Saved|Kaydedildi|Enregistré|Сохранено',
    uncertain:'تعذّر تأكيد النتيجة. راجع السجل قبل إعادة المحاولة.|Result unconfirmed. Check the history before retrying.|Sonuç doğrulanamadı. Tekrar denemeden önce geçmişi kontrol edin.|Résultat incertain. Vérifiez l’historique avant de réessayer.|Результат не подтверждён. Проверьте историю перед повтором.',
    conflict:'تغيّرت البيانات أو الصلاحيات. راجع الحالة الحالية.|Data or permissions changed. Review the latest status.|Veriler veya izinler değişti. Son durumu kontrol edin.|Données ou droits modifiés. Vérifiez l’état actuel.|Данные или права изменились. Проверьте текущее состояние.'
  };
  const shapes={
    person:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2q0-5 8-5t8 5v2',
    sliders:'M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
    crown:'M3 6l5 5 4-8 4 8 5-5-2 12H5L3 6Zm3 15h12',
    calc:'M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2ZM8 7h8M8 12h.2m3.8 0h.2m3.8 0h.2M8 17h.2m3.8 0h.2m3.8 0h.2',
    check:'m4 12 5 5L20 6',adjust:'M4 12h16',
    down:'m6 9 6 6 6-6',
    play:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM10 8l6 4-6 4Z',
    pause:'M8 5v14m8-14v14',
    resume:'M5 5a10 10 0 1 1-2.5 10M5 1v5H1M10 8l6 4-6 4Z',
    sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',
    silent:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
    eye:'M2 12q10-16 20 0-10 16-20 0Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    hide:'m3 3 18 18M6 6q-3 2-4 6 5 8 13 6m-5-13q8-1 12 7l-3 4m-9-6a3 3 0 0 0 4 4',
    gift:'M3 8h18v4H3zM5 12v9h14v-9m-7-4v13M12 8C4 8 4 3 7.5 3Q11 3 12 8C20 8 20 3 16.5 3Q13 3 12 8',
    trophy:'M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2q0 6 5 6m11-6h4q0 6-5 6m-5 3v5m-5 2h10m-7-3h4',
    star:'m12 2 3 6.5 7 .9-5.2 4.9 1.3 7-6.1-3.4-6.1 3.4 1.3-7L2 9.4l7-.9Z',
    up:'m5 18 7-7 7 7M5 11l7-7 7 7',
    search:'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 5 6',
    arrow:'M4 12h16m-7-7 7 7-7 7',
    refresh:'M20 9a8 8 0 0 0-14-2L3 10m0-6v6h6m-5 5a8 8 0 0 0 14 2l3-3m0 6v-6h-6',
    close:'M6 6l12 12M6 18 18 6',back:'M20 12H4m7-7-7 7 7 7',
    team:'M3 20v-2q0-4 4-4h4q4 0 4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4a3.5 3.5 0 0 1 0 7m0 3q4 0 4 6'
  };
  function el(tag,cls='',text){
    const e=doc.createElement(tag);if(cls)e.className='wr-'+cls;if(text!=null)e.textContent=text;return e;
  }
  function icon(id){
    const s=el('span','icon');s.setAttribute('aria-hidden','true');s.dataset.icon=id;
    s.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+shapes[id]+'"/></svg>';return s;
  }
  // A fresh grant is mandatory even when the ciphertext was downloaded previously.
  // Keep the key and all clear bytes out of persistent storage and request URLs.
  // The 821 edit uses the existing guide grants, with separate authenticated media and bookmarks.
  const guideEdition='821',grantEdition='728';
  async function guideAsset(grant,role,locale,signal){
    if(grant?.edition!==grantEdition||grant.role!==role||typeof grant.key!=='string'||
       !/^[A-Za-z0-9+/]{43}=$/.test(grant.key))throw Error('ACCESS_DENIED');
    const raw=Uint8Array.from(atob(grant.key),c=>c.charCodeAt(0));
    const key=await root.crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
    raw.fill(0);signal.throwIfAborted();
    const name=role+'-'+locale,url=new URL('/chat/rewards-guide/'+guideEdition+'/'+name+'.bin',root.location.origin).href;
    // Native Chat ships both sealed audiences in its signed, random-access pack.
    // The grant remains mandatory; skip redundant CacheStorage IO on that path.
    const bundled=doc.documentElement.dataset.wowGuidePack===guideEdition;
    let cache,response;
    try{
      if(!bundled)cache=await root.caches.open('wow-chat-rewards-sealed-'+guideEdition);
      response=await cache?.match(url);
    }catch{/* A disabled cache does not prevent authorized playback. */}
    signal.throwIfAborted();
    if(response){
      try{return await unpackGuide(response,url,name,key,signal,true);}
      catch{
        signal.throwIfAborted();
        // Repair an incomplete or corrupted device copy once, with this same fresh grant.
        await cache.delete(url).catch(()=>{});
      }
    }
    response=await root.fetch(url,{signal,mode:'same-origin',credentials:'omit',
      redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'});
    const asset=await unpackGuide(response,url,name,key,signal,false);
    if(cache)cache.put(url,new Response(asset.sealed)).catch(()=>{});
    return asset;
  }
  async function unpackGuide(response,url,name,key,signal,cached){
    const limit=32*1024*1024,mime='application/octet-stream';
    const size=Number(response.headers.get('content-length'));
    if(response.status!==200||response.redirected||((!cached||response.url)&&response.url!==url)||
       response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!==mime||
       size>limit||!response.body){
      await response.body?.cancel();throw Error('INVALID_GUIDE');
    }
    const reader=response.body.getReader(),parts=[];
    let total=0;
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(signal.aborted||total>limit){await reader.cancel();throw Error('INVALID_GUIDE');}
      parts.push(value);
    }
    if(total<56||(!response.headers.has('content-encoding')&&size&&size!==total))throw Error('INVALID_GUIDE');
    const sealed=new Blob(parts,{type:mime}),bytes=new Uint8Array(await sealed.arrayBuffer());
    signal.throwIfAborted();
    const additionalData=new TextEncoder().encode('WOW-'+guideEdition+'/'+name);
    const clear=new Uint8Array(await root.crypto.subtle.decrypt({
      name:'AES-GCM',iv:bytes.subarray(0,12),tagLength:128,additionalData
    },key,bytes.subarray(12)));
    try{
      signal.throwIfAborted();
      const length=new DataView(clear.buffer).getUint32(0,false),offset=4+length;
      if(length<8||length>128*1024||clear.length-offset<16||
         new DataView(clear.buffer).getUint32(offset+4,false)!==0x66747970)throw Error('INVALID_GUIDE');
      const text=new TextDecoder('utf-8',{fatal:true}).decode(clear.subarray(4,offset));
      if(!/^WEBVTT(?:\s|$)/.test(text)||!text.includes('-->'))throw Error('INVALID_GUIDE');
      return {sealed,movie:new Blob([clear.subarray(offset)],{type:'video/mp4'}),captions:new Blob([text],{type:'text/vtt'})};
    }finally{clear.fill(0);}
  }
  function open({request,current,language,workspaceId,actorId,standings,focusId,awardId,present,openTeam,onDispose}){
    if(typeof request!=='function'||typeof current!=='function'||!current()||doc.getElementById('wfWorkerRewards'))return null;
    const raw=typeof language==='function'?language():language;
    const lang=String(raw||doc.documentElement.lang).toLowerCase().split(/[-_]/)[0];
    const locale=['ar','en','tr','fr','ru'].includes(lang)?lang:'ar';
    const index=['ar','en','tr','fr','ru'].indexOf(locale);
    const t=id=>copy[id].split('|')[index];
    const number=new Intl.NumberFormat(locale,{numberingSystem:'latn'});
    const dollars=locale==='ar'?{format:n=>number.format(n)+' دولار'}:new Intl.NumberFormat(locale,{numberingSystem:'latn',style:'currency',currency:'USD',maximumFractionDigits:0});
    // Only a fresh, private detail selects the currency of a new request.
    // Existing tickets and ledger entries carry their own denomination.
    const tiersByCurrency={TRY:[[100,2000],[150,5000],[250,10000]],USD:[[100,50],[150,100],[250,200]]};
    const useTry=detail=>detail?.rewardTryOnly===true||
      (Array.isArray(detail?.rewardCurrencies)&&detail.rewardCurrencies.includes('TRY'));
    const money=(value,tryAmount=false)=>tryAmount?'₺'+number.format(value):dollars.format(value);
    const tierLabel=tier=>money(tier.amount,tier.currency==='TRY');
    const pendingLabel=(ticket,option,detail)=>ticket
      ?ticket.currency==='TRY'||ticket.amountTry>0?money(ticket.amountTry,true):money(ticket.amountUsd)
      :money(option?.amount??0,useTry(detail));
    const paid=r=>r.paidTry>0||r.paidUsd>0;
    const paymentLabel=r=>money(r.paidTry||r.paidUsd,r.paidTry>0);
    const awardLabel=r=>money(r.earnedTry||r.earnedUsd,r.earnedTry>0);
    const totals=(usd,tl,detail)=>[usd>0&&money(usd),tl>0&&money(tl,true)].filter(Boolean).join(' · ')||money(0,useTry(detail));

    const timestamp=new Intl.DateTimeFormat(locale,{numberingSystem:'latn',dateStyle:'medium',timeStyle:'short'});
    const plurals=locale==='ru'?new Intl.PluralRules(locale):null;
    const pointUnit=n=>plurals?({one:'балл',few:'балла'}[plurals.select(n)]||t('points')):t('points');
    const score=n=>number.format(n)+' '+pointUnit(n);
    const signed=n=>(n>0?'+':'')+score(n);
    const prior=doc.activeElement===doc.body&&present?doc.querySelector('.wf-chat-dock [data-tab=rooms]'):doc.activeElement,stop=new AbortController(),{signal}=stop;
    const dialog=el('dialog');dialog.id='wfWorkerRewards';dialog.lang=locale;dialog.dir=locale==='ar'?'rtl':'ltr';
    dialog.setAttribute('aria-labelledby','wfRewardsTitle');
    const heading=el('h2','heading',t('title'));heading.id='wfRewardsTitle';heading.tabIndex=-1;
    const header=el('header','header'),body=el('section','content'),status=el('p','status');
    status.setAttribute('role','status');
    const back=button('back',goBack,'back'),close=button('close',dispose,'close');
    const refresh=button('refresh',()=>{if(online())read(viewId);},'refresh');
    header.append(back,heading,refresh,close);dialog.append(header,status,body);
    let board,viewId,epoch=0,writing=false,review,restore,query='',sort='high',group='allTeam',anchor=null,concealed=false;
    let draftTier=null,personalRead=null;
    const observer=new MutationObserver(check);
    const chat=root.WFMarkChatApp===true;
    // Establish visibility before attaching the page. WebKit may perform
    // synchronous layout for every change to hidden on an attached control.
    const savedBoard=()=>{
      const last=standings?.board;
      return last&&last.workspaceId===workspaceId&&last.selfId===actorId?last:null;
    };
    if(chat){heading.autofocus=true;back.hidden=!focusId;}
    const source=chat?avatarSource:null;
    const segments=chat?el('div','segments'):null;
    let homeSection='standings',rosterOffset=0,filtersOpen=false,closeVideo;
    if(segments){
      segments.hidden=!!focusId||!savedBoard()?.enabled;segments.setAttribute('role','group');segments.setAttribute('aria-label',t('title'));
      const forward=dialog.dir==='rtl'?-1:1;
      const activePane=()=>body.querySelector('.wr-pages')?.lastElementChild;
      let motion;
      function slide(node,x){
        motion?.cancel();motion=null;
        if(!node||!x||doc.hidden||isStill())return;
        const frames={translate:[x+'px 0','0px 0']};
        motion=root.WFNavigationMotion?.play?.(node,frames,155,[.18,.72,.28,1])||
          node.animate?.(frames,{duration:155,easing:'cubic-bezier(.18,.72,.28,1)'});
        const running=motion,done=()=>{if(motion===running)motion=null;};
        running?.finished?.then(done,done);
      }
      function select(id){
        if(!check()||!atHome()||closeVideo||!board?.enabled||homeSection===id)return;
        if(homeSection==='standings')rosterOffset=body.scrollTop;
        const roster=body.querySelector('.wr-standings');
        homeSection=id;
        // Keep only the current board's team list. Every refresh, preview and
        // account change replaces the page. Never park a private balance.
        if(roster){
          markHome();
          if(id==='mine'){
            roster.hidden=true;
            roster.querySelector('[data-reward-action=videoGuide]')?.remove();
            renderMine(board.rows.find(row=>row.accountId===board.selfId),roster.parentNode);
          }else{
            const mine=body.querySelector('.wr-mine');
            if(photos)for(const face of mine.querySelectorAll('.wr-avatar'))photos.unobserve(face);
            mine.remove();
            roster.querySelector('.wr-tools').append(videoButton(true));
            roster.hidden=false;
          }
        }else{
          const notice=status.textContent;
          renderBoard();status.textContent=notice;
        }
        body.scrollTop=id==='standings'?rosterOffset:0;
        slide(activePane(),(id==='mine'?1:-1)*forward*24);
        segments.querySelector('[data-reward-section="'+id+'"]').focus({preventScroll:true});
      }
      for(const id of ['standings','mine']){
        const tab=button(id,()=>select(id));
        tab.prepend(icon(id==='mine'?'person':'trophy'));
        tab.dataset.rewardSection=id;segments.append(tab);
      }
      header.after(segments);
      // A separate drag surface outside the dock's .wr-content swipe region.
      let drag,swiped=false;
      function release(settle=true){
        if(drag?.offset!==undefined){
          drag.pane.style.removeProperty('translate');
          if(settle&&drag.offset&&drag.pane.isConnected)slide(drag.pane,drag.offset);
        }
        drag=null;segments.style.removeProperty('--wr-slide');delete segments.dataset.dragging;
      }
      segments.addEventListener('keydown',event=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
        event.preventDefault();
        const next=event.key==='End'||(event.key==='ArrowRight'&&forward===1)||(event.key==='ArrowLeft'&&forward===-1);
        select(next?'mine':'standings');
      });
      segments.addEventListener('pointerdown',event=>{
        release();swiped=false;
        if(event.button!==0||!event.isPrimary||!atHome()||closeVideo)return;
        drag={id:event.pointerId,x:event.clientX,y:event.clientY,time:event.timeStamp,
          from:homeSection,width:(segments.clientWidth-8)/2,still:isStill(),pane:activePane()};
      });
      segments.addEventListener('pointermove',event=>{
        if(!drag||event.pointerId!==drag.id)return;
        const dx=event.clientX-drag.x,dy=Math.abs(event.clientY-drag.y);
        if(!swiped){
          if(Math.max(Math.abs(dx),dy)<6)return;
          swiped=true;
          if(Math.abs(dx)<1.5*dy)return release();
          segments.setPointerCapture(drag.id);
          if(!drag.still){motion?.cancel();motion=null;segments.dataset.dragging='';}
        }
        if(drag.still)return;
        if(!drag.pane?.isConnected||drag.from!==homeSection||!atHome()||closeVideo)return release(false);
        const shift=Math.max(0,Math.min(drag.width,(drag.from==='mine'?drag.width:0)+dx*forward));
        segments.style.setProperty('--wr-slide',shift*forward+'px');
        // Move only the inner page. The chat dock owns the outer scroll surface.
        const offset=(shift-(drag.from==='mine'?drag.width:0))*forward;
        drag.offset=-Math.sign(offset)*Math.min(28,Math.abs(offset)*.38);
        drag.pane.style.translate=drag.offset+'px 0';
      });
      segments.addEventListener('pointerup',event=>{
        if(!drag||event.pointerId!==drag.id)return;
        const dx=(event.clientX-drag.x)*forward,dy=Math.abs(event.clientY-drag.y),from=drag.from;
        // A fast touch may have only down/up samples. A small slow drift is still a tap.
        const distance=Math.abs(dx),elapsed=event.timeStamp-drag.time;
        const flick=event.pointerType!=='mouse'&&distance>=14&&elapsed<=120&&distance>=elapsed*.16;
        const horizontal=distance>=dy*1.5&&(distance>=25||flick);
        swiped=swiped||horizontal||dy>=8;
        const next=dx>0?'mine':'standings';
        const commit=horizontal&&from===homeSection&&next!==from&&drag.pane===activePane();
        release(!commit);
        if(commit)select(next);
        // Some touch browsers suppress the compatibility click after a rapid drag.
        if(!swiped&&event.pointerType==='touch'){
          const tab=event.target.closest('[data-reward-section]:enabled');
          if(tab){swiped=true;select(tab.dataset.rewardSection);}
        }
      });
      segments.addEventListener('pointercancel',()=>release());
      segments.addEventListener('lostpointercapture',event=>{if(event.target===segments&&drag?.id===event.pointerId)release();});
      const interrupt=()=>{release(false);motion?.cancel();motion=null;};
      doc.addEventListener('visibilitychange',interrupt,{signal});
      signal.addEventListener('abort',interrupt,{once:true});
      segments.addEventListener('click',event=>{
        if(swiped&&event.detail){event.preventDefault();event.stopPropagation();}
        swiped=false;
      },true);
    }
    // The server ranks the entire team. Only build rows as the user reaches them.
    const batchSize=32;
    let rosterLimit=batchSize,moreObserver;
    const faces=new WeakMap();
    const photos=source&&root.IntersectionObserver?new root.IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){
        photos.unobserve(entry.target);faces.get(entry.target)?.();
      }
    },{root:body,rootMargin:'100px'}):null;
    if(source)source.stop.signal.addEventListener('abort',()=>{
      closeVideo?.();
      photos?.disconnect();
      for(const image of dialog.querySelectorAll('.wr-avatar img'))image.remove();
    },{once:true,signal});
    function avatar(row){
      const face=el('span','avatar');face.setAttribute('aria-hidden','true');
      const words=String(row.name||'').trim().split(/\s+/u);
      const initials=[words[0],words.length>1?words.at(-1):''].map(w=>Array.from(w)[0]||'').join('');
      face.textContent=initials.toLocaleUpperCase(locale)||'•';
      if(!source||source.stop.signal.aborted||preview||!online())return face;
      const load=()=>{
        faces.delete(face);
        if(!face.isConnected||!online()||signal.aborted||source.stop.signal.aborted||source!==avatarSource)return;
        const img=el('img');img.alt='';img.decoding='async';img.referrerPolicy='no-referrer';img.hidden=true;
        face.append(img);
        const valid=()=>!signal.aborted&&!source.stop.signal.aborted&&source===avatarSource&&
          dialog.open&&img.isConnected&&current()&&!preview&&board?.enabled;
        img.onload=()=>{if(valid())img.hidden=false;else img.remove();};
        img.onerror=()=>img.remove();
        if(!valid()){img.remove();return;}
        try{Promise.resolve(source.load(img,row.accountId,valid)).catch(()=>img.remove());}
        catch{img.remove();}
      };
      if(photos){faces.set(face,load);photos.observe(face);}else queueMicrotask(load);
      return face;
    }
    const online=()=>root.navigator.onLine!==false;
    let preview=false,delegateChanged=false;
    const atHome=()=>!writing&&!review&&!viewId&&!delegateChanged&&dialog.open&&dialog.isConnected;
    function markHome(){
      if(atHome())dialog.dataset.tabHome='true';
      else delete dialog.dataset.tabHome;
      if(segments){
        segments.dataset.selected=homeSection;
        const hide=!board?.enabled||!!viewId||!!review;
        if(segments.hidden!==hide)segments.hidden=hide;
        for(const tab of segments.children){
          tab.disabled=delegateChanged||writing;
          tab.setAttribute('aria-pressed',String(tab.dataset.rewardSection===homeSection));
        }
      }
    }
    function dispose(transition){
      if(signal.aborted)return;
      closeVideo?.();
      stop.abort();observer.disconnect();photos?.disconnect();moreObserver?.disconnect();moreObserver=null;epoch++;
      onDispose?.();
      const handoff=transition?.switchTab&&dialog.hasAttribute('data-chat-pane');
      if(handoff)dialog.remove();
      dialog.close();dialog.remove();
      board=review=restore=personalRead=draftTier=null;
      if(!handoff&&prior?.isConnected&&prior!==doc.activeElement&&!prior.closest('[hidden],[inert]'))prior.focus({preventScroll:true});
    }
    function check(){
      if(signal.aborted)return false;
      if(!current()||!dialog.isConnected){if(standings)standings.board=null;dispose();return false;}
      return true;
    }
    function button(id,fn,symbol,caption=t(id)){
      const b=el('button','button');b.type='button';b.dataset.rewardAction=id;
      if(symbol){b.append(icon(symbol));b.setAttribute('aria-label',caption);b.title=caption;}
      else b.textContent=caption;
      b.onclick=()=>{if(check()&&!writing)fn(b);};
      return b;
    }
    function goBack(){
      if(writing||!check())return;
      if(closeVideo){closeVideo();return;}
      if(review){restore();return;}
      if(!viewId){dispose();return;}
      if(!board||preview||!online()){read();return;}
      epoch++;renderBoard();
      const target=Array.from(body.querySelectorAll('[data-reward-account]')).find(item=>item.dataset.rewardAccount===anchor?.id);
      body.scrollTop=anchor?.scroll||0;target?.focus({preventScroll:true});anchor=null;
    }
    function page(id,title){
      closeVideo?.();
      photos?.disconnect();moreObserver?.disconnect();moreObserver=null;
      review=restore=null;viewId=id;delegateChanged=false;markHome();heading.textContent=title;
      refresh.disabled=back.disabled=close.disabled=false;
      const hideBack=!id;
      if(back.hidden!==hideBack)back.hidden=hideBack;
      if(body.hasChildNodes()){body.replaceChildren();body.scrollTop=0;}
      status.textContent='';
      if(doc.activeElement!==heading)heading.focus({preventScroll:true});
    }
    function celebrate(){
      const banner=body.querySelector('.wr-hero');
      if(!banner||isStill())return;
      for(const old of banner.querySelectorAll('.wr-confetti'))old.remove();
      const envelope=banner.querySelector('.wr-envelope');
      // Restart only the local keyframes. Reading or replaying never touches the ledger.
      if(envelope)for(const node of [envelope,...envelope.querySelectorAll('*')]){
        for(const track of node.getAnimations?.()||[])if(track.animationName?.startsWith('wrGift')){
          track.currentTime=0;track.play();
        }
      }
      const jewel=banner.querySelector('.wr-jewelFace');
      if(jewel)for(const animation of jewel.getAnimations?.()||[])animation.currentTime=0;
      for(let i=0;i<14;i++){
        const piece=el('i','confetti');piece.setAttribute('aria-hidden','true');
        piece.style.left=(i*7+4)+'%';piece.style.setProperty('--wr-drift',(i%2?1:-1)*(8+(i*17)%23)+'px');piece.style.animationDelay=(envelope?1240:0)+(i%4)*60+'ms';banner.append(piece);
        piece.onanimationcancel=piece.onanimationend=()=>piece.remove();
      }
    }
    function ask(op,params,summary,trigger,amount,inTry=false){
      if(review||writing||!check()||!online()||preview||!body.contains(trigger))return;
      const old=doc.createDocumentFragment(),offset=body.scrollTop,previous=heading.textContent;
      old.append(...body.childNodes);
      review=el('section','review');markHome();status.textContent='';heading.textContent=t('confirm');refresh.disabled=true;back.hidden=false;
      restore=()=>{
        body.replaceChildren(old);body.scrollTop=offset;heading.textContent=previous;
        back.hidden=!viewId;refresh.disabled=false;review=restore=null;markHome();trigger.focus({preventScroll:true});
      };
      const thisReview=review;
      const cancel=button('cancel',goBack),confirm=button('confirm',async()=>{
        if(review!==thisReview||!check()||writing||!online()||preview)return;
        writing=true;confirm.disabled=cancel.disabled=back.disabled=close.disabled=true;
        status.textContent=t('saving');
        if(standings)standings.board=null;
        let message='uncertain';
        try{
          const result=await request(op,{...params,confirmed:true,requestId:root.crypto.randomUUID()});
          if(result?.ok===true){
            message='saved';
            if(op==='claim'||op==='withdraw')draftTier=null;
          }
        }catch(error){
          if(['ACCESS_DENIED','CONFLICT','INVALID_INPUT','INVALID_REWARD_CURRENCY','INSUFFICIENT_REWARDS','INVALID_REQUEST'].includes(error?.code))message='conflict';
        }
        writing=false;
        if(!check())return;
        // A missing response may follow a committed write. Fetch the authoritative ledger once.
        await read(viewId,message,op==='award'&&params.delta>0&&message==='saved');
      });
      const bar=el('div','actions');bar.append(cancel,confirm);
      const title=op==='award'?(params.delta>0?'grant':'minus'):op==='enable'&&!params.enabled?'disable':op;
      if(op==='award'){
        review.dataset.direction=params.delta>0?'gain':'loss';
        confirm.textContent=t(title);
      }
      if(op==='claim'||op==='withdraw'){
        review.dataset.payout=op;confirm.textContent=t(op==='claim'?'sendClaim':'withdraw');
        review.append(el('h3','',t(title)),rewardReceipt(amount,t(params.points===0?'legacyDue':op==='claim'?'payoutPreview':'inQueue'),inTry));
      }else review.append(icon(title==='grant'?'gift':'star'),el('h3','',t(title)));
      for(const line of summary){
        const field=el('bdi','summary');
        if(Array.isArray(line))field.append(el('span','',t(line[0])),el('bdi','',line[1]));
        else field.textContent=line;
        review.append(field);
      }
      review.append(bar);body.append(review);body.scrollTop=0;cancel.focus();
      root.WFNavigationMotion?.reveal(review);
    }
    function hero(title,value,hint,symbol='trophy'){
      const block=el('section','hero'),badge=el('div','medal'),info=el('div','heroText');
      info.append(el('span','',title),el('strong','',value),el('p','',hint));
      if(root.WFMarkChatApp){
        const mood=!board?.enabled?'🎁':symbol==='team'?'🏆':'🌟';
        badge.setAttribute('aria-hidden','true');
        badge.append(el('span','mood',mood),el('span','spark','✨'));
      }else badge.append(icon(symbol));
      block.append(info,badge);return block;
    }
    function metric(name,value){
      const item=el('div','metric');item.append(el('small','',t(name)),el('bdi','',value));return item;
    }
    function progress(label,value,goal,prize,symbol){
      const track=el('section','track'),bar=el('div','bar'),fill=el('div','fill');
      const step=label==='next'?goal:1000,remaining=Math.max(0,goal-value);
      const achieved=Math.min(step,Math.max(0,step-remaining));
      const ratio=achieved/step*100;
      fill.style.inlineSize=ratio+'%';bar.append(fill);
      bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',t(label));
      bar.setAttribute('aria-valuenow',String(achieved));bar.setAttribute('aria-valuemax',String(step));
      bar.setAttribute('aria-valuetext',t('left')+' '+score(remaining));
      track.append(icon(symbol),el('strong','',t(label)),el('bdi','',prize),bar,el('small','',number.format(value)+(locale==='ar'?' من ':' / ')+score(goal)));
      track.lastChild.classList.add('wr-totalLabel');
      const hint=el('bdi','goalRemaining',t('left')+' '+score(remaining));track.append(hint);
      return track;
    }
    function isStill(){
      return root.matchMedia('(prefers-reduced-motion: reduce)').matches||doc.documentElement.dataset.wfMotion==='reduced';
    }
    function ornament(kind='trophy',ratio=1){
      const art=el('div','jewel');art.setAttribute('aria-hidden','true');
      art.innerHTML='<svg class="wr-orbit" viewBox="0 0 100 100" fill="none" stroke-width="4"><circle cx="50" cy="50" r="45" stroke="#ffffff32"/><circle cx="50" cy="50" r="45" pathLength="100" stroke="#ffda8c" stroke-linecap="round" transform="rotate(-90 50 50)"/></svg>';
      const arc=art.querySelector('circle:last-child');
      arc.setAttribute('stroke-dasharray',Math.max(0,Math.min(1,ratio))*100+' 100');
      if(ratio<=0)arc.remove();
      const face=el('div','jewelFace');face.append(icon(kind));art.append(face);
      return art;
    }
    // A projected rank uses the same dense ranking as the board. Never infer another worker's paid or earned totals.
    function projection(row,detail,change){
      const next=(detail?.points??row.points)+change;
      const rank=1+new Set(board.rows.filter(r=>r.accountId!==row.accountId&&r.points>next).map(r=>r.points)).size;
      const box=el('div','estimate');
      const line=(label,value)=>{
        const line=el('div');line.append(el('span','',t(label)),el('bdi','',value));box.append(line);
      };
      line('forecast',score(next));line('nextRank','#'+number.format(rank));
      if(detail){
        const {available,option,goal}=tierState(detail,change);
        const levels=Math.max(0,Math.floor(next/1000)-detail.promotions);
        if(option)line('earned',tierLabel(option));
        if(goal)line('next',score(goal.points-available)+' · '+t('left'));
        if(levels)line('newLevel','+'+number.format(levels));
        if(detail.claim)box.append(el('p','muted',t('recovery')));
      }
      return box;
    }
    function calculator(row,detail){
      const box=el('details','planner'),label=el('summary'),inside=el('div','plannerBody');
      label.append(icon('calc'),el('strong','',t('simulation')),icon('down'));
      const field=el('label','field'),caption=el('span','',t('simulate')),slider=el('input'),out=el('div'),amount=el('bdi');
      slider.type='range';slider.min='1';slider.max='1000';slider.step='1';slider.dir='ltr';
      slider.id='wrTrial';caption.id='wrTrialLabel';slider.setAttribute('aria-labelledby',caption.id);
      const quick=el('div','choices');
      const update=()=>{
        const change=slider.valueAsNumber;
        amount.textContent=signed(change);slider.setAttribute('aria-valuetext',signed(change));
        out.replaceChildren(projection(row,detail,change));
      };
      const {available,goal}=tierState(detail);
      const next=goal?goal.points-available:0;
      const level=(detail.promotions+1)*1000-detail.points;
      for(const [key,value] of [['next',next],['promotion',level]]){
        if(value>0&&value<=1000)quick.append(button(key,()=>{slider.value=String(value);update();}));
      }
      slider.value=String(Math.min(1000,Math.max(1,next||level)));slider.oninput=update;update();
      field.append(caption,amount,slider);out.setAttribute('aria-live','polite');
      inside.append(field,quick,out);box.append(label,inside);return box;
    }
    function awards(detail){
      const shelf=el('section','case'),tiles=el('div','badges'),summary=el('p','badgeText');
      const milestones=[['start','star',10],['hundred','trophy',100],['thousand','crown',1000]];
      shelf.append(el('h3','',t('vault')),tiles,summary);summary.setAttribute('aria-live','polite');
      const high=detail.peakPoints??detail.points;
      for(const [label,glyph,threshold] of milestones){
        const earned=high>=threshold;
        const tile=button(label,b=>{
          const show=b.getAttribute('aria-pressed')!=='true';
          for(const child of tiles.children)child.setAttribute('aria-pressed',String(show&&child===b));
          summary.hidden=!show;
          summary.textContent=t(label)+' · '+score(threshold)+' · '+(earned?t('unlocked'):t('left')+' '+score(threshold-detail.points));
        });
        tile.dataset.obtained=String(earned);tile.setAttribute('aria-pressed','false');
        const disk=el('span','badgeDisk');disk.append(icon(glyph));
        tile.replaceChildren(disk,el('span','',t(label)),el('small','',earned?t('unlocked'):score(threshold)));
        tiles.append(tile);
      }
      summary.hidden=true;return shelf;
    }
    function hasAward(record){
      return record?.delta>0&&!record.paidUsd&&Number.isSafeInteger(record.earnedUsd)&&record.earnedUsd>=50&&record.earnedUsd%50===0;
    }
    function envelope(recipient,amount){
      const scene=el('div','envelope'),wallet=el('div','wallet'),paper=el('div','bill');
      scene.setAttribute('aria-hidden','true');scene.dir='ltr';
      const face=el('div','pocket'),label=el('div','letter'),logo=el('img','imprint');
      logo.alt='WOW FURNITURE';logo.src='/assets/wow-furniture-logo.svg';
      const name=el('bdi','addressee',recipient);name.dir='auto';
      const denomination=amount===200?100:amount;
      function bill(sheet){
        sheet.append(el('span','denomination','$'+number.format(denomination)));
        if(denomination!==50&&denomination!==100)return;
        const note=el('img','note');note.alt='';note.src='/assets/wow-reward-'+denomination+'.jpg';
        note.onerror=()=>note.remove();sheet.append(note);
      }
      bill(paper);
      logo.onerror=()=>logo.replaceWith(el('strong','','WOW FURNITURE'));
      label.append(logo,name);face.append(label);
      wallet.append(el('div','liner'));
      if(amount===200){
        const rear=el('div','bill');rear.classList.add('wr-rearBill');bill(rear);wallet.append(rear);
        paper.classList.add('wr-frontBill');
      }
      wallet.append(paper,face,el('div','flap'));
      scene.append(wallet);
      return scene;
    }
    function openMoment(record,trigger,detail){
      if(!check()||review||writing||!viewId)return;
      const title=heading.textContent,fragment=doc.createDocumentFragment(),scroll=body.scrollTop,oldStatus=status.textContent;
      const payment=paid(record),gain=record.delta>0;
      const gift=hasAward(record);
      const caption=t(payment?'payoutCard':gift?'envelope':gain?'earnCard':'deductionCard');
      const level=record.promotions>0;
      fragment.append(...body.childNodes);refresh.disabled=true;heading.textContent=caption;status.textContent='';
      review=el('section','moment');review.dataset.kind=payment?'paid':gain?'positive':'negative';
      restore=()=>{
        body.replaceChildren(fragment);heading.textContent=title;status.textContent=oldStatus;
        body.scrollTop=scroll;refresh.disabled=false;review=restore=null;
        trigger.focus({preventScroll:true});
      };
      const banner=el('div','hero');banner.classList.add('wr-certificate');
      const reward=payment?paymentLabel(record):signed(record.delta);
      const name=el('bdi','momentName',title),value=el('bdi','momentValue',reward);
      if(gift){
        banner.classList.add('wr-award');
        banner.append(envelope(title,record.earnedUsd));
        value.textContent=dollars.format(record.earnedUsd);value.dir='auto';
        // The recipient is printed on the envelope. Keep long names readable in full too.
        if(Array.from(title).length<=20)name.classList.add('wr-spoken');
        banner.append(name,value,el('bdi','ribbon',t('newAward')+' · '+reward));
      }else banner.append(ornament(payment?'check':level?'crown':gain?'trophy':'adjust'),name,value);
      if(!gift&&(record.earnedTry>0||record.earnedUsd>0))banner.append(el('bdi','ribbon',t('newAward')+' · '+awardLabel(record)));
      if(level)banner.append(el('bdi','ribbon',t('newLevel')+' +'+number.format(record.promotions)));
      const inner=el('div','momentBody'),date=Date.parse(record.createdAt);
      if(gift&&detail&&Number.isFinite(detail.paidUsd)&&Number.isFinite(detail.earnedUsd)){
        // The ledger records payments against the account, not against a specific award.
        const due=Math.max(0,detail.earnedUsd-detail.paidUsd);
        const dueTry=Math.max(0,(detail.earnedTry||0)-(detail.paidTry||0));
        inner.append(el('p','due',due||dueTry?t('totalDue')+' · '+totals(due,dueTry,detail):t('settled')));
      }
      if(record.note)inner.append(el('bdi','momentNote',record.note));
      if(Number.isFinite(record.points))inner.append(el('p','',t('balanceAfter')+' · '+score(record.points)));
      if(Number.isFinite(date))inner.append(el('time','muted',timestamp.format(date)));
      const actions=el('div','actions');
      if(gain&&!isStill())actions.append(button('replay',celebrate));
      actions.append(button('overview',goBack));
      inner.append(actions);review.append(banner,inner);body.append(review);body.scrollTop=0;
      heading.focus({preventScroll:true});root.WFNavigationMotion?.reveal(review);
      if(gain)celebrate();
    }
    function buildProfile(row,detail){
      const points=detail?.points??row.points,position=number.format(row.rank);
      const shared=board.rows.some(r=>r.rank===row.rank&&r.accountId!==row.accountId);
      const banner=el('section','hero');banner.classList.add('wr-profile');
      const info=el('div','heroText');
      if(chat)info.append(avatar(row));
      info.append(el('bdi','person',row.name),el('strong','',score(points)),el('span','rankLine',t(shared?'tied':'rank')+' #'+position));
      if(chat)info.querySelector('strong').prepend(el('small','rankingLabel',t('rankPoints')));
      const currentTier=detail&&tierState(detail);
      const deck=el('div','bannerCore');
      deck.append(info,ornament(detail?.promotions?'crown':'trophy',currentTier?.goal?currentTier.available/currentTier.goal.points:1));banner.append(deck);
      if(detail){
        const prize=el('div','destination'),{goal,available,option}=currentTier;
        const target=goal?t('next')+' · '+tierLabel(goal):t('earned');
        const value=goal?t('left')+' '+score(goal.points-available):tierLabel(option);
        prize.append(icon('star'),el('span','',target),el('bdi','',value));banner.append(prize);
      }
      return banner;
    }
    function privacyToggle(shell,jump){
      const toggle=button('hide',()=>{concealed=!concealed;updatePrivacy();});
      function updatePrivacy(){
        shell.classList.toggle('wr-concealed',concealed);
        toggle.setAttribute('aria-pressed',String(concealed));
        const title=t(concealed?'reveal':'hide');
        toggle.replaceChildren(icon(concealed?'eye':'hide'));
        if(jump){toggle.append(el('span','',title));jump.hidden=concealed;}
        else {toggle.title=title;toggle.setAttribute('aria-label',title);}
      }
      updatePrivacy();return toggle;
    }
    function privateTools(shell,ledger,detail){
      const actions=el('div','privateTools');
      const jump=button('viewActivity',()=>{
        ledger.tabIndex=-1;ledger.focus({preventScroll:true});ledger.scrollIntoView({block:'start',behavior:'instant'});
      });
      const toggle=privacyToggle(shell,jump);
      if(detail.history.length)actions.append(jump);
      actions.append(toggle);return actions;
    }
    function historyPanel(detail){
      const labels={
        all:'كل الحركات|All activity|Tüm işlemler|Toute l’activité|Все операции',
        gain:'نقاط مضافة|Points added|Eklenen puanlar|Points ajoutés|Начисления',
        loss:'نقاط مخصومة|Points deducted|Düşülen puanlar|Points retirés|Списания',
        payment:'دفعات|Payments|Ödemeler|Versements|Выплаты',
        milestone:'مكافآت وترقيات|Rewards & promotions|Ödüller ve terfiler|Primes et promotions|Премии и повышения',
        filter:'نوع الحركة|Activity type|İşlem türü|Type d’activité|Тип операции',
        search:'ابحث في الأسباب|Search reasons|Neden ara|Rechercher un motif|Поиск по причине',
        loaded:'النتائج من آخر الحركات المعروضة|Matches in recent entries|Son işlemlerdeki sonuçlar|Résultats parmi les entrées récentes|Совпадения среди последних записей',
        net:'الصافي|Net|Net|Solde|Итог',
        plus:'المضاف|Added|Eklenen|Ajouts|Добавлено',
        minus:'المخصوم|Deducted|Düşülen|Retraits|Списано',
        trend:'آخر تغيّرات النقاط، الأحدث أولًا|Recent point changes, newest first|Son puan değişimleri, en yeni önce|Évolution des points, du plus récent au plus ancien|Изменения баллов, сначала новые',
        view:'عرض الحركة|View entry|İşlemi göster|Voir le détail|Открыть запись',
        empty:'لا توجد حركات بعد|No activity yet|Henüz işlem yok|Aucune activité pour le moment|Операций пока нет'
      };
      const label=key=>labels[key].split('|')[index];
      const ledger=el('section','card'),history=detail.history;
      ledger.classList.add('wr-trail');ledger.append(el('h3','',t('history')));
      if(!history.length){ledger.append(el('p','muted',label('empty')));return ledger;}
      const tools=el('div','tools'),input=el('div','search'),search=el('input'),filter=el('select');
      const count=el('p','muted'),summary=el('div','trailSummary'),entries=el('ol','rows');
      count.setAttribute('role','status');count.setAttribute('aria-atomic','true');
      search.type='search';search.autocomplete='off';search.maxLength=240;search.dataset.rewardHistorySearch='';
      search.placeholder=label('search');search.setAttribute('aria-label',label('search'));
      filter.dataset.rewardHistoryFilter='';filter.setAttribute('aria-label',label('filter'));
      const matches={all:()=>true,gain:r=>r.delta>0,loss:r=>r.delta<0,payment:paid,
        milestone:r=>r.earnedTry>0||r.earnedUsd>0||r.promotions>0};
      for(const key of Object.keys(matches))filter.add(new Option(label(key),key));
      input.append(icon('search'),search);tools.append(input,filter);ledger.append(tools,count,summary,entries);
      const normalize=value=>String(value||'').trim().toLocaleLowerCase(locale).normalize('NFD')
        .replace(/[\u0640\u064b-\u065f\u0670\u0300-\u036f]/g,'').replace(/\s+/g,' ');
      const deltaText=new Intl.NumberFormat(locale,{numberingSystem:'latn',signDisplay:'exceptZero'});
      function stamp(record){
        const date=Date.parse(record.createdAt);
        return Number.isFinite(date)?timestamp.format(date):'';
      }
      function bind(target,record){
        target.type='button';target.onclick=()=>{
          if(target.isConnected&&check()&&!writing)openMoment(record,target,detail);
        };
      }
      function insights(rows){
        summary.replaceChildren();
        const changes=rows.filter(r=>r.delta);
        summary.hidden=!changes.length;if(summary.hidden)return;
        let plus=0,minus=0;
        for(const {delta} of changes){if(delta>0)plus+=delta;else minus+=delta;}
        const totals=el('div','trailTotals');
        for(const [key,value] of [['plus',plus],['minus',minus],['net',plus+minus]]){
          const cell=el('div');cell.dataset.total=key;
          const amount=el('bdi','',deltaText.format(value));amount.dir='ltr';
          cell.append(el('small','muted',label(key)),amount);totals.append(cell);
        }
        summary.append(totals);
        // SQL returns the latest 50 ledger rows in descending sequence order.
        // Show the five newest matching point changes on one signed linear scale.
        if(changes.length<2)return;
        const recent=changes.slice(0,5),peak=Math.max(...recent.map(r=>Math.abs(r.delta)));
        const chart=el('div','trailChart');
        chart.setAttribute('role','group');chart.setAttribute('aria-label',label('trend'));
        for(const record of recent){
          const mark=el('button','trailMark'),bar=el('span','trailBar');
          const value=el('bdi','',deltaText.format(record.delta));value.dir='ltr';
          bind(mark,record);mark.dataset.sign=record.delta>0?'gain':'loss';
          mark.title=[label('view'),signed(record.delta),stamp(record)].join(' · ');
          mark.setAttribute('aria-label',mark.title);
          bar.style.blockSize=(32*Math.abs(record.delta)/peak)+'px';
          mark.append(value,bar);chart.append(mark);
        }
        summary.append(el('small','muted',label('trend')),chart);
      }
      function draw(){
        if(!check())return;
        const query=normalize(search.value);
        const rows=history.filter(r=>matches[filter.value](r)&&normalize(r.note).includes(query));
        count.replaceChildren(label('loaded')+' ',el('bdi','',number.format(rows.length)+' / '+number.format(history.length)));
        insights(rows);entries.replaceChildren();
        if(!rows.length)entries.append(el('li','muted',t('none')));
        for(const record of rows){
          const item=el('li','event'),action=el('button','trailOpen'),text=el('span','trailText');
          const value=paid(record)?t('paidTitle')+' · '+paymentLabel(record):signed(record.delta);
          bind(action,record);action.title=label('view');
          text.append(el('bdi','eventValue',value),el('small','muted',stamp(record)));
          if(record.note)text.append(el('bdi','eventNote',record.note));
          if(record.earnedTry>0||record.earnedUsd>0)text.append(el('bdi','earned',t('newAward')+' · '+awardLabel(record)));
          if(record.redeemedPoints>0)text.append(el('bdi','earned',t('used')+' · '+score(record.redeemedPoints)));
          if(record.promotions>0)text.append(el('bdi','earned',t('promotions')+' +'+number.format(record.promotions)));
          action.append(text,icon('arrow'));item.append(action);entries.append(item);
        }
      }
      search.oninput=filter.onchange=draw;draw();return ledger;
    }
    function admin(){
      const box=el('section','card'),switcher=button('enable',b=>ask('enable',{enabled:!board.enabled},[t('title')],b),null,t(board.enabled?'disable':'enable'));
      box.append(switcher);
      if(!board.enabled)return box;
      const list=el('select'),field=el('label','field');list.name='delegateId';list.add(new Option(t('nobody'),''));
      for(const row of board.rows)if(row.accountId!==board.selfId)list.add(new Option(row.name,row.accountId));
      if(board.delegateId&&!board.rows.some(row=>row.accountId===board.delegateId)){
        const inactive=new Option(t('inactive'),board.delegateId);inactive.disabled=true;list.add(inactive);
      }
      list.value=board.delegateId||'';
      const save=button('delegate',b=>ask('delegate',{accountId:list.value||null,expectedDelegateId:board.delegateId||null},
        [list.selectedOptions[0].textContent,t('scope')],b));
      save.disabled=true;list.onchange=()=>{
        delegateChanged=list.value!==(board.delegateId||'');
        save.disabled=!delegateChanged;markHome();
      };
      field.append(t('assistant'),list);box.append(field,el('p','muted',t('scope')),save);return box;
    }
    const guideRole=()=>board?.canManage===true?'owner':'employee';
    const format=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
    // A local bookmark is only a viewing preference. Never use it to grant access or award points.
    const bookmarks=new Map();
    function guideKey(role){
      return ['wf-reward-view',guideEdition,workspaceId,actorId,role,locale].map(encodeURIComponent).join(':');
    }
    function bookmark(key){
      if(!workspaceId||!actorId)return null;
      if(bookmarks.has(key))return bookmarks.get(key);
      try{
        const saved=JSON.parse(root.localStorage.getItem(key));
        if(Number.isFinite(saved?.duration)&&saved.duration>0&&Number.isFinite(saved.position)&&
           saved.position>=0&&saved.position<saved.duration&&typeof saved.done==='boolean'&&
           (!saved.done||saved.position===0))return saved;
      }catch{/* Private browsing can disable storage. */}
      return null;
    }
    function updateGuideButton(trigger){
      const role=guideRole(),saved=!preview&&bookmark(guideKey(role));
      const done=saved?.done,resume=saved?.position>0;
      const compact=trigger.classList.contains('wr-compact');
      const caption=done?'replayGuide':resume?'resumeGuide':compact?'video':'videoGuide';
      trigger.dataset.viewing=done?'complete':resume?'resume':'new';
      const label=el('span','guideLabel',t(caption));
      let info='';
      if(done)info=t('watched');
      else if(resume)info=format(saved.position)+' / '+format(saved.duration);
      if(info){
        const hint=el('small','',info);if(resume)hint.dir='ltr';
        label.append(hint);
      }
      trigger.replaceChildren(icon(done?'check':resume?'resume':'play'),label);
      trigger.title=[t(role+'Video'),t(caption),info].filter(Boolean).join(' · ');
      trigger.setAttribute('aria-label',trigger.title);
    }
    function videoButton(compact=false){
      const trigger=button('videoGuide',openVideo);
      trigger.disabled=preview;
      trigger.setAttribute('aria-haspopup','dialog');
      trigger.classList.toggle('wr-compact',compact);
      updateGuideButton(trigger);
      return trigger;
    }
    function openVideo(trigger){
      const role=guideRole(),key=guideKey(role);
      const permitted=()=>chat&&!preview&&!!board&&(board.enabled||board.canManage===true)&&
        role===guideRole()&&!doc.hidden&&!source?.stop.signal.aborted;
      if(!permitted()||!atHome()||closeVideo)return;
      // A tablet guide replaces the standings in the existing Chat page.
      // Keep the same player and media session through rotation and split view.
      const touch=root.navigator.maxTouchPoints>0||root.matchMedia?.('(any-pointer: coarse)').matches;
      const shortSide=Math.min(root.screen?.width||0,root.screen?.height||0);
      const tablet=touch&&(shortSide>=600||(root.innerWidth>=951 && root.innerHeight>=500));
      const viewer=el(tablet?'section':'dialog','viewer'),bar=el('div','videoBar'),title=el('h3','',t(role+'Video'));
      title.id='wrVideoTitle';viewer.setAttribute('aria-labelledby',title.id);viewer.dataset.role=role;
      const isViewing=()=>tablet?viewer.isConnected&&dialog.hasAttribute('data-guide-screen'):viewer.open;
      const savedScroll=body.scrollTop;
      const label=el('div'),stage=el('div','videoStage'),video=el('video'),track=el('track');
      label.append(title,el('small','muted',t('videoLanguage')));
      video.dataset.edition=guideEdition;video.playsInline=true;video.disablePictureInPicture=true;video.disableRemotePlayback=true;
      video.setAttribute('controlslist','nodownload noremoteplayback nofullscreen');
      video.setAttribute('x-webkit-airplay','deny');video.setAttribute('aria-labelledby',title.id);
      video.draggable=false;viewer.oncontextmenu=viewer.ondragstart=event=>event.preventDefault();
      track.kind='captions';track.srclang=locale;track.label=t('videoLanguage');video.append(track);
      const dismiss=button('closeVideo',end,'close',t('close'));
      bar.append(label,dismiss);
      const controls=el('div','videoControls'),clock=el('span','videoTime','–:––');
      clock.dir='ltr';clock.setAttribute('role','timer');
      const play=button('playVideo',togglePlay,'play');
      const mute=button('muteVideo',()=>{video.muted=!video.muted;},'sound');
      function changeIcon(control,key,symbol){
        control.title=t(key);control.setAttribute('aria-label',t(key));control.replaceChildren(icon(symbol));
      }
      controls.append(play,clock,mute);
      const failure=el('div','videoNotice'),message=el('p'),retry=button('retryVideo',start);
      const emblem=el('span','videoLoading');
      emblem.setAttribute('aria-hidden','true');emblem.append(icon('trophy'),icon('play'));
      message.setAttribute('role','status');failure.append(emblem,message,retry);
      stage.append(video,failure);viewer.append(bar,stage,controls);dialog.append(viewer);
      let timer,transfer,movieURL,captionURL;
      let ready=false,position=0,completed=false,lastSave=0,refreshAfterVideo=false;
      function savePosition(){
        if(!ready||!workspaceId||!actorId||!Number.isFinite(video.duration)||video.duration<=0)return;
        if(!completed&&(position<=0||position>=video.duration))return;
        const saved={position:completed?0:position,duration:video.duration,done:completed};
        bookmarks.set(key,saved);lastSave=position;
        try{root.localStorage.setItem(key,JSON.stringify(saved));}catch{/* Session fallback. */}
      }
      function showTime(){
        const text=completed?t('watched'):format(position)+' / '+format(video.duration);
        clock.dir=completed?'auto':'ltr';
        if(clock.textContent!==text)clock.textContent=text;
      }
      // Only the in-app resume and replay actions can move the playback cursor.
      // Reject native media-key seeks as well as dragging to the end.
      function keepPosition(){
        if(ready&&Math.abs(video.currentTime-position)>.001)video.currentTime=position;
      }
      video.onseeking=keepPosition;
      video.onratechange=()=>{
        if(video.playbackRate!==1)video.playbackRate=1;
        if(video.defaultPlaybackRate!==1)video.defaultPlaybackRate=1;
      };
      function progress(){
        if(!ready||completed||video.seeking||video.playbackRate!==1||!Number.isFinite(video.duration))return;
        const time=video.currentTime;
        // A busy device may dispatch timeupdate late. Check actual played ranges instead
        // of forcing a rewind just because a frame or event arrived late.
        if(time>position+.05){
          const ranges=video.played;
          let contiguous=position;
          for(let i=0;i<ranges.length&&ranges.start(i)<=contiguous+.05;i++){
            contiguous=Math.max(contiguous,ranges.end(i));
          }
          if(time>contiguous+.05){keepPosition();return;}
        }
        if(time<position){keepPosition();return;}
        position=time;showTime();
        if(position-lastSave>=2)savePosition();
      }
      video.ontimeupdate=progress;
      video.onvolumechange=()=>changeIcon(mute,video.muted?'soundVideo':'muteVideo',video.muted?'silent':'sound');
      let controlsTimer;
      function revealControls(){
        if(!tablet||closeVideo!==end)return;
        clearTimeout(controlsTimer);
        viewer.removeAttribute('data-playing-only');
        if(video.paused||video.ended||!failure.hidden)return;
        controlsTimer=setTimeout(()=>{
          if(!video.paused&&!video.ended&&failure.hidden&&closeVideo===end)
            viewer.setAttribute('data-playing-only','');
        },2800);
      }
      function syncPlay(){
        revealControls();
        changeIcon(play,completed?'replayVideo':video.paused?'playVideo':'pauseVideo',
          completed?'refresh':video.paused?'play':'pause');
      }
      video.onplay=syncPlay;
      video.onpause=()=>{progress();savePosition();syncPlay();};
      video.onended=()=>{
        if(!ready||!video.ended||video.seeking||!permitted()||!check())return;
        progress();
        if(Math.abs(position-video.duration)>.05)return;
        completed=true;savePosition();showTime();syncPlay();
      };
      function togglePlay(){
        if(play.disabled||!isViewing()||!check()||!permitted())return;
        if(!video.paused&&!video.ended){video.pause();progress();savePosition();return;}
        if(completed){completed=false;position=lastSave=0;video.currentTime=0;showTime();}
        const active=transfer.signal;
        video.play().catch(error=>{
          if(active.aborted||!isViewing()||error.name==='AbortError')return;
          if(error.name==='NotAllowedError'){syncPlay();play.focus({preventScroll:true});}
          else failed(error);
        });
      }
      stage.onclick=event=>{
        if(!failure.hidden||event.target!==video)return;
        if(viewer.hasAttribute('data-playing-only'))revealControls();
        else togglePlay();
      };
      function releaseMedia(){
        transfer?.abort();clearTimeout(timer);video.pause();
        progress();savePosition();ready=false;
        video.removeAttribute('src');track.removeAttribute('src');video.load();
        if(movieURL)URL.revokeObjectURL(movieURL);
        if(captionURL)URL.revokeObjectURL(captionURL);
        movieURL=captionURL=null;
        for(const item of [play,mute])item.disabled=true;
      }
      function failed(error){
        if(!isViewing()||transfer?.signal.aborted)return;
        releaseMedia();
        const denied=[401,403].includes(error?.status)||[error?.code,error?.message].includes('ACCESS_DENIED');
        emblem.hidden=true;message.classList.remove('wr-spoken');
        message.textContent=t(denied?'videoDenied':'videoError');failure.hidden=false;retry.hidden=false;
      }
      async function start(){
        if(!isViewing()||!permitted()||!check())return;
        releaseMedia();transfer=new AbortController();
        const active=transfer.signal;
        emblem.hidden=false;message.classList.add('wr-spoken');
        message.textContent=t('loadingVideo');retry.hidden=true;failure.hidden=false;
        label.querySelector('[role=status]')?.remove();
        timer=setTimeout(failed,30000);
        try{
          const grant=await request('guide',{});
          if(active.aborted||!check()||!permitted())return;
          const asset=await guideAsset(grant,role,locale,active);
          if(active.aborted||!check()||!permitted())return;
          captionURL=URL.createObjectURL(asset.captions);track.src=captionURL;
          movieURL=URL.createObjectURL(asset.movie);video.src=movieURL;
          video.onloadedmetadata=()=>{
            if(active.aborted||!check()||!permitted())return;
            // Only the reviewed square masters have a crop-safe central frame.
            if(video.videoWidth===1200&&video.videoHeight===1200)stage.dataset.frame='square';
            else delete stage.dataset.frame;
            const saved=bookmark(key);
            position=lastSave=saved&&Math.abs(saved.duration-video.duration)<.01?saved.position:0;
            ready=true;completed=false;
            if(position)video.currentTime=position;
            for(const item of [play,mute])item.disabled=false;
            showTime();togglePlay();
          };
          video.onloadeddata=video.onplaying=()=>{
            if(active.aborted||video.readyState<2)return;
            clearTimeout(timer);failure.hidden=true;
          };
          video.preload='auto';video.load();
        }catch(error){if(!active.aborted)failed(error);}
      }
      video.onerror=()=>{if(video.error)failed(video.error);};
      track.onerror=()=>{
        if(!captionURL||!isViewing())return;
        if(!label.querySelector('[role=status]')){
          const note=el('small','muted',t('noCaptions'));note.setAttribute('role','status');label.append(note);
        }
      };
      const life=new AbortController();
      const mounted=new MutationObserver(()=>{
        if(!viewer.isConnected||!dialog.open||!isViewing()||!permitted()||viewer.closest('[hidden]'))end();
      });
      function end(){
        if(closeVideo!==end)return;
        closeVideo=null;clearTimeout(controlsTimer);life.abort();mounted.disconnect();releaseMedia();track.remove();
        if(tablet){
          dialog.removeAttribute('data-guide-screen');
          viewer.remove();
          body.scrollTop=savedScroll;
        }else{
          viewer.close();viewer.remove();
        }
        if(trigger.isConnected)updateGuideButton(trigger);
        if(dialog.open&&dialog.isConnected&&current()&&!doc.hidden){
          const target=trigger.isConnected?trigger:body.querySelector('[data-reward-action=videoGuide]');
          target?.focus({preventScroll:true});
        }
        if(refreshAfterVideo)queueMicrotask(()=>{if(check()&&atHome()&&!closeVideo)read();});
      }
      closeVideo=end;viewer.onclose=end;
      end.networkChanged=()=>{refreshAfterVideo=true;};
      viewer.oncancel=event=>{event.preventDefault();end();};
      viewer.onkeydown=event=>{
        if(event.key==='Escape'){
          event.stopPropagation();
          if(tablet){event.preventDefault();end();}
          return;
        }
        if(['ArrowLeft','ArrowRight','Home','End','MediaFastForward','MediaRewind'].includes(event.key))event.preventDefault();
        if(event.key===' '&&!event.target.closest('button')){event.preventDefault();togglePlay();}
      };
      doc.addEventListener('visibilitychange',()=>{if(doc.hidden)end();},{signal:life.signal});
      if(tablet){
        dialog.setAttribute('data-guide-screen','');
        viewer.addEventListener('focusin',revealControls,{signal:life.signal});
        viewer.addEventListener('keydown',revealControls,{signal:life.signal});
        controls.addEventListener('click',revealControls,{signal:life.signal});
        viewer.addEventListener('pointermove',event=>{
          if(event.pointerType==='mouse')revealControls();
        },{signal:life.signal});
      }else{
        viewer.showModal();
        mounted.observe(viewer,{attributes:true,attributeFilter:['open']});
      }
      for(let node=dialog;node;node=node.parentElement){
        mounted.observe(node,{childList:true,attributes:true,attributeFilter:['open','hidden']});
      }
      dismiss.focus({preventScroll:true});start();
    }
    // Keep the same photo, privacy control and focus while the private read
    // resolves. A public ranking is never a substitute for spendable points.
    function mountBalanceCard(shell,summary,self){
      const card=el('section','balanceCard'),top=el('div','cardOwner');
      card.classList.add('wr-profile');
      const brand=el('img','cardBrand');
      brand.alt='WOW Furniture';brand.src='/assets/wow-furniture-logo.svg';
      top.append(avatar(self),el('bdi','person',self.name),brand);
      const tools=el('div','cardTools'),chip=el('span','cardChip');
      chip.setAttribute('aria-hidden','true');
      tools.append(chip,privacyToggle(shell));
      const fields=el('div','balances'),hidden=el('span','balanceHidden',t('amountsHidden'));
      fields.dataset.rewardPrivate='';
      const field=(label,cls)=>{
        const group=el('div'),value=el('bdi',cls,'—');
        group.append(el('span','',t(label)),value);fields.append(group);
        return value;
      };
      const points=field('availablePoints','walletPoints'),amount=field('bestReward','walletAmount');
      const meter=el('div','balanceMeter'),fill=el('span');
      meter.hidden=true;meter.dataset.rewardPrivate='';meter.append(fill);
      card.append(top,tools,fields,hidden,meter);summary.append(card);
      return detail=>{
        const {available,option,goal}=tierState(detail);
        const pending=detail.claim;
        points.textContent=score(available);
        if(pending)amount.previousSibling.textContent=t('requestedReward');
        amount.textContent=pendingLabel(pending,option,detail);
        const target=goal?.points??option.points;
        const now=Math.min(target,Math.max(0,available));
        meter.hidden=false;meter.setAttribute('role','progressbar');
        meter.setAttribute('aria-label',t(goal?'next':'bestReward'));
        meter.setAttribute('aria-valuenow',String(now));
        meter.setAttribute('aria-valuemax',String(target));
        const hint=goal?t('untilReward').replace('{n}',score(target-available)).replace('{amount}',tierLabel(goal)):t('earned');
        meter.setAttribute('aria-valuetext',hint);
        fill.style.inlineSize=100*now/target+'%';
        if(goal&&!pending){
          const next=el('span','nextHint',hint);next.dataset.rewardPrivate='';card.append(next);
        }
      };
    }
    function renderMine(self,host){
      const shell=el('section','layout'),summary=el('div','aside'),guide=el('div','card');
      shell.classList.add('wr-mine');shell.append(summary,guide);host.append(shell);
      if(!self){
        guide.append(el('h3','',t('guide')),videoButton(),el('p','',t('rules')));
        const person=root.WFAccountAccess?.actor?.();
        const name=person?.id===actorId?person.name:null;
        const block=hero(t('mine'),name||t('team'),t(board.canManage?'ownerGuide':'scoring'),'team');
        if(name)block.firstChild.prepend(avatar({accountId:actorId,name}));
        summary.append(block);
        if(board.canManage)summary.append(admin());
        return;
      }
      shell.classList.add('wr-walletPage');guide.classList.add('wr-walletLinks');
      const updateBalance=mountBalanceCard(shell,summary,self);
      if(!preview&&online()){
        const details=button('profile',()=>read(self.accountId),null,t('myDetails'));
        details.prepend(icon('calc'));guide.append(details);
      }
      guide.append(videoButton());
      if(chat&&!preview&&board.enabled&&self.accountId===actorId&&typeof openTeam==='function'){
        const idea=button('teamIdea',b=>{
          if(!atHome()||closeVideo||preview||!board?.enabled)return;
          if(!openTeam(dispose)){b.disabled=true;b.textContent=t('inactive');}
        },null,t('ideaLink'));
        idea.prepend(icon('team'));guide.append(idea);
      }
      if(preview||!online())return;
      const valid=()=>summary.isConnected&&check()&&homeSection==='mine'&&atHome()&&!preview&&board?.selfId===self.accountId;
      // Keep the live private balance scoped to this mounted page, never the
      // reusable standings cache. A late response cannot replace another view.
      // Coalesce rapid tab switches only until this board's private read settles.
      // Refresh, account changes and writes start a new generation, never a cached balance.
      if(personalRead?.epoch!==epoch){
        const flight={epoch};
        personalRead=flight;
        flight.result=Promise.resolve().then(()=>personalRead===flight&&check()?request('detail',{accountId:self.accountId}):null)
          .finally(()=>{if(personalRead===flight)personalRead=null;});
      }
      personalRead.result.then(detail=>{
        if(!valid())return;
        if(detail?.accountId!==self.accountId||![detail.points,detail.earnedUsd,detail.promotions].every(Number.isFinite))throw Error('INVALID_RESPONSE');
        if(!Number.isSafeInteger(detail.cyclePoints))throw Error('INVALID_RESPONSE');
        updateBalance(detail);
        const panel=payout(detail,true,true);
        panel.dataset.rewardPrivate='';summary.append(panel);
      }).catch(error=>{
        if(!valid())return;
        if([401,403].includes(error?.status)||error?.code==='ACCESS_DENIED'){dispose();return;}
        status.textContent=t('retry');
      });
    }
    function teamSummary(rows){
      // Team metrics always describe the full standings, including zero and negative balances.
      const summary=el('div','teamSummary');
      const points=rows.map(row=>row.points).filter(Number.isFinite);
      const average=points.reduce((sum,n)=>sum+n,0)/points.length;
      const decimal=new Intl.NumberFormat(locale,{numberingSystem:'latn',maximumFractionDigits:1});
      for(const [id,emoji,value] of [['bestScore','🏆',points.reduce((best,n)=>Math.max(best,n),-Infinity)],['averageScore','📊',average]]){
        const tile=el('div','stat'),mark=el('span','statMark',emoji),amount=el('strong');
        mark.setAttribute('aria-hidden','true');
        tile.dataset.stat=id;
        if(Number.isFinite(value)){
          const display=decimal.format(value);
          amount.append(el('bdi','',display),el('small','',pointUnit(value)));
        }else amount.textContent='—';
        tile.append(mark,el('span','statTitle',t(id)),amount);
        summary.append(tile);
      }
      return summary;
    }
    function renderBoard(){
      page(null,t('title'));
      const self=board.rows.find(r=>r.accountId===board.selfId);
      const host=chat&&board.enabled?el('div','pages'):body;
      if(chat&&board.enabled&&homeSection==='mine'){body.append(host);renderMine(self,host);return;}
      const shell=el('div','layout'),aside=el('div','aside'),main=el('section','card');
      host.append(shell);shell.append(aside,main);
      if(!board.enabled){
        shell.classList.add('wr-paused');main.remove();
        aside.append(hero(t('title'),t('off'),t('rules')));
        if(chat&&board.canManage)aside.append(videoButton());
        if(board.canManage)aside.append(admin());return;
      }
      const rows=board.rows.slice().sort((a,b)=>a.rank-b.rank);
      if(chat){
        shell.classList.add('wr-standings');aside.remove();
      }else if(self){
        const higher=rows.find(r=>r.rank===self.rank-1);
        const block=hero(t('current'),'#'+number.format(self.rank),higher?score(higher.points-self.points)+' '+t('gap'):t('first'));
        if(!preview)block.firstChild.append(button('profile',()=>read(self.accountId)));
        aside.append(block);
      }else aside.append(hero(t('team'),number.format(rows.length),t('rules'),'team'));
      const canGive=board.canAward&&rows.some(row=>row.accountId!==board.selfId);
      if(!chat&&board.canManage)aside.append(admin());
      if(chat||canGive||board.rosterFirst){
        shell.classList.add('wr-rosterFirst');shell.prepend(main);
      }
      if(!chat&&self)aside.append(el('p','rules',t('rules')));
      const search=el('input'),order=el('select'),tools=el('div','tools'),input=el('div','search'),list=el('ol','rows');
      search.type='search';search.placeholder=t('search');search.setAttribute('aria-label',t('search'));search.value=query;
      search.dataset.rewardSearch='';input.append(icon('search'),search);
      order.setAttribute('aria-label',t('order'));order.dataset.rewardOrder='';
      if(!self&&sort==='near')sort='high';
      for(const key of self?['high','low','near']:['high','low'])order.add(new Option(t(key),key,false,key===sort));
      const groups=el('div','choices'),reset=button('reset',()=>{
        search.value=query='';order.value=sort='high';group='allTeam';filter();
        (chat?tools.querySelector('[data-reward-action=group]'):search).focus({preventScroll:true});
      });
      groups.setAttribute('role','group');groups.setAttribute('aria-label',t('group'));
      for(const key of ['allTeam','podium','recoveryGroup'])groups.append(button(key,()=>{group=key;filter();}));
      const matches=el('div','matches'),count=el('span','muted');
      if(chat){
        const options=el('div','options'),toggle=button('group',()=>{
          filtersOpen=!filtersOpen;options.hidden=!filtersOpen;
          toggle.setAttribute('aria-expanded',String(filtersOpen));
          if(filtersOpen)root.WFNavigationMotion?.reveal(options);
        },'sliders');
        options.id='wrRosterOptions';options.hidden=!filtersOpen;options.append(order,groups);
        toggle.setAttribute('aria-expanded',String(filtersOpen));toggle.setAttribute('aria-controls',options.id);
        search.placeholder=t('search');
        tools.append(input,toggle,videoButton(true));
        count.setAttribute('role','status');reset.prepend(icon('close'));matches.append(count,reset);
        list.setAttribute('aria-label',t('board'));
        main.append(teamSummary(rows),tools,options,matches,list);
      }else{
        const intro=el('div','rosterTitle'),label=el('div');
        label.append(el('h3','',t('board')));
        if(canGive){
          intro.append(icon('gift'));label.append(el('p','muted',t('grantHint')));
        }
        intro.append(label);
        if(board.canManage)intro.append(button('manage',()=>{
          const first=aside.querySelector('[data-reward-action=enable]');
          first.focus({preventScroll:true});first.scrollIntoView({block:'center'});
        }));
        tools.append(input,order);main.append(intro,tools,groups,list,reset);
      }
      let results,shown=0,more;
      function appendRows(limit,fromButton=false){
        const start=shown,end=Math.min(limit,results.length);
        const batch=doc.createDocumentFragment();
        for(let i=start;i<end;i++){
          const row=results[i];
          const own=row.accountId===board.selfId,link=!preview&&(own||board.canManage||board.canAward);
          const li=el('li'),entry=el(link?'button':'div','row'),rank=el('bdi','rank','#'+number.format(row.rank));
          const person=el('bdi','name',row.name);
          li.setAttribute('aria-posinset',String(i+1));li.setAttribute('aria-setsize',String(results.length));
          if(own){entry.classList.add('wr-self');person.append(el('small','',t('me')));}
          if(row.rank<=3)rank.dataset.place=row.rank;
          if(chat){
            const identity=el('span','identity');identity.append(rank,avatar(row));entry.append(identity);
          }else entry.append(rank);
          const value=el('bdi','score',chat?number.format(row.points):score(row.points));
          if(chat)value.append(el('small','',pointUnit(row.points)));
          entry.append(person,value);
          if(link){
            entry.type='button';entry.dataset.rewardAccount=row.accountId;
            if(!own&&canGive){
              const gift=el('span','grant');gift.append(icon('gift'),el('span','',t('grant')));
              if(chat)gift.title=t('grant');
              entry.classList.add('wr-recipient');entry.append(gift);
            }else if(!chat||canGive)entry.append(icon('arrow'));
            entry.onclick=()=>{if(!entry.isConnected||!check()||writing||preview)return;anchor={id:row.accountId,scroll:body.scrollTop};read(row.accountId);};
          }
          li.append(entry);batch.append(li);
        }
        list.append(batch);shown=end;
        if(fromButton&&shown>start){
          const first=list.children[start].firstElementChild;
          if(first.tagName!=='BUTTON')first.tabIndex=-1;
          first.focus({preventScroll:true});
          first.scrollIntoView({block:'nearest'});
        }
        if(shown>=results.length){moreObserver?.disconnect();moreObserver=null;more?.remove();more=null;}
      }
      function extend(fromButton){
        if(!more?.isConnected||shell.hidden||!check()||writing||review||viewId)return;
        rosterLimit=shown+batchSize;
        appendRows(rosterLimit,fromButton);
      }
      function filter(){
        const name=query.trim().toLocaleLowerCase(locale);
        for(const b of groups.children)b.setAttribute('aria-pressed',String(b.dataset.rewardAction===group));
        reset.hidden=!query&&group==='allTeam'&&sort==='high';
        if(chat)tools.classList.toggle('wr-filtered',group!=='allTeam'||sort!=='high');
        const visible=rows.filter(row=>(group==='allTeam'||(group==='podium'?row.rank<=3:row.points<0))&&(sort!=='near'||Math.abs(self.rank-row.rank)<=2)&&(!name||row.name.toLocaleLowerCase(locale).includes(name)));
        if(sort==='low')visible.sort((a,b)=>a.points-b.points);
        if(chat){
          matches.hidden=reset.hidden;
          if(!matches.hidden)count.replaceChildren(t('matches')+' ',el('bdi','',number.format(visible.length)+' / '+number.format(rows.length)));
        }
        // Reuse the mounted photos if a keystroke didn't change the matches.
        if(results){
          if(results.length===visible.length&&results.every((row,i)=>visible[i]===row))return;
          rosterLimit=batchSize;
          if(chat&&body.scrollTop>0)body.scrollTop=0;
        }
        if(photos)for(const face of list.querySelectorAll('.wr-avatar'))photos.unobserve(face);
        moreObserver?.disconnect();moreObserver=null;more?.remove();more=null;
        results=visible;shown=0;list.replaceChildren();
        if(!visible.length){list.append(el('li','muted',t('none')));return;}
        // Restore the selected person even if ranks changed on the detail read.
        if(anchor?.id)rosterLimit=Math.max(rosterLimit,visible.findIndex(row=>row.accountId===anchor.id)+1);
        appendRows(rosterLimit);
        if(shown===results.length)return;
        more=button('moreWorkers',()=>extend(true));list.after(more);
        if(root.IntersectionObserver){
          moreObserver=new root.IntersectionObserver(entries=>{
            if(entries.some(e=>e.target===more&&e.isIntersecting)&&doc.activeElement!==more)extend(false);
          },{root:body,rootMargin:'320px 0px'});
          moreObserver.observe(more);
        }
      }
      search.oninput=()=>{query=search.value;filter();};order.onchange=()=>{sort=order.value;filter();};filter();
      // Attach the standings once the filter and all its rows are ready.
      if(host!==body)body.append(host);
    }
    function adjustment(row,detail){
      const form=el('section','card'),delta=el('input'),note=el('textarea');
      form.classList.add('wr-adjustment');delta.inputMode='numeric';
      delta.name='delta';delta.type='number';delta.min='-1000';delta.max='1000';delta.step='1';delta.required=true;delta.dir='ltr';
      note.name='note';note.maxLength=240;note.rows=2;note.required=true;note.dir='auto';
      const points=el('label','field',t('delta')),reason=el('label','field',t('note'));
      // Some mobile numeric keyboards omit the minus key.
      const controls=el('div','signs');controls.dir='ltr';
      const sign=factor=>{delta.value=String(factor*Math.abs(delta.valueAsNumber||1));validate();};
      const minus=button('minus',()=>sign(-1),null,'−'),plus=button('plus',()=>sign(1),null,'+');
      for(const control of [minus,plus]){
        const text=t(control.dataset.rewardAction);control.setAttribute('aria-label',text);control.title=text;
      }
      points.htmlFor=delta.id='wfRewardDelta';
      controls.append(minus,delta,plus);reason.htmlFor=note.id='wfRewardReason';
      const overHold=amount=>detail?.claim?.points>0&&amount<0&&tierState(detail,amount).available<0;
      const submit=button('award',b=>{
        const change=delta.valueAsNumber,why=note.value.trim();
        if(overHold(change))return;
        if(!delta.reportValidity()||!Number.isInteger(change)||!change){delta.focus();return;}
        if(!note.reportValidity()||!why||why.length>240){note.focus();return;}
        ask('award',{accountId:row.accountId,delta:change,note:why},[row.name,signed(change),why],b);
      });
      const presets=el('div','choices'),reasons=el('div','choices'),estimate=el('div','projection');
      estimate.setAttribute('aria-live','polite');presets.dir='ltr';
      const title=el('h3','adjustTitle'),kind=el('span');title.append(icon('gift'),kind);
      for(const [box,id] of [[presets,'quick'],[reasons,'suggestions']]){
        box.setAttribute('role','group');box.setAttribute('aria-label',t(id));
      }
      for(const amount of [-5,-1,1,5,10]){
        const choose=button('preset',()=>{delta.value=String(amount);validate();},null,(amount>0?'+':'')+number.format(amount));
        choose.dir='ltr';choose.dataset.value=amount;presets.append(choose);
      }
      let suggestion=null;
      function validate(){
        const amount=delta.valueAsNumber;
        kind.textContent=t(amount<0?'minus':'grant');
        submit.textContent=t(amount<0?'reviewLoss':'reviewGain');
        form.dataset.direction=amount<0?'loss':'gain';
        if(suggestion&&amount&&Math.sign(amount)!==suggestion.sign){
          if(note.value===suggestion.text)note.value='';
          suggestion=null;
        }
        for(const b of presets.children)b.setAttribute('aria-pressed',String(amount===Number(b.dataset.value)));
        estimate.hidden=!delta.validity.valid||!amount;
        estimate.replaceChildren();
        if(!estimate.hidden)estimate.append(overHold(amount)?el('p','holdLimit',t('holdLimit')):projection(row,detail,amount));
        reasons.hidden=Boolean(note.value.trim())||estimate.hidden;
        reason.textContent=t(reasons.hidden?'note':'reasonHint');
        if(!reasons.hidden&&!reasons.matches(':focus-within')){
          reasons.replaceChildren();
          for(const key of amount<0?['correction']:['quality','help','delivery']){
            reasons.append(button(key,()=>{if(!note.value.trim()){note.value=t(key);suggestion={text:note.value,sign:Math.sign(delta.valueAsNumber)};validate();submit.focus({preventScroll:true});submit.scrollIntoView({block:'nearest'});}}));
          }
        }
        plus.setAttribute('aria-pressed',String(delta.valueAsNumber>0));
        minus.setAttribute('aria-pressed',String(delta.valueAsNumber<0));
        submit.disabled=overHold(amount)||!delta.validity.valid||!delta.valueAsNumber||!note.value.trim()||note.value.trim().length>240;
      }
      delta.oninput=validate;note.oninput=()=>{suggestion=null;validate();};validate();
      form.append(title,points,controls,presets,reason,reasons,note,estimate,submit);return form;
    }
    function tierState(detail,change=0){
      const currency=useTry(detail)?'TRY':'USD';
      const tiers=tiersByCurrency[currency].map(([points,amount])=>({points,amount,currency}));
      const available=(detail.cyclePoints??detail.points)-(detail.claim?.points||0)+change;
      const options=tiers.filter(tier=>tier.points<=available);
      return {tiers,available,option:options.at(-1),goal:tiers[options.length]};
    }
    function addGoals(node,detail){
      const {available,goal}=tierState(detail);
      if(goal)node.append(progress('next',available,goal.points,tierLabel(goal),'trophy'));
      node.append(progress('promotion',detail.points,(detail.promotions+1)*1000,'+1','up'));
    }
    function rewardReceipt(amount,caption,inTry=false){
      const bar=el('div','receipt'),info=el('div','receiptText');
      info.append(el('span','',caption),el('bdi','',money(amount,inTry)));
      bar.append(info);
      if(!inTry&&[50,100,200].includes(amount))bar.append(envelope('',amount));
      else bar.append(icon('gift'));
      return bar;
    }
    function payout(detail,self,compact=false){
      const {available,option,tiers}=tierState(detail);
      const ticket=detail.claim,panel=el('section','card'),label=el('div','payHead');
      panel.classList.add('wr-payPanel');
      const own=self&&detail.accountId===actorId&&detail.lastEventId&&Number.isSafeInteger(detail.cyclePoints);
      const mayRequest=own&&detail.canRequest===true;
      label.append(el('strong','',t('cycle')),el('bdi','',score(detail.cyclePoints??detail.points)));
      if(!compact)panel.append(label);
      const desc=el('p','muted',t(compact?'payrollNote':'payday'));
      if(ticket){
        if(self)draftTier=null;
        const inTry=ticket.currency==='TRY'||ticket.amountTry>0;
        const value=inTry?ticket.amountTry:ticket.amountUsd;
        if(!compact)panel.append(rewardReceipt(value,t('inQueue'),inTry));
        const stamp=Date.parse(ticket.requestedAt);
        if(Number.isFinite(stamp)){
          const time=el('time','requested',t('requestedOn')+' · '+timestamp.format(stamp));
          time.dateTime=new Date(stamp).toISOString();panel.append(time);
        }
        panel.append(el('bdi','',ticket.points?t('reserved')+' · '+score(ticket.points):t('legacyDue')));
        if(!compact)panel.append(el('bdi','',t('carry')+' · '+score(available)));
        panel.append(desc);
        if(own)panel.append(button('withdraw',b=>ask('withdraw',{claimId:ticket.claimId},
          [['afterCancel',score(detail.cyclePoints)]],b,value,inTry)));
        return panel;
      }
      const choices=el('div','tierChoices'),hint=el('bdi','tierHint');
      choices.setAttribute('role','group');choices.setAttribute('aria-label',t(self?'chooseTier':'cycle'));
      hint.setAttribute('aria-live','polite');
      let selected;
      const submit=button('claim',b=>{
        if(!selected||!mayRequest)return;
        const inTry=selected.currency==='TRY';
        ask('claim',{points:selected.points,expectedEventId:detail.lastEventId,...(inTry?{currency:'TRY'}:{})},
          [['cycle',score(available)],['reserved',score(selected.points)],['carry',score(available-selected.points)]],b,selected.amount,inTry);
      });
      const pick=tier=>{
        selected=tier;
        submit.disabled=!tier;
        for(const b of choices.children){
          const active=Number(b.dataset.points)===tier?.points;
          b.setAttribute('aria-pressed',String(active));
          b.firstChild.replaceWith(icon(active?'check':b.disabled?'star':'gift'));
        }
        if(tier){
          hint.textContent=t('carry')+' · '+score(available-tier.points);
          submit.textContent=t('claim')+' · '+tierLabel(tier);
        }else hint.textContent=t('updatedBalance');
      };
      for(const tier of tiers){
        const tile=button('selectTier',()=>{
          if(!mayRequest||tier.points>available||!panel.isConnected)return;
          draftTier={event:detail.lastEventId,points:tier.points,balance:available,currency:tier.currency};
          pick(tier);
        },null,'');
        tile.dataset.points=String(tier.points);
        tile.disabled=!mayRequest||tier.points>available;
        tile.append(icon(tier.points<=available?'check':'star'),el('bdi','',tierLabel(tier)),el('small','',score(tier.points)));
        choices.append(tile);
      }
      if(compact&&option&&mayRequest)panel.append(el('strong','chooseTitle',t('chooseTier')));
      panel.append(choices);
      if(option&&mayRequest){
        panel.append(hint,submit);
        const previous=draftTier&&draftTier.event===detail.lastEventId&&draftTier.balance===available
          ?tiers.find(tier=>tier.currency===draftTier.currency&&tier.points===draftTier.points&&tier.points<=available):null;
        pick(draftTier?previous:option);
      }else pick(option);
      if(!detail.rewardTryOnly&&detail.legacyDueUsd>0){
        const amount=t('legacyDue')+' · '+dollars.format(detail.legacyDueUsd);
        panel.append(mayRequest?button('claim',b=>ask('claim',{points:0,expectedEventId:detail.lastEventId},
          [['cycle',score(available)],t('payday')],b,detail.legacyDueUsd),null,t('claim')+' · '+amount):el('bdi','',amount));
      }
      if(!compact||mayRequest&&(option||!detail.rewardTryOnly&&detail.legacyDueUsd>0))panel.append(desc);
      return panel;
    }
    function renderDetail(row,detail){
      page(row.accountId,row.name);
      const shell=el('div','layout'),left=el('div','aside'),right=el('div','aside');
      shell.append(left,right);body.append(shell);
      const points=detail?.points??row.points;
      left.append(buildProfile(row,detail));
      if(board.canAward&&row.accountId!==board.selfId){
        shell.classList.add('wr-grantPage');
        left.append(adjustment(row,detail));
        if(!detail){right.remove();shell.classList.add('wr-paused');}
      }
      if(!detail)return;
      const metrics=el('section','metrics');
      metrics.append(metric('pending',pendingLabel(detail.claim,null,detail)),metric('earned',pendingLabel(null,tierState(detail).option,detail)),
        metric('paidTitle',totals(detail.paidUsd,detail.paidTry,detail)),metric('promotions',number.format(detail.promotions)));
      const goals=el('section','card');
      addGoals(goals,detail);goals.append(el('p','muted',t('rules')));
      const ledger=historyPanel(detail);
      const privateBlock=(...nodes)=>{for(const n of nodes)n.dataset.rewardPrivate='';return nodes;};
      const progressColumn=shell.classList.contains('wr-grantPage')?right:left;
      progressColumn.append(privateTools(shell,ledger,detail),...privateBlock(payout(detail,row.accountId===board.selfId),goals,metrics,awards(detail)));
      if(row.accountId===board.selfId)left.append(...privateBlock(calculator(row,detail)));
      right.append(...privateBlock(ledger));
    }
    // Only the server-approved team standings survive closing the dialog. Never
    // retain a private ledger, permissions, delegate, draft or payment here.
    function rememberBoard(){
      if(!standings||!actorId||!workspaceId)return;
      standings.board=board.enabled?{enabled:true,selfId:actorId,workspaceId,at:Date.now(),rosterFirst:board.canAward,
        rows:board.rows.map(({accountId,name,points,rank})=>({accountId,name,points,rank}))}:null;
    }
    function overview(id,message){
      preview=true;
      board=savedBoard();
      if(board&&!id)renderBoard();
      else{
        page(id,t('title'));
        const shell=el('section','layout');shell.classList.add('wr-paused');
        const row=id&&board?.rows.find(item=>item.accountId===id);
        if(row)shell.append(buildProfile(row));
        else{
          const intro=el('div','hero'),badge=el('span','medal');
          badge.append(icon('trophy'));intro.append(el('h3','',t(chat?'board':'guide')),badge);shell.append(intro);
        }
        if(!chat)shell.append(el('p','rules',t('rules')));
        body.append(shell);
      }
      status.textContent=[message&&t(message),board&&t('standingsAt')+' · '+timestamp.format(board.at),
        !online()&&t('offline')].filter(Boolean).join(' ');
      refresh.disabled=true;
    }
    async function read(id,message='',showCelebration=false){
      if(writing||!check())return;
      personalRead=null;
      const generation=++epoch;
      overview(id,message);
      if(!online())return;
      const retained=Boolean(board);
      try{
        const result=await request('board',{});
        if(!check()||generation!==epoch)return;
        if((workspaceId&&result.workspaceId!==workspaceId)||(actorId&&result.selfId!==actorId)){
          if(standings)standings.board=null;
          dispose();return;
        }
        if(!Array.isArray(result.rows)||typeof result.enabled!=='boolean')throw Error('INVALID_RESPONSE');
        board={...result,canManage:result.canManage===true,canAward:result.canAward===true||result.canManage===true};
        rememberBoard();
        const row=id&&board.enabled&&board.rows.find(item=>item.accountId===id);
        if(row&&(board.canManage||board.selfId===id)){
          const detail=await request('detail',{accountId:id});
          if(!check()||generation!==epoch)return;
          if(detail?.accountId!==id||!Array.isArray(detail.history))throw Error('INVALID_RESPONSE');
          preview=false;renderDetail(row,detail);
          if(generation===1&&focusId===board.selfId&&awardId){
            const earned=detail.history.find(item=>item.id===awardId&&hasAward(item));
            if(earned){openMoment(earned,body.querySelector('[data-reward-action=viewActivity]')||heading,detail);return;}
          }
          if(generation===1&&focusId===board.selfId&&detail.history[0]?.delta>0)showCelebration=true;
        }else{
          const field=doc.activeElement;
          const scroll=body.scrollTop;
          preview=false;
          if(row&&board.canAward)renderDetail(row,null);
          else renderBoard();
          if(!id){
            body.scrollTop=scroll;
            if(field?.hasAttribute('data-reward-search')){
              const search=body.querySelector('[data-reward-search]');
              search?.focus({preventScroll:true});
              search?.setSelectionRange(field.selectionStart,field.selectionEnd);
            }else if(field?.hasAttribute('data-reward-order'))body.querySelector('[data-reward-order]')?.focus({preventScroll:true});
          }
        }
        if(showCelebration)celebrate();
        if(message)status.textContent=t(message);
        if(!retained)root.WFNavigationMotion?.reveal(body);
      }catch(error){
        if(!check()||generation!==epoch)return;
        const transient=![401,403].includes(error?.status)&&['NETWORK','TIMEOUT'].includes(error?.code);
        if(standings&&!transient)standings.board=null;
        overview(id,message);refresh.disabled=!online();
        if(online())status.textContent=[status.textContent,t('retry')].filter(Boolean).join(' ');
      }
    }
    function networkChanged(){
      if(!check())return;
      dialog.toggleAttribute('data-offline',!online());
      if(writing)return;
      // A verified local movie stays mounted during network handovers.
      if(closeVideo){closeVideo.networkChanged();return;}
      // Keep the open form and its draft in place. Never replay a write.
      if(review||delegateChanged||(!preview&&viewId)){
        if(!review)refresh.disabled=!online();
        if(!online())status.textContent=t('offlineEdit');
        else if(status.textContent===t('offlineEdit'))status.textContent='';
        return;
      }
      read(viewId);
    }
    dialog.oncancel=event=>{event.preventDefault();goBack();};dialog.onclose=dispose;
    if(!present?.(dialog)){doc.body.append(dialog);dialog.showModal();root.WFTurn?.enter?.(dialog);}
    observer.observe(doc.documentElement,{attributes:true,attributeFilter:['lang','data-wf-account-state','data-wf-account-role']});
    root.addEventListener('pagehide',dispose,{signal});
    for(const event of ['wf-cloud-session-change','wf-account-access-change','focus'])root.addEventListener(event,check,{signal});
    doc.addEventListener('visibilitychange',check,{signal});
    dialog.toggleAttribute('data-offline',!online());
    root.addEventListener('online',networkChanged,{signal});
    root.addEventListener('offline',networkChanged,{signal});
    read(focusId);
    return {dispose,atHome};
  }
  root.WFWorkerRewards=Object.freeze({open,bindChatAvatars});
})(window);
