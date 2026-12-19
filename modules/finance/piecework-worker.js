/* A member can record only their own linked work. Identity and rate come from the service. */
(function(root){
  'use strict';
  const doc=root.document, languages=['ar','en','tr','fr','ru'];
  const copy={
    back:'رجوع|Back|Geri|Retour|Назад',
    help:'شرح|Help|Yardım|Aide|Справка',
    payee:'المستحق|Payee|Hak sahibi|Bénéficiaire|Получатель',
    scan:'مسح الباركود|Scan barcode|Barkod tara|Scanner le code-barres|Сканировать штрихкод',
    guide:'أدخل الكمية المنجزة اليوم وراجع أجرك المحسوب بسعر القسم قبل التسجيل. تجد آخر تسجيلاتك في السجل.|Enter today’s quantity and check your earnings at the section rate before saving. Recent entries appear in your history.|Bugün tamamladığınız miktarı girin. Kaydetmeden önce bölüm fiyatına göre hesaplanan kazancı kontrol edin. Son kayıtlarınızı geçmişte bulabilirsiniz.|Indiquez la quantité produite aujourd’hui. Vérifiez le montant au tarif de la section avant de valider. Vos dernières saisies figurent dans l’historique.|Укажите объём работы за сегодня и проверьте сумму по тарифу участка перед сохранением. Последние записи видны в истории.',
    usageGuide:'أضف كل مادة استخدمتها وأدخل وزنها للوحدة الواحدة. يُحسب إجمالي الوزن تلقائيًا.|Add each material used and enter its weight per unit. The total weight is calculated automatically.|Kullandığınız her malzemenin birim başına ağırlığını girin. Toplam ağırlık otomatik hesaplanır.|Ajoutez chaque matériau utilisé et indiquez son poids par unité. Le poids total est calculé automatiquement.|Для каждого материала укажите вес на единицу. Общий вес рассчитывается автоматически.',
    required:'مطلوب|Required|Zorunlu|Obligatoire|Обязательно',
    workDay:'تاريخ العمل|Work date|İş tarihi|Date de travail|Дата работы',
    lead:'رئيس الفريق|Team leader|Ekip lideri|Chef d’équipe|Бригадир',
    headcount:'النشطون بمن فيهم الرئيس|Active including you|Siz dahil aktif üyeler|Membres actifs, vous compris|Активные, включая вас',
    teamPay:'تُسجّل أجرة الفريق كاملة لك، وأنت تدفع لكل عامل حصته.|The full team payment goes to you. You pay each worker their share.|Ekip ücretinin tamamı size yazılır. Her çalışanın payını siz ödersiniz.|Le montant total de l’équipe vous revient. Vous versez à chacun sa part.|Вся сумма за работу бригады начисляется вам. Вы выплачиваете долю каждому работнику.',
    optional:'اختياري|Optional|İsteğe bağlı|Facultatif|Необязательно',
    clearModel:'إلغاء الاختيار|Clear selection|Seçimi kaldır|Effacer le choix|Снять выбор',
    each:'كغ للوحدة|kg per unit|Birim başına kg|kg par unité|кг на единицу',
    numberError:'أدخل رقمًا موجبًا أو صفرًا حتى 3 منازل عشرية.|Enter a non-negative number with up to 3 decimals.|En fazla 3 ondalık basamakla sıfır veya pozitif bir sayı girin.|Entrez un nombre positif ou nul, 3 décimales maximum.|Введите неотрицательное число, до 3 знаков после запятой.',
    model:'الموديل|Model|Model|Modèle|Модель',
    choose:'اختر الموديل|Choose model|Model seç|Choisir un modèle|Выбрать модель',
    change:'تغيير الموديل|Change model|Modeli değiştir|Changer de modèle|Сменить модель',
    find:'ابحث بالاسم أو الباركود|Search name or barcode|Ad veya barkod ara|Nom ou code-barres|Название или штрихкод',
    modelMissing:'الموديل إلزامي. اطلب من الإدارة إضافة منتج أو تعديل إعداد القسم.|A model is required. Ask the owner to add a product or change the section settings.|Model zorunlu. Yöneticiden ürün eklemesini veya bölüm ayarını değiştirmesini isteyin.|Modèle obligatoire. Demandez au responsable d’ajouter un produit ou de modifier les réglages.|Модель обязательна. Попросите добавить товар или изменить настройки участка.',
    noProducts:'لا توجد موديلات في منتجات الشركة حاليًا.|No company models yet.|Henüz kayıtlı şirket modeli yok.|Aucun modèle enregistré pour le moment.|У компании пока нет моделей.',
    none:'لم يُعثر على موديل مطابق|No matching models|Eşleşen model yok|Aucun modèle correspondant|Подходящих моделей нет',
    next:'التالي|Next|İleri|Suivant|Далее',
    prev:'السابق|Previous|Geri|Précédent|Назад',
    materials:'المواد|Materials|Malzemeler|Matériaux|Материалы',
    noMaterials:'لا توجد مواد محدّدة|No materials listed|Malzeme belirtilmedi|Aucun matériau indiqué|Материалы не указаны',
    noImage:'الصورة غير متوفرة|No image|Görsel yok|Sans image|Нет фото',
    used:'المواد المستخدمة|Materials used|Kullanılan malzemeler|Matériaux utilisés|Использованные материалы',
    material:'اسم المادة|Material name|Malzeme adı|Nom du matériau|Название материала',
    add:'أضف مادة|Add material|Malzeme ekle|Ajouter un matériau|Добавить материал',
    remove:'حذف المادة|Remove material|Malzemeyi kaldır|Retirer le matériau|Удалить материал',
    kg:'كغ|kg|kg|kg|кг',
    perKg:'كغ للقطعة|kg per piece|Parça başına kg|kg par pièce|кг на деталь',
    total:'الإجمالي|Total|Toplam|Total|Итого',
    duplicate:'هذه المادة مكرّرة|Duplicate material|Malzeme zaten var|Matériau déjà ajouté|Материал уже добавлен',
    weightError:'أدخل وزنًا من 0.001 إلى 999999.999 كغ، حتى 3 منازل عشرية.|Enter 0.001–999999.999 kg, up to 3 decimals.|0,001–999999,999 kg girin, en fazla 3 ondalık basamak.|Saisissez de 0,001 à 999999,999 kg, 3 décimales maximum.|Введите от 0,001 до 999999,999 кг, до 3 знаков после запятой.',
    work:'تسجيل إنتاجي|My production|Üretimim|Ma production|Моя выработка',
    cnc:'تقطيع CNC|CNC cutting|CNC kesim|Découpe CNC|Раскрой на ЧПУ',
    paint:'البوية|Painting|Boya|Peinture|Покраска',
    panel:'لوح|panel|levha|panneau|лист',
    piece:'قطعة|piece|parça|pièce|деталь',
    panels:'عدد الألواح|Panels cut|Levha sayısı|Nombre de panneaux|Количество листов',
    pieces:'عدد القطع|Pieces painted|Parça sayısı|Nombre de pièces|Количество деталей',
    byModel:'الألواح المسجّلة حسب اسم الموديل · آخر 30 تسجيلًا|Panels by model name · last 30 records|Model adına göre levhalar · son 30 kayıt|Panneaux par nom de modèle · 30 dernières saisies|Листы по названию модели · последние 30 записей',
    actualPanels:'عدد الألواح الفعلي|Actual panels used|Kullanılan gerçek levha sayısı|Panneaux réellement utilisés|Фактическое число листов',
    quantity:'الكمية|Quantity|Miktar|Quantité|Количество',
    rate:'سعر الوحدة|Unit rate|Birim ücret|Tarif unitaire|Ставка за единицу',
    earned:'قيمة العمل|Earnings|Kazanç|Montant|Начисление',
    note:'تفاصيل العمل وملاحظات الطلب|Work details and order notes|İş ayrıntıları ve sipariş notları|Détails du travail et notes de commande|Описание работы и примечания к заказу',
    save:'سجّل العمل|Record work|İşi kaydet|Enregistrer|Записать работу',
    saved:'تم تسجيل العمل|Work recorded|İş kaydedildi|Travail enregistré|Работа записана',
    onDevice:'بيانات الجهاز|On this device|Bu cihazda|Sur cet appareil|На устройстве',
    localSave:'حفظ على الجهاز|Save on device|Cihaza kaydet|Enregistrer ici|Сохранить на устройстве',
    queued:'حُفظ على الجهاز بانتظار المزامنة|Saved on device, waiting to sync|Cihaza kaydedildi, eşitleme bekleniyor|Enregistré ici, en attente de synchronisation|Сохранено на устройстве, ожидает синхронизации',
    syncGuide:'تتزامن التسجيلات عند عودة الاتصال وفتح التطبيق بهذا الحساب. راجع الحركات التي لم تُقبل قبل تسجيلها مجددًا.|Entries sync when you reconnect and open the app with this account. Check rejected entries before recording them again.|Bağlantı geri geldiğinde bu hesapla uygulamayı açınca kayıtlar eşitlenir. Reddedilen kayıtları tekrar girmeden önce kontrol edin.|La synchronisation reprend à la reconnexion dans l’application avec ce compte. Vérifiez les refus avant toute nouvelle saisie.|При восстановлении связи откройте приложение с этим аккаунтом для синхронизации. Проверьте отклонённые записи перед повторным вводом.',
    storage:'تعذّر الحفظ على الجهاز. تحقق من مساحة التخزين وأعد المحاولة.|Could not save on this device. Check storage and retry.|Cihaza kaydedilemedi. Depolama alanını kontrol edip tekrar deneyin.|Échec de l’enregistrement local. Vérifiez l’espace disponible et réessayez.|Сохранить не удалось. Проверьте свободное место и повторите попытку.',
    pending:'بانتظار المزامنة|Waiting to sync|Eşitleme bekleniyor|En attente de synchronisation|Ожидает синхронизации',
    review:'تحتاج مراجعة|Needs review|İnceleme gerekli|À vérifier|Требуется проверка',
    syncNow:'مزامنة الآن|Sync now|Şimdi eşitle|Synchroniser|Синхронизировать',
    syncing:'جارٍ المزامنة…|Syncing…|Eşitleniyor…|Synchronisation…|Синхронизация…',
    prepare:'حفظ الموديلات للعمل دون إنترنت|Save models for offline work|Modelleri çevrimdışı kullanım için kaydet|Enregistrer les modèles hors ligne|Сохранить модели для работы без сети',
    preparing:'جارٍ حفظ الموديلات|Saving models|Modeller kaydediliyor|Enregistrement des modèles|Сохранение моделей',
    prepared:'موديلات محفوظة|Models saved|Kaydedilen modeller|Modèles enregistrés|Модели сохранены',
    cachedModels:'الموديلات المحفوظة على الجهاز|Models saved on this device|Cihaza kaydedilen modeller|Modèles sur cet appareil|Модели на устройстве',
    notCached:'الموديل غير محفوظ. اتصل بالإنترنت لتحميله.|Model not saved. Connect to load it.|Model kayıtlı değil. Yüklemek için bağlanın.|Modèle non enregistré. Connectez-vous pour le charger.|Модель не сохранена. Подключитесь для загрузки.',
    prepareFailed:'توقّف حفظ الموديلات. أعد المحاولة عند الاتصال.|Model download interrupted. Retry when connected.|İndirme kesildi. Bağlanınca tekrar deneyin.|Téléchargement interrompu. Réessayez une fois connecté.|Загрузка прервана. Повторите при подключении.',
    stop:'إيقاف|Stop|Durdur|Arrêter|Остановить',
    discard:'حذف النسخة المحلية|Remove local copy|Yerel kopyayı sil|Retirer la copie locale|Удалить локальную копию',
    confirmDiscard:'تأكيد حذف التسجيل المرفوض من الجهاز|Confirm removal of rejected entry from device|Reddedilen kaydı cihazdan silmeyi onayla|Confirmer le retrait de l’entrée refusée de l’appareil|Подтвердить удаление отклонённой записи с устройства',
    cancel:'إلغاء|Cancel|Vazgeç|Annuler|Отмена',
    saving:'جارٍ التسجيل…|Saving…|Kaydediliyor…|Enregistrement…|Сохранение…',
    history:'سجلّي الأخير|Recent work|Son işlerim|Mes derniers travaux|Последние работы',
    subtotal:'مجموع القسم في السجل الظاهر|Section total in this list|Bu listedeki bölüm toplamı|Total de la section dans cette liste|Итого по участку в этом списке',
    empty:'ستظهر تسجيلاتك هنا|Your entries will appear here|Kayıtlarınız burada görünecek|Vos saisies apparaîtront ici|Здесь появятся ваши записи',
    invalid:'أدخل عددًا صحيحًا من 1 إلى 999999|Enter a whole number from 1 to 999999|1 ile 999999 arasında bir tam sayı girin|Saisissez un entier de 1 à 999999|Введите целое число от 1 до 999999',
    close:'إغلاق|Close|Kapat|Fermer|Закрыть',
    retry:'إعادة المحاولة|Try again|Yeniden dene|Réessayer|Повторить',
    check:'تحقّق من التسجيل|Check receipt|Kaydı kontrol et|Vérifier l’enregistrement|Проверить запись',
    unknown:'لم يصل التأكيد. تحقّق قبل إعادة المحاولة.|No confirmation yet. Check before retrying.|Onay alınmadı. Tekrar denemeden önce kontrol edin.|Pas de confirmation. Vérifiez avant de réessayer.|Нет подтверждения. Проверьте запись перед повтором.',
    missing:'لم يظهر التسجيل بعد. يمكن إعادة إرسال الطلب نفسه.|No receipt yet. You can resend the same request.|Kayıt henüz görünmüyor. Aynı isteği tekrar gönderebilirsiniz.|Aucune confirmation. Vous pouvez renvoyer la même demande.|Запись не найдена. Можно повторить тот же запрос.',
    offline:'انقطع الاتصال. عُد عند توفر الشبكة لتأكيد التسجيل.|Offline. Reconnect to confirm your entry.|Çevrimdışısınız. Kaydı onaylamak için yeniden bağlanın.|Hors ligne. Reconnectez-vous pour confirmer la saisie.|Нет сети. Подключитесь для подтверждения записи.',
    error:'تعذّر تحميل بيانات العمل. حاول مجددًا.|Could not load your work. Try again.|İş verileri yüklenemedi. Tekrar deneyin.|Chargement impossible. Réessayez.|Не удалось загрузить данные. Повторите попытку.',
    changed:'تغيّرت بيانات العمل. راجعها قبل التسجيل.|Work settings changed. Review before saving.|İş bilgileri değişti. Kaydetmeden önce kontrol edin.|Données modifiées. Vérifiez avant d’enregistrer.|Условия изменились. Проверьте их перед записью.',
    rejected:'لم يُقبل التسجيل. راجع التفاصيل أو تواصل مع الإدارة.|Entry rejected. Check details or contact your manager.|Kayıt reddedildi. Bilgileri kontrol edin veya yöneticinize danışın.|Saisie refusée. Vérifiez les détails ou contactez le responsable.|Запись отклонена. Проверьте данные или обратитесь к руководителю.',
    loading:'جارٍ التحقق…|Checking…|Kontrol ediliyor…|Vérification…|Проверка…'
  };
  let options,scope,card,nav,page,picker,route;
  const t=id=>copy[id].split('|')[languages.indexOf(options.lang())]||copy[id].split('|')[1];
  function node(tag,cls,label){
    const el=doc.createElement(tag);
    if(cls)el.className='pw-'+cls;
    if(tag==='button')el.type='button';
    if(label!=null)el.textContent=label;
    return el;
  }
  function icon(){
    const mark=node('span','symbol');
    mark.setAttribute('aria-hidden','true');
    mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M4 6h16v15H4zM8 3h8v5H8zM8 14l3 3 5-6"/></svg>';
    return mark;
  }
  function section(row){return row.selfPiecework==='custom'?row.sectionName:t(row.selfPiecework);}
  function unit(row){return row.selfPiecework==='custom'?row.unitName:t(row.selfPiecework==='cnc'?'panel':'piece');}
  const uuid=value=>typeof value==='string'&&/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
  const money=value=>typeof value==='string'&&/^\d{1,20}(\.\d{1,2}0*)?$/.test(value)&&value.length<=32;
  const validSection=row=>row&&/^[A-Z]{3}$/.test(row.currency)&&(
    ['cnc','paint'].includes(row.selfPiecework)||row.selfPiecework==='custom'&&
    [row.sectionName,row.unitName].every(v=>typeof v==='string'&&v.trim()&&v.length<=160));
  const validRow=row=>validSection(row)&&uuid(row.id)&&/^\d{4}-\d{2}-\d{2}$/.test(row.day)&&
    /^[1-9]\d{0,5}(\.0+)?$/.test(row.quantity)&&money(row.unit)&&money(row.value)&&
    (row.note==null||typeof row.note==='string'&&row.note.length<=1000);
  function validFields(data){
    const fields=data.fields;
    const mode=v=>['required','optional','hidden'].includes(v);
    return fields&&(mode(fields.model)||fields.model==='auto')&&mode(fields.materials)&&mode(fields.note)&&typeof fields.photo==='boolean'&&
      typeof data.productsAvailable==='boolean'&&data.productRequired===(fields.model==='required'||(data.productsAvailable&&fields.model==='auto'))&&
      Array.isArray(fields.extra)&&fields.extra.length<=8&&fields.extra.every(row=>row&&
        typeof row.label==='string'&&row.label.trim()&&row.label.length<=60&&['number','text'].includes(row.type)&&typeof row.required==='boolean');
  }
  function labelFor(label,required){
    const text=node('span','label');
    text.append(node('bdi',null,label),node('small',null,t(required?'required':'optional')));
    return text;
  }
  function decimal(value){
    const raw=digits(value.trim()).replace(/[,٫]/,'.').replace(/^\./,'0.');
    return /^\d{1,12}(?:\.\d{1,3})?$/.test(raw)?raw.replace(/^0+(?=\d)/,''):null;
  }
  function additionalInputs(s,form){
    const entries=s.draft.extra||=new Map();
    const inputs=[];
    for(const [i,field] of s.data.fields.extra.entries()){
      if(s.pending&&!s.pending.terms.fields.extra.some(old=>old.label===field.label&&old.type===field.type))continue;
      const label=node('label'),input=node('input'),error=node('small','error');
      const numeric=field.type==='number';
      input.type='text';input.name='extra'+i;input.autocomplete='off';input.maxLength=numeric?16:240;
      input.value=entries.get(field.label)??'';input.dir=numeric?'ltr':'auto';
      input.readOnly=!!s.pending;input.required=field.required;
      if(numeric)input.inputMode='decimal';
      input.oninput=()=>{if(!s.pending)entries.set(field.label,input.value);};
      error.textContent=t('numberError');error.hidden=true;error.setAttribute('role','alert');
      label.append(labelFor(field.label,field.required),input,error);
      form.append(label);inputs.push({field,input,error,numeric});
    }
    return ()=>{
      let valid=true;
      for(const {field,input,error,numeric} of inputs){
        const value=input.value.trim(),invalid=!!value&&numeric&&decimal(value)==null;
        error.hidden=!invalid;input.setAttribute('aria-invalid',String(invalid));
        if(invalid||field.required&&!value)valid=false;
      }
      return valid;
    };
  }
  function values(draft,fields){
    return fields.extra.flatMap(field=>{
      const raw=draft.extra?.get(field.label)?.trim();
      return raw?[{label:field.label,value:field.type==='number'?decimal(raw):raw}]:[];
    });
  }
  function sectionIcon(data){
    const mark=icon();
    const path={
      cnc:'M3 3h18v4H3zM9 7v4h6V7m-3 4v4m-2 2-2-2m6 2 2-2M3 20h18',
      paint:'M4 4h13v6H4zM17 7h4v6h-9v3m-2 0h4v5h-4z',
      custom:'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 18h7m-3-3v6'
    };
    mark.querySelector('path').setAttribute('d',path[data.selfPiecework]);
    return mark;
  }
  function workerBadge(actor){
    const name=actor.name?.trim()||actor.username||'';
    const words=name.split(/\s+/u);
    const initials=(Array.from(words[0])[0]||'')+(words.length>1?Array.from(words.at(-1))[0]:'');
    const badge=node('div','payee'),avatar=node('span','avatar',initials.toLocaleUpperCase(options.lang()));
    const label=node('span');
    avatar.dir='auto';avatar.setAttribute('aria-hidden','true');
    label.append(node('small',null,t('payee')),node('bdi',null,name));
    badge.append(avatar,label);
    return badge;
  }
  function leaderBadge(size){
    const badge=node('span','leader'),symbol=node('span');
    symbol.setAttribute('aria-hidden','true');
    symbol.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="4"/><path d="M2 20a7 7 0 0 1 14 0m0-16a4 4 0 0 1 0 8m2 3a6 6 0 0 1 4 5"/></svg>';
    badge.append(symbol,node('span',null,t('lead')));
    if(Number.isSafeInteger(size)&&size>0)badge.append(node('span','count',t('headcount')+' '+size));
    return badge;
  }
  function validProduct(row){
    return row&&(Number.isSafeInteger(row.id)||typeof row.id==='string'&&row.id.trim()&&row.id.length<=180)
      &&typeof row.name==='string'&&row.name.trim()&&row.name.length<=180;
  }
  const validMaterials=items=>Array.isArray(items)&&items.length<=100&&items.every(x=>typeof x==='string'&&x.length<=120);
  const validModel=(row,id)=>validProduct(row)&&row.id===id&&uuid(row.productVersion)&&validMaterials(row.materials);
  const validList=({items,more})=>Array.isArray(items)&&items.length<=25&&items.every(validProduct)&&typeof more==='boolean';
  function imageSource(source,workspaceId){
    if(typeof source!=='string')return '';
    if(source.length<=699100&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(source))return source;
    try{
      const url=new URL(source),endpoint=new URL(root.WOW_CLOUD_CONFIG.endpoint);
      const prefix='/storage/v1/object/sign/mark-robot-private/';
      if(url.protocol!=='https:'||url.origin!==endpoint.origin||url.username||url.password||
         !uuid(workspaceId)||!url.pathname.startsWith(prefix))return '';
      const parts=url.pathname.slice(prefix.length).split('/');
      if(parts[0]==='companies'){
        const folder=parts[1]||'';
        if(!folder.endsWith('--'+workspaceId)||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,100}$/.test(folder.slice(0,-38)))return '';
        parts.splice(0,2);
      }
      if(parts[0]===workspaceId&&parts.length>1&&parts.every(part=>part&&/^[a-zA-Z0-9._-]+$/.test(part)))return url.href;
    }catch{}
    return '';
  }
  function materials(items){
    if(!items?.length)return node('small',null,t('noMaterials'));
    const group=node('details','materials');
    group.open=items.length<=3;
    const names=node('div');
    for(const item of items)names.append(node('bdi',null,item));
    group.append(node('summary',null,t('materials')+' ('+items.length+')'),names);
    return group;
  }
  // The data file is sent as a File, never interpolated into code. Only the
  // bundled parser runs in the worker. The text and raw bytes stay off the UI thread.
  function dxfWorker(create){
    const parser=create();
    self.onmessage=async({data:file})=>{
      try{
        const bytes=new Uint8Array(await file.arrayBuffer());
        if(!bytes.length)throw {code:'DXF_EMPTY'};
        if(bytes.includes(0))throw {code:'DXF_BINARY'};
        let text;
        try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
        catch{
          const head=new TextDecoder('windows-1252').decode(bytes.subarray(0,8192));
          const code=head.match(/\$DWGCODEPAGE\s+3\s+ANSI_(125[0-8])\b/i)?.[1];
          if(!code)throw {code:'DXF_INVALID'};
          text=new TextDecoder('windows-'+code,{fatal:true}).decode(bytes);
        }
        self.postMessage({data:parser.parse(text)});
      }catch(e){self.postMessage({code:e?.code||'DXF_INVALID'});}
    };
  }
  function parseDrawing(file,signal){
    const fail=code=>Object.assign(new Error(code),{code});
    if(!/\.dxf$/i.test(file?.name||''))return Promise.reject(fail('DXF_INVALID'));
    if(file.size>12*1024*1024)return Promise.reject(fail('DXF_LIMIT'));
    return new Promise((resolve,reject)=>{
      let url,worker,timeout;
      const cancel=()=>end('DXF_UNAVAILABLE');
      function end(code,value){
        clearTimeout(timeout);signal.removeEventListener('abort',cancel);
        worker?.terminate();if(url)URL.revokeObjectURL(url);
        if(code)reject(fail(code));else resolve(value);
      }
      if(signal.aborted)return cancel();
      try{
        const source='('+String(dxfWorker)+')('+String(root.WOWCncDXF.create)+');';
        url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
        worker=new Worker(url);
        worker.onmessage=({data})=>end(data.code,data.data);
        worker.onerror=e=>{e.preventDefault();cancel();};
        worker.onmessageerror=cancel;
        signal.addEventListener('abort',cancel,{once:true});
        timeout=setTimeout(()=>end('DXF_LIMIT'),20000);
        worker.postMessage(file);
      }catch{cancel();}
    });
  }
  function clearDrawing(s){
    s.draft.drawing?.flight?.abort();
    delete s.draft.drawing;
  }
  function productCard(s,data){
    const card=node('div','product'),selected=s.draft.product;
    if(!s.data.productsAvailable&&!selected){
      card.append(node('small',null,t(data.productRequired?'modelMissing':'noProducts')));
      return card;
    }
    card.append(labelFor(t('model'),data.productRequired));
    const button=node('button','choose',t(selected?'change':'choose'));
    button.disabled=!!s.pending||s.reading||!allowed(s);
    button.setAttribute('aria-haspopup','dialog');
    button.onclick=()=>chooseProduct(s);
    if(selected){
      const line=node('div','model'),photo=node('span','photo',t('noImage'));
      if(s.data.fields.photo&&selected.image){
        const img=node('img');img.alt=selected.name;img.referrerPolicy='no-referrer';img.decoding='async';
        img.onerror=()=>photo.replaceChildren(t('noImage'));
        photo.replaceChildren(img);img.src=selected.image;
      }
      if(s.data.fields.photo)line.append(photo);
      line.append(node('bdi',null,selected.name));
      card.append(line);
      if(s.data.fields.materials!=='hidden')card.append(materials(selected.materials));
    }
    if(!s.pending){
      card.append(button);
      if(s.offline)card.append(preparation(s));
    }
    if(selected&&!data.productRequired&&!s.pending){
      const remove=node('button','unselect',t('clearModel'));
      remove.onclick=()=>{if(current(s)&&!s.pending){clearDrawing(s);s.draft.product=null;render();page.querySelector('.pw-choose')?.focus();}};
      card.append(remove);
    }
    return card;
  }
  function preparation(s){
    const box=node('div','prepare'),control=node('button'),status=node('small');
    status.setAttribute('role','status');box.append(control,status);
    box.update=()=>{
      const active=!!s.preparing;
      control.textContent=t(active?'stop':'prepare');
      control.disabled=!active&&(!allowed(s)||navigator.onLine===false);
      control.hidden=!active&&navigator.onLine===false;
      status.hidden=!s.modelNotice;
      status.textContent=s.modelNotice?t(s.modelNotice)+(s.preparedCount?' · '+s.preparedCount:''):'';
      box.hidden=status.hidden&&control.hidden;
    };
    control.onclick=()=>{
      if(!box.isConnected||!current(s))return;
      if(s.preparing)s.preparing.abort();
      else prepare(s);
    };
    box.update();return box;
  }
  async function prepare(s){
    if(!s.offline||s.preparing||s.pending||!allowed(s)||navigator.onLine===false||!page?.isConnected)return;
    // Explicit user action. Limit in-flight detail reads and stop at the first
    // incomplete page so a partial download never looks like a complete one.
    const batch=s.preparing=new AbortController(),version=s.data.version;
    const active=()=>current(s)&&s.preparing===batch&&s.data?.version===version;
    const update=()=>page?.querySelector('.pw-prepare')?.update();
    s.modelNotice='preparing';s.preparedCount=0;update();
    async function fetchModel(name,payload){
      if(!active()||batch.signal.aborted||!allowed(s)||navigator.onLine===false)throw Error('STOPPED');
      const result=await request(s,name,payload,batch.signal,{prepare:true});
      if(!active()||batch.signal.aborted||result?._offline?.cached)throw Error('STOPPED');
      return result;
    }
    try{
      let offset=0;
      for(;;){
        const data=await fetchModel('products',{search:'',offset});
        if(!validList(data)||data.more&&data.items.length===0)throw Error('INVALID_CATALOG');
        for(let i=0;i<data.items.length;i+=2){
          await Promise.all(data.items.slice(i,i+2).map(async({id})=>{
            if(!validModel(await fetchModel('product',{productId:id}),id))throw Error('INVALID_MODEL');
            s.preparedCount++;update();
          }));
        }
        if(!data.more)break;
        offset+=data.items.length;
      }
      s.modelNotice=s.preparedCount?'prepared':'noProducts';
    }catch(error){
      if(!active())return;
      if(denied(error)){clear();return;}
      s.modelNotice=error?.code==='OFFLINE_STORAGE'?'storage':batch.signal.aborted?(s.preparedCount?'prepared':null):'prepareFailed';
    }finally{
      batch.abort();
      if(active()){s.preparing=null;update();}
    }
  }
  function chooseProduct(s){
    if(!allowed(s)||s.pending||s.reading||picker||!page?.isConnected||!s.data.productsAvailable||s.data.fields.model==='hidden')return;
    const box=node('dialog'),heading=node('h2',null,t('choose')),head=node('header'),dismiss=node('button',null,'×');
    const search=node('input'),list=node('div','models'),status=node('p'),retry=node('button',null,t('retry'));
    const foot=node('footer'),prev=node('button',null,t('prev')),next=node('button',null,t('next'));
    const version=s.data.version;
    let flight,timer,offset=0;
    box.id='wfPieceworkPicker';box.dir=page.dir;box.lang=page.lang;
    heading.id='wfPieceworkPickerTitle';box.setAttribute('aria-labelledby',heading.id);
    dismiss.setAttribute('aria-label',t('close'));
    head.append(heading,dismiss);
    search.type='search';search.placeholder=t('find');search.maxLength=100;search.autocomplete='off';
    search.setAttribute('aria-label',t('find'));search.dir='auto';
    status.setAttribute('role','status');status.hidden=retry.hidden=foot.hidden=true;
    const bar=node('div','search');bar.append(search);
    let scanning=0;
    if(typeof root.WFPieceworkScan?.open==='function'){
      const scan=node('button','scan');
      scan.title=t('scan');scan.setAttribute('aria-label',scan.title);
      scan.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 8V4h4m10 0h4v4m0 8v4h-4M7 20H3v-4M7 8v8m3-8v8m4-8v8m3-8v8"/></svg>';
      scan.onclick=()=>{
        if(!live()||!allowed(s))return;
        const attempt=++scanning;
        root.WFPieceworkScan.open({host:box,lang:options.lang(),onRead:code=>{
          if(!live()||!allowed(s)||attempt!==scanning)return;
          scanning++;
          const value=String(code??'').trim();
          if(!value||value.length>search.maxLength)return;
          search.value=value;load(0,undefined,true);
        }});
      };
      bar.append(scan);
    }
    foot.append(prev,next);box.append(head,bar,list,status,retry,foot);
    function cancel(){clearTimeout(timer);flight?.abort();flight=null;}
    function finish(){
      if(picker!==finish)return;
      cancel();picker=null;box.close();box.remove();
    }
    const live=()=>picker===finish&&box.open&&current(s)&&!s.pending&&version===s.data.version;
    async function load(start,id,scanned=false){
      if(!live())return;
      cancel();
      const controller=new AbortController();flight=controller;
      const active=()=>live()&&flight===controller;
      const detail=id!==undefined;
      list.replaceChildren();list.scrollTop=0;retry.hidden=foot.hidden=true;
      status.hidden=false;status.textContent=t('loading');
      try{
        const query=search.value.trim();
        const response=await request(s,detail?'product':'products',detail?{productId:id}:{search:query,offset:start},controller.signal);
        if(!active())return;
        if(!allowed(s))throw Error();
        if(detail){
          if(!validModel(response,id))throw Error();
          if(s.draft.product?.id!==id||s.draft.product?.productVersion!==response.productVersion)clearDrawing(s);
          s.draft.product={id,name:response.name,productVersion:response.productVersion,
            materials:s.data.fields.materials==='hidden'?[]:response.materials,
            image:s.data.fields.photo?imageSource(response.image,s.workspaceId):''};
          s.notice='';finish();render();
          page.querySelector('.pw-choose')?.focus({preventScroll:true});
          return;
        }
        const {items,more}=response;
        if(!validList(response))throw Error();
        // Only select automatically when the full result set has a single exact barcode.
        if(scanned&&!more&&!response._offline?.cached&&query===search.value.trim()){
          const exact=items.filter(item=>String(item.barcode??'')===query);
          if(exact.length===1)return load(0,exact[0].id);
        }
        offset=start;
        for(const item of items){
          const button=node('button','option'),description=node('span');
          description.append(node('bdi',null,item.name));
          if(item.barcode!=null&&item.barcode!=='')description.append(node('bdi',null,String(item.barcode).slice(0,180)));
          const arrow=node('span','arrow',box.dir==='rtl'?'‹':'›');arrow.setAttribute('aria-hidden','true');
          button.append(description,arrow);
          if(s.draft.product?.id===item.id)button.setAttribute('aria-current','true');
          button.onclick=()=>load(offset,item.id);
          list.append(button);
        }
        status.hidden=items.length>0&&!response._offline?.cached;
        status.textContent=t(response._offline?.cached?(items.length?'cachedModels':query?'none':'notCached'):query?'none':'noProducts');
        foot.hidden=!offset&&!more;prev.disabled=!offset;next.disabled=!more||!items.length||offset+items.length>10000000;
        next.onclick=()=>load(offset+items.length);prev.onclick=()=>load(Math.max(0,offset-25));
        if(doc.activeElement!==search)list.firstChild?.focus({preventScroll:true});
      }catch(error){
        if(!active())return;
        if(denied(error)){clear();return;}
        if(error?.code==='CONFLICT'){finish();clearDrawing(s);s.draft.product=null;s.notice='changed';read(s);return;}
        status.textContent=t(error?.code==='OFFLINE_MISSING'?'notCached':navigator.onLine===false?'offline':'error');
        retry.hidden=false;retry.onclick=()=>load(start,id);
      }
    }
    search.oninput=()=>{
      scanning++;cancel();list.replaceChildren();retry.hidden=status.hidden=foot.hidden=true;
      timer=setTimeout(()=>load(0),175);
    };
    box.onkeydown=e=>{
      if(e.isComposing)return;
      const row=e.target.closest('.pw-option');
      if(e.target===search&&e.key==='Enter'){
        e.preventDefault();
        if(!list.firstChild&&search.value.trim())load(0,undefined,true);
        else if(list.childElementCount===1&&foot.hidden)list.firstChild.click();
        else list.firstChild?.focus();
      }else if((row||e.target===search)&&['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();
        const next=e.key==='ArrowDown'?(row?row.nextElementSibling:list.firstChild):row?.previousElementSibling||search;
        next?.focus();
      }
    };
    picker=finish;dismiss.onclick=finish;box.onclose=finish;
    doc.body.append(box);box.showModal();root.WFTurn?.enter?.(box);search.focus();load(0);
  }
  const materialKey=name=>name.normalize('NFC').toLowerCase().replace(/\s+/gu,'');
  function weight(core,value){
    const raw=digits(value.trim()).replace(/[,٫]/,'.').replace(/^\./,'0.');
    if(!/^\d{1,6}(?:\.\d{1,3})?$/.test(raw))return 0n;
    return core.units(raw,3);
  }
  function cleanWeight(core,grams){
    return core.fixed(grams,3).replace(/0+$/,'').replace(/\.$/,'');
  }
  function materialInputs(s,changed){
    const {core,draft}=s;
    const group=node('div','usage'),suggest=node('div','suggest'),rows=node('div','uses');
    const add=node('button','add','+ '+t('add')),error=node('small','error');
    error.setAttribute('role','alert');
    group.setAttribute('role','group');group.setAttribute('aria-label',t('used'));
    const required=s.data.fields.materials==='required';
    group.append(labelFor(t('used'),required),suggest,rows,add,error);
    const list=draft.usage||=required?[{name:'',kg:''}]:[];
    let inputs=[];
    const fixed=!!s.pending;
    function draw(){
      inputs=[];rows.replaceChildren();
      for(const [i,item] of list.entries()){
        const row=node('div','use'),name=node('input'),kg=node('input'),sum=node('strong');
        const label=node('label',null,t('material')),per=node('label',null,t(s.data.selfPiecework==='paint'?'perKg':'each'));
        const amount=node('div','mass'),remove=node('button','remove','×');
        name.type=kg.type='text';name.dir='auto';kg.dir='ltr';kg.inputMode='decimal';kg.placeholder='0.000';
        name.name='material'+i;kg.name='kg'+i;name.maxLength=120;kg.maxLength=12;
        name.autocomplete=kg.autocomplete='off';name.value=item.name;kg.value=item.kg;
        name.readOnly=kg.readOnly=fixed;
        name.oninput=()=>{if(!fixed)item.name=name.value;};
        kg.oninput=()=>{if(!fixed)item.kg=kg.value;};
        label.append(name);per.append(kg);amount.append(node('span',null,t('total')),sum);
        remove.hidden=fixed||required&&list.length===1;
        remove.setAttribute('aria-label',t('remove')+' '+(i+1));
        remove.onclick=()=>{
          if(!current(s)||s.pending||!row.isConnected)return;
          list.splice(i,1);draw();changed();(inputs[Math.min(i,list.length-1)]?.name||add).focus();
        };
        row.append(label,remove,per,amount);rows.append(row);
        inputs.push({name,kg,sum});
      }
    }
    function append(name){
      if(!current(s)||s.pending||!group.isConnected)return;
      let i=name?list.findIndex(item=>!item.name.trim()):-1;
      if(i===-1){
        if(list.length>=30)return;
        i=list.length;list.push({name,kg:''});draw();
      }else list[i].name=inputs[i].name.value=name;
      changed();
      inputs[i][name?'kg':'name'].focus();
    }
    add.onclick=()=>append('');
    const names=s.data.selfPiecework!=='paint'?[]:options.lang()==='ar'?['دولغو','صون كات']:['Dolgu','Son Kat'];
    const suggestions=new Map();
    if(!fixed)for(const name of [...names,...(draft.product?.materials||[])]){
      const key=materialKey(name);
      if(!key||suggestions.has(key))continue;
      const btn=node('button',null,name);btn.dir='auto';btn.onclick=()=>append(name);
      suggestions.set(key,btn);suggest.append(btn);
    }
    suggest.hidden=fixed||!suggestions.size;draw();
    function update(n){
      let valid=!required||!!list.length,duplicate=false,invalid=false;
      const seen=new Set();
      for(const [i,item] of list.entries()){
        const {name,kg,sum}=inputs[i],key=materialKey(item.name),grams=weight(core,item.kg);
        const repeated=seen.has(key)&&!!key;
        if(!key||!grams||repeated)valid=false;
        duplicate||=repeated;invalid||=!!item.kg&&!grams;
        name.setAttribute('aria-invalid',String(repeated));
        kg.setAttribute('aria-invalid',String(!!item.kg&&!grams));
        sum.textContent=n&&grams?core.amount(core.fixed(grams*BigInt(n),3),options.lang())+' '+t('kg'):'—';
        seen.add(key);
      }
      error.hidden=!duplicate&&!invalid;error.textContent=duplicate?t('duplicate'):invalid?t('weightError'):'';
      add.hidden=fixed||list.length>=30;
      for(const [key,btn] of suggestions)btn.disabled=seen.has(key)||list.length>=30&&!list.some(row=>!row.name.trim());
      return valid;
    }
    return {group,update};
  }
  function session(){
    const s=options.session(),access=root.WFAccountAccess;
    return s&&s.actor.role!=='owner'&&s.actor.role!=='customer'&&s.actor.status==='active'&&
      access.appAllowed(options.surface)&&!doc.querySelector('dialog.wf-app-restricted[open]')?s:null;
  }
  const current=s=>!!s&&s===scope&&!s.stop.signal.aborted&&session()?.key===s.key;
  function allowed(s){
    return current(s)&&!doc.hidden&&!root.WFAccountAccess.isRevalidating?.()&&(!!s.offline||navigator.onLine!==false);
  }
  async function request(s,action,payload={},signal=s.stop.signal,metadata={}){
    const assertAuthorized=()=>{
      if(!allowed(s)||signal.aborted)throw Error('STALE_CONTEXT');
    };
    assertAuthorized();
    return (s.offline||s.client).request('workerPiecework.'+action,{...payload,app:options.surface},
      {...metadata,authenticated:true,signal,assertAuthorized});
  }
  function stopPreparing(s){
    s.preparing?.abort();s.preparing=null;s.modelNotice=null;s.preparedCount=0;
  }
  // Same navigation pattern as the owner section. Keep the previous surface mounted.
  function close(restore=false){
    if(!page)return;
    scope?.preparing?.abort();
    if(scope?.draft)clearDrawing(scope);
    root.WFTeamLedger?.close();
    root.WFPieceworkScan?.close?.();
    picker?.();
    const {origin,parked,account,sessionKey,stop,token}=route;
    stop.abort();page.remove();page=null;route=null;
    for(const host of parked)host.removeAttribute('inert');
    delete doc.documentElement.dataset.pieceworkSection;
    if(root.history.state?.wfPiecework===token){
      const {wfPiecework,...state}=root.history.state;
      root.history.replaceState(state,'');
    }
    if(!restore||doc.hidden||!current(scope)||scope.key!==sessionKey)return;
    if(account&&root.WFSubscriptionWorkspace?.open()!==false&&card?.isConnected){
      card?.focus({preventScroll:true});
      return;
    }
    const fallback=Array.from(doc.querySelectorAll('.page.active .wf-section-menu,#desktopSidebarToggle,#hamburger'))
      .find(el=>el.getClientRects().length);
    const target=origin===nav&&root.wfCompactSidebarMedia?.().matches?fallback:origin;
    (target?.isConnected?target:fallback)?.focus({preventScroll:true});
  }
  function back(){
    if(!page)return false;
    if(root.WFPieceworkScan?.close?.())return true;
    if(picker){picker();return true;}
    if(!page.querySelector('.pw-guide').hidden){toggleHelp(false);return true;}
    if(route.leaving)return true;
    if(root.history.state?.wfPiecework===route.token){
      route.leaving=true;
      root.history.back();
    }else close(true);
    return true;
  }
  function pushRoute(){
    try{root.history.pushState({...root.history.state,wfPiecework:route.token},'');}catch{}
  }
  // The inline router also delegates here before its operations and chat fallbacks.
  function handleHistory(event){
    if(!page||event.state?.wfPiecework===route.token)return false;
    event.stopImmediatePropagation();
    if(picker||!page.querySelector('.pw-guide').hidden){
      pushRoute();
      back();
    }else close(true);
    return true;
  }
  root.addEventListener('popstate',handleHistory,true);
  function refreshChatEntry(){
    if(options.surface==='chat')root.dispatchEvent(new Event('wf-piecework-changed'));
  }
  function clear(){
    if(scope){
      if(scope.draft)clearDrawing(scope);
      stopPreparing(scope);
      clearTimeout(scope.refreshTimer);scope.unsubscribe?.();
    }
    scope?.stop.abort();scope=null;
    close();nav?.remove();nav=null;
    card?.remove();card=null;
    refreshChatEntry();
  }
  function renderLinks(){
    const data=scope?.data;
    if(!data){nav?.remove();nav=null;if(card)card.hidden=true;return;}
    if(options.surface!=='chat'&&options.shortcut?.isConnected){
      if(!nav){
        nav=node('button');nav.id='wfSidebarPiecework';nav.className='nav-item';
        const mark=icon();mark.classList.add('nav-icon');nav.append(mark,node('span'));
        nav.setAttribute('aria-controls','wfPiecework');
        nav.onclick=()=>{root.closeSidebar?.();open(nav);};
        options.shortcut.before(nav);
      }
      nav.title=nav.lastChild.textContent=t('work');
    }
    if(card){
      card.hidden=false;card.querySelector('.pw-symbol').replaceWith(sectionIcon(data));
      card.querySelector('strong').textContent=section(data);
      card.querySelector('bdi').textContent=t('work');
      card.querySelector('.pw-leader')?.remove();
      if(uuid(data.teamLeaderId))card.querySelector('bdi').after(leaderBadge(data.teamSize));
    }
  }
  function mount(body,signal){
    if(!options||!session()||signal?.aborted)return;
    sync(true);
    const button=node('button','entry');card=button;
    button.setAttribute('aria-controls','wfPiecework');button.hidden=true;
    const labels=node('span');labels.append(node('strong'),node('bdi'));
    button.append(icon(),labels,node('span','plus','+'));button.onclick=()=>open(button);
    const identity=body.querySelector('.wf-sub-identity');
    if(identity)identity.after(button);else body.prepend(button);
    signal?.addEventListener('abort',()=>{if(card===button)card=null;},{once:true});
    renderLinks();
  }
  function chatItem(){
    if(!options||options.surface!=='chat'||!current(scope)||!scope.data)return null;
    return {id:'piecework',title:t('work'),description:section(scope.data),icon:'order',onSelect:()=>open(doc.querySelector('[data-setting=piecework]'))};
  }
  function sync(refresh=false){
    const identity=session();
    if(scope?.key!==identity?.key){
      clear();
      if(identity){
        const s=scope={key:identity.key,workspaceId:identity.workspaceId,client:identity.client,stop:new AbortController(),draft:{qty:'',note:''}};
        s.offline=root.WFProductionSync?.open({client:s.client,app:options.surface,isCurrent:()=>current(s),signal:s.stop.signal});
        s.unsubscribe=s.offline?.subscribe(()=>scheduleRead(s));
      }
    }
    if(!scope)return;
    if(!allowed(scope)&&picker)picker();
    renderLinks();
    if(scope.offline&&refresh&&(scope.reading||scope.saving))scope.refreshNeeded=true;
    if(allowed(scope)&&!scope.saving&&(refresh||!scope.checked||scope.refreshNeeded))read(scope);
    else if(page)render();
  }
  // A queue event may arrive before the corresponding read or save settles.
  // Coalesce notifications, retaining a trailing refresh for the active account.
  function scheduleRead(s){
    if(!current(s))return;
    s.refreshNeeded=true;
    if(s.refreshTimer||s.reading||s.saving)return;
    s.refreshTimer=setTimeout(()=>{
      s.refreshTimer=null;
      if(allowed(s)&&s.refreshNeeded)read(s);
    },170);
  }
  function denied(error){
    return [401,403].includes(error?.status)||['ACCESS_DENIED','INVALID_EMPLOYEE','SESSION_REVOKED','AUTH_REQUIRED','APP_ACCESS_DENIED'].includes(error?.code);
  }
  function read(s){
    if(!allowed(s)||s.reading||s.saving)return;
    s.reading=true;s.checked=true;s.refreshNeeded=false;
    if(page)render();
    request(s,'summary').then(data=>{
      if(!current(s))return;
      if(data.enabled===false){
        // Keep the negative result for this session. Opening the account or reconnecting
        // checks again without reloading the whole history on every cloud event.
        stopPreparing(s);close();
        s.data=null;s.pending=null;s.notice='';s.draft={qty:'',note:''};
        renderLinks();
        refreshChatEntry();
        return;
      }
      if(data.enabled!==true||!validFields(data)||!validSection(data)||!uuid(data.version)||!money(data.rate)||
          !Array.isArray(data.items)||data.items.length>30||!data.items.every(validRow))throw Error('INVALID_RESPONSE');
      if(s.data?.teamLeaderId&&s.data.teamLeaderId!==data.teamLeaderId)root.WFTeamLedger?.close();
      s.error=false;
      if(s.data&&(data.version!==s.data.version||data.productsAvailable!==s.data.productsAvailable||
          JSON.stringify(s.data.fields)!==JSON.stringify(data.fields))){
        picker?.();stopPreparing(s);
        if(!s.pending){
          clearDrawing(s);s.draft.product=null;
          if(data.fields.materials==='hidden')delete s.draft.usage;
          if(data.fields.note==='hidden')s.draft.note='';
          if(JSON.stringify(s.data.fields.extra)!==JSON.stringify(data.fields.extra))delete s.draft.extra;
        }
      }
      // Absence from the latest 30 rows cannot prove a failed write. The server
      // looks up the original receipt before checking today's rate version.
      if(s.pending){
        if(data.items.some(row=>row.id===s.pending.command.commandId))done(s);
        else s.notice='missing';
      }else if(s.data&&data.version!==s.data.version){
        s.notice='changed';
        if(s.data.selfPiecework!==data.selfPiecework||section(s.data)!==section(data)||unit(s.data)!==unit(data))s.draft={qty:'',note:''};
      }
      if(s.notice==='queued'&&!data._offline?.pending?.some(row=>row.command?.commandId===s.lastQueued))s.notice='';
      s.data=data;
      renderLinks();
      refreshChatEntry();
    }).catch(error=>{
      if(!current(s))return;
      if(denied(error)){clear();return;}
      s.error=true;
      if(s.pending)s.notice='unknown';
    }).finally(()=>{
      s.reading=false;
      if(s.refreshNeeded)scheduleRead(s);
      if(current(s)&&page)render();
    });
  }
  function done(s){
    clearDrawing(s);
    s.pending=null;s.draft={qty:'',note:''};s.notice='saved';
  }
  async function save(s,quantity){
    if(!allowed(s)||!s.data||!s.core||!quantity||s.error||s.reading||s.saving||!page?.isConnected)return;
    if(s.pending&&s.notice!=='missing')return;
    if(!s.pending){
      const {product,usage,note}=s.draft;
      const {fields}=s.data;
      const command={commandId:crypto.randomUUID(),version:s.data.version,day:s.core.day(),quantity,note:fields.note==='hidden'?'':note.trim()};
      if(s.data.productRequired&&(!product||!s.data.productsAvailable))return;
      if(product&&s.data.productsAvailable&&fields.model!=='hidden'){
        command.productId=product.id;command.productVersion=product.productVersion;
      }
      const extra=values(s.draft,fields);
      if(extra.length)command.extraValues=extra;
      if(fields.materials!=='hidden'&&usage?.length){
        command.materialsUsed=usage.map(({name,kg})=>({name:name.trim().normalize('NFC'),kgPerPiece:cleanWeight(s.core,weight(s.core,kg))}));
      }
      s.draft.drawing?.flight?.abort();
      s.pending={command,terms:{...s.data,items:[],_offline:undefined}};
    }
    const {command,terms}=s.pending;
    s.saving=true;
    render();
    let refresh=false;
    try{
      const {selfPiecework,rate,currency,sectionName,unitName,teamLeaderId}=terms;
      const preview={day:command.day,quantity:command.quantity,selfPiecework,rate,currency,sectionName,unitName,teamLeaderId,
        productName:s.draft.product?.name};
      const row=await request(s,'record',command,s.stop.signal,{productionPreview:preview});
      if(!current(s))return;
      if(s.offline&&row?.queued===true&&row.id===command.commandId){
        const local=s.data._offline||{cached:navigator.onLine===false};
        const pending=[...(local.pending||[]).filter(p=>p.command?.commandId!==row.id),{command,preview,state:'pending'}];
        s.data={...s.data,_offline:{...local,pending}};
        done(s);s.notice='queued';s.lastQueued=row.id;scheduleRead(s);
        return;
      }
      if(!validRow(row)||row.id!==command.commandId)throw Error('INVALID_RECEIPT');
      s.data.items=[row,...s.data.items.filter(item=>item.id!==row.id)].slice(0,30);
      done(s);
    }catch(error){
      if(!current(s))return;
      if(denied(error)){clear();return;}
      if(error?.code==='OFFLINE_STORAGE'){
        s.pending=null;s.notice='storage';
      }else if(error?.code==='CONFLICT'){
        if(terms.selfPiecework!==s.data.selfPiecework||section(terms)!==section(s.data)||unit(terms)!==unit(s.data))
          s.draft={qty:'',note:''};
        clearDrawing(s);s.draft.product=null;s.pending=null;s.notice='changed';refresh=true;
      }else if(['INVALID_PAID_PERIOD','INVALID_ATTENDANCE','INVALID_FINANCE_INPUT','IDEMPOTENCY_MISMATCH'].includes(error?.code)){
        s.pending=null;s.notice='rejected';refresh=true;
      }else s.notice='unknown';
    }finally{
      s.saving=false;
      if(current(s)){
        if(s.refreshNeeded)scheduleRead(s);
        if(refresh&&allowed(s))read(s);
        else if(page)render();
      }
    }
  }
  function amount(s,value,currency){return s.core.amount(value,options.lang())+' '+currency;}
  function dateLabel(day){
    return new Intl.DateTimeFormat(options.lang(),{dateStyle:'medium',numberingSystem:'latn'}).format(new Date(day+'T12:00:00'));
  }
  const digits=value=>value.replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15));
  function count(value){
    const str=digits(value.trim());
    return /^\d{1,6}$/.test(str)?Number(str):0;
  }
  function queued(s){
    const list=s.data._offline?.pending;
    if(!s.offline||!Array.isArray(list))return [];
    const seen=new Set(s.data.items.map(row=>row.id));
    return list.filter(({command})=>{
      if(!uuid(command?.commandId)||seen.has(command.commandId))return false;
      seen.add(command.commandId);return true;
    });
  }
  function syncBar(s){
    if(!s.offline)return null;
    const rows=queued(s),review=rows.filter(r=>r.state==='review').length;
    const cached=navigator.onLine===false||s.data._offline?.cached;
    if(!cached&&!rows.length)return null;
    const bar=node('div','sync'),facts=node('div'),label=node('span');
    const parts=[];
    if(cached)parts.push(t('onDevice'));
    if(rows.length>review)parts.push(t('pending')+' '+(rows.length-review));
    if(review)parts.push(t('review')+' '+review);
    label.textContent=parts.join(' · ');label.setAttribute('role','status');
    const symbol=icon();
    symbol.querySelector('path').setAttribute('d',review?'M12 8v5m0 3v.1M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0':'M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0M12 7v5l3 2');
    facts.append(symbol,label);bar.append(facts);
    if(review)bar.dataset.review='true';
    if(rows.length){
      const link=node('button',null,t('history'));
      link.onclick=()=>{
        const first=page?.querySelector('.pw-local summary');
        first?.focus({preventScroll:true});first?.scrollIntoView({block:'center'});
      };
      bar.append(link);
    }
    if(navigator.onLine!==false&&(cached||rows.length>review)){
      const retry=node('button','flush',t(s.flushing?'syncing':'syncNow'));
      retry.disabled=!!s.flushing||!allowed(s);
      retry.onclick=async()=>{
        if(!allowed(s)||s.flushing||!retry.isConnected)return;
        s.flushing=true;retry.disabled=true;retry.textContent=t('syncing');
        try{await s.offline.flush();}
        catch(error){if(denied(error)&&current(s)){clear();return;}}
        finally{s.flushing=false;scheduleRead(s);}
      };
      bar.append(retry);
    }
    return bar;
  }
  function localHistory(s,area){
    const rows=queued(s);
    if(!rows.length)return;
    const block=node('div','local'),fields=s.data.fields;
    const order=rows.reverse().sort((a,b)=>Number(b.state==='review')-Number(a.state==='review'));
    let cursor=0;
    const more=node('button',null,t('next'));
    const append=()=>{
      const limit=Math.min(cursor+20,order.length);
      for(;cursor<limit;cursor++){
        const {command,preview,state,errorCode}=order[cursor],review=state==='review';
        const panel=node('details','device'),headline=node('summary');
        const n=count(String(command.quantity));
        panel.dataset.state=review?'review':'pending';panel.dataset.ticket=command.commandId;
        headline.append(node('span',null,t(panel.dataset.state)),node('bdi',null,dateLabel(command.day)));
        panel.append(headline);
        const line=node('div','pair');
        line.append(node('bdi',null,n+' '+(validSection(preview)?unit(preview):t('quantity'))));
        if(fields.model!=='hidden'&&preview?.productName)line.append(node('bdi',null,preview.productName));
        headline.append(line);
        if(validSection(preview)&&money(preview.rate)&&n){
          const moneyLine=node('div','pair');
          moneyLine.append(node('bdi',null,section(preview)),node('bdi',null,n+' × '+amount(s,preview.rate,preview.currency)),
            node('strong',null,amount(s,s.core.fixed(s.core.units(preview.rate)*BigInt(n)),preview.currency)));
          panel.append(moneyLine);
        }
        if(fields.materials!=='hidden')for(const m of command.materialsUsed||[]){
          const usage=node('div','pair');
          usage.append(node('bdi',null,m.name),node('bdi',null,m.kgPerPiece+' '+t('each')));
          panel.append(usage);
        }
        for(const extra of command.extraValues||[]){
          if(!fields.extra.some(field=>field.label===extra.label))continue;
          const entry=node('div','pair');
          entry.append(node('bdi',null,extra.label),node('bdi',null,extra.value));panel.append(entry);
        }
        if(fields.note!=='hidden'&&command.note)panel.append(node('bdi',null,command.note));
        if(review){
          const message=node('p',null,t(errorCode==='CONFLICT'?'changed':'rejected'));
          const controls=node('div','pair'),remove=node('button','discard',t('discard')),cancel=node('button',null,t('cancel'));
          cancel.hidden=true;
          cancel.onclick=()=>{cancel.hidden=true;remove.textContent=t('discard');remove.focus();};
          remove.onclick=async()=>{
            if(!allowed(s)||!remove.isConnected||remove.disabled)return;
            if(cancel.hidden){
              remove.textContent=t('confirmDiscard');cancel.hidden=false;cancel.focus();return;
            }
            cancel.disabled=remove.disabled=true;
            try{await s.offline.discard(command.commandId);scheduleRead(s);}
            catch{if(current(s)){message.textContent=t('error');cancel.disabled=remove.disabled=false;}}
          };
          controls.append(remove,cancel);panel.append(message,controls);
        }
        block.append(panel);
      }
      more.hidden=cursor>=order.length;
    };
    more.onclick=append;append();area.append(block,more);
  }
  function history(s){
    const data=s.data,core=s.core;
    const area=node('section','recent'),list=node('ol');
    const heading=node('h3',null,t('history')),mark=icon();
    mark.querySelector('path').setAttribute('d','M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2');
    heading.prepend(mark);area.append(heading);
    localHistory(s,area);
    if(!data.items.length){if(!area.querySelector('.pw-local'))area.append(node('p',null,t('empty')));return area;}
    const panelsByName=new Map();
    let total=0n,number=0;
    for(const item of data.items){
      if(data.selfPiecework==='cnc'&&item.selfPiecework==='cnc'&&data.fields.model!=='hidden'&&
          typeof item.productName==='string'&&item.productName.trim()){
        const name=item.productName.trim();
        panelsByName.set(name,(panelsByName.get(name)||0)+Number(item.quantity));
      }
      const row=node('li'),head=node('div','pair'),detail=node('div','pair');
      const when=node('time',null,dateLabel(item.day));when.dateTime=item.day;
      head.append(node('bdi',null,section(item)),when);
      detail.append(node('bdi',null,core.amount(item.quantity,options.lang())+' '+unit(item)+' × '+amount(s,item.unit,item.currency)),
        node('strong',null,amount(s,item.value,item.currency)));
      row.append(head);
      if(uuid(item.teamLeaderId))row.append(leaderBadge());
      if(data.fields.model!=='hidden'&&typeof item.productName==='string')row.append(node('bdi','item-title',item.productName));
      row.append(detail);
      if(data.fields.materials!=='hidden'&&Array.isArray(item.materialsUsed)&&item.materialsUsed.length){
        const usage=node('details','materials');
        usage.append(node('summary',null,t('used')+' ('+item.materialsUsed.length+')'));
        for(const used of item.materialsUsed.slice(0,30)){
          const line=node('div','pair');
          line.append(node('bdi',null,used.name),node('bdi',null,core.amount(used.kgPerPiece,options.lang())+' '+t(item.selfPiecework==='paint'?'perKg':'each')+' · '+
            core.amount(used.totalKg,options.lang())+' '+t('kg')));
          usage.append(line);
        }
        row.append(usage);
      }else if(data.fields.model!=='hidden'&&data.fields.materials!=='hidden'&&validMaterials(item.materials)&&item.materials.length)row.append(materials(item.materials));
      if(Array.isArray(item.extraValues))for(const saved of item.extraValues.slice(0,8)){
        if(data.fields.extra.some(field=>field.label===saved.label&&field.type===saved.type)){
          const line=node('div','pair');line.append(node('bdi',null,saved.label),node('bdi',null,saved.value));row.append(line);
        }
      }
      if(data.fields.note!=='hidden'&&item.note){
        const note=node('p',null,item.note);note.dir='auto';row.append(note);
      }
      list.append(row);
      if(item.currency===data.currency&&item.selfPiecework===data.selfPiecework&&
          section(item)===section(data)&&unit(item)===unit(data)){
        total+=core.units(item.value);number+=Number(item.quantity);
      }
    }
    if(number){
      const stats=node('div','stats');
      stats.append(node('small',null,t('subtotal')),node('bdi',null,core.amount(number,options.lang())+' '+unit(data)),
        node('strong',null,amount(s,core.fixed(total),data.currency)));
      area.append(stats);
    }
    if(panelsByName.size){
      const summary=node('details','materials');
      summary.classList.add('pw-by-model');
      summary.append(node('summary',null,t('byModel')));
      for(const [name,panels] of panelsByName){
        const line=node('div','pair');
        line.append(node('bdi',null,name),node('bdi',null,core.amount(String(panels),options.lang())+' '+unit(data)));
        summary.append(line);
      }
      area.append(summary);
    }
    area.append(list);return area;
  }
  function editor(s){
    const data=s.pending?.terms||s.data,core=s.core;
    const form=node('form','edit'),pair=node('div','pair');
    const date=s.pending?.command.day||core.day();
    const when=node('time',null,dateLabel(date));when.dateTime=date;
    pair.append(node('span',null,t('workDay')),when);
    const rate=node('div','pair');
    rate.append(node('span',null,t('rate')),node('bdi',null,amount(s,data.rate,data.currency)+' / '+unit(data)));
    const quantity=node('label'),input=node('input'),details=node('label'),note=node('textarea');
    const label=data.selfPiecework==='custom'?t('quantity')+' · '+unit(data):t(data.selfPiecework==='cnc'?'actualPanels':'pieces');
    input.type='text';input.name='quantity';input.inputMode='numeric';input.autocomplete='off';input.dir='ltr';
    input.value=s.draft.qty;input.placeholder='0';input.required=true;
    quantity.append(labelFor(label,true),input);
    note.name='note';note.maxLength=500;note.rows=2;note.value=s.draft.note;note.dir='auto';
    note.required=s.data.fields.note==='required';
    details.append(labelFor(t('note'),note.required),note);
    const line=node('div','pair'),result=node('output'),error=node('small','error');
    result.setAttribute('aria-live','polite');result.dir='ltr';error.setAttribute('role','alert');
    line.append(node('span',null,t('earned')),result);
    const saveBtn=node('button','primary'),message=node('p','status');
    saveBtn.type='submit';message.setAttribute('role','status');
    input.readOnly=note.readOnly=!!s.pending;
    const fields=s.data.fields;
    const usage=fields.materials!=='hidden'&&(!s.pending||s.pending.command.materialsUsed)?materialInputs(s,()=>{s.notice='';update();}):null;
    if(uuid(data.teamLeaderId)){
      const team=node('div','team');
      team.append(leaderBadge(data.teamSize));
      const ledger=root.WFTeamLedger;
      if(ledger&&s.data.teamLeaderId===data.teamLeaderId){
        const entry=node('button',null,ledger.title(options.lang()));
        entry.className='tl-entry';
        const glyph=node('span');glyph.setAttribute('aria-hidden','true');glyph.dataset.emoji='👥';entry.prepend(glyph);
        entry.disabled=!allowed(s)||s.reading;
        entry.onclick=()=>ledger.open({lang:options.lang(),leaderId:data.teamLeaderId,readOnly:false,origin:entry,sessionScope:s,signal:s.stop.signal,
          offline:s.offline,isCurrent:()=>current(s)&&s.data?.teamLeaderId===data.teamLeaderId&&page?.isConnected,
          request:(action,body,opts)=>s.client.request(action,{...body,app:options.surface},opts)});
        team.append(entry);
      }
      form.append(team);
    }
    const syncInfo=syncBar(s);
    if(syncInfo)form.prepend(syncInfo);
    form.prepend(workerBadge(session().actor));
    form.append(pair,rate);
    if(fields.model!=='hidden'&&(s.data.productsAvailable||data.productRequired||s.draft.product)&&(!s.pending||s.pending.command.productId!=null))form.append(productCard(s,data));
    if(data.selfPiecework==='cnc'&&!s.pending&&root.WOWCncReader&&root.WOWCncDXF){
      const host=node('div','layout');
      const state=s.draft.drawing??={};
      root.WOWCncReader.mount(host,{
        model:fields.model!=='hidden'?s.draft.product?.name||'':'',
        lang:options.lang(),state,
        isCurrent:()=>host.isConnected&&current(s)&&state===s.draft.drawing&&!s.pending&&allowed(s),
        parse:file=>{
          if(!current(s)||!allowed(s)||s.pending||!host.isConnected||s.draft.drawing!==state)return Promise.reject(Error());
          state.flight?.abort();state.flight=new AbortController();
          return parseDrawing(file,state.flight.signal);
        }
      });
      form.append(host);
    }
    form.append(quantity,error);
    if(usage)form.append(usage.group);
    const extrasOk=additionalInputs(s,form);
    if(fields.note!=='hidden')form.append(details);
    form.append(line,message,saveBtn);
    function update(){
      const n=count(input.value);
      const invalid=input.value!==''&&!n;
      error.hidden=!invalid;error.textContent=invalid?t('invalid'):'';
      input.setAttribute('aria-invalid',String(invalid));
      result.value=amount(s,core.fixed(core.units(data.rate)*BigInt(n)),data.currency);
      const offline=navigator.onLine===false;
      const status=s.saving?'saving':offline&&!s.offline?'offline':s.reading?'loading':s.error&&!s.pending?'error':s.notice;
      message.hidden=!status;message.textContent=status?t(status):'';
      message.dataset.state=status||'';
      const check=s.pending&&s.notice!=='missing';
      saveBtn.formNoValidate=!!s.error||!!check;
      const materialsOk=usage?.update(n)??true;
      const valid=extrasOk()&&n&&(!note.required||note.value.trim())&&note.value.length<=500&&materialsOk&&(!data.productRequired||(data.productsAvailable&&s.draft.product));
      saveBtn.disabled=!allowed(s)||s.saving||s.reading||(!s.pending&&!s.error&&!valid);
      saveBtn.textContent=t(s.saving?'saving':check?'check':s.error||s.pending?'retry':offline&&s.offline?'localSave':'save');
    }
    form.oninput=()=>{
      if(!current(s)||s.pending||!form.isConnected)return;
      s.draft.qty=input.value;s.draft.note=note.value;s.notice='';update();
    };
    form.onsubmit=event=>{
      event.preventDefault();
      if(!current(s)||saveBtn.disabled||!form.isConnected)return;
      if(s.error||s.pending&&s.notice!=='missing')read(s);
      else if(!s.pending&&date!==core.day()){s.notice='changed';render();}
      else save(s,count(input.value));
    };
    update();return form;
  }
  function render(){
    const s=scope;
    if(!page?.isConnected||!current(s))return;
    const body=page.querySelector('.pw-body');
    if(!s.core||!s.data){
      const status=node('p','status',t(s.error||s.coreError?'error':'loading'));status.setAttribute('role','status');
      body.replaceChildren(status);
      if(s.coreError||s.error){
        const retry=node('button','primary',t('retry'));retry.onclick=()=>loadPage(s,page);body.append(retry);
      }
      return;
    }
    const data=s.pending?.terms||s.data;
    page.querySelector('header .pw-symbol').replaceWith(sectionIcon(data));
    page.querySelector('h2').textContent=section(data);
    if(!page.querySelector('.pw-guide').hidden)renderHelp(data);
    const active=doc.activeElement;
    const field=body.contains(active)&&active.name;
    const top=body.scrollTop,recentTop=body.querySelector('.pw-recent')?.scrollTop||0;
    const expanded=new Set(Array.from(body.querySelectorAll('.pw-device[open]'),el=>el.dataset.ticket));
    const recent=history(s);
    if(expanded.size)for(const el of recent.querySelectorAll('.pw-device'))el.open=expanded.has(el.dataset.ticket);
    body.replaceChildren(editor(s),recent);body.scrollTop=top;recent.scrollTop=recentTop;
    if(field){
      const input=body.querySelector('[name="'+field+'"]');
      if(input){input.focus({preventScroll:true});input.setSelectionRange(active.selectionStart,active.selectionEnd);}
    }
  }
  function renderHelp(data){
    const guide=page.querySelector('.pw-guide');
    guide.replaceChildren(node('p',null,t('guide')));
    if(data.fields.materials!=='hidden')guide.append(node('p',null,t('usageGuide')));
    if(uuid(data.teamLeaderId))guide.append(node('p',null,t('teamPay')));
    if(scope?.offline)guide.append(node('p',null,t('syncGuide')));
  }
  function toggleHelp(visible){
    const button=page.querySelector('.pw-help'),guide=page.querySelector('.pw-guide');
    guide.hidden=!visible;
    button.setAttribute('aria-expanded',String(visible));
    if(visible)renderHelp(scope.pending?.terms||scope.data);
    else{guide.replaceChildren();button.focus({preventScroll:true});}
  }
  function open(origin){
    const s=scope;
    if(page||!current(s)||!s.data||doc.hidden||root.WFAccountAccess.isRevalidating?.())return;
    const account=origin?.closest('dialog#wfSubscriptionDialog');
    account?.close();
    const box=node('section'),stop=new AbortController();page=box;
    const parked=[...doc.querySelectorAll('#mainContent,.page.active,#mkWork,.wf-worker-notice,.wf-chat-settings-page,.navbar,.wf-chat-dock')]
      .filter(host=>!host.closest('[inert]'));
    for(const host of parked)host.setAttribute('inert','');
    route={origin,parked,account:!!account,sessionKey:s.key,stop,token:root.crypto.randomUUID()};
    pushRoute();
    doc.documentElement.dataset.pieceworkSection='open';
    box.id='wfPiecework';box.lang=options.lang();box.dir=box.lang==='ar'?'rtl':'ltr';
    box.setAttribute('role','region');box.setAttribute('aria-labelledby','wfPieceworkTitle');
    const head=node('header'),heading=node('h2',null,section(s.data)),dismiss=node('button','close');
    heading.id='wfPieceworkTitle';heading.tabIndex=-1;
    dismiss.setAttribute('aria-label',t('back'));dismiss.title=t('back');dismiss.onclick=back;
    dismiss.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M20 12H4m7-7-7 7 7 7"/></svg>';
    const help=node('button','help',t('help')),guide=node('aside','guide');
    const info=icon();info.classList.add('pw-info');
    info.querySelector('path').setAttribute('d','M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9 9a3 3 0 1 1 5 2.2c-1.1 1-2 1-2 2.3M12 16.5v.1');
    help.prepend(info);help.title=t('help');help.setAttribute('aria-label',help.title);
    guide.id='wfPieceworkGuide';guide.hidden=true;
    help.setAttribute('aria-expanded','false');help.setAttribute('aria-controls',guide.id);
    help.onclick=()=>toggleHelp(guide.hidden);
    head.append(dismiss,sectionIcon(s.data),heading,help);box.append(head,guide,node('div','body'));
    root.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||event.isComposing||event.defaultPrevented||doc.querySelector('dialog[open],.modal-ov.open,.delete-modal-ov.open'))return;
      event.preventDefault();event.stopImmediatePropagation();back();
    },{capture:true,signal:stop.signal});
    doc.body.append(box);root.WFTurn?.enter?.(box);heading.focus({preventScroll:true});
    return loadPage(s,box);
  }
  async function loadPage(s,box){
    s.coreError=false;read(s);render();
    try{s.core=root.WFFinanceCore||await root.WFFinanceEntry.loadCore();}
    catch{s.coreError=true;}
    if(page===box&&current(s))render();
  }
  function connect(config){
    if(options||!['chat','accounting','showroom','mark'].includes(config.surface))return;
    options=config;
    for(const type of ['wf-cloud-session-change','wf-account-access-change','offline'])root.addEventListener(type,()=>sync());
    for(const type of ['online','pageshow'])root.addEventListener(type,()=>sync(true));
    doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)sync(!!page||!!card);});
    root.addEventListener('pagehide',clear);
    new MutationObserver(()=>{if(page&&page.lang!==options.lang())close();sync();})
      .observe(doc.documentElement,{attributes:true,attributeFilter:['data-wf-account-state','lang']});
    queueMicrotask(()=>sync());
  }
  root.WFPieceworkWorker=Object.freeze({connect,mount,chatItem,back,handleHistory});
})(window);
