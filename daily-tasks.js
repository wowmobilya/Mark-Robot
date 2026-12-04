/* Explicit daily planning. Dates are plans, and tasks never change business records. */
(function(root,factory){
  'use strict';
  if(typeof module==='object'&&module.exports)module.exports=factory;else root.WFDailyTasks=factory(root,root.WFDailyTasksCore);
})(typeof window==='object'?window:globalThis,function(root,core){
  'use strict';
  const ops=root.WFOperations,document=root.document;if(!ops||!document||!core)return null;
  const locales=['ar','tr','en','fr','ru'];
  const words={
    title:['المهام اليومية','Günlük görevler','Daily tasks','Tâches quotidiennes','Ежедневные задачи'],
    subtitle:['خطّط للعمل وسجّل ما أنجزته','İşi planlayın ve tamamlananları kaydedin','Plan your work and record what is done','Planifiez le travail et notez les tâches terminées','Планируйте работу и отмечайте выполненное'],
    add:['إضافة مهمة','Görev ekle','Add task','Ajouter une tâche','Добавить задачу'],
    newTask:['مهمة جديدة','Yeni görev','New task','Nouvelle tâche','Новая задача'],
    editTask:['تعديل المهمة','Görevi düzenle','Edit task','Modifier la tâche','Изменить задачу'],
    taskTitle:['عنوان المهمة','Görev başlığı','Task title','Titre de la tâche','Название задачи'],
    notes:['ملاحظات','Notlar','Notes','Notes','Заметки'],
    priority:['الأولوية','Öncelik','Priority','Priorité','Приоритет'],
    high:['عالية','Yüksek','High','Haute','Высокий'],
    normal:['عادية','Normal','Normal','Normale','Обычный'],
    low:['منخفضة','Düşük','Low','Basse','Низкий'],
    dueDate:['التاريخ المخطّط','Planlanan tarih','Planned date','Date prévue','Плановая дата'],
    dueTime:['وقت الموعد','Planlanan saat','Scheduled time','Heure prévue','Назначенное время'],
    dateForTime:['اختر تاريخًا للموعد.','Bir tarih seçin.','Choose a date for this time.','Choisissez une date pour cette heure.','Выберите дату для этого времени.'],
    invalidTime:['اختر وقتًا متاحًا في هذا اليوم.','Bu gün için geçerli bir saat seçin.','Choose a valid time for this date.','Choisissez une heure valide pour cette date.','Выберите допустимое время для этой даты.'],
    reminderPast:['اختر موعدًا في المستقبل لتفعيل التذكير.','Hatırlatmak için gelecekte bir zaman seçin.','Choose a future time to set a reminder.','Choisissez une date future pour le rappel.','Выберите будущее время для напоминания.'],
    remind:['ذكّرني على هذا الجهاز','Bu cihazda hatırlat','Remind me on this device','Me le rappeler sur cet appareil','Напомнить на этом устройстве'],
    reminderSet:['تذكير','Hatırlatma','Reminder','Rappel','Напоминание'],
    reminderReady:['إشعارات هذا الجهاز مفعّلة.','Bu cihazda bildirimler açık.','Notifications are enabled on this device.','Les notifications sont activées sur cet appareil.','Уведомления на этом устройстве включены.'],
    reminderApproximate:['قد يصل التذكير بعد الموعد. يمكنك السماح بالتذكير الدقيق من إعدادات أندرويد.','Hatırlatma gecikebilir. Android ayarlarında kesin hatırlatıcılara izin verebilirsiniz.','Reminders may be delayed. You can allow exact reminders in Android settings.','Le rappel peut être retardé. Autorisez les rappels exacts dans les réglages Android.','Напоминание может прийти позже. Разрешите точные напоминания в настройках Android.'],
    reminderPermission:['فعّل إشعارات الجهاز لتتلقى التذكير.','Hatırlatmaları almak için cihaz bildirimlerini açın.','Turn on device notifications to receive reminders.','Activez les notifications de l’appareil pour recevoir les rappels.','Включите уведомления устройства для получения напоминаний.'],
    reminderUnavailable:['التذكير عند إغلاق التطبيق غير متاح على هذا الجهاز.','Uygulama kapalıyken hatırlatma bu cihazda kullanılamıyor.','Reminders while the app is closed are unavailable on this device.','Les rappels lorsque l’application est fermée sont indisponibles sur cet appareil.','Напоминания при закрытом приложении на этом устройстве недоступны.'],
    reminderOther:['التذكير مرتبط بحساب زميل آخر.','Hatırlatma başka bir iş arkadaşının hesabına bağlı.','This reminder belongs to a colleague.','Ce rappel appartient à un collègue.','Это напоминание принадлежит коллеге.'],
    reminderSettings:['إعدادات الإشعارات','Bildirim ayarları','Notification settings','Paramètres de notification','Настройки уведомлений'],
    reminderSaveFailed:['حُفظت المهمة. تعذّر تجهيز التذكير على هذا الجهاز.','Görev kaydedildi. Hatırlatma bu cihazda kurulamadı.','Task saved. The reminder could not be set up on this device.','Tâche enregistrée. Le rappel n’a pas pu être configuré sur cet appareil.','Задача сохранена. На этом устройстве не удалось настроить напоминание.'],
    reminderFailed:['تعذر فتح إعدادات التذكير.','Hatırlatma ayarları açılamadı.','Could not open reminder settings.','Impossible d’ouvrir les paramètres de rappel.','Не удалось открыть настройки напоминаний.'],
    tomorrow:['غدًا','Yarın','Tomorrow','Demain','Завтра'],
    voice:['أمْلِ المهمة','Görevi sesle yaz','Dictate task','Dicter la tâche','Продиктовать задачу'],
    voiceStop:['إنهاء الإملاء','Dikteyi bitir','Finish dictating','Terminer la dictée','Завершить диктовку'],
    voiceCancel:['إلغاء الإملاء','Dikteyi iptal et','Cancel dictation','Annuler la dictée','Отменить диктовку'],
    voiceAccept:['استخدم النص','Metni kullan','Use transcript','Utiliser le texte','Использовать текст'],
    voiceReady:['راجع النص والموعد ثم احفظ المهمة.','Metni ve zamanı kontrol edip görevi kaydedin.','Review the transcript and time, then save the task.','Vérifiez le texte et l’heure, puis enregistrez la tâche.','Проверьте текст и время, затем сохраните задачу.'],
    voiceListening:['أستمع…','Dinliyorum…','Listening…','Écoute en cours…','Слушаю…'],
    voicePreparing:['جارٍ تشغيل الميكروفون…','Mikrofon açılıyor…','Starting microphone…','Démarrage du microphone…','Включаю микрофон…'],
    voiceMissing:['لم يصل نص واضح. أعد المحاولة أو اكتب المهمة.','Net bir metin alınamadı. Tekrar deneyin veya görevi yazın.','No clear transcript. Try again or type the task.','Aucun texte clair. Réessayez ou saisissez la tâche.','Речь не распознана. Повторите попытку или введите задачу.'],
    voiceDenied:['اسمح للميكروفون أو اكتب المهمة.','Mikrofona izin verin veya görevi yazın.','Allow the microphone or type the task.','Autorisez le microphone ou saisissez la tâche.','Разрешите доступ к микрофону или введите задачу.'],
    voiceUnavailable:['الإملاء الصوتي غير متاح. يمكنك كتابة المهمة.','Sesle yazma kullanılamıyor. Görevi yazabilirsiniz.','Dictation is unavailable. You can type the task.','La dictée est indisponible. Vous pouvez saisir la tâche.','Диктовка недоступна. Задачу можно ввести вручную.'],
    voiceBrowser:['الإملاء يستخدم خدمة التعرّف على الكلام في المتصفح.','Dikte, tarayıcının konuşma tanıma hizmetini kullanır.','Dictation uses your browser speech recognition service.','La dictée utilise la reconnaissance vocale du navigateur.','Диктовка использует службу распознавания речи браузера.'],
    status:['الحالة','Durum','Status','État','Статус'],
    open:['مفتوحة','Açık','Open','Ouverte','Открыта'],
    done:['منجزة','Tamamlandı','Done','Terminée','Выполнена'],
    cancelled:['ملغاة','İptal edildi','Cancelled','Annulée','Отменена'],
    today:['اليوم','Bugün','Today','Aujourd’hui','Сегодня'],
    overdue:['متأخرة عن الموعد','Gecikmiş','Overdue','En retard','Просрочено'],
    upcoming:['قادمة','Yaklaşan','Upcoming','À venir','Предстоящие'],
    noDate:['بلا تاريخ','Tarih yok','No date','Sans date','Без даты'],
    all:['الكل','Tümü','All','Tout','Все'],
    search:['ابحث في المهام','Görevlerde ara','Search tasks','Rechercher des tâches','Поиск задач'],
    save:['حفظ المهمة','Görevi kaydet','Save task','Enregistrer la tâche','Сохранить задачу'],
    cancel:['إغلاق دون حفظ','Kaydetmeden kapat','Close without saving','Fermer sans enregistrer','Закрыть без сохранения'],
    saving:['جارٍ الحفظ…','Kaydediliyor…','Saving…','Enregistrement…','Сохранение…'],
    saved:['تم حفظ المهمة.','Görev kaydedildi.','Task saved.','Tâche enregistrée.','Задача сохранена.'],
    removed:['تم حذف المهمة.','Görev silindi.','Task deleted.','Tâche supprimée.','Задача удалена.'],
    saveError:['تعذّر حفظ المهمة. بقيت تعديلاتك في النموذج.','Görev kaydedilemedi. Düzenlemeleriniz formda korundu.','The task could not be saved. Your edits remain in the form.','Impossible d’enregistrer la tâche. Vos modifications restent dans le formulaire.','Не удалось сохранить задачу. Изменения остались в форме.'],
    readError:['تعذّر تحميل المهام المحفوظة. أعد التحديث.','Kayıtlı görevler yüklenemedi. Yenileyin.','Saved tasks could not be loaded. Refresh and retry.','Impossible de charger les tâches enregistrées. Actualisez.','Не удалось загрузить сохранённые задачи. Обновите список.'],
    conflict:['تغيّرت هذه المهمة. راجع أحدث نسخة قبل حفظ تعديلاتك.','Bu görev değişti. Kaydetmeden önce en son sürümü inceleyin.','This task changed. Review the latest version before saving your edits.','Cette tâche a changé. Consultez la dernière version avant d’enregistrer.','Эта задача изменилась. Проверьте последнюю версию перед сохранением.'],
    reload:['تحميل أحدث نسخة','Son sürümü yükle','Load latest version','Charger la dernière version','Загрузить последнюю версию'],
    required:['أدخل عنوانًا للمهمة.','Bir görev başlığı girin.','Enter a task title.','Saisissez un titre.','Введите название задачи.'],
    invalidDate:['اختر تاريخًا صحيحًا.','Geçerli bir tarih seçin.','Choose a valid date.','Choisissez une date valide.','Выберите корректную дату.'],
    capacity:['وصلت إلى حد المهام المحفوظة. احذف مهمة قديمة قبل الإضافة.','Kayıtlı görev sınırına ulaşıldı. Eklemeden önce eski bir görevi silin.','The task limit has been reached. Delete an old task before adding another.','La limite de tâches est atteinte. Supprimez une ancienne tâche avant d’en ajouter une.','Достигнут лимит задач. Удалите старую задачу перед добавлением новой.'],
    edit:['تعديل','Düzenle','Edit','Modifier','Изменить'],
    complete:['تم الإنجاز','Tamamlandı olarak işaretle','Mark done','Marquer terminée','Отметить выполненной'],
    reopen:['إعادة الفتح','Yeniden aç','Reopen','Rouvrir','Открыть снова'],
    delete:['حذف','Sil','Delete','Supprimer','Удалить'],
    askDelete:['حذف هذه المهمة؟','Bu görev silinsin mi?','Delete this task?','Supprimer cette tâche ?','Удалить эту задачу?'],
    confirmDelete:['حذف المهمة','Görevi sil','Delete task','Supprimer la tâche','Удалить задачу'],
    keep:['الاحتفاظ بها','Sakla','Keep task','Conserver','Сохранить задачу'],
    referenceKind:['ربط بسجل اختياري','İsteğe bağlı kayıt bağlantısı','Optional record link','Lien facultatif vers un dossier','Связать с записью (необязательно)'],
    none:['بدون ربط','Bağlantı yok','No link','Aucun lien','Без связи'],
    invoice:['فاتورة','Fatura','Invoice','Facture','Счёт'],
    product:['منتج','Ürün','Product','Produit','Товар'],
    customer:['عميل','Müşteri','Customer','Client','Клиент'],
    referenceSearch:['ابحث عن السجل','Kayıt ara','Find a record','Rechercher un dossier','Найти запись'],
    reference:['السجل المرتبط','Bağlantılı kayıt','Linked record','Dossier lié','Связанная запись'],
    choose:['اختر سجلًا','Bir kayıt seçin','Choose a record','Choisissez un dossier','Выберите запись'],
    referenceLimit:['تظهر أول 100 نتيجة. ضيّق البحث للوصول إلى السجل.','İlk 100 sonuç gösterilir. Kaydı bulmak için aramayı daraltın.','The first 100 matches are shown. Narrow the search to find the record.','Les 100 premiers résultats sont affichés. Affinez la recherche.','Показаны первые 100 результатов. Уточните поиск.'],
    unavailable:['السجل الأصلي غير متاح','Asıl kayıt mevcut değil','Original record unavailable','Dossier initial indisponible','Исходная запись недоступна'],
    empty:['لا توجد مهام محفوظة. أضف أول مهمة عند الحاجة.','Kayıtlı görev yok. Gerektiğinde ilk görevinizi ekleyin.','No saved tasks yet. Add your first task when needed.','Aucune tâche enregistrée. Ajoutez-en une lorsque nécessaire.','Сохранённых задач пока нет. Добавьте первую задачу при необходимости.'],
    noMatch:['لا توجد مهام تطابق عوامل التصفية.','Filtrelerle eşleşen görev yok.','No tasks match these filters.','Aucune tâche ne correspond aux filtres.','Нет задач по выбранным фильтрам.'],
    more:['عرض المزيد','Daha fazla göster','Show more','Afficher plus','Показать ещё'],
    refresh:['تحديث المهام','Görevleri yenile','Refresh tasks','Actualiser les tâches','Обновить задачи']
  };
  const t=key=>words[key]?.[Math.max(0,locales.indexOf(ops.locale()))]||key;
  const titles=key=>Object.fromEntries(locales.map((lang,index)=>[lang,words[key][index]]));
  const make=(tag,className,value)=>{const node=document.createElement(tag);if(className)node.className=className;if(value!==undefined)node.textContent=String(value);return node;};
  const labels=new Map(),ui={inputs:{},filterInputs:{}};
  const labelled=(tag,className,key)=>{const node=make(tag,className,t(key));labels.set(node,key);return node;};
  function button(key,action,kind=key,className='btn btn-s'){const node=labelled('button',className,key);node.type='button';node.dataset.wfTaskAction=kind;const permission=['delete','confirmDelete'].includes(kind)?'tasks.delete':['add','edit','save','complete','reopen','reload','voice','voiceAccept','today','tomorrow'].includes(kind)?'tasks.edit':null;if(permission)node.dataset.wfPermission=permission;node.addEventListener('click',event=>{if(permission&&!allow(permission))return;return action(event);});return node;}
  let editing=null,busy=false,readSequence=0,message='',pendingDelete=null,referenceChoices=new Map(),visible=30,unique=0;
  const filters={query:'',status:'open',due:'all',priority:'all'};
  const voiceLanguage={ar:'ar-SY',tr:'tr-TR',en:'en-US',fr:'fr-FR',ru:'ru-RU'};
  const VoiceRecognition=/MarkRobotAndroid/i.test(root.navigator?.userAgent||'')?null:
    root.SpeechRecognition||root.webkitSpeechRecognition;
  let dictation=null,transcript='',voiceState='',pendingNew=false,reminderError=false,lastReadScope;
  const voicePort=()=>root.MarkDailyTaskSpeechPort;
  const state=()=>ops.state()||{};
  const permitted=permission=>root.WFAccountAccess?.can?.(permission)!==false;
  const allow=permission=>permitted(permission)&&root.WFAccountAccess?.allow?.(permission)!==false;
  const usable=()=>permitted('tasks.view')&&!['checking','locked'].includes(document.documentElement?.dataset?.wfAccountState);
  const sessionIdentity=()=>{
    const cloud=root.WFCloud?.getSnapshot?.();
    return JSON.stringify([root.WFAccountAccess?.actor?.()?.id||'',cloud?.workspaceId||'',
      cloud?.userId||'',cloud?.sessionVersion||'']);
  };
  const session=()=>usable()?sessionIdentity():null;
  const reminderOwner=()=>root.WFAccountAccess?.actor?.()?.id||'';
  const canSetReminder=()=>!!reminderOwner()||root.WFCloud?.getSnapshot?.()?.mode!=='remote';
  const reminderBelongsToOther=()=>!!editing?.data.reminderOwner&&editing.data.reminderOwner!==reminderOwner();
  const today=()=>core.localDay(new Date());
  const dirty=()=>editing&&JSON.stringify(editing.data)!==editing.baseline;
  function getEntries(options={}){
    return Object.freeze(usable()?core.filter(state().settings,{today:today(),now:Date.now(),...options}):[]);
  }
  function getSummary(){return core.summary(usable()?state().settings:{},today(),Date.now());}
  function signalChange(revision){
    try{root.dispatchEvent?.(new root.CustomEvent('wf-daily-tasks-change',{detail:{revision}}));}catch(_){}
  }
  function publish(saved){
    readSequence++;const current=state(),before=current.settings?.[core.field];
    if(!before||before.revision<=saved.revision)current.settings={...(current.settings||{}),[core.field]:saved};
    signalChange(saved.revision);
  }
  async function readLatest(){
    const scope=session();if(scope===null)return false;
    if(typeof root.wfReadRaw!=='function')return true;
    const sequence=++readSequence;
    try{
      const stored=await root.wfReadRaw('settings','get','main');if(sequence!==readSequence||scope!==session())return false;
      const snapshot=core.data(stored);const settings={...(state().settings||{})};
      if(Object.hasOwn(stored||{},core.field))settings[core.field]=stored[core.field];else delete settings[core.field];
      const previous=state().settings?.[core.field];state().settings=settings;
      const changed=lastReadScope!==scope||(previous?.revision??0)!==snapshot.revision;
      lastReadScope=scope;
      if(changed)signalChange(snapshot.revision);
      return true;
    }catch(_){if(scope===session()&&sequence===readSequence)message='readError';return false;}
  }
  function errorMessage(cause){return ({TASK_CHANGED:'conflict',MISSING_TASK:'conflict',INVALID_TASKS:'readError',INVALID_TITLE:'required',INVALID_DATE:'invalidDate',INVALID_TIME:'invalidTime',DATE_FOR_TIME:'dateForTime',INVALID_REMINDER:'invalidTime',TASK_CAPACITY:'capacity'})[cause?.message]||'saveError';}
  async function commit(intent,authorizeReminder=false){
    const scope=session();
    if(scope===null||busy||!allow(intent.type==='delete'?'tasks.delete':'tasks.edit'))return false;
    const reminders=root.WFDailyTasksReminders;
    const reminderScope=authorizeReminder?reminders?.scope?.():null;
    busy=true;message='saving';render();
    try{
      const result=await core.commit(intent,{writeBatch:operations=>root.wfWriteBatch(operations),publish:saved=>{
        if(scope===session())publish(saved);
      }});
      if(scope!==session())return false;
      let authorizationFailed=false;
      if(authorizeReminder&&result&&reminderScope){
        try{authorizationFailed=reminders?.authorize?.(result,reminderScope)===false;}catch(_){authorizationFailed=true;}
      }
      message=intent.type==='delete'?'removed':authorizationFailed?'reminderSaveFailed':'saved';return true;
    }catch(cause){
      if(scope!==session())return false;
      if(['TASK_CHANGED','MISSING_TASK'].includes(cause?.message))await readLatest();
      if(scope===session())message=errorMessage(cause);
      return false;
    }finally{busy=false;render();}
  }
  function assignFields(){
    for(const key of ['title','notes','priority','dueDate','dueTime','status'])ui.inputs[key].value=editing.data[key];
    ui.inputs.remind.checked=editing.data.remind&&!reminderBelongsToOther();
    ui.inputs.referenceKind.value=editing.data.reference?.kind||'';ui.inputs.referenceSearch.value='';referenceOptions();
  }
  async function begin(id){
    if(!usable()||!allow('tasks.edit')||busy)return false;
    cancelDictation(true);
    busy=true;render();const loaded=await readLatest();busy=false;
    if(!loaded||(page.page&&!page.page.classList.contains('active'))){render();return false;}
    const row=id?getEntries().find(item=>item.id===id):null;
    if(id&&!row){message='conflict';render();return;}
    const data=row?{title:row.title,notes:row.notes,priority:row.priority,dueDate:row.dueDate,dueTime:row.dueTime,remind:row.remind,reminderOwner:row.reminderOwner,status:row.status,reference:row.reference?{...row.reference}:null}:{title:'',notes:'',priority:'normal',dueDate:'',dueTime:'',remind:false,reminderOwner:'',status:'open',reference:null};
    editing={id:row?.id||'wf-task-'+(root.wfNewRecordId?.()||root.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+(++unique)),revision:row?.revision,creating:!row,data,baseline:JSON.stringify(data),reminderTouched:false};
    message='';pendingDelete=null;assignFields();render();ui.inputs.title.focus?.({preventScroll:true});
  }
  async function save(){
    if(!usable()||!allow('tasks.edit')||!editing||busy)return false;
    if(!editing.data.title.trim()){message='required';render();ui.inputs.title.focus?.();return;}
    const draft=editing.data,due=core.localDueAt(draft);
    if(draft.dueTime&&due===null){
      message=draft.dueDate?'invalidTime':'dateForTime';render();ui.inputs[draft.dueDate?'dueTime':'dueDate'].focus?.();return;
    }
    const baseline=JSON.parse(editing.baseline);
    if(draft.remind&&due<=Date.now()&&(editing.creating||!baseline.remind||baseline.dueDate!==draft.dueDate||baseline.dueTime!==draft.dueTime)){
      message='reminderPast';render();ui.inputs.dueTime.focus?.();return;
    }
    cancelDictation(true);
    const captured=editing,at=new Date().toISOString();
    const intent=captured.creating?{type:'create',task:{id:captured.id,...captured.data},at}:{type:'update',id:captured.id,expectedRevision:captured.revision,patch:{...captured.data},at};
    const timingChanged=draft.dueDate!==baseline.dueDate||draft.dueTime!==baseline.dueTime;
    const rememberedHere=(draft.remind&&!reminderBelongsToOther())||(baseline.remind&&
      (!baseline.reminderOwner||baseline.reminderOwner===reminderOwner()));
    if(await commit(intent,captured.reminderTouched||timingChanged&&rememberedHere)){
      editing=null;render();ui.add.focus?.({preventScroll:true});
    }
  }
  function renderVoice(){
    if(!ui.voice)return;
    ui.voice.mic.textContent=t(dictation?'voiceStop':'voice');
    ui.voice.mic.disabled=busy||(!voicePort()&&!VoiceRecognition);
    ui.voice.mic.dataset.listening=String(!!dictation);
    ui.voice.cancel.hidden=!dictation&&!transcript;
    ui.voice.accept.hidden=!transcript;
    ui.voice.accept.disabled=busy||!permitted('tasks.edit');
    ui.voice.review.hidden=!transcript;ui.voice.review.textContent=transcript;
    ui.voice.status.textContent=voiceState?t(voiceState):!voicePort()?(VoiceRecognition?t('voiceBrowser'):t('voiceUnavailable')):'';
  }
  function cancelDictation(clearReview){
    const run=dictation;dictation=null;
    if(clearReview){transcript='';voiceState='';}
    if(run){
      try{
        if(run.port){run.port.onmessage=null;run.port.postMessage(JSON.stringify({id:run.id,action:'cancel',lang:run.language}));}
        else run.recognition.abort();
      }catch(_){}
    }
    renderVoice();
  }
  function sameDictation(run){
    return run===dictation&&editing===run.editor&&run.scope===session()&&usable()
      &&permitted('tasks.edit')&&!document.hidden&&(!page.page||page.page.classList.contains('active'));
  }
  function receiveDictation(run,status,result){
    if(!sameDictation(run))return;
    if(status==='started'){voiceState='voiceListening';renderVoice();return;}
    dictation=null;if(run.port)run.port.onmessage=null;
    const content=typeof result==='string'?result.trim().slice(0,1000):'';
    transcript=status==='result'?content:'';
    if(status==='cancelled')voiceState='';
    else if(transcript)voiceState='voiceReady';
    else voiceState=({denied:'voiceDenied',no_match:'voiceMissing',result:'voiceMissing'})[status]||'voiceUnavailable';
    renderVoice();
  }
  function startDictation(){
    if(!editing||busy||!usable()||!allow('tasks.edit')||document.hidden)return;
    if(dictation){
      try{
        const {port,id,language,recognition}=dictation;
        if(port)port.postMessage(JSON.stringify({id,action:'stop',lang:language}));
        else recognition.stop();
      }catch(_){cancelDictation(true);voiceState='voiceUnavailable';renderVoice();}
      return;
    }
    const port=voicePort(),language=ops.locale();
    const run={port,language,editor:editing,scope:session(),
      id:'task-voice-'+(root.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+(++unique))};
    dictation=run;transcript='';voiceState='voicePreparing';renderVoice();
    try{
      if(port){
        port.onmessage=event=>{
          let message;
          try{message=JSON.parse(event.data);}catch(_){return;}
          if(message?.id===run.id)receiveDictation(run,message.status,message.text);
        };
        port.postMessage(JSON.stringify({id:run.id,action:'listen',lang:language}));
        return;
      }
      const recognition=run.recognition=new VoiceRecognition();
      recognition.lang=voiceLanguage[language]||voiceLanguage.en;
      recognition.continuous=false;recognition.interimResults=false;
      recognition.onstart=()=>receiveDictation(run,'started');
      recognition.onresult=event=>receiveDictation(run,'result',event.results[event.resultIndex]?.[0]?.transcript);
      recognition.onerror=event=>receiveDictation(run,({
        'not-allowed':'denied','service-not-allowed':'denied','no-speech':'no_match',aborted:'cancelled'
      })[event.error]||'unavailable');
      recognition.onend=()=>receiveDictation(run,'no_match');
      recognition.start();
    }catch(_){receiveDictation(run,'unavailable');}
  }
  function acceptTranscript(){
    if(!transcript||!editing||!usable()||!allow('tasks.edit'))return;
    const next=core.parseDictation(transcript,ops.locale());
    editing.data.title=next.title;ui.inputs.title.value=next.title;
    if(next.dueDate){
      editing.data.dueDate=next.dueDate;editing.data.dueTime=next.dueTime;
      ui.inputs.dueDate.value=next.dueDate;ui.inputs.dueTime.value=next.dueTime;
      if(!next.dueTime){editing.data.remind=false;editing.data.reminderOwner='';ui.inputs.remind.checked=false;}
    }
    transcript='';voiceState='voiceReady';renderVoice();renderReminder();
    ui.inputs.title.focus?.({preventScroll:true});
  }
  function setEditorDate(days){
    if(!editing)return;
    const date=new Date();date.setDate(date.getDate()+days);
    const value=core.localDay(date);
    ui.inputs.dueDate.value=value;editing.data.dueDate=value;
    renderReminder();
  }
  function reminderStatus(){
    return root.WFDailyTasksReminders?.status?.()||'unavailable';
  }
  function renderReminder(){
    if(!ui.reminder)return;
    const status=reminderStatus(),ready=({ready:'reminderReady',approximate:'reminderApproximate',
      permission:'reminderPermission',unavailable:'reminderUnavailable'})[status]||'reminderUnavailable';
    const other=reminderBelongsToOther();
    ui.reminder.status.textContent=t(other?'reminderOther':reminderError?'reminderFailed':ready);
    ui.reminder.status.dataset.status=other?'other':status;
    ui.reminder.enable.hidden=other||!['permission','approximate'].includes(status);
    ui.inputs.remind.disabled=busy||other||!canSetReminder()||!editing?.data.dueDate||!editing?.data.dueTime
      ||editing?.data.status!=='open';
    ui.today.disabled=ui.tomorrow.disabled=busy;
    const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
    ui.today.setAttribute('aria-pressed',String(editing?.data.dueDate===today()));
    ui.tomorrow.setAttribute('aria-pressed',String(editing?.data.dueDate===core.localDay(tomorrow)));
  }
  async function enableReminder(){
    reminderError=false;
    try{await root.WFDailyTasksReminders?.enable?.();}catch(_){reminderError=true;}
    renderReminder();
  }
  async function changeStatus(row,status){await commit({type:'update',id:row.id,expectedRevision:row.revision,patch:{status},at:new Date().toISOString()});}
  function sourceRows(kind){
    const current=state(),source=kind==='invoice'?current.invoices:kind==='product'?current.products:kind==='customer'?current.companies:[];
    return (Array.isArray(source)?source:[]).filter(row=>row&&row.id!=null).map(row=>({kind,id:String(row.id),label:String(kind==='invoice'?[row.invNo,row.companyName||row.buyerName].filter(Boolean).join(' · '):row.name||row.buyerName||row.id).slice(0,600)}));
  }
  function referenceOptions(){
    if(!editing)return;
    const kind=ui.inputs.referenceKind.value,query=ui.inputs.referenceSearch.value.trim().toLocaleLowerCase(),selected=editing.data.reference;
    const all=sourceRows(kind),found=all.filter(row=>!query||row.label.toLocaleLowerCase().includes(query)),shown=found.slice(0,100);
    if(selected?.kind===kind&&!shown.some(row=>row.id===selected.id))shown.unshift(all.find(row=>row.id===selected.id)||selected);
    referenceChoices=new Map(shown.map(row=>[row.id,row]));ui.inputs.reference.replaceChildren();
    const empty=make('option','',t('choose'));empty.value='';ui.inputs.reference.append(empty);
    for(const row of shown){const option=make('option','',row.label);option.value=row.id;ui.inputs.reference.append(option);}
    ui.inputs.reference.value=selected?.kind===kind?selected.id:'';
    ui.referenceFields.hidden=!kind;ui.referenceHint.hidden=found.length<=100;ui.referenceHint.textContent=t('referenceLimit');
  }
  function field(key,labelKey,tag='input',type='text'){
    const group=make('div','wf-task-field'),label=labelled('label','',labelKey);label.htmlFor='wfTask-'+key;
    const input=make(tag,'fi');input.id='wfTask-'+key;input.dataset.wfTaskField=key;if(tag==='input')input.type=type;
    ui.inputs[key]=input;group.append(label,input);return group;
  }
  function options(input,values){for(const value of values){const option=labelled('option','',value.key||value);option.value=value.value??value;input.append(option);}}
  function filterField(key,labelKey,values){
    const group=make('div','wf-task-filter'),label=labelled('label','',labelKey);label.htmlFor='wfTaskFilter-'+key;
    const input=make(values?'select':'input','fi');input.id='wfTaskFilter-'+key;input.dataset.wfTaskFilter=key;if(!values)input.type='search';else options(input,values);
    input.value=filters[key];input.addEventListener(values?'change':'input',()=>{filters[key]=input.value;visible=30;renderList();});ui.filterInputs[key]=input;group.append(label,input);return group;
  }
  const page=ops.register({id:'daily-tasks',parent:'dashboard',title:titles('title'),subtitle:titles('subtitle'),onEnter:async()=>{
    const create=pendingNew;pendingNew=false;
    if(create&&!editing){await begin();return;}
    await readLatest();render();
    if(create)ui.inputs.title.focus?.({preventScroll:true});
  },onLanguage:()=>{
    cancelDictation(true);for(const [node,key]of labels)node.textContent=t(key);
    if(editing)referenceOptions();render();
  }});
  ui.add=button('add',()=>begin(),'add','btn btn-p');ui.refresh=button('refresh',async()=>{await readLatest();render();});page.actions.append(ui.add,ui.refresh);
  const host=make('section','wf-daily-tasks');ui.notice=make('p','wf-task-notice');ui.notice.setAttribute('role','status');ui.notice.setAttribute('aria-live','polite');
  ui.metrics=make('div','wf-task-metrics');const toolbar=make('div','wf-task-toolbar');toolbar.append(filterField('query','search'),filterField('status','status',['all','open','done','cancelled']),filterField('due','dueDate',['all','today','overdue','upcoming',{value:'none',key:'noDate'}]),filterField('priority','priority',['all','high','normal','low']));
  ui.editor=make('section','wf-task-editor wf-ops-card');ui.editor.hidden=true;ui.editorHeading=make('h2');
  const grid=make('div','wf-task-editor-grid');const titleField=field('title','taskTitle');titleField.className+=' wf-task-wide';ui.inputs.title.maxLength=160;ui.inputs.title.required=true;
  const notesField=field('notes','notes','textarea');notesField.className+=' wf-task-wide';ui.inputs.notes.maxLength=2000;ui.inputs.notes.rows=3;
  const dateField=field('dueDate','dueDate','input','date');
  const quickDates=make('div','wf-task-quick-dates');
  ui.today=button('today',()=>setEditorDate(0));ui.tomorrow=button('tomorrow',()=>setEditorDate(1));
  quickDates.append(ui.today,ui.tomorrow);dateField.append(quickDates);
  const dueTimeField=field('dueTime','dueTime','input','time');
  const voice=make('div','wf-task-voice wf-task-wide'),voiceControls=make('div','wf-task-voice-controls');
  ui.voice={mic:button('voice',startDictation),cancel:button('voiceCancel',()=>cancelDictation(true)),
    accept:button('voiceAccept',acceptTranscript),status:make('p','wf-task-voice-status'),
    review:make('p','wf-task-voice-review')};
  ui.voice.mic.dataset.markDailyTaskMic='';ui.voice.mic.dataset.wfTaskIcon='mic';ui.voice.accept.dataset.wfTaskIcon='check';
  ui.voice.status.setAttribute('role','status');ui.voice.review.dir='auto';
  voiceControls.append(ui.voice.mic,ui.voice.cancel,ui.voice.accept);voice.append(voiceControls,ui.voice.status,ui.voice.review);
  const reminder=make('div','wf-task-reminder wf-task-wide'),reminderSwitch=make('label','wf-task-reminder-switch');
  ui.inputs.remind=make('input');ui.inputs.remind.type='checkbox';ui.inputs.remind.dataset.wfTaskField='remind';
  reminderSwitch.append(ui.inputs.remind,labelled('span','','remind'));
  ui.reminder={status:make('p','wf-task-reminder-status'),enable:button('reminderSettings',enableReminder)};
  ui.reminder.enable.setAttribute('data-mark-daily-task-reminders-enable','');
  ui.reminder.status.setAttribute('role','status');reminder.append(reminderSwitch,ui.reminder.status,ui.reminder.enable);
  grid.append(titleField,voice,dateField,dueTimeField,reminder,notesField,field('priority','priority','select'),
    field('status','status','select'),field('referenceKind','referenceKind','select'));
  options(ui.inputs.priority,['normal','high','low']);options(ui.inputs.status,['open','done','cancelled']);options(ui.inputs.referenceKind,[{value:'',key:'none'},'invoice','product','customer']);
  ui.referenceFields=make('div','wf-task-reference-fields wf-task-wide');ui.referenceFields.append(field('referenceSearch','referenceSearch','input','search'),field('reference','reference','select'));ui.referenceHint=make('p','wf-ops-muted');ui.referenceFields.append(ui.referenceHint);grid.append(ui.referenceFields);
  for(const key of ['title','notes','dueDate','dueTime','priority','status']){
    const changed=()=>{
      if(!editing)return;
      editing.data[key]=ui.inputs[key].value;
      if(['dueDate','dueTime','status'].includes(key)){
        if(!editing.data.dueDate||!editing.data.dueTime){
          editing.data.remind=false;editing.data.reminderOwner='';ui.inputs.remind.checked=false;
        }
        renderReminder();
      }
    };
    ui.inputs[key].addEventListener(['priority','status'].includes(key)?'change':'input',changed);
    if(['dueDate','dueTime'].includes(key))ui.inputs[key].addEventListener('change',changed);
  }
  ui.inputs.remind.addEventListener('change',()=>{
    if(!editing||ui.inputs.remind.disabled||!usable()||!allow('tasks.edit'))return;
    editing.reminderTouched=true;editing.data.remind=ui.inputs.remind.checked;
    editing.data.reminderOwner=editing.data.remind?reminderOwner():'';
  });
  ui.inputs.title.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&!event.isComposing&&!dictation&&!transcript){event.preventDefault();save();}
  });
  ui.inputs.referenceKind.addEventListener('change',()=>{if(editing){editing.data.reference=null;ui.inputs.referenceSearch.value='';referenceOptions();}});
  ui.inputs.referenceSearch.addEventListener('input',referenceOptions);ui.inputs.reference.addEventListener('change',()=>{if(editing)editing.data.reference=referenceChoices.get(ui.inputs.reference.value)?{...referenceChoices.get(ui.inputs.reference.value)}:null;});
  const editorActions=make('div','wf-task-editor-actions');ui.save=button('save',save,'save','btn btn-p');ui.close=button('cancel',()=>{cancelDictation(true);editing=null;message='';render();ui.add.focus?.();},'close');ui.reload=button('reload',()=>editing&&begin(editing.id));editorActions.append(ui.save,ui.close,ui.reload);ui.editor.append(ui.editorHeading,grid,editorActions);
  ui.deletePrompt=make('section','wf-task-delete-prompt');ui.deleteTitle=make('p');ui.confirmDelete=button('confirmDelete',async()=>{if(!pendingDelete)return;const row=pendingDelete;if(await commit({type:'delete',id:row.id,expectedRevision:row.revision,at:new Date().toISOString()}))pendingDelete=null;render();},'confirmDelete');ui.keep=button('keep',()=>{pendingDelete=null;render();});ui.deletePrompt.append(ui.deleteTitle,ui.confirmDelete,ui.keep);
  ui.list=make('div','wf-task-list');ui.empty=make('p','wf-ops-muted');ui.more=button('more',()=>{visible+=30;renderList();});
  host.append(ui.notice,ui.metrics,toolbar,ui.editor,ui.deletePrompt,ui.empty,ui.list,ui.more);page.body.append(host);
  function renderList(){
    let rows,summary;
    try{rows=getEntries(filters);summary=getSummary();}
    catch(_){message='readError';ui.notice.textContent=t(message);ui.notice.hidden=false;ui.metrics.replaceChildren();ui.list.replaceChildren();ui.empty.hidden=true;ui.more.hidden=true;return;}
    ui.metrics.replaceChildren();
    for(const key of ['open','today','overdue','done']){const control=make('button','wf-task-metric');control.type='button';control.append(make('strong','',summary[key]),make('span','',t(key)));control.addEventListener('click',()=>{filters.status=key==='done'?'done':'open';filters.due=['today','overdue'].includes(key)?key:'all';ui.filterInputs.status.value=filters.status;ui.filterInputs.due.value=filters.due;visible=30;renderList();});ui.metrics.append(control);}
    ui.empty.hidden=!!rows.length;ui.empty.textContent=t(summary.total?'noMatch':'empty');ui.list.replaceChildren();
    for(const row of rows.slice(0,visible)){
      const card=make('article','wf-task-card');card.dataset.wfTaskId=row.id;card.dataset.status=row.status;
      const head=make('div','wf-task-card-head'),title=make('h3','',row.title),status=make('span','wf-task-tag',t(row.status));status.dataset.status=row.status;head.append(title,status);
      const meta=make('div','wf-task-card-meta'),priority=make('span','wf-task-priority',t('priority')+': '+t(row.priority));priority.dataset.priority=row.priority;meta.append(priority);
      const timing=make('div','wf-task-timing');
      const date=make('span','',row.dueDate||t('noDate'));
      if(row.status==='open'&&row.dueDate&&core.isOverdue(row,today(),Date.now())){
        date.className='wf-task-overdue';date.textContent=t('overdue')+' · '+row.dueDate;
      }
      timing.append(date);
      if(row.dueTime){
        const time=make('time','wf-task-time',row.dueTime);time.dir='ltr';
        time.dateTime=row.dueDate+'T'+row.dueTime;timing.append(time);
      }
      if(row.remind&&row.status==='open'&&core.localDueAt(row)>Date.now()){
        const bell=make('span','wf-task-time',t('reminderSet'));bell.dataset.wfTaskIcon='bell';timing.append(bell);
      }
      meta.append(timing);card.append(head,meta);
      if(row.notes)card.append(make('p','wf-task-notes',row.notes));
      if(row.reference)card.append(make('p','wf-task-reference',t(row.reference.kind)+': '+row.reference.label));
      const actions=make('div','wf-task-card-actions');
      const outcome=button(row.status==='open'?'complete':'reopen',()=>changeStatus(row,row.status==='open'?'done':'open'),row.status==='open'?'complete':'reopen');
      const edit=button('edit',()=>begin(row.id));
      const remove=button('delete',()=>{pendingDelete=row;render();ui.keep.focus?.({preventScroll:true});});
      outcome.dataset.wfTaskIcon=row.status==='open'?'check':'reopen';
      edit.dataset.wfTaskIcon='edit';remove.dataset.wfTaskIcon='delete';
      for(const control of [outcome,edit,remove]){control.disabled=busy||!!editing;actions.append(control);}card.append(actions);ui.list.append(card);
    }
    ui.more.hidden=rows.length<=visible;
    for(const node of labels.keys())if(node.isConnected===false)labels.delete(node);
  }
  function render(){
    host.dir=ops.locale()==='ar'?'rtl':'ltr';host.lang=ops.locale();ui.notice.textContent=message?t(message):'';ui.notice.hidden=!message;ui.notice.dataset.error=String(!!message&&!['saving','saved','removed'].includes(message));
    ui.add.disabled=busy||!!editing||!usable()||!permitted('tasks.edit');ui.refresh.disabled=busy||!usable();ui.editor.hidden=!editing;ui.editorHeading.textContent=t(editing?.creating?'newTask':'editTask');
    for(const input of Object.values(ui.inputs))input.disabled=busy;ui.save.disabled=busy;ui.close.disabled=busy;ui.reload.hidden=message!=='conflict'||!editing;ui.reload.disabled=busy;
    ui.deletePrompt.hidden=!pendingDelete;ui.deleteTitle.textContent=t('askDelete')+(pendingDelete?' '+pendingDelete.title:'');ui.confirmDelete.disabled=busy;ui.keep.disabled=busy;
    renderVoice();renderReminder();renderList();
  }
  function registerGuard(){root.WFAppUpdates?.registerGuard?.('daily-tasks',()=>!!busy||!!dirty()||!!dictation||!!transcript);}
  registerGuard();root.addEventListener?.('load',registerGuard,{once:true});
  function open(id){
    if(!usable())return false;
    if(id){
      const row=getEntries().find(item=>item.id===String(id));
      filters.query=row?.title||'';filters.status='all';filters.due='all';filters.priority='all';
      for(const key of ['query','status','due','priority'])ui.filterInputs[key].value=filters[key];
    }
    render();return ops.open('daily-tasks');
  }
  function openNew(){
    if(!usable()||!allow('tasks.edit'))return false;
    pendingNew=true;const opened=ops.open('daily-tasks');
    if(!opened||(page.page&&!page.page.classList.contains('active')))pendingNew=false;
    return opened;
  }
  let activeScope=session();
  function scopeChanged(){
    const next=session();if(next===activeScope)return;
    if(next===null&&root.WFAccountAccess?.isRevalidating?.()&&sessionIdentity()===activeScope){
      cancelDictation(true);return;
    }
    activeScope=next;lastReadScope=undefined;readSequence++;pendingNew=false;editing=null;pendingDelete=null;message='';
    cancelDictation(true);
    for(const key of ['title','notes','dueDate','dueTime','referenceSearch'])ui.inputs[key].value='';
    ui.inputs.remind.checked=false;ui.inputs.reference.replaceChildren();referenceChoices.clear();
    filters.query='';ui.filterInputs.query.value='';
    render();
  }
  root.addEventListener?.('wf-account-access-change',scopeChanged);
  root.addEventListener?.('wf-cloud-session-change',scopeChanged);
  root.addEventListener?.('wf-daily-task-reminders-status',()=>{reminderError=false;renderReminder();});
  root.addEventListener?.('pagehide',()=>cancelDictation(true));
  document.addEventListener?.('visibilitychange',()=>{if(document.hidden)cancelDictation(true);});
  if(page.page&&root.MutationObserver)new root.MutationObserver(()=>{
    if(!page.page.classList.contains('active'))cancelDictation(true);
  }).observe(page.page,{attributes:true,attributeFilter:['class']});
  render();return {open,openNew,getEntries,getSummary,refresh:async()=>{await readLatest();render();},hasUnsavedChanges:()=>!!dirty()};
});
