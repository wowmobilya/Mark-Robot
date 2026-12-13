/* The model may propose only a kind. A name from the directory never becomes
   application code, a URL, a write path, a recipient or consent. */
(()=>{
  'use strict';
  const words={
    first:['اختر دورًا واحدًا لبدء التفعيل. تبقى بقية الأدوار محجوبة.','Choose one role to activate. All others stay blocked.','Etkinleştirmek için bir rol seçin. Diğer roller kapalı kalır.','Choisissez un rôle. Les autres restent bloqués.','Выберите одну роль. Для остальных доступ останется закрыт.'],
    apps:['التطبيقات وصلاحيات الأدوار','Apps and role access','Uygulamalar ve roller','Applications et rôles','Приложения и роли'],
    invitation:['عرض دعوة المالك','View owner setup link','Sahip davetini gör','Voir le lien du propriétaire','Показать приглашение'],
    hub:['أوامر مارك','Mark commands','Mark komutları','Commandes Mark','Команды Марка'],
    intro:['اكتب لي طلبك، مثل «مدد اشتراك شركة النور شهرين». أفهم الأمر على جهازك وأنت توافق على التغيير قبل تنفيذه.','Try “Extend company Nova by 2 months”. I interpret locally and ask before applying changes.','Komutu cihazınızda yorumlar, uygulamadan önce onayınızı isterim.','J’interprète la demande sur cet appareil. Vous confirmez chaque modification.','Обрабатываю команды на устройстве. Сначала вы подтверждаете изменение.'],
    local:['تحليل محلي','Local AI','Yerel yapay zekâ','IA locale','Локальный ИИ'],
    check:['راجع التغيير قبل التنفيذ','Review before applying','Uygulamadan önce incele','Vérifier avant application','Проверить перед применением'],
    conflict:['تغيّرت البيانات. أعد مراجعة طلبك.','Data changed. Review again.','Veriler değişti. Tekrar inceleyin.','Données modifiées. Vérifiez à nouveau.','Данные изменены. Проверьте ещё раз.'],
    accessError:['تعذّر تأكيد صلاحية الإدارة أو الوصول إلى البيانات.','Could not verify admin access or data.','Yönetici erişimi doğrulanamadı.','Accès administrateur non vérifié.','Права администратора не подтверждены.'],
    company:['شركة واحدة','One company','Tek şirket','Une société','Одна компания'],
    global:['إعداد عام لكل الشركات','All companies','Tüm şirketler','Toutes les sociétés','Все компании'],
    here:['على هذا الجهاز','This device','Bu cihaz','Cet appareil','Это устройство'],
    suspend:['تعليق الشركة','Suspend company','Şirketi askıya al','Suspendre la société','Приостановить компанию'],
    resume:['إعادة تنشيط الشركة','Reactivate company','Şirketi etkinleştir','Réactiver la société','Возобновить работу'],
    rename:['تغيير اسم الشركة','Rename company','Şirketin adını değiştir','Renommer la société','Переименовать компанию'],
    create:['إنشاء شركة ودعوة مالكها','Create company and setup link','Şirket ve davet oluştur','Créer une société et un lien','Создать компанию и ссылку'],
    owner:['اعتماد مالك الشركة','Approve owner','Sahibi onayla','Approuver le propriétaire','Одобрить владельца'],
    revoke:['إدارة جهاز حساب','Manage an account device','Hesap cihazını yönet','Gérer un appareil','Устройство учётной записи'],
    limit:['المكالمات والدقائق والإضافات','Calls, minute caps and add-ons','Aramalar, dakika ve ekler','Appels, minutes et options','Звонки, минуты и опции'],
    subscribe:['تعيين باقة للشركة','Assign company plan','Şirkete paket ata','Attribuer un forfait','Назначить тариф'],
    extend:['تمديد الاشتراك','Extend subscription','Aboneliği uzat','Prolonger l’abonnement','Продлить подписку'],
    price:['سعر باقة في الدليل العام','Catalog plan price','Genel paket fiyatı','Prix du forfait public','Цена тарифа в каталоге'],
    announce:['إعلان داخل تطبيق شركة واحدة','In-app notice for one company','Tek şirkete uygulama içi duyuru','Annonce interne à une société','Объявление одной компании'],
    recipients:['المستلمون','Recipients','Alıcılar','Destinataires','Получатели'],
    reply:['الرد على تذكرة الدعم','Reply to a support ticket','Destek talebini yanıtla','Répondre à un ticket','Ответить на обращение'],
    selectCase:['اختر تذكرة من أحدث طلبات الشركة','Choose a recent company ticket','Şirketin son taleplerinden birini seçin','Choisissez un ticket récent','Выберите недавнее обращение'],
    noCase:['لم أجد تذكرة مؤكدة لهذه الشركة ضمن الرسائل الأخيرة.','No verified recent ticket for this company.','Şirkete ait doğrulanmış güncel talep yok.','Aucun ticket récent vérifié.','Нет подтверждённых недавних обращений.'],
    factoryOn:['تشغيل تنبيهات التصنيع','Enable production alerts','Üretim bildirimlerini aç','Activer les alertes de production','Включить оповещения производства'],
    factoryOff:['إيقاف تنبيهات التصنيع','Disable production alerts','Üretim bildirimlerini kapat','Désactiver les alertes de production','Отключить оповещения производства'],
    relayOn:['تشغيل خادم ترحيل المكالمات','Enable call relay','Arama rölesini aç','Activer le relais d’appels','Включить ретрансляцию'],
    relayOff:['إيقاف خادم ترحيل المكالمات','Disable call relay','Arama rölesini kapat','Désactiver le relais d’appels','Отключить ретрансляцию'],
    pricing:['أوافق على تكلفة استهلاك Cloudflare فوق الحد المشترك','I accept Cloudflare charges above the shared quota','Ortak kota üzerindeki Cloudflare ücretlerini kabul ediyorum','J’accepte les frais Cloudflare au-delà du quota partagé','Принимаю тариф Cloudflare сверх общей квоты'],
    billing:['تاريخ استحقاق فاتورة الاستضافة اليدوية','Manual hosting invoice due date','Manuel barındırma faturası tarihi','Échéance de la facture manuelle','Срок ручного счёта хостинга'],
    manual:['يمكن تغيير تاريخ الفواتير اليدوية فقط.','Only a manual invoice date can be changed.','Yalnızca manuel tarih değiştirilebilir.','Seule une date manuelle peut être modifiée.','Изменить можно только дату ручного счёта.'],
    theme:['تغيير المظهر','Change theme','Temayı değiştir','Changer le thème','Сменить тему'],
    light:['نهاري','Light','Açık','Clair','Светлая'],dark:['ليلي','Dark','Koyu','Sombre','Тёмная'],system:['حسب الجهاز','System','Sistem','Système','Системная'],
    audio:['أصوات الأزرار','Button sounds','Düğme sesleri','Sons des boutons','Звуки кнопок'],
    on:['مفعّل','On','Açık','Activé','Включено'],off:['متوقف','Off','Kapalı','Désactivé','Отключено'],
    pick:['اختر هدفًا واحدًا مطابقًا','Select one exact match','Tam bir eşleşme seçin','Choisissez une cible exacte','Выберите одно совпадение'],
    invalid:['راجع البيانات المطلوبة','Check the requested details','Bilgileri kontrol edin','Vérifiez les informations','Проверьте данные'],
    unavailable:['تعذّر التحقق. لم أرسل أي تغيير.','Unable to verify. No change sent.','Doğrulanamadı. Değişiklik gönderilmedi.','Vérification impossible. Rien d’envoyé.','Проверка недоступна. Ничего не отправлено.'],
    uncertain:['لم أتأكد من النتيجة. راجع الحالة قبل تكرار الطلب.','Unknown outcome. Check the current state before repeating.','Sonuç belirsiz. Tekrarlamadan önce kontrol edin.','Résultat incertain. Vérifiez avant de réessayer.','Результат неизвестен. Проверьте состояние перед повтором.'],
    saved:['تم تنفيذ طلبك','Change applied','Değişiklik uygulandı','Modification effectuée','Изменение применено'],
    another:['أمر آخر','Another command','Başka komut','Autre commande','Ещё команда'],
    directory:['تحديث لوحة الإدارة','Reload dashboard','Paneli yenile','Actualiser le tableau','Обновить панель'],
    duplicate:['الاسم موجود أو القائمة غير مكتملة. تحقّق من اسم الشركة.','Name in use or incomplete directory. Check the company name.','Ad mevcut veya liste eksik.','Nom utilisé ou annuaire incomplet.','Имя занято или список неполный.'],
    invalidScope:['أحتاج أمرًا واحدًا لشركة واحدة. لن أعدّل شيئًا.','Specify one action and company. Nothing changed.','Tek işlem ve şirket belirtin.','Précisez une action et une société.','Укажите одно действие и компанию.'],
    sensitive:['استخدم إعدادات الحساب للكلمات السرية. لا تكتبها هنا.','Use account settings for passwords. Do not enter them here.','Parolaları burada değil hesap ayarlarında girin.','Saisissez les mots de passe dans les paramètres du compte.','Вводите пароли только в настройках учётной записи.'],
    edit:['تعديل الطلب','Edit request','İsteği düzenle','Modifier la demande','Изменить запрос'],
    from:['الحالي','Current','Mevcut','Actuel','Сейчас'],to:['بعد الموافقة','After approval','Onay sonrası','Après accord','После подтверждения']
  };
  const companyKinds=['apps','suspend','resume','rename','revoke','subscribe','extend','limit','owner','announce','reply','factoryOn','factoryOff'];
  const globalKinds=['create','price','billing','relayOn','relayOff'];
  const deviceKinds=['theme','audio'];
  const editable=['rename','revoke','subscribe','extend','limit','announce','reply','create','price','billing'];
  const digits=s=>s.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16));
  const norm=s=>digits(s).normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/ى/g,'ي').replace(/ة/g,'ه').trim();
  const label=language=>key=>words[key]?.[['ar','en','tr','fr','ru'].indexOf(language)]||words[key]?.[1];
  function scope(k){
    return companyKinds.includes(k)?'company':globalKinds.includes(k)?'global':deviceKinds.includes(k)?'here':'';
  }
  function slots(kind,raw,q){
    const arg={kind,value:''};
    const nums=q.match(/\d+/g)||[],single=nums.length===1?nums[0]:'';
    const capture=re=>raw.match(re)?.[1]?.trim()||'';
    const off=/(?:وقف|طفي|عطل|الغ|سكر|اطف|كتم|disable|off|\bmute\b)/.test(q);
    const on=/(?:شغل|فعل|افتح|نشط|enable|turn on|unmute)/.test(q);
    switch(kind){
      case 'create':arg.value=capture(/(?:باسم|بإسم|سمّ?يها|شركة جديدة|شركه جديده|شركة|شركه|company)\s+(.+)$/iu).replace(/^(?:جديدة? |باسم |named )/i,'');break;
      case 'rename':arg.value=capture(/\s(?:إلى|الى|لـ|ليصير|لحتى يصير|يصير|to|باسم|ل)\s+(.+)$/iu);break;
      case 'revoke':
        arg.value=capture(/(?:@|حساب\s+|للمستخدم\s+|المستخدم\s+|account\s+)([a-zA-Z0-9._-]{2,100})(?:\s|$)/iu);
        arg.field=/فك حظر|الغ حظر|ارفع الحظر|unblock/.test(q)?'unblock':/حظر|احجب|block/.test(q)?'block':/فصل|فك|شيل|افصل|release|unlink/.test(q)?'release':'';break;
      case 'extend':{
        const duration=q.match(/(?:^|\s)(\d+)\s*(ايام|يوم|اشهر|شهور|شهر|سنوات|سنه|عام|days?|months?|years?)(?:ا?)(?=\s|$)/);
        if(duration&&single){
          arg.value=single;arg.unit=/ايام|يوم|day/.test(duration[2])?'day':/شهر|شهور|month/.test(duration[2])?'month':'year';
        }else if(!nums.length){
          const u=/(?:^|\s)(يومين|يوم|شهرين|شهر|سنتين|سنه|عام)(?=\s|$)/.exec(q)?.[1];
          if(u){arg.value=u.endsWith('ين')?'2':'1';arg.unit=u.startsWith('يوم')?'day':u.startsWith('شهر')?'month':'year';}
        }break;
      }
      case 'subscribe':arg.value=capture(/(?:لباقة|باقة|باقة الاشتراك|باقة باسم|باقه|خطة|plan)\s+([^،:]+?)(?=\s+لشركة|$)/iu);break;
      case 'limit':
        arg.field=/فيديو|مرئي|video/.test(q)?'videoMinutes':/صوت|voice/.test(q)?'voiceMinutes':
          /اضافي|extra device/.test(q)?'extraDevices':/مضاعف|ضاعف|double/.test(q)?'doubleBundle':/مكالم|اتصال|calls/.test(q)?'enabled':'';
        if(['doubleBundle','enabled'].includes(arg.field))arg.value=off?'false':on?'true':'';
        else if(!/زيد|زود|ارفع بمقدار|اضف|نقص|خفف/.test(q))arg.value=single;
        break;
      case 'billing':arg.value=digits(raw).match(/\d{4}-\d\d-\d\d/)?.[0]||'';break;
      case 'price':{
        const match=digits(raw).match(/(?:الباقة|الخطّة|الباقه|باقة|باقه|plan)\s+(.+?)\s+(?:(?:إلى|الى|ل|to)\s+)?(\d+(?:\.\d+)?)\s*(USD|EUR|TRY|دولار|يورو|ليرة)$/iu);
        if(match){arg.field=match[1];arg.value=match[2];arg.unit=({'دولار':'USD','يورو':'EUR','ليرة':'TRY'})[match[3]]||match[3].toUpperCase();}
        break;
      }
      case 'announce':case 'reply':arg.value=raw.match(/[:：]\s*(.+)$/u)?.[1]?.trim()||'';break;
      case 'theme':arg.value=/ليلي|غامق|داكن|dark/.test(q)?'dark':/نهاري|فاتح|light/.test(q)?'light':'system';break;
      case 'audio':arg.value=off?'false':'true';break;
    }
    return arg;
  }
  function suggest(text,parsed,context){
    if(typeof text!=='string'||text.length>300||!text.trim()||/[\p{Cc}\p{Cf}<>;{}]/u.test(text))return null;
    const head=text.split(/[:：]/u)[0].trim();
    const masked=window.WFMarkUnderstand.mask(head,context);
    const q=norm(masked.text).replace(/^(?:يا مارك |مارك |لو سمحت |من فضلك )+/,'');
    if(/كلمه (المرور|السر)|باسوورد|password|access.token/i.test(q))return {kind:'sensitive'};
    if(/^من\s/.test(q)||/[؟?،,&;؛|]/.test(head)||/(?:^|\s)(?:تجاهل|تعليمات|اعرض|ورجيني|فرجيني|لن|لم|بلا|بلاش|لاحقا|بعد|بكره|بكرا|غدا|لكل|لجميع|ماعدا|باستثناء|شرط|قبل|ان|كان|لما|تراجع|وبعدين|وين|مين|قديش|امتي|لماذا|شو|شقد|كم|ايمت|هل|ليش|كيف|متي|لا|ولا|مش|مو|ما|مافي|بدون|الا|غير ان|كل|كافه|جميع|فقط|اذا|لو|بعدين|بعدها|ثم|و|او|كمان|بس|حذف|احذف|all|not|and|or|except|if|no|dont|never|show|what|how|when|why|can|is|do|which)(?:\s|$)|(?:^|\s)(?:لات|مابد|و(?:وقف|فعل|شغل|عطل|سكر|غير|علق|جدد|سمي|مدد|ابعث|ارسل|شركه|افتح|عدّل|احذف))/.test(q))return null;
    if(masked.ambiguous||masked.companyIds.length>1||masked.appIds.length>1)return null;
    // Prefer the strict multi-language app parser when it has a complete action.
    if(['enable','disable','allow','block'].includes(parsed.kind))return null;
    if(/(?:^|\s)(?:ارفض|رفض|الرفض|لازم|بدل ما|ماعدا|ترفض|استثني|بخصوص|موعدا|توقفش|تلغي|يلغي|cancel|reject|deny|unless|except|decline|schedule|tomorrow|later)(?:\s|$)/.test(q))return null;
    const prediction=window.WFMarkBrain?.predict(masked.text,context.language);
    let kind=prediction?.kind;
    const off=/وقف|طفي|عطل|الغ|سكر|اطف|كتم|disable|off|\bmute\b/.test(q);
    const on=/شغل|فعل|افتح|نشط|enable|turn on|unmute/.test(q);
    const edit=/عدل|تعديل|غير|خلي|بدل|حدد|اضبط|حط|حول|اجعل|ارفع|نزل|ضبط|update|set|change/.test(q);
    if(/تنبيه|اشعار|alert/.test(q)&&/تصنيع|مصنع|production/.test(q)&&(on||off))kind=off?'factoryOff':'factoryOn';
    else if(/^(?:(?:بدي|اريد|منك|ياك|لو سمحت|please) )*(?:(?:وافق علي |اعتمد )(?:طلب |تفعيل )?(?:ال)?مالك(?: (?:ل?شركه|الشركه|للشركه))?|approve (?:company )?owner)$/.test(q))kind='owner';
    else if(edit&&/سعر|price/.test(q)&&/باق|خطه|plan/.test(q))kind='price';
    else if(/ريلي|ترحيل|تمرير|relay|cloudflare turn/.test(q)&&(on||off))kind=off?'relayOff':'relayOn';
    else if(/صوت (?:ال)?ازرار|اصوات (?:ال)?ازرار|button sounds/.test(q)&&(on||off))kind='audio';
    else if(/ليلي|نهاري|الوضع الداكن|الوضع الفاتح|مظهر النظام|dark mode|light mode|system theme/.test(q)&&(edit||on||/وضع|mode/.test(q))&&!off)kind='theme';
    else if(/دقيق|دقايق|سقف|مكالمات|اجهزه اضافيه|ضاعف|minutes|calls|extra device/.test(q)&&(edit||off||on||/ضاعف/.test(q)))kind='limit';
    else if(/(?:^|\s)(?:فك|احظر|افصل|ارفع حظر|الغ ربط|unlink|block|unblock)(?:\s|$)/.test(q)&&/جهاز|device/.test(q))kind='revoke';
    else if(/^(?:اعمل|اضف|ضيف|سجل|انشئ|انشي|create|add)\s+(?:شركه|company)\b/iu.test(q)||/^(?:اعمل|اضف|ضيف|سجل|انشئ|انشي)\s+شركه(?:\s|$)/u.test(q))kind='create';
    else if(/(?:^|\s)(?:غير|عدل|بدل|صحح|rename)(?:\s|$)/.test(q)&&/اسم|rename/.test(q))kind='rename';
    else if(/(?:^|\s)(?:مدد|جدد|طول|extend|renew)(?:\s|$)/.test(q)&&/اشتراك|باق|subscription|company|شركه/.test(q))kind='extend';
    else if(/(?:^|\s)(?:ارسل|انشر|ابعث|ابعت|وزع|send|publish)(?:\s|$)/.test(q)&&/اعلان|تعميم|announcement/.test(q))kind='announce';
    else if(/(?:^|\s)(?:رد|جاوب|reply)(?:\s|$)/.test(q)&&/دعم|تذكر|شكوي|ticket|support/.test(q))kind='reply';
    else if(edit&&/استضاف|فاتور|invoice|billing/.test(q))kind='billing';
    else if(/باقه|خطه|plan/.test(q)&&/عين|خصص|انقل|اشترك|فعل|اربط|assign/.test(q))kind='subscribe';
    else if(/^(?:علق|جمد|اوقف|وقف|suspend|pause)\s+(?:الشركه|شركه|company)(?: موقتا)?$/.test(q))kind='suspend';
    else if(/^(?:فك تعليق|نشط|اعد تفعيل|رجع|resume|reactivate)\s+(?:الشركه|شركه|company)$/.test(q))kind='resume';
    if(!kind)return null;
    if(['overview','usage'].includes(kind)&&masked.companyIds.length===1&&!masked.appIds.length&&parsed.kind!=='navigate')
      return {kind:'inspect',topic:kind,companyIds:masked.companyIds,appIds:[],learned:true};
    const common={companyIds:masked.companyIds,appIds:masked.appIds,learned:prediction?.kind===kind};
    if(masked.appIds.length){
      if(masked.companyIds.length!==1||!['enable','disable','block','allow'].includes(kind)||
        !masked.simpleApp||!!parsed.role!==['allow','block'].includes(kind)||!common.learned)return null;
      return {...common,kind,role:parsed.role};
    }
    if(!scope(kind)||kind==='apps')return null;
    if(['limit','extend','price'].includes(kind)&&/[-−–]\s*\p{N}/u.test(head))return null;
    if(scope(kind)!=='company'&&kind!=='create'&&/شرك|موسسه|مجموعه|للعميل|حساب|company|workspace|business|client|tenant|\bfor\b/.test(q))return null;
    if(/^relay/.test(kind)){
      if(!/^(?:(?:بدي|منك|ياك|اريد|please) )*(?:(?:شغل|تشغيل|فعل|تفعيل|نشط|اطفي|طفي|اوقف|وقف|عطل|ايقاف|سكر|افتح|الغ تفعيل) (?:خادم |خدمه )?(?:ال)?(?:تمرير|ترحيل|وسيط|ريلي|relay|cloudflare turn)(?: الاتصال| المكالمات| الصوت والفيديو)?|(?:enable|disable|turn off|turn on) (?:call |cloudflare )?relay)$/.test(q))return null;
    }
    if(head!==text.trim()&&!['announce','reply'].includes(kind))return null;
    if(scope(kind)!=='company'&&(common.companyIds.length||/(?:^|\s)(?:لشركه|بشركه|الشركه|company|workspace)(?:\s|$)/.test(q))&&kind!=='create')return null;
    if((kind==='suspend'||kind==='resume')&&(/تطبيق|برنامج|اشتراك|جهاز|باقة|صلاح|مستخدم|خدمه|حسابات|صوت|فيديو|دعم|مكالم|اتصال|app\b|user|device/.test(q)||parsed.role))return null;
    return {...common,...slots(kind,text,q),operation:true};
  }
  window.WFMarkCommands=Object.freeze({scope,label,suggest,editable:k=>editable.includes(k),
    groups:()=>[companyKinds.slice(),globalKinds.slice(),deviceKinds.slice()]});
})();
